/*
 * Factory Skill (MIT, Air Supply Technologies), adapté pour « La fabrique French Tech » d'Insights French Tech :
 * une journée de production = une année, une heure = un demi-mois (7 200 s = 1 mois).
 * Factory Skill: the page. FactorySkill.define(spec) boots everything:
 * plan (sizing) -> Sim (DES) -> Look (renderer) -> World (3D) -> HUD.
 *
 * URL options: ?intro=1 types the prompt and assembles the factory,
 * ?speed=60, ?seed=3, ?release=takt, ?select=<station>, ?film=1 (no clock:
 * window.__film.step(dt) drives every frame), ?ui=0 hides the HUD.
 */
;(function (root) {
  'use strict'
  const FS = (root.FactorySkill = root.FactorySkill || {})
  const T = root.THREE
  const Q = new URLSearchParams(root.location ? root.location.search : '')
  const fmt = (v) => FS.fmt(v)
  const $ = (h) => { const d = document.createElement('div'); d.innerHTML = h.trim(); return d.firstChild }
  const MONTH = 7200
  const months = (s) => { const m = s / MONTH; return m >= 10 ? Math.round(m) : Math.round(m * 10) / 10 }
  const pctTxt = (v) => Math.round(v * 100) + ' %'
  const COL = { busy: 'var(--fs-busy)', down: 'var(--fs-down)', blocked: 'var(--fs-block)', starved: 'var(--fs-starve)' }

  FS.define = function define(spec) {
    FS.spec = spec
    if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', () => boot(spec))
    else boot(spec)
  }

  function niceSpeed(v) {
    const S = [1, 2, 5, 10, 20, 30, 60, 120, 300, 600, 1200, 3600]
    return S.reduce((a, b) => (Math.abs(Math.log(b / v)) < Math.abs(Math.log(a / v)) ? b : a))
  }

  function boot(spec) {
    if (Q.get('seed')) spec.seed = Number(Q.get('seed'))
    if (Q.get('release')) spec.release = Q.get('release')
    const plan = FS.plan(spec)
    const sim = new FS.Sim(plan)
    const film = Q.get('film') === '1'
    if (film) document.body.classList.add('fs-film')
    const canvas = document.createElement('canvas')
    canvas.id = 'fs-canvas'
    document.body.appendChild(canvas)
    const clean = Q.get('clean') === '1'
    const look = new FS.Look(canvas, {
      background: clean ? '#f6f5f2' : undefined, preserve: film || Q.get('preserve') === '1', pixelRatio: Number(Q.get('pr')) || undefined, maxPixelRatio: film ? 1 : 2, ao: Q.get('ao') !== '0', bloom: Q.get('bloom') !== '0', tilt: Q.get('tilt') !== '0', grade: Q.get('grade') !== '0' })
    look.setTilt(Object.assign({ focusY: 0.46, band: 0.075, amount: 20, tilt: -0.04 }, spec.look && spec.look.tilt || {}))
    if (clean) { look.tableColor = '#eeebe5'; look.scene.fog.near = 400; look.grade.uniforms.vig.value = 0.1; look.grade.uniforms.grain.value = 0.008 }
    const world = new FS.World(look, plan, sim)

    // warm the line up so it opens running: 3 production hours
    const warm = Q.get('warm') != null ? Number(Q.get('warm')) : Math.max(3, (plan.pathCT * 2.5) / 3600)
    sim.runUntil(Math.min(2, warm * 0.6) * 3600)
    sim.resetWindow()
    sim.runUntil(warm * 3600)

    const base = niceSpeed(plan.taktToken * 1.6)
    const app = {
      plan, sim, look, world, spec, film,
      speed: Number(Q.get('speed')) || spec.speed || base, speeds: spec.speeds || [1, base, niceSpeed(base * 5), niceSpeed(base * 25)].filter((v, i, a) => a.indexOf(v) === i),
      paused: false, sel: Q.get('select') || null, t: 0, assembleT: 0, assembleLen: Q.get('build') ? Number(Q.get('build')) : Q.get('assemble') === '0' ? 0.001 : Q.get('intro') === '1' ? 5.5 : 2.6, introLen: Q.get('intro') === '1' ? 3.4 : 0,
      bn: null, bnStable: null, forecastRes: null, lastChangeT: -1e9,
    }
    app.y0 = Math.floor(sim.t / plan.daySec)
    root.factory = app

    /* ---- camera */
    const cam = look.camera
    const b = world.base
    const lb = world.lineBounds
    const ctr = new T.Vector3((lb.x0 + lb.x1) / 2, 0, (lb.z0 + lb.z1) / 2 + 1.5)
    const span = Math.max(lb.x1 - lb.x0, (lb.z1 - lb.z0) * 1.75) * 0.66
    const view = Object.assign({ az: 0.68, el: 0.72, dist: span / (2 * Math.tan((cam.fov * Math.PI) / 360)) * 0.98 + 6 }, spec.look && spec.look.camera || {})
    const controls = new T.OrbitControls(cam, canvas)
    controls.enableDamping = true
    controls.dampingFactor = 0.08
    controls.maxPolarAngle = 1.2
    controls.minPolarAngle = 0.25
    controls.minDistance = 12
    controls.maxDistance = span * 5
    controls.target.copy(ctr)
    const setView = (v, target = ctr) => {
      cam.position.set(target.x + Math.sin(v.az) * Math.cos(v.el) * v.dist, target.y + Math.sin(v.el) * v.dist, target.z + Math.cos(v.az) * Math.cos(v.el) * v.dist)
      controls.target.copy(target)
      cam.lookAt(target)
    }
    setView(view)
    app.home = { ...view, target: ctr.clone() }
    app.view = setView
    let camAnim = null
    /** glide the camera to {az, el, dist, target} over dur seconds */
    app.camTo = (v, dur = 2) => {
      const from = { pos: cam.position.clone(), tgt: controls.target.clone() }
      const tgt = v.target ? new T.Vector3().copy(v.target) : controls.target.clone()
      const to = new T.Vector3(tgt.x + Math.sin(v.az) * Math.cos(v.el) * v.dist, tgt.y + Math.sin(v.el) * v.dist, tgt.z + Math.cos(v.az) * Math.cos(v.el) * v.dist)
      camAnim = { from, to, tgt, t: 0, dur }
    }
    app.stationCenter = (id) => { const S = world.st[id]; return new T.Vector3(S.g.position.x, 0.8, S.g.position.z) }

    /* ---- HUD */
    const ui = Q.get('ui') !== '0' && !clean
    const uiMin = Q.get('ui') === 'min'
    const unit = spec.product.unit || 'units'
    const frame = $(`<div class="fs-frame"><div class="fs-corner tl">${spec.navHtml || ''}</div><div class="fs-corner tr">${esc(spec.title)}</div><div class="fs-corner bl">clique une étape pour voir les fonds et les aides &nbsp;·&nbsp; fais glisser pour tourner</div><div class="fs-corner br" id="fs-readout"></div></div>`)
    const prompt = $(`<div class="fs-prompt"><span class="chev">&gt;</span><span class="q"></span><span class="caret"></span><span class="send">&#8593;</span></div>`)
    const panel = $(`<div class="fs-panel">
      <div class="fs-card fs-fade" id="fs-kpi">
        <div class="fs-row"><span class="fs-lab">Atteignent la croissance</span><span class="fs-lab" id="fs-pct"></span></div>
        <div class="fs-row" style="margin-top:8px"><span class="fs-big" id="fs-tp">0<small>${esc(unit)} / an</small></span></div>
        <div class="fs-target"><i id="fs-tbar"></i><u id="fs-ttick"></u></div>
        <div class="fs-row" style="margin-top:7px"><span class="fs-lab">${fmt(plan.perDay)} entrées / an (estimation)</span><span class="fs-lab" id="fs-win"></span></div>
        <canvas class="fs-spark" id="fs-spark" width="600" height="68"></canvas>
        <div class="fs-kpis">
          <div class="fs-kpi"><span class="fs-lab">Une entrée tous les</span><b>${fmt(plan.takt / MONTH * 30.4)}<small>j</small></b></div>
          <div class="fs-kpi"><span class="fs-lab">En cours</span><b id="fs-wip">0</b></div>
          <div class="fs-kpi"><span class="fs-lab">Parcours</span><b id="fs-lead">0</b></div>
        </div>
      </div>
      <div class="fs-card fs-fade" id="fs-bncard"><div class="fs-lab" style="margin-bottom:9px">Là où le plus de startups s'arrêtent</div><div class="fs-bn"><div class="fs-pulse"></div><div><div class="name" id="fs-bn">…</div><div class="sub" id="fs-bnsub"></div></div></div></div>
      <div class="fs-card fs-insp fs-fade" id="fs-insp"></div>
      <div class="fs-card fs-list fs-fade" id="fs-list"></div>
    </div>`)
    const speedBar = $(`<div class="fs-speed">${app.speeds.map((s) => `<button class="fs-btn" data-s="${s}">${s}x</button>`).join('')}<button class="fs-btn" data-s="0">||</button><span class="fs-clock" id="fs-clock"></span></div>`)
    if (ui) { if (uiMin) document.body.append(frame, prompt); else document.body.append(frame, prompt, panel, speedBar) }
    const el = (id) => document.getElementById(id)
    prompt.querySelector('.q').textContent = app.introLen ? '' : spec.prompt
    speedBar.addEventListener('click', (e) => {
      const s = e.target.dataset && e.target.dataset.s
      if (s == null) return
      if (s === '0') app.paused = !app.paused
      else { app.speed = Number(s); app.paused = false }
      paintSpeed()
    })
    const paintSpeed = () => speedBar.querySelectorAll('.fs-btn').forEach((b) => b.classList.toggle('on', b.dataset.s === '0' ? app.paused : !app.paused && Number(b.dataset.s) === app.speed))
    paintSpeed()

    // station rows
    const list = el('fs-list')
    if (list) {
      list.innerHTML = `<div class="fs-legend"><span style="--c:var(--fs-busy)">part qui passe à l'étape suivante</span></div>` +
        plan.stations.map((s) => `<div class="fs-st" data-id="${s.id}"><span class="n">${esc(s.name)}</span><span class="x" data-x></span><span class="u" data-u></span><div class="bar"><i data-k="pass" style="background:${COL.busy}"></i></div></div>`).join('')
      list.addEventListener('click', (e) => { const r = e.target.closest('.fs-st'); if (r) select(r.dataset.id) })
    }

    function select(id) {
      app.sel = id && app.sel === id ? null : id
      paintInspector()
      if (list) list.querySelectorAll('.fs-st').forEach((r) => r.classList.toggle('sel', r.dataset.id === app.sel))
    }
    app.select = (id) => { app.sel = null; select(id) }

    function paintInspector() {
      const box = el('fs-insp')
      if (!box) return
      if (!app.sel) { box.classList.remove('on'); return }
      const d = plan.byId[app.sel], s = sim.st[app.sel], S = world.st[app.sel]
      const live = s.servers.filter((x) => !x.retire).length
      const maxM = S.I.Pmax
      const nPhys = Math.ceil(live / S.I.pm)
      const capDay = (nPhys * S.I.pm * d.batch * d.A * plan.daySec / s.ct) * plan.perToken
      box.classList.add('on')
      const ix = plan.stations.findIndex((x) => x.id === d.id) + 1
      box.innerHTML = `<button class="fs-close" data-a="close">fermer</button><div class="fs-lab">étape ${ix} sur ${plan.stations.length}</div>
        <h3>${esc(d.name)}</h3><div class="note fs-html">${d.html || esc(d.note || '')}</div>
        <div class="fs-ctl"><label>Durée à ce stade</label><input class="fs-range" type="range" data-a="ct" min="${(d.ct * 0.4).toFixed(0)}" max="${(d.ct * 1.6).toFixed(0)}" step="${(MONTH / 2).toFixed(0)}" value="${s.ct}"><output data-o="ct">${months(s.ct)} mois</output></div>
        ${d.id !== plan.sink ? `<div class="fs-ctl"><label>Passe à l'étape suivante</label><input class="fs-range" type="range" data-a="yield" min="0.05" max="0.8" step="0.01" value="${s.yield}"><output data-o="yield">${pctTxt(s.yield)}</output></div>` : ''}
        <div class="fs-fc" id="fs-fc"></div>`
      paintForecast()
    }
    panel.addEventListener('click', (e) => {
      const a = e.target.dataset && e.target.dataset.a
      if (!a || !app.sel) return
      const id = app.sel, s = sim.st[id], S = world.st[id]
      if (a === 'close') return select(null)
      const live = s.servers.filter((x) => !x.retire).length
      if (a === 'm+') app.setMachines(id, Math.ceil(live / S.I.pm) + 1)
      if (a === 'm-') app.setMachines(id, Math.ceil(live / S.I.pm) - 1)
    })
    panel.addEventListener('input', (e) => {
      const a = e.target.dataset && e.target.dataset.a
      if (!a || !app.sel) return
      const v = Number(e.target.value)
      if (a === 'ct') { app.setCT(app.sel, v); e.target.parentNode.querySelector('[data-o="ct"]').textContent = months(v) + ' mois' }
      if (a === 'yield') { app.setYield(app.sel, v); e.target.parentNode.querySelector('[data-o="yield"]').textContent = pctTxt(v) }
    })

    /* ---- what-if API (also used by the film) */
    app.setMachines = (id, n) => {
      const S = world.st[id]
      n = Math.max(1, Math.min(S.I.Pmax, n))
      sim.setServers(id, n * S.I.pm)
      world.syncMachines(id)
      changed()
      paintInspector()
    }
    app.setCT = (id, ct) => { sim.setCT(id, ct); changed(true) }
    app.setBuffer = (id, v) => { sim.setBuffer(id, v); changed(true) }
    app.setYield = (id, v) => { sim.st[id].yield = Math.max(0.01, Math.min(1, v)); changed(true) }
    let fcTimer = null
    function changed(quiet) {
      app.lastChangeT = sim.t
      sim.resetWindow()
      app.forecastRes = null
      clearTimeout(fcTimer)
      fcTimer = setTimeout(runForecast, quiet ? 250 : 30)
      paintForecast()
    }
    function runForecast() {
      app.forecastRes = FS.forecast(plan, sim.overrides(), { days: spec.forecastYears || 10, release: sim.release })
      paintForecast()
    }
    app.forecast = () => { runForecast(); return app.forecastRes }
    function paintForecast() {
      const f = el('fs-fc')
      if (!f) return
      const r = app.forecastRes
      f.innerHTML = r ? `Simulation sur ${spec.forecastYears || 10} ans avec ces réglages : <b>${fmt(r.perDay)}</b> ${esc(unit)} atteignent la croissance chaque année (sur ${fmt(plan.perDay)} entrées).` : app.lastChangeT > -1e8 ? 'Calcul en cours…' : ''
    }

    /* ---- picking stations in 3D */
    const ray = new T.Raycaster(), ptr = new T.Vector2()
    let down = null
    canvas.addEventListener('pointerdown', (e) => { down = [e.clientX, e.clientY] })
    canvas.addEventListener('pointerup', (e) => {
      if (!down || Math.hypot(e.clientX - down[0], e.clientY - down[1]) > 5) return
      const r = canvas.getBoundingClientRect()
      ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1)
      ray.setFromCamera(ptr, cam)
      const hits = ray.intersectObjects(Object.values(world.st).map((S) => S.hit), false)
      select(hits.length ? hits[0].object.userData.station : null)
    })

    /* ---- the frame loop */
    let hudT = 0
    function frameStep(dt) {
      app.t += dt
      // intro: type the prompt, then the factory assembles itself
      if (app.introLen && app.t < app.introLen + 0.3) {
        const n = Math.floor(Math.min(1, app.t / (app.introLen - 0.6)) * spec.prompt.length)
        prompt.querySelector('.q').textContent = spec.prompt.slice(0, n)
        prompt.querySelector('.send').classList.toggle('hit', app.t > app.introLen - 0.4 && app.t < app.introLen)
      }
      const at = Math.max(0, app.t - app.introLen)
      const af = Math.min(1, at / app.assembleLen)
      world.assemble(af)
      const running = af >= 1
      if (running && app.hudAuto) { app.hudAuto = false; setTimeout(() => app.showHud(true), 0) }
      for (const im of Object.values(world.stageMesh)) im.visible = running
      if (running && !app.paused) sim.step(dt * app.speed)
      if (camAnim) {
        camAnim.t += dt
        const k = FS.Kit.ease(Math.min(1, camAnim.t / camAnim.dur))
        cam.position.lerpVectors(camAnim.from.pos, camAnim.to, k)
        controls.target.lerpVectors(camAnim.from.tgt, camAnim.tgt, k)
        if (camAnim.t >= camAnim.dur) camAnim = null
      }
      if (app.drift) { // slow film orbit
        const v = controls.target.clone(), off = cam.position.clone().sub(v)
        off.applyAxisAngle(new T.Vector3(0, 1, 0), app.drift * dt)
        cam.position.copy(v).add(off)
      }
      controls.update()
      world.update(dt, running ? (app.paused ? 0 : app.speed) : 0)
      world.animateLife(dt)
      // bottleneck over the window (or since the last change, once there is enough data)
      const span = sim.t - (sim.snaps[0] ? sim.snaps[0].t : 0)
      { const cand = plan.stations.filter((x) => x.id !== plan.sink); const lo = cand.reduce((m, x) => (sim.st[x.id].yield < sim.st[m.id].yield ? x : m), cand[0]); app.bnStable = lo.id }
      world.highlight(running ? app.bnStable : null, app.sel, app.t)
      hudT -= dt
      if (hudT <= 0 && ui) { hudT = film ? 0 : 0.25; paintHud(span) }
      look.render(dt)
    }

    const spark = []
    function paintHud(span) {
      if (uiMin) { el('fs-readout').textContent = ''; return }
      const perDay = sim.perDay()
      const c = sim.clock()
      el('fs-readout').textContent = `année ${Math.max(1, c.day - app.y0)} · mois ${Math.floor(c.hh / 2) + 1}`
      el('fs-clock').textContent = `mois ${Math.floor(c.hh / 2) + 1} · ${app.paused ? 'pause' : app.speed + 'x'}`
      if (app.forecastRes) {
        const out = app.forecastRes.perDay
        el('fs-tp').firstChild.nodeValue = out < 10 ? out.toFixed(1).replace('.', ',') : fmt(out)
        const pct = out / plan.perDay
        el('fs-pct').textContent = `${(pct * 100).toFixed(pct < 0.1 ? 1 : 0).replace('.', ',')} % des entrées`
        const bar = el('fs-tbar')
        const scale = 1
        bar.style.width = Math.max(0.6, Math.min(100, (pct / scale) * 100)) + '%'
        bar.style.background = 'var(--fs-busy)'
        el('fs-ttick').style.left = (1 / scale) * 100 + '%'
      }
      el('fs-win').textContent = `simulé sur ${spec.forecastYears || 10} ans`
      el('fs-wip').textContent = fmt(sim.wip() * plan.perToken)
      el('fs-lead').innerHTML = `${months(sim.leadEw)}<small>mois</small>`
      // sparkline of shipments per production hour
      const sn = sim.snaps
      const cv = el('fs-spark'), x = cv.getContext('2d')
      x.clearRect(0, 0, cv.width, cv.height)
      const pts = []
      const step = 3600 / sim.snapEvery
      for (let i = sn.length - 1; i - step >= 0 && pts.length < 20; i -= 1) pts.unshift(((sn[i].shipped - sn[i - step].shipped) / 3600) * plan.daySec * plan.perToken)
      if (pts.length > 1) {
        const mx = Math.max(plan.perDay * 1.3, ...pts)
        const ty = cv.height - (plan.perDay / mx) * cv.height
        x.strokeStyle = 'rgba(36,38,42,0.35)'
        x.setLineDash([6, 6])
        x.beginPath(); x.moveTo(0, ty); x.lineTo(cv.width, ty); x.stroke()
        x.setLineDash([])
        x.strokeStyle = '#24262a'
        x.lineWidth = 3
        x.beginPath()
        pts.forEach((v, i) => { const px = (i / (pts.length - 1)) * cv.width, py = cv.height - (v / mx) * (cv.height - 6) - 3; i ? x.lineTo(px, py) : x.moveTo(px, py) })
        x.stroke()
      }
      // bottleneck card
      if (app.bnStable) {
        el('fs-bn').textContent = plan.byId[app.bnStable].name
        el('fs-bnsub').textContent = `seules ${pctTxt(sim.st[app.bnStable].yield)} passent à l'étape suivante`
      }
      // station rows
      if (list) {
        for (const r of list.querySelectorAll('.fs-st')) {
          const id = r.dataset.id, s = sim.st[id], last = id === plan.sink
          r.classList.toggle('hot', id === app.bnStable)
          r.querySelector('[data-x]').textContent = months(s.ct) + ' mois'
          r.querySelector('[data-u]').textContent = last ? '' : pctTxt(s.yield)
          for (const i of r.querySelectorAll('i')) i.style.width = (last ? 0 : s.yield * 100).toFixed(1) + '%'
        }
      }
    }

    /* ---- clocks: real time, or stepped by a recorder */
    function resize() {
      const w = root.innerWidth, h = root.innerHeight
      look.setSize(w, h)
    }
    root.addEventListener('resize', resize)
    resize()
    setTimeout(runForecast, 200)
    if (app.sel) setTimeout(() => app.select(app.sel), 50)
    if (film) {
      root.__film = { ready: true, step(dt, draw = true) { frameStep(dt) }, app }
    } else {
      let last = performance.now()
      const loop = (now) => {
        const dt = Math.min(0.05, (now - last) / 1000)
        last = now
        if (!document.hidden) frameStep(dt)
        requestAnimationFrame(loop)
      }
      requestAnimationFrame(loop)
    }
    // fade the HUD in after the factory has assembled
    for (const c of document.querySelectorAll('.fs-card.fs-fade')) c.classList.add('fs-hidden')
    app.hudAuto = true
    app.showHud = (on) => document.querySelectorAll('.fs-card.fs-fade').forEach((c) => c.classList.toggle('fs-hidden', !on))
  }
  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]) }
})(typeof globalThis !== 'undefined' ? globalThis : window)
