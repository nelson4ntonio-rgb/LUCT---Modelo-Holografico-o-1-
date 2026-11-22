/**
 * ============================================================================
 * @file    main.c
 * @brief   Banco de Pruebas Determinista 1000 Hz del Motor BCI LUCT O(1) Sin Ramas
 *          (DMA ADC -> popcount + raiz9 + mod8 + mod7 + mod6 -> Registro PWM)
 *
 * COMPILACIÓN EN ARCHIVOS SEPARADOS:
 *   - Estándar (8 KB SRAM Pool):
 *     gcc -std=c99 -O2 -Wall -Wextra -Werror -pedantic luct_bci_engine.c main.c -o luct_bci_std_8kb
 *   - Perfil Compacto 2 KB RAM (512 Bytes SRAM Pool - ATmega328P):
 *     gcc -std=c99 -O2 -DLUCT_LOW_RAM_PROFILE -Wall -Wextra -Werror -pedantic luct_bci_engine.c main.c -o luct_bci_lowram_512b
 * ============================================================================
 */

#include <stdio.h>
#include <stdint.h>
#include "luct_bci_engine.h"

#define DEMO_FRAMES 12U

static const char* const ANCHOR_NAME_LUT[4] = {
    "RUIDO_DESCARTADO (Paso 0)",
    "ANCLADO (Chaveta/Diodo)",
    "MEDIA_POSICION (.500)",
    "TRANSICION (.250/.750)"
};

static const char* const ACTION_NAME_LUT[3] = {
    "DETENER   (Isometrico)",
    "FLEXIONAR (Cierre)",
    "ESTIRAR   (Apertura)"
};

