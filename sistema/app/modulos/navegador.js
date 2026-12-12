/* NAVEGADOR — espaço "🌐 Navegador" (aparece ao segurar o logo).
   • Cada site abre acoplado dentro da janela do programa, com barra superior para alternar, voltar/recarregar,
     voltar ao programa ou fechar o site.
   • Sessões abertas ficam salvas e são restauradas automaticamente.
   • Layout limpo com setinha (▸/▾) para recolher/expandir cada categoria e "Sem categoria".
   • Drag-and-drop para reordenar categorias e mover sites entre categorias ou para "Sem categoria". */
(() => {
const N = () => {
  D.nav = D.nav || {};
  const n = D.nav;
  n.perfis = n.perfis || [];
  n.cats = n.cats || [];
  n.sites = n.sites || [];
  n.abertas = n.abertas || [];   // [{ siteId, perfilId, url, nome, ic }]
  n.ativa = n.ativa || '';       // "siteId|perfilId" atualmente exibido
  n.collapsed = n.collapsed || {}; // { [catId]: true/false }
  if (!n.perfis.length) n.perfis.push({ id: 'principal', n: 'Principal', ic: '🔐' });
  return n;
};
const perfil = id => N().perfis.find(p => p.id === id) || N().perfis[0];
const rid = () => 'p' + Math.random().toString(36).slice(2, 9);

let _tk = null;
async function tk() {
  if (_tk) return _tk;
  try { if (typeof TK !== 'undefined' && TK) return (_tk = TK); } catch (e) {}
  if (window.TK) return (_tk = window.TK);
  try {
    const t = await (await fetch('/')).text();
    const m = t.match(/[0-9a-f]{32}/);
    if (m) _tk = m[0];
  } catch (e) {}
  return _tk;
}

async function api(a, b) {
  try {
    const t = await tk();
    const r = await fetch('/api/nav/' + a + '?t=' + t, {
      method: 'POST',
      body: JSON.stringify(b || {})
    });
    return await r.json();
  } catch (e) {
    return { ok: false };
  }
}

const fixUrl = u => {
  u = (u || '').trim();
  if (!u) return '';
  if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
  return u;
};
const host = u => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch (e) { return ''; } };
const iconHtml = s => s.ic
  ? `<span class="nvEm">${E(s.ic)}</span>`
  : `<img class="nvFav" src="https://www.google.com/s2/favicons?domain=${E(host(s.url))}&sz=128" onerror="this.replaceWith(Object.assign(document.createElement('span'),{className:'nvEm',textContent:'🌐'}))">`;

const css = document.createElement('style');
css.textContent = `
.nvHead{display:flex;align-items:center;gap:10px;flex-wrap:wrap;margin:6px 0 14px}
.nvHead h2{margin:0;flex:1;font-size:22px}

/* Cabeçalho de seção estilo separador limpo (sem caixa em volta), com setinha e drag-and-drop */
.nvSec{margin:18px 0 6px}
.nvSecBar{display:flex;align-items:center;gap:8px;padding:7px 10px;border-radius:10px;border-bottom:1px solid var(--bd);user-select:none;transition:background .15s,border-color .15s}
.nvSecBar[data-dragcat]{cursor:grab}
.nvSecBar.dragOver{background:color-mix(in srgb,var(--ac) 14%,transparent);border-bottom-color:var(--ac)}
.nvArrow{background:none;border:0;color:var(--mu);cursor:pointer;font-size:13px;padding:2px 4px;line-height:1;border-radius:6px;transition:transform .16s,color .15s}
.nvArrow:hover{color:var(--tx);background:var(--gl)}
.nvArrow.closed{transform:rotate(-90deg)}
.nvSecTitle{display:flex;align-items:center;gap:7px;font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:var(--tx);cursor:pointer;flex:1}
.nvSecCnt{font-size:11px;color:var(--mu);font-weight:500}
.nvSecActs{display:flex;gap:6px;opacity:.75;transition:opacity .15s}
.nvSecBar:hover .nvSecActs{opacity:1}
.nvMiniBtn{padding:3px 8px;font-size:11px;border-radius:7px;border:1px solid var(--bd);background:var(--gl);color:var(--mu);cursor:pointer}
.nvMiniBtn:hover{color:var(--tx);border-color:var(--ac)}

/* Grid e Cards maiores */
.nvGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(235px,1fr));gap:13px;margin:10px 0 14px;padding:4px 2px;border-radius:12px;transition:background .15s,outline-color .15s}
.nvGrid.dragOver{background:color-mix(in srgb,var(--ac) 12%,transparent);outline:2px dashed var(--ac);outline-offset:2px}
.nvCard{position:relative;display:flex;align-items:center;gap:14px;padding:16px 18px;border-radius:15px;border:1px solid var(--bd);background:var(--gl);cursor:pointer;transition:transform .15s,border-color .15s,opacity .15s;min-width:0}
.nvCard[data-s]{cursor:grab}
.nvCard:hover{transform:translateY(-2px);border-color:var(--ac)}

/* arrastar com deslize */
.nvNoSel,.nvNoSel *{user-select:none!important;cursor:grabbing!important}
.nvSorting .nvCard:hover{transform:none}
.nvDrag{box-shadow:0 10px 28px #0007;opacity:.96}
.nvSec.nvDrag{background:var(--bg);border-radius:12px}
.nvTab,.nvCard,.nvSecBar{touch-action:none}
.nvTab{user-select:none;cursor:grab}
.hsDia{position:sticky;top:0;z-index:2;padding:14px 6px 6px;font-size:12px;font-weight:700;letter-spacing:.3px;color:var(--mu);text-transform:capitalize;backdrop-filter:blur(10px);background:color-mix(in srgb,var(--bg,#0f0f14) 78%,transparent)}
.hsI{display:flex;align-items:center;gap:12px;padding:8px 12px;border-radius:10px;cursor:pointer;transition:background .15s}
.hsI:hover{background:var(--gl)}
.hsI img{width:18px;height:18px;border-radius:4px;flex:none}
.hsH{font-size:12px;color:var(--mu);min-width:42px;font-variant-numeric:tabular-nums}
.hsT{flex:1;min-width:0}
.hsT b{display:block;font-weight:500;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hsT small{display:block;color:var(--mu);font-size:11px;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.hsB{opacity:0;border:0;background:transparent;color:var(--mu);border-radius:6px;padding:4px 8px;cursor:pointer;transition:opacity .15s}
.hsI:hover .hsB{opacity:1}
.hsB:hover{background:var(--gl);color:var(--tx)}
.hsMais{display:block;margin:14px auto}
.hsVazio{padding:60px 0;text-align:center;font-size:30px;color:var(--mu);line-height:1.6}
.hsVazio small{font-size:13px}
#nvSideDl,#nvDl{position:relative;overflow:hidden}
#nvSideDl.baixando::after,#nvDl.baixando::after{content:'';position:absolute;inset:0;pointer-events:none;background:linear-gradient(105deg,transparent 38%,rgba(255,255,255,.2) 50%,transparent 62%);transform:translateX(-130%);animation:nvsheen 2.8s ease-in-out infinite}
@keyframes nvsheen{0%{transform:translateX(-130%)}60%,100%{transform:translateX(130%)}}
.nvBadge{margin-left:auto;min-width:16px;height:16px;border-radius:8px;background:var(--ac);color:#000;font:700 10px/16px system-ui;text-align:center;padding:0 4px;box-sizing:border-box}
.nvBadge.err{background:#ff5a5a;color:#fff}
.nvCard img,.nvTab img{-webkit-user-drag:none;user-select:none;pointer-events:none}
/* menu lateral oculto: a área do site passa a ocupar a janela inteira */
body.nv-embedded.nv-full #main{position:fixed!important;inset:0!important;width:auto!important;height:auto!important;max-width:none!important;margin:0!important;border-radius:0!important;z-index:60;background:var(--bg,#0b0f0d)}
body.nv-embedded #main{view-transition-name:nvmain}
.nvTopBar{position:relative}
@keyframes nvspin{to{transform:rotate(360deg)}}
.nvSpin .nvRelIc{animation:nvspin .8s linear infinite}
@keyframes nvld{0%{left:-30%}100%{left:100%}}
#nvRel{position:relative}
#nvRel.carr:hover .nvRelIc{display:none}
#nvRel.carr:hover::after{content:'✕';font-size:14px}
#nvRel.carr:hover{border-color:#ff7b7b;color:#ff7b7b}
.nvRelIc{display:inline-block}
#nvLoad{position:absolute;bottom:0;left:-30%;width:30%;height:2px;background:var(--ac);display:none;animation:nvld 1s ease-in-out infinite}
.nvTopBar.carregando #nvLoad{display:block}
::view-transition-group(nvmain),::view-transition-group(root){animation-duration:.32s;animation-timing-function:cubic-bezier(.22,.8,.2,1)}
.nvCard .nvIcBox{width:46px;height:46px;border-radius:12px;background:color-mix(in srgb,var(--bg) 60%,var(--gl));border:1px solid var(--bd);display:grid;place-items:center;flex:none}
.nvEm{font-size:27px;line-height:1}
.nvFav{width:30px;height:30px;border-radius:7px;object-fit:contain}
.nvCard .t{min-width:0;flex:1}
.nvCard b{display:block;font-size:15px;font-weight:600;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;margin-bottom:3px}
.nvCard small{display:block;color:var(--mu);font-size:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nvCard.on{border-color:#3ddc97;box-shadow:0 0 0 1px #3ddc9755 inset}
.nvDot{width:8px;height:8px;border-radius:50%;background:#3ddc97;flex:none}
.nvNew{justify-content:center;border-style:dashed;color:var(--mu);min-height:78px}
.nvNew:hover{color:var(--ac)}

.nvForm label{display:block;margin:10px 0 4px;color:var(--mu);font-size:12px}
.nvForm input,.nvForm select{width:100%;box-sizing:border-box}

/* Visualizador acoplado dentro da mesma janela */
body.nv-embedded #main{padding:0!important;overflow:hidden!important;display:flex;flex-direction:column}
.nvTopBar{height:46px;flex:none;display:flex;align-items:center;gap:6px;padding:0 12px;background:color-mix(in srgb,var(--bg) 92%,#000);border-bottom:1px solid var(--bd);user-select:none;z-index:20}
.nvBackBtn{display:flex;align-items:center;gap:6px;padding:6px 11px;border-radius:9px;border:1px solid var(--bd);background:var(--gl);color:var(--tx);font-size:12px;font-weight:600;cursor:pointer;flex:none}
.nvBackBtn:hover{border-color:var(--ac);color:var(--ac)}
.nvNavBtns{display:flex;gap:3px;flex:none}
.nvNavBtns button{width:30px;height:30px;padding:0;border-radius:8px;border:1px solid var(--bd);background:var(--gl);color:var(--tx);cursor:pointer;display:grid;place-items:center;font-size:13px}
.nvNavBtns button:hover{border-color:var(--ac)}
.nvTabs{display:flex;align-items:center;gap:4px;flex:1;min-width:0;overflow:hidden;padding:2px 4px}
.nvTab{display:flex;align-items:center;gap:7px;padding:5px 10px;border-radius:9px;border:1px solid var(--bd);background:var(--gl);color:var(--mu);font-size:12px;cursor:pointer;flex:0 1 190px;min-width:34px;box-sizing:border-box;container-type:inline-size;overflow:hidden}
.nvTab.on{flex-shrink:.35;min-width:70px}
@container (max-width:96px){.nvTab span.nm{display:none}}
@container (max-width:64px){.nvTab .x{display:none}}
.nvTab:hover{color:var(--tx)}
.nvTab.on{border-color:var(--ac);background:color-mix(in srgb,var(--ac) 14%,var(--gl));color:var(--tx);font-weight:600}
.nvTab img{width:15px;height:15px;border-radius:4px;flex:none}
.nvTab span.nm{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.nvTab .x{margin-left:2px;opacity:.65;font-size:12px;padding:0 3px;border-radius:4px}
.nvTab .x:hover{opacity:1;background:#ff5a5a33;color:#ff7b7b}
.nvCloseCur{display:flex;align-items:center;gap:5px;padding:6px 11px;border-radius:9px;border:1px solid #ff5f5f55;background:#ff5f5f1a;color:#ff8a8a;font-size:12px;font-weight:600;cursor:pointer;flex:none}
.nvCloseCur:hover{background:#ff5f5f33;color:#fff}
.nvStage{flex:1;position:relative;background:#0f1115;display:grid;place-items:center;color:var(--mu);font-size:13px}

.nvMiniBar{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:9px 13px;margin:0 0 12px;border-radius:12px;border:1px solid color-mix(in srgb,var(--ac) 40%,var(--bd));background:color-mix(in srgb,var(--ac) 9%,var(--gl))}
.nvMiniChip{display:flex;align-items:center;gap:6px;padding:5px 10px;border-radius:9px;border:1px solid var(--bd);background:var(--bg);color:var(--tx);font-size:12px;cursor:pointer}
.nvMiniChip:hover{border-color:var(--ac)}
.nvMiniChip img{width:14px;height:14px;border-radius:3px}
`;
document.head.append(css);

let aberto = [];
let poll = null;
let ro = null;
let MOUNT = null;
let TABV = 'sites';
let _restored = false;
let _dragSiteId = null;
let _dragCatId = null;

const keyOf = (siteId, perfilId) => `${siteId}|${perfilId}`;
const estaAberto = s => aberto.includes(keyOf(s.id, s.perfil)) || N().abertas.some(a => a.siteId === s.id && a.perfilId === s.perfil);

function getStageRect() {
  const stg = document.getElementById('nvStage');
  if (!stg) return { x: 220, y: 46, w: Math.max(400, window.innerWidth - 220), h: Math.max(300, window.innerHeight - 46) };
  const r = stg.getBoundingClientRect();
  return {
    x: Math.round(r.left),
    y: Math.round(r.top),
    w: Math.max(100, Math.round(r.width)),
    h: Math.max(100, Math.round(r.height))
  };
}

let _animSync = false;
function rotuloFull() {
  const b = document.getElementById('nvFull');
  if (!b) return;
  b.textContent = N().full ? '☰' : '⛶';
  b.title = N().full ? 'Mostrar o menu lateral' : 'Ocultar o menu lateral (mais espaço para o site)';
}
async function alternarMenu(forcar) {
  const nn = N(), novo = forcar === undefined ? !nn.full : !!forcar;
  if (novo === !!nn.full) return;
  const trocar = () => {
    nn.full = novo;
    if (forcar === undefined) save();
    document.body.classList.toggle('nv-full', novo);
    rotuloFull();
  };
  if (!document.startViewTransition) {
    trocar();
    [0, 60, 250].forEach(t => setTimeout(() => { if (N().ativa) syncEmbed(N().ativa); }, t));
    return;
  }
  // O menu desliza com animação e o site acompanha: o movimento do site é calculado na própria
  // janela dele (60 quadros), em vez de uma mensagem a cada quadro.
  _animSync = true;
  try { await document.startViewTransition(trocar).updateCallbackDone; } catch (e) { trocar(); }
  const k = N().ativa;
  if (k) api('sync', { active: k, rect: getStageRect(), anim: 320 });
  setTimeout(() => { _animSync = false; if (N().ativa) syncEmbed(N().ativa); }, 380);
}
async function syncEmbed(activeKey) {
  if (_animSync) return;   // durante a animação do menu quem move o site é a própria animação
  const rect = getStageRect();
  const r = await api('sync', { active: activeKey || '', rect });
  if (r.ok && Array.isArray(r.abertos)) aberto = r.abertos;
}

let _relAte = 0, _fsAuto = false, _fsMenu = false, _dlErroNovo = false;

// ---- botão "Downloads": número de downloads em andamento, "!" se algum falhou e brilho suave ----
function estadoDownloads() {
  let ativos = 0;
  Object.values(_info).forEach(i => (i.dl || []).forEach(d => { if (d.estado === 'baixando') ativos++; }));
  return { ativos, erro: _dlErroNovo };
}
function marcarDownloads() {
  const { ativos, erro } = estadoDownloads();
  document.querySelectorAll('#nvSideDl, #nvDl').forEach(el => {
    el.classList.toggle('baixando', ativos > 0);
    let b = el.querySelector('.nvBadge');
    if (!ativos && !erro) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('span'); b.className = 'nvBadge'; el.append(b); }
    b.textContent = ativos ? String(ativos) : '!';
    b.classList.toggle('err', !ativos && erro);
    b.title = ativos ? ativos + ' download(s) em andamento' : 'Um download falhou';
  });
}

