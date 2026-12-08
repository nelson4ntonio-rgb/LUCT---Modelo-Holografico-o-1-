#include "luct_boost_cell.h"
#include <string.h>

/* ============================================================================
 * TABLAS ROM L1 (Aritmetica modular Z7* y Campo 15 sin divisiones en runtime)
 * ============================================================================ */

static const uint8_t LUCT_LUT_NEXT7[8] = {
    1U, 2U, 3U, 4U, 5U, 6U, 0U, 0U
};

static const uint8_t LUCT_LUT_MOD15_NEXT[16] = {
    1U, 2U, 3U, 4U, 5U, 6U, 7U, 8U, 9U, 10U, 11U, 12U, 13U, 14U, 0U, 0U
};

/* Sumideros estaticos por franja/fallback para absorcion branchless de copias nulas */
static uint8_t g_luct_dummy_zero_block[LUCT_BLOCK_SIZE];
static uint8_t g_luct_dummy_sink_block[LUCT_BLOCK_SIZE];

uint64_t luct_fnv1a_64(const uint8_t *data, size_t len) {
    uint64_t hash = 14695981039346656037ULL;
    size_t i;
    const uint8_t *ptr_opts[2];
    const uint8_t *safe_ptr;
    size_t safe_len;

    ptr_opts[0] = g_luct_dummy_zero_block;
    ptr_opts[1] = data;
    safe_ptr = ptr_opts[(size_t)(data != NULL)];
    safe_len = len * (size_t)(data != NULL);

    for (i = 0U; i < safe_len; i++) {
        hash ^= (uint64_t)safe_ptr[i];
        hash *= 1099511628211ULL;
    }
    return hash;
}

uint8_t luct_digital_root9_o1(uint32_t val) {
    uint32_t nz = (uint32_t)(val != 0U);
    return (uint8_t)(nz * (((val - nz) % 9U) + 1U));
}

/* Mapeo determinista de superpagina (block_key >> 8) a una de las 1024 franjas */
uint32_t luct_cache_stripe_for_key(uint64_t block_key) {
    uint64_t superpage_key = block_key >> 8U;
    uint64_t mixed = superpage_key ^ (superpage_key >> 11U) ^ (superpage_key >> 23U);
    return (uint32_t)(mixed & (uint64_t)LUCT_LOCK_STRIPE_MASK);
}

/* ============================================================================
 * BYPASS POR NEGACION SIMETRICA: CERO if / else / ? : / float
 * ============================================================================ */
uint8_t luct_resolve_read_branchless(
    luct_vfs_cell_t *cell,
    uint8_t req_signature,
    const uint8_t *ram_buffer,
    uint8_t *out_dest,
    size_t block_size
) {
    luct_vfs_cell_t dummy_cell;
    luct_vfs_cell_t *cell_opts[2];
    luct_vfs_cell_t *c;
    const uint8_t *src_opts[2];
    uint8_t *dst_opts[2];
    uint8_t diff_sig;
    uint8_t is_known;
    uint8_t match_mask;
    uint8_t bypass_gate;
    uint8_t is_hit;
    uint8_t is_miss;
    uint8_t hit_mask;
    uint8_t miss_mask;
    size_t valid_ptrs;
    size_t copy_len;

    memset(&dummy_cell, 0, sizeof(dummy_cell));
    cell_opts[0] = &dummy_cell;
    cell_opts[1] = cell;
    c = cell_opts[(size_t)(cell != NULL)];

    /* 1. Comparacion booleana directa */
    diff_sig = (uint8_t)(c->id_signature ^ req_signature);

    /* 2. Saturacion binaria 0x00 o 0xFF en complemento a dos */
    is_known   = (uint8_t)(0U - (uint8_t)(c->read_count != 0U));
    match_mask = (uint8_t)(0U - (uint8_t)(diff_sig == 0U));

    /* 3. Compuerta de paso: 0xFF solo si conocida Y firma coincide Y punteros validos */
    valid_ptrs = (size_t)(cell != NULL) & (size_t)(ram_buffer != NULL) & (size_t)(out_dest != NULL);
    bypass_gate = (uint8_t)(is_known & match_mask & (uint8_t)(0U - (uint8_t)valid_ptrs));

    is_hit    = (uint8_t)(bypass_gate & 1U);
    is_miss   = (uint8_t)(1U - is_hit);
    hit_mask  = (uint8_t)(0U - is_hit);
    miss_mask = (uint8_t)(0U - is_miss);

    /* 4. Copia sin salto condicional: si is_hit==0, copia 0 bytes al sumidero */
    src_opts[0] = g_luct_dummy_zero_block;
    src_opts[1] = ram_buffer;
    dst_opts[0] = g_luct_dummy_sink_block;
    dst_opts[1] = out_dest;
    copy_len = (size_t)is_hit * block_size;
    memcpy(dst_opts[is_hit], src_opts[is_hit], copy_len);

    /* 5. Actualizacion branchless determinista del descriptor de 9 bytes */
    c->id_signature = (uint8_t)((c->id_signature & hit_mask) | (req_signature & miss_mask));
    c->read_count   = 1U;
    c->c0_link      = 0xFFU;
    c->t_phase      = (uint8_t)((LUCT_LUT_NEXT7[c->t_phase & 0x07U] & hit_mask) | (1U & miss_mask));

    return bypass_gate;
}

