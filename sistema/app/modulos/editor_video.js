/* ============================================================
   EDITOR DE VÍDEO (v2) — linha do tempo, texto, adesivos, imagens/GIFs/vídeos por cima, áudio,
   keyframes com suavização, entrada/saída, filtros de cor, máscaras, dividir/aparar,
   desfazer e exportar (MP4, WebM, GIF, MP3) com destino à sua escolha.
   O seletor de espaços (espacos.js) chama EditorVideo.mount(...).
   Dados do projeto: D.vproj[]  →  {id,n,res,auto,fps,media[],clips[],thumb,pt}

   ┌─ NOTA PARA QUEM FOR MEXER AQUI (pessoa ou outra IA): EFEITOS PESADOS = ARQUIVO DE APOIO ──────────────────┐
   │ Se um efeito deixar a PRÉVIA pesada ou impossível no navegador (hoje: trocar a faixa de áudio; no futuro:   │
   │ velocidade acima de 16×, estabilização, etc.), não force o <video>. Faça assim, como a faixa de áudio:      │
   │  1. O ORIGINAL nunca é alterado nem apagado. A exportação (render_cmd, no caderno_nucleo.pyw) SEMPRE lê o  │
   │     original e aplica o efeito pelo ffmpeg. O arquivo de apoio serve só para a prévia.                      │
   │  2. Gere o apoio num job do núcleo (rota api/tool/<tipo> em job_start + _save_out) e guarde o NOME do       │
   │     arquivo dentro da mídia do projeto (m.atr[faixa] é o exemplo). Enquanto não fica pronto, a prévia usa   │
   │     o original e o clipe mostra uma barrinha de progresso (ATB[chave] = %) com um aviso ao passar o mouse.  │
   │  3. Se o usuário mudar a configuração do efeito, apague a referência (veja soltarFaixas) e salve: o núcleo   │
   │     (limpar_orfaos) apaga do disco todo arquivo que nenhum dado referencia. Não precisa de rota de apagar.  │
   │  4. Se o arquivo sumir (desfazer, etc.), o <audio>/<video> dispara onerror: remova a referência e gere de   │
   │     novo (veja getAux). Nunca deixe a prévia travada esperando um arquivo que não existe.                   │
   │  5. Velocidade (c.spd) hoje NÃO usa arquivo de apoio: a prévia usa playbackRate (ok de 0,06× a 16×).        │
   │     Para fora disso, o caminho é este mesmo padrão: gerar um mp4/mp3 já acelerado (setpts/atempo) como apoio.│
   └──────────────────────────────────────────────────────────────────────────────────────────────────────────┘
   ============================================================ */
