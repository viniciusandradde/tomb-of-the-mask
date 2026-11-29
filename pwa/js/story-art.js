/* Ilustrações e movimento dos capítulos, no mesmo palco de 320 × 165 do epílogo. */
(function (root) {
  'use strict';
  const G = root.Game.prototype;
  const props = {
    barco: ['....l....','...lla...','..llaa...','...la....','bbbbbbbbl','.aaaaaal.','..bbbbb..'],
    sino: ['...bb...','..alla..','..alla..','..aaaa..','.aaabla.','llllllll','...bb...'],
    onda: ['.....l....','....lla...','...la.a...','..la..a.l.','.la...lal.','aal..laaa.','bbaaaabbbb'],
    flor: ['..aa.aa..','.lalaala.','..aalla..','..allla..','.lalaala.','..aa.aa..','....b..b.','..b.bbb..','...bb....'],
    folha: ['......lll','....llaab','..llaabb.','.laaabb..','laaabb...','aabbb....','bb.......'],
    mapa: ['.lll.aaa.','laaalaaal','labalalal','laablbaal','labalabal','laaalaaal','.lll.aaa.'],
    luz: ['....l....','....l....','...lal...','.llaaall.','aalllllaa','.llaaall.','...lal...','....l....'],
    cristal: ['....l....','...lla...','..lalaa..','.laalaaa.','laaalaabb','.aaalabb.','..aalbb..','...alb...','....b....'],
    chave: ['.lll......','laaal.....','la.al.....','.aabaaaaal','.....b.bab','.......b..'],
    semente: ['.....ll.','...llaa.','..laaab.','.laaabb.','laaabb..','laabb...','.bbb....'],
    espelho: ['..llll..','.laaaal.','labllaal','lallaaal','.laaaal.','..llll..','...bb...','...ba...','...bb...'],
    ponte: ['l......l','bllllllb','baabbaab','b.b..b.b','b......b'],
    pegada: ['.aa..aa.','laal.aal','.aa..aa.','...aa...','..laaa..','.laaabb.','..bbbb..'],
    brasa: ['....l...','...la...','.a.la.a.','.alla.a.','alallaab','aallaaab','.aallab.','..bbbb..'],
    concha: ['...llll...','.llaaaall.','laabbbbaal','laalallbal','laballabal','labbaaabal','.laaaaaab.','..bbbbbb..'],
    fita: ['ll.....ll','lal...lal','laal.laal','.aalllaa.','...bb....','..baab...','.ba..ab..','ba....ab.'],
    porta: ['..lllll..','.laaaaal.','laabbbaal','lab...bal','lab...bal','lab...bal','lab...bal','bbb...bbb'],
    pena: ['.....lla','....llab','...laab.','..laab..','.labb...','lab.....','bb......'],
    roda: ['...aa...','.aallaa.','allaaall','ala..ala','ala..ala','allaaall','.aallaa.','...aa...'],
  };
  const colors = {
    barco: '#e6a16c', sino: '#e6a447', onda: '#46afc9', flor: '#ec7caa', folha: '#69ae61',
    mapa: '#c89264', luz: '#ffcf66', cristal: '#82c9df', chave: '#bd8447', semente: '#ceab54',
    espelho: '#84c4ce', ponte: '#cc985d', pegada: '#ca9165', brasa: '#f06c46', concha: '#e8a7a4',
    fita: '#c56092', porta: '#b69877', pena: '#b6b0dc', roda: '#c19356',
  };

  function drawProp(ctx, id, x, y, size, t, reveal) {
    const rows = props[id];
    ctx.save();
    const drift = id === 'barco' || id === 'onda' ? Math.sin(t * 1.6) * 6 : 0;
    ctx.translate(x + drift, y + Math.sin(t * 2.2) * 1.8);
    if (id === 'roda') ctx.rotate(t * 0.65);
    if (id === 'sino' || id === 'fita' || id === 'pena') ctx.rotate(Math.sin(t * 3) * 0.16);
    ctx.scale(size * reveal, size * reveal);
    rows.forEach((row, iy) => {
      for (let ix = 0; ix < row.length; ix++) {
        const ink = row[ix];
        if (ink === '.') continue;
        ctx.fillStyle = ink === 'l' ? '#fff1c1' : ink === 'b' ? '#714862' : colors[id];
        ctx.fillRect(ix - row.length / 2, iy - rows.length / 2, 1, 1);
      }
    });
    ctx.restore();
    if (id === 'sino' || id === 'onda' || id === 'concha') {
      ctx.save();
      const pulse = (t % 1.8) / 1.8;
      ctx.globalAlpha = 0.7 * (1 - pulse); ctx.strokeStyle = colors[id];
      ctx.beginPath(); ctx.ellipse(x, y, 17 + pulse * 14, 8 + pulse * 8, 0, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
  }

  G.drawStoryChapter = function (chapter, t, cut, drawPrincess) {
    const ctx = this.ctx, world = root.WORLDS[this.level.world], n = this.level.n;
    const second = t >= cut, shotTime = second ? t - cut : t;
    const prop = chapter.shots[second ? 1 : 0].prop;
    const sky = ctx.createLinearGradient(0, 0, 0, 165);
    sky.addColorStop(0, '#19162c'); sky.addColorStop(1, world.dark);
    ctx.fillStyle = sky; ctx.fillRect(0, 0, 320, 165);
    const bg = this.bgImage('bg-' + world.id);
    if (bg) {
      ctx.save(); ctx.globalAlpha = 0.65;
      const scale = Math.max(338 / bg.width, 168 / bg.height);
      ctx.drawImage(bg, (320 - bg.width * scale) / 2 - Math.sin(t * 0.22 + n) * 7,
        (165 - bg.height * scale) / 2, bg.width * scale, bg.height * scale);
      ctx.restore();
    }
    // Uma camada de primeiro plano enquadra a mudança de plano no meio da cena.
    ctx.fillStyle = '#191528'; ctx.fillRect(0, 126, 320, 39);
    for (let i = 0; i < 16; i++) {
      const x = i * 22 - 5;
      ctx.fillStyle = world.color; ctx.fillRect(x, 125, 20, 2);
      ctx.fillStyle = world.dark; ctx.fillRect(x + 3, 128, 16, 4);
    }
    ctx.save();
    if (second) { ctx.translate(-35, -26); ctx.scale(1.22, 1.22); }
    const focusX = 171 + (n % 3) * 7;
    const heroX = second ? 140 : 86 + Math.min(1, shotTime / 3.2) * 54;
    if (chapter.actor === 'princesa') {
      drawPrincess(ctx, heroX, 125);
      ctx.save(); ctx.strokeStyle = '#b3e9ff'; ctx.fillStyle = 'rgba(157,222,255,0.16)';
      ctx.beginPath(); ctx.moveTo(heroX, 77); ctx.lineTo(heroX + 22, 96); ctx.lineTo(heroX + 16, 125);
      ctx.lineTo(heroX - 16, 125); ctx.lineTo(heroX - 22, 96); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
    } else {
      this.drawBigMask(heroX, 114 - Math.abs(Math.sin(t * 4)) * (second ? 0 : 2), 20);
      if (this.boss && !second) this.drawBossSprite(ctx, 218, 104, 15, this.boss.look, 2, {
        t, rank: this.boss.rank, color: world.color, lookX: -1, stunned: false,
      });
    }
    const rise = Math.min(1, shotTime / 0.8);
    const propY = 107 - 15 * rise;
    if (['barco', 'onda', 'concha'].includes(prop)) {
      ctx.fillStyle = '#376b85'; ctx.fillRect(focusX - 24, propY + 8, 50, 5);
      ctx.fillStyle = '#b9edeb';
      for (let i = 0; i < 4; i++) ctx.fillRect(focusX - 24 + ((10 * t + i * 14) % 46), propY + 8 + i % 2 * 2, 5, 1);
    }
    if (prop === 'porta' || prop === 'ponte') {
      for (let i = 0; i < 9 * Math.min(1, shotTime / 2.8); i++) {
        ctx.fillStyle = i % 2 ? world.accent : '#dab282';
        ctx.fillRect(focusX - 28 + i * 7, 121 - (prop === 'ponte' ? Math.sin(i * 0.4) * 4 : 0), 6, 3);
      }
    }
    if (prop === 'brasa' || prop === 'luz') {
      for (let i = 0; i < 12; i++) {
        const life = (t * 0.5 + i / 12) % 1;
        ctx.fillStyle = i % 3 ? world.accent : '#fff1b7';
        ctx.fillRect(focusX + Math.sin(i * 7.1 + life * 3) * (3 + life * 11), propY - life * 30, 2, 2);
      }
    }
    if (this.level.guardian) {
      for (let i = 0; i < 5; i++) drawProp(ctx, 'flor', 103 + i * 15, 123, 0.8, t + i, 1);
    }
    if (chapter.animalShot === (second ? 1 : 0)) {
      this.drawWorldAnimal(213, 119, { species: this.animalSpecies(0), phase: t * 5, dx: -1 }, false);
    }
    if (second) {
      for (let i = 0; i < 14; i++) {
        const a = i * 2.4 + t * 0.4, r = 15 + ((shotTime * 9 + i * 4) % 25);
        ctx.fillStyle = i % 3 === 0 ? '#fff2ce' : world.accent;
        ctx.fillRect(focusX + Math.cos(a) * r, propY + Math.sin(a) * r * 0.7, 1.5, 1.5);
      }
    }
    drawProp(ctx, prop, focusX, propY, second ? 3.2 : 2.3, t, 0.72 + rise * 0.28);
    ctx.restore();
  };
})(window);
