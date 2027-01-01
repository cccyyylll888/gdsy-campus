const w = new WalkSpace(open('vtx'), idx, new Uint8Array(open('mask')));
globalThis.innerWidth = 1420;
globalThis.innerHeight = 881;
let proof = [],
  fails = 0;
function check(note, P, startHeight, want) {
  let p = P[0].slice(0, 2).concat([startHeight]),
    fail = [];
  p[2] = w.floor(p[0], p[1], startHeight + 0.1);
  let ticks = 0,
    total = 0,
    hi = p[2],
    lo = hi;
  for (let j = 1; j < P.length; j++) {
    let [x, y] = P[j - 1],
      dx = P[j][0] - x,
      dy = P[j][1] - y,
      dist = Math.hypot(dx, dy),
      N = Math.ceil(dist / 0.046);
    for (let i = 1; i <= N; i++) {
      let u = x + (dx * i) / N,
        v = y + (dy * i) / N;
      if (!w.tryStep(p, u, v)) {
        fail.push({ seg: j, tick: i, place: [u, v, p[2]].map((t) => +t.toFixed(3)) });
        break;
      }
      hi = Math.max(hi, p[2]);
      lo = Math.min(lo, p[2]);
      ticks++;
      total += dist / N;
    }
    if (fail.length) break;
  }
  let ok = !fail.length && Math.abs(p[2] - want) < 0.13;
  proof.push({ note, ok, lo, hi, ticks, total, fail, end: p });
  if (!ok) {
    console.log('FAIL', note, JSON.stringify(fail).slice(0, 235), p.map((t) => t.toFixed(3)).join(','));
    fails++;
  }
}
// The three classroom wings change floors only at the two end stairs.
// Inspect physical edges so an unintended central flight cannot enter routing unnoticed.
for (const [wing, building, glass, exterior] of [
  ['boxue', '博学楼', '西侧玻璃梯', '东侧外梯'],
  ['lexue', '乐学楼', '东侧玻璃梯', '西侧外梯'],
  ['hengxue', '恒学楼', '东侧玻璃梯', '西侧外梯'],
]) {
  const graph = new IndoorWalk({ world: w }, wing);
  const stairs = new Set();
  graph.links.forEach((links, i) => {
    for (const [j] of links) {
      const a = graph.points[i], b = graph.points[j];
      if (j <= i || Math.abs(a[2] - b[2]) < 0.1) continue;
      const mid = a.map((v, k) => (v + b[k]) / 2);
      const stair = teachingStair(mid);
      if (!stair || stair[0] !== building || positionTitle(mid) !== stair.join(' · '))
        throw Error('Unexpected stair or obscured label ' + [wing, ...mid]);
      stairs.add(stair[1]);
    }
  });
  if (stairs.size !== 2 || !stairs.has(glass) || !stairs.has(exterior))
    throw Error('Expected both end stairs in ' + wing);
}
// Check both entrance bays from the paved apron, across the raised hall, to the
// courtyard. Sample each tread separately so a single ramp cannot pass the test.
for (const [name, building, xs, y0, pitch, heights, back, wallX, corner, sign] of [
  ['Lexue', '乐学楼', [47.54, 55.08], 40.84, 0.33, [0.138, 0.256, 0.374, 0.492], 57.83, 63.41, [60.795, 41.918], -1],
  ['Hengxue', '恒学楼', [54.76, 65.77], 83.759, 0.33, [0.145, 0.263, 0.381, 0.499], 100.892, 70.682617, [68.795, 84.837], -1],
  ['Boxue', '博学楼', [-55.35, -43.24], 42, 0.4, [0.138, 0.258, 0.378], 57.55, -65.47, [-60.24, 41.904], 1],
]) {
  for (const axis of xs) {
    for (const dx of [-0.69, 0, 0.69]) {
      const x = axis + dx;
      for (let j = 0; j < heights.length; j++) {
        const y = y0 + pitch * (j - 0.5);
        const z = w.floor(x, y, 1);
        if (Math.abs(z - heights[j]) > 0.01 || w.blocked(x, y, z))
          throw Error(name + ' entrance tread ' + [j, x, y, z]);
      }
      const title = positionTitle([x, y0 + 0.16, 1.9]);
      if (title !== building + ' · 首层入口') throw Error('Wrong entrance label ' + title);
      pairs145(name + ' entrance ' + x, [[x, y0 - 0.24], [x, back + 0.2]], heights[0], 0.166);
    }
  }
  const [cx, cy] = corner;
  const windowY = name === 'Hengxue' ? cy + 0.95 : cy;
  if (!w.blocked(wallX, windowY, 0.16) || !w.blocked(wallX, cy + 5.93, 0.16))
    throw Error(name + ' missing side room or window');
  const hall = heights[heights.length - 1];
  pairs145(name + ' hall to both end stairs', [
    [sign === 1 ? -80.3 : name === 'Hengxue' ? 45.755 : 37.755, cy + 4], [xs[0], cy + 4], [xs[1], cy + 4],
    [sign === 1 ? -37.577 : name === 'Hengxue' ? 82.06 : 78.16, cy + 4],
  ], 0.166, 0.166);
  if (Math.abs(w.floor(xs[0], cy + 4, 0.72) - hall) > 0.01)
    throw Error(name + ' disconnected entrance hall');
  for (const [i, z] of [4.196, 8.246, 12.296, 16.346].entries()) {
    // Cabinet against the short return, sink on the long rail. Approach from the
    // through gallery, stand at the taps and walk across to the sink.
    const at = (u, v) => [cx + sign * u, cy + v];
    if (!w.blocked(...at(0.32, 1.44), z) || !w.blocked(...at(1.5, 0.36), z))
      throw Error(name + ' missing dispenser or basin at ' + z);
    const stand = at(1.15, 1.47);
    if (teachingWing([...stand, z]) !== name.toLowerCase())
      throw Error(name + ' wrong gallery at ' + z);
    if (positionTitle([...stand, z + 1.64]) !== building + ' · ' + (i + 2) + '楼饮水处')
      throw Error(name + ' wrong drinking station at ' + z);
    pairs145(name + ' water corner ' + z, [at(3.26, 4), at(3.26, 1.47), stand, at(1.8, 1.11)], z, z);
  }
}

// All twelve former upper stair voids stay sealed. At ground level Hengxue's
// former bay is now in a side room, so probe the adjacent full-depth opening.
for (const [name, center, front, bay, groundX, hall] of [
  ['Lexue', 47.635, 47.151, 6.01, 47.635, 0.492],
  ['Hengxue', 63.409, 90.07, 50.48 / 9, 65.77, 0.499],
  ['Boxue', -49.599, 47.171, 54.1 / 9, -49.599, 0.378],
]) {

  // Sample the exact former stair footprint in the resized classroom bays.
  const upperX = (x) => name === 'Hengxue'
    ? x + 8 - 6.45 * clamp((x - 61.6) / 16.05, 0, 1)
    : x;
  const left = center - bay / 2 + 1.458, right = center + bay / 2 - 0.041;
  for (let i = 0; i < 9; i++) {
    // Keep the sample clear of the brick column at the right jamb.
    const x = left + 0.16 + (right - left - 0.76) * i / 8;
    for (let j = 0; j < 8; j++) {
      const y = front + 0.36 + j * 0.42;
      const u = x - center + groundX;
      const ground = w.floor(u, y, 3.1);
      if (Math.abs(ground - hall) > 0.015 || w.blocked(u, y, ground, 0.12))
        throw Error(name + ' blocked hall at ' + [u, y, ground]);
      for (const z of [4.196, 8.246, 12.296, 16.346]) {
        const actual = w.floor(upperX(x), y, z + 0.1);
        if (Math.abs(actual - z) > 0.01)
          throw Error(name + ' missing slab at ' + [upperX(x), y, z, actual]);
      }
    }
  }
  for (const z of [4.196, 8.246, 12.296, 16.346]) {
    const y = front - 1.23;
    pairs145(name + ' continuous gallery ' + z, [[upperX(center - bay), y], [upperX(center + bay), y]], z, z);
    if (!w.blocked(upperX(center), front - 0.19, z))
      throw Error(name + ' missing corridor wall at ' + z);
  }
}

