# Informe Comparativo y Auditoría Empírica — Núcleo Único `luct-c99`

**Regla de registro aplicada:** `Verdad = (valor, contexto, peso)`. Toda cifra proviene de compilación directa (`gcc -std=c99 -O3 -Wall -Wextra -Werror -pedantic`, `-O0` y `-fsanitize=address,undefined`) y desensamblado (`objdump -d`). Las operaciones se muestran explícitas para su recálculo.

---

## 1. Consolidación Arquitectónica: de `30` archivos fragmentados a `3` archivos fuente C99

En base decimal, la entrega anterior contenía `30` archivos (`10` programas `.c` separados, `10` volcados `.csv`, `2` informes y `8` archivos de configuración y compilación). Esa fragmentación duplicaba motores con constantes y contratos incompatibles.

El paquete unificado `luct-c99` reduce el código del motor y su auditoría base a `3` archivos fuente sin lógica repetida, más `1` suite adversarial independiente (`test_adversarial.c`):

1. `luct_automata.h`: contrato único de estructuras empaquetadas (`Celula9B`, `BloqueL1_64B`, `Contenedor108B`) y estructuras de ejecución (`LuctConfig`, `LuctContenedor`, `LuctRed`).
2. `luct_automata.c`: implementación única que cubre en una sola base:
   - Célula atómica branchless (`luct_step_branchless`) y colisión discreta de `6` bits (`luct_fhp_collide_6b`).
   - Aduana de entrada (`div 9`, `div 8`, `div 7`, `mod 504`) y control de acarreo nulo (`luct_verificar_zero_carry`).
   - Contenedor de `12 × 9 = 108` bytes en layout compacto (`Contenedor108B`), que actúa como **instantánea física de la matriz `12 × 9`** (`uint8_t`, rango `0..255` por celda) conectada vía `luct_contenedor_pack_108b` y `luct_contenedor_unpack_108b` al motor runtime `LuctContenedor` (`992` bytes en `uint64_t`); al desempaquetar reinicia `nivel`, `mascara_filas`, `c9_reloj` y `out_f6_c5` mediante `luct_contenedor_init`, con selección por parámetro de arranque (`LUCT_START_ELASTICO_N1` frente a `LUCT_START_COMPLETO_N6`) y de rol de la fila `F7` (`LUCT_F7_PEDAL_ACTIVO` frente a `LUCT_F7_GUARDA_00`).
   - Red multi-contenedor `LuctRed` (`2080` bytes para el descriptor fijo con soporte de hasta `64` nodos (`LUCT_MAX_NODOS = 64`) y `128` enlaces máximo (`LUCT_MAX_ENLACES = 128`, `128 × 16 = 2048` bytes en tabla de enlaces), escalable mediante puertos `LUCT_PUERTO_F6_C5_OUT`, `LUCT_PUERTO_C3`, `LUCT_PUERTO_C6` y `LUCT_PUERTO_C5_IN` con `Δ = 0`).
3. `luct_audit.c`: batería única de `5` bloques integrados sobre la API real.

En base decimal, las aserciones estáticas en compilación verifican `sizeof(Celula9B) == 9` B, `sizeof(BloqueL1_64B) == 64` B (`7 × 9 + 1 = 64`) y `sizeof(Contenedor108B) == 108` B (`12 × 9 = 108`). En tiempo de ejecución, `sizeof(LuctContenedor) == 992` B (`12 × 9 × 8 = 864` B de matriz `uint64_t` más `128` B de contadores, relojes y configuración) y `sizeof(LuctRed) == 2080` B. Por tanto, etiquetas como `Red4Q = 432 B` (`4 × 108 = 432`) expresan únicamente el layout nominal compacto en almacenamiento/red; en RAM, `4` contenedores en `uint64_t` ocupan `4 × 992 = 3968` B además del descriptor `LuctRed` (`2080` B).

---

## 2. Comparación Empírica: Borrador Original vs Núcleo Único `luct-c99`

### 2.1 Fallo reportado en el borrador previo (`luct_automata_master.c`)

