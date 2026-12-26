/* "You define the job": a sentence turns into steps, and a robot arm carries them out. Drawn as SVG, no libraries. */
{
const $ = id => document.getElementById(id), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const TABLE = 440, S = [612, 330], L = 288, HAND = 74, UP = 215, REST = [430, 190];
// each item: its word in the sentence, where it starts, its place on the tray, its height, its drawing (standing on 0,0)
const things = [
  { word: 'cup', x: 66, to: 344, h: 56, art: '<path d="M22-44h10a12 12 0 0 1 0 26H20" fill="none" stroke="#26272a" stroke-width="7"/><path d="M-26-56h52l-6 56h-40z" fill="url(#m-sand)" stroke="#26272a" stroke-width="2"/>' },
  { word: 'box', x: 158, to: 420, h: 60, art: '<path d="M-29-60h58V0h-58z" fill="url(#m-silver)" stroke="#26272a" stroke-width="2"/><path d="M-8-60H8v22H-8z" fill="#fff" stroke="#26272a" stroke-width="3"/>' },
  { word: 'bottle', x: 246, to: 494, h: 88, art: '<path d="M-9-88H9v22c0 8 11 10 11 22V0h-40v-44c0-12 11-14 11-22z" fill="url(#m-steel)" stroke="#26272a" stroke-width="2"/><path d="M-20-34h40v18h-40z" fill="#fff" stroke="#26272a" stroke-width="3"/>' }
];
const words = [...$('ask').querySelectorAll('span')], steps = [...$('todo').children], WORDS = .28, READ = words.length * WORDS + .5, EACH = .55, WORK = READ + things.length * EACH + .4, JOB = 2.7, DONE = WORK + things.length * JOB, END = DONE + 2.6;
const arc = o => `M${o.x} ${TABLE - o.h - 14}C${o.x} ${UP - 40} ${o.to} ${UP - 40} ${o.to} ${TABLE - 22 - o.h}`;
// polished metal: light and dark bands across each part
const metal = (id, stops, flat) => `<linearGradient id="${id}" ${flat ? 'x2="0" y2="1"' : ''}>${stops.map(([o, c]) => `<stop offset="${o}" stop-color="${c}"/>`).join('')}</linearGradient>`;
const defs = '<defs>' + metal('m-silver', [[0, '#8b8e95'], [.22, '#fbfbfb'], [.45, '#b9bcc2'], [.7, '#eceded'], [1, '#7d8087']]) + metal('m-steel', [[0, '#55585e'], [.25, '#c8cbd0'], [.5, '#7d8087'], [.75, '#a9acb2'], [1, '#484a50']])
  + metal('m-sand', [[0, '#b7a37c'], [.25, '#fbf3e3'], [.5, '#dccaa8'], [.75, '#efe3cd'], [1, '#a8946d']]) + metal('m-dark', [[0, '#1d1e21'], [.3, '#5f6268'], [.55, '#303135'], [1, '#1d1e21']]) + metal('m-table', [[0, '#e9eaec'], [.18, '#9a9da3'], [.6, '#6b6e74'], [1, '#484a50']], 1) + metal('m-front', [[0, '#b9bcc2'], [.3, '#e4e5e8'], [1, '#c8cbd0']], 1) + '</defs>';
$('act').innerHTML = defs + `<g fill="none" stroke="#7d8087" stroke-width="2.5" stroke-dasharray="3 8" stroke-linecap="round">${things.map(o => `<path class="way" pathLength="1" d="${arc(o)}"/>`).join('')}</g>
  <path d="M560 ${TABLE}v-46h104v46z" fill="url(#m-dark)"/>
  <g id="limbs"></g>
  <path d="M0 ${TABLE}h720v24H0z" fill="url(#m-table)"/><path d="M0 ${TABLE + 24}h720v56H0z" fill="url(#m-front)"/>
  ${things.map(o => `<g class="thing">${o.art}</g>`).join('')}
  <path d="M296 ${TABLE - 24}h10l5 15h217l5-15h10l-9 24H305z" fill="#26272a"/>
  <g id="hand"><path d="M0-74v26" stroke="#26272a" stroke-width="22"/><path d="M-40-50h80v16h-80z" fill="url(#m-dark)"/><path class="f" d="M-7-36H7V8H-7z" fill="#26272a"/><path class="f" d="M-7-36H7V8H-7z" fill="#26272a"/></g>
  ${things.map(o => `<g class="ok" transform="translate(${o.to} ${TABLE + 52})"><circle r="15" fill="#26272a"/><path d="M-7 0l5 5 9-10" fill="none" stroke="#fff" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/></g>`).join('')}`;
const all = sel => [...$('act').querySelectorAll(sel)], ways = all('.way'), items = all('.thing'), oks = all('.ok'), fingers = all('.f'), hand = $('hand'), limbs = $('limbs');
const clamp = v => Math.min(1, Math.max(0, v)), ease = f => { f = clamp(f); return f * f * f * (f * (f * 6 - 15) + 10); }, mix = (a, b, f) => a + (b - a) * f;
const grip = o => TABLE - o.h + 16;                   // fingertip height when it holds an item on the table
const LIFT = 10;                                       // the floor of the tray

function tip(t) { // where the fingertips are, how far they are open, and which item they hold
  const n = Math.floor((t - WORK) / JOB), o = things[n], p = things[n - 1];
  const home = p ? [p.to, UP] : REST;
  if (t < WORK) return { at: REST, open: 1 };
  if (!o) { const f = ease((t - DONE) / 1); return { at: [mix(home[0], REST[0], f), mix(home[1], REST[1], f)], open: 1 }; }
  const u = (t - WORK - n * JOB) / JOB, low = grip(o), k = (a, b) => ease((u - a) / (b - a));
  if (u < .26) return { at: [mix(home[0], o.x, k(0, .26)), mix(home[1], UP, k(0, .26))], open: 1 };
  if (u < .4) return { at: [o.x, mix(UP, low, k(.26, .4))], open: 1 };
  if (u < .46) return { at: [o.x, low], open: 1 - k(.4, .46), };
  if (u < .56) return { at: [o.x, mix(low, UP, k(.46, .56))], open: 0, held: n };
  if (u < .78) return { at: [mix(o.x, o.to, k(.56, .78)), UP], open: 0, held: n };
  if (u < .88) return { at: [o.to, mix(UP, low - LIFT, k(.78, .88))], open: 0, held: n };
  if (u < .93) return { at: [o.to, low - LIFT], open: k(.88, .93), set: n };
  return { at: [o.to, mix(low - LIFT, UP, k(.93, 1))], open: 1, set: n };
}
function draw(t) {
  const now = tip(t), [x, y] = now.at, n = Math.floor((t - WORK) / JOB);
  words.forEach((w, i) => { w.classList.toggle('in', t > .3 + i * WORDS); });
  things.forEach((o, i) => {
    const born = READ + i * EACH, f = ease((t - born) / .45), placed = n > i || now.set === i;
    items[i].style.opacity = f; items[i].setAttribute('transform', now.held === i ? `translate(${x} ${y + o.h - 16})` : placed ? `translate(${o.to} ${TABLE - LIFT})` : `translate(${o.x} ${TABLE - 26 * (1 - f)})`);
    const drawn = ease((t - born - .1) / .6), gone = placed || now.held === i;
    ways[i].style.opacity = gone ? 0 : drawn; oks[i].style.opacity = placed ? 1 : 0;
    const el = words.find(w => w.dataset.item === String(i)); el.classList.toggle('lit', t > born);
    steps[i].className = placed ? 'in done' : n === i ? 'in now' : t > born ? 'in' : '';
  });
  // two equal links from the shoulder to the wrist, with the elbow up
  const wx = x, wy = y - HAND - 4, dx = wx - S[0], dy = wy - S[1], d = Math.min(Math.hypot(dx, dy), 2 * L - 1), a = Math.atan2(dy, dx) + Math.acos(d / 2 / L);
  const ex = S[0] + Math.cos(a) * L, ey = S[1] + Math.sin(a) * L;
  const link = (x1, y1, x2, y2, w) => `<path d="M${x1} ${y1}L${x2} ${y2}" stroke="#26272a" stroke-width="${w + 4}"/>` + [['#6b6e74', 1, 0], ['#a9acb2', .84, -.04], ['#d6d8dc', .62, -.1], ['#ffffff', .24, -.17], ['#eadcc3', .05, .42]].map(([c, k, o]) => {
    const l = Math.hypot(x2 - x1, y2 - y1), nx = (y2 - y1) / l * w * o * Math.sign(x2 - x1 || 1), ny = -(x2 - x1) / l * w * o * Math.sign(x2 - x1 || 1); // light falls from above
    return `<path d="M${x1 - nx} ${y1 - ny}L${x2 - nx} ${y2 - ny}" stroke="${c}" stroke-width="${w * k}"/>`; }).join('');
  const joint = (cx, cy, r) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="url(#m-sand)" stroke="#26272a" stroke-width="2"/><circle cx="${cx}" cy="${cy}" r="${r * .62}" fill="url(#m-steel)"/><circle cx="${cx}" cy="${cy}" r="${r * .3}" fill="#26272a"/>`;
  limbs.innerHTML = `<path d="M${S[0]} ${S[1]}V${TABLE - 30}" stroke="#26272a" stroke-width="64"/><path d="M${S[0]} ${S[1]}V${TABLE - 46}" stroke="#8b8e95" stroke-width="60"/><path d="M${S[0] - 6} ${S[1]}V${TABLE - 46}" stroke="#d6d8dc" stroke-width="36"/><path d="M${S[0] - 11} ${S[1]}V${TABLE - 46}" stroke="#fff" stroke-width="13"/><g stroke-linecap="round">${link(...S, ex, ey, 42)}${link(ex, ey, wx, wy, 32)}</g>${joint(...S, 34)}${joint(ex, ey, 27)}${joint(wx, wy, 19)}`;
  hand.setAttribute('transform', `translate(${x} ${y})`);
  const held = things[Math.min(Math.max(n, 0), 2)], half = held.word === 'bottle' ? 16 : held.word === 'box' ? 36 : 32, wide = half + 9 * now.open;
  fingers[0].setAttribute('transform', `translate(${-wide})`); fingers[1].setAttribute('transform', `translate(${wide})`);
}
if (still) draw(WORK + JOB * 1.68);
else {
  let t = 0, last = 0, raf = 0, on = false; draw(0);
  const loop = now => { t = (t + Math.min(now - last, 50) / 1000) % END; last = now; draw(t); raf = on ? requestAnimationFrame(loop) : 0; };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }, { threshold: .15 }).observe($('act'));
}
}
