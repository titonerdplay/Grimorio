/* ---------- ABERTURA (roda sozinha, antes do resto) + WALLPAPER + FLASH ---------- */
/* Relógio acelerável: o Ruffle não tem botão de "velocidade", então durante uma macro acelerada o relógio que o Flash enxerga
   (performance.now, Date.now e o tempo do requestAnimationFrame) anda S vezes mais rápido. Fora disso S=1 (nada muda).
   O resto do programa (fades etc.) usa RN(), o relógio real. */
const RN=performance.now.bind(performance),DN=Date.now.bind(Date),RAF0=window.requestAnimationFrame.bind(window);
window.__tb={S:1,r0:RN(),v0:RN(),dr0:DN(),dv0:DN()};
performance.now=()=>{const T=window.__tb;return T.man?T.v0:T.v0+(RN()-T.r0)*T.S};
Date.now=()=>{const T=window.__tb;return Math.round(T.man?T.dv0:T.dv0+(RN()-T.r0)*T.S)};
window.requestAnimationFrame=cb=>RAF0(ts=>{const T=window.__tb;cb(T.man?T.v0:T.v0+(ts-T.r0)*T.S)});
function turboSet(S){const T=window.__tb,r=RN();T.v0=T.v0+(r-T.r0)*T.S;T.dv0=T.dv0+(r-T.r0)*T.S;T.r0=r;T.S=Math.max(1,Math.min(10,+S||1))}
window.__ready=new Promise(r=>{window.__rdy=r});

function ruffleReady(){return new Promise((ok,no)=>{if(window.RufflePlayer&&window.RufflePlayer.newest)return ok();window.RufflePlayer=window.RufflePlayer||{};window.RufflePlayer.config={publicPath:'ruffle/',warnOnUnsupportedContent:false};const s=document.createElement('script');s.src='ruffle/ruffle.js';s.onload=()=>ok();s.onerror=()=>{s.remove();no()};document.head.append(s)})}
// coloca um jogo/animação Flash dentro de um elemento (usado na abertura e no wallpaper)
async function mountFlash(host,url,opts={}){
    try{await ruffleReady()}catch(e){if(!opts.quiet)host.innerHTML='<span style="opacity:.6">🎮 Flash indisponível</span>';return null}
    host.innerHTML='';const pl=window.RufflePlayer.newest().createPlayer();pl.style.cssText='width:100%;height:100%';host.appendChild(pl);
    const o2=Object.assign({},opts);delete o2.quiet;delete o2.paused;pl.load(Object.assign({url,allowScriptAccess:true,autoplay:'on',unmuteOverlay:'hidden',splashScreen:false,letterbox:'on'},o2));
    if(opts.volume===0)[0,150,500,1200].forEach(t=>setTimeout(()=>{try{pl.volume=0}catch(e){}},t));   // garante mudo (a opção 'volume' sozinha não bastava)
    if(opts.paused){   // roda mudo por instantes (para desenhar o 1º quadro) e pausa; 'hold' = quem for tocar de verdade solta a pausa
        hideRuffleUi(pl);pl.style.pointerEvents='none';   // sem botão de play e sem clique (não deixa o prévia começar a rodar sozinha)
        pl.__hold=true;const stop=()=>{if(pl.__hold){try{pl.pause()}catch(e){}}};
        pl.addEventListener('loadedmetadata',()=>setTimeout(stop,350),{once:true});setTimeout(stop,900);setTimeout(stop,2000);
    }
    return pl;
}
function hideRuffleUi(pl){let n=0;const iv=setInterval(()=>{const r=pl.shadowRoot;if(r&&!r.__nb){r.__nb=1;const st=document.createElement('style');st.textContent='#play-button,.play-button,#unmute-overlay,.unmute-overlay,#splash-screen,.splash-screen,#virtual-keyboard{display:none!important}';r.append(st)}if(++n>60)clearInterval(iv)},100)}
// rampa de volume (fade in/out) para qualquer coisa com volume: set(v) recebe 0..vol
function rampVol(set,vol,fi,fo,T,alive){const t0=RN();const f=()=>{if(!alive())return;const t=(RN()-t0)/1000;let k=1;if(fi>0)k=Math.min(k,t/fi);if(fo>0)k=Math.min(k,(T-t)/fo);set(vol*Math.max(0,Math.min(1,k)));if(t<T+.3)requestAnimationFrame(f)};f()}
// recarrega um GIF do zero (blob novo = o navegador não reaproveita a animação de onde parou)
async function freshImg(img){try{const b=await(await fetch(img.src)).blob();img.src=URL.createObjectURL(b)}catch(e){const s=img.src;img.src='';img.src=s}}

