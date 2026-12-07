// Pixel-art sprites, drawn from character maps and pre-rendered (with baked glow) for speed.
export const PAL = {
  o: '#fb923c', O: '#c2410c', y: '#fdba74', c: '#22d3ee', C: '#0e7490', w: '#ffffff', k: '#0b1020', p: '#f472b6', P: '#be185d',
  g: '#a3e635', G: '#4d7c0f', v: '#a78bfa', V: '#6d28d9', r: '#fb7185', R: '#9f1239', a: '#fbbf24', A: '#b45309',
  b: '#60a5fa', B: '#1d4ed8', s: '#94a3b8', S: '#334155', m: '#e879f9', t: '#2dd4bf', T: '#0f766e', x: '#ef4444', n: '#1e293b',
};

export function raw(rows, scale) {
  const h = rows.length, w = Math.max(...rows.map(r => r.length));
  const c = document.createElement('canvas'); c.width = w * scale; c.height = h * scale;
  const x = c.getContext('2d');
  rows.forEach((r, j) => { for (let i = 0; i < r.length; i++) { const col = PAL[r[i]]; if (col) { x.fillStyle = col; x.fillRect(i * scale, j * scale, scale, scale); } } });
  return c;
}
export function baked(src, glow, blur = 8, flip = false) {
  const pad = blur * 2;
  const c = document.createElement('canvas'); c.width = src.width + pad * 2; c.height = src.height + pad * 2;
  const x = c.getContext('2d');
  if (flip) { x.translate(c.width, 0); x.scale(-1, 1); }
  if (glow) { x.shadowColor = glow; x.shadowBlur = blur; }
  x.drawImage(src, pad, pad);
  x.shadowBlur = 0; x.drawImage(src, pad, pad);
  return c;
}
export function white(src) {
  const c = document.createElement('canvas'); c.width = src.width; c.height = src.height;
  const x = c.getContext('2d'); x.drawImage(src, 0, 0); x.globalCompositeOperation = 'source-in'; x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
  return c;
}
/** sprite set: frames (right-facing), flipped frames, white flash */
function make(frames, scale, glow, blur) {
  const base = frames.map(f => raw(f, scale));
  return {
    w: base[0].width, h: base[0].height,
    r: base.map(b => baked(b, glow, blur)),
    l: base.map(b => baked(b, glow, blur, true)),
    f: baked(white(base[0]), '#fff', blur),
  };
}

