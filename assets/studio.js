(function(K){
'use strict';
const $=q=>document.querySelector(q), $$=q=>[...document.querySelectorAll(q)];
const icon=id=>'<svg aria-hidden="true"><use href="#'+id+'"/></svg>';
const asset=window.localAsset || (url=>url);
const photo=(p,w=600)=>asset(K.src(p.image,w));
const categories=K.cats, products=K.list;
// Fade a dialog (and its backdrop) out instead of letting it vanish.
function softClose(d){
  if(!d.open||d.dataset.closing)return;
  if(!d.animate||matchMedia('(prefers-reduced-motion: reduce)').matches){d.close();return}
  d.dataset.closing='1';d.classList.add('closing');
  const a=d.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateY(12px) scale(.97)'}],{duration:190,easing:'cubic-bezier(.4,0,1,1)',fill:'forwards'});
  a.onfinish=()=>{d.close();a.cancel();delete d.dataset.closing;d.classList.remove('closing')};
}
function softDialog(d){
  d.addEventListener('cancel',e=>{e.preventDefault();softClose(d)});
  d.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();softClose(d)}});
  d.addEventListener('click',e=>{if(e.target===d)softClose(d)});
}

const gallery=$('#gallery');
const food={fries:'fries-closeup',vegetables:'table-vegetables',fruits:'table-fruits',seafood:'table-shrimp',sauces:'table-sauces',pickles:'table-pickles'};
gallery.innerHTML=categories.map(c=>{
  const ps=products.filter(p=>p.cat===c.id);
  const sizes=[...new Set(ps.flatMap(p=>p.variants.map(v=>v.unit_kg)))].sort((a,b)=>a-b)
    .map(n=>n<1?n*1000+' g':n+' kg').join(' / ');
  return '<button data-cat="'+c.id+'"><img src="'+asset('assets/img/food/'+food[c.id]+'.webp')+'" alt=""><span class="caption"><b>'+c.en+'</b><small>'+ps.length+' products<span class="sizes"> · '+sizes+'</span></small><i>'+icon('east')+'</i></span></button>';
}).join('');
const calm=matchMedia('(prefers-reduced-motion: reduce)');
function closeMenu(){
  document.body.classList.remove('menu');
  $('#burger').setAttribute('aria-expanded','false');
}
$('#burger').onclick=()=>$('#burger').setAttribute('aria-expanded',document.body.classList.toggle('menu'));
document.addEventListener('click',e=>{
  if(!e.target.closest('#burger'))closeMenu();
  if(e.target.closest('a[href="#range"]'))overview();
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape')closeMenu();
  if(e.key==='/'&&!/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)&&!$('#detail').open){e.preventDefault();$('#search').click()}
});
document.addEventListener('focusin',e=>{if(!e.target.closest('header'))closeMenu()});
// The category grid stays mounted at its original scroll position. The new
// surface is the destination from the first frame, including the real photo.
const inventory=$('#inventory'),panel=$('.range-panel'),body=$('.range-body');
const scene=$('#scene'),art=$('#scene img'),title=$('#rangeTitle');
let origin=null, motion=null;
function clearMotion(){
  if(!motion)return;
  const animations=motion.animations;
  motion=null;
  animations.forEach(a=>a.cancel());
}
function overview(){
  clearMotion();
  if(inventory.open)inventory.close();
  inventory.hidden=true;
  origin=null;
}
function reveal(reverse=false){
  const finish=()=>{if(reverse)overview();else clearMotion()};
  if(calm.matches||!panel.animate){finish();return}
  const dest=panel.getBoundingClientRect();
  const card=origin?.getBoundingClientRect?.();
  const canExpand=card&&card.width>0&&card.bottom>0&&card.top<innerHeight&&dest.height>0;
  const duration=canExpand?(reverse?520:475):(reverse?300:245);
  // Closing plays the keyframes backwards with its own curve, so it glides
  // into the card at a steady pace instead of crawling for the last frames.
  const easing=reverse?'cubic-bezier(.45,0,.2,1)':'cubic-bezier(.28,.04,.14,1)';
  const animations=[];
  const options={duration,fill:'both',easing};
  const run=(node,first,last)=>animations.push(node.animate(reverse?[last,first]:[first,last],options));
  const state=motion={animations,reverse};
  if(canExpand){
    const W=dest.width,H=dest.height,B=scene.offsetHeight;
    // Uniform scale preserves the photo's proportions. The crop opens downward
    // while the catalogue follows the bottom of the photograph.
    const k=Math.max(card.width/W,card.height/H);
    const startH=card.height/k, pad=Math.max(0,(W-card.width/k)/2);
    const x=card.left+card.width/2-dest.left-W/2, y=card.top-dest.top;
    const thumb=origin.querySelector('img');
    const zoom=thumb.getBoundingClientRect().width/card.width;
    const ratio=thumb.naturalWidth/(thumb.naturalHeight||1)||1.5;
    const photoH=W/ratio;
    const scale=zoom*Math.max(card.width/k/W,startH/photoH);
    const shift=startH-B;
    run(panel,{
      transform:'translate3d('+x+'px,'+y+'px,0) scale('+k+')',
      clipPath:'inset(0px '+pad+'px '+Math.max(0,H-startH)+'px '+pad+'px round '+16/k+'px)'
    },{
      transform:'translate3d(0,0,0) scale(1)',
      clipPath:'inset(0px 0px 0px 0px round '+getComputedStyle(panel).borderTopLeftRadius+')'
    });
    run(art,{transform:'translate3d(0,'+(shift/2)+'px,0) translateY(-50%) scale('+scale+')'},
      {transform:'translate3d(0,0,0) translateY(-50%) scale(1)'});
    run(body,{transform:'translate3d(0,'+shift+'px,0)'},{transform:'translate3d(0,0,0)'});
    // Align the category name with the existing caption, then carry it into
    // the banner. Use its measured size to account for web font fallbacks.
    const label=origin.querySelector('.caption b').getBoundingClientRect();
    const destTitle=title.getBoundingClientRect();
    const tx=pad+(label.left-card.left)/k-(destTitle.left-dest.left);
    const ty=(label.top+label.height/2-card.top)/k-(destTitle.top+destTitle.height/2-dest.top);
    const textScale=label.height/(k*destTitle.height);
    run(title,{transform:'translate3d('+tx+'px,'+ty+'px,0) scale('+textScale+')'},
              {transform:'translate3d(0,0,0) scale(1)'});
    run($('.back'),{opacity:0},{opacity:1});
    run($('#exitRange'),{opacity:0},{opacity:1});
  }else{
    run(panel,{transform:'translateY(24px) scale(.98)',opacity:0},{transform:'none',opacity:1});
  }
  run($('.range-shade'),{opacity:0},{opacity:1});
  // Cross-fade onto the real card for the last stretch so there is no snap
  // when the dialog is removed.
  if(reverse&&canExpand)animations.push(panel.animate([{opacity:1},{opacity:1,offset:.8},{opacity:0}],{duration,fill:'both',easing:'linear'}));
  // Align every layer to the same document clock, even on a slow decode.
  const clock=document.timeline?.currentTime;
  if(clock!=null)animations.forEach(a=>a.startTime=clock);
  animations[0].onfinish=()=>{if(motion===state)finish()};
}
function dismiss(){
  if(!inventory.open)return;
  if(motion?.reverse)return;
  if(motion){
    motion.reverse=true;
    const active=motion;
    active.animations[0].onfinish=()=>{if(motion===active)overview()};
    active.animations.forEach(a=>{a.reverse();a.updatePlaybackRate?.(-.82)});
  }else reveal(true);
}
$('.back').onclick=dismiss;
$('#exitRange').onclick=dismiss;
inventory.addEventListener('cancel',e=>{e.preventDefault();dismiss()});
inventory.addEventListener('click',e=>{if(e.target===inventory)dismiss()});
window.addEventListener?.('resize',()=>{
  if(motion?.reverse)overview();else clearMotion();
});
function selectCategory(b,id){
  origin=id==='all'?null:b;
  browse(id);
}
const warmed=new Map();
function warm(id){
  if(warmed.has(id)||navigator.connection?.saveData)return;
  const images=products.filter(p=>p.cat===id).slice(0,4).map(p=>{
    const im=new Image();im.src=photo(p.variants[0]);im.decode?.().catch(()=>{});return im;
  });
  warmed.set(id,images);
}
for(const event of ['pointerover','focusin','touchstart'])gallery.addEventListener(event,e=>{
  const b=e.target.closest('[data-cat]');if(b)warm(b.dataset.cat);
},{passive:true});
gallery.onclick=e=>{
  const b=e.target.closest('[data-cat]');
  if(b)selectCategory(b,b.dataset.cat);
};
// Intro cards: scroll to the matching category card, then open it from there.
$('.film').onclick=e=>{
  const hit=e.target.closest('[data-cat]');
  if(!hit)return;
  const b=gallery.querySelector('[data-cat="'+hit.dataset.cat+'"]'),start=performance.now();
  warm(hit.dataset.cat);
  b.scrollIntoView({block:'center',behavior:calm.matches?'instant':'smooth'});
  let y=NaN,still=0;
  (function settle(now){
    const top=b.getBoundingClientRect().top;
    still=Math.abs(top-y)<.5?still+1:0;y=top;
    if((still>5&&now-start>250)||now-start>1800)b.click();
    else requestAnimationFrame(settle);
  })(start);
};
$('#all').onclick=e=>selectCategory($('#all'),'all');
let current='fries', limit=8;
const q=$('#q'),size=$('#size');
const weight=v=>v.unit_kg<1?v.unit_kg*1000+' g':v.unit_kg+' kg';
const weights=[...new Set(products.flatMap(p=>p.variants.map(v=>v.unit_kg)))].sort((a,b)=>a-b);
weights.forEach(n=>size.add(new Option(weight({unit_kg:n}),n)));
function clean(s){return s.toLowerCase().replace(/[×]/g,'x').replace(/[^a-z0-9]+/g,'')}
function matches(p,v){
  const hay=clean([p.en,K.cat(p.cat).en,v.origin,v.sku,v.label,v.pack,v.storage,v.desc_en].join(' '));
  const exact=K.products[q.value.trim().toUpperCase()];
  if(exact && v.sku!==q.value.trim().toUpperCase())return false;
  return (!size.value||Number(size.value)===v.unit_kg)&&q.value.trim().split(/\s+/).every(word=>hay.includes(clean(word)));
}
function render(){
  const found=products.filter(p=>(current==='all'||p.cat===current)&&p.variants.some(v=>matches(p,v)));
  $('#rangeTitle').textContent=current==='all'?'All products':K.cat(current).en;

  $('#counts').textContent=found.length+' product'+(found.length===1?'':'s');
  $('#clear').hidden=!(size.value||q.value);
  $('#results').innerHTML=found.slice(0,limit).map((p,index)=>{
    const vs=p.variants.filter(v=>matches(p,v)), v=vs[0];
    const packs=[...new Set(vs.map(t=>t.pack))].join('  ·  ');
    return '<button class="tile" data-pid="'+p.id+'" data-sku="'+v.sku+'"><div class="pack"><img decoding="async" loading="'+(index<4?'eager':'lazy')+'" src="'+photo(v)+'" alt=""><b>'+icon('plus')+'</b></div><small>'+p.origin.join(', ')+'</small><strong>'+p.en+'</strong><span>'+packs+'</span></button>';
  }).join('')||'<div class="none">No products match these filters. Try a different size or product name.</div>';
  $('#more').hidden=found.length<=limit;
}
function browse(id,focus=false){
  if(inventory.open){
    if(focus)q.focus({preventScroll:true});
    return;
  }
  clearMotion();
  scene.classList.toggle('plain-title',id==='all');
  panel.classList.toggle('short-range',id!=='all'&&products.filter(p=>p.cat===id).length<=4);
  if(id!=='all')art.src=asset('assets/img/food/'+food[id]+'.webp');
  current=id;limit=8;q.value='';size.value='';render();
  inventory.hidden=false;
  inventory.showModal();
  body.scrollTop=0;
  if(focus)q.focus({preventScroll:true});
  reveal();
}
$('#search').onclick=()=>{origin=null;browse('all',true)};

