/* ---------- EDITORES ---------- */
function baseFields(i){return `<input id=ti placeholder="Título" value="${E(i.title||'')}" autocomplete=off><div class=chips id=ct></div>`}
function mountTags(m,i,tg){
    const ct=$('#ct',m);
    const render=()=>{
        ct.innerHTML=D.tags.map(x=>`<span class="chip ${tg.has(x)?'on':''}" data-x="${E(x)}">#${E(x)}</span>`).join('')+`<span class=chip id=nt>+ tag</span>`;
        $$('#ct [data-x]',m).forEach(c=>c.onclick=()=>{tg.has(c.dataset.x)?tg.delete(c.dataset.x):tg.add(c.dataset.x);render()});
        $('#nt',m).onclick=async()=>{const n=await ask("Nova tag");if(n){if(!D.tags.includes(n)){D.tags.push(n);save();tagBarRefresh()}tg.add(n);render()}};
    };
    render();
}
function finalizeEdit(m,i,tg,extras){
    Object.assign(i,{title:$('#ti',m).value.trim(),tags:[...tg],...extras});
    if(!D.items.find(x=>x.id===i.id))D.items.unshift(i);
    save();m.close();go(tab);
}
function delBtn(){return `<button id=dl>Excluir</button>`}
function wireDel(m,i){
    $('#dl',m).onclick=async()=>{
        if(await askConfirm("Mover para a lixeira?")){
            D.trash.unshift({...i,del:Date.now()});
            D.items=D.items.filter(x=>x!==i);
            save();m.close();go(tab);
        }
    };
}

async function editNota(id){
    const i=id?byId(id):{id:uid(),t:"nota",title:"",text:"",tags:[...F.inc],files:[],links:[],ts:Date.now()};
    const tg=new Set(i.tags||[]),ln=new Set(i.links||[]),fl=[...(i.files||[])];
    const m=modal(`<h3>${id?'Editar nota':'Nova nota'}</h3>${baseFields(i,tg)}<textarea id=tx placeholder="Texto…">${E(i.text||'')}</textarea>
     <div class=row><button id=ai>+ Anexo</button><input type=file id=fi multiple style="display:none"></div>
     <div class=th id=th></div><div class=chips id=fl></div>
     <b class=mu>Conexões</b><div class=chips id=cl></div>
     <select id=cs><option value="">+ conectar…</option>${D.items.filter(x=>x.id!=i.id).map(x=>`<option value="${x.id}">[${x.t}] ${E(x.title||'(sem título)')}</option>`)}</select>
     <div class=row style="justify-content:flex-end"><button class=p id=sv>Salvar</button>${id?delBtn():''}</div>`);
    mountTags(m,i,tg);
    const th=()=>{
        $('#th',m).innerHTML=fl.filter(f=>f.k==='img').map(f=>`<img src="${srcOf(f)}" data-n="${f.o}" draggable="false">`).join('');
        $$('#th img',m).forEach(g=>g.onclick=()=>{const idx=fl.findIndex(f=>f.o===g.dataset.n);if(idx>=0)fl.splice(idx,1);th();fls()});
    };
    const fls=()=>{
        $('#fl',m).innerHTML=fl.map((f,k)=>`<span class="chip on" data-k=${k}>${ico(f.k)} ${E(f.o)} ✕</span>`).join('');
        $$('#fl .chip',m).forEach(c=>c.onclick=()=>{fl.splice(+c.dataset.k,1);th();fls()});
    };
    th();fls();
    $('#ai',m).onclick=()=>$('#fi',m).click();
    $('#fi',m).onchange=async e=>{
        for(const f of e.target.files){const n=await up(f),k=KIND(f.name);fl.push({n,o:f.name,k})}
        th();fls();e.target.value='';
    };
    const cl=()=>{
        $('#cl',m).innerHTML=[...ln].map(l=>byId(l)?`<span class="chip on" data-l="${l}">${E(byId(l).title||byId(l).t)} ✕</span>`:'').join('')||'<span class=mu>nenhuma</span>';
        $$('#cl [data-l]',m).forEach(c=>c.onclick=()=>{ln.delete(c.dataset.l);cl()});
    };
    cl();
    $('#cs',m).onchange=e=>{if(e.target.value){ln.add(e.target.value);e.target.value='';cl()}};
    $('#sv',m).onclick=()=>{
        i.links=[...ln];
        D.items.forEach(o=>{if(o.id!=i.id){o.links=(o.links||[]).filter(l=>l!=i.id);if(ln.has(o.id))o.links.push(i.id)}});
        finalizeEdit(m,i,tg,{t:"nota",text:$('#tx',m).value,files:fl});
    };
    if(id)wireDel(m,i);
}

async function editFoto(id){
    const i=id?byId(id):{id:uid(),t:"foto",title:"",text:"",tags:[...F.inc],files:[],links:[],ts:Date.now()};
    const tg=new Set(i.tags||[]),fl=[...(i.files||[])];
    const m=modal(`<h3>${id?'Editar mídia':'Nova mídia'}</h3>${baseFields(i,tg)}<textarea id=tx placeholder="Descrição">${E(i.text||'')}</textarea>
     ${id?'':'<div class=row><button id=ap>+ Upload (portátil)</button><button id=ar>🔗 Referenciar caminho</button></div><p class=mu style=\"font-size:12px\"><b>Upload</b> copia para o programa. <b>Referência</b> só aponta.</p>'}
     <div class=th id=th></div><div class=chips id=fl></div>
     <div class=row style="justify-content:flex-end"><button class=p id=sv>Salvar</button>${id?delBtn():''}</div>`);
    mountTags(m,i,tg);
    const th=()=>{
        $('#th',m).innerHTML=fl.filter(f=>f.k==='img'||f.k==='kra').map(f=>`<img src="${srcOf(f,f.k==='kra')}" data-n="${f.o}" draggable="false" onerror="this.remove()">`).join('');
        $$('#th img',m).forEach(g=>g.onclick=()=>{const idx=fl.findIndex(f=>f.o===g.dataset.n);if(idx>=0)fl.splice(idx,1);th();fls()});
    };
    const fls=()=>{
        $('#fl',m).innerHTML=fl.map((f,k)=>`<span class="chip on" data-k=${k}>${ico(f.k)} ${E(f.o)}${f.local?' 🔗':''} ✕</span>`).join('');
        $$('#fl .chip',m).forEach(c=>c.onclick=()=>{fl.splice(+c.dataset.k,1);th();fls()});
    };
    th();fls();
    const inp=document.createElement('input');inp.type='file';inp.multiple=true;inp.style.display='none';document.body.appendChild(inp);
    const apB=$('#ap',m);if(apB)apB.onclick=()=>inp.click();
    inp.onchange=async e=>{
        for(const f of e.target.files){const n=await up(f),k=KIND(f.name);fl.push({n,o:f.name,k})}
        th();fls();inp.value='';
    };
    const arB=$('#ar',m);if(arB)arB.onclick=async()=>{
        const p=await askFile('file','Escolher arquivo');if(!p)return;
        const name=p.split(/[\\/]/).pop();
        fl.push({n:null,o:name,k:KIND(name),local:p});
        th();fls();
    };
    $('#sv',m).onclick=()=>finalizeEdit(m,i,tg,{t:"foto",text:$('#tx',m).value,files:fl});
    if(id)wireDel(m,i);
}

async function editAtalho(id){
    const i=id?byId(id):{id:uid(),t:"atalho",title:"",text:"",tags:[...F.inc],files:[],path:"",img:"",links:[],ts:Date.now()};
    const tg=new Set(i.tags||[]);let tmpImg=i.img||'';
    const m=modal(`<h3>${id?'Editar atalho':'Novo atalho'}</h3>${baseFields(i,tg)}
     <div class=row><input id=pa placeholder="Caminho" value="${E(i.path||'')}" style="flex:1" autocomplete=off><button id=pk>📁</button></div>
     <div class=row><button id=pkf>Arquivo</button><button id=pkd>Pasta</button><span class=mu style="font-size:12px">Ícone: ${pathIcon(i.path)}</span></div>
     <div class=row><label>Ícone:</label><button id=ii>Escolher imagem</button><button id=ig>Da galeria</button><span id=in class=mu>${tmpImg?'✓':'nenhum'}</span><button id=ic>Limpar</button></div>
     <div id=icoPreview style="margin:8px 0">${tmpImg?`<img src="${tmpImg}" style="width:64px;height:64px;object-fit:contain;border-radius:8px;background:var(--gl);padding:4px">`:''}</div>
     <div class=row style="justify-content:flex-end"><button class=p id=sv>Salvar</button>${id?delBtn():''}</div>`);
    mountTags(m,i,tg);
    $('#pk',m).onclick=()=>$('#pkf',m).click();
    $('#pkf',m).onclick=async()=>{const p=await askFile('file','Escolher arquivo');if(p)$('#pa',m).value=p};
    $('#pkd',m).onclick=async()=>{const p=await askFile('folder','Escolher pasta');if(p)$('#pa',m).value=p};
    $('#ii',m).onclick=async()=>{
        const p=await askFile('file','Escolher ícone (imagem)');if(!p)return;
        const ext=p.split('.').pop().toLowerCase();
        if(!['png','jpg','jpeg','gif','webp','bmp','svg','ico'].includes(ext)){
            alert('Escolha um arquivo de imagem.');return;
        }
        try{
            const resp=await fetch('api/local?path='+encodeURIComponent(p));
            if(!resp.ok)throw new Error('Arquivo não encontrado');
            const blob=await resp.blob();
            const fileName=p.split(/[\\/]/).pop();
            const file=new File([blob],fileName,{type:blob.type});
            const n=await up(file);
            tmpImg='midia/'+n;
            $('#in',m).textContent='✓ '+fileName;
            $('#icoPreview',m).innerHTML=`<img src="${tmpImg}" style="width:64px;height:64px;object-fit:contain;border-radius:8px;background:var(--gl);padding:4px">`;
        }catch(e){alert('Erro: '+e.message)}
    };
    $('#ig',m).onclick=async()=>{
        const f=await pegarDaGaleria('img');
        if(!f)return;
        tmpImg=f.local?srcOf(f):'midia/'+f.n;
        $('#in',m).textContent='✓ '+f.o;
        $('#icoPreview',m).innerHTML=`<img src="${tmpImg}" style="width:64px;height:64px;object-fit:contain;border-radius:8px;background:var(--gl);padding:4px">`;
    };
    $('#ic',m).onclick=()=>{tmpImg='';$('#in',m).textContent='nenhum';$('#icoPreview',m).innerHTML=''};
    $('#sv',m).onclick=()=>{i.img=tmpImg;finalizeEdit(m,i,tg,{t:"atalho",path:$('#pa',m).value.trim()})};
    if(id)wireDel(m,i);
}

async function editLista(id){
    const i=id?byId(id):{id:uid(),t:"lista",title:"",list:[],tags:[...F.inc],files:[],links:[],ts:Date.now()};
    const tg=new Set(i.tags||[]),list=[...(i.list||[])];
    const m=modal(`<h3>${id?'Editar lista':'Nova lista'}</h3>${baseFields(i,tg)}<div id=li class=chips></div>
     <div class=row><input id=li2 placeholder="Novo item…" style="flex:1" autocomplete=off><button id=add>+ Texto</button><button id=addImg>+ Imagem</button><input type=file id=fiImg accept="image/*" style="display:none"></div>
     <div class=row style="justify-content:flex-end"><button class=p id=sv>Salvar</button>${id?delBtn():''}</div>`);
    mountTags(m,i,tg);
    const render=()=>{
        $('#li',m).innerHTML=list.map((x,k)=>`<span class="chip ${x.done?'on':''}" data-k=${k}>${x.img?`<img src="${x.img}" style="height:16px;border-radius:3px;vertical-align:middle;margin-right:4px" draggable="false">`:''}${E(x.t)} <span class=x>✕</span></span>`).join('');
        $$('#li .chip',m).forEach(c=>c.onclick=ev=>{const k=+c.dataset.k;if(ev.target.classList.contains('x'))list.splice(k,1);else list[k].done=!list[k].done;render()});
    };
    render();
    $('#add',m).onclick=()=>{const v=$('#li2',m).value.trim();if(v){list.push({t:v,done:false});$('#li2',m).value='';render()}};
    $('#li2',m).onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();$('#add',m).click()}};
    $('#addImg',m).onclick=()=>$('#fiImg',m).click();
    $('#fiImg',m).onchange=async e=>{
        const f=e.target.files[0];if(!f)return;
        const n=await up(f);
        list.push({t:f.name,done:false,img:'midia/'+n});
        render();e.target.value='';
    };
    $('#sv',m).onclick=()=>finalizeEdit(m,i,tg,{t:"lista",list});
    if(id)wireDel(m,i);
}

