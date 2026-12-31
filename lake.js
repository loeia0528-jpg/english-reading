'use strict';
(()=>{
  const archive=$('archive-list'),quiet=document.querySelector('.retreat');
  const landscape=$('vista'),resume=$('resume'),sun=$('vista-theme'),root=document.documentElement;
  const header=document.querySelector('.top'),main=document.querySelector('main');
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  let position=0;
  // These controls are presentation only. The reader also powers the plain view.
  $('lookup').insertAdjacentHTML('afterbegin',icon('search'));
  $('lookup').onclick=()=>openDrawer('catalog',true);
  $('old-close').innerHTML=icon('close');
  $('old-close').onclick=()=>archive.close();
  $('archive').onclick=()=>archive.showModal();
  archive.addEventListener('click',e=>{
    if(e.target!==archive)return;
    const {left,top,right,bottom}=archive.getBoundingClientRect();
    if(e.clientX<left||e.clientX>right||e.clientY<top||e.clientY>bottom)archive.close();
  });
  landscape.innerHTML='<svg aria-hidden="true" viewBox="0 0 24 24"><rect x="2.5" y="3.5" width="19" height="17" rx="4"/><circle cx="8" cy="9" r="1.8"/><path d="m3 17 4.3-4.1 3.7 3.2 5.5-6 5 5.5"/></svg>';
  resume.insertAdjacentHTML('afterbegin',icon('focus'));
  function mirror(){
    sun.innerHTML=$('theme').innerHTML;
    sun.title=$('theme').title;
    sun.setAttribute('aria-label',sun.title);
    document.querySelector('meta[name="theme-color"]').content=root.dataset.theme==='dark'?'#0c1b32':'#f3fbff';
  }
  $('theme').addEventListener('click',mirror);sun.onclick=()=>$('theme').click();mirror();
  const pause=()=>{
    position=scrollY;
    header.hidden=main.hidden=true;
    quiet.hidden=false;
    resume.focus({preventScroll:true});
  };
  const wake=()=>{
    quiet.hidden=true;
    header.hidden=main.hidden=false;
    window.scrollTo(0,position);landscape.focus({preventScroll:true});
  };
  landscape.onclick=pause;
  resume.onclick=wake;
  // Never let a landscape shortcut move the underlying study session.
  document.addEventListener('keydown',e=>{
    if(quiet.hidden&&!archive.open)return;
    if(!quiet.hidden&&e.key==='Escape'){e.preventDefault();wake()}
    e.stopPropagation();
  },true);
  const paw='<svg aria-hidden="true" viewBox="0 0 24 24"><ellipse cx="4.1" cy="10.3" rx="2.6" ry="3.5" transform="rotate(-26 4.1 10.3)"/><ellipse cx="9.2" cy="5.6" rx="2.45" ry="3.6" transform="rotate(-12 9.2 5.6)"/><ellipse cx="15.6" cy="5.9" rx="2.5" ry="3.6" transform="rotate(15 15.6 5.9)"/><ellipse cx="20.1" cy="11.2" rx="2.5" ry="3.4" transform="rotate(28 20.1 11.2)"/><path d="M5 18.3c0-2.2 1.7-3.2 3.3-5.5 1.8-2.9 5.5-3.3 7.6.2 1.7 2.6 3.4 3.3 3.3 5.8-.1 2.1-2.1 3.5-4.6 2.6-1.9-.7-3.3-.7-5.5-.1-2.1.5-4.2-.5-4.1-3Z"/></svg>';
  const stack='<svg aria-hidden="true" viewBox="0 0 24 24"><path d="m12 2 10 5-10 5L2 7ZM2 12l10 5 10-5M2 17l10 5 10-5"/></svg>';
  let last='';
  // Keep common Chinese words together. If two complete clauses fit, break at the comma.
  const segmenter=typeof Intl.Segmenter==='function'?new Intl.Segmenter('zh-CN',{granularity:'word'}):null;
  function typeset(line){
    if(!line||line.dataset.typeset)return;
    line.dataset.typeset='true';
    for(const node of [...line.childNodes]){
      if(node.nodeType!==3)continue;
      const frag=document.createDocumentFragment();
      for(const str of node.nodeValue.split(/([，；。？！])/)){
        if(!str)continue;
        if(/^[，；]$/.test(str)){
          frag.append(str,Object.assign(document.createElement('span'),{className:'clause'}));
          continue;
        }
        if(!segmenter){frag.append(str);continue}
        for(const {segment,isWordLike} of segmenter.segment(str)){
          if(isWordLike&&segment.length>1&&segment.length<=6){
            const run=document.createElement('span');
            run.className='run';run.textContent=segment;frag.append(run);
          }else frag.append(segment);
        }
      }
      node.replaceWith(frag);
    }
    const splits=line.querySelectorAll('.clause');
    if(splits.length!==1)return;
    const split=splits[0];
    function fit(){
      split.classList.remove('pause');
      const lh=parseFloat(getComputedStyle(line).lineHeight);
      const old=line.clientHeight;
      if(!lh||old<lh*1.5||old>lh*2.5)return;
      split.classList.add('pause');
      if(line.clientHeight>old+1)split.classList.remove('pause');
    }
    fit();
    if(window.ResizeObserver){
      let width=line.clientWidth;
      const probe=new ResizeObserver(()=>{
        if(width===line.clientWidth)return;
        width=line.clientWidth;fit();
      });
      probe.observe(line);
    }
  }
  function decorate(){
    $('groups').querySelector('svg')?.replaceWith(document.createRange().createContextualFragment(stack));
    const primary=panel.querySelector('.primary');
    if(primary&&!primary.querySelector('svg'))primary.insertAdjacentHTML('beforeend',paw);
    const line=panel.querySelector('.focus .line,.quizbody .line');
    typeset(line);
    const current=mode+'-'+g+'-'+(mode==='quiz'?quiz()?.at:index());
    if(last!==current&&line&&last&&!reduce.matches)line.animate([{opacity:.38,transform:'translateY(5px)'},{opacity:1,transform:'none'}],{duration:210,easing:'ease-out'});
    last=current;
  }
  new MutationObserver(decorate).observe(panel,{childList:true});
  decorate();
  function motes(){
    const holder=$('fireflies');holder.replaceChildren();
    if(reduce.matches)return;
    const tall=matchMedia('(max-aspect-ratio:1/1)').matches;
    let seed=7314;
    const random=()=>((seed=seed*16807%2147483647)/2147483647);
    for(let j=0;j<(tall?23:39);j++){
      const dot=document.createElement('i'),lit=j%2;
      const x=lit?(tall?44+38*random():j%3?78+14*random():20+18*random()):random()*100;
      const y=lit?(tall?77+10*random():61+16*random()):84+18*random();
      dot.className=lit?'spark':'mote';
      dot.style.cssText='left:'+x+'%;top:'+y+'%;--wind:'+(random()*80-40)+'px;--time:'+(lit?3+random()*4:6+random()*9)+'s;--start:-'+(random()*15)+'s';
      holder.append(dot);
    }
  }
  motes();
  reduce.addEventListener?.('change',motes);
  matchMedia('(max-aspect-ratio:1/1)').addEventListener?.('change',motes);
})();
