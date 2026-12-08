/* ============================================================================
 * LUCT ADAPTIVE MIDDLEWARE - IMPLEMENTACION NUCLEO C99 (DETERMINISTA)
 * ============================================================================ */

#include "luct_mw_core.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

static const uint8_t luct_lut_next7[8] = { 1, 2, 3, 4, 5, 6, 0, 0 };
static const uint8_t luct_lut_tape[8]  = { 0, 1, 4, 2, 8, 5, 7, 0 };
static const uint8_t luct_lut_move[8]  = { 0x00, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0x00 };
static uint8_t luct_lut_dr9[766];
static uint8_t luct_lut_popcount[256];
static uint8_t luct_lut_mod5[256];
static int8_t  luct_lut_dx[64];
static int8_t  luct_lut_dy[64];
static int8_t  luct_lut_dz[64];
static int     luct_tables_ready = 0;

void luct_mw_init_tables(void) {
    int i, oct, r;
    if (luct_tables_ready) return;

    luct_lut_dr9[0] = 0U;
    for (i = 1; i < 766; i++) {
        luct_lut_dr9[i] = (uint8_t)(1 + ((i - 1) % 9));
    }
    for (i = 0; i < 256; i++) {
        uint8_t c = 0U, v = (uint8_t)i;
        while (v) {
            c = (uint8_t)(c + (v & 1U));
            v >>= 1;
        }
        luct_lut_popcount[i] = c;
        luct_lut_mod5[i] = (uint8_t)(i % 5);
    }
    for (oct = 0; oct < 8; oct++) {
        int8_t sx = (oct & 1) ? 1 : -1;
        int8_t sy = (oct & 2) ? 1 : -1;
        int8_t sz = (oct & 4) ? 1 : -1;
        for (r = 0; r < 8; r++) {
            int idx = (oct << 3) | r;
            int8_t dx = 0, dy = 0, dz = 0;
            switch (r) {
                case 0: dx = sx; break;
                case 2: dy = sy; break;
                case 6: dz = sz; break;
                case 4: break;
                case 1: dx = sx; dy = sy; break;
                case 3: dx = sx; dz = sz; break;
                case 5: dy = sy; dz = sz; break;
                default: dx = sx; dy = sy; dz = sz; break;
            }
            luct_lut_dx[idx] = dx;
            luct_lut_dy[idx] = dy;
            luct_lut_dz[idx] = dz;
        }
    }
    luct_tables_ready = 1;
}

uint32_t luct_mw_tables_bytes(void) {
    return (uint32_t)(
        sizeof(luct_lut_next7) +
        sizeof(luct_lut_tape) +
        sizeof(luct_lut_move) +
        sizeof(luct_lut_dr9) +
        sizeof(luct_lut_popcount) +
        sizeof(luct_lut_mod5) +
        sizeof(luct_lut_dx) +
        sizeof(luct_lut_dy) +
        sizeof(luct_lut_dz)
    );
}

void luct_mw_cell_init(luct_cell_t *c, uint8_t x, uint8_t y, uint8_t z,
                       uint8_t t, uint8_t m, uint8_t id, uint8_t enlace) {
    if (!c) return;
    if (!luct_tables_ready) luct_mw_init_tables();
    c->pos_x = x;
    c->pos_y = y;
    c->pos_z = z;
    c->t_mod7 = (uint8_t)(t % 7U);
    c->m_div8 = m;
    c->id_clase = id;
    c->enlace_c0 = enlace;
    c->s_root9 = luct_lut_dr9[(uint16_t)x + (uint16_t)y + (uint16_t)z];
    c->densidad = luct_lut_popcount[m];
}

void luct_mw_cell_step(luct_cell_t *cell) {
    uint8_t  t = cell->t_mod7 & 0x07U;
    uint8_t  over = cell->id_clase & cell->enlace_c0;
    uint8_t  flow_mask = (uint8_t)~(uint8_t)(-(int8_t)(over != 0U));
    uint8_t  move_mask = luct_lut_move[t] & flow_mask;
    uint16_t sum_prev = (uint16_t)cell->pos_x + (uint16_t)cell->pos_y + (uint16_t)cell->pos_z;
    uint8_t  oct = (uint8_t)(sum_prev & 0x07U);
    uint8_t  idx = (uint8_t)((oct << 3) | (cell->m_div8 & 0x07U));

    cell->pos_x = (uint8_t)(cell->pos_x + (luct_lut_dx[idx] & move_mask));
    cell->pos_y = (uint8_t)(cell->pos_y + (luct_lut_dy[idx] & move_mask));
    cell->pos_z = (uint8_t)(cell->pos_z + (luct_lut_dz[idx] & move_mask));
    cell->m_div8 = (uint8_t)(cell->m_div8 + luct_lut_tape[t] + (over & 0x07U));
    cell->densidad = luct_lut_popcount[cell->m_div8];
    cell->t_mod7 = luct_lut_next7[t];
    cell->s_root9 = luct_lut_dr9[(uint16_t)cell->pos_x + (uint16_t)cell->pos_y + (uint16_t)cell->pos_z];
    cell->enlace_c0 = (uint8_t)(cell->enlace_c0 + 73U + luct_lut_mod5[cell->m_div8]);
}

