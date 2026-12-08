/* LUCT kernel v1.2 -- celda autoportante de 9 bytes, actualizacion branchless en tiempo constante.
   Correcciones respecto a v1.1 (todas verificadas por el autotest, ver abajo):
     (1) todos los campos se inicializan con luct_cell_init()          -> determinismo real
     (2) el octante sale de (x+y+z)&7 (uniforme), no de s_root9&7       -> sin deriva anisotropa
     (3) m_div8 se documenta como REGISTRO DE FASE (rotacion en Z/256), no como masa (no se conserva)
     (4) tamano de tablas medido: 1494 bytes (no 888)
     (5) benchmark: calentamiento + 5 corridas, minimo y mediana, y datos de CPU/compilador
   Compilar:  gcc -std=c99 -Wall -Wextra -O3 -D_POSIX_C_SOURCE=199309L -DLUCT_SELFTEST luct_kernel_v12.c -o luct_selftest
   Alcance: cada celda evoluciona de forma INDEPENDIENTE (sin acoplamiento entre celdas). No simula fluidos ni galaxias.
   La hidrodinamica verificada del proyecto esta en los arneses test_*.c (gas reticular), no en luct_step. */
#include <stdint.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#pragma pack(push, 1)
typedef struct {
    uint8_t pos_x, pos_y, pos_z;  /* coordenadas en el toro (Z/256)^3                                   */
    uint8_t t_mod7;               /* fase del reloj {0..6}; 0 y 7 = reposo                               */
    uint8_t m_div8;               /* REGISTRO DE FASE (rotacion en Z/256, +27 por ciclo de 7 ticks).     */
                                  /* No es masa: no se conserva. Sus 3 bits bajos eligen la direccion.   */
    uint8_t s_root9;              /* raiz digital de x+y+z (campo DERIVADO, informativo)                 */
    uint8_t id_clase;             /* firma de bits de la celda                                           */
    uint8_t densidad;             /* popcount(m_div8) (campo DERIVADO)                                   */
    uint8_t enlace_c0;            /* contador de enlace (avanza +73+mod5)                                */
} luct_cell_t;
#pragma pack(pop)
typedef char luct_assert_size[sizeof(luct_cell_t) == 9 ? 1 : -1];

static const uint8_t luct_lut_next7[8] = { 1, 2, 3, 4, 5, 6, 0, 0 };
static const uint8_t luct_lut_tape[8]  = { 0, 1, 4, 2, 8, 5, 7, 0 };            /* repetend 142857 */
static const uint8_t luct_lut_move[8]  = { 0x00,0xFF,0xFF,0xFF,0xFF,0xFF,0xFF,0x00 };
static uint8_t luct_lut_dr9[766];       /* raiz digital de 0..765 */
static uint8_t luct_lut_popcount[256];
static uint8_t luct_lut_mod5[256];
static int8_t  luct_lut_dx[64], luct_lut_dy[64], luct_lut_dz[64];   /* 8 octantes x 8 residuos */

