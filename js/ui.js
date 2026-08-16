import { state, save, addXP, addCoins, loseLife, registerCorrect, registerWrong,
         completeLevel, unlockAchievement, playerLevel, xpForLevel, refillLives,
         AVATARS, ACHIEVEMENTS, bumpStreakDay } from './state.js';
import { LEVELS, TIERS, tierLevels, storyFor, generateChallenge, generateBossQuestions } from './levels.js';
import { sfx } from './audio.js';
import { toast } from './toast.js';
import { escapeHtml, highlightCode, $, $all } from './domutil.js';

const app = document.getElementById('app');

/* Ephemeral (non-persisted) per-session/per-challenge state */
let ctxState = {};

/* ===================== NAVIGATION HISTORY ===================== */
// A simple back-stack so every non-landing screen can offer a real
// "← Back" control instead of forcing the player through the HUD logo.
const NAV_HISTORY_LIMIT = 30;
let navHistory = [];
let current = null; // nothing to go back to until the first navigate() call

const RENDERERS = {
  landing: () => renderLanding(),
  map: () => renderMap(),
  level: (params) => renderLevel(params.levelId),
  profile: () => renderProfile(),
  achievements: () => renderAchievements(),
  leaderboard: () => renderLeaderboard(),
};

/**
 * Navigate to a screen.
 * @param {string} screen
 * @param {object} params
 * @param {{push?: boolean}} opts - pass push:false for programmatic
 *   transitions (e.g. after a level completes) where the screen the
 *   player just left shouldn't become a "back" target.
 */
export function navigate(screen, params={}, opts={}){
  const push = opts.push !== false;
  if(!RENDERERS[screen]) screen = 'landing';
  if(push && current){
    navHistory.push(current);
    if(navHistory.length > NAV_HISTORY_LIMIT) navHistory.shift();
  }
  current = { screen, params };
  // Collapse an adjacent duplicate (e.g. finishing a level returns to a
  // map that's already on top of the stack) so Back never stalls on a
  // screen the player is already looking at.
  if(navHistory.length && navHistory[navHistory.length-1].screen === current.screen &&
     navHistory[navHistory.length-1].params?.levelId === current.params?.levelId){
    navHistory.pop();
  }
  renderCurrent();
}

/** Pop the history stack and render the previous screen, if any. */
export function goBack(){
  const prev = navHistory.pop();
  if(!prev){ navigate('landing', {}, { push:false }); return; }
  current = prev;
  renderCurrent();
}

export function clearHistory(){ navHistory = []; }

function renderCurrent(){
  ctxState = {};
  try{
    window.scrollTo({ top:0, behavior:'instant' in window ? 'instant' : 'auto' });
  }catch(e){ window.scrollTo(0,0); }
  try{
    RENDERERS[current.screen](current.params);
  }catch(err){
    console.error('Render failed for screen', current.screen, err);
    renderCrash(err);
  }
}

/** A minimal, in-theme fallback if a screen fails to render, so the
 * player always sees something actionable instead of a blank page. */
function renderCrash(err){
  app.innerHTML = `
  <div class="landing">
    <div class="panel glass" style="max-width:480px;">
      <h3 style="color:var(--magenta);margin-bottom:.6rem;">⚠ Something glitched</h3>
      <p style="color:var(--text-2);font-size:.88rem;margin-bottom:1.2rem;">
        That screen hit an unexpected error. Your progress is saved — you can
        safely return to the mission map.
      </p>
      <div class="action-row" style="justify-content:center;">
        <button class="btn btn-primary" id="crash-map">BACK TO MAP</button>
        <button class="btn btn-ghost" id="crash-reload">RELOAD GAME</button>
      </div>
    </div>
  </div>`;
  $('#crash-map')?.addEventListener('click', ()=>{ navHistory = []; navigate('map', {}, { push:false }); });
  $('#crash-reload')?.addEventListener('click', ()=> window.location.reload());
}

/* ===================== SHARED HUD ===================== */
function hudHtml(){
  const pl = playerLevel();
  const pct = Math.round((pl.into/pl.need)*100);
  const canGoBack = navHistory.length > 0;
  return `
  <div class="hud">
    <div class="hud-left">
      <button class="btn btn-ghost btn-sm hud-back" data-action="back" aria-label="Go back" ${canGoBack?'':'disabled'}>← Back</button>
      <button class="brand" data-nav="map">CODE ESCAPE</button>
    </div>
    <div class="hud-stats">
      <span class="stat-chip">${state.avatar} <span class="lbl">Lv ${pl.level}</span></span>
      <span class="stat-chip xp">XP <b>${state.xp}</b><span class="xp-track"><i style="width:${pct}%"></i></span></span>
      <span class="stat-chip coins">🪙 ${state.coins}</span>
      <span class="stat-chip lives">${'❤️'.repeat(state.lives)}${'🖤'.repeat(state.maxLives-state.lives)}</span>
      <span class="stat-chip streak">🔥 ${state.dailyStreak||0}d</span>
    </div>
    <div class="hud-right" style="display:flex;gap:.4rem;">
      <button class="btn btn-ghost btn-sm" data-nav="profile">Profile</button>
      <button class="btn btn-ghost btn-sm" data-nav="achievements">Achv</button>
      <button class="btn btn-ghost btn-sm" data-nav="leaderboard">Ranks</button>
    </div>
  </div>`;
}

