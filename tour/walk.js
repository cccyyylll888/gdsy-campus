// Walking, landing and orbit focus all query surfaces from the same Blender meshes.
const eyeLevel = 1.665,
  bodyRadius = 0.236;
const campusBounds = db.bound || [
  [-318, 55.5],
  [-280.91, -25.2],
  [-274.51, -39.55],
  [-247.9, -88.2],
  [-212.4, -144.5],
  [-186.15, -171.7],
  [-169.8, -174.5],
  [-165.02, -185.05],
  [-128.14, -225.87],
  [-82.3, -273.6],
  [-72.3, -276.9],
  [-25.9, -269.2],
  [26.5, -261.3],
  [42.1, -247.6],
  [49.2, -202.4],
  [55.1, -161.6],
  [57.1, -143.6],
  [58.85, -132.65],
  [67.35, -112.65],
  [77.7, -54.7],
  [79.65, -39.6],
  [80.56, -28.92],
  [80.35, 27.62],
  [90.63, 27.62],
  [92.06, 36.2],
  [92.06, 46.2],
  [95.28, 65.49],
  [101.96, 108.32],
  [107.55, 149.78],
  [113.46, 195.6],
  [116.4, 217.4],
  [88.97, 221.96],
  [65.8, 259.16],
  [37.6, 247.57],
  [9.34, 230.94],
  [-20.41, 216.54],
  [-48.24, 198.81],
  [-57.13, 188.22],
  [-50.93, 172.09],
  [-88.65, 143.64],
  [-108.35, 170.38],
  [-137.91, 152.4],
  [-145.22, 139.33],
  [-140.7, 131.23],
  [-147.31, 127.35],
  [-148.25, 118.63],
  [-158.67, 112.61],
  [-172.45, 105.33],
  [-226.8, 76.96],
  [-272.96, 54.61],
  [-280.22, 69.74],
  [-281.76, 73.48],
  [-307.9, 62],
];
function inCampus(x, y) {
  let c = false;
  for (let i = 0, j = campusBounds.length - 1; i < campusBounds.length; j = i++) {
    const [u, v] = campusBounds[i],
      [a, b] = campusBounds[j];
    if (v > y != b > y && x < ((a - u) * (y - v)) / (b - v) + u) c = !c;
  }
  return c;
}
function onLakeBoundary(x, y, poly) {
  let inside = false;
  for (let j = poly.length - 1, i = 0; i < poly.length; j = i++) {
    let [u, v] = poly[i],
      [p, q] = poly[j];
    if (v > y !== q > y && x < ((p - u) * (y - v)) / (q - v) + u) inside = !inside;
  }
  return inside;
}
function allowedGround(x, y) {
  return (
    inCampus(x, y) ||
    (y > -158 && y < 179 && x < 105.98 + y * 0.1603 && x > 81.3 + y * 0.1603) ||
    (x > 75 && x < 103 && Math.abs(y) < 35)
  );
}
function testSegment(x, y, low, high, ax, ay, az, bx, by, bz, r) {
  if ((az < low && bz < low) || (az > high && bz > high)) return false;
  let dx = bx - ax,
    dy = by - ay,
    dz = bz - az,
    start = 0,
    end = 1;
  if (dz > 0.00001) {
    start = Math.max(0, (low - az) / dz);
    end = Math.min(1, (high - az) / dz);
  } else if (dz < -0.00001) {
    start = Math.max(0, (high - az) / dz);
    end = Math.min(1, (low - az) / dz);
  }
  let l = dx * dx + dy * dy,
    t = l > 0.0000001 ? clamp(((x - ax) * dx + (y - ay) * dy) / l, start, end) : start;
  let xx = ax + t * dx - x,
    yy = ay + t * dy - y;
  return xx * xx + yy * yy < r * r;
}
function sliceCrosses(x, y, z, r, ax, ay, az, bx, by, bz, cx, cy, cz) {
  // Clip the triangle to a horizontal plane. Edge-only tests let a person cross
  // the middle of a wide vertical wall, even though both ends collide.
  let a = az > z,
    b = bz > z,
    c = cz > z;
  if (a === b && b === c) return false;
  let u, v, w, l, s, t;
  if (a === b) {
    s = (z - cz) / (az - cz);
    t = (z - cz) / (bz - cz);
    u = cx + (ax - cx) * s;
    v = cy + (ay - cy) * s;
    w = cx + (bx - cx) * t;
    l = cy + (by - cy) * t;
  } else if (a === c) {
    s = (z - bz) / (az - bz);
    t = (z - bz) / (cz - bz);
    u = bx + (ax - bx) * s;
    v = by + (ay - by) * s;
    w = bx + (cx - bx) * t;
    l = by + (cy - by) * t;
  } else {
    s = (z - az) / (bz - az);
    t = (z - az) / (cz - az);
    u = ax + (bx - ax) * s;
    v = ay + (by - ay) * s;
    w = ax + (cx - ax) * t;
    l = ay + (cy - ay) * t;
  }
  let dx = w - u,
    dy = l - v,
    q = clamp(((x - u) * dx + (y - v) * dy) / Math.max(0.0000001, dx * dx + dy * dy), 0, 1);
  return (u + dx * q - x) ** 2 + (v + dy * q - y) ** 2 < r * r;
}
function inCarPark(x, y) {
  if (y < 161.7 || y > 206.7 || x < -21.4 || x > 41.1) return false;
  let a = x + 10.682,
    b = y - 163.36,
    u = a * 0.977189 + b * 0.21237,
    v = b * 0.977189 - a * 0.21237;
  return u > -3.79 && u < 52.43 && v > -0.165 && v < 31.27;
}
// Use the same height limits for pedestrian routes and the ground raster.
const onDezhengSteps = (x, y) =>
  (y > 36.53 && y < 55.9 && Math.abs(x) < 15.97) ||
  (x >= -27.2 && x <= -12.635 && ((y > 41.57 && y < 44.13) || (y > 54.99 && y < 57))) ||
  (x >= -14.29 && x <= -11.64 && y >= 53.65 && y <= 56.99);
