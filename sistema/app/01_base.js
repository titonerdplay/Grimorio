
const VER="v18";let AREA={area:1,pass:false,icon:false},ICON_V=Date.now();
// (TK é definido no index.html)
const EXT=f=>f.split('.').pop().toLowerCase();
const KIND=f=>{
    const e=EXT(f);
    if(/^(png|jpe?g|gif|webp|bmp|svg|ico|avif|jfif|pjpeg|pjp|apng)$/.test(e))return 'img';
    if(/^(mp4|webm|mkv|mov|avi|m4v|ogv|wmv|flv|3gp|mpe?g|ts|m2ts|mts|f4v)$/.test(e))return 'video';
    if(/^(mp3|wav|ogg|m4a|flac|aac|opus)$/.test(e))return 'audio';
    if(e==='pdf')return 'pdf';
    if(e==='swf')return 'flash';
    if(/^(txt|md|json|csv|log|ini|xml|html|js|py|css)$/.test(e))return 'text';
    if(/^(kra|ora|kra~|krz)$/.test(e))return 'kra';
    return 'file';
};
const extOf=f=>((f.o||f.n||'').split('.').pop()||'').toLowerCase();
const ico=k=>({img:'🖼️',video:'🎬',audio:'🎵',text:'📄',kra:'🎨',pdf:'📕',flash:'🎮',file:'📎'}[k]||'📎');
const VIDEO_PLAYABLE=['mp4','webm','ogv','ogg','m4v'];
const isPlayableVideo=f=>VIDEO_PLAYABLE.includes((f.o||'').split('.').pop().toLowerCase());
const isGifName=name=>/\.gif($|[?#])/i.test(String(name||''));
const mp0=()=>({nodes:[],edges:[],strokes:[],v:{x:0,y:0,k:1}});
const $=(s,e=document)=>e.querySelector(s),$$=(s,e=document)=>[...e.querySelectorAll(s)];
const uid=()=>Math.random().toString(36).slice(2,10);
const E=s=>String(s??"").replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
const R=new Intl.NumberFormat('pt-BR',{style:'currency',currency:'BRL'});
const TABS=["Galeria","Notas","Listas","Lembretes","Alarmes","Atalhos","Mapa","Dívidas","Alturas","Calculadora","RPG","Sons","Extras"];
const TAB_LABEL={"Mapa":"Mapa mental"};
const byId=i=>D.items.find(x=>x.id==i);
const MSG={madrugada:"Boa madrugada, {nome}!",dia:"Bom dia, {nome}!",tarde:"Boa tarde, {nome}!",noite:"Boa noite, {nome}!"};
const periodo=()=>{const h=new Date().getHours();return h<6?'madrugada':h<12?'dia':h<18?'tarde':'noite'};
const renderMsg=(tpl,nome)=>{
    if(!tpl)return '';
    if(nome&&nome.trim())return tpl.replace(/\{nome\}/g,nome);
    return tpl.replace(/,\s*\{nome\}/g,'').replace(/\{nome\}/g,'').trim();
};
const splashSrc=n=>{
    if(!n)return '';
    if(/\.(kra|ora)$/i.test(n)){if(/^[A-Za-z]:[\\/]/.test(n))return 'api/kra?path='+encodeURIComponent(n);return n.startsWith('midia/')?'api/kra?name='+n.slice(6):'api/kra?splash=1&name='+n}
    if(/^[A-Za-z]:[\\/]/.test(n))return 'api/local?path='+encodeURIComponent(n);
    if(n.startsWith('api/')||n.startsWith('http')||n.startsWith('midia/'))return n;
    return 'api/splash/'+n;
};
const splashMediaKind=n=>{
    if(!n)return 'img';
    if(/\.swf($|\?)/i.test(n))return 'flash';
    return /\.(mp4|webm|ogv|ogg|m4v)($|\?)/i.test(n)?'video':'img';
};
const srcOf=(f,kra)=>{
    if(!f)return '';
    if(f.local)return (kra?'api/kra?path=':'api/local?path=')+encodeURIComponent(f.local);
    return kra?'api/kra?name='+f.n:'midia/'+f.n;
};
const thumb=i=>{
    const f=(i.files||[])[0];
    if(!f)return '';
    if(f.k==='img')return `<img src="${srcOf(f)}" draggable="false" loading="lazy">`;
    if(f.k==='video'){
        if(isPlayableVideo(f))
            return `<video src="${srcOf(f)}#t=0.1" preload="metadata" muted playsinline draggable="false" onerror="this.outerHTML='<div class=ph>🎬 ${E(f.o)}</div>'"></video>`;
        return `<div class=ph style="min-height:140px">🎬 ${E(f.o)}<br><small class=mu>(clique para abrir)</small></div>`;
    }
    if(f.k==='kra')return `<img src="${srcOf(f,true)}" draggable="false" onerror="this.outerHTML='<div class=ph>🎨 ${E(f.o)}</div>'">`;
    if(f.k==='pdf')return `<div class=ph>📕 ${E(f.o)}</div>`;
    if(f.k==='flash'&&f.cover)return f.coverK==='video'?`<video class=cvid src="midia/${f.cover}" autoplay loop muted playsinline disablepictureinpicture draggable=false></video>`:`<img src="midia/${f.cover}">`;
    if(f.k==='flash')return `<div class="ph flashThumb" data-src="${srcOf(f)}" style="min-height:140px;aspect-ratio:4/3;display:grid;place-items:center;overflow:hidden">🎮 ${E(f.o)}</div>`;
    return `<div class=ph>${ico(f.k)} ${E(f.o)}</div>`;
};
const IMc={},IMListeners=[];
const IM=s=>{
    if(!IMc[s]){
        const im=new Image();
        im.onload=()=>IMListeners.forEach(f=>{try{f()}catch(e){}});
        im.onerror=()=>IMListeners.forEach(f=>{try{f()}catch(e){}});
        im.src=s;
        IMc[s]=im;
    }
    return IMc[s];
};
const VID_FRAME={};
function getVideoFrame(src){
    if(src in VID_FRAME)return VID_FRAME[src];
    VID_FRAME[src]=null;
    try{
        const v=document.createElement('video');
        v.src=src; v.muted=true; v.playsInline=true; v.preload='auto'; v.crossOrigin='anonymous';
        v.onloadedmetadata=()=>{try{v.currentTime=Math.min(0.5,(v.duration||1)/10)}catch(e){}};
        v.onseeked=()=>{
            try{
                const c=document.createElement('canvas');c.width=v.videoWidth||320;c.height=v.videoHeight||180;
                c.getContext('2d').drawImage(v,0,0);
                const im=new Image();
                im.onload=()=>{VID_FRAME[src]=im;IMListeners.forEach(f=>{try{f()}catch(e){}})};
                im.src=c.toDataURL();
            }catch(e){VID_FRAME[src]=null}
        };
        v.onerror=()=>{VID_FRAME[src]=null};
    }catch(e){VID_FRAME[src]=null}
    return null;
}

let D,tab="Galeria",F={q:"",inc:new Set(),exc:new Set(),excExt:new Set(),ext:null},sv,undoStack=[],redoStack=[],sel=new Set();
let logoClicks=0,logoTimer=null;

const save=()=>{
    try{
        if(typeof splSync==='function')splSync();
        const s=JSON.stringify(D);
        if(!undoStack.length||undoStack[undoStack.length-1]!==s){
            undoStack.push(s);redoStack.length=0;
            if(undoStack.length>100)undoStack.shift();
        }
    }catch(e){}
    clearTimeout(sv);sv=setTimeout(()=>fetch('api/data?a='+AREA.area+'&t='+TK,{method:'POST',body:JSON.stringify(D)}),250);
};
const saveFilters=()=>{D.cfg.filterState={inc:[...F.inc],exc:[...F.exc],ext:F.ext,excExt:[...F.excExt]};save()};
const flush=()=>{
    try{
        clearTimeout(sv);
        const b=new Blob([JSON.stringify(D)],{type:'application/json'});
        if(navigator.sendBeacon)navigator.sendBeacon('api/data?a='+AREA.area+'&t='+TK,b);
        else fetch('api/data?a='+AREA.area+'&t='+TK,{method:'POST',body:JSON.stringify(D),keepalive:true});
    }catch(e){}
};
const getWin=()=>{
    const x=(typeof screenX!=='undefined'?screenX:screenLeft)||0,y=(typeof screenY!=='undefined'?screenY:screenTop)||0,old=(typeof D==='object'&&D&&D.cfg&&D.cfg.win)||null;
    // janela minimizada/escondida (bandeja) reporta posição -32000 e tamanho minúsculo: nesse caso mantém o último tamanho bom
    const bad=document.hidden||document.visibilityState==='hidden'||outerWidth<420||outerHeight<300||x<-5000||y<-5000||x>screen.width+5000;
    if(bad&&old)return old;
    return{w:outerWidth,h:outerHeight,x,y,max:outerWidth>=screen.availWidth-20&&outerHeight>=screen.availHeight-20};
};
function undo(){if(undoStack.length<2)return;redoStack.push(undoStack.pop());D=JSON.parse(undoStack[undoStack.length-1]);fetch('api/data?a='+AREA.area+'&t='+TK,{method:'POST',body:JSON.stringify(D)});nav();renderTab(false)}
function redo(){if(!redoStack.length)return;const n=redoStack.pop();undoStack.push(n);D=JSON.parse(n);fetch('api/data?a='+AREA.area+'&t='+TK,{method:'POST',body:JSON.stringify(D)});nav();renderTab(false)}

async function init(){
    try{AREA=await(await fetch('api/area')).json()}catch(e){}
    document.addEventListener('contextmenu',e=>{if(!/INPUT|TEXTAREA/.test(e.target.tagName))e.preventDefault()},true);
    document.addEventListener('dragover',e=>e.preventDefault());
    document.addEventListener('drop',e=>e.preventDefault());
    addEventListener('keydown',e=>{
        if((e.ctrlKey||e.metaKey)&&!e.shiftKey&&e.key==='z'&&!$('.md')){e.preventDefault();undo()}
        else if((e.ctrlKey||e.metaKey)&&e.shiftKey&&e.key==='Z'&&!$('.md')){e.preventDefault();redo()}
    });

    let d={};
    try{d=await(await fetch('api/data')).json()}catch(e){}
    d=migra(d);
    D=Object.assign({cfg:{},tags:[],items:[],div:[],trash:[],alts:[],cd:[],hb:[],maps:[],rol:{opts:[{n:"Pizza",w:1},{n:"Sushi",w:1},{n:"Hambúrguer",w:1}]}},d);
    D.cfg=Object.assign({
        appName:"Meu Caderno",nome:"",tema:"escuro",cores:{},
        splash:true,splashType:"text",splashImg:"",splashDur:3,splashSize:"medium",
        splashShowMsg:true,splashCustomText:"",
        splashHistory:[],splashPresets:[],
        msg:{},background:true,trashDays:30,
        calcHist:[],rpgHist:[],videoPos:{},tabCfg:{},
        filterState:{inc:[],exc:[],ext:null,excExt:[]}
    },D.cfg);
    D.cfg.msg=Object.assign({},MSG,D.cfg.msg);
    D.cfg.ordem=[...(D.cfg.ordem||[]).filter(t=>TABS.includes(t)),...TABS.filter(t=>!(D.cfg.ordem||[]).includes(t))];
    if(!D.maps||!D.maps.length)D.maps=[{id:uid(),n:"Mapa 1",nodes:[],edges:[],strokes:[],v:{x:0,y:0,k:1}}];
    D.maps.forEach(m=>m.v=m.v||{x:0,y:0,k:1});
    D.cfg.mapa=D.cfg.mapa||D.maps[0].id;
    if(!D.alts||!D.alts.length)D.alts=[{id:uid(),n:"Grupo 1",list:[]}];
    D.cfg.alt=D.cfg.alt||D.alts[0].id;
    if(D.cfg.trashDays>0){
        const cutoff=Date.now()-D.cfg.trashDays*864e5;const before=D.trash.length;
        D.trash=D.trash.filter(t=>t.del>cutoff);
        if(D.trash.length!==before)save();
    }
    F.inc=new Set(D.cfg.filterState.inc||[]);
    F.exc=new Set(D.cfg.filterState.exc||[]);
    F.ext=D.cfg.filterState.ext||null;
    F.excExt=new Set(D.cfg.filterState.excExt||[]);
    undoStack=[JSON.stringify(D)];
    setTitle();
    theme();nav();applyWall();
    $('#btn-set').onclick=()=>go('Ajustes');
    $('#btn-trash').onclick=()=>go('Lixeira');
    go("Galeria");

    const k=periodo(),n=D.cfg.nome;
    const pend=D.items.filter(i=>i.t==="lembrete"&&!i.done).length;
    // (a abertura roda sozinha em 00_abertura.js)

    const noPip=v=>{v.disablePictureInPicture=true;v.setAttribute('controlslist','nodownload noremoteplayback')};
    $$('video').forEach(noPip);new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{if(n.nodeType===1){if(n.tagName==='VIDEO')noPip(n);n.querySelectorAll&&n.querySelectorAll('video').forEach(noPip)}}))).observe(document.documentElement,{childList:true,subtree:true});
    addEventListener('beforeunload',()=>{D.cfg.win=getWin();flush()});
    let _lw=JSON.stringify(getWin());   // antes gravava o programa INTEIRO no disco a cada 1,5 s, mesmo sem mudar nada: agora só quando a janela muda de tamanho/posição
    setInterval(()=>{if(document.hidden)return;const w=getWin(),k=JSON.stringify(w);if(k===_lw)return;_lw=k;D.cfg.win=w;clearTimeout(sv);sv=setTimeout(()=>fetch('api/data?a='+AREA.area+'&t='+TK,{method:'POST',body:JSON.stringify(D)}),250)},1500);

    setInterval(()=>fetch('api/ping'),3000);
    startAlarmEngine();
    (window.__afterInit||[]).forEach(fn=>{try{fn()}catch(e){console.error(e)}});

    // GIF loop 30fps
    setInterval(()=>{
        try{
            if(tab==='Mapa'){
                const M=D.maps.find(x=>x.id==D.cfg.mapa)||D.maps[0];
                const hasGif=M&&M.nodes&&M.nodes.some(n=>{
                    if(n.src&&isGifName(n.src))return true;
                    if(n.item){
                        const it=byId(n.item);
                        if(it&&(it.files||[]).some(f=>f.k==='img'&&isGifName(f.o)))return true;
                    }
                    return false;
                });
                if(hasGif){const cv=document.querySelector('#cv');if(cv)cv.dispatchEvent(new Event('redraw'))}
            }
            if(tab==='Alturas'&&typeof window._altDraw==='function')window._altDraw();
        }catch(e){}
    },33);
}

