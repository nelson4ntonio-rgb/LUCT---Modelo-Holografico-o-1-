/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * INTEGRADOR DE CAMINO EN ANILLO MODULAR (MOD 12, Δ = 0) Y ESCOTOTAXIS DE UMBRAL DE CUEVA
 *
 * Referencias neuroetológicas verificables:
 *  - Müller & Wehner (1988, PNAS) y Wehner, Michel & Antonsen (1996, J. Exp. Biol.):
 *    integración de camino y retorno vectorial en hormigas del desierto Cataglyphis.
 *  - Seelig & Jayaraman (2015, Nature): brújula en anillo (ring attractor) en el cuerpo
 *    elipsoidal de Drosophila.
 *  - Stone et al. (2017, Current Biology): circuito anatómicamente restringido de células
 *    CPU4 del complejo central en abejas para integración de camino y retorno a 180°.
 *
 * Reglas aritméticas estrictas (sin coordenadas X/Z globales ni rutas predefinidas):
 *  - Anillo de 12 sectores (coincidente con las 12 filas de un contenedor LUCT).
 *  - Opuesto a 180° del sector k: (k + 6) mod 12.
 *  - Conservación estricta Δ = 0: cada sector parte en 9 (12 × 9 = 108 unidades totales);
 *    cada pulso de avance en el sector k transfiere 1 unidad desde (k + 6) mod 12 hacia k,
 *    manteniendo sectors[k] + sectors[(k + 6) mod 12] === 18 y suma total === 108 (Δ = 0).
 */

import type { CaveInvariantTHIDS } from './luct_ports_engine';
import type { BinocularShadowTriangulation } from './luct_3d_dotfly_world';

export const RING12_SECTORS = 12;
export const RING12_OPPOSITE_OFFSET = 6;
export const RING12_BASELINE = 9;
export const RING12_TOTAL_MASS = RING12_SECTORS * RING12_BASELINE; // 12 × 9 = 108
export const RING12_MAX_SECTOR = RING12_BASELINE * 2; // 18 por eje opuesto
export const RING12_DEFAULT_STRIDE_M = 0.42; // 9 pulsos × 0,42 m = 3,78 m por eje (> 5,3 m diagonal)

export type Ring12AnchorKind = 'NINGUNO' | 'AVISTAMIENTO_CUEVA' | 'BAJO_TECHO';

export interface PathRing12State {
  /** Masa entera por sector (0..18). Invariante: sectors[k] + sectors[(k+6)%12] === 18 y suma === 108 */
  sectors: number[];
  totalMass: number;
  deltaMasa: number;
  /** Sector de rumbo actual (0..11) derivado únicamente del ángulo de brújula yaw */
  currentSector: number;
  /** Sector dominante de retorno hacia la cueva (0..11), o -1 si el vector neto es 0 */
  returnSector: number;
  /** Magnitud neta del vector de alejamiento (0..54): suma de max(0, sectors[i] - 9) */
  netDisplacement: number;
  /** Carga acumulada en mitad izquierda (sectores +1..+5 mod 12) del vector de retorno */
  leftHalfReturn: number;
  /** Carga acumulada en mitad derecha (sectores +7..+11 mod 12) del vector de retorno */
  rightHalfReturn: number;
  /** Peso de retorno frontal exacto (d = 0) y trasero exacto a 180° (d = 6) */
  frontReturn: number;
  backReturn: number;
  /** Sesgo angular continuo (-1..+1: >0 gira izquierda, <0 gira derecha) */
  steerBias: number;
  /** Pulsos discretos de guía lateral hacia C3 / C6 (0..8 bits) */
  guideIzqBits: number;
  guideDerBits: number;
  /** True si el anillo registró al menos una cueva o salida bajo techo */
  homeRegistered: boolean;
  anchorKind: Ring12AnchorKind;
  /** Odómetro idiotético de avance propio (m), sin leer X/Z globales */
  strideAccumM: number;
  totalTransfers: number;
  lastEventLabel: string;
}

