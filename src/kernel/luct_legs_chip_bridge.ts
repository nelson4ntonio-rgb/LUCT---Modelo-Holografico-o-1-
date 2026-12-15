/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PUENTE MOTOR PARALELO DE LAS 6 PATAS Celula9B (CHIPS 137 / 101 / 1001 / 108)
 * - Opera en O(1) con aritmética entera pura (cero Math.sin / Math.cos).
 * - Lee flujo_c3_acum (flanco izquierdo) y flujo_c6_acum (flanco derecho) en bus paralelo
 *   desde NODO_CEREBRO sin decaimiento 1/2, 1/4, 1/8.
 * - Mantiene 6 estructuras Celula9B reales de 9 bytes (I1..I3, D1..D3) y prueba causal
 *   de silenciado individual por pata o por ducto C3/C6.
 */

export const LEG_IDS = [
  'pata_i1',
  'pata_d1',
  'pata_i2',
  'pata_d2',
  'pata_i3',
  'pata_d3',
] as const;

export type LegId = (typeof LEG_IDS)[number];

export interface LegMeta {
  id: LegId;
  etiqueta: string;
  flank: 'IZQ' | 'DER';
  pairIndex: 0 | 1 | 2; // 0: frontal (d2/d6), 1: medio (d3/d7), 2: trasero (d4/d8)
  tripodGroup: 0 | 1; // 0: I1+D2+I3, 1: D1+I2+D3
}

/**
 * Orden alineado exactamente con `legPivots` en Escarabajo3DDotFlyViewport.tsx:
 * zOffsets [-0.14, 0.04, 0.22] x sides [-1 (izq), +1 (der)]
 */
export const LEG_META_LIST: readonly LegMeta[] = [
  { id: 'pata_i1', etiqueta: 'I1', flank: 'IZQ', pairIndex: 0, tripodGroup: 0 },
  { id: 'pata_d1', etiqueta: 'D1', flank: 'DER', pairIndex: 0, tripodGroup: 1 },
  { id: 'pata_i2', etiqueta: 'I2', flank: 'IZQ', pairIndex: 1, tripodGroup: 1 },
  { id: 'pata_d2', etiqueta: 'D2', flank: 'DER', pairIndex: 1, tripodGroup: 0 },
  { id: 'pata_i3', etiqueta: 'I3', flank: 'IZQ', pairIndex: 2, tripodGroup: 0 },
  { id: 'pata_d3', etiqueta: 'D3', flank: 'DER', pairIndex: 2, tripodGroup: 1 },
];

export interface LegChipTelemetry {
  id: LegId;
  etiqueta: string;
  flank: 'IZQ' | 'DER';
  tripodGroup: 0 | 1;
  muted: boolean;
  c9Clk: number; // 0..6 (0 = anclaje Chip 1001)
  anchorLock: boolean; // true cuando c9Clk === 0 o contacto táctil
  chipDigit: number; // d2/d6, d3/d7 o d4/d8 (0..9)
  partnerSum9: number; // d_izq + d_der === 9 verificado
  sweepRad: number; // rotación Y del pivote derivada de enteros (sin Math.sin)
  swingLiftM: number; // elevación vertical en fase de balanceo (0 en apoyo)
  ductLoad: number; // carga C3 o C6 leída en paralelo (0..63)
}

