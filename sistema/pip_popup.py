"""Janelinhas flutuantes (Picture-in-Picture) — TUDO sobre o pop-up fica neste arquivo.

Quem usa:
  • galeria  → caderno_nucleo.pyw (servidor): abre com pip_open() e recebe os cliques da janelinha por HTTP
  • navegador → navegador_janela.pyw: abre o vídeo do site na mesma janelinha e recebe os cliques por fila

Aqui ficam: a página da janelinha (PIP_HTML), tamanho/posição/proporção, arrastar, redimensionar,
zoom, transparência e clique fantasma. A parte da tela (aviso no canto do programa) fica em app/modulos/pip.js.
"""
import ctypes, re, time, uuid, threading, traceback

st = {"pips": {}, "poptok": ""}
PRIMARY_PORT = 0
_porta = lambda: 0
_hwnd_app = lambda: 0

def log(msg): pass

def my_hwnd(): return _hwnd_app()

def setup(estado=None, log_fn=None, porta_fn=None, hwnd_fn=None):
    """Liga o módulo ao programa que o usa (cada processo chama uma vez)."""
    global st, log, _porta, _hwnd_app
    if estado is not None: st = estado
    if log_fn: log = log_fn
    if porta_fn: _porta = porta_fn
    if hwnd_fn: _hwnd_app = hwnd_fn
    st.setdefault("pips", {}); st.setdefault("poptok", "")

# como a janelinha avisa o programa: pela rede (galeria) ou por uma fila lida pelo navegador
A_FETCH = "function a(x){fetch('http://127.0.0.1:__P__/api/pipact?k=__K__&id=__I__&a='+x).catch(function(){})}"
A_FILA = "function a(x){(window.__nvq=window.__nvq||[]).push(x)}"

