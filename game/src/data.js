// Tidebound Banner — every name, number and map in the game lives here:
// terrain, the twelve unit classes, their abilities and the three missions
// of the campaign. The engine reads this table; it invents nothing itself.

export const COLS = 12;
export const ROWS = 9;

// Terrain: movement cost to enter, defence it grants the unit standing on
// it, and whether a unit may stand there at all. Water stops everyone;
// a bridge is the only way across the river on the second map.
export const TERRAIN = {
  '.': { name: 'Meadow', cost: 1, def: 0, pass: true },
  s: { name: 'Sand', cost: 1, def: 0, pass: true },
  f: { name: 'Pinewood', cost: 2, def: 2, pass: true },
  h: { name: 'Hill', cost: 2, def: 1, pass: true },
  r: { name: 'Old Ruin', cost: 1, def: 3, pass: true },
  b: { name: 'Bridge', cost: 1, def: 0, pass: true },
  w: { name: 'River', cost: 99, def: 0, pass: false },
};

// A class is a whole fighting style: hit points, attack, defence, how far
// it moves, the band of distances it can strike at, its place in the turn
// order (speed), and the one named ability that makes it itself.
export const CLASSES = {
  knight: {
    title: 'Knight', glyph: '♞', hp: 36, atk: 10, def: 5, move: 4,
    range: [1, 1], speed: 5, colour: '#3f7fbf', cloak: '#24507e',
    ability: { name: 'Shield Wall', icon: '🛡', cd: 3, kind: 'shield',
      text: 'Shield self and adjacent allies: +4 defence for 2 rounds.' },
    blurb: 'An iron wall with a banner. Holds the bridge alone.',
  },
  lancer: {
    title: 'Lancer', glyph: '♜', hp: 31, atk: 11, def: 3, move: 6,
    range: [1, 1], speed: 8, colour: '#c98a2d', cloak: '#8a5a17',
    ability: { name: 'Tide Charge', icon: '⚡', cd: 2, kind: 'charge',
      text: 'Strike for +5 damage and shove the foe one tile back.' },
    blurb: 'Fastest hooves on the coast. Hits like a breaking wave.',
  },
  archer: {
    title: 'Archer', glyph: '♝', hp: 25, atk: 10, def: 2, move: 5,
    range: [2, 3], speed: 7, colour: '#4d9e57', cloak: '#2c6335',
    ability: { name: 'Piercing Volley', icon: '➶', cd: 3, kind: 'pierce',
      text: 'One arrow through the target and the foe behind it.' },
    blurb: 'Never fights fair. Never needs to.',
  },
  mage: {
    title: 'Ember Mage', glyph: '♛', hp: 23, atk: 12, def: 1, move: 4,
    range: [1, 2], speed: 6, colour: '#9b59c9', cloak: '#5e337e',
    ability: { name: 'Ember Nova', icon: '✦', cd: 3, kind: 'nova',
      text: 'A 3×3 burst of embers at range 3. Burns friend and foe.' },
    blurb: 'Carries a coal of the old lighthouse in her staff.',
  },
  cleric: {
    title: 'Tide Cleric', glyph: '♗', hp: 26, atk: 7, def: 2, move: 5,
    range: [1, 2], speed: 6, colour: '#e3e8f2', cloak: '#7d94b8',
    ability: { name: 'Mending Tide', icon: '✚', cd: 2, kind: 'heal',
      text: 'Restore 12 HP to an ally within 3 tiles.' },
    blurb: 'The sea gives back what the sea took. Sometimes.',
  },
  scout: {
    title: 'Scout', glyph: '♟', hp: 27, atk: 9, def: 2, move: 7,
    range: [1, 1], speed: 10, colour: '#2fa8a0', cloak: '#17635e',
    ability: { name: 'Smoke Step', icon: '☁', cd: 2, kind: 'smoke',
      text: 'Vanish and move again; +3 defence until next turn.' },
    blurb: 'First over every dune, last to be seen leaving.',
  },
  brute: {
    title: 'Brute', glyph: '♞', hp: 32, atk: 9, def: 3, move: 4,
    range: [1, 1], speed: 4, colour: '#b8452f', cloak: '#6e2417',
    ability: { name: 'Crush', icon: '✊', cd: 3, kind: 'charge',
      text: 'A crushing blow for +5 damage.' },
    blurb: 'The reef-clan answer to every locked door.',
  },
  raider: {
    title: 'Raider', glyph: '♜', hp: 24, atk: 9, def: 2, move: 6,
    range: [1, 1], speed: 8, colour: '#c25e3a', cloak: '#7c351d',
    ability: { name: 'Rush', icon: '⚡', cd: 2, kind: 'charge',
      text: 'A rushing strike for +5 damage.' },
    blurb: 'Runs the shingle faster than the tide comes in.',
  },
  crossbow: {
    title: 'Crossbow', glyph: '♝', hp: 19, atk: 9, def: 2, move: 4,
    range: [2, 3], speed: 6, colour: '#a04a63', cloak: '#61283b',
    ability: { name: 'Piercing Bolt', icon: '➶', cd: 3, kind: 'pierce',
      text: 'One bolt through the target and the foe behind it.' },
    blurb: 'Counts bolts. Counts heartbeats. Both run out.',
  },
  hexer: {
    title: 'Hexer', glyph: '♛', hp: 18, atk: 9, def: 1, move: 4,
    range: [1, 2], speed: 7, colour: '#7a3f8f', cloak: '#472354',
    ability: { name: 'Cinder Hex', icon: '✦', cd: 3, kind: 'nova',
      text: 'A 3×3 burst of cinders at range 3.' },
    blurb: 'Writes names in ash and waits for the wind.',
  },
  shaman: {
    title: 'Shaman', glyph: '♗', hp: 20, atk: 6, def: 2, move: 5,
    range: [1, 2], speed: 6, colour: '#8f7a3f', cloak: '#57471f',
    ability: { name: 'Salt Mend', icon: '✚', cd: 2, kind: 'heal',
      text: 'Restore 12 HP to an ally within 3 tiles.' },
    blurb: 'Patches the reef-clan with salt, thread and spite.',
  },
  warden: {
    title: 'Reef Warden', glyph: '♚', hp: 44, atk: 11, def: 5, move: 4,
    range: [1, 2], speed: 5, colour: '#8f2432', cloak: '#4d1019',
    ability: { name: 'Warden’s Nova', icon: '✦', cd: 3, kind: 'nova',
      text: 'A 3×3 burst of reef-fire at range 3.' },
    blurb: 'He chained the lighthouse. He means to keep it dark.',
  },
};