/* ===================== LANDING ===================== */
function renderLanding(){
  const hasProgress = state.completedLevels.length > 0;
  const bootLines = [
    'SYSTEM LOCKDOWN INITIATED',
    'Welcome, Developer.',
    'The laboratory will remain locked until you prove you understand the system.',
  ];
  app.innerHTML = `
  <div class="landing scanlines">
    <div class="lockdown-tag">⚠ SYSTEM LOCKDOWN INITIATED</div>
    <div class="boot-terminal glass">
      ${bootLines.map((l,i)=>`<div class="line" style="animation-delay:${i*0.55+0.2}s">&gt; ${escapeHtml(l)}</div>`).join('')}
      <span class="cursor"></span>
    </div>
    <h1 class="logo">CODE ESCAPE</h1>
    <p class="tagline">Think. Code. Escape.</p>
    <p class="sub">A coding adventure where every correct answer brings you one step closer to freedom. Learn programming by solving problems, breaking systems, defeating bugs, and escaping the lab.</p>
    <div class="btn-row">
      <button class="btn btn-primary" data-action="play">▶ START ESCAPE</button>
      ${hasProgress ? `<button class="btn btn-ghost" data-nav="map">CONTINUE</button>` : ''}
      <button class="btn btn-ghost" data-action="howto">HOW TO PLAY</button>
    </div>
    <div class="menu-links">
      <button class="menu-link" data-nav="leaderboard">Leaderboard</button>
      <button class="menu-link" data-nav="achievements">Achievements</button>
      <button class="menu-link" data-action="settings">Settings</button>
    </div>
    <footer>
      <div>© 2026 Nandita Ghosh. All Rights Reserved.</div>
      <div class="links">
        <a href="https://github.com/nanditaghosh01" target="_blank" rel="noopener">GitHub</a>
        <a href="https://www.linkedin.com/in/nandita-ghosh-828a96327/" target="_blank" rel="noopener">LinkedIn</a>
      </div>
    </footer>
  </div>`;
}

/* ===================== MISSION MAP ===================== */

const PAGE_SIZE = 24;
let mapTierTab = null;
let mapPage = 0;

function tierProgress(tierKey){
  const lv = tierLevels(tierKey);
  const done = lv.filter(l=>state.completedLevels.includes(l.id)).length;
  return { done, total: lv.length };
}
function isTierUnlocked(tierKey){
  const idx = TIERS.findIndex(t=>t.key===tierKey);
  if(idx<=0) return true;
  const prevLevels = tierLevels(TIERS[idx-1].key);
  const last = prevLevels[prevLevels.length-1];
  return state.completedLevels.includes(last.id);
}
function isLevelUnlockedInTier(level, levelsInTier){
  if(!isTierUnlocked(level.tier)) return false;
  if(level.indexInTier === 1) return true;
  const prev = levelsInTier[level.indexInTier-2];
  return prev ? state.completedLevels.includes(prev.id) : true;
}
function isBossUnlocked(){
  const hardLv = tierLevels('hard');
  const last = hardLv[hardLv.length-1];
  return state.completedLevels.includes(last.id);
}
function countCompletedByType(type){
  return LEVELS.filter(l=>l.type===type && state.completedLevels.includes(l.id)).length;
}

function defaultTierAndPage(){
  for(const t of TIERS){
    const prog = tierProgress(t.key);
    if(isTierUnlocked(t.key) && prog.done < prog.total){
      mapTierTab = t.key;
      const lv = tierLevels(t.key);
      const firstIncomplete = lv.findIndex(l=>!state.completedLevels.includes(l.id));
      mapPage = Math.max(0, Math.floor((firstIncomplete<0?0:firstIncomplete)/PAGE_SIZE));
      return;
    }
  }
  mapTierTab = isBossUnlocked() ? 'boss' : TIERS[TIERS.length-1].key;
  mapPage = 0;
}

function renderMap(resetPosition=true){
  bumpStreakDay(); save();
  if(resetPosition || !mapTierTab) defaultTierAndPage();

  const tabsHtml = TIERS.map(t=>{
    const unlocked = isTierUnlocked(t.key);
    const prog = tierProgress(t.key);
    return `<button class="tier-tab ${t.key===mapTierTab?'active':''} ${unlocked?'':'locked'}" data-tier="${t.key}" ${unlocked?'':'disabled'}>
      ${t.label} <span class="tier-count">${prog.done}/${prog.total}</span>${unlocked?'':' 🔒'}
    </button>`;
  }).join('');
  const bossUnlocked = isBossUnlocked();
  const bossDone = state.completedLevels.includes('boss');
  const bossTabHtml = `<button class="tier-tab core-tab ${mapTierTab==='boss'?'active':''} ${bossUnlocked?'':'locked'}" data-tier="boss" ${bossUnlocked?'':'disabled'}>
    CORE ${bossDone ? '✓' : (bossUnlocked ? '' : '🔒')}
  </button>`;

  app.innerHTML = `
  ${hudHtml()}
  <div class="map-wrap">
    <div class="map-header">
      <span class="eyebrow">MISSION MAP</span>
      <h2>Escape the Laboratory</h2>
      <p>300 rooms across three difficulty tiers, then the System Core. Clear a tier's rooms in order to unlock the next tier.</p>
    </div>
    <div class="tier-tabs-row">${tabsHtml}${bossTabHtml}</div>
    <div id="map-body">${mapTierTab==='boss' ? bossSectionHtml() : tierGridHtml(mapTierTab)}</div>
  </div>`;
  wireMapEvents();
}

function tierGridHtml(tierKey){
  const levelsInTier = tierLevels(tierKey);
  const totalPages = Math.max(1, Math.ceil(levelsInTier.length / PAGE_SIZE));
  mapPage = Math.min(Math.max(0,mapPage), totalPages-1);
  const pageLevels = levelsInTier.slice(mapPage*PAGE_SIZE, mapPage*PAGE_SIZE+PAGE_SIZE);

  const cards = pageLevels.map(lvl=>{
    const unlocked = isLevelUnlockedInTier(lvl, levelsInTier);
    const completed = state.completedLevels.includes(lvl.id);
    const cls = ['level-card'];
    if(!unlocked) cls.push('locked');
    if(completed) cls.push('completed');
    return `
    <button class="${cls.join(' ')}" ${unlocked?`data-nav="level" data-level="${lvl.id}"`:'disabled'} title="${escapeHtml(lvl.concept)}">
      <span class="level-num">${lvl.icon} ${lvl.num}</span>
      <span class="level-title">${lvl.title}</span>
      <span class="level-desc">${lvl.concept}</span>
      <span class="level-footer">${completed ? '<span class="check">✓ DONE</span>' : unlocked ? `+${lvl.xp} XP` : '<span class="lock-icon">🔒</span>'}</span>
    </button>`;
  }).join('');

  return `
  <div class="page-controls">
    <button class="btn btn-ghost btn-sm" data-action="page-prev" ${mapPage===0?'disabled':''}>‹ PREV</button>
    <span class="page-indicator">Rooms ${mapPage*PAGE_SIZE+1}–${Math.min((mapPage+1)*PAGE_SIZE, levelsInTier.length)} of ${levelsInTier.length}</span>
    <button class="btn btn-ghost btn-sm" data-action="page-next" ${mapPage>=totalPages-1?'disabled':''}>NEXT ›</button>
  </div>
  <div class="level-track">${cards || '<p class="question-text">This tier unlocks once the previous tier is fully cleared.</p>'}</div>`;
}