PIP_HTML = """<!doctype html><meta charset=utf-8><style>html,body{margin:0;height:100%;overflow:hidden;background:#000}#m{width:100%;height:100%;object-fit:contain;display:block}#bar{position:fixed;top:0;left:0;right:0;display:flex;align-items:center;gap:6px;padding:10px;background:linear-gradient(#000b,#0000);opacity:0;transition:.2s;z-index:8}body:hover #bar,body:hover #vb{opacity:1}button{border:0;border-radius:6px;padding:4px 9px;background:#000b;color:#fff;cursor:pointer;font-size:13px}#sp{flex:1;min-width:0}#opw{display:flex;align-items:center;gap:4px;background:#000b;border-radius:6px;padding:2px 8px;color:#fff;font:12px sans-serif}#op{width:70px;cursor:pointer}#vb{display:none;position:fixed;left:0;right:0;bottom:0;padding:10px 10px 8px;background:linear-gradient(#0000,#000b);opacity:0;transition:.2s;align-items:center;gap:6px;font:12px sans-serif;color:#fff;z-index:8}#vl{width:56px}.rz{position:fixed;z-index:9}.rz[data-d=n]{left:10px;right:10px;top:0;height:5px;cursor:ns-resize}.rz[data-d=s]{left:10px;right:10px;bottom:0;height:5px;cursor:ns-resize}.rz[data-d=w]{top:10px;bottom:10px;left:0;width:5px;cursor:ew-resize}.rz[data-d=e]{top:10px;bottom:10px;right:0;width:5px;cursor:ew-resize}.rz[data-d=nw]{left:0;top:0;width:10px;height:10px;cursor:nwse-resize}.rz[data-d=se]{right:0;bottom:0;width:10px;height:10px;cursor:nwse-resize}.rz[data-d=ne]{right:0;top:0;width:10px;height:10px;cursor:nesw-resize}.rz[data-d=sw]{left:0;bottom:0;width:10px;height:10px;cursor:nesw-resize}#opb{display:none}@media (max-width:300px),(max-height:150px){#bar{padding:4px;gap:3px}button{padding:2px 6px;font-size:11px;border-radius:5px}#opw{display:none}#opb{display:inline-block}#vb{padding:4px 4px 3px;gap:3px}}@media (max-width:240px){#vl,#mu{display:none}}</style>__M__<div id=bar><button id=gh onclick="a('ghost')" title="Clique fantasma (use o ícone da bandeja para desligar)">&#128123;</button><span id=opw title="Transparência: arraste para a esquerda para deixar a janela mais transparente; todo à direita = sem transparência">&#9680;<input id=op type=range min=15 max=100 value=__O__></span><button id=opb title="Transparência (clique para trocar · ou Ctrl + roda do mouse)">&#9680;</button><span id=sp></span><button onclick="a('close')" title="Fechar">&#10005;</button></div><div id=vb><button id=pp>&#9208;</button><input id=sk type=range min=0 max=1000 value=0 style="flex:1;min-width:20px"><span id=tt>0:00</span><button id=mu title="Mudo">&#128266;</button><input id=vl type=range min=0 max=100 value=100></div><div class=rz data-d=n></div><div class=rz data-d=s></div><div class=rz data-d=w></div><div class=rz data-d=e></div><div class=rz data-d=nw></div><div class=rz data-d=ne></div><div class=rz data-d=sw></div><div class=rz data-d=se></div><script>(function(){var T=0;__A__window.a=a;['mousedown','pointerdown','touchstart'].forEach(function(ev){['opw','vb'].forEach(function(id){document.getElementById(id).addEventListener(ev,function(e){e.stopPropagation()})});document.querySelectorAll('#bar button').forEach(function(b){b.addEventListener(ev,function(e){e.stopPropagation()})});document.querySelectorAll('.rz').forEach(function(z){z.addEventListener(ev,function(e){e.stopPropagation();if(ev==='mousedown'){e.preventDefault();a('rs:'+z.getAttribute('data-d'))}})})});var op=document.getElementById('op');op.oninput=function(){var n=Date.now();if(n-T>60){T=n;a('op:'+(op.value/100))}};op.onchange=function(){a('op:'+(op.value/100))};function setOp(v){v=Math.max(15,Math.min(100,Math.round(v)));op.value=v;a('op:'+(v/100))}var ST=[100,80,60,40,25];document.getElementById('opb').onclick=function(){var c=+op.value,n=ST[0];for(var i=0;i<ST.length;i++){if(ST[i]<c-2){n=ST[i];break}}setOp(n)};var m=document.getElementById('m');function ar(w,h){if(w&&h)a('ar:'+w+':'+h)}if(!m)return;if(m.tagName==='IMG'){if(m.complete&&m.naturalWidth)ar(m.naturalWidth,m.naturalHeight);m.addEventListener('load',function(){ar(m.naturalWidth,m.naturalHeight)})}else{m.addEventListener('loadedmetadata',function(){ar(m.videoWidth,m.videoHeight)});if(m.readyState>0)ar(m.videoWidth,m.videoHeight);var vb=document.getElementById('vb'),pp=document.getElementById('pp'),sk=document.getElementById('sk'),tt=document.getElementById('tt'),mu=document.getElementById('mu'),vl=document.getElementById('vl'),drag=false;vb.style.display='flex';function f(t){t=Math.max(0,t|0);return (t/60|0)+':'+('0'+t%60).slice(-2)}pp.onclick=function(){m.paused?m.play():m.pause()};m.onplay=function(){pp.innerHTML='&#9208;'};m.onpause=function(){pp.innerHTML='&#9654;'};m.ontimeupdate=function(){if(!drag&&m.duration)sk.value=m.currentTime/m.duration*1000;tt.textContent=f(m.currentTime)+' / '+f(m.duration||0)};sk.oninput=function(){drag=true;if(m.duration)m.currentTime=sk.value/1000*m.duration};sk.onchange=function(){drag=false};function ic(){mu.innerHTML=(m.muted||m.volume===0)?'&#128263;':'&#128266;'}mu.onclick=function(){m.muted=!m.muted;vl.value=m.muted?0:m.volume*100;ic()};vl.oninput=function(){m.volume=vl.value/100;m.muted=m.volume===0;ic()}}addEventListener('wheel',function(e){if(e.ctrlKey||e.shiftKey){e.preventDefault();setOp(+op.value+(e.deltaY<0?8:-8));return}a(e.deltaY<0?'zoom+':'zoom-')},{passive:false})})();</script>"""
PIP_MINW, PIP_MINH = 170, 110
def _pip_hwnd(pid): return ctypes.windll.user32.FindWindowW(None, "PiP " + pid)
def _pip_rect(hw):
    from ctypes import wintypes as wt
    rc = wt.RECT(); ctypes.windll.user32.GetWindowRect(hw, ctypes.byref(rc)); return rc.left, rc.top, rc.right - rc.left, rc.bottom - rc.top
def _work_area():
    from ctypes import wintypes as wt
    rc = wt.RECT(); ctypes.windll.user32.SystemParametersInfoW(48, 0, ctypes.byref(rc), 0); return rc.left, rc.top, rc.right, rc.bottom
