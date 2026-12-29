'use strict';
// 坐标沿用 Blender 世界坐标，单位米。正 X 向校门，正 Y 向崇实楼，Z 向上。
const $ = (s) => document.getElementById(s),
  D = document,
  TAU = 2 * Math.PI,
  DEG = Math.PI / 180;
const clamp = (x, a, b) => Math.min(b, Math.max(x, a)),
  lerp = (a, b, t) => a + (b - a) * t;
const vAdd = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  vSub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const vMul = (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (v) => vMul(v, 1 / Math.max(1e-8, Math.sqrt(dot(v, v)))),
  len = (v) => Math.sqrt(dot(v, v));
const yaw2 = (dx, dy) => Math.atan2(dx, dy),
  angdiff = (a, b) => Math.atan2(Math.sin(a - b), Math.cos(a - b));
const viewDir = (yaw, pitch) => [
  Math.sin(yaw) * Math.cos(pitch),
  Math.cos(yaw) * Math.cos(pitch),
  Math.sin(pitch),
];
const toFrame = () => new Promise((r) => requestAnimationFrame(r));
// Mesh blocks and images have content-addressed URLs. Reuse them across releases;
// only fetch a new copy if a connection failed or a cached object was incomplete.
let received = 0;
function counted(size) {
  received = Math.max(0, received + size);
  if (!ready) {
    const f = Math.min(1, received / web.initial),
      percent = Math.floor(100 * f);
    if (!counted.done && counted.pct !== percent) {
      counted.pct = percent;
      statusLoad(
        '载入校园  ' + (received / 1e6).toFixed(1) + ' / ' + (web.initial / 1e6).toFixed(1) + ' MB',
        5 + f * 50,
      );
    }
  } else if (D.body.dataset.detail === 'loading') {
    const percent = clamp(
      Math.floor((100 * (received - web.initial)) / (web.bytes - web.initial)),
      0,
      99,
    );
    if (percent !== counted.previous) {
      $('streamState').textContent = '载入细节 ' + percent + '%';
      counted.previous = percent;
    }
  }
}
async function resource(chunk) {
  const [file, size] = chunk;
  for (let attempt = 0; attempt < 3; attempt++) {
    let got = 0,
      controller = new AbortController(),
      timeout;
    const touch = () => {
      clearTimeout(timeout);
      timeout = setTimeout(() => controller.abort(), 45000);
    };
    try {
      touch();
      const r = await fetch(file, {
        signal: controller.signal,
        cache: attempt ? 'reload' : 'force-cache',
        credentials: 'same-origin',
      });
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const data = new Uint8Array(size),
        stream = r.body.getReader();
      for (;;) {
        const { value, done } = await stream.read();
        if (done) break;
        touch();
        data.set(value, got);
        got += value.byteLength;
        counted(value.byteLength);
      }
      if (got !== size) throw new Error('资源不完整');
      return data;
    } catch (e) {
      counted(-got);
      controller.abort();
      if (attempt === 2) throw Error('模型资源未能完整载入，请检查网络后重试。' + e.message);
      await new Promise((r) => setTimeout(r, 350 * (attempt + 1)));
    } finally {
      clearTimeout(timeout);
    }
  }
}
const prefetched = new Map();
function preloadSurfaces() {
  const tasks = ['surface', 'ambient', 'pano', 'sun', 'path', 'shoots'];
  for (let k of tasks) {
    const p = resource(web.files[k]);
    prefetched.set(k, p);
    p.catch(() => {
      if (prefetched.get(k) === p) prefetched.delete(k);
    });
  }
  return Promise.allSettled([...prefetched.values()]);
}
async function popResource(key) {
  const p = prefetched.get(key) || resource(web.files[key]);
  prefetched.delete(key);
  return p;
}
async function inflate(chunk, key) {
  const r = new Blob([await (key ? popResource(key) : resource(chunk))])
    .stream()
    .pipeThrough(new DecompressionStream('gzip'));
  return new Response(r).arrayBuffer();
}
async function bitmap(key) {
  const bytes = await popResource(key);
  return createImageBitmap(new Blob([bytes], { type: 'image/webp' }), {
    colorSpaceConversion: 'none',
    premultiplyAlpha: 'none',
  });
}
async function batches(items, limit, work) {
  let next = 0,
    error;
  async function one() {
    while (!error && next < items.length) {
      try {
        await work(items[next++]);
      } catch (e) {
        error = e;
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, one));
  if (error) throw error;
}
async function decodeBlock(part, whole) {
  const n = part[3],
    bytes = new Uint8Array(await inflate(part));
  if (bytes.length !== n * 20) throw Error('当前网格与模型版本不匹配');
  const offset = whole ? part[2] * 20 : 0,
    stop = offset + bytes.length;
  const buf = whole || new Uint8Array(bytes.length);
  for (let attr = 0, j = 0; attr < 20; attr++) {
    let previous = 0;
    for (let p = offset + attr; p < stop; p += 20) buf[p] = previous += bytes[j++];
  }
  return buf;
}
async function unpack(key) {
  if (key !== 'vtx') return inflate(web.files[key], key);
  const buffer = new Uint8Array(db.first * 20);
  await batches(web.files.vtx, 4, async (part) => {
    await decodeBlock(part, buffer);
    await toFrame();
  });
  return buffer.buffer;
}
function rows(a, b, c, d) {
  return new Float32Array([
    a[0],
    b[0],
    c[0],
    d[0],
    a[1],
    b[1],
    c[1],
    d[1],
    a[2],
    b[2],
    c[2],
    d[2],
    a[3],
    b[3],
    c[3],
    d[3],
  ]);
}
function row(axis, eye) {
  return [...axis, -dot(axis, eye)];
}
function project(eye, front, right, up, fx, fy, near, far) {
  const z = row(vMul(front, (far + near) / (far - near)), eye);
  z[3] -= (2 * far * near) / (far - near);
  return rows(row(vMul(right, 1 / fx), eye), row(vMul(up, 1 / fy), eye), z, row(front, eye));
}
function sunlight(eye, sun, span) {
  const front = vMul(sun, -1),
    right = unit(cross(front, [0, 0, 1])),
    up = cross(right, front);
  return rows(
    row(vMul(right, 2 / span), eye),
    row(vMul(up, 2 / span), eye),
    row(vMul(front, 1 / 720), eye),
    [0, 0, 0, 1],
  );
}
function clipPlanes(m) {
  const a = [];
  for (let i = 0; i < 3; i++)
    for (let s of [-1, 1]) {
      let x = m[3] + s * m[i],
        y = m[7] + s * m[4 + i],
        z = m[11] + s * m[8 + i],
        w = m[15] + s * m[12 + i],
        q = 1 / Math.hypot(x, y, z);
      x *= q;
      y *= q;
      z *= q;
      w *= q;
      a.push([x, y, z, w, Math.abs(x), Math.abs(y), Math.abs(z)]);
    }
  return a;
}
function inBox(v, x, y, z, rx, ry, rz) {
  for (let j = 0; j < 6; j++) {
    let p = v[j];
    if (p[0] * x + p[1] * y + p[2] * z + p[3] + p[4] * rx + p[5] * ry + p[6] * rz < 0) return false;
  }
  return true;
}
class CampusRenderer {
  constructor(el) {
    let g = (this.gl = el.getContext('webgl2', {
      antialias: false,
      depth: true,
      stencil: false,
      alpha: false,
      powerPreference: 'high-performance',
      preserveDrawingBuffer: false,
    }));
    if (!g) throw Error('当前浏览器没有提供 WebGL 2。请用启用硬件加速的 Edge 或 Chrome 打开。');
    this.el = el;
    let d = g.getExtension('WEBGL_debug_renderer_info');
    this.adapter = d ? g.getParameter(d.UNMASKED_RENDERER_WEBGL) : 'WebGL 2';
    this.soft = /Swiftshader|software|llvmpipe|Basic Render/i.test(this.adapter);
    this.aniso = g.getExtension('EXT_texture_filter_anisotropic');
    this.multidraw = g.getExtension('WEBGL_multi_draw');
    this.isMobile = matchMedia('(pointer:coarse)').matches || Math.min(innerWidth, innerHeight) < 510;
    this.quality = 0;
    this.scale = this.soft ? 0.49 : this.isMobile ? 0.78 : 1.0;
    this.tex = [];
    this.targets = [];
    this.buffers = [];
    this.shadows = [];
    this.lightState = -1;
    this.nearCenter = null;
    this.w = this.h = 0;
    this.ratio = 1;
    this.resizeNeeded = true;
    this.frame = 0;
    this.tris = 0;
    this.programs = [];
  }
  make(v, f) {
    let g = this.gl,
      p = g.createProgram();
    for (let [typ, code] of [
      [g.VERTEX_SHADER, shaders[v]],
      [g.FRAGMENT_SHADER, shaders[f]],
    ]) {
      let sh = g.createShader(typ);
      g.shaderSource(sh, code);
      g.compileShader(sh);
      g.attachShader(p, sh);
    }
    g.linkProgram(p);
    this.programs.push(p);
    p.id = f;
    return p;
  }
  use(p) {
    this.p = p;
    this.gl.useProgram(p);
  }
  set(k, value) {
    let p = this.p,
      g = this.gl,
      u = p.locations[k];
    if (!u) return;
    switch (u.type) {
      case g.FLOAT:
        g.uniform1f(u.loc, value);
        break;
      case g.FLOAT_VEC2:
        g.uniform2fv(u.loc, value);
        break;
      case g.FLOAT_VEC3:
        g.uniform3fv(u.loc, value);
        break;
      case g.FLOAT_VEC4:
        g.uniform4fv(u.loc, value);
        break;
      case g.FLOAT_MAT4:
        g.uniformMatrix4fv(u.loc, false, value);
        break;
      default:
        g.uniform1i(u.loc, value);
    }
  }
  uniforms(kv) {
    for (let k in kv) this.set(k, kv[k]);
  }
  finishPrograms() {
    const g = this.gl;
    for (let p of this.programs) {
      if (!g.getProgramParameter(p, g.LINK_STATUS))
        throw Error(
          p.id +
            ' 着色器 ' +
            g.getProgramInfoLog(p) +
            ' ' +
            g
              .getAttachedShaders(p)
              .map((s) => g.getShaderInfoLog(s))
              .join(' '),
        );
      p.locations = Object.create(null);
      for (let i = 0, n = g.getProgramParameter(p, g.ACTIVE_UNIFORMS); i < n; i++) {
        let u = g.getActiveUniform(p, i);
        p.locations[u.name] = { type: u.type, loc: g.getUniformLocation(p, u.name) };
      }
      this.use(p);
      this.uniforms({
        tableTex: 0,
        maps: 1,
        skyTex: 2,
        shadowA: 3,
        shadowB: 4,
        baseTex: 5,
        normTex: 6,
        depthTex: 7,
        ambientGrid: 8,
        probes: 9,
        pic: 10,
        reflectionTex: 11,
      });
    }
  }
  bind(unit, target) {
    let g = this.gl;
    g.activeTexture(g.TEXTURE0 + unit);
    g.bindTexture(target, this.tex[unit]);
  }
  texture(unit, target, filter, wrap) {
    const g = this.gl,
      t = (this.tex[unit] = g.createTexture());
    this.bind(unit, target);
    g.texParameteri(target, g.TEXTURE_MIN_FILTER, filter);
    g.texParameteri(target, g.TEXTURE_MAG_FILTER, filter === g.NEAREST ? g.NEAREST : g.LINEAR);
    for (let k of [g.TEXTURE_WRAP_S, g.TEXTURE_WRAP_T, g.TEXTURE_WRAP_R])
      g.texParameteri(target, k, wrap ? g.REPEAT : g.CLAMP_TO_EDGE);
    return t;
  }
  async textures() {
    const g = this.gl,
      T = g.TEXTURE_2D,
      A = g.TEXTURE_2D_ARRAY,
      L = g.LINEAR_MIPMAP_LINEAR;
    g.pixelStorei(g.UNPACK_ALIGNMENT, 1);
    this.texture(0, T, g.NEAREST, false);
    g.texImage2D(
      T,
      0,
      g.RGBA32F,
      db.table.length / 12,
      3,
      0,
      g.RGBA,
      g.FLOAT,
      new Float32Array(db.table),
    );
    this.texture(1, A, L, true);
    const side = 192;
    const primer = new Uint8Array(await unpack('surface'));
    if (primer.length !== side * side * 2 * db.names.length) throw Error('预览贴图尺寸不匹配');
    g.texStorage3D(A, 1 + Math.floor(Math.log2(side)), g.RG8, side, side, db.names.length);
    g.texSubImage3D(A, 0, 0, 0, 0, side, side, db.names.length, g.RG, g.UNSIGNED_BYTE, primer);
    g.generateMipmap(A);
    let sky = await bitmap('sun');
    this.texture(2, T, L, true);
    g.texParameteri(T, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    g.texImage2D(T, 0, g.RGBA8, g.RGBA, g.UNSIGNED_BYTE, sky);
    sky.close();
    g.generateMipmap(T);
    const ao = new Uint8Array(await unpack('ambient'));
    this.texture(8, g.TEXTURE_3D, g.LINEAR, false);
    g.texImage3D(g.TEXTURE_3D, 0, g.R8, 121, 198, 13, 0, g.RED, g.UNSIGNED_BYTE, ao);
    const atlas = await bitmap('pano'),
      dim = 192,
      can = D.createElement('canvas');
    can.width = dim;
    can.height = dim;
    const ctx = can.getContext('2d', { willReadFrequently: true });
    this.texture(9, A, L, false);
    g.texStorage3D(A, 8, g.RGBA8, dim, dim, db.probes.length * 6);
    for (let i = 0; i < db.probes.length; i++)
      for (let j = 0; j < 6; j++) {
        ctx.clearRect(0, 0, dim, dim);
        ctx.drawImage(atlas, j * dim, i * dim, dim, dim, 0, 0, dim, dim);
        let buf = ctx.getImageData(0, 0, dim, dim);
        g.texSubImage3D(
          A,
          0,
          0,
          0,
          i * 6 + j,
          dim,
          dim,
          1,
          g.RGBA,
          g.UNSIGNED_BYTE,
          new Uint8Array(buf.data.buffer),
        );
      }
    atlas.close();
    g.generateMipmap(A);
    this.check('材质');
  }
  check(tag) {
    let g = this.gl,
      e = g.getError();
    if (e !== g.NO_ERROR) throw Error(tag + ' / WebGL ' + e);
  }
  frameOK() {
    let g = this.gl,
      t = g.checkFramebufferStatus(g.FRAMEBUFFER);
    if (t !== g.FRAMEBUFFER_COMPLETE) throw Error('渲染缓冲区不可用 ' + t);
  }
  buffer(target, src, use) {
    let g = this.gl,
      b = g.createBuffer();
    this.buffers.push(b);
    g.bindBuffer(target, b);
    g.bufferData(target, src, use || g.STATIC_DRAW);
    return b;
  }
  geometry(vData, index) {
    let g = this.gl;
    this.full = g.createVertexArray();
    this.base = g.createVertexArray();
    this.trees = g.createVertexArray();
    g.bindVertexArray(this.base);
    let v = (this.vertexBuffer = this.buffer(g.ARRAY_BUFFER, db.vertices * 20));
    g.bufferSubData(g.ARRAY_BUFFER, 0, new Uint8Array(vData));
    this.completeIndex = index;
    const shown = index.slice();
    // Suppress whole triangles, including any that share a vertex with a later block.
    // This keeps all original tile offsets, LOD counts, tree ranges and collision masks intact.
    for (let i = 0, end = db.main * 3; i < end; i += 3) {
      if (index[i] >= db.first || index[i + 1] >= db.first || index[i + 2] >= db.first)
        shown[i] = shown[i + 1] = shown[i + 2] = 0;
    }
    let ix = (this.indexBuffer = this.buffer(g.ELEMENT_ARRAY_BUFFER, shown));
    let attr = (i, size, type, norm, str, off, inst = 0) => {
      g.enableVertexAttribArray(i);
      g.vertexAttribPointer(i, size, type, norm, str, off);
      if (inst) g.vertexAttribDivisor(i, 1);
    };
    let obj = () => {
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, ix);
      g.bindBuffer(g.ARRAY_BUFFER, v);
      attr(0, 3, g.FLOAT, false, 20, 0);
      attr(1, 3, g.BYTE, true, 20, 12);
      attr(2, 2, g.HALF_FLOAT, false, 20, 16);
      attr(3, 1, g.UNSIGNED_BYTE, false, 20, 15);
    };
    obj();
    g.vertexAttrib3f(4, 0, 0, 0);
    g.vertexAttrib3f(5, 1, 0, 1);
    g.bindVertexArray(this.trees);
    obj();
    this.dyn = this.buffer(g.ARRAY_BUFFER, 24 * 6700, g.DYNAMIC_DRAW);
    attr(4, 3, g.FLOAT, false, 24, 0, 1);
    attr(5, 3, g.FLOAT, false, 24, 12, 1);
    g.bindVertexArray(null);
    this.groups = db.tiles.map((t) => {
      let rx = 0.5 * (t[11] - t[8]),
        ry = 0.5 * (t[12] - t[9]),
        rz = 0.5 * (t[13] - t[10]);
      return {
        start: t[0],
        counts: t.slice(1, 8),
        x: t[8] + rx,
        y: t[9] + ry,
        z: t[10] + rz,
        rx,
        ry,
        rz,
        dist: 0,
        count: 0,
      };
    });
    this.counts = new Int32Array(this.groups.length);
    this.offsets = new Int32Array(this.groups.length);
    this.visible = [];
    this.plants = db.instance.map((b) => {
      // The distant mesh shares the original root, height and mean crown radius.
      // Include both silhouettes at the edge of the viewing or shadow frustum.
      const [target, xy, height] = b.proxy || [-1, 1, 1];
      const bound = target < 0 ? b.bound : db.instance[target].bound;
      const radius = Math.max(b.bound[0], bound[0] * xy);
      const low = Math.min(b.bound[1], bound[1] * height);
      const high = Math.max(b.bound[2], bound[2] * height);
      let vals = new Float32Array(b.instances),
        a = [];
      for (let k = 0; k < vals.length; k += 6) {
        let w = Math.hypot(vals[k + 3], vals[k + 4]);
        let r = w * radius + 0.08,
          h = vals[k + 5],
          z = vals[k + 2] + h * (low + high) * 0.5;
        a.push({
          x: vals[k],
          y: vals[k + 1],
          z,
          w,
          r,
          h,
          rz: h * (high - low) * 0.5 + 0.09,
          id: k,
        });
      }
      return {
        style: b.style,
        target,
        xy,
        height,
        v: vals,
        a,
        base: b.base,
        count: b.count,
        sub: new Float32Array((b.style === 'far' ? 4000 : vals.length / 6 + 2) * 6),
        n: 0,
      };
    });
    this.check('模型');
  }

  draw(pp, mvp, eye, shadow, clock) {
    const g = this.gl,
      p = clipPlanes(mvp),
      vis = this.visible;
    let distScale = shadow ? (shadow === 1 ? 0.84 : 0.62) : this.lod,
      dist = db.dists,
      tri = 0;
    vis.length = 0;
    this.use(pp);
    const zone = [...this.canopy.eye, shadow === 2 ? 0 : this.canopy.radius];
    this.uniforms({ MVP: mvp, clockT: clock, shootZone: zone, individual: 0 });
    const ex = eye[0],
      ey = eye[1],
      ez = eye[2];
    for (let b of this.groups) {
      if (!inBox(p, b.x, b.y, b.z, b.rx, b.ry, b.rz)) continue;
      let dx = Math.max(0, Math.abs(ex - b.x) - b.rx),
        dy = Math.max(0, Math.abs(ey - b.y) - b.ry),
        dz = Math.max(0, Math.abs(ez - b.z) - b.rz);
      let d = Math.sqrt(dx * dx + dy * dy + dz * dz);
      b.dist = d;
      if (shadow === 1) d = Math.min(d, 85);
      let j = 6;
      while (j > 0 && d > dist[j] * distScale) j--;
      b.count = b.counts[j];
      if (b.count) {
        vis.push(b);
        tri += b.count;
      }
    }
    vis.sort((a, b) => a.dist - b.dist);
    g.bindVertexArray(this.base);
    g.vertexAttrib3f(4, 0, 0, 0);
    g.vertexAttrib3f(5, 1, 0, 1);
    if (this.multidraw && vis.length) {
      for (let i = 0; i < vis.length; i++) {
        let b = vis[i];
        this.counts[i] = b.count;
        this.offsets[i] = b.start * 4;
      }
      this.multidraw.multiDrawElementsWEBGL(
        g.TRIANGLES,
        this.counts,
        0,
        g.UNSIGNED_INT,
        this.offsets,
        0,
        vis.length,
      );
    } else for (let b of vis) g.drawElements(g.TRIANGLES, b.count, g.UNSIGNED_INT, b.start * 4);
    g.bindVertexArray(this.trees);
    for (let b of this.plants) b.n = 0;
    for (let b of this.plants) {
      const small = b.style === 'top' || b.style === 'pink';
      const limit = b.style === 'fig' ? 124 : 133;
      for (let v of b.a) {
        if (!inBox(p, v.x, v.y, v.z, v.r, v.r, v.rz)) continue;
        let dx = ex - v.x,
          dy = ey - v.y,
          dz = ez - v.z,
          d = Math.sqrt(dx * dx + dy * dy + dz * dz) / distScale;
        if (small && d > 171) continue;
        if (d > 1350) continue;
        if (shadow === 1) d = Math.min(68, d);
        let k = v.id,
          j = b.target >= 0 && d > limit ? this.plants[b.target] : b;
        let a = j.n,
          s = j.sub,
          x = b.v;
        s[a] = x[k];
        s[a + 1] = x[k + 1];
        s[a + 2] = x[k + 2];
        s[a + 3] = x[k + 3];
        s[a + 4] = x[k + 4];
        s[a + 5] = x[k + 5];
        if (j !== b) {
          s[a + 3] *= b.xy;
          s[a + 4] *= b.xy;
          s[a + 5] *= b.height;
        }
        j.n += 6;
      }
    }
    g.bindBuffer(g.ARRAY_BUFFER, this.dyn);
    for (let b of this.plants)
      if (b.n) {
        g.bufferSubData(g.ARRAY_BUFFER, 0, b.sub, 0, b.n);
        g.drawElementsInstanced(g.TRIANGLES, b.count, g.UNSIGNED_INT, b.base * 4, b.n / 6);
        tri += b.count * (b.n / 6);
      }
    if (zone[3]) tri += this.canopy.draw(this, p, shadow, zone);
    g.bindVertexArray(null);
    if (!shadow) this.tris = Math.round(tri / 3);
  }
  shadowSetup() {
    const g = this.gl,
      T = g.TEXTURE_2D;
    this.side = Math.min(
      g.getParameter(g.MAX_TEXTURE_SIZE),
      this.soft ? 1280 : this.isMobile ? 2048 : 3072,
    );
    for (let i = 0; i < 2; i++) {
      let f = g.createFramebuffer();
      this.shadows.push(f);
      g.bindFramebuffer(g.FRAMEBUFFER, f);
      let t = this.texture(3 + i, T, g.LINEAR, false);
      g.texStorage2D(T, 1, g.DEPTH_COMPONENT24, this.side, this.side);
      g.texParameteri(T, g.TEXTURE_COMPARE_MODE, g.COMPARE_REF_TO_TEXTURE);
      g.texParameteri(T, g.TEXTURE_COMPARE_FUNC, g.LEQUAL);
      g.framebufferTexture2D(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, T, t, 0);
      g.drawBuffers([g.NONE]);
      g.readBuffer(g.NONE);
      this.frameOK();
    }
    g.bindFramebuffer(g.FRAMEBUFFER, null);
  }
  shadowMap(i, eye) {
    const g = this.gl;
    let vp = sunlight(eye, this.sun, i ? 748 : this.widthNear);
    g.viewport(0, 0, this.side, this.side);
    g.bindFramebuffer(g.FRAMEBUFFER, this.shadows[i]);
    g.enable(g.DEPTH_TEST);
    g.clearDepth(1);
    g.clear(g.DEPTH_BUFFER_BIT);
    this.draw(this.caster, vp, eye, i ? 2 : 1, 0);
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    this.use(this.main);
    this.set(i ? 'lightFar' : 'lightFine', vp);
  }
  relight(cam, key) {
    let changed = this.lightState !== key,
      eye = cam.pos;
    if (changed) {
      const [s, m, ev] = [
        [[0.76, -0.55, 1.016], 0.116, 0.058],
        [[-0.928, -0.39, 0.57], 0.935, 0.042],
        [[0.49, 0.259, 2.25], 0.06, 0.03],
      ][key];
      this.sun = unit(s);
      this.mood = m;
      this.ev = ev;
      this.lightState = key;
      for (let p of [this.main, this.post]) {
        this.use(p);
        this.uniforms({
          sunDir: this.sun,
          skySpin: 0.0949707 + Math.atan2(s[1], s[0]) / TAU,
          mood: m,
          texel: 1 / this.side,
          air: 0.84,
        });
      }
      this.shadowMap(1, [-82, -5, 15]);
    }
    let w = eye[2] > 77 ? 290 : eye[2] > 34 ? 169 : 89;
    let c = this.nearCenter;
    if (
      changed ||
      !c ||
      this.widthNear !== w ||
      Math.abs(eye[0] - c[0]) > w * 0.188 ||
      Math.abs(eye[1] - c[1]) > w * 0.188 ||
      Math.abs(Math.min(eye[2], 20) - c[2]) > w * 0.179
    ) {
      this.widthNear = w;
      let x = Math.round(eye[0] / 8) * 8,
        y = Math.round(eye[1] / 8) * 8,
        z = clamp(eye[2], 5, 18);
      this.nearCenter = [x, y, z];
      this.shadowMap(0, this.nearCenter);
      this.set('widths', [w, 748]);
    }
  }
  adjust(quality, extra = 1) {
    let g = this.gl,
      el = this.el,
      ratio = el.clientWidth / Math.max(1, el.clientHeight);
    let raw = Math.max(1, el.clientWidth) * Math.min(2, devicePixelRatio);
    let size =
      quality === 2
        ? Math.min(raw * 1.3, 2420)
        : quality === 1
          ? Math.min(raw, 1100)
          : Math.min(1840, raw) * this.scale;
    let w = Math.round(clamp(size * extra, 320, 3500)),
      h = Math.round(w / ratio);
    if (h > 2360) {
      w = Math.round(2360 * ratio);
      h = 2360;
    }
    let eco = quality === 1 || (this.soft && quality !== 2) || (quality === 0 && this.scale < 0.68);
    this.lod = quality === 2 ? 1.42 : eco ? 0.59 : Math.min(1.2, Math.max(0.78, w / 1560));
    this.eco = eco;
    this.quality = quality;
    this.resizeNeeded = false;
    if (w === this.w && h === this.h) return;
    this.w = el.width = w;
    this.h = el.height = h;
    this.ratio = w / h;
    let T = g.TEXTURE_2D;
    for (let i of [5, 6, 7, 10]) if (this.tex[i]) g.deleteTexture(this.tex[i]);
    for (let f of this.targets) g.deleteFramebuffer(f);
    this.targets = [];
    for (let i = 0; i < 2; i++) {
      let f = g.createFramebuffer();
      g.bindFramebuffer(g.FRAMEBUFFER, f);
      this.targets.push(f);
      for (let j of i ? [10] : [5, 6, 7]) {
        let t = this.texture(j, T, j === 10 ? g.LINEAR : g.NEAREST, false);
        g.texStorage2D(T, 1, j === 7 ? g.DEPTH_COMPONENT24 : g.RGBA8, w, h);
        g.framebufferTexture2D(
          g.FRAMEBUFFER,
          j === 7 ? g.DEPTH_ATTACHMENT : j === 6 ? g.COLOR_ATTACHMENT1 : g.COLOR_ATTACHMENT0,
          T,
          t,
          0,
        );
      }
      if (!i) g.drawBuffers([g.COLOR_ATTACHMENT0, g.COLOR_ATTACHMENT1]);
      this.frameOK();
    }
    g.bindFramebuffer(g.FRAMEBUFFER, null);
  }
  reflect(eye) {
    let a = Infinity,
      b = Infinity,
      i = 0,
      j = 1;
    for (let k = 0; k < db.probes.length; k++) {
      let v = db.probes[k],
        d = (eye[0] - v[0]) ** 2 + (eye[1] - v[1]) ** 2 + (eye[2] - v[2]) ** 2;
      if (d < a) {
        b = a;
        j = i;
        a = d;
        i = k;
      } else if (d < b) {
        b = d;
        j = k;
      }
    }
    this.uniforms({
      reflecting: this.eco ? 0 : 1,
      probeOrigin: db.probes[i],
      probeB: db.probes[j],
      probeInfo: [i, j, (a * a) / (a * a + b * b)],
    });
  }
  ensureMirror() {
    const g = this.gl,
      T = g.TEXTURE_2D;
    if (!this.neutralReflect) {
      this.neutralReflect = this.texture(11, T, g.LINEAR, false);
      g.texImage2D(T, 0, g.RGBA8, 1, 1, 0, g.RGBA, g.UNSIGNED_BYTE, new Uint8Array(4));
    }
    if (this.eco) return;
    const size = this.quality === 2 ? 1088 : this.isMobile ? 374 : 646;
    const scl = Math.min(0.542, size / Math.max(this.w, this.h));
    const w = Math.max(96, Math.round(this.w * scl)),
      h = Math.max(96, Math.round(this.h * scl));
    if (this.rw === w && this.rh === h) return;
    if (this.refFbo) {
      g.deleteTexture(this.planeColor);
      g.deleteFramebuffer(this.refFbo);
      g.deleteRenderbuffer(this.rdepth);
    }
    this.rw = w;
    this.rh = h;
    const f = (this.refFbo = g.createFramebuffer());
    g.bindFramebuffer(g.FRAMEBUFFER, f);
    this.planeColor = this.texture(11, T, g.LINEAR, false);
    g.texStorage2D(T, 1, g.RGBA8, w, h);
    g.framebufferTexture2D(g.FRAMEBUFFER, g.COLOR_ATTACHMENT0, T, this.planeColor, 0);
    const d = (this.rdepth = g.createRenderbuffer());
    g.bindRenderbuffer(g.RENDERBUFFER, d);
    g.renderbufferStorage(g.RENDERBUFFER, g.DEPTH_COMPONENT24, w, h);
    g.framebufferRenderbuffer(g.FRAMEBUFFER, g.DEPTH_ATTACHMENT, g.RENDERBUFFER, d);
    this.frameOK();
    g.bindRenderbuffer(g.RENDERBUFFER, null);
    g.bindFramebuffer(g.FRAMEBUFFER, null);
    this.lastMirror = null;
  }
  waterView(vp, eye, clock) {
    // The fish pond and the entrance fountain have different water levels.
    this.ensureMirror();
    const g = this.gl,
      F = clipPlanes(vp),
      unit = 11,
      T = g.TEXTURE_2D;
    g.activeTexture(g.TEXTURE0 + unit);
    g.bindTexture(T, this.neutralReflect);
    let z = 0;
    if (!this.eco) {
      for (const [x, y, plane, rx, ry, far] of [
        [-118.79, 105.41, 0.064, 12.4, 11.8, 39],
        [2.196, -2.024, 0.337, 6.457, 6.457, 27],
        [44, -2.024, 0.437, 14.28, 6.45, 45],
      ]) {
        if (
          eye[2] > plane + 0.058 &&
          Math.hypot(eye[0] - x, eye[1] - y, eye[2] - plane) < far &&
          inBox(F, x, y, plane, rx, ry, 0.11)
        ) {
          z = plane;
          break;
        }
      }
    }
    if (z) {
      // Keep the reflection responsive to movement. A still eye can reuse the previous image.
      let key = [...vp, z, this.lightState],
        last = this.lastMirror,
        t = performance.now();
      if (
        !last ||
        Math.abs(t - this.refTime) > 260 ||
        key.some((v, i) => Math.abs(v - last[i]) > 1e-6)
      ) {
        this.lastMirror = key;
        this.refTime = t;
        let r = new Float32Array(vp);
        for (let k = 0; k < 4; k++) {
          r[12 + k] += 2 * z * r[8 + k];
          r[8 + k] *= -1;
        }
        let ghost = [eye[0], eye[1], 2 * z - eye[2]];
        g.viewport(0, 0, this.rw, this.rh);
        g.bindFramebuffer(g.FRAMEBUFFER, this.refFbo);
        g.enable(g.DEPTH_TEST);
        g.clearDepth(1);
        g.clearColor(0, 0, 0, 0);
        g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
        this.use(this.main);
        this.uniforms({ eye: ghost, economy: 1, mirrorClip: z, planeHeight: 0, reflecting: 0 });
        let lod = this.lod;
        this.lod = this.quality === 2 ? 0.69 : 0.414;
        this.draw(this.main, r, ghost, 0, clock);
        this.lod = lod;
        g.bindFramebuffer(g.FRAMEBUFFER, null);
      }
      g.activeTexture(g.TEXTURE0 + unit);
      g.bindTexture(T, this.planeColor);
    }
    this.use(this.main);
    this.uniforms({ mirrorClip: 0, planeHeight: z, viewportPx: [this.w, this.h] });
    this.waterLevel = z;
  }
  render(cam, day = 0, clock = 1) {
    let g = this.gl,
      eye = cam.pos;
    if (this.resizeNeeded) this.adjust(this.quality);
    this.canopy.prepare(eye, this.quality, this.eco);
    this.relight(cam, day);
    const fwd = viewDir(cam.yaw, cam.pitch),
      right = [Math.cos(cam.yaw), -Math.sin(cam.yaw), 0],
      up = cross(right, fwd);
    let near = clamp(0.139 + Math.max(0, eye[2] - 27) * 0.018, 0.139, 2.3),
      far = 2650;
    let fy = Math.tan(cam.fov * DEG * 0.5),
      fx = fy * this.ratio;
    const vp = project(eye, fwd, right, up, fx, fy, near, far);
    this.frustum = [fwd, vMul(right, fx), vMul(up, fy)];
    this.near = near;
    let eco = this.eco ? 1 : 0;
    this.waterView(vp, eye, clock);
    g.viewport(0, 0, this.w, this.h);
    g.bindFramebuffer(g.FRAMEBUFFER, this.targets[0]);
    g.enable(g.DEPTH_TEST);
    g.clearDepth(1);
    g.clearColor(0, 0, 0, 0);
    g.clear(g.COLOR_BUFFER_BIT | g.DEPTH_BUFFER_BIT);
    this.use(this.main);
    this.uniforms({ eye, economy: eco });
    this.reflect(eye);
    this.draw(this.main, vp, eye, 0, clock);
    g.disable(g.DEPTH_TEST);
    g.bindFramebuffer(g.FRAMEBUFFER, eco ? null : this.targets[1]);
    g.bindVertexArray(this.full);
    const step = [1 / this.w, 1 / this.h],
      light = clamp(
        Math.min(1 - Math.abs(eye[0]) / 35, (eye[1] - 35) / 12, (90 - eye[1]) / 14, (27 - eye[2]) / 4),
        0,
        1,
      );
    this.use(this.post);
    this.uniforms({
      pixel: step,
      economy: eco,
      front: fwd,
      rightVec: this.frustum[1],
      upVec: this.frustum[2],
      planes: [near, far],
      focusPix: (this.w * 0.5) / fx,
      EV: this.ev + 0.24 * light,
    });
    g.drawArrays(g.TRIANGLES, 0, 3);
    if (!eco) {
      g.bindFramebuffer(g.FRAMEBUFFER, null);
      this.use(this.aa);
      this.set('pixel', step);
      g.drawArrays(g.TRIANGLES, 0, 3);
    }
    if (this.frame++ < 3) this.check('三维绘制');
  }
  async refine() {
    const g = this.gl,
      A = g.TEXTURE_2D_ARRAY,
      side = 768;
    // Retain the primer while uploading high-resolution layers. Every draw still uses
    // the same vertex numbering, walking mesh and camera as the completed scene.
    const original = this.tex[1],
      full = this.texture(1, A, g.LINEAR_MIPMAP_LINEAR, true);
    g.texStorage3D(A, 1 + Math.floor(Math.log2(side)), g.RG8, side, side, db.names.length);
    if (this.aniso)
      g.texParameterf(
        A,
        this.aniso.TEXTURE_MAX_ANISOTROPY_EXT,
        Math.min(4, g.getParameter(this.aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)),
      );
    this.tex[1] = original;
    this.bind(1, A);
    let ambient = null;
    const jobs = [
      ...web.files.detail.map((b) => ['mesh', b]),
      ['light', 0],
      ...db.names.map((_, i) => ['texture', i]),
    ];
    try {
      await batches(jobs, this.isMobile ? 2 : 4, async ([kind, k]) => {
        if (kind === 'mesh') {
          const raw = await decodeBlock(k);
          g.bindBuffer(g.ARRAY_BUFFER, this.vertexBuffer);
          g.bufferSubData(g.ARRAY_BUFFER, k[2] * 20, raw);
          g.bindBuffer(g.ARRAY_BUFFER, null);
        } else if (kind === 'light') {
          ambient = new Uint8Array(await unpack('ao'));
          if (ambient.length !== 484 * 594 * 39) throw Error('光照尺寸不匹配');
        } else {
          const bmp = await bitmap('t' + k);
          try {
            g.activeTexture(g.TEXTURE1);
            g.bindTexture(A, full);
            g.texSubImage3D(A, 0, 0, 0, k, side, side, 1, g.RG, g.UNSIGNED_BYTE, bmp);
          } finally {
            bmp.close();
            this.bind(1, A);
          }
        }
        await toFrame();
      });
      this.check('细节资源');
      g.activeTexture(g.TEXTURE1);
      g.bindTexture(A, full);
      g.generateMipmap(A);
      this.check('细节贴图');
      this.bind(8, g.TEXTURE_3D);
      g.texImage3D(g.TEXTURE_3D, 0, g.R8, 484, 594, 39, 0, g.RED, g.UNSIGNED_BYTE, ambient);
      g.bindVertexArray(this.base);
      g.bindBuffer(g.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
      g.bufferSubData(g.ELEMENT_ARRAY_BUFFER, 0, this.completeIndex);
      g.bindVertexArray(null);
      this.check('完整网格');
    } catch (e) {
      g.deleteTexture(full);
      this.bind(1, A);
      throw e;
    }
    this.completeIndex = null;
    this.tex[1] = full;
    this.bind(1, A);
    g.deleteTexture(original);
    this.nearCenter = null;
    this.lightState = -1;
    this.lastMirror = null;
    changedView();
  }
  startPrograms() {
    this.gl.getExtension('KHR_parallel_shader_compile');
    this.main = this.make('scene', 'light');
    this.caster = this.make('scene', 'shadow');
    this.post = this.make('full', 'grade');
    this.aa = this.make('full', 'aa');
    this.gl.flush();
  }
  async init(data, index) {
    this.geometry(data, index);
    this.canopy = new LeafCanopy(this, data, await unpack('shoots'));
    await this.textures();
    this.finishPrograms();
    this.shadowSetup();
    this.check('光影');
  }
}