setInterval(() => {
  try {
    marcarDownloads();
    if (MOUNT && document.body.contains(MOUNT) && TABV === 'perfis') atualizar();   // mantém o número/brilho do Downloads em dia
  } catch (e) {}
}, 800);
function sairTelaCheia() {
  if (!_fsAuto) return;
  _fsAuto = false;
  api('app_fs', { on: false });
  if (_fsMenu) alternarMenu(false);
  _fsMenu = false;
}
let _info = {}, _redesenhar = false, _dlVistos = new Set(), _dlInicio = false, _avisoId = {};
async function atualizar() {
  const r = await api('status');
  if (r.ok) {
    const n = N();
    _info = r.info || {};
    let salvar = false;
    n.abertas.forEach(a => {
      const i = _info[keyOf(a.siteId, a.perfilId)];
      if (!i || !/^https?:/.test(i.url)) return;
      if (a.url !== i.url) { a.url = i.url; salvar = true; }
      if (a.siteId.startsWith('t_') && i.title && a.nome !== i.title) { a.nome = i.title; salvar = _redesenhar = true; }
    });
    (r.novas || []).forEach(t => {
      const pid = t.de.split('|')[1], sid = 't_' + rid();
      n.abertas.push({ siteId: sid, perfilId: pid, url: t.url, nome: host(t.url), ic: '' });
      if (!t.fundo) n.ativa = keyOf(sid, pid);
      salvar = _redesenhar = true;
    });
    Object.entries(_info).forEach(([k, i]) => {
      (i.dl || []).forEach(d => {
        const id = k + d.nome;
        if (d.estado !== 'baixando' && !_dlVistos.has(id)) {
          _dlVistos.add(id);
          if (d.estado === 'erro') _dlErroNovo = true;
          if (_dlInicio) toast(d.estado === 'ok' ? '⬇ Salvo em: ' + (d.caminho || d.nome) : '⚠ Download falhou: ' + d.nome);
        }
      });
      if (i.aviso && i.aviso.id !== _avisoId[k]) {
        if (_avisoId[k] !== undefined || Date.now() / 1000 - i.aviso.id < 10) toast(i.aviso.txt);
        _avisoId[k] = i.aviso.id;
      }
    });
    _dlInicio = true;
    (r.atalhos || []).forEach(t => atalho(t.k, t.de));
    if (salvar) save();
    const novo = (r.abertos || []).join(',');
    if (novo !== aberto.join(',')) {
      aberto = r.abertos;
      return true;
    }
  }
  return false;
}

