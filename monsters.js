// monsters.js — 拼字闖關（spell.html）、乘法道館（math.html）、成語森林（idiom.html）共用的怪獸世界：
// 圖鑑、夥伴、經驗值／進化、蛋、連續天數都存在同一組 localStorage key，兩邊玩都會累積。
// 頁面需要有：#event 進化／孵化視窗、#dexGrid 圖鑑、首頁夥伴卡（#hPartner…）與蛋卡（#hEgg…），見 renderWorld()。

// same 10 monsters as the printed multiplication sheets
const MONSTERS = [
  { name: '火團團', kind: 'flame', color: '#FF8A4C' }, { name: '水泡泡', kind: 'drop', color: '#5BB8F5' },
  { name: '芽芽獸', kind: 'leaf', color: '#7ACB6A' }, { name: '星光獸', kind: 'star', color: '#FFD84D' },
  { name: '雲朵朵', kind: 'cloud', color: '#E8EEF8' }, { name: '石頭頭', kind: 'rock', color: '#B5A897' },
  { name: '冰晶晶', kind: 'ice', color: '#A9E4F2' }, { name: '幽幽', kind: 'ghost', color: '#B79CF0' },
  { name: '糖糖獸', kind: 'candy', color: '#FF9EC7' }, { name: '閃閃龍', kind: 'dragon', color: '#4CC9B0' },
];

const $ = (id) => document.getElementById(id);
const load = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
const save = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const pick = (a) => a[Math.floor(Math.random() * a.length)];
const shuffle = (a) => { a = [...a]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

const dex = load('kev-dex', {});                    // monster index → times caught
const pets = load('kev-pets', {});                  // monster index → total EXP
let egg = load('kev-egg', null);                    // { mi, days: ['YYYY-MM-DD', …] }
const caughtList = () => MONSTERS.map((_, i) => i).filter(i => dex[i]);
let partner = load('kev-partner', null);
if (partner === null || !dex[partner]) partner = caughtList()[0] ?? null;

// ── 等級／進化 ──
const MAXLV = 10, EGG_DAYS = 3;
const need = (L) => 40 * L;                         // EXP from Lv.L to Lv.L+1
function lvOf(xp) { let L = 1; while (L < MAXLV && xp >= need(L)) { xp -= need(L); L++; } return { lv: L, into: xp, next: L < MAXLV ? need(L) : 0 }; }
const stageOf = (lv) => lv >= 10 ? 3 : lv >= 5 ? 2 : 1;
const PREFIX = ['', '', '超級', '傳說'];
const stageOfMi = (mi) => stageOf(lvOf(pets[mi] || 0).lv);
const pname = (mi) => PREFIX[stageOfMi(mi)] + MONSTERS[mi].name;
const mon = (mi, size, face, opts) => monsterSvg(MONSTERS[mi], size, face, stageOfMi(mi), opts);
function addXp(mi, amt) {
  const b = lvOf(pets[mi] || 0).lv;
  pets[mi] = (pets[mi] || 0) + amt;
  save('kev-pets', pets);
  const a = lvOf(pets[mi]).lv;
  return { b, a, evolve: stageOf(a) > stageOf(b) };
}
const evolveEvent = (mi, b, a) => ({
  title: '✨ 咦？夥伴發光了…',
  before: monsterSvg(MONSTERS[mi], 190, 'happy', stageOf(b)),
  after: monsterSvg(MONSTERS[mi], 190, 'happy', stageOf(a)),
  text: `${PREFIX[stageOf(b)]}${MONSTERS[mi].name} 進化成 ${PREFIX[stageOf(a)]}${MONSTERS[mi].name} 了！`,
});
function ensureEgg() {
  if (egg) return;
  const un = MONSTERS.map((_, i) => i).filter(i => !dex[i]);
  egg = { mi: un.length ? pick(un) : Math.floor(Math.random() * MONSTERS.length), days: [] };
  save('kev-egg', egg);
}

// ── 畫怪獸 ──
function starPath(cx, cy, R, r) {
  let d = '';
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr = i % 2 ? r : R; d += `${i ? 'L' : 'M'}${(cx + rr * Math.cos(a)).toFixed(1)} ${(cy + rr * Math.sin(a)).toFixed(1)} `; }
  return d + 'Z';
}
function eggSvg(mi, size, crack = 0) {
  const c = MONSTERS[mi].color, ink = '#333';
  const spots = [[38, 38, 7], [62, 60, 9], [40, 74, 5], [64, 32, 5], [29, 58, 4]]
    .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}" stroke="${ink}" stroke-width="1.3"/>`).join('');
  const line = (d) => `<path d="${d}" fill="none" stroke="${ink}" stroke-width="2.4" stroke-linejoin="round" stroke-linecap="round"/>`;
  const cracks = (crack >= 1 ? line('M20 52 L30 58 L38 50 L46 58') : '') + (crack >= 2 ? line('M80 44 L72 51 L66 44 L58 53') : '');
  return `<svg viewBox="0 0 100 100" width="${size}" height="${size}"><ellipse cx="50" cy="96" rx="24" ry="3.5" fill="#000" opacity=".1"/>
    <path d="M50 8 C74 8 82 44 82 62 A32 32 0 0 1 18 62 C18 44 26 8 50 8 Z" fill="#FFFDF2" stroke="${ink}" stroke-width="3"/>${spots}${cracks}</svg>`;
}

