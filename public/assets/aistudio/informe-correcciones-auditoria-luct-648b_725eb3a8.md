# Pliego de Correcciones de Auditoría LUCT (648 B) y Especificación de Pestaña Personal de Capacidad Real

## 1. Propósito del Pliego Único y Diagnóstico de Partida

La **Auditoría LUCT** ejecutada sobre el estado actual del repositorio confirmó que el motor posicional previo (`luct-core-c99` y `luct_positional_108b_engine.ts`) y el nuevo motor bipiramidal (`luct_bipyramid_648b_engine.ts`) satisfacen la compilación web (`npx tsc --noEmit` y `npm run build` con salida `0` sobre `1743` módulos), la conservación exacta de carga ($\Delta = 0$ en `4032` ticks sobre `50` bytes iniciales con `1075` cruces por `F6`), la inmunidad a zonas muertas en cargas menores a `3` bytes (`injectPole1To3` con `load = 2` repartido en `1, 1, 0`), el rebote en frontera saturada (`40 + 30 = 70 > 63`, arrojando `crossings = 0`, `bounces = 3` y `delta = 0`) y la proyección 3D plegada sin saltos lineales en `getWallRowPoint3D`. Sin embargo, la aplicación **no aprueba todavía el 100 % del pliego bloqueante** debido a cuatro brechas concretas entre la capa TypeScript, la capa C99 nativa y la metodología de benchmark.

Para evitar la pérdida de contexto entre iteraciones en el sistema generador de código, este documento consolida en una única especificación cerrada todas las correcciones pendientes y define la interfaz de una **Pestaña Personal de Auditoría y Capacidad Real** que exponga en vivo el estado de cada requisito del pliego.

| Bloque del Pliego | Estado Actual en Auditoría | Hallazgo Medido | Acción Requerida en Este Pliego |
| :--- | :--- | :--- | :--- |
| **Bloque A — Compilación y Ensamblador** | Parcial (`PASS` en `108 B`; falta C99 en `648 B`) | `tsc` y `vite build` pasan (`1743` módulos), pero `stepBipyramid648` no tiene binario C99 ni auditoría `objdump -d` | Portar `stepBipyramid648` a C99 nativo (`motor_bipiramidal_648b.c`) y verificar `0` saltos condicionales |
| **Bloque B — Memoria y Prohibiciones Duras** | Parcial (`FAIL` en módulos heredados) | `648 B` usa `Uint8Array` plano y `0` trig, pero `luct_voxel_cube_o1.ts` y `luct_mother_cell_engine.ts` conservan `Math.cos`/`Math.sin` | Erradicar `Math.cos`/`Math.sin` en módulos heredados o aislarlos fuera del núcleo discreto |
| **Bloque C — Hemisferios, Rotación y Conservación** | Parcial (tope `255` en línea `243` y sin estela `F6`) | `maxDelta = 0` en `4032` ticks, pero `delta[idx]` recorta a `255` en lugar de `63` y `F6` carece de permutación de carril y estela | Acotar escritura final a `63` sin romper $\Delta = 0$, rotar carril en `F6` y renderizar estela multi-tick |
| **Bloque D — Suite Funcional y Controles Negativos** | Parcial (faltan `CN2` y `CN3` en `648 B`) | `CN1` (`deltaOnBreak = 12`) pasa en `648 B`; `CN2` y `CN3` solo corren en `108 B` | Integrar `CN2` (acarreo `3×3`) y `CN3` (reloj `419` vs `420`) en `runBipyramid648Audit()` |
| **Bloque E — Capacidad Real y Reproducibilidad** | Incompleto (`volatile` y línea base desigual) | `test_luct_storage.c` usa `volatile`; `motor_posicional_108b.c` compara contra un escalar `double`; falta CSV y benchmark de `648 B` | Quitar `volatile`, igualar la línea base a `4×108 B` / `648 B`, medir mediana de `15` corridas y sellar doble corrida CSV/SHA256 |

---

## 2. Brecha 1: Portabilidad a C99 Nativo y Verificación sin Saltos (`648 B`)

Actualmente el script `luct-core-c99/reproducir.sh` compila sin advertencias los seis ejecutables previos de `108 B` bajo `-std=c99 -O3 -Wall -Wextra -Werror -D_POSIX_C_SOURCE=200112L`, pero el motor bipiramidal de `648 B` existe únicamente en TypeScript. Sin un binario C99 compilado, no es posible verificar mediante `objdump -d` la ausencia de saltos condicionales en la ruta caliente ni medir la latencia real en silicio sobre caché L1.

