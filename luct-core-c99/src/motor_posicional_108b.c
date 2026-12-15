/**
 * @file motor_posicional_108b.c
 * @brief Nucleo Posicional LUCT en ANSI/ISO C99 estricto (108 / 90 / 18 / 72 y 54 -> 55 -> 56)
 *
 * - Geometria empaquetada exacta: Celula9B (9 B), BloqueL1_64B (64 B), Contenedor108B (108 B).
 * - Escala 1A (4 cuadrantes = 432 B = 360 B activos + 72 B Celda 0) y
 *   Escala 1B (9 ciclos = 36 contenedores = 3888 B = 3240 B activos [360 celulas] + 648 B libres [72 celulas]).
 * - Particion interna 9+9 de Celda 0: F6 (045..053) transito base, F7 (054..062) guarda 0x00 siempre libre.
 * - Mecanica temporal 54 -> 55 (retencion 1 tick en F6 + despliegue eje Z sin masa) -> 56 (piso cerrado 7x8).
 * - Ruta caliente luct_step_branchless sin saltos condicionales ni coma flotante.
 * - Espejo del 9 (AB <-> BA, k = 1..10), criba 6k +- 1 (quiebre en k=4: 23 primo, 25 = 5x5) y sincronia 420.
 * - Controles negativos CN1-CN5 y exportacion determinista a motor_posicional_estados.csv.
 */

#define _POSIX_C_SOURCE 200112L

#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#define LUCT_CELL_BYTES           9u
#define LUCT_CONTAINER_ROWS       12u
#define LUCT_CONTAINER_BYTES      108u
#define LUCT_ACTIVE_BYTES         90u
#define LUCT_CELL0_BYTES          18u
#define LUCT_QUADRANTS            4u
#define LUCT_1A_CONTAINERS        4u
#define LUCT_1B_CYCLES            9u
#define LUCT_1B_CONTAINERS        36u
#define LUCT_CAMPO15_MASK         0x0Fu
#define LUCT_CYCLE_SCREEN         20u
#define LUCT_CYCLE_TORUS          21u
#define LUCT_LCM_WINDOW           420u
#define LUCT_HEMISPHERE_CEILING   54
#define LUCT_MOTHER_FLOOR         56

typedef enum {
    ESCALA_1A = 0,
    ESCALA_1B = 1
} EscalaMode;

typedef enum {
    PIVOTE_2A = 0,
    PIVOTE_2B = 1
} PivoteMode;

typedef enum {
    CRUCE_DIRECTO = 0,
    CRUCE_RESPIRO_55 = 1
} CruceMode;

#pragma pack(push, 1)
typedef struct {
    int16_t x;
    int16_t y;
    int16_t z;
    uint8_t material;
    uint8_t densidad;
    uint8_t fase;
} Celula9B;

typedef struct {
    Celula9B celdas[7];
    uint8_t guarda;
} BloqueL1_64B;

typedef struct {
    Celula9B hemisferio_sup[6]; /* F1..F5 activas (45 B) + F6 Celda 0 soporte/transito (9 B) */
    Celula9B hemisferio_inf[6]; /* F7 Celda 0 guarda libre (9 B) + F8..F12 activas (45 B) */
} Contenedor108B;
#pragma pack(pop)

typedef char assert_celula_9b[sizeof(Celula9B) == 9 ? 1 : -1];
typedef char assert_bloque_l1_64b[sizeof(BloqueL1_64B) == 64 ? 1 : -1];
typedef char assert_matriz_108b[sizeof(Contenedor108B) == 108 ? 1 : -1];

typedef struct {
    uint8_t k;
    uint8_t mirror_k;
    char left_pair[3];
    char right_pair[3];
    uint8_t extremes_sum;
    uint8_t inner_sum;
    int16_t signed_diff;
    uint8_t sup_to_inf;
} Mirror9Entry;

static const Mirror9Entry MIRROR_9_TABLE[10] = {
    { 1u, 10u, "09", "90",  0u, 18u,  81, 1u },
    { 2u,  9u, "18", "81",  2u, 16u,  63, 1u },
    { 3u,  8u, "27", "72",  4u, 14u,  45, 1u },
    { 4u,  7u, "36", "63",  6u, 12u,  27, 1u },
    { 5u,  6u, "45", "54",  8u, 10u,   9, 1u },
    { 6u,  5u, "54", "45", 10u,  8u,  -9, 0u },
    { 7u,  4u, "63", "36", 12u,  6u, -27, 0u },
    { 8u,  3u, "72", "27", 14u,  4u, -45, 0u },
    { 9u,  2u, "81", "18", 16u,  2u, -63, 0u },
    {10u,  1u, "90", "09", 18u,  0u, -81, 0u }
};

static const uint8_t LUT_FACTOR_10_7[16] = {
    0u, 1u, 2u, 4u, 5u, 7u, 8u, 10u,
    11u, 12u, 14u, 15u, 17u, 18u, 20u, 21u
};

static const uint8_t LUT_NEXT_MOD10[10] = {
    1u, 2u, 3u, 4u, 5u, 6u, 7u, 8u, 9u, 0u
};

static const uint8_t LUT_NEXT_MOD9[9] = {
    1u, 2u, 3u, 4u, 5u, 6u, 7u, 8u, 0u
};

