================================================================================
  LUCT · ACELERADOR MODULAR ADAPTATIVO v1.0 (WINDOWS C99 · CERO DRIVERS)
================================================================================

1. COMO COMPILAR EN WINDOWS (w64devkit)
--------------------------------------------------------------------------------
  1) Extrae todo el .ZIP en una carpeta limpia.
  2) Abre la terminal de w64devkit dentro de esa carpeta.
  3) Escribe:
       make
  4) Listo: se crean LUCT_Acelerador.exe (ventana) y luct_adaptive_cli.exe.

2. COMO PROBAR Y SACAR TU REPORTE PRE / ACTIVO / POST (.TXT)
--------------------------------------------------------------------------------
  Paso 1 (PRE): Abre LUCT_Acelerador.exe sin presionar ENCENDER LUCT todavia.
                Espera 20 a 60 segundos mientras graba el estado PRE_APAGADO
                (CPU del sistema, Chrome u otros procesos y fallos/s).
  Paso 2 (ACTIVO): Haz clic en [ ENCENDER LUCT ] y abre tu juego o usa tu PC
                   normalmente (estado LUCT_ENCENDIDO).
  Paso 3 (POST): Cuando termines, presiona [ APAGAR LUCT ] unos segundos para
                 grabar POST_APAGADO y luego haz clic en [ Exportar Log .TXT ].
                 Se guarda junto al .exe y se abre directo en el Bloc de Notas.

3. QUE INCLUYE EL REPORTE Y LA PANTALLA
--------------------------------------------------------------------------------
  - Cuadro Resumen Global: compara % CPU del sistema y RAM entre Pre, Activo
    y Post usando exactamente la misma lectura imparcial de Windows.
  - Cuadro por Aplicacion: compara proceso por proceso (GoWR.exe, chrome.exe,
    etc.) su CPU %, RAM en MB y fallos de pagina por segundo (PF/s).
  - Contenedor Adaptativo: lee RAM libre, hilos de CPU y disco HDD/SSD/NVMe.
  - Centro Modular 9B: avanza con paso coprimo +5 en anillo L1 (4032) y L2
    (36288 = 4032 * 9) con precalentamiento real en System File Cache.
================================================================================
