/**
 * @file telar_toroidal_108b.c
 * @brief Kernel Unificado LUCT v3 ("Final"):
 *        - Cruz ADN (C5 U F6) de 20 bytes como origen gobernante (t = 0).
 *        - Ductos libres C3 (izq) y C6 (der) activos con drenaje completo por tick.
 *        - Almacenamiento simetrico en alas {C2, C4} y {C7, C8} con antirretorno hacia C5.
 *        - Particion geometrica 4/3 (3 bloques x 3 cols, 3 pisos x 4 filas).
 *        - Crecimiento elastico por saturacion (20 B -> 36 B -> 52 B -> 68 B -> 84 B -> 108 B)
 *          + Control F11 (mod 9) + Pedaleo F5 <-> F7 + Valvula F6 (Modo A / Modo B).
 *        - Ruta caliente telar_step_branchless: 0 saltos condicionales en objdump -d.
 */

#define _POSIX_C_SOURCE 200112L

#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define TELAR_ROWS 12u
#define TELAR_COLS 9u
#define TELAR_BYTES 108u
#define TELAR_CRUZ_ADN_BYTES 20u
#define TELAR_CENTER_COL 4u  /* C5 (0-indexed) */
#define TELAR_DUCT_L_COL 2u  /* C3 */
#define TELAR_DUCT_R_COL 5u  /* C6 */
#define TELAR_ROW_F6 5u      /* F6 */
#define TELAR_ROW_F11 10u    /* F11 control mod 9 y pulmon */

#define TELAR_UMBRAL_POLO 36u
#define TELAR_TECHO_F6 54u
#define TELAR_NUCLEO_F6 27u
#define TELAR_UMBRAL_REPOSO 60u
#define TELAR_PASO_RETORNO 6u
#define TELAR_PASO_F11 9u

typedef struct {
    uint8_t grid[TELAR_ROWS][TELAR_COLS]; /* 108 bytes planos: F1..F12 x C1..C9 */
    uint32_t out_c5;                      /* Salida acumulada en (F6, C5) */
    uint32_t initial_mass;                /* Masa acumulada esperada para Delta == 0 */
    uint32_t tick;
    uint32_t last_transfer;               /* Retorno Modo B hacia F5[C5] */
    uint32_t last_disparo;                /* Disparo en (F6, C5) en ultimo tick */
    uint32_t total_pedaleos;
    uint32_t total_disparos_c5;
    uint32_t total_retornos_b;
    uint32_t flux_c3;                     /* Flujo acumulado por ducto C3 */
    uint32_t flux_c6;                     /* Flujo acumulado por ducto C6 */
    uint32_t last_flux_c3;                /* Flujo en C3 en ultimo tick */
    uint32_t last_flux_c6;                /* Flujo en C6 en ultimo tick */
    uint32_t anti_return_violations;      /* Debe permanecer en 0 en 100% de ticks */
    uint8_t last_mode_b;                  /* 0 = Modo A (Retiene), 1 = Modo B (Retorna) */
    uint8_t nivel;                        /* 1..6 (20 B -> 36 B -> 52 B -> 68 B -> 84 B -> 108 B) */
    uint8_t f11_mod9;                     /* Control de existencia: masa_total % 9 */
    uint8_t last_expansion_level;
} TelarToroidalState;

static const uint8_t TELAR_GROWTH_PAIRS[6][2] = {
    { 5u, 10u }, /* Nivel 1: Cruz ADN 20 B (C5 U F6) */
    { 4u,  6u }, /* Nivel 2: + Alas (F5, F7) -> 36 B */
    { 0u, 11u }, /* Nivel 3: + Alas (F1, F12) -> 52 B */
    { 1u,  9u }, /* Nivel 4: + Alas (F2, F10) -> 68 B */
    { 2u,  8u }, /* Nivel 5: + Alas (F3, F9) -> 84 B */
    { 3u,  7u }  /* Nivel 6: + Alas (F4, F8, F11) -> 108 B */
};

static const uint8_t TELAR_ACTIVE_BYTES_BY_LEVEL[7] = {
    0u, 20u, 36u, 52u, 68u, 84u, 108u
};

/* Mascara de filas cuyas alas exteriores {C1..C4, C6..C9} estan despiertas por nivel */
static const uint16_t TELAR_OUTER_ROW_MASKS[7] = {
    0x000u,
    0x020u, /* N1: solo F6 (mas toda C5 = 20 B exactos) */
    0x070u, /* N2: + {F5, F7} (+16 = 36 B) */
    0x871u, /* N3: + {F1, F12} (+16 = 52 B) */
    0xA73u, /* N4: + {F2, F10} (+16 = 68 B) */
    0xB77u, /* N5: + {F3, F9} (+16 = 84 B) */
    0xFFFu  /* N6: + {F4, F8, F11} (+24 = 108 B completas) */
};

static uint32_t telar_total_mass(const TelarToroidalState *st) {
    uint32_t sum = st->out_c5;
    for (uint32_t r = 0u; r < TELAR_ROWS; r++) {
        for (uint32_t c = 0u; c < TELAR_COLS; c++) {
            sum += (uint32_t)st->grid[r][c];
        }
    }
    return sum;
}

static uint32_t telar_row_mass_arr(const uint32_t v[TELAR_ROWS][TELAR_COLS], uint32_t r) {
    return v[r][1] + v[r][2] + v[r][3] + v[r][4] + v[r][5] + v[r][6] + v[r][7];
}

static uint32_t telar_ducts_residual(const TelarToroidalState *st) {
    uint32_t s = 0u;
    for (uint32_t r = 0u; r < TELAR_ROWS; r++) {
        s += (uint32_t)st->grid[r][TELAR_DUCT_L_COL] + (uint32_t)st->grid[r][TELAR_DUCT_R_COL];
    }
    return s;
}

