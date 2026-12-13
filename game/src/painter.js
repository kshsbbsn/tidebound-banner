// Tidebound Banner — all drawing. One 1280×720 canvas: the battlefield
// on the left, the turn order along the top, and the command panel on
// the right. Every sprite is drawn in code — terrain, cloaked units with
// banners and weapons, range highlights, panels and overlays.

import { COLS, ROWS, CLASSES, MISSIONS, HOW_TO } from './data.js';
import {
  active, byId, reachable, targetsFrom, abilityTargets, living, terrainAt,
} from './engine.js';

export const W = 1280;
export const H = 720;
export const TILE = 58;
export const OX = 22;
export const OY = 138;
export const PANEL_X = 736;

const GOLD = '#e8c268';
const PARCH = '#f2e6c9';
const INK = '#1d2433';

export const tileCentre = (x, y) => ({
  x: OX + x * TILE + TILE / 2,
  y: OY + y * TILE + TILE / 2,
});

// Every clickable rectangle in the game, in one place, so the painter
// draws exactly what the boot layer hit-tests.
export function getButtons(battle, ui) {
  const buttons = [];
  if (ui.screen === 'menu') {
    MISSIONS.forEach((m, i) => {
      buttons.push({ id: `mission:${i}`, x: 190 + i * 310, y: 430, w: 280, h: 120 });
    });
    buttons.push({ id: 'help', x: 540, y: 590, w: 200, h: 48 });
    return buttons;
  }
  if (ui.screen === 'help') {
    buttons.push({ id: 'back', x: 540, y: 620, w: 200, h: 48 });
    return buttons;
  }
  buttons.push({ id: 'ability', x: PANEL_X + 18, y: 408, w: 318, h: 62 });
  buttons.push({ id: 'wait', x: PANEL_X + 348, y: 408, w: 156, h: 62 });
  buttons.push({ id: 'menu', x: PANEL_X + 348, y: 22, w: 72, h: 34 });
  buttons.push({ id: 'mute', x: PANEL_X + 430, y: 22, w: 74, h: 34 });
  buttons.push({ id: 'help', x: PANEL_X + 266, y: 22, w: 72, h: 34 });
  if (battle.winner) {
    buttons.push({ id: 'next', x: 330, y: 500, w: 250, h: 56 });
    buttons.push({ id: 'retry', x: 600, y: 500, w: 180, h: 56 });
  }
  return buttons;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function panel(ctx, x, y, w, h, fill = 'rgba(24,32,48,0.92)') {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  roundRect(ctx, x, y, w, h, 14);
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.strokeStyle = 'rgba(232,194,104,0.55)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function text(ctx, str, x, y, size, colour = PARCH, align = 'left', weight = '600', font = 'Georgia, serif') {
  ctx.fillStyle = colour;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align;
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x, y);
}

function wrap(ctx, str, x, y, maxWidth, size, colour, lineHeight = size * 1.25) {
  ctx.font = `500 ${size}px Georgia, serif`;
  const words = str.split(' ');
  let line = '', yy = y;
  for (const word of words) {
    const trial = line ? `${line} ${word}` : word;
    if (ctx.measureText(trial).width > maxWidth && line) {
      text(ctx, line, x, yy, size, colour, 'left', '500');
      line = word;
      yy += lineHeight;
    } else line = trial;
  }
  if (line) text(ctx, line, x, yy, size, colour, 'left', '500');
  return yy;
}

