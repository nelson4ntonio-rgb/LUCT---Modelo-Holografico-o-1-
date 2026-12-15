/* fhp_rotor_chaveta.c - Modos FHP-I Bipolar en S, Rotor Cerrado (Rodamiento Libre) y Acople Chaveta
 * Compilacion: gcc -std=c99 -O3 -Wall -Wextra -Werror -D_POSIX_C_SOURCE=200112L fhp_rotor_chaveta.c -o fhp_rotor_chaveta -lm
 *
 * Mantiene reglas estrictamente locales O(1) por nodo (doble bufer uint8_t + mascara local int8_t de forzado)
 * con conservacion exacta de masa (Delta == 0) en los 4 modos evaluados.
 */
#define _POSIX_C_SOURCE 200112L
#include <math.h>
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define NX 320
#define NY 64
#define N_STEPS 20000
#define N_AVG 8000

typedef enum {
    MODO_BIPOLAR = 0,
    MODO_ROTOR_LIBRE = 1,
    MODO_CHAVETA_SUELTA = 2,
    MODO_CHAVETA_ANCLADA = 3
} RotorMode;

static uint8_t LUT_COLISION[64];
static const int8_t DX[6] = { 1, 0, -1, -1, -1, 0 };
static const int8_t DY[6] = { 0, 1, 1, 0, -1, -1 };
static const uint8_t REBOTE[6] = { 3, 4, 5, 0, 1, 2 };

static void init_fhp_lut(void) {
    for (int s = 0; s < 64; s++) {
        LUT_COLISION[s] = (uint8_t)s;
    }
    LUT_COLISION[0x09] = 0x12;
    LUT_COLISION[0x12] = 0x24;
    LUT_COLISION[0x24] = 0x09;
    LUT_COLISION[0x15] = 0x2A;
    LUT_COLISION[0x2A] = 0x15;
}

static int contar_particulas(const uint8_t *grid) {
    int total = 0;
    for (int i = 0; i < NX * NY; i++) {
        uint8_t s = grid[i];
        for (int k = 0; k < 6; k++) {
            total += (s >> k) & 1;
        }
    }
    return total;
}

static void setup_geometry(uint8_t *walls, int8_t *fzone, RotorMode mode) {
    memset(walls, 0, NX * NY);
    memset(fzone, 0, NX * NY);

    for (int x = 0; x < NX; x++) {
        walls[x] = 1u;
        walls[(NY - 1) * NX + x] = 1u;
    }

    if (mode == MODO_BIPOLAR) {
        for (int x = 0; x < NX; x++) {
            walls[31 * NX + x] = 1u;
            walls[32 * NX + x] = 1u;
        }
        for (int y = 1; y < 31; y++) {
            for (int x = 0; x < NX; x++) fzone[y * NX + x] = 1;
        }
        for (int y = 33; y < NY - 1; y++) {
            for (int x = 0; x < NX; x++) fzone[y * NX + x] = -1;
        }
    } else if (mode == MODO_ROTOR_LIBRE) {
        for (int y = 0; y < NY; y++) {
            walls[y * NX + 0] = 1u;
            walls[y * NX + (NX - 1)] = 1u;
        }
        for (int x = 18; x <= 301; x++) {
            walls[31 * NX + x] = 1u;
            walls[32 * NX + x] = 1u;
        }
        for (int y = 1; y < 31; y++) {
            for (int x = 18; x <= 301; x++) fzone[y * NX + x] = 1;
        }
        for (int y = 33; y < NY - 1; y++) {
            for (int x = 18; x <= 301; x++) fzone[y * NX + x] = -1;
        }
    } else {
        int clutch = (mode == MODO_CHAVETA_ANCLADA);
        for (int y = 1; y <= 43; y++) {
            walls[y * NX + 15] = 1u;
            walls[y * NX + 304] = 1u;
        }
        for (int x = 32; x <= 287; x++) {
            walls[21 * NX + x] = 1u;
            walls[22 * NX + x] = 1u;
        }
        for (int x = 15; x <= 304; x++) {
            if (!clutch || x < 40 || x > 280) {
                walls[43 * NX + x] = 1u;
            }
        }
        for (int y = 1; y <= 20; y++) {
            for (int x = 32; x <= 287; x++) fzone[y * NX + x] = 1;
        }
        for (int y = 23; y <= 42; y++) {
            for (int x = 32; x <= 287; x++) fzone[y * NX + x] = -1;
        }
    }
}

