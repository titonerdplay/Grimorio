/* ---------- SONS + ALARMES + HIDRATAÇÃO ---------- */
const TONES={beep:'Beep clássico',sino:'Sino suave',digital:'Digital',despertador:'Despertador',gota:'Gota d’água'};
const DIAS=['D','S','T','Q','Q','S','S'];
const parseHoras=s=>String(s||'').split(/[,;\s]+/).map(x=>x.trim()).filter(x=>/^\d{1,2}:\d{2}$/.test(x)).map(x=>x.padStart(5,'0'));
const localISO=ms=>new Date(ms-new Date().getTimezoneOffset()*6e4).toISOString().slice(0,16);
let _ac=null;const AC=()=>_ac||(_ac=new (window.AudioContext||window.webkitAudioContext)());
function ensureAlarmData(){D.alarmes=D.alarmes||[];D.sons=D.sons||[];D.cfg.alarme=Object.assign({modo:'janela',som:'beep',vol:.8,loop:true},D.cfg.alarme||{});D.hidr=Object.assign({acorda:'07:00',dorme:'23:00',peso:70,ativ:0,copo:250},D.hidr||{})}

function playTone(id,vol=.8){
    try{
        const a=AC();if(a.state==='suspended')a.resume();
        const g=a.createGain();g.gain.value=vol;g.connect(a.destination);const t0=a.currentTime;
        const note=(f,t,d,type='sine',v=1)=>{const o=a.createOscillator(),gg=a.createGain();o.type=type;o.frequency.value=f;gg.gain.setValueAtTime(0,t0+t);gg.gain.linearRampToValueAtTime(v,t0+t+.01);gg.gain.exponentialRampToValueAtTime(.001,t0+t+d);o.connect(gg);gg.connect(g);o.start(t0+t);o.stop(t0+t+d+.05)};
        if(id==='sino')[880,1320,1760].forEach((f,i)=>note(f,i*.12,1.2,'sine',.6));
        else if(id==='digital')for(let i=0;i<4;i++)note(1000,i*.2,.12,'square',.4);
        else if(id==='despertador')for(let i=0;i<8;i++)note(i%2?1200:1000,i*.12,.1,'square',.5);
        else if(id==='gota'){note(1200,0,.35,'sine',.7);note(800,.12,.45,'sine',.5)}
        else[0,.3,.6,.9].forEach(t=>note(880,t,.18,'sine',.8));
    }catch(e){}
}
const SOM={a:null,iv:null};
function stopSom(){clearInterval(SOM.iv);SOM.iv=null;if(SOM.a){try{SOM.a.pause()}catch(e){}SOM.a=null}}
function startSom(id,vol,loop=true){
    stopSom();ensureAlarmData();
    const s=D.sons.find(x=>x.id===id);
    if(s){const a=new Audio('midia/'+s.n);a.volume=vol;a.loop=loop;a.play().catch(()=>{});SOM.a=a}
    else{const t=TONES[id]?id:'beep';playTone(t,vol);if(loop)SOM.iv=setInterval(()=>playTone(t,vol),2800)}
}
const somOptions=(sel,extra='')=>`${extra}${Object.entries(TONES).map(([k,v])=>`<option value="${k}" ${sel===k?'selected':''}>🔔 ${v}</option>`).join('')}${(D.sons||[]).map(s=>`<option value="${s.id}" ${sel===s.id?'selected':''}>🎵 ${E(s.nome)}</option>`).join('')}`;

