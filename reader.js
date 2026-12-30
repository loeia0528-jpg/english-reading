'use strict';
const $ = id => document.getElementById(id);
const icons = {
  search:'<circle cx="10.7" cy="10.7" r="7.4"/><path d="m16 16 5 5"/>',
  moon:'<path d="M21 14A9.3 9.3 0 0 1 10 3a9.15 9.15 0 1 0 11 11Z"/>',
  sun:'<circle cx="12" cy="12" r="4.3"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  book:'<path d="M5 18V5q0-2 2-2h12v14H7a2 2 0 0 0 0 4h12m-1-4v4M9 8h6"/>',
  mark:'<path d="M5 21V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16l-7-4.5Z"/>',
  down:'<path d="m6 9 6 6 6-6"/>',
  close:'<path d="m6 6 12 12M18 6 6 18"/>',
  focus:'<rect x="3" y="4" width="18" height="16" rx="3"/><path d="M7 10h10M7 14h6"/>',
  list:'<path d="M8 6h13M8 12h13M8 18h13M3 6h.3M3 12h.3M3 18h.3"/>',
  quiz:'<path d="M9 6H5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2h11a2 2 0 0 0 2-2v-4M9 15l1-4 9-9 3 3-9 9-4 1Z"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  hand:'<path d="M8 13V5a1.7 1.7 0 0 1 3.4 0v6-2a1.6 1.6 0 0 1 3.2 0v2-1a1.6 1.6 0 0 1 3.2 0v2a1.6 1.6 0 0 1 3.2 0v2c0 5-2.3 7-6 7h-2c-3 0-4.5-1-6-3l-3.5-5a1.8 1.8 0 0 1 2.5-2Z"/>'
};
const icon = key => '<svg aria-hidden="true" viewBox="0 0 24 24">'+icons[key]+'</svg>';
const escapeHTML = s => String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const tpl = (s,fn) => s.replace(/\{(\d+)\}/g,(_,n)=>fn(+n));
const nums = line => [...line.matchAll(/\{(\d+)\}/g)].map(m=>+m[1]);
const pad = n => String(n).padStart(2,'0');
const storeKey = 'shorts.2028.v1';
const panel = $('panel'), drawer = $('drawer');
const modes = [...document.querySelectorAll('.tab')];
let state = {group:0,pos:{},saved:[],read:{},sessions:{}};
try {
  const raw = JSON.parse(localStorage.getItem(storeKey));
  if(raw && groups[raw.group] && Array.isArray(raw.saved) && raw.read && raw.sessions && raw.pos) state=raw;
} catch {}
const save=()=>{try{localStorage.setItem(storeKey,JSON.stringify(state))}catch{$('notice').hidden=false}};
let g = state.group, mode = 'focus', opened = -1, marked = -1, sheetMode, scrollOrigin = null;
const group = () => groups[g];
const index = () => state.pos[g]||0;
const keyFor = (line,gi=g) => gi+'-'+line;
const slots = groups.map(({words,lines})=>words.map((_,i)=>lines.findIndex(s=>s.includes('{'+i+'}'))));
const catalog = groups.flatMap(({words},gi)=>words.map(([word],wi)=>({gi,wi,word,n:gi*20+wi+1,li:slots[gi][wi]})));
function updateTheme(){
  const dark = document.documentElement.dataset.theme==='dark';
  $('theme').innerHTML=icon(dark?'sun':'moon');
  $('theme').title=dark?'日间模式':'夜间模式';
  $('theme').setAttribute('aria-label',$('theme').title);
  document.querySelector('meta[name="theme-color"]').content=dark?'#181918':'#f6f4ee';
}
$('theme').onclick=()=>{
  const theme=document.documentElement.dataset.theme==='dark'?'light':'dark';
  document.documentElement.dataset.theme=theme;
  try {localStorage.setItem('readingTheme',theme)} catch{}
  updateTheme();
};
$('favorites').insertAdjacentHTML('afterbegin',icon('mark'));
document.querySelector('.old').insertAdjacentHTML('afterbegin',icon('book'));
$('close').innerHTML=icon('close');
document.querySelector('.field').insertAdjacentHTML('afterbegin',icon('search'));
modes.forEach(node=>{
  node.insertAdjacentHTML('afterbegin',icon(node.dataset.mode));
  node.onclick=()=>{mode=node.dataset.mode;opened=marked=-1;render();};
});
const textLine=(l,gi=g)=>tpl(groups[gi].lines[l],n=>'<span class="en">'+escapeHTML(groups[gi].words[n][0])+'</span>');
function bookmark(l,compact=false){
  const yes=state.saved.includes(keyFor(l)),label=yes?'已收藏':'收藏';
  return '<button class="star '+(yes?'saved':'')+'" data-book="'+l+'" aria-pressed="'+yes+'" aria-label="'+(yes?'取消收藏':'收藏')+'第'+(l+1)+'句">'+icon('mark')+(compact?'':label)+'</button>';
}
function sentence(l){
  return '<p class="line" lang="zh-CN">'+tpl(group().lines[l],n=>'<button lang="en" data-word="'+n+'" class="word '+(marked===n?'marked':'')+'" aria-expanded="'+(n===opened)+'">'+escapeHTML(group().words[n][0])+'</button>')+'</p>';
}
function definition(n,close=true){
  const [word,sense,defs]=group().words[n];
  const parsed=escapeHTML(defs).split(/ (?=[a-z]+\. )/).reduce((acc,entry)=>{
    if(acc.length && /^[a-z]+\.$/.test(acc[acc.length-1])) acc[acc.length-1]+=' '+entry;
    else acc.push(entry);return acc;
  },[]).map(d=>'<p>'+d.replace(/^((?:[a-z]+\. )+)/,'<span>$1</span>')+'</p>').join('');
  return '<section class="detail" aria-label="单词释义" aria-live="polite"><div class="wordheader"><h3 class="en" lang="en">'+escapeHTML(word)+'</h3>'+(close?'<button class="plain close" aria-label="收起释义" data-action="hide">'+icon('close')+'</button>':'')+'</div><div class="sense"><small>句中义</small>'+escapeHTML(sense)+'</div><div class="defs">'+parsed+'</div><div class="notes">第 '+(g+1)+' 组 · 词号 '+(g*20+n+1)+'</div></section>';
}
const stepBtn=(a,t,primary,disabled=false)=>'<button class="'+(primary?'primary':'secondary')+'" data-action="'+a+'" '+(disabled?'disabled':'')+'>'+t+'</button>';
const tip='<div class="tip">'+icon('hand')+'先想词义，点英文查看</div>';
const statusRow=(title,end)=>'<div class="status"><b>'+title+'</b><span class="divider"></span><span>'+end+'</span></div>';
function focusView(){
  const l=index(),{lines}=group(),n=lines.length;
  state.read[keyFor(l)]=true;
  const progress=lines.map((_,j)=>'<button class="segment '+(j===l?'on':state.read[keyFor(j)]?'read':'')+'" data-line="'+j+'" aria-label="第 '+(j+1)+' 句" '+(j===l?'aria-current="step"':'')+'></button>').join('');
  return '<div class="head">'+statusRow('第 '+(l+1)+' / '+n+' 句',nums(lines[l]).length+' 个词')+bookmark(l)+'</div>'+
    '<nav class="progress" aria-label="本组句子">'+progress+'</nav>'+
    '<div class="focus"><div aria-live="polite">'+sentence(l)+'</div>'+(opened===-1?tip:definition(opened))+'</div>'+
    '<div class="btnrow">'+stepBtn('prev',l===0&&g>0?'上一组末句':'上一句',false,l===0&&g===0)+
    stepBtn('next',l<n-1?'下一句':g<groups.length-1?'下一组':'回到第一句',true)+'</div>';
}
function listView(){
  const {words,lines}=group();
  return '<div class="head">'+statusRow('第 '+(g+1)+' 组',lines.length+' 句 · '+words.length+' 词')+
    '<button class="plain" data-action="continue">继续逐句</button></div><div class="listintro">'+tip+'</div>'+
    lines.map((_,l)=>'<div class="listline" id="row-'+l+'"><button class="ord" data-line="'+l+'" aria-label="逐句看第 '+(l+1)+' 句">'+pad(l+1)+'</button>'+sentence(l)+bookmark(l,true)+(slots[g][opened]===l?definition(opened):'')+'</div>').join('')+
    '<div class="btnrow">'+stepBtn('test','本组自测',false)+stepBtn('groupNext',g<groups.length-1?'下一组':'选择其他组',true)+'</div>';
}
function go(gi,l,wi=-1){
  if(!groups[gi])return;
  g=state.group=gi;
  if(l!=null) state.pos[g]=l;
  opened=-1;marked=wi;
  render(); window.scrollTo(0,0);
}
function next(dir){
  const l=index()+dir;
  if(l<0){if(g>0)go(g-1,groups[g-1].lines.length-1);}
  else if(l===group().lines.length)go(g===groups.length-1?g:g+1,0);
  else go(g,l);
}
function shuffle(arr){
  const a=arr.slice();
  for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}
  return a;
}
const quiz = () => state.sessions[g];
function newTest(order){
  state.sessions[g]={order:shuffle(order||group().words.map((_,i)=>i)),responses:[],at:0};
}
function picks(wi){
  const target=group().words[wi][1];
  const type=group().words[wi][2].split('.')[0];
  const wrong=new Set();
  // Use unrelated, distinct senses from other lessons so neighbouring synonyms do not compete.
  for (const other of shuffle(groups.filter(gr=>gr!==group()))) {
    const similar=other.words.filter(item=>item[2].startsWith(type+'.'));
    const pool=similar.length?similar:other.words;
    const d=pool[Math.floor(Math.random()*pool.length)][1];
    if (wrong.size===3) break;
    const clean=s=>s.replace(/[的地得使于()了，……\s]/g,'');
    if(!clean(d)||[target,...wrong].some(s=>[...clean(s)].some(c=>clean(d).includes(c))))continue;
    wrong.add(d);
  }
  return shuffle([target,...wrong]);
}
function testView(){
  if(!quiz())newTest();
  const q=quiz(),{at,order,responses}=q, score=responses.filter(Boolean).length;
  const head='<div class="head">'+statusRow('词义自测',order.length===group().words.length?'第 '+(g+1)+' 组':'错词重练')+'<button class="plain" data-action="read">返回短句</button></div>';
  if(at>=order.length){
    return head+'<div class="results"><span>本轮正确率</span><br><b>'+Math.round(score/order.length*100)+'%</b><p>答对 '+score+' / '+order.length+' 词</p></div><div class="btnrow">'+stepBtn('restart','重测本组',false)+
    (score<order.length?stepBtn('mistakes','重练错词 · '+(order.length-score),true):stepBtn('nextread',g<groups.length-1?'学习下一组':'回到短句',true))+'</div>';
  }
  const n=order[at],l=slots[g][n],target=group().words[n][1],answered=responses.length>at;
  if(!q.options)q.options=picks(n);
  const line=tpl(group().lines[l],j=>' <span lang="en" class="'+(j===n?'target':'en')+'">'+escapeHTML(group().words[j][0])+'</span> ');
  const items=q.options.map((opt,k)=>{
    const right=answered&&opt===target,wrong=answered&&q.selected===k&&!right;
    return '<button class="answer '+(right?'correct':wrong?'wrong':'')+'" data-answer="'+k+'" '+(answered?'disabled':'')+'><b>'+'ABCD'[k]+'</b>'+escapeHTML(opt)+(right?icon('check'):wrong?icon('close'):'')+'</button>';
  }).join('');
  const answerText=escapeHTML(group().words[n][0])+' · '+escapeHTML(target);
  const feedback=answered?'<div class="feedback" role="status"><b style="color:var(--'+(responses[at]?'green':'red')+')">'+(responses[at]?'答对了':q.selected===-1?'已记入错词':'答错了')+'</b>　'+answerText+'<div class="notes">本轮已答对 '+score+' 词</div></div>':'';
  return head+'<div class="quizbody"><p class="line">'+line+'</p><div class="tip">第 '+(at+1)+' / '+order.length+' 题 · 选出 '+escapeHTML(group().words[n][0])+' 的句中义</div><div class="answers">'+items+'</div>'+feedback+'</div><div class="btnrow">'+(answered?
    stepBtn('testnext',at+1===order.length?'查看结果':'下一题',true):stepBtn('miss','暂时想不起来',false))+'</div>';
}
function answer(k){
  const q=quiz();if(mode!=='quiz'||q.responses.length!==q.at||q.at>=q.order.length)return;
  q.selected=k;q.responses.push(k!==-1&&q.options[k]===group().words[q.order[q.at]][1]);render();
}
function render(){
  const end=g*20+group().words.length;
  $('groups').innerHTML=icon('list')+'第 '+pad(g+1)+' 组'+icon('down');
  $('range').innerHTML=icon('search')+'词号 '+(g*20+1)+'–'+end;
  $('before').disabled=g===0;$('after').disabled=g===groups.length-1;
  modes.forEach(t=>t.setAttribute('aria-pressed',String(t.dataset.mode===mode)));
  panel.innerHTML=mode==='focus'?focusView():mode==='list'?listView():testView();
  save();
}
$('before').onclick=()=>go(g-1);
$('after').onclick=()=>go(g+1);
const actions={
  prev:()=>next(-1),next:()=>next(1),hide:()=>{opened=-1;render()},
  continue:()=>{mode='focus';go(g)},
  test:()=>{mode='quiz';go(g)}, read:()=>{mode='focus';go(g)},
  groupNext:()=>g<groups.length-1?go(g+1):openDrawer('catalog'),
  miss:()=>answer(-1),
  testnext:()=>{const q=quiz();q.at++;q.options=null;q.selected=null;render();window.scrollTo(0,0)},
  restart:()=>{newTest();render()},
  mistakes:()=>{const q=quiz();newTest(q.order.filter((_,i)=>!q.responses[i]));render()},
  nextread:()=>{mode='focus';go(Math.min(g+1,groups.length-1),0)}
};
panel.addEventListener('click',e=>{
  const el=e.target.closest('button');if(!el)return;
  const data=el.dataset,keyboard=e.detail===0;
  if('book'in data){
    const k=keyFor(+data.book),i=state.saved.indexOf(k);
    if(i===-1)state.saved.unshift(k);else state.saved.splice(i,1);
    save();
    el.outerHTML=bookmark(+data.book,mode==='list');
    if(keyboard)panel.querySelector('[data-book="'+data.book+'"]').focus({preventScroll:true});
    return;
  }
  if('line'in data){mode='focus';go(g,+data.line);return}
  if('answer'in data){answer(+data.answer);if(keyboard)panel.querySelector('[data-action="testnext"]')?.focus();return}
  if('word'in data || data.action==='hide'){
    const n='word'in data?+data.word:opened;
    const id='[data-word="'+n+'"]',prevTop=panel.querySelector(id).getBoundingClientRect().top;
    opened=opened===n?-1:n;marked=-1;
    const l=slots[g][n];state.pos[g]=l;state.read[keyFor(l)]=true;
    render();
    const now=panel.querySelector(id);
    if(keyboard)now.focus({preventScroll:true});
    if(mode==='list')window.scrollBy(0,now.getBoundingClientRect().top-prevTop);
    const detail=panel.querySelector('.detail');
    if(detail&&detail.getBoundingClientRect().bottom>innerHeight-12){
      const visible=now.getBoundingClientRect().top;
      window.scrollBy(0,Math.max(0,Math.min(visible-24,detail.getBoundingClientRect().bottom-innerHeight+20)));
    }
    return;
  }
  if(actions[data.action])actions[data.action]();
  if(keyboard)panel.querySelector('[data-action="'+data.action+'"]:not(:disabled)')?.focus({preventScroll:true});
});
function showResults(){
  const saved=sheetMode==='saved';
  const input=$('query').value.trim().toLowerCase();
  const numeric=input.match(/^(?:第\s*)?(\d+)(?:\s*(组|词))?$/);
  let html='';
  if(saved){
    for(const id of state.saved){
      const [gi,li]=id.split('-').map(Number),line=groups[gi]?.lines[li];
      if(!line)continue;
      const s=tpl(line,n=>groups[gi].words[n][0]);
      if(input&&!s.toLowerCase().includes(input)&&gi+1!==Number(input))continue;
      html+='<button class="hit" data-group="'+gi+'" data-sent="'+li+'"><div><small>第 '+(gi+1)+' 组 · 第 '+(li+1)+' 句</small><p class="snippet">'+textLine(li,gi)+'</p></div></button>';
    }
  }else{
    groups.forEach(({words,lines},gi)=>{
      if(input&&(!numeric||numeric[2]==='词'||+numeric[1]!==gi+1))return;
      const viewed=lines.filter((_,l)=>state.read[keyFor(l,gi)]).length;
      html+='<button class="hit '+(gi===g?'here':'')+'" data-group="'+gi+'"><div><strong>第 '+pad(gi+1)+' 组</strong><small class="en">'+escapeHTML(words[0][0])+' · '+escapeHTML(words[words.length-1][0])+'</small><br><small>词号 '+(gi*20+1)+'–'+(gi*20+words.length)+'</small></div><small>'+(viewed?'看过 '+viewed+'/':lines.length+' 句 · ')+(viewed?lines.length:words.length+' 词')+'</small></button>';
    });
    if(input && numeric?.[2]!=='组'){
      const matches=catalog.filter(o=>numeric?o.n===+numeric[1]:o.word.toLowerCase().includes(input));
      matches.sort((a,b)=>Number(b.word.toLowerCase()===input)-Number(a.word.toLowerCase()===input)||Number(b.word.toLowerCase().startsWith(input))-Number(a.word.toLowerCase().startsWith(input)));
      for(const item of matches){
        html+='<button class="hit" data-group="'+item.gi+'" data-sent="'+item.li+'" data-index="'+item.wi+'"><span><small>词号 '+item.n+'</small><strong class="en">'+escapeHTML(item.word)+'</strong></span><small>第 '+(item.gi+1)+' 组</small></button>';
      }
    }
  }
  $('results').innerHTML=html||'<div class="empty">'+(saved&&!state.saved.length?'还没有收藏的句子。阅读时点书签就能存到这里。':'没有找到，换个关键词试试。')+'</div>';
  $('results').scrollTop=0;
}
function openDrawer(type,focusQuery=false){
  sheetMode=type;
  $('drawer-title').textContent=type==='saved'?'收藏的短句 · '+state.saved.length:'选组与查词 · 166 组';
  $('query').value='';$('query').placeholder=type==='saved'?'搜收藏里的单词或句子':'输入英文、词号或组号';
  showResults();
  drawer.showModal();
  if(focusQuery)$('query').focus();
  else if(type!=='saved')$('results').querySelector('.here')?.scrollIntoView({block:'center'});
}
$('groups').onclick=()=>openDrawer('catalog');
$('favorites').onclick=()=>openDrawer('saved');
$('range').onclick=()=>openDrawer('catalog',true);
$('query').oninput=showResults;
$('query').onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing)$('results').querySelector('.hit')?.click()};
$('results').onclick=e=>{
  const hit=e.target.closest('.hit');if(!hit)return;
  const {group:gi,sent:li,index:wi}=hit.dataset;
  drawer.close();
  if(li!==undefined)mode='focus';
  go(+gi,li===undefined?undefined:+li,wi===undefined?-1:+wi);
};
$('close').onclick=()=>drawer.close();
drawer.onclick=e=>{
  if(e.target!==drawer)return;
  const r=drawer.getBoundingClientRect();
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)drawer.close();
};
document.addEventListener('keydown',e=>{
  if(drawer.open||e.metaKey||e.ctrlKey||e.altKey||e.isComposing)return;
  if(e.key==='Escape'&&opened!==-1){actions.hide();return}
  if(mode==='focus'&&['ArrowRight','ArrowLeft'].includes(e.key)){
    e.preventDefault();next(e.key==='ArrowRight'?1:-1);
  }else if(mode==='quiz'&&/[1-4]/.test(e.key)&&e.key.length===1)answer(+e.key-1);
});
panel.addEventListener('touchstart',e=>{
  scrollOrigin=e.touches.length===1&&mode==='focus'&&!e.target.closest('button,.detail')?e.touches[0]:null;
},{passive:true});
panel.addEventListener('touchend',e=>{
  if(!scrollOrigin)return;
  const x=e.changedTouches[0].clientX-scrollOrigin.clientX,y=e.changedTouches[0].clientY-scrollOrigin.clientY;
  if(Math.abs(x)>62&&Math.abs(x)>2*Math.abs(y))next(x<0?1:-1);
  scrollOrigin=null;
},{passive:true});
panel.addEventListener('touchcancel',()=>{scrollOrigin=null},{passive:true});
updateTheme();
render();
