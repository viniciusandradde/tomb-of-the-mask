/*
 * maze.js — geração e validação de fases (roda no navegador e no Node).
 *
 * Mecânica: o jogador desliza na direção escolhida até bater em algo sólido.
 * O "solver" faz uma busca em largura sobre as posições de parada e garante
 * que a saída é alcançável sem passar por espinhos, e informa quais células
 * são atravessáveis (onde podemos colocar pontos/moedas com segurança).
 */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.Maze = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const T = {
    WALL: '#', EMPTY: ' ', DOT: '.', COIN: '*', SPIKE: 'x', SPAWN: 'S', EXIT: 'E',
    BAT_H: 'b', BAT_V: 'v', SHIELD: 'm', FREEZE: 'f', MAGNET: 'g', ADDICT: 'c', BOOST: 's', TRAP: 't',
    WORLD_HAZARD: 'H', WORLD_TRAP: 'J',
    ICE: 'I', PORTAL_A: 'A', PORTAL_B: 'B',
    SHOOT_D: 'd', SHOOT_U: 'u', SHOOT_L: 'l', SHOOT_R: 'r',
  };
  const SHOOTERS = { d: [0, 1], u: [0, -1], l: [-1, 0], r: [1, 0] };
  const DIRS = [[1, 0], [-1, 0], [0, 1], [0, -1]];

  function isSolid(c) { return c === undefined || c === T.WALL || c in SHOOTERS; }
  function isDeadly(c) { return c === T.SPIKE || c === T.WORLD_HAZARD; }

  // Mantém a posição e a função de cada perigo. Alterna também os mapas com um único espinho.
  function themeHazards(rows, seed) {
    let fixed = seed, timed = seed;
    return rows.map(row => row.replace(/[xt]/g, cell => {
      if (cell === T.SPIKE) return fixed++ % 2 === 0 ? T.WORLD_HAZARD : cell;
      return timed++ % 2 === 0 ? T.WORLD_TRAP : cell;
    }));
  }

  // Gerador de números pseudo-aleatórios determinístico (mulberry32)
  function rng(seed) {
    let a = seed >>> 0;
    const f = function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
    f.int = (n) => Math.floor(f() * n);
    f.pick = (arr) => arr[Math.floor(f() * arr.length)];
    f.chance = (p) => f() < p;
    return f;
  }

  function toGrid(rows) { return rows.map((r) => r.split('')); }
  function toRows(grid) { return grid.map((r) => r.join('')); }
  function find(rows, ch) {
    for (let y = 0; y < rows.length; y++) {
      const x = rows[y].indexOf(ch);
      if (x >= 0) return [x, y];
    }
    return null;
  }
  function cellAt(rows, x, y) {
    const r = rows[y];
    if (!r) return undefined;
    return x < 0 || x >= r.length ? undefined : r[x];
  }

  // Desliza a partir de (x,y) na direção (dx,dy). Retorna onde para,
  // as células atravessadas, e se morreu/saiu.
  function portalExit(rows, tile) {
    return find(rows, tile === T.PORTAL_A ? T.PORTAL_B : T.PORTAL_A);
  }

  function slide(rows, x, y, dx, dy) {
    const path = [];
    let cx = x, cy = y, crossedPortal = false;
    for (;;) {
      const nx = cx + dx, ny = cy + dy;
      const c = cellAt(rows, nx, ny);
      if (isSolid(c)) break;
      if (isDeadly(c)) return { x: nx, y: ny, path, dead: true, exit: false };
      cx = nx; cy = ny; path.push([cx, cy]);
      if (c === T.PORTAL_A || c === T.PORTAL_B) {
        const dest = portalExit(rows, c);
        if (!dest || crossedPortal) return { x: cx, y: cy, path, dead: true, exit: false };
        crossedPortal = true;
        [cx, cy] = dest;
        path.push(dest);
      }
      if (c === T.EXIT) return { x: cx, y: cy, path, dead: false, exit: true };
    }
    return { x: cx, y: cy, path, dead: false, exit: false };
  }

  function key(x, y) { return y * 1000 + x; }

  // Busca em largura sobre células de parada.
  function solve(rows, start, forbidStop) {
    const s = start || find(rows, T.SPAWN);
    if (!s) return { solvable: false, reason: 'sem spawn' };
    const startKey = key(s[0], s[1]);
    const dist = new Map([[startKey, 0]]);
    const parent = new Map();
    const passable = new Set([startKey]);
    const touched = new Set([startKey]); // inclui células de caminhos mortais
    const edges = new Map(); // parada -> paradas seguras alcançáveis em 1 movimento
    const queue = [s];
    let exitKey = null, moves = Infinity;
    while (queue.length) {
      const [x, y] = queue.shift();
      const d = dist.get(key(x, y));
      const out = []; edges.set(key(x, y), out);
      for (const [dx, dy] of DIRS) {
        const r = slide(rows, x, y, dx, dy);
        for (const [px, py] of r.path) touched.add(key(px, py));
        if (r.dead) { touched.add(key(r.x, r.y)); continue; } // caminho mortal
        for (const [px, py] of r.path) passable.add(key(px, py));
        if (r.path.length === 0) continue;
        const k = key(r.x, r.y);
        if (forbidStop !== undefined && k === forbidStop) continue;
        out.push(k);
        if (!dist.has(k)) {
          dist.set(k, d + 1);
          parent.set(k, { from: key(x, y), path: r.path });
          if (r.exit) { if (d + 1 < moves) { moves = d + 1; exitKey = k; } }
          else queue.push([r.x, r.y]);
        }
      }
    }
    const solutionCells = new Set();
    if (exitKey !== null) {
      let k = exitKey;
      while (k !== startKey) {
        const p = parent.get(k);
        for (const [px, py] of p.path) solutionCells.add(key(px, py));
        k = p.from;
      }
    }
    // Paradas-armadilha: alcançáveis com segurança, mas das quais a saída
    // não é mais alcançável (todo movimento é parede, espinho ou volta ao bolsão).
    const traps = new Set();
    if (exitKey !== null) {
      const rev = new Map();
      for (const [a, outs] of edges) for (const b of outs) { if (!rev.has(b)) rev.set(b, []); rev.get(b).push(a); }
      const good = new Set([exitKey]); const stack = [exitKey];
      while (stack.length) { const k = stack.pop(); for (const p of rev.get(k) || []) if (!good.has(p)) { good.add(p); stack.push(p); } }
      for (const k of dist.keys()) if (!good.has(k)) traps.add(k);
    }
    return {
      solvable: exitKey !== null,
      fair: exitKey !== null && traps.size === 0,
      traps,
      startKey, exitKey,
      moves: exitKey !== null ? moves : Infinity,
      stops: dist,          // células onde o jogador pode parar -> distância em movimentos
      passable,             // células que podem ser atravessadas com segurança
      touched,              // células que o jogador pode ocupar (inclusive morrendo)
      solutionCells,        // células do caminho mais curto
    };
  }

  // Verifica se todos os coletáveis são alcançáveis e a saída também.
  function validate(rows) {
    const cells = rows.join('');
    if (cells.includes(T.PORTAL_A) || cells.includes(T.PORTAL_B)) {
      const a = find(rows, T.PORTAL_A), b = find(rows, T.PORTAL_B);
      if (!a || !b || a[0] === b[0] || a[1] === b[1] ||
          cells.indexOf(T.PORTAL_A) !== cells.lastIndexOf(T.PORTAL_A) ||
          cells.indexOf(T.PORTAL_B) !== cells.lastIndexOf(T.PORTAL_B)) {
        return { ok: false, reason: 'par de portais inválido' };
      }
    }
    const res = solve(rows);
    if (!res.solvable) return { ok: false, reason: 'saída inalcançável', ...res };
    if (!res.fair) return { ok: false, reason: 'parada sem volta (armadilha)', ...res };
    const unreachable = [];
    for (let y = 0; y < rows.length; y++) {
      for (let x = 0; x < rows[y].length; x++) {
        const c = rows[y][x];
        if ((c === T.DOT || c === T.ICE || c === T.PORTAL_A || c === T.PORTAL_B || c === T.COIN || c === T.SHIELD || c === T.FREEZE || c === T.MAGNET || c === T.ADDICT || c === T.BOOST) && !res.passable.has(key(x, y))) {
          unreachable.push([x, y, c]);
        }
      }
    }
    if (unreachable.length) return { ok: false, reason: 'coletável inalcançável', unreachable, ...res };
    const shortRays = shooterRays(rows).filter((r) => r.len < 3);
    if (shortRays.length) return { ok: false, reason: 'atirador apontando para parede', shortRays, ...res };
    // nenhum espinho "preso no nada"
    for (let y = 1; y < rows.length - 1; y++) for (let x = 1; x < rows[y].length - 1; x++) {
      if (!isDeadly(rows[y][x])) continue;
      const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => rows[y + dy] && !isSolid(rows[y + dy][x + dx]) && !isDeadly(rows[y + dy][x + dx]) && res.touched.has(key(x + dx, y + dy)));
      if (!open) return { ok: false, reason: 'espinho preso no nada', at: [x, y], ...res };
    }
    return { ok: true, ...res };
  }

  // ---------------------------------------------------------------------
  // Gerador
  // ---------------------------------------------------------------------
  const DEFAULTS = {
    w: 12, h: 16, wallDensity: 0.22, spikes: 0, coins: 3, bats: 0, vbats: 0,
    shooters: 0, shields: 0, freezes: 0, magnets: 0, minMoves: 6, maxMoves: 60,
    dotSkip: 0, exitX: null, spawnX: null, topOpen: true, traps: 0, addicts: 0, boosts: 0,
  };

  function generate(opts, random) {
    const o = Object.assign({}, DEFAULTS, opts || {});
    const R = random || rng(o.seed || 1);
    for (let attempt = 0; attempt < 400; attempt++) {
      const g = blank(o.w, o.h);
      const sx = o.spawnX != null ? o.spawnX : 1 + R.int(o.w - 2);
      const sy = o.h - 2;
      const ex = o.exitX != null ? o.exitX : 1 + R.int(o.w - 2);
      g[sy][sx] = T.SPAWN;
      g[0][ex] = T.EXIT;
      // paredes internas em blocos
      const interior = (o.w - 2) * (o.h - 2);
      let toPlace = Math.round(interior * o.wallDensity);
      let guard = 0;
      while (toPlace > 0 && guard++ < 5000) {
        const bw = R.chance(0.3) ? 2 : 1, bh = R.chance(0.3) ? 2 : 1;
        const bx = 1 + R.int(o.w - 2 - bw + 1), by = 1 + R.int(o.h - 2 - bh + 1);
        let ok = true;
        for (let y = by; y < by + bh && ok; y++) for (let x = bx; x < bx + bw; x++) {
          if (g[y][x] !== T.EMPTY) { ok = false; break; }
          if (Math.abs(x - sx) + Math.abs(y - sy) <= 1) { ok = false; break; }
          if (y === 1 && x === ex) { ok = false; break; }
        }
        if (!ok) continue;
        for (let y = by; y < by + bh; y++) for (let x = bx; x < bx + bw; x++) g[y][x] = T.WALL;
        toPlace -= bw * bh;
      }
      let rows = toRows(g);
      let res = solve(rows);
      if (!res.solvable || !res.fair || res.moves < o.minMoves || res.moves > o.maxMoves) continue;

      // espinhos: só em células atravessáveis fora do caminho mais curto, encostados em parede
      let placed = 0, tries = 0;
      while (placed < o.spikes && tries++ < 200) {
        const cands = [];
        for (let y = 1; y < o.h - 1; y++) for (let x = 1; x < o.w - 1; x++) {
          if (g[y][x] !== T.EMPTY) continue;
          const k = key(x, y);
          if (!res.passable.has(k) || res.solutionCells.has(k)) continue;
          if (Math.abs(x - sx) + Math.abs(y - sy) <= 2) continue;
          if (hasSolidNeighbor(g, x, y)) cands.push([x, y]);
        }
        if (!cands.length) break;
        const [x, y] = R.pick(cands);
        g[y][x] = T.SPIKE;
        const r2 = solve(toRows(g));
        if (!r2.solvable || !r2.fair || r2.moves > o.maxMoves) { g[y][x] = T.EMPTY; continue; }
        res = r2; placed++;
      }

      // células que o jogador nunca ocupa viram parede AGORA (antes dos
      // atiradores): o raio da flecha passa a ser medido na geometria final e
      // nenhum objeto fica "preso no nada"
      fillUnreachable(g, res);
      // atiradores: substituem paredes que olham para um corredor
      const mandatory = mandatoryStops(toRows(g));
      const spawnKey = key(sx, sy);
      placed = 0; tries = 0;
      while (placed < o.shooters && tries++ < 200) {
        const cands = [];
        for (let y = 1; y < o.h - 1; y++) for (let x = 1; x < o.w - 1; x++) {
          if (g[y][x] !== T.WALL) continue;
          for (const [ch, [dx, dy]] of Object.entries(SHOOTERS)) {
            const ray = shooterRay(g, x, y, dx, dy);
            if (ray.length < 4) continue;
            // justiça: não mirar o spawn nem uma parada obrigatória
            if (ray.includes(spawnKey) || ray.some((k) => mandatory.has(k))) continue;
            cands.push([x, y, ch]);
          }
        }
        if (!cands.length) break;
        const [x, y, ch] = R.pick(cands);
        if (Math.abs(x - sx) + Math.abs(y - sy) <= 3) { continue; }
        g[y][x] = ch; placed++;
      }

      rows = toRows(g);
      res = solve(rows);
      if (!res.solvable || !res.fair) continue;

      // espinhos retráteis: saem de um bloco vizinho em ciclos. Só em células de
      // PASSAGEM (nunca onde o jogador pode parar), encostadas em parede e fora
      // do caminho mais curto; são atravessáveis quando recolhidos, então não
      // alteram o grafo de paradas nem a justiça.
      placeTraps(g, o.traps, res, R, sx, sy);

      // pontos em todas as células atravessáveis
      const passableCells = [];
      for (let y = 1; y < o.h - 1; y++) for (let x = 1; x < o.w - 1; x++) {
        if (g[y][x] === T.EMPTY && res.passable.has(key(x, y))) {
          passableCells.push([x, y]);
          if (!R.chance(o.dotSkip)) g[y][x] = T.DOT;
        }
      }
      if (passableCells.length < 8) continue;

      // moedas: longe do caminho mais curto, espalhadas
      const coinCands = passableCells.filter(([x, y]) => !res.solutionCells.has(key(x, y)));
      shuffle(coinCands, R);
      const coins = [];
      for (const c of coinCands) {
        if (coins.length >= o.coins) break;
        if (coins.every(([cx, cy]) => Math.abs(cx - c[0]) + Math.abs(cy - c[1]) >= 4)) coins.push(c);
      }
      for (const c of coinCands) { if (coins.length >= o.coins) break; if (!coins.includes(c)) coins.push(c); }
      for (const [x, y] of coins) g[y][x] = T.COIN;

      // power-ups
      const puCands = passableCells.filter(([x, y]) => g[y][x] === T.DOT);
      shuffle(puCands, R);
      for (let i = 0; i < o.shields && puCands.length; i++) { const [x, y] = puCands.pop(); g[y][x] = T.SHIELD; }
      for (let i = 0; i < o.freezes && puCands.length; i++) { const [x, y] = puCands.pop(); g[y][x] = T.FREEZE; }
      for (let i = 0; i < o.magnets && puCands.length; i++) { const [x, y] = puCands.pop(); g[y][x] = T.MAGNET; }
      for (let i = 0; i < o.addicts && puCands.length; i++) { const [x, y] = puCands.pop(); g[y][x] = T.ADDICT; }
      for (let i = 0; i < o.boosts && puCands.length; i++) { const [x, y] = puCands.pop(); g[y][x] = T.BOOST; }

      // morcegos horizontais: corredores livres com 4+ células
      // preencher ANTES dos morcegos: a faixa deve ser medida na geometria final
      fillUnreachable(g, res);
      placeBats(g, o.bats, 1, 0, T.BAT_H, R, sx, sy, mandatory);
      placeBats(g, o.vbats, 0, 1, T.BAT_V, R, sx, sy, mandatory);

      rows = toRows(g);
      const v = validate(rows);
      if (!v.ok) continue;
      return { rows, moves: v.moves, attempts: attempt + 1 };
    }
    return null;
  }

  // Paradas obrigatórias: paradas seguras por onde TODO caminho até a saída
  // passa (pontos de articulação do grafo de paradas). O jogador é forçado a
  // parar nelas, portanto não podem estar na faixa de um morcego nem na linha
  // de tiro de um atirador.
  function mandatoryStops(rows, start) {
    const base = solve(rows, start);
    const out = new Set();
    if (!base.solvable) return out;
    for (const k of base.stops.keys()) {
      if (k === base.startKey || k === base.exitKey) continue;
      if (!solve(rows, start, k).solvable) out.add(k);
    }
    return out;
  }
  // Células de uma faixa de morcego (até parede/atirador/espinho dos dois lados).
  function batLane(g, x, y, dx, dy) {
    const cells = [key(x, y)];
    for (const sgn of [1, -1]) {
      let cx = x + sgn * dx, cy = y + sgn * dy;
      while (g[cy] && g[cy][cx] !== undefined && !isSolid(g[cy][cx]) && g[cy][cx] !== T.SPIKE) { cells.push(key(cx, cy)); cx += sgn * dx; cy += sgn * dy; }
    }
    return cells;
  }
  // Células na linha de tiro de um atirador em (x,y) apontando (dx,dy).
  function shooterRay(g, x, y, dx, dy) {
    const cells = [];
    let cx = x + dx, cy = y + dy;
    while (g[cy] && g[cy][cx] !== undefined && !isSolid(g[cy][cx])) { cells.push(key(cx, cy)); cx += dx; cy += dy; }
    return cells;
  }

  function placeBats(g, n, dx, dy, ch, R, sx, sy, forbidden) {
    let placed = 0, tries = 0;
    const h = g.length, w = g[0].length;
    while (placed < n && tries++ < 300) {
      const x = 1 + R.int(w - 2), y = 1 + R.int(h - 2);
      const c = g[y][x];
      if (c !== T.DOT) continue; // só células atravessáveis com segurança (EMPTY = só alcançável morrendo)
      if (Math.abs(x - sx) + Math.abs(y - sy) <= 3) continue;
      const lane = batLane(g, x, y, dx, dy);
      if (lane.length < 4) continue;
      // justiça: a faixa não pode cobrir o spawn nem uma parada obrigatória
      if (lane.includes(key(sx, sy))) continue;
      if (forbidden && lane.some((k) => forbidden.has(k))) continue;
      // evita dois morcegos na mesma faixa e faixas que passam pelo spawn
      let clash = false;
      for (let cx = x - dx * 40, cy = y - dy * 40, i = 0; i <= 80; i++, cx += dx, cy += dy) {
        if (g[cy] && (g[cy][cx] === T.BAT_H || g[cy][cx] === T.BAT_V)) clash = true;
        if (cx === sx && cy === sy) clash = true;
      }
      if (clash) continue;
      g[y][x] = ch; placed++;
    }
  }

  // Células vazias que o jogador nunca pode ocupar viram parede (não altera
  // nenhum deslize possível, só deixa o labirinto mais compacto).
  function fillUnreachable(g, res) {
    for (let y = 1; y < g.length - 1; y++) for (let x = 1; x < g[0].length - 1; x++) {
      if (g[y][x] === T.EMPTY && !res.touched.has(key(x, y))) g[y][x] = T.WALL;
    }
    // espinho sem nenhuma célula de aproximação (todas as vizinhas sólidas ou
    // nunca ocupadas) é um objeto "preso no nada": vira parede
    for (let y = 1; y < g.length - 1; y++) for (let x = 1; x < g[0].length - 1; x++) {
      if (g[y][x] !== T.SPIKE) continue;
      const open = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([dx, dy]) => g[y + dy] && !isSolid(g[y + dy][x + dx]) && g[y + dy][x + dx] !== T.SPIKE && res.touched.has(key(x + dx, y + dy)));
      if (!open) g[y][x] = T.WALL;
    }
  }
  // Viabilidade no TEMPO com lava/água subindo: Dijkstra sobre paradas, com
  // tempo de reação por movimento, exigindo que o jogador fique sempre acima
  // da lava com folga (margin, em linhas). Lava começa em h+1 e sobe após delay.
  function lavaFeasible(rows, fluid, opts) {
    const o = Object.assign({ speed: 18, react: 0.5, margin: 2.5 }, opts || {});
    const s = find(rows, T.SPAWN); if (!s) return { ok: false };
    const h = rows.length;
    const lavaY = (t) => h + 1 - fluid.speed * Math.max(0, t - fluid.delay);
    const best = new Map([[key(s[0], s[1]), 0]]);
    const pq = [[0, s[0], s[1]]];
    while (pq.length) {
      pq.sort((a, b) => a[0] - b[0]);
      const [t, x, y] = pq.shift();
      if (t > best.get(key(x, y))) continue;
      for (const [dx, dy] of DIRS) {
        const r = slide(rows, x, y, dx, dy);
        if (r.dead || !r.path.length) continue;
        const nt = t + r.path.length / o.speed + o.react;
        const lowest = Math.max(y, r.y); // linha mais baixa visitada neste movimento
        const ly = lavaY(nt);
        // enquanto a lava ainda está abaixo do chão (linha h-1) nada ameaça;
        // depois disso o jogador precisa de 'margin' linhas de folga
        if (ly < h - 0.5 && ly - (lowest + 1) < o.margin) continue;
        if (r.exit) return { ok: true, time: nt, lavaAt: lavaY(nt) };
        const k = key(r.x, r.y);
        if (!best.has(k) || nt < best.get(k)) { best.set(k, nt); pq.push([nt, r.x, r.y]); }
      }
    }
    return { ok: false };
  }

  // Comprimento do raio de cada atirador (células até o primeiro sólido)
  // Fase do guardião: a porta fica trancada até juntar todas as flores (moedas '*').
  // Com a porta trancada (saída vira parede), de QUALQUER parada alcançável todas as flores restantes
  // precisam ser alcançáveis; depois de abertas, validate() já garante a saída de qualquer parada.
  function guardianFair(rows) {
    const locked = rows.map((r) => r.replace(T.EXIT, T.WALL));
    const s = find(locked, T.SPAWN); if (!s) return { ok: false, reason: 'sem spawn' };
    const coins = []; locked.forEach((r, y) => { for (let x = 0; x < r.length; x++) if (r[x] === T.COIN) coins.push(key(x, y)); });
    const reach = (sx, sy) => {
      const seen = new Set([key(sx, sy)]), touched = new Set([key(sx, sy)]), q = [[sx, sy]];
      while (q.length) {
        const [x, y] = q.shift();
        for (const [dx, dy] of DIRS) {
          const r = slide(locked, x, y, dx, dy);
          if (r.dead || (r.x === x && r.y === y)) continue;
          for (const [px, py] of r.path) touched.add(key(px, py));
          const k = key(r.x, r.y); if (!seen.has(k)) { seen.add(k); q.push([r.x, r.y]); }
        }
      }
      return { seen, touched };
    };
    const all = reach(s[0], s[1]);
    for (const c of coins) if (!all.touched.has(c)) return { ok: false, reason: 'flor inalcançável' };
    for (const k of all.seen) {
      const x = k % 1000, y = Math.floor(k / 1000), r = reach(x, y);
      for (const c of coins) if (!r.touched.has(c)) return { ok: false, reason: 'flor sem volta a partir de ' + x + ',' + y };
    }
    return { ok: true, stops: all.seen.size, flowers: coins.length };
  }

  function shooterRays(rows) {
    const out = [];
    for (let y = 0; y < rows.length; y++) for (let x = 0; x < rows[y].length; x++) {
      const c = rows[y][x]; if (!(c in SHOOTERS)) continue;
      const [dx, dy] = SHOOTERS[c]; let len = 0, cx = x + dx, cy = y + dy;
      while (rows[cy] && rows[cy][cx] !== undefined && !isSolid(rows[cy][cx])) { len++; cx += dx; cy += dy; }
      out.push({ x, y, c, len });
    }
    return out;
  }

  function placeTraps(g, n, res, R, sx, sy, protectedCells) {
    const cands = [];
    for (let y = 1; y < g.length - 1; y++) for (let x = 1; x < g[0].length - 1; x++) {
      const k = key(x, y);
      if (g[y][x] !== T.EMPTY || !res.passable.has(k) || res.stops.has(k) || res.solutionCells.has(k)) continue;
      if (protectedCells && protectedCells.has(k)) continue;
      if (Math.abs(x - sx) + Math.abs(y - sy) <= 2) continue;
      if (hasSolidNeighbor(g, x, y)) cands.push([x, y]);
    }
    shuffle(cands, R);
    let placed = 0;
    for (const [x, y] of cands) {
      if (placed >= n) break;
      // no máximo uma armadilha por vizinhança imediata
      let near = false;
      for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) if (g[y + dy] && g[y + dy][x + dx] === T.TRAP) near = true;
      if (near) continue;
      g[y][x] = T.TRAP; placed++;
    }
    return placed;
  }

  function hasSolidNeighbor(g, x, y) {
    return isSolid(g[y][x - 1]) || isSolid(g[y][x + 1]) || isSolid(g[y - 1] && g[y - 1][x]) || isSolid(g[y + 1] && g[y + 1][x]);
  }
  function blank(w, h) {
    const g = [];
    for (let y = 0; y < h; y++) {
      const r = [];
      for (let x = 0; x < w; x++) r.push(x === 0 || x === w - 1 || y === 0 || y === h - 1 ? T.WALL : T.EMPTY);
      g.push(r);
    }
    return g;
  }
  function shuffle(a, R) { for (let i = a.length - 1; i > 0; i--) { const j = R.int(i + 1); [a[i], a[j]] = [a[j], a[i]]; } }

  // Bloco para o modo Arcade (torre infinita). O bloco não tem a linha de
  // baixo: o teto do bloco anterior é o chão. O jogador entra pela
  // abertura em entryX vindo de baixo, deslizando para cima.
  function generateChunk(opts, R) {
    const o = Object.assign({ w: 12, h: 14, wallDensity: 0.22, spikes: 2, coins: 1, bats: 1, vbats: 0, shooters: 0, minMoves: 3, maxMoves: 40, traps: 0 }, opts);
    for (let attempt = 0; attempt < 300; attempt++) {
      // Gera um nível normal com spawn na coluna de entrada; depois remove a
      // última linha (chão) e verifica a partir do ponto onde a subida para.
      const r = generate(Object.assign({}, o, { spawnX: o.entryX, h: o.h + 1, spikes: 0, bats: 0, vbats: 0, shooters: 0, coins: 0, shields: 0, freezes: 0, magnets: 0 }), R);
      if (!r) continue;
      const g = toGrid(r.rows);
      // o generate interno já pôs pontos em tudo; voltamos a EMPTY para que a
      // colocação de espinhos/moedas/escudos abaixo tenha candidatos
      for (const row of g) for (let x = 0; x < row.length; x++) if (row[x] === T.DOT) row[x] = T.EMPTY;
      g.pop(); // remove chão
      const sy = g.length - 1; // antiga linha do spawn
      g[sy][o.entryX] = T.EMPTY;
      // No jogo, o chão deste bloco é o teto do bloco anterior, com a ABERTURA em
      // entryX ainda aberta: descer por ela leva o jogador de volta ao bloco de
      // baixo (onde pode haver espinhos). Modelamos a abertura como perigo:
      // assim o solver nunca conta com essa descida nem com a volta, e nenhuma
      // parada do bloco pode depender dela (conservador).
      const floor = T.WALL.repeat(o.w).split(''); floor[o.entryX] = T.SPIKE;
      const withFloor = (grid) => toRows(grid).concat([floor.join(''), T.WALL.repeat(o.w)]);
      // coluna de entrada precisa estar livre para a entrada deslizante
      let rows = withFloor(g);
      const up = slide(rows, o.entryX, sy + 1, 0, -1);
      if (up.path.length === 0) continue;
      const start = [up.x, up.y];
      const protectedCells = new Set(up.path.map(([x, y]) => key(x, y)));
      let res = solve(rows, start);
      if (!res.solvable || !res.fair || res.moves < o.minMoves) continue;
      // espinhos
      let placed = 0, tries = 0;
      while (placed < o.spikes && tries++ < 150) {
        const cands = [];
        for (let y = 1; y < g.length; y++) for (let x = 1; x < o.w - 1; x++) {
          const k = key(x, y);
          if (g[y][x] !== T.EMPTY || !res.passable.has(k) || res.solutionCells.has(k) || protectedCells.has(k)) continue;
          if (hasSolidNeighbor(g, x, y)) cands.push([x, y]);
        }
        if (!cands.length) break;
        const [x, y] = R.pick(cands);
        g[y][x] = T.SPIKE;
        const r2 = solve(withFloor(g), start);
        if (!r2.solvable || !r2.fair) { g[y][x] = T.EMPTY; continue; }
        res = r2; placed++;
      }
      rows = withFloor(g); res = solve(rows, start);
      if (o.traps) placeTraps(g, o.traps, res, R, start[0], start[1], protectedCells);
      const passableCells = [];
      for (let y = 1; y < g.length; y++) for (let x = 1; x < o.w - 1; x++) {
        if (g[y][x] === T.EMPTY && res.passable.has(key(x, y))) { passableCells.push([x, y]); g[y][x] = T.DOT; }
      }
      const coinCands = passableCells.filter(([x, y]) => !res.solutionCells.has(key(x, y)));
      shuffle(coinCands, R);
      for (let i = 0; i < o.coins && coinCands.length; i++) { const [x, y] = coinCands.pop(); g[y][x] = T.COIN; }
      if (o.shields && coinCands.length && R.chance(o.shields)) { const [x, y] = coinCands.pop(); g[y][x] = T.SHIELD; }
      if (o.pickups && coinCands.length && R.chance(o.pickups)) { const [x, y] = coinCands.pop(); g[y][x] = R.pick([T.MAGNET, T.FREEZE, T.ADDICT, T.BOOST]); }
      // justiça: faixa de morcego não cobre a coluna de entrada nem paradas obrigatórias
      const forbidden = new Set([...protectedCells, ...mandatoryStops(rows, start)]);
      for (const k of protectedCells) res.touched.add(k);
      fillUnreachable(g, res); // antes dos morcegos (faixa medida na geometria final)
      placeBats(g, o.bats, 1, 0, T.BAT_H, R, start[0], start[1], forbidden);
      placeBats(g, o.vbats, 0, 1, T.BAT_V, R, start[0], start[1], forbidden);
      rows = toRows(g);
      const exit = find(rows, T.EXIT);
      return { rows, exitX: exit[0], start };
    }
    return null;
  }

  // Arena de chefão: labirinto aberto com um corredor largo no topo (linhas 1-3)
  // onde o chefe patrulha. A saída fica no teto, trancada até o chefe cair.
  function generateArena(opts, R) {
    const o = Object.assign({ w: 12, h: 22, wallDensity: 0.13, spikes: 2, coins: 3, bats: 0, vbats: 0, shooters: 0, minMoves: 6, maxMoves: 60 }, opts);
    for (let attempt = 0; attempt < 200; attempt++) {
      const r = generate(o, R);
      if (!r) continue;
      const g = toGrid(r.rows);
      // abre o corredor do chefe (3 linhas) e garante acesso a ele
      for (let y = 1; y <= 3; y++) for (let x = 1; x < o.w - 1; x++) if (g[y][x] !== T.EXIT) g[y][x] = T.EMPTY;
      // nas duas pontas do corredor há sempre um buraco para voltar ao labirinto,
      // e a descida por ele nunca passa por espinho
      for (const x of [1, o.w - 2]) {
        if (g[4][x] === T.WALL) g[4][x] = T.EMPTY;
        for (let y = 4; y < g.length - 1 && !isSolid(g[y][x]); y++) if (g[y][x] === T.SPIKE) g[y][x] = T.EMPTY;
      }
      // só recebem ponto as células do corredor que o jogador realmente atravessa
      const res = solve(toRows(g));
      if (!res.solvable || !res.fair) continue;
      // Durante a luta a porta está TRANCADA: de toda parada tem que dar para
      // chegar ao corredor (bater no chefe) e voltar ao labirinto (buscar o núcleo).
      if (!arenaConnected(toRows(g))) continue;
      for (let y = 1; y <= 3; y++) for (let x = 1; x < o.w - 1; x++) if (g[y][x] === T.EMPTY && res.passable.has(key(x, y))) g[y][x] = T.DOT;
      const rows = toRows(g);
      const v = validate(rows);
      if (!v.ok) continue;
      return { rows, moves: v.moves };
    }
    return null;
  }

  // Verifica a arena com a porta trancada (E vira parede): a partir de cada
  // parada alcançável, o conjunto alcançável precisa conter uma parada no
  // corredor (linhas 1-3) e uma no labirinto (linha >= 5).
  function arenaConnected(rows) {
    const locked = rows.map((r, y) => (y === 0 ? r.replace(T.EXIT, T.WALL) : r));
    const base = solve(locked);
    if (!base.stops || base.stops.size === 0) return false;
    const mazeStops = [], corridorStops = [];
    for (const k of base.stops.keys()) { const y = Math.floor(k / 1000); (y >= 4 ? mazeStops : corridorStops).push(k); }
    if (!mazeStops.length || !corridorStops.length) return false;
    // 1) de toda parada: dá para chegar ao corredor e voltar ao labirinto
    for (const k of base.stops.keys()) {
      const r = solve(locked, [k % 1000, Math.floor(k / 1000)]);
      let corridor = false, maze = false;
      for (const k2 of r.stops.keys()) { const y2 = Math.floor(k2 / 1000); if (y2 >= 1 && y2 <= 3) corridor = true; if (y2 >= 5) maze = true; }
      if (!corridor || !maze) return false;
    }
    // 2) SEM passar pelo corredor (linhas 1-3 tratadas como mortais), todas as
    //    paradas do labirinto se alcançam mutuamente: nenhum bolsão cuja única
    //    saída seja a faixa do chefe
    const noCorr = locked.map((r, y) => (y >= 1 && y <= 3 ? r.replace(/[^#]/g, (ch, i) => (i === 0 || i === r.length - 1 ? ch : T.SPIKE)) : r));
    const need = new Set(mazeStops);
    for (const k of mazeStops) {
      const r = solve(noCorr, [k % 1000, Math.floor(k / 1000)]);
      for (const m of need) if (!r.stops.has(m)) return false;
    }
    return true;
  }

  return { T, SHOOTERS, DIRS, isSolid, isDeadly, themeHazards, rng, portalExit, slide, solve, validate, mandatoryStops, generate, generateChunk, generateArena, arenaConnected, shooterRays, lavaFeasible, guardianFair, find, key, toGrid, toRows };
});
