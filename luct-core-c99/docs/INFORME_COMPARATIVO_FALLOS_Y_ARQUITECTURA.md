# Informe Comparativo Técnico y Auditoría de Fallos Lógicos (`luct-core-c99`)

**Objeto de auditoría:** Comparación empírica entre la guía recibida (`luct_automata_master.c` en borrador), los motores C99 compilados en `luct-core-c99/src/` y los motores TypeScript de la aplicación web en `src/kernel/`.  
**Principio de verdad aplicado:** `Verdad = (valor, contexto, peso)`. Ninguna cifra ni afirmación se presenta sin operación recomputable o salida verificada en compilador (`gcc -std=c99 -O3 -Wall -Wextra -Werror`) y desensamblado (`objdump -d`).

---

## 1. Verificación Empírica Directa del Código Maestro Recibido

### 1.1 Qué ocurrió al compilar el borrador original de `luct_automata_master.c`

En base decimal, al extraer textualmente las `411` líneas de código C99 del documento guía recibido y compilarlas con `gcc -std=c99 -O3 -Wall -Wextra -Werror`, la compilación finalizó con `0` advertencias y `objdump -d` confirmó `0` saltos condicionales dentro de `<luct_step_branchless>`.

Al ejecutar el binario compilado, los cinco bloques de prueba entregaron estos resultados medidos en base decimal y base hexadecimal:

- Prueba `[1]` (alineación `64` bytes y ruta branchless): `PASS` (`valor = 1`, `contexto = B0`, `peso = 1`).
- Prueba `[2]` (aduana de entrada por divisores `7`, `8` y `9`): `PASS` (`valor = 4` vectores evaluados, `contexto = admisión inicial`, `peso = 1`).
- Prueba `[3]` (crecimiento `N1..N6`, ductos `C3/C6`, salida única y conservación): `FAIL` (`nivel = 6`, `out = 0`, `cruz = 0x6A030` en base hexadecimal).
- Prueba `[4]` (sincronía `60/63` en `t = 420` y `t = 4200` en base decimal): `PASS`.
- Prueba `[5]` (controles negativos `CN1..CN3`): `PASS`.
- Veredicto del borrador sin corregir: `FAIL` (código de salida `1` en base decimal).

### 1.2 Descomposición aritmética de por qué dio `out = 0`

En base decimal, el bucle de prueba inyecta `12` unidades durante `40` ticks en `(F6, C5)`, sumando una masa inyectada de `12 × 40 = 480` unidades. Tres errores lógicos combinados dentro de `automata_step` impidieron que esa masa produjera un solo disparo (`out_f6_c5 = 0`):

1. **Autodrenaje de la fila ecuatorial `F6` (`indice = 5`):**
   El paso `2` del borrador iteraba `f = 0..11` sin excluir `f = 5` (`F6`). En cada tick ejecutaba `q = a->m[5][4] >> 1` (división entera entre `2`) y enviaba esa mitad de `(F6, C5)` hacia los ductos `F6[C3]` y `F6[C6]`, los cuales en el paso `3` vaciaban inmediatamente esa carga hacia las alas laterales `F6[C2]`, `F6[C4]`, `F6[C7]` y `F6[C8]`.
   En consecuencia, la celda `(F6, C5)` perdía el `50 %` de su carga en cada tick antes de poder alcanzar el techo `TECHO_F6 = 54`.

2. **Ausencia de transporte vertical toroidal en `F1..F5` y `F7..F12`:**
   El paso `5` del borrador solo movía carga de `F12` hacia `F1` (`m[11][c] -> m[0][c]`). No existía avance `F1 -> F2 -> F3 -> F4 -> F5` ni `F7 -> F8 -> F9 -> F10 -> F11 -> F12`.
   Durante el crecimiento `N1 -> N6`, la operación `exc = a->m[5][4] - 27` trasladó carga a `C5` de las filas `(F5, F7)`, `(F1, F12)`, `(F2, F10)`, `(F3, F9)` y `(F4, F8)`. En el tick siguiente, el paso `2` repartió la mitad de esa carga hacia `C3` y `C6`, y el paso `3` la depositó en `{C2, C4, C7, C8}` de filas donde jamás volvía a circular hacia `F5`, `F7` o `F6`.

