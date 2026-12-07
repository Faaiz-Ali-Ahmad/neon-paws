// Cat Closet: furs, hats, face items, outfits, trails and pets. Purely cosmetic.
import { baked, white } from './sprites.js';

// cat body on a 20x15 canvas grid (offset 2,5 leaves room for hats & capes)
const OX = 2, OY = 5, GW = 20, GH = 15;
const TOP = [
  '...........o..o.',
  '...........oooo.',
  '...........occo.',
  'o..........ooyop',
  'o..oooooooooooo.',
  '.o.oOooOooOooo..',
  '..ooooooooooooo.',
  '...oooooooooo...',
];
const LEGS = [['...o.o....o.o...', '...o.o....o.o...'], ['....oo.....oo...', '...o..o...o..o..']];
const CALICO = new Set(['5,4', '6,4', '6,5', '7,5', '10,6', '11,6', '11,5', '12,1', '13,1']);

export const FURS = {
  tabby:    { name: 'Orange Tabby', cost: 0,   c: { o: '#fb923c', O: '#c2410c', y: '#fdba74', c: '#22d3ee', p: '#f472b6' } },
  smokey:   { name: 'Smokey',       cost: 120, c: { o: '#94a3b8', O: '#64748b', y: '#cbd5e1', c: '#a3e635', p: '#f472b6' } },
  midnight: { name: 'Midnight',     cost: 150, c: { o: '#334155', O: '#1e293b', y: '#64748b', c: '#fde047', p: '#f472b6' } },
  snow:     { name: 'Snowball',     cost: 150, c: { o: '#f1f5f9', O: '#cbd5e1', y: '#ffffff', c: '#60a5fa', p: '#fb7185' } },
  siamese:  { name: 'Siamese',      cost: 250, c: { o: '#f5e6c8', O: '#7c5a3c', y: '#fff7ed', c: '#38bdf8', p: '#7c5a3c' } },
  calico:   { name: 'Calico',       cost: 250, c: { o: '#f8fafc', O: '#fb923c', y: '#fff', c: '#22c55e', p: '#f472b6', k: '#1f2937' }, calico: true },
  cyber:    { name: 'Neon Cyber',   cost: 0, unlock: { zone: 3 }, c: { o: '#22d3ee', O: '#a78bfa', y: '#cffafe', c: '#f472b6', p: '#fde047' }, glow: '#22d3ee' },
  golden:   { name: 'Golden',       cost: 0, unlock: { win: 1 },  c: { o: '#fbbf24', O: '#b45309', y: '#fde68a', c: '#22d3ee', p: '#f472b6' }, glow: '#fbbf24' },
};

