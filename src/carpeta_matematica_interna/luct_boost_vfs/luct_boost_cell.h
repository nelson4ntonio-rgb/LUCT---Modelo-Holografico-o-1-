#ifndef LUCT_BOOST_CELL_H
#define LUCT_BOOST_CELL_H

#include <stdint.h>
#include <stddef.h>

#ifdef __cplusplus
extern "C" {
#endif

/* ============================================================================
 * LUCT BOOST VFS - OPCION A (SUPERPAGINAS 1 MiB + LOCK-STRIPING 1024 SRWLOCK)
 * ----------------------------------------------------------------------------
 * - Descriptor celular luct_vfs_cell_t: exactamente 9 bytes (72 bits).
 * - Indexacion jerarquica por superpaginas de 1 MiB (256 bloques de 4096 B).
 * - Carga granular de 4096 bytes bajo demanda (cero amplificacion 256x).
 * - Clave block_key de 64 bits para superar el techo de 64 GiB sin colision.
 * - Particion en 1024 franjas (Lock-Striping) para 8..16 hilos sin data race.
 * - Bypass estrictamente sin ramas (if/else/? :) con mascaras 0x00 y 0xFF.
 * ============================================================================ */

#define LUCT_BLOCK_SIZE         4096U
#define LUCT_SUPERPAGE_BLOCKS   256U /* 256 * 4096 = 1048576 bytes = 1 MiB */
#define LUCT_LOCK_STRIPES       1024U
#define LUCT_LOCK_STRIPE_MASK   (LUCT_LOCK_STRIPES - 1U)

#define LUCT_RESCUE_CAPACITY    15U
#define LUCT_RESCUE_SLOTS_TOTAL 16U /* 15 ranuras activas + 1 sumidero branchless */
#define LUCT_CYCLE_SCREEN       20U
#define LUCT_CYCLE_TORUS        21U
#define LUCT_LCM_WINDOW         420U

#pragma pack(push, 1)
typedef struct {
    uint8_t block_x;      /* Byte 0: Bloque dentro de superpagina 1 MiB (0..255)   */
    uint8_t block_y;      /* Byte 1: Indice de superpagina (anillo mod 256)        */
    uint8_t block_z;      /* Byte 2: Segmento de 256 MiB (anillo mod 256)          */
    uint8_t t_phase;      /* Byte 3: Fase modular en Z7* {0..6}                    */
    uint8_t m_weight;     /* Byte 4: Peso base 8 (>>3 cociente, &7 residuo)        */
    uint8_t s_parity;     /* Byte 5: Raiz digital mod 9 + paridad de cuadrante     */
    uint8_t id_signature; /* Byte 6: Firma rapida de 8 bits                        */
    uint8_t read_count;   /* Byte 7: 0 = virgen, >=1 = resonante                   */
    uint8_t c0_link;      /* Byte 8: Enlace Celda 0 (0xFF acoplado, 0x00 libre)    */
} luct_vfs_cell_t;
#pragma pack(pop)

/* Verificacion en compilacion: exactamente 9 bytes por celula */
typedef char luct_assert_cell_size[sizeof(luct_vfs_cell_t) == 9 ? 1 : -1];

/* Ranura fisica en RAM: separa metadato de 9B del payload granular de 4096B */
typedef struct {
    uint64_t block_key;                /* (file_id << 32) | lba_index (>64 GiB) */
    uint64_t content_hash64;           /* FNV-1a 64 bits de integridad          */
    uint8_t  valid;                    /* 1 = bloque valido en RAM, 0 = libre   */
    uint8_t  reserved[7];              /* Alineacion limpia a 8 bytes           */
    uint8_t  data[LUCT_BLOCK_SIZE];    /* Carga util real de 4096 bytes         */
} luct_slab_slot_t;

/* Directorio maestro de superpagina de 1 MiB (256 bits = 4 x uint64_t) */
typedef struct {
    uint64_t superpage_key;            /* block_key >> 8 (identificador 1 MiB)  */
    uint64_t resident_mask[4];         /* 256 bits de bloques de 4KB residentes */
    uint32_t resident_count;           /* Bloques cargados en esta superpagina  */
    uint8_t  valid;                    /* 1 = superpagina activa, 0 = libre     */
    uint8_t  reserved[3];
} luct_superpage_entry_t;

/* Contadores aislados por franja (64 bytes exactos para evitar false-sharing) */
typedef struct {
    uint64_t total_requests;
    uint64_t bypass_hits;
    uint64_t cpu_fallbacks;
    uint32_t active_cells;
    uint32_t resonant_cells;
    uint8_t  cacheline_pad[32];
} luct_stripe_stats_t;

typedef char luct_assert_stats_size[sizeof(luct_stripe_stats_t) == 64 ? 1 : -1];

/* Callback para lectura real desde respaldo (disco C:\ o simulador) */
typedef uint8_t (*luct_backing_read_fn)(
    void *user_ctx,
    uint64_t block_key,
    uint8_t *out_block,
    size_t block_size
);

/* Pool de cache acotado en RAM fisica particionado en 1024 franjas */
typedef struct {
    luct_vfs_cell_t        *cells;              /* Tabla de celdas de 9 bytes           */
    luct_slab_slot_t       *slots;              /* Slab de payloads de 4096 bytes       */
    luct_superpage_entry_t *superpages;         /* Directorio de superpaginas de 1 MiB  */
    uint32_t                capacity_blocks;    /* Potencia de 2 >= 1024                */
    uint32_t                blocks_per_stripe;  /* capacity_blocks / 1024 (potencia 2)  */
    uint32_t                superpages_total;   /* Numero total de entradas superpagina */
    uint32_t                sp_per_stripe;      /* Entradas superpagina por franja      */
    luct_stripe_stats_t     stripe_stats[LUCT_LOCK_STRIPES];
} luct_ram_cache_t;

/* Buffer de rescate Campo 15 (8^2 - 7^2 = 15) sin ramas ni modulo % 15 */
typedef struct {
    uint32_t block_id;
    uint8_t  signature;
    uint8_t  status_mask;
    uint8_t  reserved[2];
    uint8_t  data[LUCT_BLOCK_SIZE];
} luct_rescue_slot_t;

typedef struct {
    luct_rescue_slot_t slots[LUCT_RESCUE_SLOTS_TOTAL];
    uint32_t head;
    uint32_t count;
} luct_rescue_buffer_15_t;

/* Sincronizador de fase 20/21 y ventana 420 */
typedef struct {
    uint32_t screen_ticks;
    uint32_t torus_pulses;
    uint32_t coherence_window;
    uint32_t total_dispatches;
} luct_sync_timer_t;

/* Telemetria agregada de las 1024 franjas */
typedef struct {
    uint64_t total_requests;
    uint64_t bypass_hits;
    uint64_t cpu_fallbacks;
    uint32_t active_cells;
    uint32_t resonant_cells;
    uint32_t active_superpages;
    uint32_t efficiency_bps;   /* 0..10000 entero (9620 = 96.20%) */
    double   efficiency_ratio; /* Calculado solo fuera del camino critico */
} luct_telemetry_t;

/* API C99 determinista */
uint64_t luct_fnv1a_64(const uint8_t *data, size_t len);
uint8_t  luct_digital_root9_o1(uint32_t val);
uint32_t luct_cache_stripe_for_key(uint64_t block_key);

uint8_t luct_resolve_read_branchless(
    luct_vfs_cell_t *cell,
    uint8_t req_signature,
    const uint8_t *ram_buffer,
    uint8_t *out_dest,
    size_t block_size
);

uint8_t luct_cache_init(
    luct_ram_cache_t *cache,
    luct_vfs_cell_t *cells_mem,
    luct_slab_slot_t *slots_mem,
    luct_superpage_entry_t *superpages_mem,
    uint32_t power_of_two_blocks,
    uint32_t superpages_total
);

/* Nota: El llamador debe sostener el lock exclusivo de luct_cache_stripe_for_key(block_key) */
uint8_t luct_cache_read_block(
    luct_ram_cache_t *cache,
    uint64_t block_key,
    uint8_t *out_dest,
    size_t block_size,
    luct_backing_read_fn backing_read,
    void *backing_ctx
);

void luct_telemetry_snapshot(
    const luct_ram_cache_t *cache,
    luct_telemetry_t *out_tel
);

void    luct_rescue_init(luct_rescue_buffer_15_t *buf);
uint8_t luct_rescue_push_branchless(
    luct_rescue_buffer_15_t *buf,
    uint32_t block_id,
    uint8_t signature,
    const uint8_t *data
);
uint8_t luct_rescue_pop_branchless(
    luct_rescue_buffer_15_t *buf,
    luct_rescue_slot_t *out_slot
);

void    luct_sync_init(luct_sync_timer_t *timer);
uint8_t luct_sync_tick_branchless(
    luct_sync_timer_t *timer,
    uint8_t *out_window_closed
);

/* API del puente VFS Windows (WinFsp) consumida por la interfaz grafica Win32 */
void           luct_vfs_cleanup_stale_drive(const wchar_t *mount_point);
uint8_t        luct_vfs_verify_ready(const wchar_t *mount_point, uint32_t timeout_ms);
int            luct_vfs_mount(const wchar_t *mirror_dir, const wchar_t *mount_point, uint32_t ram_mb);
void           luct_vfs_unmount(void);
uint8_t        luct_vfs_is_mounted(void);
const wchar_t *luct_vfs_get_mount_point(void);
uint32_t       luct_vfs_get_last_error(void);
uint32_t       luct_vfs_get_ops_count(void);
void           luct_vfs_get_telemetry(luct_telemetry_t *out_tel);

#ifdef __cplusplus
}
#endif

#endif /* LUCT_BOOST_CELL_H */
