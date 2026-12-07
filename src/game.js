import { S } from './sprites.js';
import { WEAPONS, PASSIVES, ENEMIES, spawnTable, BOSS_TIMES, RUN_LENGTH } from './data.js';
import { Sound } from './audio.js';
import { Input } from './input.js';
import { ZONES, zoneAt, loopOf, drawZoneFloor } from './zones.js';
import { ITEMS } from './cosmetics.js';

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = arr => arr[Math.floor(Math.random() * arr.length)];
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const MAX_SLOTS = 6;

// ------------------------------------------------------------------ spatial hash
class Grid {
  constructor(cell = 80) { this.cell = cell; this.map = new Map(); }
  clear() { this.map.clear(); }
  key(cx, cy) { return cx * 73856093 ^ cy * 19349663; }
  insert(e) {
    const cx = Math.floor(e.x / this.cell), cy = Math.floor(e.y / this.cell), k = this.key(cx, cy);
    let b = this.map.get(k); if (!b) { b = []; this.map.set(k, b); } b.push(e);
  }
  query(x, y, r, out = []) {
    out.length = 0;
    const c = this.cell, x0 = Math.floor((x - r) / c), x1 = Math.floor((x + r) / c), y0 = Math.floor((y - r) / c), y1 = Math.floor((y + r) / c);
    for (let cx = x0; cx <= x1; cx++) for (let cy = y0; cy <= y1; cy++) { const b = this.map.get(this.key(cx, cy)); if (b) for (const e of b) out.push(e); }
    return out;
  }
}

export class Game {
  constructor(meta, ui, opts = {}) {
    this.meta = meta; this.ui = ui;
    const m = meta.levels;
    const p = this.player = {
      x: 0, y: 0, r: 13, face: 1, anim: 0, inv: 0, moving: false,
      maxHp: 100 + (m.hp || 0) * 15, hp: 0, speed: 150 * (1 + (m.spd || 0) * .05), magnet: 95 * (1 + (m.mag || 0) * .2),
      dmgMul: 1 + (m.dmg || 0) * .08, cdMul: 1, crit: .05, regen: 0, armor: 0, knock: 1, revive: (m.revive || 0) > 0,
    };
    p.hp = p.maxHp;
    this.goldMul = 1 + (m.gold || 0) * .15;
    this.t = 0; this.kills = 0; this.level = 1; this.xp = 0; this.xpNext = this.xpFor(1);
    this.enemies = []; this.shots = []; this.eshots = []; this.gems = []; this.items = []; this.mines = [];
    this.fx = []; this.parts = []; this.texts = [];
    this.weapons = { laser: 1 }; this.passives = {}; this.wstate = {}; this.dmgBy = { laser: 0 };
    this.grid = new Grid(80); this._q = [];
    this.spawnAcc = 0; this.bossIdx = 0; this.boss = null; this.bossesKilled = 0;
    this.nextElite = 60; this.nextSwarm = 75; this.shake = 0; this.flash = 0; this.slow = 0;
    this.pendingLevels = 0; this.rerolls = 2; this.won = false; this.endless = false; this.dead = false;
    this.cam = { x: 0, y: 0 };
    this.startZone = opts.startZone || 0; this.zone = this.startZone; this.zoneReached = this.startZone;
    this.goldMul *= 1 + this.startZone * .2;
    this.equip = meta.equip || {}; this.trailDef = ITEMS.trail[this.equip.trail] || null;
    this.hz = { t: 6, warn: [] }; this.ambient = []; this.trail = []; this.trailT = 0; this.coins = 0;
    this.pet = { x: -40, y: -30, t: 0 }; this.view = { cx: -500, cy: -400, vw: 1000, vh: 800 };
    this.vel = { x: 0, y: 0 };
    for (let i = 0; i < 10; i++) { const a = i / 10 * TAU; this.spawn('bit', { at: [Math.cos(a) * 330, Math.sin(a) * 330] }); }
  }
  xpFor(l) { return Math.floor(4 + l * 5 + Math.pow(l, 1.7)); }

  // ================================================================ update
  update(dt) {
    if (this.slow > 0) { this.slow -= dt; dt *= .35; }
    this.t += dt;
    const p = this.player;
    // movement
    const mv = Input.move();
    p.moving = !!(mv.x || mv.y);
    const icy = ZONES[this.zone].hazard === 'ice';
    const k = icy ? Math.min(1, dt * 2.6) : 1;
    this.vel.x += (mv.x * p.speed - this.vel.x) * k; this.vel.y += (mv.y * p.speed - this.vel.y) * k;
    p.x += this.vel.x * dt; p.y += this.vel.y * dt;
    if (mv.x) p.face = mv.x > 0 ? 1 : -1;
    if (p.moving) p.anim += dt * 10;
    p.inv -= dt;
    p.hp = Math.min(p.maxHp, p.hp + p.regen * dt);
    this.cam.x += (p.x - this.cam.x) * Math.min(1, dt * 10);
    this.cam.y += (p.y - this.cam.y) * Math.min(1, dt * 10);

    this.director(dt);
    this.grid.clear();
    for (const e of this.enemies) this.grid.insert(e);
    this.updateEnemies(dt);
    this.updateWeapons(dt);
    this.updateShots(dt);
    this.updatePickups(dt);
    this.updateFx(dt);
    this.updateZone(dt);

    if (!this.won && !this.endless && this.t >= RUN_LENGTH && !this.boss) { this.won = true; this.ui.victory(this.summary(true)); Sound.play('win'); }
  }