/* --- disparo único para alarmes e lembretes --- */
const ACTIVE={};
function inPageModal(x,off,snz){
    const m=modal(`<h2>⏰ ${E(x.titulo)}</h2><p>${E(x.texto||'')}</p><div class=row><button id=sn>Soneca ${x.snooze||5} min</button><button class=p id=ok>Desligar</button></div>`);
    $('#ok',m).onclick=()=>{off();m.close()};$('#sn',m).onclick=()=>{snz();m.close()};
}
function fireAlarm(x){
    ensureAlarmData();
    const g=D.cfg.alarme,modo=x.modo&&x.modo!=='padrao'?x.modo:g.modo,som=x.som&&x.som!=='padrao'?x.som:g.som;
    ACTIVE[x.id]=x;
    startSom(som,g.vol,g.loop);
    const off=()=>{stopSom();delete ACTIVE[x.id];x.onDone&&x.onDone()};
    const snz=()=>{stopSom();delete ACTIVE[x.id];x.onSnooze&&x.onSnooze()};
    x._off=off;x._snz=snz;
    if(modo==='janela'){
        fetch('api/popup?t='+TK,{method:'POST',body:JSON.stringify({id:x.id,title:x.titulo,text:x.texto||'',snooze:x.snooze||5})}).then(r=>r.json()).then(r=>{if(!r.ok&&ACTIVE[x.id])inPageModal(x,off,snz)}).catch(()=>{if(ACTIVE[x.id])inPageModal(x,off,snz)});
    }else if(modo==='abrir'){
        fetch('api/show').catch(()=>{});inPageModal(x,off,snz);
    }else{   // só barulho, até você mexer no programa
        const stop=()=>{off();removeEventListener('pointerdown',stop,true)};addEventListener('pointerdown',stop,true);
    }
}
function startAlarmEngine(){
    ensureAlarmData();
    setInterval(()=>{
        alarms();
        const n=new Date(),hm=String(n.getHours()).padStart(2,0)+':'+String(n.getMinutes()).padStart(2,0),day=n.getDay(),today=localISO(n.getTime()).slice(0,10);
        D.alarmes.forEach(a=>{
            if(!a.ativo)return;
            const snoozed=a.snoozeAte&&Date.now()>=a.snoozeAte;
            const normal=a.hora===hm&&(!a.dias||!a.dias.length||a.dias.includes(day))&&a.ultimo!==today+hm;
            if(!(normal||snoozed))return;
            a.ultimo=today+hm;a.snoozeAte=null;save();
            fireAlarm({id:'a'+a.id,titulo:a.nome||'Alarme',texto:a.texto||a.hora,modo:a.modo,som:a.som,snooze:a.soneca||5,
                onSnooze:()=>{a.snoozeAte=Date.now()+(a.soneca||5)*60000;a.ultimo=null;save()},
                onDone:()=>{if(a.uma){a.ativo=false;save()}}});
        });
    },5000);
    setInterval(()=>fetch('api/popevents?t='+TK).then(r=>r.json()).then(l=>l.forEach(e=>{if(e.a==='shown'){window.onShown&&window.onShown();return}const x=ACTIVE[e.id];if(x)(e.a==='snooze'?x._snz:x._off)()})).catch(()=>{}),1500);
}

