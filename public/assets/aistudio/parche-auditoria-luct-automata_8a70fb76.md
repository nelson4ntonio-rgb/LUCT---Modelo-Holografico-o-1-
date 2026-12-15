# Parche y Auditoría Profunda: `luct_automata.h` y `luct_automata.c`

## 1. Resumen de hallazgos en la re-revisión línea por línea

Al auditar completos `luct_automata.h` y `luct_automata.c`, además de los `2` bugs iniciales en `luct_red_step`, aparecieron **4 fallos adicionales** (incluyendo una posible ruptura de conservación `Δ = 0` en el disparo de `F6` y puertos `C3/C6` inoperantes en red).

| # | Severidad | Ubicación | Qué falla exactamente | Impacto |
| :-: | :--- | :--- | :--- | :--- |
| **1** | **Crítico** | `luct_red_step` (`dest_row`) | `LUCT_PUERTO_C5_IN` escribe en `dest_row = 0` (`F1`). En nodos que arrancan en `N1` (`18 B`: solo `F6, F11` activas) o `N2` (`36 B`), `F1` está apagada y no despierta el nodo. | Toda carga enviada por red a `C5_IN` de un nodo `N1/N2` queda congelada en `F1`. |
| **2** | **Crítico** | `luct_red_step` (`F6_C5_OUT`) | Si un nodo tiene `k > 1` enlaces salientes desde `LUCT_PUERTO_F6_C5_OUT`, el primer enlace consume el `100 %` de `src->out_f6_c5`. | Los enlaces `2..k` (por ej. `cerebro -> múltiples salidas`) reciben `0`. |
| **3** | **Crítico** | `luct_red_step` (`C3 / C6`) | `luct_contenedor_step` vacía `C3` y `C6` en el Paso 4 antes de correr la red, y `luct_red_step` lee `m[5][1]` (`C2` de `F6`) y `m[5][7]` (`C8` de `F6`), que en `N1` siempre valen `0` porque `F6` no está en `act_list`. | Los puertos `LUCT_PUERTO_C3` y `LUCT_PUERTO_C6` no transmiten en `N1` y leen columnas equivocadas. |
| **4** | **Alto** | `luct_contenedor_step` (Paso 6) | `a->out_f6_c5 += disparo;` suma `disparo` completo aunque `rem > 0` si hubiera carga en columnas fuera de `{4,3,6,1,7}` (ej. `C1, C3, C6, C9`). | Si entra carga por `C3/C6` en `F6`, puede **crear masa (`Δ != 0`)**. Debe sumar `(disparo - rem)`. |
| **5** | **Medio** | `luct_contenedor_step` (Paso 1) | Si `F11` dispara el crecimiento (`s_f11 >= 54`) mientras `m[5][4] <= 27`, `exc = 0` y el nivel sube sin transferir carga al nuevo par de filas. | Despertar de filas «en seco» cuando la presión viene de `F11`. |
| **6** | **Medio** | `luct_automata.h` (`BloqueL1_64B`) y `luct_step_branchless` | `BloqueL1_64B` no tiene `__attribute__((aligned(64)))`; `luct_step_branchless` enmascara `s[0]` con `0x7F` (`0..127`) aunque la especificación de `Celula9B` fija `0..63` (`0x3F`). | Desalineación L1 en pila/estáticos y desborde de rango `6` bits en `s[0]`. |

*(Detalle adicional menor: en `luct_aduana_evaluar`, como `n > 63` se rechaza al inicio, `tk.mod504 = u % 504u` siempre devuelve `u` sin ejercitar realmente el módulo `504`.)*

---

## 2. Parche exacto para `luct_automata.h`

Agregar la alineación física L1 a `BloqueL1_64B` (manteniendo `#pragma pack(push, 1)` para `Celula9B` y `Contenedor108B`):

```c
#pragma pack(push, 1)
typedef struct {
    uint8_t s[6];   /* 6 sectores hexagonales en Z7* (bits 0..5 carga 0..63) */
    uint8_t v_c3;   /* Ducto izquierdo (C3) */
    uint8_t v_c6;   /* Ducto derecho (C6) */
    uint8_t c9_clk; /* Reloj mod 7 (0..2), paridad (3), mod 9 (4..7) */
} Celula9B;

typedef struct {
    uint8_t hemisferio_sup[6][LUCT_COLS]; /* F1..F6 (offsets 000..053) */
    uint8_t hemisferio_inf[6][LUCT_COLS]; /* F7..F12 (offsets 054..107) */
} Contenedor108B;
#pragma pack(pop)

typedef struct {
    Celula9B celulas[7];
    uint8_t  peaje_c0;
#if defined(__GNUC__) || defined(__clang__)
} __attribute__((aligned(64))) BloqueL1_64B;
#else
} BloqueL1_64B;
#endif
```

---

## 3. Parche exacto para `luct_automata.c`

### 3.1 Conservación estricta `Δ = 0` en Paso 6 (`luct_contenedor_step`)
Reemplazar la línea del acumulador de disparo en el Paso 6:

```c
    uint32_t emitido = disparo - rem;
    a->out_f6_c5 += emitido;
    if (emitido > 0u) a->total_disparos_f6++;
```

### 3.2 Máscara de 6 bits (`0x3F`) en `luct_step_branchless`
Ajustar el filtro de `s[0]` al rango declarado (`0..63`) sin introducir ramas:

```c
    uint8_t nuevo_s0 = (uint8_t)((c->s[0] ^ mascara_fase) & 0x3Fu);
```

### 3.3 Corrección completa de `luct_red_step` (`C5_IN` en `F6`, reparto `1 → k` y lectura real de ductos)

