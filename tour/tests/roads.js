const w = new WalkSpace(open('vtx'), idx, new Uint8Array(open('mask')));
const ref = JSON.parse(load('../reference.json'));
let data = [],
  output = [];
for (let way of ref.paths) {
  if (['outer', 'highway', 'approach'].includes(way.kind)) continue;
  let s = 0,
    n = 0,
    last = null;
  let sequence = [];
  for (let j = 1; j < way.p.length; ++j) {
    let [x, y] = way.p[j - 1],
      a = way.p[j][0] - x,
      b = way.p[j][1] - y,
      len = Math.hypot(a, b),
      total = Math.ceil(len / 0.145);
    for (let k = 0; k < total; k++) {
      let t = k / total,
        X = x + t * a,
        Y = y + t * b,
        top = onDezhengSteps(X, Y) ? 1.083 :
          onWanyouPlaza(X, Y) ? wanyouPlazaZ + 0.07 : 0.555,
        z = w.floor(X, Y, top);
      let code = !allowedGround(X, Y)
        ? 'fence'
        : z < -0.26 && !(way.key === 'portal' && inCarPark(X, Y))
          ? 'below'
          : w.blocked(X, Y, z, 0.283)
            ? 'solid'
            : '';
      if (code) {
        n++;
        if (last !== code) sequence.push([s, 0, code, X, Y, z]);
        sequence.at(-1)[1] = s;
        data.push([way.key, code, +s.toFixed(3), +X.toFixed(3), +Y.toFixed(3), +z.toFixed(3)]);
      }
      last = code;
      s += len / total;
    }
  }
  output.push({ name: way.key, length: s, sequence });
  if (n)
    console.log(
      way.key,
      s.toFixed(1),
      sequence
        .map(
          ([u, v, m, X, Y, z]) =>
            m[0] + ' ' + X.toFixed(1) + ',' + Y.toFixed(1) + ' ×' + (v - u + 0.14).toFixed(1),
        )
        .join(' | '),
    );
}
fs.writeFileSync('../.build/obstacles.json', JSON.stringify({ output, data }));
if (data.length) throw new Error('Road obstructions recorded in .build/obstacles.json');