typedef struct {
    Contenedor108B *contenedores;
    uint32_t container_count;
    EscalaMode scale_mode;
    PivoteMode pivot_mode;
    CruceMode crossing_mode;
    uint32_t tick_count;
    uint8_t quadrant;
    uint8_t cycle_index;
    uint8_t clock20;
    uint8_t clock21;
    uint32_t window420_count;
    uint8_t mirror_idx;
    uint8_t s0_register;
    int64_t initial_total_load;
    uint32_t support72_accum;
    uint32_t pivot_hits;
    uint32_t swap_count;
    uint32_t respiro55_events;
    uint32_t crossings_54_55_56;
    uint32_t z_shadow_deploys;
    uint32_t p5_56_1_events;
    uint64_t max_f7_byte_sum;
    uint8_t f7_guard_zero_all_ticks;
    uint8_t exact_1tick_delay_ok;
    uint8_t transit_state[LUCT_1B_CONTAINERS];
    int16_t transit_packet[LUCT_1B_CONTAINERS];
    uint8_t transit_sup_to_inf[LUCT_1B_CONTAINERS];
    uint32_t transit_entry_tick[LUCT_1B_CONTAINERS];
    uint8_t last_vd_div8;
    uint8_t last_r_mod8;
    uint8_t last_fase_mod7;
    uint8_t last_pivot_active;
    uint8_t last_window_closed420;
} MotorPosicionalState;

static uint64_t verify_f7_guard_bytes_zero(const MotorPosicionalState *st) {
    uint64_t f7_byte_sum = 0ULL;
    for (uint32_t c = 0u; c < st->container_count; c++) {
        const uint8_t *raw_f7 = (const uint8_t *)&st->contenedores[c].hemisferio_inf[0];
        for (uint32_t b = 0u; b < LUCT_CELL_BYTES; b++) {
            f7_byte_sum += (uint64_t)raw_f7[b];
        }
    }
    return f7_byte_sum;
}

static int alloc_motor_state(
    MotorPosicionalState *st,
    EscalaMode scale_mode,
    PivoteMode pivot_mode,
    CruceMode crossing_mode,
    uint8_t initial_s0
) {
    uint32_t count = (scale_mode == ESCALA_1B) ? LUCT_1B_CONTAINERS : LUCT_1A_CONTAINERS;
    size_t bytes = (size_t)count * sizeof(Contenedor108B);
    void *ptr = NULL;

    if (posix_memalign(&ptr, 64u, bytes) != 0 || ptr == NULL) {
        return -1;
    }
    memset(ptr, 0, bytes);

    st->contenedores = (Contenedor108B *)ptr;
    st->container_count = count;
    st->scale_mode = scale_mode;
    st->pivot_mode = pivot_mode;
    st->crossing_mode = crossing_mode;
    st->tick_count = 0u;
    st->quadrant = 0u;
    st->cycle_index = 0u;
    st->clock20 = 0u;
    st->clock21 = 0u;
    st->window420_count = 0u;
    st->mirror_idx = 0u;
    st->s0_register = initial_s0;
    st->initial_total_load = 0;
    st->support72_accum = 0u;
    st->pivot_hits = 0u;
    st->swap_count = 0u;
    st->respiro55_events = 0u;
    st->crossings_54_55_56 = 0u;
    st->z_shadow_deploys = 0u;
    st->p5_56_1_events = 0u;
    st->max_f7_byte_sum = 0ULL;
    st->f7_guard_zero_all_ticks = 1u;
    st->exact_1tick_delay_ok = 1u;
    memset(st->transit_state, 0, sizeof(st->transit_state));
    memset(st->transit_packet, 0, sizeof(st->transit_packet));
    memset(st->transit_sup_to_inf, 0, sizeof(st->transit_sup_to_inf));
    memset(st->transit_entry_tick, 0, sizeof(st->transit_entry_tick));
    st->last_vd_div8 = (uint8_t)(initial_s0 >> 3);
    st->last_r_mod8 = (uint8_t)(initial_s0 & 0x07u);
    st->last_fase_mod7 = 0u;
    st->last_pivot_active = 0u;
    st->last_window_closed420 = 0u;

    for (uint32_t c = 0u; c < count; c++) {
        Contenedor108B *box = &st->contenedores[c];
        for (uint32_t r = 0u; r < 6u; r++) {
            if (crossing_mode == CRUCE_RESPIRO_55) {
                int16_t load_sup = (r == 5u) ? 0 : ((r == 4u) ? LUCT_HEMISPHERE_CEILING : 36);
                int16_t load_inf = (r == 0u) ? 0 : ((r == 1u) ? LUCT_HEMISPHERE_CEILING : 36);

                if (r == 5u) {
                    box->hemisferio_sup[r].x = 0;
                    box->hemisferio_sup[r].y = 0;
                    box->hemisferio_sup[r].z = 0;
                    box->hemisferio_sup[r].material = (uint8_t)((initial_s0 + c * 3u) & 0x7Fu);
                    box->hemisferio_sup[r].densidad = 0u;
                    box->hemisferio_sup[r].fase = (uint8_t)(c % 7u);
                } else {
                    box->hemisferio_sup[r].x = (int16_t)c;
                    box->hemisferio_sup[r].y = (int16_t)r;
                    box->hemisferio_sup[r].z = load_sup;
                    box->hemisferio_sup[r].material = (uint8_t)((initial_s0 + c * 3u + r) & 0x7Fu);
                    box->hemisferio_sup[r].densidad = (uint8_t)load_sup;
                    box->hemisferio_sup[r].fase = (uint8_t)((c + r) % 7u);
                }

                if (r == 0u) {
                    memset(&box->hemisferio_inf[0], 0, sizeof(Celula9B));
                } else {
                    box->hemisferio_inf[r].x = (int16_t)c;
                    box->hemisferio_inf[r].y = (int16_t)(r + 6u);
                    box->hemisferio_inf[r].z = load_inf;
                    box->hemisferio_inf[r].material = (uint8_t)((initial_s0 + c * 3u + r + 6u) & 0x7Fu);
                    box->hemisferio_inf[r].densidad = (uint8_t)load_inf;
                    box->hemisferio_inf[r].fase = (uint8_t)((c + r + 6u) % 7u);
                }

                st->initial_total_load += (int64_t)load_sup + (int64_t)load_inf;
            } else {
                int16_t load_sup = (r == 5u) ? 18 : 36;
                int16_t load_inf = (r == 0u) ? 18 : 36;

                box->hemisferio_sup[r].x = (int16_t)c;
                box->hemisferio_sup[r].y = (int16_t)r;
                box->hemisferio_sup[r].z = load_sup;
                box->hemisferio_sup[r].material = (uint8_t)((initial_s0 + c * 3u + r) & 0x7Fu);
                box->hemisferio_sup[r].densidad = (uint8_t)load_sup;
                box->hemisferio_sup[r].fase = (uint8_t)((c + r) % 7u);

                box->hemisferio_inf[r].x = (int16_t)c;
                box->hemisferio_inf[r].y = (int16_t)(r + 6u);
                box->hemisferio_inf[r].z = load_inf;
                box->hemisferio_inf[r].material = (uint8_t)((initial_s0 + c * 3u + r + 6u) & 0x7Fu);
                box->hemisferio_inf[r].densidad = (uint8_t)load_inf;
                box->hemisferio_inf[r].fase = (uint8_t)((c + r + 6u) % 7u);

                st->initial_total_load += (int64_t)load_sup + (int64_t)load_inf;
            }
        }
    }

    st->max_f7_byte_sum = verify_f7_guard_bytes_zero(st);
    st->f7_guard_zero_all_ticks = (st->max_f7_byte_sum == 0ULL) ? 1u : 0u;
    return 0;
}

