import { initBackground } from './background.js';
import { navigate } from './ui.js';

try{
  initBackground();
}catch(e){
  // Ambient background is decorative — never let it block the game.
  console.warn('Background animation failed to start:', e);
}

try{
  navigate('landing');
}catch(e){
  console.error('Failed to start Code Escape:', e);
  const app = document.getElementById('app');
  if(app){
    app.innerHTML = `
      <div style="min-height:100vh;display:flex;align-items:center;justify-content:center;padding:2rem;text-align:center;font-family:sans-serif;color:#eaf2ff;">
        <div>
          <h1 style="font-size:1.4rem;margin-bottom:.6rem;">Code Escape couldn't start</h1>
          <p style="color:#aebcd9;max-width:420px;margin:0 auto 1.2rem;">
            Something went wrong loading the game. Reloading usually fixes it —
            if it keeps happening, try opening this page through a local server
            instead of a direct file:// link.
          </p>
          <button onclick="location.reload()" style="padding:.7rem 1.4rem;border-radius:8px;border:none;background:#4fd8ff;color:#00131a;font-weight:600;cursor:pointer;">Reload</button>
        </div>
      </div>`;
  }
}