El sistema generador debe crear el archivo `luct-core-c99/src/motor_bipiramidal_648b.c` respetando estrictamente la arquitectura de memoria plana y la lógica sin ramificaciones condicionales.

1. **Alineación y estándar C99 estricto:** Definir `#define _POSIX_C_SOURCE 200112L` al inicio del archivo y emplear `posix_memalign((void **)&buf, 64, 648)` en caso de asignación dinámica, o un arreglo estático alineado a `64` bytes (`uint8_t buf[648]`) con `int16_t delta[648]` para acumulación síncrona. Queda prohibido usar `aligned_alloc` de C11.
2. **Función `step_bipyramid_648_branchless`:** Traducir paso a paso la lógica de `stepBipyramid648` eliminando sentencias `if/else` dependientes de datos en la ruta caliente:
   * **Compuerta de tensión $T_s$ en `F6` sin saltos:** Calcular en enteros de `64` bits `uint64_t lhs = (uint64_t)free_a * free_b * (occ_a + occ_b)` y `uint64_t rhs = (uint64_t)occ_a * occ_b * (free_a + free_b)`, derivando la máscara booleana `uint8_t gate = (uint8_t)((lhs >= rhs) & ((occ_a + occ_b) <= 63u))` y aplicándola mediante aritmética entera (`gate * cruce + (1u - gate) * rebote`).
   * **Clamping sin saltos a `63`:** Al aplicar el arreglo `delta[i]`, acotar el resultado a `[0, 63]` mediante máscaras binarias sin signo (`uint8_t` saturado en `CELL_MAX_CAP = 63`).
   * **Reloj `C9 mod 7` sin ramificaciones:** Actualizar la columna `8` (`C9`) mediante incremento y máscara de reinicio (`uint8_t f = c9 + 1u; uint8_t rst = (uint8_t)(0u - (uint8_t)(f >= 7u)); c9 = (uint8_t)(f & (uint8_t)(~rst));`).
3. **Verificación de ensamblador (`objdump -d`):** Incorporar la compilación y auditoría de `motor_bipiramidal_648b.c` dentro de `reproducir.sh`, exigiendo cero instrucciones de salto condicional en la función principal de paso.

```bash
gcc -std=c99 -O3 -Wall -Wextra -Werror -D_POSIX_C_SOURCE=200112L \
  luct-core-c99/src/motor_bipiramidal_648b.c -o motor_bipiramidal_648b
objdump -d motor_bipiramidal_648b | awk '/<step_bipyramid_648_branchless>:/,/^$/' \
  | grep -E '\bj[a-z]+' || echo "VERIFICADO: 0 saltos condicionales."
```

---

## 3. Brecha 2: Correcciones al Motor TypeScript, Visor 3D y Módulos Heredados

La auditoría detectó cuatro deficiencias puntuales en el código TypeScript que impiden dar por cerrados los Bloques B, C y D sobre la arquitectura de `648 B`. Todas deben resolverse de forma conjunta antes de ejecutar la batería final.

### 3.1 Tope de Capacidad a `63` (`CELL_MAX_CAP`) en `luct_bipyramid_648b_engine.ts`

En la línea `243` de `luct_bipyramid_648b_engine.ts`, la aplicación final de `delta[idx]` sobre `state.buf[idx]` recorta el valor resultante contra `255` en lugar de `CELL_MAX_CAP` (`63`). Aunque en la prueba estándar de `4032` ticks el máximo observado fue de `11` bytes, si se inyecta carga nueva en `F1` durante el mismo tick en que arriba un flujo de retorno desde `F12`, dos emisores independientes evalúan por separado la holgura `63 - buf[dst]` antes de sumar sus deltas y pueden elevar la celda destino por encima de `63`.

Para corregir esta condición sin violar $\Delta = 0$, el acumulador de aplicación debe verificar la capacidad agregada en el destino antes de confirmar la escritura: si `state.buf[idx] + delta[idx] > 63`, el excedente sobre `63` no puede descartarse silenciosamente; debe mantenerse retenido en los emisores o quedar acotado proporcionalmente en la fase de cálculo de deltas de modo que cada celda cumpla estrictamente `0 <= state.buf[i] <= 63` y `computeTotalCharge(state.buf) === state.initialCharge` en el `100 %` de los ticks.

