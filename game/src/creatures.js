// Shadow mites: the night threat. They hunt the player, but light holds them
// back — they lurk at the edge of a fire's glow and only dart in when the
// player steps out of it.
import { WORLD_W, WORLD_H } from './world.js';
import { hurtPlayer, burst } from './player.js';
import { miteDieSound } from './audio.js';

export function createMite(x, y, day) {
  return {
    x,
    y,
    hp: 2,
    speed: 52 + Math.min(day * 4, 34),
    wobble: Math.random() * Math.PI * 2,
    state: 'hunt',
    lurkT: 0,
    dartT: 0,
  };
}

export function spawnMites(state, count) {
  const player = state.player;
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 420 + Math.random() * 260;
    const x = Math.max(40, Math.min(WORLD_W - 40, player.x + Math.cos(angle) * dist));
    const y = Math.max(40, Math.min(WORLD_H - 40, player.y + Math.sin(angle) * dist));
    state.mites.push(createMite(x, y, state.day));
  }
}

export function lightAt(state, x, y) {
  // Returns the radius of the strongest light covering a point, or 0.
  const player = state.player;
  let best = 0;
  if (Math.hypot(x - player.x, y - player.y) < 95) best = Math.max(best, 95);
  for (const s of state.world.structures) {
    const def = s.type === 'campfire' ? 200 : s.type === 'lantern' ? 155 : 70;
    if (Math.hypot(x - s.x, y - s.y) < def) best = Math.max(best, def);
  }
  return best;
}

// Light from built structures only — the player's own hand-lantern does not
// count, so the Gloom's chill still bites away from a fire.
export function structureLightAt(state, x, y) {
  let best = 0;
  for (const s of state.world.structures) {
    const def = s.type === 'campfire' ? 200 : s.type === 'lantern' ? 155 : 70;
    if (Math.hypot(x - s.x, y - s.y) < def) best = Math.max(best, def);
  }
  return best;
}

export function updateMites(state, dt) {
  const player = state.player;
  for (const mite of state.mites) {
    mite.wobble += dt * 3;
    const dx = player.x - mite.x;
    const dy = player.y - mite.y;
    const dist = Math.hypot(dx, dy) || 1;
    const lit = lightAt(state, mite.x, mite.y) > 0;

    if (mite.state === 'hunt') {
      if (lit) {
        mite.state = 'lurk';
        mite.lurkT = 1.5 + Math.random() * 2;
      } else {
        mite.x += (dx / dist) * mite.speed * dt;
        mite.y += (dy / dist) * mite.speed * dt;
      }
    } else if (mite.state === 'lurk') {
      mite.lurkT -= dt;
      // Circle the light's edge, waiting for an opening.
      const tangent = Math.atan2(dy, dx) + Math.PI / 2;
      mite.x += Math.cos(tangent) * 26 * dt + (dx / dist) * 8 * dt;
      mite.y += Math.sin(tangent) * 26 * dt + (dy / dist) * 8 * dt;
      if (mite.lurkT <= 0) {
        if (!lit) mite.state = 'hunt';
        else if (Math.random() < 0.4) {
          mite.state = 'dart';
          mite.dartT = 0.7;
        } else {
          mite.lurkT = 1.5 + Math.random() * 2;
        }
      }
    } else {
      // A dart: a fast straight run at the player, through the light.
      mite.dartT -= dt;
      mite.x += (dx / dist) * mite.speed * 2.1 * dt;
      mite.y += (dy / dist) * mite.speed * 2.1 * dt;
      if (mite.dartT <= 0) mite.state = 'hunt';
    }

    mite.x = Math.max(20, Math.min(WORLD_W - 20, mite.x));
    mite.y = Math.max(20, Math.min(WORLD_H - 20, mite.y));

    if (dist < player.radius + 13) {
      hurtPlayer(state, 8, mite.x, mite.y);
    }
  }
}

// The torch swing: a short arc in front of the player that banishes mites.
export function torchHit(state) {
  const player = state.player;
  const aim = player.aimAngle ?? 0;
  let hits = 0;
  for (let i = state.mites.length - 1; i >= 0; i--) {
    const mite = state.mites[i];
    const dx = mite.x - player.x;
    const dy = mite.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 86) continue;
    let angleDiff = Math.atan2(dy, dx) - aim;
    while (angleDiff > Math.PI) angleDiff -= Math.PI * 2;
    while (angleDiff < -Math.PI) angleDiff += Math.PI * 2;
    if (Math.abs(angleDiff) > 1.1) continue;
    mite.hp -= 2;
    const kb = 130;
    mite.x += (dx / (dist || 1)) * kb * 0.12;
    mite.y += (dy / (dist || 1)) * kb * 0.12;
    burst(state, mite.x, mite.y, '#b78cff', 10);
    if (mite.hp <= 0) {
      state.mites.splice(i, 1);
      state.stats.banished++;
      miteDieSound();
      burst(state, mite.x, mite.y, '#d9b8ff', 16);
      hits++;
    }
  }
  return hits;
}