async function editLemb(id){
    const i=id?byId(id):{id:uid(),t:"lembrete",title:"",text:"",tags:[...F.inc],files:[],links:[],due:"",alarm:true,done:false,fired:false,ts:Date.now()};
    const tg=new Set(i.tags||[]);
    const m=modal(`<h3>${id?'Editar lembrete':'Novo lembrete'}</h3>${baseFields(i,tg)}<textarea id=tx placeholder="Detalhes">${E(i.text||'')}</textarea>
     <div class=row><input type=datetime-local id=du value="${i.due||''}" style="flex:1"><label><input type=checkbox id=al ${i.alarm?'checked':''}> tocar alarme</label></div>
     <div class=row style="justify-content:flex-end"><button class=p id=sv>Salvar</button>${id?delBtn():''}</div>`);
    mountTags(m,i,tg);
    $('#sv',m).onclick=()=>finalizeEdit(m,i,tg,{t:"lembrete",text:$('#tx',m).value,due:$('#du',m).value,alarm:$('#al',m).checked,fired:false});
    if(id)wireDel(m,i);
}

/* ---------- MEDIA VIEWER ---------- */
function fmtTime(s){s=Math.max(0,s|0);return String(s/60|0).padStart(2,'0')+':'+String(s%60).padStart(2,'0')}

function openMedia(startItemId,onlyIds){
    // onlyIds = lista (na ordem da tela) dos itens visíveis na galeria → anterior/próximo respeita filtros, tags, favoritos e pasta
    const all=[];
    (Array.isArray(onlyIds)&&onlyIds.length?onlyIds.map(id=>byId(id)).filter(Boolean):D.items.filter(i=>i.t==='foto')).forEach(i=>{
        (i.files||[]).forEach(f=>{if(['img','kra','video','audio','pdf','flash'].includes(f.k))all.push({f,title:i.title||f.o,itemId:i.id})});
    });
    let idx=0;
    if(startItemId){const found=all.findIndex(m=>m.itemId===startItemId);if(found>=0)idx=found;else{const it=byId(startItemId),f=((it&&it.files)||[])[0];if(f)openP(f.local?{path:f.local}:{midia:f.n});return}}
    if(!all.length)return;
    const o=document.createElement('div');o.className='md';o.style.background='rgba(0,0,0,.92)';
    o.innerHTML=`<div id=mediaHead style="position:absolute;top:14px;left:0;right:0;text-align:center;color:#fff;font-size:14px;pointer-events:none;z-index:10;padding:0 16px"></div>
     <div id=mediaBody></div>
     <div id=mediaCtl>
      <button data-act=prev title="Anterior (←)">◀</button>
      <button data-act=zout title="Diminuir zoom">−</button>
      <button data-act=zreset title="Zoom 100%">100%</button>
      <button data-act=zin title="Aumentar zoom">+</button>
      <button data-act=rot title="Girar 90°">↻</button>
      <button data-act=speed id=speedBtn title="Clique esquerdo: + · clique direito: −" style="display:none"><span id=speedTxt>1x</span></button>
      <button data-act=pip title="Picture-in-Picture (P)">🪟 PiP</button>
      <button data-act=fs title="Tela cheia de verdade, cobrindo o monitor inteiro (F ou F11 · duplo clique · Esc sai)">⛶ Tela cheia</button>
      <button data-act=edit title="Editar">Editar</button>
      <button data-act=close title="Fechar (Esc)">Fechar</button>
      <button data-act=next title="Próximo (→)">▶</button>
     </div>
     <style>
      .md.mfs{background:#000!important}
      .md.mfs #mediaBody{position:fixed!important;inset:0!important;width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;margin:0!important;padding:0!important;display:flex!important;align-items:center;justify-content:center;overflow:hidden}
      .md.mfs #mediaBody>img,.md.mfs #mediaBody>video{width:100vw!important;height:100vh!important;max-width:none!important;max-height:none!important;object-fit:contain!important;border-radius:0!important}
      .md.mfs #mediaBody>ruffle-player,.md.mfs #mediaBody>ruffle-object{width:100vw!important;height:100vh!important}
      .md.mfs #mediaBody>iframe{width:100vw!important;height:100vh!important;border-radius:0!important}
      .md.mfs #mediaHead,.md.mfs #mediaCtl,.md.mfs #mediaBar,.md.mfs #flashTools,.md.mfs #flashHint,.md.mfs #contPrompt{transition:opacity .25s}
      .md.mfs.idle #mediaHead,.md.mfs.idle #mediaCtl,.md.mfs.idle #mediaBar,.md.mfs.idle #flashTools,.md.mfs.idle #flashHint{opacity:0!important;pointer-events:none!important}
      .md.mfs.idle,.md.mfs.idle *{cursor:none!important}
      #mediaBar .msl{position:relative;height:16px;cursor:pointer;touch-action:none}#mediaBar .msl:before{content:'';position:absolute;left:0;right:0;top:6px;height:4px;border-radius:2px;background:rgba(255,255,255,.3)}#mediaBar .mf{position:absolute;left:0;top:6px;height:4px;border-radius:2px;background:#7c9cff;width:0}#mediaBar .mh{position:absolute;top:2px;left:0;width:12px;height:12px;margin-left:-6px;border-radius:50%;background:#fff;box-shadow:0 0 3px #000a}</style>
     <div id=mediaBar style="position:fixed;left:50%;transform:translateX(-50%);width:min(760px,92vw);box-sizing:border-box;display:none;align-items:center;gap:10px;padding:8px 12px;border-radius:12px;background:rgba(20,20,20,.8);backdrop-filter:blur(8px);color:#fff;font-size:12px;z-index:11">
      <button data-c=pp title="Tocar / pausar (espaço)">⏸</button><span data-c=tc style="min-width:38px;text-align:right">00:00</span>
      <div data-c=sk class=msl style="flex:1;min-width:40px" title="Clique ou arraste para mudar o tempo"><i class=mf></i><b class=mh></b></div><span data-c=td style="min-width:38px">00:00</span>
      <button data-c=mu title="Mudo (M)">🔊</button><div data-c=vl class=msl style="width:84px" title="Volume"><i class=mf></i><b class=mh></b></div>
     </div>`;
    document.body.append(o);
    const head=o.querySelector('#mediaHead'),body=o.querySelector('#mediaBody'),mbar=o.querySelector('#mediaBar');
    ['pointerdown','pointerup','mousedown','mouseup','click','dblclick','wheel','contextmenu'].forEach(ev=>mbar.addEventListener(ev,e=>e.stopPropagation()));
    const placeBar=()=>{const c=o.querySelector('#mediaCtl');mbar.style.bottom=(c?Math.max(8,innerHeight-c.getBoundingClientRect().top+8):70)+'px'};
    addEventListener('resize',placeBar);
    // ----- tela cheia de verdade: a janela do programa vira tela cheia (cobre o monitor e a barra de tarefas) -----
    let fsOn=false,idleT=0,lmx=-1,lmy=-1,ptrDn=false;
    // some depois de ~2s parado (mesmo com o mouse em cima dos botões); mexer o mouse, rodar a roda ou apertar uma tecla traz de volta
    const bump=()=>{o.classList.remove('idle');clearTimeout(idleT);if(fsOn)idleT=setTimeout(()=>{if(fsOn&&!ptrDn)o.classList.add('idle')},2000)};
    const onAct=e=>{if(!fsOn)return;if(e.type==='pointerdown')ptrDn=true;else if(e.type==='pointerup'||e.type==='pointercancel')ptrDn=false;
        if(e.type==='mousemove'||e.type==='pointermove'){if(e.clientX===lmx&&e.clientY===lmy)return;lmx=e.clientX;lmy=e.clientY}bump()};
    const ACT=['mousemove','pointermove','pointerdown','pointerup','pointercancel','wheel','keydown'];
    ACT.forEach(t=>addEventListener(t,onAct,true));
    const setFs=async on=>{
        if(on===fsOn)return;fsOn=on;o.classList.toggle('mfs',on);o.classList.remove('idle');
        let viaNucleo=false;try{const r=await fetch('api/fs?on='+(on?1:0)+'&t='+TK,{method:'POST'});viaNucleo=r.ok}catch(e){}
        if(!viaNucleo){   // reserva: tela cheia do próprio navegador
            try{if(on&&!document.fullscreenElement)await document.documentElement.requestFullscreen();else if(!on&&document.fullscreenElement)await document.exitFullscreen()}catch(e){}
        }
        const fb=o.querySelector('[data-act=fs]');if(fb)fb.textContent=on?'🗗 Sair da tela cheia':'⛶ Tela cheia';
        [80,300,700].forEach(t=>setTimeout(()=>{placeBar();dispatchEvent(new Event('resize'))},t));
        bump();
    };
    const onFsChange=()=>{if(!document.fullscreenElement&&fsOn){/* saiu pelo navegador (Esc nativo) */setFs(false)}};
    document.addEventListener('fullscreenchange',onFsChange);
    const mkSlider=(el,onChange)=>{
        let v=0,dn=false;const f=el.querySelector('.mf'),h=el.querySelector('.mh');
        const set=p=>{v=Math.max(0,Math.min(1,p));f.style.width=v*100+'%';h.style.left=v*100+'%'};
        const at=e=>{const r=el.getBoundingClientRect();return r.width?(e.clientX-r.left)/r.width:0};
        el.onpointerdown=e=>{dn=true;el.setPointerCapture(e.pointerId);set(at(e));onChange(v,true)};
        el.onpointermove=e=>{if(dn){set(at(e));onChange(v,true)}};
        el.onpointerup=el.onpointercancel=()=>{if(dn){dn=false;onChange(v,false)}};
        return{set,get:()=>v,dragging:()=>dn};
    };
    const wireBar=el=>{
        const q=s=>mbar.querySelector('[data-c='+s+']'),pp=q('pp'),tc=q('tc'),td=q('td'),mu=q('mu');
        mbar.style.display='flex';placeBar();
        const icon=()=>{mu.textContent=el.muted||el.volume===0?'🔇':el.volume<.5?'🔉':'🔊'};
        const sk=mkSlider(q('sk'),p=>{if(el.duration){el.currentTime=p*el.duration;tc.textContent=fmtTime(el.currentTime)}});
        const vl=mkSlider(q('vl'),(p,d)=>{el.volume=p;el.muted=p===0;D.cfg.vol=p||D.cfg.vol||.5;D.cfg.mute=el.muted;icon();if(!d)save()});
        const upd=()=>{if(!sk.dragging()&&el.duration)sk.set(el.currentTime/el.duration);tc.textContent=fmtTime(el.currentTime);td.textContent=fmtTime(el.duration||0);pp.textContent=el.paused?'▶':'⏸'};
        ['timeupdate','play','pause','loadedmetadata','durationchange','seeked'].forEach(ev=>el.addEventListener(ev,upd));
        pp.onclick=()=>{el.paused?el.play():el.pause()};
        el.volume=D.cfg.vol==null?1:D.cfg.vol;el.muted=!!D.cfg.mute;vl.set(el.muted?0:el.volume);icon();
        mu.onclick=()=>{el.muted=!el.muted;if(!el.muted&&el.volume===0)el.volume=.5;vl.set(el.muted?0:el.volume);D.cfg.mute=el.muted;D.cfg.vol=el.volume;icon();save()};
        upd();
    };
    let cur=null,scale=1,ox=0,oy=0,rot=0,p=null,vidKey=null,downT=null,mv=0;
    const applyT=()=>{if(!cur)return;cur.style.transform=`translate(${ox}px,${oy}px) scale(${scale}) rotate(${rot}deg)`};
    const savePos=()=>{
        if(cur&&vidKey&&cur.currentTime!=null&&isFinite(cur.currentTime)){
            if(cur.currentTime>10)D.cfg.videoPos[vidKey]=cur.currentTime;else delete D.cfg.videoPos[vidKey];
            clearTimeout(sv);sv=setTimeout(()=>fetch('api/data?a='+AREA.area+'&t='+TK,{method:'POST',body:JSON.stringify(D)}),400);
        }
    };
    const close=()=>{window.__gameMode=false;savePos();if(fsOn)setFs(false);clearTimeout(idleT);ACT.forEach(t=>removeEventListener(t,onAct,true));document.removeEventListener('fullscreenchange',onFsChange);if(cur&&cur.pause){try{cur.pause()}catch(e){}}o.remove();removeEventListener('keydown',onKey);removeEventListener('resize',placeBar);o.querySelectorAll('#flashTools,#flashHint').forEach(x=>x.remove());document.querySelectorAll('body>#flashTools,body>#flashHint').forEach(x=>x.remove())};
    const show=()=>{
        const m=all[idx],f=m.f;
        head.textContent=`${m.title}  (${idx+1}/${all.length})${f.local?'  🔗 Referência':''}`;
        body.innerHTML='';cur=null;scale=1;ox=0;oy=0;rot=0;vidKey=null;window.__gameMode=false;o.querySelectorAll('[data-act=prev],[data-act=next],[data-act=close],[data-act=edit]').forEach(b=>b.disabled=false);
        mbar.style.display='none';o.querySelectorAll('#flashTools,#flashHint').forEach(x=>x.remove());
        const spdBtn=o.querySelector('#speedBtn');spdBtn.style.display='none';
        if(f.k==='img'||f.k==='kra'){
            const img=document.createElement('img');
            img.src=srcOf(f,f.k==='kra');
            img.style.cssText='max-width:100%;max-height:100%;object-fit:contain;border-radius:10px;pointer-events:none;display:block';
            img.draggable=false;body.appendChild(img);cur=img;
        }else if(f.k==='video'){
            if(!isPlayableVideo(f)){
                body.innerHTML=`<div style="color:#fff;text-align:center"><div style="font-size:48px">🎬</div><div style="margin-top:8px">${E(f.o)}</div><div class=mu style="margin-top:4px;font-size:12px">Formato não tocável. Use "Abrir externamente".</div><button id=extOpen style="margin-top:12px">Abrir externamente</button></div>`;
                const b=$('#extOpen',body);
                if(b)b.onclick=()=>f.local?openP({path:f.local}):openP({midia:f.n});
                return;
            }
            const v=document.createElement('video');
            v.src=srcOf(f);v.controls=false;v.autoplay=true;
            v.style.cssText='max-width:100%;max-height:100%;user-select:none';
            body.appendChild(v);cur=v;vidKey=f.n||f.local;wireBar(v);
            const savedPos=D.cfg.videoPos[vidKey];
            v.onloadedmetadata=()=>{
                if(savedPos&&savedPos>2&&savedPos<(v.duration||0)-2){
                    const prompt=document.createElement('div');
                    prompt.id='contPrompt';
                    prompt.innerHTML=`<span>Continuar de ${fmtTime(savedPos)}?</span><button id=contYes>Sim</button><button id=contNo>Não</button>`;
                    o.appendChild(prompt);
                    $('#contYes',prompt).onclick=()=>{try{v.currentTime=savedPos}catch(e){}prompt.remove()};
                    $('#contNo',prompt).onclick=()=>{prompt.remove()};
                }
            };
            v.onpause=savePos;
            v.onended=()=>{D.cfg.videoPos[vidKey]=0;save()};
            spdBtn.style.display='';spdBtn.querySelector('#speedTxt').textContent='1x';
            const speeds=[0.25,0.5,0.75,1,1.25,1.5,1.75,2];let si=3;
            const upd=()=>{v.playbackRate=speeds[si];spdBtn.querySelector('#speedTxt').textContent=speeds[si]+'x'};
            spdBtn.onclick=e=>{e.stopPropagation();si=Math.min(speeds.length-1,si+1);upd()};
            spdBtn.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();si=Math.max(0,si-1);upd()};
        }else if(f.k==='audio'){
            const a=document.createElement('audio');a.src=srcOf(f);a.controls=false;a.autoplay=true;body.innerHTML='<div style="color:#fff;font-size:64px;text-align:center">🎵</div>';body.appendChild(a);cur=a;wireBar(a);
        }else if(f.k==='pdf'){
            const ifr=document.createElement('iframe');ifr.src=srcOf(f);
            ifr.style.cssText='width:92%;height:100%;border:0;border-radius:10px;background:#fff';
            body.appendChild(ifr);
        }else if(f.k==='flash'){playFlash(body,f)}
    };
    const doPip=async()=>{
        const m2=all[idx],f2=m2.f;if(!(f2.k==='img'||f2.k==='video')){toast('Picture-in-Picture serve para foto, GIF e vídeo');return}
        if(await pipAbrir(f2,cur))close();
    };
    const ctxV=e=>{
        e.preventDefault();e.stopPropagation();
        const m2=all[idx],f2=m2.f,it=byId(m2.itemId),L=[];
        if(f2.k==='img'||f2.k==='video')L.push({label:'🪟 Picture-in-Picture (P)',fn:doPip});
        if(it)L.push({label:it.fav?'☆ Tirar dos favoritos':'★ Favoritar',fn:()=>{it.fav=!it.fav;save();toast(it.fav?'Favoritado':'Removido dos favoritos')}});
        L.push({label:'↻ Girar 90°',fn:()=>{rot=(rot+90)%360;applyT()}},{label:'🔍 Zoom 100%',fn:()=>{scale=1;ox=0;oy=0;rot=0;applyT()}});
        if(it){L.push({label:'ℹ Informações',fn:()=>infoItem(it)},{label:'✏ Editar',fn:()=>{close();editFoto(m2.itemId)}});if(it.link)L.push({label:'🌐 Abrir link de origem',fn:()=>abrirLink(it.link)})}
        L.push({label:fsOn?'🗗 Sair da tela cheia (Esc)':'⛶ Tela cheia (F)',fn:()=>setFs(!fsOn)});
        L.push({sep:true},{label:'📂 Abrir com outro programa',fn:()=>openP(f2.local?{path:f2.local}:{midia:f2.n})},{label:'✖ Fechar',fn:close});
        ctxMenu(e.clientX,e.clientY,L);
        const last=document.body.lastElementChild;if(last&&last!==o)last.style.zIndex=2147483100;
    };
    o.oncontextmenu=ctxV;
    const onKey=e=>{
        if(e.key!=='Escape'&&/^RUFFLE/.test((document.activeElement||{}).tagName))return;
        if(window.__gameMode)return;
        if(e.key==='Escape'){if(fsOn){e.preventDefault();setFs(false)}else close()}
        else if(e.key==='f'||e.key==='F'||e.key==='F11'){e.preventDefault();setFs(!fsOn)}
        else if(e.key==='p'||e.key==='P')doPip();
        else if(e.key===' '&&cur&&cur.pause){e.preventDefault();cur.paused?cur.play():cur.pause()}
        else if((e.key==='m'||e.key==='M')&&cur&&'muted' in cur){const b=mbar.querySelector('[data-c=mu]');if(b)b.click()}
        else if(e.key==='ArrowLeft'){idx=(idx-1+all.length)%all.length;show()}
        else if(e.key==='ArrowRight'){idx=(idx+1)%all.length;show()}
    };
    addEventListener('keydown',onKey);
    body.onpointerdown=e=>{if(e.button!==0||e.target.closest('#mediaCtl'))return;downT=e.target;mv=0;p=[e.clientX-ox,e.clientY-oy];body.setPointerCapture(e.pointerId);body.classList.add('dragging')};
    body.onpointermove=e=>{if(p){mv+=Math.abs(e.movementX||0)+Math.abs(e.movementY||0);ox=e.clientX-p[0];oy=e.clientY-p[1];applyT()}};
    body.onpointerup=()=>{const w=p;p=null;body.classList.remove('dragging');if(w&&mv<5){if(downT===body){if(!fsOn&&!window.__gameMode)close()}else if(cur&&cur.tagName==='VIDEO'&&downT===cur){cur.paused?cur.play():cur.pause()}}};
    body.ondblclick=e=>{const t=e.target;if(t&&t.closest&&t.closest('ruffle-player,ruffle-object,iframe,#mediaCtl,#mediaBar'))return;e.preventDefault();setFs(!fsOn)};
    body.onwheel=e=>{e.preventDefault();scale=Math.max(.1,Math.min(10,scale*(e.deltaY<0?1.12:1/1.12)));applyT()};
    o.querySelectorAll('[data-act]').forEach(b=>{
        const a=b.dataset.act;if(a==='speed')return;
        b.onclick=e=>{
            e.stopPropagation();
            if(a==='prev'){idx=(idx-1+all.length)%all.length;show()}
            else if(a==='next'){idx=(idx+1)%all.length;show()}
            else if(a==='close')close();
            else if(a==='pip')doPip();
            else if(a==='fs')setFs(!fsOn);
            else if(a==='zin'){scale=Math.min(10,scale*1.2);applyT()}
            else if(a==='zout'){scale=Math.max(.1,scale/1.2);applyT()}
            else if(a==='zreset'){scale=1;ox=0;oy=0;rot=0;applyT()}
            else if(a==='rot'){rot=(rot+90)%360;applyT()}
            else if(a==='edit'){const m2=all[idx];close();editFoto(m2.itemId)}
        };
    });
    o.onmousedown=e=>{if(e.button===0&&e.target===o&&!fsOn&&!window.__gameMode)close()};
    show();
}

