// Six themed zones. The map changes every 5 player levels; reached zones unlock as starting zones.
export const ZONES = [
  { id: 'grid',   name: 'NEON GRID',     tag: 'The classic arena',               bg: '#070912', line: 'rgba(99,102,241,.10)',  accent: '#22d3ee', hazard: null,      ambient: null },
  { id: 'forest', name: 'CYBER FOREST',  tag: 'Glowing mushrooms heal you',       bg: '#05110c', line: 'rgba(74,222,128,.09)',  accent: '#4ade80', hazard: 'shrooms', ambient: { c: ['#bef264', '#4ade80'], rate: 10, vy: -8, life: 3, size: 2, twinkle: true } },
  { id: 'lava',   name: 'LAVA CORE',     tag: 'Geysers erupt (they hurt bugs too)', bg: '#140606', line: 'rgba(248,113,113,.10)', accent: '#fb923c', hazard: 'geysers', ambient: { c: ['#fb923c', '#fbbf24', '#ef4444'], rate: 18, vy: -40, life: 2, size: 3 } },
  { id: 'ice',    name: 'FROZEN SERVER', tag: 'Slippery ice, bugs move slower',   bg: '#06101c', line: 'rgba(125,211,252,.12)', accent: '#7dd3fc', hazard: 'ice',     ambient: { c: ['#f8fafc', '#bae6fd'], rate: 22, vy: 30, vx: -12, life: 5, size: 3 } },
  { id: 'beach',  name: 'VAPOR BEACH',   tag: 'Gold coins wash ashore',           bg: '#140a1f', line: 'rgba(244,114,182,.12)', accent: '#f472b6', hazard: 'coins',   ambient: { c: ['#f9a8d4', '#fde68a'], rate: 8, vy: -10, life: 4, size: 2, twinkle: true } },
  { id: 'void',   name: 'THE VOID',      tag: 'Meteors rain from the dark',       bg: '#020205', line: 'rgba(167,139,250,.08)', accent: '#a78bfa', hazard: 'meteors', ambient: { c: ['#ffffff', '#c4b5fd'], rate: 14, vy: 0, life: 2.5, size: 2, twinkle: true } },
];
export const zoneAt = (startZone, level) => (startZone + Math.floor((level - 1) / 5)) % ZONES.length;
export const loopOf = (startZone, level) => Math.floor((startZone + Math.floor((level - 1) / 5)) / ZONES.length);

const hash = (x, y) => { let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return (h ^ (h >>> 16)) >>> 0; };
const px = (ctx, c, x, y, s = 3) => { ctx.fillStyle = c; ctx.fillRect(x, y, s, s); };

