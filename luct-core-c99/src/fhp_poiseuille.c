/* fhp_poiseuille.c - Simulador FHP-I en Z7* para Canal de Poiseuille (Regimen Laminar)
 * Compilacion: gcc -std=c99 -O3 -Wall -Wextra -Werror fhp_poiseuille.c -o fhp_poiseuille -lm
 */
#define _POSIX_C_SOURCE 200112L
#include <stdio.h>
#include <stdlib.h>
#include <stdint.h>
#include <stdbool.h>
#include <string.h>
#include <math.h>

#define NX 320          /* Longitud periodica del canal (eje X) */
#define NY 64           /* Altura del canal (paredes fijas en y=0 e y=NY-1) */
#define N_STEPS 20000   /* Pasos totales para regimen estacionario */
#define N_AVG 8000      /* Ventana final de promediado temporal */

static uint8_t LUT_COLISION[64];

static const int8_t DX[6] = { 1,  0, -1, -1, -1,  0 };
static const int8_t DY[6] = { 0,  1,  1,  0, -1, -1 };
static const uint8_t REBOTE[6] = { 3, 4, 5, 0, 1, 2 };

static void init_fhp_lut(void) {
    for (int state = 0; state < 64; state++) {
        LUT_COLISION[state] = (uint8_t)state;
    }
    LUT_COLISION[0x09] = 0x12; /* {0, 3} -> {1, 4} */
    LUT_COLISION[0x12] = 0x24; /* {1, 4} -> {2, 5} */
    LUT_COLISION[0x24] = 0x09; /* {2, 5} -> {0, 3} */

    LUT_COLISION[0x15] = 0x2A; /* {0, 2, 4} -> {1, 3, 5} */
    LUT_COLISION[0x2A] = 0x15; /* {1, 3, 5} -> {0, 2, 4} */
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

int main(void) {
    init_fhp_lut();
    printf("========================================================\n");
    printf(" AUDITORIA FHP-I EN Z7* - SIMULACION CANAL DE POISEUILLE\n");
    printf("========================================================\n");
    printf("Malla: %d x %d | Pasos: %d | Ventana promedio: %d | Forzado: 0.15%%\n", NX, NY, N_STEPS, N_AVG);

    uint8_t *grid = (uint8_t *)calloc(NX * NY, sizeof(uint8_t));
    uint8_t *next_grid = (uint8_t *)calloc(NX * NY, sizeof(uint8_t));
    double *u_profile = (double *)calloc(NY, sizeof(double));

    if (!grid || !next_grid || !u_profile) {
        fprintf(stderr, "[ERROR] Fallo en asignacion de memoria.\n");
        free(grid);
        free(next_grid);
        free(u_profile);
        return 1;
    }

    uint32_t rng = 123456789u;
    for (int y = 1; y < NY - 1; y++) {
        for (int x = 0; x < NX; x++) {
            uint8_t state = 0;
            for (int k = 0; k < 6; k++) {
                rng = rng * 1664525u + 1013904223u;
                if ((rng % 100u) < 30u) {
                    state |= (uint8_t)(1u << k);
                }
            }
            grid[y * NX + x] = state;
        }
    }

    int part_inicial = contar_particulas(grid);
    printf("Test T0 - Particulas iniciales: %d\n", part_inicial);

    for (int step = 0; step < N_STEPS; step++) {
        for (int y = 1; y < NY - 1; y++) {
            for (int x = 0; x < NX; x++) {
                int idx = y * NX + x;
                uint8_t s = LUT_COLISION[grid[idx]];

                if (((s & 0x01u) == 0u) && ((s & 0x08u) != 0u)) {
                    rng = rng * 1664525u + 1013904223u;
                    if ((rng % 10000u) < 15u) {
                        s = (uint8_t)((s & ~0x08u) | 0x01u);
                    }
                }
                grid[idx] = s;
            }
        }

        memset(next_grid, 0, NX * NY * sizeof(uint8_t));
        for (int y = 0; y < NY; y++) {
            int shift = (y & 1);
            for (int x = 0; x < NX; x++) {
                uint8_t s = grid[y * NX + x];
                if (!s) continue;

                for (int k = 0; k < 6; k++) {
                    if ((s >> k) & 1u) {
                        int dx = (k == 1 || k == 2 || k == 4 || k == 5) ? (DX[k] + shift) : DX[k];
                        int nx = (x + dx + NX) % NX;
                        int ny = y + DY[k];

                        if (ny <= 0 || ny >= NY - 1) {
                            next_grid[y * NX + x] |= (uint8_t)(1u << REBOTE[k]);
                        } else {
                            next_grid[ny * NX + nx] |= (uint8_t)(1u << k);
                        }
                    }
                }
            }
        }

        uint8_t *tmp = grid;
        grid = next_grid;
        next_grid = tmp;

        if (step >= (N_STEPS - N_AVG)) {
            for (int y = 1; y < NY - 1; y++) {
                double vx_row = 0.0;
                for (int x = 0; x < NX; x++) {
                    uint8_t s = grid[y * NX + x];
                    int n0 = (s >> 0) & 1;
                    int n1 = (s >> 1) & 1;
                    int n2 = (s >> 2) & 1;
                    int n3 = (s >> 3) & 1;
                    int n4 = (s >> 4) & 1;
                    int n5 = (s >> 5) & 1;
                    vx_row += (double)(n0 - n3) + 0.5 * (double)(n1 - n2 - n4 + n5);
                }
                u_profile[y] += (vx_row / (double)NX);
            }
        }
    }

    int part_final = contar_particulas(grid);
    int delta_part = part_final - part_inicial;

    for (int y = 0; y < NY; y++) {
        u_profile[y] /= (double)N_AVG;
    }

    FILE *fp = fopen("perfil_poiseuille_medido.csv", "w");
    if (fp) {
        fprintf(fp, "y,u_medido\n");
        for (int y = 0; y < NY; y++) {
            fprintf(fp, "%d,%.6f\n", y, u_profile[y]);
        }
        fclose(fp);
        printf("[OK] Archivo 'perfil_poiseuille_medido.csv' exportado.\n");
    }

    int y_mid = NY / 2;
    double u_max = u_profile[y_mid];
    double ss_tot = 0.0, ss_res = 0.0, u_mean = 0.0;

    for (int y = 1; y < NY - 1; y++) {
        u_mean += u_profile[y];
    }
    u_mean /= (double)(NY - 2);

    double a = -4.0 * u_max / ((double)(NY - 2) * (double)(NY - 2));
    for (int y = 1; y < NY - 1; y++) {
        double y_c = (double)y - (double)(NY - 1) / 2.0;
        double u_teorico = u_max + a * (y_c * y_c);
        if (u_teorico < 0.0) u_teorico = 0.0;
        ss_res += (u_profile[y] - u_teorico) * (u_profile[y] - u_teorico);
        ss_tot += (u_profile[y] - u_mean) * (u_profile[y] - u_mean);
    }

    double r2 = 1.0 - (ss_res / ss_tot);
    printf("--------------------------------------------------------\n");
    printf("Test T0 - Particulas finales : %d (Delta: %d -> %s)\n",
           part_final, delta_part, (delta_part == 0) ? "100%% CONSERVACION" : "FALLO DE MASA");
    printf("Velocidad maxima (u_max)     : %.5f\n", u_max);
    printf("Velocidad media  (u_mean)    : %.5f\n", u_mean);
    printf("Razon u_max / u_mean         : %.3f (Teoria 2D: 1.500)\n", u_max / u_mean);
    printf("Determinacion Parabolica R^2 : %.4f\n", r2);
    printf("--------------------------------------------------------\n");

    int status = (r2 >= 0.985 && delta_part == 0) ? 0 : 1;
    printf("%s\n", (status == 0)
           ? "[CONFORMIDAD TOTAL]: Conservacion exacta y perfil de Poiseuille verificados."
           : "[ADVERTENCIA]: Parametros fuera de cota esperada.");

    free(grid);
    free(next_grid);
    free(u_profile);
    return status;
}