function macrosDe(f){if(!f.macros){f.macros=[];if(f.macro&&f.macro.ev){f.macros.push(Object.assign({},f.macro,{id:uid(),name:'Preset 1'}));if(f.macro.auto)f.macroAuto=f.macros[0].id;f.macroSpeed=f.macro.speed}delete f.macro}return f.macros}
function flashPresets(f,run){const L=macrosDe(f);
    const m=modal(`<h3>⚡ Início automático (presets)</h3>${L.map(p=>`<div class=row data-id="${p.id}"><label title="Rodar sempre ao abrir"><input type=checkbox data-a=auto ${f.macroAuto===p.id?'checked':''}> sempre</label><b style="flex:1">${E(p.name)}</b>${run?'<button data-a=run class=p>▶ Usar agora</button>':''}<button data-a=test>Testar</button><button data-a=ren>📝</button><button data-a=rec>⏺ Regravar</button><button data-a=del>✕</button></div>`).join('')||'<p class=mu>Nenhum preset ainda.</p>'}
      <div class=row>Velocidade <select id=mfS>${[1,2,3,5,8,10].map(v=>`<option value=${v} ${(f.macroSpeed||1)==v?'selected':''}>${v}x</option>`).join('')}</select><span style="flex:1"></span><button id=mfN class=p>+ Novo preset</button><button id=mfX>Fechar</button></div>`);
    const again=()=>{m.close();flashPresets(f,run)};
    const edit=(p,mode)=>{m.close();macroEditor(null,mode,null,{src:srcOf(f),get:()=>p,speed:()=>f.macroSpeed,set:r=>{Object.assign(p,r);if(!L.includes(p))L.push(p);save()}})};
    m.querySelector('#mfX').onclick=()=>m.close();
    m.querySelector('#mfS').onchange=e=>{f.macroSpeed=+e.target.value;save()};
    m.querySelector('#mfN').onclick=async()=>{const n=await ask('Nome do preset','Preset '+(L.length+1));if(n){m.close();edit({id:uid(),name:n},'rec')}};
    m.querySelectorAll('[data-a]').forEach(el=>el.onclick=async()=>{const p=L.find(x=>x.id===el.closest('[data-id]').dataset.id),a=el.dataset.a;
        if(a==='auto'){f.macroAuto=el.checked?p.id:null;save();again()}
        else if(a==='run'){m.close();run(p.id)}
        else if(a==='test'||a==='rec')edit(p,a)
        else if(a==='ren'){const n=await ask('Nome do preset',p.name);if(n){p.name=n;save();again()}}
        else if(await askConfirm('Apagar este preset?')){L.splice(L.indexOf(p),1);save();again()}});
}
async function playFlash(body,f,preset){body.innerHTML='<p style="color:#fff">Carregando Flash…</p>';await histRestaurar(f);
 try{await ruffleReady()}catch(e){if(!window.__rfTried){window.__rfTried=true;body.innerHTML='<p style="color:#fff">Instalando o Flash Player (só na primeira vez)…</p>';try{const r=await(await fetch('api/ruffle?t='+TK,{method:'POST'})).json();if(r.ok)return playFlash(body,f)}catch(x){}}body.innerHTML=`<div style="color:#fff;text-align:center;max-width:460px"><p>🎮 O player de Flash (Ruffle, código aberto) ainda não está instalado.</p><div class=row style="justify-content:center"><button id=rfi class=p>Instalar agora (precisa de internet)</button><button id=rfo>Abrir com outro programa</button></div><p id=rfm style="opacity:.7"></p></div>`;
  $('#rfo',body).onclick=()=>openP(f.local?{path:f.local}:{midia:f.n});$('#rfi',body).onclick=async()=>{$('#rfm',body).textContent='Baixando… (pode levar um minuto)';try{const r=await(await fetch('api/ruffle?t='+TK,{method:'POST'})).json();if(r.ok)return playFlash(body,f);$('#rfm',body).textContent='Não consegui instalar: '+(r.error||'sem internet?')}catch(x){$('#rfm',body).textContent='Falha ao instalar.'}};return}
 body.innerHTML='';const pl=window.RufflePlayer.newest().createPlayer();pl.style.cssText='width:92%;height:100%';body.appendChild(pl);['pointerdown','pointerup','pointermove','mousedown','mouseup','click','wheel','touchstart'].forEach(ev=>pl.addEventListener(ev,e=>e.stopPropagation()));pl.addEventListener('mousedown',()=>pl.focus());const p=macrosDe(f).find(x=>x.id===(preset||f.macroAuto));
    // com início automático: o jogo carrega PARADO e só é solto junto com a macro (igual ao "Testar"), senão a macro disparava antes do jogo carregar
    pl.load(Object.assign({url:srcOf(f),allowScriptAccess:true,autoplay:p?'off':'on',unmuteOverlay:'hidden',splashScreen:false,letterbox:f.lbox===false?'fullscreen':'on'},D.cfg.flashCanvas?{preferredRenderer:'canvas'}:{}));
    flashMaskApply(pl,f);
    flashTools(body,pl,f);
    if(p){
        hideRuffleUi(pl);
        let started=false;
        const go=()=>{if(started||!pl.isConnected)return;started=true;
            const go1=()=>{try{pl.play()}catch(e){}};go1();[80,250,600,1200].forEach(t=>setTimeout(go1,t));
            flashMacroRun(pl,p,()=>pl.isConnected,f.macroSpeed)};
        pl.addEventListener('loadedmetadata',()=>setTimeout(go,1300),{once:true});
        setTimeout(go,8000);   // plano B: se o Ruffle não avisar que carregou
    }}
