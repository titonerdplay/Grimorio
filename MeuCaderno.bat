@echo off
setlocal EnableExtensions
chcp 65001 >nul 2>&1
cd /d "%~dp0"

REM ============================================================
REM   Meu Caderno - Iniciador
REM   - Procura um Python que REALMENTE funcione
REM   - Se faltar Python ou pacotes, pergunta e instala
REM   - Se estiver tudo OK, abre o programa em silencio
REM ============================================================

set "PYEXE="
set "MISSING="

call :find_python
if not defined PYEXE goto :slow
call :check_deps
if not defined MISSING goto :abrir

:slow
title Meu Caderno - Configuracao inicial
cls
echo.
echo  ============================================================
echo    Meu Caderno - Configuracao inicial
echo  ============================================================
echo.

REM ---------- 1) Python ----------
if defined PYEXE goto :py_ok

echo  [!] Python nao encontrado neste computador.
echo.
echo      Posso baixar e instalar o Python 3.12 oficial agora:
echo        - Baixa de python.org, cerca de 25 MB, precisa de internet
echo        - Instala so para o seu usuario, nao precisa de administrador
echo.
choice /c SN /n /m "  Instalar o Python agora? [S/N] "
if errorlevel 2 goto :py_recusou

call :install_python
call :find_python
if not defined PYEXE goto :py_falhou
echo.
echo  [OK] Python instalado: %PYEXE%
goto :py_ok

:py_recusou
echo.
echo  Ok. Para instalar manualmente:
echo     1. Acesse https://www.python.org/downloads/
echo     2. Baixe o Python 3.12 ou mais novo
echo     3. IMPORTANTE: marque "Add python.exe to PATH"
echo     4. Depois abra este arquivo de novo
echo.
pause
exit /b 1

:py_falhou
echo.
echo  [X] O Python nao foi instalado ou nao foi encontrado depois da instalacao.
echo      Vou abrir a pagina de download no navegador.
echo      Instale por la (marque "Add python.exe to PATH") e abra este arquivo de novo.
start "" "https://www.python.org/downloads/"
echo.
pause
exit /b 1

:py_ok
echo  [OK] Python encontrado: %PYEXE%

REM ---------- 2) pip ----------
"%PYEXE%" -m pip --version >nul 2>&1
if not errorlevel 1 goto :pip_ok
echo  [!] pip nao encontrado, tentando reparar...
"%PYEXE%" -m ensurepip --upgrade >nul 2>&1
"%PYEXE%" -m pip --version >nul 2>&1
if not errorlevel 1 goto :pip_ok
echo.
echo  [X] Nao consegui ativar o pip. Reinstale o Python em https://www.python.org/downloads/
echo.
pause
exit /b 1
:pip_ok
echo  [OK] pip disponivel

REM ---------- 3) Pacotes ----------
call :check_deps
if not defined MISSING goto :deps_ok
echo.
echo  [!] Faltam estes pacotes Python:%MISSING%
echo.
choice /c SN /n /m "  Instalar agora? Precisa de internet [S/N] "
if errorlevel 2 goto :deps_recusou

echo.
echo  Instalando, aguarde...
"%PYEXE%" -m pip install --upgrade%MISSING%
if errorlevel 1 "%PYEXE%" -m pip install --user --upgrade%MISSING%
call :check_deps
if defined MISSING goto :deps_falhou
echo.
echo  [OK] Pacotes instalados!
goto :deps_ok

:deps_recusou
echo.
echo  Ok. Para instalar manualmente, rode num terminal:
echo     "%PYEXE%" -m pip install%MISSING%
echo.
pause
exit /b 1

:deps_falhou
echo.
echo  [X] Nao consegui instalar:%MISSING%
echo      Verifique a internet e tente de novo, ou rode:
echo      "%PYEXE%" -m pip install%MISSING%
echo.
pause
exit /b 1

:deps_ok
REM ---------- 4) WebView2 (apenas aviso) ----------
reg query "HKLM\SOFTWARE\WOW6432Node\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" /v pv >nul 2>&1
if not errorlevel 1 goto :wv_ok
reg query "HKCU\SOFTWARE\Microsoft\EdgeUpdate\Clients\{F3017226-FE2A-4295-8BDF-00C3A9A7E4C5}" /v pv >nul 2>&1
if not errorlevel 1 goto :wv_ok
echo.
echo  [!] WebView2 Runtime nao detectado. O programa tentara abrir no navegador.
echo      Para a janela propria, instale (opcional):
echo      https://go.microsoft.com/fwlink/p/?LinkId=2124703
timeout /t 4 /nobreak >nul
:wv_ok

echo.
echo  Tudo pronto! Abrindo o Meu Caderno...
timeout /t 2 /nobreak >nul
goto :abrir