const CAT_TOP = [
  '...........o..o.',
  '...........oooo.',
  '...........occo.',
  'o..........ooyop',
  'o..oooooooooooo.',
  '.o.oOooOooOooo..',
  '..ooooooooooooo.',
  '...oooooooooo...',
];
export const S = {};
export function buildSprites() {
  S.cat = make([
    [...CAT_TOP, '...o.o....o.o...', '...o.o....o.o...'],
    [...CAT_TOP, '....oo.....oo...', '...o..o...o..o..'],
  ], 3, '#fb923c', 6);
  S.bit = make([
    ['.g...g.', '..ggg..', '.gwgwg.', 'ggggggg', '.g.g.g.', 'g.....g'],
    ['.g...g.', '..ggg..', '.gwgwg.', 'ggggggg', 'g.g.g.g', '.g...g.'],
  ], 3, '#a3e635', 6);
  S.byte = make([
    ['..v....v..', '...vvvv...', '.vvvvvvvv.', 'vvwkvvwkvv', 'vvvvvvvvvv', '.vVvVvVvv.', '.v.v..v.v.', 'v..v..v..v'],
    ['..v....v..', '...vvvv...', '.vvvvvvvv.', 'vvwkvvwkvv', 'vvvvvvvvvv', '.vVvVvVvv.', 'v.v....v.v', '.v......v.'],
  ], 3, '#a78bfa', 7);
  S.dasher = make([
    ['cc.........', '.ccc.......', '..cccccc...', '.cccwkccccc', '..cccccc...', '.ccc.......', 'cc.........'],
    ['.c.........', 'cccc.......', '.ccccccc...', 'ccccwkccccc', '.ccccccc...', 'cccc.......', '.c.........'],
  ], 3, '#22d3ee', 8);
  S.spitter = make([
    ['...ppp...', '.ppppppp.', 'ppPwwwPpp', 'ppwkkkwpp', 'ppwkkkwpp', 'ppPwwwPpp', '.ppppppp.', 'p.p.p.p.p', '.p.p.p.p.'],
    ['...ppp...', '.ppppppp.', 'ppPwwwPpp', 'ppwwkkwpp', 'ppwwkkwpp', 'ppPwwwPpp', '.ppppppp.', '.p.p.p.p.', 'p.p.p.p.p'],
  ], 3, '#f472b6', 8);
  S.tank = make([
    ['....RRRRRR....', '..RRrrrrrrRR..', '.RrrrrrrrrrrR.', 'RrrsssrrsssrrR', 'Rrrswkrrswkrr R'.replace(' ', ''), 'RrrrrrrrrrrrrR', 'RrrRRRRRRRRrrR', 'RrrrrrrrrrrrrR', '.RrrrrrrrrrrR.', '..RRrrrrrrRR..', '.RR.RR..RR.RR.', 'RR..RR..RR..RR'],
    ['....RRRRRR....', '..RRrrrrrrRR..', '.RrrrrrrrrrrR.', 'RrrsssrrsssrrR', 'RrrswkrrswkrrR', 'RrrrrrrrrrrrrR', 'RrrRRRRRRRRrrR', 'RrrrrrrrrrrrrR', '.RrrrrrrrrrrR.', '..RRrrrrrrRR..', 'RR.RR....RR.RR', '.RR.RR..RR.RR.'],
  ], 3, '#fb7185', 8);
  S.splitter = make([
    ['..aaaaa..', '.aaaaaaa.', 'aawaaawaa', 'aakaaakaa', 'aaaaaaaaa', 'aaAaAaAaa', '.aaaaaaa.', '..a.a.a..'],
    ['..aaaaa..', '.aaaaaaa.', 'aawaaawaa', 'aakaaakaa', 'aaaaaaaaa', 'aaAaAaAaa', '.aaaaaaa.', '.a.a.a.a.'],
  ], 3, '#fbbf24', 8);
  S.boss = make([
    ['......mmmmmmmmmm......', '....mmmmmmmmmmmmmm....', '...mmmmmmmmmmmmmmmm...', '..mmmwwwwmmmmwwwwmmm..', '.mmmwkkkwwmmwwkkkwmmm.', '.mmmwkxkkwmmwkkxkwmmm.', 'mmmmwkkkwwmmwwkkkwmmmm', 'mmmmmwwwwmmmmwwwwmmmmm', 'mmmmmmmmmmkkmmmmmmmmmm', 'mmmmmmmmmkkkkmmmmmmmmm', '.mmmmmmmmmmmmmmmmmmmm.', '.mmkwkwkwkwkwkwkwkmm..', '..mmkwkwkwkwkwkwkmm...', '...mmmmmmmmmmmmmmmm...', '.m..mmmmmmmmmmmmmm..m.', 'm..m..m..m..m..m..m..m'],
    ['......mmmmmmmmmm......', '....mmmmmmmmmmmmmm....', '...mmmmmmmmmmmmmmmm...', '..mmmwwwwmmmmwwwwmmm..', '.mmmwkkkwwmmwwkkkwmmm.', '.mmmwkkxkwmmwkxkkwmmm.', 'mmmmwkkkwwmmwwkkkwmmmm', 'mmmmmwwwwmmmmwwwwmmmmm', 'mmmmmmmmmmkkmmmmmmmmmm', 'mmmmmmmmmkkkkmmmmmmmmm', '.mmmmmmmmmmmmmmmmmmmm.', '.mmwkwkwkwkwkwkwkwkmm.', '..mmwkwkwkwkwkwkwkmm..', '...mmmmmmmmmmmmmmmm...', 'm..mmmmmmmmmmmmmmmm..m', '.m..m..m..m..m..m..m..'],
  ], 4, '#e879f9', 14);
  S.gem = ['#22d3ee', '#a3e635', '#f472b6', '#fbbf24'].map(c => {
    const base = raw(['.x.', 'xwx', '.x.'].map(r => r.replace(/x/g, 'c')), 3);
    const tinted = document.createElement('canvas'); tinted.width = base.width; tinted.height = base.height;
    const t = tinted.getContext('2d'); t.fillStyle = c; t.fillRect(3, 0, 3, 3); t.fillRect(0, 3, 9, 3); t.fillRect(3, 6, 3, 3); t.fillStyle = '#fff'; t.fillRect(3, 3, 3, 3);
    return baked(tinted, c, 6);
  });
  S.fish = baked(raw(['....b.....', '.bbbbb..b.', 'bwkbbbbbb.', 'bbbbbbbbbb', '.bbbbb..b.', '....b.....'], 3), '#60a5fa', 8);
  S.magnet = baked(raw(['rr..ss', 'rr..ss', 'rr..ss', 'rr..ss', 'rrrsss', '.rrss.'], 3), '#fb7185', 8);
  S.bomb = baked(raw(['....a', '...a.', '.sss.', 'sssss', 'sswss', 'sssss', '.sss.'], 3), '#fbbf24', 8);
  S.chest = baked(raw(['.aaaaaaaa.', 'aAAAAAAAAa', 'aaaaaaaaaa', 'aAAAwwAAAa', 'aaaawwaaaa', 'aAAAAAAAAa', 'aaaaaaaaaa'], 3), '#fbbf24', 12);
  S.shroom = baked(raw(['.ggg.', 'gwgwg', 'ggggg', '..w..', '.www.'], 3), '#bef264', 10);
  S.coin = baked(raw(['.aaa.', 'aAwAa', 'aAAAa', 'aAAAa', '.aaa.'], 3), '#fbbf24', 8);
  S.mine = baked(raw(['.rrr.', 'rrwrr', 'rwwwr', 'rrwrr', '.rrr.'], 3), '#fb7185', 8);
  S.yarn = baked(raw(['.ppp.', 'pPppp', 'ppPpp', 'pppPp', '.ppp.'], 3), '#f472b6', 8);
  S.icons = {
    laser: raw(['........', '.....cc.', '....cwc.', '...cwc..', '..cwc...', '.cwc....', '.cc.....', '........'], 4),
    yarn: raw(['..pppp..', '.pPpppp.', 'ppPpPppp', 'pppPpPpp', 'ppppPpPp', 'pppppPpp', '.pppppp.', '..pppp..'], 4),
    firewall: raw(['...a....', '..aa..a.', '..aoa.a.', '.aooaaa.', '.aoyooa.', 'aoyyyoaa', 'aoyyyyoa', '.aoooooa'], 4),
    nova: raw(['c..c..c.', '.c.c.c..', '..ccc...', 'cccwccc.', '..ccc...', '.c.c.c..', 'c..c..c.', '........'], 4),
    zap: raw(['....bb..', '...bb...', '..bbb...', '.bbbbbb.', '...bbb..', '...bb...', '..bb....', '.b......'], 4),
    claw: raw(['w...w...', '.w...w..', '..w...w.', '...w...w', '..w...w.', '.w...w..', 'w...w...', '........'], 4),
    mines: raw(['..rrr...', '.rrwrr..', 'rrwwwrr.', '.rrwrr..', '..rrr...', '........', '.s.s.s..', '........'], 4),
    overclock: raw(['..aaaa..', '.a....a.', 'a..a...a', 'a..aaa.a', 'a......a', 'a......a', '.a....a.', '..aaaa..'], 4),
    power: raw(['...x....', '..xx....', '.xxxxx..', '....xx..', '....x...', '...x....', '..x.....', '........'], 4),
    lives: raw(['.pp..pp.', 'pppppppp', 'pwpppppp', 'pppppppp', '.pppppp.', '..pppp..', '...pp...', '........'], 4),
    paws: raw(['.o..o...', 'oo..oo..', '........', '..oooo..', '.oooooo.', '.oooooo.', '..oooo..', '........'], 4),
    magnetp: raw(['rr..ss..', 'rr..ss..', 'rr..ss..', 'rr..ss..', 'rrrsss..', '.rrss...', '........', '........'], 4),
    crit: raw(['...v....', '..vvv...', 'vvvwvvv.', '.vvvvv..', '..vvv...', '.vv.vv..', 'vv...vv.', '........'], 4),
    armor: raw(['ssssssss', 'sSSSSSSs', 'sSwSSSSs', 'sSSSSSSs', '.sSSSSs.', '..sSSs..', '...ss...', '........'], 4),
    gold: raw(['..aaaa..', '.aAAAAa.', 'aAawaAAa', 'aAaaaAAa', 'aAAAaAAa', 'aAAAAAAa', '.aAAAAa.', '..aaaa..'], 4),
    revive: raw(['..oooo..', '.oyyyyo.', 'oyyooyyo', 'oyo..oyo', 'oyo..oyo', 'oyyooyyo', '.oyyyyo.', '..oooo..'], 4),
  };
}