const journey = [
  [47.242, 45.92],
  [31.25, 45.92],
  [31.25, 49.791],
  [29.84, 52.931],
  [30.31, 58.36],
  [35.812, 89.308],
  [40.66, 89.0],
  [61.216, 89.0],
];
for (let j = 1; j <= 2; j++) {
  let z = 0.146 + 4.05 * j;
  check('LX_HX ' + (j + 1) + 'F', journey, z, z);
  check('HX_LX ' + (j + 1) + 'F', [...journey].reverse(), z, z);
  const gp = [
    [39.495, 45.904],
    [31.25, 45.904],
    [31.25, 49.791],
    [29.84, 52.931],
    [30.31, 58.36],
    [35.886, 89.767],
    [19.36, 89.767],
    [11.611, 89.767],
  ];
  check('LX_WY ' + (j + 1) + 'F', gp, z, z);
  check('WY_LX ' + (j + 1) + 'F', [...gp].reverse(), z, z);
  let b = [
    [-53.55, 45.886],
    [-31.36, 45.886],
    [-31.36, 49.886],
    [-28.92, 53.036],
    [-28.92, 89.87],
    [-11.65, 89.87],
  ];
  check('BX_WY ' + (j + 1) + 'F', b, z, z);
  check('WY_BX ' + (j + 1) + 'F', [...b].reverse(), z, z);
}

