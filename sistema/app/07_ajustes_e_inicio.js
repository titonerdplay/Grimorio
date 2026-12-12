/* ---------- AJUSTES ---------- */
// gravar / testar o "início automático" do Flash da abertura (cliques e teclas com o tempo de cada um)
// T (opcional) = macro de um arquivo da galeria: {src, get(), set(m), speed()}. Sem T = macro da abertura.
async function macroEditor(c,mode,done,T){
    const src=T?T.src:splashSrc(c.splashImg),rec=mode==='rec';
    const m=modal(`<h3>${rec?'⏺ Gravar início do Flash':'▶ Testar início automático'}</h3>
      <p class=mu style="font-size:12px;margin:0 0 8px">${rec?'O jogo abre parado. Aperte <b>Começar a gravar</b> e jogue normalmente (clique em "play", escolha opções…). Os cliques e as teclas são gravados com o tempo exato. Aperte <b>Parar e salvar</b> quando chegar onde quer.':'O jogo abre parado. Aperte <b>Rodar macro</b> para ver o início automático acontecendo (sem som).'}</p>
      <div id=mcHost style="position:relative;width:min(100%,calc(62vh*4/3),960px);aspect-ratio:4/3;margin:0 auto;background:#000;border-radius:10px;overflow:hidden;display:grid;place-items:center;color:#fff">Carregando…</div>
      <div class=row style="margin-top:10px"><button class=p id=mcGo disabled>${rec?'⏺ Começar a gravar':'▶ Rodar macro'}</button><button id=mcX>Fechar</button><span id=mcInfo class=mu style="flex:1"></span></div>`);
    const host=$('#mcHost',m),go=$('#mcGo',m),info=$('#mcInfo',m);let pl=null,ev=[],t0=0,recording=false,cancel=null,alive=true;
    const closeOrig=m.close;m.close=()=>{alive=false;if(cancel)cancel();try{if(pl){pl.volume=0;pl.pause()}}catch(e){}closeOrig.call(m)};
    $('#mcX',m).onclick=()=>m.close();
    pl=await mountFlash(host,src,{volume:0,paused:true});
    if(!pl||!alive)return;
    setTimeout(()=>{go.disabled=false},1300);   // mesmo tempo de "arrumação" que a abertura usa antes de soltar o jogo
    const rel=()=>{pl.__hold=false;pl.style.pointerEvents='';const go1=()=>{try{pl.volume=0;pl.play()}catch(e){}};go1();[80,250,600,1200].forEach(t=>setTimeout(()=>{if(alive&&!pl.__hold)go1()},t))};   // reforça o play: o Ruffle às vezes ignora o primeiro
    if(!rec){go.onclick=()=>{go.disabled=true;rel();cancel=flashMacroRun(pl,T?T.get():c.splashMacro,()=>alive,T?T.speed():c.splashMacroSpeed);info.textContent='rodando…'};return}
    const norm=e=>{const r=stageRect(pl);return{x:Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),y:Math.max(0,Math.min(1,(e.clientY-r.top)/r.height))}};
    const now=()=>Math.round(performance.now()-t0);
    const onP=k=>e=>{if(!recording)return;const p=norm(e);ev.push({t:now(),k,x:+p.x.toFixed(4),y:+p.y.toFixed(4),b:e.button||0});info.textContent=ev.length+' ações'};
    const onK=k=>e=>{if(!recording||e.key==='Escape')return;ev.push({t:now(),k,key:e.key,code:e.code,kc:e.keyCode||0});info.textContent=ev.length+' ações'};
    const L=[['pointerdown',onP('d')],['pointerup',onP('u')],['keydown',onK('kd')],['keyup',onK('ku')]];
    L.slice(0,2).forEach(([n,f])=>host.addEventListener(n,f,true));
    L.slice(2).forEach(([n,f])=>addEventListener(n,f,true));   // teclas valem mesmo se o foco estiver fora do jogo
    const closeRec=m.close;m.close=()=>{L.forEach(([n,f])=>{host.removeEventListener(n,f,true);removeEventListener(n,f,true)});closeRec()};
    go.onclick=()=>{
        if(!recording){recording=true;ev=[];rel();t0=performance.now();go.textContent='⏹ Parar e salvar';info.textContent='gravando… jogue agora';return}
        recording=false;const dur=now();
        if(!ev.length){toast('Nada foi gravado');m.close();return}
        if(T)T.set({ev,dur,st:1});else{c.splashMacro={src:c.splashImg,ev,dur,st:1};save()}toast('Início automático salvo ('+ev.length+' ações)');m.close();done&&done();
    };
}

// redesenha Ajustes SEM animação e mantendo seções abertas e posição da rolagem (nada de "reiniciar" a janela)
function setRefresh(){const m=$('#main');if(!m||tab!=='Ajustes')return setRefresh();
 const keys=()=>[['m',m],...[...m.querySelectorAll('.two>.g')].map((x,i)=>['g'+i,x]),...['spHist','spPre','wpHist','xt'].map(id=>[id,m.querySelector('#'+id)])].filter(p=>p[1]);
 const sc=keys().map(([k,x])=>[k,x.scrollTop]),op=[...m.querySelectorAll('details')].map(d=>d.open);
 renderTab(false);
 [...m.querySelectorAll('details')].forEach((d,i)=>{if(op[i]!==undefined)d.open=op[i]});
 const now=Object.fromEntries(keys());sc.forEach(([k,t])=>{if(now[k])now[k].scrollTop=t})}