function bossSectionHtml(){
  const unlocked = isBossUnlocked();
  const done = state.completedLevels.includes('boss');
  const boss = LEVELS.find(l=>l.id==='boss');
  return `
  <div class="level-track" style="grid-template-columns:minmax(240px,420px);">
    <button class="level-card boss ${done?'completed':''} ${unlocked?'':'locked'}" ${unlocked?`data-nav="level" data-level="boss"`:'disabled'}>
      <span class="level-num">🖥 ${boss.num}</span>
      <span class="level-title">${boss.title}</span>
      <span class="level-desc">Everything you've learned, combined. Defeat the Core to escape the lab.</span>
      <span class="level-footer">${done ? '<span class="check">✓ ESCAPED</span>' : unlocked ? `+${boss.xp} XP` : '<span class="lock-icon">🔒</span> Clear every Hard room first'}</span>
    </button>
  </div>`;
}

function wireMapEvents(){
  $all('.tier-tab').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      if(btn.disabled) return;
      sfx.click();
      mapTierTab = btn.dataset.tier; mapPage = 0;
      renderMap(false);
    });
  });
  const prevBtn = $('[data-action="page-prev"]');
  const nextBtn = $('[data-action="page-next"]');
  if(prevBtn) prevBtn.addEventListener('click', ()=>{ if(prevBtn.disabled) return; mapPage--; renderMap(false); });
  if(nextBtn) nextBtn.addEventListener('click', ()=>{ if(nextBtn.disabled) return; mapPage++; renderMap(false); });
}

/* ===================== LEVEL DISPATCH ===================== */
function renderLevel(levelId){
  const level = LEVELS.find(l=>l.id===levelId);
  if(!level) return renderMap();
  ctxState = { level, challenge: level.type==='boss' ? null : generateChallenge(level), hintUsed:false, questionIndex:0, bossHealth:100 };

  const wrap = `
  ${hudHtml()}
  <div class="stage-wrap">
    <div class="stage-story glass">
      <span class="eyebrow">${level.num} · ${level.room}${level.type!=='boss' ? ` · ${level.difficulty}`:''}</span>
      <p>${storyFor(level.type)}</p>
    </div>
    <div id="stage-body"></div>
  </div>`;
  app.innerHTML = wrap;
  renderStageBody();
}

function renderStageBody(){
  const { level } = ctxState;
  const body = $('#stage-body');
  const renderers = {
    mcq_vars: bodyVars, gate: bodyGate, loop: bodyLoop, array: bodyArray,
    function: bodyFunction, debug: bodyDebug, stack: bodyStack, sort: bodySort, boss: bodyBoss,
  };
  body.innerHTML = (renderers[level.type] || bodyVars)();
  wireStageEvents();
}

/* ---------- Variable Room ---------- */
function bodyVars(){
  const c = ctxState.challenge;
  return `
  <div class="panel glass">
    <h3>🔐 Security Door</h3>
    <div class="code-block">${highlightCode(c.code)}</div>
    <p class="question-text">${c.question}</p>
    <div class="options-grid" id="opt-grid">
      ${c.options.map((o,i)=>`<button class="option-btn" data-answer="${escapeHtml(o)}"><span class="tag">${String.fromCharCode(65+i)}</span> ${escapeHtml(o)}</button>`).join('')}
    </div>
    ${hintBlock('Compute the expression step by step, left to right.')}
  </div>`;
}

/* ---------- Logic Chamber ---------- */
function bodyGate(){
  const c = ctxState.challenge;
  ctxState.target = Math.random() > 0.5 ? 1 : 0;
  ctxState.a = 0; ctxState.b = 0;
  return `
  <div class="panel glass">
    <h3>⚡ Logic Circuit — ${c.gate} Gate</h3>
    <p class="question-text">Set the inputs so the circuit outputs <b>${ctxState.target}</b>.</p>
    <div class="gate-sim">
      <div class="toggle-input"><div class="name">A</div><button class="bit-btn" id="bit-a">0</button></div>
      <div class="gate-op">${c.gate}</div>
      <div class="toggle-input"><div class="name">B</div><button class="bit-btn" id="bit-b">0</button></div>
      <div class="gate-op">=</div>
      <div class="gate-output off" id="gate-out">0</div>
    </div>
    <div class="action-row">
      <button class="btn btn-primary" id="confirm-gate">CONFIRM CIRCUIT</button>
    </div>
    ${hintBlock(`${c.gate} only outputs 1 in specific input combinations — try toggling both switches and watch the output live.`)}
  </div>`;
}

