// Tidebound Banner — boot and input. Wires the canvas to the engine:
// mouse clicks and keyboard commands become moves, attacks and abilities;
// enemy turns are planned by the engine's AI and played out step by step
// so the player can watch the reef clan think. Also stages the four
// screenshot scenes (?shot=cover|ability|enemy|victory) from real battles.

import { COLS, ROWS, CLASSES, MISSIONS } from './data.js';
import {
  newBattle, active, byId, unitAt, reachable, targetsFrom, abilityTargets,
  forecast, moveUnit, attack, useAbility, endTurn, planEnemy, starsFor, say,
} from './engine.js';
import { drawScene, getButtons, TILE, OX, OY, W, H } from './painter.js';
import { sfx, toggleMute } from './sound.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = W;
canvas.height = H;
const status = document.getElementById('status');

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
const seed = Number(params.get('seed') || 7);

const ui = {
  screen: shot ? 'battle' : 'menu',
  stars: [0, 0, 0],
  lastStars: 0,
  muted: false,
  animating: false,
  forecast: null,
  showEnd: false,
  endTimer: 0,
  enemyTimer: 0,
  enemyPlan: null,
  enemyStep: 0,
  recordedWin: false,
};
try {
  const saved = JSON.parse(localStorage.getItem('tidebound-stars') || '[0,0,0]');
  if (Array.isArray(saved)) ui.stars = saved;
} catch { /* file:// may refuse storage; the game plays regardless */ }

let battle = newBattle(1, seed);
if (shot) stageShot(shot);

function startMission(index) {
  battle = newBattle(index, seed + index * 13);
  ui.screen = 'battle';
  ui.showEnd = false;
  ui.recordedWin = false;
  ui.enemyPlan = null;
  ui.enemyTimer = 0;
  ui.animating = false;
  status.textContent = `${MISSIONS[index].name}. ${MISSIONS[index].objective}.`;
  sfx.turn();
}

function recordWinIfNeeded() {
  if (!battle.winner || ui.recordedWin) return;
  ui.recordedWin = true;
  ui.endTimer = 1.3;
  if (battle.winner === 'player') {
    ui.lastStars = starsFor(battle);
    ui.stars[battle.mission] = Math.max(ui.stars[battle.mission], ui.lastStars);
    try { localStorage.setItem('tidebound-stars', JSON.stringify(ui.stars)); } catch { /* ignore */ }
    sfx.victory();
  } else {
    sfx.defeat();
  }
}

// ---- player verbs --------------------------------------------------------
function playerCanAct() {
  const unit = active(battle);
  return ui.screen === 'battle' && unit && unit.side === 'player' &&
    !ui.animating && !battle.winner;
}

function tryAbility() {
  if (!playerCanAct()) return;
  const unit = active(battle);
  if (unit.cd > 0) { say(battle, `${CLASSES[unit.cls].ability.name} is recharging (⏳ ${unit.cd}).`); return; }
  const kind = CLASSES[unit.cls].ability.kind;
  if (kind === 'shield' || kind === 'smoke') {
    if (useAbility(battle, unit, unit.x, unit.y)) {
      sfx.shield();
      afterPlayerAction();
    }
    return;
  }
  battle.phase = battle.phase === 'ability' ? (battle.moved ? 'act' : 'move') : 'ability';
  sfx.select();
}

function afterPlayerAction() {
  recordWinIfNeeded();
  const unit = active(battle);
  if (unit && unit.side === 'player') sfx.turn();
}

