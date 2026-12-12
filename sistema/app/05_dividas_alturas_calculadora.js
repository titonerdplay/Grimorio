/* ---------- DÍVIDAS (edição de descrição/valor/data + ordenação interna + Minha ordem + filtros salvos + incerteza ?) ---------- */
let DV={o:"nome",f:"todos",s:null,itemSort:"minha_ordem"};
function parseBrDateForSort(dtStr){
    if(!dtStr)return null;
    const m=String(dtStr).trim().match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})$/);
    if(!m)return null;
    const d=+m[1],mo=+m[2]-1;
    let y=+m[3];
    if(y<100)y+=2000;
    const ts=new Date(y,mo,d).getTime();
    return Number.isFinite(ts)?ts:null;
}
function vDiv(m){
    const P=D.div,rest=p=>p.l.filter(l=>!l.p).reduce((a,l)=>a+l.v,0);
    if(!D.cfg.divCfg)D.cfg.divCfg={};
    DV.o=D.cfg.divCfg.o||DV.o||"nome";
    DV.f=D.cfg.divCfg.f||DV.f||"todos";
    DV.itemSort=D.cfg.divCfg.itemSort||DV.itemSort||"minha_ordem";

    const persistDivCfg=()=>{
        D.cfg.divCfg={
            ...(D.cfg.divCfg||{}),
            o:DV.o,
            f:DV.f,
            itemSort:DV.itemSort
        };
        save();
    };

    const fmtMoney=(val,uncertain=false)=>{
        const base=R.format(val);
        return uncertain?`${base}?`:base;
    };

    m.innerHTML=`<h2>Dívidas <small class=mu>+ te devem · − você deve</small></h2><div class=two><div class="g list"><div class=row><select id=so><option value=nome>Nome</option><option value=maior>Maior</option><option value=menor>Menor</option></select>
     <select id=fi><option value=todos>Todos</option><option value=pos>Me devem (+)</option><option value=neg>Eu devo (−)</option><option value=zero>Quitados</option></select></div><div id=ls></div><button class=p id=ap style="width:100%;margin-top:8px">+ Pessoa</button><p class=mu id=tt></p></div>
     <div class="g grow" style="padding:18px" id=dt></div></div>`;
    $('#so').value=DV.o;$('#fi').value=DV.f;
    const draw=()=>{
        DV.o=$('#so').value;DV.f=$('#fi').value;
        let L=P.filter(p=>DV.f=="todos"||(DV.f=="pos"&&rest(p)>0)||(DV.f=="neg"&&rest(p)<0)||(DV.f=="zero"&&rest(p)==0&&p.l.length));
        L=[...L].sort((a,b)=>DV.o=="maior"?rest(b)-rest(a):DV.o=="menor"?rest(a)-rest(b):a.n.localeCompare(b.n));
        $('#ls').innerHTML=L.map(p=>{
            const rv=rest(p);
            const u=!!p.uncertain;
            return `<div class="li ${p.id==DV.s?'on':''}" data-i=${p.id}><span>${E(p.n)}</span><span class="${rv>0?'pos':rv<0?'neg':'mu'}" style="${u?'color:#ffb84a':''}">${fmtMoney(rv,u)}</span></div>`;
        }).join('');
        $$('.li',m).forEach(l=>l.onclick=()=>{DV.s=l.dataset.i;draw()});
        const anyUncertain=P.some(p=>!!p.uncertain);
        $('#tt').innerHTML="Saldo geral: "+R.format(P.reduce((a,p)=>a+rest(p),0))+(anyUncertain?' <span style="color:#ffb84a" title="Há valores marcados com incerteza (?)" >(?)</span>':'');
        const p=P.find(p=>p.id==DV.s),d=$('#dt');
        if(!p)return d.innerHTML='<p class=mu>Selecione uma pessoa.</p>';
        p.l.forEach((item,idx)=>{if(!item._oid)item._oid=uid()});
        const pg=p.l.filter(l=>l.p).reduce((a,l)=>a+l.v,0);
        const rv=rest(p);
        const u=!!p.uncertain;
        const mode=DV.itemSort||'minha_ordem';

        let orderedEntries=p.l.map((l,origIdx)=>({l,origIdx}));
        if(mode==='maior_preco'){
            orderedEntries.sort((a,b)=>Math.abs(b.l.v)-Math.abs(a.l.v)||b.l.v-a.l.v);
        }else if(mode==='data'){
            orderedEntries.sort((a,b)=>{
                const da=parseBrDateForSort(a.l.dt),db=parseBrDateForSort(b.l.dt);
                if(da!==null&&db!==null)return db-da;
                if(da!==null)return -1;
                if(db!==null)return 1;
                return a.origIdx-b.origIdx;
            });
        }

        const qBadge=u?`<span style="color:#ffb84a;font-weight:700" title="Valor com incerteza">?</span>`:'';

        d.innerHTML=`<div class="row" style="justify-content:space-between;align-items:flex-start;gap:12px;flex-wrap:wrap">
          <div>
            <h3 style="margin:0">${E(p.n)} ${qBadge}</h3>
            <p class=mu style="margin:4px 0 0">Restante <span style="${u?'color:#ffb84a;font-weight:600':''}">${fmtMoney(rv,u)}</span> · Pago ${R.format(pg)} · Total <span style="${u?'color:#ffb84a;font-weight:600':''}">${fmtMoney(rv+pg,u)}</span></p>
            ${u?'<p style="margin:4px 0 0;font-size:12px;color:#ffb84a">? Valor marcado como incerto / estimado — o número exato ainda não está confirmado.</p>':''}
          </div>
          <div class="row" style="gap:6px;align-items:center">
            <span class=mu style="font-size:12px">Ordenar lançamentos:</span>
            <select id=itemOrder>
              <option value="minha_ordem" ${mode==='minha_ordem'?'selected':''}>Minha ordem</option>
              <option value="maior_preco" ${mode==='maior_preco'?'selected':''}>Maior preço</option>
              <option value="data" ${mode==='data'?'selected':''}>Data</option>
            </select>
          </div>
         </div>
         ${mode==='minha_ordem'&&orderedEntries.length>1?'<p class=mu style="font-size:12px;margin:8px 0 4px">Segure e arraste o ☰ para mover e salvar · Clique na descrição, valor ou data para editar</p>':'<p class=mu style="font-size:12px;margin:8px 0 4px">Clique na descrição, valor ou data para editar</p>'}
         <table id=divTbl><tbody>${orderedEntries.map(({l,origIdx})=>`<tr data-oid="${l._oid}" style="${l.p?'opacity:.5':''}">
          <td style="width:28px;text-align:center">${mode==='minha_ordem'?`<button type="button" class="drag-handle" data-oid="${l._oid}" title="Segure e arraste para reordenar" style="cursor:grab;padding:2px 6px;line-height:1;user-select:none;touch-action:none">☰</button>`:''}</td>
          <td style="width:28px"><input type=checkbox data-p=${origIdx} ${l.p?'checked':''}></td>
          <td data-ed-desc=${origIdx} style="cursor:pointer" title="Clique para editar a descrição">${E(l.d)}</td>
          <td data-ed-val=${origIdx} style="cursor:pointer;white-space:nowrap" title="Clique para editar o valor">${R.format(l.v)}</td>
          <td data-dt=${origIdx} style="cursor:pointer;white-space:nowrap" title="Clique para mudar a data">${l.dt||'— data'}</td>
          <td style="width:32px"><button data-x=${origIdx} title="Excluir lançamento">✕</button></td>
         </tr>`).join('')}</tbody></table>
         <div class=row style="margin-top:12px;flex-wrap:wrap">
           <button class=p id=al>+ Lançamento</button>
           <button id=uncBtn title="Marcar ou desmarcar que o valor desta pessoa é incerto (?)" style="${u?'border-color:#ffb84a;color:#ffb84a':''}">${u?'? Incerto: Ligado':'? Marcar incerto'}</button>
           <button id=rn>Renomear</button>
           <button id=dp>Excluir pessoa</button>
         </div>`;

        $('#uncBtn',d).onclick=()=>{
            p.uncertain=!p.uncertain;
            save();
            draw();
        };

        $('#itemOrder',d).onchange=e=>{
            DV.itemSort=e.target.value;
            persistDivCfg();
            draw();
        };

        $$('[data-p]',d).forEach(c=>c.onchange=()=>{p.l[c.dataset.p].p=c.checked;save();draw()});

        $$('[data-ed-desc]',d).forEach(td=>td.onclick=async()=>{
            const idx=+td.dataset.edDesc;
            const l=p.l[idx];
            const n=await ask("Descrição",l.d||'');
            if(n!==null&&n.trim()!==''){l.d=n.trim();save();draw()}
        });

        $$('[data-ed-val]',d).forEach(td=>td.onclick=async()=>{
            const idx=+td.dataset.edVal;
            const l=p.l[idx];
            const raw=await ask("Valor",String(l.v).replace('.',','));
            if(raw===null)return;
            const v=parseFloat(String(raw).replace(/\./g,'').replace(',','.'));
            if(isNaN(v))return;
            l.v=v;save();draw();
        });

        $$('[data-dt]',d).forEach(td=>td.onclick=async()=>{
            const l=p.l[+td.dataset.dt];
            const n=await ask('Data (DD/MM/AAAA)',l.dt||'');
            if(n!=null){l.dt=n;save();draw()}
        });

        $$('[data-x]',d).forEach(b=>b.onclick=async()=>{
            if(await askConfirm('Excluir este lançamento?')){p.l.splice(+b.dataset.x,1);save();draw()}
        });

        if(mode==='minha_ordem'){
            const tbody=$('#divTbl tbody',d);
            let dragOid=null;
            let dropTargetRow=null;
            let placeAfter=false;

            const clearIndicators=()=>{
                $$('tr',tbody).forEach(r=>{
                    r.style.borderTop='';
                    r.style.borderBottom='';
                    r.style.background='';
                });
            };

            const onWinMove=ev=>{
                if(!dragOid)return;
                clearIndicators();
                dropTargetRow=null;
                const rows=$$('tr',tbody);
                for(const r of rows){
                    if(r.dataset.oid===dragOid)continue;
                    const rect=r.getBoundingClientRect();
                    if(ev.clientY>=rect.top&&ev.clientY<=rect.bottom){
                        dropTargetRow=r;
                        placeAfter=ev.clientY>(rect.top+rect.height/2);
                        r.style.borderTop=placeAfter?'':'2px solid #3ddc97';
                        r.style.borderBottom=placeAfter?'2px solid #3ddc97':'';
                        r.style.background='rgba(61,220,151,.08)';
                        break;
                    }
                }
            };

            const onWinUp=()=>{
                if(!dragOid)return;
                window.removeEventListener('pointermove',onWinMove);
                window.removeEventListener('pointerup',onWinUp);
                const fromOid=dragOid;
                const toOid=dropTargetRow?dropTargetRow.dataset.oid:null;
                const after=placeAfter;
                dragOid=null;
                dropTargetRow=null;
                clearIndicators();

                if(toOid&&fromOid!==toOid){
                    const fromIdx=p.l.findIndex(x=>x._oid===fromOid);
                    const [moved]=p.l.splice(fromIdx,1);
                    let toIdx=p.l.findIndex(x=>x._oid===toOid);
                    if(toIdx>=0){
                        if(after)toIdx+=1;
                        p.l.splice(toIdx,0,moved);
                        save();
                        draw();
                    }
                }
            };

            $$('.drag-handle',tbody).forEach(btn=>{
                btn.onpointerdown=ev=>{
                    if(ev.button!==0)return;
                    ev.preventDefault();
                    ev.stopPropagation();
                    dragOid=btn.dataset.oid;
                    const srcRow=tbody.querySelector(`tr[data-oid="${dragOid}"]`);
                    if(srcRow)srcRow.style.opacity='0.6';
                    window.addEventListener('pointermove',onWinMove);
                    window.addEventListener('pointerup',onWinUp);
                };
            });
        }

        $('#al',d).onclick=async()=>{
            const t=await ask("Descrição");if(t==null)return;
            const v=parseFloat((await ask("Valor")||"").replace(/\./g,'').replace(',','.'));
            if(isNaN(v))return;
            const dtx=await ask('Data (DD/MM/AAAA) — quando aconteceu',new Date().toLocaleDateString('pt-BR'));
            p.l.push({id:uid(),_oid:uid(),d:t,v,p:false,dt:dtx||''});
            save();draw();
        };
        $('#rn',d).onclick=async()=>{const n=await ask("Nome",p.n);if(n){p.n=n;save();draw()}};
        $('#dp',d).onclick=async()=>{if(await askConfirm("Excluir "+p.n+" e todos os lançamentos?")){D.div=D.div.filter(x=>x!==p);DV.s=null;save();go("Dívidas")}};
    };
    $('#so').onchange=$('#fi').onchange=()=>{
        DV.o=$('#so').value;
        DV.f=$('#fi').value;
        persistDivCfg();
        draw();
    };
    $('#ap').onclick=async()=>{const n=await ask("Nome da pessoa");if(n){const p={id:uid(),n,l:[]};P.push(p);DV.s=p.id;save();draw()}};
    draw();
}