/**
 * Convierte un ángulo de brújula yawRad (en radianes, +yaw = giro a izquierda CCW)
 * al sector modular discreto k ∈ {0..11} (30° por sector).
 */
export function yawRadToSector12(yawRad: number): number {
  const twoPi = Math.PI * 2;
  const norm = ((yawRad % twoPi) + twoPi) % twoPi;
  return Math.round((norm / twoPi) * RING12_SECTORS) % RING12_SECTORS;
}

/**
 * Opuesto exacto a 180° en el anillo modular de 12 sectores: (k + 6) mod 12.
 */
export function oppositeSector12(sector: number): number {
  const k = ((Math.floor(sector) % RING12_SECTORS) + RING12_SECTORS) % RING12_SECTORS;
  return (k + RING12_OPPOSITE_OFFSET) % RING12_SECTORS;
}

export function createPathRing12State(): PathRing12State {
  return {
    sectors: new Array<number>(RING12_SECTORS).fill(RING12_BASELINE),
    totalMass: RING12_TOTAL_MASS,
    deltaMasa: 0,
    currentSector: 0,
    returnSector: -1,
    netDisplacement: 0,
    leftHalfReturn: 0,
    rightHalfReturn: 0,
    frontReturn: 0,
    backReturn: 0,
    steerBias: 0,
    guideIzqBits: 0,
    guideDerBits: 0,
    homeRegistered: false,
    anchorKind: 'NINGUNO',
    strideAccumM: 0,
    totalTransfers: 0,
    lastEventLabel: 'ANILLO_SIN_ANCLAJE',
  };
}

export function resetPathRing12State(state: PathRing12State): void {
  const fresh = createPathRing12State();
  state.sectors = fresh.sectors;
  state.totalMass = fresh.totalMass;
  state.deltaMasa = fresh.deltaMasa;
  state.currentSector = fresh.currentSector;
  state.returnSector = fresh.returnSector;
  state.netDisplacement = fresh.netDisplacement;
  state.leftHalfReturn = fresh.leftHalfReturn;
  state.rightHalfReturn = fresh.rightHalfReturn;
  state.frontReturn = fresh.frontReturn;
  state.backReturn = fresh.backReturn;
  state.steerBias = fresh.steerBias;
  state.guideIzqBits = fresh.guideIzqBits;
  state.guideDerBits = fresh.guideDerBits;
  state.homeRegistered = fresh.homeRegistered;
  state.anchorKind = fresh.anchorKind;
  state.strideAccumM = fresh.strideAccumM;
  state.totalTransfers = fresh.totalTransfers;
  state.lastEventLabel = fresh.lastEventLabel;
}

