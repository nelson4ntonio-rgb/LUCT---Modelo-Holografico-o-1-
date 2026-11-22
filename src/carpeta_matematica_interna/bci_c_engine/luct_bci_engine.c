/**
 * ============================================================================
 * @file    luct_bci_engine.c
 * @brief   Implementación C99 Determinista O(1) SIN CONDICIONALES PROCEDURALES
 *          del Motor de Procesamiento BCI LUCT (STM32 / ESP32 / nRF52 / AVR)
 *
 * CARACTERÍSTICAS DE ESTA REVISIÓN (REGLAS DE AUTÓMATA CELULAR):
 *  - Cero if/else en el núcleo de decodificación, filtrado y disparo PWM.
 *  - Separación estricta de dos capas complementarias:
 *      1) Densidad de Hamming (__builtin_popcount / SWAR O(1)) -> masa/dureza.
 *      2) Raíz Digital ((n - 1) % 9) + 1 -> casillero espacial [1..9].
 *  - Restos impares en mod 8 {1, 3, 5, 7} ratificados como ANCLADO (diodo).
 *  - Promedio entero coherente entre canales válidos + reseteo explícito de
 *    active_anchor = RUIDO_DESCARTADO cuando valid_count == 0 (bloqueo PWM).
 *  - Acople mod 6 (Primos Gemelos 6k - 1 / 6k + 1) en tabla ROM O(1).
 * ============================================================================
 */

#include "luct_bci_engine.h"

/* ============================================================================
 * 1. POOL DE MEMORIA ESTÁTICA EN SRAM (.bss) Y BUFFER DMA DEL ADC
 * ============================================================================ */

static LUCT_NodeZeroContext g_node_zero;

static LUCT_RingCell g_ring_memory_pool[LUCT_MAX_RINGS][LUCT_MAX_CELLS_PER_RING];

#if defined(__GNUC__) || defined(__clang__)
static volatile uint16_t g_adc_dma_buffer[LUCT_ADC_DMA_CHANNELS] __attribute__((aligned(4)));
#else
static volatile uint16_t g_adc_dma_buffer[LUCT_ADC_DMA_CHANNELS];
#endif

static volatile uint16_t g_last_pwm_ccr_us = LUCT_PWM_NEUTRAL_US;

/* ============================================================================
 * 2. TABLAS DE CONMUTACIÓN EN FLASH/ROM (ACCESO POSICIONAL O(1) SIN IF/ELSE)
 * ============================================================================ */

/** Máquina de estados del collar cíclico mod 7: 1 -> 3 -> 2 -> 6 -> 4 -> 5 */
static const uint8_t ROM_COLLAR_NEXT_STATE[7] = {
    0U, 3U, 6U, 2U, 5U, 1U, 4U
};

/** Cinta cíclica del 142857 por resto mod 7 */
static const uint8_t ROM_CINTA_142857_BY_REM7[7] = {
    0U, 1U, 2U, 4U, 5U, 7U, 8U
};

/** Parte fraccionaria en milésimas de la Lectora de Formas (división por 8) */
static const uint16_t ROM_DIV8_FRAC_MILLI[8] = {
    0U, 125U, 250U, 375U, 500U, 625U, 750U, 875U
};

/**
 * Resonancia en mod 8:
 *  0 (.000) -> 1 | impares {1,3,5,7} (frontera diodo) -> 1 | 4 (.500) -> 1
 *  pares elásticos {2,6} (.250, .750) -> 0 (requieren raíz digital en {3,6,9})
 */
static const uint8_t ROM_REM8_RESONANT[8] = {
    1U, 1U, 0U, 1U, 1U, 1U, 0U, 1U
};

/** Resonancia espacial en mod 9 (raíces 3, 6, 9 = 1) */
static const uint8_t ROM_ROOT9_RESONANT[10] = {
    0U, 0U, 0U, 1U, 0U, 0U, 1U, 0U, 0U, 1U
};