const _abrindo = {};
function garantir(k) {
  return _abrindo[k] || (_abrindo[k] = (async () => {
    await atualizar();
    const item = N().abertas.find(a => keyOf(a.siteId, a.perfilId) === k);
    if (!item || aberto.includes(k)) return { ok: true };
    const p = perfil(item.perfilId);
    const r = await api('open', { perfil: p.id, url: item.url, titulo: item.nome + ' · ' + p.n, site: item.siteId, rect: getStageRect() });
    await atualizar();
    return r;
  })().finally(() => delete _abrindo[k]));
}

const _aqueceu = {};
function aquecer() {      // deixa uma janela já iniciada esperando: o próximo site abre bem mais rápido
  const n = N(), pid = (n.ativa || '').split('|')[1] || (n.perfis[0] || {}).id;
  if (pid && !_aqueceu[pid]) { _aqueceu[pid] = true; api('aquecer', { perfil: pid }); }
}
async function restaurarSessoesSalvas() {
  aquecer();
  if (_restored) return;
  _restored = true;
  const n = N();
  if (!n.abertas.length) return;
  // só o site ativo é aberto agora; os outros abrem quando a aba for clicada (mais leve)
  if (n.ativa) await garantir(n.ativa);
  if (n.ativa && MOUNT && document.body.contains(MOUNT) && TABV === 'sites') {
    rerender();
  }
}

async function abrir(s, perfilId) {
  const n = N();
  const p = perfil(perfilId || s.perfil);
  const siteId = perfilId && perfilId !== s.perfil ? `${s.id}_${p.id.slice(0, 8)}` : s.id;
  const k = keyOf(siteId, p.id);

  if (!n.abertas.some(x => x.siteId === siteId && x.perfilId === p.id)) {
    n.abertas.push({ siteId, perfilId: p.id, url: s.url, nome: s.n, ic: s.ic || '' });
  }
  n.ativa = k;
  save();

  TABV = 'sites';
  rerender();

  const r = await garantir(k);
  if (!r.ok) {
    toast('Não consegui abrir o site (veja dados/log.txt)');
    return;
  }
  await syncEmbed(k);
}

async function minimizarSite() {
  const n = N();
  n.ativa = '';
  save();
  await syncEmbed('');
  rerender();
}

async function fecharSite(k) {
  const n = N();
  const [sid, pid] = k.split('|');
  const fechado = n.abertas.find(x => x.siteId === sid && x.perfilId === pid);
  if (fechado) n.fechadas = (n.fechadas || []).concat([fechado]).slice(-15);
  n.abertas = n.abertas.filter(x => !(x.siteId === sid && x.perfilId === pid));
  if (n.ativa === k) {
    const prox = n.abertas[n.abertas.length - 1];
    n.ativa = prox ? keyOf(prox.siteId, prox.perfilId) : '';
  }
  save();
  await api('close_one', { key: k });
  await syncEmbed(n.ativa);
  rerender();
}

function unmount() {
  sairTelaCheia();
  document.body.classList.remove('nv-embedded', 'nv-full');
  if (ro) { try { ro.disconnect(); } catch (e) {} ro = null; }
  clearInterval(poll);
  api('sync', { active: '', rect: getStageRect() });
}

const rerender = () => {
  if (MOUNT && document.body.contains(MOUNT)) mount(MOUNT, TABV);
};

function mount(m, tab) {
  MOUNT = m;
  TABV = tab;
  clearInterval(poll);
  if (ro) { try { ro.disconnect(); } catch (e) {} ro = null; }

  restaurarSessoesSalvas();

  const n = N();
  if (tab === 'perfis') {
    document.body.classList.remove('nv-embedded');
    syncEmbed('');
    return vPerfis(m);
  }

  if (tab === 'downloads' || tab === 'ext' || tab === 'historico') {
    document.body.classList.remove('nv-embedded');
    syncEmbed('');
    return tab === 'ext' ? vExt(m) : tab === 'historico' ? vHistorico(m) : vDownloads(m);
  }

  if (n.ativa && n.abertas.some(a => keyOf(a.siteId, a.perfilId) === n.ativa)) {
    vEmbutido(m);
  } else {
    document.body.classList.remove('nv-embedded');
    syncEmbed('');
    vSites(m);
  }

  poll = setInterval(async () => {
    if (!MOUNT || !document.body.contains(MOUNT)) {
      unmount();
      return;
    }
    const mudou = await atualizar();
    const campo = document.getElementById('nvUrl'), i = _info[N().ativa];
    const digitando = campo && document.activeElement === campo;
    if ((_redesenhar && !digitando) || (mudou && !N().ativa)) { _redesenhar = false; rerender(); return; }
    if (i) {
      const carregando = !!i.carregando || Date.now() < _relAte;
      const rel = document.getElementById('nvRel');
      if (rel) { rel.classList.toggle('nvSpin', carregando); rel.classList.toggle('carr', carregando); }
      const barra = document.querySelector('.nvTopBar');
      if (barra) barra.classList.toggle('carregando', carregando);
      if (i.fs && !_fsAuto) { _fsAuto = true; _fsMenu = !N().full; api('app_fs', { on: true }); if (_fsMenu) alternarMenu(true); }
      else if (!i.fs && _fsAuto) { sairTelaCheia(); }
    } else if (_fsAuto) sairTelaCheia();
    if (campo && i) {
      if (!digitando) campo.value = i.url;
      const b = document.getElementById('nvPip');
      b.style.borderColor = i.video ? '#3ddc97' : '';
      b.title = i.pip ? 'Fechar o pop-up e voltar o vídeo ao site' : i.video ? 'Vídeo tocando: abrir em pop-up' : 'Vídeo em pop-up';
      b.style.borderColor = i.pip ? '#ffb454' : i.video ? '#3ddc97' : '';
    }
  }, 500);
}

