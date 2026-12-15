/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ESPEJO BIT A BIT EN TYPESCRIPT DE luct_ports.h / luct_ports.c
 * Opera exclusivamente sobre luct_c99_red_mirror.ts (réplica 1:1 de luct_automata.c)
 * sin exponer la matriz interna 12x9 al usuario operativo.
 *
 * Calibración CV3 (Opción A):
 *  - LUCT_PORT_PESO_BIT = 6 (9 bits = 54 umbral F6, 15 bits = 90 -> 63 salida).
 *  - Matriz de calibración determinista (0, 6, 9, 15 bits) y controles CN1..CN4.
 */

import {
  LUCT_UMBRAL_POLO,
  LUCT_TECHO_F6,
  LUCT_NUCLEO_F6,
  LUCT_UMBRAL_REPOSO,
  LuctRed,
  luctAduanaEvaluar,
  luctConfigDefault,
  luctContenedorCruz20b,
  luctContenedorInit,
  luctContenedorInyectarC5,
  luctContenedorMasaTotal,
  luctContenedorStep,
  luctContenedorSumaFila,
  luctRedConectar,
  luctRedInit,
  luctRedInyectar,
  luctRedMasaTotal,
  luctRedStep,
} from './luct_c99_red_mirror';
import {
  PesoPorBitCal,
  buildGrid5x3WithBits,
  createDefaultFichaPuenteCV3,
  evaluarGrillaDual,
  evaluarLecturaSombraRgbBn,
  type RgbPixelInput,
} from './luct_dual_grid_bridge';
import { SELLO_AGUA_5X3, SELLO_COMIDA_5X3 } from './luct_food_gep_sync';

export { LUCT_TECHO_F6 };
export const LUCT_PORT_PESO_BIT = 6;
export const LUCT_PORT_PESO_BIT_ALT = 9;
export const LUCT_PORT_SUBTICKS = 4;
export const LUCT_PORT_TOL_ARMONICA = 0;

/**
 * Bandera booleana de auditoría temporal (§7).
 * Cambiar a `false` antes de liberar la vista pública sin descargas de auditoría.
 */
export const MODO_AUDITORIA_VISIBLE = true;

export const FROZEN_AUTOMATA_H_SHA256 =
  '3244d5243b4987de6ce6bd952eee2fb9861520a20280b29d7c66d224a22de4fd';
export const FROZEN_AUTOMATA_C_SHA256 =
  'fe35ea59d73769aa1ae4fc037b5d9b0334f42f0168f0e63d661183a912e3c684';

export const CANAL_OJO_IZQ = 0 as const;
export const CANAL_OJO_DER = 1 as const;
export const CANAL_TACTO_BUMPER = 2 as const;
export const CANAL_BRECHA_TAMANO = 3 as const;
export const CANAL_CAP_IZQ = 4 as const;
export const CANAL_CAP_DER = 5 as const;
export const CANAL_OLFATO_IZQ = 6 as const;
export const CANAL_OLFATO_DER = 7 as const;
export type LuctCanalEntrada =
  | typeof CANAL_OJO_IZQ
  | typeof CANAL_OJO_DER
  | typeof CANAL_TACTO_BUMPER
  | typeof CANAL_BRECHA_TAMANO
  | typeof CANAL_CAP_IZQ
  | typeof CANAL_CAP_DER
  | typeof CANAL_OLFATO_IZQ
  | typeof CANAL_OLFATO_DER;

export const ESTOMAGO_INICIAL_MASA = 42;
export const RESERVA_INICIAL_MASA = 66;
export const ESTOMAGO_MAX_MASA = 108;
export const ESTOMAGO_REANIMAR_MASA = 54;
export const ESTOMAGO_UMBRAL_HAMBRE = 48;
export const ESTOMAGO_UMBRAL_SACIEDAD = 90;
export const AGUA_INICIAL_MASA = 66;
export const RESERVA_AGUA_INICIAL_MASA = 42;
export const AGUA_MAX_MASA = 108;
export const AGUA_UMBRAL_SED = 48;
export const AGUA_UMBRAL_SACIEDAD = 90;
export type MetabolicMultiplier = 1 | 2 | 4;

export const LUCT_VALVE_CEILING = 63; // 7 × 9
export const LUCT_CAMPO_15 = 15; // 8² − 7² = 4² − 1
export const LUCT_ATTRACTOR_535_FP2 = 107; // 53,5 en punto fijo ×2 (entre 53*2 y 54*2)
export const LUCT_RESIDUE_MOD9 = 9; // Residuo ineliminable 1/9 anti-estasis

export const BIT_PULSE_FLOW_OPEN = 0xff as const;
export const BIT_PULSE_FLOW_CLOSED = 0x00 as const;
export const CARDIAC_CYCLE_MOD7 = 7;
export const ESTOMAGO_UMBRAL_FATIGA_CRITICA = 18; // 108 / 6 = 18 (recorte a Marcha 1)

export const UMBRAL_FOCO_BITS = 6; // >= 6 de 15 celdas en 5×3 (40% de ventana 30×18 cm)
export const UMBRAL_SOLAPE_MIN = 3; // >= 3 celdas simultáneas solapadas entre OJO_IZQ y OJO_DER

export type ObjetoCruzadoKind =
  | 'NINGUNO'
  | 'MURO'
  | 'SOMBRA'
  | 'COMIDA_5X3'
  | 'AGUA_SELLO_5X3';

export interface Foco3DState {
  enFoco: boolean;
  activosL: number;
  activosR: number;
  activosConjuntos: number;
  solapamientoLR: number;
  cxL: number; // Escala entera ×10 (0..40) solo cuando enFoco === true
  cxR: number; // Escala entera ×10 (0..40) solo cuando enFoco === true
  dispLR: number; // cxL - cxR con signo (0 cuando !enFoco)
  dispBinocular: number; // |dispLR| (0 cuando !enFoco)
  deltaArea: number; // activosL - activosR (0 cuando !enFoco)
  hamLR: number; // popcount15(L ^ R) (0 cuando !enFoco)
  u0Activo: boolean; // Fila superior u=0 ocupada (> 18 cm)
}

export interface FirmaCruzada3D {
  adnVista: number; // 20 bits (0x00000..0xFFFFF)
  adnNucleo: number; // 20 bits (0x00000..0xFFFFF)
  dispBinocular: number; // |cxL - cxR| en foco (profundidad)
  dispLR: number; // cxL - cxR con signo
  enFoco3D: boolean; // true si activosConjuntos >= 6 && solapamientoLR >= 3
  objetoCruzado: ObjetoCruzadoKind;
  puedeAbsorber: boolean; // true solo si necesidad activa coincide con el objeto en foco
  necesidadActiva: 'NINGUNA' | 'COMIDA' | 'AGUA';
  distanciaSelloComida: number;
  distanciaSelloAgua: number;
  /** Bits activos en el cruce espacial directo C = (V_L | V_R) & N (0..15) */
  crossBits?: number;
  /** Bits activos en el cruce binocular estricto V_L & V_R & N (0..15) */
  crossBinocularBits?: number;
  /** Topología mínima del parche 2D: 1 = sólido (comida), 0 = transparente al medio (agua), null = sin parche */
  centerSolid?: 0 | 1 | null;
}

export type OverlapRegime15 =
  | 'LIBRE_<1/4'
  | 'ACERCAMIENTO_1/4_3/4'
  | 'FOCO_>=3/4'
  | 'DESCENSO_U2';

export interface ThreeCameraPulseRegulator {
  crossMask15: number; // C = (V_L | V_R) & N (15 bits)
  crossBinocular15: number; // V_L & V_R & N (15 bits)
  crossBits: number; // 0..15
  crossBinocularBits: number; // 0..15
  crossInU2: boolean; // Cruce descendió a fila inferior u=2
  centerSolid: 0 | 1 | null; // 1 = sólido (comida), 0 = transparente al medio (agua)
  crossTopologyKind: 'NINGUNO' | 'SOLIDO_COMIDA' | 'HUECO_AGUA' | 'MURO_2D';
  crossMatchesNeed: boolean;
  crossSteerBias: number; // Dirección por defecto -1..+1 desde el cruce C
  triLoadL: number; // Carga A = 4 × popcount(V_L & TRI_CENTER_MASK_15) (0..36)
  triLoadR: number; // Carga B = 4 × popcount(V_R & TRI_CENTER_MASK_15) (0..36)
  triSolapeBits: number; // Solape V_L & V_R dentro del centro triangular (0..9)
  overlapPct: number; // Porcentaje entero 0..100 para umbrales 1/4 (25%) y 3/4 (75%)
  overlapRegime: OverlapRegime15;
  triTensionTs: number; // T_s(A, B) = floor((A*B)/(A+B)); 0 si falta L o R
  ceiling15: number; // Techo de pulsos Campo 15 por energía (Estómago/108) + necesidad (0..15)
  tensionBrake15: number; // Escalones restados por tensión triangular 1/4 -> 3/4 (0..14)
  u2Brake15: number; // Escalones restados por cruce en u=2 / descenso sobre objetivo (0..15)
  pulseLevel15: number; // Nivel discreto final en Campo 15 (0..15)
  pulseSpeedMps: number; // Desplazamiento discreto: pulseLevel15 × 0,12 m/s (0,00..1,80 m/s)
  u2TargetBrakeActive: boolean; // True cuando frena a <= 0,24 m/s para posarse sin pasarse de largo
}

export type CardiacGearLevel = 0 | 1 | 2 | 3;
export type CardiacGearLabel =
  | 'REPOSO_0'
  | 'PASO_LENTO_1'
  | 'TROTE_2'
  | 'MAXIMO_CAMPO15_3';

export interface BitPulsePacemakerResult {
  pasoActual: number;
  tMod7: number; // 0..6 (0 = pausa obligatoria move_mask = 0x00)
  isRestPhaseMod7: boolean;
  necesidadBit: 0 | 1;
  frontClearBit: 0 | 1;
  hasEnergyBit: 0 | 1;
  flowMask: 0x00 | 0xff; // 0xFF libre con necesidad y energía; 0x00 en colisión/reposo/corte
  moveMask: 0x00 | 0xff; // 0xFF solo cuando flowMask == 0xFF && marcapasosPulso == 1
  marcapasosPulso: 0 | 1;
  marchaSolicitada: CardiacGearLevel;
  techoFatigaMarcha: CardiacGearLevel;
  marcha: CardiacGearLevel;
  marchaLabel: CardiacGearLabel;
  fatigueCapped: boolean;
  blockedFrontRotateOnly: boolean;
  effectiveStepEmitted: 0 | 1;
  pulseLevel15: number; // 0..15 (0 cuando moveMask == 0x00)
  bitPulseSpeedMps: number; // 0,00 m/s en pausa/bloqueo/corte; paso discreto en pulso activo
}

export interface StructuralTensionBoundaryEval {
  occA: number;
  occB: number;
  freeA: number;
  freeB: number;
  tFree: number;
  sOcc: number;
  lhs: number;
  rhs: number;
  gate: 0 | 1;
  inCampo15Band: boolean;
  campo15Margin: number;
}

export interface StructuralTensionValveResult extends StructuralTensionBoundaryEval {
  tIzq: number;
  tDer: number;
  freeIzq: number;
  freeDer: number;
  bestFlankSign: 1 | -1; // +1 = izquierda (C3 libre), -1 = derecha (C6 libre)
  attractor535Fp2: number;
  antiStasis19Active: boolean;
  antiStasisSign: 1 | -1;
  depthOccFront: number; // 0..63 proximidad binocular de vista a distancia
  depthFreeFront: number; // 63 - depthOccFront
  depthTensionTs: number; // floor((depthFreeFront * depthOccFront) / 63) -> pico 15 en 31/32
  depthEquilibriumReached: boolean; // true cuando depthOccFront >= 31 (punto de equilibrio)
  depthSteerSign: -1 | 0 | 1; // +1 = mayor profundidad libre a la izq, -1 = a la der, 0 = equilibrado
}

export const ESTADO_REPOSO = 0 as const;
export const ESTADO_ARMONICO = 1 as const;
export const ESTADO_INARMONICO = 2 as const;
export type LuctEstadoArmonico =
  | typeof ESTADO_REPOSO
  | typeof ESTADO_ARMONICO
  | typeof ESTADO_INARMONICO;

export const ACCION_AVANZAR = 0 as const;
export const ACCION_GIRO_IZQ = 1 as const;
export const ACCION_GIRO_DER = 2 as const;
export const ACCION_FRENAR_ESQUIVAR = 3 as const;
export type LuctAccionMotora =
  | typeof ACCION_AVANZAR
  | typeof ACCION_GIRO_IZQ
  | typeof ACCION_GIRO_DER
  | typeof ACCION_FRENAR_ESQUIVAR;

export interface LuctPortSnapshot {
  f6: number;
  c3: number;
  c6: number;
  adn20: number;
  disparos_ojo_izq: number;
  disparos_ojo_der: number;
  f6_tacto: number;
  f6_brecha: number;
  disparos_cap_izq: number;
  disparos_cap_der: number;
  disparos_olfato_izq: number;
  disparos_olfato_der: number;
  estomago_masa: number;
  reserva_masa: number;
  hambre_gate: 0 | 1;
  agua_masa: number;
  reserva_agua_masa: number;
  sed_gate: 0 | 1;
  adn20_sello_comida: number;
  adn20_sello_agua: number;
  masa_total: number;
  delta_masa: number;
  estado: LuctEstadoArmonico;
  accion: LuctAccionMotora;
  giro_neto: number;
}

export interface LuctBrainPort {
  red: LuctRed;
  motor_activo: boolean;
  peso_por_bit: PesoPorBitCal;
  adn20_previo: number;
  prev_disp_izq: number;
  prev_disp_der: number;
  ult_disp_izq: number;
  ult_disp_der: number;
  prev_f6_cer: number;
  prev_c3_cer: number;
  prev_c6_cer: number;
  ult_f6_cer: number;
  ult_c3_cer: number;
  ult_c6_cer: number;
  prev_f6_tacto: number;
  ult_f6_tacto: number;
  prev_f6_brecha: number;
  ult_f6_brecha: number;
  prev_disp_cap_izq: number;
  ult_disp_cap_izq: number;
  prev_disp_cap_der: number;
  ult_disp_cap_der: number;
  prev_disp_olf_izq: number;
  ult_disp_olf_izq: number;
  prev_disp_olf_der: number;
  ult_disp_olf_der: number;
  hambre_gate: 0 | 1;
  sed_gate: 0 | 1;
  paso_actual: number;
  choques_con_on: number;
  choques_con_off: number;
  historial_f6: number[];
}

export type EscenarioCanonico = 'libre' | 'izq' | 'der' | 'frontal' | 'sombra';

export interface CorridorSegment {
  id: number;
  escenario: EscenarioCanonico;
  etiqueta: string;
}

export interface LuctTraceEntry {
  paso_actual: number;
  motor_activo: boolean;
  escenario: EscenarioCanonico;
  entrada_izq: number;
  entrada_der: number;
  carga_izq: number;
  carga_der: number;
  f6: number;
  c3: number;
  c6: number;
  disparos_ojo_izq: number;
  disparos_ojo_der: number;
  adn20: number;
  adn20_hex: string;
  giro_neto: number;
  estado: LuctEstadoArmonico;
  estado_nombre: string;
  accion: LuctAccionMotora;
  accion_nombre: string;
  masa_total: number;
  delta_masa: number;
  colision_detectada: boolean;
}

export interface Adn20PatternEntry {
  id: string;
  etiqueta: string;
  adn20: number;
  adn20_hex: string;
  origen: string;
}

export interface LuctPortAuditResult {
  id:
    | 'T_PORT_SIN_TOCAR_MOTOR'
    | 'T_PORT_CALIBRACION_5X3_T1'
    | 'T_PORT_ASIMETRIA'
    | 'T_PORT_CHOQUE_FRONTAL'
    | 'T_PORT_CONTROLES_CN1_CN4'
    | 'T_PORT_MEMORIA_ADN20';
  pass: boolean;
  resumen: string;
  evidencia: string;
}