3. **Lectura incompleta de disparo y absorción parcial en `F5`/`F7`:**
   El borrador solo comprobaba `if (a->m[5][4] >= 54)` en lugar de medir `suma_fila(a, 5) >= 54`. Adicionalmente, el paso `6` solo drenaba `F5[C4]`, `F5[C2]` y `F7[C7]`, dejando sin drenar `F5[C5]`, `F5[C7]`, `F5[C8]` y `F7[C2, C4, C5, C8]`.

En base binaria, el valor observado `0x6A030` (`0110 1010 0000 0011 0000`) de la máscara de `20` bits confirma exactamente ese estancamiento: solo quedaban encendidos los bits correspondientes a `F5[C5]`, `F6[C5]` y las alas laterales de `F6` (`C2`, `C4`, `C7`, `C8`), mientras la salida `(F6, C5)` permanecía en `0`.

### 1.3 Resultado tras aplicar la corrección en `src/luct_automata_master.c`

Al corregir esos tres puntos en `/luct-core-c99/src/luct_automata_master.c`:
- Excluir `F6` del reparto `C5 -> C3/C6` (reservado a filas activas de tránsito).
- Activar el transporte vertical toroidal completo `F1..F5 -> F7..F12 -> F1` sobre todas las filas despiertas por `mascara_filas`.
- Drenar sobrepresión de `F5` y `F7` (`> 36`) hacia `F6` conservando columna (para sostener `0` retorno directo desde `{C2, C4, C7, C8}` hacia `C5`) y disparar cuando `suma_fila(F6) >= 54`.
- Agregar verificación explícita de reposo (`F6 == 0` con polos `<= 36`) y conservación en `4` cuadrantes (`432` bytes).

En base decimal, la ejecución auditada reporta:
`[3] Crecimiento N1->N6 + Ductos + F6 + Δ=0 : PASS (nivel=6, out=150, disp=5, A=4151, B=45)`.
En base hexadecimal, la máscara final reportada es `cruz=0x00B8C` y la paridad `-O3 === -O0` es exacta bit a bit (`cmp -s` salida `0`).

---

## 2. Por qué la Lógica Falla de Forma Recurrente al Aplicar Cambios en el Sistema

Más allá del error puntual de `automata_step`, el análisis cruzado de los `10` módulos C99 en `luct-core-c99/src/` y los `20` módulos TypeScript en `src/kernel/` revela **cuatro causas estructurales repetidas** que rompen la lógica cada vez que se introduce una nueva especificación o pestaña:

### Causa 1: Coexistencia de definiciones incompatibles para `N1..N6` y para la fila `F7`

El repositorio mezcla tres contratos distintos bajo los mismos nombres simbólicos:

| Concepto | Contrato A (`motor_posicional_108b.c` / `motor_hexagonal_108b.c`) | Contrato B (`telar_toroidal_108b.c` / `luct_telar_toroidal_108b_engine.ts`) | Contrato C (`luct_escarabajo_anatomia.ts` y borrador `master.c`) | Conflicto real |
| :--- | :--- | :--- | :--- | :--- |
| **Arranque `N1`** | `108` bytes fijos (`90 + 18`), sin escalado dinámico | `20` bytes (`Cruz ADN = C5 ∪ F6`: `12 + 9 - 1 = 20`) | `18` bytes (`F6 + F11`: `2 × 9 = 18`) | Un test que espera `20` bytes falla contra un motor que arranca en `18` bytes (`20 != 18`). |
| **Progresión `N1..N6`** | Fijo en `108` bytes (`12 × 9`) | `20 -> 36 -> 52 -> 68 -> 84 -> 108` (`+16` en `N2..N5`, `+24` en `N6`) | `18 -> 36 -> 54 -> 72 -> 90 -> 108` (`+18` por nivel) | Cambia el conteo de filas activas y el umbral de saturación en cada salto de nivel. |
| **Rol de `F7`** | Guarda aislada (`0x00` hexadecimal obligatorio en `100 %` de ticks, `CN4`) | Pedal inferior activo (`F5 <-> F7`), recibe y cede carga `> 0` | Pedal inferior activo (`F5 <-> F7`), pero la documentación conserva notas de guarda | Si se aplica la prueba `CN4` (`F7 == 0x00`) sobre el motor `Telar`, `CN4` falla obligatoriamente. |

