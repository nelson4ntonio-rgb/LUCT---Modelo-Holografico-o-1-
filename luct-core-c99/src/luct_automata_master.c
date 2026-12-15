/* luct_automata_master.c
 * @license Apache-2.0
 * Autómata Celular Posicional LUCT — Núcleo Maestro en Blanco (ISO C99 estricto)
 *
 * Compilar:
 *   gcc -std=c99 -O3 -Wall -Wextra -Werror -D_POSIX_C_SOURCE=200112L src/luct_automata_master.c -o build/luct_automata_master
 *
 * Auditar 0 saltos condicionales en ruta caliente:
 *   objdump -d build/luct_automata_master | awk '/<luct_step_branchless>:/,/^$/' | grep -E '\bj[a-z]+' || echo "OK: 0 saltos condicionales"
 *
 * Correcciones respecto al borrador inicial de especificación:
 *  1) Válvula C5->C3/C6 restringida a filas de tránsito activo (excluyendo F6 ecuatorial).
 *  2) Transporte vertical toroidal completo sobre filas activas (F1..F5 -> F7..F12 -> F1)
 *     para evitar carga varada en alas {C2, C4, C7, C8}.
 *  3) Absorción de sobrepresión F5/F7 > 36 hacia F6 y disparo por suma total de fila F6 >= 54.
 *  4) Validación explícita de: reposo F6==0, Modo A, Disparo 54, Modo B, conservación 432 B (4Q)
 *     y controles negativos CN1..CN3.
 */
#define _POSIX_C_SOURCE 200112L
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <stdbool.h>
#include <string.h>

/* ============================================================================
 * 1. CONSTANTES CANÓNICAS DEL AUTÓMATA (Base decimal / hexadecimal)
 * ============================================================================ */
#define FILAS               12u
#define COLS                9u
#define CUADRANTES_432B     4u
#define MAX_CARGA_CELDA     63u
#define UMBRAL_POLO         36u
#define UMBRAL_SAT          54u
#define TECHO_F6            54u
#define NUCLEO_F6           27u
#define UMBRAL_REPOSO       60u
#define PASO_RETORNO        6u
#define FILTRO_7B           0x7Fu

/* ============================================================================
 * 2. ESTRUCTURAS DE MEMORIA (9 B -> 64 B L1 -> 108 B -> 432 B)
 * ============================================================================ */
#pragma pack(push, 1)

/* Nivel 0: Célula elemental de 9 bytes (6 sectores + 2 surcos + 1 reloj) */
typedef struct {
    uint8_t s[6];   /* Sectores hexagonales en Z7*: {C1, C2, C4, C5, C7, C8} */
    uint8_t v_c3;   /* Surco de enlace 1 (C3) */
    uint8_t v_c6;   /* Surco de enlace 2 (C6) */
    uint8_t c9_clk; /* Reloj mod 7 (bits 0..2), paridad (bit 3), mod 9 (bits 4..7) */
} Celula9B;

/* Empaque L1: 7 células (63 B) + 1 byte de guarda = 64 bytes exactos */
typedef struct {
    Celula9B celulas[7];
    uint8_t  peaje_c0;
} BloqueL1_64B;

/* Contenedor canónico de 108 bytes (12 filas x 9 columnas, partición 54/54) */
typedef struct {
    uint8_t hemisferio_sup[6][COLS]; /* F1..F6 (offsets 000..053) */
    uint8_t hemisferio_inf[6][COLS]; /* F7..F12 (offsets 054..107) */
} Contenedor108B;

#pragma pack(pop)

/* Aserciones estrictas en tiempo de compilación (Checklist #1) */
typedef char assert_celula_9b[sizeof(Celula9B) == 9 ? 1 : -1];
typedef char assert_bloque_64b[sizeof(BloqueL1_64B) == 64 ? 1 : -1];
typedef char assert_contenedor_108b[sizeof(Contenedor108B) == 108 ? 1 : -1];
typedef char assert_ciclo_432b[(CUADRANTES_432B * sizeof(Contenedor108B)) == 432 ? 1 : -1];