(function(){
'use strict';
const LANE_H=60,RULER_H=28,OFF=46;
const RAT={'16:9':[1920,1080],'9:16':[1080,1920],'1:1':[1080,1080],'4:5':[1080,1350],'4:3':[1440,1080],'21:9':[2560,1080]};
const FONTS=['Segoe UI','Arial','Impact','Georgia','Comic Sans MS','Courier New','Trebuchet MS','Verdana','Times New Roman','Segoe Script'];
const EMOJIS='😀 😂 🥹 😍 😎 🤩 😭 😡 🥳 😴 🤔 🙌 👍 👏 🔥 ✨ ⭐ 💥 💯 ❤️ 💔 💖 🎉 🎬 🎵 🎮 👀 💀 👑 🌈 ☀️ 🌙 ⚡ 🍀 🌸 🐱 🐶 🦊 🐼 🍕 🍔 🎂 ➡️ ⬅️ ⬆️ ⬇️ ✅ ❌ ❓ ❗'.split(' ');
const ICON={video:'🎞️',img:'🖼️',audio:'🎵',text:'🔤'};
const FILTROS=[['Original',{br:0,ct:1,sat:1,blur:0}],['Preto e branco',{br:0,ct:1.05,sat:0,blur:0}],['Vívido',{br:0,ct:1.12,sat:1.5,blur:0}],['Vintage',{br:.04,ct:.88,sat:.65,blur:0}],['Escuro',{br:-.16,ct:1.1,sat:1,blur:0}],['Claro',{br:.16,ct:1,sat:1,blur:0}],['Contraste',{br:0,ct:1.4,sat:1.05,blur:0}],['Desfoque',{br:0,ct:1,sat:1,blur:6}]];
const even=n=>Math.max(2,Math.round(n/2)*2);
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const fmt=t=>{t=Math.max(0,t);const m=Math.floor(t/60),s=t-m*60;return String(m).padStart(2,'0')+':'+s.toFixed(1).padStart(4,'0')};
const fit=(mw,mh,W,H)=>{const s=Math.min(W/mw,H/mh);return[mw*s,mh*s]};
function fitRes(w,h){let s=1920/Math.max(w,h);if(Math.max(w,h)<720)s=1280/Math.max(w,h);else if(s>1)s=1;return[even(w*s),even(h*s)]}
const post=(r,d)=>fetch('api/tool/'+r+'?t='+TK,{method:'POST',body:JSON.stringify(d)}).then(x=>x.json());
const toolInfo=()=>fetch('api/tool/info?t='+TK).then(r=>r.json()).catch(()=>({}));

/* ---------- animação: valores por keyframe + entrada/saída (a mesma conta serve para a prévia e para o ffmpeg) ---------- */
const EZ={l:p=>p,i:p=>p*p,o:p=>p*(2-p),io:p=>p<.5?2*p*p:1-2*(1-p)*(1-p)};
const EZX={l:p=>p,i:p=>`pow(${p},2)`,o:p=>`(${p}*(2-${p}))`,io:p=>`if(lt(${p},.5),2*${p}*${p},1-2*(1-${p})*(1-${p}))`};
const nf=n=>(+(+n).toFixed(5)).toString();
function kfVal(L,t,def){if(!L||!L.length)return def;if(t<=L[0].t)return L[0].v;for(let i=0;i<L.length-1;i++)if(t<L[i+1].t){const a=L[i],b=L[i+1];return a.v+(b.v-a.v)*(EZ[a.e]||EZ.l)((t-a.t)/(b.t-a.t))}return L[L.length-1].v}
function kfExpr(L,def,off){
    if(!L||!L.length)return nf(def);
    let s=nf(L[L.length-1].v);
    for(let i=L.length-2;i>=0;i--){const a=L[i],b=L[i+1],ta=nf(a.t+off),tb=nf(b.t+off),p=`((t-${ta})/${nf(b.t-a.t)})`;
        s=`if(lt(t,${tb}),${nf(a.v)}+(${nf(b.v-a.v)})*${(EZX[a.e]||EZX.l)(p)},${s})`}
    return `if(lt(t,${nf(L[0].t+off)}),${nf(L[0].v)},${s})`}
const TIN=[['','Nenhuma'],['fade','Aparecer'],['zoom','Zoom'],['sl','Deslizar da esquerda'],['sr','Deslizar da direita'],['su','Deslizar de cima'],['sd','Deslizar de baixo'],['spin','Girar']];
function anim(c,tr,W,H){
    const K=c.kf||{},v={x:kfVal(K.x,tr,c.x),y:kfVal(K.y,tr,c.y),sc:kfVal(K.sc,tr,c.sc),rot:kfVal(K.rot,tr,c.rot),op:kfVal(K.op,tr,c.op),vol:kfVal(K.vol,tr,c.vol),sx:kfVal(K.sx,tr,c.sx??1),sy:kfVal(K.sy,tr,c.sy??1)};
    for(const[tk,p]of[[c.tin,c.tin&&c.tin.d>0?clamp(tr/c.tin.d,0,1):1],[c.tout,c.tout&&c.tout.d>0?clamp((c.dur-tr)/c.tout.d,0,1):1]]){
        if(!tk||!tk.k)continue;const e=EZ.io(p),q=1-e;
        if(tk.k==='fade')v.op*=e;else if(tk.k==='zoom'){v.sc*=.5+.5*e;v.op*=e}
        else if(tk.k==='sl')v.x-=q*W*.4;else if(tk.k==='sr')v.x+=q*W*.4;else if(tk.k==='su')v.y-=q*H*.4;else if(tk.k==='sd')v.y+=q*H*.4;
        else if(tk.k==='spin'){v.rot-=q*180;v.op*=e;v.sc*=.4+.6*e}}
    return v}
function animExpr(c,prop,W,H,off){
    const L=c.kf&&c.kf[prop],pin=c.tin&&c.tin.k&&c.tin.d>0?`min(1,max(0,(t-${nf(off)})/${nf(c.tin.d)}))`:null,pout=c.tout&&c.tout.k&&c.tout.d>0?`min(1,max(0,(${nf(off+c.dur)}-t)/${nf(c.tout.d)}))`:null;
    const add=[],mul=[];
    for(const[tk,p]of[[c.tin,pin],[c.tout,pout]]){if(!tk||!tk.k||!p)continue;const e=EZX.io(p),q=`(1-${e})`;
        if(prop==='op'&&(tk.k==='fade'||tk.k==='zoom'||tk.k==='spin'))mul.push(e);
        if(prop==='sc'&&tk.k==='zoom')mul.push(`(.5+.5*${e})`);if(prop==='sc'&&tk.k==='spin')mul.push(`(.4+.6*${e})`);
        if(prop==='x'&&tk.k==='sl')add.push(`(0-${q}*${nf(W*.4)})`);if(prop==='x'&&tk.k==='sr')add.push(`${q}*${nf(W*.4)}`);
        if(prop==='y'&&tk.k==='su')add.push(`(0-${q}*${nf(H*.4)})`);if(prop==='y'&&tk.k==='sd')add.push(`${q}*${nf(H*.4)}`);
        if(prop==='rot'&&tk.k==='spin')add.push(`(0-${q}*180)`)}
    if(!(L&&L.length)&&!add.length&&!mul.length)return +c[prop];
    let s=(L&&L.length)?`(${kfExpr(L,c[prop],off)})`:nf(c[prop]);if(mul.length)s=`(${s})*${mul.join('*')}`;if(add.length)s=`(${s})+${add.join('+')}`;
    return s}
const boil=c=>c.boil??c.trem??0;
const animated=c=>!!boil(c)||!!(c.sx!=null||c.sy!=null)||!!(c.kf&&Object.values(c.kf).some(l=>l&&l.length))||!!(c.tin&&c.tin.k)||!!(c.tout&&c.tout.k);
const scaleBy=(e,f)=>typeof e==='number'?e*f:`(${e})*${nf(f)}`;

/* ---------- máscara (a mesma fórmula para a prévia e para o ffmpeg) ---------- */
const maskDef=()=>({s:'ellipse',cx:.5,cy:.5,w:.7,h:.7,f:.08,inv:false});
function maskAlpha(m,u,v){const fe=Math.max(m.f,1/1024);let d;
    if(m.s==='rect')d=Math.max(Math.abs(u-m.cx)-m.w/2,Math.abs(v-m.cy)-m.h/2);else d=(Math.hypot((u-m.cx)/(m.w/2),(v-m.cy)/(m.h/2))-1)*Math.min(m.w,m.h)/2;
    const a=Math.min(1,Math.max(0,.5-d/fe));return 1-(m.a??1)*(1-(m.inv?1-a:a))}
function maskExpr(c){const m=c.mask,g=k=>`(${kfExpr(c.kf&&c.kf[k],getP(c,k),0).replace(/\bt\b/g,'T')})`;
    const cx=g('mcx'),cy=g('mcy'),w=`max(0.02,${g('mw')})`,h=`max(0.02,${g('mh')})`,fe=`max(1/min(W,H),${g('mf')})`;
    const d=m.s==='rect'?`max(abs(X/W-${cx})-${w}/2,abs(Y/H-${cy})-${h}/2)`:`(hypot((X/W-${cx})/(${w}/2),(Y/H-${cy})/(${h}/2))-1)*min(${w},${h})/2`;
    const a=`min(1,max(0,.5-(${d})/${fe}))`;return`(1-${g('ma')}*(1-${m.inv?`(1-${a})`:a}))`}
const MASKC={};
function maskURL(m,N=1024){const key=N+JSON.stringify(m);if(Object.keys(MASKC).length>200)for(const k in MASKC)delete MASKC[k];if(MASKC[key])return MASKC[key];const cv=maskCv(m,N),u='url('+cv.toDataURL('image/png')+')';MASKC[key]=u;return u}
function maskCv(m,N){const cv=document.createElement('canvas');cv.width=cv.height=N;const x=cv.getContext('2d'),im=x.createImageData(N,N);
    const mm=Object.assign({},m,{w:Math.max(.02,m.w),h:Math.max(.02,m.h)});
    for(let j=0;j<N;j++)for(let i=0;i<N;i++){const a=maskAlpha(mm,(i+.5)/N,(j+.5)/N);im.data[(j*N+i)*4+3]=Math.round(a*255)}
    x.putImageData(im,0,0);return cv}

/* ---------- CSS ---------- */
const st=document.createElement('style');
st.textContent=`
body.vedit #nav{display:none}
body.vedit #main{padding:0;overflow:hidden}
.vE{height:100%;display:grid;grid-template-columns:var(--cl,318px) minmax(0,1fr) var(--cr,300px);grid-template-rows:54px minmax(0,1fr) var(--ct,292px);gap:8px;padding:8px;box-sizing:border-box;position:relative}
.vE>.g{background:color-mix(in srgb,var(--bg) 82%,transparent);overflow:hidden}
.vE.dz::after{content:"Solte os arquivos aqui";position:absolute;inset:8px;border:3px dashed var(--ac);border-radius:18px;background:color-mix(in srgb,var(--bg) 70%,transparent);display:grid;place-items:center;font-size:22px;color:var(--ac);z-index:50;pointer-events:none}
.vTop{grid-column:1/4;display:flex;align-items:center;gap:10px;padding:0 12px}
.vTop .logo{padding:2px 10px;font-size:15px;border-radius:14px}
.vTop .sp{flex:1}.vTop button{padding:7px 12px}
.vPn{font-weight:600;cursor:pointer;padding:4px 8px;border-radius:8px}.vPn:hover{background:var(--gl)}
.vL{display:flex;min-height:0}
.vRail{width:62px;flex-shrink:0;display:flex;flex-direction:column;gap:4px;padding:8px 5px;border-right:1px solid var(--bd)}
.vRail button{display:flex;flex-direction:column;align-items:center;gap:2px;padding:9px 0;font-size:10px;border-radius:12px;background:transparent;border-color:transparent;color:var(--mu)}
.vRail button span{font-size:20px;line-height:1}
.vRail button.on{background:color-mix(in srgb,var(--ac) 22%,transparent);color:var(--tx);box-shadow:inset 3px 0 0 var(--ac)}
.vPanel{flex:1;overflow:auto;padding:10px;min-width:0}
.vR{display:flex;flex-direction:column;min-height:0}
.vMg{display:grid;grid-template-columns:repeat(2,1fr);gap:8px;margin-top:10px}
.vMi{position:relative;border-radius:10px;overflow:hidden;background:#0006;aspect-ratio:16/10;cursor:grab;border:1px solid var(--bd);display:grid;place-items:center;font-size:26px}
.vMi:hover{border-color:var(--ac)}
.vMi img,.vMi video{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;pointer-events:none}
.vMi .bd{position:absolute;left:4px;bottom:3px;font-size:10px;background:#000a;color:#fff;border-radius:6px;padding:1px 5px}
.vMi .ad{position:absolute;right:4px;top:4px;width:24px;height:24px;border-radius:50%;background:var(--ac);color:#fff;border:0;padding:0;opacity:0;transition:opacity .15s;font-size:15px;line-height:1}
.vMi:hover .ad{opacity:1}
.vMi .rm{position:absolute;left:4px;top:4px;width:22px;height:22px;border-radius:50%;background:#000b;color:#fff;border:0;padding:0;opacity:0;transition:opacity .15s;font-size:12px;line-height:1}
.vMi:hover .rm{opacity:1}.vMi .rm:hover{background:#e5484d}
.vMi .og{position:absolute;left:4px;bottom:4px;font-size:11px;background:#000a;border-radius:6px;padding:0 4px}
.vHow{margin:6px 0;font-size:11.5px;line-height:1.5;color:var(--mu)}.vHow summary{cursor:pointer}.vHow div{margin-top:4px}
.vIl{max-height:40vh;overflow:auto;margin-top:8px}.vIr{display:flex;gap:8px;align-items:center;margin:4px 0}.vIr span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#vUp{position:fixed;right:12px;bottom:12px;width:250px;max-height:42vh;overflow:auto;z-index:9999;background:color-mix(in srgb,var(--bg) 94%,transparent);border:1px solid var(--bd);border-radius:12px;padding:8px 10px;font-size:12px;box-shadow:0 6px 24px #0006}
#vUp .vUh{display:flex;align-items:center;justify-content:space-between;margin-bottom:6px}#vUp button{padding:1px 7px;font-size:11px;cursor:pointer}
#vUp .vUn{display:flex;align-items:center;gap:6px}#vUp .vUn span{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}#vUp .vUn small{opacity:.75}
#vUp .vUb{height:4px;border-radius:3px;background:#8884;margin:3px 0 7px;overflow:hidden}#vUp .vUb i{display:block;height:100%;background:var(--ac);transition:width .2s}
.vE.sw>.vL{grid-column:3;grid-row:2}.vE.sw>.vR{grid-column:1;grid-row:2}
.vSp{position:absolute;z-index:30;transition:background .15s}.vSp:hover,.vSp.on{background:var(--ac);opacity:.55}
#vSpL{top:70px;bottom:calc(var(--ct,292px) + 16px);left:calc(8px + var(--cl,318px));width:8px;cursor:col-resize}
#vSpR{top:70px;bottom:calc(var(--ct,292px) + 16px);right:calc(8px + var(--cr,300px));width:8px;cursor:col-resize}
#vSpT{left:8px;right:8px;bottom:calc(8px + var(--ct,292px));height:8px;cursor:row-resize}
.vOpt{border:1px solid var(--bd);border-radius:12px;padding:10px 12px;margin-top:8px;cursor:pointer}.vOpt:hover{border-color:var(--ac)}.vOpt small{display:block;margin-top:3px;opacity:.75}
.vTx{display:grid;gap:8px}
.vTx button,.vFl button{padding:11px 8px;text-align:center;font-size:15px;border-radius:12px}
.vFl{display:grid;grid-template-columns:1fr 1fr;gap:6px}.vFl button{font-size:12px;padding:9px 4px}
.vEm{display:grid;grid-template-columns:repeat(6,1fr);gap:4px;margin-top:8px}
.vEm button{font-size:22px;padding:5px 0;background:transparent;border-color:transparent}.vEm button:hover{background:var(--gl)}
.vC{min-width:0;min-height:0;display:flex;flex-direction:column;gap:6px}
.vSW{flex:1;min-height:0;position:relative;border-radius:14px;overflow:hidden;background:#0a0a0ecc;touch-action:none}
#vStage{position:absolute;left:0;top:0;transform-origin:0 0;background:#000;overflow:hidden;box-shadow:0 0 0 1px #fff3}
.vEl{position:absolute;max-width:none;user-select:none;-webkit-user-drag:none;mask-size:100% 100%;-webkit-mask-size:100% 100%}
#vSel{position:absolute;border:2px solid var(--ac);pointer-events:none;display:none;box-sizing:border-box}
#vSel i{position:absolute;width:14px;height:14px;background:#fff;border:2px solid var(--ac);border-radius:50%;pointer-events:auto;box-sizing:border-box}
#vSel .sc{right:-8px;bottom:-8px;cursor:nwse-resize}
#vSel .ro{left:50%;top:-30px;margin-left:-7px;cursor:grab}
#vSel .ro:after{content:"";position:absolute;left:4px;top:12px;width:2px;height:16px;background:var(--ac)}
.vGd{position:absolute;background:#ff4fa8;display:none;pointer-events:none;z-index:9}
.vTr{display:flex;align-items:center;justify-content:center;gap:10px}
.vTr button{padding:7px 14px;border-radius:50%;min-width:38px}
.vTr .pl{background:var(--ac);color:#fff;border-color:transparent;font-size:16px;width:46px;height:46px;border-radius:50%}
.vTc{font-variant-numeric:tabular-nums;min-width:130px;text-align:center;color:var(--mu)}
.vR .vPanel{padding:10px}
.vSec{border-bottom:1px solid var(--bd);padding:2px 0}
.vSec>summary{cursor:pointer;list-style:none;padding:8px 2px;font-size:11px;letter-spacing:.08em;text-transform:uppercase;color:var(--ac);user-select:none}
.vSec>summary::-webkit-details-marker{display:none}.vSec>summary:before{content:"▸ ";display:inline-block;transition:transform .15s}.vSec[open]>summary:before{transform:rotate(90deg)}
.vRow{display:flex;align-items:center;gap:6px;margin:6px 0}
.vRow>label{width:70px;color:var(--mu);font-size:12px;flex-shrink:0}
.vRow input[type=range]{flex:1;min-width:0}
.vRow .vNum{width:58px;padding:4px 6px}
.vRow select{flex:1;min-width:0}
.vKf{width:26px;height:26px;padding:0;border-radius:8px;font-size:14px;flex-shrink:0;background:transparent}
.vKf.on{color:var(--ac);border-color:var(--ac)}
.vR textarea{width:100%;box-sizing:border-box;min-height:64px;resize:vertical}
.vT{grid-column:1/4;display:flex;flex-direction:column;min-height:0}
.vTb{display:flex;align-items:center;gap:6px;padding:6px 10px;border-bottom:1px solid var(--bd);flex-wrap:wrap}
.vTb button{padding:5px 10px}.vTb button.on{background:var(--ac);color:#fff}
.vTb .sp{flex:1}
#vTW{flex:1;overflow:auto;position:relative}
#vTI{position:relative}
.vRl{position:absolute;left:0;right:0;top:0;height:${RULER_H}px;cursor:pointer;background:color-mix(in srgb,var(--bg) 60%,transparent);border-bottom:1px solid var(--bd)}
.vTk{position:absolute;top:14px;bottom:0;border-left:1px solid var(--bd);font-size:10px;color:var(--mu);padding-left:3px;pointer-events:none}
.vTk.s{top:20px}
.vLn{position:absolute;left:0;right:0;height:${LANE_H}px;border-bottom:1px solid color-mix(in srgb,var(--bd) 60%,transparent)}
.vLn:nth-child(odd){background:#ffffff05}
.vGt{position:sticky;left:0;z-index:5;width:${OFF-6}px;text-align:center;line-height:${LANE_H}px;font-size:15px;background:color-mix(in srgb,var(--bg) 85%,transparent);pointer-events:none}
.vClip{position:absolute;height:${LANE_H-8}px;border-radius:9px;overflow:hidden;cursor:grab;border:1px solid #fff3;box-sizing:border-box;display:flex;align-items:center;background-size:auto 100%;background-repeat:repeat-x;user-select:none;touch-action:none}
.vClip.video{background-color:#3c5fd8}.vClip.img{background-color:#1f9e8a}.vClip.audio{background-color:#2f9e55}.vClip.text{background-color:#a8449b}
.vClip.sel{outline:2px solid #fff;z-index:3;box-shadow:0 0 14px color-mix(in srgb,var(--ac) 70%,transparent)}
.vClip .vCl{position:relative;padding:0 14px;font-size:11px;color:#fff;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;text-shadow:0 1px 3px #000}
.vClip .h{position:absolute;top:0;bottom:0;width:10px;cursor:ew-resize;background:#fff2}
.vClip .h.l{left:0}.vClip .h.r{right:0}.vClip .h:hover,.vClip.sel .h{background:#fffb}
.vClip .vPx{position:absolute;left:0;bottom:0;height:4px;background:var(--ac);pointer-events:none;z-index:4;transition:width .3s}
.vClip .kd{position:absolute;bottom:2px;width:14px;height:14px;margin-left:-7px;cursor:ew-resize;z-index:3;background:#ffd84a;transform:rotate(45deg);border:2px solid #000a}
.vClip.audio:after{content:"";position:absolute;inset:0;opacity:.28;background:repeating-linear-gradient(90deg,#fff 0 2px,transparent 2px 5px);-webkit-mask:linear-gradient(transparent 20%,#000 50%,transparent 80%);mask:linear-gradient(transparent 20%,#000 50%,transparent 80%);pointer-events:none}
#vPH{position:absolute;top:0;bottom:0;width:0;z-index:8;pointer-events:none;will-change:transform}
#vPH:before{content:"";position:absolute;left:-1px;top:0;bottom:0;width:2px;background:var(--ac);box-shadow:0 0 6px #000a}
#vPH:after{content:"";position:absolute;left:-7px;top:0;width:14px;height:14px;background:var(--ac);border-radius:3px 3px 50% 50%}
.vEmpty{position:absolute;left:${OFF+12}px;color:var(--mu);font-size:12px;pointer-events:none}
.vFo{display:flex;gap:8px;flex-wrap:wrap;margin:8px 0}.vFo button{padding:6px 10px}
.vXb{height:8px;border-radius:5px;background:#0004;overflow:hidden;margin:12px 0 6px}.vXb i{display:block;height:100%;width:0;background:var(--ac);transition:width .3s}
.vXo{display:grid;grid-template-columns:110px 1fr;gap:8px;align-items:center;margin:7px 0}.vXo>span{color:var(--mu);font-size:12px}
.vXo input[type=text]{width:100%;box-sizing:border-box}
`;
document.head.append(st);
const thCss=document.createElement('style');document.head.append(thCss);

/* ---------- estado ---------- */
let S=null;
const RW=()=>S.P.res?S.P.res[0]:1920, RH=()=>S.P.res?S.P.res[1]:1080;
const media=c=>S.P.media.find(m=>m.id===c.mid);
const total=()=>S.P.clips.reduce((a,c)=>Math.max(a,c.start+c.dur),0);
const clipById=id=>S.P.clips.find(c=>c.id===id);
const cur=()=>S.sel&&clipById(S.sel);
const kinds=c=>c.type==='video'||c.type==='audio';
const trOf=c=>clamp(S.t-c.start,0,c.dur);
const raf=fn=>{const k=fn;if(k._q)return;k._q=1;requestAnimationFrame(()=>{k._q=0;if(S)k()})};
const schedTl=()=>raf(renderTl);

const stateStr=()=>JSON.stringify({res:S.P.res,auto:S.P.auto,fps:S.P.fps,clips:S.P.clips,media:S.P.media});
function pushH(){const s=stateStr();if(S.hist[S.hist.length-1]!==s){S.hist.push(s);if(S.hist.length>80)S.hist.shift();S.redo.length=0}}
function restore(s){Object.assign(S.P,JSON.parse(s));
    for(const k of Object.keys(S.els)){const e=S.els[k],id=k.replace(/~a$/,''),c=S.P.clips.find(x=>x.id===id); // só descarta o que mudou de verdade: o resto da prévia não pisca
        if(!c||k.endsWith('~a')||c.type==='text'||e._mid!==c.mid||e._ty!==c.type){try{if(e.tagName!=='CANVAS')e.removeAttribute('src');e.remove()}catch(x){}delete S.els[k]}}
    if(S.sel&&!cur())S.sel=null;relayout();thumbCss();renderMedia();   // a lista de mídia também acompanha o desfazer/refazer
    S.P.clips.forEach(c=>{const e=S.els[c.id];if(e&&c.type!=='audio'){look(c,e);place(c,e)}});renderAll();sync()}
function undo(){if(!S.hist.length)return;S.redo.push(stateStr());restore(S.hist.pop());commit()}
function redo(){if(!S.redo.length)return;S.hist.push(stateStr());restore(S.redo.pop());commit()}
function commit(){S.P.mod=Date.now();S.P.pt=S.t;save();clearTimeout(S.tt);S.tt=setTimeout(()=>{if(S)snapThumb()},1500)}

/* miniatura do projeto = o quadro onde a linha branca parou */
function snapThumb(){
    try{const P=S.P;if(!P.clips.length||S.hold)return;const W=RW(),H=RH(),w=320,h=Math.max(2,Math.round(w*H/W)),k=w/W,cv=document.createElement('canvas');cv.width=w;cv.height=h;
        const x=cv.getContext('2d');x.fillStyle='#000';x.fillRect(0,0,w,h);let n=0;
        for(const c of P.clips.slice().sort((a,b)=>a.lane-b.lane)){
            if(c.type==='audio'||S.t<c.start-1e-6||S.t>=c.start+c.dur)continue;const e=S.els[c.id];if(!e||e.style.display==='none')continue;
            if(e.tagName==='VIDEO'&&e.readyState<2)continue;const v=anim(c,trOf(c),W,H),[bw,bh]=visBox(c);
            x.save();x.globalAlpha=clamp(v.op,0,1);x.translate(v.x*k,v.y*k);x.rotate(v.rot*Math.PI/180);x.scale(v.sc*(v.sx??1)*k,v.sc*(v.sy??1)*k);
            try{const o=document.createElement('canvas');o.width=Math.ceil(bw);o.height=Math.ceil(bh);const y=o.getContext('2d');
                y.filter=((e._f||'')+boilUrl(c,bw,S.t))||'none';y.drawImage(e,0,0,bw,bh);
                if(c.mask){const m={...c.mask};for(const p in MKP)m[MKP[p]]=valT(c,p,S.t);y.filter='none';y.globalCompositeOperation='destination-in';y.drawImage(maskCv(m,512),0,0,bw,bh)}
                x.drawImage(o,-bw/2,-bh/2,bw,bh);n++}catch(er){}x.restore()}
        if(n){P.thumb=cv.toDataURL('image/jpeg',.62);save()}}catch(e){}}

/* ---------- texto (desenhado em canvas: igual na prévia e na exportação) ---------- */
const MC=document.createElement('canvas').getContext('2d');
const fontStr=c=>`${c.it?'italic ':''}${c.bold?'bold ':''}${Math.round(c.size)}px "${c.font||'Segoe UI'}"`;
function textLayout(c){MC.font=fontStr(c);const lines=String(c.txt||' ').split('\n'),lh=c.size*1.2;let w=0;lines.forEach(l=>w=Math.max(w,MC.measureText(l).width));
    const pad=c.bg?c.size*.3:0,ex=Math.ceil(c.size*.25+(c.sw||0)+(c.glow?c.size*.4:0)+(c.shadow?c.size*.15:0));return{lines,lh,w,h:lines.length*lh,pad,ex}}
function textBox(c){const L=textLayout(c);return{w:Math.ceil(L.w+2*L.pad+2*L.ex),h:Math.ceil(L.h+2*L.pad+2*L.ex)}}
function rr(ctx,x,y,w,h,r){ctx.beginPath();ctx.moveTo(x+r,y);ctx.arcTo(x+w,y,x+w,y+h,r);ctx.arcTo(x+w,y+h,x,y+h,r);ctx.arcTo(x,y+h,x,y,r);ctx.arcTo(x,y,x+w,y,r);ctx.closePath()}
function paintText(ctx,c){
    const L=textLayout(c);ctx.save();ctx.font=fontStr(c);ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
    if(c.bg){ctx.fillStyle=c.bgc||'#000000a0';rr(ctx,-L.w/2-L.pad,-L.h/2-L.pad,L.w+2*L.pad,L.h+2*L.pad,c.size*.25);ctx.fill()}
    L.lines.forEach((l,i)=>{const y=-L.h/2+L.lh*(i+.5);
        if(c.glow){ctx.shadowColor=c.color;ctx.shadowBlur=c.size*.35;ctx.fillStyle=c.color;ctx.fillText(l,0,y)}
        if(c.shadow&&!c.glow){ctx.shadowColor='#000000b0';ctx.shadowBlur=c.size*.12;ctx.shadowOffsetY=c.size*.05}
        if(c.sw>0){ctx.lineWidth=c.sw*2;ctx.strokeStyle=c.stroke||'#000';ctx.strokeText(l,0,y);ctx.shadowColor='transparent'}
        ctx.fillStyle=c.color;ctx.fillText(l,0,y);ctx.shadowColor='transparent'});
    ctx.restore()}
const maxSc=c=>Math.max(c.sc||1,...((c.kf&&c.kf.sc)||[]).map(k=>k.v));
const textQ=c=>clamp(S.k*(devicePixelRatio||1)*maxSc(c),1,8);
function drawTextEl(c,e){const b=textBox(c),q=Math.min(textQ(c),8192/Math.max(b.w,b.h));e.width=Math.ceil(b.w*q);e.height=Math.ceil(b.h*q);e._q=q;
    const x=e.getContext('2d');x.setTransform(q,0,0,q,e.width/2,e.height/2);paintText(x,c)}

/* ---------- elementos da prévia ---------- */
function getEl(c){
    let e=S.els[c.id];if(e)return e;const m=media(c);
    if(c.type==='text'){e=document.createElement('canvas');drawTextEl(c,e)}
    else if(c.type==='img'){e=document.createElement('img');e.src=srcOf(m);e.draggable=false}
    else if(c.type==='video'){e=document.createElement('video');e.src=srcOf(m);e.preload='auto';e.playsInline=true;e.disablePictureInPicture=true;e.draggable=false}
    else{e=document.createElement('audio');e.src=srcOf(m);e.preload='auto'}
    e.className='vEl';e.dataset.cid=c.id;e._mid=c.mid;e._ty=c.type;S.els[c.id]=e;
    if(c.type==='audio')S.root.append(e);else{$('#vStage').append(e);place(c,e);look(c,e)}
    return e}
function visBox(c){if(c.type==='text'){const b=textBox(c);return[b.w,b.h]}const m=media(c)||{};return fit(m.w||RW(),m.h||RH(),RW(),RH())}
function vals(c,t){return animated(c)?anim(c,clamp(t-c.start,0,c.dur),RW(),RH()):c}
function place(c,e,t){e=e||S.els[c.id];if(!e||c.type==='audio')return;const[w,h]=visBox(c),v=vals(c,t==null?S.t:t);
    e.style.filter=(e._f||'')+boilUrl(c,w,t==null?S.t:t);
    if(c.type==='text'&&Math.abs((e._q||1)-Math.min(textQ(c),8192/Math.max(w,h)))>.25)drawTextEl(c,e);
    Object.assign(e.style,{width:w+'px',height:h+'px',left:v.x+'px',top:v.y+'px',opacity:clamp(v.op,0,1),zIndex:10+c.lane,transform:`translate(-50%,-50%) rotate(${v.rot}deg) scale(${Math.max(.01,v.sc*(v.sx??1))},${Math.max(.01,v.sc*(v.sy??1))})`})}
function look(c,e,t){e=e||S.els[c.id];if(!e||c.type==='audio')return;if(t==null)t=S.t;
    const v=k=>valT(c,k,t),br=v('br'),ct=v('ct'),sat=v('sat'),bl=v('blur');
    e._f=br||ct!==1||sat!==1||bl?`brightness(${1+br}) contrast(${ct}) saturate(${sat})${bl?` blur(${bl}px)`:''}`:'';place(c,e,t);
    let mk='';if(c.mask){const m={...c.mask};for(const k in MKP)m[MKP[k]]=+v(k).toFixed(3);mk=maskURL(m,lookKf(c)?320:1024)}
    e.style.webkitMaskImage=mk;e.style.maskImage=mk}
function boilUrl(c,w,t){const n=valT(c,'boil',t);if(!n)return'';const i=Math.floor(Math.max(0,t-c.start)*8+1e-6)%3,id=`vb_${c.id}_${i}`;
    let f=document.getElementById(id);if(!f){const d=document.createElement('div');d.innerHTML=`<svg width=0 height=0 style="position:absolute"><filter id="${id}" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" numOctaves="1" seed="${i*7+3}"/><feDisplacementMap in="SourceGraphic" xChannelSelector="R" yChannelSelector="G"/></filter></svg>`;S.root.append(d.firstChild);f=document.getElementById(id)}
    f.children[0].setAttribute('baseFrequency',14/w);f.children[1].setAttribute('scale',n*w*.012);return` url(#${id})`}
function redrawText(c){const e=S.els[c.id];if(e){drawTextEl(c,e);place(c,e)}drawSel()}
function sync(){
    if(S.hold)return;const t=S.t;
    for(const c of S.P.clips){
        const on=t>=c.start-1e-6&&t<c.start+c.dur,e=S.els[c.id];
        if(!on){const ax=S.els[c.id+'~a'];if(ax&&!ax.paused)ax.pause();if(!e&&c.start>t&&c.start-t<1.5){const n=getEl(c);n.style.display='none';if(kinds(c))n.currentTime=c.in}if(e&&e.style.display!=='none'){if(e.pause)e.pause();e.style.display='none'}continue}
        const el=getEl(c);if(el.style.display==='none')el.style.display='';if(c.type!=='audio')el.style.zIndex=10+c.lane;
        if(c.type!=='audio'&&lookKf(c))look(c,el,t);else if(c.type!=='audio'&&animated(c))place(c,el,t);
        if(kinds(c)){const sp=spdOf(c),want=c.in+(t-c.start)*sp,dr=Math.abs(el.currentTime-want),man=sp>16||sp<.0625; // fora de 0,06×–16× o navegador não toca: a prévia vai "pulando" sem som
            if(man){if(!el.paused)el.pause();if(dr>.03)el.currentTime=want}
            else{if(el.playbackRate!==sp)el.playbackRate=sp;if(el.preservesPitch!==!c.apt)el.preservesPitch=!c.apt;
                if(S.playing){if(el.paused)el.play().catch(()=>{});if(dr>.3*Math.max(1,sp))el.currentTime=want}
                else{if(!el.paused)el.pause();if(dr>.04)el.currentTime=want}}
            const vol=c.mute||man?0:clamp(kfVal(c.kf&&c.kf.vol,t-c.start,c.vol)*fadeG(c,t-c.start),0,1),tf=trkFile(c);
            if(c.atk>0&&!tf)prepTrack(c);
            if(tf){el.volume=0;driveAux(getAux(c,tf),c,t,vol,sp,want)}else{rmAux(c.id);el.volume=vol}}}
    const ids=Object.keys(S.els);if(ids.length>10){ids.filter(id=>{const k=clipById(id);return S.els[id].style.display==='none'&&id!==S.sel&&!(k&&k.start>t&&k.start-t<1.5)}).slice(0,ids.length-10).forEach(id=>{S.els[id].removeAttribute('src');S.els[id].remove();delete S.els[id]})}
}
function driveAux(ax,c,t,vol,sp,want){const dr=Math.abs(ax.currentTime-want),man=sp>16||sp<.0625;
    if(man){if(!ax.paused)ax.pause();ax.volume=0;if(dr>.03)ax.currentTime=want;return}
    if(ax.playbackRate!==sp)ax.playbackRate=sp;if(ax.preservesPitch!==!c.apt)ax.preservesPitch=!c.apt;ax.volume=vol;
    if(S.playing){if(ax.paused)ax.play().catch(()=>{});if(dr>.3*Math.max(1,sp))ax.currentTime=want}
    else{if(!ax.paused)ax.pause();if(dr>.04)ax.currentTime=want}}
function seek(t,keep){S.t=clamp(t,0,Math.max(total(),0)+3600);if(S.playing){S.t0=S.t;S.tb=performance.now()}sync();updHead();if(!keep){drawSel();syncInsp()}}
function play(){
    if(S.playing){pause();return}
    const tot=total();if(!tot)return toast('Adicione algo à linha do tempo primeiro');
    if(S.t>=tot-.03)S.t=0;S.playing=true;S.t0=S.t;S.tb=performance.now();$('#vPlay').textContent='⏸';S.raf=requestAnimationFrame(loop)}
function pause(){if(!S)return;const was=S.playing;S.playing=false;cancelAnimationFrame(S.raf);const b=$('#vPlay');if(b)b.textContent='▶';Object.values(S.els).forEach(e=>e.pause&&e.pause());if(was){commit()}}
function loop(){if(!S||!S.playing)return;S.t=S.t0+(performance.now()-S.tb)/1000;const tot=total();
    if(S.t>=tot){S.t=tot;pause();sync();updHead();drawSel();syncInsp();return}
    sync();updHead();drawSel();if(S.sel&&animated(cur()||{}))syncInspSoon();S.raf=requestAnimationFrame(loop)}
/* libera a memória dos vídeos (durante a exportação ou quando a janela fica escondida) */
function liberar(){Object.values(S.els).forEach(e=>{try{e.pause&&e.pause();e.removeAttribute('src');e.load&&e.load();e.remove()}catch(x){}});S.els={}}

/* ---------- layout / prévia ---------- */
function relayout(){
    const sw=$('#vSW'),stg=$('#vStage');if(!sw||!stg)return;
    const w=sw.clientWidth,h=sw.clientHeight;if(!w||!h)return;
    S.k=Math.max(.05,Math.min((w-24)/RW(),(h-24)/RH()));
    stg.style.width=RW()+'px';stg.style.height=RH()+'px';
    stg.style.transform=`translate(${(w-RW()*S.k)/2}px,${(h-RH()*S.k)/2}px) scale(${S.k})`;S.ox=(w-RW()*S.k)/2;S.oy=(h-RH()*S.k)/2;
    S.P.clips.forEach(c=>{const e=S.els[c.id];if(!e)return;if(c.type==='text'&&Math.abs((e._q||1)-clamp(S.k*(devicePixelRatio||1),1,2.5))>.3)drawTextEl(c,e);place(c,e)});
    drawSel()}
function drawSel(){
    const o=$('#vSel');if(!o)return;const c=cur();
    if(!c||c.type==='audio'||S.t<c.start-1e-6||S.t>=c.start+c.dur){o.style.display='none';return}
    const[w,h]=visBox(c),v=vals(c,S.t);o.style.display='block';
    Object.assign(o.style,{width:w*v.sc*(v.sx??1)*S.k+'px',height:h*v.sc*(v.sy??1)*S.k+'px',left:S.ox+v.x*S.k+'px',top:S.oy+v.y*S.k+'px',transform:`translate(-50%,-50%) rotate(${v.rot}deg)`})}
function hit(x,y){const l=document.elementsFromPoint(x,y).filter(e=>e.classList&&e.classList.contains('vEl')&&e.dataset.cid);return l.length?clipById(l[0].dataset.cid):null}

/* ---------- propriedades com keyframes ---------- */
const PRM={ // [para exibir, para guardar, mín, máx, passo, unidade, rótulo]
    x:[v=>v/RW()*100,d=>d/100*RW(),-20,120,.5,'%','Posição X'],y:[v=>v/RH()*100,d=>d/100*RH(),-20,120,.5,'%','Posição Y'],
    sc:[v=>v*100,d=>d/100,5,400,1,'%','Tamanho'],rot:[v=>v,d=>d,-180,180,1,'°','Rotação'],
    br:[v=>v*100,d=>d/100,-100,100,1,'%','Brilho'],ct:[v=>v*100,d=>d/100,0,200,1,'%','Contraste'],sat:[v=>v*100,d=>d/100,0,200,1,'%','Saturação'],blur:[v=>v,d=>d,0,30,.5,'px','Desfoque'],boil:[v=>v/3*100,d=>d*3/100,0,100,1,'%','Traço tremido'],
    ma:[v=>v*100,d=>d/100,0,100,1,'%','Força'],mcx:[v=>v*100,d=>d/100,0,100,1,'%','Posição X'],mcy:[v=>v*100,d=>d/100,0,100,1,'%','Posição Y'],mw:[v=>v*100,d=>d/100,2,150,1,'%','Largura'],mh:[v=>v*100,d=>d/100,2,150,1,'%','Altura'],mf:[v=>v*100,d=>d/100,0,50,1,'%','Suavidade'],sx:[v=>(v??1)*100,d=>d/100,5,400,1,'%','Largura (X)'],sy:[v=>(v??1)*100,d=>d/100,5,400,1,'%','Altura (Y)'],op:[v=>v*100,d=>d/100,0,100,1,'%','Opacidade'],vol:[v=>v*100,d=>d/100,0,200,1,'%','Volume']};
const keyAt=(c,k)=>{const L=c.kf&&c.kf[k];if(!L)return null;const t=trOf(c),eps=.5/(S.P.fps||30);return L.find(q=>Math.abs(q.t-t)<=eps)||null};
const baseVal=(c,k)=>kfVal(c.kf&&c.kf[k],trOf(c),getP(c,k));
const FXD={br:0,ct:1,sat:1,blur:0},MKP={mcx:'cx',mcy:'cy',mw:'w',mh:'h',mf:'f',ma:'a'};
const getP=(c,k)=>k in FXD?(c.fx&&c.fx[k])??FXD[k]:k in MKP?(c.mask&&c.mask[MKP[k]])??(k==='ma'?1:maskDef()[MKP[k]]):k==='boil'?boil(c):k==='sx'||k==='sy'?c[k]??1:c[k];
function putP(c,k,v){if(k in FXD)(c.fx=c.fx||{...FXD})[k]=v;else if(k in MKP)(c.mask=c.mask||maskDef())[MKP[k]]=v;else c[k]=v}
const valT=(c,k,t)=>kfVal(c.kf&&c.kf[k],clamp(t-c.start,0,c.dur),getP(c,k));
const lookKf=c=>!!c.kf&&Object.keys(c.kf).some(k=>k in FXD||k in MKP||k==='boil');
function setProp(c,k,v){ // se a propriedade já tem keyframes, mexer nela cria/atualiza um keyframe no ponto atual
    if(c.kf&&c.kf[k]&&c.kf[k].length){const t=+trOf(c).toFixed(3),q=keyAt(c,k);if(q)q.v=v;else{c.kf[k].push({t,v,e:'l'});c.kf[k].sort((a,b)=>a.t-b.t)}}
    else putP(c,k,v)}
function toggleKf(c,k){
    const q=keyAt(c,k),L=(c.kf=c.kf||{})[k]=c.kf[k]||[];
    if(q){const v=q.v;L.splice(L.indexOf(q),1);if(!L.length){delete c.kf[k];putP(c,k,v)}}
    else{const v=baseVal(c,k);if(!L.length)putP(c,k,v);L.push({t:+trOf(c).toFixed(3),v,e:'l'});L.sort((a,b)=>a.t-b.t)}
    if(c.kf&&!Object.keys(c.kf).length)delete c.kf}
const kfTimes=c=>{const s=new Set();if(c.kf)Object.values(c.kf).forEach(L=>L.forEach(q=>s.add(q.t)));return[...s]};

/* ---------- adicionar coisas ---------- */
function free(c,start,lane){
    const o=S.P.clips.filter(x=>x!==c&&x.lane===lane),ov=s=>o.some(x=>s<x.start+x.dur-1e-6&&s+c.dur>x.start+1e-6);
    if(!ov(start)&&start>=0)return Math.max(0,start);
    const cand=[0,...o.flatMap(x=>[x.start+x.dur,x.start-c.dur])].filter(s=>s>=0&&!ov(s));
    return cand.length?cand.sort((a,b)=>Math.abs(a-start)-Math.abs(b-start))[0]:start}
function freeLane(c,start,from){let l=from;for(;;l++){const s=free(c,start,l);if(Math.abs(s-start)<1e-6){c.start=start;c.lane=l;return}if(l>from+30){c.start=s;c.lane=l;return}}}
function newClip(type,o){return Object.assign({id:uid(),type,lane:0,start:0,dur:3,in:0,x:RW()/2,y:RH()/2,sc:1,rot:0,op:1,vol:1,mute:false},o)}
function addMedia(m,start,lane){
    if(m.pending){toast('Lendo o arquivo… um instante');return}
    pushH();
    const type=m.k==='video'?'video':m.k==='audio'?'audio':'img';
    const c=newClip(type,{mid:m.id,dur:Math.max(.2,type==='img'?5:(m.dur||5))});
    if(m.k!=='audio'&&S.P.auto&&!S.P.res&&m.w&&m.h){S.P.res=fitRes(m.w,m.h);relayout();toast(`Formato ajustado ao arquivo: ${RW()}×${RH()}`)}
    c.x=RW()/2;c.y=RH()/2;
    lane=laneFor(type,lane==null?0:lane);
    if(start==null)start=lane===0?S.P.clips.filter(x=>x.lane===0).reduce((a,x)=>Math.max(a,x.start+x.dur),0):S.t;
    c.lane=lane;c.start=free(c,start,lane);
    S.P.clips.push(c);S.sel=c.id;commit();renderAll();seek(S.P.clips.length===1?0:c.start);
    return c}
function addText(o){
    pushH();const H=RH();
    const c=newClip('text',Object.assign({txt:'Seu texto',font:'Segoe UI',size:Math.round(H*.07),bold:true,it:false,color:'#ffffff',stroke:'#000000',sw:0,shadow:true,glow:false,bg:false,bgc:'#000000a0',dur:3},o||{}));
    c.x=RW()/2;c.y=o&&o.yy?RH()*o.yy:RH()/2;
    freeLane(c,S.t,1);S.P.clips.push(c);S.sel=c.id;commit();renderAll();seek(S.t)}
function addSticker(em){addText({txt:em,size:Math.round(RH()*.2),bold:false,shadow:false,dur:3})}

/* ---------- mídia (importar) ---------- */
function probe(f){
    const k=KIND(f.o||f.n||f.local||''),src=srcOf(f);
    return new Promise(res=>{
        if(k==='img'){const i=new Image();i.onload=()=>res({k,w:i.naturalWidth,h:i.naturalHeight,dur:5});i.onerror=()=>res(null);i.src=src}
        else if(k==='video'||k==='audio'){const v=document.createElement(k==='video'?'video':'audio');v.preload='metadata';
            v.onloadedmetadata=()=>res({k,w:v.videoWidth||0,h:v.videoHeight||0,dur:isFinite(v.duration)?v.duration:0});v.onerror=()=>res(null);v.src=src}
        else res(null)})}
/* Entrada de arquivos: o cartão aparece NA HORA (pending) e o arquivo é lido em segundo plano (fillMedia). Nada trava a tela. */
const PEND=new Map(),isMed=n=>['img','video','audio'].includes(KIND(n));
function addFiles(list){
    const out=[];pushH();
    for(const f of list){
        const have=S.P.media.find(x=>(f.local&&x.local===f.local)||(f.n&&x.n===f.n));if(have){out.push(have);continue}
        const o=f.o||f.n||baseName(f.local||'');
        const m={id:uid(),n:f.n||null,local:f.local||null,o,k:KIND(o),gif:/\.gif$/i.test(o),w:0,h:0,dur:0,pending:1};
        S.P.media.push(m);out.push(m)}
    commit();renderMedia();
    out.forEach(m=>{if(m.pending&&!PEND.has(m.id))PEND.set(m.id,fillMedia(m))});
    return out}
async function addFile(f){return addFiles([f])[0]}
async function fillMedia(m){
    const p=await Promise.race([probe(m),sleep(20000).then(()=>null)]); // um arquivo ruim não prende nada
    PEND.delete(m.id);if(!S)return;const cur=S.P.media.find(x=>x.id===m.id);if(!cur)return;
    if(!p||(p.k!=='img'&&!p.dur)){S.P.media=S.P.media.filter(x=>x.id!==m.id);toast(`${m.o}: esse formato não tem prévia aqui. Converta em Ferramentas (comprimir).`);if(m.n&&!galHas(m))purge([m.n])}
    else{Object.assign(cur,p);delete cur.pending;genThumb(cur)}
    commit();thumbCss();renderMedia()}
/* Como o arquivo entra no editor (D.cfg.edImp): 'local' (padrão) = só guarda o caminho, instantâneo; 'copy' = copia para dentro do programa (portátil, só do editor, NÃO vai para a galeria);
   'ask' = pergunta por arquivo. "Salvar na galeria" (botão direito) copia e passa a usar a cópia da galeria. */
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const impMode=()=>['local','copy','ask'].includes(D.cfg.edImp)?D.cfg.edImp:'local';
const baseName=p=>String(p).split(/[\\/]/).pop();
const galHas=m=>!!m.n&&(D.items||[]).some(i=>(i.files||[]).some(f=>f.n===m.n));
const originOf=m=>m.local?'pc':galHas(m)?'gal':'copy';
const ORG={pc:'lido do PC',gal:'está na galeria',copy:'cópia do editor (portátil)'},OGI={pc:'🔗',gal:'🖼',copy:'📦'};
function askImport(files){return new Promise(res=>{
    const m=modal(`<h3>Como importar?</h3><small class=mu>Ler do PC: instantâneo, o arquivo continua onde está. Copiar: guarda uma cópia portátil no programa (não vai para a galeria).</small>
        <div class=vIl>${files.map((f,i)=>`<div class=vIr><span title="${E(f.name)}">${E(f.name)}</span><select data-i=${i}><option value=local>Ler do PC</option><option value=copy>Copiar</option></select></div>`).join('')}</div>
        <div class=row style="justify-content:space-between;margin-top:10px"><span><button id=iAL>Todos: PC</button> <button id=iAC>Todos: copiar</button></span><span><button id=iNo>Cancelar</button> <button class=p id=iOk>Importar</button></span></div>`);
    let fim=false;const done=v=>{if(fim)return;fim=true;clearInterval(w);if(m.isConnected)m.close();res(v)};
    const w=setInterval(()=>{if(!m.isConnected)done(null)},300);
    $('#iAL',m).onclick=()=>$$('select',m).forEach(s=>s.value='local');$('#iAC',m).onclick=()=>$$('select',m).forEach(s=>s.value='copy');
    $('#iOk',m).onclick=()=>done($$('select',m).map(s=>({f:files[+s.dataset.i],mode:s.value})));$('#iNo',m).onclick=()=>done(null)})}
async function dropPaths(files,t0){ // caminho real dos arquivos soltos (o WebView informa; senão o núcleo guarda os do último "soltar")
    const out=new Map(),need=files.filter(f=>!f.pywebviewFullPath);files.forEach(f=>{if(f.pywebviewFullPath)out.set(f,f.pywebviewFullPath)});
    if(!need.length)return out;
    for(let k=0;k<12;k++){try{const r=await fetch('api/droppaths?t='+TK).then(x=>x.json());
        if(r&&r.paths&&r.t*1000>=t0-3000){const left=[...r.paths];need.forEach(f=>{const i=left.findIndex(p=>baseName(p)===f.name);if(i>=0){out.set(f,left[i]);left.splice(i,1)}});break}}catch(e){}await sleep(100)}
    return out}

/* ---------- fila de cópias: caixinha no canto (não bloqueia a tela), cancelar um a um ou tudo ---------- */
const UQ=[];let uBusy=false,uT=0;
function upDraw(){clearTimeout(uT);uT=setTimeout(upDraw2,80)}
function upDraw2(){
    let p=document.getElementById('vUp');
    if(!UQ.length||!S){if(p)p.remove();return}
    if(!p){p=document.createElement('div');p.id='vUp';document.body.append(p);
        p.addEventListener('mousedown',e=>{const t=e.target.closest&&e.target.closest('[data-uc]');if(!t)return;e.preventDefault();e.stopPropagation();   // mousedown: a caixa é redesenhada o tempo todo e engoliria o clique
            if(t.dataset.uc==='all')UQ.filter(u=>u.st==='wait'||u.st==='run').forEach(u=>u.cancel());else{const u=UQ.find(x=>x.id===t.dataset.uc);if(u)u.cancel()}},true)}
    const act=UQ.filter(u=>u.st==='wait'||u.st==='run');
    p.innerHTML=`<div class=vUh><b>${act.length?'Copiando para o programa':'Concluído'}</b>${act.length>1?'<button data-uc=all>Cancelar tudo</button>':''}</div>`+UQ.map(u=>{
        const on=u.st==='wait'||u.st==='run',tx=u.st==='wait'?'na fila':u.st==='run'?u.pct+'%':u.st==='ok'?'✓':u.st==='x'?'cancelado':'erro';
        return `<div class=vUr><div class=vUn><span title="${E(u.name)}">${E(u.name)}</span><small>${tx}</small>${on?`<button data-uc="${u.id}" title="Cancelar só este">✕</button>`:''}</div><div class=vUb><i style="width:${u.st==='ok'?100:u.pct}%"></i></div></div>`}).join('')}
function runCopy(o){ // o = {name, src:{path} | file, onOk(nomeNoPrograma)}
    const u={id:uid(),name:o.name,pct:0,st:'wait',o};
    u.cancel=()=>{if(u.st==='wait'){u.st='x';upDraw()}else if(u.st==='run'){u.cancelled=true;if(u.xhr)u.xhr.abort();if(u.jid)fetch('api/tool/cancel?t='+TK+'&id='+u.jid).catch(()=>{})}};
    UQ.push(u);upDraw();pump()}
function sendFile(u){return new Promise((res,rej)=>{const x=new XMLHttpRequest();u.xhr=x;x.open('POST','api/up?t='+TK+'&name='+encodeURIComponent(u.o.file.name));
    x.upload.onprogress=e=>{if(e.lengthComputable){u.pct=Math.round(e.loaded*100/e.total);upDraw()}};
    x.onload=()=>{try{const r=JSON.parse(x.responseText);r.name?res(r.name):rej(new Error('sem nome'))}catch(e){rej(e)}};
    x.onerror=()=>rej(new Error('rede'));x.onabort=()=>rej(new Error('cancelado'));x.send(u.o.file)})}
async function copyPath(u){const r=await post('copylocal',u.o.src);if(!r.ok)throw new Error('não iniciou');u.jid=r.id;
    if(u.cancelled)fetch('api/tool/cancel?t='+TK+'&id='+u.jid).catch(()=>{});
    const s=await acompanhar(r.id,s=>{u.pct=s.pct||0;upDraw()});if(s.status==='pronto'&&s.out)return s.out;
    if(s.status==='cancelado')u.cancelled=true;throw new Error(s.msg||'erro')}
async function pump(){
    if(uBusy)return;uBusy=true;
    try{for(;;){const u=UQ.find(x=>x.st==='wait');if(!u)break;if(!S){u.st='x';continue}u.st='run';upDraw();
        try{const n=await(u.o.src?copyPath(u):sendFile(u));u.st='ok';u.pct=100;if(S)u.o.onOk(n)}
        catch(e){if(u.cancelled)u.st='x';else{u.st='err';toast('Falha ao copiar '+u.name)}}
        upDraw()}}
    finally{uBusy=false;setTimeout(()=>{if(!UQ.some(x=>x.st==='wait'||x.st==='run')){UQ.length=0;upDraw2()}},2500)}}

async function importFiles(files,drop,force){
    files=files.filter(f=>isMed(f.name)||(toast(f.name+': tipo não suportado'),false));if(!files.length)return;
    const t0=Date.now();let plan;
    if(!force&&impMode()==='ask'){plan=await askImport(files);if(!plan)return}
    else plan=files.map(f=>({f,mode:force||impMode()==='copy'?'copy':'local'}));
    const loc=plan.filter(x=>x.mode==='local').map(x=>x.f),paths=loc.length?await dropPaths(loc,t0):new Map(),locals=[],copies=[];let miss=0;
    for(const x of plan){
        if(x.mode==='local'){const p=paths.get(x.f);if(p)locals.push({local:p,o:x.f.name});else{miss++;copies.push({f:x.f})}}
        else copies.push({f:x.f,p:x.f.pywebviewFullPath})}
    if(miss)toast(`Não consegui o caminho de ${miss} arquivo(s); eles serão copiados para o programa.`);
    const first=locals.length?addFiles(locals)[0]:null;
    for(const c of copies){const o=c.f.name,onOk=n=>addFiles([{n,o}]);runCopy(c.p?{name:o,src:{path:c.p},onOk}:{name:o,file:c.f,onOk})}
    if(first&&drop){await PEND.get(first.id);if(S&&S.P.media.includes(first)||S&&S.P.media.some(x=>x.id===first.id))addMedia(S.P.media.find(x=>x.id===first.id),drop.start,drop.lane)}}
function saveToGallery(m){ // copia (se preciso) e cria o item na galeria; o editor passa a usar a cópia da galeria
    if(galHas(m)){toast('Esse arquivo já está na galeria');return}
    const mk=n=>{D.items.unshift({id:uid(),t:'foto',title:m.o.replace(/\.\w+$/,''),text:'',tags:[],files:[{n,o:m.o,k:KIND(m.o)}],links:[],ts:Date.now()});
        const cur=S&&S.P.media.find(x=>x.id===m.id);if(cur){cur.n=n;cur.local=null}commit();if(S)renderMedia();toast('Salvo na galeria. O editor agora usa essa cópia.')};
    if(m.n)return mk(m.n);
    runCopy({name:m.o,src:{path:m.local},onOk:mk})}
/* limpeza: pede ao núcleo para apagar do disco o que ninguém mais usa (ele confere se a galeria ou outro projeto ainda usa antes de apagar) */
async function flushSave(){try{await fetch('api/data?a='+AREA.area+'&t='+TK,{method:'POST',body:JSON.stringify(D)})}catch(e){}}
async function purge(names,sweep){names=[...new Set((names||[]).filter(Boolean))];if(!names.length&&!sweep)return;await flushSave();
    try{await fetch('api/purge?t='+TK,{method:'POST',body:JSON.stringify({names,sweep:!!sweep})})}catch(e){}}
function pickGallery(){escolherDaGaleria(async f=>{const m=await addFile({n:f.local?null:f.n,local:f.local||null,o:f.o});if(m)toast('Adicionado à biblioteca do editor')},['video','img','audio'])}
async function pickPC(){
    const r=await fetch('api/pick',{method:'POST',body:JSON.stringify({mode:'file',multi:true,media:true,title:'Escolher vídeos, fotos ou áudios'})}).then(x=>x.json()).catch(()=>({}));
    const ps=(r.paths||(r.path?[r.path]:[])).filter(p=>isMed(baseName(p))||(toast(baseName(p)+': tipo não suportado'),false));if(!ps.length)return;
    let plan=ps.map(p=>({p,mode:impMode()==='copy'?'copy':'local'}));
    if(impMode()==='ask'){const a=await askImport(ps.map(p=>({name:baseName(p)})));if(!a)return;plan=a.map((x,i)=>({p:ps[i],mode:x.mode}))}
    const locals=plan.filter(x=>x.mode==='local').map(x=>({local:x.p,o:baseName(x.p)}));if(locals.length)addFiles(locals);
    plan.filter(x=>x.mode==='copy').forEach(x=>{const o=baseName(x.p);runCopy({name:o,src:{path:x.p},onOk:n=>addFiles([{n,o}])})})}
const TQ=[];let tbusy=false;
function genThumb(m){if(m.k!=='video'||S.thumbs[m.id])return;TQ.push(m);if(!tbusy)nextThumb()}
function nextThumb(){
    const m=TQ.shift();if(!m||!S){tbusy=false;return}tbusy=true;
    const v=document.createElement('video');v.muted=true;v.preload='auto';v.src=srcOf(m);
    const fim=()=>{v.removeAttribute('src');v.load();nextThumb()};
    v.onloadeddata=()=>{v.currentTime=Math.min(.1,(m.dur||1)/2)};
    v.onseeked=()=>{try{const h=90,w=Math.round(h*(v.videoWidth/v.videoHeight||1.77)),c=document.createElement('canvas');c.width=w;c.height=h;c.getContext('2d').drawImage(v,0,0,w,h);if(S){S.thumbs[m.id]=c.toDataURL('image/jpeg',.6);thumbCss();renderMedia();schedTl()}}catch(e){}fim()};
    v.onerror=fim}
function thumbCss(){let t='';S.P.media.forEach(m=>{const u=m.k==='video'?S.thumbs[m.id]:m.k==='img'?srcOf(m):null;if(u)t+=`.vTh_${m.id}{background-image:url("${u}")}`});thCss.textContent=t}

/* ---------- painel esquerdo ---------- */
function renderLeft(){
    const L=$('#vL');
    L.innerHTML=`<div class=vRail>${[['midia','🎞️','Mídia'],['texto','🔤','Texto'],['adesivo','😀','Adesivos'],['efeitos','✨','Efeitos']].map(([k,i,l])=>`<button data-t=${k} class="${S.tab===k?'on':''}" title="${l}"><span>${i}</span>${l}</button>`).join('')}</div><div class=vPanel id=vLP></div>`;
    $$('.vRail button',L).forEach(b=>b.onclick=()=>{S.tab=b.dataset.t;renderLeft()});
    const P=$('#vLP');
    if(S.tab==='midia'){P.innerHTML=`<div class=vFo style="margin-top:0"><button class=p id=vImp>📤 Importar</button><button id=vGal>🖼 Da galeria</button></div><label class=mu style="display:flex;gap:6px;align-items:center;margin:8px 0 0">Ao importar: <select id=vImpM style="flex:1"><option value=local>Ler do PC (rápido)</option><option value=copy>Copiar para o programa</option><option value=ask>Perguntar a cada arquivo</option></select></label>
        <details class=vHow><summary>Como funciona?</summary><div><b>Ler do PC</b> (padrão): o arquivo fica onde está e o editor guarda só o caminho. Entra na hora. Se o original for movido ou apagado, o clipe perde o arquivo.<br><b>Copiar (portátil)</b>: cria uma cópia dentro do programa, usada só neste editor. Ela não aparece na galeria.<br><b>Salvar na galeria</b> (botão direito no arquivo): copia para a galeria e o editor passa a usar essa cópia, que continua funcionando mesmo se o original sumir.<br><b>✕ Tirar do editor</b>: remove só daqui. Arquivos do PC e da galeria não são apagados; cópias portáteis são excluídas do disco.</div></details>
        <small class=mu>Arraste arquivos para qualquer lugar do editor.</small><div class=vMg id=vMg></div>`;
        $('#vImp').onclick=pickPC;$('#vGal').onclick=pickGallery;const im=$('#vImpM');im.value=impMode();im.onchange=()=>{D.cfg.edImp=im.value;save()};renderMedia()}
    else if(S.tab==='texto'){P.innerHTML=`<div class=vTx>
        <button data-p=0 style="font-weight:700">Título</button>
        <button data-p=1>Legenda (caixa escura)</button>
        <button data-p=2 style="color:#00ffd5;text-shadow:0 0 8px #00ffd5">Brilho neon</button>
        <button data-p=3 style="color:#ffe600;-webkit-text-stroke:1px #000;font-weight:800">Contorno (meme)</button>
        <button data-p=4>Texto simples</button></div>`;
        const H=RH(),pre=[
            {size:Math.round(H*.09),bold:true,sw:Math.round(H*.006),txt:'Título'},
            {size:Math.round(H*.05),bold:false,bg:true,shadow:false,yy:.86,txt:'Legenda'},
            {size:Math.round(H*.08),bold:true,color:'#00ffd5',glow:true,shadow:false,txt:'Neon'},
            {size:Math.round(H*.1),bold:true,color:'#ffe600',stroke:'#000000',sw:Math.round(H*.01),font:'Impact',txt:'MEME'},
            {size:Math.round(H*.06),bold:false,shadow:false,txt:'Texto'}];
        $$('.vTx button',P).forEach(b=>b.onclick=()=>addText(pre[+b.dataset.p]))}
    else if(S.tab==='adesivo'){P.innerHTML=`<small class=mu>Clique para colocar um adesivo no vídeo. Depois é só arrastar, girar e mudar o tamanho.</small><div class=vEm>${EMOJIS.map(e=>`<button>${e}</button>`).join('')}</div>`;
        $$('.vEm button',P).forEach(b=>b.onclick=()=>addSticker(b.textContent))}
    else{P.innerHTML=`<small class=mu>Selecione um clipe na linha do tempo e escolha:</small>
        <div class=vFl style="margin-top:10px"><button data-boil draggable=true title="Clique ou arraste até um clipe">〰 Traço tremido</button></div>
        <div class=vH2 style="margin:12px 0 6px;color:var(--ac);font-size:11px;letter-spacing:.08em">FILTROS DE COR</div><div class=vFl>${FILTROS.map((f,i)=>`<button data-f=${i}>${f[0]}</button>`).join('')}</div>
        <div style="margin:14px 0 6px;color:var(--ac);font-size:11px;letter-spacing:.08em">ENTRADA</div><div class=vFl>${TIN.map(([k,l])=>`<button data-i="${k}">${l}</button>`).join('')}</div>
        <div style="margin:14px 0 6px;color:var(--ac);font-size:11px;letter-spacing:.08em">SAÍDA</div><div class=vFl>${TIN.map(([k,l])=>`<button data-o="${k}">${l}</button>`).join('')}</div>`;
        const need=()=>{const c=cur();if(!c)toast('Clique num clipe da linha do tempo primeiro');return c};
        $$('[data-boil]',P).forEach(b=>{b.onclick=()=>{const c=need();if(c)setBoil(c,boil(c)?0:2)};b.ondragstart=e=>e.dataTransfer.setData('text/x-vfx','boil')});
        $$('[data-f]',P).forEach(b=>b.onclick=()=>{const c=need();if(!c||c.type==='audio')return;pushH();c.fx=Object.assign({},FILTROS[+b.dataset.f][1]);look(c);commit();renderInsp()});
        $$('[data-i]',P).forEach(b=>b.onclick=()=>{const c=need();if(!c||c.type==='audio')return;pushH();c.tin=b.dataset.i?{k:b.dataset.i,d:Math.min(.8,c.dur/2)}:null;if(!c.tin)delete c.tin;commit();renderInsp();sync();place(c)});
        $$('[data-o]',P).forEach(b=>b.onclick=()=>{const c=need();if(!c||c.type==='audio')return;pushH();c.tout=b.dataset.o?{k:b.dataset.o,d:Math.min(.8,c.dur/2)}:null;if(!c.tout)delete c.tout;commit();renderInsp();sync();place(c)})}
}
function renderMedia(){
    const g=$('#vMg');if(!g)return;
    g.innerHTML=S.P.media.map(m=>{const th=m.pending?'⏳':m.k==='img'?`<img src="${srcOf(m)}" loading=lazy>`:m.k==='video'?(S.thumbs[m.id]?`<img src="${S.thumbs[m.id]}">`:'🎞️'):'🎵';
        return `<div class=vMi draggable=true data-m="${m.id}" title="${E(m.o)} — ${ORG[originOf(m)]}">${th}<span class=og>${OGI[originOf(m)]}</span><span class=bd>${m.pending?'lendo…':m.k==='img'?(m.gif?'GIF':'foto'):fmt(m.dur)}</span><button class=rm title="Tirar do editor">✕</button><button class=ad>＋</button></div>`}).join('')||'<small class=mu style="grid-column:1/3">Nada aqui ainda. Importe ou escolha da galeria.</small>';
    $$('.vMi',g).forEach(el=>{const m=S.P.media.find(x=>x.id===el.dataset.m);
        el.ondragstart=e=>{e.dataTransfer.setData('text/x-vmid',m.id);e.dataTransfer.effectAllowed='copy'};
        $('.ad',el).onclick=e=>{e.stopPropagation();addMedia(m)};$('.rm',el).onclick=e=>{e.stopPropagation();removeMedia(m)};el.ondblclick=()=>addMedia(m);
        el.oncontextmenu=e=>{e.preventDefault();e.stopPropagation();ctxMenu(e.clientX,e.clientY,[
            {label:'＋ Adicionar à linha do tempo',fn:()=>addMedia(m)},
            ...(originOf(m)!=='gal'?[{label:'💾 Salvar na galeria (copia e usa a cópia)',fn:()=>saveToGallery(m)}]:[]),{label:'🗑️ Tirar do editor',fn:()=>removeMedia(m)}])}})}
/* Tirar do editor: PC = só some a referência (o arquivo do PC nunca é tocado); galeria = continua na galeria; cópia portátil do editor = apagada do disco (purge). */
async function removeMedia(m){
    const og=originOf(m),used=S.P.clips.filter(c=>c.mid===m.id).length;let q=null;
    if(og==='copy')q=`Apagar "${m.o}" do editor?${used?` Ele está em ${used} clipe(s) da linha do tempo, que também serão apagados.`:''} A cópia guardada no programa será excluída do disco e isso não dá para desfazer.`;
    else if(used)q=`"${m.o}" está em ${used} clipe(s) da linha do tempo. Tirar do editor e apagar esses clipes?`;
    if(q&&!await askConfirm(q))return;
    pushH();
    const ids=S.P.clips.filter(c=>c.mid===m.id).map(c=>c.id),files=[m.n,...Object.values(m.atr||{})];
    S.P.clips=S.P.clips.filter(c=>c.mid!==m.id);S.P.media=S.P.media.filter(x=>x.id!==m.id);delete S.thumbs[m.id];PEND.delete(m.id);
    for(const id of ids){const e=S.els[id];if(e){try{if(e.tagName!=='CANVAS')e.removeAttribute('src');e.remove()}catch(x){}delete S.els[id]}rmAux(id)} // só some o que era dele: o resto da prévia não pisca
    if(S.sel&&!cur())S.sel=null;
    commit();thumbCss();renderMedia();renderAll();sync();
    toast(og==='pc'?'Tirado do editor. O arquivo no PC continua onde estava.':og==='gal'?'Tirado do editor. O arquivo continua na galeria.':'Removido. A cópia do editor foi apagada.');
    purge(files)}

/* ---------- painel direito (propriedades) ---------- */
function sec(id,titulo,html,aberto){const o=S.secs[id]!==undefined?S.secs[id]:aberto!==false;return `<details class=vSec data-s=${id} ${o?'open':''}><summary>${titulo}</summary>${html}</details>`}
function renderInsp(){
    const R=$('#vR'),c=cur();S.defs=[];
    if(!c){R.innerHTML=`<div class=vPanel><div class=vH style="margin:0 0 6px;color:var(--ac);font-size:11px;letter-spacing:.08em">PROJETO</div>
        <div class=vRow><label>Nome</label><b>${E(S.P.n)}</b></div>
        <div class=vRow><label>Formato</label><span>${S.P.res?S.P.res[0]+'×'+S.P.res[1]:'automático (pelo 1º arquivo)'}</span></div>
        <div class=vRow><label>FPS</label><span>${S.P.fps}</span></div>
        <div class=vRow><label>Duração</label><span>${fmt(total())}</span></div>
        <button id=vFmt style="margin-top:8px">📐 Formato e FPS…</button>
        <p class=mu style="margin-top:18px;font-size:12px;line-height:1.55">Clique num clipe da linha do tempo (ou no vídeo) para editar.<br><br><b>Atalhos</b><br>Espaço = tocar · S = dividir<br>Delete = excluir · Ctrl+D = duplicar<br>← → = quadro a quadro<br>Ctrl+Z / Ctrl+Y = desfazer / refazer<br><br><b>Animar:</b> toque no ◇ ao lado de uma propriedade, mova a linha branca e mude o valor.</p></div>`;
        $('#vFmt').onclick=formatoModal;return}
    const vis=c.type!=='audio',snd=kinds(c),H=RH();
    const arow=k=>{const p=PRM[k],id='vi_'+k;S.defs.push({id,k});const v=+p[0](baseVal(c,k)).toFixed(1);
        return `<div class=vRow><label>${p[6]}</label><input type=range id=${id} min=${p[2]} max=${p[3]} step=${p[4]} value="${v}"><input type=number class=vNum data-r=${id} value="${v}" step=${p[4]}><button class="vKf" data-k=${k} title="Keyframe: guarda este valor neste ponto da linha do tempo">◇</button></div>`};
    const srow=(key,label,min,max,step,get,set)=>{const id='vs_'+key;S.defs.push({id,set,st:1});return `<div class=vRow><label>${label}</label><input type=range id=${id} min=${min} max=${max} step=${step} value="${get()}"><input type=number class=vNum data-r=${id} value="${get()}" step=${step}></div>`};
    let h=`<div class=vPanel><div style="color:var(--ac);font-size:11px;letter-spacing:.08em;margin-bottom:4px">${ICON[c.type]} ${E(c.type==='text'?'TEXTO':((media(c)||{}).o||'CLIPE').toUpperCase())}</div>`;
    if(c.type==='text'){
        h+=sec('txt','Texto',`<textarea id=vTxt>${E(c.txt)}</textarea>
        <div class=vRow><label>Fonte</label><select id=vFont>${FONTS.map(f=>`<option ${f===c.font?'selected':''}>${f}</option>`).join('')}</select></div>`+
        srow('size','Tamanho',10,Math.round(H*.5),1,()=>Math.round(c.size),v=>c.size=v)+
        `<div class=vRow><label>Estilo</label><label><input type=checkbox id=vB ${c.bold?'checked':''}> <b>B</b></label><label><input type=checkbox id=vI ${c.it?'checked':''}> <i>I</i></label><label><input type=checkbox id=vSh ${c.shadow?'checked':''}> sombra</label><label><input type=checkbox id=vGl ${c.glow?'checked':''}> brilho</label></div>
        <div class=vRow><label>Cor</label><input type=color id=vCo value="${c.color.slice(0,7)}"><label style="width:auto">Contorno</label><input type=color id=vSt value="${(c.stroke||'#000000').slice(0,7)}"></div>`+
        srow('sw','Espessura',0,Math.round(H*.03),1,()=>c.sw||0,v=>c.sw=v)+
        `<div class=vRow><label>Fundo</label><label><input type=checkbox id=vBg ${c.bg?'checked':''}> caixa</label><input type=color id=vBc value="${(c.bgc||'#000000').slice(0,7)}"></div>`)}
    if(vis)h+=sec('tf','Posição e tamanho',arow('x')+arow('y')+arow('sc')+arow('sx')+arow('sy')+arow('rot')+arow('op'));
    if(vis)h+=sec('an','Animação',`<div class=vRow><label>Entrada</label><select id=vTi>${TIN.map(([k,l])=>`<option value="${k}" ${(c.tin&&c.tin.k||'')===k?'selected':''}>${l}</option>`).join('')}</select></div>
        <div class=vRow><label>Duração</label><input type=range id=vTid min=.1 max=${Math.max(.2,+(c.dur/2).toFixed(2))} step=.05 value="${c.tin?c.tin.d:.5}"></div>
        <div class=vRow><label>Saída</label><select id=vTo>${TIN.map(([k,l])=>`<option value="${k}" ${(c.tout&&c.tout.k||'')===k?'selected':''}>${l}</option>`).join('')}</select></div>
        <div class=vRow><label>Duração</label><input type=range id=vTod min=.1 max=${Math.max(.2,+(c.dur/2).toFixed(2))} step=.05 value="${c.tout?c.tout.d:.5}"></div>
        <div class=vRow><label>Keyframes</label><button id=vKp title="Keyframe anterior">◀</button><button id=vKn title="Próximo keyframe">▶</button><button id=vKc>Limpar</button></div>
        <div class=vRow><label></label><button id=vKa>◆ Marcar tudo</button><button id=vRs>↺ Resetar</button></div>
        <div class=vRow><label>Suavização</label><select id=vKe><option value="l">Linear</option><option value="i">Entrar devagar</option><option value="o">Sair rápido</option><option value="io">Suave nos dois</option></select></div>
        <small class=mu>A suavização vale para o trecho que começa no último keyframe antes da linha branca.</small>`,false);
    if(vis){const f=c.fx||{br:0,ct:1,sat:1,blur:0};
        h+=sec('fx','Cor e filtros',arow('br')+arow('ct')+arow('sat')+arow('blur')+arow('boil')+`<small class=mu>Na prévia o brilho é aproximado; a exportação usa o ffmpeg.</small>`,false);
        const m=c.mask;
        h+=sec('mk','Máscara',`<div class=vRow><label></label><label><input type=checkbox id=vMk ${m?'checked':''}> Usar máscara</label></div>`+(m?`
        <div class=vRow><label>Forma</label><select id=vMs><option value=ellipse ${m.s==='ellipse'?'selected':''}>Elipse</option><option value=rect ${m.s==='rect'?'selected':''}>Retângulo</option></select></div>`+
        arow('ma')+arow('mcx')+arow('mcy')+arow('mw')+arow('mh')+arow('mf')+`<div class=vRow><label></label><label><input type=checkbox id=vMi2 ${m.inv?'checked':''}> Inverter</label></div>`:''),false)}
    if(snd){const mm=media(c);if(mm&&mm.k!=='img')loadTracks(mm)}
    if(snd){const sp=spdOf(c);h+=sec('sp','Velocidade',`<div class=vRow><label>Velocidade</label><input type=range id=vSpR min=.1 max=5 step=.05 value="${clamp(sp,.1,5)}"><input type=number class=vNum id=vSpN value="${+sp.toFixed(4)}" step=.1 min=${SPD_MIN} title="Clique e digite a velocidade que quiser" style="width:84px"><span class=mu>×</span></div>
        <div class=vRow><label>Áudio</label><select id=vSpA><option value=0 ${c.apt?'':'selected'}>Normal (mesmo tom)</option><option value=1 ${c.apt?'selected':''}>Com efeito (tom muda)</option></select></div>
        <small class=mu>A barra vai de 0,1× a 5×. Clique no número e digite para ir além (${SPD_MIN}× a ${SPD_MAX}×). A duração do clipe muda junto. A prévia só toca de 0,06× a 16×; fora disso ela "pula" sem som, mas a exportação sai certa.</small>`)}
    if(snd)h+=sec('sd','Som',arow('vol')+`<div class=vRow><label></label><label><input type=checkbox id=vMu ${c.mute?'checked':''}> Silenciar</label></div>${trackRow(c)}<small class=mu>Acima de 100% só vale na exportação.</small>`);
    h+=sec('tp','Tempo',`<div class=vRow><label>Início (s)</label><input type=number class=vNum id=vSt0 value="${c.start.toFixed(2)}" step=.1 min=0 style="width:80px"></div>
        <div class=vRow><label>Duração (s)</label><input type=number class=vNum id=vDu value="${c.dur.toFixed(2)}" step=.1 min=.1 style="width:80px"></div>
        <div class=vFo><button id=vSp>✂ Dividir</button><button id=vDp>📄 Duplicar</button><button id=vDl>🗑 Excluir</button></div>`)+`</div>`;
    R.innerHTML=h;
    if(c&&c.type!=='audio'){const fx=S.rtab==='fx',bar=document.createElement('div');bar.style.cssText='display:flex;gap:6px;margin:0 0 8px';
        [['','Propriedades'],['fx','✨ Efeitos']].forEach(([k,l])=>{const b=document.createElement('button');b.textContent=l;b.style.flex=1;if((S.rtab||'')===k)b.className='p';b.onclick=()=>{S.rtab=k;renderInsp()};bar.append(b)});
        $$('details.vSec',R).forEach(d=>{const ef=d.dataset.s==='fx'||d.dataset.s==='mk';d.style.display=ef===fx?'':'none';if(fx&&ef)d.open=true});R.prepend(bar)}
    $$('.vSec',R).forEach(d=>d.ontoggle=()=>{S.secs[d.dataset.s]=d.open});
    const after=()=>{place(c);look(c);drawSel();schedTl();sync()};
    S.defs.forEach(d=>{const r=$('#'+d.id,R),n=$('[data-r='+d.id+']',R);
        const ap=v=>{if(isNaN(v))return;if(d.st){d.set(v);r.value=v;n.value=v;if(c.type==='text'&&(d.id==='vs_size'||d.id==='vs_sw'))redrawText(c);else after();if(d.id.startsWith('vs_m'))look(c)}
            else{setProp(c,d.k,PRM[d.k][1](v));r.value=v;n.value=v;after();syncInsp(true)}};
        r.onpointerdown=()=>pushH();n.onfocus=()=>pushH();r.oninput=()=>ap(+r.value);n.oninput=()=>ap(+n.value);r.onchange=n.onchange=commit});
    const q=id=>$('#'+id,R);
    if(q('vKa'))q('vKa').onclick=()=>{pushH();for(const k of['x','y','sc','sx','sy','rot','op'])if(!keyAt(c,k)){if(c[k]==null)c[k]=1;toggleKf(c,k)}refresh(c)};
    if(q('vRs'))q('vRs').onclick=()=>resetar(c);
    $$('.vKf',R).forEach(b=>b.onclick=()=>{pushH();toggleKf(c,b.dataset.k);commit();syncInsp(true);schedTl();sync();place(c)});
    if(c.type==='text'){
        const T=$('#vTxt',R);T.onfocus=()=>pushH();T.oninput=()=>{c.txt=T.value;redrawText(c);schedTl()};T.onchange=commit;
        const tg=(id,k)=>{const el=$('#'+id,R);el.onchange=()=>{pushH();c[k]=el.checked;redrawText(c);commit()}};tg('vB','bold');tg('vI','it');tg('vSh','shadow');tg('vGl','glow');tg('vBg','bg');
        const cl=(id,k)=>{const el=$('#'+id,R);el.onpointerdown=()=>pushH();el.oninput=()=>{c[k]=el.value;redrawText(c)};el.onchange=commit};cl('vCo','color');cl('vSt','stroke');cl('vBc','bgc');
        $('#vFont',R).onchange=e=>{pushH();c.font=e.target.value;redrawText(c);commit()}}
    if(vis){
        const setT=(w,key)=>{const s=$('#'+(w==='tin'?'vTi':'vTo'),R),d=$('#'+(w==='tin'?'vTid':'vTod'),R);
            s.onchange=()=>{pushH();if(s.value)c[w]={k:s.value,d:+d.value};else delete c[w];commit();sync();place(c)};d.onpointerdown=()=>pushH();d.oninput=()=>{if(c[w]){c[w].d=+d.value;sync();place(c)}};d.onchange=commit};
        setT('tin');setT('tout');
        $('#vKc',R).onclick=()=>{pushH();delete c.kf;commit();renderInsp();schedTl();sync();place(c)};
        const go=dir=>{const ts=kfTimes(c).sort((a,b)=>a-b),t=trOf(c),q=dir>0?ts.find(x=>x>t+.01):ts.slice().reverse().find(x=>x<t-.01);if(q!=null)seek(c.start+q);else toast('Não há mais keyframes nesse sentido')};
        $('#vKp',R).onclick=()=>go(-1);$('#vKn',R).onclick=()=>go(1);
        $('#vKe',R).onchange=e=>{pushH();const t=trOf(c);Object.values(c.kf||{}).forEach(L=>{const q=L.filter(x=>x.t<=t+.001).pop();if(q)q.e=e.target.value});commit();sync()};
        const mk=$('#vMk',R);mk.onchange=()=>{pushH();if(mk.checked)c.mask=maskDef();else delete c.mask;look(c);commit();renderInsp()};
        if(c.mask){$('#vMs',R).onchange=e=>{pushH();c.mask.s=e.target.value;look(c);commit()};$('#vMi2',R).onchange=e=>{pushH();c.mask.inv=e.target.checked;look(c);commit()}}}
    if(snd)$('#vMu',R).onchange=e=>{pushH();c.mute=e.target.checked;sync();commit()};
    if(snd){const r=q('vSpR'),n=q('vSpN'),upd=()=>{const s=spdOf(c),d=q('vDu');if(d)d.value=c.dur.toFixed(2);r.value=clamp(s,.1,5);n.value=+s.toFixed(4);schedTl();sync();updHead();drawSel()};
        r.onpointerdown=()=>pushH();r.oninput=()=>{setSpeed(c,+r.value);upd()};r.onchange=commit;
        n.onfocus=()=>{pushH();n.select()};n.onchange=()=>{const v=parseFloat(String(n.value).replace(',','.'));if(v>0){setSpeed(c,v);upd();commit()}else upd()};
        q('vSpA').onchange=e=>{pushH();if(e.target.value==='1')c.apt=true;else delete c.apt;commit();sync()}}
    if(snd&&q('vAtk'))q('vAtk').onchange=e=>{pushH();const k=+e.target.value;if(k>0)c.atk=k;else delete c.atk;soltarFaixas();commit();if(k>0&&!trkFile(c))prepTrack(c);sync();renderAll()};
    $('#vSt0',R).onchange=e=>{pushH();c.start=free(c,Math.max(0,+e.target.value||0),c.lane);commit();renderAll()};
    $('#vDu',R).onchange=e=>{pushH();setDur(c,+e.target.value);commit();renderAll()};
    $('#vSp',R).onclick=split;$('#vDp',R).onclick=dup;$('#vDl',R).onclick=del;
    syncInsp(true)}
let _si=0;function syncInspSoon(){const n=performance.now();if(n-_si>90){_si=n;syncInsp()}}
function syncInsp(force){ // atualiza só os números (e os ◆) conforme a linha branca anda
    const c=cur();if(!c||!S.defs)return;const R=$('#vR');
    S.defs.forEach(d=>{if(d.st)return;const r=$('#'+d.id,R),n=$('[data-r='+d.id+']',R);if(!r)return;const v=+PRM[d.k][0](baseVal(c,d.k)).toFixed(1);if(document.activeElement!==n){r.value=v;n.value=v}});
    $$('.vKf',R).forEach(b=>{const k=b.dataset.k,an=c.kf&&c.kf[k]&&c.kf[k].length,q=keyAt(c,k);b.textContent=q?'◆':'◇';b.classList.toggle('on',!!an)})}
/* velocidade do clipe: c.spd (1 = normal; <1 câmera lenta; >1 acelerado) e c.apt (true = áudio com tom acelerado/grave) */
const SPD_MIN=.001,SPD_MAX=10000,spdOf=c=>c.spd>0?c.spd:1;

/* ---------- faixas de áudio do arquivo (ex.: vídeo com 2 áudios: jogo + microfone) ----------
   c.atk = número da faixa (0 = a primeira/padrão). m.at = lista de faixas do arquivo (ffprobe, guardada na mídia).
   Prévia: o navegador só toca a faixa padrão, então a faixa escolhida vira um mp3 leve (m.atr[faixa]) tocado por um <audio> à parte.
   Exportação: SEMPRE lê a faixa direto do arquivo original (c.atk -> [n:a:k] no ffmpeg). Veja a NOTA sobre arquivos de apoio no topo. */
const ATB={},ATF={},ATQ={};
const trkFile=c=>{const m=media(c);return c.atk>0&&m&&m.atr?m.atr[c.atk]||null:null};
const srcRef=m=>m.local?{path:m.local}:{midia:m.n};
async function loadTracks(m){
    if(m.at!==undefined||ATQ[m.id])return;ATQ[m.id]=1;
    try{const r=await post('atracks',srcRef(m));if(r&&r.ok){m.at=Array.isArray(r.t)?r.t:[];delete ATQ[m.id];if(S){commit();const c=cur();if(c&&c.mid===m.id)renderInsp()}}}catch(e){}}
function trackRow(c){const m=media(c),T=m&&m.at;if(!T||T.length<2)return'';
    return `<div class=vRow><label>Faixa</label><select id=vAtk>${T.map((t,i)=>{const nm=[t.tt,t.lg].filter(Boolean).join(' · ');return `<option value=${i} ${(c.atk||0)===i?'selected':''}>Faixa ${i+1}${nm?' — '+E(nm):''}${t.ch?' ('+t.ch+'ch)':''}</option>`}).join('')}</select></div><small class=mu id=vAtS></small>`}
function getAux(c,f){const k=c.id+'~a';let e=S.els[k];if(e&&e._src2===f)return e;if(e){e.removeAttribute('src');e.remove()}
    e=document.createElement('audio');e.preload='auto';e.src=srcOf({n:f});e._src2=f;e.className='vEl';
    e.onerror=()=>{const m=media(c);if(m&&m.atr&&m.atr[c.atk]===f){delete m.atr[c.atk];commit()}}; // arquivo sumiu (ex.: desfazer): some da lista e é gerado de novo
    S.root.append(e);S.els[k]=e;return e}
function rmAux(id){const k=id+'~a',e=S.els[k];if(e){try{e.removeAttribute('src');e.remove()}catch(x){}delete S.els[k]}}
async function prepTrack(c){
    const m=media(c);if(!m||!(c.atk>0))return;const k=c.atk,key=m.id+':'+k;if(key in ATB||ATF[key])return;
    ATB[key]=0;schedTl();
    try{const r=await post('atrack',{...srcRef(m),k});if(!r.ok)throw new Error('nao iniciou');
        const s=await acompanhar(r.id,s=>{ATB[key]=s.pct||0;schedTl();const e=$('#vAtS');if(e&&S&&S.sel===c.id)e.textContent='Preparando a faixa para a prévia… '+(s.pct||0)+'%'});
        if(s.status!=='pronto'||!s.out)throw new Error(s.msg||'erro');
        const mm=S&&S.P.media.find(x=>x.id===m.id);
        if(mm&&S.P.clips.some(x=>x.mid===m.id&&x.atk===k)){(mm.atr=mm.atr||{})[k]=s.out;commit()} // se já trocou de faixa, o arquivo ficou sem uso e o núcleo apaga sozinho
    }catch(e){ATF[key]=1;toast('Não consegui preparar essa faixa para a prévia. A exportação ainda usa a faixa escolhida.')}
    finally{delete ATB[key];if(S){schedTl();const e=$('#vAtS');if(e)e.textContent='';sync()}}}
function soltarFaixas(){ // tira da lista as faixas extraídas que nenhum clipe usa mais e manda apagar o arquivo do disco
    let ch=false;const drop=[];for(const m of S.P.media){if(!m.atr)continue;
        for(const k of Object.keys(m.atr))if(!S.P.clips.some(c=>c.mid===m.id&&String(c.atk)===k)){drop.push(m.atr[k]);delete m.atr[k];ch=true}
        if(!Object.keys(m.atr).length){delete m.atr;ch=true}}
    if(ch)commit();if(drop.length)purge(drop)}
function maxDur(c){const m=media(c);return kinds(c)&&m?Math.max(.02,(m.dur-c.in)/spdOf(c)):1e6}
function setDur(c,d){d=clamp(d||c.dur,.02,maxDur(c));const nx=S.P.clips.filter(x=>x!==c&&x.lane===c.lane&&x.start>=c.start-1e-6).sort((a,b)=>a.start-b.start)[0];if(nx)d=Math.min(d,nx.start-c.start);c.dur=Math.max(.02,d)}
function setSpeed(c,v){ // muda a velocidade mantendo o mesmo trecho do arquivo: a duração do clipe se ajusta
    if(!kinds(c)||!(v>0))return;v=clamp(v,SPD_MIN,SPD_MAX);const o=spdOf(c);if(Math.abs(v-o)<1e-9)return;
    const span=c.dur*o;if(Math.abs(v-1)<1e-9)delete c.spd;else c.spd=v;setDur(c,span/v)}
async function askSpeed(c){const v=await ask('Velocidade (2 = dobro, 0.5 = metade, 0.01 = bem lento)',String(+spdOf(c).toFixed(4)));
    const n=parseFloat(String(v==null?'':v).replace(',','.'));if(n>0){pushH();setSpeed(c,n);commit();renderAll();sync()}}

/* ---------- ações de edição ---------- */
function split(){
    let c=cur();if(!c||S.t<=c.start+.05||S.t>=c.start+c.dur-.05){c=S.P.clips.filter(x=>S.t>x.start+.05&&S.t<x.start+x.dur-.05).sort((a,b)=>b.lane-a.lane)[0]}
    if(!c)return toast('Coloque a linha branca sobre o clipe que quer dividir');
    pushH();const cut=S.t-c.start,b=JSON.parse(JSON.stringify(c));b.id=uid();b.start=S.t;b.dur=c.dur-cut;if(kinds(c))b.in=c.in+cut*spdOf(c);
    if(c.kf){ // keyframes acompanham: valor no corte vira o começo do 2º pedaço
        const nk={},ok={};for(const k in c.kf){const L=c.kf[k],vc=kfVal(L,cut,c[k]);
            ok[k]=L.filter(q=>q.t<cut).concat([{t:cut,v:vc,e:'l'}]);nk[k]=[{t:0,v:vc,e:(L.filter(q=>q.t<=cut).pop()||{}).e||'l'}].concat(L.filter(q=>q.t>cut).map(q=>({...q,t:q.t-cut})))}
        c.kf=ok;b.kf=nk}
    delete c.tout;delete b.tin;c.dur=cut;
    S.P.clips.push(b);S.sel=b.id;commit();renderAll()}
function dup(){const c=cur();if(!c)return;pushH();const b=JSON.parse(JSON.stringify(c));b.id=uid();b.start=free(b,c.start+c.dur,c.lane);S.P.clips.push(b);S.sel=b.id;commit();renderAll()}
function del(){const c=cur();if(!c)return;pushH();S.P.clips=S.P.clips.filter(x=>x!==c);const e=S.els[c.id];if(e){e.remove();delete S.els[c.id]}rmAux(c.id);S.sel=null;soltarFaixas();commit();renderAll();sync()}

/* ---------- linha do tempo ---------- */
const laneList=()=>{let mx=0,mn=-1;S.P.clips.forEach(c=>{mx=Math.max(mx,c.lane);mn=Math.min(mn,c.lane)});const r=[];for(let l=mx+1;l>=(S.P.clips.some(c=>c.lane<0)?mn-1:mn);l--)r.push(l);return r};
const laneFor=(type,l)=>type==='audio'?Math.min(l,-1):Math.max(l,0);
const laneTop=l=>RULER_H+laneList().indexOf(l)*LANE_H;
const X=t=>OFF+t*S.pxs;
const WAVE={};
async function loadWave(m){WAVE[m.id]=[];try{const a=await new OfflineAudioContext(1,1,8000).decodeAudioData(await(await fetch(srcOf(m))).arrayBuffer()),d=a.getChannelData(0),p=[];
    for(let i=0;i<d.length;i+=160){let v=0;for(let j=i;j<i+160&&j<d.length;j++)v=Math.max(v,Math.abs(d[j]));p.push(v)}WAVE[m.id]=p;if(S)schedTl()}catch(e){}}
const fadeG=(c,t)=>clamp(Math.min(c.fi?t/c.fi:1,c.fo?(c.dur-t)/c.fo:1),0,1);
const fadeX=(c,v)=>c.fi||c.fo?`(${v})${c.fi?`*min(1,t/${nf(c.fi)})`:''}${c.fo?`*min(1,max(0,(${nf(c.dur)}-t)/${nf(c.fo)}))`:''}`:v;
function sound(c,m){if(!m||!(c.type==='audio'||c.type==='video'&&!c.mute))return'';if(!WAVE[m.id])loadWave(m);
    const p=WAVE[m.id],W=c.dur*S.pxs,n=Math.max(1,Math.min(800,Math.round(W/3)));let d='';
    if(p.length)for(let i=0;i<n;i++){const a=Math.floor((c.in+i/n*c.dur*spdOf(c))*50),b=Math.max(a+1,Math.floor((c.in+(i+1)/n*c.dur*spdOf(c))*50));let v=0;for(let j=a;j<b&&j<p.length;j++)v=Math.max(v,p[j]);d+=`M${i+.5} ${100-Math.max(2,v*100)}V100`}
    const fh=(k,side,clip)=>{const w=(c[k]||0)*S.pxs;return`<u style="position:absolute;top:0;bottom:0;${side}:0;width:${w}px;background:#000a;clip-path:polygon(${clip});pointer-events:none"></u><b class=fh data-f=${k} title="Arraste: fade" style="position:absolute;top:1px;${side}:${Math.max(0,w-6)}px;width:12px;height:12px;border-radius:50%;background:#fff;border:2px solid #000;z-index:6;cursor:ew-resize"></b>`};
    return`<svg viewBox="0 0 ${n} 100" preserveAspectRatio=none style="position:absolute;left:0;bottom:0;width:100%;height:${c.type==='audio'?80:50}%;pointer-events:none;background:#0006"><path d="${d}" stroke="#7dffc4" stroke-width=".7" fill=none /></svg>${fh('fi','left','0 0,100% 0,0 100%')}${fh('fo','right','0 0,100% 0,100% 100%')}<span style="position:absolute;right:14px;bottom:1px;font-size:11px;pointer-events:none">🔊</span>`}
function fadeDown(e){e.preventDefault();e.stopPropagation();if(e.button!==0)return;const k=e.target.dataset.f,c=clipById(e.target.closest('.vClip').dataset.id),x0=e.clientX,v0=c[k]||0;S.sel=c.id;pushH();
    const mv=ev=>{c[k]=clamp(v0+(k==='fi'?1:-1)*(ev.clientX-x0)/S.pxs,0,c.dur);renderTl()};
    const fim=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',fim);commit();renderAll()};
    addEventListener('pointermove',mv);addEventListener('pointerup',fim)}
function renderTl(){
    const I=$('#vTI');if(!I)return;const lanes=laneList(),W=$('#vTW').clientWidth;
    const len=Math.max(total()+20,(W-OFF)/S.pxs+1);I.style.width=X(len)+'px';I.style.height=RULER_H+lanes.length*LANE_H+10+'px';
    const steps=[.1,.2,.5,1,2,5,10,15,30,60,120,300,600],step=steps.find(s=>s*S.pxs>=80)||600,sub=step/5;
    let h=`<div class=vRl id=vRl>`;for(let t=0;t<=len;t+=sub){const major=Math.abs(t/step-Math.round(t/step))<1e-6;h+=`<div class="vTk ${major?'':'s'}" style="left:${X(t)}px">${major?fmt(t).replace(/\.0$/,''):''}</div>`}h+=`</div>`;
    lanes.forEach(l=>{h+=`<div class=vLn style="top:${laneTop(l)}px"></div><div class=vGt style="position:absolute;top:${laneTop(l)}px">${l===0?'🎞️':l<0?'🎵':'🧩'}</div>`});
    if(!S.P.clips.length)h+=`<div class=vEmpty style="top:${laneTop(0)+12}px">Arraste mídia aqui ou clique no ＋ de um arquivo da biblioteca</div>`;
    S.P.clips.forEach(c=>{const m=media(c),lab=c.type==='text'?c.txt.replace(/\n/g,' '):(m?m.o:''),th=(c.type==='video'||c.type==='img')&&m?`vTh_${m.id}`:'';
        const kd=kfTimes(c).map(t=>`<b class=kd data-t="${t}" style="left:${t*S.pxs}px"></b>`).join(''),pxp=c.atk>0&&m?ATB[m.id+':'+c.atk]:undefined;
        h+=`<div class="vClip ${c.type} ${th} ${c.id===S.sel?'sel':''}" data-id=${c.id} style="left:${X(c.start)}px;top:${laneTop(c.lane)+4}px;width:${Math.max(6,c.dur*S.pxs)}px"${pxp!=null?' title="Preparando o áudio desta faixa para a prévia tocar certinho. Seu vídeo original continua guardado e a exportação sempre usa o original."':''}><i class="h l"></i><span class=vCl>${boil(c)||c.mask||c.fx&&(c.fx.br||c.fx.blur||c.fx.ct!==1||c.fx.sat!==1)?'✨':''}${c.spd&&c.spd!==1?'⏱'+(+c.spd.toFixed(3))+'× ':''}${ICON[c.type]} ${E(lab)}</span>${sound(c,m)}${kd}${pxp!=null?`<u class=vPx style="width:${pxp}%"></u>`:''}<i class="h r"></i></div>`});
    h+=`<div id=vPH></div>`;I.innerHTML=h;S.lastTc='';updHead()}
function updHead(){const ph=$('#vPH');if(ph)ph.style.transform=`translateX(${X(S.t)}px)`;const tc=$('#vTc'),s=fmt(S.t)+' / '+fmt(total());if(tc&&s!==S.lastTc){tc.textContent=s;S.lastTc=s}
    if(S.playing){const w=$('#vTW'),x=X(S.t);if(x>w.scrollLeft+w.clientWidth-60)w.scrollLeft=x-80;else if(x<w.scrollLeft)w.scrollLeft=Math.max(0,x-80)}}
function setZoom(p){S.pxs=clamp(p,8,500);const z=$('#vZm');if(z)z.value=Math.log(S.pxs);renderTl()}
function snapT(c,start,tol){
    if(!S.snap)return start;const pts=[S.t,0];S.P.clips.forEach(x=>{if(x!==c)pts.push(x.start,x.start+x.dur)});let best=start,bd=tol;
    for(const p of pts){const d1=Math.abs(p-start),d2=Math.abs(p-(start+c.dur));if(d1<bd){bd=d1;best=p}if(d2<bd){bd=d2;best=p-c.dur}}return best}
function kfDown(e){
    e.preventDefault();e.stopPropagation();const el=e.target,c=clipById(el.closest('.vClip').dataset.id),t0=+el.dataset.t;
    const ks=Object.values(c.kf||{}).flat().filter(k=>Math.abs(k.t-t0)<.02);S.sel=c.id;pushH();
    if(e.button===2){for(const p in c.kf){c.kf[p]=c.kf[p].filter(k=>!ks.includes(k));if(!c.kf[p].length)delete c.kf[p]}commit();renderAll();sync();place(c);return}
    const x0=e.clientX;let t=t0;seek(c.start+Math.min(t0,c.dur-.001));
    const mv=ev=>{t=clamp(t0+(ev.clientX-x0)/S.pxs,0,c.dur);el.style.left=t*S.pxs+'px';ks.forEach(k=>k.t=t);seek(c.start+Math.min(t,c.dur-.001));place(c)};
    const fim=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',fim);for(const p in c.kf)c.kf[p].sort((a,b)=>a.t-b.t);commit();renderAll()};
    addEventListener('pointermove',mv);addEventListener('pointerup',fim)}
function tlDown(e){
    if(e.target.classList.contains('kd'))return kfDown(e);
    if(e.target.classList.contains('fh'))return fadeDown(e);
    if(e.button!==0)return;const I=$('#vTI');
    const ce=e.target.closest('.vClip');
    if(!ce){
        if(!e.target.closest('#vRl')){S.sel=null;renderTl();renderInsp();drawSel()}
        const mv=ev=>{seek((ev.clientX-I.getBoundingClientRect().left-OFF)/S.pxs)};mv(e);
        const up_=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',up_)};addEventListener('pointermove',mv);addEventListener('pointerup',up_);return}
    const c=clipById(ce.dataset.id),mode=e.target.classList.contains('l')?'l':e.target.classList.contains('r')?'r':'m';
    if(S.sel!==c.id){S.sel=c.id;$$('.vClip.sel',I).forEach(x=>x.classList.remove('sel'));ce.classList.add('sel');renderInsp();drawSel()}
    pushH();const x0=e.clientX,y0=e.clientY,s0=c.start,d0=c.dur,i0=c.in,l0=c.lane;let moved=false;const tol=9/S.pxs,LS=laneList(),top0=l=>RULER_H+LS.indexOf(l)*LANE_H;
    const mv=ev=>{const dx=(ev.clientX-x0)/S.pxs;if(Math.abs(ev.clientX-x0)+Math.abs(ev.clientY-y0)>3)moved=true;if(!moved)return;
        if(mode==='m'){const l=laneFor(c.type,LS[clamp(Math.floor((ev.clientY-I.getBoundingClientRect().top-RULER_H)/LANE_H),0,LS.length-1)]);
            const s=snapT(c,Math.max(0,s0+dx),tol);c.lane=l;c.start=free(c,Math.max(0,s),l);
            ce.style.left=X(c.start)+'px';ce.style.top=top0(l)+4+'px'}
        else if(mode==='r'){const end=snapT({dur:0},s0+d0+dx,tol);c.dur=clamp(end-s0,.1,maxDur(c));const nx=S.P.clips.filter(x=>x!==c&&x.lane===c.lane&&x.start>=s0-1e-6).sort((a,b)=>a.start-b.start)[0];if(nx)c.dur=Math.min(c.dur,nx.start-s0);ce.style.width=Math.max(6,c.dur*S.pxs)+'px'}
        else{let ns=snapT({dur:0},s0+dx,tol);ns=clamp(ns,0,s0+d0-.1);if(kinds(c))ns=Math.max(ns,s0-i0/spdOf(c));
            const pv=S.P.clips.filter(x=>x!==c&&x.lane===c.lane&&x.start+x.dur<=s0+1e-6).sort((a,b)=>b.start-a.start)[0];if(pv)ns=Math.max(ns,pv.start+pv.dur);
            const dd=ns-s0;c.start=ns;c.dur=d0-dd;if(kinds(c))c.in=i0+dd*spdOf(c);ce.style.left=X(c.start)+'px';ce.style.width=Math.max(6,c.dur*S.pxs)+'px'}
        sync();drawSel();updHead()};
    const fim=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',fim);if(moved){commit();renderAll()}else seek(S.t)};
    addEventListener('pointermove',mv);addEventListener('pointerup',fim)}
function tlDrop(e){
    e.preventDefault();e.stopPropagation();S.root.classList.remove('dz');const I=$('#vTI'),r=I.getBoundingClientRect(),lanes=laneList();
    const start=Math.max(0,(e.clientX-r.left-OFF)/S.pxs),lane=lanes[clamp(Math.floor((e.clientY-r.top-RULER_H)/LANE_H),0,lanes.length-1)],id=e.dataTransfer.getData('text/x-vmid');
    if(e.dataTransfer.getData('text/x-vfx')){const el=e.target.closest('.vClip');if(el)setBoil(clipById(el.dataset.id),2);return}
    if(id){const m=S.P.media.find(x=>x.id===id);if(m)addMedia(m,start,m.k==='audio'&&lane>=0?-1:lane)}
    else if(e.dataTransfer.files.length)importFiles([...e.dataTransfer.files],{start,lane})}

/* ---------- prévia: arrastar/escalar/girar ---------- */
function stageDown(e){
    if(e.button!==0||e.target.closest('#vSel i'))return;
    const top=hit(e.clientX,e.clientY),under=document.elementsFromPoint(e.clientX,e.clientY).some(el=>el.dataset&&el.dataset.cid===S.sel),c=under?cur():top;if(!c){if(S.sel){S.sel=null;renderAll()}return}
    if(S.sel!==c.id){S.sel=c.id;schedTl();renderInsp();drawSel()}
    pushH();const x0=e.clientX,y0=e.clientY,v0=vals(c,S.t),cx0=v0.x,cy0=v0.y;let moved=false;const bx=baseVal(c,'x'),by=baseVal(c,'y'),gv=$('#vGv'),gh=$('#vGh');
    const mv=ev=>{moved=true;let nx=cx0+(ev.clientX-x0)/S.k,ny=cy0+(ev.clientY-y0)/S.k;const tol=7/S.k;
        const sx=Math.abs(nx-RW()/2)<tol,sy=Math.abs(ny-RH()/2)<tol;if(sx)nx=RW()/2;if(sy)ny=RH()/2;
        gv.style.display=sx?'block':'none';gh.style.display=sy?'block':'none';
        const dx=nx-cx0,dy=ny-cy0,z=0;setProp(c,'x',bx+dx);setProp(c,'y',by+dy);place(c);drawSel();syncInsp()};
    const fim=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',fim);gv.style.display=gh.style.display='none';if(moved){commit();schedTl()}else if(top&&top!==c){S.sel=top.id;renderAll()}};
    addEventListener('pointermove',mv);addEventListener('pointerup',fim)}
function handleDown(e,kind){
    e.stopPropagation();e.preventDefault();const c=cur();if(!c)return;pushH();
    const sw=$('#vSW').getBoundingClientRect(),v0=vals(c,S.t),cxs=sw.left+S.ox+v0.x*S.k,cys=sw.top+S.oy+v0.y*S.k,d0=Math.hypot(e.clientX-cxs,e.clientY-cys)||1,a0=Math.atan2(e.clientY-cys,e.clientX-cxs),sc0=baseVal(c,'sc'),r0=baseVal(c,'rot');
    const mv=ev=>{if(kind==='sc')setProp(c,'sc',clamp(sc0*Math.hypot(ev.clientX-cxs,ev.clientY-cys)/d0,.05,6));
        else{let r=r0+(Math.atan2(ev.clientY-cys,ev.clientX-cxs)-a0)*180/Math.PI;r=((r+540)%360)-180;for(const s of[-180,-90,0,90,180])if(Math.abs(r-s)<4)r=s;setProp(c,'rot',r)}
        place(c);drawSel();syncInsp()};
    const fim=()=>{removeEventListener('pointermove',mv);removeEventListener('pointerup',fim);commit();schedTl()};
    addEventListener('pointermove',mv);addEventListener('pointerup',fim)}

/* ---------- formato ---------- */
function formWidget(el,init){
    let ratio=init.auto||!init.res?'auto':(Object.keys(RAT).find(k=>RAT[k][0]===init.res[0]&&RAT[k][1]===init.res[1])||'custom'),fps=init.fps||30;
    const rs=[['auto','✨ Automático'],['16:9','🖥️ 16:9'],['9:16','📱 9:16'],['1:1','⬛ 1:1'],['4:5','📷 4:5'],['4:3','📺 4:3'],['21:9','🎞️ 21:9'],['custom','✏️ Personalizado']];
    el.innerHTML=`<div class=row id=fwR style="flex-wrap:wrap">${rs.map(([k,l])=>`<button data-r=${k}>${l}</button>`).join('')}</div>
      <div class=row id=fwC style="display:none"><input type=number id=fwW value="${init.res?init.res[0]:1920}" min=64 max=7680 style="width:90px"> × <input type=number id=fwH value="${init.res?init.res[1]:1080}" min=64 max=7680 style="width:90px"> px</div>
      <p class=mu id=fwD style="font-size:12px;margin:6px 0"></p>
      <div class=row><span class=mu style="width:50px">FPS</span><select id=fwF>${[24,25,30,50,60].map(f=>`<option ${f===fps?'selected':''}>${f}</option>`).join('')}</select></div>`;
    const dsc={auto:'O formato é escolhido pelo primeiro vídeo ou imagem que você colocar na linha do tempo.',custom:'Digite a largura e a altura que quiser.'};
    const up_=()=>{$$('#fwR button',el).forEach(b=>b.classList.toggle('p',b.dataset.r===ratio));$('#fwC',el).style.display=ratio==='custom'?'flex':'none';$('#fwD',el).textContent=dsc[ratio]||`${RAT[ratio][0]}×${RAT[ratio][1]} px`};
    $$('#fwR button',el).forEach(b=>b.onclick=()=>{ratio=b.dataset.r;up_()});up_();
    return{get(){const fps=+$('#fwF',el).value||30;
        if(ratio==='auto')return{ratio:'Auto',res:null,auto:true,fps};
        if(ratio==='custom'){const w=even(clamp(+$('#fwW',el).value||1920,64,7680)),h=even(clamp(+$('#fwH',el).value||1080,64,7680));return{ratio:w+'×'+h,res:[w,h],auto:false,fps}}
        return{ratio,res:RAT[ratio].slice(),auto:false,fps}}}}
function formatoModal(){
    const m=modal(`<h3>Formato e FPS</h3><div id=fwBox></div><div class=row style="justify-content:flex-end;margin-top:14px"><button class=p id=fwOk>Aplicar</button></div>`);
    const w=formWidget($('#fwBox',m),S.P);
    $('#fwOk',m).onclick=()=>{const v=w.get();pushH();const oW=RW(),oH=RH();S.P.fps=v.fps;S.P.ratio=v.ratio;S.P.auto=v.auto;
        if(v.res)S.P.res=v.res;else{S.P.res=null;const f=S.P.clips.filter(c=>c.type==='video'||c.type==='img').sort((a,b)=>a.start-b.start)[0],fm=f&&media(f);if(fm&&fm.w)S.P.res=fitRes(fm.w,fm.h)}
        const nW=RW(),nH=RH();S.P.clips.forEach(c=>{c.x*=nW/oW;c.y*=nH/oH;if(c.kf){if(c.kf.x)c.kf.x.forEach(q=>q.v*=nW/oW);if(c.kf.y)c.kf.y.forEach(q=>q.v*=nH/oH)}});
        Object.values(S.els).forEach(e=>e.remove());S.els={};commit();m.close();relayout();renderAll();sync()}}

/* ---------- exportar ---------- */
async function acompanhar(id,ui){for(;;){const s=await fetch('api/tool/status?t='+TK+'&id='+id).then(r=>r.json()).catch(()=>({status:'rodando',msg:'aguardando…'}));ui(s);if(s.status!=='rodando')return s;await new Promise(r=>setTimeout(r,700))}}
const pickSave=(name,ext)=>fetch('api/pick',{method:'POST',body:JSON.stringify({mode:'save',title:'Salvar vídeo como',name,ext})}).then(r=>r.json()).then(r=>r.path||'').catch(()=>'');
async function exportar(){
    if(!S.P.clips.length)return toast('Nada para exportar ainda');pause();
    const info=await toolInfo();
    if(!info.ffmpeg){const m=modal(`<h3>Falta o FFmpeg</h3><p class=mu>É ele que gera o vídeo final. Baixa uma vez só e fica na pasta do programa.</p><div class=vXb><i id=ib></i></div><small class=mu id=im></small><div class=row style="margin-top:10px"><button class=p id=ig>Baixar FFmpeg</button></div>`);
        $('#ig',m).onclick=async()=>{$('#ig',m).disabled=true;const r=await post('install',{tool:'ffmpeg'});if(!r.ok)return;const s=await acompanhar(r.id,s=>{$('#ib',m).style.width=(s.pct||0)+'%';$('#im',m).textContent=(s.msg||'')+' '+(s.pct||'')+'%'});
            if(s.status==='pronto'){m.close();exportar()}else $('#im',m).textContent='Erro: '+(s.msg||'')};return}
    const W=RW(),H=RH(),sh=Math.min(W,H),cf=(D.cfg.vexp=D.cfg.vexp||{});
    const m=modal(`<h3>Exportar</h3>
      <div class=vXo><span>Nome</span><input type=text id=xn value="${E(S.P.n)}"></div>
      <div class=vXo><span>Formato</span><select id=xf><option value=mp4>MP4 (vídeo, funciona em tudo)</option><option value=webm>WebM (vídeo)</option><option value=gif>GIF animado</option><option value=mp3>MP3 (só o áudio)</option></select></div>
      <div id=xv>
      <div class=vXo><span>Resolução</span><select id=xr><option value=1>Do projeto (${W}×${H})</option>${[2160,1440,1080,720,480].filter(s=>s!==sh).map(s=>`<option value=${s/sh}>${s}p${s===2160?' (4K)':''} (${even(W*s/sh)}×${even(H*s/sh)})${s>sh?' — maior que o projeto':''}</option>`).join('')}</select></div>
      <div class=vXo><span>Quadros por seg.</span><select id=xp><option value=0>Do projeto (${S.P.fps})</option>${[15,24,25,30,50,60].map(f=>`<option>${f}</option>`).join('')}</select></div>
      <div class=vXo><span>Qualidade</span><select id=xq><option value=alta>Alta (arquivo maior)</option><option value=media selected>Média (recomendado)</option><option value=baixa>Baixa (arquivo menor)</option></select></div>
      <div class=vXo><span>Velocidade</span><select id=xs><option value=rapido>Rápida</option><option value=equilibrado>Equilibrada</option><option value=qualidade>Mais lenta, melhor compressão</option></select></div>
      <div class=vXo><span>Taxa do vídeo</span><select id=xb><option value=0>Automática</option><option>2</option><option>4</option><option>8</option><option>12</option><option>20</option><option>40</option><option>60</option></select><small class=mu style="grid-column:2">Em Mbps. Automática segue a qualidade escolhida.</small></div>
      <div class=vXo><span></span><label><input type=checkbox id=xg checked> Usar a placa de vídeo, se houver (MP4)</label></div></div>
      <div class=vXo id=xaw><span>Áudio</span><select id=xk><option>128</option><option selected>192</option><option>256</option><option>320</option></select></div>
      <div class=vXo><span>Guardar em</span><label><input type=checkbox id=xa ${cf.gal===false?'':'checked'}> Galeria do programa</label></div>
      <div class=vXo><span></span><div style="display:flex;gap:6px;min-width:0"><input type=text id=xd placeholder="Salvar uma cópia em… (opcional)" value="${E(cf.dest||'')}" style="flex:1;min-width:0"><button id=xdb>📁 Escolher…</button></div></div>
      <div class=vXb><i id=xbar></i></div><small class=mu id=xm>Duração: ${fmt(total())}</small>
      <div class=row id=xend style="justify-content:flex-end;margin-top:12px"><button class=p id=xgo>▶ Exportar</button></div>`);
    const fe=()=>{const f=$('#xf',m).value;$('#xv',m).style.display=f==='mp3'?'none':'';$('#xaw',m).style.display=f==='gif'?'none':'';
        if(f==='gif'){const r=$('#xr',m),o480=[...r.options].find(x=>/^480p/.test(x.textContent));r.value=o480?o480.value:'1';$('#xp',m).value='15';$('#xm',m).textContent='GIF fica pesado: deixei resolução baixa e 15 quadros por segundo. Você pode mudar.'}};
    $('#xf',m).onchange=fe;fe();
    $('#xdb',m).onclick=async()=>{const f=$('#xf',m).value,p=await pickSave($('#xn',m).value||'video',f);if(p)$('#xd',m).value=p};
    $('#xgo',m).onclick=async()=>{
        const go=$('#xgo',m),msg=$('#xm',m),bar=$('#xbar',m),fm=$('#xf',m).value,gal=$('#xa',m).checked,dest=$('#xd',m).value.trim();
        if(!gal&&!dest)return toast('Escolha onde guardar: na Galeria e/ou numa pasta do computador');
        go.disabled=true;cf.gal=gal;cf.dest=dest;save();
        S.hold=true;liberar();   // solta os vídeos da prévia: a exportação fica com a memória toda
        try{
            const f=+$('#xr',m).value||1,fps=+$('#xp',m).value||S.P.fps,EW=even(W*f),EH=even(H*f),clips=[];let k=0;
            const tx=S.P.clips.filter(c=>c.type==='text').length;
            for(const c of S.P.clips.slice().sort((a,b)=>a.lane-b.lane||a.start-b.start)){
                const base={type:c.type==='text'?'img':c.type,lane:c.lane,start:c.start,dur:c.dur};
                if(c.type==='audio'){if(fm==='gif')continue;clips.push({...base,...(()=>{const md=media(c);return md.local?{path:md.local}:{midia:md.n}})(),in:c.in,vol:c.mute?0:fadeX(c,animExpr(c,'vol',W,H,0)),o:media(c).o,spd:spdOf(c),apt:c.apt?1:0,atk:c.atk||0});continue}
                if(fm==='mp3'&&c.type!=='video')continue;
                const vis={ex:scaleBy(animExpr(c,'x',W,H,c.start),f),ey:scaleBy(animExpr(c,'y',W,H,c.start),f),esc:animExpr(c,'sc',W,H,c.start),erot:animExpr(c,'rot',W,H,c.start),eop:animExpr(c,'op',W,H,c.start)};
                const mx=k=>Math.max(c[k]??1,...((c.kf&&c.kf[k])||[]).map(q=>q.v));
                if(c.sx!=null||c.sy!=null||(c.kf&&(c.kf.sx||c.kf.sy))){for(const k of['sx','sy'])vis['e'+k]=animExpr({...c,[k]:c[k]??1},k,W,H,c.start);vis.msx=mx('sx')*1.3;vis.msy=mx('sy')*1.3}
                if(boil(c))vis.boil=boil(c);
                if(c.fx)vis.fx={...c.fx,blur:(c.fx.blur||0)*f};if(c.mask)vis.maskx=maskExpr(c);
                const ex=(k,mul=1)=>`(${kfExpr(c.kf[k],getP(c,k),0)})*${mul}`;
                if(c.kf&&['br','ct','sat','blur'].some(k=>c.kf[k])){const o=vis.fxe={};for(const k of['br','ct','sat'])o[k]=ex(k);if(c.kf.blur){o.bmax=Math.max(.1,...c.kf.blur.map(q=>q.v))*f;o.blur=ex('blur',f).replace(/\bt\b/g,'T')}}
                if(c.kf&&c.kf.boil)vis.boile=ex('boil').replace(/\bt\b/g,'T');
                if(c.type==='text'){msg.textContent=`Preparando textos (${++k}/${tx})…`;
                    const b=textBox(c),cv=document.createElement('canvas'),q=Math.min(Math.max(1,maxSc(c)),8192/(f*Math.max(b.w,b.h)));cv.width=Math.max(2,Math.ceil(b.w*f*q));cv.height=Math.max(2,Math.ceil(b.h*f*q));const x=cv.getContext('2d');x.translate(cv.width/2,cv.height/2);x.scale(f*q,f*q);paintText(x,c);
                    const blob=await new Promise(r=>cv.toBlob(r,'image/png')),n=await up(new File([blob],'txt_'+c.id+'.png',{type:'image/png'}));
                    vis.esc=scaleBy(vis.esc,1/q);clips.push({...base,...vis,midia:n,tmpfile:1,w0:cv.width,h0:cv.height,mute:true});continue}
                const md=media(c),src=md.local?{path:md.local}:{midia:md.n},[fw,fh]=fit(md.w||W,md.h||H,W,H);
                clips.push({...base,...vis,...src,in:c.in,vol:c.mute?0:fadeX(c,animExpr(c,'vol',W,H,0)),mute:c.mute,gif:!!md.gif,w0:fw*f,h0:fh*f,o:md.o,spd:spdOf(c),apt:c.apt?1:0,atk:c.atk||0})}
            msg.textContent='Enviando para o exportador…';
            const r=await post('render',{w:EW,h:EH,fps,fmt:fm,qual:$('#xq',m).value,speed:$('#xs',m).value,vbr:+$('#xb',m).value||0,abr:+$('#xk',m).value,gpu:$('#xg',m).checked,dest,nome:($('#xn',m).value||'video').replace(/[\\/:*?"<>|]/g,'_'),gal,clips});
            if(!r.ok)throw new Error('não iniciou');
            const s=await acompanhar(r.id,s=>{bar.style.width=(s.pct||0)+'%';msg.textContent=(s.msg||'')+(s.pct?' '+s.pct+'%':'')});
            if(s.status!=='pronto')throw new Error(s.msg||'erro no ffmpeg');
            if(gal&&s.out){D.items.unshift({id:uid(),t:'foto',title:$('#xn',m).value||S.P.n,text:'',tags:[],files:[{n:s.out,o:($('#xn',m).value||S.P.n)+'.'+fm,k:fm==='mp3'?'audio':'video'}],links:[],ts:Date.now()});save()}
            bar.style.width='100%';
            msg.innerHTML=`<b>Pronto!</b> ${(s.size/1048576).toFixed(1)} MB<br>`+(s.dest?`Salvo em: <span style="user-select:all">${E(s.dest)}</span><br>`:'')+(gal&&s.out?'Também está na Galeria.':'');
            $('#xend',m).innerHTML=`${s.dest?'<button id=xrv>📂 Mostrar na pasta</button>':''}<button class=p id=xcl>Fechar</button>`;
            if(s.dest)$('#xrv',m).onclick=()=>fetch('api/reveal?t='+TK,{method:'POST',body:JSON.stringify({path:s.dest})});
            $('#xcl',m).onclick=()=>m.close()
        }catch(err){msg.textContent='Erro: '+(err.message||err);go.disabled=false}
        finally{S.hold=false;sync()}}}

/* ---------- montagem ---------- */
function renderAll(){renderTl();renderInsp();drawSel();updHead();const sn=$('#vSnap');if(sn)sn.classList.toggle('on',S.snap)}
function refresh(c){commit();renderAll();const e=S.els[c.id];if(e)look(c,e);sync()}
function setBoil(c,n){if(!c||c.type==='audio')return;pushH();setProp(c,'boil',n);delete c.trem;S.sel=c.id;refresh(c)}
function resetar(c){pushH();for(const k of['x','y','sc','sx','sy','rot'])if(c.kf)delete c.kf[k];Object.assign(c,{x:RW()/2,y:RH()/2,sc:1,rot:0});delete c.sx;delete c.sy;refresh(c)}
function extrair(c){pushH();const a=newClip('audio',{mid:c.mid,in:c.in,dur:c.dur,start:c.start,vol:c.vol,spd:spdOf(c),apt:!!c.apt,atk:c.atk>0?c.atk:undefined});let l=-1;while(S.P.clips.some(x=>x.lane===l&&c.start<x.start+x.dur&&c.start+c.dur>x.start))l--;a.lane=l;c.mute=true;S.P.clips.push(a);S.sel=a.id;commit();renderAll();sync()}
function clipMenu(e){const el=e.target.closest('.vClip');if(!el||e.target.classList.contains('kd'))return;e.preventDefault();e.stopPropagation();
    const c=clipById(el.dataset.id);S.sel=c.id;renderAll();
    ctxMenu(e.clientX,e.clientY,[{label:'✂ Dividir na linha',fn:split},{label:'📄 Duplicar',fn:dup},
        ...(kinds(c)?[{label:'⏱ Velocidade…',fn:()=>askSpeed(c)}]:[]),
        ...(c.type==='video'&&!c.mute?[{label:'🎵 Extrair áudio',fn:()=>extrair(c)}]:[]),
        ...(c.type!=='audio'?[{label:'✨ Editar efeitos',fn:()=>{S.rtab='fx';renderInsp()}}]:[]),
        ...(c.type!=='audio'?[{label:'↺ Resetar posição e forma',fn:()=>resetar(c)}]:[]),{label:'🗑️ Excluir',fn:del}])}
function onKey(e){
    if(!S)return;const t=e.target,typing=/INPUT|TEXTAREA|SELECT/.test(t.tagName)&&t.type!=='range'&&t.type!=='checkbox'&&t.type!=='color';
    if((e.ctrlKey||e.metaKey)&&!typing&&(e.key==='z'||e.key==='Z'||e.key==='y')){if($('.md'))return;e.preventDefault();e.stopImmediatePropagation();(e.key==='y'||e.shiftKey)?redo():undo();return}
    if(typing||$('.md'))return;
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();e.stopImmediatePropagation();const f=1/(S.P.fps||30),p=S.P.clips.flatMap(c=>[c.start,c.start+c.dur-f]).sort((a,b)=>a-b),t=e.key==='ArrowUp'?p.filter(v=>v<S.t-.005).pop():p.find(v=>v>S.t+.005);if(t!=null){pause();seek(t)}return}
    if(e.key===' '){e.preventDefault();play()}
    else if(e.key==='s'||e.key==='S'){if(!e.ctrlKey){e.preventDefault();split()}}
    else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();del()}
    else if((e.ctrlKey||e.metaKey)&&e.key==='d'){e.preventDefault();dup()}
    else if(e.key==='ArrowLeft'){e.preventDefault();seek(S.t-(e.shiftKey?1:1/S.P.fps))}
    else if(e.key==='ArrowRight'){e.preventDefault();seek(S.t+(e.shiftKey?1:1/S.P.fps))}
    else if(e.key==='Home'){seek(0)}else if(e.key==='End'){seek(total())}
    else if(e.key==='Escape'){if(S.sel){S.sel=null;renderAll()}}
    else if(e.key==='+'||e.key==='='){setZoom(S.pxs*1.25)}else if(e.key==='-'){setZoom(S.pxs/1.25)}}
function mount(root,P,hk){
    unmount();
    P.media=P.media||[];P.clips=P.clips||[];P.fps=P.fps||30;
    S={root,P,hk,t:0,pxs:80,sel:null,playing:false,snap:true,tab:'midia',els:{},hist:[],redo:[],k:1,ox:0,oy:0,thumbs:{},raf:0,tb:0,t0:0,secs:{},defs:[],hold:false,lastTc:''};
    document.body.classList.add('vedit');
    root.innerHTML=`<div class=vE id=vE>
     <div class="vTop g"><b class=logo id=appLogo title="Segure para trocar de espaço">${hk.logoHtml}</b><button id=vBack>← Projetos</button><span class=vPn id=vPn title="Renomear">${E(P.n)}</span><span class=sp></span>
       <button id=vUn title="Desfazer (Ctrl+Z)">↶</button><button id=vRe title="Refazer (Ctrl+Y)">↷</button><button id=vFm>📐 Formato</button><button id=vLy title="Trocar de lado: Mídia ⇄ Propriedades (clique direito restaura o layout)">⇄ Painéis</button><button id=vAj title="Ajustes do programa">⚙️</button><button class=p id=vEx>⬇ Exportar</button></div>
     <div class="vL g" id=vL></div>
     <div class=vC><div class=vSW id=vSW><div id=vStage><div class=vGd id=vGv style="left:50%;top:0;bottom:0;width:2px"></div><div class=vGd id=vGh style="top:50%;left:0;right:0;height:2px"></div></div><div id=vSel><i class=sc></i><i class=ro></i></div></div>
       <div class=vTr><button id=vFirst title="Início">⏮</button><button class=pl id=vPlay title="Tocar / pausar (Espaço)">▶</button><button id=vLast title="Fim">⏭</button><span class=vTc id=vTc>00:00.0</span></div></div>
     <div class="vR g" id=vR></div>
     <div class="vT g"><div class=vTb id=vTb><button id=vSpl title="Dividir no ponto da linha (S)">✂ Dividir</button><button id=vDup title="Duplicar (Ctrl+D)">📄 Duplicar</button><button id=vDel title="Excluir (Delete)">🗑 Excluir</button><button id=vSnap title="Ímã: gruda nas bordas e na linha">🧲 Ímã</button><span class=sp></span><span class=mu style="font-size:12px">🔍</span><input type=range id=vZm min=${Math.log(8)} max=${Math.log(500)} step=.01 value=${Math.log(80)} style="width:140px"><button id=vFit title="Ajustar tudo na tela">⤢</button></div>
       <div id=vTW><div id=vTI></div></div></div><i class=vSp id=vSpL title="Arraste para mudar a largura (duplo clique restaura)"></i><i class=vSp id=vSpR title="Arraste para mudar a largura (duplo clique restaura)"></i><i class=vSp id=vSpT title="Arraste para mudar a altura (duplo clique restaura)"></i></div>`;
    $('#vBack').onclick=()=>{snapThumb();commit();hk.back()};$('#vPn').onclick=async()=>{const n=await ask('Nome do projeto',P.n);if(n){P.n=n;$('#vPn').textContent=n;commit()}};
    $('#vUn').onclick=undo;$('#vRe').onclick=redo;$('#vFm').onclick=formatoModal;$('#vEx').onclick=exportar;$('#vAj').onclick=()=>{snapThumb();commit();hk.ajustes&&hk.ajustes()};
    $('#vPlay').onclick=play;$('#vFirst').onclick=()=>seek(0);$('#vLast').onclick=()=>seek(total());
    $('#vSpl').onclick=split;$('#vDup').onclick=dup;$('#vDel').onclick=del;$('#vSnap').onclick=()=>{S.snap=!S.snap;renderAll()};
    $('#vZm').oninput=e=>{const w=$('#vTW'),c=(w.scrollLeft+w.clientWidth/2-OFF)/S.pxs;setZoom(Math.exp(+e.target.value));w.scrollLeft=OFF+c*S.pxs-w.clientWidth/2};
    $('#vFit').onclick=()=>{const t=Math.max(total(),1);setZoom(($('#vTW').clientWidth-OFF-40)/t);$('#vTW').scrollLeft=0};
    $('#vTI').addEventListener('pointerdown',tlDown);$('#vTI').addEventListener('contextmenu',clipMenu);
    const bar=$('#vSnap').parentNode,bt=(txt,fn)=>{const b=document.createElement('button');b.textContent=txt;b.onclick=fn;bar.insertBefore(b,$('#vSnap').nextSibling)};
    
    bt('⛶ Tela cheia',()=>{const p=$('#vSW');p.requestFullscreen().then(()=>setTimeout(relayout,100))});
    $('#vTW').addEventListener('wheel',e=>{if(e.ctrlKey){e.preventDefault();setZoom(S.pxs*(e.deltaY<0?1.15:1/1.15))}},{passive:false});
    $('#vSW').addEventListener('pointerdown',stageDown);
    $('#vSel .sc').onpointerdown=e=>handleDown(e,'sc');$('#vSel .ro').onpointerdown=e=>handleDown(e,'ro');
    const dz=$('#vE');
    dz.addEventListener('dragover',e=>{e.preventDefault();if(e.dataTransfer.types.includes('Files'))dz.classList.add('dz')});
    dz.addEventListener('dragleave',e=>{if(!e.relatedTarget||!dz.contains(e.relatedTarget))dz.classList.remove('dz')});
    dz.addEventListener('drop',e=>{e.preventDefault();dz.classList.remove('dz');if(e.target.closest('#vTI'))return;const id=e.dataTransfer.getData('text/x-vmid');if(id)return;if(e.dataTransfer.files.length)importFiles([...e.dataTransfer.files])});
    $('#vTI').addEventListener('drop',tlDrop);$('#vTI').addEventListener('contextmenu',e=>{if(e.target.classList.contains('kd'))e.preventDefault()});
    S.fileDnd=e=>{if(!e.dataTransfer||!e.dataTransfer.types.includes('Files'))return;e.preventDefault();e.stopImmediatePropagation();
        if(e.type!=='drop')return;if(e.target.closest&&e.target.closest('#vTI'))tlDrop(e);else importFiles([...e.dataTransfer.files])};
    ['dragenter','dragover','drop'].forEach(n=>addEventListener(n,S.fileDnd,true));
    S.keyFn=onKey;addEventListener('keydown',onKey,true);
    S.visFn=()=>{if(!S)return;if(document.hidden){if(S.playing)pause()}else sync()};document.addEventListener('visibilitychange',S.visFn);
    S.ro=new ResizeObserver(()=>relayout());S.ro.observe($('#vSW'));
    if(hk.gesto)hk.gesto($('#appLogo'));
    applyLay();layDrag('vSpL','l');layDrag('vSpR','r');layDrag('vSpT','t');
    $('#vLy').onclick=()=>{const L=LAY();L.sw=!L.sw;applyLay();save()};$('#vLy').oncontextmenu=e=>{e.preventDefault();D.cfg.vlay={};applyLay();save();toast('Layout restaurado')};
    P.media.filter(m=>m.pending).forEach(m=>PEND.set(m.id,fillMedia(m)));
    setTimeout(()=>{if(S)purge([],true)},4000);   // limpeza: apaga do disco o que não é mais usado por ninguém
    thumbCss();renderLeft();relayout();renderAll();P.media.forEach(genThumb);
    if(P.pt)seek(Math.min(P.pt,total()))
}
/* ---------- layout editável: arraste as divisórias; ⇄ troca os painéis de lado; salvo em D.cfg.vlay ---------- */
const LAY=()=>D.cfg.vlay||(D.cfg.vlay={});
function applyLay(){const L=LAY(),el=$('#vE');if(!el)return;const lw=L.lw||318,rw=L.rw||300,sw=!!L.sw;
    el.style.setProperty('--cl',(sw?rw:lw)+'px');el.style.setProperty('--cr',(sw?lw:rw)+'px');el.style.setProperty('--ct',(L.th||292)+'px');el.classList.toggle('sw',sw)}
function layDrag(id,kind){const el=$('#'+id);if(!el)return;
    el.onpointerdown=e=>{e.preventDefault();el.setPointerCapture(e.pointerId);el.classList.add('on');const L=LAY(),x0=e.clientX,y0=e.clientY,sw=!!L.sw,lw0=L.lw||318,rw0=L.rw||300,th0=L.th||292;
        el.onpointermove=ev=>{const dx=ev.clientX-x0,dy=ev.clientY-y0;
            if(kind==='l'){if(sw)L.rw=clamp(rw0+dx,200,640);else L.lw=clamp(lw0+dx,200,640)}
            else if(kind==='r'){if(sw)L.lw=clamp(lw0-dx,200,640);else L.rw=clamp(rw0-dx,200,640)}
            else L.th=clamp(th0-dy,140,Math.max(200,innerHeight-260));applyLay()};
        el.onpointerup=()=>{el.classList.remove('on');el.onpointermove=el.onpointerup=null;save()}};
    el.ondblclick=()=>{const L=LAY();if(kind==='t')delete L.th;else{delete L.lw;delete L.rw}applyLay();save()}}
function unmount(){
    if(S&&S.fileDnd)['dragenter','dragover','drop'].forEach(n=>removeEventListener(n,S.fileDnd,true));
    if(!S)return;UQ.forEach(u=>{try{if(u.st==='wait'||u.st==='run')u.cancel()}catch(e){}});const up=document.getElementById('vUp');if(up)up.remove();
    try{pause();clearTimeout(S.tt);snapThumb()}catch(e){}
    removeEventListener('keydown',S.keyFn,true);document.removeEventListener('visibilitychange',S.visFn);if(S.ro)S.ro.disconnect();
    Object.values(S.els).forEach(e=>{try{e.removeAttribute('src');e.remove()}catch(x){}});
    document.body.classList.remove('vedit');S=null}
window.EditorVideo={mount,unmount,formWidget,fitRes,RAT};
})();