int main(void) {
    static const uint16_t eeg_dma_frames_1000hz[DEMO_FRAMES][LUCT_ADC_DMA_CHANNELS] = {
        /* T1 (1 ms): Ruido puro (63 % 7 == 0 en los 8 canales) -> Descarte Paso 0 + Freno 1500 us */
        {  63U,  63U,  63U,  63U,  63U,  63U,  63U,  63U },
        /* T2 (2 ms): Promedio=120 (rem8=0 ANCLADO, rem7=1->E=3, r9=3, pop=4) -> Flexión 1665 us */
        {  64U,  80U,  96U, 104U, 120U, 136U, 152U, 208U },
        /* T3 (3 ms): Promedio=68 (rem8=4 -> Media Posición .500) -> Sostén Isométrico 1500 us */
        {  68U,  68U,  68U,  68U,  68U,  68U,  68U,  68U },
        /* T4 (4 ms): Promedio=111 (rem8=7 Diodo, rem7=6->E=4, r9=3, pop=6) -> Extensión 1335 us */
        {  81U,  89U,  97U, 113U, 121U, 121U, 129U, 137U },
        /* T5 (5 ms): Promedio=173 (rem8=5 Diodo, rem7=5->E=1, rem6=5 [6k-1:+1X], r9=2) -> Flexión 1610 us */
        { 145U, 153U, 153U, 169U, 177U, 185U, 193U, 209U },
        /* T6 (6 ms): Ruido puro (8 múltiplos de 7) -> Bloqueo inmediato a DETENER (1500 us) */
        {  14U,  28U,  35U,  49U,  56U,  70U,  77U,  91U },
        /* T7 (7 ms): Promedio=241 (rem8=1 Diodo, rem7=3->E=2, rem6=1 [6k+1:+1Y], r9=7) -> Flexión 1885 us */
        { 200U, 216U, 232U, 240U, 248U, 256U, 264U, 272U },
        /* T8 (8 ms): Promedio=333 (rem8=5 Diodo, rem7=4->E=5, r9=9 max par) -> Extensión 1005 us */
        { 306U, 306U, 324U, 333U, 342U, 351U, 360U, 342U },
        /* T9 (9 ms): Promedio=100 (rem8=4 -> Media Posición .500) -> Freno instantáneo 1500 us */
        {  92U, 100U, 100U, 100U, 100U, 100U, 100U, 108U },
        /* T10 (10 ms): Chaveta Matriz 505 (rem8=1 Diodo, rem7=1->E=3, r9=1) -> Flexión 1555 us */
        { 505U, 505U, 505U, 505U, 505U, 505U, 505U, 505U },
        /* T11 (11 ms): Promedio=114 (rem8=2, r9=6 -> TRANSICION elástica) -> Detener 1500 us */
        { 114U, 114U, 114U, 114U, 114U, 114U, 114U, 114U },
        /* T12 (12 ms): Chaveta Matriz 396 (rem8=4 -> Media Posición .500) -> Cierre Neutro 1500 us */
        { 396U, 396U, 396U, 396U, 396U, 396U, 396U, 396U }
    };

    uint32_t frame;
    uint8_t  ch;
    volatile uint16_t* dma_buf;
    LUCT_PhaseResult phase_detail;
    LUCT_ActuatorCommand cmd;
    const LUCT_NodeZeroContext* ctx;
    uint32_t init_err;

    init_err = (uint32_t)(LUCT_InitNodeZero(LUCT_DEFAULT_RINGS, LUCT_DEFAULT_CELLS_PER_RING) != 0);
    dma_buf  = LUCT_HAL_GetAdcDmaBuffer();

    printf("====================================================================================================\n");
    printf(" MOTOR BCI LUCT O(1) SIN RAMAS (C99) - HARDWARE REAL (STM32 / ESP32 / NORDIC / AVR) | InitErr=%u\n",
           init_err);
    printf(" sizeof(LUCT_RingCell)=%u B | Pool[%u][%u]=%u B SRAM | Ancla82 & 44 = %u | 82 | 44 = %u\n",
           (unsigned int)sizeof(LUCT_RingCell),
           (unsigned int)LUCT_MAX_RINGS,
           (unsigned int)LUCT_MAX_CELLS_PER_RING,
           (unsigned int)LUCT_GetPoolSramFootprintBytes(),
           (unsigned int)(LUCT_ANCHOR_82 & LUCT_COMPLEMENT_44),
           (unsigned int)(LUCT_ANCHOR_82 | LUCT_COMPLEMENT_44));
    printf("====================================================================================================\n");
    printf(" T(ms) | N0   | Div8      | m7->E(d) | r9 | Pop | m6(X,Y) | Estado                    | PWM (us)\n");
    printf("-------+------+-----------+----------+----+-----+---------+---------------------------+----------------------\n");

    for (frame = 0U; frame < DEMO_FRAMES; ++frame) {
        uint8_t safe_anchor;
        uint8_t safe_action;

        for (ch = 0U; ch < LUCT_ADC_DMA_CHANNELS; ++ch) {
            dma_buf[ch] = eeg_dma_frames_1000hz[frame][ch];
        }

        cmd = LUCT_HAL_OnAdcDmaCompleteISR();
        ctx = LUCT_GetNodeZeroContext();
        (void)LUCT_DecodePhase_O1(ctx->neutral_potential, &phase_detail);

        safe_anchor = (uint8_t)(ctx->active_anchor * (uint8_t)(ctx->active_anchor < 4U));
        safe_action = (uint8_t)((uint8_t)cmd.action * (uint8_t)((uint8_t)cmd.action < 3U));

        printf(" %4u  | %4u | %5u.%03u | r=%u->E=%u | %2u | %3u | m6=%u(%u,%u)| %-25s | %-20s (%u us)\n",
               frame + 1U,
               ctx->neutral_potential,
               phase_detail.quotient_div8,
               phase_detail.frac_milli_div8,
               phase_detail.rem_mod7,
               phase_detail.collar_state,
               ctx->active_root9,
               ctx->active_hamming,
               phase_detail.rem_mod6,
               phase_detail.mod6_step_x,
               phase_detail.mod6_step_y,
               ANCHOR_NAME_LUT[safe_anchor],
               ACTION_NAME_LUT[safe_action],
               cmd.pulse_width_us);
    }

    LUCT_ApplyPeaje(1001U);
    ctx = LUCT_GetNodeZeroContext();

    printf("====================================================================================================\n");
    printf(" VERIFICACION FRONTERA (PEAJE 3/1001): Paso=1001 -> +%d u | Acumulador Diagonal mod 6: (%uX, %uY)\n",
           (int)ctx->peaje_accumulator,
           ctx->diag_x_acc,
           ctx->diag_y_acc);
    printf(" RUIDO DESCARTADO PASO 0: %u canales neutralizados con freno PWM inmediato a %u us\n",
           ctx->rejected_noise_cnt,
           (unsigned int)LUCT_PWM_NEUTRAL_US);
    printf("====================================================================================================\n");

    return (int)init_err;
}