/* ---------- VISUALIZADOR ACOPLADO ---------- */
function vEmbutido(m) {
  const n = N();
  document.body.classList.add('nv-embedded');

  m.innerHTML = `
    <div class="nvTopBar">
      <button class="nvBackBtn" id="nvFull" style="padding:6px 10px"></button>
      <button class="nvBackBtn" id="nvVoltarProg" title="Voltar para a lista de sites (mantém o site aberto em segundo plano)">← Sites</button>
      <div class="nvNavBtns">
        <button id="nvBack" title="Voltar página">◀</button>
        <button id="nvFwd" title="Avançar página">▶</button>
        <button id="nvRel" title="Recarregar"><span class="nvRelIc">↻</span></button>
      </div>
      <div class="nvTabs">
        ${n.abertas.map(a => {
          const k = keyOf(a.siteId, a.perfilId);
          const p = perfil(a.perfilId);
          const on = k === n.ativa;
          return `<div class="nvTab ${on ? 'on' : ''}" data-k="${E(k)}" title="${E(a.nome)} (${E(p.n)})">
            ${a.ic ? `<span>${E(a.ic)}</span>` : `<img src="https://www.google.com/s2/favicons?domain=${E(host(a.url))}&sz=64" onerror="this.style.display='none'">`}
            <span class="nm">${E(a.nome)}</span>
            <span class="x" data-x="${E(k)}" title="Fechar site">✕</span>
          </div>`;
        }).join('')}
      </div>
      <input id="nvUrl" value="${E((_info[n.ativa] || {}).url || '')}" placeholder="Digite um endereço + Enter" autocomplete="off" style="width:210px;min-width:90px">
      <div class="nvNavBtns">
        <button id="nvCopy" title="Copiar o link da página atual">🔗</button>
        <button id="nvPip" title="Vídeo em pop-up">🪟</button>
      </div>
      <i id="nvLoad"></i>
      <button class="nvCloseCur" id="nvFecharAtual" title="Fechar este site e voltar ao programa">✕ Fechar site</button>
    </div>
    <div class="nvStage" id="nvStage">Carregando página…</div>
  `;

  // Ocultar / mostrar o menu lateral (a área do site ocupa a janela toda)
  document.body.classList.toggle('nv-full', !!n.full);
  const btnF = $('#nvFull', m);
  rotuloFull();
  btnF.onclick = () => alternarMenu();

  $('#nvVoltarProg', m).onclick = () => minimizarSite();
  $('#nvFecharAtual', m).onclick = () => fecharSite(n.ativa);
  const segurar = (el, acao) => {          // clique = voltar/avançar; segurar = lista do histórico da aba
    let t = null, longo = false;
    el.onmousedown = e => { longo = false; t = setTimeout(() => { longo = true; menuPilha(e.clientX, e.clientY); }, 450); };
    el.onmouseup = el.onmouseleave = () => clearTimeout(t);
    el.onclick = () => { if (!longo) api('cmd', { key: N().ativa, cmd: acao }); };
  };
  segurar($('#nvBack', m), 'back');
  segurar($('#nvFwd', m), 'forward');
  $('#nvRel', m).onclick = () => {
    const b = $('#nvRel', m);
    if (b.classList.contains('carr')) {            // está carregando: clicar cancela
      _relAte = 0;
      b.classList.remove('carr', 'nvSpin');
      document.querySelector('.nvTopBar')?.classList.remove('carregando');
      api('cmd', { key: n.ativa, cmd: 'stop' });
      return;
    }
    _relAte = Date.now() + 700;
    b.classList.add('nvSpin', 'carr');
    api('cmd', { key: n.ativa, cmd: 'reload' });
  };

  $('#nvUrl', m).onkeydown = e => {
    const u = fixUrl(e.target.value);
    if (e.key === 'Enter' && u) api('cmd', { key: n.ativa, cmd: 'url:' + u });
  };
  $('#nvCopy', m).onclick = async () => {
    const r = await api('cmd', { key: n.ativa, cmd: 'copy' });
    toast(r.ok ? 'Link copiado' : 'Não consegui copiar o link');
  };
  $('#nvPip', m).onclick = () => api('cmd', { key: n.ativa, cmd: 'pip' });

  $$('.nvTab', m).forEach(el => {
    el.onauxclick = e => { if (e.button === 1) { e.preventDefault(); fecharSite(el.dataset.k); } };   // roda do mouse fecha
    el.onclick = e => {
      if (e.target.dataset.x) return;
      const k = el.dataset.k;
      if (k === n.ativa) return;
      n.ativa = k;
      save();
      rerender();
    };
  });
  $$('.nvTab .x', m).forEach(btn => {
    btn.onclick = e => {
      e.stopPropagation();
      fecharSite(btn.dataset.x);
    };
  });

  // Arrastar as abas para trocar de posição
  arrastavel($('.nvTabs', m), {
    key: 'abas', item: '.nvTab', ignore: '.x', axis: 'x',
    aoSoltar: els => {
      const ks = els.map(e => e.dataset.k);
      n.abertas.sort((a, b) => ks.indexOf(keyOf(a.siteId, a.perfilId)) - ks.indexOf(keyOf(b.siteId, b.perfilId)));
      save();
      rerender();
    }
  });

  const stg = $('#nvStage', m);
  ro = new ResizeObserver(() => {
    if (N().ativa) syncEmbed(N().ativa);
  });
  ro.observe(stg);

  requestAnimationFrame(async () => {
    const k = n.ativa;
    await garantir(k);
    if (N().ativa === k && document.body.classList.contains('nv-embedded')) syncEmbed(k);
  });
}


/* ---------- ARRASTAR COM DESLIZE ----------
   Segura e arrasta: os outros itens deslizam sozinhos para abrir espaço, e ao soltar
   o item encaixa suavemente no lugar. axis: 'x' (abas), 'y' (blocos) ou 'grid' (cards). */
function arrastavel(box, o) {
  const ax = o.axis || 'grid';
  const chave = '_arr_' + (o.key || o.item);
  if (box[chave]) box.removeEventListener('pointerdown', box[chave]);   // não acumula ao redesenhar

  const aoApertar = ev => {
    if (ev.button !== 0) return;
    if (o.ignore && ev.target.closest(o.ignore)) return;
    const it = ev.target.closest(o.item);
    if (!it || !box.contains(it)) return;
    if (o.handle && !ev.target.closest(o.handle)) return;

    const sx = ev.clientX, sy = ev.clientY;
    let d = null, last = ev, raf = 0;

    // elemento que rola (para rolar sozinho quando o item chega perto da borda)
    let sc = it.parentElement;
    while (sc && sc !== document.body && sc !== document.documentElement) {
      const cs = getComputedStyle(sc);
      const ov = ax === 'x' ? cs.overflowX : cs.overflowY;
      const cabe = ax === 'x' ? sc.scrollWidth > sc.clientWidth + 1 : sc.scrollHeight > sc.clientHeight + 1;
      if (/(auto|scroll)/.test(ov) && cabe) break;
      sc = sc.parentElement;
    }
    if (!sc || sc === document.body || sc === document.documentElement) sc = null;
    const sl0 = sc ? sc.scrollLeft : 0, st0 = sc ? sc.scrollTop : 0;

    const slots = ord => {
      const R = d.rects, out = [];
      if (ax === 'grid') { ord.forEach((_, k) => out.push({ l: R[k].l, t: R[k].t })); return out; }
      let pos = ax === 'x' ? R[0].l : R[0].t;
      ord.forEach((idx, k) => {
        out.push(ax === 'x' ? { l: pos, t: R[idx].t } : { l: R[idx].l, t: pos });
        const tam = ax === 'x' ? R[idx].w : R[idx].h;
        const gap = k + 1 < R.length
          ? (ax === 'x' ? R[k + 1].l - (R[k].l + R[k].w) : R[k + 1].t - (R[k].t + R[k].h)) : 0;
        pos += tam + gap;
      });
      return out;
    };

    const iniciar = () => {
      const els = [...box.querySelectorAll(o.item)].filter(x => !o.mesmo || o.mesmo(x, it));
      const from = els.indexOf(it);
      if (from < 0) return false;
      const rects = els.map(x => { const r = x.getBoundingClientRect(); return { l: r.left, t: r.top, w: r.width, h: r.height }; });
      d = { els, from, to: from, rects, ext: null, ord: els.map((_, i) => i) };
      box.classList.add('nvSorting');
      document.body.classList.add('nvNoSel');
      els.forEach(x => {
        x.style.transition = x === it ? 'none' : 'transform .2s cubic-bezier(.2,.8,.2,1)';
        x.style.transform = 'translate(0px,0px)';
      });
      it.classList.add('nvDrag');
      it.style.pointerEvents = 'none';
      it.style.zIndex = 50;
      if (getComputedStyle(it).position === 'static') it.style.position = 'relative';
      d.engole = e => { e.stopPropagation(); e.preventDefault(); };      // o clique depois de soltar não conta
      window.addEventListener('click', d.engole, true);
      return true;
    };

    const aplicar = () => {
      if (!d) return;
      const dx = last.clientX - sx + (sc ? sc.scrollLeft - sl0 : 0);
      const dy = last.clientY - sy + (sc ? sc.scrollTop - st0 : 0);
      const tx = ax === 'y' ? 0 : dx, ty = ax === 'x' ? 0 : dy;
      it.style.transform = `translate(${tx}px,${ty}px)`;

      d.ext = o.externo ? o.externo(last, it) : null;
      if (o.marcar) o.marcar(d.ext);

      const outros = d.els.map((_, i) => i).filter(i => i !== d.from);
      let ord;
      if (d.ext) {
        ord = d.els.map((_, i) => i);           // soltando em outro lugar: todos ficam parados
        d.to = d.from;
      } else {
        const r = d.rects[d.from];
        const cx = r.l + r.w / 2 + tx, cy = r.t + r.h / 2 + ty;
        let melhor = d.from, md = Infinity;
        for (let t = 0; t < d.els.length; t++) {
          const tmp = outros.slice(); tmp.splice(t, 0, d.from);
          const sl = slots(tmp)[t];
          const dist = Math.hypot(sl.l + r.w / 2 - cx, sl.t + r.h / 2 - cy);
          if (dist < md) { md = dist; melhor = t; }
        }
        d.to = melhor;
        ord = outros.slice(); ord.splice(melhor, 0, d.from);
      }
      d.ord = ord;
      const S = slots(ord);
      ord.forEach((idx, k) => {
        if (idx === d.from) return;
        const r = d.rects[idx];
        d.els[idx].style.transform = `translate(${Math.round(S[k].l - r.l)}px,${Math.round(S[k].t - r.t)}px)`;
      });
    };

    const rolar = () => {
      raf = 0;
      if (!d || !sc) return;
      const r = sc.getBoundingClientRect(), M = 50, V = 14;
      let ddx = 0, ddy = 0;
      if (ax !== 'x') { if (last.clientY < r.top + M) ddy = -V; else if (last.clientY > r.bottom - M) ddy = V; }
      if (ax !== 'y') { if (last.clientX < r.left + M) ddx = -V; else if (last.clientX > r.right - M) ddx = V; }
      if (ddx || ddy) { sc.scrollLeft += ddx; sc.scrollTop += ddy; aplicar(); raf = requestAnimationFrame(rolar); }
    };

    const restaurar = () => {
      if (!d) return;
      d.els.forEach(x => {
        x.style.transition = ''; x.style.transform = ''; x.style.zIndex = '';
        x.style.pointerEvents = ''; x.style.position = ''; x.classList.remove('nvDrag');
      });
      box.classList.remove('nvSorting');
      if (o.marcar) o.marcar(null);
    };

    const limpar = () => {
      window.removeEventListener('pointermove', mover);
      window.removeEventListener('pointerup', soltar);
      window.removeEventListener('pointercancel', cancelar);
      if (raf) cancelAnimationFrame(raf);
      document.body.classList.remove('nvNoSel');
    };

    function mover(e) {
      last = e;
      if (!d) {
        if (Math.hypot(e.clientX - sx, e.clientY - sy) < 6) return;
        if (!iniciar()) { limpar(); return; }
      }
      e.preventDefault();
      aplicar();
      if (!raf && sc) raf = requestAnimationFrame(rolar);
    }

    function cancelar() {
      limpar();
      if (!d) return;
      const dd = d;
      setTimeout(() => window.removeEventListener('click', dd.engole, true), 60);
      restaurar();
    }

    function soltar(e) {
      last = e;
      limpar();
      if (!d) return;
      const dd = d;
      setTimeout(() => window.removeEventListener('click', dd.engole, true), 60);
      const ease = 'transform .18s cubic-bezier(.2,.8,.2,1)';
      if (dd.ext) {                       // soltou sobre outro lugar (ex.: outra categoria)
        restaurar();
        if (o.aoSoltarFora) o.aoSoltarFora(it, dd.ext);
        return;
      }
      if (dd.to === dd.from) {            // não mudou de posição: volta suave
        it.style.transition = ease;
        it.style.transform = 'translate(0px,0px)';
        setTimeout(restaurar, 200);
        return;
      }
      const S = slots(dd.ord), r = dd.rects[dd.from], k = dd.ord.indexOf(dd.from);
      it.style.transition = ease;         // desliza até o lugar final e só então grava
      it.style.transform = `translate(${Math.round(S[k].l - r.l)}px,${Math.round(S[k].t - r.t)}px)`;
      setTimeout(() => {
        const novos = dd.ord.map(i => dd.els[i]);
        restaurar();
        o.aoSoltar(novos);
      }, 200);
    }

    window.addEventListener('pointermove', mover, { passive: false });
    window.addEventListener('pointerup', soltar);
    window.addEventListener('pointercancel', cancelar);
  };

  box[chave] = aoApertar;
  box.addEventListener('pointerdown', aoApertar);
}

