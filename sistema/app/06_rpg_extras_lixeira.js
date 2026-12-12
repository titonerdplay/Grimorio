/* ---------- RPG ---------- */
function vRPG(m){
    const hist=D.cfg.rpgHist||[];
    m.innerHTML=`<h2>🎲 RPG</h2>
     <div class=bar>
      ${[4,6,8,10,12,20,100].map(n=>`<button class=die-btn data-die=${n} title="Rolar D${n}">D${n}</button>`).join('')}
      <button id=rollAll class=p>Rolar todos</button>
     </div>
     <div id=diceStage style="display:flex;gap:20px;flex-wrap:wrap;justify-content:center;margin:20px 0;min-height:200px"></div>
     <div class=g style="padding:16px;margin-bottom:12px"><h3 style="margin-top:0">Rolagem customizada</h3>
      <div class=row><input id=cq type=number value=1 min=1 max=30 style="width:70px" autocomplete=off><span>d</span><input id=cdie type=number value=20 min=2 max=1000 style="width:80px" autocomplete=off><input id=cmod type=number value=0 style="width:70px" autocomplete=off><button class=p id=cgo>Rolar</button></div>
      <div id=cres class=res></div>
     </div>
     <div class=g style="padding:16px;margin-bottom:12px"><h3 style="margin-top:0">📕 Fichas (PDF)</h3>
      <div id=pdfList style="display:grid;grid-template-columns:repeat(auto-fill,minmax(200px,1fr));gap:12px"></div>
      <div class=row style="margin-top:10px"><button id=pdfUp class=p>+ Adicionar PDF</button></div>
      <input type=file id=pdfFile accept="application/pdf" style="display:none">
     </div>
     <div class=g style="padding:16px"><h3 style="margin-top:0">Histórico <button id=rhClear style="font-size:11px;padding:2px 8px">limpar</button></h3><div id=rlog class=mu>—</div></div>`;
    const stage=$('#diceStage',m),log=$('#rlog',m);
    const renderLog=()=>{log.innerHTML=hist.slice(0,20).map(h=>`<div>${E(h)}</div>`).join('')||'—'};
    const addHist=s=>{hist.unshift(s);if(hist.length>50)hist.length=50;D.cfg.rpgHist=hist;renderLog();save()};
    $('#rhClear',m).onclick=()=>{hist.length=0;D.cfg.rpgHist=[];renderLog();save()};
    const roll=n=>1+Math.floor(Math.random()*n);
    function animateDie(sides){
        const wrap=document.createElement('div');wrap.style.cssText='width:140px;height:140px;position:relative;display:grid;place-items:center';
        const cv=document.createElement('canvas');cv.width=140;cv.height=140;cv.style.cssText='width:140px;height:140px;filter:drop-shadow(0 8px 16px rgba(0,0,0,.5))';
        wrap.appendChild(cv);stage.appendChild(wrap);
        const ctx=cv.getContext('2d');const result=roll(sides);const t0=performance.now();const dur=1300;
        function frame(now){
            const t=Math.min(1,(now-t0)/dur);const ease=1-Math.pow(1-t,3);
            ctx.clearRect(0,0,140,140);ctx.save();ctx.translate(70,70);
            const rot=ease*Math.PI*2*6;
            if(sides===6){
                ctx.rotate(rot*0.5);const s=42;
                ctx.beginPath();ctx.moveTo(0,-s);ctx.lineTo(s*0.87,-s*0.5);ctx.lineTo(0,0);ctx.lineTo(-s*0.87,-s*0.5);ctx.closePath();ctx.fillStyle='#6bb0f0';ctx.fill();
                ctx.beginPath();ctx.moveTo(-s*0.87,-s*0.5);ctx.lineTo(0,0);ctx.lineTo(0,s);ctx.lineTo(-s*0.87,s*0.5);ctx.closePath();ctx.fillStyle='#3d7ab8';ctx.fill();
                ctx.beginPath();ctx.moveTo(s*0.87,-s*0.5);ctx.lineTo(0,0);ctx.lineTo(0,s);ctx.lineTo(s*0.87,s*0.5);ctx.closePath();ctx.fillStyle='#2c5fa8';ctx.fill();
            }else{
                ctx.rotate(rot);const N=sides>=100?24:Math.min(sides,12);const r=52;
                ctx.beginPath();for(let i=0;i<N;i++){const a=(i/N)*Math.PI*2-Math.PI/2;const xx=Math.cos(a)*r,yy=Math.sin(a)*r;if(i===0)ctx.moveTo(xx,yy);else ctx.lineTo(xx,yy)}
                ctx.closePath();const gr=ctx.createRadialGradient(0,-20,10,0,0,80);gr.addColorStop(0,`hsl(${200+sides*3},70%,65%)`);gr.addColorStop(1,`hsl(${200+sides*3},70%,40%)`);
                ctx.fillStyle=gr;ctx.fill();ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=2;ctx.stroke();
            }
            ctx.restore();ctx.save();ctx.translate(70,70);
            ctx.font=`bold ${t<1?28:48}px Segoe UI`;ctx.fillStyle='#fff';ctx.textAlign='center';ctx.textBaseline='middle';ctx.shadowColor='rgba(0,0,0,.6)';ctx.shadowBlur=6;
            ctx.fillText(t<1?roll(sides):result,0,0);ctx.restore();
            if(t<1)requestAnimationFrame(frame);else addHist(`D${sides} = ${result}`);
        }
        requestAnimationFrame(frame);
    }
    $$('[data-die]',m).forEach(b=>b.onclick=()=>{stage.innerHTML='';animateDie(+b.dataset.die)});
    $('#rollAll',m).onclick=()=>{stage.innerHTML='';[4,6,8,10,12,20,100].forEach((s,i)=>setTimeout(()=>animateDie(s),i*130))};
    $('#cgo',m).onclick=()=>{const q=Math.max(1,Math.min(30,+$('#cq',m).value||1));const d=Math.max(2,+$('#cdie',m).value||20);const mod=+$('#cmod',m).value||0;
        const rolls=Array.from({length:q},()=>roll(d));const sum=rolls.reduce((a,b)=>a+b,0);const tot=sum+mod;
        $('#cres',m).textContent=`[${rolls.join(', ')}] ${mod>=0?'+':''}${mod} = ${tot}`;
        addHist(`${q}d${d}${mod>=0?'+':''}${mod} = ${tot} (${rolls.join(',')})`)};
    const pdfs=()=>D.items.filter(i=>i.t==='foto'&&(i.files||[]).some(f=>f.k==='pdf'));
    const drawPdfs=()=>{
        const list=$('#pdfList',m);
        list.innerHTML=pdfs().map(i=>{
            const f=(i.files||[]).find(f=>f.k==='pdf');
            return `<div class=card g data-id="${i.id}" style="cursor:pointer">
             <div style="position:relative;background:#1a1a1a;height:220px;border-radius:8px;overflow:hidden">
              <iframe src="${srcOf(f)}#page=1&zoom=50&toolbar=0&navpanes=0&scrollbar=0" class="pdf-thumb" title="${E(i.title||f.o)}"></iframe>
              <div style="position:absolute;bottom:6px;right:6px;font-size:24px;pointer-events:none">📕</div>
             </div>
             <div class=cb><h4>${E(i.title||f.o)}</h4></div>
            </div>`;
        }).join('')||'<p class=mu>Nenhuma ficha.</p>';
        $$('.card',list).forEach(card=>card.onclick=()=>{
            const i=byId(card.dataset.id);const f=(i.files||[]).find(f=>f.k==='pdf');
            const mm=modal(`<h3 style="margin:0 0 8px">📕 ${E(i.title||f.o)}</h3><div class=pdfbox style="height:calc(94vh - 120px)"><iframe src="${srcOf(f)}"></iframe></div><div class=row style="margin-top:10px;justify-content:flex-end"><button id=px>Fechar</button><button id=po>Abrir externo</button></div>`,{fullscreen:true});
            $('#px',mm).onclick=()=>mm.close();
            $('#po',mm).onclick=()=>openP({midia:f.n,path:f.local});
        });
    };
    drawPdfs();
    $('#pdfUp',m).onclick=()=>$('#pdfFile',m).click();
    $('#pdfFile',m).onchange=async e=>{
        const f=e.target.files[0];if(!f)return;
        try{
            const n=await up(f);
            D.items.unshift({id:uid(),t:'foto',title:f.name.replace(/\.pdf$/i,''),text:'',tags:[],files:[{n,o:f.name,k:'pdf'}],links:[],ts:Date.now()});
            save();go('RPG');
        }catch(err){alert('Erro: '+err.message)}
    };
    renderLog();
}

