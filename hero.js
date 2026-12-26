/* Hero background: thousands of flashing lights stream across the whole width, meet at one point and spread out again,
   over a field of dots with ripples. Plain WebGL, no libraries. */
{
const canvas = document.getElementById('scene'), hero = canvas.parentElement;
const gl = canvas.getContext('webgl', { antialias: false, alpha: true, premultipliedAlpha: false });
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Each light: a, b, c (its place), then four random numbers. c is 1 in the stream and 0 in the field.
const vs = `
attribute vec3 p; attribute vec4 k;
uniform vec2 meet; uniform float t, px, aspect, wide;
varying vec4 c;
void main(){
  vec2 q; vec3 col; float a, size, flash = pow(max(0., sin(t * (.7 + 1.5 * k.z) + k.w * 40.)), 14.);
  if (p.z > .5) {
    float f = fract(p.x + t * (.018 + .03 * k.x)), x = mix(-1.15, 1.15, f), d = (x - meet.x) / (x < meet.x ? 1.15 + meet.x : 1.15 - meet.x);
    float open = .035 + .8 * smoothstep(0., 1.05, abs(d)) * mix(.62, 1., wide);
    q = vec2(x, meet.y + p.y * open + sin(x * 3.1 + p.y * 2.4 + t * .32) * .11 * (.25 + abs(d)) + (k.y - .5) * .075 * (.4 + abs(d)));
    col = mix(vec3(.16,.44,1.), vec3(.66,.85,1.), k.x * k.x);
    a = .62 + .38 * k.y; size = 2.1 + 2.6 * k.z * k.z;
  } else {
    float z = p.y, w = sin(p.x * 1.1 + t * .7) * .05 + sin(z * 1.7 - t * .9) * .05;
    float r = length(vec2(p.x - meet.x * aspect * z * .5, (z - 2.6) * 1.6)), hit = mod(t, 5.), v = (r - hit * 2.2) * 2., ring = exp(-v * v) * exp(-hit * .4);
    q = vec2(p.x / z / aspect * 2., -.18 - (.92 - w - ring * .1) / z);
    col = mix(vec3(.22,.46,.98), vec3(.74,.89,1.), ring); a = smoothstep(9., 2.5, z) * (.8 + ring * .2); size = (1.5 + 3.2 / z) * (1. + ring * .5);
  }
  // quieter behind the words
  float words = wide > .5 ? smoothstep(.3, -.15, q.x) * smoothstep(.62, .3, abs(q.y)) : smoothstep(-.12, .1, q.y);
  a *= 1. - words * .72; flash *= 1. - words * .8;
  gl_Position = vec4(q, 0., 1.); gl_PointSize = (size + flash * 5.) * px; c = vec4(mix(col, vec3(1.), flash), min(1., a + flash));
}`;
const fs = `precision mediump float; varying vec4 c;
void main(){ float d = length(gl_PointCoord - .5); gl_FragColor = vec4(c.rgb, c.a * smoothstep(.5, .34, d)); }`;

function program() {
  const pr = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(pr, s);
  }
  gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr); return pr;
}

function start() {
  const pr = program(), U = Object.fromEntries(['meet', 't', 'px', 'aspect', 'wide'].map(n => [n, gl.getUniformLocation(pr, n)]));
  const data = [], R = Math.random, LANES = 15, put = (...p) => data.push(...p, R(), R(), R(), R());
  for (let z = 1; z < 9; z *= 1.055) for (let x = -11; x <= 11; x += .19) if (Math.abs(x) < z * 1.5 + .3) put(x, z, 0);
  for (let i = 0; i < 5200; i++) put(R(), (i % LANES) / (LANES - 1) * 2 - 1, 1);
  const count = data.length / 7;
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(data), gl.STATIC_DRAW);
  for (const [n, size, off] of [['p', 3, 0], ['k', 4, 12]]) { const l = gl.getAttribLocation(pr, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, size, gl.FLOAT, false, 28, off); }
  gl.enable(gl.BLEND); gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.clearColor(0, 0, 0, 0);

  let wide = true, mx = 0, my = 0, sx = 0, sy = 0;
  function size() {
    const W = hero.clientWidth, H = hero.clientHeight, r = Math.min(devicePixelRatio || 1, 2); wide = innerWidth > 820;
    canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform1f(U.px, r * (wide ? 1 : .85)); gl.uniform1f(U.aspect, W / H); gl.uniform1f(U.wide, wide ? 1 : 0);
  }
  function frame(t) {
    sx += (mx - sx) * .04; sy += (my - sy) * .04;
    gl.uniform1f(U.t, t); gl.uniform2f(U.meet, (wide ? .42 : .1) + Math.sin(t * .17) * .06 + sx * .08, (wide ? .12 : -.4) + Math.sin(t * .23) * .05 - sy * .08);
    gl.clear(gl.COLOR_BUFFER_BIT); gl.drawArrays(gl.POINTS, 0, count);
  }
  size(); addEventListener('resize', () => { size(); if (still) frame(6); });
  if (still) return frame(6);
  hero.addEventListener('pointermove', e => { mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1; });
  let on = true, raf = 0, clock = 6, last = performance.now();
  const loop = now => { clock += Math.min(now - last, 50) / 1000; last = now; frame(clock); raf = on ? requestAnimationFrame(loop) : 0; };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }).observe(hero);
}
try { if (gl) start(); } catch (e) { console.error('Hero animation unavailable:', e); }
}
