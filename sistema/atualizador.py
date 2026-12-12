# -*- coding: utf-8 -*-
# Atualizador do Meu Caderno: baixa a última "Release" do GitHub e troca os arquivos do programa.
# - NUNCA mexe na pasta dados/ (suas notas, mídia, senha...).
# - Configuração: atualizacao.json  ->  {"repo": "usuario/repositorio"}
# - Pasta com ".git" (a sua, de desenvolvedor) = atualização automática DESLIGADA, para não sobrescrever o seu trabalho.
# - Falhou? Volta tudo do backup (dados/_update/backup) e reabre a versão antiga.
import os, sys, json, re, time, shutil, zipfile, hashlib, threading, subprocess
import urllib.request, urllib.error
from urllib.parse import urlparse

B = os.path.dirname(os.path.abspath(__file__))          # pasta do código (a "sistema", ou a própria raiz no formato antigo)
UA = "MeuCaderno-Atualizador"
HOSTS_OK = ("github.com", "githubusercontent.com")      # só baixa daqui
MAX_ZIP = 300 * 2**20
NAO_COPIAR_NOMES = {"atualizacao.json", ".gitignore", ".gitattributes", "readme.md", "estrutura.txt", "_remover.txt",
                    "versao.txt", "configurar.py"}
NAO_COPIAR_PARTES = {".git", ".github", "__pycache__", "dados"}


def _raiz(base=None):
    b = base or B
    return os.path.dirname(b) if os.path.basename(b).lower() == "sistema" else b       # pasta de fora: dados/, .exe, atalhos


def _upd(base=None): return os.path.join(_raiz(base), "dados", "_update")


def log(msg, base=None):
    try:
        os.makedirs(os.path.join(_raiz(base), "dados"), exist_ok=True)
        with open(os.path.join(_raiz(base), "dados", "log.txt"), "a", encoding="utf-8") as f:
            f.write(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] [atualizador] {msg}\n")
    except Exception: pass


# ---------- configuração e versões ----------
def config(base=None):
    c = None
    for pasta in (base or B, _raiz(base)):
        try:
            with open(os.path.join(pasta, "atualizacao.json"), encoding="utf-8") as f: c = json.load(f); break
        except Exception: pass
    if c is None: return {}
    repo = str(c.get("repo", "")).strip().strip("/")
    ok = re.fullmatch(r"[A-Za-z0-9_.-]+/[A-Za-z0-9_.-]+", repo) and not repo.upper().startswith("SEU_")
    c["repo"] = repo if ok else ""
    return c


def versao_local(base=None):
    for pasta in (base or B, _raiz(base)):
        try:
            with open(os.path.join(pasta, "VERSAO.txt"), encoding="utf-8") as f: v = f.readline().strip()
            return v.lstrip("vV") or "0"
        except Exception: pass
    return "0"


def modo_dev(base=None):
    for b in (base or B, _raiz(base)):
        if os.path.exists(os.path.join(b, ".git")) or os.path.exists(os.path.join(b, ".dev")): return True
    return False


def _nums(v):
    n = tuple(int(x) for x in re.findall(r"\d+", str(v or "")))
    return n or (0,)


def _maior(a, b):
    a, b = _nums(a), _nums(b); t = max(len(a), len(b))
    return a + (0,) * (t - len(a)) > b + (0,) * (t - len(b))


def _host_ok(url):
    try:
        u = urlparse(url); h = (u.hostname or "").lower()
        return u.scheme == "https" and any(h == d or h.endswith("." + d) for d in HOSTS_OK)
    except Exception: return False


def _req(url, timeout=10):
    return urllib.request.urlopen(urllib.request.Request(url, headers={"User-Agent": UA, "Accept": "application/vnd.github+json"}), timeout=timeout)


# ---------- consulta ao GitHub ----------
_ult = {}                      # dados internos da última consulta (link do zip etc.)
_cache = {"t": 0, "net": None}
_lk = threading.Lock()
_estado = {"fase": "ocioso", "pct": 0, "msg": ""}


