/**
 * @file luct_automata.c
 * @brief Implementación Única del Autómata Celular Posicional LUCT (ANSI/ISO C99).
 * @license Apache-2.0
 */
#if !defined(_WIN32) && !defined(_POSIX_C_SOURCE)
#define _POSIX_C_SOURCE 200112L
#endif
#include "luct_automata.h"
#include <stdlib.h>
#include <string.h>
#if defined(_WIN32)
#include <malloc.h>
#endif

static void *luct_aligned_alloc64(size_t bytes) {
#if defined(_WIN32)
    return _aligned_malloc(bytes, 64u);
#else
    void *ptr = NULL;
    if (posix_memalign(&ptr, 64u, bytes) != 0) return NULL;
    return ptr;
#endif
}

static void luct_aligned_free64(void *ptr) {
#if defined(_WIN32)
    _aligned_free(ptr);
#else
    free(ptr);
#endif
}

static const uint16_t MASCARA_NIVEL[7] = {
    0x000u,
    0x420u, /* N1 (18 B): F6 (bit 5) + F11 (bit 10) */
    0x470u, /* N2 (36 B): + (F5, F7) */
    0xC71u, /* N3 (54 B): + (F1, F12) */
    0xE73u, /* N4 (72 B): + (F2, F10) */
    0xF77u, /* N5 (90 B): + (F3, F9) */
    0xFFFu  /* N6 (108 B): + (F4, F8) -> 12 filas completas */
};

/* ============================================================================
 * 1. NÚCLEO BRANCHLESS 9 B (0 SALTOS CONDICIONALES) + COLISIÓN FHP-I 6 BITS
 * ============================================================================ */
#if defined(__GNUC__) || defined(__clang__)
__attribute__((noinline))
#endif
void luct_step_branchless(Celula9B *restrict c, uint8_t mascara_fase) {
    uint8_t clk = (uint8_t)(c->c9_clk & 0x07u);
    uint8_t next = (uint8_t)(clk + 1u);
    uint8_t mask_reset = (uint8_t)(0u - (uint8_t)(next >= 7u));
    clk = (uint8_t)(next & (uint8_t)(~mask_reset));
    c->c9_clk = (uint8_t)((c->c9_clk & 0xF8u) | clk);

    uint8_t nuevo_s0 = (uint8_t)((c->s[0] ^ mascara_fase) & 0x3Fu);
    uint8_t colision = (uint8_t)(c->s[0] & mascara_fase);
    uint8_t choque = (uint8_t)(0u - (uint8_t)(colision != 0u));

    c->s[0] = nuevo_s0;
    c->s[3] = (uint8_t)((c->s[3] + (choque & 1u)) & 0x3Fu);
    c->v_c3 = (uint8_t)((c->v_c3 + (choque & mask_reset & 1u)) & 0x3Fu);
}

uint8_t luct_fhp_collide_6b(uint8_t state6) {
    uint8_t s = (uint8_t)(state6 & 0x3Fu);
    /* Triple simétrica 120°: 0x15 <-> 0x2A */
    if (s == 0x15u) return 0x2Au;
    if (s == 0x2Au) return 0x15u;
    /* Binaria frontal: 0x09 -> 0x12 -> 0x24 -> 0x09 (rotación determinista +60°) */
    if (s == 0x09u) return 0x12u;
    if (s == 0x12u) return 0x24u;
    if (s == 0x24u) return 0x09u;
    return s;
}

/* ============================================================================
 * 2. ADUANA DE ENTRADA (div 9, div 8, div 7, mod 504) Y ZERO-CARRY
 * ============================================================================ */
LuctTicketAduana luct_aduana_evaluar(int32_t n, uint32_t occ_frontera) {
    LuctTicketAduana tk;
    memset(&tk, 0, sizeof(tk));

    if (n < 0 || (uint32_t)n > LUCT_MAX_FLUJO_ADUANA) {
        tk.estado = ADUANA_RANGO_INSUFICIENTE;
        return tk;
    }

    uint32_t u = (uint32_t)n;
    tk.col    = (uint8_t)(u % 9u);
    tk.q_oct  = (uint16_t)(u >> 3);
    tk.r_oct  = (uint8_t)(u & 0x07u);
    tk.t_mod7 = (uint8_t)(u % 7u);
    tk.mod504 = (uint16_t)(u % 504u);

    if (tk.col == 0u && tk.t_mod7 == 0u) {
        tk.estado = ADUANA_REPOSO_CIERRE_C9;
    } else if (tk.col == 3u || tk.col == 6u) {
        tk.estado = (occ_frontera <= LUCT_MAX_CARGA_CELDA)
                  ? ADUANA_ENLACE_PERMEABLE
                  : ADUANA_ENLACE_SATURADO;
    } else if ((tk.q_oct & 0x07u) == 5u) {
        tk.estado = ADUANA_ACTIVO_CONTRACCION;
    } else {
        tk.estado = ADUANA_ACTIVO_REDISTRIB;
    }
    return tk;
}