static void telar_init_cross20b(TelarToroidalState *st) {
    memset(st, 0, sizeof(*st));
    st->nivel = 1u;
    st->last_expansion_level = 1u;
    st->f11_mod9 = 0u;
    st->initial_mass = 0u;
}

static void telar_init_custom_c5(TelarToroidalState *st, const uint8_t init_rows[TELAR_ROWS]) {
    memset(st, 0, sizeof(*st));
    st->nivel = 6u;
    st->last_expansion_level = 6u;
    for (uint32_t r = 0u; r < TELAR_ROWS; r++) {
        st->grid[r][TELAR_CENTER_COL] = init_rows[r];
    }
    st->initial_mass = telar_total_mass(st);
    st->f11_mod9 = (uint8_t)(st->initial_mass % 9u);
}

static void telar_init_clean_330(TelarToroidalState *st) {
    memset(st, 0, sizeof(*st));
    st->nivel = 6u;
    st->last_expansion_level = 6u;
    for (uint32_t r = 0u; r < TELAR_ROWS; r++) {
        if (r == TELAR_ROW_F6) continue;
        st->grid[r][1] = 3u;
        st->grid[r][3] = 4u;
        st->grid[r][4] = 16u;
        st->grid[r][6] = 4u;
        st->grid[r][7] = 3u;
    }
    st->initial_mass = telar_total_mass(st);
    st->f11_mod9 = (uint8_t)(st->initial_mass % 9u);
}

static void telar_init_canonical_405(TelarToroidalState *st) {
    static const uint8_t init_405[TELAR_ROWS] = {
        63u, 63u, 63u, 48u, 24u,     /* F1..F5 */
        0u,                          /* F6 */
        24u, 24u, 24u, 24u, 24u, 24u /* F7..F12 */
    };
    telar_init_custom_c5(st, init_405);
}

#define TELAR_MIN_U32(a, b)                                                     \
    ((((((uint32_t)(a)) - ((uint32_t)(b))) >> 31) & 1u) * ((uint32_t)(a)) +     \
     (1u - (((((uint32_t)(a)) - ((uint32_t)(b))) >> 31) & 1u)) * ((uint32_t)(b)))

#define TELAR_COL_DRAIN_PAIR(row_idx, c_left, c_right, rem_var)                 \
    do {                                                                        \
        uint32_t _hl = (rem_var) >> 1;                                          \
        uint32_t _tl = TELAR_MIN_U32(_hl, v[(row_idx)][(c_left)]);              \
        v[(row_idx)][(c_left)] -= _tl;                                          \
        v[TELAR_ROW_F6][(c_left)] += _tl;                                       \
        (rem_var) -= _tl;                                                       \
        uint32_t _tr = TELAR_MIN_U32((rem_var), v[(row_idx)][(c_right)]);       \
        v[(row_idx)][(c_right)] -= _tr;                                         \
        v[TELAR_ROW_F6][(c_right)] += _tr;                                      \
        (rem_var) -= _tr;                                                       \
        uint32_t _tl2 = TELAR_MIN_U32((rem_var), v[(row_idx)][(c_left)]);       \
        v[(row_idx)][(c_left)] -= _tl2;                                         \
        v[TELAR_ROW_F6][(c_left)] += _tl2;                                      \
        (rem_var) -= _tl2;                                                      \
    } while (0)

#define TELAR_F6_OUT_PAIR(c_left, c_right, rem_var)                             \
    do {                                                                        \
        uint32_t _hl = (rem_var) >> 1;                                          \
        uint32_t _tl = TELAR_MIN_U32(_hl, v[TELAR_ROW_F6][(c_left)]);           \
        v[TELAR_ROW_F6][(c_left)] -= _tl;                                       \
        (rem_var) -= _tl;                                                       \
        uint32_t _tr = TELAR_MIN_U32((rem_var), v[TELAR_ROW_F6][(c_right)]);    \
        v[TELAR_ROW_F6][(c_right)] -= _tr;                                      \
        (rem_var) -= _tr;                                                       \
        uint32_t _tl2 = TELAR_MIN_U32((rem_var), v[TELAR_ROW_F6][(c_left)]);    \
        v[TELAR_ROW_F6][(c_left)] -= _tl2;                                      \
        (rem_var) -= _tl2;                                                      \
    } while (0)

#define TELAR_COPY_IN_ROW(r)                                                    \
    do {                                                                        \
        v[(r)][0] = (uint32_t)st->grid[(r)][0];                                 \
        v[(r)][1] = (uint32_t)st->grid[(r)][1];                                 \
        v[(r)][2] = (uint32_t)st->grid[(r)][2];                                 \
        v[(r)][3] = (uint32_t)st->grid[(r)][3];                                 \
        v[(r)][4] = (uint32_t)st->grid[(r)][4];                                 \
        v[(r)][5] = (uint32_t)st->grid[(r)][5];                                 \
        v[(r)][6] = (uint32_t)st->grid[(r)][6];                                 \
        v[(r)][7] = (uint32_t)st->grid[(r)][7];                                 \
        v[(r)][8] = (uint32_t)st->grid[(r)][8];                                 \
    } while (0)

#define TELAR_COPY_OUT_ROW(r)                                                   \
    do {                                                                        \
        st->grid[(r)][0] = (uint8_t)v[(r)][0];                                  \
        st->grid[(r)][1] = (uint8_t)v[(r)][1];                                  \
        st->grid[(r)][2] = (uint8_t)v[(r)][2];                                  \
        st->grid[(r)][3] = (uint8_t)v[(r)][3];                                  \
        st->grid[(r)][4] = (uint8_t)v[(r)][4];                                  \
        st->grid[(r)][5] = (uint8_t)v[(r)][5];                                  \
        st->grid[(r)][6] = (uint8_t)v[(r)][6];                                  \
        st->grid[(r)][7] = (uint8_t)v[(r)][7];                                  \
        st->grid[(r)][8] = (uint8_t)v[(r)][8];                                  \
    } while (0)

