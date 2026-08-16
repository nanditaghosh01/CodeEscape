// levels.js — defines the room roster and generates a randomized
// challenge for each play-through.
//
// Efficiency note: rather than hand-authoring hundreds of bespoke rooms,
// this file has 8 challenge *engines* (variable, gate, loop, array,
// function, debug, stack, sort). The roster below cycles through those
// engines to build 50 Easy + 100 Medium + 150 Hard rooms (300 total)
// plus one Boss, and TIER_PARAMS scales each engine's numbers, array
// length, grid size, gate set, etc. per difficulty. So the room *count*
// scales for free — only the difficulty knobs and content banks need to
// grow to keep 300 rooms from feeling repetitive.

function pick(arr){ return arr[Math.floor(Math.random()*arr.length)]; }
function shuffle(arr){ const a=[...arr]; for(let i=a.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
function randInt(min,max){ return Math.floor(Math.random()*(max-min+1))+min; }

/* ===================== TIERS ===================== */
export const TIERS = [
  { key:'easy',   label:'EASY',   count:50,  xpBase:40,  coinBase:20 },
  { key:'medium', label:'MEDIUM', count:100, xpBase:90,  coinBase:35 },
  { key:'hard',   label:'HARD',   count:150, xpBase:150, coinBase:55 },
];

const TIER_PARAMS = {
  easy:   { numMin:2,  numMax:12,  arrLen:4, gridLen:5, sortLen:4, gateSet:['AND','OR'],            stackLen:3 },
  medium: { numMin:5,  numMax:35,  arrLen:5, gridLen:6, sortLen:6, gateSet:['AND','OR','XOR'],       stackLen:4 },
  hard:   { numMin:10, numMax:75,  arrLen:7, gridLen:8, sortLen:8, gateSet:['AND','OR','XOR','NAND'],stackLen:5 },
};

const TYPE_CYCLE = [
  { type:'mcq_vars', room:'Variable Chamber',  icon:'🔐', concept:'Variables & Assignment' },
  { type:'gate',      room:'Logic Circuit',     icon:'⚡', concept:'Boolean Logic' },
  { type:'loop',       room:'Loop Corridor',     icon:'🤖', concept:'Loops & Iteration' },
  { type:'array',      room:'Array Vault',       icon:'🗄', concept:'Arrays & Indexing' },
  { type:'function',   room:'Function Console',  icon:'🧩', concept:'Functions & Return Values' },
  { type:'debug',       room:'Debug Terminal',    icon:'🐞', concept:'Finding Bugs' },
  { type:'stack',       room:'Token Stack',       icon:'📦', concept:'Stacks (LIFO)' },
  { type:'sort',        room:'Algorithm Arena',   icon:'⚔', concept:'Sorting Algorithms' },
];

const STORY = {
  mcq_vars:'A security door blocks the way, its panel scrolling a short trace of code. It only opens for whoever reads it correctly.',
  gate:'Suspended logic gates hum in the dark. Toggling the wrong input anywhere will re-lock every door behind you.',
  loop:'A maintenance robot idles beside a floor grid, waiting for a loop count it will follow exactly — no more, no less.',
  array:'Sealed containers line the wall, numbered from zero. Only one holds what you need.',
  function:'A humming console takes two numbers in and always returns exactly one value out.',
  debug:'Smoke rises faintly from a terminal running broken code. Somewhere in these few lines is the fault holding this room closed.',
  stack:'A column of security tokens sits stacked here — last one placed, first one removed.',
  sort:'A scrambled array of access weights blocks the way. Choose an algorithm and let it fight for order.',
  boss:'The lab\'s central intelligence — THE CORE — activates. It will test everything you have learned, in sequence, with no room for a second mistake.',
};

export function storyFor(type){ return STORY[type] || ''; }

/* ===================== ROSTER ===================== */
function buildLevels(){
  const levels = [];
  TIERS.forEach(tier=>{
    const pad = String(tier.count).length;
    for(let i=1;i<=tier.count;i++){
      const def = TYPE_CYCLE[(i-1) % TYPE_CYCLE.length];
      const rampStep = Math.floor((i-1)/10); // small in-tier reward ramp every 10 rooms
      levels.push({
        id:`${tier.key}-${i}`,
        tier:tier.key,
        indexInTier:i,
        type:def.type,
        room:def.room,
        icon:def.icon,
        num:`${tier.label[0]}${String(i).padStart(pad,'0')}`,
        title:`${def.room} ${i}`,
        concept:def.concept,
        xp: tier.xpBase + rampStep*5,
        coins: tier.coinBase + rampStep*3,
        difficulty: tier.label[0] + tier.label.slice(1).toLowerCase(),
      });
    }
  });
  levels.push({
    id:'boss', tier:'boss', indexInTier:1, type:'boss', room:'The System Core', icon:'🖥',
    num:'FINAL', title:'System Core', concept:'Everything, combined',
    xp:800, coins:400, difficulty:'Boss',
  });
  return levels;
}

export const LEVELS = buildLevels();

export function tierLevels(tierKey){ return LEVELS.filter(l=>l.tier===tierKey); }

/* ===================== VARIABLE ROOM ===================== */
function genVars(tp){
  const x = randInt(tp.numMin,tp.numMax), y = randInt(tp.numMin,tp.numMax);
  const ops = tp===TIER_PARAMS.easy
    ? [{ sym:'+', fn:(a,b)=>a+b }, { sym:'-', fn:(a,b)=>a-b }]
    : [{ sym:'+', fn:(a,b)=>a+b }, { sym:'-', fn:(a,b)=>a-b }, { sym:'*', fn:(a,b)=>a*b }];
  const op = pick(ops);
  const answer = op.fn(x,y);
  const spread = Math.max(3, Math.round(Math.abs(answer)*0.15));
  const wrongs = shuffle([answer+randInt(1,spread), answer-randInt(1,spread), answer+randInt(spread+1,spread*2)]).slice(0,3);
  const options = shuffle([answer, ...wrongs]);
  return { code:`x = ${x}\ny = ${y}\nz = x ${op.sym} y`, question:'What is the value of z?', options: options.map(String), answer:String(answer) };
}

/* ===================== LOGIC CHAMBER ===================== */
function genGate(tp){
  const gate = pick(tp.gateSet);
  const compute = { AND:(a,b)=>a&&b, OR:(a,b)=>a||b, NAND:(a,b)=>!(a&&b), XOR:(a,b)=>a!==b }[gate];
  return { gate, compute };
}

/* ===================== LOOP LAB ===================== */
function genLoop(tp){
  const gridLen = tp.gridLen;
  const target = randInt(2, gridLen-2);
  return { gridLen, target };
}

/* ===================== ARRAY VAULT ===================== */
function genArray(tp){
  const len = tp.arrLen;
  const values = Array.from({length:len}, ()=> randInt(5, tp.numMax*3));
  const mode = pick(['value','index']);
  const idx = randInt(0,len-1);
  if(mode === 'value'){
    return { values, mode, question:`What value is stored at index ${idx}?`, answerIdx:idx, answerText:String(values[idx]) };
  }
  return { values, mode, question:`Click the box holding the value ${values[idx]}.`, answerIdx:idx, answerText:`index ${idx}` };
}

/* ===================== FUNCTION CORE ===================== */
function genFunction(tp){
  const cap = Math.min(tp.numMax, 20); // keep results readable even in Hard
  const a = randInt(2,cap), b = randInt(2,cap);
  const kind = pick(['add','multiply','subtract']);
  const conf = {
    add:{ code:`def add(a, b):\n    return a + b`, fn:(a,b)=>a+b, sym:'add()' },
    multiply:{ code:`def multiply(a, b):\n    return a * b`, fn:(a,b)=>a*b, sym:'multiply()' },
    subtract:{ code:`def subtract(a, b):\n    return a - b`, fn:(a,b)=>a-b, sym:'subtract()' },
  }[kind];
  const answer = conf.fn(a,b);
  const spread = Math.max(3, Math.round(Math.abs(answer)*0.2));
  const wrongs = shuffle([answer+randInt(1,spread), answer-randInt(1,spread), answer+randInt(spread+1,spread*2)]).slice(0,3);
  const options = shuffle([answer, ...wrongs]).map(String);
  return { a, b, code:conf.code, sym:conf.sym, options, answer:String(answer) };
}

/* ===================== DEBUGGING ROOM ===================== */
const DEBUG_BANK = {
  easy:[
    { code:`x = "5"\ny = 2\nprint(x + y)`, faultLine:3, answer:'Logic Error',
      options:['Syntax Error','Index Error','Logic Error','No Error'],
      explain:'x is a string and y is an integer — adding them mixes types instead of adding numbers.' },
    { code:`def greet(name)\n    print("Hello " + name)`, faultLine:1, answer:'Syntax Error',
      options:['Syntax Error','Index Error','Logic Error','No Error'],
      explain:'The function definition is missing a colon at the end of the line.' },
  ],
  medium:[
    { code:`numbers = [10, 20, 30]\n\nfor i in range(4):\n    print(numbers[i])`, faultLine:3, answer:'Index Error',
      options:['Syntax Error','Index Error','Logic Error','No Error'],
      explain:'range(4) produces 0..3, but the list only has indices 0..2 — index 3 is out of range.' },
    { code:`total = 0\nfor n in [1, 2, 3]:\n    total = n\n\nprint(total)`, faultLine:3, answer:'Logic Error',
      options:['Syntax Error','Index Error','Logic Error','No Error'],
      explain:'total is reassigned to n instead of accumulated, so previous values are overwritten.' },
    { code:`values = [1, 2, 3]\nprint(values[3])`, faultLine:2, answer:'Index Error',
      options:['Syntax Error','Index Error','Logic Error','No Error'],
      explain:'A 3-item list only has indices 0, 1, and 2 — index 3 does not exist.' },
  ],
  hard:[
    { code:`def average(nums):\n    return sum(nums) / len(nums)\n\nprint(average([]))`, faultLine:2, answer:'Logic Error',
      options:['Syntax Error','Index Error','Logic Error','No Error'],
      explain:'Dividing by len(nums) when nums is empty divides by zero — the empty-list case is never handled.' },
    { code:`def is_even(n):\n    if n % 2 == 1:\n        return True\n    else:\n        return False`, faultLine:2, answer:'Logic Error',
      options:['Syntax Error','Index Error','Logic Error','No Error'],
      explain:'The condition is inverted — n % 2 == 1 means n is odd, not even.' },
    { code:`count = 0\nfor i in range(10):\n    if i % 2 == 0\n        count += 1`, faultLine:3, answer:'Syntax Error',
      options:['Syntax Error','Index Error','Logic Error','No Error'],
      explain:'The if statement is missing a colon at the end of the line.' },
  ],
};
function genDebug(_tp, tierKey){
  const bank = DEBUG_BANK[tierKey] || DEBUG_BANK.easy;
  return pick(bank);
}

/* ===================== DATA STRUCTURE LAB (Stack) ===================== */
function genStack(tp){
  const initial = Array.from({length:tp.stackLen}, ()=> randInt(5, tp.numMax)).sort((a,b)=>a-b);
  const pushVal = randInt(tp.numMax+5, tp.numMax*2);
  return {
    initial, pushVal,
    question:'A token is pushed, then the stack is popped once. Which value remains on top?',
    options: shuffle([String(initial[initial.length-1]), String(pushVal), String(initial[0])]),
    answer: String(initial[initial.length-1]),
  };
}

/* ===================== ALGORITHM ARENA ===================== */
function genSort(tp){
  const arr = Array.from({length:tp.sortLen}, ()=>randInt(10,95));
  return { arr };
}

export function generateChallenge(level){
  const tp = TIER_PARAMS[level.tier] || TIER_PARAMS.easy;
  switch(level.type){
    case 'mcq_vars': return genVars(tp);
    case 'gate': return genGate(tp);
    case 'loop': return genLoop(tp);
    case 'array': return genArray(tp);
    case 'function': return genFunction(tp);
    case 'debug': return genDebug(tp, level.tier);
    case 'stack': return genStack(tp);
    case 'sort': return genSort(tp);
    default: return null;
  }
}

/* ===================== BOSS: mixed rapid-fire ===================== */
export function generateBossQuestions(count=8){
  const bank = [
    { q:'Which data structure follows LIFO — Last In, First Out?', options:['Queue','Stack','Tree','Graph'], answer:'Stack' },
    { q:'What does a `for` loop with range(5) iterate over?', options:['0 to 4','1 to 5','0 to 5','1 to 4'], answer:'0 to 4' },
    { q:'`A = 1, B = 0` — what is `A AND B`?', options:['1','0','True','Error'], answer:'0' },
    { q:'What is the time complexity of Bubble Sort in the worst case?', options:['O(n)','O(log n)','O(n^2)','O(1)'], answer:'O(n^2)' },
    { q:'A function that calls itself is called:', options:['A loop','A recursive function','An iterator','A closure'], answer:'A recursive function' },
    { q:'What does a zero-based index mean for an array of 5 items?', options:['Indices 1–5','Indices 0–4','Indices 0–5','Indices -1–3'], answer:'Indices 0–4' },
    { q:'Which error occurs when accessing numbers[5] in a 3-item list?', options:['Syntax Error','Index Error','Type Error','No Error'], answer:'Index Error' },
    { q:'A Queue removes elements in which order?', options:['LIFO','FIFO','Random','Sorted'], answer:'FIFO' },
    { q:'`A = 1, B = 1` — what is `A XOR B`?', options:['0','1','True','Error'], answer:'0' },
    { q:'Which sort repeatedly picks the smallest remaining item?', options:['Bubble Sort','Selection Sort','Insertion Sort','None'], answer:'Selection Sort' },
  ];
  return shuffle(bank).slice(0,count).map(q=>({...q, options: shuffle(q.options)}));
}
