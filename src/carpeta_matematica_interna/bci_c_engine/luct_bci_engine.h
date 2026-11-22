/**
 * ============================================================================
 * @file    luct_bci_engine.h
 * @brief   Motor de Procesamiento BCI O(1) basado en la Arquitectura LUCT
 *          (Informática Cinética - C99 Determinista Sin Ramas para Hardware Real:
 *           STM32 Cortex-M0/M3/M4, ESP32, Nordic nRF52 y ATmega328P)
 * @author  Arquitectura LUCT (Nelson)
 *
 * RESTRICCIONES DE DISEÑO PARA MICROCONTROLADOR:
 *  1. Archivos físicamente separados (.h, .c, main.c, Makefile) para enlace IDE.
 *  2. CERO condicionales procedurales (if/else) en decodificación y disparo;
 *     resolución aritmética por máscaras de bits, acarreos y tablas ROM O(1).
 *  3. Dos capas espaciales/energéticas separadas y complementarias:
 *     - Densidad de Hamming (popcount): masa/energía intrínseca del registro.
 *     - Raíz Digital ((n - 1) % 9) + 1: casillero posicional espacial [1..9].
 *  4. Restos impares en mod 8 {1, 3, 5, 7} -> ESTADO_ANCLADO / FRONTERA_DIODO.
 *  5. Nodo de Anclaje Receptor 82 (9^2 + 1) ortogonal exacto a 44 (82 & 44 == 0,
 *     82 | 44 == 126 = 63 << 1).
 *  6. Acople mod 6 (Primos Gemelos 6k - 1 / 6k + 1) para trazo diagonal O(1).
 *  7. Huella exacta de SRAM garantizada en tiempo de compilación:
 *     - sizeof(LUCT_RingCell) == 8 bytes exactos.
 *     - Perfil Estándar: 16 * 64 * 8 = 8192 bytes (8 KB SRAM).
 *     - Perfil Compacto:  4 * 16 * 8 =  512 bytes (0.5 KB SRAM).
 *  8. CERO punto flotante (float / double) y CERO malloc / free dinámicos.
 * ============================================================================
 */

#ifndef LUCT_BCI_ENGINE_H
#define LUCT_BCI_ENGINE_H

#include <stdint.h>
#include <stddef.h>

