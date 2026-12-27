const el = $('view'),
  hud = $('hud'),
  keys = new Set(),
  touch = { x: 0, y: 0, z: 0 },
  views = [],
  touching = new Map();
let renderer,
  world,
  visitor,
  ready = false,
  drag = false,
  dialog = null,
  lit = 0,
  quality = 0,
  sens = 1;
let anim = 0,
  lastStamp = 0,
  lastToast = 0,
  idleSince = 0,
  lastDisplay = 0,
  frames = 0,
  fps = 0,
  fpTime = 0,
  autoTime = 0,
  changed = true,
  oldPhoto = null;
let miniCanvas = $('miniMap'),
  mini = miniCanvas.getContext('2d'),
  plan = $('plan'),
  modalButtons = [],
  pins = [];
let tick = 5,
  bootT = performance.now(),
  reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
const svg = (id) => '<svg aria-hidden="true"><use href="#' + id + 'Icon"/></svg>';
const title = () => {
  const [x, y, z] = visitor.pos;
  const focus = visitor.fromStudy;
  if (typeof focus === 'string') {
    const cam = web.cameras.find((entry) => entry.key === focus);
    if (cam && Math.hypot(x - cam.pose[0], y - cam.pose[1], z - cam.pose[2]) < 1.95)
      return cam.title;
  }
  if (x > -31.6 && x < -26.32 && y > 88.86 && y < 105.57 && z < 3.7)
    return '万有楼 · 西直廊';
  // The nearest pin may be on a different deck at exactly the same XY.
  const gallery = galleryTitle(visitor.pos);
  if (gallery) return gallery;
  if (x > -30.78 && x < -23.38 && y > 122.47 && y < 141.15 && z < 4.14)
    return '格致楼 · 过厅';
  if (x > -40.86 && x < -22.44 && y > 136.4 && y < 144.74 && z > 4.14 && z < 7.19)
    return '格致楼 · 二层外廊';
  if (x > -117.17 && x < -111.1 && y > 37.84 && y < 44.22 && z < 4.69)
    return '冠军林 · 升旗台';
  if (x > -232.8 && x < -222.9 && y > -79.61 && y < -66.15 && z < 7.88)
    return '二体 · 南端台阶';
  if (x > -232.8 && x < -222.9 && y > 21.27 && y < 35.13 && z < 7.88)
    return '二体 · 北端台阶';
  if (x > 8.09 && x < 32.25 && y > 174.5 && y < 190.9 && z > 4.43 && z < 8.08)
    return '图书馆 · 二层阅览区';
  if (x > 11.74 && x < 26.46 && y > 179.25 && y < 189.91 && z > 8.25 && z < 11.94)
    return '图书馆 · 三层特藏区';
  let nearest = '',
    limit = 4.9;
  for (const l of locations) {
    const d = Math.hypot(visitor.pos[0] - l.p[0], visitor.pos[1] - l.p[1]);
    if (d < limit && Math.abs(visitor.pos[2] - l.p[2]) < 3.4) {
      nearest = l.name;
      limit = d;
    }
  }
  return nearest || positionTitle(visitor.pos);
};
const statusLoad = (t, n) => {
  $('msg').textContent = t;
  $('progress').style.width = n + '%';
};
let toastId, tipsId;
function toast(t, ms = 2300) {
  if (!ready) return;
  clearTimeout(toastId);
  $('toast').textContent = t;
  $('toast').classList.add('show');
  toastId = setTimeout(() => $('toast').classList.remove('show'), ms);
}
function hints(ms = 9700) {
  clearTimeout(tipsId);
  for (let id of ['guide', 'touchHint']) $(id).classList.remove('fade');
  tipsId = setTimeout(() => {
    for (let id of ['guide', 'touchHint']) $(id).classList.add('fade');
  }, ms);
}
function changedView() {
  changed = true;
  idleSince = performance.now();
}
function resetInput() {
  keys.clear();
  if (visitor) {
    let still = visitor.atStill;
    visitor.halt();
    visitor.atStill = still;
  }
  drag = false;
  touching.clear();
  touch.x = touch.y = touch.z = 0;
  touch.run = false;
  $('padBtn').style.transform = '';
}
function leaveLock() {
  if (D.pointerLockElement === el) D.exitPointerLock();
}
function closeModal() {
  if (dialog) {
    let m = dialog;
    dialog = null;
    m.close();
  }
  resetInput();
  changedView();
  el.focus({ preventScroll: true });
}
function popup(id) {
  leaveLock();
  resetInput();
  if (dialog) closeModal();
  dialog = $(id);
  dialog.showModal();
  $('toast').classList.remove('show');
  if (id === 'atlas') sizeMap();
}
function clean(hide = true) {
  $('bring').hidden = !hide;
  hud.classList.toggle('hidden-ui', hide);
  hud.inert = hide;
  if (hide) toast(renderer.isMobile ? '点右上角恢复界面' : '按 H 或 Esc 恢复界面', 1750);
  else hints(4500);
}
function nowLabel() {
  const h = visitor.pos[2],
    mode = visitor.mode;
  if (mode === 'walk') return '';
  return mode === 'orbit' ? '半径 ' + Math.round(visitor.radius) + ' m' : '高度 ' + h.toFixed(1) + ' m';
}
function advanceDisplay(force = false) {
  let tm = performance.now();
  if (!force && tm - lastDisplay < 80) return;
  lastDisplay = tm;
  const loc = title();
  if ($('here').textContent !== loc) $('here').textContent = loc;
  $('meter').textContent = nowLabel();
  paintMini();
}
function updateMode() {
  let m = visitor.mode;
  D.body.classList.toggle('orbiting', m === 'orbit');
  for (let b of D.querySelectorAll('[data-mode]'))
    b.setAttribute('aria-pressed', String(b.dataset.mode === m));
  $('lift').hidden = m !== 'fly';
  $('modeHint').innerHTML =
    m === 'walk'
      ? '<kbd>F</kbd>飞行'
      : m === 'fly'
        ? '<kbd>Q</kbd><kbd>E</kbd>升降 · <kbd>F</kbd>落地'
        : '滚轮拉近 · <kbd>F</kbd>飞行';
  $('guide').firstElementChild.lastChild.nodeValue = m === 'orbit' ? '旋转与远近' : '移动';
  $('touchHint').textContent =
    m === 'walk'
      ? '左手摇杆移动，右手拖动环顾'
      : m === 'fly'
        ? '摇杆移动，右下升降，双指缩放'
        : '拖动环绕，双指改变距离';
  advanceDisplay(true);
  changedView();
  hints();
}
function setMode(mode) {
  stopWalking();
  if (!ready) return;
  resetInput();
  if (mode === 'walk') {
    if (!visitor.groundHere()) {
      const near = visitor.lastSafe;
      if (!near || !visitor.land(near, near[2] - 0.15, 7)) visitor.go(gate);
      toast('此处没有可站立的地面，已回到最近的步行位置。');
    } else toast('步行 · 贴地行走，台阶可直接走上去');
  } else if (mode === 'fly') {
    visitor.fly();
    toast(renderer.isMobile ? '自由飞行 · 右下角控制升降' : '自由飞行 · E 上升，Q 下降，按 F 落地');
  } else {
    visitor.orbit(null, true);
    toast(renderer.isMobile ? '环绕全校 · 拖动旋转，双指缩放' : '环绕全校 · 拖动旋转，滚轮改变距离');
  }
  updateMode();
}
function jump(i) {
  stopWalking();
  if (!ready) return;
  closeModal();
  selectedFrame = 0;
  selectedHit = null;
  visitor.fromStudy = null;
  visitor.go(i);
  updateMode();
  toast(locations[i].name + ' · ' + locations[i].hint, 1650);
}
const mapXY = (x, y) => [(x + 335) / 484, (287 - y) / 594];
function arrow(ctx, x, y, yaw) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(yaw);
  ctx.beginPath();
  ctx.moveTo(0, -26);
  ctx.lineTo(16, 16);
  ctx.lineTo(0, 10);
  ctx.lineTo(-16, 16);
  ctx.closePath();
  ctx.fillStyle = '#f45b28';
  ctx.lineWidth = 3.5;
  ctx.strokeStyle = '#fff';
  ctx.lineJoin = 'round';
  ctx.shadowColor = '#042120cc';
  ctx.shadowBlur = 6;
  ctx.fill();
  ctx.shadowBlur = 0;
  ctx.stroke();
  ctx.restore();
}
function paintMini() {
  const img = $('mapImg');
  if (!img.naturalWidth) return;
  let c = mini,
    s = miniCanvas.width,
    [x, y, z] = visitor.pos;
  let wide = clamp(106 + z * 1.45, 109, 666),
    all = visitor.mode === 'orbit' || x > 135 || x < -324 || y > 265 || y < -291;
  if (all) wide = 727;
  const ox = all ? -93 : x,
    oy = all ? -10 : y;
  let u = s / 2 + ((x - ox) * s) / wide,
    v = s / 2 - ((y - oy) * s) / wide;
  c.fillStyle = '#192e31';
  c.fillRect(0, 0, s, s);
  c.drawImage(
    img,
    s / 2 + ((-335 - ox) * s) / wide,
    s / 2 - ((287 - oy) * s) / wide,
    (s * 484) / wide,
    (s * 594) / wide,
  );
  c.fillStyle = '#041e283e';
  c.fillRect(0, 0, s, s);
  if (all) {
    let r = Math.hypot(u - s / 2, v - s / 2);
    if (r > s / 2 - 30) {
      u = s / 2 + ((u - s / 2) * (s / 2 - 30)) / r;
      v = s / 2 + ((v - s / 2) * (s / 2 - 30)) / r;
    }
  }
  drawPath(c, ox, oy, s / wide, s);
  c.save();
  c.translate(u, v);
  c.rotate(visitor.yaw);
  const lens = c.createRadialGradient(0, 0, 4, 0, 0, 144);
  lens.addColorStop(0, '#fff6d5aa');
  lens.addColorStop(1, '#fffbdf00');
  let a = clamp(Math.atan((Math.tan(visitor.fov * DEG * 0.5) * innerWidth) / innerHeight), 0.18, 1.19);
  c.fillStyle = lens;
  c.beginPath();
  c.moveTo(0, 0);
  c.arc(0, 0, 146, -Math.PI / 2 - a, -Math.PI / 2 + a);
  c.closePath();
  c.fill();
  c.restore();
  c.beginPath();
  c.arc(s / 2, s / 2, s / 2 - 7, 0, TAU);
  c.strokeStyle = '#fff9';
  c.lineWidth = 1;
  c.stroke();
  arrow(c, u, v, visitor.yaw);
}
function drawNetwork(w) {
  const canvas = $('linework'),
    ctx = canvas.getContext('2d'),
    hi = clamp(window.devicePixelRatio || 1, 2, 3);
  const h = (w * 594) / 484;
  canvas.width = Math.round(w * hi);
  canvas.height = Math.round(h * hi);
  ctx.setTransform(
    canvas.width / 484,
    0,
    0,
    -canvas.height / 594,
    (canvas.width * 335) / 484,
    (canvas.height * 287) / 594,
  );
  const tiny = 484 / w;
  ctx.lineJoin = ctx.lineCap = 'round';
  function stroke(road) {
    const a = road.p;
    ctx.beginPath();
    ctx.moveTo(a[0][0], a[0][1]);
    for (let j = 1; j < a.length; j++) ctx.lineTo(a[j][0], a[j][1]);
    ctx.stroke();
  }
  for (let layer of [0, 1]) {
    for (let road of db.routes) {
      const foot = road.kind === 'foot' || road.kind === 'trim';
      ctx.lineWidth =
        Math.max((foot ? 0.96 : 1.62) * tiny, road.width * (foot ? 0.42 : 0.5)) +
        (layer ? 0 : 1.87 * tiny);
      ctx.strokeStyle = layer ? (foot ? '#fafff3ee' : '#ffd277fa') : '#142c2dbd';
      ctx.setLineDash(foot && layer ? [2.13 * tiny, 2.48 * tiny] : []);
      stroke(road);
    }
  }
  ctx.setLineDash([]);
  if (typeof trip !== 'undefined' && trip) {
    const p = trip.points.slice(trip.i + 1);
    p.unshift(visitor.pos);
    if (p.length > 1) {
      ctx.strokeStyle = '#0b2829';
      ctx.lineWidth = 4.62 * tiny;
      stroke({ p });
      ctx.lineWidth = 2.55 * tiny;
      ctx.strokeStyle = '#43fff0';
      stroke({ p });
    }
  }
  $('scaleBar').firstElementChild.style.width = (50 * w) / 484 + 'px';
}