/* ---------- LISTA DE SITES COM SETINHAS E DRAG-AND-DROP ---------- */
function cardSite(s) {
  const p = perfil(s.perfil);
  const on = estaAberto(s);
  return `<div class="nvCard ${on ? 'on' : ''}" data-s="${s.id}">
    <div class="nvIcBox">${iconHtml(s)}</div>
    <div class="t">
      <b>${E(s.n)}</b>
      <small>${E(p.ic || '')} ${E(p.n)} · ${E(host(s.url))}</small>
    </div>
    ${on ? '<span class="nvDot" title="Aberto"></span>' : ''}
    ${s.fav ? '<span title="Favorito">⭐</span>' : ''}
  </div>`;
}

function vSites(m) {
  const n = N();
  const fav = n.sites.filter(s => s.fav);
  const semCat = n.sites.filter(s => !s.cat || !n.cats.some(c => c.id === s.cat));

  const miniAbertos = n.abertas.length ? `
    <div class="nvMiniBar">
      <span style="font-size:12px;font-weight:600;color:var(--ac)">🟢 Abertos:</span>
      ${n.abertas.map(a => {
        const k = keyOf(a.siteId, a.perfilId);
        const p = perfil(a.perfilId);
        return `<div class="nvMiniChip" data-resume="${E(k)}">
          ${a.ic ? `<span>${E(a.ic)}</span>` : `<img src="https://www.google.com/s2/favicons?domain=${E(host(a.url))}&sz=64" onerror="this.style.display='none'">`}
          <b>${E(a.nome)}</b> <span class="mu">(${E(p.n)})</span>
        </div>`;
      }).join('')}
    </div>` : '';

  const renderSecao = ({ secKey, titulo, icone, lista, catObj = null, draggableCat = false, dropCatId = '' }) => {
    const fechado = !!n.collapsed[secKey];
    return `
      <div class="nvSec" data-seckey="${E(secKey)}" ${catObj ? `data-catsec="${catObj.id}"` : ''}>
        <div class="nvSecBar" ${draggableCat ? `data-dragcat="${catObj.id}"` : ''} data-dropcat="${E(dropCatId)}">
          <button type="button" class="nvArrow ${fechado ? 'closed' : ''}" data-toggle="${E(secKey)}" title="${fechado ? 'Expandir' : 'Recolher'}">▾</button>
          <span class="nvSecTitle" data-toggle="${E(secKey)}">
            <span>${E(icone)}</span>
            <span>${E(titulo)}</span>
            <span class="nvSecCnt">(${lista.length})</span>
          </span>
          ${catObj ? `<div class="nvSecActs">
            <button type="button" class="nvMiniBtn" data-addcat="${catObj.id}">＋ Site</button>
            <button type="button" class="nvMiniBtn" data-editcat="${catObj.id}" title="Renomear categoria">✏️</button>
          </div>` : ''}
        </div>
        ${fechado ? '' : `
          <div class="nvGrid" data-dropgrid="${E(dropCatId)}">
            ${lista.map(cardSite).join('')}
            ${catObj ? `<div class="nvCard nvNew" data-addcat="${catObj.id}">＋ Novo site em ${E(titulo)}</div>` : ''}
          </div>
        `}
      </div>`;
  };

  m.innerHTML = `
    <div class="nvHead">
      <h2>🌐 Sites</h2>
      <button id="nvAddS" class="p">＋ Site</button>
      <button id="nvAddC">＋ Categoria</button>
    </div>
    ${miniAbertos}
    ${fav.length ? renderSecao({ secKey: '_fav', titulo: 'Favoritos', icone: '⭐', lista: fav }) : ''}
    ${n.cats.map(c => renderSecao({
      secKey: c.id,
      titulo: c.n,
      icone: c.ic || '📁',
      lista: n.sites.filter(s => s.cat === c.id),
      catObj: c,
      draggableCat: true,
      dropCatId: c.id
    })).join('')}
    ${semCat.length ? renderSecao({
      secKey: '_sem',
      titulo: 'Sem categoria',
      icone: '📂',
      lista: semCat,
      dropCatId: '__none__'
    }) : ''}
    ${!n.sites.length && !n.cats.length ? '<p class="mu">Nada por aqui ainda. Crie um <b>perfil</b> (aba Perfis) se quiser contas separadas, e adicione seu primeiro <b>site</b>.</p>' : ''}
  `;

  $('#nvAddS', m).onclick = () => editarSite(null, '');
  $('#nvAddC', m).onclick = () => editarCat(null);

  $$('[data-resume]', m).forEach(el => {
    el.onclick = () => {
      n.ativa = el.dataset.resume;
      save();
      rerender();
    };
  });

  // Setinha e título para abrir/fechar seção
  $$('[data-toggle]', m).forEach(el => {
    el.onclick = e => {
      e.stopPropagation();
      const k = el.dataset.toggle;
      n.collapsed[k] = !n.collapsed[k];
      save();
      rerender();
    };
  });

  $$('[data-addcat]', m).forEach(el => {
    el.onclick = e => {
      e.stopPropagation();
      editarSite(null, el.dataset.addcat);
    };
  });

  $$('[data-editcat]', m).forEach(el => {
    const ct = n.cats.find(x => x.id === el.dataset.editcat);
    if (ct) el.onclick = e => { e.stopPropagation(); editarCat(ct); };
  });

  // Menu de contexto nas categorias
  $$('[data-dragcat]', m).forEach(bar => {
    const ct = n.cats.find(x => x.id === bar.dataset.dragcat);
    if (!ct) return;
    bar.oncontextmenu = e => {
      e.preventDefault();
      e.stopPropagation();
      ctxMenu(e.clientX, e.clientY, [
        { label: '📝 Renomear categoria', fn: () => editarCat(ct) },
        { label: '＋ Adicionar site aqui', fn: () => editarSite(null, ct.id) },
        {
          label: '🗑️ Excluir categoria',
          fn: async () => {
            if (await askConfirm(`Excluir a categoria "${ct.n}"? Os sites dela ficam sem categoria.`)) {
              n.sites.forEach(s => { if (s.cat === ct.id) s.cat = ''; });
              n.cats = n.cats.filter(x => x.id !== ct.id);
              save();
              rerender();
            }
          }
        }
      ]);
    };

  });

  // Arrastar categorias (segura a barra): as outras deslizam para abrir espaço
  arrastavel(m, {
    key: 'cats', item: '.nvSec[data-catsec]', handle: '.nvSecBar', ignore: 'button,.nvSecActs', axis: 'y',
    aoSoltar: els => {
      const ids = els.map(e => e.dataset.catsec);
      const mapa = new Map(n.cats.map(c => [c.id, c]));
      n.cats = ids.map(id => mapa.get(id)).filter(Boolean).concat(n.cats.filter(c => !ids.includes(c.id)));
      save();
      rerender();
    }
  });

  // Arrastar sites: reordena na própria categoria (com deslize) ou solta em outra categoria
  const marcarAlvo = ext => {
    $$('.dragOver', m).forEach(x => x.classList.remove('dragOver'));
    if (ext) ext.el.classList.add('dragOver');
  };
  $$('.nvGrid[data-dropgrid]', m).forEach(g => arrastavel(g, {
    key: 'cards', item: '.nvCard[data-s]', axis: 'grid',
    externo: (ev, it) => {
      const el = document.elementFromPoint(ev.clientX, ev.clientY);
      const alvo = el && el.closest('[data-dropgrid],[data-dropcat]');
      if (!alvo) return null;
      const cat = alvo.dataset.dropgrid !== undefined ? alvo.dataset.dropgrid : alvo.dataset.dropcat;
      if (!cat || cat === g.dataset.dropgrid) return null;
      return { el: alvo, cat };
    },
    marcar: marcarAlvo,
    aoSoltarFora: (it, ext) => {
      const s = n.sites.find(x => x.id === it.dataset.s);
      if (!s) return;
      const novaCat = ext.cat === '__none__' ? '' : ext.cat;
      if (s.cat !== novaCat) {
        s.cat = novaCat;
        if (novaCat && n.collapsed[novaCat]) n.collapsed[novaCat] = false;
        save();
        rerender();
      }
    },
    aoSoltar: els => {
      const ids = els.map(e => e.dataset.s);
      const conj = new Set(ids);
      const pos = [];
      n.sites.forEach((s, i) => { if (conj.has(s.id)) pos.push(i); });
      const porId = new Map(n.sites.map(s => [s.id, s]));
      pos.forEach((p, k) => { n.sites[p] = porId.get(ids[k]); });
      save();
      rerender();
    }
  }));

  // Cards de sites: clique abre, arrastar move de categoria, botão direito edita/exclui
  $$('[data-s]', m).forEach(c => {
    const s = n.sites.find(x => x.id === c.dataset.s);
    if (!s) return;
    c.onclick = () => abrir(s);

    c.oncontextmenu = e => {
      e.preventDefault();
      e.stopPropagation();
      ctxMenu(e.clientX, e.clientY, [
        ...n.perfis.filter(p => p.id !== s.perfil).map(p => ({
          label: `👤 Abrir como: ${p.ic || ''} ${p.n}`,
          fn: () => abrir(s, p.id)
        })),
        { label: s.fav ? '☆ Tirar dos favoritos' : '⭐ Favoritar', fn: () => { s.fav = !s.fav; save(); rerender(); } },
        { label: '📝 Editar nome / categoria', fn: () => editarSite(s) },
        {
          label: '🗑️ Excluir',
          fn: async () => {
            if (await askConfirm(`Excluir o site "${s.n}"? (O login do perfil não é apagado.)`)) {
              n.sites = n.sites.filter(x => x.id !== s.id);
              save();
              rerender();
            }
          }
        }
      ]);
    };
  });
}