const cssHex=k=>{const v=getComputedStyle(document.body).getPropertyValue('--'+k).trim();const x=document.createElement('canvas').getContext('2d');x.fillStyle='#808080';x.fillStyle=v;return /^#/.test(x.fillStyle)?x.fillStyle:'#808080'};
const SPL_DEF={media:{x:50,y:46,w:50},top:{x:50,y:14,s:6},msg:{x:50,y:86,s:5}};
const splTexts=c=>Array.isArray(c.splashTexts)?c.splashTexts:[];
const splDef=(k,c)=>{if(SPL_DEF[k])return SPL_DEF[k];const i=Math.max(0,splTexts(c||{}).findIndex(t=>'t_'+t.id===k));return{x:50,y:Math.min(94,24+i*9),s:5}};
const splLay=c=>{const l=c.splashLayout||{},L={};['media','top','msg'].forEach(k=>L[k]={...SPL_DEF[k],...l[k]});splTexts(c).forEach(t=>{const k='t_'+t.id;L[k]={...splDef(k,c),...l[k]}});return L};
// layout final (com o ajuste automático de altura quando não há mídia)
function splLayFull(c,per){const L=splLay(c),src=splashSrc(c.splashImg),top=(c.splashCustomText||'').trim(),msg=renderMsg(c.msg[per||periodo()],c.nome);
 if(!(c.splashType==='file'&&src)){const l=c.splashLayout||{},both=top&&c.splashShowMsg!==false&&msg;if(!(l.msg&&l.msg.y!=null))L.msg.y=both?58:50;if(!(l.top&&l.top.y!=null))L.top.y=both?40:50}
 return L}
// estilo de um elemento da abertura: posição, tamanho, rotação, espelho, opacidade, cor, arredondamento
const splStyle=(n,l)=>{const al=l.al||'c',av=l.av||'m',ay=av==='t'?0:av==='b'?100:50,tx=al==='c'?-50:0;
 return (al==='r'?`left:auto;right:${100-l.x}%;`:`left:${l.x}%;`)+`top:${l.y}%;transform:translate(${tx}%,-${ay}%) rotate(${+l.r||0}deg) scale(${l.fx?-1:1},${l.fy?-1:1});`+(l.o!=null&&l.o<100?`opacity:${l.o/100};`:'')+(n==='media'?`width:${l.w}cqw;`+(l.rd?`border-radius:${l.rd}%;overflow:hidden;`:''):`font-size:calc(${l.s} * .5625cqw);text-align:${al==='l'?'left':al==='r'?'right':'center'};`+(l.c?`color:${l.c};`:''))};
// textos (de cima, extras e mensagem do período)
function splTextParts(c,o){const P=[],top=(c.splashCustomText||'').trim(),msg=renderMsg(c.msg[o.per||periodo()],c.nome);
 if(top||o.edit)P.push(['top',top?E(top):'<span style="opacity:.35">(texto de cima — escreva abaixo)</span>']);
 splTexts(c).forEach(t=>{const tx=(t.text||'').trim();if(tx||o.edit)P.push(['t_'+t.id,tx?E(tx).replace(/\n/g,'<br>'):'<span style="opacity:.35">(texto extra — escreva abaixo)</span>'])});
 if(c.splashShowMsg!==false&&msg){const pend=(((typeof D==='object'&&D&&D.items)||(window.__d0&&window.__d0.items)||[]).filter(i=>i.t==='lembrete'&&!i.done)).length;P.push(['msg',E(msg)+(c.splashType!=='file'?`<div style="font-size:.5em;font-weight:400;opacity:.7">${pend?pend+' lembrete(s) pendente(s)':'Tudo em dia ✓'}</div>`:'')])}
 return P}
const splElHtml=(n,h,L)=>`<div class="spE" data-e="${n}" style="${splStyle(n,L[n])}">${h}</div>`;
function buildSplash(el,c,o={}){const L=splLayFull(c,o.per),src=splashSrc(c.splashImg),kind=splashMediaKind(c.splashImg),P=[];
 if(c.splashType==='file'&&src)P.push(['media',kind==='flash'?`<div class=flashHost data-src="${src}" style="width:100%;aspect-ratio:4/3;display:grid;place-items:center;background:#0004;border-radius:12px;overflow:hidden">🎮</div>`:kind==='video'?`<video src="${src}" ${o.still?'muted preload=metadata':'autoplay muted playsinline'} draggable=false></video>`:`<img src="${src}" draggable=false>`]);
 P.push(...splTextParts(c,o));
 el.style.containerType='size';el.innerHTML=P.map(([n,h])=>splElHtml(n,h,L)).join('')}
const SPL_KEYS=['splashImg','splashType','splashDur','splashShowMsg','splashCustomText','splashTexts','splashSize','splashLayout','splashStart','splashVol','splashFadeIn','splashFadeOut','splashMacro','splashMacroSpeed','msg'];
const cloneJ=x=>x==null?x:JSON.parse(JSON.stringify(x));
const splSnap=c=>{const o={};SPL_KEYS.forEach(k=>{if(c[k]!==undefined)o[k]=cloneJ(c[k])});return o};
const splApply=(c,snap)=>{SPL_KEYS.forEach(k=>{delete c[k]});Object.keys(snap||{}).forEach(k=>{c[k]=cloneJ(snap[k])});c.msg=c.msg||{}};
const wallSnap=c=>cloneJ(c.wall||null);
// chamado a cada save(): o item de histórico em uso acompanha qualquer alteração
function splSync(){try{const c=D&&D.cfg;if(!c)return;
 if(c.splashCurHist){const h=(c.splashHistory||[]).find(x=>x.id===c.splashCurHist);if(h)h.cfg=splSnap(c)}
 if(c.wallCurHist&&c.wall){const h=(c.wallHistory||[]).find(x=>x.id===c.wallCurHist);if(h)h.wall=wallSnap(c)}}catch(e){}}
const SPL_REF={w:1280,h:800};
const splRefSync=()=>{if(innerWidth>300&&innerHeight>200){SPL_REF.w=innerWidth;SPL_REF.h=innerHeight}};   // usa o tamanho REAL da janela (a abertura de verdade é em tela cheia)
   // janela padrão do programa: a prévia e o editor da abertura usam esta proporção
function scaledSplash(box,c,o={}){splRefSync();box.innerHTML='';const inn=document.createElement('div');inn.style.cssText=`position:absolute;left:0;top:0;width:${SPL_REF.w}px;height:${SPL_REF.h}px;transform-origin:0 0;box-sizing:border-box;padding:20px;font-size:38px;font-weight:600;text-align:center;background:var(--bg)`;   // = #splash do estilo.css
  box.append(inn);buildSplash(inn,c,Object.assign({still:true},o));
  // prévia SEMPRE sem som. Parada no começo; com o.live=true toca do início (vídeo no 'Começar em', GIF e Flash do zero)
  inn.querySelectorAll('video').forEach(v=>{v.muted=true;v.loop=true;const st=+c.splashStart||0,go=()=>{try{v.currentTime=st+(o.live?0:.05)}catch(e){}};if(v.readyState>=1)go();else v.addEventListener('loadedmetadata',go,{once:true});if(o.live)v.play().catch(()=>{})});
  inn.querySelectorAll('.spE img').forEach(im=>{if(o.live){if(typeof freshImg==='function')im._fresh=freshImg(im);return}const fr=()=>{try{const cv=document.createElement('canvas');cv.width=im.naturalWidth;cv.height=im.naturalHeight;cv.getContext('2d').drawImage(im,0,0);cv.style.cssText='width:100%;max-height:92cqh;object-fit:contain;border-radius:16px;display:block';cv.draggable=false;im.replaceWith(cv)}catch(e){}};im.complete&&im.naturalWidth?fr():im.addEventListener('load',fr,{once:true})});
  if(typeof mountFlash==='function')inn.querySelectorAll('.flashHost[data-src]').forEach(h=>{if(!o.live){const u=typeof flashShotUrl==='function'?flashShotUrl(h.dataset.src):'';if(u){h.innerHTML='';h.appendChild(flashShotImg(u));return}if(typeof flashShotQueue==='function'){flashShotQueue(h,h.dataset.src);return}}mountFlash(h,h.dataset.src,{quiet:true,volume:0,paused:!o.live})});const fit=()=>{inn.style.transform=`scale(${box.clientWidth/SPL_REF.w})`};fit();if(window.ResizeObserver)new ResizeObserver(fit).observe(box);return inn}
function splashEditor(done){splRefSync();const c=D.cfg;c.splashLayout=c.splashLayout||{};let sel='media',per='',perI=-1,asking=false;const o=document.createElement('div');o.className='md';o.style.background='rgba(0,0,0,.85)';
 const PERS=['madrugada','dia','tarde','noite'],PLB={madrugada:'Madrugada',dia:'Dia',tarde:'Tarde',noite:'Noite'};
 const grab=()=>cloneJ({l:c.splashLayout,t:c.splashTexts,c:c.splashCustomText,m:c.splashShowMsg}),orig=grab(),snap0=JSON.stringify(orig),changed=()=>JSON.stringify(grab())!==snap0;
 o.innerHTML=`<div class=g style="padding:14px;width:min(980px,96vw);max-height:96vh;overflow:auto;background:var(--bg)"><div class=row><b>🎨 Editar abertura</b><span class=mu>arraste · roda = tamanho · Alt+roda = girar · linhas rosas = centro</span><span class=grow></span><button id=scn>Cancelar</button><button id=sdn class=p>Pronto</button></div>
  <div id=stg style="position:relative;aspect-ratio:${SPL_REF.w}/${SPL_REF.h};width:min(100%,${(50*SPL_REF.w/SPL_REF.h).toFixed(1)}vh);margin:0 auto;background:var(--bg);border:1px solid var(--bd);border-radius:12px;overflow:hidden"><div id=sc style="position:absolute;inset:0"></div><div id=gv class=spG style="left:50%;top:0;bottom:0;border-left:1px dashed #ff4dc4"></div><div id=gh class=spG style="top:50%;left:0;right:0;border-top:1px dashed #ff4dc4"></div></div>
  <div class=row style="margin-top:10px"><label><input type=checkbox id=sem ${c.splashShowMsg!==false?'checked':''}> mensagem do período (embaixo)</label><button id=sperN title="Mostra como ficam as outras mensagens por período">⟳ Trocar mensagem</button><span id=sperL class=mu></span><span class=grow></span><button id=xadd>＋ Adicionar texto</button></div>
  <div id=xtw style="max-height:136px;overflow-y:auto;padding-right:4px"><div class=row><input id=set class=grow placeholder="Texto de cima (opcional)" value="${E(c.splashCustomText||'')}" autocomplete=off></div><div id=xt></div></div>
  <div class=row style="margin-top:6px"><button data-a=h>↔ Centralizar horizontal</button><button data-a=v>↕ Centralizar vertical</button><button data-a=c>⊕ Centralizar</button><button data-a=r>Restaurar layout</button></div>
  <div class=row style="margin-top:8px"><b id=sname style="min-width:110px"></b><label>Tamanho <input type=range id=ssz></label><label>Girar <input type=range id=srt min=-180 max=180 step=1 value=0> <span id=srtv class=mu>0°</span></label><button data-a=rr title="Zerar rotação">↺ 0°</button></div>
  <div class=row><button data-a=fx>⇋ Espelhar ↔</button><button data-a=fy>⇕ Espelhar ↕</button><label>Opacidade <input type=range id=sop min=5 max=100 step=1 value=100></label><label id=srdw>Cantos <input type=range id=srd min=0 max=50 step=1 value=0></label><span id=scw><label>Cor <input type=color id=scl></label> <button id=sclr title="Voltar para a cor do tema">cor padrão</button></span></div>
  <div class=row><span class=mu>Encaixar</span><div style="display:grid;grid-template-columns:repeat(3,28px);gap:3px">${[['l,t','↖'],['c,t','↑'],['r,t','↗'],['l,m','←'],['c,m','•'],['r,m','→'],['l,b','↙'],['c,b','↓'],['r,b','↘']].map(([g,t])=>`<button data-g="${g}" style="padding:0;height:26px">${t}</button>`).join('')}</div><small class=mu>gruda o item no canto/borda escolhido (o texto alinha junto)</small></div></div>`;
 document.body.append(o);const st=$('#stg',o),sc=$('#sc',o),gv=$('#gv',o),gh=$('#gh',o);
 const cur=()=>({...splLayFull(c,per)[sel]}),Ls=()=>{const l=c.splashLayout[sel]=c.splashLayout[sel]||{};return l};
 const nameOf=k=>k==='media'?'Mídia':k==='top'?'Texto de cima':k==='msg'?'Mensagem':'Texto extra';
 // a mídia (Flash/vídeo) é montada UMA vez e nunca mais mexida: tudo daqui pra baixo altera só estilos e textos (por isso o Flash não reinicia/pisca)
 const inn=scaledSplash(sc,c,{edit:true});
 const el=k=>inn.querySelector(`.spE[data-e="${k}"]`);
 const mark=()=>$$('.spE',sc).forEach(e=>{e.classList.toggle('sel',e.dataset.e===sel);e.style.cursor='move'});
 const apply=()=>{const L=splLayFull(c,per),e=el(sel);if(e&&L[sel]){e.style.cssText=splStyle(sel,L[sel]);e.style.cursor='move'}};
 const syncTexts=()=>{const L=splLayFull(c,per);inn.querySelectorAll('.spE:not([data-e="media"])').forEach(e=>e.remove());
  const t=document.createElement('div');t.innerHTML=splTextParts(c,{edit:true,per}).map(([n,h])=>splElHtml(n,h,L)).join('');[...t.children].forEach(e=>inn.append(e));
  const me=el('media');if(me)me.style.cssText=splStyle('media',L.media);mark()};
 const ctl=()=>{const l=cur(),isM=sel==='media',r=$('#ssz',o);
  if(isM){r.min=10;r.max=100;r.step=1;r.value=l.w}else{r.min=2;r.max=16;r.step=.2;r.value=l.s}
  $('#srt',o).value=l.r||0;$('#srtv',o).textContent=(l.r||0)+'°';$('#sop',o).value=l.o==null?100:l.o;
  $('#srdw',o).style.display=isM?'':'none';$('#scw',o).style.display=isM?'none':'';$('#srd',o).value=l.rd||0;$('#scl',o).value=l.c||cssHex('tx');$('#sname',o).textContent=nameOf(sel)};
 const xlist=()=>{const b=$('#xt',o);b.innerHTML=splTexts(c).map(t=>`<div class=row><input class=grow data-x="${t.id}" placeholder="Texto extra" value="${E(t.text||'')}" autocomplete=off><button data-xd="${t.id}" title="Remover este texto">✕</button></div>`).join('');
  $$('[data-x]',b).forEach(i=>{i.onfocus=()=>{sel='t_'+i.dataset.x;mark();ctl()};i.oninput=()=>{const t=splTexts(c).find(z=>z.id===i.dataset.x);if(t){t.text=i.value;save();syncTexts()}}});
  $$('[data-xd]',b).forEach(bn=>bn.onclick=()=>{const id=bn.dataset.xd;c.splashTexts=splTexts(c).filter(z=>z.id!==id);delete c.splashLayout['t_'+id];if(sel==='t_'+id)sel='media';save();xlist();syncTexts();ctl()})};
 mark();ctl();xlist();
 const place=(l,e)=>{if(l.al==='r'){e.style.right=(100-l.x)+'%'}else{e.style.left=l.x+'%'}e.style.top=l.y+'%'};let drag=null;
 sc.onpointerdown=ev=>{const e=ev.target.closest('.spE');if(!e)return;sel=e.dataset.e;const l=cur(),r=st.getBoundingClientRect();drag={dx:(ev.clientX-r.left)/r.width*100-l.x,dy:(ev.clientY-r.top)/r.height*100-l.y};sc.setPointerCapture(ev.pointerId);mark();ctl()};
 sc.onpointermove=ev=>{if(!drag)return;const r=st.getBoundingClientRect(),l=Ls(),cu=cur();let x=(ev.clientX-r.left)/r.width*100-drag.dx,y=(ev.clientY-r.top)/r.height*100-drag.dy;
  const sx=Math.abs(x-50)<1.8,sy=Math.abs(y-50)<1.8;if(sx)x=50;if(sy)y=50;gv.style.display=sx?'block':'none';gh.style.display=sy?'block':'none';Object.assign(l,cu,{x:Math.max(0,Math.min(100,x)),y:Math.max(0,Math.min(100,y))});place(l,el(sel))};
 sc.onpointerup=()=>{if(drag){drag=null;gv.style.display=gh.style.display='none';save()}};
 sc.onwheel=ev=>{const e=ev.target.closest('.spE');if(!e)return;ev.preventDefault();sel=e.dataset.e;const l=Ls();Object.assign(l,cur());
  if(ev.altKey){let r=(l.r||0)+(ev.deltaY<0?5:-5);if(r>180)r-=360;if(r<-180)r+=360;l.r=r}
  else{const d=ev.deltaY<0?1:-1;if(sel==='media')l.w=Math.max(10,Math.min(100,l.w+d*3));else l.s=Math.max(2,Math.min(16,+(l.s+d*.4).toFixed(1)))}
  save();apply();mark();ctl()};
 const setP=(k,v)=>{const l=Ls();Object.assign(l,cur());l[k]=v;save();apply();mark()};
 $('#ssz',o).oninput=ev=>setP(sel==='media'?'w':'s',+ev.target.value);
 $('#srt',o).oninput=ev=>{setP('r',+ev.target.value);$('#srtv',o).textContent=ev.target.value+'°'};
 $('#sop',o).oninput=ev=>setP('o',+ev.target.value);
 $('#srd',o).oninput=ev=>setP('rd',+ev.target.value);
 $('#scl',o).oninput=ev=>setP('c',ev.target.value);
 $('#sclr',o).onclick=()=>{const l=Ls();Object.assign(l,cur());delete l.c;save();apply();mark();ctl()};
 $('#set',o).onfocus=()=>{sel='top';mark();ctl()};
 $('#set',o).oninput=ev=>{c.splashCustomText=ev.target.value;save();syncTexts()};$('#sem',o).onchange=ev=>{c.splashShowMsg=ev.target.checked;save();syncTexts()};
 // ver como ficam as outras mensagens por período (só na tela do editor; não muda nada salvo)
 $('#sperN',o).onclick=()=>{perI=(perI+1)%PERS.length;per=PERS[perI];$('#sperL',o).textContent='vendo: '+PLB[per];syncTexts()};
 $('#xadd',o).onclick=()=>{const t={id:Math.random().toString(36).slice(2,7),text:'Novo texto'};c.splashTexts=[...splTexts(c),t];sel='t_'+t.id;save();xlist();syncTexts();ctl();const b=$('#xtw',o);b.scrollTop=b.scrollHeight};
 const XM={l:4,c:50,r:96},YM={t:6,m:50,b:94};
 $$('[data-g]',o).forEach(b=>b.onclick=()=>{const [al,av]=b.dataset.g.split(',');const l=Ls();Object.assign(l,cur(),{al,av,x:XM[al],y:YM[av]});save();apply();mark();ctl()});
 $$('[data-a]',o).forEach(b=>b.onclick=()=>{const a=b.dataset.a;if(a==='r'){c.splashLayout={};sel='media';save();syncTexts();ctl();return}
  const l=Ls();Object.assign(l,cur());if(a==='h'||a==='c')l.x=50;if(a==='v'||a==='c')l.y=50;if(a==='fx')l.fx=!l.fx;if(a==='fy')l.fy=!l.fy;if(a==='rr')l.r=0;save();apply();mark();ctl()});
 const close=()=>{removeEventListener('keydown',kd,true);o.remove()};
 // Cancelar / ESC: pergunta antes de descartar (só se algo mudou) e volta tudo como estava ao abrir
 const cancel=async()=>{if(asking)return;if(changed()){asking=true;const ok=await askConfirm('Descartar as alterações feitas no layout?');asking=false;if(!ok)return}
  c.splashLayout=orig.l||{};if(orig.t===undefined)delete c.splashTexts;else c.splashTexts=orig.t;c.splashCustomText=orig.c;c.splashShowMsg=orig.m;save();close();done&&done()};
 const kd=e=>{if(e.key==='Escape'&&!asking){e.preventDefault();e.stopPropagation();cancel()}};addEventListener('keydown',kd,true);
 $('#scn',o).onclick=cancel;
 $('#sdn',o).onclick=()=>{close();done&&done()}}
function theme(){
    // transição suave de cores (só CSS, sem congelar a tela): liga a classe .tt por meio segundo quando o tema muda
    {const key=D.cfg.tema+'|'+D.cfg.temaBase+'|'+JSON.stringify(D.cfg.cores||{});
     if(window.__thKey!==undefined&&window.__thKey!==key&&!matchMedia('(prefers-reduced-motion: reduce)').matches){const h=document.documentElement;h.classList.add('tt');clearTimeout(window.__thT);window.__thT=setTimeout(()=>h.classList.remove('tt'),600)}
     window.__thKey=key}
    document.body.dataset.t=D.cfg.tema==='personalizado'?(D.cfg.temaBase||'escuro'):D.cfg.tema;
    const s=document.body.style;
    ["ac","bg","tx","mu"].forEach(k=>D.cfg.cores[k]?s.setProperty('--'+k,D.cfg.cores[k]):s.removeProperty('--'+k));
}

/* Drag suave: reordena ao passar por cima, anima em tempo real */
function sortable(el,arr,idf,after){
    let drag=null;
    [...el.children].forEach(c=>{
        if(c.dataset.id==null)return;
        c.draggable=true;
        c.style.touchAction='none';
        c.ondragstart=e=>{
            drag=c.dataset.id;
            c.classList.add('drag');
            try{e.dataTransfer.effectAllowed='move';e.dataTransfer.setData('text/plain',drag)}catch(x){}
        };
        c.ondragend=()=>{
            c.classList.remove('drag');
            // Sincroniza arr com DOM após o drop
            if(drag!=null){
                const domOrder=[...el.children].filter(x=>x.dataset.id!=null).map(x=>x.dataset.id);
                const newArr=[];
                domOrder.forEach(id=>{const item=arr.find(x=>idf(x)==id);if(item)newArr.push(item)});
                if(newArr.length===arr.length){
                    const changed=newArr.some((x,i)=>x!==arr[i]);
                    if(changed){
                        for(let i=0;i<arr.length;i++)arr[i]=newArr[i];
                        save();after();
                    }
                }
            }
            drag=null;
        };
        c.ondragover=e=>{
            if(drag==null)return;
            if(c.dataset.id===drag)return;
            e.preventDefault();
            e.dataTransfer.dropEffect='move';
            // Mover na hora (feedback contínuo)
            const dragEl=[...el.children].find(x=>x.dataset.id===drag);
            if(!dragEl)return;
            const rect=c.getBoundingClientRect();
            const midY=rect.top+rect.height/2;
            const midX=rect.left+rect.width/2;
            // Para listas verticais, usamos Y; para horizontais, X
            const isVertical=el.scrollHeight>el.clientHeight || rect.height>rect.width;
            const before=isVertical?e.clientY<midY:e.clientX<midX;
            if(before)el.insertBefore(dragEl,c);
            else el.insertBefore(dragEl,c.nextSibling);
        };
        c.ondrop=e=>{
            if(drag==null)return;
            e.preventDefault();
            e.stopPropagation();
        };
    });
}

function nav(){
    const n=$('#nav');
    const tabCfg=D.cfg.tabCfg||{};
    const tabHtml=D.cfg.ordem.filter(t=>!(D.cfg.hideTabs||[]).includes(t)).map(t=>{
        const cfg=tabCfg[t]||{};
        const label=cfg.label||TAB_LABEL[t]||t;
        const st=[];
        if(cfg.color)st.push(`color:${cfg.color}`);
        if(cfg.font)st.push(`font-family:${cfg.font}`);
        return `<a data-id="${t}" class="${t==tab?'on':''}" style="${st.join(';')}">${E(label)}</a>`;
    }).join('');
    n.innerHTML=`<b class=logo id=appLogo>${AREA.icon?appIconHtml(42,10):''}${E(D.cfg.appName||'Meu Caderno')}</b>${tabHtml}<div class=navBot style="margin-top:auto"><button id=nbTrash title="Lixeira">🗑️</button><button id=nbSet title="Ajustes">⚙️</button><small class=mu>${VER}${AREA.area===2?" · área 2":""}</small></div>`;
    $$('a',n).forEach(a=>{
        a.onclick=()=>go(a.dataset.id);
        a.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();tabContextMenu(a.dataset.id,e.clientX,e.clientY)};
    });
    $('#nbTrash',n).onclick=()=>go('Lixeira');$('#nbSet',n).onclick=()=>go('Ajustes');
    const logo=$('#appLogo',n);
    logo.onclick=()=>{
        logo.classList.remove('pulse');
        logo.offsetHeight;
        logo.classList.add('pulse');
        logoClicks++;
        clearTimeout(logoTimer);
        logoTimer=setTimeout(()=>{logoClicks=0},380);
        if(logoClicks>=2){
            logoClicks=0;
            areaMenu();
        }
    };
    logo.oncontextmenu=e=>{e.preventDefault();renameApp()};
    sortable(n,D.cfg.ordem,x=>x,nav);
}