function sizeMap() {
  if (dialog !== $('atlas')) return;
  let a = $('mapWall'),
    w = Math.min(a.clientWidth - 12, ((a.clientHeight - 52) * 440) / 540);
  plan.style.width = w + 'px';
  plan.style.height = (w * 540) / 440 + 'px';
  drawNetwork(w);
  let [u, v] = mapXY(...visitor.pos);
  $('you').style.cssText =
    'left:' +
    clamp(u * 100, 1, 99) +
    '%;top:' +
    clamp(v * 100, 1, 99) +
    '%;transform:translate(-50%,-50%) rotate(' +
    visitor.yaw +
    'rad)';
  const used = [];
  for (let j of pins.map((b, i) => i).sort((a, b) => a - b)) {
    let m = pins[j],
      site = locations[j],
      [tx, ty] = mapXY(...site.pin);
    const s = m.offsetWidth || 18,
      ww = plan.clientWidth,
      hh = plan.clientHeight;
    let x = tx * ww,
      y = ty * hh,
      x0 = x,
      y0 = y,
      min = s + 2;
    for (let j = 1; j < 104; j++) {
      x = clamp(x, s * 0.55, ww - s * 0.55);
      y = clamp(y, s * 0.55, hh - s * 0.55);
      if (!used.some((q) => (q[0] - x) ** 2 + (q[1] - y) ** 2 < min ** 2)) break;
      let dir = 2.39996 * j,
        rad = min * 0.29 * Math.sqrt(j);
      x = x0 + rad * Math.cos(dir);
      y = y0 + rad * Math.sin(dir);
    }
    used.push([x, y]);
    m.style.left = x + 'px';
    m.style.top = y + 'px';
  }
}
function pulse(i, add) {
  for (let t of [pins[i], modalButtons[i]]) t.classList.toggle('lit', add);
}
function filterPlaces() {
  const norm = (s) =>
    s
      .normalize('NFKC')
      .toLowerCase()
      .replace(/[\s·，。:：-]/g, '');
  const word = norm($('finder').value);
  let seen = 0;
  locations.forEach((site, i) => {
    const extra = (i >= 46 && i <= 50) || i === 37 || i === 28 || i === 11 ? '图书馆综合楼' : '';
    const gate = [0, 1, 52].includes(i) ? '校门正门大门东门' : '';
    const car = i === 46 || i === 47 || i === 48 ? '车库地下停车场坡道' : '';
    const tag = norm([site.label, site.name, site.hint, extra, gate, car].join('/'));
    const ok = /^#?\d+$/.test(word) ? Number(word.replace('#', '')) === i + 1 : tag.includes(word);
    modalButtons[i].hidden = !ok;
    pins[i].style.visibility = ok ? '' : 'hidden';
    if (ok) seen++;
    pulse(i, false);
  });
  $('list').scrollTop = 0;
  $('pointCount').textContent = seen;
  $('noPlaces').hidden = seen !== 0;
}
function showTab(saved) {
  $('placeFilter').hidden = saved;
  if (saved) {
    $('finder').value = '';
    filterPlaces();
  }
  $('allTab').setAttribute('aria-pressed', String(!saved));
  $('savedTab').setAttribute('aria-pressed', String(saved));
  $('savedList').hidden = !saved;
  $('list').hidden = saved;
}
function openMap() {
  if (dialog === $('atlas')) {
    closeModal();
    return;
  }
  $('finder').value = '';
  filterPlaces();
  showTab(false);
  roadSwitch(false);
  let can = canFollow();
  $('travel').setAttribute('aria-disabled', String(!can));
  $('via').disabled = !can;
  $('via').title = can ? '前往地图上的地点，按方向键随时接手' : '请先回到地面，按 R 可回东门';
  if (!can) $('mapHint').innerHTML = '在高处或飞行中可直接选点。<br>回到地面后可沿路步行。';
  popup('atlas');
  requestAnimationFrame(sizeMap);
}
function createMap() {
  for (let [id, layer] of [
    ['showRoads', 'linework'],
    ['showPins', 'markers'],
  ]) {
    $(id).onclick = () => {
      let off = $(layer).classList.toggle('off');
      $(id).setAttribute('aria-pressed', String(!off));
    };
  }
  locations.forEach((m, i) => {
    let b = D.createElement('button'),
      pin = D.createElement('button');
    let n = String(i + 1).padStart(2, '0');
    b.className = 'item';
    b.innerHTML =
      '<span class="num">' +
      n +
      '</span><span class="placeName">' +
      m.name +
      '<small>' +
      m.hint +
      '</small></span>' +
      svg(m.fly ? 'fly' : 'chev');
    pin.textContent = n;
    pin.setAttribute('aria-label', m.name);
    if (m.fly) pin.dataset.fly = '1';
    modalButtons.push(b);
    pins.push(pin);
    for (let btn of [b, pin]) {
      btn.onmouseenter = () => pulse(i, true);
      btn.onmouseleave = () => pulse(i, false);
      btn.onclick = (e) => {
        e.stopPropagation();
        pulse(i, false);
        chooseLocation(i);
      };
    }
    $('list').append(b);
    $('markers').append(pin);
  });
  $('finder').addEventListener('input', filterPlaces);
  $('finder').addEventListener('keydown', (e) => {
    if (e.isComposing || e.key !== 'Escape') e.stopPropagation();
    if (e.key === 'Enter' && !e.isComposing && e.keyCode !== 229) {
      e.preventDefault();
      const found = modalButtons.filter((b) => !b.hidden);
      if (found.length === 1) found[0].click();
      else if (found.length) found[0].focus();
    }
  });
  filterPlaces();
  $('allTab').onclick = () => showTab(false);
  $('savedTab').onclick = () => showTab(true);
  plan.addEventListener('click', (e) => {
    if (e.target !== plan) return;
    let q = plan.getBoundingClientRect(),
      x = ((e.clientX - q.left) / q.width) * 484 - 335,
      y = 287 - ((e.clientY - q.top) / q.height) * 594;
    closeModal();
    if (via) {
      beginWalk([x, y, 0], positionTitle([x, y, 0]));
      return;
    }
    stopWalking();
    let landed = visitor.land([x, y, 65], 65, 3);
    if (!landed) {
      visitor.fly();
      visitor.pos = [x, y, 44.4];
      visitor.pitch = -0.54;
      visitor.lookAt([-62, -6, 4]);
    } else visitor.pitch = -0.07;
    visitor.fov = visitor.normalFov;
    updateMode();
    toast(landed ? '已在所选位置落地' : '所选位置没有合适的落脚点，已切换到飞行');
  });
  new ResizeObserver(() => sizeMap()).observe($('mapWall'));
}
function placeBookmark() {
  if (views.length >= 32) views.pop();
  views.unshift({ s: visitor.snapshot(), v: writePose(), name: title(), day: lit });
  persistViews();
  drawSaved();
  if (!dialog) toast('已收藏当前视角 · 在地图的「我的视角」里找回');
}
function drawSaved() {
  $('saveCount').textContent = views.length;
  $('saveItems').replaceChildren();
  views.forEach((v, i) => {
    let row = D.createElement('div'),
      b = D.createElement('button'),
      x = D.createElement('button');
    b.className = 'item';
    b.innerHTML =
      '<span class="num">' +
      String(i + 1).padStart(2, '0') +
      '</span><span class="placeName">' +
      v.name +
      '<small>' +
      { walk: '步行', fly: '飞行', orbit: '环绕' }[v.s.mode] +
      ' · ' +
      ['清晨', '黄昏', '午后'][v.day] +
      ' · ' +
      v.s.pos[2].toFixed(1) +
      ' m</small></span>' +
      svg('chev');
    b.onclick = () => {
      closeModal();
      lit = v.day;
      stopWalking();
      visitor.restore(v.s);
      visitor.atStill = true;
      updateMode();
      toast('回到收藏的视角');
    };
    x.className = 'icon';
    x.innerHTML = svg('x');
    x.setAttribute('aria-label', '取消收藏');
    x.onclick = () => {
      views.splice(i, 1);
      persistViews();
      drawSaved();
    };
    row.append(b, x);
    $('saveItems').append(row);
  });
}