static void free_motor_state(MotorPosicionalState *st) {
    if (st->contenedores != NULL) {
        free(st->contenedores);
        st->contenedores = NULL;
    }
}

static void compute_load_sums(
    const MotorPosicionalState *st,
    int64_t *out_active,
    int64_t *out_f6,
    int64_t *out_f7,
    int64_t *out_total
) {
    int64_t active = 0;
    int64_t f6_sum = 0;
    int64_t f7_sum = 0;

    for (uint32_t c = 0u; c < st->container_count; c++) {
        const Contenedor108B *box = &st->contenedores[c];
        for (uint32_t r = 0u; r < 5u; r++) {
            active += (int64_t)box->hemisferio_sup[r].z;
            active += (int64_t)box->hemisferio_inf[r + 1u].z;
        }
        f6_sum += (int64_t)box->hemisferio_sup[5].z;
        f7_sum += (int64_t)box->hemisferio_inf[0].z;
    }

    *out_active = active;
    *out_f6 = f6_sum;
    *out_f7 = f7_sum;
    *out_total = active + f6_sum + f7_sum;
}

__attribute__((noinline))
static void luct_step_branchless(MotorPosicionalState *st, uint16_t break_swap_mask) {
    uint32_t q = (uint32_t)st->quadrant;
    uint32_t scale_1b = (uint32_t)(st->scale_mode == ESCALA_1B);
    uint32_t c_idx = (scale_1b * (uint32_t)st->cycle_index * LUCT_QUADRANTS) + q;
    Contenedor108B *box = &st->contenedores[c_idx];

    Celula9B *f5 = &box->hemisferio_sup[4];
    Celula9B *f6 = &box->hemisferio_sup[5];
    Celula9B *f7 = &box->hemisferio_inf[0];
    Celula9B *f8 = &box->hemisferio_inf[1];

    uint32_t s0 = (uint32_t)st->s0_register;
    uint32_t vd_div8 = (s0 >> 3) & 0x1Fu;
    uint32_t r_mod8 = s0 & 0x07u;

    uint8_t f_next = (uint8_t)(f6->fase + 1u);
    uint8_t mask_reset = (uint8_t)(0u - (uint8_t)(f_next >= 7u));
    uint8_t next_fase = (uint8_t)(f_next & (uint8_t)(~mask_reset));
    f6->fase = next_fase;
    f7->fase = next_fase;

    uint32_t use_2b = (uint32_t)(st->pivot_mode == PIVOTE_2B);
    uint32_t hit_2a = (uint32_t)((s0 & 0x3Fu) == 40u);
    uint32_t hit_2b = (uint32_t)((vd_div8 & 0x07u) == 5u);
    uint32_t is_pivot = ((1u - use_2b) & hit_2a) | (use_2b & hit_2b);
    st->pivot_hits += is_pivot;

    const Mirror9Entry *mirror = &MIRROR_9_TABLE[st->mirror_idx];
    uint32_t sup_to_inf = (uint32_t)mirror->sup_to_inf;
    uint32_t mask_dir = (uint32_t)(0u - sup_to_inf);

    int32_t f6_z = (int32_t)f6->z;
    int32_t f7_z = (int32_t)f7->z;
    int32_t f5_z = (int32_t)f5->z;
    int32_t f8_z = (int32_t)f8->z;

    int32_t emit_z = (int32_t)((mask_dir & (uint32_t)f6_z) | (~mask_dir & (uint32_t)f7_z));
    int32_t recv_z = (int32_t)((mask_dir & (uint32_t)f7_z) | (~mask_dir & (uint32_t)f6_z));
    int32_t outer_emit_z = (int32_t)((mask_dir & (uint32_t)f5_z) | (~mask_dir & (uint32_t)f8_z));
    int32_t outer_recv_z = (int32_t)((mask_dir & (uint32_t)f8_z) | (~mask_dir & (uint32_t)f5_z));

    uint32_t base_flux = (r_mod8 + 1u) & 0x0Fu;
    uint32_t route_3_2 = (base_flux * 3u) >> 1;
    uint32_t route_10_7 = (uint32_t)LUT_FACTOR_10_7[base_flux];
    uint32_t mask_piv = (uint32_t)(0u - is_pivot);
    int32_t delta_swap = (int32_t)(((mask_piv & route_3_2) | (~mask_piv & route_10_7)) & LUCT_CAMPO15_MASK);

    int32_t p5_active = (int32_t)(outer_emit_z > 56);
    int32_t avail_p5 = outer_emit_z - 36;
    int32_t want_p5 = delta_swap + 1;
    int32_t p5_lt = (int32_t)(avail_p5 < want_p5);
    int32_t push_active = p5_active * ((p5_lt * avail_p5) + ((1 - p5_lt) * want_p5));
    outer_emit_z -= push_active;
    emit_z += push_active;

    int32_t clamp_gt = (int32_t)(delta_swap > emit_z);
    int32_t emit_pos = (int32_t)(emit_z > 0);
    int32_t eff_swap = ((1 - clamp_gt) * delta_swap) + (clamp_gt * emit_pos * emit_z);

    emit_z -= eff_swap;
    recv_z += (eff_swap & (int32_t)break_swap_mask);
    st->swap_count += (uint32_t)(eff_swap > 0);

    int32_t drain_on = (int32_t)(recv_z > 24);
    int32_t return_flux = drain_on * ((recv_z - 18) >> 1);
    recv_z -= return_flux;
    outer_recv_z += return_flux;

    f6->z = (int16_t)((mask_dir & (uint32_t)emit_z) | (~mask_dir & (uint32_t)recv_z));
    f7->z = (int16_t)((mask_dir & (uint32_t)recv_z) | (~mask_dir & (uint32_t)emit_z));
    f5->z = (int16_t)((mask_dir & (uint32_t)outer_emit_z) | (~mask_dir & (uint32_t)outer_recv_z));
    f8->z = (int16_t)((mask_dir & (uint32_t)outer_recv_z) | (~mask_dir & (uint32_t)outer_emit_z));

    f6->densidad = (uint8_t)f6->z;
    f7->densidad = (uint8_t)f7->z;

    st->tick_count++;
    st->support72_accum = ((st->support72_accum + LUCT_CELL0_BYTES - 18u) & 63u) + 18u;

    uint32_t n20 = (uint32_t)st->clock20 + 1u;
    uint32_t m20 = (uint32_t)(0u - (uint32_t)(n20 >= LUCT_CYCLE_SCREEN));
    st->clock20 = (uint8_t)(n20 & ~m20);

    uint32_t n21 = (uint32_t)st->clock21 + 1u;
    uint32_t m21 = (uint32_t)(0u - (uint32_t)(n21 >= LUCT_CYCLE_TORUS));
    st->clock21 = (uint8_t)(n21 & ~m21);

    uint32_t closed_420 = (uint32_t)((st->clock20 == 0u) & (st->clock21 == 0u));
    st->window420_count += closed_420;
    st->last_window_closed420 = (uint8_t)closed_420;
    st->last_vd_div8 = (uint8_t)vd_div8;
    st->last_r_mod8 = (uint8_t)r_mod8;
    st->last_fase_mod7 = next_fase;
    st->last_pivot_active = (uint8_t)is_pivot;

    st->s0_register = (uint8_t)((s0 + 7u + ((uint32_t)eff_swap & 0x03u)) & 0xFFu);
    uint8_t next_q = (uint8_t)((q + 1u) & 0x03u);
    uint32_t wrap_q = (uint32_t)(next_q == 0u) & scale_1b;
    uint8_t next_c = LUT_NEXT_MOD9[st->cycle_index];
    st->cycle_index = (uint8_t)((wrap_q * next_c) + ((1u - wrap_q) * st->cycle_index));
    st->quadrant = next_q;
    st->mirror_idx = LUT_NEXT_MOD10[st->mirror_idx];
}

