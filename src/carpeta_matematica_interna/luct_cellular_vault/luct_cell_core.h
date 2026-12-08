#ifndef LUCT_CELL_CORE_H
#define LUCT_CELL_CORE_H

#include <stdint.h>
#include <stddef.h>

#ifdef __cplusplus
extern "C" {
#endif

/* ============================================================================
 * LUCT CELULA 9 - AUTOMATA CELULAR DE BLOQUES BINARIOS (C99 PURO)
 * ----------------------------------------------------------------------------
 * Une:
 *   1) Kernel de celula de 9 bytes (luct_kernel_v12): reloj interno de periodo
 *      exacto 7 * 256 = 1792 y actualizacion branchless sin saltos.
 *   2) Biyeccion quiral determinista en Z7* (Variante 1): tabla de 64 estados
 *      invertible bit a bit que conserva exactamente popcount (T0 exacta).
 *   3) Empaquetado exacto mcm(8, 6) = 24 bits: 3 bytes <-> 4 paquetes de 6 bits.
 *   4) Arquitectura de 3 Nodos + Celula 9 (archivo contenedor .luct9 en disco):
 *      - Nodo 1 (Entrada / 142): compara firma + paridad contable; si existe,
 *        conmuta 3 -> 6 sin reescribir bloque en disco.
 *      - Nodo 2 (Pre-procesador / 3 <-> 6): aplica biyeccion Z7* acoplada al
 *        reloj de 9 bytes y persiste la carga celular en Celula 9.
 *      - Nodo 3 (Post-procesador / 857): aplica biyeccion inversa exacta,
 *        verifica paridad contable (bits entrada == bits salida) y FNV-1a 64.
 * ============================================================================ */

#define LUCT_VAULT_BLOCK_SIZE     4095U /* Multiplo exacto de 3 bytes: 1365 tripletas = 5460 canales Z7* */
#define LUCT_VAULT_CELL_PACKS     5460U /* (4095 / 3) * 4 = 5460 paquetes de 6 bits por bloque            */
#define LUCT_VAULT_MAGIC          "LUCT9V01"
#define LUCT_VAULT_MAX_NAME       256U
#define LUCT_CELL9_PATH_MAX       1024U
#define LUCT_PIPE_NAME_W          L"\\\\.\\pipe\\LUCT_Celula9_Bridge"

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

typedef char luct_assert_cell9_size[sizeof(luct_cell_t) == 9 ? 1 : -1];

typedef struct {
    uint32_t total_files;
    uint32_t unique_blocks_cell9;
    uint64_t total_input_blocks;
    uint64_t node1_dedup_hits;       /* Bloques conocidos: conmutaron 3->6 sin reescritura */
    uint64_t node2_cell9_writes;     /* Bloques nuevos cerrados y escritos en Celula 9   */
    uint64_t node3_mirror_ok;        /* Verificaciones de espejo metrico exitosas        */
    uint64_t total_input_bytes;
    uint64_t total_bits_in;
    uint64_t total_bits_cell9;       /* Conservacion T0: debe igualar a total_bits_in    */
    uint64_t total_bits_out;
} luct_node_stats_t;

typedef struct {
    uint32_t file_index;
    uint64_t original_size;
    uint64_t file_hash64;
    uint32_t block_count;
    uint32_t dedup_blocks;
    char     name_utf8[LUCT_VAULT_MAX_NAME];
} luct_vault_file_info_t;

typedef void (*luct_progress_cb)(uint64_t done_bytes, uint64_t total_bytes, void *ctx);

/* Inicializa tablas ROM (1494 B del kernel + biyecciones Z7* 64<->64) */
void     luct_core_init(void);
unsigned luct_core_kernel_tables_bytes(void);

/* Kernel v1.2 de 9 bytes */
void luct_cell_init(
    luct_cell_t *c,
    uint8_t x,
    uint8_t y,
    uint8_t z,
    uint8_t t,
    uint8_t m,
    uint8_t id,
    uint8_t enlace
);
void luct_step(luct_cell_t *cell);

/* Pre-procesador y Post-procesador sobre un bloque individual (0..4095 bytes) */
void luct_block_preprocess(
    const uint8_t *in_plain,
    uint16_t orig_len,
    luct_cell_t *clock_cell,
    uint8_t *out_cell_payload,
    uint32_t *out_bit_weight_in,
    uint32_t *out_bit_weight_mid,
    uint64_t *out_fnv64
);

int luct_block_postprocess(
    const uint8_t *in_cell_payload,
    uint16_t orig_len,
    uint8_t clock_t_mod7,
    uint8_t clock_m_div8,
    uint32_t expected_bit_weight,
    uint64_t expected_fnv64,
    uint8_t *out_plain,
    uint32_t *out_bit_weight_out
);

/* Operaciones de boveda Celula 9 (.luct9) en disco (rutas UTF-8) */
int luct_vault_store_file(
    const char *vault_path_utf8,
    const char *input_path_utf8,
    const char *stored_name_utf8,
    luct_node_stats_t *out_stats,
    luct_progress_cb progress_cb,
    void *progress_ctx
);

int luct_vault_restore_file(
    const char *vault_path_utf8,
    uint32_t file_index,
    const char *output_path_utf8,
    luct_node_stats_t *out_stats,
    luct_progress_cb progress_cb,
    void *progress_ctx
);

int luct_vault_list_files(
    const char *vault_path_utf8,
    luct_vault_file_info_t *out_items,
    uint32_t max_items,
    uint32_t *out_total_items,
    luct_node_stats_t *out_stats
);

int luct_vault_verify_all(
    const char *vault_path_utf8,
    luct_node_stats_t *out_stats,
    uint32_t *out_corrupt_blocks
);

/* Autotest unitario exhaustivo C99 (kernel + biyeccion Z7* + ciclo Celula 9) */
int luct_run_full_selftest(int verbose);

#ifdef _WIN32
/* Servidor puente por Named Pipe en Windows (recibe paquetes de <=4095B, responde pre/post) */
int luct_win_run_pipe_bridge(volatile long *stop_flag, void (*log_cb)(const char *msg, void *ctx), void *ctx);
#endif

#ifdef __cplusplus
}
#endif

#endif /* LUCT_CELL_CORE_H */
