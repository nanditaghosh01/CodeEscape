export function escapeHtml(str){
  return String(str)
    .replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;');
}

const KEYWORDS = ['def','for','while','in','range','return','print','if','else','elif','True','False'];

export function highlightCode(code){
  const lines = escapeHtml(code).split('\n');
  return lines.map((line, i)=>{
    let out = line
      .replace(/#.*/, m=>`<span class="cm">${m}</span>`)
      .replace(new RegExp(`\\b(${KEYWORDS.join('|')})\\b`,'g'), m=>`<span class="kw">${m}</span>`)
      .replace(/\b(\d+)\b/g, m=>`<span class="num">${m}</span>`);
    return `<span class="bug-line" data-line="${i+1}">${out || '&nbsp;'}</span>`;
  }).join('\n');
}

export function $(sel, root=document){ return root.querySelector(sel); }
export function $all(sel, root=document){ return Array.from(root.querySelectorAll(sel)); }
