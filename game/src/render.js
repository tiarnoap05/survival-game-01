// All canvas drawing for SPORELIGHT: the world, its creatures, the day-night
// lighting, and the HUD — everything in the same hand-drawn art.
import { BLUEPRINTS, RESOURCE_DEFS, WORLD_W, WORLD_H } from './world.js';
import { blueprintCostText } from './player.js';

const VIEW_W = 1280;
const VIEW_H = 720;
const lightCanvas = document.createElement('canvas');
lightCanvas.width = VIEW_W;
lightCanvas.height = VIEW_H;

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function bar(ctx, x, y, w, h, frac, fill, back) {
  ctx.fillStyle = back;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fill();
  if (frac > 0) {
    ctx.fillStyle = fill;
    roundRect(ctx, x, y, w * Math.max(0, Math.min(1, frac)), h, h / 2);
    ctx.fill();
  }
}

function glowCircle(ctx, x, y, r, color, alpha) {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = alpha;
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
}

export function render(ctx, state, animTime) {
  const cam = state.camera;
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.translate(-Math.round(cam.x), -Math.round(cam.y));

  drawGround(ctx, state, cam, animTime);
  drawPond(ctx, state.world.pond, animTime);
  drawPond(ctx, state.world.pond2, animTime);

  const drawables = [];
  for (const t of state.world.trees) drawables.push({ y: t.y, fn: () => drawTree(ctx, t, animTime, state.lightLevel) });
  for (const r of state.world.resources) drawables.push({ y: r.y, fn: () => drawResource(ctx, r, animTime, state.lightLevel) });
  for (const s of state.world.structures) drawables.push({ y: s.y, fn: () => drawStructure(ctx, s, animTime, state.lightLevel) });
  for (const m of state.mites) drawables.push({ y: m.y, fn: () => drawMite(ctx, m, animTime) });
  drawables.push({ y: state.player.y, fn: () => drawPlayer(ctx, state, animTime) });
  drawables.sort((a, b) => a.y - b.y);
  for (const d of drawables) d.fn();

  drawParticles(ctx, state);
  ctx.restore();

  drawLighting(ctx, state, cam, animTime);
  drawHUD(ctx, state, animTime);

  if (state.mode === 'title') drawTitle(ctx, state, animTime);
  if (state.mode === 'over') drawGameOver(ctx, state);
}

function drawGround(ctx, state, cam, animTime) {
  ctx.fillStyle = '#26452e';
  ctx.fillRect(cam.x - 20, cam.y - 20, VIEW_W + 40, VIEW_H + 40);
  const tile = 192;
  const x0 = Math.max(0, Math.floor(cam.x / tile) * tile);
  const y0 = Math.max(0, Math.floor(cam.y / tile) * tile);
  for (let y = y0; y < cam.y + VIEW_H + tile; y += tile) {
    for (let x = x0; x < cam.x + VIEW_W + tile; x += tile) {
      const h = ((x * 31 + y * 17) % 3 + 3) % 3;
      ctx.fillStyle = ['#26452e', '#284c31', '#234127'][h];
      ctx.fillRect(x, y, tile, tile);
    }
  }
  for (const s of state.world.speckles) {
    if (s.x < cam.x - 10 || s.x > cam.x + VIEW_W + 10 || s.y < cam.y - 10 || s.y > cam.y + VIEW_H + 10) continue;
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
    ctx.fill();
  }
  // World edge: the forest fades into fog.
  ctx.strokeStyle = 'rgba(20,40,26,0.9)';
  ctx.lineWidth = 26;
  ctx.strokeRect(4, 4, WORLD_W - 8, WORLD_H - 8);
}