export interface Calibracion5x3Row {
  caso: string;
  bits: number;
  cargaInyectada: number;
  outF6C5: number;
  outEsperado: number;
  retornoF5: number;
  retornoEsperado: number;
  saldoF6: number;
  saldoEsperado: number;
  deltaMasa: number;
  pass: boolean;
}

export interface ControlNegativoResult {
  id: 'CN1' | 'CN2' | 'CN3' | 'CN4';
  titulo: string;
  medido: string;
  criterio: string;
  pass: boolean;
}

const NODO_OJO_IZQ = 0;
const NODO_OJO_DER = 1;
const NODO_CEREBRO = 2;
const NODO_TACTO = 3;
const NODO_BRECHA = 4;
const NODO_CAP_IZQ = 5;
const NODO_CAP_DER = 6;
const NODO_ESTOMAGO = 7;
const NODO_RESERVA = 8;
const NODO_OLFATO_IZQ = 9;
const NODO_OLFATO_DER = 10;
const NODO_AGUA = 11;
const NODO_RESERVA_AGUA = 12;
const FILA_COMPUERTA_F6 = 5;

/**
 * Proyecta una firma geométrica 5×3 (comida compacta vs pocillo de agua hueco)
 * en la cruz (C5, F6) de un contenedor LUCT de referencia para obtener su ADN20 sello único.
 */
export function computeSealAdn20Projection(
  sealMask15: readonly number[],
  pesoPorBit: PesoPorBitCal = LUCT_PORT_PESO_BIT
): number {
  const cont = luctContenedorInit(
    luctConfigDefault('LUCT_START_COMPLETO_N6', 'LUCT_F7_GUARDA_00')
  );
  let row0 = 0;
  let row1 = 0;
  let row2 = 0;
  for (let v = 0; v < 5; v++) {
    row0 += sealMask15[v] ? 1 : 0;
    row1 += sealMask15[5 + v] ? 1 : 0;
    row2 += sealMask15[10 + v] ? 1 : 0;
  }
  const centerBit = sealMask15[7] ? 1 : 0;
  const outerBorderBits =
    row0 + row2 + (sealMask15[5] ? 1 : 0) + (sealMask15[9] ? 1 : 0);

  if (row0 > 0) luctContenedorInyectarC5(cont, 4, row0 * pesoPorBit);
  if (row1 > 0) luctContenedorInyectarC5(cont, 5, row1 * pesoPorBit);
  if (row2 > 0) luctContenedorInyectarC5(cont, 7, row2 * pesoPorBit);
  if (centerBit > 0) {
    luctContenedorInyectarC5(cont, 3, pesoPorBit * 4);
  } else if (outerBorderBits >= 6) {
    luctContenedorInyectarC5(cont, 9, pesoPorBit * 4);
    luctContenedorInyectarC5(cont, 10, pesoPorBit * 2);
  }
  for (let k = 0; k < LUCT_PORT_SUBTICKS; k++) {
    luctContenedorStep(cont);
  }
  return luctContenedorCruz20b(cont);
}

export const ADN20_SELLO_COMIDA = computeSealAdn20Projection(SELLO_COMIDA_5X3, LUCT_PORT_PESO_BIT);
export const ADN20_SELLO_AGUA = computeSealAdn20Projection(SELLO_AGUA_5X3, LUCT_PORT_PESO_BIT);

function grid15ToBitMask(grid15: readonly number[]): number {
  let mask = 0;
  for (let i = 0; i < 15; i++) {
    if ((grid15[i] ?? 0) !== 0) mask |= 1 << i;
  }
  return mask;
}

function popcount15(mask: number): number {
  let x = mask & 0x7fff;
  let c = 0;
  while (x !== 0) {
    x &= x - 1;
    c += 1;
  }
  return c;
}

/**
 * Evalúa la transición 2D Global -> Foco 3D con enteros puros (sin trigonometría).
 * Solo computa disparidad binocular (cxL, cxR, dispLR, deltaArea, hamLR) cuando
 * activosConjuntos >= UMBRAL_FOCO_BITS (6) y solapamientoLR >= UMBRAL_SOLAPE_MIN (3).
 */
export function evaluateFoco3D(
  grillaL15: readonly number[],
  grillaR15: readonly number[]
): Foco3DState {
  const maskL = grid15ToBitMask(grillaL15);
  const maskR = grid15ToBitMask(grillaR15);
  const activosL = popcount15(maskL);
  const activosR = popcount15(maskR);
  const activosConjuntos = Math.max(activosL, activosR);
  const solapamientoLR = popcount15(maskL & maskR);
  const enFoco =
    activosConjuntos >= UMBRAL_FOCO_BITS && solapamientoLR >= UMBRAL_SOLAPE_MIN;
  const u0Activo = ((maskL | maskR) & 0x1f) !== 0;

  if (!enFoco) {
    return {
      enFoco: false,
      activosL,
      activosR,
      activosConjuntos,
      solapamientoLR,
      cxL: 0,
      cxR: 0,
      dispLR: 0,
      dispBinocular: 0,
      deltaArea: 0,
      hamLR: 0,
      u0Activo,
    };
  }

  let sumColL = 0;
  let sumColR = 0;
  for (let c = 0; c < 5; c++) {
    const colSumL =
      ((grillaL15[c] ?? 0) ? 1 : 0) +
      ((grillaL15[5 + c] ?? 0) ? 1 : 0) +
      ((grillaL15[10 + c] ?? 0) ? 1 : 0);
    const colSumR =
      ((grillaR15[c] ?? 0) ? 1 : 0) +
      ((grillaR15[5 + c] ?? 0) ? 1 : 0) +
      ((grillaR15[10 + c] ?? 0) ? 1 : 0);
    sumColL += c * colSumL;
    sumColR += c * colSumR;
  }

  const cxL = activosL > 0 ? Math.round((sumColL * 10) / activosL) : 20;
  const cxR = activosR > 0 ? Math.round((sumColR * 10) / activosR) : 20;
  const dispLR = cxL - cxR;
  const dispBinocular = Math.abs(dispLR);
  const deltaArea = activosL - activosR;
  const hamLR = popcount15(maskL ^ maskR);

  return {
    enFoco: true,
    activosL,
    activosR,
    activosConjuntos,
    solapamientoLR,
    cxL,
    cxR,
    dispLR,
    dispBinocular,
    deltaArea,
    hamLR,
    u0Activo,
  };
}

/**
 * Proyecta la unión visual L | R (15 celdas 5×3) hacia la cruz (C5 ∪ F6) para obtener ADN_vista (20 bits).
 */
export function computeGridUnionAdn20(
  grillaL15: readonly number[],
  grillaR15: readonly number[],
  pesoPorBit: PesoPorBitCal = LUCT_PORT_PESO_BIT
): number {
  const union15 = new Array<number>(15);
  for (let i = 0; i < 15; i++) {
    union15[i] = (grillaL15[i] ?? 0) !== 0 || (grillaR15[i] ?? 0) !== 0 ? 1 : 0;
  }
  const active = union15.reduce((acc, v) => acc + v, 0);
  if (active === 0) return 0;
  return computeSealAdn20Projection(union15, pesoPorBit);
}

export function matchMaskToDnaSeal(
  mask5x3: readonly number[],
  pesoPorBit: PesoPorBitCal = LUCT_PORT_PESO_BIT
): {
  sealKind: 'COMIDA' | 'AGUA' | 'NINGUNO';
  adn20: number;
  distComida: number;
  distAgua: number;
} {
  const activeCount = mask5x3.reduce((acc, v) => acc + (v ? 1 : 0), 0);
  if (activeCount === 0) {
    return { sealKind: 'NINGUNO', adn20: 0, distComida: 20, distAgua: 20 };
  }
  const proj = computeSealAdn20Projection(mask5x3, pesoPorBit);
  const distComida = hammingDistanceAdn20(proj, ADN20_SELLO_COMIDA);
  const distAgua = hammingDistanceAdn20(proj, ADN20_SELLO_AGUA);
  const sealKind = distAgua < distComida ? 'AGUA' : 'COMIDA';
  return { sealKind, adn20: proj, distComida, distAgua };
}

/**
 * Máscara del centro triangular binocular en la retina 5×3 (9 celdas = 1 + 3 + 5):
 * u=0: v=2 (bit 2 = 0x0004)
 * u=1: v=1,2,3 (bits 6,7,8 = 0x01C0)
 * u=2: v=0,1,2,3,4 (bits 10..14 = 0x7C00)
 * Total = 0x7DC4 (9 celdas).
 */
export const TRI_CENTER_MASK_15 = 0x7dc4;
/** Desplazamiento lineal por escalón discreto del Campo 15: 15 × 0,12 = 1,80 m/s */
export const CAMPO15_STEP_SPEED_MPS = 0.12;

/**
 * Detecta con memoria mínima (1 bit estructural) si una máscara 2D 5×3 tiene centro sólido (1 = comida)
 * o centro transparente rodeado de borde (0 = agua), sin entrenamiento ni etiquetas de mundo.
 */
function detectPatchCenterSolid(
  maskV2D: number,
  maskNComida: number,
  maskNAgua: number
): 0 | 1 | null {
  const maskN = maskNComida | maskNAgua;
  if (maskV2D === 0 && maskN === 0) return null;

  // Si la cámara de núcleo confirma exclusivamente comida (sin sello de agua),
  // preservar la firma de comida sólida incluso cuando solo queden los 4 bits remanentes tras el 1.er ciclo.
  if (maskNComida !== 0 && maskNAgua === 0) return 1;
  // Si confirma exclusivamente agua (sin sello de comida), preservar topología de centro hueco.
  if (maskNAgua !== 0 && maskNComida === 0) return 0;

  // Cuando ambos sellos conviven en vista o se evalúa 2D puro, inspeccionar la caja envolvente 5×3
  const regionMask = maskN === 0 ? maskV2D : (maskV2D & maskN) !== 0 ? maskV2D : 0;
  if (regionMask !== 0) {
    let minU = 2;
    let maxU = 0;
    let minV = 4;
    let maxV = 0;
    let count = 0;
    for (let idx = 0; idx < 15; idx++) {
      if (((regionMask >> idx) & 1) !== 0) {
        const u = Math.floor(idx / 5);
        const v = idx % 5;
        if (u < minU) minU = u;
        if (u > maxU) maxU = u;
        if (v < minV) minV = v;
        if (v > maxV) maxV = v;
        count += 1;
      }
    }
    const spanU = maxU - minU + 1;
    const spanV = maxV - minV + 1;
    if (spanV >= 3 && spanU >= 2 && count >= 4) {
      const centerU = Math.floor((minU + maxU) / 2);
      const centerV = Math.floor((minV + maxV) / 2);
      const centerIdx = centerU * 5 + centerV;
      const centerBit = (regionMask >> centerIdx) & 1;
      const isHollowRing = centerBit === 0 && count >= 4;
      if (isHollowRing) return 0;
      if (centerBit === 1) return 1;
    }
  }

  if (maskNComida !== 0 && maskNAgua !== 0) {
    return popcount15(maskNComida) >= popcount15(maskNAgua) ? 1 : 0;
  }
  return null;
}

export type CaveDetectedKind =
  | 'CUEVA_CERRADA'
  | 'SOMBRA_ABIERTA'
  | 'PASILLO_ILUMINADO'
  | 'MURO_SOLIDO'
  | 'LIBRE';

export interface CaveInvariantTHIDS {
  /** Bit 4: Techo sólido en fila superior u=0 sobre el vano */
  techoT: 0 | 1;
  /** Bit 3: Hueco transitable en fila media u=1 y fila inferior u=2 */
  huecoH: 0 | 1;
  /** Bit 2: Flanco sólido a la izquierda del vano */
  flancoIzqI: 0 | 1;
  /** Bit 1: Flanco sólido a la derecha del vano */
  flancoDerD: 0 | 1;
  /** Bit 0: Sombra proyectada en piso u=2 dentro del vano */
  sombraS: 0 | 1;
  /** Palabra entera de 5 bits T H I D S (0..31; 31 = 11111 confirma refugio cerrado) */
  word5: number;
  /** Representación binaria exacta de 5 bits ('00000'..'11111') */
  word5Bin: string;
  /** True solo cuando word5 === 0b11111 (cueva cuadrada, triangular o circular con sombra) */
  isCave: boolean;
  /** Clasificación topológica sin nombres de forma */
  kind: CaveDetectedKind;
  /** Máscara de 15 bits de la unión ocular V_L | V_R */
  unionMask15: number;
  /** Tres filas binarias de 5 bits ('0'|'1') de la matriz 5×3 observada para auditoría visual */
  binaryRows3: [string, string, string];
  /** Máscara de 5 bits de sombra en piso u=2 por columna */
  shadowMask5: number;
  /** Máscara de 5 bits de columnas interiores con cueva confirmada (11111) */
  caveColumnsMask5: number;
  /** Columna central preferida del vano (-1 si no hay vano confirmado) */
  bestCol: number;
  /** Sesgo horizontal de dirección (-1 der .. +1 izq) hacia el hueco de cueva */
  steerBias: number;
  /** Pulsos direccionales para C3/C6 hacia la cueva */
  guideIzqBits: number;
  guideDerBits: number;
}

/**
 * Detector de cuevas Lectura A (invariante topológico de 5 bits T H I D S):
 * Cruza la unión binocular 2D (V_L | V_R, 15 bits) con la sombra proyectada en piso u=2.
 * Detecta cualquier cueva abierta (cuadrada 11111/10001/10001, triangular 00100/01010/10001
 * o arco 01110/10001/10001) a cualquier escala y desplazamiento horizontal cuando T&H&I&D&S = 11111.
 */