/** Estado posicional por resto mod 8 (cuando Paso 0 es válido) */
static const uint8_t ROM_ANCHOR_BY_REM8[8] = {
    (uint8_t)LUCT_STATE_ANCLADO,         /* rem8 == 0 -> .000 Cerrado/Anclado */
    (uint8_t)LUCT_STATE_ANCLADO,         /* rem8 == 1 -> .125 Frontera Diodo  */
    (uint8_t)LUCT_STATE_TRANSICION,      /* rem8 == 2 -> .250 Transición      */
    (uint8_t)LUCT_STATE_ANCLADO,         /* rem8 == 3 -> .375 Frontera Diodo  */
    (uint8_t)LUCT_STATE_MEDIA_POSICION,  /* rem8 == 4 -> .500 Media Posición  */
    (uint8_t)LUCT_STATE_ANCLADO,         /* rem8 == 5 -> .625 Frontera Diodo  */
    (uint8_t)LUCT_STATE_TRANSICION,      /* rem8 == 6 -> .750 Transición      */
    (uint8_t)LUCT_STATE_ANCLADO          /* rem8 == 7 -> .875 Frontera Diodo  */
};

/** Acople Eje mod 6 (Primos Gemelos 6k - 1 -> rem6=5 y 6k + 1 -> rem6=1) */
static const uint8_t ROM_MOD6_TWIN_CLASS[6] = {
    (uint8_t)LUCT_MOD6_NEUTRO_ORTO,      /* rem6 == 0: Nodo neutro múltiplo de 6 */
    (uint8_t)LUCT_MOD6_GEMELO_SUP_6K_P1, /* rem6 == 1: 6k + 1 -> paso (0X, +1Y)  */
    (uint8_t)LUCT_MOD6_NEUTRO_ORTO,      /* rem6 == 2 */
    (uint8_t)LUCT_MOD6_NEUTRO_ORTO,      /* rem6 == 3 */
    (uint8_t)LUCT_MOD6_NEUTRO_ORTO,      /* rem6 == 4 */
    (uint8_t)LUCT_MOD6_GEMELO_INF_6K_M1  /* rem6 == 5: 6k - 1 -> paso (+1X, 0Y)  */
};

static const uint8_t ROM_MOD6_STEP_X[6] = { 0U, 0U, 0U, 0U, 0U, 1U };
static const uint8_t ROM_MOD6_STEP_Y[6] = { 0U, 1U, 0U, 0U, 0U, 0U };

/** Mapeo O(1) del collar 142857 a acción motriz y signo de dirección PWM */
static const uint8_t ROM_ACTION_BY_COLLAR[7] = {
    (uint8_t)LUCT_CMD_DETENER,   /* fase 0 -> DETENER   */
    (uint8_t)LUCT_CMD_FLEXIONAR, /* fase 1 -> FLEXIONAR */
    (uint8_t)LUCT_CMD_FLEXIONAR, /* fase 2 -> FLEXIONAR */
    (uint8_t)LUCT_CMD_FLEXIONAR, /* fase 3 -> FLEXIONAR */
    (uint8_t)LUCT_CMD_ESTIRAR,   /* fase 4 -> ESTIRAR   */
    (uint8_t)LUCT_CMD_ESTIRAR,   /* fase 5 -> ESTIRAR   */
    (uint8_t)LUCT_CMD_ESTIRAR    /* fase 6 -> ESTIRAR   */
};

static const int8_t ROM_DIR_SIGN_BY_COLLAR[7] = {
    0, 1, 1, 1, -1, -1, -1
};

/* ============================================================================
 * 3. FUNCIONES AUXILIARES INLINE O(1) SIN CONDICIONALES PROCEDURALES
 * ============================================================================ */

/** Capa 1 (Masa/Energía): Densidad de Hamming O(1) vía __builtin_popcount / SWAR */
static inline uint8_t luct_popcount32_o1(uint32_t val) {
#if defined(__GNUC__) || defined(__clang__)
    return (uint8_t)__builtin_popcount(val);
#else
    uint32_t v = val;
    v = v - ((v >> 1U) & 0x55555555UL);
    v = (v & 0x33333333UL) + ((v >> 2U) & 0x33333333UL);
    v = (v + (v >> 4U)) & 0x0F0F0F0FUL;
    return (uint8_t)((v * 0x01010101UL) >> 24U);
#endif
}

