const w = new WalkSpace(open('vtx'), idx, new Uint8Array(open('mask')));
let nav = new AcrossCampus(
  w,
  new Int16Array(open('path')),
  JSON.parse(load('../.build/data/path.json')),
);
globalThis.innerWidth = 1360;
globalThis.innerHeight = 810;
w.access = nav;
let passed = 0,
  failed = [],
  bad = [],
  totalMetres = 0;
const tic = Date.now();
for (let a of locations
  .map((l, i) => (!l.fly && (!l.level || i === 40) ? i : null))
  .filter((a) => a !== null)) {
  let v = new Visitor(w);
  v.go(a);
  console.log('starting', a, passed, Date.now() - tic, failed.length, bad.length);
  for (let b = 0; b < locations.length; b++) {
    if (a === b || b === 20) continue;
    let target = walkGoals[b] || locations[b].p;
    let t = Date.now(),
      r = nav.route(v.feet, target);
    if (!r || !r.length) {
      failed.push([a, b]);
      continue;
    }
    if ((b === 6 || b === 40 || b >= 46) && Math.abs(r.at(-1)[2] - target[2]) > 0.52)
      bad.push([a, b, 'goal floor', r.at(-1), target]);
    let trip = new FootTrip(r, locations[b].name, locations[b].at);
    if (a === 0)
      console.log(
        b,
        locations[b].name,
        Math.round(trip.length) + 'm',
        r.length + 'points',
        Date.now() - t + 'ms',
        r.at(-1).map((n) => Math.round(n * 10) / 10),
      );
    let who = new Visitor(w);
    who.go(a);
    for (let i = 0; i < 21000 && !trip.ended; i++) {
      trip.follow(who, 0.0233, true);
      if (w.blocked(...who.feet) || Math.abs(who.feet[2] + eyeLevel - who.pos[2]) > 0.85) {
        bad.push([a, b, 'collision', r.length, ...who.feet]);
        break;
      }
    }
    const aim = locations[b].at,
      dxAim = aim[0] - who.pos[0],
      dyAim = aim[1] - who.pos[1];
    if (Math.hypot(dxAim, dyAim) > 0.1 && Math.abs(angdiff(yaw2(dxAim, dyAim), who.yaw)) > 0.025)
      bad.push([a, b, 'end heading', who.yaw, yaw2(dxAim, dyAim)]);
    if (!trip.ended) bad.push([a, b, 'unfinished']);
    if ((b === 6 || b === 40 || b >= 46) && Math.abs(who.feet[2] - target[2]) > 0.544)
      bad.push([a, b, 'height', who.feet, target]);
    if (Math.hypot(who.feet[0] - target[0], who.feet[1] - target[1]) > 3.2)
      bad.push([a, b, 'off goal', who.feet, target]);
    totalMetres += trip.length;
    passed++;
  }
}
fs.writeFileSync('../.build/walks-final.json', JSON.stringify({ passed, failed, bad, totalMetres }));
console.log('Success', passed, 'paths tested', Math.round(totalMetres), 'm', Date.now() - tic + 'ms');
console.log('Failed', failed.length, JSON.stringify(failed.slice(0, 38)));
console.log('bad', bad.length, JSON.stringify(bad.slice(0, 10)));
if (passed < 2964 || failed.length || bad.length) process.exitCode = 1;