function recomputeRing12Metrics(state: PathRing12State, currentSector: number): void {
  const curK =
    ((Math.floor(currentSector) % RING12_SECTORS) + RING12_SECTORS) % RING12_SECTORS;
  state.currentSector = curK;

  let sumMass = 0;
  let netDisp = 0;
  let bestRetSec = -1;
  let bestRetW = 0;

  let leftRet = 0;
  let rightRet = 0;
  let frontRet = 0;
  let backRet = 0;

  for (let j = 0; j < RING12_SECTORS; j++) {
    const val = state.sectors[j];
    sumMass += val;
    if (val > RING12_BASELINE) {
      netDisp += val - RING12_BASELINE;
    }

    // Peso de retorno hacia el sector j: si el insecto se alejó en (j + 6) mod 12,
    // sectors[(j + 6) mod 12] > sectors[j], por lo que el retorno apunta hacia j.
    const opp = (j + RING12_OPPOSITE_OFFSET) % RING12_SECTORS;
    const retW = Math.max(0, state.sectors[opp] - state.sectors[j]);
    if (retW > bestRetW) {
      bestRetW = retW;
      bestRetSec = j;
    }

    if (retW > 0) {
      const d = (j - curK + RING12_SECTORS) % RING12_SECTORS;
      if (d === 0) {
        frontRet += retW;
      } else if (d >= 1 && d <= 5) {
        leftRet += retW;
      } else if (d === 6) {
        backRet += retW;
      } else {
        rightRet += retW;
      }
    }
  }

  state.totalMass = sumMass;
  state.deltaMasa = sumMass - RING12_TOTAL_MASS;
  state.netDisplacement = netDisp;
  state.returnSector = netDisp > 0 ? bestRetSec : -1;
  state.leftHalfReturn = leftRet;
  state.rightHalfReturn = rightRet;
  state.frontReturn = frontRet;
  state.backReturn = backRet;

  if (!state.homeRegistered || netDisp === 0) {
    state.steerBias = 0;
    state.guideIzqBits = 0;
    state.guideDerBits = 0;
    return;
  }

  const diffLR = leftRet - rightRet;
  const totalRet = Math.max(1, leftRet + rightRet + frontRet + backRet);

  let steer = 0;
  if (diffLR === 0 && backRet > 0 && frontRet === 0) {
    // Oposición exacta a 180°: ruptura determinista para girar de vuelta sin estasis
    steer = 0.92;
  } else if (diffLR !== 0) {
    const raw = diffLR / totalRet;
    const sign = diffLR > 0 ? 1 : -1;
    // Si el hogar queda mayoritariamente detrás, reforzar el par de giro para completar la media vuelta
    const mag = backRet > frontRet ? Math.max(0.55, Math.abs(raw)) : Math.abs(raw);
    steer = Number(Math.max(-1, Math.min(1, sign * mag)).toFixed(3));
  } else {
    // Alineado directo hacia el sector de retorno (d = 0)
    steer = 0;
  }

  state.steerBias = steer;
  if (steer >= 0.08) {
    state.guideIzqBits = Math.min(8, Math.max(5, Math.round(5 + steer * 3)));
    state.guideDerBits = 0;
  } else if (steer <= -0.08) {
    state.guideDerBits = Math.min(8, Math.max(5, Math.round(5 + -steer * 3)));
    state.guideIzqBits = 0;
  } else {
    state.guideIzqBits = 0;
    state.guideDerBits = 0;
  }
}

/**
 * Fija el acumulador del anillo en 0 neto (todos los sectores en 9 -> suma 108, Δ = 0)
 * cuando el escarabajo está bajo techo o sale de su cueva.
 */
export function zeroPathRing12AtCave(
  state: PathRing12State,
  yawRad: number,
  anchorKind: Ring12AnchorKind = 'BAJO_TECHO'
): PathRing12State {
  for (let i = 0; i < RING12_SECTORS; i++) {
    state.sectors[i] = RING12_BASELINE;
  }
  state.strideAccumM = 0;
  state.homeRegistered = true;
  state.anchorKind = anchorKind;
  state.lastEventLabel = anchorKind === 'BAJO_TECHO' ? 'CERO_BAJO_TECHO' : 'CERO_ANCLADO';
  recomputeRing12Metrics(state, yawRadToSector12(yawRad));
  return state;
}

/**
 * Registra una cueva avistada a distancia (THIDS = 11111) sin haber entrado aún bajo techo:
 * fija un desplazamiento inicial conservativo Δ = 0 en el opuesto (kCave + 6) mod 12
 * para que el retorno apunte hacia el rumbo donde se vio la cueva.
 */
export function registerCaveSightingInRing12(
  state: PathRing12State,
  yawRad: number,
  caveSteerBias: number,
  initialPulses = 3
): PathRing12State {
  const caveYaw = yawRad + caveSteerBias * 0.55;
  const kCave = yawRadToSector12(caveYaw);
  const kOpp = oppositeSector12(kCave);
  const clampedPulses = Math.max(1, Math.min(RING12_BASELINE, Math.floor(initialPulses)));

  for (let i = 0; i < RING12_SECTORS; i++) {
    state.sectors[i] = RING12_BASELINE;
  }
  // Transferencia conservativa Δ = 0: resta en kCave y suma en kOpp = (kCave + 6) mod 12
  state.sectors[kCave] -= clampedPulses;
  state.sectors[kOpp] += clampedPulses;
  state.strideAccumM = 0;
  state.homeRegistered = true;
  state.anchorKind = 'AVISTAMIENTO_CUEVA';
  state.lastEventLabel = `CUEVA_VISTA_S${kCave}`;
  recomputeRing12Metrics(state, yawRadToSector12(yawRad));
  return state;
}

