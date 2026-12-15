/**
 * @file luct_audit.c
 * @brief Suite Única de Auditoría Empírica para el Núcleo LUCT C99.
 * @license Apache-2.0
 */
#if !defined(_WIN32) && !defined(_POSIX_C_SOURCE)
#define _POSIX_C_SOURCE 200112L
#endif
#include "luct_automata.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#if defined(_WIN32)
#include <malloc.h>
#endif

static uint32_t popcount6(uint8_t x) {
    uint32_t c = 0u;
    for (uint32_t b = 0u; b < 6u; b++) c += (uint32_t)((x >> b) & 1u);
    return c;
}

static void fhp_momentum2(uint8_t s, int32_t *px, int32_t *py) {
    int32_t n0 = (s >> 0) & 1;
    int32_t n1 = (s >> 1) & 1;
    int32_t n2 = (s >> 2) & 1;
    int32_t n3 = (s >> 3) & 1;
    int32_t n4 = (s >> 4) & 1;
    int32_t n5 = (s >> 5) & 1;
    *px = (2 * n0) + n1 - n2 - (2 * n3) - n4 + n5;
    *py = n1 + n2 - n4 - n5;
}

static uint64_t bin_decimal_small(uint32_t n) {
    uint64_t res = 0u, pot10 = 1u;
    while (n > 0u) {
        if (n & 1u) res += pot10;
        n >>= 1;
        pot10 *= 10u;
    }
    return res;
}