uint64_t luct_mw_fnv1a64(const void *data, size_t len) {
    const uint8_t *p = (const uint8_t *)data;
    uint64_t h = 14695981039346656037ULL;
    size_t i;
    for (i = 0U; i < len; i++) {
        h ^= (uint64_t)p[i];
        h *= 1099511628211ULL;
    }
    return h;
}

uint32_t luct_mw_route_l1(uint64_t key_hash, uint32_t tick) {
    uint64_t base = key_hash % (uint64_t)LUCT_MW_RING_L1;
    uint64_t step = ((uint64_t)tick * (uint64_t)LUCT_MW_STRIDE_COPRIME) % (uint64_t)LUCT_MW_RING_L1;
    return (uint32_t)((base + step) % (uint64_t)LUCT_MW_RING_L1);
}

uint32_t luct_mw_route_l2(uint64_t key_hash, uint32_t tick) {
    uint64_t base = key_hash % (uint64_t)LUCT_MW_RING_L2;
    uint64_t step = ((uint64_t)tick * (uint64_t)LUCT_MW_STRIDE_COPRIME) % (uint64_t)LUCT_MW_RING_L2;
    return (uint32_t)((base + step) % (uint64_t)LUCT_MW_RING_L2);
}

void luct_mw_compute_budget(const luct_hw_profile_t *hw, luct_mw_budget_t *out) {
    uint64_t total_mb = 4096ULL;
    uint64_t avail_mb = 1536ULL;
    uint32_t threads = 4U;
    uint8_t  hdd = 0U;
    uint64_t safe_pool_mb;

    if (!out) return;
    if (hw) {
        total_mb = hw->ram_total_mb > 0ULL ? hw->ram_total_mb : 4096ULL;
        avail_mb = hw->ram_avail_mb > 0ULL ? hw->ram_avail_mb : (total_mb / 3ULL);
        threads  = hw->cpu_threads > 0U ? hw->cpu_threads : 4U;
        hdd      = hw->disk_has_seek_penalty ? 1U : 0U;
    }

    if (total_mb <= 8500ULL) {
        out->tier = LUCT_TIER_LOW;
        safe_pool_mb = (avail_mb * 8ULL) / 100ULL;
        if (safe_pool_mb < 64ULL) safe_pool_mb = 64ULL;
        if (safe_pool_mb > 384ULL) safe_pool_mb = 384ULL;
        out->l1_budget_mb     = (uint32_t)((safe_pool_mb * 45ULL) / 100ULL);
        out->l2_budget_mb     = (uint32_t)(safe_pool_mb - out->l1_budget_mb);
        out->l2_window_mb     = hdd ? 16U : 12U;
        out->l1_max_file_kb   = 4096U;
        out->l2_max_file_mb   = 256U;
        out->prefetch_workers = 1U;
        out->scan_interval_ms = 750U;
    } else if (total_mb <= 16800ULL) {
        out->tier = LUCT_TIER_MID;
        safe_pool_mb = (avail_mb * 15ULL) / 100ULL;
        if (safe_pool_mb < 192ULL) safe_pool_mb = 192ULL;
        if (safe_pool_mb > 1024ULL) safe_pool_mb = 1024ULL;
        out->l1_budget_mb     = (uint32_t)((safe_pool_mb * 35ULL) / 100ULL);
        out->l2_budget_mb     = (uint32_t)(safe_pool_mb - out->l1_budget_mb);
        out->l2_window_mb     = hdd ? 32U : 24U;
        out->l1_max_file_kb   = 4096U;
        out->l2_max_file_mb   = 512U;
        out->prefetch_workers = (threads >= 8U) ? 2U : 1U;
        out->scan_interval_ms = 500U;
    } else {
        out->tier = LUCT_TIER_HIGH;
        safe_pool_mb = (avail_mb * 22ULL) / 100ULL;
        if (safe_pool_mb < 384ULL) safe_pool_mb = 384ULL;
        if (safe_pool_mb > 2560ULL) safe_pool_mb = 2560ULL;
        out->l1_budget_mb     = (uint32_t)((safe_pool_mb * 30ULL) / 100ULL);
        out->l2_budget_mb     = (uint32_t)(safe_pool_mb - out->l1_budget_mb);
        out->l2_window_mb     = hdd ? 64U : 48U;
        out->l1_max_file_kb   = 4096U;
        out->l2_max_file_mb   = 1024U;
        out->prefetch_workers = (threads >= 8U) ? 2U : 1U;
        out->scan_interval_ms = 500U;
    }
}

const char *luct_mw_tier_label(luct_container_tier_t tier) {
    switch (tier) {
        case LUCT_TIER_LOW:  return "Gama Baja (Conservador)";
        case LUCT_TIER_MID:  return "Gama Media (Equilibrado)";
        case LUCT_TIER_HIGH: return "Gama Alta (Maximo Flujo)";
        default:             return "Adaptativo";
    }
}