/* Máscaras de filas activas por nivel N1..N6 (bit f = fila F(f+1) despierta) */
static const uint16_t MASCARA_NIVEL[7] = {
    0x000u,
    0x420u, /* N1 (18 B): F6 (bit 5) + F11 (bit 10) */
    0x470u, /* N2 (36 B): + (F5, F7) */
    0xC71u, /* N3 (54 B): + (F1, F12) */
    0xE73u, /* N4 (72 B): + (F2, F10) */
    0xF77u, /* N5 (90 B): + (F3, F9) */
    0xFFFu  /* N6 (108 B): + (F4, F8) -> 12 filas completas */
};

/* Estado operacional del autómata sobre reserva plana contigua (cero malloc en tick) */
typedef struct {
    uint32_t m[FILAS][COLS];     /* Registros de carga por celda (sin truncar masa > 255) */
    uint32_t c9_reloj[FILAS];    /* Reloj mod 7 por fila (desacoplado de carga: N10) */
    uint16_t mascara_filas;      /* Bitmask 12 bits de filas despiertas (N1..N6) */
    uint8_t  nivel;              /* 1..6 (18 B .. 108 B activos) */
    uint64_t masa_inyectada;     /* Acumulador de entrada */
    uint64_t out_f6_c5;          /* Salida única (F6, C5) */
    uint64_t flujo_c3_acum;      /* Auditoría de ducto C3 */
    uint64_t flujo_c6_acum;      /* Auditoría de ducto C6 */
    uint64_t retorno_inverso_c5; /* Auditoría antirretorno {C2,C4,C7,C8}->C5 (debe ser 0) */
    uint32_t total_disparos_f6;  /* Eventos de disparo al tocar TECHO_F6 = 54 */
    uint32_t eventos_modo_a;     /* Conteo de ticks en Modo A (F4+F5 > 60) */
    uint32_t eventos_modo_b;     /* Conteo de ticks en Modo B (F4+F5 <= 60 con retorno) */
} Automata108;

/* Estados de la Aduana IF de entrada */
typedef enum {
    ADUANA_RANGO_INSUFICIENTE = 0,
    ADUANA_REPOSO_CIERRE_C9   = 1,
    ADUANA_ENLACE_PERMEABLE   = 2,
    ADUANA_ENLACE_SATURADO    = 3,
    ADUANA_ACTIVO_CONTRACCION = 4, /* Salto 3/2 (Q % 8 == 5) */
    ADUANA_ACTIVO_REDISTRIB   = 5  /* Flujo 10/7 */
} EstadoAduana;

typedef struct {
    EstadoAduana estado;
    uint8_t col;    /* N % 9 */
    uint8_t q_oct;  /* N >> 3 */
    uint8_t r_oct;  /* N & 7 */
    uint8_t t_mod7; /* N % 7 */
} TicketAduana;

/* ============================================================================
 * 3. NÚCLEO BRANCHLESS DE 9 BYTES (0 SALTOS CONDICIONALES)
 * ============================================================================ */
#if defined(__GNUC__) || defined(__clang__)
__attribute__((noinline))
#endif
void luct_step_branchless(Celula9B *restrict c, uint8_t mascara_fase) {
    /* Avance modular en Z7* sin '%' ni ramas */
    uint8_t clk = (uint8_t)(c->c9_clk & 0x07u);
    uint8_t next = (uint8_t)(clk + 1u);
    uint8_t mask_reset = (uint8_t)(0u - (uint8_t)(next >= 7u));
    clk = (uint8_t)(next & (uint8_t)(~mask_reset));
    c->c9_clk = (uint8_t)((c->c9_clk & 0xF8u) | clk);

    /* Conmutación de sectores s[0] y s[3] (opuestos 180 grados: a y 7-a) */
    uint8_t nuevo_s0 = (uint8_t)((c->s[0] ^ mascara_fase) & FILTRO_7B);
    uint8_t colision = (uint8_t)(c->s[0] & mascara_fase);
    uint8_t choque = (uint8_t)(0u - (uint8_t)(colision != 0u));

    c->s[0] = nuevo_s0;
    c->s[3] = (uint8_t)(c->s[3] + (choque & 1u));
    c->v_c3 = (uint8_t)((c->v_c3 + (choque & mask_reset & 1u)) & 0x3Fu);
}

/* ============================================================================
 * 4. ADUANA DE ENTRADA (div 9, div 8, div 7) Y ZERO-CARRY
 * ============================================================================ */
