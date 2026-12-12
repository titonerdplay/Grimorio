# Lista (um por linha) todos os módulos que os scripts soltos (.py/.pyw da pasta sistema/) importam, para o PyInstaller
# embutir no .exe. Como o launcher abre o núcleo com runpy, o PyInstaller não "enxerga" esses imports sozinho.
import ast, glob, os, sys

locais = {os.path.splitext(os.path.basename(p))[0] for p in glob.glob("sistema/*.py") + glob.glob("sistema/*.pyw") + glob.glob("sistema/*.py") + glob.glob("sistema/*.pyw")}
achados = set()
for p in sorted(glob.glob("sistema/*.py") + glob.glob("sistema/*.pyw") + glob.glob("sistema/*.py") + glob.glob("sistema/*.pyw")):
    if os.path.basename(p) in ("launcher.py",): continue
    try: arv = ast.parse(open(p, "rb").read(), p)
    except SyntaxError as e: print(f"# erro de sintaxe em {p}: {e}", file=sys.stderr); sys.exit(1)
    for n in ast.walk(arv):
        if isinstance(n, ast.Import):
            for a in n.names: achados.add(a.name)
        elif isinstance(n, ast.ImportFrom) and n.module and n.level == 0:
            achados.add(n.module)
            for a in n.names: achados.add(n.module + "." + a.name)      # pode ser submódulo; se não for, o PyInstaller só avisa
for m in sorted(achados):
    top = m.split(".")[0]
    if top in locais or top in ("winreg", "msvcrt", "_winapi"): continue
    if top[0].isupper() and top != "PIL": continue          # System.*, Microsoft.* = tipos do .NET (pythonnet), não são módulos Python
    print(m)