En base decimal, el borrador histórico de `411` líneas (no incluido como fuente independiente dentro de `luct-c99`) registró en su corrida de `4200` pasos con inyección de `12` unidades durante `40` pasos (`12 × 40 = 480` unidades) un resultado `nivel = 6` y `out = 0` (`EXIT 1`), debido a `3` fallos de mecanismo:

1. **Autodrenaje en `F6`:** en base decimal, dividía `m[5][4]` entre `2` en cada tick hacia los ductos `C3` y `C6` de la misma fila `F6`, impidiendo alcanzar el umbral `54`.
2. **Falta de bucle vertical toroidal:** en base decimal, solo movía carga de `F12` a `F1`, aislando las filas `F1..F5` y `F7..F12` al escalar de `N1` a `N6`.
3. **Lectura parcial de disparo en `F6`:** en base decimal, evaluaba `m[5][4] >= 54` en lugar de `suma_fila(F6) >= 54`.

En base hexadecimal, la máscara final reportada en ese fallo histórico de `20` bits fue `0x6A030` (dato histórico del borrador previo; no recalculable dentro del paquete `luct-c99` por no incluirse el archivo original de `411` líneas).

### 2.2 Resultados medidos en el núcleo unificado (`luct-c99/build/luct_audit`)

En base decimal, bajo compilación estricta `gcc -std=c99 -O3 -Wall -Wextra -Werror -pedantic` y `-O0`, los resultados verificados mediante `./reproducir.sh` son:

- **Detector de saltos con autoprueba (`mawk`/`gawk` compatible):** al inyectar una función sintética de control con `jne`, el contador devuelve `1` (`AUTOTEST_CNT == 1`). Sobre `build/luct_audit` (`-O3`) y `build/luct_audit_o0` (`-O0`), el símbolo `<luct_step_branchless>` existe y presenta `0` saltos condicionales en ambos binarios (`-O3`: `0`, `-O0`: `0`).
- **Paridad de compilador (`-O3` frente a `-O0`):** `cmp -s build/out_o3.txt build/out_o0.txt` retorna código `0` (salidas idénticas bit a bit).
- **Bloque `[1]` (Geometría + Branchless):** verifica `sizeof(Celula9B) == 9` B, `sizeof(BloqueL1_64B) == 64` B, `sizeof(Contenedor108B) == 108` B, `sizeof(LuctContenedor) == 992` B, alineación de `64` B en pila y heap, máscara de `6` bits (`0..63`) y guardia de límites `f < 12` (`PASS`).
- **Bloque `[2]` (Aduana y Colisión `6` bits):** verifica la tabla `luct_fhp_collide_6b` en los `64` estados (`64 / 64` con conservación de masa, conservación exacta de momento discreto `(px, py)` y biyección `seen[nxt] == 1`) y los estados de `luct_aduana_evaluar` en los bordes `-1`, `4033`, `504`, `505`, `40` y enlace saturado `64` (`PASS`).
- **Bloque `[3]` (Dinámica, Techo `54`, Guarda `F7`, Redes, Instantánea `108 B` y Contratos):** verifica el escalado elástico `N1 -> N6` sobre `120` ticks con inyección `12 × 40 = 480` unidades (`out = 124`, `disp = 4`, `480 - 124 = 356` unidades retenidas en matriz, `356 + 124 = 480`, `Δ = 0`), la frontera exacta de umbral `53` (`0` disparos) frente a `54` (`> 0` disparos aun con `m[5][4] = 25 < 54` completado por alas laterales `15 + 14 = 29`, `25 + 29 = 54`), la guarda `LUCT_F7_GUARDA_00` con activación de `F8` en `N2` y `suma_fila(F7) == 0`, la prueba de instantánea de matriz `E6` (`pack_108b`/`unpack_108b` sobre `108` celdas asimétricas verificadas celda a celda con `memcmp`, rechazo estricto de valor `256 > 255` y `masa_inyectada == masa_interna`), el contrato exacto de válvula `C5` (`x = 16` en `F1` emite `flujo_c3_acum = 2` y `flujo_c6_acum = 2`, detectando duplicación `M10`), el orden de drenaje `C5` antes que alas (`m[5][4] = 30`, `m[5][3] = 20`, `m[5][1] = 10` emite `out = 33` conservando `m[5][1] = 10`, detectando permutación `M11`), `Red4Q` (`120` ticks, `Δ = 0`), `Red 1->2` (`m1 = 61`, `m2 = 63`) y masa `5,000,000,000` en `uint64_t` sin truncamiento de `32` bits (`PASS`).
- **Bloque `[4]` (Ciclo límite dinámico post-transitorio):** en base decimal, tras `40` ticks adicionales de relajación sobre el estado de `t = 120` (`120 + 40 = 160` ticks), la comparación exacta byte a byte (`memcmp`) sobre `LuctContenedor.m` mide un ciclo límite periódico real de `periodo = 2` ticks (`PASS`). Se retiró la comprobación previa de `t % 20 == 0 && t % 21 == 0` porque evaluaba el índice del bucle y no el estado del motor.
- **Bloque `[5]` (Controles negativos funcionales `CN1..CN4`):** verifica sobre la API real que: `CN1`) `luct_red_inyectar` con `fila = 12` no incrementa `masa_total_inyectada` (`Δ = 0`) y `luct_red_conectar` rechaza `C5_IN` como origen y auto-bucles; `CN2`) `luct_verificar_zero_carry` coincide con la identidad sin acarreo en los `64 × 64 = 4096` pares de `0..63` y en bordes de `32` bits; `CN3`) `LUCT_F7_GUARDA_00` desvía inyecciones dirigidas a `F7` preservando `suma_fila(6) == 0` y `Δ = 0`; `CN4`) una configuración hostil `nucleo_f6 = 50 > techo_f6 = 30` nunca provoca underflow en `uint64_t` (`PASS`).