function tabContextMenu(tabId,x,y){
    const cfg=(D.cfg.tabCfg||{})[tabId]||{};
    ctxMenu(x,y,[
        {label:'📝 Renomear',fn:async()=>{
            const n=await ask('Nome da aba',cfg.label||TAB_LABEL[tabId]||tabId);
            if(n){D.cfg.tabCfg=D.cfg.tabCfg||{};D.cfg.tabCfg[tabId]={...(D.cfg.tabCfg[tabId]||{}),label:n};save();nav()}
        }},
        {label:'🎨 Alterar cor',fn:async()=>{
            const c=await ask('Cor (hex, ex: #ff0000)',cfg.color||'');
            if(c!==null){D.cfg.tabCfg=D.cfg.tabCfg||{};D.cfg.tabCfg[tabId]={...(D.cfg.tabCfg[tabId]||{}),color:c||null};save();nav()}
        }},
        {label:'🖋 Alterar fonte',fn:async()=>{
            const f=await ask('Fonte (ex: Georgia, Arial)',cfg.font||'');
            if(f!==null){D.cfg.tabCfg=D.cfg.tabCfg||{};D.cfg.tabCfg[tabId]={...(D.cfg.tabCfg[tabId]||{}),font:f||null};save();nav()}
        }},
        {sep:true},
        {label:'↩ Restaurar padrão',fn:()=>{if(D.cfg.tabCfg&&D.cfg.tabCfg[tabId]){delete D.cfg.tabCfg[tabId];save();nav()}}},
    ]);
}

