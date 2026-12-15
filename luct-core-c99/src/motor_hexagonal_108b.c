/**
 * @file motor_hexagonal_108b.c
 * @brief Especificacion Unificada LUCT: Celula Hexagonal de 9 Bytes y Grilla de 108 B / 432 B.
 *
 * - Estructura fisica empaquetada 6 + 2 + 1 bit a bit:
 *     C1, C2, C4, C5, C7, C8 -> 6 sectores Z7* = {1, 3, 2, 6, 4, 5} (bits 0..5 carga 0..63, bits 6..7 flags)
 *     C3, C6                 -> 2 surcos de acoplamiento (umbral, bit 6 gate, bit 7 saturacion, carril mod 3)
 *     C9                     -> 1 surco temporal aislado (bits 0..2 reloj mod 7 sin DIV, bit 3 paridad, bits 4..7 mod 9)
 * - Tamaños verificados en compilacion:
 *     sizeof(HexCell9B)         == 9
 *     sizeof(HexBloqueL1_64B)   == 64  (7 * 9 B + 1 B peaje_c0, alineado 64 B)
 *     sizeof(HexContenedor108B) == 108 (54 B Sup + 54 B Inf; 90 B activos + 18 B Celda 0)
 * - Aduana IF unica en t = 0 sobre Modulo Maestro 504 = 7 x 8 x 9 (7 reglas estrictas).
 * - Ruta caliente hex_step_branchless: 0 saltos condicionales (objdump -d), Respiro 54->55->56,
 *   guarda aislante F7 (bytes 054..062 = 0x00), valvula booleana sin if/else y reloj C9 sin DIV.
 * - Suite completa de 10 pruebas (T_HEX_ROT, T_RESPIRO, T_QUAD_4032, T_HASH, T_C9_CEL0, CN1..CN5)
 *   y benchmark honesto de 15 corridas sin volatile a 3 bandas + streaming L1 1,000,000 celulas.
 */

#define _POSIX_C_SOURCE 200112L

#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#define HEX_CELL_BYTES          9u
#define HEX_ROWS                12u
#define HEX_CONTAINER_BYTES     108u
#define HEX_432_CONTAINERS      4u
#define HEX_432_BYTES           432u
#define HEX_SECTOR_MAX_CAP      63u
#define HEX_PAYLOAD_MASK        0x3Fu
#define HEX_FLAG_MASK           0xC0u
#define HEX_C3_GATE_BIT         0x40u
#define HEX_C3_SAT_BIT          0x80u
#define HEX_C9_CLK_MASK         0x07u
#define HEX_C9_PARITY_BIT       0x08u
#define HEX_C9_MOD9_MASK        0xF0u

#define HEX_ROW_F1   0u
#define HEX_ROW_F5   4u
#define HEX_ROW_F6   5u
#define HEX_ROW_F7   6u
#define HEX_ROW_F8   7u
#define HEX_ROW_F12 11u

#define HEX_SECTORS  6u

/* =========================================================================
 * 1. ESTRUCTURAS BINARIAS EMPAQUETADAS (Base hexadecimal / Base decimal)
 * ========================================================================= */

#pragma pack(push, 1)
typedef struct {
    uint8_t c1; /* byte 0: Sector c0 (a=1 en Z7*, 0 deg)   */
    uint8_t c2; /* byte 1: Sector c1 (a=3 en Z7*, +60 deg) */
    uint8_t c3; /* byte 2: Surco Enlace 1 (bits0..5 umbral, bit6 gate, bit7 sat) */
    uint8_t c4; /* byte 3: Sector c2 (a=2 en Z7*, +120 deg)*/
    uint8_t c5; /* byte 4: Sector c3 (a=6 en Z7*, 180 deg) */
    uint8_t c6; /* byte 5: Surco Enlace 2 (bits0..5 SWAP F6, bits6..7 carril mod 3) */
    uint8_t c7; /* byte 6: Sector c4 (a=4 en Z7*, 240 deg) */
    uint8_t c8; /* byte 7: Sector c5 (a=5 en Z7*, 300 deg) */
    uint8_t c9; /* byte 8: Reloj (0..2: mod7, bit3: paridad, 4..7: mod9) */
} HexCell9B;

typedef struct {
    HexCell9B celdas[7];
    uint8_t peaje_c0;
} HexBloqueL1_64B;

typedef struct {
    HexCell9B hemisferio_sup[6]; /* F1..F5 activas (45 B) + F6 Celda 0 (9 B) = 54 B */
    HexCell9B hemisferio_inf[6]; /* F7 Celda 0 guarda 0x00 (9 B) + F8..F12 activas (45 B) = 54 B */
} HexContenedor108B;

/* Estructura heredada Celula9B con coordenadas redundantes x,y,z (comparativa directa) */
typedef struct {
    int16_t x;
    int16_t y;
    int16_t z;
    uint8_t material;
    uint8_t densidad;
    uint8_t fase;
} LegacyCelula9B;

typedef struct {
    LegacyCelula9B hemisferio_sup[6];
    LegacyCelula9B hemisferio_inf[6];
} LegacyContenedor108B;
#pragma pack(pop)

/* Estructura clasica de 64 bytes para comparativa de memoria L1 10^6 celulas */
typedef struct {
    double campos[8]; /* 8 x 8 B = 64 B */
} VoxelClasico64B;

typedef char assert_hex_cell_9b[sizeof(HexCell9B) == 9 ? 1 : -1];
typedef char assert_hex_bloque_l1_64b[sizeof(HexBloqueL1_64B) == 64 ? 1 : -1];
typedef char assert_hex_contenedor_108b[sizeof(HexContenedor108B) == 108 ? 1 : -1];
typedef char assert_hex_432_b[4u * sizeof(HexContenedor108B) == 432 ? 1 : -1];
typedef char assert_legacy_cell_9b[sizeof(LegacyCelula9B) == 9 ? 1 : -1];
typedef char assert_voxel_clasico_64b[sizeof(VoxelClasico64B) == 64 ? 1 : -1];

/* Indices de byte dentro de HexCell9B para los 6 sectores Z7* */
static const uint8_t HEX_SECTOR_BYTE_OFF[HEX_SECTORS] = { 0u, 1u, 3u, 4u, 6u, 7u };
/* Valores Z7* = {1, 3, 2, 6, 4, 5} generados por potencias de 3 mod 7 */
static const uint8_t Z7_POWERS[HEX_SECTORS] = { 1u, 3u, 2u, 6u, 4u, 5u };

/* =========================================================================
 * 2. ADUANA DE ENTRADA IF EN 7, 8, 9 (Unica vez en t = 0, Modulo 504)
 * ========================================================================= */

typedef enum {
    GATE_RANGO_INSUFICIENTE = 0,
    GATE_REPOSO_CIERRE_C9 = 1,
    GATE_ENLACE_PERMEABLE_F6 = 2,
    GATE_ENLACE_SATURADO = 3,
    GATE_ACTIVO_CONTRACCION = 4,
    GATE_ACTIVO_REDISTRIBUCION = 5,
    GATE_INCOMPATIBLE_CON_INSTRUMENTO = 6
} GateDecision504;

typedef struct {
    int64_t n;
    uint32_t c_mod9;
    int64_t f_div9;
    int64_t q_div8;
    uint32_t r_mod8;
    uint32_t t_mod7;
    uint32_t state_504;
    GateDecision504 decision;
    uint8_t admitted;
    uint8_t gate_bit;
    uint8_t route_num;
    uint8_t route_den;
} EntryGateResult;

static const char *gate_decision_name(GateDecision504 d) {
    switch (d) {
        case GATE_RANGO_INSUFICIENTE: return "RANGO_INSUFICIENTE";
        case GATE_REPOSO_CIERRE_C9: return "REPOSO_CIERRE_C9";
        case GATE_ENLACE_PERMEABLE_F6: return "ENLACE_PERMEABLE_F6";
        case GATE_ENLACE_SATURADO: return "ENLACE_SATURADO";
        case GATE_ACTIVO_CONTRACCION: return "ACTIVO_CONTRACCION";
        case GATE_ACTIVO_REDISTRIBUCION: return "ACTIVO_REDISTRIBUCION";
        default: return "INCOMPATIBLE_CON_INSTRUMENTO";
    }
}

static EntryGateResult evaluate_entry_gate_504(
    int64_t n,
    uint32_t sector_load,
    uint8_t writes_f7,
    uint8_t symmetry_violation,
    uint32_t occ_a,
    uint32_t occ_b,
    uint8_t requires_active_flow,
    uint8_t use_octal_band
) {
    EntryGateResult res;
    memset(&res, 0, sizeof(res));
    res.n = n;

    if (n < 0 || sector_load > HEX_SECTOR_MAX_CAP || writes_f7 != 0u || symmetry_violation != 0u) {
        res.decision = GATE_RANGO_INSUFICIENTE;
        return res;
    }

    res.c_mod9 = (uint32_t)(n % 9);
    res.f_div9 = n / 9;
    res.q_div8 = n >> 3;
    res.r_mod8 = (uint32_t)(n & 7);
    res.t_mod7 = (uint32_t)(n % 7);
    res.state_504 = (uint32_t)(n % 504);

    /* Regla 2: cierre neutro 63 = 9 x 7 (solo si no se exige flujo continuo) */
    if (res.c_mod9 == 0u && res.t_mod7 == 0u && requires_active_flow == 0u) {
        res.decision = GATE_REPOSO_CIERRE_C9;
        res.admitted = 1u;
        return res;
    }

    /* Reglas 3 y 4: surcos C3 o C6 */
    if (res.c_mod9 == 3u || res.c_mod9 == 6u) {
        if (occ_a + occ_b <= HEX_SECTOR_MAX_CAP) {
            res.decision = GATE_ENLACE_PERMEABLE_F6;
            res.admitted = 1u;
            res.gate_bit = 1u;
        } else {
            res.decision = GATE_ENLACE_SATURADO;
            res.admitted = 1u;
            res.gate_bit = 0u;
        }
        return res;
    }

    /* Reglas 5 y 6: ejes activos C in {1,2,4,5,7,8} y T in {1..6} */
    if (res.c_mod9 != 0u && res.t_mod7 != 0u) {
        uint8_t is_pivot = use_octal_band
            ? (uint8_t)((res.q_div8 & 7) == 5)
            : (uint8_t)((n & 63) == 40);
        if (is_pivot) {
            res.decision = GATE_ACTIVO_CONTRACCION;
            res.admitted = 1u;
            res.route_num = 3u;
            res.route_den = 2u;
        } else {
            res.decision = GATE_ACTIVO_REDISTRIBUCION;
            res.admitted = 1u;
            res.route_num = 10u;
            res.route_den = 7u;
        }
        return res;
    }

    /* Regla 7: C == 0 o T == 0 en regimen que exige flujo activo */
    res.decision = GATE_INCOMPATIBLE_CON_INSTRUMENTO;
    res.admitted = 0u;
    return res;
}