// presets/moldura/banner guardados na pasta de histórico do programa: voltam se o arquivo for adicionado de novo
const _histDone=new WeakSet();
async function histRestaurar(f){
    try{
        if(_histDone.has(f))return;_histDone.add(f);
        const key=f.o||String(f.local||'').split(/[\\/]/).pop();if(!key)return;
        const H=await(await fetch('api/hist?t='+TK)).json(),h=H&&H[key];if(!h)return;let mud=false;
        if(!f.macros&&!f.macro&&h.macros){f.macros=h.macros;f.macroAuto=h.macroAuto||null;if(h.macroSpeed)f.macroSpeed=h.macroSpeed;mud=true}
        if(!f.mask&&h.mask){f.mask=h.mask;mud=true}
        if(f.lbox===undefined&&h.lbox===false){f.lbox=false;mud=true}
        if(!f.cover&&h.capa){const r=await(await fetch('api/hist_capa?t='+TK,{method:'POST',body:JSON.stringify({name:h.capa})})).json();if(r.ok){f.cover=r.name;if(h.coverK)f.coverK=h.coverK;mud=true}}
        if(mud){save();toast('Presets e banner recuperados do histórico')}
    }catch(e){}
}
// moldura: esconde (com preto) as bordas do jogo que ficam fora do quadro útil. Valores = fração do palco (0 a .45) por lado. Fica salvo no arquivo.
function flashMaskApply(pl,f){
    let ro=null,iv=0;
    const apply=()=>{
        if(!pl.isConnected){clearInterval(iv);if(ro)ro.disconnect();removeEventListener('resize',apply);return}
        const m=f.mask;if(!m||!(m.l>0||m.r>0||m.t>0||m.b>0)){if(pl.style.clipPath)pl.style.clipPath='';return}
        const r=pl.getBoundingClientRect(),s=stageRect(pl);
        const L=(s.left-r.left)+(m.l||0)*s.width,R=(r.right-(s.left+s.width))+(m.r||0)*s.width,T=(s.top-r.top)+(m.t||0)*s.height,B=(r.bottom-(s.top+s.height))+(m.b||0)*s.height;
        pl.style.clipPath=`inset(${Math.max(0,T)}px ${Math.max(0,R)}px ${Math.max(0,B)}px ${Math.max(0,L)}px)`;
    };
    try{ro=new ResizeObserver(apply);ro.observe(pl)}catch(e){}
    iv=setInterval(apply,400);addEventListener('resize',apply);pl.addEventListener('loadedmetadata',apply);
    pl.__maskApply=apply;apply();
}
function flashMaskPanel(host,body,pl,f){
    host.querySelectorAll('#flashMask').forEach(x=>x.remove());
    const m=f.mask=f.mask||{l:0,r:0,t:0,b:0};
    const d=document.createElement('div');d.id='flashMask';
    d.style.cssText='position:fixed;right:14px;top:14px;z-index:2147482700;width:270px;padding:10px 12px;border-radius:12px;background:rgba(18,18,18,.92);color:#fff;border:1px solid rgba(255,255,255,.2);font-size:12px;display:flex;flex-direction:column;gap:6px';
    const sl=(k,t)=>`<label style="display:flex;align-items:center;gap:6px"><span style="width:58px">${t}</span><input type=range data-k=${k} min=0 max=45 step=0.5 value="${Math.round((m[k]||0)*1000)/10}" style="flex:1"><span data-v=${k} style="width:36px;text-align:right">${Math.round((m[k]||0)*1000)/10}%</span></label>`;
    d.innerHTML=`<b>🎭 Moldura do jogo</b><span style="opacity:.75">Esconde com preto o que fica fora do quadro. Fica salvo para este arquivo e vale sempre que abrir.</span>
      <label style="display:flex;gap:6px;align-items:center"><input type=checkbox id=fmL ${f.lbox===false?'':'checked'}> detectar o quadro automaticamente</label>
      ${sl('t','Topo')}${sl('b','Base')}${sl('l','Esquerda')}${sl('r','Direita')}
      <div style="display:flex;gap:6px;justify-content:flex-end"><button id=fmZ>Zerar</button><button id=fmX class=p>Pronto</button></div>`;
    ['pointerdown','pointerup','mousedown','mouseup','click','dblclick','wheel','contextmenu','keydown'].forEach(ev=>d.addEventListener(ev,e=>e.stopPropagation()));
    host.appendChild(d);
    d.querySelectorAll('input[type=range]').forEach(r=>r.oninput=()=>{const k=r.dataset.k;m[k]=r.value/100;d.querySelector('[data-v='+k+']').textContent=r.value+'%';if(pl.__maskApply)pl.__maskApply();save()});
    d.querySelector('#fmL').onchange=e=>{f.lbox=e.target.checked?undefined:false;save();d.remove();playFlash(body,f)};
    d.querySelector('#fmZ').onclick=()=>{f.mask={l:0,r:0,t:0,b:0};save();if(pl.__maskApply)pl.__maskApply();flashMaskPanel(host,body,pl,f)};
    d.querySelector('#fmX').onclick=()=>d.remove();
}
/* ---------- PICTURE-IN-PICTURE: o funcionamento fica em app/modulos/pip.js (tela) e pip_popup.py (janelinha) ---------- */
async function pipAbrir(f,el){
    if(window.Pip)return window.Pip.abrir(f,el);
    toast('O módulo do Picture-in-Picture (app/modulos/pip.js) não carregou');return false;
}

/* ---------- CAPTURA DO FLASH: prints, GIF e editor de banner ---------- */
// Codifica GIF em partes (não trava a tela). getFrame(i) devolve os pixels RGBA do quadro i.
// Paleta própria de 256 cores (7 bits por canal; corte pela mediana, calculada com as cores do próprio GIF) e SEM pontilhado em grade:
// assim não aparecem os "risquinhos" quadriculados da versão antiga (paleta fixa + pontilhado ordenado).
async function gifEncode(getFrame,n,w,h,delayCs,onProg){
    // delayCs: número (igual p/ todos) ou função i=>centésimos de segundo (atraso real de cada quadro)
    // UMA paleta de 256 cores para o GIF inteiro, montada com amostras de TODOS os quadros: as cores não mudam de quadro para quadro (sem piscar).
    const out=[],b=(...a)=>{for(const v of a)out.push(v)},w16=v=>b(v&255,(v>>8)&255);
    const dly=typeof delayCs==='function'?delayCs:()=>delayCs;
    const tick=async p=>{if(onProg){onProg(p);await new Promise(r=>setTimeout(r,0))}};
    const hist=new Uint32Array(2097152),used=[];
    const keyOf=(d,p)=>{const a=d[p+3]/255,r=d[p]*a+255*(1-a),g=d[p+1]*a+255*(1-a),bl=d[p+2]*a+255*(1-a);return((r>>1)<<14)|((g>>1)<<7)|(bl>>1)};
    const ch=(k,c)=>c===0?k>>14:c===1?(k>>7)&127:k&127;
    // 1) histograma de todos os quadros (amostrando pixels com passo ímpar para não ter padrão)
    const stepP=Math.max(1,Math.ceil(n*w*h/9e6))|1;
    for(let fi=0;fi<n;fi++){const d=getFrame(fi);for(let q=(fi*7)%stepP;q<w*h;q+=stepP){const k=keyOf(d,q*4);if(hist[k]++===0)used.push(k)}if(fi%20===19)await tick(0.1*fi/n)}
    // 2) corte pela mediana → 256 cores
    const mkBox=arr=>{let mn=[127,127,127],mx=[0,0,0],cnt=0;for(const k of arr){cnt+=hist[k];for(let c=0;c<3;c++){const v=ch(k,c);if(v<mn[c])mn[c]=v;if(v>mx[c])mx[c]=v}}return{arr,mn,mx,cnt}};
    let boxes=[mkBox(used.slice())];
    while(boxes.length<256){
        let bi=-1,best=0;
        boxes.forEach((bx,i)=>{if(bx.arr.length<2)return;const rg=Math.max(bx.mx[0]-bx.mn[0],bx.mx[1]-bx.mn[1],bx.mx[2]-bx.mn[2]);const sc=rg*Math.sqrt(bx.cnt);if(sc>best){best=sc;bi=i}});
        if(bi<0)break;
        const bx=boxes[bi],rg=[0,1,2].map(c=>bx.mx[c]-bx.mn[c]),ax=rg.indexOf(Math.max(...rg));
        bx.arr.sort((x,y)=>ch(x,ax)-ch(y,ax));
        let half=bx.cnt/2,acc=0,cut=1;for(let i=0;i<bx.arr.length-1;i++){acc+=hist[bx.arr[i]];if(acc>=half){cut=i+1;break}}
        boxes.splice(bi,1,mkBox(bx.arr.slice(0,cut)),mkBox(bx.arr.slice(cut)));
    }
    let pal=boxes.map(bx=>{let r=0,g=0,bl=0,c=0;for(const k of bx.arr){const hh=hist[k];r+=ch(k,0)*hh;g+=ch(k,1)*hh;bl+=ch(k,2)*hh;c+=hh}c=c||1;return[r/c,g/c,bl/c]});
    // 3) refinamento (k-médias): ajusta cada cor da paleta ao centro das cores que ela representa
    if(used.length>256&&used.length<=150000){
        for(let it=0;it<3;it++){
            const sum=pal.map(()=>[0,0,0,0]);
            for(const k of used){const r=k>>14,g=(k>>7)&127,bl=k&127;let bd=1e18,bi=0;
                for(let i=0;i<pal.length;i++){const p=pal[i],dr=r-p[0],dg=g-p[1],db=bl-p[2],dd=dr*dr*2+dg*dg*4+db*db*3;if(dd<bd){bd=dd;bi=i}}
                const hh=hist[k],s=sum[bi];s[0]+=r*hh;s[1]+=g*hh;s[2]+=bl*hh;s[3]+=hh}
            pal=pal.map((p,i)=>sum[i][3]?[sum[i][0]/sum[i][3],sum[i][1]/sum[i][3],sum[i][2]/sum[i][3]]:p);
            await tick(0.1+0.03*(it+1));
        }
    }
    const PAL=pal.map(p=>[Math.min(255,Math.round(p[0]*2+1)),Math.min(255,Math.round(p[1]*2+1)),Math.min(255,Math.round(p[2]*2+1))]);
    while(PAL.length<256)PAL.push([0,0,0]);
    const cache=new Int16Array(2097152).fill(-1);
    const near=k=>{let v=cache[k];if(v>=0)return v;const r=k>>14,g=(k>>7)&127,bl=k&127;let bd=1e18;for(let i=0;i<pal.length;i++){const p=pal[i],dr=r-p[0],dg=g-p[1],db=bl-p[2],dd=dr*dr*2+dg*dg*4+db*db*3;if(dd<bd){bd=dd;v=i}}cache[k]=v;return v};
    b(0x47,0x49,0x46,0x38,0x39,0x61);w16(w);w16(h);b(0xF7,0,0);
    for(const p of PAL)b(p[0],p[1],p[2]);
    b(0x21,0xFF,0x0B);for(const c of 'NETSCAPE2.0')b(c.charCodeAt(0));b(3,1,0,0,0);
    for(let fi=0;fi<n;fi++){
        const d=getFrame(fi),idx=new Uint8Array(w*h);
        for(let i=0,p=0;i<idx.length;i++,p+=4)idx[i]=near(keyOf(d,p));
        const dc=Math.max(2,Math.round(dly(fi)));
        b(0x21,0xF9,4,0,dc&255,(dc>>8)&255,0,0);
        b(0x2C);w16(0);w16(0);w16(w);w16(h);b(0);b(8);
        const bytes=[];let cur=0,nb=0,bits=9,next=258,dict=new Map();
        const emit=c=>{cur|=c<<nb;nb+=bits;while(nb>=8){bytes.push(cur&255);cur>>>=8;nb-=8}};
        emit(256);let pre=idx[0];
        for(let i=1;i<idx.length;i++){
            const k=idx[i],key=pre*256+k,v=dict.get(key);
            if(v!==undefined){pre=v;continue}
            emit(pre);
            if(next<4096){dict.set(key,next++);if(next>(1<<bits)&&bits<12)bits++}
            else{emit(256);dict=new Map();next=258;bits=9}
            pre=k;
        }
        emit(pre);emit(257);if(nb>0)bytes.push(cur&255);
        for(let i=0;i<bytes.length;i+=255){const m=Math.min(255,bytes.length-i);out.push(m);for(let j=0;j<m;j++)out.push(bytes[i+j])}
        out.push(0);
        await tick(0.16+0.84*(fi+1)/n);
    }
    out.push(0x3B);
    return new Uint8Array(out);
}
// Banner SEMPRE em vídeo (WebM): toca os quadros gravados em tempo real num canvas e grava com MediaRecorder (bem mais leve que GIF).
const BANNER_MIMES=['video/mp4;codecs=avc1.640033','video/mp4;codecs=avc1.640028','video/mp4;codecs=avc1.42E01E','video/mp4','video/webm;codecs=h264','video/webm;codecs=vp9','video/webm;codecs=vp8','video/webm'];   // MP4/H.264 primeiro: aguenta resolução grande e fica leve
const bannerMime=()=>{try{return window.MediaRecorder?(BANNER_MIMES.find(m=>MediaRecorder.isTypeSupported(m))||''):''}catch(e){return ''}};
// o MediaRecorder do Chrome gera WebM sem duração (vira "Infinity" e atrapalha miniaturas/loop): grava a duração no cabeçalho
async function webmFixDuration(blob,ms){
    try{
        if(!/webm/.test(blob.type))return blob;
        const buf=new Uint8Array(await blob.arrayBuffer());
        const vint=p=>{let b=buf[p],len=1;while(len<=8&&!(b&(0x80>>(len-1))))len++;let v=b&(0xFF>>len);for(let i=1;i<len;i++)v=v*256+buf[p+i];return{len,v}};
        const eid=p=>{let b=buf[p],len=1;while(len<=4&&!(b&(0x80>>(len-1))))len++;let v=0;for(let i=0;i<len;i++)v=v*256+buf[p+i];return{len,v}};
        let p=0,e=eid(p),z=vint(p+e.len);p+=e.len+z.len+z.v;                  // pula o cabeçalho EBML
        e=eid(p);if(e.v!==0x18538067)return blob;z=vint(p+e.len);p+=e.len+z.len;   // entra no Segment
        while(p<buf.length&&p<65536){
            e=eid(p);z=vint(p+e.len);
            if(e.v===0x1549A966){                                             // Info
                const szPos=p+e.len,ds=szPos+z.len;
                for(let q=ds;q<ds+z.v;){const ce=eid(q),cz=vint(q+ce.len);if(ce.v===0x4489)return blob;q+=ce.len+cz.len+cz.v}
                const add=11,ns=z.v+add;if(ns>=Math.pow(2,7*z.len)-1)return blob;
                const out=new Uint8Array(buf.length+add);out.set(buf.subarray(0,ds+z.v));
                const d=new Uint8Array(11);d[0]=0x44;d[1]=0x89;d[2]=0x88;new DataView(d.buffer).setFloat64(3,ms);out.set(d,ds+z.v);out.set(buf.subarray(ds+z.v),ds+z.v+add);
                let v=ns;for(let i=z.len-1;i>=0;i--){out[szPos+i]=v%256;v=Math.floor(v/256)}out[szPos]|=(0x80>>(z.len-1));
                return new Blob([out],{type:blob.type});
            }
            if(z.v>=Math.pow(2,7*z.len)-1)break;                               // tamanho desconhecido: não dá para pular
            p+=e.len+z.len+z.v;
        }
    }catch(x){console.error('duração webm:',x)}
    return blob;
}
// drawAt(ctx,i,w,h) desenha o quadro i; delayMs(i) = quanto tempo ele fica na tela. Devolve {blob,ext}.
async function videoEncode(drawAt,n,w,h,delayMs,fps,onProg){
    const mime=bannerMime();if(!mime)throw new Error('Este programa não consegue gravar vídeo aqui');
    w=Math.max(2,w&~1);h=Math.max(2,h&~1);
    const cv=document.createElement('canvas');cv.width=w;cv.height=h;const cx=cv.getContext('2d');
    const manual=typeof CanvasCaptureMediaStreamTrack!=='undefined'&&'requestFrame' in CanvasCaptureMediaStreamTrack.prototype;
    const stream=cv.captureStream(manual?0:fps),vt=stream.getVideoTracks()[0],push=()=>{if(manual)try{vt.requestFrame()}catch(e){}};
    const starts=[];let total=0;for(let i=0;i<n;i++){starts.push(total);total+=Math.max(8,delayMs(i))}
    const bps=Math.round(Math.max(5e6,Math.min(60e6,w*h*fps*0.32)));   // taxa alta: banner curto, então vale gastar bits para ficar nítido
    const rec=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:bps}),chunks=[];
    rec.ondataavailable=e=>{if(e.data&&e.data.size)chunks.push(e.data)};
    const stopped=new Promise(r=>{rec.onstop=r});
    cx.clearRect(0,0,w,h);drawAt(cx,0,w,h);rec.start(250);push();
    await new Promise(res=>{
        const t0=performance.now();let last=0;
        const step=()=>{
            const t=performance.now()-t0;
            if(t>=total){res();return}
            let k=last;while(k+1<n&&starts[k+1]<=t)k++;
            if(k!==last){last=k;cx.clearRect(0,0,w,h);drawAt(cx,k,w,h);push()}
            if(onProg)onProg(Math.min(1,t/total));
            requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
    });
    push();await new Promise(r=>setTimeout(r,120));rec.stop();await stopped;
    let blob=new Blob(chunks,{type:mime.split(';')[0]});
    blob=await webmFixDuration(blob,total);
    return{blob,ext:mime.indexOf('mp4')>=0?'mp4':'webm'};
}
// Procura trechos do GIF que "fecham" um loop: o último quadro parece com o primeiro.
// sigs = miniaturas (vetores de pixels) de cada quadro. Devolve até 5 sugestões, da melhor para a pior.
function gifFindLoops(sigs,delayMs,loops){
    loops=Math.max(1,Math.min(6,loops|0||1));
    const n=sigs.length;if(n<8)return[];
    const L=sigs[0].length,dist=(i,j)=>{const a=sigs[i],c=sigs[j];let s=0;for(let k=0;k<L;k++){const d=a[k]-c[k];s+=d<0?-d:d}return s/L/255};
    const cons=new Float64Array(n),pre=new Float64Array(n);
    for(let k=0;k<n-1;k++){cons[k]=dist(k,k+1);pre[k+1]=pre[k]+cons[k]}
    const minLen=Math.max(6*loops,Math.ceil(600/Math.max(20,delayMs))*loops,Math.round(n*0.15)),cand=[];
    for(let i=0;i+minLen<n;i++)for(let j=i+minLen;j<n;j++){
        const len=j-i,motion=(pre[j]-pre[i])/len;
        if(motion<0.0015)continue;                       // trecho parado: não vale como loop
        const ratio=dist(i,j)/motion;                     // ~1 = a emenda é tão suave quanto dois quadros vizinhos
        if(loops>1){                                      // vários ciclos: o trecho tem de ser N voltas, e cada volta precisa ser um ciclo que "fecha" (senão não é loop)
            const m=Math.round(len/loops);if(m<Math.max(6,Math.ceil(600/Math.max(20,delayMs))))continue;
            if(dist(i,i+m)/motion>3)continue;
        }
        cand.push({i,j,len,ratio,score:(ratio+0.03)*(1+0.5*len/n)});
    }
    cand.sort((x,y)=>x.score-y.score);
    const res=[];
    for(const c of cand){
        if(res.every(r=>Math.abs(r.i-c.i)>n*0.05||Math.abs(r.j-c.j)>n*0.05)){res.push(c);if(res.length>=5)break}
    }
    return res.map(c=>({a:c.i,b:c.j-1,ratio:c.ratio,q:c.ratio<=1.5?'ótima':c.ratio<=3?'boa':'fraca'}));
}