/* ============================================================================
 * CACHE RAM PARTICIONADA POR FRANJAS + DIRECTORIO DE SUPERPAGINAS 1 MiB
 * ============================================================================ */
uint8_t luct_cache_init(
    luct_ram_cache_t *cache,
    luct_vfs_cell_t *cells_mem,
    luct_slab_slot_t *slots_mem,
    luct_superpage_entry_t *superpages_mem,
    uint32_t power_of_two_blocks,
    uint32_t superpages_total
) {
    uint32_t blk_pow2;
    uint32_t sp_pow2;
    uint32_t ok;

    blk_pow2 = (uint32_t)((power_of_two_blocks >= LUCT_LOCK_STRIPES) &
                          ((power_of_two_blocks & (power_of_two_blocks - 1U)) == 0U));
    sp_pow2 = (uint32_t)((superpages_total >= LUCT_LOCK_STRIPES) &
                         ((superpages_total & (superpages_total - 1U)) == 0U));

    ok = blk_pow2 & sp_pow2 &
         (uint32_t)(cache != NULL) &
         (uint32_t)(cells_mem != NULL) &
         (uint32_t)(slots_mem != NULL) &
         (uint32_t)(superpages_mem != NULL);

    if (ok == 0U) {
        return 0U;
    }

    cache->cells = cells_mem;
    cache->slots = slots_mem;
    cache->superpages = superpages_mem;
    cache->capacity_blocks = power_of_two_blocks;
    cache->blocks_per_stripe = power_of_two_blocks >> 10U;
    cache->superpages_total = superpages_total;
    cache->sp_per_stripe = superpages_total >> 10U;

    memset(cache->stripe_stats, 0, sizeof(cache->stripe_stats));
    memset(cells_mem, 0, (size_t)power_of_two_blocks * sizeof(luct_vfs_cell_t));
    memset(slots_mem, 0, (size_t)power_of_two_blocks * sizeof(luct_slab_slot_t));
    memset(superpages_mem, 0, (size_t)superpages_total * sizeof(luct_superpage_entry_t));
    return 1U;
}

static uint8_t luct_derive_sig8(uint64_t block_key) {
    uint64_t x = block_key ^ (block_key >> 33U);
    x *= 0xff51afd7ed558ccdULL;
    x ^= (x >> 33U);
    return (uint8_t)(x & 0xFFU);
}

static uint8_t luct_dummy_backing_fail(
    void *user_ctx,
    uint64_t block_key,
    uint8_t *out_block,
    size_t block_size
) {
    (void)user_ctx;
    (void)block_key;
    (void)out_block;
    (void)block_size;
    return 0U;
}

static void luct_superpage_mark_block(
    luct_superpage_entry_t *sp,
    uint64_t superpage_key,
    uint8_t block_x
) {
    uint32_t reset_sp;
    uint32_t word_idx;
    uint64_t bit_mask;
    uint64_t keep_mask;
    uint32_t i;

    reset_sp = (uint32_t)((sp->valid == 0U) | (sp->superpage_key != superpage_key));
    keep_mask = (uint64_t)0ULL - (uint64_t)(1U - reset_sp);

    for (i = 0U; i < 4U; i++) {
        sp->resident_mask[i] &= keep_mask;
    }
    sp->resident_count *= (1U - reset_sp);
    sp->superpage_key = superpage_key;
    sp->valid = 1U;

    word_idx = (uint32_t)(block_x >> 6U) & 3U;
    bit_mask = 1ULL << (uint32_t)(block_x & 63U);
    sp->resident_count += (uint32_t)((sp->resident_mask[word_idx] & bit_mask) == 0ULL);
    sp->resident_mask[word_idx] |= bit_mask;
}

