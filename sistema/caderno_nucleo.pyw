# Núcleo do Meu Caderno. NÃO precisa abrir este arquivo: use o MeuCaderno.bat (mesma pasta do index.html).
# Cria uma janela própria (pywebview + WebView2), sem barra de endereço, abas ou extensões.
import os, sys, json, time, uuid, socket, threading, subprocess, webbrowser, mimetypes, zipfile, shutil, traceback, math
from urllib.parse import urlparse, parse_qs
from http.server import ThreadingHTTPServer, BaseHTTPRequestHandler
import hashlib, hmac, tempfile, io, re, faulthandler, ctypes

B = os.path.dirname(os.path.abspath(__file__))   # pasta do código (sistema\, ou a própria raiz no formato antigo)
R = os.path.dirname(B) if os.path.basename(B).lower() == "sistema" else B   # raiz: onde ficam dados\ e os atalhos
if R != B and not any(os.path.exists(os.path.join(R, m)) for m in (".git", ".dev")):   # esconde a pasta sistema (a sua, de desenvolvedor, fica visível)
    try:
        _a = ctypes.windll.kernel32.GetFileAttributesW(B)
        if _a != -1 and not (_a & 2): ctypes.windll.kernel32.SetFileAttributesW(B, _a | 2)
    except Exception: pass
DIR = os.path.join(R, "dados"); M = os.path.join(DIR, "midia"); SPL = os.path.join(DIR, "splash")
RUF = os.path.join(DIR, "ruffle")
F = os.path.join(DIR, "dados.json"); LOG = os.path.join(DIR, "log.txt")
for d in (M, SPL): os.makedirs(d, exist_ok=True)
TEMPD = os.path.join(DIR, "temp")   # arquivos temporários ficam AQUI (portátil), não no TEMP do Windows
try: os.makedirs(TEMPD, exist_ok=True); tempfile.tempdir = TEMPD
except Exception: pass

def log(msg):
    try:
        with open(LOG, "a", encoding="utf-8") as f:
            f.write(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {msg}\n")
    except Exception: pass

def gerar_estrutura():
    """Cria app/ESTRUTURA.txt listando os arquivos/módulos de app/ (para mandar no lugar de prints)."""
    try:
        app = os.path.join(B, "app"); mod = os.path.join(app, "modulos")
        L = [f"ESTRUTURA DO PROGRAMA — gerado em {time.strftime('%d/%m/%Y %H:%M:%S')}", ""]
        L.append("RAIZ:")
        for n in sorted(os.listdir(B)):
            p = os.path.join(B, n)
            if os.path.isfile(p): L.append(f"  {n}  ({os.path.getsize(p)//1024} KB)")
        idx = os.path.join(B, "index.html")
        if os.path.exists(idx):
            srcs = re.findall(r'src=["\']([^"\']+\.js)["\']', open(idx, encoding="utf-8", errors="ignore").read())
            if srcs:
                L += ["", "ORDEM DE CARREGAMENTO NO index.html:"] + [f"  {i}. {x}" for i, x in enumerate(srcs, 1)]
        def desc(p):
            t = open(p, encoding="utf-8", errors="ignore").read()
            out = [f"  {os.path.basename(p)}  ({os.path.getsize(p)//1024} KB, {t.count(chr(10))+1} linhas)"]
            fn = sorted(set(re.findall(r'function\s+(v[A-Z]\w*)\s*\(', t)))
            if fn: out.append("      telas: " + ", ".join(fn))
            for a, r in re.findall(r'registrarAba\(\s*[\'"]([^\'"]+)[\'"]\s*,\s*[\'"]([^\'"]+)[\'"]', t):
                out.append(f"      aba registrada: {a} -> {r}")
            return out
        L += ["", "PASTA app/:"]
        if os.path.isdir(app):
            for n in sorted(os.listdir(app)):
                p = os.path.join(app, n)
                if os.path.isfile(p):
                    if n.endswith(".js"): L += desc(p)
                    elif n != "ESTRUTURA.txt": L.append(f"  {n}  ({os.path.getsize(p)//1024} KB)")
        L += ["", "PASTA app/modulos/ (carregados em ordem alfabética):"]
        if os.path.isdir(mod):
            for n in sorted(os.listdir(mod)):
                p = os.path.join(mod, n)
                if n.endswith(".js"): L += desc(p)
                elif os.path.isfile(p): L.append(f"  {n}  (IGNORADO: não termina em .js)")
        with open(os.path.join(app, "ESTRUTURA.txt"), "w", encoding="utf-8") as f: f.write("\n".join(L) + "\n")
    except Exception as e: log(f"gerar_estrutura: {e}")

if os.path.exists(F):
    if not os.path.exists(F + ".original"): shutil.copy2(F, F + ".original")
    shutil.copy2(F, F + ".bak")

TK = uuid.uuid4().hex
st = {"ping": time.time(), "bye": 0, "seen": False, "quit": False}
RUN = r"Software\Microsoft\Windows\CurrentVersion\Run"
PRIMARY_PORT = 47200
_window = None
EXTRA = {'.css': 'text/css', '.wasm': 'application/wasm', '.js': 'text/javascript', '.swf': 'application/x-shockwave-flash'}
_webview_module = None


def auto_get():
    try:
        import winreg
        return winreg.QueryValueEx(winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN), "MeuCaderno")[0]
    except Exception: return False


def auto_set(on):
    import winreg
    startup_lnk(False)   # só a chave Run do registro inicia o programa; o atalho antigo (duplicado, minimizado) é removido
    k = winreg.OpenKey(winreg.HKEY_CURRENT_USER, RUN, 0, winreg.KEY_SET_VALUE)
    if on:
        exe = sys.executable.replace("python.exe", "pythonw.exe")
        winreg.SetValueEx(k, "MeuCaderno", 0, winreg.REG_SZ, f'"{exe}" "{os.path.abspath(__file__)}" --bg')
    else:
        try: winreg.DeleteValue(k, "MeuCaderno")
        except OSError: pass


A2 = os.path.join(DIR, "_b")
try:
    _old = os.path.join(DIR, "area2")
    if os.path.isdir(_old) and not os.path.exists(A2): os.rename(_old, A2)
except Exception as _e: log(f"migrar pasta: {_e}")
MAGIC = b"MCE1"; TMPS = []
st["poptok"] = uuid.uuid4().hex; st["area"] = 1; st["key"] = None   # sempre começa na área principal


def area_dir():
    d = DIR if st["area"] == 1 else A2
    os.makedirs(d, exist_ok=True); return d
def AM(): d = os.path.join(area_dir(), "midia"); os.makedirs(d, exist_ok=True); return d
def ASPL(): d = os.path.join(area_dir(), "splash"); os.makedirs(d, exist_ok=True); return d
def png_i(): return os.path.join(area_dir(), "icone_app.png")
def ico_i(): return os.path.join(area_dir(), "icone_app.ico")
def resolve(d, name):
    f = os.path.join(d, name)
    if os.path.exists(f): return f
    g = os.path.join(d, os.path.splitext(name)[0] + ".dat")
    return g if os.path.exists(g) else f
# ---------------------------------------------------------------------------------------------
# ARQUIVOS: midia/ (em uso) · lixeira/ (itens na lixeira, comprimidos) · historico/ (presets e ícones que não somem)
# Tudo é decidido pelo conteúdo do dados.json a cada salvamento — por isso arruma sozinho o que já estava na lixeira.
# ---------------------------------------------------------------------------------------------
_ORG_LOCK = threading.Lock(); _ORG_AGAIN = [False]; _CMP_LOCK = threading.Lock()
HEX10 = re.compile(r"\b[0-9a-f]{10}\b")
IMG_C = (".jpg", ".jpeg", ".png", ".webp"); VID_C = (".mp4", ".mov", ".m4v", ".mkv", ".webm")
def ALIX(): d = os.path.join(area_dir(), "lixeira"); os.makedirs(d, exist_ok=True); return d
def AHIST(): d = os.path.join(DIR, "historico"); os.makedirs(d, exist_ok=True); return d   # uma pasta só para todos os históricos
def _stems(o, out):
    if isinstance(o, str): out.update(HEX10.findall(o))
    elif isinstance(o, list):
        for x in o: _stems(x, out)
    elif isinstance(o, dict):
        for v in o.values(): _stems(v, out)   # só valores (chaves, como a posição dos vídeos, não seguram arquivo)
def _is_stem(f): return len(os.path.splitext(f)[0]) == 10 and all(c in "0123456789abcdef" for c in os.path.splitext(f)[0])
def _rm(p):
    try: os.remove(p)
    except FileNotFoundError: pass
    except Exception as e: log("apagar %s: %s" % (p, e))
def limpar_orfaos(base):
    if _ORG_LOCK.acquire(blocking=False):
        try:
            while True:
                _ORG_AGAIN[0] = False
                try: _organizar(base)
                except Exception as e: log("organizar: %s\n%s" % (e, traceback.format_exc()))
                if not _ORG_AGAIN[0]: break
        finally: _ORG_LOCK.release()
    else: _ORG_AGAIN[0] = True
def _organizar(base):
    if base != area_dir(): return
    D = json.loads(read_plain(os.path.join(base, "dados.json")).decode("utf-8"))
    if not isinstance(D, dict) or not isinstance(D.get("items"), list): return
    tr = set(); _stems(D.get("trash", []), tr)
    live = set(); _stems({k: v for k, v in D.items() if k != "trash"}, live); tr -= live
    mid, spl, lix = os.path.join(base, "midia"), os.path.join(base, "splash"), os.path.join(base, "lixeira")
    os.makedirs(lix, exist_ok=True); agora = time.time()
    old = os.path.join(base, "_removidos")
    if os.path.isdir(old):
        for f in os.listdir(old): _rm(os.path.join(old, f))
        try: os.rmdir(old)
        except Exception: pass
    vazio = not D["items"] and not D.get("trash")
    idx_p = os.path.join(lix, "_comprimidos.json")
    try: idx = json.load(open(idx_p, encoding="utf-8"))
    except Exception: idx = {}
    if os.path.isdir(mid):
        for f in os.listdir(mid):
            if not _is_stem(f): continue
            stem, pth = os.path.splitext(f)[0], os.path.join(mid, f)
            if stem in live: continue
            if stem in tr:
                try: os.replace(pth, os.path.join(lix, f))
                except Exception as e: log("para a lixeira: %s" % e)
            elif not vazio and agora - os.path.getmtime(pth) > 600: _rm(pth)
    if os.path.isdir(spl):
        for f in os.listdir(spl):
            if not _is_stem(f): continue
            stem, pth = os.path.splitext(f)[0], os.path.join(spl, f)
            if stem not in live and stem not in tr and not vazio and agora - os.path.getmtime(pth) > 600: _rm(pth)
    pend = []
    for f in os.listdir(lix):
        pth = os.path.join(lix, f)
        if not _is_stem(f):
            if f.endswith(".tmp") or f.startswith("_c_"): _rm(pth)
            continue
        stem = os.path.splitext(f)[0]
        if stem in live:
            os.makedirs(mid, exist_ok=True)
            try: os.replace(pth, os.path.join(mid, f)); idx.pop(f, None)
            except Exception as e: log("restaurar: %s" % e)
        elif stem in tr:
            if f not in idx: pend.append(f)
        elif not vazio: _rm(pth); idx.pop(f, None)
    for f in list(idx):
        if not os.path.exists(os.path.join(lix, f)): idx.pop(f, None)
    try: json.dump(idx, open(idx_p, "w", encoding="utf-8"))
    except Exception: pass
    if pend and st["area"] == 1: threading.Thread(target=_comprimir_lixeira, args=(lix, pend), daemon=True).start()
def _comprimir_lixeira(lix, nomes):
    if not _CMP_LOCK.acquire(blocking=False): return
    try:
        idx_p = os.path.join(lix, "_comprimidos.json")
        for f in nomes:
            pth = os.path.join(lix, f); ext = os.path.splitext(f)[1].lower()
            if not os.path.isfile(pth): continue
            antes = os.path.getsize(pth); out = os.path.join(lix, "_c_" + f)
            try:
                if ext in IMG_C:
                    from PIL import Image
                    im = Image.open(pth); im.load(); im.thumbnail((1280, 1280))
                    if ext in (".jpg", ".jpeg"): im.convert("RGB").save(out, "JPEG", quality=55, optimize=True)
                    elif ext == ".webp": im.save(out, "WEBP", quality=55, method=6)
                    else: im.convert("RGBA").quantize(256, method=Image.FASTOCTREE).save(out, "PNG", optimize=True)
                elif ext in VID_C or ext == ".gif":
                    ff = ffbin()
                    if not ff: continue
                    if ext == ".gif": args = ["-vf", "fps=12,scale=iw/2:-2:flags=lanczos,split[a][b];[a]palettegen[p];[b][p]paletteuse"]
                    elif ext == ".webm": args = ["-vf", "scale=-2:'min(480,ih)'", "-c:v", "libvpx-vp9", "-crf", "42", "-b:v", "0", "-deadline", "realtime", "-cpu-used", "8", "-c:a", "libopus", "-b:a", "48k"]
                    else: args = ["-vf", "scale=-2:'min(480,ih)'", "-c:v", "libx264", "-crf", "33", "-preset", "veryfast", "-c:a", "aac", "-b:a", "64k"]
                    r = subprocess.run([ff, "-y", "-hide_banner", "-loglevel", "error", "-i", pth] + args + [out], capture_output=True, timeout=3 * 3600, creationflags=_hidden())
                    if r.returncode: raise Exception((r.stderr or b"").decode("utf-8", "ignore")[-200:])
                else: continue
                if os.path.exists(out) and os.path.getsize(out) < antes * 0.9:
                    ainda = os.path.exists(pth)
                    if ainda: os.replace(out, pth)
                else: _rm(out)
                try: idx = json.load(open(idx_p, encoding="utf-8"))
                except Exception: idx = {}
                if os.path.exists(pth): idx[f] = {"antes": antes, "depois": os.path.getsize(pth)}
                json.dump(idx, open(idx_p, "w", encoding="utf-8"))
            except Exception as e:
                log("comprimir %s: %s" % (f, e)); _rm(out)
                try:
                    try: idx = json.load(open(idx_p, encoding="utf-8"))
                    except Exception: idx = {}
                    idx[f] = {"erro": str(e)[:80]}; json.dump(idx, open(idx_p, "w", encoding="utf-8"))
                except Exception: pass
    finally: _CMP_LOCK.release()
def hist_ler(nome):
    try: return json.load(open(os.path.join(AHIST(), nome + ".json"), encoding="utf-8"))
    except Exception: return {}