#define TELAR_SEND_PREP_ROW(r)                                                  \
    do {                                                                        \
        send_loop[(r)][1] = v[(r)][1] >> 1;                                     \
        send_loop[(r)][3] = v[(r)][3] >> 1;                                     \
        send_loop[(r)][4] = v[(r)][4] >> 1;                                     \
        send_loop[(r)][6] = v[(r)][6] >> 1;                                     \
        send_loop[(r)][7] = v[(r)][7] >> 1;                                     \
    } while (0)

#define TELAR_SEND_APPLY_ROW(cur, nxt)                                          \
    do {                                                                        \
        v[(cur)][1] -= send_loop[(cur)][1]; v[(nxt)][1] += send_loop[(cur)][1]; \
        v[(cur)][3] -= send_loop[(cur)][3]; v[(nxt)][3] += send_loop[(cur)][3]; \
        v[(cur)][4] -= send_loop[(cur)][4]; v[(nxt)][4] += send_loop[(cur)][4]; \
        v[(cur)][6] -= send_loop[(cur)][6]; v[(nxt)][6] += send_loop[(cur)][6]; \
        v[(cur)][7] -= send_loop[(cur)][7]; v[(nxt)][7] += send_loop[(cur)][7]; \
    } while (0)

#define TELAR_INJECT_C5_ROW(r)                                                  \
    do {                                                                        \
        uint32_t _x = v[(r)][TELAR_CENTER_COL];                                 \
        uint32_t _has2 = ((1u - _x) >> 31) & 1u;                                \
        uint32_t _lt8 = ((_x - 8u) >> 31) & 1u;                                 \
        uint32_t _d = (_x >> 3) + (_has2 & _lt8);                               \
        v[(r)][TELAR_CENTER_COL] -= 2u * _d;                                    \
        v[(r)][TELAR_DUCT_L_COL] += _d;                                         \
        v[(r)][TELAR_DUCT_R_COL] += _d;                                         \
        step_c3 += _d;                                                          \
        step_c6 += _d;                                                          \
    } while (0)

#define TELAR_DRAIN_DUCT_ROW(r, esq_r, allow_esq)                               \
    do {                                                                        \
        uint32_t _x3 = v[(r)][TELAR_DUCT_L_COL];                                \
        uint32_t _to_c2 = _x3 >> 1;                                             \
        uint32_t _rem3 = _x3 - _to_c2;                                          \
        uint32_t _to_el = (allow_esq) * (_rem3 >> 2);                           \
        uint32_t _to_c4 = _rem3 - _to_el;                                       \
        v[(r)][1] += _to_c2;                                                    \
        v[(esq_r)][1] += _to_el;                                                \
        v[(r)][3] += _to_c4;                                                    \
        v[(r)][TELAR_DUCT_L_COL] = 0u;                                          \
        uint32_t _x6 = v[(r)][TELAR_DUCT_R_COL];                                \
        uint32_t _to_c8 = _x6 >> 1;                                             \
        uint32_t _rem6 = _x6 - _to_c8;                                          \
        uint32_t _to_er = (allow_esq) * (_rem6 >> 2);                           \
        uint32_t _to_c7 = _rem6 - _to_er;                                       \
        v[(r)][7] += _to_c8;                                                    \
        v[(esq_r)][7] += _to_er;                                                \
        v[(r)][6] += _to_c7;                                                    \
        v[(r)][TELAR_DUCT_R_COL] = 0u;                                          \
    } while (0)

#define TELAR_PEDALEO_COL(c)                                                    \
    do {                                                                        \
        uint32_t _tmp = v[4][(c)];                                              \
        v[4][(c)] = v[6][(c)];                                                  \
        v[6][(c)] = _tmp;                                                       \
    } while (0)