  // ---------------------------------------------------------------- spawning
  director(dt) {
    const min = this.t / 60;
    if (this.bossIdx < BOSS_TIMES.length && this.t >= BOSS_TIMES[this.bossIdx]) { this.spawnBoss(this.bossIdx); this.bossIdx++; }
    if (this.endless && !this.boss && Math.floor(this.t) % 150 === 0 && this.t - (this._lastEB || 0) > 10) { this._lastEB = this.t; this.spawnBoss(3 + Math.floor((this.t - RUN_LENGTH) / 150)); }
    const rate = (2 + min * 1.5 + min * min * .12) * (this.boss ? .55 : 1);
    const cap = Math.min(340, 70 + min * 40);
    this.spawnAcc += rate * dt;
    const table = spawnTable(min), total = table.reduce((s, x) => s + x[1], 0);
    while (this.spawnAcc >= 1) {
      this.spawnAcc--;
      if (this.enemies.length >= cap) break;
      let r = Math.random() * total, type = 'bit';
      for (const [k, w] of table) { r -= w; if (r <= 0) { type = k; break; } }
      this.spawn(type);
    }
    if (this.t >= this.nextElite) { this.nextElite += 60; this.spawn(pick(table.slice(-3))[0], { elite: true }); }
    if (this.t >= this.nextSwarm) {
      this.nextSwarm += 75; this.ui.toast('⚠ SWARM INCOMING', '#fb7185');
      const n = 24 + Math.floor(min * 4);
      for (let i = 0; i < n; i++) { const a = i / n * TAU; this.spawn('bit', { at: [this.player.x + Math.cos(a) * 420, this.player.y + Math.sin(a) * 420] }); }
    }
  }
  spawn(type, opt = {}) {
    const d = ENEMIES[type], min = this.t / 60;
    let x, y;
    if (opt.at) [x, y] = opt.at;
    else { const a = Math.random() * TAU, dist = 520 + Math.random() * 80; x = this.player.x + Math.cos(a) * dist; y = this.player.y + Math.sin(a) * dist; }
    const scale = (1 + min * .32 + (this.endless ? (this.t - RUN_LENGTH) / 60 * .5 : 0)) * (1 + this.startZone * .15) * (1 + loopOf(this.startZone, this.level) * .5);
    const e = {
      type, x, y, r: d.r, hp: d.hp * scale, maxHp: d.hp * scale, speed: d.speed * rand(.9, 1.1), dmg: d.dmg * (1 + min * .08), xp: d.xp,
      kx: 0, ky: 0, ft: 0, anim: Math.random() * 10, hitCd: {}, st: 0, mode: 0, elite: !!opt.elite, dashT: 0, shootT: rand(1, 2.5),
    };
    if (e.elite) { e.hp *= 6; e.maxHp *= 6; e.r *= 1.35; e.xp *= 6; e.dmg *= 1.4; }
    this.enemies.push(e);
    return e;
  }
  spawnBoss(i) {
    const e = this.spawn('boss');
    const mul = 1 + i * .9;
    e.hp = e.maxHp = ENEMIES.boss.hp * mul; e.dmg *= 1 + i * .3; e.boss = true; e.phase = 0; e.st = 2; e.name = ['SEGFAULT', 'KERNEL PANIC', 'BLUE SCREEN', 'NULL POINTER'][i % 4];
    this.boss = e;
    this.ui.toast(`☠ BOSS: ${e.name}`, '#e879f9', 3);
    Sound.play('boss'); this.shake = 10;
    Sound.setIntensity(1);
  }