function flashTools(body,pl,f){
    const caps=[],sleep=ms=>new Promise(r=>setTimeout(r,ms));
    const REC_MAXS=10,REC_MEM=1.4e9,REC_SIDE=1e5;     // lado máx. do quadro gravado (praticamente o tamanho real do jogo) e limite de quadros (calculado pela memória)
    const host=body.closest('.md')||body.parentElement||document.body;
    host.querySelectorAll('#flashTools,#flashHint').forEach(x=>x.remove());
    // botões: ficam embaixo, na mesma linha dos controles do visualizador, separados para a direita
    const box=document.createElement('div');box.id='flashTools';box.style.cssText='position:fixed;z-index:2147482500;pointer-events:auto;left:0;bottom:14px;display:flex;gap:6px;align-items:center';
    box.innerHTML='<button id=fcShot title=\"Guarda o quadro atual (você pode tirar vários e escolher depois)\">📸 Print</button><select id=fcFps title=\"Quadros por segundo da gravação. O banner final é um vídeo leve, em loop e sem som. A gravação dura no máximo 10 s.\"><option value=12>12 fps</option><option value=20>20 fps</option><option value=30>30 fps</option><option value=50>50 fps</option><option value=60 selected>60 fps</option></select><button id=fcGame title=\"Modo jogo: setas, WASD e digitação vão só para o jogo, e nada fecha nem troca o arquivo. Clique de novo para sair.\">🎮 Modo jogo</button><button id=fcMask title=\"Moldura: esconde com preto as bordas do jogo que ficam fora do quadro (fica salva neste arquivo)\">🎭 Moldura</button><button id=fcMac title=\"Início automático deste jogo: grava cliques/teclas e roda acelerado ao abrir\">⚡ Início automático</button><button id=fcGif class=p title=\"Grava o jogo por até 10 s e, ao parar, já abre o editor para você cortar e usar como banner.\">🎬 Gravar banner</button>';
    // aviso de "sem banner" no canto superior esquerdo (não cobre o centro do jogo)
    const hint=document.createElement('div');hint.id='flashHint';
    hint.style.cssText='position:fixed;left:14px;top:14px;z-index:2147482400;max-width:240px;font-size:12px;line-height:1.35;padding:7px 10px;border-radius:10px;background:rgba(18,18,18,.82);color:#fff;border:1px solid rgba(255,255,255,.18);pointer-events:none';
    hint.innerHTML='🖼 <b>Este Flash está sem banner.</b><br>Use <b>📸 Print</b> ou <b>🎬 Gravar banner</b> (embaixo, à direita) para criar um.';
    const showHint=()=>{hint.style.display=f.cover?'none':''};showHint();
    host.append(box,hint);['pointerdown','pointerup','mousedown','mouseup','dblclick','wheel','contextmenu'].forEach(ev=>box.addEventListener(ev,e=>e.stopPropagation()));
    const ctl=host.querySelector('#mediaCtl');
    const place=()=>{
        if(!box.isConnected){removeEventListener('resize',place);return}
        const bw=box.offsetWidth;let left,bottom=14;
        if(ctl){const r=ctl.getBoundingClientRect();bottom=Math.max(8,innerHeight-r.bottom);left=r.right+18}
        if(left==null||left+bw>innerWidth-10)left=Math.max(8,innerWidth-bw-14);
        box.style.left=left+'px';box.style.bottom=bottom+'px';
    };
    place();requestAnimationFrame(place);addEventListener('resize',place);
    const tray=document.createElement('div');tray.style.cssText='position:absolute;left:14px;bottom:14px;z-index:5;display:flex;gap:8px;max-width:70%;overflow-x:auto;align-items:flex-end';
    ['pointerdown','pointerup','pointermove','mousedown','mouseup','click','wheel'].forEach(ev=>tray.addEventListener(ev,e=>e.stopPropagation()));body.appendChild(tray);
    const cvOf=()=>pl.shadowRoot&&pl.shadowRoot.querySelector('canvas');
    // leitura completa (print): espera o quadro desenhar
    const grab=async maxSide=>{
        const cv=cvOf();if(!cv)throw new Error('sem canvas');
        const w=cv.width||cv.clientWidth,h=cv.height||cv.clientHeight;if(!w||!h)throw new Error('canvas vazio');
        const k=maxSide?Math.min(1,maxSide/Math.max(w,h)):1,out=document.createElement('canvas');out.width=Math.max(1,Math.round(w*k));out.height=Math.max(1,Math.round(h*k));
        const x=out.getContext('2d',{willReadFrequently:true});
        await new Promise(r=>requestAnimationFrame(r));
        x.drawImage(cv,0,0,out.width,out.height);
        const d=x.getImageData(0,0,out.width,out.height).data;for(let i=3;i<d.length;i+=4*23)if(d[i]>0)return out;
        return null;
    };
    // leitura rápida (gravação): só copia o quadro, sem ler pixels
    const tiny=document.createElement('canvas');tiny.width=tiny.height=6;const tx=tiny.getContext('2d');
    const isBlank=c=>{tx.clearRect(0,0,6,6);tx.drawImage(c,0,0,6,6);const d=tx.getImageData(0,0,6,6).data;for(let i=3;i<d.length;i+=4)if(d[i]>0)return false;return true};
    const grabFast=maxSide=>{
        const cv=cvOf();if(!cv)return null;
        const w=cv.width||cv.clientWidth,h=cv.height||cv.clientHeight;if(!w||!h)return null;
        const k=Math.min(1,maxSide/Math.max(w,h)),out=document.createElement('canvas');out.width=Math.max(1,Math.round(w*k));out.height=Math.max(1,Math.round(h*k));
        out.getContext('2d').drawImage(cv,0,0,out.width,out.height);return out;
    };
    const falha=async()=>{
        if(D.cfg.flashCanvas){toast('Não consegui ler a imagem deste jogo');return}
        if(await askConfirm('Não consegui ler a imagem deste jogo. Ativar o modo de captura (desenho mais simples, pode ficar um pouco mais lento) e reabrir o jogo?')){D.cfg.flashCanvas=true;save();playFlash(body,f)}
    };
    const addCap=c=>{
        caps.push(c);
        const t=document.createElement('canvas'),c0=(c.frames&&c.frames[0])||c.thumb||null,k=c0?64/Math.max(c0.width,c0.height):1;t.width=c0?Math.max(1,Math.round(c0.width*k)):96;t.height=c0?Math.max(1,Math.round(c0.height*k)):64;if(c0)t.getContext('2d').drawImage(c0,0,0,t.width,t.height);else{const g=t.getContext('2d');g.fillStyle='#222';g.fillRect(0,0,t.width,t.height);g.font='28px sans-serif';g.fillText('🎬',32,42)}
        const w=document.createElement('div');w.style.cssText='position:relative;flex:0 0 auto;cursor:pointer;border:2px solid rgba(255,255,255,.5);border-radius:8px;overflow:hidden;background:#000';
        w.title='Clique para editar e usar como banner';
        w.innerHTML='<img src="'+t.toDataURL()+'" style="display:block;height:64px" draggable=false>'+(c.type==='vid'||c.type==='blob'?'<span style="position:absolute;left:3px;bottom:3px;background:#000b;color:#fff;font-size:10px;padding:0 4px;border-radius:4px">VÍDEO</span>':'')+'<span data-x style="position:absolute;right:2px;top:2px;background:#000b;color:#fff;font-size:11px;padding:0 5px;border-radius:50%" title="Descartar">✕</span>';
        w.onclick=e=>{if(e.target.dataset.x!==undefined){caps.splice(caps.indexOf(c),1);w.remove();return}c.type==='blob'?blobBanner(f,c,showHint):flashEditor(f,c,showHint)};
        tray.appendChild(w);
    };
    box.querySelector('#fcShot').onclick=async()=>{
        let c=null;try{for(let t=0;t<6&&!c;t++){c=await grab(0);if(!c)await sleep(60)}}catch(x){console.error('print flash:',x)}
        if(!c)return falha();
        addCap({type:'img',frames:[c],w:c.width,h:c.height,delay:0});toast('Print guardado — clique na miniatura para editar');
    };
    // ---- modo jogo: trava o visualizador (nada fecha/troca/atalho) e entrega o teclado ao jogo; tela cheia é opcional ----
    {const bg=box.querySelector('#fcGame'),lock=on=>host.querySelectorAll('[data-act=prev],[data-act=next],[data-act=close],[data-act=edit]').forEach(b=>b.disabled=on);
     const keep=e=>{if(!window.__gameMode)return;if(!pl.contains(e.target)&&e.target!==pl){const t=e.target;if(t&&/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))return;try{pl.focus()}catch(x){}}if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight',' ','PageUp','PageDown','Tab'].includes(e.key))e.preventDefault()};
     const setG=on=>{window.__gameMode=on;bg.classList.toggle('p',on);bg.textContent=on?'🎮 Sair do modo jogo':'🎮 Modo jogo';lock(on);
        if(on){try{pl.focus()}catch(x){}addEventListener('keydown',keep,true);toast('Modo jogo ligado — o teclado vai para o jogo. Clique em 🎮 de novo para sair.')}
        else removeEventListener('keydown',keep,true)};
     bg.onclick=()=>setG(!window.__gameMode);
     new MutationObserver(()=>{if(!box.isConnected){removeEventListener('keydown',keep,true);window.__gameMode=false}}).observe(host,{childList:true,subtree:true})}
    // ---- início automático por arquivo (velocidade, ligar/desligar, gravar, testar) ----
    box.querySelector('#fcMask').onclick=()=>flashMaskPanel(host,body,pl,f);
    box.querySelector('#fcMac').onclick=()=>flashPresets(f,id=>playFlash(host.querySelector('#mediaBody'),f,id));
    const gb=box.querySelector('#fcGif'),fpsSel=box.querySelector('#fcFps');let rec=null;
    fpsSel.onchange=()=>{if(+fpsSel.value>=50)toast('FPS alto: usa mais processamento enquanto grava. O arquivo final continua leve.')};
    // Gravação: copia o desenho do jogo quadro a quadro, no tamanho real, SEM quadro preto.
    // O canvas do Ruffle (WebGL) só tem imagem logo depois que ele desenha; fora disso a cópia vem vazia (= o "pisca preto").
    // Por isso: (1) registramos o próximo quadro DEPOIS do callback do Ruffle (setTimeout), (2) conferimos cada cópia e, se vier vazia, repetimos o quadro anterior.
    const stopRec=async()=>{
        const R=rec;if(!R)return;rec=null;clearTimeout(R.to);cancelAnimationFrame(R.raf);gb.textContent='🎬 Gravar banner';gb.classList.remove('p');fpsSel.disabled=false;
        if(R.long){let th=null;try{th=grabFast(200)}catch(e){}R.mr.onstop=()=>{try{const cap={type:'blob',blob:new Blob(R.chunks,{type:'video/webm'}),ms:Math.max(0,(R.t1||0)-(R.t0||0)),w:R.nw,h:R.nh,thumb:th};try{addCap(cap)}catch(x){console.error('miniatura:',x)}blobBanner(f,cap,showHint)}catch(x){console.error('gravação longa:',x);toast('Não consegui abrir a gravação')}};R.mr.stop();return}
        if(R.mr)try{R.mr.stop()}catch(e){}
        const n=R.frames.length;
        if(n<2){if(n)toast('Gravação muito curta — grave por mais tempo');else await falha();return}
        const c0=R.frames[0],delays=[];
        for(let i=0;i<n;i++){const ms=i<n-1?R.ts[i+1]-R.ts[i]:(R.t1-R.t0)/(n-1);delays.push(ms/10)}   // tempo real de cada quadro (centésimos)
        const delay=(R.t1-R.t0)/(n-1)/10;
        const cap={type:'vid',frames:R.frames,w:c0.width,h:c0.height,delay,delays};
        addCap(cap);flashEditor(f,cap,showHint);   // abre o editor direto: gravar = editar
    };
    gb.onclick=()=>{
        if(rec){stopRec();return}
        const cv0=cvOf();if(!cv0){toast('Não achei a imagem do jogo');return}
        try{pl.play()}catch(e){}   // o jogo precisa estar rodando para gravar
        const fps=+fpsSel.value||60,gap=1000/fps-3,nw=cv0.width||cv0.clientWidth,nh=cv0.height||cv0.clientHeight;
        // tamanho: o real do jogo. Só reduz se 10 s inteiros não couberem na memória (nunca abaixo de 60%)
        let k=Math.min(1,REC_SIDE/Math.max(nw,nh));const need=fps*REC_MAXS*nw*k*nh*k*4;if(need>REC_MEM)k=Math.max(.6,k*Math.sqrt(REC_MEM/need));   // tamanho real do jogo; só reduz (nunca abaixo de 60%) se 10 s inteiros não couberem na memória
        const side=Math.round(Math.max(nw,nh)*k);
        const R=rec={frames:[],ts:[],t0:0,t1:0,tl:-1e9,raf:0,to:0,max:Math.max(30,Math.min(fps*REC_MAXS,Math.floor(REC_MEM/(nw*k*nh*k*4)))),side,fps,bl:0,nw,nh};
        gb.textContent='⏹ Parar · 0.0s';gb.classList.add('p');fpsSel.disabled=true;
        R.chunks=[];R.mr=null;   // sem gravar vídeo em paralelo: os quadros guardados têm o tempo real de cada um (a gravação não acelera) e o computador fica livre para manter o fps alto
        const next=()=>{R.to=setTimeout(()=>{if(rec===R)R.raf=requestAnimationFrame(tick)},0)};
        const tick=now=>{
            if(rec!==R)return;
            if(R.long){R.t1=now;gb.textContent='⏹ Parar · '+((now-R.t0)/1000).toFixed(0)+'s';next();return}
            if(now-R.tl>=gap){
                let c=null;try{c=grabFast(R.side)}catch(x){}
                const last=R.frames[R.frames.length-1];
                if(c&&isBlank(c)){c=last||null;if(!last&&++R.bl>240){stopRec();return}}   // cópia vazia: repete o quadro anterior em vez de gravar preto
                if(c){
                    if(!R.frames.length)R.t0=now;
                    R.frames.push(c);R.ts.push(now);R.tl=now;R.t1=now;
                    gb.textContent='⏹ Parar · '+((now-R.t0)/1000).toFixed(1)+'s';
                    if(R.frames.length>=R.max||now-R.t0>=REC_MAXS*1000){toast(now-R.t0>=REC_MAXS*1000?'Limite de '+REC_MAXS+' s — gravação encerrada':'Memória cheia ('+((now-R.t0)/1000).toFixed(1)+' s no tamanho original) — use menos fps para gravar por mais tempo');stopRec();return}
                }
            }
            next();
        };
        R.raf=requestAnimationFrame(tick);
    };
}