static void luct_step_respiro55(
    MotorPosicionalState *st,
    uint8_t inject_f7_violation,
    uint8_t inject_extra_bit_55
) {
    uint32_t next_tick = st->tick_count + 1u;
    uint32_t q = (uint32_t)st->quadrant;
    uint32_t scale_1b = (uint32_t)(st->scale_mode == ESCALA_1B);
    uint32_t c_idx = (scale_1b * (uint32_t)st->cycle_index * LUCT_QUADRANTS) + q;

    for (uint32_t c = 0u; c < st->container_count; c++) {
        if (st->transit_state[c] == 55u) {
            if ((next_tick - st->transit_entry_tick[c]) != 1u) {
                st->exact_1tick_delay_ok = 0u;
            }
            Contenedor108B *cbox = &st->contenedores[c];
            Celula9B *cf6 = &cbox->hemisferio_sup[5];

            uint8_t fn = (uint8_t)(cf6->fase + 1u);
            uint8_t mr = (uint8_t)(0u - (uint8_t)(fn >= 7u));
            cf6->fase = (uint8_t)(fn & (uint8_t)(~mr));

            int16_t packet = st->transit_packet[c];
            uint8_t to_inf = st->transit_sup_to_inf[c];
            Celula9B *recv_row = to_inf ? &cbox->hemisferio_inf[1] : &cbox->hemisferio_sup[4];
            Celula9B *adj_row = to_inf ? &cbox->hemisferio_inf[2] : &cbox->hemisferio_sup[3];

            cf6->z = (int16_t)(cf6->z - packet);
            cf6->densidad = (uint8_t)(cf6->z > 0 ? cf6->z : 0);

            int32_t next_recv = (int32_t)recv_row->z + (int32_t)packet;
            if (next_recv > LUCT_MOTHER_FLOOR) {
                int32_t overflow = next_recv - LUCT_MOTHER_FLOOR;
                next_recv = LUCT_MOTHER_FLOOR;
                adj_row->z = (int16_t)((int32_t)adj_row->z + overflow);
                adj_row->densidad = (uint8_t)(adj_row->z > 255 ? 255 : adj_row->z);
                st->p5_56_1_events++;
            }
            recv_row->z = (int16_t)next_recv;
            recv_row->densidad = (uint8_t)(next_recv > 255 ? 255 : next_recv);

            st->transit_packet[c] = 0;
            st->transit_state[c] = 56u;
            st->crossings_54_55_56++;
        } else if (st->transit_state[c] == 56u) {
            st->transit_state[c] = 0u;
        }
    }

    Contenedor108B *box = &st->contenedores[c_idx];
    Celula9B *f4 = &box->hemisferio_sup[3];
    Celula9B *f5 = &box->hemisferio_sup[4];
    Celula9B *f6 = &box->hemisferio_sup[5];
    Celula9B *f7 = &box->hemisferio_inf[0];
    Celula9B *f8 = &box->hemisferio_inf[1];
    Celula9B *f9 = &box->hemisferio_inf[2];

    uint32_t s0 = (uint32_t)st->s0_register;
    uint32_t vd_div8 = (s0 >> 3) & 0x1Fu;
    uint32_t r_mod8 = s0 & 0x07u;
    uint32_t use_2b = (uint32_t)(st->pivot_mode == PIVOTE_2B);
    uint32_t hit_2a = (uint32_t)((s0 & 0x3Fu) == 40u);
    uint32_t hit_2b = (uint32_t)((vd_div8 & 0x07u) == 5u);
    uint32_t is_pivot = ((1u - use_2b) & hit_2a) | (use_2b & hit_2b);
    st->pivot_hits += is_pivot;

    uint8_t f_next = (uint8_t)(f6->fase + 1u);
    uint8_t mask_reset = (uint8_t)(0u - (uint8_t)(f_next >= 7u));
    uint8_t next_fase = (uint8_t)(f_next & (uint8_t)(~mask_reset));
    f6->fase = next_fase;

    const Mirror9Entry *mirror = &MIRROR_9_TABLE[st->mirror_idx];
    uint8_t sup_to_inf = mirror->sup_to_inf;
    Celula9B *emit_row = sup_to_inf ? f5 : f8;
    Celula9B *feed_row = sup_to_inf ? f4 : f9;
    Celula9B *direct_recv = sup_to_inf ? f8 : f5;

    if ((int32_t)emit_row->z < LUCT_HEMISPHERE_CEILING && (int32_t)feed_row->z > 24) {
        int32_t avail = ((int32_t)feed_row->z - 18) >> 1;
        int32_t room = LUCT_HEMISPHERE_CEILING - (int32_t)emit_row->z;
        int32_t pull = (avail < room) ? avail : room;
        if (pull > 0) {
            feed_row->z = (int16_t)((int32_t)feed_row->z - pull);
            feed_row->densidad = (uint8_t)feed_row->z;
            emit_row->z = (int16_t)((int32_t)emit_row->z + pull);
            emit_row->densidad = (uint8_t)emit_row->z;
        }
    }

    uint32_t base_flux = (r_mod8 + 1u) & 0x0Fu;
    uint32_t route_val = is_pivot ? ((base_flux * 3u) >> 1) : (uint32_t)LUT_FACTOR_10_7[base_flux];
    int32_t delta_swap = (int32_t)(route_val & LUCT_CAMPO15_MASK);
    if (delta_swap > (int32_t)emit_row->z) {
        delta_swap = ((int32_t)emit_row->z > 0) ? (int32_t)emit_row->z : 0;
    }

    if (delta_swap > 0) {
        if (inject_f7_violation) {
            emit_row->z = (int16_t)((int32_t)emit_row->z - delta_swap);
            direct_recv->z = (int16_t)((int32_t)direct_recv->z + delta_swap);
            f7->z = (int16_t)delta_swap;
            f7->material = 0x55u;
        } else {
            int32_t extra = inject_extra_bit_55 ? 1 : 0;
            emit_row->z = (int16_t)((int32_t)emit_row->z - delta_swap);
            emit_row->densidad = (uint8_t)(emit_row->z > 0 ? emit_row->z : 0);

            f6->z = (int16_t)((int32_t)f6->z + delta_swap + extra);
            f6->densidad = (uint8_t)(f6->z > 255 ? 255 : f6->z);
            f6->x = (int16_t)((f6->x + 1) & 0x7FFF);
            st->z_shadow_deploys++;

            st->transit_state[c_idx] = 55u;
            st->transit_packet[c_idx] = (int16_t)(delta_swap + extra);
            st->transit_sup_to_inf[c_idx] = sup_to_inf;
            st->transit_entry_tick[c_idx] = next_tick;
            st->respiro55_events++;
            st->swap_count++;
        }
    }

    uint64_t f7_sum = verify_f7_guard_bytes_zero(st);
    if (f7_sum > st->max_f7_byte_sum) st->max_f7_byte_sum = f7_sum;
    if (f7_sum != 0ULL) st->f7_guard_zero_all_ticks = 0u;

    st->tick_count++;
    st->support72_accum = ((st->support72_accum + LUCT_CELL0_BYTES - 18u) & 63u) + 18u;

    uint32_t n20 = (uint32_t)st->clock20 + 1u;
    uint32_t m20 = (uint32_t)(0u - (uint32_t)(n20 >= LUCT_CYCLE_SCREEN));
    st->clock20 = (uint8_t)(n20 & ~m20);

    uint32_t n21 = (uint32_t)st->clock21 + 1u;
    uint32_t m21 = (uint32_t)(0u - (uint32_t)(n21 >= LUCT_CYCLE_TORUS));
    st->clock21 = (uint8_t)(n21 & ~m21);

    uint32_t closed_420 = (uint32_t)((st->clock20 == 0u) & (st->clock21 == 0u));
    st->window420_count += closed_420;
    st->last_window_closed420 = (uint8_t)closed_420;
    st->last_vd_div8 = (uint8_t)vd_div8;
    st->last_r_mod8 = (uint8_t)r_mod8;
    st->last_fase_mod7 = next_fase;
    st->last_pivot_active = (uint8_t)is_pivot;

    st->s0_register = (uint8_t)((s0 + 7u + ((uint32_t)delta_swap & 0x03u)) & 0xFFu);
    uint8_t next_q = (uint8_t)((q + 1u) & 0x03u);
    uint32_t wrap_q = (uint32_t)(next_q == 0u) & scale_1b;
    uint8_t next_c = LUT_NEXT_MOD9[st->cycle_index];
    st->cycle_index = (uint8_t)((wrap_q * next_c) + ((1u - wrap_q) * st->cycle_index));
    st->quadrant = next_q;
    st->mirror_idx = LUT_NEXT_MOD10[st->mirror_idx];
}