/* --- tela de abertura: só começa quando a MÍDIA DELA carregou (o resto do programa não importa) --- */
window.__splashDone=new Promise(r=>{window.__splashRes=r});
function playSplash(cfg){
    return new Promise(async done=>{
        let sp=document.getElementById('splash');
        if(!sp){sp=document.createElement('div');sp.id='splash';document.body.append(sp)}
        sp.style.opacity='';sp.className='';
        buildSplash(sp,cfg,{still:true});sp.classList.add('wait');
        let closed=false;
        const close=()=>{if(closed)return;closed=true;sp.style.opacity=0;const v=sp.querySelector('video');
            if(v){const fo=Math.max(0,+cfg.splashFadeOut||0);   // fade out do áudio ao fechar (0 = corte seco)
                if(fo>0&&!v.muted&&v.volume>0){const v0=v.volume,t0=RN(),iv=setInterval(()=>{const k=Math.min(1,(RN()-t0)/700);v.volume=v0*(1-k);if(k>=1){clearInterval(iv);try{v.pause()}catch(e){}}},30)}
                else try{v.pause()}catch(e){}}
            const fp=fh&&fh._pl;if(fp){const v0=Math.max(0,Math.min(1,+cfg.splashVol||0)),fo=Math.max(0,+cfg.splashFadeOut||0);
                if(fo>0&&v0>0){const t0=RN(),iv=setInterval(()=>{const k=Math.min(1,(RN()-t0)/700);try{fp.volume=v0*(1-k)}catch(e){}if(k>=1){clearInterval(iv);try{fp.pause()}catch(e){}}},30)}
                else try{fp.pause()}catch(e){}}
            setTimeout(()=>{sp.remove();done()},800)};
        sp.onclick=close;
        addEventListener('keydown',function k(e){if(e.key==='Escape'){close();removeEventListener('keydown',k)}});
        const media=sp.querySelector('video,img'),fh=sp.querySelector('.flashHost[data-src]');
        const dur=(cfg.splashType!=='text'&&cfg.splashDur?cfg.splashDur:2.5)*1000;
        await new Promise(res=>{
            const cap=setTimeout(res,15000);const fin=()=>{clearTimeout(cap);res()};
            if(fh){mountFlash(fh,fh.dataset.src,{volume:0,paused:true}).then(pl=>{fh._pl=pl;setTimeout(fin,1200)});return}
            if(!media)return fin();
            if(media.tagName==='VIDEO'){media.preload='auto';media.muted=true;media.oncanplay=fin;media.onerror=fin;media.load()}
            else{(media.decode?media.decode():Promise.resolve()).then(fin,fin)}
        });
        if(closed)return;
        const v=sp.querySelector('video');
        if(v){
            const st=+cfg.splashStart||0,vol=Math.max(0,Math.min(1,+cfg.splashVol||0));
            v.loop=true;v.volume=vol;v.muted=vol<=0;
            if(st>0)await new Promise(r=>{v.onseeked=r;try{v.currentTime=st}catch(e){r()}setTimeout(r,2500)});
            const fi=Math.max(0,+cfg.splashFadeIn||0),fo=Math.max(0,+cfg.splashFadeOut||0);
            if(vol>0&&fi>0)v.volume=0;
            try{await v.play()}catch(e){v.muted=true;try{await v.play()}catch(_){}}
            if(vol>0&&(fi>0||fo>0)){   // fade in no começo e fade out no fim da duração da abertura
                const t0=RN(),T=dur/1000;
                const ramp=()=>{if(closed)return;const t=(RN()-t0)/1000;let f=1;if(fi>0)f=Math.min(f,t/fi);if(fo>0)f=Math.min(f,(T-t)/fo);v.volume=vol*Math.max(0,Math.min(1,f));if(t<T+.3)requestAnimationFrame(ramp)};ramp();
            }
        }else if(media&&media.tagName==='IMG'){await freshImg(media);try{await media.decode()}catch(e){}}
        const fp=fh&&fh._pl;
        if(fp){const vol=Math.max(0,Math.min(1,+cfg.splashVol||0)),fi=Math.max(0,+cfg.splashFadeIn||0),fo=Math.max(0,+cfg.splashFadeOut||0);
            fp.__hold=false;fp.style.pointerEvents='';try{fp.volume=(vol>0&&fi>0)?0:vol;fp.play()}catch(e){}
            if(vol>0&&(fi>0||fo>0))rampVol(x=>{try{fp.volume=x}catch(e){}},vol,fi,fo,dur/1000,()=>!closed);
            if(cfg.splashMacro&&cfg.splashMacro.src===cfg.splashImg)flashMacroRun(fp,cfg.splashMacro,()=>!closed,cfg.splashMacroSpeed);   // início automático (cliques/teclas gravados)
        }
        sp.classList.remove('wait');
        setTimeout(close,dur);
    });
}
(async()=>{
    const sp=document.getElementById('splash');if(!sp){window.__splashRes();return}
    let d={};try{d=await(await fetch('api/data')).json()}catch(e){}
    const c=(d&&d.cfg)||{};
    if(c.splash===false){sp.remove();window.__splashRes();return}
    window.__d0=d;
    const tm=c.tema==='personalizado'?(c.temaBase||'escuro'):(c.tema||'escuro');
    document.body.dataset.t=tm;['ac','bg','tx','mu'].forEach(k=>{if(c.cores&&c.cores[k])document.body.style.setProperty('--'+k,c.cores[k])});
    try{const o=JSON.parse(sessionStorage.getItem('thOld'));sessionStorage.removeItem('thOld');if(o){
        const b=document.body,K=['ac','bg','tx','mu'],x=document.createElement('canvas').getContext('2d');
        const rgb=v=>{x.fillStyle='#000';x.fillStyle=v.trim();const h=x.fillStyle;return h[0]==='#'?[1,3,5].map(i=>parseInt(h.substr(i,2),16)):h.match(/[\d.]+/g).slice(0,3).map(Number)};
        const to=K.map(k=>rgb(getComputedStyle(b).getPropertyValue('--'+k))),from=K.map(k=>rgb(o[k])),t0=RN();
        const f=()=>{const p=Math.min(1,(RN()-t0)/1500);K.forEach((k,i)=>{if(p<1)b.style.setProperty('--'+k,'rgb('+from[i].map((v,j)=>Math.round(v+(to[i][j]-v)*p))+')');else if(c.cores&&c.cores[k])b.style.setProperty('--'+k,c.cores[k]);else b.style.removeProperty('--'+k)});if(p<1)RAF0(f)};f();
    }}catch(e){}
    await window.__ready;
    const cfg=Object.assign({splashType:'text',splashDur:3,splashShowMsg:true,msg:{}},c);cfg.msg=Object.assign({},MSG,cfg.msg);
    playSplash(cfg).then(window.__splashRes);
})();