function editarSite(s, catPadrao) {
  const n = N(), novo = !s;
  s = s || { id: uid(), n: '', url: '', ic: '', cat: catPadrao || '', perfil: n.perfis[0].id, fav: false };
  const m = modal(`<h3>${novo ? 'Novo site' : 'Editar site'}</h3><div class="nvForm">
    <label>Nome</label><input id="nsn" value="${E(s.n)}" placeholder="YouTube" autocomplete="off">
    <label>Endereço</label><input id="nsu" value="${E(s.url)}" placeholder="youtube.com" autocomplete="off">
    <label>Emoji (opcional — vazio usa o ícone do site)</label><input id="nsi" value="${E(s.ic || '')}" maxlength="4">
    <label>Categoria</label><select id="nsc"><option value="">— sem categoria —</option>${n.cats.map(c => `<option value="${c.id}" ${c.id === s.cat ? 'selected' : ''}>${E((c.ic || '📁') + ' ' + c.n)}</option>`).join('')}</select>
    <label>Perfil (de onde vem o login)</label><select id="nsp">${n.perfis.map(p => `<option value="${p.id}" ${p.id === s.perfil ? 'selected' : ''}>${E((p.ic || '') + ' ' + p.n)}</option>`).join('')}</select></div>
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="p" id="nsok">Salvar</button></div>`);
  const ok = () => {
    const url = fixUrl($('#nsu', m).value);
    if (!url) return toast('Coloque o endereço');
    s.url = url;
    s.n = $('#nsn', m).value.trim() || host(url) || 'Site';
    s.ic = $('#nsi', m).value.trim();
    s.cat = $('#nsc', m).value;
    s.perfil = $('#nsp', m).value;
    if (novo) n.sites.push(s);
    save();
    m.close();
    rerender();
  };
  $('#nsok', m).onclick = ok;
  $('#nsu', m).onkeydown = $('#nsn', m).onkeydown = e => { if (e.key === 'Enter') ok(); };
  setTimeout(() => $('#nsn', m).focus(), 80);
}

function editarCat(c) {
  const n = N(), novo = !c;
  c = c || { id: uid(), n: '', ic: '📁' };
  const m = modal(`<h3>${novo ? 'Nova categoria' : 'Editar categoria'}</h3><div class="nvForm">
    <label>Nome</label><input id="ncn" value="${E(c.n)}" placeholder="Chatbots" autocomplete="off">
    <label>Emoji</label><input id="nci" value="${E(c.ic || '')}" maxlength="4"></div>
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="p" id="ncok">Salvar</button></div>`);
  const ok = () => {
    const nome = $('#ncn', m).value.trim();
    if (!nome) return;
    c.n = nome;
    c.ic = $('#nci', m).value.trim() || '📁';
    if (novo) n.cats.push(c);
    save();
    m.close();
    rerender();
  };
  $('#ncok', m).onclick = ok;
  $('#ncn', m).onkeydown = e => { if (e.key === 'Enter') ok(); };
  setTimeout(() => $('#ncn', m).focus(), 80);
}

/* ---------- PERFIS ---------- */
function vPerfis(m) {
  const n = N();
  m.innerHTML = `<div class="nvHead"><h2>👤 Perfis</h2><button class="p" id="npNew">＋ Novo perfil</button></div>
   <p class="mu" style="margin:2px 0 12px;font-size:13px">Cada perfil é um navegador separado, com logins próprios. Sites do mesmo perfil compartilham o login (entrou no Google uma vez, vale para YouTube, Gmail…). Para ter duas contas no mesmo site, crie dois perfis e abra o site com cada um (botão direito no site → <i>Abrir como</i>).</p>
   <div class="nvGrid">${n.perfis.map(p => {
     const qs = n.sites.filter(s => s.perfil === p.id).length;
     const on = aberto.filter(k => k.endsWith('|' + p.id)).length;
     return `<div class="nvCard ${on ? 'on' : ''}" data-p="${p.id}">
       <div class="nvIcBox"><span class="nvEm">${E(p.ic || '👤')}</span></div>
       <div class="t"><b>${E(p.n)}</b><small>${qs} site(s)${on ? ' · ' + on + ' aberto(s)' : ''}</small></div>
     </div>`;
   }).join('')}</div>
   <p class="mu" style="font-size:12px">Clique ou botão direito em um perfil: renomear, fechar abertos, apagar logins ou excluir.</p>`;
  $('#npNew', m).onclick = () => editarPerfil(null);
  $$('[data-p]', m).forEach(c => {
    const p = n.perfis.find(x => x.id === c.dataset.p);
    const menu = e => {
      e.preventDefault();
      e.stopPropagation();
      ctxMenu(e.clientX, e.clientY, [
        { label: '📝 Renomear / emoji', fn: () => editarPerfil(p) },
        {
          label: '❎ Fechar sites deste perfil',
          fn: async () => {
            n.abertas = n.abertas.filter(a => a.perfilId !== p.id);
            if (n.ativa && n.ativa.endsWith('|' + p.id)) n.ativa = '';
            save();
            await api('close', { perfil: p.id });
            setTimeout(async () => { await atualizar(); rerender(); }, 400);
          }
        },
        {
          label: '🧹 Apagar logins e dados do perfil',
          fn: async () => {
            if (await askConfirm(`Apagar todos os logins, cookies e cache do perfil "${p.n}"? Os sites continuam salvos.`)) {
              await api('limpar', { perfil: p.id });
              toast('Dados do perfil apagados');
            }
          }
        },
        {
          label: '🗑️ Excluir perfil',
          fn: async () => {
            if (n.perfis.length < 2) return toast('Precisa existir pelo menos um perfil');
            if (!(await askConfirm(`Excluir o perfil "${p.n}" e os logins dele? Os sites dele passam para "${n.perfis.find(x => x.id !== p.id).n}".`))) return;
            await api('limpar', { perfil: p.id });
            const dest = n.perfis.find(x => x.id !== p.id).id;
            n.sites.forEach(s => { if (s.perfil === p.id) s.perfil = dest; });
            n.abertas = n.abertas.filter(a => a.perfilId !== p.id);
            if (n.ativa && n.ativa.endsWith('|' + p.id)) n.ativa = '';
            n.perfis = n.perfis.filter(x => x.id !== p.id);
            save();
            rerender();
          }
        }
      ]);
    };
    c.oncontextmenu = menu;
    c.onclick = e => menu(e);
  });
}