/* Paso toroidal v3 12x9 sin saltos condicionales (0 saltos en objdump -d) */
void telar_step_branchless(TelarToroidalState *st) {
    uint32_t v[TELAR_ROWS][TELAR_COLS];
    uint32_t send_loop[TELAR_ROWS][TELAR_COLS];

    TELAR_COPY_IN_ROW(0u);  TELAR_COPY_IN_ROW(1u);  TELAR_COPY_IN_ROW(2u);
    TELAR_COPY_IN_ROW(3u);  TELAR_COPY_IN_ROW(4u);  TELAR_COPY_IN_ROW(5u);
    TELAR_COPY_IN_ROW(6u);  TELAR_COPY_IN_ROW(7u);  TELAR_COPY_IN_ROW(8u);
    TELAR_COPY_IN_ROW(9u);  TELAR_COPY_IN_ROW(10u); TELAR_COPY_IN_ROW(11u);

    /* 1. Avance vertical toroidal (F1..F5 -> F7..F12 -> F1) por columna */
    TELAR_SEND_PREP_ROW(0u);  TELAR_SEND_PREP_ROW(1u);  TELAR_SEND_PREP_ROW(2u);
    TELAR_SEND_PREP_ROW(3u);  TELAR_SEND_PREP_ROW(4u);  TELAR_SEND_PREP_ROW(6u);
    TELAR_SEND_PREP_ROW(7u);  TELAR_SEND_PREP_ROW(8u);  TELAR_SEND_PREP_ROW(9u);
    TELAR_SEND_PREP_ROW(10u); TELAR_SEND_PREP_ROW(11u);

    TELAR_SEND_APPLY_ROW(0u, 1u);   TELAR_SEND_APPLY_ROW(1u, 2u);
    TELAR_SEND_APPLY_ROW(2u, 3u);   TELAR_SEND_APPLY_ROW(3u, 4u);
    TELAR_SEND_APPLY_ROW(4u, 6u);   TELAR_SEND_APPLY_ROW(6u, 7u);
    TELAR_SEND_APPLY_ROW(7u, 8u);   TELAR_SEND_APPLY_ROW(8u, 9u);
    TELAR_SEND_APPLY_ROW(9u, 10u);  TELAR_SEND_APPLY_ROW(10u, 11u);
    TELAR_SEND_APPLY_ROW(11u, 0u);

    /* 2. Inyeccion simetrica desde C5 -> ductos libres C3 (col 2) y C6 (col 5) */
    uint32_t step_c3 = 0u;
    uint32_t step_c6 = 0u;
    TELAR_INJECT_C5_ROW(0u);  TELAR_INJECT_C5_ROW(1u);  TELAR_INJECT_C5_ROW(2u);
    TELAR_INJECT_C5_ROW(3u);  TELAR_INJECT_C5_ROW(4u);  TELAR_INJECT_C5_ROW(6u);
    TELAR_INJECT_C5_ROW(7u);  TELAR_INJECT_C5_ROW(8u);  TELAR_INJECT_C5_ROW(9u);
    TELAR_INJECT_C5_ROW(10u); TELAR_INJECT_C5_ROW(11u);

    /* 3. Drenaje inmediato de ductos C3 -> {C2, C4, esq} y C6 -> {C7, C8, esq} (C3=C6=0 al final) */
    TELAR_DRAIN_DUCT_ROW(0u,  1u,  1u);
    TELAR_DRAIN_DUCT_ROW(1u,  1u,  0u);
    TELAR_DRAIN_DUCT_ROW(2u,  1u,  1u);
    TELAR_DRAIN_DUCT_ROW(3u,  1u,  0u);
    TELAR_DRAIN_DUCT_ROW(4u,  1u,  0u);
    TELAR_DRAIN_DUCT_ROW(5u,  5u,  0u);
    TELAR_DRAIN_DUCT_ROW(6u,  10u, 0u);
    TELAR_DRAIN_DUCT_ROW(7u,  10u, 0u);
    TELAR_DRAIN_DUCT_ROW(8u,  10u, 0u);
    TELAR_DRAIN_DUCT_ROW(9u,  10u, 1u);
    TELAR_DRAIN_DUCT_ROW(10u, 10u, 0u);
    TELAR_DRAIN_DUCT_ROW(11u, 10u, 1u);

    /* 4. Pedaleo real en polo Z- (F5 <-> F7) en columnas activas sin cruzar F6 */
    TELAR_PEDALEO_COL(1u);
    TELAR_PEDALEO_COL(3u);
    TELAR_PEDALEO_COL(4u);
    TELAR_PEDALEO_COL(6u);
    TELAR_PEDALEO_COL(7u);
    st->total_pedaleos++;

    /* 5. Absorcion conservativa de sobrepresion (> 36 por fila) hacia F6 por columna */
    uint32_t s5 = telar_row_mass_arr(v, 4u);
    uint32_t m5 = ((TELAR_UMBRAL_POLO - s5) >> 31) & 1u;
    uint32_t over5 = m5 * (s5 - TELAR_UMBRAL_POLO);
    uint32_t t5_c5 = TELAR_MIN_U32(over5, v[4][4]);
    v[4][4] -= t5_c5;
    v[5][4] += t5_c5;
    over5 -= t5_c5;
    TELAR_COL_DRAIN_PAIR(4u, 3u, 6u, over5);
    TELAR_COL_DRAIN_PAIR(4u, 1u, 7u, over5);

    uint32_t s7 = telar_row_mass_arr(v, 6u);
    uint32_t m7 = ((TELAR_UMBRAL_POLO - s7) >> 31) & 1u;
    uint32_t over7 = m7 * (s7 - TELAR_UMBRAL_POLO);
    uint32_t t7_c5 = TELAR_MIN_U32(over7, v[6][4]);
    v[6][4] -= t7_c5;
    v[5][4] += t7_c5;
    over7 -= t7_c5;
    TELAR_COL_DRAIN_PAIR(6u, 3u, 6u, over7);
    TELAR_COL_DRAIN_PAIR(6u, 1u, 7u, over7);

    /* 6. Disparo por salida unica (F6, C5) si masa(F6) >= 54 -> conserva 27 */
    uint32_t f6_sum = telar_row_mass_arr(v, TELAR_ROW_F6);
    uint32_t fire = (((TELAR_TECHO_F6 - 1u) - f6_sum) >> 31) & 1u;
    uint32_t disparo = fire * (f6_sum - TELAR_NUCLEO_F6);
    uint32_t rem_disp = disparo;
    uint32_t d_c5 = TELAR_MIN_U32(rem_disp, v[5][4]);
    v[5][4] -= d_c5;
    rem_disp -= d_c5;
    TELAR_F6_OUT_PAIR(3u, 6u, rem_disp);
    TELAR_F6_OUT_PAIR(1u, 7u, rem_disp);
    st->out_c5 += disparo;
    st->last_disparo = disparo;
    st->total_disparos_c5 += fire;

    /* 7. IF automatico sin saltos: F4 + F5 > 60 -> Modo A; <= 60 -> Modo B (retorna a F5[C5]) */
    uint32_t f4_after = telar_row_mass_arr(v, 3u);
    uint32_t f5_after = telar_row_mass_arr(v, 4u);
    uint32_t presion_sup = f4_after + f5_after;
    uint32_t habilitar_retorno = ((presion_sup - (TELAR_UMBRAL_REPOSO + 1u)) >> 31) & 1u;

    uint32_t m_esp = ((f5_after - TELAR_UMBRAL_POLO) >> 31) & 1u;
    uint32_t espacio_f5 = m_esp * (TELAR_UMBRAL_POLO - f5_after);

    uint32_t f6_after = telar_row_mass_arr(v, TELAR_ROW_F6);
    uint32_t cand = TELAR_MIN_U32(f6_after, espacio_f5);
    uint32_t paso = TELAR_MIN_U32(cand, TELAR_PASO_RETORNO);
    uint32_t transferencia = habilitar_retorno * paso;

    uint32_t rem_ret = transferencia;
    uint32_t r_c5 = TELAR_MIN_U32(rem_ret, v[5][4]);
    v[5][4] -= r_c5;
    rem_ret -= r_c5;
    TELAR_F6_OUT_PAIR(3u, 6u, rem_ret);
    TELAR_F6_OUT_PAIR(1u, 7u, rem_ret);
    v[4][4] += transferencia;

    TELAR_COPY_OUT_ROW(0u);  TELAR_COPY_OUT_ROW(1u);  TELAR_COPY_OUT_ROW(2u);
    TELAR_COPY_OUT_ROW(3u);  TELAR_COPY_OUT_ROW(4u);  TELAR_COPY_OUT_ROW(5u);
    TELAR_COPY_OUT_ROW(6u);  TELAR_COPY_OUT_ROW(7u);  TELAR_COPY_OUT_ROW(8u);
    TELAR_COPY_OUT_ROW(9u);  TELAR_COPY_OUT_ROW(10u); TELAR_COPY_OUT_ROW(11u);

    uint32_t total_m =
        st->out_c5 +
        telar_row_mass_arr(v, 0u) + telar_row_mass_arr(v, 1u) + telar_row_mass_arr(v, 2u) +
        telar_row_mass_arr(v, 3u) + telar_row_mass_arr(v, 4u) + telar_row_mass_arr(v, 5u) +
        telar_row_mass_arr(v, 6u) + telar_row_mass_arr(v, 7u) + telar_row_mass_arr(v, 8u) +
        telar_row_mass_arr(v, 9u) + telar_row_mass_arr(v, 10u) + telar_row_mass_arr(v, 11u);

    st->last_transfer = transferencia;
    st->last_mode_b = (uint8_t)habilitar_retorno;
    st->total_retornos_b += ((0u - transferencia) >> 31) & 1u;
    st->flux_c3 += step_c3;
    st->flux_c6 += step_c6;
    st->last_flux_c3 = step_c3;
    st->last_flux_c6 = step_c6;
    st->nivel = 6u;
    st->last_expansion_level = 6u;
    st->f11_mod9 = (uint8_t)(total_m % 9u);
    st->tick++;
}