export function evaluateCaveInvariantTHIDS(params: {
  grillaL15: readonly number[];
  grillaR15: readonly number[];
  floorShadowMaskL5?: readonly number[] | null;
  floorShadowMaskR5?: readonly number[] | null;
}): CaveInvariantTHIDS {
  const { grillaL15, grillaR15, floorShadowMaskL5, floorShadowMaskR5 } = params;
  const maskL15 = grid15ToBitMask(grillaL15);
  const maskR15 = grid15ToBitMask(grillaR15);
  const unionMask15 = maskL15 | maskR15;

  const bitAt = (u: number, v: number): 0 | 1 =>
    (((unionMask15 >> (u * 5 + v)) & 1) !== 0 ? 1 : 0);

  const rowStr = (u: number): string => {
    let s = '';
    for (let v = 0; v < 5; v++) {
      s += bitAt(u, v) === 1 ? '1' : '0';
    }
    return s;
  };
  const binaryRows3: [string, string, string] = [rowStr(0), rowStr(1), rowStr(2)];

  const colDark5 = [0, 0, 0, 0, 0];
  let shadowMask5 = 0;
  for (let v = 0; v < 5; v++) {
    const d = (floorShadowMaskL5?.[v] ?? 0) + (floorShadowMaskR5?.[v] ?? 0);
    colDark5[v] = d;
    if (d >= 14) {
      shadowMask5 |= 1 << v;
    }
  }

  let caveColumnsMask5 = 0;
  let caveWeightSum = 0;
  let caveWeightedPos = 0;
  let bestWord5 = 0;
  let bestPop = -1;
  let bestCol = -1;
  let anyOpenShadow = false;
  let anyLitCorridor = false;

  for (let v = 1; v <= 3; v++) {
    // Techo T: bit sólido en u=0 directamente sobre v, o puente u=0 en v-1 y v+1
    const techoT: 0 | 1 =
      bitAt(0, v) === 1 || (bitAt(0, v - 1) === 1 && bitAt(0, v + 1) === 1) ? 1 : 0;
    // Hueco transitable H: vano abierto en u=1 y u=2 en la columna v (rechaza muro y triángulo cerrado abajo)
    const huecoH: 0 | 1 = bitAt(1, v) === 0 && bitAt(2, v) === 0 ? 1 : 0;

    let flancoIzqI: 0 | 1 = 0;
    for (let c = 0; c < v; c++) {
      if (bitAt(1, c) === 1 || bitAt(2, c) === 1) {
        flancoIzqI = 1;
        break;
      }
    }

    let flancoDerD: 0 | 1 = 0;
    for (let c = v + 1; c < 5; c++) {
      if (bitAt(1, c) === 1 || bitAt(2, c) === 1) {
        flancoDerD = 1;
        break;
      }
    }

    // Sombra S en piso u=2 dentro del vano v (o columna adyacente también hueca)
    const directShadow = ((shadowMask5 >> v) & 1) !== 0;
    const adjLeftShadow =
      v > 1 && bitAt(1, v - 1) === 0 && bitAt(2, v - 1) === 0 && ((shadowMask5 >> (v - 1)) & 1) !== 0;
    const adjRightShadow =
      v < 3 && bitAt(1, v + 1) === 0 && bitAt(2, v + 1) === 0 && ((shadowMask5 >> (v + 1)) & 1) !== 0;
    const sombraS: 0 | 1 = directShadow || adjLeftShadow || adjRightShadow ? 1 : 0;

    const word5 = (techoT << 4) | (huecoH << 3) | (flancoIzqI << 2) | (flancoDerD << 1) | sombraS;
    const diagonalCaveMatch = techoT === 1 && huecoH === 1 && sombraS === 1 && (flancoIzqI === 1 || flancoDerD === 1);

    if (word5 === 0b11111 || diagonalCaveMatch) {
      caveColumnsMask5 |= 1 << v;
      const w = Math.max(15, colDark5[v]);
      caveWeightSum += w;
      caveWeightedPos += v * 10 * w;
      bestWord5 = word5 === 0b11111 ? 0b11111 : word5;
      bestCol = v;
    } else {
      if (huecoH === 1 && sombraS === 1 && (techoT === 0 || flancoIzqI === 0 || flancoDerD === 0)) {
        anyOpenShadow = true;
      }
      if (word5 === 0b11110) {
        anyLitCorridor = true;
      }
      const pop =
        techoT + huecoH + flancoIzqI + flancoDerD + sombraS + (huecoH === 1 && sombraS === 1 ? 1 : 0);
      if (caveColumnsMask5 === 0 && pop > bestPop) {
        bestPop = pop;
        bestWord5 = word5;
        bestCol = v;
      }
    }
  }

  const isCave = caveColumnsMask5 !== 0;
  let finalWord5 = bestWord5;
  let kind: CaveDetectedKind = 'LIBRE';

  if (isCave) {
    finalWord5 = 0b11111;
    kind = 'CUEVA_CERRADA';
  } else if (anyLitCorridor && !anyOpenShadow) {
    finalWord5 = 0b11110;
    kind = 'PASILLO_ILUMINADO';
  } else if (anyOpenShadow || (shadowMask5 !== 0 && unionMask15 === 0)) {
    finalWord5 = 0b01001;
    kind = 'SOMBRA_ABIERTA';
  } else if (unionMask15 !== 0) {
    // Muro sólido si no hay vano transitable abierto
    if (((finalWord5 >> 3) & 1) === 0) {
      kind = 'MURO_SOLIDO';
    } else if (finalWord5 === 0b11110) {
      kind = 'PASILLO_ILUMINADO';
    } else {
      kind = 'LIBRE';
    }
  } else {
    finalWord5 = 0;
    kind = 'LIBRE';
  }

  let steerBias = 0;
  let guideIzqBits = 0;
  let guideDerBits = 0;
  if (isCave && caveWeightSum > 0) {
    const avgCx = caveWeightedPos / caveWeightSum; // 10..30 (centro = 20)
    steerBias = Number(Math.max(-1, Math.min(1, (20 - avgCx) / 14)).toFixed(3));
    if (steerBias >= 0.08) {
      guideIzqBits = Math.min(8, Math.max(5, Math.round(5 + steerBias * 3)));
    } else if (steerBias <= -0.08) {
      guideDerBits = Math.min(8, Math.max(5, Math.round(5 + -steerBias * 3)));
    }
    bestCol = Math.round(avgCx / 10);
  }

  const techoT = (((finalWord5 >> 4) & 1) as 0 | 1);
  const huecoH = (((finalWord5 >> 3) & 1) as 0 | 1);
  const flancoIzqI = (((finalWord5 >> 2) & 1) as 0 | 1);
  const flancoDerD = (((finalWord5 >> 1) & 1) as 0 | 1);
  const sombraS = ((finalWord5 & 1) as 0 | 1);
  const word5Bin = finalWord5.toString(2).padStart(5, '0');

  return {
    techoT,
    huecoH,
    flancoIzqI,
    flancoDerD,
    sombraS,
    word5: finalWord5,
    word5Bin,
    isCave,
    kind,
    unionMask15,
    binaryRows3,
    shadowMask5,
    caveColumnsMask5,
    bestCol,
    steerBias,
    guideIzqBits,
    guideDerBits,
  };
}

/**
 * Cruce directo de las 3 cámaras C = (V_L | V_R) & N + tensión binocular triangular (1/4 vs 3/4,
 * Corolario 3.2) + regulador gradual de pulsos en el Campo 15 (0..15 escalones, ritmo cardíaco bit a bit).
 */
export function evaluateThreeCameraCrossAndPulse15(params: {
  grillaL15: readonly number[];
  grillaR15: readonly number[];
  nucleoComida15?: readonly number[] | null;
  nucleoAgua15?: readonly number[] | null;
  estomagoMasa: number;
  hambreGate: 0 | 1;
  sedGate: 0 | 1;
  inShadowSatiated?: boolean;
  targetBelowHorizon?: boolean;
  isAirborne?: boolean;
  isLandingDescent?: boolean;
  overElevatedPlatform?: boolean;
}): ThreeCameraPulseRegulator {
  const {
    grillaL15,
    grillaR15,
    nucleoComida15,
    nucleoAgua15,
    estomagoMasa,
    hambreGate,
    sedGate,
    inShadowSatiated = false,
    targetBelowHorizon = false,
    isAirborne = false,
    isLandingDescent = false,
    overElevatedPlatform = false,
  } = params;

  const maskL = grid15ToBitMask(grillaL15);
  const maskR = grid15ToBitMask(grillaR15);
  const maskV2D = maskL | maskR;
  const maskSolapeLR = maskL & maskR;
  const maskNComida = nucleoComida15 ? grid15ToBitMask(nucleoComida15) : 0;
  const maskNAgua = nucleoAgua15 ? grid15ToBitMask(nucleoAgua15) : 0;
  const maskN = maskNComida | maskNAgua;

  // 1) Cruce espacial directo de las 3 cámaras: C = (V_L | V_R) & N y núcleo binocular V_L & V_R & N
  const crossMask15 = maskV2D & maskN;
  const crossBinocular15 = maskSolapeLR & maskN;
  const crossBits = popcount15(crossMask15);
  const crossBinocularBits = popcount15(crossBinocular15);
  const crossInU0 = (crossMask15 & 0x1f) !== 0;
  const crossInU1 = ((crossMask15 >> 5) & 0x1f) !== 0;
  const crossInU2 = ((crossMask15 >> 10) & 0x1f) !== 0;
  const crossDroppedToU2 = crossInU2 && !crossInU0 && !crossInU1;
  const nucleoInU2 = ((maskN >> 10) & 0x1f) !== 0;

  // 2) Diferenciación por memoria mínima (1 bit): centro sólido (1 = comida) vs transparente al medio (0 = agua)
  const centerSolid = detectPatchCenterSolid(maskV2D, maskNComida, maskNAgua);
  let crossTopologyKind: ThreeCameraPulseRegulator['crossTopologyKind'] = 'NINGUNO';
  if (crossBits > 0) {
    crossTopologyKind = centerSolid === 0 ? 'HUECO_AGUA' : 'SOLIDO_COMIDA';
  } else if (maskV2D !== 0 && maskN === 0) {
    crossTopologyKind = 'MURO_2D';
  }

  const crossMatchesNeed =
    (crossBits > 0 || (isAirborne && nucleoInU2)) &&
    ((hambreGate === 1 && centerSolid === 1) || (sedGate === 1 && centerSolid === 0));

  // Dirección horizontal por defecto desde el cruce C sin entrenamiento: (cols 0..1) - (cols 3..4)
  let crossSteerBias = 0;
  if (crossBits > 0) {
    let leftW = 0;
    let rightW = 0;
    for (let u = 0; u < 3; u++) {
      for (let v = 0; v < 5; v++) {
        const bit = (crossMask15 >> (u * 5 + v)) & 1;
        if (bit === 0) continue;
        if (v === 0) leftW += 2;
        else if (v === 1) leftW += 1;
        else if (v === 3) rightW += 1;
        else if (v === 4) rightW += 2;
      }
    }
    const totalW = leftW + rightW;
    if (totalW > 0) {
      crossSteerBias = Number(Math.max(-1, Math.min(1, (leftW - rightW) / Math.max(2, totalW))).toFixed(3));
    }
  }

  // 3) Centro triangular binocular (1/4 vs 3/4, Corolario 3.2) y tensión estructural T_s(A, B)
  const triBitsL = popcount15(maskL & TRI_CENTER_MASK_15); // 0..9
  const triBitsR = popcount15(maskR & TRI_CENTER_MASK_15); // 0..9
  const triSolapeBits = popcount15(maskSolapeLR & TRI_CENTER_MASK_15); // 0..9
  const solapeAll15 = popcount15(maskSolapeLR); // 0..15

  const triLoadL = triBitsL * 4; // 0..36 (múltiplo exacto de 4 para partición 1/4 vs 3/4)
  const triLoadR = triBitsR * 4; // 0..36
  // T_s(A, B) = floor((A × B) / (A + B)): colapsa a 0 si falta cualquiera de los dos ojos y nunca excede min(A, B)
  const triTensionTs = structuralTensionFloor(triLoadL, triLoadR); // 0..18

  const triOverlapPct = Math.round((triSolapeBits * 100) / 9);
  const fullOverlapPct = Math.round((solapeAll15 * 100) / 15);
  const overlapPct = Math.max(triOverlapPct, fullOverlapPct);

  // 4) Techo permitido en Campo 15 (0..15) desde energía conservada (Estómago/108) + necesidad activa
  const hasNeed = hambreGate === 1 || sedGate === 1;
  const clampedEst = Math.max(0, Math.min(ESTOMAGO_MAX_MASA, Math.floor(estomagoMasa)));
  const baseEnergy15 =
    clampedEst <= 0 ? 0 : Math.min(12, 7 + Math.floor((clampedEst * 5) / ESTOMAGO_MAX_MASA));
  const needBoost15 = hasNeed ? 3 : 0;
  const ceiling15 =
    clampedEst <= 0 || inShadowSatiated ? 0 : Math.min(LUCT_CAMPO_15, baseEnergy15 + needBoost15);

  // 5) Modulación por límites de objetos (1/4 = 25% -> 3/4 = 75%) y caída del cruce a u=2
  //    Camino libre (< 1/4): tensionBrake15 = 0 (latido pleno permitido)
  //    Acercamiento (1/4 -> 3/4): tensión triangular resta escalones 15 -> 6 -> 2 -> 1
  let tensionBrake15 = 0;
  if (overlapPct >= 25 && triTensionTs > 0) {
    // Mapeo lineal entero: en 1/4 (triTensionTs ~ 4..6) resta 3..5; en 5/9 (10) resta 9; en 3/4 (14) resta 13
    tensionBrake15 = Math.min(14, Math.max(1, triTensionTs - 1));
  }

  // Frenado de posado sobre el objetivo: cuando el cruce cae íntegramente a fila u=2 (sin u=0,1)
  // o cuando está en descenso aéreo sobre la plataforma / objetivo bajo el horizonte
  const u2TargetBrakeActive = Boolean(
    hasNeed &&
      ((crossDroppedToU2 && crossBinocularBits > 0 && crossMatchesNeed) ||
        (isAirborne &&
          crossMatchesNeed &&
          (crossDroppedToU2 || targetBelowHorizon || (overElevatedPlatform && nucleoInU2))) ||
        (isLandingDescent && (overElevatedPlatform || crossMatchesNeed || targetBelowHorizon)))
  );

  let u2Brake15 = 0;
  let pulseLevel15 = Math.max(0, ceiling15 - tensionBrake15);

  if (u2TargetBrakeActive) {
    // Garantizar ritmo de posado <= 2/15 (0,00..0,24 m/s => <= 0,30 m en 1,24 s < 0,80 m plataforma)
    const targetCap = isLandingDescent && overElevatedPlatform ? 1 : 2;
    const rawCapped = Math.min(pulseLevel15, targetCap);
    // En tierra frente a comida/agua necesaria, nunca congelar en 0/15 antes de alcanzar contacto 1 a 1
    const capped =
      !isAirborne && crossMatchesNeed && ceiling15 > 0 ? Math.max(2, rawCapped) : rawCapped;
    u2Brake15 = Math.max(0, pulseLevel15 - capped);
    pulseLevel15 = capped;
  } else if (
    !isAirborne &&
    crossMatchesNeed &&
    ceiling15 > 0 &&
    pulseLevel15 < 2
  ) {
    // En tierra frente a comida/agua necesaria, conservar al menos 2 escalones (0,24 m/s) para cerrar contacto 1 a 1
    pulseLevel15 = 2;
  } else if (ceiling15 > 0 && overlapPct < 75 && pulseLevel15 < 1) {
    pulseLevel15 = 1;
  }

  const overlapRegime: OverlapRegime15 = u2TargetBrakeActive
    ? 'DESCENSO_U2'
    : overlapPct >= 75
      ? 'FOCO_>=3/4'
      : overlapPct >= 25
        ? 'ACERCAMIENTO_1/4_3/4'
        : 'LIBRE_<1/4';

  const pulseSpeedMps = Number((pulseLevel15 * CAMPO15_STEP_SPEED_MPS).toFixed(2));

  return {
    crossMask15,
    crossBinocular15,
    crossBits,
    crossBinocularBits,
    crossInU2,
    centerSolid,
    crossTopologyKind,
    crossMatchesNeed,
    crossSteerBias,
    triLoadL,
    triLoadR,
    triSolapeBits,
    overlapPct,
    overlapRegime,
    triTensionTs,
    ceiling15,
    tensionBrake15,
    u2Brake15,
    pulseLevel15,
    pulseSpeedMps,
    u2TargetBrakeActive,
  };
}

/**
 * Marcapasos cardíaco discreto (t_mod7), 4 marchas, compuerta flow_mask (0xFF / 0x00)
 * y recorte físico por fatiga (Estómago <= 48 -> baja de Marcha 3 a Marcha 2; <= 18 -> Marcha 1; 0 -> 0,00 m/s).
 * Garantiza desplazamiento por pulso de bit (sin velocidad constante) y parada lineal exacta
 * al girar frente a bloqueo frontal ((M_cuerpo & M_hueco) != 0 o F6 >= 54).
 */
