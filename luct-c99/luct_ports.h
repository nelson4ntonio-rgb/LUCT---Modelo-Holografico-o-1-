/**
 * @file luct_ports.h
 * @brief Capa de Puertos, Entrada Dual 5x3, Telemetría y Control Causal sobre luct-c99.
 * @license Apache-2.0
 *
 * Opera estrictamente por encima de luct_automata.h / luct_automata.c sin
 * modificar el núcleo ni exponer la matriz interna 12x9 al usuario operativo.
 *
 * Calibración CV3 (Opción A):
 *  - Grilla externa simétrica 5x3 (15 celdas por polo, 30 en el par L/C).
 *  - LUCT_PORT_PESO_BIT = 6u (9 bits = 54 umbral F6, 15 bits = 90 -> 63 salida).
 *  - Inyección en compuerta ecuatorial (F6, C5) bajo LUCT_START_COMPLETO_N6.
 */
#ifndef LUCT_PORTS_H
#define LUCT_PORTS_H

#include "luct_automata.h"

#ifdef __cplusplus
extern "C" {
#endif

#define LUCT_PORT_PESO_BIT      6u
#define LUCT_PORT_PESO_BIT_ALT  9u
#define LUCT_PORT_SUBTICKS      4u
#define LUCT_PORT_TOL_ARMONICA  0u

#define LUCT_DUAL_FILAS         3u
#define LUCT_DUAL_COLS          5u
#define LUCT_DUAL_CELDAS        15u
#define LUCT_DUAL_PAR_CELDAS    30u

typedef enum {
    CANAL_OJO_IZQ = 0,
    CANAL_OJO_DER = 1
} LuctCanalEntrada;

typedef enum {
    ESTADO_REPOSO     = 0,
    ESTADO_ARMONICO   = 1,
    ESTADO_INARMONICO = 2
} LuctEstadoArmonico;

typedef enum {
    ACCION_AVANZAR         = 0,
    ACCION_GIRO_IZQ        = 1,
    ACCION_GIRO_DER        = 2,
    ACCION_FRENAR_ESQUIVAR = 3
} LuctAccionMotora;

typedef struct {
    uint32_t bits_l;
    uint32_t bits_c;
    uint32_t bits_activos;
    int32_t  saldo_polaridad;  /* Balance neto con signo alternado (u+v) mod 2 */
    uint64_t carga_inyectable;
    uint8_t  portadora_reposo; /* 0 = silencio o 4/5 = portadora vibrante */
    uint8_t  mascara_delta[LUCT_DUAL_CELDAS];
} LuctDualGridEval;

typedef struct {
    uint64_t f6;               /* delta de out_f6_c5 del nodo cerebro en el paso */
    uint64_t c3;               /* delta de flujo_c3_acum del nodo cerebro en el paso */
    uint64_t c6;               /* delta de flujo_c6_acum del nodo cerebro en el paso */
    uint32_t adn20;            /* luct_contenedor_cruz_20b del nodo cerebro */
    uint32_t disparos_ojo_izq; /* delta de total_disparos_f6 del ojo izquierdo */
    uint32_t disparos_ojo_der; /* delta de total_disparos_f6 del ojo derecho */
    uint64_t masa_total;
    int64_t  delta_masa;
    LuctEstadoArmonico estado;
    LuctAccionMotora   accion;
    int64_t            giro_neto;
} LuctPortSnapshot;

typedef struct {
    LuctRed  red;
    bool     motor_activo; /* Interruptor causal: true = ON, false = OFF */
    uint32_t peso_por_bit; /* Calibración adimensional (6 por defecto CV3; 9 modo legado) */
    uint32_t adn20_previo;
    uint32_t prev_disp_izq;
    uint32_t prev_disp_der;
    uint32_t ult_disp_izq;
    uint32_t ult_disp_der;
    uint64_t prev_f6_cer;
    uint64_t prev_c3_cer;
    uint64_t prev_c6_cer;
    uint64_t ult_f6_cer;
    uint64_t ult_c3_cer;
    uint64_t ult_c6_cer;
    uint32_t paso_actual;
    uint32_t choques_con_on;
    uint32_t choques_con_off;
} LuctBrainPort;

bool             luct_brain_open(LuctBrainPort *bp);
void             luct_brain_close(LuctBrainPort *bp);
void             luct_brain_set_causal(LuctBrainPort *bp, bool activo);
void             luct_brain_set_peso_bit(LuctBrainPort *bp, uint32_t peso_por_bit);
void             luct_brain_write_input(LuctBrainPort *bp, LuctCanalEntrada canal, uint32_t intensidad_logica);
void             luct_brain_tick(LuctBrainPort *bp);
LuctPortSnapshot luct_brain_read_output(const LuctBrainPort *bp);
uint32_t         luct_port_hamming_adn20(uint32_t a, uint32_t b);

LuctDualGridEval luct_dual_eval_5x3(const uint8_t grilla_l[LUCT_DUAL_CELDAS],
                                    const uint8_t grilla_c[LUCT_DUAL_CELDAS],
                                    bool paridad_inversa,
                                    bool portadora_activa,
                                    uint32_t paso_idx,
                                    uint32_t peso_por_bit);

#ifdef __cplusplus
}
#endif

#endif /* LUCT_PORTS_H */
