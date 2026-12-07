// DOM menus & overlays (crisp text, accessible buttons).
import { S } from './sprites.js';
import { WEAPONS, PASSIVES, SHOP, SHOP_MAX } from './data.js';
import { Sound } from './audio.js';

const $ = s => document.querySelector(s);
const icon = name => { const c = S.icons[name]; return c ? `<img class="ic" src="${c.toDataURL()}" alt="">` : ''; };
const fmt = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

export function makeUI(hooks) {
  const root = $('#ui');
  let toastQ = [];
  const show = html => { root.innerHTML = html; root.classList.add('on'); bindSfx(); const b = root.querySelector('[autofocus],button'); b && b.focus({ preventScroll: true }); };
  const hide = () => { root.classList.remove('on'); root.innerHTML = ''; };
  const bindSfx = () => root.querySelectorAll('button').forEach(b => b.addEventListener('click', () => Sound.play('ui')));

  const ui = {
    hide,
    title(meta) {
      show(`<div class="panel title">
        <div class="logo"><span class="n">NEON</span><span class="p">PAWS</span></div>
        <p class="tag">A cyber-cat vs. an endless swarm of glitch bugs</p>
        <div class="menu">
          <button id="b-play" autofocus>▶ PLAY</button>
          <button id="b-shop">🛒 UPGRADES <small>${meta.gold}g</small></button>
          <button id="b-how">❔ HOW TO PLAY</button>
          <button id="b-set">⚙ SETTINGS</button>
        </div>
        <p class="best">${meta.best ? `BEST RUN ${fmt(meta.best.time)} · LV ${meta.best.level} · ${meta.best.kills} KILLS` : 'SURVIVE 10 MINUTES TO WIN'}</p>
      </div>`);
      $('#b-play').onclick = hooks.start; $('#b-shop').onclick = () => ui.shop(meta);
      $('#b-how').onclick = () => ui.how(meta); $('#b-set').onclick = () => ui.settings(() => ui.title(meta));
    },
    how(meta) {
      show(`<div class="panel">
        <h2>HOW TO PLAY</h2>
        <ul class="how">
          <li><b>Move</b> with WASD / arrow keys, drag on touch screens, or use a gamepad.</li>
          <li><b>Your weapons fire automatically.</b> Focus on dodging.</li>
          <li><b>Collect XP gems</b> to level up and pick 1 of 3 upgrades. Up to 6 weapons and 6 passives, max level 5.</li>
          <li><b>Elites</b> (gold ring) drop chests with free upgrades.</li>
          <li><b>Bosses</b> arrive at 3:00, 6:00 and 9:00. Survive to <b>10:00</b> to win.</li>
          <li>Pick up 🐟 to heal, 🧲 to vacuum gems and 💣 to wipe the screen.</li>
          <li>Spend the <b>gold</b> you earn on permanent upgrades between runs.</li>
        </ul>
        <p class="keys">Esc / P = pause · M = mute music</p>
        <button id="b-back" autofocus>BACK</button></div>`);
      $('#b-back').onclick = () => ui.title(meta);
    },
    settings(back) {
      show(`<div class="panel">
        <h2>SETTINGS</h2>
        <label class="sl">SFX <input id="s-sfx" type="range" min="0" max="1" step=".05" value="${Sound.sfxVol}"></label>
        <label class="sl">MUSIC <input id="s-mus" type="range" min="0" max="1" step=".05" value="${Sound.musicVol}"></label>
        <label class="ck"><input id="s-shake" type="checkbox" ${hooks.getOpt('shake') ? 'checked' : ''}> Screen shake</label>
        <label class="ck"><input id="s-dmg" type="checkbox" ${hooks.getOpt('dmgNums') ? 'checked' : ''}> Damage numbers</label>
        <button id="b-back" autofocus>BACK</button></div>`);
      $('#s-sfx').oninput = e => { Sound.setSfx(+e.target.value); Sound.play('gem'); };
      $('#s-mus').oninput = e => Sound.setMusic(+e.target.value);
      $('#s-shake').onchange = e => hooks.setOpt('shake', e.target.checked);
      $('#s-dmg').onchange = e => hooks.setOpt('dmgNums', e.target.checked);
      $('#b-back').onclick = back;
    },
    shop(meta) {
      const rows = Object.entries(SHOP).map(([id, s]) => {
        const l = meta.levels[id] || 0, max = s.max || SHOP_MAX, done = l >= max, cost = s.cost(l);
        return `<div class="srow"><div class="si">${icon(s.icon)}</div><div class="st"><b>${s.name}</b><span>${s.desc}</span>
          <div class="pips">${Array.from({ length: max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div>
          <button data-id="${id}" ${done || meta.gold < cost ? 'disabled' : ''}>${done ? 'MAX' : cost + 'g'}</button></div>`;
      }).join('');
      show(`<div class="panel wide"><h2>UPGRADES</h2><p class="gold">${icon('gold')} ${meta.gold} gold</p><div class="shop">${rows}</div>
        <button id="b-back" autofocus>BACK</button></div>`);
      root.querySelectorAll('.srow button').forEach(b => b.onclick = () => { if (hooks.buy(b.dataset.id)) { Sound.play('buy'); ui.shop(meta); } });
      $('#b-back').onclick = () => ui.title(meta);
    },
    pause(game) {
      const list = (o, D) => Object.entries(o).map(([id, l]) => `<div class="chip">${icon(D[id].icon)}<span>${D[id].name}</span><b>${l}</b></div>`).join('') || '<span class="dim">—</span>';
      show(`<div class="panel"><h2>PAUSED</h2>
        <div class="kit"><h3>WEAPONS</h3>${list(game.weapons, WEAPONS)}<h3>PASSIVES</h3>${list(game.passives, PASSIVES)}</div>
        <div class="menu"><button id="b-res" autofocus>▶ RESUME</button><button id="b-set">⚙ SETTINGS</button><button id="b-quit">✖ QUIT RUN</button></div></div>`);
      $('#b-res').onclick = hooks.resume; $('#b-set').onclick = () => ui.settings(() => ui.pause(game)); $('#b-quit').onclick = hooks.quit;
    },
    levelUp(game, opts, onPick) {
      const card = (o, i) => {
        if (o.kind === 'heal') return `<button class="card" data-i="${i}"><div class="ci">${icon('lives')}</div><b>Full Heal</b><span>Restore all HP</span></button>`;
        if (o.kind === 'gold') return `<button class="card" data-i="${i}"><div class="ci">${icon('gold')}</div><b>+25 Gold</b><span>Bank some gold</span></button>`;
        const D = o.kind === 'w' ? WEAPONS[o.id] : PASSIVES[o.id];
        const isNew = o.l === 1;
        const desc = o.kind === 'w' ? D.desc(o.l) : D.desc;
        return `<button class="card ${o.kind === 'w' ? 'wpn' : 'pas'}" data-i="${i}"><div class="ci">${icon(D.icon)}</div>
          ${isNew ? '<em>NEW!</em>' : `<em class="lv">LV ${o.l}</em>`}<b>${D.name}</b><span>${desc}</span><small>${o.kind === 'w' ? 'WEAPON' : 'PASSIVE'} · key ${i + 1}</small></button>`;
      };
      show(`<div class="panel lvl"><h2 class="glow">LEVEL UP!</h2><p class="dim">Level ${game.level} · choose an upgrade</p>
        <div class="cards">${opts.map(card).join('')}</div>
        ${game.rerolls > 0 ? `<button id="b-rr" class="ghost">↻ REROLL (${game.rerolls})</button>` : ''}</div>`);
      root.querySelectorAll('.card').forEach(b => b.onclick = () => { Sound.play('pick'); onPick(opts[+b.dataset.i]); });
      const rr = $('#b-rr'); if (rr) rr.onclick = () => { game.rerolls--; ui.levelUp(game, game.options(3), onPick); };
      ui._cards = opts; ui._onPick = onPick;
    },
    chest(got) {
      const names = got.map(o => o.kind === 'w' ? `${WEAPONS[o.id].name} LV${o.l}` : o.kind === 'p' ? `${PASSIVES[o.id].name} LV${o.l}` : o.kind === 'heal' ? 'Full heal' : '+25 gold');
      names.forEach((n, i) => setTimeout(() => ui.toast('🎁 ' + n, '#fbbf24', 2.2), i * 350));
    },
    toast(text, color = '#e6edf3', secs = 1.8) {
      const el = document.createElement('div'); el.className = 'toast'; el.textContent = text; el.style.color = color; el.style.borderColor = color;
      $('#toasts').appendChild(el); setTimeout(() => el.classList.add('out'), secs * 1000); setTimeout(() => el.remove(), secs * 1000 + 400);
    },
    end(sum, meta, isNewBest) {
      const rows = sum.weapons.map(w => `<tr><td>${icon(WEAPONS[w.id].icon)} ${WEAPONS[w.id].name}</td><td>LV ${w.l}</td><td>${w.dmg.toLocaleString()}</td></tr>`).join('');
      show(`<div class="panel wide end ${sum.won ? 'won' : ''}">
        <h2 class="glow">${sum.won ? 'YOU SURVIVED!' : 'GAME OVER'}</h2>
        ${isNewBest ? '<p class="nb">★ NEW BEST RUN ★</p>' : ''}
        <div class="stats"><div><span>TIME</span><b>${fmt(sum.time)}</b></div><div><span>LEVEL</span><b>${sum.level}</b></div><div><span>KILLS</span><b>${sum.kills}</b></div><div><span>BOSSES</span><b>${sum.bosses}</b></div><div class="g"><span>GOLD</span><b>+${sum.gold}</b></div></div>
        <table class="dmg"><thead><tr><th>WEAPON</th><th>LEVEL</th><th>DAMAGE</th></tr></thead><tbody>${rows}</tbody></table>
        <div class="menu row">${sum.won ? '<button id="b-endless" autofocus>∞ KEEP GOING (ENDLESS)</button>' : ''}<button id="b-again" ${sum.won ? '' : 'autofocus'}>↻ PLAY AGAIN</button><button id="b-shop">🛒 UPGRADES</button><button id="b-menu">MENU</button></div></div>`);
      $('#b-again').onclick = hooks.start; $('#b-shop').onclick = () => ui.shop(meta); $('#b-menu').onclick = () => ui.title(meta);
      const en = $('#b-endless'); if (en) en.onclick = hooks.endless;
    },
    gameOver(sum) { hooks.finish(sum); },
    victory(sum) { hooks.finish(sum); },
  };
  // keyboard 1/2/3 for cards
  addEventListener('keydown', e => {
    if (!root.classList.contains('on') || !ui._cards || !root.querySelector('.cards')) return;
    const i = ['Digit1', 'Digit2', 'Digit3', 'Digit4'].indexOf(e.code);
    if (i >= 0 && ui._cards[i]) { Sound.play('pick'); ui._onPick(ui._cards[i]); }
  });
  return ui;
}
