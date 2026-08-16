// background.js — subtle animated backdrop: a faint circuit grid plus
// slow-drifting particles. Kept restrained per design guidance; respects
// prefers-reduced-motion by freezing on the first frame.

export function initBackground(){
  const canvas = document.getElementById('bg-canvas');
  const ctx = canvas.getContext('2d');
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let w, h, particles = [];

  function resize(){
    w = canvas.width = window.innerWidth;
    h = canvas.height = window.innerHeight;
    const count = Math.min(70, Math.floor((w*h)/22000));
    particles = Array.from({length:count}, ()=>({
      x:Math.random()*w, y:Math.random()*h,
      vx:(Math.random()-0.5)*0.15, vy:(Math.random()-0.5)*0.15,
      r:Math.random()*1.6+0.4,
      hue: Math.random() > 0.85 ? 330 : 195,
    }));
  }
  window.addEventListener('resize', resize);
  resize();

  const gridSize = 64;

  function drawGrid(t){
    ctx.strokeStyle = 'rgba(79,216,255,0.045)';
    ctx.lineWidth = 1;
    const offset = reduceMotion ? 0 : (t/8000) % gridSize;
    for(let x=-gridSize; x<w+gridSize; x+=gridSize){
      ctx.beginPath(); ctx.moveTo(x+offset,0); ctx.lineTo(x+offset,h); ctx.stroke();
    }
    for(let y=-gridSize; y<h+gridSize; y+=gridSize){
      ctx.beginPath(); ctx.moveTo(0,y+offset); ctx.lineTo(w,y+offset); ctx.stroke();
    }
  }

  function drawParticles(){
    for(const p of particles){
      if(!reduceMotion){
        p.x += p.vx; p.y += p.vy;
        if(p.x<0) p.x=w; if(p.x>w) p.x=0;
        if(p.y<0) p.y=h; if(p.y>h) p.y=0;
      }
      ctx.beginPath();
      ctx.fillStyle = `hsla(${p.hue}, 90%, 65%, 0.55)`;
      ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
      ctx.fill();
    }
  }

  function frame(t){
    ctx.clearRect(0,0,w,h);
    drawGrid(t||0);
    drawParticles();
    if(!reduceMotion) requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