### 3.2 Integración de `CN2` y `CN3` en `runBipyramid648Audit()`

Actualmente `runBipyramid648Audit()` únicamente ejecuta el control negativo `CN1` (sabotaje de `SWAP`, que detecta `deltaOnBreak = 12`), dejando los controles `CN2` y `CN3` confinados al motor posicional de `108 B` (`runPositionalNegativeControls()` y `motor_posicional_108b.c`). El pliego bloqueante exige que la suite bipiramidal valide de forma autónoma los tres controles negativos:

* **Control Negativo `CN2` (Detección de Acarreo `3 × 3` frente a Isomorfismo `8 × 9`):** Verificar mediante convolución discreta de vectores binarios que el producto maestro $8 \times 9 = 72$ arroja coeficiente máximo de columna `maxCol === 1` (`zero-carry` válido), mientras que el caso de control $3 \times 3 = 9$ arroja `maxCol === 2` (`>= 2`), disparando la detección de acarreo esperado.
* **Control Negativo `CN3` (Desfase de Reloj `419` frente a Cierre `420`):** Ejecutar el contador acoplado `mod 20` y `mod 21` dentro de la misma corrida de auditoría y comprobar que en el tick `419` ambos relojes marcan exactamente `(19, 20)` (desfase detectado) y cierran simultáneamente en `(0, 0)` en el tick `420`.

### 3.3 Rastro Multi-Tick y Permutación Discreta de Carril en `F6`

El visor `BipyramidOctahedron648bPanel.tsx` proyecta correctamente las filas en el orden geométrico plegado (`getWallRowPoint3D`: `Z+ -> F2..F4 -> F6 -> F8..F11 -> Z-`), eliminando el salto de índice lineal `0..11`. No obstante, la auditoría registró que al cruzar el plano ecuatorial `F6` entre una pared emisora y su pared opuesta, el intercambio se ejecuta columna a columna sin permutación discreta de carril y el canvas solo dibuja el puente del tick activo sin rastro histórico.

Para hacer visible la continuidad real del flujo a través de los hemisferios sin recurrir a interpolaciones trigonométricas, el visor debe incorporar dos mecanismos deterministas:

1. **Permutación discreta de carril al cruzar `F6`:** Al completarse un cruce válido (`GATE = 1`) en `F6` entre las paredes enfrentadas (`+X <-> -X`, `+Y <-> -Y`, `+Z <-> -Z`), el índice del surco activo dentro de la terna `{0, 1, 2}` (`{C3, C6, C4}` en ida y `{C1, C2, C7}` en retorno) debe rotar discretamente mediante `nextLane = (lane + 1) % 3`, reproduciendo el giro de $60^\circ / 120^\circ$ de la base hexagonal por simple desplazamiento de índice sin usar `Math.cos` ni `Math.sin`.
2. **Búfer circular de estela histórica en `F6`:** Mantener un arreglo plano fijo de los últimos `K` ticks (por ejemplo `K = 16` eventos de cruce en `F6_A -> F6_B`), almacenando `(tick, toroidId, wallFrom, wallTo, laneFrom, laneTo, gateState)` para renderizar una estela continua con decaimiento de opacidad por edad de tick sobre las aristas reales del octaedro.

### 3.4 Erradicación de `Math.cos` y `Math.sin` en Módulos Heredados

Aunque `luct_bipyramid_648b_engine.ts`, `BipyramidOctahedron648bPanel.tsx` y `luct_positional_108b_engine.ts` están limpios de trigonometría continua, el análisis estático del repositorio sigue encontrando `Math.cos` y `Math.sin` en `luct_voxel_cube_o1.ts` y `luct_mother_cell_engine.ts`. Para que una inspección automática sobre `src/kernel/` certifique cumplimiento total de la prohibición dura de trigonometría en lógica del contenedor, se deben sustituir las rotaciones trigonométricas de ambos archivos heredados por permutaciones discretas en el cubo (`0..3` / `(k + 3) mod 6`), o bien retirar dichas funciones de la ruta de simulación dejando la proyección de cámara aislada exclusivamente en el componente de renderizado.

---

## 4. Brecha 3: Corrección de Benchmarks y Comparativa Justa (Bloque E)

El Bloque E obtuvo veredicto de falla en la auditoría porque dos prácticas de medición en C99 distorsionan el rendimiento real e impiden comparar en igualdad de condiciones el motor LUCT frente a implementaciones convencionales.