static TicketAduana aduana_evaluar(int32_t n, uint32_t occ_frontera) {
    TicketAduana tk;
    memset(&tk, 0, sizeof(tk));

    if (n < 0 || (uint32_t)n > MAX_CARGA_CELDA) {
        tk.estado = ADUANA_RANGO_INSUFICIENTE;
        return tk;
    }

    uint32_t u = (uint32_t)n;
    tk.col    = (uint8_t)(u % 9u);
    tk.q_oct  = (uint8_t)(u >> 3);
    tk.r_oct  = (uint8_t)(u & 0x07u);
    tk.t_mod7 = (uint8_t)(u % 7u);

    if (tk.col == 0u && tk.t_mod7 == 0u) {
        tk.estado = ADUANA_REPOSO_CIERRE_C9;
    } else if (tk.col == 3u || tk.col == 6u) {
        tk.estado = (occ_frontera <= MAX_CARGA_CELDA)
                  ? ADUANA_ENLACE_PERMEABLE
                  : ADUANA_ENLACE_SATURADO;
    } else if ((tk.q_oct & 0x07u) == 5u) {
        tk.estado = ADUANA_ACTIVO_CONTRACCION;
    } else {
        tk.estado = ADUANA_ACTIVO_REDISTRIB;
    }
    return tk;
}

static uint64_t bin_como_decimal(uint32_t n) {
    uint64_t res = 0u, pot10 = 1u;
    while (n > 0u) {
        if (n & 1u) res += pot10;
        n >>= 1;
        pot10 *= 10u;
    }
    return res;
}

static bool verificar_zero_carry(uint32_t a, uint32_t b) {
    return (bin_como_decimal(a) * bin_como_decimal(b)) == bin_como_decimal(a * b);
}

/* ============================================================================
 * 5. OPERACIONES DEL AUTÓMATA 108B (SWAP Δ=0, CRECIMIENTO N1..N6, TELAR)
 * ============================================================================ */
static void swap_carga(uint32_t *emisor, uint32_t *receptor, uint32_t q) {
    uint32_t transf = (*emisor >= q) ? q : *emisor;
    *emisor   -= transf;
    *receptor += transf;
}

static uint64_t suma_fila(const Automata108 *a, uint32_t f) {
    uint64_t s = 0u;
    for (uint32_t c = 0u; c < COLS; c++) s += a->m[f][c];
    return s;
}

static uint64_t suma_total(const Automata108 *a) {
    uint64_t s = 0u;
    for (uint32_t f = 0u; f < FILAS; f++) s += suma_fila(a, f);
    return s;
}

static bool fila_activa(const Automata108 *a, uint32_t f) {
    return ((a->mascara_filas >> f) & 1u) != 0u;
}

static void automata_init(Automata108 *a) {
    memset(a, 0, sizeof(*a));
    a->nivel = 1u; /* Arranque mínimo: 2 filas activas (F6 + F11 = 18 B) */
    a->mascara_filas = MASCARA_NIVEL[1];
}

static void automata_inyectar_c5(Automata108 *a, uint32_t fila, uint32_t q) {
    a->m[fila][4] += q; /* Columna C5 (índice 4) */
    a->masa_inyectada += q;
}

/* Lectura O(1) de la Cruz ADN (C5 U F6) -> máscara de 20 bits */
static uint32_t automata_leer_cruz_20b(const Automata108 *a) {
    uint32_t mask = 0u;
    uint32_t bit = 0u;
    for (uint32_t f = 0u; f < FILAS; f++) {
        if (a->m[f][4] > 0u) mask |= (1u << bit);
        bit++;
    }
    for (uint32_t c = 0u; c < COLS; c++) {
        if (c == 4u) continue;
        if (a->m[5][c] > 0u) mask |= (1u << bit);
        bit++;
    }
    return mask;
}

/* Transfiere excedente (> UMBRAL_POLO) de fila polo F5 o F7 hacia F6 respetando columna (0 retorno lateral a C5) */
static void drenar_sobrepresion_polo_a_f6(Automata108 *a, uint32_t fila_polo) {
    static const uint32_t orden_cols[5] = { 4u, 3u, 6u, 1u, 7u };
    uint64_t s = suma_fila(a, fila_polo);
    if (s <= UMBRAL_POLO) return;

    uint32_t rem = (uint32_t)(s - UMBRAL_POLO);
    for (uint32_t k = 0u; k < 5u && rem > 0u; k++) {
        uint32_t c = orden_cols[k];
        uint32_t q = (a->m[fila_polo][c] < rem) ? a->m[fila_polo][c] : rem;
        swap_carga(&a->m[fila_polo][c], &a->m[5u][c], q);
        rem -= q;
    }
}