/**
 * Transfiere exactamente 1 unidad conservativa (Δ = 0) desde (k + 6) mod 12 hacia k
 * en el anillo modular de 12 sectores.
 */
export function transferOnePulseRing12(state: PathRing12State, sector: number): boolean {
  const k = ((Math.floor(sector) % RING12_SECTORS) + RING12_SECTORS) % RING12_SECTORS;
  const opp = oppositeSector12(k);
  if (state.sectors[opp] > 0 && state.sectors[k] < RING12_MAX_SECTOR) {
    state.sectors[k] += 1;
    state.sectors[opp] -= 1;
    state.totalTransfers += 1;
    return true;
  }
  return false;
}

/**
 * Avanza un paso del integrador de camino en anillo modular (mod 12, Δ = 0):
 * - Si está bajo techo en sombra, fija el anillo en 0 neto (9 en cada sector, suma 108).
 * - Si aún no registró refugio y avista THIDS = 11111, ancla el rumbo de esa cueva.
 * - Al avanzar una distancia propia forwardDistM (sin leer X/Z globales), transfiere
 *   1 unidad por zancada desde (k + 6) mod 12 hacia k.
 */
export function stepPathRing12Integrator(
  state: PathRing12State,
  params: {
    yawRad: number;
    forwardDistM: number;
    underRoofInShadow: boolean;
    caveSighted?: boolean;
    caveSteerBias?: number;
    stridePerPulseM?: number;
    explicitPulses?: number;
  }
): PathRing12State {
  const {
    yawRad,
    forwardDistM,
    underRoofInShadow,
    caveSighted = false,
    caveSteerBias = 0,
    stridePerPulseM = RING12_DEFAULT_STRIDE_M,
    explicitPulses,
  } = params;

  const curK = yawRadToSector12(yawRad);

  // 1) Bajo techo en sombra: el insecto está dentro de su cueva -> acumulador en 0 neto (Δ = 0)
  if (underRoofInShadow) {
    return zeroPathRing12AtCave(state, yawRad, 'BAJO_TECHO');
  }

  // 2) Primer avistamiento de cueva THIDS=11111 (o refresco antes de haber entrado nunca bajo techo)
  if (
    caveSighted &&
    (!state.homeRegistered ||
      (state.anchorKind === 'AVISTAMIENTO_CUEVA' && Math.abs(caveSteerBias) <= 0.28))
  ) {
    return registerCaveSightingInRing12(state, yawRad, caveSteerBias, 3);
  }

  // 3) Integración de avance propio en el sector k -> transferencia 1 a 1 desde (k + 6) mod 12
  let pulsesToTransfer = 0;
  if (typeof explicitPulses === 'number') {
    pulsesToTransfer = Math.max(0, Math.floor(explicitPulses));
  } else if (state.homeRegistered && forwardDistM > 0.0005) {
    state.strideAccumM += forwardDistM;
    const stride = Math.max(0.05, stridePerPulseM);
    while (state.strideAccumM >= stride) {
      state.strideAccumM -= stride;
      pulsesToTransfer += 1;
    }
  }

  if (pulsesToTransfer > 0) {
    let moved = 0;
    for (let p = 0; p < pulsesToTransfer; p++) {
      if (transferOnePulseRing12(state, curK)) {
        moved += 1;
      }
    }
    if (moved > 0) {
      state.lastEventLabel = `PASO_S${curK}_+${moved}`;
    }
  }

  recomputeRing12Metrics(state, curK);
  return state;
}