function clickTile(x, y) {
  if (!playerCanAct()) {
    const seen = unitAt(battle, x, y);
    if (seen) { battle.inspectId = seen.id; sfx.select(); }
    return;
  }
  const unit = active(battle);
  const clicked = unitAt(battle, x, y);

  if (battle.phase === 'ability') {
    if (useAbility(battle, unit, x, y)) {
      const kind = CLASSES[unit.cls].ability.kind;
      if (kind === 'nova') sfx.nova();
      else if (kind === 'heal') sfx.heal();
      else if (kind === 'pierce') sfx.bow();
      else sfx.sword();
      afterPlayerAction();
    } else if (clicked) {
      battle.inspectId = clicked.id;
    }
    return;
  }

  // strike a foe in range, from either phase
  if (clicked && clicked.side === 'enemy' &&
      targetsFrom(battle, unit).some((foe) => foe.id === clicked.id)) {
    battle.inspectId = clicked.id;
    attack(battle, unit, clicked);
    if (unit.range[1] > 1) sfx.bow(); else sfx.sword();
    if (clicked.dead) sfx.death();
    afterPlayerAction();
    return;
  }

  // move onto a blue tile
  if (battle.phase === 'move' && reachable(battle, unit).has(y * COLS + x) &&
      !(x === unit.x && y === unit.y)) {
    if (moveUnit(battle, unit, x, y)) sfx.move();
    return;
  }

  if (clicked) {
    battle.inspectId = clicked.id;
    sfx.select();
  }
}

function pressButton(id) {
  if (id.startsWith('mission:')) { startMission(Number(id.split(':')[1])); return; }
  if (id === 'help') { ui.screen = 'help'; sfx.select(); return; }
  if (id === 'back') { ui.screen = battle.winner || ui.recordedWin ? 'battle' : 'menu'; return; }
  if (id === 'menu') { ui.screen = 'menu'; ui.showEnd = false; sfx.select(); return; }
  if (id === 'mute') { ui.muted = toggleMute(); return; }
  if (id === 'ability') { tryAbility(); return; }
  if (id === 'wait') {
    if (playerCanAct()) {
      say(battle, `${active(battle).name} waits.`);
      endTurn(battle);
      afterPlayerAction();
    }
    return;
  }
  if (id === 'next') {
    if (battle.winner === 'player' && battle.mission < 2) startMission(battle.mission + 1);
    else { ui.screen = 'menu'; ui.showEnd = false; }
    return;
  }
  if (id === 'retry') { startMission(battle.mission); return; }
}

// ---- enemy turns, played out in steps ------------------------------------
function updateEnemy(dt) {
  const unit = active(battle);
  if (ui.screen !== 'battle' || battle.winner || !unit || unit.side !== 'enemy' || shot) {
    ui.animating = false;
    return;
  }
  ui.animating = true;
  ui.enemyTimer -= dt;
  if (ui.enemyTimer > 0) return;

  if (!ui.enemyPlan) {
    ui.enemyPlan = planEnemy(battle, unit);
    ui.enemyStep = 0;
    ui.enemyTimer = 0.75;
    battle.inspectId = unit.id;
    return;
  }
  const plan = ui.enemyPlan;
  if (ui.enemyStep === 0) {
    ui.enemyStep = 1;
    if (plan.moveTo && (plan.moveTo.x !== unit.x || plan.moveTo.y !== unit.y)) {
      unit.x = plan.moveTo.x;
      unit.y = plan.moveTo.y;
      battle.moved = true;
      say(battle, `${unit.name} advances.`);
      sfx.move();
      ui.enemyTimer = 0.6;
      return;
    }
  }
  // the act itself: attack and ability both hand the turn on themselves
  ui.enemyPlan = null;
  ui.animating = false;
  if (plan.act === 'attack') {
    const foe = unitAt(battle, plan.x, plan.y);
    if (foe && foe.side === 'player') {
      attack(battle, unit, foe);
      if (unit.range[1] > 1) sfx.bow(); else sfx.sword();
      if (foe.dead) sfx.death();
    } else endTurn(battle);
  } else if (plan.act === 'ability') {
    if (!useAbility(battle, unit, plan.x, plan.y)) endTurn(battle);
    else if (CLASSES[unit.cls].ability.kind === 'nova') sfx.nova();
    else if (CLASSES[unit.cls].ability.kind === 'heal') sfx.heal();
    else sfx.sword();
  } else {
    say(battle, `${unit.name} holds position.`);
    endTurn(battle);
  }
  recordWinIfNeeded();
  ui.enemyTimer = 0.55;
}

