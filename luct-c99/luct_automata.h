/**
 * @file luct_automata.h
 * @brief Núcleo Único del Autómata Celular Posicional LUCT (ANSI/ISO C99).
 * @license Apache-2.0
 *
 * Un solo motor paramétrico sin lógica duplicada para:
 *  - Nivel 0: Célula atómica de 9 bytes (6 canales + 2 ductos + 1 reloj mod 7).
 *  - Empaque L1: Bloque de 64 bytes (7 x 9 B + 1 B guarda).
 *  - Contenedor 108 B (12 filas x 9 cols, partición 4/3 y Cruz ADN C5 U F6 = 20 B).
 *  - Modos configurables sobre la misma base:
 *      * Arranque N1 (18 B / 20 B) -> N6 (108 B) con histéresis o grilla completa.
 *      * F7 como pedal activo (F5 <-> F7) o guarda aislada (F7 = 0x00, 54->55->56).
 *      * Redes multi-contenedor N (1=108B, 4=432B, 6=648B o chasis conectado por puertos).
 *      * Colisión discreta de 6 bits (FHP-I Z7*) integrada sobre los 6 sectores.
 */
#ifndef LUCT_AUTOMATA_H
#define LUCT_AUTOMATA_H

#include <stdbool.h>
#include <stdint.h>
#include <stddef.h>

