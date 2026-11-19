(() => {
  'use strict';
  const manifest=JSON.parse(document.getElementById('source-manifest').textContent);
  const chapters=['start','environments','env-infra','systems','vision','frameworks','trends','directions','essence'].map(x=>'chapter-'+x);
  const pageList=[...document.querySelectorAll('[data-page]')];
  const search=document.getElementById('site-search');
  const results=document.getElementById('search-results');
  const descriptions={environments:'六条环境构造路线、公开结果与反例、三项研究建议','env-infra':'启动、状态恢复、独立评分、调度与开源选型','env-evidence':'29 项关键文献、环境地图、六仓库固定版本与阅读范围',essence:'经典范式的对应、类比边界、现状与未来',landscape:'系统、调度、概率、优化、信用、奖励与环境',multimodal:'视觉观察、真实状态与多模态路线',frameworks:'八个框架的具体路径、版本与能力边界',projects:'应用、训练、环境与验证器的代码证据',trends:'截至 10 月 30 日的近期工作与研究选择',directions:'原有四个候选方向、首实验与停止条件',taste:'10 月 30 日的研究偏好；环境专题提供后续修订'};
  document.getElementById('library-list').innerHTML=manifest.map((d,i)=>`<a class="library-row" href="#doc-${d.id}"><span>${String(i+1).padStart(2,'0')}</span><div><strong>${d.label}</strong><small>${descriptions[d.id]}</small></div><span aria-hidden="true">↗</span></a>`).join('');
  Object.values(window.SurveyModules).forEach(init=>init(document));
  const searchIndex=manifest.map(d=>({...d,text:document.querySelector(`#doc-${d.id} .original-body`).textContent.replace(/\s+/g,' ')}));
  let current='chapter-start';
  const selectDirectory=mode=>{
    for(const name of ['guides','sources']){
      document.getElementById('sidebar-'+name).hidden=name!==mode;
      document.getElementById('nav-'+name+'-button').setAttribute('aria-pressed',String(name===mode));
    }
  };
  document.querySelectorAll('[data-nav-mode]').forEach(button=>button.addEventListener('click',()=>selectDirectory(button.dataset.navMode)));
  const focusContent=target=>{if(!target)return;target.setAttribute('tabindex','-1');target.focus({preventScroll:true});};
  const route=()=>{
    let hash;
    try{hash=decodeURIComponent(location.hash.slice(1))||'chapter-start';}catch{hash='chapter-start';}
    let target=document.getElementById(hash);
    let page=target?.closest('[data-page]');
    if(hash==='main'){page=document.getElementById(current);target=page.querySelector('h1')||page;}
    if(!page){page=document.getElementById('chapter-start');target=page;}
    pageList.forEach(p=>p.hidden=p!==page);current=page.id;
    selectDirectory(current.startsWith('doc-')||current==='library'?'sources':'guides');
    document.querySelectorAll('.sidebar nav a').forEach(a=>{if(a.hash==='#'+current)a.setAttribute('aria-current','page');else a.removeAttribute('aria-current');});
    const heading=page.querySelector('h1');
    document.getElementById('breadcrumb').textContent=(current.startsWith('doc-')?'原文资料 / ':'图解阅读 / ')+(heading?.textContent||'完整资料');
    document.title=(heading?.textContent||'原文资料')+' · Agentic RL';
    const i=chapters.indexOf(current);
    const prev=document.getElementById('prev-page'),next=document.getElementById('next-page');
    prev.hidden=i<=0;next.hidden=false;
    prev.href='#'+chapters[Math.max(0,i-1)];
    if(i>=0&&i<chapters.length-1){next.href='#'+chapters[i+1];next.textContent='下一章 →';}else{next.href=current==='library'?'#chapter-start':'#library';next.textContent=current==='library'?'回到图解阅读 →':'进入完整原文 →';}
    closeMenu();results.hidden=true;
    requestAnimationFrame(()=>{focusContent(target===page?page.querySelector('h1'):target);if(target!==page)target.scrollIntoView({block:'start'});else window.scrollTo({top:0,behavior:'instant'});});
  };
  const closeMenu=()=>{document.getElementById('sidebar').classList.remove('open');document.getElementById('menu-toggle').setAttribute('aria-expanded','false');};
  document.querySelector('.skip-link').addEventListener('click',e=>{e.preventDefault();const heading=document.getElementById(current).querySelector('h1');focusContent(heading);heading?.scrollIntoView({block:'start'});});
  document.getElementById('menu-toggle').addEventListener('click',()=>{const sidebar=document.getElementById('sidebar');const open=sidebar.classList.toggle('open');document.getElementById('menu-toggle').setAttribute('aria-expanded',String(open));if(open)sidebar.querySelector('.nav-mode-button[aria-pressed="true"]').focus();});
  document.getElementById('print-page')?.addEventListener('click',()=>window.print());
  document.querySelectorAll('[data-figure-zoom]').forEach(button=>{
    button.addEventListener('click',()=>{
      const frame=document.getElementById(button.dataset.figureZoom);
      const expanded=frame.classList.toggle('is-zoomed');
      button.setAttribute('aria-expanded',String(expanded));
      button.textContent=expanded?'还原大小':'放大原图';
    });
  });
  window.addEventListener('hashchange',route);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'){const menuOpen=document.getElementById('sidebar').classList.contains('open');const searchOpen=!results.hidden;results.hidden=true;closeMenu();if(menuOpen)document.getElementById('menu-toggle').focus();else if(searchOpen)search.focus();}});
  document.addEventListener('click',e=>{if(!e.target.closest('.search-results,.search-label'))results.hidden=true;const link=e.target.closest('a[href]');if(link&&/^https?:/.test(link.getAttribute('href'))){link.target='_blank';link.rel='noopener noreferrer';}});
  function renderSearch(){
    const query=search.value.trim();results.replaceChildren();
    if(!query){results.hidden=true;return;}
    const matches=searchIndex.map(d=>({...d,pos:d.text.toLocaleLowerCase().indexOf(query.toLocaleLowerCase())})).filter(d=>d.pos>=0);
    const summary=document.createElement('p');summary.textContent=`${matches.length} 篇原文含有“${query}”。打开后定位到首个匹配段落。`;results.append(summary);
    matches.forEach(d=>{const a=document.createElement('a');a.href='#doc-'+d.id;
      const strong=document.createElement('strong');strong.textContent=d.label;
      const p=document.createElement('p');p.textContent='…'+d.text.slice(Math.max(0,d.pos-36),d.pos+110)+'…';a.append(strong,p);
      a.addEventListener('click',()=>{requestAnimationFrame(()=>{route();setTimeout(()=>{
        const paragraphs=[...document.querySelectorAll(`#doc-${d.id} .original-body p, #doc-${d.id} .original-body td, #doc-${d.id} .original-body li, #doc-${d.id} .original-body h2`)];
        const first=paragraphs.find(p=>p.textContent.toLocaleLowerCase().includes(query.toLocaleLowerCase()));
        if(first){first.scrollIntoView({block:'center',behavior:'instant'});if(!window.matchMedia('(prefers-reduced-motion: reduce)').matches)first.animate([{background:getComputedStyle(document.documentElement).getPropertyValue('--hl-mark').trim()||'#ffeb94'},{background:'transparent'}],{duration:1500});}
      },60);});});results.append(a);});results.hidden=false;
  }
  search.addEventListener('input',renderSearch);search.addEventListener('focus',()=>{if(search.value.trim())renderSearch();});
  route();
})();