**Conclusión de mecanismo:** no se puede validar un código nuevo contra reglas de otro contrato sin declarar explícitamente qué contrato gobierna esa ejecución.

### Causa 2: Cuatro diseños de memoria distintos bajo el mismo nombre `Celula9B`

En base decimal, cuatro archivos C99 definen una estructura de `9` bytes con campos incompatibles entre sí:

1. `luct_automata_master.c`: `uint8_t s[6]; uint8_t v_c3; uint8_t v_c6; uint8_t c9_clk;` (`6 + 2 + 1 = 9` bytes).
2. `motor_hexagonal_108b.c`: `uint8_t c1, c2, c3, c4, c5, c6, c7, c8, c9;` (`9` bytes con `c3` en offset `2` y `c6` en offset `5`, donde `6` bits son payload y `2` bits son flags).
3. `motor_posicional_108b.c`: `int16_t x, y, z; uint8_t material, densidad, fase;` (`2 + 2 + 2 + 1 + 1 + 1 = 9` bytes).
4. `luct_kernel_v12.c` y `test_luct_storage.c`: `uint8_t pos_x, pos_y, pos_z, t_mod7, m_div8, s_root9, id_clase, densidad, enlace_c0;` (`9` bytes).

Además, en el propio `luct_automata_master.c`, las aserciones de compilación verifican `sizeof(Contenedor108B) == 108` en base decimal, pero la estructura ejecutable `Automata108` no usa `Contenedor108B`, sino `uint32_t m[12][9]` (`12 × 9 × 4 = 432` bytes) más `uint32_t c9_reloj[12]` (`48` bytes). Eso ocurre porque la inyección total de prueba (`480` unidades en base decimal) superaría la capacidad de `uint8_t` (`255` unidades) si se concentrara en una sola celda antes de repartirse.

### Causa 3: Desacople y duplicación en `src/kernel/` y diferencia `uint32` vs `number`

1. En `src/kernel/` conviven `20` archivos TypeScript acumulados por iteraciones sucesivas (`luct_engine.ts`, `luct_cell_engine.ts`, `luct_motor_v2.ts`, `luct_positional_108b_engine.ts`, `luct_hexagonal_9b_108b_engine.ts`, `luct_telar_toroidal_108b_engine.ts`, `luct_bipyramid_648b_engine.ts`, además de los módulos `luct_escarabajo_*`).
2. Cada vez que se ajustaba una regla en una pestaña (por ejemplo, pasar de rotación con `tick` crudo a `ronda = tick >> 2`, o cambiar al Telar `C3/C6`), los motores anteriores seguían existiendo con sus propias constantes o UI conectadas.
3. En aritmética binaria sin saltos, C99 opera con aritmética modular explícita de `uint32_t` (`((uint32_t)a - (uint32_t)b) >> 31`), mientras TypeScript opera sobre `number` (IEEE 754 `64` bits convertido a entero con signo `32` bits en `>>` o sin signo en `>>>`). Un desplazamiento `>> 31` en JS devuelve `-1` (`0xFFFFFFFF` en `32` bits) en lugar de `+1`, obligando a usar `>>> 31` en TS; omitir esa diferencia rompe silenciosamente las máscaras branchless al portar entre C99 y TypeScript.

### Causa 4: Documentación y borradores congelados antes de ejecutar `gcc`

- Antes de esta auditoría, `luct-core-c99/README.md` declaraba que existían `"seis archivos fuente"` cuando `luct-core-c99/src/` ya contenía `9` archivos fuente compilados por `Makefile` (`10` con `luct_automata_master.c`).
- El borrador adjunto de `luct_automata_master.c` pasó la inspección visual y la compilación sin advertencias, pero **no había sido ejecutado en binario** tras escribir su `automata_step()`, ocultando el fallo `out = 0` en `[3]` hasta esta corrida empírica.

---

