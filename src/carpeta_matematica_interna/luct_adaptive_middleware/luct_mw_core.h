/* ============================================================================
 * LUCT ADAPTIVE MIDDLEWARE - NUCLEO CELULAR Y ENRUTAMIENTO MODULAR (C99 PURO)
 * ----------------------------------------------------------------------------
 * - Celula determinista de 9 bytes (periodo exacto de reloj 7 * 256 = 1792).
 * - Centro Modular Dual:
 *     * Anillo L1: 4032  = mcm(63, 64)       [contiene 36, 48, 56, 63, 64, 72]
 *     * Anillo L2: 36288 = mcm(63, 64, 81)   [escalado x9 con mod 81]
 *     * Avance coprimo: paso +5 (mcd(5, 4032) = 1 y mcd(5, 36288) = 1)
 * - Perfilador adaptativo de contenedor (gama baja, media y alta; HDD vs SSD).
 * - 0 dependencias externas; portable entre Windows (w64devkit) y Linux (POSIX).
 * ============================================================================ */

#ifndef LUCT_MW_CORE_H
#define LUCT_MW_CORE_H

#include <stdint.h>
#include <stddef.h>

#ifdef __cplusplus
extern "C" {
#endif

#define LUCT_MW_VERSION_STR   "1.0"
#define LUCT_MW_RING_L1       4032U     /* mcm(63, 64) */
#define LUCT_MW_RING_L2       36288U    /* mcm(63, 64, 81) */
#define LUCT_MW_STRIDE_COPRIME 5U       /* mcd(5, 4032) = 1; mcd(5, 36288) = 1 */
#define LUCT_MW_CLOCK_PERIOD  1792U     /* 7 * 256 */
#define LUCT_MW_PAGE_BYTES    4096U

#pragma pack(push, 1)
typedef struct {
    uint8_t pos_x;
    uint8_t pos_y;
    uint8_t pos_z;
    uint8_t t_mod7;
    uint8_t m_div8;
    uint8_t s_root9;
    uint8_t id_clase;
    uint8_t densidad;
    uint8_t enlace_c0;
} luct_cell_t;
#pragma pack(pop)

typedef char luct_assert_cell_is_9_bytes[sizeof(luct_cell_t) == 9U ? 1 : -1];

typedef enum {
    LUCT_TIER_LOW  = 1,   /* <= 8 GB RAM o disco mecanico lento */
    LUCT_TIER_MID  = 2,   /* 8..16 GB RAM */
    LUCT_TIER_HIGH = 3    /* > 16 GB RAM (ej. 20 GB RAM + SSD/NVMe) */
} luct_container_tier_t;

typedef struct {
    uint64_t ram_total_mb;
    uint64_t ram_avail_mb;
    uint32_t cpu_threads;
    uint32_t page_size_bytes;
    uint8_t  disk_has_seek_penalty; /* 1 = HDD mecanico, 0 = SSD/NVMe */
    char     cpu_name[96];
    char     drive_letter;
} luct_hw_profile_t;

typedef struct {
    luct_container_tier_t tier;
    uint32_t l1_budget_mb;          /* Archivos criticos <= 4 MB (.exe/.dll/shaders) */
    uint32_t l2_budget_mb;          /* Activos medianos/grandes por ventana secuencial */
    uint32_t l2_window_mb;          /* Ventana maxima por pase (evita saturar .pak de 100 GB) */
    uint32_t l1_max_file_kb;        /* Umbral L1 (4096 KB = 4 MB) */
    uint32_t l2_max_file_mb;        /* Umbral L2 maximo escaneado */
    uint32_t prefetch_workers;      /* Hilos auxiliares permitidos */
    uint32_t scan_interval_ms;      /* Frecuencia de ciclo Canal 1 / Canal 2 */
} luct_mw_budget_t;

typedef struct {
    uint8_t  active;
    uint8_t  target_found;
    uint8_t  boost_applied;
    uint8_t  io_prio_applied;
    uint32_t target_pid;
    char     target_name[96];

    /* Perfil de contenedor */
    luct_hw_profile_t hw;
    luct_mw_budget_t  budget;

    /* Canal 1: Flujo observado */
    double   read_mb_per_sec;
    uint64_t read_ops_per_sec;
    uint64_t target_ram_mb;

    /* Canal 2: Precalentamiento real y latencia medida */
    uint64_t warmed_total_mb;
    uint32_t warmed_l1_files;
    uint32_t warmed_l2_files;
    double   cold_latency_ms;       /* Primera lectura medida (QPC) */
    double   warm_latency_ms;       /* Segunda lectura en cache (QPC) */
    double   latency_gain_pct;

    /* Centro Modular (Anillos 4032 / 36288 + Reloj 1792) */
    uint32_t l1_ring_cursor;        /* 0..4031, paso +5 */
    uint32_t l2_ring_cursor;        /* 0..36287, paso +5 */
    uint64_t cell_ticks;
    uint32_t last_cell_root9;
    char     status_line[160];
} luct_mw_telemetry_t;

typedef enum {
    LUCT_PHASE_PRE_OFF  = 0,
    LUCT_PHASE_ACTIVE   = 1,
    LUCT_PHASE_POST_OFF = 2
} luct_audit_phase_t;

typedef struct {
    luct_audit_phase_t current_phase;
    uint32_t samples_pre;
    uint32_t samples_active;
    uint32_t samples_post;
    double   last_sys_cpu_pct;
    double   avg_sys_cpu_pre;
    double   avg_sys_cpu_active;
    double   avg_sys_cpu_post;
} luct_audit_summary_t;

void     luct_mw_init_tables(void);
uint32_t luct_mw_tables_bytes(void);
void     luct_mw_cell_init(luct_cell_t *c, uint8_t x, uint8_t y, uint8_t z,
                           uint8_t t, uint8_t m, uint8_t id, uint8_t enlace);
void     luct_mw_cell_step(luct_cell_t *cell);

uint64_t luct_mw_fnv1a64(const void *data, size_t len);
uint32_t luct_mw_route_l1(uint64_t key_hash, uint32_t tick);
uint32_t luct_mw_route_l2(uint64_t key_hash, uint32_t tick);

void     luct_mw_compute_budget(const luct_hw_profile_t *hw, luct_mw_budget_t *out);
const char *luct_mw_tier_label(luct_container_tier_t tier);

int      luct_mw_run_selftest(int verbose);

#ifdef __cplusplus
}
#endif

#endif /* LUCT_MW_CORE_H */