// overlay items: px rows drawn at grid [x,y]; '.' = transparent; layer 'back' draws behind the cat
export const ITEMS = {
  hat: {
    none:     { name: 'No hat', cost: 0 },
    party:    { name: 'Party Hat',  cost: 100, at: [13, 1], px: ['..p..', '.pap.', 'ppapp', 'apapa'], pal: { p: '#f472b6', a: '#fde047' } },
    cap:      { name: 'Dev Cap',    cost: 120, at: [12, 3], px: ['.rrrr...', 'rrwrrrrr'], pal: { r: '#ef4444', w: '#fff' } },
    bow:      { name: 'Cute Bow',   cost: 80,  at: [15, 3], px: ['p.p', 'pap', 'p.p'], pal: { p: '#f472b6', a: '#be185d' } },
    headphones: { name: 'Headphones', cost: 180, at: [12, 4], px: ['.kkkkk', 'k.....k', 'c.....c', 'c.....c'], pal: { k: '#1e293b', c: '#22d3ee' } },
    crown:    { name: 'Crown',      cost: 300, at: [12, 2], px: ['a.a.a.', 'aaaaaa', 'arabaa', 'aaaaaa'], pal: { a: '#fbbf24', r: '#ef4444', b: '#60a5fa' } },
    wizard:   { name: 'Wizard Hat', cost: 260, at: [12, 0], px: ['....v.', '...vv.', '..vav.', '..vvvv', '.vvvvv', 'vvvvvvv'], pal: { v: '#7c3aed', a: '#fde047' } },
    viking:   { name: 'Viking Helm', cost: 320, at: [11, 2], px: ['w......w', 'ww....ww', '.ssssss.', 'ssasssss'], pal: { w: '#f8fafc', s: '#94a3b8', a: '#fbbf24' } },
    halo:     { name: 'Halo', cost: 0, unlock: { bosses: 1 }, at: [12, 1], px: ['.aaaa.', 'a....a', '.aaaa.'], pal: { a: '#fde68a' }, glow: '#fde68a' },
  },
  face: {
    none:      { name: 'Nothing', cost: 0 },
    shades:    { name: 'Cool Shades', cost: 150, at: [13, 7], px: ['kwkkk'], pal: { k: '#0b1020', w: '#e2e8f0' } },
    monocle:   { name: 'Monocle',     cost: 120, at: [14, 6], px: ['aaa', 'a.a', 'aaa', '..a'], pal: { a: '#fbbf24' } },
    eyepatch:  { name: 'Pirate Patch', cost: 100, at: [13, 6], px: ['kkkk', '..k.'], pal: { k: '#0b1020' } },
    visor:     { name: 'Cyber Visor', cost: 0, unlock: { zone: 2 }, at: [13, 7], px: ['ccccc'], pal: { c: '#22d3ee' }, glow: '#22d3ee' },
  },
  outfit: {
    none:     { name: 'Just fur', cost: 0 },
    scarf:    { name: 'Cozy Scarf', cost: 90,  at: [12, 8], px: ['rrrrr', 'rwrwr', '.r...', '.r...'], pal: { r: '#ef4444', w: '#fff' } },
    tux:      { name: 'Bow Tie',    cost: 120, at: [13, 9], px: ['k.k', 'kkk', 'k.k'], pal: { k: '#0b1020' } },
    hoodie:   { name: 'Dev Hoodie', cost: 200, at: [6, 9], px: ['hhhhhhhhhhh', 'hHhhhhhhhhh', 'hhhhhhhHhh.', '.hhhhhhhh..'], pal: { h: '#7c3aed', H: '#a78bfa' } },
    armor:    { name: 'Firewall Armor', cost: 260, at: [6, 9], px: ['sssssssssss', 'sSsSsSsSsSs', 'ssssassssss'], pal: { s: '#94a3b8', S: '#475569', a: '#fbbf24' } },
    cape:     { name: 'Hero Cape', cost: 280, layer: 'back', at: [1, 8], px: ['...rrrrrrrrr', '..rrrrrrrrrr', '.rrrrrrrrrr.', 'rrrrrrrr....', 'rrrrr.......'], pal: { r: '#dc2626' } },
    space:    { name: 'Space Helmet', cost: 0, unlock: { zone: 5 }, at: [12, 3], px: ['..ggg..', '.g...g.', 'g.....g', 'g.....g', 'g.....g', '.g...g.', '..ggg..'], pal: { g: 'rgba(165,243,252,.75)' }, glow: '#a5f3fc' },
  },
  trail: {
    none:     { name: 'No trail', cost: 0 },
    sparkle:  { name: 'Sparkles', cost: 80, colors: ['#ffffff', '#67e8f9'] },
    bubbles:  { name: 'Bubbles', cost: 100, colors: ['#93c5fd', '#bfdbfe'] },
    hearts:   { name: 'Hearts', cost: 120, colors: ['#f472b6', '#fb7185'] },
    fire:     { name: 'Fire', cost: 150, colors: ['#fbbf24', '#fb923c', '#ef4444'] },
    rainbow:  { name: 'Rainbow', cost: 0, unlock: { win: 1 }, colors: ['#ef4444', '#fb923c', '#fde047', '#4ade80', '#22d3ee', '#a78bfa'] },
  },
  pet: {
    none:     { name: 'No pet', cost: 0 },
    drone:    { name: 'Mini Drone', cost: 250, px: ['s.....s', 'sssssss', '.scccs.', '..sss..'], pal: { s: '#94a3b8', c: '#22d3ee' }, glow: '#22d3ee' },
    ghost:    { name: 'Lil Ghost', cost: 200, px: ['.www.', 'wkwkw', 'wwwww', 'wwwww', 'w.w.w'], pal: { w: '#f8fafc', k: '#0b1020' }, glow: '#e0e7ff' },
    kitten:   { name: 'Kitten', cost: 0, unlock: { bosses: 3 }, px: ['o..o.', 'oooo.', 'ocoo.', 'oooooo', 'o.o.o.'], pal: { o: '#fdba74', c: '#22d3ee' }, glow: '#fb923c' },
  },
};
export const SLOTS = [['fur', 'Fur'], ['hat', 'Hats'], ['face', 'Face'], ['outfit', 'Outfits'], ['trail', 'Trails'], ['pet', 'Pets']];
export const DEFAULT_EQUIP = { fur: 'tabby', hat: 'none', face: 'none', outfit: 'none', trail: 'none', pet: 'none' };