// ============================================================================
// CIERRE DEL UMBRAL DE ENTRADA (< 0,60 m) POR ESCOTOTAXIS FRONTAL Y REPOSO BAJO TECHO
// ============================================================================

export type CaveEntryPhase =
  | 'INACTIVO'
  | 'BUSCANDO'
  | 'ENGANCHE_THIDS_11111'
  | 'ESCOTOTAXIS_UMBRAL'
  | 'CRUZANDO_UMBRAL'
  | 'REFUGIO_BAJO_TECHO';

export interface CaveEntryScototaxisState {
  phase: CaveEntryPhase;
  /** True cuando el escarabajo está enganchado a una cueva o cruzando el umbral por escototaxis */
  active: boolean;
  /** Ticks restantes del cerrojo de umbral tras enganchar THIDS = 11111 */
  latchTicks: number;
  /** Ticks acumulados en modo continuo de umbral (límite de seguridad para evitar bloqueo) */
  thresholdHoldCount: number;
  /** Ticks acumulados con techo dorsal confirmado (para cruzar completamente el vano) */
  underRoofTicks: number;
  /** True si debe suprimir la evasión de muro contra los pilares laterales al cruzar el vano */
  suppressWallAvoidance: boolean;
  /** True únicamente cuando el cuerpo ya cruzó el vano y está a cubierto en sombra bajo techo */
  confirmedRestUnderRoof: boolean;
  /** Dirección de escototaxis centrada en la sombra de la fila inferior (-1..+1) */
  steerBias: number;
  guideIzqBits: number;
  guideDerBits: number;
}

export function createCaveEntryScototaxisState(): CaveEntryScototaxisState {
  return {
    phase: 'INACTIVO',
    active: false,
    latchTicks: 0,
    thresholdHoldCount: 0,
    underRoofTicks: 0,
    suppressWallAvoidance: false,
    confirmedRestUnderRoof: false,
    steerBias: 0,
    guideIzqBits: 0,
    guideDerBits: 0,
  };
}

export function resetCaveEntryScototaxisState(state: CaveEntryScototaxisState): void {
  Object.assign(state, createCaveEntryScototaxisState());
}

/**
 * Evalúa el cierre de entrada a cueva (< 0,60 m) por escototaxis frontal:
 * - Al enganchar THIDS = 11111 abre el cerrojo de umbral.
 * - Al cruzar < 0,60 m (cuando T sale por arriba de u = 0 o I/D salen del borde),
 *   mantiene avance recto por oscuridad centrada en fila inferior (H = 1, S = 1)
 *   sin reactivar evasión de muro contra los pilares laterales.
 * - Solo confirma reposo (0,00 m/s) cuando el cuerpo cruzó el vano bajo techo y sombra.
 */