/* Convolución binaria exacta en 64 bits: sin empaquetado decimal ni overflow hasta UINT32_MAX */
bool luct_verificar_zero_carry(uint32_t a, uint32_t b) {
    uint64_t acc = 0u;
    uint64_t sb = (uint64_t)b;
    for (uint32_t i = 0u; i < 32u; i++) {
        if ((a >> i) & 1u) {
            uint64_t term = sb << i;
            if ((acc & term) != 0u) return false;
            acc |= term;
        }
    }
    return true;
}

/* ============================================================================
 * 3. OPERACIONES DE CONTENEDOR 108 B (SWAP Δ=0, N1..N6, F7 OPCIONAL, VÁLVULA F6)
 * ============================================================================ */
static void swap_carga(uint64_t *emisor, uint64_t *receptor, uint64_t q) {
    uint64_t transf = (*emisor >= q) ? q : *emisor;
    *emisor   -= transf;
    *receptor += transf;
}

uint64_t luct_contenedor_suma_fila(const LuctContenedor *a, uint32_t f) {
    if (!a || f >= LUCT_FILAS) return 0u;
    uint64_t s = 0u;
    for (uint32_t c = 0u; c < LUCT_COLS; c++) s += a->m[f][c];
    return s;
}

uint64_t luct_contenedor_masa_interna(const LuctContenedor *a) {
    if (!a) return 0u;
    uint64_t s = 0u;
    for (uint32_t f = 0u; f < LUCT_FILAS; f++) s += luct_contenedor_suma_fila(a, f);
    return s;
}

uint64_t luct_contenedor_masa_total(const LuctContenedor *a) {
    if (!a) return 0u;
    return luct_contenedor_masa_interna(a) + a->out_f6_c5;
}

uint32_t luct_contenedor_cruz_20b(const LuctContenedor *a) {
    if (!a) return 0u;
    uint32_t mask = 0u, bit = 0u;
    for (uint32_t f = 0u; f < LUCT_FILAS; f++) {
        if (a->m[f][4] > 0u) mask |= (1u << bit);
        bit++;
    }
    for (uint32_t c = 0u; c < LUCT_COLS; c++) {
        if (c == 4u) continue;
        if (a->m[5][c] > 0u) mask |= (1u << bit);
        bit++;
    }
    return mask;
}

static void actualizar_mascara_nivel(LuctContenedor *a) {
    a->mascara_filas = MASCARA_NIVEL[a->nivel];
    if (a->cfg.f7_mode == LUCT_F7_GUARDA_00) {
        a->mascara_filas &= (uint16_t)(~(1u << 6)); /* F7 (índice 6) aislada en 0x00 */
        if (a->nivel >= 2u) {
            a->mascara_filas |= (uint16_t)(1u << 7); /* F8 reemplaza a F7 en N2..N5 */
        }
    }
}

LuctConfig luct_config_default(LuctStartMode start_mode, LuctF7Mode f7_mode) {
    LuctConfig cfg;
    cfg.start_mode    = start_mode;
    cfg.f7_mode       = f7_mode;
    cfg.umbral_polo   = LUCT_UMBRAL_POLO;
    cfg.techo_f6      = LUCT_TECHO_F6;
    cfg.nucleo_f6     = LUCT_NUCLEO_F6;
    cfg.umbral_reposo = LUCT_UMBRAL_REPOSO;
    return cfg;
}

void luct_contenedor_init(LuctContenedor *a, LuctConfig cfg) {
    if (!a) return;
    memset(a, 0, sizeof(*a));
    if (cfg.nucleo_f6 > cfg.techo_f6) {
        cfg.nucleo_f6 = cfg.techo_f6;
    }
    a->cfg = cfg;
    a->nivel = (cfg.start_mode == LUCT_START_COMPLETO_N6) ? 6u : 1u;
    actualizar_mascara_nivel(a);
}