/* --- aba ALARMES --- */
function editAlarme(id){
    ensureAlarmData();
    const a=id?D.alarmes.find(x=>x.id===id):{id:uid(),nome:'',hora:'07:00',dias:[],ativo:true,modo:'padrao',som:'padrao',soneca:5,uma:false,texto:''};
    const m=modal(`<h3>${id?'Editar alarme':'Novo alarme'}</h3>
     <div class=row><input type=time id=ah value="${a.hora}" style="font-size:22px"><input id=an class=grow placeholder="Nome (ex: Acordar)" value="${E(a.nome)}"></div>
     <input id=at placeholder="Mensagem (opcional)" value="${E(a.texto||'')}">
     <div class=row><span class=mu>Repetir:</span>${DIAS.map((d,i)=>`<label><input type=checkbox data-d=${i} ${(a.dias||[]).includes(i)?'checked':''}> ${d}</label>`).join(' ')}<small class=mu>(nenhum = todo dia)</small></div>
     <div class=row><span class=mu style="width:90px">Aviso</span><select id=am><option value=padrao ${a.modo==='padrao'?'selected':''}>Padrão</option><option value=janela ${a.modo==='janela'?'selected':''}>Janelinha no canto</option><option value=som ${a.modo==='som'?'selected':''}>Só som</option><option value=abrir ${a.modo==='abrir'?'selected':''}>Abrir o programa</option></select></div>
     <div class=row><span class=mu style="width:90px">Som</span><select id=as>${somOptions(a.som,'<option value=padrao>Padrão</option>')}</select><button id=atest>▶</button></div>
     <div class=row><span class=mu style="width:90px">Soneca</span><input type=number id=asn min=1 max=60 value="${a.soneca||5}" style="width:80px"> min <label><input type=checkbox id=au1 ${a.uma?'checked':''}> tocar só uma vez</label></div>
     <div class=row><button class=p id=asv>Salvar</button></div>`);
    $('#atest',m).onclick=()=>{ensureAlarmData();const v=$('#as',m).value;startSom(v==='padrao'?D.cfg.alarme.som:v,D.cfg.alarme.vol,false);setTimeout(stopSom,3000)};
    $('#asv',m).onclick=()=>{
        Object.assign(a,{hora:$('#ah',m).value||'07:00',nome:$('#an',m).value.trim(),texto:$('#at',m).value.trim(),dias:$$('[data-d]',m).filter(x=>x.checked).map(x=>+x.dataset.d),modo:$('#am',m).value,som:$('#as',m).value,soneca:+$('#asn',m).value||5,uma:$('#au1',m).checked,ativo:true,ultimo:null});
        if(!id)D.alarmes.push(a);D.alarmes.sort((x,y)=>x.hora.localeCompare(y.hora));save();m.close();renderTab(false);
    };
}
function calcHidratacao(h){
    const [wh,wm]=h.acorda.split(':').map(Number),[sh,sm]=h.dorme.split(':').map(Number);
    let ini=wh*60+wm,fim=sh*60+sm;if(fim<=ini)fim+=1440;
    const extra=[0,350,700][+h.ativ]||0,total=Math.max(1500,Math.round(h.peso*35+extra)),copos=Math.max(1,Math.ceil(total/h.copo)),span=fim-ini-60,step=copos>1?span/(copos-1):0;
    const horas=[...Array(copos)].map((_,i)=>{const t=Math.round(ini+30+i*step)%1440;return String(Math.floor(t/60)).padStart(2,0)+':'+String(t%60).padStart(2,0)});
    return{total,copos,step:Math.round(step),horas};
}
function gerarAlarmes(grupo,nome,texto,horas){
    ensureAlarmData();D.alarmes=D.alarmes.filter(a=>a.grupo!==grupo);
    horas.forEach(hr=>D.alarmes.push({id:uid(),grupo,nome,texto,hora:hr,dias:[],ativo:true,modo:'padrao',som:'padrao',soneca:5}));
    D.alarmes.sort((x,y)=>x.hora.localeCompare(y.hora));save();
}
function vAlarmes(m){
    ensureAlarmData();const g=D.cfg.alarme,h=D.hidr;
    m.innerHTML=`<h2>Alarmes</h2>
    <div class="g" style="padding:16px;margin-bottom:14px">
      <div class=row><b>Como avisar (padrão)</b><span class=grow></span><button class=p id=anew>+ Novo alarme</button></div>
      <div class=row><span class=mu style="width:90px">Aviso</span><select id=gm><option value=janela>Janelinha no canto da tela</option><option value=som>Só som (até você abrir o programa)</option><option value=abrir>Abrir o programa na tela</option></select>
        <span class=mu>Som</span><select id=gs>${somOptions(g.som)}</select><button id=gtest>▶ Testar</button></div>
      <div class=row><span class=mu style="width:90px">Volume</span><input type=range id=gv min=0 max=100 value="${Math.round(g.vol*100)}"><label><input type=checkbox id=gl ${g.loop?'checked':''}> repetir o som até desligar</label></div>
      <small class=mu>Importante: para tocar com a janela fechada, o programa precisa ficar na bandeja (Ajustes → “Manter em segundo plano”).</small>
    </div>
    <div id=alist></div>
    <div class="g" style="padding:16px;margin-top:14px">
      <div class=row><b>💧 Hidratação</b><span class=mu>quanta água beber e quando</span></div>
      <div class=row><span class=mu>Acordo</span><input type=time id=hw value="${h.acorda}"><span class=mu>Durmo</span><input type=time id=hs value="${h.dorme}"><span class=mu>Peso</span><input type=number id=hp value="${h.peso}" min=20 max=300 style="width:80px"> kg
        <span class=mu>Atividade</span><select id=ha><option value=0>Leve</option><option value=1>Moderada</option><option value=2>Intensa</option></select><span class=mu>Copo</span><input type=number id=hc value="${h.copo}" min=100 max=1000 step=50 style="width:80px"> ml</div>
      <div id=hres class=res style="font-size:18px;min-height:0"></div>
      <div class=row><button class=p id=hmk>Criar alarmes de água</button><button id=hrm>Remover alarmes de água</button></div>
      <div class=row><span class=mu>Outros cuidados</span><select id=sp><option value=alongar>🧘 Alongar (a cada 2 h)</option><option value=olhos>👀 Descansar os olhos 20-20-20 (a cada 1 h)</option><option value=levantar>🚶 Levantar e andar (a cada 1 h)</option><option value=refeicao>🍽 Refeições (café, almoço, jantar)</option><option value=remedio>💊 Remédio (horário fixo)</option></select><button id=spmk>Criar</button></div>
    </div>`;
    $('#gm').value=g.modo;$('#ha').value=h.ativ;
    const sg=()=>{g.modo=$('#gm').value;g.som=$('#gs').value;g.vol=$('#gv').value/100;g.loop=$('#gl').checked;save()};
    ['gm','gs','gv','gl'].forEach(i=>$('#'+i).onchange=sg);$('#gv').oninput=()=>{g.vol=$('#gv').value/100};
    $('#gtest').onclick=()=>{sg();startSom(g.som,g.vol,false);setTimeout(stopSom,3500)};
    $('#anew').onclick=()=>editAlarme(null);
    const list=()=>{
        $('#alist').innerHTML=D.alarmes.filter(a=>!a.grupo).map(a=>`<div class="g li" style="margin-bottom:8px;padding:12px 16px;align-items:center;gap:14px;opacity:${a.ativo?1:.5}"><b style="font-size:28px">${a.hora}</b><span class=grow>${E(a.nome||'Alarme')}<br><small class=mu>${a.dias&&a.dias.length?a.dias.map(d=>DIAS[d]).join(' '):'todo dia'} · ${a.modo&&a.modo!=='padrao'?a.modo:'aviso padrão'}</small></span>
          <label><input type=checkbox data-on=${a.id} ${a.ativo?'checked':''}> ativo</label><button data-ed=${a.id}>✏</button><button data-test=${a.id}>▶</button><button data-del=${a.id}>🗑</button></div>`).join('')||'<p class=mu>Nenhum alarme ainda.</p>';
        const grp=D.alarmes.filter(a=>a.grupo);
        if(grp.length){const gs={};grp.forEach(a=>(gs[a.grupo]=gs[a.grupo]||[]).push(a));
            $('#alist').insertAdjacentHTML('beforeend','<h3>Grupos criados</h3>'+Object.entries(gs).map(([k,v])=>`<div class="g li" style="margin-bottom:8px;padding:10px 14px;align-items:center;gap:10px"><b>${E(v[0].nome)}</b><span class=grow><small class=mu>${v.map(a=>a.hora).join(' · ')}</small></span><button data-ge="${k}">✏ Horários</button><button data-gr="${k}">🗑 Remover</button></div>`).join(''))}
        $$('[data-gr]').forEach(b=>b.onclick=async()=>{if(await askConfirm('Remover este grupo de alarmes?')){D.alarmes=D.alarmes.filter(a=>a.grupo!==b.dataset.gr);save();list()}});
        $$('[data-ge]').forEach(b=>b.onclick=async()=>{const k=b.dataset.ge,v=D.alarmes.filter(a=>a.grupo===k),tx=await ask('Horários (separe por vírgula)',v.map(a=>a.hora).join(', '));if(tx==null)return;const hs=parseHoras(tx);if(!hs.length)return toast('Nenhum horário válido');const base=v[0];D.alarmes=D.alarmes.filter(a=>a.grupo!==k);hs.forEach(hr=>D.alarmes.push({id:uid(),grupo:k,nome:base.nome,texto:base.texto,hora:hr,dias:[],ativo:true,modo:'padrao',som:'padrao',soneca:base.soneca||5}));D.alarmes.sort((x,y)=>x.hora.localeCompare(y.hora));save();list()});
        $$('[data-on]').forEach(c=>c.onchange=()=>{D.alarmes.find(a=>a.id===c.dataset.on).ativo=c.checked;save();list()});
        $$('[data-ed]').forEach(b=>b.onclick=()=>editAlarme(b.dataset.ed));
        $$('[data-test]').forEach(b=>b.onclick=()=>{const a=D.alarmes.find(x=>x.id===b.dataset.test);fireAlarm({id:'t'+a.id,titulo:a.nome||'Alarme',texto:a.texto||a.hora,modo:a.modo,som:a.som,snooze:a.soneca||5})});
        $$('[data-del]').forEach(b=>b.onclick=async()=>{if(await askConfirm('Excluir este alarme?')){D.alarmes=D.alarmes.filter(a=>a.id!==b.dataset.del);save();list()}});
    };list();
    const hid=()=>{h.acorda=$('#hw').value||'07:00';h.dorme=$('#hs').value||'23:00';h.peso=+$('#hp').value||70;h.ativ=+$('#ha').value;h.copo=+$('#hc').value||250;save();const r=calcHidratacao(h);
        $('#hres').innerHTML=`≈ ${(r.total/1000).toFixed(1).replace('.',',')} L por dia · ${r.copos} copos de ${h.copo} ml · um a cada ${Math.floor(r.step/60)}h${String(r.step%60).padStart(2,0)}<br><small class=mu>${r.horas.join(' · ')}</small>`;return r};
    ['hw','hs','hp','ha','hc'].forEach(i=>$('#'+i).oninput=hid);hid();
    $('#hmk').onclick=()=>{const r=hid();gerarAlarmes('agua','💧 Beber água',h.copo+' ml',r.horas);list()};
    $('#hrm').onclick=()=>{D.alarmes=D.alarmes.filter(a=>a.grupo!=='agua');save();list()};
    const PRE={alongar:['🧘 Alongar','Hora de alongar',120],olhos:['👀 Descansar os olhos','Olhe para algo a 6 m por 20 segundos',60],levantar:['🚶 Levantar e andar','Levante e ande um pouco',60]};
    $('#spmk').onclick=async()=>{
        const k=$('#sp').value,[wh,wm]=h.acorda.split(':').map(Number),[sh,sm]=h.dorme.split(':').map(Number);let ini=wh*60+wm,fim=sh*60+sm;if(fim<=ini)fim+=1440;
        if(PRE[k]){const [n,tx,step]=PRE[k],hs=[];for(let x=ini+step;x<=fim;x+=step)hs.push(String(Math.floor(x/60)%24).padStart(2,0)+':'+String(x%60).padStart(2,0));gerarAlarmes(k,n,tx,hs);toast(hs.length+' alarmes criados — '+n)}
        else if(k==='refeicao'){const tx=await ask('Horários das refeições (separe por vírgula)','08:00, 12:30, 19:30');if(tx==null)return;const hs=parseHoras(tx);if(hs.length){gerarAlarmes('refeicao','🍽 Refeição','Hora de comer',hs);toast(hs.length+' alarmes criados')}else toast('Nenhum horário válido')}
        else{const nm=await ask('Nome do remédio','');if(!nm)return;const tx=await ask('Horários (separe por vírgula)','08:00');const hs=parseHoras(tx||'');if(!hs.length)return toast('Nenhum horário válido');gerarAlarmes('remedio:'+uid(),'💊 '+nm,'Hora do remédio: '+nm,hs);toast('Remédio adicionado')}
        list();
    };
}

