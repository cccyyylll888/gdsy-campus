const w = new WalkSpace(open('vtx'), idx, new Uint8Array(open('mask')));
// 0.45m grid, second pass removes sealed volumes and unreachable pockets.
const unitCell = 0.45,
  mx = 1064,
  my = 1300,
  minX = -334,
  minY = -304,
  tot = mx * my,
  grid = new Int16Array(tot);
grid.fill(-1);
const at = (x, y) => Math.round((y - minY) / unitCell) * mx + Math.round((x - minX) / unitCell);
const xyz = (i) => [minX + (i % mx) * unitCell, minY + ((i / mx) | 0) * unitCell, grid[i] * 0.01];
const say = (...args) => console.log(((Date.now() - start) / 1000).toFixed(2), ...args);
say('Faces', w.count);
let n = 0;
for (let i = 0; i < tot; i++) {
  let x = minX + (i % mx) * unitCell,
    y = minY + ((i / mx) | 0) * unitCell;
  if (!allowedGround(x, y)) continue;
  let top = onWanyouPlaza(x, y) ? wanyouPlazaZ + 0.07 : 0.53;
  if (y > 78 && y < 114 && Math.abs(x) < 10.8) {
    // The main stair rises in two arcs of 14 and 8 treads, with a level
    // landing between them. Sample the actual mesh below the next tread.
    const d = 33 - Math.hypot(x, y - 112);
    if (d >= -0.4) {
      const run = clamp(d, 0, 14 * 0.335) + Math.max(0, d - 5.69);
      top = Math.min(4.56, wanyouPlazaZ + 0.24 + run * 3.35 / (22 * 0.335));
    }
  }
  // The west ground gallery meets two short Dezheng flights. Never lift the
  // whole raster onto the gallery above.
  if (onDezhengSteps(x, y)) top = 1.083;
  let z = w.floor(x, y, top);
  if (z < -0.012 || w.blocked(x, y, z, 0.322)) continue;
  grid[i] = Math.round(100 * z);
  n++;
}
say('Floor raster', n);
const dirs = [1, mx, -1, -mx],
  pass = new Uint8Array(tot),
  queue = new Int32Array(tot);
let first = at(99, 0),
  a = 0,
  b = 1;
if (grid[first] < 0) throw Error('gate');
queue[0] = first;
pass[first] = 1;
while (a < b) {
  let i = queue[a++];
  for (let d of dirs) {
    let j = i + d;
    if (j <= 0 || j >= tot || pass[j] || grid[j] === -1 || Math.abs(grid[i] - grid[j]) > 35) continue;
    pass[j] = 1;
    queue[b++] = j;
  }
}
say('Accessible area', b, 'cells', Math.floor(b * unitCell ** 2), 'm²');
for (let i = 0; i < tot; i++) if (!pass[i]) grid[i] = -1;
for (let l of locations) {
  let [x, y, z] = l.p,
    i = at(x, y);
  console.log(l.name, grid[i]);
}
fs.writeFileSync('../.build/data/path.gz', zlib.gzipSync(new Uint8Array(grid.buffer), { level: 6 }));
fs.writeFileSync(
  '../.build/data/path.json',
  JSON.stringify({ cell: unitCell, mx, my, minX, minY, cells: b, spotCount: locations.length }),
);
if (b < 10000) throw new Error('Accessible campus is too small. Check the gate and roads.');