static int is_prime_int(int n) {
    if (n < 2) return 0;
    if (n == 2 || n == 3) return 1;
    if ((n & 1) == 0 || (n % 3) == 0) return 0;
    for (int d = 5; d * d <= n; d += 6) {
        if ((n % d) == 0 || (n % (d + 2)) == 0) return 0;
    }
    return 1;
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

typedef struct {
    double celdas[4][12][9];
    uint32_t clock20;
    uint32_t clock21;
    uint32_t quadrant;
    uint32_t s0;
} BaselineStruct_4x108B;

static double baseline_4x108b_step(BaselineStruct_4x108B *base) {
    uint32_t q_idx = base->quadrant;
    uint32_t s0 = base->s0;
    uint32_t q = s0 >> 3;
    uint32_t r = s0 & 0x07u;

    for (uint32_t c = 0u; c < 4u; c++) {
        base->celdas[c][5][8] += 1.0;
        if (base->celdas[c][5][8] >= 7.0) {
            base->celdas[c][5][8] = 0.0;
        }
    }

    double flux = ((s0 & 0x3Fu) == 40u)
        ? ((double)(r + 1u) * 1.5)
        : ((double)(r + 1u) * (10.0 / 7.0));
    double room = 54.0 - base->celdas[q_idx][5][2];
    double mv = (flux <= room) ? flux : room;
    if (mv > 0.0) {
        if (base->celdas[q_idx][4][2] >= mv) {
            base->celdas[q_idx][4][2] -= mv;
            base->celdas[q_idx][5][2] += mv;
        }
    }
    if (base->celdas[q_idx][5][2] > 0.0) {
        double ret = base->celdas[q_idx][5][2] * 0.5;
        base->celdas[q_idx][5][2] -= ret;
        base->celdas[q_idx][4][2] += ret;
    }

    base->clock20 = (base->clock20 + 1u >= 20u) ? 0u : (base->clock20 + 1u);
    base->clock21 = (base->clock21 + 1u >= 21u) ? 0u : (base->clock21 + 1u);
    base->quadrant = (q_idx + 1u) & 0x03u;
    base->s0 = (s0 + 7u + ((uint32_t)q & 0x03u)) & 0xFFu;
    return base->celdas[q_idx][5][2] + base->celdas[q_idx][4][2];
}

int main(void) {
    MotorPosicionalState st;
    if (alloc_motor_state(&st, ESCALA_1A, PIVOTE_2A, CRUCE_DIRECTO, 40u) != 0) {
        fprintf(stderr, "Error al alinear memoria 64B.\n");
        return 1;
    }

    FILE *f_est = fopen("motor_posicional_estados.csv", "w");
    if (!f_est) {
        free_motor_state(&st);
        return 1;
    }
    fprintf(
        f_est,
        "tick,escala,pivote_modo,modo_cruce,cuadrante,s0,vd_div8,r_mod8,pivote_activo,fase_mod7,reloj_20,reloj_21,ventana_420,carga_activos_90B,f6_transito_9B,f7_guarda_9B,carga_total_108B,delta_t0,espejo_k,espejo_izq,espejo_der,espejo_diff\n"
    );

    int64_t delta_420 = 0, delta_4200 = 0;
    uint8_t c20_420 = 255u, c21_420 = 255u, c20_4200 = 255u, c21_4200 = 255u;

    for (uint32_t i = 0u; i < 4200u; i++) {
        uint8_t q_before = st.quadrant;
        uint8_t s0_before = st.s0_register;
        const Mirror9Entry *m = &MIRROR_9_TABLE[st.mirror_idx];

        luct_step_branchless(&st, 0xFFFFu);

        int64_t act = 0, f6 = 0, f7 = 0, tot = 0;
        compute_load_sums(&st, &act, &f6, &f7, &tot);
        int64_t delta = tot - st.initial_total_load;
        if (delta != 0) {
            fprintf(stderr, "FALLO I2 en tick %u: delta=%lld\n", st.tick_count, (long long)delta);
            fclose(f_est);
            free_motor_state(&st);
            return 2;
        }
        if (st.tick_count == 420u) {
            delta_420 = delta;
            c20_420 = st.clock20;
            c21_420 = st.clock21;
        }
        if (st.tick_count == 4200u) {
            delta_4200 = delta;
            c20_4200 = st.clock20;
            c21_4200 = st.clock21;
        }
        if (st.tick_count <= 16u || st.last_window_closed420 || (st.tick_count % 35u) == 0u) {
            fprintf(
                f_est,
                "%u,1A,2A,directo,%u,%u,%u,%u,%u,%u,%u,%u,%u,%lld,%lld,%lld,%lld,%lld,%u,%s,%s,%d\n",
                st.tick_count, q_before, s0_before, st.last_vd_div8, st.last_r_mod8,
                st.last_pivot_active, st.last_fase_mod7, st.clock20, st.clock21,
                st.last_window_closed420, (long long)act, (long long)f6, (long long)f7,
                (long long)tot, (long long)delta, m->k, m->left_pair, m->right_pair,
                (int)m->signed_diff
            );
        }
    }

    const EscalaMode escalas[2] = { ESCALA_1A, ESCALA_1B };
    const uint32_t horizontes[2] = { 420u, 4200u };
    int acceptance_ok = 1;

    fprintf(f_est, "\nrespiro_escala,ticks,max_delta,f7_zero_all,max_f7_bytes,delay1tick,c20,c21,cruces_54_55_56,z_shadow,p5_56_1\n");
    for (int e = 0; e < 2; e++) {
        for (int h = 0; h < 2; h++) {
            MotorPosicionalState rsim;
            alloc_motor_state(&rsim, escalas[e], PIVOTE_2A, CRUCE_RESPIRO_55, 40u);
            int64_t max_delta = 0;
            for (uint32_t t = 0u; t < horizontes[h]; t++) {
                luct_step_respiro55(&rsim, 0u, 0u);
                int64_t act = 0, f6 = 0, f7 = 0, tot = 0;
                compute_load_sums(&rsim, &act, &f6, &f7, &tot);
                int64_t d = tot - rsim.initial_total_load;
                int64_t abs_d = d < 0 ? -d : d;
                if (abs_d > max_delta) max_delta = abs_d;
            }
            if (max_delta != 0 || !rsim.f7_guard_zero_all_ticks || !rsim.exact_1tick_delay_ok ||
                rsim.clock20 != 0u || rsim.clock21 != 0u) {
                acceptance_ok = 0;
            }
            const char *esc_name = (escalas[e] == ESCALA_1A) ? "1A" : "1B";
            printf("[RESPIRO_55 %s t=%u] max_delta=%lld f7_zero_all=%u max_f7_bytes=%llu delay1tick=%u c20=%u c21=%u cruces_54_55_56=%u z_shadow=%u p5_56_1=%u\n",
                   esc_name, horizontes[h], (long long)max_delta, rsim.f7_guard_zero_all_ticks,
                   (unsigned long long)rsim.max_f7_byte_sum, rsim.exact_1tick_delay_ok,
                   rsim.clock20, rsim.clock21, rsim.crossings_54_55_56,
                   rsim.z_shadow_deploys, rsim.p5_56_1_events);
            fprintf(f_est, "%s,%u,%lld,%u,%llu,%u,%u,%u,%u,%u,%u\n",
                    esc_name, horizontes[h], (long long)max_delta, rsim.f7_guard_zero_all_ticks,
                    (unsigned long long)rsim.max_f7_byte_sum, rsim.exact_1tick_delay_ok,
                    rsim.clock20, rsim.clock21, rsim.crossings_54_55_56,
                    rsim.z_shadow_deploys, rsim.p5_56_1_events);
            free_motor_state(&rsim);
        }
    }

    MotorPosicionalState cn1;
    alloc_motor_state(&cn1, ESCALA_1A, PIVOTE_2A, CRUCE_DIRECTO, 40u);
    for (int i = 0; i < 10; i++) luct_step_branchless(&cn1, 0x0000u);
    int64_t act_cn1 = 0, f6_cn1 = 0, f7_cn1 = 0, tot_cn1 = 0;
    compute_load_sums(&cn1, &act_cn1, &f6_cn1, &f7_cn1, &tot_cn1);
    int64_t cn1_delta = tot_cn1 - cn1.initial_total_load;
    free_motor_state(&cn1);

    uint32_t cn2_8x9 = max_binary_conv_col(8u, 9u);
    uint32_t cn2_3x3 = max_binary_conv_col(3u, 3u);

    MotorPosicionalState cn3;
    alloc_motor_state(&cn3, ESCALA_1A, PIVOTE_2A, CRUCE_DIRECTO, 40u);
    for (int i = 0; i < 419; i++) luct_step_branchless(&cn3, 0xFFFFu);
    uint8_t cn3_c20_419 = cn3.clock20, cn3_c21_419 = cn3.clock21;
    luct_step_branchless(&cn3, 0xFFFFu);
    uint8_t cn3_c20_420 = cn3.clock20, cn3_c21_420 = cn3.clock21;
    free_motor_state(&cn3);

    MotorPosicionalState cn4;
    alloc_motor_state(&cn4, ESCALA_1A, PIVOTE_2A, CRUCE_RESPIRO_55, 40u);
    luct_step_respiro55(&cn4, 1u, 0u);
    uint64_t cn4_f7_bytes = verify_f7_guard_bytes_zero(&cn4);
    int cn4_ok = (cn4_f7_bytes != 0ULL) && (cn4.f7_guard_zero_all_ticks == 0u);
    free_motor_state(&cn4);

    MotorPosicionalState cn5;
    alloc_motor_state(&cn5, ESCALA_1A, PIVOTE_2A, CRUCE_RESPIRO_55, 40u);
    luct_step_respiro55(&cn5, 0u, 1u);
    int64_t act_cn5 = 0, f6_cn5 = 0, f7_cn5 = 0, tot_cn5 = 0;
    compute_load_sums(&cn5, &act_cn5, &f6_cn5, &f7_cn5, &tot_cn5);
    int64_t cn5_delta = tot_cn5 - cn5.initial_total_load;
    int cn5_ok = (cn5_delta != 0);
    free_motor_state(&cn5);

    int cn_ok = (cn1_delta != 0) && (cn2_8x9 == 1u && cn2_3x3 > 1u) &&
                ((cn3_c20_419 != 0u || cn3_c21_419 != 0u) && cn3_c20_420 == 0u && cn3_c21_420 == 0u) &&
                cn4_ok && cn5_ok;

    fprintf(f_est, "\ncontrol_negativo,estado,detalle\n");
    fprintf(f_est, "CN1_ruptura_SWAP,%s,delta=%lld\n", (cn1_delta != 0) ? "DETECTADO" : "FALLO", (long long)cn1_delta);
    fprintf(f_est, "CN2_acarreo_binario,%s,8x9=%u_3x3=%u\n", (cn2_8x9 == 1u && cn2_3x3 > 1u) ? "DETECTADO" : "FALLO", cn2_8x9, cn2_3x3);
    fprintf(f_est, "CN3_desfase_419_420,%s,t419=(%u:%u)_t420=(%u:%u)\n",
            ((cn3_c20_419 != 0u || cn3_c21_419 != 0u) && cn3_c20_420 == 0u && cn3_c21_420 == 0u) ? "DETECTADO" : "FALLO",
            cn3_c20_419, cn3_c21_419, cn3_c20_420, cn3_c21_420);
    fprintf(f_est, "CN4_violacion_guarda_F7,%s,f7_bytes=%llu\n", cn4_ok ? "DETECTADO" : "FALLO", (unsigned long long)cn4_f7_bytes);
    fprintf(f_est, "CN5_bit_extra_paso_55,%s,delta=%lld\n", cn5_ok ? "RECHAZADO" : "FALLO", (long long)cn5_delta);

    fprintf(f_est, "\nk,cand_menos,cand_mas,criba_x,criba_y\n");
    int sx = 0, sy = 0;
    for (int k = 1; k <= 6; k++) {
        int m = 6 * k - 1, p = 6 * k + 1;
        int mp = is_prime_int(m), pp = is_prime_int(p);
        if (mp) sx++;
        if (pp) sy++;
        printf("[6k+-1] k=%d (6k-1=%d:%s, 6k+1=%d:%s) -> recta=(%d,%d) criba=(%d,%d)\n",
               k, m, mp ? "P" : "C", p, pp ? "P" : "C", k, k, sx, sy);
        fprintf(f_est, "%d,%d,%d,%d,%d\n", k, m, p, sx, sy);
    }
    fclose(f_est);

    enum { RUNS = 15, BENCH_STEPS = 200000 };
    double luct_ns[RUNS], base_ns[RUNS];
    uint64_t sink_int = 0ULL;
    double sink_dbl = 0.0;

    BaselineStruct_4x108B base_st;
    memset(&base_st, 0, sizeof(base_st));
    for (uint32_t c = 0u; c < 4u; c++) {
        for (uint32_t rr = 0u; rr < 12u; rr++) {
            base_st.celdas[c][rr][2] = 36.0;
        }
    }
    base_st.s0 = 40u;

    for (int r = 0; r < RUNS; r++) {
        uint64_t t0 = now_ns();
        for (int i = 0; i < BENCH_STEPS; i++) {
            luct_step_branchless(&st, 0xFFFFu);
        }
        uint64_t t1 = now_ns();
        luct_ns[r] = (double)(t1 - t0) / (double)BENCH_STEPS;
        sink_int += (uint64_t)st.contenedores[0].hemisferio_sup[5].z;

        double acc = 0.0;
        uint64_t b0 = now_ns();
        for (int i = 0; i < BENCH_STEPS; i++) {
            acc += baseline_4x108b_step(&base_st);
        }
        uint64_t b1 = now_ns();
        base_ns[r] = (double)(b1 - b0) / (double)BENCH_STEPS;
        sink_dbl += acc;
    }

    qsort(luct_ns, RUNS, sizeof(double), cmp_double);
    qsort(base_ns, RUNS, sizeof(double), cmp_double);

    FILE *f_time = fopen("motor_posicional_tiempos.csv", "w");
    if (f_time) {
        fprintf(f_time, "modulo,mediana_ns_por_paso,razon_vs_base,sink_int,sink_dbl\n");
        fprintf(f_time, "Contenedor108B_branchless,%.3f,%.3f,%llu,%.2f\n",
                luct_ns[RUNS / 2],
                luct_ns[RUNS / 2] / (base_ns[RUNS / 2] > 0.0 ? base_ns[RUNS / 2] : 1.0),
                (unsigned long long)sink_int, sink_dbl);
        fprintf(f_time, "BaselineStruct_4x108B_double,%.3f,1.000,0,0.00\n", base_ns[RUNS / 2]);
        fclose(f_time);
    }

    printf("[108B C99] sizeof(Celula9B)=%zu sizeof(BloqueL1_64B)=%zu sizeof(Contenedor108B)=%zu\n",
           sizeof(Celula9B), sizeof(BloqueL1_64B), sizeof(Contenedor108B));
    printf("[DIRECTO 1A] t=420 delta=%lld reloj20=%u reloj21=%u | t=4200 delta=%lld reloj20=%u reloj21=%u\n",
           (long long)delta_420, c20_420, c21_420, (long long)delta_4200, c20_4200, c21_4200);
    printf("[CN1-CN5] all_ok=%d | CN1 delta=%lld | CN2 8x9=%u 3x3=%u | CN3 t419=(%u,%u) t420=(%u,%u) | CN4 f7_bytes=%llu | CN5 delta=%lld\n",
           cn_ok, (long long)cn1_delta, cn2_8x9, cn2_3x3, cn3_c20_419, cn3_c21_419,
           cn3_c20_420, cn3_c21_420, (unsigned long long)cn4_f7_bytes, (long long)cn5_delta);

    free_motor_state(&st);
    return (cn_ok && acceptance_ok) ? 0 : 3;
}
