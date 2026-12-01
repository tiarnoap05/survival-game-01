// SPORELIGHT — Survive the Gloom. Bootstrap, game loop, day-night cycle and
// the rules that tie gathering, building and the night threat together.
import { generateWorld, regrowWorld, inPond, blockedByTree, WORLD_W, WORLD_H } from './world.js';
import { createPlayer, updateGather, tryBuild, eatBerry, blueprintCostText } from './player.js';
import { spawnMites, updateMites, torchHit, lightAt, structureLightAt } from './creatures.js';
import { createInput, moveVector } from './input.js';
import { render } from './render.js';
import { stageShot, updateLightLevel } from './shots.js';
import { unlockAudio, setMuted, isMuted, dawnSound, nightSound } from './audio.js';

const CYCLE_SECONDS = 180;
const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const params = new URLSearchParams(window.location.search);
const seedParam = Number(params.get('seed'));
const seed = Number.isFinite(seedParam) && seedParam > 0 ? seedParam : Math.floor(Math.random() * 1e9);
const shotParam = params.get('shot');

function createAmbient() {
  const ambient = [];
  for (let i = 0; i < 42; i++) {
    ambient.push({
      x: Math.random() * WORLD_W,
      y: Math.random() * WORLD_H,
      size: 1.2 + Math.random() * 2.2,
      phase: Math.random() * Math.PI * 2,
      drift: 6 + Math.random() * 14,
    });
  }
  return ambient;
}

function newState() {
  const world = generateWorld(seed);
  const player = createPlayer(world.spawn);
  player.aimAngle = 0;
  const state = {
    mode: 'title',
    day: 1,
    dayTime: 0.12,
    clockText: '08:10',
    objective: 'Gather wood, then build a campfire',
    player,
    world,
    mites: [],
    particles: [],
    ambient: createAmbient(),
    stats: { gathered: 0, built: 0, banished: 0 },
    blueprint: null,
    input: null,
    camera: { x: world.spawn.x - 640, y: world.spawn.y - 360 },
    lightLevel: 1,
    toast: '',
    toastT: 0,
    coldWarning: false,
    animTime: 0,
    shotMode: false,
    nightSpawnT: 0,
    wasNight: false,
  };
  return state;
}

const state = newState();
state.input = createInput(canvas);

function clockTextFor(dayTime) {
  // The day runs 06:00 to 06:00; dayTime 0 is dawn.
  const totalMinutes = Math.floor(dayTime * 24 * 60);
  const hours = (6 + Math.floor(totalMinutes / 60)) % 24;
  const minutes = totalMinutes % 60;
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;
}

function startGame() {
  if (state.mode !== 'title') return;
  unlockAudio();
  state.mode = 'playing';
  state.toast = 'Gather by day — build light before night';
  state.toastT = 4;
}

function restartGame() {
  const fresh = newState();
  for (const key of Object.keys(fresh)) state[key] = fresh[key];
  state.input = createInput(canvas);
  wireInput();
  state.mode = 'playing';
  state.toast = 'A new dawn in the fungal forest';
  state.toastT = 3;
}

function doTorchSwing() {
  const p = state.player;
  if (state.mode !== 'playing' || p.swingCooldown > 0) return;
  const wx = state.input.mouse.x + state.camera.x;
  const wy = state.input.mouse.y + state.camera.y;
  p.aimAngle = Math.atan2(wy - p.y, wx - p.x);
  p.face = Math.cos(p.aimAngle) >= 0 ? 1 : -1;
  p.swingT = 0.28;
  p.swingCooldown = 0.5;
  torchHit(state);
}

function wireInput() {
  state.input.onKey = (key) => {
    unlockAudio();
    if (state.mode === 'title' && (key === 'enter' || key === ' ')) {
      startGame();
      return;
    }
    if (state.mode === 'over' && key === 'r') {
      restartGame();
      return;
    }
    if (state.mode !== 'playing') return;
    if (key === '1') state.blueprint = state.blueprint === 'campfire' ? null : 'campfire';
    if (key === '2') state.blueprint = state.blueprint === 'lantern' ? null : 'lantern';
    if (key === '3') state.blueprint = state.blueprint === 'shelter' ? null : 'shelter';
    if (key === 'q') eatBerry(state);
    if (key === 'm') {
      setMuted(!isMuted());
      state.toast = isMuted() ? 'Sound off' : 'Sound on';
      state.toastT = 1.4;
    }
    if (key === ' ') doTorchSwing();
    if (key === 'escape') state.blueprint = null;
  };
  state.input.onClick = (x, y, button) => {
    unlockAudio();
    if (state.mode === 'title') {
      startGame();
      return;
    }
    if (state.mode !== 'playing') return;
    if (button === 2) {
      state.blueprint = null;
      return;
    }
    if (state.blueprint) {
      const wx = x + state.camera.x;
      const wy = y + state.camera.y;
      tryBuild(state, wx, wy);
      return;
    }
    doTorchSwing();
  };
}
wireInput();

