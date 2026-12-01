// World generation for SPORELIGHT: one seeded pass lays out the pond, the
// spore-trees, and every gatherable thing on a single flat map.
import { mulberry32, pick, range, rangeInt } from './random.js';

export const WORLD_W = 2880;
export const WORLD_H = 1920;

export const RESOURCE_DEFS = {
  wood: { name: 'Driftwood', hp: 3, color: '#8a6b46' },
  stone: { name: 'Stone', hp: 3, color: '#9aa3ad' },
  glowcap: { name: 'Glowcap', hp: 2, color: '#7ef0c1' },
  berry: { name: 'Moonberry', hp: 2, color: '#e58bb1' },
  fiber: { name: 'Sporefiber', hp: 2, color: '#c9d66b' },
};

export const BLUEPRINTS = {
  campfire: { name: 'Campfire', wood: 3, stone: 2, light: 200, key: '1' },
  lantern: { name: 'Glow Lantern', wood: 2, glowcap: 2, light: 155, key: '2' },
  shelter: { name: 'Mycelium Shelter', wood: 5, fiber: 3, light: 60, key: '3' },
};

function farFromPond(x, y, pond) {
  const dx = x - pond.x;
  const dy = y - pond.y;
  return Math.hypot(dx, dy) > pond.r + 90;
}

function farFromSpawn(x, y, spawn) {
  return Math.hypot(x - spawn.x, y - spawn.y) > 130;
}

export function generateWorld(seed) {
  const rand = mulberry32(seed);
  const spawn = { x: WORLD_W / 2, y: WORLD_H / 2 + 120 };
  const pond = { x: WORLD_W / 2 - 620, y: WORLD_H / 2 - 420, r: 210 };
  const pond2 = { x: WORLD_W / 2 + 700, y: WORLD_H / 2 + 480, r: 150 };

  const trees = [];
  for (let i = 0; i < 90; i++) {
    const x = range(rand, 80, WORLD_W - 80);
    const y = range(rand, 80, WORLD_H - 80);
    if (!farFromPond(x, y, pond) || !farFromPond(x, y, pond2)) continue;
    if (!farFromSpawn(x, y, spawn)) continue;
    trees.push({
      x,
      y,
      r: range(rand, 16, 26),
      hue: pick(rand, ['#2f7d5b', '#3a8a63', '#27704f']),
      glow: rand() < 0.55,
      sway: range(rand, 0, Math.PI * 2),
    });
  }

  const speckles = [];
  for (let i = 0; i < 520; i++) {
    speckles.push({
      x: range(rand, 0, WORLD_W),
      y: range(rand, 0, WORLD_H),
      r: range(rand, 1.5, 5),
      color: pick(rand, ['#1d3a28', '#24492f', '#2c5a38', '#3f7d4e', '#57482a']),
    });
  }

  const resources = [];
  const counts = { wood: 26, stone: 18, glowcap: 20, berry: 16, fiber: 16 };
  for (const [type, count] of Object.entries(counts)) {
    for (let i = 0; i < count; i++) {
      let x = 0;
      let y = 0;
      let ok = false;
      for (let tries = 0; tries < 12 && !ok; tries++) {
        x = range(rand, 90, WORLD_W - 90);
        y = range(rand, 90, WORLD_H - 90);
        ok = farFromPond(x, y, pond) && farFromPond(x, y, pond2) && farFromSpawn(x, y, spawn);
      }
      resources.push({
        type,
        x,
        y,
        hp: RESOURCE_DEFS[type].hp,
        maxHp: RESOURCE_DEFS[type].hp,
        phase: range(rand, 0, Math.PI * 2),
        id: resources.length,
      });
    }
  }

  // A few starter resources close to spawn so the first minute teaches gathering.
  const near = [
    { type: 'wood', dx: -90, dy: 40 },
    { type: 'wood', dx: 110, dy: -60 },
    { type: 'berry', dx: 60, dy: 110 },
    { type: 'stone', dx: -140, dy: -90 },
    { type: 'glowcap', dx: 150, dy: 70 },
    { type: 'fiber', dx: -60, dy: -150 },
  ];
  for (const n of near) {
    resources.push({
      type: n.type,
      x: spawn.x + n.dx,
      y: spawn.y + n.dy,
      hp: RESOURCE_DEFS[n.type].hp,
      maxHp: RESOURCE_DEFS[n.type].hp,
      phase: range(rand, 0, Math.PI * 2),
      id: resources.length,
    });
  }

  return {
    seed,
    spawn,
    pond,
    pond2,
    trees,
    speckles,
    resources,
    structures: [],
    depleted: [],
  };
}

// At dawn, most of what was gathered grows back somewhere new.
export function regrowWorld(world, seed) {
  const rand = mulberry32(seed + 101);
  const counts = { wood: 8, stone: 5, glowcap: 6, berry: 5, fiber: 5 };
  for (const [type, count] of Object.entries(counts)) {
    for (let i = 0; i < count; i++) {
      let x = range(rand, 90, WORLD_W - 90);
      let y = range(rand, 90, WORLD_H - 90);
      let ok = false;
      for (let tries = 0; tries < 8 && !ok; tries++) {
        x = range(rand, 90, WORLD_W - 90);
        y = range(rand, 90, WORLD_H - 90);
        ok = farFromPond(x, y, world.pond) && farFromPond(x, y, world.pond2);
      }
      if (!ok) continue;
      world.resources.push({
        type,
        x,
        y,
        hp: RESOURCE_DEFS[type].hp,
        maxHp: RESOURCE_DEFS[type].hp,
        phase: range(rand, 0, Math.PI * 2),
        id: world.resources.length + i,
      });
    }
  }
}

export function inPond(world, x, y) {
  const d1 = Math.hypot(x - world.pond.x, y - world.pond.y);
  const d2 = Math.hypot(x - world.pond2.x, y - world.pond2.y);
  return d1 < world.pond.r - 8 || d2 < world.pond2.r - 8;
}

export function blockedByTree(world, x, y, radius) {
  for (const t of world.trees) {
    if (Math.hypot(x - t.x, y - t.y) < t.r * 0.55 + radius) return true;
  }
  return false;
}

export function structureAt(world, x, y, radius) {
  for (const s of world.structures) {
    if (Math.hypot(x - s.x, y - s.y) < radius + 26) return s;
  }
  return null;
}