/* ---------- Loop Lab ---------- */
function bodyLoop(){
  const c = ctxState.challenge;
  ctxState.gridLen = c.gridLen; ctxState.target = c.target;
  const cells = Array.from({length:c.gridLen}, (_,i)=>{
    if(i===0) return '<div class="loop-cell robot" id="loop-robot">🤖</div>';
    if(i===c.gridLen-1) return '<div class="loop-cell exit">🚪</div>';
    return '<div class="loop-cell"></div>';
  }).join('');
  return `
  <div class="panel glass">
    <h3>🤖 Robot Control</h3>
    <div class="code-block">for i in range(<span id="loop-n-echo" class="num">?</span>):\n    move_forward()</div>
    <div class="loop-grid-wrap">
      <div class="loop-grid" id="loop-grid">${cells}</div>
      <div class="loop-controls">
        <span>range(</span><input type="number" id="loop-n" min="0" max="10" value="1" />
        <span>)</span>
        <button class="btn btn-primary btn-sm" id="run-loop">RUN</button>
      </div>
      <p id="loop-feedback" class="question-text" style="min-height:1.4em;"></p>
    </div>
    ${hintBlock(`The exit is ${c.target} steps from the robot's start. Too few and it stalls, too many and it crashes.`)}
  </div>`;
}

/* ---------- Array Vault ---------- */
function bodyArray(){
  const c = ctxState.challenge;
  const boxes = c.values.map((v,i)=>`
    <div class="array-cell">
      <span class="array-idx">${i}</span>
      <button class="array-box" data-idx="${i}">${c.mode==='value' ? '?' : v}</button>
    </div>`).join('');
  return `
  <div class="panel glass">
    <h3>🗄 Locked Containers</h3>
    <p class="question-text">${c.question}</p>
    <div class="array-row">${boxes}</div>
    ${hintBlock('Remember: array indexing starts at 0, not 1.')}
  </div>`;
}

/* ---------- Function Core ---------- */
function bodyFunction(){
  const c = ctxState.challenge;
  return `
  <div class="panel glass">
    <h3>🧩 Function Console</h3>
    <div class="code-block">${highlightCode(c.code)}\n\nresult = ${c.sym.replace('()','')}(${c.a}, ${c.b})</div>
    <div class="fn-diagram">
      <div class="fn-input">${c.a}</div>
      <div class="fn-arrow">→</div>
      <div class="fn-box">${c.sym}</div>
      <div class="fn-arrow">→</div>
      <div class="fn-output">?</div>
    </div>
    <p class="question-text">What does <code>result</code> equal?</p>
    <div class="options-grid">
      ${c.options.map((o,i)=>`<button class="option-btn" data-answer="${escapeHtml(o)}"><span class="tag">${String.fromCharCode(65+i)}</span> ${escapeHtml(o)}</button>`).join('')}
    </div>
    ${hintBlock('Trace a and b through the function body one line at a time.')}
  </div>`;
}

/* ---------- Debugging Room ---------- */
function bodyDebug(){
  const c = ctxState.challenge;
  return `
  <div class="panel glass">
    <h3>🐞 Broken Terminal</h3>
    <div class="code-block" id="debug-code">${highlightCode(c.code)}</div>
    <p class="question-text">What kind of error is this?</p>
    <div class="options-grid">
      ${c.options.map((o,i)=>`<button class="option-btn" data-answer="${escapeHtml(o)}"><span class="tag">${String.fromCharCode(65+i)}</span> ${escapeHtml(o)}</button>`).join('')}
    </div>
    ${hintBlock(`Look closely at line ${c.faultLine}.`, ()=>{
      const lines = $all('#debug-code .bug-line');
      if(lines[c.faultLine-1]) lines[c.faultLine-1].classList.add('flagged');
    })}
  </div>`;
}

/* ---------- Data Structure Lab (Stack) ---------- */
function bodyStack(){
  const c = ctxState.challenge;
  ctxState.stack = [...c.initial];
  ctxState.pushed = false;
  const slots = () => ctxState.stack.map((v,i)=>`<div class="stack-slot ${i===ctxState.stack.length-1?'top':''}">${v}</div>`).join('');
  return `
  <div class="panel glass">
    <h3>📦 Token Stack</h3>
    <div class="stack-wrap" id="stack-visual">${slots()}</div>
    <div class="action-row" style="justify-content:center;">
      <button class="btn btn-ghost btn-sm" id="stack-push">PUSH ${c.pushVal}</button>
      <button class="btn btn-ghost btn-sm" id="stack-pop">POP</button>
    </div>
    <p class="question-text" style="text-align:center;margin-top:1rem;">${c.question}</p>
    <div class="options-grid" id="stack-opts">
      ${c.options.map((o,i)=>`<button class="option-btn" data-answer="${escapeHtml(o)}"><span class="tag">${String.fromCharCode(65+i)}</span> ${escapeHtml(o)}</button>`).join('')}
    </div>
    ${hintBlock('Try the PUSH and POP buttons above to see the stack change before answering.')}
  </div>`;
}

/* ---------- Algorithm Arena ---------- */
function bodySort(){
  const c = ctxState.challenge;
  ctxState.arr = [...c.arr];
  const max = Math.max(...c.arr);
  const bars = c.arr.map(v=>`<div class="sort-bar" style="height:${(v/max)*140+10}px">${v}</div>`).join('');
  return `
  <div class="panel glass">
    <h3>⚔ Algorithm Arena</h3>
    <p class="question-text">Choose an algorithm to sort the array.</p>
    <div class="sort-bars" id="sort-bars">${bars}</div>
    <div class="action-row">
      <select id="algo-select" class="btn btn-ghost btn-sm" style="cursor:pointer;">
        <option value="bubble">Bubble Sort</option>
        <option value="selection">Selection Sort</option>
        <option value="insertion">Insertion Sort</option>
      </select>
      <button class="btn btn-primary btn-sm" id="run-sort">RUN</button>
    </div>
    <div class="sort-stats" id="sort-stats">
      <span>COMPARISONS <b id="stat-comp">0</b></span>
      <span>SWAPS <b id="stat-swap">0</b></span>
      <span id="stat-status">STATUS · waiting</span>
    </div>
    ${hintBlock('Different algorithms take different numbers of comparisons and swaps to sort the same array — that\'s the point.')}
  </div>`;
}

/* ---------- Boss ---------- */
function bodyBoss(){
  if(!ctxState.questions) ctxState.questions = generateBossQuestions(6);
  ctxState.qIndex = ctxState.qIndex || 0;
  ctxState.bossHealth = ctxState.bossHealth ?? 100;
  const total = ctxState.questions.length;
  const q = ctxState.questions[ctxState.qIndex];
  if(!q) return '';
  return `
  <div class="panel glass">
    <div class="boss-header">
      <h3>🖥 THE SYSTEM CORE</h3>
      <div class="boss-health-track"><i style="width:${ctxState.bossHealth}%"></i></div>
      <p class="question-text">QUESTION ${ctxState.qIndex+1} / ${total}</p>
    </div>
    <p class="question-text">${q.q}</p>
    <div class="options-grid">
      ${q.options.map((o,i)=>`<button class="option-btn" data-answer="${escapeHtml(o)}"><span class="tag">${String.fromCharCode(65+i)}</span> ${escapeHtml(o)}</button>`).join('')}
    </div>
  </div>`;
}

/* ===================== HINT BLOCK ===================== */
function hintBlock(text, onReveal){
  ctxState._hintText = text; ctxState._onHintReveal = onReveal;
  return `
  <div class="action-row">
    <button class="btn btn-ghost btn-sm" id="hint-btn">💡 HINT (-25 coins)</button>
  </div>
  <div class="hint-box" id="hint-box">💡 ${escapeHtml(text)}</div>`;
}

/* ===================== EVENT WIRING PER STAGE ===================== */
function wireStageEvents(){
  const level = ctxState.level;

  const hintBtn = $('#hint-btn');
  if(hintBtn){
    hintBtn.addEventListener('click', ()=>{
      if(ctxState.hintUsed){ $('#hint-box').classList.add('show'); return; }
      if(state.coins < 25){ toast('Not enough coins for a hint.'); return; }
      addCoins(-25); save(); sfx.click();
      ctxState.hintUsed = true;
      $('#hint-box').classList.add('show');
      if(ctxState._onHintReveal) ctxState._onHintReveal();
      refreshHud();
    });
  }

  switch(level.type){
    case 'mcq_vars': case 'function': case 'debug': wireMcq(level.type==='debug' ? ctxState.challenge.explain : null); break;
    case 'gate': wireGate(); break;
    case 'loop': wireLoop(); break;
    case 'array': wireArray(); break;
    case 'stack': wireStack(); break;
    case 'sort': wireSort(); break;
    case 'boss': wireBoss(); break;
  }
}

function wireMcq(explain){
  const c = ctxState.challenge;
  $all('.option-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      $all('.option-btn').forEach(b=>b.disabled=true);
      const correct = btn.dataset.answer === c.answer;
      btn.classList.add(correct ? 'correct' : 'wrong');
      if(!correct){
        $all('.option-btn').forEach(b=>{ if(b.dataset.answer===c.answer) b.classList.add('correct'); });
      }
      handleAnswer(correct, explain);
    });
  });
}

function wireGate(){
  const c = ctxState.challenge;
  const bitA = $('#bit-a'), bitB = $('#bit-b'), out = $('#gate-out');
  function update(){
    const o = c.compute(!!ctxState.a, !!ctxState.b) ? 1 : 0;
    out.textContent = o;
    out.className = 'gate-output ' + (o ? 'on' : 'off');
  }
  bitA.addEventListener('click', ()=>{ ctxState.a = ctxState.a ? 0 : 1; bitA.textContent=ctxState.a; bitA.classList.toggle('on', !!ctxState.a); sfx.click(); update(); });
  bitB.addEventListener('click', ()=>{ ctxState.b = ctxState.b ? 0 : 1; bitB.textContent=ctxState.b; bitB.classList.toggle('on', !!ctxState.b); sfx.click(); update(); });
  $('#confirm-gate').addEventListener('click', ()=>{
    const o = c.compute(!!ctxState.a, !!ctxState.b) ? 1 : 0;
    handleAnswer(o === ctxState.target);
  });
  update();
}

function wireLoop(){
  const input = $('#loop-n'), echo = $('#loop-n-echo'), feedback = $('#loop-feedback');
  input.addEventListener('input', ()=> echo.textContent = input.value || '?');
  $('#run-loop').addEventListener('click', ()=>{
    const n = parseInt(input.value||'0',10);
    const grid = $all('#loop-grid .loop-cell');
    grid.forEach(c=>c.classList.remove('robot','crash'));
    const exitPos = ctxState.gridLen - 1;
    let pos = Math.min(n, ctxState.gridLen); // robot moves n cells from 0
    sfx.click();
    if(n === ctxState.target){
      grid[exitPos].classList.add('robot');
      grid[exitPos].textContent = '🤖';
      feedback.textContent = '🤖 MISSION COMPLETE — robot reached the exit.';
      feedback.style.color = 'var(--mint)';
      handleAnswer(true);
    } else if(n > exitPos){
      feedback.textContent = '❌ LOOP EXECUTED TOO MANY TIMES — the robot crashed through the wall.';
      feedback.style.color = 'var(--magenta)';
      handleAnswer(false);
    } else {
      const idx = Math.min(pos, exitPos-1);
      grid[idx].classList.add('robot'); grid[idx].textContent='🤖';
      feedback.textContent = `The robot stopped ${ctxState.target - n} step(s) short of the exit. Adjust the range and run again.`;
      feedback.style.color = 'var(--amber)';
    }
  });
}

function wireArray(){
  const c = ctxState.challenge;
  $all('.array-box').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      $all('.array-box').forEach(b=>b.disabled=true);
      const idx = parseInt(btn.dataset.idx,10);
      const correct = idx === c.answerIdx;
      btn.classList.add(correct?'correct':'wrong');
      if(c.mode==='value') btn.textContent = c.values[idx];
      if(!correct){
        const rightBtn = $all('.array-box')[c.answerIdx];
        rightBtn.classList.add('correct');
        if(c.mode==='value') rightBtn.textContent = c.values[c.answerIdx];
      }
      handleAnswer(correct);
    });
  });
}

function wireStack(){
  const c = ctxState.challenge;
  const visual = $('#stack-visual');
  function redraw(){
    visual.innerHTML = ctxState.stack.map((v,i)=>`<div class="stack-slot ${i===ctxState.stack.length-1?'top':''}">${v}</div>`).join('');
  }
  $('#stack-push').addEventListener('click', ()=>{
    if(ctxState.pushed) return;
    ctxState.stack.push(c.pushVal); ctxState.pushed = true; sfx.click(); redraw();
  });
  $('#stack-pop').addEventListener('click', ()=>{
    if(ctxState.stack.length <= 1) return;
    ctxState.stack.pop(); sfx.click(); redraw();
  });
  $all('#stack-opts .option-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      $all('#stack-opts .option-btn').forEach(b=>b.disabled=true);
      const correct = btn.dataset.answer === c.answer;
      btn.classList.add(correct?'correct':'wrong');
      if(!correct) $all('#stack-opts .option-btn').forEach(b=>{ if(b.dataset.answer===c.answer) b.classList.add('correct'); });
      handleAnswer(correct);
    });
  });
}

function sortAlgo(name, arr){
  const a = [...arr]; let comparisons=0, swaps=0; const steps=[];
  const snap = (hi=[])=>steps.push({ arr:[...a], hi });
  if(name==='bubble'){
    for(let i=0;i<a.length;i++){
      for(let j=0;j<a.length-i-1;j++){
        comparisons++;
        snap([j,j+1]);
        if(a[j]>a[j+1]){ [a[j],a[j+1]]=[a[j+1],a[j]]; swaps++; snap([j,j+1]); }
      }
    }
  } else if(name==='selection'){
    for(let i=0;i<a.length;i++){
      let min=i;
      for(let j=i+1;j<a.length;j++){ comparisons++; snap([min,j]); if(a[j]<a[min]) min=j; }
      if(min!==i){ [a[i],a[min]]=[a[min],a[i]]; swaps++; snap([i,min]); }
    }
  } else { // insertion
    for(let i=1;i<a.length;i++){
      let j=i;
      while(j>0){ comparisons++; snap([j-1,j]); if(a[j-1]>a[j]){ [a[j-1],a[j]]=[a[j],a[j-1]]; swaps++; snap([j-1,j]); j--; } else break; }
    }
  }
  return { steps, comparisons, swaps, sorted:a };
}

function wireSort(){
  const c = ctxState.challenge;
  $('#run-sort').addEventListener('click', ()=>{
    const algo = $('#algo-select').value;
    const result = sortAlgo(algo, c.arr);
    const bars = $all('#sort-bars .sort-bar');
    const max = Math.max(...c.arr);
    let i = 0;
    $('#run-sort').disabled = true;
    $('#stat-status').textContent = 'STATUS · sorting…';
    const timer = setInterval(()=>{
      if(i >= result.steps.length){
        clearInterval(timer);
        bars.forEach((b,idx)=>{ b.classList.add('sorted'); b.classList.remove('active'); b.style.height=(result.sorted[idx]/max)*140+10+'px'; b.textContent=result.sorted[idx]; });
        $('#stat-comp').textContent = result.comparisons;
        $('#stat-swap').textContent = result.swaps;
        $('#stat-status').innerHTML = '<span style="color:var(--mint)">✓ SORTED</span>';
        unlockAchv('algo_wizard', countCompletedByType('sort') >= 9); // this completion not yet recorded, so 9 = the 10th
        setTimeout(()=> handleAnswer(true), 400);
        return;
      }
      const step = result.steps[i];
      bars.forEach((b,idx)=>{
        b.style.height=(step.arr[idx]/max)*140+10+'px'; b.textContent=step.arr[idx];
        b.classList.toggle('active', step.hi.includes(idx));
      });
      $('#stat-comp').textContent = i+1 <= result.comparisons ? Math.min(i+1,result.comparisons) : result.comparisons;
      i++;
    }, 140);
  });
}

function wireBoss(){
  $all('.option-btn').forEach(btn=>{
    btn.addEventListener('click', ()=>{
      const q = ctxState.questions[ctxState.qIndex];
      $all('.option-btn').forEach(b=>b.disabled=true);
      const correct = btn.dataset.answer === q.answer;
      btn.classList.add(correct?'correct':'wrong');
      if(!correct) $all('.option-btn').forEach(b=>{ if(b.dataset.answer===q.answer) b.classList.add('correct'); });

      if(correct){
        sfx.bossHit(); registerCorrect();
        ctxState.bossHealth = Math.max(0, ctxState.bossHealth - Math.ceil(100/ctxState.questions.length));
        addXP(60); addCoins(20);
      } else {
        sfx.wrong(); registerWrong(); loseLife();
      }
      save(); refreshHud();

      setTimeout(()=>{
        if(state.lives <= 0){ return showFail(); }
        ctxState.qIndex++;
        if(ctxState.qIndex >= ctxState.questions.length || ctxState.bossHealth <= 0){
          return finishBoss();
        }
        renderStageBody();
      }, 900);
    });
  });
}

function finishBoss(){
  unlockAchv('system_breaker', true);
  completeLevel('boss'); save();
  sfx.levelComplete();
  showEscapeEnding();
}

/* ===================== ANSWER HANDLING (non-boss) ===================== */
function handleAnswer(correct, debugExplain){
  if(correct){
    sfx.correct(); registerCorrect();
    save();
    setTimeout(()=> showLevelSuccess(debugExplain), 500);
  } else {
    sfx.wrong(); registerWrong(); loseLife(); save(); refreshHud();
    if(state.lives <= 0){
      setTimeout(showFail, 500);
    } else {
      toast(`Not quite. ${state.lives} ${state.lives===1?'life':'lives'} remaining.`);
      setTimeout(()=> renderStageBody(), 1100);
    }
  }
}

function unlockAchv(id, condition){
  if(condition === false) return;
  if(unlockAchievement(id)){ save(); setTimeout(()=>{ sfx.achievement(); toast(`🏆 Achievement unlocked: ${ACHIEVEMENTS.find(a=>a.id===id)?.title}`); }, 200); }
}

/* ===================== OVERLAYS ===================== */
function showLevelSuccess(debugExplain){
  const level = ctxState.level;
  addXP(level.xp); addCoins(level.coins);
  completeLevel(level.id);
  if(level.type==='gate') unlockAchv('logic_master', countCompletedByType('gate') >= 10);
  if(level.type==='debug') unlockAchv('bug_hunter', countCompletedByType('debug') >= 10);
  if(state.completedLevels.length === LEVELS.length - 1) unlockAchv('code_warrior', true);
  save(); refreshHud();
  sfx.levelComplete();

  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `
    <div class="overlay-card glass success">
      <div class="icon">✓</div>
      <h3>ACCESS GRANTED</h3>
      <p style="color:var(--text-2)">${escapeHtml(level.room)} cleared.</p>
      ${debugExplain ? `<p style="color:var(--text-1);font-size:.85rem;margin-top:.8rem;">${escapeHtml(debugExplain)}</p>`:''}
      <div class="reward-row">
        <div class="reward xp"><span class="v">+${level.xp}</span><span class="k">XP</span></div>
        <div class="reward coins"><span class="v">+${level.coins}</span><span class="k">COINS</span></div>
      </div>
      <button class="btn btn-primary" id="ov-continue">CONTINUE</button>
    </div>`;
  document.body.appendChild(overlay);
  $('#ov-continue', overlay).addEventListener('click', ()=>{ overlay.remove(); navigate('map', {}, { push:false }); });
}

function showFail(){
  sfx.fail();
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `
    <div class="overlay-card glass fail">
      <div class="icon">⚠</div>
      <h3>SYSTEM FAILURE</h3>
      <p style="color:var(--text-2)">You couldn't escape this time. Your lives have run out.</p>
      <div class="action-row" style="justify-content:center;margin-top:1.2rem;">
        <button class="btn btn-primary" id="ov-retry">TRY AGAIN</button>
        <button class="btn btn-ghost" id="ov-review">BACK TO MAP</button>
      </div>
    </div>`;
  document.body.appendChild(overlay);
  $('#ov-retry', overlay).addEventListener('click', ()=>{ refillLives(); save(); overlay.remove(); renderLevel(ctxState.level.id); });
  $('#ov-review', overlay).addEventListener('click', ()=>{ refillLives(); save(); overlay.remove(); navigate('map', {}, { push:false }); });
}

function showEscapeEnding(){
  const pl = playerLevel();
  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `
    <div class="overlay-card glass success" style="max-width:520px;">
      <div class="icon">🏆</div>
      <h3>SYSTEM CORE DEFEATED</h3>
      <p style="color:var(--mint);font-family:var(--font-mono);font-size:.85rem;margin:.6rem 0;">ALL SECURITY SYSTEMS DISABLED — THE EXIT DOOR IS OPEN.</p>
      <p style="color:var(--text-1)">You escaped the lab.</p>
      <div class="score-list">
        <div><span>Final Score</span><b>${state.score} XP</b></div>
        <div><span>Level</span><b>${pl.level}</b></div>
        <div><span>Rooms Completed</span><b>${state.completedLevels.length} / ${LEVELS.length}</b></div>
        <div><span>Achievements</span><b>${state.achievements.length} / ${ACHIEVEMENTS.length}</b></div>
        <div><span>Rank</span><b>CODE MASTER</b></div>
      </div>
      <button class="btn btn-primary" id="ov-done">RETURN TO LAB</button>
    </div>`;
  document.body.appendChild(overlay);
  $('#ov-done', overlay).addEventListener('click', ()=>{ overlay.remove(); navigate('map', {}, { push:false }); });
}

function refreshHud(){
  const hud = $('.hud');
  if(hud) hud.outerHTML = hudHtml();
}

/* ===================== PROFILE ===================== */
function renderProfile(){
  const pl = playerLevel();
  app.innerHTML = `
  ${hudHtml()}
  <div class="map-wrap">
    <div class="map-header">
      <span class="eyebrow">PLAYER PROFILE</span>
      <h2>${state.avatar} ${escapeHtml(state.playerName)}</h2>
    </div>
    <div class="grid-2">
      <div class="panel glass">
        <h3>Stats</h3>
        <div class="score-list">
          <div><span>Level</span><b>${pl.level}</b></div>
          <div><span>Total XP</span><b>${state.xp}</b></div>
          <div><span>Coins</span><b>${state.coins}</b></div>
          <div><span>Score</span><b>${state.score}</b></div>
          <div><span>Best Combo</span><b>🔥 ${state.bestCombo}</b></div>
          <div><span>Daily Streak</span><b>${state.dailyStreak||0} days</b></div>
          <div><span>Rooms Completed</span><b>${state.completedLevels.length} / ${LEVELS.length}</b></div>
          <div><span>Completion</span><b>${Math.round(state.completedLevels.length/LEVELS.length*100)}%</b></div>
        </div>
      </div>
      <div class="panel glass">
        <h3>Choose Avatar</h3>
        <div class="avatar-grid">
          ${AVATARS.map(a=>`<button class="avatar-opt ${a===state.avatar?'selected':''}" data-avatar="${a}">${a}</button>`).join('')}
        </div>
        <h3 style="margin-top:1.4rem;">Player Name</h3>
        <input id="name-input" value="${escapeHtml(state.playerName)}" maxlength="18"
          style="width:100%;padding:.7rem 1rem;background:rgba(255,255,255,.03);border:1px solid var(--border);border-radius:8px;color:var(--text-0);font-family:var(--font-body);" />
      </div>
    </div>
  </div>`;
  $all('.avatar-opt').forEach(btn=>{
    btn.addEventListener('click', ()=>{ state.avatar = btn.dataset.avatar; save(); renderProfile(); });
  });
  $('#name-input').addEventListener('change', (e)=>{
    state.playerName = e.target.value.trim() || 'Developer'; save(); refreshHud();
  });
}

/* ===================== ACHIEVEMENTS ===================== */
function renderAchievements(){
  app.innerHTML = `
  ${hudHtml()}
  <div class="map-wrap">
    <div class="map-header">
      <span class="eyebrow">ACHIEVEMENTS</span>
      <h2>${state.achievements.length} / ${ACHIEVEMENTS.length} Unlocked</h2>
    </div>
    <div class="panel glass">
      <div class="achv-list">
        ${ACHIEVEMENTS.map(a=>{
          const got = state.achievements.includes(a.id);
          return `<div class="achv-item ${got?'':'locked'}">
            <span class="ico">${a.icon}</span>
            <div><div class="title">${a.title}</div><div class="desc">${a.desc}</div></div>
          </div>`;
        }).join('')}
      </div>
    </div>
  </div>`;
}

/* ===================== LEADERBOARD ===================== */
const MOCK_LEADERBOARD = [
  { name:'Alex', xp:9850 }, { name:'Riya', xp:9320 }, { name:'Sam', xp:8910 },
  { name:'Rahul', xp:8200 }, { name:'Priya', xp:7640 }, { name:'Zoe', xp:7010 },
];
function renderLeaderboard(){
  let rows = [...MOCK_LEADERBOARD, { name:state.playerName+' (you)', xp:state.xp, me:true }]
    .sort((a,b)=>b.xp-a.xp);
  app.innerHTML = `
  ${hudHtml()}
  <div class="map-wrap">
    <div class="map-header">
      <span class="eyebrow">LEADERBOARD</span>
      <h2>🏆 Top Developers</h2>
    </div>
    <div class="panel glass">
      <div class="leader-tabs">
        <button class="btn btn-ghost btn-sm">Global</button>
        <button class="btn btn-ghost btn-sm">Weekly</button>
        <button class="btn btn-ghost btn-sm">Monthly</button>
      </div>
      ${rows.map((r,i)=>`<div class="leader-row ${r.me?'me':''}"><span class="rank">${i+1}</span><span>${escapeHtml(r.name)}</span><span class="xp">${r.xp} XP</span></div>`).join('')}
    </div>
  </div>`;
}

/* ===================== MODALS ===================== */
export function showHowTo(){
  const steps = [
    ['Enter the Lab','Choose your mission from the map.'],
    ['Solve Challenges','Use your programming and logic skills.'],
    ['Earn XP','Correct answers increase your experience and coins.'],
    ['Unlock Rooms','Complete a room to unlock the next one.'],
    ['Defeat the Core','Complete the final challenge and escape.'],
  ];
  openModal(`
    <h2 style="margin-bottom:1.2rem;">How to Play</h2>
    ${steps.map(([t,d],i)=>`<div class="howto-step"><div class="n">0${i+1}</div><div><h4>${t}</h4><p>${d}</p></div></div>`).join('')}
  `);
}

export function showSettings(){
  openModal(`
    <h2 style="margin-bottom:1.2rem;">Settings</h2>
    <div class="toggle-row">
      <span>🔊 Sound Effects</span>
      <label class="switch"><input type="checkbox" id="set-sound" ${state.settings.sound?'checked':''}/><span class="track"></span></label>
    </div>
    <div class="toggle-row">
      <span>🎵 Music</span>
      <label class="switch"><input type="checkbox" id="set-music" ${state.settings.music?'checked':''}/><span class="track"></span></label>
    </div>
    <div class="action-row" style="margin-top:1.4rem;">
      <button class="btn btn-danger btn-sm" id="reset-progress">RESET PROGRESS</button>
    </div>
  `);
  $('#set-sound').addEventListener('change', e=>{ state.settings.sound = e.target.checked; save(); });
  $('#set-music').addEventListener('change', e=>{ state.settings.music = e.target.checked; save(); });
  $('#reset-progress').addEventListener('click', ()=>{
    openConfirm('Reset all progress?', 'This clears your XP, coins, completed rooms, and achievements. It cannot be undone.', ()=>{
      import('./state.js').then(m=>{
        m.resetProgress();
        clearHistory();
        closeModal();
        navigate('landing', {}, { push:false });
        toast('Progress reset.');
      });
    });
  });
}

/** In-theme replacement for window.confirm(), which can be blocked or
 * silently unavailable inside sandboxed/embedded browser contexts. */
function openConfirm(title, body, onConfirm){
  openModal(`
    <h2 style="margin-bottom:.6rem;">${escapeHtml(title)}</h2>
    <p style="color:var(--text-2);font-size:.9rem;margin-bottom:1.4rem;">${escapeHtml(body)}</p>
    <div class="action-row" style="justify-content:flex-end;">
      <button class="btn btn-ghost btn-sm" id="confirm-cancel">CANCEL</button>
      <button class="btn btn-danger btn-sm" id="confirm-yes">CONFIRM</button>
    </div>
  `);
  $('#confirm-cancel').addEventListener('click', closeModal);
  $('#confirm-yes').addEventListener('click', ()=>{ onConfirm(); });
}

function openModal(innerHtml){
  closeModal();
  const backdrop = document.createElement('div');
  backdrop.className = 'modal-backdrop';
  backdrop.id = 'active-modal';
  backdrop.innerHTML = `<div class="modal-card glass"><button class="modal-close" id="modal-close-btn">✕</button>${innerHtml}</div>`;
  backdrop.addEventListener('click', (e)=>{ if(e.target === backdrop) closeModal(); });
  document.body.appendChild(backdrop);
  $('#modal-close-btn').addEventListener('click', closeModal);
  // Move focus into the modal so keyboard/screen-reader users land on it.
  const firstFocusable = backdrop.querySelector('button, input, [tabindex]');
  (firstFocusable || backdrop).focus?.();
}
function closeModal(){ const m = $('#active-modal'); if(m) m.remove(); }

document.addEventListener('keydown', (e)=>{
  if(e.key === 'Escape') closeModal();
});

/* ===================== GLOBAL CLICK DELEGATION ===================== */
document.addEventListener('click', (e)=>{
  const navBtn = e.target.closest('[data-nav]');
  if(navBtn){
    sfx.click();
    navigate(navBtn.dataset.nav, { levelId: navBtn.dataset.level });
    return;
  }
  const actionBtn = e.target.closest('[data-action]');
  if(actionBtn){
    if(actionBtn.disabled) return;
    sfx.click();
    const action = actionBtn.dataset.action;
    if(action === 'play') navigate('map');
    if(action === 'howto') showHowTo();
    if(action === 'settings') showSettings();
    if(action === 'back') goBack();
  }
});