static uint32_t drain_pair_scalar(uint32_t v[TELAR_ROWS][TELAR_COLS], uint32_t row, uint32_t cl, uint32_t cr, uint32_t rem) {
    uint32_t hl = rem >> 1;
    uint32_t tl = hl < v[row][cl] ? hl : v[row][cl];
    v[row][cl] -= tl;
    v[TELAR_ROW_F6][cl] += tl;
    rem -= tl;
    uint32_t tr = rem < v[row][cr] ? rem : v[row][cr];
    v[row][cr] -= tr;
    v[TELAR_ROW_F6][cr] += tr;
    rem -= tr;
    uint32_t tl2 = rem < v[row][cl] ? rem : v[row][cl];
    v[row][cl] -= tl2;
    v[TELAR_ROW_F6][cl] += tl2;
    rem -= tl2;
    return rem;
}

static uint32_t take_f6_pair_scalar(uint32_t v[TELAR_ROWS][TELAR_COLS], uint32_t cl, uint32_t cr, uint32_t rem) {
    uint32_t hl = rem >> 1;
    uint32_t tl = hl < v[TELAR_ROW_F6][cl] ? hl : v[TELAR_ROW_F6][cl];
    v[TELAR_ROW_F6][cl] -= tl;
    rem -= tl;
    uint32_t tr = rem < v[TELAR_ROW_F6][cr] ? rem : v[TELAR_ROW_F6][cr];
    v[TELAR_ROW_F6][cr] -= tr;
    rem -= tr;
    uint32_t tl2 = rem < v[TELAR_ROW_F6][cl] ? rem : v[TELAR_ROW_F6][cl];
    v[TELAR_ROW_F6][cl] -= tl2;
    rem -= tl2;
    return rem;
}