// prévia e uso de uma gravação ao vivo (vídeo pronto) como banner do Flash
function blobBanner(f,c,onSaved){
    const url=URL.createObjectURL(c.blob),ov=document.createElement('div');
    ov.style.cssText='position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.82);display:flex;align-items:center;justify-content:center;flex-direction:column;gap:10px;font-size:13px;color:#fff';
    ov.innerHTML=`<video src="${url}" autoplay loop muted playsinline style="max-width:86vw;max-height:68vh;border-radius:10px;background:#000"></video><div class=row style="justify-content:center"><span class=mu>${c.ms?(c.ms/1000).toFixed(1)+' s · ':''}${c.w?c.w+'×'+c.h+' · ':''}${(c.blob.size/1048576).toFixed(1)} MB</span></div><div class=row style="justify-content:center"><button id=bb_c>Fechar</button><button id=bb_e title="Abre o editor para cortar o trecho e enquadrar">✂ Editar / cortar</button><button class=p id=bb_ok>Usar como banner</button></div>`;
    document.body.append(ov);
    const kd=e=>{if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();close()}else if(['ArrowLeft','ArrowRight','p','P',' '].includes(e.key))e.stopImmediatePropagation()};
    const close=()=>{removeEventListener('keydown',kd,true);ov.remove();URL.revokeObjectURL(url)};
    addEventListener('keydown',kd,true);ov.onmousedown=e=>e.stopPropagation();
    ov.querySelector('#bb_c').onclick=close;
    ov.querySelector('#bb_e').onclick=async()=>{const b=ov.querySelector('#bb_e');b.disabled=true;
        try{const cap=await blobToCap(c.blob,p=>{b.textContent='Preparando… '+Math.round(p*100)+'%'});close();flashEditor(f,cap,onSaved)}
        catch(x){console.error('editar gravação:',x);b.disabled=false;b.textContent='✂ Editar / cortar';toast('Não consegui abrir no editor — use "Usar como banner"')}};
    ov.querySelector('#bb_ok').onclick=async()=>{const b=ov.querySelector('#bb_ok');b.disabled=true;b.textContent='Salvando…';
        try{const n=await up(new File([c.blob],'capa.webm',{type:'video/webm'}));f.cover=n;f.coverK='video';save();close();if(typeof renderTab==='function')renderTab();if(onSaved)onSaved();toast('Banner salvo!')}
        catch(x){console.error('banner ao vivo:',x);b.disabled=false;b.textContent='Usar como banner';toast('Não consegui salvar o banner')}};
}

