/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * SOLUCIONADOR DE CABEZA ROTATORIA Y CONDICIONES (LUCT / 20:21 / CAMPO 15)
 * - La cabeza (eyeCamL, eyeCamR, antenas) gira independiente de las 6 patas Celula9B.
 * - Mirar NO mueve las patas: el cuerpo solo gira o avanza cuando la comparación de bits (L vs C)
 *   y la memoria 36×36 verifican una condición válida (cabe + olor / sombra / menor C).
 * - Rompe el equilibrio visual en esquinas (L ≈ R) barriendo 5 sectores (-60°..+60°) hasta elegir ruta.
 */

import { CapacitiveMemoryState, worldToCapCell } from './luct_capacitive_map';
import { ROOM_HALF_SIZE } from './luct_3d_dotfly_world';
import { StructuralTensionValveResult, structuralTensionFloor } from './luct_ports_engine';

export const HEAD_SECTOR_ANGLES_RAD = [-1.05, -0.52, 0.0, 0.52, 1.05] as const; // -60° .. +60°
export const HEAD_CRUISE_ANGLES_RAD = [-0.28, 0.0, 0.28, 0.0] as const; // Barrido suave sin Math.sin

export type BeetleConditionGoalType = 'OLOR' | 'SOMBRA' | 'EXPLORAR' | null;

export interface HeadSectorSample {
  sectorIdx: number;
  relYawRad: number;
  cabe: boolean;
  freeBitCols: number;
  shadowBits: number;
  odorBits: number;
  memCOcc: number;
  tFreeSector: number;
  observedTick: number;
  conditionMet: boolean;
}

export interface HeadConditionSolverState {
  headYaw: number;
  sweepIdx: number;
  sweepDir: 1 | -1;
  cornerScanActive: boolean;
  scanTicksDone: number;
  scanCooldownTicks: number;
  visualEquilibrium: boolean;
  goalHeadingYaw: number | null;
  goalConditionType: BeetleConditionGoalType;
  legsHoldForScan: boolean;
  sectors: HeadSectorSample[];
}

export function createHeadConditionSolverState(): HeadConditionSolverState {
  return {
    headYaw: 0,
    sweepIdx: 2,
    sweepDir: 1,
    cornerScanActive: false,
    scanTicksDone: 0,
    scanCooldownTicks: 0,
    visualEquilibrium: false,
    goalHeadingYaw: null,
    goalConditionType: null,
    legsHoldForScan: false,
    sectors: HEAD_SECTOR_ANGLES_RAD.map((ang, idx) => ({
      sectorIdx: idx,
      relYawRad: ang,
      cabe: true,
      freeBitCols: 5,
      shadowBits: 0,
      odorBits: 0,
      memCOcc: 4,
      tFreeSector: 20,
      observedTick: 0,
      conditionMet: false,
    })),
  };
}

export function resetHeadConditionSolverState(state: HeadConditionSolverState): void {
  const fresh = createHeadConditionSolverState();
  Object.assign(state, fresh);
}

