/* Fauna da campanha. Cada animal conserva sua espécie também entre trechos do Arcade. */
(function (root) {
  'use strict';
  const G = root.Game.prototype;
  const species = {
    catacumba: { name: 'Morcego', pace: 1 },
    cripta: { name: 'Mariposa', pace: 0.93, color: '#71beed', trim: '#e9f5ff', rows: [
      'a.......a', 'ba..a..ab', 'bbaa.aabb', '.bbbebbb.', '..bab ab.', '.bb.a.bb.', '.a..a..a.',
    ] },
    selva: { name: 'Jaguatirica', pace: 1.09, color: '#eeb456', trim: '#753f42', rows: [
      '......a.a', 'aa....aaa', '.a...aaea', '.aaababaa', '..ababaa.', '..aa..aa.', '..b...b..',
    ] },
    vulcao: { name: 'Salamandra', pace: 0.96, color: '#f27953', trim: '#ffda65', rows: [
      '.....b.b.', '.b...aaea', 'a.abaabaa', '.aaaabaa.', '...a..a..', '..bb..bb.',
    ] },
    abismo: { name: 'Arraia', pace: 0.88, color: '#58c9cd', trim: '#baf3eb', rows: [
      '....a....', '...aba...', '..aaeba..', 'aabbbabaa', '..aaaaa..', '....a....', '.....bb..',
    ] },
    templo: { name: 'Escaravelho', pace: 0.84, color: '#45baa4', trim: '#ffe081', rows: [
      '..b...b..', '...aea...', '.baabaab.', '..aabaa..', 'bbaabaabb', '..aabaa..', '.b.aaa.b.',
    ] },
    sombras: { name: 'Coruja', pace: 0.95, color: '#b78cce', trim: '#ffdc86', rows: [
      '.a.....a.', '.aabbbaa.', '..ebbbe..', '.aaabaaa.', 'baabbbaab', '.aabbbaa.', '..aaaaa..', '..bb.bb..',
    ] },
    nucleo: { name: 'Escorpião', pace: 1.05, color: '#e58d9d', trim: '#ffbd67', rows: [
      '.bb......', 'ba...b..b', 'a....abba', 'aa..aaea.', '.aabaaaa.', '...ababa.', '..bb...bb',
    ] },
    mestre: { name: 'Raposa lunar', pace: 1.13, color: '#c3acec', trim: '#fff6d7', rows: [
      '.....a..a', 'b....abba', 'ba...aaea', '.aa.aabba', '..aaaabb.', '..baaaa..', '...b..b..',
    ] },
  };

  G.animalSpecies = function (row) {
    return species[this.worldAtRow(row).id] || species.catacumba;
  };

  G.drawWorldAnimal = function (cx, cy, animal, frozen) {
    const kind = animal.species || this.animalSpecies(animal.y);
    if (!kind.rows) { this.drawBat(cx, cy, animal, frozen); return; }
    const ctx = this.ctx, s = this.tile;
    const pixel = Math.max(1, s * 0.095);
    const bob = frozen || animal.element?.speed === 0 ? 0 : Math.sin(animal.phase) * pixel * 0.7;
    ctx.save();
    ctx.translate(cx, cy + bob); ctx.scale(animal.dx < 0 ? -1 : 1, 1);
    const colors = { a: animal.element?.theme.color || (frozen ? '#b8eaff' : kind.color), b: kind.trim, e: '#28152b' };
    kind.rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) {
        const color = colors[row[x]];
        if (!color) continue;
        ctx.fillStyle = color;
        ctx.fillRect((x - 4.5) * pixel, (y - kind.rows.length / 2) * pixel, pixel + 0.15, pixel + 0.15);
      }
    });
    ctx.restore();
    if (animal.element) this.drawAnimalEffect(cx, cy, animal);
  };
})(window);