En base decimal, la razón observada `out / inyectada = 124 / 480 = 31 / 120 ≈ 0.2583` **no es una constante universal del autómata**: depende de la pauta de inyección (`12 × 40` unidades en `t = 1..40`) y de los umbrales por defecto en `luct_automata.h` (`techo_f6 = 54`, `nucleo_f6 = 27`, `umbral_polo = 36`, `umbral_reposo = 60`, `LUCT_PASO_RETORNO = 6`). Bajo otras pautas y umbrales la fracción emitida varía entre `0` y `> 0.60`.

En base hexadecimal, en `LUCT_F7_GUARDA_00`, la fila `F7` permanece fijada en `0x00` y los `6` bits válidos de célula se enmascaran con `0x3F`.

En base binaria, en la prueba de crecimiento `N1 -> N2` bajo `LUCT_F7_GUARDA_00`, el bit `6` (`F7`) de `mascara_filas` permanece en `0` mientras el bit `7` (`F8`) pasa a `1`.

### 2.3 Verificación adversarial, fuzzing de `40,000` ticks y sanitizadores (`ASan + UBSan`)

En base decimal, `test_adversarial.c` y la compilación con sanitizadores verifican directamente:

- **Fuzzing determinista (`10,000` ticks `× 4` modos = `40,000` ticks totales):** conservación exacta `Δ = 0` con cargas pseudoaleatorias (`xorshift32`) y totales medidos de `317156`, `323546`, `328112` y `313120` unidades en los `4` pares `(start_mode, f7_mode)`.
- **Bordes hostiles:** con `nucleo_f6 = 50 > techo_f6 = 30` e inyección de `40` unidades, tras `1` tick resulta `F6 = 24` y `out = 10` (sin underflow); en redes, `LUCT_PUERTO_C5_IN` como origen, auto-bucles y enlaces duplicados devuelven `false`.
- **Benchmark CPU (`7 × 20,000,000` iteraciones en `-O3`, cifra dependiente de máquina):** medido con `gcc 12.2.0` en entorno x86_64 de `2` vCPU: mediana *branchless* `3.75 ns/tick` (rango `3.72 - 4.53`) frente a mediana con ramas `if/else` `4.36 ns/tick` (rango `4.19 - 4.80`), aceleración mediana `1.15x` con paridad exacta de estado. (En hardware dedicado distinto la cifra varía según microarquitectura).
- **Sanitizadores (`gcc -std=c99 -O1 -g -fsanitize=address,undefined -Wall -Wextra -Werror`):** `luct_audit` finaliza con `5/5 PASS` y `0` errores de memoria o comportamiento indefinido (`EXIT 0`).