// converte uma gravação em vídeo em quadros (reduz o tamanho se precisar, para caber na memória) e abre no editor
async function blobToCap(blob,onProg){
    const url=URL.createObjectURL(blob),v=document.createElement('video');v.muted=true;v.preload='auto';v.src=url;
    try{
        await new Promise((ok,no)=>{v.onloadedmetadata=ok;v.onerror=()=>no(new Error('vídeo ilegível'))});
        if(!isFinite(v.duration)||!v.duration){await new Promise(r=>{const to=setTimeout(r,4000);v.ontimeupdate=()=>{clearTimeout(to);v.ontimeupdate=null;r()};v.currentTime=1e101})}
        const dur=isFinite(v.duration)?v.duration:0;if(!dur)throw new Error('sem duração');
        const W0=v.videoWidth,H0=v.videoHeight,fps=24,n=Math.max(2,Math.min(360,Math.round(dur*fps)));
        const k=Math.min(1,Math.sqrt(0.9e9/(n*W0*H0*4))),w=Math.max(2,Math.round(W0*k)),h=Math.max(2,Math.round(H0*k));
        const seek=t=>new Promise(r=>{let d=false;const fin=()=>{if(!d){d=true;v.onseeked=null;r()}};v.onseeked=fin;setTimeout(fin,1500);v.currentTime=t});
        const frames=[];
        for(let i=0;i<n;i++){
            await seek(Math.min(dur-0.001,i*dur/n));
            const c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(v,0,0,w,h);frames.push(c);
            if(onProg&&i%4===0)onProg(i/n);
        }
        const delay=dur*100/n;   // centésimos de segundo por quadro: mantém o tempo real mesmo se o vídeo for longo
        return{type:'vid',frames,w,h,delay,delays:frames.map(()=>delay)};
    }finally{URL.revokeObjectURL(url)}
}
function flashEditor(f,cap,onSaved){
    const W=cap.w,H=cap.h,N=cap.frames.length,isGif=(cap.type==='vid'||cap.type==='gif')&&N>1;
    const ov=document.createElement('div');ov.style.cssText='position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.78);display:flex;align-items:center;justify-content:center;font-size:13px';
    const HS='position:absolute;background:#fff;border:1px solid #000;width:13px;height:13px;box-sizing:border-box;';
    ov.innerHTML=`<div style="background:var(--bg,#222);color:var(--tx,#eee);border:1px solid rgba(255,255,255,.15);padding:16px;border-radius:14px;width:min(94vw,780px);max-height:94vh;overflow:auto;display:flex;flex-direction:column;gap:10px">
     <b style="font-size:15px">Editar banner${isGif?' (vídeo)':''}</b>
     <div style="display:flex;justify-content:center"><div id=fe_st style="position:relative;line-height:0;overflow:hidden;user-select:none;touch-action:none;border-radius:6px;background:repeating-conic-gradient(#8883 0 25%,#0000 0 50%) 0 0/16px 16px"><canvas id=fe_cv style="image-rendering:auto;max-width:none;display:block"></canvas>
      <div id=fe_cr style="position:absolute;box-shadow:0 0 0 9999px rgba(0,0,0,.62);outline:2px solid #fff;cursor:move;touch-action:none">
       <i data-h=nw style="${HS}left:0;top:0;cursor:nwse-resize"></i><i data-h=ne style="${HS}right:0;top:0;cursor:nesw-resize"></i><i data-h=sw style="${HS}left:0;bottom:0;cursor:nesw-resize"></i><i data-h=se style="${HS}right:0;bottom:0;cursor:nwse-resize"></i>
       <i data-h=n style="position:absolute;left:16px;right:16px;top:0;height:10px;cursor:ns-resize"></i><i data-h=s style="position:absolute;left:16px;right:16px;bottom:0;height:10px;cursor:ns-resize"></i>
       <i data-h=w style="position:absolute;top:16px;bottom:16px;left:0;width:10px;cursor:ew-resize"></i><i data-h=e style="position:absolute;top:16px;bottom:16px;right:0;width:10px;cursor:ew-resize"></i>
      </div></div></div>
     <div class=mu style="text-align:center;font-size:12px">Arraste a moldura para mover · arraste os cantos e as bordas para redimensionar</div>
     <div class=row style="flex-wrap:wrap;gap:10px;align-items:center">
      <label>Formato <select id=fe_r><option value=free selected>Livre</option><option value=orig>Original</option><option value=1>Quadrado 1:1</option><option value=1.3333>4:3</option><option value=0.75>3:4</option><option value=1.7778>16:9</option><option value=0.5625>9:16</option><option value=3>Faixa larga 3:1</option></select></label>
      <label>Tamanho <select id=fe_s><option value=0 selected>Original (sem reduzir)</option><option value=512>Médio (512)</option><option value=256>Pequeno (256)</option></select></label>
      <label style="flex:1;min-width:150px">Zoom <input id=fe_z type=range min=1 max=6 step=0.02 value=1 style="width:100%"></label>
      <button id=fe_all title="Seleciona a imagem inteira">⤢ Tudo</button>
      <button id=fe_auto title="Acha sozinho onde o jogo está e corta as faixas/bordas vazias em volta">✂ Recorte automático</button>
      <div style="flex-basis:100%;text-align:center"><div class=mu style="font-size:12px;margin-bottom:4px">Resultado (como vai ficar):</div><canvas id=fe_pv style="image-rendering:auto;max-width:none;border-radius:4px;display:inline-block;background:repeating-conic-gradient(#8883 0 25%,#0000 0 50%) 0 0/10px 10px"></canvas></div>
     </div>
     <div id=fe_g style="display:${isGif?'flex':'none'};flex-direction:column;gap:6px;border-top:1px solid #8884;padding-top:8px">
      <div class=row><button id=fe_pl title="Tocar / pausar">⏸</button><input id=fe_fr type=range min=0 max=${N-1} value=0 style="flex:1"><span id=fe_ft class=mu style="min-width:96px;text-align:right"></span></div>
      <div class=row><label style="flex:1">✂ Início <input id=fe_a type=range min=0 max=${N-1} value=0 style="width:100%"></label><label style="flex:1">✂ Fim <input id=fe_b type=range min=0 max=${N-1} value=${N-1} style="width:100%"></label></div>
      <div class=row><span id=fe_rt class=mu style="flex:1"></span><button id=fe_loop title="Procura um trecho que se repete e deixa o vídeo em looping contínuo">🔁 Detectar loop automático</button></div>
      <div id=fe_lp style="display:none;gap:8px;align-items:center;flex-wrap:wrap;padding:8px 10px;border-radius:10px;background:rgba(124,156,255,.16);border:1px solid rgba(124,156,255,.45)"></div>
     </div>
     <div class=row style="justify-content:flex-end;align-items:center;flex-wrap:wrap"><span style="flex:1"></span><button id=fe_c>Cancelar</button><button class=p id=fe_ok>Usar como banner</button></div></div>`;
    document.body.appendChild(ov);
    const $e=s=>ov.querySelector(s),cv=$e('#fe_cv'),st=$e('#fe_st'),cr=$e('#fe_cr'),pv=$e('#fe_pv'),cx=cv.getContext('2d');
    const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
    const DPR=Math.max(1,window.devicePixelRatio||1);
    const sc=Math.min(Math.max(240,Math.min(innerWidth*.94-64,700))/W,Math.max(160,innerHeight*.4)/H,2);
    const CW=Math.round(W*sc),CH=Math.round(H*sc);
    cv.width=Math.round(CW*DPR);cv.height=Math.round(CH*DPR);cv.style.width=CW+'px';cv.style.height=CH+'px';
    cx.imageSmoothingEnabled=true;cx.imageSmoothingQuality='high';
    const MIN=Math.max(8,Math.min(W,H)*.05);
    let box={x:0,y:0,w:W,h:H},fi=0,a=0,b=N-1,playing=isGif,timer=null,drag=null;
    const getR=()=>{const v=$e('#fe_r').value;return v==='free'?0:v==='orig'?W/H:+v};
    const baseMax=R=>R?(W/H>R?{w:H*R,h:H}:{w:W,h:W/R}):{w:W,h:H};
    const fitBox=()=>{box.w=clamp(box.w,1,W);box.h=clamp(box.h,1,H);box.x=clamp(box.x,0,W-box.w);box.y=clamp(box.y,0,H-box.h)};
    const geom=()=>{
        const ms=+$e('#fe_s').value,k=ms?Math.min(1,ms/Math.max(box.w,box.h)):1;
        return{cx:box.x,cy:box.y,cw:box.w,ch:box.h,ow:Math.max(1,Math.round(box.w*k)),oh:Math.max(1,Math.round(box.h*k))};
    };
    // prévia nítida: tamanho na tela no máx. 220×140 (sem ampliar além do tamanho final), desenhada na resolução real do monitor
    const drawPv=()=>{
        const g=geom(),k=Math.min(CW/g.cw,CH/g.ch),pw=Math.max(1,Math.round(g.cw*k)),ph=Math.max(1,Math.round(g.ch*k));
        pv.style.width=pw+'px';pv.style.height=ph+'px';pv.width=Math.round(pw*DPR);pv.height=Math.round(ph*DPR);
        const px=pv.getContext('2d');px.imageSmoothingEnabled=true;px.imageSmoothingQuality='high';
        px.clearRect(0,0,pv.width,pv.height);px.drawImage(cap.frames[fi%N],g.cx,g.cy,g.cw,g.ch,0,0,pv.width,pv.height);
    };
    const drawFrame=()=>{cx.clearRect(0,0,cv.width,cv.height);cx.drawImage(cap.frames[fi%N],0,0,cv.width,cv.height);drawPv()};
    const syncZoom=()=>{const bm=baseMax(getR());$e('#fe_z').value=clamp(bm.w/box.w,1,6)};
    const showBox=()=>{fitBox();cr.style.left=box.x*sc+'px';cr.style.top=box.y*sc+'px';cr.style.width=box.w*sc+'px';cr.style.height=box.h*sc+'px';drawPv()};
    const toImg=e=>{const r=st.getBoundingClientRect();return{x:(e.clientX-r.left)/sc,y:(e.clientY-r.top)/sc}};
    cr.onpointerdown=e=>{if(e.button!==0)return;e.preventDefault();e.stopPropagation();cr.setPointerCapture(e.pointerId);drag={m:e.target.dataset.h||'move',p:toImg(e),b:{...box}}};
    cr.onpointermove=e=>{
        if(!drag)return;const p=toImg(e),m=drag.m,b0=drag.b,R=getR();let nb;
        if(m==='move')nb={x:clamp(b0.x+p.x-drag.p.x,0,W-b0.w),y:clamp(b0.y+p.y-drag.p.y,0,H-b0.h),w:b0.w,h:b0.h};
        else{
            const N_=m.includes('n'),S_=m.includes('s'),W_=m.includes('w'),E_=m.includes('e');
            if(!R){
                let l=b0.x,t=b0.y,r=b0.x+b0.w,bt=b0.y+b0.h;
                if(W_)l=clamp(p.x,0,r-MIN);if(E_)r=clamp(p.x,l+MIN,W);
                if(N_)t=clamp(p.y,0,bt-MIN);if(S_)bt=clamp(p.y,t+MIN,H);
                nb={x:l,y:t,w:r-l,h:bt-t};
            }else if(m.length===2){
                const ax=E_?b0.x:b0.x+b0.w,ay=S_?b0.y:b0.y+b0.h,aw=E_?W-ax:ax,ah=S_?H-ay:ay,mx=Math.min(aw,ah*R);
                const w=clamp(Math.max(Math.abs(p.x-ax),Math.abs(p.y-ay)*R),Math.min(MIN,mx),mx),h=w/R;
                nb={x:E_?ax:ax-w,y:S_?ay:ay-h,w,h};
            }else if(E_||W_){
                const ax=E_?b0.x:b0.x+b0.w,cy=b0.y+b0.h/2,aw=E_?W-ax:ax,mx=Math.min(aw,2*Math.min(cy,H-cy)*R);
                const w=clamp(Math.abs(p.x-ax),Math.min(MIN,mx),mx),h=w/R;nb={x:E_?ax:ax-w,y:cy-h/2,w,h};
            }else{
                const ay=S_?b0.y:b0.y+b0.h,cxx=b0.x+b0.w/2,ah=S_?H-ay:ay,mh=Math.min(ah,2*Math.min(cxx,W-cxx)/R);
                const h=clamp(Math.abs(p.y-ay),Math.min(MIN,mh),mh),w=h*R;nb={x:cxx-w/2,y:S_?ay:ay-h,w,h};
            }
        }
        box=nb;showBox();if(m!=='move')syncZoom();
    };
    cr.onpointerup=cr.onpointercancel=()=>{drag=null};
    $e('#fe_r').onchange=()=>{
        const R=getR();if(R){
            const w=Math.min(box.w,box.h*R),h=w/R,ccx=box.x+box.w/2,ccy=box.y+box.h/2;
            box={x:ccx-w/2,y:ccy-h/2,w,h};
        }
        showBox();syncZoom();
    };
    $e('#fe_s').onchange=drawPv;
    $e('#fe_z').oninput=()=>{
        const bm=baseMax(getR()),z=+$e('#fe_z').value,ccx=box.x+box.w/2,ccy=box.y+box.h/2,w=bm.w/z,h=bm.h/z;
        box={x:ccx-w/2,y:ccy-h/2,w,h};showBox();
    };
    $e('#fe_all').onclick=()=>{
        const R=getR(),bm=baseMax(R);box={x:(W-bm.w)/2,y:(H-bm.h)/2,w:bm.w,h:bm.h};showBox();syncZoom();
    };
    // ----- recorte automático: acha a área do jogo (o que muda ou difere da cor da borda) e corta as faixas em volta -----
    const autoBounds=()=>{
        const t=document.createElement('canvas');t.width=W;t.height=H;const tc=t.getContext('2d',{willReadFrequently:true});
        const S=Math.min(N,24),pick=[...new Set(Array.from({length:S},(_,i)=>Math.round(i*(N-1)/Math.max(1,S-1))))];
        const rowC=new Uint32Array(H),colC=new Uint32Array(W);let bg=null;const TOL=30;
        for(const fi_ of pick){
            tc.clearRect(0,0,W,H);tc.drawImage(cap.frames[fi_],0,0);const d=tc.getImageData(0,0,W,H).data;
            if(!bg){   // cor de fundo = a cor mais comum entre os 4 cantos
                const cs=[0,W-1,(H-1)*W,(H-1)*W+W-1].map(i=>[d[i*4],d[i*4+1],d[i*4+2],d[i*4+3]]);
                const near=(a,b)=>Math.abs(a[0]-b[0])<=TOL&&Math.abs(a[1]-b[1])<=TOL&&Math.abs(a[2]-b[2])<=TOL&&Math.abs(a[3]-b[3])<=TOL;
                bg=cs.map(c=>[c,cs.filter(o=>near(c,o)).length]).sort((x,y)=>y[1]-x[1])[0];
                if(bg[1]<2)return null;bg=bg[0];
            }
            for(let y=0;y<H;y++)for(let x=0;x<W;x++){
                const p=(y*W+x)*4,a=d[p+3];
                const diff=bg[3]<16?a>=16:(Math.abs(d[p]-bg[0])>TOL||Math.abs(d[p+1]-bg[1])>TOL||Math.abs(d[p+2]-bg[2])>TOL||Math.abs(a-bg[3])>TOL);
                if(diff){rowC[y]++;colC[x]++}
            }
        }
        const thrR=Math.max(1,W*pick.length*.004),thrC=Math.max(1,H*pick.length*.004);
        let t0=0,b0=H-1,l0=0,r0=W-1;
        while(t0<H&&rowC[t0]<thrR)t0++;while(b0>t0&&rowC[b0]<thrR)b0--;
        while(l0<W&&colC[l0]<thrC)l0++;while(r0>l0&&colC[r0]<thrC)r0--;
        if(t0>=b0||l0>=r0)return null;
        const bx={x:l0,y:t0,w:r0-l0+1,h:b0-t0+1};
        if(bx.w<W*.15||bx.h<H*.15)return null;            // achou só um pedacinho: não confia
        if(bx.w*bx.h>W*H*.97)return null;                 // não há bordas para cortar
        return bx;
    };
    const doAuto=quiet=>{
        let bx=null;try{bx=autoBounds()}catch(x){console.error('auto-recorte:',x)}
        if(!bx){if(!quiet)toast('Não achei bordas vazias para cortar — a imagem já está encaixada');return false}
        $e('#fe_r').value='free';box=bx;showBox();syncZoom();
        toast(quiet?'✂ Recorte automático aplicado (use ⤢ Tudo para desfazer)':'✂ Recorte automático aplicado');return true;
    };
    $e('#fe_auto').onclick=()=>doAuto(false);
    // ----- GIF: tocar, cortar e achar loop -----
    const dl=Math.max(20,cap.delay*10),delayOf=i=>cap.delays?cap.delays[i]:cap.delay;
    const lab=()=>{
        $e('#fe_ft').textContent='quadro '+(fi+1)+'/'+N;
        const n=b-a+1;$e('#fe_rt').textContent='Trecho: quadros '+(a+1)+'–'+(b+1)+' · '+n+' de '+N+' ('+(n*cap.delay/100).toFixed(1)+'s de '+(N*cap.delay/100).toFixed(1)+'s)';
    };
    // reprodução pelo relógio: a velocidade é exatamente a gravada (setTimeout em sequência atrasava um pouco a cada quadro)
    let pt0=0,pbase=0,praf=0;
    const tick=()=>{
        cancelAnimationFrame(praf);if(!playing)return;
        const ds=[];let tot=0;for(let i=a;i<=b;i++){const d=Math.max(8,delayOf(i)*10);ds.push(d);tot+=d}
        let t=(performance.now()-pt0+pbase)%tot,k=a;for(let i=0;i<ds.length;i++){if(t<ds[i]){k=a+i;break}t-=ds[i]}
        if(k!==fi){fi=k;drawFrame();$e('#fe_fr').value=fi;lab()}
        praf=requestAnimationFrame(tick);
    };
    const setPlay=v=>{
        if(v&&!playing){let off=0;for(let i=a;i<Math.min(fi,b+1);i++)off+=Math.max(8,delayOf(i)*10);pt0=performance.now();pbase=off}
        playing=v;$e('#fe_pl').textContent=v?'⏸':'▶';cancelAnimationFrame(praf);clearTimeout(timer);if(v)praf=requestAnimationFrame(tick)};
    const setRange=(na,nb_)=>{a=clamp(na,0,N-1);b=clamp(nb_,0,N-1);if(b<=a)b=Math.min(N-1,a+1);if(b<=a)a=b-1;$e('#fe_a').value=a;$e('#fe_b').value=b;if(fi<a||fi>b){fi=a;drawFrame();$e('#fe_fr').value=fi}lab()};
    let pending=null;                       // sugestão de loop em análise
    const closeLoop=()=>{pending=null;$e('#fe_lp').style.display='none'};
    if(isGif){
        $e('#fe_pl').onclick=()=>setPlay(!playing);
        $e('#fe_fr').oninput=()=>{setPlay(false);fi=+$e('#fe_fr').value;drawFrame();lab()};
        $e('#fe_a').oninput=()=>{closeLoop();setRange(+$e('#fe_a').value,b)};
        $e('#fe_b').oninput=()=>{closeLoop();setRange(a,+$e('#fe_b').value)};
        $e('#fe_loop').onclick=async()=>{
            const bt=$e('#fe_loop');bt.disabled=true;bt.textContent='Procurando…';await new Promise(r=>setTimeout(r,40));
            let res=[];
            try{
                const t=document.createElement('canvas');t.width=32;t.height=24;const tc=t.getContext('2d',{willReadFrequently:true});tc.imageSmoothingQuality='high';
                const sigs=cap.frames.map(c=>{tc.clearRect(0,0,32,24);tc.fillStyle='#fff';tc.fillRect(0,0,32,24);tc.drawImage(c,0,0,32,24);const d=tc.getImageData(0,0,32,24).data,o=new Uint8Array(32*24*3);for(let i=0,k=0;i<d.length;i+=4){o[k++]=d[i];o[k++]=d[i+1];o[k++]=d[i+2]}return o});
                res=gifFindLoops(sigs,dl,1);
            }catch(x){console.error('loop:',x)}
            bt.disabled=false;bt.textContent='🔁 Detectar loop automático';
            const lp=$e('#fe_lp');lp.style.display='flex';
            if(!res.length){lp.innerHTML='<span style="flex:1">Não achei um trecho que se repita. Grave por mais tempo (pelo menos duas voltas da animação) e tente de novo.</span><button id=lp_x>Ok</button>';$e('#lp_x').onclick=closeLoop;return}
            pending={res,k:0,prev:{a,b}};
            const show=()=>{
                const r=pending.res[pending.k],n=r.b-r.a+1;
                setRange(r.a,r.b);fi=r.a;drawFrame();setPlay(true);
                lp.innerHTML=`<span style="flex:1">🔁 Loop ${r.q==='fraca'?'fraco (pode ter um pulinho na emenda)':'encontrado'}: <b>${(n*cap.delay/100).toFixed(1)}s</b> (quadros ${r.a+1}–${r.b+1}) · emenda <b>${r.q}</b>. Veja a prévia rodando acima.</span>${pending.res.length>1?`<button id=lp_n>Outra sugestão (${pending.k+1}/${pending.res.length})</button>`:''}<button class=p id=lp_ok>Usar este trecho</button><button id=lp_no>Descartar</button>`;
                const nx=$e('#lp_n');if(nx)nx.onclick=()=>{pending.k=(pending.k+1)%pending.res.length;show()};
                $e('#lp_ok').onclick=()=>{closeLoop();toast('Trecho aplicado — ao salvar, só ele vira o banner')};
                $e('#lp_no').onclick=()=>{const p0=pending.prev;closeLoop();setRange(p0.a,p0.b)};
            };
            show();
        };
        lab();setPlay(true);
    }
    drawFrame();showBox();
    setTimeout(()=>doAuto(true),30);                     // já abre com o encaixe automático, se encontrar
    const kd=e=>{
        if(e.key==='Escape'){e.stopImmediatePropagation();e.preventDefault();close()}
        else if(['ArrowLeft','ArrowRight','p','P',' '].includes(e.key))e.stopImmediatePropagation();   // não deixa o visualizador atrás reagir
    };
    const close=()=>{clearTimeout(timer);cancelAnimationFrame(praf);removeEventListener('keydown',kd,true);ov.remove()};
    addEventListener('keydown',kd,true);
    $e('#fe_c').onclick=close;ov.onmousedown=e=>{e.stopPropagation()};
    $e('#fe_ok').onclick=async()=>{
        const bt=$e('#fe_ok');bt.disabled=true;bt.textContent='Salvando…';setPlay(false);await new Promise(r=>setTimeout(r,40));
        try{
            const g=geom(),oc=document.createElement('canvas');oc.width=g.ow;oc.height=g.oh;const x=oc.getContext('2d',{willReadFrequently:true});let blob,name;
            let vid=false;
            if(isGif){
                const n2=b-a+1,fpsE=Math.max(5,Math.min(60,Math.round(1000/Math.max(12,delayOf(a)*10))));
                const r=await videoEncode((x2,i,w2,h2)=>{x2.drawImage(cap.frames[a+i],g.cx,g.cy,g.cw,g.ch,0,0,w2,h2)},n2,g.ow,g.oh,i=>delayOf(a+i)*10,fpsE,p=>{bt.textContent='Salvando… '+Math.round(p*100)+'%'});
                blob=r.blob;name='capa.'+r.ext;vid=true;
            }else{x.drawImage(cap.frames[0],g.cx,g.cy,g.cw,g.ch,0,0,g.ow,g.oh);blob=await new Promise(r=>oc.toBlob(r,'image/png'));name='capa.png'}
            const n=await up(new File([blob],name,{type:blob.type}));f.cover=n;if(vid)f.coverK='video';else delete f.coverK;save();close();
            if(typeof renderTab==='function')renderTab();if(onSaved)onSaved();toast('Banner salvo!');
        }catch(x){console.error('capa flash:',x);bt.disabled=false;bt.textContent='Usar como banner';toast('Não consegui salvar o banner')}
    };
}

