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
for (let [label, cx, cy, L, D, n, stair] of [
  ['BX', -55.61, 42.346, 54.82, 10.35, 9, 5],
  ['LX', 56.65, 42.481, 48.8, 10.66, 8, 2],
  ['HX', 57.8, 85.47, 51.2, 10.8, 9, 5],
]) {
  let bay = (L - 0.72) / n,
    c = cx - L / 2 + 0.36 + bay * (stair + 0.5),
    xa = c - bay * 0.5 + 1.458,
    xb = c + bay * 0.5 - 1.49,
    y0 = cy - D / 2,
    m = y0 + 1.882;
  let path = [[xa - 0.647, y0 - 1.213]];
  for (let floor = 1; floor <= 4; floor++) {
    path.push(
      [xa - 0.647, y0 + 1.045],
      [xb + 0.704, y0 + 1.045],
      [xb + 0.704, y0 + 2.7265],
      [xa - 0.647, y0 + 2.7265],
      [xa - 0.647, y0 - 1.213],
    );
    if (floor == 1) check(label + ' 1->2', path, 0.19, 4.196);
  }
  check(label + ' 1->5', path, 0.19, 16.346);
  check(label + ' 5->1', path.slice().reverse(), 16.35, 0.166);
}
const journey = [
  [47.242, 35.92],
  [31.25, 35.92],
  [31.25, 39.791],
  [29.84, 42.931],
  [29.84, 79.308],
  [33.92, 79.308],
  [34.31, 79.0],
  [61.216, 79.0],
];
for (let j = 1; j <= 2; j++) {
  let z = 0.146 + 4.05 * j;
  check('LX_HX ' + (j + 1) + 'F', journey, z, z);
  check('HX_LX ' + (j + 1) + 'F', [...journey].reverse(), z, z);
  const gp = [
    [39.495, 35.904],
    [31.25, 35.904],
    [31.25, 39.791],
    [29.84, 42.931],
    [29.84, 79.767],
    [19.36, 79.767],
    [11.611, 79.767],
  ];
  check('LX_WY ' + (j + 1) + 'F', gp, z, z);
  check('WY_LX ' + (j + 1) + 'F', [...gp].reverse(), z, z);
  let b = [
    [-53.55, 35.886],
    [-31.36, 35.886],
    [-31.36, 39.886],
    [-28.92, 43.036],
    [-28.92, 79.87],
    [-11.65, 79.87],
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
pairs145('Boxue to track via Gezhi', [[-52.72,63.43],[-57.57,59.70],[-60.11,57.82],[-64.17,56.85],[-70.67,57.62],[-76.17,56.76],[-83.66,56.08],[-87.94,56.17],[-93.44,56.13],[-97.8,55.98]], .14,.14);
pairs145('Gym exhibition passage', [[-35.83,8.49],[-35.83,-21.1]],.164,.164);
pairs145('Gym entrance under lanterns', [[-34.15,-5.0],[-41.14,-5.0]],.164,.164);
const food24 = turn145(-138.825,-139.356, Math.PI * .5 + .075);
// The portal opens to the NE. Inside, the first-floor passage still turns west.
const neDoor = turn145(-138.825, -139.356, Math.PI * .75);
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
  0,
  0,
);
function turn145(x, y, a) {
  return ([u, v]) => [x + u * Math.cos(a) - v * Math.sin(a), y + u * Math.sin(a) + v * Math.cos(a)];
}
let d145 = turn145(-165.1, -137.6, 0.075);
let l145 = turn145(-28.98, 163.534, 0);
pairs145(
  'WY steps',
  [
    [0, 54.42],
    [0, 89.11],
    [1.995, 91.66],
    [1.973, 95.32],
  ],
  0.089,
  4.19,
);
pairs145(
  'CS entrance',
  [
    [28.58, 115.816],
    [28.695, 124.23],
    [28.77, 129.339],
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

const g13 = turn145(-10.682, 153.36, 0.214);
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
  [1.047, 168.137],
  [1.047, 174.862],
  [3.213, 174.862],
  [3.213, 168.137],
];
for (let k = 0; k < ll13a.length - 1; k++) pairs145('L13 stairs ' + k, land13a, ll13a[k], ll13a[k + 1]);
pairs145(
  'L13 side door',
  [
    [11.32, 166.713],
    [6.041, 166.713],
    [3.78, 167.965],
    [1.047, 168.114],
  ],
  0.286,
  0.286,
);
pairs145(
  'L13 terrace',
  [
    [1.047, 168.118],
    [6.515, 167.295],
    [6.516, 177.719],
    [9.722, 178.546],
  ],
  4.244,
  4.244,
);
pairs145(
  'L13 front stair',
  [
    [31.852, 164.538],
    [38.521, 164.538],
    [38.521, 166.557],
    [31.852, 166.557],
  ],
  0.286,
  4.244,
);
pairs145(
  'East exterior landing',
  [
    [31.852, 166.557],
    [31.852, 164.538],
  ],
  4.244,
  4.244,
);
pairs145(
  'East exterior stair to 3F',
  [
    [31.852, 164.538],
    [38.521, 164.538],
    [38.521, 166.557],
    [31.852, 166.557],
  ],
  4.244,
  8.202,
);
pairs145(
  'East 3F stair to special collections',
  [
    [31.852, 166.557],
    [31.28, 167.798],
    [31.28, 170.927],
    [31.28, 174.512],
    [30.524, 176.311],
    [29.117, 178.274],
    [26.878, 178.819],
  ],
  8.202,
  8.202,
);

pairs145(
  'L13 third lobby',
  [
    [3.213, 168.137],
    [5.913, 168.274],
    [6.286, 174.71],
    [8.755, 179.066],
    [14.132, 179.127],
    [24.367, 179.034],
    [26.878, 178.819],
    [26.629, 175.887],
    [24.3, 175.777],
  ],
  8.202,
  8.202,
);
pairs145(
  'L13 third special',
  [
    [24.3, 175.777],
    [23.357, 175.699],
    [23.697, 170.419],
    [21.656, 170.518],
    [12.778, 170.601],
    [12.664, 175.939],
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
    .concat([[3.213, 168.137]]),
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
    .concat([[3.213, 168.137]]),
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
  [[-141.22, -119.62], [-156.843, -119.62]],
  0.115,
  0.115,
);
// The upper hall moved in local Y. Keep d145 unchanged for all ground-floor tests.
const diningUpper = (x, y) => d145([x, y - 9.35]);
const diningAscent = (y) => [
  [-137.5, -129.48],
  [-139.25, -129.48], // Pass the outer rotunda column before spreading across the treads.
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
    [[-137.5, -124], ...diningAscent(-129.48 + offset)],
    0.115,
    5.009,
  );
}
pairs145(
  'Dining rotunda through forecourt and upstairs door',
  [neDoor([0, -4.46]), neDoor([0, -7]), [-136, -133], ...diningAscent(-129.48)],
  0.447,
  5.009,
);
pairs145(
  'Bunk sample',
  [
    [3.658, -65.931],
    [3.658, -55.123],
  ],
  4.41,
  4.407,
);
pairs145(
  'Eastern lane',
  [
    [89.87, 43.98],
    [90.39, 50.1],
    [92.34, 68.1],
    [94.46, 85.58],
    [95.7659, 99.3678],
  ],
  0.112,
  0.112,
);
// 149: both original doors remain on the south side of Wanyou. 110: upper rows
// are behind the audience. The stage looks south from the Chengyuntan side.
pairs145(
  'WY doors',
  [
    [-12.675, 73.116],
    [-12.675, 91.114],
    [12.673, 91.114],
    [12.673, 73.114],
  ],
  0.079,
  0.079,
);
for (const sign of [-1, 1]) {
  pairs145(
    'WY rows ' + sign,
    [
      [sign * 12.68, 74.86],
      [sign * 12.68, 91.193],
      [sign * 3.855, 91.193],
      [sign * 3.855, 81.524],
      [0, 81.524],
    ],
    0.085,
    1.181,
  );
  pairs145(
    'WY stage ' + sign,
    [
      [sign * 12.68, 74.86],
      [sign * 12.68, 91.193],
      [0, 91.193],
      [0, 93.119],
    ],
    0.085,
    0.584,
  );
}
// Keep this regression test independent of light and of the generated screenshots.
function wyHeight(x, y) {
  return w.floor(x, y, 1.39);
}
for (const sign of [-1, 1]) {
  for (let j = 0; j < 9; j++) {
    const measured = wyHeight(sign * 3.855, 89.958 - 0.924 * j);
    if (Math.abs(measured - (0.185 + 0.1245 * j)) > 0.033)
      throw Error('Wanyou tier direction or elevation ' + [sign, j, measured]);
  }
}
if (Math.abs(wyHeight(0, 93.11) - 0.584) > 0.035 || wyHeight(0, 81.41) < 1.12)
  throw Error('Wanyou stage must be on the north side');
for (let a of [-1, 1])
  pairs145(
    'Study wing ' + a,
    [
      [a * 22.634, 76.748],
      [a * 22.634, 83.613],
      [a * 23.2, 84.811],
      [a * 23.2, 93.327],
    ],
    0.09,
    0.188,
  );
function gym145([x, y]) {
  return [x - 73.16, y - 4.95];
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
    [3.213, 168.137],
    [1.047, 168.137],
  ],
  8.202,
  8.202,
);
pairs145(
  'Library front stairs to hall',
  [
    [31.852, 166.557],
    [30.812, 166.577],
    [28.61, 166.441],
    [6.515, 167.295],
    [3.213, 168.137],
  ],
  4.244,
  4.244,
);
pairs145(
  'Library ground hall',
  [
    [1.047, 168.137],
    [3.213, 168.137],
    [3.78, 167.965],
    [6.041, 166.713],
    [11.32, 166.713],
    [28.293, 166.741],
  ],
  0.286,
  0.286,
);
pairs145(
  'Wanyou stage behind lectern',
  [
    [-5.013, 93.006],
    [-5.013, 93.697],
    [-6.861, 93.697],
    [-6.861, 92.735],
    [-8.607, 92.735],
  ],
  0.584,
  0.584,
);
// Straight lines test the width of the passages under the teaching blocks.
// The first few metres of the west gallery are also visible under the gym canopy.
for (const [tag, x, start] of [
  ['BX', -28.92, -3.1],
  ['LX', 29.84, 24.98],
]) {
  for (const dx of [0, -1, 1, -1.14, 1.14]) {
    const a = Math.abs(dx) > 1 ? 30.65 : start;
    pairs145(
      tag + ' gallery ' + dx,
      [
        [x + dx, a],
        [x + dx, tag === 'BX' ? 115.09 : 79.32],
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
    [-28.92 + dx, -3.1], [-28.92 + dx, 114.819], [-27.62 + dx, 116.32],
    [-27.62 + dx, 126.52], [-27.837 + dx, 128.32], [-27.87 + dx, 130.88],
  ], .15, 3.823);
}
pairs145('BX full gallery to Gezhi return', [[-28.92,-3.1],[-28.92,114.82],[-27.62,116.32],[-27.62,126.53],[-27.83,128.32],[-27.87,131.02],[-30.49,130.46],[-33.32,129.819],[-34.84,129.179],[-36.74,128.24],[-37.71,127.18],[-40.03,126.05]], .165, 3.82);
pairs145('Gezhi side passage', [[-28.92, 98.75], [-28.92, 114.57],
  [-25.605, 114.957], [-25.29, 115.48], [-25.29, 127.01], [-27.826,127.45], [-27.834,130.87]], 4.195,3.823);
pairs145('West study doorway', [[-28.92,79.78], [-22.63,79.78], [-22.63,88.28]], .165,.184);
pairs145('Grove platform', [[-113.66,27],[-113.66,36.15], [-115.56,36.15], [-115.56,34.86]],.102,.486);
pairs145('South stadium South', [[-223.95, -78.585], [-225.3, -78.585], [-225.3, -77.5], [-225.3, -71.89], [-225.3, -67.42], [-226.16, -67.42], [-232.24, -67.42], [-233.2, -67.42]], 0.105, 5.952);
pairs145('South stadium North', [[-223.95, 33.915], [-225.3, 33.915], [-225.3, 32.95], [-225.3, 27.34], [-225.3, 22.58], [-226.16, 22.58], [-232.24, 22.58], [-233.2, 22.58]], 0.104, 5.952);
pairs145('South stadium Center_S', [[-223.79, -39.62], [-225.18, -39.62], [-225.18, -38.71], [-225.18, -33.43], [-225.18, -28.51], [-226.16, -28.51], [-232.24, -28.51], [-233.2, -28.51]], 0.175, 5.952);
pairs145('South stadium Center_N', [[-223.79, -6.62], [-225.18, -6.62], [-225.18, -7.53], [-225.18, -12.96], [-225.18, -16.98], [-226.16, -16.98], [-232.24, -16.98], [-233.2, -16.98]], 0.175, 5.952);
pairs145('South stadium Center', [[-225.18, -33.43], [-225.18, -12.96]], 3.072, 3.072);
pairs145('South stadium rear', [[-232.655, -76.7884], [-232.655, 32.1318]], 5.952, 5.952);
pairs145('South stadium Upper', [[-233.35, -49.96], [-235.008, -49.96], [-235.008, -48.94], [-235.008, -44.2508], [-235.008, -42.1592], [-235.008, -37.47], [-235.008, -36.545], [-240.35, -36.545]], 5.952, 9.631);
pairs145('South reading entrance', [[21.49,158.75],[20.78,160.727],[20.366,161.867],[20.08,162.804],[20.08,165.98]], .17,.286);
// East stair at the Lexue motto wall. Walk each tread, including the switchbacks.
for (const d of [-0.35, 0, 0.35]) {
  const a = 85.06 + d,
    b = 82.59 + d;
  const flights = [[a, 35.461]];
  for (let f = 1; f <= 4; f++) {
    flights.push([a, 40.031], [b, 40.031], [b, 35.461]);
    if (f < 4) flights.push([a, 35.461]);
  }
  pairs145('LX glass stair 1–5 ' + d, flights, 0.166, 16.346);
}
// Seven risers connect the open third-floor gallery to the Dezheng landing.
for (const dy of [-0.42, 0, 0.42]) {
  const y = 38.64 + dy;
  pairs145(
    'LX–Dezheng 3F stair ' + dy,
    [
      [33.8, 35.92],
      [31.25, 35.92],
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
    [29.84, 54.1],
    [29.84, 38.64],
    [24.62, 38.64],
  ],
  8.24,
  9.43,
);
pairs145(
  'LX west end to east stair 3F',
  [
    [33.8, 35.92],
    [80, 35.92],
    [82.59, 35.461],
  ],
  8.246,
  8.246,
);
pairs145(
  'LX west end to east stair 5F',
  [
    [33.8, 35.92],
    [80, 35.92],
    [82.59, 35.461],
  ],
  16.346,
  16.346,
);
// The outer flight is independent of the five-floor glazed stair.
const facadeStair = [[49.375, 35.92]];
for (let level = 0; level < 4; level++) {
  facadeStair.push(
    [49.375, 33.633],
    [44.794, 33.633],
    [44.794, 32.147],
    [49.375, 32.147],
    [49.375, 35.92],
  );
}
pairs145('Lexue outside stair 1–5', facadeStair, 0.166, 16.346);
pairs145(
  'Lexue from upper gallery through classroom door',
  [
    [52.12, 35.92],
    [52.12, 38.5],
    [52.12, 42.48],
  ],
  4.196,
  4.196,
);
pairs145(
  'Boxue through office door to rear aisle',
  [
    [-72.03, 35.92],
    [-72.03, 38.76],
    [-71.39, 38.76],
    [-71.39, 42.3],
    [-75.45, 42.3],
    [-75.45, 46.58],
  ],
  0.166,
  0.166,
);
// Walk the two risers next to the silver pier, then cross the flower bridge
// and enter the upper arcade at Boxue. The same wall used to close both floors.
for (const y of [17.516, 17.636, 17.703]) {
  pairs145(
    'Gym–Boxue flower bridge ' + y,
    [
      [-36.41, y],
      [-31.633, y],
      [-28.92, y],
      [-28.92, 35.886],
      [-31.36, 35.886],
      [-31.36, 39.886],
      [-28.92, 43.036],
      [-28.92, 79.31],
    ],
    4.502,
    4.196,
  );
}
// Local aerial, 01:52–03:00. Exercise both directions on the newly modelled walks.
for (const sx of [54.61, 55.1, 55.59]) {
  pairs145('Aerial pond crossing ' + sx, [[sx, 49.9], [sx, 60.4], [sx, 74.41]], .15, .15);
}
pairs145('Aerial pond east bank', [[54.9, 52.1], [71.11, 52.1], [71.11, 72.45], [54.9, 72.45]], .145, .15);
pairs145('Aerial pond west bank', [[55.1, 52.1], [42.53, 52.1], [42.53, 72.45], [55.1, 72.45]], .145, .15);
pairs145('Aerial dorms through covered walk', [[-34.51,-93.41],[-23.11,-93.41],[28.09,-93.54],[55,-93.5],[65.44,-93.52]],.09,.09);
pairs145('Aerial shop approach', [[6.43,-89.6],[6.43,-94.65]], .12,.12);
pairs145('Aerial library arc and plaza', [[-44.6,134],[-33,139.3],[-24,143.25],[-14.75,146.1],[-6.115,147.98],[3,149.2],[29,150.1]],.12,.14);
// The standalone northeast block and the building with rooftop courts are omitted.
// Sample both former footprints against the actual walk mesh, including collider heights.
for (const [tag,x,y,a,dx,dy] of [
  ['annex',81.38,154.84,-.15,6,12],
  ['courts',58.11,191.67,.51,13,15],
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
for (const [x,y] of [[49,60.2],[62,60.2],[68,58.8]]) {
  if (!w.blocked(x,y,.165)) throw new Error('Pond water must not be walkable');
}
// The combined model includes the gate wall, hedges, benches and trees.
// Check each street and connector in the same collision scene as the browser.
const outsideRoutes = new Set([
  'westgarden',
  'westgarden2',
  'yardN',
  'ne',
  'eastcourtlink',
  'bxhall',
  'gymfront',
  'lxhall',
  'yardE',
  'boxue-gallery',
  'lexue-gallery',
]);
for (const way of JSON.parse(load('../reference.json')).paths) {
  if (outsideRoutes.delete(way.key)) pairs145('Teaching area ' + way.key, way.p, 0.165, 0.165);
}
if (outsideRoutes.size) throw Error('Missing routes ' + [...outsideRoutes].join(', '));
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