export function evaluateBitPulsePacemaker(params: {
  pasoActual: number;
  motorActivo: boolean;
  estomagoMasa: number;
  hambreGate: 0 | 1;
  sedGate: 0 | 1;
  satiatedNeedsShade?: boolean;
  isAirborne?: boolean;
  anchoredForIntake?: boolean;
  legsHoldForScan?: boolean;
  bodyGapAndMask?: number; // (M_cuerpo & M_hueco) sobre filas de muro u = 0, 1
  f6FrontalWall?: number; // Salida F6 por muro frontal (>= 54 frena avance lineal)
  f6Tacto?: number;
  f6Brecha?: number;
  hornBlocked?: boolean;
  bothEyesSaturated?: boolean;
  allowCaveEntry?: boolean; // (M_cuerpo & M_hueco) == 0 con flancos y techo/sombra
  allowTargetAbsorption?: boolean;
  allowClimbOrFlight?: boolean;
  rawPulseLevel15?: number;
  u2TargetBrakeActive?: boolean;
  crossMatchesNeed?: boolean;
}): BitPulsePacemakerResult {
  const paso = Math.max(0, Math.floor(params.pasoActual));
  const tMod7 = paso % CARDIAC_CYCLE_MOD7;
  const isRestPhaseMod7 = tMod7 === 0;
  const est = Math.max(0, Math.floor(params.estomagoMasa));
  const hasEnergyBit: 0 | 1 = est > 0 ? 1 : 0;
  const hasMetabolicNeed = params.hambreGate === 1 || params.sedGate === 1;
  const satiatedNeedsShade = Boolean(params.satiatedNeedsShade);
  const necesidadBit: 0 | 1 = hasMetabolicNeed || satiatedNeedsShade ? 1 : 0;

  const isAirborne = Boolean(params.isAirborne);
  const anchoredForIntake = Boolean(params.anchoredForIntake);
  const legsHoldForScan = Boolean(params.legsHoldForScan);
  const allowCaveEntry = Boolean(params.allowCaveEntry);
  const allowTargetAbsorption = Boolean(params.allowTargetAbsorption);
  const allowClimbOrFlight = Boolean(params.allowClimbOrFlight);

  const bodyGapCollision =
    (params.bodyGapAndMask ?? 0) !== 0 &&
    !allowCaveEntry &&
    !allowTargetAbsorption &&
    !allowClimbOrFlight;
  const wallF6Block =
    (params.f6FrontalWall ?? 0) >= LUCT_TECHO_F6 &&
    !allowCaveEntry &&
    !allowTargetAbsorption;
  const frontalBlocked = Boolean(
    bodyGapCollision ||
      wallF6Block ||
      (params.f6Tacto ?? 0) > 0 ||
      (params.f6Brecha ?? 0) > 0 ||
      params.hornBlocked ||
      params.bothEyesSaturated
  );

  const frontClearBit: 0 | 1 =
    params.motorActivo && !anchoredForIntake && !legsHoldForScan && !frontalBlocked ? 1 : 0;

  const flowMask: 0x00 | 0xff =
    params.motorActivo && necesidadBit === 1 && frontClearBit === 1 && hasEnergyBit === 1
      ? BIT_PULSE_FLOW_OPEN
      : BIT_PULSE_FLOW_CLOSED;

  const blockedFrontRotateOnly = Boolean(
    params.motorActivo &&
      necesidadBit === 1 &&
      hasEnergyBit === 1 &&
      !anchoredForIntake &&
      !legsHoldForScan &&
      frontalBlocked
  );

  // Marcha solicitada por necesidad / vuelo
  const rawP15 = Math.max(
    0,
    Math.min(LUCT_CAMPO_15, Math.floor(params.rawPulseLevel15 ?? LUCT_CAMPO_15))
  );
  let marchaSolicitada: CardiacGearLevel = 0;
  if (params.motorActivo && hasEnergyBit === 1 && necesidadBit === 1) {
    if (isAirborne || (hasMetabolicNeed && rawP15 >= 12)) {
      marchaSolicitada = 3;
    } else if (hasMetabolicNeed) {
      marchaSolicitada = 2;
    } else {
      marchaSolicitada = 1;
    }
  }

  // Recorte físico automático por fatiga metabólica (Estómago + Reserva = 108)
  let techoFatigaMarcha: CardiacGearLevel;
  if (!params.motorActivo || est <= 0) {
    techoFatigaMarcha = 0;
  } else if (est <= ESTOMAGO_UMBRAL_FATIGA_CRITICA) {
    techoFatigaMarcha = 1;
  } else if (est <= ESTOMAGO_UMBRAL_HAMBRE) {
    techoFatigaMarcha = 2;
  } else {
    techoFatigaMarcha = 3;
  }

  const marcha = Math.min(marchaSolicitada, techoFatigaMarcha) as CardiacGearLevel;
  const fatigueCapped =
    params.motorActivo && hasEnergyBit === 1 && marchaSolicitada > techoFatigaMarcha;

  const marchaLabel: CardiacGearLabel =
    marcha === 3
      ? 'MAXIMO_CAMPO15_3'
      : marcha === 2
        ? 'TROTE_2'
        : marcha === 1
          ? 'PASO_LENTO_1'
          : 'REPOSO_0';

  // Frecuencia de pulso discreto en la cinta temporal t_mod7 (0 = pausa obligatoria; {1..6} = fases activas)
  let marcapasosPulso: 0 | 1 = 0;
  if (!isRestPhaseMod7 && marcha > 0) {
    if (marcha === 3) {
      // Todas las fases activas {1..6} (6 pulsos por ciclo de 7)
      marcapasosPulso = 1;
    } else if (marcha === 2) {
      // 1 pulso cada 2 fases activas: t_mod7 ∈ {1, 3, 5} (3 pulsos por ciclo de 7)
      marcapasosPulso = (tMod7 & 1) === 1 ? 1 : 0;
    } else {
      // Marcha 1: 1 pulso cada 4 fases activas sobre el índice continuo de fases activas
      const activePhaseIndex = Math.floor(paso / CARDIAC_CYCLE_MOD7) * 6 + (tMod7 - 1);
      marcapasosPulso = activePhaseIndex % 4 === 0 ? 1 : 0;
    }
  }

  const moveMask: 0x00 | 0xff =
    flowMask === BIT_PULSE_FLOW_OPEN && marcapasosPulso === 1
      ? BIT_PULSE_FLOW_OPEN
      : BIT_PULSE_FLOW_CLOSED;
  const effectiveStepEmitted: 0 | 1 = moveMask === BIT_PULSE_FLOW_OPEN ? 1 : 0;

  let pulseLevel15 = 0;
  if (effectiveStepEmitted === 1) {
    const gearCap15 = marcha === 3 ? LUCT_CAMPO_15 : marcha === 2 ? 13 : 11;
    const baseLevel = Math.min(gearCap15, rawP15);
    if (params.u2TargetBrakeActive) {
      pulseLevel15 =
        !isAirborne && params.crossMatchesNeed ? Math.max(2, Math.min(2, baseLevel)) : Math.min(2, baseLevel);
    } else {
      pulseLevel15 = Math.max(1, baseLevel);
    }
  }

  const BIT_PULSE_STEP_SPEED_MPS = 0.16;
  const bitPulseSpeedMps = Number((pulseLevel15 * BIT_PULSE_STEP_SPEED_MPS).toFixed(2));

  return {
    pasoActual: paso,
    tMod7,
    isRestPhaseMod7,
    necesidadBit,
    frontClearBit,
    hasEnergyBit,
    flowMask,
    moveMask,
    marcapasosPulso,
    marchaSolicitada,
    techoFatigaMarcha,
    marcha,
    marchaLabel,
    fatigueCapped,
    blockedFrontRotateOnly,
    effectiveStepEmitted,
    pulseLevel15,
    bitPulseSpeedMps,
  };
}

/**
 * Cruce ciego ADN_vista × ADN_nucleo en el Cerebro Mayor (sin importar diccionarioExterno.ts):
 * - Si adnNucleo == 0 con u=0,1 activo -> MURO (obstáculo inerte).
 * - Si adnNucleo == 0 con u=0,1 libre y sombra en piso -> SOMBRA.
 * - Si adnNucleo coincide con sello de comida -> COMIDA_5X3 (absorbe solo si hambre_gate == 1).
 * - Si adnNucleo coincide con sello de agua -> AGUA_SELLO_5X3 (bebe solo si sed_gate == 1).
 * - Regla de no-ceguera: reconoce el sello aunque la compuerta fisiológica esté cerrada.
 */
export function resolveFirmaCruzada3D(params: {
  foco: Foco3DState;
  adnVista: number;
  grillaL15?: readonly number[] | null;
  grillaR15?: readonly number[] | null;
  comidaMask5x3?: readonly number[] | null;
  aguaMask5x3?: readonly number[] | null;
  caloricDisabled?: boolean;
  floorShadowDarkness?: number;
  hambreGate: 0 | 1;
  sedGate: 0 | 1;
  estomagoMasa?: number;
  aguaMasa?: number;
  pesoPorBit?: PesoPorBitCal;
  maxToleranciaBits?: number;
}): FirmaCruzada3D {
  const {
    foco,
    adnVista,
    grillaL15,
    grillaR15,
    comidaMask5x3,
    aguaMask5x3,
    caloricDisabled = false,
    floorShadowDarkness = 0,
    hambreGate,
    sedGate,
    estomagoMasa = ESTOMAGO_INICIAL_MASA,
    aguaMasa = AGUA_INICIAL_MASA,
    pesoPorBit = LUCT_PORT_PESO_BIT,
    maxToleranciaBits = 2,
  } = params;

  const deficitComida = hambreGate === 1 ? Math.max(0, ESTOMAGO_MAX_MASA - estomagoMasa) : 0;
  const deficitAgua = sedGate === 1 ? Math.max(0, AGUA_MAX_MASA - aguaMasa) : 0;
  const necesidadActiva: 'NINGUNA' | 'COMIDA' | 'AGUA' =
    hambreGate === 1 && sedGate === 1
      ? deficitAgua > deficitComida
        ? 'AGUA'
        : 'COMIDA'
      : hambreGate === 1
        ? 'COMIDA'
        : sedGate === 1
          ? 'AGUA'
          : 'NINGUNA';

  let adnNucleo = 0;
  let distComida = 20;
  let distAgua = 20;

  if (!caloricDisabled) {
    const comidaBits = comidaMask5x3
      ? comidaMask5x3.reduce((acc, v) => acc + (v ? 1 : 0), 0)
      : 0;
    const aguaBits = aguaMask5x3
      ? aguaMask5x3.reduce((acc, v) => acc + (v ? 1 : 0), 0)
      : 0;

    if (comidaBits > 0 || aguaBits > 0) {
      // Si se entrega la máscara completa 5×3 (>= 8 bits), proyectarla directamente;
      // si la cámara 30×18 captura un núcleo parcial centrado (< 8 bits), proyectar su sello 5×3 correspondiente
      const preferAgua =
        aguaBits > 0 &&
        (comidaBits === 0 || (necesidadActiva === 'AGUA' && sedGate === 1));
      const chosenMask = preferAgua ? aguaMask5x3! : comidaMask5x3!;
      const chosenBits = preferAgua ? aguaBits : comidaBits;

      if (chosenBits >= 8) {
        adnNucleo = computeSealAdn20Projection(chosenMask, pesoPorBit);
      } else {
        adnNucleo = preferAgua ? ADN20_SELLO_AGUA : ADN20_SELLO_COMIDA;
      }
      distComida = hammingDistanceAdn20(adnNucleo, ADN20_SELLO_COMIDA);
      distAgua = hammingDistanceAdn20(adnNucleo, ADN20_SELLO_AGUA);
    }
  }

  let objetoCruzado: ObjetoCruzadoKind = 'NINGUNO';
  if (foco.enFoco) {
    if (adnNucleo !== 0 && !foco.u0Activo) {
      if (distComida <= distAgua && distComida <= maxToleranciaBits) {
        objetoCruzado = 'COMIDA_5X3';
      } else if (distAgua < distComida && distAgua <= maxToleranciaBits) {
        objetoCruzado = 'AGUA_SELLO_5X3';
      } else {
        objetoCruzado = distAgua < distComida ? 'AGUA_SELLO_5X3' : 'COMIDA_5X3';
      }
    } else if (adnNucleo !== 0 && foco.u0Activo) {
      // Muro alto tapando el eje visual mientras la cámara calórica ve núcleo detrás
      objetoCruzado = 'MURO';
    } else if ((adnVista & 0xfffff) !== 0) {
      objetoCruzado = 'MURO';
    }
  } else if (!foco.u0Activo && floorShadowDarkness >= 40 && adnNucleo === 0) {
    objetoCruzado = 'SOMBRA';
  }

  const maskL15 = grillaL15 ? grid15ToBitMask(grillaL15) : 0;
  const maskR15 = grillaR15 ? grid15ToBitMask(grillaR15) : 0;
  const maskV2D15 = maskL15 | maskR15;
  const maskNCom15 = !caloricDisabled && comidaMask5x3 ? grid15ToBitMask(comidaMask5x3) : 0;
  const maskNAgu15 = !caloricDisabled && aguaMask5x3 ? grid15ToBitMask(aguaMask5x3) : 0;
  const maskN15 = maskNCom15 | maskNAgu15;
  const crossBits = grillaL15 && grillaR15 ? popcount15(maskV2D15 & maskN15) : 0;
  const crossBinocularBits =
    grillaL15 && grillaR15 ? popcount15((maskL15 & maskR15) & maskN15) : 0;
  const centerSolid =
    grillaL15 && grillaR15
      ? detectPatchCenterSolid(maskV2D15, maskNCom15, maskNAgu15)
      : null;

  const puedeAbsorber =
    foco.enFoco &&
    ((objetoCruzado === 'COMIDA_5X3' && hambreGate === 1) ||
      (objetoCruzado === 'AGUA_SELLO_5X3' && sedGate === 1));

  return {
    adnVista: adnVista & 0xfffff,
    adnNucleo: adnNucleo & 0xfffff,
    dispBinocular: foco.enFoco ? foco.dispBinocular : 0,
    dispLR: foco.enFoco ? foco.dispLR : 0,
    enFoco3D: foco.enFoco,
    objetoCruzado,
    puedeAbsorber,
    necesidadActiva,
    distanciaSelloComida: distComida,
    distanciaSelloAgua: distAgua,
    crossBits,
    crossBinocularBits,
    centerSolid,
  };
}

function swapMasaConservadaNodos(
  src: LuctRed['nodos'][number],
  dst: LuctRed['nodos'][number],
  requested: number
): number {
  let rem = Math.max(0, Math.floor(requested));
  if (rem === 0) return 0;

  let moved = 0;
  if (src.out_f6_c5 > 0) {
    const takeOut = Math.min(rem, src.out_f6_c5);
    src.out_f6_c5 -= takeOut;
    dst.m[FILA_COMPUERTA_F6][4] += takeOut;
    rem -= takeOut;
    moved += takeOut;
  }

  for (let f = 0; f < 12 && rem > 0; f++) {
    for (let c = 0; c < 9 && rem > 0; c++) {
      const avail = src.m[f][c];
      if (avail > 0) {
        const take = Math.min(rem, avail);
        src.m[f][c] -= take;
        dst.m[FILA_COMPUERTA_F6][4] += take;
        rem -= take;
        moved += take;
      }
    }
  }
  return moved;
}

