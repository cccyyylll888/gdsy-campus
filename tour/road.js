let paths = null,
  trip = null,
  via = false;
function tripHint() {
  const bar = $('tripBar');
  bar.hidden = !trip;
  if (!trip) return;
  const left = Math.max(0, trip.length - trip.t);
  $('tripDest').textContent = trip.name;
  $('metres').textContent = Math.ceil(left) + ' m';
  $('tripProgress').style.width = 100 * (1 - left / Math.max(0.001, trip.length)) + '%';
}
function stopWalking(msg) {
  if (!trip) return;
  trip = null;
  tripHint();
  visitor.halt();
  if (msg) toast(msg, 1380);
}
function roadSwitch(to) {
  via = to;
  $('direct').setAttribute('aria-pressed', String(!via));
  $('via').setAttribute('aria-pressed', String(via));
  for (let [j, b] of modalButtons.entries()) {
    const m = locations[j],
      foot = via && walkGoals[j];
    b.querySelector('small').textContent = foot
      ? j === overlook
        ? '步行返回校门'
        : j === 39
          ? '步行到尔雅楼前，直达可进样板间'
          : '步行到楼前校道'
      : via && (j === 6 || j === 56)
        ? (j === 6 ? '三楼' : '五楼') + ' · 西侧外梯和东侧玻璃梯均可到达'
        : via && j === 40
          ? '从圆厅右侧向西上外梯，左转进二楼圆桌区'
          : m.hint;
    b.querySelector('.placeName').firstChild.nodeValue =
      via && j === overlook ? '返回东门' : via && j === 39 ? '尔雅楼前' : m.name;
  }
  $('mapHint').innerHTML = via
    ? '沿校道、地库坡道和楼梯前往所选位置。<br>按 WASD 或 Esc 随时接手。'
    : '可搜索地点或编号，也能直接点地图。<br>橙色箭头表示当前位置和朝向。';
}
function canFollow() {
  if (!visitor || visitor.mode !== 'walk') return false;
  const [x, y, z] = visitor.feet;
  return paths.reachable(visitor.feet);
}
// Only name a stair after routing, and only when the path changes level there.
function arrivalStair(path) {
  const wing = teachingWing(path.at(-1));
  if (!wing) return '';
  for (let i = path.length - 1; i > 0; i--) {
    if (Math.abs(path[i][2] - path[i - 1][2]) < 0.1) continue;
    if (teachingWing(path[i]) !== wing) continue;
    const stair = teachingStair(path[i]);
    if (stair) return stair.join('');
  }
  return '';
}
function beginWalk(goal, name, face = null) {
  if (!canFollow()) {
    toast('请先走到附近的校道、坡道或楼梯口。按 R 可返回正门。', 2600);
    return;
  }
  stopWalking();
  resetInput();
  const path = paths.route(visitor.feet, goal);
  if (!path || !path.length) {
    toast('这里没有连通的步行路线，可以换个位置或按 F 飞过去。', 2650);
    return;
  }
  trip = new FootTrip(path, name, face);
  if (trip.length < 0.45) {
    stopWalking('已经到达 · ' + name);
    return;
  }
  tripHint();
  $('guide').classList.add('fade');
  $('touchHint').classList.add('fade');
  $('toast').classList.remove('show');
  const stair = arrivalStair(path);
  if (stair) toast('途经' + stair);
  changedView();
}
function chooseLocation(i) {
  if (!via) {
    jump(i);
    return;
  }
  closeModal();
  let m = locations[i];
  if (i === overlook) m = locations[0];
  beginWalk(walkGoals[i] || m.p, i === 39 ? '尔雅楼前' : m.name, m.at);
}
function setupRoutes() {
  $('direct').onclick = () => roadSwitch(false);
  $('via').onclick = () => roadSwitch(true);
  $('tripStop').onclick = () => stopWalking('已停止，继续自由步行');
  el.oncontextmenu = (e) => {
    e.preventDefault();
    if (dialog || !ready || D.pointerLockElement === el) return;
    if (trip) {
      stopWalking();
      return;
    }
    if (!canFollow()) {
      toast('请在校道或图书馆的连通楼层使用右键步行。');
      return;
    }
    let [fo, ri, up] = renderer.frustum,
      dx = (2 * e.clientX) / innerWidth - 1,
      dy = 1 - (2 * e.clientY) / innerHeight;
    let ray = unit(vAdd(fo, vAdd(vMul(ri, dx), vMul(up, dy))));
    let hit = world.ray(visitor.pos, ray, 390);
    if (!hit || !allowedGround(hit[0], hit[1])) toast('请在校道或地面上点右键');
    else beginWalk(hit, positionTitle(hit));
  };
}
function drawPath(ctx, ox, oy, k, s) {
  if (!trip) return;
  ctx.save();
  ctx.beginPath();
  const xy = (p) => [s / 2 + (p[0] - ox) * k, s / 2 - (p[1] - oy) * k];
  ctx.moveTo(...xy(visitor.pos));
  for (let i = trip.i + 1; i < trip.points.length; i++) ctx.lineTo(...xy(trip.points[i]));
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = '#062424bb';
  ctx.lineWidth = 11;
  ctx.stroke();
  ctx.strokeStyle = '#ffd471';
  ctx.lineWidth = 6;
  ctx.stroke();
  const [x, y] = xy(trip.points.at(-1));
  ctx.beginPath();
  ctx.arc(x, y, 11, 0, TAU);
  ctx.fillStyle = '#e65826';
  ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}