bool luct_contenedor_pack_108b(const LuctContenedor *src, Contenedor108B *dst) {
    if (!src || !dst) return false;
    for (uint32_t f = 0u; f < LUCT_FILAS; f++) {
        for (uint32_t c = 0u; c < LUCT_COLS; c++) {
            if (src->m[f][c] > 255u) return false;
            if (f < 6u) dst->hemisferio_sup[f][c] = (uint8_t)src->m[f][c];
            else        dst->hemisferio_inf[f - 6u][c] = (uint8_t)src->m[f][c];
        }
    }
    return true;
}

void luct_contenedor_unpack_108b(LuctContenedor *dst, const Contenedor108B *src, LuctConfig cfg) {
    if (!dst || !src) return;
    luct_contenedor_init(dst, cfg);
    uint64_t total = 0u;
    for (uint32_t f = 0u; f < LUCT_FILAS; f++) {
        for (uint32_t c = 0u; c < LUCT_COLS; c++) {
            uint64_t v = (f < 6u) ? (uint64_t)src->hemisferio_sup[f][c]
                                  : (uint64_t)src->hemisferio_inf[f - 6u][c];
            if (dst->cfg.f7_mode == LUCT_F7_GUARDA_00 && f == 6u) {
                dst->m[7][c] += v;
            } else {
                dst->m[f][c] += v;
            }
            total += v;
        }
    }
    dst->masa_inyectada = total;
}

void luct_contenedor_inyectar_c5(LuctContenedor *a, uint32_t fila, uint64_t q) {
    if (!a || fila >= LUCT_FILAS) return;
    if (a->cfg.f7_mode == LUCT_F7_GUARDA_00 && fila == 6u) {
        fila = 7u; /* Prohibido escribir en guarda F7 -> desvía a F8 */
    }
    a->m[fila][4] += q;
    a->masa_inyectada += q;
}

static bool fila_permitida(const LuctContenedor *a, uint32_t f) {
    if (f == 5u) return false; /* F6 es válvula ecuatorial, nunca fila de tránsito pasante */
    if (a->cfg.f7_mode == LUCT_F7_GUARDA_00 && f == 6u) return false;
    return ((a->mascara_filas >> f) & 1u) != 0u;
}

static void drenar_polo_a_f6(LuctContenedor *a, uint32_t fila_polo) {
    static const uint32_t orden_cols[5] = { 4u, 3u, 6u, 1u, 7u };
    uint64_t s = luct_contenedor_suma_fila(a, fila_polo);
    if (s <= a->cfg.umbral_polo) return;

    uint64_t rem = s - a->cfg.umbral_polo;
    for (uint32_t k = 0u; k < 5u && rem > 0u; k++) {
        uint32_t c = orden_cols[k];
        uint64_t q = (a->m[fila_polo][c] < rem) ? a->m[fila_polo][c] : rem;
        swap_carga(&a->m[fila_polo][c], &a->m[5][c], q);
        rem -= q;
    }
}

