/* ============================================================
   FERRAMENTAS — compressor de vídeo e ampliador (imagem, GIF e vídeo).
   Usa o ffmpeg (e, se quiser mais qualidade, o waifu2x). Os dois podem ser
   baixados com um clique aqui mesmo; ficam em dados/ferramentas.
   ============================================================ */
(function(){
    const post=(r,d)=>fetch('api/tool/'+r+'?t='+TK,{method:'POST',body:JSON.stringify(d)}).then(x=>x.json());
    const info=()=>fetch('api/tool/info?t='+TK).then(r=>r.json()).catch(()=>({}));
    async function acompanhar(id,ui){
        for(;;){
            const s=await fetch('api/tool/status?t='+TK+'&id='+id).then(r=>r.json()).catch(()=>({status:'erro',msg:'sem resposta'}));
            ui.bar.style.width=(s.pct||0)+'%';ui.msg.textContent=(s.msg||'')+(s.pct?' '+s.pct+'%':'');
            if(s.status!=='rodando')return s;
            await new Promise(r=>setTimeout(r,700));
        }
    }
    function escolherFonte(cb){
        const m=modal(`<h3>Escolher arquivo</h3><div class=row><button class=p id=f1>📤 Do computador</button><button id=f2>🖼 Da galeria</button><button id=f3>🔗 Caminho no PC</button></div>`);
        $('#f1',m).onclick=()=>{const i=document.createElement('input');i.type='file';i.onchange=async()=>{const f=i.files[0];if(!f)return;m.close();toast('Enviando…');cb({midia:await up(f)},f.name)};i.click()};
        $('#f2',m).onclick=()=>{m.close();escolherDaGaleria(f=>cb(f.local?{path:f.local}:{midia:f.n},f.o),['video','img'])};
        $('#f3',m).onclick=async()=>{m.close();const p=await askFile('file','Escolher arquivo');if(p)cb({path:p},p.split(/[\\/]/).pop())};
    }
    const addGaleria=(out,nome,k)=>{D.items.unshift({id:uid(),t:'foto',title:nome,text:'',tags:[],files:[{n:out,o:nome,k}],links:[],ts:Date.now()});save()};
    function vFerr(m){
        let fonteC=null,nomeC='',fonteU=null,nomeU='';
        m.innerHTML=`<h2>Ferramentas</h2><div class="g" style="padding:16px;margin-bottom:14px"><b>Instalação</b><div class=row id=fi></div></div>
        <div class=two style="align-items:flex-start;flex-wrap:wrap">
         <div class="g" style="padding:16px;flex:1;min-width:320px"><h3 style="margin-top:0">🗜 Compressor de vídeo</h3>
          <div class=row><button id=cf>Escolher vídeo…</button><span class=mu id=cn>nenhum</span></div>
          <div class=row><span class=mu style="width:110px">Tamanho final</span>${[8,10,25,50].map(x=>`<button data-mb=${x}>${x} MB</button>`).join('')}<input id=cmb type=number value=8 min=1 style="width:80px"> MB</div>
          <div class=row><span class=mu style="width:110px">Altura</span><select id=ch><option value=0>Original</option><option value=1080>1080p</option><option value=720>720p</option><option value=480>480p</option><option value=360>360p</option></select><span class=mu>Áudio</span><select id=ca><option>64</option><option selected>96</option><option>128</option><option>192</option></select> kbps</div>
          <div class=row><button class=p id=cgo>Comprimir</button></div>
          <div class=upb style="margin-top:6px"><i id=cbar style="width:0"></i></div><small class=mu id=cmsg></small></div>
         <div class="g" style="padding:16px;flex:1;min-width:320px"><h3 style="margin-top:0">🔍 Ampliador</h3><p class=mu style="margin-top:0">Imagem, GIF e vídeo, mantendo a transparência.</p>
          <div class=row><button id=uf>Escolher arquivo…</button><span class=mu id=un>nenhum</span></div>
          <div class=row><span class=mu style="width:110px">Escala</span><select id=ue><option>2</option><option>3</option><option>4</option></select><span class=mu>Motor</span><select id=um><option value=rapido>Rápido (ffmpeg)</option><option value=waifu2x>Qualidade (waifu2x)</option></select></div>
          <div class=row><span class=mu style="width:110px">Redução de ruído</span><select id=ur><option value=0>Nenhuma</option><option value=1 selected>Leve</option><option value=2>Média</option><option value=3>Forte</option></select></div>
          <div class=row><button class=p id=ugo>Ampliar</button></div>
          <div class=upb style="margin-top:6px"><i id=ubar style="width:0"></i></div><small class=mu id=umsg></small></div></div>`;
        const refresh=async()=>{const t=await info();$('#fi').innerHTML=`<span>ffmpeg: <b>${t.ffmpeg?'✔ instalado':'não instalado'}</b></span>${t.ffmpeg?'':'<button id=ifm>Baixar ffmpeg</button>'}<span style="margin-left:14px">waifu2x (qualidade): <b>${t.waifu2x?'✔ instalado':'não instalado'}</b></span>${t.waifu2x?'':'<button id=iw>Baixar</button>'}<small class=mu id=imsg></small>`;
            const inst=async tool=>{const r=await post('install',{tool});if(!r.ok)return;const s=await acompanhar(r.id,{bar:{style:{}},msg:$('#imsg')});$('#imsg').textContent=s.status==='pronto'?'Instalado!':'Erro: '+(s.msg||'');refresh()};
            if($('#ifm'))$('#ifm').onclick=()=>inst('ffmpeg');if($('#iw'))$('#iw').onclick=()=>inst('waifu2x')};refresh();
        $('#cf').onclick=()=>escolherFonte((f,n)=>{fonteC=f;nomeC=n;$('#cn').textContent=n});
        $$('[data-mb]').forEach(b=>b.onclick=()=>$('#cmb').value=b.dataset.mb);
        $('#cgo').onclick=async()=>{if(!fonteC)return toast('Escolha um vídeo');const r=await post('compress',{...fonteC,mb:+$('#cmb').value||8,altura:+$('#ch').value,audio:+$('#ca').value});if(!r.ok)return toast('Erro ao iniciar');
            const s=await acompanhar(r.id,{bar:$('#cbar'),msg:$('#cmsg')});if(s.status==='pronto'){addGaleria(s.out,nomeC.replace(/\.\w+$/,'')+' (comprimido)','video');$('#cmsg').textContent='Pronto! '+(s.size/1048576).toFixed(1)+' MB — adicionado à Galeria.'}else $('#cmsg').textContent='Erro: '+(s.msg||'')};
        $('#uf').onclick=()=>escolherFonte((f,n)=>{fonteU=f;nomeU=n;$('#un').textContent=n});
        $('#ugo').onclick=async()=>{if(!fonteU)return toast('Escolha um arquivo');const r=await post('upscale',{...fonteU,escala:+$('#ue').value,motor:$('#um').value,ruido:+$('#ur').value});if(!r.ok)return toast('Erro ao iniciar');
            const s=await acompanhar(r.id,{bar:$('#ubar'),msg:$('#umsg')});if(s.status==='pronto'){addGaleria(s.out,nomeU.replace(/\.\w+$/,'')+' ('+$('#ue').value+'x)',KIND(s.out));$('#umsg').textContent='Pronto! Adicionado à Galeria.'}else $('#umsg').textContent='Erro: '+(s.msg||'')};
    }
    registrarAba('Ferramentas','🧰 Ferramentas',vFerr);
})();