  // ---------------------------------------------------------------- enemies
  updateEnemies(dt) {
    const p = this.player, q = this._q;
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      const e = this.enemies[i];
      if (!e || e.dead) continue;
      e.anim += dt * 8; e.ft -= dt;
      const dx = p.x - e.x, dy = p.y - e.y, dist = Math.hypot(dx, dy) || 1;
      let vx = dx / dist * e.speed, vy = dy / dist * e.speed;
      // behaviours
      if (e.boss) { [vx, vy] = this.bossAI(e, dt, dx, dy, dist, vx, vy); }
      else if (ENEMIES[e.type].dash) {
        e.dashT -= dt;
        if (e.mode === 0 && dist < 240 && e.dashT <= 0) { e.mode = 1; e.st = .55; e.dx = dx / dist; e.dy = dy / dist; }
        if (e.mode === 1) { vx = vy = 0; e.st -= dt; e.ft = Math.floor(e.st * 12) % 2 ? .05 : 0; if (e.st <= 0) { e.mode = 2; e.st = .55; } }
        else if (e.mode === 2) { vx = e.dx * 380; vy = e.dy * 380; e.st -= dt; if (e.st <= 0) { e.mode = 0; e.dashT = 2.2; } }
      } else if (ENEMIES[e.type].ranged) {
        if (dist < 200) { vx = -vx * .6; vy = -vy * .6; } else if (dist < 260) { vx *= .15; vy *= .15; }
        e.shootT -= dt;
        if (e.shootT <= 0 && dist < 420) { e.shootT = rand(2, 2.8); this.eshots.push({ x: e.x, y: e.y, vx: dx / dist * 170, vy: dy / dist * 170, r: 6, dmg: e.dmg, life: 4, c: '#f472b6' }); }
      }
      // separation
      this.grid.query(e.x, e.y, e.r * 2, q);
      let sx = 0, sy = 0;
      for (const o of q) {
        if (o === e) continue;
        const ox = e.x - o.x, oy = e.y - o.y, d2 = ox * ox + oy * oy, rr = e.r + o.r;
        if (d2 < rr * rr && d2 > .01) { const d = Math.sqrt(d2), push = (rr - d) / rr; sx += ox / d * push; sy += oy / d * push; }
      }
      const sepK = e.boss ? 10 : 90;
      if (ZONES[this.zone].hazard === 'ice') { vx *= .8; vy *= .8; }
      e.x += (vx + sx * sepK + e.kx) * dt; e.y += (vy + sy * sepK + e.ky) * dt;
      const kd = Math.pow(.0008, dt); e.kx *= kd; e.ky *= kd;
      if (vx) e.face = vx > 0 ? 1 : -1;
      // contact damage
      if (dist < e.r + p.r) this.hurtPlayer(e.dmg);
      // despawn far stragglers (respawn closer)
      if (!e.boss && dist > 1100) { const a = Math.random() * TAU; e.x = p.x + Math.cos(a) * 540; e.y = p.y + Math.sin(a) * 540; }
    }
  }
  bossAI(e, dt, dx, dy, dist, vx, vy) {
    e.st -= dt;
    if (e.mode === 0) { // chase
      if (e.st <= 0) { e.mode = 1 + (e.phase++ % 3); e.st = e.mode === 2 ? .8 : .6; }
      return [vx, vy];
    }
    if (e.mode === 1) { // radial burst x3
      if (e.st <= 0) {
        e.burst = (e.burst || 0) + 1;
        const n = 18 + (this.bossesKilled * 4), off = e.burst * .2;
        for (let i = 0; i < n; i++) { const a = i / n * TAU + off; this.eshots.push({ x: e.x, y: e.y, vx: Math.cos(a) * 150, vy: Math.sin(a) * 150, r: 7, dmg: e.dmg * .6, life: 5, c: '#e879f9' }); }
        Sound.play('nova'); e.st = .55;
        if (e.burst >= 3) { e.burst = 0; e.mode = 0; e.st = 3; }
      }
      return [vx * .2, vy * .2];
    }
    if (e.mode === 2) { // telegraph then charge
      if (!e.charging) { e.ft = Math.floor(e.st * 10) % 2 ? .05 : 0; if (e.st <= 0) { e.charging = true; e.st = .9; e.cx = dx / dist; e.cy = dy / dist; this.shake = 6; } return [0, 0]; }
      if (e.st <= 0) { e.charging = false; e.mode = 0; e.st = 3; }
      return [e.cx * 430, e.cy * 430];
    }
    if (e.mode === 3) { // summon
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; this.spawn('bit', { at: [e.x + Math.cos(a) * 70, e.y + Math.sin(a) * 70] }); }
      this.burst(e.x, e.y, '#e879f9', 30, 220); e.mode = 0; e.st = 3;
      return [0, 0];
    }
    return [vx, vy];
  }
  hurtPlayer(dmg) {
    const p = this.player;
    if (p.inv > 0 || this.dead) return;
    const d = Math.max(1, dmg - p.armor);
    p.hp -= d; p.inv = .45; this.shake = Math.max(this.shake, 5); this.flash = .5;
    this.text(p.x, p.y - 20, '-' + Math.round(d), '#fb7185', 12);
    Sound.play('hurt');
    if (p.hp <= 0) {
      if (p.revive) {
        p.revive = false; p.hp = p.maxHp * .5; p.inv = 2.5; this.nuke(); this.ui.toast('😺 NINTH LIFE! REVIVED', '#fbbf24', 2.5); Sound.play('level');
      } else { this.dead = true; Sound.play('over'); this.ui.gameOver(this.summary(false)); }
    }
  }
  nuke() {
    for (const e of [...this.enemies]) if (!e.boss) this.damage(e, 9999, null, 0, 0, true); else this.damage(e, e.maxHp * .08, null);
    this.eshots.length = 0; this.shake = 16; this.flash = 1; Sound.play('boom');
    this.fx.push({ k: 'ring', x: this.player.x, y: this.player.y, r: 0, max: 700, t: .5, c: '#fbbf24' });
  }

  // ---------------------------------------------------------------- damage
  damage(e, amt, src, kx = 0, ky = 0, silent = false) {
    if (e.dead) return;
    const p = this.player;
    let crit = false;
    if (src) { amt *= p.dmgMul; if (Math.random() < p.crit) { amt *= 2; crit = true; } }
    e.hp -= amt; e.ft = .08;
    if (!e.boss) { e.kx += kx * p.knock; e.ky += ky * p.knock; } else { e.kx += kx * .05; e.ky += ky * .05; }
    if (src) this.dmgBy[src] = (this.dmgBy[src] || 0) + amt;
    if (!silent && this.opts?.dmgNums !== false && this.texts.length < 70) this.text(e.x + rand(-6, 6), e.y - e.r, Math.round(amt), crit ? '#fde047' : '#fff', crit ? 13 : 9);
    if (!silent) Sound.play('hit');
    if (e.hp <= 0) this.kill(e);
  }
  kill(e) {
    e.dead = true;
    const i = this.enemies.indexOf(e); if (i >= 0) this.enemies.splice(i, 1);
    this.kills++;
    const col = { bit: '#a3e635', byte: '#a78bfa', dasher: '#22d3ee', spitter: '#f472b6', splitter: '#fbbf24', tank: '#fb7185', boss: '#e879f9' }[e.type];
    this.burst(e.x, e.y, col, e.boss ? 80 : e.elite ? 30 : 10, e.boss ? 320 : 160);
    Sound.play(e.boss || e.elite ? 'boom' : 'kill');
    if (ENEMIES[e.type].split && !e.boss) for (let k = 0; k < 2; k++) { const b = this.spawn('bit', { at: [e.x + rand(-10, 10), e.y + rand(-10, 10)] }); b.kx = rand(-200, 200); b.ky = rand(-200, 200); }
    // drops
    if (e.boss) {
      this.bossesKilled++; this.boss = null; Sound.setIntensity(.6); this.shake = 20; this.flash = 1; this.slow = .8;
      this.items.push({ k: 'chest', x: e.x, y: e.y, t: 0, big: true });
      for (let k = 0; k < 30; k++) this.gem(e.x + rand(-60, 60), e.y + rand(-60, 60), 5);
      this.ui.toast(`★ ${e.name} DEFEATED`, '#fbbf24', 2.5);
      return;
    }
    if (e.elite) { this.items.push({ k: 'chest', x: e.x, y: e.y, t: 0 }); }
    this.gem(e.x, e.y, e.xp);
    const r = Math.random();
    if (r < .012) this.items.push({ k: 'fish', x: e.x, y: e.y, t: 0 });
    else if (r < .018) this.items.push({ k: 'magnet', x: e.x, y: e.y, t: 0 });
    else if (r < .022) this.items.push({ k: 'bomb', x: e.x, y: e.y, t: 0 });
  }
  gem(x, y, v) {
    if (this.gems.length > 380) { // merge into a nearby gem to keep things fast
      const g = this.gems[Math.floor(Math.random() * this.gems.length)]; g.v += v; return;
    }
    this.gems.push({ x, y, v, vx: 0, vy: 0, pull: false });
  }

  // ---------------------------------------------------------------- weapons
  nearest(x, y, range, exclude) {
    let best = null, bd = range * range;
    for (const e of this.grid.query(x, y, range, this._q)) {
      if (e.dead || (exclude && exclude.has(e))) continue;
      const d = (e.x - x) ** 2 + (e.y - y) ** 2; if (d < bd) { bd = d; best = e; }
    }
    return best;
  }
  updateWeapons(dt) {
    const p = this.player;
    for (const id in this.weapons) {
      const lvl = this.weapons[id], s = WEAPONS[id].stats(lvl), w = this.wstate[id] || (this.wstate[id] = { cd: 0, a: 0, ticks: 0 });
      w.cd -= dt;
      const ready = () => { if (w.cd > 0) return false; w.cd = s.cd * p.cdMul; return true; };
      switch (id) {
        case 'laser': {
          if (w.cd > 0) break;
          const tgt = this.nearest(p.x, p.y, 460); if (!tgt) break;
          ready();
          const base = Math.atan2(tgt.y - p.y, tgt.x - p.x);
          for (let i = 0; i < s.count; i++) {
            const a = base + (i - (s.count - 1) / 2) * .14;
            this.shots.push({ src: id, x: p.x, y: p.y, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, r: 6, dmg: s.dmg, pierce: s.pierce, hit: new Set(), life: 1.1, c: '#67e8f9', kind: 'laser' });
          }
          Sound.play('laser');
          break;
        }
        case 'yarn': {
          w.a += s.spin * dt;
          w.pos = [];
          for (let i = 0; i < s.count; i++) {
            const a = w.a + i / s.count * TAU, x = p.x + Math.cos(a) * s.radius, y = p.y + Math.sin(a) * s.radius;
            w.pos.push([x, y]);
            for (const e of this.grid.query(x, y, 30, this._q)) {
              if (e.dead) continue;
              if ((e.x - x) ** 2 + (e.y - y) ** 2 < (e.r + 10) ** 2 && (e.hitCd.yarn || 0) < this.t) {
                e.hitCd.yarn = this.t + .45; const d = Math.hypot(e.x - p.x, e.y - p.y) || 1;
                this.damage(e, s.dmg, id, (e.x - p.x) / d * 260, (e.y - p.y) / d * 260);
              }
            }
          }
          break;
        }
        case 'firewall': {
          w.ticks += dt; w.r = s.radius;
          if (w.ticks >= .25) {
            w.ticks -= .25;
            for (const e of this.grid.query(p.x, p.y, s.radius, this._q)) if (!e.dead && (e.x - p.x) ** 2 + (e.y - p.y) ** 2 < (s.radius + e.r) ** 2) this.damage(e, s.dps * .25, id, 0, 0, true);
          }
          break;
        }
        case 'nova': {
          if (!ready()) break;
          for (let i = 0; i < s.count; i++) { const a = i / s.count * TAU + w.a; this.shots.push({ src: id, x: p.x, y: p.y, vx: Math.cos(a) * s.speed, vy: Math.sin(a) * s.speed, r: 6, dmg: s.dmg, pierce: 0, hit: new Set(), life: .9, c: '#a5f3fc', kind: 'nova' }); }
          w.a += .3; Sound.play('nova');
          break;
        }
        case 'zap': {
          if (w.cd > 0) break;
          let cur = this.nearest(p.x, p.y, 320); if (!cur) break;
          ready();
          const hit = new Set(), pts = [[p.x, p.y]];
          for (let c = 0; c < s.chains && cur; c++) {
            hit.add(cur); pts.push([cur.x, cur.y]);
            this.damage(cur, s.dmg, id, 0, 0);
            cur = this.nearest(cur.x, cur.y, s.range, hit);
          }
          this.fx.push({ k: 'zap', pts, t: .18 });
          Sound.play('zap');
          break;
        }
        case 'claw': {
          if (!ready()) break;
          const dirs = s.both ? [p.face, -p.face] : [p.face];
          for (const f of dirs) {
            const base = f > 0 ? 0 : Math.PI;
            this.fx.push({ k: 'slash', x: p.x, y: p.y, a: base, arc: s.arc, r: s.reach, t: .16 });
            for (const e of this.grid.query(p.x, p.y, s.reach + 20, this._q)) {
              if (e.dead) continue;
              const dx = e.x - p.x, dy = e.y - p.y, d = Math.hypot(dx, dy);
              if (d > s.reach + e.r) continue;
              let da = Math.atan2(dy, dx) - base; da = Math.atan2(Math.sin(da), Math.cos(da));
              if (Math.abs(da) < s.arc / 2) this.damage(e, s.dmg, id, dx / (d || 1) * 420, dy / (d || 1) * 420);
            }
          }
          Sound.play('claw');
          break;
        }
        case 'mines': {
          if (w.cd <= 0 && this.mines.length < s.max) { ready(); this.mines.push({ x: p.x, y: p.y, arm: .4, s, t: 0 }); }
          break;
        }
      }
    }
    // mines
    for (let i = this.mines.length - 1; i >= 0; i--) {
      const m = this.mines[i]; m.arm -= dt; m.t += dt;
      if (m.arm > 0) continue;
      const trig = this.nearest(m.x, m.y, 30);
      if (trig || m.t > 14) {
        this.mines.splice(i, 1);
        for (const e of this.grid.query(m.x, m.y, m.s.radius, this._q)) {
          const d = Math.hypot(e.x - m.x, e.y - m.y); if (d < m.s.radius + e.r) this.damage(e, m.s.dmg, 'mines', (e.x - m.x) / (d || 1) * 300, (e.y - m.y) / (d || 1) * 300);
        }
        this.fx.push({ k: 'ring', x: m.x, y: m.y, r: 0, max: m.s.radius, t: .3, c: '#fb7185' });
        this.burst(m.x, m.y, '#fb7185', 16, 200); this.shake = Math.max(this.shake, 4); Sound.play('boom');
      }
    }
  }
  updateShots(dt) {
    const p = this.player;
    for (let i = this.shots.length - 1; i >= 0; i--) {
      const s = this.shots[i];
      s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      let dead = s.life <= 0;
      if (!dead) for (const e of this.grid.query(s.x, s.y, 50, this._q)) {
        if (e.dead || s.hit.has(e)) continue;
        if ((e.x - s.x) ** 2 + (e.y - s.y) ** 2 < (e.r + s.r) ** 2) {
          s.hit.add(e); const sp = Math.hypot(s.vx, s.vy);
          this.damage(e, s.dmg, s.src, s.vx / sp * 120, s.vy / sp * 120);
          if (s.pierce-- <= 0) { dead = true; break; }
        }
      }
      if (dead) this.shots.splice(i, 1);
    }
    for (let i = this.eshots.length - 1; i >= 0; i--) {
      const s = this.eshots[i]; s.x += s.vx * dt; s.y += s.vy * dt; s.life -= dt;
      if ((s.x - p.x) ** 2 + (s.y - p.y) ** 2 < (s.r + p.r - 3) ** 2) { this.hurtPlayer(s.dmg); this.eshots.splice(i, 1); continue; }
      if (s.life <= 0) this.eshots.splice(i, 1);
    }
  }

  // ---------------------------------------------------------------- pickups
  updatePickups(dt) {
    const p = this.player, mag = p.magnet;
    for (let i = this.gems.length - 1; i >= 0; i--) {
      const g = this.gems[i];
      const dx = p.x - g.x, dy = p.y - g.y, d = Math.hypot(dx, dy) || 1;
      if (g.pull || d < mag) {
        g.pull = true; const sp = 420 + (g.boost || 0);
        g.boost = (g.boost || 0) + dt * 900;
        g.x += dx / d * sp * dt; g.y += dy / d * sp * dt;
      }
      if (d < p.r + 8) { this.gems.splice(i, 1); this.gainXp(g.v); Sound.play('gem'); }
    }
    for (let i = this.items.length - 1; i >= 0; i--) {
      const it = this.items[i]; it.t += dt;
      const d = Math.hypot(p.x - it.x, p.y - it.y);
      if (d < p.r + 16) {
        this.items.splice(i, 1);
        if (it.k === 'shroom') { const h = 20; p.hp = Math.min(p.maxHp, p.hp + h); this.text(p.x, p.y - 24, '+' + h, '#bef264', 13); Sound.play('heal'); }
        else if (it.k === 'coin') { this.coins++; this.text(p.x, p.y - 24, '+1g', '#fbbf24', 11); Sound.play('gem'); }
        else if (it.k === 'fish') { const h = 30; p.hp = Math.min(p.maxHp, p.hp + h); this.text(p.x, p.y - 24, '+' + h, '#4ade80', 13); Sound.play('heal'); }
        else if (it.k === 'magnet') { for (const g of this.gems) g.pull = true; Sound.play('pick'); this.ui.toast('🧲 MAGNET!', '#fb7185'); }
        else if (it.k === 'bomb') { this.nuke(); }
        else if (it.k === 'chest') { this.openChest(it.big); }
      }
    }
  }
  gainXp(v) {
    this.xp += v;
    while (this.xp >= this.xpNext) { this.xp -= this.xpNext; this.level++; this.xpNext = this.xpFor(this.level); this.pendingLevels++; }
  }
  // choices for level-up / chest
  options(n = 3) {
    const pool = [];
    const wc = Object.keys(this.weapons).length, pc = Object.keys(this.passives).length;
    for (const id in WEAPONS) { const l = this.weapons[id] || 0; if (l < 5 && (l > 0 || wc < MAX_SLOTS)) pool.push({ kind: 'w', id, l: l + 1, w: l > 0 ? 1.4 : 1 }); }
    for (const id in PASSIVES) { const l = this.passives[id] || 0; if (l < 5 && (l > 0 || pc < MAX_SLOTS)) pool.push({ kind: 'p', id, l: l + 1, w: .9 }); }
    const out = [];
    while (out.length < n && pool.length) {
      const tot = pool.reduce((s, o) => s + o.w, 0); let r = Math.random() * tot, k = 0;
      for (; k < pool.length; k++) { r -= pool[k].w; if (r <= 0) break; }
      out.push(pool.splice(Math.min(k, pool.length - 1), 1)[0]);
    }
    if (!out.length) out.push({ kind: 'heal', id: 'heal', l: 0 }, { kind: 'gold', id: 'gold', l: 0 });
    return out;
  }
  apply(o) {
    const p = this.player;
    if (o.kind === 'w') { this.weapons[o.id] = o.l; this.dmgBy[o.id] = this.dmgBy[o.id] || 0; }
    else if (o.kind === 'p') { this.passives[o.id] = o.l; PASSIVES[o.id].apply(p); }
    else if (o.kind === 'heal') { p.hp = p.maxHp; }
    else if (o.kind === 'gold') { this.bonusGold = (this.bonusGold || 0) + 25; }
  }
  openChest(big) {
    const n = big ? 3 : 1, got = [];
    for (let i = 0; i < n; i++) { const o = this.options(1)[0]; this.apply(o); got.push(o); }
    Sound.play('chest'); this.flash = .6;
    this.ui.chest(got);
  }

  // ---------------------------------------------------------------- fx
  burst(x, y, c, n, sp) {
    if (this.parts.length > 900) n = Math.min(n, 4);
    for (let i = 0; i < n; i++) { const a = Math.random() * TAU, s = rand(.2, 1) * sp; this.parts.push({ x, y, vx: Math.cos(a) * s, vy: Math.sin(a) * s, life: rand(.25, .6), max: .6, c, sz: Math.random() < .3 ? 4 : 3 }); }
  }
  text(x, y, s, c, size) { this.texts.push({ x, y, s, c, size, t: .7 }); }
  updateFx(dt) {
    for (let i = this.parts.length - 1; i >= 0; i--) { const q = this.parts[i]; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= .93; q.vy *= .93; q.life -= dt; if (q.life <= 0) this.parts.splice(i, 1); }
    for (let i = this.texts.length - 1; i >= 0; i--) { const q = this.texts[i]; q.y -= 40 * dt; q.t -= dt; if (q.t <= 0) this.texts.splice(i, 1); }
    for (let i = this.fx.length - 1; i >= 0; i--) { const f = this.fx[i]; f.t -= dt; if (f.k === 'ring') f.r += (f.max - f.r) * Math.min(1, dt * 14); if (f.t <= 0) this.fx.splice(i, 1); }
    this.shake = Math.max(0, this.shake - dt * 40); this.flash = Math.max(0, this.flash - dt * 2.5);
  }

  updateZone(dt) {
    const p = this.player, z = zoneAt(this.startZone, this.level);
    if (z !== this.zone) {
      this.zone = z; this.zoneReached = Math.max(this.zoneReached, Math.min(ZONES.length - 1, this.startZone + Math.floor((this.level - 1) / 5)));
      this.flash = 1; this.slow = .35; this.shake = 8; this.hz.warn.length = 0; this.ambient.length = 0;
      const loop = loopOf(this.startZone, this.level);
      this.ui.zone(ZONES[z], z, loop); Sound.play('chest');
    }
    const Z = ZONES[this.zone], v = this.view;
    // ambient particles around the camera
    if (Z.ambient && this.ambient.length < 220) {
      this.ambAcc = (this.ambAcc || 0) + Z.ambient.rate * dt;
      while (this.ambAcc >= 1) {
        this.ambAcc--; const a = Z.ambient;
        this.ambient.push({ x: v.cx + Math.random() * v.vw, y: v.cy + Math.random() * v.vh, vx: (a.vx || 0) + (Math.random() - .5) * 10, vy: a.vy * (.6 + Math.random() * .8), life: a.life, max: a.life, c: a.c[Math.floor(Math.random() * a.c.length)], s: a.size, tw: a.twinkle });
      }
    }
    for (let i = this.ambient.length - 1; i >= 0; i--) { const a = this.ambient[i]; a.x += a.vx * dt; a.y += a.vy * dt; a.life -= dt; if (a.life <= 0) this.ambient.splice(i, 1); }
    // trail
    if (this.trailDef && this.trailDef.colors && p.moving) {
      this.trailT -= dt;
      if (this.trailT <= 0 && this.trail.length < 160) {
        this.trailT = .035; const id = this.equip.trail;
        this.trail.push({ x: p.x - p.face * 14 + (Math.random() - .5) * 10, y: p.y + 10 + (Math.random() - .5) * 8, vx: (Math.random() - .5) * 20, vy: id === 'fire' ? -40 : id === 'bubbles' ? -25 : (Math.random() - .5) * 20,
          life: .6, max: .6, c: this.trailDef.colors[Math.floor(Math.random() * this.trailDef.colors.length)], s: id === 'bubbles' ? 3 : 3, shape: id === 'hearts' ? 'heart' : id === 'bubbles' ? 'bubble' : 'sq' });
      }
    }
    for (let i = this.trail.length - 1; i >= 0; i--) { const q = this.trail[i]; q.x += q.vx * dt; q.y += q.vy * dt; q.life -= dt; if (q.life <= 0) this.trail.splice(i, 1); }
    // pet follows
    const tx = p.x - p.face * 42, ty = p.y - 34;
    this.pet.x += (tx - this.pet.x) * Math.min(1, dt * 4); this.pet.y += (ty - this.pet.y) * Math.min(1, dt * 4); this.pet.face = p.face;
    // hazards
    const H = this.hz; H.t -= dt;
    const near = (d0, d1) => { const a = Math.random() * TAU, d = d0 + Math.random() * (d1 - d0); return [p.x + Math.cos(a) * d, p.y + Math.sin(a) * d]; };
    if (Z.hazard === 'shrooms' && H.t <= 0) { H.t = 14; const [x, y] = near(140, 300); this.items.push({ k: 'shroom', x, y, t: 0 }); }
    if (Z.hazard === 'coins' && H.t <= 0) { H.t = 1.6; if (this.items.filter(i => i.k === 'coin').length < 24) { const [x, y] = near(80, 420); this.items.push({ k: 'coin', x, y, t: 0 }); } }
    if (Z.hazard === 'geysers' && H.t <= 0) { H.t = 5.5; for (let i = 0; i < 3; i++) { const [x, y] = i ? near(60, 260) : near(0, 60); H.warn.push({ kind: 'geyser', x, y, r: 62, t: 1.3, max: 1.3 }); } }
    if (Z.hazard === 'meteors' && H.t <= 0) { H.t = 4.2; const [x, y] = near(0, 50); H.warn.push({ kind: 'meteor', x, y, r: 78, t: 1.2, max: 1.2 }); }
    for (let i = H.warn.length - 1; i >= 0; i--) {
      const w = H.warn[i]; w.t -= dt;
      if (w.t > 0) continue;
      H.warn.splice(i, 1);
      const dmgE = (w.kind === 'meteor' ? 220 : 90) * (1 + this.level * .05);
      for (const e of [...this.enemies]) { const d = Math.hypot(e.x - w.x, e.y - w.y); if (d < w.r + e.r) this.damage(e, e.boss ? dmgE * .3 : dmgE, null, (e.x - w.x) / (d || 1) * 300, (e.y - w.y) / (d || 1) * 300); }
      if (Math.hypot(p.x - w.x, p.y - w.y) < w.r) this.hurtPlayer(w.kind === 'meteor' ? 24 : 16);
      this.burst(w.x, w.y, w.kind === 'meteor' ? '#c4b5fd' : '#fb923c', 34, 260); this.burst(w.x, w.y, '#fbbf24', 14, 160);
      this.fx.push({ k: 'ring', x: w.x, y: w.y, r: 0, max: w.r * 1.2, t: .35, c: w.kind === 'meteor' ? '#a78bfa' : '#fb923c' });
      this.shake = Math.max(this.shake, w.kind === 'meteor' ? 12 : 6); Sound.play('boom');
    }
  }

  summary(won) {
    const mins = this.t / 60;
    const gold = Math.floor((this.kills / 6 + mins * 6 + this.bossesKilled * 60 + (won ? 150 : 0) + (this.bonusGold || 0) + this.coins * 2) * this.goldMul);
    return {
      won, time: this.t, level: this.level, kills: this.kills, gold, bosses: this.bossesKilled, zone: this.zoneReached, coins: this.coins,
      weapons: Object.entries(this.weapons).map(([id, l]) => ({ id, l, dmg: Math.round(this.dmgBy[id] || 0) })).sort((a, b) => b.dmg - a.dmg),
    };
  }

  // ================================================================ render
  render(ctx, W, H, zoom, time) {
    const p = this.player;
    const sx = this.shake ? rand(-this.shake, this.shake) * .5 : 0, sy = this.shake ? rand(-this.shake, this.shake) * .5 : 0;
    const vw = W / zoom, vh = H / zoom;
    const cx = this.cam.x - vw / 2 + sx, cy = this.cam.y - vh / 2 + sy;
    ctx.save(); ctx.scale(zoom, zoom); ctx.translate(-cx, -cy);
    this.view = { cx, cy, vw, vh };
    drawZoneFloor(ctx, cx, cy, vw, vh, time, this.zone);
    // hazard warnings
    for (const w of this.hz.warn) {
      const k = 1 - w.t / w.max, col = w.kind === 'geyser' ? '251,146,60' : '167,139,250';
      ctx.fillStyle = `rgba(${col},${.08 + k * .22})`; ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(${col},${.5 + .5 * Math.sin(time * 20)})`; ctx.lineWidth = 2; ctx.setLineDash([6, 6]); ctx.beginPath(); ctx.arc(w.x, w.y, w.r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
      ctx.beginPath(); ctx.arc(w.x, w.y, w.r * k, 0, TAU); ctx.stroke();
      if (w.kind === 'meteor') { ctx.fillStyle = '#c4b5fd'; const mx = w.x + 260 * (1 - k), my = w.y - 420 * (1 - k); ctx.fillRect(mx - 6, my - 6, 12, 12); ctx.fillStyle = 'rgba(196,181,253,.4)'; ctx.fillRect(mx, my - 24, 8, 18); }
    }
    // ambient zone particles
    for (const a of this.ambient) { ctx.globalAlpha = Math.max(0, Math.min(1, a.life / a.max * 2)) * (a.tw ? .4 + .6 * Math.abs(Math.sin(time * 4 + a.x)) : 1); ctx.fillStyle = a.c; ctx.fillRect(a.x, a.y, a.s, a.s); }
    ctx.globalAlpha = 1;
    const inView = (x, y, m = 60) => x > cx - m && x < cx + vw + m && y > cy - m && y < cy + vh + m;

    // firewall aura
    if (this.weapons.firewall) {
      const r = WEAPONS.firewall.stats(this.weapons.firewall).radius;
      const g = ctx.createRadialGradient(p.x, p.y, r * .2, p.x, p.y, r);
      g.addColorStop(0, 'rgba(251,146,60,0)'); g.addColorStop(.75, 'rgba(251,146,60,.10)'); g.addColorStop(1, 'rgba(251,146,60,.35)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.fill();
      ctx.strokeStyle = `rgba(253,186,116,${.35 + Math.sin(time * 6) * .15})`; ctx.lineWidth = 2; ctx.setLineDash([6, 8]); ctx.lineDashOffset = -time * 30;
      ctx.beginPath(); ctx.arc(p.x, p.y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    }
    // gems & items & mines
    for (const g of this.gems) if (inView(g.x, g.y)) { const img = S.gem[g.v >= 20 ? 3 : g.v >= 6 ? 2 : g.v >= 3 ? 1 : 0]; ctx.drawImage(img, g.x - img.width / 2, g.y - img.height / 2 + Math.sin(time * 5 + g.x) * 1.5); }
    for (const it of this.items) { const img = S[it.k]; const b = Math.sin(it.t * 4) * 3; ctx.drawImage(img, it.x - img.width / 2, it.y - img.height / 2 + b); if (it.k === 'chest') { ctx.strokeStyle = `rgba(251,191,36,${.4 + Math.sin(it.t * 6) * .3})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(it.x, it.y, 26 + Math.sin(it.t * 4) * 3, 0, TAU); ctx.stroke(); } }
    for (const m of this.mines) { const img = S.mine; ctx.globalAlpha = m.arm > 0 ? .5 : (Math.floor(m.t * 4) % 2 ? 1 : .7); ctx.drawImage(img, m.x - img.width / 2, m.y - img.height / 2); ctx.globalAlpha = 1; }

    // enemies
    for (const e of this.enemies) {
      if (!inView(e.x, e.y, 80)) continue;
      const set = S[ENEMIES[e.type].sprite], fr = Math.floor(e.anim) % 2;
      let img = e.ft > 0 ? set.f : (e.face < 0 ? set.l : set.r)[fr];
      const sc = e.elite ? 1.35 : 1;
      const w = img.width * sc, h = img.height * sc;
      ctx.fillStyle = 'rgba(0,0,0,.35)'; ctx.beginPath(); ctx.ellipse(e.x, e.y + e.r * .8, e.r * .9, e.r * .3, 0, 0, TAU); ctx.fill();
      if (e.elite) { ctx.strokeStyle = `rgba(251,191,36,${.5 + Math.sin(time * 8) * .3})`; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 6, 0, TAU); ctx.stroke(); }
      if (e.type === 'dasher' && e.mode === 1) { ctx.strokeStyle = 'rgba(34,211,238,.5)'; ctx.setLineDash([4, 6]); ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(e.x + e.dx * 220, e.y + e.dy * 220); ctx.stroke(); ctx.setLineDash([]); }
      if (e.boss && e.mode === 2 && !e.charging) { ctx.strokeStyle = 'rgba(232,121,249,.6)'; ctx.lineWidth = 3; ctx.setLineDash([8, 8]); ctx.beginPath(); ctx.moveTo(e.x, e.y); ctx.lineTo(p.x, p.y); ctx.stroke(); ctx.setLineDash([]); }
      ctx.drawImage(img, e.x - w / 2, e.y - h / 2, w, h);
      if (!e.boss && e.hp < e.maxHp && (e.elite || e.type === 'tank')) { ctx.fillStyle = '#1e293b'; ctx.fillRect(e.x - 16, e.y - e.r - 12, 32, 4); ctx.fillStyle = e.elite ? '#fbbf24' : '#fb7185'; ctx.fillRect(e.x - 16, e.y - e.r - 12, 32 * Math.max(0, e.hp / e.maxHp), 4); }
    }
    // cosmetic trail
    for (const q of this.trail) {
      ctx.globalAlpha = Math.max(0, q.life / q.max); ctx.fillStyle = q.c;
      if (q.shape === 'heart') { ctx.fillRect(q.x - 3, q.y - 2, 2, 2); ctx.fillRect(q.x + 1, q.y - 2, 2, 2); ctx.fillRect(q.x - 3, q.y, 6, 2); ctx.fillRect(q.x - 1, q.y + 2, 2, 2); }
      else if (q.shape === 'bubble') { ctx.strokeStyle = q.c; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(q.x, q.y, q.s, 0, TAU); ctx.stroke(); }
      else ctx.fillRect(q.x - q.s / 2, q.y - q.s / 2, q.s, q.s);
    }
    ctx.globalAlpha = 1;
    // player
    {
      const set = S.cat, fr = p.moving ? Math.floor(p.anim) % 2 : 0;
      const img = p.inv > 0 && Math.floor(time * 20) % 2 ? set.f : (p.face < 0 ? set.l : set.r)[fr];
      ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.beginPath(); ctx.ellipse(p.x, p.y + 14, 16, 5, 0, 0, TAU); ctx.fill();
      const bob = p.moving ? Math.abs(Math.sin(p.anim * .5)) * -2 : Math.sin(time * 3) * 1;
      ctx.drawImage(img, p.x - img.width / 2, p.y - img.height / 2 + bob - (img.height > 60 ? 7.5 : 0));
      if (S.pet) { const pi = (this.pet.face < 0 ? S.pet.l : S.pet.r); ctx.drawImage(pi, this.pet.x - pi.width / 2, this.pet.y - pi.height / 2 + Math.sin(time * 4) * 3); }
      // hp bar under cat
      const hw = 34; ctx.fillStyle = '#0f172a'; ctx.fillRect(p.x - hw / 2 - 1, p.y + 20, hw + 2, 6);
      ctx.fillStyle = p.hp / p.maxHp > .3 ? '#4ade80' : '#fb7185'; ctx.fillRect(p.x - hw / 2, p.y + 21, hw * Math.max(0, p.hp / p.maxHp), 4);
    }
    // yarn
    const yw = this.wstate.yarn;
    if (this.weapons.yarn && yw && yw.pos) for (const [x, y] of yw.pos) ctx.drawImage(S.yarn, x - S.yarn.width / 2, y - S.yarn.height / 2);
    // shots
    ctx.globalCompositeOperation = 'lighter';
    for (const s of this.shots) {
      if (!inView(s.x, s.y)) continue;
      const a = Math.atan2(s.vy, s.vx);
      ctx.save(); ctx.translate(s.x, s.y); ctx.rotate(a);
      ctx.fillStyle = s.c; ctx.globalAlpha = .35; ctx.fillRect(-14, -4, 22, 8); ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff'; ctx.fillRect(-10, -1.5, 16, 3); ctx.restore();
    }
    for (const s of this.eshots) {
      if (!inView(s.x, s.y)) continue;
      ctx.fillStyle = s.c; ctx.globalAlpha = .4; ctx.beginPath(); ctx.arc(s.x, s.y, s.r + 4, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(s.x, s.y, s.r * .55, 0, TAU); ctx.fill();
    }
    // fx
    for (const f of this.fx) {
      if (f.k === 'zap') {
        ctx.strokeStyle = '#93c5fd'; ctx.lineWidth = 3; ctx.globalAlpha = Math.min(1, f.t * 8);
        ctx.beginPath(); f.pts.forEach(([x, y], i) => { const jx = i && i < f.pts.length ? rand(-6, 6) : 0; i ? ctx.lineTo(x + jx, y + jx) : ctx.moveTo(x, y); }); ctx.stroke();
        ctx.strokeStyle = '#fff'; ctx.lineWidth = 1; ctx.stroke(); ctx.globalAlpha = 1;
      } else if (f.k === 'slash') {
        const k = f.t / .16;
        ctx.strokeStyle = `rgba(255,255,255,${k})`; ctx.lineWidth = 10 * k + 2;
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1.1 - k * .3), f.a - f.arc / 2, f.a + f.arc / 2); ctx.stroke();
        ctx.strokeStyle = `rgba(103,232,249,${k * .6})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(f.x, f.y, f.r * (1.1 - k * .3) - 10, f.a - f.arc / 2, f.a + f.arc / 2); ctx.stroke();
      } else if (f.k === 'ring') {
        ctx.strokeStyle = f.c; ctx.globalAlpha = Math.max(0, f.t * 3); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
      }
    }
    for (const q of this.parts) { ctx.globalAlpha = Math.max(0, q.life / q.max); ctx.fillStyle = q.c; ctx.fillRect(q.x - q.sz / 2, q.y - q.sz / 2, q.sz, q.sz); }
    ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    // damage numbers
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (const q of this.texts) {
      ctx.globalAlpha = Math.min(1, q.t * 3); ctx.font = `${q.size}px "Press Start 2P", monospace`;
      ctx.fillStyle = '#000'; ctx.fillText(q.s, q.x + 1, q.y + 1); ctx.fillStyle = q.c; ctx.fillText(q.s, q.x, q.y);
    }
    ctx.globalAlpha = 1;
    // off-screen boss / chest arrows
    const arrow = (x, y, c) => {
      if (inView(x, y, -20)) return;
      const ax = clamp(x, cx + 24, cx + vw - 24), ay = clamp(y, cy + 24, cy + vh - 24), a = Math.atan2(y - p.y, x - p.x);
      ctx.save(); ctx.translate(ax, ay); ctx.rotate(a); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(12, 0); ctx.lineTo(-8, -9); ctx.lineTo(-8, 9); ctx.closePath(); ctx.fill(); ctx.restore();
    };
    if (this.boss) arrow(this.boss.x, this.boss.y, '#e879f9');
    for (const it of this.items) if (it.k === 'chest') arrow(it.x, it.y, '#fbbf24');
    ctx.restore();
    if (this.flash > 0) { ctx.fillStyle = `rgba(255,255,255,${this.flash * .18})`; ctx.fillRect(0, 0, W, H); }
    if (p.hp / p.maxHp < .3) { const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * .3, W / 2, H / 2, Math.max(W, H) * .7); g.addColorStop(0, 'rgba(251,113,133,0)'); g.addColorStop(1, `rgba(251,113,133,${.25 + Math.sin(time * 6) * .1})`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
  }
}

// neon circuit floor with deterministic decorations
export function drawFloor(ctx, cx, cy, vw, vh, time) {
  ctx.fillStyle = '#070912'; ctx.fillRect(cx, cy, vw, vh);
  const s = 64;
  const x0 = Math.floor(cx / s) * s, y0 = Math.floor(cy / s) * s;
  ctx.lineWidth = 1;
  ctx.strokeStyle = 'rgba(99,102,241,.10)';
  ctx.beginPath();
  for (let x = x0; x < cx + vw + s; x += s) { ctx.moveTo(x, cy); ctx.lineTo(x, cy + vh); }
  for (let y = y0; y < cy + vh + s; y += s) { ctx.moveTo(cx, y); ctx.lineTo(cx + vw, y); }
  ctx.stroke();
  for (let x = x0; x < cx + vw + s; x += s) for (let y = y0; y < cy + vh + s; y += s) {
    const h = ((x / s) * 374761393 + (y / s) * 668265263) >>> 0, r = (h ^ (h >>> 13)) * 1274126177 >>> 0;
    const k = r % 23;
    if (k === 0) { ctx.fillStyle = 'rgba(34,211,238,.35)'; ctx.fillRect(x - 2, y - 2, 4, 4); ctx.strokeStyle = 'rgba(34,211,238,.18)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + s * .5, y); ctx.lineTo(x + s * .5, y + s * .5); ctx.stroke(); }
    else if (k === 1) { ctx.fillStyle = `rgba(244,114,182,${.25 + .15 * Math.sin(time * 2 + x)})`; ctx.fillRect(x + 20, y + 20, 3, 3); }
    else if (k === 2) { ctx.strokeStyle = 'rgba(167,139,250,.15)'; ctx.strokeRect(x + 12, y + 12, 18, 12); }
  }
}