// The west gallery meets the raised plaza only at the Wanyou passage.
// Farther south the separate rear flight belongs to Dezheng.
const wanyouPlazaZ = 0.815;
const wanyouStairEdge = (x, y) => {
  if (y >= 89.36 && y < 91.565) return 27.4;
  if (x > 0 && ((y >= 56.42 && y <= 61.2) || (y >= 62.93 && y <= 65.08))) return 26.5;
  return 0;
};
const onWanyouPlaza = (x, y) => {
  if (y < 53.975 || y >= 100.42) return false;
  const u = Math.abs(x);
  // The study wings have short flights. The two auditorium aisles stay
  // level past the drinking stations, then slope down towards the stage.
  if (y >= 91.565) return (u >= 11.284 && u <= 14.024) || (y < 93.57 && Math.abs(u - 22.624) < 1.2);
  if (y >= 90.13 && u < 9.337) return false;
  if (x > 20.71 && x <= 24.61 && y >= 56.18 && y < 56.42) return true;
  if (u <= 25.14 && y >= 85.6 && y < 89.36) return true;
  return u <= 20.71 || u <= wanyouStairEdge(x, y);
};
const onWanyouMainStair = (x, y, z) =>
  z > wanyouPlazaZ + 0.07 && z < 4.45 && Math.abs(x) < 7.1 && y > 78.3 && y < 87.5;