/* ---------- ALTURAS (esquerda + espaçamento individual + edição + slide suave + janela ajustada + zoom + resize + extra) ---------- */
const imageBoundsCache={};
function getImageBounds(src){
    if(imageBoundsCache[src]!==undefined)return imageBoundsCache[src];
    const im=IM(src);
    if(!im.complete||!im.naturalWidth)return null;
    try{
        const c=document.createElement('canvas');c.width=im.naturalWidth;c.height=im.naturalHeight;
        const cx=c.getContext('2d');cx.drawImage(im,0,0);
        const data=cx.getImageData(0,0,c.width,c.height).data;
        let top=c.height,bot=0;
        for(let y=0;y<c.height;y++){
            let has=false;
            for(let xx=0;xx<c.width;xx++){if(data[(y*c.width+xx)*4+3]>10){has=true;break}}
            if(has){if(y<top)top=y;bot=y}
        }
        const r={top,bottom:bot,height:bot-top+1};
        imageBoundsCache[src]=r;return r;
    }catch(e){imageBoundsCache[src]=null;return null}
}

function vAlt(m){
    const G=D.alts.find(x=>x.id==D.cfg.alt)||D.alts[0];
    const A=G.list;
    const clampZoom=v=>Math.min(200,Math.max(50,Math.round(v)));
    let altZoom=clampZoom(D.cfg.altZoom||100);
    let customH=D.cfg.altBoxH||null;
    let customW=D.cfg.altBoxW||null;

    const getExtraCm=a=>+(+(a.extraCm||0)).toFixed(1);
    const getTotalCm=a=>+(+(a.cm||0)+getExtraCm(a)).toFixed(1);

    m.innerHTML=`<h2>Alturas</h2><div class=bar>
      <select id=gr>${D.alts.map(g=>`<option value=${g.id} ${g==G?'selected':''}>${E(g.n)}</option>`)}</select>
      <button id=gmgr>📋 Grupos</button>
      <span class=grow></span>
      <div class=row style="gap:6px;align-items:center" title="Escala dos personagens (ou segure Ctrl + roda do mouse)">
        <span class=mu style="font-size:12px">Escala:</span>
        <button type=button id=zOut style="padding:4px 9px">−</button>
        <input type=range id=zSlider min=50 max=200 step=5 value=${altZoom} style="width:110px;cursor:pointer">
        <button type=button id=zIn style="padding:4px 9px">+</button>
        <button type=button id=zReset style="min-width:48px;font-size:12px" title="Clique para voltar a 100%">${altZoom}%</button>
      </div>
     </div>
     <div class="g" style="padding:16px;margin-bottom:12px"><div class=row>
      <input id=an placeholder="Nome (opcional)" style="flex:1;min-width:120px" autocomplete=off>
      <input id=ah type=number step=0.1 min=0 placeholder="Altura (cm/m)" style="width:130px" autocomplete=off inputmode=decimal>
      <input id=ax type=number step=0.1 min=0 placeholder="Extra cabelo/acess. (cm/m)" title="Altura extra de cabelo, chapéu ou acessório (em cm ou m)" style="width:175px" autocomplete=off inputmode=decimal>
      <select id=ag title="Aparência"><option value=m>♂ Masculino</option><option value=f>♀ Feminino</option></select>
      <button id=pickImg title="Usar imagem da galeria">🖼 Imagem</button><span id=pickN class=mu>nenhuma</span>
      <button class=p id=aa>+ Adicionar</button>
     </div></div>
     <p class=mu style="margin:0 0 8px">Clique: referência · Botão direito: editar · Arraste: reordenar · Ctrl + scroll: escala · Arraste bordas/canto inferior direito da caixa: redimensionar</p>
     <div class=chips id=al></div>
     <div id=altBox class="g" style="position:relative;padding:0;overflow:hidden;display:block;max-width:100%">
       <div id=altScroll style="width:100%;height:100%;overflow-x:auto;overflow-y:hidden">
         <canvas id=ac style="display:block"></canvas>
       </div>
       <div id=rzRight title="Arraste para ajustar largura (duplo clique reseta)" style="position:absolute;top:0;right:0;width:8px;height:calc(100% - 10px);cursor:ew-resize"></div>
       <div id=rzBottom title="Arraste para ajustar altura (duplo clique reseta)" style="position:absolute;bottom:0;left:0;width:calc(100% - 14px);height:8px;cursor:ns-resize"></div>
       <div id=rzCorner title="Arraste para ajustar largura e altura (duplo clique reseta)" style="position:absolute;bottom:0;right:0;width:16px;height:16px;cursor:nwse-resize;display:flex;align-items:flex-end;justify-content:flex-end;padding:2px;opacity:.45;user-select:none">◢</div>
     </div>`;

    const box=$('#altBox'),scrollWrap=$('#altScroll'),cv=$('#ac'),x=cv.getContext('2d');
    const pal=["#8b9cff","#ff7b9c","#3ddc97","#ffb84a","#b88cff","#4ad7f7"];
    const extraAccent="#ffb84a";
    let ref=null,pendingImg=null,lastW=0,lastH=0,hits=[],personDrag=null,boxResize=null;
    const animX=new Map();
    let rafId=null;

    const getDefaultCanvasHeight=()=>{
        const h=Math.round(window.innerHeight*0.59);
        return Math.max(450,Math.min(630,h));
    };

    const getCanvasHeight=()=>{
        if(customH)return Math.max(260,Math.min(1100,Math.round(customH)));
        return getDefaultCanvasHeight();
    };

    const parseHeightCm=raw=>{
        let v=parseFloat(String(raw||'').replace(',','.'));
        if(v&&v<3)v*=100;
        if(!(v>=20&&v<=300))return null;
        return +v.toFixed(1);
    };

    const parseExtraCm=raw=>{
        const txt=String(raw||'').trim();
        if(!txt)return 0;
        let v=parseFloat(txt.replace(',','.'));
        if(isNaN(v)||v<0)return 0;
        if(v>0&&v<1)v*=100;
        return +Math.min(150,v).toFixed(1);
    };

    const imgLabel=imgSrc=>{
        if(!imgSrc)return 'nenhuma';
        const parts=String(imgSrc).split('/');
        return parts[parts.length-1]||'imagem';
    };

    function editPerson(person){
        if(!person)return;
        let draftImg=person.img||null;
        let draftNameImg=imgLabel(draftImg);
        const dlg=modal(`
            <h3 style="margin-top:0">Editar: ${E(person.n)}</h3>
            <div class="row" style="flex-direction:column;align-items:stretch;gap:10px;min-width:300px">
                <label class="mu" style="font-size:12px">Nome
                    <input id="edName" value="${E(person.n)}" style="width:100%;margin-top:4px" autocomplete=off>
                </label>
                <label class="mu" style="font-size:12px">Altura base (cm ou m, ex: 180 ou 1.80)
                    <input id="edCm" type="number" step="0.1" min="0" value="${person.cm}" style="width:100%;margin-top:4px" autocomplete=off inputmode="decimal">
                </label>
                <div style="border:1px solid rgba(255,184,74,.35);background:rgba(255,184,74,.06);border-radius:8px;padding:10px">
                    <label class="mu" style="font-size:12px;color:${extraAccent}">Avançado · Altura extra (cabelo / acessório em cm ou m)
                        <input id="edExtra" type="number" step="0.1" min="0" value="${getExtraCm(person)}" placeholder="0" style="width:100%;margin-top:4px" autocomplete=off inputmode="decimal">
                    </label>
                    <div class="mu" style="font-size:11px;margin-top:4px">Ex: 3 ou 0.03 soma +3 cm destacados em cor diferente na leitura.</div>
                </div>
                <label class="mu" style="font-size:12px">Gênero / Aparência do boneco
                    <select id="edGen" style="width:100%;margin-top:4px">
                        <option value="m" ${(person.gender||'m')==='m'?'selected':''}>♂ Masculino</option>
                        <option value="f" ${person.gender==='f'?'selected':''}>♀ Feminino</option>
                    </select>
                </label>
                <label class="mu" style="font-size:12px">Cor (quando sem imagem)
                    <input id="edCol" type="color" value="${person.c||pal[0]}" style="width:100%;height:34px;margin-top:4px;padding:2px">
                </label>
                <div style="border:1px solid rgba(128,128,128,.25);border-radius:8px;padding:10px">
                    <div class="mu" style="font-size:12px;margin-bottom:6px">Imagem do personagem</div>
                    <div class="row" style="gap:8px;flex-wrap:wrap;align-items:center">
                        <button type="button" id="edPickImg">🖼 Escolher da galeria</button>
                        <button type="button" id="edRmImg" ${draftImg?'':'disabled'}>🗑 Remover imagem</button>
                        <span id="edImgStatus" class="mu" style="font-size:12px">${draftImg?'✓ '+E(draftNameImg):'sem imagem'}</span>
                    </div>
                </div>
                <div class="row" style="justify-content:flex-end;gap:8px;margin-top:6px">
                    <button type="button" id="edCancel">Cancelar</button>
                    <button type="button" class="p" id="edSave">Salvar alterações</button>
                </div>
            </div>
        `);

        $('#edPickImg',dlg).onclick=async()=>{
            const f=await pickFromGallery('img');
            if(f){
                draftImg=f.n?('midia/'+f.n):srcOf(f);
                draftNameImg=f.o||imgLabel(draftImg);
                $('#edImgStatus',dlg).textContent='✓ '+draftNameImg;
                $('#edRmImg',dlg).disabled=false;
            }
        };

        $('#edRmImg',dlg).onclick=()=>{
            draftImg=null;
            draftNameImg='nenhuma';
            $('#edImgStatus',dlg).textContent='sem imagem';
            $('#edRmImg',dlg).disabled=true;
        };

        $('#edCancel',dlg).onclick=()=>dlg.close();

        const submitEdit=()=>{
            const nextCm=parseHeightCm($('#edCm',dlg).value);
            if(!nextCm){
                alert('Informe uma altura válida entre 20 cm e 300 cm (ou em metros, ex: 1.72).');
                return;
            }
            const nextExtra=parseExtraCm($('#edExtra',dlg).value);
            const idx=A.findIndex(x=>x.id===person.id);
            const nextName=($('#edName',dlg).value||'').trim()||("Pessoa "+((idx>=0?idx:0)+1));
            person.n=nextName;
            person.cm=nextCm;
            person.extraCm=nextExtra;
            person.gender=$('#edGen',dlg).value;
            person.c=$('#edCol',dlg).value||pal[0];
            person.img=draftImg;
            save();
            chips();
            draw();
            dlg.close();
        };

        $('#edSave',dlg).onclick=submitEdit;
        $('#edName',dlg).onkeydown=e=>{if(e.key==='Enter')submitEdit()};
        $('#edCm',dlg).onkeydown=e=>{if(e.key==='Enter')submitEdit()};
        $('#edExtra',dlg).onkeydown=e=>{if(e.key==='Enter')submitEdit()};
    }

    const animateChipsFlip=(prevRects)=>{
        const els=$$('.chip',$('#al'));
        els.forEach(el=>{
            const id=el.dataset.id;
            const prev=prevRects.get(id);
            if(!prev)return;
            const next=el.getBoundingClientRect();
            const dx=prev.left-next.left;
            const dy=prev.top-next.top;
            if(Math.abs(dx)>0.5||Math.abs(dy)>0.5){
                el.style.transition='none';
                el.style.transform=`translate3d(${dx}px,${dy}px,0)`;
                requestAnimationFrame(()=>{
                    el.style.transition='transform 220ms cubic-bezier(0.22, 1, 0.36, 1)';
                    el.style.transform='';
                    setTimeout(()=>{el.style.transition='';},240);
                });
            }
        });
    };

    const chips=(prevRects=null)=>{
        const e=$('#al');
        e.innerHTML=A.map(a=>{
            const ex=getExtraCm(a);
            const tot=getTotalCm(a);
            const label=ex>0
                ?`${E(a.n)} · ${a.cm} <span style="color:${extraAccent};font-weight:600">+${ex} (${tot} cm)</span>`
                :`${E(a.n)} · ${a.cm} cm`;
            return `<span class="chip ${ref==a.id?'on':''}" data-id=${a.id} title="Clique: referência · Clique direito: editar · Arraste: reordenar">${label} <b data-x=${a.id}>✕</b></span>`;
        }).join('');
        $$('.chip',e).forEach(c=>{
            const id=c.dataset.id;
            c.onclick=ev=>{
                if(ev.target.dataset.x){
                    A.splice(A.findIndex(a=>a.id==id),1);
                    animX.delete(id);
                    if(ref==id)ref=null;
                    save();chips();draw();
                    return;
                }
                ref=ref==id?null:id;
                chips();draw();
            };
            c.oncontextmenu=ev=>{
                ev.preventDefault();
                const person=A.find(a=>a.id===id);
                if(person)editPerson(person);
            };
        });
        sortable(e,A,a=>a.id,()=>{
            const rects=new Map();
            $$('.chip',e).forEach(el=>rects.set(el.dataset.id,el.getBoundingClientRect()));
            chips(rects);
            draw();
        });
        if(prevRects)animateChipsFlip(prevRects);
    };

    const bodyType=cm=>cm<90?'baby':cm<130?'child':cm<160?'teen':'adult';
    function personProportions(h,bt){
        if(bt==='baby')return{headR:h*.14,bodyH:h*.34,bodyW:h*.26,legH:h*.30,armLen:h*.26};
        if(bt==='child')return{headR:h*.11,bodyH:h*.36,bodyW:h*.22,legH:h*.36,armLen:h*.32};
        if(bt==='teen')return{headR:h*.085,bodyH:h*.38,bodyW:h*.19,legH:h*.40,armLen:h*.36};
        return{headR:h*.072,bodyH:h*.38,bodyW:h*.18,legH:h*.42,armLen:h*.38};
    }

    function drawPerson(cx,groundY,h,color,gender,imageSrc,cm){
        if(imageSrc){
            const im=IM(imageSrc);
            if(im.complete&&im.naturalWidth){
                const b=getImageBounds(imageSrc);
                if(b&&b.height>0){
                    const scale=h/b.height;
                    const drawW=im.naturalWidth*scale;
                    const drawH=im.naturalHeight*scale;
                    const contentBottomPx=(b.bottom+1)*scale;
                    x.drawImage(im,cx-drawW/2,groundY-contentBottomPx,drawW,drawH);
                }else{
                    const scale=h/im.naturalHeight;
                    x.drawImage(im,cx-(im.naturalWidth*scale)/2,groundY-h,im.naturalWidth*scale,h);
                }
                return;
            }
        }
        const p=personProportions(h,bodyType(cm));
        const top=groundY-h;
        x.fillStyle=color;x.strokeStyle=color;x.lineCap='round';
        x.beginPath();x.arc(cx,top+p.headR,p.headR,0,7);x.fill();
        const bodyTop=top+2*p.headR;const bodyBottom=bodyTop+p.bodyH;
        if(gender==='f'){
            x.beginPath();x.moveTo(cx-p.bodyW/2,bodyTop);x.lineTo(cx+p.bodyW/2,bodyTop);x.lineTo(cx+p.bodyW*0.9,bodyBottom);x.lineTo(cx-p.bodyW*0.9,bodyBottom);x.closePath();x.fill();
        }else{
            x.beginPath();x.roundRect(cx-p.bodyW/2,bodyTop,p.bodyW,p.bodyH,h*.03);x.fill();
        }
        const legTop=bodyBottom;x.lineWidth=h*.05;
        [-1,1].forEach(s=>{const sx=cx+s*(p.bodyW*0.25);x.beginPath();x.moveTo(sx,legTop);x.lineTo(sx,groundY-h*.02);x.stroke()});
        x.lineWidth=h*.045;
        [-1,1].forEach(s=>{
            const ax=cx+s*(p.bodyW/2+h*.01);
            const ay=bodyTop+h*.03;
            x.beginPath();x.moveTo(ax,ay);x.lineTo(ax+s*h*.03,ay+p.armLen);x.stroke();
        });
    }

    function drawColoredSegments(cx,y,parts){
        x.save();
        x.font="12px Segoe UI";
        const widths=parts.map(p=>x.measureText(p.text).width);
        const total=widths.reduce((a,b)=>a+b,0);
        let curX=cx-total/2;
        x.textAlign="left";
        parts.forEach((p,idx)=>{
            x.fillStyle=p.color;
            x.fillText(p.text,curX,y);
            curX+=widths[idx];
        });
        x.restore();
    }

    function draw(){
        const d=devicePixelRatio;
        const H=getCanvasHeight();
        const bottomMargin=56;
        const topMargin=24;
        const zoomFactor=altZoom/100;
        const maxCm=Math.max(190,...A.map(a=>getTotalCm(a)))*1.05;
        const g=H-bottomMargin;
        const sc=((g-topMargin)/maxCm)*zoomFactor;

        const widths=A.map(a=>{
            const totCm=getTotalCm(a);
            if(a.img){
                const im=IM(a.img);
                if(im.complete&&im.naturalWidth){
                    const b=getImageBounds(a.img);
                    const contentH=b&&b.height>0?b.height:im.naturalHeight;
                    const s=(totCm*sc)/contentH;
                    return Math.max(60,im.naturalWidth*s);
                }
            }
            return Math.max(60,80*zoomFactor);
        });

        let totalW=60;
        const targetPositions=[];
        for(let i=0;i<A.length;i++){
            const w2=widths[i];
            const cx=totalW+w2/2+10;
            targetPositions.push(cx);
            totalW+=w2+20;
        }
        totalW+=20;

        const parentW=Math.max(320,(m.clientWidth||window.innerWidth)-36);
        const boxW=customW?Math.max(260,Math.min(parentW,Math.round(customW))):parentW;
        const W=Math.max(boxW,totalW);

        box.style.width=boxW+'px';
        box.style.height=H+'px';
        scrollWrap.style.overflowX=W>boxW?'auto':'hidden';
        scrollWrap.style.overflowY='hidden';

        if(W!==lastW||H!==lastH){
            cv.width=W*d;
            cv.height=H*d;
            cv.style.height=H+'px';
            cv.style.width=W+'px';
            lastW=W;
            lastH=H;
        }
        x.setTransform(d,0,0,d,0,0);x.clearRect(0,0,W,H);

        const tx=getComputedStyle(document.body).color;x.font="11px Segoe UI";x.textAlign="right";
        for(let c=0;c<=maxCm;c+=20){
            const y=g-c*sc;
            if(y<topMargin-10)break;
            x.strokeStyle="rgba(128,128,128,.18)";x.lineWidth=1;
            x.beginPath();x.moveTo(44,y);x.lineTo(W,y);x.stroke();
            x.fillStyle="rgba(128,128,128,.8)";x.fillText(c+" cm",38,y+4);
        }

        if(!A.length){
            x.textAlign="center";x.fillStyle="rgba(128,128,128,.9)";x.font="16px Segoe UI";
            x.fillText("Adicione pessoas acima",W/2,H/2);hits=[];return;
        }

        let needsMoreFrames=false;
        const activeIds=new Set(A.map(a=>a.id));
        for(const k of animX.keys())if(!activeIds.has(k))animX.delete(k);

        const displayPositions=A.map((a,i)=>{
            const target=targetPositions[i];
            if(!animX.has(a.id)){
                animX.set(a.id,target);
                return target;
            }
            const cur=animX.get(a.id);
            const diff=target-cur;
            if(Math.abs(diff)<0.5){
                animX.set(a.id,target);
                return target;
            }
            const next=cur+diff*0.26;
            animX.set(a.id,next);
            needsMoreFrames=true;
            return next;
        });

        const rf=A.find(a=>a.id==ref)||A.reduce((a,b)=>getTotalCm(b)>getTotalCm(a)?b:a);
        const rfTotal=getTotalCm(rf);
        x.textAlign="center";hits=[];
        A.forEach((a,i)=>{
            const cx=displayPositions[i];
            const w2=widths[i];
            const totCm=getTotalCm(a);
            const exCm=getExtraCm(a);
            const h=totCm*sc;
            x.save();
            if(!a.img){x.shadowColor=a.c||pal[i%6];x.shadowBlur=18}
            drawPerson(cx,g,h,a.c||pal[i%6],a.gender||'m',a.img||null,totCm);
            x.restore();
            x.fillStyle=tx;x.font="600 14px Segoe UI";x.fillText(a.n,cx,g+18);

            const df=+(totCm-rfTotal).toFixed(1);
            const diffStr=a.id==rf.id?"  (ref.)":"  ("+(df>0?"+":"")+df+")";
            const baseSub="rgba(128,128,128,.95)";
            if(exCm>0){
                drawColoredSegments(cx,g+35,[
                    {text:a.cm+"",color:baseSub},
                    {text:"+"+exCm,color:extraAccent},
                    {text:" ("+totCm+" cm)"+diffStr,color:baseSub}
                ]);
            }else{
                x.font="12px Segoe UI";x.fillStyle=baseSub;
                x.fillText(totCm+" cm"+diffStr,cx,g+35);
            }
            hits.push({id:a.id,cx,x1:cx-Math.max(60,w2/2)-5,x2:cx+Math.max(60,w2/2)+5,top:g-h-10,bottom:g+42});
        });

        if(needsMoreFrames&&!rafId){
            rafId=requestAnimationFrame(()=>{rafId=null;draw()});
        }
    }

    const startBoxResize=(mode,e)=>{
        if(e.button!==0)return;
        e.preventDefault();
        e.stopPropagation();
        const r=box.getBoundingClientRect();
        boxResize={
            mode,
            startX:e.clientX,
            startY:e.clientY,
            origW:r.width,
            origH:r.height
        };
        const onMove=ev=>{
            if(!boxResize)return;
            const dx=ev.clientX-boxResize.startX;
            const dy=ev.clientY-boxResize.startY;
            const parentW=Math.max(320,(m.clientWidth||window.innerWidth)-36);
            if(boxResize.mode==='right'||boxResize.mode==='corner'){
                customW=Math.max(260,Math.min(parentW,Math.round(boxResize.origW+dx)));
            }
            if(boxResize.mode==='bottom'||boxResize.mode==='corner'){
                customH=Math.max(260,Math.min(1100,Math.round(boxResize.origH+dy)));
            }
            draw();
        };
        const onUp=()=>{
            if(!boxResize)return;
            boxResize=null;
            window.removeEventListener('pointermove',onMove);
            window.removeEventListener('pointerup',onUp);
            D.cfg.altBoxW=customW;
            D.cfg.altBoxH=customH;
            save();
        };
        window.addEventListener('pointermove',onMove);
        window.addEventListener('pointerup',onUp);
    };

    const resetBoxSize=()=>{
        customW=null;
        customH=null;
        D.cfg.altBoxW=null;
        D.cfg.altBoxH=null;
        lastW=0;lastH=0;
        save();
        draw();
    };

    $('#rzRight').onpointerdown=e=>startBoxResize('right',e);
    $('#rzBottom').onpointerdown=e=>startBoxResize('bottom',e);
    $('#rzCorner').onpointerdown=e=>startBoxResize('corner',e);
    $('#rzRight').ondblclick=resetBoxSize;
    $('#rzBottom').ondblclick=resetBoxSize;
    $('#rzCorner').ondblclick=resetBoxSize;

    window._altDraw=()=>{if(tab==='Alturas')draw()};
    $('#pickImg').onclick=async()=>{
        const f=await pickFromGallery('img');
        if(f){
            if(f.n)pendingImg='midia/'+f.n;
            else pendingImg=srcOf(f);
            $('#pickN').textContent='✓ '+f.o;
            draw();
        }
    };

    const getCoords=e=>{
        const r=cv.getBoundingClientRect();
        return {
            x:(e.clientX-r.left)*(cv.width/r.width)/devicePixelRatio,
            y:(e.clientY-r.top)*(cv.height/r.height)/devicePixelRatio
        };
    };

    cv.oncontextmenu=e=>{
        e.preventDefault();
        const {x:mx,y:my}=getCoords(e);
        const hit=hits.find(h=>mx>=h.x1&&mx<=h.x2&&my>=h.top&&my<=h.bottom);
        if(hit){
            const person=A.find(a=>a.id===hit.id);
            if(person)editPerson(person);
        }
    };

    cv.onpointerdown=e=>{
        if(e.button!==0)return;
        const {x:mx,y:my}=getCoords(e);
        const hit=hits.find(h=>mx>=h.x1&&mx<=h.x2&&my>=h.top&&my<=h.bottom);
        if(hit){personDrag={id:hit.id,startX:mx,moved:false};cv.setPointerCapture(e.pointerId)}
    };

    cv.onpointermove=e=>{
        if(!personDrag)return;
        const {x:mx}=getCoords(e);
        if(Math.abs(mx-personDrag.startX)>5)personDrag.moved=true;
        if(personDrag.moved){
            const targetHit=hits.find(h=>mx>=h.x1&&mx<=h.x2);
            if(targetHit){
                const dragIdx=A.findIndex(a=>a.id===personDrag.id);
                const targetIdx=A.findIndex(a=>a.id===targetHit.id);
                const cT=(targetHit.x1+targetHit.x2)/2;
                if(dragIdx>=0&&targetIdx>=0&&dragIdx!==targetIdx&&((dragIdx<targetIdx&&mx>cT)||(dragIdx>targetIdx&&mx<cT))){
                    const rects=new Map();
                    $$('.chip',$('#al')).forEach(el=>rects.set(el.dataset.id,el.getBoundingClientRect()));
                    A.splice(targetIdx,0,A.splice(dragIdx,1)[0]);
                    save();
                    chips(rects);
                    draw();
                }
            }
        }
    };

    cv.onpointerup=()=>{
        if(!personDrag)return;
        if(!personDrag.moved){
            ref=ref===personDrag.id?null:personDrag.id;
            chips();draw();
        }
        personDrag=null;
    };

    cv.style.cursor='pointer';

    const onWheelZoom=e=>{
        if(!e.ctrlKey||tab!=='Alturas')return;
        e.preventDefault();
        altZoom=clampZoom(altZoom+(e.deltaY<0?5:-5));
        $('#zSlider').value=altZoom;
        $('#zReset').textContent=altZoom+'%';
        D.cfg.altZoom=altZoom;
        save();
        draw();
    };
    cv.addEventListener('wheel',onWheelZoom,{passive:false});

    const applyBarZoom=val=>{
        altZoom=clampZoom(val);
        $('#zSlider').value=altZoom;
        $('#zReset').textContent=altZoom+'%';
        D.cfg.altZoom=altZoom;
        save();
        draw();
    };

    $('#zSlider').oninput=e=>applyBarZoom(+e.target.value);
    $('#zOut').onclick=()=>applyBarZoom(altZoom-5);
    $('#zIn').onclick=()=>applyBarZoom(altZoom+5);
    $('#zReset').onclick=()=>applyBarZoom(100);

    const add=()=>{
        const v=parseHeightCm($('#ah').value);
        if(!v)return;
        const ex=parseExtraCm($('#ax').value);
        const name=($('#an').value||'').trim()||("Pessoa "+(A.length+1));
        A.push({id:uid(),n:name,cm:v,extraCm:ex,c:pal[A.length%6],gender:$('#ag').value,img:pendingImg});
        pendingImg=null;$('#an').value=$('#ah').value=$('#ax').value='';$('#pickN').textContent='nenhuma';
        save();chips();draw();
    };

    $('#aa').onclick=add;
    $('#ah').onkeydown=$('#ax').onkeydown=e=>{if(e.key=='Enter')add()};
    $('#gr').onchange=e=>{D.cfg.alt=e.target.value;save();go('Alturas')};
    $('#gmgr').onclick=()=>altManager();
    IMListeners.push(()=>{if(tab==='Alturas')draw()});
    chips();
    draw();
    onresize=()=>{if(tab=='Alturas'){lastW=0;lastH=0;draw()}};
}

