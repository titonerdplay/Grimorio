/* ---------- MAPA MENTAL ---------- */
function vMapa(m){
    const M=D.maps.find(x=>x.id==D.cfg.mapa)||D.maps[0],V=M.v;
    let tool="mover",col="#8b9cff",wd=4,sel=null,A=null,cur=null,pan=null,dn=null,useP=false,mousePos=null,rubber=null;
    let scaling=null;
    let multiSel={strokes:new Set(),nodes:new Set()};
    m.innerHTML=`<h2>Mapa mental</h2><div class=bar id=tb></div><div class=g style="padding:0"><canvas id=cv></canvas></div>`;
    M.strokes.forEach(s=>{if(!s.id)s.id=uid();if(!s.g)s.g=s.id;if(s.sc==null)s.sc=1});
    M.nodes.forEach(n=>{if(n.sc==null)n.sc=1;syncNodeDims(n)});
    const cv=$('#cv'),x=cv.getContext('2d');
    function syncNodeDims(n){
        const sc=n.sc||1;
        if(n.video){
            const im=typeof VID_FRAME!=='undefined'?VID_FRAME[n.video]:null;
            if(im&&im.complete&&im.naturalWidth){
                const MAXP=280;const k=Math.min(MAXP/im.naturalWidth,MAXP/im.naturalHeight)*sc;
                n.w=im.naturalWidth*k;n.h=im.naturalHeight*k;
            }else{
                n.w=(n.w||180);n.h=(n.h||110);
                if(n._baseW&&n._baseH){n.w=n._baseW*sc;n.h=n._baseH*sc}
            }
            return;
        }
        if(n.src){
            const im=typeof IM==='function'?IM(n.src):null;
            if(im&&im.complete&&im.naturalWidth){
                const MAXP=280;const k=Math.min(MAXP/im.naturalWidth,MAXP/im.naturalHeight)*sc;
                n.w=im.naturalWidth*k;n.h=im.naturalHeight*k;
            }else if(n._baseW&&n._baseH){
                n.w=n._baseW*sc;n.h=n._baseH*sc;
            }
            return;
        }
        const label=n.t||'…';
        const fsz=Math.max(10,14*sc);
        const estW=Math.max(60*sc,label.length*fsz*0.56+30*sc);
        n.w=estW;n.h=38*sc;
    }
    const getStrokeScale=s=>s.sc||1;
    const strokePoints=s=>{
        const sc=getStrokeScale(s);
        if(sc===1||!s.p.length)return s.p;
        const cx=s.p.reduce((a,q)=>a+q[0],0)/s.p.length;
        const cy=s.p.reduce((a,q)=>a+q[1],0)/s.p.length;
        return s.p.map(q=>[cx+(q[0]-cx)*sc,cy+(q[1]-cy)*sc,q[2]]);
    };
    const scn=s=>{
        const pts=strokePoints(s);
        const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]);
        return[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2];
    };
    const PT=id=>{
        const n=M.nodes.find(n=>n.id==id);if(n)return[n.x,n.y];
        const s=M.strokes.find(s=>s.id==id);return s?scn(s):null;
    };
    const distToCubic=(px,py,p0,p1,p2,p3)=>{
        let best=Infinity;
        const steps=24;
        let prev=p0;
        for(let i=1;i<=steps;i++){
            const t=i/steps,u=1-t;
            const bx=u*u*u*p0[0]+3*u*u*t*p1[0]+3*u*t*t*p2[0]+t*t*t*p3[0];
            const by=u*u*u*p0[1]+3*u*u*t*p1[1]+3*u*t*t*p2[1]+t*t*t*p3[1];
            const vx=bx-prev[0],vy=by-prev[1];
            const len2=vx*vx+vy*vy;
            const proj=len2>0?Math.max(0,Math.min(1,((px-prev[0])*vx+(py-prev[1])*vy)/len2)):0;
            const cx=prev[0]+proj*vx,cy=prev[1]+proj*vy;
            const d=Math.hypot(px-cx,py-cy);
            if(d<best)best=d;
            prev=[bx,by];
        }
        return best;
    };
    const hitEdgeIndex=(px,py,tol=10)=>{
        if(!M.edges||!M.edges.length)return -1;
        for(let i=M.edges.length-1;i>=0;i--){
            const[idA,idB]=M.edges[i];
            const a=PT(idA),b=PT(idB);
            if(!a||!b)continue;
            const mx=(a[0]+b[0])/2;
            const d=distToCubic(px,py,a,[mx,a[1]],[mx,b[1]],b);
            if(d<=tol)return i;
        }
        return -1;
    };
    const removeEdgeAt=async idx=>{
        if(idx<0||!M.edges[idx])return;
        if(!await askConfirm('Remover esta linha de ligação?'))return;
        M.edges.splice(idx,1);
        save();draw();
    };
    const hitS=(px,py,loose)=>{
        const base=loose?14:8;
        const s=[...M.strokes].reverse().find(s=>{
            const pts=strokePoints(s),sc=getStrokeScale(s);
            return pts.some(q=>Math.hypot(q[0]-px,q[1]-py)<base+(s.w*sc)/2);
        });
        if(s)return s;
        if(!loose)return null;
        return [...M.strokes].reverse().find(s=>{
            const pts=strokePoints(s),sc=getStrokeScale(s);
            const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]);const pad=(s.w*sc)/2+4;
            return px>=Math.min(...xs)-pad&&px<=Math.max(...xs)+pad&&py>=Math.min(...ys)-pad&&py<=Math.max(...ys)+pad;
        });
    };
    const hit=(px,py)=>[...M.nodes].reverse().find(n=>{
        syncNodeDims(n);
        const hw=(n.w||80)/2;
        const hh=(n.h||38)/2;
        return Math.abs(px-n.x)<=hw&&Math.abs(py-n.y)<=hh;
    });
    const selGroupIds=()=>{
        if(sel&&sel.type==='stroke'){const s=M.strokes.find(s=>s.id===sel.id);return s?M.strokes.filter(x=>x.g===s.g).map(x=>x.id):[]}
        return [];
    };
    const syncSingleSelWithMulti=()=>{
        if(multiSel.nodes.size===1&&multiSel.strokes.size===0){
            sel={type:'node',id:[...multiSel.nodes][0]};
        }else if(multiSel.strokes.size===1&&multiSel.nodes.size===0){
            const gid=[...multiSel.strokes][0];
            const first=M.strokes.find(s=>s.g===gid);
            sel=first?{type:'stroke',id:first.id}:null;
        }else{
            sel=null;
        }
    };
    const wipeNodeData=n=>{
        if(!n)return;
        delete n.src;delete n.video;delete n.fileData;delete n.fileName;delete n.fileKind;delete n.mapOnly;
    };
    const removeNodesByIds=ids=>{
        const set=new Set(ids);
        M.nodes.forEach(n=>{if(set.has(n.id))wipeNodeData(n)});
        M.nodes=M.nodes.filter(n=>!set.has(n.id));
        M.edges=M.edges.filter(e=>!set.has(e[0])&&!set.has(e[1]));
    };
    const delSel=async()=>{
        if(multiSel.strokes.size||multiSel.nodes.size){
            if(!await askConfirm(`Excluir ${multiSel.strokes.size} desenho(s) e ${multiSel.nodes.size} nó(s) permanentemente?`))return;
            multiSel.strokes.forEach(gid=>{M.strokes=M.strokes.filter(x=>x.g!==gid)});
            removeNodesByIds(multiSel.nodes);
            M.edges=M.edges.filter(([a,b])=>(M.strokes.find(x=>x.id===a)||M.nodes.find(n=>n.id===a))&&(M.strokes.find(x=>x.id===b)||M.nodes.find(n=>n.id===b)));
            multiSel={strokes:new Set(),nodes:new Set()};sel=null;save();draw();return;
        }
        if(!sel)return;
        if(sel.type==='node'){
            if(!await askConfirm('Excluir este nó e seu arquivo permanentemente?'))return;
            removeNodesByIds([sel.id]);
        }else{
            if(!await askConfirm('Excluir este desenho inteiro?'))return;
            const s=M.strokes.find(s=>s.id===sel.id);if(s){const g=s.g;M.strokes=M.strokes.filter(x=>x.g!==g);M.edges=M.edges.filter(([a,b])=>(M.strokes.find(x=>x.id===a)||M.nodes.find(n=>n.id===a))&&(M.strokes.find(x=>x.id===b)||M.nodes.find(n=>n.id===b)))}
        }
        sel=null;save();draw();
    };
    const getTargetCenter=target=>{
        if(!target)return null;
        if(target.type==='node'){
            const n=M.nodes.find(x=>x.id===target.id);
            return n?[n.x,n.y]:null;
        }
        if(target.type==='stroke'){
            const s=M.strokes.find(x=>x.id===target.id);
            if(!s)return null;
            const grp=M.strokes.filter(x=>x.g===s.g);
            const pts=grp.flatMap(st=>strokePoints(st));
            if(!pts.length)return null;
            const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]);
            return[(Math.min(...xs)+Math.max(...xs))/2,(Math.min(...ys)+Math.max(...ys))/2];
        }
        return null;
    };
    const startInteractiveScale=()=>{
        const target=sel||(multiSel.nodes.size===1?{type:'node',id:[...multiSel.nodes][0]}:null);
        if(!target)return;
        const center=getTargetCenter(target);
        if(!center)return;
        const startPt=mousePos||[...center];
        const startDist=Math.max(12,Math.hypot(startPt[0]-center[0],startPt[1]-center[1]));
        const prev={nodes:{},strokes:{}};
        if(target.type==='node'){
            const n=M.nodes.find(x=>x.id===target.id);
            if(n)prev.nodes[n.id]=n.sc||1;
        }else if(target.type==='stroke'){
            const s=M.strokes.find(x=>x.id===target.id);
            if(s)M.strokes.filter(x=>x.g===s.g).forEach(st=>{prev.strokes[st.id]=st.sc||1});
        }
        scaling={target,center,startDist,prev,factor:1};
        draw();
    };
    const applyScaleFactor=factor=>{
        if(!scaling)return;
        const f=Math.max(0.2,Math.min(6,factor));
        scaling.factor=f;
        Object.entries(scaling.prev.nodes).forEach(([id,baseSc])=>{
            const n=M.nodes.find(x=>x.id===id);
            if(n){n.sc=+(baseSc*f).toFixed(3);syncNodeDims(n)}
        });
        Object.entries(scaling.prev.strokes).forEach(([id,baseSc])=>{
            const s=M.strokes.find(x=>x.id===id);
            if(s)s.sc=+(baseSc*f).toFixed(3);
        });
    };
    const cancelInteractiveScale=()=>{
        if(!scaling)return;
        Object.entries(scaling.prev.nodes).forEach(([id,baseSc])=>{
            const n=M.nodes.find(x=>x.id===id);
            if(n){n.sc=baseSc;syncNodeDims(n)}
        });
        Object.entries(scaling.prev.strokes).forEach(([id,baseSc])=>{
            const s=M.strokes.find(x=>x.id===id);
            if(s)s.sc=baseSc;
        });
        scaling=null;
        draw();
    };
    const confirmInteractiveScale=()=>{
        if(!scaling)return;
        scaling=null;
        save();
        draw();
    };
    const openScaleDialog=async()=>{
        const target=sel||(multiSel.nodes.size===1?{type:'node',id:[...multiSel.nodes][0]}:null);
        if(!target)return alert('Selecione um nó, imagem ou desenho primeiro (ou use a tecla S com ele selecionado).');
        let curSc=1;
        if(target.type==='node'){const n=M.nodes.find(x=>x.id===target.id);if(n)curSc=n.sc||1}
        else{const s=M.strokes.find(x=>x.id===target.id);if(s)curSc=s.sc||1}
        const val=await ask(`Multiplicador de escala (atual: ${curSc.toFixed(2)}x, ex: 1.5 para aumentar 50%):`,String(curSc.toFixed(2)));
        if(val==null)return;
        const num=parseFloat(String(val).replace(',','.'));
        if(isNaN(num)||num<=0)return alert('Digite um número maior que 0.');
        const clamped=Math.max(0.2,Math.min(6,num));
        if(target.type==='node'){
            const n=M.nodes.find(x=>x.id===target.id);
            if(n){n.sc=+clamped.toFixed(3);syncNodeDims(n)}
        }else{
            const s=M.strokes.find(x=>x.id===target.id);
            if(s)M.strokes.filter(x=>x.g===s.g).forEach(st=>{st.sc=+clamped.toFixed(3)});
        }
        save();draw();
    };
    const openGuideModal=()=>{
        modal(`<h3>Guia e Atalhos — Mapa Mental</h3>
         <div style="display:flex;flex-direction:column;gap:8px;max-height:65vh;overflow-y:auto;font-size:13px">
          <div class=li><b>S</b><span>Com um nó, imagem ou desenho selecionado: entra no modo de escala (estilo Blender). Mova o mouse para aumentar/diminuir e clique para fixar (ou <b>Esc</b> cancela).</span></div>
          <div class=li><b>🔍 Escala</b><span>Define um multiplicador numérico exato de escala para o item selecionado.</span></div>
          <div class=li><b>Ctrl + arrastar</b><span>Ativa a seleção por área automaticamente em qualquer ferramenta.</span></div>
          <div class=li><b>Alt + arrastar</b><span>Deseleciona por área os itens dentro da caixa (funciona também na ferramenta <b>Área</b> sem precisar de Ctrl).</span></div>
          <div class=li><b>Botão direito na Área</b><span>Arrastar com botão direito na ferramenta <b>Área</b> (ou com Ctrl/Alt) faz uma caixa vermelha para deselecionar.</span></div>
          <div class=li><b>Ctrl ou Shift + clicar</b><span>Adiciona ou alterna vários itens na seleção múltipla; arrastar um item selecionado move todos juntos.</span></div>
          <div class=li><b>Remover linhas</b><span>Clique na linha (Mover, Borracha ou Ligar), use botão direito nela ou conecte dois nós já ligados para desconectar.</span></div>
          <div class=li><b>Botão do meio (Roda)</b><span>Arrasta apenas a visão do mapa mental (nunca move nós, imagens ou desenhos).</span></div>
          <div class=li><b>Ctrl + V</b><span>Cola um arquivo da área de transferência direto no mapa (sem ir para a galeria; ao excluir o nó ou mapa, é apagado permanentemente).</span></div>
          <div class=li><b>Arrastar arquivo</b><span>Solta arquivos diretamente no canvas para criar nós no mapa.</span></div>
          <div class=li><b>Duplo clique</b><span>Edita texto do nó, abre vídeo ou baixa arquivo colado no mapa.</span></div>
          <div class=li><b>Botão direito</b><span>No vazio, adiciona um nó; sobre linha, nó ou desenho, oferece remover/excluir.</span></div>
          <div class=li><b>Delete</b><span>Exclui o nó, desenho ou seleção múltipla selecionada.</span></div>
          <div class=li><b>Scroll do mouse</b><span>Aproxima ou afasta o zoom do mapa.</span></div>
         </div>`);
    };
    const tools=[
        ["mover","✋ Mover","Arraste para mover, clique para selecionar (Ctrl/Shift+clique = multi, Ctrl+arraste = Área, Alt+arraste = Deselecionar)"],
        ["area","🔲 Área","Arraste para selecionar vários (Botão direito ou Alt+arraste = Deselecionar)"],
        ["no","＋ Nó","Clique para criar nó de texto"],
        ["ligar","🔗 Ligar","Clique num nó e depois em outro (ou clique numa linha para remover)"],
        ["desenhar","✏️ Desenhar","Desenhe livremente"],
        ["borracha","🧽 Borracha","Apaga pedaços de desenho ou linhas"]
    ];
    const tb=()=>{
        $('#tb').innerHTML=`<select id=mp style="max-width:150px">${D.maps.map(x=>`<option value=${x.id} ${x==M?'selected':''}>${E(x.n)}</option>`)}</select><button id=mgr>📋 Mapas</button>`+tools.map(([k,l,t])=>`<button class="${k==tool?'p':''}" data-k=${k} title="${t}">${l}</button>`).join('')+`<input type=color id=co value="${col}" title="Cor"><input type=range id=wd min=1 max=24 value=${wd} style="padding:0;width:90px"><button id=pv class="${useP?'p':''}" title="Pressão">🖊</button><button id=scBtn title="Escalar elemento selecionado (Atalho: S)">🔍 Escala</button><button id=pn>📌 Pin</button><button id=de>🗑 Apagar sel.</button><button id=dg>🧹 Limpar desenho</button><button id=ce>⊕ Centralizar</button><button id=guideBtn title="Ver atalhos e guia">📖 Guias</button>`;
        $$('#tb [data-k]').forEach(b=>b.onclick=()=>{tool=b.dataset.k;A=null;mousePos=null;tb()});
        $('#co').oninput=e=>{col=e.target.value;if(sel&&sel.type==='node'){const n=M.nodes.find(n=>n.id===sel.id);if(n){n.c=col;save();draw()}}};
        $('#wd').oninput=e=>wd=+e.target.value;
        $('#pv').onclick=()=>{useP=!useP;tb()};
        $('#scBtn').onclick=openScaleDialog;
        $('#guideBtn').onclick=openGuideModal;
        $('#mgr').onclick=()=>mapManager();
        $('#mp').onchange=e=>{D.cfg.mapa=e.target.value;save();go("Mapa")};
        $('#pn').onclick=()=>pinItemDialog();
        $('#de').onclick=delSel;
        $('#dg').onclick=async()=>{
            if(M.strokes.length&&await askConfirm('Apagar TODOS os desenhos? (nós/pins mantidos)')){
                M.strokes=[];M.edges=M.edges.filter(([a,b])=>PT(a)&&PT(b));save();draw();
            }
        };
        $('#ce').onclick=()=>{V.x=0;V.y=0;V.k=1;save();draw()};
    };
    tb();
    const s2=e=>{const r=cv.getBoundingClientRect();return[(e.clientX-r.left)*cv.width/r.width,(e.clientY-r.top)*cv.height/r.height]};
    const w=(a,b)=>[(a-V.x)/V.k,(b-V.y)/V.k];
    const readFileAsDataURL=file=>new Promise((resolve,reject)=>{
        const reader=new FileReader();
        reader.onload=()=>resolve(reader.result);
        reader.onerror=()=>reject(reader.error||new Error('Falha ao ler arquivo'));
        reader.readAsDataURL(file);
    });
    const addLocalMapFile=async(file,px,py)=>{
        if(!file||file.size===0)return;
        const dataUrl=await readFileAsDataURL(file);
        const extKind=typeof KIND==='function'?KIND(file.name):'';
        const isImg=extKind==='img'||/^image\//i.test(file.type);
        const isVid=extKind==='video'||/^video\//i.test(file.type);
        const nd={
            id:uid(),
            x:px,
            y:py,
            c:col,
            sc:1,
            mapOnly:true,
            fileName:file.name,
            fileKind:isImg?'img':isVid?'video':'file'
        };
        if(isImg)nd.src=dataUrl;
        else if(isVid)nd.video=dataUrl;
        else{
            nd.fileData=dataUrl;
            nd.t=`📎 ${file.name}`;
        }
        M.nodes.push(nd);
    };
    const nodeDisplay=n=>{
        if(n.video)return{type:'video',src:n.video};
        if(n.src)return{type:'img',src:n.src};
        if(n.item){
            const it=byId(n.item);
            if(!it)return{type:'text',label:'📌 (removido)'};
            const f=(it.files||[]).find(f=>f.k==='img'||f.k==='kra'||f.k==='video');
            if(f){
                if(f.k==='img'||f.k==='kra')return{type:'img',src:srcOf(f,f.k==='kra')};
                if(f.k==='video')return{type:'video',src:srcOf(f)};
            }
            return{type:'text',label:(ico(it.t)||'📌')+' '+(it.title||it.t)};
        }
        return{type:'text',label:n.t||'…'};
    };
    function size(){cv.width=cv.clientWidth*devicePixelRatio;cv.height=Math.max(420,innerHeight-230)*devicePixelRatio;cv.style.height=cv.height/devicePixelRatio+'px';draw()}
    function draw(){
        x.setTransform(1,0,0,1,0,0);x.clearRect(0,0,cv.width,cv.height);
        const d=devicePixelRatio;
        x.setTransform(V.k*d,0,0,V.k*d,V.x*d,V.y*d);
        x.lineCap=x.lineJoin='round';
        const tx=getComputedStyle(document.body).color;
        const selGroup=selGroupIds();const selSet=new Set(selGroup);
        const multiStrokeSet=new Set();
        M.strokes.forEach(s=>{if(multiSel.strokes.has(s.g))multiStrokeSet.add(s.id)});
        M.strokes.concat(cur?[cur]:[]).forEach(s=>{
            const pts=strokePoints(s),sc=getStrokeScale(s);
            x.strokeStyle=s.c;x.beginPath();
            if(pts.length===1){x.lineWidth=s.w*sc;x.lineTo(pts[0][0]+0.1,pts[0][1]);x.stroke()}
            else{
                for(let i=1;i<pts.length;i++){
                    const a=pts[i-1],b=pts[i];
                    const pw=b[2]!=null?Math.max(0.15,b[2]):1;
                    x.lineWidth=s.w*sc*pw;x.beginPath();x.moveTo(a[0],a[1]);x.lineTo(b[0],b[1]);x.stroke();
                }
            }
            if((selSet.has(s.id)||multiStrokeSet.has(s.id))&&pts.length){
                const xs=pts.map(q=>q[0]),ys=pts.map(q=>q[1]),pd=s.w*sc+8;
                x.save();x.setLineDash([6,5]);x.strokeStyle='#3ddc97';x.lineWidth=2;
                x.strokeRect(Math.min(...xs)-pd,Math.min(...ys)-pd,Math.max(...xs)-Math.min(...xs)+2*pd,Math.max(...ys)-Math.min(...ys)+2*pd);
                x.restore();
            }
        });
        x.strokeStyle=tx;x.globalAlpha=.45;x.lineWidth=2;
        M.edges.forEach(([a,b])=>{
            a=PT(a);b=PT(b);if(!a||!b)return;
            const mx=(a[0]+b[0])/2;
            x.beginPath();x.moveTo(a[0],a[1]);x.bezierCurveTo(mx,a[1],mx,b[1],b[0],b[1]);x.stroke();
        });
        x.globalAlpha=1;
        if(A&&mousePos&&tool==='ligar'){
            const src=PT(A);
            if(src){
                x.strokeStyle=col;x.lineWidth=2;x.setLineDash([8,4]);x.globalAlpha=.8;
                x.beginPath();x.moveTo(src[0],src[1]);x.lineTo(mousePos[0],mousePos[1]);x.stroke();
                x.setLineDash([]);x.globalAlpha=1;
                x.fillStyle=col;x.beginPath();x.arc(mousePos[0],mousePos[1],5,0,7);x.fill();
            }
        }
        if(rubber){
            const isDeselect=!!rubber.deselect;
            x.save();
            x.strokeStyle=isDeselect?'#ff6b6b':'#3ddc97';
            x.lineWidth=1.5;x.setLineDash([6,4]);
            x.fillStyle=isDeselect?'rgba(255,107,107,.12)':'rgba(61,220,151,.12)';
            const x1=Math.min(rubber[0],rubber[2]),y1=Math.min(rubber[1],rubber[3]);
            const w1=Math.abs(rubber[2]-rubber[0]),h1=Math.abs(rubber[3]-rubber[1]);
            x.fillRect(x1,y1,w1,h1);x.strokeRect(x1,y1,w1,h1);
            x.restore();
        }
        M.nodes.forEach(n=>{
            const disp=nodeDisplay(n);
            const sc=n.sc||1;
            if(disp.type==='video'){
                const im=VID_FRAME[disp.src]!==undefined?VID_FRAME[disp.src]:(getVideoFrame(disp.src),null);
                if(im&&im.complete&&im.naturalWidth){
                    const MAXP=280;const baseK=Math.min(MAXP/im.naturalWidth,MAXP/im.naturalHeight);
                    n._baseW=im.naturalWidth*baseK;n._baseH=im.naturalHeight*baseK;
                    n.w=n._baseW*sc;n.h=n._baseH*sc;
                    x.save();x.shadowColor='rgba(0,0,0,.35)';x.shadowBlur=14;
                    x.beginPath();x.roundRect(n.x-n.w/2,n.y-n.h/2,n.w,n.h,10);x.fillStyle='#000';x.fill();x.clip();
                    x.drawImage(im,n.x-n.w/2,n.y-n.h/2,n.w,n.h);
                    x.restore();
                }else{
                    n._baseW=180;n._baseH=110;
                    n.w=180*sc;n.h=110*sc;
                    x.fillStyle='rgba(20,20,20,.6)';x.beginPath();x.roundRect(n.x-n.w/2,n.y-n.h/2,n.w,n.h,10);x.fill();
                }
                x.fillStyle='rgba(0,0,0,.55)';x.beginPath();x.arc(n.x,n.y,26*Math.max(0.6,Math.min(1.5,sc)),0,7);x.fill();
                x.fillStyle='#fff';x.beginPath();x.moveTo(n.x-8,n.y-12);x.lineTo(n.x+14,n.y);x.lineTo(n.x-8,n.y+12);x.closePath();x.fill();
                if((sel&&sel.type==='node'&&sel.id===n.id)||multiSel.nodes.has(n.id)){
                    x.strokeStyle='#3ddc97';x.lineWidth=3;x.beginPath();x.roundRect(n.x-n.w/2,n.y-n.h/2,n.w,n.h,10);x.stroke();
                }
                return;
            }
            if(disp.type==='img'){
                const im=IM(disp.src);
                if(im.complete&&im.naturalWidth){
                    const MAXP=280;const baseK=Math.min(MAXP/im.naturalWidth,MAXP/im.naturalHeight);
                    n._baseW=im.naturalWidth*baseK;n._baseH=im.naturalHeight*baseK;
                    n.w=n._baseW*sc;n.h=n._baseH*sc;
                    x.save();x.shadowColor='rgba(0,0,0,.35)';x.shadowBlur=14;
                    x.beginPath();x.roundRect(n.x-n.w/2,n.y-n.h/2,n.w,n.h,10);x.fillStyle='#000';x.fill();x.clip();
                    x.drawImage(im,n.x-n.w/2,n.y-n.h/2,n.w,n.h);
                    x.restore();
                    if((sel&&sel.type==='node'&&sel.id===n.id)||multiSel.nodes.has(n.id)){
                        x.strokeStyle='#3ddc97';x.lineWidth=3;x.beginPath();x.roundRect(n.x-n.w/2,n.y-n.h/2,n.w,n.h,10);x.stroke();
                    }
                }else{
                    n._baseW=160;n._baseH=120;
                    n.w=160*sc;n.h=120*sc;
                    x.strokeStyle='rgba(128,128,128,.4)';x.setLineDash([4,4]);x.strokeRect(n.x-n.w/2,n.y-n.h/2,n.w,n.h);x.setLineDash([]);
                }
                return;
            }
            const fsz=Math.max(10,14*sc);
            x.font=`600 ${fsz.toFixed(1)}px Segoe UI`;x.textAlign="center";x.textBaseline="middle";
            n.h=38*sc;n.w=Math.max(60*sc,x.measureText(disp.label).width+30*sc);
            x.save();x.shadowColor="rgba(0,0,0,.3)";x.shadowBlur=14;x.shadowOffsetY=4;
            x.fillStyle=n.c||"#8b9cff";x.beginPath();x.roundRect(n.x-n.w/2,n.y-n.h/2,n.w,n.h,n.h/2);x.fill();
            x.restore();
            if((sel&&sel.type==='node'&&sel.id===n.id)||multiSel.nodes.has(n.id)){
                x.strokeStyle='#3ddc97';x.lineWidth=3;x.stroke();
            }else if(n.id===A){
                x.strokeStyle=col;x.lineWidth=3;x.stroke();
            }
            const c=n.c||"#8b9cff",hx=parseInt(c.slice(1,3),16),hy=parseInt(c.slice(3,5),16),hz=parseInt(c.slice(5,7),16);
            x.fillStyle=hx*.3+hy*.6+hz*.1>150?"#111":"#fff";
            x.fillText(disp.label,n.x,n.y);
        });
        if(scaling&&mousePos){
            const[cx,cy]=scaling.center;
            x.save();
            x.strokeStyle='#3ddc97';x.lineWidth=1.5;x.setLineDash([5,4]);
            x.beginPath();x.moveTo(cx,cy);x.lineTo(mousePos[0],mousePos[1]);x.stroke();
            x.setLineDash([]);
            x.fillStyle='rgba(15,18,30,.85)';
            x.beginPath();x.roundRect(mousePos[0]+12,mousePos[1]-26,118,22,6);x.fill();
            x.font="600 12px Segoe UI";x.textAlign="left";x.textBaseline="middle";x.fillStyle="#3ddc97";
            x.fillText(`Escala: ${scaling.factor.toFixed(2)}x`,mousePos[0]+18,mousePos[1]-15);
            x.restore();
        }
    }
    const buildGroupPan=startPx=>{
        const nodeOrig={};
        multiSel.nodes.forEach(nid=>{
            const nd=M.nodes.find(x=>x.id===nid);
            if(nd)nodeOrig[nid]={x:nd.x,y:nd.y};
        });
        const strokeOrig={};
        multiSel.strokes.forEach(gid=>{
            strokeOrig[gid]=M.strokes.filter(x=>x.g===gid).map(st=>({s:st,p:st.p.map(q=>[...q])}));
        });
        return{multiGroup:true,lx:startPx[0],ly:startPx[1],nodeOrig,strokeOrig};
    };
    cv.onpointerdown=async e=>{
        if(scaling){
            confirmInteractiveScale();
            return;
        }
        const[sx,sy]=s2(e),[px,py]=w(sx/devicePixelRatio,sy/devicePixelRatio);
        mousePos=[px,py];
        if(e.button===2){
            if(tool==="area"||e.ctrlKey||e.metaKey||e.altKey){
                cv.setPointerCapture(e.pointerId);
                dn=1;
                rubber=[px,py,px,py];
                rubber.deselect=true;
                draw();
            }
            return;
        }
        cv.setPointerCapture(e.pointerId);
        dn=1;
        if(e.button===1){
            e.preventDefault();
            pan={camOnly:true,sx:e.clientX,sy:e.clientY,vx:V.x,vy:V.y};
            draw();
            return;
        }
        if(e.altKey){
            rubber=[px,py,px,py];
            rubber.deselect=true;
            draw();
            return;
        }
        if(tool==="area"){
            rubber=[px,py,px,py];
            rubber.deselect=false;
            draw();
            return;
        }
        if(e.ctrlKey||e.metaKey){
            rubber=[px,py,px,py];
            rubber.deselect=false;
            draw();
            return;
        }
        const n=hit(px,py),sk=n?null:hitS(px,py,true),tg=n||sk;
        if(tool=="mover"&&n&&n.video&&!e.shiftKey){openVideoModal(n.video);return}
        if(tool=="desenhar"){
            let g=null;
            for(let i=M.strokes.length-1;i>=Math.max(0,M.strokes.length-12);i--){
                const o=M.strokes[i];if(!o.p.length)continue;
                const oE=o.p[o.p.length-1],oS=o.p[0];
                const dE=Math.hypot(oE[0]-px,oE[1]-py),dS=Math.hypot(oS[0]-px,oS[1]-py);
                if(Math.min(dE,dS)<90){g=o.g;break}
            }
            cur={id:uid(),g:g||uid(),c:col,w:wd,sc:1,p:[[px,py,e.pressure||1]],ts:Date.now()};
        }else if(tool=="borracha"){
            const eIdx=!n&&!sk?hitEdgeIndex(px,py,12):-1;
            if(eIdx>=0){await removeEdgeAt(eIdx)}
            else{erase(px,py)}
        }else if(tool=="ligar"){
            if(tg){
                if(A&&A!=tg.id){
                    const k=M.edges.findIndex(q=>q.includes(A)&&q.includes(tg.id));
                    k>=0?M.edges.splice(k,1):M.edges.push([A,tg.id]);
                    A=null;mousePos=null;save();
                }else{A=tg.id;mousePos=[px,py]}
            }else{
                const eIdx=hitEdgeIndex(px,py,12);
                if(eIdx>=0){A=null;mousePos=null;await removeEdgeAt(eIdx)}
                else{A=null;mousePos=null}
            }
        }else if(tool=="no"&&!n){add(px,py)}
        else if(tool=="mover"){
            if(!tg){
                const eIdx=hitEdgeIndex(px,py,10);
                if(eIdx>=0){
                    dn=null;
                    await removeEdgeAt(eIdx);
                    return;
                }
            }
            const hasMulti=multiSel.nodes.size>0||multiSel.strokes.size>0;
            if(e.shiftKey&&tg){
                if(sel&&sel.type==='node')multiSel.nodes.add(sel.id);
                else if(sel&&sel.type==='stroke'){const ps=M.strokes.find(s=>s.id===sel.id);if(ps&&ps.g)multiSel.strokes.add(ps.g)}
                if(n)multiSel.nodes.add(n.id);
                else if(sk&&sk.g)multiSel.strokes.add(sk.g);
                syncSingleSelWithMulti();
                pan=buildGroupPan([px,py]);
            }else if(hasMulti&&tg&&((n&&multiSel.nodes.has(n.id))||(sk&&sk.g&&multiSel.strokes.has(sk.g)))){
                pan=buildGroupPan([px,py]);
            }else{
                sel=tg?(n?{type:'node',id:n.id}:{type:'stroke',id:tg.id}):null;
                multiSel={strokes:new Set(),nodes:new Set()};
                pan=n?{n,ox:px-n.x,oy:py-n.y}:sk?{s:sk,lx:px,ly:py}:{sx:e.clientX,sy:e.clientY,vx:V.x,vy:V.y};
            }
        }
        draw();
    };
    cv.onpointermove=e=>{
        const[sx,sy]=s2(e),[px,py]=w(sx/devicePixelRatio,sy/devicePixelRatio);
        mousePos=[px,py];
        if(scaling){
            const[cx,cy]=scaling.center;
            const curDist=Math.max(8,Math.hypot(px-cx,py-cy));
            applyScaleFactor(curDist/scaling.startDist);
            draw();
            return;
        }
        if(!dn){
            if(A&&tool==='ligar')draw();
            return;
        }
        if(pan&&pan.camOnly){
            V.x=pan.vx+(e.clientX-pan.sx);
            V.y=pan.vy+(e.clientY-pan.sy);
            draw();
            return;
        }
        if(rubber){rubber[2]=px;rubber[3]=py;draw();return}
        if(cur){
            const l=cur.p[cur.p.length-1],d=Math.hypot(px-l[0],py-l[1]),k=Math.max(1,Math.ceil(d/4));
            const pr=useP?(e.pressure||1):1;
            for(let j=1;j<=k;j++)cur.p.push([l[0]+(px-l[0])*j/k,l[1]+(py-l[1])*j/k,pr]);
        }else if(tool=="borracha"){erase(px,py)}
        else if(pan&&pan.multiGroup){
            const dx=px-pan.lx,dy=py-pan.ly;
            Object.entries(pan.nodeOrig).forEach(([nid,orig])=>{
                const nd=M.nodes.find(x=>x.id===nid);
                if(nd){nd.x=orig.x+dx;nd.y=orig.y+dy}
            });
            Object.values(pan.strokeOrig).forEach(list=>{
                list.forEach(({s,p})=>{
                    for(let i=0;i<p.length;i++){s.p[i][0]=p[i][0]+dx;s.p[i][1]=p[i][1]+dy}
                });
            });
        }
        else if(pan&&pan.n){pan.n.x=px-pan.ox;pan.n.y=py-pan.oy}
        else if(pan&&pan.s){
            const dx=px-pan.lx,dy=py-pan.ly;
            const g=pan.s.g;
            const groupStrokes=g?M.strokes.filter(x=>x.g===g):[pan.s];
            groupStrokes.forEach(s=>{
                if(!s._orig)s._orig=s.p.map(q=>[...q]);
                s.p.forEach((q,i)=>{q[0]=s._orig[i][0]+dx;q[1]=s._orig[i][1]+dy});
            });
        }
        else if(pan){V.x=pan.vx+(e.clientX-pan.sx);V.y=pan.vy+(e.clientY-pan.sy)}
        draw();
    };
    cv.onpointerup=()=>{
        if(cur){M.strokes.push(cur);cur=null}
        if(rubber){
            const[x1,y1,x2,y2]=rubber;
            const isDeselect=!!rubber.deselect;
            const X1=Math.min(x1,x2),X2=Math.max(x1,x2),Y1=Math.min(y1,y2),Y2=Math.max(y1,y2);
            if(isDeselect){
                M.strokes.forEach(s=>{
                    const pts=strokePoints(s);
                    const inBox=pts.some(q=>q[0]>=X1&&q[0]<=X2&&q[1]>=Y1&&q[1]<=Y2);
                    if(inBox&&s.g)multiSel.strokes.delete(s.g);
                });
                M.nodes.forEach(n=>{
                    if(n.x>=X1&&n.x<=X2&&n.y>=Y1&&n.y<=Y2)multiSel.nodes.delete(n.id);
                });
                if(sel){
                    if(sel.type==='node'){
                        const n=M.nodes.find(x=>x.id===sel.id);
                        if(n&&n.x>=X1&&n.x<=X2&&n.y>=Y1&&n.y<=Y2)sel=null;
                    }else if(sel.type==='stroke'){
                        const s=M.strokes.find(x=>x.id===sel.id);
                        if(s){
                            const pts=strokePoints(s);
                            if(pts.some(q=>q[0]>=X1&&q[0]<=X2&&q[1]>=Y1&&q[1]<=Y2))sel=null;
                        }
                    }
                }
                syncSingleSelWithMulti();
            }else{
                multiSel={strokes:new Set(),nodes:new Set()};
                M.strokes.forEach(s=>{const pts=strokePoints(s);const inBox=pts.some(q=>q[0]>=X1&&q[0]<=X2&&q[1]>=Y1&&q[1]<=Y2);if(inBox&&s.g)multiSel.strokes.add(s.g)});
                M.nodes.forEach(n=>{if(n.x>=X1&&n.x<=X2&&n.y>=Y1&&n.y<=Y2)multiSel.nodes.add(n.id)});
                syncSingleSelWithMulti();
            }
            rubber=null;
        }
        M.strokes.forEach(s=>{if(s._orig)delete s._orig});
        dn=null;pan=null;save();draw();
    };
    cv.oncontextmenu=async e=>{
        e.preventDefault();
        if(scaling){cancelInteractiveScale();return}
        const[sx,sy]=s2(e),[px,py]=w(sx/devicePixelRatio,sy/devicePixelRatio);
        mousePos=[px,py];
        const s=[...M.strokes].reverse().find(s=>{
            const pts=strokePoints(s),sc=getStrokeScale(s);
            return pts.some(q=>Math.hypot(q[0]-px,q[1]-py)<15+(s.w*sc)/2);
        });
        if(s){
            if(await askConfirm('Apagar este desenho inteiro?')){
                const g=s.g;M.strokes=M.strokes.filter(q=>q.g!==g);
                M.edges=M.edges.filter(([a,b])=>(M.strokes.find(x=>x.id===a)||M.nodes.find(n=>n.id===a))&&(M.strokes.find(x=>x.id===b)||M.nodes.find(n=>n.id===b)));
                save();draw();
            }
        }else{
            const n=hit(px,py);
            if(n){
                if(await askConfirm('Excluir este nó e seu arquivo permanentemente?')){
                    removeNodesByIds([n.id]);
                    if(sel&&sel.type==='node'&&sel.id===n.id)sel=null;
                    save();draw();
                }
                return;
            }
            const eIdx=hitEdgeIndex(px,py,12);
            if(eIdx>=0){
                ctxMenu(e.clientX,e.clientY,[
                    {label:'✂️ Remover linha de ligação',fn:()=>removeEdgeAt(eIdx)},
                    {label:'➕ Adicionar nó aqui',fn:()=>add(px,py)}
                ]);
                return;
            }
            ctxMenu(e.clientX,e.clientY,[
                {label:'➕ Adicionar nó aqui',fn:()=>add(px,py)},
                {label:'📖 Guias e atalhos',fn:openGuideModal}
            ]);
        }
    };
    const erase=(px,py)=>{
        const r=10+wd,out=[];let ch=0;
        const mk=(s,seg)=>Object.assign({},s,{id:uid(),g:uid(),p:seg});
        M.strokes.forEach(s=>{
            const sc=getStrokeScale(s);
            if(!s.p.some(q=>Math.hypot(q[0]-px,q[1]-py)<r+(s.w*sc)/2)){out.push(s);return}
            ch=1;let seg=[];
            s.p.forEach(q=>{if(Math.hypot(q[0]-px,q[1]-py)<r+(s.w*sc)/2){if(seg.length)out.push(mk(s,seg));seg=[]}else seg.push(q)});
            if(seg.length)out.push(mk(s,seg));
        });
        if(ch){M.strokes=out;save()}
    };
    const add=async(px,py)=>{const t=await ask("Texto do nó");if(t){M.nodes.push({id:uid(),x:px,y:py,t,c:col,sc:1});save();draw()}};
    cv.ondblclick=async e=>{
        const[sx,sy]=s2(e),[px,py]=w(sx/devicePixelRatio,sy/devicePixelRatio),n=hit(px,py);
        if(!n)return tool=="mover"&&add(px,py);
        if(n.video)return openVideoModal(n.video);
        if(n.fileData){
            const a=document.createElement('a');
            a.href=n.fileData;
            a.download=n.fileName||'arquivo';
            a.click();
            return;
        }
        if(n.src)return;
        if(n.item)return byId(n.item)&&editFoto(n.item);
        const t=await ask("Editar nó",n.t);if(t!=null){n.t=t;save();draw()}
    };
    cv.addEventListener('redraw',()=>draw());
    cv.ondragover=e=>e.preventDefault();
    cv.ondrop=async e=>{
        if(!e.dataTransfer.types.includes('Files'))return;
        e.preventDefault();e.stopPropagation();
        const[sx,sy]=s2(e);let[px,py]=w(sx/devicePixelRatio,sy/devicePixelRatio);
        for(const f of e.dataTransfer.files){
            if(f.size===0)continue;
            const n=await up(f),k=KIND(f.name),nd={id:uid(),x:px,y:py,c:col,sc:1};
            if(k==='img')nd.src='midia/'+n;
            else if(k==='kra')nd.src='api/kra?name='+n;
            else if(k==='video')nd.video='midia/'+n;
            else nd.t=f.name;
            M.nodes.push(nd);px+=40;py+=40;
        }
        save();draw();
    };
    cv.onwheel=e=>{
        e.preventDefault();
        const[sx,sy]=s2(e),a=sx/devicePixelRatio,b=sy/devicePixelRatio;
        const k=Math.max(.2,Math.min(4,V.k*(e.deltaY<0?1.1:1/1.1)));
        V.x=a-(a-V.x)*k/V.k;V.y=b-(b-V.y)*k/V.k;V.k=k;
        save();draw();
    };
    if(window._mapaKeyHandler)removeEventListener('keydown',window._mapaKeyHandler);
    window._mapaKeyHandler=e=>{
        if(tab!="Mapa"||$('.md')||/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;
        if(scaling){
            if(e.key=="Escape"){e.preventDefault();cancelInteractiveScale();return}
            if(e.key=="Enter"){e.preventDefault();confirmInteractiveScale();return}
        }
        if((e.key=="s"||e.key=="S")&&!e.ctrlKey&&!e.metaKey&&!e.altKey){
            e.preventDefault();
            startInteractiveScale();
            return;
        }
        if(e.key=="Delete")delSel();
    };
    addEventListener('keydown',window._mapaKeyHandler);

    if(window._mapaPasteHandler)removeEventListener('paste',window._mapaPasteHandler);
    window._mapaPasteHandler=async e=>{
        if(tab!="Mapa"||$('.md')||/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName))return;
        const files=e.clipboardData&&e.clipboardData.files;
        if(!files||!files.length)return;
        e.preventDefault();
        let[px,py]=mousePos||w(cv.clientWidth/2,cv.clientHeight/2);
        for(const f of files){
            if(!f||f.size===0)continue;
            await addLocalMapFile(f,px,py);
            px+=36;py+=36;
        }
        save();draw();
    };
    addEventListener('paste',window._mapaPasteHandler);

    IMListeners.push(()=>{if(tab==='Mapa')draw()});
    size();
    onresize=()=>{if(tab=="Mapa")size()};

    async function pinItemDialog(){
        const items=D.items.slice(0,300);
        const m=modal(`<h3>Fixar item no mapa</h3>
         <div style="display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px;max-height:65vh;overflow-y:auto">
         ${items.map(i=>{
             const t=(i.files||[]).find(f=>f.k==='img'||f.k==='kra'||f.k==='video');
             let src='';
             if(t){
                 if(t.k==='kra')src=srcOf(t,true);
                 else if(t.k==='img')src=srcOf(t);
                 else if(t.k==='video'&&isPlayableVideo(t))src=srcOf(t);
             }
             return `<div class=li data-i=${i.id} style="flex-direction:column;align-items:flex-start;gap:6px;padding:8px;background:var(--gl);border-radius:10px;cursor:pointer" title="${E(i.title||i.t)}">
              ${src?(t.k==='video'?`<video src="${src}#t=0.1" preload="metadata" muted style="width:100%;height:110px;object-fit:cover;border-radius:6px" draggable="false"></video>`:`<img src="${src}" style="width:100%;height:110px;object-fit:cover;border-radius:6px" draggable="false" onerror="this.style.display='none'">`):`<div style="width:100%;height:110px;display:grid;place-items:center;font-size:40px;background:rgba(128,128,128,.1);border-radius:6px">${ico(i.t)}</div>`}
              <b style="font-size:12px;width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(i.title||'(sem título)')}</b>
             </div>`;
         }).join('')||'<p class=mu>Nenhum item.</p>'}
         </div>
         <div class=row style="margin-top:12px"><button id=fromGal>🖼 Escolher imagem da galeria</button></div>`);
        $$('.li',m).forEach(el=>el.onclick=()=>{
            const p=w(cv.width/2,cv.height/2);
            M.nodes.push({id:uid(),x:p[0],y:p[1],item:el.dataset.i,c:col,sc:1});
            save();m.close();draw();
        });
        $('#fromGal',m).onclick=async()=>{
            const f=await pickFromGallery('img');
            if(!f)return;
            const p=w(cv.width/2,cv.height/2);
            M.nodes.push({id:uid(),x:p[0],y:p[1],src:srcOf(f,f.k==='kra'),c:col,sc:1});
            save();m.close();draw();
        };
    }
}

