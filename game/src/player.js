// The player: movement, gathering, torch swings, building and eating.
import { BLUEPRINTS, WORLD_W, WORLD_H, inPond, blockedByTree, structureAt } from './world.js';
import { chopSound, pickupSound, buildSound, hurtSound } from './audio.js';

export function createPlayer(spawn) {
  return {
    x: spawn.x,
    y: spawn.y,
    vx: 0,
    vy: 0,
    radius: 14,
    speed: 185,
    hp: 100,
    maxHp: 100,
    hunger: 100,
    maxHunger: 100,
    face: 1,
    swing: 0,
    swingT: 0,
    swingCooldown: 0,
    invuln: 0,
    gatherTarget: null,
    gatherProgress: 0,
    inv: { wood: 0, stone: 0, fiber: 0, glowcap: 0, berry: 0 },
  };
}

export function nearestResource(world, player, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const r of world.resources) {
    const d = Math.hypot(r.x - player.x, r.y - player.y);
    if (d < bestD) {
      bestD = d;
      best = r;
    }
  }
  return best;
}

export function canAfford(player, blueprint) {
  for (const [key, cost] of Object.entries(blueprint)) {
    if (key === 'name' || key === 'light' || key === 'key') continue;
    if ((player.inv[key] || 0) < cost) return false;
  }
  return true;
}

export function payCost(player, blueprint) {
  for (const [key, cost] of Object.entries(blueprint)) {
    if (key === 'name' || key === 'light' || key === 'key') continue;
    player.inv[key] -= cost;
  }
}

export function tryBuild(state, x, y) {
  const blueprintKey = state.blueprint;
  if (!blueprintKey) return false;
  const blueprint = BLUEPRINTS[blueprintKey];
  const player = state.player;
  if (!canAfford(player, blueprint)) {
    state.toast = `Need ${blueprintCostText(blueprint)} for ${blueprint.name}`;
    state.toastT = 2.2;
    return false;
  }
  if (Math.hypot(x - player.x, y - player.y) > 340) {
    state.toast = 'Too far to build — stay close';
    state.toastT = 2;
    return false;
  }
  if (inPond(state.world, x, y) || blockedByTree(state.world, x, y, 20) || structureAt(state.world, x, y, 30)) {
    state.toast = 'No room to build here';
    state.toastT = 2;
    return false;
  }
  payCost(player, blueprint);
  state.world.structures.push({ type: blueprintKey, x, y, lit: true, flicker: Math.random() * 10 });
  state.stats.built++;
  buildSound();
  state.toast = `${blueprint.name} built!`;
  state.toastT = 2.4;
  burst(state, x, y, '#ffd27d', 14);
  return true;
}

export function blueprintCostText(blueprint) {
  const parts = [];
  for (const [key, cost] of Object.entries(blueprint)) {
    if (key === 'name' || key === 'light' || key === 'key') continue;
    parts.push(`${cost} ${key}`);
  }
  return parts.join(' + ');
}

export function eatBerry(state) {
  const player = state.player;
  if ((player.inv.berry || 0) <= 0) {
    state.toast = 'No moonberries — gather some first';
    state.toastT = 2;
    return;
  }
  if (player.hunger >= player.maxHunger && player.hp >= player.maxHp) {
    state.toast = 'Already full and healthy';
    state.toastT = 1.6;
    return;
  }
  player.inv.berry--;
  player.hunger = Math.min(player.maxHunger, player.hunger + 28);
  player.hp = Math.min(player.maxHp, player.hp + 6);
  pickupSound();
  burst(state, player.x, player.y - 10, '#e58bb1', 10);
  state.toast = 'Ate a moonberry (+28 food)';
  state.toastT = 1.6;
}

export function hurtPlayer(state, amount, fromX, fromY) {
  const player = state.player;
  if (player.invuln > 0 || state.mode !== 'playing') return;
  player.hp -= amount;
  player.invuln = 0.9;
  hurtSound();
  const dx = player.x - fromX;
  const dy = player.y - fromY;
  const d = Math.hypot(dx, dy) || 1;
  player.x += (dx / d) * 26;
  player.y += (dy / d) * 26;
  player.x = Math.max(30, Math.min(WORLD_W - 30, player.x));
  player.y = Math.max(30, Math.min(WORLD_H - 30, player.y));
  burst(state, player.x, player.y, '#ff5a5a', 12);
  if (player.hp <= 0) {
    player.hp = 0;
    state.mode = 'over';
  }
}

export function burst(state, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 40 + Math.random() * 120;
    state.particles.push({
      x,
      y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp - 30,
      life: 0.5 + Math.random() * 0.4,
      maxLife: 0.9,
      size: 2 + Math.random() * 3,
      color,
    });
  }
}

// Hold-E gathering: called every frame while E is held near a resource.
export function updateGather(state, dt) {
  const player = state.player;
  const target = nearestResource(state.world, player, 62);
  if (!target) {
    player.gatherTarget = null;
    player.gatherProgress = 0;
    return;
  }
  player.gatherTarget = target;
  player.gatherProgress += dt / 0.55;
  if (player.gatherProgress >= 1) {
    player.gatherProgress = 0;
    target.hp--;
    player.inv[target.type]++;
    state.stats.gathered++;
    chopSound();
    burst(state, target.x, target.y - 6, '#cfe8b0', 8);
    if (target.hp <= 0) {
      const idx = state.world.resources.indexOf(target);
      if (idx !== -1) state.world.resources.splice(idx, 1);
      state.world.depleted.push(target.type);
      player.gatherTarget = null;
    }
  }
}