function drawPond(ctx, pond, animTime) {
  ctx.fillStyle = '#1d5c66';
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.r, pond.r * 0.72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#2a7d8a';
  ctx.beginPath();
  ctx.ellipse(pond.x, pond.y, pond.r * 0.82, pond.r * 0.58, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(180,240,255,0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 3; i++) {
    const rr = pond.r * (0.3 + i * 0.22) + Math.sin(animTime * 0.8 + i * 2) * 6;
    ctx.beginPath();
    ctx.ellipse(pond.x, pond.y, rr, rr * 0.6, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
}

function drawTree(ctx, t, animTime, light) {
  const sway = Math.sin(animTime * 0.7 + t.sway) * 3;
  ctx.fillStyle = '#4a3626';
  ctx.fillRect(t.x - 4, t.y - 10, 8, 22);
  ctx.fillStyle = t.hue;
  ctx.beginPath();
  ctx.arc(t.x + sway, t.y - 22, t.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.beginPath();
  ctx.arc(t.x + sway - 6, t.y - 28, t.r * 0.45, 0, Math.PI * 2);
  ctx.fill();
  if (t.glow) {
    const pulse = 0.5 + 0.5 * Math.sin(animTime * 1.4 + t.sway);
    const a = (1 - light) * 0.5 * pulse + 0.12;
    glowCircle(ctx, t.x + sway, t.y - 22, t.r * 1.6, '#7ef0c1', a);
    ctx.fillStyle = '#a9ffd9';
    for (let i = 0; i < 3; i++) {
      const a2 = t.sway + i * 2.1;
      ctx.beginPath();
      ctx.arc(t.x + sway + Math.cos(a2) * t.r * 0.5, t.y - 22 + Math.sin(a2) * t.r * 0.4, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawResource(ctx, r, animTime, light) {
  const bob = Math.sin(animTime * 1.6 + r.phase) * 1.5;
  if (r.type === 'wood') {
    ctx.fillStyle = '#6d5233';
    ctx.save();
    ctx.translate(r.x, r.y);
    ctx.rotate(0.5);
    roundRect(ctx, -16, -6, 32, 12, 6);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#8a6b46';
    ctx.beginPath();
    ctx.arc(r.x + 14, r.y - 2, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (r.type === 'stone') {
    ctx.fillStyle = '#7d8894';
    ctx.beginPath();
    ctx.moveTo(r.x - 13, r.y + 8);
    ctx.lineTo(r.x - 8, r.y - 10);
    ctx.lineTo(r.x + 6, r.y - 12);
    ctx.lineTo(r.x + 14, r.y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#aab4bf';
    ctx.beginPath();
    ctx.moveTo(r.x - 8, r.y - 10);
    ctx.lineTo(r.x + 6, r.y - 12);
    ctx.lineTo(r.x + 2, r.y - 2);
    ctx.closePath();
    ctx.fill();
  } else if (r.type === 'glowcap') {
    const pulse = 0.6 + 0.4 * Math.sin(animTime * 2 + r.phase);
    glowCircle(ctx, r.x, r.y - 8, 26 * pulse, '#7ef0c1', 0.35 + 0.25 * (1 - light));
    ctx.fillStyle = '#e8fff4';
    ctx.fillRect(r.x - 2, r.y - 6, 4, 10);
    ctx.fillStyle = '#37c98d';
    ctx.beginPath();
    ctx.arc(r.x, r.y - 8, 9, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#d7ffe9';
    ctx.beginPath();
    ctx.arc(r.x - 3, r.y - 11, 2, 0, Math.PI * 2);
    ctx.arc(r.x + 4, r.y - 9, 1.6, 0, Math.PI * 2);
    ctx.fill();
  } else if (r.type === 'berry') {
    ctx.fillStyle = '#2f6b3a';
    ctx.beginPath();
    ctx.arc(r.x, r.y - 4, 13, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e58bb1';
    for (let i = 0; i < 4; i++) {
      const a = r.phase + i * 1.7;
      ctx.beginPath();
      ctx.arc(r.x + Math.cos(a) * 7, r.y - 4 + Math.sin(a) * 6 + bob * 0.4, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (r.type === 'fiber') {
    ctx.strokeStyle = '#c9d66b';
    ctx.lineWidth = 2.5;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(r.x + i * 4, r.y + 6);
      ctx.quadraticCurveTo(r.x + i * 6, r.y - 8, r.x + i * 9 + Math.sin(animTime + i) * 2, r.y - 14);
      ctx.stroke();
    }
  }
  // Remaining hits as small pips.
  if (r.hp < r.maxHp) {
    ctx.fillStyle = 'rgba(0,0,0,0.5)';
    ctx.fillRect(r.x - 12, r.y - 30, 24, 5);
    ctx.fillStyle = '#ffd27d';
    ctx.fillRect(r.x - 11, r.y - 29, 22 * (r.hp / r.maxHp), 3);
  }
}

function drawStructure(ctx, s, animTime, light) {
  if (s.type === 'campfire') {
    const flick = 0.75 + 0.25 * Math.sin(animTime * 9 + s.flicker) * Math.sin(animTime * 5.3);
    glowCircle(ctx, s.x, s.y - 8, 90 * flick, '#ff9a3c', 0.5);
    ctx.fillStyle = '#8d929c';
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 15, s.y + Math.sin(a) * 10, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.strokeStyle = '#6d5233';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(s.x - 10, s.y + 4);
    ctx.lineTo(s.x + 10, s.y - 2);
    ctx.moveTo(s.x + 10, s.y + 4);
    ctx.lineTo(s.x - 10, s.y - 2);
    ctx.stroke();
    ctx.fillStyle = '#ff7a1a';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 30 * flick);
    ctx.quadraticCurveTo(s.x + 11, s.y - 10, s.x, s.y + 3);
    ctx.quadraticCurveTo(s.x - 11, s.y - 10, s.x, s.y - 30 * flick);
    ctx.fill();
    ctx.fillStyle = '#ffd27d';
    ctx.beginPath();
    ctx.moveTo(s.x, s.y - 18 * flick);
    ctx.quadraticCurveTo(s.x + 7, s.y - 5, s.x, s.y + 3);
    ctx.quadraticCurveTo(s.x - 7, s.y - 5, s.x, s.y - 18 * flick);
    ctx.fill();
  } else if (s.type === 'lantern') {
    glowCircle(ctx, s.x, s.y - 26, 60, '#7ef0c1', 0.55);
    ctx.fillStyle = '#5a4630';
    ctx.fillRect(s.x - 3, s.y - 22, 6, 26);
    ctx.fillStyle = '#2b2b33';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 28, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#a9ffd9';
    ctx.beginPath();
    ctx.arc(s.x, s.y - 28, 5, 0, Math.PI * 2);
    ctx.fill();
  } else if (s.type === 'shelter') {
    ctx.fillStyle = '#cdbf9a';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y - 6, 30, 20, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#37c98d';
    for (let i = 0; i < 5; i++) {
      const a = Math.PI + (i / 4) * Math.PI;
      ctx.beginPath();
      ctx.arc(s.x + Math.cos(a) * 20, s.y - 6 + Math.sin(a) * 13, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#3a2c1c';
    ctx.beginPath();
    ctx.ellipse(s.x, s.y + 2, 9, 7, 0, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawPlayer(ctx, state, animTime) {
  const p = state.player;
  const bob = Math.sin(animTime * 6) * (Math.hypot(p.vx, p.vy) > 10 ? 1.5 : 0.5);
  const blink = p.invuln > 0 && Math.floor(animTime * 14) % 2 === 0;
  if (blink) ctx.globalAlpha = 0.45;
  // Soft shadow anchors the player on the ground.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 13, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Lantern glow in hand.
  glowCircle(ctx, p.x + p.face * 16, p.y - 6, 62, '#ffd27d', 0.6);
  // Cloak.
  ctx.fillStyle = '#35855f';
  ctx.beginPath();
  ctx.moveTo(p.x - 11, p.y + 12);
  ctx.quadraticCurveTo(p.x - 13, p.y - 8, p.x, p.y - 12);
  ctx.quadraticCurveTo(p.x + 13, p.y - 8, p.x + 11, p.y + 12);
  ctx.quadraticCurveTo(p.x, p.y + 16, p.x - 11, p.y + 12);
  ctx.fill();
  // Hood.
  ctx.fillStyle = '#4a9a76';
  ctx.beginPath();
  ctx.arc(p.x, p.y - 12, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#0c1a14';
  ctx.beginPath();
  ctx.arc(p.x + p.face * 2, p.y - 12, 6, 0, Math.PI * 2);
  ctx.fill();
  // Eyes.
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.arc(p.x + p.face * 3 - 2, p.y - 13, 1.4, 0, Math.PI * 2);
  ctx.arc(p.x + p.face * 3 + 2.5, p.y - 13, 1.4, 0, Math.PI * 2);
  ctx.fill();
  // Lantern.
  ctx.strokeStyle = '#5a4630';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + p.face * 10, p.y - 2);
  ctx.lineTo(p.x + p.face * 16, p.y - 8);
  ctx.stroke();
  ctx.fillStyle = '#ffd27d';
  ctx.beginPath();
  ctx.arc(p.x + p.face * 17, p.y - 10, 4, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;

  // Torch swing arc.
  if (p.swingT > 0) {
    const prog = 1 - p.swingT / 0.28;
    const a0 = p.aimAngle - 1.1 + prog * 2.2;
    ctx.strokeStyle = `rgba(255, 210, 125, ${0.9 * (1 - prog)})`;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.arc(p.x, p.y - 4, 52, a0 - 0.5, a0 + 0.5);
    ctx.stroke();
  }

  // Gather progress ring.
  if (p.gatherTarget && p.gatherProgress > 0) {
    const t = p.gatherTarget;
    ctx.strokeStyle = 'rgba(0,0,0,0.55)';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(t.x, t.y - 24, 13, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#ffd27d';
    ctx.beginPath();
    ctx.arc(t.x, t.y - 24, 13, -Math.PI / 2, -Math.PI / 2 + p.gatherProgress * Math.PI * 2);
    ctx.stroke();
  }
}

function drawMite(ctx, m, animTime) {
  const wob = Math.sin(m.wobble) * 2;
  ctx.fillStyle = 'rgba(10,8,22,0.92)';
  ctx.beginPath();
  ctx.ellipse(m.x, m.y + wob * 0.4, 13, 10 + wob * 0.3, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#b78cff';
  ctx.beginPath();
  ctx.arc(m.x - 4, m.y - 2 + wob * 0.4, 2.4, 0, Math.PI * 2);
  ctx.arc(m.x + 4, m.y - 2 + wob * 0.4, 2.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#e6d4ff';
  ctx.beginPath();
  ctx.arc(m.x - 4, m.y - 2 + wob * 0.4, 1, 0, Math.PI * 2);
  ctx.arc(m.x + 4, m.y - 2 + wob * 0.4, 1, 0, Math.PI * 2);
  ctx.fill();
  // HP pips when hurt.
  if (m.hp < 2) {
    ctx.fillStyle = '#b78cff';
    ctx.fillRect(m.x - 8, m.y - 20, 16 * (m.hp / 2), 3);
  }
}

function drawParticles(ctx, state) {
  for (const pt of state.particles) {
    ctx.globalAlpha = Math.max(0, pt.life / pt.maxLife);
    ctx.fillStyle = pt.color;
    ctx.beginPath();
    ctx.arc(pt.x, pt.y, pt.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  // Ambient drifting spores / fireflies.
  for (const a of state.ambient) {
    const pulse = 0.35 + 0.3 * Math.sin(state.animTime * 1.5 + a.phase);
    ctx.globalAlpha = state.lightLevel < 0.5 ? pulse : pulse * 0.4;
    ctx.fillStyle = state.lightLevel < 0.5 ? '#a9ffd9' : '#ffe9a8';
    ctx.beginPath();
    ctx.arc(a.x, a.y, a.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawLighting(ctx, state, cam, animTime) {
  const darkness = Math.max(0, Math.min(1, 1 - state.lightLevel));
  if (darkness < 0.03) {
    // Day: a warm wash, no darkness.
    const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
    g.addColorStop(0, 'rgba(255, 214, 130, 0.10)');
    g.addColorStop(1, 'rgba(255, 190, 90, 0.05)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    return;
  }
  const lc = lightCanvas.getContext('2d');
  lc.clearRect(0, 0, VIEW_W, VIEW_H);
  lc.globalCompositeOperation = 'source-over';
  lc.fillStyle = `rgba(5, 8, 26, ${0.86 * darkness})`;
  lc.fillRect(0, 0, VIEW_W, VIEW_H);
  lc.globalCompositeOperation = 'destination-out';
  const punch = (wx, wy, r, strength) => {
    const sx = wx - cam.x;
    const sy = wy - cam.y;
    if (sx < -r || sx > VIEW_W + r || sy < -r || sy > VIEW_H + r) return;
    const g = lc.createRadialGradient(sx, sy, 0, sx, sy, r);
    g.addColorStop(0, `rgba(255,255,255,${strength})`);
    g.addColorStop(0.6, `rgba(255,255,255,${strength * 0.6})`);
    g.addColorStop(1, 'rgba(255,255,255,0)');
    lc.fillStyle = g;
    lc.beginPath();
    lc.arc(sx, sy, r, 0, Math.PI * 2);
    lc.fill();
  };
  punch(state.player.x + state.player.face * 16, state.player.y - 8, 110, 0.9);
  for (const s of state.world.structures) {
    const def = s.type === 'campfire' ? 215 : s.type === 'lantern' ? 165 : 80;
    const flick = s.type === 'campfire' ? 1 + 0.08 * Math.sin(animTime * 9 + s.flicker) : 1;
    punch(s.x, s.y - 8, def * flick, 0.95);
  }
  for (const r of state.world.resources) {
    if (r.type !== 'glowcap') continue;
    punch(r.x, r.y - 8, 55, 0.5);
  }
  ctx.drawImage(lightCanvas, 0, 0);
}

function drawHUD(ctx, state, animTime) {
  const p = state.player;
  // Top-left vitals.
  ctx.fillStyle = 'rgba(6, 12, 9, 0.62)';
  roundRect(ctx, 14, 12, 248, 64, 10);
  ctx.fill();
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ff8f8f';
  ctx.fillText('♥', 26, 36);
  bar(ctx, 48, 24, 200, 13, p.hp / p.maxHp, p.hp < 30 ? '#e5484d' : '#5ec96b', 'rgba(255,255,255,0.14)');
  ctx.fillStyle = '#ffb35c';
  ctx.fillText('◉', 26, 60);
  bar(ctx, 48, 48, 200, 13, p.hunger / p.maxHunger, '#f5a623', 'rgba(255,255,255,0.14)');
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.fillText(`${Math.ceil(p.hp)} HP`, 252 - 44, 36);
  ctx.fillText(`${Math.ceil(p.hunger)}`, 252 - 34, 60);

  // Top-center day + clock.
  ctx.fillStyle = 'rgba(6, 12, 9, 0.62)';
  roundRect(ctx, VIEW_W / 2 - 110, 12, 220, 64, 10);
  ctx.fill();
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.textAlign = 'center';
  ctx.fillText(`Day ${state.day}`, VIEW_W / 2, 38);
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8d8';
  ctx.fillText(state.clockText, VIEW_W / 2, 60);
  drawClockDial(ctx, VIEW_W / 2 + 82, 44, state.dayTime);
  ctx.textAlign = 'left';

  // Top-right objective.
  ctx.fillStyle = 'rgba(6, 12, 9, 0.62)';
  roundRect(ctx, VIEW_W - 302, 12, 288, 64, 10);
  ctx.fill();
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('SURVIVE THE GLOOM', VIEW_W - 288, 34);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8d8';
  ctx.fillText(state.objective, VIEW_W - 288, 54);

  // Bottom inventory.
  const slots = ['wood', 'stone', 'fiber', 'glowcap', 'berry'];
  const invW = slots.length * 62 + 12;
  const invX = (VIEW_W - invW) / 2;
  const invY = VIEW_H - 66;
  ctx.fillStyle = 'rgba(6, 12, 9, 0.62)';
  roundRect(ctx, invX, invY, invW, 54, 10);
  ctx.fill();
  slots.forEach((key, i) => {
    const x = invX + 6 + i * 62;
    ctx.fillStyle = 'rgba(255,255,255,0.08)';
    roundRect(ctx, x, invY + 6, 56, 42, 8);
    ctx.fill();
    drawItemIcon(ctx, key, x + 28, invY + 22);
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.fillText(String(p.inv[key] || 0), x + 28, invY + 43);
    ctx.textAlign = 'left';
  });

  // Bottom-left build bar.
  ctx.fillStyle = 'rgba(6, 12, 9, 0.62)';
  roundRect(ctx, 14, VIEW_H - 118, 268, 104, 10);
  ctx.fill();
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('BUILD  (click to place)', 26, VIEW_H - 98);
  ctx.font = '12px system-ui, sans-serif';
  let by = VIEW_H - 80;
  for (const [key, def] of Object.entries(BLUEPRINTS)) {
    const afford = (() => {
      for (const [k, c] of Object.entries(def)) {
        if (k === 'name' || k === 'light' || k === 'key') continue;
        if ((p.inv[k] || 0) < c) return false;
      }
      return true;
    })();
    ctx.fillStyle = state.blueprint === key ? '#ffd27d' : afford ? '#d8f3dc' : '#8a9a8d';
    ctx.fillText(`[${def.key}] ${def.name} — ${blueprintCostText(def)}`, 26, by);
    by += 18;
  }

  // Bottom-right controls.
  ctx.font = '11px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255,255,255,0.6)';
  ctx.textAlign = 'right';
  ctx.fillText('WASD move · E gather · Click/Space torch · Q eat berry · M mute', VIEW_W - 16, VIEW_H - 16);
  ctx.textAlign = 'left';

  // Blueprint ghost preview.
  if (state.blueprint && state.mode === 'playing') {
    const def = BLUEPRINTS[state.blueprint];
    const wx = state.input.mouse.x + state.camera.x;
    const wy = state.input.mouse.y + state.camera.y;
    const ok = Math.hypot(wx - p.x, wy - p.y) <= 340;
    ctx.globalAlpha = 0.65;
    ctx.strokeStyle = ok ? '#7ef0c1' : '#e5484d';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.arc(wx - state.camera.x, wy - state.camera.y, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.globalAlpha = 1;
    ctx.font = '12px system-ui, sans-serif';
    ctx.fillStyle = ok ? '#a9ffd9' : '#ff8f8f';
    ctx.fillText(def.name, wx - state.camera.x - 24, wy - state.camera.y - 32);
  }

  // Cold warning at night outside the light.
  if (state.coldWarning) {
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = `rgba(255, 90, 90, ${0.6 + 0.4 * Math.sin(animTime * 6)})`;
    ctx.fillText('THE GLOOM CHILLS YOU — FIND LIGHT!', VIEW_W / 2, 108);
    ctx.textAlign = 'left';
  }

  // Low health vignette.
  if (p.hp < 30 && state.mode === 'playing') {
    const pulse = 0.25 + 0.15 * Math.sin(animTime * 5);
    const g = ctx.createRadialGradient(VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.35, VIEW_W / 2, VIEW_H / 2, VIEW_H * 0.75);
    g.addColorStop(0, 'rgba(180,0,0,0)');
    g.addColorStop(1, `rgba(180,0,0,${pulse})`);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }

  // Toast.
  if (state.toastT > 0 && state.toast) {
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(6, 12, 9, 0.7)';
    const w = ctx.measureText(state.toast).width + 28;
    roundRect(ctx, VIEW_W / 2 - w / 2, 84, w, 30, 8);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillText(state.toast, VIEW_W / 2, 105);
    ctx.textAlign = 'left';
  }
}

// Miniature item icons drawn with canvas shapes — emoji glyphs do not exist in
// every browser's font set, so the inventory never relies on them.
function drawItemIcon(ctx, type, cx, cy) {
  if (type === 'wood') {
    ctx.fillStyle = '#6d5233';
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(0.5);
    roundRect(ctx, -11, -4, 22, 8, 4);
    ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#c9a06a';
    ctx.beginPath();
    ctx.arc(cx + 10, cy - 1, 3.4, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'stone') {
    ctx.fillStyle = '#9aa3ad';
    ctx.beginPath();
    ctx.moveTo(cx - 9, cy + 6);
    ctx.lineTo(cx - 6, cy - 7);
    ctx.lineTo(cx + 5, cy - 8);
    ctx.lineTo(cx + 9, cy + 5);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#c6cdd4';
    ctx.beginPath();
    ctx.moveTo(cx - 6, cy - 7);
    ctx.lineTo(cx + 5, cy - 8);
    ctx.lineTo(cx + 1, cy - 1);
    ctx.closePath();
    ctx.fill();
  } else if (type === 'fiber') {
    ctx.strokeStyle = '#c9d66b';
    ctx.lineWidth = 2;
    for (let i = -2; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(cx + i * 3.4, cy + 7);
      ctx.quadraticCurveTo(cx + i * 4.5, cy - 4, cx + i * 7, cy - 9);
      ctx.stroke();
    }
  } else if (type === 'glowcap') {
    ctx.fillStyle = '#e8fff4';
    ctx.fillRect(cx - 1.6, cy - 2, 3.2, 8);
    ctx.fillStyle = '#37c98d';
    ctx.beginPath();
    ctx.arc(cx, cy - 3, 7, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#d7ffe9';
    ctx.beginPath();
    ctx.arc(cx - 2.5, cy - 5, 1.4, 0, Math.PI * 2);
    ctx.arc(cx + 3, cy - 4, 1.1, 0, Math.PI * 2);
    ctx.fill();
  } else if (type === 'berry') {
    ctx.fillStyle = '#2f6b3a';
    ctx.beginPath();
    ctx.arc(cx, cy, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#e58bb1';
    for (let i = 0; i < 3; i++) {
      const a = 0.8 + i * 2.1;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * 4.5, cy + Math.sin(a) * 4, 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawClockDial(ctx, x, y, dayTime) {
  ctx.strokeStyle = 'rgba(255,255,255,0.35)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, 13, 0, Math.PI * 2);
  ctx.stroke();
  const angle = -Math.PI / 2 + dayTime * Math.PI * 2;
  const sx = x + Math.cos(angle) * 9;
  const sy = y + Math.sin(angle) * 9;
  ctx.fillStyle = dayTime < 0.55 || dayTime > 0.95 ? '#ffd27d' : '#b78cff';
  ctx.beginPath();
  ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawTitle(ctx, state, animTime) {
  ctx.fillStyle = 'rgba(4, 8, 6, 0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const pulse = 0.6 + 0.4 * Math.sin(animTime * 1.2);
  glowCircle(ctx, VIEW_W / 2, 210, 180, '#7ef0c1', 0.25 * pulse);
  ctx.textAlign = 'center';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillStyle = '#a9ffd9';
  ctx.fillText('SPORELIGHT', VIEW_W / 2, 190);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('— Survive the Gloom —', VIEW_W / 2, 230);
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillStyle = '#d8f3dc';
  ctx.fillText('A lantern-bearer lost in a glowing fungal forest. Gather by day,', VIEW_W / 2, 280);
  ctx.fillText('raise light against the dark, and do not let the Gloom take you.', VIEW_W / 2, 304);
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText('WASD move · E gather · Click / Space torch swing · 1/2/3 build · Q eat berry', VIEW_W / 2, 360);
  ctx.fillText('Campfire 3 wood + 2 stone · Lantern 2 wood + 2 glowcap · Shelter 5 wood + 3 fiber', VIEW_W / 2, 386);
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillStyle = `rgba(255, 233, 168, ${0.6 + 0.4 * Math.sin(animTime * 3)})`;
  ctx.fillText('CLICK OR PRESS ENTER TO BEGIN', VIEW_W / 2, 452);
  ctx.textAlign = 'left';
}

function drawGameOver(ctx, state) {
  ctx.fillStyle = 'rgba(4, 4, 10, 0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.textAlign = 'center';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillStyle = '#b78cff';
  ctx.fillText('THE GLOOM TAKES YOU', VIEW_W / 2, 240);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#e8e0ff';
  ctx.fillText(`You survived ${state.day - 1} ${state.day - 1 === 1 ? 'day' : 'days'} in the fungal forest.`, VIEW_W / 2, 290);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cfe8d8';
  ctx.fillText(
    `Gathered ${state.stats.gathered} · Built ${state.stats.built} · Banished ${state.stats.banished} mites`,
    VIEW_W / 2,
    326,
  );
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = '#ffe9a8';
  ctx.fillText('Press R to try again', VIEW_W / 2, 392);
  ctx.textAlign = 'left';
}
