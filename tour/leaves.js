// A carrier is a small section of a branch. Its two axes are recovered from
// original Blender loops, once per mesh. No per-leaf data is sent per tree.
class LeafCanopy {
  constructor(renderer, buffer, twigData) {
    this.gl = renderer.gl;
    this.models = [];
    this.fixed = [];
    this.trees = [];
    this.near = [];
    this.eye = [0, 0, 0];
    this.last = null;
    const palette = [];
    for (let i = 0, n = db.table.length / 12; i < n; i++)
      palette[db.table[n * 8 + 4 * i]] = i;
    const material = new Uint8Array(256);
    for (let i = 74; i <= 94; i++) material[palette[i]] = 1;
    const co = new Float32Array(buffer), uv = new Uint16Array(buffer), raw = new Uint8Array(buffer);
    // Each loop contributes a separate vertex. The first UV coordinate
    // encodes panel type as a multiple of four, stored in a half float.
    const extract = (start, end, fixed) => {
      const out = [];
      for (let j = start; j < end; j++) {
        const u = uv[j * 10 + 8], v = uv[j * 10 + 9];
        // Only atlas leaves have V in [0,1]. Other plants tile the same material.
        if (u < 0x4400 || u >= 0x4c00 || (v > 0x3c00 && v !== 0x8000) ||
            !material[raw[j * 20 + 15]]) continue;
        let p = j * 5;
        const fold = u >= 0x4800 && u < 0x4a00, bent = u >= 0x4a00;
        if (j + (fold || bent ? 8 : 4) > end) throw Error('枝条顶点超出分区');
        const k = out.length;
        for (let a = 0; a < 3; a++, p++) {
          const base = fold ? co[p + 5] : (co[p] + co[p + 5]) * .5;
          const tip = fold ? co[p + 10] : bent ? (co[p + 30] + co[p + 35]) * .5 :
            (co[p + 10] + co[p + 15]) * .5;
          out[k + a] = base;
          out[k + 3 + a] = co[p + (fold ? 25 : 5)] - co[p];
          out[k + 6 + a] = tip - base;
        }
        out[k + 9] = raw[j * 20 + 15];
        j += fold || bent ? 7 : 3;
      }
      if (!fixed) return new Float32Array(out);
      // Mixed garden objects may span the campus. Cull them in small cells.
      const cells = new Map();
      for (let k = 0; k < out.length; k += 10) {
        const x = 6 * Math.floor(out[k] / 6) + 3,
          y = 6 * Math.floor(out[k + 1] / 6) + 3,
          z = 6 * Math.floor(out[k + 2] / 6) + 3;
        const key = x + '/' + y + '/' + z;
        if (!cells.has(key)) cells.set(key, { x, y, z, r: 9, sprouts: [] });
        const cell = cells.get(key).sprouts;
        for (let h = 0; h < 10; h++) cell.push(out[k + h]);
      }
      for (const cell of cells.values()) {
        cell.sprouts = new Float32Array(cell.sprouts);
        this.fixed.push(cell);
      }
      return out.length / 10;
    };
    const offset = db.vertices - db.first;
    this.count = extract(0, db.instance[0].firstLoop - offset, true);
    for (let j = 0; j < renderer.plants.length; j++) {
      const b = renderer.plants[j];
      const shoots = extract(db.instance[j].firstLoop - offset,
        j + 1 < db.instance.length ? db.instance[j + 1].firstLoop - offset : db.first, false);
      if (!shoots.length) continue;
      this.count += b.a.length * shoots.length / 10;
      for (const v of b.a)
        this.trees.push({ x:v.x, y:v.y, z:v.z, r:Math.hypot(v.r, v.rz) + 1,
          source:shoots, pose:b.v.subarray(v.id, v.id + 6) });
    }

    const g = this.gl;
    this.dynamic = renderer.buffer(g.ARRAY_BUFFER, 40 * 2048, g.DYNAMIC_DRAW);
    const attr = (i, n, size, offset, divisor) => {
      g.enableVertexAttribArray(i);
      g.vertexAttribPointer(i, n, g.FLOAT, false, size, offset);
      g.vertexAttribDivisor(i, divisor);
    };
    let cursor = 0;
    for (let q = 0; q < 12; q++) {
      const [n, count, leaves] = new Uint32Array(twigData, cursor, 3);
      cursor += 12;
      const verts = new Float32Array(twigData, cursor, n * 9);
      for (let i = 8; i < verts.length; i += 9)
        verts[i] = palette[verts[i] === 8 ? 67 : 74 + verts[i]];
      cursor += verts.byteLength;
      const ix = new Uint16Array(twigData, cursor, count);
      cursor = (cursor + ix.byteLength + 3) & ~3;
      const vao = g.createVertexArray();
      g.bindVertexArray(vao);
      renderer.buffer(g.ARRAY_BUFFER, verts);
      renderer.buffer(g.ELEMENT_ARRAY_BUFFER, ix);
      attr(0,3,36,0,0); attr(1,3,36,12,0); attr(2,2,36,24,0); attr(3,1,36,32,0);
      g.bindBuffer(g.ARRAY_BUFFER, this.dynamic);
      attr(4,3,40,0,1); attr(5,3,40,12,1); attr(6,4,40,24,1);
      this.models.push({ vao, count, leaves, used:0, stream:new Float32Array(20480) });
    }
    g.bindVertexArray(null);
    if (cursor !== twigData.byteLength) throw Error('枝条网格数据不完整');
  }