/** Capa 2 (Espacio/Simetría): Raíz digital ((n - 1) % 9) + 1 sin ramas */
static inline uint8_t luct_digital_root9_o1(uint32_t val) {
    uint32_t nz = (uint32_t)(val != 0U);
    return (uint8_t)(nz * (((val - nz) % 9U) + 1U));
}

/** Paso 0 de resonancia modular sin ramas (if/else eliminados) */
static inline uint8_t luct_check_resonance_step0(uint8_t rem8, uint8_t rem7, uint8_t root9) {
    uint8_t carrier_ok = (uint8_t)((rem7 != 0U) & (root9 != 0U));
    return (uint8_t)(carrier_ok & (ROM_ROOT9_RESONANT[root9] | ROM_REM8_RESONANT[rem8]));
}

/* ============================================================================
 * 4. IMPLEMENTACIÓN SIN RAMAS DE LA API BCI LUCT
 * ============================================================================ */

int LUCT_InitNodeZero(uint32_t num_rings, uint32_t cells_per_ring) {
    uint32_t r;
    uint32_t c;
    uint32_t invalid = (uint32_t)((num_rings == 0U) |
                                  (num_rings > LUCT_MAX_RINGS) |
                                  (cells_per_ring == 0U) |
                                  (cells_per_ring > LUCT_MAX_CELLS_PER_RING));
    uint32_t valid = 1U - invalid;
    uint32_t eff_rings = num_rings * valid;
    uint32_t eff_cells = cells_per_ring * valid;

    g_node_zero.initialized        = (uint8_t)valid;
    g_node_zero.num_rings          = eff_rings;
    g_node_zero.cells_per_ring     = eff_cells;
    g_node_zero.neutral_potential  = 0U;
    g_node_zero.active_phase_state = 0U;
    g_node_zero.active_root9       = 0U;
    g_node_zero.active_hamming     = 0U;
    g_node_zero.active_anchor      = (uint8_t)LUCT_STATE_RUIDO_DESCARTADO;
    g_node_zero.step_counter       = 0U;
    g_node_zero.peaje_accumulator  = 0;
    g_node_zero.rejected_noise_cnt = 0U;
    g_node_zero.diag_x_acc         = 0U;
    g_node_zero.diag_y_acc         = 0U;

    g_node_zero.cell_zero.potential_raw    = 0U;
    g_node_zero.cell_zero.ring_index       = 0U;
    g_node_zero.cell_zero.cell_index       = 0U;
    g_node_zero.cell_zero.phase_mod7       = 0U;
    g_node_zero.cell_zero.root_mod9        = 0U;
    g_node_zero.cell_zero.hamming_popcnt   = 0U;
    g_node_zero.cell_zero.shape_flags_mod6 = 0U;

    for (r = 0U; r < eff_rings; ++r) {
        for (c = 0U; c < eff_cells; ++c) {
            g_ring_memory_pool[r][c].potential_raw    = 0U;
            g_ring_memory_pool[r][c].ring_index       = (uint8_t)r;
            g_ring_memory_pool[r][c].cell_index       = (uint8_t)c;
            g_ring_memory_pool[r][c].phase_mod7       = 0U;
            g_ring_memory_pool[r][c].root_mod9        = 0U;
            g_ring_memory_pool[r][c].hamming_popcnt   = 0U;
            g_ring_memory_pool[r][c].shape_flags_mod6 = 0U;
        }
    }

    for (c = 0U; c < LUCT_ADC_DMA_CHANNELS; ++c) {
        g_adc_dma_buffer[c] = 0U;
    }

    g_last_pwm_ccr_us = LUCT_PWM_NEUTRAL_US;

    return -(int)invalid;
}