/* --- aba SONS (galeria de sons) --- */
function vSons(m){
    ensureAlarmData();
    m.innerHTML=`<h2>Sons</h2><div class=bar><button class=p id=sadd>+ Adicionar sons</button><input type=file id=sfi accept="audio/*" multiple hidden><span class=mu>ou arraste arquivos de áudio para cá</span><span class=grow></span><button id=sstop>■ Parar</button></div>
     <div class="g" style="padding:14px;margin-bottom:12px"><b>Sons do programa</b><div id=stones class=chips style="margin-top:8px"></div></div>
     <div class="g" style="padding:14px"><b>Meus sons</b><div id=slist style="margin-top:8px"></div></div>`;
    $('#stones').innerHTML=Object.entries(TONES).map(([k,v])=>`<button data-tone=${k}>▶ ${v}</button>`).join('');
    $$('[data-tone]').forEach(b=>b.onclick=()=>{stopSom();playTone(b.dataset.tone,D.cfg.alarme.vol)});
    $('#sstop').onclick=stopSom;
    const list=()=>{
        $('#slist').innerHTML=D.sons.map(s=>`<div class=li style="gap:10px"><button data-pl=${s.id}>▶</button><span class=grow>${E(s.nome)}</span><button data-def=${s.id} title="Usar como som padrão dos alarmes">${D.cfg.alarme.som===s.id?'★ padrão':'☆ usar nos alarmes'}</button><button data-rn=${s.id}>✏</button><button data-rm=${s.id}>🗑</button></div>`).join('')||'<span class=mu>Nenhum som ainda.</span>';
        $$('[data-pl]').forEach(b=>b.onclick=()=>{const s=D.sons.find(x=>x.id===b.dataset.pl);stopSom();const a=new Audio('midia/'+s.n);a.volume=D.cfg.alarme.vol;a.play();SOM.a=a});
        $$('[data-def]').forEach(b=>b.onclick=()=>{D.cfg.alarme.som=b.dataset.def;save();list()});
        $$('[data-rn]').forEach(b=>b.onclick=async()=>{const s=D.sons.find(x=>x.id===b.dataset.rn),n=await ask('Nome do som',s.nome);if(n){s.nome=n;save();list()}});
        $$('[data-rm]').forEach(b=>b.onclick=async()=>{if(await askConfirm('Excluir este som?')){D.sons=D.sons.filter(x=>x.id!==b.dataset.rm);save();list()}});
    };list();
    const add=async files=>{for(const f of files){if(!/^audio\//.test(f.type)&&KIND(f.name)!=='audio')continue;try{const n=await up(f);D.sons.push({id:uid(),nome:f.name.replace(/\.\w+$/,''),n})}catch(e){alert('Erro: '+e.message)}}save();list()};
    $('#sadd').onclick=()=>$('#sfi').click();$('#sfi').onchange=e=>add(e.target.files);
    m.ondragover=e=>e.preventDefault();m.ondrop=e=>{if(!e.dataTransfer.types.includes('Files'))return;e.preventDefault();e.stopPropagation();add(e.dataTransfer.files)};
}
