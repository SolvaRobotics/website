/* Liquid silver ribbons behind the sections below the front page. Each ribbon is one wide polished leaf with thinner leaves beside it,
   like the ribbon on the front page, and it keeps moving slowly. Plain WebGL, no libraries. Only the sections on screen are drawn. */
{
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
// Per section: up to two ribbons as [distance from the top, or from the bottom when 'low', slope, wave height, waves, start, thickness],
// all relative to the width. A ribbon given to two neighbouring sections flows across the line between them.
// stacked: its ribbon, from the bottom, when the picture sits below the words.
// tone: 0 dark metal, 1 bright silver, above 1 lighter still, for white sections. from: where it fades in, left to right. calm: how much it fades behind the words in the middle.
const DOWN = [-.02, -.08, .034, 4.6, .4, .1], ACROSS = [-.02, .07, .036, 4.3, 3.4, .095];
const SETS = {
  platform: { a: DOWN, low: 1, tone: 1.42 },
  job: { a: DOWN, tone: 1.42 },
  same: { a: ACROSS, low: 1, tone: 1 },
  uses: { a: ACROSS, tone: 1 },
  now: { a: [.2, -.12, .07, 4.2, 3.6, .13], tone: .6, from: [.42, .68], stacked: [-.4, -.12, .07, 4.2, 3.6, .15] },
  demo: { a: [-.085, -.03, .028, 4.8, 1, .085], low: 1, tone: 1.42 },
  contact: { a: [-.05, -.2, .08, 4.4, .6, .16], low: 1, b: [-.015, -.12, .042, 4.4, 3.5, .105], tone: 1, calm: .97 }
};
const vs = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
const fs = `precision highp float;
uniform vec2 size; uniform vec2 from; uniform float t, tone, calm, A[6], B[6], two, low, leaves;
// what the polished metal reflects: a dark studio with soft lamps
float room(float a){
  float s = sin(a), l = .2 + .5 * smoothstep(-.7, .9, s);
  l += .55 * smoothstep(.55, .98, s); l -= .3 * smoothstep(.35, .9, sin(a * 2. + 1.1)) * (1. - smoothstep(.6, 1., s));
  return l;
}
// colour and cover of one ribbon
vec4 ribbon(vec2 q, float slope, float amp, float k, float start, float thick, float dir){
  float x = q.x, w1 = x * k + start + t * .16 * dir, w2 = x * k * 1.9 - t * .11 * dir + start * 2.;
  float y = q.y - slope * (x - .5) - amp * (sin(w1) + .3 * sin(w2));
  float d = slope + amp * k * (cos(w1) + .57 * cos(w2));
  y /= sqrt(1. + d * d);                                              // even thickness on the slopes
  float wide = thick * (.72 + .42 * sin(w1 * .8 + 1.4 + start)), s = y / wide + .5, px = 1.3 / size.x / wide;
  float cover = smoothstep(-px, px, s) * smoothstep(1. + px, 1. - px, s); if (cover <= 0.) return vec4(0.);
  float big = .4, n, l, pw;
  if (s < big) { n = 0.; l = s / big; pw = px / big; } else { float g = (s - big) / (1. - big) * leaves; n = 1. + floor(g); l = fract(g); pw = px * leaves / (1. - big); }
  float bend = atan(d) * 2.6 + x * 3.2 * dir + t * .22, a = bend + (n < .5 ? (l - .5) * 1.7 : (l - .5) * 2.6 + n * .42);
  float v = room(a);
  v *= mix(1., .5, smoothstep(.5, 1., l) * step(.5, n));               // each thin leaf falls into the shadow of the next
  v += .3 * pow(.5 + .5 * sin(x * 5.5 - t * .5 * dir + s * 1.2), 10.); // light that runs along the metal
  vec3 c = mix(vec3(.1, .102, .112), vec3(.97, .972, .98), clamp(v, 0., 1.1));
  float rim = max(smoothstep(pw * 2.6, pw * .6, l), smoothstep(1. - pw * 1.4, 1., l) * step(.5, n) * .5); // champagne edge light
  c = mix(c, vec3(1., .945, .85), rim * .75);
  return vec4(c, cover);
}
void main(){
  vec2 u = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size; float r = size.y / size.x;
  vec4 a = ribbon(vec2(u.x, (low > .5 ? u.y - 1. : u.y) * r - A[0]), A[1], A[2], A[3], A[4], A[5], 1.), b = vec4(0.);
  if (two > .5) b = ribbon(vec2(u.x, u.y * r - B[0]), B[1], B[2], B[3], B[4], B[5], -1.);
  vec4 c = a.a >= b.a ? a : b;
  c.rgb = tone > 1. ? pow(c.rgb, vec3(2. - tone)) : mix(c.rgb * .52 + .05, c.rgb, tone);
  vec2 m = (u - .5) * vec2(2., 2.3); c.a *= smoothstep(from.x, from.y, u.x) * (1. - calm * smoothstep(1.35, .85, length(m)));
  gl_FragColor = vec4(c.rgb * c.a, c.a);
}`;
function start(canvas, set) {
  const gl = canvas.getContext('webgl', { antialias: false, premultipliedAlpha: true }), box = canvas.parentElement; if (!gl) return;
  const pr = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(pr, s);
  }
  gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr)); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), size = U('size'), time = U('t');
  gl.uniform1f(U('tone'), set.tone); gl.uniform1f(U('calm'), set.calm || 0); gl.uniform1f(U('two'), set.b ? 1 : 0);
  const A = U('A'), B = U('B'), leaves = U('leaves'), low = U('low'), from = U('from');
  let raf = 0, on = false;
  const draw = () => { gl.uniform1f(time, still ? 5 : performance.now() / 1000 + 5); // one clock, so that shared ribbons meet
    gl.drawArrays(gl.TRIANGLES, 0, 3); };
  const fit = () => {
    const r = Math.min(devicePixelRatio || 1, 2, 2600 / box.clientWidth); canvas.width = Math.round(box.clientWidth * r); canvas.height = Math.round(box.clientHeight * r);
    gl.viewport(0, 0, canvas.width, canvas.height);
    // on phones the ribbons are bolder, with fewer leaves
    const phone = box.clientWidth < 700, big = l => l.map((v, i) => phone && i !== 3 && i !== 4 ? v * 1.6 : v);
    const under = set.stacked && innerWidth <= 1000; gl.uniform1f(low, set.low || under ? 1 : 0); gl.uniform2f(from, ...(under ? [-2, -1] : set.from || [-2, -1]));
    gl.uniform1fv(A, under ? set.stacked : big(set.a)); gl.uniform1fv(B, big(set.b || set.a)); gl.uniform1f(leaves, phone ? 5 : 7); gl.uniform2f(size, canvas.width, canvas.height); draw();
  };
  new ResizeObserver(fit).observe(box); fit();
  if (still) return;
  const loop = () => { draw(); raf = on ? requestAnimationFrame(loop) : 0; };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf) raf = requestAnimationFrame(loop); }).observe(box);
}
for (const canvas of document.querySelectorAll('canvas[data-metal]')) try { start(canvas, SETS[canvas.dataset.metal]); } catch (e) { console.error('Metal background unavailable:', e); }
}
