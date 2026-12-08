================================================================================
LUCT CELULA 9 — AUTOMATA CELULAR DE BLOQUES BINARIOS (C99 PURO, CERO DRIVERS)
================================================================================

1. QUE HACE ESTE PAQUETE (SIN WINFSP NI UNIDADES VIRTUALES Z:)
--------------------------------------------------------------
- Une el kernel de celula de 9 bytes (luct_kernel_v12, reloj periodo 1792) con
  la biyeccion quiral determinista en Z7* (Variante 1, 64 <-> 64 estados con
  conservacion exacta de popcount T0) y el empaquetado mcm(8, 6) = 24 bits
  (3 bytes <-> 4 paquetes de 6 canales Z7*).
- Implementa los 3 Nodos + Celula 9 en disco (.luct9):
  * Nodo 1 (142): compara bloques por firma + paridad contable; si ya lo
    conoce, conmuta 3 -> 6 sin volver a escribir en Celula 9 (deduplicacion).
  * Nodo 2 (3 <-> 6): pre-procesador biyectivo acoplado al reloj de 9 bytes
    -> cierre geometrico persistido en Celula 9 (.luct9).
  * Nodo 3 (857): post-procesador inverso + espejo metrico que verifica
    bits_entrada == bits_celula9 == bits_salida y FNV-1a 64-bit.
- Incluye ademas un Puente Named Pipe (\\.\pipe\LUCT_Celula9_Bridge) por si
  otro programa tuyo quiere enviar bloques de <= 4095 B y recibirlos devuelta.

2. COMPILACION EN WINDOWS (w64devkit / MinGW-w64)
-------------------------------------------------
Solo abre la terminal en esta carpeta y escribe:
  make

No necesitas WinFsp ni copiar ninguna DLL externa.
Se compilan automaticamente dos ejecutables nativos:
  - LUCT_Celula9.exe      (Interfaz grafica Win32, hilo separado, log en vivo)
  - luct_celula9_cli.exe  (Consola y autotest completo)

Para correr el autotest desde consola:
  luct_celula9_cli.exe selftest
================================================================================