// segure (~0,25 s) e arraste um bloco para trocar de posição; os outros deslizam
function dragSort(box,onDrop){let dr=null,timer=null,sx=0,sy=0,pid=0,pend=null;
 const tiles=()=>[...box.children].filter(x=>x.classList&&x.classList.contains('hmini'));
 const stopT=()=>{clearTimeout(timer);timer=null};
 box.addEventListener('pointerdown',e=>{if(e.button!==0)return;const t=e.target.closest('.hmini');if(!t||e.target.closest('button,input,select'))return;sx=e.clientX;sy=e.clientY;pid=e.pointerId;pend=t;timer=setTimeout(()=>start(t),260)});
 const start=t=>{timer=null;pend=null;const r=t.getBoundingClientRect();dr={t,offX:sx-r.left,offY:sy-r.top,tx:0,ty:0,from:tiles().indexOf(t)};try{box.setPointerCapture(pid)}catch(e){}
  t.style.transition='none';t.style.zIndex=10;t.style.position='relative';t.style.boxShadow='0 8px 20px #0009';t.style.opacity='.92';t.style.cursor='grabbing';box.style.userSelect='none'};
 const mv=e=>{const t=dr.t,r=t.getBoundingClientRect(),lx=r.left-dr.tx,ly=r.top-dr.ty;dr.tx=e.clientX-dr.offX-lx;dr.ty=e.clientY-dr.offY-ly;t.style.transform=`translate(${dr.tx}px,${dr.ty}px)`;
  const others=tiles().filter(x=>x!==t),hit=others.find(x=>{const q=x.getBoundingClientRect();return e.clientX>q.left&&e.clientX<q.right&&e.clientY>q.top&&e.clientY<q.bottom});
  if(!hit)return;
  const first=new Map(others.map(x=>[x,x.getBoundingClientRect()])),v0=t.getBoundingClientRect(),all=tiles();
  if(all.indexOf(t)<all.indexOf(hit))hit.after(t);else hit.before(t);
  const v1=t.getBoundingClientRect();dr.tx+=v0.left-v1.left;dr.ty+=v0.top-v1.top;t.style.transform=`translate(${dr.tx}px,${dr.ty}px)`;
  others.forEach(x=>{x.style.transition='none';x.style.transform=''});
  others.forEach(x=>{const a=first.get(x),b=x.getBoundingClientRect(),dx=a.left-b.left,dy=a.top-b.top;if(dx||dy){x.style.transform=`translate(${dx}px,${dy}px)`;x.offsetHeight;x.style.transition='transform .2s ease';x.style.transform=''}})};
 const end=()=>{stopT();if(!dr)return;const t=dr.t,order=tiles().map(x=>+x.dataset.i);dr=null;
  t.style.transition='transform .18s ease';t.style.transform='';t.style.boxShadow='';t.style.opacity='';t.style.cursor='';box.style.userSelect='';
  if(order.some((v,i)=>v!==i))setTimeout(()=>onDrop(order),200);else setTimeout(()=>{t.style.zIndex='';t.style.position=''},200)};
 box.addEventListener('pointermove',e=>{if(timer&&!dr&&Math.hypot(e.clientX-sx,e.clientY-sy)>6){const tt=pend;stopT();if(tt)start(tt)}if(dr)mv(e)});
 box.addEventListener('pointerup',end);box.addEventListener('pointercancel',end)}

// histórico da abertura: guarda TODA a configuração (mídia, layout, textos, tempos, fades, volume…) e acompanha as edições
function splAddHist(c){splSync();const id=uid();c.splashHistory=c.splashHistory||[];c.splashHistory.unshift({id,name:c.splashImg,ts:Date.now(),cfg:splSnap(c)});if(c.splashHistory.length>80)c.splashHistory.length=80;c.splashCurHist=id}
// histórico do wallpaper: copia tudo do wallpaper (arquivo, volume, escurecer, ajuste, zoom/posição…)
function wallAddHist(c){splSync();c.wallHistory=c.wallHistory||[];const w=c.wall||{},id=uid();c.wallHistory.unshift({id,ts:Date.now(),o:w.o||'',n:w.n||null,local:w.local||null,wall:wallSnap(c)});if(c.wallHistory.length>80)c.wallHistory.length=80;c.wallCurHist=id}