#ifdef __cplusplus
extern "C" {
#endif

/* ============================================================================
 * 1. DIMENSIONAMIENTO DE SRAM SEGÚN ARQUITECTURA DE MICROCONTROLADOR
 * ============================================================================ */

#if defined(LUCT_LOW_RAM_PROFILE) || defined(__AVR_ATmega328P__) || defined(TARGET_AVR_ATMEGA328P)
    /**
     * Perfil Ultra-Compacto para MCU de 2 KB de RAM (ej. ATmega328P):
     * Memoria Pool = 4 * 16 * 8 bytes = 64 * 8 bytes = 512 bytes (0.5 KB)
     */
    #define LUCT_MAX_RINGS              4U
    #define LUCT_MAX_CELLS_PER_RING     16U
    #define LUCT_DEFAULT_RINGS          4U
    #define LUCT_DEFAULT_CELLS_PER_RING 16U
#else
    /**
     * Perfil Estándar para STM32 (Cortex-M0/M3/M4), ESP32 y Nordic nRF52 (64 KB - 512 KB RAM):
     * Memoria Pool = 16 * 64 * 8 bytes = 1024 * 8 bytes = 8192 bytes (8 KB)
     */
    #define LUCT_MAX_RINGS              16U
    #define LUCT_MAX_CELLS_PER_RING     64U
    #define LUCT_DEFAULT_RINGS          8U
    #define LUCT_DEFAULT_CELLS_PER_RING 32U
#endif

#define LUCT_TOTAL_POOL_CELLS           (LUCT_MAX_RINGS * LUCT_MAX_CELLS_PER_RING)
#define LUCT_RING_CELL_SIZE_BYTES       8U
#define LUCT_POOL_SRAM_BYTES            (LUCT_TOTAL_POOL_CELLS * LUCT_RING_CELL_SIZE_BYTES)

/** Canales EEG simultáneos alimentados por el buffer circular DMA del ADC */
#define LUCT_ADC_DMA_CHANNELS           8U
#define LUCT_MAX_EEG_CHANNELS           16U

/** Constantes del Peaje de Frontera 3/1001 (1001 = 7 * 11 * 13) */
#define LUCT_PEAJE_MODULUS              1001U
#define LUCT_PEAJE_NUMERATOR            3U

/** Ancla Receptora Inerte 82 (9^2 + 1 = 1010010_2) y Complemento Ortogonal 44 (0101100_2) */
#define LUCT_ANCHOR_82                  82U
#define LUCT_COMPLEMENT_44              44U
#define LUCT_TORO_COOPER_126            126U

/** Máscaras Bitwise para la Lectora de Formas (división por 8 en O(1)) */
#define LUCT_DIV8_SHIFT                 3U
#define LUCT_MOD8_MASK                  0x07U

/** Campos empaquetados en shape_flags_mod6 de LUCT_RingCell */
#define LUCT_CELL_REM8_MASK             0x07U
#define LUCT_CELL_MOD6_SHIFT            3U
#define LUCT_CELL_MOD6_MASK             0x03U
#define LUCT_CELL_VALID_BIT             0x80U

/** Límites de pulso PWM estándar para servomotor / actuador protésico (en microsegundos) */
#define LUCT_PWM_MIN_US                 1000U
#define LUCT_PWM_NEUTRAL_US             1500U
#define LUCT_PWM_MAX_US                 2000U

/* ============================================================================
 * 2. TIPOS Y ESTRUCTURAS DE DATOS DETERMINISTAS (ALINEACIÓN 8 BYTES EXACTOS)
 * ============================================================================ */

/**
 * @brief Estado de anclaje posicional devuelto por LUCT_DecodePhase_O1
 */
typedef enum {
    LUCT_STATE_RUIDO_DESCARTADO = 0U, /**< Señal sin congruencia modular (Paso 0) */
    LUCT_STATE_ANCLADO          = 1U, /**< Chaveta exacta (.000) o frontera diodo impar {1,3,5,7} */
    LUCT_STATE_MEDIA_POSICION   = 2U, /**< Media posición simétrica (rem8 == 4 -> .500) */
    LUCT_STATE_TRANSICION       = 3U  /**< Cuadrante elástico de transición (.250 / .750) */
} LUCT_AnchorState;

/**
 * @brief Clase posicional en el Eje mod 6 (Primos Gemelos 6k +/- 1)
 */
typedef enum {
    LUCT_MOD6_NEUTRO_ORTO       = 0U, /**< Múltiplo de 6 o eje de reposo */
    LUCT_MOD6_GEMELO_INF_6K_M1  = 1U, /**< rem6 == 5 (6k - 1): paso (+1X, 0Y) */
    LUCT_MOD6_GEMELO_SUP_6K_P1  = 2U  /**< rem6 == 1 (6k + 1): paso (0X, +1Y) */
} LUCT_Mod6TwinClass;

/**
 * @brief Comando motriz de salida para el servomotor / actuador de la prótesis
 */
typedef enum {
    LUCT_CMD_DETENER   = 0U, /**< Mantener posición / bloqueo isométrico */
    LUCT_CMD_FLEXIONAR = 1U, /**< Cierre / flexión articular activa */
    LUCT_CMD_ESTIRAR   = 2U  /**< Apertura / extensión articular activa */
} LUCT_MotorAction;

/**
 * @brief Estructura de salida para el actuador protésico (< 4 ms)
 */
typedef struct {
    LUCT_MotorAction action;         /**< Comando motriz: FLEXIONAR, ESTIRAR, DETENER */
    uint16_t         pulse_width_us; /**< Valor directo para TIMx->CCR1 / ledcWrite (1000..2000 us) */
    uint8_t          torque_level;   /**< Nivel discreto de fuerza [0..9] derivado de raiz9 */
    uint8_t          phase_lock;     /**< Estado del collar 142857 [0,1,3,2,6,4,5] */
    uint8_t          hamming_mass;   /**< Densidad de bits activos (popcount) del nodo resultante */
    uint8_t          latency_ticks;  /**< Ticks consumidos (O(1) <= 1 tick = 1 ms @ 1kHz) */
} LUCT_ActuatorCommand;

/**
 * @brief Resultado detallado de la decodificación de fase O(1)
 */
typedef struct {
    uint32_t         quotient_div8;      /**< Parte entera de signal_pos >> 3 */
    uint16_t         frac_milli_div8;    /**< Fracción octal en milésimas: (signal_pos & 7) * 125 */
    uint8_t          rem_mod8;           /**< Resto bitwise: signal_pos & 0x07 */
    uint8_t          rem_mod7;           /**< Fase modular: signal_pos % 7 */
    uint8_t          rem_mod6;           /**< Fase diagonal: signal_pos % 6 */
    uint8_t          collar_state;       /**< Estado en la máquina 1->3->2->6->4->5 */
    uint8_t          cinta_142857_digit; /**< Dígito activo de la cinta cíclica {1,4,2,8,5,7} */
    uint8_t          digital_root_9;     /**< Capa espacial: raíz digital ((n - 1) % 9) + 1 [1..9] */
    uint8_t          hamming_popcount;   /**< Capa masa/dureza: conteo de bits activos (popcount) */
    uint8_t          mod6_twin_class;    /**< LUCT_Mod6TwinClass: 6k-1 (+1X) / 6k+1 (+1Y) */
    uint8_t          mod6_step_x;        /**< Paso horizontal (1 si rem6 == 5) */
    uint8_t          mod6_step_y;        /**< Paso vertical   (1 si rem6 == 1) */
    uint8_t          anchor82_ortho;     /**< 1 si (signal_pos & LUCT_ANCHOR_82) == 0 (cero acarreo) */
    uint8_t          anchor_status;      /**< LUCT_AnchorState */
} LUCT_PhaseResult;

/**
 * @brief Celda discreta dentro de los Anillos Concéntricos Unidireccionales.
 *        Tamaño exacto: 2 + 1 + 1 + 1 + 1 + 1 + 1 = 8 bytes exactos (sin relleno).
 *        Separa la capa de masa (hamming_popcnt) de la capa espacial (root_mod9).
 */
typedef struct {
    uint16_t potential_raw;    /**< [Bytes 0..1] Potencial ADC proyectado desde el electrodo */
    uint8_t  ring_index;       /**< [Byte 2]     Distancia discreta uniforme desde el Nodo 0 */
    uint8_t  cell_index;       /**< [Byte 3]     Posición angular discreta dentro del anillo */
    uint8_t  phase_mod7;       /**< [Byte 4]     Fase en el collar cíclico [0..6] */
    uint8_t  root_mod9;        /**< [Byte 5]     Capa espacial: raíz digital ((n-1)%9)+1 [0..9] */
    uint8_t  hamming_popcnt;   /**< [Byte 6]     Capa masa/dureza: densidad de Hamming (popcount) */
    uint8_t  shape_flags_mod6; /**< [Byte 7]     b2..0=rem8 | b4..3=mod6_twin | b7=valid_resonance */
} LUCT_RingCell;

/** Verificación estática en tiempo de compilación: sizeof(LUCT_RingCell) == 8 bytes */
typedef char luct_static_assert_ringcell_size[(sizeof(LUCT_RingCell) == 8U) ? 1 : -1];

/** Verificación estática de ortogonalidad del Ancla 82 frente a 44 para sellar el Toro 126 */
typedef char luct_static_assert_anchor82_ortho[(((LUCT_ANCHOR_82 & LUCT_COMPLEMENT_44) == 0U) && ((LUCT_ANCHOR_82 | LUCT_COMPLEMENT_44) == LUCT_TORO_COOPER_126)) ? 1 : -1];

/**
 * @brief Estructura del Nodo 0 (El Pompón / Origen Neutro)
 */
typedef struct {
    uint8_t       initialized;       /**< Bandera de inicialización determinista */
    uint32_t      num_rings;         /**< Cantidad de anillos activos */
    uint32_t      cells_per_ring;    /**< Celdas por anillo activo */
    uint32_t      neutral_potential; /**< Promedio coherente en Celda 0 (Origen Neutro) */
    uint8_t       active_phase_state;/**< Estado actual en transición 1->3->2->6->4->5 */
    uint8_t       active_root9;      /**< Raíz digital espacial dominante del ciclo */
    uint8_t       active_hamming;    /**< Densidad de Hamming dominante del ciclo */
    uint8_t       active_anchor;     /**< Estado de anclaje actual (0 si ruido descartado) */
    uint32_t      step_counter;      /**< Contador global de pasos síncronos */
    int32_t       peaje_accumulator; /**< Acumulador entero de corrección de frontera 3/1001 */
    uint32_t      rejected_noise_cnt;/**< Contador de muestras descartadas en Paso 0 */
    uint32_t      diag_x_acc;        /**< Acumulador horizontal mod 6 (6k - 1 -> +1X) */
    uint32_t      diag_y_acc;        /**< Acumulador vertical   mod 6 (6k + 1 -> +1Y) */
    LUCT_RingCell cell_zero;         /**< Celda 0: Origen Neutro del Pompón (8 bytes) */
} LUCT_NodeZeroContext;

/* ============================================================================
 * 3. API PÚBLICA OBLIGATORIA DEL MOTOR BCI LUCT
 * ============================================================================ */

int LUCT_InitNodeZero(uint32_t num_rings, uint32_t cells_per_ring);

uint8_t LUCT_ProcessEEGStream(const uint16_t* raw_channels, uint8_t channel_count);

uint8_t LUCT_DecodePhase_O1(uint32_t signal_pos, LUCT_PhaseResult* out_result);

LUCT_ActuatorCommand LUCT_GetProstheticOutput(void);

void LUCT_ApplyPeaje(uint32_t step_count);

/* ============================================================================
 * 4. INTERFAZ HAL PARA PERIFÉRICOS REALES (ADC DMA + PWM HARDWARE)
 * ============================================================================ */

volatile uint16_t* LUCT_HAL_GetAdcDmaBuffer(void);

void LUCT_HAL_WriteActuatorPWM(uint16_t pulse_width_us);

LUCT_ActuatorCommand LUCT_HAL_OnAdcDmaCompleteISR(void);

const LUCT_NodeZeroContext* LUCT_GetNodeZeroContext(void);

uint32_t LUCT_GetPoolSramFootprintBytes(void);

#ifdef __cplusplus
}
#endif

#endif /* LUCT_BCI_ENGINE_H */