void luct_contenedor_step(LuctContenedor *a) {
    if (!a) return;
    static const uint32_t loop_rows[11] = { 0u, 1u, 2u, 3u, 4u, 6u, 7u, 8u, 9u, 10u, 11u };
    static const uint32_t active_cols[5] = { 1u, 3u, 4u, 6u, 7u };

    /* 1. Crecimiento elástico por saturación (N1 -> N6) con histéresis */
    uint64_t s_f6  = luct_contenedor_suma_fila(a, 5u);
    uint64_t s_f11 = luct_contenedor_suma_fila(a, 10u);
    if ((s_f6 >= a->cfg.techo_f6 || s_f11 >= a->cfg.techo_f6) && a->nivel < 6u) {
        static const uint32_t pares[5][2] = {
            {4u, 6u}, {0u, 11u}, {1u, 9u}, {2u, 8u}, {3u, 7u}
        };
        uint32_t idx = (uint32_t)(a->nivel - 1u);
        uint32_t fa = pares[idx][0];
        uint32_t fb = (a->cfg.f7_mode == LUCT_F7_GUARDA_00 && pares[idx][1] == 6u) ? 7u : pares[idx][1];
        uint64_t exc = (a->m[5][4] > a->cfg.nucleo_f6) ? (a->m[5][4] - a->cfg.nucleo_f6) : 0u;
        if (exc > 0u) {
            uint64_t mitad = exc >> 1;
            swap_carga(&a->m[5][4], &a->m[fa][4], mitad);
            swap_carga(&a->m[5][4], &a->m[fb][4], exc - mitad);
        } else if (s_f11 >= a->cfg.techo_f6 && s_f11 > a->cfg.nucleo_f6) {
            uint64_t exc_f11 = s_f11 - a->cfg.nucleo_f6;
            uint64_t mitad_a = exc_f11 >> 1;
            uint64_t mitad_b = exc_f11 - mitad_a;
            static const uint32_t f11_cols[5] = { 4u, 3u, 6u, 1u, 7u };
            for (uint32_t k = 0u; k < 5u && (mitad_a > 0u || mitad_b > 0u); k++) {
                uint32_t col = f11_cols[k];
                if (mitad_a > 0u && a->m[10][col] > 0u) {
                    uint64_t qa = (a->m[10][col] < mitad_a) ? a->m[10][col] : mitad_a;
                    swap_carga(&a->m[10][col], &a->m[fa][4], qa);
                    mitad_a -= qa;
                }
                if (mitad_b > 0u && a->m[10][col] > 0u) {
                    uint64_t qb = (a->m[10][col] < mitad_b) ? a->m[10][col] : mitad_b;
                    swap_carga(&a->m[10][col], &a->m[fb][4], qb);
                    mitad_b -= qb;
                }
            }
        }
        a->nivel++;
        actualizar_mascara_nivel(a);
    }

    /* 2. Transporte vertical toroidal entre filas activas (sin F6 y sin F7 si es guarda) */
    uint32_t act_list[11];
    uint32_t act_n = 0u;
    for (uint32_t i = 0u; i < 11u; i++) {
        uint32_t r = loop_rows[i];
        if (fila_permitida(a, r)) act_list[act_n++] = r;
    }
    if (act_n > 1u) {
        uint64_t send_buf[LUCT_FILAS][LUCT_COLS];
        memset(send_buf, 0, sizeof(send_buf));
        for (uint32_t i = 0u; i < act_n; i++) {
            uint32_t cur = act_list[i];
            for (uint32_t k = 0u; k < 5u; k++) {
                uint32_t c = active_cols[k];
                send_buf[cur][c] = a->m[cur][c] >> 1;
            }
        }
        for (uint32_t i = 0u; i < act_n; i++) {
            uint32_t cur = act_list[i];
            uint32_t nxt = act_list[(i + 1u) % act_n];
            for (uint32_t k = 0u; k < 5u; k++) {
                uint32_t c = active_cols[k];
                swap_carga(&a->m[cur][c], &a->m[nxt][c], send_buf[cur][c]);
            }
        }
    }

    /* 3. Válvula C5 reparte simétricamente hacia ductos C3 (col 2) y C6 (col 5) */
    for (uint32_t i = 0u; i < act_n; i++) {
        uint32_t f = act_list[i];
        uint64_t x = a->m[f][4];
        if (x >= 2u) {
            uint64_t q_duct = (x >> 3) + ((x < 8u) ? 1u : 0u);
            swap_carga(&a->m[f][4], &a->m[f][2], q_duct);
            swap_carga(&a->m[f][4], &a->m[f][5], q_duct);
            a->flujo_c3_acum += q_duct;
            a->flujo_c6_acum += q_duct;
        }
    }

    /* 4. Ductos C3 y C6 drenan en el mismo tick hacia {C2,C4} y {C7,C8} en espejo exacto */
    for (uint32_t f = 0u; f < LUCT_FILAS; f++) {
        if (a->m[f][2] > 0u) {
            uint64_t q = a->m[f][2];
            uint64_t q_ext = q >> 1;
            swap_carga(&a->m[f][2], &a->m[f][1], q_ext);     /* C2 exterior */
            swap_carga(&a->m[f][2], &a->m[f][3], q - q_ext); /* C4 interior */
        }
        if (a->m[f][5] > 0u) {
            uint64_t q = a->m[f][5];
            uint64_t q_ext = q >> 1;
            swap_carga(&a->m[f][5], &a->m[f][7], q_ext);     /* C8 exterior */
            swap_carga(&a->m[f][5], &a->m[f][6], q - q_ext); /* C7 interior */
        }
    }

    /* 5. Pedaleo en polo Z-: F5<->F7 (modo pedal) o F5<->F8 vía puente F6 (si F7=0x00) */
    if (a->nivel >= 2u) {
        if (a->cfg.f7_mode == LUCT_F7_PEDAL_ACTIVO) {
            for (uint32_t k = 0u; k < 5u; k++) {
                uint32_t c = active_cols[k];
                uint64_t tmp = a->m[4][c];
                a->m[4][c] = a->m[6][c];
                a->m[6][c] = tmp;
            }
            drenar_polo_a_f6(a, 4u);
            drenar_polo_a_f6(a, 6u);
        } else {
            drenar_polo_a_f6(a, 4u);
            drenar_polo_a_f6(a, 7u);
        }
    }

    /* 6. Disparo de salida única (F6, C5) al alcanzar techo_f6 (con guarda anti-underflow) */
    uint64_t f6_sum = luct_contenedor_suma_fila(a, 5u);
    if (f6_sum >= a->cfg.techo_f6 && f6_sum > a->cfg.nucleo_f6) {
        uint64_t disparo = f6_sum - a->cfg.nucleo_f6;
        uint64_t rem = disparo;
        uint64_t d_c5 = (a->m[5][4] < rem) ? a->m[5][4] : rem;
        a->m[5][4] -= d_c5;
        rem -= d_c5;
        static const uint32_t f6_out_cols[4] = { 3u, 6u, 1u, 7u };
        for (uint32_t k = 0u; k < 4u && rem > 0u; k++) {
            uint32_t c = f6_out_cols[k];
            uint64_t dc = (a->m[5][c] < rem) ? a->m[5][c] : rem;
            a->m[5][c] -= dc;
            rem -= dc;
        }
        uint64_t emitido = disparo - rem;
        a->out_f6_c5 += emitido;
        if (emitido > 0u) a->total_disparos_f6++;
    }

    /* 7. Válvula adaptativa 1-bit: Modo A (retiene si F4+F5 > 60) vs Modo B (retorna a F5 activa) */
    if (a->nivel >= 2u) {
        uint64_t f4_actual = luct_contenedor_suma_fila(a, 3u);
        uint64_t f5_actual = luct_contenedor_suma_fila(a, 4u);
        if ((f4_actual + f5_actual) > a->cfg.umbral_reposo) {
            a->eventos_modo_a++;
        } else {
            uint64_t espacio_f5 = (f5_actual < a->cfg.umbral_polo)
                                ? (a->cfg.umbral_polo - f5_actual) : 0u;
            uint64_t f6_rem = luct_contenedor_suma_fila(a, 5u);
            uint64_t cand = (f6_rem < espacio_f5) ? f6_rem : espacio_f5;
            uint64_t paso = (cand < LUCT_PASO_RETORNO) ? cand : LUCT_PASO_RETORNO;
            if (paso > 0u) {
                uint64_t rem = paso;
                uint64_t r_c5 = (a->m[5][4] < rem) ? a->m[5][4] : rem;
                swap_carga(&a->m[5][4], &a->m[4][4], r_c5);
                rem -= r_c5;
                static const uint32_t ret_cols[4] = { 3u, 6u, 1u, 7u };
                for (uint32_t k = 0u; k < 4u && rem > 0u; k++) {
                    uint32_t c = ret_cols[k];
                    uint64_t rc = (a->m[5][c] < rem) ? a->m[5][c] : rem;
                    swap_carga(&a->m[5][c], &a->m[4][c], rc);
                    rem -= rc;
                }
                a->eventos_modo_b++;
            }
        }
    }

    /* 8. Reloj C9 mod 7 desacoplado de carga física */
    for (uint32_t f = 0u; f < LUCT_FILAS; f++) {
        uint32_t r = a->c9_reloj[f] + 1u;
        uint32_t rst = (uint32_t)(r >= 7u);
        a->c9_reloj[f] = r * (1u - rst);
    }
}

