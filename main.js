{
const $ = id => document.getElementById(id);
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- content ---------- */
// Kinds of work, with their place in the circle: [name, x, y].
const work = [
  ['Tray setup', .35, .22], ['Coffee', .69, .27], ['Assembly', .27, .43],
  ['Packing', .72, .5], ['Sorting', .36, .65], ['Kitting', .62, .76]
];
// The example job on the platform screen: [item, slot].
const items = [['Scalpel', 'A1'], ['Scissors', 'A2'], ['Forceps', 'A3']];
const flow = ['Need', 'Setup', 'Run', 'Check'];
const steps = [
  { name: 'Need', img: 'step-need.svg', alt: 'Drawing of a job sheet with three items on it',
    text: 'It starts with the job you need done: the work itself, the items involved and what a good result looks like.' },
  { name: 'Setup', img: 'step-perceive.svg', alt: 'Drawing of a camera finding three markers in a tray',
    text: 'Solva compares the job with what the camera sees, then breaks it into steps the robot can follow.' },
  { name: 'Run', img: 'step-act.svg', alt: 'Drawing of a gripper lowering a marker into its slot',
    text: 'The robot does the work one step at a time, from picking up an item to placing it where it belongs.' },
  { name: 'Check', img: 'step-verify.svg', alt: 'Drawing of a tray with two markers in place and one flagged',
    text: 'After each move, Solva checks the result against the job. If an item is out of place, the robot can try again.' }
];
// One platform, many jobs: what each of the four stages means for the job.
const jobs = [
  ['Back table', 'Lay out the instruments for a procedure', 'Match each instrument to its place', 'Move one instrument at a time', 'Every instrument where it belongs'],
  ['Coffee', 'Make the drink that was ordered', 'Find the cup and the machine', 'Place the cup, brew, serve', 'Right drink, ready to hand over'],
  ['Assembly', 'Fit the parts of a product together', 'Find the parts and their order', 'Place each part in turn', 'Every part in position'],
  ['Packing', 'Fill a box with the right items', 'Match the items to the order', 'Pick and place each item', 'Nothing missing, nothing extra']
];
const robots = [
  ['One arm', 'Robot arm', 'M50 140h52M58 140v-14h36v14M76 126V96M76 72a12 12 0 1 0 .1 0M84 74l26-36M68 74l26-42M108 18a11 11 0 1 0 .1 0M118 32l16 22M134 54l-10 8v12M134 54l12 6v14'],
  ['Two arms', 'Two-armed mobile robot', 'M50 128h60v10H50zM58 138a6 6 0 1 0 .1 0M102 138a6 6 0 1 0 .1 0M80 128V94M58 48h44l-6 46H64zM80 48V40M66 14h28v26H66zM74 26v2M86 26v2M58 54L34 70M34 70L42 98M42 98l-8 8M42 98l8 7M102 54L126 70M126 70L118 98M118 98l-8 7M118 98l8 8']
];
// Demo videos: each moment is [seconds, what happens].
const clips = [
  { name: 'Real robot', about: 'Arranging a tray', src: 'demo-robot', alt: 'Silent recording of a robot arm arranging a tray, next to the live task screen',
    moments: [[0, 'Inspects the tray'], [11, 'Places the black marker'], [25, 'Catches a placement error'], [41, 'Places the red marker'], [58, 'Clears the way'], [70, 'Removes an extra item'], [95, 'The tray matches the order']] },
  { name: 'Simulation', about: 'Setting up a back table', src: 'demo-simulation', alt: 'Silent screen recording of a simulated robot placing six surgical instruments, with each step and check',
    moments: [[0, 'A task in plain words'], [7, 'Breaks it into steps'], [14, 'Places and checks each item'], [44, 'Spots a missed placement'], [56, 'The second attempt passes'], [66, 'All six are verified']] }
];

/* ---------- menu ---------- */
const nav = $('nav'), menu = $('menu');
const setMenu = on => { nav.classList.toggle('open', on); menu.setAttribute('aria-expanded', on); menu.textContent = on ? 'Close' : 'Menu'; };
menu.onclick = () => setMenu(!nav.classList.contains('open'));
nav.onclick = () => setMenu(false);
addEventListener('keydown', e => { if (e.key === 'Escape') setMenu(false); });

/* ---------- workflow, platform, robots ---------- */
const stage = $('stage'), left = $('work'), right = $('world'), engine = $('engine');

// Two straight lines run between the labels, measured so that they stay clear of the words.
function build() {
  const S = stage.getBoundingClientRect(), box = el => { const r = el.getBoundingClientRect(); return { x: r.left - S.left + r.width / 2, y: r.top - S.top + r.height / 2, w: r.width, h: r.height }; };
  const all = [left, engine, right], [A, M, B] = all.map(box), words = all.map(el => box(el.querySelector('.label'))), stacked = B.y > M.y + M.h / 2, space = 28;
  const half = Math.max(words[0].w, words[2].w) / 2 + space, mid = words[1].w / 2 + space, y = Math.round(A.y), x = Math.round(A.x);
  const roads = stacked ? [0, 1].map(i => `M${x} ${words[i].y + words[i].h / 2 + space}V${words[i + 1].y - words[i + 1].h / 2 - space}`)
    : [`M${A.x + half} ${y}H${M.x - mid}`, `M${M.x + mid} ${y}H${B.x - half}`];
  $('lines').setAttribute('viewBox', `0 0 ${S.width} ${S.height}`);
  $('lines').innerHTML = roads.map(d => `<path d="${d}"/><circle r="5"><animateMotion path="${d}" dur="3s" ${still ? 'begin="indefinite"' : 'repeatCount="indefinite"'}/></circle>`).join('');
  if (still) $('lines').querySelectorAll('path').forEach(p => { const m = p.getPointAtLength(p.getTotalLength() / 2); p.nextSibling.setAttribute('transform', `translate(${m.x} ${m.y})`); });
  layout(net.clientWidth, net.clientHeight, stacked ? A.w / 2 : A.w, stacked ? A.h : A.h / 2);
}

// The platform screen follows one job: what is needed, how it is set up, the robot at work, the final check.
// Each beat is [stage, item, seconds, problem]. The second item lands crooked once and is placed again.
const beats = [[0, -1, 2.4], [1, 0, .8], [1, 1, .8], [1, 2, .8], [2, 0, 1.6], [2, 1, 1.6, 'bent'], [2, 1, .9, 'found'], [2, 1, 1.1, 'again'], [2, 2, 1.6], [3, 0, .6], [3, 1, .6], [3, 2, .6]]
  .map(([s, i, d, bad]) => ({ s, i, d, bad }));
const total = beats.reduce((n, o) => n + o.d, 0) + 2.4, long = flow.map((_, s) => beats.reduce((n, o) => n + (o.s === s ? o.d : 0), 0));
$('flow').innerHTML = flow.map(n => `<i>${n}</i>`).join('');
$('jobs').innerHTML = items.map(([n, s]) => `<i><span>${n}, slot ${s}</span><u></u></i>`).join('');
const shapes = ['M-26 0H4M4-3H26L20 4H4z', 'M-24-7L24 6M-24 7L24-6M-24-7a5 5 0 1 0-.1 0M-24 7a5 5 0 1 0 .1 0', 'M-26 0L26-5M-26 0L26 5'];
$('map').innerHTML = `<g class="ask"><rect x="14" y="22" width="146" height="88" rx="6" fill="#fff"/><text x="26" y="45" font-size="13" font-weight="600" fill="#041022">Job request</text><text x="26" y="68" font-size="13" fill="#041022">Prepare this tray</text><text x="26" y="87" font-size="13" fill="#041022">before each case</text></g><rect x="178" y="8" width="132" height="116" rx="8" fill="#030b1c"/>` + items.map(([, s], i) => `<rect x="206" y="${17 + i * 34}" width="92" height="29" fill="none" stroke="#8fc4ff" stroke-opacity=".55" stroke-width="2"/><text x="185" y="${36 + i * 34}" font-size="12" fill="#b9cbe6">${s}</text>`).join('')
  + items.map((_, i) => `<g class="tool"><path d="${shapes[i]}" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></g>`).join('')
  + '<rect class="see" width="68" height="34" fill="none" stroke="#8fc4ff" stroke-width="2" stroke-dasharray="7 5"/><path class="plan" fill="none" stroke="#8fc4ff" stroke-width="2" stroke-dasharray="4 5"/><circle class="grip" r="8" fill="#8fc4ff" fill-opacity=".25" stroke="#8fc4ff" stroke-width="2"/>';
const pick = sel => $('map').querySelector(sel), tools = [...$('map').querySelectorAll('.tool')], ask = pick('.ask'), see = pick('.see'), plan = pick('.plan'), grip = pick('.grip');
const from = [[56, 98, -24], [104, 34, 38], [44, 40, -58]], to = i => [252, 31.5 + i * 34, 0], bent = [258, 69, 19];
const mix = (p, q, f) => p.map((v, i) => v + (q[i] - v) * f), ease = f => f * f * (3 - 2 * f);
function screen(t) {
  t %= total; let n = 0; while (n < beats.length && t >= beats[n].d) t -= beats[n++].d;
  const now = beats[n], s = now ? now.s : 4, i = now ? now.i : 3, f = now ? t / now.d : 1;
  const passed = beats.reduce((sum, o, k) => sum + (k < n && o.s === s ? o.d : 0), t) / long[s];
  $('state').textContent = ['New request', 'Setting up', 'Robot running', 'Checking', 'Job done'][s];
  [...$('flow').children].forEach((el, k) => { el.className = s === k ? 'on' : ''; el.style.setProperty('--p', k < s ? 1 : k > s ? 0 : passed); });
  [...$('jobs').children].forEach((el, k) => {
    const mine = i === k, bad = mine && (now.bad === 'found' || now.bad === 'again');
    el.className = bad ? 'on bad' : s > 3 || (s === 3 && k < i) ? 'done' : mine ? 'on' : '';
    el.lastChild.textContent = s === 0 ? 'Needed' : s === 1 ? (k < i ? 'Ready' : mine ? 'Setting up' : 'Needed')
      : s === 2 ? (now.bad === 'found' && mine ? 'Out of place' : now.bad === 'again' && mine ? 'Trying again' : mine ? 'Placing' : k < i ? 'Placed' : 'Ready')
      : k < i ? 'Checked' : mine ? 'Checking' : 'Placed';
  });
  const at = items.map((_, k) => {
    if (s > 2 || (s === 2 && k < i)) return to(k);
    if (s < 2 || k > i) return from[k];
    return now.bad === 'found' ? bent : mix(now.bad === 'again' ? bent : from[k], now.bad === 'bent' ? bent : to(k), ease(f));
  });
  const show = (el, on) => { el.style.display = on ? '' : 'none'; };
  at.forEach(([x, y, r], k) => { tools[k].setAttribute('transform', `translate(${x} ${y}) rotate(${r})`); show(tools[k], s > 0); });
  const p = at[i] || [0, 0], q = i >= 0 && i < 3 ? to(i) : p;
  show(ask, s === 0);
  show(see, s === 1 || s === 3 || now?.bad === 'found'); see.setAttribute('x', p[0] - 34); see.setAttribute('y', p[1] - 17); see.setAttribute('stroke', now?.bad ? '#ffb27a' : '#8fc4ff');
  show(plan, s === 1); plan.setAttribute('d', `M${p[0]} ${p[1]}L${mix(p, q, f).slice(0, 2).join(' ')}`);
  show(grip, s === 2 && now.bad !== 'found'); grip.setAttribute('cx', p[0]); grip.setAttribute('cy', p[1]);
}
let since = 0;
function platform(on) { if (on && !engine.classList.contains('show')) { since = performance.now() / 1000; screen(still ? 8 : 0); } engine.classList.toggle('show', on); }

// Workflow: a small network whose signals run to the line towards Solva. Some of its nodes carry kinds of work.
$('names').innerHTML = work.map(m => `<i>${m[0]}</i>`).join('');
const pills = [...$('names').children], net = $('net'), pen = net.getContext('2d');
let nodes = [], links = [], nw = 1, nh = 1;
const noise = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
function layout(w, h, endX, endY) {
  const r = Math.min(devicePixelRatio || 1, 2); nw = w; nh = h; net.width = Math.round(w * r); net.height = Math.round(h * r); pen.setTransform(r, 0, 0, r, 0, 0);
  nodes = work.map((m, i) => { const [, x, y] = m; pills[i].style.left = x * 100 + '%'; pills[i].style.top = y * 100 + '%'; return { x: x * w, y: y * h, r: 5, named: true }; });
  const cols = 7, rows = 6;
  for (let i = 0; i < cols * rows; i++) nodes.push({ x: (i % cols + .15 + .7 * noise(i)) / cols * w, y: h * (.08 + .68 * (Math.floor(i / cols) + noise(i + 90)) / rows), r: 1.6 + 1.6 * noise(i + 40) });
  nodes.push({ x: endX, y: endY, r: 0, end: true });
  links = [];
  nodes.forEach((a, i) => nodes.map((b, j) => ({ j, d: Math.hypot(b.x - a.x, (b.y - a.y) * 1.2), ok: b.x > a.x + 6 || (b.end && a.x > w * .5) }))
    .filter(o => o.ok && o.j !== i && !a.end).sort((p, q) => p.d - q.d).slice(0, a.named ? 3 : 2).forEach(o => links.push({ a, b: nodes[o.j], s: noise(i * 7 + o.j) })));
  nodes.filter(a => !a.end && Math.hypot(a.x - endX, a.y - endY) < w * .36).forEach((a, i) => links.push({ a, b: nodes.at(-1), s: noise(i + 300) }));
  paint(performance.now() / 1000);
}
function paint(t) {
  pen.clearRect(0, 0, nw, nh);
  pen.lineWidth = 1; pen.strokeStyle = '#3f6db8'; pen.beginPath();
  for (const { a, b } of links) { pen.moveTo(a.x, a.y); pen.lineTo(b.x, b.y); } pen.stroke();
  pen.fillStyle = '#8fc4ff'; for (const n of nodes) { pen.beginPath(); pen.arc(n.x, n.y, n.r, 0, 7); pen.fill(); }
  pen.fillStyle = '#fff'; for (const { a, b, s } of links) { const f = (t * .35 + s * 3) % 3; if (f < 1) { pen.beginPath(); pen.arc(a.x + (b.x - a.x) * f, a.y + (b.y - a.y) * f, 2.2, 0, 7); pen.fill(); } }
}

// Robots: the drawing comes alive as a 3D arm. The 3D library loads only when this section is near.
let arm = null, wanted = false;
const loadArm = () => arm ??= import('./arm3d.js').then(m => m.create($('arm'), still)).catch(e => { console.warn('3D arm unavailable:', e); return null; });
async function live(on) {
  wanted = on; right.setAttribute('aria-pressed', on);
  const a = await loadArm(); if (!a) return;
  if (wanted) { a.start(); right.classList.add('live'); } else { right.classList.remove('live'); a.stop(); }
}
const names = on => left.setAttribute('aria-pressed', on);
let kind = '';
engine.addEventListener('focus', () => { if (engine.matches(':focus-visible')) platform(true); });
engine.addEventListener('blur', () => platform(false));
for (const [el, show] of [[left, names], [right, live], [engine, platform]]) {
  el.addEventListener('pointerenter', e => { if (e.pointerType === 'mouse') show(true); });
  el.addEventListener('pointerleave', e => { if (e.pointerType === 'mouse') show(false); });
  el.addEventListener('pointerdown', e => { kind = e.pointerType; });
  if (el !== engine) el.addEventListener('click', () => { if (kind !== 'mouse') show(el.getAttribute('aria-pressed') !== 'true'); kind = ''; });
}
const sizes = new ResizeObserver(build); sizes.observe(stage);
let near = false;
const watch = new IntersectionObserver(([e]) => { near = e.isIntersecting; if (near) { loadArm(); if (!still && !ticking) ticking = requestAnimationFrame(tick); } else if (wanted) live(false); }, { rootMargin: '200px' });
watch.observe(stage);
let ticking = 0;
function tick(t) {
  t /= 1000; paint(t); if (engine.classList.contains('show')) screen(Math.max(0, t - since));
  ticking = near ? requestAnimationFrame(tick) : 0;
}

/* ---------- one platform: switch the job and the robot ---------- */
$('stages').innerHTML = flow.map(n => `<li><b>${n}</b><p></p></li>`).join('');
function chooser(id, list, start, apply) {
  $(id).insertAdjacentHTML('beforeend', list.map(o => `<button>${o[0]}</button>`).join(''));
  const all = [...$(id).querySelectorAll('button')];
  const set = i => { all.forEach((b, j) => b.setAttribute('aria-pressed', i === j)); apply(list[i]); };
  all.forEach((b, i) => { b.onclick = () => set(i); }); set(start);
}
const swap = el => { el.classList.remove('swap'); void el.getBoundingClientRect(); el.classList.add('swap'); };
chooser('pick-job', jobs, 0, job => $('stages').querySelectorAll('p').forEach((p, i) => { p.textContent = job[i + 1]; swap(p); }));
chooser('pick-robot', robots, 0, ([, name, d]) => { $('bot').innerHTML = `<path d="${d}"/>`; $('bot-name').textContent = name; swap($('bot')); });

/* ---------- how it works ---------- */
const how = $('how');
$('steps').innerHTML = steps.map((s, i) => `<button role="tab" id="step-${i}" aria-controls="step-text">${s.name}</button>`).join('');
const tabs = [...$('steps').children];
steps.forEach(s => { new Image().src = s.img; });
function step(i) {
  tabs.forEach((t, j) => { t.setAttribute('aria-selected', i === j); t.tabIndex = i === j ? 0 : -1; });
  $('shot').src = steps[i].img; $('shot').alt = steps[i].alt;
  $('step-text').textContent = steps[i].text;
  $('step-text').setAttribute('aria-labelledby', 'step-' + i);
}
tabs.forEach((t, i) => {
  t.onclick = () => step(i);
  t.onkeydown = e => {
    const d = { ArrowRight: 1, ArrowLeft: tabs.length - 1 }[e.key];
    if (d) { const j = (i + d) % tabs.length; step(j); tabs[j].focus(); }
  };
});
const explain = () => { step(0); how.showModal(); tabs[0].focus(); };
// A finger has no hover, so the first tap shows the platform screen and the next one opens the explanation.
let shown = false; engine.addEventListener('pointerdown', () => { shown = engine.classList.contains('show'); });
engine.onclick = () => { if ((kind === 'touch' || kind === 'pen') && !shown) platform(true); else explain(); kind = ''; };
$('close').onclick = $('to-contact').onclick = () => how.close();
how.onclick = e => { if (e.target === how) how.close(); };

/* ---------- demo ---------- */
const video = $('video');
const clock = s => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');
const play = () => video.play().catch(() => video.focus());
let jumps = [];
$('clips').innerHTML = clips.map(c => `<button><strong>${c.name}</strong><span>${c.about}</span></button>`).join('');
const picks = [...$('clips').children];
function show(i) {
  const c = clips[i]; picks.forEach((b, j) => b.setAttribute('aria-pressed', i === j));
  video.parentElement.classList.remove('missing'); video.poster = c.src + '.jpg'; video.src = c.src + '.mp4'; video.setAttribute('aria-label', c.alt);
  $('moments').innerHTML = c.moments.map(([s, t]) => `<button data-s="${s}"><time>${clock(s)}</time><span>${t}</span></button>`).join('');
  jumps = [...$('moments').children];
  jumps.forEach(b => b.onclick = () => { seek(+b.dataset.s); play(); });
  want = null; progress(0);
}
// Seeking: only the latest wanted position counts, so that dragging stays smooth.
let want = null;
const bar = $('seek'), length = () => video.duration || 0;
const canSeek = () => video.seekable.length > 0 && video.seekable.end(video.seekable.length - 1) >= length() - .5;
function settle() { if (want === null || video.seeking || video.readyState < 1 || !canSeek()) return; const s = want; want = null; video.currentTime = s; }
function seek(s) { want = s; progress(s); settle(); }
function progress(s) {
  bar.value = s; bar.style.setProperty('--p', length() ? s / length() * 100 + '%' : '0%');
  const text = `${clock(Math.floor(s))} / ${clock(Math.floor(length()))}`; $('time').textContent = text; bar.setAttribute('aria-valuetext', text);
  const now = jumps.filter(b => +b.dataset.s <= s + .1).pop(); jumps.forEach(b => b.setAttribute('aria-current', b === now));
}
// Simple local servers, such as python3 -m http.server, can't send part of a file. The whole video is then loaded first, so that seeking still works.
let whole = '';
video.addEventListener('loadedmetadata', async () => {
  bar.max = length(); progress(want ?? video.currentTime);
  $('ticks').innerHTML = jumps.slice(1).map(b => `<i style="left:${b.dataset.s / length() * 100}%"></i>`).join('');
  const from = video.currentSrc;
  if (canSeek() || from.startsWith('blob:')) return settle();
  try {
    const url = URL.createObjectURL(await (await fetch(from, { cache: 'no-store' })).blob());
    if (video.currentSrc !== from) return URL.revokeObjectURL(url);
    const playing = !video.paused; want ??= video.currentTime; URL.revokeObjectURL(whole); video.src = whole = url; if (playing) play();
  } catch (e) { console.warn('Seeking is not available:', e); }
});
video.addEventListener('seeked', settle);
bar.addEventListener('input', () => seek(+bar.value));
$('toggle').onclick = video.onclick = () => video.paused ? play() : video.pause();
for (const e of ['play', 'pause', 'emptied']) video.addEventListener(e, () => { $('toggle').setAttribute('aria-label', video.paused ? 'Play' : 'Pause'); $('toggle').classList.toggle('playing', !video.paused); });
$('full').onclick = () => { const box = video.parentElement; if (document.fullscreenElement) document.exitFullscreen(); else if (box.requestFullscreen) box.requestFullscreen(); else video.webkitEnterFullscreen?.(); };
picks.forEach((b, i) => b.onclick = () => { if (b.getAttribute('aria-pressed') !== 'true') { show(i); play(); } });
// The videos are not in the repository, so a copy without them says so instead of showing a broken player.
video.addEventListener('error', () => video.parentElement.classList.add('missing'));
video.addEventListener('timeupdate', () => { if (want === null && !video.seeking) progress(video.currentTime); });
show(0);
document.querySelectorAll('[data-play]').forEach(b => b.onclick = () => {
  if (how.open) how.close();
  $('demo').scrollIntoView();
  play();
});
}
