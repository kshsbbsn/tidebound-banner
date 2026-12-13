// Tidebound Banner — the rules engine. No drawing, no DOM: a battle is a
// plain object, and every verb the player or the enemy AI can take is a
// function here, so the whole game can be driven (and tested) headless.
//
// Turn order: every living unit is queued by speed, fastest first, and
// acts alone — move, then attack or use an ability, or attack first and
// stay put. When the queue empties a new round begins and cooldowns tick.

import { COLS, ROWS, TERRAIN, CLASSES, COMPANY, MISSIONS } from './data.js';

let nextId = 1;

export function makeUnit(cls, name, side, x, y) {
  const c = CLASSES[cls];
  return {
    id: nextId++, cls, name, side, x, y,
    hp: c.hp, maxHp: c.hp, atk: c.atk, def: c.def, move: c.move,
    range: c.range, speed: c.speed, cd: 0, shield: 0, shieldRounds: 0,
    px: x, py: y, flash: 0, lunge: 0, dead: false, kills: 0,
  };
}

export function newBattle(missionIndex, seed = 1) {
  const m = MISSIONS[missionIndex];
  const units = [];
  COMPANY.forEach((hero, i) => {
    units.push(makeUnit(hero.cls, hero.name, 'player', m.at[i][0], m.at[i][1]));
  });
  for (const [cls, name, x, y] of m.foes) units.push(makeUnit(cls, name, 'enemy', x, y));
  const battle = {
    mission: missionIndex, map: m.map, units, round: 1,
    queue: [], activeId: null, phase: 'move', // move | act | ability | over
    log: [], floaters: [], particles: [], projectiles: [],
    rngState: seed * 2654435761 % 4294967296, winner: null,
    cursor: { x: m.at[0][0], y: m.at[0][1] }, hover: null,
    inspectId: units[0].id, banner: '', bannerT: 0, busy: 0,
    damageDealt: 0, damageTaken: 0,
  };
  say(battle, `⚔ ${m.name} — ${m.objective}.`);
  startRound(battle);
  return battle;
}

// A tiny deterministic generator so a seeded battle always plays the same.
export function rnd(battle) {
  battle.rngState = (battle.rngState * 1664525 + 1013904223) % 4294967296;
  return battle.rngState / 4294967296;
}

export function say(battle, text) {
  battle.log.unshift(text);
  if (battle.log.length > 30) battle.log.pop();
}

export const inBounds = (x, y) => x >= 0 && y >= 0 && x < COLS && y < ROWS;
export const terrainAt = (battle, x, y) => TERRAIN[battle.map[y][x]];
export const unitAt = (battle, x, y) =>
  battle.units.find((u) => !u.dead && u.x === x && u.y === y) || null;
export const byId = (battle, id) => battle.units.find((u) => u.id === id) || null;
export const active = (battle) => byId(battle, battle.activeId);
export const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
export const living = (battle, side) =>
  battle.units.filter((u) => !u.dead && (!side || u.side === side));

export function startRound(battle) {
  battle.queue = living(battle)
    .sort((a, b) => b.speed - a.speed || a.id - b.id)
    .map((u) => u.id);
  advance(battle);
}

// Hand the turn to the next living unit in the queue; a fresh round (and
// cooldown tick) begins when nobody is left waiting.
export function advance(battle) {
  if (battle.winner) { battle.phase = 'over'; return; }
  while (battle.queue.length && byId(battle, battle.queue[0])?.dead) battle.queue.shift();
  if (!battle.queue.length) {
    battle.round++;
    for (const u of living(battle)) {
      if (u.cd > 0) u.cd--;
      if (u.shieldRounds > 0 && --u.shieldRounds === 0) u.shield = 0;
    }
    say(battle, `— Round ${battle.round} —`);
    battle.queue = living(battle)
      .sort((a, b) => b.speed - a.speed || a.id - b.id)
      .map((u) => u.id);
  }
  battle.activeId = battle.queue.shift();
  battle.phase = 'move';
  battle.moved = false;
  const u = active(battle);
  battle.inspectId = u.id;
  battle.cursor = { x: u.x, y: u.y };
  battle.banner = u.side === 'player' ? `${u.name}'s turn` : `Enemy turn — ${u.name}`;
  battle.bannerT = 1.4;
}

