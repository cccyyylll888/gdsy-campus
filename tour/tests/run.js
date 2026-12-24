'use strict';
// Run the same movement, collision and path code as the browser against fresh geometry.
const fs = require('node:fs');
const zlib = require('node:zlib');
const vm = require('node:vm');
const path = require('node:path');
process.chdir(path.resolve(__dirname, '..'));
const load = (file) => fs.readFileSync(file, 'utf8');
const db = JSON.parse(load('../.build/data/scene.json'));
const open = (key) => {
  const b = zlib.gunzipSync(fs.readFileSync('../.build/data/' + key + '.gz'));
  return b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength);
};
const idx = new Uint32Array(open('tri'));
for (let i = 1; i < idx.length; i++) idx[i] += idx[i - 1];
const start = Date.now();
const step = process.argv[2];
if (!['grid', 'roads', 'passages', 'routes'].includes(step))
  throw new Error('Expected grid, roads, passages or routes');
// Compile local project modules in the same JS scope, like the assembled page.
// No code from URLs, prompts or Blender data is evaluated.
const inputs = {
  fs,
  zlib,
  db,
  load,
  open,
  idx,
  start,
  document: {},
  innerWidth: 1420,
  innerHeight: 881,
};
const files = ['engine', 'walk', 'nav', 'path', 'tests/' + step];
const code = files.map((name) => load(name + '.js')).join('\n');
vm.compileFunction(code, Object.keys(inputs), { filename: step + '.js' })(...Object.values(inputs));
