// WebGL2 の描画 (地形・模型・半透明)
const VS = `#version 300 es
layout(location=0) in vec3 aPos; layout(location=1) in vec2 aUV; layout(location=2) in float aL;
uniform mat4 uVP, uM; uniform vec3 uCam; uniform vec2 uWave;
out vec2 vUV; out float vL; out float vD;
void main(){ vec3 p = aPos;
  // 旗がはためく: ポールから離れるほど大きく波打つ
  if (uWave.y > 0.0) { float k = max(p.x - 0.05, 0.0); p.z += sin(p.x * 2.6 - uWave.x * 3.4 + p.y * 0.9) * uWave.y * k + sin(p.x * 5.3 - uWave.x * 5.1) * uWave.y * 0.25 * k; }
  vec4 w = uM * vec4(p,1.0); gl_Position = uVP * w; vUV = aUV; vL = aL; vD = length(w.xyz - uCam); }`;
const FS = `#version 300 es
precision highp float;
in vec2 vUV; in float vL; in float vD;
uniform sampler2D uT; uniform vec3 uFog; uniform vec2 uFogR; uniform float uSun, uA, uCut; uniform vec4 uTint, uPaint;
out vec4 o;
void main(){ vec4 c = texture(uT, vUV); if (c.a < uCut) discard;
  vec3 base = c.rgb;
  // 染料で塗った色: 元の絵の明るさ (木目など) を残して色だけ置きかえる
  if (uPaint.a > 0.0) { float l = dot(base, vec3(0.3, 0.59, 0.11)); base = mix(base, uPaint.rgb * (0.2 + l * 1.15), uPaint.a); }
  vec3 col = base * (vL * uSun);
  col = mix(col, uTint.rgb, uTint.a);
  float f = clamp((vD - uFogR.x) / (uFogR.y - uFogR.x), 0.0, 1.0);
  o = vec4(mix(col, uFog, f*f), c.a * uA); }`;

export class GL {
  constructor(cv) {
    const g = cv.getContext("webgl2", { antialias: false, alpha: false, powerPreference: "high-performance" });
    if (!g) throw new Error("WebGL2 が使えません");
    this.g = g; this.cv = cv;
    const sh = (t, s) => { const o = g.createShader(t); g.shaderSource(o, s); g.compileShader(o); if (!g.getShaderParameter(o, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(o)); return o; };
    const p = g.createProgram(); g.attachShader(p, sh(g.VERTEX_SHADER, VS)); g.attachShader(p, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(p);
    if (!g.getProgramParameter(p, g.LINK_STATUS)) throw new Error(g.getProgramInfoLog(p));
    this.p = p; g.useProgram(p);
    this.u = {}; for (const n of ["uVP", "uM", "uCam", "uT", "uFog", "uFogR", "uSun", "uA", "uCut", "uTint", "uPaint", "uWave"]) this.u[n] = g.getUniformLocation(p, n);
    g.uniform1i(this.u.uT, 0);
    g.enable(g.DEPTH_TEST); g.disable(g.CULL_FACE);
    this.I = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    this.white = this.texFromPixels(1, 1, new Uint8Array([255, 255, 255, 255]));
    this.tint = [0, 0, 0, 0]; this.alpha = 1;
  }
  resize() {
    const d = Math.min(devicePixelRatio || 1, 2) * (this.scale || 1);
    const w = Math.floor(this.cv.clientWidth * d), h = Math.floor(this.cv.clientHeight * d);
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; }
    this.g.viewport(0, 0, w, h);
    return [w, h];
  }
  mesh(data) {   // data: Float32Array [x,y,z,u,v,l]*
    const g = this.g, vao = g.createVertexArray(), buf = g.createBuffer();
    g.bindVertexArray(vao); g.bindBuffer(g.ARRAY_BUFFER, buf); g.bufferData(g.ARRAY_BUFFER, data, g.STATIC_DRAW);
    g.enableVertexAttribArray(0); g.vertexAttribPointer(0, 3, g.FLOAT, false, 24, 0);
    g.enableVertexAttribArray(1); g.vertexAttribPointer(1, 2, g.FLOAT, false, 24, 12);
    g.enableVertexAttribArray(2); g.vertexAttribPointer(2, 1, g.FLOAT, false, 24, 20);
    g.bindVertexArray(null);
    return { vao, buf, n: data.length / 6 };
  }
  free(m) { if (!m) return; this.g.deleteBuffer(m.buf); this.g.deleteVertexArray(m.vao); }
  texFromPixels(w, h, px) {
    const g = this.g, t = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, w, h, 0, g.RGBA, g.UNSIGNED_BYTE, px);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    return t;
  }
  texFromImage(img, repeat = false) {
    const g = this.g, t = g.createTexture();
    g.bindTexture(g.TEXTURE_2D, t); g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, img);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.NEAREST); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MAG_FILTER, g.NEAREST);
    const wr = repeat ? g.REPEAT : g.CLAMP_TO_EDGE;
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, wr); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, wr);
    return t;
  }
  begin(vp, cam, fog, fogR, sun, sky) {
    const g = this.g;
    g.clearColor(sky[0], sky[1], sky[2], 1); g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    this.st = [vp, cam, fog, fogR, sun];
    this.use(true);
    g.disable(g.BLEND); g.depthMask(true);
  }
  use(force) {
    const g = this.g;
    if (!force && this.cur === this.p) return;
    const [vp, cam, fog, fogR, sun] = this.st;
    g.useProgram(this.p); this.cur = this.p;
    g.uniformMatrix4fv(this.u.uVP, false, vp); g.uniform3fv(this.u.uCam, cam);
    g.uniform3fv(this.u.uFog, fog); g.uniform2fv(this.u.uFogR, fogR); g.uniform1f(this.u.uSun, sun);
    g.uniform1f(this.u.uA, 1); g.uniform1f(this.u.uCut, 0.5); g.uniform4fv(this.u.uTint, [0, 0, 0, 0]); g.uniform4fv(this.u.uPaint, [0, 0, 0, 0]); g.uniform2fv(this.u.uWave, [0, 0]);
  }
  draw(m, tex, M, opt) {
    if (!m || !m.n) return;
    const g = this.g; this.use();
    g.activeTexture(g.TEXTURE0); g.bindTexture(g.TEXTURE_2D, tex || this.white);
    g.uniformMatrix4fv(this.u.uM, false, M || this.I);
    if (opt) {
      if (opt.tint) g.uniform4fv(this.u.uTint, opt.tint);
      if (opt.alpha != null) g.uniform1f(this.u.uA, opt.alpha);
      if (opt.cut != null) g.uniform1f(this.u.uCut, opt.cut);
      if (opt.paint) g.uniform4fv(this.u.uPaint, opt.paint);
      if (opt.wave) g.uniform2fv(this.u.uWave, opt.wave);
    }
    g.bindVertexArray(m.vao); g.drawArrays(g.TRIANGLES, 0, m.n);
    if (opt) { g.uniform4fv(this.u.uTint, [0, 0, 0, 0]); g.uniform1f(this.u.uA, 1); g.uniform1f(this.u.uCut, 0.5); g.uniform4fv(this.u.uPaint, [0, 0, 0, 0]); g.uniform2fv(this.u.uWave, [0, 0]); }
  }
  blend(on) { const g = this.g; if (on) { g.enable(g.BLEND); g.blendFunc(g.SRC_ALPHA, g.ONE_MINUS_SRC_ALPHA); g.depthMask(false); } else { g.disable(g.BLEND); g.depthMask(true); } }
}