$('#clear').onclick=()=>{size.value='';q.value='';limit=8;render()};
q.oninput=()=>{limit=8;render()};
size.onchange=()=>{limit=8;render()};
$('#more').onclick=()=>{const n=limit;limit+=8;render();$$('.tile')[n]?.focus({preventScroll:true})};
// Specification sheets: a small categorised window instead of a native select.
const specPicker=$('#specPicker'),specList=$('#specList'),specTabs=$('#specTabs'),specQuery=$('#specQuery');
const specItems=categories.map(c=>({c,items:products.concat(K.extraSpecs).filter(p=>p.cat===c.id).map(p=>{
  const real=K.byId(p.id), file=real?K.spec(real):'assets/docs/specs/'+p.id+'.pdf';
  return {p:real||p,file,img:real?photo(real.variants[0]):''};
})}));
const specTotal=specItems.reduce((n,g)=>n+g.items.filter(i=>i.file).length,0);
specTabs.innerHTML=categories.map(c=>'<button type="button" data-tab="'+c.id+'">'+c.en+'</button>').join('');
function listSpecs(){
  const terms=specQuery.value.trim().split(/\s+/).map(clean).filter(Boolean);
  let shown=0;
  specList.innerHTML=specItems.map(({c,items})=>{
    const hits=items.filter(({p})=>terms.every(t=>clean(p.en+' '+c.en).includes(t)));
    shown+=hits.length;
    if(!hits.length)return '';
    return '<section class="specGroup" data-group="'+c.id+'"><h3>'+c.en+'<small>'+hits.length+'</small></h3>'+hits.map(({p,file,img})=>
      (file?'<a class="specRow" href="'+asset(file)+'" target="_blank" rel="noopener">':'<button type="button" class="specRow" data-request="'+p.id+'">')+
      '<span class="specThumb">'+(img?'<img src="'+img+'" alt="" loading="lazy" decoding="async">':'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 2h9l5 5v15H6zM14 2v6h6M9 13h8M9 17h6"/></svg>')+'</span>'+
      '<span class="specName"><strong>'+p.en+'</strong><small>'+(file?'PDF specification':'Available on request')+'</small></span>'+
      '<span class="specAct">'+(file?'Open '+icon('out'):'Request '+icon('east'))+'</span>'+(file?'</a>':'</button>')).join('')+'</section>';
  }).join('')||'<p class="specNone">No products match. Try another name.</p>';
  $('#specCount').textContent=terms.length?shown+' result'+(shown===1?'':'s'):specTotal+' sheets ready to open';
  $$('#specTabs button').forEach(b=>b.disabled=!specList.querySelector('[data-group="'+b.dataset.tab+'"]'));
  markTab();
}
function markTab(instant=false){
  const top=specList.getBoundingClientRect().top+8;
  let active=null;
  for(const g of specList.querySelectorAll('.specGroup'))if(g.getBoundingClientRect().top<=top+24)active=g.dataset.group;
  active=active||specList.querySelector('.specGroup')?.dataset.group;
  $$('#specTabs button').forEach(b=>{
    const on=b.dataset.tab===active;
    if(on&&b.getAttribute('aria-current')!=='true'){if(instant)specTabs.scrollLeft=0;else specTabs.scrollTo({left:b.offsetLeft-specTabs.clientWidth/2+b.offsetWidth/2,behavior:'smooth'})}
    b.setAttribute('aria-current',on);
  });
}
let specTick=false;
specList.addEventListener('scroll',()=>{if(!specTick){specTick=true;requestAnimationFrame(()=>{specTick=false;markTab()})}},{passive:true});
specTabs.onclick=e=>{
  const b=e.target.closest('[data-tab]');if(!b)return;
  const g=specList.querySelector('[data-group="'+b.dataset.tab+'"]');
  if(g)specList.scrollTo({top:g.offsetTop,behavior:calm.matches?'auto':'smooth'});
};
specQuery.oninput=()=>{listSpecs();specList.scrollTop=0};
specList.onclick=e=>{
  const r=e.target.closest('[data-request]');
  if(r){closeSpecs(true);request(K.byId(r.dataset.request),null,true)}
};
// Build the list once, ahead of time, and decode its thumbnails before the
// window is opened, so opening it is only a cheap transform/opacity animation.
listSpecs();
let specWarm=false;
function warmSpecs(){
  if(specWarm)return;specWarm=true;
  for(const im of specList.querySelectorAll('img')){im.loading='eager';im.decode?.().catch(()=>{})}
}
(window.requestIdleCallback||(f=>setTimeout(f,1500)))(warmSpecs);
for(const ev of ['pointerenter','focus','touchstart'])$('#specOpen').addEventListener(ev,warmSpecs,{passive:true});
function openSpecs(from){
  warmSpecs();
  if(specQuery.value){specQuery.value='';listSpecs()}
  specPicker.showModal();specList.scrollTop=0;markTab(true);
  if(calm.matches||!specPicker.animate)return;
  const ease='cubic-bezier(.2,.8,.2,1)';
  specPicker.animate([{opacity:0,transform:'translateY(18px) scale(.96)'},{opacity:1,transform:'none'}],{duration:320,easing:ease});
  [...specList.querySelectorAll('.specRow')].slice(0,6).forEach((row,i)=>row.animate(
    [{opacity:0,transform:'translateY(10px)'},{opacity:1,transform:'none'}],{duration:280,delay:60+i*28,easing:ease,fill:'backwards'}));
}
const closeSpecs=(now=false)=>now?specPicker.close():softClose(specPicker);
$('#specOpen').onclick=e=>openSpecs(e.currentTarget);
$('#specClose').onclick=()=>closeSpecs();
softDialog(specPicker);
const dlg=$('#detail');
$('.close').onclick=()=>softClose(dlg);
softDialog(dlg);
$('#results').onclick=e=>{
  const b=e.target.closest('[data-pid]');
  if(b&&!motion?.reverse){clearMotion();showProduct(K.byId(b.dataset.pid),b.dataset.sku);}
};
function showProduct(p,sku){
  const file=K.spec(p),sheet=K.sheet[p.id];
  const multi=p.variants.length>1;
  let selected=$('[name=container]').value||'20';
  const valid=n=>Number.isSafeInteger(n)&&n>0;
  let loads=Number($('[name=loads]').value);
  if(!valid(loads))loads=1;
  const packLabel=v=>v.label?v.label.split(' · ')[0]:v.pack;
  $('#item').innerHTML='<div class="visual"><div class="picture"><img alt="'+p.en+'"></div><a class="photo-link" id="packphoto" target="_blank" rel="noopener">View pack photo '+icon('out')+'</a></div>'+
    '<div class="facts"><p class="eyeline">'+K.cat(p.cat).en+'</p><h2 id="detailName">'+p.en+'</h2>'+
    '<div class="keyfacts"></div>'+
    (multi?'<div class="varhead"><strong>'+(p.variants[0].label?(p.variants[0].label.startsWith('Grade')?'Grade':'Size'):'Carton pack')+'</strong><small id="itemcode"></small></div><div class="variants">'+p.variants.map(v=>'<button>'+packLabel(v)+'</button>').join('')+'</div>':'<small id="itemcode"></small>')+
    '<dl></dl><div id="shipping"></div><div class="detail-actions"><button class="pill" id="ask">Enquire about this product '+icon('east')+'</button><a class="plain" id="specfile">Specification '+icon('out')+'</a></div></div>';
  const glyphs=['<path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.6"/>','<path d="M12 2v20M3 7l18 10M3 17 21 7M9 4l3 3 3-3M9 20l3-3 3 3"/>','<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'];
  const view=v=>{
    $('#itemcode').textContent=v.sku;
    const cold=v.storage==='Frozen';
    $('.keyfacts').innerHTML=[['Origin',v.origin],['Storage',cold?'−18 °C or below':v.storage],['Shelf life',K.shelf(p)]].map(([label,value],i)=>'<div><svg viewBox="0 0 24 24" aria-hidden="true">'+(i===1&&!cold?'<path d="M3 11l9-8 9 8M5 10v11h14V10M10 21v-7h4v7"/>':glyphs[i])+'</svg><small>'+label+'</small><strong>'+value+'</strong></div>').join('');
    $$('.variants button').forEach((b,i)=>b.setAttribute('aria-pressed',p.variants[i]===v));
    $('.picture img').src=photo(v,1200);$('#packphoto').href=photo(v,1200);
    const rows=[['Carton pack',v.pack],['Packaging',v.packaging],['Weight · net / gross',v.net_carton_kg+' / '+v.gross_carton_kg+' kg'],['Ingredients',sheet?.ing?.en],['Certifications',sheet?.certs?.join(' · ')]];
    $('.facts dl').innerHTML=rows.filter(r=>r[1]).map(([k,val])=>'<div><dt>'+k+'</dt><dd>'+val+'</dd></div>').join('');
    const l=$('#specfile');
    if(file){l.href=asset(file);l.target='_blank';l.rel='noopener'}
    else{l.href='#contact';l.textContent='Request specification';l.onclick=e=>{e.preventDefault();request(p,v,true)}}
    const shipping=$('#shipping');
    shipping.innerHTML='<div class="sizes-row" role="group" aria-label="Container size"><button type="button" data-ft="20">20 ft container</button><button type="button" data-ft="40">40 ft container</button></div>'+
      '<div class="load-count"><label for="packLoads">Number of loads</label><div class="counter"><button type="button" id="less" aria-label="Remove one load">−</button><input id="packLoads" type="number" min="1" step="1" inputmode="numeric" required><button type="button" id="plusLoad" aria-label="Add one load">+</button></div></div><p id="load" aria-live="polite"></p>';
    const input=$('#packLoads');
    input.value=String(loads);
    function update(){
      const n=Number(input.value);
      const ok=valid(n);
      if(ok)loads=n;
      $('#less').disabled=!ok||n<=1;
      $('#plusLoad').disabled=ok&&!valid(n+1);
      const capacity=selected==='40'&&v.unit_kg===2.5&&v.per_carton===4;
      $('#load').textContent=!ok?'Enter a whole number of loads starting at 1.':capacity?(2000*n).toLocaleString('en-US')+' cartons · '+(20*n).toLocaleString('en-US')+' t net in total':'';
    }
    function choose(ft){
      selected=ft;
      $$('#shipping [data-ft]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.ft===ft));
      update();
    }
    $$('#shipping [data-ft]').forEach(b=>b.onclick=()=>choose(b.dataset.ft));
    input.oninput=update;
    $('#less').onclick=()=>{input.value=String(Math.max(1,loads-1));update()};
    $('#plusLoad').onclick=()=>{input.value=String(valid(Number(input.value))?loads+1:1);update()};
    choose(selected);
    $('#ask').innerHTML='Enquire about this pack · '+v.sku+' '+icon('east');
    $('#ask').onclick=()=>{
      update();
      if(!valid(Number(input.value))){input.focus();return}
      $('[name=container]').value=selected;
      $('[name=loads]').value=String(loads);
      request(p,v);
    };
  };
  $$('.variants button').forEach((b,i)=>b.onclick=()=>view(p.variants[i]));
  view(p.variants.find(v=>v.sku===sku)||p.variants[0]);
  dlg.showModal();dlg.scrollTop=0;
}
const form=$('#enquiry'), messages=new Map();
const picker=$('#skuPicker'), rows=$('#skuRows'), search=$('#skuQuery');
const packs=products.flatMap(p=>p.variants.map(v=>({p,v})));
const describe=(p,v)=>[p.en,v?.sku,v?.label,v?.pack].filter(Boolean).join(' · ');
const selection=cat=>[...messages.values()].filter(m=>m.cat===cat);
let category,draft,visiblePacks;
$('#lines').innerHTML=categories.map(c=>'<button type="button" data-pick="'+c.id+'" aria-haspopup="dialog">'+c.en+'<b>+</b></button>').join('');
// Specification requests are also written into the message, above anything the visitor typed.
let specNote='';
function writeSpecNote(){
  const box=form.elements.notes, asked=[...messages.values()].filter(m=>m.spec).map(m=>m.name);
  const next=!asked.length?'':'I am requesting the specifications for the following product'+(asked.length>1?'s:\n- '+asked.join('\n- '):': '+asked[0]);
  if(next===specNote)return;
  if(specNote&&box.value.includes(specNote))box.value=box.value.replace(specNote,()=>next).trim();
  else if(next.length>specNote.length)box.value=(next+'\n\n'+box.value).trim();
  specNote=next;
}
// Container size and loads only matter once a pack is being enquired about.
const onlySpecs=()=>messages.size>0&&[...messages.values()].every(m=>m.spec&&!m.enquiry);
function updateItems(){
  writeSpecNote();
  const optional=onlySpecs();
  for(const name of ['container','loads'])form.elements[name].required=!optional;
  $$('#enquiry .opt').forEach(o=>o.hidden=!optional);
  $$('#lines button').forEach(b=>{
    const n=selection(b.dataset.pick).length;
    b.classList.toggle('picked',!!n);
    b.querySelector('b').textContent=n||'+';
    b.setAttribute('aria-label',K.cat(b.dataset.pick).en+(n?', '+n+' selected, edit':', choose packs'));
  });
  const box=$('#chosen');
  box.replaceChildren();
  if(!messages.size)return;
  const summary=document.createElement('details');
  summary.open=messages.size===1;
  summary.innerHTML='<summary>'+messages.size+' selected '+(messages.size===1?'item':'items')+' '+icon('plus')+'</summary>';
  for(const [key,msg] of messages){
    const row=document.createElement('div'), remove=document.createElement('button');
    row.textContent=msg.line;
    remove.type='button';remove.innerHTML=icon('cross');remove.setAttribute('aria-label','Remove '+msg.line);
    remove.onclick=()=>{messages.delete(key);updateItems();if(box.firstChild)box.firstChild.open=true};
    row.append(remove);summary.append(row);
  }
  box.append(summary);
}
function updateCount(){
  $('#skuCount').textContent=draft.size+' selected';
  $('#skuClear').disabled=!draft.size;
  const all=$('#skuAll');
  all.disabled=visiblePacks.every(({v})=>draft.has(v.sku));
  all.textContent=!visiblePacks.length?'No results':all.disabled?'All '+visiblePacks.length+' selected':
    (search.value.trim()?'Select matches':'Select all')+' ('+visiblePacks.length+')';
}
function listPacks(){
  const terms=search.value.trim().toLowerCase().split(/\s+/).map(clean);
  const exact=K.products[search.value.trim().toUpperCase()];
  visiblePacks=packs.filter(({p,v})=>p.cat===category&&(!exact||v.sku===search.value.trim().toUpperCase())&&terms.every(t=>clean(describe(p,v)+' '+v.origin+' '+v.packaging).includes(t)));
  rows.innerHTML=visiblePacks.map(({p,v})=>'<label class="skuRow"><input type="checkbox" value="'+v.sku+'" '+(draft.has(v.sku)?'checked':'')+'><img src="'+photo(v)+'" alt="" loading="lazy"><span><strong>'+p.en+'</strong><small>'+[v.label,v.pack].filter(Boolean).join(' · ')+'</small><code>'+v.sku+'</code></span></label>').join('')||'<p>No matching packs. Try another name or code.</p>';
  rows.scrollTop=0;updateCount();
}
$('#lines').onclick=e=>{
  const button=e.target.closest('[data-pick]');if(!button)return;
  category=button.dataset.pick;
  draft=new Set(selection(category).map(m=>m.sku).filter(Boolean));
  $('#skuTitle').textContent=K.cat(category).en;
  search.value='';listPacks();picker.showModal();
  if(picker.animate&&!matchMedia('(prefers-reduced-motion: reduce)').matches){
    const from=button.getBoundingClientRect(), to=picker.getBoundingClientRect();
    const x=(from.left+from.width/2-to.left-to.width/2)*.32;
    const y=(from.top+from.height/2-to.top-to.height/2)*.32;
    const ease='cubic-bezier(.18,.85,.24,1)';
    picker.animate([{opacity:0,transform:'translate('+x+'px,'+y+'px) scale(.76)',borderRadius:'50px'},
      {opacity:1,offset:.42},{opacity:1,transform:'none',borderRadius:'24px'}],{duration:470,easing:ease});
    [...rows.children].slice(0,7).forEach((row,i)=>row.animate([
      {opacity:0,transform:'translateY(24px) scale(.97)'},{opacity:1,transform:'none'}
    ],{duration:360,delay:95+i*38,easing:ease,fill:'backwards'}));
  }
};
rows.onchange=e=>{
  const input=e.target;
  if(input.checked)draft.add(input.value);else draft.delete(input.value);
  updateCount();
};
search.oninput=listPacks;
$('#skuAll').onclick=()=>{
  for(const {v} of visiblePacks)draft.add(v.sku);
  for(const input of rows.querySelectorAll('input'))input.checked=true;
  updateCount();
};
$('#skuClear').onclick=()=>{draft.clear();search.value='';listPacks()};
$('#skuCancel').onclick=()=>softClose(picker);
softDialog(picker);
$('#skuApply').onclick=()=>{
  for(const [key,m] of messages)if(m.cat===category&&m.sku&&!draft.has(m.sku))messages.delete(key);
  for(const {p,v} of packs)if(p.cat===category&&draft.has(v.sku)&&!messages.has(v.sku)){
    messages.set(v.sku,{line:describe(p,v),sku:v.sku,cat:p.cat,enquiry:true});
  }
  $('#line-error').textContent='';$('#feedback').textContent='';
  updateItems();softClose(picker);
};
function request(p,v,specOnly=false){
  if(dlg.open)dlg.close();
  if(inventory.open)overview();
  const key=v?.sku||p.id+'-spec';
  const before=messages.get(key), spec=specOnly||before?.spec, enquiry=!specOnly||before?.enquiry;
  const line=(spec&&!enquiry?'Specification for ':'')+describe(p,v);
  $('#feedback').textContent='';$('#line-error').textContent='';
  messages.set(key,{line,name:describe(p,v),sku:v?.sku,cat:p.cat,spec,enquiry});
  updateItems();$('#contact').scrollIntoView();
}
form.addEventListener('input',()=>{if($('#feedback').dataset.state==='sent')$('#feedback').textContent=''});
form.onsubmit=async e=>{
  e.preventDefault();
  const data=Object.fromEntries(new FormData(form)), feedback=$('#feedback'), btn=form.querySelector('[type=submit]');
  if(data.website||btn.disabled)return;
  const lines=categories.filter(c=>selection(c.id).length).map(c=>
    c.en+' ('+selection(c.id).map(m=>m.line).join('; ')+')');
  if(!lines.length){
    $('#line-error').textContent='Choose a category and select at least one pack.';
    $('#lines button').focus();return
  }
  $('#line-error').textContent='';
  const n=Number(data.loads);
  const skipLoads=onlySpecs()&&!data.container;
  if(!skipLoads&&(!['20','40'].includes(data.container)||!Number.isSafeInteger(n)||n<1)){
    feedback.textContent='Select 20 ft or 40 ft and enter a whole number of containers.';return;
  }
  data.volume=skipLoads?'':n+' × '+data.container+' ft full container'+(n===1?'':'s');
  const ref='ENQ-'+Date.now().toString(36).toUpperCase();
  btn.disabled=true;feedback.dataset.state='sending';feedback.innerHTML='Sending your enquiry…<i class="sendbar" aria-hidden="true"></i>';
  try{
    await K.send({customer:{...data,name:data.person},reference:ref,replyTo:data.email,_subject:'Koot trade enquiry '+ref,productLines:lines,notes:data.notes});
    form.reset();form.querySelector("details").open=false;messages.clear();updateItems();feedback.dataset.state='sent';feedback.innerHTML='<strong>Thank you for your interest in Koot.</strong>We have received your enquiry and will get back to you as soon as possible. Your reference is '+ref+'.';
    feedback.scrollIntoView({block:'nearest'});
  }catch{
    feedback.dataset.state='error';feedback.textContent='We couldn’t confirm delivery. Please contact sales@koot.ae and quote '+ref+'. Your details are still here.';
  }finally{btn.disabled=false}
};
const wanted=K.byId(new URLSearchParams(location.search).get('product'));
if(wanted)showProduct(wanted);
})(window.KOOT);

