/**
 * @file test_luct_ports.c
 * @brief Batería determinista de calibración CV3 (5x3, peso=6) y controles CN1..CN4 para luct_ports.
 * @license Apache-2.0
 *
 * Compilar con:
 *   gcc -std=c99 -O3 -Wall -Wextra -Werror -pedantic luct_automata.c luct_ports.c test_luct_ports.c -o test_luct_ports
 */
#include "luct_ports.h"
#include <stdio.h>
#include <string.h>

static const char *HASH_ESPERADO_AUTOMATA_H =
    "3244d5243b4987de6ce6bd952eee2fb9861520a20280b29d7c66d224a22de4fd";
static const char *HASH_ESPERADO_AUTOMATA_C =
    "fe35ea59d73769aa1ae4fc037b5d9b0334f42f0168f0e63d661183a912e3c684";

/* SHA-256 autocontenido en C99 estricto (sin bibliotecas externas) */
typedef struct {
    uint32_t state[8];
    uint64_t bitlen;
    uint8_t  data[64];
    size_t   datalen;
} LuctSha256Ctx;

#define ROTR32(a, b) (((a) >> (b)) | ((a) << (32u - (b))))

static const uint32_t SHA256_K[64] = {
    0x428a2f98u, 0x71374491u, 0xb5c0fbcfu, 0xe9b5dba5u, 0x3956c25bu, 0x59f111f1u, 0x923f82a4u, 0xab1c5ed5u,
    0xd807aa98u, 0x12835b01u, 0x243185beu, 0x550c7dc3u, 0x72be5d74u, 0x80deb1feu, 0x9bdc06a7u, 0xc19bf174u,
    0xe49b69c1u, 0xefbe4786u, 0x0fc19dc6u, 0x240ca1ccu, 0x2de92c6fu, 0x4a7484aau, 0x5cb0a9dcu, 0x76f988dau,
    0x983e5152u, 0xa831c66du, 0xb00327c8u, 0xbf597fc7u, 0xc6e00bf3u, 0xd5a79147u, 0x06ca6351u, 0x14292967u,
    0x27b70a85u, 0x2e1b2138u, 0x4d2c6dfcu, 0x53380d13u, 0x650a7354u, 0x766a0abbu, 0x81c2c92eu, 0x92722c85u,
    0xa2bfe8a1u, 0xa81a664bu, 0xc24b8b70u, 0xc76c51a3u, 0xd192e819u, 0xd6990624u, 0xf40e3585u, 0x106aa070u,
    0x19a4c116u, 0x1e376c08u, 0x2748774cu, 0x34b0bcb5u, 0x391c0cb3u, 0x4ed8aa4au, 0x5b9cca4fu, 0x682e6ff3u,
    0x748f82eeu, 0x78a5636fu, 0x84c87814u, 0x8cc70208u, 0x90befffau, 0xa4506cebu, 0xbef9a3f7u, 0xc67178f2u
};

static void sha256_transform(LuctSha256Ctx *ctx, const uint8_t data[64]) {
    uint32_t m[64];
    uint32_t a, b, c, d, e, f, g, h, t1, t2;
    size_t i, j;

    for (i = 0u, j = 0u; i < 16u; ++i, j += 4u) {
        m[i] = ((uint32_t)data[j] << 24) | ((uint32_t)data[j + 1u] << 16) |
               ((uint32_t)data[j + 2u] << 8) | ((uint32_t)data[j + 3u]);
    }
    for (; i < 64u; ++i) {
        uint32_t s0 = ROTR32(m[i - 15u], 7u) ^ ROTR32(m[i - 15u], 18u) ^ (m[i - 15u] >> 3);
        uint32_t s1 = ROTR32(m[i - 2u], 17u) ^ ROTR32(m[i - 2u], 19u) ^ (m[i - 2u] >> 10);
        m[i] = m[i - 16u] + s0 + m[i - 7u] + s1;
    }

    a = ctx->state[0]; b = ctx->state[1]; c = ctx->state[2]; d = ctx->state[3];
    e = ctx->state[4]; f = ctx->state[5]; g = ctx->state[6]; h = ctx->state[7];

    for (i = 0u; i < 64u; ++i) {
        uint32_t S1 = ROTR32(e, 6u) ^ ROTR32(e, 11u) ^ ROTR32(e, 25u);
        uint32_t ch = (e & f) ^ ((~e) & g);
        uint32_t S0 = ROTR32(a, 2u) ^ ROTR32(a, 13u) ^ ROTR32(a, 22u);
        uint32_t maj = (a & b) ^ (a & c) ^ (b & c);
        t1 = h + S1 + ch + SHA256_K[i] + m[i];
        t2 = S0 + maj;
        h = g; g = f; f = e; e = d + t1;
        d = c; c = b; b = a; a = t1 + t2;
    }

    ctx->state[0] += a; ctx->state[1] += b; ctx->state[2] += c; ctx->state[3] += d;
    ctx->state[4] += e; ctx->state[5] += f; ctx->state[6] += g; ctx->state[7] += h;
}

