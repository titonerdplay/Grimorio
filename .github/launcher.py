# -*- coding: utf-8 -*-
# Launcher do Meu Caderno: é o "pythonw embutido" que vira o MeuCaderno.exe (veja .github/workflows/release.yml).
# Ele se comporta como "pythonw.exe script.pyw argumentos": o núcleo continua sendo o caderno_nucleo.pyw SOLTO na pasta
# (por isso o atualizador troca o código normalmente) e todo lugar do núcleo que abre "sys.executable + script"
# (navegador, início com o Windows, atalhos) funciona igual dentro do .exe.
# Sem argumentos: abre o caderno_nucleo.pyw. Para testar no PC sem compilar: python launcher.py
import os, sys, runpy, traceback, time


def _pasta():
    return os.path.dirname(os.path.abspath(sys.executable if getattr(sys, "frozen", False) else __file__))


def _aviso(txt):
    try:
        import ctypes
        ctypes.windll.user32.MessageBoxW(0, txt, "Meu Caderno", 0x10)
    except Exception:
        pass


def _log(base, txt):
    try:
        os.makedirs(os.path.join(base, "dados"), exist_ok=True)
        with open(os.path.join(base, "dados", "log.txt"), "a", encoding="utf-8") as f:
            f.write(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] [launcher] {txt}\n")
    except Exception:
        pass


def _esconder(pasta):
    """Deixa a pasta 'sistema' oculta no Windows (aparece só com 'Itens ocultos' ligado)."""
    try:
        import ctypes
        if os.path.basename(pasta).lower() == "sistema": ctypes.windll.kernel32.SetFileAttributesW(pasta, 0x10 | 0x02)
    except Exception:
        pass


def main():
    try:
        import multiprocessing; multiprocessing.freeze_support()
    except Exception:
        pass
    base = _pasta()                                   # onde está o MeuCaderno.exe (e a pasta dados)
    cod = os.path.join(base, "sistema")
    cod = cod if os.path.isdir(cod) else base          # onde está o código do programa
    _esconder(cod)
    args = sys.argv[1:]
    if args and args[0] in ("-m", "-c"):          # o núcleo tenta "python -m pip install" se faltar pacote: no .exe os pacotes já vêm dentro
        _log(base, "pedido de '" + " ".join(args[:3]) + "' ignorado (pacotes já vêm no .exe)")
        sys.exit(1)
    if args and args[0].lower().endswith((".py", ".pyw")):
        script, rest = os.path.abspath(args[0]), args[1:]
    else:
        script, rest = os.path.join(cod, "caderno_nucleo.pyw"), args
        try: os.chdir(base)
        except OSError: pass
    if not os.path.isfile(script):
        _log(base, "arquivo não encontrado: " + script)
        _aviso("Não encontrei " + os.path.basename(script) + " na pasta do programa.\nMantenha o MeuCaderno.exe junto dos outros arquivos.")
        sys.exit(2)
    sys.argv = [script] + rest
    sys.path.insert(0, os.path.dirname(script))
    try:
        runpy.run_path(script, run_name="__main__")
    except SystemExit:
        raise
    except BaseException:
        _log(base, "erro fatal:\n" + traceback.format_exc())
        _aviso("O Meu Caderno encontrou um erro e fechou.\nDetalhes em dados\\log.txt")
        sys.exit(1)


if __name__ == "__main__":
    main()
