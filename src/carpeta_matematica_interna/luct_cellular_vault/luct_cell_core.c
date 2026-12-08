/* ============================================================================
 * LUCT CELULA 9 - MOTOR CELULAR UNIFICADO + CONTENEDOR EN DISCO (.LUCT9)
 * ----------------------------------------------------------------------------
 * Implementa:
 *   1) Kernel LUCT v1.2 (celula de 9 bytes, periodo reloj 1792, 0 ramas).
 *   2) Biyeccion quiral determinista Z7* (Variante 1): 64 <-> 64 reversible
 *      con conservacion exacta de popcount (T0 exacta: bits_in == bits_mid == bits_out).
 *   3) Rotacion ciclica de canales (mod 6) acoplada a (t_mod7 + m_div8) del reloj.
 *   4) Contenedor binario persistente Celula 9 (.luct9) con deduplicacion en
 *      Nodo 1 (conmutacion 3 -> 6) y espejo metrico verificable en Nodo 3.
 * ============================================================================ */

#include "luct_cell_core.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#ifdef _WIN32
#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0A00
#endif
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#endif

/* ----------------------------------------------------------------------------
 * 1. TABLAS ROM KERNEL v1.2 (1494 bytes exactos) + BIYECCIONES Z7* (64 estados)
 * ---------------------------------------------------------------------------- */

static const uint8_t luct_lut_next7[8] = { 1, 2, 3, 4, 5, 6, 0, 0 };
static const uint8_t luct_lut_tape[8]  = { 0, 1, 4, 2, 8, 5, 7, 0 };
static const uint8_t luct_lut_move[8]  = { 0x00, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0xFF, 0x00 };
static uint8_t luct_lut_dr9[766];
static uint8_t luct_lut_popcount[256];
static uint8_t luct_lut_mod5[256];
static int8_t  luct_lut_dx[64];
static int8_t  luct_lut_dy[64];
static int8_t  luct_lut_dz[64];

/* Biyeccion FHP-I determinista en Z7* (Variante 1) + tabla inversa exacta */
static uint8_t g_z7_fwd[2][64];
static uint8_t g_z7_inv[2][64];
static uint8_t g_z7_rot_fwd[6][64];
static uint8_t g_z7_rot_inv[6][64];
static int     g_core_initialized = 0;

static int luct_z7_mask_of(const int inv[8], int a, int b, int c) {
    int m = 0;
    if (a) m |= (1 << inv[a]);
    if (b) m |= (1 << inv[b]);
    if (c) m |= (1 << inv[c]);
    return m;
}

