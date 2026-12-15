/* test_adversarial.c - Auditoria de bordes, fuzzing Delta=0 y benchmark comparativo
 * Compilar: gcc -std=c99 -O3 -Wall -Wextra -Werror test_adversarial.c luct_automata.c -o test_adversarial
 */
#if !defined(_WIN32) && !defined(_POSIX_C_SOURCE)
#define _POSIX_C_SOURCE 199309L
#endif
#include "luct_automata.h"
#include <stdio.h>
#include <stdint.h>
#include <time.h>

/* PRNG determinista (xorshift32) para fuzzing reproducible */
static uint32_t xorshift32(uint32_t *st) {
    uint32_t x = *st;
    x ^= x << 13;
    x ^= x >> 17;
    x ^= x << 5;
    *st = x;
    return x;
}

/* Version de referencia CON RAMAS (if/else) para comparar contra luct_step_branchless */
#if defined(__GNUC__) || defined(__clang__)
__attribute__((noinline))
#endif
static void luct_step_con_ramas(Celula9B *restrict c, uint8_t mascara_fase) {
    uint8_t clk = (uint8_t)(c->c9_clk & 0x07u) + 1u;
    int reset = 0;
    if (clk >= 7u) {
        clk = 0u;
        reset = 1;
    }
    c->c9_clk = (uint8_t)((c->c9_clk & 0xF8u) | clk);

    uint8_t colision = (uint8_t)(c->s[0] & mascara_fase);
    c->s[0] = (uint8_t)((c->s[0] ^ mascara_fase) & 0x3Fu);
    if (colision != 0u) {
        c->s[3] = (uint8_t)((c->s[3] + 1u) & 0x3Fu);
        if (reset) {
            c->v_c3 = (uint8_t)((c->v_c3 + 1u) & 0x3Fu);
        }
    }
}

static double ns_transcurridos(struct timespec t0, struct timespec t1) {
    return (double)(t1.tv_sec - t0.tv_sec) * 1e9 + (double)(t1.tv_nsec - t0.tv_nsec);
}