function setTitle(){const x=(D.cfg.appName||'Meu Caderno')+(AREA.area===2?' (Área 2 🔒)':'');document.title=x;fetch('api/title?t='+TK,{method:'POST',body:JSON.stringify({t:x})}).catch(()=>{})}
// ícone do programa: se veio da galeria (imagem/GIF/vídeo) anima aqui dentro; na barra de tarefas vai o PNG estático
function appIconHtml(s,r){const m=D.cfg.iconMedia,st=`width:${s}px;height:${s}px;border-radius:${r}px;object-fit:cover;flex-shrink:0`;
 if(m&&(m.n||m.local)){const src=m.local?'api/local?path='+encodeURIComponent(m.local):'midia/'+m.n;if(m.crop){const cr=m.crop,kk=s/cr.side,st2=`position:absolute;left:${-cr.x0*kk}px;top:${-cr.y0*kk}px;width:${cr.nw*kk}px;height:${cr.nh*kk}px;max-width:none`,vid=KIND(m.o||m.n||m.local||'')==='video';
  return `<span style="display:block;position:relative;overflow:hidden;flex-shrink:0;width:${s}px;height:${s}px;border-radius:${r}px">${vid?`<video src="${src}" autoplay loop muted playsinline draggable=false style="${st2}"></video>`:`<img src="${src}" draggable=false style="${st2}">`}</span>`}
 if(KIND(m.o||m.n||m.local||'')==='video')return `<video src="${src}" autoplay loop muted playsinline draggable=false style="${st}"></video>`;return `<img src="${src}" draggable=false style="${st}">`}
 return `<img src="api/appicon?v=${ICON_V}" style="${st}">`}