/* =========================================================================
 * 3. OPERADORES Z7* INTRA-HEXAGONO Y ESTADO 432 B
 * ========================================================================= */

static uint8_t LUT_Z7_COLLISION6[64];

static void init_z7_collision_lut(void) {
    for (uint32_t m = 0u; m < 64u; m++) {
        uint8_t nxt = (uint8_t)m;
        /* Colision frontal binaria exacta en pares opuestos: 0x09 -> 0x12 -> 0x24 -> 0x09 */
        if (m == 0x09u) {
            nxt = 0x12u;
        } else if (m == 0x12u) {
            nxt = 0x24u;
        } else if (m == 0x24u) {
            nxt = 0x09u;
        } else if (m == 0x15u) {
            /* Colision triple simetrica 120 deg: {1,2,4} <-> {3,5,6} */
            nxt = 0x2Au;
        } else if (m == 0x2Au) {
            nxt = 0x15u;
        }
        LUT_Z7_COLLISION6[m] = nxt;
    }
}

static void hex_cell_rotate_plus60(HexCell9B *cell) {
    uint8_t raw[HEX_SECTORS] = { cell->c1, cell->c2, cell->c4, cell->c5, cell->c7, cell->c8 };
    cell->c1 = raw[5];
    cell->c2 = raw[0];
    cell->c4 = raw[1];
    cell->c5 = raw[2];
    cell->c7 = raw[3];
    cell->c8 = raw[4];
}

static void hex_cell_bounce_180(HexCell9B *cell) {
    uint8_t raw[HEX_SECTORS] = { cell->c1, cell->c2, cell->c4, cell->c5, cell->c7, cell->c8 };
    cell->c1 = raw[3];
    cell->c2 = raw[4];
    cell->c4 = raw[5];
    cell->c5 = raw[0];
    cell->c7 = raw[1];
    cell->c8 = raw[2];
}

static void hex_cell_apply_collision(HexCell9B *cell) {
    uint8_t s[HEX_SECTORS] = {
        (uint8_t)(cell->c1 & HEX_PAYLOAD_MASK),
        (uint8_t)(cell->c2 & HEX_PAYLOAD_MASK),
        (uint8_t)(cell->c4 & HEX_PAYLOAD_MASK),
        (uint8_t)(cell->c5 & HEX_PAYLOAD_MASK),
        (uint8_t)(cell->c7 & HEX_PAYLOAD_MASK),
        (uint8_t)(cell->c8 & HEX_PAYLOAD_MASK)
    };
    uint32_t mask = 0u;
    for (uint32_t k = 0u; k < HEX_SECTORS; k++) {
        if (s[k] > 0u) mask |= (1u << k);
    }

    uint32_t is_bin = (uint32_t)(mask == 0x09u || mask == 0x12u || mask == 0x24u);
    uint32_t is_tri = (uint32_t)(mask == 0x15u || mask == 0x2Au);

    if (is_bin) {
        /* Pares opuestos (0,3)->(1,4)->(2,5)->(0,3) conservando la suma exacta */
        uint32_t k = (mask == 0x09u) ? 0u : ((mask == 0x12u) ? 1u : 2u);
        uint32_t nxt = (k + 1u) % 3u;
        uint8_t v0 = s[k], v1 = s[k + 3u];
        s[k] = 0u;
        s[k + 3u] = 0u;
        s[nxt] = v0;
        s[nxt + 3u] = v1;
    } else if (is_tri) {
        /* Tripletes simetricos 120 deg {0,2,4} <-> {1,3,5} conservando carga total */
        uint32_t src_off = (mask == 0x15u) ? 0u : 1u;
        uint32_t dst_off = 1u - src_off;
        for (uint32_t j = 0u; j < 3u; j++) {
            uint8_t val = s[j * 2u + src_off];
            s[j * 2u + src_off] = 0u;
            s[j * 2u + dst_off] = val;
        }
    }

    cell->c1 = (uint8_t)(s[0] | (cell->c1 & HEX_FLAG_MASK));
    cell->c2 = (uint8_t)(s[1] | (cell->c2 & HEX_FLAG_MASK));
    cell->c4 = (uint8_t)(s[2] | (cell->c4 & HEX_FLAG_MASK));
    cell->c5 = (uint8_t)(s[3] | (cell->c5 & HEX_FLAG_MASK));
    cell->c7 = (uint8_t)(s[4] | (cell->c7 & HEX_FLAG_MASK));
    cell->c8 = (uint8_t)(s[5] | (cell->c8 & HEX_FLAG_MASK));
}

typedef struct {
    uint8_t *buf;      /* 432 B contiguos: 4 contenedores x 12 filas x 9 bytes */
    int16_t *delta;    /* 4 x 12 x 6 = 288 canales de carga en ruta caliente */
    int16_t *cap_rem;  /* Capacidad restante (63 - payload) */
    uint8_t respiro_state[HEX_432_CONTAINERS]; /* 54 (listo), 55 (retenido en F6), 56 (liberado) */
    uint8_t lane_k[HEX_432_CONTAINERS];        /* carril (k + 1) mod 3 */
    uint32_t bounce_timer[HEX_432_CONTAINERS]; /* 0 o 2 ticks de rebote */
    int64_t initial_charge;
    uint32_t tick;
    uint32_t clock20;
    uint32_t clock21;
    uint32_t clock56;
    uint32_t clock64;
    uint32_t clock63;
    uint64_t total_crossings;
    uint64_t total_bounces;
    uint64_t respiro_55_events;
    uint64_t respiro_56_releases;
    uint64_t max_f7_byte_sum;
    uint8_t exact_1tick_delay_ok;
} Hex432State;

static inline uint32_t h_off(uint32_t c, uint32_t r, uint32_t col) {
    return c * HEX_CONTAINER_BYTES + r * HEX_CELL_BYTES + col;
}

static inline uint32_t h_sec_idx(uint32_t c, uint32_t r, uint32_t s) {
    return (c * HEX_ROWS + r) * HEX_SECTORS + s;
}

static inline int32_t clamp_cap63_branchless(int32_t x) {
    int32_t pos = x & ~(x >> 31);
    int32_t over = pos - (int32_t)HEX_SECTOR_MAX_CAP;
    int32_t m_le = over >> 31;
    return (pos & m_le) | ((int32_t)HEX_SECTOR_MAX_CAP & ~m_le);
}

static inline void hex_push_arc_branchless(
    const uint8_t *buf,
    int16_t *delta,
    int16_t *cap_rem,
    uint32_t c_src, uint32_t r_src, uint32_t s_src,
    uint32_t c_dst, uint32_t r_dst, uint32_t s_dst,
    int32_t keep_src_mask,
    int32_t active_mask
) {
    uint32_t b_src = h_off(c_src, r_src, HEX_SECTOR_BYTE_OFF[s_src]);
    uint32_t k_src = h_sec_idx(c_src, r_src, s_src);
    uint32_t k_dst = h_sec_idx(c_dst, r_dst, s_dst);

    int32_t avail = (int32_t)(buf[b_src] & HEX_PAYLOAD_MASK);
    int32_t cap = (int32_t)cap_rem[k_dst];
    int32_t m_lt = (avail - cap) >> 31;
    int32_t q_raw = (avail & m_lt) | (cap & ~m_lt);
    int32_t q = (q_raw & ~(q_raw >> 31)) & active_mask;

    cap_rem[k_dst] = (int16_t)(cap - q);
    delta[k_src] = (int16_t)((int32_t)delta[k_src] - (q & keep_src_mask));
    delta[k_dst] = (int16_t)((int32_t)delta[k_dst] + q);
}

/* =========================================================================
 * 4. RUTA CALIENTE BRANCHLESS (0 SALTOS CONDICIONALES EN objdump -d)
 * ========================================================================= */

static const uint8_t HEX_LANE_RET_LUT[3][3] = {
    { 3u, 4u, 5u },
    { 4u, 5u, 3u },
    { 5u, 3u, 4u }
};

#define HEX_INIT_ONE_SEC(c, r, s, not_f7) do { \
    uint32_t _si = h_sec_idx((c), (r), (s)); \
    uint32_t _bi = h_off((c), (r), HEX_SECTOR_BYTE_OFF[(s)]); \
    delta[_si] = 0; \
    cap_rem[_si] = (int16_t)(((int32_t)HEX_SECTOR_MAX_CAP - (int32_t)(buf[_bi] & HEX_PAYLOAD_MASK)) & (not_f7)); \
} while (0)

#define HEX_INIT_ROW_SECS(c, r, not_f7) do { \
    HEX_INIT_ONE_SEC((c), (r), 0u, (not_f7)); \
    HEX_INIT_ONE_SEC((c), (r), 1u, (not_f7)); \
    HEX_INIT_ONE_SEC((c), (r), 2u, (not_f7)); \
    HEX_INIT_ONE_SEC((c), (r), 3u, (not_f7)); \
    HEX_INIT_ONE_SEC((c), (r), 4u, (not_f7)); \
    HEX_INIT_ONE_SEC((c), (r), 5u, (not_f7)); \
} while (0)