/* ============================================================================
 * 4. RED MULTI-CONTENEDOR (N NODOS ACOPLADOS POR PUERTOS)
 * ============================================================================ */
bool luct_red_init(LuctRed *red, uint16_t num_nodos, LuctConfig cfg) {
    if (!red || num_nodos == 0u || num_nodos > LUCT_MAX_NODOS) return false;
    void *ptr = luct_aligned_alloc64((size_t)num_nodos * sizeof(LuctContenedor));
    if (!ptr) return false;
    memset(red, 0, sizeof(*red));
    red->nodos = (LuctContenedor *)ptr;
    red->num_nodos = num_nodos;
    for (uint16_t i = 0u; i < num_nodos; i++) {
        luct_contenedor_init(&red->nodos[i], cfg);
    }
    return true;
}

void luct_red_free(LuctRed *red) {
    if (!red) return;
    luct_aligned_free64(red->nodos);
    red->nodos = NULL;
    red->num_nodos = 0u;
}

bool luct_red_conectar(LuctRed *red, uint16_t orig, LuctPuerto po, uint16_t dest, LuctPuerto pd) {
    if (!red || orig >= red->num_nodos || dest >= red->num_nodos || orig == dest) return false;
    if (po == LUCT_PUERTO_C5_IN || pd == LUCT_PUERTO_F6_C5_OUT) return false;
    if (red->num_enlaces >= LUCT_MAX_ENLACES) return false;
    for (uint16_t i = 0u; i < red->num_enlaces; i++) {
        LuctEnlace cur = red->enlaces[i];
        if (cur.origen == orig && cur.p_origen == po &&
            cur.destino == dest && cur.p_destino == pd) {
            return false;
        }
    }
    LuctEnlace *e = &red->enlaces[red->num_enlaces++];
    e->origen    = orig;
    e->p_origen  = po;
    e->destino   = dest;
    e->p_destino = pd;
    return true;
}