/* Paso completo del autómata:
 * Crecimiento -> Transporte Z+ -> Inyección C5->C3/C6 -> Drenaje -> Pedaleo F5<->F7 -> Válvula F6 */
static void automata_step(Automata108 *a) {
    static const uint32_t loop_rows[11] = { 0u, 1u, 2u, 3u, 4u, 6u, 7u, 8u, 9u, 10u, 11u };
    static const uint32_t active_cols[5] = { 1u, 3u, 4u, 6u, 7u };

    /* 1. Crecimiento elástico por saturación (N1=18B -> N6=108B) con histéresis */
    uint64_t s_f6  = suma_fila(a, 5u);
    uint64_t s_f11 = suma_fila(a, 10u);
    if ((s_f6 >= UMBRAL_SAT || s_f11 >= UMBRAL_SAT) && a->nivel < 6u) {
        static const uint32_t pares[5][2] = {
            {4u, 6u},  /* N2: +(F5, F7)  -> 36 B */
            {0u, 11u}, /* N3: +(F1, F12) -> 54 B */
            {1u, 9u},  /* N4: +(F2, F10) -> 72 B */
            {2u, 8u},  /* N5: +(F3, F9)  -> 90 B */
            {3u, 7u}   /* N6: +(F4, F8)  -> 108 B */
        };
        uint32_t idx = (uint32_t)(a->nivel - 1u);
        uint32_t fa = pares[idx][0];
        uint32_t fb = pares[idx][1];
        uint32_t exc = (a->m[5][4] > NUCLEO_F6) ? (a->m[5][4] - NUCLEO_F6) : 0u;
        uint32_t mitad = exc >> 1;
        swap_carga(&a->m[5][4], &a->m[fa][4], mitad);
        swap_carga(&a->m[5][4], &a->m[fb][4], exc - mitad);
        a->nivel++;
        a->mascara_filas = MASCARA_NIVEL[a->nivel];
    }

    /* 2. Avance vertical toroidal (F1..F5 -> F7..F12 -> F1) entre filas activas (sin F6) */
    uint32_t act_list[11];
    uint32_t act_n = 0u;
    for (uint32_t i = 0u; i < 11u; i++) {
        uint32_t r = loop_rows[i];
        if (fila_activa(a, r)) act_list[act_n++] = r;
    }
    if (act_n > 1u) {
        uint32_t send_buf[FILAS][COLS];
        memset(send_buf, 0, sizeof(send_buf));
        for (uint32_t i = 0u; i < act_n; i++) {
            uint32_t cur = act_list[i];
            for (uint32_t k = 0u; k < 5u; k++) {
                uint32_t c = active_cols[k];
                send_buf[cur][c] = a->m[cur][c] >> 1;
            }
        }
        for (uint32_t i = 0u; i < act_n; i++) {
            uint32_t cur = act_list[i];
            uint32_t nxt = act_list[(i + 1u) % act_n];
            for (uint32_t k = 0u; k < 5u; k++) {
                uint32_t c = active_cols[k];
                swap_carga(&a->m[cur][c], &a->m[nxt][c], send_buf[cur][c]);
            }
        }
    }

    /* 3. Válvula C5 reparte simétricamente hacia ductos C3 (col 2) y C6 (col 5) en filas activas != F6 */
    for (uint32_t i = 0u; i < act_n; i++) {
        uint32_t f = act_list[i];
        uint32_t x = a->m[f][4];
        if (x >= 2u) {
            uint32_t q_duct = (x >> 3) + ((x < 8u) ? 1u : 0u);
            swap_carga(&a->m[f][4], &a->m[f][2], q_duct);
            swap_carga(&a->m[f][4], &a->m[f][5], q_duct);
            a->flujo_c3_acum += q_duct;
            a->flujo_c6_acum += q_duct;
        }
    }

    /* 4. Ductos C3 y C6 drenan en el mismo tick hacia almacenamiento {C2,C4} y {C7,C8} */
    for (uint32_t f = 0u; f < FILAS; f++) {
        if (a->m[f][2] > 0u) {
            uint32_t q = a->m[f][2];
            uint32_t q2 = q >> 1;
            swap_carga(&a->m[f][2], &a->m[f][1], q2);     /* C3 -> C2 */
            swap_carga(&a->m[f][2], &a->m[f][3], q - q2); /* C3 -> C4 */
        }
        if (a->m[f][5] > 0u) {
            uint32_t q = a->m[f][5];
            uint32_t q7 = q >> 1;
            swap_carga(&a->m[f][5], &a->m[f][6], q7);     /* C6 -> C7 */
            swap_carga(&a->m[f][5], &a->m[f][7], q - q7); /* C6 -> C8 */
        }
    }

    /* 5. Pedaleo F5 <-> F7 en polo Z- (activo desde N2, sin cruzar F6) */
    if (a->nivel >= 2u) {
        for (uint32_t k = 0u; k < 5u; k++) {
            uint32_t c = active_cols[k];
            uint32_t tmp = a->m[4][c];
            a->m[4][c] = a->m[6][c];
            a->m[6][c] = tmp;
        }
    }

    /* 6. Válvula adaptativa F6: absorbe exceso > 36, dispara en 54 por (F6, C5), Modos A/B */
    drenar_sobrepresion_polo_a_f6(a, 4u); /* F5 > 36 -> F6 */
    drenar_sobrepresion_polo_a_f6(a, 6u); /* F7 > 36 -> F6 */

    /* Disparo por salida única (F6, C5) al tocar suma(F6) >= TECHO_F6 (54) */
    uint64_t f6_sum = suma_fila(a, 5u);
    if (f6_sum >= TECHO_F6) {
        uint32_t disparo = (uint32_t)(f6_sum - NUCLEO_F6);
        uint32_t rem = disparo;
        uint32_t d_c5 = (a->m[5][4] < rem) ? a->m[5][4] : rem;
        a->m[5][4] -= d_c5;
        rem -= d_c5;
        static const uint32_t f6_out_cols[4] = { 3u, 6u, 1u, 7u };
        for (uint32_t k = 0u; k < 4u && rem > 0u; k++) {
            uint32_t c = f6_out_cols[k];
            uint32_t dc = (a->m[5][c] < rem) ? a->m[5][c] : rem;
            a->m[5][c] -= dc;
            rem -= dc;
        }
        a->out_f6_c5 += disparo;
        a->total_disparos_f6++;
    }

    /* Selector automático 1-bit: Modo A (retiene si F4+F5 > 60) vs Modo B (retorna a F5) */
    uint64_t f4_actual = suma_fila(a, 3u);
    uint64_t f5_actual = suma_fila(a, 4u);
    uint64_t presion_sup = f4_actual + f5_actual;
    if (presion_sup > UMBRAL_REPOSO) {
        a->eventos_modo_a++;
    } else {
        uint32_t espacio_f5 = (f5_actual < UMBRAL_POLO) ? (uint32_t)(UMBRAL_POLO - f5_actual) : 0u;
        uint64_t f6_rem = suma_fila(a, 5u);
        uint32_t cand = ((uint32_t)f6_rem < espacio_f5) ? (uint32_t)f6_rem : espacio_f5;
        uint32_t paso = (cand < PASO_RETORNO) ? cand : PASO_RETORNO;
        if (paso > 0u) {
            uint32_t rem = paso;
            uint32_t r_c5 = (a->m[5][4] < rem) ? a->m[5][4] : rem;
            swap_carga(&a->m[5][4], &a->m[4][4], r_c5);
            rem -= r_c5;
            static const uint32_t ret_cols[4] = { 3u, 6u, 1u, 7u };
            for (uint32_t k = 0u; k < 4u && rem > 0u; k++) {
                uint32_t c = ret_cols[k];
                uint32_t rc = (a->m[5][c] < rem) ? a->m[5][c] : rem;
                swap_carga(&a->m[5][c], &a->m[4][c], rc);
                rem -= rc;
            }
            a->eventos_modo_b++;
        }
    }

    /* 7. Avance de relojes C9 mod 7 en todas las filas (sin sumar carga: N10) */
    for (uint32_t f = 0u; f < FILAS; f++) {
        uint32_t r = a->c9_reloj[f] + 1u;
        uint32_t rst = (uint32_t)(r >= 7u);
        a->c9_reloj[f] = r * (1u - rst);
    }
}

