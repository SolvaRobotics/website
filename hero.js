/* Hero background: the silver ribbon from the Silver Flow template. The ribbon sways slowly, light travels along the metal,
   and a warm glint follows the pointer. Plain WebGL, no libraries. Without WebGL, or with reduced motion, the picture stays still. */
{
const canvas = document.getElementById('scene'), hero = canvas.parentElement, picture = document.getElementById('ribbon');
const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
const vs = 'attribute vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }';
const fs = `precision highp float;
uniform sampler2D img; uniform vec2 size, scale, shift, mouse; uniform float t, near;
void main(){
  vec2 s = vec2(gl_FragCoord.x, size.y - gl_FragCoord.y) / size, uv = s * scale + shift;
  // slow, wide waves; the edges of the picture stay in place
  float hold = smoothstep(0., .1, uv.x) * smoothstep(1., .9, uv.x) * smoothstep(0., .12, uv.y) * smoothstep(1., .88, uv.y);
  vec2 q = uv;
  q.x += hold * (.011 * sin(uv.y * 5.2 + t * .55) + .005 * sin(uv.y * 9. - t * .8 + uv.x * 4.));
  q.y += hold * (.013 * sin(uv.x * 6.1 - t * .47) + .005 * sin(uv.x * 11. + t * .7));
  vec3 c = texture2D(img, q).rgb;
  float l = dot(c, vec3(.3, .55, .15)), metal = smoothstep(.38, .75, uv.x + .25 * uv.y);
  // a band of light that runs along the ribbon
  float along = uv.x * .8 - uv.y * 1.15, band = pow(.5 + .5 * sin(along * 5. + t * .6 + l * 1.6), 6.);
  c += c * (1. - c * .55) * band * metal * .42;
  vec2 d = (s - mouse) * vec2(size.x / size.y, 1.);
  c += vec3(1., .93, .8) * l * exp(-dot(d, d) * 9.) * near * .38;
  c += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5) / 255.; // no visible steps in the soft greys
  gl_FragColor = vec4(c, 1.);
}`;

function start() {
  const gl = canvas.getContext('webgl', { antialias: false }); if (!gl) return;
  const pr = gl.createProgram();
  for (const [type, src] of [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]]) {
    const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s));
    gl.attachShader(pr, s);
  }
  gl.bindAttribLocation(pr, 0, 'p'); gl.linkProgram(pr);
  if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
  gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture());
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, picture);
  for (const [k, v] of [[gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE], [gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
  const U = Object.fromEntries(['size', 'scale', 'shift', 'mouse', 't', 'near'].map(n => [n, gl.getUniformLocation(pr, n)]));

  let mx = .75, my = .45, sx = mx, sy = my, near = 0, want = 0, clock = 0, last = 0, raf = 0, on = false;
  const draw = () => {
    sx += (mx - sx) * .08; sy += (my - sy) * .08; near += (want - near) * .05;
    gl.uniform1f(U.t, clock); gl.uniform1f(U.near, near); gl.uniform2f(U.mouse, sx, sy); gl.drawArrays(gl.TRIANGLES, 0, 3);
  };
  // same crop as the picture underneath (object-fit: cover and its object-position)
  const fit = () => {
    const W = picture.clientWidth, H = picture.clientHeight, r = Math.min(devicePixelRatio || 1, 2), k = Math.max(W / picture.naturalWidth, H / picture.naturalHeight);
    const [x, y] = getComputedStyle(picture).objectPosition.split(' ').map(v => parseFloat(v) / 100), a = W / picture.naturalWidth / k, b = H / picture.naturalHeight / k;
    canvas.width = Math.round(W * r); canvas.height = Math.round(H * r); gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(U.size, canvas.width, canvas.height); gl.uniform2f(U.scale, a, b); gl.uniform2f(U.shift, (1 - a) * x, (1 - b) * y); draw();
  };
  new ResizeObserver(fit).observe(picture); fit();
  hero.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); mx = (e.clientX - r.left) / r.width; my = (e.clientY - r.top) / r.height; want = e.pointerType === 'touch' ? 0 : 1; });
  hero.addEventListener('pointerleave', () => { want = 0; });
  const loop = now => { clock += Math.min(now - last, 50) / 1000; last = now; draw(); raf = on ? requestAnimationFrame(loop) : 0; };
  new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }).observe(hero);
}
if (!still) picture.decode().then(start).catch(e => console.error('Hero animation unavailable:', e));
}