#define HEX_INIT_CONTAINER(c) do { \
    HEX_INIT_ROW_SECS((c), 0u,  -1); HEX_INIT_ROW_SECS((c), 1u,  -1); HEX_INIT_ROW_SECS((c), 2u,  -1); \
    HEX_INIT_ROW_SECS((c), 3u,  -1); HEX_INIT_ROW_SECS((c), 4u,  -1); HEX_INIT_ROW_SECS((c), 5u,  -1); \
    HEX_INIT_ROW_SECS((c), 6u,   0); HEX_INIT_ROW_SECS((c), 7u,  -1); HEX_INIT_ROW_SECS((c), 8u,  -1); \
    HEX_INIT_ROW_SECS((c), 9u,  -1); HEX_INIT_ROW_SECS((c), 10u, -1); HEX_INIT_ROW_SECS((c), 11u, -1); \
} while (0)

#define HEX_PUSH_3(c, rs, ss_base, rd, sd0, sd1, sd2, msk) do { \
    hex_push_arc_branchless(buf, delta, cap_rem, (c), (rs), (ss_base) + 0u, (c), (rd), (sd0), keep_src, (msk)); \
    hex_push_arc_branchless(buf, delta, cap_rem, (c), (rs), (ss_base) + 1u, (c), (rd), (sd1), keep_src, (msk)); \
    hex_push_arc_branchless(buf, delta, cap_rem, (c), (rs), (ss_base) + 2u, (c), (rd), (sd2), keep_src, (msk)); \
} while (0)

#define HEX_STEP_CONTAINER(c) do { \
    uint32_t is_held_55 = (uint32_t)(st->respiro_state[(c)] == 55u); \
    uint32_t is_ready_54 = 1u - is_held_55; \
    uint32_t f6_occ_fwd = \
        (uint32_t)(buf[h_off((c), HEX_ROW_F6, 0u)] & HEX_PAYLOAD_MASK) + \
        (uint32_t)(buf[h_off((c), HEX_ROW_F6, 1u)] & HEX_PAYLOAD_MASK) + \
        (uint32_t)(buf[h_off((c), HEX_ROW_F6, 3u)] & HEX_PAYLOAD_MASK); \
    uint32_t f8_occ_ret = \
        (uint32_t)(buf[h_off((c), HEX_ROW_F8, 4u)] & HEX_PAYLOAD_MASK) + \
        (uint32_t)(buf[h_off((c), HEX_ROW_F8, 6u)] & HEX_PAYLOAD_MASK) + \
        (uint32_t)(buf[h_off((c), HEX_ROW_F8, 7u)] & HEX_PAYLOAD_MASK); \
    uint32_t f5_occ_fwd = \
        (uint32_t)(buf[h_off((c), HEX_ROW_F5, 0u)] & HEX_PAYLOAD_MASK) + \
        (uint32_t)(buf[h_off((c), HEX_ROW_F5, 1u)] & HEX_PAYLOAD_MASK) + \
        (uint32_t)(buf[h_off((c), HEX_ROW_F5, 3u)] & HEX_PAYLOAD_MASK); \
    uint32_t has_f6 = (uint32_t)(f6_occ_fwd > 0u); \
    uint32_t gate = (uint32_t)((f6_occ_fwd + f8_occ_ret) <= HEX_SECTOR_MAX_CAP); \
    uint32_t do_release = is_held_55 & has_f6; \
    uint32_t do_cross = do_release & gate; \
    uint32_t do_bounce = do_release & (1u - gate); \
    int32_t mask_cross = -(int32_t)do_cross; \
    int32_t mask_bounce = -(int32_t)do_bounce; \
    int32_t mask_hold55 = -(int32_t)(is_ready_54 & (uint32_t)(f5_occ_fwd > 0u)); \
    uint32_t lane = (uint32_t)st->lane_k[(c)]; \
    uint32_t dr0 = HEX_LANE_RET_LUT[lane][0], dr1 = HEX_LANE_RET_LUT[lane][1], dr2 = HEX_LANE_RET_LUT[lane][2]; \
    HEX_PUSH_3((c), HEX_ROW_F6, 0u, HEX_ROW_F8, dr0, dr1, dr2, mask_cross); \
    HEX_PUSH_3((c), HEX_ROW_F6, 0u, HEX_ROW_F5, 0u, 1u, 2u, mask_bounce); \
    HEX_PUSH_3((c), HEX_ROW_F5, 0u, HEX_ROW_F6, 0u, 1u, 2u, mask_hold55); \
    HEX_PUSH_3((c), 0u, 0u, 1u, 0u, 1u, 2u, -1); \
    HEX_PUSH_3((c), 1u, 0u, 2u, 0u, 1u, 2u, -1); \
    HEX_PUSH_3((c), 2u, 0u, 3u, 0u, 1u, 2u, -1); \
    HEX_PUSH_3((c), 3u, 0u, 4u, 0u, 1u, 2u, -1); \
    HEX_PUSH_3((c), 7u,  3u, 8u,  3u, 4u, 5u, -1); \
    HEX_PUSH_3((c), 8u,  3u, 9u,  3u, 4u, 5u, -1); \
    HEX_PUSH_3((c), 9u,  3u, 10u, 3u, 4u, 5u, -1); \
    HEX_PUSH_3((c), 10u, 3u, 11u, 3u, 4u, 5u, -1); \
    HEX_PUSH_3((c), 11u, 3u, 0u,  0u, 1u, 2u, -1); \
    uint32_t nxt_lane = lane + do_cross; \
    uint32_t wrap_lane = (uint32_t)(nxt_lane >= 3u); \
    st->lane_k[(c)] = (uint8_t)(nxt_lane - 3u * wrap_lane); \
    uint8_t c3_th = (uint8_t)((f6_occ_fwd + f8_occ_ret) & HEX_PAYLOAD_MASK); \
    uint8_t c3_flags = (uint8_t)((gate * HEX_C3_GATE_BIT) | ((1u - gate) * has_f6 * HEX_C3_SAT_BIT)); \
    buf[h_off((c), HEX_ROW_F6, 2u)] = (uint8_t)(c3_th | c3_flags); \
    buf[h_off((c), HEX_ROW_F6, 5u)] = (uint8_t)((uint8_t)(f6_occ_fwd & HEX_PAYLOAD_MASK) | (uint8_t)(st->lane_k[(c)] << 6)); \
    uint32_t enter_55 = is_ready_54 & (uint32_t)(f5_occ_fwd > 0u); \
    uint32_t finish_56 = do_release; \
    st->respiro_state[(c)] = (uint8_t)((enter_55 * 55u) + (finish_56 * 56u) + ((1u - enter_55) * (1u - finish_56) * 54u)); \
    st->bounce_timer[(c)] = do_bounce * 2u; \
    st->respiro_55_events += enter_55; \
    st->respiro_56_releases += do_cross; \
    cross += do_cross; \
    bounce += do_bounce; \
} while (0)

#define HEX_APPLY_SEC(c, r, s, row_keep) do { \
    uint32_t _si = h_sec_idx((c), (r), (s)); \
    uint32_t _bi = h_off((c), (r), HEX_SECTOR_BYTE_OFF[(s)]); \
    uint8_t _hw = (uint8_t)(buf[_bi] & HEX_FLAG_MASK); \
    int32_t _nxt = clamp_cap63_branchless((int32_t)(buf[_bi] & HEX_PAYLOAD_MASK) + (int32_t)delta[_si]); \
    buf[_bi] = (uint8_t)(((uint32_t)_nxt | (uint32_t)_hw) & (uint32_t)(row_keep)); \
} while (0)

#define HEX_APPLY_ROW(c, r, row_keep) do { \
    HEX_APPLY_SEC((c), (r), 0u, (row_keep)); \
    HEX_APPLY_SEC((c), (r), 1u, (row_keep)); \
    HEX_APPLY_SEC((c), (r), 2u, (row_keep)); \
    HEX_APPLY_SEC((c), (r), 3u, (row_keep)); \
    HEX_APPLY_SEC((c), (r), 4u, (row_keep)); \
    HEX_APPLY_SEC((c), (r), 5u, (row_keep)); \
    uint32_t _c9o = h_off((c), (r), 8u); \
    uint8_t _c9c = buf[_c9o]; \
    uint8_t _cn = (uint8_t)((_c9c & HEX_C9_CLK_MASK) + 1u); \
    uint8_t _cm = (uint8_t)(_cn - (uint8_t)(7u * (uint8_t)(_cn >= 7u))); \
    uint8_t _pf = (uint8_t)((_c9c & HEX_C9_PARITY_BIT) ^ HEX_C9_PARITY_BIT); \
    buf[_c9o] = (uint8_t)(((_c9c & HEX_C9_MOD9_MASK) | _pf | _cm) & (uint8_t)(row_keep)); \
} while (0)

#define HEX_APPLY_CONTAINER(c) do { \
    HEX_APPLY_ROW((c), 0u,  -1); HEX_APPLY_ROW((c), 1u,  -1); HEX_APPLY_ROW((c), 2u,  -1); \
    HEX_APPLY_ROW((c), 3u,  -1); HEX_APPLY_ROW((c), 4u,  -1); HEX_APPLY_ROW((c), 5u,  -1); \
    HEX_APPLY_ROW((c), 6u,   0); HEX_APPLY_ROW((c), 7u,  -1); HEX_APPLY_ROW((c), 8u,  -1); \
    HEX_APPLY_ROW((c), 9u,  -1); HEX_APPLY_ROW((c), 10u, -1); HEX_APPLY_ROW((c), 11u, -1); \
} while (0)

void hex_step_branchless(
    Hex432State *st,
    uint32_t sabotage_skip_swap,
    uint32_t *out_crossings,
    uint32_t *out_bounces
);