// The outer gallery crosses the ground-floor passage. Retain altitude on every stair.
// Each teaching block has independent offsets for its two end stairs.
const teachingWing = ([x, y, z]) => {
  if (z <= -0.02 || z >= 19.813) return '';
  // The map raster holds only the ground underneath the two raised galleries.
  // Select an upper network by foot height, including small changes at landings.
  const second = Math.abs(z - 4.196) < 0.68;
  if (second || Math.abs(z - 8.208) < 0.68) {
    const eastAxis = 29.84 + (clamp(y, 52.42, 133.4) - 52.42) * (13.11 / 80.98);
    if (
      (x > 10.45 && x < 42.12 && y > 87.76 && y < 91.65) ||
      (Math.abs(x - eastAxis) < 2.2 && y > 52.4 && y < (second ? 141.8 : 132.55))
    ) return y < 85 ? 'lexue' : 'hengxue';
    if (x > 27.45 && x < 33.15 && y > 44.45 && y <= 52.4) return 'lexue';
    if (
      (x > -32.35 && x < -26.66 && y > 44.45 && y <= 105.33) ||
      (x > -31 && x < -10.45 && y > 87.76 && y < 91.65) ||
      (x > -34.43 && x < -27 && y > 100.8 && y < (second ? 125.8 : 121)) ||
      (second && x > -34.4 && x < -23.3 && y > 122.2 && y < 138.63)
    ) return 'boxue';
  }
  // The short flight on the third floor rises above the standard gallery.
  if (z > 8.02 && z < 9.78 && x > 20 && x < 31.55 && y > 47.42 && y < 49.89)
    return 'lexue';
  if (
    (second && Math.abs(x) <= 10.45 && y > 86.3 && y < 105.55) ||
    onWanyouMainStair(x, y, z) ||
    (z > 0.29 && z < 8.65 && x > -34.1 && x < -29.2 && y > 89.5 && y < 97.23)
  ) return 'wanyou';
  if (
    (z > 0.23 && z < 4.76 && x > -38.13 && x < -35.93 && y > 15.2 && y < 24.62) ||
    (second && (
      (x > -38.7 && x < -34.39 && y > -29.2 && y < 25.66) ||
      (x > -35.4 && x < -26.02 && y > 16.35 && y < 23.9) ||
      (x > -31.6 && x < -26.31 && y >= 23.9 && y <= 44.45) ||
      (x > -35.4 && x < -26.02 && y > -29.2 && y < -23.3) ||
      (x > -31.2 && x < -27.2 && y > -116.9 && y < -26.1)
    ))
  ) return 'boxue';
  // Boxue has a glazed west end and a separate flight outside its east end.
  if (
    (x > -89.33 && x < -83.02 && y > 43.845 && y < 49.745) ||
    (x > -38.47 && x < -32.2 && y > 41.34 && y < 44.36 && z > 0.59) ||
    (x > -60.46 && x < -39.32 && y > 41.68 && y <= 44.13 && z > 3.5) ||
    (x > -83.07 && x < -30.38 && y > 44.13 && y < 47.31 && z > 0.617)
  )
    return 'boxue';
  for (const [name, dx, dy, west] of [
    ['lexue', 0, 10, 0],
    ['hengxue', 3.9, 52.919, 8],
  ]) {
    const u = x - dx,
      v = y - dy,
      left = x - west;
    if (
      (u > 81.375 && u < 86.496 && v > 34.132 && v < 40.829) ||
      (left > 32.53 && left < 38.59 && v > 31.36 && v < 34.49 && z > 0.59) ||
      (left >= 38.59 && left < 60.975 && v > 31.55 && v < 34.49 && z > 3.5) ||
      (left > 30.377 && u < 86.496 && v > 33.72 && v < 49.31 && z > 0.617)
    )
      return name;
  }
  return '';
};
const lexueLevel = (p) => !!teachingWing(p);
// Ground floor under the terrace at Wanyou.
const inAuditorium = ([x, y, z]) =>
  Math.abs(x) < 11.54 && y > 90.31 && y < 105.025 && z > -0.02 && z < 1.64;
