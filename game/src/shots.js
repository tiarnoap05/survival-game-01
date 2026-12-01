// Staged screenshot scenes for SPORELIGHT: each `?shot=` value arranges a real
// moment of the game — same world, same code, only the clock and the props
// are set — so every screenshot is a genuine render of the game itself.
import { BLUEPRINTS } from './world.js';

function placeNear(state, type, dx, dy) {
  const player = state.player;
  const def = { wood: 3, stone: 3, glowcap: 2, berry: 2, fiber: 2 }[type];
  state.world.resources.push({
    type,
    x: player.x + dx,
    y: player.y + dy,
    hp: def,
    maxHp: def,
    phase: 0.7,
    id: 9000 + state.world.resources.length,
  });
}

function addStructure(state, type, dx, dy) {
  state.world.structures.push({
    type,
    x: state.player.x + dx,
    y: state.player.y + dy,
    lit: true,
    flicker: 1.3,
  });
}

function addMite(state, dx, dy) {
  state.mites.push({
    x: state.player.x + dx,
    y: state.player.y + dy,
    hp: 2,
    speed: 60,
    wobble: 0.8,
    state: 'lurk',
    lurkT: 3,
    dartT: 0,
  });
}

export function stageShot(state, name) {
  const p = state.player;
  state.shotMode = true;
  state.mode = 'playing';
  p.inv = { wood: 4, stone: 3, fiber: 4, glowcap: 3, berry: 2 };

  if (name === 'day') {
    state.dayTime = 0.3;
    state.day = 1;
    state.clockText = '11:20';
    state.objective = 'Gather wood, then build a campfire';
    p.x = state.world.spawn.x;
    p.y = state.world.spawn.y;
    p.face = 1;
    placeNear(state, 'wood', -70, 30);
    placeNear(state, 'wood', 90, -50);
    placeNear(state, 'berry', 60, 90);
    placeNear(state, 'glowcap', 150, 40);
    placeNear(state, 'fiber', -130, -80);
    placeNear(state, 'stone', -60, 120);
    p.gatherTarget = state.world.resources[state.world.resources.length - 6];
    p.gatherProgress = 0.6;
    state.toast = 'Hold E to gather driftwood';
    state.toastT = 99;
  } else if (name === 'night') {
    state.dayTime = 0.78;
    state.day = 1;
    state.clockText = '23:40';
    state.objective = 'Stay in the light — the Gloom stirs';
    p.x = state.world.spawn.x;
    p.y = state.world.spawn.y;
    p.face = -1;
    p.inv = { wood: 6, stone: 4, fiber: 5, glowcap: 4, berry: 3 };
    addStructure(state, 'campfire', -60, 60);
    addStructure(state, 'lantern', 130, -70);
    addStructure(state, 'lantern', -170, -90);
    addMite(state, 210, 40);
    addMite(state, -230, 90);
    addMite(state, 120, 210);
    addMite(state, 260, -120);
    state.toast = 'Night falls — the Gloom stirs…';
    state.toastT = 99;
  } else if (name === 'build') {
    state.dayTime = 0.52;
    state.day = 2;
    state.clockText = '17:10';
    state.objective = 'Raise a shelter before dark';
    p.x = state.world.spawn.x;
    p.y = state.world.spawn.y;
    p.face = 1;
    p.inv = { wood: 9, stone: 5, fiber: 6, glowcap: 4, berry: 3 };
    addStructure(state, 'campfire', -90, 80);
    addStructure(state, 'lantern', 140, -60);
    state.blueprint = 'shelter';
    state.input.mouse.x = 760;
    state.input.mouse.y = 330;
    placeNear(state, 'wood', -160, -40);
    placeNear(state, 'glowcap', 200, 90);
    state.toast = 'Shelter: 5 wood + 3 fiber — click to place';
    state.toastT = 99;
  } else if (name === 'combat') {
    state.dayTime = 0.82;
    state.day = 2;
    state.clockText = '00:50';
    state.objective = 'Banish the mites with your torch!';
    p.x = state.world.spawn.x;
    p.y = state.world.spawn.y;
    p.face = 1;
    p.hp = 58;
    p.hunger = 44;
    p.inv = { wood: 3, stone: 2, fiber: 2, glowcap: 2, berry: 1 };
    p.aimAngle = 0.3;
    p.swingT = 0.14;
    addStructure(state, 'campfire', -140, 110);
    addMite(state, 70, -20);
    addMite(state, 110, 60);
    addMite(state, -90, -110);
    addMite(state, 190, -90);
    state.coldWarning = false;
    state.toast = 'Torch swing! The mites hate the light';
    state.toastT = 99;
  }
  updateLightLevel(state);
  state.camera.x = clampCam(p.x - 640, 0, 2880 - 1280);
  state.camera.y = clampCam(p.y - 360, 0, 1920 - 720);
}

export function updateLightLevel(state) {
  const t = state.dayTime;
  let light;
  if (t < 0.55) light = 1;
  else if (t < 0.66) light = 1 - ((t - 0.55) / 0.11) * 0.9;
  else if (t < 0.95) light = 0.1;
  else light = 0.1 + ((t - 0.95) / 0.05) * 0.9;
  state.lightLevel = light;
}

function clampCam(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

export { BLUEPRINTS };