def _pip_place(hw, info, nw, nh, center=False):
    x, y, w, h = _pip_rect(hw); l, t, r, b = _work_area(); aw, ah = r - l, b - t
    ar = info.get("ar") or (nh / max(1, nw))
    nw, nh = max(PIP_MINW, int(nw)), max(PIP_MINH, int(nh))
    if nw > aw: nw, nh = aw, int(round(aw * ar))
    if nh > ah: nh, nw = ah, int(round(ah / ar))
    nx, ny = (int(x + w / 2 - nw / 2), int(y + h / 2 - nh / 2)) if center else (x, y)
    nx = max(l, min(nx, r - nw)); ny = max(t, min(ny, b - nh))
    ctypes.windll.user32.SetWindowPos(hw, 0, nx, ny, nw, nh, 0x4 | 0x10)
    info["last"] = (nw, nh)
def _pip_style(pid):
    try:
        info = st["pips"][pid]; u = ctypes.windll.user32; hw = _pip_hwnd(pid)
        if not hw: return
        ex = u.GetWindowLongW(hw, -20) | 0x80000 | 0x80
        ex = (ex | 0x20) if info["ghost"] else (ex & ~0x20)
        u.SetWindowLongW(hw, -20, ex); al = int(max(0.15, min(1, info["op"])) * 255)
        key = None
        if info.get("tr"):
            try:
                c = info["win"].native.TransparencyKey
                if c.A > 0: key = int(c.R) | (int(c.G) << 8) | (int(c.B) << 16)
            except Exception as e: log(f"pip key: {e}")
        if key is not None: u.SetLayeredWindowAttributes(hw, key, al, 3)
        else: u.SetLayeredWindowAttributes(hw, 0, al, 2)
    except Exception as e: log(f"pip style: {e}")
def _pip_fit(pid, hw, info):
    ar = info.get("ar")
    if not ar: return
    x, y, w, h = _pip_rect(hw)
    if w < 10 or h < 10 or info.get("rs"): return
    if abs(h / w - ar) <= 0.012 * ar and w >= PIP_MINW and h >= PIP_MINH: info["last"] = (w, h); return
    lw, lh = info.get("last") or (w, h)
    if abs(h - lh) / max(1, lh) > abs(w - lw) / max(1, lw): nw, nh = int(round(h / ar)), h
    else: nw, nh = w, int(round(w * ar))
    _pip_place(hw, info, nw, nh)
def _pip_resize_drag(pid, d):
    info = st.get("pips", {}).get(pid)
    if not info or info.get("rs"): return
    from ctypes import wintypes as wt
    u = ctypes.windll.user32; hw = _pip_hwnd(pid)
    if not hw: return
    info["rs"] = True
    try:
        x, y, w, h = _pip_rect(hw); ar = info.get("ar") or h / w; p0 = wt.POINT(); u.GetCursorPos(ctypes.byref(p0)); p = wt.POINT()
        l, t, r, b = _work_area(); mx, my = max(PIP_MINW, int(r - l)), max(PIP_MINH, int(b - t))
        while u.GetAsyncKeyState(0x01) & 0x8000:
            u.GetCursorPos(ctypes.byref(p)); dx, dy = p.x - p0.x, p.y - p0.y
            nw = w + dx if "e" in d else (w - dx if "w" in d else w); nh = h + dy if "s" in d else (h - dy if "n" in d else h)
            horiz, vert = ("e" in d or "w" in d), ("n" in d or "s" in d)
            if horiz and vert: byw = abs(nw - w) / w >= abs(nh - h) / h
            else: byw = horiz
            if byw: nw = max(PIP_MINW, min(mx, nw)); nh = int(round(nw * ar))
            else: nh = max(PIP_MINH, min(my, nh)); nw = int(round(nh / ar))
            if nh > my: nh = my; nw = int(round(nh / ar))
            if nw > mx: nw = mx; nh = int(round(nw * ar))
            nx = x + w - nw if "w" in d else x; ny = y + h - nh if "n" in d else y
            u.SetWindowPos(hw, 0, nx, ny, nw, nh, 0x4 | 0x10); info["last"] = (nw, nh)
            time.sleep(0.01)
    except Exception as e: log(f"pip resize: {e}")
    finally: info["rs"] = False
def _pip_watch(pid):
    armed = False
    while True:
        time.sleep(0.12)
        info = st.get("pips", {}).get(pid)
        if not info: return
        try:
            u = ctypes.windll.user32; hw = _pip_hwnd(pid)
            if not hw: continue
            _pip_fit(pid, hw, info)
            fg = (u.GetForegroundWindow() == hw)
            if info["ghost"]:
                if not fg: armed = True
                elif armed: info["ghost"] = False; armed = False; _pip_style(pid)
            else: armed = False
        except Exception: pass