REM ============================================================
REM  ABRIR O PROGRAMA
REM ============================================================
:abrir
set "PROG=%~dp0"
if exist "%~dp0sistema\caderno_nucleo.pyw" set "PROG=%~dp0sistema\"
if exist "%PROG%caderno_nucleo.pyw" goto :abrir2
echo.
echo  [X] ERRO: "caderno_nucleo.pyw" nao esta nesta pasta!
echo      Coloque MeuCaderno.bat, index.html e caderno_nucleo.pyw juntos.
echo.
pause
exit /b 1
:abrir2
set "PYW=%PYEXE:python.exe=pythonw.exe%"
if exist "%PYW%" goto :com_pyw
start "" "%PYEXE%" "%PROG%caderno_nucleo.pyw"
exit /b 0
:com_pyw
start "" "%PYW%" "%PROG%caderno_nucleo.pyw"
exit /b 0


REM ============================================================
REM  SUB-ROTINAS
REM ============================================================

:find_python
REM Procura um Python que realmente executa (ignora o atalho falso da Microsoft Store)
set "PYEXE="
call :try_py py
if defined PYEXE exit /b 0
call :try_py python
if defined PYEXE exit /b 0
call :try_py python3
if defined PYEXE exit /b 0
REM Locais padrao de instalacao (caso nao esteja no PATH)
for %%V in (313 312 311 310 39) do call :try_dir "%LOCALAPPDATA%\Programs\Python\Python%%V"
if defined PYEXE exit /b 0
for %%V in (313 312 311 310 39) do call :try_dir "%ProgramFiles%\Python%%V"
exit /b 0

:try_py
set "T="
for /f "usebackq delims=" %%P in (`%1 -c "import sys;print(sys.executable)" 2^>nul`) do set "T=%%P"
if not defined T exit /b 0
if exist "%T%" set "PYEXE=%T%"
exit /b 0

:try_dir
if defined PYEXE exit /b 0
if not exist "%~1\python.exe" exit /b 0
set "PATH=%~1;%~1\Scripts;%PATH%"
call :try_py python
exit /b 0

:check_deps
set "MISSING="
"%PYEXE%" -c "import webview" >nul 2>&1
if errorlevel 1 set "MISSING=%MISSING% pywebview"
"%PYEXE%" -c "import pystray" >nul 2>&1
if errorlevel 1 set "MISSING=%MISSING% pystray"
"%PYEXE%" -c "import PIL" >nul 2>&1
if errorlevel 1 set "MISSING=%MISSING% pillow"
exit /b 0

:install_python
set "PYSETUP=%TEMP%\py_setup_meucaderno.exe"
if exist "%PYSETUP%" del /f /q "%PYSETUP%" >nul 2>&1
echo.
echo  Baixando o Python 3.12 (cerca de 25 MB)...
echo.
curl.exe -L -f --retry 3 -# -o "%PYSETUP%" "https://www.python.org/ftp/python/3.12.7/python-3.12.7-amd64.exe"
if exist "%PYSETUP%" goto :dl_ok
echo.
echo  [!] curl falhou, tentando pelo PowerShell...
powershell -NoProfile -ExecutionPolicy Bypass -Command "[Net.ServicePointManager]::SecurityProtocol=[Net.SecurityProtocolType]::Tls12; Invoke-WebRequest -UseBasicParsing -Uri 'https://www.python.org/ftp/python/3.12.7/python-3.12.7-amd64.exe' -OutFile '%PYSETUP%'"
if exist "%PYSETUP%" goto :dl_ok

REM Ultimo recurso: winget
where winget >nul 2>&1
if errorlevel 1 exit /b 1
echo.
echo  [!] Download direto falhou, tentando pelo winget...
winget install -e --id Python.Python.3.12 --scope user --silent --accept-package-agreements --accept-source-agreements
call :refresh_path
exit /b 0

:dl_ok
echo.
echo  Download concluido! Instalando o Python (1 a 3 minutos, nao feche esta janela)...
echo.
echo  Os pontinhos abaixo mostram que NAO travou. Aguarde...
echo.
start "" "%PYSETUP%" /quiet InstallAllUsers=0 PrependPath=1 Include_pip=1 Include_test=0 Include_launcher=0 Shortcuts=0
timeout /t 3 /nobreak >nul
:waitinst
tasklist /fi "imagename eq py_setup_meucaderno.exe" 2>nul | find /i "py_setup_meucaderno" >nul
if errorlevel 1 goto :instdone
<nul set /p "=."
timeout /t 2 /nobreak >nul
goto :waitinst
:instdone
echo.
echo  Instalacao do Python concluida.
del /f /q "%PYSETUP%" >nul 2>&1
call :refresh_path
set "PATH=%LOCALAPPDATA%\Programs\Python\Python312;%LOCALAPPDATA%\Programs\Python\Python312\Scripts;%PATH%"
exit /b 0

:refresh_path
set "USER_PATH="
set "SYS_PATH="
for /f "tokens=2*" %%a in ('reg query "HKCU\Environment" /v Path 2^>nul') do set "USER_PATH=%%b"
for /f "tokens=2*" %%a in ('reg query "HKLM\SYSTEM\CurrentControlSet\Control\Session Manager\Environment" /v Path 2^>nul') do set "SYS_PATH=%%b"
if defined SYS_PATH set "PATH=%SYS_PATH%"
if defined USER_PATH set "PATH=%PATH%;%USER_PATH%"
exit /b 0