/* ---------- EXTRAS ---------- */
let tmEnd=0;
setInterval(()=>{if(!tmEnd)return;const s=Math.max(0,Math.round((tmEnd-Date.now())/1000)),e=$('#tm');if(e)e.textContent=String(s/60|0).padStart(2,'0')+":"+String(s%60).padStart(2,'0');if(!s){tmEnd=0;beep();modal('<h2>⏱ Tempo esgotado!</h2>')}},400);
const dk=d=>new Date(d-d.getTimezoneOffset()*6e4).toISOString().slice(0,10);
let rot=0,spin=false;
function vExtra(m){
    m.innerHTML=`<h2>Extras</h2>
     <div class=exgrid>
     <details class=excard open><summary><span class=exico>🎡</span>Roleta e sorteios</summary><div class=exbody id=rol></div></details>
     <details class=excard><summary><span class=exico>⏳</span>Contagens regressivas</summary><div class=exbody><div id=cdl></div><div class=row><input id=cn placeholder="Evento" style="width:130px" autocomplete=off><input type=date id=cdd><button class=p id=cda>+</button></div></div></details>
     <details class=excard><summary><span class=exico>🔥</span>Hábitos</summary><div class=exbody><div id=hbl></div><div class=row><input id=hn placeholder="Novo hábito" autocomplete=off><button class=p id=hba>+</button></div></div></details>
     <details class=excard><summary><span class=exico>⏱</span>Timer & Cronômetro</summary><div class=exbody>
       <h4 style="margin:0 0 6px">Timer</h4><div class=res id=tm>00:00</div><div class=row><input type=number id=tmin value=5 style="width:70px" autocomplete=off> min <button class=p id=tgo>Iniciar</button><button id=tstop>Parar</button></div>
       <h4>Cronômetro</h4><div class=res id=sw>00:00.0</div><div class=row><button id=swgo>Iniciar</button><button id=swstop>Parar</button><button id=swreset>Zerar</button></div>
     </div></details>
     <details class=excard><summary><span class=exico>🕐</span>Relógio mundial</summary><div class=exbody id=worldclock></div></details>
     <details class=excard><summary><span class=exico>📏</span>Conversor de unidades</summary><div class=exbody>
       <div class=row><select id=cvt><option value=len>Comprimento</option><option value=w>Peso</option><option value=temp>Temperatura</option></select>
       <input id=cv1 value=1 style="width:90px" autocomplete=off><select id=cvfrom></select><span>→</span><select id=cvto></select><b id=cvout></b></div>
     </div></details>
     </div>`;
    const O=D.rol.opts;
    $('#rol').innerHTML=`<div class=two><div style="padding:8px"><canvas id=wh width=520 height=520 style="width:min(420px,42vw)"></canvas></div>
     <div class=grow><div class=res id=rs>&nbsp;</div><div class=row><button class=p id=gi>🎡 Girar</button><button id=rm>Remover: <b id=rv>não</b></button><button id=co>🪙 Moeda</button><button id=da>🎲 Dado</button><button id=nu>🔢 Número</button><button id=em>🔀 Embaralhar</button></div>
     <div id=op></div><button id=ad>+ Opção</button></div></div>`;
    const cv=$('#wh'),x=cv.getContext('2d');
    const colr=i=>`hsl(${(i*57)%360},62%,${document.body.dataset.t.match(/claro|rosa/)?62:52}%)`;
    const tot=()=>O.reduce((a,o)=>a+Math.max(0,o.w),0)||1;
    function draw(){x.clearRect(0,0,520,520);x.save();x.translate(260,260);let a=rot;
        O.forEach((o,i)=>{const s=2*Math.PI*Math.max(0,o.w)/tot();x.beginPath();x.moveTo(0,0);x.arc(0,0,245,a,a+s);x.fillStyle=colr(i);x.fill();x.strokeStyle="rgba(255,255,255,.5)";x.lineWidth=2;x.stroke();
            x.save();x.rotate(a+s/2);x.fillStyle="#fff";x.font="600 17px Segoe UI";x.textAlign="right";x.shadowColor="rgba(0,0,0,.4)";x.shadowBlur=4;x.fillText(o.n.slice(0,16),230,6);x.restore();a+=s});
        x.beginPath();x.arc(0,0,26,0,7);x.fillStyle="#fff";x.fill();x.restore();
        x.beginPath();x.moveTo(246,2);x.lineTo(274,2);x.lineTo(260,34);x.closePath();x.fillStyle="#fff";x.fill()}
    const list=()=>{$('#op').innerHTML=O.map((o,i)=>`<div class=row data-id=${i}><input value="${E(o.n)}" data-n=${i} style="width:150px" autocomplete=off><input type=number min=0 step=0.5 value=${o.w} data-w=${i} style="width:70px" autocomplete=off><button data-r=${i}>✕</button></div>`).join('');
        $$('[data-n]').forEach(e=>e.oninput=()=>{O[e.dataset.n].n=e.value;save();draw()});
        $$('[data-w]').forEach(e=>e.oninput=()=>{O[e.dataset.w].w=+e.value;save();draw()});
        $$('[data-r]').forEach(b=>b.onclick=()=>{O.splice(+b.dataset.r,1);save();list();draw()})};
    const R2=t=>{const r=$('#rs');r.textContent=t;r.style.animation='none';r.offsetHeight;r.style.animation=''};
    let rmv=false;
    $('#gi').onclick=()=>{if(spin||O.length<2)return;let r=Math.random()*tot(),k=0,acc=0;
        for(;k<O.length;k++){acc+=O[k].w;if(r<acc)break}k=Math.min(k,O.length-1);
        const before=O.slice(0,k).reduce((a,o)=>a+o.w,0),mid=2*Math.PI*(before+O[k].w*(.5+(Math.random()-.5)*.7))/tot(),from=rot,to=-Math.PI/2-mid+2*Math.PI*(5+Math.floor(Math.random()*3)),t0=performance.now();spin=true;R2("…");
        (function f(t){const p=Math.min(1,(t-t0)/4800);rot=from+(to-from)*(1-Math.pow(1-p,4));draw();if(p<1)requestAnimationFrame(f);else{spin=false;rot%=2*Math.PI;R2("🎉 "+O[k].n);if(rmv){O.splice(k,1);save();list();draw()}}})(t0)};
    $('#rm').onclick=()=>{rmv=!rmv;$('#rv').textContent=rmv?"sim":"não"};
    $('#ad').onclick=()=>{O.push({n:"Opção "+(O.length+1),w:1});save();list();draw()};
    $('#co').onclick=()=>R2(Math.random()<.5?"🪙 Cara":"🪙 Coroa");
    $('#da').onclick=async()=>{const n=+(await ask("Lados?","6"))||6;R2("🎲 "+(1+Math.floor(Math.random()*n)))};
    $('#nu').onclick=async()=>{const a=+(await ask("Mínimo","1")),b=+(await ask("Máximo","100"));R2("🔢 "+(a+Math.floor(Math.random()*(b-a+1))))};
    $('#em').onclick=()=>{const l=O.map(o=>o.n).sort(()=>Math.random()-.5);R2(l.map((n,i)=>`${i+1}º ${n}`).join("  ")); $('#rs').style.fontSize="18px"};
    list();draw();
    const cdl=()=>{const e=$('#cdl'),t0=new Date().setHours(0,0,0,0);e.innerHTML=D.cd.map(c=>{const n=Math.round((new Date(c.d+"T00:00")-t0)/864e5);
        return`<div class=li data-id=${c.id}><span>${E(c.n)}</span><span class=${n>=0?'pos':'mu'}>${n==0?'hoje! 🎉':n>0?'faltam '+n+' dia(s)':'há '+(-n)+' dia(s)'} <b data-x=${c.id}>✕</b></span></div>`}).join('')||'<p class=mu>Nenhum evento.</p>';
        $$('[data-x]',e).forEach(b=>b.onclick=()=>{D.cd=D.cd.filter(c=>c.id!=b.dataset.x);save();cdl()});sortable(e,D.cd,c=>c.id,cdl)};cdl();
    $('#cda').onclick=()=>{if($('#cn').value.trim()&&$('#cdd').value){D.cd.push({id:uid(),n:$('#cn').value.trim(),d:$('#cdd').value});$('#cn').value='';save();cdl()}};
    const hbl=()=>{const e=$('#hbl'),days=[...Array(7)].map((_,i)=>{const d=new Date();d.setDate(d.getDate()-6+i);return d});
        e.innerHTML=`<div class=li style="cursor:default"><span></span><span>${days.map(d=>`<span style="display:inline-block;width:26px;text-align:center" class=mu>${'dsttqqs'[d.getDay()]}</span>`).join('')}</span></div>`+D.hb.map(h=>{let s=0;const d=new Date();if(!h.days[dk(d)])d.setDate(d.getDate()-1);while(h.days[dk(d)]){s++;d.setDate(d.getDate()-1)}
            return`<div class=li data-id=${h.id}><span>${E(h.n)} <small class=mu>${s?'🔥'+s:''}</small> <b data-x=${h.id}>✕</b></span><span>${days.map(d=>`<input type=checkbox style="width:26px" data-h=${h.id} data-d=${dk(d)} ${h.days[dk(d)]?'checked':''}>`).join('')}</span></div>`}).join('');
        $$('[data-h]',e).forEach(c=>c.onchange=()=>{const h=D.hb.find(h=>h.id==c.dataset.h);c.checked?h.days[c.dataset.d]=1:delete h.days[c.dataset.d];save();hbl()});
        $$('[data-x]',e).forEach(b=>b.onclick=()=>{D.hb=D.hb.filter(h=>h.id!=b.dataset.x);save();hbl()});sortable(e,D.hb,h=>h.id,hbl)};hbl();
    const ah=()=>{if($('#hn').value.trim()){D.hb.push({id:uid(),n:$('#hn').value.trim(),days:{}});$('#hn').value='';save();hbl()}};
    $('#hba').onclick=ah;$('#hn').onkeydown=e=>{if(e.key=='Enter')ah()};
    $('#tgo').onclick=()=>{tmEnd=Date.now()+(+$('#tmin').value||1)*6e4};
    $('#tstop').onclick=()=>{tmEnd=0;$('#tm').textContent='00:00'};
    let swStart=0,swElapsed=0,swRaf=0;
    const swTick=()=>{if(!swStart&&!swElapsed)return;const cur=swStart?Date.now()-swStart+swElapsed:swElapsed;const s=cur/1000;
        $('#sw').textContent=String(s/60|0).padStart(2,'0')+":"+(String(Math.floor(s%60)).padStart(2,'0'))+"."+String(Math.floor((s*10)%10));
        if(swStart)swRaf=requestAnimationFrame(swTick)};
    $('#swgo').onclick=()=>{if(!swStart){swStart=Date.now();swTick()}};
    $('#swstop').onclick=()=>{if(swStart){swElapsed+=Date.now()-swStart;swStart=0;cancelAnimationFrame(swRaf)}};
    $('#swreset').onclick=()=>{swStart=0;swElapsed=0;cancelAnimationFrame(swRaf);$('#sw').textContent='00:00.0'};
    const zones=[{n:"São Paulo",tz:"America/Sao_Paulo"},{n:"Nova York",tz:"America/New_York"},{n:"Londres",tz:"Europe/London"},{n:"Tóquio",tz:"Asia/Tokyo"},{n:"Sydney",tz:"Australia/Sydney"}];
    const updateClock=()=>{const now=new Date();$('#worldclock').innerHTML=zones.map(z=>{const t=now.toLocaleTimeString('pt-BR',{timeZone:z.tz});return`<div class=li style="cursor:default"><span>${z.n}</span><span class=mu>${t}</span></div>`}).join('')};updateClock();setInterval(updateClock,1000);
    const units={len:{m:1,km:1000,cm:0.01,mm:0.001,in:0.0254,ft:0.3048,mi:1609.34},w:{kg:1,g:0.001,lb:0.4536,oz:0.0283,t:1000},temp:{C:1,F:1,K:1}};
    const ub=()=>{const k=$('#cvt').value;const keys=Object.keys(units[k]);$('#cvfrom').innerHTML=keys.map(x=>`<option>${x}</option>`).join('');$('#cvto').innerHTML=keys.map(x=>`<option>${x}</option>`).join('');$('#cvto').selectedIndex=1};
    const uc=()=>{const k=$('#cvt').value,f=$('#cvfrom').value,t=$('#cvto').value,v=parseFloat($('#cv1').value)||0;let r;
        if(k==='temp'){let c;if(f==='C')c=v;else if(f==='F')c=(v-32)*5/9;else c=v-273.15;if(t==='C')r=c;else if(t==='F')r=c*9/5+32;else r=c+273.15}
        else{r=v*units[k][f]/units[k][t]}
        $('#cvout').textContent=(+r.toFixed(6))+' '+t};
    $('#cvt').onchange=()=>{ub();uc()};$('#cvfrom').onchange=$('#cvto').onchange=uc;$('#cv1').oninput=uc;ub();uc();
}

