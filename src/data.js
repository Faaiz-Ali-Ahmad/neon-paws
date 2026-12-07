// Balance tables. Every weapon/passive has 5 levels; `desc(l)` describes the NEXT level.
export const WEAPONS = {
  laser: {
    name: 'Laser Purr', icon: 'laser', color: '#22d3ee',
    blurb: 'Fires lasers at the nearest bug.',
    stats: l => ({ dmg: 12 + l * 5, cd: Math.max(.38, .85 - l * .08), count: 1 + Math.floor(l / 2), pierce: l >= 4 ? 2 : l >= 2 ? 1 : 0, speed: 520 }),
    desc: l => ['Fires lasers at the nearest bug', '+damage, pierces 1 bug', '+1 laser, faster', '+damage, pierces 2', '+1 laser, max power'][l - 1],
  },
  yarn: {
    name: 'Yarn Orbit', icon: 'yarn', color: '#f472b6',
    blurb: 'Yarn balls orbit you and bonk bugs.',
    stats: l => ({ dmg: 10 + l * 4, count: 1 + l, radius: 62 + l * 6, spin: 2.6 + l * .25 }),
    desc: l => ['2 yarn balls orbit you', '+1 ball, +damage', '+1 ball, wider orbit', '+1 ball, faster spin', '+1 ball, max power'][l - 1],
  },
  firewall: {
    name: 'Firewall', icon: 'firewall', color: '#fb923c',
    blurb: 'A burning aura damages nearby bugs.',
    stats: l => ({ dps: 14 + l * 7, radius: 58 + l * 12 }),
    desc: l => ['Damaging aura around you', '+radius, +damage', '+radius, +damage', '+radius, +damage', 'Huge blazing aura'][l - 1],
  },
  nova: {
    name: 'Packet Storm', icon: 'nova', color: '#67e8f9',
    blurb: 'Bursts packets in every direction.',
    stats: l => ({ dmg: 14 + l * 5, cd: Math.max(1.4, 2.8 - l * .3), count: 8 + l * 3, speed: 330 }),
    desc: l => ['Radial burst of packets', '+3 packets, faster', '+3 packets, +damage', '+3 packets, faster', '+3 packets, max power'][l - 1],
  },
  zap: {
    name: 'Chain Zap', icon: 'zap', color: '#60a5fa',
    blurb: 'Lightning that jumps between bugs.',
    stats: l => ({ dmg: 22 + l * 7, cd: Math.max(.9, 2 - l * .22), chains: 2 + l, range: 160 }),
    desc: l => ['Lightning chains to 3 bugs', '+1 chain, +damage', '+1 chain, faster', '+1 chain, +damage', '+1 chain, max power'][l - 1],
  },
  claw: {
    name: 'Claw Swipe', icon: 'claw', color: '#ffffff',
    blurb: 'Heavy melee slash with knockback.',
    stats: l => ({ dmg: 30 + l * 10, cd: Math.max(.55, 1.2 - l * .12), reach: 70 + l * 8, arc: 1.6 + l * .15, both: l >= 3 }),
    desc: l => ['Slash in front of you', '+damage, +reach', 'Slashes both sides', '+damage, faster', 'Max power slashes'][l - 1],
  },
  mines: {
    name: 'Byte Mines', icon: 'mines', color: '#fb7185',
    blurb: 'Drops mines that explode on contact.',
    stats: l => ({ dmg: 40 + l * 14, cd: Math.max(.8, 1.8 - l * .2), radius: 60 + l * 8, max: 4 + l }),
    desc: l => ['Drop explosive mines', '+damage, bigger blast', 'More mines, faster', '+damage, bigger blast', 'Max power mines'][l - 1],
  },
};

export const PASSIVES = {
  overclock: { name: 'Overclock', icon: 'overclock', desc: '-8% weapon cooldowns', apply: s => s.cdMul *= .92 },
  power: { name: 'Power Cell', icon: 'power', desc: '+12% damage', apply: s => s.dmgMul *= 1.12 },
  lives: { name: 'Nine Lives', icon: 'lives', desc: '+20 max HP, +0.4 HP/s regen', apply: s => { s.maxHp += 20; s.hp += 20; s.regen += .4; } },
  paws: { name: 'Turbo Paws', icon: 'paws', desc: '+10% move speed', apply: s => s.speed *= 1.1 },
  magnetp: { name: 'Magnet Collar', icon: 'magnetp', desc: '+35% pickup range', apply: s => s.magnet *= 1.35 },
  crit: { name: 'Crit Chip', icon: 'crit', desc: '+7% crit chance (2x damage)', apply: s => s.crit += .07 },
  armor: { name: 'Kevlar Fur', icon: 'armor', desc: '-1 damage taken per hit, +5% knockback', apply: s => { s.armor += 1; s.knock *= 1.05; } },
};

export const ENEMIES = {
  bit: { hp: 10, speed: 72, dmg: 6, xp: 1, r: 10, sprite: 'bit' },
  byte: { hp: 32, speed: 58, dmg: 9, xp: 3, r: 14, sprite: 'byte' },
  dasher: { hp: 22, speed: 70, dmg: 10, xp: 3, r: 12, sprite: 'dasher', dash: true },
  spitter: { hp: 28, speed: 50, dmg: 8, xp: 4, r: 13, sprite: 'spitter', ranged: true },
  splitter: { hp: 44, speed: 52, dmg: 9, xp: 4, r: 13, sprite: 'splitter', split: true },
  tank: { hp: 160, speed: 38, dmg: 16, xp: 12, r: 20, sprite: 'tank' },
  boss: { hp: 2600, speed: 46, dmg: 22, xp: 120, r: 42, sprite: 'boss', boss: true },
};

// spawn director: weights by minute
export function spawnTable(min) {
  const t = [['bit', 10]];
  if (min >= .5) t.push(['byte', 3 + min * 1.5]);
  if (min >= 1.5) t.push(['dasher', 2 + min]);
  if (min >= 2.5) t.push(['spitter', 1.5 + min * .6]);
  if (min >= 3.5) t.push(['splitter', 1.5 + min * .7]);
  if (min >= 4.5) t.push(['tank', .6 + min * .35]);
  return t;
}
export const BOSS_TIMES = [180, 360, 540];
export const RUN_LENGTH = 600;

export const SHOP = {
  hp: { name: 'Thick Coat', icon: 'lives', desc: '+15 max HP', cost: l => 40 + l * 45 },
  dmg: { name: 'Sharp Claws', icon: 'power', desc: '+8% damage', cost: l => 60 + l * 60 },
  spd: { name: 'Zoomies', icon: 'paws', desc: '+5% move speed', cost: l => 50 + l * 50 },
  mag: { name: 'Big Magnet', icon: 'magnetp', desc: '+20% pickup range', cost: l => 40 + l * 40 },
  gold: { name: 'Lucky Paw', icon: 'gold', desc: '+15% gold earned', cost: l => 70 + l * 70 },
  revive: { name: 'Ninth Life', icon: 'revive', desc: 'Revive once per run (half HP)', cost: () => 400, max: 1 },
};
export const SHOP_MAX = 5;