export function stepCaveEntryScototaxis(
  state: CaveEntryScototaxisState,
  params: {
    hambreGate: 0 | 1;
    sedGate: 0 | 1;
    dorsalInShadow: boolean;
    dorsalUnderRoof: boolean;
    dorsalUnderRoofFullBody?: boolean;
    caveNow: CaveInvariantTHIDS;
    shadowTri?: BinocularShadowTriangulation | null;
    totalFloorShadowDark: number;
    touchingWallOrObs: boolean;
  }
): CaveEntryScototaxisState {
  const {
    hambreGate,
    sedGate,
    dorsalInShadow,
    dorsalUnderRoof,
    dorsalUnderRoofFullBody = false,
    caveNow,
    shadowTri = null,
    totalFloorShadowDark,
    touchingWallOrObs,
  } = params;

  // 1) Si tiene hambre o sed, el modo refugio se desactiva por completo
  if (hambreGate === 1 || sedGate === 1) {
    resetCaveEntryScototaxisState(state);
    return state;
  }

  // 2) Confirmación dorsal bajo techo en sombra (no sombra proyectada exterior)
  if (dorsalUnderRoof && dorsalInShadow) {
    state.underRoofTicks = Math.min(20, state.underRoofTicks + 1);
    const fullyInside = dorsalUnderRoofFullBody || state.underRoofTicks >= 5;
    if (fullyInside) {
      state.phase = 'REFUGIO_BAJO_TECHO';
      state.active = false;
      state.latchTicks = 0;
      state.thresholdHoldCount = 0;
      state.suppressWallAvoidance = false;
      state.confirmedRestUnderRoof = true;
      state.steerBias = 0;
      state.guideIzqBits = 0;
      state.guideDerBits = 0;
      return state;
    }

    // Ya tocó techo sobre el centro, avanzar unos decímetros más para meter todo el cuerpo dentro del vano
    state.phase = 'CRUZANDO_UMBRAL';
    state.active = true;
    state.suppressWallAvoidance = !touchingWallOrObs;
    state.confirmedRestUnderRoof = false;
    state.steerBias = 0;
    state.guideIzqBits = 0;
    state.guideDerBits = 0;
    return state;
  }

  state.underRoofTicks = 0;
  state.confirmedRestUnderRoof = false;

  // 3) Enganche directo de cueva cerrada (T H I D S = 11111)
  if (caveNow.isCave && caveNow.huecoH === 1) {
    state.phase = 'ENGANCHE_THIDS_11111';
    state.active = true;
    state.latchTicks = 42;
    state.thresholdHoldCount = 0;
    state.suppressWallAvoidance = Math.abs(caveNow.steerBias) <= 0.65 && !touchingWallOrObs;
    state.steerBias = caveNow.steerBias;
    state.guideIzqBits = caveNow.guideIzqBits;
    state.guideDerBits = caveNow.guideDerBits;
    return state;
  }

  // 4) Tramo de umbral (< 0,60 m) tras enganchar THIDS = 11111:
  //    T puede caer a 0 (techo sobre u = 0) o I/D salir del borde, pero el hueco central sigue abierto (H = 1)
  //    y hay sombra frontal en la fila inferior (S = 1 o totalFloorShadowDark >= 12 o sombra dorsal exterior).
  const centerFloorDarkPresent =
    caveNow.sombraS === 1 ||
    totalFloorShadowDark >= 12 ||
    dorsalInShadow ||
    Boolean(shadowTri?.detected);

  if (
    state.latchTicks > 0 &&
    caveNow.huecoH === 1 &&
    centerFloorDarkPresent &&
    !touchingWallOrObs &&
    state.thresholdHoldCount < 56
  ) {
    state.thresholdHoldCount += 1;
    state.latchTicks =
      caveNow.sombraS === 1
        ? Math.max(state.latchTicks - 1, 14)
        : Math.max(0, state.latchTicks - 1);

    const rawBias = shadowTri?.detected
      ? shadowTri.steerBias
      : Math.abs(caveNow.steerBias) > 0.04
        ? caveNow.steerBias
        : 0;
    const clampedBias = Number(Math.max(-0.52, Math.min(0.52, rawBias)).toFixed(3));

    state.phase = 'ESCOTOTAXIS_UMBRAL';
    state.active = true;
    state.suppressWallAvoidance = true;
    state.steerBias = clampedBias;

    // Avance predominantemente recto hacia la oscuridad centrada en u = 2
    if (clampedBias >= 0.14) {
      state.guideIzqBits = Math.min(7, Math.max(5, Math.round(5 + clampedBias * 3)));
      state.guideDerBits = 0;
    } else if (clampedBias <= -0.14) {
      state.guideDerBits = Math.min(7, Math.max(5, Math.round(5 + -clampedBias * 3)));
      state.guideIzqBits = 0;
    } else {
      state.guideIzqBits = 0;
      state.guideDerBits = 0;
    }
    return state;
  }

  // Si aparece muro sólido (H = 0) o choque real, liberar cerrojo de inmediato
  state.phase = 'BUSCANDO';
  state.active = false;
  state.latchTicks = 0;
  state.thresholdHoldCount = 0;
  state.suppressWallAvoidance = false;
  state.steerBias = 0;
  state.guideIzqBits = 0;
  state.guideDerBits = 0;
  return state;
}
