import sys, os, time, json, ctypes, traceback
_T0 = __import__("time").time()
from ctypes import wintypes as wt
_B0 = os.path.dirname(os.path.abspath(__file__)); _RAIZ_PROG = os.path.dirname(_B0) if os.path.basename(_B0).lower() == "sistema" else _B0

try:
    pasta = sys.argv[1]
    url = sys.argv[2]
    titulo = sys.argv[3] if len(sys.argv) > 3 else "Navegador"
    host_hwnd = int(sys.argv[4]) if len(sys.argv) > 4 else 0
    ctl_file = sys.argv[5] if len(sys.argv) > 5 else ""

    os.makedirs(pasta, exist_ok=True)
    _raiz0 = os.path.dirname(os.path.dirname(os.path.abspath(pasta)))
    def _ler_json(*partes):
        try:
            with open(os.path.join(_raiz0, *partes), encoding="utf-8") as fh: return json.load(fh)
        except Exception: return {}
    _args = ("--autoplay-policy=no-user-gesture-required "
             "--disable-features=msEdgeShopping,Translate,CalculateNativeWinOcclusion,msSmartScreenProtection,OptimizationHints,MediaRouter,AutofillServerCommunication "
             "--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows")
    if _ler_json("config.json").get("sem_gpu"):          # modo "compartilhar tela": sem aceleração de hardware
        _args += " --disable-gpu --disable-gpu-compositing"
    else:                                                 # usa a placa de vídeo ao máximo (mais rápido)
        _args += " --ignore-gpu-blocklist --enable-gpu-rasterization --enable-zero-copy"
    try:                                                  # cache em pasta local (fora do OneDrive/antivírus da pasta do programa)
        _cache = os.path.join(os.environ.get("LOCALAPPDATA") or _raiz0, "MeuCadernoNav", "cache", os.path.basename(os.path.abspath(pasta)))
        os.makedirs(_cache, exist_ok=True)
        _args += ' --disk-cache-dir="%s"' % _cache
    except Exception:
        pass
    if any(v.get("ativo") for v in _ler_json("extensoes", "extensoes.json").values()):
        _args += " --enable-features=msWebView2BrowserExtensions"
    os.environ["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = _args

    # O pywebview, por padrão, manda qualquer popup (window.open / target=_blank)
    # para o navegador padrão do Windows. É isso que fazia o login do Google
    # abrir FORA do programa. Aqui bloqueamos essa saída: os popups passam a ser
    # tratados por nós, dentro do app.
    import webbrowser
    def _sem_navegador_externo(*a, **k):
        return False
    for _nome in ("open", "open_new", "open_new_tab"):
        try:
            setattr(webbrowser, _nome, _sem_navegador_externo)
        except Exception:
            pass

    import webview
    try: webview.settings["ALLOW_DOWNLOADS"] = True          # sem isso o pywebview cancela todo download
    except Exception: pass
    for _alvo in ("webview.window:Window", "webview.platforms.winforms:BrowserView.BrowserForm"):
        try:                                                  # a tela cheia do vídeo é tratada aqui, não pelo pywebview
            _m, _c = _alvo.split(":")
            _o = __import__(_m, fromlist=["x"])
            for _p in _c.split("."): _o = getattr(_o, _p)
            _o.toggle_fullscreen = lambda self, *a, **k: None
        except Exception: pass

    u = ctypes.windll.user32
    try:
        u.SetWindowLongPtrW.argtypes = [wt.HWND, ctypes.c_int, ctypes.c_void_p]
        u.SetWindowLongPtrW.restype = ctypes.c_void_p
    except Exception:
        pass

    _win = None
    _popups = []            # referências para o coletor de lixo não matar os popups
    _popup_hwnds = set()

    def find_own_hwnd():
        # Só a janela REAL do pywebview. Procurar "qualquer janela do processo" podia
        # pegar uma janela auxiliar na inicialização e o site ficava solto.
        try:
            n = _win.native if _win else None
            if n is not None and n.IsHandleCreated:
                h = int(n.Handle.ToInt64())
                if h and u.IsWindow(h):
                    return h
        except Exception:
            pass
        return 0

    def lock_inside_host(child_hwnd):
        if not child_hwnd or not u.IsWindow(child_hwnd) or not host_hwnd or not u.IsWindow(host_hwnd):
            return
        GWL_STYLE = -16
        GWL_EXSTYLE = -20
        WS_CHILD = 0x40000000
        WS_POPUP = 0x80000000
        WS_CAPTION = 0x00C00000
        WS_THICKFRAME = 0x00040000
        WS_MINIMIZEBOX = 0x00020000
        WS_MAXIMIZEBOX = 0x00010000
        WS_SYSMENU = 0x00080000
        WS_EX_APPWINDOW = 0x00040000
        WS_EX_TOOLWINDOW = 0x00000080

        style = u.GetWindowLongW(child_hwnd, GWL_STYLE)
        style = (style & ~(WS_POPUP | WS_CAPTION | WS_THICKFRAME | WS_MINIMIZEBOX | WS_MAXIMIZEBOX | WS_SYSMENU)) | WS_CHILD
        u.SetWindowLongW(child_hwnd, GWL_STYLE, style)

        ex = u.GetWindowLongW(child_hwnd, GWL_EXSTYLE)
        ex = (ex & ~WS_EX_APPWINDOW) | WS_EX_TOOLWINDOW
        u.SetWindowLongW(child_hwnd, GWL_EXSTYLE, ex)

        if u.GetParent(child_hwnd) != host_hwnd:
            u.SetParent(child_hwnd, host_hwnd)

    def pos_atual(child_hwnd):
        """Posição/tamanho reais do site dentro da janela do programa."""
        try:
            r = wt.RECT()
            u.GetWindowRect(child_hwnd, ctypes.byref(r))
            pt = wt.POINT(r.left, r.top)
            u.ScreenToClient(host_hwnd, ctypes.byref(pt))
            return (pt.x, pt.y, r.right - r.left, r.bottom - r.top)
        except Exception:
            return None

    # ------------------------------------------------------------------
    # CORE do WebView2: user-agent e popups (login Google etc.)
    # ------------------------------------------------------------------
    def ajustar_core(core):
        try:
            ua = str(core.Settings.UserAgent or "")
            if "; wv)" in ua:
                core.Settings.UserAgent = ua.replace("; wv)", ")")
            elif " wv" in ua:
                core.Settings.UserAgent = ua.replace(" wv", "")
        except Exception:
            _log("ua: " + traceback.format_exc())
        try:
            core.Settings.AreDefaultScriptDialogsEnabled = True
            core.Settings.IsScriptEnabled = True
        except Exception:
            pass
        for _nome, _val in (("IsReputationCheckingRequired", False), ("IsSwipeNavigationEnabled", False)):
            try: setattr(core.Settings, _nome, _val)     # verificação SmartScreen a cada página deixava a navegação mais lenta
            except Exception: pass

    def fallback_mesma_janela(args, uri):
        """Último recurso: abre na própria janela (nunca no navegador externo)."""
        try:
            args.Handled = True
        except Exception:
            pass
        try:
            if uri and uri != "about:blank":
                _win.load_url(uri)
        except Exception:
            pass

    def criar_popup(env, WebView2T, args, uri):
        """
        Janelinha de login (estilo Edge) que compartilha perfil/cookies e é
        entregue ao site como a nova janela (mantém window.opener).
        """
        import clr
        clr.AddReference("System.Windows.Forms")
        clr.AddReference("System.Drawing")
        from System.Windows.Forms import Form, DockStyle, FormStartPosition, Timer
        from System.Drawing import Size, Point

        deferral = args.GetDeferral()
        estado = {"feito": False}

        def concluir():
            if estado["feito"]:
                return False
            estado["feito"] = True
            try: deferral.Complete()
            except Exception: _log("deferral: " + traceback.format_exc())
            return True

        form = Form()
        form.Text = "Login"
        form.ShowInTaskbar = True
        form.TopMost = True          # garante que apareça por cima de tudo
        form.StartPosition = FormStartPosition.Manual
        form.ClientSize = Size(520, 680)
        try:
            r = wt.RECT()
            if host_hwnd and u.IsWindow(host_hwnd):
                u.GetWindowRect(host_hwnd, ctypes.byref(r))
                cx = (r.left + r.right) // 2 - 270
                cy = (r.top + r.bottom) // 2 - 350
                form.Location = Point(max(0, cx), max(0, cy))
            else:
                form.StartPosition = FormStartPosition.CenterScreen
        except Exception:
            form.StartPosition = FormStartPosition.CenterScreen

        pop = WebView2T()
        pop.Dock = DockStyle.Fill
        form.Controls.Add(pop)
        _popups.append((form, pop))

        def falhar(motivo):
            _log("popup falhou: " + motivo)
            if concluir():
                fallback_mesma_janela(args, uri)
                _erro_visivel("Não consegui abrir a janela de login.\n\n" + motivo[:300] +
                              "\n\n(detalhes em dados/log.txt)")
            try: form.Close()
            except Exception: pass

        def ao_iniciar(sender, e):
            try:
                _log("popup: webview2 iniciou, sucesso=" + str(e.IsSuccess))
                if not e.IsSuccess:
                    raise RuntimeError("WebView2 do popup não iniciou: " + str(e.InitializationException))
                c = pop.CoreWebView2
                ajustar_core(c)

                def titulo_mudou(s_, ev):
                    try:
                        t = str(c.DocumentTitle or "")
                        if t: form.Text = t
                    except Exception:
                        pass

                def fechar(s_, ev):
                    try: form.Close()
                    except Exception: pass

                try: c.DocumentTitleChanged += titulo_mudou
                except Exception: pass
                try: c.WindowCloseRequested += fechar
                except Exception: pass
                try: c.NewWindowRequested += fazer_handler(env, WebView2T)
                except Exception: pass

                args.NewWindow = c
                args.Handled = True
                _log("popup: NewWindow entregue ao site")
                concluir()
            except Exception:
                falhar(traceback.format_exc())

        def ao_fechar(s_, e):
            try: _popups.remove((form, pop))
            except Exception: pass
            try: _popup_hwnds.discard(int(form.Handle.ToInt64()))
            except Exception: pass
            try: pop.Dispose()
            except Exception: pass

        pop.CoreWebView2InitializationCompleted += ao_iniciar
        form.FormClosed += ao_fechar
        try:
            def nav_ok(s_, ev):
                try:
                    _log("popup carregou: ok=%s status=%s url=%s" % (
                        ev.IsSuccess, ev.HttpStatusCode, pop.CoreWebView2.Source))
                except Exception:
                    pass
            pop.NavigationCompleted += nav_ok
        except Exception:
            pass

        form.Show()   # cria o HWND (o WebView2 precisa dele)
        try:
            hw = int(form.Handle.ToInt64())
            _popup_hwnds.add(hw)
            u.SetForegroundWindow(hw)
            _log("popup: janela criada hwnd=%s" % hw)
        except Exception:
            _log("popup hwnd: " + traceback.format_exc())

        # vigia: se o WebView2 do popup não iniciar em 8 s, não deixa o site travado
        try:
            tm = Timer()
            tm.Interval = 8000
            def tick(s_, e):
                try: tm.Stop()
                except Exception: pass
                if not estado["feito"]:
                    falhar("tempo esgotado iniciando o popup")
            tm.Tick += tick
            tm.Start()
            _popups.append((tm, None))
            # depois de aparecer, deixa de ser "sempre por cima" de tudo
            tm2 = Timer()
            tm2.Interval = 1500
            def solta(s_, e):
                try: tm2.Stop()
                except Exception: pass
                try: form.TopMost = False
                except Exception: pass
            tm2.Tick += solta
            tm2.Start()
            _popups.append((tm2, None))
        except Exception:
            pass

        pop.EnsureCoreWebView2Async(env)
        return True

    def fazer_handler(env, WebView2T):
        def on_new_window(sender, args):
            uri = ""
            try:
                uri = str(args.Uri or "")
            except Exception:
                pass
            _log("popup pedido: " + uri)
            if eh_aba(args, uri):                # link em nova aba, não é janela de login
                args.Handled = True
                abas.append({"id": time.time(), "url": uri, "fundo": time.time() - mouse["meio"] < 1.5})
                return
            try:
                criar_popup(env, WebView2T, args, uri)
            except Exception:
                _log("popup: " + traceback.format_exc())
                fallback_mesma_janela(args, uri)
                _erro_visivel("Erro ao criar a janela de login:\n\n" +
                              traceback.format_exc()[-300:] + "\n\n(detalhes em dados/log.txt)")
        return on_new_window

    # ------------------------------------------------------------------
    # TELA CHEIA de vídeo (requestFullscreen do site): cobre o monitor inteiro,
    # inclusive a barra de tarefas, e ao sair volta para dentro do programa.
    # ------------------------------------------------------------------
    _u2 = ctypes.WinDLL("user32", use_last_error=True)
    _u2.SetWindowPos.argtypes = [wt.HWND, wt.HWND, ctypes.c_int, ctypes.c_int,
                                 ctypes.c_int, ctypes.c_int, wt.UINT]
    _u2.SetWindowPos.restype = wt.BOOL
    _u2.SetParent.argtypes = [wt.HWND, wt.HWND]
    _u2.SetParent.restype = wt.HWND
    _u2.MonitorFromWindow.argtypes = [wt.HWND, wt.DWORD]
    _u2.MonitorFromWindow.restype = wt.HANDLE
    _u2.GetMonitorInfoW.argtypes = [wt.HANDLE, ctypes.c_void_p]
    _u2.GetMonitorInfoW.restype = wt.BOOL

    class _MONITORINFO(ctypes.Structure):
        _fields_ = [("cbSize", wt.DWORD), ("rcMonitor", wt.RECT),
                    ("rcWork", wt.RECT), ("dwFlags", wt.DWORD)]

    fsx = {"want": False}
    core_ref = {"c": None}
    child_ref = {"h": 0}

    def entrar_tela_cheia():
        h = child_ref["h"]
        if not h or not u.IsWindow(h):
            return
        mi = _MONITORINFO()
        mi.cbSize = ctypes.sizeof(_MONITORINFO)
        mon = _u2.MonitorFromWindow(host_hwnd or h, 2)   # MONITOR_DEFAULTTONEAREST
        if mon and _u2.GetMonitorInfoW(mon, ctypes.byref(mi)):
            l, t = mi.rcMonitor.left, mi.rcMonitor.top
            w = mi.rcMonitor.right - mi.rcMonitor.left
            hh = mi.rcMonitor.bottom - mi.rcMonitor.top
        else:
            l, t, w, hh = 0, 0, u.GetSystemMetrics(0), u.GetSystemMetrics(1)
        GWL_STYLE, GWL_EXSTYLE = -16, -20
        WS_CHILD, WS_POPUP, WS_VISIBLE, WS_EX_TOOLWINDOW = 0x40000000, 0x80000000, 0x10000000, 0x80
        _u2.SetParent(h, None)      # vira janela de topo (depois do SetParent, como manda a doc)
        st = u.GetWindowLongW(h, GWL_STYLE)
        st = (st & ~WS_CHILD) | WS_POPUP | WS_VISIBLE
        u.SetWindowLongW(h, GWL_STYLE, st)
        ex = u.GetWindowLongW(h, GWL_EXSTYLE)
        u.SetWindowLongW(h, GWL_EXSTYLE, ex & ~WS_EX_TOOLWINDOW)
        # HWND_TOP, SWP_FRAMECHANGED | SWP_SHOWWINDOW
        _u2.SetWindowPos(h, None, l, t, w, hh, 0x0020 | 0x0040)
        try: u.SetForegroundWindow(h)
        except Exception: pass
        _log("tela cheia: ENTROU %sx%s em (%s,%s)" % (w, hh, l, t))

    def sair_tela_cheia():
        h = child_ref["h"]
        if not h or not u.IsWindow(h):
            return
        u.ShowWindow(h, 9)          # SW_RESTORE: desfaz maximizado
        lock_inside_host(h)         # volta a ser filho da janela do programa
        # SWP_NOSIZE | SWP_NOMOVE | SWP_NOZORDER | SWP_NOACTIVATE | SWP_FRAMECHANGED
        _u2.SetWindowPos(h, None, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0004 | 0x0010 | 0x0020)
        try:
            if host_hwnd and u.IsWindow(host_hwnd):
                u.SetForegroundWindow(host_hwnd)
            u.SetFocus(h)
        except Exception:
            pass
        _log("tela cheia: SAIU")

    def ao_tela_cheia(sender, e):
        try:
            fsx["want"] = bool(sender.ContainsFullScreenElement)
        except Exception:
            _log("tela cheia: " + traceback.format_exc())

    # ------------------------------------------------------------------
    # ABAS NOVAS, ENDEREÇO/VÍDEO e POP-UP FLUTUANTE (no estilo do PiP do programa)
    # ------------------------------------------------------------------
    abas = []
    mouse = {"meio": 0.0}
    pip = {"want": False, "ativo": False, "id": None, "pronto": False, "t0": 0.0, "vol": 1.0, "mudo": False}
    amb = {"env": None, "WV": None}
    estado_info = {"dl": [], "ext": {}, "aviso": None, "atalhos": [], "pilha": None}
    estado_info["tem_dl"] = lambda: any(d["estado"] == "baixando" for d in estado_info["dl"])
    nav_est = {"carregando": True, "pronto": False, "t_ini": time.time()}
    _raiz_nav = os.path.dirname(os.path.dirname(os.path.abspath(pasta)))
    dl_dir = os.path.join(_raiz_nav, "downloads")
    ext_dir = os.path.join(_raiz_nav, "extensoes")
    import threading

    def js(code, core=None):
        """Roda JS direto no WebView2 (sem eval, que o YouTube bloqueia)."""
        from System import Action
        alvo = core or core_ref["c"]
        if alvo is None:
            return None
        box = {}
        def ini():
            try: box["t"] = alvo.ExecuteScriptAsync(code)
            except Exception: box["t"] = None
        _win.native.Invoke(Action(ini))
        t = box.get("t")
        if t is None:
            return None
        for _ in range(100):
            if t.IsCompleted:
                try: return json.loads(str(t.Result))
                except Exception: return None
            time.sleep(0.02)
        return None

    def cdp(metodo, params):
        """Chama o protocolo do Chromium (DevTools) no site e devolve o resultado."""
        from System import Action
        box = {}
        def ini():
            try: box["t"] = core_ref["c"].CallDevToolsProtocolMethodAsync(metodo, json.dumps(params))
            except Exception: box["t"] = None
        _win.native.Invoke(Action(ini))
        t = box.get("t")
        if t is None: return None
        for _ in range(100):
            if t.IsCompleted:
                try: return json.loads(str(t.Result))
                except Exception: return None
            time.sleep(0.02)
        return None

    def eh_aba(args, uri):
        if not uri.startswith("http") or any(p in uri.lower() for p in ("accounts.", "oauth", "/auth", "login", "signin")):
            return False
        try:
            return not args.WindowFeatures.HasSize
        except Exception:
            return False

    VIDEO = ("[...document.querySelectorAll('video')].filter(v=>v.readyState>1&&v.clientWidth>0)"
             ".sort((a,b)=>(a.paused-b.paused)||(b.clientWidth-a.clientWidth))[0]")

    # botão "🪟 Pop-up" que aparece sobre o vídeo (como no Edge/Opera)
    HOVER_JS = r"""(()=>{if(window!==window.top||window.__nvh)return;window.__nvh=1;window.__nvq=window.__nvq||[];
    let b=null,t=0,ult=0;
    document.addEventListener('mousemove',e=>{
      const ag=performance.now();if(ag-ult<120&&!(b&&e.target===b))return;ult=ag;
      clearTimeout(t);
      if(!b){if(!document.documentElement)return;
        b=document.createElement('div');b.textContent='🪟 Pop-up';
        b.style.cssText='position:fixed;z-index:2147483647;display:none;padding:6px 12px;border-radius:8px;background:#000c;color:#fff;font:600 13px system-ui;cursor:pointer;box-shadow:0 2px 8px #0008';
        b.onclick=ev=>{ev.stopPropagation();ev.preventDefault();window.__nvq.push('pip');b.style.display='none'};
        document.documentElement.append(b)}
      if(e.target===b)return;
      let hit=null;
      for(const v of document.getElementsByTagName('video')){
        if(v.__nvh||v.readyState<2)continue;const r=v.getBoundingClientRect();
        if(r.width>160&&r.height>90&&e.clientX>=r.left&&e.clientX<=r.right&&e.clientY>=r.top&&e.clientY<=r.bottom){hit=r;break}}
      if(hit){b.style.display='block';b.style.left=Math.max(4,hit.right-b.offsetWidth-10)+'px';b.style.top=Math.max(4,hit.top+10)+'px';
        t=setTimeout(()=>b.style.display='none',2500)}
      else b.style.display='none'},true)})()"""

    # ------------------------------------------------------------------
    # POP-UP DE VÍDEO: só o vídeo vai para a janelinha (como Edge/Opera). O site continua
    # no lugar, tocando por baixo (mudo), e o vídeo é enviado por um canal local (WebRTC).
    # A janelinha em si (tamanho, arrastar, transparência, fantasma…) é o pip_popup.py,
    # o mesmo da galeria.
    # ------------------------------------------------------------------
    sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
    import pip_popup as PP
    PP.setup({"pips": {}, "poptok": ""}, lambda m: _log(m), lambda: 0, lambda: 0)

    ATALHOS_JS = r"""(()=>{if(window!==window.top||window.__nvk)return;window.__nvk=1;window.__nvq=window.__nvq||[];
    const ok=['ctrl+t','ctrl+shift+t','ctrl+w','ctrl+tab','ctrl+shift+tab','ctrl+l','ctrl+h','ctrl+j'];
    addEventListener('keydown',e=>{const k=(e.ctrlKey||e.metaKey?'ctrl+':'')+(e.shiftKey?'shift+':'')+(e.altKey?'alt+':'')+(e.key||'').toLowerCase();
      if(ok.includes(k)){e.preventDefault();e.stopPropagation();window.__nvq.push('k:'+k)}},true)})()"""

    ORIG_INFO = ("(()=>{const v=" + VIDEO + ";if(!v)return null;"
                 "v.setAttribute('data-nvorig','');v.__nvh=1;"
                 "return{ar:(v.videoHeight/v.videoWidth)||0.5625}})()")

    SRC_START = r"""(()=>{const v=document.querySelector('[data-nvorig]');if(!v||!v.captureStream)return 0;
    const S=(window.__nvs&&window.__nvs.v===v)?window.__nvs:(window.__nvs={v});
    try{if(!S.ac){S.ac=new AudioContext();S.src=S.ac.createMediaElementSource(v);S.g=S.ac.createGain();
        S.dest=S.ac.createMediaStreamDestination();S.src.connect(S.g)}
      S.g.disconnect();S.g.connect(S.dest);S.g.gain.value=1;S.ac.resume();S.audio=true}catch(e){S.audio=false}
    const vs=v.captureStream(),tr=[...vs.getVideoTracks()];
    tr.push(...(S.audio?S.dest.stream.getAudioTracks():vs.getAudioTracks()));
    const pc=S.pc=new RTCPeerConnection({iceServers:[]});S.offer=null;
    const ms=new MediaStream(tr);ms.getTracks().forEach(t=>pc.addTrack(t,ms));
    (async()=>{const o=await pc.createOffer();await pc.setLocalDescription(o);
      await new Promise(r=>{if(pc.iceGatheringState==='complete')return r();
        pc.onicegatheringstatechange=()=>{if(pc.iceGatheringState==='complete')r()};setTimeout(r,3000)});
      S.offer=JSON.stringify(pc.localDescription)})();
    return 1})()"""

    SET_ANSWER = ("(()=>{const S=window.__nvs;(async()=>{await S.pc.setRemoteDescription(JSON.parse(__A__));"
                  "for(const s of S.pc.getSenders()){if(s.track&&s.track.kind==='video'){const p=s.getParameters();"
                  "p.encodings=(p.encodings&&p.encodings.length)?p.encodings:[{}];p.encodings[0].maxBitrate=2e7;"
                  "try{await s.setParameters(p)}catch(e){}}}})();return 1})()")

    COBRIR = r"""(()=>{const v=document.querySelector('[data-nvorig]');if(!v||document.getElementById('nvcov'))return 0;
    const mk=(t,p)=>Object.assign(document.createElement(t),p||{});
    const d=mk('div',{id:'nvcov'});
    d.style.cssText='position:fixed;z-index:2147483646;background:#111;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px;font:600 14px system-ui;overflow:hidden';
    d.append(mk('div',{textContent:'🪟 Vídeo em pop-up'}));
    const linha=mk('div');linha.style.cssText='display:flex;align-items:center;gap:8px;width:80%;max-width:560px';
    const bs='padding:6px 12px;border-radius:8px;border:0;cursor:pointer;font:600 13px system-ui';
    const pp=mk('button',{textContent:'⏯',title:'Tocar/pausar',onclick:()=>{v.paused?v.play():v.pause()}});pp.style.cssText=bs;
    const sk=mk('input',{type:'range',max:1000,value:0});sk.style.flex='1';
    sk.oninput=()=>{if(v.duration)v.currentTime=sk.value/1000*v.duration};
    const tt=mk('span');tt.style.cssText='min-width:86px;text-align:right;font-weight:500';
    const f=t=>{t=Math.max(0,t|0);return(t/60|0)+':'+('0'+t%60).slice(-2)};
    const att=()=>{if(v.duration&&document.activeElement!==sk)sk.value=v.currentTime/v.duration*1000;tt.textContent=f(v.currentTime)+' / '+f(v.duration||0);pp.textContent=v.paused?'▶':'⏸'};
    window.__nvcovU=setInterval(att,250);att();
    linha.append(pp,sk,tt);d.append(linha);
    const b=mk('button',{textContent:'Trazer de volta',onclick:()=>{(window.__nvq=window.__nvq||[]).push('pipclose')}});b.style.cssText=bs;d.append(b);
    const pos=()=>{const r=v.getBoundingClientRect();Object.assign(d.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'})};
    pos();document.documentElement.append(d);window.__nvcovT=setInterval(pos,120);return 1})()"""

    RESTAURAR = r"""(()=>{clearInterval(window.__nvcovT);clearInterval(window.__nvcovU);const c=document.getElementById('nvcov');if(c)c.remove();
    const v=document.querySelector('[data-nvorig]');if(v){v.removeAttribute('data-nvorig');v.__nvh=0}
    const S=window.__nvs;if(S){try{S.pc&&S.pc.close()}catch(e){}
      try{S.g.disconnect();S.g.connect(S.ac.destination);S.g.gain.value=1}catch(e){}S.pc=null}
    return 1})()"""

    SKIP_SEL = ".ytp-skip-ad-button,.ytp-ad-skip-button,.ytp-ad-skip-button-modern"
    EST = ("(()=>{const v=document.querySelector('[data-nvorig]');if(!v)return null;"
           "const ad=document.querySelector('.html5-video-player.ad-showing')?(document.querySelector('" + SKIP_SEL + "')?2:1):0;"
           "return{t:v.currentTime,d:v.duration||0,p:!v.paused,ad:ad}})()")
    SKIPAD = "(()=>{const b=document.querySelector('" + SKIP_SEL + "');if(b){b.click();return 1}return 0})()"
    TOGGLE = "(()=>{const v=document.querySelector('[data-nvorig]');if(v)v.paused?v.play():v.pause()})()"
    SEEK = "(()=>{const v=document.querySelector('[data-nvorig]');if(v&&v.duration)v.currentTime=__N__/1000*v.duration})()"
    GANHO = "(()=>{const S=window.__nvs;if(S&&S.g)S.g.gain.value=__G__})()"

    # página do pop-up: recebe o vídeo do site por um canal local (sem rede)
    RX_HTML = r"""<video id=m autoplay playsinline disablepictureinpicture></video><script>
    window.__nvGot=async function(s){const pc=new RTCPeerConnection({iceServers:[]});window.__pc=pc;
      pc.ontrack=function(e){const m=document.getElementById('m');if(!m.srcObject)m.srcObject=e.streams[0];m.play().catch(function(){})};
      await pc.setRemoteDescription(JSON.parse(s));const a=await pc.createAnswer();await pc.setLocalDescription(a);
      await new Promise(function(r){if(pc.iceGatheringState==='complete')return r();
        pc.onicegatheringstatechange=function(){if(pc.iceGatheringState==='complete')r()};setTimeout(r,3000)});
      window.__nvAns=JSON.stringify(pc.localDescription)};
    </script>"""

    # os controles de play/tempo/volume da janelinha passam a comandar o vídeo do site
    NAV_EXTRA = r"""<script>(function(){var m=document.getElementById('m'),pp=document.getElementById('pp'),sk=document.getElementById('sk'),
    tt=document.getElementById('tt'),mu=document.getElementById('mu'),vl=document.getElementById('vl'),arr=false;
    m.ontimeupdate=null;m.onplay=null;m.onpause=null;
    pp.onclick=function(){a('tg')};sk.oninput=function(){arr=true;a('sk:'+sk.value)};sk.onchange=function(){arr=false};
    mu.onclick=function(){a('mu')};vl.oninput=function(){a('vl:'+vl.value)};
    function f(t){t=Math.max(0,t|0);return(t/60|0)+':'+('0'+t%60).slice(-2)}
    var sp=document.getElementById('sp');
    function nb(txt,tit,act){var b=document.createElement('button');b.innerHTML=txt;b.title=tit;b.onclick=function(){a(act)};
      ['mousedown','pointerdown','touchstart'].forEach(function(ev){b.addEventListener(ev,function(e){e.stopPropagation()})});sp.parentNode.insertBefore(b,sp);return b}
    nb('&#8617; Site','Voltar para o site de onde veio este vídeo','origem');
    var sk2=nb('&#9197; Pular anúncio','Pular o anúncio','skipad');sk2.style.display='none';sk2.style.background='#fff';sk2.style.color='#000';
    var ad=document.createElement('span');ad.textContent='Anúncio';ad.style.cssText='display:none;font:600 11px sans-serif;color:#000;background:#ffd23f;border-radius:5px;padding:3px 7px';sp.parentNode.insertBefore(ad,sp);
    window.__nvEst=function(t,d,p,mt,an){if(!arr&&d)sk.value=t/d*1000;tt.textContent=f(t)+' / '+f(d||0);
      pp.innerHTML=p?'&#9208;':'&#9654;';mu.innerHTML=mt?'&#128263;':'&#128266;';
      ad.style.display=an?'inline-block':'none';sk2.style.display=an===2?'inline-block':'none'}})();</script>"""

    def dim_pip(ar):
        return (max(170, int(460 / ar)), 460) if ar > 1 else (460, max(110, int(460 * ar)))

    def aviso(txt):
        estado_info["aviso"] = {"id": time.time(), "txt": txt}

    def abrir_pip():
        info = js(ORIG_INFO)
        if not info:
            pip["want"] = False
            return aviso("Não achei nenhum vídeo tocando nesta página.")

        def falha(txt):
            js(RESTAURAR)
            pip["want"] = False
            aviso(txt)

        if js(SRC_START) != 1:
            return falha("Este vídeo não pode ser enviado para o pop-up.")
        oferta = None
        for _ in range(40):
            oferta = js("(window.__nvs&&window.__nvs.offer)||null")
            if oferta: break
            time.sleep(0.15)
        if not oferta:
            return falha("Não consegui preparar o vídeo para o pop-up.")
        w, h = dim_pip(float(info["ar"]))
        r = PP.pip_open({"kind": "video", "html_media": RX_HTML, "extra_html": NAV_EXTRA, "fila": True,
                         "w": w, "h": h, "opacity": 1, "ghost": False})
        pid = r["id"]
        win = PP.st["pips"][pid]["win"]
        for _ in range(80):
            try:
                if win.evaluate_js("typeof window.__nvGot") == "function": break
            except Exception: pass
            time.sleep(0.15)
        win.evaluate_js("window.__nvGot(" + json.dumps(oferta) + ");1")
        resp = None
        for _ in range(60):
            try: resp = win.evaluate_js("window.__nvAns||null")
            except Exception: resp = None
            if resp: break
            time.sleep(0.15)
        if not resp:
            PP.pip_act(pid, "close")
            return falha("Não consegui abrir o pop-up.")
        js(SET_ANSWER.replace("__A__", json.dumps(resp)))
        js(COBRIR)
        pip.update(ativo=True, id=pid, pronto=False, t0=time.time(), vol=1.0, mudo=False)

    def fechar_pip():
        pid = pip["id"]
        if pid in PP.st["pips"]:
            PP.pip_act(pid, "close")
        pip.update(ativo=False, id=None, pronto=False)
        js(RESTAURAR)

    def pip_tick():
        pid = pip["id"]
        info = PP.st["pips"].get(pid)
        if not info or (pip["pronto"] and not PP._pip_hwnd(pid)):   # fechada pelo ✕ ou pelo Alt+F4
            pip["want"] = False
            return
        win = info["win"]
        try: acoes = win.evaluate_js("window.__nvq?window.__nvq.splice(0):[]") or []
        except Exception: acoes = []
        for a in acoes:
            if a == "close": pip["want"] = False
            elif a == "tg": js(TOGGLE)
            elif a.startswith("sk:"): js(SEEK.replace("__N__", a[3:]))
            elif a == "mu":
                pip["mudo"] = not pip["mudo"]
                js(GANHO.replace("__G__", "0" if pip["mudo"] else str(pip["vol"])))
            elif a == "skipad": js(SKIPAD)
            elif a == "origem": estado_info["atalhos"].append({"id": time.time(), "k": "origem"})
            elif a.startswith("vl:"):
                pip["vol"], pip["mudo"] = max(0.0, min(1.0, float(a[3:]) / 100)), False
                js(GANHO.replace("__G__", str(pip["vol"])))
            else: PP.pip_act(pid, a)           # fantasma, transparência, tamanho, zoom… (pip_popup.py)
        est = js(EST)
        if est:
            try: win.evaluate_js("window.__nvEst(%s,%s,%s,%s,%s)" % (est["t"], est["d"], str(bool(est["p"])).lower(), str(pip["mudo"]).lower(), int(est.get("ad", 0))))
            except Exception: pass
        if not pip["pronto"]:
            try: ok = win.evaluate_js("(()=>{const m=document.getElementById('m');return m&&m.videoWidth>0?1:0})()")
            except Exception: ok = 0
            if ok == 1: pip["pronto"] = True
            elif time.time() - pip["t0"] > 12:
                pip["want"] = False
                aviso("O vídeo não chegou ao pop-up (sites com proteção, como Netflix, não permitem).")

    # ---- downloads: caem numa pasta, sem janela de confirmação ----
    pasta_pc = os.path.join(os.path.expanduser("~"), "Downloads")

    def nome_livre(nome, pasta_dest):
        nome = "".join(ch for ch in nome if ch not in '<>:"/\\|?*').strip() or "arquivo"
        base, ext = os.path.splitext(nome)
        p, i = os.path.join(pasta_dest, nome), 1
        while os.path.exists(p):
            i += 1
            p = os.path.join(pasta_dest, "%s (%d)%s" % (base, i, ext))
        return p

    _ultima_pasta = os.path.join(_raiz0, "ultima_pasta_download.txt")

    def escolher_destino(nome):
        """Caixa 'Salvar como' do Windows, abrindo na última pasta usada."""
        from System.Windows.Forms import SaveFileDialog, DialogResult
        dlg = SaveFileDialog()
        dlg.Title = "Salvar como"
        dlg.FileName = nome
        try:
            with open(_ultima_pasta, encoding="utf-8") as fh: ini = fh.read().strip()
        except Exception:
            ini = ""
        dlg.InitialDirectory = ini if ini and os.path.isdir(ini) else pasta_pc
        dlg.OverwritePrompt = True
        ext = os.path.splitext(nome)[1]
        if ext:
            dlg.DefaultExt = ext.lstrip(".")
            dlg.Filter = "Arquivo %s|*%s|Todos os arquivos|*.*" % (ext.lstrip(".").upper(), ext)
        return dlg.FileName if dlg.ShowDialog(_win.native) == DialogResult.OK else None

    def ao_download(sender, args):
        try:
            orig = str(args.ResultFilePath)
            ja_tratado = bool(args.Handled)       # outro tratador (pywebview) já deixou você escolher
            _log("download pedido: %s (já tratado por outro: %s)" % (orig, ja_tratado))
            args.Cancel = False
            args.Handled = True
            op = args.DownloadOperation
            try: adiar = args.GetDeferral()
            except Exception: adiar = None
            from System import Action

            def decidir():
                try:
                    nome = os.path.basename(orig) or "arquivo"
                    if ja_tratado:
                        destino = orig
                    elif _ler_json("config.json").get("perguntar_download", True):
                        destino = escolher_destino(nome)
                    else:
                        os.makedirs(pasta_pc, exist_ok=True)
                        destino = nome_livre(nome, pasta_pc)
                    if not destino:
                        args.Cancel = True
                        _log("download cancelado por você")
                        return
                    os.makedirs(os.path.dirname(destino), exist_ok=True)
                    try:
                        with open(_ultima_pasta, "w", encoding="utf-8") as fh: fh.write(os.path.dirname(destino))
                    except Exception:
                        pass
                    args.ResultFilePath = destino
                    _log("download salvando em: " + destino)
                    t_dl = time.time()
                    rec = {"nome": os.path.basename(destino), "caminho": destino, "pct": 0, "estado": "baixando"}
                    estado_info["dl"].append(rec)

                    def prog(s_, e_):
                        try:
                            tot = op.TotalBytesToReceive
                            if tot: rec["pct"] = int(op.BytesReceived * 100 / int(tot))
                        except Exception:
                            pass

                    def fim(s_, e_):
                        try:
                            est = str(op.State)
                            rec["estado"] = "ok" if "Completed" in est else ("erro" if "Interrupted" in est else "baixando")
                            if rec["estado"] == "ok": rec["pct"] = 100
                            if rec["estado"] != "baixando":
                                _log("download %s em %.1fs: %s" % (rec["estado"], time.time() - t_dl, destino))
                                with open(os.path.join(pasta, "downloads.jsonl"), "a", encoding="utf-8") as fh:
                                    fh.write(json.dumps({"p": destino, "ts": time.time(), "estado": rec["estado"]}, ensure_ascii=False) + "\n")
                        except Exception:
                            pass

                    op.BytesReceivedChanged += prog
                    op.StateChanged += fim
                except Exception:
                    _log("download (decidir): " + traceback.format_exc())
                finally:
                    if adiar is not None:
                        adiar.Complete()

            if adiar is not None:
                _win.native.BeginInvoke(Action(decidir))
            else:
                decidir()
        except Exception:
            _log("download: " + traceback.format_exc())

    # ---- extensões (Chromium): carregadas ao abrir o site ----
    def carregar_extensoes(core):
        try:
            with open(os.path.join(ext_dir, "extensoes.json"), encoding="utf-8") as fh:
                lista = json.load(fh)
        except Exception:
            return
        tarefas = []
        for k, v in lista.items():
            if not v.get("ativo"):
                continue
            try:
                tarefas.append((k, core.Profile.AddBrowserExtensionAsync(os.path.join(ext_dir, k))))
            except Exception as e:
                estado_info["ext"][k] = {"ok": False, "erro": str(e)[:200]}
                _log("extensão %s: %s" % (k, traceback.format_exc()))

        def esperar():
            for k, t in tarefas:
                for _ in range(400):
                    if t.IsCompleted: break
                    time.sleep(0.05)
                if t.IsCompleted and not t.IsFaulted:
                    estado_info["ext"][k] = {"ok": True}
                else:
                    try: erro = str(t.Exception.InnerException)[:200]
                    except Exception: erro = "não respondeu"
                    estado_info["ext"][k] = {"ok": False, "erro": erro}
                    _log("extensão %s: %s" % (k, erro))

        threading.Thread(target=esperar, daemon=True).start()

    def escrever_info(cache):
        i = dict(cache)
        i["carregando"] = nav_est["carregando"]
        i["fs"] = bool(fsx["want"])
        i["novas"] = abas[-20:]
        i["atalhos"] = estado_info["atalhos"][-20:]
        i["dl"] = estado_info["dl"][-20:]
        i["ext"] = estado_info["ext"]
        i["aviso"] = estado_info["aviso"]
        i["pilha"] = estado_info["pilha"]
        est = [p for p in PP.pip_states() if "x" in p]
        if pip["ativo"] and est:
            i["pip"] = {k: est[0][k] for k in ("x", "y", "w", "h")}
            i["pip"]["ghost"] = bool(est[0].get("ghost"))
        with open(ctl_file + ".info.tmp", "w", encoding="utf-8") as fh:
            json.dump(i, fh)
        os.replace(ctl_file + ".info.tmp", ctl_file + ".info")

    def vigia():
        ultimo = ult_info = 0.0
        cache = {}
        while True:
            time.sleep(0.12 if pip["ativo"] else 0.35)
            if core_ref["c"] is None:
                continue
            try:
                agora = time.time()
                if not nav_est["pronto"]:
                    # enquanto a 1ª página carrega não mexemos em nada dela (só avisamos que está carregando)
                    if ctl_file and agora - ultimo > 0.5:
                        ultimo = agora
                        escrever_info(cache)
                    continue
                for c in js("window.__nvq?window.__nvq.splice(0):null") or []:
                    if c == "pip" and not pip["want"]:
                        pip["want"] = True          # botão "Pop-up" sobre o vídeo
                    elif c == "pipclose":
                        pip["want"] = False         # "Trazer de volta" no lugar do vídeo
                    elif c.startswith("k:"):
                        estado_info["atalhos"].append({"id": time.time(), "k": c[2:]})
                        if c == "k:ctrl+l" and host_hwnd:
                            try: u.SetFocus(host_hwnd)
                            except Exception: pass
                if pip["want"] and not pip["ativo"]:
                    abrir_pip()
                elif pip["ativo"] and not pip["want"]:
                    fechar_pip()
                if pip["ativo"]:
                    pip_tick()
                agora = time.time()
                if agora - ult_info > 1:
                    ult_info = agora
                    i = js("(()=>{const v=" + VIDEO + ";return{url:location.href,title:document.title,video:!!(v&&!v.paused)}})()")
                    if i: cache = i
                rapido = pip["ativo"] or nav_est["carregando"] or fsx["want"]
                if cache and ctl_file and agora - ultimo > (0.3 if rapido else 1):
                    ultimo = agora
                    escrever_info(cache)
            except Exception:
                _log("vigia: " + traceback.format_exc())
                time.sleep(2)

    def hook_webview2(win):
        """
        Registra o tratamento de popups no WebView2 do pywebview.

        IMPORTANTE: o webview.start(func) roda esta função ANTES de a janela
        existir, então win.native ainda é None no começo. Por isso ele é lido
        de novo a cada tentativa (antes era lido uma vez só, ficava None para
        sempre e o handler de popup nunca era registrado -> "O Google não abriu").
        Além disso, se o núcleo do WebView2 ainda não terminou de iniciar,
        esperamos pelo evento CoreWebView2InitializationCompleted em vez de
        desistir depois de 10 s.
        """
        try:
            from System import Action
        except Exception:
            _log("hook_webview2: sem System.Action: " + traceback.format_exc())
            return
        estado = {"ok": False, "inscrito": False}

        def registrar(wv2, core):
            if estado["ok"]:
                return
            try:
                ajustar_core(core)
                core_ref["c"] = core
                _log("WebView2 pronto %.1fs após iniciar o processo" % (time.time() - _T0))
                amb["env"], amb["WV"] = core.Environment, type(wv2)
                try: core.DownloadStarting += ao_download
                except Exception: _log("download handler: " + traceback.format_exc())
                try:
                    core.AddScriptToExecuteOnDocumentCreatedAsync(HOVER_JS)
                    core.AddScriptToExecuteOnDocumentCreatedAsync(ATALHOS_JS)
                except Exception: _log("scripts da página: " + traceback.format_exc())
                try:    # carregando / histórico / tempo de carga (para diagnóstico)
                    def nav_ini(s_, e_):
                        nav_est["carregando"], nav_est["t_ini"] = True, time.time()
                    def nav_fim(s_, e_):
                        nav_est["carregando"] = False
                        try:
                            u0, t0 = str(s_.Source), str(s_.DocumentTitle or "")
                            _log("página carregada em %.1fs (%.1fs desde o início do processo): %s" % (time.time() - nav_est["t_ini"], time.time() - _T0, u0[:90]))
                            nav_est["pronto"] = True
                            if u0.startswith("http") and e_.IsSuccess:
                                with open(os.path.join(pasta, "historico.jsonl"), "a", encoding="utf-8") as fh:
                                    fh.write(json.dumps({"u": u0, "t": t0[:120], "ts": time.time()}, ensure_ascii=False) + "\n")
                        except Exception:
                            nav_est["pronto"] = True
                    core.NavigationStarting += nav_ini
                    core.NavigationCompleted += nav_fim
                except Exception: _log("eventos de navegação: " + traceback.format_exc())
                try: carregar_extensoes(core)
                except Exception: _log("extensões: " + traceback.format_exc())
                try:    # o pywebview não pode alternar tela cheia por conta própria
                    win.native.toggle_fullscreen = lambda *a, **k: None
                except Exception:
                    _log("toggle_fullscreen: " + traceback.format_exc())
                core.NewWindowRequested += fazer_handler(core.Environment, type(wv2))
                try:
                    core.ContainsFullScreenElementChanged += ao_tela_cheia
                except Exception:
                    _log("fullscreen handler: " + traceback.format_exc())

                # DESEMPENHO: por padrão o pywebview manda CADA requisição do site
                # (imagem, script, anúncio...) para o Python, na thread da interface,
                # lendo todos os cabeçalhos. Isso trava cliques e deixa tudo lento.
                # Aqui desligamos isso: o navegador não precisa dessa função.
                try:
                    from Microsoft.Web.WebView2.Core import CoreWebView2WebResourceContext
                    core.RemoveWebResourceRequestedFilter("*", CoreWebView2WebResourceContext.All)
                    _log("filtro de requisições do pywebview removido")
                except Exception:
                    _log("remover filtro: " + traceback.format_exc())
                try:
                    br = win.native.browser
                    core.WebResourceRequested -= br.on_web_resource_request
                    core.WebResourceResponseReceived -= br.on_web_resource_response
                    _log("handlers de requisição do pywebview removidos")
                except Exception:
                    _log("remover handlers: " + traceback.format_exc())
                estado["ok"] = True
                try: ver = str(core.Environment.BrowserVersionString)
                except Exception: ver = "?"
                try: ua = str(core.Settings.UserAgent)
                except Exception: ua = "?"
                try:
                    import webview as _wv
                    pw = str(getattr(_wv, "__version__", "?"))
                except Exception:
                    pw = "?"
                _log("handler de popup registrado | pywebview=%s | WebView2=%s | UA=%s" % (pw, ver, ua))
            except Exception:
                _log("registrar: " + traceback.format_exc())

        def tentar():
            # roda na thread da interface (via native.Invoke)
            try:
                native = win.native
                wv2 = None
                for c in native.Controls:
                    if hasattr(c, "CoreWebView2") or "WebView2" in type(c).__name__:
                        wv2 = c
                        break
                if wv2 is None:
                    return
                core = getattr(wv2, "CoreWebView2", None)
                if core is not None:
                    registrar(wv2, core)
                elif not estado["inscrito"]:
                    estado["inscrito"] = True
                    def pronto(sender, e):
                        try:
                            if e.IsSuccess and sender.CoreWebView2 is not None:
                                registrar(sender, sender.CoreWebView2)
                            else:
                                _log("WebView2 principal não iniciou: " + str(e.InitializationException))
                        except Exception:
                            _log("pronto: " + traceback.format_exc())
                    wv2.CoreWebView2InitializationCompleted += pronto
                    _log("aguardando o WebView2 principal iniciar")
            except Exception:
                _log("tentar: " + traceback.format_exc())

        ultimo_erro = ""
        for _ in range(1200):          # até ~2 min (o PC pode estar lento)
            if estado["ok"]:
                return
            native = None
            try:
                native = win.native
            except Exception:
                pass
            if native is not None:
                try:
                    native.Invoke(Action(tentar))
                except Exception:
                    msg = traceback.format_exc()
                    if msg != ultimo_erro:     # não enche o log com o mesmo erro
                        ultimo_erro = msg
                        _log("invoke: " + msg)
            time.sleep(0.1)
        if not estado["ok"]:
            _log("handler de popup NÃO foi registrado (tempo esgotado)")

    def _log(msg):
        try:
            d = os.path.join(_RAIZ_PROG, "dados")
            os.makedirs(d, exist_ok=True)
            with open(os.path.join(d, "log.txt"), "a", encoding="utf-8") as f:
                f.write(time.strftime("%H:%M:%S ") + "navegador_janela: " + str(msg) + "\n")
        except Exception:
            pass

    def _erro_visivel(txt):
        import threading
        try:
            threading.Thread(
                target=lambda: u.MessageBoxW(0, txt, "Navegador", 0x10),
                daemon=True
            ).start()
        except Exception:
            pass

    def sync_loop():
        global host_hwnd
        import threading
        t_ini = time.time()
        last_rect = None
        last_anim = None
        last_goto = None
        oculto_desde = 0.0
        suspenso = False
        child_hwnd = 0
        for _ in range(80):
            child_hwnd = find_own_hwnd()
            if child_hwnd:
                break
            time.sleep(0.1)

        if child_hwnd:
            child_ref["h"] = child_hwnd
            lock_inside_host(child_hwnd)

        def na_interface(fn):
            from System import Action
            def seguro():
                try: fn(core_ref["c"])
                except Exception: _log("cmd: " + traceback.format_exc())
            _win.native.Invoke(Action(seguro))

        def copiar(core):
            from System.Windows.Forms import Clipboard
            Clipboard.SetText(str(core.Source))

        def rodar_cmd(cmd):
            try:
                if cmd == "pip":
                    pip["want"] = not pip["want"]
                elif cmd == "pipclose":
                    pip["want"] = False
                elif cmd == "pipghost":
                    if pip["id"]: PP.pip_act(pip["id"], "ghost")
                elif cmd == "copy":
                    na_interface(copiar)
                elif cmd == "unfull":
                    _win.evaluate_js("document.exitFullscreen()")
                elif cmd == "back":
                    na_interface(lambda c: c.GoBack())
                elif cmd == "forward":
                    na_interface(lambda c: c.GoForward())
                elif cmd == "reload":
                    nav_est["carregando"] = True
                    na_interface(lambda c: c.Reload())
                elif cmd == "stop":
                    nav_est["carregando"] = False
                    na_interface(lambda c: c.Stop())
                elif cmd == "pilha":
                    r = cdp("Page.getNavigationHistory", {})
                    if r:
                        estado_info["pilha"] = {"ts": time.time(), "atual": r.get("currentIndex", 0),
                                                "entradas": [{"id": e["id"], "t": e.get("title", ""), "u": e["url"]} for e in r.get("entries", [])]}
                elif cmd.startswith("irhist:"):
                    cdp("Page.navigateToHistoryEntry", {"entryId": int(cmd[7:])})
                elif cmd.startswith("url:"):
                    _win.load_url(cmd[4:])
            except Exception:
                pass

        cfg_padrao = {"vis": True, "x": 220, "y": 46, "w": 800, "h": 600}
        cfg = dict(cfg_padrao)
        last_sig = None
        last_state = None
        last_cmd_ts = 0.0

        em_cheia = False
        while True:
            time.sleep(0.05 if (last_state is None or last_state[0] or pip["ativo"]) else 0.3)
            if host_hwnd and not u.IsWindow(host_hwnd):
                os._exit(0)

            atual_h = find_own_hwnd()
            if atual_h and atual_h != child_hwnd:   # janela nova ou recriada
                child_hwnd = child_ref["h"] = atual_h
                last_state = None
            if not child_hwnd:
                continue

            # O arquivo de controle só é relido quando muda (antes era lido 20x por segundo).
            if ctl_file:
                try:
                    stt = os.stat(ctl_file)
                    sig = (stt.st_mtime_ns, stt.st_size)
                except OSError:
                    sig = None
                if sig != last_sig:
                    last_sig = sig
                    if sig is None:
                        cfg = dict(cfg_padrao)
                    else:
                        try:
                            with open(ctl_file, "r", encoding="utf-8") as fh:
                                cfg = json.load(fh)
                        except Exception:
                            last_sig = None     # arquivo sendo escrito: tenta de novo

            if cfg.get("quit"):
                os._exit(0)

            cmd = cfg.get("cmd")
            try:
                cmd_ts = float(cfg.get("cmd_ts", 0))
            except Exception:
                cmd_ts = 0.0
            if cmd and cmd_ts > last_cmd_ts:
                last_cmd_ts = cmd_ts
                # em outra thread: evaluate_js espera a página e travava o encaixe do site
                threading.Thread(target=rodar_cmd, args=(cmd,), daemon=True).start()

            if (u.GetAsyncKeyState(0x04) | u.GetAsyncKeyState(0x11)) & 0x8000:
                mouse["meio"] = time.time()     # botão do meio ou Ctrl: aba em segundo plano

            # Tela cheia é aplicada só aqui (uma thread), para entrar/sair rápido não embaralhar.
            em_cheia = fsx["want"]     # o vídeo enche a área do site; o programa só recolhe o menu (sem janela solta)

            try:
                ch = int(cfg.get("host", 0) or 0)
            except Exception:
                ch = 0
            if ch and ch != host_hwnd and u.IsWindow(ch):
                host_hwnd = ch                  # o servidor informa a janela do programa
                last_state = None
            gid = cfg.get("gotoid")
            if gid and gid != last_goto:
                last_goto = gid
                alvo = str(cfg.get("goto", ""))
                if alvo:
                    nav_est["carregando"] = True
                    nav_est["t_ini"] = time.time()
                    try: na_interface(lambda c: c.Navigate(alvo))
                    except Exception: _log("goto: " + traceback.format_exc())
            host_ok = True
            if host_hwnd and u.IsWindow(host_hwnd):
                host_ok = bool(u.IsWindowVisible(host_hwnd)) and not bool(u.IsIconic(host_hwnd))

            # espera a janela do programa aparecer (até 8 s); depois disso nunca fica escondido para sempre
            host_valido = bool(host_hwnd and u.IsWindow(host_hwnd)) or (time.time() - t_ini > 8)
            vis = bool(cfg.get("vis", True)) and host_ok and host_valido
            x = int(cfg.get("x", 0))
            y = int(cfg.get("y", 46))
            w = max(100, int(cfg.get("w", 800)))
            h = max(100, int(cfg.get("h", 600)))

            aid = cfg.get("animid")
            if aid and aid != last_anim:
                last_anim = aid
                if vis and last_rect and last_state and last_state[0]:
                    x0, y0, w0, h0 = last_rect
                    dur = max(0.05, float(cfg.get("anim", 320)) / 1000.0)
                    t0 = time.time()
                    while True:
                        p = min(1.0, (time.time() - t0) / dur)
                        e = 1 - (1 - p) ** 4
                        u.MoveWindow(child_hwnd, int(x0 + (x - x0) * e), int(y0 + (y - y0) * e),
                                     int(w0 + (w - w0) * e), int(h0 + (h - h0) * e), True)
                        if p >= 1.0:
                            break
                        time.sleep(0.008)
                    last_rect = (x, y, w, h)
                    last_state = (vis, x, y, w, h, bool(pip["ativo"]))
                    continue

            # economia: site escondido, sem som, sem pop-up e sem download por 60 s → suspende
            if (not vis) and not pip["ativo"] and not cfg.get("quente"):
                oculto_desde = oculto_desde or time.time()
                if not suspenso and time.time() - oculto_desde > 60 and not estado_info["tem_dl"]():
                    def _susp(c):
                        if getattr(c, "IsDocumentPlayingAudio", False): return
                        c.TrySuspendAsync()
                        _log("economia: site suspenso")
                    try: na_interface(_susp); suspenso = True
                    except Exception: pass
            else:
                oculto_desde = 0.0
                if suspenso:
                    suspenso = False
                    try: na_interface(lambda c: c.Resume())
                    except Exception: pass

            state = (vis, x, y, w, h, bool(pip["ativo"]))
            if state != last_state:
                last_state = state
                lock_inside_host(child_hwnd)
                if vis:
                    u.ShowWindow(child_hwnd, 5)  # SW_SHOW
                    u.MoveWindow(child_hwnd, x, y, w, h, True)
                    last_rect = (x, y, w, h)
                elif pip["ativo"]:
                    # vídeo no pop-up: a janela do site precisa continuar "visível" para o
                    # vídeo seguir sendo enviado, então fica fora da tela em vez de escondida
                    u.ShowWindow(child_hwnd, 4)  # SW_SHOWNOACTIVATE
                    u.MoveWindow(child_hwnd, -30000, -30000, w, h, True)
                else:
                    u.ShowWindow(child_hwnd, 0)  # SW_HIDE
            elif vis:
                # Trava de segurança: se algo empurrar o site para fora do lugar,
                # devolve na hora para a posição certa.
                atual = pos_atual(child_hwnd)
                solto = host_hwnd and u.GetParent(child_hwnd) != host_hwnd
                if solto or (atual is not None and atual != (x, y, w, h)):
                    lock_inside_host(child_hwnd)
                    u.MoveWindow(child_hwnd, x, y, w, h, True)
                last_rect = (x, y, w, h)

    def on_started():
        import threading
        threading.Thread(target=sync_loop, daemon=True).start()
        threading.Thread(target=vigia, daemon=True).start()
        hook_webview2(_win)

    # easy_drag=False: sem isso o pywebview deixa arrastar a janela segurando
    # em QUALQUER ponto da página (era isso que tirava o site do lugar).
    # hidden + fora da tela: evita o "quadradinho" piscando antes de encaixar no programa.
    # O sync_loop mostra a janela já no lugar certo.
    try:
        _win = webview.create_window(titulo, url, width=1000, height=700, x=-12000, y=-12000,
                                     frameless=True, easy_drag=False, hidden=True)
    except TypeError:
        _win = webview.create_window(titulo, url, width=1000, height=700, frameless=True)
    webview.start(on_started, storage_path=pasta, private_mode=False)

except Exception:
    try:
        log_p = os.path.join(_RAIZ_PROG, "dados", "log.txt")
        with open(log_p, "a", encoding="utf-8") as f:
            f.write("navegador_janela: " + traceback.format_exc() + "\n")
    except Exception:
        pass