// ---- terrain -------------------------------------------------------------
function drawTile(ctx, battle, x, y, time) {
  const px = OX + x * TILE, py = OY + y * TILE;
  const kind = battle.map[y][x];
  const checker = (x + y) % 2 === 0;
  const base = {
    '.': checker ? '#5d8a4c' : '#557f45',
    s: checker ? '#d9bd85' : '#cfb278',
    f: checker ? '#3f6b3a' : '#395f34',
    h: checker ? '#8a9a58' : '#7e8e50',
    r: checker ? '#8d8578' : '#7f776a',
    b: '#9a6b42',
    w: checker ? '#2e6f9e' : '#2a6694',
  }[kind];
  ctx.fillStyle = base;
  ctx.fillRect(px, py, TILE, TILE);
  // soft top light so the board reads as one lit field, not a checkerboard
  const grad = ctx.createLinearGradient(px, py, px, py + TILE);
  grad.addColorStop(0, 'rgba(255,255,240,0.10)');
  grad.addColorStop(1, 'rgba(0,0,0,0.12)');
  ctx.fillStyle = grad;
  ctx.fillRect(px, py, TILE, TILE);

  if (kind === 'f') {
    for (const [tx, ty, s] of [[16, 34, 1], [36, 26, 1.25], [27, 44, 0.85]]) {
      ctx.fillStyle = '#5a3d22';
      ctx.fillRect(px + tx - 2, py + ty, 4, 9);
      ctx.fillStyle = '#234d27';
      ctx.beginPath();
      ctx.moveTo(px + tx, py + ty - 22 * s);
      ctx.lineTo(px + tx - 11 * s, py + ty + 2);
      ctx.lineTo(px + tx + 11 * s, py + ty + 2);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#2f6633';
      ctx.beginPath();
      ctx.moveTo(px + tx, py + ty - 22 * s);
      ctx.lineTo(px + tx - 7 * s, py + ty - 6 * s);
      ctx.lineTo(px + tx + 7 * s, py + ty - 6 * s);
      ctx.closePath();
      ctx.fill();
    }
  } else if (kind === 'h') {
    ctx.strokeStyle = 'rgba(70,80,40,0.7)';
    ctx.lineWidth = 3;
    for (const [r, dy] of [[20, 40], [13, 34], [6, 28]]) {
      ctx.beginPath();
      ctx.arc(px + 29, py + dy, r, Math.PI * 1.08, Math.PI * 1.92);
      ctx.stroke();
    }
    ctx.fillStyle = '#e8e2c8';
    ctx.beginPath();
    ctx.moveTo(px + 29, py + 12);
    ctx.lineTo(px + 23, py + 22);
    ctx.lineTo(px + 35, py + 22);
    ctx.closePath();
    ctx.fill();
  } else if (kind === 'r') {
    ctx.fillStyle = '#6e675c';
    ctx.fillRect(px + 8, py + 30, 16, 18);
    ctx.fillRect(px + 34, py + 18, 13, 30);
    ctx.fillRect(px + 22, py + 40, 20, 8);
    ctx.strokeStyle = 'rgba(40,36,30,0.55)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(px + 8, py + 30, 16, 18);
    ctx.strokeRect(px + 34, py + 18, 13, 30);
    ctx.beginPath();
    ctx.moveTo(px + 34, py + 28); ctx.lineTo(px + 47, py + 28);
    ctx.moveTo(px + 8, py + 39); ctx.lineTo(px + 24, py + 39);
    ctx.stroke();
  } else if (kind === 'w') {
    ctx.strokeStyle = 'rgba(190,230,255,0.65)';
    ctx.lineWidth = 2.5;
    for (let i = 0; i < 3; i++) {
      const wy = py + 14 + i * 16;
      const off = Math.sin(time * 1.6 + x * 1.3 + i * 2) * 4;
      ctx.beginPath();
      ctx.moveTo(px + 8 + off, wy);
      ctx.quadraticCurveTo(px + 20 + off, wy - 5, px + 32 + off, wy);
      ctx.quadraticCurveTo(px + 42 + off, wy + 4, px + 50 + off, wy);
      ctx.stroke();
    }
  } else if (kind === 'b') {
    ctx.fillStyle = '#7c5330';
    for (let i = 0; i < 4; i++) ctx.fillRect(px + 3, py + 6 + i * 13, TILE - 6, 9);
    ctx.fillStyle = '#5f3f24';
    ctx.fillRect(px + 6, py, 5, TILE);
    ctx.fillRect(px + TILE - 11, py, 5, TILE);
  } else if (kind === 's') {
    ctx.fillStyle = 'rgba(160,125,70,0.5)';
    for (const [dx, dy] of [[14, 18], [38, 30], [24, 44], [46, 12]]) {
      ctx.beginPath();
      ctx.arc(px + dx, py + dy, 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
  } else {
    ctx.strokeStyle = 'rgba(40,80,35,0.45)';
    ctx.lineWidth = 1.6;
    for (const [dx, dy] of [[12, 44], [44, 16], [30, 50]]) {
      ctx.beginPath();
      ctx.moveTo(px + dx, py + dy);
      ctx.lineTo(px + dx - 3, py + dy - 7);
      ctx.moveTo(px + dx + 4, py + dy);
      ctx.lineTo(px + dx + 6, py + dy - 8);
      ctx.stroke();
    }
  }
  ctx.strokeStyle = 'rgba(20,28,18,0.35)';
  ctx.lineWidth = 1;
  ctx.strokeRect(px + 0.5, py + 0.5, TILE - 1, TILE - 1);
}

// ---- units ---------------------------------------------------------------
function drawUnit(ctx, unit, time, isActive, isInspect) {
  const c = CLASSES[unit.cls];
  const centre = tileCentre(unit.px, unit.py);
  let cx = centre.x, cy = centre.y + 2;
  if (unit.lunge > 0 && unit.lungeToward) {
    const t = tileCentre(unit.lungeToward.x, unit.lungeToward.y);
    const k = Math.sin((0.3 - unit.lunge) / 0.3 * Math.PI) * 0.32;
    cx += (t.x - cx) * k;
    cy += (t.y - cy) * k;
  }
  const bob = Math.sin(time * 2.4 + unit.id * 1.7) * 1.6;
  const team = unit.side === 'player' ? '#57b6ff' : '#ff6a5e';

  // ground shadow and team ring
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(cx, cy + 20, 19, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team;
  ctx.lineWidth = isActive ? 3.5 : 2;
  ctx.beginPath();
  ctx.ellipse(cx, cy + 20, 20, 7, 0, 0, Math.PI * 2);
  ctx.stroke();
  if (isActive) {
    const pulse = 24 + Math.sin(time * 5) * 3;
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy + 20, pulse, pulse * 0.36, 0, 0, Math.PI * 2);
    ctx.stroke();
    // bouncing arrow over the active unit
    ctx.fillStyle = GOLD;
    const ay = cy - 38 + Math.sin(time * 5) * 3;
    ctx.beginPath();
    ctx.moveTo(cx - 7, ay);
    ctx.lineTo(cx + 7, ay);
    ctx.lineTo(cx, ay + 10);
    ctx.closePath();
    ctx.fill();
  }
  if (isInspect && !isActive) {
    ctx.strokeStyle = 'rgba(255,255,255,0.8)';
    ctx.setLineDash([4, 4]);
    ctx.beginPath();
    ctx.ellipse(cx, cy + 20, 23, 8.5, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  // cloak body
  const top = cy - 16 + bob;
  ctx.fillStyle = unit.flash > 0 ? '#ffffff' : c.cloak;
  ctx.beginPath();
  ctx.moveTo(cx - 15, cy + 20);
  ctx.quadraticCurveTo(cx - 14, top + 6, cx - 7, top);
  ctx.lineTo(cx + 7, top);
  ctx.quadraticCurveTo(cx + 14, top + 6, cx + 15, cy + 20);
  ctx.closePath();
  ctx.fill();
  // chest plate in class colour
  ctx.fillStyle = unit.flash > 0 ? '#ffe9e9' : c.colour;
  roundRect(ctx, cx - 8, top + 8, 16, 17, 5);
  ctx.fill();
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  // belt
  ctx.fillStyle = '#3a2c1c';
  ctx.fillRect(cx - 9, top + 24, 18, 4);
  ctx.fillStyle = GOLD;
  ctx.fillRect(cx - 2.5, top + 24.5, 5, 3);

  // head with hood / helm in class colour
  ctx.fillStyle = '#f0c8a0';
  ctx.beginPath();
  ctx.arc(cx, top - 6, 8.5, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = c.colour;
  ctx.beginPath();
  ctx.arc(cx, top - 8, 9.5, Math.PI * 0.95, Math.PI * 2.05);
  ctx.quadraticCurveTo(cx, top - 20, cx - 9.5, top - 8);
  ctx.fill();
  if (unit.cls === 'knight' || unit.cls === 'brute' || unit.cls === 'warden') {
    ctx.fillStyle = '#c8ccd4';
    ctx.fillRect(cx - 8, top - 13, 16, 5);
    ctx.fillStyle = team;
    ctx.fillRect(cx - 1.5, top - 21, 3, 9);
  }
  // eyes
  ctx.fillStyle = INK;
  ctx.beginPath();
  ctx.arc(cx - 3, top - 5, 1.3, 0, Math.PI * 2);
  ctx.arc(cx + 3, top - 5, 1.3, 0, Math.PI * 2);
  ctx.fill();

  // weapon, by class family
  ctx.strokeStyle = '#d8dbe2';
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  const wx = cx + 13, wy = top + 14;
  if (['archer', 'crossbow'].includes(unit.cls)) {
    ctx.strokeStyle = '#7c5330';
    ctx.beginPath();
    ctx.arc(wx, wy, 11, -Math.PI * 0.45, Math.PI * 0.45);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(wx + 7.8, wy - 7.8);
    ctx.lineTo(wx + 7.8, wy + 7.8);
    ctx.stroke();
  } else if (['mage', 'hexer', 'cleric', 'shaman', 'warden'].includes(unit.cls)) {
    ctx.strokeStyle = '#6b4a2a';
    ctx.beginPath();
    ctx.moveTo(wx, wy + 14);
    ctx.lineTo(wx + 2, wy - 14);
    ctx.stroke();
    const glow = 4 + Math.sin(time * 4 + unit.id) * 1.2;
    ctx.fillStyle = unit.cls.includes('cleric') || unit.cls === 'shaman' ? '#8fe388' : '#ffb35e';
    ctx.beginPath();
    ctx.arc(wx + 2, wy - 16, glow, 0, Math.PI * 2);
    ctx.fill();
  } else if (['lancer', 'raider'].includes(unit.cls)) {
    ctx.beginPath();
    ctx.moveTo(wx - 4, wy + 15);
    ctx.lineTo(wx + 6, wy - 17);
    ctx.stroke();
    ctx.fillStyle = '#e8ecf2';
    ctx.beginPath();
    ctx.moveTo(wx + 6, wy - 22);
    ctx.lineTo(wx + 2, wy - 14);
    ctx.lineTo(wx + 10, wy - 13);
    ctx.closePath();
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.moveTo(wx - 2, wy + 10);
    ctx.lineTo(wx + 7, wy - 13);
    ctx.stroke();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(wx - 5, wy + 6);
    ctx.lineTo(wx + 3, wy + 11);
    ctx.stroke();
  }
  // shield for the front line
  if (['knight', 'brute', 'warden'].includes(unit.cls)) {
    ctx.fillStyle = c.colour;
    ctx.beginPath();
    ctx.moveTo(cx - 19, top + 6);
    ctx.lineTo(cx - 8, top + 6);
    ctx.lineTo(cx - 8, top + 20);
    ctx.quadraticCurveTo(cx - 13.5, top + 27, cx - 19, top + 20);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = GOLD;
    ctx.lineWidth = 1.4;
    ctx.stroke();
  }

  // class glyph badge
  ctx.fillStyle = 'rgba(20,26,40,0.92)';
  ctx.beginPath();
  ctx.arc(cx - 16, top - 14, 9, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team;
  ctx.lineWidth = 1.5;
  ctx.stroke();
  text(ctx, c.glyph, cx - 16, top - 13, 12, '#ffffff', 'center', '700');

  // HP bar with numbers
  const bw = 44, bx = cx - bw / 2, by = cy + 26;
  ctx.fillStyle = 'rgba(10,14,22,0.85)';
  roundRect(ctx, bx - 1, by - 1, bw + 2, 10, 4);
  ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#62c95e' : frac > 0.25 ? '#e8b93d' : '#e04a3a';
  if (frac > 0) {
    roundRect(ctx, bx, by, bw * frac, 8, 3);
    ctx.fill();
  }
  text(ctx, `${unit.hp}`, cx, by + 4.5, 9, '#ffffff', 'center', '800', 'Arial, sans-serif');
  if (unit.shield > 0) text(ctx, '🛡', cx + 24, by + 4, 11, '#9fd0ff', 'center');
  if (unit.cd > 0) text(ctx, `⏳${unit.cd}`, cx - 26, by + 4, 9, '#cfd8e8', 'center', '700', 'Arial, sans-serif');
}

// ---- highlights ----------------------------------------------------------
function drawHighlights(ctx, battle, ui, time) {
  const unit = active(battle);
  if (!unit || battle.winner || ui.screen !== 'battle') return;
  const playerTurn = unit.side === 'player' && !ui.animating;
  if (!playerTurn) return;
  const pulse = 0.55 + Math.sin(time * 4) * 0.18;

  if (battle.phase === 'ability') {
    for (const t of abilityTargets(battle, unit)) {
      ctx.fillStyle = `rgba(190,110,255,${pulse * 0.55})`;
      ctx.fillRect(OX + t.x * TILE + 2, OY + t.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.strokeStyle = '#d8a6ff';
      ctx.lineWidth = 2;
      ctx.strokeRect(OX + t.x * TILE + 2, OY + t.y * TILE + 2, TILE - 4, TILE - 4);
    }
    // nova blast preview around the cursor
    if (CLASSES[unit.cls].ability.kind === 'nova' && battle.hover) {
      ctx.fillStyle = 'rgba(255,140,50,0.45)';
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const x = battle.hover.x + dx, y = battle.hover.y + dy;
        if (x >= 0 && y >= 0 && x < COLS && y < ROWS) {
          ctx.fillRect(OX + x * TILE + 1, OY + y * TILE + 1, TILE - 2, TILE - 2);
        }
      }
    }
    return;
  }

  if (battle.phase === 'move') {
    for (const node of reachable(battle, unit).values()) {
      if (node.x === unit.x && node.y === unit.y) continue;
      ctx.fillStyle = `rgba(70,160,255,${pulse * 0.5})`;
      ctx.fillRect(OX + node.x * TILE + 2, OY + node.y * TILE + 2, TILE - 4, TILE - 4);
      ctx.fillStyle = 'rgba(220,240,255,0.9)';
      ctx.beginPath();
      ctx.arc(OX + node.x * TILE + TILE / 2, OY + node.y * TILE + TILE / 2, 3.5, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  // strikeable foes glow red in both phases
  for (const foe of targetsFrom(battle, unit)) {
    const px = OX + foe.x * TILE, py = OY + foe.y * TILE;
    ctx.fillStyle = `rgba(255,70,50,${pulse * 0.42})`;
    ctx.fillRect(px + 2, py + 2, TILE - 4, TILE - 4);
    ctx.strokeStyle = '#ff7a5e';
    ctx.lineWidth = 2.5;
    const c = 13;
    for (const [sx, sy, dx, dy] of [[px + 3, py + 3, 1, 1], [px + TILE - 3, py + 3, -1, 1],
      [px + 3, py + TILE - 3, 1, -1], [px + TILE - 3, py + TILE - 3, -1, -1]]) {
      ctx.beginPath();
      ctx.moveTo(sx + dx * c, sy);
      ctx.lineTo(sx, sy);
      ctx.lineTo(sx, sy + dy * c);
      ctx.stroke();
    }
  }
  // cursor
  const cur = battle.hover || battle.cursor;
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 2;
  ctx.strokeRect(OX + cur.x * TILE + 1, OY + cur.y * TILE + 1, TILE - 2, TILE - 2);
}

// ---- chrome: top bar, turn order, command panel --------------------------
function drawTopBar(ctx, battle, ui) {
  const mission = MISSIONS[battle.mission];
  panel(ctx, 16, 12, 700, 52);
  text(ctx, '⚑ TIDEBound BANNER'.toUpperCase(), 34, 30, 19, GOLD, 'left', '800');
  text(ctx, `${mission.name} · Round ${battle.round} · ${mission.objective}`,
    34, 52, 13.5, '#cfd8e8', 'left', '500');
  const foes = living(battle, 'enemy').length;
  const heroes = living(battle, 'player').length;
  text(ctx, `Heroes ${heroes}  ⚔  Foes ${foes}`, 698, 38, 15, PARCH, 'right', '700');

  for (const b of getButtons(battle, ui)) {
    if (!['menu', 'mute', 'help'].includes(b.id)) continue;
    panel(ctx, b.x, b.y, b.w, b.h, 'rgba(38,50,72,0.95)');
    const label = b.id === 'menu' ? '☰ Menu' : b.id === 'help' ? '? Help' : ui.muted ? '🔇 Off' : '🔊 On';
    text(ctx, label, b.x + b.w / 2, b.y + b.h / 2 + 1, 14, PARCH, 'center', '700');
  }
}

function drawTurnOrder(ctx, battle) {
  panel(ctx, 16, 72, 700, 58);
  text(ctx, 'TURN', 28, 92, 10.5, GOLD, 'left', '800', 'Arial, sans-serif');
  text(ctx, 'ORDER', 28, 108, 10.5, GOLD, 'left', '800', 'Arial, sans-serif');
  const order = [battle.activeId, ...battle.queue]
    .map((id) => byId(battle, id))
    .filter((u) => u && !u.dead);
  order.slice(0, 11).forEach((unit, i) => {
    const x = 104 + i * 54, y = 101;
    const isActive = i === 0;
    const r = isActive ? 24 : 19;
    ctx.fillStyle = unit.side === 'player' ? '#24507e' : '#6e2417';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = isActive ? GOLD : unit.side === 'player' ? '#57b6ff' : '#ff6a5e';
    ctx.lineWidth = isActive ? 3.5 : 2;
    ctx.stroke();
    text(ctx, CLASSES[unit.cls].glyph, x, y - 4, isActive ? 19 : 15, '#ffffff', 'center', '700');
    text(ctx, unit.name.replace('The ', ''), x, y + 11, 8, '#ffffff', 'center', '700', 'Arial, sans-serif');
    // mini hp arc
    ctx.strokeStyle = '#62c95e';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, r - 3, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * (unit.hp / unit.maxHp));
    ctx.stroke();
    if (i < Math.min(order.length, 11) - 1) {
      text(ctx, '›', x + 27, y, 16, 'rgba(242,230,201,0.6)', 'center', '700');
    }
  });
  // (the acting unit is the gold-ringed first chip; the panel names it)
}

function statBox(ctx, x, y, label, value) {
  panel(ctx, x, y, 76, 46, 'rgba(38,50,72,0.9)');
  text(ctx, label, x + 38, y + 13, 10, GOLD, 'center', '800', 'Arial, sans-serif');
  text(ctx, String(value), x + 38, y + 32, 18, '#ffffff', 'center', '800', 'Arial, sans-serif');
}

function drawPanel(ctx, battle, ui, time) {
  panel(ctx, PANEL_X, 64, 528, 642);
  const unit = byId(battle, battle.inspectId) || active(battle);
  if (!unit) return;
  const c = CLASSES[unit.cls];
  const isActive = unit.id === battle.activeId;

  // portrait medallion: the same unit, drawn large on a pedestal
  ctx.fillStyle = unit.side === 'player' ? '#1d3a5c' : '#4d1a12';
  ctx.beginPath();
  ctx.arc(PANEL_X + 74, 138, 52, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isActive ? GOLD : unit.side === 'player' ? '#57b6ff' : '#ff6a5e';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.save();
  ctx.beginPath();
  ctx.arc(PANEL_X + 74, 138, 50, 0, Math.PI * 2);
  ctx.clip();
  const ghost = { ...unit, px: 0, py: 0, lunge: 0, flash: 0, cd: 0, shield: 0 };
  ctx.translate(PANEL_X + 74 - TILE / 2, 138 - TILE / 2 + 6);
  ctx.scale(1.55, 1.55);
  ctx.translate(-OX, -OY);
  drawUnit(ctx, ghost, time, false, false);
  ctx.restore();

  text(ctx, unit.name, PANEL_X + 142, 104, 30, '#ffffff', 'left', '800');
  text(ctx, `${c.title} · ${unit.side === 'player' ? 'Tidebound Company' : 'Reef Clan'}${isActive ? ' · ACTING NOW' : ''}`,
    PANEL_X + 142, 132, 14.5, isActive ? GOLD : '#cfd8e8', 'left', '600');
  wrap(ctx, c.blurb, PANEL_X + 142, 156, 360, 13.5, '#aebbd2');

  // HP bar
  const hx = PANEL_X + 18, hy = 204, hw = 492;
  ctx.fillStyle = 'rgba(10,14,22,0.9)';
  roundRect(ctx, hx, hy, hw, 22, 8);
  ctx.fill();
  const frac = Math.max(0, unit.hp / unit.maxHp);
  ctx.fillStyle = frac > 0.5 ? '#62c95e' : frac > 0.25 ? '#e8b93d' : '#e04a3a';
  if (frac > 0) {
    roundRect(ctx, hx + 2, hy + 2, (hw - 4) * frac, 18, 6);
    ctx.fill();
  }
  text(ctx, `HP  ${unit.hp} / ${unit.maxHp}${unit.shield ? `   🛡 +${unit.shield} DEF` : ''}`,
    hx + hw / 2, hy + 12, 14, '#ffffff', 'center', '800', 'Arial, sans-serif');

  const ground = terrainAt(battle, unit.x, unit.y);
  statBox(ctx, PANEL_X + 18, 238, 'ATTACK', unit.atk);
  statBox(ctx, PANEL_X + 102, 238, 'DEFENCE', unit.def + unit.shield);
  statBox(ctx, PANEL_X + 186, 238, 'MOVE', unit.move);
  statBox(ctx, PANEL_X + 270, 238, 'RANGE', unit.range[0] === unit.range[1] ? unit.range[0] : `${unit.range[0]}–${unit.range[1]}`);
  statBox(ctx, PANEL_X + 354, 238, 'SPEED', unit.speed);
  statBox(ctx, PANEL_X + 438, 238, 'KILLS', unit.kills);
  text(ctx, `Standing on ${ground.name}${ground.def ? ` (+${ground.def} defence)` : ''} · tile ${unit.x + 1},${unit.y + 1}`,
    PANEL_X + 18, 302, 13.5, '#aebbd2', 'left', '500');

  // forecast / hint strip
  panel(ctx, PANEL_X + 18, 318, 492, 76, 'rgba(16,22,36,0.95)');
  if (ui.forecast) {
    const f = ui.forecast;
    text(ctx, `⚔ ${f.attacker} → ${f.defender}`, PANEL_X + 36, 338, 16, GOLD, 'left', '800');
    text(ctx, `Damage ${f.damage}${f.lethal ? '  ·  LETHAL!' : ''}${f.counter ? `  ·  Counter ${f.counter}` : '  ·  No counter'}`,
      PANEL_X + 36, 366, 15, f.lethal ? '#ff9a8a' : PARCH, 'left', '700');
  } else if (battle.winner) {
    text(ctx, battle.winner === 'player' ? '★ Mission complete!' : '✝ The company has fallen.',
      PANEL_X + 36, 356, 17, GOLD, 'left', '800');
  } else if (active(battle)?.side === 'enemy' || ui.animating) {
    text(ctx, '⏳ Enemy is acting… watch the turn order.', PANEL_X + 36, 344, 15.5, '#ff9a8a', 'left', '700');
    wrap(ctx, 'Blue heroes are yours; red foes are the reef clan. Forest, hills and ruins blunt every blow.',
      PANEL_X + 36, 368, 456, 13, '#aebbd2');
  } else if (battle.phase === 'ability') {
    text(ctx, `✦ Choose a target for ${c.ability.name} — Esc cancels.`,
      PANEL_X + 36, 356, 15.5, '#d8a6ff', 'left', '700');
  } else if (battle.phase === 'act') {
    text(ctx, 'Moved. Now strike a red foe, use the ability, or Wait.',
      PANEL_X + 36, 344, 15.5, PARCH, 'left', '700');
    wrap(ctx, 'Hover a foe to see the damage forecast before you commit.',
      PANEL_X + 36, 368, 456, 13, '#aebbd2');
  } else {
    text(ctx, 'Blue = move · Red = strike · Gold = ability',
      PANEL_X + 36, 344, 15.5, PARCH, 'left', '700');
    wrap(ctx, 'Click a blue tile to move, a red foe to attack at once, or press 1 for the ability.',
      PANEL_X + 36, 368, 456, 13, '#aebbd2');
  }

  // ability + wait buttons
  const acting = active(battle);
  const canAct = acting && acting.side === 'player' && !ui.animating && !battle.winner;
  for (const b of getButtons(battle, ui)) {
    if (b.id === 'ability') {
      const ready = canAct && acting.cd === 0;
      panel(ctx, b.x, b.y, b.w, b.h,
        battle.phase === 'ability' ? 'rgba(120,70,180,0.95)'
          : ready ? 'rgba(146,104,28,0.97)' : 'rgba(52,60,78,0.9)');
      const ab = CLASSES[acting?.cls || unit.cls].ability;
      text(ctx, `${ab.icon} ${ab.name}${acting && acting.cd > 0 ? `  (⏳ ${acting.cd})` : '  [1]'}`,
        b.x + 18, b.y + 20, 17, '#ffffff', 'left', '800');
      text(ctx, ab.text, b.x + 18, b.y + 44, 11.5, 'rgba(255,255,255,0.85)', 'left', '500');
    }
    if (b.id === 'wait') {
      panel(ctx, b.x, b.y, b.w, b.h, canAct ? 'rgba(38,70,110,0.97)' : 'rgba(52,60,78,0.9)');
      text(ctx, '⏭ Wait', b.x + b.w / 2, b.y + 22, 17, '#ffffff', 'center', '800');
      text(ctx, 'end turn [Space]', b.x + b.w / 2, b.y + 44, 11.5, 'rgba(255,255,255,0.8)', 'center', '500');
    }
  }

  // battle log
  text(ctx, 'BATTLE LOG', PANEL_X + 18, 492, 11, GOLD, 'left', '800', 'Arial, sans-serif');
  battle.log.slice(0, 6).forEach((line, i) => {
    text(ctx, line, PANEL_X + 18, 514 + i * 21, 13.5,
      i === 0 ? '#ffffff' : 'rgba(207,216,232,0.75)', 'left', i === 0 ? '700' : '500');
  });
  text(ctx, 'Arrows + Enter · 1 ability · Space wait · Esc cancel · H help · M mute',
    PANEL_X + 18, 688, 12, 'rgba(174,187,210,0.8)', 'left', '500', 'Arial, sans-serif');
}

// ---- overlays ------------------------------------------------------------
function drawMenu(ctx, battle, ui, time) {
  ctx.fillStyle = 'rgba(10,16,30,0.78)';
  ctx.fillRect(0, 0, W, H);
  text(ctx, '⚑', W / 2, 108, 54, GOLD, 'center', '800');
  text(ctx, 'TIDEBOUND BANNER', W / 2, 172, 64, '#ffffff', 'center', '800');
  text(ctx, 'Turn-based tactics on a drowned coast — six heroes, three battles, one dark lighthouse.',
    W / 2, 218, 18, PARCH, 'center', '500');
  text(ctx, 'Move on the blue tiles · strike the red foes · mind the turn order · use every ability',
    W / 2, 250, 15, '#aebbd2', 'center', '500');

  // the company, marching across the menu
  battle.units.filter((u) => u.side === 'player').forEach((unit, i) => {
    ctx.save();
    ctx.translate(400 + i * 96 - TILE / 2, 330 - TILE / 2);
    ctx.scale(1.35, 1.35);
    ctx.translate(-OX, -OY);
    drawUnit(ctx, { ...unit, px: 0, py: 0, lunge: 0, flash: 0, cd: 0, shield: 0 }, time, false, false);
    ctx.restore();
    text(ctx, unit.name, 400 + i * 96, 382, 13, PARCH, 'center', '700');
    text(ctx, CLASSES[unit.cls].title, 400 + i * 96, 400, 11, '#aebbd2', 'center', '500');
  });

  for (const b of getButtons(battle, ui)) {
    if (b.id.startsWith('mission:')) {
      const i = Number(b.id.split(':')[1]);
      const m = MISSIONS[i];
      panel(ctx, b.x, b.y, b.w, b.h, 'rgba(24,36,58,0.96)');
      text(ctx, m.name, b.x + b.w / 2, b.y + 26, 18, GOLD, 'center', '800');
      wrap(ctx, m.objective, b.x + 18, b.y + 54, b.w - 36, 13.5, PARCH);
      const stars = ui.stars[i] || 0;
      text(ctx, `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}  ·  ${m.foes.length} foes  ·  par ${m.par} rounds`,
        b.x + b.w / 2, b.y + 98, 13.5, stars ? GOLD : '#aebbd2', 'center', '700');
    }
    if (b.id === 'help') {
      panel(ctx, b.x, b.y, b.w, b.h, 'rgba(38,70,110,0.97)');
      text(ctx, '? How to play', b.x + b.w / 2, b.y + b.h / 2 + 1, 16, '#ffffff', 'center', '800');
    }
  }
  text(ctx, 'Click a mission to begin. Keyboard and mouse both work; sound on for sword-clangs.',
    W / 2, 672, 13, 'rgba(174,187,210,0.85)', 'center', '500');
}

function drawHelp(ctx, battle, ui) {
  ctx.fillStyle = 'rgba(10,16,30,0.85)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 70, 700, 580);
  text(ctx, 'HOW TO PLAY', W / 2, 116, 34, GOLD, 'center', '800');
  HOW_TO.forEach((line, i) => {
    text(ctx, `${i + 1}.`, 340, 172 + i * 52, 16, GOLD, 'left', '800');
    wrap(ctx, line, 376, 172 + i * 52, 560, 15.5, PARCH);
  });
  for (const b of getButtons(battle, ui)) {
    if (b.id === 'back') {
      panel(ctx, b.x, b.y, b.w, b.h, 'rgba(38,70,110,0.97)');
      text(ctx, '← Back', b.x + b.w / 2, b.y + b.h / 2 + 1, 16, '#ffffff', 'center', '800');
    }
  }
}

function drawEnd(ctx, battle, ui) {
  const won = battle.winner === 'player';
  ctx.fillStyle = 'rgba(10,16,30,0.62)';
  ctx.fillRect(0, 0, W, H);
  panel(ctx, 290, 150, 700, 420, won ? 'rgba(30,44,30,0.97)' : 'rgba(52,26,24,0.97)');
  text(ctx, won ? '★ VICTORY ★' : '✝ DEFEAT', W / 2, 216, 54, won ? GOLD : '#ff9a8a', 'center', '800');
  text(ctx, won
    ? (battle.mission === 2
      ? 'The Warden falls. Above you, the lighthouse lamp catches — and holds.'
      : `${MISSIONS[battle.mission].name} is yours. The banner moves on.`)
    : 'The reef clan keeps the coast tonight. Regroup and try again.',
  W / 2, 262, 16.5, PARCH, 'center', '500');
  if (won) {
    const stars = ui.lastStars || 0;
    text(ctx, `${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}`, W / 2, 312, 44, GOLD, 'center', '800');
  }
  const heroes = living(battle, 'player').length;
  const kills = battle.units.filter((u) => u.side === 'player').reduce((s, u) => s + u.kills, 0);
  const stats = [
    ['Rounds', battle.round], ['Heroes standing', `${heroes} / 6`],
    ['Foes felled', kills], ['Damage dealt', battle.damageDealt],
  ];
  stats.forEach(([label, value], i) => {
    const x = 360 + i * 150;
    panel(ctx, x, 356, 132, 84, 'rgba(16,22,36,0.9)');
    text(ctx, String(value), x + 66, 386, 30, '#ffffff', 'center', '800', 'Arial, sans-serif');
    text(ctx, label, x + 66, 420, 12, '#aebbd2', 'center', '600', 'Arial, sans-serif');
  });
  for (const b of getButtons(battle, ui)) {
    if (b.id === 'next') {
      panel(ctx, b.x, b.y, b.w, b.h, 'rgba(146,104,28,0.97)');
      text(ctx, won && battle.mission < 2 ? 'Next mission →' : '☰ Campaign menu',
        b.x + b.w / 2, b.y + b.h / 2 + 1, 17, '#ffffff', 'center', '800');
    }
    if (b.id === 'retry') {
      panel(ctx, b.x, b.y, b.w, b.h, 'rgba(38,70,110,0.97)');
      text(ctx, '↻ Play again', b.x + b.w / 2, b.y + b.h / 2 + 1, 17, '#ffffff', 'center', '800');
    }
  }
}

// ---- the whole frame -----------------------------------------------------
export function drawScene(ctx, battle, ui, time) {
  // night-sea backdrop with a slow aurora of lighthouse light
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#101a30');
  bg.addColorStop(0.6, '#16263f');
  bg.addColorStop(1, '#0d1626');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);
  ctx.save();
  ctx.globalAlpha = 0.10 + Math.sin(time * 0.5) * 0.03;
  ctx.fillStyle = '#ffe9a8';
  ctx.beginPath();
  ctx.moveTo(1240, 30);
  ctx.lineTo(300, 720);
  ctx.lineTo(760, 720);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  for (let i = 0; i < 70; i++) {
    const sx = (i * 173) % W, sy = (i * 97) % 130;
    ctx.fillStyle = `rgba(255,255,255,${0.25 + ((i * 37) % 10) / 18})`;
    ctx.fillRect(sx, sy, 2, 2);
  }

  // board frame and tiles
  panel(ctx, 14, 130, COLS * TILE + 16, ROWS * TILE + 16, 'rgba(20,28,22,0.95)');
  for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) drawTile(ctx, battle, x, y, time);
  drawHighlights(ctx, battle, ui, time);

  // units, back row first so front units overlap naturally
  const sorted = [...living(battle)].sort((a, b) => a.py - b.py);
  for (const unit of sorted) {
    drawUnit(ctx, unit, time, unit.id === battle.activeId && !battle.winner,
      unit.id === battle.inspectId);
  }

  // projectiles, particles, floating numbers
  for (const p of battle.projectiles) {
    const a = tileCentre(p.x0, p.y0), b = tileCentre(p.x1, p.y1);
    const x = a.x + (b.x - a.x) * p.t;
    const y = a.y + (b.y - a.y) * p.t - Math.sin(p.t * Math.PI) * 42;
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(x, y, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.6)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - (b.x - a.x) * 0.06, y - (b.y - a.y) * 0.06 + 4);
    ctx.stroke();
  }
  for (const p of battle.particles) {
    const c = tileCentre(p.x, p.y);
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.colour;
    ctx.beginPath();
    ctx.arc(c.x + p.vx * p.t * TILE * 0.55, c.y + p.vy * p.t * TILE * 0.55 + p.t * p.t * 60,
      3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  for (const f of battle.floaters) {
    const c = tileCentre(f.x, f.y);
    ctx.globalAlpha = Math.max(0, 1 - f.t / 1.25);
    ctx.font = '800 19px Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(10,14,22,0.9)';
    const fy = c.y - 34 - f.t * 34;
    ctx.strokeText(f.text, c.x, fy);
    ctx.fillStyle = f.colour;
    ctx.fillText(f.text, c.x, fy);
  }
  ctx.globalAlpha = 1;

  drawTopBar(ctx, battle, ui);
  drawTurnOrder(ctx, battle);
  drawPanel(ctx, battle, ui, time);

  // turn banner sweeping over the board
  if (battle.bannerT > 0 && ui.screen === 'battle' && !battle.winner) {
    const alpha = Math.min(1, battle.bannerT / 0.5);
    ctx.save();
    ctx.globalAlpha = alpha * 0.92;
    panel(ctx, 190, 168, 380, 52, battle.banner.startsWith('Enemy')
      ? 'rgba(90,30,24,0.95)' : 'rgba(28,64,104,0.95)');
    text(ctx, battle.banner, 380, 195, 21, '#ffffff', 'center', '800');
    ctx.restore();
  }

  if (ui.screen === 'menu') drawMenu(ctx, battle, ui, time);
  else if (ui.screen === 'help') drawHelp(ctx, battle, ui);
  else if (battle.winner && ui.showEnd) drawEnd(ctx, battle, ui);
}