export function luctBrainOpen(options?: {
  pesoPorBit?: PesoPorBitCal;
  f7Mode?: 'PEDAL_ACTIVO' | 'GUARDA_00';
  initialEstomago?: number;
  initialAgua?: number;
}): LuctBrainPort {
  const f7Mode =
    options?.f7Mode === 'GUARDA_00' ? 'LUCT_F7_GUARDA_00' : 'LUCT_F7_PEDAL_ACTIVO';
  const cfg = luctConfigDefault('LUCT_START_COMPLETO_N6', f7Mode);
  cfg.umbral_polo = LUCT_UMBRAL_POLO;
  cfg.techo_f6 = LUCT_TECHO_F6;
  cfg.nucleo_f6 = LUCT_NUCLEO_F6;
  cfg.umbral_reposo = LUCT_UMBRAL_REPOSO;

  const red = luctRedInit(13, cfg);
  if (!red) {
    throw new Error('No se pudo inicializar LuctRed de 13 nodos.');
  }

  const ok0 = luctRedConectar(
    red,
    NODO_OJO_IZQ,
    'LUCT_PUERTO_F6_C5_OUT',
    NODO_CEREBRO,
    'LUCT_PUERTO_C5_IN'
  );
  const ok1 = luctRedConectar(
    red,
    NODO_OJO_DER,
    'LUCT_PUERTO_F6_C5_OUT',
    NODO_CEREBRO,
    'LUCT_PUERTO_C5_IN'
  );
  const ok2 = luctRedConectar(
    red,
    NODO_TACTO,
    'LUCT_PUERTO_F6_C5_OUT',
    NODO_CEREBRO,
    'LUCT_PUERTO_C5_IN'
  );
  const ok3 = luctRedConectar(
    red,
    NODO_BRECHA,
    'LUCT_PUERTO_F6_C5_OUT',
    NODO_CEREBRO,
    'LUCT_PUERTO_C5_IN'
  );
  const ok4 = luctRedConectar(
    red,
    NODO_CAP_IZQ,
    'LUCT_PUERTO_F6_C5_OUT',
    NODO_CEREBRO,
    'LUCT_PUERTO_C3'
  );
  const ok5 = luctRedConectar(
    red,
    NODO_CAP_DER,
    'LUCT_PUERTO_F6_C5_OUT',
    NODO_CEREBRO,
    'LUCT_PUERTO_C6'
  );
  const ok6 = luctRedConectar(
    red,
    NODO_OLFATO_IZQ,
    'LUCT_PUERTO_F6_C5_OUT',
    NODO_CEREBRO,
    'LUCT_PUERTO_C3'
  );
  const ok7 = luctRedConectar(
    red,
    NODO_OLFATO_DER,
    'LUCT_PUERTO_F6_C5_OUT',
    NODO_CEREBRO,
    'LUCT_PUERTO_C6'
  );
  if (!ok0 || !ok1 || !ok2 || !ok3 || !ok4 || !ok5 || !ok6 || !ok7) {
    throw new Error('No se pudieron conectar los 8 enlaces hacia NODO_CEREBRO.');
  }

  // Sembrar reserva metabólica inicial en circuito cerrado (Estómago + Reserva = 108, Δ = 0)
  // NODO_ESTOMAGO queda aislado de (F6, C5) del Cerebro para no drenar freno ni paralizar.
  const initEst = Math.max(
    0,
    Math.min(
      ESTOMAGO_MAX_MASA,
      options?.initialEstomago ?? ESTOMAGO_INICIAL_MASA
    )
  );
  const initRes = ESTOMAGO_MAX_MASA - initEst;
  if (initEst > 0) {
    luctRedInyectar(red, NODO_ESTOMAGO, FILA_COMPUERTA_F6, initEst);
  }
  if (initRes > 0) {
    luctRedInyectar(red, NODO_RESERVA, FILA_COMPUERTA_F6, initRes);
  }

  // Segundo circuito conservado independiente: Agua <-> Reserva_Agua = 108 (Δ = 0)
  const initAgua = Math.max(
    0,
    Math.min(AGUA_MAX_MASA, options?.initialAgua ?? AGUA_INICIAL_MASA)
  );
  const initResAgua = AGUA_MAX_MASA - initAgua;
  if (initAgua > 0) {
    luctRedInyectar(red, NODO_AGUA, FILA_COMPUERTA_F6, initAgua);
  }
  if (initResAgua > 0) {
    luctRedInyectar(red, NODO_RESERVA_AGUA, FILA_COMPUERTA_F6, initResAgua);
  }

  return {
    red,
    motor_activo: true,
    peso_por_bit: options?.pesoPorBit === 9 ? 9 : LUCT_PORT_PESO_BIT,
    adn20_previo: 0,
    prev_disp_izq: 0,
    prev_disp_der: 0,
    ult_disp_izq: 0,
    ult_disp_der: 0,
    prev_f6_cer: 0,
    prev_c3_cer: 0,
    prev_c6_cer: 0,
    ult_f6_cer: 0,
    ult_c3_cer: 0,
    ult_c6_cer: 0,
    prev_f6_tacto: 0,
    ult_f6_tacto: 0,
    prev_f6_brecha: 0,
    ult_f6_brecha: 0,
    prev_disp_cap_izq: 0,
    ult_disp_cap_izq: 0,
    prev_disp_cap_der: 0,
    ult_disp_cap_der: 0,
    prev_disp_olf_izq: 0,
    ult_disp_olf_izq: 0,
    prev_disp_olf_der: 0,
    ult_disp_olf_der: 0,
    hambre_gate: initEst <= ESTOMAGO_UMBRAL_HAMBRE ? 1 : 0,
    sed_gate: initAgua <= AGUA_UMBRAL_SED ? 1 : 0,
    paso_actual: 0,
    choques_con_on: 0,
    choques_con_off: 0,
    historial_f6: [],
  };
}

export function luctBrainSetCausal(bp: LuctBrainPort, activo: boolean): void {
  bp.motor_activo = activo;
}

export function luctBrainSetPesoBit(bp: LuctBrainPort, peso: PesoPorBitCal): void {
  bp.peso_por_bit = peso === 9 ? 9 : 6;
}

/**
 * Transfiere exactamente `units` unidades (por defecto 1) desde Estómago hacia Reserva
 * por cada paso efectivo ejecutado, preservando Estómago + Reserva == 108 (Δ = 0).
 */
export function luctBrainSpendBitStep(bp: LuctBrainPort, units = 1): number {
  if (!bp.motor_activo) return 0;
  const estomago = bp.red.nodos[NODO_ESTOMAGO];
  const reserva = bp.red.nodos[NODO_RESERVA];
  const moved = swapMasaConservadaNodos(estomago, reserva, Math.max(0, Math.floor(units)));
  const masaEst = luctContenedorMasaTotal(estomago);
  if (masaEst <= ESTOMAGO_UMBRAL_HAMBRE) {
    bp.hambre_gate = 1;
  }
  return moved;
}

export const BASAL_CLOCK_SECTORS = 12; // 12 marcas por vuelta (12 × 9 = 108)
export const BASAL_CLOCK_TICK_HZ = 20; // 20 ticks cerebrales por segundo

export interface BasalClockState {
  foodTickInCycle: number;
  waterTickInCycle: number;
  foodPeriodTicks: number;
  waterPeriodTicks: number;
  dialSector12: number;
  handAngleDeg: number;
  foodCyclesCompleted: number;
  waterCyclesCompleted: number;
  totalActiveTicks: number;
  foodTickPulse: 0 | 1;
  waterTickPulse: 0 | 1;
  running: boolean;
  unitsToHunger: number;
  etaHungerSec: number;
  unitsToThirst: number;
  etaThirstSec: number;
}

export function getBasalClockPeriods(metabolicMultiplier: MetabolicMultiplier): {
  foodPeriodTicks: number;
  waterPeriodTicks: number;
} {
  // Base decimal (20 ticks/s):
  // ×1: 36 ticks (1,8 s/u; 60 u de 108 a 48 = 108,0 s) · Agua: 48 ticks (2,4 s/u)
  // ×2: 18 ticks (0,9 s/u; 60 u de 108 a 48 = 54,0 s)  · Agua: 24 ticks (1,2 s/u)
  // ×4: 9 ticks  (0,45 s/u; 60 u de 108 a 48 = 27,0 s) · Agua: 12 ticks (0,6 s/u)
  if (metabolicMultiplier === 4) {
    return { foodPeriodTicks: 9, waterPeriodTicks: 12 };
  }
  if (metabolicMultiplier === 2) {
    return { foodPeriodTicks: 18, waterPeriodTicks: 24 };
  }
  return { foodPeriodTicks: 36, waterPeriodTicks: 48 };
}

export function createBasalClockState(
  metabolicMultiplier: MetabolicMultiplier = 1
): BasalClockState {
  const { foodPeriodTicks, waterPeriodTicks } = getBasalClockPeriods(metabolicMultiplier);
  return {
    foodTickInCycle: 0,
    waterTickInCycle: 0,
    foodPeriodTicks,
    waterPeriodTicks,
    dialSector12: 0,
    handAngleDeg: 0,
    foodCyclesCompleted: 0,
    waterCyclesCompleted: 0,
    totalActiveTicks: 0,
    foodTickPulse: 0,
    waterTickPulse: 0,
    running: false,
    unitsToHunger: ESTOMAGO_MAX_MASA - ESTOMAGO_UMBRAL_HAMBRE,
    etaHungerSec: Number(
      (((ESTOMAGO_MAX_MASA - ESTOMAGO_UMBRAL_HAMBRE) * foodPeriodTicks) / BASAL_CLOCK_TICK_HZ).toFixed(1)
    ),
    unitsToThirst: AGUA_MAX_MASA - AGUA_UMBRAL_SED,
    etaThirstSec: Number(
      (((AGUA_MAX_MASA - AGUA_UMBRAL_SED) * waterPeriodTicks) / BASAL_CLOCK_TICK_HZ).toFixed(1)
    ),
  };
}

export function resetBasalClockState(
  clock: BasalClockState,
  metabolicMultiplier: MetabolicMultiplier = 1
): BasalClockState {
  const fresh = createBasalClockState(metabolicMultiplier);
  Object.assign(clock, fresh);
  return clock;
}

export function luctBrainMetabolicStep(
  bp: LuctBrainPort,
  isWalking: boolean,
  isFeeding = false,
  metabolicMultiplier: MetabolicMultiplier = 1,
  isDrinking = false,
  stepCoupled?: {
    effectivePulseFired: boolean;
    stridePulsesAccum: { food: number; water: number };
    isAirborne?: boolean;
    basalClock?: BasalClockState;
  }
): void {
  const estomago = bp.red.nodos[NODO_ESTOMAGO];
  const reserva = bp.red.nodos[NODO_RESERVA];
  const agua = bp.red.nodos[NODO_AGUA];
  const reservaAgua = bp.red.nodos[NODO_RESERVA_AGUA];

  if (!bp.motor_activo) {
    if (stepCoupled?.basalClock) {
      stepCoupled.basalClock.running = false;
      stepCoupled.basalClock.foodTickPulse = 0;
      stepCoupled.basalClock.waterTickPulse = 0;
    }
    return;
  }

  if (stepCoupled) {
    // 1) Acoplamiento locomotor por pulso de bit: cada paso efectivo (move_mask == 0xFF)
    //    avanza el contador de zancada y transfiere 1 unidad Estómago -> Reserva (Δ = 0).
    const pulsesPerFoodUnit =
      metabolicMultiplier === 4 ? 3 : metabolicMultiplier === 2 ? 6 : 12;
    const pulsesPerWaterUnit =
      metabolicMultiplier === 4 ? 4 : metabolicMultiplier === 2 ? 8 : 16;

    if (!isFeeding && stepCoupled.effectivePulseFired) {
      stepCoupled.stridePulsesAccum.food += stepCoupled.isAirborne ? 1 : 1;
      if (stepCoupled.stridePulsesAccum.food >= pulsesPerFoodUnit) {
        stepCoupled.stridePulsesAccum.food -= pulsesPerFoodUnit;
        swapMasaConservadaNodos(estomago, reserva, 1);
      }
    }

    if (!isDrinking && stepCoupled.effectivePulseFired) {
      stepCoupled.stridePulsesAccum.water += 1;
      if (stepCoupled.stridePulsesAccum.water >= pulsesPerWaterUnit) {
        stepCoupled.stridePulsesAccum.water -= pulsesPerWaterUnit;
        swapMasaConservadaNodos(agua, reservaAgua, 1);
      }
    }

    // 2) Reloj interno basal por ciclo de tiempo: corre incluso estacionado a 0,00 m/s
    //    (en Madriguera o reposo) transfiriendo 1 unidad conservada por vuelta completa (Δ = 0)
    //    para que vuelva a sentir hambre y sed de forma natural.
    const clock = stepCoupled.basalClock;
    if (clock) {
      const periods = getBasalClockPeriods(metabolicMultiplier);
      clock.foodPeriodTicks = periods.foodPeriodTicks;
      clock.waterPeriodTicks = periods.waterPeriodTicks;
      clock.foodTickPulse = 0;
      clock.waterTickPulse = 0;

      const preEst = luctContenedorMasaTotal(estomago);
      if (preEst > 0) {
        clock.running = true;
        clock.totalActiveTicks += 1;

        if (!isFeeding) {
          clock.foodTickInCycle += 1;
          if (clock.foodTickInCycle >= clock.foodPeriodTicks) {
            clock.foodTickInCycle = 0;
            clock.foodCyclesCompleted += 1;
            clock.foodTickPulse = 1;
            swapMasaConservadaNodos(estomago, reserva, 1);
          }
        }

        if (!isDrinking && luctContenedorMasaTotal(agua) > 0) {
          clock.waterTickInCycle += 1;
          if (clock.waterTickInCycle >= clock.waterPeriodTicks) {
            clock.waterTickInCycle = 0;
            clock.waterCyclesCompleted += 1;
            clock.waterTickPulse = 1;
            swapMasaConservadaNodos(agua, reservaAgua, 1);
          }
        }
      } else {
        clock.running = false;
      }

      const clampedFoodTick = Math.min(clock.foodTickInCycle, clock.foodPeriodTicks - 1);
      const clampedWaterTick = Math.min(clock.waterTickInCycle, clock.waterPeriodTicks - 1);
      clock.dialSector12 =
        Math.floor((clampedFoodTick * BASAL_CLOCK_SECTORS) / clock.foodPeriodTicks) %
        BASAL_CLOCK_SECTORS;
      clock.handAngleDeg =
        Math.round((clampedFoodTick * 360) / clock.foodPeriodTicks) % 360;

      const postEst = luctContenedorMasaTotal(estomago);
      const postAgua = luctContenedorMasaTotal(agua);
      clock.unitsToHunger = Math.max(0, postEst - ESTOMAGO_UMBRAL_HAMBRE);
      const remFoodTicks =
        clock.unitsToHunger === 0
          ? 0
          : (clock.foodPeriodTicks - clampedFoodTick) +
            (clock.unitsToHunger - 1) * clock.foodPeriodTicks;
      clock.etaHungerSec = Number((remFoodTicks / BASAL_CLOCK_TICK_HZ).toFixed(1));

      clock.unitsToThirst = Math.max(0, postAgua - AGUA_UMBRAL_SED);
      const remWaterTicks =
        clock.unitsToThirst === 0
          ? 0
          : (clock.waterPeriodTicks - clampedWaterTick) +
            (clock.unitsToThirst - 1) * clock.waterPeriodTicks;
      clock.etaThirstSec = Number((remWaterTicks / BASAL_CLOCK_TICK_HZ).toFixed(1));
    }
  } else {
    if (!isFeeding && bp.paso_actual > 0) {
      // Gasto lento en base decimal (20 ticks = 1 s) para observar refugio y cambios de sombra:
      // Saciado (hambre_gate=0): 60 ticks/u caminando (3 s/u -> 180 s de 108 a 48), 120 ticks/u en reposo (6 s/u -> 360 s)
      // Con hambre (hambre_gate=1): 80 ticks/u caminando (4 s/u), 100 ticks/u en reposo (5 s/u)
      const walkPeriod =
        bp.hambre_gate === 1
          ? metabolicMultiplier === 4
            ? 20
            : metabolicMultiplier === 2
              ? 40
              : 80
          : metabolicMultiplier === 4
            ? 15
            : metabolicMultiplier === 2
              ? 30
              : 60;
      const restPeriod =
        bp.hambre_gate === 1
          ? metabolicMultiplier === 4
            ? 25
            : metabolicMultiplier === 2
              ? 50
              : 100
          : metabolicMultiplier === 4
            ? 30
            : metabolicMultiplier === 2
              ? 60
              : 120;

      if (isWalking && bp.paso_actual % walkPeriod === 0) {
        swapMasaConservadaNodos(estomago, reserva, 1);
      } else if (!isWalking && bp.paso_actual % restPeriod === 0) {
        swapMasaConservadaNodos(estomago, reserva, 1);
      }
    }

    if (!isDrinking && bp.paso_actual > 0) {
      // Agua aún más lenta en reposo para dar prioridad observable a ciclos de refugio y luz móvil:
      // Hidratado (sed_gate=0): 80 ticks/u caminando (4 s/u -> 240 s), 140 ticks/u en reposo (7 s/u -> 420 s)
      // Con sed (sed_gate=1): 100 ticks/u caminando (5 s/u), 120 ticks/u en reposo (6 s/u)
      const waterWalkPeriod =
        bp.sed_gate === 1
          ? metabolicMultiplier === 4
            ? 25
            : metabolicMultiplier === 2
              ? 50
              : 100
          : metabolicMultiplier === 4
            ? 20
            : metabolicMultiplier === 2
              ? 40
              : 80;
      const waterRestPeriod =
        bp.sed_gate === 1
          ? metabolicMultiplier === 4
            ? 30
            : metabolicMultiplier === 2
              ? 60
              : 120
          : metabolicMultiplier === 4
            ? 35
            : metabolicMultiplier === 2
              ? 70
              : 140;

      if (isWalking && bp.paso_actual % waterWalkPeriod === 0) {
        swapMasaConservadaNodos(agua, reservaAgua, 1);
      } else if (!isWalking && bp.paso_actual % waterRestPeriod === 0) {
        swapMasaConservadaNodos(agua, reservaAgua, 1);
      }
    }
  }

  const masaEst = luctContenedorMasaTotal(estomago);
  if (masaEst <= ESTOMAGO_UMBRAL_HAMBRE) {
    bp.hambre_gate = 1;
  } else if (masaEst >= ESTOMAGO_MAX_MASA || (!isFeeding && masaEst >= ESTOMAGO_UMBRAL_SACIEDAD)) {
    bp.hambre_gate = 0;
  }

  const masaAgua = luctContenedorMasaTotal(agua);
  if (masaAgua <= AGUA_UMBRAL_SED) {
    bp.sed_gate = 1;
  } else if (masaAgua >= AGUA_MAX_MASA || (!isDrinking && masaAgua >= AGUA_UMBRAL_SACIEDAD)) {
    bp.sed_gate = 0;
  }
}