static void sha256_init(LuctSha256Ctx *ctx) {
    ctx->datalen = 0u;
    ctx->bitlen  = 0u;
    ctx->state[0] = 0x6a09e667u; ctx->state[1] = 0xbb67ae85u;
    ctx->state[2] = 0x3c6ef372u; ctx->state[3] = 0xa54ff53au;
    ctx->state[4] = 0x510e527fu; ctx->state[5] = 0x9b05688cu;
    ctx->state[6] = 0x1f83d9abu; ctx->state[7] = 0x5be0cd19u;
}

static void sha256_update(LuctSha256Ctx *ctx, const uint8_t *data, size_t len) {
    size_t i;
    for (i = 0u; i < len; ++i) {
        ctx->data[ctx->datalen] = data[i];
        ctx->datalen++;
        if (ctx->datalen == 64u) {
            sha256_transform(ctx, ctx->data);
            ctx->bitlen += 512u;
            ctx->datalen = 0u;
        }
    }
}

static void sha256_final_hex(LuctSha256Ctx *ctx, char hex_out[65]) {
    size_t i = ctx->datalen;
    uint8_t hash[32];
    static const char HEX[] = "0123456789abcdef";

    if (ctx->datalen < 56u) {
        ctx->data[i++] = 0x80u;
        while (i < 56u) ctx->data[i++] = 0x00u;
    } else {
        ctx->data[i++] = 0x80u;
        while (i < 64u) ctx->data[i++] = 0x00u;
        sha256_transform(ctx, ctx->data);
        memset(ctx->data, 0, 56u);
    }

    ctx->bitlen += (uint64_t)ctx->datalen * 8u;
    ctx->data[63] = (uint8_t)(ctx->bitlen);
    ctx->data[62] = (uint8_t)(ctx->bitlen >> 8);
    ctx->data[61] = (uint8_t)(ctx->bitlen >> 16);
    ctx->data[60] = (uint8_t)(ctx->bitlen >> 24);
    ctx->data[59] = (uint8_t)(ctx->bitlen >> 32);
    ctx->data[58] = (uint8_t)(ctx->bitlen >> 40);
    ctx->data[57] = (uint8_t)(ctx->bitlen >> 48);
    ctx->data[56] = (uint8_t)(ctx->bitlen >> 56);
    sha256_transform(ctx, ctx->data);

    for (i = 0u; i < 4u; ++i) {
        uint32_t j;
        for (j = 0u; j < 8u; ++j) {
            hash[i + j * 4u] = (uint8_t)((ctx->state[j] >> (24u - i * 8u)) & 0xFFu);
        }
    }
    for (i = 0u; i < 32u; ++i) {
        hex_out[i * 2u]      = HEX[(hash[i] >> 4) & 0x0Fu];
        hex_out[i * 2u + 1u] = HEX[hash[i] & 0x0Fu];
    }
    hex_out[64] = '\0';
}

static bool sha256_archivo(const char *path, char hex_out[65]) {
    FILE *f = fopen(path, "rb");
    LuctSha256Ctx ctx;
    uint8_t buf[4096];
    size_t n;
    if (!f) {
        return false;
    }
    sha256_init(&ctx);
    while ((n = fread(buf, 1u, sizeof(buf), f)) > 0u) {
        sha256_update(&ctx, buf, n);
    }
    fclose(f);
    sha256_final_hex(&ctx, hex_out);
    return true;
}