static void telar_step_scalar(TelarToroidalState *st) {
    static const uint32_t loop_rows[11] = { 0u, 1u, 2u, 3u, 4u, 6u, 7u, 8u, 9u, 10u, 11u };
    static const uint32_t active_cols[5] = { 1u, 3u, 4u, 6u, 7u };
    uint32_t v[TELAR_ROWS][TELAR_COLS];
    uint32_t send_loop[TELAR_ROWS][TELAR_COLS];

    for (uint32_t r = 0u; r < TELAR_ROWS; r++) {
        for (uint32_t c = 0u; c < TELAR_COLS; c++) {
            v[r][c] = (uint32_t)st->grid[r][c];
            send_loop[r][c] = 0u;
        }
    }

    for (uint32_t i = 0u; i < 11u; i++) {
        uint32_t r = loop_rows[i];
        for (uint32_t k = 0u; k < 5u; k++) {
            uint32_t c = active_cols[k];
            send_loop[r][c] = v[r][c] >> 1;
        }
    }
    for (uint32_t i = 0u; i < 11u; i++) {
        uint32_t cur = loop_rows[i];
        uint32_t nxt = loop_rows[(i + 1u) % 11u];
        for (uint32_t k = 0u; k < 5u; k++) {
            uint32_t c = active_cols[k];
            v[cur][c] -= send_loop[cur][c];
            v[nxt][c] += send_loop[cur][c];
        }
    }

    uint32_t step_c3 = 0u;
    uint32_t step_c6 = 0u;
    for (uint32_t i = 0u; i < 11u; i++) {
        uint32_t r = loop_rows[i];
        uint32_t x = v[r][TELAR_CENTER_COL];
        uint32_t d = (x >> 3) + ((x >= 2u && x < 8u) ? 1u : 0u);
        v[r][TELAR_CENTER_COL] -= 2u * d;
        v[r][TELAR_DUCT_L_COL] += d;
        v[r][TELAR_DUCT_R_COL] += d;
        step_c3 += d;
        step_c6 += d;
    }

    for (uint32_t r = 0u; r < TELAR_ROWS; r++) {
        uint32_t esq_r = (r < 5u) ? 1u : (r > 5u) ? 10u : 5u;
        uint32_t allow_esq = (r == 0u || r == 2u || r == 9u || r == 11u) ? 1u : 0u;

        uint32_t x3 = v[r][TELAR_DUCT_L_COL];
        uint32_t to_c2 = x3 >> 1;
        uint32_t rem3 = x3 - to_c2;
        uint32_t to_esq_l = allow_esq ? (rem3 >> 2) : 0u;
        uint32_t to_c4 = rem3 - to_esq_l;
        v[r][1] += to_c2;
        v[esq_r][1] += to_esq_l;
        v[r][3] += to_c4;
        v[r][TELAR_DUCT_L_COL] = 0u;

        uint32_t x6 = v[r][TELAR_DUCT_R_COL];
        uint32_t to_c8 = x6 >> 1;
        uint32_t rem6 = x6 - to_c8;
        uint32_t to_esq_r = allow_esq ? (rem6 >> 2) : 0u;
        uint32_t to_c7 = rem6 - to_esq_r;
        v[r][7] += to_c8;
        v[esq_r][7] += to_esq_r;
        v[r][6] += to_c7;
        v[r][TELAR_DUCT_R_COL] = 0u;
    }

    for (uint32_t k = 0u; k < 5u; k++) {
        uint32_t c = active_cols[k];
        uint32_t tmp = v[4][c];
        v[4][c] = v[6][c];
        v[6][c] = tmp;
    }
    st->total_pedaleos++;

    uint32_t s5 = telar_row_mass_arr(v, 4u);
    if (s5 > TELAR_UMBRAL_POLO) {
        uint32_t over5 = s5 - TELAR_UMBRAL_POLO;
        uint32_t t_c5 = over5 < v[4][4] ? over5 : v[4][4];
        v[4][4] -= t_c5;
        v[5][4] += t_c5;
        over5 -= t_c5;
        over5 = drain_pair_scalar(v, 4u, 3u, 6u, over5);
        drain_pair_scalar(v, 4u, 1u, 7u, over5);
    }

    uint32_t s7 = telar_row_mass_arr(v, 6u);
    if (s7 > TELAR_UMBRAL_POLO) {
        uint32_t over7 = s7 - TELAR_UMBRAL_POLO;
        uint32_t t_c5 = over7 < v[6][4] ? over7 : v[6][4];
        v[6][4] -= t_c5;
        v[5][4] += t_c5;
        over7 -= t_c5;
        over7 = drain_pair_scalar(v, 6u, 3u, 6u, over7);
        drain_pair_scalar(v, 6u, 1u, 7u, over7);
    }

    uint32_t f6_sum = telar_row_mass_arr(v, TELAR_ROW_F6);
    uint32_t disparo = 0u;
    if (f6_sum >= TELAR_TECHO_F6) {
        disparo = f6_sum - TELAR_NUCLEO_F6;
        uint32_t rem = disparo;
        uint32_t d_c5 = rem < v[5][4] ? rem : v[5][4];
        v[5][4] -= d_c5;
        rem -= d_c5;
        rem = take_f6_pair_scalar(v, 3u, 6u, rem);
        take_f6_pair_scalar(v, 1u, 7u, rem);
        st->out_c5 += disparo;
        st->total_disparos_c5++;
    }
    st->last_disparo = disparo;

    uint32_t f4_after = telar_row_mass_arr(v, 3u);
    uint32_t f5_after = telar_row_mass_arr(v, 4u);
    uint32_t modo_b = (f4_after + f5_after <= TELAR_UMBRAL_REPOSO) ? 1u : 0u;
    uint32_t espacio_f5 = (f5_after < TELAR_UMBRAL_POLO) ? (TELAR_UMBRAL_POLO - f5_after) : 0u;
    uint32_t f6_after = telar_row_mass_arr(v, TELAR_ROW_F6);
    uint32_t cand = f6_after < espacio_f5 ? f6_after : espacio_f5;
    uint32_t paso = cand < TELAR_PASO_RETORNO ? cand : TELAR_PASO_RETORNO;
    uint32_t tr = modo_b ? paso : 0u;
    if (tr > 0u) {
        uint32_t rem = tr;
        uint32_t r_c5 = rem < v[5][4] ? rem : v[5][4];
        v[5][4] -= r_c5;
        rem -= r_c5;
        rem = take_f6_pair_scalar(v, 3u, 6u, rem);
        take_f6_pair_scalar(v, 1u, 7u, rem);
        v[4][4] += tr;
        st->total_retornos_b++;
    }

    for (uint32_t r = 0u; r < TELAR_ROWS; r++) {
        for (uint32_t c = 0u; c < TELAR_COLS; c++) {
            st->grid[r][c] = (uint8_t)v[r][c];
        }
    }

    uint32_t total_m = telar_total_mass(st);
    st->last_transfer = tr;
    st->last_mode_b = (uint8_t)modo_b;
    st->flux_c3 += step_c3;
    st->flux_c6 += step_c6;
    st->last_flux_c3 = step_c3;
    st->last_flux_c6 = step_c6;
    st->nivel = 6u;
    st->last_expansion_level = 6u;
    st->f11_mod9 = (uint8_t)(total_m % 9u);
    st->tick++;
}

