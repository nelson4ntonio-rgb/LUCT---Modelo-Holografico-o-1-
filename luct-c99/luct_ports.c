/**
 * @file luct_ports.c
 * @brief Implementación determinista de la capa de puertos y grilla dual 5x3 sobre luct-c99.
 * @license Apache-2.0
 */
#include "luct_ports.h"
#include <string.h>

enum {
    NODO_OJO_IZQ = 0,
    NODO_OJO_DER = 1,
    NODO_CEREBRO = 2,
    LUCT_PORTS_NUM_NODOS = 3,
    FILA_COMPUERTA_F6 = 5u
};

bool luct_brain_open(LuctBrainPort *bp) {
    LuctConfig cfg;
    if (!bp) {
        return false;
    }
    memset(bp, 0, sizeof(*bp));

    /* Contrato CV3 Opción A:
     * LUCT_START_COMPLETO_N6 con umbrales canónicos (36, 54, 27, 60) y
     * peso_por_bit = 6 (9 bits = 54 umbral F6, 15 bits = 90 -> 63 salida).
     */
    cfg = luct_config_default(LUCT_START_COMPLETO_N6, LUCT_F7_PEDAL_ACTIVO);
    cfg.umbral_polo   = LUCT_UMBRAL_POLO;
    cfg.techo_f6      = LUCT_TECHO_F6;
    cfg.nucleo_f6     = LUCT_NUCLEO_F6;
    cfg.umbral_reposo = LUCT_UMBRAL_REPOSO;

    if (!luct_red_init(&bp->red, LUCT_PORTS_NUM_NODOS, cfg)) {
        return false;
    }

    if (!luct_red_conectar(&bp->red, NODO_OJO_IZQ, LUCT_PUERTO_F6_C5_OUT,
                           NODO_CEREBRO, LUCT_PUERTO_C5_IN) ||
        !luct_red_conectar(&bp->red, NODO_OJO_DER, LUCT_PUERTO_F6_C5_OUT,
                           NODO_CEREBRO, LUCT_PUERTO_C5_IN)) {
        luct_red_free(&bp->red);
        return false;
    }

    bp->motor_activo    = true;
    bp->peso_por_bit    = LUCT_PORT_PESO_BIT;
    bp->adn20_previo    = 0u;
    bp->prev_disp_izq   = 0u;
    bp->prev_disp_der   = 0u;
    bp->ult_disp_izq    = 0u;
    bp->ult_disp_der    = 0u;
    bp->prev_f6_cer     = 0u;
    bp->prev_c3_cer     = 0u;
    bp->prev_c6_cer     = 0u;
    bp->ult_f6_cer      = 0u;
    bp->ult_c3_cer      = 0u;
    bp->ult_c6_cer      = 0u;
    bp->paso_actual     = 0u;
    bp->choques_con_on  = 0u;
    bp->choques_con_off = 0u;
    return true;
}

void luct_brain_close(LuctBrainPort *bp) {
    if (!bp) {
        return;
    }
    luct_red_free(&bp->red);
    memset(bp, 0, sizeof(*bp));
}

void luct_brain_set_causal(LuctBrainPort *bp, bool activo) {
    if (!bp) {
        return;
    }
    bp->motor_activo = activo;
}

void luct_brain_set_peso_bit(LuctBrainPort *bp, uint32_t peso_por_bit) {
    if (!bp || peso_por_bit == 0u) {
        return;
    }
    bp->peso_por_bit = peso_por_bit;
}

void luct_brain_write_input(LuctBrainPort *bp, LuctCanalEntrada canal, uint32_t intensidad_logica) {
    uint16_t nodo_destino;
    uint32_t peso;
    uint64_t carga;
    if (!bp || intensidad_logica == 0u) {
        return;
    }
    peso = (bp->peso_por_bit > 0u) ? bp->peso_por_bit : LUCT_PORT_PESO_BIT;
    nodo_destino = (canal == CANAL_OJO_DER) ? (uint16_t)NODO_OJO_DER : (uint16_t)NODO_OJO_IZQ;
    carga = (uint64_t)intensidad_logica * (uint64_t)peso;
    luct_red_inyectar(&bp->red, nodo_destino, FILA_COMPUERTA_F6, carga);
}

void luct_brain_tick(LuctBrainPort *bp) {
    uint32_t k;
    uint32_t cur_disp_izq;
    uint32_t cur_disp_der;
    uint64_t cur_f6_cer;
    uint64_t cur_c3_cer;
    uint64_t cur_c6_cer;

    if (!bp || !bp->red.nodos || bp->red.num_nodos < LUCT_PORTS_NUM_NODOS) {
        return;
    }

    bp->paso_actual++;
    bp->adn20_previo = luct_contenedor_cruz_20b(&bp->red.nodos[NODO_CEREBRO]);

    if (bp->motor_activo) {
        for (k = 0u; k < LUCT_PORT_SUBTICKS; k++) {
            luct_red_step(&bp->red);
        }

        cur_disp_izq = bp->red.nodos[NODO_OJO_IZQ].total_disparos_f6;
        cur_disp_der = bp->red.nodos[NODO_OJO_DER].total_disparos_f6;
        bp->ult_disp_izq = cur_disp_izq - bp->prev_disp_izq;
        bp->ult_disp_der = cur_disp_der - bp->prev_disp_der;
        bp->prev_disp_izq = cur_disp_izq;
        bp->prev_disp_der = cur_disp_der;

        cur_f6_cer = bp->red.nodos[NODO_CEREBRO].out_f6_c5;
        cur_c3_cer = bp->red.nodos[NODO_CEREBRO].flujo_c3_acum;
        cur_c6_cer = bp->red.nodos[NODO_CEREBRO].flujo_c6_acum;
        bp->ult_f6_cer = cur_f6_cer - bp->prev_f6_cer;
        bp->ult_c3_cer = cur_c3_cer - bp->prev_c3_cer;
        bp->ult_c6_cer = cur_c6_cer - bp->prev_c6_cer;
        bp->prev_f6_cer = cur_f6_cer;
        bp->prev_c3_cer = cur_c3_cer;
        bp->prev_c6_cer = cur_c6_cer;
    } else {
        bp->ult_disp_izq = 0u;
        bp->ult_disp_der = 0u;
        bp->ult_f6_cer   = 0u;
        bp->ult_c3_cer   = 0u;
        bp->ult_c6_cer   = 0u;
    }
}

