/* Closing section: slow sweeps of blue, grainy light behind the last words. Plain WebGL, no libraries. */
{
const canvas = document.getElementById('glow'), box = canvas.parentElement;
const gl = canvas.getContext('webgl', { antialias: false });
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const vs = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
const fs = `precision highp float; uniform vec2 size; uniform float t, dots;
float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
// light along the edge of a circle: crisp on the outside, fading towards the inside
float sweep(vec2 q, vec2 c, float r, float soft, float from, float span){
  float d = r - length(q - c), a = atan(q.y - c.y, q.x - c.x) - from; a = abs(mod(a + 3.14159, 6.28318) - 3.14159);
  return smoothstep(-.012, .012, d) * exp(-max(d, 0.) / soft) * exp(-a * a / (span * span));
}
void main(){
  vec2 q = (gl_FragCoord.xy - .5 * size) / min(size.y, size.x * .62);
  float w = size.x / min(size.y, size.x * .62) * .5;
  float a = sweep(q, vec2(w * .5, 1.02) + .04 * vec2(sin(t * .21), cos(t * .17)), 1.12, .17, 3.75 + .22 * sin(t * .13), .5);
  float b = sweep(q, vec2(-.05, -1.5) + .05 * vec2(cos(t * .15), sin(t * .19)), 1.2, .13, 1.5 + .28 * sin(t * .11), .42);
  float c = sweep(q, vec2(w + .32, .3) + .03 * vec2(sin(t * .16), cos(t * .2)), .62, .2, 3.1 + .3 * sin(t * .14), .8);
  float d = sweep(q, vec2(-w - .3, .5) + .03 * vec2(cos(t * .18), sin(t * .12)), .66, .12, -.35 + .3 * sin(t * .12), .6);
  float l = a * .75 + b + c * .9 + d * .7;
  l *= 1. - .62 * exp(-dot(q * vec2(1.05, 2.6), q * vec2(1.05, 2.6)) * 1.3); // calm behind the words
  vec3 col = mix(vec3(.016,.063,.133), vec3(.07,.24,.68), smoothstep(0., .45, l)); col = mix(col, vec3(.68,.86,1.), smoothstep(.35, 1.05, l));
  col += (hash(floor(gl_FragCoord.xy / dots) + fract(floor(t * 12.) * .137) * 91.) - .5) * (.035 + .13 * smoothstep(0., .5, l));
  gl_FragColor = vec4(col, 1.);
}`;
function start() {
  const pr = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(pr, s);
  }
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr); gl.useProgram(pr); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  const U = n => gl.getUniformLocation(pr, n), size = U('size'), time = U('t'), dots = U('dots');
  const draw = t => { gl.uniform1f(time, t); gl.drawArrays(gl.TRIANGLES, 0, 3); };
  let clock = 4, last = 0, raf = 0, on = false;
  const fit = () => {
    const r = Math.min(devicePixelRatio || 1, 2); canvas.width = Math.round(box.clientWidth * r); canvas.height = Math.round(box.clientHeight * r);
    gl.viewport(0, 0, canvas.width, canvas.height); gl.uniform2f(size, canvas.width, canvas.height); gl.uniform1f(dots, r); draw(clock);
  };
  new ResizeObserver(fit).observe(box); fit();
  if (still) return;
  const loop = now => { clock += Math.min(now - last, 50) / 1000; last = now; draw(clock); raf = on ? requestAnimationFrame(loop) : 0; };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }).observe(box);
}
try { if (gl) start(); } catch (e) { console.error('Closing animation unavailable:', e); }
}