// Dijkstra over terrain costs: every tile the unit can reach this turn,
// with the cheapest path to it. Occupied tiles block passage entirely.
export function reachable(battle, unit) {
  const best = new Map();
  const key = (x, y) => y * COLS + x;
  const frontier = [{ x: unit.x, y: unit.y, cost: 0, path: [] }];
  best.set(key(unit.x, unit.y), { x: unit.x, y: unit.y, cost: 0, path: [] });
  while (frontier.length) {
    frontier.sort((a, b) => a.cost - b.cost);
    const cur = frontier.shift();
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = cur.x + dx, y = cur.y + dy;
      if (!inBounds(x, y)) continue;
      const t = terrainAt(battle, x, y);
      if (!t.pass) continue;
      const occ = unitAt(battle, x, y);
      if (occ && occ.id !== unit.id) continue;
      const cost = cur.cost + t.cost;
      if (cost > unit.move) continue;
      const seen = best.get(key(x, y));
      if (seen && seen.cost <= cost) continue;
      const node = { x, y, cost, path: [...cur.path, { x, y }] };
      best.set(key(x, y), node);
      frontier.push(node);
    }
  }
  return best;
}

// Foes the unit could strike from where it stands (or from a given tile).
export function targetsFrom(battle, unit, from = unit) {
  return living(battle, unit.side === 'player' ? 'enemy' : 'player')
    .filter((foe) => {
      const d = Math.abs(foe.x - from.x) + Math.abs(foe.y - from.y);
      return d >= unit.range[0] && d <= unit.range[1];
    });
}

export function forecast(battle, attacker, defender, bonus = 0) {
  const ground = terrainAt(battle, defender.x, defender.y).def;
  const damage = Math.max(1, attacker.atk + bonus - defender.def - defender.shield - ground);
  const d = dist(attacker, defender);
  const counter = defender.hp > damage && d >= defender.range[0] && d <= defender.range[1]
    ? Math.max(1, defender.atk - attacker.def - attacker.shield -
        terrainAt(battle, attacker.x, attacker.y).def)
    : 0;
  return { damage, counter, lethal: damage >= defender.hp };
}

function floater(battle, x, y, text, colour) {
  battle.floaters.push({ x, y, text, colour, t: 0 });
}

function burst(battle, x, y, colour, n = 14) {
  for (let i = 0; i < n; i++) {
    const a = rnd(battle) * Math.PI * 2, v = 0.6 + rnd(battle) * 2.2;
    battle.particles.push({
      x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.2,
      t: 0, life: 0.45 + rnd(battle) * 0.4, colour,
    });
  }
}

// One blow, with crits, floating numbers, death and the win check. The
// defender answers when the rules allow it and the blow was not an ability.
export function strike(battle, attacker, defender, bonus = 0, canCounter = true) {
  const f = forecast(battle, attacker, defender, bonus);
  const crit = rnd(battle) < 0.12;
  const damage = crit ? Math.round(f.damage * 1.6) : f.damage;
  defender.hp -= damage;
  defender.flash = 0.35;
  attacker.lunge = 0.3;
  attacker.lungeToward = { x: defender.x, y: defender.y };
  if (dist(attacker, defender) > 1) {
    battle.projectiles.push({
      x0: attacker.x, y0: attacker.y, x1: defender.x, y1: defender.y,
      t: 0, colour: attacker.side === 'player' ? '#ffd76a' : '#ff8a6a',
    });
  }
  floater(battle, defender.x, defender.y, crit ? `${damage} CRIT!` : `-${damage}`,
    crit ? '#ffd76a' : '#ffffff');
  burst(battle, defender.x, defender.y, crit ? '#ffd76a' : '#e8e2d4', crit ? 22 : 12);
  if (attacker.side === 'player') battle.damageDealt += damage;
  else battle.damageTaken += damage;
  say(battle, `${attacker.name} hits ${defender.name} for ${damage}${crit ? ' — critical!' : ''}.`);
  if (defender.hp <= 0) {
    defender.hp = 0;
    defender.dead = true;
    attacker.kills++;
    floater(battle, defender.x, defender.y, 'FALLEN', '#ff6a5e');
    burst(battle, defender.x, defender.y, '#b8452f', 26);
    say(battle, `✝ ${defender.name} falls!`);
    checkEnd(battle);
    return { damage, killed: true };
  }
  if (canCounter && f.counter > 0 && !battle.winner) {
    const back = f.counter;
    attacker.hp -= back;
    attacker.flash = 0.35;
    floater(battle, attacker.x, attacker.y, `-${back}`, '#ffb3a0');
    say(battle, `${defender.name} counters for ${back}.`);
    if (attacker.hp <= 0) {
      attacker.hp = 0;
      attacker.dead = true;
      defender.kills++;
      floater(battle, attacker.x, attacker.y, 'FALLEN', '#ff6a5e');
      say(battle, `✝ ${attacker.name} falls to the counter!`);
      checkEnd(battle);
    }
  }
  return { damage, killed: false };
}