// small pixel props per zone, drawn from a deterministic hash of the world cell
function prop(ctx, z, x, y, k, time) {
  switch (z.id) {
    case 'grid':
      if (k === 0) { ctx.fillStyle = 'rgba(34,211,238,.35)'; ctx.fillRect(x - 2, y - 2, 4, 4); ctx.strokeStyle = 'rgba(34,211,238,.18)'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 32, y); ctx.lineTo(x + 32, y + 32); ctx.stroke(); }
      else if (k === 1) { ctx.fillStyle = `rgba(244,114,182,${.25 + .15 * Math.sin(time * 2 + x)})`; ctx.fillRect(x + 20, y + 20, 3, 3); }
      else if (k === 2) { ctx.strokeStyle = 'rgba(167,139,250,.15)'; ctx.strokeRect(x + 12, y + 12, 18, 12); }
      break;
    case 'forest':
      if (k < 2) { // pixel tree
        ctx.fillStyle = '#3f2a1d'; ctx.fillRect(x + 28, y + 30, 6, 16);
        ctx.fillStyle = k ? '#14532d' : '#166534'; ctx.fillRect(x + 16, y + 8, 30, 12); ctx.fillRect(x + 20, y, 22, 10); ctx.fillRect(x + 12, y + 18, 38, 12);
        ctx.fillStyle = 'rgba(74,222,128,.35)'; ctx.fillRect(x + 22, y + 4, 4, 4);
      } else if (k === 2) { const g = .5 + .5 * Math.sin(time * 3 + x); px(ctx, `rgba(190,242,100,${.3 + g * .5})`, x + 10, y + 40, 4); px(ctx, '#e5e7eb', x + 11, y + 44, 2); }
      else if (k === 3) { ctx.fillStyle = 'rgba(34,197,94,.18)'; ctx.fillRect(x + 4, y + 50, 14, 3); ctx.fillRect(x + 8, y + 47, 3, 3); }
      break;
    case 'lava':
      if (k < 2) { // glowing crack
        const g = .45 + .25 * Math.sin(time * 2 + x * .1);
        ctx.strokeStyle = `rgba(251,146,60,${g})`; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(x, y + 20); ctx.lineTo(x + 18, y + 26); ctx.lineTo(x + 30, y + 18); ctx.lineTo(x + 54, y + 30); ctx.stroke(); ctx.lineWidth = 1;
      } else if (k === 2) { ctx.fillStyle = '#291010'; ctx.fillRect(x + 20, y + 20, 20, 12); ctx.fillStyle = '#3b1515'; ctx.fillRect(x + 24, y + 16, 12, 6); }
      break;
    case 'ice':
      if (k < 2) { // ice crystal
        ctx.fillStyle = 'rgba(125,211,252,.45)'; ctx.fillRect(x + 24, y + 14, 8, 22); ctx.fillRect(x + 34, y + 22, 6, 14); ctx.fillRect(x + 18, y + 24, 5, 12);
        ctx.fillStyle = 'rgba(224,242,254,.85)'; ctx.fillRect(x + 25, y + 15, 2, 10); ctx.fillRect(x + 35, y + 23, 2, 6);
        ctx.fillStyle = 'rgba(56,189,248,.25)'; ctx.fillRect(x + 14, y + 36, 30, 3);
      } else if (k === 2) { ctx.fillStyle = 'rgba(125,211,252,.10)'; ctx.fillRect(x + 4, y + 4, 40, 24); }
      else if (k === 3) { ctx.fillStyle = 'rgba(14,165,233,.5)'; ctx.fillRect(x + 10, y + 40, 22, 4); ctx.fillStyle = 'rgba(56,189,248,.8)'; ctx.fillRect(x + 12, y + 41, 4, 2); }
      break;
    case 'beach':
      if (k === 0) { // palm
        ctx.fillStyle = '#4c1d3d'; ctx.fillRect(x + 30, y + 14, 5, 36);
        ctx.fillStyle = '#831843'; ctx.fillRect(x + 14, y + 10, 38, 5); ctx.fillRect(x + 22, y + 4, 22, 5); ctx.fillRect(x + 10, y + 15, 8, 5); ctx.fillRect(x + 46, y + 15, 8, 5);
      } else if (k === 1) { ctx.fillStyle = 'rgba(253,230,138,.12)'; ctx.fillRect(x, y + 30, 64, 6); }
      else if (k === 2) { px(ctx, '#f9a8d4', x + 20, y + 20, 3); px(ctx, '#fde68a', x + 23, y + 23, 3); }
      break;
    case 'void':
      if (k < 3) { const g = .3 + .7 * Math.abs(Math.sin(time * 1.5 + x * .7 + y)); px(ctx, `rgba(255,255,255,${g})`, x + (k * 17) % 50, y + (k * 29) % 50, k ? 2 : 3); }
      else if (k === 3) { const gr = ctx.createRadialGradient(x + 32, y + 32, 2, x + 32, y + 32, 40); gr.addColorStop(0, 'rgba(167,139,250,.18)'); gr.addColorStop(1, 'rgba(167,139,250,0)'); ctx.fillStyle = gr; ctx.fillRect(x - 8, y - 8, 80, 80); }
      break;
  }
}

export function drawZoneFloor(ctx, cx, cy, vw, vh, time, zi) {
  const z = ZONES[zi] || ZONES[0];
  ctx.fillStyle = z.bg; ctx.fillRect(cx, cy, vw, vh);
  const s = 64, x0 = Math.floor(cx / s) * s, y0 = Math.floor(cy / s) * s;
  ctx.lineWidth = 1; ctx.strokeStyle = z.line; ctx.beginPath();
  for (let x = x0; x < cx + vw + s; x += s) { ctx.moveTo(x, cy); ctx.lineTo(x, cy + vh); }
  for (let y = y0; y < cy + vh + s; y += s) { ctx.moveTo(cx, y); ctx.lineTo(cx + vw, y); }
  ctx.stroke();
  const dens = { grid: 23, void: 10, forest: 16, lava: 24, ice: 26, beach: 20 }[z.id] || 20;
  for (let x = x0 - s; x < cx + vw + s; x += s) for (let y = y0 - s; y < cy + vh + s; y += s) {
    const k = hash(x / s, y / s) % dens;
    if (k < 4) prop(ctx, z, x, y, k, time);
  }
}
