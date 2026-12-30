// Satellitenkugel per WebGL2: zeichnet Meer (oben) und Land (unten) in eine Hilfsfläche, die der Globus übernimmt.
const VS = `#version 300 es
in vec2 p; void main(){ gl_Position = vec4(p, 0., 1.); }`;
const FS = `#version 300 es
precision highp float;
uniform sampler2D tex; uniform vec2 off, center; uniform float R, lod, land, plain; uniform mat3 M;
out vec4 o;
void main(){
  vec2 q = vec2(gl_FragCoord.x - off.x - center.x, gl_FragCoord.y - off.y - center.y) / R;
  float r2 = dot(q, q); if (r2 > 1.03) discard;
  if (r2 > .9995) { q *= .9997 / sqrt(r2); r2 = dot(q, q); }
  vec3 n = vec3(q, sqrt(max(0., 1. - r2)));
  vec3 w = n * M;
  vec2 uv = vec2(atan(w.y, w.x) / 6.28318531 + .5, acos(clamp(w.z, -1., 1.)) / 3.14159265);
  vec3 c = textureLod(tex, uv, lod).rgb;
  vec3 L = normalize(vec3(-.45, .55, .75));
  float d = max(0., dot(n, L)), rim = pow(1. - n.z, 2.6);
  if (plain > .5) { // grafische Karte: ruhige Flächen, Relief und Tiefe nur angedeutet
    vec3 g = vec3(.33);
    if (land > .5) {
      float h = dot(textureLod(tex, uv, lod).rgb - textureLod(tex, uv, lod + 4.).rgb, g);
      c = vec3(.905, .938, .918) * (1. + clamp(h * .36, -.05, .03));
    } else {
      float v = dot(textureLod(tex, uv, lod + 1.5).rgb, g);
      float b = smoothstep(.17, .2, v) * .34 + smoothstep(.29, .32, v) * .33 + smoothstep(.41, .44, v) * .33;
      c = mix(vec3(.075, .655, .659), vec3(.45, .82, .81), b);
    }
    c *= .9 + .13 * d; c = mix(c, vec3(.88, .97, .96), rim * .45);
    o = vec4(c, 1.); return;
  }
  if (land > .5) {
    // Relief aus Helligkeitsunterschieden leicht verstärken
    float e = 1.4 / 4096.; vec3 g = vec3(.33);
    float h = dot(textureLod(tex, uv + vec2(-e, -e), lod).rgb - textureLod(tex, uv + vec2(e, e), lod).rgb, g);
    c *= 1. + clamp(h * 1.6, -.22, .22);
    c = c * (.62 + .58 * d);
  } else {
    c = mix(c, vec3(.13, .95, .96) * dot(c, vec3(.3, .4, .3)) * 1.35, .62); // Meer ins Türkis der Palette
    c = c * (.66 + .62 * d);
    float s = max(0., dot(reflect(-L, n), vec3(0., 0., 1.)));
    c += vec3(.55, .8, 1.) * (pow(s, 26.) * .2 + pow(s, 5.) * .07);
  }
  c = mix(c, vec3(.72, .95, .94), rim * .6);
  o = vec4(c, 1.);
}`;

export class Earth {
  constructor(onReady) {
    this.canvas = document.createElement('canvas'); this.onReady = onReady; this.ready = false; this.img = {};
    this.canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); this.ready = false; this.onReady(); });
    this.canvas.addEventListener('webglcontextrestored', () => this.#init());
    const load = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => ok(i); i.onerror = no; i.src = src; });
    Promise.all([load('./ocean.jpg'), load('./land.jpg')]).then(([a, b]) => { this.img = { a, b }; this.#init(); }).catch(() => { /* ohne Bild bleibt die schlichte Karte */ });
  }
  #init() {
    const gl = this.gl = this.canvas.getContext('webgl2', { alpha: true, antialias: false, premultipliedAlpha: true, preserveDrawingBuffer: true });
    if (!gl) return;
    const sh = (t, s) => { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(x)); return x; };
    const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    const a = gl.getAttribLocation(p, 'p'); gl.enableVertexAttribArray(a); gl.vertexAttribPointer(a, 2, gl.FLOAT, false, 0, 0);
    this.u = Object.fromEntries(['off', 'center', 'R', 'lod', 'land', 'plain', 'M'].map(n => [n, gl.getUniformLocation(p, n)]));
    this.tex = [this.img.a, this.img.b].map(img => {
      const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB8, gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      return { t, w: img.naturalWidth };
    });
    gl.enable(gl.SCISSOR_TEST); this.ready = true; this.onReady();
  }
  // m: Drehmatrix des Globus (zeilenweise x, y, z)
  render(W, H, cy, R, m, scale, plain) {
    const gl = this.gl, w = Math.round(W * scale), h = Math.round(H * scale);
    if (this.canvas.width !== w || this.canvas.height !== h * 2) { this.canvas.width = w; this.canvas.height = h * 2; }
    this.w = w; this.h = h;
    gl.uniform2f(this.u.center, w / 2, h - cy * scale); gl.uniform1f(this.u.R, R * scale); gl.uniform1f(this.u.plain, plain ? 1 : 0);
    gl.uniformMatrix3fv(this.u.M, false, [m[0], m[3], m[6], m[1], m[4], m[7], m[2], m[5], m[8]]);
    for (const k of [0, 1]) { // Meer liegt oben in der Fläche, Land unten
      const y = k ? 0 : h; gl.viewport(0, y, w, h); gl.scissor(0, y, w, h); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT);
      gl.bindTexture(gl.TEXTURE_2D, this.tex[k].t); gl.uniform2f(this.u.off, 0, y); gl.uniform1f(this.u.land, k);
      gl.uniform1f(this.u.lod, Math.max(0, Math.log2(this.tex[k].w / (6.283 * R * scale)))); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  }
  blit(ctx, k, W, H) { ctx.drawImage(this.canvas, 0, k ? this.h : 0, this.w, this.h, 0, 0, W, H); }
}