### 4.1 Eliminación de `volatile` en `test_luct_storage.c`

En `luct-core-c99/src/test_luct_storage.c` (líneas `93` y `101`), los acumuladores de suma dentro de los bucles de medición están declarados como `volatile`. El calificador `volatile` obliga al compilador a emitir cargas y almacenamientos en memoria en cada iteración del bucle, degradando artificialmente la vectorización y la velocidad de caché L1.

Debe eliminarse `volatile` de ambos bucles de medición en `test_luct_storage.c`. Para impedir que el compilador optimice y elimine el bucle por código muerto (`dead-code elimination`), basta con acumular en variables locales estándar (`uint64_t` y `double`) e imprimir ambos resultados tras detener el reloj `clock_gettime(CLOCK_MONOTONIC, ...)`.

### 4.2 Línea Base Equivalente en `motor_posicional_108b.c` y `motor_bipiramidal_648b.c`

En el archivo `luct-core-c99/motor_posicional_tiempos.csv`, el núcleo `Contenedor108B_branchless` registró `20.345 ns/paso` frente a `Baseline_double_if_else` con `1.448 ns/paso` (`14.047×` más lento para LUCT). Esa comparación es metodológicamente desigual porque la línea base solo suma un único escalar `double`, mientras que el motor posicional actualiza el estado completo de `4` contenedores de `108 B` (`432 B` totales) con sus compuertas, relojes e intercambios.

Para garantizar una comparativa justa bajo el principio de igualdad de carga de trabajo:

* **En `motor_posicional_108b.c`:** Reemplazar la línea base escalar por una estructura `BaselineStruct_4x108B` en coma flotante (`double` con `if/else`) que ejecute exactamente las mismas `4 × 108` actualizaciones posicionales, relojes `mod 7` y transferencias `SWAP` sobre el mismo número de ticks.
* **En `motor_bipiramidal_648b.c`:** Construir una línea base equivalente `BaselineStruct_648B_double` que represente las `6` paredes de `12 × 9` en `double` con condicionales `if/else` para las válvulas `T_s`, el acotamiento a `63.0` y el reparto `1 -> 3`.

### 4.3 Mediana de `15` Corridas para el Motor `648 B`

Tanto `motor_bipiramidal_648b.c` (en C99) como la pestaña personal en TypeScript (vía `performance.now()`) deben ejecutar **15 corridas independientes** de `4032` ticks (o `N` ciclos completos de `4032` ticks) por implementación, ordenando los tiempos obtenidos y reportando la **mediana** en `ns/paso` (y `ops/s`) junto con el rango mínimo–máximo, sin promediar con valores atípicos de arranque en frío ni fijar cifras manuales.

---

## 5. Brecha 4: Exportación CSV Determinista y Doble Corrida en `reproducir.sh`

La auditoría constató que dos corridas consecutivas de `4032` ticks sobre `stepBipyramid648` ya producen exactamente el mismo búfer final con resumen `SHA256` idéntico (`ea1efa7e988cfd1fb08dc217f0545dd0832efef86850e9333744298e1dc512f9`). Lo que resta para cerrar el Bloque E es automatizar la exportación tabular y la verificación criptográfica por doble ejecución.

1. **Esquema obligatorio de `bipyramid_648b_estados.csv`:** Tanto el binario `motor_bipiramidal_648b` como el botón de descarga en la interfaz web deben generar un archivo CSV determinista (sin marcas de tiempo de reloj de pared ni latencias de CPU) con las siguientes columnas exactas: `tick,active_toroid,total_charge,delta_from_initial,center_crossings,center_bounces,c9_wall0,max_cell_value`.
2. **Automatización en `reproducir.sh`:** Ejecutar `./motor_bipiramidal_648b --run 1` y `./motor_bipiramidal_648b --run 2` generando `bipyramid_648b_run1.csv` y `bipyramid_648b_run2.csv`, verificar igualdad bit a bit mediante `cmp -s` o `sha256sum` idéntico, exportar los tiempos reales de las `15` corridas a un manifiesto local separado (`benchmark_bipiramidal_648b_local.csv`) y registrar únicamente los artefactos deterministas en `SHA256SUMS.txt`.

---

## 6. Especificación de la Pestaña Personal de Auditoría y Capacidad Real