def _consultar(repo):
    try:
        with _req(f"https://api.github.com/repos/{repo}/releases/latest") as r: rel = json.loads(r.read().decode("utf-8"))
    except urllib.error.HTTPError as e:
        return {"motivo": "sem_release" if e.code == 404 else f"erro_http_{e.code}"}
    except Exception as e:
        log(f"consulta falhou: {e}"); return {"motivo": "offline"}
    tag = str(rel.get("tag_name") or "")
    dl, tam, dig = None, 0, ""
    zips = [a for a in (rel.get("assets") or []) if str(a.get("name", "")).lower().endswith(".zip") and a.get("browser_download_url")]
    # o zip de ATUALIZAÇÃO é o pequeno "MeuCaderno-v19.zip"; o "...-Instalacao-v19.zip" (com .exe) é só para quem ainda não tem o programa
    zips.sort(key=lambda a: (not re.fullmatch(r"MeuCaderno-v[\d.]+\.zip", str(a.get("name", "")), re.I), "instala" in str(a.get("name", "")).lower()))
    if zips:
        a = zips[0]; dl, tam, dig = a["browser_download_url"], int(a.get("size") or 0), str(a.get("digest") or "")
    if not dl and rel.get("zipball_url"): dl = rel["zipball_url"]
    net = {"versao": tag.lstrip("vV"), "titulo": str(rel.get("name") or tag), "notas": str(rel.get("body") or ""),
           "url": str(rel.get("html_url") or ""), "publicado": str(rel.get("published_at") or "")}
    _ult.clear(); _ult.update(dl=dl, tam=tam, digest=dig, **net)
    return net


def checar(force=False):
    res = {"local": versao_local(), "habilitado": False, "nova": False}
    u = _ler_ultimo()
    if u and not u.get("visto"): res["ultimo"] = u
    cfg = config()
    if not cfg.get("repo"): res["motivo"] = "sem_repo"; return res
    if modo_dev(): res["motivo"] = "dev"; return res
    res["habilitado"] = True
    with _lk:
        if force or not _cache["net"] or time.time() - _cache["t"] > 1800:
            net = _consultar(cfg["repo"])
            if net.get("versao"): _cache["net"], _cache["t"] = net, time.time()
        else: net = _cache["net"]
    res.update(net)
    res["nova"] = bool(net.get("versao")) and _maior(net["versao"], res["local"]) and bool(_ult.get("dl"))
    return res


# ---------- baixar e preparar (com o programa aberto) ----------
def estado(): return dict(_estado)


def _set(fase, pct=0, msg=""): _estado.update(fase=fase, pct=pct, msg=msg)


def preparar():
    if _estado["fase"] in ("baixando", "verificando"): return
    _set("baixando", 0, "Começando…")
    threading.Thread(target=_preparar, daemon=True).start()


def _baixar(url, dest, tam_esperado):
    if not _host_ok(url): raise RuntimeError("endereço de download não permitido")
    h = hashlib.sha256(); got = 0
    with _req(url, timeout=30) as r:
        if not _host_ok(r.geturl()): raise RuntimeError("download redirecionado para endereço não permitido")
        total = int(r.headers.get("Content-Length") or tam_esperado or 0)
        if total > MAX_ZIP: raise RuntimeError("pacote grande demais")
        with open(dest, "wb") as f:
            while True:
                b = r.read(256 * 1024)
                if not b: break
                f.write(b); h.update(b); got += len(b)
                if got > MAX_ZIP: raise RuntimeError("pacote grande demais")
                _set("baixando", int(got * 85 / total) if total else 40, f"Baixando… {got // 1024} KB")
    return h.hexdigest()


def _extrair(zp, dest):
    shutil.rmtree(dest, ignore_errors=True); os.makedirs(dest)
    with zipfile.ZipFile(zp) as z:
        tot = 0
        for i in z.infolist():
            partes = i.filename.replace("\\", "/").split("/")
            if i.filename.startswith(("/", "\\")) or ".." in partes or ":" in partes[0]: raise RuntimeError("pacote com caminho inválido")
            tot += i.file_size
            if tot > 800 * 2**20: raise RuntimeError("pacote grande demais")
        z.extractall(dest)
    itens = os.listdir(dest)
    if len(itens) == 1 and os.path.isdir(os.path.join(dest, itens[0])) and not os.path.exists(os.path.join(dest, "index.html")):
        sub = os.path.join(dest, itens[0])      # zip do GitHub ("source code") vem com uma pasta por fora
        for n in os.listdir(sub): shutil.move(os.path.join(sub, n), os.path.join(dest, n))
        os.rmdir(sub)