function iconEditor(pre){const S=280;let curF=null,curK='',el=null,nw=0,nh=0,z=1,tx=0,ty=0,drag=null;
 const m=modal(`<h3>🖼 Ícone do programa</h3><p class=mu>Imagem, GIF ou vídeo. Arraste para posicionar e use o controle para ampliar. Em GIF e vídeo vale o quadro escolhido.</p><input type=file id=ief accept="image/*,video/*,.kra,.ora">
  <div id=ies style="position:relative;width:${S}px;height:${S}px;margin:12px auto;overflow:hidden;border-radius:18px;background:#0003;cursor:grab;touch-action:none"></div>
  <div class=row><label>Zoom <input type=range id=iez min=1 max=4 step=.01 value=1></label><label id=iet style="display:none">Tempo <input type=range id=iet2 min=0 max=1 step=.01 value=0></label></div>
  <div class=row><button class=p id=iesv>Salvar ícone</button></div>`);
 const stage=$('#ies',m),base=()=>S/Math.min(nw,nh),sc=()=>base()*z,clamp=()=>{tx=Math.min(0,Math.max(S-nw*sc(),tx));ty=Math.min(0,Math.max(S-nh*sc(),ty))},ap=()=>{if(!el)return;clamp();el.style.cssText=`position:absolute;left:0;top:0;transform-origin:0 0;transform:translate(${tx}px,${ty}px) scale(${sc()});max-width:none;user-select:none`};
 const load=(u,k,v,f)=>{curF=f;curK=k;stage.innerHTML='';z=1;tx=ty=0;
  if(v){el=document.createElement('video');el.muted=true;el.src=u;el.draggable=false;el.onloadedmetadata=()=>{nw=el.videoWidth;nh=el.videoHeight;$('#iet',m).style.display='';el.currentTime=0.05;tx=(S-nw*sc())/2;ty=(S-nh*sc())/2;ap()}}
  else{el=new Image();el.draggable=false;el.onload=()=>{nw=el.naturalWidth;nh=el.naturalHeight;tx=(S-nw*sc())/2;ty=(S-nh*sc())/2;ap()};el.src=k==='kra'?'':u;if(k==='kra'){const fd=f;up(fd).then(n=>{el.src='api/kra?name='+n})}}
  stage.append(el)};
 $('#ief',m).onchange=e=>{const f=e.target.files[0];if(!f)return;const k=KIND(f.name);load(URL.createObjectURL(f),k,f.type.startsWith('video/')||k==='video',f)};
 if(pre)load(pre.src,pre.k,pre.k==='video',null);
 $('#iet2',m).oninput=e=>{if(el&&el.duration)el.currentTime=el.duration*e.target.value};
 $('#iez',m).oninput=e=>{const cx=(S/2-tx)/sc(),cy=(S/2-ty)/sc();z=+e.target.value;tx=S/2-cx*sc();ty=S/2-cy*sc();ap()};
 stage.onwheel=e=>{e.preventDefault();$('#iez',m).value=Math.min(4,Math.max(1,z*(e.deltaY<0?1.1:.9)));$('#iez',m).oninput({target:$('#iez',m)})};
 stage.onpointerdown=e=>{drag=[e.clientX-tx,e.clientY-ty];stage.setPointerCapture(e.pointerId)};stage.onpointermove=e=>{if(drag){tx=e.clientX-drag[0];ty=e.clientY-drag[1];ap()}};stage.onpointerup=()=>{drag=null};
 $('#iesv',m).onclick=async()=>{if(!el||!nw)return;const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),s=sc();x.drawImage(el,-tx/s,-ty/s,S/s,S/s,0,0,256,256);
  c.toBlob(async b=>{const crop={x0:-tx/s,y0:-ty/s,side:S/s,nw,nh};let meta=null;
   if(pre)meta={n:pre.n,local:pre.local,o:pre.o,crop};
   else if(curF&&(curK==='video'||/\.gif$/i.test(curF.name))){try{meta={n:await up(curF),local:null,o:curF.name,crop}}catch(e){}}   // vídeo/GIF do PC: copia para o programa para poder animar
   await fetch('api/icon?t='+TK,{method:'POST',body:b});AREA.icon=true;ICON_V=Date.now();D.cfg.iconMedia=meta;m.close();nav();if(typeof tab!=='undefined'&&tab==='Ajustes')go('Ajustes')},'image/png')}}
