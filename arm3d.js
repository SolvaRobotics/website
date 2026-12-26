/* The realistic arm behind "Robots". */
import * as T from 'https://cdn.jsdelivr.net/npm/three@0.170.0/build/three.module.min.js';

/* ---------- motion: the arm sorts three instruments into the tray ---------- */
const { sin, cos, PI, hypot, atan2, acos, min, max } = Math;
const [WORLD, BASE, UPPER, FORE, HAND, FL, FR, ITEM] = [0, 1, 2, 3, 4, 5, 6, 7];
const L1 = 1.15, L2 = 1.05, HIP = .5, REACH = .46, ROOT = [.5, 0, -.75], TRAY = [1.12, .4], slots = [.77, 1.12, 1.47];
const mix = (a, b, t) => a + (b - a) * t, ease = t => t*t*t*(t*(t*6 - 15) + 10), clamp = (v, a, b) => min(b, max(a, v));
const loose = [{ x: -.75, z: .55, r: .7 }, { x: -.3, z: .15, r: -.5 }, { x: -.95, z: 0, r: 1.25 }];
const HOME = { x: .45, y: 1.0, z: .5, r: 0 }, UP = .62, GRAB = .015;
// one job per instrument: [seconds, x, y, z, turn, grip]
const keys = [{ t: 0, ...HOME, g: 1 }];
const add = (dt, x, y, z, r, g) => keys.push({ t: keys.at(-1).t + dt, x, y, z, r, g });
loose.forEach((o, i) => { const s = slots[i], z = TRAY[1];
  add(1.3, o.x, UP, o.z, o.r, 1); add(.7, o.x, GRAB, o.z, o.r, 1); add(.3, o.x, GRAB, o.z, o.r, 0);
  add(.6, o.x, UP, o.z, o.r, 0); add(1.4, s, UP, z, 0, 0); add(.7, s, GRAB, z, 0, 0);
  add(.3, s, GRAB, z, 0, 1); add(.7, s, UP, z, 0, 1); });
add(1.2, HOME.x, HOME.y, HOME.z, 0, 1);
const WORK = keys.at(-1).t;

const M = new Float32Array(16 * 10);
const set = (i, X, Y, Z, T) => M.set([...X, 0, ...Y, 0, ...Z, 0, ...T, 1], i * 16);
const turnY = (i, r, T) => set(i, [cos(r),0,-sin(r)], [0,1,0], [sin(r),0,cos(r)], T);
function pose(w) { // sets M for time w and returns the fingertip position
  let i = 1; while (i < keys.length - 1 && w > keys[i].t) i++;
  const a = keys[i-1], b = keys[i], f = ease(clamp((w - a.t) / (b.t - a.t), 0, 1));
  const at = k => mix(a[k], b[k], f), x = at('x'), y = at('y'), z = at('z'), r = at('r'), g = at('g');
  const tip = [x, y, z];
  const dx = x - ROOT[0], dz = z - ROOT[2], R = hypot(dx, dz), h = y + REACH - HIP, d = min(hypot(R, h), L1 + L2 - .001);
  const yaw = atan2(dz, dx), s = atan2(h, R) + acos(clamp((d*d + L1*L1 - L2*L2) / (2*d*L1), -1, 1));
  const e = atan2(h - L1*sin(s), R - L1*cos(s)), cy = cos(yaw), sy = sin(yaw);
  const link = (i, q, T) => set(i, [cy*cos(q), sin(q), sy*cos(q)], [-cy*sin(q), cos(q), -sy*sin(q)], [-sy, 0, cy], T);
  const hip = [ROOT[0], HIP, ROOT[2]];
  turnY(WORLD, 0, [0,0,0]); turnY(BASE, -yaw, ROOT); link(UPPER, s, hip);
  link(FORE, e, [hip[0] + cy*cos(s)*L1, HIP + sin(s)*L1, hip[2] + sy*cos(s)*L1]);
  turnY(HAND, r, tip); const o = .035 + .065*g;
  turnY(FL, r, [x - cos(r)*o, y, z + sin(r)*o]); turnY(FR, r, [x + cos(r)*o, y, z - sin(r)*o]);
  loose.forEach((l, j) => { const start = keys[1 + j*8 + 2].t, end = keys[1 + j*8 + 5].t;
    if (w <= start) turnY(ITEM + j, l.r, [l.x, 0, l.z]);
    else if (w < end) turnY(ITEM + j, r, [x, y - GRAB, z]);
    else turnY(ITEM + j, 0, [slots[j], 0, TRAY[1]]); });
  return tip;
}