---

## 3. Resolución de Hallazgos de Auditoría Externa (`v1.0.0` → versión actual)

| Hallazgo | Qué detectó la auditoría externa | Estado actual y verificación en `luct-c99` |
| :--- | :--- | :--- |
| **`H1`** | `\b` en `mawk` hacía que el detector de saltos devolviera `0` incluso ante un `jne` real, y solo revisaba `-O3`. | **Corregido:** `reproducir.sh` usa `[[:space:]]`, exige presencia del símbolo (`found`), mide `-O3` (`0`) y `-O0` (`0`), y corre una autoprueba sintética con `jne` (`AUTOTEST_CNT == 1`). |
| **`H2`** | `luct_red_inyectar` incrementaba `masa_total_inyectada` aun cuando `fila >= 12` era descartada. | **Corregido:** `luct_red_inyectar` valida `fila < LUCT_FILAS` antes de sumar masa; validado en `[5] CN1`. |
| **`H3` / `H4`** | Bloque `[4]` medía `t % 20` y `t % 21` sobre el índice del bucle durante `4200` pasos después del transitorio. | **Corregido:** `[3]` corre `120` ticks efectivos y `[4]` mide por `memcmp` el período real del ciclo límite post-transitorio (`periodo = 2` ticks). |
| **`H5`** | Controles negativos `CN1`, `CN3` y `CN4` operaban sobre enteros sueltos o escrituras manuales sin pasar por la API. | **Corregido:** `[5]` ejecuta `CN1..CN4` directamente sobre `luct_red_inyectar`, `luct_red_conectar`, `luct_verificar_zero_carry`, `luct_contenedor_step` y `LuctConfig` hostil. |
| **`H6`** | Ambigüedad entre `108 B`, `992 B` y semántica parcial de `pack_108b`/`unpack_108b`. | **Corregido:** documentado que `Contenedor108B` (`108` B) es una instantánea de la matriz `12 × 9` (no checkpoint de `nivel`/`mascara`/`c9`/`out`), frente a `992` B (`LuctContenedor`) y `2080` B (`LuctRed`). |
| **`H7`** | Presentar `31 / 120` sin aclarar dependencia de configuración. | **Corregido:** declarado explícitamente como resultado de la configuración por defecto (`12 × 40`, `techo_f6 = 54`), no como constante universal. |
| **`H8`** | Mutantes supervivientes (umbral, momento FHP, alas `F6`, `pack_108b` `M13..M15`, válvula `M10`, drenaje `M11`). | **Corregido en `luct_audit.c`:** `[2]` verifica masa + momento + biyección `64/64`; `[3]` añade frontera `53/54` con alas, prueba `E6` completa (`memcmp`, rechazo `256`, `masa_inyectada`) y contratos exactos `M10` y `M11`. |
| **`H9`** | Cambio de licencia frente al repositorio previo `MIT` a `Apache-2.0`. | **Confirmado intencional por el autor:** licencia unificada a `Apache-2.0` en `LICENSE`, cabeceras y `.zenodo.json`. |

---

## 4. Comprobación en un Comando

```bash
cd luct-c99
chmod +x reproducir.sh
./reproducir.sh
```

Si `gcc`, `make`, `objdump` y `sha256sum` terminan con código `0`, la compilación estricta, el conteo de `0` saltos (`-O3` y `-O0`) con autoprueba, la paridad bit a bit, los `5/5` bloques de `luct_audit`, los `40,000` ticks de `test_adversarial` y las firmas `SHA256SUMS.txt` quedan verificados localmente.
