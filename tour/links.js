// Links carry a bounded camera pose. No model, image, identity or local path is sent.
const repoURL = 'https://github.com/cccyyylll888/gdsy-campus';
const publicSite = 'https://cccyyylll888.github.io/gdsy-campus/';
const zoneCode = (n) => String(n).padStart(2, '0');
const zones = web.zones,
  cameras = web.cameras;
const zoneById = (id) => zones.find((z) => z.id === Number(id));
const reviewById = (id) => cameras.find((c) => c.frame === Number(id));
const studyPoses = Object.fromEntries(cameras.map((c) => [c.key, c.pose]));
let chosenZone = 1,
  selectedFrame = 0,
  selectedSpot = 0,
  selectedHit = null,
  savedOrigin = null;
const round5 = (n) => Math.round(n * 100000) / 100000;
function useCamera(row) {
  const p = row.slice(0, 3),
    q = row.slice(3, 6),
    lens = row[6];
  const foot = world.safeLanding(p[0], p[1], p[2] - 0.22, 0);
  visitor.halt();
  if (
    foot &&
    Math.hypot(p[0] - foot[0], p[1] - foot[1]) < 0.01 &&
    Math.abs(p[2] - foot[2] - eyeLevel) < 1.25
  ) {
    visitor.feet = foot;
    visitor.mode = 'walk';
    visitor.lastSafe = [foot[0], foot[1], foot[2] + eyeLevel];
    visitor.atStill = true;
  } else visitor.fly();
  visitor.pos = p;
  visitor.lookAt(q);
  const aspect = innerWidth / innerHeight;
  visitor.setFov((2 * Math.atan(18 / lens / Math.min(16 / 9, Math.max(0.7, aspect)))) / DEG);
  lit = row[7] >= 16 ? 1 : 0;
}
function reviewCamera(c) {
  selectedFrame = c.frame;
  selectedSpot = 0;
  selectedHit = null;
  chosenZone = c.zones[0];
  useCamera(c.pose);
  visitor.fromStudy = c.key;
  if (['116', 'eastline', 'entry'].includes(c.key)) lit = 1;
}
function pointZone(z) {
  selectedFrame = 0;
  selectedHit = null;
  chosenZone = z.id;
  selectedSpot = z.pose ? 0 : z.spot;
  if (z.pose) useCamera(z.pose);
  else visitor.go(z.spot - 1);
}
function writePose() {
  const s = visitor.snapshot();
  let v = [['walk', 'fly', 'orbit'].indexOf(s.mode), ...s.pos, s.yaw, s.pitch, s.fov, lit];
  if (s.mode === 'orbit') v.push(...s.target, s.radius);
  return v.map(round5).join(',');
}
function parseVector(text, min, max) {
  if (!text || text.length > 240 || !/^[\d.,\-]+$/.test(text)) return;
  const a = text.split(',');
  if (a.length < min || a.length > max || a.includes('')) return;
  const pts = a.map(Number);
  if (!pts.every((x) => Number.isFinite(x) && Math.abs(x) <= 2500)) return;
  return pts;
}
function readPose(text) {
  const v = parseVector(text, 8, 12);
  if (!v) return false;
  const [m, x, y, z, yaw, pitch, fov, lighting] = v;
  if (![0, 1, 2].includes(m) || ![0, 1, 2].includes(lighting) || v.length !== (m === 2 ? 12 : 8))
    return false;
  if (Math.abs(yaw) > 12.7 || Math.abs(pitch) > 1.58 || fov < 21 || fov > 101) return false;
  if (m === 2 && (v[11] < 2 || v[11] > 790)) return false;
  if (z < -9 || z > 1000 || x < -1200 || x > 1200 || y < -1200 || y > 1200) return false;
  visitor.fly();
  visitor.pos = [x, y, z];
  visitor.yaw = yaw;
  visitor.pitch = pitch;
  visitor.setFov(fov);
  lit = lighting;
  if (m === 0) {
    const foot = world.safeLanding(x, y, z - 0.14, 0);
    if (foot && Math.hypot(foot[0] - x, foot[1] - y) < 0.04 && Math.abs(z - foot[2] - eyeLevel) < 1.26) {
      visitor.feet = foot;
      visitor.mode = 'walk';
      visitor.atStill = true;
      visitor.lastSafe = [x, y, foot[2] + eyeLevel];
    }
  } else if (m === 2) {
    visitor.mode = 'orbit';
    visitor.target = v.slice(8, 11);
    visitor.radius = v[11];
    visitor.orbitEye();
  }
  return true;
}
function startLink() {
  const arg = new URLSearchParams(location.hash.slice(1));
  const spot = Number(arg.get('spot')),
    zone = zoneById(arg.get('zone'));
  const ref = reviewById(arg.get('review')) || cameras.find((c) => c.key === arg.get('study'));
  selectedFrame = selectedSpot = 0;
  selectedHit = null;
  visitor.fromStudy = null;
  if (zone) chosenZone = zone.id;
  if (readPose(arg.get('view'))) {
    let pt = parseVector(arg.get('point'), 3, 3);
    if (zone && pt) selectedHit = { zone: zone.id, point: pt };
    if (ref) selectedFrame = ref.frame;
    return;
  }
  if (ref) reviewCamera(ref);
  else if (Number.isInteger(spot) && spot > 0 && spot <= locations.length) {
    visitor.go(spot - 1);
    selectedSpot = spot;
    chosenZone = zone?.id || zones.find((z) => z.spots.includes(spot))?.id || 1;
  } else if (zone) pointZone(zone);
  else visitor.go(gate);
  if (arg.get('light') === 'sunset') lit = 1;
  if (arg.get('light') === 'high') lit = 2;
}
function linkToView(target = publicSite, contextual = false) {
  const hash = ['view=' + writePose()];
  if (contextual) {
    hash.push('zone=' + zoneCode(chosenZone));
    if (selectedFrame) hash.push('review=' + selectedFrame);
    if (selectedHit && chosenZone === selectedHit.zone)
      hash.push('point=' + selectedHit.point.map((x) => x.toFixed(3)).join(','));
  }
  return target + '#' + hash.join('&');
}
async function copyHere(inPanel = false) {
  const url = linkToView(publicSite, inPanel);
  try {
    await navigator.clipboard.writeText(url);
    if (inPanel) teamStatus(web.local ? '已复制公开站视角' : '已复制当前视角');
    else
      toast(
        web.local
          ? '已复制公开站的同一视角，未发布的改动仅本机可见。'
          : '已复制视角链接 · 同学打开就能看到这里',
        2800,
      );
  } catch {
    popup('copyManually');
    $('manualURL').value = url;
    $('manualURL').select();
  }
}
function useIncomingHash() {
  if (!ready) return;
  closeModal();
  stopWalking();
  endPicking();
  startLink();
  updateMode();
  changedView();
}
function persistViews() {
  try {
    localStorage.setItem(
      'gdsy.favorites.1',
      JSON.stringify(views.map((v) => ({ v: v.v, name: v.name }))),
    );
    $('saveTip').textContent = '视角保存在此浏览器，最多保留 32 个。';
  } catch {
    $('saveTip').textContent = '本次浏览器未允许保存，关闭后收藏会清空。';
  }
}
function loadViews() {
  const origin = visitor.snapshot(),
    before = lit;
  try {
    const stored = JSON.parse(localStorage.getItem('gdsy.favorites.1') || '[]');
    if (Array.isArray(stored)) {
      for (const row of stored.slice(0, 32)) {
        if (!row || typeof row.v !== 'string' || !readPose(row.v)) continue;
        views.push({ s: visitor.snapshot(), v: row.v, name: title(), day: lit });
      }
    }
  } catch {
  } finally {
    lit = before;
    visitor.restore(origin);
    visitor.atStill = true;
    if (origin.mode === 'walk') visitor.lastSafe = [...visitor.pos];
    drawSaved();
  }
}
let buildMuted = '',
  nextRelease = null;