```c
void luct_red_step(LuctRed *red) {
    if (!red) return;

    for (uint16_t i = 0u; i < red->num_nodos; i++) {
        luct_contenedor_step(&red->nodos[i]);
    }

    /* 1. Precalcular fanout de F6_C5_OUT por nodo y snapshot de salida */
    uint16_t fanout_f6[LUCT_MAX_NODOS] = { 0 };
    uint64_t pool_f6[LUCT_MAX_NODOS]   = { 0 };
    uint16_t usados_f6[LUCT_MAX_NODOS] = { 0 };

    for (uint16_t k = 0u; k < red->num_enlaces; k++) {
        LuctEnlace e = red->enlaces[k];
        if (e.p_origen == LUCT_PUERTO_F6_C5_OUT && e.origen < red->num_nodos) {
            fanout_f6[e.origen]++;
        }
    }
    for (uint16_t i = 0u; i < red->num_nodos; i++) {
        pool_f6[i] = red->nodos[i].out_f6_c5;
    }

    /* 2. Transporte conservativo por compuertas entre nodos conectados (Δ = 0) */
    for (uint16_t k = 0u; k < red->num_enlaces; k++) {
        LuctEnlace e = red->enlaces[k];
        LuctContenedor *src = &red->nodos[e.origen];
        LuctContenedor *dst = &red->nodos[e.destino];

        uint32_t dest_col = (e.p_destino == LUCT_PUERTO_C3) ? 2u :
                            (e.p_destino == LUCT_PUERTO_C6) ? 5u : 4u;

        /* En N1..N2, F1 está apagada: C5_IN/F6_C5_OUT entran por F6 (row 5) */
        uint32_t dest_row = (e.p_destino == LUCT_PUERTO_C5_IN ||
                             e.p_destino == LUCT_PUERTO_F6_C5_OUT ||
                             dst->nivel < 3u) ? 5u : 0u;

        if (e.p_origen == LUCT_PUERTO_F6_C5_OUT && pool_f6[e.origen] > 0u) {
            uint16_t f_cnt = fanout_f6[e.origen];
            uint16_t idx = ++usados_f6[e.origen];
            uint64_t q = pool_f6[e.origen] / f_cnt;
            if (idx == f_cnt) {
                /* El último enlace absorbe el resto entero para conservar Δ = 0 */
                q += pool_f6[e.origen] % f_cnt;
            }
            if (q > 0u && src->out_f6_c5 >= q) {
                src->out_f6_c5 -= q;
                dst->m[dest_row][dest_col] += (uint32_t)q;
            }
        } else if (e.p_origen == LUCT_PUERTO_C3) {
            /* Toma de la fila activa inferior (F11 en N1, o F6 si tiene ala C2) */
            uint32_t src_row = (src->m[5][1] > 1u) ? 5u : 10u;
            if (src->m[src_row][1] > 1u) {
                uint32_t q = src->m[src_row][1] >> 1;
                swap_carga(&src->m[src_row][1], &dst->m[dest_row][dest_col], q);
            }
        } else if (e.p_origen == LUCT_PUERTO_C6) {
            uint32_t src_row = (src->m[5][7] > 1u) ? 5u : 10u;
            if (src->m[src_row][7] > 1u) {
                uint32_t q = src->m[src_row][7] >> 1;
                swap_carga(&src->m[src_row][7], &dst->m[dest_row][dest_col], q);
            }
        }
    }
    red->tick++;
}
```

> **Nota sobre `dst->masa_inyectada` en red:** Al transferir entre nodos dentro de `luct_red_step`, no se debe incrementar `dst->masa_inyectada`, porque la masa total de la red (`red->masa_total_inyectada`) solo cambia cuando entra carga externa vía `luct_red_inyectar`.

---

## 4. Prueba nueva para `luct_audit.c` (Red `N1` con `1 → 2` salidas)

Agregar al Bloque `[3]` de `luct_audit.c` para validar en compilación y ejecución los Bugs `1`, `2` y `4` juntos:

```c
/* Prueba de red N1 elástica con bifurcación 1 -> 2 por C5_IN (Δ = 0) */
LuctRed red3;
LuctConfig cfg_n1 = luct_config_default(LUCT_START_ELASTICO_N1, LUCT_F7_PEDAL_ACTIVO);
if (!luct_red_init(&red3, 3u, cfg_n1)) return 1;

luct_red_conectar(&red3, 0u, LUCT_PUERTO_F6_C5_OUT, 1u, LUCT_PUERTO_C5_IN);
luct_red_conectar(&red3, 0u, LUCT_PUERTO_F6_C5_OUT, 2u, LUCT_PUERTO_C5_IN);

for (uint32_t t = 0u; t < 120u; t++) {
    if (t < 40u) luct_red_inyectar(&red3, 0u, 5u, 12u);
    luct_red_step(&red3);
    if (luct_red_masa_total(&red3) != red3.masa_total_inyectada) {
        fprintf(stderr, "FALLO: ruptura de conservación en red N1 (tick %u)\n", t);
        luct_red_free(&red3);
        return 1;
    }
}

uint64_t m1 = luct_contenedor_masa_total(&red3.nodos[1]);
uint64_t m2 = luct_contenedor_masa_total(&red3.nodos[2]);
if (m1 == 0u || m2 == 0u || red3.nodos[1].nivel < 2u || red3.nodos[2].nivel < 2u) {
    fprintf(stderr, "FALLO: nodos destino N1 no recibieron o no despertaron (m1=%llu, m2=%llu)\n",
            (unsigned long long)m1, (unsigned long long)m2);
    luct_red_free(&red3);
    return 1;
}
luct_red_free(&red3);
```