// Physical routes, independent of the tour camera.
function pairs145(name, pts, a, b) {
  check(name, pts, a, b);
  check(name + ' rev', pts.slice().reverse(), b, a);
}
// Supplementary photographs. Both directions, including the upper dining entrance.
pairs145('Boxue to track via Gezhi', [[-52.72,73.43],[-57.57,69.70],[-60.11,67.82],[-64.17,66.85],[-70.67,67.62],[-76.17,66.76],[-83.66,66.08],[-87.94,66.17],[-93.44,66.13],[-97.8,65.98]], .14,.14);
pairs145('Gym exhibition passage', [[-35.83,10.79],[-35.83,-18.8]],.164,.164);
pairs145('Gym entrance under lanterns', [[-34.15,-2.7],[-41.14,-2.7]],.164,.164);
const food24 = turn145(-138.825,-129.356, Math.PI * .5 + .075);
// The portal opens to the NE. Inside, the first-floor passage still turns west.
const neDoor = turn145(-138.825, -129.356, Math.PI * .75);
for (const lateral of [0, -0.95, 0.95]) {
  pairs145('Dining NE rotunda ' + lateral, [
    ...[[lateral,-22.1],[lateral,-11],[lateral,-4.46],[lateral,-1.6],[lateral,0]].map(neDoor),
    ...[[lateral,2],[lateral,5.38]].map(food24),
  ],.116,.451);
}
// The old diagonal landing is beside the new planter. Check its former upper doorway
// directly, then walk the pavement along the north edge of the flowerbed.
for (const lateral of [-0.5, 0, 0.5]) {
  for (let i = 0; i <= 43; i++) {
    const [x, y] = food24([13.372 + lateral, 2.74 + i * 0.1]);
    if (w.floor(x, y, 5.2) >= 4.5) throw Error('Unexpected upper landing at ' + [x, y]);
  }
}
pairs145(
  'Dining pavement beside former diagonal landing',
  [[14.65, 2.74], [14.65, 7.04]].map(food24),
  0.131,
  0.131,
);
function turn145(x, y, a) {
  return ([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
}
let d145 = turn145(-165.1, -127.6, 0.075);
let l145 = turn145(-28.98, 173.534, 0);
pairs145(
  'WY steps',
  [
    [0, 64.42],
    [0, 99.11],
    [1.995, 101.66],
    [1.973, 105.32],
  ],
  wanyouPlazaZ,
  4.19,
);
pairs145(
  'CS entrance',
  [
    [42.0667, 124.8943],
    [43.0459, 133.2519],
    [43.6457, 138.3261],
  ],
  0.114,
  0.16,
);
pairs145(
  'Ref hall',
  [
    d145([36.7, -3.72]),
    ...[[4.7,-11.7],[0,-14]].map(food24),
    ...[[0,-13.5],[0,-4.46],[0,0]].map(neDoor),
    d145([20.5,-3.72]),
    d145([-11.53,-3.72]),
  ],
  0.098,
  0.448,
);
pairs145(
  'Library access',
  [
    [57.302, -9.72],
    [57.302, 3.184],
    [39.789, 3.184],
    [40.549, 5.482],
    [40.549, 10.591],
    [56.194, 10.591],
  ].map(l145),
  0.115,
  0.286,
);

const g13 = turn145(-10.682, 163.36, 0.214);
const garage13a = [
  [0, -2.17],
  [0, 2.611],
  [0, 7.918],
  [0, 15.322],
  [0, 23.918],
  [0.51, 25.239],
  [3.693, 25.339],
  [6.581, 23.925],
  [7.639, 19.227],
  [7.672, 9.05],
  [7.663, 5.773],
  [8.75, 4.54],
  [10.915, 4.366],
  [36.8, 4.366],
  [40.151, 4.63],
  [41.932, 7.07],
  [41.996, 12.564],
].map(g13);
pairs145('L13 main to B1', garage13a.slice(0, 12), 0.225, -3.472);
pairs145('L13 B1 to B2', garage13a.slice(11), -3.472, -6.908);
const ll13a = [-6.908, -3.472, 0.286, 4.244, 8.202, 12.23, 16.253, 20.278];
const land13a = [
  [1.047, 178.137],
  [1.047, 184.862],
  [3.213, 184.862],
  [3.213, 178.137],
];
for (let k = 0; k < ll13a.length - 1; k++) pairs145('L13 stairs ' + k, land13a, ll13a[k], ll13a[k + 1]);
pairs145(
  'L13 side door',
  [
    [11.32, 176.713],
    [6.041, 176.713],
    [3.78, 177.965],
    [1.047, 178.114],
  ],
  0.286,
  0.286,
);
pairs145(
  'L13 terrace',
  [
    [1.047, 178.118],
    [6.515, 177.295],
    [6.516, 187.719],
    [9.722, 188.546],
  ],
  4.244,
  4.244,
);
pairs145(
  'L13 front stair',
  [
    [31.852, 174.538],
    [38.521, 174.538],
    [38.521, 176.557],
    [31.852, 176.557],
  ],
  0.286,
  4.244,
);
pairs145(
  'East exterior landing',
  [
    [31.852, 176.557],
    [31.852, 174.538],
  ],
  4.244,
  4.244,
);
pairs145(
  'East exterior stair to 3F',
  [
    [31.852, 174.538],
    [38.521, 174.538],
    [38.521, 176.557],
    [31.852, 176.557],
  ],
  4.244,
  8.202,
);
pairs145(
  'East 3F stair to special collections',
  [
    [31.852, 176.557],
    [31.28, 177.798],
    [31.28, 180.927],
    [31.28, 184.512],
    [30.524, 186.311],
    [29.117, 188.274],
    [26.878, 188.819],
  ],
  8.202,
  8.202,
);

pairs145(
  'L13 third lobby',
  [
    [3.213, 178.137],
    [5.913, 178.274],
    [6.286, 184.71],
    [8.755, 189.066],
    [14.132, 189.127],
    [24.367, 189.034],
    [26.878, 188.819],
    [26.629, 185.887],
    [24.3, 185.777],
  ],
  8.202,
  8.202,
);
pairs145(
  'L13 third special',
  [
    [24.3, 185.777],
    [23.357, 185.699],
    [23.697, 180.419],
    [21.656, 180.518],
    [12.778, 180.601],
    [12.664, 185.939],
  ],
  8.202,
  8.202,
);
pairs145(
  'L13 B1 stair landing',
  [
    [7.63, 10.384],
    [12.27, 10.387],
    [15.811, 10.498],
    [15.915, 11.35],
  ]
    .map(g13)
    .concat([[3.213, 178.137]]),
  -3.472,
  -3.472,
);
pairs145(
  'L13 B2 stair landing',
  [
    [7.63, 10.384],
    [12.27, 10.387],
    [15.811, 10.498],
    [15.915, 11.35],
  ]
    .map(g13)
    .concat([[3.213, 178.137]]),
  -6.908,
  -6.908,
);

pairs145(
  'BB South',
  [
    [-86.42, -106.445],
    [-86.42, -97.161],
    [-86.42, -89.204],
  ],
  0.117,
  0.128,
);

// The old trackside stair footprint is now flat pavement.
pairs145(
  'Dining former track stair at grade',
  [[-141.22, -114.84], [-156.843, -114.84]],
  0.115,
  0.115,
);
// The upper hall moved in local Y. Keep d145 unchanged for all ground-floor tests.
const diningUpper = (x, y) => d145([x, y - 9.35]);
const diningAscent = (y) => [
  [-137.5, -119.48],
  [-139.25, -119.48], // Pass the outer rotunda column before spreading across the treads.
  [-140.22, y],
  [-156.15, y],
  diningUpper(9.322, 13.954),
  diningUpper(9.322, 10.218),
  diningUpper(5.194, 10.218),
];
// Cross the two shallow steps from the track and try three lanes on the one flight.
for (const offset of [0, 0.77, -0.77]) {
  pairs145(
    'Dining westbound stair offset ' + offset,
    [[-137.5, -114], ...diningAscent(-119.48 + offset)],
    0.115,
    5.009,
  );
}
pairs145(
  'Dining rotunda through forecourt and upstairs door',
  [neDoor([0, -4.46]), neDoor([0, -7]), [-136, -123], ...diningAscent(-119.48)],
  0.447,
  5.009,
);
pairs145(
  'Dining counter and first floor round tables',
  [[20, -3.91], [-11.55, -3.91], [-11.55, -8.28], [-6.4, -8.28]].map(d145),
  0.448,
  0.448,
);
// Walk from the new exterior landing through the north hall into the south bay.
const diningAisle = [[9.322, 0.868], [15.78, 0.868], [15.78, -7.66]];
pairs145(
  'Dining north door to south counter',
  [diningUpper(9.322, 13.954), ...diningAisle.map(d145), ...[[15.78, -9.54], [-5.8, -9.54]].map(d145)],
  5.009,
  5.009,
);
pairs145(
  'Dining exterior stair through both halls to third floor',
  [
    ...diningAscent(-119.48).slice(0, -1),
    ...diningAisle.slice(1).map(d145),
    ...[[2.64, -7.66], [2.64, 0.72], [13.93, 0.72]].map(d145),
  ],
  0.447,
  9.67,
);

pairs145(
  'Bunk sample',
  [
    [3.658, -55.931],
    [3.658, -45.123],
  ],
  4.41,
  4.407,
);
pairs145(
  'Eastern lane',
  [
    [89.87, 53.98],
    [90.39, 60.1],
    [92.34, 78.1],
    [94.46, 95.58],
    [95.7659, 109.3678],
  ],
  0.112,
  0.112,
);
// 149: both original doors remain on the south side of Wanyou. 110: upper rows
// are behind the audience. The stage looks south from the Chengyuntan side.
pairs145(
  'WY doors',
  [
    [-12.675, 83.116],
    [-12.675, 101.114],
    [12.673, 101.114],
    [12.673, 83.114],
  ],
  wanyouPlazaZ,
  wanyouPlazaZ,
);
for (const sign of [-1, 1]) {
  pairs145(
    'WY rows ' + sign,
    [
      [sign * 12.68, 84.86],
      [sign * 12.68, 101.193],
      [sign * 3.855, 101.193],
      [sign * 3.855, 91.524],
      [0, 91.524],
    ],
    wanyouPlazaZ,
    1.181,
  );
  pairs145(
    'WY stage ' + sign,
    [
      [sign * 12.68, 84.86],
      [sign * 12.68, 101.193],
      [0, 101.193],
      [0, 103.119],
    ],
    wanyouPlazaZ,
    0.584,
  );
}
// Keep this regression test independent of light and of the generated screenshots.
function wyHeight(x, y) {
  return w.floor(x, y, 1.39);
}
// The north forecourt and the central plaza share one high surface.
// At each entrance check all four treads and follow the landing far enough
// to catch an unintended second flight back down to the old ground plane.
function wySurface(x, y, expected) {
  const z = wyHeight(x, y);
  if (Math.abs(z - expected) > 0.024 || w.blocked(x, y, z))
    throw Error('Wanyou surface ' + [x, y, z, expected]);
}
for (const sign of [-1, 1]) {
  const entries = sign < 0 ? [89.78, 90.832] : [58, 64.1, 89.78];
  for (const y of entries) {
    const north = y >= 89.36, edge = north ? 27.4 : 26.5, pitch = north ? 0.31 : 0.34;
    for (let j = 0; j < 4; j++)
      wySurface(sign * (edge - pitch * (j + 0.5)), y, 0.165 + 0.1625 * (j + 1));
    for (let x = edge - 4 * pitch - 0.05; x > 22.6; x -= 0.1)
      wySurface(sign * x, y, 0.815);
  }
  wySurface(sign * 22.634, 91.98, 0.815);
  for (let j = 0; j < 4; j++)
    wySurface(sign * 22.634, 92.82 + j * 0.3, 0.815 - (j + 1) * 0.15775);
  for (const y of [91.98, 92.82, 93.72, 94.88, 95.7, 96.88, 98.06, 99.24, 100.42])
    wySurface(sign * 12.68, y, 0.815 - 0.631 * Math.max(0, y - 95.7) / 4.72);
}
// Sweep across the actual collision mesh in both directions, independent
// of the labels and the routing mask. The planted strip must not offer a
// second crossing immediately before the Wanyou entrance or near Dezheng.
for (const sign of [-1, 1]) {
  let openings = 0, previous = false;
  for (let i = sign < 0 ? 571 : 856; i <= 915; i++) {
    const y = i / 10, foot = sign < 0 ? -28.92 : eastGalleryX(y);
    const deck = sign * (y < 85.6 ? 19.65 : 22.63);
    // A railing over a redundant flight must not hide the old tread profile.
    if (y < 89.36 && [0, 1, 2, 3].every(j =>
      Math.abs(wyHeight(sign * (26.5 - 0.34 * (j + 0.5)), y) - (0.165 + 0.1625 * (j + 1))) < 0.024))
      throw Error('Redundant Wanyou stair ' + [sign, y]);
    const crosses = (a, b) => {
      const p = [a, y, wyHeight(a, y)], n = Math.ceil(Math.abs(b - a) / 0.06);
      if (w.blocked(...p)) return false;
      for (let k = 1; k <= n; k++)
        if (!w.tryStep(p, a + (b - a) * k / n, y)) return false;
      return true;
    };
    const up = crosses(foot, deck), down = crosses(deck, foot);
    if ((up || down) && y < 89.36) throw Error('Unexpected Wanyou crossing ' + [sign, y]);
    if (up && down && !previous) openings++;
    previous = up && down;
  }
  if (openings !== 1) throw Error('Wanyou entrance count ' + [sign, openings]);
}
pairs145('West gallery past the planted strip', [[-28.92, 57.2], [-28.92, 91.1]], 0.165, 0.185);
for (const y of [58, 64.1, 86.74, 89.78]) {
  const west = -28.92, east = eastGalleryX(y);
  for (const x of [west, east]) {
    const low = wyHeight(x, y);
    if (low < 0.1 || low > 0.23 || wyHeight(Math.sign(x) * 16, y) - low < 0.56)
      throw Error('Wanyou gallery elevation ' + [x, y, low]);
  }
  // Retain the original endpoints, following the real entrances around the railings.
  const crossing = y < 80 ? [
    [west, y], [west, 56], [-14, 56], [-12.24, 55.51], [-12.24, 53.4],
    [-10.7, 53.4], [-10.7, y], [east, y],
  ] : [
    [west, y], ...(y === 89.78 ? [] : [[west, 89.78]]),
    [-12.68, 89.78], [-12.68, 77.6], [12.68, 77.6], [12.68, 89.78],
    ...(y === 89.78 ? [] : [[eastGalleryX(89.78), 89.78]]), [east, y],
  ];
  pairs145('Wanyou gallery to gallery ' + y, crossing, 0.165, 0.165);
}
for (const x of [-1.25, 0, 1.25]) {
  for (let y = 56; y < 78.98; y += 0.25) wySurface(x, y, 0.815);
  for (let j = 0; j < 22; j++) {
    const d = 0.335 * (j + 0.5) + (j < 14 ? 0 : 1);
    const y = 112 - Math.sqrt((33 - d) ** 2 - x ** 2), z = w.floor(x, y, 4.45);
    if (Math.abs(z - (0.815 + (j + 1) * 3.35 / 22)) > 0.025)
      throw Error('Wanyou curved stair ' + [x, y, j, z]);
  }
  pairs145('Wanyou plaza axis ' + x, [[x, 52], [x, 88.2]], 1.003, 4.195);
}
for (const sign of [-1, 1]) {
  for (let j = 0; j < 9; j++) {
    const measured = wyHeight(sign * 3.855, 99.958 - 0.924 * j);
    if (Math.abs(measured - (0.185 + 0.1245 * j)) > 0.033)
      throw Error('Wanyou tier direction or elevation ' + [sign, j, measured]);
  }
}
if (Math.abs(wyHeight(0, 103.11) - 0.584) > 0.035 || wyHeight(0, 91.41) < 1.12)
  throw Error('Wanyou stage must be on the north side');
for (let a of [-1, 1])
  pairs145(
    'Study wing ' + a,
    [
      [a * 22.634, 86.748],
      [a * 22.634, 93.613],
      [a * 23.2, 94.811],
      [a * 23.2, 103.327],
    ],
    wanyouPlazaZ,
    0.188,
  );
function gym145([x, y]) {
  return [x - 73.16, y - 2.65];
}
pairs145(
  'Gym entry',
  [
    [45.385, 0],
    [33.54, 0],
    [28.55, 0],
    [4.853, 0],
    [-19.62, 0],
    [-24.72, 0],
    [-29.18, 0],
  ].map(gym145),
  0.122,
  1.645,
);
for (let s of [-1, 1])
  pairs145(
    'Gym balcony ' + s,
    [
      [33.749, 0],
      [20.771, 0],
      [12.67, 24.186 * s],
      [14.18, s * 24.186],
      [23.643, s * 24.186],
      [23.397, s * 17.483],
      [23.397, 0],
    ].map(gym145),
    0.234,
    4.51,
  );
pairs145(
  'Gym cabinet',
  [
    [33.008, 0],
    [31.318, 0],
    [31.318, 15.226],
  ].map(gym145),
  0.23,
  0.23,
);
let S = JSON.parse(load('../reference.json'));
for (let name of [
  'bxhall',
  'hxhall',
  'lxhall',
  'pavilion',
  'courtwood',
  'tennis',
  'wanyouentry',
  'yardE',
  'approach1',
  'approach-1',
  'axis',
  'entry',
  'sidegate',
  'portraits',
  'portraitsN',
]) {
  let pts = S.paths.find((k) => k.key === name).p;
  let a = name === 'pavilion' ? 0.43 : 0.12,
    b = name === 'pavilion' ? 0.42 : 0.14;
  if (name === 'hxhall') a = 0.499; // This path begins on the uppermost entrance tread.
  if (name === 'wanyouentry') b = wanyouPlazaZ;
  if (name === 'courtwood') {
    a = 0.236;
    b = 0.125;
  }
  check(name, pts, a, b);
  check(name + ' rev', pts.slice().reverse(), b, a);
}
for (let a of [-1, 1])
  pairs145(
    'Garden through ' + a,
    [
      [12.4, -2.024 + a * 10.448],
      [19.24, -2.024 + a * 10.448],
      [26.69, -2.024 + a * 10.448],
      [59.26, -2.024 + a * 10.448],
      [64.172, -2.024 + a * 10.448],
    ],
    0.216,
    0.153,
  );
pairs145(
  'Library B2 connection',
  [
    [41.996, 12.564],
    [32.483, 12.54],
    [22.262, 12.531],
    [21.888, 10.407],
    [15.811, 10.498],
    [12.27, 10.387],
    [7.63, 10.384],
  ].map(g13),
  -6.908,
  -6.908,
);
pairs145(
  'Library floors 2-3',
  [
    [3.213, 178.137],
    [1.047, 178.137],
  ],
  8.202,
  8.202,
);
pairs145(
  'Library front stairs to hall',
  [
    [31.852, 176.557],
    [30.812, 176.577],
    [28.61, 176.441],
    [6.515, 177.295],
    [3.213, 178.137],
  ],
  4.244,
  4.244,
);
pairs145(
  'Library ground hall',
  [
    [1.047, 178.137],
    [3.213, 178.137],
    [3.78, 177.965],
    [6.041, 176.713],
    [11.32, 176.713],
    [28.293, 176.741],
  ],
  0.286,
  0.286,
);
pairs145(
  'Wanyou stage behind lectern',
  [
    [-5.013, 103.006],
    [-5.013, 103.697],
    [-6.861, 103.697],
    [-6.861, 102.735],
    [-8.607, 102.735],
  ],
  0.584,
  0.584,
);
// Straight lines test the width of the passages under the teaching blocks.
// The first few metres of the west gallery are also visible under the gym canopy.
for (const [tag, x, start] of [
  ['BX', -28.92, -3.1],
  ['LX', 29.84, 33.65],
]) {
  for (const dx of [0, -1, 1, -1.14, 1.14]) {
    const a = Math.abs(dx) > 1 ? 40.65 : start;
    pairs145(
      tag + ' gallery ' + dx,
      [
        [x + dx, a],
        ...(tag === 'BX'
          ? [[x + dx, 106.875], [-32.43 + dx, 106.875], [-32.43 + dx, 122.38], [-28.92 + dx, 125.09]]
          : [[x + dx, 52.42], [x + dx, 58.36], [35.815 + dx, 89.32]]),
      ],
      0.15,
      0.165,
    );
  }
}
// The west gallery now passes through Wanyou to the recessed Gezhi doorway.
// Use the same collision data and eye clearance as free walking in the browser.
for (const dx of [-.84, 0, .84]) {
  pairs145('BX to Gezhi upper gallery ' + dx, [
    [-28.92 + dx, -3.1], [-28.92 + dx, 106.875], [-32.43 + dx, 106.875], [-32.43 + dx, 122.38], [-28.92 + dx, 124.819], [-27.62 + dx, 126.32],
    [-27.62 + dx, 136.52], [-27.837 + dx, 137.15], [-27.87 + dx, 137.745 + dx * .37],
  ], .15, 3.823);
}
pairs145('BX full gallery to Gezhi return', [[-28.92,-3.1],[-28.92,106.875],[-32.43,106.875],[-32.43,122.38],[-28.92,124.82],[-27.62,126.32],[-27.62,136.53],[-27.83,137.14],[-27.87,137.86],[-29.75,137.05],[-32.68,135.85],[-34.01,135.22],[-35.57,134.43],[-37.25,133.61],[-39.99,133.8]], .165, 3.82);
pairs145('Gezhi side passage', [[-32.43, 108.75], [-32.43, 122.55], [-28.92, 124.57],
  [-25.605, 124.957], [-25.29, 125.48], [-25.29, 136.51], [-27.826,136.54], [-27.834,137.83]], 4.195,3.823);
pairs145('West study doorway', [[-28.92,89.78], [-22.63,89.78], [-22.63,98.28]], .165,.184);
pairs145('Grove platform', [[-113.66,33.65],[-113.66,43.13], [-115.56,43.13], [-115.56,41.84]],.102,.486);
pairs145('South stadium South', [[-223.95, -78.585], [-225.3, -78.585], [-225.3, -77.5], [-225.3, -71.89], [-225.3, -67.42], [-226.16, -67.42], [-232.24, -67.42], [-233.2, -67.42]], 0.105, 5.952);
pairs145('South stadium North', [[-223.95, 33.915], [-225.3, 33.915], [-225.3, 32.95], [-225.3, 27.34], [-225.3, 22.58], [-226.16, 22.58], [-232.24, 22.58], [-233.2, 22.58]], 0.104, 5.952);
pairs145('South stadium Center_S', [[-223.79, -39.62], [-225.18, -39.62], [-225.18, -38.71], [-225.18, -33.43], [-225.18, -28.51], [-226.16, -28.51], [-232.24, -28.51], [-233.2, -28.51]], 0.175, 5.952);
pairs145('South stadium Center_N', [[-223.79, -6.62], [-225.18, -6.62], [-225.18, -7.53], [-225.18, -12.96], [-225.18, -16.98], [-226.16, -16.98], [-232.24, -16.98], [-233.2, -16.98]], 0.175, 5.952);
pairs145('South stadium Center', [[-225.18, -33.43], [-225.18, -12.96]], 3.072, 3.072);
pairs145('South stadium rear', [[-232.655, -76.7884], [-232.655, 32.1318]], 5.952, 5.952);
pairs145('South stadium Upper', [[-233.35, -49.96], [-235.008, -49.96], [-235.008, -48.94], [-235.008, -44.2508], [-235.008, -42.1592], [-235.008, -37.47], [-235.008, -36.545], [-240.35, -36.545]], 5.952, 9.631);
pairs145('South reading entrance', [[21.49,168.75],[20.78,170.727],[20.366,171.867],[20.08,172.804],[20.08,175.98]], .17,.286);
// East stair at the Lexue motto wall. Walk each tread, including the switchbacks.
for (const d of [-0.35, 0, 0.35]) {
  const a = 85.06 + d,
    b = 82.59 + d;
  const flights = [[a, 45.461]];
  for (let f = 1; f <= 4; f++) {
    flights.push([a, 50.031], [b, 50.031], [b, 45.461]);
    if (f < 4) flights.push([a, 45.461]);
  }
  pairs145('LX glass stair 1–5 ' + d, flights, 0.166, 16.346);
}
// Seven risers connect the open third-floor gallery to the Dezheng landing.
for (const dy of [-0.42, 0, 0.42]) {
  const y = 48.64 + dy;
  pairs145(
    'LX–Dezheng 3F stair ' + dy,
    [
      [33.8, 45.92],
      [31.25, 45.92],
      [31.25, y],
      [24.62, y],
    ],
    8.24,
    9.43,
  );
}
pairs145(
  'North gallery to Dezheng 3F stair',
  [
    [31.25, 64.1],
    [30.14, 58.4],
    [29.7, 52.43],
    [29.84, 48.64],
    [24.62, 48.64],
  ],
  8.24,
  9.43,
);
pairs145(
  'LX west end to east stair 3F',
  [
    [33.8, 45.92],
    [80, 45.92],
    [82.59, 45.461],
  ],
  8.246,
  8.246,
);
pairs145(
  'LX west end to east stair 5F',
  [
    [33.8, 45.92],
    [80, 45.92],
    [82.59, 45.461],
  ],
  16.346,
  16.346,
);
// The outer flight is independent of the five-floor glazed stair.
// West teaching flights, glass returns and a full traversal of each projected gallery.
for (const [name, dx, dy, west] of [
  ['Lexue', 0, 10, 0],
  ['Hengxue', 3.9, 52.919, 8],
]) {
  const facadeStair = [[37.755 + west, 35.92 + dy]],
    glazed = [[78.16 + dx, 35.92 + dy], [82.59 + dx, 35.461 + dy]];
  for (const h of [4.196, 8.246, 12.296, 16.346]) {
    facadeStair.push(
      [37.755 + west, 33.633 + dy],
      [33.174 + west, 33.633 + dy],
      [33.174 + west, 32.147 + dy],
      [37.755 + west, 32.147 + dy],
      [37.755 + west, 35.92 + dy],
    );
    glazed.push(
      [85.06 + dx, 35.461 + dy],
      [85.06 + dx, 40.031 + dy],
      [82.59 + dx, 40.031 + dy],
      [82.59 + dx, 35.461 + dy],
    );
    pairs145(
      name + ' outer gallery to glass at ' + h,
      [
        [37.755 + west, 35.92 + dy],
        [40.94 + west, 35.92 + dy],
        [40.94 + west, 33.04 + dy],
        [58.25 + west, 33.04 + dy],
        [58.25 + west, 35.92 + dy],
        [80 + dx, 35.92 + dy],
        [82.59 + dx, 35.461 + dy],
      ],
      h,
      h,
    );
  }
  pairs145(name + ' outside stair 1–5', facadeStair, 0.166, 16.346);
  pairs145(name + ' glazed stair 1–5', glazed, 0.166, 16.346);
}
// Boxue's western stair is behind the preserved two-sided curtain wall.
for (const delta of [-0.35, 0, 0.35]) {
  const a = -87.8364 + delta,
    b = -85.1898 + delta,
    travel = [[-80.3, 45.92], [-83.18, 45.42], [-83.635, 45.37], [b, 45.02]];
  for (let f = 0; f < 4; f++) {
    travel.push([a, 45.02], [a, 49.1417], [b, 49.1417], [b, 45.02]);
  }
  travel.push([-83.635, 45.37], [-83.18, 45.42], [-80.3, 45.92]);
  pairs145('Boxue glazed stair 1–5 ' + delta, travel, 0.166, 16.346);
}
for (const h of [0.166, 4.196, 8.246, 12.296, 16.346]) {
  pairs145('Boxue gallery to western glass at ' + h, [
    [-37.577, 45.952], [-80.3, 45.92], [-83.18, 45.42], [-83.635, 45.37],
    [-85.1898, 45.02], [-87.8364, 45.02],
  ], h, h);
  if (!w.blocked(-87.061, 43.93, h) || !w.blocked(-89.27, 45.94, h))
    throw Error('Boxue glass missing at floor ' + h);
}
// The old horizontal strip at the second-floor return crossed this stair opening.
for (const d of [-0.2, 0, 0.2]) {
  const a = -37.577 - d, b = -32.996 - d;
  const route = [[-37.577, 45.952]];
  for (let k = 0; k < 4; k++) {
    route.push(
      [a, 43.665 + d],
      [b, 43.665 + d],
      [b, 42.179 + d],
      [a, 42.179 + d],
      [a, 45.952],
    );
  }
  pairs145('Boxue outside stair 1–5 ' + d, route, 0.166, 16.346);
}
pairs145(
  'Lexue from upper gallery through classroom door',
  [
    [52.12, 45.92],
    [52.12, 48.5],
    [52.12, 52.48],
  ],
  4.196,
  4.196,
);
pairs145(
  'Boxue through office door to rear aisle',
  [
    [-72.03, 45.92],
    [-72.03, 48.76],
    [-71.39, 48.76],
    [-71.39, 52.3],
    [-75.45, 52.3],
    [-75.45, 56.58],
  ],
  0.166,
  0.166,
);
// Walk the two risers next to the silver pier, then cross the flower bridge
// and enter the upper arcade at Boxue. The same wall used to close both floors.
for (const y of [19.816, 19.936, 20.003]) {
  pairs145(
    'Gym–Boxue flower bridge ' + y,
    [
      // The old straight approach crossed the new stairwell. Round its head,
      // then use the narrow walkway between the two sets of railings.
      [-36.41, 14.37],
      [-35.167, 14.37],
      [-35.167, y],
      [-31.633, y],
      [-28.92, y],
      [-28.92, 45.886],
      [-31.36, 45.886],
      [-31.36, 49.886],
      [-28.92, 53.036],
      [-28.92, 89.31],
    ],
    4.502,
    4.196,
  );
}
// The north stair has a landing between the two flights. Check ascent, descent
// and the height at each tread separately, including both edges of the walkway.
for (const x of [-37.66, -37.04, -36.42]) {
  pairs145('Gym north stair ' + x,
    [[x, 27.01], [x, 24.68], [x, 19.81], [x, 14.38], [-35.165, 14.38],
     [-35.165, 19.936], [-31.633, 19.936], [-28.92, 19.936]], .147, 4.195);
  for (let i = 0; i < 2; i++) {
    for (let j = 0; j < 14; j++) {
      const step = 14 * i + j + 1;
      const y = 24.49 - i * (13 * .304 + 1.34) - (j + .45) * .304;
      const height = .155 + step * (4.502 - .155) / 28;
      if (Math.abs(w.floor(x, y, height + .06) - height) > .015)
        throw Error('Gym north tread ' + [x, y, step]);
    }
  }
}
pairs145('Shop to covered walkway', [[.25, -83.49], [4.28, -83.49], [8.01, -83.49], [13.24, -83.49]], .12, .12);
// Local aerial, 01:52–03:00. Exercise both directions on the newly modelled walks.
for (const sx of [54.61, 55.1, 55.59]) {
  pairs145('Aerial pond crossing ' + sx, [[sx, 59.9], [sx, 70.4], [sx, 84.22], [sx, 85.54]], 0.15, 0.499);
}
pairs145('Aerial pond east bank', [[54.9, 62.1], [71.11, 62.1], [71.11, 82.45], [54.9, 82.45]], .145, .15);
pairs145('Aerial pond west bank', [[55.1, 62.1], [42.53, 62.1], [42.53, 82.45], [55.1, 82.45]], .145, .15);
pairs145('Aerial dorms through covered walk', [[-34.51,-83.41],[-23.11,-83.41],[28.09,-83.54],[55,-83.5],[65.44,-83.52]],.09,.09);
pairs145('Aerial shop approach', [[6.43,-79.6],[6.43,-84.65]], .12,.12);
pairs145('Aerial library arc and plaza', [[-44.6,144],[-33,149.3],[-24,153.25],[-14.75,156.1],[-6.115,157.98],[3,159.2],[29,160.1]],.12,.14);
// The standalone northeast block and the building with rooftop courts are omitted.
// Sample both former footprints against the actual walk mesh, including collider heights.
for (const [tag,x,y,a,dx,dy] of [
  ['annex',81.38,164.84,-.15,6,12],
  ['courts',58.11,201.67,.51,13,15],
]) {
  const xy = (u,v) => [x + u*Math.cos(a) - v*Math.sin(a), y + u*Math.sin(a) + v*Math.cos(a)];
  pairs145('Northeast ' + tag + ' E-W',[xy(-dx,0),xy(dx,0)],.08,.08);
  pairs145('Northeast ' + tag + ' N-S',[xy(0,-dy),xy(0,dy)],.08,.08);
  for (let u=-dx;u<=dx;u+=2) for (let v=-dy;v<=dy;v+=2) {
    const [X,Y]=xy(u,v);
    const h=w.floor(X,Y,30);
    if (!Number.isFinite(h) || h < -.2 || h > .35) throw Error('Northeast ground '+[tag,X,Y,h]);
  }
}
for (const [x,y] of [[49,70.2],[62,70.2],[68,68.8]]) {
  if (!w.blocked(x,y,.165)) throw new Error('Pond water must not be walkable');
}
// The combined model includes the gate wall, hedges, benches and trees.
// Check each street and connector in the same collision scene as the browser.
const outsideRoutes = new Set([
  'westgarden',
  'teachW',
  'westgarden2',
  'yardN',
  'ne',
  'eastcourtlink',
  'westcourtlink',
  'bxhall',
  'gymfront',
  'lxhall',
  'yardE',
  'boxue-gallery',
  'lexue-gallery',
]);
for (const way of JSON.parse(load('../reference.json')).paths) {
  const start = ['eastcourtlink', 'westcourtlink'].includes(way.key) ? wanyouPlazaZ : 0.165;
  if (outsideRoutes.delete(way.key)) pairs145('Teaching area ' + way.key, way.p, start, 0.165);
}
if (outsideRoutes.size) throw Error('Missing routes ' + [...outsideRoutes].join(', '));
// Real west-side dormitory entrance. The elevated walk stays open above the steps.
for (const y of [-62.29, -63.84, -65.27]) {
  pairs145('Erya entrance ' + y, [[-34.3, y], [-31.5, y], [-28.65, y]], 0.093, 0.501);
  // The facade is slightly oblique. Sample the middle of each tread, clear of its nosing.
  for (const [x, z] of [[-31.30, 0.081], [-31.07, 0.231], [-30.8, 0.358], [-30.49, 0.501]]) {
    if (Math.abs(w.floor(x, y, 0.59) - z) > 0.025) throw Error('Erya step ' + [x, y, z]);
  }
}
pairs145('Erya upper bridge', [
  [-29.34, -45.31], [-28.53, -46.76], [-28.65, -61.72], [-28.93, -105.21],
], 4.41, 4.41);
pairs145('Erya east road edge', [[-31.69, -47.4], [-31.69, -61.17], [-31.79, -76.4]], 0.093, 0.093);
pairs145('Erya west lane', [[-34.17, -49.7], [-34.18, -66.62], [-34.65, -104.53]], 0.093, 0.093);
for (const d of [-1.95, 0, 1.95]) {
  // The two folded barriers in photo 140 leave the middle open.
  pairs145('Erya approach ' + d, [[-31.2, -35 + d], [-25.87, -35 + d], [-23.56, -35.42],
    [-21.44, -35.42], [-18.89, -35 + d], [-4.82, -35 + d], [68.62, -34.92 + d]], 0.099, 0.099);
}
pairs145('Jingye front road', [[-118.94, -104.53], [-69.37, -104.48], [-34.65, -104.53]], 0.093, 0.093);
pairs145('Erya upper junction', [[-29.33,-44.53],[-29.33,-58.10],[-25.45,-58.10]], 4.41,4.41);
pairs145('Xinjin west junction', [[-29.33,-111.65],[-23.40,-111.65]], 4.41,4.41);
pairs145('Jingye upper junction', [[-29.33,-115.57],[-38.65,-115.57],[-38.65,-108.78],[-113.42,-108.78]], 4.41,4.41);
pairs145('South ring to Erya', [[-36.4,-26.87],[-28.96,-26.87],[-29.33,-44.53],[-29.33,-108.7]],4.5015,4.41);
// Test the complete asphalt strip, including the former bend below the clock tower.
// Sweep its two sides separately so an unobstructed centreline alone cannot pass.
{
  const ref = JSON.parse(load('../reference.json'));
  const line = (key) => ref.paths.find((way) => way.key === key).p;
  const road = line('yardN');
  const [x0, y] = road[0], [x1] = road.at(-1);
  if (x1 - x0 < 190 || road.some(([x, v], i) => Math.abs(v - y) > 0.005 || (i && x <= road[i - 1][0])))
    throw Error('Teaching road alignment');
  for (const key of ['yardE', 'ne', 'bxhall', 'lxhall', 'gymfront', 'westgarden2', 'wanyouentry', 'lexue-gallery']) {
    const [x, v] = line(key)[0];
    if (x < x0 || x > x1 || Math.abs(v - y) > 0.005) throw Error('Disconnected junction ' + key);
  }
  for (const d of [-2.4, -1.2, 0, 1.2, 2.4]) {
    pairs145('Teaching road offset ' + d, [[-116.1, y + d], [78.43, y + d]], 0.102, 0.102);
    for (let x = -116.1; x < 78.45; x += 0.2) {
      const f = w.floor(x, y + d, 0.5);
      // Only the two studded rubber speed humps rise to 0.180 m.
      const studded = Math.abs(x + 56.98) < 0.17 || Math.abs(x + 7.38) < 0.17;
      if (f < 0.097 || f > (studded ? 0.181 : 0.17)) throw Error('Teaching road height ' + [x, y + d, f]);
    }
  }
  pairs145('Gate to east lane', [[78.71, y], [84.3, 36.8], [89.06, 40.42], [89.6, 51.2]], 0.102, 0.135);
  pairs145('Road to Dezheng lobby', [[0, y], [0, 42.5]], 0.102, 1.003);
  for (const x of [-2.5, 0, 2.5]) {
    for (let i = 0; i < 8; i++) {
      const h = w.floor(x, 37.78 + (i + 0.5) * 0.274, 1.25);
      if (Math.abs(h - (0.221 + ((i + 1) * 0.782) / 8)) > 0.008)
        throw Error('Dezheng stair tread ' + [x, i + 1, h]);
    }
  }
  for (const x of [-56.98, -7.38]) {
    const h = w.floor(x, y + 1.2, 0.5);
    if (h < 0.169 || h > 0.181) throw Error('Misplaced speed hump ' + [x, y, h]);
  }
}
// The linked ground mesh must still reach the north wall after moving the teaching block.
for (const [x, y] of [[60, 252], [66, 254], [44, 248], [100.162, 219.68], [-77.367, 131.998], [21.823, 237.316], [113, 217]]) {
  if (!inCampus(x, y) || w.floor(x, y, 0.55) < -0.01) throw Error('Missing north ground ' + [x, y]);
}

for (const zone of JSON.parse(load('zones.json'))) {
  for (const n of [zone.spot, ...zone.spots]) {
    if (!Number.isInteger(n) || !locations[n - 1]) throw Error('Invalid zone destination ' + [zone.id, n]);
  }
}
for (let k = 0; k < locations.length; k++) {
  const v = new Visitor(w);
  v.go(k);
  let site = locations[k];
  if (site.fly) continue;
  let delta = Math.hypot(site.p[0] - v.feet[0], site.p[1] - v.feet[1]);
  if (delta > 0.01 || v.mode !== 'walk') {
    fails++;
    console.log('MOVED SPOT', k + 1, site.name, delta, v.mode, v.feet);
  }
}

// Aerial 03:00. No offset changes at the northern landing. Each path is walked both ways.
for (const dx of [-0.34, 0, 0.34]) {
  const onBridge = (y) => [29.84 + (y - 52.42) * (13.11 / 80.98) + dx, y];
  const hall = [42.95 + dx, 136.5];
  pairs145('West bridge to Gezhi ' + dx, [[-32.43 + dx, 106.43], [-32.43 + dx, 122.47], [-28.92 + dx, 124.57]], 4.196, 4.196);
  pairs145('West bridge upper floor ' + dx, [[-32.43 + dx, 106.54], [-32.43 + dx, 119.56]], 8.208, 8.208);
  pairs145('Statue to west bridge ' + dx, [[-65.08 + dx, 84.65], [-60.5 + dx, 88.69], [-58.605 + dx, 93.962], [-56.7275 + dx, 97.19], [-51.646, 100.744 + dx], [-44.48, 105.39 + dx], [-38.52, 107.85 + dx], [-35.8, 110.37 + dx], [-32.43, 111.37 + dx]], .15, .15);
  pairs145('Wanyou to Chongshi 2F ' + dx, [[19.36, 89.767], onBridge(89.767), onBridge(133.4), hall], 4.196, 4.196);
  pairs145('Hengxue to Chongshi 2F ' + dx, [[53.6, 88.81 + dx], onBridge(88.81 + dx), onBridge(133.4), hall], 4.196, 4.196);
  pairs145('East gallery upper deck ' + dx, [onBridge(90.18), onBridge(131.75)], 8.246, 8.208);
  pairs145('East gallery ground ' + dx, [onBridge(92.1), onBridge(131.8)], .15, .16);
  for (const z of [4.196, 8.246])
    pairs145('WY–HX across gallery ' + dx + '/' + z, [[29.84, 89.49 + dx], [35.83, 89.49 + dx], [39.1, 88.81 + dx], [53.6, 88.81 + dx]], z, z);
}
// Probe the bridge deck itself. A successful trip can step over a narrow gap.
for (const x of [-29.8, -29.4, -28.95, -28.6]) {
  for (let cm = 4422; cm <= 4730; cm++) {
    const z = w.floor(x, cm / 100, 4.55);
    if (Math.abs(z - 4.196) > 0.025) throw Error('Boxue bridge seam ' + [x, cm / 100, z]);
  }
}
// Sample across the tapering paving between the arc and library forecourt.
for (const [x, y] of [
  [-4.9, 147.30847], [-1.5, 147.83102], [1.9, 148.30145], [5.3, 148.71971],
  [8.7, 149.08602], [12.1, 149.42603], [15.5, 149.63289], [20.9, 149.53309], [29.1, 149.67189],
]) {
  const z = w.floor(x, y, 0.4);
  if (Math.abs(z - 0.14) > 0.01) throw Error('Library paving seam ' + [x, y, z]);
}

// Check the seams between the former single-wing routes in both directions.
// Test manual steps first, then the planner, elevation and collision along every
// automatic trip. A path ending on the pavement below a camera is not a pass.
for (const z of [4.21, 8.26]) {
  pairs145('Wanyou west return stair to ' + z, [
    [-29.41, 90.56], [-31.5, 90.56], [-31.5, 92.28], [-31.5, 96.36],
    [-32.96, 96.36], [-32.96, 90.56], [-29.41, 90.56],
  ], z < 6 ? 0.202 : 4.21, z);
  pairs145('Boxue via Wanyou to west gallery ' + z, [
    [-54.05, 45.886], [-31.36, 45.886], [-31.36, 49.886], [-28.92, 53.036],
    [-28.92, 89.87], [-29.41, 90.56], [-29.41, 103.2], [-31.64, 104.13],
    [-32.43, 106.43], [-32.43, 119.5],
  ], z, z);
}
pairs145('Across Wanyou above auditorium', [
  [-28.92, 89.87], [-11.65, 89.87], [-11.65, 90], [-6.55, 90], [-6.55, 92.76],
  [6.55, 92.76], [6.55, 90], [11.611, 90], [11.611, 89.767], [35.886, 89.767],
], 4.21, 4.196);
pairs145('Through Dezheng side door', [[31.25, 48.64], [20.8, 48.64]], 8.246, 9.43);
pairs145('Wanyou four-step landing', [[-28.92, 90.832], [-22.63, 90.832], [-22.63, 98.28]], 0.186, 0.184);
for (const dy of [-0.4, 0, 0.4]) {
  pairs145('Dezheng west front ' + dy, [
    [-28.92, 42.85 + dy], [-14.4, 42.85 + dy], [-10.8, 42.85],
  ], 0.165, 1.003);
  pairs145('Dezheng west rear ' + dy, [
    [-28.92, 56 + dy], [-14, 56 + dy], [-12.24, 55.51], [-12.24, 53.4], [-10.7, 53.4],
  ], 0.181, 1.003);
}
{
  const paths = new AcrossCampus(w, new Int16Array(open('path')), JSON.parse(load('../.build/data/path.json')));
  w.access = paths;
  const teaching = paths.indoor([43.15, 45.2, 4.195]);
  const connected = new Set([teaching.gates[0]]);
  for (const i of connected) for (const [j] of teaching.links[i]) connected.add(j);
  if (connected.size !== teaching.points.length) throw Error('Disconnected teaching gallery');
  const views = JSON.parse(load('../.build/scene/model.json')).cameras;
  const fromView = (id) => {
    const [x, y, z] = views.find((c) => c.frame === id).pose;
    const p = w.safeLanding(x, y, z - 0.22, 0);
    if (!p || Math.abs(z - p[2] - eyeLevel) >= 1.25 || !paths.reachable(p))
      throw Error('Unreachable walking camera ' + id);
    return p;
  };
  const both = (label, a, b, low, high) => {
    for (const [origin, goal] of [[a, b], [b, a]]) {
      const route = paths.route(origin, goal);
      if (!route?.length || !paths.reachable(origin)) throw Error('No route ' + label + ' from ' + origin);
      const v = new Visitor(w), trip = new FootTrip(route, label);
      v.feet = origin.slice();
      v.pos = [origin[0], origin[1], origin[2] + eyeLevel];
      let lo = origin[2], hi = origin[2], ticks = 0;
      while (!trip.ended && ticks++ < 10000) {
        trip.follow(v, 0.0233, true);
        if (w.blocked(...v.feet)) throw Error(label + ' collision at ' + v.feet);
        lo = Math.min(lo, v.feet[2]);
        hi = Math.max(hi, v.feet[2]);
      }
      if (!trip.ended || lo < low || hi > high || Math.hypot(...v.feet.map((n, i) => n - goal[i])) > 0.13)
        throw Error(label + ' wrong level or endpoint ' + [lo, hi, ...v.feet, ...goal]);
      const note = 'Guided ' + label + (origin === a ? '' : ' rev');
      proof.push({ note, ok: true, lo, hi, ticks, total: trip.length, fail: [], end: v.feet });
    }
  };
  for (const z of [4.195, 8.245]) {
    const lx = [43.15, 45.2, z], bx = [-54.05, 45.27, z];
    both('Lexue–Hengxue ' + z, lx, [67.64, 88.57, z], z - 0.15, z + 0.2);
    both('Lexue–Wanyou east ' + z, lx, [11.611, 89.767, z], z - 0.15, z + 0.2);
    // The west gallery and the landing meet across a short transition.
    const sill = w.floor(-28.92, 88.72, z + 0.25);
    if (!(Math.abs(sill - z) < 0.05)) throw Error('Uneven Wanyou threshold ' + sill);
    for (const x of [-29.15, -28.92]) {
      for (const y of [88.5, 88.63, 88.75, 88.9]) {
        if (!(Math.abs(w.floor(x, y, z + 0.25) - z) < 0.05))
          throw Error('West gallery seam ' + [x, y, z]);
      }
    }
    const westLimit = Math.max(z + 0.2, sill + 0.01);
    both('Boxue–Wanyou west ' + z, bx, [-11.65, 89.87, z], z - 0.15, westLimit);
    both('Boxue–west gallery ' + z, bx, [-32.43, 119.5, z], z - 0.15, westLimit);
    both('Lexue–east gallery ' + z, lx, [42.68, 131.75, z], z - 0.15, z + 0.2);
  }
  both('Wanyou central crossing', fromView(228), fromView(230), 4, 4.48);
  both('Wanyou main stair to west gallery', [0, 77.6, wanyouPlazaZ], fromView(246), 0.76, 4.48);
  both('Wanyou return stair', [-28.92, 90.56, 0.202], [-29.41, 90.56, 8.26], 0, 8.4);
  both('West gallery to Gezhi', fromView(230), [-27.834, 137.83, 3.821], 3.65, 4.48);
  both('East gallery to Chongshi', fromView(42), fromView(241), 4, 4.48);
  both('Hengxue to Dezheng side door', fromView(229), [20.8, 48.64, 9.43], 8.05, 9.56);
  both('Lexue short flight', fromView(177), [20.8, 48.64, 9.43], 8.05, 9.56);
  both('Gym stair to Boxue', fromView(271), fromView(230), 0.48, 4.67);
  both('Gym landing to bridge', fromView(272), fromView(125), 3.9, 4.67);
  both('Dezheng west front', [-28.92, 42.85, 0.165], [-10.8, 42.85, 1.003], 0, 1.16);
  both('Dezheng west rear', [-28.92, 56, 0.181], [-10.7, 53.4, 1.003], 0, 1.16);
  both('Wanyou four-step approach', fromView(276), [-25.26, 90.832, wanyouPlazaZ], 0, 0.85);
  // The south end now follows the existing Dezheng rear landing (1.01 m).
  both('Wanyou west gallery to plaza via Dezheng', fromView(257), fromView(49), 0, 1.03);
  both('Wanyou west gallery to plaza via north entrance', fromView(276), fromView(49), 0.1, 0.88);
  both('Wanyou east gallery to plaza', fromView(41), fromView(49), 0, 0.88);
  both('Wanyou across raised plaza', [-25.26, 90.832, wanyouPlazaZ], fromView(118), 0.76, 0.88);
  both('Wanyou plaza to auditorium', fromView(49), fromView(256), 0.76, 0.88);
  both('Wanyou west stair from the gallery', fromView(284), fromView(286), 0.13, 0.88);
  both('Wanyou west landing to main stair', fromView(286), fromView(287), 0.76, 0.88);
  both('Wanyou high terrace', fromView(287), fromView(288), 0.76, 0.88);
  both('Wanyou ground to landing', fromView(277), fromView(278), 0, 4.35);
  both('Wanyou landing to top gallery', fromView(278), fromView(279), 4, 8.4);
  both('Dezheng rear landing', fromView(281), [-22, 56, 1.003], 0, 1.16);
  both('Wanyou gate to east staircase', fromView(282), fromView(283), 4, 9.56);
  for (const n of [176, 259, 280, 285]) fromView(n);
}
console.log(
  'WALK TEST',
  proof.length - fails,
  '/',
  proof.length,
  'passed',
  Math.round(proof.reduce((x, k) => x + k.total, 0)),
  'metres',
);
fs.writeFileSync('../.build/through.json', JSON.stringify(proof, null, 1));
if (fails || !proof.length) process.exitCode = 1;
