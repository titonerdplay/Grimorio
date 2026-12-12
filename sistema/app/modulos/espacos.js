/* ESPAÇOS — seletor "tipo perfis da Netflix / Nintendo Switch" (Grimório / Editor de vídeo / Navegador / futuro Editor de foto).
   Módulo independente: não altera 01_base.js. Para trocar de espaço, SEGURE o logo (HOLD ms). */
(()=>{
const HOLD=600;   // ← tempo de segurar o logo, em milissegundos (600 = 0,6 s)
let ESPACO='grimorio',VTAB='projetos',VPROJ=null,hint=false,lastTab='Galeria';
const ESP=[
 {id:'grimorio',ic:'📖',n:'Grimório',d:'Galeria, notas, alarmes e tudo de sempre',g:'linear-gradient(155deg,#3ddc97,#0d5c47 70%)'},
 {id:'video',ic:'🎬',n:'Editor de vídeo',d:'Linha do tempo, textos, adesivos e exportação',g:'linear-gradient(155deg,#b88cff,#4a2a8f 70%)'},
 {id:'nav',ic:'🌐',n:'Navegador',d:'Sites e contas separados por perfil',g:'linear-gradient(155deg,#ffb54a,#8a4a05 70%)'},
 {id:'foto',ic:'🖼️',n:'Editor de foto',d:'Em breve',g:'linear-gradient(155deg,#5ab8ff,#1d4a7a 70%)',off:true}
];
const css=document.createElement('style');
css.textContent=`
.logo.holdable{position:relative;transition:transform .25s cubic-bezier(.2,1.4,.4,1),box-shadow .25s}
.logo.holdable.holding{transform:scale(1.06);box-shadow:0 0 16px color-mix(in srgb,var(--ac) 70%,transparent)}
.logo.holdable.back{animation:holdBack .35s ease}
@keyframes holdBack{0%{transform:scale(1.06)}40%{transform:scale(.95)}100%{transform:scale(1)}}
.holdRing{position:absolute;left:0;top:0;pointer-events:none;overflow:visible;z-index:3}
.holdRing rect{fill:none;stroke-linecap:round}
.holdRing .gl{stroke:var(--ac);stroke-width:8;opacity:.28}
.holdRing .ln{stroke:url(#holdGrad);stroke-width:3}
.holdRing.go rect{animation:holdDraw ${HOLD}ms cubic-bezier(.35,0,.25,1) forwards}
@keyframes holdDraw{from{stroke-dashoffset:1}to{stroke-dashoffset:0}}
.holdPulse{position:absolute;inset:-3px;border:3px solid var(--ac);border-radius:16px;pointer-events:none;animation:holdPulse .6s ease-out forwards;z-index:2}
@keyframes holdPulse{from{opacity:.9;transform:scale(1)}to{opacity:0;transform:scale(1.55)}}
.holdSpark{position:absolute;left:50%;top:50%;width:6px;height:6px;margin:-3px;border-radius:50%;background:var(--ac);pointer-events:none;z-index:4;animation:holdSpark .6s ease-out forwards}
@keyframes holdSpark{from{opacity:1;transform:translate(0,0) scale(1)}to{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.2)}}
/* seletor estilo Switch (só transform/opacity: nada de blur nem filter, para não travar) */
.sw{position:fixed;inset:0;z-index:99999;display:none;flex-direction:column;align-items:center;justify-content:center;opacity:0;transition:opacity .22s ease;color:var(--tx);user-select:none;contain:layout paint;
 background:radial-gradient(55% 55% at 50% 42%,color-mix(in srgb,var(--ac) 22%,transparent),transparent),color-mix(in srgb,var(--bg) 93%,#000)}
.sw.show{display:flex}.sw.on{opacity:1}
.swTop{position:absolute;top:22px;left:34px;right:34px;display:flex;justify-content:space-between;align-items:center}
.swTop b{font-size:17px;color:var(--ac);display:flex;align-items:center;gap:10px}
.swClock{font-size:20px;font-variant-numeric:tabular-nums;text-align:right;line-height:1.1}.swClock small{display:block;font-size:12px;color:var(--mu)}
.swRow{display:flex;gap:30px;align-items:center;padding:40px 30px}
.swTile{width:220px;height:300px;position:relative;cursor:pointer;opacity:0;transform:translateY(34px) scale(.86);transition:transform .32s cubic-bezier(.2,1.3,.3,1),opacity .3s;will-change:transform}
.sw.on .swTile{opacity:1;transform:scale(.92)}
.sw.on .swTile:nth-child(2){transition-delay:.05s}.sw.on .swTile:nth-child(3){transition-delay:.1s}
.sw.on .swTile.f{transform:scale(1.13);transition-delay:0s}
.sw .swTile.go{transform:scale(3.4);opacity:0;transition:transform .3s ease-in,opacity .3s;transition-delay:0s}
.swFace{position:absolute;inset:0;border-radius:24px;overflow:hidden;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px;color:#fff}
.swFace:after{content:"";position:absolute;inset:0;background:#000;opacity:.48;transition:opacity .25s;pointer-events:none}
.swTile.f .swFace:after{opacity:0}
.swTile .ei{font-size:76px;line-height:1}
.swTile.f .ei{animation:swFloat 2.2s ease-in-out infinite}
@keyframes swFloat{50%{transform:translateY(-12px)}}
.swTile .nm{font-size:17px;font-weight:700;text-shadow:0 2px 8px #0007;text-align:center;padding:0 10px}
.swTile .here{position:absolute;top:12px;right:12px;font-size:11px;background:#0007;border-radius:20px;padding:3px 9px}
.swRing{position:absolute;inset:-4px;border-radius:28px;overflow:hidden;opacity:0;transition:opacity .25s;box-shadow:0 22px 56px color-mix(in srgb,var(--ac) 45%,transparent)}
.swRing i{position:absolute;left:50%;top:50%;width:440px;height:440px;margin:-220px;background:conic-gradient(var(--ac),#fff,var(--ac),#fff,var(--ac))}
.swTile.f .swRing{opacity:1}.swTile.f .swRing i{animation:swSpin 2.8s linear infinite}
@keyframes swSpin{to{transform:rotate(360deg)}}
.swTile.off .swFace:before{content:"EM BREVE";position:absolute;bottom:14px;font-size:11px;letter-spacing:.14em;background:#0008;border-radius:20px;padding:3px 12px;z-index:2}
.swInfo{text-align:center;min-height:62px}.swInfo h2{margin:0 0 6px;font-size:26px}.swInfo p{margin:0;color:var(--mu)}
.swHint{position:absolute;bottom:26px;display:flex;gap:26px;color:var(--mu);font-size:13px}
.swHint span{display:flex;align-items:center;gap:8px}.swHint kbd{background:var(--gl);border:1px solid var(--bd);border-radius:8px;padding:3px 9px;color:var(--tx)}
/* projetos */
.vpGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(210px,1fr));gap:14px}
.vpCard{padding:12px;cursor:pointer;border-radius:14px;border:1px solid var(--bd);background:var(--gl);transition:transform .18s,border-color .18s}
.vpCard:hover{transform:translateY(-3px);border-color:var(--ac)}
.vpThumb{border-radius:10px;background:#000;display:grid;place-items:center;color:var(--mu);margin:0 auto 8px;height:130px;max-width:100%;overflow:hidden}
.vpThumb img{width:100%;height:100%;object-fit:contain}
.vpNew{display:grid;place-items:center;min-height:190px;border:2px dashed var(--bd);color:var(--mu);font-size:15px;text-align:center}
.vpNew:hover{color:var(--ac)}
`;
document.head.append(css);

const projs=()=>{D.vproj=D.vproj||[];return D.vproj};

/* ---------- troca de espaço ---------- */
function setBody(){document.body.classList.toggle('vedit',ESPACO==='video'&&VTAB==='editor'&&!!VPROJ)}
function trocarEspaco(id){
  if(id===ESPACO)return;
  if(window.EditorVideo)EditorVideo.unmount();
  if(window.Navegador&&Navegador.unmount)Navegador.unmount();
  if(ESPACO==='grimorio'){try{lastTab=tab}catch(e){}}
  ESPACO=id;VTAB=id==='nav'?'sites':'projetos';VPROJ=null;setBody();
  if(id==='grimorio'){try{tab=lastTab||'Galeria'}catch(e){}}
  nav();renderTab(true);
}

/* ---------- seletor: montado uma vez e reaproveitado (abre na hora, sem travar) ---------- */
let SW=null,swKd=null;
function buildSw(){
  if(SW)return SW;
  const o=document.createElement('div');o.className='sw';
  o.innerHTML=`<div class=swTop><b id=swN></b><div class=swClock id=swC></div></div>
   <div class=swRow>${ESP.map((e,i)=>`<div class="swTile ${e.off?'off':''}" data-i=${i}><div class=swRing><i></i></div><div class=swFace style="background:${e.g}"><span class=here></span><div class=ei>${e.ic}</div><div class=nm></div></div></div>`).join('')}</div>
   <div class=swInfo><h2 id=swT></h2><p id=swD></p></div>
   <div class=swHint><span><kbd>←</kbd><kbd>→</kbd> escolher</span><span><kbd>Enter</kbd> entrar</span><span><kbd>Esc</kbd> voltar</span></div>`;
  document.body.append(o);SW=o;return o}
setTimeout(()=>{const o=buildSw();if(o.classList.contains('show'))return;o.classList.add('show');o.style.pointerEvents='none';
  requestAnimationFrame(()=>requestAnimationFrame(()=>{o.style.pointerEvents='';if(!o.classList.contains('on'))o.classList.remove('show')}))},1500);
function seletor(){
  if(window.Navegador&&Navegador.unmount&&ESPACO==='nav')Navegador.unmount();
  const o=buildSw();if(o.classList.contains('show')&&o.classList.contains('on'))return;
  const nome=D.cfg.appName||'Meu Caderno';let f=Math.max(0,ESP.findIndex(e=>e.id===ESPACO)),tm=0;
  const info=e=>e.id==='grimorio'?`${(D.items||[]).length} itens na galeria`:e.id==='video'?`${projs().length} projeto(s)`:e.id==='nav'?`${((D.nav&&D.nav.sites)||[]).length} site(s)`:'Chega depois do editor de vídeo';
  const clock=()=>{const d=new Date();$('#swC',o).innerHTML=`${String(d.getHours()).padStart(2,'0')}:${String(d.getMinutes()).padStart(2,'0')}<small>${d.toLocaleDateString(undefined,{weekday:'long',day:'numeric',month:'long'})}</small>`};
  $('#swN',o).innerHTML=`${AREA.icon?appIconHtml(34,9):''}${E(nome)}`;clock();
  const tiles=$$('.swTile',o);
  tiles.forEach((t,i)=>{const e=ESP[i];t.classList.remove('go','f');$('.nm',t).textContent=e.id==='grimorio'?nome:e.n;$('.here',t).textContent=e.id===ESPACO?'Você está aqui':'';$('.here',t).style.display=e.id===ESPACO?'':'none'});
  const foco=i=>{f=(i+ESP.length)%ESP.length;tiles.forEach((t,k)=>t.classList.toggle('f',k===f));const e=ESP[f];$('#swT',o).textContent=e.id==='grimorio'?nome:e.n;$('#swD',o).textContent=e.d+' · '+info(e)};
  const fim=()=>{clearInterval(tm);removeEventListener('keydown',swKd,true);swKd=null};
  const fechar=()=>{fim();o.classList.remove('on');setTimeout(()=>{o.classList.remove('show');if(ESPACO==='nav')renderTab(false)},230)};
  const entrar=()=>{const e=ESP[f];if(e.off){toast('O editor de foto chega depois do editor de vídeo 🙂');return}
    if(e.id===ESPACO){fechar();return}
    fim();tiles[f].classList.add('go');setTimeout(()=>{o.classList.remove('on','show');trocarEspaco(e.id)},300)};
  swKd=ev=>{if(ev.key==='ArrowRight'){ev.preventDefault();foco(f+1)}else if(ev.key==='ArrowLeft'){ev.preventDefault();foco(f-1)}else if(ev.key==='Enter'){ev.preventDefault();entrar()}else if(ev.key==='Escape'){ev.preventDefault();ev.stopPropagation();fechar()}};
  addEventListener('keydown',swKd,true);tm=setInterval(clock,10000);
  tiles.forEach((t,i)=>{t.onmouseenter=()=>foco(i);t.onclick=()=>{foco(i);entrar()}});
  o.onmousedown=e=>{if(e.target===o||e.target.classList.contains('swRow')||e.target.classList.contains('swInfo'))fechar()};
  foco(f);o.classList.add('show');o.offsetWidth;o.classList.add('on');
}
function aquecer(){
  try{const o=buildSw();o.classList.add('show');o.style.visibility='hidden';requestAnimationFrame(()=>requestAnimationFrame(()=>{o.classList.remove('show');o.style.visibility=''}))}catch(e){}}

/* ---------- gesto: segurar o logo ---------- */
function ligarGesto(logo){
  if(!logo)return;logo.classList.add('holdable');
  let tm=null,ring=null,t0=0,feito=false;
  const brilho=()=>{
    const p=document.createElement('span');p.className='holdPulse';logo.append(p);setTimeout(()=>p.remove(),650);
    for(let i=0;i<10;i++){const s=document.createElement('span'),a=i/10*Math.PI*2,d=34+Math.random()*26;s.className='holdSpark';s.style.setProperty('--dx',Math.cos(a)*d*1.6+'px');s.style.setProperty('--dy',Math.sin(a)*d+'px');logo.append(s);setTimeout(()=>s.remove(),650)}};
  const cancelar=()=>{
    clearTimeout(tm);tm=null;logo.classList.remove('holding');
    if(!ring)return;const r=ring;ring=null;
    const p=Math.min(1,(Date.now()-t0)/HOLD);r.querySelectorAll('rect').forEach(rc=>{rc.style.animation='none';rc.style.strokeDashoffset=1-p});r.getBoundingClientRect();
    r.querySelectorAll('rect').forEach(rc=>{rc.style.transition='stroke-dashoffset .28s ease-in';rc.style.strokeDashoffset=1});
    logo.classList.remove('back');logo.offsetWidth;logo.classList.add('back');setTimeout(()=>{r.remove();logo.classList.remove('back')},400)};
  logo.addEventListener('pointerdown',e=>{
    if(e.button!==0)return;feito=false;t0=Date.now();
    const w=logo.offsetWidth,h=logo.offsetHeight,NS='http://www.w3.org/2000/svg',rc=c=>`<rect class=${c} x="1.5" y="1.5" width="${w-3}" height="${h-3}" rx="14" pathLength="1" stroke-dasharray="1" stroke-dashoffset="1"/>`;
    ring=document.createElementNS(NS,'svg');ring.setAttribute('class','holdRing');ring.setAttribute('width',w);ring.setAttribute('height',h);
    ring.innerHTML=`<defs><linearGradient id=holdGrad x1=0 y1=0 x2=1 y2=1><stop offset=0 stop-color="var(--ac)"/><stop offset=.5 stop-color="#fff"/><stop offset=1 stop-color="var(--ac)"/></linearGradient></defs>${rc('gl')}${rc('ln')}`;
    logo.append(ring);ring.getBoundingClientRect();ring.classList.add('go');logo.classList.add('holding');
    tm=setTimeout(()=>{feito=true;logo.classList.remove('holding');const r=ring;ring=null;brilho();setTimeout(()=>{r&&r.remove()},700);setTimeout(seletor,170)},HOLD);
  });
  ['pointerup','pointerleave','pointercancel'].forEach(ev=>logo.addEventListener(ev,()=>{if(!feito)cancelar()}));
  logo.addEventListener('click',e=>{if(feito||Date.now()-t0>Math.min(450,HOLD*.7)){e.stopImmediatePropagation();e.preventDefault();feito=false}},true);
}

/* ---------- nav / renderTab com suporte a espaços ---------- */
const navOrig=window.nav,renderOrig=window.renderTab;
window.nav=function(){
  setBody();
  if(ESPACO==='grimorio'){navOrig();ligarGesto($('#appLogo',$('#nav')));return}
  const n=$('#nav');
  if(VTAB==='editor'&&VPROJ){n.innerHTML='';return}
  const it=ESPACO==='nav'?[['sites','🌐 Sites'],['perfis','👤 Perfis'],['historico','🕘 Histórico'],['downloads','⬇ Downloads'],['ext','🧩 Extensões'],['ajustes','⚙️ Ajustes']]:[['projetos','🎞️ Projetos']];if(ESPACO!=='nav'&&VPROJ)it.push(['editor','✂️ Voltar ao projeto']);if(ESPACO!=='nav')it.push(['ajustes','⚙️ Ajustes']);
  n.innerHTML=`<b class=logo id=appLogo>${AREA.icon?appIconHtml(42,10):''}${E(D.cfg.appName||'Meu Caderno')}</b>
   <div class=mu style="font-size:11px;padding:0 12px 8px">${ESPACO==='nav'?'🌐 Navegador':'🎬 Editor de vídeo'}</div>
   ${it.map(([k,l])=>`<a data-v="${k}" ${k==='downloads'?'id="nvSideDl"':''} class="${VTAB===k?'on':''}">${l}</a>`).join('')}
   <div class=navBot style="margin-top:auto"><small class=mu>${VER}</small></div>`;
  $$('a',n).forEach(a=>a.onclick=()=>{VTAB=a.dataset.v;setBody();nav();renderTab(true)});
  ligarGesto($('#appLogo',n));
};
window.renderTab=function(anim){
  if(window.EditorVideo)EditorVideo.unmount();
  if(window.Navegador&&Navegador.unmount&&ESPACO!=='nav')Navegador.unmount();
  if(ESPACO==='grimorio'){document.body.classList.remove('vedit');renderOrig(anim);return}
  try{tab=VTAB==='ajustes'?'Ajustes':'EditorVideo'}catch(e){}
  const m=$('#main');
  m.classList.remove('anim');if(anim){m.offsetHeight;m.classList.add('anim')}
  m.innerHTML='';
  if(VTAB==='ajustes'){if(window.Navegador&&Navegador.unmount)Navegador.unmount();if(typeof vSet==='function')vSet(m)}
  else if(ESPACO==='nav'){if(window.Navegador)Navegador.mount(m,VTAB);else m.innerHTML='<h2>Navegador</h2><p class=mu>Não achei <b>app/modulos/navegador.js</b>.</p>'}
  else (VTAB==='editor'&&VPROJ?vEditor:vProjetos)(m);
  if(typeof wallAudioSync==='function')wallAudioSync();
};

/* ---------- lista de projetos ---------- */
function vProjetos(m){
  const L=projs().slice().sort((a,b)=>b.mod-a.mod);
  m.innerHTML=`<h2 style="margin:6px 0 14px">Projetos de vídeo</h2>
   <div class=vpGrid>
    <div class="vpCard vpNew" id=vpNew>＋ Novo projeto</div>
    ${L.map(p=>{const[w,h]=p.res||[1920,1080];return`<div class=vpCard data-p="${p.id}">
      <div class=vpThumb style="aspect-ratio:${w}/${h}">${p.thumb?`<img src="${p.thumb}">`:'🎬'}</div>
      <b>${E(p.n)}</b><div class=mu style="font-size:12px">${p.res?w+'×'+h:'Automático'} · ${p.fps||30} fps · ${(p.clips||[]).length} clipe(s)</div>
      <div class=mu style="font-size:11px">${new Date(p.mod).toLocaleDateString()}</div></div>`}).join('')}
   </div>
   ${L.length?'<p class=mu style="margin-top:14px;font-size:12px">Dica: clique com o botão direito num projeto para renomear, duplicar ou excluir.</p>':''}`;
  $('#vpNew',m).onclick=novoProjeto;
  $$('.vpCard[data-p]',m).forEach(c=>{
    const p=projs().find(x=>x.id===c.dataset.p);
    c.onclick=()=>abrir(p.id);
    c.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();ctxMenu(e.clientX,e.clientY,[
      {label:'📝 Renomear',fn:async()=>{const n=await ask('Nome do projeto',p.n);if(n){p.n=n;p.mod=Date.now();save();renderTab(false)}}},
      {label:'📄 Duplicar',fn:()=>{projs().push({...JSON.parse(JSON.stringify(p)),id:uid(),n:p.n+' (cópia)',mod:Date.now()});save();renderTab(false)}},
      {label:'🗑️ Excluir',fn:async()=>{if(await askConfirm(`Excluir "${p.n}"? Os arquivos da galeria não são apagados.`)){D.vproj=projs().filter(x=>x.id!==p.id);if(VPROJ===p.id)VPROJ=null;save();renderTab(false)}}}
    ])};
  });
}
function novoProjeto(){
  const m=modal(`<h3>Novo projeto</h3>
   <input id=pn placeholder="Nome do projeto" value="Projeto ${projs().length+1}" autocomplete=off>
   <p class=mu style="margin:14px 0 6px">Formato do vídeo</p><div id=pf></div>
   <div class=row style="justify-content:flex-end;margin-top:14px"><button class=p id=pok>Criar e abrir</button></div>`);
  const W=window.EditorVideo?EditorVideo.formWidget($('#pf',m),{auto:true,fps:30}):{get:()=>({ratio:'16:9',res:[1920,1080],auto:false,fps:30})};
  const ok=()=>{const v=W.get();const p={id:uid(),n:$('#pn',m).value.trim()||'Projeto',ratio:v.ratio,res:v.res,auto:v.auto,fps:v.fps,criado:Date.now(),mod:Date.now(),clips:[],media:[]};projs().push(p);save();m.close();abrir(p.id)};
  $('#pok',m).onclick=ok;$('#pn',m).onkeydown=e=>{if(e.key==='Enter')ok()};setTimeout(()=>{$('#pn',m).focus();$('#pn',m).select()},80);
}
function abrir(id){VPROJ=id;VTAB='editor';setBody();nav();renderTab(true)}

/* ---------- tela do editor ---------- */
function vEditor(m){
  const p=projs().find(x=>x.id===VPROJ);if(!p){VPROJ=null;VTAB='projetos';setBody();nav();return vProjetos(m)}
  if(!window.EditorVideo){m.innerHTML='<h2>Editor de vídeo</h2><p class=mu>Não achei <b>app/modulos/editor_video.js</b>. Coloque o arquivo na pasta e reinicie o programa.</p>';return}
  m.innerHTML='';
  EditorVideo.mount(m,p,{
    logoHtml:`${AREA.icon?appIconHtml(34,9):''}${E(D.cfg.appName||'Meu Caderno')}`,
    back:()=>{VTAB='projetos';VPROJ=null;setBody();nav();renderTab(true)},
    ajustes:()=>{VTAB='ajustes';setBody();nav();renderTab(true)},
    gesto:ligarGesto
  });
}

/* ---------- início ---------- */
function dica(){
  if(hint||(D.cfg&&D.cfg.dicaEspaco2))return;hint=true;D.cfg.dicaEspaco2=1;save();
  setTimeout(()=>{try{toast('💡 Dica: segure o logo do programa para trocar de espaço')}catch(e){}},4000);
}
function iniciar(){nav();dica();setTimeout(aquecer,2500)}
if(typeof D!=='undefined'&&D&&D.cfg&&$('#nav'))iniciar();
else (window.__afterInit=window.__afterInit||[]).push(iniciar);
window.trocarEspaco=trocarEspaco;window.abrirSeletorEspacos=seletor;
})();