export interface SixLegsBridgeState {
  /** Búfer plano contiguo de 6 × 9 = 54 bytes (Celula9B: s[0..5], v_c3, v_c6, c9_clk) */
  celulas54B: Uint8Array;
  pasoTick: number;
  paso136: number; // 1..136
  chip101Gate: 0 | 1;
  chip137A: number; // (73 * paso - 1) % 10000
  chip137B: number; // 9999 - A
  mutedLegs: boolean[]; // [6]
  muteDuctC3: boolean;
  muteDuctC6: boolean;
  legs: LegChipTelemetry[];
  /** Empuje efectivo por flanco (0..1) considerando patas activas vs silenciadas */
  effectiveThrustIzq: number;
  effectiveThrustDer: number;
  /** Sesgo angular derivado del desbalance mecánico si se silencia una o más patas */
  causalTurnBiasRadSec: number;
  /** Factor de velocidad resultante de las patas activas (0..1) */
  causalSpeedScale: number;
  /** Máscara de flujo motor (0 = 0x00 anclado por ocupación SWAP en F6 / vuelo recogido; 1 = habilitado) */
  flowMaskMotor: 0 | 1;
  /** Postura de patas en aire: true = recogidas bajo tórax (conmutadas a élitros) */
  legsTuckedForFlight: boolean;
}

export function createSixLegsBridgeState(): SixLegsBridgeState {
  const celulas54B = new Uint8Array(6 * 9);
  // Inicializar relojes mod 7 escalonados por trípode (0 vs 3) para estabilidad estática
  for (let i = 0; i < 6; i++) {
    const base = i * 9;
    const meta = LEG_META_LIST[i];
    celulas54B[base + 0] = 1;
    celulas54B[base + 6] = meta.flank === 'IZQ' ? 1 : 0; // v_c3
    celulas54B[base + 7] = meta.flank === 'DER' ? 1 : 0; // v_c6
    celulas54B[base + 8] = meta.tripodGroup === 0 ? 1 : 4; // c9_clk inicial en 1..6
  }

  return {
    celulas54B,
    pasoTick: 0,
    paso136: 1,
    chip101Gate: 1,
    chip137A: 72,
    chip137B: 9927,
    mutedLegs: [false, false, false, false, false, false],
    muteDuctC3: false,
    muteDuctC6: false,
    legs: LEG_META_LIST.map((m) => ({
      id: m.id,
      etiqueta: m.etiqueta,
      flank: m.flank,
      tripodGroup: m.tripodGroup,
      muted: false,
      c9Clk: m.tripodGroup === 0 ? 1 : 4,
      anchorLock: false,
      chipDigit: m.pairIndex === 0 ? (m.flank === 'IZQ' ? 0 : 9) : m.pairIndex === 1 ? (m.flank === 'IZQ' ? 7 : 2) : (m.flank === 'IZQ' ? 2 : 7),
      partnerSum9: 9,
      sweepRad: 0,
      swingLiftM: 0,
      ductLoad: 0,
    })),
    effectiveThrustIzq: 1,
    effectiveThrustDer: 1,
    causalTurnBiasRadSec: 0,
    causalSpeedScale: 1,
    flowMaskMotor: 1,
    legsTuckedForFlight: false,
  };
}

export function resetSixLegsBridgeState(state: SixLegsBridgeState): void {
  const fresh = createSixLegsBridgeState();
  state.celulas54B.set(fresh.celulas54B);
  state.pasoTick = 0;
  state.paso136 = 1;
  state.chip101Gate = 1;
  state.chip137A = fresh.chip137A;
  state.chip137B = fresh.chip137B;
  state.mutedLegs = [...fresh.mutedLegs];
  state.muteDuctC3 = false;
  state.muteDuctC6 = false;
  state.legs = fresh.legs;
  state.effectiveThrustIzq = 1;
  state.effectiveThrustDer = 1;
  state.causalTurnBiasRadSec = 0;
  state.causalSpeedScale = 1;
  state.flowMaskMotor = 1;
  state.legsTuckedForFlight = false;
}

/**
 * Ejecuta 1 paso entero del lazo motor paralelo de las 6 patas Celula9B:
 * - Chip 108: escala amplitud por flanco desde C3 (izq) y C6 (der).
 * - Chip 101: conmutador booleano gate = paso & 1 y 1 - gate entre trípodes.
 * - Chip 137: A = (73 * paso - 1) % 10000, B = 9999 - A -> pares d2/d6, d3/d7, d4/d8 (suma = 9).
 * - Chip 1001: c9_clk mod 7 == 0 o colisión táctil -> máscara 0x00 (anclaje firme en tierra).
 * - En vuelo: conmuta C3/C6 hacia élitros (patas recogidas en reposo o cadencia suave 35% de aterrizaje).
 */