export function itemDef(slot, id) { return slot === 'fur' ? FURS[id] : ITEMS[slot][id]; }
export function lockReason(def, meta) {
  const u = def.unlock; if (!u) return null;
  if (u.zone && (meta.bestZone || 0) < u.zone) return `Reach zone ${u.zone + 1}`;
  if (u.win && (meta.wins || 0) < u.win) return 'Survive 10:00';
  if (u.bosses && (meta.bossKills || 0) < u.bosses) return `Defeat ${u.bosses} boss${u.bosses > 1 ? 'es' : ''}`;
  return null;
}
export function owns(meta, slot, id) {
  const def = itemDef(slot, id);
  if (!def) return false;
  if (def.unlock) return !lockReason(def, meta);
  return def.cost === 0 || !!(meta.owned && meta.owned[slot + ':' + id]);
}

function toGrid(fur, frame) {
  const g = Array.from({ length: GH }, () => Array(GW).fill(null));
  const rows = [...TOP, ...LEGS[frame]];
  rows.forEach((r, y) => [...r].forEach((ch, x) => {
    let col = fur.c[ch];
    if (fur.calico && ch === 'o' && CALICO.has(x + ',' + y)) col = (x + y) % 2 ? fur.c.O : fur.c.k;
    if (col) g[y + OY][x + OX] = col;
  }));
  return g;
}
function stamp(g, it) {
  if (!it || !it.px) return;
  const [ax, ay] = it.at;
  it.px.forEach((r, y) => [...r].forEach((ch, x) => { const col = it.pal[ch]; if (col && g[ay + y] && ax + x < GW) g[ay + y][ax + x] = col; }));
}
function raster(g, scale) {
  const c = document.createElement('canvas'); c.width = GW * scale; c.height = GH * scale;
  const x = c.getContext('2d');
  g.forEach((r, j) => r.forEach((col, i) => { if (col) { x.fillStyle = col; x.fillRect(i * scale, j * scale, scale, scale); } }));
  return c;
}
/** Builds the customized cat sprite set (same shape as other sprite sets). */
export function buildCat(equip, scale = 3, blur = 6) {
  const e = Object.assign({}, DEFAULT_EQUIP, equip);
  const fur = FURS[e.fur] || FURS.tabby;
  const back = ITEMS.outfit[e.outfit]?.layer === 'back' ? ITEMS.outfit[e.outfit] : null;
  const fronts = [ITEMS.outfit[e.outfit], ITEMS.face[e.face], ITEMS.hat[e.hat]].filter(it => it && it.px && it !== back);
  const frames = [0, 1].map(f => {
    const base = toGrid(fur, f);
    if (back) { const bg = Array.from({ length: GH }, () => Array(GW).fill(null)); stamp(bg, back); base.forEach((r, y) => r.forEach((c, x) => { if (!c && bg[y][x]) base[y][x] = bg[y][x]; })); }
    fronts.forEach(it => stamp(base, it));
    return raster(base, scale);
  });
  const glow = fur.glow || (ITEMS.hat[e.hat]?.glow) || '#fb923c';
  return {
    w: frames[0].width, h: frames[0].height,
    r: frames.map(b => baked(b, glow, blur)), l: frames.map(b => baked(b, glow, blur, true)),
    f: baked(white(frames[0]), '#fff', blur),
  };
}
export function buildPet(id, scale = 3) {
  const p = ITEMS.pet[id]; if (!p || !p.px) return null;
  const w = Math.max(...p.px.map(r => r.length));
  const c = document.createElement('canvas'); c.width = w * scale; c.height = p.px.length * scale;
  const x = c.getContext('2d');
  p.px.forEach((r, j) => [...r].forEach((ch, i) => { const col = p.pal[ch]; if (col) { x.fillStyle = col; x.fillRect(i * scale, j * scale, scale, scale); } }));
  return { r: baked(c, p.glow, 6), l: baked(c, p.glow, 6, true) };
}