static bool test_sin_tocar_motor(void) {
    char hash_h[65];
    char hash_c[65];
    LuctBrainPort bp;
    uint32_t paso;
    const uint32_t entradas[4][2] = { {0u, 0u}, {9u, 0u}, {0u, 9u}, {9u, 9u} };

    if ((!sha256_archivo("luct_automata.h", hash_h) &&
         !sha256_archivo("luct-c99/luct_automata.h", hash_h)) ||
        (!sha256_archivo("luct_automata.c", hash_c) &&
         !sha256_archivo("luct-c99/luct_automata.c", hash_c))) {
        printf("[FAIL] T_PORT_SIN_TOCAR_MOTOR: no se pudieron leer luct_automata.h / luct_automata.c\n");
        return false;
    }

    if (strcmp(hash_h, HASH_ESPERADO_AUTOMATA_H) != 0 ||
        strcmp(hash_c, HASH_ESPERADO_AUTOMATA_C) != 0) {
        printf("[FAIL] T_PORT_SIN_TOCAR_MOTOR: hash alterado\n  h=%s\n  c=%s\n", hash_h, hash_c);
        return false;
    }

    if (!luct_brain_open(&bp)) {
        printf("[FAIL] T_PORT_SIN_TOCAR_MOTOR: luct_brain_open fallo\n");
        return false;
    }

    for (paso = 0u; paso < 100u; ++paso) {
        uint32_t idx = paso % 4u;
        LuctPortSnapshot s;
        luct_brain_write_input(&bp, CANAL_OJO_IZQ, entradas[idx][0]);
        luct_brain_write_input(&bp, CANAL_OJO_DER, entradas[idx][1]);
        luct_brain_tick(&bp);
        s = luct_brain_read_output(&bp);
        if (s.delta_masa != 0) {
            printf("[FAIL] T_PORT_SIN_TOCAR_MOTOR: delta_masa=%lld en paso %u\n",
                   (long long)s.delta_masa, paso);
            luct_brain_close(&bp);
            return false;
        }
    }

    luct_brain_close(&bp);
    printf("[PASS] T_PORT_SIN_TOCAR_MOTOR: SHA-256 intacto y 100 pasos con delta_masa == 0 (peso=6)\n");
    return true;
}

static bool test_calibracion_5x3_t1(void) {
    /* Tabla §6.1: 0, 6, 9 y 15 bits * 6 -> 0, 36, 54, 90; out_f6_c5 = 0, 0, 27, 63 */
    static const uint32_t bits_casos[4]     = { 0u,  6u,  9u, 15u };
    static const uint64_t out_esperado[4]   = { 0u,  0u, 27u, 63u };
    static const uint64_t f5_esperado[4]    = { 0u,  6u,  6u,  6u };
    static const uint64_t f6_esperado[4]    = { 0u, 30u, 21u, 21u };
    uint32_t k;
    bool ok = true;

    for (k = 0u; k < 4u; k++) {
        uint8_t grid_l[LUCT_DUAL_CELDAS];
        uint8_t grid_c[LUCT_DUAL_CELDAS];
        LuctDualGridEval ev;
        LuctContenedor c;
        uint32_t i;
        uint64_t f5_act, f6_act, tot_act;

        memset(grid_l, 0, sizeof(grid_l));
        memset(grid_c, 0, sizeof(grid_c));
        for (i = 0u; i < bits_casos[k]; i++) {
            grid_l[i] = 1u;
        }
        ev = luct_dual_eval_5x3(grid_l, grid_c, true, true, k, LUCT_PORT_PESO_BIT);

        luct_contenedor_init(&c, luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_PEDAL_ACTIVO));
        luct_contenedor_inyectar_c5(&c, 5u, ev.carga_inyectable);
        luct_contenedor_step(&c);

        f5_act  = luct_contenedor_suma_fila(&c, 4u);
        f6_act  = luct_contenedor_suma_fila(&c, 5u);
        tot_act = luct_contenedor_masa_total(&c);

        if (ev.bits_activos != bits_casos[k] ||
            ev.carga_inyectable != (uint64_t)bits_casos[k] * 6u ||
            c.out_f6_c5 != out_esperado[k] ||
            f5_act != f5_esperado[k] ||
            f6_act != f6_esperado[k] ||
            tot_act != ev.carga_inyectable) {
            ok = false;
            printf("[FAIL] CAL(%u bits): q=%llu out=%llu f5=%llu f6=%llu tot=%llu\n",
                   bits_casos[k], (unsigned long long)ev.carga_inyectable,
                   (unsigned long long)c.out_f6_c5, (unsigned long long)f5_act,
                   (unsigned long long)f6_act, (unsigned long long)tot_act);
        }
    }

    printf("[%s] T_PORT_CALIBRACION_5X3_T1: 0/6/9/15 bits * 6 -> out(0,0,27,63) F5(0,6,6,6) F6(0,30,21,21)\n",
           ok ? "PASS" : "FAIL");
    return ok;
}