// ---- per-frame animation ---------------------------------------------------
function update(dt) {
  for (const unit of battle.units) {
    unit.px += (unit.x - unit.px) * Math.min(1, dt * 7);
    unit.py += (unit.y - unit.py) * Math.min(1, dt * 7);
    if (Math.abs(unit.x - unit.px) < 0.01) unit.px = unit.x;
    if (Math.abs(unit.y - unit.py) < 0.01) unit.py = unit.y;
    unit.flash = Math.max(0, unit.flash - dt);
    unit.lunge = Math.max(0, unit.lunge - dt);
  }
  battle.floaters = battle.floaters.filter((f) => (f.t += dt) < 1.25);
  battle.particles = battle.particles.filter((p) => (p.t += dt) < p.life);
  battle.projectiles = battle.projectiles.filter((p) => (p.t += dt * 2.6) < 1);
  battle.bannerT = Math.max(0, battle.bannerT - dt);
  if (ui.endTimer > 0 && (ui.endTimer -= dt) <= 0) ui.showEnd = true;
  updateEnemy(dt);
  updateForecast();
}

function updateForecast() {
  ui.forecast = null;
  const unit = active(battle);
  if (!unit || unit.side !== 'player' || !battle.hover || battle.winner) return;
  const foe = unitAt(battle, battle.hover.x, battle.hover.y);
  if (!foe || foe.side !== 'enemy') return;
  const inRange = battle.phase === 'ability'
    ? abilityTargets(battle, unit).some((t) => t.x === foe.x && t.y === foe.y)
    : targetsFrom(battle, unit).some((t) => t.id === foe.id);
  if (!inRange) return;
  const kind = CLASSES[unit.cls].ability.kind;
  const bonus = battle.phase === 'ability' ? (kind === 'charge' ? 5 : 2) : 0;
  const f = forecast(battle, unit, foe, bonus);
  ui.forecast = {
    attacker: unit.name, defender: `${foe.name} (${foe.hp} HP)`,
    damage: f.damage, counter: battle.phase === 'ability' ? 0 : f.counter,
    lethal: f.lethal,
  };
}

// ---- input -----------------------------------------------------------------
function canvasPoint(event) {
  const rect = canvas.getBoundingClientRect();
  return {
    x: (event.clientX - rect.left) / rect.width * W,
    y: (event.clientY - rect.top) / rect.height * H,
  };
}

canvas.addEventListener('pointermove', (event) => {
  const p = canvasPoint(event);
  const tx = Math.floor((p.x - OX) / TILE);
  const ty = Math.floor((p.y - OY) / TILE);
  battle.hover = tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS ? { x: tx, y: ty } : null;
  if (battle.hover) battle.cursor = { ...battle.hover };
});

canvas.addEventListener('pointerdown', (event) => {
  const p = canvasPoint(event);
  for (const b of getButtons(battle, ui)) {
    if (ui.screen === 'battle' && battle.winner && !ui.showEnd &&
        (b.id === 'next' || b.id === 'retry')) continue;
    if (p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h) {
      pressButton(b.id);
      return;
    }
  }
  if (ui.screen !== 'battle') return;
  const tx = Math.floor((p.x - OX) / TILE);
  const ty = Math.floor((p.y - OY) / TILE);
  if (tx >= 0 && ty >= 0 && tx < COLS && ty < ROWS) clickTile(tx, ty);
});