def pip_open(d):
    global PRIMARY_PORT
    PRIMARY_PORT = _porta() or PRIMARY_PORT
    import webview, html as H_
    pid = uuid.uuid4().hex[:8]; w = max(PIP_MINW, int(d.get("w", 480))); h = max(PIP_MINH, int(d.get("h", 270)))
    src = str(d.get("src", ""))
    url = src if re.match(r"https?://", src) else f"http://127.0.0.1:{PRIMARY_PORT}/" + src.lstrip("/")
    media = d.get("html_media") or (f'<video id=m src="{H_.escape(url, True)}#t={float(d.get("start", 0))}" autoplay loop playsinline disablepictureinpicture></video>' if d.get("kind") == "video"
             else f'<img id=m src="{H_.escape(url, True)}">')
    op = max(0.15, min(1.0, float(d.get("opacity", 1))))
    page = PIP_HTML.replace("__A__", A_FILA if d.get("fila") else A_FETCH).replace("__M__", media).replace("__P__", str(PRIMARY_PORT)).replace("__K__", st["poptok"]).replace("__I__", pid).replace("__O__", str(int(round(op * 100))))
    page += d.get("extra_html", "")
    u = ctypes.windll.user32; sw, sh = u.GetSystemMetrics(0), u.GetSystemMetrics(1)
    kw = dict(html=page, width=w, height=h, x=sw - w - 24, y=sh - h - 80, on_top=True, frameless=True, easy_drag=True, resizable=True, min_size=(PIP_MINW, PIP_MINH))
    tr = bool(d.get("transparent")) and d.get("kind") != "video"
    try: win = webview.create_window("PiP " + pid, transparent=tr, **kw) if tr else webview.create_window("PiP " + pid, **kw)
    except TypeError: win = webview.create_window("PiP " + pid, **kw); tr = False
    st.setdefault("pips", {})[pid] = {"win": win, "op": op, "ghost": bool(d.get("ghost")), "w": w, "h": h, "kind": d.get("kind", "img"), "ar": h / w, "tr": tr}
    def later(): time.sleep(1.2); _pip_style(pid)
    threading.Thread(target=later, daemon=True).start()
    threading.Thread(target=_pip_watch, args=(pid,), daemon=True).start()
    return {"ok": True, "id": pid}
def pip_act(pid, a):
    info = st.get("pips", {}).get(pid)
    if not info: return
    try:
        if a == "close": st["pips"].pop(pid, None); threading.Thread(target=lambda: info["win"].destroy(), daemon=True).start(); return
        if a.startswith("rs:"): threading.Thread(target=_pip_resize_drag, args=(pid, a[3:]), daemon=True).start(); return
        if a == "ghost": info["ghost"] = not info["ghost"]
        elif a == "op-": info["op"] = max(0.15, info["op"] - 0.1)
        elif a == "op+": info["op"] = min(1, info["op"] + 0.1)
        elif a.startswith("op:"): info["op"] = max(0.15, min(1.0, float(a[3:])))
        elif a.startswith("ar:"):
            _, x, y = a.split(":"); x, y = float(x), float(y)
            if x > 0 and y > 0: info["ar"] = y / x; info["last"] = None
        elif a in ("zoom+", "zoom-"):
            f = 1.1 if a == "zoom+" else 1 / 1.1; hw = _pip_hwnd(pid)
            if hw:
                x, y, w, h = _pip_rect(hw); nw = int(w * f); nh = int(round(nw * info["ar"])) if info.get("ar") else int(h * f)
                _pip_place(hw, info, nw, nh, center=True)
        _pip_style(pid)
    except Exception as e: log(f"pip act: {e}")
def pip_all(a):
    for pid in list(st.get("pips", {})): pip_act(pid, a)
def pip_states(extra=None):
    app = None; res = []
    try:
        from ctypes import wintypes as wt
        u = ctypes.windll.user32; h = my_hwnd()
        if h:
            rc = wt.RECT(); u.GetClientRect(h, ctypes.byref(rc)); pt = wt.POINT(0, 0); u.ClientToScreen(h, ctypes.byref(pt))
            app = {"x": pt.x, "y": pt.y, "w": rc.right - rc.left, "h": rc.bottom - rc.top}
    except Exception as e: log(f"pip app rect: {e}")
    for k, v in list(st.get("pips", {}).items()):
        d = {"id": k, "ghost": v["ghost"], "kind": v.get("kind", "img")}
        try:
            hw = _pip_hwnd(k)
            if hw: x, y, w, h = _pip_rect(hw); d.update({"x": x, "y": y, "w": w, "h": h})
        except Exception: pass
        if app: d["app"] = app
        res.append(d)
    for d in (extra or []):
        if app: d["app"] = app
        res.append(d)
    return res