static bool test_asimetria(void) {
    LuctBrainPort bp;
    LuctPortSnapshot s;
    bool ok;

    if (!luct_brain_open(&bp)) {
        return false;
    }
    luct_brain_write_input(&bp, CANAL_OJO_IZQ, 9u);
    luct_brain_write_input(&bp, CANAL_OJO_DER, 0u);
    luct_brain_tick(&bp);
    s = luct_brain_read_output(&bp);

    ok = (s.disparos_ojo_izq == 1u) &&
         (s.disparos_ojo_der == 0u) &&
         (s.f6 == 0u) &&
         (s.giro_neto == 27) &&
         (s.estado == ESTADO_INARMONICO) &&
         (s.accion == ACCION_GIRO_DER) &&
         (s.delta_masa == 0);

    printf("[%s] T_PORT_ASIMETRIA (9,0 * 6 = 54,0): dL=%u dR=%u f6=%llu giro=%lld estado=%d accion=%d\n",
           ok ? "PASS" : "FAIL",
           s.disparos_ojo_izq, s.disparos_ojo_der,
           (unsigned long long)s.f6, (long long)s.giro_neto, (int)s.estado, (int)s.accion);

    luct_brain_close(&bp);
    return ok;
}

static bool test_choque_frontal(void) {
    LuctBrainPort bp;
    LuctPortSnapshot s;
    bool ok;

    if (!luct_brain_open(&bp)) {
        return false;
    }
    luct_brain_write_input(&bp, CANAL_OJO_IZQ, 9u);
    luct_brain_write_input(&bp, CANAL_OJO_DER, 9u);
    luct_brain_tick(&bp);
    s = luct_brain_read_output(&bp);

    ok = (s.disparos_ojo_izq == 1u) &&
         (s.disparos_ojo_der == 1u) &&
         (s.f6 == 27u) &&
         (s.giro_neto == 0) &&
         (s.estado == ESTADO_ARMONICO) &&
         (s.accion == ACCION_FRENAR_ESQUIVAR) &&
         (s.delta_masa == 0);

    printf("[%s] T_PORT_CHOQUE_FRONTAL (9,9 * 6 = 54,54): dL=%u dR=%u f6=%llu giro=%lld estado=%d accion=%d\n",
           ok ? "PASS" : "FAIL",
           s.disparos_ojo_izq, s.disparos_ojo_der,
           (unsigned long long)s.f6, (long long)s.giro_neto, (int)s.estado, (int)s.accion);

    luct_brain_close(&bp);
    return ok;
}