function updatePlaying(dt) {
  const p = state.player;
  const input = state.input;

  // Movement.
  const mv = moveVector(input.keys);
  p.vx = mv.x * p.speed;
  p.vy = mv.y * p.speed;
  if (mv.x !== 0) p.face = mv.x > 0 ? 1 : -1;
  const nx = p.x + p.vx * dt;
  const ny = p.y + p.vy * dt;
  if (!inPond(state.world, nx, p.y) && !blockedByTree(state.world, nx, p.y, p.radius)) p.x = nx;
  if (!inPond(state.world, p.x, ny) && !blockedByTree(state.world, p.x, ny, p.radius)) p.y = ny;
  p.x = Math.max(28, Math.min(WORLD_W - 28, p.x));
  p.y = Math.max(28, Math.min(WORLD_H - 28, p.y));

  // Aim follows the mouse.
  const wx = input.mouse.x + state.camera.x;
  const wy = input.mouse.y + state.camera.y;
  p.aimAngle = Math.atan2(wy - p.y, wx - p.x);

  // Gathering.
  if (input.keys['e']) updateGather(state, dt);
  else {
    p.gatherTarget = null;
    p.gatherProgress = 0;
  }

  // Timers.
  p.swingT = Math.max(0, p.swingT - dt);
  p.swingCooldown = Math.max(0, p.swingCooldown - dt);
  p.invuln = Math.max(0, p.invuln - dt);
  state.toastT = Math.max(0, state.toastT - dt);

  // Day-night cycle.
  const prevTime = state.dayTime;
  state.dayTime += dt / CYCLE_SECONDS;
  if (state.dayTime >= 1) {
    state.dayTime -= 1;
    state.day++;
    state.mites.length = 0;
    regrowWorld(state.world, seed + state.day * 17);
    dawnSound();
    state.toast = `You survived Day ${state.day - 1}! The forest regrows.`;
    state.toastT = 4;
    state.objective = 'Gather wood, then build a campfire';
  }
  updateLightLevel(state);
  state.clockText = clockTextFor(state.dayTime);

  const isNight = state.lightLevel < 0.5;
  if (isNight && !state.wasNight) {
    spawnMites(state, 3 + state.day);
    nightSound();
    state.toast = 'Night falls — the Gloom stirs…';
    state.toastT = 3.5;
    state.objective = 'Stay in the light — the Gloom stirs';
    state.nightSpawnT = 9;
  }
  state.wasNight = isNight;

  if (isNight) {
    state.nightSpawnT -= dt;
    if (state.nightSpawnT <= 0 && state.mites.length < 3 + state.day) {
      spawnMites(state, 1);
      state.nightSpawnT = 9;
    }
  }

  // Hunger, cold and shelter rest.
  p.hunger = Math.max(0, p.hunger - 0.5 * dt);
  if (p.hunger <= 0) {
    p.hp -= 2 * dt;
  }
  // The Gloom's chill bites at night unless the player stands in the light of
  // a fire or lantern they built — their own small hand-lantern is not
  // enough to warm them.
  const inStructureLight = structureLightAt(state, p.x, p.y) > 0;
  state.coldWarning = isNight && !inStructureLight;
  if (state.coldWarning) {
    p.hp -= 1.2 * dt;
  }
  let nearShelter = false;
  for (const s of state.world.structures) {
    if (s.type === 'shelter' && Math.hypot(p.x - s.x, p.y - s.y) < 130) nearShelter = true;
  }
  if (nearShelter && p.hp < p.maxHp) {
    p.hp = Math.min(p.maxHp, p.hp + 2.5 * dt);
  }
  if (p.hp <= 0) {
    p.hp = 0;
    state.mode = 'over';
  }

  updateMites(state, dt);

  // Particles.
  for (let i = state.particles.length - 1; i >= 0; i--) {
    const pt = state.particles[i];
    pt.life -= dt;
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 60 * dt;
    if (pt.life <= 0) state.particles.splice(i, 1);
  }

  // Ambient drift.
  for (const a of state.ambient) {
    a.x += Math.sin(state.animTime * 0.4 + a.phase) * a.drift * dt * 0.4;
    a.y -= a.drift * 0.25 * dt;
    if (a.y < state.camera.y - 20) a.y = state.camera.y + 740;
    if (a.x < state.camera.x - 20) a.x = state.camera.x + 1300;
    if (a.x > state.camera.x + 1300) a.x = state.camera.x - 20;
  }

  // Camera follows the player.
  const targetX = Math.max(0, Math.min(WORLD_W - 1280, p.x - 640));
  const targetY = Math.max(0, Math.min(WORLD_H - 720, p.y - 360));
  state.camera.x += (targetX - state.camera.x) * Math.min(1, dt * 5);
  state.camera.y += (targetY - state.camera.y) * Math.min(1, dt * 5);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.animTime += dt;
  if (state.mode === 'playing' && !state.shotMode) updatePlaying(dt);
  if (state.mode === 'title') {
    // A slow drift over the forest behind the title.
    state.camera.x = state.world.spawn.x - 640 + Math.sin(state.animTime * 0.05) * 120;
    state.camera.y = state.world.spawn.y - 360 + Math.cos(state.animTime * 0.04) * 60;
  }
  render(ctx, state, state.animTime);
  requestAnimationFrame(frame);
}

// Staged screenshot? Set the scene, freeze the clock, keep the glow alive.
if (shotParam) {
  stageShot(state, shotParam);
  state.toastT = 99;
}

window.__spore = state;
window.__sporeReady = true;
requestAnimationFrame(frame);