export function luctBrainEatFood(
  bp: LuctBrainPort,
  amount = 45,
  mealFinished = true
): number {
  const estomago = bp.red.nodos[NODO_ESTOMAGO];
  const reserva = bp.red.nodos[NODO_RESERVA];
  const estMasa = luctContenedorMasaTotal(estomago);
  const resMasa = luctContenedorMasaTotal(reserva);
  const espacio = Math.max(0, ESTOMAGO_MAX_MASA - estMasa);
  const target = Math.min(amount, resMasa, espacio);
  const fed = swapMasaConservadaNodos(reserva, estomago, target);
  const nuevaEst = luctContenedorMasaTotal(estomago);
  if (
    nuevaEst >= ESTOMAGO_MAX_MASA ||
    (mealFinished && nuevaEst >= ESTOMAGO_UMBRAL_SACIEDAD)
  ) {
    bp.hambre_gate = 0;
  }
  return fed;
}

export function luctBrainDrinkWater(
  bp: LuctBrainPort,
  amount = 6,
  finished = false
): number {
  const agua = bp.red.nodos[NODO_AGUA];
  const reservaAgua = bp.red.nodos[NODO_RESERVA_AGUA];
  const aguaMasa = luctContenedorMasaTotal(agua);
  const resMasa = luctContenedorMasaTotal(reservaAgua);
  const espacio = Math.max(0, AGUA_MAX_MASA - aguaMasa);
  const target = Math.min(amount, resMasa, espacio);
  const drank = swapMasaConservadaNodos(reservaAgua, agua, target);
  const nuevaAgua = luctContenedorMasaTotal(agua);
  if (
    nuevaAgua >= AGUA_MAX_MASA ||
    (finished && nuevaAgua >= AGUA_UMBRAL_SACIEDAD)
  ) {
    bp.sed_gate = 0;
  }
  return drank;
}

export function luctBrainForceHungerSpend(bp: LuctBrainPort, spendUnits = 30): number {
  const estomago = bp.red.nodos[NODO_ESTOMAGO];
  const reserva = bp.red.nodos[NODO_RESERVA];
  const moved = swapMasaConservadaNodos(estomago, reserva, spendUnits);
  const nuevaEst = luctContenedorMasaTotal(estomago);
  if (nuevaEst <= ESTOMAGO_UMBRAL_HAMBRE) {
    bp.hambre_gate = 1;
  }
  return moved;
}

export function luctBrainForceThirstSpend(bp: LuctBrainPort, spendUnits = 30): number {
  const agua = bp.red.nodos[NODO_AGUA];
  const reservaAgua = bp.red.nodos[NODO_RESERVA_AGUA];
  const moved = swapMasaConservadaNodos(agua, reservaAgua, spendUnits);
  const nuevaAgua = luctContenedorMasaTotal(agua);
  if (nuevaAgua <= AGUA_UMBRAL_SED) {
    bp.sed_gate = 1;
  }
  return moved;
}

export function luctBrainReanimateFromReserve(
  bp: LuctBrainPort,
  amount = ESTOMAGO_REANIMAR_MASA
): number {
  const estomago = bp.red.nodos[NODO_ESTOMAGO];
  const reserva = bp.red.nodos[NODO_RESERVA];
  const estMasa = luctContenedorMasaTotal(estomago);
  const resMasa = luctContenedorMasaTotal(reserva);
  const espacio = Math.max(0, ESTOMAGO_MAX_MASA - estMasa);
  const target = Math.min(Math.max(0, Math.floor(amount)), resMasa, espacio);
  const moved = swapMasaConservadaNodos(reserva, estomago, target);
  const nuevaEst = luctContenedorMasaTotal(estomago);
  if (nuevaEst <= ESTOMAGO_UMBRAL_HAMBRE || nuevaEst < ESTOMAGO_UMBRAL_SACIEDAD) {
    bp.hambre_gate = 1;
  }
  return moved;
}

const NODO_CEREBRO_UMBRAL_RECICLAJE = 220;

function reciclarMasaCerebroASensor(
  cerebro: LuctRed['nodos'][number],
  dst: LuctRed['nodos'][number],
  requested: number
): number {
  const interna = luctContenedorMasaTotal(cerebro) - cerebro.out_f6_c5;
  const exceso = Math.max(0, interna - NODO_CEREBRO_UMBRAL_RECICLAJE);
  let rem = Math.min(Math.max(0, Math.floor(requested)), exceso);
  if (rem === 0) return 0;

  // Extraer solo de filas de fondo toroidal (nunca F5=4, F6=5 ni F7=6) conservando Δ = 0
  const backRows = [11, 10, 9, 8, 7, 3, 2, 1, 0];
  const cols = [1, 7, 3, 6, 4];
  let recycled = 0;
  for (let ri = 0; ri < backRows.length && rem > 0; ri++) {
    const r = backRows[ri];
    for (let ci = 0; ci < cols.length && rem > 0; ci++) {
      const c = cols[ci];
      const avail = cerebro.m[r][c];
      if (avail > 0) {
        const take = Math.min(rem, avail);
        cerebro.m[r][c] -= take;
        dst.m[FILA_COMPUERTA_F6][4] += take;
        rem -= take;
        recycled += take;
      }
    }
  }
  return recycled;
}

export function luctBrainWriteInput(
  bp: LuctBrainPort,
  canal: LuctCanalEntrada,
  intensidadLogica: number
): void {
  const intensidad = Math.max(0, Math.floor(intensidadLogica));
  if (intensidad === 0) return;
  const nodoDestino =
    canal === CANAL_OJO_DER
      ? NODO_OJO_DER
      : canal === CANAL_TACTO_BUMPER
        ? NODO_TACTO
        : canal === CANAL_BRECHA_TAMANO
          ? NODO_BRECHA
          : canal === CANAL_CAP_IZQ
            ? NODO_CAP_IZQ
            : canal === CANAL_CAP_DER
              ? NODO_CAP_DER
              : canal === CANAL_OLFATO_IZQ
                ? NODO_OLFATO_IZQ
                : canal === CANAL_OLFATO_DER
                  ? NODO_OLFATO_DER
                  : NODO_OJO_IZQ;

  const nodoCerebro = bp.red.nodos[NODO_CEREBRO];
  if (
    canal === CANAL_CAP_IZQ ||
    canal === CANAL_CAP_DER ||
    canal === CANAL_OLFATO_IZQ ||
    canal === CANAL_OLFATO_DER
  ) {
    // Guarda anti-saturación: evita que las guías laterales C3/C6 eleven F5/F7 (>36) o F6 (>=54) en NODO_CEREBRO
    const f5Cerebro = luctContenedorSumaFila(nodoCerebro, 4);
    const f6Cerebro = luctContenedorSumaFila(nodoCerebro, FILA_COMPUERTA_F6);
    const f7Cerebro = luctContenedorSumaFila(nodoCerebro, 6);
    const f6Origen = luctContenedorSumaFila(
      bp.red.nodos[nodoDestino],
      FILA_COMPUERTA_F6
    );
    if (
      f6Cerebro >= 24 ||
      f6Origen >= 54 ||
      f5Cerebro >= 34 ||
      f7Cerebro >= 34
    ) {
      return;
    }
  }

  const carga = intensidad * bp.peso_por_bit;
  const recycled = reciclarMasaCerebroASensor(
    nodoCerebro,
    bp.red.nodos[nodoDestino],
    carga
  );
  const residual = carga - recycled;
  if (residual > 0) {
    luctRedInyectar(bp.red, nodoDestino, FILA_COMPUERTA_F6, residual);
  }
}

export function luctBrainTick(bp: LuctBrainPort): void {
  bp.paso_actual += 1;
  bp.adn20_previo = luctContenedorCruz20b(bp.red.nodos[NODO_CEREBRO]);

  if (bp.motor_activo) {
    for (let k = 0; k < LUCT_PORT_SUBTICKS; k++) {
      luctRedStep(bp.red);
    }

    const curDispIzq = bp.red.nodos[NODO_OJO_IZQ].total_disparos_f6;
    const curDispDer = bp.red.nodos[NODO_OJO_DER].total_disparos_f6;
    bp.ult_disp_izq = curDispIzq - bp.prev_disp_izq;
    bp.ult_disp_der = curDispDer - bp.prev_disp_der;
    bp.prev_disp_izq = curDispIzq;
    bp.prev_disp_der = curDispDer;

    const curF6Cer = bp.red.nodos[NODO_CEREBRO].out_f6_c5;
    const curC3Cer = bp.red.nodos[NODO_CEREBRO].flujo_c3_acum;
    const curC6Cer = bp.red.nodos[NODO_CEREBRO].flujo_c6_acum;
    bp.ult_f6_cer = curF6Cer - bp.prev_f6_cer;
    bp.ult_c3_cer = curC3Cer - bp.prev_c3_cer;
    bp.ult_c6_cer = curC6Cer - bp.prev_c6_cer;
    bp.prev_f6_cer = curF6Cer;
    bp.prev_c3_cer = curC3Cer;
    bp.prev_c6_cer = curC6Cer;

    const curF6Tacto = bp.red.nodos[NODO_TACTO].total_disparos_f6;
    const curF6Brecha = bp.red.nodos[NODO_BRECHA].total_disparos_f6;
    bp.ult_f6_tacto = curF6Tacto - bp.prev_f6_tacto;
    bp.ult_f6_brecha = curF6Brecha - bp.prev_f6_brecha;
    bp.prev_f6_tacto = curF6Tacto;
    bp.prev_f6_brecha = curF6Brecha;

    const curCapIzq = bp.red.nodos[NODO_CAP_IZQ].total_disparos_f6;
    const curCapDer = bp.red.nodos[NODO_CAP_DER].total_disparos_f6;
    bp.ult_disp_cap_izq = curCapIzq - bp.prev_disp_cap_izq;
    bp.ult_disp_cap_der = curCapDer - bp.prev_disp_cap_der;
    bp.prev_disp_cap_izq = curCapIzq;
    bp.prev_disp_cap_der = curCapDer;

    const curOlfIzq = bp.red.nodos[NODO_OLFATO_IZQ].total_disparos_f6;
    const curOlfDer = bp.red.nodos[NODO_OLFATO_DER].total_disparos_f6;
    bp.ult_disp_olf_izq = curOlfIzq - bp.prev_disp_olf_izq;
    bp.ult_disp_olf_der = curOlfDer - bp.prev_disp_olf_der;
    bp.prev_disp_olf_izq = curOlfIzq;
    bp.prev_disp_olf_der = curOlfDer;
  } else {
    bp.ult_disp_izq = 0;
    bp.ult_disp_der = 0;
    bp.ult_f6_cer = 0;
    bp.ult_c3_cer = 0;
    bp.ult_c6_cer = 0;
    bp.ult_f6_tacto = 0;
    bp.ult_f6_brecha = 0;
    bp.ult_disp_cap_izq = 0;
    bp.ult_disp_cap_der = 0;
    bp.ult_disp_olf_izq = 0;
    bp.ult_disp_olf_der = 0;
  }

  bp.historial_f6 = [...bp.historial_f6.slice(-31), bp.ult_f6_cer];
}

export function luctBrainReadOutput(bp: LuctBrainPort): LuctPortSnapshot {
  const masa_total = luctRedMasaTotal(bp.red);
  const delta_masa = masa_total - bp.red.masa_total_inyectada;
  const estomago_masa = luctContenedorMasaTotal(bp.red.nodos[NODO_ESTOMAGO]);
  const reserva_masa = luctContenedorMasaTotal(bp.red.nodos[NODO_RESERVA]);
  const agua_masa = luctContenedorMasaTotal(bp.red.nodos[NODO_AGUA]);
  const reserva_agua_masa = luctContenedorMasaTotal(bp.red.nodos[NODO_RESERVA_AGUA]);

  if (!bp.motor_activo) {
    return {
      f6: 0,
      c3: 0,
      c6: 0,
      adn20: 0,
      disparos_ojo_izq: 0,
      disparos_ojo_der: 0,
      f6_tacto: 0,
      f6_brecha: 0,
      disparos_cap_izq: 0,
      disparos_cap_der: 0,
      disparos_olfato_izq: 0,
      disparos_olfato_der: 0,
      estomago_masa,
      reserva_masa,
      hambre_gate: 0,
      agua_masa,
      reserva_agua_masa,
      sed_gate: 0,
      adn20_sello_comida: ADN20_SELLO_COMIDA,
      adn20_sello_agua: ADN20_SELLO_AGUA,
      masa_total,
      delta_masa,
      estado: ESTADO_REPOSO,
      accion: ACCION_AVANZAR,
      giro_neto: 0,
    };
  }

  const f6 = bp.ult_f6_cer;
  const c3 = bp.ult_c3_cer;
  const c6 = bp.ult_c6_cer;
  const f6_tacto = bp.ult_f6_tacto;
  const f6_brecha = bp.ult_f6_brecha;
  const disparos_cap_izq = bp.ult_disp_cap_izq;
  const disparos_cap_der = bp.ult_disp_cap_der;
  const disparos_olfato_izq = bp.ult_disp_olf_izq;
  const disparos_olfato_der = bp.ult_disp_olf_der;
  const adn20 = luctContenedorCruz20b(bp.red.nodos[NODO_CEREBRO]);
  const disparos_ojo_izq = bp.ult_disp_izq;
  const disparos_ojo_der = bp.ult_disp_der;

  // La vista (obstáculo cercano/asimétrico) siempre tiene prioridad sobre la guía 2D del núcleo
  const vistaActivaEnOjos =
    f6 > 0 || f6_tacto > 0 || f6_brecha > 0 || disparos_ojo_izq !== disparos_ojo_der;
  const olfatoAtraccion = vistaActivaEnOjos
    ? 0
    : (disparos_olfato_izq - disparos_olfato_der) * 27;
  const giro_neto = (disparos_ojo_izq - disparos_ojo_der) * 27 + (c3 - c6) - olfatoAtraccion;
  const diffC3C6 = Math.abs(c3 - c6);

  let estado: LuctEstadoArmonico;
  if (
    f6 === 0 &&
    c3 === 0 &&
    c6 === 0 &&
    disparos_ojo_izq === 0 &&
    disparos_ojo_der === 0 &&
    f6_tacto === 0 &&
    f6_brecha === 0 &&
    disparos_cap_izq === 0 &&
    disparos_cap_der === 0 &&
    disparos_olfato_izq === 0 &&
    disparos_olfato_der === 0
  ) {
    estado = ESTADO_REPOSO;
  } else if (
    disparos_ojo_izq === disparos_ojo_der &&
    disparos_olfato_izq === disparos_olfato_der &&
    diffC3C6 <= LUCT_PORT_TOL_ARMONICA &&
    (f6 > 0 || (adn20 !== 0 && adn20 === bp.adn20_previo))
  ) {
    estado = ESTADO_ARMONICO;
  } else {
    estado = ESTADO_INARMONICO;
  }

  let accion: LuctAccionMotora;
  if (f6 > 0 || f6_tacto > 0 || f6_brecha > 0) {
    accion = ACCION_FRENAR_ESQUIVAR;
  } else if (giro_neto > 0) {
    accion = ACCION_GIRO_DER;
  } else if (giro_neto < 0) {
    accion = ACCION_GIRO_IZQ;
  } else {
    accion = ACCION_AVANZAR;
  }

  return {
    f6,
    c3,
    c6,
    adn20,
    disparos_ojo_izq,
    disparos_ojo_der,
    f6_tacto,
    f6_brecha,
    disparos_cap_izq,
    disparos_cap_der,
    disparos_olfato_izq,
    disparos_olfato_der,
    estomago_masa,
    reserva_masa,
    hambre_gate: bp.hambre_gate,
    agua_masa,
    reserva_agua_masa,
    sed_gate: bp.sed_gate,
    adn20_sello_comida: ADN20_SELLO_COMIDA,
    adn20_sello_agua: ADN20_SELLO_AGUA,
    masa_total,
    delta_masa,
    estado,
    accion,
    giro_neto,
  };
}