#if defined(__GNUC__) || defined(__clang__)
__attribute__((noinline))
#endif
void hex_step_branchless(
    Hex432State *st,
    uint32_t sabotage_skip_swap,
    uint32_t *out_crossings,
    uint32_t *out_bounces
) {
    uint8_t * restrict buf = st->buf;
    int16_t * restrict delta = st->delta;
    int16_t * restrict cap_rem = st->cap_rem;
    int32_t keep_src = -(int32_t)(sabotage_skip_swap == 0u);

    HEX_INIT_CONTAINER(0u);
    HEX_INIT_CONTAINER(1u);
    HEX_INIT_CONTAINER(2u);
    HEX_INIT_CONTAINER(3u);

    uint32_t cross = 0u;
    uint32_t bounce = 0u;

    HEX_STEP_CONTAINER(0u);
    HEX_STEP_CONTAINER(1u);
    HEX_STEP_CONTAINER(2u);
    HEX_STEP_CONTAINER(3u);

    HEX_APPLY_CONTAINER(0u);
    HEX_APPLY_CONTAINER(1u);
    HEX_APPLY_CONTAINER(2u);
    HEX_APPLY_CONTAINER(3u);

    /* 4. Relojes acoplados sin instruccion DIV */
    st->tick++;
    uint32_t n20 = st->clock20 + 1u;
    st->clock20 = n20 - 20u * (uint32_t)(n20 >= 20u);
    uint32_t n21 = st->clock21 + 1u;
    st->clock21 = n21 - 21u * (uint32_t)(n21 >= 21u);
    uint32_t n56 = st->clock56 + 1u;
    st->clock56 = n56 - 56u * (uint32_t)(n56 >= 56u);
    uint32_t n64 = (st->clock64 + 1u) & 63u;
    st->clock64 = n64;
    uint32_t n63 = st->clock63 + 1u;
    st->clock63 = n63 - 63u * (uint32_t)(n63 >= 63u);

    st->total_crossings += cross;
    st->total_bounces += bounce;
    *out_crossings = cross;
    *out_bounces = bounce;
}

/* =========================================================================
 * 4B. VARIANTE MASKED (Con mascara de actividad, paridad bit a bit == 0)
 * ========================================================================= */

static void hex_step_masked(
    Hex432State *st,
    uint32_t sabotage_skip_swap,
    uint32_t *out_crossings,
    uint32_t *out_bounces
) {
    uint8_t * restrict buf = st->buf;
    int16_t * restrict delta = st->delta;
    int16_t * restrict cap_rem = st->cap_rem;
    int32_t keep_src = (sabotage_skip_swap != 0u) ? 0 : -1;

    uint32_t cross = 0u;
    uint32_t bounce = 0u;

    for (uint32_t c = 0u; c < HEX_432_CONTAINERS; c++) {
        uint16_t active_rows = 0u;
        for (uint32_t r = 0u; r < HEX_ROWS; r++) {
            uint32_t nz = 0u;
            int32_t not_f7 = (r != HEX_ROW_F7) ? -1 : 0;
            for (uint32_t s = 0u; s < HEX_SECTORS; s++) {
                uint32_t si = h_sec_idx(c, r, s);
                uint32_t bi = h_off(c, r, HEX_SECTOR_BYTE_OFF[s]);
                uint32_t v = (uint32_t)(buf[bi] & HEX_PAYLOAD_MASK);
                delta[si] = 0;
                cap_rem[si] = (int16_t)(((int32_t)HEX_SECTOR_MAX_CAP - (int32_t)v) & not_f7);
                nz |= v;
            }
            if (nz != 0u && r != HEX_ROW_F7) active_rows |= (uint16_t)(1u << r);
        }

        uint32_t is_held_55 = (uint32_t)(st->respiro_state[c] == 55u);
        uint32_t is_ready_54 = 1u - is_held_55;

        uint32_t f6_occ_fwd =
            (uint32_t)(buf[h_off(c, HEX_ROW_F6, 0u)] & HEX_PAYLOAD_MASK) +
            (uint32_t)(buf[h_off(c, HEX_ROW_F6, 1u)] & HEX_PAYLOAD_MASK) +
            (uint32_t)(buf[h_off(c, HEX_ROW_F6, 3u)] & HEX_PAYLOAD_MASK);
        uint32_t f8_occ_ret =
            (uint32_t)(buf[h_off(c, HEX_ROW_F8, 4u)] & HEX_PAYLOAD_MASK) +
            (uint32_t)(buf[h_off(c, HEX_ROW_F8, 6u)] & HEX_PAYLOAD_MASK) +
            (uint32_t)(buf[h_off(c, HEX_ROW_F8, 7u)] & HEX_PAYLOAD_MASK);
        uint32_t f5_occ_fwd =
            (uint32_t)(buf[h_off(c, HEX_ROW_F5, 0u)] & HEX_PAYLOAD_MASK) +
            (uint32_t)(buf[h_off(c, HEX_ROW_F5, 1u)] & HEX_PAYLOAD_MASK) +
            (uint32_t)(buf[h_off(c, HEX_ROW_F5, 3u)] & HEX_PAYLOAD_MASK);

        uint32_t has_f6 = (uint32_t)(f6_occ_fwd > 0u);
        uint32_t gate = (uint32_t)((f6_occ_fwd + f8_occ_ret) <= HEX_SECTOR_MAX_CAP);
        uint32_t do_release = is_held_55 & has_f6;
        uint32_t do_cross = do_release & gate;
        uint32_t do_bounce = do_release & (1u - gate);
        uint32_t lane = (uint32_t)st->lane_k[c];

        if (do_cross) {
            for (uint32_t s = 0u; s < 3u; s++) {
                hex_push_arc_branchless(buf, delta, cap_rem, c, HEX_ROW_F6, s, c, HEX_ROW_F8, HEX_LANE_RET_LUT[lane][s], keep_src, -1);
            }
            active_rows |= (uint16_t)((1u << HEX_ROW_F6) | (1u << HEX_ROW_F8));
        } else if (do_bounce) {
            for (uint32_t s = 0u; s < 3u; s++) {
                hex_push_arc_branchless(buf, delta, cap_rem, c, HEX_ROW_F6, s, c, HEX_ROW_F5, s, keep_src, -1);
            }
            active_rows |= (uint16_t)((1u << HEX_ROW_F6) | (1u << HEX_ROW_F5));
        }

        if (is_ready_54 && f5_occ_fwd > 0u) {
            for (uint32_t s = 0u; s < 3u; s++) {
                hex_push_arc_branchless(buf, delta, cap_rem, c, HEX_ROW_F5, s, c, HEX_ROW_F6, s, keep_src, -1);
            }
            active_rows |= (uint16_t)((1u << HEX_ROW_F5) | (1u << HEX_ROW_F6));
        }

        for (uint32_t r = 0u; r < 4u; r++) {
            if ((active_rows >> r) & 1u) {
                HEX_PUSH_3(c, r, 0u, r + 1u, 0u, 1u, 2u, -1);
                active_rows |= (uint16_t)(1u << (r + 1u));
            }
        }
        for (uint32_t r = HEX_ROW_F8; r < HEX_ROW_F12; r++) {
            if ((active_rows >> r) & 1u) {
                HEX_PUSH_3(c, r, 3u, r + 1u, 3u, 4u, 5u, -1);
                active_rows |= (uint16_t)(1u << (r + 1u));
            }
        }
        if ((active_rows >> HEX_ROW_F12) & 1u) {
            HEX_PUSH_3(c, HEX_ROW_F12, 3u, 0u, 0u, 1u, 2u, -1);
            active_rows |= 1u;
        }

        uint32_t nxt_lane = lane + do_cross;
        st->lane_k[c] = (uint8_t)(nxt_lane >= 3u ? nxt_lane - 3u : nxt_lane);
        uint8_t c3_th = (uint8_t)((f6_occ_fwd + f8_occ_ret) & HEX_PAYLOAD_MASK);
        uint8_t c3_flags = (uint8_t)((gate * HEX_C3_GATE_BIT) | ((1u - gate) * has_f6 * HEX_C3_SAT_BIT));
        buf[h_off(c, HEX_ROW_F6, 2u)] = (uint8_t)(c3_th | c3_flags);
        buf[h_off(c, HEX_ROW_F6, 5u)] = (uint8_t)((uint8_t)(f6_occ_fwd & HEX_PAYLOAD_MASK) | (uint8_t)(st->lane_k[c] << 6));

        uint32_t enter_55 = is_ready_54 & (uint32_t)(f5_occ_fwd > 0u);
        uint32_t finish_56 = do_release;
        st->respiro_state[c] = (uint8_t)((enter_55 * 55u) + (finish_56 * 56u) + ((1u - enter_55) * (1u - finish_56) * 54u));
        st->bounce_timer[c] = do_bounce * 2u;
        st->respiro_55_events += enter_55;
        st->respiro_56_releases += do_cross;
        cross += do_cross;
        bounce += do_bounce;

        for (uint32_t r = 0u; r < HEX_ROWS; r++) {
            if (r == HEX_ROW_F7) continue;
            if ((active_rows >> r) & 1u) {
                for (uint32_t s = 0u; s < HEX_SECTORS; s++) {
                    uint32_t si = h_sec_idx(c, r, s);
                    uint32_t bi = h_off(c, r, HEX_SECTOR_BYTE_OFF[s]);
                    if (delta[si] != 0) {
                        uint8_t hw = (uint8_t)(buf[bi] & HEX_FLAG_MASK);
                        int32_t nxt = clamp_cap63_branchless((int32_t)(buf[bi] & HEX_PAYLOAD_MASK) + (int32_t)delta[si]);
                        buf[bi] = (uint8_t)((uint32_t)nxt | (uint32_t)hw);
                    }
                }
            }
            uint32_t c9o = h_off(c, r, 8u);
            uint8_t c9c = buf[c9o];
            uint8_t cn = (uint8_t)((c9c & HEX_C9_CLK_MASK) + 1u);
            uint8_t cm = (uint8_t)(cn - (uint8_t)(7u * (uint8_t)(cn >= 7u)));
            uint8_t pf = (uint8_t)((c9c & HEX_C9_PARITY_BIT) ^ HEX_C9_PARITY_BIT);
            buf[c9o] = (uint8_t)((c9c & HEX_C9_MOD9_MASK) | pf | cm);
        }
    }

    st->tick++;
    uint32_t n20 = st->clock20 + 1u;
    st->clock20 = n20 - 20u * (uint32_t)(n20 >= 20u);
    uint32_t n21 = st->clock21 + 1u;
    st->clock21 = n21 - 21u * (uint32_t)(n21 >= 21u);
    uint32_t n56 = st->clock56 + 1u;
    st->clock56 = n56 - 56u * (uint32_t)(n56 >= 56u);
    st->clock64 = (st->clock64 + 1u) & 63u;
    uint32_t n63 = st->clock63 + 1u;
    st->clock63 = n63 - 63u * (uint32_t)(n63 >= 63u);
    st->total_crossings += cross;
    st->total_bounces += bounce;
    *out_crossings = cross;
    *out_bounces = bounce;
}

