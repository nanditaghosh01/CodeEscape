// state.js — single source of truth for player progress.
// Persists to localStorage so progress survives a refresh.

const STORAGE_KEY = 'codeescape_save_v1';

export const AVATARS = ['🧑‍💻','🕵️','🤖','👩‍🔬','🧙','👾','🦾','🐛'];

export const ACHIEVEMENTS = [
  { id:'first_escape', icon:'🏆', title:'First Escape', desc:'Complete your first room.' },
  { id:'bug_hunter',   icon:'🐛', title:'Bug Hunter', desc:'Clear 10 Debug Terminal rooms.' },
  { id:'logic_master', icon:'⚡', title:'Logic Master', desc:'Clear 10 Logic Circuit rooms.' },
  { id:'algo_wizard',  icon:'🧠', title:'Algorithm Wizard', desc:'Clear 10 Algorithm Arena rooms.' },
  { id:'unstoppable',  icon:'🔥', title:'Unstoppable', desc:'Get a 5-answer correct streak.' },
  { id:'code_warrior', icon:'💻', title:'Code Warrior', desc:'Complete every room before the core.' },
  { id:'system_breaker', icon:'👑', title:'System Breaker', desc:'Defeat the System Core.' },
];

const DEFAULT_STATE = {
  playerName:'Developer',
  avatar:'🧑‍💻',
  xp:0,
  coins:150,
  lives:3,
  maxLives:3,
  streak:0,
  bestCombo:0,
  score:0,
  completedLevels:[],   // level ids
  achievements:[],      // achievement ids
  settings:{ sound:true, music:false },
  lastLevelResult:null,
  createdAt:Date.now(),
};

function load(){
  try{
    const raw = localStorage.getItem(STORAGE_KEY);
    if(!raw) return structuredClone(DEFAULT_STATE);
    const parsed = JSON.parse(raw);
    return { ...structuredClone(DEFAULT_STATE), ...parsed, settings:{ ...DEFAULT_STATE.settings, ...(parsed.settings||{}) } };
  }catch(e){
    console.warn('Save data corrupted, resetting.', e);
    return structuredClone(DEFAULT_STATE);
  }
}

export const state = load();

export function save(){
  try{
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }catch(e){
    console.warn('Could not save progress', e);
  }
}

export function resetProgress(){
  Object.assign(state, structuredClone(DEFAULT_STATE));
  save();
}

/** XP required to reach the next level from a given level number. */
export function xpForLevel(level){ return 300 + (level-1) * 120; }

export function playerLevel(){
  let lvl = 1, remaining = state.xp;
  while(remaining >= xpForLevel(lvl)){
    remaining -= xpForLevel(lvl);
    lvl++;
  }
  return { level:lvl, into:remaining, need:xpForLevel(lvl) };
}

export function addXP(amount){
  state.xp += amount;
  state.score += amount;
}

export function addCoins(amount){
  state.coins = Math.max(0, state.coins + amount);
}

export function loseLife(){
  state.lives = Math.max(0, state.lives - 1);
  state.streak = 0;
}

export function registerCorrect(){
  state.streak += 1;
  state.bestCombo = Math.max(state.bestCombo, state.streak);
  if(state.streak >= 5) unlockAchievement('unstoppable');
}

export function registerWrong(){
  state.streak = 0;
}

export function refillLives(){ state.lives = state.maxLives; }

export function completeLevel(levelId){
  if(!state.completedLevels.includes(levelId)){
    state.completedLevels.push(levelId);
  }
  if(state.completedLevels.length === 1) unlockAchievement('first_escape');
}

export function isLevelUnlocked(levels, index){
  if(index === 0) return true;
  return state.completedLevels.includes(levels[index-1].id);
}

export function unlockAchievement(id){
  if(!state.achievements.includes(id)){
    state.achievements.push(id);
    return true;
  }
  return false;
}

export function bumpStreakDay(){
  // Simple local "daily streak" tracker keyed off calendar day.
  const today = new Date().toDateString();
  const last = localStorage.getItem('codeescape_last_daily');
  if(last === today) return state.dailyStreak || 1;
  const wasYesterday = (()=>{
    if(!last) return false;
    const d = new Date(last);
    d.setDate(d.getDate()+1);
    return d.toDateString() === today;
  })();
  state.dailyStreak = wasYesterday ? (state.dailyStreak||1)+1 : 1;
  localStorage.setItem('codeescape_last_daily', today);
  save();
  return state.dailyStreak;
}