// The player's company, the same six heroes in every mission.
export const COMPANY = [
  { cls: 'knight', name: 'Bram' },
  { cls: 'lancer', name: 'Sella' },
  { cls: 'archer', name: 'Wren' },
  { cls: 'mage', name: 'Mira' },
  { cls: 'cleric', name: 'Noa' },
  { cls: 'scout', name: 'Pip' },
];

// Three maps that end: a beach landing, a river bridge, and the chained
// lighthouse yard with the Reef Warden himself. `at` lists deployment
// tiles in COMPANY order; `foes` lists [class, name, x, y].
export const MISSIONS = [
  {
    name: 'I · Shingle Beach',
    objective: 'Defeat the reef-clan landing party',
    par: 6,
    map: [
      '....ff......',
      '..f....hh...',
      '.....f......',
      'ss....rr..f.',
      'sss...rr....',
      'ss.....f..h.',
      '....f.......',
      '..h....ff...',
      '......f.....',
    ],
    at: [[1, 2], [1, 5], [0, 3], [0, 6], [1, 7], [2, 4]],
    foes: [
      ['raider', 'Karg', 9, 2], ['brute', 'Odo', 10, 4],
      ['crossbow', 'Vex', 11, 3], ['raider', 'Marn', 9, 6],
      ['shaman', 'Ula', 11, 6], ['hexer', 'Sith', 10, 1],
    ],
  },
  {
    name: 'II · The Broken Bridge',
    objective: 'Cross the river and break the bridge guard',
    par: 7,
    map: [
      '...f.ww..f..',
      '.h...ww.....',
      '.....ww..h..',
      '..f..ww..f..',
      '.....bb..rr.',
      '..h..ww..rr.',
      '.....ww.....',
      '.f...ww..f..',
      '....hww.....',
    ],
    at: [[1, 1], [1, 6], [0, 3], [0, 5], [1, 7], [2, 4]],
    foes: [
      ['brute', 'Odo', 8, 4], ['crossbow', 'Vex', 10, 2],
      ['raider', 'Karg', 9, 6], ['hexer', 'Sith', 10, 5],
      ['shaman', 'Ula', 11, 4], ['raider', 'Marn', 8, 1],
      ['crossbow', 'Ivo', 11, 7],
    ],
  },
  {
    name: 'III · The Chained Lighthouse',
    objective: 'Defeat the Reef Warden and relight the lamp',
    par: 8,
    map: [
      '..f...rr..f.',
      '....h.rr....',
      '.h....rr..h.',
      '...f......f.',
      '..rr..hh..rr',
      '...f......f.',
      '.h....rr..h.',
      '....h.rr....',
      '..f...rr..f.',
    ],
    at: [[1, 2], [1, 6], [0, 4], [0, 7], [1, 1], [2, 4]],
    foes: [
      ['warden', 'The Warden', 10, 4], ['brute', 'Odo', 9, 2],
      ['hexer', 'Sith', 11, 2], ['crossbow', 'Vex', 11, 6],
      ['raider', 'Karg', 9, 6], ['shaman', 'Ula', 11, 4],
      ['raider', 'Marn', 8, 4],
    ],
  },
];

export const HOW_TO = [
  'Units act one at a time in the turn order along the top — fastest first.',
  'Blue tiles are where the active hero can move; red foes can be struck.',
  'Click a blue tile to move, then click a red foe to attack. Or attack first.',
  'Forest and ruins blunt blows (+2 / +3 defence). Hills too (+1).',
  'Every hero has one ability — the gold button, or press 1. Watch its cooldown.',
  'Defenders counter-attack when they survive and you stand in their range.',
  'Keyboard: arrows move the cursor, Enter confirms, Space waits, Esc cancels.',
  'Clear all three missions to relight the lighthouse. Lose everyone, lose all.',
];