function irPara(tab) {              // usa o menu lateral de verdade (mantém o item destacado)
  const a = document.querySelector(`#nav a[data-v="${tab}"]`);
  if (a) a.click(); else { TABV = tab; rerender(); }
}
function novaAba(url, focar) {
  const n = N();
  const pid = (n.ativa || '').split('|')[1] || (n.perfis[0] || {}).id;
  if (!pid) return toast('Crie um perfil primeiro');
  const sid = 't_' + rid();
  n.abertas.push({ siteId: sid, perfilId: pid, url: url || 'https://www.google.com/', nome: 'Nova aba', ic: '' });
  n.ativa = keyOf(sid, pid);
  save(); irPara('sites');
  if (focar) setTimeout(() => { const c = document.getElementById('nvUrl'); if (c) { c.focus(); c.select(); } }, 400);
}
function abrirUrl(url) {              // clique no histórico: navega na aba atual (ou abre uma nova)
  const n = N();
  if (n.ativa && n.abertas.some(a => keyOf(a.siteId, a.perfilId) === n.ativa)) { api('cmd', { key: n.ativa, cmd: 'url:' + url }); irPara('sites'); }
  else novaAba(url);
}
async function atalho(k, de) {
  if (k === 'origem') {                        // volta ao site de onde o pop-up está tirando o vídeo
    await api('app_show');
    if (de && N().abertas.some(a => keyOf(a.siteId, a.perfilId) === de)) { N().ativa = de; save(); irPara('sites'); }
    return;
  }
  if (!MOUNT || !document.body.contains(MOUNT)) return;
  const n = N();
  const ativos = n.abertas.map(a => keyOf(a.siteId, a.perfilId));
  if (k === 'ctrl+t') {
    novaAba('', true);
  } else if (k === 'ctrl+w') {
    if (n.ativa) fecharSite(n.ativa);
  } else if (k === 'ctrl+shift+t') {
    const a = (n.fechadas || []).pop();
    if (!a) return toast('Nenhuma aba fechada para reabrir');
    if (!n.abertas.some(x => x.siteId === a.siteId && x.perfilId === a.perfilId)) n.abertas.push(a);
    n.ativa = keyOf(a.siteId, a.perfilId);
    save(); irPara('sites');
  } else if ((k === 'ctrl+tab' || k === 'ctrl+shift+tab') && ativos.length > 1) {
    const i = ativos.indexOf(n.ativa), d = k === 'ctrl+tab' ? 1 : -1;
    n.ativa = ativos[(i + d + ativos.length) % ativos.length];
    save(); irPara('sites');
  } else if (k === 'ctrl+l') {
    const c = document.getElementById('nvUrl');
    if (c) { c.focus(); c.select(); }
  } else if (k === 'ctrl+h') irPara('historico');
  else if (k === 'ctrl+j') irPara('downloads');
}
if (!window.__nvKeys) {
  window.__nvKeys = true;
  document.addEventListener('keydown', e => {
    if (!MOUNT || !document.body.contains(MOUNT)) return;
    const k = (e.ctrlKey || e.metaKey ? 'ctrl+' : '') + (e.shiftKey ? 'shift+' : '') + (e.altKey ? 'alt+' : '') + (e.key || '').toLowerCase();
    if (['ctrl+t', 'ctrl+shift+t', 'ctrl+w', 'ctrl+tab', 'ctrl+shift+tab', 'ctrl+l', 'ctrl+h', 'ctrl+j'].includes(k)) {
      e.preventDefault();
      atalho(k);
    }
  }, true);
}

async function menuPilha(x, y) {      // segurar ◀/▶: lista as páginas visitadas nesta aba
  const k = N().ativa, antes = ((_info[k] || {}).pilha || {}).ts || 0;
  await api('cmd', { key: k, cmd: 'pilha' });
  for (let t = 0; t < 12; t++) {
    await new Promise(r => setTimeout(r, 150));
    await atualizar();
    const p = (_info[k] || {}).pilha;
    if (p && p.ts > antes) {
      ctxMenu(x, y, p.entradas.map((e, i) => ({ label: (i === p.atual ? '● ' : '') + (e.t || e.u).slice(0, 60), fn: () => api('cmd', { key: k, cmd: 'irhist:' + e.id }) })).reverse());
      return;
    }
  }
}

async function vHistorico(m) {
  cabecalho(m, '🕘 Histórico', '<input id="hsQ" placeholder="🔎 Buscar no histórico…" autocomplete="off" style="flex:1;max-width:360px"><button id="hsLimpa">🧹 Limpar…</button>');
  m.insertAdjacentHTML('beforeend', '<div id="hsLista"></div>');
  const box = $('#hsLista', m);
  let itens = ((await api('hist_list')).itens || []), limite = 120, vistos = [];
  const diaTxt = ts => {
    const d = new Date(ts * 1000), ini = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const dif = Math.round((ini(new Date()) - ini(d)) / 864e5);
    return dif === 0 ? 'Hoje' : dif === 1 ? 'Ontem' : d.toLocaleDateString('pt-BR', { weekday: 'long', day: 'numeric', month: 'long' });
  };
  const desenhar = () => {
    const q = ($('#hsQ', m).value || '').toLowerCase().trim();
    const lista = itens.filter(i => !q || (i.t || '').toLowerCase().includes(q) || i.u.toLowerCase().includes(q));
    vistos = lista.slice(0, limite);
    let ult = '', html = '';
    vistos.forEach((i, n) => {
      const g = diaTxt(i.ts);
      if (g !== ult) { ult = g; html += `<div class="hsDia">${E(g)}</div>`; }
      html += `<div class="hsI" data-n="${n}"><img src="https://www.google.com/s2/favicons?domain=${E(host(i.u))}&sz=32" onerror="this.style.visibility='hidden'"><span class="hsH">${new Date(i.ts * 1000).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}</span><div class="hsT"><b>${E(i.t || host(i.u))}</b><small>${E(host(i.u))}</small></div><button class="hsB" data-a="nova" title="Abrir em nova aba">↗</button><button class="hsB" data-a="del" title="Remover do histórico">✕</button></div>`;
    });
    if (lista.length > limite) html += `<button id="hsMais" class="hsMais">Mostrar mais (${lista.length - limite})</button>`;
    box.innerHTML = html || '<div class="hsVazio">🕘<br>Nada por aqui ainda.<br><small>As páginas que você visitar aparecem neste lugar.</small></div>';
  };
  box.onclick = async e => {
    if (e.target.id === 'hsMais') { limite += 120; return desenhar(); }
    const row = e.target.closest('.hsI');
    if (!row) return;
    const i = vistos[+row.dataset.n], acao = (e.target.closest('[data-a]') || {}).dataset?.a;
    if (acao === 'del') { await api('hist_del', { u: i.u, ts: i.ts }); itens = itens.filter(x => x !== i); desenhar(); }
    else if (acao === 'nova') novaAba(i.u);
    else abrirUrl(i.u);
  };
  box.onauxclick = e => { const row = e.target.closest('.hsI'); if (row && e.button === 1) { e.preventDefault(); novaAba(vistos[+row.dataset.n].u); } };
  $('#hsQ', m).oninput = () => { limite = 120; desenhar(); };
  $('#hsLimpa', m).onclick = e => {
    const r = e.currentTarget.getBoundingClientRect(), agora = Date.now() / 1000;
    const limpar = (desde, txt) => async () => {
      if (!(await askConfirm(txt))) return;
      await api('hist_limpar', { desde });
      itens = (await api('hist_list')).itens || [];
      desenhar();
    };
    ctxMenu(r.left, r.bottom + 4, [
      { label: 'Última hora', fn: limpar(agora - 3600, 'Apagar o histórico da última hora?') },
      { label: 'Hoje', fn: limpar(new Date().setHours(0, 0, 0, 0) / 1000, 'Apagar o histórico de hoje?') },
      { label: 'Últimos 7 dias', fn: limpar(agora - 7 * 86400, 'Apagar o histórico dos últimos 7 dias?') },
      { label: 'Todo o histórico', fn: limpar(0, 'Apagar TODO o histórico?') }
    ]);
  };
  desenhar();
}