def _validar(dest):
    for need in ("index.html", "caderno_nucleo.pyw"):
        if not os.path.isfile(os.path.join(dest, need)): raise RuntimeError(f"pacote incompleto (falta {need})")
    for root, _d, fs in os.walk(dest):
        for f in fs:
            if f.lower().endswith((".py", ".pyw")):
                p = os.path.join(root, f)
                try:
                    with open(p, "rb") as fh: compile(fh.read(), p, "exec")
                except SyntaxError: raise RuntimeError(f"o arquivo {f} do pacote tem erro")


def _preparar():
    try:
        if modo_dev(): raise RuntimeError("modo desenvolvedor: atualização desligada")
        if not _ult.get("dl") or not _maior(_ult.get("versao"), versao_local()): raise RuntimeError("nenhuma atualização nova")
        up = _upd(); os.makedirs(up, exist_ok=True)
        novo = os.path.join(up, "novo"); zp = os.path.join(up, "pacote.zip")
        for p in (os.path.join(up, "pendente.json"),):
            try: os.remove(p)
            except OSError: pass
        sha = _baixar(_ult["dl"], zp, _ult.get("tam"))
        dig = (_ult.get("digest") or "").lower()
        _set("verificando", 88, "Conferindo o pacote…")
        if dig.startswith("sha256:") and dig[7:] != sha: raise RuntimeError("o arquivo baixado não confere (sha256)")
        _extrair(zp, novo); _set("verificando", 95, "Conferindo os arquivos…")
        _validar(novo)
        with open(os.path.join(up, "pendente.json"), "w", encoding="utf-8") as f:
            json.dump({"versao": _ult["versao"], "titulo": _ult.get("titulo", ""), "notas": _ult.get("notas", "")}, f, ensure_ascii=False)
        _set("pronto", 100, "Pronto: falta reiniciar")
        log(f"pacote v{_ult['versao']} pronto")
    except Exception as e:
        log(f"preparar falhou: {e}"); _set("erro", 0, str(e) or "erro ao baixar")


# ---------- reiniciar e aplicar ----------
_FL = (0x00000008 | 0x00000200 | 0x08000000) if os.name == "nt" else 0     # destacado, sem janela