// ---- 行列 ----
export const M4 = {
  persp(fov, asp, n, f) { const t = 1 / Math.tan(fov / 2), r = new Float32Array(16); r[0] = t / asp; r[5] = t; r[10] = (f + n) / (n - f); r[11] = -1; r[14] = (2 * f * n) / (n - f); return r; },
  view(eye, yaw, pitch) {   // yaw: 0 で +z を向く
    const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(pitch), sp = Math.sin(pitch);
    const fx = sy * cp, fy = sp, fz = cy * cp;   // 前
    const rx = -cy, rz = sy;                      // 右 (前×上)
    const u = [-(fy * sy), cp, -(fy * cy)];
    const r = new Float32Array(16);
    r[0] = rx; r[4] = 0; r[8] = rz;
    r[1] = u[0]; r[5] = u[1]; r[9] = u[2];
    r[2] = -fx; r[6] = -fy; r[10] = -fz;
    r[12] = -(rx * eye[0] + rz * eye[2]); r[13] = -(u[0] * eye[0] + u[1] * eye[1] + u[2] * eye[2]); r[14] = fx * eye[0] + fy * eye[1] + fz * eye[2];
    r[15] = 1;
    return r;
  },
  mul(a, b) { const r = new Float32Array(16); for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) r[j * 4 + i] = a[i] * b[j * 4] + a[4 + i] * b[j * 4 + 1] + a[8 + i] * b[j * 4 + 2] + a[12 + i] * b[j * 4 + 3]; return r; },
  // 位置・向き(yaw)・大きさ。模型は統合版の空間なので z を反転
  ent(x, y, z, yaw, s, pitch = 0, roll = 0) {
    const c = Math.cos(yaw), si = Math.sin(yaw);
    let m = new Float32Array([c * s, 0, -si * s, 0, 0, s, 0, 0, si * s, 0, c * s, 0, x, y, z, 1]);
    if (pitch || roll) {
      const cp = Math.cos(pitch), sp = Math.sin(pitch), cr = Math.cos(roll), sr = Math.sin(roll);
      const P = new Float32Array([1, 0, 0, 0, 0, cp, sp, 0, 0, -sp, cp, 0, 0, 0, 0, 1]);
      const R = new Float32Array([cr, sr, 0, 0, -sr, cr, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
      m = M4.mul(M4.mul(m, P), R);
    }
    const F = new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, -1, 0, 0, 0, 0, 1]);
    return M4.mul(m, F);
  },
};