  // Work only around the actual eye, never around a reflected camera or
  // a shadow-map origin. Retain per-tree placements while walking.
  prepare(eye, quality, eco) {
    this.eye = eye;
    this.radius = quality === 2 ? 23 : eco ? 10 : 16;
    if (this.last && this.range === this.radius && len(vSub(eye,this.last)) < 2.5) return;
    this.last = Array.from(eye);
    this.range = this.radius;
    const nearby = (c) => {
      const dx = c.x-eye[0], dy = c.y-eye[1], dz = c.z-eye[2];
      return dx*dx + dy*dy + dz*dz < (this.radius + 4 + c.r) ** 2;
    };
    this.near = this.fixed.filter(nearby);
    for (const tree of this.trees) {
      if (!nearby(tree)) { tree.sprouts = null; continue; }
      this.near.push(tree);
      if (tree.sprouts) continue;
      const [x,y,z,c,s,h] = tree.pose, a = tree.source, b = new Float32Array(a.length);
      for (let k = 0; k < a.length; k += 10) {
        for (let i = k; i < k + 9; i += 3) {
          b[i] = c*a[i] - s*a[i+1];
          b[i+1] = s*a[i] + c*a[i+1];
          b[i+2] = h*a[i+2];
        }
        b[k] += x; b[k+1] += y; b[k+2] += z; b[k+9] = a[k+9];
      }
      tree.sprouts = b;
    }
  }
  batch(group, x,y,z, ax,ay,az, dx,dy,dz, tint) {
    const b = this.models[group], k = b.used;
    if (k === b.stream.length) {
      const old = b.stream;
      b.stream = new Float32Array(old.length * 2);
      b.stream.set(old);
    }
    const s = b.stream;
    s[k]=x; s[k+1]=y; s[k+2]=z; s[k+3]=ax; s[k+4]=ay; s[k+5]=az;
    s[k+6]=dx; s[k+7]=dy; s[k+8]=dz; s[k+9]=tint;
    b.used += 10;
  }
  draw(renderer, planes, shadow, zone) {
    const g = this.gl;
    for (const m of this.models) m.used = 0;
    const [ex,ey,ez,radius] = zone;
    for (const tree of this.near) {
      if (!inBox(planes,tree.x,tree.y,tree.z,tree.r,tree.r,tree.r)) continue;
      const a = tree.sprouts;
      for (let k = 0; k < a.length; k += 10) {
        const x=a[k], y=a[k+1], z=a[k+2], ax=a[k+3], ay=a[k+4], az=a[k+5],
          dx=a[k+6], dy=a[k+7], dz=a[k+8], cx=x+.5*dx, cy=y+.5*dy, cz=z+.5*dz;
        const d2=(cx-ex)**2+(cy-ey)**2+(cz-ez)**2;
        const w2=ax*ax+ay*ay+az*az, h2=dx*dx+dy*dy+dz*dz;
        const r=.86*Math.sqrt(w2+h2);
        if (d2 > (radius+r)**2 || !inBox(planes,cx,cy,cz,r,r,r)) continue;
        const d=Math.sqrt(d2), size=Math.sqrt(Math.max(w2,h2));
        const form=(k/10+a[k+9]) & 3;
        const level=shadow ? 2 : d < 3.6 && !renderer.eco ? 0 :
          d < (renderer.eco ? 3.4 : 10.8) ? 1 : 2;
        const tint=.84+.069*((k/10+3*a[k+9])%5);
        // Split larger fans into a leader and two shorter lateral branches.
        if (size>1.32 && d<12 && !renderer.eco) {
          this.batch(level*4+form,x,y,z,ax*.62,ay*.62,az*.62,dx*.65,dy*.65,dz*.65,tint);
          for (const q of [-1,1]) {
            const m=q*.204;
            this.batch(level*4+((form+q)&3),x+.411*dx,y+.411*dy,z+.411*dz,
              ax*.55,ay*.55,az*.55,dx*.54+ax*m,dy*.54+ay*m,dz*.54+az*m,tint);
          }
        } else this.batch(level*4+form,x,y,z,ax,ay,az,dx,dy,dz,tint);
      }
    }
    let total = 0, leaves = 0;
    renderer.set('individual',1);
    g.bindBuffer(g.ARRAY_BUFFER,this.dynamic);
    for (const m of this.models) {
      if (!m.used) continue;
      g.bindVertexArray(m.vao);
      for (let i=0;i<m.used;i+=20480) {
        const n=Math.min(20480,m.used-i);
        g.bufferSubData(g.ARRAY_BUFFER,0,m.stream,i,n);
        g.drawElementsInstanced(g.TRIANGLES,m.count,g.UNSIGNED_SHORT,0,n/10);
        total+=m.count*n/10;
        leaves+=m.leaves*n/10;
      }
    }
    renderer.set('individual',0);
    if (!shadow) this.drawn = leaves;
    return total;
  }
}