window.addEventListener('keydown', (event) => {
  const key = event.key.toLowerCase();
  if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  if (key === 'm') { ui.muted = toggleMute(); return; }
  if (key === 'h') { ui.screen = ui.screen === 'help' ? 'battle' : 'help'; return; }
  if (ui.screen === 'menu') {
    if (['1', '2', '3'].includes(key)) startMission(Number(key) - 1);
    return;
  }
  if (ui.screen !== 'battle') return;
  const cur = battle.cursor;
  if (key === 'arrowup' || key === 'w') cur.y = Math.max(0, cur.y - 1);
  else if (key === 'arrowdown' || key === 's') cur.y = Math.min(ROWS - 1, cur.y + 1);
  else if (key === 'arrowleft' || key === 'a') cur.x = Math.max(0, cur.x - 1);
  else if (key === 'arrowright' || key === 'd') cur.x = Math.min(COLS - 1, cur.x + 1);
  else if (key === 'enter') clickTile(cur.x, cur.y);
  else if (key === '1') tryAbility();
  else if (key === ' ' || key === 'e') pressButton('wait');
  else if (key === 'escape') {
    if (battle.phase === 'ability') battle.phase = battle.moved ? 'act' : 'move';
  } else if (key === 'r' && battle.winner) startMission(battle.mission);
  battle.hover = { ...cur };
  const seen = unitAt(battle, cur.x, cur.y);
  if (seen && !playerCanAct()) battle.inspectId = seen.id;
});

// ---- screenshot staging: real battles, arranged mid-fight ------------------
function place(unit, x, y, hp) {
  unit.x = x; unit.y = y; unit.px = x; unit.py = y;
  if (hp !== undefined) unit.hp = hp;
}
function setOrder(names, activeName) {
  const ids = names.map((n) => battle.units.find((u) => u.name === n)?.id).filter(Boolean);
  battle.activeId = battle.units.find((u) => u.name === activeName).id;
  battle.queue = ids.filter((id) => id !== battle.activeId);
  battle.inspectId = battle.activeId;
  battle.bannerT = 0;
}