/* ---------- LIXEIRA ---------- */
function vLix(m){
    m.innerHTML=`<h2>Lixeira <small class=mu>${D.trash.length} item(ns) · ${D.cfg.trashDays>0?'apagados de vez após '+D.cfg.trashDays+' dias':'não esvazia sozinha'} · os arquivos ficam comprimidos na pasta lixeira (excluir aqui apaga do disco na hora)</small></h2>
     <div class=bar><button id=le>Esvaziar</button></div><div id=lx class=gal></div>`;
    const c=$('#lx');
    const render=()=>{
        c.innerHTML=D.trash.map((i,k)=>{
            const t=(i.files||[])[0];let src='';
            if(t){src=(t.k==='kra')?srcOf(t,true):srcOf(t)}
            return `<div class="card g" data-k="${k}">
             ${src?(t.k==='video'?(isPlayableVideo(t)?`<video src="${src}#t=0.1" preload="metadata" muted style="width:100%" draggable="false"></video>`:`<div class=ph>🎬 ${E(t.o)}</div>`):`<img src="${src}" draggable="false" onerror="this.outerHTML='<div class=ph>${ico(t?.k)}</div>'">`):`<div class=ph>${ico(i.t)} ${E(i.title||'(sem título)')}</div>`}
             <div class=cb><small class=k>${i.t}</small><h4>${E(i.title||'(sem título)')}</h4><p>apagado em ${new Date(i.del).toLocaleDateString('pt-BR')}</p>
             <div class=row><button data-r=${k}>Restaurar</button><button data-d=${k}>✕</button></div></div>
            </div>`;
        }).join('')||'<p class=mu>Lixeira vazia.</p>';
        $$('[data-r]',c).forEach(b=>b.onclick=e=>{e.stopPropagation();const[i]=D.trash.splice(+b.dataset.r,1);delete i.del;D.items.unshift(i);save();render()});
        $$('[data-d]',c).forEach(b=>b.onclick=async e=>{e.stopPropagation();if(await askConfirm('Excluir para sempre?')){D.trash.splice(+b.dataset.d,1);save();render()}});
    };
    render();
    $('#le').onclick=async()=>{if(D.trash.length&&await askConfirm('Esvaziar a lixeira?')){D.trash=[];save();render()}};
}
