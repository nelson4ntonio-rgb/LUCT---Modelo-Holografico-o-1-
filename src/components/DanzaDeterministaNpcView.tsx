/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PESTAÑA 3B: LABORATORIO / TALLER MECÁNICO-ROBÓTICO POR PIEZAS HOLOGRÁFICAS,
 * SERVOMOTOR CIRCULAR 11 MAESTRO (TORQUE 8, PIVOTE 9, ROCE Y ODÓMETRO),
 * Y NPC HUMANOIDE CON CAJA EXTERNA / PISTONES INTERNOS + RELEVO DE "LA POSTA" (A -> B)
 */

import React, { useEffect, useRef, useState, useCallback, useMemo } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import {
  Play,
  Pause,
  Maximize2,
  Minimize2,
  EyeOff,
  RotateCcw,
  Sparkles,
  Upload,
  Gauge,
  Box,
  Cpu,
  Footprints,
  ArrowRight,
  Flag,
  ShieldAlert,
  CheckCircle2,
  Layers,
  Cog,
} from 'lucide-react';
import { getStoredStageActors, StageActor } from '../kernel/stage_store';
import {
  triggerEnterpriseReportDownload,
} from '../utils/enterpriseTechnicalReport';

// ============================================================================
// 1. MOTOR ARITMÉTICO DEL 11 MAESTRO (n / 1011): TORQUE CIRCULAR, ROCE Y ODÓMETRO
// ============================================================================

export interface ElevenMasterOdometerState {
  n: number;
  divisor: number; // 1011 (11 en binario leído en base 10)
  quotientFormatted: string;
  digits8: number[]; // Pos 1..8 tras la coma
  // Torque Circular: Pos 3 (sube 0,1,2,3,4) y Pos 5 (baja 8,7,6,5,4) con Centro Fijo Pos 4 = 9
  leftCornerAdvance: number;   // Pos 3
  centerPivotNine: number;     // Pos 4 (siempre 9 en el tramo base)
  rightCornerRetreat: number;  // Pos 5
  cornersSumEight: number;     // Pos 3 + Pos 5 = 8
  // Cola de Roce: Pos 6 (9,8,7,6,5), Pos 7 (1,2,3,4,5), Pos 8 (1,3,5,7,9)
  frictionPos6: number;
  frictionPos7: number;
  frictionPos8: number;
  frictionSumTen: number;      // Pos 6 + Pos 7 = 10
  // Odómetro y Posición Angular Discreta (0..8)
  completedTurns: number;      // Vueltas completas acumuladas
  toothPosition0to8: number;   // Posición angular discreta dentro de la vuelta (0..8 -> 0°..320°)
  wheelAngleDegrees: number;   // Ángulo físico de la rueda en grados (0..360)
  integerOverflow: number;     // Desborde al entero floor(n / 1011)
}

export function computeElevenMasterOdometer(rawN: number): ElevenMasterOdometerState {
  const safeN = Math.max(0, Math.round(rawN));
  const divisorBig = 1011n;
  const numBig = BigInt(safeN);

  const integerPart = Number(numBig / divisorBig);
  const remBig = numBig % divisorBig;

  // Extraer 12 dígitos decimales exactos sin pérdida de coma flotante
  const scaled = (remBig * 1000000000000n) / divisorBig;
  const fracStr = scaled.toString().padStart(12, '0');
  const digits8 = fracStr
    .slice(0, 8)
    .split('')
    .map((c) => parseInt(c, 10));

  // En el ciclo local de 9 posiciones angulares (n = 1..9 produce dientes 0..8 en Pos 3):
  const localIndex = safeN > 0 ? (safeN - 1) % 9 : 0;
  const completedTurns = safeN > 0 ? Math.floor((safeN - 1) / 9) : 0;

  // Cuando safeN está en cualquier vuelta, calculamos también el bloque canónico 1..9 para mostrar la simetría 8 y 9
  const canonicalN = safeN === 0 ? 0 : ((safeN - 1) % 9) + 1;
  const canonicalScaled = (BigInt(canonicalN) * 1000000000000n) / divisorBig;
  const canonicalDigits = canonicalScaled
    .toString()
    .padStart(12, '0')
    .slice(0, 8)
    .split('')
    .map((c) => parseInt(c, 10));

  const pos3 = safeN === 0 ? 0 : canonicalDigits[2];
  const pos4 = safeN === 0 ? 9 : canonicalDigits[3];
  const pos5 = safeN === 0 ? 8 : canonicalDigits[4];
  const pos6 = safeN === 0 ? 9 : canonicalDigits[5];
  const pos7 = safeN === 0 ? 0 : canonicalDigits[6];
  const pos8 = safeN === 0 ? 0 : canonicalDigits[7];

  const angleDeg = (completedTurns * 360) + localIndex * 40;

  return {
    n: safeN,
    divisor: 1011,
    quotientFormatted: `${integerPart},${fracStr.slice(0, 3)} ${fracStr.slice(3, 6)} ${fracStr.slice(6, 8)}...`,
    digits8,
    leftCornerAdvance: pos3,
    centerPivotNine: pos4,
    rightCornerRetreat: pos5,
    cornersSumEight: pos3 + pos5,
    frictionPos6: pos6,
    frictionPos7: pos7,
    frictionPos8: pos8,
    frictionSumTen: pos6 + pos7,
    completedTurns,
    toothPosition0to8: localIndex,
    wheelAngleDegrees: angleDeg,
    integerOverflow: integerPart,
  };
}

// ============================================================================
// 2. TIPOS DE NODOS (MATERIA, ESPACIO, TIEMPO) Y RELEVO DE "LA POSTA"
// ============================================================================

export type ActuatorRigMode = 'EXTERNAL_HOLOGRAM_BOX' | 'INTERNAL_ROBOT_PISTONS';

export type WorkshopPieceKind = 'HOLO_WHEEL' | 'HOLO_TURBINE' | 'CUSTOM_ACTOR';

export interface WorkshopPieceItem {
  id: string;
  name: string;
  kind: WorkshopPieceKind;
  imageSrc?: string;
  wireColor: string;
  extrusion: number;
}

export interface RelayBatonStep {
  id: string;
  order: number;
  materiaNode: string;     // Nodo Materia: Rueda Holográfica, Pierna Derecha, Pierna Izquierda, Brazo Opuesto
  espacioOriginA: string;  // Nodo Espacio A
  espacioTargetB: string;  // Nodo Espacio B
  tiempoRule: string;      // Nodo Tiempo / Condición de Posta
  status: 'ACTIVE' | 'WAITING_BATON' | 'COMPLETED_PASSED';
}

interface DanzaDeterministaNpcViewProps {
  onNavigateToPhoto3D?: () => void;
  onNavigateToNpcFactory?: () => void;
}

