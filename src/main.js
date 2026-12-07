import { buildSprites, S } from './sprites.js';
import { Game } from './game.js';
import { WEAPONS, PASSIVES, SHOP, SHOP_MAX, RUN_LENGTH, BOSS_TIMES } from './data.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { makeUI } from './ui.js';
import { ZONES, drawZoneFloor } from './zones.js';
import { buildCat, buildPet, DEFAULT_EQUIP, itemDef, owns } from './cosmetics.js';

buildSprites();
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
let W = 0, H = 0, DPR = 1, zoom = 1;
function resize() {
  DPR = Math.min(2, window.devicePixelRatio || 1);
  W = cv.width = Math.floor(innerWidth * DPR); H = cv.height = Math.floor(innerHeight * DPR);
  cv.style.width = innerWidth + 'px'; cv.style.height = innerHeight + 'px';
  zoom = Math.max(.55, Math.min(innerHeight / 680, innerWidth / 900));
  ctx.imageSmoothingEnabled = false;
}
addEventListener('resize', resize); resize();

// ---------------------------------------------------------------- persistent meta
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const meta = Object.assign({ gold: 0, levels: {}, best: null, runs: 0, owned: {}, equip: { ...DEFAULT_EQUIP }, bestZone: 0, wins: 0, bossKills: 0 }, load('np_meta', {}));
meta.equip = Object.assign({ ...DEFAULT_EQUIP }, meta.equip);
function refreshCat() { S.cat = buildCat(meta.equip); S.pet = buildPet(meta.equip.pet); }
refreshCat();
const opts = Object.assign({ shake: true, dmgNums: true }, load('np_opts', {}));
const saveMeta = () => { try { localStorage.setItem('np_meta', JSON.stringify(meta)); } catch {} };

let game = null, state = 'title', time = 0;
const ui = makeUI({
  start, resume, quit, endless,
  play() { if (meta.bestZone > 0) ui.zoneSelect(meta, z => start(z)); else start(0); },
  buyItem(slot, id) {
    const def = itemDef(slot, id); if (!def) return false;
    if (owns(meta, slot, id)) { meta.equip[slot] = id; saveMeta(); refreshCat(); return 'equip'; }
    if (def.unlock || meta.gold < def.cost) return false;
    meta.gold -= def.cost; meta.owned[slot + ':' + id] = true; meta.equip[slot] = id; saveMeta(); refreshCat(); return 'buy';
  },
  getOpt: k => opts[k], setOpt: (k, v) => { opts[k] = v; localStorage.setItem('np_opts', JSON.stringify(opts)); if (game) game.opts = opts; },
  buy(id) {
    const s = SHOP[id], l = meta.levels[id] || 0, max = s.max || SHOP_MAX, c = s.cost(l);
    if (l >= max || meta.gold < c) return false;
    meta.gold -= c; meta.levels[id] = l + 1; saveMeta(); return true;
  },
  finish(sum) {
    state = 'over';
    const add = sum.gold - (game._paid || 0); game._paid = sum.gold; sum.gold = add;
    meta.gold += add; meta.runs++;
    if (!game._counted) { game._counted = true; meta.bossKills += sum.bosses || 0; if (sum.won) meta.wins++; }
    meta.bestZone = Math.max(meta.bestZone || 0, sum.zone || 0);
    const better = !meta.best || sum.time > meta.best.time || (sum.won && !meta.best.won);
    if (better) meta.best = { time: sum.time, level: sum.level, kills: sum.kills, won: sum.won };
    saveMeta();
    Sound.setIntensity(0);
    setTimeout(() => ui.end(sum, meta, better), sum.won ? 300 : 900);
  },
});

function start(zone = 0) {
  Sound.init(); Sound.startMusic(.4); Sound.setIntensity(.4);
  refreshCat();
  game = new Game(meta, ui, { startZone: typeof zone === 'number' ? zone : 0 }); game.opts = opts;
  state = 'play'; ui.hide(); ui._cards = null;
  const z = ZONES[game.zone]; ui.zone(z, game.zone, 0);
}
function resume() { state = 'play'; ui.hide(); }
function quit() { game.dead = true; ui.gameOver(game.summary(false)); }
function endless() { game.endless = true; game.won = true; state = 'play'; ui.hide(); ui.toast('∞ ENDLESS MODE', '#a78bfa', 2); }