LuctPortSnapshot luct_brain_read_output(const LuctBrainPort *bp) {
    LuctPortSnapshot snap;
    uint64_t diff_c3_c6;

    memset(&snap, 0, sizeof(snap));
    if (!bp || !bp->red.nodos || bp->red.num_nodos < LUCT_PORTS_NUM_NODOS) {
        snap.estado = ESTADO_REPOSO;
        snap.accion = ACCION_AVANZAR;
        return snap;
    }

    snap.masa_total = luct_red_masa_total(&bp->red);
    snap.delta_masa = (int64_t)snap.masa_total - (int64_t)bp->red.masa_total_inyectada;

    if (!bp->motor_activo) {
        snap.estado = ESTADO_REPOSO;
        snap.accion = ACCION_AVANZAR;
        snap.giro_neto = 0;
        return snap;
    }

    snap.f6               = bp->ult_f6_cer;
    snap.c3               = bp->ult_c3_cer;
    snap.c6               = bp->ult_c6_cer;
    snap.adn20            = luct_contenedor_cruz_20b(&bp->red.nodos[NODO_CEREBRO]);
    snap.disparos_ojo_izq = bp->ult_disp_izq;
    snap.disparos_ojo_der = bp->ult_disp_der;

    snap.giro_neto = ((int64_t)snap.disparos_ojo_izq - (int64_t)snap.disparos_ojo_der) * 27
                   + ((int64_t)snap.c3 - (int64_t)snap.c6);

    diff_c3_c6 = (snap.c3 >= snap.c6) ? (snap.c3 - snap.c6) : (snap.c6 - snap.c3);

    if (snap.f6 == 0u && snap.c3 == 0u && snap.c6 == 0u &&
        snap.disparos_ojo_izq == 0u && snap.disparos_ojo_der == 0u) {
        snap.estado = ESTADO_REPOSO;
    } else if (snap.disparos_ojo_izq == snap.disparos_ojo_der &&
               diff_c3_c6 <= (uint64_t)LUCT_PORT_TOL_ARMONICA &&
               (snap.f6 > 0u || (snap.adn20 != 0u && snap.adn20 == bp->adn20_previo))) {
        snap.estado = ESTADO_ARMONICO;
    } else {
        snap.estado = ESTADO_INARMONICO;
    }

    if (snap.f6 > 0u) {
        snap.accion = ACCION_FRENAR_ESQUIVAR;
    } else if (snap.giro_neto > 0) {
        snap.accion = ACCION_GIRO_DER;
    } else if (snap.giro_neto < 0) {
        snap.accion = ACCION_GIRO_IZQ;
    } else {
        snap.accion = ACCION_AVANZAR;
    }

    return snap;
}

uint32_t luct_port_hamming_adn20(uint32_t a, uint32_t b) {
    uint32_t x = (a ^ b) & 0xFFFFFu;
    uint32_t cnt = 0u;
    while (x != 0u) {
        x &= (x - 1u);
        cnt++;
    }
    return cnt;
}

LuctDualGridEval luct_dual_eval_5x3(const uint8_t grilla_l[LUCT_DUAL_CELDAS],
                                    const uint8_t grilla_c[LUCT_DUAL_CELDAS],
                                    bool paridad_inversa,
                                    bool portadora_activa,
                                    uint32_t paso_idx,
                                    uint32_t peso_por_bit) {
    LuctDualGridEval ev;
    uint32_t u, v;
    memset(&ev, 0, sizeof(ev));

    if (!grilla_l || !grilla_c) {
        return ev;
    }

    for (u = 0u; u < LUCT_DUAL_FILAS; u++) {
        for (v = 0u; v < LUCT_DUAL_COLS; v++) {
            uint32_t idx = u * LUCT_DUAL_COLS + v;
            uint8_t bit_l = (grilla_l[idx] != 0u) ? 1u : 0u;
            uint8_t bit_c = (grilla_c[idx] != 0u) ? 1u : 0u;
            uint8_t delta = (uint8_t)(bit_l ^ bit_c);
            int32_t signo = (paridad_inversa && (((u + v) & 1u) != 0u)) ? -1 : 1;

            ev.bits_l += bit_l;
            ev.bits_c += bit_c;
            ev.mascara_delta[idx] = delta;
            ev.bits_activos += delta;
            ev.saldo_polaridad += ((int32_t)bit_l - (int32_t)bit_c) * signo;
        }
    }

    ev.carga_inyectable = (uint64_t)ev.bits_activos * (uint64_t)((peso_por_bit > 0u) ? peso_por_bit : LUCT_PORT_PESO_BIT);
    if (portadora_activa && ev.bits_activos == 0u) {
        ev.portadora_reposo = ((paso_idx & 1u) == 0u) ? 4u : 5u;
    } else {
        ev.portadora_reposo = 0u;
    }
    return ev;
}