export function checkEnd(battle) {
  if (!living(battle, 'enemy').length) battle.winner = 'player';
  else if (!living(battle, 'player').length) battle.winner = 'enemy';
  if (battle.winner) {
    battle.phase = 'over';
    battle.banner = battle.winner === 'player' ? 'VICTORY!' : 'DEFEAT';
    battle.bannerT = 3;
    say(battle, battle.winner === 'player'
      ? '★ The field is yours. The banner still flies.'
      : '✝ The company has fallen. The tide takes the banner.');
  }
  return battle.winner;
}

export function moveUnit(battle, unit, x, y) {
  const node = reachable(battle, unit).get(y * COLS + x);
  if (!node || (x === unit.x && y === unit.y)) return false;
  unit.x = x; unit.y = y;
  battle.moved = true;
  battle.phase = 'act';
  say(battle, `${unit.name} moves to ${terrainAt(battle, x, y).name.toLowerCase()}.`);
  return true;
}

export function endTurn(battle) {
  if (!battle.winner) advance(battle);
  else battle.phase = 'over';
}

// Abilities. Each returns true when it truly fired; targeting rules live
// in abilityTargets so the painter can light the same tiles the rules use.
export function abilityTargets(battle, unit) {
  const kind = CLASSES[unit.cls].ability.kind;
  if (kind === 'shield') return [{ x: unit.x, y: unit.y, self: true }];
  if (kind === 'smoke') return [{ x: unit.x, y: unit.y, self: true }];
  if (kind === 'heal') {
    return living(battle, unit.side)
      .filter((ally) => dist(unit, ally) <= 3 && ally.hp < ally.maxHp)
      .map((ally) => ({ x: ally.x, y: ally.y, unitId: ally.id }));
  }
  if (kind === 'nova') {
    const tiles = [];
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (Math.abs(x - unit.x) + Math.abs(y - unit.y) <= 3) tiles.push({ x, y });
    }
    return tiles;
  }
  // charge and pierce strike a foe inside the unit's own range band
  return targetsFrom(battle, unit).map((foe) => ({ x: foe.x, y: foe.y, unitId: foe.id }));
}

export function useAbility(battle, unit, tx, ty) {
  const ability = CLASSES[unit.cls].ability;
  if (unit.cd > 0) return false;
  const legal = abilityTargets(battle, unit).some((t) => t.x === tx && t.y === ty);
  if (!legal) return false;
  unit.cd = ability.cd;
  say(battle, `✦ ${unit.name} uses ${ability.name}!`);
  if (ability.kind === 'shield') {
    for (const ally of living(battle, unit.side)) {
      if (dist(unit, ally) <= 1) {
        ally.shield = 4; ally.shieldRounds = 2;
        floater(battle, ally.x, ally.y, '🛡 +4 DEF', '#9fd0ff');
      }
    }
  } else if (ability.kind === 'smoke') {
    unit.shield = 3; unit.shieldRounds = 1;
    floater(battle, unit.x, unit.y, '☁ SMOKE', '#bfe8e2');
    burst(battle, unit.x, unit.y, '#cfd8dc', 20);
    battle.phase = 'move';
    battle.moved = false;
    return true; // the scout still has a move and an action
  } else if (ability.kind === 'heal') {
    const ally = unitAt(battle, tx, ty);
    const healed = Math.min(12, ally.maxHp - ally.hp);
    ally.hp += healed;
    floater(battle, ally.x, ally.y, `+${healed} HP`, '#8fe388');
    burst(battle, ally.x, ally.y, '#8fe388', 16);
    say(battle, `${ally.name} recovers ${healed} HP.`);
  } else if (ability.kind === 'nova') {
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      const x = tx + dx, y = ty + dy;
      if (!inBounds(x, y)) continue;
      burst(battle, x, y, '#ff9a3d', 8);
      const victim = unitAt(battle, x, y);
      if (victim && victim.id !== unit.id) strike(battle, unit, victim, 2, false);
    }
    floater(battle, tx, ty, '✦ NOVA', '#ffb35e');
  } else if (ability.kind === 'charge') {
    const foe = unitAt(battle, tx, ty);
    const dx = Math.sign(foe.x - unit.x), dy = Math.sign(foe.y - unit.y);
    const result = strike(battle, unit, foe, 5, false);
    if (!result.killed) {
      const nx = foe.x + dx, ny = foe.y + dy;
      if (inBounds(nx, ny) && terrainAt(battle, nx, ny).pass && !unitAt(battle, nx, ny)) {
        foe.x = nx; foe.y = ny;
        say(battle, `${foe.name} is shoved back!`);
      }
    }
  } else if (ability.kind === 'pierce') {
    const foe = unitAt(battle, tx, ty);
    const dx = Math.sign(foe.x - unit.x), dy = Math.sign(foe.y - unit.y);
    strike(battle, unit, foe, 2, false);
    const behind = unitAt(battle, foe.x + dx, foe.y + dy);
    if (behind && behind.side !== unit.side) strike(battle, unit, behind, 0, false);
  }
  checkEnd(battle);
  if (!battle.winner) endTurn(battle);
  return true;
}

