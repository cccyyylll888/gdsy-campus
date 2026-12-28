const walkGoals = {
  5: [0.45, 33.65, 0.12],
  9: [-42, 105.8, 0.52],
  10: [29.14, 160.79, 0.4],
  11: [-1, 161, 0.42],
  19: [-74, -159.34, 0.27],
  20: [104.43, -1.67, 0.32],
  39: [3.688, -39.492, 0.24],
};
// Local campus footpath search. Every simplified segment is swept against the
// full collision scene before the visitor can start moving. No pre-recorded tours.
// Interior paths use the same triangle mesh as manual walking. The exterior raster
// has only one height per cell, so never flatten an overlying floor onto a garage.
const inLibrary = (p) => p[0] > -21.34 && p[0] < 43.32 && p[1] > 160.351 && p[1] < 219.13;
const onOtherLevel = (p) => inLibrary(p) && (p[2] < -0.014 || p[2] > 0.753);
const aboveDining = ([x, y, z]) =>
  z > 0.551 && z < 8.0 && (diningStairArea(x, y) || diningRoomArea(x, y));
// The terrace and the auditorium share X/Y. Retain the terrace on the outdoor grid
// and use a separate walk network below it, including both south entrances.
const upperFloor = (p) => onOtherLevel(p) || aboveDining(p) || inAuditorium(p) || lexueLevel(p);
class IndoorWalk {
  constructor(nav, room = 'library') {
    this.nav = nav;
    this.points = [];
    this.links = [];
    this.gates = [];
    this.addRoom(room);
  }
  // Share graph nodes at gallery junctions, but keep each wing's own stairs.
  addRoom(room) {
    const w = this.nav.world,
      ns = this.points,
      edges = this.links,
      gates = this.gates;
    const g = ([u, v]) => [
      -10.682 + u * Math.cos(0.214) - v * Math.sin(0.214),
      163.36 + u * Math.sin(0.214) + v * Math.cos(0.214),
    ];
    const locate = (p) => {
      let used = ns.findIndex(
        (q) =>
          Math.abs(p[0] - q[0]) < 0.039 &&
          Math.abs(p[1] - q[1]) < 0.037 &&
          Math.abs(p[2] - q[2]) < 0.105,
      );
      if (used >= 0) return used;
      edges.push([]);
      return ns.push(p.slice()) - 1;
    };
    const join = (a, b) => {
      if (a === b) return;
      const weight = Math.hypot(ns[a][0] - ns[b][0], ns[a][1] - ns[b][1], 1.84 * (ns[a][2] - ns[b][2]));
      edges[a].push([b, weight]);
      edges[b].push([a, weight]);
    };
    const span = (z, xy, endZ = z, gate = false) => {
      let p = [xy[0][0], xy[0][1], w.floor(xy[0][0], xy[0][1], z + 0.146)],
        last = locate(p);
      if (gate && !gates.includes(last)) gates.push(last);
      for (let k = 1; k < xy.length; k++) {
        const a = xy[k - 1],
          dx = xy[k][0] - a[0],
          dy = xy[k][1] - a[1],
          n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.77)),
          m = Math.max(1, Math.ceil(Math.hypot(dx, dy) / n / 0.059));
        for (let j = 1; j <= n * m; j++) {
          const t = j / (n * m);
          if (!w.tryStep(p, a[0] + dx * t, a[1] + dy * t, 0.254))
            throw new Error(room + ' clearance ' + [z, k, p[0], p[1]].join('/'));
          if (j % m === 0) {
            const u = locate(p);
            join(last, u);
            last = u;
          }
        }
      }
      if (Math.abs(p[2] - endZ) > 0.22) throw new Error(room + ' level mismatch ' + [p, endZ].join('/'));
    };
    if (room === 'teaching') {
      this.addRoom('lexue');
      this.addRoom('hengxue');
      this.addRoom('boxue');
      const elbow = [35.886, 89.767];
      const levels = [0.202, 4.21, 8.26];
      for (let i = 1; i < levels.length; i++) {
        const z = levels[i];
        span(z, [
          [33.8, 45.92], [31.25, 45.92], [31.25, 48.64], [31.25, 49.791],
          [29.84, 52.931], [30.03, 58.4], [33.21, 77], elbow,
        ]);
        span(z, [[19.36, 89.767], [11.611, 89.767]]);
        const turn = [-28.92, 89.87];
        span(z, [
          [-31.36, 45.886], [-31.36, 49.886], [-28.92, 53.036], turn, [-11.65, 89.87],
        ]);
        // Enter the Wanyou return stair from the lower west passage. Share its
        // landings with the gallery at the matching height, never the deck above.
        const landing = [-29.41, 90.56], foot = [-31.5, 90.56];
        span(levels[i - 1], [
          i === 1 ? [-28.92, 90.56] : landing, foot, [-31.5, 92.28], [-31.5, 96.36],
          [-32.96, 96.36], [-32.96, 90.56], foot, landing,
        ], z, i === 1);
        const west = [
          turn, landing, [-29.41, 103.2], [-31.64, 104.13], [-32.43, 106.43], [-32.43, 119.5],
        ];
        if (i === 1) west.push(
          [-32.43, 122.55], [-28.92, 124.57], [-25.605, 124.957], [-25.29, 125.48],
          [-25.29, 136.51], [-27.826, 136.54], [-27.834, 137.83],
        );
        span(z, west, i === 1 ? 3.821 : 8.208);
      }
      // Wanyou has one cross-passage above the auditorium. The third floor
      // stays open over the hall, so switch sides via the second floor.
      const center = [0, 92.76];
      span(wanyouPlazaZ, [[0, 77.6], [0, 88.2], center], 4.2, true);
      span(4.21, [
        [-11.65, 89.87], [-11.65, 90], [-6.55, 90], [-6.55, 92.76], center,
        [6.55, 92.76], [6.55, 90], [11.611, 90], [11.611, 89.767],
      ]);
      span(8.246, [[31.25, 48.64], [24.62, 48.64], [20.8, 48.64]], 9.43);
      span(4.196, [[42.95, 136.5], [42.95, 140]]);
      // The north flight meets the high deck. The two short steps down to the
      // bridge sit around its head, between the outer rail and the stairwell.
      const head = [-37.04, 14.37];
      span(0.138, [[-37.04, 26.96], head], 4.502, true);
      span(4.502, [
        head, [-35.167, 14.37], [-35.167, 19.936], [-31.633, 19.936],
        [-28.92, 19.936], [-28.92, 45.886], [-31.36, 45.886],
      ], 4.196);
      span(4.502, [
        head, [-35.8, 14.37], [-35.8, -26.87], [-28.96, -26.87],
        [-29.33, -44.53], [-29.33, -108.7], [-29.33, -115.57],
      ], 4.41);
      return;
    }
    if (room === 'boxue') {
      const floors = [0.166, 4.196, 8.246, 12.296, 16.346],
        west = [-87.836, 45.02],
        turn = [-85.19, 45.02],
        entry = [[-80.3, 45.92], [-83.18, 45.58], [-83.635, 45.15], turn, west],
        east = [-37.577, 45.952];
      span(floors[0], entry, floors[0], true);
      for (let j = 1; j < floors.length; j++) {
        span(floors[j - 1], [west, [-87.836, 49.142], [-85.19, 49.142], turn], floors[j]);
        span(floors[j], [[-31.36, 45.886], east, ...entry]);
        span(
          floors[j - 1],
          [east, [-37.577, 43.665], [-32.996, 43.665], [-32.996, 42.179], [-37.577, 42.179], east],
          floors[j],
          j === 1,
        );
      }
      return;
    }
    // Align each flight with its own end of the teaching wing.
    if (room === 'lexue' || room === 'hengxue') {
      const z = [0.166, 4.196, 8.246, 12.296, 16.346],
        hx = room === 'hengxue',
        dx = hx ? 3.9 : 0,
        dy = hx ? 52.919 : 10,
        east = (x, y) => [x + dx, y + dy],
        west = (x, y) => [x + (hx ? 8 : 0), y + dy];
      span(
        z[0],
        [east(78.16, 35.92), east(80, 35.92), east(82.59, 35.461), east(85.06, 35.461)],
        z[0],
        true,
      );
      for (let j = 1; j < z.length; j++) {
        span(
          z[j - 1],
          [east(85.06, 35.461), east(85.06, 40.031), east(82.59, 40.031), east(82.59, 35.461)],
          z[j],
        );
        span(z[j], [
          east(85.06, 35.461),
          east(82.59, 35.461),
          east(80, 35.92),
          east(76, 35.92),
          west(58.25, 35.92),
          west(52.12, 35.92),
          west(40.94, 35.92),
          west(37.755, 35.92),
          west(36.6, 35.92),
          west(33.8, 35.92),
        ]);
        span(
          z[j - 1],
          [
            west(37.755, 35.92),
            west(37.755, 33.633),
            west(33.174, 33.633),
            west(33.174, 32.147),
            west(37.755, 32.147),
            west(37.755, 35.92),
          ],
          z[j],
          j === 1,
        );
        span(z[j], [
          west(40.94, 35.92),
          west(40.94, 33.04),
          west(58.25, 33.04),
          west(58.25, 35.92),
        ]);
      }
      // The east gallery is stacked over the ground walk and reached via
      // Hengxue's stair graph. Keep each level and the Wanyou crossing separate.
      if (hx) {
        for (const level of [1, 2]) {
          const elbow = [35.886, 89.767];
          span(z[level], [west(33.8, 35.92), [39.15, 88.81], [35.83, 89.49], elbow]);
          span(z[level], [elbow, [19.36, 89.767]]);
          const spine = [elbow, [39.326, 111.01]];
          if (level === 1) spine.push([42.95, 133.4], [42.95, 136.5]);
          else spine.push([42.68, 131.75]);
          span(z[level], spine);
        }
      }
      if (!hx)
        span(z[1], [
          [52.12, 45.92],
          [52.12, 48.5],
          [52.12, 52.48],
        ]);
      return;
    }
    if (room === 'auditorium') {
      // The center aisle and side aisles meet north of the first row.
      for (const sign of [-1, 1]) {
        const x = 12.675 * sign,
          mid = 3.855 * sign;
        // Join the plaza at each door, before the slope along the side aisle.
        span(
          wanyouPlazaZ,
          [
            [x, 92.1],
            [x, 101.114],
            [mid, 101.114],
            [0, 101.114],
          ],
          0.184,
          true,
        );
        span(
          0.184,
          [
            [mid, 101.114],
            [mid, 91.524],
            [0, 91.524],
          ],
          1.181,
        );
      }
      span(
        0.184,
        [
          [0, 101.114],
          [0, 103.006],
        ],
        0.584,
      );
      span(0.584, [
        [-5.013, 103.006],
        [0, 103.006],
        [6.745, 103.006],
      ]);
      // Leave a continuous route around the lectern to the west end of the stage.
      span(0.584, [
        [-5.013, 103.006],
        [-5.013, 103.697],
        [-6.861, 103.697],
        [-6.861, 102.735],
        [-8.607, 102.735],
      ]);
      return;
    }
    if (room === 'dining') {
      const rad = 0.075;
      // Only the upper hall moved 9.35 m south along its local Y axis.
      const f = (x, y) => [
        -165.1 + Math.cos(rad) * x - Math.sin(rad) * (y - 9.35),
        -127.6 + Math.sin(rad) * x + Math.cos(rad) * (y - 9.35),
      ];
      // The forecourt is on the ground grid. Keep the single westbound stair
      // and the landing on the upper graph all the way through the door.
      const corner = f(9.322, 10.218);
      span(
        0.447,
        [[-137.5, -119.48], [-156.15, -119.48], f(9.322, 13.954), corner],
        5.009,
        true,
      );
      // Stay on the aisle side of the service counter in the calibrated model.
      span(5.009, [
        corner, f(5.598, 8.755), f(4.8, 7.957), f(4.401, 6.893),
        f(3.736, 6.228), f(-2.648, 6.228), f(-7.17, 6.893), f(-7.39, 6.72),
      ]);
      return;
    }
    span(
      0.217,
      [
        [0, -2.17],
        [0, 2.611],
        [0, 7.918],
        [0, 15.322],
        [0, 23.918],
        [0.51, 25.239],
        [3.693, 25.339],
        [6.581, 23.925],
        [7.639, 19.227],
        [7.63, 10.384],
        [7.672, 9.05],
        [7.663, 5.773],
        [8.75, 4.54],
        [10.915, 4.366],
        [36.8, 4.366],
        [40.151, 4.63],
        [41.932, 7.07],
        [41.996, 12.564],
      ].map(g),
      -6.908,
      true,
    );
    span(
      -6.908,
      [
        [41.996, 12.564],
        [32.483, 12.54],
        [22.262, 12.531],
        [21.888, 10.407],
        [15.811, 10.498],
        [12.27, 10.387],
        [7.63, 10.384],
      ].map(g),
    );
    for (const z of [-6.908, -3.472]) {
      span(
        z,
        [
          [7.63, 10.384],
          [12.27, 10.387],
          [15.811, 10.498],
          [15.915, 11.35],
        ]
          .map(g)
          .concat([[3.213, 178.137]]),
      );
      span(
        z,
        [
          [7.63, 10.384],
          [7.64, 19.124],
          [7.64, 24.373],
          [7.64, 26.173],
          [24.65, 26.173],
          [42.181, 26.173],
        ].map(g),
      );
    }
    const fl = [-6.908, -3.472, 0.286, 4.244, 8.202, 12.23, 16.253, 20.278];
    for (const [k, z] of fl.entries()) {
      span(z, [
        [3.213, 178.137],
        [1.047, 178.137],
      ]);
      if (k + 1 < fl.length)
        span(
          z,
          [
            [1.047, 178.137],
            [1.047, 184.862],
            [3.213, 184.862],
            [3.213, 178.137],
          ],
          fl[k + 1],
        );
    }
    span(
      0.286,
      [
        [11.32, 176.713],
        [6.041, 176.713],
        [3.78, 177.965],
        [3.213, 178.137],
      ],
      0.286,
      true,
    );
    span(
      0.286,
      [
        [31.852, 174.538],
        [38.521, 174.538],
        [38.521, 176.557],
        [31.852, 176.557],
      ],
      4.244,
      true,
    );
    span(4.244, [
      [31.852, 176.557],
      [31.852, 174.538],
    ]);
    span(
      4.244,
      [
        [31.852, 174.538],
        [38.521, 174.538],
        [38.521, 176.557],
        [31.852, 176.557],
      ],
      8.202,
    );
    span(8.202, [
      [31.852, 176.557],
      [31.28, 177.798],
      [31.28, 180.927],
      [31.28, 184.512],
      [30.524, 186.311],
      [29.117, 188.274],
      [26.878, 188.819],
    ]);
    span(4.244, [
      [31.852, 176.557],
      [30.812, 176.577],
      [28.61, 176.441],
      [6.515, 177.295],
      [3.213, 178.137],
    ]);
    span(4.244, [
      [1.047, 178.137],
      [6.515, 177.295],
      [6.516, 187.719],
      [9.722, 188.546],
    ]);
    span(8.202, [
      [3.213, 178.137],
      [5.913, 178.274],
      [6.286, 184.71],
      [8.755, 189.066],
      [14.132, 189.127],
      [24.367, 189.034],
      [26.878, 188.819],
      [26.629, 185.887],
      [24.3, 185.777],
      [23.357, 185.699],
      [23.697, 180.419],
      [21.656, 180.518],
      [12.778, 180.601],
      [12.664, 185.939],
    ]);
  }
  // Join an arbitrary position on a landing or a ramp to a visible corridor segment.
  connectors(p) {
    const ns = this.points,
      out = [];
    const near = ns
      .map((u, i) => [i, Math.hypot(u[0] - p[0], u[1] - p[1], (u[2] - p[2]) * 2.72)])
      .filter(([i, r]) => r < 37.6 && Math.abs(ns[i][2] - p[2]) < 1.42)
      .sort((a, b) => a[1] - b[1]);
    for (const [i, r] of near) {
      if (out.length >= 4) break;
      if (this.nav.direct(p, ns[i]) && this.nav.direct(ns[i], p)) out.push([i, r]);
    }
    return out;
  }
  path(a, b) {
    const two = upperFloor(b);
    if (two && this.nav.direct(a, b)) return [a.slice(), b.slice()];
    let from = this.connectors(a),
      to = two ? this.connectors(b) : this.gates.map((g) => [g, 0]);
    if (!from.length || !to.length) return null;
    let ns = this.points,
      steps = new Float32Array(ns.length),
      prev = new Int32Array(ns.length),
      open = new Set();
    steps.fill(Infinity);
    prev.fill(-1);
    for (let [i, r] of from) {
      steps[i] = r;
      open.add(i);
    }
    while (open.size) {
      let i = -1;
      for (let k of open) if (i < 0 || steps[k] < steps[i]) i = k;
      open.delete(i);
      for (const [k, r] of this.links[i]) {
        let t = steps[i] + r;
        if (t >= steps[k] - 0.0001) continue;
        prev[k] = i;
        steps[k] = t;
        open.add(k);
      }
    }
    // Visitors going to the garage from outdoors use the entry slope. Those
    // already in the library can use the common stairwell instead.
    const score = ([i, r]) => {
      if (two) return steps[i] + r;
      let p = ns[i],
        d = Math.hypot(p[0] - b[0], p[1] - b[1]);
      if (a[2] < -0.01 && i === this.gates[0] && !(inLibrary(b) && b[1] > 171.2)) d -= 96;
      return steps[i] + d;
    };
    for (let [i] of to.sort((x, y) => score(x) - score(y))) {
      if (!Number.isFinite(steps[i])) continue;
      const rest = two ? [b.slice()] : this.nav.surface(ns[i], b);
      if (!rest || !rest.length) continue;
      let list = [];
      for (let k = i; k >= 0; k = prev[k]) list.push(ns[k]);
      list.reverse();
      let route = [a.slice()];
      for (let j = 0; j < list.length; ) {
        let next = j;
        for (let k = Math.min(j + 16, list.length - 1); k > j; k--) {
          const first = route.at(-1),
            last = list[k];
          if (Math.abs(first[2] - last[2]) > 0.11) continue;
          if (this.nav.direct(first, last) && this.nav.direct(last, first)) {
            next = k;
            break;
          }
        }
        if (Math.hypot(route.at(-1)[0] - list[next][0], route.at(-1)[1] - list[next][1]) > 0.01)
          route.push(list[next].slice());
        j = next + 1;
      }
      for (let p of rest)
        if (Math.hypot(p[0] - route.at(-1)[0], p[1] - route.at(-1)[1]) > 0.01) route.push(p);
      return route;
    }
    return null;
  }
}