static bool test_controles_negativos_cn1_cn4(void) {
    /* CN1: Ruptura SWAP simulada sobre copia de masa -> delta != 0 */
    LuctContenedor c1;
    uint64_t masa_rota;
    bool cn1_ok, cn2_ok, cn3_ok, cn4_ok;

    luct_contenedor_init(&c1, luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_PEDAL_ACTIVO));
    luct_contenedor_inyectar_c5(&c1, 5u, 54u);
    luct_contenedor_step(&c1);
    c1.m[4][4] += 1u; /* perturbación deliberada de SWAP roto */
    masa_rota = luct_contenedor_masa_total(&c1);
    cn1_ok = (masa_rota != c1.masa_inyectada);

    /* CN2: Violación de guarda F7 bajo LUCT_F7_GUARDA_00 -> F7 permanece 0x00 */
    LuctContenedor c2;
    uint64_t f7_sum;
    luct_contenedor_init(&c2, luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_GUARDA_00));
    luct_contenedor_inyectar_c5(&c2, 6u, 54u); /* intento de escritura directa en F7 */
    luct_contenedor_step(&c2);
    f7_sum = luct_contenedor_suma_fila(&c2, 6u);
    cn2_ok = (f7_sum == 0u) && (luct_contenedor_masa_total(&c2) == 54u);

    /* CN3: Saturación de frontera en enlace C3/C6 (occ > 63 -> ADUANA_ENLACE_SATURADO) */
    LuctTicketAduana tk_sat = luct_aduana_evaluar(12, 64u);
    LuctTicketAduana tk_perm = luct_aduana_evaluar(12, 63u);
    cn3_ok = (tk_sat.estado == ADUANA_ENLACE_SATURADO) &&
             (tk_perm.estado == ADUANA_ENLACE_PERMEABLE);

    /* CN4: Corte causal MOTOR OFF frente a 15 bits (90 unidades por ojo) */
    LuctBrainPort bp;
    LuctPortSnapshot s;
    if (!luct_brain_open(&bp)) {
        return false;
    }
    luct_brain_set_causal(&bp, false);
    luct_brain_write_input(&bp, CANAL_OJO_IZQ, 15u);
    luct_brain_write_input(&bp, CANAL_OJO_DER, 15u);
    luct_brain_tick(&bp);
    s = luct_brain_read_output(&bp);
    if (!bp.motor_activo && s.accion == ACCION_AVANZAR) {
        bp.choques_con_off++;
    }
    cn4_ok = (s.f6 == 0u) && (s.c3 == 0u) && (s.c6 == 0u) && (s.adn20 == 0u) &&
             (s.disparos_ojo_izq == 0u) && (s.disparos_ojo_der == 0u) &&
             (s.accion == ACCION_AVANZAR) && (bp.choques_con_off == 1u) &&
             (s.delta_masa == 0);
    luct_brain_close(&bp);

    printf("[%s] T_PORT_CN1_CN4: CN1(swap!=0)=%d CN2(F7==0)=%d CN3(occ>63)=%d CN4(OFF=0)=%d\n",
           (cn1_ok && cn2_ok && cn3_ok && cn4_ok) ? "PASS" : "FAIL",
           cn1_ok ? 1 : 0, cn2_ok ? 1 : 0, cn3_ok ? 1 : 0, cn4_ok ? 1 : 0);
    return cn1_ok && cn2_ok && cn3_ok && cn4_ok;
}

static bool test_memoria_adn20(void) {
    LuctBrainPort bp;
    LuctPortSnapshot s;
    uint32_t patron_guardado;
    uint32_t patron_perturbado;
    uint32_t dist_identico;
    uint32_t dist_perturbado;
    bool ok;

    if (!luct_brain_open(&bp)) {
        return false;
    }
    luct_brain_write_input(&bp, CANAL_OJO_IZQ, 9u);
    luct_brain_write_input(&bp, CANAL_OJO_DER, 9u);
    luct_brain_tick(&bp);
    s = luct_brain_read_output(&bp);

    patron_guardado   = s.adn20;
    patron_perturbado = s.adn20 ^ 0x00003u;
    dist_identico     = luct_port_hamming_adn20(s.adn20, patron_guardado);
    dist_perturbado   = luct_port_hamming_adn20(s.adn20, patron_perturbado);

    ok = (patron_guardado != 0u) && (dist_identico == 0u) && (dist_perturbado > 0u);

    printf("[%s] T_PORT_MEMORIA_ADN20: adn20=0x%05X dH(id)=%u dH(pert)=%u\n",
           ok ? "PASS" : "FAIL", s.adn20, dist_identico, dist_perturbado);

    luct_brain_close(&bp);
    return ok;
}

int main(void) {
    int passed = 0;
    const int total = 6;

    if (test_sin_tocar_motor())          passed++;
    if (test_calibracion_5x3_t1())       passed++;
    if (test_asimetria())                passed++;
    if (test_choque_frontal())           passed++;
    if (test_controles_negativos_cn1_cn4()) passed++;
    if (test_memoria_adn20())            passed++;

    printf("RESULTADO BATERIA luct_ports: %d/%d PASS\n", passed, total);
    return (passed == total) ? 0 : 1;
}