export function attack(battle, unit, foe) {
  strike(battle, unit, foe, 0, true);
  checkEnd(battle);
  if (!battle.winner) endTurn(battle);
}

// ---- Enemy AI -----------------------------------------------------------
// Scores every (reachable tile, target) pair the foe could manage: kills
// first, then damage, then hurting the already-wounded, with a small
// taste for good ground and for staying out of counter range. Healers
// mend, mages look for clusters worth a nova. Returns a plan the boot
// layer animates step by step: {moveTo, act: 'attack'|'ability'|'wait', x, y}
export function planEnemy(battle, unit) {
  const kind = CLASSES[unit.cls].ability.kind;
  if (kind === 'heal' && unit.cd === 0) {
    const hurt = living(battle, unit.side)
      .filter((ally) => ally.hp < ally.maxHp * 0.55)
      .sort((a, b) => a.hp / a.maxHp - b.hp / b.maxHp)[0];
    if (hurt) {
      const spots = [...reachable(battle, unit).values()]
        .filter((n) => Math.abs(n.x - hurt.x) + Math.abs(n.y - hurt.y) <= 3)
        .sort((a, b) => a.cost - b.cost);
      if (spots.length) {
        return { moveTo: spots[0], act: 'ability', x: hurt.x, y: hurt.y };
      }
    }
  }
  if (kind === 'nova' && unit.cd === 0) {
    let bestNova = null;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      if (Math.abs(x - unit.x) + Math.abs(y - unit.y) > 3) continue;
      let score = 0;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
        const victim = unitAt(battle, x + dx, y + dy);
        if (victim && victim.side !== unit.side) score += 10;
        if (victim && victim.side === unit.side && victim.id !== unit.id) score -= 7;
      }
      if (score >= 20 && (!bestNova || score > bestNova.score)) bestNova = { x, y, score };
    }
    if (bestNova) return { moveTo: null, act: 'ability', x: bestNova.x, y: bestNova.y };
  }
  let best = null;
  for (const node of reachable(battle, unit).values()) {
    const ground = terrainAt(battle, node.x, node.y).def;
    for (const foe of targetsFrom(battle, unit, node)) {
      const ghost = { ...unit, x: node.x, y: node.y };
      const f = forecast(battle, ghost, foe);
      let score = f.damage * 3 + (f.lethal ? 60 : 0) +
        (1 - foe.hp / foe.maxHp) * 12 + ground * 2 - f.counter * 2;
      if (foe.cls === 'cleric' || foe.cls === 'mage') score += 5;
      if (!best || score > best.score) best = { score, moveTo: node, foe };
    }
  }
  if (best) {
    const useCharge = kind === 'charge' && unit.cd === 0 && best.foe.hp <= best.score;
    return {
      moveTo: best.moveTo, act: useCharge ? 'ability' : 'attack',
      x: best.foe.x, y: best.foe.y,
    };
  }
  // Nobody in reach: march on the nearest hero, favouring good ground.
  const heroes = living(battle, 'player');
  let march = null;
  for (const node of reachable(battle, unit).values()) {
    const nearest = Math.min(...heroes.map((h) => Math.abs(h.x - node.x) + Math.abs(h.y - node.y)));
    const score = -nearest * 4 + terrainAt(battle, node.x, node.y).def * 2 - node.cost * 0.1;
    if (!march || score > march.score) march = { score, moveTo: node };
  }
  return { moveTo: march?.moveTo || null, act: 'wait', x: unit.x, y: unit.y };
}

// Stars for a won mission: one for winning, one for speed, one for
// bringing everyone home.
export function starsFor(battle) {
  if (battle.winner !== 'player') return 0;
  let stars = 1;
  if (battle.round <= MISSIONS[battle.mission].par) stars++;
  if (living(battle, 'player').length === COMPANY.length) stars++;
  return stars;
}