function mapManager(){
    const m=modal(`<h3>Mapas mentais</h3><div id=ml></div><div class=row style="margin-top:10px"><button class=p id=mn>+ Novo mapa</button></div>`);
    const render=()=>{
        $('#ml',m).innerHTML=D.maps.map(x=>`<div class=li><span>${E(x.n)}${x.id==D.cfg.mapa?' ✓':''}</span><span><button data-o=${x.id}>Abrir</button> <button data-r=${x.id}>Renomear</button> <button data-x=${x.id}>Excluir</button></span></div>`).join('');
        $$('[data-o]',m).forEach(b=>b.onclick=()=>{D.cfg.mapa=b.dataset.o;save();m.close();go('Mapa')});
        $$('[data-r]',m).forEach(b=>b.onclick=async()=>{const mp=D.maps.find(x=>x.id==b.dataset.r);const n=await ask('Renomear mapa',mp.n);if(n){mp.n=n;save();render()}});
        $$('[data-x]',m).forEach(b=>b.onclick=async()=>{
            if(D.maps.length<=1)return alert('Precisa ter pelo menos 1 mapa.');
            if(await askConfirm('Excluir este mapa permanentemente?')){
                const removedMap=D.maps.find(x=>x.id==b.dataset.x);
                if(removedMap&&(removedMap.nodes||[]).length){
                    removedMap.nodes.forEach(n=>{delete n.src;delete n.video;delete n.fileData;delete n.fileName;delete n.fileKind;delete n.mapOnly});
                }
                D.maps=D.maps.filter(x=>x.id!=b.dataset.x);
                if(D.cfg.mapa==b.dataset.x)D.cfg.mapa=D.maps[0].id;
                save();render();
            }
        });
    };
    render();
    $('#mn',m).onclick=async()=>{
        const n=await ask('Novo mapa','Mapa '+(D.maps.length+1));
        if(n){const x=Object.assign(mp0(),{id:uid(),n});D.maps.push(x);D.cfg.mapa=x.id;save();render()}
    };
}