Para que el usuario pueda validar todas las capacidades del modelo desde una sola vista sin depender de la consola ni perder el hilo entre pantallas, la aplicación debe incorporar una nueva pestaña dedicada denominada **Auditoría & Capacidad Real (LUCT 648B)**. Esta pestaña operará como un tablero de verificación en vivo conectado directamente al motor `luct_bipyramid_648b_engine.ts` y a los módulos de control existentes.

### 6.1 Estructura Visual en Cuatro Paneles Sincronizados

Para mantener el orden y la lectura directa de la auditoría, la pestaña se organizará en cuatro secciones verticales:

1. **Barra Superior de Ejecución y Parámetros Mínimos:** Incluye el selector de caso de prueba (`Permeable 4032 ticks`, `Saturado > 63`, `Carga Pequeña < 3 B`), un campo numérico de carga inicial (`M`), selector de escala (`108 B` / `432 B` / `648 B`) y ticks (`T`), más dos botones principales: **Ejecutar Auditoría Completa (Bloques A–E)** y **Correr Benchmark (15 Iteraciones)**.
2. **Tabla Semáforo del Checklist Bloqueante (Bloques A–E):** Muestra en formato tabular las `19` verificaciones del pliego agrupadas por bloque, indicando el criterio esperado, el valor medido en la corrida actual y una insignia visual (`PASS`, `DETECTADO`, `PARCIAL` o `FAIL`). Cada fila debe actualizarse dinámicamente al correr las pruebas en el navegador; para los ítems exclusivamente nativos de C99 (`gcc -Werror` y `objdump -d`), la tabla mostrará el último estado verificado del manifiesto o un bloque con el comando exacto listo para copiar y verificar.
3. **Panel Interactivo de Sabotaje (Controles Negativos en Vivo) y Doble Corrida `SHA256`:** Contiene tres interruptores dedicados para comprobar que el sistema atrapa fallas reales:
   * **Activar `CN1` (Romper `SWAP`):** Desactiva la resta en el origen y muestra en rojo el valor `deltaOnBreak != 0` en tiempo real.
   * **Ejecutar `CN2` (Convolución `8 × 9` vs `3 × 3`):** Muestra lado a lado el coeficiente máximo de columna (`1` frente a `2`).
   * **Ejecutar `CN3` (Inspección `t = 419` vs `t = 420`):** Exhibe los pares `(19, 20)` y `(0, 0)` de los relojes `mod 20` y `mod 21`.
   * **Verificador de Doble Corrida `SHA256`:** Botón que ejecuta dos corridas consecutivas independientes de `4032` ticks sobre estados recién inicializados, calcula el hash `SHA256` de ambos búferes de `648 B` mediante `crypto.subtle.digest('SHA-256', ...)` y muestra en pantalla ambos resúmenes hexadecimales confirmando `HASH_1 === HASH_2`.
4. **Panel de Capacidad Real y Descargas:** Despliega la tabla comparativa de rendimiento (mediana de `15` corridas en `ns/paso` y `ops/s`, comparando `stepBipyramid648` en `Uint8Array` plano frente a una implementación equivalente `BaselineStruct_648B_double` con `if/else` en el mismo navegador) y cuatro botones de descarga directa: **Descargar CSV Determinista (`bipyramid_648b_estados.csv`)**, **Descargar Código C99 (`motor_bipiramidal_648b.c`)**, **Descargar Script `reproducir.sh`** y **Descargar Reporte de Auditoría JSON/MD**.

### 6.2 Mapa Exacto de las 19 Filas del Checklist en Pantalla

La tabla semáforo de la pestaña personal debe renderizar exactamente las diecinueve comprobaciones siguientes para que el usuario audite de un vistazo la capacidad real del sistema sin omisiones:

| ID | Bloque | Capacidad / Regla Auditada | Criterio de Aprobación (`PASS` / `DETECTADO`) |
| :--- | :--- | :--- | :--- |
| `A1` | Bloque A | Compilación TypeScript y Vite (`tsc --noEmit` + `vite build`) | Salida `0` sin errores de tipos |
| `A2` | Bloque A | Compilación C99 estricta `648 B` (`-std=c99 -O3 -Wall -Wextra -Werror`) | Binario `motor_bipiramidal_648b` compilado sin advertencias |
| `A3` | Bloque A | Ruta caliente sin saltos condicionales (`objdump -d`) | `0` saltos condicionales en `step_bipyramid_648_branchless` |
| `B1` | Bloque B | Búfer binario plano único | Estado completo contenido en `Uint8Array(648)` |
| `B2` | Bloque B | Prohibición total de trigonometría en `src/kernel/` | `0` ocurrencias de `Math.cos`, `Math.sin` o `rotateZ3D` |
| `B3` | Bloque B | Prohibición de teletransporte en escala o centro | Avance paso a paso por `PATH_FORWARD` / `PATH_RETURN` |
| `B4` | Bloque B | Aislamiento estricto de reloj `C9` | `C9` avanza `(C9 + 1) mod 7` y no suma en `totalCharge` |
| `C1` | Bloque C | Conservación absoluta de masa/carga | `maxDelta === 0` en el `100 %` de los ticks |
| `C2` | Bloque C | Acotamiento estricto por celda | `0 <= buf[i] <= 63` en todo instante (sin recorte a `255`) |
| `C3` | Bloque C | Mapeo geométrico plegado sin saltos lineales | `getWallRowPoint3D` en orden `Z+ -> F2..F4 -> F6 -> F8..F11 -> Z-` |
| `C4` | Bloque C | Rotación discreta de carril y estela multi-tick en `F6` | Permutación `(lane + 1) % 3` y búfer circular visible en `F6` |
| `C5` | Bloque C | Cargas pequeñas sin zona muerta (`< 3 B`) | Inyección `load = 2` (`1, 1, 0`) cruza `F6` sin atasco |
| `D1` | Bloque D | Ciclo maestro `4032` ticks (`MCM(56, 64, 63)`) | Cierre exacto con `maxDelta === 0` y `cruces > 0` |
| `D2` | Bloque D | Válvula `T_s` permeable vs. saturada (`> 63`) | Permeable cruza; saturada (`70 > 63`) da `crossings === 0`, `bounces === 3` |
| `D3` | Bloque D | Control Negativo `CN1` (Sabotaje de `SWAP`) | Al omitir resta en origen dispara `delta !== 0` (`DETECTADO`) |
| `D4` | Bloque D | Controles Negativos `CN2` (`3×3`) y `CN3` (`419` vs `420`) | `CN2`: `8×9 = 1` vs `3×3 = 2`; `CN3`: `(19, 20)` en `419` y `(0, 0)` en `420` |
| `E1` | Bloque E | Benchmark honesto (mediana de `15` corridas sin `volatile`) | Mediana en `ns/paso` y `ops/s` sin calificador `volatile` |
| `E2` | Bloque E | Comparativa justa de carga equivalente | `648 B` plano frente a `BaselineStruct_648B_double` (`if/else`) |
| `E3` | Bloque E | Determinismo bit a bit (`CSV + SHA256` en doble corrida) | `HASH_1 === HASH_2` y archivos `run1.csv === run2.csv` |

---

## 7. Directiva de Ejecución Única para el Sistema Generador

Al entregar este documento al sistema generador de código, este debe ejecutar todas las modificaciones en una sola pasada secuencial, sin pedir aclaraciones intermedias y validando cada paso contra los criterios bloqueantes antes de dar la tarea por terminada:

1. Aplicar los ajustes en TypeScript: tope `<= 63` con conservación $\Delta = 0$ en `luct_bipyramid_648b_engine.ts`, inclusión de `CN2` y `CN3` en `runBipyramid648Audit()`, permutación de carril y estela multi-tick en `F6` dentro de `BipyramidOctahedron648bPanel.tsx`, y limpieza de `Math.cos`/`Math.sin` en `luct_voxel_cube_o1.ts` y `luct_mother_cell_engine.ts`.
2. Construir e integrar la pestaña **Auditoría & Capacidad Real (LUCT 648B)** con el checklist completo de `19` ítems (Bloques A–E), controles negativos interactivos, verificador `SHA256` de doble corrida, benchmark de `15` iteraciones contra línea base equivalente de `648 B` y descargas de CSV/C99.
3. Implementar `luct-core-c99/src/motor_bipiramidal_648b.c`, corregir `volatile` en `test_luct_storage.c`, nivelar la línea base de `motor_posicional_108b.c` a `4 × 108 B`, y actualizar `luct-core-c99/reproducir.sh` con la doble corrida determinista y verificación `objdump -d`.
4. Ejecutar y reportar en consola sin truncamientos: `npx tsc --noEmit`, `npm run build`, búsqueda estática de `Math.cos`/`Math.sin` en `src/kernel/`, `./reproducir.sh` completo, salida de `objdump -d` para `step_bipyramid_648_branchless`, mediana de `15` corridas y verificación `sha256sum -c SHA256SUMS.txt`.
