// audio.js — tiny synthesized SFX via WebAudio. No autoplay; every
// sound is triggered directly by a user interaction (click/answer).

import { state } from './state.js';

let ctx = null;
function getCtx(){
  if(!ctx){
    const AC = window.AudioContext || window.webkitAudioContext;
    if(AC) ctx = new AC();
  }
  return ctx;
}

function tone({freq=440, dur=0.12, type='sine', gain=0.08, delay=0, glideTo=null}){
  if(!state.settings.sound) return;
  const c = getCtx();
  if(!c) return;
  if(c.state === 'suspended') c.resume();
  const osc = c.createOscillator();
  const g = c.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, c.currentTime + delay);
  if(glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo, c.currentTime + delay + dur);
  g.gain.setValueAtTime(gain, c.currentTime + delay);
  g.gain.exponentialRampToValueAtTime(0.0001, c.currentTime + delay + dur);
  osc.connect(g); g.connect(c.destination);
  osc.start(c.currentTime + delay);
  osc.stop(c.currentTime + delay + dur + 0.02);
}

export const sfx = {
  click: () => tone({ freq:520, dur:0.05, type:'square', gain:0.05 }),
  correct: () => { tone({freq:660, dur:0.09, type:'triangle'}); tone({freq:880, dur:0.14, type:'triangle', delay:0.09}); },
  wrong: () => tone({ freq:180, dur:0.25, type:'sawtooth', gain:0.07, glideTo:90 }),
  unlock: () => { tone({freq:440, dur:0.1}); tone({freq:660,dur:0.1,delay:0.1}); tone({freq:880,dur:0.2,delay:0.2}); },
  levelComplete: () => { [523,659,784,1046].forEach((f,i)=>tone({freq:f,dur:0.16,delay:i*0.09,type:'triangle'})); },
  achievement: () => { tone({freq:784,dur:0.12}); tone({freq:988,dur:0.12,delay:0.1}); tone({freq:1318,dur:0.22,delay:0.2}); },
  bossHit: () => tone({ freq:300, dur:0.15, type:'sawtooth', glideTo:120 }),
  fail: () => { tone({freq:220,dur:0.2,type:'sawtooth'}); tone({freq:140,dur:0.35,type:'sawtooth',delay:0.18}); },
};