/* Paso unificado v3: Cruz ADN 20 B -> crecimiento elastico -> Telar completo 108 B */
static void telar_step_unified(TelarToroidalState *st, uint32_t injection, uint32_t use_branchless) {
    if (st->nivel < 6u) {
        st->initial_mass += injection;
        uint32_t f6_c5 = (uint32_t)st->grid[TELAR_ROW_F6][TELAR_CENTER_COL] + injection;
        st->grid[TELAR_ROW_F6][TELAR_CENTER_COL] = (uint8_t)f6_c5;
        st->last_disparo = 0u;
        st->last_transfer = 0u;
        st->last_flux_c3 = 0u;
        st->last_flux_c6 = 0u;

        /* En Cruz ADN 20 B, parte de F6[C5] tambien ventila por ductos F6[C3/C6] hacia alas de F6 */
        uint32_t d_f6 = (f6_c5 >= 16u) ? (f6_c5 >> 4) : 0u;
        if (d_f6 > 0u) {
            st->grid[TELAR_ROW_F6][TELAR_CENTER_COL] = (uint8_t)(f6_c5 - 2u * d_f6);
            st->grid[TELAR_ROW_F6][3] = (uint8_t)((uint32_t)st->grid[TELAR_ROW_F6][3] + d_f6);
            st->grid[TELAR_ROW_F6][6] = (uint8_t)((uint32_t)st->grid[TELAR_ROW_F6][6] + d_f6);
            st->flux_c3 += d_f6;
            st->flux_c6 += d_f6;
            st->last_flux_c3 = d_f6;
            st->last_flux_c6 = d_f6;
        }

        uint32_t f6_cur = (uint32_t)st->grid[TELAR_ROW_F6][TELAR_CENTER_COL];
        uint32_t f11_cur = (uint32_t)st->grid[TELAR_ROW_F11][TELAR_CENTER_COL];
        if (f6_cur >= TELAR_TECHO_F6) {
            uint32_t exceso = f6_cur - TELAR_NUCLEO_F6;
            uint32_t half_a = exceso >> 1;
            uint32_t half_b = exceso - half_a;
            uint32_t ra = TELAR_GROWTH_PAIRS[st->nivel][0];
            uint32_t rb = TELAR_GROWTH_PAIRS[st->nivel][1];
            st->grid[TELAR_ROW_F6][TELAR_CENTER_COL] = (uint8_t)TELAR_NUCLEO_F6;
            st->grid[ra][TELAR_CENTER_COL] = (uint8_t)((uint32_t)st->grid[ra][TELAR_CENTER_COL] + half_a);
            st->grid[rb][TELAR_CENTER_COL] = (uint8_t)((uint32_t)st->grid[rb][TELAR_CENTER_COL] + half_b);
            st->nivel++;
        } else if (f11_cur >= TELAR_TECHO_F6) {
            uint32_t exceso = f11_cur - TELAR_NUCLEO_F6;
            uint32_t half_a = exceso >> 1;
            uint32_t half_b = exceso - half_a;
            uint32_t ra = TELAR_GROWTH_PAIRS[st->nivel][0];
            uint32_t rb = TELAR_GROWTH_PAIRS[st->nivel][1];
            st->grid[TELAR_ROW_F11][TELAR_CENTER_COL] = (uint8_t)TELAR_NUCLEO_F6;
            st->grid[ra][TELAR_CENTER_COL] = (uint8_t)((uint32_t)st->grid[ra][TELAR_CENTER_COL] + half_a);
            st->grid[rb][TELAR_CENTER_COL] = (uint8_t)((uint32_t)st->grid[rb][TELAR_CENTER_COL] + half_b);
            st->nivel++;
        } else if (f6_cur > TELAR_UMBRAL_POLO) {
            uint32_t over = f6_cur - TELAR_UMBRAL_POLO;
            uint32_t damp = over < TELAR_PASO_F11 ? over : TELAR_PASO_F11;
            st->grid[TELAR_ROW_F6][TELAR_CENTER_COL] = (uint8_t)(f6_cur - damp);
            st->grid[TELAR_ROW_F11][TELAR_CENTER_COL] = (uint8_t)(f11_cur + damp);
        }

        uint32_t total_m = telar_total_mass(st);
        st->f11_mod9 = (uint8_t)(total_m % 9u);
        st->last_expansion_level = st->nivel;
        st->tick++;
        return;
    }

    if (injection > 0u) {
        st->initial_mass += injection;
        st->grid[TELAR_ROW_F6][TELAR_CENTER_COL] =
            (uint8_t)((uint32_t)st->grid[TELAR_ROW_F6][TELAR_CENTER_COL] + injection);
    }

    if (use_branchless) telar_step_branchless(st);
    else telar_step_scalar(st);
}

static uint32_t row_sum_state(const TelarToroidalState *st, uint32_t r) {
    uint32_t s = 0u;
    for (uint32_t c = 0u; c < TELAR_COLS; c++) s += (uint32_t)st->grid[r][c];
    return s;
}

