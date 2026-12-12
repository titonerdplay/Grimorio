# Pega do CHANGELOG.md a seção da versão (ex.: "## v19 ...") e imprime como texto das notas da Release.
import re, sys
ver = sys.argv[1].lstrip("vV")
try: linhas = open("CHANGELOG.md", encoding="utf-8").read().splitlines()
except OSError: linhas = []
saida, dentro = [], False
for l in linhas:
    if re.match(r"^##\s", l):
        if dentro: break
        dentro = re.match(r"^##\s+[vV]?" + re.escape(ver) + r"(?![\d.]*\d)", l) is not None
        continue
    if dentro: saida.append(l)
print("\n".join(saida).strip())
