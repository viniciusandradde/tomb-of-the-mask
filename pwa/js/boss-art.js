/* Retratos de combate. As armas têm um ponto de pega comum para acompanhar o punho. */
(function (root) {
  'use strict';
  // d = sombra, m = meio-tom, l = cor base, h = luz, e = energia.
  const families = {
    skull: {
      ink: ['#30263a','#796478','#bdaba8','#f6e5cb','#ff9364'], weapon: 'axe', pitch: 103,
      body: [
        '.h.........h.',
        '.mh..lll..hm.',
        '..mllhhhllm..',
        '..lhhhhhhl...',
        '.lhhlllllhhl.',
        '.hlldhhdllhl.',
        '.lddededdeld.',
        '..dddlhdddd..',
        '..lhlldlhl...',
        '...hhdhdhh...',
        '....dldld....',
        '..llhmdmhll..',
        '.lmmdhlhdmml.',
        '..mmldldlmm..',
        '...mldhdlm...',
        '...ddllldd...',
        '..mll...llm..'
      ]
    },
    ghost: {
      ink: ['#192641','#46587f','#80add2','#d1f6ff','#91ffe8'], weapon:'lantern', pitch: 235,
      body: [
        '.......hh....',
        '.....lhhl....',
        '....lhllh....',
        '...lhhlllh...',
        '..lhhlllmlh..',
        '..hhldddmlh..',
        '.lhllddddlhl.',
        '.hlledddelhhl',
        '.hhldddddmll.',
        '..hlldedlmll.',
        '..lhlmdmmlll.',
        '..lllhllhml..',
        '.lhlllhehllm.',
        '.hlllmmlmlll.',
        'lhllmmlmlmlll',
        'lhlm..lm..mlh',
        '..l...l....ml'
      ]
    },
    totem: {
      ink: ['#26312b','#624633','#af7446','#e3b879','#94e894'], weapon:'spear', pitch: 74,
      body: [
        '.ee..e.e..ee.',
        '..le.ele.el..',
        '...mmlelmm...',
        '.lhlmmemmlhl.',
        '.llllehellll.',
        '.hmmllhllmmh.',
        '..deddldded..',
        '..mhmlelmhm..',
        '.lmmhlllhmml.',
        '.lmlldddllml.',
        '..lhdhhdhhl..',
        '...mdllldm...',
        '.mlhlmemlhlm.',
        '.mllhlhlhllm.',
        '..mmdllldmm..',
        '..lmmlmlmml..',
        '.lhl.....lhl.'
      ]
    },
    magma: {
      ink: ['#361c31','#673242','#9e4650','#ffae62','#ffeb93'], weapon:'hammer', pitch: 68,
      body: [
        '...l.....l...',
        '..lh...l.hl..',
        '..mhl.lh.hm..',
        '.lmhlmhlmhml.',
        '.mmllelllmml.',
        'lmllmeemlmllm',
        'lmmeedldeemml',
        '.mlddlllddlm.',
        '.llmhmelhmll.',
        '..mllehellm..',
        '.llmmdedmmll.',
        'lmhhllhllhhml',
        'lmmmlhehlmmml',
        '.mldmhelmdlm.',
        '..llmlemlll..',
        '..mmmldlmmm..',
        '.lmml...lmml.'
      ]
    },
    kraken: {
      ink: ['#172e4c','#315977','#508e99','#99d9cd','#ffca84'], weapon:'trident', pitch: 92,
      body: [
        '.....lll.....',
        '...llhhhll...',
        '..llhhhllll..',
        '.llhhlhllmll.',
        '.lhhlhllllml.',
        'lhllmlllllmml',
        'lhmllmlmllmml',
        '.lmddlllddml.',
        '.lheedldeehl.',
        '..mlllhlllml.',
        '..lmlldllmml.',
        '.lhllmdmllhl.',
        '.hmlhmdmhlmh.',
        '.lmhlhllhlml.',
        '..lhllmllhl..'
      ]
    },
    pharaoh: {
      ink: ['#302945','#25658b','#cc9853','#ffe6a0','#67eee5'], weapon:'crook', pitch: 141,
      body: [
        '......e......',
        '.....heh.....',
        '...llhllhl...',
        '..hhllmllhh..',
        '.llmmhlhmmll.',
        '.hhllhhhllhh.',
        '.mmlmdddlmll.',
        '.hhlehdhelhh.',
        '.mmlhlhlhlmm.',
        'lhhlhlmlhlhhl',
        'lmmlmlllmlmml',
        'lhhllmhlmllhl',
        'lmml.hhh.lmml',
        '.lhlhehehlhl.',
        '..lmllhllml..',
        '...lmlelml...',
        '...ll...ll...'
      ]
    },
    shadow: {
      ink: ['#201a37','#503467','#82577f','#d5a5dc','#f7a5ee'], weapon:'scythe', pitch: 165,
      body: [
        'h...........h',
        'lh....l....hl',
        '.lh..lhl..hl.',
        '.mlhlmmmlhlm.',
        '..mlhmmlhlm..',
        '..lllmmdlll..',
        '.lmldddddlml.',
        '.ldhedmdehdl.',
        '..mdldmdldm..',
        '...mldddlm...',
        '...lmldlml...',
        '..lmdleldml..',
        '.lmmlmemlmml.',
        '.llmldmdlmll.',
        'lmlmlmdmlmlml',
        'l.mlm...mlm.l',
        '...l.....l...'
      ]
    },
    core: {
      ink: ['#28233b','#615676','#ac7292','#ffbaca','#ff7c60'], weapon:'cannon', pitch: 115,
      body: [
        '...l..h..l...',
        '..mhl.h.lhm..',
        '.mmhlmemlhmm.',
        '.mlllhehlllm.',
        '..lmmdedmml..',
        '.lmdlhehldml.',
        'lhmdheeehdmhl',
        'lhldeeheedlhl',
        'lhmdheeehdmhl',
        '.lmdlhehldml.',
        '..lmmdedmml..',
        '.mlmlhehlmlm.',
        '.mmhlmemlhmm.',
        '..mhl.h.lhm..',
        '...l..e..l...'
      ]
    },
    master: {
      ink: ['#302a46','#655484','#ae8296','#ffe6ad','#ffc35d'], weapon:'blade', pitch: 123,
      body: [
        'h.....e.....h',
        'lh..lhehl..hl',
        '.lhhlhhhlhhl.',
        '.llmlehelmll.',
        '..hhlhlhlhh..',
        '.lhhhlllhhhl.',
        '.lhmdlhldmhl.',
        '..hdeeleedh..',
        '..llllhllll..',
        '...hlmlmlh...',
        '...lllhlll...',
        '..lmldedlml..',
        '.mhlhhehhlhm.',
        '.llmlhlhlmll.',
        '..lmllhllml..',
        '..lmmldlmml..',
        '.lllm...mlll.'
      ]
    },
    supreme: {
      ink: ['#241a3c','#543477','#a26ab0','#ffeab1','#ffaf51'], weapon:'sun', pitch: 58,
      body: [
        'e.....h.....e',
        'hl.e.heh.e.lh',
        'lhehlhehlhehl',
        '.hhllhehelhh.',
        '.mlhlehelhlm.',
        '..hlmhhhmlh..',
        '.lhhllhllhhl.',
        '.hmdehmhedmh.',
        '.hldddhdddlh.',
        '..hmlhehlmh..',
        '..mlldhdllm..',
        '.lhlmlhlmlhl.',
        'lhllhhehhllhl',
        'lmlmlehelmlml',
        '.lmlmhhhmlml.',
        '..lhllhllhl..',
        '.llml.e.lmll.'
      ]
    }
  };
  const weapons = {
    axe: ['..ll.....','.lhll..ll','lhhlmllhl','lhllhhmll','.lmmhhml.','....lh...'],
    lantern: ['....ll...','...lhhl..','..lm..ml.','..lhllhl.','..leheel.','..leheel.','...lhhl..','....ll...'],
    spear: ['....h....','...lhh...','...lhhl..','..llhhl..','...lhh...','....el...','...leel..'],
    hammer: ['.llhhhlll','lhhhhllhl','lhmmellml','lmmlellml','.llhhhlll','....ll...'],
    trident: ['l...h...l','hl..h..lh','hl.lhl.lh','ll..h..ll','.hl.h.lh.','..llhll..','....h....'],
    crook: ['...lhhll.','..lhllhhl','.lhl..lhl','.lh...lhl','..h...lll','......hl.','.....hl..','....hl...'],
    scythe: ['.....hhll','...lhhhhl','.lhhlllhl','lhl....hl','h.....hl.','.....hl..','....hl...'],
    cannon: ['..llhhl..','.lmleelml','.lheeehl.','.lmdedml.','..lmeml..','..lhhhl..','...lml...'],
    blade: ['....h....','....hl...','...lhhl..','...lhhl..','...lhhl..','...lehl..','...lhhl..','.llhehell.'],
    sun: ['....e....','..l.h.l..','.lhlehlh.','.hlhehlh.','..lhehl..','...heh...','..lhehl..','.hhlelehh']
  };
  const tiles = new Map();
  function tile(key, rows, colors) {
    if (tiles.has(key)) return tiles.get(key);
    const width = Math.max(...rows.map(row => row.length)), surface = document.createElement('canvas');
    surface.width = width + 2; surface.height = rows.length + 2;
    const ink = surface.getContext('2d'), symbols = 'dmlhe';
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) if (row[x] !== '.') {
        ink.fillStyle = '#160f23'; ink.fillRect(x, y+1, 3, 1); ink.fillRect(x+1, y, 1, 3);
      }
    });
    rows.forEach((row, y) => {
      for (let x = 0; x < row.length; x++) if (row[x] !== '.') {
        ink.fillStyle = colors[symbols.indexOf(row[x])]; ink.fillRect(x+1, y+1, 1, 1);
      }
    });
    tiles.set(key, surface);
    return surface;
  }

  root.BossFamilies = families;
  root.Game.prototype.drawBossSprite = function (ctx, cx, cy, s, look, size, pose = {}) {
    const art = families[look] || families.skull, t = pose.t || 0, rank = pose.rank || 1;
    const colors = pose.flash ? ['#7d7699','#c8b8cd','#ebe1df','#fff','#fff2ab'] : art.ink;
    const [dark, mid, light, rim, spark] = colors;
    const charge = pose.charge || 0, recoil = pose.recoil || 0, roar = pose.roar || 0;
    const body = tile(look + '-body-' + !!pose.flash, art.body, colors);
    const weapon = tile(look + '-weapon-' + !!pose.flash, weapons[art.weapon], colors);
    const unit = s * 0.132 * (size / 3);
    const block = (x, y, w, h, color) => { ctx.fillStyle = color; ctx.fillRect(x, y, w, h); };
    ctx.save(); ctx.translate(cx, cy); ctx.scale(unit, unit); ctx.imageSmoothingEnabled = false;
    if (pose.dead) {
      const life = Math.max(0, 1 - pose.dead / 1.6);
      ctx.globalAlpha *= life; ctx.scale(1 + (1-life)*0.16, life);
    }
    const breath = Math.sin(t * (pose.enraged ? 5 : 2.6));
    ctx.translate(pose.shake ? Math.sin(t*55)*0.32 : 0, breath*0.42 + (pose.stunned ? 0.9 : 0));
    if (roar > 0) {
      ctx.save(); ctx.globalAlpha *= roar; ctx.strokeStyle = spark; ctx.lineWidth = 0.4;
      for (const side of [-1,1]) for (let i=0;i<2;i++) {
        ctx.beginPath(); ctx.ellipse(0, -1, 8 + i*2 + (1-roar)*5, 5+i, 0, side < 0 ? 2.6 : -0.55, side < 0 ? 3.68 : 0.55); ctx.stroke();
      }
      ctx.restore();
    }
    for (const side of [-1,1]) {
      ctx.save(); ctx.scale(side,1);
      if (look === 'kraken' || look === 'ghost' || look === 'shadow') {
        for (let k=0;k<2;k++) for (let j=0;j<5;j++) {
          const x = 2 + k*2 + j*0.28 + Math.sin(t*3 + j*0.7 + side + k)*1.2;
          block(x, 4+j, 1.7, 1.6, j===4 ? light : mid);
        }
      }
      if (rank >= 3) {
        block(4,-4,3,4,mid); block(6,-5,2,3,light); block(7,-6,1,2,rim);
      }
      if (rank >= 4) {
        ctx.save(); ctx.rotate(Math.sin(t*2+side)*0.07);
        block(6,0,2,4,dark); block(7,2,2,5,mid); block(8,5,1,3,spark); ctx.restore();
      }
      // O braço gira no ombro. Os dedos fecham sobre o cabo.
      ctx.translate(5.5,0.9); ctx.rotate((pose.stunned ? 0.4 : 0) + Math.sin(t*3 + side)*0.085 - charge*0.55 + recoil*0.4);
      block(-0.4,-1,3.2,3,dark); block(0,-1.5,2.8,1.8,rank >= 2 ? rim : light);
      block(1.8,0.5,2,3.3,mid); block(2.2,2.4,2.5,1.8,light);
      ctx.translate(4,3.2);
      if (side === 1 || look === 'master' || look === 'supreme') {
        ctx.rotate(0.16 + charge*0.8 - recoil*1.0 + breath*0.055);
        block(-0.7,-7,1.5,10,dark); block(-0.15,-6,0.65,8,light);
        ctx.drawImage(weapon,-weapon.width/2,-weapon.height-4);
        if (charge) {
          ctx.save(); ctx.globalAlpha *= charge;
          for (let i=0;i<5;i++) {
            const a = t*6+i*1.257; block(Math.cos(a)*3.6,-8+Math.sin(a)*3.6,0.8,0.8,spark);
          }
          ctx.restore();
        }
      }
      block(-1.7,-1.1,3.2,2.8,dark); block(-1.4,-1.1,2.7,1.6,rim); block(0.3,-0.4,0.5,1.2,mid);
      ctx.restore();
    }
    ctx.drawImage(body,-body.width/2,-body.height/2);
    if (rank >= 2) { block(-1,-7,2,1.5,mid); block(-0.5,-7.5,1,1.5,spark); }
    if (rank >= 3) for (const side of [-1,1]) block(side*2.5-0.4,-7,0.8,1.5,rim);
    if (roar > 0.3) { block(-1.6,-0.3,3.2,1+roar*1.5,dark); block(-1.1,1,2.2,0.5,spark); }
    if (pose.stunned || rank === 5) {
      for (let i=0;i<3;i++) {
        const a = t*3 + i*2.094;
        block(Math.cos(a)*5,-10+Math.sin(a)*1.3,1.1,1.1,pose.stunned ? '#a9f8ff' : spark);
      }
    }
    ctx.restore();
  };
})(window);
