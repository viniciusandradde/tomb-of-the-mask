#!/usr/bin/env node
// Teste de fumaça com Playwright: abre o jogo, joga a fase 1 pelo solver, tira capturas.
const { chromium } = require('playwright');
const http = require('http'), fs = require('fs'), path = require('path');
const { spawn } = require('child_process');

(async () => {
  const srv = spawn('node', [path.join(__dirname, '..', 'server.js'), '8123'], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 600));
  const out = process.env.SHOTS || path.join(__dirname, '..', 'shots');
  fs.mkdirSync(out, { recursive: true });
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1 });
  const assert = require('node:assert/strict');
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.goto('http://localhost:8123/');
  await page.waitForFunction(() => window.game && window.LEVELS);
  await page.getByRole('button', { name: 'Entendi' }).click();
  await page.locator('#news').waitFor({ state: 'hidden' });
  await page.reload();
  await page.waitForFunction(() => window.game);
  assert.equal(await page.locator('#news').isVisible(), false);
  // Catálogos reais variam entre navegadores. Simula carregamento tardio e falha da voz online.
  const speech = await browser.newPage();
  await speech.addInitScript(() => {
    const synth = new EventTarget();
    const catalog = [];
    const lines = [];
    Object.assign(synth, { getVoices: () => catalog, cancel() {}, speak: line => lines.push(line) });
    Object.defineProperty(window, 'speechSynthesis', { value: synth });
    Object.defineProperty(window, 'SpeechSynthesisUtterance', { value: class { constructor(text) { this.text = text; } } });
    window.speechFixture = { catalog, lines };
  });
  await speech.goto('http://localhost:8123/');
  const spoken = await speech.evaluate(async () => {
    const { catalog, lines } = speechFixture;
    const voice = (name, localService) => ({ name, lang: 'pt-BR', voiceURI: name, localService });
    game.speak('Olá');
    catalog.push(voice('Microsoft Antonio Online', false), voice('Microsoft Maria', true),
      voice('Microsoft Thalita Online', false), voice('Microsoft Francisca Online', false));
    speechSynthesis.dispatchEvent(new Event('voiceschanged'));
    const primary = lines.at(-1);
    primary.onerror({ error: 'network' });
    const retry = lines.at(-1);
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    game.save.kids = false;
    game.wbSay('Hora da pausa');
    await new Promise(resolve => setTimeout(resolve, 400));
    const offline = lines.at(-1);
    const before = lines.length;
    game.wbSay('Pausa cancelada');
    game.save.voice = false; game.stopNarration();
    await new Promise(resolve => setTimeout(resolve, 400));
    return [primary.voice.name, primary.pitch, retry.voice.name, offline.voice.name, offline.text, before === lines.length];
  });
  assert.deepEqual(spoken, ['Microsoft Francisca Online', 1, 'Microsoft Maria', 'Microsoft Maria', 'Hora da pausa', true]);
  await speech.close();
  const silhouettes = await page.evaluate(() => {
    const stage = document.createElement('canvas'); stage.width = 160; stage.height = 160;
    const ctx = stage.getContext('2d'), images = new Set();
    for (const level of LEVELS.filter(l => l.boss)) {
      const def = level.boss, look = def.supreme ? 'supreme' : def.master ? 'master' : BossLooks[level.world];
      const pose = { t: 1, rank: def.mlevel || def.tier };
      ctx.clearRect(0, 0, 160, 160);
      game.drawBossSprite(ctx, 80, 80, 22, look, 3, pose);
      images.add(stage.toDataURL());
    }
    return images.size;
  });
  assert.equal(silhouettes, 37);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, '1-titulo.png') });
  await page.evaluate(() => game.goto('worlds'));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(out, '2-mundos.png') });
  await page.evaluate(() => { game.worldPage = 0; game.goto('levels'); });
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(out, '3-fases.png') });

  // joga a fase 1 seguindo o caminho do solver
  await page.evaluate(() => game.startLevel(0));
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, '4-jogo.png') });
  const result = await page.evaluate(async () => {
    const rows = LEVELS[0].rows;
    const r = Maze.solve(rows);
    // reconstrói a sequência de direções do caminho mais curto
    const start = Maze.find(rows, 'S');
    const key = (x, y) => y * 1000 + x;
    // BFS novamente guardando direção
    const q = [start], par = new Map([[key(...start), null]]);
    let exitK = null;
    while (q.length && exitK === null) {
      const [x, y] = q.shift();
      for (const d of Maze.DIRS) {
        const s = Maze.slide(rows, x, y, d[0], d[1]);
        if (s.dead || !s.path.length) continue;
        const k = key(s.x, s.y);
        if (!par.has(k)) { par.set(k, { from: key(x, y), d }); if (s.exit) { exitK = k; break; } q.push([s.x, s.y]); }
      }
    }
    const dirs = [];
    for (let k = exitK; par.get(k); k = par.get(k).from) dirs.unshift(par.get(k).d);
    const names = { '0,-1': 'up', '0,1': 'down', '-1,0': 'left', '1,0': 'right' };
    for (const d of dirs) {
      game.queueMove(names[d.join(',')]);
      await new Promise((res) => { const t = setInterval(() => { if (!game.player.moving || game.state !== 'play') { clearInterval(t); res(); } }, 20); });
      if (game.state !== 'play') break;
    }
    await new Promise((res) => setTimeout(res, 1500));
    return { state: game.state, moves: game.moves, par: r.moves, score: game.score, unlocked: game.save.unlocked };
  });
  assert.equal(result.state, 'ending');
  assert.equal(await page.evaluate(() => game.storyChapter.title), 'Barquinho de papel');
  await page.screenshot({ path: path.join(out, '5-capitulo.png') });
  await page.keyboard.press('Enter');
  assert.equal(await page.evaluate(() => game.state), 'win');
  await page.screenshot({ path: path.join(out, '5-vitoria.png') });
  console.log('fase 1:', JSON.stringify(result));

  // mapa de mundo: prévia da fase selecionada e navegação por deslize
  await page.evaluate(() => { game.worldPage = 0; game.goto('levels'); });
  await page.waitForTimeout(400);
  await page.screenshot({ path: path.join(out, '3b-mapa.png') });
  const mapa = await page.evaluate(() => { const s0 = game.sel; game.save.unlocked = 12; game.mapMove(1); game.mapMove(1); return { antes: s0, depois: game.sel, thumbs: Object.keys(game.thumbs).length }; });
  console.log('mapa:', JSON.stringify(mapa));
  await page.evaluate(() => { game.sel = 11; });
  await page.waitForTimeout(600);
  await page.screenshot({ path: path.join(out, '3c-mapa-chefao.png') });

  // chefão: núcleo -> tonto -> bater; porta trancada até derrotar
  const chefe = await page.evaluate(async () => {
    game.startLevel(11);
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    await wait(300);
    const introState = game.state; game.skipBossIntro(); await wait(100);
    const ex = LEVELS[11].rows[0].indexOf('E');
    const lockedBefore = game.blocked(ex, 0);
    game.started = true;
    const log = [];
    for (let round = 0; round < 10 && game.boss.hp > 0; round++) {
      game.spawnCore();
      const c = game.core; const p = game.player;
      p.cx = c.x; p.cy = c.y; p.x = c.x + 0.5; p.y = c.y + 0.5; p.moving = false;
      await wait(80);
      const stun = game.boss.stun;
      // teleporta para dentro do chefe
      p.cx = Math.floor(game.boss.x); p.cy = 2; p.x = game.boss.x; p.y = 2.5; p.invul = 0;
      await wait(120);
      // depois do golpe o jogador nunca pode estar dentro de uma parede nem sem movimento possível
      await new Promise((res) => { const t = setInterval(() => { if (!p.moving) { clearInterval(t); res(); } }, 20); });
      const inWall = Maze.isSolid(game.grid.get(p.cx, p.cy));
      const canMove = Maze.DIRS.some(([dx, dy]) => !game.blocked(p.cx + dx, p.cy + dy));
      log.push({ round, stun: +stun.toFixed(1), hp: game.boss.hp, state: game.state, cause: game.deathCause, inWall, canMove, pos: [p.cx, p.cy] });
      if (game.state !== 'play') break;
      await wait(1200);
    }
    const deathState = game.state;
    await wait(3600);
    return { introState, deathState, lockedBefore, lockedAfter: game.blocked(ex, 0), hp: game.boss.hp, dead: game.boss.dead, state: game.state, log };
  });
  console.log('chefão:', JSON.stringify(chefe));
  // estrutura: chefão a cada 3 fases (três chefinhos do básico ao grande, e o chefão do mundo na fase 12)
  const estrutura = await page.evaluate(() => {
    const w0 = LEVELS.filter((L) => L.world === 0);
    const bossPos = w0.map((L, i) => (L.boss ? i + 1 : 0)).filter(Boolean);
    game.startLevel(2); game.skipBossIntro();
    const mini = { name: game.boss.name, hp: game.boss.hp, attacks: game.boss.attacks.length };
    game.goto('title');
    return { porMundo: w0.length, bossPos, tiers: w0.filter((L) => L.boss).map((L) => L.boss.tier), mini, total: LEVELS.length };
  });
  console.log('estrutura:', JSON.stringify(estrutura));
  // Tumba do Mestre: 5 níveis cada vez mais difíceis; só o Nível Supremo zera o jogo
  const mestre = await page.evaluate(() => {
    const m = LEVELS.filter((L) => L.world === WORLDS.length - 1 && L.boss);
    const zer = [];
    for (const L of m) { const idx = LEVELS.indexOf(L); game.save.zerou = false; game.startLevel(idx); game.skipBossIntro(); game.winLevel(); zer.push(!!game.save.zerou); }
    game.save.zerou = false; game.goto('title');
    return { niveis: m.length, hp: m.map((L) => L.boss.hp), shot: m.map((L) => L.boss.shot), supreme: m.map((L) => !!L.boss.supreme), zer };
  });
  console.log('mestre:', JSON.stringify(mestre));
  // Labirinto do Guardião: porta trancada até juntar as 5 flores, depois abre e vence a fase
  const guardiao = await page.evaluate(() => {
    const idx = LEVELS.findIndex((L) => L.guardian), L = LEVELS[idx];
    const nextIsSupreme = !!(LEVELS[idx + 1] && LEVELS[idx + 1].boss && LEVELS[idx + 1].boss.supreme), prevIsMaster4 = LEVELS[idx - 1].boss && LEVELS[idx - 1].boss.mlevel === 4;
    game.startLevel(idx); game.started = true;
    const ex = L.rows[0].indexOf('E');
    const lockedStart = game.blocked(ex, 0);
    const flowers = []; game.grid.rows.forEach((r, y) => r.forEach((c, x) => { if (c === '*') flowers.push([x, y]); }));
    for (const [x, y] of flowers.slice(0, -1)) game.enterCell(x, y);
    const lockedAt4 = game.blocked(ex, 0), toast4 = game.toast && game.toast.text;
    const [lx, ly] = flowers[flowers.length - 1]; game.enterCell(lx, ly);
    const openAt5 = !game.blocked(ex, 0);
    game.enterCell(ex, 0);
    const res = { flores: flowers.length, linhas: L.rows.length, par: L.par, nextIsSupreme, prevIsMaster4, lockedStart, lockedAt4, toast4, openAt5, state: game.state, title: game.winTitle, stars: game.save.stars[idx] };
    game.goto('title'); return res;
  });
  console.log('guardião:', JSON.stringify(guardiao));
  if (guardiao.flores !== 5 || !guardiao.nextIsSupreme || !guardiao.prevIsMaster4 || !guardiao.lockedStart || !guardiao.lockedAt4 || !guardiao.openAt5 || guardiao.state !== 'ending' || guardiao.title !== 'VOCE MERECEU PASSAR!' || guardiao.stars > 3) { console.log('FALHA: Labirinto do Guardião'); process.exit(1); }
  const crescente = (a, dir) => a.every((v, i) => i === 0 || (dir > 0 ? v > a[i - 1] : v < a[i - 1]));
  if (mestre.niveis !== 5 || !crescente(mestre.hp, 1) || !crescente(mestre.shot, -1) || mestre.supreme.join() !== 'false,false,false,false,true' || mestre.zer.join() !== 'false,false,false,false,true') { console.log('FALHA: Tumba do Mestre'); process.exit(1); }
  if (estrutura.porMundo !== 12 || estrutura.bossPos.join() !== '3,6,9,12' || estrutura.tiers.join() !== '1,2,3,4' || estrutura.mini.attacks !== 1 || estrutura.mini.hp !== 2) { console.log('FALHA: estrutura de chefões'); process.exit(1); }
  await page.screenshot({ path: path.join(out, '4b-chefao.png') });
  // chefe ativo (nova instância) para a captura com vida cheia
  await page.evaluate(() => { game.startLevel(LEVELS.length - 1); });
  await page.waitForTimeout(2200);
  await page.screenshot({ path: path.join(out, '4d-chefao-intro.png') });
  await page.evaluate(() => { game.skipBossIntro(); game.started = true; });
  await page.waitForTimeout(2500);
  await page.screenshot({ path: path.join(out, '4c-chefao-mestre.png') });
  // encostar no chefe sem estar tonto mata
  const morte = await page.evaluate(async () => { const p = game.player; p.invul = 0; p.cx = Math.floor(game.boss.x); p.cy = 2; p.x = game.boss.x; p.y = 2.5; await new Promise((r) => setTimeout(r, 200)); return { state: game.state, cause: game.deathCause }; });
  console.log('encostar no chefe:', JSON.stringify(morte));

  // espinhos retráteis: matam só quando estendidos
  const trap = await page.evaluate(async () => {
    const idx = LEVELS.findIndex((L) => L.rows.join('').includes('t'));
    game.startLevel(idx); game.started = true;
    const tr = game.traps.find(q => !q.world); const p = game.player;
    p.cx = tr.x; p.cy = tr.y; p.x = tr.x + 0.5; p.y = tr.y + 0.5; p.moving = false;
    game.trapClock = 0.2 - tr.phase; // recolhido
    await new Promise((r) => setTimeout(r, 120));
    const safe = game.state;
    game.trapClock = 1.8 - tr.phase; // estendido
    await new Promise((r) => setTimeout(r, 120));
    return { idx, traps: game.traps.length, safe, after: game.state, cause: game.deathCause };
  });
  console.log('espinhos retráteis:', JSON.stringify(trap));

  const worldObstacles = await page.evaluate(() => {
    const originalKids = game.save.kids, originalMask = game.save.mask;
    game.save.kids = false; game.save.mask = 'classica';
    try {
      return WORLDS.map((world, w) => {
        const inWorld = LEVELS.filter(level => level.world === w);
        const level = inWorld.find(l => l.rows.join('').includes('H') && l.rows.join('').includes('J'));
        game.startLevel(level.n - 1); game.skipBossIntro();
        const tile = Maze.find(level.rows, Maze.T.WORLD_HAZARD), tr = game.traps.find(q => q.world);
        const p = game.player, rest = WorldHazards[world.id].rest;
        p.invul = 0; p.shield = 1;
        game.enterCell(...tile);
        const shield = game.state === 'play' && p.shield === 0 && p.invul > 0;
        p.invul = 0;
        game.trapClock = rest + 0.2 - tr.phase;
        game.enterCell(tr.x, tr.y);
        const warning = game.state === 'play' && game.trapState(tr).warn;
        game.trapClock = rest + 0.6 - tr.phase;
        game.save.mask = 'sombra'; game.enterCell(tr.x, tr.y);
        const immune = game.state === 'play' && game.trapState(tr).deadly;
        game.save.mask = 'classica'; game.enterCell(tr.x, tr.y);
        const named = game.state === 'dead' && game.deathCause === world.id;
        const classic = inWorld.some(l => l.rows.join('').includes('x'));
        return shield && warning && immune && named && classic;
      });
    } finally {
      game.save.kids = originalKids; game.save.mask = originalMask;
    }
  });
  assert.deepEqual(worldObstacles, Array(9).fill(true));

  // itens: escudo manual, viciado em moedas, multiplicador, máscara com imunidade
  const itens = await page.evaluate(async () => {
    game.save.inv.shield = 2; game.startLevel(0); game.started = true;
    const p = game.player; const before = game.save.inv.shield;
    game.useShield(); const afterUse = { inv: game.save.inv.shield, shield: p.shield };
    p.addict = 5; p.boost = 5; game.save.up.boost = 3;
    const coins0 = game.save.coins, score0 = game.score;
    // coleta um ponto artificialmente
    let dot = null; for (let y = game.grid.minY; y <= game.grid.maxY && !dot; y++) for (let x = 0; x < 12; x++) if (game.grid.get(x, y) === '.') { dot = [x, y]; break; }
    game.collect(dot[0], dot[1], '.');
    const gain = { coins: game.save.coins - coins0, score: game.score - score0, mult: game.boostMult() };
    game.save.mask = 'pirata'; game.save.masks.push('pirata');
    const imune = game.immune('bat'); game.save.mask = 'classica';
    const dur = { freeze0: game.duration('freeze'), coelho: (game.save.mask = 'coelho', game.duration('freeze')) }; game.save.mask = 'classica';
    const chest = game.rollChest(70, 3);
    return { before, afterUse, gain, imune, dur, chest: !!chest, shopTabs: typeof game.renderShopPowers === 'function' };
  });
  console.log('itens:', JSON.stringify(itens));
  await page.evaluate(() => { game.goto('shop'); }); await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(out, '8-loja.png') });
  await page.evaluate(() => { game.shopTab = 'powers'; game.buttons = []; }); await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(out, '8b-loja-poderes.png') });

  // Missão de Brincar (pausa saudável): fluxo completo com tempo simulado
  const wb = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    game.save.kids = true; game.save.wbCfg.enabled = true; game.save.wbCfg.limitMin = 15; game.save.wbCfg.breakMin = 15;
    game.startLevel(0); game.started = true;
    game.wb.cycles = 0; game.save.wbCfg.cyclesPerDay = 2; game.wb.status = 'idle'; game.wb.warned = false;
    game.wb.playSec = 15 * 60 - 170; game.wbTick(0.1); const warnedMid = game.wb.warned; // não avisa no meio da fase
    game.wbMaybeWarn(); const warned = game.wb.warned && !warnedMid; // avisa no fim da fase
    game.wb.playSec = 15 * 60 + 1; game.state = 'win'; game.winAt = game.t; game.levelCoins = 0;
    game.nextLevel(); await wait(100);
    const mission = { state: game.state, status: game.wb.status, missao: (WB_CONTENT.missions[game.wb.missionIdx] || {}).title };
    game.wbAccept(); await wait(100);
    const breakState = { state: game.state, status: game.wb.status, done: game.wbBreakDone() };
    game.wbInsist(); game.wbInsist(); const insist = game.wb.insistN; // 2a chamada em menos de 20 s: silenciosa
    game.wb.lastInsistAt = 0; game.wbInsist(); game.wb.lastInsistAt = 0; game.wbInsist(); game.wb.lastInsistAt = 0; game.wbInsist(); game.wb.lastInsistAt = 0; game.wbInsist(); const insistMax = game.wb.insistN;
    // tenta entrar numa fase durante a pausa (não pode)
    game.startLevel(1); const stillBreak = game.state;
    // reabrir o app durante a pausa mantém a pausa
    game.state = 'title'; game.wbLoad(); const reload = game.state;
    // simula 15 minutos passados
    game.wb.missionStart = Date.now() - 16 * 60000; const done = game.wbBreakDone();
    game.wbReturn(); await wait(100); const hifive = game.state;
    game.wbHiFive(); await wait(100);
    const after = { medals: game.save.wbCfg.medals, playSec: game.wb.playSec, status: game.wb.status, hit: game.wbHit };
    await wait(2800);
    const resumed = game.state;
    // portão parental
    const key = (k) => { game.buttons = []; game.renderGate(); game.buttons.find((x) => x.id === 'k' + ['1', '2', '3', '4', '5', '6', '7', '8', '9', 'APAGAR', '0', 'OK'].indexOf(k)).fn(); };
    const type = (str) => { for (const ch of str) key(ch); };
    game.save.wbCfg.pin = '';
    game.wbOpenGate(() => { game.state = 'parent'; game.buttons = []; });
    const gateCreate = game.gate.mode; type('2580'); const gateConfirm = game.gate.mode; type('2580');
    const parent = game.state, pinSaved = game.save.wbCfg.pin;
    game.wbOpenGate(() => { game.state = 'parent'; game.buttons = []; });
    const gatePin = game.gate.mode; type('1111'); const wrong = game.gate.wrong && game.state === 'gate'; type('2580'); const parent2 = game.state;
    game.wbOpenGate(() => { game.state = 'parent'; game.buttons = []; });
    game.buttons = []; game.renderGate(); game.buttons.find((x) => x.id === 'forgot').fn(); const gateMath = game.gate.mode;
    type(String(game.gate.a + game.gate.b)); key('OK'); const gateAfterMath = game.gate.mode; type('4321'); type('4321');
    const parent3 = game.state, pinNew = game.save.wbCfg.pin;
    // desligar a missao durante a pausa libera o jogo
    game.wb.status = 'break'; game.state = 'parent'; game.buttons = []; game.renderParentPanel(); game.buttons.find((x) => x.id === 'pe').fn();
    const offUnlocked = { enabled: game.save.wbCfg.enabled, status: game.wb.status }; game.save.wbCfg.enabled = true;
    // botao PAIS da tela inicial: abre o PIN e o VOLTAR retorna a tela inicial
    game.wb.status = 'idle'; game.goto('title'); game.buttons = []; game.renderTitle(); game.buttons.find((x) => x.id === 'tpais').fn();
    const titleGate = game.state; type('4321'); const titleParent = game.state;
    game.buttons = []; game.renderParentPanel(); game.buttons.find((x) => x.id === 'back').fn(); const titleBack = game.state;
    const c0 = game.save.coins; game.state = 'parent'; game.buttons = []; game.renderParentPanel(); game.buttons.find((x) => x.id === 'pcoins').fn();
    const coinsAdded = game.save.coins - c0, coinsSaved = JSON.parse(localStorage.getItem('tumba-da-mascara-save-v1')).coins - c0;
    const gate = { coinsAdded, coinsSaved, titleGate, titleParent, titleBack, gateCreate, gateConfirm, pinSaved, gatePin, wrong, parent2, gateMath, gateAfterMath, parent3, pinNew, offUnlocked };
    // segundo ciclo do dia termina em "até amanhã"
    game.wb.cycles = 1; game.wb.status = 'break'; game.wb.missionStart = Date.now() - 16 * 60000; game.wbReturn(); await wait(50); game.wbHiFive(); await wait(2800); const night = { state: game.state, status: game.wb.status };
    game.wb.status = 'idle'; game.wb.cycles = 0;
    return { warned, mission, breakState, insist, insistMax, stillBreak, reload, done, hifive, after, resumed, parent, night, gate };
  });
  console.log('missão de brincar:', JSON.stringify(wb));
  await page.evaluate(() => { game.wb.status = 'mission'; game.wb.missionIdx = 0; game.state = 'mission'; game.buttons = []; }); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, '9a-missao.png') });
  await page.evaluate(() => { game.wb.status = 'break'; game.wb.missionStart = Date.now() - 6 * 60000; game.state = 'break'; game.buttons = []; }); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, '9b-pausa.png') });
  await page.evaluate(() => { game.state = 'hifive'; game.wbHit = false; game.buttons = []; }); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, '9c-hifive.png') });
  await page.evaluate(() => { game.state = 'parent'; game.buttons = []; }); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, '9d-pais.png') });
  await page.evaluate(() => { game.state = 'goodnight'; game.buttons = []; }); await page.waitForTimeout(300);
  await page.screenshot({ path: path.join(out, '9e-boanoite.png') });
  await page.evaluate(() => { game.wb.status = 'idle'; game.wb.playSec = 0; game.wb.cycles = 0; game.wbSave(); game.goto('title'); });

  // flechas: todo atirador tem raio >= 3; flecha mata jogador parado no raio; flecha some na parede
  const flechas = await page.evaluate(async () => {
    const wait = (ms) => new Promise((r) => setTimeout(r, ms));
    const rays = LEVELS.flatMap((L) => Maze.shooterRays(L.rows));
    const curtos = rays.filter((r) => r.len < 3).length;
    const idx = LEVELS.findIndex((L) => /[dulr]/.test(L.rows.join('')) && !L.boss);
    game.save.kids = false; game.startLevel(idx); game.started = true;
    const s = game.shooters[0]; const p = game.player;
    p.cx = s.x + s.dx * 2; p.cy = s.y + s.dy * 2; p.x = p.cx + 0.5; p.y = p.cy + 0.5; p.moving = false; p.invul = 0; p.shield = 0;
    s.timer = 0.01; await wait(900);
    const morte = { state: game.state, cause: game.deathCause };
    game.startLevel(idx); game.started = true; const s2 = game.shooters[0]; game.player.cx = -5; game.player.cy = -5; game.player.x = -4.5; game.player.y = -4.5;
    s2.timer = 0.01; let dentroSolido = 0, vistas = 0;
    for (let f = 0; f < 30; f++) { for (const sh of game.shots) { vistas++; if (Maze.isSolid(game.grid.get(Math.floor(sh.x), Math.floor(sh.y)))) dentroSolido++; } await wait(40); }
    return { atiradores: rays.length, curtos, morte, vistas, dentroSolido };
  });
  console.log('flechas:', JSON.stringify(flechas));

  // modo lúdico: morrer em um espinho mostra "OPA!" e a fase reinicia igual
  const ludico = await page.evaluate(async () => {
    game.save.kids = true; game.startLevel(12);
    const p = game.player;
    // encontra um espinho e teleporta para a célula ao lado, depois entra nele
    let sp = null;
    for (let y = 0; y < LEVELS[12].rows.length && !sp; y++) { const x = LEVELS[12].rows[y].indexOf('x'); if (x >= 0) sp = [x, y]; }
    if (!sp) return { skipped: true };
    game.started = true; p.cx = sp[0]; p.cy = sp[1]; game.enterCell(sp[0], sp[1]);
    await new Promise((r) => setTimeout(r, 700));
    return { state: game.state, msg: game.deathMsg };
  });
  await page.screenshot({ path: path.join(out, '5b-opa.png') });
  const derrota = await page.evaluate(async () => {
    const before = game.state; game.input('up'); game.tap(5, 5); await new Promise((r) => setTimeout(r, 100));
    const stillDead = game.state; const btn = game.buttons.find((b) => b.id === 'd0'); btn.fn(); await new Promise((r) => setTimeout(r, 100));
    return { before, stillDead, after: game.state, botoes: ['d0', 'd1'].every((id) => !!game.buttons.find((b) => b.id === id) || game.state === 'play') };
  });
  console.log('tela de derrota:', JSON.stringify(derrota));
  console.log('modo lúdico (opa):', JSON.stringify(ludico));

  // uma fase com lava e inimigos
  await page.evaluate(() => game.startLevel(45));
  await page.waitForTimeout(3500);
  await page.screenshot({ path: path.join(out, '6-lava.png') });
  // arcade
  await page.evaluate(() => { game.save.kids = false; game.startArcade(); });
  await page.waitForTimeout(600);
  await page.evaluate(() => game.queueMove('up'));
  await page.waitForTimeout(400);
  await page.evaluate(() => game.queueMove('left'));
  await page.waitForTimeout(3600); // barreira começa a subir após 2,5 s
  await page.screenshot({ path: path.join(out, '7-arcade.png') });
  const arcade = await page.evaluate(() => ({ state: game.state, chunks: game.arcadeChunks, minY: game.grid.minY, barrier: game.fluid.type, barrierY: +game.fluid.y.toFixed(1), playerY: +game.player.y.toFixed(1), themes: game.themes.length, world: game.world.id }));
  // fica parado até a barreira encostar
  await page.waitForFunction(() => game.state === 'arcadeover', null, { timeout: 30000 });
  const over = await page.evaluate(() => ({ state: game.state, cause: game.deathCause, height: Math.floor(game.height) }));
  console.log('arcade fim:', JSON.stringify(over));
  await page.screenshot({ path: path.join(out, '7b-arcade-fim.png') });
  console.log('arcade:', JSON.stringify(arcade));
  await page.evaluate(() => game.goto('shop'));
  await page.waitForTimeout(200);
  await page.screenshot({ path: path.join(out, '8-loja.png') });
  // desktop
  await page.setViewportSize({ width: 1280, height: 720 });
  await page.evaluate(() => game.startLevel(12));
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, '9-desktop.png') });
  // PWA: manifest e service worker
  const sw = await page.evaluate(async () => { const r = await navigator.serviceWorker.getRegistration(); return !!r; });
  const manifest = await page.evaluate(async () => (await fetch('manifest.webmanifest')).ok);
  console.log('service worker registrado:', sw, '| manifest ok:', manifest);
  // Os temas usam a mesma carga. A escolha sobrevive ao recarregamento.
  await page.evaluate(() => { game.goto('shop'); });
  const tapButton = async (id) => {
    await page.waitForFunction(id => game.buttons.some(b => b.id === id), id);
    const { x, y } = await page.evaluate(id => {
      const b = game.buttons.find(b => b.id === id); return { x: b.x + b.w / 2, y: b.y + b.h / 2 };
    }, id);
    await page.mouse.click(x, y);
  };
  await tapButton('tabshields');
  await tapButton('shield-agua');
  assert.equal(await page.evaluate(() => game.shieldTheme().id), 'comum');
  const relics = await page.evaluate(() => {
    const collected = [];
    for (let w = 0; w < 8; w++) {
      const index = LEVELS.findIndex(level => level.world === w && level.boss);
      game.startLevel(index); game.skipBossIntro();
      const relic = game.boss.relic;
      const rows = game.level.rows.map(row => row.replace('E', '#'));
      const stops = Maze.solve(rows).stops;
      const direction = Maze.DIRS.find(([dx, dy]) => stops.has(Maze.key(relic.x - dx, relic.y - dy)));
      if (!direction) throw Error('Relíquia fora de alcance na fase ' + game.level.n);
      const [dx, dy] = direction, p = game.player;
      p.cx = relic.x - dx; p.cy = relic.y - dy; p.x = p.cx + 0.5; p.y = p.cy + 0.5;
      game.beginMove(direction);
      if (game.boss.relic || !game.save.relics.includes(relic.theme.id)) throw Error('Falha ao coletar a relíquia');
      game.startLevel(index);
      if (game.boss.relic) throw Error('Relíquia duplicada');
      collected.push(game.shieldTheme().id);
    }
    game.goto('shop');
    return collected;
  });
  assert.equal(new Set(relics).size, 8);
  for (const id of ['agua', 'fogo', 'choque', 'raio', 'trovao', 'gelo', 'folha', 'cristal']) {
    await tapButton('shield-' + id);
    assert.equal(await page.evaluate(() => game.shieldTheme().id), id);
  }
  await page.screenshot({ path: path.join(out, 'escudos-elementais.png') });
  await page.reload();
  await page.waitForFunction(() => window.game && navigator.serviceWorker.controller);
  assert.equal(await page.evaluate(() => game.shieldTheme().id), 'cristal');
  await page.evaluate(() => { game.save.kids = false; game.save.inv.shield = 2; game.startLevel(0); });
  await page.keyboard.press('e');
  assert.deepEqual(await page.evaluate(() => {
    game.useShield();
    game.hit('espinho');
    return [game.player.shield, game.save.inv.shield, game.state, game.player.invul > 0];
  }), [0, 1, 'play', true]);

  const mechanics = await page.evaluate(() => {
    // Percorre no motor do jogo as mesmas rotas calculadas pelo solver.
    const results = [];
    for (const n of [8, 25, 38, 62]) {
      game.startLevel(n - 1);
      const rows = game.level.rows, p = game.player;
      const key = Maze.key, start = key(p.cx, p.cy);
      const route = new Map([[start, []]]), queue = [[p.cx, p.cy]];
      let solution;
      while (queue.length && !solution) {
        const [x, y] = queue.shift();
        for (const d of Maze.DIRS) {
          const sl = Maze.slide(rows, x, y, ...d), dest = key(sl.x, sl.y);
          if (sl.dead || !sl.path.length || route.has(dest)) continue;
          const steps = [...route.get(key(x, y)), { d, dest }];
          route.set(dest, steps);
          if (sl.exit) { solution = steps; break; }
          queue.push([sl.x, sl.y]);
        }
      }
      const before = rows.join('').split('I').length - 1;
      let portals = 0;
      const sound = game.audio.portal;
      game.audio.portal = function () { portals++; sound.call(this); };
      p.invul = 100;
      for (const { d, dest } of solution) {
        game.beginMove(d);
        for (let tick = 0; p.moving && game.state === 'play' && tick < 500; tick++) game.update(1 / 60);
        if (key(p.cx, p.cy) !== dest) throw Error('Parada divergente na fase ' + n);
      }
      game.audio.portal = sound;
      const remaining = [...game.grid.rows.values()].flat().filter(c => c === 'I').length;
      results.push(game.state === 'ending' && (n === 8 ? remaining < before : portals > 0));
    }
    return results;
  });
  assert.deepEqual(mechanics, [true, true, true, true]);

  const reactions = await page.evaluate(() => {
    game.startLevel(0);
    return game.save.relics.map(id => {
      game.save.shieldTheme = id;
      const p = game.player;
      const bat = { x: p.x + 0.1, y: p.y, dx: -1, dy: 0, phase: 0 };
      const neighbor = { ...bat, x: bat.x + 1 };
      game.bats = [bat, neighbor]; game.started = true; p.shield = 1; p.invul = 0;
      game.update(0.001);
      if (p.shield || p.dead || bat.element?.theme.id !== id) throw Error('Contato: ' + id);
      const result = [id, bat.element.speed, !!neighbor.element];
      game.animalSpeed(bat, 4);
      if (bat.element) throw Error('Efeito permanente: ' + id);
      return result;
    });
  });
  assert.deepEqual(Object.fromEntries(reactions.map(([id, speed, spreads]) => [id, [speed, spreads]])), {
    agua: [2.2, false], fogo: [1.45, false], choque: [0, false], raio: [0, true],
    trovao: [1.6, true], gelo: [0, false], folha: [0.28, false], cristal: [0, true],
  });

  const fauna = await page.evaluate(() => WORLDS.map((world, i) => {
    game.startLevel(LEVELS.findIndex(level => level.world === i));
    return game.animalSpecies(game.player.cy).name;
  }));
  assert.equal(new Set(fauna).size, 9);
  await page.evaluate(() => {
    game.startLevel(0); game.colossalCharge = 0;
    game.useColossal();
    if (game.wave) throw Error('Ativou antes da carga');
    game.updateColossal(12); game.togglePause();
  });
  await page.waitForTimeout(180);
  assert.equal(await page.evaluate(() => game.colossalCharge), 12);
  await page.evaluate(() => {
    game.togglePause();
    game.startLevel(0);
    if (game.colossalCharge !== 12) throw Error('Perdeu carga na troca de fase');
    game.updateColossal(8);
    const p = game.player;
    game.bats = [{ x: p.x, y: p.y - 1, dx: 1, dy: 0, phase: 0 }];
    game.shots = [{ x: p.x, y: p.y, dx: 0, dy: 0, life: 8 }];
  });
  await tapButton('colossal');
  assert.deepEqual(await page.evaluate(() => [!!game.wave, game.colossalCharge < 1,
    game.shots.length, game.bats[0].element?.speed, game.player.invul > 0]), [true, true, 0, 0, true]);
  await page.screenshot({ path: path.join(out, 'onda-colossal.png') });
  await page.evaluate(() => { game.updateColossal(20); });
  await page.keyboard.press('q');
  assert.equal(await page.evaluate(() => !!game.wave && game.colossalCharge < 1), true);

  // O epílogo, incluindo a faixa decodificada, precisa funcionar a partir do cache.
  await page.context().setOffline(true);
  await page.reload();
  await page.waitForFunction(() => window.game);
  await page.keyboard.press('e'); // gesto que libera o AudioContext
  // Todas as saídas narrativas, incluindo as arenas e o Guardião das Flores.
  const chapters = await page.evaluate(() => {
    game.save.kids = false; game.audio.setMusic(false);
    const titles = [];
    for (let idx = 0; idx < LEVELS.length - 1; idx++) {
      game.startLevel(idx);
      game.winLevel();
      const chapter = game.storyChapter;
      if (game.state !== 'ending' || chapter !== STORY_CHAPTERS[idx]) throw Error('Capítulo ' + (idx + 1));
      const saved = localStorage.getItem('tumba-da-mascara-save-v1');
      for (const time of [1.5, 6.5, 10.1]) {
        game.endingSince = null; game.endingTime = time; game.renderEnding();
      }
      if (game.state !== 'win' || saved !== localStorage.getItem('tumba-da-mascara-save-v1')) throw Error('Pontuação ' + (idx + 1));
      titles.push(chapter.title);
    }
    game.audio.setMusic(true);
    game.startLevel(1); game.winLevel();
    return titles;
  });
  assert.equal(new Set(chapters).size, 101);
  await page.waitForFunction(() => game.audio.endingPlayback?.source?.buffer.duration === 10);
  await tapButton('ending-skip');
  assert.equal(await page.evaluate(() => game.state), 'win');
  await page.evaluate(() => {
    game.save.kids = false;
    game.startLevel(LEVELS.length - 1); game.skipBossIntro();
    game.boss.dead = true;
    game.enterCell(LEVELS.at(-1).rows[0].indexOf('E'), 0);
  });
  await page.waitForFunction(() => game.state === 'ending' && game.audio.endingPlayback?.source?.buffer.duration > 18);
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('tumba-da-mascara-save-v1')).zerou), true);
  await page.evaluate(() => { game.endingTime = 6; game.endingSince = performance.now(); });
  await page.screenshot({ path: path.join(out, 'resgate.png') });
  await page.evaluate(() => { game.endingTime = 15; game.endingSince = performance.now(); });
  await page.screenshot({ path: path.join(out, 'aurora.png') });
  await page.waitForFunction(() => game.state === 'win');
  assert.equal(await page.evaluate(() => !!game.audio.endingPlayback), false);
  await page.evaluate(() => { game.audio.setMusic(false); game.startEnding(); });
  await tapButton('ending-skip');
  assert.deepEqual(await page.evaluate(() => [game.state, !!game.audio.endingPlayback]), ['win', false]);
  await page.context().setOffline(false);
  await browser.close();
  srv.kill();
  if (errors.length) { console.log('ERROS DE CONSOLE:'); errors.forEach((e) => console.log(' -', e)); process.exit(1); }
  if (result.state !== 'ending') { console.log('FALHA: fase 1 não foi vencida'); process.exit(1); }
  if (!chefe.lockedBefore || chefe.lockedAfter || chefe.hp !== 0 || chefe.state !== 'play' || chefe.introState !== 'bossintro' || chefe.deathState !== 'bossdeath') { console.log('FALHA: chefão'); process.exit(1); }
  if (chefe.log.some((r) => r.inWall || !r.canMove)) { console.log('FALHA: jogador preso após golpe no chefe'); process.exit(1); }
  if (trap.safe !== 'play' || trap.after !== 'dead') { console.log('FALHA: espinhos retráteis'); process.exit(1); }
  if (!wb.warned || wb.mission.state !== 'mission' || wb.breakState.state !== 'break' || wb.insist !== 1 || wb.insistMax !== 4 || wb.night.state !== 'goodnight' || wb.stillBreak !== 'break' || wb.reload !== 'break' || !wb.done || wb.hifive !== 'hifive' || wb.after.medals < 1 || wb.after.playSec !== 0 || wb.resumed !== 'levels' || wb.parent !== 'parent') { console.log('FALHA: missão de brincar'); process.exit(1); }
  const g = wb.gate;
  if (g.coinsAdded !== 10000 || g.coinsSaved !== 10000 || g.titleGate !== 'gate' || g.titleParent !== 'parent' || g.titleBack !== 'title' || g.gateCreate !== 'create' || g.gateConfirm !== 'confirm' || g.pinSaved !== '2580' || g.gatePin !== 'pin' || !g.wrong || g.parent2 !== 'parent' || g.gateMath !== 'math' || g.gateAfterMath !== 'create' || g.parent3 !== 'parent' || g.pinNew !== '4321' || g.offUnlocked.enabled || g.offUnlocked.status !== 'idle') { console.log('FALHA: PIN dos pais', JSON.stringify(g)); process.exit(1); }
  if (derrota.stillDead !== 'dead' || derrota.after !== 'play') { console.log('FALHA: tela de derrota'); process.exit(1); }
  if (flechas.curtos !== 0 || flechas.morte.state !== 'dead' || flechas.morte.cause !== 'flecha' || flechas.vistas === 0 || flechas.dentroSolido !== 0) { console.log('FALHA: flechas'); process.exit(1); }
  if (itens.afterUse.inv !== 1 || itens.afterUse.shield !== 1 || itens.gain.coins !== 1 || itens.gain.score !== 30 || !itens.imune || itens.dur.coelho <= itens.dur.freeze0) { console.log('FALHA: itens'); process.exit(1); }
  if (morte.state !== 'dead' || morte.cause !== 'chefao') { console.log('FALHA: contato com chefe deveria matar'); process.exit(1); }
  console.log('e2e ok; capturas em', out);
})().catch((e) => { console.error(e); process.exit(1); });