async function switchArea(pw){try{flush()}catch(e){}
 const r=await(await fetch('api/area?t='+TK,{method:'POST',body:JSON.stringify({area:AREA.area===1?2:1,pass:pw||''})})).json();
 if(r.ok){
  // sem espera: recarrega na hora. O tema novo é aplicado pela própria abertura (00_abertura.js), durante o carregamento
  const cs=getComputedStyle(document.body);sessionStorage.setItem('thOld',JSON.stringify(Object.fromEntries(['ac','bg','tx','mu'].map(k=>[k,cs.getPropertyValue('--'+k)]))));
  location.reload()}
 return r.ok}
function areaMenu(){
 if(AREA.asked&&(AREA.area===2||AREA.unlocked)){switchArea();return}
 const need=AREA.area===1&&AREA.pass&&!AREA.unlocked,m=modal(`<h3>Trocar de área</h3>${need?'<input type=password id=ap placeholder="Senha" autocomplete=off>':'<p class=mu>Continuar?</p>'}<p id=am class=mu></p><div class=row><button class=p id=ago>${need?'Entrar':'Trocar'}</button></div>`);
 const go2=async()=>{const ok=await switchArea($('#ap',m)?$('#ap',m).value:'');if(!ok)$('#am',m).textContent='Senha incorreta.'};$('#ago',m).onclick=go2;const ap=$('#ap',m);if(ap){ap.focus();ap.onkeydown=e=>{if(e.key==='Enter')go2()}}}