const openP=b=>fetch('api/open?t='+TK,{method:'POST',body:JSON.stringify(b)}).then(r=>r.json()).then(r=>{if(!r.ok)alert('Não consegui abrir.')});

function openVideoModal(src){
    const m=modal(`<h3>🎬 Vídeo</h3><video src="${src}" controls autoplay style="width:100%;max-height:70vh;border-radius:10px"></video><div class=row style="margin-top:10px;justify-content:flex-end"><button id=vx>Fechar</button></div>`);
    $('#vx',m).onclick=()=>m.close();
}

/* cor dos botões do visualizador conforme o que está atrás deles
   Mede a luminosidade MÉDIA de toda a área de cada botão (não 1 pixel), trata o que está fora da imagem como fundo escuro,
   inclui o seletor de fps e usa histerese para não ficar piscando quando a imagem se mexe. */
(()=>{const SW=24,SH=8,c=document.createElement('canvas');c.width=SW;c.height=SH;const x=c.getContext('2d',{willReadFrequently:true});
const st=document.createElement('style');st.textContent='.md .ctr-l{color:#111!important;background:rgba(255,255,255,.82)!important;border-color:rgba(0,0,0,.25)!important}.md .ctr-d{color:#fff!important;background:rgba(0,0,0,.62)!important;border-color:rgba(255,255,255,.2)!important}.md select.ctr-l option{color:#111;background:#fff}.md select.ctr-d option{color:#fff;background:#222}';document.head.appendChild(st);
const tick=()=>{document.querySelectorAll('.md').forEach(md=>{const body=md.querySelector('#mediaBody');if(!body)return;
    const el=body.querySelector('img,video,ruffle-player');if(!el)return;const src=el.shadowRoot?el.shadowRoot.querySelector('canvas'):el;if(!src)return;
    const r=src.getBoundingClientRect(),w=src.naturalWidth||src.videoWidth||src.width,h=src.naturalHeight||src.videoHeight||src.height;if(!w||!h)return;
    const isCv=src.tagName==='CANVAS',k=Math.min(r.width/w,r.height/h),cw=isCv?r.width:w*k,ch=isCv?r.height:h*k,L=isCv?r.left:r.left+(r.width-cw)/2,T=isCv?r.top:r.top+(r.height-ch)/2,kx=cw/w,ky=ch/h;
    md.querySelectorAll('button,select').forEach(b=>{const q=b.getBoundingClientRect();if(!q.width||!q.height)return;
        const ix0=Math.max(q.left,L),iy0=Math.max(q.top,T),ix1=Math.min(q.right,L+cw),iy1=Math.min(q.bottom,T+ch);
        let lum=0;   // fora da imagem = fundo escuro do visualizador
        if(ix1>ix0+1&&iy1>iy0+1){
            try{x.clearRect(0,0,SW,SH);
                x.drawImage(src,(ix0-L)/kx,(iy0-T)/ky,(ix1-ix0)/kx,(iy1-iy0)/ky,(ix0-q.left)/q.width*SW,(iy0-q.top)/q.height*SH,(ix1-ix0)/q.width*SW,(iy1-iy0)/q.height*SH);
                const d=x.getImageData(0,0,SW,SH).data;let s=0,a=0;
                for(let i=0;i<d.length;i+=4){const al=d[i+3]/255;a+=al;s+=(.299*d[i]+.587*d[i+1]+.114*d[i+2])*al}   // transparente conta como escuro
                if(a<1&&isCv)return;   // o canvas do Flash veio vazio neste instante: mantém a cor de antes
                lum=s/(SW*SH)/255;
            }catch(e){return}
        }
        const was=b.classList.contains('ctr-l'),light=was?lum>.5:lum>.6;
        if(!b.classList.contains('ctr-l')&&!b.classList.contains('ctr-d')||was!==light){b.classList.toggle('ctr-l',light);b.classList.toggle('ctr-d',!light)}})})};
setInterval(()=>requestAnimationFrame(()=>tick()),150)})();