function shade(hex, f) {   // f > 0 混白變亮，f < 0 混黑變深
  const n = parseInt(hex.slice(1), 16), t = f < 0 ? 0 : 255, p = Math.abs(f);
  return '#' + [n >> 16, (n >> 8) & 255, n & 255].map(v => Math.round(v + (t - v) * p).toString(16).padStart(2, '0')).join('');
}
function vivid(hex, ds, dl) {   // 調整飽和度／亮度（HSL）
  const n = parseInt(hex.slice(1), 16), r = (n >> 16) / 255, g = ((n >> 8) & 255) / 255, b = (n & 255) / 255;
  const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0, l = (mx + mn) / 2, sat = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  if (d) h = mx === r ? ((g - b) / d + 6) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
  sat = Math.min(1, sat + ds); l = Math.max(0, Math.min(1, l + dl));
  const C = (1 - Math.abs(2 * l - 1)) * sat, X = C * (1 - Math.abs(h % 2 - 1)), m0 = l - C / 2;
  const [r1, g1, b1] = h < 1 ? [C, X, 0] : h < 2 ? [X, C, 0] : h < 3 ? [0, C, X] : h < 4 ? [0, X, C] : h < 5 ? [X, 0, C] : [C, 0, X];
  return '#' + [r1, g1, b1].map(v => Math.round((v + m0) * 255).toString(16).padStart(2, '0')).join('');
}
const mir = (s) => `<g transform="translate(100 0) scale(-1 1)">${s}</g>`;

