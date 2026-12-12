/* ---------- INTERFACE EXTRA: seletor de cor, boas-vindas, alarmes perdidos, PiP, galeria (info/link), avisos ---------- */
window.__afterInit=window.__afterInit||[];

/* --- aviso rápido (toast) --- */
function toast(msg,ms=2800){let t=document.getElementById('toast');if(!t){t=document.createElement('div');t.id='toast';document.body.append(t)}t.textContent=msg;t.classList.add('on');clearTimeout(toast._t);toast._t=setTimeout(()=>t.classList.remove('on'),ms)}

/* --- seletor de cor com barras e cores prontas (no lugar de digitar o código) --- */
const CORES_PRONTAS=['#ff4d4d','#ff8a3d','#ffd24a','#7ddc5a','#2fd1a0','#2aa7e0','#5b7bff','#a066ff','#ff66c4','#ffffff','#bfc5d0','#6b7280','#1f2937','#000000','#8b9cff','#3ddc97','#e5484d','#f5a97f','#c6a0f6','#8bd5ca','#f4dbd6','#24273a','#0f1419','#c0a36e'];
function hex2hsl(h){h=h.replace('#','');const r=parseInt(h.slice(0,2),16)/255,g=parseInt(h.slice(2,4),16)/255,b=parseInt(h.slice(4,6),16)/255,mx=Math.max(r,g,b),mn=Math.min(r,g,b);let H=0,S=0,L=(mx+mn)/2;if(mx!==mn){const d=mx-mn;S=L>.5?d/(2-mx-mn):d/(mx+mn);H=mx===r?(g-b)/d+(g<b?6:0):mx===g?(b-r)/d+2:(r-g)/d+4;H*=60}return[H,S*100,L*100]}
function hsl2hex(h,s,l){s/=100;l/=100;const k=n=>(n+h/30)%12,a=s*Math.min(l,1-l),f=n=>l-a*Math.max(-1,Math.min(k(n)-3,Math.min(9-k(n),1)));return '#'+[f(0),f(8),f(4)].map(x=>Math.round(x*255).toString(16).padStart(2,'0')).join('')}
function pickColorModal(inp){
    let [H,S,L]=hex2hsl(/^#[0-9a-f]{6}$/i.test(inp.value)?inp.value:'#808080');
    const m=modal(`<h3>Escolher cor</h3><div id=cpv style="height:60px;border-radius:14px;margin-bottom:12px;border:1px solid var(--bd)"></div>
     <label class=mu>Cor</label><input type=range id=cph min=0 max=360 step=1 style="width:100%;background:linear-gradient(90deg,#f00,#ff0,#0f0,#0ff,#00f,#f0f,#f00);height:10px;border-radius:6px;-webkit-appearance:none">
     <label class=mu>Intensidade</label><input type=range id=cps min=0 max=100 style="width:100%">
     <label class=mu>Claro / escuro</label><input type=range id=cpl min=0 max=100 style="width:100%">
     <div class=chips id=cpp style="margin-top:10px">${CORES_PRONTAS.map(c=>`<span data-c="${c}" style="background:${c};width:30px;height:30px;border-radius:9px;display:inline-block;cursor:pointer;border:2px solid #fff3"></span>`).join('')}</div>
     <div class=row><button class=p id=cpo>Usar esta cor</button></div>`);
    const upd=(fire)=>{const hx=hsl2hex(H,S,L);$('#cpv',m).style.background=hx;$('#cph',m).value=H;$('#cps',m).value=S;$('#cpl',m).value=L;if(fire){inp.value=hx;inp.dispatchEvent(new Event('input',{bubbles:true}))}return hx};
    ['cph','cps','cpl'].forEach(i=>$('#'+i,m).oninput=()=>{H=+$('#cph',m).value;S=+$('#cps',m).value;L=+$('#cpl',m).value;upd(true)});
    $$('[data-c]',m).forEach(s=>s.onclick=()=>{[H,S,L]=hex2hsl(s.dataset.c);upd(true)});
    $('#cpo',m).onclick=()=>{upd(true);inp.dispatchEvent(new Event('change',{bubbles:true}));m.close()};
    upd(false);
}
document.addEventListener('click',e=>{const i=e.target.closest&&e.target.closest('input[type=color]');if(i){e.preventDefault();pickColorModal(i)}},true);

/* --- escolher arquivo da galeria: UM seletor só, com o mesmo layout da Galeria (linhas justificadas, título, tags, favoritos, pastas, busca) ---
   Usado por wallpaper, tela de abertura, lore etc. Uso: escolherDaGaleria(f=>{...}, ['img','video','kra','flash'], {titulo:'...'}) */
function escolherDaGaleria(cb,tipos=['img','video','kra'],opts={}){
    const hasF=i=>(i.files||[]).filter(f=>tipos.includes(f.k));
    const base=(D.items||[]).filter(i=>hasF(i).length&&(i.t==='foto'||(tipos.includes('video')&&(i.files||[]).some(f=>f.k==='video'))));
    const S={q:'',tags:new Set(),fav:false,pasta:''},pastas=D.pastas||[];
    const allTags=[...new Set(base.flatMap(i=>i.tags||[]))].sort((a,b)=>a.localeCompare(b));
    const m=modal(`<h3 style="margin:0 0 8px">${E(opts.titulo||'Escolher da galeria')}</h3>
     <div class=bar style="flex-wrap:wrap;gap:6px;margin-bottom:8px;align-items:center"><input id=gq placeholder="Buscar por nome ou tag…" style="flex:1;min-width:160px;margin:0"><button id=gfav>★ Favoritos</button>${pastas.length?`<select id=gpa style="width:auto;margin:0"><option value="">Todas as pastas</option>${pastas.map(p=>`<option value="${p.id}">📁 ${E(p.n)}</option>`).join('')}</select>`:''}<span class=mu id=gcnt></span></div>
     ${allTags.length?`<div class=chips id=gtg style="margin-bottom:8px">${allTags.map(t=>`<span class=chip data-t="${E(t)}">#${E(t)}</span>`).join('')}</div>`:''}
     <div id=gwrap style="flex:1;min-height:0;overflow:auto;padding:8px 8px 4px"><div id=gpk class=gal2></div></div>
     <div class=row style="justify-content:flex-end;margin-top:8px"><button id=gx>Cancelar</button></div>`,{});
    // janela redimensionável (puxe o canto de baixo à direita); o tamanho escolhido fica salvo
    const mb=m.querySelector('.mb'),PS=D.cfg.pickSize||{w:860,h:620};
    mb.style.cssText+=`;display:flex;flex-direction:column;overflow:hidden;resize:both;box-sizing:border-box;min-width:420px;min-height:320px;max-width:96vw;max-height:94vh;width:${Math.min(PS.w,innerWidth*.96)}px;height:${Math.min(PS.h,innerHeight*.94)}px`;
    if(window.ResizeObserver){let first=true,tm=0;new ResizeObserver(()=>{if(first){first=false;return}clearTimeout(tm);tm=setTimeout(()=>{if(!mb.isConnected)return;D.cfg.pickSize={w:Math.round(mb.offsetWidth),h:Math.round(mb.offsetHeight)};save()},400)}).observe(mb)}
    const c=m.querySelector('#gpk');
    const draw=()=>{
        const q=S.q.trim().toLowerCase(),pa=pastas.find(p=>p.id===S.pasta);
        const L=base.filter(i=>(!S.fav||i.fav)&&(!pa||pa.ids.includes(i.id))&&[...S.tags].every(t=>(i.tags||[]).includes(t))&&(!q||(i.title||'').toLowerCase().includes(q)||(i.tags||[]).some(t=>t.toLowerCase().includes(q))||hasF(i).some(f=>String(f.o||'').toLowerCase().includes(q))));
        m.querySelector('#gcnt').textContent=L.length+' item(s)';
        c.innerHTML=L.map(i=>`<div class="card g ${i.fav?'fv':''}" data-id="${i.id}"><div class=tb>${thumbG(i)||'<div class=ph>🖼</div>'}${i.fav?'<span class=fav>★</span>':''}</div><div class=cb><h4>${E(i.title)||'(sem título)'}</h4><div class=tg>${(i.tags||[]).map(t=>'#'+E(t)).join(' ')}</div></div></div>`).join('')||'<p class=mu>Nada encontrado.</p>';
        if(typeof flashThumbs==='function')flashThumbs(c);
        if(typeof fitThumbs==='function')fitThumbs(c);
        if(typeof packGal==='function')packGal(c);
    };
    let escolhido=false;m.onclose=()=>{if(!escolhido&&opts.onCancel)opts.onCancel()};
    const escolher=f=>{escolhido=true;m.close();cb(f)};
    c.onclick=e=>{
        const k=e.target.closest('.card[data-id]');if(!k)return;
        const i=base.find(x=>x.id===k.dataset.id),fs=hasF(i);if(!fs.length)return;
        if(fs.length===1)return escolher(fs[0]);
        const m2=modal(`<h3>${E(i.title||'Escolher arquivo')}</h3>${fs.map((f,n)=>`<div class=li data-n=${n} style="cursor:pointer">${ico(f.k)} ${E(String(f.o||'').split(/[\\/]/).pop())}</div>`).join('')}<div class=row><button id=x2>Voltar</button></div>`);
        m2.querySelector('#x2').onclick=()=>m2.close();
        m2.querySelectorAll('[data-n]').forEach(d=>d.onclick=()=>{m2.close();escolher(fs[+d.dataset.n])});
    };
    m.querySelector('#gq').oninput=e=>{S.q=e.target.value;draw()};
    const fb=m.querySelector('#gfav');fb.onclick=()=>{S.fav=!S.fav;fb.classList.toggle('p',S.fav);draw()};
    const pa=m.querySelector('#gpa');if(pa)pa.onchange=()=>{S.pasta=pa.value;draw()};
    m.querySelectorAll('#gtg .chip').forEach(ch=>ch.onclick=()=>{const t=ch.dataset.t;S.tags.has(t)?S.tags.delete(t):S.tags.add(t);ch.classList.toggle('on',S.tags.has(t));draw()});
    m.querySelector('#gx').onclick=()=>m.close();
    draw();
    return m;
}
// versão com promessa: const f=await pegarDaGaleria('all') → arquivo escolhido ou null
function pegarDaGaleria(kinds,opts={}){
    const t=kinds==='all'?['img','video','kra','flash']:kinds==='img'?['img','kra']:Array.isArray(kinds)?kinds:[kinds];
    return new Promise(res=>escolherDaGaleria(f=>res(f),t,Object.assign({},opts,{onCancel:()=>res(null)})));
}
// editor de layout do wallpaper (posição, zoom e ajuste) — mesmo estilo do editor da abertura
function wallEditor(done){
    const c=D.cfg,W=c.wall=c.wall||{tipo:'none',vol:0,dim:45,fit:'cover'};
    const R=typeof SPL_REF!=='undefined'?SPL_REF:{w:1280,h:800};
    const m=modal(`<div class=row><b>🎨 Editar wallpaper</b><span class=mu>arraste para mover · roda do mouse = zoom</span><span class=grow></span><button id=wd class=p>Pronto</button></div>
     <div id=wst style="position:relative;aspect-ratio:${R.w}/${R.h};width:min(100%,${(55*R.w/R.h).toFixed(1)}vh);margin:8px auto;background:var(--bg);border:1px solid var(--bd);border-radius:12px;overflow:hidden;cursor:move;touch-action:none"></div>
     <div class=row><span class=mu style="width:110px">Ajuste</span><select id=wfit style="width:auto"><option value=cover>Preencher</option><option value=contain>Conter</option><option value=fill>Esticar</option></select></div>
     <div class=row><span class=mu style="width:110px">Zoom</span><input type=range id=wz min=100 max=400 style="flex:1"><span id=wzv class=mu style="width:50px"></span></div>
     <div class=row><span class=mu style="width:110px">Horizontal</span><input type=range id=wx min=0 max=100 style="flex:1"></div>
     <div class=row><span class=mu style="width:110px">Vertical</span><input type=range id=wy min=0 max=100 style="flex:1"></div>
     <div class=row><button id=wrs>Redefinir</button></div>`,{fullscreen:false});
    m.querySelector('.mb').style.width='min(900px,96vw)';
    const st=m.querySelector('#wst'),src=W.local?'api/local?path='+encodeURIComponent(W.local):'midia/'+W.n,k=KIND(W.o||W.n||W.local||'');
    let el;
    if(k==='video'){el=document.createElement('video');el.src=src;el.autoplay=true;el.loop=true;el.muted=true;el.playsInline=true;el.disablePictureInPicture=true;el.play().catch(()=>{})}
    else if(k==='flash'){el=document.createElement('div');mountFlash(el,src)}
    else{el=document.createElement('img');el.src=src;el.draggable=false}
    st.append(el);
    const $m=s=>m.querySelector(s),clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    const upd=(final)=>{wallStyle(el,W);if(k==='flash')el.style.pointerEvents='none';$m('#wz').value=W.zoom||100;$m('#wzv').textContent=(W.zoom||100)+'%';$m('#wx').value=W.x==null?50:W.x;$m('#wy').value=W.y==null?50:W.y;$m('#wfit').value=W.fit||'cover';const we=document.getElementById('wallEl');if(we)wallStyle(we,W);if(final)save()};
    $m('#wfit').onchange=e=>{W.fit=e.target.value;upd(true)};
    $m('#wz').oninput=e=>{W.zoom=+e.target.value;upd()};$m('#wz').onchange=()=>upd(true);
    $m('#wx').oninput=e=>{W.x=+e.target.value;upd()};$m('#wx').onchange=()=>upd(true);
    $m('#wy').oninput=e=>{W.y=+e.target.value;upd()};$m('#wy').onchange=()=>upd(true);
    $m('#wrs').onclick=()=>{W.x=50;W.y=50;W.zoom=100;W.fit='cover';upd(true)};
    let dr=null;
    st.onpointerdown=e=>{st.setPointerCapture(e.pointerId);dr={x:e.clientX,y:e.clientY,ox:W.x==null?50:W.x,oy:W.y==null?50:W.y}};
    st.onpointermove=e=>{if(!dr)return;const r=st.getBoundingClientRect(),z=Math.max(1,(W.zoom||100)/100);W.x=Math.round(clamp(dr.ox-(e.clientX-dr.x)/r.width*100/z,0,100));W.y=Math.round(clamp(dr.oy-(e.clientY-dr.y)/r.height*100/z,0,100));upd()};
    st.onpointerup=st.onpointercancel=()=>{if(dr){dr=null;upd(true)}};
    st.onwheel=e=>{e.preventDefault();W.zoom=clamp((W.zoom||100)+(e.deltaY<0?10:-10),100,400);upd(true)};
    const fim=()=>{save();applyWall();if(done)done()};
    $m('#wd').onclick=()=>{m.close()};m.onclose=fim;
    upd(false);
}

/* --- boas-vindas (nome do usuário) --- */
window.__afterInit.push(async()=>{
    if(D.cfg.nome||D.cfg.onboarded)return;
    await (window.__splashDone||Promise.resolve());
    let sug='';try{const u=await(await fetch('api/usuario')).json();sug=(u.full||u.user||u.pc||'');sug=sug.replace(/^./,c=>c.toUpperCase())}catch(e){}
    const m=modal(`<h2>Bem-vindo! 👋</h2><p class=mu>Como devo te chamar? (aparece na abertura)</p><input id=obn value="${E(sug)}"><div class=row><button class=p id=obok>Continuar</button><button id=obsk>Pular</button></div>`);
    const fim=nome=>{D.cfg.onboarded=true;if(nome)D.cfg.nome=nome;save();m.close();nav()};
    $('#obok',m).onclick=()=>fim($('#obn',m).value.trim());$('#obsk',m).onclick=()=>fim('');$('#obn',m).focus();
});

/* --- avisa alarmes que passaram enquanto o programa estava fechado --- */
window.__afterInit.push(async()=>{
    await (window.__splashDone||Promise.resolve());await new Promise(r=>setTimeout(r,1500));
    ensureAlarmData();const n=new Date(),now=n.getHours()*60+n.getMinutes(),day=n.getDay(),today=localISO(n.getTime()).slice(0,10);
    const missed=D.alarmes.filter(a=>{if(!a.ativo||a.grupo==='agua')return false;const[h,mn]=a.hora.split(':').map(Number),t=h*60+mn;return t<now&&now-t<720&&(!a.dias||!a.dias.length||a.dias.includes(day))&&a.ultimo!==today+a.hora&&!a.uma});
    if(!missed.length)return;
    missed.forEach(a=>a.ultimo=today+a.hora);save();
    const m=modal(`<h2>⏰ Alarmes que passaram</h2><p class=mu>O programa estava fechado nesses horários:</p>${missed.map(a=>`<div class=li><b>${a.hora}</b> ${E(a.nome||'Alarme')}</div>`).join('')}<div class=row><button class=p id=ok>Entendi</button></div>`);
    $('#ok',m).onclick=()=>m.close();
});

/* --- abertura de novo quando a janela volta da bandeja (se configurado) --- */
window.onShown=()=>{if(D.cfg.splashMode==='sempre'&&D.cfg.splash!==false&&typeof playSplash==='function')playSplash(Object.assign({splashType:'text',splashDur:3,splashShowMsg:true,msg:{}},D.cfg,{msg:Object.assign({},MSG,D.cfg.msg||{})}))};

/* --- Picture-in-Picture (janelinha própria, do tamanho exato da mídia) --- */
async function abrirPip(i){
    const f=(i.files||[]).find(x=>['img','video'].includes(x.k));if(!f){toast('Este item não tem imagem/vídeo/GIF para o PiP');return}
    const src=f.local?'api/local?path='+encodeURIComponent(f.local):'midia/'+f.n,kind=f.k==='video'?'video':'img';
    let w=480,h=270;
    try{await new Promise(res=>{if(kind==='video'){const v=document.createElement('video');v.preload='metadata';v.onloadedmetadata=()=>{w=v.videoWidth;h=v.videoHeight;res()};v.onerror=res;v.src=src}else{const im=new Image();im.onload=()=>{w=im.naturalWidth;h=im.naturalHeight;res()};im.onerror=res;im.src=src}})}catch(e){}
    const k=Math.min(1,480/Math.max(w,h,1));w=Math.max(120,Math.round(w*k));h=Math.max(80,Math.round(h*k));
    const pip=D.cfg.pip||{};
    try{const r=await(await fetch('api/pip?t='+TK,{method:'POST',body:JSON.stringify({src,kind,w,h,opacity:pip.op??1,ghost:!!pip.ghost})})).json();toast(r.ok?'PiP aberto — passe o mouse nele para ver os botões':'O PiP só funciona na janela do programa')}catch(e){toast('PiP indisponível')}
}

/* --- informações de arquivo (tamanho, dimensões, duração de vídeo/GIF/WebP animado) --- */
async function duracaoAnimada(url){
    try{const buf=new Uint8Array(await(await fetch(url)).arrayBuffer());let d=0;
        if(buf[0]===0x47&&buf[1]===0x49){for(let i=0;i<buf.length-8;i++){if(buf[i]===0x21&&buf[i+1]===0xF9&&buf[i+2]===4){d+=(buf[i+4]|buf[i+5]<<8)*10}}return d/1000}
        if(buf[0]===0x52&&buf[8]===0x57){for(let i=12;i<buf.length-24;){const tag=String.fromCharCode(buf[i],buf[i+1],buf[i+2],buf[i+3]),sz=buf[i+4]|buf[i+5]<<8|buf[i+6]<<16|buf[i+7]<<24;if(tag==='ANMF')d+=buf[i+8+12]|buf[i+8+13]<<8|buf[i+8+14]<<16;i+=8+sz+(sz&1)}return d/1000}
    }catch(e){}return null}
async function infoItem(i){
    const f=(i.files||[])[0];if(!f)return toast('Sem arquivo');
    const src=f.local?'api/local?path='+encodeURIComponent(f.local):'midia/'+f.n;let linhas=[['Nome',f.o],['Tipo',f.k+' (.'+extOf(f)+')'],['Onde está',f.local?'Caminho no PC: '+f.local:'Dentro do programa (portátil)']];
    try{const r=await fetch(src,{method:'HEAD'});const cl=+r.headers.get('content-length');if(cl)linhas.push(['Tamanho',cl>1048576?(cl/1048576).toFixed(1)+' MB':Math.round(cl/1024)+' KB'])}catch(e){}
    if(f.k==='video'){await new Promise(res=>{const v=document.createElement('video');v.preload='metadata';v.onloadedmetadata=()=>{linhas.push(['Resolução',v.videoWidth+'×'+v.videoHeight],['Duração',v.duration.toFixed(1)+' s']);res()};v.onerror=res;v.src=src})}
    else if(f.k==='img'){await new Promise(res=>{const im=new Image();im.onload=()=>{linhas.push(['Resolução',im.naturalWidth+'×'+im.naturalHeight]);res()};im.onerror=res;im.src=src});if(/^(gif|webp|apng)$/.test(extOf(f))){const d=await duracaoAnimada(src);if(d)linhas.push(['Duração da animação',d.toFixed(2)+' s'])}}
    if(i.link)linhas.push(['Link de origem',i.link]);
    const m=modal(`<h3>ℹ ${E(i.title||f.o)}</h3>${linhas.map(([a,b])=>`<div class=row><span class=mu style="width:150px">${a}</span><span>${E(b)}</span></div>`).join('')}<div class=row><button class=p id=ok>Fechar</button></div>`);$('#ok',m).onclick=()=>m.close();
}
function abrirLink(u){if(!/^https?:\/\//i.test(u||'')){toast('Link inválido');return}fetch('api/openurl?t='+TK,{method:'POST',body:JSON.stringify({url:u})}).catch(()=>window.open(u,'_blank'))}

/* --- barras (input range) no mesmo estilo da barra de vídeo: a barra começa e termina exatamente onde o botão chega --- */
(function(){
    const st=document.createElement('style');st.id='rangeFix';
    st.textContent=`input[type=range]:not(#cph){-webkit-appearance:none!important;appearance:none!important;height:16px!important;padding:0!important;border:0!important;border-radius:0!important;cursor:pointer;outline:none;
      background-color:transparent!important;
      background-image:linear-gradient(#7c9cff,#7c9cff),linear-gradient(rgba(255,255,255,.3),rgba(255,255,255,.3))!important;
      background-repeat:no-repeat!important;
      background-position:6px 6px,6px 6px!important;
      background-size:calc((100% - 12px)*var(--p,0)) 4px,calc(100% - 12px) 4px!important}
    input[type=range]:not(#cph)::-webkit-slider-runnable-track{background:transparent!important;height:16px!important;border:0!important}
    input[type=range]:not(#cph)::-webkit-slider-thumb{-webkit-appearance:none!important;appearance:none!important;width:12px!important;height:12px!important;margin-top:2px!important;border-radius:50%!important;background:#fff!important;border:0!important;box-shadow:0 0 3px #000a!important}
    input[type=range]:not(#cph)::-moz-range-track{background:transparent!important;height:16px!important;border:0!important}
    input[type=range]:not(#cph)::-moz-range-thumb{width:12px!important;height:12px!important;border-radius:50%!important;background:#fff!important;border:0!important;box-shadow:0 0 3px #000a!important}`;
    document.head.appendChild(st);
    const sync=el=>{const mn=+el.min||0,mx=el.max===''?100:+el.max,v=+el.value,p=mx>mn?Math.max(0,Math.min(1,(v-mn)/(mx-mn))):0,k=el.min+'|'+el.max+'|'+el.value;if(el.__rk!==k){el.__rk=k;el.style.setProperty('--p',p)}};
    const all=()=>document.querySelectorAll('input[type=range]').forEach(sync);
    addEventListener('input',e=>{if(e.target&&e.target.type==='range')sync(e.target)},true);
    addEventListener('change',e=>{if(e.target&&e.target.type==='range')sync(e.target)},true);
    setInterval(all,200);all();
})();

/* --- janela escondida na bandeja: pausa vídeos/Flash e o desenho de tudo (o Python avisa por aqui) --- */
window.__vis=function(on){
    window.__hidden=!on;
    document.documentElement.classList.toggle('bghid',!on);
    document.querySelectorAll('video').forEach(v=>{try{if(!on){if(!v.paused){v.__wasP=1;v.pause()}}else if(v.__wasP){v.__wasP=0;v.play().catch(()=>{})}}catch(e){}});
    document.querySelectorAll('ruffle-player,ruffle-embed').forEach(p=>{try{if(!on){if(!p.__hold&&!p.__wasP){p.__wasP=1;p.pause()}}else if(p.__wasP){p.__wasP=0;p.play()}}catch(e){}});
    if(typeof wallAudioSync==='function')wallAudioSync(!on);   // some na hora ao esconder; volta com fade ao reaparecer
};
/* detecta janela MINIMIZADA sozinho (sem depender do Python): aba oculta, janela fora da tela (-32000) ou tamanho zero */
(function(){let hid=null;const chk=()=>{const h=document.hidden||document.visibilityState==='hidden'||(window.screenX<=-30000&&window.screenY<=-30000)||innerWidth===0||innerHeight===0;if(h!==hid){const first=hid===null;hid=h;if(!first||h)window.__vis(!h)}};document.addEventListener('visibilitychange',chk);addEventListener('focus',chk);addEventListener('resize',chk);setInterval(chk,400);chk()})();
