// ATUALIZADOR (módulo automático): confere o GitHub ao abrir e mostra "Nova versão" com o que mudou.
// Fala com o núcleo por /api/update/*  (veja atualizador.py). Não precisa mexer em nenhum outro arquivo.
(function () {
  'use strict';
  if (window.__atualizadorMC) return; window.__atualizadorMC = true;

  let _tk = null, _ultimoRes = null, _escondidoNaSessao = false, _aberto = false;
  const esc = s => (typeof E === 'function' ? E(String(s == null ? '' : s)) : String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])));
  const msg = t => { try { toast(t); } catch (e) { console.log(t); } };

  async function token() {
    if (_tk) return _tk;
    const ok = v => typeof v === 'string' && /^[0-9a-f]{32}$/.test(v);
    try { if (typeof TK !== 'undefined' && ok(TK)) return (_tk = TK); } catch (e) { }
    try { if (typeof T !== 'undefined' && ok(T)) return (_tk = T); } catch (e) { }
    for (const k of ['TK', 'T', 'TOKEN', 'tk']) { try { if (ok(window[k])) return (_tk = window[k]); } catch (e) { } }
    try { const h = await (await fetch('/', { cache: 'no-store' })).text(); const m = h.match(/[0-9a-f]{32}/); if (m) return (_tk = m[0]); } catch (e) { }
    return '';
  }
  async function api(p, post) {
    const t = await token();
    const r = await fetch(p + (p.includes('?') ? '&' : '?') + 't=' + t, post ? { method: 'POST', body: '{}' } : { cache: 'no-store' });
    return r.json();
  }

  // texto do GitHub (Markdown simples) -> HTML seguro
  function md(t) {
    const inl = s => esc(s).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`(.+?)`/g, '<code>$1</code>');
    let h = '', ul = false;
    for (let l of String(t || '').replace(/\r/g, '').split('\n')) {
      const li = l.match(/^\s*[-*]\s+(.*)/);
      if (li) { if (!ul) { h += '<ul style="margin:.3em 0 .3em 1.2em;padding:0">'; ul = true; } h += '<li>' + inl(li[1]) + '</li>'; continue; }
      if (ul) { h += '</ul>'; ul = false; }
      if (!l.trim()) continue;
      const hd = l.match(/^#{1,6}\s+(.*)/);
      h += hd ? '<div style="font-weight:700;margin:.7em 0 .2em">' + inl(hd[1]) + '</div>' : '<div>' + inl(l) + '</div>';
    }
    return h + (ul ? '</ul>' : '');
  }

  const BTN = 'padding:.5em 1.1em;border-radius:8px;border:1px solid rgba(127,127,127,.4);background:rgba(127,127,127,.18);color:inherit;cursor:pointer;font:inherit';
  const BTN_P = 'padding:.5em 1.2em;border-radius:8px;border:0;background:var(--accent,var(--ac,#6c8cff));color:#fff;cursor:pointer;font:inherit;font-weight:600';

  function abrirJanela(html) {
    try { if (typeof modal === 'function') return modal(html); } catch (e) { console.warn('modal falhou', e); }
    const d = document.createElement('div');   // plano B simples
    d.style.cssText = 'position:fixed;inset:0;z-index:99999;display:flex;align-items:center;justify-content:center;background:rgba(0,0,0,.5)';
    d.innerHTML = '<div style="background:#222;color:#eee;border-radius:12px;padding:18px;max-width:min(560px,92vw)">' + html + '</div>';
    document.body.appendChild(d); return { close() { d.remove(); } };
  }

  function pilula(res) {
    let p = document.getElementById('updPilula');
    if (!res || !res.nova) { if (p) p.remove(); return; }
    if (!p) {
      p = document.createElement('div'); p.id = 'updPilula';
      p.style.cssText = 'position:fixed;left:14px;bottom:14px;z-index:9000;padding:.45em .9em;border-radius:999px;cursor:pointer;font-size:13px;' +
        'background:var(--accent,var(--ac,#6c8cff));color:#fff;box-shadow:0 2px 10px rgba(0,0,0,.35)';
      p.onclick = () => mostrarNova(_ultimoRes);
      document.body.appendChild(p);
    }
    p.textContent = '⬆ Nova versão v' + res.versao;
  }

  function mostrarNova(res) {
    if (!res || !res.nova || _aberto) return; _aberto = true;
    const m = abrirJanela(
      '<div style="min-width:min(520px,86vw)">' +
      '<div style="font-size:1.25em;font-weight:700;margin-bottom:.2em">⬆ Nova versão disponível</div>' +
      '<div style="opacity:.8;margin-bottom:.7em">Você está na v' + esc(res.local) + ' → a nova é a <b>v' + esc(res.versao) + '</b></div>' +
      '<div style="font-weight:600;margin-bottom:.2em">O que mudou:</div>' +
      '<div style="max-height:45vh;overflow:auto;padding:.6em .8em;border-radius:8px;background:rgba(127,127,127,.12);line-height:1.45">' +
      (res.notas && res.notas.trim() ? md(res.notas) : '<i>O autor não escreveu detalhes desta versão.</i>') + '</div>' +
      '<div id="updProg" style="display:none;margin-top:.9em"><div style="height:8px;border-radius:6px;background:rgba(127,127,127,.25);overflow:hidden"><div id="updBar" style="height:100%;width:0%;background:var(--accent,var(--ac,#6c8cff));transition:width .25s"></div></div><div id="updTxt" style="margin-top:.4em;font-size:.9em;opacity:.85"></div></div>' +
      '<div id="updBtns" style="display:flex;gap:.6em;justify-content:flex-end;flex-wrap:wrap;margin-top:1em">' +
      '<button id="updPular" style="' + BTN + ';opacity:.75">Pular esta versão</button>' +
      '<button id="updDepois" style="' + BTN + '">Depois</button>' +
      '<button id="updOk" style="' + BTN_P + '">Atualizar agora</button></div>' +
      '<div style="margin-top:.7em;font-size:.82em;opacity:.65">Suas notas e arquivos (pasta “dados”) não são tocados. O programa reinicia sozinho.</div></div>');
    const fechar = () => { _aberto = false; try { m.close(); } catch (e) { } };
    const $i = id => document.getElementById(id);
    setTimeout(() => {
    $i('updDepois').onclick = () => { _escondidoNaSessao = true; fechar(); };
    $i('updPular').onclick = () => { try { D.cfg.updIgnorada = res.versao; save(); } catch (e) { } pilula(null); fechar(); msg('Ok, não aviso mais sobre a v' + res.versao + '.'); };
    $i('updOk').onclick = async () => {
      $i('updBtns').style.display = 'none'; $i('updProg').style.display = 'block';
      try {
        await api('/api/update/apply', true);
        for (; ;) {
          await new Promise(r => setTimeout(r, 400));
          const s = await api('/api/update/status');
          $i('updBar').style.width = (s.pct || 0) + '%'; $i('updTxt').textContent = s.msg || '';
          if (s.fase === 'erro') { $i('updTxt').textContent = 'Não deu certo: ' + (s.msg || 'erro desconhecido') + '. Nada foi alterado.'; $i('updBtns').style.display = 'flex'; $i('updOk').textContent = 'Tentar de novo'; return; }
          if (s.fase === 'pronto') break;
        }
        $i('updTxt').textContent = 'Reiniciando o programa…';
        try { if (typeof save === 'function') await save(); } catch (e) { }
        await api('/api/update/restart', true);
      } catch (e) { $i('updTxt').textContent = 'Falha de comunicação: ' + e; $i('updBtns').style.display = 'flex'; }
    };
    }, 30);
  }

  function mostrarUltimo(u) {
    const feito = () => { api('/api/update/visto', true).catch(() => { }); };
    const ok = u.ok;
    const m = abrirJanela('<div style="min-width:min(500px,86vw)">' +
      '<div style="font-size:1.25em;font-weight:700;margin-bottom:.4em">' + (ok ? '✅ Atualizado para a v' + esc(u.versao) : '⚠️ A atualização não foi aplicada') + '</div>' +
      (ok ? '<div style="font-weight:600;margin-bottom:.2em">O que mudou:</div><div style="max-height:45vh;overflow:auto;padding:.6em .8em;border-radius:8px;background:rgba(127,127,127,.12);line-height:1.45">' + (u.notas ? md(u.notas) : '<i>Sem detalhes.</i>') + '</div>'
        : '<div style="opacity:.85">' + esc(u.msg || 'Erro desconhecido') + '<br>Você continua na versão anterior e nada foi perdido. Detalhes em dados\\log.txt.</div>') +
      '<div style="display:flex;justify-content:flex-end;margin-top:1em"><button id="updVisto" style="' + BTN_P + '">OK</button></div></div>');
    setTimeout(() => { document.getElementById('updVisto').onclick = () => { feito(); try { m.close(); } catch (e) { } }; }, 30);
  }

  // manual = true quando a pessoa clicou para verificar (mostra resposta mesmo sem novidade)
  async function verificar(manual) {
    let r;
    try { r = await api('/api/update/check' + (manual ? '?force=1' : '')); } catch (e) { if (manual) msg('Não consegui verificar agora.'); return; }
    _ultimoRes = r; atualizarRodape(r.local);
    if (r.ultimo && !r.ultimo.visto && !manual) { mostrarUltimo(r.ultimo); return; }
    if (r.nova) {
      let ign = false; try { ign = D.cfg.updIgnorada === r.versao; } catch (e) { }
      if (manual) { mostrarNova(r); return; }
      if (ign) return;
      pilula(r); if (!_escondidoNaSessao) mostrarNova(r); return;
    }
    pilula(null);
    if (manual) {
      const t = { sem_repo: 'Atualização automática ainda não configurada (atualizacao.json).', dev: 'Modo desenvolvedor (pasta com .git): atualização automática desligada.',
        offline: 'Não consegui falar com o GitHub (sem internet?).', sem_release: 'Ainda não há nenhuma versão publicada no GitHub.' }[r.motivo];
      msg(t || ('Você já está na versão mais recente (v' + r.local + ').'));
    }
  }
  window.verificarAtualizacao = () => verificar(true);

  // rodapé do menu (onde aparece "v18"): mostra a versão real e vira botão "verificar atualização"
  let _local = null;
  function atualizarRodape(v) {
    if (v) _local = v;
    if (!_local) return;
    try {
      for (const el of document.querySelectorAll('body *')) {
        if (el.children.length || !el.textContent || el.textContent.length > 40 || el.closest('script,style')) continue;
        if (!/\bv\d{1,3}(\.\d+)*\b/.test(el.textContent)) continue;
        el.textContent = el.textContent.replace(/\bv\d{1,3}(\.\d+)*\b/, 'v' + _local);
        if (!el.dataset.updLigado) { el.dataset.updLigado = '1'; el.style.cursor = 'pointer'; el.title = 'Clique para verificar atualizações'; el.addEventListener('click', () => verificar(true)); }
        return;
      }
    } catch (e) { }
  }

  function iniciar() {
    setTimeout(() => verificar(false), 7000);               // depois da abertura, sem atrapalhar o início
    [3000, 9000, 16000].forEach(t => setTimeout(() => atualizarRodape(), t));
  }
  if (document.readyState === 'complete') iniciar(); else window.addEventListener('load', iniciar);
})();