// stage 1 = 原型
// stage 2 = 超級：變大、顏色變深、帥氣眉毛、張嘴笑、各自的進化特徵
// stage 3 = 傳說：再變大、漸層色、星星眼、翅膀、光環、特徵更華麗
// opts.wild：野生怪獸（顏色暗、生氣眉毛、撇嘴）；opts.grow === false：不隨進化放大（戰鬥畫面空間小）
function monsterSvg(m, size, face = 'happy', stage = 1, opts = {}) {
  const ink = '#333', s2 = stage >= 2, s3 = stage >= 3, wild = !!opts.wild;
  let c = wild ? shade(m.color, -0.3) : stage === 2 ? vivid(m.color, 0.3, -0.04) : m.color, defs = '';
  if (s3) {
    const id = `lg-${m.kind}`;
    defs = `<defs><linearGradient id="${id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${shade(vivid(m.color, 0.3, 0), 0.4)}"/><stop offset="1" stop-color="${vivid(m.color, 0.35, -0.1)}"/></linearGradient></defs>`;
    c = `url(#${id})`;
  }
  const mouth = face === 'ouch' ? `<ellipse cx="50" cy="73" rx="5" ry="4" fill="${ink}"/>`
    : wild ? `<path d="M42 74 Q50 68 58 74" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>`
    : s2 ? `<path d="M41 68 Q50 82 59 68 Z" fill="${ink}" stroke="${ink}" stroke-width="1.5" stroke-linejoin="round"/><path d="M45 75 Q50 72 55 75 Q50 80 45 75 Z" fill="#FF7A9A"/>`
    : `<path d="M43 70 Q50 77 57 70" fill="none" stroke="${ink}" stroke-width="2.5" stroke-linecap="round"/>`;
  const shine = s3 ? `<path d="${starPath(40.5, 55.5, 3.4, 1.4)}" fill="#fff"/><path d="${starPath(64.5, 55.5, 3.4, 1.4)}" fill="#fff"/>`
    : `<circle cx="40.5" cy="56" r="1.5" fill="#fff"/><circle cx="64.5" cy="56" r="1.5" fill="#fff"/>`;
  const eyes = face === 'ouch'
    ? `<path d="M32 52 L44 60 M32 60 L44 52 M56 52 L68 60 M56 60 L68 52" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>`
    : `<ellipse cx="38" cy="56" rx="7" ry="8" fill="#fff" stroke="${ink}" stroke-width="2"/><ellipse cx="62" cy="56" rx="7" ry="8" fill="#fff" stroke="${ink}" stroke-width="2"/>
       <circle cx="39" cy="58" r="4" fill="${ink}"/><circle cx="63" cy="58" r="4" fill="${ink}"/>${shine}`;
  const brows = face === 'ouch' ? '' : wild ? `<path d="M29 43 L45 50 M71 43 L55 50" stroke="${ink}" stroke-width="3.5" stroke-linecap="round"/>`
    : s2 ? `<path d="M30 44 L45 47 M70 44 L55 47" stroke="${ink}" stroke-width="3" stroke-linecap="round"/>` : '';
  const blush = `<ellipse cx="29" cy="68" rx="5" ry="3" fill="#FF7A9A" opacity=".6"/><ellipse cx="71" cy="68" rx="5" ry="3" fill="#FF7A9A" opacity=".6"/>`;
  const feet = `<ellipse cx="36" cy="92" rx="9" ry="5" fill="${c}" stroke="${ink}" stroke-width="2.5"/><ellipse cx="64" cy="92" rx="9" ry="5" fill="${c}" stroke="${ink}" stroke-width="2.5"/>`;
  const round = `<ellipse cx="50" cy="64" rx="33" ry="28" fill="${c}" stroke="${ink}" stroke-width="3"/>`;
  const wing = `<path d="M22 58 C10 40 -4 42 -5 51 C1 52 2 57 -2 61 C4 62 5 67 1 71 C8 72 15 73 22 68 Z" fill="#fff" stroke="${ink}" stroke-width="2" stroke-linejoin="round"/>`;
  const wings = s3 && m.kind !== 'dragon' ? wing + mir(wing) : '';
  const aura = s3 ? `<circle cx="50" cy="56" r="62" fill="${shade(m.color, 0.2)}" opacity=".35"/><circle cx="50" cy="56" r="50" fill="#FFF7C2" opacity=".6"/>`
    + [[-6, 0, 6], [106, 14, 5], [104, 96, 6], [-4, 92, 5]].map(([x, y, r]) => `<path d="${starPath(x, y, r, r * 0.42)}" fill="#FFD43B" stroke="${ink}" stroke-width="1.2"/>`).join('') : '';
  const k = [1, 1, 1.08, 1.15][stage];
  const vb = ['', '0 0 100 100', '-10 -14 120 120', '-14 -22 128 128'][stage];
  const px = Math.round(size * (opts.grow === false ? 1 : [1, 1, 1.2, 1.36][stage]));
  const S = (body, top = '', back = '', noFeet) => `<svg viewBox="${vb}" width="${px}" height="${px}">${defs}${aura}<g transform="translate(50 60) scale(${k}) translate(-50 -60)">${wings}${back}${noFeet ? '' : feet}${body}${top}${eyes}${brows}${blush}${mouth}</g></svg>`;

  // small parts
  const st = (x, y, R, fill = '#FFB800') => `<path d="${starPath(x, y, R, R * 0.44)}" fill="${fill}" stroke="${ink}" stroke-width="2"/>`;
  const line = (d, w = 2.5, col = ink) => `<path d="${d}" fill="none" stroke="${col}" stroke-width="${w}" stroke-linecap="round"/>`;
  const shape = (d, fill, w = 2.2) => `<path d="${d}" fill="${fill}" stroke="${ink}" stroke-width="${w}" stroke-linejoin="round"/>`;
  const drop = (x, y, r) => shape(`M${x} ${y - 1.7 * r} C${x + r} ${y - 0.3 * r} ${x + r} ${y + r} ${x} ${y + r} C${x - r} ${y + r} ${x - r} ${y - 0.3 * r} ${x} ${y - 1.7 * r} Z`, '#8FD3FF', 1.6);
  const flame = (x, y, h, w, fill) => shape(`M${x - w} ${y} C${x - w - 1} ${y - h * 0.5} ${x - 2} ${y - h * 0.7} ${x} ${y - h} C${x + 2} ${y - h * 0.7} ${x + w + 1} ${y - h * 0.5} ${x + w} ${y} Z`, fill, 1.8);
  const flake = (x, y) => line(`M${x - 6} ${y} L${x + 6} ${y} M${x - 3} ${y - 5.2} L${x + 3} ${y + 5.2} M${x - 3} ${y + 5.2} L${x + 3} ${y - 5.2}`, 2, '#5BB8F5');
  const lolli = (x, y, fx, fy) => line(`M${fx} ${fy} L${x} ${y}`, 3) + `<circle cx="${x}" cy="${y}" r="9" fill="#fff" stroke="${ink}" stroke-width="2.5"/>` + line(`M${x} ${y} m-5 0 a5 5 0 1 1 5 5 a3 3 0 1 1 -3 -3`, 2.2, '#FF4F8B');

  switch (m.kind) {
    case 'flame': {   // 火焰越燒越大，傳說型態兩邊肩膀也冒火
      const big = shape('M50 40 C34 34 34 18 44 2 C44 12 50 14 53 0 C63 12 70 24 64 36 C70 34 72 40 64 44 Z', '#FFB020', 2.5) + `<path d="M50 38 C43 34 43 25 49 16 C51 24 58 27 56 36 Z" fill="#FFE66B"/>`;
      const side = shape('M24 50 C14 44 16 32 21 24 C23 32 30 34 29 44 Z', '#FFB020', 2);
      return S(round, s3 ? side + mir(side) + big : s2 ? big : shape('M50 38 C38 30 44 18 50 8 C52 18 62 20 58 30 C64 26 66 34 60 40 Z', '#FFC93C', 2.5));
    }
    case 'drop': {   // 身邊開始飄小水珠，傳說型態頭上捲起浪花
      const drops = s3 ? drop(6, 40, 4) + drop(94, 34, 4) + drop(92, 80, 3.5) + drop(4, 74, 3.5) + drop(22, 14, 3) : s2 ? drop(8, 40, 4) + drop(92, 34, 4) + drop(90, 80, 3.5) : '';
      const curl = s3 ? line('M50 14 C44 4 52 -4 60 0 C66 4 62 12 56 10', 4, '#2E86DE') : '';
      return S(`<path d="M50 14 C62 34 84 46 84 66 A34 28 0 0 1 16 66 C16 46 38 34 50 14 Z" fill="${c}" stroke="${ink}" stroke-width="3"/><ellipse cx="34" cy="44" rx="4" ry="7" fill="#fff" opacity=".7"/>`, curl + drops);
    }
    case 'leaf': {   // 葉子變大、冒出花苞，傳說型態開出一朵花
      if (!s2) return S(round, line('M50 37 L50 26') + shape('M50 27 C40 14 28 20 30 28 C38 32 46 30 50 27 Z', '#4FA83D', 2) + shape('M50 27 C60 12 74 18 70 27 C62 32 54 30 50 27 Z', '#4FA83D', 2));
      const leaf = shape('M50 28 C38 8 16 14 20 28 C30 36 44 33 50 28 Z', '#4FA83D', 2);
      const top = s3
        ? line('M50 38 L50 20') + leaf + mir(leaf) + [0, 72, 144, 216, 288].map(a => `<ellipse cx="50" cy="3" rx="5.5" ry="8" transform="rotate(${a} 50 12)" fill="#FF8FB8" stroke="${ink}" stroke-width="1.8"/>`).join('') + `<circle cx="50" cy="12" r="5" fill="#FFD43B" stroke="${ink}" stroke-width="1.8"/>`
        : line('M50 38 L50 26') + leaf + mir(leaf) + `<circle cx="50" cy="22" r="5.5" fill="#FF9EC7" stroke="${ink}" stroke-width="2"/>`;
      return S(round, top);
    }
    case 'star': {   // 觸角星星 2 → 3 → 5 顆
      const ants = s3 ? [[32, 42, 14, 24], [40, 37, 30, 6], [50, 36, 50, -2], [60, 37, 70, 6], [68, 42, 86, 24]]
        : s2 ? [[36, 38, 24, 14], [50, 35, 50, 6], [64, 38, 76, 14]] : [[36, 38, 28, 18], [64, 38, 72, 18]];
      const r = s3 ? 8 : s2 ? 10 : 8;
      return S(round, ants.map(([a, b, x, y]) => line(`M${a} ${b} L${x} ${y}`)).join('') + ants.map(([, , x, y]) => st(x, y - 2, r)).join(''));
    }
    case 'cloud': {   // 冒出閃電，傳說型態背後出現彩虹
      const bolt = shape('M92 12 L84 28 L91 28 L85 42 L99 22 L92 22 L97 12 Z', '#FFD43B', 2);
      const rainbow = s3 ? ['#FF6B6B', '#FFD43B', '#7ACB6A', '#5BB8F5'].map((col, i) => `<path d="M${4 + i * 6} 70 A${46 - i * 6} ${46 - i * 6} 0 0 1 ${96 - i * 6} 70" fill="none" stroke="${col}" stroke-width="6"/>`).join('') : '';
      return S(`<path d="M22 84 C8 84 8 62 22 62 C20 44 40 36 50 46 C58 32 82 38 78 58 C94 60 92 84 78 84 Z" fill="${c}" stroke="${ink}" stroke-width="3"/>`,
        s3 ? bolt + mir(bolt) : s2 ? bolt : '', rainbow, true);
    }
    case 'rock': {   // 頭上長出水晶，傳說型態額頭多一顆寶石
      const crystals = s3
        ? shape('M30 42 L24 24 L30 12 L37 24 L38 40 Z', '#B48CFF') + shape('M44 34 L44 10 L50 0 L56 10 L56 34 Z', '#FF9EC7') + shape('M62 40 L63 24 L70 12 L76 24 L70 42 Z', '#8FD3FF') + shape('M50 38 L46 42.5 L50 47 L54 42.5 Z', '#FFD43B', 1.6)
        : s2 ? shape('M36 38 L33 22 L39 12 L45 22 L44 36 Z', '#B48CFF') + shape('M57 35 L57 20 L63 12 L68 22 L65 37 Z', '#8FD3FF') : '';
      return S(`<path d="M20 86 L14 62 L26 40 L50 32 L74 40 L86 62 L80 86 Z" fill="${c}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>` + line('M72 46 L66 52 L70 58', 2), crystals);
    }
    case 'ice': {   // 冰刺 3 → 5 根，傳說型態身邊飄雪花
      const spikes = s3 ? [[24, 46, 26, 6], [36, 39, 12, 6], [50, 36, -4, 6], [64, 39, 12, 6], [76, 46, 26, 6]]
        : s2 ? [[30, 40, 26, 5], [40, 37, 16, 5], [50, 36, 6, 5], [60, 37, 16, 5], [70, 40, 26, 5]] : [[39, 39, 22, 5], [50, 37, 12, 6], [61, 39, 22, 5]];
      return S(round, spikes.map(([x, by, ty, w]) => shape(`M${x - w} ${by} L${x} ${ty} L${x + w} ${by} Z`, '#E6FAFF')).join('') + (s3 ? flake(6, 30) + flake(94, 28) + flake(96, 78) + flake(4, 80) : ''));
    }
    case 'ghost': {   // 身邊飄鬼火，傳說型態頭上燃起紫色火焰
      const wisp = (x, y) => flame(x, y + 8, 17, 6, '#8FD3FF');
      const top = (s2 ? wisp(6, 50) + wisp(94, 50) : '') + (s3 ? wisp(10, 12) + wisp(90, 12) + flame(38, 29, 12, 5, '#7B5CE0') + flame(50, 26, 18, 6, '#7B5CE0') + flame(62, 29, 12, 5, '#7B5CE0') : '');
      return S(`<path d="M18 92 L18 56 A32 32 0 0 1 82 56 L82 92 L72 84 L62 92 L50 84 L38 92 L28 84 Z" fill="${c}" stroke="${ink}" stroke-width="3" stroke-linejoin="round"/>`, top, '', true);
    }
    case 'candy': {   // 棒棒糖 1 → 2 支，傳說型態頭頂櫻桃、身上有彩色糖粒
      const sprinkles = s3 ? [[30, 80, 30, '#FF4F8B'], [66, 84, -20, '#5BB8F5'], [76, 60, 60, '#FFD43B'], [40, 87, -40, '#7ACB6A'], [22, 58, 20, '#B79CF0']]
        .map(([x, y, a, col]) => `<rect x="${x - 3}" y="${y - 1.2}" width="6" height="2.4" rx="1.2" fill="${col}" transform="rotate(${a} ${x} ${y})"/>`).join('') : '';
      const cherry = s3 ? line('M50 36 Q50 26 57 20', 2.5, '#2E7D32') + `<circle cx="50" cy="31" r="6" fill="#E63946" stroke="${ink}" stroke-width="2"/>` : '';
      return S(round + sprinkles, s2 ? lolli(28, 16, 38, 38) + lolli(72, 16, 62, 38) + cherry : lolli(50, 16, 50, 36));
    }
    case 'dragon': {   // 角和翅膀越長越大，傳說型態多一根中間的角
      const horn = s3 ? 'M32 42 L18 8 L44 34 Z' : s2 ? 'M34 40 L24 14 L44 34 Z' : 'M36 40 L30 22 L44 36 Z';
      const wingD = s3 ? 'M20 54 L-4 12 L2 44 L-4 52 L2 62 L-4 74 L20 74 Z' : s2 ? 'M20 56 L-2 26 L4 52 L-4 60 L4 68 L-2 76 L20 72 Z' : 'M20 58 L2 40 L8 62 L0 70 L20 70 Z';
      const wingP = shape(wingD, s3 ? '#23806E' : '#2E9C86') + (s3 ? line('M20 60 L0 26 M20 66 L-2 52', 1.8) : '');
      return S(round, shape(horn, '#FFE07A') + mir(shape(horn, '#FFE07A')) + (s3 ? shape('M46 36 L50 14 L54 36 Z', '#FFE07A') : ''), wingP + mir(wingP));
    }
  }
}

