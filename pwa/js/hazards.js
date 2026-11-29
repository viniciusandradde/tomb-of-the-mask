/* Armadilhas dos mundos, desenhadas na mesma célula que a colisão usa. */
(function (root) {
  'use strict';
  const G = root.Game.prototype;
  const tau = Math.PI * 2;

  function oval(ctx, x, y, rx, ry, color) {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, tau); ctx.fill();
  }
  function shape(ctx, color, points) {
    ctx.fillStyle = color; ctx.beginPath(); ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.closePath(); ctx.fill();
  }
  function line(ctx, color, width, points) {
    ctx.strokeStyle = color; ctx.lineWidth = width;
    ctx.beginPath(); ctx.moveTo(...points[0]);
    for (const point of points.slice(1)) ctx.lineTo(...point);
    ctx.stroke();
  }

  // 'rest' é o intervalo seguro da versão intermitente, em segundos.
  const hazards = {
    catacumba: { name: 'PRENSA DE PEDRA', color: '#e9b98c', rest: 1.45,
      draw(ctx, t) {
        const lift = 2 + Math.cos(t * 8) * 2;
        line(ctx, '#807484', 2, [[-5,-6],[-5,5],[5,5],[5,-6]]);
        ctx.fillStyle = '#6e535d'; ctx.fillRect(-7, 4, 14, 3);
        ctx.fillStyle = '#a67b73'; ctx.fillRect(-7,-6+lift,14,5);
        ctx.fillStyle = '#eed2ab'; ctx.fillRect(-6,-6+lift,12,1.5);
        ctx.fillStyle = '#49384a'; ctx.fillRect(-4,-3.5+lift,2,1); ctx.fillRect(2,-3.5+lift,2,1);
      } },
    cripta: { name: 'SOPRO GLACIAL', color: '#99eaff', rest: 1.65,
      draw(ctx, t) {
        oval(ctx,0,5,6,2,'#4873a5');
        for (let i = 0; i < 3; i++) {
          const rise = (t * 0.9 + i / 3) % 1;
          ctx.save(); ctx.translate(Math.sin(t*3+i*2)*2.5, 4-rise*10); ctx.rotate(rise*1.4);
          for (let j = 0; j < 3; j++) {
            line(ctx, i === 1 ? '#a2dafa' : '#e9ffff', 1.1, [[-2,0],[2,0]]); ctx.rotate(Math.PI/3);
          }
          ctx.restore();
        }
      } },
    selva: { name: 'PLANTA CARNIVORA', color: '#a3de69', rest: 1.8,
      draw(ctx, t) {
        const gape = 1.2 + (1 + Math.sin(t * 6)) * 1.1;
        line(ctx,'#69be72',2,[[-1,6],[-2,2],[0,-2]]);
        shape(ctx,'#98e58e',[[-1,4],[-6,2],[-5,5],[-1,6]]);
        shape(ctx,'#e78271',[[-4,-2],[0,-5],[5,-5-gape],[6,-3-gape],[1,-1]]);
        shape(ctx,'#f9a877',[[-4,-2],[1,0],[6,-2+gape],[4,1+gape],[0,2]]);
        ctx.fillStyle='#fff3bb'; ctx.fillRect(2,-4-gape,1.5,2); ctx.fillRect(3,-1+gape,1.5,1.5);
      } },
    vulcao: { name: 'GEISER DE MAGMA', color: '#ff9e55', rest: 1.6,
      draw(ctx, t) {
        const tip = -5 + Math.sin(t*8)*1.8;
        oval(ctx,0,5,7,2,'#944049');
        shape(ctx,'#ff613d',[[-5,5],[-3,0],[-3,-3],[-1,0],[1,tip-1],[2,-1],[4,-3],[4,1],[5,5]]);
        shape(ctx,'#ffe283',[[-2,5],[-1,1],[0,2],[2,tip+3],[2,5]]);
        ctx.fillStyle='#ffbe72'; ctx.fillRect(-4, -4-(t*4%3), 1.4, 1.4);
      } },
    abismo: { name: 'REDEMOINHO', color: '#5fe6eb', rest: 1.55,
      draw(ctx, t) {
        oval(ctx,0,0,7,5.5,'#234b73');
        ctx.scale(1,0.78);
        for (let i=0;i<3;i++) {
          const points = [];
          for (let n=0;n<10;n++) {
            const a=t*3+i*tau/3+n*0.24, r=1.4+n*0.57;
            points.push([Math.cos(a)*r,Math.sin(a)*r]);
          }
          line(ctx,i===0?'#daffff':'#68cfdb',1.3,points);
        }
        oval(ctx,0,0,1.5,1.5,'#112f55');
      } },
    templo: { name: 'DISCO SOLAR', color: '#ffda71', rest: 1.7,
      draw(ctx, t) {
        ctx.rotate(t*2.3);
        for (let i=0;i<8;i++) {
          shape(ctx,'#d79849',[[-1,-4],[0,-7],[2,-6],[2,-4]]); ctx.rotate(tau/8);
        }
        oval(ctx,0,0,5,5,'#ffe28a'); oval(ctx,0,0,3.1,3.1,'#ae6748');
        shape(ctx,'#fff5b5',[[0,-2],[2,0],[0,2],[-2,0]]);
      } },
    sombras: { name: 'MAO DE SOMBRA', color: '#df9bf5', rest: 1.8,
      draw(ctx, t) {
        oval(ctx,0,5,6,2,'#613b81');
        shape(ctx,'#ac78c5',[[-3,5],[-4,0],[-2,-2],[3,-2],[4,1],[2,5]]);
        for(let i=0;i<4;i++) {
          const x=-3+i*1.7, tip=-4-Math.sin(t*4+i)*1.2-(i===1?1:0);
          line(ctx,'#e1a3e6',1.3,[[x,0],[x-0.4,tip+1],[x+0.8,tip]]);
        }
        line(ctx,'#c890d8',1.6,[[3,1],[5,-1],[6,-1]]);
      } },
    nucleo: { name: 'BOBINA ELETRICA', color: '#85eaff', rest: 1.4,
      draw(ctx, t) {
        for(const side of [-1,1]) {
          ctx.fillStyle='#9b627d';ctx.fillRect(side*5-1,0,2,5);
          ctx.fillStyle='#bcb6d7';ctx.fillRect(side*5-2,4,4,2);
          oval(ctx,side*5,-1,1.8,1.8,'#a1e2ff');
        }
        const jump=Math.sin(t*17)*2;
        const bolt=[[-5,-1],[-2,-4+jump],[-1,0],[2,-3-jump],[5,-1]];
        line(ctx,'#368ed1',2.2,bolt); line(ctx,'#dbffff',1,bolt);
      } },
    mestre: { name: 'PRISMA DO MESTRE', color: '#f3a9ff', rest: 1.5,
      draw(ctx, t) {
        const side=2.4+Math.sin(t*3)*1.2;
        shape(ctx,'#b28ae2',[[0,-7],[5,0],[0,7],[-5,0]]);
        shape(ctx,'#ffe1ff',[[0,-7],[side,0],[-3,0]]);
        shape(ctx,'#7c5cba',[[-3,0],[side,0],[0,7]]);
        ctx.rotate(t*1.8); ctx.strokeStyle='#ffd488';ctx.lineWidth=1;
        ctx.beginPath();ctx.ellipse(0,0,7.2,3.3,0,0.2,4.9);ctx.stroke();
        oval(ctx,7,0,1,1,'#fff5b5');
      } },
  };

  root.WorldHazards = hazards;
  G.drawWorldHazard = function (px, py, size, hazard, state, t) {
    const ctx = this.ctx;
    ctx.save(); ctx.translate(px+size/2,py+size/2); ctx.scale(size/16,size/16);
    if (state && !state.deadly) {
      // A base vazia indica passagem livre. Dois colchetes amarelos anunciam a ativação.
      oval(ctx,0,4.5,5.5,2,'#394052');
      line(ctx,hazard.color,1,[[-4,4.5],[4,4.5]]);
      if (state.warn) {
        line(ctx,'#ffe494',1.2,[[-6,-2],[-6,-5],[-3,-5]]);
        line(ctx,'#ffe494',1.2,[[3,-5],[6,-5],[6,-2]]);
      }
    } else hazard.draw(ctx,t);
    ctx.restore();
  };
})(window);