typedef struct {
    int p0;
    int p1;
    int delta;
    double u_sup;
    double u_inf;
    double u_ext;
    double v_left;
    double v_right;
    double torque;
    double r2_sup;
} RotorReport;

static int run_mode(RotorMode mode, RotorReport *rep, FILE *fcsv) {
    uint8_t *grid = (uint8_t *)calloc(NX * NY, sizeof(uint8_t));
    uint8_t *next_grid = (uint8_t *)calloc(NX * NY, sizeof(uint8_t));
    uint8_t *walls = (uint8_t *)calloc(NX * NY, sizeof(uint8_t));
    int8_t *fzone = (int8_t *)calloc(NX * NY, sizeof(int8_t));
    double *u_prof = (double *)calloc(NY, sizeof(double));

    if (!grid || !next_grid || !walls || !fzone || !u_prof) {
        free(grid); free(next_grid); free(walls); free(fzone); free(u_prof);
        return -1;
    }

    setup_geometry(walls, fzone, mode);

    uint32_t rng = 123456789u;
    for (int y = 1; y < NY - 1; y++) {
        for (int x = 0; x < NX; x++) {
            int idx = y * NX + x;
            if (walls[idx]) continue;
            uint8_t s = 0u;
            for (int k = 0; k < 6; k++) {
                rng = rng * 1664525u + 1013904223u;
                if ((rng % 100u) < 30u) s |= (uint8_t)(1u << k);
            }
            grid[idx] = s;
        }
    }

    rep->p0 = contar_particulas(grid);
    double v_left_acc = 0.0, v_right_acc = 0.0;
    long cnt_left = 0, cnt_right = 0;

    for (int step = 0; step < N_STEPS; step++) {
        for (int y = 1; y < NY - 1; y++) {
            for (int x = 0; x < NX; x++) {
                int idx = y * NX + x;
                if (walls[idx]) { grid[idx] = 0u; continue; }
                uint8_t s = LUT_COLISION[grid[idx]];
                int8_t fz = fzone[idx];
                if (fz > 0) {
                    if (((s & 0x01u) == 0u) && ((s & 0x08u) != 0u)) {
                        rng = rng * 1664525u + 1013904223u;
                        if ((rng % 10000u) < 15u) s = (uint8_t)((s & ~0x08u) | 0x01u);
                    }
                } else if (fz < 0) {
                    if (((s & 0x08u) == 0u) && ((s & 0x01u) != 0u)) {
                        rng = rng * 1664525u + 1013904223u;
                        if ((rng % 10000u) < 15u) s = (uint8_t)((s & ~0x01u) | 0x08u);
                    }
                }
                grid[idx] = s;
            }
        }

        memset(next_grid, 0, NX * NY);
        for (int y = 0; y < NY; y++) {
            int shift = y & 1;
            for (int x = 0; x < NX; x++) {
                int idx = y * NX + x;
                uint8_t s = grid[idx];
                if (!s) continue;
                for (int k = 0; k < 6; k++) {
                    if ((s >> k) & 1u) {
                        int dx = (k == 1 || k == 2 || k == 4 || k == 5) ? (DX[k] + shift) : DX[k];
                        int nx = (x + dx + NX) % NX;
                        int ny = y + DY[k];
                        if (ny <= 0 || ny >= NY - 1 || walls[ny * NX + nx]) {
                            next_grid[idx] |= (uint8_t)(1u << REBOTE[k]);
                        } else {
                            next_grid[ny * NX + nx] |= (uint8_t)(1u << k);
                        }
                    }
                }
            }
        }
        uint8_t *tmp = grid; grid = next_grid; next_grid = tmp;

        if (step >= (N_STEPS - N_AVG)) {
            for (int y = 1; y < NY - 1; y++) {
                double vx_row = 0.0;
                int cols = 0;
                for (int x = 0; x < NX; x++) {
                    int idx = y * NX + x;
                    if (walls[idx]) continue;
                    cols++;
                    uint8_t s = grid[idx];
                    vx_row += (double)((s & 1) - ((s >> 3) & 1))
                            + 0.5 * (double)(((s >> 1) & 1) - ((s >> 2) & 1) - ((s >> 4) & 1) + ((s >> 5) & 1));
                }
                if (cols > 0) u_prof[y] += vx_row / (double)cols;
            }
            if (mode != MODO_BIPOLAR) {
                int xL0 = (mode == MODO_ROTOR_LIBRE) ? 1 : 16;
                int xL1 = (mode == MODO_ROTOR_LIBRE) ? 17 : 31;
                int xR0 = (mode == MODO_ROTOR_LIBRE) ? 302 : 288;
                int xR1 = (mode == MODO_ROTOR_LIBRE) ? 318 : 303;
                int yG0 = (mode == MODO_ROTOR_LIBRE) ? 31 : 21;
                int yG1 = (mode == MODO_ROTOR_LIBRE) ? 32 : 22;
                for (int y = yG0; y <= yG1; y++) {
                    for (int x = xL0; x <= xL1; x++) {
                        uint8_t s = grid[y * NX + x];
                        v_left_acc += 0.8660254 * (double)(((s >> 1) & 1) + ((s >> 2) & 1) - ((s >> 4) & 1) - ((s >> 5) & 1));
                        cnt_left++;
                    }
                    for (int x = xR0; x <= xR1; x++) {
                        uint8_t s = grid[y * NX + x];
                        v_right_acc += 0.8660254 * (double)(((s >> 1) & 1) + ((s >> 2) & 1) - ((s >> 4) & 1) - ((s >> 5) & 1));
                        cnt_right++;
                    }
                }
            }
        }
    }

    rep->p1 = contar_particulas(grid);
    rep->delta = rep->p1 - rep->p0;

    for (int y = 0; y < NY; y++) u_prof[y] /= (double)N_AVG;

    rep->torque = 0.0;
    for (int y = 1; y < NY - 1; y++) {
        rep->torque += (31.5 - (double)y) * u_prof[y];
    }

    rep->v_left = cnt_left > 0 ? v_left_acc / (double)cnt_left : 0.0;
    rep->v_right = cnt_right > 0 ? v_right_acc / (double)cnt_right : 0.0;

    if (mode == MODO_BIPOLAR || mode == MODO_ROTOR_LIBRE) {
        double sup = 0.0, inf = 0.0;
        for (int y = 1; y <= 30; y++) sup += u_prof[y];
        for (int y = 33; y <= 62; y++) inf += u_prof[y];
        rep->u_sup = sup / 30.0;
        rep->u_inf = inf / 30.0;
        rep->u_ext = 0.0;

        double u_pk = u_prof[15];
        double sup_mean = rep->u_sup, ss_res = 0.0, ss_tot = 0.0;
        for (int y = 1; y <= 30; y++) {
            double yc = (double)y - 15.5;
            double ut = u_pk * (1.0 - (yc * yc) / (15.0 * 15.0));
            ss_res += (u_prof[y] - ut) * (u_prof[y] - ut);
            ss_tot += (u_prof[y] - sup_mean) * (u_prof[y] - sup_mean);
        }
        rep->r2_sup = (ss_tot > 1e-12) ? (1.0 - ss_res / ss_tot) : 0.0;
    } else {
        double sup = 0.0, inf = 0.0, ext = 0.0;
        for (int y = 1; y <= 20; y++) sup += u_prof[y];
        for (int y = 23; y <= 42; y++) inf += u_prof[y];
        for (int y = 44; y <= 62; y++) ext += u_prof[y];
        rep->u_sup = sup / 20.0;
        rep->u_inf = inf / 20.0;
        rep->u_ext = ext / 19.0;
        rep->r2_sup = 0.0;
    }

    if (fcsv) {
        const char *mname = (mode == MODO_BIPOLAR) ? "bipolar_S"
                          : (mode == MODO_ROTOR_LIBRE) ? "rotor_libre"
                          : (mode == MODO_CHAVETA_SUELTA) ? "chaveta_suelta"
                          : "chaveta_anclada";
        for (int y = 0; y < NY; y++) {
            fprintf(fcsv, "%s,%d,%.6f\n", mname, y, u_prof[y]);
        }
    }

    free(grid); free(next_grid); free(walls); free(fzone); free(u_prof);
    return 0;
}