int main(void) {
    printf("================================================================\n");
    printf(" LUCT C99 :: AUDITORIA DE NUCLEO UNICO\n");
    printf("================================================================\n");

    /* [1] Geometria exacta (9B/64B/108B), alineacion 64B en pila/heap, 6 bits y limites */
    BloqueL1_64B blk_stack;
    memset(&blk_stack, 0, sizeof(blk_stack));
#if defined(_WIN32)
    BloqueL1_64B *blk = (BloqueL1_64B *)_aligned_malloc(sizeof(BloqueL1_64B), 64u);
    if (!blk) return 1;
#else
    void *mem_l1 = NULL;
    if (posix_memalign(&mem_l1, 64u, sizeof(BloqueL1_64B)) != 0 || !mem_l1) return 1;
    BloqueL1_64B *blk = (BloqueL1_64B *)mem_l1;
#endif
    memset(blk, 0, sizeof(*blk));
    blk->celulas[0].s[0] = 0x2Au;
    blk->celulas[0].s[3] = 63u;
    luct_step_branchless(&blk->celulas[0], 0x55u);
    bool p1_ok = (sizeof(Celula9B) == 9u)
              && (sizeof(BloqueL1_64B) == 64u)
              && (sizeof(Contenedor108B) == 108u)
              && (((uintptr_t)&blk_stack & 63u) == 0u)
              && (((uintptr_t)blk & 63u) == 0u)
              && (blk->celulas[0].s[0] <= 0x3Fu)
              && (blk->celulas[0].s[3] <= 0x3Fu)
              && (blk->celulas[0].c9_clk == 1u)
              && (luct_contenedor_suma_fila(NULL, 99u) == 0u);
#if defined(_WIN32)
    _aligned_free(blk);
#else
    free(mem_l1);
#endif
    printf("[1] Geometria (9/64/108B) + Branchless : %s (runtime=%zu B)\n",
           p1_ok ? "PASS" : "FAIL", sizeof(LuctContenedor));

    /* [2] Aduana 504 (0..4032) + Colision FHP-I 64/64 (masa + momento + biyeccion) */
    LuctTicketAduana t_err  = luct_aduana_evaluar(-1, 0u);
    LuctTicketAduana t_err2 = luct_aduana_evaluar(4033, 0u);
    LuctTicketAduana t_rep  = luct_aduana_evaluar(504, 0u);
    LuctTicketAduana t_505  = luct_aduana_evaluar(505, 0u);
    LuctTicketAduana t_con  = luct_aduana_evaluar(40, 0u);
    LuctTicketAduana t_enl  = luct_aduana_evaluar(3, 64u);

    uint8_t seen[64];
    memset(seen, 0, sizeof(seen));
    bool fhp_64_ok = true;
    for (uint32_t s = 0u; s < 64u; s++) {
        uint8_t nxt = luct_fhp_collide_6b((uint8_t)s);
        int32_t px0 = 0, py0 = 0, px1 = 0, py1 = 0;
        fhp_momentum2((uint8_t)s, &px0, &py0);
        fhp_momentum2(nxt, &px1, &py1);
        if (popcount6((uint8_t)s) != popcount6(nxt) || px0 != px1 || py0 != py1 || nxt >= 64u) {
            fhp_64_ok = false;
        }
        seen[nxt]++;
    }
    for (uint32_t s = 0u; s < 64u; s++) {
        if (seen[s] != 1u) fhp_64_ok = false;
    }

    bool p2_ok = fhp_64_ok
              && (t_err.estado == ADUANA_RANGO_INSUFICIENTE)
              && (t_err2.estado == ADUANA_RANGO_INSUFICIENTE)
              && (t_rep.estado == ADUANA_REPOSO_CIERRE_C9 && t_rep.mod504 == 0u)
              && (t_505.mod504 == 1u)
              && (t_con.estado == ADUANA_ACTIVO_CONTRACCION)
              && (t_enl.estado == ADUANA_ENLACE_SATURADO);
    printf("[2] Aduana 504 + FHP 6b (masa/mom/biy): %s\n", p2_ok ? "PASS" : "FAIL");

    /* [3] Mismo nucleo: Elastico N1->N6, techo exacto 54, alas F6, Guarda F7=0x00, Redes y 64b */
    LuctContenedor c_telar;
    luct_contenedor_init(&c_telar, luct_config_default(LUCT_START_ELASTICO_N1, LUCT_F7_PEDAL_ACTIVO));
    uint8_t nivel0 = c_telar.nivel;
    bool delta_1_ok = true;
    for (uint32_t t = 1u; t <= 120u; t++) {
        if (t <= 40u) luct_contenedor_inyectar_c5(&c_telar, 5u, 12u);
        luct_contenedor_step(&c_telar);
        if (luct_contenedor_masa_total(&c_telar) != c_telar.masa_inyectada) delta_1_ok = false;
    }

    /* Prueba mutante techo 54->55 y lectura completa de fila F6 (no solo F6.C5) */
    LuctContenedor c_umbral;
    luct_contenedor_init(&c_umbral, luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_PEDAL_ACTIVO));
    c_umbral.m[5][4] = 24u;
    c_umbral.m[5][3] = 15u;
    c_umbral.m[5][6] = 14u; /* suma_fila(F6) = 53 < 54: no debe disparar */
    c_umbral.masa_inyectada = 53u;
    luct_contenedor_step(&c_umbral);
    bool umbral_53_no_dispara = (c_umbral.out_f6_c5 == 0u);
    luct_contenedor_inyectar_c5(&c_umbral, 5u, 1u); /* suma_fila(F6) = 54 (C5=25 < 54), alas completan 54 */
    c_umbral.m[5][3] = 15u;
    c_umbral.m[5][6] = 14u;
    c_umbral.m[5][4] = 25u;
    c_umbral.masa_inyectada = luct_contenedor_masa_interna(&c_umbral) + c_umbral.out_f6_c5;
    luct_contenedor_step(&c_umbral);
    bool umbral_54_alas_dispara = (c_umbral.out_f6_c5 > 0u)
                               && (luct_contenedor_masa_total(&c_umbral) == c_umbral.masa_inyectada);

    /* Verifica F7=0x00 con arranque N1: al crecer a N2, bit 7 (F8) activo y bit 6 (F7) en 0 */
    LuctContenedor c_guarda_n1;
    luct_contenedor_init(&c_guarda_n1, luct_config_default(LUCT_START_ELASTICO_N1, LUCT_F7_GUARDA_00));
    luct_contenedor_inyectar_c5(&c_guarda_n1, 5u, 60u);
    luct_contenedor_step(&c_guarda_n1);
    bool guarda_n2_f8_ok = (c_guarda_n1.nivel == 2u)
                        && ((c_guarda_n1.mascara_filas & (1u << 6)) == 0u)
                        && ((c_guarda_n1.mascara_filas & (1u << 7)) != 0u)
                        && (luct_contenedor_suma_fila(&c_guarda_n1, 6u) == 0u)
                        && (luct_contenedor_masa_total(&c_guarda_n1) == 60u);

    LuctContenedor c_guarda;
    luct_contenedor_init(&c_guarda, luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_GUARDA_00));
    luct_contenedor_inyectar_c5(&c_guarda, 4u, 48u);
    luct_contenedor_inyectar_c5(&c_guarda, 7u, 30u);
    bool guarda_f7_ok = true;
    for (uint32_t t = 1u; t <= 120u; t++) {
        luct_contenedor_step(&c_guarda);
        if (luct_contenedor_suma_fila(&c_guarda, 6u) != 0u) guarda_f7_ok = false;
        if (luct_contenedor_masa_total(&c_guarda) != c_guarda.masa_inyectada) guarda_f7_ok = false;
    }

    LuctRed red4q;
    if (!luct_red_init(&red4q, 4u, luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_PEDAL_ACTIVO))) return 1;
    luct_red_conectar(&red4q, 0u, LUCT_PUERTO_F6_C5_OUT, 1u, LUCT_PUERTO_C5_IN);
    luct_red_conectar(&red4q, 1u, LUCT_PUERTO_F6_C5_OUT, 2u, LUCT_PUERTO_C5_IN);
    luct_red_conectar(&red4q, 2u, LUCT_PUERTO_F6_C5_OUT, 3u, LUCT_PUERTO_C5_IN);
    luct_red_conectar(&red4q, 3u, LUCT_PUERTO_F6_C5_OUT, 0u, LUCT_PUERTO_C5_IN);
    for (uint16_t i = 0u; i < 4u; i++) {
        luct_red_inyectar(&red4q, i, 5u, 60u + (uint64_t)i * 6u);
    }
    bool red_4q_ok = true;
    for (uint32_t t = 1u; t <= 120u; t++) {
        luct_red_step(&red4q);
        if (luct_red_masa_total(&red4q) != red4q.masa_total_inyectada) red_4q_ok = false;
    }
    luct_red_free(&red4q);

    LuctRed red3;
    if (!luct_red_init(&red3, 3u, luct_config_default(LUCT_START_ELASTICO_N1, LUCT_F7_PEDAL_ACTIVO))) return 1;
    luct_red_conectar(&red3, 0u, LUCT_PUERTO_F6_C5_OUT, 1u, LUCT_PUERTO_C5_IN);
    luct_red_conectar(&red3, 0u, LUCT_PUERTO_F6_C5_OUT, 2u, LUCT_PUERTO_C5_IN);
    luct_red_conectar(&red3, 0u, LUCT_PUERTO_C3,        1u, LUCT_PUERTO_C3);
    luct_red_conectar(&red3, 0u, LUCT_PUERTO_C6,        2u, LUCT_PUERTO_C6);
    bool red_n1_ok = true;
    for (uint32_t t = 0u; t < 120u; t++) {
        if (t < 40u) luct_red_inyectar(&red3, 0u, 5u, 12u);
        luct_red_step(&red3);
        if (luct_red_masa_total(&red3) != red3.masa_total_inyectada) red_n1_ok = false;
    }
    uint64_t m1 = luct_contenedor_masa_total(&red3.nodos[1]);
    uint64_t m2 = luct_contenedor_masa_total(&red3.nodos[2]);
    if (m1 == 0u || m2 == 0u || red3.nodos[1].nivel < 2u || red3.nodos[2].nivel < 2u) {
        red_n1_ok = false;
    }
    luct_red_free(&red3);

    LuctRed red64;
    if (!luct_red_init(&red64, 2u, luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_PEDAL_ACTIVO))) return 1;
    luct_red_conectar(&red64, 0u, LUCT_PUERTO_F6_C5_OUT, 1u, LUCT_PUERTO_C5_IN);
    luct_red_inyectar(&red64, 0u, 5u, 5000000000ULL);
    for (uint32_t t = 0u; t < 4u; t++) luct_red_step(&red64);
    bool u64_ok = (luct_red_masa_total(&red64) == 5000000000ULL)
               && (luct_contenedor_masa_total(&red64.nodos[1]) > 0u);
    luct_red_free(&red64);

    /* E6: Instantanea 108 B celda a celda (M14), rechazo >255 (M13) y masa_inyectada (M15) */
    Contenedor108B wire108;
    LuctContenedor c_asym, c_rehyd, c_over;
    luct_contenedor_init(&c_asym, luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_PEDAL_ACTIVO));
    for (uint32_t f = 0u; f < LUCT_FILAS; f++) {
        for (uint32_t col = 0u; col < LUCT_COLS; col++) {
            uint64_t v = (uint64_t)((f * LUCT_COLS + col) % 200u) + 1u;
            c_asym.m[f][col] = v;
            c_asym.masa_inyectada += v;
        }
    }
    bool pack_ok = luct_contenedor_pack_108b(&c_asym, &wire108);
    luct_contenedor_unpack_108b(&c_rehyd, &wire108, luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_PEDAL_ACTIVO));
    pack_ok = pack_ok && (memcmp(c_asym.m, c_rehyd.m, sizeof(c_asym.m)) == 0)
                      && (c_rehyd.masa_inyectada == luct_contenedor_masa_interna(&c_rehyd))
                      && (luct_contenedor_masa_total(&c_rehyd) == c_rehyd.masa_inyectada);
    luct_contenedor_init(&c_over, luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_PEDAL_ACTIVO));
    c_over.m[5][4] = 256u;
    if (luct_contenedor_pack_108b(&c_over, &wire108)) pack_ok = false; /* Debe rechazar >255 */

    /* Contrato M10: valvula C5 exacta (x=16 en F1 -> 8 a F2, ambos emiten q_duct=1 -> flujo=2) */
    LuctContenedor c_valv;
    luct_contenedor_init(&c_valv, luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_PEDAL_ACTIVO));
    c_valv.m[0][4] = 16u;
    c_valv.masa_inyectada = 16u;
    luct_contenedor_step(&c_valv);
    bool valvula_c5_ok = (c_valv.flujo_c3_acum == 2u) && (c_valv.flujo_c6_acum == 2u)
                      && (luct_contenedor_masa_total(&c_valv) == 16u);

    /* Contrato M11: orden de drenaje (C5 antes que alas C4/C7/C2/C8) */
    LuctContenedor c_dren;
    luct_contenedor_init(&c_dren, luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_PEDAL_ACTIVO));
    c_dren.m[5][4] = 30u;
    c_dren.m[5][3] = 20u;
    c_dren.m[5][1] = 10u;
    c_dren.masa_inyectada = 60u;
    luct_contenedor_step(&c_dren);
    bool orden_dren_ok = (c_dren.m[5][4] == 0u) && (c_dren.m[5][1] == 10u)
                      && (c_dren.out_f6_c5 == 33u)
                      && (luct_contenedor_masa_total(&c_dren) == 60u);

    bool p3_ok = (nivel0 == 1u) && (c_telar.nivel == 6u) && delta_1_ok && pack_ok
              && valvula_c5_ok && orden_dren_ok
              && umbral_53_no_dispara && umbral_54_alas_dispara
              && (c_telar.flujo_c3_acum > 0u) && (c_telar.flujo_c6_acum > 0u)
              && (c_telar.m[5][2] == 0u) && (c_telar.m[5][5] == 0u)
              && (c_telar.out_f6_c5 > 0u) && (c_telar.eventos_modo_a > 0u) && (c_telar.eventos_modo_b > 0u)
              && guarda_n2_f8_ok && guarda_f7_ok && red_4q_ok && red_n1_ok && u64_ok;
    printf("[3] Dinamica + Techo54 + F7=0 + Redes  : %s (out=%llu, disp=%u, m1=%llu, m2=%llu)\n",
           p3_ok ? "PASS" : "FAIL",
           (unsigned long long)c_telar.out_f6_c5, c_telar.total_disparos_f6,
           (unsigned long long)m1, (unsigned long long)m2);

    /* [4] Medicion real del periodo del ciclo limite tras transitorio (reemplaza %20/%21) */
    LuctContenedor c_ciclo = c_telar;
    for (uint32_t t = 0u; t < 40u; t++) luct_contenedor_step(&c_ciclo);
    uint64_t ref_m[LUCT_FILAS][LUCT_COLS];
    memcpy(ref_m, c_ciclo.m, sizeof(ref_m));
    uint32_t periodo_medido = 0u;
    for (uint32_t k = 1u; k <= 64u; k++) {
        luct_contenedor_step(&c_ciclo);
        if (memcmp(ref_m, c_ciclo.m, sizeof(ref_m)) == 0) {
            periodo_medido = k;
            break;
        }
    }
    bool p4_ok = (periodo_medido > 0u && periodo_medido <= 32u)
              && (luct_contenedor_masa_total(&c_ciclo) == c_ciclo.masa_inyectada);
    printf("[4] Ciclo limite dinamico post-trans.  : %s (periodo=%u ticks)\n",
           p4_ok ? "PASS" : "FAIL", periodo_medido);

    /* [5] Controles Negativos Funcionales CN1..CN4 sobre la API real */
    /* CN1: Inyeccion fuera de rango en red (fila=12) no infla masa_total_inyectada + rechazo puertos */
    LuctRed r_cn1;
    if (!luct_red_init(&r_cn1, 2u, luct_config_default(LUCT_START_ELASTICO_N1, LUCT_F7_PEDAL_ACTIVO))) return 1;
    luct_red_inyectar(&r_cn1, 0u, 12u, 99u); /* debe ignorarse por completo */
    bool cn1 = (luct_red_masa_total(&r_cn1) == r_cn1.masa_total_inyectada)
            && (r_cn1.masa_total_inyectada == 0u)
            && !luct_red_conectar(&r_cn1, 0u, LUCT_PUERTO_C5_IN, 1u, LUCT_PUERTO_C5_IN)
            && !luct_red_conectar(&r_cn1, 0u, LUCT_PUERTO_F6_C5_OUT, 0u, LUCT_PUERTO_C5_IN);
    luct_red_free(&r_cn1);

    /* CN2: Zero-carry coincide 100% con identidad decimal en 0..63 y bordes 32 bits */
    bool cn2 = luct_verificar_zero_carry(0x10000001u, 3u)
            && !luct_verificar_zero_carry(0x30000001u, 3u);
    for (uint32_t a = 0u; a <= 63u; a++) {
        for (uint32_t b = 0u; b <= 63u; b++) {
            bool id_dec = (bin_decimal_small(a) * bin_decimal_small(b)) == bin_decimal_small(a * b);
            if (luct_verificar_zero_carry(a, b) != id_dec) cn2 = false;
        }
    }

    /* CN3: Guarda F7=0x00 desvia inyeccion dirigida a fila 6 y preserva F7 == 0 */
    LuctContenedor c_cn3;
    luct_contenedor_init(&c_cn3, luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_GUARDA_00));
    luct_contenedor_inyectar_c5(&c_cn3, 6u, 30u);
    luct_contenedor_step(&c_cn3);
    bool cn3 = (luct_contenedor_suma_fila(&c_cn3, 6u) == 0u)
            && (luct_contenedor_masa_total(&c_cn3) == 30u);

    /* CN4: Config hostil nucleo_f6 > techo_f6 no provoca underflow en F6 */
    LuctConfig cfg_hostil = luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_PEDAL_ACTIVO);
    cfg_hostil.techo_f6 = 30u;
    cfg_hostil.nucleo_f6 = 50u;
    LuctContenedor c_cn4;
    luct_contenedor_init(&c_cn4, cfg_hostil);
    luct_contenedor_inyectar_c5(&c_cn4, 5u, 40u);
    luct_contenedor_step(&c_cn4);
    bool cn4 = (c_cn4.out_f6_c5 < 40u) && (luct_contenedor_masa_total(&c_cn4) == 40u);

    bool p5_ok = cn1 && cn2 && cn3 && cn4;
    printf("[5] Controles Negativos API (CN1..CN4) : %s\n", p5_ok ? "PASS" : "FAIL");

    bool ok = p1_ok && p2_ok && p3_ok && p4_ok && p5_ok;
    printf("----------------------------------------------------------------\n");
    printf("VEREDICTO NUCLEO UNICO: %s\n", ok ? "5/5 PASS" : "FAIL");
    printf("================================================================\n");
    return ok ? 0 : 1;
}