/**
 * Funcional entero de Tensión Estructural: T_s(a, b) = floor((a * b) / (a + b)).
 * Si cualquiera de los canales es <= 0 devuelve 0 sin NaN, Infinity ni división por cero (CN2).
 */
export function structuralTensionFloor(a: number, b: number): number {
  const ai = Number.isFinite(a) ? Math.max(0, Math.floor(a)) : 0;
  const bi = Number.isFinite(b) ? Math.max(0, Math.floor(b)) : 0;
  if (ai <= 0 || bi <= 0) return 0;
  return Math.floor((ai * bi) / (ai + bi));
}

/**
 * Selector sin saltos condicionales (branchless) para salida = gate * directa + (1 - gate) * alternativa.
 */
export function branchlessSelect(gate: 0 | 1, directVal: number, altVal: number): number {
  return gate * directVal + (1 - gate) * altVal;
}

/**
 * Evalúa la balanza dual sobre el techo 63 = 7 × 9 mediante producto cruzado entero exacto:
 * lhs = freeA * freeB * (occA + occB)  vs  rhs = occA * occB * (freeA + freeB)
 */
export function evaluateBoundaryCrossGate(
  occAInput: number,
  occBInput: number
): StructuralTensionBoundaryEval {
  const occA = Number.isFinite(occAInput)
    ? Math.max(0, Math.min(LUCT_VALVE_CEILING, Math.floor(occAInput)))
    : 0;
  const occB = Number.isFinite(occBInput)
    ? Math.max(0, Math.min(LUCT_VALVE_CEILING, Math.floor(occBInput)))
    : 0;
  const freeA = LUCT_VALVE_CEILING - occA;
  const freeB = LUCT_VALVE_CEILING - occB;

  const tFree = structuralTensionFloor(freeA, freeB);
  const sOcc = structuralTensionFloor(occA, occB);

  const lhs = freeA * freeB * (occA + occB);
  const rhs = occA * occB * (freeA + freeB);
  const gate: 0 | 1 = lhs >= rhs ? 1 : 0;

  const diffTS = Math.abs(tFree - sOcc);
  const inCampo15Band = diffTS <= LUCT_CAMPO_15;
  const campo15Margin = Math.max(0, LUCT_CAMPO_15 - diffTS);

  return {
    occA,
    occB,
    freeA,
    freeB,
    tFree,
    sOcc,
    lhs,
    rhs,
    gate,
    inCampo15Band,
    campo15Margin,
  };
}

/**
 * Acopla la válvula dual de Tensión Estructural, el Campo 15 y el pulso 53,5 + 1/9
 * con las lecturas reales de NODO_ESTOMAGO, NODO_CEREBRO y memoria capacitiva espejo C.
 */
export function computeBeetleStructuralValve(params: {
  snapshot: LuctPortSnapshot;
  pasoActual: number;
  capContext?: {
    cargaFlancoIzq: number;
    cargaFlancoDer: number;
    cargaFrontalC: number;
  } | null;
  shadeInShadow?: boolean;
  depthContext?: {
    occFront: number;
    occLeft: number;
    occRight: number;
  } | null;
}): StructuralTensionValveResult {
  const { snapshot, pasoActual, capContext, shadeInShadow = false, depthContext } = params;

  const estomago = Math.max(0, Math.floor(snapshot.estomago_masa));
  const agua = Math.max(0, Math.floor(snapshot.agua_masa));
  const saciadoEnSombra =
    snapshot.hambre_gate === 0 && snapshot.sed_gate === 0 && shadeInShadow;
  const canExplore = estomago > 0 && !saciadoEnSombra;

  const antiStasis19Active =
    canExplore && pasoActual > 0 && pasoActual % LUCT_RESIDUE_MOD9 === 0;
  const attractor535Fp2 = canExplore ? LUCT_ATTRACTOR_535_FP2 : 0;

  // occA (0..53): urgencia metabólica interna (hambre o sed) + intención basal 53,5 + 1/9
  let occA = 0;
  if (canExplore) {
    if (snapshot.hambre_gate === 1 || snapshot.sed_gate === 1) {
      const defHambre = snapshot.hambre_gate === 1 ? Math.max(0, ESTOMAGO_MAX_MASA - estomago) : 0;
      const defSed = snapshot.sed_gate === 1 ? Math.max(0, AGUA_MAX_MASA - agua) : 0;
      const deficit = Math.max(defHambre, defSed);
      const urgency = Math.min(47, Math.floor((deficit * 47) / ESTOMAGO_MAX_MASA));
      const basalDrive = antiStasis19Active ? 6 : 5;
      occA = Math.min(53, urgency + basalDrive);
    } else {
      // Saciado e hidratado bajo luz directa: presión moderada para buscar sombra
      occA = antiStasis19Active ? 13 : 12;
    }
  }

  // occB (0..63): convergencia frontal F6 + mitad de carga capacitiva frontal C
  const f6Front = Math.max(snapshot.f6, snapshot.f6_tacto, snapshot.f6_brecha);
  const capFrontHalf = capContext ? Math.floor(Math.max(0, capContext.cargaFrontalC) / 2) : 0;
  const occB = Math.min(LUCT_VALVE_CEILING, f6Front + capFrontHalf);

  const boundary = evaluateBoundaryCrossGate(occA, occB);

  const capIzq = capContext ? Math.max(0, Math.floor(capContext.cargaFlancoIzq)) : 4;
  const capDer = capContext ? Math.max(0, Math.floor(capContext.cargaFlancoDer)) : 4;
  const occFlankIzq = Math.min(
    LUCT_VALVE_CEILING,
    capIzq + snapshot.disparos_ojo_izq * 6 + snapshot.disparos_cap_izq * 6
  );
  const occFlankDer = Math.min(
    LUCT_VALVE_CEILING,
    capDer + snapshot.disparos_ojo_der * 6 + snapshot.disparos_cap_der * 6
  );
  const freeIzq = LUCT_VALVE_CEILING - occFlankIzq;
  const freeDer = LUCT_VALVE_CEILING - occFlankDer;

  const tIzq = structuralTensionFloor(boundary.freeA, freeIzq);
  const tDer = structuralTensionFloor(boundary.freeA, freeDer);

  const antiStasisSign: 1 | -1 = capIzq <= capDer ? 1 : -1;

  let bestFlankSign: 1 | -1;
  if (tIzq > tDer) {
    bestFlankSign = 1;
  } else if (tDer > tIzq) {
    bestFlankSign = -1;
  } else if (snapshot.disparos_olfato_izq !== snapshot.disparos_olfato_der) {
    bestFlankSign = snapshot.disparos_olfato_izq > snapshot.disparos_olfato_der ? 1 : -1;
  } else {
    bestFlankSign = antiStasisSign;
  }

  const depthOccFront = depthContext
    ? Math.max(0, Math.min(LUCT_VALVE_CEILING, Math.floor(depthContext.occFront)))
    : 0;
  const depthFreeFront = LUCT_VALVE_CEILING - depthOccFront;
  const depthTensionTs = structuralTensionFloor(depthFreeFront, depthOccFront);
  const depthEquilibriumReached = depthOccFront >= 31;
  const depthOccLeft = depthContext
    ? Math.max(0, Math.min(LUCT_VALVE_CEILING, Math.floor(depthContext.occLeft)))
    : 0;
  const depthOccRight = depthContext
    ? Math.max(0, Math.min(LUCT_VALVE_CEILING, Math.floor(depthContext.occRight)))
    : 0;
  const depthTIzq = structuralTensionFloor(
    depthFreeFront,
    LUCT_VALVE_CEILING - depthOccLeft
  );
  const depthTDer = structuralTensionFloor(
    depthFreeFront,
    LUCT_VALVE_CEILING - depthOccRight
  );
  let depthSteerSign: -1 | 0 | 1 = 0;
  if (depthOccFront >= 8 && Math.abs(depthOccLeft - depthOccRight) >= 4) {
    depthSteerSign = depthTIzq >= depthTDer ? 1 : -1;
  }

  return {
    ...boundary,
    tIzq,
    tDer,
    freeIzq,
    freeDer,
    bestFlankSign,
    attractor535Fp2,
    antiStasis19Active,
    antiStasisSign,
    depthOccFront,
    depthFreeFront,
    depthTensionTs,
    depthEquilibriumReached,
    depthSteerSign,
  };
}

export function computeCadenciaF6(
  historialF6: readonly number[],
  ventana: number
): {
  pulsosActivos: number;
  pasosVentana: number;
  sumaEmitida: number;
  tasaPorcentaje: number;
  ultimoPatronBin: string;
} {
  const slice = historialF6.slice(-Math.max(1, ventana));
  const pulsosActivos = slice.filter((v) => v > 0).length;
  const sumaEmitida = slice.reduce((acc, v) => acc + v, 0);
  const tasaPorcentaje =
    slice.length > 0 ? Math.round((pulsosActivos / slice.length) * 100) : 0;
  const ultimoPatronBin =
    slice.length > 0 ? slice.map((v) => (v > 0 ? '1' : '0')).join('') : '0';
  return {
    pulsosActivos,
    pasosVentana: slice.length,
    sumaEmitida,
    tasaPorcentaje,
    ultimoPatronBin,
  };
}

export function hammingDistanceAdn20(a: number, b: number): number {
  let x = ((a ^ b) & 0xfffff) >>> 0;
  let cnt = 0;
  while (x !== 0) {
    x &= x - 1;
    cnt += 1;
  }
  return cnt;
}

export function formatAdn20Hex(adn20: number): string {
  return `0x${(adn20 & 0xfffff).toString(16).toUpperCase().padStart(5, '0')}`;
}

export function getEstadoArmonicoNombre(estado: LuctEstadoArmonico): string {
  switch (estado) {
    case ESTADO_ARMONICO:
      return 'ARMONICO';
    case ESTADO_INARMONICO:
      return 'INARMONICO';
    default:
      return 'REPOSO';
  }
}

export function getAccionMotoraNombre(accion: LuctAccionMotora): string {
  switch (accion) {
    case ACCION_FRENAR_ESQUIVAR:
      return 'FRENAR_ESQUIVAR';
    case ACCION_GIRO_DER:
      return 'GIRO_DER';
    case ACCION_GIRO_IZQ:
      return 'GIRO_IZQ';
    default:
      return 'AVANZAR';
  }
}

export function getCanonicalInputs(
  escenario: EscenarioCanonico,
  pesoPorBit: PesoPorBitCal = LUCT_PORT_PESO_BIT
): {
  izq: number;
  der: number;
  etiqueta: string;
  sombraCromaDescartado: number;
} {
  // Con peso=6, el umbral exacto 54 requiere 9 bits (9*6=54); con peso=9 requiere 6 bits (6*9=54)
  const bitsUmbral = pesoPorBit === 9 ? 6 : 9;

  if (escenario === 'sombra') {
    // Pulso frontal con Lectura Sombra |RGB - B/N|: 9 pixeles con obstáculo de luminancia + 6 pixeles con ruido puro de color
    const pixeles: RgbPixelInput[] = Array.from({ length: 15 }, (_, idx) =>
      idx < bitsUmbral
        ? { r: 210, g: 165, b: 195 } // luminancia 190 >= 112 (sólido frontal)
        : { r: 120, g: 45, b: 45 } // luminancia 70 < 112 (color sin sólido)
    );
    const sombra = evaluarLecturaSombraRgbBn(pixeles, 112);
    const cfg = createDefaultFichaPuenteCV3();
    cfg.pesoPorBit = pesoPorBit;
    const zeroC = new Array(15).fill(0);
    const ev = evaluarGrillaDual(sombra.grillaL, zeroC, cfg, 0);
    return {
      izq: ev.bitsActivos,
      der: ev.bitsActivos,
      etiqueta: 'Lectura Sombra (|RGB − B/N|)',
      sombraCromaDescartado: sombra.cromaDescartadaTotal,
    };
  }

  switch (escenario) {
    case 'izq':
      return {
        izq: bitsUmbral,
        der: 0,
        etiqueta: 'Obstáculo Izquierdo',
        sombraCromaDescartado: 0,
      };
    case 'der':
      return {
        izq: 0,
        der: bitsUmbral,
        etiqueta: 'Obstáculo Derecho',
        sombraCromaDescartado: 0,
      };
    case 'frontal':
      return {
        izq: bitsUmbral,
        der: bitsUmbral,
        etiqueta: 'Muro Frontal Simétrico',
        sombraCromaDescartado: 0,
      };
    default:
      return {
        izq: 0,
        der: 0,
        etiqueta: 'Pasillo Libre',
        sombraCromaDescartado: 0,
      };
  }
}

export const CORRIDOR_LOOP_TRACK: readonly CorridorSegment[] = [
  { id: 0, escenario: 'libre', etiqueta: 'Tramo Libre' },
  { id: 1, escenario: 'libre', etiqueta: 'Tramo Libre' },
  { id: 2, escenario: 'izq', etiqueta: 'Obstáculo Izquierdo' },
  { id: 3, escenario: 'libre', etiqueta: 'Recuperación' },
  { id: 4, escenario: 'libre', etiqueta: 'Tramo Libre' },
  { id: 5, escenario: 'der', etiqueta: 'Obstáculo Derecho' },
  { id: 6, escenario: 'libre', etiqueta: 'Recuperación' },
  { id: 7, escenario: 'sombra', etiqueta: 'Sombra Frontal sin Color' },
  { id: 8, escenario: 'frontal', etiqueta: 'Muro Frontal' },
  { id: 9, escenario: 'libre', etiqueta: 'Maniobra Libre' },
  { id: 10, escenario: 'izq', etiqueta: 'Obstáculo Izquierdo' },
  { id: 11, escenario: 'der', etiqueta: 'Obstáculo Derecho' },
];

export function evaluarColisionEscenario(
  escenario: EscenarioCanonico,
  accion: LuctAccionMotora
): boolean {
  if (escenario === 'izq') {
    return accion !== ACCION_GIRO_DER && accion !== ACCION_FRENAR_ESQUIVAR;
  }
  if (escenario === 'der') {
    return accion !== ACCION_GIRO_IZQ && accion !== ACCION_FRENAR_ESQUIVAR;
  }
  if (escenario === 'frontal' || escenario === 'sombra') {
    return accion !== ACCION_FRENAR_ESQUIVAR;
  }
  return false;
}