def hist_gravar(nome, d):
    p = os.path.join(AHIST(), nome + ".json"); json.dump(d, open(p + ".tmp", "w", encoding="utf-8"), ensure_ascii=False); os.replace(p + ".tmp", p)
def hist_colher(raw):
    try:
        if st["area"] != 1: return
        D = json.loads(raw.decode("utf-8")); pre = hist_ler("presets"); mud = False
        for it in list(D.get("items", [])) + list(D.get("trash", [])):
            for f in it.get("files", []) or []:
                if f.get("k") != "flash": continue
                key = f.get("o") or os.path.basename(f.get("local") or "")
                if not key: continue
                ent = {k: f[k] for k in ("macros", "macroAuto", "macroSpeed", "mask", "lbox", "coverK") if f.get(k) not in (None, [], {})}
                cov = f.get("cover")
                if cov:
                    ce = os.path.splitext(cov)[1]; hn = "capa_" + hashlib.md5(key.encode("utf-8")).hexdigest()[:12] + ce; hp = os.path.join(AHIST(), hn)
                    src = resolve(AM(), cov)
                    if not os.path.exists(src): src = resolve(ALIX(), cov)
                    if not os.path.exists(hp) and os.path.exists(src) and not is_enc(src): shutil.copyfile(src, hp)
                    if os.path.exists(hp): ent["capa"] = hn
                if ent and pre.get(key) != ent: pre[key] = ent; mud = True
        if mud: hist_gravar("presets", pre)
    except Exception as e: log("histórico: %s" % e)
def hist_icone(b):
    try:
        if st["area"] != 1 or not b: return
        h = hashlib.md5(b).hexdigest()[:10]
        for f in os.listdir(AHIST()):
            if f.startswith("icone_") and f.endswith("_" + h + ".png"): return
        open(os.path.join(AHIST(), "icone_%s_%s.png" % (time.strftime("%Y%m%d-%H%M%S"), h)), "wb").write(b)
    except Exception as e: log("histórico de ícone: %s" % e)
def disk_name(name): return os.path.splitext(name)[0] + ".dat" if (st["area"] == 2 and st["key"]) else name
def AF(): return os.path.join(area_dir(), "dados.json")


def _ks(key, nonce, start, n):
    out = bytearray(); blk = start // 32; skip = start % 32
    while len(out) < n + skip:
        out += hmac.new(key, nonce + blk.to_bytes(8, "big"), hashlib.sha256).digest(); blk += 1
    return bytes(out[skip:skip + n])