export function wrapAngleRad(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

function closestHeadSectorIdx(relYaw: number): number {
  let bestIdx = 2;
  let bestDist = Infinity;
  for (let i = 0; i < HEAD_SECTOR_ANGLES_RAD.length; i++) {
    const d = Math.abs(HEAD_SECTOR_ANGLES_RAD[i] - relYaw);
    if (d < bestDist) {
      bestDist = d;
      bestIdx = i;
    }
  }
  return bestIdx;
}

/**
 * Evalúa memoria capacitiva C (36×36, 30 cm/celda) en la dirección de un sector de cabeza,
 * sin usar raycasts externos ni cálculos trigonométricos de ancho.
 */
function sampleCapMemoryAlongSector(
  capMemory: CapacitiveMemoryState,
  pose: { x: number; z: number; yaw: number },
  relYawRad: number
): { memCOcc: number; memShadow: number } {
  const ang = pose.yaw + relYawRad;
  const selfIdx = worldToCapCell(pose.x, pose.z).idx;
  let peakOcc = 0;
  let peakShadow = 0;

  for (const dist of [0.32, 0.62]) {
    const wx = pose.x - Math.sin(ang) * dist;
    const wz = pose.z - Math.cos(ang) * dist;
    if (
      wx <= -ROOM_HALF_SIZE + 0.08 ||
      wx >= ROOM_HALF_SIZE - 0.08 ||
      wz <= -ROOM_HALF_SIZE + 0.08 ||
      wz >= ROOM_HALF_SIZE - 0.08
    ) {
      peakOcc = Math.max(peakOcc, 54);
    } else {
      const c = worldToCapCell(wx, wz);
      const rec = c.idx === selfIdx ? 0 : Math.floor(capMemory.recorrido[c.idx] / 3);
      const occ = Math.min(63, capMemory.muros[c.idx] + rec);
      if (occ > peakOcc) peakOcc = occ;
      if (capMemory.sombra[c.idx] > peakShadow) peakShadow = capMemory.sombra[c.idx];
    }
  }

  return { memCOcc: peakOcc, memShadow: peakShadow };
}

export function stepHeadConditionSolver(
  state: HeadConditionSolverState,
  params: {
    motorActivo: boolean;
    pasoActual: number;
    pose: { x: number; z: number; yaw: number; speed: number };
    bitsL: number;
    bitsR: number;
    cabe: boolean;
    freeBitCols: number;
    floorShadowDarkness: number;
    inShadowNow: boolean;
    hambreGate: 0 | 1;
    sedGate?: 0 | 1;
    inFocoTarget?: boolean;
    estomagoMasa: number;
    olfIzqBits: number;
    olfDerBits: number;
    valve: StructuralTensionValveResult;
    capMemory: CapacitiveMemoryState;
  }
): HeadConditionSolverState {
  const {
    motorActivo,
    pasoActual,
    pose,
    bitsL,
    bitsR,
    cabe,
    freeBitCols,
    floorShadowDarkness,
    inShadowNow,
    hambreGate,
    sedGate = 0,
    inFocoTarget = false,
    estomagoMasa,
    olfIzqBits,
    olfDerBits,
    valve,
    capMemory,
  } = params;

  if (state.scanCooldownTicks > 0) {
    state.scanCooldownTicks -= 1;
  }

  const saciadoEnSombra = hambreGate === 0 && sedGate === 0 && inShadowNow;
  if (!motorActivo || estomagoMasa <= 0 || saciadoEnSombra) {
    state.headYaw = 0;
    state.sweepIdx = 2;
    state.cornerScanActive = false;
    state.scanTicksDone = 0;
    state.legsHoldForScan = false;
    state.visualEquilibrium = false;
    state.goalHeadingYaw = null;
    state.goalConditionType = null;
    return state;
  }

  if (inFocoTarget) {
    state.headYaw = 0;
    state.sweepIdx = 2;
    state.cornerScanActive = false;
    state.scanTicksDone = 0;
    state.legsHoldForScan = false;
    state.visualEquilibrium = false;
    state.goalHeadingYaw = null;
    state.goalConditionType = null;
    return state;
  }

  // 1. Detectar equilibrio visual frontal (L ≈ R con ocupación simétrica) o bloqueo sin salida clara
  const symmetricWall = bitsL >= 5 && bitsR >= 5 && Math.abs(bitsL - bitsR) <= 2;
  const symmetricValveTrap =
    valve.gate === 0 && Math.abs(valve.tIzq - valve.tDer) <= 2 && Math.abs(pose.speed) < 0.45;
  state.visualEquilibrium = symmetricWall || symmetricValveTrap || (!cabe && Math.abs(pose.speed) < 0.35);

  // 2. Actualizar lectura del sector que la cabeza acaba de observar en 2D
  const curSectorIdx = closestHeadSectorIdx(state.headYaw);
  const odorTotal = olfIzqBits + olfDerBits;
  const shadowBitsCur = floorShadowDarkness >= 40 ? Math.min(63, Math.floor(floorShadowDarkness / 8)) : 0;

  for (let i = 0; i < state.sectors.length; i++) {
    const s = state.sectors[i];
    const mem = sampleCapMemoryAlongSector(capMemory, pose, s.relYawRad);
    s.memCOcc = mem.memCOcc;
    s.tFreeSector = structuralTensionFloor(valve.freeA, 63 - mem.memCOcc);

    if (i === curSectorIdx) {
      s.cabe = cabe;
      s.freeBitCols = freeBitCols;
      s.shadowBits = Math.max(shadowBitsCur, mem.memShadow);
      s.odorBits = odorTotal;
      s.observedTick = pasoActual;
    } else {
      // Sectores vecinos conservan memoria de sombra C reciente
      s.shadowBits = Math.max(Math.floor(s.shadowBits * 0.75), mem.memShadow);
    }

    const condMet =
      s.cabe &&
      s.memCOcc < 52 &&
      (hambreGate === 1 || sedGate === 1
        ? s.odorBits > 0 || s.tFreeSector >= 8
        : s.shadowBits > 0 || s.tFreeSector >= 10);
    s.conditionMet = condMet;
  }

  // 3. Si ya alcanzamos el rumbo objetivo elegido, o si la cámara calórica guía activamente sobre un rumbo EXPLORAR, limpiarlo
  if (state.goalHeadingYaw !== null) {
    const errYaw = Math.abs(wrapAngleRad(state.goalHeadingYaw - pose.yaw));
    const overriddenByCaloric =
      state.goalConditionType === 'EXPLORAR' &&
      (hambreGate === 1 || sedGate === 1) &&
      odorTotal > 0;
    if (
      errYaw < 0.18 ||
      overriddenByCaloric ||
      (state.visualEquilibrium && state.scanCooldownTicks === 0)
    ) {
      state.goalHeadingYaw = null;
      state.goalConditionType = null;
    }
  }

  // 4. Activar barrido completo de cabeza al entrar en equilibrio de esquina o cierre total
  if (
    !state.cornerScanActive &&
    state.scanCooldownTicks === 0 &&
    (state.visualEquilibrium || (!cabe && valve.gate === 0))
  ) {
    state.cornerScanActive = true;
    state.scanTicksDone = 0;
    state.sweepIdx = 0;
    state.sweepDir = 1;
    state.goalHeadingYaw = null;
  }

  if (state.cornerScanActive) {
    // La cabeza barre los 5 sectores sin mover las patas (observación pura en sitio)
    state.legsHoldForScan = true;
    state.headYaw = HEAD_SECTOR_ANGLES_RAD[state.sweepIdx];
    state.scanTicksDone += 1;

    if (state.sweepIdx < HEAD_SECTOR_ANGLES_RAD.length - 1) {
      state.sweepIdx += 1;
    } else {
      // Terminó el barrido completo: resolver la mejor ruta que cumpla (cabe + condición + menor C)
      let bestScore = -1e9;
      let bestSector = state.sectors[2];
      for (let i = 0; i < state.sectors.length; i++) {
        const s = state.sectors[i];
        if (!s.cabe) continue; // Comparación de bits: si no cabe, descartado
        let score = s.tFreeSector * 4 - s.memCOcc;
        if (hambreGate === 1 || sedGate === 1) {
          score += s.odorBits * 14;
        } else {
          score += s.shadowBits * 16;
        }
        // Preferir romper la línea recta si el frente (sector 2) está bloqueado o en equilibrio
        if (i !== 2 && state.visualEquilibrium) score += 24;
        if (score > bestScore) {
          bestScore = score;
          bestSector = s;
        }
      }

      if (bestScore > -1e8 && bestSector.cabe) {
        state.goalHeadingYaw = wrapAngleRad(pose.yaw + bestSector.relYawRad);
        state.goalConditionType =
          hambreGate === 1 || sedGate === 1
            ? bestSector.odorBits > 0
              ? 'OLOR'
              : 'EXPLORAR'
            : bestSector.shadowBits > 0
              ? 'SOMBRA'
              : 'EXPLORAR';
      } else {
        // Todo el cono frontal está cerrado (< bits_cuerpo): giro de 120° hacia el lado con menor carga C
        const turnDir = valve.bestFlankSign;
        state.goalHeadingYaw = wrapAngleRad(pose.yaw + turnDir * 2.09);
        state.goalConditionType = 'EXPLORAR';
      }

      state.cornerScanActive = false;
      state.legsHoldForScan = false;
      state.scanCooldownTicks = 12;
      state.headYaw = 0;
      state.sweepIdx = 2;
    }
    return state;
  }

  // 5. En marcha normal: barrido suave al compás de 20:21 (mirar no mueve el cuerpo; solo actualiza memoria C/sombra/olor)
  state.legsHoldForScan = false;
  if (hambreGate === 0 && sedGate === 0 && !inShadowNow) {
    // Saciado buscando sombra: la cabeza explora izquierda-centro-derecha cada 2 pasos
    const idx = Math.floor(pasoActual / 2) % HEAD_CRUISE_ANGLES_RAD.length;
    state.headYaw = HEAD_CRUISE_ANGLES_RAD[idx];
  } else if (pasoActual % 20 >= 16) {
    // Ventana breve de observación lateral sincronizada al ciclo 20:21
    const idx = pasoActual % HEAD_CRUISE_ANGLES_RAD.length;
    state.headYaw = HEAD_CRUISE_ANGLES_RAD[idx];
  } else {
    state.headYaw = 0;
  }

  return state;
}