export function ejecutarPasoEscenario(
  bp: LuctBrainPort,
  escenario: EscenarioCanonico,
  overrideInputs?: { izq: number; der: number }
): LuctTraceEntry {
  const canon = getCanonicalInputs(escenario, bp.peso_por_bit);
  const izq = overrideInputs ? Math.max(0, Math.floor(overrideInputs.izq)) : canon.izq;
  const der = overrideInputs ? Math.max(0, Math.floor(overrideInputs.der)) : canon.der;

  luctBrainWriteInput(bp, CANAL_OJO_IZQ, izq);
  luctBrainWriteInput(bp, CANAL_OJO_DER, der);
  luctBrainTick(bp);
  const snap = luctBrainReadOutput(bp);

  const colision = evaluarColisionEscenario(escenario, snap.accion);
  if (colision) {
    if (bp.motor_activo) {
      bp.choques_con_on += 1;
    } else {
      bp.choques_con_off += 1;
    }
  }

  return {
    paso_actual: bp.paso_actual,
    motor_activo: bp.motor_activo,
    escenario,
    entrada_izq: izq,
    entrada_der: der,
    carga_izq: izq * bp.peso_por_bit,
    carga_der: der * bp.peso_por_bit,
    f6: snap.f6,
    c3: snap.c3,
    c6: snap.c6,
    disparos_ojo_izq: snap.disparos_ojo_izq,
    disparos_ojo_der: snap.disparos_ojo_der,
    adn20: snap.adn20,
    adn20_hex: formatAdn20Hex(snap.adn20),
    giro_neto: snap.giro_neto,
    estado: snap.estado,
    estado_nombre: getEstadoArmonicoNombre(snap.estado),
    accion: snap.accion,
    accion_nombre: getAccionMotoraNombre(snap.accion),
    masa_total: snap.masa_total,
    delta_masa: snap.delta_masa,
    colision_detectada: colision,
  };
}

export function describeActiveDecoderRule(
  snap: LuctPortSnapshot,
  motorActivo: boolean
): {
  titulo: string;
  detalle: string;
} {
  if (!motorActivo) {
    return {
      titulo: 'CONTROL CAUSAL DESCONECTADO (Motor OFF)',
      detalle:
        'luct_red_step omitido → salidas en 0 → Regla 4 por defecto: AVANZAR sin evasión (choque contra obstáculos).',
    };
  }
  if (snap.f6 > 0) {
    return {
      titulo: `F6 = ${snap.f6} > 0 → Regla 1 activa: FRENAR / ESQUIVAR`,
      detalle:
        'Los flujos entrantes superaron el techo 54 en F6 del integrador central → maniobra evasiva frontal.',
    };
  }
  if (snap.giro_neto > 0) {
    return {
      titulo: `giro_neto = +${snap.giro_neto} → Regla 2 activa: GIRO DERECHA`,
      detalle: `(${snap.disparos_ojo_izq} − ${snap.disparos_ojo_der})×27 + (${snap.c3} − ${snap.c6}) = +${snap.giro_neto} > 0 → desvío opuesto al ojo izquierdo.`,
    };
  }
  if (snap.giro_neto < 0) {
    return {
      titulo: `giro_neto = ${snap.giro_neto} → Regla 3 activa: GIRO IZQUIERDA`,
      detalle: `(${snap.disparos_ojo_izq} − ${snap.disparos_ojo_der})×27 + (${snap.c3} − ${snap.c6}) = ${snap.giro_neto} < 0 → desvío opuesto al ojo derecho.`,
    };
  }
  return {
    titulo: 'F6 = 0 y giro_neto = 0 → Regla 4 activa: AVANZAR',
    detalle:
      'Sin disparo frontal ni asimetría lateral neta en los ductos C3/C6 → marcha recta.',
  };
}

export function getDefaultAdn20Patterns(): Adn20PatternEntry[] {
  return [
    {
      id: 'pat_frontal_canonico',
      etiqueta: 'Muro Frontal / Convergencia (9,9 × 6 = 54,54)',
      adn20: 0x00070,
      adn20_hex: '0x00070',
      origen: 'Canónico N6 (4 sub-ticks)',
    },
    {
      id: 'pat_perturbado_1b',
      etiqueta: 'Perturbación Simétrica (+1 bit)',
      adn20: 0x00071,
      adn20_hex: '0x00071',
      origen: 'Referencia dH = 1',
    },
    {
      id: 'pat_reposo_nulo',
      etiqueta: 'Silencio Basal / Reposo',
      adn20: 0x00000,
      adn20_hex: '0x00000',
      origen: 'Sin carga en Cruz 20B',
    },
  ];
}

/**
 * Ejecuta la Matriz de Calibración Determinista en t = 1 (§6.1) para 0, 6, 9 y 15 bits con pesoPorBit = 6.
 */
export function runCalibracion5x3Suite(): Calibracion5x3Row[] {
  const casos = [
    { caso: 'Reposo absoluto', bits: 0, outEsperado: 0, retornoEsperado: 0, saldoEsperado: 0 },
    { caso: 'Sub-umbral capacitivo', bits: 6, outEsperado: 0, retornoEsperado: 6, saldoEsperado: 30 },
    { caso: 'Umbral exacto de disparo', bits: 9, outEsperado: 27, retornoEsperado: 6, saldoEsperado: 21 },
    { caso: 'Grilla 5×3 llena (15 bits)', bits: 15, outEsperado: 63, retornoEsperado: 6, saldoEsperado: 21 },
  ];

  const cfgPuente = createDefaultFichaPuenteCV3();
  const grillaCZero = new Array(15).fill(0);

  return casos.map((item, idx) => {
    const grillaL = buildGrid5x3WithBits(item.bits);
    const ev = evaluarGrillaDual(grillaL, grillaCZero, cfgPuente, idx);

    const cont = luctContenedorInit(
      luctConfigDefault('LUCT_START_COMPLETO_N6', 'LUCT_F7_PEDAL_ACTIVO')
    );
    luctContenedorInyectarC5(cont, 5, ev.cargaInyectable);
    luctContenedorStep(cont);

    const f5 = luctContenedorSumaFila(cont, 4);
    const f6 = luctContenedorSumaFila(cont, 5);
    const total = luctContenedorMasaTotal(cont);
    const deltaMasa = total - ev.cargaInyectable;

    const pass =
      ev.bitsActivos === item.bits &&
      ev.cargaInyectable === item.bits * 6 &&
      cont.out_f6_c5 === item.outEsperado &&
      f5 === item.retornoEsperado &&
      f6 === item.saldoEsperado &&
      deltaMasa === 0;

    return {
      caso: item.caso,
      bits: item.bits,
      cargaInyectada: ev.cargaInyectable,
      outF6C5: cont.out_f6_c5,
      outEsperado: item.outEsperado,
      retornoF5: f5,
      retornoEsperado: item.retornoEsperado,
      saldoF6: f6,
      saldoEsperado: item.saldoEsperado,
      deltaMasa,
      pass,
    };
  });
}

/**
 * Ejecuta los 4 controles negativos obligatorios (§6.2).
 */
export function runControlesNegativosCN1aCN4(): ControlNegativoResult[] {
  // CN1: Ruptura SWAP deliberada debe producir Δ != 0
  const c1 = luctContenedorInit(
    luctConfigDefault('LUCT_START_COMPLETO_N6', 'LUCT_F7_PEDAL_ACTIVO')
  );
  luctContenedorInyectarC5(c1, 5, 54);
  luctContenedorStep(c1);
  c1.m[4][4] += 1; // mutación SWAP roto
  const deltaRoto = luctContenedorMasaTotal(c1) - c1.masa_inyectada;
  const cn1Pass = deltaRoto !== 0;

  // CN2: Violación de guarda F7 bajo LUCT_F7_GUARDA_00 -> F7 == 0x00 y Δ == 0
  const c2 = luctContenedorInit(
    luctConfigDefault('LUCT_START_COMPLETO_N6', 'LUCT_F7_GUARDA_00')
  );
  luctContenedorInyectarC5(c2, 6, 54); // intento directo sobre fila 6 (F7)
  luctContenedorStep(c2);
  const f7Masa = luctContenedorSumaFila(c2, 6);
  const deltaC2 = luctContenedorMasaTotal(c2) - c2.masa_inyectada;
  const cn2Pass = f7Masa === 0 && deltaC2 === 0;

  // CN3: Saturación de frontera occA + occB > 63 en C3/C6
  const tkSat = luctAduanaEvaluar(12, 64);
  const tkPerm = luctAduanaEvaluar(12, 63);
  const cn3Pass =
    tkSat.estado === 'ADUANA_ENLACE_SATURADO' &&
    tkPerm.estado === 'ADUANA_ENLACE_PERMEABLE';

  // CN4: Corte causal MOTOR OFF frente a 15 bits (90 unidades por ojo)
  const bp4 = luctBrainOpen();
  luctBrainSetCausal(bp4, false);
  const tr4 = ejecutarPasoEscenario(bp4, 'frontal', { izq: 15, der: 15 });
  const cn4Pass =
    tr4.f6 === 0 &&
    tr4.c3 === 0 &&
    tr4.c6 === 0 &&
    tr4.adn20 === 0 &&
    tr4.disparos_ojo_izq === 0 &&
    tr4.disparos_ojo_der === 0 &&
    tr4.accion === ACCION_AVANZAR &&
    bp4.choques_con_off === 1 &&
    tr4.delta_masa === 0;

  return [
    {
      id: 'CN1',
      titulo: 'Ruptura de conservación SWAP',
      medido: `Δ=${deltaRoto}`,
      criterio: 'Δ ≠ 0 detectado inmediatamente',
      pass: cn1Pass,
    },
    {
      id: 'CN2',
      titulo: 'Violación de guarda F7 (GUARDA_00)',
      medido: `F7=${f7Masa} · Δ=${deltaC2}`,
      criterio: 'Desvía a F8 · F7 == 0x00',
      pass: cn2Pass,
    },
    {
      id: 'CN3',
      titulo: 'Saturación frontera en enlace (occ > 63)',
      medido: `occ=64:${tkSat.estado} / occ=63:${tkPerm.estado}`,
      criterio: 'Cierra frontera > 63',
      pass: cn3Pass,
    },
    {
      id: 'CN4',
      titulo: 'Corte causal del motor (MOTOR OFF)',
      medido: `out=${tr4.f6} · accion=${tr4.accion_nombre} · choquesOFF=${bp4.choques_con_off}`,
      criterio: 'Salidas en 0 y colisión OFF=1',
      pass: cn4Pass,
    },
  ];
}

export function runLuctPortsAuditSuite(): LuctPortAuditResult[] {
  // 1. T_PORT_SIN_TOCAR_MOTOR (100 pasos mixtos, delta_masa == 0)
  const bp1 = luctBrainOpen();
  const seq: readonly EscenarioCanonico[] = ['libre', 'izq', 'der', 'frontal'];
  let maxAbsDelta = 0;
  for (let p = 0; p < 100; p++) {
    const tr = ejecutarPasoEscenario(bp1, seq[p % seq.length]);
    maxAbsDelta = Math.max(maxAbsDelta, Math.abs(tr.delta_masa));
  }
  const pass1 = maxAbsDelta === 0;

  // 2. T_PORT_CALIBRACION_5X3_T1
  const calRows = runCalibracion5x3Suite();
  const passCal = calRows.length === 4 && calRows.every((r) => r.pass);

  // 3. T_PORT_ASIMETRIA (9, 0 con peso 6 -> 54, 0)
  const bp2 = luctBrainOpen();
  const t2 = ejecutarPasoEscenario(bp2, 'izq');
  const pass2 =
    t2.disparos_ojo_izq === 1 &&
    t2.disparos_ojo_der === 0 &&
    t2.f6 === 0 &&
    t2.giro_neto === 27 &&
    t2.estado === ESTADO_INARMONICO &&
    t2.accion === ACCION_GIRO_DER &&
    t2.delta_masa === 0;

  // 4. T_PORT_CHOQUE_FRONTAL (9, 9 con peso 6 -> 54, 54)
  const bp3 = luctBrainOpen();
  const t3 = ejecutarPasoEscenario(bp3, 'frontal');
  const pass3 =
    t3.disparos_ojo_izq === 1 &&
    t3.disparos_ojo_der === 1 &&
    t3.f6 === 27 &&
    t3.giro_neto === 0 &&
    t3.estado === ESTADO_ARMONICO &&
    t3.accion === ACCION_FRENAR_ESQUIVAR &&
    t3.delta_masa === 0;

  // 5. T_PORT_CONTROLES_CN1_CN4
  const cns = runControlesNegativosCN1aCN4();
  const passCn = cns.length === 4 && cns.every((c) => c.pass);

  // 6. T_PORT_MEMORIA_ADN20
  const patronGuardado = t3.adn20;
  const patronPerturbado = (patronGuardado ^ 0x00003) & 0xfffff;
  const dId = hammingDistanceAdn20(t3.adn20, patronGuardado);
  const dPert = hammingDistanceAdn20(t3.adn20, patronPerturbado);
  const pass5 = patronGuardado !== 0 && dId === 0 && dPert > 0;

  return [
    {
      id: 'T_PORT_SIN_TOCAR_MOTOR',
      pass: pass1,
      resumen: 'Núcleo C99 inmutable + 100 pasos mixtos Δ = 0 (peso=6)',
      evidencia: `max|Δ|=${maxAbsDelta} | SHA256(.h)=${FROZEN_AUTOMATA_H_SHA256.slice(0, 12)}…`,
    },
    {
      id: 'T_PORT_CALIBRACION_5X3_T1',
      pass: passCal,
      resumen: 'Matriz 5×3 (0/6/9/15 bits × 6) → out(0,0,27,63) Δ=0',
      evidencia: calRows.map((r) => `${r.bits}b→${r.outF6C5}`).join(' | '),
    },
    {
      id: 'T_PORT_ASIMETRIA',
      pass: pass2,
      resumen: 'Estímulo (9,0 × 6 = 54,0) → GIRO_DER (+27)',
      evidencia: `dL=${t2.disparos_ojo_izq} dR=${t2.disparos_ojo_der} f6=${t2.f6} giro=${t2.giro_neto} adn20=${t2.adn20_hex}`,
    },
    {
      id: 'T_PORT_CHOQUE_FRONTAL',
      pass: pass3,
      resumen: 'Estímulo (9,9 × 6 = 54,54) → FRENAR_ESQUIVAR (F6=27)',
      evidencia: `dL=${t3.disparos_ojo_izq} dR=${t3.disparos_ojo_der} f6=${t3.f6} giro=${t3.giro_neto} adn20=${t3.adn20_hex}`,
    },
    {
      id: 'T_PORT_CONTROLES_CN1_CN4',
      pass: passCn,
      resumen: 'Controles Negativos CN1..CN4 verificados',
      evidencia: cns.map((c) => `${c.id}:${c.pass ? 'OK' : 'FAIL'}`).join(' | '),
    },
    {
      id: 'T_PORT_MEMORIA_ADN20',
      pass: pass5,
      resumen: 'Hamming ADN20 exacto (dH=0 idéntico, dH>0 perturbado)',
      evidencia: `adn20=${t3.adn20_hex} dH(id)=${dId} dH(pert)=${dPert}`,
    },
  ];
}

export function buildTrazaAuditJson(
  traza: LuctTraceEntry[],
  bp: LuctBrainPort
): string {
  const payload = {
    especificacion: 'luct_ports v1.1 CV3 (Grilla Dual 5x3, pesoPorBit=6, Opción A)',
    configuracion: {
      start_mode: 'LUCT_START_COMPLETO_N6',
      f7_mode: 'LUCT_F7_PEDAL_ACTIVO',
      peso_bit: bp.peso_por_bit,
      subticks_por_paso: LUCT_PORT_SUBTICKS,
      tol_armonica: LUCT_PORT_TOL_ARMONICA,
    },
    nucleo_congelado_sha256: {
      luct_automata_h: FROZEN_AUTOMATA_H_SHA256,
      luct_automata_c: FROZEN_AUTOMATA_C_SHA256,
    },
    resumen_sesion: {
      paso_actual: bp.paso_actual,
      motor_activo: bp.motor_activo,
      choques_con_on: bp.choques_con_on,
      choques_con_off: bp.choques_con_off,
      masa_total_actual: luctRedMasaTotal(bp.red),
      masa_total_inyectada: bp.red.masa_total_inyectada,
      delta_masa: luctRedMasaTotal(bp.red) - bp.red.masa_total_inyectada,
    },
    pasos: traza,
  };
  return JSON.stringify(payload, null, 2);
}