int main(void) {
    init_fhp_lut();
    printf("================================================================\n");
    printf(" AUDITORIA FHP-I :: BIPOLAR S, ROTOR LIBRE Y CHAVETA ACOPLADA\n");
    printf("================================================================\n");

    FILE *fcsv = fopen("perfil_rotor_chaveta.csv", "w");
    if (!fcsv) return 1;
    fprintf(fcsv, "modo,y,u_medido\n");

    RotorReport r_bip, r_free, r_suelta, r_anclada;
    if (run_mode(MODO_BIPOLAR, &r_bip, fcsv) != 0 ||
        run_mode(MODO_ROTOR_LIBRE, &r_free, fcsv) != 0 ||
        run_mode(MODO_CHAVETA_SUELTA, &r_suelta, fcsv) != 0 ||
        run_mode(MODO_CHAVETA_ANCLADA, &r_anclada, fcsv) != 0) {
        fclose(fcsv);
        return 1;
    }
    fclose(fcsv);

    double abs_suelta = fabs(r_suelta.u_ext) > 1e-9 ? fabs(r_suelta.u_ext) : 1e-9;
    double clutch_gain = fabs(r_anclada.u_ext) / abs_suelta;

    printf("[1] BIPOLAR_S      : T0=%d->%d (Delta=%d) | u_sup=%.5f u_inf=%.5f | R2_sup=%.4f | torque=%.3f\n",
           r_bip.p0, r_bip.p1, r_bip.delta, r_bip.u_sup, r_bip.u_inf, r_bip.r2_sup, r_bip.torque);
    printf("[2] ROTOR_LIBRE    : T0=%d->%d (Delta=%d) | u_sup=%.5f u_inf=%.5f | v_izq=%.5f v_der=%.5f\n",
           r_free.p0, r_free.p1, r_free.delta, r_free.u_sup, r_free.u_inf, r_free.v_left, r_free.v_right);
    printf("[3] CHAVETA_SUELTA : T0=%d->%d (Delta=%d) | u_sup=%.5f u_inf=%.5f | u_ext=%.5f\n",
           r_suelta.p0, r_suelta.p1, r_suelta.delta, r_suelta.u_sup, r_suelta.u_inf, r_suelta.u_ext);
    printf("[4] CHAVETA_ANCLADA: T0=%d->%d (Delta=%d) | u_sup=%.5f u_inf=%.5f | u_ext=%.5f (ganancia=%.1fx)\n",
           r_anclada.p0, r_anclada.p1, r_anclada.delta, r_anclada.u_sup, r_anclada.u_inf, r_anclada.u_ext, clutch_gain);

    int ok = (r_bip.delta == 0 && r_free.delta == 0 && r_suelta.delta == 0 && r_anclada.delta == 0)
          && (r_free.u_sup > 0.03 && r_free.u_inf < -0.03 && r_free.v_right > 0.03 && r_free.v_left < -0.03)
          && (r_anclada.u_ext < -0.005 && clutch_gain >= 20.0);

    printf("[OK] Exportado 'perfil_rotor_chaveta.csv' | Veredicto: %s\n", ok ? "CONFORMIDAD TOTAL" : "FALLO");
    return ok ? 0 : 2;
}