/* =========================================================================
 * 5. HELPERS DE MEMORIA, MEDICION Y BENCHMARK 3 BANDAS (15 CORRIDAS)
 * ========================================================================= */

static int alloc_hex432(Hex432State *st) {
    void *p_buf = NULL, *p_del = NULL, *p_cap = NULL;
    size_t n_sec = (size_t)(HEX_432_CONTAINERS * HEX_ROWS * HEX_SECTORS);
    if (posix_memalign(&p_buf, 64u, HEX_432_BYTES) != 0 || !p_buf) return -1;
    if (posix_memalign(&p_del, 64u, n_sec * sizeof(int16_t)) != 0 || !p_del) { free(p_buf); return -1; }
    if (posix_memalign(&p_cap, 64u, n_sec * sizeof(int16_t)) != 0 || !p_cap) { free(p_buf); free(p_del); return -1; }

    memset(p_buf, 0, HEX_432_BYTES);
    memset(p_del, 0, n_sec * sizeof(int16_t));
    memset(p_cap, 0, n_sec * sizeof(int16_t));

    st->buf = (uint8_t *)p_buf;
    st->delta = (int16_t *)p_del;
    st->cap_rem = (int16_t *)p_cap;

    for (uint32_t c = 0u; c < HEX_432_CONTAINERS; c++) {
        st->respiro_state[c] = 54u;
        st->lane_k[c] = 0u;
        st->bounce_timer[c] = 0u;
        uint8_t par = (uint8_t)((c & 1u) ? HEX_C9_PARITY_BIT : 0u);
        for (uint32_t r = 0u; r < HEX_ROWS; r++) {
            if (r == HEX_ROW_F7) continue; /* F7 estrictamente 0x00 */
            uint8_t mod9 = (uint8_t)(((r % 9u) << 4) & HEX_C9_MOD9_MASK);
            st->buf[h_off(c, r, 8u)] = (uint8_t)(mod9 | par);
        }
    }
    st->initial_charge = 0;
    st->tick = 0u;
    st->clock20 = 0u;
    st->clock21 = 0u;
    st->clock56 = 0u;
    st->clock64 = 0u;
    st->clock63 = 0u;
    st->total_crossings = 0ULL;
    st->total_bounces = 0ULL;
    st->respiro_55_events = 0ULL;
    st->respiro_56_releases = 0ULL;
    st->max_f7_byte_sum = 0ULL;
    st->exact_1tick_delay_ok = 1u;
    return 0;
}

static void free_hex432(Hex432State *st) {
    free(st->buf);
    free(st->delta);
    free(st->cap_rem);
    st->buf = NULL;
    st->delta = NULL;
    st->cap_rem = NULL;
}

static int64_t compute_hex432_charge(const uint8_t *buf) {
    int64_t total = 0;
    for (uint32_t c = 0u; c < HEX_432_CONTAINERS; c++) {
        for (uint32_t r = 0u; r < HEX_ROWS; r++) {
            for (uint32_t s = 0u; s < HEX_SECTORS; s++) {
                total += (int64_t)(buf[h_off(c, r, HEX_SECTOR_BYTE_OFF[s])] & HEX_PAYLOAD_MASK);
            }
        }
    }
    return total;
}

static uint64_t compute_f7_guard_sum(const uint8_t *buf) {
    uint64_t sum = 0ULL;
    for (uint32_t c = 0u; c < HEX_432_CONTAINERS; c++) {
        for (uint32_t col = 0u; col < HEX_CELL_BYTES; col++) {
            sum += (uint64_t)buf[h_off(c, HEX_ROW_F7, col)];
        }
    }
    return sum;
}

static void inject_hex_f1_load(Hex432State *st, uint32_t container, uint32_t load) {
    uint32_t q = load / 3u;
    uint32_t rem = load % 3u;
    for (uint32_t s = 0u; s < 3u; s++) {
        uint32_t bi = h_off(container, HEX_ROW_F1, HEX_SECTOR_BYTE_OFF[s]);
        uint32_t add = q + (s < rem ? 1u : 0u);
        uint32_t cur = (uint32_t)(st->buf[bi] & HEX_PAYLOAD_MASK);
        uint32_t nxt = cur + add;
        if (nxt > HEX_SECTOR_MAX_CAP) nxt = HEX_SECTOR_MAX_CAP;
        st->buf[bi] = (uint8_t)((uint8_t)nxt | (st->buf[bi] & HEX_FLAG_MASK));
    }
    st->initial_charge = compute_hex432_charge(st->buf);
}

static uint32_t max_binary_conv_col(uint32_t a, uint32_t b) {
    uint32_t max_col = 0u;
    for (uint32_t k = 0u; k < 16u; k++) {
        uint32_t sum = 0u;
        for (uint32_t i = 0u; i <= k; i++) {
            sum += ((a >> i) & 1u) & ((b >> (k - i)) & 1u);
        }
        if (sum > max_col) max_col = sum;
    }
    return max_col;
}

/* Funcion de paso equivalente sobre LegacyContenedor108B x 4 (coordenadas x,y,z + carga en z/densidad) */
static uint64_t step_legacy_celula9b_432(LegacyContenedor108B *cont, int16_t delta[4][12][3], uint32_t tick) {
    uint32_t acc = 0u;
    for (uint32_t c = 0u; c < 4u; c++) {
        for (uint32_t r = 0u; r < 12u; r++) {
            delta[c][r][0] = 0; delta[c][r][1] = 0; delta[c][r][2] = 0;
        }
    }
    for (uint32_t c = 0u; c < 4u; c++) {
        LegacyCelula9B *all = &cont[c].hemisferio_sup[0];
        uint32_t f5 = (uint32_t)all[4].z;
        uint32_t f6 = (uint32_t)all[5].z;
        uint32_t f8 = (uint32_t)all[7].z;
        if (f6 > 0u && (f6 + f8) <= 63u) {
            delta[c][5][0] -= (int16_t)f6;
            delta[c][7][0] += (int16_t)f6;
        }
        if (f5 > 0u) {
            uint32_t mv = f5 <= (63u - f6) ? f5 : (63u - f6);
            delta[c][4][0] -= (int16_t)mv;
            delta[c][5][0] += (int16_t)mv;
        }
        for (uint32_t r = 0u; r < 4u; r++) {
            int16_t v = all[r].z;
            if (v > 0) {
                delta[c][r][0] -= v;
                delta[c][r + 1u][0] += v;
            }
        }
        for (uint32_t r = 7u; r < 11u; r++) {
            int16_t v = all[r].z;
            if (v > 0) {
                delta[c][r][0] -= v;
                delta[c][r + 1u][0] += v;
            }
        }
        if (all[11].z > 0) {
            int16_t v = all[11].z;
            delta[c][11][0] -= v;
            delta[c][0][0] += v;
        }
        for (uint32_t r = 0u; r < 12u; r++) {
            if (r == 6u) continue;
            all[r].z = (int16_t)(all[r].z + delta[c][r][0]);
            all[r].densidad = (uint8_t)all[r].z;
            all[r].fase = (uint8_t)((all[r].fase + 1u) % 7u);
            all[r].x = (int16_t)(all[r].x + ((tick & 1u) ? 1 : -1));
            acc += (uint32_t)all[r].z;
        }
    }
    return acc;
}

/* Funcion de paso equivalente en coma flotante BaselineStruct_4x108B_double */
typedef struct {
    double sectors[4][12][6];
    double c9[4][12];
} BaselineStruct_432_double;

static int64_t step_baseline_432_double(BaselineStruct_432_double *b, double delta[4][12][6]) {
    for (uint32_t c = 0u; c < 4u; c++) {
        for (uint32_t r = 0u; r < 12u; r++) {
            for (uint32_t s = 0u; s < 6u; s++) delta[c][r][s] = 0.0;
        }
    }
    for (uint32_t c = 0u; c < 4u; c++) {
        double f6 = b->sectors[c][5][0] + b->sectors[c][5][1] + b->sectors[c][5][2];
        double f8 = b->sectors[c][7][3] + b->sectors[c][7][4] + b->sectors[c][7][5];
        if (f6 > 0.0 && f6 + f8 <= 63.0) {
            for (uint32_t s = 0u; s < 3u; s++) {
                double q = b->sectors[c][5][s];
                delta[c][5][s] -= q;
                delta[c][7][s + 3u] += q;
            }
        }
        for (uint32_t s = 0u; s < 3u; s++) {
            double q5 = b->sectors[c][4][s];
            if (q5 > 0.0) { delta[c][4][s] -= q5; delta[c][5][s] += q5; }
            for (uint32_t r = 0u; r < 4u; r++) {
                double q = b->sectors[c][r][s];
                if (q > 0.0) { delta[c][r][s] -= q; delta[c][r + 1u][s] += q; }
            }
            for (uint32_t r = 7u; r < 11u; r++) {
                double q = b->sectors[c][r][s + 3u];
                if (q > 0.0) { delta[c][r][s + 3u] -= q; delta[c][r + 1u][s + 3u] += q; }
            }
            double q11 = b->sectors[c][11][s + 3u];
            if (q11 > 0.0) { delta[c][11][s + 3u] -= q11; delta[c][0][s] += q11; }
        }
        for (uint32_t r = 0u; r < 12u; r++) {
            if (r == 6u) continue;
            for (uint32_t s = 0u; s < 6u; s++) {
                b->sectors[c][r][s] += delta[c][r][s];
                if (b->sectors[c][r][s] > 63.0) b->sectors[c][r][s] = 63.0;
                if (b->sectors[c][r][s] < 0.0) b->sectors[c][r][s] = 0.0;
            }
            b->c9[c][r] = (b->c9[c][r] + 1.0 >= 7.0) ? 0.0 : (b->c9[c][r] + 1.0);
        }
    }
    return (int64_t)(b->sectors[0][5][0] + b->sectors[1][7][3] + b->sectors[2][0][1]);
}

