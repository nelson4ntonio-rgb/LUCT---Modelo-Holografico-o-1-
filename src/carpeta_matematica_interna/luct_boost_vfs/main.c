#include <stdio.h>
#include <string.h>
#include <assert.h>
#include "luct_boost_cell.h"

/* ============================================================================
 * TESTBENCH AUTOPORTANTE C99 - OPCION A (SUPERPAGINAS 1 MiB + 1024 FRANJAS)
 * ============================================================================ */

#define TEST_POOL_BLOCKS      2048U /* 2048 * 4096 B = 8 MiB (2 bloques/franja) */
#define TEST_SUPERPAGES_TOTAL 2048U /* 2 entradas de superpagina por franja     */

static luct_vfs_cell_t        g_test_cells[TEST_POOL_BLOCKS];
static luct_slab_slot_t       g_test_slots[TEST_POOL_BLOCKS];
static luct_superpage_entry_t g_test_superpages[TEST_SUPERPAGES_TOTAL];

/* Respaldo determinista simulando bloques unicos en disco C: */
static uint8_t sim_disk_backing_read(
    void *user_ctx,
    uint64_t block_key,
    uint8_t *out_block,
    size_t block_size
) {
    size_t i;
    (void)user_ctx;
    for (i = 0U; i < block_size; i++) {
        out_block[i] = (uint8_t)((block_key ^ (uint64_t)i ^ (block_key >> 24U)) & 0xFFU);
    }
    return 1U;
}

int main(void) {
    luct_ram_cache_t cache;
    luct_telemetry_t tel;
    luct_rescue_buffer_15_t rescue;
    luct_sync_timer_t timer;
    uint8_t out_a[LUCT_BLOCK_SIZE];
    uint8_t out_b[LUCT_BLOCK_SIZE];
    uint8_t out_c[LUCT_BLOCK_SIZE];
    uint8_t out_gt64[LUCT_BLOCK_SIZE];
    uint8_t r1, r2, r3, r4, r5;
    uint8_t init_ok;
    uint8_t closed = 0U;
    uint32_t i;
    uint32_t stripe_a, stripe_b;
    luct_rescue_slot_t popped;

    printf("==========================================================================\n");
    printf(" LUCT BOOST C99 - SUPERPAGINAS 1 MiB + 1024 FRANJAS + INTEGRIDAD 64-BIT\n");
    printf("==========================================================================\n");

    /* 1. Verificar tamano exacto de celula (9B) y linea de cache por franja (64B) */
    printf("[1] sizeof(cell)=%zu B | sizeof(stripe_stats)=%zu B ... ",
           sizeof(luct_vfs_cell_t), sizeof(luct_stripe_stats_t));
    assert(sizeof(luct_vfs_cell_t) == 9U);
    assert(sizeof(luct_stripe_stats_t) == 64U);
    printf("OK\n");

    /* 2. Inicializar cache particionada en 1024 franjas */
    init_ok = luct_cache_init(
        &cache,
        g_test_cells,
        g_test_slots,
        g_test_superpages,
        TEST_POOL_BLOCKS,
        TEST_SUPERPAGES_TOTAL
    );
    assert(init_ok == 1U);
    printf("[2] Slab particionado: %u bloques = %u KiB en %u franjas\n",
           TEST_POOL_BLOCKS, (TEST_POOL_BLOCKS * LUCT_BLOCK_SIZE) / 1024U, LUCT_LOCK_STRIPES);

    /* 3. Carga granular bajo demanda dentro de superpagina 0 (bloques 0x25 y 0xFF) */
    r1 = luct_cache_read_block(&cache, 0x0001000000000025ULL, out_a, LUCT_BLOCK_SIZE, sim_disk_backing_read, NULL);
    assert(r1 == 0x00U);
    r2 = luct_cache_read_block(&cache, 0x0001000000000025ULL, out_b, LUCT_BLOCK_SIZE, sim_disk_backing_read, NULL);
    assert(r2 == 0xFFU);
    assert(memcmp(out_a, out_b, LUCT_BLOCK_SIZE) == 0);

    /* Otro bloque dentro de la MISMA superpagina de 1 MiB comparte la misma franja SRWLOCK */
    stripe_a = luct_cache_stripe_for_key(0x0001000000000025ULL);
    stripe_b = luct_cache_stripe_for_key(0x00010000000000FFULL);
    assert(stripe_a == stripe_b);
    r3 = luct_cache_read_block(&cache, 0x00010000000000FFULL, out_c, LUCT_BLOCK_SIZE, sim_disk_backing_read, NULL);
    assert(r3 == 0x00U);
    printf("[3] Superpagina 1 MiB compartida (franja=%u): granular 4096B miss/hit OK\n", stripe_a);

    /* 4. Superacion del techo de 64 GiB (lba = 0x01234025 -> ~72 GiB) sin colision */
    r4 = luct_cache_read_block(&cache, 0x0001000001234025ULL, out_gt64, LUCT_BLOCK_SIZE, sim_disk_backing_read, NULL);
    assert(r4 == 0x00U);
    r5 = luct_cache_read_block(&cache, 0x0001000001234025ULL, out_b, LUCT_BLOCK_SIZE, sim_disk_backing_read, NULL);
    assert(r5 == 0xFFU);
    assert(memcmp(out_gt64, out_b, LUCT_BLOCK_SIZE) == 0);
    printf("[4] Clave 64-bit >64 GiB (LBA=0x01234025): lectura y bypass exactos\n");

    /* 5. Campo 15 branchless */
    luct_rescue_init(&rescue);
    for (i = 0U; i < LUCT_RESCUE_CAPACITY; i++) {
        assert(luct_rescue_push_branchless(&rescue, i, (uint8_t)(i + 1U), out_a) == 1U);
    }
    assert(rescue.count == 15U);
    assert(luct_rescue_push_branchless(&rescue, 16U, 0xFFU, out_a) == 0U);
    assert(luct_rescue_pop_branchless(&rescue, &popped) == 1U);
    assert(popped.block_id == 0U);
    assert(rescue.count == 14U);
    printf("[5] Campo 15 sin ramas: 15 ranuras activas, rechazo #16=0, pop FIFO OK\n");

    /* 6. Sincronizador 20/21 y ventana 420 */
    luct_sync_init(&timer);
    for (i = 0U; i < LUCT_LCM_WINDOW; i++) {
        (void)luct_sync_tick_branchless(&timer, &closed);
    }
    assert(closed == 1U);
    assert(timer.total_dispatches == 21U);
    printf("[6] Sincronia 20/21/420 sin ramas: %u despachos, cierre exacto en 420\n",
           timer.total_dispatches);

    /* 7. Telemetria agregada de las 1024 franjas */
    luct_telemetry_snapshot(&cache, &tel);
    printf("[7] Telemetria: req=%llu hits=%llu fallbacks=%llu sp_activas=%u eff=%u bps (%.2f%%)\n",
           (unsigned long long)tel.total_requests,
           (unsigned long long)tel.bypass_hits,
           (unsigned long long)tel.cpu_fallbacks,
           tel.active_superpages,
           tel.efficiency_bps,
           tel.efficiency_ratio);

    printf("==========================================================================\n");
    printf(" VERIFICACION OPCION A C99 COMPLETADA AL 100%%\n");
    printf("==========================================================================\n");
    return 0;
}
