================================================================================
PAQUETE EMPAQUETABLE: LUCT BOOST VFS — WIN32 GUI + TRAY + WINFSP (C99 PURO)
================================================================================

1. ARCHIVOS INCLUIDOS (8 FICHEROS)
----------------------------------
- luct_boost_cell.h     : Descriptor celular de 9 bytes + directorio 1 MiB +
                          contadores por franja (64B) + API WinFsp GUI.
- luct_boost_engine.c   : Motor C99 determinista O(1) sin if/else/? : en el
                          camino critico, slab 4096B y clave block_key 64-bit.
- luct_win_vfs_bridge.c : Puente Windows WinFsp (1024 SRWLOCK exclusivos,
                          GetSecurityByName, GetFileInfo, ReadDirectory, Read).
- luct_boost_gui.c      : Interfaz Win32 nativa tema oscuro + Bandeja del
                          sistema (NOTIFYICONDATAW) con pausa de CPU (0.0%)
                          al minimizar/ocultar, barra de bypass %, hits/MB
                          ahorrados y boton PayPal (nelson4ntonio@gmail.com).
- luct_boost.rc         : Recursos de version Win32 (VS_VERSION_INFO).
- main.c                : Testbench autoportante C99 (-Wall -Wextra -Werror).
- Makefile              : Targets 'test' (C99) y 'windows' (LUCT_Boost.exe).

2. COMPILACION EN WINDOWS (< 500 KB SIN DEPENDENCIAS PESADAS)
-------------------------------------------------------------
Requisito: Instalar WinFsp (https://winfsp.dev/) marcando el componente
"Developer" en el instalador .msi (para incluir inc\winfsp\winfsp.h y lib\).

Con MinGW-w64 / w64devkit en Windows (detecta WinFsp y compila LUCT_Boost.exe):
  make
  (Si WinFsp esta en otra carpeta: make WINFSP_DIR="C:/TuRuta/WinFsp")
  (Para probar solo el motor C99 sin WinFsp en consola: make test)

Con MSVC (x64 Native Tools Command Prompt):
  rc luct_boost.rc
  cl /O2 /W4 /DUNICODE /D_UNICODE /I"C:\Program Files (x86)\WinFsp\inc" ^
     luct_boost_engine.c luct_win_vfs_bridge.c luct_boost_gui.c luct_boost.res ^
     "C:\Program Files (x86)\WinFsp\lib\winfsp-x64.lib" ^
     comctl32.lib shell32.lib ole32.lib gdi32.lib uuid.lib user32.lib advapi32.lib ^
     /link /SUBSYSTEM:WINDOWS /ENTRY:wWinMainCRTStartup /OUT:LUCT_Boost.exe
================================================================================
