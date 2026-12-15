# Especificación Congelada del Núcleo Posicional LUCT 108B (`luct-core-c99`)

Documento de referencia técnica para compilación, auditoría externa y acoplamiento de programas consumidores sobre la grilla C99 del Motor Posicional LUCT.

---

## 1. Mapa exacto de memoria (en base decimal y base hexadecimal)

Toda afirmación numérica de estructura se expresa en bytes exactos con `#pragma pack(push, 1)` y aserciones de compilación estática (`sizeof(...)`).

### 1.1 `Celula9B` (`9` bytes)

| Offset (decimal) | Campo | Tipo C99 | Bytes | Función posicional |
| --- | --- | --- | --- | --- |
| `0..1` | `x` | `int16_t` | `2` | Coordenada X / contador de despliegue de sombra en `F6` |
| `2..3` | `y` | `int16_t` | `2` | Índice de fila posicional (`0..11`) |
| `4..5` | `z` | `int16_t` | `2` | Carga entera conservada (invariante `T0`, `Delta == 0`) |
| `6` | `material` | `uint8_t` | `1` | Firma de clase / máscara de dominio |
| `7` | `densidad` | `uint8_t` | `1` | Proyección saturada de carga `0..255` |
| `8` | `fase` | `uint8_t` | `1` | Reloj local en aritmética modular `mod 7` (`0..6`) |

### 1.2 `BloqueL1_64B` (`64` bytes)

| Offset (decimal) | Campo | Tipo C99 | Bytes |
| --- | --- | --- | --- |
| `0..62` | `celdas[7]` | `Celula9B[7]` | `63` |
| `63` | `guarda` | `uint8_t` | `1` |

### 1.3 `Contenedor108B` (`108` bytes = `12` filas × `9` bytes)

Partición interna fija `90 + 18` con aislamiento `9 + 9` en Celda 0:

| Filas | Índice en struct | Offset bytes (decimal) | Bytes | Rol invariante |
| --- | --- | --- | --- | --- |
| `F1..F5` | `hemisferio_sup[0..4]` | `0..44` | `45` | Hemisferio superior activo (`5` filas × `9` bytes) |
| `F6` | `hemisferio_sup[5]` | `45..53` | `9` | **Celda 0 — Soporte Base / Búfer de Tránsito** |
| `F7` | `hemisferio_inf[0]` | `54..62` | `9` | **Celda 0 — Canal de Guarda Libre (`0x00` hexadecimal obligatorio)** |
| `F8..F12` | `hemisferio_inf[1..5]` | `63..107` | `45` | Hemisferio inferior activo (`5` filas × `9` bytes) |

### 1.4 Escalas agregadas del sistema

- **Escala `1A` (1 anillo de 4 cuadrantes):**
  - `4` contenedores × `108` bytes = `432` bytes totales.
  - Desglose: `360` bytes activos (`4 × 90`) + `72` bytes de Celda 0 (`4 × 18`, divididos en `36` bytes de tránsito `F6` y `36` bytes de guarda `F7 = 0x00`).
- **Escala `1B` (9 ciclos apilados × 4 cuadrantes = 36 contenedores):**
  - `36` contenedores × `108` bytes = `3888` bytes totales (`432 × 9 = 3888`).
  - Desglose en bytes: `3240` bytes activos (`36 × 90`) + `648` bytes de Celda 0 (`36 × 18`, divididos en `324` bytes de tránsito `F6` y `324` bytes de guarda `F7 = 0x00`).
  - Desglose en células de 9 bytes: `360` células activas + `72` células de soporte (`432` células totales en `1B`).

---

## 2. Reglas congeladas de transición

1. **Aislamiento absoluto de `F7` (`0x00` hexadecimal):**
   Los `9` bytes físicos de `hemisferio_inf[0]` (`offsets 54..62`) deben sumar `0` byte a byte en todo tick de operación nominal (`CRUCE_RESPIRO_55`). Ninguna transferencia puede escribir carga ni metadatos en `F7`.
2. **Prohibición de cruce hemisférico directo:**
   En modo `CRUCE_RESPIRO_55`, toda transferencia entre `F5` (hemisferio superior) y `F8` (hemisferio inferior) se dobla obligatoriamente a través de `F6`.
3. **Respiro temporal `54 -> 55 -> 56` (exactamente `1` tick):**
   - Techo activo de emisión en frontera: `54` (`LUCT_HEMISPHERE_CEILING`).
   - En el tick `t`, el paquete entero `delta_swap` sale de la fila emisora (`F5` o `F8`) hacia `F6` (`transit_state = 55`), incrementando el contador de despliegue axial `f6->x` sin alterar la suma total de carga `z`.
   - En el tick `t + 1` (demora exacta `1` tick verificada por `exact_1tick_delay_ok`), el mismo paquete abandona `F6` hacia la fila receptora destino (`F8` o `F5`).
   - Piso de recepción: `56` (`7 × 8`, `LUCT_MOTHER_FLOOR`). Todo excedente por encima de `56` se rebalsa hacia la fila adyacente interna (`F9` o `F4`, regla `56 + 1`), manteniendo `Delta == 0`.
4. **Ruta caliente branchless (`luct_step_branchless`):**
   - Selecciona flujo `3/2` en pivote o `LUT_FACTOR_10_7` fuera de pivote mediante máscaras binarias sin saltos condicionales ni coma flotante.
   - Pivote `2A` (por defecto): `(s0 & 0x3F) == 40` en máscara binaria (`s0 mod 64 == 40` en aritmética modular).
   - Pivote `2B`: `((s0 >> 3) & 0x07) == 5`.