class WalkSpace {
  constructor(buffer, index, mask) {
    let vs = new Float32Array(buffer),
      list = [],
      trees = [],
      types = new Uint8Array(buffer);
    const size = 2.4,
      cx = 205,
      cy = 250;
    this.size = size;
    this.cx = cx;
    this.cy = cy;
    let bx = (x) => clamp(Math.floor((x + 335) / size), 0, cx - 1),
      by = (y) => clamp(Math.floor((y + 307) / size), 0, cy - 1);
    for (let i = 0; i < cx * cy; i++) {
      list.push([]);
      trees.push([]);
    }
    // Bounds, plane equation, winding and vertices for the structural triangles.
    const maximum = db.colliders || db.main;
    let a = new Float32Array(16 * maximum),
      c = 0;
    this.owners = new Uint8Array(maximum);
    const ranges = new Uint8Array(db.vertices);
    let previous = 0;
    for (const [end, id] of db.sourceRanges || []) {
      ranges.fill(id, previous, end);
      previous = end;
    }
    for (let j = 0; j < db.main; j++) {
      if (!(mask[j >> 3] & (1 << (j & 7)))) continue;
      let ia = index[3 * j] * 5,
        ib = index[3 * j + 1] * 5,
        ic = index[3 * j + 2] * 5;
      let x1 = vs[ia],
        y1 = vs[ia + 1],
        z1 = vs[ia + 2],
        x2 = vs[ib],
        y2 = vs[ib + 1],
        z2 = vs[ib + 2],
        x3 = vs[ic],
        y3 = vs[ic + 1],
        z3 = vs[ic + 2];
      let minx = Math.min(x1, x2, x3),
        maxx = Math.max(x1, x2, x3),
        miny = Math.min(y1, y2, y3),
        maxy = Math.max(y1, y2, y3);
      let minz = Math.min(z1, z2, z3),
        maxz = Math.max(z1, z2, z3);
      let x12 = x2 - x1,
        y12 = y2 - y1,
        z12 = z2 - z1,
        x13 = x3 - x1,
        y13 = y3 - y1,
        z13 = z3 - z1;
      let nx = y12 * z13 - z12 * y13,
        ny = z12 * x13 - x12 * z13,
        nz = x12 * y13 - y12 * x13;
      let slope = nz / Math.sqrt(nx * nx + ny * ny + nz * nz);
      let t = types[ia * 4 + 15];
      if (t !== 58 && maxz - minz < 0.01 && minz > 2.7 && Math.max(maxx - minx, maxy - miny) < 0.69)
        continue;
      if (
        (t === 15 || t === 16 || t === 17 || t === 18 || t === 19) &&
        minz > 2.4 &&
        maxz - minz < 0.9 &&
        Math.max(maxx - minx, maxy - miny) < 0.27
      )
        continue;
      this.owners[c >> 4] = ranges[index[3 * j]];
      a[c] = x1;
      a[c + 1] = y1;
      a[c + 2] = z1;
      a[c + 3] = x2;
      a[c + 4] = y2;
      a[c + 5] = z2;
      a[c + 6] = x3;
      a[c + 7] = y3;
      a[c + 8] = z3;
      a[c + 9] = minz;
      a[c + 10] = maxz;
      a[c + 11] = slope;
      a[c + 12] = minx;
      a[c + 13] = maxx;
      a[c + 14] = miny;
      a[c + 15] = maxy;
      const u = bx(minx - 0.36),
        v = bx(maxx + 0.36),
        p = by(miny - 0.36),
        q = by(maxy + 0.36);
      for (let y = p; y <= q; y++) for (let x = u; x <= v; x++) list[x + y * cx].push(c);
      c += 16;
    }
    this.faces = a.subarray(0, c);
    a = null;
    this.count = c / 16;
    this.bins = list.map((t) => Int32Array.from(t));
    list = null;
    for (let b of db.instance) {
      if (!['fig', 'mid', 'fan', 'royal'].includes(b.style)) continue;
      for (let j = 0, v = b.instances; j < v.length; j += 6) {
        let x = v[j],
          y = v[j + 1],
          z = v[j + 2],
          r = clamp(
            Math.hypot(v[j + 3], v[j + 4]) *
              (b.style === 'fig' ? 0.089 : b.style === 'mid' ? 0.064 : 0.081),
            0.075,
            0.51,
          );
        for (let l = by(y - r - 0.36); l <= by(y + r + 0.36); l++)
          for (let k = bx(x - r - 0.36); k <= bx(x + r + 0.36); k++)
            trees[k + l * cx].push([x, y, z, z + v[j + 5] * 0.7, r]);
      }
    }
    this.trees = trees;
  }
  cell(x, y) {
    return (
      clamp(Math.floor((x + 335) / this.size), 0, this.cx - 1) +
      this.cx * clamp(Math.floor((y + 307) / this.size), 0, this.cy - 1)
    );
  }
  floor(x, y, limit) {
    let b = this.bins[this.cell(x, y)],
      t = this.faces;
    let best = -999;
    // Continuous tread support between the last curved step and the upper gallery.
    if (Math.abs(x) < 5.25 && y > 87.19 && y < 88.15 && limit >= 4.164) best = 4.164;
    for (let k = 0; k < b.length; k++) {
      let i = b[k];
      if (
        t[i + 9] > limit ||
        t[i + 10] <= best ||
        t[i + 11] < 0.584 ||
        x < t[i + 12] - 0.0001 ||
        x > t[i + 13] + 0.0001 ||
        y < t[i + 14] - 0.0001 ||
        y > t[i + 15] + 0.0001
      )
        continue;
      let u = t[i],
        v = t[i + 1],
        a = t[i + 3] - u,
        d = t[i + 4] - v,
        aa = t[i + 6] - u,
        dd = t[i + 7] - v;
      let det = a * dd - aa * d;
      if (Math.abs(det) < 1e-7) continue;
      let l = ((x - u) * dd - (y - v) * aa) / det,
        m = ((y - v) * a - (x - u) * d) / det;
      if (l < -0.00002 || m < -0.00002 || l + m > 1.00002) continue;
      let h = (1 - l - m) * t[i + 2] + l * t[i + 5] + m * t[i + 8];
      if (h <= limit && h > best) best = h;
    }
    return best;
  }
  blocked(x, y, floor, r = bodyRadius) {
    if ((floor < -0.29 && (floor < -7.061 || !inCarPark(x, y))) || !allowedGround(x, y)) return true;
    if (floor < 1.35) {
      // Mesh collision checks the faces. Also reject points inside the solid
      // brickwork at the two fence runs, including when landing from flight.
      if (x >= 81.36 && x < 92.5 && y >= 27.2 && y <= 36.2) {
        if (x <= 90.63 && Math.abs(y - 27.62) <= 0.205) return true;
        const along = (x - 90.63 + 6 * (y - 27.62)) / 37;
        if (along >= 0 && along <= 1.43 &&
            Math.abs(6 * (x - 90.63) - (y - 27.62)) <= 0.205 * Math.sqrt(37)) return true;
      }
      // Pond banks flank the narrow through-path. Check the two shores separately
      // so the bridge remains walkable, including the approach from Lexue.
      if (x > 43.90 && x < 69.35 && y > 65.82 && y < 75.0) {
        if (x > 56.48 || (x < 53.72 && (x - 43.90) * 2.48 + (y - 68.30) * 2.60 >= 0)) return true;
      }
      if (db.lake && x > -132 && x < -107 && y > 90 && y < 118 && onLakeBoundary(x, y, db.lake.edge)) {
        if (!onLakeBoundary(x, y, db.lake.bridge) && !onLakeBoundary(x, y, db.lake.board)) return true;
      }
      if (Math.abs(x - 53.335) < 4.342 + r && Math.abs(y + 2.024) < 6.382 + r) return true;
      if (Math.abs(x - 39.54) < 9.754 + r && Math.abs(y + 2.024) < 2.272 + r) return true;
      if ((x - 2.196) ** 2 + (y + 2.024) ** 2 < (6.458 + r) ** 2) return true;
      if (Math.abs(x - 0.438) < 2.18 + r && Math.abs(y - 11.84) < 0.304 + r) return true;
    }
    let n = this.cell(x, y),
      b = this.bins[n],
      t = this.faces;
    let low = floor + 0.365,
      high = floor + 1.825;
    for (let a of this.trees[n])
      if (a[3] > low && a[2] < high && (x - a[0]) ** 2 + (y - a[1]) ** 2 < (r + a[4]) ** 2) return true;
    for (let k = 0; k < b.length; k++) {
      let i = b[k];
      if (
        t[i + 10] < low ||
        t[i + 9] > high ||
        x < t[i + 12] - r ||
        x > t[i + 13] + r ||
        y < t[i + 14] - r ||
        y > t[i + 15] + r
      )
        continue;
      let ax = t[i],
        ay = t[i + 1],
        az = t[i + 2],
        bx = t[i + 3],
        by = t[i + 4],
        bz = t[i + 5],
        cx = t[i + 6],
        cy = t[i + 7],
        cz = t[i + 8];
      if (
        testSegment(x, y, low, high, ax, ay, az, bx, by, bz, r) ||
        testSegment(x, y, low, high, bx, by, bz, cx, cy, cz, r) ||
        testSegment(x, y, low, high, cx, cy, cz, ax, ay, az, r)
      )
        return true;
      if (t[i + 9] <= low && sliceCrosses(x, y, low, r, ax, ay, az, bx, by, bz, cx, cy, cz)) return true;
      if (t[i + 10] >= high && sliceCrosses(x, y, high, r, ax, ay, az, bx, by, bz, cx, cy, cz))
        return true;
      // Test the cylinder centre against the interior of sloped and overhanging faces.
      let a = bx - ax,
        d = by - ay,
        q = cx - ax,
        p = cy - ay,
        det = a * p - d * q;
      if (Math.abs(det) < 1e-7) continue;
      let l = ((x - ax) * p - (y - ay) * q) / det,
        m = ((y - ay) * a - (x - ax) * d) / det;
      if (l < -0.0001 || m < -0.0001 || l + m > 1.0001) continue;
      let h = (1 - l - m) * az + l * bz + m * cz;
      if (h >= low && h <= high) return true;
    }
    return false;
  }
  safeLanding(x, y, z, search = 7) {
    function pointAt(space, u, v) {
      if (!allowedGround(u, v)) return null;
      let f = space.floor(u, v, z);
      if ((f < -0.28 && !inCarPark(u, v)) || space.blocked(u, v, f, 0.259)) return null;
      if (
        space.access &&
        f >= 0 &&
        f < 0.56 &&
        !inAuditorium([u, v, f]) &&
        !lexueLevel([u, v, f]) &&
        space.access.near(u, v, 0.86, f) < 0
      )
        return null;
      // When landing from flight, avoid balancing on a narrow railing.
      if (f > 1.6) {
        let support = 0;
        for (let [i, j] of [
          [-0.32, 0],
          [0.32, 0],
          [0, -0.32],
          [0, 0.32],
        ])
          if (Math.abs(space.floor(u + i, v + j, f + 0.25) - f) < 0.5) support++;
        if (support < 3) return null;
      }
      return [u, v, f];
    }
    let res = pointAt(this, x, y);
    if (res) return res;
    for (let r = 0.39; r <= search; r += r < 1.6 ? 0.47 : 1.11) {
      let n = Math.min(32, Math.ceil((TAU * r) / 0.53));
      for (let i = 0; i < n; i++) {
        let a = (i * TAU) / n;
        res = pointAt(this, x + Math.cos(a) * r, y + Math.sin(a) * r);
        if (res) return res;
      }
    }
    return null;
  }
  tryStep(p, x, y, r = bodyRadius) {
    let z = this.floor(x, y, p[2] + 0.353);
    if (z < p[2] - 0.61 || this.blocked(x, y, z, r)) return false;
    p[0] = x;
    p[1] = y;
    p[2] = z;
    return true;
  }
  step(p, dx, dy) {
    let n = Math.ceil(Math.sqrt(dx * dx + dy * dy) / 0.093);
    if (n < 1) return 0;
    dx /= n;
    dy /= n;
    let x = p[0],
      y = p[1];
    for (let j = 0; j < n; j++) {
      if (this.tryStep(p, p[0] + dx, p[1] + dy)) continue;
      let first = Math.abs(dx) > Math.abs(dy);
      let ok = false;
      for (let k = 0; k < 2; k++) {
        let hor = k === 0 ? first : !first;
        if (hor && Math.abs(dx) > 0.000008) ok = this.tryStep(p, p[0] + dx, p[1]) || ok;
        if (!hor && Math.abs(dy) > 0.000008) ok = this.tryStep(p, p[0], p[1] + dy) || ok;
      }
      if (!ok) break;
    }
    return Math.hypot(x - p[0], y - p[1]);
  }
  ray(start, u, dist = 620, selected = null) {
    // Ray/triangle picking. Grid traversal is in model space, in world coordinates.
    let b = this.bins,
      t = this.faces,
      last = -2,
      best = dist;
    const [x, y, z] = start,
      [rx, ry, rz] = u;
    const dxy = Math.hypot(rx, ry),
      step = 0.4 / Math.max(0.02, dxy);
    for (let d = 0; d < best; d += step) {
      let a = x + d * rx,
        c = y + d * ry;
      if (a < -335 || a > 146 || c < -306 || c > 284) continue;
      let cell = this.cell(a, c);
      if (cell === last) continue;
      last = cell;
      let v = b[cell];
      for (let j = 0; j < v.length; j++) {
        let k = v[j],
          ax = t[k],
          ay = t[k + 1],
          az = t[k + 2];
        let bx = t[k + 3] - ax,
          by = t[k + 4] - ay,
          bz = t[k + 5] - az;
        let cx = t[k + 6] - ax,
          cy = t[k + 7] - ay,
          cz = t[k + 8] - az;
        let px = ry * cz - rz * cy,
          py = rz * cx - rx * cz,
          pz = rx * cy - ry * cx;
        let det = bx * px + by * py + bz * pz;
        if (Math.abs(det) < 1e-8) continue;
        let tx = x - ax,
          ty = y - ay,
          tz = z - az;
        let h = (tx * px + ty * py + tz * pz) / det;
        if (h < 0 || h > 1) continue;
        let qx = ty * bz - tz * by,
          qy = tz * bx - tx * bz,
          qz = tx * by - ty * bx;
        let w = (rx * qx + ry * qy + rz * qz) / det;
        if (w < 0 || h + w > 1) continue;
        let dd = (cx * qx + cy * qy + cz * qz) / det;
        if (dd > 0.25 && dd < best) {
          best = dd;
          if (selected) selected.zone = this.owners[k >> 4];
        }
      }
    }
    return best === dist ? null : vAdd(start, vMul(u, best));
  }
}