(()=>{let cur=null;const sty=document.createElement('style');sty.textContent='.__fs{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;z-index:2147483000!important;background:#000;object-fit:contain!important;max-width:none!important;max-height:none!important;margin:0!important;border-radius:0!important}';document.head.append(sty);
 const fs=on=>fetch('api/fs?t='+TK+'&on='+(on?1:0),{method:'POST'}).catch(()=>{});
 Element.prototype.requestFullscreen=function(){cur=this;this.classList.add('__fs');fs(true);Object.defineProperty(document,'fullscreenElement',{configurable:true,get:()=>cur});document.dispatchEvent(new Event('fullscreenchange'));return Promise.resolve()};
 document.exitFullscreen=function(){if(cur){cur.classList.remove('__fs');cur=null;fs(false);document.dispatchEvent(new Event('fullscreenchange'))}return Promise.resolve()};
 addEventListener('keydown',e=>{if(e.key==='Escape'&&cur){e.stopImmediatePropagation();document.exitFullscreen()}},true)})();
async function renameApp(){
    const n=await ask('Nome do programa',D.cfg.appName||'Meu Caderno');
    if(n){D.cfg.appName=n;setTitle();save();nav()}
}

function renderTab(animate){
    const m=$('#main');
    if(animate){m.classList.remove('anim');m.offsetHeight;m.classList.add('anim')}
    else{m.classList.remove('anim')}
    m.innerHTML='';
    const f=({Galeria:vGal,Notas:vNotas,Listas:vListas,Lembretes:vLemb,Alarmes:vAlarmes,Sons:vSons,Atalhos:vAtalhos,"Mapa":vMapa,"Dívidas":vDiv,Alturas:vAlt,Calculadora:vCalc,RPG:vRPG,Extras:vExtra,Lixeira:vLix,Ajustes:vSet})[tab]||EXTRA_ABAS[tab];
    if(f)f(m);
    if(typeof wallAudioSync==='function')wallAudioSync();   // som do wallpaper: mudo só em Ajustes (fade)
}
function go(t){tab=t;nav();sel.clear();renderTab(true)}

function modal(h,opts={}){
    const o=document.createElement('div');o.className='md';
    o.innerHTML=`<div class="mb g ${opts.fullscreen?'fullscreen':''}">${h}</div>`;
    document.body.append(o);
    const onKey=e=>{if(e.key==='Escape'){o.remove();removeEventListener('keydown',onKey);o.onclose&&o.onclose()}};
    addEventListener('keydown',onKey);
    o.close=()=>{removeEventListener('keydown',onKey);o.remove();o.onclose&&o.onclose()};
    o.onmousedown=e=>{if(e.target==o)o.close()};
    return o;
}

const ask=(l,v="")=>new Promise(r=>{
    const m=modal(`<h3>${l}</h3><input id=ai autocomplete=off value="${E(v)}"><div class=row style="justify-content:flex-end"><button class=p id=ok>OK</button></div>`);
    const i=$('#ai',m);
    setTimeout(()=>{i.focus();i.select()},80);
    let done=false;
    const f=()=>{if(done)return;done=true;m.onclose=null;m.close();r(i.value.trim())};
    $('#ok',m).onclick=f;
    i.onkeydown=e=>{if(e.key=='Enter')f()};
    m.onclose=()=>{if(!done){done=true;r(null)}};
});

const askConfirm=(msg,okLabel='Confirmar')=>new Promise(r=>{
    const m=modal(`<h3>${E(msg)}</h3><div class=row style="justify-content:flex-end;margin-top:16px"><button id=no>Cancelar</button><button class=p id=yes>${E(okLabel)}</button></div>`);
    let closed=false;
    $('#yes',m).onclick=()=>{if(closed)return;closed=true;m.onclose=null;m.close();r(true)};
    $('#no',m).onclick=()=>{if(closed)return;closed=true;m.onclose=null;m.close();r(false)};
    m.onclose=()=>{if(!closed){closed=true;r(false)}};
});

const askFile=async(mode='file',title='Escolher arquivo')=>{
    try{
        const r=await(await fetch('api/pick',{method:'POST',body:JSON.stringify({mode,title})})).json();
        return r.path||'';
    }catch(e){return ''}
};