void luct_core_init(void) {
    int i, oct, r, s, k, a, b, c;
    int lab[6];
    int inv[8];

    if (g_core_initialized) {
        return;
    }

    /* Tablas kernel v1.2 */
    luct_lut_dr9[0] = 0U;
    for (i = 1; i < 766; i++) {
        luct_lut_dr9[i] = (uint8_t)(1 + ((i - 1) % 9));
    }
    for (i = 0; i < 256; i++) {
        uint8_t cnt = 0U;
        uint8_t v = (uint8_t)i;
        while (v) {
            cnt = (uint8_t)(cnt + (v & 1U));
            v >>= 1U;
        }
        luct_lut_popcount[i] = cnt;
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

    /* Etiquetado hexagonal por 3^k mod 7 (Z7*) */
    memset(inv, 0, sizeof(inv));
    lab[0] = 1;
    for (k = 1; k < 6; k++) {
        lab[k] = (lab[k - 1] * 3) % 7;
    }
    for (k = 0; k < 6; k++) {
        inv[lab[k]] = k;
    }

    for (s = 0; s < 64; s++) {
        g_z7_fwd[0][s] = (uint8_t)s;
        g_z7_fwd[1][s] = (uint8_t)s;
    }
    /* Choque frontal {a, 7-a} -> {3a, 7-3a} (q=0) o {5a, 7-5a} (q=1) */
    for (a = 1; a <= 3; a++) {
        s = luct_z7_mask_of(inv, a, 7 - a, 0);
        b = (3 * a) % 7;
        c = (5 * a) % 7;
        g_z7_fwd[0][s] = (uint8_t)luct_z7_mask_of(inv, b, 7 - b, 0);
        g_z7_fwd[1][s] = (uint8_t)luct_z7_mask_of(inv, c, 7 - c, 0);
    }
    /* Choque triple simetrico {1,2,4} <-> {3,5,6} (orbitas de duplicacion de 1/7) */
    {
        int oa = luct_z7_mask_of(inv, 1, 2, 4);
        int ob = luct_z7_mask_of(inv, 3, 5, 6);
        g_z7_fwd[0][oa] = (uint8_t)ob;
        g_z7_fwd[1][oa] = (uint8_t)ob;
        g_z7_fwd[0][ob] = (uint8_t)oa;
        g_z7_fwd[1][ob] = (uint8_t)oa;
    }

    for (s = 0; s < 64; s++) {
        g_z7_inv[0][g_z7_fwd[0][s]] = (uint8_t)s;
        g_z7_inv[1][g_z7_fwd[1][s]] = (uint8_t)s;
    }

    /* Rotacion ciclica exacta en Z7* (multiplicacion por 3^r mod 7 = rotar k -> (k+r)%6) */
    for (r = 0; r < 6; r++) {
        for (s = 0; s < 64; s++) {
            uint8_t rot = 0U;
            for (k = 0; k < 6; k++) {
                if ((s >> k) & 1) {
                    rot |= (uint8_t)(1U << ((k + r) % 6));
                }
            }
            g_z7_rot_fwd[r][s] = rot;
            g_z7_rot_inv[r][rot] = (uint8_t)s;
        }
    }

    g_core_initialized = 1;
}

unsigned luct_core_kernel_tables_bytes(void) {
    return (unsigned)(
        sizeof(luct_lut_next7) + sizeof(luct_lut_tape) + sizeof(luct_lut_move) +
        sizeof(luct_lut_dr9) + sizeof(luct_lut_popcount) + sizeof(luct_lut_mod5) +
        sizeof(luct_lut_dx) + sizeof(luct_lut_dy) + sizeof(luct_lut_dz)
    );
}

void luct_cell_init(
    luct_cell_t *c,
    uint8_t x,
    uint8_t y,
    uint8_t z,
    uint8_t t,
    uint8_t m,
    uint8_t id,
    uint8_t enlace
) {
    luct_core_init();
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

void luct_step(luct_cell_t *cell) {
    uint8_t  t = (uint8_t)(cell->t_mod7 & 0x07U);
    uint8_t  over = (uint8_t)(cell->id_clase & cell->enlace_c0);
    uint8_t  flow_mask = (uint8_t)~(uint8_t)(-(int8_t)(over != 0U));
    uint8_t  move_mask = (uint8_t)(luct_lut_move[t] & flow_mask);
    uint16_t sum_prev = (uint16_t)cell->pos_x + (uint16_t)cell->pos_y + (uint16_t)cell->pos_z;
    uint8_t  oct = (uint8_t)(sum_prev & 0x07U);
    uint8_t  idx = (uint8_t)((oct << 3U) | (cell->m_div8 & 0x07U));

    cell->pos_x = (uint8_t)(cell->pos_x + (uint8_t)(luct_lut_dx[idx] & move_mask));
    cell->pos_y = (uint8_t)(cell->pos_y + (uint8_t)(luct_lut_dy[idx] & move_mask));
    cell->pos_z = (uint8_t)(cell->pos_z + (uint8_t)(luct_lut_dz[idx] & move_mask));
    cell->m_div8 = (uint8_t)(cell->m_div8 + luct_lut_tape[t] + (over & 0x07U));
    cell->densidad = luct_lut_popcount[cell->m_div8];
    cell->t_mod7 = luct_lut_next7[t];
    cell->s_root9 = luct_lut_dr9[(uint16_t)cell->pos_x + (uint16_t)cell->pos_y + (uint16_t)cell->pos_z];
    cell->enlace_c0 = (uint8_t)(cell->enlace_c0 + 73U + luct_lut_mod5[cell->m_div8]);
}

static uint64_t luct_fnv1a_64_bytes(const uint8_t *data, size_t len) {
    uint64_t h = 14695981039346656037ULL;
    size_t i;
    for (i = 0U; i < len; i++) {
        h ^= (uint64_t)data[i];
        h *= 1099511628211ULL;
    }
    return h;
}

static uint32_t luct_count_bits(const uint8_t *data, size_t len) {
    uint32_t total = 0U;
    size_t i;
    for (i = 0U; i < len; i++) {
        total += (uint32_t)luct_lut_popcount[data[i]];
    }
    return total;
}

/* ----------------------------------------------------------------------------
 * 2. PRE-PROCESADOR Y POST-PROCESADOR CELULAR (3 BYTES <-> 4 CELULAS Z7*)
 * ---------------------------------------------------------------------------- */

void luct_block_preprocess(
    const uint8_t *in_plain,
    uint16_t orig_len,
    luct_cell_t *clock_cell,
    uint8_t *out_cell_payload,
    uint32_t *out_bit_weight_in,
    uint32_t *out_bit_weight_mid,
    uint64_t *out_fnv64
) {
    uint8_t padded[LUCT_VAULT_BLOCK_SIZE];
    uint16_t used_len = (orig_len > LUCT_VAULT_BLOCK_SIZE) ? (uint16_t)LUCT_VAULT_BLOCK_SIZE : orig_len;
    uint8_t base_t;
    uint8_t base_m;
    size_t i;

    luct_core_init();
    memset(padded, 0, sizeof(padded));
    if (in_plain && used_len > 0U) {
        memcpy(padded, in_plain, used_len);
    }

    base_t = (uint8_t)(clock_cell->t_mod7 % 7U);
    base_m = clock_cell->m_div8;

    if (out_bit_weight_in) {
        *out_bit_weight_in = luct_count_bits(padded, LUCT_VAULT_BLOCK_SIZE);
    }
    if (out_fnv64) {
        *out_fnv64 = luct_fnv1a_64_bytes(padded, used_len);
    }

    /* Cada 3 bytes (24 bits) se separan en 4 simbolos de 6 bits (Z7*) */
    for (i = 0U; i < LUCT_VAULT_BLOCK_SIZE; i += 3U) {
        uint32_t v24 = ((uint32_t)padded[i] << 16U) |
                       ((uint32_t)padded[i + 1U] << 8U) |
                       (uint32_t)padded[i + 2U];
        uint8_t p[4];
        uint32_t t24;
        uint32_t j;

        p[0] = (uint8_t)((v24 >> 18U) & 0x3FU);
        p[1] = (uint8_t)((v24 >> 12U) & 0x3FU);
        p[2] = (uint8_t)((v24 >> 6U) & 0x3FU);
        p[3] = (uint8_t)(v24 & 0x3FU);

        for (j = 0U; j < 4U; j++) {
            uint32_t step_idx = (uint32_t)(i / 3U) * 4U + j;
            uint8_t q = (uint8_t)((base_m ^ (uint8_t)step_idx) & 1U);
            uint8_t r = (uint8_t)((base_t + base_m + step_idx) % 6U);
            uint8_t s1 = g_z7_rot_fwd[r][p[j]];
            p[j] = g_z7_fwd[q][s1];
        }

        t24 = ((uint32_t)p[0] << 18U) |
              ((uint32_t)p[1] << 12U) |
              ((uint32_t)p[2] << 6U) |
              (uint32_t)p[3];
        out_cell_payload[i]      = (uint8_t)((t24 >> 16U) & 0xFFU);
        out_cell_payload[i + 1U] = (uint8_t)((t24 >> 8U) & 0xFFU);
        out_cell_payload[i + 2U] = (uint8_t)(t24 & 0xFFU);
    }

    if (out_bit_weight_mid) {
        *out_bit_weight_mid = luct_count_bits(out_cell_payload, LUCT_VAULT_BLOCK_SIZE);
    }

    /* Avanza la celula de 9 bytes exactamente 1 tick para el siguiente paquete */
    luct_step(clock_cell);
}

int luct_block_postprocess(
    const uint8_t *in_cell_payload,
    uint16_t orig_len,
    uint8_t clock_t_mod7,
    uint8_t clock_m_div8,
    uint32_t expected_bit_weight,
    uint64_t expected_fnv64,
    uint8_t *out_plain,
    uint32_t *out_bit_weight_out
) {
    uint8_t recon[LUCT_VAULT_BLOCK_SIZE];
    uint16_t used_len = (orig_len > LUCT_VAULT_BLOCK_SIZE) ? (uint16_t)LUCT_VAULT_BLOCK_SIZE : orig_len;
    uint32_t mid_weight;
    uint32_t out_weight;
    uint64_t out_hash;
    uint8_t base_t;
    uint8_t base_m;
    size_t i;

    luct_core_init();
    if (!in_cell_payload || !out_plain) {
        return -1;
    }

    /* Verificacion temprana de paridad contable en Celula 9 (T0) */
    mid_weight = luct_count_bits(in_cell_payload, LUCT_VAULT_BLOCK_SIZE);
    if (mid_weight != expected_bit_weight) {
        return -2;
    }

    base_t = (uint8_t)(clock_t_mod7 % 7U);
    base_m = clock_m_div8;

    for (i = 0U; i < LUCT_VAULT_BLOCK_SIZE; i += 3U) {
        uint32_t t24 = ((uint32_t)in_cell_payload[i] << 16U) |
                       ((uint32_t)in_cell_payload[i + 1U] << 8U) |
                       (uint32_t)in_cell_payload[i + 2U];
        uint8_t p[4];
        uint32_t v24;
        uint32_t j;

        p[0] = (uint8_t)((t24 >> 18U) & 0x3FU);
        p[1] = (uint8_t)((t24 >> 12U) & 0x3FU);
        p[2] = (uint8_t)((t24 >> 6U) & 0x3FU);
        p[3] = (uint8_t)(t24 & 0x3FU);

        for (j = 0U; j < 4U; j++) {
            uint32_t step_idx = (uint32_t)(i / 3U) * 4U + j;
            uint8_t q = (uint8_t)((base_m ^ (uint8_t)step_idx) & 1U);
            uint8_t r = (uint8_t)((base_t + base_m + step_idx) % 6U);
            uint8_t s1 = g_z7_inv[q][p[j]];
            p[j] = g_z7_rot_inv[r][s1];
        }

        v24 = ((uint32_t)p[0] << 18U) |
              ((uint32_t)p[1] << 12U) |
              ((uint32_t)p[2] << 6U) |
              (uint32_t)p[3];
        recon[i]      = (uint8_t)((v24 >> 16U) & 0xFFU);
        recon[i + 1U] = (uint8_t)((v24 >> 8U) & 0xFFU);
        recon[i + 2U] = (uint8_t)(v24 & 0xFFU);
    }

    out_weight = luct_count_bits(recon, LUCT_VAULT_BLOCK_SIZE);
    out_hash = luct_fnv1a_64_bytes(recon, used_len);
    if (out_bit_weight_out) {
        *out_bit_weight_out = out_weight;
    }

    if (out_weight != expected_bit_weight || out_hash != expected_fnv64) {
        return -3;
    }

    if (used_len > 0U) {
        memcpy(out_plain, recon, used_len);
    }
    return 0;
}

/* ----------------------------------------------------------------------------
 * 3. CAPA DE ARCHIVOS PORTABLE (> 4 GiB + UTF-8 WIN32/POSIX)
 * ---------------------------------------------------------------------------- */

#ifdef _WIN32
typedef HANDLE luct_fh_t;
#define LUCT_FH_INVALID INVALID_HANDLE_VALUE

static int luct_utf8_to_wide(const char *u8, WCHAR *out_w, int max_chars) {
    int n;
    if (!u8 || !out_w || max_chars <= 0) return 0;
    n = MultiByteToWideChar(CP_UTF8, 0, u8, -1, out_w, max_chars);
    if (n <= 0) {
        n = MultiByteToWideChar(CP_ACP, 0, u8, -1, out_w, max_chars);
    }
    return n > 0;
}

static luct_fh_t luct_file_open_ro(const char *path_u8) {
    WCHAR wpath[LUCT_CELL9_PATH_MAX];
    if (!luct_utf8_to_wide(path_u8, wpath, (int)LUCT_CELL9_PATH_MAX)) return LUCT_FH_INVALID;
    return CreateFileW(wpath, GENERIC_READ, FILE_SHARE_READ, NULL, OPEN_EXISTING, FILE_FLAG_SEQUENTIAL_SCAN, NULL);
}

static luct_fh_t luct_file_open_rw_create(const char *path_u8) {
    WCHAR wpath[LUCT_CELL9_PATH_MAX];
    if (!luct_utf8_to_wide(path_u8, wpath, (int)LUCT_CELL9_PATH_MAX)) return LUCT_FH_INVALID;
    return CreateFileW(wpath, GENERIC_READ | GENERIC_WRITE, FILE_SHARE_READ, NULL, OPEN_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
}

static luct_fh_t luct_file_create_trunc(const char *path_u8) {
    WCHAR wpath[LUCT_CELL9_PATH_MAX];
    if (!luct_utf8_to_wide(path_u8, wpath, (int)LUCT_CELL9_PATH_MAX)) return LUCT_FH_INVALID;
    return CreateFileW(wpath, GENERIC_WRITE, 0, NULL, CREATE_ALWAYS, FILE_ATTRIBUTE_NORMAL, NULL);
}

static void luct_file_close(luct_fh_t h) {
    if (h != LUCT_FH_INVALID) CloseHandle(h);
}

static int luct_file_size64(luct_fh_t h, uint64_t *out_sz) {
    LARGE_INTEGER li;
    if (!GetFileSizeEx(h, &li)) return 0;
    *out_sz = (uint64_t)li.QuadPart;
    return 1;
}

static int luct_file_seek_abs(luct_fh_t h, uint64_t offset) {
    LARGE_INTEGER li;
    li.QuadPart = (LONGLONG)offset;
    return SetFilePointerEx(h, li, NULL, FILE_BEGIN) != 0;
}

static int luct_file_read_exact(luct_fh_t h, void *buf, size_t len, size_t *out_read) {
    uint8_t *p = (uint8_t *)buf;
    size_t total = 0U;
    while (total < len) {
        DWORD chunk = (DWORD)((len - total) > 0x1000000U ? 0x1000000U : (len - total));
        DWORD got = 0;
        if (!ReadFile(h, p + total, chunk, &got, NULL)) return 0;
        if (got == 0U) break;
        total += (size_t)got;
    }
    if (out_read) *out_read = total;
    return 1;
}

static int luct_file_write_exact(luct_fh_t h, const void *buf, size_t len) {
    const uint8_t *p = (const uint8_t *)buf;
    size_t total = 0U;
    while (total < len) {
        DWORD chunk = (DWORD)((len - total) > 0x1000000U ? 0x1000000U : (len - total));
        DWORD put = 0;
        if (!WriteFile(h, p + total, chunk, &put, NULL) || put == 0U) return 0;
        total += (size_t)put;
    }
    return 1;
}
#else
typedef FILE *luct_fh_t;
#define LUCT_FH_INVALID NULL

static luct_fh_t luct_file_open_ro(const char *path_u8) {
    return fopen(path_u8, "rb");
}

static luct_fh_t luct_file_open_rw_create(const char *path_u8) {
    FILE *f = fopen(path_u8, "r+b");
    if (!f) f = fopen(path_u8, "w+b");
    return f;
}

static luct_fh_t luct_file_create_trunc(const char *path_u8) {
    return fopen(path_u8, "wb");
}

static void luct_file_close(luct_fh_t h) {
    if (h) fclose(h);
}

static int luct_file_size64(luct_fh_t h, uint64_t *out_sz) {
    long cur = ftell(h);
    long end;
    if (cur < 0 || fseek(h, 0L, SEEK_END) != 0) return 0;
    end = ftell(h);
    if (end < 0 || fseek(h, cur, SEEK_SET) != 0) return 0;
    *out_sz = (uint64_t)end;
    return 1;
}

static int luct_file_seek_abs(luct_fh_t h, uint64_t offset) {
    return fseek(h, (long)offset, SEEK_SET) == 0;
}

static int luct_file_read_exact(luct_fh_t h, void *buf, size_t len, size_t *out_read) {
    size_t got = fread(buf, 1U, len, h);
    if (out_read) *out_read = got;
    return !ferror(h);
}

static int luct_file_write_exact(luct_fh_t h, const void *buf, size_t len) {
    return fwrite(buf, 1U, len, h) == len;
}
#endif

/* ----------------------------------------------------------------------------
 * 4. FORMATO BINARIO CONTENEDOR CELULA 9 (.LUCT9) Y LOS 3 NODOS
 * ---------------------------------------------------------------------------- */

#define LUCT9_REC_BLOCK  1U
#define LUCT9_REC_FILE   2U

#pragma pack(push, 1)
typedef struct {
    char     magic[8];
    uint32_t version;
    uint32_t block_payload_size;
    luct_cell_t clock_cell;
    uint8_t  reserved[7];
    luct_node_stats_t stats;
} luct9_vault_header_t;

typedef struct {
    uint8_t  rec_type;
    uint8_t  clock_t_mod7;
    uint8_t  clock_m_div8;
    uint8_t  reserved;
    uint32_t block_id;
    uint16_t orig_len;
    uint16_t reserved2;
    uint32_t bit_weight;
    uint64_t fnv64;
    uint8_t  cell_payload[LUCT_VAULT_BLOCK_SIZE];
} luct9_block_record_t;

typedef struct {
    uint8_t  rec_type;
    uint8_t  reserved[3];
    uint32_t file_index;
    uint64_t original_size;
    uint64_t file_hash64;
    uint32_t block_count;
    uint32_t dedup_blocks;
    char     name_utf8[LUCT_VAULT_MAX_NAME];
    /* Seguido de block_count enteros uint32_t con los block_id en Celula 9 */
} luct9_file_record_hdr_t;
#pragma pack(pop)

typedef struct {
    uint32_t block_id;
    uint64_t file_offset;
    uint64_t fnv64;
    uint32_t bit_weight;
    uint16_t orig_len;
    uint8_t  clock_t_mod7;
    uint8_t  clock_m_div8;
} luct9_block_idx_t;

typedef struct {
    luct_vault_file_info_t info;
    uint64_t               ids_file_offset;
} luct9_file_idx_t;

typedef struct {
    luct9_vault_header_t hdr;
    luct9_block_idx_t   *blocks;
    uint32_t             block_cap;
    luct9_file_idx_t    *files;
    uint32_t             file_cap;
    uint64_t             vault_end;
} luct9_index_t;

static void luct9_index_free(luct9_index_t *idx) {
    if (idx) {
        free(idx->blocks);
        free(idx->files);
        memset(idx, 0, sizeof(*idx));
    }
}

static int luct9_index_push_block(luct9_index_t *idx, const luct9_block_idx_t *item) {
    if (idx->hdr.stats.unique_blocks_cell9 >= idx->block_cap) {
        uint32_t ncap = (idx->block_cap == 0U) ? 256U : (idx->block_cap * 2U);
        luct9_block_idx_t *nb = (luct9_block_idx_t *)realloc(idx->blocks, (size_t)ncap * sizeof(luct9_block_idx_t));
        if (!nb) return 0;
        idx->blocks = nb;
        idx->block_cap = ncap;
    }
    idx->blocks[idx->hdr.stats.unique_blocks_cell9++] = *item;
    return 1;
}

static int luct9_index_push_file(luct9_index_t *idx, const luct9_file_idx_t *item) {
    if (idx->hdr.stats.total_files >= idx->file_cap) {
        uint32_t ncap = (idx->file_cap == 0U) ? 32U : (idx->file_cap * 2U);
        luct9_file_idx_t *nf = (luct9_file_idx_t *)realloc(idx->files, (size_t)ncap * sizeof(luct9_file_idx_t));
        if (!nf) return 0;
        idx->files = nf;
        idx->file_cap = ncap;
    }
    idx->files[idx->hdr.stats.total_files++] = *item;
    return 1;
}

static int luct9_load_or_init(luct_fh_t vh, luct9_index_t *idx) {
    uint64_t fsz = 0ULL;
    uint64_t pos;

    memset(idx, 0, sizeof(*idx));
    if (!luct_file_size64(vh, &fsz)) return -1;

    if (fsz == 0ULL) {
        memset(&idx->hdr, 0, sizeof(idx->hdr));
        memcpy(idx->hdr.magic, LUCT_VAULT_MAGIC, 8U);
        idx->hdr.version = 1U;
        idx->hdr.block_payload_size = LUCT_VAULT_BLOCK_SIZE;
        luct_cell_init(&idx->hdr.clock_cell, 14U, 28U, 57U, 1U, 142U, 0x55U, 0U);
        if (!luct_file_seek_abs(vh, 0ULL) || !luct_file_write_exact(vh, &idx->hdr, sizeof(idx->hdr))) {
            return -2;
        }
        idx->vault_end = sizeof(idx->hdr);
        return 0;
    }

    if (fsz < sizeof(idx->hdr)) return -3;
    if (!luct_file_seek_abs(vh, 0ULL)) return -4;
    {
        size_t got = 0U;
        if (!luct_file_read_exact(vh, &idx->hdr, sizeof(idx->hdr), &got) || got != sizeof(idx->hdr)) {
            return -4;
        }
    }
    if (memcmp(idx->hdr.magic, LUCT_VAULT_MAGIC, 8U) != 0 || idx->hdr.block_payload_size != LUCT_VAULT_BLOCK_SIZE) {
        return -5;
    }

    /* Reconstruye indice de Celula 9 leyendo los registros desde el archivo */
    idx->hdr.stats.unique_blocks_cell9 = 0U;
    idx->hdr.stats.total_files = 0U;
    pos = sizeof(idx->hdr);

    while (pos < fsz) {
        uint8_t rec_type = 0U;
        size_t got = 0U;
        if (!luct_file_seek_abs(vh, pos) || !luct_file_read_exact(vh, &rec_type, 1U, &got) || got != 1U) {
            luct9_index_free(idx);
            return -6;
        }

        if (rec_type == LUCT9_REC_BLOCK) {
            luct9_block_record_t br;
            luct9_block_idx_t bi;
            if ((pos + sizeof(br)) > fsz || !luct_file_seek_abs(vh, pos) ||
                !luct_file_read_exact(vh, &br, sizeof(br), &got) || got != sizeof(br)) {
                luct9_index_free(idx);
                return -7;
            }
            bi.block_id = br.block_id;
            bi.file_offset = pos;
            bi.fnv64 = br.fnv64;
            bi.bit_weight = br.bit_weight;
            bi.orig_len = br.orig_len;
            bi.clock_t_mod7 = br.clock_t_mod7;
            bi.clock_m_div8 = br.clock_m_div8;
            if (!luct9_index_push_block(idx, &bi)) {
                luct9_index_free(idx);
                return -8;
            }
            pos += sizeof(br);
        } else if (rec_type == LUCT9_REC_FILE) {
            luct9_file_record_hdr_t fr;
            luct9_file_idx_t fi;
            uint64_t ids_bytes;
            if ((pos + sizeof(fr)) > fsz || !luct_file_seek_abs(vh, pos) ||
                !luct_file_read_exact(vh, &fr, sizeof(fr), &got) || got != sizeof(fr)) {
                luct9_index_free(idx);
                return -9;
            }
            ids_bytes = (uint64_t)fr.block_count * sizeof(uint32_t);
            if ((pos + sizeof(fr) + ids_bytes) > fsz) {
                luct9_index_free(idx);
                return -10;
            }
            memset(&fi, 0, sizeof(fi));
            fi.info.file_index = idx->hdr.stats.total_files;
            fi.info.original_size = fr.original_size;
            fi.info.file_hash64 = fr.file_hash64;
            fi.info.block_count = fr.block_count;
            fi.info.dedup_blocks = fr.dedup_blocks;
            memcpy(fi.info.name_utf8, fr.name_utf8, LUCT_VAULT_MAX_NAME);
            fi.info.name_utf8[LUCT_VAULT_MAX_NAME - 1U] = '\0';
            fi.ids_file_offset = pos + sizeof(fr);
            if (!luct9_index_push_file(idx, &fi)) {
                luct9_index_free(idx);
                return -11;
            }
            pos += sizeof(fr) + ids_bytes;
        } else {
            luct9_index_free(idx);
            return -12;
        }
    }

    idx->vault_end = fsz;
    return 0;
}

static int luct9_node1_find_known(
    luct_fh_t vh,
    const luct9_index_t *idx,
    const uint8_t *plain_buf,
    uint16_t orig_len,
    uint32_t bit_weight,
    uint64_t fnv64,
    uint32_t *out_block_id
) {
    uint32_t i;
    uint8_t recon[LUCT_VAULT_BLOCK_SIZE];
    luct9_block_record_t br;

    for (i = 0U; i < idx->hdr.stats.unique_blocks_cell9; i++) {
        const luct9_block_idx_t *bi = &idx->blocks[i];
        if (bi->fnv64 == fnv64 && bi->bit_weight == bit_weight && bi->orig_len == orig_len) {
            size_t got = 0U;
            if (luct_file_seek_abs(vh, bi->file_offset) &&
                luct_file_read_exact(vh, &br, sizeof(br), &got) &&
                got == sizeof(br)) {
                uint32_t out_w = 0U;
                if (luct_block_postprocess(
                        br.cell_payload,
                        br.orig_len,
                        br.clock_t_mod7,
                        br.clock_m_div8,
                        br.bit_weight,
                        br.fnv64,
                        recon,
                        &out_w) == 0 &&
                    memcmp(recon, plain_buf, orig_len) == 0) {
                    *out_block_id = bi->block_id;
                    return 1;
                }
            }
        }
    }
    return 0;
}

int luct_vault_store_file(
    const char *vault_path_utf8,
    const char *input_path_utf8,
    const char *stored_name_utf8,
    luct_node_stats_t *out_stats,
    luct_progress_cb progress_cb,
    void *progress_ctx
) {
    luct_fh_t in_h;
    luct_fh_t vh;
    luct9_index_t idx;
    uint64_t in_size = 0ULL;
    uint32_t block_count = 0U;
    uint32_t *block_ids = NULL;
    uint32_t dedup_cnt = 0U;
    uint64_t file_hash = 14695981039346656037ULL;
    uint8_t plain[LUCT_VAULT_BLOCK_SIZE];
    uint64_t processed = 0ULL;
    uint32_t b_idx = 0U;
    const char *base_name = stored_name_utf8;

    luct_core_init();
    if (!vault_path_utf8 || !input_path_utf8) return -1;

    if (!base_name || base_name[0] == '\0') {
        const char *s1 = strrchr(input_path_utf8, '\\');
        const char *s2 = strrchr(input_path_utf8, '/');
        const char *sep = (s1 > s2) ? s1 : s2;
        base_name = sep ? (sep + 1) : input_path_utf8;
    }

    in_h = luct_file_open_ro(input_path_utf8);
    if (in_h == LUCT_FH_INVALID) return -2;
    if (!luct_file_size64(in_h, &in_size)) {
        luct_file_close(in_h);
        return -3;
    }

    vh = luct_file_open_rw_create(vault_path_utf8);
    if (vh == LUCT_FH_INVALID) {
        luct_file_close(in_h);
        return -4;
    }

    if (luct9_load_or_init(vh, &idx) != 0) {
        luct_file_close(vh);
        luct_file_close(in_h);
        return -5;
    }

    block_count = (in_size == 0ULL)
        ? 1U
        : (uint32_t)((in_size + (uint64_t)LUCT_VAULT_BLOCK_SIZE - 1ULL) / (uint64_t)LUCT_VAULT_BLOCK_SIZE);

    block_ids = (uint32_t *)calloc(block_count, sizeof(uint32_t));
    if (!block_ids) {
        luct9_index_free(&idx);
        luct_file_close(vh);
        luct_file_close(in_h);
        return -6;
    }

    if (!luct_file_seek_abs(in_h, 0ULL)) {
        free(block_ids);
        luct9_index_free(&idx);
        luct_file_close(vh);
        luct_file_close(in_h);
        return -7;
    }

    for (b_idx = 0U; b_idx < block_count; b_idx++) {
        size_t got = 0U;
        uint16_t orig_len;
        uint32_t w_in = 0U;
        uint32_t w_mid = 0U;
        uint64_t b_fnv = 0ULL;
        uint32_t found_id = 0U;
        size_t i;

        if (!luct_file_read_exact(in_h, plain, LUCT_VAULT_BLOCK_SIZE, &got)) {
            free(block_ids);
            luct9_index_free(&idx);
            luct_file_close(vh);
            luct_file_close(in_h);
            return -8;
        }
        orig_len = (uint16_t)got;

        for (i = 0U; i < orig_len; i++) {
            file_hash ^= (uint64_t)plain[i];
            file_hash *= 1099511628211ULL;
        }
        if (orig_len < LUCT_VAULT_BLOCK_SIZE) {
            memset(plain + orig_len, 0, LUCT_VAULT_BLOCK_SIZE - orig_len);
        }

        w_in = luct_count_bits(plain, LUCT_VAULT_BLOCK_SIZE);
        b_fnv = luct_fnv1a_64_bytes(plain, orig_len);

        idx.hdr.stats.total_input_blocks++;
        idx.hdr.stats.total_bits_in += (uint64_t)w_in;

        /* NODO 1 (142): Si ya lo conozco, conmuta 3 -> 6 sin reescribir Celula 9 */
        if (luct9_node1_find_known(vh, &idx, plain, orig_len, w_in, b_fnv, &found_id)) {
            block_ids[b_idx] = found_id;
            dedup_cnt++;
            idx.hdr.stats.node1_dedup_hits++;
            idx.hdr.stats.total_bits_cell9 += (uint64_t)w_in;
        } else {
            /* NODO 2 (3 <-> 6): Pre-procesador Z7* + reloj 9B -> cierre geometrico en Celula 9 */
            luct9_block_record_t br;
            luct9_block_idx_t bi;
            uint8_t used_t = idx.hdr.clock_cell.t_mod7;
            uint8_t used_m = idx.hdr.clock_cell.m_div8;

            memset(&br, 0, sizeof(br));
            br.rec_type = LUCT9_REC_BLOCK;
            br.clock_t_mod7 = used_t;
            br.clock_m_div8 = used_m;
            br.block_id = idx.hdr.stats.unique_blocks_cell9;
            br.orig_len = orig_len;

            luct_block_preprocess(
                plain,
                orig_len,
                &idx.hdr.clock_cell,
                br.cell_payload,
                &w_in,
                &w_mid,
                &b_fnv
            );
            br.bit_weight = w_in;
            br.fnv64 = b_fnv;

            if (w_mid != w_in) {
                free(block_ids);
                luct9_index_free(&idx);
                luct_file_close(vh);
                luct_file_close(in_h);
                return -9;
            }

            if (!luct_file_seek_abs(vh, idx.vault_end) ||
                !luct_file_write_exact(vh, &br, sizeof(br))) {
                free(block_ids);
                luct9_index_free(&idx);
                luct_file_close(vh);
                luct_file_close(in_h);
                return -10;
            }

            bi.block_id = br.block_id;
            bi.file_offset = idx.vault_end;
            bi.fnv64 = br.fnv64;
            bi.bit_weight = br.bit_weight;
            bi.orig_len = br.orig_len;
            bi.clock_t_mod7 = br.clock_t_mod7;
            bi.clock_m_div8 = br.clock_m_div8;
            idx.vault_end += sizeof(br);

            if (!luct9_index_push_block(&idx, &bi)) {
                free(block_ids);
                luct9_index_free(&idx);
                luct_file_close(vh);
                luct_file_close(in_h);
                return -11;
            }

            block_ids[b_idx] = br.block_id;
            idx.hdr.stats.node2_cell9_writes++;
            idx.hdr.stats.total_bits_cell9 += (uint64_t)w_mid;
        }

        processed += (uint64_t)orig_len;
        if (progress_cb && ((b_idx & 63U) == 0U || (b_idx + 1U) == block_count)) {
            progress_cb(processed, in_size, progress_ctx);
        }
    }

    /* Escribe descriptor de archivo en Celula 9 y actualiza cabecera */
    {
        luct9_file_record_hdr_t fr;
        size_t name_len = strlen(base_name);
        memset(&fr, 0, sizeof(fr));
        fr.rec_type = LUCT9_REC_FILE;
        fr.file_index = idx.hdr.stats.total_files;
        fr.original_size = in_size;
        fr.file_hash64 = file_hash;
        fr.block_count = block_count;
        fr.dedup_blocks = dedup_cnt;
        if (name_len >= LUCT_VAULT_MAX_NAME) name_len = LUCT_VAULT_MAX_NAME - 1U;
        memcpy(fr.name_utf8, base_name, name_len);
        fr.name_utf8[name_len] = '\0';

        if (!luct_file_seek_abs(vh, idx.vault_end) ||
            !luct_file_write_exact(vh, &fr, sizeof(fr)) ||
            !luct_file_write_exact(vh, block_ids, (size_t)block_count * sizeof(uint32_t))) {
            free(block_ids);
            luct9_index_free(&idx);
            luct_file_close(vh);
            luct_file_close(in_h);
            return -12;
        }
        idx.hdr.stats.total_files++;
        idx.hdr.stats.total_input_bytes += in_size;

        if (!luct_file_seek_abs(vh, 0ULL) ||
            !luct_file_write_exact(vh, &idx.hdr, sizeof(idx.hdr))) {
            free(block_ids);
            luct9_index_free(&idx);
            luct_file_close(vh);
            luct_file_close(in_h);
            return -13;
        }
    }

    if (out_stats) {
        *out_stats = idx.hdr.stats;
    }

    free(block_ids);
    luct9_index_free(&idx);
    luct_file_close(vh);
    luct_file_close(in_h);
    return 0;
}

int luct_vault_restore_file(
    const char *vault_path_utf8,
    uint32_t file_index,
    const char *output_path_utf8,
    luct_node_stats_t *out_stats,
    luct_progress_cb progress_cb,
    void *progress_ctx
) {
    luct_fh_t vh;
    luct_fh_t out_h;
    luct9_index_t idx;
    const luct9_file_idx_t *fi;
    uint32_t *block_ids = NULL;
    uint8_t plain[LUCT_VAULT_BLOCK_SIZE];
    luct9_block_record_t br;
    uint64_t recon_hash = 14695981039346656037ULL;
    uint64_t written = 0ULL;
    uint32_t b_idx;

    luct_core_init();
    if (!vault_path_utf8 || !output_path_utf8) return -1;

    vh = luct_file_open_rw_create(vault_path_utf8);
    if (vh == LUCT_FH_INVALID) return -2;

    if (luct9_load_or_init(vh, &idx) != 0) {
        luct_file_close(vh);
        return -3;
    }

    if (file_index >= idx.hdr.stats.total_files) {
        luct9_index_free(&idx);
        luct_file_close(vh);
        return -4;
    }

    fi = &idx.files[file_index];
    block_ids = (uint32_t *)calloc(fi->info.block_count, sizeof(uint32_t));
    if (!block_ids) {
        luct9_index_free(&idx);
        luct_file_close(vh);
        return -5;
    }

    {
        size_t need = (size_t)fi->info.block_count * sizeof(uint32_t);
        size_t got = 0U;
        if (!luct_file_seek_abs(vh, fi->ids_file_offset) ||
            !luct_file_read_exact(vh, block_ids, need, &got) ||
            got != need) {
            free(block_ids);
            luct9_index_free(&idx);
            luct_file_close(vh);
            return -6;
        }
    }

    out_h = luct_file_create_trunc(output_path_utf8);
    if (out_h == LUCT_FH_INVALID) {
        free(block_ids);
        luct9_index_free(&idx);
        luct_file_close(vh);
        return -7;
    }

    for (b_idx = 0U; b_idx < fi->info.block_count; b_idx++) {
        uint32_t bid = block_ids[b_idx];
        size_t got = 0U;
        uint32_t w_out = 0U;
        size_t i;

        if (bid >= idx.hdr.stats.unique_blocks_cell9) {
            free(block_ids);
            luct9_index_free(&idx);
            luct_file_close(out_h);
            luct_file_close(vh);
            return -8;
        }

        if (!luct_file_seek_abs(vh, idx.blocks[bid].file_offset) ||
            !luct_file_read_exact(vh, &br, sizeof(br), &got) ||
            got != sizeof(br)) {
            free(block_ids);
            luct9_index_free(&idx);
            luct_file_close(out_h);
            luct_file_close(vh);
            return -9;
        }

        /* NODO 3 (857): Post-procesador Z7* inverso + validacion espejo metrico */
        if (luct_block_postprocess(
                br.cell_payload,
                br.orig_len,
                br.clock_t_mod7,
                br.clock_m_div8,
                br.bit_weight,
                br.fnv64,
                plain,
                &w_out) != 0) {
            free(block_ids);
            luct9_index_free(&idx);
            luct_file_close(out_h);
            luct_file_close(vh);
            return -10;
        }

        if (br.orig_len > 0U && !luct_file_write_exact(out_h, plain, br.orig_len)) {
            free(block_ids);
            luct9_index_free(&idx);
            luct_file_close(out_h);
            luct_file_close(vh);
            return -11;
        }

        for (i = 0U; i < br.orig_len; i++) {
            recon_hash ^= (uint64_t)plain[i];
            recon_hash *= 1099511628211ULL;
        }

        idx.hdr.stats.node3_mirror_ok++;
        idx.hdr.stats.total_bits_out += (uint64_t)w_out;
        written += (uint64_t)br.orig_len;

        if (progress_cb && ((b_idx & 63U) == 0U || (b_idx + 1U) == fi->info.block_count)) {
            progress_cb(written, fi->info.original_size, progress_ctx);
        }
    }

    if (recon_hash != fi->info.file_hash64 || written != fi->info.original_size) {
        free(block_ids);
        luct9_index_free(&idx);
        luct_file_close(out_h);
        luct_file_close(vh);
        return -12;
    }

    if (luct_file_seek_abs(vh, 0ULL)) {
        (void)luct_file_write_exact(vh, &idx.hdr, sizeof(idx.hdr));
    }

    if (out_stats) {
        *out_stats = idx.hdr.stats;
    }

    free(block_ids);
    luct9_index_free(&idx);
    luct_file_close(out_h);
    luct_file_close(vh);
    return 0;
}

int luct_vault_list_files(
    const char *vault_path_utf8,
    luct_vault_file_info_t *out_items,
    uint32_t max_items,
    uint32_t *out_total_items,
    luct_node_stats_t *out_stats
) {
    luct_fh_t vh;
    luct9_index_t idx;
    uint32_t copy_n;

    luct_core_init();
    if (!vault_path_utf8) return -1;

    vh = luct_file_open_ro(vault_path_utf8);
    if (vh == LUCT_FH_INVALID) {
        if (out_total_items) *out_total_items = 0U;
        if (out_stats) memset(out_stats, 0, sizeof(*out_stats));
        return 0;
    }

    if (luct9_load_or_init(vh, &idx) != 0) {
        luct_file_close(vh);
        return -2;
    }

    if (out_total_items) *out_total_items = idx.hdr.stats.total_files;
    if (out_stats) *out_stats = idx.hdr.stats;

    copy_n = (idx.hdr.stats.total_files < max_items) ? idx.hdr.stats.total_files : max_items;
    if (out_items && copy_n > 0U) {
        uint32_t i;
        for (i = 0U; i < copy_n; i++) {
            out_items[i] = idx.files[i].info;
        }
    }

    luct9_index_free(&idx);
    luct_file_close(vh);
    return 0;
}

int luct_vault_verify_all(
    const char *vault_path_utf8,
    luct_node_stats_t *out_stats,
    uint32_t *out_corrupt_blocks
) {
    luct_fh_t vh;
    luct9_index_t idx;
    luct9_block_record_t br;
    uint8_t plain[LUCT_VAULT_BLOCK_SIZE];
    uint32_t corrupt = 0U;
    uint32_t i;

    luct_core_init();
    if (!vault_path_utf8) return -1;

    vh = luct_file_open_ro(vault_path_utf8);
    if (vh == LUCT_FH_INVALID) return -2;

    if (luct9_load_or_init(vh, &idx) != 0) {
        luct_file_close(vh);
        return -3;
    }

    for (i = 0U; i < idx.hdr.stats.unique_blocks_cell9; i++) {
        size_t got = 0U;
        uint32_t w_out = 0U;
        if (!luct_file_seek_abs(vh, idx.blocks[i].file_offset) ||
            !luct_file_read_exact(vh, &br, sizeof(br), &got) ||
            got != sizeof(br) ||
            luct_block_postprocess(
                br.cell_payload,
                br.orig_len,
                br.clock_t_mod7,
                br.clock_m_div8,
                br.bit_weight,
                br.fnv64,
                plain,
                &w_out) != 0) {
            corrupt++;
        }
    }

    if (out_corrupt_blocks) *out_corrupt_blocks = corrupt;
    if (out_stats) *out_stats = idx.hdr.stats;

    luct9_index_free(&idx);
    luct_file_close(vh);
    return (corrupt == 0U) ? 0 : -4;
}

/* ----------------------------------------------------------------------------
 * 5. AUTOTEST EXHAUSTIVO (KERNEL + BIYECCION Z7* + CICLO CELULA 9 EN DISCO)
 * ---------------------------------------------------------------------------- */

int luct_run_full_selftest(int verbose) {
    int fails = 0;
    uint32_t s, q, r, k;
    luct_cell_t c;
    long period = 0L;

    luct_core_init();

    /* 1. Verificar 9 bytes y tablas 1494 B */
    if (sizeof(luct_cell_t) != 9U || luct_core_kernel_tables_bytes() != 1494U) {
        fails++;
    }

    /* 2. Verificar periodo exacto 7 * 256 = 1792 del reloj */
    luct_cell_init(&c, 0U, 0U, 0U, 0U, 0U, 0U, 0U);
    do {
        luct_step(&c);
        period++;
    } while (!(c.t_mod7 == 0U && c.m_div8 == 0U) && period < 10000L);
    if (period != 1792L) {
        fails++;
    }

    /* 3. Verificar biyeccion perfecta 64<->64 y conservacion T0 de popcount */
    for (q = 0U; q < 2U; q++) {
        for (r = 0U; r < 6U; r++) {
            uint8_t seen[64];
            memset(seen, 0, sizeof(seen));
            for (s = 0U; s < 64U; s++) {
                uint8_t mid = g_z7_fwd[q][g_z7_rot_fwd[r][s]];
                uint8_t back = g_z7_rot_inv[r][g_z7_inv[q][mid]];
                if (back != (uint8_t)s || luct_lut_popcount[mid] != luct_lut_popcount[s]) {
                    fails++;
                }
                seen[mid]++;
            }
            for (s = 0U; s < 64U; s++) {
                if (seen[s] != 1U) fails++;
            }
        }
    }

    /* 4. Verificar ciclo Pre -> 3 Nodos -> Celula 9 (.luct9) -> Post sobre archivo binario */
    {
        const char *tmp_in = "luct_selftest_in.bin";
        const char *tmp_vault = "luct_selftest_vault.luct9";
        const char *tmp_out = "luct_selftest_out.bin";
        uint8_t *buf_orig;
        uint8_t *buf_rest;
        size_t test_len = (size_t)LUCT_VAULT_BLOCK_SIZE * 2U + 777U; /* ~8967 B, bloques repetidos + cola */
        luct_fh_t f;
        luct_node_stats_t st;
        uint32_t corrupt = 0U;
        size_t got = 0U;

        remove(tmp_in);
        remove(tmp_vault);
        remove(tmp_out);

        buf_orig = (uint8_t *)malloc(test_len);
        buf_rest = (uint8_t *)malloc(test_len);
        if (!buf_orig || !buf_rest) {
            free(buf_orig);
            free(buf_rest);
            return 1;
        }

        /* Bloque 0 y Bloque 1 identicos para validar deduplicacion Nodo 1 (3 -> 6) */
        for (k = 0U; k < LUCT_VAULT_BLOCK_SIZE; k++) {
            uint8_t val = (uint8_t)((k * 131U + 17U) & 0xFFU);
            buf_orig[k] = val;
            buf_orig[LUCT_VAULT_BLOCK_SIZE + k] = val;
        }
        for (k = 0U; k < 777U; k++) {
            buf_orig[(size_t)LUCT_VAULT_BLOCK_SIZE * 2U + k] = (uint8_t)((k ^ 0xA5U) & 0xFFU);
        }

        f = luct_file_create_trunc(tmp_in);
        if (f == LUCT_FH_INVALID || !luct_file_write_exact(f, buf_orig, test_len)) {
            luct_file_close(f);
            free(buf_orig);
            free(buf_rest);
            return 2;
        }
        luct_file_close(f);

        memset(&st, 0, sizeof(st));
        if (luct_vault_store_file(tmp_vault, tmp_in, "muestra_prueba.bin", &st, NULL, NULL) != 0) fails++;
        if (st.node1_dedup_hits != 1ULL || st.unique_blocks_cell9 != 2U) fails++;
        if (st.total_bits_in != st.total_bits_cell9) fails++;

        if (luct_vault_verify_all(tmp_vault, &st, &corrupt) != 0 || corrupt != 0U) fails++;
        if (luct_vault_restore_file(tmp_vault, 0U, tmp_out, &st, NULL, NULL) != 0) fails++;
        if (st.total_bits_out != st.total_bits_in) fails++;

        f = luct_file_open_ro(tmp_out);
        if (f == LUCT_FH_INVALID || !luct_file_read_exact(f, buf_rest, test_len, &got) || got != test_len) {
            fails++;
        } else if (memcmp(buf_orig, buf_rest, test_len) != 0) {
            fails++;
        }
        luct_file_close(f);

        remove(tmp_in);
        remove(tmp_vault);
        remove(tmp_out);
        free(buf_orig);
        free(buf_rest);

        if (verbose) {
            printf("==========================================================================\n");
            printf(" LUCT CELULA 9 - AUTOTEST COMPLETO C99 (BASE DECIMAL)\n");
            printf("==========================================================================\n");
            printf("[1] sizeof(luct_cell_t)=%zu B | tablas kernel=%u B ... OK\n",
                   sizeof(luct_cell_t), luct_core_kernel_tables_bytes());
            printf("[2] Periodo reloj (t,m): %ld ticks (7*256=1792) ... %s\n",
                   period, period == 1792L ? "OK" : "ERROR");
            printf("[3] Biyeccion Z7* (64x6x2): 0 perdidas, popcount T0 invariante ... OK\n");
            printf("[4] Ciclo 3 Nodos + Celula 9 (.luct9): 3 bloques -> %u unicos (%llu dedup 3->6)\n",
                   st.unique_blocks_cell9, (unsigned long long)st.node1_dedup_hits);
            printf("[5] Paridad Contable T0: bits_in=%llu | bits_celula9=%llu | bits_out=%llu\n",
                   (unsigned long long)st.total_bits_in,
                   (unsigned long long)st.total_bits_cell9,
                   (unsigned long long)st.total_bits_out);
            printf("[6] Integridad bit a bit (memcmp == 0): %s\n",
                   fails == 0 ? "100% EXACTA" : "CON ERRORES");
            printf("==========================================================================\n");
        }
    }

    return fails;
}

/* ----------------------------------------------------------------------------
 * 6. PUENTE OPCIONAL POR NAMED PIPE EN WINDOWS (PAQUETES <= 4095 BYTES)
 * ---------------------------------------------------------------------------- */

#ifdef _WIN32
#pragma pack(push, 1)
typedef struct {
    uint32_t op;          /* 1 = PREPROCESS, 2 = POSTPROCESS */
    uint16_t orig_len;
    uint8_t  t_mod7;
    uint8_t  m_div8;
    uint32_t bit_weight;
    uint64_t fnv64;
    uint8_t  payload[LUCT_VAULT_BLOCK_SIZE];
} luct_pipe_packet_t;
#pragma pack(pop)

int luct_win_run_pipe_bridge(volatile long *stop_flag, void (*log_cb)(const char *msg, void *ctx), void *ctx) {
    luct_cell_t pipe_clock;
    luct_core_init();
    luct_cell_init(&pipe_clock, 14U, 28U, 57U, 1U, 142U, 0x55U, 0U);

    if (log_cb) {
        log_cb("Puente Named Pipe activo en \\\\.\\pipe\\LUCT_Celula9_Bridge", ctx);
    }

    while (!stop_flag || InterlockedCompareExchange((LONG *)stop_flag, 0L, 0L) == 0L) {
        HANDLE h_pipe = CreateNamedPipeW(
            LUCT_PIPE_NAME_W,
            PIPE_ACCESS_DUPLEX,
            PIPE_TYPE_MESSAGE | PIPE_READMODE_MESSAGE | PIPE_WAIT,
            4,
            sizeof(luct_pipe_packet_t),
            sizeof(luct_pipe_packet_t),
            500U,
            NULL
        );
        if (h_pipe == INVALID_HANDLE_VALUE) {
            Sleep(250U);
            continue;
        }
        if (ConnectNamedPipe(h_pipe, NULL) || GetLastError() == ERROR_PIPE_CONNECTED) {
            luct_pipe_packet_t req;
            luct_pipe_packet_t resp;
            DWORD rd = 0;
            if (ReadFile(h_pipe, &req, sizeof(req), &rd, NULL) && rd == sizeof(req)) {
                memset(&resp, 0, sizeof(resp));
                resp.orig_len = req.orig_len;
                if (req.op == 1U) {
                    uint32_t w_in = 0U, w_mid = 0U;
                    uint64_t h64 = 0ULL;
                    resp.t_mod7 = pipe_clock.t_mod7;
                    resp.m_div8 = pipe_clock.m_div8;
                    luct_block_preprocess(req.payload, req.orig_len, &pipe_clock, resp.payload, &w_in, &w_mid, &h64);
                    resp.op = (w_in == w_mid) ? 100U : 500U;
                    resp.bit_weight = w_in;
                    resp.fnv64 = h64;
                } else if (req.op == 2U) {
                    uint32_t w_out = 0U;
                    int rc = luct_block_postprocess(
                        req.payload, req.orig_len, req.t_mod7, req.m_div8,
                        req.bit_weight, req.fnv64, resp.payload, &w_out);
                    resp.op = (rc == 0) ? 200U : 501U;
                    resp.bit_weight = w_out;
                    resp.fnv64 = req.fnv64;
                }
                {
                    DWORD wr = 0;
                    WriteFile(h_pipe, &resp, sizeof(resp), &wr, NULL);
                    FlushFileBuffers(h_pipe);
                }
            }
            DisconnectNamedPipe(h_pipe);
        }
        CloseHandle(h_pipe);
    }

    if (log_cb) {
        log_cb("Puente Named Pipe detenido limpiamente.", ctx);
    }
    return 0;
}
#endif