uint8_t LUCT_DecodePhase_O1(uint32_t signal_pos, LUCT_PhaseResult* out_result) {
    LUCT_PhaseResult  dummy_res;
    LUCT_PhaseResult* targets[2];
    LUCT_PhaseResult* dst;

    uint8_t  rem8       = (uint8_t)(signal_pos & LUCT_MOD8_MASK);
    uint8_t  rem7       = (uint8_t)(signal_pos % 7U);
    uint8_t  rem6       = (uint8_t)(signal_pos % 6U);
    uint8_t  root9      = luct_digital_root9_o1(signal_pos);
    uint8_t  popcnt     = luct_popcount32_o1(signal_pos);
    uint8_t  res_ok     = luct_check_resonance_step0(rem8, rem7, root9);
    uint8_t  res_mask8  = (uint8_t)(0U - res_ok);
    uint8_t  anchor     = (uint8_t)(res_ok * ROM_ANCHOR_BY_REM8[rem8]);
    uint8_t  collar     = (uint8_t)(ROM_COLLAR_NEXT_STATE[rem7] & res_mask8);
    uint8_t  cinta      = (uint8_t)(res_ok * ROM_CINTA_142857_BY_REM7[rem7]);
    uint8_t  twin_cls   = ROM_MOD6_TWIN_CLASS[rem6];
    uint8_t  step_x     = (uint8_t)(res_ok * ROM_MOD6_STEP_X[rem6]);
    uint8_t  step_y     = (uint8_t)(res_ok * ROM_MOD6_STEP_Y[rem6]);
    uint8_t  ortho_82   = (uint8_t)((signal_pos & LUCT_ANCHOR_82) == 0U);

    targets[0] = &dummy_res;
    targets[1] = out_result;
    dst = targets[(size_t)(out_result != NULL)];

    dst->quotient_div8      = signal_pos >> LUCT_DIV8_SHIFT;
    dst->frac_milli_div8    = ROM_DIV8_FRAC_MILLI[rem8];
    dst->rem_mod8           = rem8;
    dst->rem_mod7           = rem7;
    dst->rem_mod6           = rem6;
    dst->collar_state       = collar;
    dst->cinta_142857_digit = cinta;
    dst->digital_root_9     = root9;
    dst->hamming_popcount   = popcnt;
    dst->mod6_twin_class    = twin_cls;
    dst->mod6_step_x        = step_x;
    dst->mod6_step_y        = step_y;
    dst->anchor82_ortho     = ortho_82;
    dst->anchor_status      = anchor;

    return anchor;
}

