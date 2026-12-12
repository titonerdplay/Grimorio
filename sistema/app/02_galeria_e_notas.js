/* ---------- galeria: animar só ao passar o mouse (opção D.cfg.galHover) ---------- */
function galHover(root){
    if(!root)return;const on=!!(D&&D.cfg&&D.cfg.galHover);
    if(!root.__hov){root.__hov=1;
        const set=(card,play)=>{if(!card||!D.cfg.galHover)return;
            card.querySelectorAll('.tb video').forEach(v=>{try{if(play)v.play().catch(()=>{});else{v.pause();try{v.currentTime=0}catch(x){}}/* igual ao GIF: volta ao início */}catch(e){}});
            card.querySelectorAll('.tb img[data-anim]').forEach(im=>{const t=play?im.dataset.anim:(im.dataset.still||im.dataset.anim);if(im.getAttribute('src')!==t)im.src=t});};
        root.addEventListener('mouseover',e=>{const c=e.target.closest&&e.target.closest('.card');if(c&&!(e.relatedTarget&&c.contains(e.relatedTarget)))set(c,true)});
        root.addEventListener('mouseout',e=>{const c=e.target.closest&&e.target.closest('.card');if(c&&!(e.relatedTarget&&c.contains(e.relatedTarget)))set(c,false)});
    }
    root.querySelectorAll('.tb video').forEach(v=>{try{if(on)v.pause();else if(v.classList.contains('cvid'))v.play().catch(()=>{})}catch(e){}});
    root.querySelectorAll('.tb img').forEach(im=>{
        const a=im.dataset.anim||im.getAttribute('src')||'';
        if(!/\.(gif|apng|webp)(\?|#|$)/i.test(a))return;
        im.dataset.anim=a;
        if(!on){if(im.getAttribute('src')!==a)im.src=a;return}
        if(im.dataset.still){if(im.getAttribute('src')!==im.dataset.still)im.src=im.dataset.still;return}
        const mk=()=>{try{const k=Math.min(1,420/Math.max(im.naturalWidth,im.naturalHeight)),cv=document.createElement('canvas');cv.width=Math.max(1,Math.round(im.naturalWidth*k));cv.height=Math.max(1,Math.round(im.naturalHeight*k));cv.getContext('2d').drawImage(im,0,0,cv.width,cv.height);im.dataset.still=cv.toDataURL('image/png');if(D.cfg.galHover&&!im.matches(':hover')&&!(im.closest('.card')&&im.closest('.card').matches(':hover')))im.src=im.dataset.still}catch(e){}};
        im.complete&&im.naturalWidth?mk():im.addEventListener('load',mk,{once:true});
    });
}
/* ---------- GALERIA ---------- */
function chooseStore(n){return new Promise(res=>{const m=modal(`<h3>Como guardar ${n>1?n+' arquivos':'este arquivo'}?</h3><p class=mu>Portátil: copia para dentro do programa (vai junto no HD). Caminho: só aponta para o arquivo no computador.</p><div class=row><button class=p id=cs1>📦 Portátil (copiar)</button><button id=cs2>🔗 Só o caminho no PC</button></div>`);$('#cs1',m).onclick=()=>{res('copy');m.close()};$('#cs2',m).onclick=()=>{res('path');m.close()};m.onclose=()=>res(null)})}
/* ---------- menu do botão direito: nunca fica cortado no canto da tela ---------- */
(function(){
    if(typeof ctxMenu!=='function'||ctxMenu.__fit)return;
    const orig=ctxMenu;
    const fit=el=>{
        if(!el||!el.getBoundingClientRect)return;
        const M=6,r=el.getBoundingClientRect();if(!r.width)return;
        const cs=getComputedStyle(el);if(cs.position!=='fixed'&&cs.position!=='absolute')return;
        if(r.height>innerHeight-M*2){el.style.maxHeight=(innerHeight-M*2)+'px';el.style.overflowY='auto'}
        const r2=el.getBoundingClientRect();
        let L=r2.left,T=r2.top;
        if(r2.right>innerWidth-M)L=Math.max(M,innerWidth-r2.width-M);
        if(r2.bottom>innerHeight-M)T=Math.max(M,innerHeight-r2.height-M);
        if(L<M)L=M;if(T<M)T=M;
        if(L!==r2.left||T!==r2.top){const dx=L-r2.left,dy=T-r2.top;el.style.left=(parseFloat(cs.left)||r2.left)+dx+'px';el.style.top=(parseFloat(cs.top)||r2.top)+dy+'px';el.style.right='auto';el.style.bottom='auto'}
    };
    const wrapped=function(){
        const before=new Set(document.body.children);
        const res=orig.apply(this,arguments);
        const fresh=[...document.body.children].filter(x=>!before.has(x));
        const go=()=>fresh.forEach(fit);go();requestAnimationFrame(go);
        return res;
    };
    wrapped.__fit=true;
    try{ctxMenu=wrapped}catch(e){try{window.ctxMenu=wrapped}catch(x){}}
})();

/* ---------- importar arquivos arrastados: escolher Portátil / Só o caminho e tags, arquivo por arquivo ---------- */
// caminhos reais dos arquivos soltos (o núcleo em Python é quem sabe; o navegador não informa)
async function dropPaths(files,t0){
    const out=new Map(),need=[...files].filter(f=>!f.pywebviewFullPath);
    [...files].forEach(f=>{if(f.pywebviewFullPath)out.set(f,f.pywebviewFullPath)});
    if(!need.length)return out;
    for(let k=0;k<12;k++){
        try{
            const r=await(await fetch('api/droppaths?t='+TK)).json();
            if(r&&r.paths&&r.t*1000>=t0-3000){
                const left=[...r.paths];
                need.forEach(f=>{const i=left.findIndex(p=>p.split(/[\\/]/).pop()===f.name);if(i>=0){out.set(f,left[i]);left.splice(i,1)}});
                break;
            }
        }catch(e){}
        await new Promise(r=>setTimeout(r,100));
    }
    return out;
}
function importDialog(files,paths,startTags){
    return new Promise(res=>{
        const L=[...files].map((f,i)=>{const k=KIND(f.name),p=paths.get(f)||null;return{i,f,k,p,mode:p?(D.cfg.dropMode||'copy'):'copy',title:f.name.replace(/\.\w+$/,''),tags:new Set(startTags||[]),url:(k==='img'||k==='video')?URL.createObjectURL(f):null}});
        const picked=new Set();
        const m=modal(`<h3>Adicionar ${L.length>1?L.length+' arquivos':'arquivo'}</h3>
          <p class=mu style="margin:0 0 6px;font-size:12px">📦 <b>Portátil</b>: copia para dentro do programa (vai junto no HD). 🔗 <b>Só o caminho</b>: só aponta para o arquivo no PC (não ocupa espaço; se mover/apagar o original, deixa de abrir).<br>Clique nas miniaturas para escolher quais mudar (Ctrl/Shift = vários). Sem nenhuma escolhida, os botões valem para todas.</p>
          <div class=row style="flex-wrap:wrap;gap:6px;align-items:center"><button id=im_cp>📦 Portátil</button><button id=im_pt>🔗 Só o caminho</button><button id=im_all>☑ Todas</button><button id=im_none>Nenhuma</button><span class=mu id=im_sel style="font-size:12px"></span></div>
          <div style="margin:6px 0 2px;font-size:12px" class=mu>🏷 Tags (clique para pôr/tirar nas escolhidas):</div><div class=chips id=im_tg></div><input id=im_tn placeholder="＋ nova tag (Enter)" style="margin-top:4px">
          <div id=im_gr style="display:grid;grid-template-columns:repeat(auto-fill,minmax(118px,1fr));gap:8px;max-height:46vh;overflow:auto;margin-top:8px;padding:2px"></div>
          <div class=row style="justify-content:flex-end;margin-top:8px"><button id=im_c>Cancelar</button><button class=p id=im_ok>Adicionar</button></div>`);
        const box=m.querySelector('#im_gr').closest('.md>*')||m.firstElementChild;if(box&&box.style)box.style.width='min(860px,94vw)';
        const q=s=>m.querySelector(s),target=()=>picked.size?L.filter(x=>picked.has(x.i)):L;
        let last=null,done=false;
        const draw=()=>{
            q('#im_gr').innerHTML=L.map(x=>`<div data-i=${x.i} style="position:relative;border-radius:10px;overflow:hidden;cursor:pointer;background:#0003;outline:${picked.has(x.i)?'3px solid var(--ac,#7c9cff)':'1px solid #8884'}">
                <div style="height:84px;display:flex;align-items:center;justify-content:center;background:#0005">${x.url?(x.k==='video'?`<video src="${x.url}" muted style="width:100%;height:100%;object-fit:cover"></video>`:`<img src="${x.url}" style="width:100%;height:100%;object-fit:cover" draggable=false>`):`<span style="font-size:30px">${ico(x.k)}</span>`}</div>
                <span style="position:absolute;left:4px;top:4px;font-size:11px;padding:1px 6px;border-radius:6px;background:#000c;color:#fff">${x.mode==='path'?'🔗 caminho':'📦 portátil'}</span>
                <div style="padding:4px 6px;font-size:11px;line-height:1.25"><div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis" title="${E(x.p||x.f.name)}">${E(x.f.name)}</div><div class=mu style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${[...x.tags].map(t=>'#'+E(t)).join(' ')||'sem tags'}</div></div></div>`).join('');
            const T=target(),noPath=T.every(x=>!x.p);
            q('#im_pt').disabled=noPath;q('#im_pt').title=noPath?'O programa não recebeu o caminho deste(s) arquivo(s) no PC — use “🔗 Vincular do PC”':'';
            q('#im_sel').textContent=picked.size?picked.size+' escolhida(s)':'(valendo para todas)';
            q('#im_tg').innerHTML=D.tags.map(t=>{const n=T.filter(x=>x.tags.has(t)).length;return `<span class="chip ${n===T.length&&n?'on':''}" data-t="${E(t)}" style="${n&&n<T.length?'opacity:.75;outline:1px dashed currentColor':''}">#${E(t)}</span>`}).join('')||'<span class=mu>Nenhuma tag ainda — crie abaixo.</span>';
        };
        draw();
        q('#im_gr').onclick=e=>{
            const t=e.target.closest('[data-i]');if(!t)return;const i=+t.dataset.i;
            if(e.shiftKey&&last!=null){const [a,b]=last<i?[last,i]:[i,last];if(!(e.ctrlKey||e.metaKey))picked.clear();for(let k=a;k<=b;k++)picked.add(k)}
            else if(e.ctrlKey||e.metaKey){picked.has(i)?picked.delete(i):picked.add(i);last=i}
            else{if(picked.size===1&&picked.has(i))picked.clear();else{picked.clear();picked.add(i)}last=i}
            draw();
        };
        q('#im_tg').onclick=e=>{const c=e.target.closest('[data-t]');if(!c)return;const t=c.dataset.t,T=target(),all=T.every(x=>x.tags.has(t));T.forEach(x=>all?x.tags.delete(t):x.tags.add(t));draw()};
        q('#im_tn').onkeydown=e=>{if(e.key!=='Enter')return;const n=e.target.value.trim().replace(/^#/,'');if(!n)return;if(!D.tags.includes(n)){D.tags.push(n);save();tagBarRefresh()}target().forEach(x=>x.tags.add(n));e.target.value='';draw()};
        q('#im_cp').onclick=()=>{target().forEach(x=>x.mode='copy');draw()};
        q('#im_pt').onclick=()=>{target().forEach(x=>{if(x.p)x.mode='path'});draw()};
        q('#im_all').onclick=()=>{L.forEach(x=>picked.add(x.i));draw()};
        q('#im_none').onclick=()=>{picked.clear();draw()};
        const fin=v=>{if(done)return;done=true;L.forEach(x=>{if(x.url)setTimeout(()=>URL.revokeObjectURL(x.url),5000)});res(v)};
        q('#im_c').onclick=()=>{fin(null);m.close()};
        q('#im_ok').onclick=()=>{const modes=L.map(x=>x.mode);if(modes.length&&modes.every(v=>v===modes[0])&&L.some(x=>x.p)){D.cfg.dropMode=modes[0]}fin(L);m.close()};
        const oc=m.onclose;m.onclose=()=>{if(oc)oc();fin(null)};
    });
}
/* --- miniaturas com a PROPORÇÃO REAL do arquivo (quadrada só quando não há imagem) --- */
(function(){
    if(document.getElementById('galAR'))return;
    const st=document.createElement('style');st.id='galAR';
    st.textContent=`:is(#cards,#gpk).gal2{display:flex!important;flex-wrap:wrap;gap:12px;align-items:flex-start}
:is(#cards,#gpk).gal2>p{flex:1 0 100%}
:is(#cards,#gpk).gal2 .card{flex:0 0 auto;max-width:100%;width:calc(var(--gs,200px)*var(--sq,1))}
:is(#cards,#gpk).gal2 .card .tb{position:relative;aspect-ratio:var(--ar,1)!important;height:auto!important;padding-top:0!important;padding-bottom:0!important}
:is(#cards,#gpk).gal2 .card .tb>img,:is(#cards,#gpk).gal2 .card .tb>video{position:absolute;inset:0;width:100%;height:100%;object-fit:contain;display:block}
:is(#cards,#gpk).gal2 .card.nm{width:calc(var(--gs,200px)*.72)}
:is(#cards,#gpk).gal2 .card.nm .tb{aspect-ratio:1.9!important;border-bottom:2px dashed var(--ac,#7a7);overflow:hidden}
:is(#cards,#gpk).gal2 .card.fv{box-shadow:0 0 0 2px #e6b94a,0 0 12px rgba(230,185,74,.35)}
/* hover limpo: sem vidro fosco/transform/filtro por cartão (causavam o retângulo claro recortado em cartões vizinhos) */
:is(#cards,#gpk).gal2 .card,:is(#cards,#gpk).gal2 .card:hover{backdrop-filter:none!important;-webkit-backdrop-filter:none!important;transform:none!important;filter:none!important;will-change:auto!important;transition:box-shadow .18s ease,border-color .18s ease!important}
:is(#cards,#gpk).gal2 .card::before,:is(#cards,#gpk).gal2 .card::after,:is(#cards,#gpk).gal2 .card .tb::before,:is(#cards,#gpk).gal2 .card .tb::after{display:none!important}
:is(#cards,#gpk).gal2 .card:hover:not(.fv):not(.sel){box-shadow:0 0 0 2px var(--ac,#7ddc9a)}
:is(#cards,#gpk).gal2 .card .tb>img,:is(#cards,#gpk).gal2 .card .tb>video{filter:none!important;opacity:1!important;transform:none!important}`;
    document.head.appendChild(st);
})();
// capa de Flash (botão "Usar este quadro como capa") tem prioridade quando o item só tem Flash
function thumbG(i){
    const fs=i.files||[],fl=fs.find(f=>f.k==='flash'&&f.cover);
    if(fl&&!fs.some(f=>['img','video','kra'].includes(f.k))){
        if(fl.coverK==='video')return `<video class=cvid src="${srcOf({n:fl.cover,o:'capa.webm',k:'video'})}" autoplay loop muted playsinline disablepictureinpicture></video>`;   // banner em "vídeo disfarçado de GIF"
        return `<img src="${srcOf({n:fl.cover,o:'capa.png',k:'img'})}" draggable=false>`;
    }
    return thumb(i);
}
// mede a imagem/vídeo de cada cartão e guarda a proporção (limitada entre 1:2 e 2,5:1); sem mídia = cartão compacto
function fitThumbs(root){
    const clamp=r=>Math.max(.2,Math.min(6,r));
    root.querySelectorAll('.card[data-id]').forEach(k=>{
        const tb=k.querySelector('.tb');if(!tb)return;
        const it=(D.items||[]).find(x=>x.id===k.dataset.id);if(!it)return;
        const el=tb.querySelector('img,video');
        if(!el){if(!tb.querySelector('.flashThumb'))k.classList.add('nm');k.__ar=tb.querySelector('.flashThumb')?(it.ar||4/3):.8;return}
        const apply=r=>{k.__ar=r;if(root.__relayout)root.__relayout()};
        k.__ar=it.ar||1;
        const set=(w,h)=>{if(!w||!h)return;const r=+clamp(w/h).toFixed(3);
            if(k.__ar!==r)apply(r);
            if(it.ar!==r){it.ar=r;clearTimeout(fitThumbs.t);fitThumbs.t=setTimeout(()=>save(),800)}};
        if(el.tagName==='VIDEO'){if(el.videoWidth)set(el.videoWidth,el.videoHeight);else el.addEventListener('loadedmetadata',()=>set(el.videoWidth,el.videoHeight),{once:true})}
        else{if(el.complete&&el.naturalWidth)set(el.naturalWidth,el.naturalHeight);else el.addEventListener('load',()=>set(el.naturalWidth,el.naturalHeight),{once:true})}
    });
}
/* ---------- GALERIA: encaixe em LINHAS JUSTIFICADAS (tipo Google Fotos) ----------
   Cada cartão mantém a PROPORÇÃO REAL da imagem (paisagem fica larga, retrato fica estreito)
   e cada linha é esticada para ocupar a largura toda — sem buracos dos lados.
   O controle de tamanho (P/M/G/GG, barrinha, Ctrl+roda) define a altura-alvo das linhas.
   Estilos inline com !important vencem o CSS do programa. */
function packGal(c){
    if(!c)return;
    const gap=12,I=(el,p,v)=>el.style.setProperty(p,v,'important');
    if(c.__ro){try{c.__ro.disconnect()}catch(e){}}
    if(c.__rz)removeEventListener('resize',c.__rz);
    const kids=()=>[...c.children].filter(k=>k.classList&&k.classList.contains('card'));
    const prep=k=>{
        ['margin:0','box-sizing:border-box','height:auto','min-height:0','max-height:none','max-width:none','min-width:0','flex:none','aspect-ratio:auto','float:none'].forEach(s=>{const [p,v]=s.split(':');I(k,p,v)});
        I(k,'position','absolute');
        const tb=k.querySelector('.tb');
        if(tb){
            I(tb,'position','relative');I(tb,'width','100%');I(tb,'aspect-ratio','auto');I(tb,'max-height','none');I(tb,'min-height','0');
            I(tb,'padding-top','0');I(tb,'padding-bottom','0');I(tb,'overflow','hidden');
            tb.querySelectorAll(':scope>img,:scope>video,:scope>canvas').forEach(m=>{I(m,'position','absolute');I(m,'inset','0');I(m,'width','100%');I(m,'height','100%');I(m,'max-height','none');I(m,'max-width','none');I(m,'display','block');I(m,'object-fit','contain')});
        }
    };
    I(c,'display','block');I(c,'position','relative');I(c,'grid-template-columns','none');
    let lastW=-1,raf=0;
    const arOf=k=>{const r=k.__ar||(k.dataset.folder?1:+((byId(k.dataset.id)||{}).ar)||1);return Math.max(.2,Math.min(6,r))};
    const layout=()=>{
        const ks=kids();if(!ks.length){I(c,'height','auto');return}
        const W=c.clientWidth;if(!W)return;lastW=W;
        const h0=Math.max(60,(D.cfg&&D.cfg.galSize)||200);
        // 1) monta as linhas: decide se o próximo item entra ou começa linha nova (o que deixar a altura mais perto do alvo)
        const rows=[];let row=[],sum=0;
        const hOf=(s,n)=>(W-gap*(n-1))/s;
        ks.forEach(k=>{
            const a=arOf(k);
            if(row.length){
                const hWith=hOf(sum+a,row.length+1);
                if(hWith<h0){
                    const hWithout=hOf(sum,row.length);
                    if(Math.abs(hWithout-h0)<=Math.abs(hWith-h0)){rows.push({ks:row,h:hWithout});row=[k];sum=a;return}
                    row.push(k);sum+=a;rows.push({ks:row,h:hWith});row=[];sum=0;return;
                }
            }
            row.push(k);sum+=a;
        });
        if(row.length)rows.push({ks:row,h:Math.min(h0,hOf(sum,row.length)),last:true});
        // 2) larguras e alturas das miniaturas
        rows.forEach(r=>{
            let x=0;r.h=Math.min(r.h,h0*1.5);
            r.ks.forEach((k,n)=>{
                let w=arOf(k)*r.h;
                if(!r.last&&n===r.ks.length-1)w=Math.max(20,W-x);     // último da linha absorve o arredondamento
                w=Math.min(w,W);
                I(k,'width',w+'px');I(k,'left',x+'px');k.__x=x;x+=w+gap;
                const tb=k.querySelector('.tb');if(tb)I(tb,'height',r.h+'px');
            });
        });
        // 3) posição vertical (a linha tem a altura do cartão mais alto, por causa do título/tags)
        let y=0;
        rows.forEach(r=>{const hs=r.ks.map(k=>k.offsetHeight);r.ks.forEach(k=>I(k,'top',y+'px'));y+=Math.max(...hs)+gap});
        I(c,'height',Math.max(0,y-gap)+'px');
    };
    const sched=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(layout)};
    c.__relayout=sched;
    kids().forEach(prep);layout();
    if(typeof ResizeObserver==='function'){
        const ro=c.__ro=new ResizeObserver(()=>{if(c.clientWidth!==lastW)sched()});
        ro.observe(c);
    }
    c.__rz=()=>{if(!c.isConnected){removeEventListener('resize',c.__rz);return}sched()};addEventListener('resize',c.__rz);
    c.querySelectorAll('img,video').forEach(m=>{m.addEventListener('load',sched,{once:true});m.addEventListener('loadedmetadata',sched,{once:true})});
    setTimeout(sched,300);setTimeout(sched,1200);
}

function vGal(m){
    const C=D.cfg;C.galSize=C.galSize||200;D.pastas=D.pastas||[];
    const G=window.__gal=window.__gal||{pasta:null,mode:false,last:null,fav:false};
    m.innerHTML=`<h2>Galeria</h2>${filterBar()}
     <div class=bar id=bulkbar style="display:none"><b id=bulkc>0</b>&nbsp;selecionado(s)&nbsp;<button id=bulkAll>Todos</button><button id=bulkFav>★ Favoritar</button><button id=bulkTag>🏷 Tag</button><button id=bulkFold>📁 Pasta</button><button id=bulkDel>Excluir</button><button id=bulkClear>Limpar</button></div>
     <div class=bar><button id=nf class=p>+ Foto/vídeo</button><button id=na title="Adiciona um arquivo que continua no seu PC, sem copiar para dentro do programa (não ocupa espaço aqui). Se você mover ou apagar o original, ele deixa de abrir.">🔗 Vincular do PC</button><button id=nfold>📁 Nova pasta</button><button id=hidemp title="Esconde da galeria as pastas que não têm nenhum arquivo">${C.ocultaVazias?'👁 Mostrar pastas vazias':'🙈 Ocultar pastas vazias'}</button><button id=showarq title="Mostra, embaixo do título de cada item, o nome dos arquivos que ele contém (sem o caminho). Por padrão fica escondido.">${C.galArq?'📄 Ocultar nomes dos arquivos':'📄 Mostrar nomes dos arquivos'}</button><button id=selmode class="${G.mode?'p':''}">☑ Seleção</button><button id=favf class="${G.fav?'p':''}">★ Favoritos</button><span class=grow></span><button id=hovplay title="Ligado: GIFs e vídeos de banner ficam parados e só se mexem quando você passa o mouse em cima (menos poluição e menos peso). Desligado: tudo se mexe o tempo todo." class="${C.galHover?'p':''}">${C.galHover?'▶ Animar só com o mouse: LIGADO':'▶ Animar só com o mouse: desligado'}</button><span class=mu>Tamanho</span>${[['P',120],['M',200],['G',300],['GG',440]].map(([l,v])=>`<button data-sz=${v} class="${C.galSize===v?'p':''}">${l}</button>`).join('')}<input type=range id=gsz min=90 max=520 value=${C.galSize} style="width:110px"></div>
     <div id=crumb></div><div id=cards class=gal2></div>`;
    wireFilter(cards);
    const c=$('#cards');let vis=[];
    const inFolder=id=>D.pastas.some(p=>p.ids.includes(id));
    const updBulk=()=>{const b=$('#bulkbar');if(!b)return;if(sel.size){b.style.display='';$('#bulkc').textContent=sel.size}else b.style.display='none'};
    const paint=()=>{$$('.card[data-id]',c).forEach(k=>k.classList.toggle('sel',sel.has(k.dataset.id)));updBulk()};
    function cards(){
        let L=filtItems('foto');if(G.fav)L=L.filter(i=>i.fav);
        const filtering=F.inc.size||F.exc.size||F.ext||F.excExt.size||F.q||G.fav;let items,folders=[];
        if(G.pasta){
            const p=D.pastas.find(x=>x.id===G.pasta);if(!p){G.pasta=null;return cards()}
            items=L.filter(i=>p.ids.includes(i.id));
            $('#crumb').innerHTML=`<div class=bar><button id=back>← Voltar</button><b>📁 ${E(p.n)}</b><span class=mu>${items.length} item(s)</span></div>`;$('#back').onclick=()=>{G.pasta=null;cards()};
        }else{items=L.filter(i=>!inFolder(i.id));folders=D.pastas.filter(p=>{const vazia=!D.items.some(it=>p.ids.includes(it.id));if(vazia)return !C.ocultaVazias;return !filtering||L.some(i=>p.ids.includes(i.id))});$('#crumb').innerHTML=''}
        vis=[...items];c.style.setProperty('--gs',C.galSize+'px');
        c.innerHTML=folders.map(p=>{const n=L.filter(i=>p.ids.includes(i.id));return `<div class="card g fold" data-folder="${p.id}"><div class=tb>${n[0]?thumbG(n[0]):'<div class=ph>📁</div>'}<span class=fb>📁</span></div><div class=cb><h4>${E(p.n)}</h4><small class=mu>${n.length} item(s)</small></div></div>`}).join('')
         +items.map(i=>`<div class="card g ${sel.has(i.id)?'sel':''} ${i.fav?'fv':''}" data-id="${i.id}"><div class=tb>${thumbG(i)||'<div class=ph>🖼</div>'}${i.fav?'<span class=fav>★</span>':''}${i.link?'<span class=lk title="Tem link de origem">🔗</span>':''}</div><div class=cb><h4>${E(i.title)||'(sem título)'}</h4>${C.galArq?(i.files||[]).map((f,k)=>`<span class=fch data-f=${k} title="${E(f.local||f.o)}">${ico(f.k)} ${E(String(f.o||'').split(/[\\/]/).pop())}${f.local?' 🔗':''}</span>`).join(''):''}<div class=tg>${(i.tags||[]).map(t=>'#'+E(t)).join(' ')}</div></div></div>`).join('')
         ||'<p class=mu>Vazio. Solte arquivos aqui ou use “+ Foto/vídeo”.</p>';
        if(typeof flashThumbs==='function')flashThumbs(c);galHover(c);fitThumbs(c);packGal(c);updBulk();
    }
    const pick=(id,e)=>{
        if(e.shiftKey&&G.last){const ids=vis.map(i=>i.id),a=ids.indexOf(G.last),b=ids.indexOf(id);if(a>=0&&b>=0){const [x,y]=a<b?[a,b]:[b,a];if(!(e.ctrlKey||e.metaKey))sel.clear();ids.slice(x,y+1).forEach(i=>sel.add(i))}}
        else{sel.has(id)?sel.delete(id):sel.add(id);G.last=id}
        paint();
    };
    c.onclick=e=>{
        if(c.__skipClick){c.__skipClick=false;return}   // já tratado como seleção (Ctrl/Alt)
        const f=e.target.closest('[data-folder]');if(f){G.pasta=f.dataset.folder;sel.clear();cards();return}
        const k=e.target.closest('.card[data-id]');if(!k)return;const i=byId(k.dataset.id);
        if(G.mode||e.ctrlKey||e.metaKey||e.shiftKey){e.preventDefault();pick(i.id,e);return}
        openMedia(i.id,vis.map(x=>x.id));   // o visualizador segue a ordem e o filtro que estão na tela
    };
    const delItems=async ids=>{if(!ids.length||!await askConfirm(`Mover ${ids.length} item(s) para a lixeira?`))return;ids.forEach(id=>{const it=byId(id);if(it){D.trash.unshift({...it,del:Date.now()});D.items=D.items.filter(x=>x!==it)}});sel.clear();save();cards()};
    const addTag=async ids=>{
        const m2=modal(`<h3>Tags para ${ids.length>1?ids.length+' itens':'este item'}</h3><div class=chips id=tgl></div><input id=tgn placeholder="＋ nova tag (Enter)"><div class=row><button class=p id=tgok>Aplicar</button></div>`);const pick=new Set();
        const draw=()=>{$('#tgl',m2).innerHTML=D.tags.map(t=>`<span class="chip ${pick.has(t)?'on':''}" data-t="${E(t)}">#${E(t)}</span>`).join('')||'<span class=mu>Nenhuma tag ainda — crie abaixo.</span>';$$('[data-t]',m2).forEach(c=>c.onclick=()=>{pick.has(c.dataset.t)?pick.delete(c.dataset.t):pick.add(c.dataset.t);draw()})};draw();
        $('#tgn',m2).onkeydown=e=>{if(e.key==='Enter'){const n=e.target.value.trim().replace(/^#/,'');if(n){if(!D.tags.includes(n)){D.tags.push(n);save();tagBarRefresh()}pick.add(n);e.target.value='';draw()}}};
        $('#tgok',m2).onclick=()=>{ids.forEach(id=>{const it=byId(id);if(it)it.tags=[...new Set([...(it.tags||[]),...pick])]});save();m2.close();cards();tagBarRefresh()};
    };
    const favToggle=ids=>{const all=ids.every(id=>(byId(id)||{}).fav);ids.forEach(id=>{const it=byId(id);if(it)it.fav=!all});save();cards()};
    const newFolder=async()=>{const n=await ask('Nome da pasta','');if(n){D.pastas.push({id:uid(),n,ids:[]});save();cards()}};
    async function toFolder(ids){
        const mm=modal(`<h3>Mover para pasta</h3>${D.pastas.map(p=>`<div class=li data-p=${p.id}>📁 ${E(p.n)}</div>`).join('')||'<p class=mu>Nenhuma pasta ainda.</p>'}<div class=row><button id=pnew>+ Nova pasta</button></div>`);
        const add=p=>{ids.forEach(id=>{if(!p.ids.includes(id))p.ids.push(id)});save();mm.close();sel.clear();cards()};
        $$('[data-p]',mm).forEach(l=>l.onclick=()=>add(D.pastas.find(p=>p.id===l.dataset.p)));
        $('#pnew',mm).onclick=async()=>{const n=await ask('Nome da pasta','');if(n){const p={id:uid(),n,ids:[]};D.pastas.push(p);add(p)}};
    }
    c.addEventListener('mouseover',e=>{const tb=e.target.closest('.tb'),v=tb&&tb.querySelector('video:not(.cvid)');if(v&&v.paused){v.currentTime=0;v.muted=true;v.play().catch(()=>{})}});   // prévia ao passar o mouse
    c.addEventListener('mouseout',e=>{const tb=e.target.closest('.tb'),v=tb&&tb.querySelector('video:not(.cvid)');if(v&&!tb.contains(e.relatedTarget)){v.pause();v.currentTime=0.5}});
    c.oncontextmenu=e=>{
        e.preventDefault();
        const fo=e.target.closest('[data-folder]');
        if(fo){const p=D.pastas.find(x=>x.id===fo.dataset.folder);ctxMenu(e.clientX,e.clientY,[{label:'📂 Abrir',fn:()=>{G.pasta=p.id;cards()}},{label:'📝 Renomear',fn:async()=>{const n=await ask('Nome da pasta',p.n);if(n){p.n=n;save();cards()}}},{sep:true},{label:'🗑 Excluir pasta (os itens ficam)',fn:async()=>{if(await askConfirm('Excluir a pasta “'+p.n+'”? Os arquivos continuam na galeria.')){D.pastas=D.pastas.filter(x=>x!==p);save();cards()}}}]);return}
        const k=e.target.closest('.card[data-id]');
        if(!k){ctxMenu(e.clientX,e.clientY,[{label:'➕ Adicionar arquivo…',fn:()=>$('#nf').click()},{label:'🔗 Vincular arquivo do PC (sem copiar)…',fn:()=>$('#na').click()},{label:'📁 Nova pasta',fn:newFolder},{label:'☑ Selecionar tudo',fn:()=>{vis.forEach(i=>sel.add(i.id));paint()}}]);return}
        const i=byId(k.dataset.id),ids=sel.has(i.id)&&sel.size>1?[...sel]:[i.id],many=ids.length>1,cur=G.pasta&&D.pastas.find(p=>p.id===G.pasta);
        {const it=D.items.find(x=>x.id===(e.target.closest('[data-id]')||{dataset:{}}).dataset.id),fl=it&&[it,...(it.files||[])].find(x=>x.n&&KIND(x.o||x.n)==='flash');window.__fl=fl}
        ctxMenu(e.clientX,e.clientY,[...(window.__fl?[{label:'⚡ Início automático (Flash)…',fn:()=>flashPresets(window.__fl)}]:[]),
            {label:'▶ Abrir/Visualizar',fn:()=>openMedia(i.id,vis.map(x=>x.id))},{label:'✏ Editar',fn:()=>editFoto(i.id)},
            {label:(ids.every(id=>(byId(id)||{}).fav)?'☆ Tirar dos favoritos':'★ Favoritar')+(many?' ('+ids.length+')':''),fn:()=>favToggle(ids)},
            {label:'🏷 Adicionar tag…'+(many?' ('+ids.length+')':''),fn:()=>addTag(ids)},
            {label:'📁 Mover para pasta…'+(many?' ('+ids.length+')':''),fn:()=>toFolder(ids)},
            ...(cur?[{label:'↩ Tirar desta pasta',fn:()=>{ids.forEach(id=>{cur.ids=cur.ids.filter(x=>x!==id)});save();cards()}}]:[]),
            {label:'🪟 Picture-in-Picture',fn:()=>abrirPip(i)},{label:'ℹ Informações',fn:()=>infoItem(i)},
            ...(i.link?[{label:'🌐 Abrir link de origem',fn:()=>abrirLink(i.link)}]:[]),{label:i.link?'🔗 Mudar o link…':'🔗 Definir link de origem…',fn:async()=>{const u=await ask('Link (https://…)',i.link||'');if(u!=null){i.link=u.trim();save();cards()}}},
            {label:'📝 Renomear',fn:async()=>{const n=await ask('Novo nome',i.title);if(n!=null){i.title=n;save();cards()}}},{sep:true},
            {label:'🗑 Excluir'+(many?' ('+ids.length+')':''),fn:()=>delItems(ids)}
        ]);
    };
    const afterAdd=before=>{if(G.pasta){const p=D.pastas.find(x=>x.id===G.pasta);if(p)D.items.forEach(i=>{if(!before.has(i.id)&&!p.ids.includes(i.id))p.ids.push(i.id)})}save();cards()};
    $('#nf').onclick=()=>{const inp=document.createElement('input');inp.type='file';inp.multiple=true;inp.onchange=async()=>{const b=new Set(D.items.map(i=>i.id));for(const f of inp.files)await addMediaItem(f);afterAdd(b)};inp.click()};
    $('#na').onclick=async()=>{const p=await askFile('file','Escolher o arquivo do PC (ele continua onde está)');if(!p)return;const b=new Set(D.items.map(i=>i.id));const name=p.split(/[\\/]/).pop(),k=KIND(name);
        D.items.unshift({id:uid(),t:"foto",title:name.replace(/\.\w+$/,''),text:"",tags:[...F.inc],files:[{n:null,o:name,k,local:p}],links:[],ts:Date.now()});afterAdd(b)};
    $('#nfold').onclick=newFolder;
    $('#hovplay').onclick=()=>{C.galHover=!C.galHover;save();const b=$('#hovplay');b.textContent=C.galHover?'▶ Animar só com o mouse: LIGADO':'▶ Animar só com o mouse: desligado';b.classList.toggle('p',!!C.galHover);galHover($('#cards'))};
    $('#hidemp').onclick=()=>{C.ocultaVazias=!C.ocultaVazias;save();$('#hidemp').textContent=C.ocultaVazias?'👁 Mostrar pastas vazias':'🙈 Ocultar pastas vazias';cards()};
    $('#showarq').onclick=()=>{C.galArq=!C.galArq;save();$('#showarq').textContent=C.galArq?'📄 Ocultar nomes dos arquivos':'📄 Mostrar nomes dos arquivos';cards()};
    $('#selmode').onclick=()=>{G.mode=!G.mode;$('#selmode').classList.toggle('p',G.mode)};
    $('#favf').onclick=()=>{G.fav=!G.fav;$('#favf').classList.toggle('p',G.fav);cards()};
    const setSize=v=>{
        C.galSize=Math.round(Math.max(90,Math.min(520,v)));
        clearTimeout(setSize.t);setSize.t=setTimeout(()=>save(),500);   // grava só quando parar de mexer
        const r=$('#gsz');if(r&&+r.value!==C.galSize)r.value=C.galSize;
        $$('[data-sz]').forEach(b=>b.classList.toggle('p',+b.dataset.sz===C.galSize));
        c.style.setProperty('--gs',C.galSize+'px');
        if(c.__relayout)c.__relayout();else packGal(c);
    };
    $$('[data-sz]').forEach(b=>b.onclick=()=>setSize(+b.dataset.sz));$('#gsz').oninput=e=>setSize(+e.target.value);
    // Ctrl + roda do mouse = muda o tamanho (um só ouvinte, mesmo abrindo a aba várias vezes)
    if(window._galWheel)removeEventListener('wheel',window._galWheel,{capture:true});
    window._galWheel=e=>{
        if(!e.ctrlKey||tab!=='Galeria'||!document.body.contains(c)||document.querySelector('.md'))return;
        e.preventDefault();e.stopPropagation();
        const st=Math.max(8,Math.round(C.galSize*.1));
        setSize(C.galSize+(e.deltaY<0?st:-st));
    };addEventListener('wheel',window._galWheel,{passive:false,capture:true});
    $('#bulkDel').onclick=()=>delItems([...sel]);$('#bulkTag').onclick=()=>addTag([...sel]);$('#bulkFav').onclick=()=>favToggle([...sel]);$('#bulkFold').onclick=()=>toFolder([...sel]);
    $('#bulkAll').onclick=()=>{vis.forEach(i=>sel.add(i.id));paint()};$('#bulkClear').onclick=()=>{sel.clear();paint()};
    // teclado: Ctrl+A, Delete, Esc
    if(window._galKey)removeEventListener('keydown',window._galKey);
    window._galKey=e=>{if(e.key!=='Escape'&&/^RUFFLE/.test((document.activeElement||{}).tagName))return;
        
        if(tab!=='Galeria'||!document.body.contains(c)||document.querySelector('.md'))return;
        if(/INPUT|TEXTAREA|SELECT/.test((e.target.tagName||'')))return;
        if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='a'){e.preventDefault();vis.forEach(i=>sel.add(i.id));paint()}
        else if(e.key==='Delete'&&sel.size){e.preventDefault();delItems([...sel])}
        else if(e.key==='Escape'&&sel.size){sel.clear();paint()}
    };addEventListener('keydown',window._galKey);
    // seleção: Ctrl+clique = marca/desmarca · Shift+clique = intervalo · Alt+clique = desmarca
    //          Ctrl+arrastar = retângulo que SOMA · Alt+arrastar = retângulo que TIRA · clique no vazio = limpa
    //          (no modo "☑ Seleção", arrastar sem tecla também faz o retângulo)
    let rb=null;
    if(window._galDn)removeEventListener('pointerdown',window._galDn,true);
    if(window._galMv)removeEventListener('pointermove',window._galMv);if(window._galUp)removeEventListener('pointerup',window._galUp);
    window._galDn=e=>{
        if(tab!=='Galeria'||!document.body.contains(c)||!m.contains(e.target)||document.querySelector('.md'))return;
        if(e.button!==0||e.target.closest('button,input,select,textarea,label,.chip,#bulkbar,#crumb'))return;
        const ctrl=e.ctrlKey||e.metaKey,alt=e.altKey,card=e.target.closest('.card[data-id]');
        if(!ctrl&&!alt&&!(G.mode&&!card)){
            if(!card&&!e.target.closest('.card')&&!e.shiftKey&&sel.size){sel.clear();paint()}
            return;
        }
        e.preventDefault();   // sem seleção de texto / sem arrastar imagem
        rb={x:e.clientX,y:e.clientY,sub:alt&&!ctrl,base:new Set(sel),el:null,card:card&&card.dataset.id,alt,ctrl};
    };
    window._galMv=e=>{
        if(!rb||!document.body.contains(c))return;
        if(!rb.el){if(Math.abs(e.clientX-rb.x)+Math.abs(e.clientY-rb.y)<6)return;rb.el=document.createElement('div');rb.el.className='rband';rb.el.style.cssText='position:fixed;z-index:99999;pointer-events:none;border:1px solid '+(rb.sub?'#ff7c7c':'#7c9cff')+';background:'+(rb.sub?'rgba(255,124,124,.15)':'rgba(124,156,255,.15)');document.body.append(rb.el)}
        const x1=Math.min(rb.x,e.clientX),y1=Math.min(rb.y,e.clientY),x2=Math.max(rb.x,e.clientX),y2=Math.max(rb.y,e.clientY);
        Object.assign(rb.el.style,{left:x1+'px',top:y1+'px',width:x2-x1+'px',height:y2-y1+'px'});
        const hits=new Set();$$('.card[data-id]',c).forEach(k=>{const r=k.getBoundingClientRect();if(r.right>x1&&r.left<x2&&r.bottom>y1&&r.top<y2)hits.add(k.dataset.id)});
        sel.clear();rb.base.forEach(id=>{if(!(rb.sub&&hits.has(id)))sel.add(id)});if(!rb.sub)hits.forEach(id=>sel.add(id));
        paint();
    };
    window._galUp=()=>{
        const R=rb;if(!R)return;rb=null;
        if(R.el)R.el.remove();
        else if(R.card){   // clique simples com Ctrl/Alt em cima de um arquivo
            if(R.ctrl)sel.has(R.card)?sel.delete(R.card):sel.add(R.card);else sel.delete(R.card);
            G.last=R.card;
        }
        if(R.el||R.card){c.__skipClick=true;setTimeout(()=>{c.__skipClick=false},0)}
        if(document.body.contains(c))paint();
    };
    addEventListener('pointerdown',window._galDn,true);addEventListener('pointermove',window._galMv);addEventListener('pointerup',window._galUp);
    cards();
    m.ondragover=e=>e.preventDefault();
    m.ondrop=async e=>{
        if(!e.dataTransfer.types.includes('Files'))return;e.preventDefault();e.stopPropagation();
        const t0=Date.now(),fs=[...e.dataTransfer.files].filter(f=>f.size>0||f.pywebviewFullPath);if(!fs.length)return;
        const paths=await dropPaths(fs,t0);
        const L=await importDialog(fs,paths,[...F.inc]);if(!L)return;
        const b=new Set(D.items.map(i=>i.id));
        for(const x of L){
            if(x.mode==='path'&&x.p){D.items.unshift({id:uid(),t:'foto',title:x.title,text:'',tags:[...x.tags],files:[{n:null,o:x.f.name,k:KIND(x.f.name),local:x.p}],links:[],ts:Date.now()})}
            else{
                const bf=new Set(D.items.map(i=>i.id));await addMediaItem(x.f);
                D.items.filter(i=>!bf.has(i.id)).forEach(i=>{i.tags=[...new Set([...(i.tags||[]),...x.tags])]});
            }
        }
        afterAdd(b);toast(L.length+' arquivo(s) adicionado(s)');
    };
}

/* ---------- NOTAS ---------- */
function vNotas(m){
    m.innerHTML=`<h2>Notas</h2>${filterBar()}<div class=bar><button id=nn class=p>+ Nota</button></div><div id=cards class=gal></div>`;
    wireFilter(cards);
    const c=$('#cards');
    function cards(){
        const L=filtItems('nota');
        c.innerHTML=L.map(i=>`<div class="card g" data-id="${i.id}"><div class="cb notecard"><h4>${E(i.title)||'(sem título)'}</h4><p class=nt>${E(i.text||'')}</p><div class=row nbtn style="display:none"><button data-edit>✏ Editar</button></div>
         ${(i.files||[]).length&&i.files[0].k==='img'?`<img src="${srcOf(i.files[0])}" draggable="false">`:''}
         <div class=tg>${(i.tags||[]).map(t=>'#'+E(t)).join(' ')}</div></div></div>`).join('')||'<p class=mu>Sem notas.</p>';
        sortable(c,D.items,i=>i.id,cards);
    }
    c.onclick=e=>{const k=e.target.closest('.card');if(!k)return;if(e.target.closest('[data-edit]')){editNota(k.dataset.id);return}k.classList.toggle('open');const nb=k.querySelector('[nbtn]');if(nb)nb.style.display=k.classList.contains('open')?'flex':'none'};
    c.oncontextmenu=e=>{const k=e.target.closest('.card');if(!k)return;e.preventDefault();const i=byId(k.dataset.id);
        ctxMenu(e.clientX,e.clientY,[
            {label:'✏ Editar',fn:()=>editNota(i.id)},
            {label:'🗑 Excluir',fn:async()=>{if(await askConfirm('Mover para a lixeira?')){D.trash.unshift({...i,del:Date.now()});D.items=D.items.filter(x=>x!==i);save();cards()}}}
        ]);
    };
    $('#nn').onclick=()=>editNota(null);
    cards();
}

/* ---------- LISTAS ---------- */
function vListas(m){
    m.innerHTML=`<h2>Listas</h2>${filterBar()}<div class=bar><button id=nl class=p>+ Lista</button></div><div id=cards class=icard-grid></div>`;
    wireFilter(cards);
    const c=$('#cards');
    function cards(){
        const L=filtItems('lista');
        c.innerHTML=L.map(i=>{
            const tot=(i.list||[]).length,done=(i.list||[]).filter(x=>x.done).length;
            return `<div class="icard" data-id="${i.id}">
                <div class=row style="margin:0"><h4 style="margin:0;flex:1">${E(i.title)||'(sem título)'}</h4><span class=mu>${done}/${tot}</span></div>
                <div class=idetail>
                  ${(i.list||[]).map((x,k)=>`<div class=row style="margin:3px 0"><input type=checkbox data-k=${k} ${x.done?'checked':''}><span style="${x.done?'text-decoration:line-through;opacity:.6':''}">${E(x.t)}</span></div>`).join('')}
                  <div class=tg>${(i.tags||[]).map(t=>'#'+E(t)).join(' ')}</div>
                  <div class=row style="margin-top:8px"><button data-edit>✏ Editar</button><button data-del>🗑 Excluir</button></div>
                </div>
            </div>`;
        }).join('')||'<p class=mu>Sem listas.</p>';
        sortable(c,D.items,i=>i.id,cards);
    }
    c.onchange=e=>{if(e.target.type!=='checkbox')return;const card=e.target.closest('.icard');const i=byId(card.dataset.id);i.list[+e.target.dataset.k].done=e.target.checked;save()};
    c.onclick=async e=>{
        const card=e.target.closest('.icard');if(!card)return;if(e.target.type==='checkbox')return;
        const i=byId(card.dataset.id);
        if(e.target.closest('[data-edit]')){editLista(i.id);return}
        if(e.target.closest('[data-del]')){if(await askConfirm('Mover para a lixeira?')){D.trash.unshift({...i,del:Date.now()});D.items=D.items.filter(x=>x!==i);save();cards()}return}
        card.classList.toggle('expanded');
    };
    $('#nl').onclick=()=>editLista(null);
    cards();
}

/* ---------- LEMBRETES ---------- */
function vLemb(m){
    m.innerHTML=`<h2>Lembretes</h2>${filterBar()}<div class=bar><button id=nl class=p>+ Lembrete</button></div><div id=cards class=icard-grid></div>`;
    wireFilter(cards);
    const c=$('#cards');
    function cards(){
        const L=filtItems('lembrete');
        c.innerHTML=L.map(i=>`<div class="icard" data-id="${i.id}">
         <div class=row style="margin:0"><small class=k>${i.alarm?'⏰':'📌'}</small><h4 style="margin:0;flex:1">${E(i.title)||'(sem título)'}</h4>
          <span class=mu>${i.due?new Date(i.due).toLocaleString('pt-BR',{dateStyle:'short',timeStyle:'short'}):'sem data'}</span></div>
         <div class=idetail>
           ${i.text?`<p>${E(i.text)}</p>`:''}
           <div class=row><label><input type=checkbox ${i.done?'checked':''} data-done> feito</label></div>
           <div class=tg>${(i.tags||[]).map(t=>'#'+E(t)).join(' ')}</div>
           <div class=row style="margin-top:8px"><button data-edit>✏ Editar</button><button data-del>🗑 Excluir</button></div>
         </div>
        </div>`).join('')||'<p class=mu>Sem lembretes.</p>';
        sortable(c,D.items,i=>i.id,cards);
    }
    c.onclick=async e=>{
        const card=e.target.closest('.icard');if(!card)return;const i=byId(card.dataset.id);
        if(e.target.dataset.done!==undefined){i.done=e.target.checked;i.fired=false;save();return}
        if(e.target.closest('[data-edit]')){editLemb(i.id);return}
        if(e.target.closest('[data-del]')){if(await askConfirm('Mover para a lixeira?')){D.trash.unshift({...i,del:Date.now()});D.items=D.items.filter(x=>x!==i);save();cards()}return}
        card.classList.toggle('expanded');
    };
    $('#nl').onclick=()=>editLemb(null);
    cards();
}

/* ---------- ATALHOS ---------- */
const pathIcon=p=>{
    if(!p)return '🔗';
    const l=p.toLowerCase();
    if(/\.(exe|msi|bat|cmd)$/.test(l))return '🖥️';
    if(/\.(lnk)$/.test(l))return '🔗';
    if(/\.(png|jpe?g|gif|webp|bmp|svg|ico)$/.test(l))return '🖼️';
    if(/\.(mp4|webm|mkv|mov|avi)$/.test(l))return '🎬';
    if(/\.(mp3|wav|ogg|flac)$/.test(l))return '🎵';
    if(/\.(txt|md|doc|docx|pdf)$/.test(l))return '📄';
    if(/\.(zip|rar|7z)$/.test(l))return '📦';
    if(/\/$/.test(p)||/\\$/.test(p))return '📁';
    return '📎';
};
function vAtalhos(m){
    m.innerHTML=`<h2>Atalhos</h2>${filterBar()}<div class=bar><button id=na class=p>+ Atalho</button></div><div id=cards class=atgrid></div>`;
    wireFilter(cards);
    const c=$('#cards');
    function cards(){
        const L=filtItems('atalho');
        c.innerHTML=L.map(i=>`<div class="atcard" data-id="${i.id}" title="Clique para expandir">
         <div class=atico>${i.img?`<img src="${i.img}" draggable="false">`:pathIcon(i.path)}</div>
         <div class=atname>${E(i.title)||'(sem título)'}</div>
         <div class=atpath>${E(i.path||'')}</div>
         <div class=atdetail>
           <div class=tg>${(i.tags||[]).map(t=>'#'+E(t)).join(' ')||'<span class=mu>sem tags</span>'}</div>
           <div class=atbtn>
             <button data-run class=p>▶ Abrir</button>
             <button data-edit>✏ Editar</button>
             <button data-del>🗑 Excluir</button>
           </div>
         </div>
        </div>`).join('')||'<p class=mu>Sem atalhos.</p>';
        sortable(c,D.items,i=>i.id,cards);
    }
    c.onclick=async e=>{
        const card=e.target.closest('.atcard');if(!card)return;
        const i=byId(card.dataset.id);if(!i)return;
        if(e.target.closest('[data-run]')){openP({path:i.path});return}
        if(e.target.closest('[data-edit]')){editAtalho(i.id);return}
        if(e.target.closest('[data-del]')){if(await askConfirm('Mover para a lixeira?')){D.trash.unshift({...i,del:Date.now()});D.items=D.items.filter(x=>x!==i);save();cards()}return}
        card.classList.toggle('expanded');
    };
    c.oncontextmenu=e=>{const k=e.target.closest('.atcard');if(!k)return;e.preventDefault();const i=byId(k.dataset.id);
        ctxMenu(e.clientX,e.clientY,[
            {label:'▶ Abrir',fn:()=>openP({path:i.path})},
            {label:'✏ Editar',fn:()=>editAtalho(i.id)},
            {label:'🗑 Excluir',fn:async()=>{if(await askConfirm('Mover para a lixeira?')){D.trash.unshift({...i,del:Date.now()});D.items=D.items.filter(x=>x!==i);save();cards()}}}
        ]);
    };
    $('#na').onclick=()=>editAtalho(null);
    cards();
}