function altManager(){
    const m=modal(`<h3>Grupos de altura</h3><div id=ml></div><div class=row style="margin-top:10px"><button class=p id=mn>+ Novo grupo</button></div>`);
    const render=()=>{
        $('#ml',m).innerHTML=D.alts.map(x=>`<div class=li><span>${E(x.n)}${x.id==D.cfg.alt?' ✓':''}</span><span><button data-o=${x.id}>Abrir</button> <button data-r=${x.id}>Renomear</button> <button data-x=${x.id}>Excluir</button></span></div>`).join('');
        $$('[data-o]',m).forEach(b=>b.onclick=()=>{D.cfg.alt=b.dataset.o;save();m.close();go('Alturas')});
        $$('[data-r]',m).forEach(b=>b.onclick=async()=>{const g=D.alts.find(x=>x.id==b.dataset.r);const n=await ask('Renomear grupo',g.n);if(n){g.n=n;save();render()}});
        $$('[data-x]',m).forEach(b=>b.onclick=async()=>{
            if(D.alts.length<=1)return alert('Precisa ter pelo menos 1 grupo.');
            if(await askConfirm('Excluir este grupo?')){
                D.alts=D.alts.filter(x=>x.id!=b.dataset.x);
                if(D.cfg.alt==b.dataset.x)D.cfg.alt=D.alts[0].id;
                save();render();
            }
        });
    };
    render();
    $('#mn',m).onclick=async()=>{
        const n=await ask('Novo grupo','Grupo '+(D.alts.length+1));
        if(n){const x={id:uid(),n,list:[]};D.alts.push(x);D.cfg.alt=x.id;save();render()}
    };
}