const fmtKb = kb => kb > 1024 ? (kb / 1024).toFixed(1) + ' MB' : kb + ' KB';
const linha = 'display:flex;align-items:center;gap:10px;padding:9px 12px;margin:6px 0;border:1px solid var(--bd);border-radius:10px;background:var(--gl)';

function cabecalho(m, titulo, extra) {
  m.innerHTML = `<div class="nvHead"><h2>${titulo}</h2>${extra || ''}</div>`;
}

async function vDownloads(m) {
  cabecalho(m, '⬇ Downloads', '<button id="dlPasta">📂 Abrir pasta</button>');
  m.insertAdjacentHTML('beforeend', `<p class="mu" style="margin:2px 0 12px;font-size:13px">Os arquivos são salvos onde você escolher (ou na pasta Downloads do computador) e ficam listados aqui.</p><div id="dlLista"></div>`);
  $('#dlPasta', m).onclick = () => api('dl_pasta');
  const box = $('#dlLista', m);
  box.onclick = async e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'del' && !(await askConfirm(b.dataset.e === '1' ? 'Apagar este arquivo do computador?' : 'Tirar da lista?'))) return;
    await api('dl_' + b.dataset.a, { caminho: b.dataset.n });
    desenhar();
  };
  const desenhar = async () => {
    if (!document.body.contains(box)) return;
    await atualizar();
    const r = await api('dl_list');
    const ativos = [], erros = [];
    Object.values(_info).forEach(i => (i.dl || []).forEach(d => { if (d.estado === 'baixando') ativos.push(d); else if (d.estado === 'erro') erros.push(d); }));
    _dlErroNovo = false;
    const nomesAtivos = new Set(ativos.map(d => d.nome));
    const arqs = (r.arquivos || []).filter(a => !nomesAtivos.has(a.nome));
    box.innerHTML = (erros.map(d => `<div style="${linha};border-color:#ff5a5a66"><span>⚠️</span><b style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(d.nome)}</b><span style="color:#ff7b7b">falhou</span></div>`).join('')
      + ativos.map(d => `<div style="${linha}"><span>⏳</span><b style="flex:1;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(d.nome)}</b><span class="mu">${d.pct}%</span></div>`).join('')
      + arqs.map(a => `<div style="${linha};${a.existe ? '' : 'opacity:.55'}"><span>${a.existe ? '📄' : '🚫'}</span><div style="flex:1;min-width:0"><b style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${E(a.nome)}</b><small class="mu" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${a.existe ? fmtKb(a.kb) + ' · ' : 'não está mais na pasta · '}${E(a.caminho)}</small></div>
          ${a.existe ? `<button data-a="open" data-n="${E(a.caminho)}">Abrir</button><button data-a="show" data-n="${E(a.caminho)}" title="Mostrar na pasta">📂</button>` : ''}<button data-a="del" data-e="${a.existe ? 1 : 0}" data-n="${E(a.caminho)}" title="${a.existe ? 'Apagar o arquivo' : 'Tirar da lista'}">🗑️</button></div>`).join(''))
      || '<p class="mu">Nenhum download ainda.</p>';
  };
  await desenhar();
  poll = setInterval(desenhar, 1500);
}

async function vExt(m) {
  cabecalho(m, '🧩 Extensões');
  m.insertAdjacentHTML('beforeend', `<p class="mu" style="margin:2px 0 12px;font-size:13px">Cole o <b>link da loja</b> (Chrome Web Store, Microsoft Edge Add-ons ou Opera), o <b>ID</b> da extensão ou o caminho de uma pasta / arquivo <code>.crx</code> / <code>.zip</code>. Só funcionam extensões de navegadores Chromium (Chrome, Edge, Opera); as do Firefox normalmente não. O ícone e a janelinha da extensão não aparecem aqui: servem as que agem sozinhas (bloqueador de anúncios, modo escuro etc.). Mudanças valem para sites abertos a partir de agora.</p>
    <label style="display:flex;gap:8px;align-items:flex-start;margin:0 0 10px;font-size:13px"><input type="checkbox" id="cfgPerg" style="margin-top:3px"><span><b>Perguntar onde salvar cada download</b> (desmarcado: salva direto na pasta Downloads do computador).</span></label>
    <label style="display:flex;gap:8px;align-items:flex-start;margin:0 0 10px;font-size:13px"><input type="checkbox" id="cfgQuente" style="margin-top:3px"><span><b>Abrir sites mais rápido</b> (mantém uma janela de navegador já pronta em segundo plano; usa um pouco mais de memória).</span></label>
    <label style="display:flex;gap:8px;align-items:flex-start;margin:0 0 14px;font-size:13px"><input type="checkbox" id="cfgGpu" style="margin-top:3px"><span><b>Modo compartilhar tela</b> (desliga a aceleração de hardware dos sites). Use se, numa transmissão no Discord, o vídeo aparece preto para quem assiste. Deixa os sites um pouco mais pesados e vale ao reabrir os sites.</span></label>
    <div class="row" style="gap:8px;margin-bottom:10px"><input id="exSrc" placeholder="Link, ID ou caminho" autocomplete="off" style="flex:1"><button class="p" id="exAdd">Instalar</button></div><div id="exLista"></div>`);
  const box = $('#exLista', m);
  api('cfg_get').then(r => { $('#cfgGpu', m).checked = !!(r.cfg || {}).sem_gpu; $('#cfgQuente', m).checked = (r.cfg || {}).pre_aquecer !== false; $('#cfgPerg', m).checked = (r.cfg || {}).perguntar_download !== false; });
  $('#cfgPerg', m).onchange = e => api('cfg_set', { cfg: { perguntar_download: e.target.checked } });
  $('#cfgQuente', m).onchange = e => api('cfg_set', { cfg: { pre_aquecer: e.target.checked } });
  $('#cfgGpu', m).onchange = e => api('cfg_set', { cfg: { sem_gpu: e.target.checked } }).then(() => toast('Valerá ao reabrir os sites'));
  const desenhar = async () => {
    await atualizar();
    const r = await api('ext_list');
    const st = {};
    Object.values(_info).forEach(i => Object.assign(st, i.ext || {}));
    box.innerHTML = (r.lista || []).map(x => {
      const s = st[x.id];
      const estado = !x.ativo ? 'desativada' : !s ? 'abra um site para carregar' : s.ok ? '✓ carregada' : '⚠ ' + E(s.erro || 'não carregou');
      return `<div style="${linha}"><div style="flex:1;min-width:0"><b>${E(x.nome)}</b><small class="mu" style="display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${estado}</small></div>
        <button data-a="tg" data-i="${E(x.id)}" data-v="${x.ativo ? 0 : 1}">${x.ativo ? 'Desativar' : 'Ativar'}</button><button data-a="rm" data-i="${E(x.id)}" title="Remover">🗑️</button></div>`;
    }).join('') || '<p class="mu">Nenhuma extensão instalada.</p>';
  };
  box.onclick = async e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'tg') await api('ext_toggle', { id: b.dataset.i, ativo: b.dataset.v === '1' });
    else if (await askConfirm('Remover esta extensão?')) await api('ext_del', { id: b.dataset.i });
    desenhar();
  };
  $('#exAdd', m).onclick = async () => {
    const b = $('#exAdd', m);
    b.disabled = true; b.textContent = 'Instalando…';
    const r = await api('ext_add', { fonte: $('#exSrc', m).value });
    b.disabled = false; b.textContent = 'Instalar';
    toast(r.ok ? 'Instalada: ' + r.nome : (r.erro || 'Não consegui instalar'));
    if (r.ok) $('#exSrc', m).value = '';
    desenhar();
  };
  await desenhar();
  poll = setInterval(desenhar, 3000);
}

function editarPerfil(p) {
  const n = N(), novo = !p;
  p = p || { id: rid(), n: '', ic: '👤' };
  const m = modal(`<h3>${novo ? 'Novo perfil' : 'Editar perfil'}</h3><div class="nvForm">
    <label>Nome</label><input id="npn" value="${E(p.n)}" placeholder="Google pessoal" autocomplete="off">
    <label>Emoji</label><input id="npi" value="${E(p.ic || '')}" maxlength="4"></div>
    <div class="row" style="justify-content:flex-end;margin-top:14px"><button class="p" id="npok">Salvar</button></div>`);
  const ok = () => {
    const nome = $('#npn', m).value.trim();
    if (!nome) return;
    p.n = nome;
    p.ic = $('#npi', m).value.trim() || '👤';
    if (novo) n.perfis.push(p);
    save();
    m.close();
    rerender();
  };
  $('#npok', m).onclick = ok;
  $('#npn', m).onkeydown = e => { if (e.key === 'Enter') ok(); };
  setTimeout(() => $('#npn', m).focus(), 80);
}

window.Navegador = { mount, unmount };
})();