export const DanzaDeterministaNpcView: React.FC<DanzaDeterministaNpcViewProps> = ({
  onNavigateToPhoto3D,
}) => {
  // ─── Estados de Pantalla Completa y Visibilidad de Paneles ───
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);
  const [isMenusHidden, setIsMenusHidden] = useState<boolean>(false);
  const [statusToast, setStatusToast] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setStatusToast(msg);
    setTimeout(() => {
      setStatusToast((prev) => (prev === msg ? null : prev));
    }, 4000);
  }, []);

  // ─── 1. Piezas Importadas del Holograma 3D (localStorage + Subida Directa) ───
  const [storedActors, setStoredActors] = useState<StageActor[]>(() => getStoredStageActors());
  const [customUploadedImage, setCustomUploadedImage] = useState<string | null>(null);
  const [customUploadedName, setCustomUploadedName] = useState<string>('Rueda Holográfica Subida');
  const [selectedPieceId, setSelectedPieceId] = useState<string>('builtin_wheel_11');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const refreshStoredActors = useCallback(() => {
    const loaded = getStoredStageActors();
    setStoredActors(loaded);
    showToast(`📦 Bandeja actualizada: ${loaded.length} pieza(s) encontradas desde el Holograma 3D.`);
  }, [showToast]);

  const workshopPieces = useMemo<WorkshopPieceItem[]>(() => {
    const base: WorkshopPieceItem[] = [
      {
        id: 'builtin_wheel_11',
        name: '⚙️ Rueda Dentada 9 Posiciones (0..8)',
        kind: 'HOLO_WHEEL',
        wireColor: '#22d3ee',
        extrusion: 1.0,
      },
      {
        id: 'builtin_turbine_11',
        name: '🌀 Rotor / Turbina de Tracción',
        kind: 'HOLO_TURBINE',
        wireColor: '#f59e0b',
        extrusion: 1.2,
      },
    ];

    if (customUploadedImage) {
      base.unshift({
        id: 'custom_uploaded_wheel',
        name: `🖼️ ${customUploadedName}`,
        kind: 'CUSTOM_ACTOR',
        imageSrc: customUploadedImage,
        wireColor: '#34d399',
        extrusion: 1.2,
      });
    }

    storedActors.forEach((act) => {
      base.push({
        id: act.id,
        name: `🔮 ${act.name}`,
        kind: 'CUSTOM_ACTOR',
        imageSrc: act.imageSrc,
        wireColor: act.wireColor || '#22d3ee',
        extrusion: act.extrusionFactor || 1.0,
      });
    });

    return base;
  }, [storedActors, customUploadedImage, customUploadedName]);

  const activePiece = useMemo(
    () => workshopPieces.find((p) => p.id === selectedPieceId) || workshopPieces[0],
    [workshopPieces, selectedPieceId]
  );

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target?.result as string;
      if (dataUrl) {
        const cleanName = file.name.replace(/\.[^/.]+$/, '');
        setCustomUploadedName(cleanName);
        setCustomUploadedImage(dataUrl);
        setSelectedPieceId('custom_uploaded_wheel');
        showToast(`✅ Pieza "${cleanName}" montada en el eje del Servomotor 11 Maestro.`);
      }
    };
    reader.readAsDataURL(file);
  };

  // ─── 2. Selector de Microchip Contextual (Chip 11, Chip 9, Chip 137) y Odómetro ───
  const [selectedMicrochip, setSelectedMicrochip] = useState<11 | 9 | 137>(11);
  const [pedalN, setPedalN] = useState<number>(1);
  const [isThrottleHeld, setIsThrottleHeld] = useState<boolean>(false);
  const [isFrictionActive, setIsFrictionActive] = useState<boolean>(false);
  const [targetStopTurns, setTargetStopTurns] = useState<number>(1);
  const [targetStopTooth, setTargetStopTooth] = useState<number>(4); // Diente 0..8
  const [isAutoTargetRunning, setIsAutoTargetRunning] = useState<boolean>(false);
  const [showMathAudit, setShowMathAudit] = useState<boolean>(true);

  const odometer = useMemo(() => computeElevenMasterOdometer(pedalN), [pedalN]);

  // Pines de Salida en Tiempo Real del Chip 137 (10001001) para n = 1..5 (ciclo pentada)
  const chip137Pins = useMemo(() => {
    const c5 = ((Math.max(1, pedalN) - 1) % 5) + 1; // 1..5
    const piston1Advance = `${c5 - 1}9`;            // 09, 19, 29, 39, 49
    const piston2Retreat = `99${9 - c5}9`;          // 9989, 9979, 9969, 9959, 9949
    const piston3Torsion = `9${10 - c5}${c5}0`;     // 9910, 9820, 9730, 9640, 9550 (par suma 10)
    const piston4Step19 = String(190 * c5).padStart(4, '0'); // 0190, 0380, 0570, 0760, 0950
    return {
      c5,
      piston1Advance,
      piston2Retreat,
      piston3Torsion,
      piston4Step19,
    };
  }, [pedalN]);

  // Meta exacta en unidades del numerador n: Vuelta V y Diente P (0..8) -> n_meta = V * 9 + P + 1
  const targetStopN = useMemo(
    () => targetStopTurns * 9 + targetStopTooth + 1,
    [targetStopTurns, targetStopTooth]
  );

  // Exportador 1-Clic: Código Arduino (.INO) listo para mover 4 Servomotores Reales sin Punto Flotante
  const handleDownloadArduinoSketch = useCallback(() => {
    const arduinoCode = `/*
 * ============================================================================
 * LUCT STUDIO - CONTROLADOR DE SERVOMOTORES Y PISTONES POR MICROCHIP ENTERO
 * Chip Activo: CHIP_${selectedMicrochip} | Meta Odómetro: Vuelta ${targetStopTurns}, Diente ${targetStopTooth}
 * Memoria por Célula: 9 Bytes | 0 Operaciones de Coma Flotante (O(1))
 * Compatible con: Arduino Uno, Nano, Mega, ESP32, RP2040
 * ============================================================================
 */
#include <Servo.h>

Servo servoAvance;     // Pin 3: Conectado a Posición de Avance (+1)
Servo servoRetroceso;  // Pin 5: Conectado a Posición de Retroceso (-1)
Servo servoTorsion;    // Pin 6: Conectado a Par de Acople Base 10
Servo servoRelevoNPC;  // Pin 9: Recibe "La Posta" al llegar a la meta del odómetro

uint32_t pulso_n = 1;
const uint32_t META_ODOMETRO_N = ${targetStopN}; // Vuelta ${targetStopTurns} * 9 + Diente ${targetStopTooth} + 1
bool postaEntregada = false;

void evaluarMicrochipPosicional(uint32_t n, uint8_t chip, uint8_t &pinA, uint8_t &pinCentro, uint8_t &pinB, uint8_t &pinPaso19) {
  uint8_t c5 = (n > 0) ? ((n - 1) % 5) : 0;
  if (chip == 11) {
    // Chip 11 (1011): Torque Circular (A + B = 8, Eje Fijo = 9)
    pinA = c5;
    pinCentro = 9;
    pinB = 8 - c5;
    pinPaso19 = (n - 1) % 9;
  } else if (chip == 9) {
    // Chip 9 (1001): Pistón Simétrico (A + B = 9, Doble Muro = 99)
    pinA = c5;
    pinCentro = 99;
    pinB = 9 - c5;
    pinPaso19 = c5 * 2;
  } else {
    // Chip 137 (10001001): 4 Pistones Simultáneos (A + B = 8, Par = 10, Escalera = 19n)
    pinA = c5;
    pinCentro = (c5 == 4) ? 5 : 9;
    pinB = 8 - c5;
    pinPaso19 = (c5 + 1) * 19;
  }
}

void setup() {
  Serial.begin(115200);
  servoAvance.attach(3);
  servoRetroceso.attach(5);
  servoTorsion.attach(6);
  servoRelevoNPC.attach(9);
  Serial.println("LUCT Microchip Controller Iniciado - 9 Bytes O(1)");
}

void loop() {
  uint8_t pinA, pinCentro, pinB, pinPaso19;
  evaluarMicrochipPosicional(pulso_n, ${selectedMicrochip}, pinA, pinCentro, pinB, pinPaso19);

  // Conversión entera directa a grados (0..180) sin usar float
  servoAvance.write(pinA * 20);
  servoRetroceso.write(pinB * 20);
  servoTorsion.write((10 - pinA) * 18);

  if (pulso_n < META_ODOMETRO_N) {
    pulso_n++;
  } else if (!postaEntregada) {
    postaEntregada = true;
    // Pasa la Posta al actuador secundario sin error de cola
    servoRelevoNPC.write(120);
    Serial.println("META ALCANZADA -> POSTA ENTREGADA EN t=0");
  }
  delay(120);
}
`;
    const blob = new Blob([arduinoCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `luct_microchip_${selectedMicrochip}_arduino.ino`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`⬇️ Archivo Arduino "luct_microchip_${selectedMicrochip}_arduino.ino" descargado y listo para grabar en placa.`);
  }, [selectedMicrochip, targetStopTurns, targetStopTooth, targetStopN, showToast]);

  // Exportador 1-Clic: Driver C99 + ALU Verilog Sintetizable (con los 3 errores corregidos)
  const handleDownloadC99AndVerilog = useCallback(() => {
    const bundleCode = `/*
 * ============================================================================
 * PAQUETE HARDWARE OFICIAL: ALU VERILOG (FPGA) + DRIVER vGPU C99 CORREGIDO
 * Sincronizado en t=0 (wire w_ciclo_5) y Sin Desborde en Canal Verde (×24)
 * ============================================================================
 */

/* --- PARTE 1: MÓDULO VERILOG SINTETIZABLE (LUCT_Kinetic_ALU.v) ---
module LUCT_Kinetic_ALU (
    input  wire        clk,
    input  wire        rst_n,
    input  wire [31:0] input_n,
    input  wire [7:0]  chip_select,
    output reg  [7:0]  out_pos_A,
    output reg  [7:0]  out_center,
    output reg  [7:0]  out_pos_B,
    output reg  [31:0] out_cycle_count
);
    localparam CHIP_1001 = 8'd9;
    localparam CHIP_1011 = 8'd11;
    localparam CHIP_108  = 8'd108;
    localparam CHIP_137  = 8'd137;

    // Cable combinacional directo para evitar 1 ciclo de desfase
    wire [31:0] w_ciclo_5 = (input_n > 0) ? ((input_n - 1) % 5) : 32'd0;

    always @(posedge clk or negedge rst_n) begin
        if (!rst_n) begin
            out_pos_A       <= 8'd0;
            out_center      <= 8'd0;
            out_pos_B       <= 8'd0;
            out_cycle_count <= 32'd0;
        end else begin
            out_cycle_count <= (input_n > 0) ? ((input_n - 1) / 5) : 32'd0;
            case (chip_select)
                CHIP_1011: begin
                    out_pos_A  <= w_ciclo_5[7:0];
                    out_center <= 8'd9;
                    out_pos_B  <= 8'd8 - w_ciclo_5[7:0];
                end
                CHIP_1001: begin
                    out_pos_A  <= w_ciclo_5[7:0];
                    out_center <= 8'd99;
                    out_pos_B  <= 8'd9 - w_ciclo_5[7:0];
                end
                CHIP_137: begin
                    out_pos_A  <= w_ciclo_5[7:0];
                    out_center <= (w_ciclo_5 == 4) ? 8'd5 : 8'd9;
                    out_pos_B  <= 8'd10 - w_ciclo_5[7:0];
                end
                default: begin
                    out_pos_A  <= w_ciclo_5[7:0];
                    out_center <= 8'd0;
                    out_pos_B  <= w_ciclo_5[7:0];
                end
            endcase
        end
    end
endmodule
*/

/* --- PARTE 2: DRIVER C99 ESTRICTO (LUCT_VGPU_DRIVER.C) --- */
#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>

#pragma pack(push, 1)
typedef struct {
    int8_t  dx, dy, dz;
    uint8_t tiempo;
    uint8_t chaveta;
    uint8_t espacio;
    uint8_t material_id;
    uint8_t aura_id;
    uint8_t flags;
} luct_cell_t;
#pragma pack(pop)

typedef enum {
    CHIP_MIRROR_1001 = 9,
    CHIP_SERVO_1011  = 11,
    CHIP_GONIOM_108  = 108,
    CHIP_CPU_137     = 137
} luct_chip_id_t;

typedef struct {
    uint32_t width;
    uint32_t height;
    uint32_t master_clock;
} luct_vgpu_device_t;

static inline void luct_alu_eval(uint32_t n, luct_chip_id_t chip,
                                 uint8_t *leva_a, uint8_t *centro, uint8_t *leva_b) {
    uint32_t c5 = (n > 0) ? ((n - 1) % 5) : 0;
    switch (chip) {
        case CHIP_SERVO_1011:
            *leva_a = (uint8_t)c5;
            *centro = 9;
            *leva_b = (uint8_t)(8 - c5);
            break;
        case CHIP_MIRROR_1001:
            *leva_a = (uint8_t)c5;
            *centro = 99;
            *leva_b = (uint8_t)(9 - c5);
            break;
        case CHIP_GONIOM_108:
            *leva_a = (uint8_t)(c5 * 9);
            *centro = (c5 == 4) ? 45 : 0;
            *leva_b = (uint8_t)(36 - (c5 * 9));
            break;
        case CHIP_CPU_137:
            *leva_a = (uint8_t)c5;
            *centro = (c5 == 4) ? 5 : 9;
            *leva_b = (uint8_t)(10 - c5);
            break;
        default:
            *leva_a = *centro = *leva_b = 0;
            break;
    }
}

void luct_vgpu_render_scanline(luct_vgpu_device_t *gpu, const luct_cell_t *cell,
                               uint32_t scanline_y, uint32_t *target_row_pixels) {
    for (uint32_t x = 0; x < gpu->width; x++) {
        uint8_t leva_a, centro, leva_b;
        luct_alu_eval(gpu->master_clock + scanline_y + x, CHIP_SERVO_1011, &leva_a, &centro, &leva_b);
        /* Factor 24 evita desborde > 255 en uint8_t cuando centro = 9 (32 + 9*24 = 248 <= 255) */
        uint8_t r = (uint8_t)((cell->dx * 16) + (leva_a * 24));
        uint8_t g = (uint8_t)((cell->dy * 16) + (centro * 24));
        uint8_t b = (uint8_t)((cell->dz * 16) + (leva_b * 24));
        target_row_pixels[x] = (0xFFu << 24) | ((uint32_t)r << 16) | ((uint32_t)g << 8) | (uint32_t)b;
    }
}

int main(void) {
    printf("=== LUCT VIRTUAL GPU (vGPU) INITIALIZING ===\\n");
    printf("Estructura de Celula Virtual: %zu Bytes (Estricto)\\n", sizeof(luct_cell_t));
    luct_vgpu_device_t vgpu = { .width = 1920, .height = 1080, .master_clock = 1 };
    luct_cell_t test_cell = { .dx = 1, .dy = 2, .dz = 3, .tiempo = 4, .chaveta = 5, .espacio = 0, .material_id = 10, .aura_id = 1, .flags = 0 };
    uint32_t *scanline_buffer = (uint32_t *)malloc(vgpu.width * sizeof(uint32_t));
    if (!scanline_buffer) return 1;
    luct_vgpu_render_scanline(&vgpu, &test_cell, 540, scanline_buffer);
    printf("Pixel Central (X=960, Y=540) Proyectado: 0x%08X\\n", scanline_buffer[960]);
    free(scanline_buffer);
    return 0;
}
`;
    const blob = new Blob([bundleCode], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'luct_vgpu_driver_fpga_c99.c';
    a.click();
    URL.revokeObjectURL(url);
    showToast('⬇️ Driver C99 + ALU Verilog (corregido y libre de desbordes) descargado.');
  }, [showToast]);

  // ─── 3. Controles del NPC Humanoide: Caja Externa vs Pistones Internos, Grilla A -> B y "La Posta" ───
  const [rigMode, setRigMode] = useState<ActuatorRigMode>('EXTERNAL_HOLOGRAM_BOX');
  const [gridStartA, setGridStartA] = useState<number>(1); // Casilla A (0..9)
  const [gridEndB, setGridEndB] = useState<number>(8);     // Casilla B (0..9)
  const [conditionCellC, setConditionCellC] = useState<number>(5); // Casilla intermedia con condición / obstáculo
  const [conditionType, setConditionType] = useState<'NONE' | 'EXTERNAL_LIMP_PRESSURE' | 'FIELD_15_OBSTACLE'>('EXTERNAL_LIMP_PRESSURE');
  const [npcCurrentCell, setNpcCurrentCell] = useState<number>(1);
  const [npcWalkPhase, setNpcWalkPhase] = useState<number>(0);
  const [isNpcWalking, setIsNpcWalking] = useState<boolean>(false);
  const [activeBatonStage, setActiveBatonStage] = useState<1 | 2 | 3>(1); // 1: Rueda girando -> 2: NPC A->C -> 3: Posta Relevo C->B

  // Escalera de "La Posta" (Visible para el estudiante como bloques de relevo PLC sin ecuaciones complejas)
  const relaySteps = useMemo<RelayBatonStep[]>(() => {
    const condLabel =
      conditionType === 'EXTERNAL_LIMP_PRESSURE'
        ? `En Casilla ${conditionCellC}: Tensión Caja Externa (Cojera Adaptativa)`
        : conditionType === 'FIELD_15_OBSTACLE'
        ? `En Casilla ${conditionCellC}: Freno Campo 15 -> Pasa Posta a Brazo/Pierna Opuesta`
        : 'Tramo Directo sin Interrupción';

    return [
      {
        id: 'step_1_wheel',
        order: 1,
        materiaNode: `Pieza 1: ${activePiece.name}`,
        espacioOriginA: 'Vuelta 0 · Diente 0',
        espacioTargetB: `Vuelta ${targetStopTurns} · Diente ${targetStopTooth}`,
        tiempoRule: `Al clavar en Diente ${targetStopTooth} ➔ Pasa la POSTA al NPC Humanoide`,
        status:
          activeBatonStage === 1
            ? 'ACTIVE'
            : 'COMPLETED_PASSED',
      },
      {
        id: 'step_2_npc_ab',
        order: 2,
        materiaNode: `Pieza 2: NPC (${rigMode === 'EXTERNAL_HOLOGRAM_BOX' ? 'Caja Externa' : 'Pistones Internos'})`,
        espacioOriginA: `Casilla A = ${gridStartA}`,
        espacioTargetB: `Casilla B = ${gridEndB}`,
        tiempoRule: condLabel,
        status:
          activeBatonStage === 1
            ? 'WAITING_BATON'
            : activeBatonStage === 2
            ? 'ACTIVE'
            : 'COMPLETED_PASSED',
      },
      {
        id: 'step_3_relay_c',
        order: 3,
        materiaNode: 'Relevo Posta: Miembro Opuesto / Compensación',
        espacioOriginA: `Cruza Casilla C = ${conditionCellC}`,
        espacioTargetB: `Meta Final Casilla B = ${gridEndB}`,
        tiempoRule:
          conditionType === 'FIELD_15_OBSTACLE'
            ? 'Campo 15 detiene pie derecho sin error y pasa posta al giro compensado'
            : 'La caja externa sostiene la presión derecha y el esqueleto adapta el paso',
        status:
          activeBatonStage < 3
            ? 'WAITING_BATON'
            : 'ACTIVE',
      },
    ];
  }, [
    activePiece.name,
    targetStopTurns,
    targetStopTooth,
    activeBatonStage,
    rigMode,
    gridStartA,
    gridEndB,
    conditionCellC,
    conditionType,
  ]);

  // ─── Bucle del Motor Circular (Pedal Acelerador, Meta de Odómetro y Física de Roce) ───
  useEffect(() => {
    if (!isThrottleHeld && !isAutoTargetRunning && !isFrictionActive) return;

    const timer = setInterval(() => {
      setPedalN((prev) => {
        // 1. Si corre hacia la meta exacta del odómetro
        if (isAutoTargetRunning) {
          if (prev < targetStopN) {
            const next = prev + 1;
            if (next === targetStopN) {
              setIsAutoTargetRunning(false);
              // ¡PASA LA POSTA AUTOMÁTICAMENTE AL NPC HUMANOIDE!
              setActiveBatonStage(2);
              setNpcCurrentCell(gridStartA);
              setIsNpcWalking(true);
              showToast(
                `🏁 Rueda detenida en Vuelta ${targetStopTurns}, Diente ${targetStopTooth}. ¡POSTA entregada al NPC (Casilla ${gridStartA} ➔ ${gridEndB})!`
              );
            }
            return next;
          } else if (prev > targetStopN) {
            return prev - 1;
          } else {
            setIsAutoTargetRunning(false);
            return prev;
          }
        }

        // 2. Si el usuario mantiene pisado el pedal acelerador (+1 continuo)
        if (isThrottleHeld) {
          return prev + 1;
        }

        // 3. Si el pedal está suelto y el Roce está activo: frena de unidad en unidad (-1) hasta el diente 0 de la vuelta
        if (isFrictionActive && prev > 1) {
          const currentTooth = (prev - 1) % 9;
          if (currentTooth > 0) {
            return prev - 1;
          } else {
            setIsFrictionActive(false);
            return prev;
          }
        }

        return prev;
      });
    }, 140);

    return () => clearInterval(timer);
  }, [
    isThrottleHeld,
    isAutoTargetRunning,
    isFrictionActive,
    targetStopN,
    targetStopTurns,
    targetStopTooth,
    gridStartA,
    gridEndB,
    showToast,
  ]);

  // ─── Bucle de Caminata del NPC Humanoide entre Casilla A y Casilla B con Relevo de Posta en C ───
  useEffect(() => {
    if (!isNpcWalking) return;

    const timer = setInterval(() => {
      setNpcWalkPhase((p) => p + 1);
      setNpcCurrentCell((prevCell) => {
        const dir = gridEndB >= gridStartA ? 0.25 : -0.25;
        const nextCell = Number((prevCell + dir).toFixed(2));

        // Verificar si cruza la Casilla de Condición C para pasar la Posta (Etapa 2 -> Etapa 3)
        if (
          conditionType !== 'NONE' &&
          Math.abs(nextCell - conditionCellC) < 0.2 &&
          activeBatonStage === 2
        ) {
          setActiveBatonStage(3);
          showToast(
            conditionType === 'EXTERNAL_LIMP_PRESSURE'
              ? `⚡ Casilla ${conditionCellC}: La Caja Externa aplica tensión lateral. El NPC pasa la posta y camina cojeando sin animación pregrabada.`
              : `🛑 Casilla ${conditionCellC}: Contacto Campo 15. La instrucción 1 cede prioridad sin error y pasa la posta al miembro opuesto.`
          );
        }

        // Verificar llegada a Casilla B
        if ((dir > 0 && nextCell >= gridEndB) || (dir < 0 && nextCell <= gridEndB)) {
          setIsNpcWalking(false);
          return gridEndB;
        }
        return nextCell;
      });
    }, 90);

    return () => clearInterval(timer);
  }, [isNpcWalking, gridStartA, gridEndB, conditionCellC, conditionType, activeBatonStage, showToast]);

  // ─── Pantalla Completa ───
  const masterContainerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);

  const toggleFullScreen = useCallback(() => {
    const next = !isFullScreen;
    setIsFullScreen(next);
    if (next) {
      if (masterContainerRef.current?.requestFullscreen && !document.fullscreenElement) {
        masterContainerRef.current.requestFullscreen().catch(() => {});
      }
      setIsMenusHidden(false);
    } else {
      if (document.fullscreenElement && document.exitFullscreen) {
        document.exitFullscreen().catch(() => {});
      }
      setIsMenusHidden(false);
    }
    setTimeout(() => window.dispatchEvent(new Event('resize')), 80);
  }, [isFullScreen]);

  // Referencias reactivas para el bucle Three.js
  const odometerRef = useRef<ElevenMasterOdometerState>(odometer);
  odometerRef.current = odometer;
  const activePieceRef = useRef<WorkshopPieceItem>(activePiece);
  activePieceRef.current = activePiece;
  const rigModeRef = useRef<ActuatorRigMode>(rigMode);
  rigModeRef.current = rigMode;
  const npcCellRef = useRef<number>(npcCurrentCell);
  npcCellRef.current = npcCurrentCell;
  const npcWalkPhaseRef = useRef<number>(npcWalkPhase);
  npcWalkPhaseRef.current = npcWalkPhase;
  const isNpcWalkingRef = useRef<boolean>(isNpcWalking);
  isNpcWalkingRef.current = isNpcWalking;
  const conditionCellCRef = useRef<number>(conditionCellC);
  conditionCellCRef.current = conditionCellC;
  const conditionTypeRef = useRef<'NONE' | 'EXTERNAL_LIMP_PRESSURE' | 'FIELD_15_OBSTACLE'>(conditionType);
  conditionTypeRef.current = conditionType;
  const activeBatonStageRef = useRef<1 | 2 | 3>(activeBatonStage);
  activeBatonStageRef.current = activeBatonStage;
  const gridStartARef = useRef<number>(gridStartA);
  gridStartARef.current = gridStartA;
  const gridEndBRef = useRef<number>(gridEndB);
  gridEndBRef.current = gridEndB;

  // ============================================================================
  // 4. ESCENA THREE.JS: BANCO DEL SERVOMOTOR 11 (RUEDA HOLOGRÁFICA) + GRILLA NPC CON PISTONES
  // ============================================================================
  const wheelTextureMeshRef = useRef<THREE.Mesh | null>(null);

  useEffect(() => {
    const mount = mountRef.current;
    if (!mount) return;

    const width = mount.clientWidth || 980;
    const height = mount.clientHeight || 720;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x020614);

    const camera = new THREE.PerspectiveCamera(44, width / height, 0.1, 200);
    camera.position.set(0.0, 4.4, 8.8);

    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(width, height);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0.2, 1.4, 0);
    controls.enableDamping = true;
    controls.dampingFactor = 0.08;

    scene.add(new THREE.AmbientLight(0xffffff, 0.85));
    const dirLight = new THREE.DirectionalLight(0x38bdf8, 1.4);
    dirLight.position.set(5, 10, 7);
    scene.add(dirLight);
    const warmLight = new THREE.PointLight(0xf59e0b, 1.1, 20);
    warmLight.position.set(-4, 4, 4);
    scene.add(warmLight);

    const gridHelper = new THREE.GridHelper(16, 16, 0x0ea5e9, 0x1e293b);
    scene.add(gridHelper);

    // ──────────────────────────────────────────────────────────────────────────
    // A. ESTACIÓN IZQUIERDA (X = -2.7): SERVOMOTOR 11 MAESTRO + RUEDA / PIEZA HOLOGRÁFICA
    // ──────────────────────────────────────────────────────────────────────────
    const wheelStationGroup = new THREE.Group();
    wheelStationGroup.position.set(-2.7, 0, 0);
    scene.add(wheelStationGroup);

    // Pedestal del Servomotor
    const standMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, metalness: 0.8, roughness: 0.25 });
    const standBase = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.25, 1.6), standMat);
    standBase.position.y = 0.125;
    wheelStationGroup.add(standBase);

    const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.45, 2.2, 0.45), standMat);
    pillar.position.set(0, 1.2, -0.45);
    wheelStationGroup.add(pillar);

    // Eje Central Fijo (Pivote 9 Dorado)
    const pivotAxleMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      emissive: 0xb45309,
      emissiveIntensity: 0.6,
      metalness: 0.8,
      roughness: 0.2,
    });
    const pivotAxle = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.85, 24), pivotAxleMat);
    pivotAxle.rotation.x = Math.PI / 2;
    pivotAxle.position.set(0, 2.0, -0.1);
    wheelStationGroup.add(pivotAxle);

    // Grupo Giratorio de la Rueda / Pieza Holográfica (9 Dientes: 0..8)
    const rotatingWheelGroup = new THREE.Group();
    rotatingWheelGroup.position.set(0, 2.0, 0.15);
    wheelStationGroup.add(rotatingWheelGroup);

    const rimMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.35,
      metalness: 0.7,
      roughness: 0.2,
    });
    const wheelRim = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 16, 48), rimMat);
    rotatingWheelGroup.add(wheelRim);

    // Disco para mostrar la imagen subida / traída desde el Holograma 3D
    const customDiscMat = new THREE.MeshBasicMaterial({
      color: 0xffffff,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
    });
    const customDiscMesh = new THREE.Mesh(new THREE.CircleGeometry(1.05, 48), customDiscMat);
    customDiscMesh.position.z = 0.02;
    customDiscMesh.visible = false;
    rotatingWheelGroup.add(customDiscMesh);
    wheelTextureMeshRef.current = customDiscMesh;

    // 9 Rayos y 9 Dientes Perimetrales (Posiciones 0 a 8 de n/1011)
    const toothMeshes: THREE.Mesh[] = [];
    for (let t = 0; t < 9; t++) {
      const angleRad = (t * 40 * Math.PI) / 180;
      const spoke = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 2.2, 0.06),
        new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.8 })
      );
      spoke.rotation.z = angleRad;
      rotatingWheelGroup.add(spoke);

      const isZeroTooth = t === 0;
      const toothMat = new THREE.MeshStandardMaterial({
        color: isZeroTooth ? 0x34d399 : 0x38bdf8,
        emissive: isZeroTooth ? 0x059669 : 0x0284c7,
        emissiveIntensity: 0.5,
      });
      const tooth = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.28, 0.22), toothMat);
      tooth.position.set(Math.sin(angleRad) * 1.28, Math.cos(angleRad) * 1.28, 0);
      tooth.rotation.z = -angleRad;
      rotatingWheelGroup.add(tooth);
      toothMeshes.push(tooth);
    }

    // 2 Émbolos Laterales de Torque Circular (Izquierdo Pos 3 sube +1, Derecho Pos 5 baja -1, Suma = 8)
    const leftTorquePiston = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.9, 16),
      new THREE.MeshStandardMaterial({ color: 0x22d3ee, emissive: 0x0891b2, emissiveIntensity: 0.5 })
    );
    leftTorquePiston.position.set(-1.45, 2.0, 0.15);
    wheelStationGroup.add(leftTorquePiston);

    const rightTorquePiston = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.08, 0.9, 16),
      new THREE.MeshStandardMaterial({ color: 0xf43f5e, emissive: 0xbe123c, emissiveIntensity: 0.5 })
    );
    rightTorquePiston.position.set(1.45, 2.0, 0.15);
    wheelStationGroup.add(rightTorquePiston);

    // Zapata Superior de Roce / Freno Exacto (apunta al diente superior en 12 en punto)
    const brakeShoe = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.18, 0.35),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, emissive: 0xd97706, emissiveIntensity: 0.6 })
    );
    brakeShoe.position.set(0, 3.45, 0.15);
    wheelStationGroup.add(brakeShoe);

    // ──────────────────────────────────────────────────────────────────────────
    // B. ESTACIÓN DERECHA (X = -0.3 a +4.2): GRILLA A -> B (CASILLAS 0..9) + NPC HUMANOIDE CON PISTONES
    // ──────────────────────────────────────────────────────────────────────────
    const gridCellMeshes: THREE.Mesh[] = [];
    for (let c = 0; c <= 9; c++) {
      const cellX = -0.2 + c * 0.48;
      const cellMat = new THREE.MeshStandardMaterial({
        color: 0x0f172a,
        emissive: 0x082f49,
        emissiveIntensity: 0.3,
        metalness: 0.5,
        roughness: 0.5,
      });
      const cellMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.08, 1.3), cellMat);
      cellMesh.position.set(cellX, 0.04, 0.6);
      scene.add(cellMesh);
      gridCellMeshes.push(cellMesh);
    }

    // Grupo Raíz del NPC Humanoide Articulado
    const npcRootGroup = new THREE.Group();
    npcRootGroup.position.set(0.28, 0.08, 0.6);
    scene.add(npcRootGroup);

    // Materiales del Esqueleto NPC
    const jointMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.45,
      metalness: 0.6,
      roughness: 0.25,
    });
    const boneMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      metalness: 0.5,
      roughness: 0.35,
    });
    const internalPistonMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xb45309,
      emissiveIntensity: 0.5,
      metalness: 0.85,
      roughness: 0.15,
    });

    // Pelvis / Cadera Central (Nodo Raíz Fijo de Columna)
    const pelvisGroup = new THREE.Group();
    pelvisGroup.position.set(0, 1.15, 0);
    npcRootGroup.add(pelvisGroup);

    const pelvisMesh = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.16, 0.24), jointMat);
    pelvisGroup.add(pelvisMesh);

    // Columna, Torso y Cabeza Anclada
    const torsoGroup = new THREE.Group();
    torsoGroup.position.set(0, 0.42, 0);
    pelvisGroup.add(torsoGroup);

    const spineRod = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.75, 12), boneMat);
    torsoGroup.add(spineRod);

    const chestBox = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.52, 0.26), boneMat);
    chestBox.position.y = 0.12;
    torsoGroup.add(chestBox);

    const headMesh = new THREE.Mesh(new THREE.SphereGeometry(0.19, 20, 20), jointMat);
    headMesh.position.set(0, 0.58, 0);
    torsoGroup.add(headMesh);

    // Brazos Izquierdo y Derecho
    const leftArmGroup = new THREE.Group();
    leftArmGroup.position.set(-0.32, 0.32, 0);
    torsoGroup.add(leftArmGroup);
    const leftArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.65, 12), boneMat);
    leftArmMesh.position.y = -0.32;
    leftArmGroup.add(leftArmMesh);

    const rightArmGroup = new THREE.Group();
    rightArmGroup.position.set(0.32, 0.32, 0);
    torsoGroup.add(rightArmGroup);
    const rightArmMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.04, 0.65, 12), boneMat);
    rightArmMesh.position.y = -0.32;
    rightArmGroup.add(rightArmMesh);

    // Piernas Izquierda y Derecha
    const leftLegGroup = new THREE.Group();
    leftLegGroup.position.set(-0.15, -0.05, 0);
    pelvisGroup.add(leftLegGroup);
    const leftLegMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 1.05, 14), boneMat);
    leftLegMesh.position.y = -0.52;
    leftLegGroup.add(leftLegMesh);
    const leftFootMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.28), jointMat);
    leftFootMesh.position.set(0, -1.05, 0.06);
    leftLegGroup.add(leftFootMesh);

    const rightLegGroup = new THREE.Group();
    rightLegGroup.position.set(0.15, -0.05, 0);
    pelvisGroup.add(rightLegGroup);
    const rightLegMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.045, 1.05, 14), boneMat);
    rightLegMesh.position.y = -0.52;
    rightLegGroup.add(rightLegMesh);
    const rightFootMesh = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.08, 0.28), jointMat);
    rightFootMesh.position.set(0, -1.05, 0.06);
    rightLegGroup.add(rightFootMesh);

    // MODO 2: PISTONES INTERNOS DENTRO DEL ROBOT (Para Robótica / PLC)
    const internalPistonsGroup = new THREE.Group();
    pelvisGroup.add(internalPistonsGroup);

    const intPistonLeftLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.65, 12),
      internalPistonMat
    );
    intPistonLeftLeg.position.set(-0.15, -0.45, 0.08);
    internalPistonsGroup.add(intPistonLeftLeg);

    const intPistonRightLeg = new THREE.Mesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.65, 12),
      internalPistonMat
    );
    intPistonRightLeg.position.set(0.15, -0.45, 0.08);
    internalPistonsGroup.add(intPistonRightLeg);

    const intPistonSpine = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.07, 0.55, 12),
      internalPistonMat
    );
    intPistonSpine.position.set(0, 0.35, -0.09);
    internalPistonsGroup.add(intPistonSpine);

    // MODO 1: CAJA EXTERNA DE PISTONES HOLOGRÁFICOS (La información mueve y presiona desde afuera)
    const externalBoxGroup = new THREE.Group();
    npcRootGroup.add(externalBoxGroup);

    const cageBoxGeo = new THREE.BoxGeometry(1.15, 2.45, 0.95);
    const cageEdges = new THREE.EdgesGeometry(cageBoxGeo);
    const cageWire = new THREE.LineSegments(
      cageEdges,
      new THREE.LineBasicMaterial({ color: 0x22d3ee, transparent: true, opacity: 0.75 })
    );
    cageWire.position.set(0, 1.25, 0);
    externalBoxGroup.add(cageWire);

    // 4 Pistones Externos en las Paredes del Cubo (Izquierdo, Derecho, Superior, Frontal)
    const extPistonMat = new THREE.MeshStandardMaterial({
      color: 0x22d3ee,
      emissive: 0x0891b2,
      emissiveIntensity: 0.55,
      metalness: 0.7,
      roughness: 0.2,
    });
    const extPistonRightLimpMat = new THREE.MeshStandardMaterial({
      color: 0xf43f5e,
      emissive: 0xe11d48,
      emissiveIntensity: 0.75,
    });

    const extPistonLeft = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.42, 14), extPistonMat);
    extPistonLeft.rotation.z = Math.PI / 2;
    extPistonLeft.position.set(-0.55, 1.15, 0);
    externalBoxGroup.add(extPistonLeft);

    const extPistonRight = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, 0.42, 14),
      extPistonRightLimpMat
    );
    extPistonRight.rotation.z = Math.PI / 2;
    extPistonRight.position.set(0.55, 1.15, 0);
    externalBoxGroup.add(extPistonRight);

    const extPistonTop = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.38, 14), extPistonMat);
    extPistonTop.position.set(0, 2.35, 0);
    externalBoxGroup.add(extPistonTop);

    // Línea de "La Posta" conectando el Servomotor de la Rueda con la Grilla del NPC
    const batonBridgeMat = new THREE.MeshStandardMaterial({
      color: 0x10b981,
      emissive: 0x059669,
      emissiveIntensity: 0.6,
    });
    const batonBridgeBar = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.05, 0.08), batonBridgeMat);
    batonBridgeBar.position.set(-1.35, 0.12, 0.3);
    scene.add(batonBridgeBar);

    let reqId: number;
    const animate = () => {
      reqId = requestAnimationFrame(animate);

      const odo = odometerRef.current;
      const targetWheelRad = -(odo.wheelAngleDegrees * Math.PI) / 180;
      rotatingWheelGroup.rotation.z += (targetWheelRad - rotatingWheelGroup.rotation.z) * 0.22;

      // Émbolos laterales reflejan las esquinas Pos 3 (sube) y Pos 5 (baja) que suman 8
      const targetLeftY = 1.6 + (odo.leftCornerAdvance / 8) * 0.85;
      const targetRightY = 1.6 + (odo.rightCornerRetreat / 8) * 0.85;
      leftTorquePiston.position.y += (targetLeftY - leftTorquePiston.position.y) * 0.2;
      rightTorquePiston.position.y += (targetRightY - rightTorquePiston.position.y) * 0.2;

      // Visibilidad Caja Externa vs Pistones Internos
      const isExtBox = rigModeRef.current === 'EXTERNAL_HOLOGRAM_BOX';
      externalBoxGroup.visible = isExtBox;
      internalPistonsGroup.visible = !isExtBox;

      // Posición X del NPC en la Grilla (Casillas 0..9)
      const currCell = npcCellRef.current;
      const targetNpcX = -0.2 + currCell * 0.48;
      npcRootGroup.position.x += (targetNpcX - npcRootGroup.position.x) * 0.22;

      // Colorear casillas A, B y Condición C
      const cellA = gridStartARef.current;
      const cellB = gridEndBRef.current;
      const cellC = conditionCellCRef.current;
      const condType = conditionTypeRef.current;

      gridCellMeshes.forEach((mesh, idx) => {
        const mat = mesh.material as THREE.MeshStandardMaterial;
        if (idx === cellA) {
          mat.color.setHex(0x06b6d4);
          mat.emissive.setHex(0x0891b2);
        } else if (idx === cellB) {
          mat.color.setHex(0x10b981);
          mat.emissive.setHex(0x059669);
        } else if (idx === cellC && condType !== 'NONE') {
          mat.color.setHex(0xf43f5e);
          mat.emissive.setHex(0xe11d48);
        } else {
          mat.color.setHex(0x0f172a);
          mat.emissive.setHex(0x082f49);
        }
      });

      // Cinemática del NPC: Caminata normal vs Cojera por Caja Externa vs Freno Campo 15 con Relevo de Posta
      const phase = npcWalkPhaseRef.current * 0.45;
      const walking = isNpcWalkingRef.current;
      const inRelayZone = activeBatonStageRef.current === 3 && condType !== 'NONE';

      if (walking) {
        const swing = Math.sin(phase) * 0.55;
        if (inRelayZone && condType === 'EXTERNAL_LIMP_PRESSURE') {
          // La Caja Externa presiona el lado derecho: la pierna derecha queda restringida y la cadera cojea
          leftLegGroup.rotation.x = swing * 1.15;
          rightLegGroup.rotation.x = -swing * 0.25; // Rango restringido por presión externa
          pelvisGroup.position.y = 1.08 + Math.abs(Math.sin(phase)) * 0.08;
          pelvisGroup.rotation.z = -0.16; // Inclinación de cojera sostenida desde afuera
          extPistonRight.position.x = 0.34; // El pistón externo derecho presiona hacia adentro
          extPistonTop.position.y = 2.18;
        } else if (inRelayZone && condType === 'FIELD_15_OBSTACLE') {
          // En Campo 15 el pie derecho frena su avance y le pasa la posta al giro de torso y brazo izquierdo
          leftLegGroup.rotation.x = swing * 0.9;
          rightLegGroup.rotation.x = 0.15; // Frenado en Campo 15 sin romperse
          leftArmGroup.rotation.x = -swing * 1.25; // El brazo opuesto toma la posta con mayor amplitud
          rightArmGroup.rotation.x = swing * 0.4;
          pelvisGroup.rotation.z = 0;
          torsoGroup.rotation.y = 0.35;
        } else {
          // Caminata equilibrada impulsada por pistones
          leftLegGroup.rotation.x = swing;
          rightLegGroup.rotation.x = -swing;
          leftArmGroup.rotation.x = -swing * 0.75;
          rightArmGroup.rotation.x = swing * 0.75;
          pelvisGroup.position.y = 1.15 + Math.abs(Math.cos(phase)) * 0.04;
          pelvisGroup.rotation.z = 0;
          torsoGroup.rotation.y = 0;
          extPistonRight.position.x = 0.55;
          extPistonTop.position.y = 2.35;
        }
      } else {
        leftLegGroup.rotation.x *= 0.85;
        rightLegGroup.rotation.x *= 0.85;
        leftArmGroup.rotation.x *= 0.85;
        rightArmGroup.rotation.x *= 0.85;
      }

      // Actualizar pistones internos según el ángulo de las piernas
      intPistonLeftLeg.rotation.x = leftLegGroup.rotation.x;
      intPistonRightLeg.rotation.x = rightLegGroup.rotation.x;

      controls.update();
      renderer.render(scene, camera);
    };
    animate();

    const onResize = () => {
      if (!mount) return;
      const w = mount.clientWidth || 980;
      const h = mount.clientHeight || 720;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', onResize);

    return () => {
      cancelAnimationFrame(reqId);
      window.removeEventListener('resize', onResize);
      renderer.dispose();
    };
  }, []);

  // Actualizar textura en la Rueda cuando el usuario selecciona una pieza del Holograma 3D o sube una foto
  useEffect(() => {
    const disc = wheelTextureMeshRef.current;
    if (!disc) return;

    if (activePiece.imageSrc) {
      const loader = new THREE.TextureLoader();
      loader.load(
        activePiece.imageSrc,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          const mat = disc.material as THREE.MeshBasicMaterial;
          mat.map = tex;
          mat.needsUpdate = true;
          disc.visible = true;
        },
        undefined,
        () => {
          disc.visible = false;
        }
      );
    } else {
      disc.visible = false;
    }
  }, [activePiece]);

  return (
    <div className="space-y-3 font-mono text-xs">
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleImageUpload}
        className="hidden"
      />

      {/* CONTENEDOR MAESTRO ÚNICO (SOPORTA PANTALLA COMPLETA CON TODOS LOS MENÚS ADENTRO) */}
      <div
        ref={masterContainerRef}
        className={`bg-[#020614] overflow-hidden shadow-2xl transition-all ${
          isFullScreen
            ? 'fixed inset-0 w-screen h-screen z-[9999] rounded-none border-0'
            : 'relative h-[870px] w-full rounded-2xl border border-cyan-500/40'
        }`}
      >
        {/* 1. LIENZO THREE.JS DE FONDO */}
        <div
          ref={mountRef}
          className="absolute inset-0 w-full h-full z-0 cursor-grab active:cursor-grabbing"
        />

        {statusToast && (
          <div className="absolute top-20 left-6 z-50 bg-emerald-950/95 border border-emerald-400 text-emerald-100 px-4 py-2 rounded-xl text-xs font-mono flex items-center gap-2 shadow-2xl max-w-xl">
            <Sparkles className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>{statusToast}</span>
          </div>
        )}

        {/* 2. BARRA SUPERIOR: BANDEJA DE PIEZAS DEL HOLOGRAMA 3D + PEDAL DEL SERVOMOTOR 11 + MODO PISTONES NPC */}
        {!isMenusHidden && (
          <div
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-2.5 left-2.5 right-[365px] z-30 bg-slate-950/92 backdrop-blur-md border border-cyan-500/45 rounded-xl p-2.5 shadow-2xl space-y-2"
          >
            {/* Fila 1: Bandeja de Piezas Traídas desde el Holograma 3D */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="px-2 py-1 rounded-lg bg-cyan-950 border border-cyan-400/60 text-cyan-200 font-black text-[11px] flex items-center gap-1">
                  <Cog className="w-3.5 h-3.5 text-cyan-300" />
                  <span>1. PIEZA EN EL EJE DEL SERVOMOTOR:</span>
                </span>

                {workshopPieces.map((piece) => (
                  <button
                    key={piece.id}
                    onClick={() => setSelectedPieceId(piece.id)}
                    className={`px-2.5 py-1 rounded-lg border font-bold text-[10px] cursor-pointer transition-all ${
                      selectedPieceId === piece.id
                        ? 'bg-cyan-400 text-slate-950 border-white font-black shadow-[0_0_12px_rgba(34,211,238,0.5)]'
                        : 'bg-slate-900 hover:bg-slate-800 text-slate-200 border-slate-700'
                    }`}
                  >
                    {piece.name}
                  </button>
                ))}

                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="px-2.5 py-1 rounded-lg bg-emerald-950 hover:bg-emerald-900 border border-emerald-400/60 text-emerald-200 font-bold text-[10px] flex items-center gap-1 cursor-pointer"
                  title="Subir imagen de rueda o pieza directamente al eje del servomotor"
                >
                  <Upload className="w-3 h-3" />
                  <span>+ Subir Imagen / Rueda</span>
                </button>

                <button
                  onClick={refreshStoredActors}
                  className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 text-[10px] cursor-pointer"
                  title="Recargar piezas guardadas desde la pestaña 1 (Holograma 3D)"
                >
                  🔄 Traer de Holograma 3D
                </button>
              </div>

              <div className="flex items-center gap-1.5">
                <button
                  onClick={() => setIsMenusHidden(true)}
                  className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 font-bold text-[10px] cursor-pointer"
                >
                  👁️ Ocultar Paneles
                </button>
                <button
                  onClick={toggleFullScreen}
                  className={`px-2.5 py-1 rounded-lg border font-black text-[10px] flex items-center gap-1 cursor-pointer ${
                    isFullScreen
                      ? 'bg-amber-400 text-slate-950 border-white'
                      : 'bg-cyan-950 text-cyan-200 border-cyan-400/60'
                  }`}
                >
                  {isFullScreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  <span>{isFullScreen ? 'Salir ⛶' : '⛶ Fullscreen'}</span>
                </button>
              </div>
            </div>

            {/* Fila 2: Pedal Acelerador (+1), Roce Automático y Selector Caja Externa vs Pistones Internos */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  onClick={() => {
                    setIsFrictionActive(false);
                    setPedalN((prev) => prev + 1);
                  }}
                  className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 border border-white font-black text-[11px] cursor-pointer shadow-[0_0_12px_rgba(251,191,36,0.4)]"
                >
                  🦶 PEDAL ACELERADOR (+1 Unidad ➔ n = {pedalN})
                </button>

                <button
                  onClick={() => {
                    const next = !isThrottleHeld;
                    setIsThrottleHeld(next);
                    if (next) setIsFrictionActive(false);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg border font-black text-[10px] flex items-center gap-1 cursor-pointer ${
                    isThrottleHeld
                      ? 'bg-rose-500 text-white border-white'
                      : 'bg-slate-900 hover:bg-slate-800 text-emerald-300 border-emerald-500/40'
                  }`}
                >
                  {isThrottleHeld ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isThrottleHeld ? 'Soltar Acelerador' : 'Giro Continuo'}</span>
                </button>

                <button
                  onClick={() => {
                    setIsThrottleHeld(false);
                    setIsAutoTargetRunning(false);
                    setIsFrictionActive(true);
                  }}
                  className={`px-2.5 py-1.5 rounded-lg border font-bold text-[10px] cursor-pointer ${
                    isFrictionActive
                      ? 'bg-orange-400 text-slate-950 border-white font-black'
                      : 'bg-slate-900 hover:bg-slate-800 text-orange-200 border-orange-500/40'
                  }`}
                  title="Frenar de unidad en unidad por física de roce hasta detenerse en el inicio de la vuelta"
                >
                  🛞 Aplicar Roce (-1/u)
                </button>

                <button
                  onClick={() => {
                    setIsThrottleHeld(false);
                    setIsAutoTargetRunning(false);
                    setIsFrictionActive(false);
                    setPedalN(1);
                    setActiveBatonStage(1);
                    setNpcCurrentCell(gridStartA);
                    setIsNpcWalking(false);
                  }}
                  className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-[10px] flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              {/* Selector de Arquitectura del NPC: Caja Externa (Videojuegos/Holografía) vs Pistones Internos (Robótica/PLC) */}
              <div className="flex items-center gap-1.5">
                <button
                  onClick={() =>
                    setRigMode((prev) =>
                      prev === 'EXTERNAL_HOLOGRAM_BOX' ? 'INTERNAL_ROBOT_PISTONS' : 'EXTERNAL_HOLOGRAM_BOX'
                    )
                  }
                  className={`px-3 py-1.5 rounded-lg border font-black text-[10px] flex items-center gap-1.5 cursor-pointer transition-all ${
                    rigMode === 'EXTERNAL_HOLOGRAM_BOX'
                      ? 'bg-cyan-400 text-slate-950 border-white shadow-[0_0_12px_rgba(34,211,238,0.45)]'
                      : 'bg-amber-400 text-slate-950 border-white shadow-[0_0_12px_rgba(251,191,36,0.45)]'
                  }`}
                >
                  <Box className="w-3.5 h-3.5" />
                  <span>
                    {rigMode === 'EXTERNAL_HOLOGRAM_BOX'
                      ? '📦 Modo Juego/Holografía: Caja Externa de Pistones'
                      : '🔩 Modo Robótica/PLC: Pistones Internos en Esqueleto'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}

        {isMenusHidden && (
          <div className="absolute top-3 right-3 z-50">
            <button
              onClick={() => setIsMenusHidden(false)}
              className="px-3 py-1.5 rounded-xl bg-slate-950/90 border border-amber-400 text-amber-300 font-black text-xs flex items-center gap-1.5 cursor-pointer shadow-2xl"
            >
              <EyeOff className="w-4 h-4" />
              <span>Mostrar Paneles</span>
            </button>
          </div>
        )}

        {/* 3. COLUMNA VERTICAL DERECHA: ODÓMETRO, PARADA EXACTA, ESCALERA DE LA POSTA (PLC) Y LUPA MATEMÁTICA */}
        {!isMenusHidden && (
          <div
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute top-2.5 bottom-2.5 right-2.5 w-[352px] z-40 bg-slate-950/94 backdrop-blur-md border border-cyan-500/45 rounded-2xl p-3 shadow-2xl flex flex-col justify-between overflow-y-auto space-y-2.5"
          >
            <div className="space-y-2.5">
              {/* Bloque 1: Odómetro en 1 Solo Cálculo y Programador de Parada Exacta */}
              <div className="p-2.5 rounded-xl bg-slate-900/95 border border-amber-500/45 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-amber-300 font-black text-xs flex items-center gap-1.5">
                    <Gauge className="w-4 h-4 text-amber-400" />
                    <span>ODÓMETRO Y PARADA EXACTA (0..8)</span>
                  </span>
                  <span className="px-1.5 py-0.5 rounded bg-amber-950 border border-amber-400/50 text-amber-200 text-[9px] font-bold">
                    {odometer.wheelAngleDegrees}°
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-1.5 text-center">
                  <div className="p-2 rounded-lg bg-slate-950 border border-cyan-500/40">
                    <div className="text-[9px] text-slate-400">CONTADOR DE VUELTAS</div>
                    <div className="text-lg font-black text-cyan-300">{odometer.completedTurns}</div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-950 border border-amber-500/40">
                    <div className="text-[9px] text-slate-400">POSICIÓN DIENTE (0 a 8)</div>
                    <div className="text-lg font-black text-amber-300">{odometer.toothPosition0to8}</div>
                  </div>
                </div>

                {/* Selector de Meta para el Estudiante: En qué vuelta y en qué posición (0..8) detenerse y pasar la Posta */}
                <div className="p-2 rounded-lg bg-slate-950/90 border border-slate-800 space-y-1.5">
                  <div className="text-[10px] font-black text-emerald-300">
                    🎯 PROGRAMAR PARADA Y PASAR LA POSTA:
                  </div>
                  <div className="flex items-center justify-between gap-2 text-[10px]">
                    <label className="flex items-center gap-1 text-slate-300">
                      <span>Vueltas:</span>
                      <select
                        value={targetStopTurns}
                        onChange={(e) => setTargetStopTurns(Number(e.target.value))}
                        className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-amber-300 font-black"
                      >
                        {[0, 1, 2, 3, 4, 5].map((v) => (
                          <option key={v} value={v}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="flex items-center gap-1 text-slate-300">
                      <span>Frenar en Diente:</span>
                      <select
                        value={targetStopTooth}
                        onChange={(e) => setTargetStopTooth(Number(e.target.value))}
                        className="bg-slate-900 border border-slate-700 rounded px-1.5 py-0.5 text-cyan-300 font-black"
                      >
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8].map((d) => (
                          <option key={d} value={d}>
                            Pos {d} ({d * 40}°)
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <button
                    onClick={() => {
                      setIsThrottleHeld(false);
                      setIsFrictionActive(false);
                      setPedalN(1);
                      setActiveBatonStage(1);
                      setIsNpcWalking(false);
                      setNpcCurrentCell(gridStartA);
                      setIsAutoTargetRunning(true);
                    }}
                    className="w-full py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-black text-[11px] flex items-center justify-center gap-1.5 cursor-pointer shadow"
                  >
                    <Play className="w-3.5 h-3.5" />
                    <span>
                      Ejecutar: Girar a Vuelta {targetStopTurns}, Diente {targetStopTooth} ➔ Pasar Posta
                    </span>
                  </button>
                </div>
              </div>

              {/* Bloque 2: Escalera de Relevo de "La Posta" (Nodos Materia, Espacio y Tiempo para PLC) */}
              <div className="p-2.5 rounded-xl bg-slate-900/95 border border-cyan-500/40 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black text-cyan-300 flex items-center gap-1">
                    <Flag className="w-3.5 h-3.5 text-cyan-400" />
                    <span>CARRERA DE POSTA (SIN ERROR DE COLA):</span>
                  </span>
                  <span className="text-[9px] text-slate-400">3 Nodos: Materia · Espacio · Tiempo</span>
                </div>

                <div className="space-y-1.5">
                  {relaySteps.map((step) => {
                    const isAct = step.status === 'ACTIVE';
                    const isDone = step.status === 'COMPLETED_PASSED';
                    return (
                      <div
                        key={step.id}
                        className={`p-2 rounded-lg border transition-all ${
                          isAct
                            ? 'bg-emerald-950/85 border-emerald-400 text-emerald-100 shadow-[0_0_12px_rgba(16,185,129,0.3)]'
                            : isDone
                            ? 'bg-slate-950/80 border-cyan-500/40 text-cyan-200'
                            : 'bg-slate-950/60 border-slate-800 text-slate-400'
                        }`}
                      >
                        <div className="flex items-center justify-between text-[10px] font-black">
                          <span>
                            {step.order}. {step.materiaNode}
                          </span>
                          <span
                            className={`px-1.5 py-0.5 rounded text-[8px] ${
                              isAct
                                ? 'bg-emerald-400 text-slate-950'
                                : isDone
                                ? 'bg-cyan-900 text-cyan-200'
                                : 'bg-slate-800 text-slate-400'
                            }`}
                          >
                            {isAct ? '🏃 TIENE LA POSTA' : isDone ? '✓ POSTA ENTREGADA' : 'EN ESPERA'}
                          </span>
                        </div>
                        <div className="text-[9px] mt-0.5 flex items-center gap-1 font-bold text-amber-200">
                          <span>{step.espacioOriginA}</span>
                          <ArrowRight className="w-3 h-3" />
                          <span>{step.espacioTargetB}</span>
                        </div>
                        <div className="text-[9px] opacity-90 mt-0.5">{step.tiempoRule}</div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Bloque 3: Selector de Microchip Contextual (11, 9, 137), Pines de Salida y Descarga Hardware */}
              <div className="p-2.5 rounded-xl bg-slate-900/95 border border-purple-500/45 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-black text-purple-300 flex items-center gap-1">
                    <Cpu className="w-3.5 h-3.5 text-purple-400" />
                    <span>MICROCHIP EN PLACA (PINES POSICIONALES):</span>
                  </span>
                  <button
                    onClick={() => setShowMathAudit(!showMathAudit)}
                    className="text-[9px] px-1.5 py-0.5 rounded bg-slate-800 text-slate-300 cursor-pointer"
                  >
                    {showMathAudit ? 'Ocultar Pines' : 'Ver Pines'}
                  </button>
                </div>

                {/* Botones para elegir el Microchip Contextual */}
                <div className="grid grid-cols-3 gap-1">
                  {[
                    { id: 11 as const, label: 'Chip 11 (Servo)', sub: 'Torque 8 · Eje 9' },
                    { id: 9 as const, label: 'Chip 9 (Pistón)', sub: 'Simétrico 99' },
                    { id: 137 as const, label: 'Chip 137 (CPU)', sub: '4 Pistones · ×19' },
                  ].map((ch) => (
                    <button
                      key={ch.id}
                      onClick={() => setSelectedMicrochip(ch.id)}
                      className={`p-1.5 rounded-lg border text-left cursor-pointer transition-all ${
                        selectedMicrochip === ch.id
                          ? 'bg-purple-400 text-slate-950 border-white font-black shadow'
                          : 'bg-slate-950 text-purple-200 border-slate-800 hover:bg-slate-800'
                      }`}
                    >
                      <div className="text-[10px] font-black">{ch.label}</div>
                      <div className={`text-[8px] ${selectedMicrochip === ch.id ? 'text-slate-900 font-bold' : 'text-slate-400'}`}>
                        {ch.sub}
                      </div>
                    </button>
                  ))}
                </div>

                {showMathAudit && (
                  <div className="space-y-1.5 text-[10px]">
                    {selectedMicrochip === 137 ? (
                      <div className="space-y-1">
                        <div className="text-[9px] text-amber-300 font-bold">
                          Pines Simultáneos Chip 137 (Pulso Pentada n = {chip137Pins.c5}):
                        </div>
                        <div className="grid grid-cols-2 gap-1 text-[9px]">
                          <div className="p-1 rounded bg-slate-950 border border-cyan-500/40">
                            <span className="text-slate-400 block">Pin 7-8 (Pistón 1):</span>
                            <span className="text-cyan-300 font-black">{chip137Pins.piston1Advance} (Avance +1)</span>
                          </div>
                          <div className="p-1 rounded bg-slate-950 border border-rose-500/40">
                            <span className="text-slate-400 block">Pin 9-12 (Pistón 2):</span>
                            <span className="text-rose-300 font-black">{chip137Pins.piston2Retreat} (Retroceso -1)</span>
                          </div>
                          <div className="p-1 rounded bg-slate-950 border border-amber-500/40">
                            <span className="text-slate-400 block">Pin 13-16 (Pistón 3):</span>
                            <span className="text-amber-300 font-black">{chip137Pins.piston3Torsion} (Par = 10)</span>
                          </div>
                          <div className="p-1 rounded bg-slate-950 border border-emerald-500/40">
                            <span className="text-slate-400 block">Pin 17-20 (Pistón 4):</span>
                            <span className="text-emerald-300 font-black">{chip137Pins.piston4Step19} (19 × {chip137Pins.c5})</span>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <>
                        <div className="p-1.5 rounded bg-slate-950 border border-slate-800 flex justify-between">
                          <span className="text-slate-400">Pulso n = {odometer.n}:</span>
                          <span className="font-black text-amber-300">{odometer.quotientFormatted}</span>
                        </div>
                        <div className="grid grid-cols-3 gap-1 text-center">
                          <div className="p-1 rounded bg-slate-950 border border-cyan-500/40">
                            <div className="text-[8px] text-cyan-300">Pin Avance (+1)</div>
                            <div className="text-xs font-black text-white">{odometer.leftCornerAdvance}</div>
                          </div>
                          <div className="p-1 rounded bg-slate-950 border border-amber-400">
                            <div className="text-[8px] text-amber-300">Pin Eje Fijo</div>
                            <div className="text-xs font-black text-amber-300">
                              {selectedMicrochip === 9 ? 99 : odometer.centerPivotNine}
                            </div>
                          </div>
                          <div className="p-1 rounded bg-slate-950 border border-rose-500/40">
                            <div className="text-[8px] text-rose-300">Pin Retorno (-1)</div>
                            <div className="text-xs font-black text-white">
                              {selectedMicrochip === 9 ? 9 - odometer.leftCornerAdvance : odometer.rightCornerRetreat}
                            </div>
                          </div>
                        </div>
                      </>
                    )}

                    {/* Métrica Comercial 1600:1 y Exportación Directa a Hardware */}
                    <div className="p-1.5 rounded bg-emerald-950/60 border border-emerald-500/40 flex items-center justify-between text-[9px]">
                      <span className="text-emerald-200">Peso 15 Articulaciones (9B):</span>
                      <span className="font-black text-emerald-300">135 Bytes vs 216 KB (1600:1)</span>
                    </div>

                    <div className="grid grid-cols-2 gap-1.5 pt-0.5">
                      <button
                        onClick={handleDownloadArduinoSketch}
                        className="py-1.5 px-2 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black text-[9px] cursor-pointer shadow text-center"
                      >
                        ⬇️ Exportar Arduino (.INO)
                      </button>
                      <button
                        onClick={handleDownloadC99AndVerilog}
                        className="py-1.5 px-2 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 font-black text-[9px] cursor-pointer shadow text-center"
                      >
                        ⬇️ Driver C99 + FPGA (.C)
                      </button>
                    </div>
                    <div className="pt-0.5">
                      <button
                        onClick={() => triggerEnterpriseReportDownload('es', 'html')}
                        className="w-full py-1.5 px-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-[9px] cursor-pointer shadow text-center"
                      >
                        📄 Descargar Dossier Eywa 1412 + NDA (.HTML/PDF)
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 4. BARRA INFERIOR: GRILLA ESPACIAL (PUNTO A -> PUNTO B) Y CONDICIÓN DE RELEVO / COJERA / CAMPO 15 */}
        {!isMenusHidden && (
          <div
            onClick={(e) => e.stopPropagation()}
            onPointerDown={(e) => e.stopPropagation()}
            className="absolute bottom-2.5 left-2.5 right-[365px] z-30 bg-slate-950/92 backdrop-blur-md border border-cyan-500/45 rounded-xl px-3 py-2 shadow-xl flex flex-wrap items-center justify-between gap-2"
          >
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[10px] font-black text-cyan-300 flex items-center gap-1">
                <Footprints className="w-3.5 h-3.5 text-cyan-400" />
                <span>GRILLA NPC (MOVER DE A ➔ B):</span>
              </span>

              <label className="flex items-center gap-1 text-[10px] text-slate-300">
                <span>Nodo A:</span>
                <select
                  value={gridStartA}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    setGridStartA(val);
                    setNpcCurrentCell(val);
                  }}
                  className="bg-slate-900 border border-cyan-500/50 rounded px-1.5 py-0.5 text-cyan-300 font-black"
                >
                  {[0, 1, 2, 3, 4].map((c) => (
                    <option key={c} value={c}>
                      Casilla {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-1 text-[10px] text-slate-300">
                <span>Nodo B:</span>
                <select
                  value={gridEndB}
                  onChange={(e) => setGridEndB(Number(e.target.value))}
                  className="bg-slate-900 border border-emerald-500/50 rounded px-1.5 py-0.5 text-emerald-300 font-black"
                >
                  {[5, 6, 7, 8, 9].map((c) => (
                    <option key={c} value={c}>
                      Casilla {c}
                    </option>
                  ))}
                </select>
              </label>

              <label className="flex items-center gap-1 text-[10px] text-rose-300">
                <span>Condición en Casilla {conditionCellC}:</span>
                <select
                  value={conditionType}
                  onChange={(e) =>
                    setConditionType(
                      e.target.value as 'NONE' | 'EXTERNAL_LIMP_PRESSURE' | 'FIELD_15_OBSTACLE'
                    )
                  }
                  className="bg-slate-900 border border-rose-500/50 rounded px-1.5 py-0.5 text-rose-200 font-bold"
                >
                  <option value="EXTERNAL_LIMP_PRESSURE">
                    📦 Presión Caja Externa (Cojera Adaptativa)
                  </option>
                  <option value="FIELD_15_OBSTACLE">
                    🛑 Tope Campo 15 (Pasa Posta al Miembro Opuesto)
                  </option>
                  <option value="NONE">Sin Restricción (Paso Libre)</option>
                </select>
              </label>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={() => {
                  setNpcCurrentCell(gridStartA);
                  setActiveBatonStage(2);
                  setIsNpcWalking(true);
                }}
                className="px-3 py-1 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 border border-white font-black text-[10px] cursor-pointer shadow"
              >
                🚶 Probar Caminata A ➔ B Ahora
              </button>

              {onNavigateToPhoto3D && (
                <button
                  onClick={onNavigateToPhoto3D}
                  className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/40 text-cyan-200 font-bold text-[10px] cursor-pointer"
                >
                  🔮 Ir a Holograma 3D
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