## 3. Inventario Empírico Completo de los `10` Módulos C99 Verificados (`luct-core-c99`)

Todos los módulos listados compilan bajo `gcc -std=c99 -O3 -Wall -Wextra -Werror -D_POSIX_C_SOURCE=200112L` y pasan `./reproducir.sh` con código de salida `0`.

| Archivo C99 (`src/`) | Función en ruta caliente | Saltos condicionales (`objdump -d`) | Modelo que implementa | Paridad TypeScript en `src/kernel/` |
| :--- | :--- | :---: | :--- | :--- |
| `luct_automata_master.c` | `<luct_step_branchless>` | `0` | Núcleo Maestro (`9B/64B/108B/432B`, `N1..N6`, ductos `C3/C6`, `F6`, `CN1..CN3`) | Puente conceptual unificado |
| `telar_toroidal_108b.c` | `<telar_step_branchless>` | `0` | Telar v3 (`Cruz ADN 20 B -> 108 B`, `C3/C6`, `F5<->F7`, `F6` Modo A/B) | `luct_telar_toroidal_108b_engine.ts` |
| `motor_hexagonal_108b.c` | `<hex_step_branchless>` | `0` | Hexagonal `6+2+1` (`432 B`, Aduana `504`, `F7=0x00`, Respiro `54->55->56`, `CN1..CN5`) | `luct_hexagonal_9b_108b_engine.ts` |
| `motor_posicional_108b.c` | `<luct_step_branchless>` | `0` | Posicional `108 B` (`90+18`), Escalas `1A/1B`, Espejo del `9`, `6k±1`, `420` ticks | `luct_positional_108b_engine.ts` |
| `motor_bipiramidal_648b.c` | `<step_bipyramid_648_branchless>` | `0` | Bipirámide `648 B` (`6 × 108 B`), Masked vs Branchless bit-exacto | `luct_bipyramid_648b_engine.ts` |
| `luct_kernel_v12.c` | `<luct_step>` | `0` | Célula plana autoportante `9 B` independiente + autotest | `luct_cell9b_flat_engine.ts` |
| `test_luct_storage.c` | N/A (benchmark E/S plana) | N/A | Comparativa `1,000,000` células (`9 B` vs `64 B`) | `luct_cell9b_flat_engine.ts` |
| `fhp_poiseuille.c` | N/A (reticular `320×64`) | N/A | Gas reticular FHP-I `6` bits en `Z7*`, perfil parabólico Poiseuille | `luct_fhp_fluid_engine.ts` |
| `fhp_rotor_chaveta.c` | N/A (reticular `O(1)`) | N/A | Modos Bipolar en S, Rotor Libre y Acople Chaveta | `luct_fhp_fluid_engine.ts` |
| `test_canal_luct_variantes.c` | N/A (arnés `T0-T2`) | N/A | Colisiones intercambiables y canal convergente-divergente | `luct_fhp_fluid_engine.ts` |

---

## 4. Recomendaciones Concretas Antes de Congelar Nuevas Teorías

1. **Una sola fuente de verdad por contrato:** separar explícitamente en carpetas o etiquetas de versión el **Contrato Hexagonal `90+18` con `F7 = 0x00`** (`motor_hexagonal_108b.c`, `motor_posicional_108b.c`) del **Contrato Telar Dinámico con `F5 <-> F7` y `N1..N6`** (`telar_toroidal_108b.c`, `luct_automata_master.c`), sin mezclar sus pruebas en el mismo archivo.
2. **Validación en compilador antes de editar la UI:** todo cambio de algoritmo se escribe y corre primero en `luct-core-c99/` mediante `./reproducir.sh` (`-std=c99 -O3 -Werror`, `objdump -d`, `-O0 === -O3`, controles negativos) y solo después se refleja en `src/kernel/`.
3. **Empaquetado único para GitHub y Zenodo:** publicar únicamente el árbol `luct-core-c99/` (con `LICENSE`, `CITATION.cff`, `.zenodo.json`, `.github/workflows/c99-audit.yml`, `reproducir.sh` y `SHA256SUMS.txt`), donde cualquiera puede verificar cada afirmación en un solo comando sin depender de Node.js ni navegador.
