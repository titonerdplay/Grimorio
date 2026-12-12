/* ============================================================
   LORE — abas de personagens/histórias, com banner, seções, imagens e conexões.
   Módulo auto-carregado: qualquer .js dentro de app/modulos/ entra sozinho.
   ============================================================ */
(function(){
    const S=()=>{D.lore=D.lore||{cats:[{id:'geral',n:'Geral'}],ents:[],cat:'geral',sel:null};if(!D.lore.cats.length)D.lore.cats.push({id:'geral',n:'Geral'});return D.lore};
    const ref=b=>!b?'':(b.local?'api/local?path='+encodeURIComponent(b.local):'midia/'+b.n);
    const mediaTag=(b,cls='')=>{if(!b)return '';const s=ref(b),k=KIND(b.o||b.n||b.local||'');return k==='video'?`<video class="${cls}" src="${s}" autoplay loop muted playsinline></video>`:`<img class="${cls}" src="${s}" draggable=false>`};
    const SEC=['História','Aparência','Personalidade','Habilidades','Relações','Curiosidades'];
    function vLore(m){
        const st=S();let cur=st.ents.find(e=>e.id===st.sel)||null;
        m.innerHTML=`<h2>Lore</h2><div class=chips id=lcats></div>
         <div class=two style="align-items:flex-start"><div class="g list" style="padding:10px;width:270px"><input id=lq placeholder="Buscar…" style="width:100%;margin-bottom:8px"><div id=llist></div><button class=p id=lnew style="width:100%;margin-top:8px">+ Novo arquivo de lore</button></div>
         <div class="g grow" id=ledit style="padding:0;overflow:hidden;min-height:400px"></div></div>`;
        const cats=()=>{$('#lcats').innerHTML=st.cats.map(c=>`<span class="chip ${st.cat===c.id?'on':''}" data-c="${c.id}">${E(c.n)}</span>`).join('')+'<span class=chip id=lac>+ categoria</span>';
            $$('#lcats [data-c]').forEach(c=>{c.onclick=()=>{st.cat=c.dataset.c;save();list();cats()};c.oncontextmenu=e=>{e.preventDefault();const k=st.cats.find(x=>x.id===c.dataset.c);ctxMenu(e.clientX,e.clientY,[{label:'📝 Renomear categoria',fn:async()=>{const n=await ask('Nome da categoria',k.n);if(n){k.n=n;save();cats()}}},{label:'🗑 Excluir categoria (os arquivos vão para a primeira)',fn:async()=>{if(st.cats.length>1&&await askConfirm('Excluir a categoria “'+k.n+'”?')){st.cats=st.cats.filter(x=>x!==k);st.ents.forEach(e=>{if(e.cat===k.id)e.cat=st.cats[0].id});st.cat=st.cats[0].id;save();cats();list()}}}])}});
            $('#lac').onclick=async()=>{const n=await ask('Nome da categoria','');if(n){const c={id:uid(),n};st.cats.push(c);st.cat=c.id;save();cats();list()}}};
        const list=()=>{const q=($('#lq').value||'').toLowerCase();const es=st.ents.filter(e=>e.cat===st.cat&&(!q||(e.nome+' '+(e.secs||[]).map(s=>s.x).join(' ')).toLowerCase().includes(q)));
            $('#llist').innerHTML=es.map(e=>`<div class="li ${e.id===st.sel?'on':''}" data-e="${e.id}" style="gap:10px;align-items:center"><div style="width:42px;height:42px;border-radius:10px;overflow:hidden;background:#0003;flex-shrink:0">${mediaTag(e.banner,'lt')}</div><span class=grow style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(e.nome||'(sem nome)')}</span></div>`).join('')||'<p class=mu>Nada aqui ainda.</p>';
            $$('#llist [data-e]').forEach(d=>d.onclick=()=>{st.sel=d.dataset.e;cur=st.ents.find(x=>x.id===st.sel);save();list();edit()})};
        $('#lq').oninput=list;
        $('#lnew').onclick=async()=>{const n=await ask('Nome do personagem / lore','');if(!n)return;const e={id:uid(),cat:st.cat,nome:n,banner:null,secs:[{t:'História',x:''}],imgs:[],links:[]};st.ents.unshift(e);st.sel=e.id;cur=e;save();list();edit()};
        function edit(){
            const box=$('#ledit');if(!cur){box.innerHTML='<p class=mu style="padding:30px">Escolha um arquivo à esquerda ou crie um novo. Cada arquivo guarda banner, seções de texto, imagens e conexões com outros.</p>';return}
            const e=cur;
            box.innerHTML=`<div id=lbn style="position:relative;height:190px;background:linear-gradient(135deg,var(--ac),transparent);overflow:hidden">${mediaTag(e.banner,'lbi')}
              <div style="position:absolute;right:10px;bottom:10px;display:flex;gap:6px"><button id=lb1>📁 Banner</button><button id=lb2>🖼 Da galeria</button>${e.banner?'<button id=lb3>✕</button>':''}</div></div>
             <div style="padding:16px 20px"><div class=row><input id=ln value="${E(e.nome)}" class=grow style="font-size:24px;font-weight:600"><select id=lcat>${st.cats.map(c=>`<option value="${c.id}" ${c.id===e.cat?'selected':''}>${E(c.n)}</option>`)}</select><button id=ldel>🗑</button></div>
              <div id=lsecs></div><div class=row><button id=lsa>+ Seção</button>${SEC.map(s=>`<button data-sec="${s}" class=chip>+ ${s}</button>`).join('')}</div>
              <h3>Imagens</h3><div id=limgs style="display:grid;grid-template-columns:repeat(auto-fill,minmax(120px,1fr));gap:8px"></div><div class=row><button id=li1>+ Enviar imagens</button><button id=li2>🖼 Da galeria</button></div>
              <h3>Conexões</h3><div id=llinks class=chips></div><div class=row><select id=lls><option value="">+ conectar a…</option>${st.ents.filter(x=>x.id!==e.id).map(x=>`<option value="${x.id}">${E(x.nome)}</option>`)}</select><input id=llr placeholder="relação (ex: irmã de)" style="width:180px"></div>
              <div id=lgraph></div></div>`;
            const sv=()=>{save()};
            const setBanner=b=>{e.banner=b;sv();list();edit()};
            $('#lb1').onclick=()=>{const i=document.createElement('input');i.type='file';i.accept='image/*,video/*';i.onchange=async()=>{const f=i.files[0];if(f)setBanner({n:await up(f),o:f.name})};i.click()};
            $('#lb2').onclick=()=>escolherDaGaleria(f=>setBanner({n:f.n,local:f.local,o:f.o}),['img','video']);
            if($('#lb3'))$('#lb3').onclick=()=>setBanner(null);
            $('#ln').oninput=ev=>{e.nome=ev.target.value;sv()};$('#ln').onchange=list;
            $('#lcat').onchange=ev=>{e.cat=ev.target.value;st.cat=e.cat;sv();cats();list()};
            $('#ldel').onclick=async()=>{if(await askConfirm('Excluir “'+e.nome+'”?')){st.ents=st.ents.filter(x=>x!==e);st.ents.forEach(x=>x.links=(x.links||[]).filter(l=>l.id!==e.id));st.sel=null;cur=null;save();list();edit()}};
            const secs=()=>{$('#lsecs').innerHTML=e.secs.map((s,i)=>`<div class=g style="padding:10px;margin:10px 0"><div class=row><input data-st=${i} value="${E(s.t)}" class=grow style="font-weight:600"><button data-sx=${i}>✕</button></div><textarea data-sv=${i} rows=4 style="width:100%;min-height:90px;resize:vertical">${E(s.x)}</textarea></div>`).join('');
                $$('[data-st]').forEach(i=>i.oninput=()=>{e.secs[+i.dataset.st].t=i.value;sv()});$$('[data-sv]').forEach(i=>i.oninput=()=>{e.secs[+i.dataset.sv].x=i.value;sv()});$$('[data-sx]').forEach(b=>b.onclick=()=>{e.secs.splice(+b.dataset.sx,1);sv();secs()})};secs();
            $('#lsa').onclick=()=>{e.secs.push({t:'Nova seção',x:''});sv();secs()};$$('[data-sec]').forEach(b=>b.onclick=()=>{e.secs.push({t:b.dataset.sec,x:''});sv();secs()});
            const imgs=()=>{$('#limgs').innerHTML=e.imgs.map((b,i)=>`<div style="position:relative;aspect-ratio:1;border-radius:10px;overflow:hidden;background:#0003">${mediaTag(b,'lt')}<button data-ix=${i} style="position:absolute;top:4px;right:4px;padding:2px 7px">✕</button></div>`).join('');$$('[data-ix]').forEach(b=>b.onclick=()=>{e.imgs.splice(+b.dataset.ix,1);sv();imgs()})};imgs();
            $('#li1').onclick=()=>{const i=document.createElement('input');i.type='file';i.accept='image/*,video/*';i.multiple=true;i.onchange=async()=>{for(const f of i.files)e.imgs.push({n:await up(f),o:f.name});sv();imgs()};i.click()};
            $('#li2').onclick=()=>escolherDaGaleria(f=>{e.imgs.push({n:f.n,local:f.local,o:f.o});sv();imgs()},['img','video']);
            const links=()=>{const back=st.ents.filter(x=>x.id!==e.id&&(x.links||[]).some(l=>l.id===e.id));
                $('#llinks').innerHTML=(e.links||[]).map(l=>{const t=st.ents.find(x=>x.id===l.id);return t?`<span class="chip on" data-go="${t.id}">${E(t.nome)}${l.rel?' · '+E(l.rel):''} <b data-lx="${t.id}">✕</b></span>`:''}).join('')+back.map(x=>`<span class=chip data-go="${x.id}" title="liga a este arquivo">← ${E(x.nome)}</span>`).join('')||'<span class=mu>nenhuma</span>';
                $$('#llinks [data-go]').forEach(c=>c.onclick=ev=>{if(ev.target.dataset.lx){e.links=e.links.filter(l=>l.id!==ev.target.dataset.lx);sv();links();grafo();return}st.sel=c.dataset.go;cur=st.ents.find(x=>x.id===st.sel);list();edit()})};links();
            $('#lls').onchange=ev=>{if(!ev.target.value)return;e.links=e.links||[];e.links.push({id:ev.target.value,rel:$('#llr').value.trim()});$('#llr').value='';sv();edit()};
            function grafo(){const ids=[...new Set([...(e.links||[]).map(l=>l.id),...st.ents.filter(x=>(x.links||[]).some(l=>l.id===e.id)).map(x=>x.id)])];if(!ids.length){$('#lgraph').innerHTML='';return}
                const W=520,H=260,cx=W/2,cy=H/2;const pts=ids.map((id,i)=>{const a=i/ids.length*Math.PI*2-Math.PI/2;return{id,x:cx+Math.cos(a)*170,y:cy+Math.sin(a)*92,n:(st.ents.find(x=>x.id===id)||{}).nome||'?'}});
                $('#lgraph').innerHTML=`<svg viewBox="0 0 ${W} ${H}" style="width:100%;max-width:560px;margin-top:10px">${pts.map(p=>`<line x1=${cx} y1=${cy} x2=${p.x} y2=${p.y} stroke="var(--mu)" stroke-width=1.5 opacity=.6 />`).join('')}<circle cx=${cx} cy=${cy} r=30 fill="var(--ac)" /><text x=${cx} y=${cy+4} text-anchor=middle fill="#fff" font-size=12 font-weight=600>${E(e.nome.slice(0,10))}</text>${pts.map(p=>`<g data-go="${p.id}" style="cursor:pointer"><circle cx=${p.x} cy=${p.y} r=24 fill="var(--gl)" stroke="var(--ac)" /><text x=${p.x} y=${p.y+4} text-anchor=middle fill="var(--tx)" font-size=11>${E(p.n.slice(0,9))}</text></g>`).join('')}</svg>`;
                $$('#lgraph [data-go]').forEach(g=>g.onclick=()=>{st.sel=g.dataset.go;cur=st.ents.find(x=>x.id===st.sel);list();edit()})}grafo();
        }
        cats();list();edit();
    }
    registrarAba('Lore','📜 Lore',vLore);
})();
