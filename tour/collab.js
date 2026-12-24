// Coordinates refer to the shared Blender world (metres, Z up).
let boardMode = 'zones',
  picking = false,
  cachedIssues = null,
  issueTime = 0,
  statusTimer;
function hitAt(cx, cy) {
  const [forward, right, up] = renderer.frustum;
  const box = el.getBoundingClientRect();
  const dx = (2 * (cx - box.left)) / box.width - 1,
    dy = 1 - (2 * (cy - box.top)) / box.height;
  const ray = unit(vAdd(forward, vAdd(vMul(right, dx), vMul(up, dy))));
  const hit = { zone: 0 };
  hit.point = world.ray(visitor.pos, ray, 1200, hit);
  return hit.zone && hit.point ? hit : null;
}
function endPicking() {
  picking = false;
  $('pickBanner').hidden = true;
  D.body.classList.remove('picking');
  if (ready && !dialog && !hud.classList.contains('hidden-ui')) hud.inert = false;
}
function pickAt(x, y) {
  const hit = hitAt(x, y);
  endPicking();
  if (!hit) {
    toast('这里没有可识别的建筑面，请按 G 从分区列表选择。', 2800);
    return;
  }
  showTeam(hit);
}
function teamStatus(message = '') {
  clearTimeout(statusTimer);
  $('teamMessage').textContent = message || (web.local ? '本机预览' : '校友复原 · 公开协作');
  if (message) statusTimer = setTimeout(() => teamStatus(), 3500);
}
function zoneIssues(z) {
  return (
    repoURL +
    '/issues?' +
    new URLSearchParams({ q: 'is:issue is:open in:title "[分区 ' + zoneCode(z.id) + ']"' })
  );
}
function issueURL(z, kind) {
  const prefix = (kind === 'claim' ? '[分区 ' : '[校对 ') + zoneCode(z.id) + '] ';
  const issueTitle = prefix + z.title + ' · ' + (kind === 'claim' ? '认领' : '实景差异');
  const pt = selectedHit?.point;
  const b = [
    '分区文件  **parts/' + z.file + '**',
    '',
    '[在校园里查看这个角度](' + linkToView(publicSite, true) + ')',
    selectedFrame ? 'Review.blend 第 ' + selectedFrame + ' 帧' : '',
    pt ? '模型坐标（米）  ' + pt.map((x, i) => 'XYZ'[i] + ' ' + x.toFixed(3)).join('，') : '',
    web.local ? '来自本机预览，公开版可能有差异。' : '模型版本  ' + web.version.slice(0, 9),
    '',
    kind === 'claim'
      ? '## 预计修改的范围\n\n\n## 工作分支和交接安排'
      : '## 与实景的差异\n\n\n## 建议怎么改',
    '',
    '## 参考年份和依据',
    '',
    '',
    '<!-- 仓库公开，请勿上传私人照片、视频、姓名、联系方式或未获授权的素材。 -->',
  ];
  return repoURL + '/issues/new?' + new URLSearchParams({ title: issueTitle, body: b.join('\n') });
}
function drawSelected() {
  const z = zoneById(chosenZone);
  $('zoneTitle').textContent = zoneCode(z.id) + '  ' + z.title;
  $('zoneFile').textContent = z.file + ' ↗';
  $('zoneFile').href = repoURL + '/blob/main/parts/' + z.file;
  const r = reviewById(selectedFrame);
  $('zoneDescription').textContent = r
    ? 'Review.blend · ' +
      zoneCode(r.frame) +
      '　' +
      r.title +
      (r.zones.length > 1 ? ' ｜ 相关分区 ' + r.zones.map(zoneCode).join('、') : '')
    : z.summary;
  const coord = $('hitLocation');
  coord.hidden = !selectedHit;
  if (selectedHit)
    coord.textContent = 'XYZ　' + selectedHit.point.map((v) => v.toFixed(3)).join('　') + '  m';
  $('spotChips').replaceChildren();
  for (const spot of z.spots) {
    const btn = D.createElement('button');
    btn.textContent = locations[spot - 1].name;
    btn.setAttribute('aria-pressed', String(spot === selectedSpot));
    btn.onclick = () => {
      selectedFrame = 0;
      selectedSpot = spot;
      selectedHit = null;
      visitor.go(spot - 1);
      showSelected();
      $('spotChips').children[z.spots.indexOf(spot)]?.scrollIntoView({
        block: 'nearest',
        inline: 'nearest',
      });
    };
    $('spotChips').append(btn);
  }
  const issues = cachedIssues?.filter((i) => i.title.startsWith('[分区 ' + zoneCode(z.id) + ']'));
  const active = issues?.[0];
  $('issueList').textContent = active ? '进行中 #' + active.number + ' ↗' : '查看进度 ↗';
  $('issueList').href = active ? repoURL + '/issues/' + active.number : zoneIssues(z);
  $('newTask').textContent = active ? '参与讨论 ↗' : '认领分区 ↗';
  $('newTask').href = active ? zoneIssues(z) : issueURL(z, 'claim');
  $('newTask').title = '请先查看进度，避免重复认领。在 GitHub 确认后才会公开提交。';
  $('newNote').href = issueURL(z, 'note');
  $('newNote').title = '把这里的视角和分区编号带入一个公开的 GitHub 反馈草稿';
}
function showSelected() {
  changedView();
  updateMode();
  drawSelected();
  for (let b of $('zoneList').querySelectorAll('button')) {
    b.setAttribute(
      'aria-current',
      String(Number(b.dataset.value) === (boardMode === 'zones' ? chosenZone : selectedFrame)),
    );
  }
}
function selectRow(item) {
  selectedHit = null;
  if (boardMode === 'frames') {
    reviewCamera(item);
  } else {
    pointZone(item);
  }
  showSelected();
}
function listTeam(focus = false) {
  const all = boardMode === 'zones',
    key = $('zoneSearch').value.trim().toLowerCase(),
    list = $('zoneList');
  list.replaceChildren();
  for (const item of all ? zones : cameras) {
    const z = all ? item : zoneById(item.zones[0]),
      id = all ? z.id : item.frame;
    const search = all
      ? [z.file, z.title, z.summary, ...z.spots.map((j) => locations[j - 1].name)].join(' ')
      : [item.title, z.title, item.key].join(' ');
    if (
      key &&
      !(zoneCode(id).startsWith(key) || String(id).startsWith(key) || search.toLowerCase().includes(key))
    )
      continue;
    const b = D.createElement('button'),
      num = D.createElement('span'),
      label = D.createElement('span'),
      hint = D.createElement('small');
    b.dataset.value = id;
    b.setAttribute('aria-current', String(id === (all ? chosenZone : selectedFrame)));
    num.className = 'num';
    num.textContent = zoneCode(id);
    label.className = 'zlabel';
    label.textContent = item.title;
    const active = cachedIssues?.find((i) => i.title.startsWith('[分区 ' + zoneCode(z.id) + ']'));
    hint.textContent = all
      ? active
        ? '#' + active.number
        : z.file.slice(3, -6)
      : '分区 ' + item.zones.map(zoneCode).join('/');
    b.title = (all ? z.file : 'Review.blend 第 ' + id + ' 帧') + ' · ' + z.summary;
    b.append(num, label, hint);
    b.onclick = () => selectRow(item);
    list.append(b);
  }
  if (!list.children.length) {
    let p = D.createElement('p');
    p.textContent = '没有找到，试试“广场”或“06”。';
    list.append(p);
  }
  if (focus) list.querySelector('[aria-current=true]')?.scrollIntoView({ block: 'nearest' });
}
function selectList(mode) {
  boardMode = mode;
  $('zonesTab').setAttribute('aria-pressed', String(mode === 'zones'));
  $('framesTab').setAttribute('aria-pressed', String(mode === 'frames'));
  $('zoneSearch').value = '';
  $('zoneSearch').placeholder =
    mode === 'zones' ? '查找地点、文件名或编号' : '输入校对帧号或地点，如 84、敬师亭';
  listTeam(true);
}
function showTeam(hit = null) {
  if (!ready) return;
  endPicking();
  stopWalking();
  savedOrigin = { snapshot: visitor.snapshot(), time: lit };
  const detail = hit || hitAt(innerWidth * 0.5, innerHeight * 0.5);
  const preferred = Boolean(
    selectedFrame &&
      visitor.fromStudy === reviewById(selectedFrame)?.key &&
      Math.hypot(...vSub(visitor.pos, reviewById(selectedFrame).pose.slice(0, 3))) < 0.4,
  );
  selectedHit = hit;
  if (hit || !preferred) {
    // At a named stop prefer its own file. A centre ray can pass through
    // the main gate all the way to the opposite sports hall.
    const source = locations[visitor.lastId];
    const atStop =
      source && Math.hypot(source.p[0] - visitor.pos[0], source.p[1] - visitor.pos[1]) < 0.35;
    const owner = zones.find((z) => z.spots.includes(visitor.lastId + 1));
    chosenZone = hit?.zone || (atStop && owner?.id) || detail?.zone || chosenZone;
    selectedFrame = 0;
  }
  selectedSpot = 0;
  popup('collab');
  teamStatus();
  drawSelected();
  selectList('zones');
  requestAnimationFrame(() => {
    if (dialog === $('collab'))
      $('zoneList').querySelector('[aria-current=true]')?.scrollIntoView({ block: 'center' });
  });
  $('versionLink').href = web.local ? repoURL : repoURL + '/commit/' + web.version;
  $('versionLink').textContent = web.local ? 'LOCAL' : web.version.slice(0, 7) + ' ↗';
  $('versionLink').title = '查看生成这个校园的版本';
  refreshIssues();
}
async function refreshIssues() {
  if (Date.now() - issueTime < 180000) return;
  issueTime = Date.now();
  let abort = new AbortController(),
    t = setTimeout(() => abort.abort(), 5000);
  try {
    const source =
      'https://api.github.com/repos/cccyyylll888/gdsy-campus/issues?state=open&per_page=100';
    const r = await fetch(source, {
      signal: abort.signal,
      credentials: 'omit',
      referrerPolicy: 'no-referrer',
    });
    if (!r.ok) return;
    const items = await r.json();
    if (!Array.isArray(items)) return;
    cachedIssues = items.filter(
      (it) => !it.pull_request && Number.isSafeInteger(it.number) && typeof it.title === 'string',
    );
    if (dialog === $('collab')) {
      const last = $('zoneList').scrollTop;
      const active = D.activeElement;
      if (!active || !$('zoneList').contains(active)) {
        listTeam();
        $('zoneList').scrollTop = last;
      }
      drawSelected();
    }
  } catch {
  } finally {
    clearTimeout(t);
  }
}
function setupTeam() {
  $('openTeam').onclick = () => showTeam();
  $('linkHere').onclick = () => copyHere(false);
  $('teamShare').onclick = () => copyHere(true);
  $('zoneSearch').oninput = () => {
    listTeam();
    $('zoneList').scrollTop = 0;
  };
  $('zoneSearch').onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      $('zoneList').querySelector('button')?.click();
      $('zoneSearch').blur();
    }
  };
  $('zonesTab').onclick = () => selectList('zones');
  $('framesTab').onclick = () => selectList('frames');
  $('identify').onclick = () => {
    closeModal();
    stopWalking();
    leaveLock();
    picking = true;
    hud.inert = true;
    D.body.classList.add('picking');
    $('pickBanner').hidden = false;
  };
  $('endIdentify').onclick = () => {
    endPicking();
    showTeam();
  };
  $('returnPose').onclick = () => {
    if (!savedOrigin) return;
    closeModal();
    visitor.restore(savedOrigin.snapshot);
    visitor.atStill = true;
    lit = savedOrigin.time;
    selectedFrame = selectedSpot = 0;
    selectedHit = null;
    visitor.fromStudy = null;
    updateMode();
  };
  $('enterZone').onclick = () => {
    closeModal();
    visitor.atStill = true;
    updateMode();
    const c = reviewById(selectedFrame);
    toast(
      c
        ? '机位 ' + zoneCode(c.frame) + ' · ' + c.title
        : '分区 ' + zoneCode(chosenZone) + ' · ' + zoneById(chosenZone).title,
    );
  };
  loadViews();
  followUpdates();
}