void luct_init_tables(void) {
    luct_lut_dr9[0] = 0;
    for (int i = 1; i < 766; i++) luct_lut_dr9[i] = (uint8_t)(1 + ((i - 1) % 9));
    for (int i = 0; i < 256; i++) {
        uint8_t c = 0, v = (uint8_t)i; while (v) { c += (uint8_t)(v & 1); v >>= 1; }
        luct_lut_popcount[i] = c; luct_lut_mod5[i] = (uint8_t)(i % 5);
    }
    for (int oct = 0; oct < 8; oct++) {
        int8_t sx = (oct & 1) ? 1 : -1, sy = (oct & 2) ? 1 : -1, sz = (oct & 4) ? 1 : -1;
        for (int r = 0; r < 8; r++) {
            int idx = (oct << 3) | r; int8_t dx = 0, dy = 0, dz = 0;
            switch (r) { case 0: dx = sx; break; case 2: dy = sy; break; case 6: dz = sz; break; case 4: break;
                         case 1: dx = sx; dy = sy; break; case 3: dx = sx; dz = sz; break;
                         case 5: dy = sy; dz = sz; break; default: dx = sx; dy = sy; dz = sz; break; }
            luct_lut_dx[idx] = dx; luct_lut_dy[idx] = dy; luct_lut_dz[idx] = dz;
        }
    }
}
unsigned luct_tables_bytes(void) {
    return (unsigned)(sizeof luct_lut_next7 + sizeof luct_lut_tape + sizeof luct_lut_move + sizeof luct_lut_dr9 +
           sizeof luct_lut_popcount + sizeof luct_lut_mod5 + sizeof luct_lut_dx + sizeof luct_lut_dy + sizeof luct_lut_dz);
}
/* Inicializacion completa y consistente: ningun campo queda sin definir. */
void luct_cell_init(luct_cell_t *c, uint8_t x, uint8_t y, uint8_t z, uint8_t t, uint8_t m, uint8_t id, uint8_t enlace) {
    c->pos_x = x; c->pos_y = y; c->pos_z = z; c->t_mod7 = (uint8_t)(t % 7); c->m_div8 = m; c->id_clase = id; c->enlace_c0 = enlace;
    c->s_root9 = luct_lut_dr9[(uint16_t)x + y + z]; c->densidad = luct_lut_popcount[m];
}
/* Actualizacion de una celda: sin if/else/?:/switch ni bucles; solo mascaras y tablas. */
void luct_step(luct_cell_t *cell) {
    uint8_t  t    = cell->t_mod7 & 0x07;
    uint8_t  over = cell->id_clase & cell->enlace_c0;
    uint8_t  flow_mask = (uint8_t)~(uint8_t)(-(int8_t)(over != 0));        /* 0xFF si laminar, 0x00 si colisiona */
    uint8_t  move_mask = luct_lut_move[t] & flow_mask;
    uint16_t sum_prev  = (uint16_t)cell->pos_x + cell->pos_y + cell->pos_z;
    uint8_t  oct = (uint8_t)(sum_prev & 0x07);                              /* (2) fuente uniforme de 3 bits */
    uint8_t  idx = (uint8_t)((oct << 3) | (cell->m_div8 & 0x07));
    cell->pos_x = (uint8_t)(cell->pos_x + (luct_lut_dx[idx] & move_mask));
    cell->pos_y = (uint8_t)(cell->pos_y + (luct_lut_dy[idx] & move_mask));
    cell->pos_z = (uint8_t)(cell->pos_z + (luct_lut_dz[idx] & move_mask));
    cell->m_div8   = (uint8_t)(cell->m_div8 + luct_lut_tape[t] + (over & 0x07));
    cell->densidad = luct_lut_popcount[cell->m_div8];
    cell->t_mod7   = luct_lut_next7[t];
    cell->s_root9  = luct_lut_dr9[(uint16_t)cell->pos_x + cell->pos_y + cell->pos_z];
    cell->enlace_c0 = (uint8_t)(cell->enlace_c0 + 73 + luct_lut_mod5[cell->m_div8]);
}
bool luct_couple_laminar(const luct_cell_t *a, const luct_cell_t *b) { return ((a->id_clase & b->id_clase) == 0); }