function stageShot(name) {
  if (name === 'cover') {
    battle = newBattle(1, seed);
    const u = Object.fromEntries(battle.units.map((x) => [x.name, x]));
    place(u.Bram, 7, 4, 24); u.Bram.shield = 4; u.Bram.shieldRounds = 2;
    place(u.Sella, 4, 3, 19);
    place(u.Wren, 6, 4, 20);
    place(u.Mira, 3, 5, 15);
    place(u.Noa, 3, 3, 21);
    place(u.Pip, 7, 5, 17);
    place(u.Odo, 8, 4, 21);
    place(u.Karg, 9, 6, 14);
    place(u.Vex, 10, 2, 19);
    place(u.Sith, 10, 5, 12);
    place(u.Ula, 11, 4, 20);
    place(u.Marn, 8, 1, 24);
    place(u.Ivo, 11, 7, 9);
    battle.round = 3;
    battle.phase = 'move';
    setOrder(['Pip', 'Sella', 'Karg', 'Wren', 'Mira', 'Sith', 'Noa', 'Vex', 'Bram', 'Odo', 'Ula', 'Marn', 'Ivo'], 'Wren');
    battle.hover = { x: 8, y: 4 };
    battle.cursor = { x: 8, y: 4 };
    battle.log = [
      'Bram hits Odo for 6. Odo counters for 2.',
      '✦ Bram uses Shield Wall! 🛡 +4 DEF',
      'Sith hits Mira for 6.',
      'Wren hits Ivo for 10 — critical!',
      '— Round 3 —',
      'Pip darts across the bridge.',
    ];
    battle.floaters = [
      { x: 8, y: 4, text: '-6', colour: '#ffffff', t: 0.25 },
      { x: 7, y: 4, text: '🛡 +4 DEF', colour: '#9fd0ff', t: 0.45 },
    ];
  } else if (name === 'ability') {
    battle = newBattle(2, seed);
    const u = Object.fromEntries(battle.units.map((x) => [x.name, x]));
    place(u.Bram, 6, 5, 22);
    place(u.Sella, 5, 3, 18);
    place(u.Wren, 4, 4, 14);
    place(u.Mira, 7, 4, 18);
    place(u.Noa, 5, 6, 21);
    place(u.Pip, 6, 2, 16);
    place(u['The Warden'], 10, 4, 38);
    place(u.Odo, 9, 3, 20);
    place(u.Sith, 11, 2, 18);
    place(u.Vex, 11, 6, 11);
    place(u.Karg, 9, 5, 15);
    place(u.Ula, 11, 4, 20);
    place(u.Marn, 8, 4, 13);
    battle.round = 4;
    battle.phase = 'ability';
    setOrder(['Pip', 'Sella', 'Karg', 'Mira', 'Sith', 'Wren', 'Noa', 'The Warden', 'Bram', 'Odo', 'Ula', 'Vex'], 'Mira');
    battle.hover = { x: 10, y: 4 };
    battle.cursor = { x: 10, y: 4 };
    battle.log = [
      'Mira raises the lighthouse coal…',
      'The Warden hits Bram for 8.',
      '✚ Noa mends Sella for 12 HP.',
      '— Round 4 —',
      'Karg hits Pip for 6.',
    ];
    battle.floaters = [{ x: 5, y: 3, text: '+12 HP', colour: '#8fe388', t: 0.4 }];
  } else if (name === 'enemy') {
    battle = newBattle(0, seed);
    const u = Object.fromEntries(battle.units.map((x) => [x.name, x]));
    place(u.Bram, 6, 4, 19);
    place(u.Sella, 5, 5, 13);
    place(u.Wren, 4, 3, 20);
    place(u.Mira, 3, 6, 11);
    place(u.Noa, 4, 7, 21);
    place(u.Pip, 7, 3, 15);
    place(u.Karg, 8, 3, 16);
    place(u.Odo, 8, 4, 27);
    place(u.Vex, 10, 3, 19);
    place(u.Marn, 9, 6, 10);
    place(u.Ula, 11, 6, 20);
    place(u.Sith, 10, 1, 7);
    battle.round = 2;
    battle.phase = 'move';
    setOrder(['Pip', 'Karg', 'Sella', 'Wren', 'Sith', 'Mira', 'Noa', 'Odo', 'Bram', 'Ula', 'Vex', 'Marn'], 'Odo');
    battle.banner = 'Enemy turn — Odo';
    battle.bannerT = 1.2;
    battle.log = [
      'Odo lumbers toward Bram…',
      'Sith hits Mira for 7.',
      'Wren hits Sith for 11 — critical!',
      '— Round 2 —',
      'Sella hits Marn for 8.',
    ];
    battle.floaters = [
      { x: 3, y: 6, text: '-7', colour: '#ffb3a0', t: 0.3 },
      { x: 10, y: 1, text: '11 CRIT!', colour: '#ffd76a', t: 0.55 },
    ];
  } else if (name === 'victory') {
    battle = newBattle(2, seed);
    const u = Object.fromEntries(battle.units.map((x) => [x.name, x]));
    place(u.Bram, 9, 4, 17); u.Bram.kills = 2;
    place(u.Sella, 8, 5, 12); u.Sella.kills = 1;
    place(u.Wren, 7, 3, 14); u.Wren.kills = 2;
    place(u.Mira, 7, 5, 9); u.Mira.kills = 1;
    place(u.Noa, 6, 4, 21);
    place(u.Pip, 9, 3, 8); u.Pip.kills = 1;
    for (const foe of battle.units.filter((x) => x.side === 'enemy')) {
      foe.dead = true; foe.hp = 0;
    }
    battle.round = 6;
    battle.damageDealt = 148;
    battle.winner = 'player';
    battle.phase = 'over';
    battle.activeId = u.Bram.id;
    battle.queue = [];
    battle.inspectId = u.Bram.id;
    battle.bannerT = 0;
    ui.lastStars = 3;
    ui.showEnd = true;
    battle.log = [
      '★ The field is yours. The banner still flies.',
      '✝ The Warden falls!',
      'Mira hits The Warden for 9 — critical!',
      '— Round 6 —',
    ];
  }
  ui.screen = 'battle';
  status.textContent = 'Tidebound Banner screenshot scene.';
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (!shot) update(dt);
  else {
    // staged scenes still breathe: bobbing units, drifting floaters held
    for (const unit of battle.units) { unit.px = unit.x; unit.py = unit.y; }
    updateForecast();
  }
  drawScene(ctx, battle, ui, now / 1000);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