// Motion is an enhancement. Content remains visible without these observers.
(()=>{
  const header=document.querySelector('header');
  const links=[...document.querySelectorAll('#navigation a')];
  const sections=links.map(link=>document.querySelector(link.hash));
  const reduce=matchMedia('(prefers-reduced-motion: reduce)');
  if(!links.length)return;
  let ticking=false;
  function updateHeader(){
    ticking=false;
    header.classList.toggle('scrolled',scrollY>8);
    const edge=header.offsetHeight+Math.min(150,innerHeight*.2);
    let active=-1;
    sections.forEach((el,i)=>{
      const r=el.getBoundingClientRect();
      if(r.top<=edge&&r.bottom>edge)active=i;
    });
    links.forEach((a,i)=>{
      if(i===active)a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  function refresh(){
    if(!ticking){ticking=true;requestAnimationFrame(updateHeader)}
  }
  window.addEventListener('scroll',refresh,{passive:true});
  window.addEventListener('resize',refresh);
  updateHeader();
  if(reduce.matches)return;
  const gallery=document.querySelector('#gallery');
  if('IntersectionObserver' in window){
    const observer=new IntersectionObserver(entries=>{
      for(const entry of entries)if(entry.isIntersecting){
        entry.target.classList.add('onstage');
        observer.unobserve(entry.target);
      }
    },{threshold:0,rootMargin:'0px 0px 40px 0px'});
    [...gallery.children].forEach((el,i)=>{
      const cols=innerWidth<=890?2:3;
      el.style.setProperty('--lag',((i%cols)*65)+'ms');
      observer.observe(el);
    });
    document.querySelectorAll('.dl-card').forEach((el,i)=>el.style.setProperty('--lag',(i*90)+'ms'));
    document.querySelectorAll('.about-head,.journey article,.proof li,.team article,#downloads .dl-head,#downloads .dl-card,.write>div,.write form').forEach(el=>observer.observe(el));
  }
  const item=document.querySelector('#item');
  item.addEventListener('click',e=>{
    if(!e.target.closest('.variants button'))return;
    const image=item.querySelector('.picture img');
    image.classList.remove('changed');
    requestAnimationFrame(()=>requestAnimationFrame(()=>image.classList.add('changed')));
  });
})();