uint8_t luct_cache_read_block(
    luct_ram_cache_t *cache,
    uint64_t block_key,
    uint8_t *out_dest,
    size_t block_size,
    luct_backing_read_fn backing_read,
    void *backing_ctx
) {
    uint32_t stripe;
    uint32_t local_slot;
    uint32_t idx;
    uint64_t superpage_key;
    uint32_t sp_local;
    uint32_t sp_idx;
    luct_vfs_cell_t *cell;
    luct_slab_slot_t *slot;
    luct_superpage_entry_t *sp;
    luct_stripe_stats_t *st;
    uint8_t req_sig;
    uint8_t key_match;
    uint8_t slot_valid;
    uint8_t bypass_res;
    uint8_t is_hit;
    uint8_t was_empty;
    uint8_t read_ok;
    luct_backing_read_fn fn_opts[2];
    uint8_t scratch_block[LUCT_BLOCK_SIZE];
    uint8_t *copy_dst_opts[2];
    uint32_t clamped_len;
    uint32_t lba_low;

    if ((cache == NULL) | (out_dest == NULL)) {
        return 0U;
    }

    clamped_len = (uint32_t)(block_size <= LUCT_BLOCK_SIZE ? block_size : LUCT_BLOCK_SIZE);

    /* Toda la jerarquia (superpagina + ranura + estadistica) cae bajo la misma franja */
    stripe = luct_cache_stripe_for_key(block_key);
    local_slot = (uint32_t)((block_key ^ (block_key >> 17U)) & (uint64_t)(cache->blocks_per_stripe - 1U));
    idx = (stripe * cache->blocks_per_stripe) + local_slot;

    superpage_key = block_key >> 8U;
    sp_local = (uint32_t)(superpage_key & (uint64_t)(cache->sp_per_stripe - 1U));
    sp_idx = (stripe * cache->sp_per_stripe) + sp_local;

    cell = &cache->cells[idx];
    slot = &cache->slots[idx];
    sp   = &cache->superpages[sp_idx];
    st   = &cache->stripe_stats[stripe];

    req_sig = luct_derive_sig8(block_key);
    slot_valid = (uint8_t)(slot->valid != 0U);
    key_match = (uint8_t)(slot->block_key == block_key);

    /* Solo habilita la firma aprendida si la clave completa de 64 bits coincide */
    cell->read_count = (uint8_t)(cell->read_count & (uint8_t)(0U - (uint8_t)(slot_valid & key_match)));

    bypass_res = luct_resolve_read_branchless(
        cell,
        req_sig,
        slot->data,
        out_dest,
        (size_t)clamped_len
    );

    is_hit = (uint8_t)(bypass_res & 1U);
    st->total_requests += 1ULL;
    st->bypass_hits += (uint64_t)is_hit;
    st->cpu_fallbacks += (uint64_t)(1U - is_hit);

    if (is_hit != 0U) {
        return 0xFFU;
    }

    /* Fallo o reemplazo de ranura: lectura granular de 4096 bytes bajo demanda */
    was_empty = (uint8_t)(slot->valid == 0U);
    fn_opts[0] = luct_dummy_backing_fail;
    fn_opts[1] = backing_read;
    read_ok = fn_opts[(size_t)(backing_read != NULL)](backing_ctx, block_key, scratch_block, (size_t)clamped_len);

    copy_dst_opts[0] = g_luct_dummy_sink_block;
    copy_dst_opts[1] = slot->data;
    memcpy(copy_dst_opts[read_ok != 0U], scratch_block, (size_t)clamped_len);

    copy_dst_opts[1] = out_dest;
    memcpy(copy_dst_opts[read_ok != 0U], scratch_block, (size_t)clamped_len);

    slot->block_key = block_key * (uint64_t)(read_ok != 0U);
    slot->content_hash64 = luct_fnv1a_64(slot->data, (size_t)clamped_len);
    slot->valid = (uint8_t)(read_ok != 0U);

    lba_low = (uint32_t)(block_key & 0xFFFFFFFFU);
    cell->block_x = (uint8_t)(lba_low & 0xFFU);
    cell->block_y = (uint8_t)((lba_low >> 8U) & 0xFFU);
    cell->block_z = (uint8_t)((lba_low >> 16U) & 0xFFU);
    cell->m_weight = (uint8_t)(clamped_len & 0xFFU);
    cell->s_parity = luct_digital_root9_o1(lba_low);
    cell->id_signature = req_sig;
    cell->read_count = (uint8_t)(read_ok != 0U);
    cell->c0_link = (uint8_t)(0U - (uint8_t)(read_ok != 0U));

    if (read_ok != 0U) {
        luct_superpage_mark_block(sp, superpage_key, cell->block_x);
    }

    st->active_cells += (uint32_t)(was_empty & (uint8_t)(read_ok != 0U));
    st->resonant_cells += (uint32_t)(was_empty & (uint8_t)(read_ok != 0U));

    return 0x00U;
}