// ── 聲音 ──
let actx = null;
function tone(freq, at, dur, gain = 0.22, type = 'sine') {
  try {
    actx = actx || new (window.AudioContext || window.webkitAudioContext)();
    const t = actx.currentTime + at, o = actx.createOscillator(), g = actx.createGain();
    o.type = type; o.frequency.value = freq;
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(gain, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(actx.destination); o.start(t); o.stop(t + dur + 0.02);
  } catch {}
}
const sfx = {
  tap: () => tone(660, 0, 0.08, 0.12, 'triangle'),
  hit: () => { tone(220, 0, 0.12, 0.3, 'square'); tone(110, 0.05, 0.2, 0.25, 'sawtooth'); },
  wrong: () => { tone(300, 0, 0.15, 0.2, 'triangle'); tone(220, 0.15, 0.25, 0.2, 'triangle'); },
  win: () => [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => tone(f, i * 0.12, 0.35, 0.25)),
};

// ── 日期 ──
const ds = (t) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
const todayStr = () => ds(new Date());
function streak() {
  const days = new Set(load('kev-days', [])), d = new Date();
  if (!days.has(ds(d))) d.setDate(d.getDate() - 1);
  let n = 0;
  while (days.has(ds(d))) { n++; d.setDate(d.getDate() - 1); }
  return n;
}

let evQ = [];
function playEvents(list) { evQ = list; nextEvent(); }
function nextEvent() {
  const e = evQ.shift();
  if (!e) { $('event').classList.add('hidden'); return; }
  $('event').classList.remove('hidden');
  $('evTitle').textContent = e.title;
  $('evText').textContent = '';
  $('evOk').classList.add('invisible');
  $('evArt').className = 'my-4 evshake';
  $('evArt').innerHTML = e.before;
  setTimeout(() => {
    $('evArt').className = 'my-4 catch';
    $('evArt').innerHTML = e.after;
    $('evText').textContent = e.text;
    $('evOk').classList.remove('invisible');
    sfx.win();
    confetti();
  }, 2300);
}

function confetti() {
  for (let i = 0; i < 40; i++) {
    const p = document.createElement('span');
    p.className = 'cf'; p.textContent = pick(['🎉', '✨', '⭐', '🌈', '💫']);
    p.style.left = Math.random() * 100 + '%'; p.style.fontSize = 1 + Math.random() + 'rem';
    p.style.setProperty('--dx', (Math.random() - 0.5) * 200 + 'px'); p.style.animationDelay = Math.random() * 0.5 + 's';
    $('confetti').appendChild(p); setTimeout(() => p.remove(), 3000);
  }
}

function renderDex() {
  $('dexGrid').innerHTML = MONSTERS.map((m, i) => {
    if (!dex[i]) return `<div class="text-center silhouette p-1">${monsterSvg(m, 90)}<p class="font-bold text-sm">？？？</p></div>`;
    const L = lvOf(pets[i] || 0), me = i === partner;
    return `<button data-mi="${i}" class="text-center rounded-2xl p-1 border-4 ${me ? 'border-emerald-300 bg-emerald-50' : 'border-transparent'}">${mon(i, 90)}`
      + `<p class="font-bold text-sm leading-tight">${pname(i)}</p><p class="text-xs ${me ? 'text-emerald-600 font-bold' : 'text-slate-400'}">Lv.${L.lv}${L.next ? '' : ' MAX'}${me ? '・夥伴' : ''}</p></button>`;
  }).join('');
}

// ── 兩個遊戲共用的流程 ──
const setPartner = (mi) => { partner = mi; save('kev-partner', partner); };

// 這一關的對手：第一次玩是「打倒就當夥伴」的初始怪獸；之後是野生怪獸（絕不和夥伴同一種）
function pickOpponent() {
  ensureEgg();
  const caught = caughtList();
  if (!caught.length) return { mi: MONSTERS.findIndex((_, i) => i !== egg.mi), starter: true };
  return { mi: pick(caught.length > 1 ? caught.filter(i => i !== partner) : MONSTERS.map((_, i) => i).filter(i => i !== partner && i !== egg.mi)), starter: false };
}

// 過關後：記錄練習日、初始怪獸變夥伴、夥伴拿 EXP、每天第一次過關幫蛋保暖（任何一個遊戲都算）
function grantRound(mi, starter, xp) {
  const today = todayStr(), events = [];
  const days = load('kev-days', []);
  if (!days.includes(today)) { days.push(today); save('kev-days', days.slice(-400)); }
  if (starter) { dex[mi] = 1; setPartner(mi); }

  const before = lvOf(pets[partner] || 0);
  const r = addXp(partner, xp);
  if (r.evolve) events.push(evolveEvent(partner, r.b, r.a));
  const after = lvOf(pets[partner]);

  let eggMsg;
  ensureEgg();
  if (egg.days.includes(today)) {
    eggMsg = '🥚 今天已經幫蛋保暖過了，明天再來喔！';
  } else {
    egg.days.push(today);
    if (egg.days.length >= EGG_DAYS) {
      const emi = egg.mi, isNew = !dex[emi];
      dex[emi] = (dex[emi] || 0) + 1;
      if (isNew) {
        events.push({ title: '🥚 蛋孵化了！', before: eggSvg(emi, 190, 2), after: mon(emi, 190), text: `孵出了${MONSTERS[emi].name}！快去圖鑑看看牠～` });
      } else {
        const r2 = addXp(emi, 100);
        events.push({ title: '🥚 蛋孵化了！', before: eggSvg(emi, 190, 2), after: mon(emi, 190), text: `又孵出一隻${MONSTERS[emi].name}！牠的 EXP +100` });
        if (r2.evolve) events.push(evolveEvent(emi, r2.b, r2.a));
      }
      eggMsg = '🥚 蛋孵化了！明天會有一顆新的蛋～';
      egg = null;
      ensureEgg();
    } else {
      eggMsg = `🔥 幫蛋保暖了！再 ${EGG_DAYS - egg.days.length} 天就會孵化`;
      save('kev-egg', egg);
    }
  }
  save('kev-dex', dex);
  return { events, eggMsg, before, after };
}

// 結果畫面的夥伴與 EXP 條（#rMonster #rName #rXp #rXpText）
function showXpResult(res, xp) {
  const { before, after } = res;
  $('rMonster').innerHTML = mon(partner, 190);
  $('rName').textContent = `${pname(partner)} Lv.${after.lv}`;
  const pct = (L) => L.next ? (L.into / L.next) * 100 : 100;
  $('rXp').style.transition = 'none';
  $('rXp').style.width = `${after.lv > before.lv ? 0 : pct(before)}%`;
  void $('rXp').offsetWidth;
  $('rXp').style.transition = '';
  setTimeout(() => { $('rXp').style.width = `${pct(after)}%`; }, 300);
  $('rXpText').textContent = `+${xp} EXP` + (after.lv > before.lv ? `　⬆ 升級！Lv.${before.lv} → Lv.${after.lv}` : '') + (after.next ? '' : '　MAX');
}

// 首頁的夥伴卡、蛋卡、圖鑑數量
function renderWorld() {
  $('dexCount').textContent = `${caughtList().length}/10`;
  if (partner === null) {
    $('hPartner').innerHTML = '<div class="text-6xl py-5">❔</div>';
    $('hPName').textContent = '還沒有夥伴';
    $('hXp').style.width = '0';
    $('hXpText').textContent = '完成第一關就能收服夥伴！';
    $('pickPartner').classList.add('hidden');
  } else {
    const L = lvOf(pets[partner] || 0);
    $('hPartner').innerHTML = `<div class="bob">${mon(partner, 100)}</div>`;
    $('hPName').textContent = `${pname(partner)} Lv.${L.lv}`;
    $('hXp').style.width = L.next ? `${(L.into / L.next) * 100}%` : '100%';
    $('hXpText').textContent = L.next ? `EXP ${L.into} / ${L.next}${L.lv < 5 ? '・Lv.5 進化' : L.lv < 10 ? '・Lv.10 進化' : ''}` : '已經是最強的 MAX！';
    $('pickPartner').classList.remove('hidden');
  }
  ensureEgg();
  const en = egg.days.length, warmed = egg.days.includes(todayStr());
  $('hEgg').innerHTML = `<div class="${en === EGG_DAYS - 1 && !warmed ? 'wobble' : ''}">${eggSvg(egg.mi, 96, en)}</div>`;
  $('hEggDots').textContent = '🔥'.repeat(en) + '⚪'.repeat(EGG_DAYS - en);
  $('hEggText').textContent = warmed ? '今天保暖完成 ✅ 明天再來！'
    : EGG_DAYS - en === 1 ? '再完成一關就會孵化！' : `每天完成一關幫蛋保暖（還要 ${EGG_DAYS - en} 天）`;
  const s = streak();
  $('hStreak').textContent = s >= 2 ? `🔥 已經連續練習 ${s} 天！` : '';
}

// 圖鑑視窗與事件視窗的按鈕；onChange 在換夥伴後重畫首頁
function wireWorld(onChange) {
  const open = () => { renderDex(); $('dex').classList.remove('hidden'); };
  $('dexBtn').onclick = open;
  $('pickPartner').onclick = open;
  $('dexGrid').onclick = (e) => {
    const b = e.target.closest('[data-mi]');
    if (!b) return;
    setPartner(+b.dataset.mi);
    sfx.tap(); renderDex(); onChange();
  };
  $('evOk').onclick = nextEvent;
  $('dexClose').onclick = () => $('dex').classList.add('hidden');
  $('dex').onclick = (e) => { if (e.target.id === 'dex') $('dex').classList.add('hidden'); };
}

function show(id) { document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); window.scrollTo(0, 0); }