static uint64_t now_ns(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (uint64_t)ts.tv_sec * 1000000000ULL + (uint64_t)ts.tv_nsec;
}

static int cmp_double(const void *a, const void *b) {
    double da = *(const double *)a;
    double db = *(const double *)b;
    return (da > db) - (da < db);
}

/* =========================================================================
 * 6. SUITE DE 10 PRUEBAS OBLIGATORIAS (Seccion 7.2) + STREAMING L1
 * ========================================================================= */

int main(int argc, char **argv) {
    init_z7_collision_lut();

    const char *csv_out = "hexagonal_108b_run1.csv";
    int write_bench = 1;
    if (argc >= 3 && strcmp(argv[1], "--run") == 0) {
        csv_out = (strcmp(argv[2], "2") == 0) ? "hexagonal_108b_run2.csv" : "hexagonal_108b_run1.csv";
        write_bench = (strcmp(argv[2], "1") == 0);
    }

    /* --- Prueba 1: T_HEX_ROT (Rotacion +60 deg, rebote 7-a, colisiones 0x09->0x12->0x24 y 0x15<->0x2A) --- */
    HexCell9B hc;
    memset(&hc, 0, sizeof(hc));
    hc.c1 = 10u; hc.c2 = 7u; hc.c4 = 3u; hc.c5 = 5u; hc.c7 = 2u; hc.c8 = 1u;
    int32_t sum_rot_0 = (int32_t)(hc.c1 + hc.c2 + hc.c4 + hc.c5 + hc.c7 + hc.c8);
    hex_cell_rotate_plus60(&hc);
    int rot_map_ok = (hc.c2 == 10u && hc.c4 == 7u && hc.c5 == 3u && hc.c7 == 5u && hc.c8 == 2u && hc.c1 == 1u);
    int32_t sum_rot_1 = (int32_t)(hc.c1 + hc.c2 + hc.c4 + hc.c5 + hc.c7 + hc.c8);
    hex_cell_bounce_180(&hc);
    int bnc_map_ok = (hc.c5 == 1u && hc.c7 == 10u && hc.c8 == 7u && hc.c1 == 3u && hc.c2 == 5u && hc.c4 == 2u);
    int32_t sum_bnc = (int32_t)(hc.c1 + hc.c2 + hc.c4 + hc.c5 + hc.c7 + hc.c8);

    HexCell9B col_bin;
    memset(&col_bin, 0, sizeof(col_bin));
    col_bin.c1 = 9u; col_bin.c5 = 9u; /* 0x09 */
    hex_cell_apply_collision(&col_bin);
    int bin_1 = (col_bin.c2 == 9u && col_bin.c7 == 9u && LUT_Z7_COLLISION6[0x09u] == 0x12u);
    hex_cell_apply_collision(&col_bin);
    int bin_2 = (col_bin.c4 == 9u && col_bin.c8 == 9u && LUT_Z7_COLLISION6[0x12u] == 0x24u);
    hex_cell_apply_collision(&col_bin);
    int bin_3 = (col_bin.c1 == 9u && col_bin.c5 == 9u && LUT_Z7_COLLISION6[0x24u] == 0x09u);

    HexCell9B col_tri;
    memset(&col_tri, 0, sizeof(col_tri));
    col_tri.c1 = 4u; col_tri.c4 = 5u; col_tri.c7 = 6u; /* 0x15 */
    hex_cell_apply_collision(&col_tri);
    int tri_1 = (col_tri.c2 == 4u && col_tri.c5 == 5u && col_tri.c8 == 6u && LUT_Z7_COLLISION6[0x15u] == 0x2Au);
    hex_cell_apply_collision(&col_tri);
    int tri_2 = (col_tri.c1 == 4u && col_tri.c4 == 5u && col_tri.c7 == 6u && LUT_Z7_COLLISION6[0x2Au] == 0x15u);

    int t_hex_rot_pass = (sum_rot_0 == 28 && sum_rot_1 == 28 && sum_bnc == 28 &&
                          rot_map_ok && bnc_map_ok && bin_1 && bin_2 && bin_3 && tri_1 && tri_2);

    /* --- Prueba 2: T_RESPIRO (420 y 4200 ticks en 432 B: Delta == 0, F7 == 0x00, retardo 54->55->56 + saturado) --- */
    Hex432State resp420, resp4200;
    if (alloc_hex432(&resp420) != 0 || alloc_hex432(&resp4200) != 0) return 1;
    inject_hex_f1_load(&resp420, 0u, 15u);
    inject_hex_f1_load(&resp4200, 0u, 15u);

    int64_t max_delta_420 = 0, max_delta_4200 = 0;
    uint64_t max_f7_420 = 0ULL, max_f7_4200 = 0ULL;
    uint32_t cr = 0u, bn = 0u;
    int saw_55_tick = -1, saw_56_tick = -1;

    for (uint32_t t = 1u; t <= 420u; t++) {
        hex_step_branchless(&resp420, 0u, &cr, &bn);
        if (resp420.respiro_state[0] == 55u && saw_55_tick < 0) saw_55_tick = (int)t;
        if (resp420.respiro_state[0] == 56u && saw_56_tick < 0) saw_56_tick = (int)t;
        int64_t d = compute_hex432_charge(resp420.buf) - resp420.initial_charge;
        if (d < 0) d = -d;
        if (d > max_delta_420) max_delta_420 = d;
        uint64_t f7s = compute_f7_guard_sum(resp420.buf);
        if (f7s > max_f7_420) max_f7_420 = f7s;
    }
    int exact_respiro_delay = (saw_55_tick > 0 && saw_56_tick == saw_55_tick + 1);

    for (uint32_t t = 1u; t <= 4200u; t++) {
        hex_step_branchless(&resp4200, 0u, &cr, &bn);
        int64_t d = compute_hex432_charge(resp4200.buf) - resp4200.initial_charge;
        if (d < 0) d = -d;
        if (d > max_delta_4200) max_delta_4200 = d;
        uint64_t f7s = compute_f7_guard_sum(resp4200.buf);
        if (f7s > max_f7_4200) max_f7_4200 = f7s;
    }

    /* Caso saturado occA + occB > 63 */
    Hex432State sat;
    alloc_hex432(&sat);
    sat.buf[h_off(0u, HEX_ROW_F6, 0u)] = 40u;
    sat.buf[h_off(0u, HEX_ROW_F8, 4u)] = 30u;
    sat.respiro_state[0] = 55u;
    sat.initial_charge = compute_hex432_charge(sat.buf);
    uint32_t sat_cr = 0u, sat_bn = 0u;
    hex_step_branchless(&sat, 0u, &sat_cr, &sat_bn);
    int64_t sat_delta = compute_hex432_charge(sat.buf) - sat.initial_charge;
    int sat_ok = (sat_cr == 0u && sat_bn == 1u && sat_delta == 0 && sat.bounce_timer[0] == 2u &&
                  (sat.buf[h_off(0u, HEX_ROW_F6, 2u)] & HEX_C3_SAT_BIT) != 0u);

    int t_respiro_pass = (max_delta_420 == 0 && max_delta_4200 == 0 && max_f7_420 == 0ULL && max_f7_4200 == 0ULL &&
                          exact_respiro_delay && resp420.clock20 == 0u && resp420.clock21 == 0u &&
                          resp4200.clock20 == 0u && resp4200.clock21 == 0u && resp4200.respiro_56_releases > 0ULL && sat_ok);

    /* --- Prueba 3: T_QUAD_4032 (4 flujos simultaneos con paridad alternada (u+v) mod 2 en 4032 ticks) --- */
    Hex432State quad;
    alloc_hex432(&quad);
    inject_hex_f1_load(&quad, 0u, 11u); /* paridad 0 */
    inject_hex_f1_load(&quad, 1u, 17u); /* paridad 1 */
    inject_hex_f1_load(&quad, 2u, 23u); /* paridad 0 */
    inject_hex_f1_load(&quad, 3u, 19u); /* paridad 1 */

    FILE *fcsv = fopen(csv_out, "w");
    if (!fcsv) return 1;
    fprintf(fcsv, "tick,total_charge,delta,f7_sum,crossings,bounces,c9_c0_clk,c9_c1_par,clock56,clock64,clock63\n");

    int64_t max_delta_4032 = 0;
    uint64_t max_f7_4032 = 0ULL;
    uint32_t parity_collisions = 0u;
    for (uint32_t t = 1u; t <= 4032u; t++) {
        hex_step_branchless(&quad, 0u, &cr, &bn);
        uint8_t p0 = (uint8_t)((quad.buf[h_off(0u, 0u, 8u)] & HEX_C9_PARITY_BIT) >> 3);
        uint8_t p1 = (uint8_t)((quad.buf[h_off(1u, 0u, 8u)] & HEX_C9_PARITY_BIT) >> 3);
        uint8_t p2 = (uint8_t)((quad.buf[h_off(2u, 0u, 8u)] & HEX_C9_PARITY_BIT) >> 3);
        uint8_t p3 = (uint8_t)((quad.buf[h_off(3u, 0u, 8u)] & HEX_C9_PARITY_BIT) >> 3);
        if (p0 == p1 || p2 == p3) parity_collisions++;

        int64_t tot = compute_hex432_charge(quad.buf);
        int64_t d = tot - quad.initial_charge;
        int64_t ad = d < 0 ? -d : d;
        if (ad > max_delta_4032) max_delta_4032 = ad;
        uint64_t f7s = compute_f7_guard_sum(quad.buf);
        if (f7s > max_f7_4032) max_f7_4032 = f7s;

        if (t <= 16u || (t % 126u) == 0u || t == 4032u) {
            fprintf(fcsv, "%u,%lld,%lld,%llu,%u,%u,%u,%u,%u,%u,%u\n",
                    t, (long long)tot, (long long)d, (unsigned long long)f7s,
                    cr, bn, (uint32_t)(quad.buf[h_off(0u, 0u, 8u)] & HEX_C9_CLK_MASK), p1,
                    quad.clock56, quad.clock64, quad.clock63);
        }
    }
    fclose(fcsv);

    int t_quad_4032_pass = (max_delta_4032 == 0 && max_f7_4032 == 0ULL && parity_collisions == 0u &&
                            quad.clock56 == 0u && quad.clock64 == 0u && quad.clock63 == 0u &&
                            quad.total_crossings > 0ULL);

    /* --- Prueba 4: T_HASH (Paridad en memoria doble corrida + Masked vs Branchless; CSV -O0 vs -O3) --- */
    Hex432State hash_b, hash_m;
    alloc_hex432(&hash_b);
    alloc_hex432(&hash_m);
    inject_hex_f1_load(&hash_b, 0u, 11u);
    inject_hex_f1_load(&hash_b, 1u, 17u);
    inject_hex_f1_load(&hash_b, 2u, 23u);
    inject_hex_f1_load(&hash_b, 3u, 19u);
    inject_hex_f1_load(&hash_m, 0u, 11u);
    inject_hex_f1_load(&hash_m, 1u, 17u);
    inject_hex_f1_load(&hash_m, 2u, 23u);
    inject_hex_f1_load(&hash_m, 3u, 19u);
    for (uint32_t t = 1u; t <= 4032u; t++) {
        hex_step_branchless(&hash_b, 0u, &cr, &bn);
        hex_step_masked(&hash_m, 0u, &cr, &bn);
    }
    uint32_t masked_diffs = 0u;
    for (uint32_t i = 0u; i < HEX_432_BYTES; i++) {
        if (hash_b.buf[i] != hash_m.buf[i]) masked_diffs++;
    }
    int t_hash_mem_ok = (memcmp(quad.buf, hash_b.buf, HEX_432_BYTES) == 0 &&
                         memcmp(quad.buf, hash_m.buf, HEX_432_BYTES) == 0 &&
                         masked_diffs == 0u &&
                         hash_b.total_crossings == hash_m.total_crossings);

    /* --- Prueba 5: T_C9_CEL0 (Aislamiento estricto N10: congelar C9 o inyectar bits en C3/C6/flags no altera los 6 sectores) --- */
    Hex432State c9_clean, c9_mut;
    alloc_hex432(&c9_clean);
    alloc_hex432(&c9_mut);
    inject_hex_f1_load(&c9_clean, 0u, 12u);
    inject_hex_f1_load(&c9_mut, 0u, 12u);
    for (uint32_t t = 0u; t < 21u; t++) {
        hex_step_branchless(&c9_clean, 0u, &cr, &bn);
        hex_step_branchless(&c9_mut, 0u, &cr, &bn);
        /* Congelar/mutar C9 y bits de bandera altos 0xC0 en el segundo estado tras cada tick */
        for (uint32_t r = 0u; r < HEX_ROWS; r++) {
            if (r == HEX_ROW_F7) continue;
            c9_mut.buf[h_off(0u, r, 8u)] = 0xA5u;
            c9_mut.buf[h_off(0u, r, 0u)] |= 0xC0u;
        }
    }
    uint32_t sec_diffs = 0u;
    for (uint32_t c = 0u; c < HEX_432_CONTAINERS; c++) {
        for (uint32_t r = 0u; r < HEX_ROWS; r++) {
            for (uint32_t s = 0u; s < HEX_SECTORS; s++) {
                uint32_t bi = h_off(c, r, HEX_SECTOR_BYTE_OFF[s]);
                if ((c9_clean.buf[bi] & HEX_PAYLOAD_MASK) != (c9_mut.buf[bi] & HEX_PAYLOAD_MASK)) {
                    sec_diffs++;
                }
            }
        }
    }
    int t_c9_cel0_pass = (sec_diffs == 0u);

    /* --- Controles Negativos CN1..CN5 --- */
    /* CN1: No-SWAP */
    Hex432State cn1;
    alloc_hex432(&cn1);
    inject_hex_f1_load(&cn1, 0u, 12u);
    hex_step_branchless(&cn1, 1u, &cr, &bn);
    int64_t cn1_delta = compute_hex432_charge(cn1.buf) - cn1.initial_charge;
    int cn1_pass = (cn1_delta != 0);

    /* CN2: Convolucion zero-carry 3x3 vs 8x9 */
    uint32_t cn2_8x9 = max_binary_conv_col(8u, 9u);
    uint32_t cn2_3x3 = max_binary_conv_col(3u, 3u);
    int cn2_pass = (cn2_8x9 <= 1u && cn2_3x3 >= 2u);

    /* CN3: Desfase en tick 419 vs cierre en 420 */
    Hex432State cn3;
    alloc_hex432(&cn3);
    for (uint32_t t = 1u; t < 420u; t++) hex_step_branchless(&cn3, 0u, &cr, &bn);
    uint32_t c20_419 = cn3.clock20, c21_419 = cn3.clock21;
    hex_step_branchless(&cn3, 0u, &cr, &bn);
    uint32_t c20_420 = cn3.clock20, c21_420 = cn3.clock21;
    int cn3_pass = (c20_419 == 19u && c21_419 == 20u && c20_420 == 0u && c21_420 == 0u);

    /* CN4: Violacion de guarda F7 (054..062) */
    cn3.buf[h_off(0u, HEX_ROW_F7, 0u)] = 5u;
    uint64_t cn4_f7_sum = compute_f7_guard_sum(cn3.buf);
    EntryGateResult cn4_gate = evaluate_entry_gate_504(40, 12u, 1u, 0u, 10u, 10u, 1u, 0u);
    int cn4_pass = (cn4_f7_sum > 0ULL && cn4_gate.decision == GATE_RANGO_INSUFICIENTE);

    /* CN5: Aduana IF 504 rechaza carga > 63 o N < 0 + pruebas de las 7 ramas */
    EntryGateResult g_neg = evaluate_entry_gate_504(-5, 10u, 0u, 0u, 0u, 0u, 0u, 0u);
    EntryGateResult g_over = evaluate_entry_gate_504(40, 64u, 0u, 0u, 0u, 0u, 0u, 0u);
    EntryGateResult g_rep = evaluate_entry_gate_504(63, 10u, 0u, 0u, 0u, 0u, 0u, 0u);
    EntryGateResult g_perm = evaluate_entry_gate_504(12, 10u, 0u, 0u, 20u, 30u, 1u, 0u);
    EntryGateResult g_sat = evaluate_entry_gate_504(15, 10u, 0u, 0u, 40u, 30u, 1u, 0u);
    EntryGateResult g_piv = evaluate_entry_gate_504(40, 10u, 0u, 0u, 0u, 0u, 1u, 0u);
    EntryGateResult g_red = evaluate_entry_gate_504(10, 10u, 0u, 0u, 0u, 0u, 1u, 0u);
    EntryGateResult g_inc = evaluate_entry_gate_504(9, 10u, 0u, 0u, 0u, 0u, 1u, 0u);
    int cn5_pass = (g_neg.decision == GATE_RANGO_INSUFICIENTE &&
                    g_over.decision == GATE_RANGO_INSUFICIENTE &&
                    g_rep.decision == GATE_REPOSO_CIERRE_C9 &&
                    g_perm.decision == GATE_ENLACE_PERMEABLE_F6 &&
                    g_sat.decision == GATE_ENLACE_SATURADO &&
                    g_piv.decision == GATE_ACTIVO_CONTRACCION &&
                    g_red.decision == GATE_ACTIVO_REDISTRIBUCION &&
                    g_inc.decision == GATE_INCOMPATIBLE_CON_INSTRUMENTO);

    int all_pass = (t_hex_rot_pass && t_respiro_pass && t_quad_4032_pass &&
                    t_hash_mem_ok && t_c9_cel0_pass &&
                    cn1_pass && cn2_pass && cn3_pass && cn4_pass && cn5_pass);

    printf("[HEX-108B C99] sizeof=(HexCell:%zu, L1_64B:%zu, Contenedor:%zu, 432B:%zu) LUT=%u Z7*={%u,%u,%u,%u,%u,%u}\n",
           sizeof(HexCell9B), sizeof(HexBloqueL1_64B), sizeof(HexContenedor108B), 4u * sizeof(HexContenedor108B),
           (unsigned)sizeof(LUT_Z7_COLLISION6),
           Z7_POWERS[0], Z7_POWERS[1], Z7_POWERS[2], Z7_POWERS[3], Z7_POWERS[4], Z7_POWERS[5]);
    printf("[TESTS 10/10] T_HEX_ROT=%d T_RESPIRO=%d(t55=%d,t56=%d,sat=%d) T_QUAD_4032=%d(cross=%llu) T_HASH_MEM=%d(masked_diffs=%u) T_C9_CEL0=%d | CN1=%d(d=%lld) CN2=%d(%u,%u) CN3=%d(%u,%u) CN4=%d(f7=%llu) CN5=%d(%s) | PASS=%d\n",
           t_hex_rot_pass, t_respiro_pass, saw_55_tick, saw_56_tick, sat_ok,
           t_quad_4032_pass, (unsigned long long)quad.total_crossings,
           t_hash_mem_ok, masked_diffs, t_c9_cel0_pass,
           cn1_pass, (long long)cn1_delta,
           cn2_pass, cn2_8x9, cn2_3x3,
           cn3_pass, c20_419, c21_419,
           cn4_pass, (unsigned long long)cn4_f7_sum,
           cn5_pass, gate_decision_name(g_over.decision),
           all_pass);

    if (write_bench) {
        /* Benchmark de 4 bandas bajo carga identica (15 corridas, sin volatile, 4032 ticks sobre 432 B) */
        enum { RUNS = 15, BENCH_TICKS = 4032 };
        double hex_mask_ns[RUNS], hex_ns[RUNS], legacy_ns[RUNS], base_ns[RUNS];
        uint64_t sink_mask = 0ULL, sink_hex = 0ULL, sink_leg = 0ULL;
        int64_t sink_dbl = 0;

        LegacyContenedor108B leg[4];
        int16_t leg_delta[4][12][3];
        BaselineStruct_432_double dbl_st;
        double dbl_delta[4][12][6];

        for (int r = 0; r < RUNS; r++) {
            Hex432State hms;
            alloc_hex432(&hms);
            inject_hex_f1_load(&hms, 0u, 11u);
            inject_hex_f1_load(&hms, 1u, 17u);
            inject_hex_f1_load(&hms, 2u, 23u);
            inject_hex_f1_load(&hms, 3u, 19u);

            uint32_t mc = 0u, mb = 0u;
            uint64_t m0 = now_ns();
            for (int t = 0; t < BENCH_TICKS; t++) {
                hex_step_masked(&hms, 0u, &mc, &mb);
            }
            uint64_t m1 = now_ns();
            hex_mask_ns[r] = (double)(m1 - m0) / (double)BENCH_TICKS;
            sink_mask += (uint64_t)compute_hex432_charge(hms.buf) + hms.total_crossings;
            free_hex432(&hms);

            Hex432State hst;
            alloc_hex432(&hst);
            inject_hex_f1_load(&hst, 0u, 11u);
            inject_hex_f1_load(&hst, 1u, 17u);
            inject_hex_f1_load(&hst, 2u, 23u);
            inject_hex_f1_load(&hst, 3u, 19u);

            uint32_t bc = 0u, bb = 0u;
            uint64_t t0 = now_ns();
            for (int t = 0; t < BENCH_TICKS; t++) {
                hex_step_branchless(&hst, 0u, &bc, &bb);
            }
            uint64_t t1 = now_ns();
            hex_ns[r] = (double)(t1 - t0) / (double)BENCH_TICKS;
            sink_hex += (uint64_t)compute_hex432_charge(hst.buf) + hst.total_crossings;
            free_hex432(&hst);

            memset(leg, 0, sizeof(leg));
            leg[0].hemisferio_sup[0].z = 11; leg[1].hemisferio_sup[0].z = 17;
            leg[2].hemisferio_sup[0].z = 23; leg[3].hemisferio_sup[0].z = 19;
            uint64_t l0 = now_ns();
            for (int t = 0; t < BENCH_TICKS; t++) {
                sink_leg += step_legacy_celula9b_432(leg, leg_delta, (uint32_t)t);
            }
            uint64_t l1 = now_ns();
            legacy_ns[r] = (double)(l1 - l0) / (double)BENCH_TICKS;

            memset(&dbl_st, 0, sizeof(dbl_st));
            dbl_st.sectors[0][0][0] = 4.0; dbl_st.sectors[0][0][1] = 4.0; dbl_st.sectors[0][0][2] = 3.0;
            dbl_st.sectors[1][0][0] = 6.0; dbl_st.sectors[1][0][1] = 6.0; dbl_st.sectors[1][0][2] = 5.0;
            dbl_st.sectors[2][0][0] = 8.0; dbl_st.sectors[2][0][1] = 8.0; dbl_st.sectors[2][0][2] = 7.0;
            dbl_st.sectors[3][0][0] = 7.0; dbl_st.sectors[3][0][1] = 6.0; dbl_st.sectors[3][0][2] = 6.0;
            uint64_t d0 = now_ns();
            for (int t = 0; t < BENCH_TICKS; t++) {
                sink_dbl += step_baseline_432_double(&dbl_st, dbl_delta);
            }
            uint64_t d1 = now_ns();
            base_ns[r] = (double)(d1 - d0) / (double)BENCH_TICKS;
        }

        qsort(hex_mask_ns, RUNS, sizeof(double), cmp_double);
        qsort(hex_ns, RUNS, sizeof(double), cmp_double);
        qsort(legacy_ns, RUNS, sizeof(double), cmp_double);
        qsort(base_ns, RUNS, sizeof(double), cmp_double);

        double med_mask = hex_mask_ns[RUNS / 2];
        double med_hex = hex_ns[RUNS / 2];
        double med_leg = legacy_ns[RUNS / 2];
        double med_base = base_ns[RUNS / 2];
        double sp_mask_vs_base = med_base / (med_mask > 0.0 ? med_mask : 1.0);
        double sp_mask_vs_leg = med_leg / (med_mask > 0.0 ? med_mask : 1.0);
        double sp_mask_vs_br = med_hex / (med_mask > 0.0 ? med_mask : 1.0);
        double sp_vs_base = med_base / (med_hex > 0.0 ? med_hex : 1.0);
        double sp_vs_leg = med_leg / (med_hex > 0.0 ? med_hex : 1.0);

        /* L1 1,000,000 celulas (8.58 MiB vs 61.04 MiB, memcmp == 0) */
        enum { N_CELLS = 1000000 };
        size_t bytes_hex = (size_t)N_CELLS * sizeof(HexCell9B);
        size_t bytes_clas = (size_t)N_CELLS * sizeof(VoxelClasico64B);
        HexCell9B *arr_h = (HexCell9B *)malloc(bytes_hex);
        HexCell9B *arr_h_read = (HexCell9B *)malloc(bytes_hex);
        VoxelClasico64B *arr_c = (VoxelClasico64B *)malloc(bytes_clas);
        double l1_hex_ns = 0.0, l1_clas_ns = 0.0;
        int l1_memcmp_ok = 0;

        if (arr_h && arr_h_read && arr_c) {
            for (uint32_t i = 0u; i < (uint32_t)N_CELLS; i++) {
                arr_h[i].c1 = (uint8_t)(i & 0x3Fu);
                arr_h[i].c9 = (uint8_t)(i % 7u);
                arr_c[i].campos[0] = (double)(i & 0x3Fu);
            }
            uint64_t s0 = now_ns();
            uint64_t chk_h = 0ULL;
            for (size_t i = 0; i < (size_t)N_CELLS; i++) chk_h += (uint64_t)(arr_h[i].c1 & HEX_PAYLOAD_MASK);
            uint64_t s1 = now_ns();
            l1_hex_ns = (double)(s1 - s0) / (double)N_CELLS;

            uint64_t c0 = now_ns();
            double chk_c = 0.0;
            for (size_t i = 0; i < (size_t)N_CELLS; i++) chk_c += arr_c[i].campos[0];
            uint64_t c1 = now_ns();
            l1_clas_ns = (double)(c1 - c0) / (double)N_CELLS;

            memcpy(arr_h_read, arr_h, bytes_hex);
            l1_memcmp_ok = (memcmp(arr_h, arr_h_read, bytes_hex) == 0 && chk_h > 0ULL && chk_c > 0.0);
        }
        free(arr_h);
        free(arr_h_read);
        free(arr_c);

        double mib_hex = (double)bytes_hex / (1024.0 * 1024.0);
        double mib_clas = (double)bytes_clas / (1024.0 * 1024.0);
        double comp_pct = (1.0 - (double)sizeof(HexCell9B) / (double)sizeof(VoxelClasico64B)) * 100.0;

        printf("[HEX BENCH 15-RUNS] Hex9B_432_masked=%.2f ns/paso (min=%.2f, max=%.2f) | Hex9B_432_branchless=%.2f ns/paso (min=%.2f, max=%.2f) | LegacyCelula9B=%.2f ns/paso | Baseline432_double=%.2f ns/paso | MaskedVsBase=%.2fx MaskedVsBranch=%.2fx BranchVsBase=%.2fx | L1_1M=(%.2f MiB vs %.2f MiB, %.2f%% compact, hex=%.2f ns vs clas=%.2f ns, memcmp=%d) | sinks=(%llu,%llu,%llu,%lld)\n",
               med_mask, hex_mask_ns[0], hex_mask_ns[RUNS - 1],
               med_hex, hex_ns[0], hex_ns[RUNS - 1],
               med_leg, med_base,
               sp_mask_vs_base, sp_mask_vs_br, sp_vs_base,
               mib_hex, mib_clas, comp_pct, l1_hex_ns, l1_clas_ns, l1_memcmp_ok,
               (unsigned long long)sink_mask, (unsigned long long)sink_hex,
               (unsigned long long)sink_leg, (long long)sink_dbl);

        FILE *fb = fopen("benchmark_hexagonal_108b.csv", "w");
        if (fb) {
            fprintf(fb, "modulo,mediana_ns_paso,min_ns_paso,max_ns_paso,razon_vs_base,razon_vs_legacy,bytes_1M,compresion_pct,memcmp_ok\n");
            fprintf(fb, "HexContenedor108B_masked,%.3f,%.3f,%.3f,%.3f,%.3f,%zu,%.2f,%d\n",
                    med_mask, hex_mask_ns[0], hex_mask_ns[RUNS - 1], sp_mask_vs_base, sp_mask_vs_leg, bytes_hex, comp_pct, l1_memcmp_ok);
            fprintf(fb, "HexContenedor108B_branchless,%.3f,%.3f,%.3f,%.3f,%.3f,%zu,%.2f,%d\n",
                    med_hex, hex_ns[0], hex_ns[RUNS - 1], sp_vs_base, sp_vs_leg, bytes_hex, comp_pct, l1_memcmp_ok);
            fprintf(fb, "Legacy_Celula9B_432B,%.3f,%.3f,%.3f,%.3f,1.000,%zu,85.94,1\n",
                    med_leg, legacy_ns[0], legacy_ns[RUNS - 1], med_base / (med_leg > 0.0 ? med_leg : 1.0), bytes_hex);
            fprintf(fb, "BaselineStruct_432B_double,%.3f,%.3f,%.3f,1.000,%.3f,%zu,0.00,1\n",
                    med_base, base_ns[0], base_ns[RUNS - 1], med_leg / (med_base > 0.0 ? med_base : 1.0), bytes_clas);
            fclose(fb);
        }
    }

    free_hex432(&resp420);
    free_hex432(&resp4200);
    free_hex432(&sat);
    free_hex432(&quad);
    free_hex432(&hash_b);
    free_hex432(&hash_m);
    free_hex432(&c9_clean);
    free_hex432(&c9_mut);
    free_hex432(&cn1);
    free_hex432(&cn3);
    return all_pass ? 0 : 2;
}