void luct_red_inyectar(LuctRed *red, uint16_t nodo, uint32_t fila, uint64_t q) {
    if (!red || nodo >= red->num_nodos || fila >= LUCT_FILAS) return;
    luct_contenedor_inyectar_c5(&red->nodos[nodo], fila, q);
    red->masa_total_inyectada += q;
}

void luct_red_step(LuctRed *red) {
    if (!red) return;

    for (uint16_t i = 0u; i < red->num_nodos; i++) {
        luct_contenedor_step(&red->nodos[i]);
    }

    uint16_t fanout_f6[LUCT_MAX_NODOS] = { 0 };
    uint64_t pool_f6[LUCT_MAX_NODOS]   = { 0 };
    uint16_t usados_f6[LUCT_MAX_NODOS] = { 0 };

    for (uint16_t k = 0u; k < red->num_enlaces; k++) {
        LuctEnlace e = red->enlaces[k];
        if (e.p_origen == LUCT_PUERTO_F6_C5_OUT && e.origen < red->num_nodos) {
            fanout_f6[e.origen]++;
        }
    }
    for (uint16_t i = 0u; i < red->num_nodos; i++) {
        pool_f6[i] = red->nodos[i].out_f6_c5;
    }

    for (uint16_t k = 0u; k < red->num_enlaces; k++) {
        LuctEnlace e = red->enlaces[k];
        LuctContenedor *src = &red->nodos[e.origen];
        LuctContenedor *dst = &red->nodos[e.destino];

        uint32_t dest_col = (e.p_destino == LUCT_PUERTO_C3) ? 2u
                          : (e.p_destino == LUCT_PUERTO_C6) ? 5u : 4u;

        uint32_t dest_row = (e.p_destino == LUCT_PUERTO_C5_IN ||
                             e.p_destino == LUCT_PUERTO_F6_C5_OUT ||
                             dst->nivel < 3u) ? 5u : 0u;

        if (e.p_origen == LUCT_PUERTO_F6_C5_OUT && pool_f6[e.origen] > 0u) {
            uint16_t f_cnt = fanout_f6[e.origen];
            uint16_t idx = ++usados_f6[e.origen];
            uint64_t q = pool_f6[e.origen] / f_cnt;
            if (idx == f_cnt) {
                q += pool_f6[e.origen] % f_cnt;
            }
            if (q > 0u && src->out_f6_c5 >= q) {
                src->out_f6_c5 -= q;
                dst->m[dest_row][dest_col] += q;
            }
        } else if (e.p_origen == LUCT_PUERTO_C3) {
            uint32_t src_row = (src->m[5][1] > 1u) ? 5u : 10u;
            if (src->m[src_row][1] > 1u) {
                uint64_t q = src->m[src_row][1] >> 1;
                swap_carga(&src->m[src_row][1], &dst->m[dest_row][dest_col], q);
            }
        } else if (e.p_origen == LUCT_PUERTO_C6) {
            uint32_t src_row = (src->m[5][7] > 1u) ? 5u : 10u;
            if (src->m[src_row][7] > 1u) {
                uint64_t q = src->m[src_row][7] >> 1;
                swap_carga(&src->m[src_row][7], &dst->m[dest_row][dest_col], q);
            }
        }
    }
    red->tick++;
}

uint64_t luct_red_masa_total(const LuctRed *red) {
    if (!red) return 0u;
    uint64_t s = 0u;
    for (uint16_t i = 0u; i < red->num_nodos; i++) {
        s += luct_contenedor_masa_total(&red->nodos[i]);
    }
    return s;
}