function vSet(m){
    const c=D.cfg;c.splashHistory=c.splashHistory||[];c.splashPresets=c.splashPresets||[];
    const sizeMap={small:'40vmin',medium:'70vmin',large:'90vmin'};
    const curSize=sizeMap[c.splashSize||'medium'];
    const curSrc=splashSrc(c.splashImg);
    const curKind=splashMediaKind(c.splashImg);
    const curMsg=(c.splashCustomText||'').trim()||renderMsg(c.msg[periodo()],c.nome);
    const miniStyle='display:block;width:100%;height:84px;object-fit:contain;border-radius:6px;background:#0003';
    const miniBtns=(a,i)=>`<span style="display:flex;gap:4px"><button data-${a}-set="${i}" style="flex:1;padding:2px 4px;font-size:11px">Usar</button><button data-${a}-del="${i}" style="padding:2px 6px;font-size:11px">✕</button></span>`;
    const histHtml=c.splashHistory.map((s,i)=>{
        const src=splashSrc(s.name);const kd=splashMediaKind(s.name),isVid=kd==='video',isFl=kd==='flash';
        const media=src?(isFl?`<div class=flashThumb data-src="${src}" style="width:100%;height:84px;border-radius:6px;overflow:hidden;background:#0004;position:relative"></div>`:isVid?`<video src="${src}#t=0.1" preload="metadata" muted style="${miniStyle}" draggable="false"></video>`:`<img src="${src}" style="${miniStyle}" draggable="false" onerror="this.style.display='none'">`):`<div style="height:84px;border-radius:6px;background:#0003"></div>`;
        return `<div class=hmini style="display:flex;flex-direction:column;gap:4px;min-width:0" title="${E(s.name)}">
          ${media}
          <div style="font-size:10px;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${E(s.name)}</b></div>
          <div class=mu style="font-size:10px">${isFl?'flash':isVid?'vídeo':'imagem'} · ${new Date(s.ts||Date.now()).toLocaleDateString('pt-BR')}</div>
          ${miniBtns('sph',i)}
        </div>`;
    }).join('')||'<span class=mu>Vazio.</span>';
    const wallHistHtml=(c.wallHistory||[]).map((h,i)=>{const w=h.wall||{},nm=w.o||h.o||w.n||'',src=w.local?'api/local?path='+encodeURIComponent(w.local):(w.n?'midia/'+w.n:''),k=KIND(nm||w.n||w.local||'');
        const media=src?(k==='flash'?`<div class=flashThumb data-src="${src}" style="width:100%;height:84px;border-radius:6px;overflow:hidden;background:#0004;position:relative"></div>`:k==='video'?`<video src="${src}#t=0.1" preload="metadata" muted style="${miniStyle}" draggable="false"></video>`:`<img src="${src}" style="${miniStyle}" draggable="false" onerror="this.style.display='none'">`):`<div style="height:84px;border-radius:6px;background:#0003"></div>`;
        return `<div class=hmini style="display:flex;flex-direction:column;gap:4px;min-width:0" title="${E(nm)}">${media}<div style="font-size:10px;line-height:1.2;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${E(nm)}</b></div><div class=mu style="font-size:10px">${k==='flash'?'flash':k==='video'?'vídeo':'imagem'} · ${new Date(h.ts||Date.now()).toLocaleDateString('pt-BR')}</div>${miniBtns('wh',i)}</div>`}).join('')||'<span class=mu>Vazio.</span>';
    const presetsHtml=c.splashPresets.map((p,i)=>{
        const src=splashSrc(p.img);const kd=splashMediaKind(p.img),isVid=kd==='video',isFl=kd==='flash';
        const media=src?(isFl?`<div class=flashThumb data-src="${src}" style="width:100%;height:84px;border-radius:6px;overflow:hidden;background:#0004;position:relative"></div>`:isVid?`<video src="${src}#t=0.1" preload="metadata" muted draggable="false" style="${miniStyle}"></video>`:`<img src="${src}" draggable="false" style="${miniStyle}" onerror="this.style.display='none'">`):`<div style="height:84px;border-radius:6px;background:#0003;display:grid;place-items:center;padding:4px;overflow:hidden;font-size:10px;text-align:center">${E((((p.cfg&&p.cfg.splashCustomText)||p.customText)||'').slice(0,60))}</div>`;
        return `<div class=hmini data-i="${i}" style="display:flex;flex-direction:column;gap:4px;min-width:0;cursor:grab;user-select:none" title="${E(p.name)}">
          ${media}
          <div style="font-size:13px;line-height:1.25;overflow:hidden;text-overflow:ellipsis;white-space:nowrap"><b>${E(p.name)}</b></div>
          ${miniBtns('pr',i)}
        </div>`;
    }).join('')||'<span class=mu>Nenhum preset.</span>';
    m.innerHTML=`<h2>Ajustes</h2>
     <div class=two style="align-items:flex-start">
      <div class="g grow" style="padding:20px">
       <h3 style="margin-top:0">Identidade</h3>
       <div class=row><span class=mu style="width:140px">Ícone</span><button id=icbtn>🖼 Escolher imagem…</button><button id=icgal>🎞 Da galeria…</button><input type=file id=icf accept="image/*" hidden><button id=icsc>📌 Criar atalho na Área de Trabalho</button></div>
      <div class=row><span class=mu style="width:140px">Abas visíveis</span>${TABS.filter(x=>!['Ajustes','Lixeira'].includes(x)).map(x=>`<label><input type=checkbox data-ht="${x}" ${(c.hideTabs||[]).includes(x)?'':'checked'}> ${E((c.tabCfg&&c.tabCfg[x]&&c.tabCfg[x].label)||TAB_LABEL[x]||x)}</label>`).join(' ')}</div>
      ${AREA.area===2?`<div class=row><span class=mu style="width:140px">🔒 Senha da área 2</span><button id=pwset>${AREA.pass?'Alterar senha':'Definir senha'}</button>${AREA.pass?'<button id=pwrm>Remover senha</button>':''}<small class=mu>guardada em binário em dados/area2/senha.bin</small></div>`:''}
      <div class=row><span class=mu style="width:140px">Nome do programa</span><input id=aname value="${E(c.appName||'Meu Caderno')}" autocomplete=off></div>
       <div class=row><span class=mu style="width:140px">Seu nome</span><input id=nm value="${E(c.nome)}" autocomplete=off></div>
       <div class=row><span class=mu style="width:140px">Tema</span><select id=te>${["escuro","claro","verde","roxo","rosa","aero","xp","cyber","oceano","poente","mono","sakura","dracula","retro95",...(c.tema==='personalizado'?['personalizado']:[])].map(t=>`<option ${t==c.tema?'selected':''}>${t}</option>`)}</select></div>
       <div class=row><span class=mu style="width:140px">Cores</span>Destaque <input type=color id=c_ac value="${cssHex('ac')}"> Fundo <input type=color id=c_bg value="${cssHex('bg')}"> Texto <input type=color id=c_tx value="${cssHex('tx')}"> Texto 2 <input type=color id=c_mu value="${cssHex('mu')}"><button id=rc>Restaurar</button></div>
       <h3>Tela de abertura</h3>
       <div class=row><label><input type=checkbox id=sp ${c.splash!==false?'checked':''}> Mostrar tela de abertura</label></div>
       <div class=row><span class=mu style="width:140px">Tipo</span><select id=spt><option value=text ${c.splashType==='text'?'selected':''}>Texto</option><option value=file ${c.splashType!=='text'?'selected':''}>Arquivo</option></select></div>
       <div class=row><label><input type=checkbox id=spmsg ${c.splashShowMsg!==false?'checked':''}> Mostrar mensagem junto</label></div>
       <div class=row><span class=mu style="width:140px">Layout</span><button id=spedit class=p>🎨 Editar layout</button>
        <label style="cursor:pointer;padding:7px 12px;border:1px solid var(--bd);border-radius:10px;background:var(--gl);display:inline-block">Arquivo<input type=file id=spf accept="image/*,video/*" style="display:none"></label>
        <button id=spg>Da galeria</button>
       </div>
       <div class=row><span class=mu style="width:140px">Duração</span><input type=number id=spd min=0 max=30 step=0.5 value="${c.splashDur||3}" style="width:90px" autocomplete=off> segundos</div>
        <div class=row><span class=mu style="width:140px">Começar em</span><input type=number id=sps min=0 step=0.5 value="${c.splashStart||0}" style="width:90px" autocomplete=off> s <small class=mu>(ponto do vídeo em que a abertura começa)</small></div>
        <div class=row><span class=mu style="width:140px">Volume</span><input type=range id=spv min=0 max=100 value="${Math.round((c.splashVol||0)*100)}"> <small class=mu>0 = mudo</small></div>
        <div class=row><span class=mu style="width:140px">Fade do áudio</span><div id=spFade style="position:relative;flex:1;height:26px;min-width:160px;touch-action:none"><div style="position:absolute;left:0;right:0;top:11px;height:4px;background:var(--bd);border-radius:2px"></div><div id=spFadeFill style="position:absolute;top:11px;height:4px;background:var(--ac);border-radius:2px"></div><i id=spFa style="position:absolute;top:4px;width:18px;height:18px;margin-left:-9px;border-radius:50%;background:var(--ac);cursor:ew-resize"></i><i id=spFb style="position:absolute;top:4px;width:18px;height:18px;margin-left:-9px;border-radius:50%;background:var(--ac);cursor:ew-resize"></i></div></div>
        <div class=row><span style="width:140px"></span><small id=spFadeTxt class=mu></small><small class=mu>(barra = duração da abertura; ponto todo no canto = já no volume máximo)</small></div>
       <details style="margin:8px 0"><summary style="cursor:pointer;padding:6px 0" class=mu>Histórico (${c.splashHistory.length})</summary><div id=spHist class=sphist style="max-height:320px;overflow-y:auto;margin-top:6px;display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px;align-items:start">${histHtml}</div><div class=row style="margin-top:6px"><button id=spHistClear>Limpar histórico</button></div></details>
       <details style="margin:8px 0"><summary style="cursor:pointer;padding:6px 0" class=mu>Presets (${c.splashPresets.length})</summary><div id=spPre style="max-height:320px;overflow-y:auto;margin-top:6px;display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px;align-items:start">${presetsHtml}</div>
        <div class=row style="margin-top:6px"><button id=prSave>💾 Salvar preset atual</button><button id=prClear>Limpar presets</button></div>
       </details>
       <h3>Inicialização e janela</h3>
        <div class=row><span class=mu style="width:140px">Ao iniciar com o Windows</span><select id=smd><option value=nao>Não iniciar com o Windows</option><option value=bandeja>Só na bandeja (segundo plano)</option><option value=janela>Abrir a janela</option></select><input type=checkbox id=au style="display:none"></div>
        <div class=row><span class=mu style="width:140px">Tela de abertura</span><select id=spm><option value=primeira>Só quando o programa inicia</option><option value=sempre>Sempre que a janela for aberta</option></select></div>
        <h3>Picture-in-Picture</h3>
        <div class=row><span class=mu style="width:140px">Opacidade</span><input type=range id=pipo min=20 max=100 value="${Math.round(((c.pip&&c.pip.op)??1)*100)}"><label><input type=checkbox id=pipg ${c.pip&&c.pip.ghost?'checked':''}> clique fantasma</label><small class=mu>(o PiP fica por cima e não dá para clicar nele; desligue pelo ícone da bandeja)</small></div>
        <h3>Wallpaper</h3>
        <div class=row><span class=mu style="width:140px">Arquivo</span><button id=wpPick>📦 Copiar para o programa…</button><button id=wpLink>🔗 Usar do PC (caminho)</button><button id=wpGal>🖼 Da galeria</button><button id=wpOff>Remover</button><small class=mu>${E((c.wall&&c.wall.tipo==='file'&&c.wall.o)||'nenhum')}</small></div>
        <div class=row><span class=mu style="width:140px">Ajuste</span><select id=wpFit><option value=cover>Preencher</option><option value=contain>Conter</option><option value=fill>Esticar</option></select><button id=wpEdit class=p>🎨 Editar layout</button></div>
        <div class=row><span class=mu style="width:140px">Contraste</span><label><input type=checkbox id=wpAuto ${!(c.wall&&c.wall.auto===false)?'checked':''}> automático (ajusta ao wallpaper claro/escuro)</label></div>
        <div class=row><span class=mu style="width:140px">Escurecer</span><input type=range id=wpDim min=0 max=95 value="${(c.wall&&c.wall.dim)??45}"></div>
        <div class=row><span class=mu style="width:140px">Volume</span><input type=range id=wpVol min=0 max=100 value="${Math.round(((c.wall&&c.wall.vol)||0)*100)}"> <small class=mu>0 = mudo · vale para vídeo e Flash</small></div>
        <details style="margin:8px 0"><summary style="cursor:pointer;padding:6px 0" class=mu>Histórico do wallpaper (${(c.wallHistory||[]).length})</summary><div id=wpHist style="max-height:320px;overflow-y:auto;margin-top:6px;display:grid;grid-template-columns:repeat(auto-fill,minmax(112px,1fr));gap:8px;align-items:start">${wallHistHtml}</div><div class=row style="margin-top:6px"><button id=wpHistClear>Limpar histórico</button></div></details>
        <h3>Sistema</h3>
       <div class=row><label><input type=checkbox id=bg ${c.background!==false?'checked':''}> Manter em segundo plano</label> <small class=mu>— necessário para alarmes e lembretes funcionarem com a janela fechada</small></div>
       <div class=row><span class=mu style="width:140px">Lixeira automática</span><input type=number id=td min=0 max=365 value="${c.trashDays||30}" style="width:90px" autocomplete=off> dias (0 = nunca)</div>
       <h3>Mensagens por período <small class=mu>use {nome}</small></h3>
       ${[["madrugada","Madrugada"],["dia","Dia"],["tarde","Tarde"],["noite","Noite"]].map(([k,l])=>`<div class=row><span class=mu style="width:140px">${l}</span><input data-m=${k} value="${E(c.msg[k])}" autocomplete=off></div>`).join('')}
      </div>
      <div class="g" style="padding:20px;width:360px;flex-shrink:0">
       <h3 style="margin-top:0">Ícone do programa</h3>
       ${AREA.icon?(()=>{const tile=z=>`<div style="display:flex;flex-direction:column;align-items:center;justify-content:flex-end;gap:6px;padding:10px 8px 6px;border-radius:12px;background:#0003;min-width:${Math.max(z,30)+10}px">${z>=64?appIconHtml(z,Math.round(z/4.2)):`<img src="api/appicon?v=${ICON_V}" width=${z} height=${z} style="display:block;border-radius:${Math.round(z/4.2)}px;object-fit:cover">`}<small class=mu style="font-size:10px">${z} px</small></div>`,sec=(t,zs)=>`<div class=mu style="font-size:11px;margin:10px 0 6px;text-align:left">${t}</div><div style="display:flex;flex-wrap:wrap;gap:8px;align-items:flex-end">${zs.map(tile).join('')}</div>`;return sec('Bandeja e barra de tarefas <small>(sempre parado)</small>',[16,24,32,48])+sec('Dentro do programa',[64,96])})():'<small class=mu>Nenhum ícone definido ainda.</small>'}
       <h3>Abertura</h3>
       <div id=splPrev class=splPrevBox></div>
       <div class=row style="margin-top:10px"><button id=playSpl style="flex:1">▶ Tocar prévia</button><button id=testSpl style="flex:1">▶ Testar</button></div>
       ${c.splashType==='file'&&splashMediaKind(c.splashImg)==='flash'?`<div class=row style="margin-top:6px;flex-wrap:wrap"><span class=mu style="font-size:12px;flex-basis:100%">Início automático do Flash (para jogos que pedem clique em "play")</span><button id=mcRec style="flex:1">⏺ Gravar início</button><button id=mcTest style="flex:1" ${c.splashMacro&&c.splashMacro.src===c.splashImg?'':'disabled'}>▶ Testar macro</button><button id=mcClr title="Apagar a macro" ${c.splashMacro?'':'disabled'}>✕</button><select id=mcSpd title="Velocidade do Flash enquanto a macro roda (volta ao normal quando ela termina). Experimental: depende do Flash e do PC.">${[1,2,3,5,8,10].map(v=>`<option value=${v} ${(+c.splashMacroSpeed||1)===v?'selected':''}>${v}x</option>`).join('')}</select><small class=mu style="flex-basis:100%">${c.splashMacro&&c.splashMacro.src===c.splashImg?c.splashMacro.ev.length+' ações gravadas ('+(c.splashMacro.dur/1000).toFixed(1)+' s)':'Sem início automático'}</small></div>`:''}
       <p class=mu style="font-size:11px">A prévia fica parada no começo e sem som. "Tocar prévia" roda ${c.splashDur||3}s (sem som) e volta a parar. "Testar" mostra a abertura de verdade, com som.</p>
       <h3>Wallpaper</h3>
       <div id=wpPrev style="position:relative;aspect-ratio:16/9;background:#000;border-radius:10px;overflow:hidden"></div>
       <div class=row style="margin-top:8px"><button id=wpSnd style="flex:1">🔇 Som desligado</button></div>
       <p class=mu style="font-size:11px">Só mostra o arquivo do wallpaper (GIF/vídeo/Flash tocando, imagem parada), sem simular o programa.</p>
      </div>
     </div>`;
    // Posiciona video no primeiro frame
    const pv=$('#splPrevVideo',m);
    if(pv)pv.onloadedmetadata=()=>{try{pv.currentTime=0.05}catch(e){}};
    const refreshPrev=(live)=>{const p=$('#splPrev');if(!p)return;splRefSync();p.style.cssText='position:relative;display:block;padding:0;min-height:0;max-height:none;aspect-ratio:'+SPL_REF.w+'/'+SPL_REF.h+';background:var(--bg);border-radius:10px;overflow:hidden;width:100%';
      // monta o novo por cima (invisível), espera ficar pronto e só então remove o antigo: sem piscar branco/preto
      const old=[...p.children],t=document.createElement('div');t.style.cssText='position:absolute;inset:0;opacity:0';p.append(t);
      if(live===true)scaledSplash(t,c,{live:true,still:false});else scaledSplash(t,c,{});
      const W=[...t.querySelectorAll('img')].map(im=>(im._fresh||Promise.resolve()).then(()=>im.decode?im.decode().catch(()=>{}):0)).concat([...t.querySelectorAll('video')].map(v=>new Promise(r=>{v.readyState>=3?r():v.addEventListener('canplay',r,{once:true});setTimeout(r,2500)}))).concat(t.querySelector('.flashHost')?[new Promise(r=>setTimeout(r,live===true?500:700))]:[]);
      Promise.all(W).then(()=>{old.forEach(e=>e.remove());t.style.cssText='position:absolute;inset:0'})};refreshPrev();
    {const pe=$('#spPre');if(pe)dragSort(pe,order=>{c.splashPresets=order.map(i=>c.splashPresets[i]);save();setRefresh()})}
    {const hw=$('#wpHist');if(hw&&hw.closest('details'))hw.closest('details').addEventListener('toggle',()=>{if(typeof flashThumbs==='function')flashThumbs(hw)})}
    {const hp=$('#spPre');if(hp&&hp.closest('details'))hp.closest('details').addEventListener('toggle',()=>{if(typeof flashThumbs==='function')flashThumbs(hp)})}
    {const hd=$('#spHist');if(hd&&hd.closest('details'))hd.closest('details').addEventListener('toggle',()=>{if(typeof flashThumbs==='function')flashThumbs(hd)})}
    const sndLbl=on=>{const b=$('#wpSnd');if(b)b.textContent=on?'🔊 Som ligado (clique para desligar)':'🔇 Som desligado (clique na prévia para ouvir)'};
    {const r=$('#mcRec'),t=$('#mcTest'),x=$('#mcClr');
     if(r)r.onclick=()=>macroEditor(c,'rec',()=>setRefresh());
     if(t)t.onclick=()=>macroEditor(c,'test');
     if(x)x.onclick=()=>{delete c.splashMacro;save();setRefresh()};
     const sp=$('#mcSpd');if(sp)sp.onchange=()=>{c.splashMacroSpeed=+sp.value;save()}}
    const wpc=wallPreview($('#wpPrev'),c.wall,sndLbl);$('#wpSnd').onclick=()=>wpc.toggle();sndLbl(false);
    $('#aname').oninput=e=>{c.appName=e.target.value;setTitle();save();nav()};
    $('#nm').oninput=e=>{c.nome=e.target.value;save();refreshPrev()};
    $('#te').onchange=e=>{if(e.target.value==='personalizado')return;c.tema=e.target.value;c.temaBase=null;c.cores={};save();theme();setRefresh()};
    $('#sp').onchange=e=>{c.splash=e.target.checked;save()};
    $('#spt').onchange=e=>{c.splashType=e.target.value;save();refreshPrev()};
    $('#spmsg').onchange=e=>{c.splashShowMsg=e.target.checked;save();refreshPrev()};
    $('#spedit').onclick=()=>splashEditor(()=>setRefresh());
    $('#sps').onchange=e=>{c.splashStart=Math.max(0,+e.target.value||0);save();refreshPrev()};$('#spv').oninput=e=>{c.splashVol=e.target.value/100;save()};
    {const W=()=>c.wall=c.wall||{tipo:'none',vol:0,dim:45,fit:'cover'};
     $('#wpPick').onclick=()=>{const i=document.createElement('input');i.type='file';i.accept='image/*,video/*,.swf';i.onchange=async()=>{const f=i.files[0];if(!f)return;const n=await up(f);Object.assign(W(),{tipo:'file',n,local:null,o:f.name});wallAddHist(c);save();applyWall();setRefresh()};i.click()};
     $('#wpLink').onclick=async()=>{const p=await askFile('file','Escolher wallpaper');if(!p)return;Object.assign(W(),{tipo:'file',n:null,local:p,o:p.split(/[\\/]/).pop()});wallAddHist(c);save();applyWall();setRefresh()};
     $('#wpOff').onclick=()=>{W().tipo='none';c.wallCurHist=null;save();applyWall();setRefresh()};
     $('#wpFit').value=(c.wall&&c.wall.fit)||'cover';$('#wpFit').onchange=e=>{W().fit=e.target.value;save();applyWall()};
     $('#wpDim').oninput=e=>{W().dim=+e.target.value;save();const d=$('#wall')&&$('#wall').lastChild;if(d)d.style.opacity=W().dim/100};
     $('#wpVol').oninput=e=>{W().vol=e.target.value/100;save();wallAudioSync(true)}}
    $$('[data-wh-set]').forEach(b=>b.onclick=()=>{const h=(c.wallHistory||[])[+b.dataset.whSet];if(!h)return;splSync();c.wall=cloneJ(h.wall)||{tipo:'none',vol:0,dim:45,fit:'cover'};c.wallCurHist=h.id;save();applyWall();setRefresh()});
    $$('[data-wh-del]').forEach(b=>b.onclick=async()=>{if(await askConfirm('Remover do histórico do wallpaper?')){const rm=c.wallHistory.splice(+b.dataset.whDel,1)[0];if(rm&&rm.id===c.wallCurHist)c.wallCurHist=null;save();setRefresh()}});
    {const wc=$('#wpHistClear');if(wc)wc.onclick=async()=>{if(await askConfirm('Limpar histórico do wallpaper?')){c.wallHistory=[];c.wallCurHist=null;save();setRefresh()}}}
    $('#smd').value=c.startMode||'bandeja';
    $('#smd').onchange=e=>{const v=e.target.value;if(v!=='nao'){c.startMode=v;save()}$('#au').checked=v!=='nao';fetch('api/auto?t='+TK,{method:'POST',body:JSON.stringify({on:v!=='nao'})}).then(()=>fetch('api/auto')).then(r=>r.json()).then(r=>{const l=$('#au').closest('.row'),t=l&&l.querySelector('small.cmd');if(t)t.textContent=r.on?'Registrado no Windows: '+r.cmd:'Não inicia com o Windows'}).catch(()=>{})};
    $('#spm').value=c.splashMode||'primeira';$('#spm').onchange=e=>{c.splashMode=e.target.value;save()};
    $('#pipo').oninput=e=>{c.pip=c.pip||{};c.pip.op=e.target.value/100;save()};$('#pipg').onchange=e=>{c.pip=c.pip||{};c.pip.ghost=e.target.checked;save()};
    $('#wpGal').onclick=()=>escolherDaGaleria(f=>{c.wall=c.wall||{vol:0,dim:45,fit:'cover'};Object.assign(c.wall,{tipo:'file',n:f.n,local:f.local||null,o:f.o});wallAddHist(c);save();applyWall();setRefresh()},['img','video','flash'],{titulo:'Escolher wallpaper'});
    $('#wpEdit').onclick=()=>{if(!(c.wall&&c.wall.tipo==='file'&&(c.wall.n||c.wall.local)))return toast('Escolha um wallpaper primeiro');wallEditor(()=>setRefresh())};
    $('#wpAuto').onchange=e=>{c.wall=c.wall||{tipo:'none',vol:0,dim:45,fit:'cover'};c.wall.auto=e.target.checked;save();applyWall()};
    {const row=$('#te').closest('.row'),pres=()=>c.temasSalvos=c.temasSalvos||[];
     const draw=()=>{row.parentElement.querySelectorAll('.tpres').forEach(x=>x.remove());row.insertAdjacentHTML('afterend','<div class="row tpres"><span class=mu style="width:140px">Meus temas</span>'+pres().map((t,i)=>`<span class=chip data-tp=${i}>${E(t.n)} <b data-td=${i}>✕</b></span>`).join('')+'<button id=tps>💾 Salvar o tema atual</button></div>');
        $$('[data-tp]').forEach(ch=>ch.onclick=e=>{const i=+ch.dataset.tp;if(e.target.dataset.td!=null){pres().splice(i,1);save();draw();return}const t=pres()[i];c.tema='personalizado';c.temaBase=t.base;c.cores={...t.cores};save();theme();applyWall();setRefresh()});
        $('#tps').onclick=async()=>{const n=await ask('Nome do tema','');if(n){pres().push({n,base:c.tema==='personalizado'?(c.temaBase||'escuro'):c.tema,cores:{...(c.cores||{})}});save();draw()}}};draw()}
    // aviso ao desligar o segundo plano
    $('#bg').addEventListener('change',async e=>{if(!e.target.checked){const ok=await askConfirm('Atenção: sem ficar na bandeja, ao fechar a janela o programa encerra. Alarmes, lembretes e sons agendados NÃO tocam, e o início automático perde o sentido. Desativar mesmo assim?');if(!ok){e.target.checked=true;c.background=true;save()}}});
    // mostra o que ficou registrado no início com o Windows
    fetch('api/auto').then(r=>r.json()).then(r=>{$('#au').checked=!!r.on;if(!r.on)$('#smd').value='nao';const l=$('#au').closest('.row');if(l&&!l.querySelector('small.cmd'))l.insertAdjacentHTML('beforeend','<small class="mu cmd" style="flex-basis:100%">'+(r.on?'Registrado no Windows: '+E(r.cmd):'Não inicia com o Windows')+'</small>')}).catch(()=>{});
    // categorias dos ajustes abrem e fecham
    {const col=m.querySelector('.two>.g.grow');if(col){[...col.querySelectorAll(':scope>h3')].forEach(h=>{const key=h.textContent.trim(),det=document.createElement('details');det.open=(c.setOpen||{})[key]!==false;det.dataset.grp=1;const sum=document.createElement('summary');sum.innerHTML=h.innerHTML;sum.style.cssText='cursor:pointer;font-size:1.17em;font-weight:600;margin:14px 0 8px';h.replaceWith(det);det.append(sum);let n=det.nextSibling;while(n&&n.tagName!=='H3'&&!(n.tagName==='DETAILS'&&n.dataset.grp)){const nx=n.nextSibling;det.append(n);n=nx}det.addEventListener('toggle',()=>{c.setOpen=c.setOpen||{};c.setOpen[key]=det.open;save()})})}}
    $('#spf').onchange=async e=>{
        const f=e.target.files[0];if(!f)return;
        try{
            const n=await up(f,true);
            c.splashImg=n;c.splashType='file';
            splAddHist(c);
            save();setRefresh();
        }catch(err){alert('Erro: '+err.message)}
    };
    $('#spg').onclick=async()=>{
        const f=await pegarDaGaleria('all',{titulo:'Escolher arquivo para a abertura'});
        if(!f)return;
        c.splashImg=f.n?'midia/'+f.n:f.local;
        c.splashType='file';
        splAddHist(c);
        save();setRefresh();
    };
    {const tr=$('#spFade'),da=$('#spFa'),db=$('#spFb'),fl=$('#spFadeFill'),tx=$('#spFadeTxt'),dur=()=>Math.max(.5,+c.splashDur||3);
     const draw=()=>{const T=dur(),fi=Math.min(c.splashFadeIn||0,T),fo=Math.min(c.splashFadeOut||0,T);da.style.left=(fi/T*100)+'%';db.style.left=(100-fo/T*100)+'%';fl.style.left=(fi/T*100)+'%';fl.style.right=(fo/T*100)+'%';tx.textContent='sobe em '+fi.toFixed(1)+'s · desce nos últimos '+fo.toFixed(1)+'s '};
     const bind=(el,isIn)=>{el.onpointerdown=ev=>{ev.preventDefault();el.setPointerCapture(ev.pointerId);el.onpointermove=e=>{const r=tr.getBoundingClientRect(),p=Math.max(0,Math.min(1,(e.clientX-r.left)/r.width)),T=dur();if(isIn)c.splashFadeIn=Math.round(Math.min(p,1-(c.splashFadeOut||0)/T)*T*10)/10;else c.splashFadeOut=Math.round(Math.min(1-p,1-(c.splashFadeIn||0)/T)*T*10)/10;draw()};el.onpointerup=()=>{el.onpointermove=null;el.onpointerup=null;save()}}};
     bind(da,true);bind(db,false);draw()}
    $('#spd').onchange=e=>{c.splashDur=+e.target.value||3;save();refreshPrev()};
    $('#bg').onchange=e=>{c.background=e.target.checked;save()};
    $('#td').onchange=e=>{c.trashDays=+e.target.value||0;save()};
    ['ac','bg','tx','mu'].forEach(k=>$('#c_'+k).oninput=e=>{if(c.tema!=='personalizado'){c.temaBase=c.tema;c.tema='personalizado';const sel=$('#te');if(sel){sel.insertAdjacentHTML('beforeend','<option>personalizado</option>');sel.value='personalizado'}}c.cores[k]=e.target.value;save();theme()});
    $('#rc').onclick=()=>{c.cores={};if(c.tema==='personalizado')c.tema=c.temaBase||'escuro';save();theme();setRefresh()};
    $$('[data-m]').forEach(i=>i.oninput=()=>{c.msg[i.dataset.m]=i.value;save();refreshPrev()});
    $$('[data-sph-set]').forEach(b=>b.onclick=()=>{
        const s=c.splashHistory[+b.dataset.sphSet];
        if(s){splSync();if(s.cfg)splApply(c,s.cfg);else{c.splashImg=s.name;c.splashType='file'}if(!s.id)s.id=uid();c.splashCurHist=s.id;save();setRefresh()}
    });
    $$('[data-sph-del]').forEach(b=>b.onclick=async()=>{
        if(await askConfirm('Remover do histórico?')){const rm=c.splashHistory.splice(+b.dataset.sphDel,1)[0];if(rm&&rm.id===c.splashCurHist)c.splashCurHist=null;save();setRefresh()}
    });
    $('#spHistClear').onclick=async()=>{if(await askConfirm('Limpar histórico?')){c.splashHistory=[];c.splashCurHist=null;save();setRefresh()}};
    $('#prSave').onclick=async()=>{
        const name=await ask('Nome do preset','Preset '+(c.splashPresets.length+1));
        if(!name)return;
        splSync();
        c.splashPresets.push({
            id:uid(),name,ts:Date.now(),
            img:c.splashImg,type:c.splashType,dur:c.splashDur,
            showMsg:c.splashShowMsg,customText:c.splashCustomText,size:c.splashSize,
            cfg:splSnap(c)   // cópia de TUDO (layout, textos extras, fades, volume, início…)
        });
        save();setRefresh();
    };
    $$('[data-pr-set]').forEach(b=>b.onclick=()=>{
        const p=c.splashPresets[+b.dataset.prSet];
        if(p&&p.cfg){splSync();splApply(c,p.cfg);c.splashCurHist=null;save();setRefresh();return}
        if(p){
            Object.assign(c,{
                splashImg:p.img||'',splashType:p.type||'text',splashDur:p.dur||3,
                splashShowMsg:p.showMsg!==false,splashCustomText:p.customText||'',splashSize:p.size||'medium'
            });
            save();setRefresh();
        }
    });
    $$('[data-pr-del]').forEach(b=>b.onclick=async()=>{
        if(await askConfirm('Remover preset?')){c.splashPresets.splice(+b.dataset.prDel,1);save();setRefresh()}
    });
    $('#prClear').onclick=async()=>{if(await askConfirm('Limpar presets?')){c.splashPresets=[];save();setRefresh()}};
    let plTm=null;$('#playSpl').onclick=()=>{clearTimeout(plTm);refreshPrev(true);plTm=setTimeout(()=>refreshPrev(),(c.splashDur||3)*1000)};
    $('#testSpl').onclick=()=>{playSplash(Object.assign({splashType:'text',splashDur:3,splashShowMsg:true,msg:{}},c,{msg:Object.assign({},MSG,c.msg||{})}))};
    $$('[data-ht]').forEach(x=>x.onchange=()=>{const s=new Set(c.hideTabs||[]);x.checked?s.delete(x.dataset.ht):s.add(x.dataset.ht);c.hideTabs=[...s];save();nav()});
    $('#icbtn').onclick=()=>iconEditor();
    {const rw=$('#icbtn').closest('.row');if(rw&&AREA.area===1){   // histórico de ícones (pasta historico do programa)
        const box=document.createElement('div');box.id='icHist';box.style.cssText='margin:0 0 10px 148px';rw.after(box);
        (async()=>{let L=[];try{L=await(await fetch('api/icones?t='+TK)).json()}catch(e){}
            if(!L.length){box.remove();return}
            box.innerHTML=`<div class=mu style="font-size:11px;margin-bottom:4px">Histórico de ícones — clique para voltar a um</div><div style="display:flex;flex-wrap:wrap;gap:6px">${L.slice(0,24).map(n=>`<img src="api/icones/${E(n)}" data-ic="${E(n)}" width=40 height=40 draggable=false style="border-radius:9px;object-fit:cover;cursor:pointer;background:#0003" title="${E(n.slice(6,21))}">`).join('')}</div>`;
            $$('[data-ic]',box).forEach(i=>i.onclick=async()=>{await fetch('api/icon_restore?t='+TK,{method:'POST',body:JSON.stringify({name:i.dataset.ic})});c.iconMedia=null;save();ICON_V=Date.now();nav();setRefresh()});
        })()}}
    $('#icgal').onclick=()=>escolherDaGaleria(f=>{const src=f.local?'api/local?path='+encodeURIComponent(f.local):'midia/'+f.n;iconEditor({src,k:KIND(f.o||f.n||f.local||''),n:f.n||null,local:f.local||null,o:f.o})},['img','video'],{titulo:'Escolher ícone da galeria'});
    if(AREA.area!==1)$('#icsc').style.display='none';$('#icf').onchange=async e=>{const f=e.target.files[0];if(f){await fetch('api/icon?t='+TK,{method:'POST',body:f});c.iconMedia=null;save();alert('Ícone aplicado!')}};
    $('#icsc').onclick=async()=>{const r=await(await fetch('api/shortcut?t='+TK,{method:'POST',body:JSON.stringify({name:(D.cfg.appName||'Meu Caderno').replace(/[\\/:*?"<>|']/g,'')})})).json();alert(r.ok?'Atalho criado na Área de Trabalho.':'Não consegui criar o atalho.')};
    {const pw=$('#pwset');if(pw){pw.onclick=async()=>{const n=await ask('Nova senha da área 2');if(n){const r=await(await fetch('api/area_pass?t='+TK,{method:'POST',body:JSON.stringify({new:n})})).json();AREA.pass=!!r.ok;setRefresh()}};const rm=$('#pwrm');if(rm)rm.onclick=async()=>{if(confirm('Remover a senha? Os arquivos da área 2 deixam de ser criptografados.')){await fetch('api/area_pass?t='+TK,{method:'POST',body:JSON.stringify({new:''})});AREA.pass=false;setRefresh()}}}}
}

/* ---------- MIGRAÇÃO ---------- */
function migra(d){
    const c=d.config||{};d.cfg=d.cfg||{};
    if(c.nome&&!d.cfg.nome)d.cfg.nome=c.nome;
    if(c.tema&&!d.cfg.tema)d.cfg.tema=String(c.tema).toLowerCase();
    if(c.msg&&!d.cfg.msg)d.cfg.msg=c.msg;
    d.items=(d.items||[]).map(i=>{
        const old={...i};
        if(i.tipo){old.t=i.tipo==="alarme"?"lembrete":i.tipo;old.title=i.titulo||"";old.text=i.texto||"";delete old.titulo;delete old.texto;delete old.tipo}
        if(!old.t)old.t="nota";
        if(old.imgs&&old.imgs.length){old.files=[...(old.files||[]),...old.imgs.map(n=>({n,o:n,k:'img'}))];delete old.imgs}
        old.files=old.files||[];old.tags=old.tags||[];old.links=old.links||[];
        if(old.t==="lista"&&!old.list)old.list=[];
        if(old.t==="lembrete"){if(old.due)old.due=String(old.due).replace(" ","T");old.alarm=!!old.alarm;old.done=!!old.done}
        return old;
    });
    if(d.dividas){d.div=(d.div||[]).concat(d.dividas.map(p=>({id:p.id,n:p.nome,l:(p.lancs||[]).map(l=>({d:l.desc,v:l.valor,p:l.pago,dt:l.data}))})));delete d.dividas}
    if(d.alturas&&!d.alts){d.alts=[{id:uid(),n:"Alturas",list:d.alturas.map(a=>({id:a.id,n:a.nome,cm:a.cm,gender:'m'}))}];delete d.alturas}
    if(d.alt&&!d.alts){d.alts=[{id:uid(),n:"Alturas",list:d.alt}];delete d.alt}
    if(d.mapa&&!d.maps){d.maps=[{id:uid(),n:"Mapa 1",nodes:(d.mapa.nodes||[]).map(n=>({id:n.id,x:n.x,y:n.y,t:n.texto,c:n.cor,item:n.item})),edges:d.mapa.links||[],strokes:[],v:{x:0,y:0,k:1}}];delete d.mapa}
    if(d.cfg.splashType&&d.cfg.splashType!=='text')d.cfg.splashType='file';
    delete d.config;delete d.tutorial_visto;return d;
}

window.__rdy&&window.__rdy();
window.__start=init;