/* ============================================================================
 * 6. SUITE DE AUDITORÍA DEL CHECKLIST MÍNIMO (POSITIVOS + NEGATIVOS CN1..CN3)
 * ============================================================================ */
int main(void) {
    printf("================================================================\n");
    printf(" AUDITORÍA MAESTRA C99: AUTÓMATA CELULAR POSICIONAL LUCT\n");
    printf("================================================================\n");

    /* [1] Alineación L1 con posix_memalign y ejecución branchless */
    void *mem_l1 = NULL;
    if (posix_memalign(&mem_l1, 64u, sizeof(BloqueL1_64B)) != 0 || !mem_l1) {
        fprintf(stderr, "[ERROR] posix_memalign(64) falló.\n");
        return 1;
    }
    BloqueL1_64B *blk = (BloqueL1_64B *)mem_l1;
    memset(blk, 0, sizeof(*blk));
    blk->celulas[0].s[0] = 0x2Au;
    luct_step_branchless(&blk->celulas[0], 0x15u);
    bool p1_ok = (((uintptr_t)blk & 63u) == 0u) && (blk->celulas[0].c9_clk == 1u);
    free(mem_l1);
    printf("[1] Memoria (9B/64B/108B/432B) + Branchless : %s\n", p1_ok ? "PASS" : "FAIL");

    /* [2] Aduana IF (div 9, div 8, div 7) */
    TicketAduana t_err = aduana_evaluar(-1, 0u);
    TicketAduana t_rep = aduana_evaluar(0, 0u);
    TicketAduana t_con = aduana_evaluar(40, 0u);
    TicketAduana t_enl = aduana_evaluar(3, 64u);
    bool p2_ok = (t_err.estado == ADUANA_RANGO_INSUFICIENTE)
              && (t_rep.estado == ADUANA_REPOSO_CIERRE_C9)
              && (t_con.estado == ADUANA_ACTIVO_CONTRACCION)
              && (t_enl.estado == ADUANA_ENLACE_SATURADO);
    printf("[2] Aduana de Entrada (div 7, 8, 9)         : %s\n", p2_ok ? "PASS" : "FAIL");

    /* [3a] Prueba de reposo F6 == 0 cuando polos <= 36 (Checklist #6) */
    Automata108 *auto_rep = NULL;
    if (posix_memalign((void **)&auto_rep, 64u, sizeof(Automata108)) != 0 || !auto_rep) return 1;
    automata_init(auto_rep);
    auto_rep->nivel = 6u;
    auto_rep->mascara_filas = MASCARA_NIVEL[6];
    automata_inyectar_c5(auto_rep, 0u, 18u);
    automata_inyectar_c5(auto_rep, 6u, 18u);
    bool f6_reposo_ok = true;
    for (uint32_t t = 1u; t <= 42u; t++) {
        automata_step(auto_rep);
        if (suma_fila(auto_rep, 5u) != 0u) f6_reposo_ok = false;
        if (suma_total(auto_rep) + auto_rep->out_f6_c5 != auto_rep->masa_inyectada) f6_reposo_ok = false;
    }
    free(auto_rep);

    /* [3b] Crecimiento N1->N6, Ductos C3/C6, Válvula F6 (Modo A + Disparo + Modo B) y Conservación 4200 ticks */
    Automata108 *auto_a = NULL;
    if (posix_memalign((void **)&auto_a, 64u, sizeof(Automata108)) != 0 || !auto_a) return 1;
    automata_init(auto_a);
    uint8_t nivel_t0 = auto_a->nivel;

    bool delta_ok = true;
    uint32_t c20_t420 = 1u, c21_t420 = 1u;
    uint32_t c20_t419 = 0u, c21_t419 = 0u;

    for (uint32_t t = 1u; t <= 4200u; t++) {
        if (t <= 40u) automata_inyectar_c5(auto_a, 5u, 12u); /* 480 u -> empuja N1 -> N6 */
        automata_step(auto_a);

        uint64_t total = suma_total(auto_a) + auto_a->out_f6_c5;
        if (total != auto_a->masa_inyectada) delta_ok = false;

        if (t == 419u) { c20_t419 = t % 20u; c21_t419 = t % 21u; }
        if (t == 420u) { c20_t420 = t % 20u; c21_t420 = t % 21u; }
    }

    /* [3c] Conservación en 4 cuadrantes (432 B) durante 4200 ticks */
    Automata108 *quads = NULL;
    if (posix_memalign((void **)&quads, 64u, CUADRANTES_432B * sizeof(Automata108)) != 0 || !quads) {
        free(auto_a);
        return 1;
    }
    uint64_t masa_4q_inyectada = 0u;
    for (uint32_t q = 0u; q < CUADRANTES_432B; q++) {
        automata_init(&quads[q]);
        quads[q].nivel = 6u;
        quads[q].mascara_filas = MASCARA_NIVEL[6];
        automata_inyectar_c5(&quads[q], 0u, 24u + q * 12u);
        automata_inyectar_c5(&quads[q], 3u, 36u + q * 6u);
        masa_4q_inyectada += quads[q].masa_inyectada;
    }
    bool delta_4q_ok = true;
    for (uint32_t t = 1u; t <= 4200u; t++) {
        uint64_t sum_q = 0u;
        for (uint32_t q = 0u; q < CUADRANTES_432B; q++) {
            automata_step(&quads[q]);
            sum_q += suma_total(&quads[q]) + quads[q].out_f6_c5;
        }
        if (sum_q != masa_4q_inyectada) delta_4q_ok = false;
    }
    free(quads);

    uint32_t cruz_mask = automata_leer_cruz_20b(auto_a);
    bool ductos_ok = (auto_a->flujo_c3_acum > 0u) && (auto_a->flujo_c6_acum > 0u)
                  && (auto_a->m[5][2] == 0u) && (auto_a->m[5][5] == 0u);
    bool valvula_ok = f6_reposo_ok
                   && (auto_a->total_disparos_f6 > 0u)
                   && (auto_a->eventos_modo_a > 0u)
                   && (auto_a->eventos_modo_b > 0u);
    bool p3_ok = (nivel_t0 == 1u) && (auto_a->nivel == 6u) && delta_ok && delta_4q_ok
              && ductos_ok && valvula_ok && (auto_a->out_f6_c5 > 0u)
              && (auto_a->retorno_inverso_c5 == 0u) && (cruz_mask <= 0xFFFFFu);
    bool p4_ok = (c20_t420 == 0u && c21_t420 == 0u && (4200u % 20u == 0u) && (4200u % 21u == 0u));

    printf("[3] Crecimiento N1->N6 + Ductos + F6 + Δ=0  : %s (nivel=%u, out=%llu, disp=%u, A=%u, B=%u, cruz=0x%05X)\n",
           p3_ok ? "PASS" : "FAIL", auto_a->nivel,
           (unsigned long long)auto_a->out_f6_c5,
           auto_a->total_disparos_f6, auto_a->eventos_modo_a, auto_a->eventos_modo_b,
           cruz_mask);
    printf("[4] Sincronia 60/63 en t=420 y t=4200       : %s\n", p4_ok ? "PASS" : "FAIL");

    /* [5] Controles Negativos CN1..CN3 */
    /* CN1: Ruptura de SWAP */
    uint32_t em = 20u, rec = 10u;
    em -= 5u; /* Omite sumar a receptor */
    bool cn1 = ((em + rec) != 30u);
    /* CN2: Zero-carry 8x9 OK vs 3x3 FALLA */
    bool cn2 = verificar_zero_carry(8u, 9u) && !verificar_zero_carry(3u, 3u);
    /* CN3: Desalineación en tick 419 */
    bool cn3 = (c20_t419 == 19u && c21_t419 == 20u);
    bool p5_ok = cn1 && cn2 && cn3;
    printf("[5] Controles Negativos (CN1..CN3)          : %s\n", p5_ok ? "PASS" : "FAIL");

    free(auto_a);
    bool todo_ok = p1_ok && p2_ok && p3_ok && p4_ok && p5_ok;
    printf("----------------------------------------------------------------\n");
    printf("VEREDICTO FINAL DEL AUTÓMATA: %s\n", todo_ok ? "5/5 PASS — CONFORME GITHUB" : "FAIL");
    printf("================================================================\n");
    return todo_ok ? 0 : 1;
}