5. **Espejo posicional del 9 (`AB <-> BA`, `k = 1..10`):**
   Tabla fija sin multiplicación en tiempo de ejecución:
   - Hemisferio superior a inferior (`k = 1..5`): `(09,90) diff=+81`, `(18,81) diff=+63`, `(27,72) diff=+45`, `(36,63) diff=+27`, `(45,54) diff=+9`.
   - Conmutación en pivote (`k = 6..10`): `(54,45) diff=-9`, `(63,36) diff=-27`, `(72,27) diff=-45`, `(81,18) diff=-63`, `(90,09) diff=-81`.
6. **Sincronía dual `20 / 21` y ventana `420`:**
   - Reloj de pantalla en aritmética modular `mod 20` y reloj toroidal `mod 21`.
   - Cierre simultáneo `(clock20 == 0 && clock21 == 0)` exactamente en cada múltiplo de `420` ticks (`420, 840, ..., 4200`).
7. **Criba `6k ± 1` con quiebre en `25 = 5 × 5`:**
   Para `k = 1..3`, ambos candidatos `(6k - 1, 6k + 1)` son primos (`5,7; 11,13; 17,19`). En `k = 4`, `6k - 1 = 23` es primo y `6k + 1 = 25 = 5 × 5` es el primer compuesto, quebrando la diagonal lineal `(3,3) -> (4,3)`.
8. **Controles negativos obligatorios (`CN1–CN5`):**
   - `CN1`: ruptura de transferencia SWAP (máscara `0x0000`) -> `Delta != 0` detectado.
   - `CN2`: detección de acarreo binario en convolución (`8 × 9` máx. col = `1` sin acarreo; `3 × 3` máx. col = `2 > 1` con acarreo).
   - `CN3`: verificación de desfase en `t = 419` vs cierre en `t = 420`.
   - `CN4`: inyección forzada en guarda `F7` -> suma de bytes de `F7 != 0` detectada.
   - `CN5`: inyección de `+1` unidad extra en estado `55` -> rechazo inmediato por `Delta != 0`.

---

## 3. Contrato de entrada/salida para programas externos

Un programa externo puede consumir el núcleo de dos maneras:

### 3.1 Acoplamiento binario / C99 directo

- Incluir la definición empaquetada `Celula9B` (`9` bytes) y `Contenedor108B` (`108` bytes) manteniendo alineación de `64` bytes en el arreglo de contenedores (`posix_memalign(&ptr, 64, n * 108)`).
- Leer los offsets `45..53` (`F6`) para inspeccionar paquetes en tránsito durante el tick `55`, y verificar la invariante de guarda comprobando que los `9` bytes de `offsets 54..62` (`F7`) son `0x00`.
- Para el módulo hidrodinámico desacoplado (`src/fhp_poiseuille.c`), la grilla externa se representa como un arreglo plano `uint8_t[NX * NY]` de `6` bits activos por celda reticular hexagonal (máscara `0x3F` en base hexadecimal) y paredes sólidas en `y = 0` e `y = NY - 1`.

### 3.2 Esquemas CSV deterministas exportados

#### A) `motor_posicional_estados.csv` (generado por `build/motor_posicional_108b`)

Contiene cuatro bloques tabulares separados por línea en blanco:

1. **Traza de estados por tick (`1A`, modo directo):**
   `tick,escala,pivote_modo,modo_cruce,cuadrante,s0,vd_div8,r_mod8,pivote_activo,fase_mod7,reloj_20,reloj_21,ventana_420,carga_activos_90B,f6_transito_9B,f7_guarda_9B,carga_total_108B,delta_t0,espejo_k,espejo_izq,espejo_der,espejo_diff`
2. **Resumen de validación `RESPIRO_55` (`1A` y `1B` a `420` y `4200` ticks):**
   `respiro_escala,ticks,max_delta,f7_zero_all,max_f7_bytes,delay1tick,c20,c21,cruces_54_55_56,z_shadow,p5_56_1`
3. **Resultados de controles negativos `CN1–CN5`:**
   `control_negativo,estado,detalle`
4. **Trayectoria `6k ± 1` (`k = 1..6`):**
   `k,cand_menos,cand_mas,criba_x,criba_y`

#### B) `perfil_poiseuille_medido.csv` (generado por `build/fhp_poiseuille`)

- Columnas: `y,u_medido` (`y = 0..63` en decimal, velocidad longitudinal media en ventana estacionaria `N_AVG = 8000` tras `N_STEPS = 20000` sobre malla `320 × 64` con forzado laminar `15/10000 = 0.15%`).

#### C) `perfil_rotor_chaveta.csv` (generado por `build/fhp_rotor_chaveta`)

- Columnas: `modo,y,u_medido` (`modo` en `{bipolar_S, rotor_libre, chaveta_suelta, chaveta_anclada}`, `y = 0..63` en decimal, velocidad longitudinal media en ventana estacionaria `N_AVG = 8000` con máscara local `O(1)` de forzado por nodo).

#### D) Salidas excluidas de `SHA256SUMS.txt`

`motor_posicional_tiempos.csv` y `benchmark_almacenamiento.csv` registran latencias de reloj monotonic (`ns`) dependientes del hardware donde se ejecuten y no forman parte de la firma determinista.

---

## 4. Ejecución y verificación reproducible

Desde la raíz de `luct-core-c99/`:

```bash
chmod +x reproducir.sh
./reproducir.sh
```

Para compilar manualmente sin ejecutar el conjunto completo:

```bash
make clean && make all
```

Criterio de aceptación:
- Compilación limpia sin advertencias (`-Werror`).
- `0` saltos condicionales en `<luct_step_branchless>` y `<luct_step>` vía `objdump -d`.
- Código de salida `0` en todos los binarios.
- Validación positiva de `sha256sum -c SHA256SUMS.txt`.