def _xor(a, b): return (int.from_bytes(a, "big") ^ int.from_bytes(b, "big")).to_bytes(len(a), "big") if a else b""
MAGIC2 = b"MCE2"; SEG = 1 << 20
def _seg_ks(key, nonce, i): return hashlib.shake_256(key + nonce + i.to_bytes(8, "big")).digest(SEG)
def enc_bytes(data, key):
    nonce = os.urandom(16); out = bytearray()
    for i in range(0, len(data), SEG):
        ch = data[i:i + SEG]; out += _xor(ch, _seg_ks(key, nonce, i // SEG)[:len(ch)])
    return MAGIC2 + nonce + bytes(out)
def is_enc(f):
    try:
        with open(f, "rb") as h: return h.read(4) in (MAGIC, MAGIC2)
    except Exception: return False
def dec_range(f, key, a, n):
    with open(f, "rb") as h:
        magic = h.read(4); nonce = h.read(16)
        if magic == MAGIC:
            h.seek(20 + a); c = h.read(n); return _xor(c, _ks(key, nonce, a, len(c)))
        out = bytearray(); pos = a; end = a + n
        while pos < end:
            off = pos % SEG; take = min(SEG - off, end - pos)
            h.seek(20 + pos); c = h.read(take)
            if not c: break
            out += _xor(c, _seg_ks(key, nonce, pos // SEG)[off:off + len(c)]); pos += len(c)
        return bytes(out)
def read_plain(f):
    if is_enc(f):
        if not st["key"]: raise PermissionError("bloqueado")
        return dec_range(f, st["key"], 0, os.path.getsize(f) - 20)
    with open(f, "rb") as h: return h.read()
def write_area_file(f, data):
    b = enc_bytes(data, st["key"]) if st["area"] == 2 and st["key"] else data
    open(f + ".tmp", "wb").write(b); os.replace(f + ".tmp", f)
def plain_path(f, name=None):
    if not is_enc(f): return f
    d = tempfile.mkdtemp(prefix="mc_"); TMPS.append(d); p = os.path.join(d, os.path.basename(name or f))
    open(p, "wb").write(read_plain(f)); return p
def pass2():
    try: return bytes(int(x, 2) for x in open(os.path.join(A2, "senha.bin")).read().split()).decode("utf-8")
    except Exception: return None
def key_for(pw):
    salt = bytes.fromhex(json.load(open(os.path.join(A2, "cripto.json")))["salt"])
    return hashlib.pbkdf2_hmac("sha256", pw.encode("utf-8"), salt, 200000)
def a2_files():
    out = []
    for sub in ("", "midia", "splash"):
        d = os.path.join(A2, sub)
        if os.path.isdir(d): out += [os.path.join(d, n) for n in os.listdir(d) if os.path.isfile(os.path.join(d, n)) and (sub or n == "dados.json")]
    return out
def set_pass2(new):
    os.makedirs(A2, exist_ok=True)
    plain = {f: read_plain(f) for f in a2_files()}
    if new:
        salt = os.urandom(16); json.dump({"salt": salt.hex()}, open(os.path.join(A2, "cripto.json"), "w"))
        open(os.path.join(A2, "senha.bin"), "w").write(" ".join(format(c, "08b") for c in new.encode("utf-8")))
        key = hashlib.pbkdf2_hmac("sha256", new.encode("utf-8"), salt, 200000)
    else:
        key = None
        for n in ("cripto.json", "senha.bin"):
            try: os.remove(os.path.join(A2, n))
            except OSError: pass
    st["key"] = key
    for f, d in plain.items():
        g = f
        if key and os.path.basename(os.path.dirname(f)) in ("midia", "splash") and not f.endswith(".dat"): g = os.path.splitext(f)[0] + ".dat"
        write_area_file(g, d)
        if g != f:
            try: os.remove(f)
            except OSError: pass


def migrate_a2():
    try:
        for f in a2_files():
            try:
                with open(f, "rb") as h: old = h.read(4) == MAGIC
                if old and st.get("key"): write_area_file(f, read_plain(f))
            except Exception as e: log(f"migrar {f}: {e}")
    except Exception as e: log(f"migrar: {e}")
def default_icon():
    p = os.path.join(DIR, "icone_padrao.png")
    if not os.path.exists(p):
        try:
            from PIL import Image, ImageDraw
            im = Image.new("RGBA", (256, 256), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
            d.rounded_rectangle((8, 8, 248, 248), 52, fill=(124, 156, 255, 255)); d.rounded_rectangle((70, 52, 196, 204), 14, fill=(255, 255, 255, 255))
            for y in (88, 118, 148): d.line((92, y, 174, y), fill=(124, 156, 255, 255), width=8)
            im.save(p)
        except Exception as e: log(f"icone padrão: {e}")
    return p
def icon_bytes():
    p = png_i()
    if os.path.exists(p):
        try: return read_plain(p)
        except Exception: pass
    return open(default_icon(), "rb").read()
def icon_src():
    p = png_i(); return p if os.path.exists(p) else default_icon()
def startup_lnk(on):
    try:
        d = os.path.join(os.environ.get("APPDATA", ""), "Microsoft", "Windows", "Start Menu", "Programs", "Startup"); p = os.path.join(d, "MeuCaderno.lnk")
        if not on:
            if os.path.exists(p): os.remove(p)
            return
        q = lambda x: x.replace("'", "''"); exe = sys.executable.replace("python.exe", "pythonw.exe"); args = '"' + os.path.abspath(__file__) + '" --bg'
        ps = "$s=(New-Object -ComObject WScript.Shell).CreateShortcut('" + q(p) + "');$s.TargetPath='" + q(exe) + "';$s.Arguments='" + q(args) + "';$s.WorkingDirectory='" + q(B) + "';$s.WindowStyle=7;$s.Save()"
        subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, timeout=30, creationflags=0x08000000 if os.name == "nt" else 0)
    except Exception as e: log(f"startup: {e}")
POP_HTML = """<!doctype html><meta charset=utf-8><style>*{box-sizing:border-box}body{margin:0;font:14px Segoe UI,sans-serif;background:#1c1e23;color:#eee;border:1px solid #555;height:100vh;display:flex;flex-direction:column;padding:14px 16px;user-select:none}h3{margin:0 0 6px;font-size:16px}p{margin:0 0 auto;color:#bbb}.r{display:flex;gap:8px;justify-content:flex-end}button{padding:8px 14px;border-radius:8px;border:1px solid #555;background:#2a2d33;color:#eee;cursor:pointer}button.p{background:#7c9cff;color:#111;border:0}</style><h3>&#9200; __T__</h3><p>__X__</p><div class=r><button onclick="a('snooze')">Soneca __S__ min</button><button class=p onclick="a('off')">Desligar</button></div><script>function a(x){fetch('http://127.0.0.1:__P__/api/pop?k=__K__&id=__I__&a='+x).catch(()=>{})}</script>"""
def show_popup(title, text, aid, snooze):
    import html as H_
    try:
        import webview, ctypes
        u = ctypes.windll.user32; sw, sh = u.GetSystemMetrics(0), u.GetSystemMetrics(1); w, h = 380, 170
        page = POP_HTML.replace("__T__", H_.escape(title)).replace("__X__", H_.escape(text)).replace("__S__", str(int(snooze))).replace("__P__", str(PRIMARY_PORT)).replace("__K__", st["poptok"]).replace("__I__", H_.escape(aid, True))
        win = webview.create_window("Alarme", html=page, width=w, height=h, x=sw - w - 16, y=sh - h - 70, on_top=True, frameless=True, resizable=False, easy_drag=True)
        st.setdefault("pops", {})[aid] = win; return True
    except Exception as e: log(f"popup: {e}"); return False
# ---- PiP (janelinha flutuante): o funcionamento fica em pip_popup.py, compartilhado com o navegador ----
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import pip_popup as PP
try:
    import atualizador as ATU   # atualização pelo GitHub (veja atualizador.py)
except Exception as _e:
    ATU = None; log(f"atualizador indisponível: {_e}")
PP.setup(st, lambda m: log(m), lambda: PRIMARY_PORT, lambda: my_hwnd())
def pip_open(d): return PP.pip_open(d)
def nav_pips():
    res = []
    for k, v in list(NAV_PROCS.items()):
        try:
            with open(v["ctl"] + ".info", encoding="utf-8") as fh: p = json.load(fh).get("pip")
        except Exception: continue
        if p: res.append({"id": "nav~" + k.replace("|", "~"), "ghost": bool(p.get("ghost")), "kind": "video",
                          "x": p["x"], "y": p["y"], "w": p["w"], "h": p["h"]})
    return res
def pip_act(pid, a):
    if str(pid).startswith("nav~"):      # vídeo de um site do navegador embutido
        nav_api("cmd", {"key": pid[4:].replace("~", "|"), "cmd": "pip" + a}); return
    PP.pip_act(pid, a)
def pip_all(a):
    PP.pip_all(a)
    for p in nav_pips(): pip_act(p["id"], a)
def pip_states(): return PP.pip_states(extra=nav_pips())

# ---- ferramentas: compressor de vídeo e ampliador (ffmpeg / waifu2x) ----
JOBS = {}
TOOLS = os.path.join(DIR, "ferramentas")
def ffbin(name="ffmpeg"):
    p = os.path.join(TOOLS, name + ".exe")
    return p if os.path.exists(p) else shutil.which(name)
def w2x_bin():
    for root, _d, files in os.walk(os.path.join(TOOLS, "waifu2x")):
        if "waifu2x-ncnn-vulkan.exe" in files: return os.path.join(root, "waifu2x-ncnn-vulkan.exe")
    return shutil.which("waifu2x-ncnn-vulkan")
def _hidden(): return 0x08000000 if os.name == "nt" else 0
def _gh_asset(repo, must, mustnot=()):
    import urllib.request
    hd = {"User-Agent": "MeuCaderno"}
    rels = json.load(urllib.request.urlopen(urllib.request.Request(f"https://api.github.com/repos/{repo}/releases?per_page=8", headers=hd), timeout=30))
    for r in rels:
        for a in r.get("assets", []):
            n = a["name"].lower()
            if all(m in n for m in must) and not any(m in n for m in mustnot): return a["browser_download_url"]
    return None
def _download(url, job, label):
    import urllib.request
    req = urllib.request.Request(url, headers={"User-Agent": "MeuCaderno"}); r = urllib.request.urlopen(req, timeout=60)
    total = int(r.headers.get("Content-Length") or 0); buf = bytearray()
    while True:
        ch = r.read(262144)
        if not ch: break
        buf += ch
        if total: job.update(pct=int(len(buf) * 100 / total), msg=f"Baixando {label}…")
    return bytes(buf)
def _src_path(d):
    if d.get("midia"): return plain_path(resolve(AM(), os.path.basename(d["midia"])), os.path.basename(d["midia"]))
    return d.get("path", "")
def _save_out(path):
    ext = os.path.splitext(path)[1].lower() or ".bin"; n = uuid.uuid4().hex[:10] + ext
    dst = os.path.join(AM(), disk_name(n))
    if st["area"] == 2 and st["key"]: write_area_file(dst, open(path, "rb").read())
    else: shutil.copyfile(path, dst)
    return n
def _probe(f):
    try:
        r = subprocess.run([ffbin("ffprobe") or "ffprobe", "-v", "error", "-show_entries", "format=duration", "-of", "default=nk=1:nw=1", f], capture_output=True, text=True, timeout=60, creationflags=_hidden())
        return float(r.stdout.strip() or 0)
    except Exception: return 0.0
def _run_ffmpeg(args, job, dur=0, base=0, span=100):
    p = subprocess.Popen([ffbin()] + ["-y", "-hide_banner", "-loglevel", "error", "-progress", "pipe:1", "-nostats"] + args, stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, creationflags=_hidden())
    for line in p.stdout:
        if line.startswith("out_time_ms=") and dur:
            try: job.update(pct=min(99, int(base + span * min(1, int(line.split("=")[1]) / 1e6 / dur))))
            except Exception: pass
    p.wait()
    if p.returncode: raise Exception((p.stderr.read() or "erro no ffmpeg")[-300:])
def _has_audio(f):
    try:
        r = subprocess.run([ffbin("ffprobe") or "ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index", "-of", "csv=p=0", f], capture_output=True, text=True, timeout=60, creationflags=_hidden())
        return bool(r.stdout.strip())
    except Exception: return False
_ENC = {}
def _encoders():
    if not _ENC:
        try: _ENC["t"] = subprocess.run([ffbin(), "-hide_banner", "-encoders"], capture_output=True, text=True, timeout=30, creationflags=_hidden()).stdout
        except Exception: _ENC["t"] = ""
    return _ENC["t"]
def _atracks(f):  # lista as faixas de áudio do arquivo (None = não deu para ler: sem ffprobe ou erro)
    try:
        ff = ffbin("ffprobe")
        if not ff: return None
        r = subprocess.run([ff, "-v", "error", "-select_streams", "a", "-show_entries", "stream=channels:stream_tags=language,title", "-of", "json", f], capture_output=True, text=True, timeout=60, creationflags=_hidden())
        if r.returncode: return None
        out = []
        for s in json.loads(r.stdout or "{}").get("streams", []):
            tg = s.get("tags") or {}; lg = tg.get("language", "")
            out.append({"ch": s.get("channels") or 0, "lg": "" if lg == "und" else lg, "tt": tg.get("title", "")})
        return out
    except Exception: return None
def _isn(v): return isinstance(v, (int, float)) and not isinstance(v, bool)
def _fn(v): return ("%.5f" % v).rstrip("0").rstrip(".") if isinstance(v, float) else str(v)
def _ex(v): return _fn(float(v)) if _isn(v) else "(%s)" % v
def _ev(n): return max(2, int(round(n)) // 2 * 2)
def _spd(c):  # velocidade do clipe (1 = normal), limitada a 0,001x ... 10000x
    try: v = float(c.get("spd", 1) or 1)
    except Exception: v = 1.0
    return min(10000.0, max(0.001, v)) if v > 0 else 1.0
def _atempo(r):  # o atempo só aceita 0,5..2 por vez: encadeia quantos forem precisos
    ch = []
    while r > 2.0: ch.append("atempo=2.0"); r /= 2.0
    while r < 0.5: ch.append("atempo=0.5"); r *= 2.0
    if abs(r - 1) > 1e-6: ch.append("atempo=%.6f" % r)
    return ch
def _afx(c):  # filtros de velocidade do áudio: normal (mesmo tom) ou com efeito (tom muda junto)
    sp = _spd(c)
    if abs(sp - 1) <= 1e-6: return ""
    if c.get("apt"):
        pf = min(20.0, max(0.05, sp))
        ch = ["asetrate=%d" % int(round(48000 * pf)), "aresample=48000"] + _atempo(sp / pf)
    else: ch = _atempo(sp)
    return "," + ",".join(ch) if ch else ""
def render_cmd(d, src_of, audio_of, gpu=None, tmpdir=None):
    W = _ev(d["w"]); H = _ev(d["h"]); fps = max(1.0, min(120.0, float(d.get("fps", 30)))); fmt = d.get("fmt", "mp4")
    clips = [c for c in d.get("clips", []) if c.get("dur", 0) > 0.01]
    T = round(max([c["start"] + c["dur"] for c in clips] or [1.0]), 3)
    solo = fmt == "mp3"; args = []; fc = []; last = None; ni = 0; aud = []
    if not solo:
        args += ["-f", "lavfi", "-t", str(T), "-i", f"color=c=black:s={W}x{H}:r={fps}"]; last = "[0:v]"; ni = 1
    for c in sorted(clips, key=lambda x: (x.get("lane", 0), x["start"])):
        s, dur, tp = float(c["start"]), float(c["dur"]), c["type"]; n = ni
        _a = round(s * float(fps)); s, dur = _a / float(fps), max(1, round((s + dur) * float(fps)) - _a) / float(fps)
        sd = round(dur * _spd(c), 4) if tp in ("audio", "video") else dur  # trecho do arquivo que será lido (dur x velocidade)
        if tp == "audio":
            args += ["-ss", str(c.get("in", 0)), "-t", str(sd), "-i", src_of(c)]; ni += 1
            if audio_of(src_of(c)): aud.append((n, c))
            continue
        if solo:
            if tp == "video":
                args += ["-ss", str(c.get("in", 0)), "-t", str(sd), "-i", src_of(c)]; ni += 1
                if not c.get("mute") and audio_of(src_of(c)): aud.append((n, c))
            continue
        w0, h0 = _ev(c["w0"]), _ev(c["h0"]); esc, erot, eop = c.get("esc", 1), c.get("erot", 0), c.get("eop", 1)
        if tp == "img" and c.get("gif"): args += ["-stream_loop", "-1", "-t", str(sd), "-i", src_of(c)]
        elif tp == "img": args += ["-loop", "1", "-framerate", str(fps), "-t", str(sd), "-i", src_of(c)]
        else: args += ["-ss", str(c.get("in", 0)), "-t", str(sd), "-i", src_of(c)]
        ni += 1
        Ws, Hs = (_ev(w0 * esc), _ev(h0 * esc)) if _isn(esc) else (w0, h0)
        f = []
        if tp == "video" and abs(_spd(c) - 1) > 1e-6: f.append("setpts=(PTS-STARTPTS)/%s" % _fn(_spd(c)))
        if tp == "video" or c.get("gif"): f.append(f"fps={fps}")
        f.append(f"scale={Ws}:{Hs}")
        fx = c.get("fx") or {}
        fxe = c.get("fxe") or {}
        if fxe: f.append("eq=brightness='%s':contrast='%s':saturation='%s':eval=frame" % (fxe["br"], fxe["ct"], fxe["sat"]))
        elif any(abs(fx.get(k, d0) - d0) > 1e-3 for k, d0 in (("br", 0), ("ct", 1), ("sat", 1))):
            f.append("eq=brightness=%s:contrast=%s:saturation=%s" % (_fn(float(fx.get("br", 0))), _fn(float(fx.get("ct", 1))), _fn(float(fx.get("sat", 1)))))
        if "blur" in fxe:
            w_ = f"min(1,max(0,({fxe['blur']})/{float(fxe['bmax']):.3f}))"
            f.append(f"format=rgba,split[ba{n}][bb{n}];[bb{n}]gblur=sigma={float(fxe['bmax']):.3f}[bc{n}];[ba{n}][bc{n}]blend=all_expr='A*(1-{w_})+B*{w_}'")
        elif fx.get("blur", 0) > 0.05: f.append("gblur=sigma=%s" % _fn(float(fx["blur"])))
        f.append("format=rgba")
        if c.get("boil") or c.get("boile"):
            amp, k = f"{float(Ws) * 0.004:.3f}*({c.get('boile') or c['boil']})", 2 * math.pi * 14 / float(Ws)
            ph = "floor(T*8+0.001)-3*floor(floor(T*8+0.001)/3)"
            x = f"X+{amp}*sin(Y*{k:.5f}+2.1*({ph}))*cos(X*{k*0.6:.5f}+({ph}))"
            y = f"Y+{amp}*sin(X*{k:.5f}+4.2*({ph}))*cos(Y*{k*0.7:.5f}+({ph}))"
            f.append("geq=" + ":".join(f"{p}='{fn}({x},{y})'" for p, fn in (("r", "r"), ("g", "g"), ("b", "b"), ("a", "alpha"))))
        mask = c.get("maskx"); need = bool(mask) or not _isn(eop)
        if need:
            opx = re.sub(r"\bt\b", "(T+%s)" % _fn(s), str(eop)) if not _isn(eop) else _fn(float(eop))
            args += ["-f", "lavfi", "-t", str(dur), "-i", f"color=c=white:s={max(2, int(float(Ws)))}x{max(2, int(float(Hs)))}:r={fps}"]; mi = ni; ni += 1
            fc.append(f"[{mi}:v]format=gray,geq=lum='255*min(1,max(0,{opx}))*({mask or '1'})',scale={Ws}:{Hs},format=gray[m{n}]")
            fc.append(f"[{n}:v]" + ",".join(f) + f"[s{n}]")
            if tp == "video": fc.append(f"[s{n}][m{n}]alphamerge[k{n}]")
            else: fc.append(f"[s{n}]split[p{n}][q{n}];[p{n}]alphaextract[a{n}];[a{n}][m{n}]blend=all_mode=multiply[b{n}];[q{n}][b{n}]alphamerge[k{n}]")
            cur = f"[k{n}]"
        else:
            if eop < 0.999: f.append("colorchannelmixer=aa=%s" % _fn(float(eop)))
            fc.append(f"[{n}:v]" + ",".join(f) + f"[k{n}]"); cur = f"[k{n}]"
        g = [f"setpts=PTS-STARTPTS+{_fn(s)}/TB", "format=rgba"]
        if "esx" in c:
            g.append(f"scale=w='max(2,iw*({_ex(c['esx'])}))':h='max(2,ih*({_ex(c['esy'])}))':eval=frame")
            Ws, Hs = int(float(Ws) * float(c["msx"])) + 2, int(float(Hs) * float(c["msy"])) + 2
            g.append(f"pad=w={Ws}:h={Hs}:x='(ow-iw)/2':y='(oh-ih)/2':color=black@0:eval=frame")
        if _isn(erot):
            if abs(erot) > 0.01: a = "%s*PI/180" % _fn(float(erot)); g.append(f"rotate={a}:ow=rotw({a}):oh=roth({a}):c=none")
        else:
            D_ = _ev(math.hypot(Ws, Hs) + 2); g.append(f"rotate='({erot})*PI/180':ow={D_}:oh={D_}:c=none")
        if not _isn(esc): g.append(f"scale=w='max(2,trunc(iw*({esc})/2)*2)':h='max(2,trunc(ih*({esc})/2)*2)':eval=frame")
        fc.append(cur + ",".join(g) + f"[v{n}]")
        fc.append(f"{last}[v{n}]overlay=x='{_ex(c['ex'])}-w/2':y='{_ex(c['ey'])}-h/2':eof_action=pass:enable='gte(t,{_fn(s - 0.001)})*lt(t,{_fn(s + dur - 0.001)})'[o{n}]"); last = f"[o{n}]"
        if tp == "video" and not c.get("mute") and audio_of(src_of(c)): aud.append((n, c))
    amap = []
    if fmt == "gif": aud = []
    for i, (idx, c) in enumerate(aud):
        ms = int(float(c["start"]) * 1000); vol = c.get("vol", 1); ak = max(0, int(c.get("atk", 0) or 0))  # ak = faixa de áudio escolhida
        vf = f"volume={_fn(max(0.0, float(vol)))}" if _isn(vol) else f"volume='max(0,{vol})':eval=frame"
        fc.append(f"[{idx}:a:{ak}]aresample=48000{_afx(c)},aformat=channel_layouts=stereo,asetpts=PTS-STARTPTS,{vf},adelay={ms}|{ms}[a{i}]"); amap.append(f"[a{i}]")
    if amap: fc.append("".join(amap) + f"amix=inputs={len(amap)}:normalize=0:duration=longest,atrim=0:{T}[aout]")
    if solo and not amap: raise Exception("não há áudio no projeto para exportar")
    if fmt == "gif" and last: fc.append(f"{last}split[ga][gb];[ga]palettegen=stats_mode=diff[gp];[gb][gp]paletteuse=dither=bayer:bayer_scale=5[gout]"); last = "[gout]"
    graph = ";".join(fc)
    if graph:
        if len(graph) > 15000 and tmpdir:
            gp = os.path.join(tmpdir, "grafo.txt"); open(gp, "w", encoding="utf-8").write(graph); args += ["-filter_complex_script", gp]
        else: args += ["-filter_complex", graph]
    q = {"alta": 18, "media": 23, "baixa": 28}.get(d.get("qual", "media"), 23); abr = int(d.get("abr", 192) or 192); vbr = float(d.get("vbr", 0) or 0)
    sp = {"rapido": ("veryfast", "p3"), "equilibrado": ("medium", "p5"), "qualidade": ("slow", "p7")}.get(d.get("speed", "rapido"), ("veryfast", "p3"))
    if solo: args += ["-map", "[aout]", "-vn", "-c:a", "libmp3lame", "-b:a", f"{abr}k"]
    elif fmt == "gif": args += ["-map", last, "-an", "-loop", "0"]
    else:
        args += ["-map", last] + (["-map", "[aout]"] if amap else [])
        if fmt == "webm": args += ["-c:v", "libvpx-vp9"] + (["-b:v", f"{vbr}M"] if vbr else ["-crf", str(q + 4), "-b:v", "0"]) + ["-row-mt", "1", "-deadline", "good", "-cpu-used", "4"] + (["-c:a", "libopus", "-b:a", f"{abr}k"] if amap else ["-an"])
        else:
            if gpu == "nvenc": args += ["-c:v", "h264_nvenc", "-preset", sp[1]] + (["-b:v", f"{vbr}M"] if vbr else ["-cq", str(q), "-b:v", "0"])
            elif gpu == "qsv": args += ["-c:v", "h264_qsv"] + (["-b:v", f"{vbr}M"] if vbr else ["-global_quality", str(q)])
            elif gpu == "amf": args += ["-c:v", "h264_amf", "-quality", "quality"] + (["-b:v", f"{vbr}M"] if vbr else ["-rc", "cqp", "-qp_i", str(q), "-qp_p", str(q)])
            else: args += ["-c:v", "libx264", "-preset", sp[0]] + (["-b:v", f"{vbr}M"] if vbr else ["-crf", str(q)])
            args += ["-pix_fmt", "yuv420p", "-movflags", "+faststart"] + (["-c:a", "aac", "-b:a", f"{abr}k"] if amap else ["-an"])
        if fmt != "gif": args += ["-r", _fn(fps)]
    args += ["-t", str(T)]
    return args, T

def job_start(kind, d):
    jid = uuid.uuid4().hex[:8]; job = JOBS[jid] = {"status": "rodando", "pct": 0, "msg": "Iniciando…"}
    def run():
        try:
            os.makedirs(TOOLS, exist_ok=True); tmp = tempfile.mkdtemp(prefix="mc_job_"); TMPS.append(tmp)
            if kind == "install":
                if d.get("tool") == "ffmpeg":
                    url = _gh_asset("BtbN/FFmpeg-Builds", ["win64", "gpl", ".zip"], ["shared", "lgpl", "n6", "n7"]) or _gh_asset("BtbN/FFmpeg-Builds", ["win64", "gpl", ".zip"], ["shared", "lgpl"])
                    if not url: raise Exception("pacote do ffmpeg não encontrado")
                    data = _download(url, job, "ffmpeg")
                    with zipfile.ZipFile(io.BytesIO(data)) as z:
                        for n in z.namelist():
                            if n.lower().endswith(("/ffmpeg.exe", "/ffprobe.exe")): open(os.path.join(TOOLS, os.path.basename(n)), "wb").write(z.read(n))
                else:
                    url = _gh_asset("nihui/waifu2x-ncnn-vulkan", ["windows", ".zip"])
                    if not url: raise Exception("pacote do waifu2x não encontrado")
                    data = _download(url, job, "ampliador")
                    with zipfile.ZipFile(io.BytesIO(data)) as z: z.extractall(os.path.join(TOOLS, "waifu2x"))
                job.update(status="pronto", pct=100, msg="Instalado."); return
            if kind == "copylocal":  # copia um arquivo do PC para dentro do programa (cancelável); o original nunca é tocado
                sp = _src_path(d)
                if not sp or not os.path.isfile(sp): raise Exception("arquivo não encontrado")
                n = uuid.uuid4().hex[:10] + (os.path.splitext(sp)[1].lower() or ".bin"); dst = os.path.join(AM(), disk_name(n))
                if st["area"] == 2 and st["key"]: write_area_file(dst, open(sp, "rb").read())
                else:
                    tot = max(1, os.path.getsize(sp)); done = 0; tp = dst + ".tmp"; ok = False
                    try:
                        with open(sp, "rb") as fa, open(tp, "wb") as fb:
                            while True:
                                if job.get("cancel"): break
                                ch = fa.read(4 << 20)
                                if not ch: ok = True; break
                                fb.write(ch); done += len(ch); job["pct"] = min(99, int(done * 100 / tot))
                        if ok: os.replace(tp, dst)
                    finally:
                        if not ok:
                            try: os.remove(tp)
                            except OSError: pass
                    if not ok: job.update(status="cancelado", msg="Cancelado"); return
                job.update(status="pronto", pct=100, msg="Pronto!", out=n); return
            if not ffbin(): raise Exception("Instale o ffmpeg primeiro.")
            if kind == "render":
                def _so(c):
                    p = _src_path(c)
                    if not p or not os.path.exists(p): raise Exception("arquivo não encontrado: " + str(c.get("o") or c.get("midia") or c.get("path")))
                    return p
                fmt = d.get("fmt", "mp4"); fmt = fmt if fmt in ("mp4", "webm", "gif", "mp3") else "mp4"; d["fmt"] = fmt
                out = os.path.join(tmp, "out." + fmt); enc = _encoders(); gpu_list = []
                if d.get("gpu") and fmt == "mp4": gpu_list = [g for g, k in (("nvenc", "h264_nvenc"), ("qsv", "h264_qsv"), ("amf", "h264_amf")) if k in enc]
                last_err = None
                for g in gpu_list + [None]:
                    try:
                        args, T = render_cmd(d, _so, _has_audio, g, tmp); job.update(msg="Exportando" + (" (placa de vídeo)…" if g else "…"), pct=1)
                        _run_ffmpeg(args + [out], job, T); last_err = None; break
                    except Exception as e: last_err = e; log("render (%s): %s" % (g or "cpu", e))
                if last_err: raise last_err
                dest = (d.get("dest") or "").strip(); destf = ""
                if dest:
                    if os.path.isdir(dest): dest = os.path.join(dest, (d.get("nome") or "video") + "." + fmt)
                    elif not os.path.splitext(dest)[1]: dest += "." + fmt
                    os.makedirs(os.path.dirname(dest) or ".", exist_ok=True); shutil.copyfile(out, dest); destf = dest
                nome = _save_out(out) if d.get("gal", True) else ""
                for c in d.get("clips", []):
                    if c.get("tmpfile"):
                        try: os.remove(_src_path(c))
                        except Exception: pass
                job.update(status="pronto", pct=100, msg="Pronto!", out=nome, dest=destf, size=os.path.getsize(out)); return
            src = _src_path(d)
            if not src or not os.path.exists(src): raise Exception("arquivo de origem não encontrado")
            ext = os.path.splitext(src)[1].lower()
            if kind == "atrack":  # extrai UMA faixa de áudio para um mp3 leve: ARQUIVO DE APOIO só da prévia do editor (a exportação lê a faixa do original). Quem apaga é o limpar_orfaos, quando nenhum dado referencia o arquivo.
                k = max(0, int(d.get("k", 0))); out = os.path.join(tmp, "faixa.mp3")
                _run_ffmpeg(["-i", src, "-map", "0:a:%d" % k, "-vn", "-c:a", "libmp3lame", "-q:a", "3", out], job, _probe(src) or 0)
                job.update(status="pronto", pct=100, msg="Pronto!", out=_save_out(out), size=os.path.getsize(out)); return
            if kind == "compress":
                dur = _probe(src) or 1; mb = float(d.get("mb", 8)); ak = int(d.get("audio", 96)); sc = int(d.get("altura", 0))
                vk = max(60, int(mb * 8192 * 0.93 / dur) - ak); out = os.path.join(tmp, "out.mp4")
                vf = ["-vf", f"scale=-2:{sc}"] if sc else []
                _run_ffmpeg(["-i", src] + vf + ["-c:v", "libx264", "-preset", "medium", "-b:v", f"{vk}k", "-maxrate", f"{int(vk*1.3)}k", "-bufsize", f"{vk*2}k", "-c:a", "aac", "-b:a", f"{ak}k", "-movflags", "+faststart", out], job, dur)
                job.update(status="pronto", pct=100, msg="Pronto!", out=_save_out(out), size=os.path.getsize(out)); return
            if kind == "upscale":
                esc = max(2, min(4, int(d.get("escala", 2)))); motor = d.get("motor", "rapido"); w2 = w2x_bin() if motor == "waifu2x" else None
                if motor == "waifu2x" and not w2: raise Exception("Ampliador de qualidade não instalado.")
                isimg = ext in (".png", ".jpg", ".jpeg", ".webp", ".bmp")
                if isimg:
                    out = os.path.join(tmp, "out.png")
                    if w2: subprocess.run([w2, "-i", src, "-o", out, "-s", str(esc), "-n", str(d.get("ruido", 1))], capture_output=True, creationflags=_hidden(), cwd=os.path.dirname(w2), timeout=600)
                    else: _run_ffmpeg(["-i", src, "-vf", f"scale=iw*{esc}:ih*{esc}:flags=lanczos", out], job)
                    if not os.path.exists(out): raise Exception("falha ao ampliar")
                    job.update(status="pronto", pct=100, msg="Pronto!", out=_save_out(out)); return
                dur = _probe(src) or 1; isgif = ext in (".gif", ".apng")
                if not w2:
                    if isgif:
                        out = os.path.join(tmp, "out.gif")
                        _run_ffmpeg(["-i", src, "-filter_complex", f"[0:v]scale=iw*{esc}:ih*{esc}:flags=lanczos,split[a][b];[a]palettegen=reserve_transparent=1[p];[b][p]paletteuse=alpha_threshold=128", out], job, dur)
                    else:
                        out = os.path.join(tmp, "out.mp4")
                        _run_ffmpeg(["-i", src, "-vf", f"scale=iw*{esc}:ih*{esc}:flags=lanczos", "-c:v", "libx264", "-crf", "17", "-c:a", "copy", out], job, dur)
                    job.update(status="pronto", pct=100, msg="Pronto!", out=_save_out(out)); return
                fr = os.path.join(tmp, "f"); up = os.path.join(tmp, "u"); os.makedirs(fr); os.makedirs(up)
                _run_ffmpeg(["-i", src, "-vsync", "0", os.path.join(fr, "%06d.png")], job, dur, 0, 20)
                job.update(msg="Ampliando quadros…", pct=25)
                subprocess.run([w2, "-i", fr, "-o", up, "-s", str(esc), "-n", str(d.get("ruido", 1))], capture_output=True, creationflags=_hidden(), cwd=os.path.dirname(w2), timeout=6 * 3600)
                nfr = len(os.listdir(fr)); fps = max(1, nfr / dur)
                job.update(msg="Montando o resultado…", pct=85)
                if isgif:
                    out = os.path.join(tmp, "out.gif")
                    _run_ffmpeg(["-framerate", f"{fps:.3f}", "-i", os.path.join(up, "%06d.png"), "-filter_complex", "[0:v]split[a][b];[a]palettegen=reserve_transparent=1[p];[b][p]paletteuse=alpha_threshold=128", out], job)
                else:
                    out = os.path.join(tmp, "out.mp4")
                    _run_ffmpeg(["-framerate", f"{fps:.3f}", "-i", os.path.join(up, "%06d.png"), "-i", src, "-map", "0:v", "-map", "1:a?", "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", "-c:a", "copy", "-shortest", out], job)
                job.update(status="pronto", pct=100, msg="Pronto!", out=_save_out(out)); return
        except Exception as e:
            log(f"job {kind}: {e}"); job.update(status="erro", msg=str(e)[:300])
    threading.Thread(target=run, daemon=True).start(); return jid
def set_title(t):
    st["title"] = t
    try: _window.set_title(t)
    except Exception as e: log(f"set_title: {e}")
def my_hwnd():
    try:
        if _window is not None:
            h = int(_window.native.Handle.ToInt64())
            if h: return h
    except Exception: pass
    from ctypes import wintypes as wt
    u = ctypes.windll.user32; pid = os.getpid(); found = []
    Proc = ctypes.WINFUNCTYPE(ctypes.c_bool, wt.HWND, wt.LPARAM)
    def cb(h, _):
        p = wt.DWORD(); u.GetWindowThreadProcessId(h, ctypes.byref(p))
        if p.value == pid and u.GetWindowTextLengthW(h) > 0 and not u.GetWindow(h, 4):
            buf = ctypes.create_unicode_buffer(256); u.GetWindowTextW(h, buf, 256); found.append((h, buf.value))
        return True
    u.EnumWindows(Proc(cb), 0)
    pref = (st.get("title"), "Meu Caderno")
    for h, t in found:
        if t in pref: return h
    ok = [h for h, t in found if not t.startswith("PiP ") and t != "Alarme"]
    return ok[0] if ok else 0
def apply_icon():
    try:
        from PIL import Image
        from ctypes import wintypes as wt
        im = Image.open(io.BytesIO(icon_bytes())).convert("RGBA")
        ico = ico_i() if st["area"] == 1 else os.path.join(tempfile.gettempdir(), "mc_i2.ico")
        im.save(ico, sizes=[(16, 16), (32, 32), (48, 48), (64, 64), (128, 128), (256, 256)])
        if st["area"] != 1: st["tmpico"] = ico
        hw = 0
        for _ in range(30):
            hw = my_hwnd()
            if hw: break
            time.sleep(0.5)
        if hw:
            u = ctypes.windll.user32
            u.LoadImageW.restype = wt.HANDLE
            u.SendMessageTimeoutW.argtypes = [wt.HWND, wt.UINT, wt.WPARAM, wt.LPARAM, wt.UINT, wt.UINT, ctypes.POINTER(ctypes.c_size_t)]
            for sz, kind in ((32, 1), (16, 0)):
                h = u.LoadImageW(0, ico, 1, sz, sz, 0x10); res = ctypes.c_size_t()
                u.SendMessageTimeoutW(hw, 0x80, kind, h or 0, 2, 2000, ctypes.byref(res))
                try: u.SetClassLongPtrW(hw, -14 if kind else -34, h)
                except Exception: pass
            try: ctypes.windll.dwmapi.DwmSetWindowAttribute(hw, 20, ctypes.byref(ctypes.c_int(1)), 4)
            except Exception: pass
        else: log("apply_icon: janela não encontrada")
        if st.get("tray"): st["tray"].icon = im.resize((64, 64))
        if st["area"] == 1: ensure_shortcut(app_name(), force=True)
    except Exception as e: log(f"icone: {e}\n{traceback.format_exc()}")
def app_name():
    try: return json.load(open(os.path.join(DIR, "dados.json"), encoding="utf-8")).get("cfg", {}).get("appName") or "Meu Caderno"
    except Exception: return "Meu Caderno"
_atalho_lock = threading.Lock(); _atalho_timer = [None]
def agendar_atalho(nome, espera=1.5):
    """Digitando o nome do programa? Só cria/renomeia o atalho quando a pessoa para de digitar (antes criava um atalho por letra)."""
    t = _atalho_timer[0]
    if t: t.cancel()
    _atalho_timer[0] = threading.Timer(espera, ensure_shortcut, args=(nome,)); _atalho_timer[0].daemon = True; _atalho_timer[0].start()
def ensure_shortcut(name, desktop=False, force=False):
    with _atalho_lock: return _ensure_shortcut(name, desktop, force)
def _ensure_shortcut(name, desktop=False, force=False):
    if st["area"] != 1: return False
    try:
        name = re.sub(r'[\\/:*?"<>|\']', "", name).strip() or "Meu Caderno"
        mem = os.path.join(DIR, "atalho.txt")
        old = open(mem, encoding="utf-8").read().strip() if os.path.exists(mem) else ""
        if old and old != name:
            try: os.remove(os.path.join(R, old + ".lnk"))
            except OSError: pass
        if old == name and not force and not desktop and os.path.exists(os.path.join(R, name + ".lnk")): return True
        bat = os.path.join(R, "MeuCaderno.bat"); q = lambda x: x.replace("'", "''")
        tgt, args = (bat, "") if os.path.exists(bat) else (sys.executable.replace("python.exe", "pythonw.exe"), '"' + os.path.abspath(__file__) + '"')
        def mk(folder): return ("$s=(New-Object -ComObject WScript.Shell).CreateShortcut((Join-Path " + folder + " '" + q(name) + ".lnk'));$s.TargetPath='" + q(tgt) + "';"
            + ("$s.Arguments='" + q(args) + "';" if args else "") + "$s.WorkingDirectory='" + q(R) + "';$s.WindowStyle=7;"
            + ("$s.IconLocation='" + q(ico_i()) + "';" if os.path.exists(ico_i()) else "") + "$s.Save();")
        ps = mk("'" + q(R) + "'") + (mk("[Environment]::GetFolderPath('Desktop')") if desktop else "")
        ps += ("Get-ChildItem -LiteralPath '" + q(R) + "' -Filter *.lnk | ForEach-Object { $t=(New-Object -ComObject WScript.Shell).CreateShortcut($_.FullName).TargetPath; if ($t -eq '" + q(tgt) + "' -and $_.Name -ne '" + q(name) + ".lnk') { Remove-Item -LiteralPath $_.FullName -Force } };")   # apaga sobras antigas que apontam para este programa
        subprocess.run(["powershell", "-NoProfile", "-Command", ps], capture_output=True, timeout=40, creationflags=0x08000000 if os.name == "nt" else 0)
        open(mem, "w", encoding="utf-8").write(name); return True
    except Exception as e: log(f"atalho: {e}"); return False


class H(BaseHTTPRequestHandler):
    def log_message(s, *a): pass

    def out(s, b, ct="application/json", c=200, extra=None, clen=None):
        try:
            s.send_response(c); s.send_header("Content-Type", ct); s.send_header("Content-Length", str(len(b) if clen is None else clen))
            for k, v in (extra or {}).items(): s.send_header(k, v)
            s.end_headers()
            if s.command != "HEAD": s.wfile.write(b)
        except Exception: pass

    def media(s, f, name=None):
        try: size = os.path.getsize(f)
        except Exception: return s.out(b"", c=404)
        enc = is_enc(f)
        if enc and not st["key"]: return s.out(b"", c=403)
        if enc: size -= 20
        nm = name or f; ct = EXTRA.get(os.path.splitext(nm)[1].lower()) or mimetypes.guess_type(nm)[0] or "application/octet-stream"
        if ct == "application/octet-stream" and f.lower().endswith(".pdf"): ct = "application/pdf"
        r = s.headers.get("Range")
        if s.command == "HEAD": return s.out(b"", ct, 200, {"Accept-Ranges": "bytes"}, size)
        a, b, code = 0, size - 1, 200
        if r and r.startswith("bytes="):
            x, _, y = r[6:].partition("-")
            a = int(x or 0); b = min(int(y) if y else size - 1, a + 8 * 2**20 - 1, size - 1); code = 206
        if enc: data = dec_range(f, st["key"], a, b - a + 1)
        else:
            with open(f, "rb") as fh: fh.seek(a); data = fh.read(b - a + 1)
        s.out(data, ct, code, {"Accept-Ranges": "bytes", "Content-Range": f"bytes {a}-{b}/{size}"} if code == 206 else {"Accept-Ranges": "bytes"})

    def do_GET(s):
        u = urlparse(s.path); p = u.path; q = parse_qs(u.query)
        if p == "/api/ping": st["ping"] = time.time(); st["seen"] = True; return s.out(b"{}")
        if p == "/api/data":
            threading.Thread(target=limpar_orfaos, args=(area_dir(),), daemon=True).start()
            try: return s.out(read_plain(AF()) if os.path.exists(AF()) else b"{}")
            except PermissionError: return s.out(b"{}", c=403)
        if p == "/api/area": return s.out(json.dumps({"area": st["area"], "pass": os.path.exists(os.path.join(A2, "senha.bin")), "icon": os.path.exists(png_i()), "unlocked": (not os.path.exists(os.path.join(A2, "senha.bin"))) or bool(st.get("k2") and time.time() - st.get("t2", 0) < 3600), "asked": bool(st.get("asked"))}).encode())
        if p == "/api/appicon":
            try: return s.out(read_plain(png_i()), "image/png") if os.path.exists(png_i()) else s.out(b"", c=404)
            except Exception: return s.out(b"", c=404)
        if p == "/api/droppaths": return s.out(json.dumps(st.get("drop") or {}).encode())
        if p == "/api/auto": return s.out(json.dumps({"on": bool(auto_get()), "cmd": auto_get() or ""}).encode())
        if p == "/api/kra":
            name = q.get("name", [""])[0]; local = q.get("path", [""])[0]
            base = ASPL() if q.get("splash", [""])[0] == "1" else AM()
            f = resolve(base, os.path.basename(name)) if name else local
            try:
                with zipfile.ZipFile(io.BytesIO(read_plain(f))) as z:
                    for n in ("mergedimage.png", "preview.png", "Thumbnails/thumbnail.png"):
                        if n in z.namelist(): return s.out(z.read(n), "image/png")
            except Exception: pass
            return s.out(b"", c=404)
        if p in ("/api/update/check", "/api/update/status"):
            if q.get("t", [""])[0] != TK: return s.out(b"{}", c=403)
            try:
                if ATU is None: return s.out(b'{"habilitado":false,"motivo":"sem_modulo"}')
                r = ATU.checar(force=q.get("force", [""])[0] == "1") if p.endswith("check") else ATU.estado()
                return s.out(json.dumps(r).encode("utf-8"))
            except Exception as e: log(f"update GET: {e}"); return s.out(b"{}")
        if p == "/app/_modulos.json":
            d = os.path.join(B, "app", "modulos")
            return s.out(json.dumps(sorted(["modulos/" + x for x in os.listdir(d) if x.endswith(".js")]) if os.path.isdir(d) else []).encode(), extra={"Cache-Control": "no-store"})
        if p.startswith("/app/"):
            f = os.path.join(B, "app", *[x for x in p[5:].split("/") if x and x != ".."])
            if os.path.isfile(f):
                return s.out(open(f, "rb").read(), EXTRA.get(os.path.splitext(f)[1].lower()) or mimetypes.guess_type(f)[0] or "text/plain", 200, {"Cache-Control": "no-store"})
            return s.out(b"", c=404)
        if p == "/api/pop":
            if q.get("k", [""])[0] != st["poptok"]: return s.out(b"{}", c=403)
            aid = q.get("id", [""])[0]; st.setdefault("acts", []).append({"id": aid, "a": q.get("a", ["off"])[0]})
            w = st.get("pops", {}).pop(aid, None)
            if w: threading.Thread(target=lambda: (time.sleep(0.2), w.destroy()), daemon=True).start()
            return s.out(b"{}", extra={"Access-Control-Allow-Origin": "*"})
        if p == "/api/popevents":
            if q.get("t", [""])[0] != TK: return s.out(b"[]", c=403)
            acts = st.get("acts", []); st["acts"] = []; return s.out(json.dumps(acts).encode())
        if p == "/api/usuario":
            import getpass, platform
            full = ""
            try:
                buf = ctypes.create_unicode_buffer(256); n = ctypes.c_ulong(256)
                if ctypes.windll.secur32.GetUserNameExW(3, buf, ctypes.byref(n)): full = buf.value
            except Exception: pass
            try: u_ = getpass.getuser()
            except Exception: u_ = ""
            return s.out(json.dumps({"full": full, "user": u_, "pc": platform.node()}).encode())
        if p == "/api/pipstate":
            if q.get("t", [""])[0] != TK: return s.out(b"[]", c=403)
            return s.out(json.dumps(pip_states()).encode())
        if p == "/api/pipctl":
            if q.get("t", [""])[0] != TK: return s.out(b"{}", c=403)
            pip_act(q.get("id", [""])[0], q.get("a", [""])[0]); return s.out(b"{}")
        if p == "/api/pipact":
            if q.get("k", [""])[0] != st["poptok"]: return s.out(b"{}", c=403)
            pip_act(q.get("id", [""])[0], q.get("a", [""])[0]); return s.out(b"{}", extra={"Access-Control-Allow-Origin": "*"})
        if p == "/api/tool/cancel":
            if q.get("t", [""])[0] != TK: return s.out(b"{}", c=403)
            j_ = JOBS.get(q.get("id", [""])[0])
            if j_ is not None: j_["cancel"] = True
            return s.out(b'{"ok":true}')
        if p == "/api/tool/status":
            if q.get("t", [""])[0] != TK: return s.out(b"{}", c=403)
            return s.out(json.dumps(JOBS.get(q.get("id", [""])[0], {"status": "?"})).encode())
        if p == "/api/tool/info":
            if q.get("t", [""])[0] != TK: return s.out(b"{}", c=403)
            return s.out(json.dumps({"ffmpeg": bool(ffbin()), "waifu2x": bool(w2x_bin())}).encode())
        if p == "/api/show": threading.Thread(target=show_window, daemon=True).start(); return s.out(b"{}")
        if p.startswith("/ruffle/"):
            f = os.path.join(RUF, *[x for x in p[len("/ruffle/"):].split("/") if x and x != ".."])
            return s.media(f) if os.path.isfile(f) else s.out(b"", c=404)
        if p == "/api/local":
            f = q.get("path", [""])[0]
            return s.media(f) if f and os.path.isfile(f) else s.out(b"", c=404)
        if p.startswith("/api/splash/"):
            f = resolve(ASPL(), os.path.basename(p))
            return s.media(f, os.path.basename(p)) if os.path.exists(f) else s.out(b"", c=404)
        if p.startswith("/midia/"):
            f = resolve(AM(), os.path.basename(p))
            if not os.path.exists(f): f = resolve(ALIX(), os.path.basename(p))
            return s.media(f, os.path.basename(p)) if os.path.exists(f) else s.out(b"", c=404)
        if p == "/api/icones":
            L = sorted([f for f in os.listdir(AHIST()) if f.startswith("icone_") and f.endswith(".png")], reverse=True) if st["area"] == 1 else []
            return s.out(json.dumps(L).encode())
        if p.startswith("/api/icones/"):
            f = os.path.join(AHIST(), os.path.basename(p))
            return s.out(open(f, "rb").read(), "image/png") if st["area"] == 1 and os.path.basename(p).startswith("icone_") and os.path.isfile(f) else s.out(b"", c=404)
        if p == "/api/hist":
            return s.out(json.dumps(hist_ler("presets") if st["area"] == 1 else {}).encode())
        s.out(open(os.path.join(B, "index.html"), encoding="utf-8").read().replace("__TK__", TK).encode("utf-8"),
              "text/html; charset=utf-8", 200, {"Cache-Control": "no-store"})

    def do_HEAD(s): s.do_GET()

    def _up_stream(s, q, cl):  # envio sem carregar o arquivo inteiro na memória; se o envio for cancelado/interrompido, o pedaço gravado é apagado
        folder = ASPL() if q.get("splash", [""])[0] == "1" else AM()
        ext = os.path.splitext(q.get("name", [""])[0])[1].lower()[:10] or ".bin"
        n = uuid.uuid4().hex[:10] + ext; dst = os.path.join(folder, disk_name(n)); tmp = dst + ".tmp"; left = cl; ok = False
        try:
            with open(tmp, "wb") as fh:
                while left > 0:
                    ch = s.rfile.read(min(1 << 20, left))
                    if not ch: break
                    fh.write(ch); left -= len(ch)
            ok = left == 0
            if ok: os.replace(tmp, dst)
        except Exception as e: log(f"up: {e}")
        finally:
            if not ok:
                try: os.remove(tmp)
                except OSError: pass
        try: return s.out(json.dumps({"name": n} if ok else {"ok": False}).encode())
        except Exception: return None

    def do_POST(s):
        u = urlparse(s.path); q = parse_qs(u.query); cl = int(s.headers.get("Content-Length", 0) or 0)
        if u.path == "/api/up" and q.get("t", [""])[0] == TK and not (st["area"] == 2 and st["key"]): return s._up_stream(q, cl)  # arquivo grande: grava aos pedaços
        b = s.rfile.read(cl)
        if u.path == "/api/pick":
            try:
                d = json.loads(b) if b else {}
                mode = d.get("mode", "file"); title = d.get("title", "Escolher")
                if mode == "file" and _window is not None:  # janela nativa do próprio programa: abre na hora (o PowerShell demora ~2 s)
                    try:
                        import webview
                        ft = ("Vídeo, foto e áudio (*.mp4;*.mov;*.mkv;*.webm;*.avi;*.m4v;*.mp3;*.wav;*.ogg;*.m4a;*.flac;*.aac;*.png;*.jpg;*.jpeg;*.webp;*.gif;*.bmp)", "Todos os arquivos (*.*)") if d.get("media") else ("Todos os arquivos (*.*)",)
                        try: kind_ = webview.FileDialog.OPEN
                        except AttributeError: kind_ = webview.OPEN_DIALOG
                        r_ = _window.create_file_dialog(kind_, allow_multiple=bool(d.get("multi")), file_types=ft)
                        ps_ = [str(x) for x in (r_ or [])]
                        return s.out(json.dumps({"path": ps_[0] if ps_ else "", "paths": ps_}).encode())
                    except Exception as e: log("seletor nativo: %s" % e)
                if mode == "save":
                    ext = (d.get("ext") or "mp4").strip(".")[:5]; nm = (d.get("name") or "video").replace('"', "")
                    ps = ('Add-Type -AssemblyName System.Windows.Forms\n'
                          '$d = New-Object System.Windows.Forms.SaveFileDialog\n'
                          '$d.Title = "%s"\n$d.FileName = "%s"\n$d.DefaultExt = "%s"\n$d.AddExtension = $true\n'
                          '$d.Filter = "Arquivo %s (*.%s)|*.%s|Todos os arquivos (*.*)|*.*"\n'
                          'if($d.ShowDialog() -eq "OK"){ Write-Output $d.FileName }\n') % (title, nm, ext, ext.upper(), ext, ext)
                elif mode == "folder":
                    ps = ('Add-Type -AssemblyName System.Windows.Forms\n'
                          '$d = New-Object System.Windows.Forms.FolderBrowserDialog\n'
                          '$d.Description = "%s"\n'
                          'if($d.ShowDialog() -eq "OK"){ Write-Output $d.SelectedPath }\n') % title
                else:
                    flt = ("Vídeo, foto e áudio|*.mp4;*.mov;*.mkv;*.webm;*.avi;*.m4v;*.mp3;*.wav;*.ogg;*.m4a;*.flac;*.aac;*.png;*.jpg;*.jpeg;*.webp;*.gif;*.bmp|Todos os arquivos (*.*)|*.*" if d.get("media") else "Todos os arquivos (*.*)|*.*")
                    ps = ('Add-Type -AssemblyName System.Windows.Forms\n'
                          '$d = New-Object System.Windows.Forms.OpenFileDialog\n'
                          '$d.Filter = "%s"\n'
                          '$d.Title = "%s"\n'
                          '$d.Multiselect = %s\n'
                          'if($d.ShowDialog() -eq "OK"){ $d.FileNames | ForEach-Object { Write-Output $_ } }\n') % (flt, title, "$true" if d.get("multi") else "$false")
                ps = "[Console]::OutputEncoding = [System.Text.Encoding]::UTF8\n" + ps
                r = subprocess.run(["powershell", "-NoProfile", "-STA", "-Command", ps], capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=600)
                path = [x.strip() for x in (r.stdout or "").strip().splitlines() if x.strip()]
                return s.out(json.dumps({"path": path[0] if path else "", "paths": path}).encode())
            except Exception as e:
                return s.out(json.dumps({"path": "", "error": str(e)}).encode())
        if q.get("t", [""])[0] != TK: return s.out(b"{}", c=403)
        if u.path.startswith("/api/update/"):
            try:
                if ATU is None: return s.out(b"{}", c=503)
                if u.path.endswith("/apply"): ATU.preparar()
                elif u.path.endswith("/restart"):
                    ATU.reiniciar(); threading.Timer(0.4, quit_all).start()
                elif u.path.endswith("/visto"): ATU.marcar_visto()
                return s.out(b'{"ok":true}')
            except Exception as e: log(f"update POST: {e}"); return s.out(json.dumps({"ok": False, "erro": str(e)}).encode("utf-8"), c=500)
        if u.path == "/api/data":
            if q.get("a", ["1"])[0] != str(st["area"]): return s.out(b"{}", c=409)
            write_area_file(AF(), b)
            threading.Thread(target=lambda: (hist_colher(b), limpar_orfaos(area_dir())), daemon=True).start()
            return s.out(b"{}")
        if u.path == "/api/up":
            folder = ASPL() if q.get("splash", [""])[0] == "1" else AM()
            ext = os.path.splitext(q.get("name", [""])[0])[1].lower()[:10] or ".bin"
            n = uuid.uuid4().hex[:10] + ext
            write_area_file(os.path.join(folder, disk_name(n)), b)
            return s.out(json.dumps({"name": n}).encode())
        if u.path == "/api/area":
            try: d = json.loads(b); want = int(d["area"])
            except Exception: return s.out(b'{"ok":false}')
            if want == 1:
                if st["key"]: st["k2"] = st["key"]; st["t2"] = time.time()
                st["area"] = 1; st["key"] = None; return s.out(b'{"ok":true}')
            pw = pass2()
            if pw is not None:
                if st.get("k2") and time.time() - st.get("t2", 0) < 3600 and not d.get("pass"): st["key"] = st["k2"]
                elif d.get("pass", "") != pw: return s.out(b'{"ok":false}')
                else: st["key"] = key_for(pw)
            st["asked"] = True; st["area"] = 2; threading.Thread(target=migrate_a2, daemon=True).start(); os.makedirs(A2, exist_ok=True); return s.out(b'{"ok":true}')
        if u.path == "/api/area_pass":
            if st["area"] != 2: return s.out(b'{"ok":false}')
            try: set_pass2(json.loads(b).get("new", "")); return s.out(b'{"ok":true}')
            except Exception as e: log(f"senha: {e}"); return s.out(b'{"ok":false}')
        if u.path == "/api/reveal":
            try:
                p = json.loads(b).get("path", "")
                if os.path.isfile(p): subprocess.Popen(["explorer", "/select," + os.path.normpath(p)])
                elif os.path.isdir(p): os.startfile(p)
                else: return s.out(b'{"ok":false}')
                return s.out(b'{"ok":true}')
            except Exception as e: log("reveal: %s" % e); return s.out(b'{"ok":false}')
        if u.path == "/api/openurl":
            try:
                url = json.loads(b).get("url", "")
                if re.match(r"^https?://", url): webbrowser.open(url); return s.out(b'{"ok":true}')
            except Exception: pass
            return s.out(b'{"ok":false}')
        if u.path == "/api/pip":
            try: return s.out(json.dumps(pip_open(json.loads(b))).encode())
            except Exception as e: log(f"pip: {e}\n{traceback.format_exc()}"); return s.out(b'{"ok":false}')
        if u.path == "/api/purge":  # apaga do disco arquivos que nenhum dado usa mais (confere a galeria, outros projetos e a lixeira antes)
            try:
                if q.get("t", [""])[0] != TK: return s.out(b"{}", c=403)
                d = json.loads(b) if b else {}
                Dj = json.loads(read_plain(os.path.join(area_dir(), "dados.json")).decode("utf-8")); live = set(); _stems(Dj, live)
                mid = os.path.join(area_dir(), "midia"); removidos = []; mantidos = []; agora = time.time()
                alvo = set()
                for n in d.get("names", []) or []:
                    stem = os.path.splitext(os.path.basename(str(n)))[0]
                    if len(stem) == 10 and all(ch in "0123456789abcdef" for ch in stem): alvo.add(stem)
                for pasta in (mid, ALIX()):
                    if not os.path.isdir(pasta): continue
                    for f in os.listdir(pasta):
                        if not _is_stem(f): continue
                        stem = os.path.splitext(f)[0]
                        if stem in live: 
                            if stem in alvo: mantidos.append(f)
                            continue
                        if stem in alvo or (d.get("sweep") and pasta == mid and agora - os.path.getmtime(os.path.join(pasta, f)) > 120):
                            _rm(os.path.join(pasta, f)); removidos.append(f)
                if removidos: log("limpeza: apagou %s" % ", ".join(removidos))
                return s.out(json.dumps({"ok": True, "removed": removidos, "kept": mantidos}).encode())
            except Exception as e: log(f"purge: {e}"); return s.out(b'{"ok":false}')
        if u.path == "/api/tool/atracks":
            try:
                d = json.loads(b); src = _src_path(d); t = _atracks(src) if src and os.path.exists(src) else None
                return s.out(json.dumps({"ok": t is not None, "t": t or []}).encode())
            except Exception as e: log(f"atracks: {e}"); return s.out(b'{"ok":false}')
        if u.path in ("/api/tool/install", "/api/tool/compress", "/api/tool/upscale", "/api/tool/render", "/api/tool/atrack", "/api/tool/copylocal"):
            try: d = json.loads(b); jid = job_start(u.path.rsplit("/", 1)[1], d); return s.out(json.dumps({"ok": True, "id": jid}).encode())
            except Exception as e: log(f"tool: {e}"); return s.out(b'{"ok":false}')
        if u.path == "/api/popup":
            try: d = json.loads(b); ok = show_popup(d.get("title", "Alarme"), d.get("text", ""), d.get("id", "x"), d.get("snooze", 5))
            except Exception: ok = False
            return s.out(json.dumps({"ok": bool(ok)}).encode())
        if u.path == "/api/fs":
            want = q.get("on", ["1"])[0] == "1"
            if want != st.get("fs", False):
                try: _window.toggle_fullscreen(); st["fs"] = want
                except Exception as e: log(f"fullscreen: {e}")
            return s.out(b"{}")
        if u.path == "/api/title":
            try:
                t = json.loads(b)["t"]; set_title(t)
                if st["area"] == 1: agendar_atalho(t)
            except Exception: pass
            return s.out(b"{}")
        if u.path == "/api/icon":
            write_area_file(png_i(), b); hist_icone(b); threading.Thread(target=apply_icon, daemon=True).start(); return s.out(b'{"ok":true}')
        if u.path == "/api/icon_restore":
            try:
                n = os.path.basename(json.loads(b).get("name", "")); f = os.path.join(AHIST(), n)
                if st["area"] != 1 or not n.startswith("icone_") or not os.path.isfile(f): return s.out(b'{"ok":false}')
                write_area_file(png_i(), open(f, "rb").read()); threading.Thread(target=apply_icon, daemon=True).start(); return s.out(b'{"ok":true}')
            except Exception: return s.out(b'{"ok":false}')
        if u.path == "/api/hist_capa":
            try:
                n = os.path.basename(json.loads(b).get("name", "")); f = os.path.join(AHIST(), n)
                if st["area"] != 1 or not n.startswith("capa_") or not os.path.isfile(f): return s.out(b'{"ok":false}')
                nn = uuid.uuid4().hex[:10] + os.path.splitext(n)[1]; shutil.copyfile(f, os.path.join(AM(), nn))
                return s.out(json.dumps({"ok": True, "name": nn}).encode())
            except Exception: return s.out(b'{"ok":false}')
        if u.path == "/api/shortcut": return s.out(json.dumps({"ok": ensure_shortcut(json.loads(b).get("name", "Meu Caderno"), desktop=True, force=True)}).encode())
        if u.path == "/api/ruffle":
            try: install_ruffle(); return s.out(b'{"ok":true}')
            except Exception as e: log(f"ruffle: {e}"); return s.out(json.dumps({"ok": False, "error": str(e)}).encode())
        if u.path == "/api/bye": st["bye"] = time.time(); return s.out(b"{}")
        if u.path == "/api/auto":
            try: auto_set(bool(json.loads(b)["on"])); return s.out(b'{"ok":true}')
            except Exception: return s.out(b'{"ok":false}')
        if u.path.startswith("/api/nav/"):
            try: return s.out(json.dumps(nav_api(u.path[9:], json.loads(b or b"{}"))).encode())
            except Exception as e: log(f"nav: {e}\n{traceback.format_exc()}"); return s.out(b'{"ok":false}')
        if u.path == "/api/open":
            try:
                d = json.loads(b)
                t = resolve(AM(), os.path.basename(d["midia"])) if d.get("midia") else d.get("path", "")
                if t and os.path.exists(t): os.startfile(plain_path(t, os.path.basename(d.get('midia') or t))); return s.out(b'{"ok":true}')
            except Exception: pass
            return s.out(b'{"ok":false}')


# ---- NAVEGADOR EMBUTIDO NA MESMA JANELA ----
NAV_PROCS = {}   # "site|perfil" -> {"proc": Popen, "ctl": str, "cfg": dict}

def nav_root(): return os.path.join(area_dir(), "navegador")

def nav_ok_id(x): return bool(re.fullmatch(r"[a-z0-9_]{1,40}", x or ""))

def _write_ctl(ctl, cfg):
    try:
        tmp = ctl + ".tmp"
        with open(tmp, "w", encoding="utf-8") as fh:
            json.dump(cfg, fh)
        os.replace(tmp, ctl)
    except Exception:
        pass

def nav_vivos():
    for k in [k for k, v in list(NAV_PROCS.items()) if v["proc"].poll() is not None]:
        v = NAV_PROCS.pop(k, None)
        if v and v.get("ctl"):
            for ext in ("", ".info"):
                try: os.remove(v["ctl"] + ext)
                except OSError: pass
    return list(NAV_PROCS.keys())

NAV_HOST = {"h": 0, "t": 0.0}
NAV_QUENTE = {}      # perfil -> processo já iniciado e vazio, esperando um site (abre bem mais rápido)

def nav_spawn(pid, pasta, url, titulo, rect, vis=True, quente=False):
    os.makedirs(pasta, exist_ok=True); os.makedirs(TEMPD, exist_ok=True)
    ctl = os.path.join(TEMPD, f"nav_{uuid.uuid4().hex[:10]}.json")
    hw = my_hwnd()
    cfg = {"vis": vis, "x": int(rect.get("x", 0)), "y": int(rect.get("y", 46)), "w": int(rect.get("w", 800)),
           "h": int(rect.get("h", 600)), "quit": False, "quente": quente, "host": hw or 0}
    _write_ctl(ctl, cfg)
    log(f"nav spawn: host={hw} perfil={pid} quente={quente}")
    exe = sys.executable.replace("python.exe", "pythonw.exe")
    proc = subprocess.Popen([exe, os.path.join(B, "navegador_janela.pyw"), pasta, url, str(titulo)[:80], str(hw), ctl], cwd=B)
    return {"proc": proc, "ctl": ctl, "cfg": cfg}

def nav_aquecer(pid):
    try:
        if not nav_cfg("cfg_get", {})["cfg"].get("pre_aquecer"): return
        q = NAV_QUENTE.get(pid)
        if q and q["proc"].poll() is None: return
        NAV_QUENTE[pid] = nav_spawn(pid, os.path.join(nav_root(), "perfis", pid), "about:blank", "Navegador", {}, vis=False, quente=True)
    except Exception as e: log(f"aquecer: {e}")
NAV_FS = {"on": False, "rect": None, "zoom": False}

def nav_app_fs(on):
    """Vídeo em tela cheia: a janela do programa cobre o monitor inteiro (some até a barra de tarefas)."""
    from ctypes import wintypes as wt
    u = ctypes.windll.user32; hw = my_hwnd()
    if not hw or bool(on) == NAV_FS["on"]: return
    topmost, normal = ctypes.c_void_p(-1), ctypes.c_void_p(-2)
    if on:
        r = wt.RECT(); u.GetWindowRect(hw, ctypes.byref(r))
        NAV_FS.update(rect=(r.left, r.top, r.right - r.left, r.bottom - r.top), zoom=bool(u.IsZoomed(hw)))
        class MI(ctypes.Structure):
            _fields_ = [("cbSize", wt.DWORD), ("rcMonitor", wt.RECT), ("rcWork", wt.RECT), ("dwFlags", wt.DWORD)]
        mi = MI(); mi.cbSize = ctypes.sizeof(MI)
        u.GetMonitorInfoW(u.MonitorFromWindow(hw, 2), ctypes.byref(mi))
        m = mi.rcMonitor
        if NAV_FS["zoom"]: u.ShowWindow(hw, 9)
        u.SetWindowPos(hw, topmost, m.left, m.top, m.right - m.left, m.bottom - m.top, 0x0020 | 0x0040)
    else:
        x, y, w, h = NAV_FS["rect"] or (100, 100, 1100, 750)
        u.SetWindowPos(hw, normal, x, y, w, h, 0x0020 | 0x0040)
        if NAV_FS["zoom"]: u.ShowWindow(hw, 3)
    NAV_FS["on"] = bool(on)

def nav_hist(act, d):
    base = os.path.join(nav_root(), "perfis")
    arqs = [os.path.join(base, p, "historico.jsonl") for p in (os.listdir(base) if os.path.isdir(base) else [])]
    if act in ("hist_limpar", "hist_del"):
        desde = float(d.get("desde") or 0); alvo_u, alvo_ts = d.get("u"), d.get("ts")
        for a in arqs:
            try:
                with open(a, encoding="utf-8") as fh: linhas = fh.read().splitlines()
            except OSError: continue
            def manter(ln):
                try: i = json.loads(ln)
                except Exception: return False
                if act == "hist_del": return not (i.get("u") == alvo_u and abs(i.get("ts", 0) - float(alvo_ts or 0)) < 0.01)
                return bool(desde) and i.get("ts", 0) < desde
            novas = [ln for ln in linhas if manter(ln)]
            with open(a, "w", encoding="utf-8") as fh: fh.write("\n".join(novas) + ("\n" if novas else ""))
        return {"ok": True}
    itens = []
    for a in arqs:
        try:
            with open(a, encoding="utf-8") as fh:
                for ln in fh.readlines()[-2500:]:
                    try: itens.append(json.loads(ln))
                    except Exception: pass
        except OSError: pass
    itens.sort(key=lambda i: -i.get("ts", 0))
    res, ant = [], None
    for i in itens:
        if i.get("u") != ant: res.append(i)
        ant = i.get("u")
        if len(res) >= 600: break
    return {"ok": True, "itens": res}

def nav_cfg(act, d):
    arq = os.path.join(nav_root(), "config.json")
    try:
        with open(arq, encoding="utf-8") as fh: c = json.load(fh)
    except Exception: c = {}
    c = {"pre_aquecer": True, "sem_gpu": False, "perguntar_download": True, **c}
    if act == "cfg_set":
        c.update({k: bool(v) for k, v in (d.get("cfg") or {}).items() if k in ("sem_gpu", "pre_aquecer", "perguntar_download")})
        os.makedirs(nav_root(), exist_ok=True)
        with open(arq, "w", encoding="utf-8") as fh: json.dump(c, fh)
    return {"ok": True, "cfg": c}

def nav_dl_dir(): return os.path.join(nav_root(), "downloads")

def _dl_registros():
    base = os.path.join(nav_root(), "perfis"); res = {}
    for p in (os.listdir(base) if os.path.isdir(base) else []):
        try:
            with open(os.path.join(base, p, "downloads.jsonl"), encoding="utf-8") as fh: linhas = fh.read().splitlines()[-500:]
        except OSError: continue
        for ln in linhas:
            try: r = json.loads(ln); res[r["p"]] = r
            except Exception: pass
    antigos = nav_dl_dir()                                  # versões antigas salvavam numa pasta própria
    if os.path.isdir(antigos):
        for n in os.listdir(antigos):
            p = os.path.join(antigos, n)
            if os.path.isfile(p) and p not in res: res[p] = {"p": p, "ts": os.path.getmtime(p), "estado": "ok"}
    return res

def _dl_esquecer(caminho):
    base = os.path.join(nav_root(), "perfis")
    for p in (os.listdir(base) if os.path.isdir(base) else []):
        arq = os.path.join(base, p, "downloads.jsonl")
        try:
            with open(arq, encoding="utf-8") as fh: linhas = fh.read().splitlines()
            novas = [ln for ln in linhas if not ln.strip() or json.loads(ln).get("p") != caminho]
            with open(arq, "w", encoding="utf-8") as fh: fh.write("\n".join(novas) + ("\n" if novas else ""))
        except Exception: pass

def nav_downloads(act, d):
    regs = _dl_registros()
    if act == "dl_list":
        arqs = []
        for p, r in regs.items():
            ex = os.path.isfile(p)
            arqs.append({"nome": os.path.basename(p), "caminho": p, "existe": ex, "estado": r.get("estado", "ok"),
                         "kb": (os.path.getsize(p) // 1024) if ex else 0, "t": r.get("ts", 0)})
        arqs.sort(key=lambda a: -a["t"])
        return {"ok": True, "arquivos": arqs[:300]}
    if act == "dl_pasta":
        ult = max(regs.values(), key=lambda r: r.get("ts", 0), default=None)
        pasta = os.path.dirname(ult["p"]) if ult and os.path.isdir(os.path.dirname(ult["p"])) else os.path.join(os.path.expanduser("~"), "Downloads")
        os.startfile(pasta); return {"ok": True}
    p = str(d.get("caminho", ""))
    if p not in regs: return {"ok": False}
    if act == "dl_open" and os.path.isfile(p): os.startfile(p)
    elif act == "dl_show" and os.path.isfile(p): subprocess.Popen(["explorer", "/select,", os.path.normpath(p)])
    elif act == "dl_del":
        try:
            if os.path.isfile(p): os.remove(p)
        except OSError as e: return {"ok": False, "erro": str(e)}
        _dl_esquecer(p)
    else: return {"ok": False}
    return {"ok": True}

def nav_ext_dir(): return os.path.join(nav_root(), "extensoes")

def _ext_load():
    try:
        with open(os.path.join(nav_ext_dir(), "extensoes.json"), encoding="utf-8") as fh: return json.load(fh)
    except Exception: return {}

def _ext_save(dd):
    os.makedirs(nav_ext_dir(), exist_ok=True)
    arq = os.path.join(nav_ext_dir(), "extensoes.json")
    with open(arq + ".tmp", "w", encoding="utf-8") as fh: json.dump(dd, fh, ensure_ascii=False)
    os.replace(arq + ".tmp", arq)

def _ext_zip(data):
    if data[:4] == b"Cr24":                       # .crx: tira o cabeçalho e fica só o zip
        ver = int.from_bytes(data[4:8], "little")
        if ver == 2: return data[16 + int.from_bytes(data[8:12], "little") + int.from_bytes(data[12:16], "little"):]
        if ver == 3: return data[12 + int.from_bytes(data[8:12], "little"):]
    return data

def _ext_nome(pasta, fallback):
    try:
        with open(os.path.join(pasta, "manifest.json"), encoding="utf-8-sig") as fh: m = json.load(fh)
        nome = str(m.get("name", fallback))
        if nome.startswith("__MSG_"):
            chave = nome[6:-2].lower(); loc = m.get("default_locale", "en")
            with open(os.path.join(pasta, "_locales", loc, "messages.json"), encoding="utf-8-sig") as fh: ms = json.load(fh)
            nome = next((v["message"] for k, v in ms.items() if k.lower() == chave), fallback)
        return nome[:60]
    except Exception: return fallback

def _ext_baixar(url):
    import urllib.request
    rq = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/125.0 Safari/537.36"})
    with urllib.request.urlopen(rq, timeout=60) as r: return r.read()

def nav_ext_add(fonte):
    fonte = str(fonte).strip().strip('"')
    if not fonte: return {"ok": False, "erro": "Cole um link, um ID ou o caminho de um arquivo/pasta."}
    eid = None; dados = None; pasta_origem = None
    mid = re.search(r"(?<![a-p])([a-p]{32})(?![a-p])", fonte)
    if os.path.isdir(fonte):
        pasta_origem = fonte; eid = "loc_" + re.sub(r"[^a-z0-9]", "", os.path.basename(fonte.rstrip("\\/")).lower())[:20]
    elif os.path.isfile(fonte):
        with open(fonte, "rb") as fh: dados = fh.read()
        eid = "loc_" + re.sub(r"[^a-z0-9]", "", os.path.splitext(os.path.basename(fonte))[0].lower())[:20]
    elif "addons.opera.com" in fonte and re.search(r"/extensions/details/([^/?#]+)", fonte):
        slug = re.search(r"/extensions/details/([^/?#]+)", fonte).group(1)
        dados = _ext_baixar("https://addons.opera.com/extensions/download/" + slug + "/"); eid = "opera_" + re.sub(r"[^a-z0-9]", "", slug.lower())[:24]
    elif mid and ("microsoftedge" in fonte or "edge.microsoft" in fonte):
        eid = mid.group(1); dados = _ext_baixar("https://edge.microsoft.com/extensionwebstorebase/v1/crx?response=redirect&x=id%3D" + eid + "%26installsource%3Dondemand%26uc")
    elif mid and (not fonte.startswith("http") or "google.com" in fonte or "chrome" in fonte):
        eid = mid.group(1); dados = _ext_baixar("https://clients2.google.com/service/update2/crx?response=redirect&prodversion=125.0.0.0&acceptformat=crx2,crx3&x=id%3D" + eid + "%26installsource%3Dondemand%26uc")
    elif fonte.startswith("http"):
        dados = _ext_baixar(fonte); eid = "web_" + hashlib.sha1(fonte.encode()).hexdigest()[:10]
    else: return {"ok": False, "erro": "Não reconheci isso. Use um link da loja, o ID da extensão ou um caminho."}
    dest = os.path.join(nav_ext_dir(), eid)
    if os.path.isdir(dest): shutil.rmtree(dest, ignore_errors=True)
    os.makedirs(dest, exist_ok=True)
    try:
        if pasta_origem: shutil.copytree(pasta_origem, dest, dirs_exist_ok=True)
        else: zipfile.ZipFile(io.BytesIO(_ext_zip(dados))).extractall(dest)
        if not os.path.isfile(os.path.join(dest, "manifest.json")):      # veio dentro de uma subpasta
            subs = [x for x in os.listdir(dest) if os.path.isfile(os.path.join(dest, x, "manifest.json"))]
            if not subs: raise ValueError("não achei o manifest.json (não parece uma extensão do Chrome/Edge)")
            tmp = dest + "_tmp"; shutil.move(os.path.join(dest, subs[0]), tmp); shutil.rmtree(dest); shutil.move(tmp, dest)
    except Exception as e:
        shutil.rmtree(dest, ignore_errors=True); return {"ok": False, "erro": str(e)[:200]}
    nome = _ext_nome(dest, eid); lista = _ext_load()
    lista[eid] = {"nome": nome, "ativo": True, "origem": fonte[:160]}; _ext_save(lista)
    return {"ok": True, "id": eid, "nome": nome}

def nav_ext(act, d):
    try:
        lista = _ext_load()
        if act == "ext_list": return {"ok": True, "lista": [dict(v, id=k) for k, v in lista.items()]}
        if act == "ext_add": return nav_ext_add(d.get("fonte", ""))
        eid = str(d.get("id", ""))
        if eid not in lista: return {"ok": False}
        if act == "ext_toggle": lista[eid]["ativo"] = bool(d.get("ativo")); _ext_save(lista); return {"ok": True}
        if act == "ext_del":
            shutil.rmtree(os.path.join(nav_ext_dir(), eid), ignore_errors=True); lista.pop(eid); _ext_save(lista); return {"ok": True}
    except Exception as e:
        log(f"nav_ext: {e}\n{traceback.format_exc()}"); return {"ok": False, "erro": str(e)[:200]}
    return {"ok": False}

def nav_api(act, d):
    pid = d.get("perfil", "")
    if act == "status":
        vivos = nav_vivos(); infos = {}; novas = []; atalhos = []
        for k in vivos:
            v = NAV_PROCS.get(k)
            if not v: continue
            try:
                with open(v["ctl"] + ".info", encoding="utf-8") as fh: i = json.load(fh)
            except Exception: continue
            for t in i.pop("novas", []):
                if t["id"] > v.get("lido", 0):
                    v["lido"] = t["id"]; novas.append({"de": k, "url": t["url"], "fundo": t["fundo"]})
            for t in i.pop("atalhos", []):
                if t["id"] > v.get("lido_k", 0):
                    v["lido_k"] = t["id"]; atalhos.append({"de": k, "k": t["k"]})
            infos[k] = i
        return {"ok": True, "abertos": vivos, "info": infos, "novas": novas, "atalhos": atalhos}

    if act == "sync":
        # Sincroniza posição, tamanho e visibilidade de todas as instâncias embutidas
        vivos = nav_vivos()
        active_key = d.get("active", "")
        rect = d.get("rect") or {}
        x = int(rect.get("x", 0))
        y = int(rect.get("y", 46))
        w = int(rect.get("w", 800))
        h = int(rect.get("h", 600))
        if time.time() - NAV_HOST["t"] > 2:
            NAV_HOST["h"], NAV_HOST["t"] = my_hwnd() or 0, time.time()
        for k in vivos:
            info = NAV_PROCS.get(k)
            if not info: continue
            cfg = info["cfg"]
            cfg["vis"] = bool(active_key) and (k == active_key)
            cfg["x"], cfg["y"], cfg["w"], cfg["h"] = x, y, w, h
            cfg["host"] = NAV_HOST["h"]                 # o site sempre sabe a janela do programa
            if d.get("anim") and cfg["vis"]:
                cfg["anim"] = int(d["anim"]); cfg["animid"] = time.time()
            _write_ctl(info["ctl"], cfg)
        return {"ok": True, "abertos": vivos}

    if act == "cmd":
        key = d.get("key", "")
        info = NAV_PROCS.get(key)
        if info:
            info["cfg"]["cmd"] = str(d.get("cmd", ""))
            info["cfg"]["cmd_ts"] = time.time()
            _write_ctl(info["ctl"], info["cfg"])
            return {"ok": True}
        return {"ok": False}

    if act == "close_one":
        key = d.get("key", "")
        info = NAV_PROCS.pop(key, None)
        if info:
            info["cfg"]["quit"] = True
            _write_ctl(info["ctl"], info["cfg"])
            try: info["proc"].terminate()
            except Exception: pass
            try: os.remove(info["ctl"])
            except OSError: pass
        return {"ok": True, "abertos": nav_vivos()}

    if act == "app_fs":
        nav_app_fs(d.get("on")); return {"ok": True}
    if act == "app_show":
        show_window(); return {"ok": True}
    if act.startswith("hist_"): return nav_hist(act, d)
    if act in ("cfg_get", "cfg_set"): return nav_cfg(act, d)
    if act.startswith("dl_"): return nav_downloads(act, d)
    if act.startswith("ext_"): return nav_ext(act, d)

    if not nav_ok_id(pid): return {"ok": False}
    pasta = os.path.join(nav_root(), "perfis", pid)

    if act == "open":
        url = d.get("url", "")
        if not re.match(r"^https?://", url): return {"ok": False}
        site_id = str(d.get("site", ""))[:40]
        key = f"{site_id}|{pid}"
        rect = d.get("rect") or {}
        if key in nav_vivos():
            nav_api("sync", {"active": key, "rect": rect})
            return {"ok": True, "already": True, "key": key}
        q = NAV_QUENTE.pop(pid, None)
        if q and q["proc"].poll() is None:             # aproveita a janela que já estava pronta
            q["cfg"].update(quente=False, vis=True, goto=url, gotoid=time.time())
            _write_ctl(q["ctl"], q["cfg"])
            info = q
            log(f"nav open: janela pré-aquecida site={site_id}")
        else:
            info = nav_spawn(pid, pasta, url, d.get("titulo", "Navegador"), rect)
            log(f"nav open: nova janela site={site_id}")
        NAV_PROCS[key] = info
        nav_api("sync", {"active": key, "rect": rect})
        threading.Thread(target=nav_aquecer, args=(pid,), daemon=True).start()     # prepara a próxima
        return {"ok": True, "key": key}

    if act == "aquecer":
        threading.Thread(target=nav_aquecer, args=(pid,), daemon=True).start()
        return {"ok": True}

    if act in ("close", "limpar"):
        q = NAV_QUENTE.pop(pid, None)
        if q:
            try: q["proc"].terminate()
            except Exception: pass
        for k in [k for k in list(NAV_PROCS.keys()) if k.endswith("|" + pid)]:
            info = NAV_PROCS.pop(k, None)
            if info:
                info["cfg"]["quit"] = True
                _write_ctl(info["ctl"], info["cfg"])
                try: info["proc"].terminate()
                except Exception: pass
                try: os.remove(info["ctl"])
                except OSError: pass
        if act == "limpar":
            time.sleep(0.6)
            shutil.rmtree(pasta, ignore_errors=True)
        return {"ok": True}
    return {"ok": False}


def install_ruffle():
    import urllib.request, io
    hd = {"User-Agent": "MeuCaderno"}
    rels = json.load(urllib.request.urlopen(urllib.request.Request("https://api.github.com/repos/ruffle-rs/ruffle/releases?per_page=10", headers=hd), timeout=30))
    url = next((a["browser_download_url"] for r in rels for a in r.get("assets", []) if "selfhosted" in a["name"] and a["name"].endswith(".zip")), None)
    if not url: raise Exception("pacote do Ruffle não encontrado")
    data = urllib.request.urlopen(urllib.request.Request(url, headers=hd), timeout=300).read()
    os.makedirs(RUF, exist_ok=True)
    with zipfile.ZipFile(io.BytesIO(data)) as z: z.extractall(RUF)
    log("Ruffle instalado")


def bg_enabled():
    try: c = json.load(open(F, encoding="utf-8")).get("cfg", {}); return c.get("background", c.get("bg", True))
    except Exception: return True


def start_mode():
    try: return json.load(open(F, encoding="utf-8")).get("cfg", {}).get("startMode", "bandeja")
    except Exception: return "bandeja"
def page_vis(on):
    try:
        if _window: _window.evaluate_js("window.__vis&&window.__vis(" + ("true" if on else "false") + ")")
    except Exception as e: log(f"page_vis: {e}")
def show_window():
    try:
        if _window:
            was_away = False
            try:
                _h = my_hwnd(); _u = ctypes.windll.user32
                was_away = bool(_h) and (not _u.IsWindowVisible(_h) or bool(_u.IsIconic(_h)))
            except Exception: pass
            _window.show()
            page_vis(True)
            try: _window.restore()
            except Exception: pass
            if was_away: restore_geometry()
            try: _window.on_top = True; time.sleep(0.25); _window.on_top = False
            except Exception: pass
            st.setdefault("acts", []).append({"id": "-", "a": "shown"})
    except Exception as e: log(f"Erro ao mostrar: {e}\n{traceback.format_exc()}")
GEO = os.path.join(DIR, "janela.json")
def geo_loop():
    from ctypes import wintypes as wt
    last = None
    while not st.get("quitting"):
        time.sleep(3)
        try:
            if not _window: continue
            hw = my_hwnd()
            if not hw: continue
            u = ctypes.windll.user32
            if u.IsIconic(hw) or not u.IsWindowVisible(hw) or NAV_FS["on"]: continue
            old = {}
            try: old = json.load(open(GEO))
            except Exception: pass
            g = dict(old); g["max"] = bool(u.IsZoomed(hw))
            if not g["max"]:
                r = wt.RECT(); u.GetWindowRect(hw, ctypes.byref(r)); g.update(x=r.left, y=r.top, w=r.right - r.left, h=r.bottom - r.top)
            if g != last: json.dump(g, open(GEO, "w")); last = g
        except Exception as e: log(f"geo: {e}")
def restore_geometry():
    try:
        try: g = json.load(open(GEO))
        except Exception: g = {}
        hw = None
        for _ in range(40):
            hw = my_hwnd()
            if hw: break
            time.sleep(0.25)
        if not hw: return
        u = ctypes.windll.user32; vw, vh = u.GetSystemMetrics(78), u.GetSystemMetrics(79); vx, vy = u.GetSystemMetrics(76), u.GetSystemMetrics(77)
        u.ShowWindow(hw, 9)
        if all(k in g for k in "xywh") and g["w"] > 300 and g["h"] > 250 and vx - 50 < g["x"] < vx + vw - 100 and vy - 50 < g["y"] < vy + vh - 100:
            u.SetWindowPos(hw, 0, int(g["x"]), int(g["y"]), int(g["w"]), int(g["h"]), 0x14)
        if g.get("max"): u.ShowWindow(hw, 3)
    except Exception as e: log(f"restaurar janela: {e}")
def quit_all():
    threading.Thread(target=lambda: (time.sleep(0.4), os._exit(0)), daemon=True).start()
    log("Saindo"); st["quitting"] = True; st["quit"] = True
    for k, info in list(NAV_PROCS.items()):
        try:
            info["cfg"]["quit"] = True
            _write_ctl(info["ctl"], info["cfg"])
            info["proc"].terminate()
        except Exception:
            pass
    try:
        for d in TMPS: shutil.rmtree(d, True)
        if st.get("tmpico"): os.remove(st["tmpico"])
    except Exception: pass
    try: _window.destroy()
    except Exception: pass


class Srv(ThreadingHTTPServer):
    allow_reuse_address = False
    daemon_threads = True


def ensure_webview():
    global _webview_module
    if _webview_module is not None:
        return _webview_module
    try:
        import webview
        _webview_module = webview
        log("pywebview já instalado.")
        return webview
    except ImportError:
        log("pywebview não encontrado, instalando...")
        try:
            pyexe = sys.executable
            if pyexe.endswith('pythonw.exe'):
                pyexe = pyexe[:-len('pythonw.exe')] + 'python.exe'
            r = subprocess.run([pyexe, '-m', 'pip', 'install', '--quiet', 'pywebview'],
                               capture_output=True, text=True, timeout=300,
                               creationflags=0x08000000 if os.name == 'nt' else 0)
            log(f"pip install retornou {r.returncode}; stderr={r.stderr[:200] if r.stderr else ''}")
            import webview
            _webview_module = webview
            return webview
        except Exception as e:
            log(f"Falha ao instalar pywebview: {e}")
            return None


def _get_saved_window():
    try: return json.load(open(F, encoding="utf-8")).get("cfg", {}).get("win")
    except Exception: return None


def _bind_drop(win):
    try:
        from webview.dom import DOMEventHandler
        def on_drop(e):
            try:
                fs = ((e or {}).get("dataTransfer") or {}).get("files") or []
                paths = [f.get("pywebviewFullPath") for f in fs if isinstance(f, dict) and f.get("pywebviewFullPath")]
                if paths: st["drop"] = {"t": time.time(), "paths": paths}
            except Exception as x: log(f"drop: {x}")
        win.dom.document.events.drop += DOMEventHandler(on_drop, False, False)
    except Exception as x: log(f"drop bind: {x}")


def run_webview(webview, url):
    global _window
    kwargs = dict(min_size=(600, 400), width=1280, height=800)
    if "--bg" in sys.argv: kwargs["minimized"] = True
    try:
        _window = webview.create_window("Meu Caderno", url, **kwargs)
    except Exception as e:
        log(f"Falha create_window: {e}")
        raise

    def on_closing():
        if st.get("quitting") or not bg_enabled():
            for k, info in list(NAV_PROCS.items()):
                try: info["proc"].terminate()
                except Exception: pass
            return True
        threading.Timer(0.05, lambda: (_window.hide(), page_vis(False))).start()
        return False

    try: _window.events.closing += on_closing
    except Exception as e: log(f"Falha event closing: {e}")
    try: _window.events.loaded += lambda *a: _bind_drop(_window)
    except Exception as e: log(f"Falha event loaded: {e}")

    try:
        log("Iniciando webview...")
        os.environ["WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS"] = "--disable-features=PictureInPicture,msPictureInPicture,GlobalMediaControls,MediaRouter,msEdgeShopping,Translate --disable-extensions --autoplay-policy=no-user-gesture-required"
        def on_started():
            try: _window.events.loaded.wait(60)
            except Exception: time.sleep(5)
            try: faulthandler.cancel_dump_traceback_later()
            except Exception: pass
            log("Janela carregada")
            if "--bg" in sys.argv:
                try:
                    k32 = ctypes.windll.kernel32; k32.SetPriorityClass(k32.GetCurrentProcess(), 0x4000)
                    threading.Timer(120, lambda: k32.SetPriorityClass(k32.GetCurrentProcess(), 0x20)).start()
                except Exception: pass
            if "--bg" in sys.argv:
                if start_mode() == "bandeja":
                    try: _window.hide(); page_vis(False)
                    except Exception as e: log(f"hide: {e}")
                else: show_window(); restore_geometry()
            else: restore_geometry()
            threading.Thread(target=geo_loop, daemon=True).start()
            apply_icon()
            if not os.path.exists(os.path.join(RUF, "ruffle.js")):
                def _rf():
                    if "--bg" in sys.argv: time.sleep(60)
                    try: install_ruffle()
                    except Exception as e: log(f"ruffle automático: {e}")
                threading.Thread(target=_rf, daemon=True).start()
        webview.start(on_started, debug=False, storage_path=os.path.join(DIR, "perfil_web"))
        log("webview.start() retornou (inesperado)")
    except Exception as e:
        log(f"Erro webview.start: {e}\n{traceback.format_exc()}")
        raise


def tray_loop():
    try:
        import pystray
        from PIL import Image
    except ImportError:
        log("Instalando pystray/pillow...")
        try:
            pyexe = sys.executable
            if pyexe.endswith('pythonw.exe'):
                pyexe = pyexe[:-len('pythonw.exe')] + 'python.exe'
            subprocess.run([pyexe, '-m', 'pip', 'install', '--quiet', 'pystray', 'pillow'],
                           capture_output=True, creationflags=0x08000000 if os.name == 'nt' else 0)
            import pystray
            from PIL import Image
        except Exception as e:
            log(f"pystray indisponível: {e}")
            return False
    im = Image.open(io.BytesIO(icon_bytes())).convert("RGBA").resize((64, 64))

    def abrir(icon, *_): threading.Thread(target=show_window, daemon=True).start()

    def sair(icon, *_):
        quit_all()
        try: icon.stop()
        except Exception: pass

    ic = pystray.Icon("MeuCaderno", im, "Meu Caderno", pystray.Menu(
        pystray.MenuItem("Abrir", abrir, default=True),
        pystray.MenuItem("Fechar janelas PiP", lambda *_: pip_all("close")),
        pystray.MenuItem("PiP: clique fantasma (ligar/desligar)", lambda *_: pip_all("ghost")),
        pystray.MenuItem("Sair", sair)
    ))
    st["tray"] = ic
    threading.Thread(target=ic.run, daemon=True).start()
    log("Tray iniciado.")
    return True


def launch_browser_fallback(port):
    def find_browser():
        names = ["msedge.exe", "chrome.exe", "brave.exe"]
        roots = [os.environ.get(e) for e in ("ProgramFiles", "ProgramFiles(x86)", "LOCALAPPDATA") if os.environ.get(e)]
        rels = {
            "msedge.exe":  [r"Microsoft\Edge\Application"],
            "chrome.exe":  [r"Google\Chrome\Application", r"Programs\Google\Chrome\Application"],
            "brave.exe":   [r"BraveSoftware\Brave-Browser\Application"],
        }
        for exe in names:
            for root in roots:
                for rel in rels[exe]:
                    p = os.path.join(root, rel, exe)
                    if os.path.isfile(p): return p
        return None

    browser = find_browser()
    url = f"http://127.0.0.1:{port}/"
    if not browser:
        try: webbrowser.open(url)
        except: pass
        return

    saved = _get_saved_window()
    geo = []
    if saved:
        if saved.get("max"): geo = ["--start-maximized"]
        else: geo = [f"--window-size={saved.get('w',1280)},{saved.get('h',800)}",
                     f"--window-position={saved.get('x',60)},{saved.get('y',40)}"]
    else: geo = ["--window-size=1280,800", "--window-position=60,40"]

    flags = [
        "--no-first-run", "--no-default-browser-check",
        "--disable-extensions", "--disable-extensions-except=",
        "--disable-component-extensions-with-background-pages",
        "--disable-default-apps", "--disable-sync",
        "--disable-features=TranslateUI,MediaRouter",
        "--user-data-dir=" + os.path.join(DIR, "perfil_web"),
    ]
    try:
        subprocess.Popen([browser] + geo + ["--app=" + url] + flags)
    except Exception as e:
        log(f"Falha launch browser: {e}")
        try: webbrowser.open(url)
        except: pass


# ---------- INICIALIZAÇÃO ----------
try:
    srv = Srv(("127.0.0.1", PRIMARY_PORT), H)
    port = PRIMARY_PORT
except OSError:
    if "--bg" in sys.argv:
        log("Já existe uma instância e este foi um início automático (--bg): não mexo na janela.")
        sys.exit(0)
    log("Já existe uma instância: pedindo para ela abrir a janela.")
    try:
        import urllib.request; urllib.request.urlopen(f"http://127.0.0.1:{PRIMARY_PORT}/api/show", timeout=3)
    except Exception as e: log(f"falha ao acordar instância: {e}")
    sys.exit(0)

threading.Thread(target=srv.serve_forever, daemon=True).start()
try:
    for _n in os.listdir(TEMPD):
        _p = os.path.join(TEMPD, _n)
        shutil.rmtree(_p, True) if os.path.isdir(_p) else os.remove(_p)
except Exception: pass
url = f"http://127.0.0.1:{port}/"
log(f"Servidor iniciado em {url}")
gerar_estrutura()

bg = "--bg" in sys.argv
webview = ensure_webview()

if webview:
    log("Modo pywebview")
    try:
        import ctypes; ctypes.windll.shell32.SetCurrentProcessExplicitAppUserModelID('MeuCaderno.Programa')
    except Exception: pass
    def _heal():
        if "--bg" in sys.argv: time.sleep(45)
        try:
            if auto_get(): auto_set(True); log('Início com o Windows: caminho atualizado')
        except Exception as e: log(f'autostart: {e}')
    threading.Thread(target=_heal, daemon=True).start()
    try: faulthandler.enable(file=open(LOG, 'a')); faulthandler.dump_traceback_later(90, file=open(LOG, 'a'))
    except Exception: pass
    tray_loop()
    try:
        run_webview(webview, url)
    except Exception:
        log("Falha no pywebview; caindo para navegador")
        launch_browser_fallback(port)
        try:
            while not st["quit"]:
                time.sleep(1)
        except KeyboardInterrupt: pass
else:
    log("Modo fallback (navegador)")
    launch_browser_fallback(port)
    try:
        while not st["quit"]:
            time.sleep(1)
            if st["bye"] and time.time() - st["bye"] > 5 and st["ping"] < st["bye"]:
                break
    except KeyboardInterrupt: pass

log("Encerrando")