function pickFromGallery(filter='img'){
    return new Promise(resolve=>{
        const candidates=[];
        D.items.filter(i=>i.t==='foto').forEach(i=>{(i.files||[]).forEach(f=>{
            let ok=false;
            if(filter==='all')ok=['img','kra','video'].includes(f.k)&&(!(f.k==='video')||isPlayableVideo(f));
            else if(filter==='img')ok=['img','kra'].includes(f.k);
            else ok=f.k===filter;
            if(ok)candidates.push({f,item:i});
        })});
        if(!candidates.length){alert('Nenhum arquivo compatível na galeria.');resolve(null);return}
        const m=modal(`<h3>Escolher da galeria</h3><div class="pick-grid">
         ${candidates.map((c,i)=>{
             let src='';
             if(c.f.k==='img')src=srcOf(c.f);
             else if(c.f.k==='kra')src=srcOf(c.f,true);
             const media=src?`<img src="${src}" draggable="false">`:(c.f.k==='video'?`<video src="${srcOf(c.f)}#t=0.1" preload="metadata" muted draggable="false"></video>`:`<div class="ph">${ico(c.f.k)}</div>`);
             return `<div class="pick-item" data-i=${i}>
              ${media}
              <div class=mu style="font-size:12px;margin-top:6px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap" title="${E(c.item.title||c.f.o)}">${E(c.item.title||c.f.o)}</div>
             </div>`;
         }).join('')}
        </div>`);
        let done=false;
        $$('.pick-item',m).forEach(el=>el.onclick=()=>{
            if(done)return;done=true;
            const c=candidates[+el.dataset.i];
            m.onclose=null;m.close();
            resolve(c.f);
        });
        m.onclose=()=>{if(!done){done=true;resolve(null)}};
    });
}