async function checkBuild() {
  if (!ready || D.hidden || navigator.onLine === false) return;
  const abort = new AbortController(),
    timer = setTimeout(() => abort.abort(), 9000);
  try {
    const r = await fetch(
      './version.json?check=' + Math.floor(Date.now() / (web.local ? 1500 : 45000)),
      { cache: 'no-store', signal: abort.signal },
    );
    if (!r.ok) return;
    const v = await r.json();
    if (
      !v ||
      !/^([a-f0-9]{7,64})$/.test(v.version) ||
      v.version === web.version ||
      v.version === buildMuted
    )
      return;
    if (v.published && v.published < web.published) return;
    nextRelease = v.version;
    const changed = zones.filter((z) => z.digest !== v.parts?.[z.file]).map((z) => zoneCode(z.id));
    $('updateLabel').textContent =
      changed.length && changed.length <= 3 ? '分区 ' + changed.join('、') + ' 已更新' : '校园有新版本';
    $('updateZone').hidden = false;
  } catch {
  } finally {
    clearTimeout(timer);
  }
}
function followUpdates() {
  $('later').onclick = () => {
    buildMuted = nextRelease;
    $('updateZone').hidden = true;
  };
  $('seeUpdate').onclick = () => {
    if (!nextRelease) return;
    location.replace(
      linkToView(location.origin + location.pathname + '?v=' + nextRelease, !!selectedHit),
    );
  };
  setInterval(checkBuild, web.local ? 2200 : 65000);
  D.addEventListener('visibilitychange', () => {
    if (!D.hidden) checkBuild();
  });
  addEventListener('hashchange', useIncomingHash);
  setTimeout(checkBuild, 4200);
}