const UPS=[];
function upBar(){
    let b=document.getElementById('upbar');
    if(!UPS.length){if(b)b.remove();return}
    if(!b){b=document.createElement('div');b.id='upbar';document.body.append(b);
        b.style.pointerEvents='auto'; // cancelar: age no mousedown, porque a barra é redesenhada a cada avanço e isso engoliria o clique
        b.addEventListener('mousedown',e=>{const t=e.target.closest&&e.target.closest('[data-upx]');if(!t)return;e.preventDefault();e.stopPropagation();const u=UPS[+t.dataset.upx];if(u&&u.cancel)u.cancel()},true)}
    b.innerHTML=UPS.map((u,i)=>`<div class=upi><span>⬆ ${E(u.name)}</span><small>${u.pct}% <button data-upx=${i} title="Cancelar este envio" style="margin-left:6px;padding:0 7px;cursor:pointer;pointer-events:auto">✕ Cancelar</button></small><div class=upb><i style="width:${u.pct}%"></i></div></div>`).join('');
}
function up(f,splash=false){   // envia com barra de progresso
    return new Promise((res,rej)=>{
        const u={name:f.name||'arquivo',pct:0};UPS.push(u);upBar();
        const x=new XMLHttpRequest();u.cancel=()=>{u.cancelled=true;x.abort()};x.open('POST','api/up?t='+TK+'&name='+encodeURIComponent(f.name||'arquivo.bin')+(splash?'&splash=1':''));
        x.upload.onprogress=e=>{if(e.lengthComputable){u.pct=Math.round(e.loaded*100/e.total);upBar()}};
        const fim=()=>{const i=UPS.indexOf(u);if(i>=0)UPS.splice(i,1);upBar()};
        x.onload=()=>{fim();try{const j=JSON.parse(x.responseText);if(x.status===200&&j.name)res(j.name);else rej(new Error('HTTP '+x.status))}catch(e){rej(e)}};
        x.onerror=()=>{fim();rej(new Error('falha de rede'))};
        x.onabort=()=>{fim();const e=new Error('cancelado');e.cancelado=true;rej(e)};   // o núcleo apaga o pedaço já recebido
        x.send(f);
    });
}
async function addMediaItem(file){
    try{
        const n=await up(file),k=KIND(file.name);
        const it={id:uid(),t:"foto",title:file.name.replace(/\.\w+$/,''),text:"",tags:[...F.inc],files:[{n,o:file.name,k}],links:[],ts:Date.now()};
        D.items.unshift(it);save();return it;
    }catch(e){if(e&&e.cancelado){if(typeof toast==='function')toast('Envio cancelado');return null}alert('Erro ao enviar '+file.name+': '+e.message);return null}
}

function beep(){try{const a=new AudioContext();[0,.3,.6,.9].forEach(t=>{const o=a.createOscillator();o.frequency.value=880;o.connect(a.destination);o.start(a.currentTime+t);o.stop(a.currentTime+t+.18)})}catch(e){}}
function alarms(){   // lembretes com data/hora e alarme ligado
    D.items.forEach(i=>{
        if(i.t=="lembrete"&&i.alarm&&i.due&&!i.done&&!i.fired&&new Date(i.due)<=new Date()){
            i.fired=true;save();
            fireAlarm({id:'l'+i.id,titulo:i.title||'Lembrete',texto:i.text||'',snooze:5,
                onSnooze:()=>{i.due=localISO(Date.now()+5*60000);i.fired=false;save()}});
        }
    });
}

function ctxMenu(x,y,items){
    const c=document.createElement('div');c.className='ctx';c.style.left=x+'px';c.style.top=y+'px';
    c.innerHTML=items.map((it,i)=>it.sep?'<div class=sep></div>':`<div data-i=${i}>${E(it.label)}</div>`).join('');
    document.body.append(c);
    const close=()=>{c.remove();document.removeEventListener('mousedown',on,true);removeEventListener('keydown',onEsc)};
    const on=e=>{if(!c.contains(e.target))close()};
    const onEsc=e=>{if(e.key==='Escape')close()};
    document.addEventListener('mousedown',on,true);
    addEventListener('keydown',onEsc);
    items.forEach((it,i)=>{if(it.sep)return;const el=c.querySelector(`[data-i="${i}"]`);if(el)el.onclick=()=>{close();it.fn()}});
    return c;
}

function filterBar(){return `<div class=bar><input id=qf placeholder="Buscar…" value="${E(F.q)}" style="flex:1;min-width:120px" autocomplete=off><button id=ftg title="Filtrar por tags">🏷 Tags</button><span id=extbar class=chips style="margin:0"></span></div><div id=tgbar class=chips style="display:none"></div>`}
function tagBarRefresh(){try{if(window.__tgRender)window.__tgRender()}catch(e){}}
function wireFilter(after){
    $('#qf').oninput=e=>{F.q=e.target.value;after()};
    const t=$('#tgbar');
    const render=()=>{
        t.innerHTML=D.tags.map(x=>`<span class="chip ${F.inc.has(x)?'on':F.exc.has(x)?'no':''}" data-id="${E(x)}">#${E(x)}</span>`).join('')+'<span class=chip id=atg title="Criar nova tag">+ tag</span>';
        $$('.chip[data-id]',t).forEach(c=>{
            const x=c.dataset.id;
            c.onclick=()=>{
                F.inc.has(x)?(F.inc.delete(x),F.exc.add(x)):F.exc.has(x)?F.exc.delete(x):F.inc.add(x);
                saveFilters();render();after();
            };
            c.oncontextmenu=async e=>{
                e.preventDefault();
                if(await askConfirm(`Excluir a tag "${x}" de tudo?`)){
                    D.tags=D.tags.filter(y=>y!=x);
                    D.items.forEach(i=>i.tags=(i.tags||[]).filter(y=>y!=x));
                    F.inc.delete(x);F.exc.delete(x);save();render();after();
                }
            };
        });
        $('#atg').onclick=async()=>{const n=await ask("Nova tag");if(n&&!D.tags.includes(n)){D.tags.push(n);save();render()}};
    };
    window.__tgRender=()=>{if(t.isConnected)render()};   // outras telas chamam tagBarRefresh() ao criar tag
    render();
    if(F._barOpen)t.style.display='';
    $('#ftg').onclick=()=>{F._barOpen=!F._barOpen;t.style.display=F._barOpen?'':'none'};
    wireFilterExt(after);
}
function wireFilterExt(after){
    const eb=$('#extbar');if(!eb)return;
    const exts={};
    D.items.forEach(i=>{if(i.t==='foto'){(i.files||[]).forEach(f=>{const e=extOf(f);if(e)exts[e]=(exts[e]||0)+1})}});
    if(F.ext&&!exts[F.ext])F.ext=null;[...F.excExt].forEach(k=>{if(!exts[k])F.excExt.delete(k)});
    eb.innerHTML=Object.entries(exts).map(([k,n])=>{
        const isInc=F.ext===k,isExc=F.excExt.has(k);
        return `<span class="chip ${isInc?'on':isExc?'no':''}" data-k="${k}" title="Clique: incluir · 2º: excluir · 3º: limpar">${ico(KIND('x.'+k))} .${k} (${n})</span>`;
    }).join('');
    $$('span[data-k]',eb).forEach(s=>s.onclick=()=>{
        const k=s.dataset.k;
        if(F.ext===k){F.ext=null;F.excExt.add(k)}
        else if(F.excExt.has(k)){F.excExt.delete(k)}
        else{F.ext=k;F.excExt.delete(k)}
        saveFilters();after();wireFilterExt(after);
    });
}
function filtItems(type){
    const q=F.q.toLowerCase();
    return D.items.filter(i=>{
        if(i.t!==type)return false;
        if(![...F.inc].every(t=>(i.tags||[]).includes(t)))return false;
        if([...F.exc].some(t=>(i.tags||[]).includes(t)))return false;
        const files=i.files||[];
        if(F.ext&&!files.some(f=>extOf(f)===F.ext))return false;
        if(F.excExt.size&&files.length&&files.every(f=>F.excExt.has(extOf(f))))return false;
        if(q&&!((i.title||'')+(i.text||'')+(i.tags||[]).join(' ')).toLowerCase().includes(q))return false;
        return true;
    });
}