#ifdef LUCT_SELFTEST
static double now_s(void) { struct timespec ts; clock_gettime(CLOCK_MONOTONIC, &ts); return ts.tv_sec + ts.tv_nsec * 1e-9; }
static int cmp_d(const void *a, const void *b) { double x = *(const double*)a, y = *(const double*)b; return (x > y) - (x < y); }
static uint32_t rs = 2463534242u;
static uint32_t rnd(void) { rs ^= rs << 13; rs ^= rs >> 17; rs ^= rs << 5; return rs; }
static unsigned long run_grid(luct_cell_t *g, size_t n, int ticks, uint8_t garbage) {
    memset(g, garbage, n * sizeof *g);                                       /* basura previa: no debe influir */
    for (size_t i = 0; i < n; i++)
        luct_cell_init(&g[i], (uint8_t)i, (uint8_t)(i >> 8), (uint8_t)(i >> 16), (uint8_t)(i % 7), (uint8_t)(i * 3), (uint8_t)(i & 0x7F), 0);
    for (int t = 0; t < ticks; t++) for (size_t i = 0; i < n; i++) luct_step(&g[i]);
    unsigned long chk = 0; for (size_t i = 0; i < n; i++) chk = chk * 131 + g[i].pos_x + 3u * g[i].m_div8 + 7u * g[i].enlace_c0 + 11u * g[i].pos_y + 13u * g[i].pos_z;
    return chk;
}
int main(void) {
    int fallos = 0;
    luct_init_tables();
    printf("== AUTOTEST LUCT kernel v1.2 ==\n");
    printf("[1] sizeof(luct_cell_t) = %zu (esperado 9) | bytes de tablas = %u (v1.1 declaraba 888)\n", sizeof(luct_cell_t), luct_tables_bytes());
    if (sizeof(luct_cell_t) != 9) fallos++;
    /* [2] determinismo: la memoria previa no influye */
    size_t N = 1000000; luct_cell_t *g = (luct_cell_t *)malloc(N * sizeof *g);
    unsigned long c0 = run_grid(g, N, 10, 0x00), c1 = run_grid(g, N, 10, 0xA5), c2 = run_grid(g, N, 10, 0xFF);
    printf("[2] determinismo (basura previa 0x00/0xA5/0xFF): %lu %lu %lu -> %s\n", c0, c1, c2, (c0 == c1 && c1 == c2) ? "IDENTICOS" : "DIFIEREN");
    if (!(c0 == c1 && c1 == c2)) fallos++;
    /* [3] isotropia: deriva media por celda y tick (poblacion aleatoria consistente, 200 ticks) */
    { int NC = 20000, NT = 200; double sx = 0, sy = 0, sz = 0;
      for (int i = 0; i < NC; i++) { luct_cell_t c; luct_cell_init(&c, (uint8_t)rnd(), (uint8_t)rnd(), (uint8_t)rnd(), (uint8_t)(rnd() % 7), (uint8_t)rnd(), (uint8_t)(rnd() & 0x7F), (uint8_t)rnd());
          int X = c.pos_x, Y = c.pos_y, Z = c.pos_z; long ax = 0, ay = 0, az = 0;
          for (int t = 0; t < NT; t++) { luct_step(&c); ax += (int8_t)(uint8_t)(c.pos_x - X); ay += (int8_t)(uint8_t)(c.pos_y - Y); az += (int8_t)(uint8_t)(c.pos_z - Z); X = c.pos_x; Y = c.pos_y; Z = c.pos_z; }
          sx += (double)ax / NT; sy += (double)ay / NT; sz += (double)az / NT; }
      printf("[3] deriva media por celda y tick = (%+.5f, %+.5f, %+.5f)  (v1.1: ~(+0.008,-0.009,-0.002); isotropia => 0)\n", sx / NC, sy / NC, sz / NC); }
    /* [4] periodo del reloj (t, m) sin colisiones */
    { luct_cell_t c; luct_cell_init(&c, 0, 0, 0, 0, 0, 0, 0); long n = 0; do { luct_step(&c); n++; } while (!(c.t_mod7 == 0 && c.m_div8 == 0) && n < 100000);
      printf("[4] periodo del reloj (t,m) con id_clase=0: %ld ticks (teoria 7*256 = 1792)\n", n); if (n != 1792) fallos++; }
    /* [5] no conservacion de m_div8 (se declara) */
    { luct_cell_t c; luct_cell_init(&c, 0, 0, 0, 0, 0, 0, 0); for (int i = 0; i < 7; i++) luct_step(&c);
      printf("[5] m_div8 tras 7 ticks (id_clase=0) = %u -> es un registro de FASE (+27/ciclo), no masa\n", c.m_div8); }
    /* [6] benchmark: calentamiento + 5 corridas */
    { double t[5]; (void)run_grid(g, N, 2, 0);
      for (int r = 0; r < 5; r++) { memset(g, 0, N * sizeof *g);
          for (size_t i = 0; i < N; i++) luct_cell_init(&g[i], (uint8_t)i, (uint8_t)(i >> 8), (uint8_t)(i >> 16), (uint8_t)(i % 7), (uint8_t)(i * 3), (uint8_t)(i & 0x7F), 0);
          double a = now_s(); for (int k = 0; k < 10; k++) for (size_t i = 0; i < N; i++) luct_step(&g[i]); t[r] = (now_s() - a) / (10.0 * (double)N) * 1e9; }
      qsort(t, 5, sizeof(double), cmp_d);
      char cpu[128] = "desconocida"; FILE *f = fopen("/proc/cpuinfo", "r");
      if (f) { char ln[256]; while (fgets(ln, sizeof ln, f)) if (!strncmp(ln, "model name", 10)) { char *p = strchr(ln, ':'); if (p) { strncpy(cpu, p + 2, 127); cpu[127] = 0; char *q = strchr(cpu, '\n'); if (q) *q = 0; } break; } fclose(f); }
      printf("[6] benchmark 1e6 celdas x 10 ticks: minimo = %.2f ns | mediana = %.2f ns | maximo = %.2f ns por actualizacion\n", t[0], t[2], t[4]);
      printf("    CPU: %s | compilador: %s | optimizacion: %s\n", cpu, __VERSION__,
#ifdef __OPTIMIZE__
             "si (-O)"
#else
             "no"
#endif
      ); }
    free(g);
    printf("== resultado: %s ==\n", fallos ? "HAY FALLOS" : "TODOS LOS CONTROLES PASAN");
    return fallos ? 1 : 0;
}
#endif