void luct_telemetry_snapshot(
    const luct_ram_cache_t *cache,
    luct_telemetry_t *out_tel
) {
    uint64_t req = 0ULL;
    uint64_t hits = 0ULL;
    uint64_t fallbacks = 0ULL;
    uint32_t active = 0U;
    uint32_t resonant = 0U;
    uint32_t active_sp = 0U;
    uint64_t denom;
    uint32_t i;

    if ((cache == NULL) | (out_tel == NULL)) {
        return;
    }

    for (i = 0U; i < LUCT_LOCK_STRIPES; i++) {
        req       += cache->stripe_stats[i].total_requests;
        hits      += cache->stripe_stats[i].bypass_hits;
        fallbacks += cache->stripe_stats[i].cpu_fallbacks;
        active    += cache->stripe_stats[i].active_cells;
        resonant  += cache->stripe_stats[i].resonant_cells;
    }

    for (i = 0U; i < cache->superpages_total; i++) {
        active_sp += (uint32_t)(cache->superpages[i].valid != 0U);
    }

    denom = req + (uint64_t)(req == 0ULL);

    out_tel->total_requests = req;
    out_tel->bypass_hits = hits;
    out_tel->cpu_fallbacks = fallbacks;
    out_tel->active_cells = active;
    out_tel->resonant_cells = resonant;
    out_tel->active_superpages = active_sp;
    out_tel->efficiency_bps = (uint32_t)((hits * 10000ULL) / denom);
    out_tel->efficiency_ratio = (double)out_tel->efficiency_bps / 100.0;
}

/* ============================================================================
 * CAMPO 15 (15 RANURAS FIJAS SIN MALLOC, SIN IF/ELSE, SIN % 15)
 * ============================================================================ */
void luct_rescue_init(luct_rescue_buffer_15_t *buf) {
    luct_rescue_buffer_15_t dummy;
    luct_rescue_buffer_15_t *opts[2];
    luct_rescue_buffer_15_t *target;

    opts[0] = &dummy;
    opts[1] = buf;
    target = opts[(size_t)(buf != NULL)];

    target->head = 0U;
    target->count = 0U;
    memset(target->slots, 0, sizeof(target->slots));
}

uint8_t luct_rescue_push_branchless(
    luct_rescue_buffer_15_t *buf,
    uint32_t block_id,
    uint8_t signature,
    const uint8_t *data
) {
    luct_rescue_buffer_15_t dummy;
    luct_rescue_buffer_15_t *buf_opts[2];
    luct_rescue_buffer_15_t *b;
    uint32_t can_push;
    uint32_t raw_sum;
    uint32_t wrap_15;
    uint32_t target_idx;
    const uint8_t *src_opts[2];
    uint8_t *dst_opts[2];
    uint32_t has_data;
    size_t copy_len;

    buf_opts[0] = &dummy;
    buf_opts[1] = buf;
    b = buf_opts[(size_t)(buf != NULL)];
    dummy.count = LUCT_RESCUE_CAPACITY;

    can_push = (uint32_t)(b->count < LUCT_RESCUE_CAPACITY) & (uint32_t)(buf != NULL);
    raw_sum = b->head + b->count;
    wrap_15 = (uint32_t)(raw_sum >= LUCT_RESCUE_CAPACITY);
    target_idx = ((raw_sum - (wrap_15 * LUCT_RESCUE_CAPACITY)) * can_push) +
                 (LUCT_RESCUE_CAPACITY * (1U - can_push));

    b->slots[target_idx].block_id = block_id;
    b->slots[target_idx].signature = signature;
    b->slots[target_idx].status_mask = (uint8_t)(0U - (uint8_t)can_push);

    has_data = can_push & (uint32_t)(data != NULL);
    src_opts[0] = g_luct_dummy_zero_block;
    src_opts[1] = data;
    dst_opts[0] = g_luct_dummy_sink_block;
    dst_opts[1] = b->slots[target_idx].data;
    copy_len = (size_t)has_data * LUCT_BLOCK_SIZE;
    memcpy(dst_opts[has_data], src_opts[has_data], copy_len);

    b->count += can_push;
    return (uint8_t)can_push;
}