uint8_t LUCT_ProcessEEGStream(const uint16_t* raw_channels, uint8_t channel_count) {
    uint16_t         safe_dummy_buf[1] = { 0U };
    const uint16_t*  chan_ptr_opts[2];
    const uint16_t*  src_channels;
    uint32_t         ready;
    uint8_t          eff_count;
    uint8_t          ch;
    uint32_t         coherent_sum = 0U;
    uint8_t          valid_count  = 0U;
    LUCT_PhaseResult phase_res;
    uint32_t         peaje_low;
    uint32_t         denom;
    uint32_t         net_signal;
    uint8_t          has_valid;
    uint8_t          valid_mask8;
    uint32_t         valid_mask32;
    uint8_t          final_status;

    chan_ptr_opts[0] = safe_dummy_buf;
    chan_ptr_opts[1] = raw_channels;
    ready            = (uint32_t)((raw_channels != NULL) & (channel_count != 0U) & (g_node_zero.initialized != 0U));
    src_channels     = chan_ptr_opts[(size_t)(raw_channels != NULL)];
    eff_count        = (uint8_t)((uint32_t)channel_count * ready);

    g_node_zero.step_counter += ready;
    LUCT_ApplyPeaje(g_node_zero.step_counter);
    peaje_low = (uint32_t)g_node_zero.peaje_accumulator & 0x07U;

    for (ch = 0U; ch < eff_count; ++ch) {
        uint32_t projected_pos = (uint32_t)src_channels[ch] + peaje_low;
        uint8_t  ch_status     = LUCT_DecodePhase_O1(projected_pos, &phase_res);
        uint8_t  is_ok         = (uint8_t)(ch_status != (uint8_t)LUCT_STATE_RUIDO_DESCARTADO);
        uint8_t  ok_mask8      = (uint8_t)(0U - is_ok);
        uint32_t ok_mask32     = (uint32_t)0U - (uint32_t)is_ok;
        uint32_t ring_idx      = (uint32_t)ch % g_node_zero.num_rings;
        uint32_t cell_idx      = (projected_pos >> LUCT_DIV8_SHIFT) % g_node_zero.cells_per_ring;
        uint8_t  packed_flags  = (uint8_t)((phase_res.rem_mod8 & LUCT_CELL_REM8_MASK) |
                                           ((phase_res.mod6_twin_class & LUCT_CELL_MOD6_MASK) << LUCT_CELL_MOD6_SHIFT) |
                                           LUCT_CELL_VALID_BIT);

        g_ring_memory_pool[ring_idx][cell_idx].potential_raw    = (uint16_t)(src_channels[ch] & (uint16_t)ok_mask32);
        g_ring_memory_pool[ring_idx][cell_idx].phase_mod7       = (uint8_t)(phase_res.collar_state & ok_mask8);
        g_ring_memory_pool[ring_idx][cell_idx].root_mod9        = (uint8_t)(phase_res.digital_root_9 & ok_mask8);
        g_ring_memory_pool[ring_idx][cell_idx].hamming_popcnt   = (uint8_t)(phase_res.hamming_popcount & ok_mask8);
        g_ring_memory_pool[ring_idx][cell_idx].shape_flags_mod6 = (uint8_t)(packed_flags & ok_mask8);

        coherent_sum += (projected_pos & ok_mask32);
        valid_count  += is_ok;
        g_node_zero.rejected_noise_cnt += (uint32_t)(1U - is_ok);
        g_node_zero.diag_x_acc         += (uint32_t)phase_res.mod6_step_x;
        g_node_zero.diag_y_acc         += (uint32_t)phase_res.mod6_step_y;
    }

    /* Promedio entero coherente entre canales válidos: preserva mod 8 (.500 / .250 / .750) */
    has_valid    = (uint8_t)((valid_count != 0U) & (ready != 0U));
    valid_mask8  = (uint8_t)(0U - has_valid);
    valid_mask32 = (uint32_t)0U - (uint32_t)has_valid;
    denom        = (uint32_t)valid_count + (uint32_t)(valid_count == 0U);
    net_signal   = (coherent_sum / denom) & valid_mask32;

    final_status = (uint8_t)(has_valid * LUCT_DecodePhase_O1(net_signal, &phase_res));

    /* Actualización forzosa en Nodo 0 (si hay ruido puro, active_anchor pasa a 0 -> DETENER PWM) */
    g_node_zero.neutral_potential  = net_signal;
    g_node_zero.active_phase_state = (uint8_t)(phase_res.collar_state & valid_mask8);
    g_node_zero.active_root9       = (uint8_t)(phase_res.digital_root_9 & valid_mask8);
    g_node_zero.active_hamming     = (uint8_t)(phase_res.hamming_popcount & valid_mask8);
    g_node_zero.active_anchor      = final_status;

    g_node_zero.cell_zero.potential_raw    = (uint16_t)(net_signal & 0xFFFFU);
    g_node_zero.cell_zero.phase_mod7       = g_node_zero.active_phase_state;
    g_node_zero.cell_zero.root_mod9        = g_node_zero.active_root9;
    g_node_zero.cell_zero.hamming_popcnt   = g_node_zero.active_hamming;
    g_node_zero.cell_zero.shape_flags_mod6 = (uint8_t)(((phase_res.rem_mod8 & LUCT_CELL_REM8_MASK) |
                                                        ((phase_res.mod6_twin_class & LUCT_CELL_MOD6_MASK) << LUCT_CELL_MOD6_SHIFT) |
                                                        LUCT_CELL_VALID_BIT) & valid_mask8);

    return final_status;
}