class AcrossCampus {
  constructor(world, data, spec) {
    this.world = world;
    this.r = data;
    Object.assign(this, spec);
    this.sf = new Float32Array(data.length);
    this.guide = this.buildGuide();
    this.parent = new Int32Array(data.length);
    this.ready = false;
    this.targetPos = null;
    this.dirs = [-1, 1, this.mx, -this.mx, this.mx - 1, this.mx + 1, -this.mx + 1, -this.mx - 1];
  }
  at(x, y) {
    return Math.round((x - this.minX) / this.cell) + Math.round((y - this.minY) / this.cell) * this.mx;
  }
  point(i) {
    return [
      this.minX + (i % this.mx) * this.cell,
      this.minY + Math.floor(i / this.mx) * this.cell,
      this.r[i] * 0.01,
    ];
  }
  // Penalise shortcuts over grass and playing fields. The collision mesh remains authoritative.
  buildGuide() {
    const out = new Uint8Array(this.r.length);
    out.fill(47);
    const m = this.mx,
      step = this.cell;
    for (const road of db.routes || []) {
      const reach = road.width * 0.5,
        rad = Math.ceil((reach + 0.48) / step);
      for (let j = 1; j < road.p.length; j++) {
        let [x, y] = road.p[j - 1],
          dx = road.p[j][0] - x,
          dy = road.p[j][1] - y,
          n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.69));
        for (let k = 0; k <= n; k++) {
          const px = x + (k / n) * dx,
            py = y + (k / n) * dy,
            i = this.at(px, py),
            u = this.minX + (i % m) * step - px,
            v = this.minY + Math.floor(i / m) * step - py;
          for (let yy = -rad; yy <= rad; yy++)
            for (let xx = -rad; xx <= rad; xx++) {
              const ix = i + yy * m + xx,
                r = Math.sqrt((u + xx * step) ** 2 + (v + yy * step) ** 2);
              if (r > reach + 0.36) continue;
              const f = r / reach,
                price = f < 0.31 ? 20 : f < 0.7 ? 22 : f < 0.93 ? 25 : 32;
              if (price < out[ix]) out[ix] = price;
            }
        }
      }
    }
    // The paved plaza and its entrance stairs connect the two galleries.
    // They are wider than the mapped lines, so unmarked paving would otherwise
    // cost as much as grass and send visitors south via the Dezheng stair.
    const first = this.at(-27.4, 53.975), last = this.at(-27.4, 91.565);
    const width = this.at(27.4, 53.975) - first;
    for (let row = first; row <= last; row += m) {
      for (let i = row; i <= row + width; i++) {
        if (this.r[i] < 0 || out[i] <= 22) continue;
        const [x, y, z] = this.point(i);
        if (y < 91.565 && z <= wanyouPlazaZ + 0.07 && onWanyouPlaza(x, y)) out[i] = 22;
      }
    }
    return out;
  }
  favourable(a, b, limit = 24.4) {
    const dx = b[0] - a[0],
      dy = b[1] - a[1],
      d = Math.hypot(dx, dy);
    if (d < 4.7) return true;
    const n = Math.ceil(d / 0.66);
    let cost = 0;
    for (let k = 1; k < n; k++)
      cost += this.guide[this.at(a[0] + (dx * k) / n, a[1] + (dy * k) / n)] || 47;
    return cost <= limit * (n - 1);
  }
  near(x, y, rad = 2, z = null, checks = null) {
    const i = this.at(x, y);
    let q = Math.ceil(rad / this.cell),
      best = rad * rad,
      index = -1;
    if (
      x < this.minX - rad ||
      x > this.minX + this.mx * this.cell + rad ||
      y < this.minY - rad ||
      y > this.minY + this.my * this.cell + rad
    )
      return -1;
    for (let v = -q; v <= q; v++)
      for (let u = -q; u <= q; u++) {
        const k = i + v * this.mx + u;
        if (k < 0 || k >= this.r.length || this.r[k] === -1) continue;
        const p = this.point(k),
          d = (x - p[0]) ** 2 + (y - p[1]) ** 2;
        if (d > best || (z !== null && Math.abs(p[2] - z) > 0.47)) continue;
        if (checks && !this.direct(checks, p)) continue;
        best = d;
        index = k;
      }
    return index;
  }
  direct(from, end) {
    const a = from.slice(),
      w = this.world,
      dx = end[0] - a[0],
      dy = end[1] - a[1];
    const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 0.073));
    const belowStair = from[2] <= wanyouPlazaZ + 0.07 && end[2] <= wanyouPlazaZ + 0.07;
    for (let i = 1; i <= n; i++) {
      if (!w.tryStep(a, from[0] + dx * (i / n), from[1] + dy * (i / n), 0.264)) return false;
      // A straight shortcut between the two sides cuts through the curved
      // first tread. Keep level paths on the plaza as we simplify the route.
      if (belowStair && onWanyouMainStair(a[0], a[1], a[2])) return false;
    }
    return Math.abs(a[2] - end[2]) < 0.39;
  }
  tower() {
    if (!this.inside) this.inside = new IndoorWalk(this);
    return this.inside;
  }
  dining() {
    if (!this.food) this.food = new IndoorWalk(this, 'dining');
    return this.food;
  }
  indoor(point) {
    const wing = teachingWing(point);
    if (wing) {
      if (!this.teaching) this.teaching = new IndoorWalk(this, 'teaching');
      return this.teaching;
    }
    if (inAuditorium(point)) {
      if (!this.hall) this.hall = new IndoorWalk(this, 'auditorium');
      return this.hall;
    }
    if (aboveDining(point)) return this.dining();
    if (onOtherLevel(point)) return this.tower();
    return null;
  }
  reachable(point) {
    const graph = this.indoor(point);
    return graph
      ? graph.connectors(point).length > 0
      : this.near(point[0], point[1], 1.51, point[2]) >= 0;
  }
  route(origin, goal) {
    const end = goal.slice();
    if (upperFloor(end)) {
      let z = this.world.floor(end[0], end[1], end[2] + 0.112);
      if (Math.abs(z - end[2]) > 0.48 || z < -7.48) return null;
      end[2] = z;
    }
    const startRoom = this.indoor(origin),
      endRoom = this.indoor(end);
    if (startRoom && endRoom && startRoom !== endRoom) {
      // Join the two active levels via the normal terrain graph. Choose the exit
      // nearest to the destination that is reachable from both sides.
      const distance = (i) =>
        Math.hypot(startRoom.points[i][0] - end[0], startRoom.points[i][1] - end[1]);
      for (const i of [...startRoom.gates].sort((a, b) => distance(a) - distance(b))) {
        const a = startRoom.path(origin, startRoom.points[i]);
        if (!a?.length) continue;
        const b = endRoom.path(end, a.at(-1));
        if (!b?.length) continue;
        return a.concat(b.reverse().slice(1));
      }
      return null;
    }
    if (startRoom) return startRoom.path(origin, end);
    if (endRoom) return endRoom.path(end, origin)?.reverse();
    return this.surface(origin, goal);
  }
  surface(origin, goal) {
    const dest = this.near(goal[0], goal[1], goal[3] || 12),
      beg = this.near(origin[0], origin[1], 1.6, origin[2], origin);
    if (dest < 0 || beg < 0) return null;
    const r = this.r,
      step = this.mx,
      sf = this.sf,
      parent = this.parent;
    const target = this.point(dest);
    let adjusted = target;
    if (Math.hypot(target[0] - goal[0], target[1] - goal[1]) < 0.84) {
      const z = this.world.floor(goal[0], goal[1], target[2] + 0.342);
      let e = [goal[0], goal[1], z];
      if (Math.abs(z - target[2]) < 0.32 && this.direct(target, e)) adjusted = e;
    }
    if (this.favourable(origin, adjusted) && this.direct(origin, adjusted))
      return [origin.slice(), adjusted];
    parent.fill(-1);
    sf.fill(Infinity);
    sf[beg] = 0;
    parent[beg] = beg;
    const tx = dest % step,
      ty = Math.floor(dest / step),
      open = [],
      prio = [];
    const h = (i) => {
      const x = Math.abs((i % step) - tx),
        y = Math.abs(Math.floor(i / step) - ty);
      return 1.123 * (Math.max(x, y) + Math.min(x, y) * 0.41421356);
    };
    function push(i, p) {
      let j = open.length;
      while (j > 0) {
        let q = (j - 1) >> 1;
        if (prio[q] <= p) break;
        open[j] = open[q];
        prio[j] = prio[q];
        j = q;
      }
      open[j] = i;
      prio[j] = p;
    }
    function pop() {
      let head = open[0],
        i = open.pop(),
        p = prio.pop(),
        len = open.length;
      if (len === 0) return head;
      let j = 0;
      while (j * 2 + 1 < len) {
        let q = j * 2 + 1;
        if (q + 1 < len && prio[q + 1] < prio[q]) q++;
        if (prio[q] >= p) break;
        open[j] = open[q];
        prio[j] = prio[q];
        j = q;
      }
      open[j] = i;
      prio[j] = p;
      return head;
    }
    push(beg, h(beg));
    let iter = 0;
    while (open.length && iter++ < 1530000) {
      const i = pop();
      if (i === dest) break;
      let score = sf[i];
      if (score < 0) continue;
      sf[i] = -1;
      for (let k = 0; k < 8; k++) {
        let move = this.dirs[k],
          j = i + move;
        if (j < 0 || j >= r.length || r[j] === -1 || sf[j] < 0 || Math.abs(r[i] - r[j]) > 35) continue;
        if (k >= 4) {
          let v = move > 0 ? step : -step;
          if (r[i + v] === -1 || r[i + move - v] === -1) continue;
        }
        const nearby = r[j + 1] === -1 || r[j - 1] === -1 || r[j + step] === -1 || r[j - step] === -1;
        let s =
          score +
          (k < 4 ? 1 : 1.414214) * this.guide[j] * 0.05 +
          (nearby ? 2.14 : 0) +
          Math.abs(r[i] - r[j]) * 0.013;
        if (s >= sf[j]) continue;
        parent[j] = i;
        sf[j] = s;
        push(j, s + h(j));
      }
    }
    if (parent[dest] === -1) return null;
    let seq = [];
    for (let j = dest; j !== beg; j = parent[j]) seq.push(this.point(j));
    seq.push(this.point(beg));
    seq.reverse();
    seq.push(adjusted);
    const cp = [0];
    for (let k = 1; k < seq.length; k++)
      cp[k] = cp[k - 1] + (this.guide[this.at(seq[k][0], seq[k][1])] || 47);
    const fits = (a, b, v) => a === b || this.favourable(v, seq[b], (cp[b] - cp[a]) / (b - a) + 2.28);
    let path = [origin.slice()],
      i = 0;
    while (i < seq.length) {
      let last = path[path.length - 1],
        best = -1;
      for (let j = i; j < seq.length; j += 1) {
        if (j >= seq.length - 1 || j === i || j % 9 === 0) {
          if (fits(i, j, last) && this.direct(last, seq[j])) best = j;
          else if (j > i + 9 || best >= 0) break;
        }
      }
      let stop = Math.min(seq.length - 1, Math.max(i, best) + 10);
      for (let j = stop; j > best && j >= i; j--)
        if (fits(i, j, last) && this.direct(last, seq[j])) {
          best = j;
          break;
        }
      if (best === -1) return null;
      if (Math.hypot(seq[best][0] - last[0], seq[best][1] - last[1]) > 0.004) path.push(seq[best]);
      i = best + 1;
    }
    return path;
  }
}
class FootTrip {
  constructor(points, name, face) {
    this.points = points;
    this.name = name;
    this.face = face;
    this.chain = [0];
    this.i = 0;
    this.t = 0;
    this.alignTime = 0;
    this.ended = false;
    this.hold = 0;
    this.elapsed = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      this.chain.push(this.chain.at(-1) + Math.hypot(b[0] - a[0], b[1] - a[1]));
    }
    this.length = this.chain.at(-1);
  }
  along(d) {
    let n = this.i,
      s = this.chain;
    while (n < s.length - 2 && s[n + 1] < d) n++;
    let p = this.points[n],
      q = this.points[n + 1];
    if (!q) return p;
    let t = clamp((d - s[n]) / Math.max(0.0001, s[n + 1] - s[n]), 0, 1);
    return [lerp(p[0], q[0], t), lerp(p[1], q[1], t)];
  }
  follow(who, dt, run) {
    // Finish the last turn in place, including after a sprint. Do not turn away from a user's recent look.
    if (this.t >= this.length) {
      this.alignTime += dt;
      if (this.hold || !this.face) {
        this.ended = true;
        return;
      }
      const eye = who.pos;
      eye[2] = lerp(eye[2], who.feet[2] + eyeLevel, 1 - Math.exp(-17 * dt));
      const dx = this.face[0] - eye[0],
        dy = this.face[1] - eye[1],
        span = Math.hypot(dx, dy);
      const pitch = clamp(Math.atan2(this.face[2] - eye[2], Math.max(0.001, span)), -0.86, 1.12);
      const delta = span < 0.1 ? 0 : angdiff(yaw2(dx, dy), who.yaw),
        up = pitch - who.pitch;
      const rate = 1 - Math.exp(-8.8 * dt);
      who.turn(clamp(delta * rate, -3.76 * dt, 3.76 * dt), clamp(up * rate, -2.6 * dt, 2.6 * dt));
      this.ended = Math.max(Math.abs(delta), Math.abs(up)) < 0.012 || this.alignTime > 1.49;
      who.lastSafe = [...eye];
      return;
    }
    let step = dt * who.speed * (run ? 11.75 : 4.47);
    this.elapsed += dt;
    this.hold = Math.max(0, this.hold - dt);
    if (!this.hold) {
      const a = this.along(this.t + 2.5);
      let p = who.pos,
        d = this.length - this.t,
        target = 0,
        angle = 0;
      if (d < 1.87 && this.face) {
        target = yaw2(this.face[0] - p[0], this.face[1] - p[1]);
        angle = clamp(
          Math.atan2(this.face[2] - p[2], Math.hypot(this.face[0] - p[0], this.face[1] - p[1])),
          -0.47,
          0.6,
        );
      } else target = yaw2(a[0] - p[0], a[1] - p[1]);
      const turn = angdiff(target, who.yaw);
      who.turn(
        clamp(turn * (1 - Math.exp(-5.82 * dt)), -dt * 3.69, dt * 3.69),
        (angle - who.pitch) * (1 - Math.exp(-4.91 * dt)),
      );
      if (this.elapsed < 0.7 && Math.abs(turn) > 0.19) step *= 0.1;
    }
    this.t = Math.min(this.length, this.t + step);
    while (this.i < this.points.length - 2 && this.chain[this.i + 1] <= this.t) this.i++;
    const next = this.along(this.t),
      pt = who.feet;
    const z = who.world.floor(next[0], next[1], pt[2] + (inLibrary(next) ? 0.452 : 0.65));
    pt[0] = who.pos[0] = next[0];
    pt[1] = who.pos[1] = next[1];
    if (z > -0.27 || (z > -7.5 && inCarPark(pt[0], pt[1]))) pt[2] = z;
    who.pos[2] = lerp(who.pos[2], pt[2] + eyeLevel, 1 - Math.exp(-17 * dt));
    who.lastSafe = [...who.pos];
    who.dist += step;
    this.ended = this.t >= this.length && (!this.face || this.hold > 0);
  }
}