export function stepSixLegsChipBridge(
  state: SixLegsBridgeState,
  params: {
    motorActivo: boolean;
    c3Flow: number;
    c6Flow: number;
    speedMps: number;
    yawRate: number;
    isTouching: boolean;
    hambreGate: 0 | 1;
    flowMaskMotor?: 0 | 1;
    airborne?: boolean;
    airLegsMode?: 'RECOGIDAS' | 'CADENCIA_SUAVE';
  }
): SixLegsBridgeState {
  const isAirborne = params.airborne === true;
  const tuckForFlight = isAirborne && (params.airLegsMode ?? 'RECOGIDAS') === 'RECOGIDAS';
  const airAmplitudeScale = isAirborne ? (tuckForFlight ? 0 : 0.35) : 1;
  state.legsTuckedForFlight = tuckForFlight;

  const flowMask: 0 | 1 =
    !params.motorActivo || params.flowMaskMotor === 0 || tuckForFlight ? 0 : 1;
  state.flowMaskMotor = flowMask;

  const isMoving =
    flowMask === 1 && (Math.abs(params.speedMps) > 0.08 || Math.abs(params.yawRate) > 0.08);

  if (isMoving) {
    // El hambre eleva discretamente el ritmo de marcha (paso +2 vs +1)
    state.pasoTick += params.hambreGate === 1 ? 2 : 1;
  }

  const paso136 = 1 + (state.pasoTick % 136);
  state.paso136 = paso136;

  // Chip 101: operador biestable gate vs 1 - gate
  const gate: 0 | 1 = (paso136 & 1) as 0 | 1;
  state.chip101Gate = gate;

  // Chip 137: A = (73 * paso - 1) % 10000, B = 9999 - A
  const A = (73 * paso136 - 1) % 10000;
  const B = 9999 - A;
  state.chip137A = A;
  state.chip137B = B;

  const digitsA: [number, number, number] = [
    Math.floor(A / 100) % 10, // d2: par frontal izq
    Math.floor(A / 10) % 10, // d3: par medio izq
    A % 10, // d4: par trasero izq
  ];
  const digitsB: [number, number, number] = [
    Math.floor(B / 100) % 10, // d6: par frontal der
    Math.floor(B / 10) % 10, // d7: par medio der
    B % 10, // d8: par trasero der
  ];

  // Bus paralelo desde C3 / C6 de NODO_CEREBRO (Chip 108)
  const baseDrive = isMoving ? 24 : 0;
  const ductIzqVal = state.muteDuctC3
    ? 0
    : Math.min(63, baseDrive + Math.min(36, Math.floor(params.c3Flow)));
  const ductDerVal = state.muteDuctC6
    ? 0
    : Math.min(63, baseDrive + Math.min(36, Math.floor(params.c6Flow)));

  let activeLeftCount = 0;
  let activeRightCount = 0;

  for (let i = 0; i < 6; i++) {
    const meta = LEG_META_LIST[i];
    const base = i * 9;
    const isMuted = state.mutedLegs[i] || (meta.flank === 'IZQ' ? state.muteDuctC3 : state.muteDuctC6);

    // Reloj c9_clk mod 7 sin ramas en Celula9B
    const prevClk = state.celulas54B[base + 8] & 0x07;
    const nextClkRaw = isMoving ? prevClk + 1 : prevClk;
    const ge7 = nextClkRaw >= 7 ? 1 : 0;
    const nextClk = nextClkRaw * (1 - ge7);
    state.celulas54B[base + 8] = nextClk;

    const ductLoad = isMuted || tuckForFlight ? 0 : meta.flank === 'IZQ' ? ductIzqVal : ductDerVal;
    state.celulas54B[base + 6] = meta.flank === 'IZQ' ? ductLoad : 0;
    state.celulas54B[base + 7] = meta.flank === 'DER' ? ductLoad : 0;

    // Registro de choque/saturación en s[0] & enlace
    const over = params.isTouching && meta.pairIndex === 0 ? 1 : 0;
    const digit = meta.flank === 'IZQ' ? digitsA[meta.pairIndex] : digitsB[meta.pairIndex];
    const partnerDigit = meta.flank === 'IZQ' ? digitsB[meta.pairIndex] : digitsA[meta.pairIndex];
    const partnerSum9 = digit + partnerDigit;

    // Chip 1001: c9_clk == 0 o choque/silenciado o flow_mask == 0x00 (SWAP en F6 / patas recogidas) -> anclaje
    const moveMask = flowMask === 1 && !isMuted && isMoving && nextClk !== 0 && over === 0 ? 1 : 0;
    const anchorLock = moveMask === 0;

    // Actualizar bytes internos Celula9B con carga entera (sin floats en estado 9 B)
    state.celulas54B[base + meta.pairIndex] = isMuted || flowMask === 0 ? 0 : (digit * 6) & 0x3f;
    state.celulas54B[base + 3] = moveMask ? (paso136 & 0x3f) : 0;
    state.celulas54B[base + 4] = (state.celulas54B[base + 4] + (moveMask & 1)) & 0x3f;
    state.celulas54B[base + 5] = gate;

    if (!isMuted) {
      if (meta.flank === 'IZQ') activeLeftCount += 1;
      else activeRightCount += 1;
    }

    // Chip 101 + Chip 137: alternancia de trípode y barrido discreto (enteros -9..+9 sobre 9)
    const inSwingPhase = meta.tripodGroup === 0 ? gate === 1 : 1 - gate === 1;
    const centeredOdd = digit * 2 - 9; // {-9,-7,-5,-3,-1,+1,+3,+5,+7,+9}
    const signTripod = inSwingPhase ? 1 : -1;
    const flankScale = isMuted
      ? 0
      : Math.min(1.25, Math.max(0.28, ductLoad / 42));

    const sweepRad =
      isMuted || flowMask === 0
        ? 0
        : isMoving
          ? (centeredOdd / 9) * 0.24 * signTripod * flankScale * airAmplitudeScale
          : 0;
    const swingLiftM =
      moveMask === 1 && inSwingPhase ? 0.036 * airAmplitudeScale : 0;

    state.legs[i] = {
      id: meta.id,
      etiqueta: meta.etiqueta,
      flank: meta.flank,
      tripodGroup: meta.tripodGroup,
      muted: isMuted,
      c9Clk: nextClk,
      anchorLock,
      chipDigit: digit,
      partnerSum9,
      sweepRad,
      swingLiftM,
      ductLoad,
    };
  }

  const effectiveThrustIzq = activeLeftCount / 3;
  const effectiveThrustDer = activeRightCount / 3;
  state.effectiveThrustIzq = effectiveThrustIzq;
  state.effectiveThrustDer = effectiveThrustDer;

  // En vuelo los élitros asumen el empuje principal; en tierra mandan las 6 patas
  if (isAirborne) {
    state.causalTurnBiasRadSec = 0;
    state.causalSpeedScale = params.motorActivo ? 1 : 0;
  } else {
    // Si flowMask == 0x00 (SWAP en F6 / respiro 55), el empuje motor cae a 0 por ocupación de sustrato
    state.causalTurnBiasRadSec =
      flowMask === 0 ? 0 : (effectiveThrustDer - effectiveThrustIzq) * 1.65;
    state.causalSpeedScale =
      flowMask === 0 ? 0 : Math.min(1, (effectiveThrustIzq + effectiveThrustDer) * 0.5);
  }

  return state;
}