int luct_mw_run_selftest(int verbose) {
    int fails = 0;
    uint32_t i, unique_l1 = 0U, unique_l2 = 0U;
    uint8_t *seen_l1 = NULL;
    uint8_t *seen_l2 = NULL;
    luct_cell_t c;
    uint32_t ticks = 0U;
    luct_hw_profile_t hw_low, hw_mid, hw_high;
    luct_mw_budget_t b_low, b_mid, b_high;

    luct_mw_init_tables();

    /* [1] Tamano de celula = 9 bytes y tablas = 1494 bytes */
    if (sizeof(luct_cell_t) != 9U || luct_mw_tables_bytes() != 1494U) {
        fails++;
    }

    /* [2] Reloj exacto de periodo 1792 */
    luct_mw_cell_init(&c, 0U, 0U, 0U, 0U, 0U, 0U, 0U);
    do {
        luct_mw_cell_step(&c);
        ticks++;
    } while (!(c.t_mod7 == 0U && c.m_div8 == 0U) && ticks < 100000U);
    if (ticks != LUCT_MW_CLOCK_PERIOD) {
        fails++;
    }

    /* [3] Cobertura biyectiva completa del anillo L1 (4032) con paso +5 */
    seen_l1 = (uint8_t *)calloc(LUCT_MW_RING_L1, 1U);
    seen_l2 = (uint8_t *)calloc(LUCT_MW_RING_L2, 1U);
    if (!seen_l1 || !seen_l2) {
        free(seen_l1);
        free(seen_l2);
        return 1;
    }

    for (i = 0U; i < LUCT_MW_RING_L1; i++) {
        uint32_t pos = luct_mw_route_l1(0ULL, i);
        if (!seen_l1[pos]) {
            seen_l1[pos] = 1U;
            unique_l1++;
        }
    }
    if (unique_l1 != LUCT_MW_RING_L1) fails++;

    /* [4] Cobertura biyectiva completa del anillo L2 (36288 = 4032 * 9) con paso +5 */
    for (i = 0U; i < LUCT_MW_RING_L2; i++) {
        uint32_t pos = luct_mw_route_l2(0ULL, i);
        if (!seen_l2[pos]) {
            seen_l2[pos] = 1U;
            unique_l2++;
        }
    }
    if (unique_l2 != LUCT_MW_RING_L2) fails++;

    free(seen_l1);
    free(seen_l2);

    /* [5] Escalado de contenedor Baja / Media / Alta */
    memset(&hw_low, 0, sizeof(hw_low));
    hw_low.ram_total_mb = 8192ULL; hw_low.ram_avail_mb = 2800ULL; hw_low.cpu_threads = 4U; hw_low.disk_has_seek_penalty = 1U;
    memset(&hw_mid, 0, sizeof(hw_mid));
    hw_mid.ram_total_mb = 16384ULL; hw_mid.ram_avail_mb = 8000ULL; hw_mid.cpu_threads = 8U; hw_mid.disk_has_seek_penalty = 0U;
    memset(&hw_high, 0, sizeof(hw_high));
    hw_high.ram_total_mb = 20480ULL; hw_high.ram_avail_mb = 11000ULL; hw_high.cpu_threads = 16U; hw_high.disk_has_seek_penalty = 0U;

    luct_mw_compute_budget(&hw_low, &b_low);
    luct_mw_compute_budget(&hw_mid, &b_mid);
    luct_mw_compute_budget(&hw_high, &b_high);

    if (!(b_low.tier == LUCT_TIER_LOW && b_mid.tier == LUCT_TIER_MID && b_high.tier == LUCT_TIER_HIGH)) {
        fails++;
    }
    if (!(b_low.l2_budget_mb < b_mid.l2_budget_mb && b_mid.l2_budget_mb < b_high.l2_budget_mb)) {
        fails++;
    }

    if (verbose) {
        printf("== AUTOTEST LUCT ADAPTIVE MIDDLEWARE v%s ==\n", LUCT_MW_VERSION_STR);
        printf("[1] sizeof(luct_cell_t) = %zu B | tablas ROM = %u B\n", sizeof(luct_cell_t), luct_mw_tables_bytes());
        printf("[2] Reloj celular periodo = %u ticks (esperado %u)\n", ticks, LUCT_MW_CLOCK_PERIOD);
        printf("[3] Anillo L1 (4032 = mcm(63,64)) paso +5 -> %u / %u posiciones unicas\n", unique_l1, LUCT_MW_RING_L1);
        printf("[4] Anillo L2 (36288 = 4032*9, mod 81) paso +5 -> %u / %u posiciones unicas\n", unique_l2, LUCT_MW_RING_L2);
        printf("[5] Presupuesto adaptativo: Baja=%u+%u MB | Media=%u+%u MB | Alta(20GB)=%u+%u MB\n",
               b_low.l1_budget_mb, b_low.l2_budget_mb,
               b_mid.l1_budget_mb, b_mid.l2_budget_mb,
               b_high.l1_budget_mb, b_high.l2_budget_mb);
        printf("== RESULTADO: %s ==\n", fails ? "CON FALLOS" : "100% EXACTO");
    }

    return fails ? 1 : 0;
}