def reiniciar():
    """Chamado pelo núcleo. Abre o ajudante (cópia deste arquivo) e o núcleo deve se fechar logo depois."""
    if _estado["fase"] != "pronto": raise RuntimeError("nada pronto para aplicar")
    up = _upd(); helper = os.path.join(up, "aplicar_helper.py")
    shutil.copy2(os.path.abspath(__file__), helper)
    exe = sys.executable
    if exe.lower().endswith("python.exe") and os.path.exists(exe[:-len("python.exe")] + "pythonw.exe"): exe = exe[:-len("python.exe")] + "pythonw.exe"
    nucleo = os.path.join(B, "caderno_nucleo.pyw")
    subprocess.Popen([exe, helper, "--aplicar", str(os.getpid()), B, nucleo], cwd=_raiz(), creationflags=_FL, close_fds=True,
                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def _vivo(pid):
    try:
        if os.name == "nt":
            import ctypes
            k = ctypes.windll.kernel32; h = k.OpenProcess(0x00100000, False, int(pid))
            if not h: return False
            r = k.WaitForSingleObject(h, 0); k.CloseHandle(h); return r == 0x102
        os.kill(int(pid), 0); return True
    except Exception: return False


def _ignorar(rel):
    p = rel.replace("\\", "/").lower().split("/")
    return (p[-1] in NAO_COPIAR_NOMES) or p[-1].endswith(".lnk") or any(x in NAO_COPIAR_PARTES for x in p[:-1])


def _copiar(src, dst):
    for t in range(20):
        try:
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            tmp = dst + ".novo"; shutil.copy2(src, tmp); os.replace(tmp, dst); return
        except OSError:
            if t == 19: raise
            time.sleep(0.5)


def aplicar(base):
    """Copia dados/_update/novo/* por cima do programa (menos dados/). Devolve (ok, mensagem)."""
    up = _upd(base); novo = os.path.join(up, "novo"); bk = os.path.join(up, "backup")
    if not os.path.isdir(novo): return False, "nenhum pacote para aplicar"
    try:
        with open(os.path.join(up, "pendente.json"), encoding="utf-8") as f: pend = json.load(f)
    except Exception: return False, "pacote sem informações"
    shutil.rmtree(bk, ignore_errors=True); os.makedirs(bk)
    feitos = []                       # (rel, tinha_antes)

    def guardar(rel):
        dst = os.path.join(base, rel); tinha = os.path.isfile(dst)
        if tinha:
            os.makedirs(os.path.dirname(os.path.join(bk, rel)), exist_ok=True); shutil.copy2(dst, os.path.join(bk, rel))
        feitos.append((rel, tinha))
    try:
        for root, _d, fs in os.walk(novo):
            for f in fs:
                rel = os.path.relpath(os.path.join(root, f), novo)
                if _ignorar(rel): continue
                guardar(rel); _copiar(os.path.join(root, f), os.path.join(base, rel))
        try:
            with open(os.path.join(novo, "_remover.txt"), encoding="utf-8") as f: lista = [l.strip() for l in f if l.strip() and not l.startswith("#")]
        except OSError: lista = []
        for rel in lista:
            rel = os.path.normpath(rel)
            if rel.startswith("..") or os.path.isabs(rel) or _ignorar(rel): continue
            if os.path.isfile(os.path.join(base, rel)): guardar(rel); os.remove(os.path.join(base, rel))
        with open(os.path.join(base, "VERSAO.txt"), "w", encoding="utf-8") as f: f.write(str(pend["versao"]) + "\n")
    except Exception as e:
        log(f"aplicar falhou, voltando atrás: {e}", base)
        for rel, tinha in reversed(feitos):
            try:
                dst = os.path.join(base, rel)
                if tinha: shutil.copy2(os.path.join(bk, rel), dst)
                elif os.path.isfile(dst): os.remove(dst)
            except Exception as e2: log(f"rollback {rel}: {e2}", base)
        return False, f"não foi possível trocar os arquivos ({e}); a versão antiga foi mantida"
    shutil.rmtree(novo, ignore_errors=True)
    for n in ("pacote.zip", "pendente.json"):
        try: os.remove(os.path.join(up, n))
        except OSError: pass
    _gravar_ultimo(base, True, pend["versao"], pend.get("notas", ""), "")
    log(f"atualizado para v{pend['versao']} ({len(feitos)} arquivos)", base)
    return True, ""


def _gravar_ultimo(base, ok, versao, notas, msg):
    try:
        os.makedirs(_upd(base), exist_ok=True)
        with open(os.path.join(_upd(base), "ultimo.json"), "w", encoding="utf-8") as f:
            json.dump({"ok": ok, "versao": versao, "notas": notas, "msg": msg, "visto": False}, f, ensure_ascii=False)
    except Exception: pass


def _ler_ultimo(base=None):
    try:
        with open(os.path.join(_upd(base), "ultimo.json"), encoding="utf-8") as f: return json.load(f)
    except Exception: return None


def marcar_visto(): _fix_visto()


def _fix_visto():
    try:
        p = os.path.join(_upd(), "ultimo.json")
        with open(p, encoding="utf-8") as f: u = json.load(f)
        u["visto"] = True
        with open(p, "w", encoding="utf-8") as f: json.dump(u, f, ensure_ascii=False)
    except Exception: pass


def _main_helper(pid, base, nucleo):
    log(f"ajudante: esperando o programa (pid {pid}) fechar", base)
    t0 = time.time()
    while _vivo(pid) and time.time() - t0 < 40: time.sleep(0.3)
    if _vivo(pid):
        _gravar_ultimo(base, False, "", "", "o programa não fechou a tempo; tente de novo"); log("programa não fechou; abortado", base); return
    time.sleep(1.2)
    try: ok, msg = aplicar(base)
    except Exception as e: ok, msg = False, str(e)
    if not ok:
        _gravar_ultimo(base, False, "", "", msg); log(f"falha: {msg}", base)
    subprocess.Popen([sys.executable, nucleo], cwd=_raiz(base), creationflags=_FL, close_fds=True,
                     stdin=subprocess.DEVNULL, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


if __name__ == "__main__" and len(sys.argv) >= 5 and sys.argv[1] == "--aplicar":
    try: _main_helper(int(sys.argv[2]), sys.argv[3], sys.argv[4])
    except Exception as _e: log(f"ajudante: {_e}", sys.argv[3])