int main(void) {
    printf("=== 1. AUDITORIA DE HUELLA REAL EN RAM ===\n");
    printf("sizeof(Celula9B)       = %zu B\n", sizeof(Celula9B));
    printf("sizeof(BloqueL1_64B)   = %zu B\n", sizeof(BloqueL1_64B));
    printf("sizeof(Contenedor108B) = %zu B (formato compacto)\n", sizeof(Contenedor108B));
    printf("sizeof(LuctContenedor) = %zu B (motor runtime 64-bit)\n\n", sizeof(LuctContenedor));

    printf("=== 2. FUZZING DETERMINISTA DE CONSERVACION (10.000 TICKS x 4 MODOS) ===\n");
    uint32_t seed = 0x14122026u;
    int fallos_masa = 0;
    for (int sm = 0; sm <= 1; sm++) {
        for (int fm = 0; fm <= 1; fm++) {
            LuctContenedor a;
            luct_contenedor_init(&a, luct_config_default((LuctStartMode)sm, (LuctF7Mode)fm));
            for (int t = 0; t < 10000; t++) {
                uint32_t r = xorshift32(&seed);
                if ((r & 3u) == 0u) {
                    luct_contenedor_inyectar_c5(&a, r % 12u, (r >> 8) & 0xFFu);
                }
                luct_contenedor_step(&a);
                if (luct_contenedor_masa_total(&a) != a.masa_inyectada) {
                    fallos_masa++;
                    break;
                }
            }
            printf("[Modo start=%d f7=%d] inyectada=%llu | total=%llu | F7=%llu -> %s\n",
                   sm, fm,
                   (unsigned long long)a.masa_inyectada,
                   (unsigned long long)luct_contenedor_masa_total(&a),
                   (unsigned long long)luct_contenedor_suma_fila(&a, 6u),
                   (luct_contenedor_masa_total(&a) == a.masa_inyectada) ? "OK (Delta=0)" : "FALLO");
        }
    }

    printf("\n=== 3. PRUEBA DE BORDES HOSTILES ===\n");
    /* 3a. Config hostil: nucleo_f6 > techo_f6 */
    LuctConfig bad_cfg = luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_PEDAL_ACTIVO);
    bad_cfg.techo_f6 = 30u;
    bad_cfg.nucleo_f6 = 50u;
    LuctContenedor b;
    luct_contenedor_init(&b, bad_cfg);
    luct_contenedor_inyectar_c5(&b, 5u, 40u); /* F6 = 40 >= techo(30), pero < nucleo(50) */
    luct_contenedor_step(&b);
    bool underflow_cfg = (b.out_f6_c5 == 40u) || (luct_contenedor_masa_total(&b) != 40u);
    printf("[Config nucleo>techo] F6 tras 1 tick = %llu | out = %llu %s\n",
           (unsigned long long)luct_contenedor_suma_fila(&b, 5u),
           (unsigned long long)b.out_f6_c5,
           underflow_cfg ? "(FALLO: underflow!)" : "(OK)");

    /* 3b. Puerto C5_IN usado como origen, self-loop y enlace duplicado */
    LuctRed red;
    luct_red_init(&red, 2u, luct_config_default(LUCT_START_ELASTICO_N1, LUCT_F7_PEDAL_ACTIVO));
    bool acepto_c5_origen = luct_red_conectar(&red, 0u, LUCT_PUERTO_C5_IN, 1u, LUCT_PUERTO_C5_IN);
    bool acepto_self_loop = luct_red_conectar(&red, 0u, LUCT_PUERTO_F6_C5_OUT, 0u, LUCT_PUERTO_C5_IN);
    bool ok_link1 = luct_red_conectar(&red, 0u, LUCT_PUERTO_F6_C5_OUT, 1u, LUCT_PUERTO_C5_IN);
    bool dup_link = luct_red_conectar(&red, 0u, LUCT_PUERTO_F6_C5_OUT, 1u, LUCT_PUERTO_C5_IN);
    printf("[Red C5_IN como origen] devolvio=%s | self=%s | dup=%s -> %s\n",
           acepto_c5_origen ? "true" : "false",
           acepto_self_loop ? "true" : "false",
           dup_link ? "true" : "false",
           (!acepto_c5_origen && !acepto_self_loop && ok_link1 && !dup_link) ? "OK" : "FALLO");
    luct_red_free(&red);

    printf("\n=== 4. BENCHMARK COMPARATIVO: BRANCHLESS vs CON RAMAS (7 x 20M ITERACIONES) ===\n");
    const uint32_t N = 20000000u;
    const int RUNS = 7;
    double bl_runs[7], br_runs[7], sp_runs[7];
    bool paridad = true;

    for (int r = 0; r < RUNS; r++) {
        Celula9B c1 = {{0x15,0,0,0,0,0}, 0, 0, 0};
        Celula9B c2 = c1;
        struct timespec t0, t1;

        uint32_t s1 = 0xCAFEBABEu + (uint32_t)r;
        clock_gettime(CLOCK_MONOTONIC, &t0);
        for (uint32_t i = 0; i < N; i++) {
            luct_step_branchless(&c1, (uint8_t)(xorshift32(&s1) & 0x3Fu));
        }
        clock_gettime(CLOCK_MONOTONIC, &t1);
        bl_runs[r] = ns_transcurridos(t0, t1) / (double)N;

        uint32_t s2 = 0xCAFEBABEu + (uint32_t)r;
        clock_gettime(CLOCK_MONOTONIC, &t0);
        for (uint32_t i = 0; i < N; i++) {
            luct_step_con_ramas(&c2, (uint8_t)(xorshift32(&s2) & 0x3Fu));
        }
        clock_gettime(CLOCK_MONOTONIC, &t1);
        br_runs[r] = ns_transcurridos(t0, t1) / (double)N;
        sp_runs[r] = br_runs[r] / bl_runs[r];

        if (c1.s[0] != c2.s[0] || c1.s[3] != c2.s[3] ||
            c1.v_c3 != c2.v_c3 || c1.c9_clk != c2.c9_clk) {
            paridad = false;
        }
    }

    for (int i = 0; i < RUNS - 1; i++) {
        for (int j = i + 1; j < RUNS; j++) {
            if (bl_runs[j] < bl_runs[i]) { double t = bl_runs[i]; bl_runs[i] = bl_runs[j]; bl_runs[j] = t; }
            if (br_runs[j] < br_runs[i]) { double t = br_runs[i]; br_runs[i] = br_runs[j]; br_runs[j] = t; }
            if (sp_runs[j] < sp_runs[i]) { double t = sp_runs[i]; sp_runs[i] = sp_runs[j]; sp_runs[j] = t; }
        }
    }

    printf("Branchless (mediana 7 corridas) : %.2f ns/tick [rango %.2f - %.2f]\n",
           bl_runs[3], bl_runs[0], bl_runs[6]);
    printf("Con ramas  (mediana 7 corridas) : %.2f ns/tick [rango %.2f - %.2f]\n",
           br_runs[3], br_runs[0], br_runs[6]);
    printf("Speedup mediana                 : %.2fx | Paridad exacta de estado: %s\n",
           sp_runs[3], paridad ? "SI" : "NO");

    return (fallos_masa == 0 && !underflow_cfg && !acepto_c5_origen &&
            !acepto_self_loop && ok_link1 && !dup_link && paridad) ? 0 : 1;
}
