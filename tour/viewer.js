function controls() {
  const modeBtns = D.querySelectorAll('[data-mode]');
  modeBtns.forEach(
    (b) =>
      (b.onclick = () => {
        el.focus({ preventScroll: true });
        setMode(b.dataset.mode);
      }),
  );
  for (let b of D.querySelectorAll('[data-close]')) b.onclick = closeModal;
  for (let m of D.querySelectorAll('dialog')) {
    m.oncancel = (e) => {
      e.preventDefault();
      closeModal();
    };
    m.addEventListener('click', (e) => {
      let r = m.getBoundingClientRect();
      if (
        e.target === m &&
        (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom)
      )
        closeModal();
    });
  }
  $('mini').onclick = $('tryMap').onclick = openMap;
  $('brand').onclick = $('home').onclick = () => jump(gate);
  $('overview').onclick = () => jump(overlook);
  $('assist').onclick = () => popup('help');
  $('saveView').onclick = $('saveCurrent').onclick = placeBookmark;
  $('capture').onclick = snapshot;
  $('sun').onclick = () => {
    lit = (lit + 1) % 3;
    changedView();
    toast(['清晨 · 东门的树影', '黄昏 · 从操场看落日', '午后 · 天光正好'][lit]);
  };
  $('full').onclick = async () => {
    try {
      if (D.fullscreenElement) await D.exitFullscreen();
      else if (D.documentElement.requestFullscreen) await D.documentElement.requestFullscreen();
      else toast('请在浏览器菜单中选择全屏');
    } catch (e) {
      toast('可按 F11 进入浏览器全屏');
    }
  };
  $('bring').onclick = () => clean(false);
  $('clean').onclick = () => {
    closeModal();
    clean(true);
  };
  const sel = (name, j) =>
    [...$(name).children].forEach((b, i) => b.setAttribute('aria-pressed', String(i === j)));
  function settings() {
    $('speed').value = visitor.speed;
    $('sens').value = sens;
    $('zoom').value = Math.round(visitor.fov);
    $('vSpeed').textContent = visitor.speed.toFixed(1) + '×';
    $('vSens').textContent = sens.toFixed(2) + '×';
    $('vZoom').textContent = Math.round(visitor.fov) + '°';
    sel('lighting', lit);
    sel('quality', quality);
    $('perf').textContent =
      '当前画面 ' +
      renderer.w +
      ' × ' +
      renderer.h +
      '　·　' +
      (renderer.tris / 10000).toFixed(1) +
      ' 万个可见三角面';
  }
  $('adjust').onclick = () => {
    settings();
    popup('options');
  };
  [...$('quality').children].forEach(
    (b, i) =>
      (b.onclick = () => {
        quality = i;
        renderer.scale = renderer.soft ? 0.5 : 1;
        renderer.adjust(i);
        changedView();
        settings();
      }),
  );
  [...$('lighting').children].forEach(
    (b, i) =>
      (b.onclick = () => {
        lit = i;
        changedView();
        settings();
      }),
  );
  for (let id of ['speed', 'sens', 'zoom'])
    $(id).oninput = () => {
      visitor.speed = Number($('speed').value);
      sens = Number($('sens').value);
      visitor.setFov(Number($('zoom').value));
      changedView();
      settings();
    };
  $('lock').onclick = toggleLock;
  D.addEventListener('pointerlockchange', () => {
    let lock = D.pointerLockElement === el;
    D.body.classList.toggle('locked', lock);
    $('lockText').textContent = lock ? '解除跟随' : '鼠标跟随';
    $('lockKey').textContent = lock ? 'Esc' : 'L';
    resetInput();
    if (lock) toast('转动鼠标即可环顾，按 Esc 释放鼠标');
  });
  D.addEventListener('pointerlockerror', () => toast('浏览器未允许鼠标跟随，仍可以按住左键拖动环顾'));
  D.addEventListener('mousemove', (e) => {
    if (D.pointerLockElement === el && !dialog) turn(e.movementX, e.movementY, false);
  });
  el.oncontextmenu = (e) => e.preventDefault();
  el.onpointerdown = (e) => {
    if (!ready || dialog || D.pointerLockElement === el || e.button === 2) return;
    if (picking || (e.shiftKey && e.button === 0)) {
      e.preventDefault();
      pickAt(e.clientX, e.clientY);
      return;
    }
    el.focus({ preventScroll: true });
    el.setPointerCapture(e.pointerId);
    touchStart(e);
    changedView();
  };
  el.onpointermove = (e) => {
    let f = touching.get(e.pointerId);
    if (!f || D.pointerLockElement === el || dialog) return;
    let dx = e.clientX - f.x,
      dy = e.clientY - f.y;
    if (touching.size === 2) {
      let z = [...touching.values()].find((k) => k !== f);
      if (z) {
        let a = Math.hypot(z.x - f.x, z.y - f.y),
          b = Math.hypot(z.x - e.clientX, z.y - e.clientY);
        if (a > 6 && b > 6) visitor.zoom(clamp(Math.log(a / b) * 8, -2, 2));
        changedView();
      }
    } else turn(dx, dy, e.pointerType === 'touch');
    f.x = e.clientX;
    f.y = e.clientY;
  };
  el.onpointerup =
    el.onpointercancel =
    el.onlostpointercapture =
      (e) => {
        touching.delete(e.pointerId);
      };
  el.ondblclick = (e) => {
    if (!ready || dialog || D.pointerLockElement === el) return;
    let [forward, right, up] = renderer.frustum,
      dx = (2 * e.clientX) / innerWidth - 1,
      dy = 1 - (2 * e.clientY) / innerHeight;
    let ray = unit(vAdd(forward, vAdd(vMul(right, dx), vMul(up, dy))));
    let at = world.ray(visitor.pos, ray, 765);
    if (!at) {
      toast('请双击要查看的建筑或地面');
      return;
    }
    stopWalking();
    visitor.orbit(at);
    updateMode();
    toast('已选中环绕中心 · 拖动旋转，按 F 自由飞行');
  };
  el.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      if (!ready || dialog) return;
      let d = clamp((e.deltaY * (e.deltaMode ? 28 : 1)) / 106, -2, 2);
      visitor.zoom(d);
      changedView();
    },
    { passive: false },
  );
  let pad = $('pad');
  const update = (e) => {
    stopWalking();
    let q = pad.getBoundingClientRect(),
      dx = e.clientX - q.x - q.width * 0.5,
      dy = q.y + q.height * 0.5 - e.clientY,
      l = Math.max(1, Math.hypot(dx, dy));
    let k = clamp((l - 6) / (q.width * 0.269), 0, 1);
    touch.x = (dx * k) / l;
    touch.y = (dy * k) / l;
    touch.run = l > q.width * 0.53;
    $('padBtn').style.transform = 'translate(' + touch.x * 36 + 'px,' + -touch.y * 36 + 'px)';
    changedView();
  };
  pad.onpointerdown = (e) => {
    pad.setPointerCapture(e.pointerId);
    update(e);
  };
  pad.onpointermove = (e) => {
    if (pad.hasPointerCapture(e.pointerId)) update(e);
  };
  pad.onlostpointercapture =
    pad.onpointercancel =
    pad.onpointerup =
      () => {
        touch.x = touch.y = 0;
        touch.run = false;
        $('padBtn').style.transform = '';
      };
  for (let [id, v] of [
    ['ascend', 1],
    ['descend', -1],
  ]) {
    let t = $(id);
    t.onpointerdown = (e) => {
      t.setPointerCapture(e.pointerId);
      touch.z = v;
      changedView();
    };
    t.onpointerup = t.onpointercancel = t.onlostpointercapture = () => (touch.z = 0);
  }
  const moveKeys = [
    'KeyW',
    'KeyS',
    'KeyA',
    'KeyD',
    'KeyE',
    'KeyQ',
    'ArrowRight',
    'ArrowLeft',
    'ArrowUp',
    'ArrowDown',
    'ShiftLeft',
    'ShiftRight',
    'Space',
    'PageUp',
    'PageDown',
  ];
  addEventListener('keydown', (e) => {
    if (!ready || e.metaKey || e.ctrlKey) return;
    let k = e.code;
    if (dialog) {
      if (
        (k === 'KeyG' && dialog === $('collab') && e.target.tagName !== 'INPUT') ||
        (k === 'KeyM' && dialog === $('atlas')) ||
        k === 'Escape' ||
        (k === 'Slash' && dialog === $('help'))
      ) {
        e.preventDefault();
        closeModal();
      }
      return;
    }
    if (k === 'Escape') {
      endPicking();
      stopWalking();
      if (!$('bring').hidden) clean(false);
      resetInput();
      return;
    }
    if (k === 'AltLeft' || k === 'AltRight') {
      keys.add(k);
      e.preventDefault();
      return;
    }
    if (e.altKey && !keys.has('AltLeft') && !keys.has('AltRight')) return;
    if (moveKeys.includes(k)) {
      e.preventDefault();
      if (!e.repeat && k === 'Space' && visitor.mode === 'walk') setMode('fly');
      if (!k.startsWith('Shift')) stopWalking();
      keys.add(k);
      changedView();
      return;
    }
    if (e.repeat) return;
    const fn = {
      KeyG: () => showTeam(),
      KeyP: () => copyHere(false),
      KeyF: () => setMode(visitor.mode === 'fly' ? 'walk' : 'fly'),
      KeyM: openMap,
      KeyO: () => setMode('orbit'),
      KeyH: () => clean($('bring').hidden),
      KeyR: () => jump(gate),
      KeyL: toggleLock,
      Slash: () => popup('help'),
      KeyB: placeBookmark,
      KeyC: snapshot,
      KeyT: () => $('sun').click(),
      Digit1: () => setMode('walk'),
      Digit2: () => setMode('fly'),
      Digit3: () => setMode('orbit'),
      Home: () => jump(gate),
      Digit0: () => jump(overlook),
      Equal: () => visitor.zoom(-1),
      Minus: () => visitor.zoom(1),
    }[k];
    if (fn) {
      e.preventDefault();
      fn();
      changedView();
    }
  });
  addEventListener('keyup', (e) => keys.delete(e.code));
  addEventListener('blur', resetInput);
  D.addEventListener('visibilitychange', () => {
    resetInput();
    lastStamp = 0;
    changedView();
  });
  addEventListener('resize', () => {
    if (!ready) return;
    renderer.resizeNeeded = true;
    visitor.fov = visitor.normalFov;
    changedView();
    sizeMap();
  });
  el.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    fail('显卡暂时中断了绘制，请重新打开。');
  });
}
function touchStart(e) {
  touching.set(e.pointerId, { x: e.clientX, y: e.clientY });
}
function turn(dx, dy, touchscreen) {
  if (!ready || dialog || Math.abs(dx) > innerWidth || Math.abs(dy) > innerHeight) return;
  let k =
    (sens * visitor.fov * DEG) /
    (touchscreen ? clamp(innerHeight * 0.74, 245, 505) : clamp(innerHeight * 0.54, 346, 735));
  if (trip) trip.hold = 3.4;
  visitor.turn(dx * k, -dy * k);
  changedView();
}
async function toggleLock() {
  if (D.pointerLockElement === el) leaveLock();
  else
    try {
      el.focus({ preventScroll: true });
      await el.requestPointerLock();
    } catch (e) {
      toast('可以按住鼠标左键拖动转向');
    }
}
function snapshot() {
  if (!ready || dialog) return;
  leaveLock();
  resetInput();
  let where = title(),
    v = renderer;
  try {
    let base = v.quality;
    v.adjust(2);
    v.render(visitor, lit, tick);
    let photo = el.toDataURL('image/jpeg', 0.966);
    v.adjust(base);
    v.render(visitor, lit, tick);
    $('photo').src = photo;
    $('photoTitle').textContent = where;
    $('savePhoto').href = photo;
    $('savePhoto').download =
      '省实路一号_' + where + '_' + new Date().toISOString().slice(11, 19).replaceAll(':', '') + '.jpg';
    popup('album');
  } catch (e) {
    toast('拍照失败，请先切换至流畅画质再试');
  }
}
function inputs() {
  let on = (k) => (keys.has(k) ? 1 : 0);
  return {
    x: touch.x + on('KeyD') - on('KeyA'),
    y: touch.y + on('KeyW') + on('ArrowUp') - on('KeyS') - on('ArrowDown'),
    z: touch.z + on('KeyE') + on('Space') - on('KeyQ'),
    run: touch.run || on('ShiftLeft') || on('ShiftRight'),
    slow: on('AltLeft') || on('AltRight'),
    spin: on('ArrowRight') - on('ArrowLeft'),
    tilt: on('PageUp') - on('PageDown'),
  };
}
function frame(t) {
  if (!ready) return;
  anim = requestAnimationFrame(frame);
  if (D.hidden) return;
  let dt = lastStamp ? Math.min(0.072, Math.max(0.001, (t - lastStamp) * 0.001)) : 1 / 60;
  let live =
    !dialog &&
    (trip ||
      keys.size > 0 ||
      touch.x ||
      touch.y ||
      touch.z ||
      touching.size > 0 ||
      D.pointerLockElement === el ||
      visitor.vel.some((v) => Math.abs(v) > 0.009));
  if (!changed) {
    if (dialog) return;
    if (!live && t - idleSince > 1310 && t - lastStamp < (reduced || t - idleSince > 50000 ? 350 : 80))
      return;
  }
  lastStamp = t;
  if (live) idleSince = t;
  if (!dialog) {
    if (trip) {
      trip.follow(visitor, dt, keys.has('ShiftLeft') || keys.has('ShiftRight'));
      tripHint();
      if (trip.ended) {
        let nm = trip.name;
        stopWalking('已到达 · ' + nm);
      }
    } else visitor.advance(dt, inputs());
    tick += Math.min(dt, 0.06);
    if (visitor.contact && t - lastToast > 6050) {
      lastToast = t;
      toast('前方有阻挡，可以从旁边绕过，或按 F 飞越。', 2010);
    }
  }
  try {
    renderer.render(visitor, lit, tick);
    changed = false;
    advanceDisplay();
  } catch (e) {
    console.error(e);
    fail(e.message);
    return;
  }
  if (t - fpTime > 1450) {
    fps = (frames * 1000) / (t - fpTime);
    frames = 0;
    fpTime = t;
    if (!quality && live && t - autoTime > 3450) {
      let s = renderer.scale;
      if (fps < 24 && s > 0.64) s -= 0.135;
      else if (fps > 48 && s < 0.96) s += 0.088;
      if (s !== renderer.scale && s >= 0.525) {
        renderer.scale = Math.min(1, s);
        renderer.resizeNeeded = true;
        autoTime = t;
      }
    }
  } else frames++;
}
function fail(msg) {
  ready = false;
  cancelAnimationFrame(anim);
  $('curtain').hidden = false;
  $('curtain').classList.remove('gone');
  statusLoad(msg, 0);
  $('retry').hidden = false;
}
async function finishScene() {
  if (D.body.dataset.detail === 'loading' || D.body.dataset.detail === 'ready') return;
  D.body.dataset.detail = 'loading';
  $('resumeDetail').hidden = true;
  received = web.initial;
  counted.previous = -1;
  counted(0);
  try {
    await renderer.refine();
    D.body.dataset.detail = 'ready';
    $('streamState').textContent = '广东实验中学 · 荔湾';
    performance.mark('campus-complete');
  } catch (error) {
    console.warn('附加细节未载入', error.message);
    D.body.dataset.detail = 'retry';
    $('streamState').textContent = '基础画面';
    $('resumeDetail').hidden = false;
  }
}
async function begin() {
  try {
    statusLoad('读取校园网格', 4);
    await toFrame();
    if (!('DecompressionStream' in window))
      throw new Error('当前浏览器不支持网格解压。请换用近期版本的 Edge、Chrome 或 Safari。');
    renderer = new CampusRenderer(el);
    const extras = preloadSurfaces();
    renderer.startPrograms();
    let [vtx, tri, mask] = await Promise.all([unpack('vtx'), unpack('tri'), unpack('mask')]);
    let idx = new Uint32Array(tri);
    for (let i = 1; i < idx.length; i++) idx[i] += idx[i - 1];
    counted.done = true;
    statusLoad('铺设校道与台阶', 57);
    await toFrame();
    world = new WalkSpace(vtx, idx, new Uint8Array(mask));
    paths = new AcrossCampus(world, new Int16Array(await unpack('path')), db.path);
    world.access = paths;
    visitor = new Visitor(world);
    startLink();
    statusLoad('载入红砖、玻璃和榕树', 63);
    await toFrame();
    await extras;
    statusLoad('准备材质与光影，首次打开可能需要一点时间', 72);
    await toFrame();
    await renderer.init(vtx, idx);
    vtx = tri = idx = mask = null;
    statusLoad('计算日照与树影', 91);
    await toFrame();
    createMap();
    controls();
    setupRoutes();
    setupTeam();
    renderer.render(visitor, lit, tick);
    await $('mapImg').decode();
    await toFrame();
    ready = true;
    updateMode();
    statusLoad(visitor.fromStudy ? '从校对视角出发' : '从省实路一号出发', 100);
    $('curtain').classList.add('gone');
    setTimeout(() => {
      if (ready) $('curtain').hidden = true;
    }, 720);
    el.focus({ preventScroll: true });
    fpTime = autoTime = performance.now();
    idleSince = fpTime;
    anim = requestAnimationFrame(frame);
    D.body.dataset.ready = 'true';
    performance.mark('campus-ready');
    $('resumeDetail').onclick = finishScene;
    addEventListener('online', () => {
      if (D.body.dataset.detail === 'retry') finishScene();
    });
    requestAnimationFrame(() => requestAnimationFrame(finishScene));
    if (visitor.fromStudy)
      toast(
        visitor.mode === 'walk' ? '已到校对视角 · 可以自由步行' : '已到校对视角 · 可以自由飞行',
        2500,
      );
  } catch (e) {
    console.error(e.stack);
    fail('打开失败。' + e.message);
  }
}
begin();