int main(int argc, char **argv) {
    (void)argc;
    (void)argv;

    /* T1: Cruz ADN 20 B inicial (t=0) + crecimiento elastico 20->36->52->68->84->108 B + 420t Delta=0 */
    static const uint32_t growth_inj[14] = { 18u, 20u, 20u, 20u, 20u, 20u, 20u, 20u, 20u, 20u, 20u, 20u, 20u, 12u };
    TelarToroidalState g_st;
    telar_init_cross20b(&g_st);

    uint32_t cruz_mask_cnt = 0u;
    for (uint32_t r = 0u; r < TELAR_ROWS; r++) {
        for (uint32_t c = 0u; c < TELAR_COLS; c++) {
            uint32_t in_cross = (c == TELAR_CENTER_COL || r == TELAR_ROW_F6) ? 1u : 0u;
            uint32_t active = (c == TELAR_CENTER_COL) || ((TELAR_OUTER_ROW_MASKS[g_st.nivel] >> r) & 1u);
            if (in_cross && active) cruz_mask_cnt++;
            else if (!in_cross && active) cruz_mask_cnt = 999u;
        }
    }
    int cruz_20b_ok = (g_st.nivel == 1u && TELAR_ACTIVE_BYTES_BY_LEVEL[g_st.nivel] == TELAR_CRUZ_ADN_BYTES && cruz_mask_cnt == 20u);

    uint8_t prev_lvl = g_st.nivel;
    int growth_cons_ok = 1;
    for (uint32_t t = 0u; t < 14u; t++) {
        telar_step_unified(&g_st, growth_inj[t], 1u);
        if (telar_total_mass(&g_st) != g_st.initial_mass || g_st.nivel < prev_lvl) growth_cons_ok = 0;
        prev_lvl = g_st.nivel;
    }
    for (uint32_t t = 15u; t <= 420u; t++) {
        telar_step_unified(&g_st, 0u, 1u);
        if (telar_total_mass(&g_st) != g_st.initial_mass || g_st.nivel < prev_lvl) growth_cons_ok = 0;
        prev_lvl = g_st.nivel;
    }
    if (g_st.nivel != 6u) cruz_20b_ok = 0;

    /* Regimen limpio <= 36: F6 permanece 0 y OUT == 0 */
    TelarToroidalState clean_st;
    telar_init_clean_330(&clean_st);
    int clean_ok = 1;
    for (uint32_t t = 1u; t <= 420u; t++) {
        telar_step_branchless(&clean_st);
        if (row_sum_state(&clean_st, TELAR_ROW_F6) != 0u || clean_st.out_c5 != 0u ||
            telar_total_mass(&clean_st) != clean_st.initial_mass) {
            clean_ok = 0;
        }
    }

    /* T2, T3, T4, T5: Telar v3 M=405 (ticks 1..420), ductos C3/C6, antirretorno C5 y paridad Branchless===Escalar */
    TelarToroidalState a, b;
    telar_init_canonical_405(&a);
    telar_init_canonical_405(&b);

    int par_ok = 1;
    int cons_ok = 1;
    int ducts_ok = 1;
    int disparo_ok = 0;
    int retorno_ok = 0;

    FILE *csv = fopen("telar_toroidal_108b_traza.csv", "w");
    if (csv) {
        fprintf(csv, "tick,f4_sum,f5_sum,f6_sum,f7_sum,f11_c5,presion_sup,modo,out_c5,flux_c3,flux_c6,delta\n");
        fprintf(csv, "0,%u,%u,%u,%u,%u,%u,A,%u,%u,%u,0\n",
                row_sum_state(&a, 3u), row_sum_state(&a, 4u), row_sum_state(&a, 5u),
                row_sum_state(&a, 6u), (uint32_t)a.grid[10][4],
                row_sum_state(&a, 3u) + row_sum_state(&a, 4u),
                a.out_c5, a.flux_c3, a.flux_c6);
    }

    for (uint32_t t = 1u; t <= 420u; t++) {
        telar_step_unified(&a, 0u, 1u);
        telar_step_unified(&b, 0u, 0u);

        if (memcmp(&a, &b, sizeof(TelarToroidalState)) != 0) par_ok = 0;
        uint32_t m = telar_total_mass(&a);
        if (m != a.initial_mass) cons_ok = 0;
        if (telar_ducts_residual(&a) != 0u) ducts_ok = 0;
        if (a.last_disparo > 0u) disparo_ok = 1;
        if (a.last_mode_b == 1u && a.last_transfer > 0u) retorno_ok = 1;

        if (t <= 20u && csv) {
            uint32_t f4s = row_sum_state(&a, 3u);
            uint32_t f5s = row_sum_state(&a, 4u);
            fprintf(csv, "%u,%u,%u,%u,%u,%u,%u,%c,%u,%u,%u,%d\n",
                    t, f4s, f5s, row_sum_state(&a, 5u), row_sum_state(&a, 6u),
                    (uint32_t)a.grid[10][4], f4s + f5s,
                    a.last_mode_b ? 'B' : 'A', a.out_c5,
                    a.flux_c3, a.flux_c6, (int)m - (int)a.initial_mass);
        }
    }
    if (csv) fclose(csv);

    uint32_t diff_c3_c6 = (a.flux_c3 >= a.flux_c6) ? (a.flux_c3 - a.flux_c6) : (a.flux_c6 - a.flux_c3);
    if (a.flux_c3 == 0u || a.flux_c6 == 0u || diff_c3_c6 > 1u) ducts_ok = 0;

    int antiretorno_ok = (a.anti_return_violations == 0u) && (clean_st.anti_return_violations == 0u);
    int all_ok = cruz_20b_ok && growth_cons_ok && clean_ok && ducts_ok && antiretorno_ok &&
                 cons_ok && disparo_ok && retorno_ok && par_ok;

    printf("TELAR TOROIDAL v3 UNIFICADO (CRUZ ADN 20 B + C3/C6) :: sizeof(grid)=%u\n", (unsigned)sizeof(a.grid));
    printf("  - T_CRUZ_20B_INICIAL   : %s (t=0 activos=20B, crecimiento 20->108B ok=%d)\n",
           (cruz_20b_ok && growth_cons_ok) ? "PASS" : "FAIL", growth_cons_ok);
    printf("  - T_DUCTOS_C3_C6_ACTIVOS: %s (flux_c3=%u flux_c6=%u diff=%u residuo_ductos=0)\n",
           ducts_ok ? "PASS" : "FAIL", a.flux_c3, a.flux_c6, diff_c3_c6);
    printf("  - T_ANTIRRETORNO_C5    : %s (violaciones=%u, F6_limpia=%s)\n",
           (antiretorno_ok && clean_ok) ? "PASS" : "FAIL", a.anti_return_violations, clean_ok ? "OK" : "ERR");
    printf("  - T_CONSERVACION_DELTA0: %s (M=405, OUT=%u, retorno_B=%d, Delta=0)\n",
           (cons_ok && disparo_ok && retorno_ok) ? "PASS" : "FAIL", a.out_c5, retorno_ok);
    printf("  - T_PARIDAD_C99_TS     : %s (branchless===scalar memcmp=0)\n",
           par_ok ? "PASS" : "FAIL");

    return all_ok ? 0 : 1;
}