/* --- abas criadas por módulos (app/modulos/*.js) --- */
const EXTRA_ABAS={};
function registrarAba(id,label,fn){EXTRA_ABAS[id]=fn;if(typeof TAB_LABEL!=='undefined')TAB_LABEL[id]=label;if(typeof TABS!=='undefined'&&!TABS.includes(id))TABS.push(id)}

/* --- wallpaper (imagem, GIF, vídeo com som opcional, Flash) --- */
function wallStyle(el,c){const z=Math.max(1,(+c.zoom||100)/100),x=c.x==null?50:c.x,y=c.y==null?50:c.y;el.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:'+(c.fit||'cover')+';object-position:'+x+'% '+y+'%;transform-origin:'+x+'% '+y+'%;transform:scale('+z+')'}
function applyWall(){
    let w=document.getElementById('wall');
    const c=(typeof D!=='undefined'&&D&&D.cfg&&D.cfg.wall)||null;
    if(!w){w=document.createElement('div');w.id='wall';document.body.prepend(w)}
    w.innerHTML='';
    if(!c||c.tipo==='none'||!(c.n||c.local)){w.style.display='none';return}
    w.style.display='';
    const src=c.local?'api/local?path='+encodeURIComponent(c.local):'midia/'+c.n,k=KIND(c.o||c.n||c.local||'');
    let el;
    if(k==='video'){el=document.createElement('video');el.src=src;el.autoplay=true;el.loop=true;el.playsInline=true;el.disablePictureInPicture=true;el.volume=0;el.muted=true;el.play().catch(()=>{});}   // sempre começa mudo; o som sobe com fade em wallAudioSync()
    else if(k==='flash'){el=document.createElement('div');mountFlash(el,src,{volume:0}).then(p=>{el.__pl=p;wallAudioSync(true)})}
    else{el=document.createElement('img');el.src=src;el.draggable=false}
    el.id='wallEl';wallStyle(el,c);
    const dim=document.createElement('div');dim.style.cssText='position:absolute;inset:0;background:var(--bg);opacity:'+((c.dim??45)/100);
    w.append(el,dim);wallAudioReset();wallAudioSync();
    if(c.auto!==false&&(k==='img'||k==='video')){   // ligado por padrão (só fica desligado se a pessoa desligar)
          // contraste automático: clareia/escurece conforme o wallpaper
        const bgLum=(()=>{const x=document.createElement('canvas').getContext('2d');x.fillStyle='#808080';x.fillStyle=getComputedStyle(document.body).getPropertyValue('--bg').trim();const h=x.fillStyle;return /^#/.test(h)?(.299*parseInt(h.slice(1,3),16)+.587*parseInt(h.slice(3,5),16)+.114*parseInt(h.slice(5,7),16))/255:.1})();
        dim.style.transition='opacity .8s';
        const tick=()=>{if(!w.contains(el))return;const l=wallLum(el);if(l!=null){const tg=bgLum<.5?(l-.2)*1.6:(.8-l)*1.6;dim.style.opacity=Math.max(.15,Math.min(.88,tg))}if(k==='video')setTimeout(tick,1500)};
        el.addEventListener(k==='video'?'loadeddata':'load',tick);if(el.complete||el.readyState>=2)tick();
    }
}
/* --- SOM do wallpaper ---
   Regra: o som toca normalmente (volume dos Ajustes) em todas as telas. SÓ na tela de Ajustes ele fica mudo (a prévia lá tem o botão para ouvir).
   Ao entrar em Ajustes: fade out. Ao sair: fade in. Se a pessoa ligou o som pela prévia, ao sair não há fade (já está tocando). */
window.__wallA={pv:false,cur:0,id:0};
function wallAudioReset(){const A=window.__wallA;clearInterval(A.id);A.pv=false;A.cur=0}
function wallBaseVol(){const c=(typeof D==='object'&&D&&D.cfg&&D.cfg.wall)||{};return c.tipo==='none'?0:Math.max(0,Math.min(1,+c.vol||0))}
function wallTarget(){
    if(window.__hidden)return 0;                                  // janela minimizada/na bandeja
    const base=wallBaseVol();
    if(typeof tab!=='undefined'&&tab==='Ajustes')return window.__wallA.pv?(base>0?base:.5):0;
    return base;
}
function wallAudioSet(el,v){
    v=Math.max(0,Math.min(1,v));
    try{
        if(el.tagName==='VIDEO'){
            if(v>0.002){
                el.volume=v;
                if(el.muted){el.muted=false;if(el.paused&&!window.__hidden)el.play().catch(()=>{el.muted=true;window.__wallA.blocked=true})}   // sem permissão de som ainda: tenta de novo no 1º clique
            }else{el.volume=0;el.muted=true}
        }else if(el.__pl){el.__pl.volume=v}
    }catch(e){}
}
function wallAudioSync(instant){
    const A=window.__wallA,el=document.getElementById('wallEl');if(!el)return;
    const to=wallTarget(),from=A.cur;clearInterval(A.id);
    if(instant||Math.abs(to-from)<0.003||window.__hidden){A.cur=to;wallAudioSet(el,to);return}
    const t0=RN(),dur=to>from?1500:700;   // sobe devagar, desce mais rápido
    A.id=setInterval(()=>{
        if(!el.isConnected){clearInterval(A.id);return}
        const k=Math.min(1,(RN()-t0)/dur),e=k*k*(3-2*k);
        A.cur=from+(to-from)*e;wallAudioSet(el,A.cur);
        if(k>=1){clearInterval(A.id);A.cur=to;wallAudioSet(el,to)}
    },40);
}
// se o navegador bloqueou o som até a pessoa clicar, tenta de novo no primeiro clique/tecla
['pointerdown','keydown'].forEach(ev=>addEventListener(ev,()=>{const A=window.__wallA;if(A&&A.blocked){A.blocked=false;wallAudioSync()}},true));
// liga/desliga o som pela prévia dos Ajustes (só vale enquanto estiver em Ajustes)
window.wallSound=function(on){const el=document.getElementById('wallEl');if(!el)return false;window.__wallA.pv=!!on;wallAudioSync();return true};
function wallLum(el){try{const cv=wallLum.cv||(wallLum.cv=document.createElement('canvas'));cv.width=cv.height=16;const x=cv.getContext('2d',{willReadFrequently:true});x.drawImage(el,0,0,16,16);const d=x.getImageData(0,0,16,16).data;let s=0;for(let i=0;i<d.length;i+=4)s+=.2126*d[i]+.7152*d[i+1]+.0722*d[i+2];return s/(d.length/4)/255}catch(e){return null}}

// miniaturas de Flash: tenta mostrar o primeiro quadro (se o Ruffle estiver instalado)
/* --- "print" do Flash: tira uma foto do 1º quadro na primeira vez e depois mostra só a imagem (sem carregar o player, sem tela branca) --- */
function flashShotUrl(src){const m=(typeof D==='object'&&D&&D.cfg&&D.cfg.flashShots)||{};return m[src]?'midia/'+m[src]:''}
function flashShotImg(url){const im=new Image();im.src=url;im.draggable=false;im.style.cssText='width:100%;height:100%;object-fit:contain;display:block;pointer-events:none';return im}
async function flashShotTake(pl,src){
    try{
        if(typeof D!=='object'||!D||typeof up!=='function')return false;
        const cv=pl.shadowRoot&&pl.shadowRoot.querySelector('canvas');if(!cv||!cv.width||!cv.height)return false;
        const k=Math.min(1,640/Math.max(cv.width,cv.height)),o=document.createElement('canvas');o.width=Math.max(1,Math.round(cv.width*k));o.height=Math.max(1,Math.round(cv.height*k));
        const x=o.getContext('2d',{willReadFrequently:true});x.drawImage(cv,0,0,o.width,o.height);
        const d=x.getImageData(0,0,o.width,o.height).data;let any=false,r0=d[0],g0=d[1],b0=d[2],diff=false;
        for(let i=0;i<d.length;i+=4*13){if(d[i+3]>0)any=true;if(Math.abs(d[i]-r0)+Math.abs(d[i+1]-g0)+Math.abs(d[i+2]-b0)>40){diff=true;break}}
        if(!any||!diff)return false;   // vazio ou de uma cor só (jogo ainda não desenhou): não guarda
        const blob=await new Promise(r=>o.toBlob(r,'image/png'));if(!blob)return false;
        const n=await up(new File([blob],'flashshot.png',{type:'image/png'}));if(!n)return false;
        D.cfg.flashShots=D.cfg.flashShots||{};D.cfg.flashShots[src]=n;if(typeof save==='function')save();return true;
    }catch(e){return false}
}
// fila: um Flash por vez (só na primeira vez de cada arquivo); depois que o print existe, o player é descartado
window.__fsq=window.__fsq||Promise.resolve();
function flashShotQueue(el,src,opts){
    window.__fsq=window.__fsq.then(async()=>{
        if(!el.isConnected)return;
        const pl=await mountFlash(el,src,Object.assign({paused:true,quiet:true,volume:0},opts||{}));
        if(!pl)return;pl.style.pointerEvents='none';
        await new Promise(r=>setTimeout(r,2300));
        let ok=await flashShotTake(pl,src);if(!ok){await new Promise(r=>setTimeout(r,1800));ok=await flashShotTake(pl,src)}
        if(ok&&el.isConnected){try{pl.pause()}catch(e){}el.innerHTML='';el.appendChild(flashShotImg(flashShotUrl(src)))}
    }).catch(()=>{});
}
function flashThumbs(root){root.querySelectorAll('.flashThumb[data-src]:not([data-m])').forEach(el=>{el.dataset.m=1;const src=el.dataset.src,u=flashShotUrl(src);
    if(u){el.innerHTML='';el.appendChild(flashShotImg(u));return}
    flashShotQueue(el,src)})}

// prévia do wallpaper nos Ajustes: copia, quadro a quadro, o próprio wallpaper que está tocando no programa (não abre outra mídia).
// Clicar na prévia liga/desliga o som do wallpaper de verdade; ao sair de Ajustes o som é desligado sozinho.
function wallPreview(box,c,onState){
    box.innerHTML='';
    const cv=document.createElement('canvas'),msg=document.createElement('span'),cx=cv.getContext('2d'),tiny=document.createElement('canvas');
    cv.style.cssText='position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:none;cursor:pointer';
    msg.className='mu';msg.style.cssText='display:grid;place-items:center;height:100%;font-size:12px;text-align:center;padding:8px';msg.textContent='sem wallpaper';
    tiny.width=tiny.height=8;const tx=tiny.getContext('2d',{willReadFrequently:true});
    box.append(cv,msg);box.style.cursor='pointer';
    let on=false,lastEl=null,blank=0,still=null;
    const set=v=>{on=!!v;wallSound(on);onState&&onState(on)};
    const frame=()=>{
        if(!box.isConnected){if(on){on=false;wallSound(false)}return}
        requestAnimationFrame(frame);
        const el=document.getElementById('wallEl');
        if(!el){cv.style.display='none';msg.style.display='';msg.textContent='sem wallpaper';return}
        if(el!==lastEl){lastEl=el;blank=0;still=null;if(on){on=false;onState&&onState(false)}}   // wallpaper foi trocado: o som volta a desligado
        const s=el.tagName==='DIV'?(el.__pl&&el.__pl.shadowRoot&&el.__pl.shadowRoot.querySelector('canvas')):el;
        if(!s){return}
        const w=s.videoWidth||s.naturalWidth||s.width,h=s.videoHeight||s.naturalHeight||s.height;
        if(!w||!h)return;
        if(s.tagName==='IMG'&&!isGifName(s.currentSrc||s.src)){if(still===s)return;still=s}   // imagem parada: desenha uma vez só
        const k=Math.min(1,720/Math.max(w,h)),W=Math.max(1,Math.round(w*k)),H=Math.max(1,Math.round(h*k));
        if(cv.width!==W||cv.height!==H){cv.width=W;cv.height=H}
        try{cx.drawImage(s,0,0,W,H)}catch(e){return}
        if(el.tagName==='DIV'&&blank<120){   // Flash: confere se o desenho saiu em branco (alguns jogos não deixam copiar o quadro)
            tx.clearRect(0,0,8,8);tx.drawImage(cv,0,0,8,8);const d=tx.getImageData(0,0,8,8).data;let any=false;for(let i=3;i<d.length;i+=4)if(d[i]>0){any=true;break}
            if(any)blank=-1e9;else if(++blank>=120){cv.style.display='none';msg.style.display='';msg.textContent='Não consegui copiar o quadro deste Flash. O wallpaper continua tocando normalmente.'}
        }
        if(blank<120){cv.style.display='';msg.style.display='none'}
    };
    requestAnimationFrame(frame);
    box.onclick=()=>set(!on);
    return{setSound:set,toggle(){set(!on);return on},isOn:()=>on};
}

/* --- início automático do Flash na abertura (macro de cliques/teclas gravada em Ajustes) --- */
// dispara os eventos gravados sobre o player do Ruffle, nos tempos gravados (ms desde o início da execução). Devolve uma função que cancela.
function stageRect(pl){const r=pl.getBoundingClientRect(),m=pl.metadata;if(!m||!m.width||!m.height)return r;const k=Math.min(r.width/m.width,r.height/m.height),w=m.width*k,h=m.height*k;return{left:r.left+(r.width-w)/2,top:r.top+(r.height-h)/2,width:w,height:h}}
function flashMacroRun(pl,macro,alive,speed){
    if(!pl||!macro||!Array.isArray(macro.ev)||!macro.ev.length)return()=>{};
    const tms=[];let dead=false;
    const tgt=()=>(pl.shadowRoot&&pl.shadowRoot.querySelector('canvas'))||pl;
    const fire=e=>{
        if(dead||(alive&&!alive()))return;
        const T=tgt(),r=macro.st?stageRect(pl):pl.getBoundingClientRect(),x=r.left+e.x*r.width,y=r.top+e.y*r.height;
        const mo=(down,btn)=>({bubbles:true,cancelable:true,composed:true,view:window,clientX:x,clientY:y,screenX:x,screenY:y,button:btn||0,buttons:down?(1<<(btn||0)):0});
        const po=(down,btn)=>Object.assign(mo(down,btn),{pointerId:1,pointerType:'mouse',isPrimary:true});
        try{
            if(e.k==='d'){T.dispatchEvent(new PointerEvent('pointermove',po(false)));T.dispatchEvent(new MouseEvent('mousemove',mo(false)));T.dispatchEvent(new PointerEvent('pointerdown',po(true,e.b)));T.dispatchEvent(new MouseEvent('mousedown',mo(true,e.b)))}
            else if(e.k==='u'){T.dispatchEvent(new PointerEvent('pointerup',po(false,e.b)));T.dispatchEvent(new MouseEvent('mouseup',mo(false,e.b)));T.dispatchEvent(new MouseEvent('click',mo(false,e.b)))}
            else if(e.k==='kd'||e.k==='ku'){const o={key:e.key,code:e.code,keyCode:e.kc,which:e.kc,bubbles:true,cancelable:true,composed:true};T.dispatchEvent(new KeyboardEvent(e.k==='kd'?'keydown':'keyup',o))}
        }catch(x2){}
    };
    // relógio guiado por quadro: o jogo nunca anda mais de 100 ms por quadro, e os cliques seguem o tempo DO JOGO
    const S=Math.max(1,Math.min(10,+speed||1)),T=window.__tb;turboSet(1);T.man=true;
    const lock=document.createElement('div');lock.style.cssText='position:fixed;z-index:1;cursor:wait';pl.parentElement.appendChild(lock);
    const block=e=>{if(e.isTrusted&&e.key!=='Escape'){e.stopImmediatePropagation();e.preventDefault()}};
    addEventListener('keydown',block,true);addEventListener('keyup',block,true);
    const stop=()=>{if(dead)return;dead=true;lock.remove();removeEventListener('keydown',block,true);removeEventListener('keyup',block,true);T.r0=RN();T.man=false};
    let i=0,el=0,prev=RN(),hov=-1;
    const step=()=>{
        if(dead)return;if(!pl.isConnected||(alive&&!alive()))return stop();
        const r=pl.getBoundingClientRect();Object.assign(lock.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
        const n=RN(),d=Math.min((n-prev)*S,100);prev=n;T.v0+=d;T.dv0+=d;el+=d;
        const ev=macro.ev[i];
        if(ev&&ev.t<=el){
            if(ev.k==='d'&&hov!==i){hov=i;const q=macro.st?stageRect(pl):r;tgt().dispatchEvent(new PointerEvent('pointermove',{bubbles:true,composed:true,clientX:q.left+ev.x*q.width,clientY:q.top+ev.y*q.height,pointerId:1,pointerType:'mouse'}))}
            else{try{pl.focus()}catch(x){}fire(ev);i++}
        }
        if(i>=macro.ev.length)return stop();   // última ação feita: volta ao normal na hora
        RAF0(step)};
    RAF0(step);
    pl.__macroCancel=stop;
    return pl.__macroCancel;
}
