/* PICTURE-IN-PICTURE (janelinha flutuante) — parte da TELA.
   O funcionamento da janelinha em si fica em pip_popup.py (pasta principal), usado pela galeria e pelo navegador.
   • Pip.abrir(arquivo, elemento) → abre foto/GIF/vídeo da galeria na janelinha (a galeria só passa os dados)
   • o aviso no canto do programa (com "Desligar fantasma" e ✕) mostra TODAS as janelinhas, inclusive as do navegador,
     e sai do caminho quando uma janelinha ficaria por cima dele. */
(() => {
async function abrir(f,el){
    const vid=f.k==='video',img=f.k==='img';
    if(!vid&&!img){toast('Picture-in-Picture serve para foto, GIF e vídeo');return false}
    let nw=vid?(el&&el.videoWidth):(el&&el.naturalWidth),nh=vid?(el&&el.videoHeight):(el&&el.naturalHeight);
    if(!nw||!nh){nw=16;nh=9}
    const ar=nh/nw,base=420;let w=base,h=Math.round(base*ar);if(ar>1){h=base;w=Math.round(base/ar)}
    w=Math.max(160,w);h=Math.max(100,h);
    const pc=(D.cfg&&D.cfg.pip)||{};
    const body={src:srcOf(f),kind:vid?'video':'img',start:vid?((el&&el.currentTime)||0):0,w,h,opacity:pc.opacity??pc.op??1,ghost:!!pc.ghost,title:f.o||''};
    try{const r=await(await fetch('api/pip?t='+TK,{method:'POST',body:JSON.stringify(body)})).json();if(r&&r.ok){setTimeout(()=>window.pipRefresh&&window.pipRefresh(),600);return true}}catch(e){}
    toast('Não consegui abrir o Picture-in-Picture');return false;
}

(function(){
    let box=null,last='',busy=false;
    const ctl=(id,a)=>fetch('api/pipctl?t='+TK+'&id='+id+'&a='+a).then(()=>{last='';poll()}).catch(()=>{});
    // coloca a mensagem no canto da janela do programa que menos fica atrás de uma janela PiP
    function moveBox(x,y,fresh){
        x=Math.round(x);y=Math.round(y);
        if(box.__x==null||fresh){box.style.transition='none';box.style.translate=x+'px '+y+'px';void box.offsetWidth;box.style.transition='translate .55s cubic-bezier(.34,1.56,.64,1)';box.__x=x;box.__y=y;
            if(fresh&&box.animate)box.animate([{opacity:0,scale:'.85'},{opacity:1,scale:'1'}],{duration:320,easing:'cubic-bezier(.34,1.56,.64,1)'});return}
        if(Math.abs(box.__x-x)<2&&Math.abs(box.__y-y)<2)return;
        box.style.translate=x+'px '+y+'px';box.__x=x;box.__y=y;
        if(box.animate)box.animate([{rotate:'0deg'},{rotate:'-3deg',offset:.3},{rotate:'2deg',offset:.6},{rotate:'0deg'}],{duration:560,easing:'ease-out'});
    }
    // coloca a mensagem no canto da janela do programa que menos fica atrás de uma janela PiP
    function dodge(l,fresh){
        if(!box||box.style.display==='none')return;
        const app=l.find(p=>p.app)&&l.find(p=>p.app).app,bw=box.offsetWidth,bh=box.offsetHeight,M=14,W=innerWidth,H=innerHeight;
        let pos={x:W-bw-M,y:H-bh-M};
        if(app&&app.w>0&&W>0){
            const s=app.w/W,rects=l.filter(p=>p.w>0&&p.h>0).map(p=>({x:(p.x-app.x)/s,y:(p.y-app.y)/s,w:p.w/s,h:p.h/s}));
            const cands=[{x:W-bw-M,y:H-bh-M},{x:M,y:H-bh-M},{x:W-bw-M,y:M},{x:M,y:M}];
            let best=1e18;
            for(const c of cands){
                let ov=0;for(const r of rects){const ix=Math.max(0,Math.min(c.x+bw,r.x+r.w)-Math.max(c.x,r.x)),iy=Math.max(0,Math.min(c.y+bh,r.y+r.h)-Math.max(c.y,r.y));ov+=ix*iy}
                if(ov<best-1){best=ov;pos=c}
            }
        }
        moveBox(pos.x,pos.y,fresh);
    }
    async function poll(){
        if(busy)return;busy=true;
        try{
            if(document.hidden)return;
            let l=[];try{l=await(await fetch('api/pipstate?t='+TK)).json()}catch(e){return}
            if(!Array.isArray(l))l=[];
            const sig=JSON.stringify(l.map(p=>[p.id,p.ghost,p.kind,p.x,p.y,p.w,p.h]))+innerWidth+'x'+innerHeight;if(sig===last)return;last=sig;
            if(!box){box=document.createElement('div');box.id='pipInd';box.style.cssText='position:fixed;left:0;top:0;z-index:2147482000;display:none;flex-direction:column;gap:6px;max-width:340px;font-size:12px;will-change:translate';document.body.appendChild(box)}
            const wasHidden=box.style.display==='none';box.style.display=l.length?'flex':'none';if(!l.length)box.__x=null;
            box.innerHTML=l.map(p=>`<div style="background:rgba(18,18,18,.9);color:#fff;border:1px solid rgba(255,255,255,.18);border-radius:10px;padding:6px 10px;display:flex;align-items:center;gap:8px"><span>🪟 ${p.kind==='video'?'Vídeo':'Imagem'} em Picture-in-Picture${p.ghost?' · 👻 fantasma':''}</span><span style="flex:1"></span>${p.ghost?`<button data-pa="${p.id}|ghost" title="Volta a poder clicar na janela">Desligar fantasma</button>`:''}<button data-pa="${p.id}|close" title="Fechar o Picture-in-Picture">✕</button></div>`).join('');
            box.querySelectorAll('[data-pa]').forEach(b=>b.onclick=()=>{const [x,a]=b.dataset.pa.split('|');ctl(x,a)});
            dodge(l,wasHidden&&l.length>0);
        }finally{busy=false}
    }
    window.pipRefresh=()=>{last='';poll()};
    // com PiP aberto, confere a posição com frequência (a janela pode ser arrastada); sem PiP, de vez em quando
    const loop=async()=>{await poll();setTimeout(loop,box&&box.style.display!=='none'?700:2500)};
    setTimeout(loop,1500);
})();

window.Pip = { abrir, refresh: () => window.pipRefresh && window.pipRefresh() };
})();