/* ---------- CALCULADORA ---------- */
const IMC_T=[[16,'Magreza grave (grau III)'],[17,'Magreza moderada (grau II)'],[18.5,'Magreza leve (grau I)'],[25,'Peso normal (eutrofia)'],[30,'Sobrepeso (pré-obesidade)'],[35,'Obesidade grau I (leve)'],[40,'Obesidade grau II (severa)'],[50,'Obesidade grau III (mórbida)'],[60,'Superobesidade'],[1e9,'Super-superobesidade']];
function vCalc(m){
    const H=D.cfg.calcHist||[];
    m.innerHTML=`<h2>Calculadora</h2><div class=two style="flex-wrap:wrap;align-items:flex-start">
     <div class=g style="padding:16px;width:320px"><input id=cd style="width:100%;font-size:26px;text-align:right" placeholder="0" autocomplete=off><div id=ck style="display:grid;grid-template-columns:repeat(4,1fr);gap:6px;margin-top:10px"></div>
      <div class=row style="margin-top:8px"><button data-fn=sqrt>√</button><button data-fn=pow>x²</button><button data-fn=sin>sin</button><button data-fn=cos>cos</button><button data-fn=tan>tan</button><button data-fn=log>log</button><button data-fn=ln>ln</button><button data-fn=fact>n!</button></div></div>
     <div class="g grow" style="padding:16px;min-width:280px"><h3>Histórico <button id=chClear style="font-size:11px;padding:2px 8px">limpar</button></h3><div id=ch class=mu></div>
      <h3>Porcentagem</h3><div class=row><input id=p1 style="width:70px" autocomplete=off> % de <input id=p2 style="width:100px" autocomplete=off><b id=pr></b></div>
      <h3>Dividir a conta</h3><div class=row><input id=d1 placeholder="Total" style="width:90px" autocomplete=off><input id=d2 value=2 style="width:60px" autocomplete=off> pessoas <input id=d3 value=10 style="width:60px" autocomplete=off> % gorjeta <b id=dr></b></div>
      <h3>IMC</h3><div class=row><input id=ip placeholder="Peso kg" style="width:90px" autocomplete=off><input id=ih placeholder="Altura cm" style="width:90px" autocomplete=off><b id=imc style="flex-basis:100%"></b></div><details style="margin:4px 0 10px"><summary class=mu style="cursor:pointer">Tabela completa de classificação</summary><table>${IMC_T.map((x,k)=>`<tr><td>${k?IMC_T[k-1][0]:'0'} a ${x[0]>1e8?'∞':x[0]}</td><td>${x[1]}</td></tr>`).join('')}</table><small class=mu>Classificação da OMS. O IMC não distingue músculo de gordura; use como referência, não como diagnóstico.</small></details>
      <h3>Conversor de bases</h3><div class=row><input id=b10 placeholder="Decimal" style="width:110px" autocomplete=off><b id=bout class=mu></b></div>
      <h3>Regra de três</h3><div class=row><input id=r1 placeholder="A" style="width:70px" autocomplete=off> está para <input id=r2 placeholder="B" style="width:70px" autocomplete=off> assim como <input id=r3 placeholder="C" style="width:70px" autocomplete=off> está para <b id=rout>?</b></div>
     </div></div>`;
    const ev=s=>{s=s.replace(/×/g,'*').replace(/÷/g,'/').replace(/−/g,'-').replace(/,/g,'.').replace(/\^/g,'**').replace(/(\d+(?:\.\d+)?)%/g,'($1/100)');if(!/^[\d+\-*/().\s]*$/.test(s))throw 0;return Function('"use strict";return('+s+')')()};
    const fm=v=>String(+v.toFixed(10)).replace('.',',');
    const n=s=>parseFloat(String(s).replace(',','.'))||0;
    const cd=$('#cd');
    const drawHist=()=>{$('#ch').innerHTML=(H.length?H.slice(0,15).map(E).join('<br>'):'—')};
    drawHist();
    const go=()=>{try{const r=fm(ev(cd.value));H.unshift(cd.value+" = "+r);if(H.length>50)H.length=50;D.cfg.calcHist=H;cd.value=r;drawHist();save()}catch(e){cd.style.borderColor='#e5484d';setTimeout(()=>cd.style.borderColor='',600)}};
    $('#chClear').onclick=()=>{D.cfg.calcHist=[];H.length=0;drawHist();save()};
    $('#ck').innerHTML=["C","⌫","(",")","7","8","9","÷","4","5","6","×","1","2","3","−","0",",","%","+"].map(k=>`<button data-k="${k}" style="padding:12px;font-size:16px">${k}</button>`).join('')+`<button class=p id=eq style="grid-column:span 4;padding:12px;font-size:18px">=</button>`;
    $$('#ck [data-k]').forEach(b=>b.onclick=()=>{const k=b.dataset.k;if(k=="C")cd.value="";else if(k=="⌫")cd.value=cd.value.slice(0,-1);else cd.value+=k;cd.focus()});
    $('#eq').onclick=go;cd.onkeydown=e=>{if(e.key=='Enter')go()};cd.focus();
    $$('[data-fn]').forEach(b=>b.onclick=()=>{const f=b.dataset.fn;let v;try{v=ev(cd.value)}catch(e){v=0}
        try{let r;if(f==='sqrt')r=Math.sqrt(v);else if(f==='pow')r=v*v;else if(f==='sin')r=Math.sin(v);else if(f==='cos')r=Math.cos(v);else if(f==='tan')r=Math.tan(v);else if(f==='log')r=Math.log10(v);else if(f==='ln')r=Math.log(v);else if(f==='fact'){r=1;for(let i=2;i<=v;i++)r*=i}
            cd.value=fm(r);H.unshift(`${f}(${v}) = ${fm(r)}`);if(H.length>50)H.length=50;D.cfg.calcHist=H;drawHist();save()}catch(e){}});
    const u1=()=>$('#pr').textContent="= "+fm(n($('#p1').value)*n($('#p2').value)/100);
    const u2=()=>$('#dr').textContent="cada um: "+R.format(n($('#d1').value)*(1+n($('#d3').value)/100)/Math.max(1,n($('#d2').value)));
    const uimc=()=>{const p=n($('#ip').value),h=n($('#ih').value)/100;if(!p||!h){$('#imc').innerHTML='';return}const i=p/(h*h);
      const c=IMC_T.find(x=>i<x[0])[1],lo=18.5*h*h,hi=24.9*h*h;let d='';if(p<lo)d=` · faltam ${fm(+(lo-p).toFixed(1))} kg para o mínimo saudável`;else if(p>hi)d=` · ${fm(+(p-hi).toFixed(1))} kg acima do máximo saudável`;
      $('#imc').innerHTML=`${fm(+i.toFixed(1))} — ${c}<br><small class=mu>Faixa saudável para ${fm(Math.round(h*100))} cm: ${fm(+lo.toFixed(1))} a ${fm(+hi.toFixed(1))} kg${d}</small>`};
    const ub=()=>{const d=+$('#b10').value;if(!Number.isFinite(d)){$('#bout').textContent='';return}$('#bout').textContent='bin: '+d.toString(2)+'  hex: '+d.toString(16).toUpperCase()+'  oct: '+d.toString(8)};
    const ur=()=>{const a=n($('#r1').value),b=n($('#r2').value),c=n($('#r3').value);if(!a){$('#rout').textContent='?';return}$('#rout').textContent=fm(c*b/a)};
    ['p1','p2'].forEach(i=>$('#'+i).oninput=u1);['d1','d2','d3'].forEach(i=>$('#'+i).oninput=u2);
    ['ip','ih'].forEach(i=>$('#'+i).oninput=uimc);$('#b10').oninput=ub;['r1','r2','r3'].forEach(i=>$('#'+i).oninput=ur);
    u1();u2();uimc();ub();ur();
}