Input.init(cv, () => { Sound.init(); });
ui.title(meta);

// ---------------------------------------------------------------- HUD (canvas)
function hud() {
  const g = game, s = DPR;
  ctx.save(); ctx.scale(s, s);
  const w = W / s, h = H / s;
  // xp bar
  ctx.fillStyle = 'rgba(7,9,18,.85)'; ctx.fillRect(0, 0, w, 14);
  const xg = ctx.createLinearGradient(0, 0, w, 0); xg.addColorStop(0, '#22d3ee'); xg.addColorStop(1, '#a78bfa');
  ctx.fillStyle = xg; ctx.fillRect(0, 0, w * Math.min(1, g.xp / g.xpNext), 14);
  ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(0, 0, w * Math.min(1, g.xp / g.xpNext), 3);
  ctx.font = '9px "Press Start 2P", monospace'; ctx.textBaseline = 'middle';
  ctx.textAlign = 'right'; ctx.fillStyle = '#fff'; ctx.fillText('LV ' + g.level, w - 8, 8);
  // timer
  const remaining = g.endless ? g.t : Math.max(0, RUN_LENGTH - g.t);
  const tt = `${Math.floor(remaining / 60)}:${String(Math.floor(remaining % 60)).padStart(2, '0')}`;
  ctx.textAlign = 'center'; ctx.font = '18px "Press Start 2P", monospace';
  ctx.fillStyle = '#000'; ctx.fillText(tt, w / 2 + 2, 36); ctx.fillStyle = g.endless ? '#a78bfa' : '#e6edf3'; ctx.fillText(tt, w / 2, 34);
  // next boss hint
  const nb = BOSS_TIMES.find(t => t > g.t);
  if (nb && nb - g.t < 15 && !g.boss) { ctx.font = '8px "Press Start 2P", monospace'; ctx.fillStyle = Math.floor(time * 4) % 2 ? '#e879f9' : '#f0abfc'; ctx.fillText('BOSS IN ' + Math.ceil(nb - g.t), w / 2, 54); }
  // kills
  ctx.textAlign = 'right'; ctx.font = '10px "Press Start 2P", monospace'; ctx.fillStyle = '#fb7185'; ctx.fillText('☠ ' + g.kills, w - 10, 32);
  // weapon + passive icons
  let x = 10;
  const slot = (img, l, y) => {
    ctx.fillStyle = 'rgba(15,21,36,.85)'; ctx.fillRect(x - 2, y - 2, 30, 30); ctx.strokeStyle = '#1f2a44'; ctx.strokeRect(x - 2, y - 2, 30, 30);
    ctx.drawImage(img, x + 1, y + 1, 24, 24);
    ctx.font = '7px "Press Start 2P", monospace'; ctx.textAlign = 'right'; ctx.fillStyle = l >= 5 ? '#fbbf24' : '#fff'; ctx.fillText(l >= 5 ? 'M' : l, x + 27, y + 24);
    x += 34;
  };
  for (const id in g.weapons) slot(S.icons[WEAPONS[id].icon], g.weapons[id], 22);
  x = 10; for (const id in g.passives) slot(S.icons[PASSIVES[id].icon], g.passives[id], 56);
  // boss bar
  if (g.boss) {
    const bw = Math.min(520, w - 40), bx = (w - bw) / 2, by = h - 40;
    ctx.fillStyle = 'rgba(7,9,18,.9)'; ctx.fillRect(bx - 3, by - 3, bw + 6, 18);
    const k = Math.max(0, g.boss.hp / g.boss.maxHp);
    const bg = ctx.createLinearGradient(bx, 0, bx + bw, 0); bg.addColorStop(0, '#e879f9'); bg.addColorStop(1, '#f472b6');
    ctx.fillStyle = bg; ctx.fillRect(bx, by, bw * k, 12);
    ctx.font = '9px "Press Start 2P", monospace'; ctx.textAlign = 'center'; ctx.fillStyle = '#fff'; ctx.fillText(g.boss.name, w / 2, by - 12);
  }
  // touch joystick
  if (Input.stick.active) {
    const st = Input.stick;
    ctx.strokeStyle = 'rgba(255,255,255,.25)'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(st.ox, st.oy, 50, 0, Math.PI * 2); ctx.stroke();
    const dx = st.x - st.ox, dy = st.y - st.oy, d = Math.hypot(dx, dy), m = Math.min(50, d);
    ctx.fillStyle = 'rgba(103,232,249,.5)'; ctx.beginPath(); ctx.arc(st.ox + (d ? dx / d * m : 0), st.oy + (d ? dy / d * m : 0), 20, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

// title backdrop: drifting floor + idle cat + wandering bugs
const demoBugs = Array.from({ length: 26 }, () => ({ a: Math.random() * 6.28, r: 160 + Math.random() * 260, s: (.1 + Math.random() * .2) * (Math.random() < .5 ? 1 : -1), k: ['bit', 'byte', 'dasher', 'spitter', 'splitter'][Math.floor(Math.random() * 5)] }));
function backdrop() {
  const z = zoom * 1.1 * DPR; ctx.save(); ctx.scale(z, z);
  const vw = W / z, vh = H / z, cx = time * 20 - vw / 2, cy = time * 8 - vh / 2;
  ctx.translate(-cx, -cy);
  const bz = Math.floor(time / 7) % ZONES.length;
  drawZoneFloor(ctx, cx, cy, vw, vh, time, bz);
  const mx = cx + vw / 2, my = cy + vh / 2;
  for (const b of demoBugs) {
    b.a += b.s * .016; const x = mx + Math.cos(b.a) * b.r, y = my + Math.sin(b.a) * b.r * .6;
    const set = S[b.k]; const img = (b.s > 0 ? set.l : set.r)[Math.floor(time * 6 + b.r) % 2];
    ctx.globalAlpha = .55; ctx.drawImage(img, x - img.width / 2, y - img.height / 2);
  }
  ctx.globalAlpha = 1;
  const cat = S.cat.r[Math.floor(time * 6) % 2];
  ctx.drawImage(cat, mx - cat.width / 2, my + 150 - cat.height / 2 + Math.sin(time * 3) * 2);
  if (S.pet) ctx.drawImage(S.pet.r, mx - 60 - S.pet.r.width / 2, my + 112 + Math.sin(time * 4) * 3);
  ctx.restore();
}

// ---------------------------------------------------------------- loop
let last = performance.now();
function frame(now) {
  const dt = Math.max(0, Math.min(.05, (now - last) / 1000)); last = now; time += dt;
  Input.pollPad();
  if (state === 'play' && game) {
    if (Input.took('Escape', 'KeyP')) { state = 'pause'; ui.pause(game); }
    else {
      game.update(dt);
      if (game.pendingLevels > 0 && !game.dead) {
        state = 'level'; game.pendingLevels--; Sound.play('level');
        const onPick = o => {
          game.apply(o); ui._cards = null;
          if (game.pendingLevels > 0) { game.pendingLevels--; Sound.play('level'); ui.levelUp(game, game.options(3), onPick); }
          else { state = 'play'; ui.hide(); }
        };
        ui.levelUp(game, game.options(3), onPick);
      }
    }
  } else if (state === 'pause' && Input.took('Escape', 'KeyP')) { resume(); }
  if (Input.took('KeyM')) Sound.setMusic(Sound.musicVol > 0 ? 0 : .45);

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#070912'; ctx.fillRect(0, 0, W, H);
  if (game && state !== 'title') {
    if (!opts.shake) game.shake = 0;
    game.render(ctx, W, H, zoom * DPR, time);
    if (state === 'play' || state === 'level' || state === 'pause') hud();
  } else backdrop();
  Input.endFrame();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
window.__np = { get game() { return game; }, get state() { return state; } };