export function create(canvas, still) {
  const gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  gl.toneMapping = T.ACESFilmicToneMapping; gl.toneMappingExposure = .95;
  gl.shadowMap.enabled = true; gl.shadowMap.type = T.PCFSoftShadowMap;
  const scene = new T.Scene(), cam = new T.PerspectiveCamera(30, 1, .1, 60);

  /* ---------- light: a studio with a dark backdrop ---------- */
  const lab = new T.Scene(); lab.background = new T.Color(0x3c424c);
  const strip = (x, y, z, w, h, c, p) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(p), side: T.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); lab.add(m); };
  strip(-3, 6, 2, 5, 1.6, 0xffffff, 8); strip(4, 6, -1, 4, 1, 0xfff4e4, 6); strip(-7, 2.6, -2, 2.4, 3.4, 0x5f8dff, 4); strip(7, 2, 2, 1.4, 4, 0xffffff, 3); strip(0, 3, 9, 7, 2.4, 0xffffff, 1.6); strip(1, .2, -8, 9, 1.6, 0x141820, 1);
  const pm = new T.PMREMGenerator(gl); scene.environment = pm.fromScene(lab, .03).texture; scene.environmentIntensity = .55;
  const key = new T.SpotLight(0xfff6ea, 105, 0, .46, .9); key.position.set(-2.4, 5.8, 3.2); key.target.position.set(.5, .2, 0);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0004; key.shadow.normalBias = .012; key.shadow.radius = 2; key.shadow.camera.near = 2; key.shadow.camera.far = 12;
  scene.add(key, key.target);

  // a plain dark backdrop, so that every edge of the arm stays sharp
  scene.background = new T.Color(0x0a2150);

  /* ---------- materials ---------- */
  const std = (color, metalness, roughness, more) => new T.MeshPhysicalMaterial({ color, metalness, roughness, ...more });
  const shell = std(0xe9ecf0, 0, .34, { clearcoat: .7, clearcoatRoughness: .18 }), dark = std(0x14171c, .2, .45), alu = std(0xb9c0c9, 1, .28), steel = std(0xd6dbe1, 1, .2),
    rubber = std(0x0b0c0e, 0, .85), blue = std(0x246bfa, 0, .4, { clearcoat: .5 }), tape = std(0xc79f55, 0, .75);

  /* ---------- parts ---------- */
  const part = Array.from({ length: 10 }, () => { const g = new T.Group(); g.matrixAutoUpdate = false; scene.add(g); return g; });
  const put = (i, geo, mat, cast = true) => { const m = new T.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; part[i].add(m); return m; };
  const V = (x, y, z) => new T.Vector3(x, y, z), UPV = V(0, 1, 0);
  // solid of revolution from a to b, with softly rounded rims
  function turn(i, mat, a, b, r0, r1 = r0, bev = .02) {
    const A = V(...a), d = V(...b).sub(A), len = d.length(), pts = [new T.Vector2(0, 0)], e = Math.min(bev, len / 2, r0 * .9, r1 * .9);
    for (let k = 0; k <= 6; k++) { const t = k / 6 * Math.PI / 2; pts.push(new T.Vector2(r0 - e + e * Math.sin(t), e - e * Math.cos(t))); }
    for (let k = 0; k <= 6; k++) { const t = k / 6 * Math.PI / 2; pts.push(new T.Vector2(r1 - e + e * Math.cos(t), len - e + e * Math.sin(t))); }
    pts.push(new T.Vector2(0, len));
    const m = put(i, new T.LatheGeometry(pts, 56), mat); m.position.copy(A); m.quaternion.setFromUnitVectors(UPV, d.normalize()); return m;
  }
  const block = (i, mat, x, y, z, w, h, d, cast) => { const m = put(i, new T.BoxGeometry(w, h, d), mat, cast); m.position.set(x, y, z); return m; };

  // arm
  turn(BASE, alu, [0, 0, 0], [0, .05, 0], .27, .27, .01); turn(BASE, dark, [0, .05, 0], [0, .075, 0], .2, .2, .005); turn(BASE, shell, [0, .075, 0], [0, HIP - .06, 0], .175, .155, .03);
  for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; turn(BASE, dark, [Math.cos(a) * .232, .05, Math.sin(a) * .232], [Math.cos(a) * .232, .068, Math.sin(a) * .232], .016, .016, .004); }
  turn(UPPER, shell, [0, 0, -.18], [0, 0, .245], .168, .168, .05); turn(UPPER, dark, [0, 0, .24], [0, 0, .262], .128, .12, .01); turn(UPPER, blue, [0, 0, .256], [0, 0, .268], .05, .05, .005);
  turn(UPPER, shell, [.08, 0, .1], [L1 - .08, 0, .1], .122, .104, .02); turn(UPPER, dark, [.24, 0, .1], [.275, 0, .1], .1225, .1215, .003); turn(UPPER, dark, [L1 - .27, 0, .1], [L1 - .235, 0, .1], .1115, .111, .003);
  turn(FORE, shell, [0, 0, -.18], [0, 0, .225], .142, .142, .045); turn(FORE, dark, [0, 0, .22], [0, 0, .242], .105, .098, .01); turn(FORE, blue, [0, 0, .236], [0, 0, .247], .04, .04, .005);
  turn(FORE, shell, [.06, 0, -.06], [L2 - .05, 0, -.06], .1, .08, .02); turn(FORE, dark, [L2 - .25, 0, -.06], [L2 - .22, 0, -.06], .0865, .086, .003);
  turn(FORE, shell, [L2, 0, -.15], [L2, 0, .115], .098, .098, .035); turn(FORE, dark, [L2, 0, .11], [L2, 0, .128], .07, .066, .008);
  turn(HAND, shell, [0, REACH, 0], [0, .33, 0], .08, .08, .015); turn(HAND, alu, [0, .335, 0], [0, .275, 0], .083, .083, .006); turn(HAND, dark, [0, .28, 0], [0, .255, 0], .07, .07, .005);
  block(HAND, dark, 0, .222, 0, .3, .07, .11); block(HAND, alu, 0, .184, 0, .27, .012, .05);
  for (const s of [-1, 1]) for (const z of [-.03, .03]) { turn(HAND, alu, [s * .1, .222, z * 1.8], [s * .1, .222, z * 1.9 + Math.sign(z) * .004], .014, .014, .002); }
  for (const [f, s] of [[FL, 1], [FR, -1]]) { block(f, dark, -s * .02, .15, 0, .04, .09, .075); block(f, dark, -s * .016, .07, 0, .024, .12, .05); block(f, rubber, s * .001, .032, 0, .012, .06, .046); }

  // instruments
  const rod = (i, a, b, r0, r1, m = steel) => turn(i, m, a, b, r0, r1, .004);
  rod(ITEM, [0, .024, .3], [0, .024, -.1], .017, .015); for (let k = 0; k < 7; k++) rod(ITEM, [0, .024, -.09 + k * .017], [0, .024, -.082 + k * .017], .0185, .0185);
  { const s = new T.Shape(); s.moveTo(-.014, 0); s.lineTo(.014, 0); s.lineTo(.016, .13); s.quadraticCurveTo(.012, .2, -.014, .235); s.closePath();
    const m = put(ITEM, new T.ExtrudeGeometry(s, { depth: .004, bevelEnabled: false }), steel); m.rotation.x = -Math.PI / 2; m.position.set(0, .022, -.09); }
  for (const s of [-1, 1]) {
    const ring = put(ITEM + 1, new T.TorusGeometry(.056, .011, 16, 40), steel); ring.rotation.x = Math.PI / 2; ring.position.set(s * .075, .022, .25);
    rod(ITEM + 1, [s * .045, .022 + s * .003, .205], [0, .022 + s * .003, -.03], .012, .014); rod(ITEM + 1, [0, .022 + s * .003, -.03], [-s * .016, .022 + s * .003, -.32], .015, .003);
    rod(ITEM + 2, [0, .024, .32], [s * .04, .024, .05], .01, .014); rod(ITEM + 2, [s * .04, .024, .05], [s * .006, .024, -.32], .014, .004);
  }
  rod(ITEM + 1, [0, .012, -.03], [0, .036, -.03], .012, .012, alu);

  // bench, tray and taped slots
  const top = put(WORLD, new T.BoxGeometry(12, .5, 5.2), std(0x7f90b0, 0, .55, { clearcoat: .25, clearcoatRoughness: .4 }), false); top.position.set(.4, -.25, -.3);
  const round = (w, d, r) => { const s = new T.Shape(), x = -w, y = -d; s.moveTo(x + r, y); s.lineTo(w - r, y); s.quadraticCurveTo(w, y, w, y + r); s.lineTo(w, d - r); s.quadraticCurveTo(w, d, w - r, d); s.lineTo(x + r, d); s.quadraticCurveTo(x, d, x, d - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y); return s; };
  const lay = (s, h, y, m) => { const g = put(WORLD, new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: h > .02, bevelSize: .008, bevelThickness: .008, bevelSegments: 3, curveSegments: 16 }), m); g.rotation.x = -Math.PI / 2; g.position.set(TRAY[0], y, TRAY[1]); return g; };
  const plastic = std(0x17191d, 0, .5); lay(round(.66, .5, .1), .003, .001, plastic);
  const lip = round(.68, .52, .12); lip.holes.push(round(.64, .48, .09)); lay(lip, .045, .008, plastic);
  for (const x of slots) for (const [dx, dz, w, d] of [[-.12, 0, .022, .8], [.12, 0, .022, .8], [0, -.39, .262, .022], [0, .39, .262, .022]]) block(WORLD, tape, x + dx, .006, TRAY[1] + dz, w, .003, d, false);

  /* ---------- run ---------- */
  let cw = 0, ch = 0, on = false, raf = 0, last = 0, t = 1.2, lookX = .1;
  function size() {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || (w === cw && h === ch)) return;
    cw = w; ch = h; gl.setPixelRatio(Math.min(3, Math.max(2, (devicePixelRatio || 1) * 1.25))); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
  }
  function draw(dt) {
    size(); const w = Math.min(t, WORK), tip = pose(w);
    part.forEach((g, i) => { g.matrix.fromArray(M, i * 16); g.matrixWorldNeedsUpdate = true; });
    // the camera follows the hand
    const wide = cam.aspect > .6, aim = wide ? .2 + (tip[0] - .42) * .66 : tip[0] - .1;
    lookX += (aim - lookX) * Math.min(1, dt * 2.6);
    const near = wide ? 4.3 : 5.1;
    cam.position.set(lookX - 1.35 + Math.sin(t * .25) * .15, 1.35, near); cam.lookAt(lookX, .72, 0);
    gl.render(scene, cam);
  }
  const loop = now => { const dt = Math.min((now - last) / 1000, .05); last = now; t += dt; if (t > WORK + 1) t = 0; draw(dt); raf = on ? requestAnimationFrame(loop) : 0; };
  if (still) t = 4.4; draw(1);
  return {
    start() { if (on) return; on = true; if (still) return draw(1); last = performance.now(); if (!raf) raf = requestAnimationFrame(loop); },
    stop() { on = false; }
  };
}