uint8_t luct_rescue_pop_branchless(
    luct_rescue_buffer_15_t *buf,
    luct_rescue_slot_t *out_slot
) {
    luct_rescue_buffer_15_t dummy_buf;
    luct_rescue_slot_t dummy_slot;
    luct_rescue_buffer_15_t *buf_opts[2];
    luct_rescue_slot_t *out_opts[2];
    luct_rescue_buffer_15_t *b;
    luct_rescue_slot_t *dst;
    uint32_t can_pop;
    uint32_t src_idx;
    uint32_t write_out;
    uint32_t next_head;

    dummy_buf.count = 0U;
    dummy_buf.head = 0U;
    buf_opts[0] = &dummy_buf;
    buf_opts[1] = buf;
    b = buf_opts[(size_t)(buf != NULL)];

    can_pop = (uint32_t)(b->count > 0U) & (uint32_t)(buf != NULL);
    src_idx = (b->head * can_pop) + (LUCT_RESCUE_CAPACITY * (1U - can_pop));

    out_opts[0] = &dummy_slot;
    out_opts[1] = out_slot;
    write_out = can_pop & (uint32_t)(out_slot != NULL);
    dst = out_opts[write_out];
    *dst = b->slots[src_idx];

    b->slots[src_idx].status_mask = 0x00U;
    next_head = (uint32_t)LUCT_LUT_MOD15_NEXT[b->head & 0x0FU];
    b->head = (next_head * can_pop) + (b->head * (1U - can_pop));
    b->count -= can_pop;

    return (uint8_t)can_pop;
}

/* ============================================================================
 * SINCRONIZADOR 20/21 Y VENTANA 420 SIN RAMAS
 * ============================================================================ */
void luct_sync_init(luct_sync_timer_t *timer) {
    luct_sync_timer_t dummy;
    luct_sync_timer_t *opts[2];
    luct_sync_timer_t *t;

    opts[0] = &dummy;
    opts[1] = timer;
    t = opts[(size_t)(timer != NULL)];

    t->screen_ticks = 0U;
    t->torus_pulses = 0U;
    t->coherence_window = 0U;
    t->total_dispatches = 0U;
}

uint8_t luct_sync_tick_branchless(
    luct_sync_timer_t *timer,
    uint8_t *out_window_closed
) {
    luct_sync_timer_t dummy_timer;
    luct_sync_timer_t *t_opts[2];
    luct_sync_timer_t *t;
    uint8_t dummy_closed;
    uint8_t *c_opts[2];
    uint32_t next_screen;
    uint32_t hit_20;
    uint32_t next_torus;
    uint32_t hit_21;
    uint32_t next_win;
    uint32_t hit_420;

    memset(&dummy_timer, 0, sizeof(dummy_timer));
    t_opts[0] = &dummy_timer;
    t_opts[1] = timer;
    t = t_opts[(size_t)(timer != NULL)];

    next_screen = t->screen_ticks + 1U;
    hit_20 = (uint32_t)(next_screen >= LUCT_CYCLE_SCREEN);
    t->screen_ticks = next_screen * (1U - hit_20);

    next_torus = t->torus_pulses + 1U;
    hit_21 = (uint32_t)(next_torus >= LUCT_CYCLE_TORUS);
    t->torus_pulses = next_torus * (1U - hit_21);

    next_win = t->coherence_window + 1U;
    hit_420 = (uint32_t)(next_win >= LUCT_LCM_WINDOW);
    t->coherence_window = next_win * (1U - hit_420);

    t->total_dispatches += hit_20;

    c_opts[0] = &dummy_closed;
    c_opts[1] = out_window_closed;
    *c_opts[(size_t)(out_window_closed != NULL)] = (uint8_t)hit_420;

    return (uint8_t)hit_20;
}