#ifdef __cplusplus
extern "C" {
#endif

#define LUCT_FILAS              12u
#define LUCT_COLS               9u
#define LUCT_CONTENEDOR_BYTES   108u
#define LUCT_MAX_CARGA_CELDA    63u
#define LUCT_MAX_FLUJO_ADUANA   4032u /* 8 x 504 (mcm de 7, 8 y 9) */
#define LUCT_UMBRAL_POLO        36u
#define LUCT_TECHO_F6           54u
#define LUCT_NUCLEO_F6          27u
#define LUCT_UMBRAL_REPOSO      60u
#define LUCT_PASO_RETORNO       6u
#define LUCT_MAX_NODOS          64u
#define LUCT_MAX_ENLACES        128u

#pragma pack(push, 1)
typedef struct {
    uint8_t s[6];   /* 6 sectores hexagonales en Z7* (bits 0..5 carga 0..63) */
    uint8_t v_c3;   /* Ducto izquierdo (C3) */
    uint8_t v_c6;   /* Ducto derecho (C6) */
    uint8_t c9_clk; /* Reloj mod 7 (0..2), paridad (3), mod 9 (4..7) */
} Celula9B;

typedef struct {
    uint8_t hemisferio_sup[6][LUCT_COLS]; /* F1..F6 (offsets 000..053) */
    uint8_t hemisferio_inf[6][LUCT_COLS]; /* F7..F12 (offsets 054..107) */
} Contenedor108B;
#pragma pack(pop)

#if defined(_MSC_VER)
typedef __declspec(align(64)) struct {
    Celula9B celulas[7];
    uint8_t  peaje_c0;
} BloqueL1_64B;
#elif defined(__GNUC__) || defined(__clang__)
typedef struct {
    Celula9B celulas[7];
    uint8_t  peaje_c0;
} __attribute__((aligned(64))) BloqueL1_64B;
#else
typedef struct {
    Celula9B celulas[7];
    uint8_t  peaje_c0;
} BloqueL1_64B;
#endif

/* Verificación estricta en compilación (sin relleno del compilador) */
typedef char luct_assert_c9b[sizeof(Celula9B) == 9 ? 1 : -1];
typedef char luct_assert_l1[sizeof(BloqueL1_64B) == 64 ? 1 : -1];
typedef char luct_assert_c108[sizeof(Contenedor108B) == 108 ? 1 : -1];

typedef enum {
    LUCT_START_ELASTICO_N1 = 0, /* Arranca en N1 (F6 + F11 = 18 B, Cruz 20 B) y crece a N6 */
    LUCT_START_COMPLETO_N6 = 1  /* Arranca en N6 (12 x 9 = 108 B activas) */
} LuctStartMode;

typedef enum {
    LUCT_F7_PEDAL_ACTIVO = 0, /* Pedaleo Z- F5 <-> F7 activo */
    LUCT_F7_GUARDA_00    = 1  /* Guarda F7 = 0x00 estricta (puente F5 <-> F6 <-> F8) */
} LuctF7Mode;

typedef struct {
    LuctStartMode start_mode;
    LuctF7Mode    f7_mode;
    uint32_t      umbral_polo;
    uint32_t      techo_f6;
    uint32_t      nucleo_f6;
    uint32_t      umbral_reposo;
} LuctConfig;

typedef struct {
    uint64_t m[LUCT_FILAS][LUCT_COLS];
    uint32_t c9_reloj[LUCT_FILAS];
    uint16_t mascara_filas;
    uint8_t  nivel;
    uint64_t masa_inyectada;
    uint64_t out_f6_c5;
    uint64_t flujo_c3_acum;
    uint64_t flujo_c6_acum;
    uint32_t total_disparos_f6;
    uint32_t eventos_modo_a;
    uint32_t eventos_modo_b;
    LuctConfig cfg;
} LuctContenedor;

typedef enum {
    LUCT_PUERTO_F6_C5_OUT = 0,
    LUCT_PUERTO_C3        = 1,
    LUCT_PUERTO_C6        = 2,
    LUCT_PUERTO_C5_IN     = 3
} LuctPuerto;

typedef struct {
    uint16_t   origen;
    LuctPuerto p_origen;
    uint16_t   destino;
    LuctPuerto p_destino;
} LuctEnlace;

typedef struct {
    LuctContenedor *nodos;
    uint16_t        num_nodos;
    LuctEnlace      enlaces[LUCT_MAX_ENLACES];
    uint16_t        num_enlaces;
    uint64_t        masa_total_inyectada;
    uint64_t        tick;
} LuctRed;

typedef enum {
    ADUANA_RANGO_INSUFICIENTE = 0,
    ADUANA_REPOSO_CIERRE_C9   = 1,
    ADUANA_ENLACE_PERMEABLE   = 2,
    ADUANA_ENLACE_SATURADO    = 3,
    ADUANA_ACTIVO_CONTRACCION = 4, /* Salto 3/2 (Q mod 8 == 5) */
    ADUANA_ACTIVO_REDISTRIB   = 5  /* Flujo 10/7 */
} LuctEstadoAduana;

typedef struct {
    LuctEstadoAduana estado;
    uint8_t  col;
    uint16_t q_oct;
    uint8_t  r_oct;
    uint8_t  t_mod7;
    uint16_t mod504;
} LuctTicketAduana;

/* Núcleo atómico 9 B sin saltos condicionales (verificable con objdump -d) */
void luct_step_branchless(Celula9B *restrict c, uint8_t mascara_fase);

/* Colisión discreta de 6 bits (FHP-I en Z7*) */
uint8_t luct_fhp_collide_6b(uint8_t state6);

/* Aduana única de entrada (div 9, div 8, div 7, mod 504) y verificación zero-carry */
LuctTicketAduana luct_aduana_evaluar(int32_t n, uint32_t occ_frontera);
bool luct_verificar_zero_carry(uint32_t a, uint32_t b);

/* Operación del contenedor (motor runtime uint64_t + instantánea de matriz 108 B;
 * pack_108b/unpack_108b preserva la matriz 12x9 exacta y reinicia nivel/reloj/out vía init) */
LuctConfig luct_config_default(LuctStartMode start_mode, LuctF7Mode f7_mode);
void luct_contenedor_init(LuctContenedor *a, LuctConfig cfg);
void luct_contenedor_inyectar_c5(LuctContenedor *a, uint32_t fila, uint64_t q);
void luct_contenedor_step(LuctContenedor *a);
bool luct_contenedor_pack_108b(const LuctContenedor *src, Contenedor108B *dst);
void luct_contenedor_unpack_108b(LuctContenedor *dst, const Contenedor108B *src, LuctConfig cfg);
uint64_t luct_contenedor_masa_interna(const LuctContenedor *a);
uint64_t luct_contenedor_masa_total(const LuctContenedor *a); /* interna + out_f6_c5 */
uint64_t luct_contenedor_suma_fila(const LuctContenedor *a, uint32_t f);
uint32_t luct_contenedor_cruz_20b(const LuctContenedor *a);

/* Red multi-contenedor configurable (1=108B, 4=432B, 6=648B, N=chasis libre) */
bool luct_red_init(LuctRed *red, uint16_t num_nodos, LuctConfig cfg);
void luct_red_free(LuctRed *red);
bool luct_red_conectar(LuctRed *red, uint16_t orig, LuctPuerto po, uint16_t dest, LuctPuerto pd);
void luct_red_inyectar(LuctRed *red, uint16_t nodo, uint32_t fila, uint64_t q);
void luct_red_step(LuctRed *red);
uint64_t luct_red_masa_total(const LuctRed *red);

#ifdef __cplusplus
}
#endif

#endif /* LUCT_AUTOMATA_H */