LUCT_ActuatorCommand LUCT_GetProstheticOutput(void) {
    LUCT_ActuatorCommand cmd;
    uint8_t phase        = g_node_zero.active_phase_state;
    uint8_t root9        = g_node_zero.active_root9;
    uint8_t anchor       = g_node_zero.active_anchor;
    uint8_t is_anchored  = (uint8_t)(anchor == (uint8_t)LUCT_STATE_ANCLADO);
    uint8_t safe_phase   = (uint8_t)(phase * (uint8_t)(phase < 7U));
    int32_t pwm_delta_us = (int32_t)is_anchored *
                           (int32_t)ROM_DIR_SIGN_BY_COLLAR[safe_phase] *
                           (int32_t)root9 *
                           55;

    cmd.phase_lock    = (uint8_t)(phase * (uint8_t)(anchor != (uint8_t)LUCT_STATE_RUIDO_DESCARTADO));
    cmd.torque_level  = (uint8_t)(root9 * is_anchored);
    cmd.hamming_mass  = g_node_zero.active_hamming;
    cmd.latency_ticks = 1U;
    cmd.action        = (LUCT_MotorAction)(is_anchored * ROM_ACTION_BY_COLLAR[safe_phase]);
    cmd.pulse_width_us = (uint16_t)((int32_t)LUCT_PWM_NEUTRAL_US + pwm_delta_us);

    return cmd;
}

void LUCT_ApplyPeaje(uint32_t step_count) {
    uint32_t completed_cycles = step_count / LUCT_PEAJE_MODULUS;
    uint32_t remainder_steps  = step_count % LUCT_PEAJE_MODULUS;

    g_node_zero.peaje_accumulator = (int32_t)((completed_cycles * LUCT_PEAJE_NUMERATOR) +
                                              ((remainder_steps * LUCT_PEAJE_NUMERATOR) / LUCT_PEAJE_MODULUS));
}

/* ============================================================================
 * 5. ENLACE CON PERIFÉRICOS DE HARDWARE REAL (STM32 / ESP32 / NORDIC / AVR)
 * ============================================================================ */

volatile uint16_t* LUCT_HAL_GetAdcDmaBuffer(void) {
    return g_adc_dma_buffer;
}

void LUCT_HAL_WriteActuatorPWM(uint16_t pulse_width_us) {
    /* Saturación aritmética sin saltos condicionales dentro de [1000..2000] us */
    uint32_t us          = (uint32_t)pulse_width_us;
    uint32_t above_min   = (uint32_t)(us >= LUCT_PWM_MIN_US);
    uint32_t min_clamped = (above_min * us) + ((1U - above_min) * LUCT_PWM_MIN_US);
    uint32_t below_max   = (uint32_t)(min_clamped <= LUCT_PWM_MAX_US);
    uint16_t clamped_us  = (uint16_t)((below_max * min_clamped) + ((1U - below_max) * LUCT_PWM_MAX_US));

    g_last_pwm_ccr_us = clamped_us;

#if defined(TARGET_STM32)
    #if defined(TIM1)
    TIM1->CCR1 = (uint32_t)clamped_us;
    #endif
#elif defined(TARGET_ESP32)
    uint32_t duty_ticks = ((uint32_t)clamped_us << 16U) / 20000UL;
    (void)duty_ticks;
#elif defined(TARGET_NRF52)
    static uint16_t s_nrf_pwm_seq[1];
    s_nrf_pwm_seq[0] = (uint16_t)(clamped_us | 0x8000U);
    (void)s_nrf_pwm_seq;
#elif defined(__AVR_ATmega328P__) || defined(TARGET_AVR_ATMEGA328P)
    #if defined(OCR1A)
    OCR1A = (uint16_t)(clamped_us << 1U);
    #endif
#endif
}

LUCT_ActuatorCommand LUCT_HAL_OnAdcDmaCompleteISR(void) {
    LUCT_ActuatorCommand cmd;

    (void)LUCT_ProcessEEGStream((const uint16_t*)g_adc_dma_buffer, LUCT_ADC_DMA_CHANNELS);
    cmd = LUCT_GetProstheticOutput();
    LUCT_HAL_WriteActuatorPWM(cmd.pulse_width_us);

    return cmd;
}

const LUCT_NodeZeroContext* LUCT_GetNodeZeroContext(void) {
    return &g_node_zero;
}

uint32_t LUCT_GetPoolSramFootprintBytes(void) {
    return (uint32_t)sizeof(g_ring_memory_pool);
}
