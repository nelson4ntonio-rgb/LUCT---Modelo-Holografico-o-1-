/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * SUITE DE VERIFICACIÓN VÁLVULA DE TENSIÓN ESTRUCTURAL, CAMPO 15 Y PULSO 53,5 + 1/9 (§5)
 * - Pruebas P1..P4 y Controles Negativos CN1..CN3 en fase pre-depredador.
 */

import {
  BEETLE_RADIUS,
  BeetlePose3D,
  EYE_TEX_HEIGHT,
  EYE_TEX_WIDTH,
  Obstacle3D,
  aimLightToExposePose,
  computeBinocularDepthTension,
  computeBinocularShadowTriangulation,
  computeDorsalShadowSensor,
  computeGroundHeightAtPose,
  createDefaultRoomLightState,
  createInitialBeetlePose,
  evaluarBrechaYAutopercepcion,
  evaluatePriorityWaypoint,
  extractRetina5x3FromRgbaBuffer,
  findContactFoodSource,
  generateDisorderedShapesPreset,
  getFoodPreset,
  getObstaclePreset,
  getWaterBowlPreset,
  stepBeetlePhysics3D,
  syncRoomLightPosition,
} from './luct_3d_dotfly_world';
import {
  ELITRO_BYTES_TOTAL,
  FLIGHT_GRAVITY_MPS2,
  computeVisualDepthMirrorZ,
  createFlightElytraState,
  stepFlightElytraBridge,
} from './luct_flight_elytra';
import {
  createSixLegsBridgeState,
  stepSixLegsChipBridge,
} from './luct_legs_chip_bridge';
import {
  createCapacitiveMemoryState,
  stepCapacitiveMirrorMemory,
} from './luct_capacitive_map';
import {
  createHeadConditionSolverState,
  stepHeadConditionSolver,
} from './luct_head_condition_solver';
import { SELLO_AGUA_5X3, SELLO_COMIDA_5X3, createFoodGepSyncState, stepFoodGepSynchronizer } from './luct_food_gep_sync';
import { FoodSource3D } from './luct_3d_dotfly_world';
import {
  createOdorGridState,
  extractOdorCaloric5x3FromRgbaBuffer,
  stepOdorGridAndFoods,
} from './luct_odor_grid';
import {
  AGUA_MAX_MASA,
  BIT_PULSE_FLOW_CLOSED,
  BIT_PULSE_FLOW_OPEN,
  CANAL_CAP_DER,
  CANAL_CAP_IZQ,
  CANAL_OJO_DER,
  CANAL_OJO_IZQ,
  CANAL_OLFATO_DER,
  CANAL_OLFATO_IZQ,
  ESTOMAGO_MAX_MASA,
  ESTOMAGO_REANIMAR_MASA,
  FROZEN_AUTOMATA_C_SHA256,
  FROZEN_AUTOMATA_H_SHA256,
  LUCT_ATTRACTOR_535_FP2,
  LUCT_CAMPO_15,
  LUCT_PORT_PESO_BIT,
  UMBRAL_FOCO_BITS,
  UMBRAL_SOLAPE_MIN,
  computeBeetleStructuralValve,
  computeGridUnionAdn20,
  evaluateBitPulsePacemaker,
  evaluateBoundaryCrossGate,
  evaluateCaveInvariantTHIDS,
  evaluateFoco3D,
  evaluateThreeCameraCrossAndPulse15,
  formatAdn20Hex,
  luctBrainDrinkWater,
  luctBrainEatFood,
  luctBrainForceHungerSpend,
  luctBrainForceThirstSpend,
  luctBrainMetabolicStep,
  luctBrainOpen,
  luctBrainReadOutput,
  luctBrainReanimateFromReserve,
  luctBrainSpendBitStep,
  luctBrainTick,
  luctBrainWriteInput,
  resolveFirmaCruzada3D,
  structuralTensionFloor,
} from './luct_ports_engine';
import {
  RING12_TOTAL_MASS,
  createCaveEntryScototaxisState,
  createPathRing12State,
  oppositeSector12,
  stepCaveEntryScototaxis,
  stepPathRing12Integrator,
} from './luct_path_ring12';
import { lookupDiccionarioCruzado3D } from './diccionarioExterno';

export interface StructuralValveAuditResult {
  id:
    | 'P1_INVERSION_63_64'
    | 'P2_DESVIO_MURO_COMIDA'
    | 'P3_PULSO_ANTIESTASIS_1_9'
    | 'P4_CONSERVACION_4200_C99'
    | 'P5_AUTOPERCEPCION_BITS_1A1'
    | 'P6_CABEZA_EQUILIBRIO_ESQUINA'
    | 'P7_CUEVA_3_BLOQUES_SOMBRA'
    | 'P8_LETARGO_REANIMACION_54'
    | 'P9_PROFUNDIDAD_EQUILIBRIO_TS'
    | 'P10_CAMARA_NUCLEO_2D_GUIA'
    | 'P11_LUZ_MOVIL_Y_METABOLISMO_LENTO'
    | 'P12_VUELO_MURO_180_Y_ELITROS'
    | 'P13_SEGUNDO_CICLO_Y_CUEVA_THIDS'
    | 'P14_ANILLO_MOD12_Y_ESCOTOTAXIS_CUEVA'
    | 'P15_PULSO_BIT_RITMO_CARDIACO'
    | 'CN1_PARADA_METABOLICA_0'
    | 'CN2_FRONTERA_NULA_SIN_NAN'
    | 'CN3_DESACOPLE_SIN_DEPREDADOR'
    | 'FOCO_P1_2D_GLOBAL'
    | 'FOCO_P2_ACTIVACION_DISPARIDAD'
    | 'FOCO_P3_CRUCE_COMIDA_AGUA_MURO'
    | 'FOCO_P4_CONSERVACION_DUAL_1260'
    | 'FOCO_CN1_CALORICA_OFF'
    | 'FOCO_CN2_FOCO_FORZADO_OFF'
    | 'FOCO_CN3_INTEGRIDAD_C99';
  titulo: string;
  pass: boolean;
  medido: string;
  criterio: string;
}

function pointHitsObstacles(
  px: number,
  pz: number,
  obstacles: readonly Obstacle3D[],
  margin = 0.08
): boolean {
  if (Math.abs(px) >= 5.35 || Math.abs(pz) >= 5.35) return true;
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if ((o.elevationY ?? 0) > 0.34) continue;
    if (o.shape === 'box') {
      const hw = o.width / 2 + margin;
      const hd = o.depth / 2 + margin;
      if (Math.abs(px - o.x) <= hw && Math.abs(pz - o.z) <= hd) return true;
    } else {
      if (Math.hypot(px - o.x, pz - o.z) <= o.radius + margin) return true;
    }
  }
  return false;
}

function synthesizeEyeGridsForObstacles(
  pose: { x: number; z: number; yaw: number },
  obstacles: readonly Obstacle3D[]
): { leftL: number[]; rightL: number[] } {
  const buildEye = (lateralOffset: number): number[] => {
    const grid = new Array<number>(15).fill(0);
    const ex = pose.x + Math.cos(pose.yaw) * lateralOffset;
    const ez = pose.z - Math.sin(pose.yaw) * lateralOffset;
    for (let v = 0; v < 5; v++) {
      const angOffset = ((2 - v) * 14 * Math.PI) / 180;
      const rayYaw = pose.yaw + angOffset;
      const rx = -Math.sin(rayYaw);
      const rz = -Math.cos(rayYaw);
      let hitDist = 99;
      for (let d = 0.35; d <= 1.55; d += 0.15) {
        if (pointHitsObstacles(ex + rx * d, ez + rz * d, obstacles)) {
          hitDist = d;
          break;
        }
      }
      if (hitDist <= 1.45) {
        grid[v] = 1;
        grid[5 + v] = 1;
        if (hitDist <= 0.95) {
          grid[10 + v] = 1;
        }
      }
    }
    return grid;
  };

  return {
    leftL: buildEye(-0.18),
    rightL: buildEye(0.18),
  };
}

function synthesizeCaloricBuffer(
  pose: { x: number; z: number; yaw: number },
  foods: readonly FoodSource3D[]
): Uint8Array {
  const navBuf = new Uint8Array(30 * 18 * 4);
  navBuf.fill(255);
  const maxTanH = Math.tan((76 * Math.PI) / 360) * (30 / 18);

  for (let i = 0; i < foods.length; i++) {
    const f = foods[i];
    if (!f.active) continue;
    const dx = f.x - pose.x;
    const dz = f.z - pose.z;
    const fwd = dx * -Math.sin(pose.yaw) + dz * -Math.cos(pose.yaw);
    if (fwd <= 0.05) continue;
    const right = dx * Math.cos(pose.yaw) + dz * -Math.sin(pose.yaw);
    const ndcX = right / fwd / maxTanH;
    if (Math.abs(ndcX) > 1.05) continue;
    const cx = Math.max(1, Math.min(28, Math.round((ndcX + 1) * 0.5 * 29)));
    for (let dy = -1; dy <= 1; dy++) {
      const topY = 9 + dy;
      const glY = 17 - topY;
      for (let ddx = -1; ddx <= 1; ddx++) {
        const xPx = cx + ddx;
        const idx = (glY * 30 + xPx) * 4;
        navBuf[idx] = 20;
        navBuf[idx + 1] = 20;
        navBuf[idx + 2] = 20;
        navBuf[idx + 3] = 255;
      }
    }
  }
  return navBuf;
}

export function runStructuralValveAuditSuite(): StructuralValveAuditResult[] {
  // =========================================================================
  // P1 — Inversión exacta en 63 / 64 (occA = 20, occB ∈ {42, 43, 44})
  // =========================================================================
  const ev42 = evaluateBoundaryCrossGate(20, 42);
  const ev43 = evaluateBoundaryCrossGate(20, 43);
  const ev44 = evaluateBoundaryCrossGate(20, 44);
  const p1Pass =
    ev42.gate === 1 &&
    ev42.tFree > ev42.sOcc &&
    ev43.tFree === 13 &&
    ev43.sOcc === 13 &&
    ev43.gate === 1 &&
    ev44.lhs === 52288 &&
    ev44.rhs === 54560 &&
    ev44.gate === 0 &&
    LUCT_CAMPO_15 === 15 &&
    LUCT_ATTRACTOR_535_FP2 === 107;

  // =========================================================================
  // P2 — Desvío por muro frente a comida 5×3 en Bloques & Muros (laberinto_geometrico)
  // =========================================================================
  const obstaclesP2 = getObstaclePreset('laberinto_geometrico');
  const foodsP2 = getFoodPreset('laberinto_geometrico');
  const odorP2 = createOdorGridState(obstaclesP2);
  for (let k = 0; k < 240; k++) stepOdorGridAndFoods(odorP2, foodsP2, 0.05);

  const bp2 = luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 30 }); // hambre_gate = 1
  const capMemP2 = createCapacitiveMemoryState(0);
  let poseP2 = createInitialBeetlePose(); // (0, 2.65), frente al muro_centro (0, -1.4)

  let sawGate0 = false;
  let minSpeedDuringGate0 = 99;
  let maxDistBypassedWall = false;
  let startFoodDist = Math.hypot(poseP2.x - foodsP2[0].x, poseP2.z - foodsP2[0].z);
  let minFoodDist = startFoodDist;
  let sawLateralProgress = false;

  for (let step = 1; step <= 180; step++) {
    stepOdorGridAndFoods(odorP2, foodsP2, 0.05);
    const { leftL, rightL } = synthesizeEyeGridsForObstacles(poseP2, obstaclesP2);
    const gap = evaluarBrechaYAutopercepcion(leftL, rightL);
    const capRes = stepCapacitiveMirrorMemory(
      capMemP2,
      poseP2,
      leftL,
      rightL,
      bp2.paso_actual,
      gap.estructuraEscalable
    );

    const calBuf = synthesizeCaloricBuffer(poseP2, foodsP2);
    const cal = extractOdorCaloric5x3FromRgbaBuffer(calBuf, bp2.hambre_gate, poseP2.evasionSign);

    luctBrainWriteInput(bp2, CANAL_OJO_IZQ, capRes.bitsNoveltyL);
    luctBrainWriteInput(bp2, CANAL_OJO_DER, capRes.bitsNoveltyR);
    luctBrainWriteInput(bp2, CANAL_CAP_IZQ, capRes.capBitsIzq);
    luctBrainWriteInput(bp2, CANAL_CAP_DER, capRes.capBitsDer);
    luctBrainWriteInput(bp2, CANAL_OLFATO_IZQ, cal.olfIzqBits);
    luctBrainWriteInput(bp2, CANAL_OLFATO_DER, cal.olfDerBits);
    luctBrainMetabolicStep(bp2, Math.abs(poseP2.speed) > 0.15, false);
    luctBrainTick(bp2);
    const snap2 = luctBrainReadOutput(bp2);

    const phys = stepBeetlePhysics3D(
      poseP2,
      snap2,
      true,
      obstaclesP2,
      true,
      bp2.paso_actual,
      0.05,
      capRes.bitsNoveltyL - capRes.bitsNoveltyR,
      gap,
      {
        cargaFlancoIzq: capRes.cargaFlancoIzq,
        cargaFlancoDer: capRes.cargaFlancoDer,
        cargaFrontalC: capRes.cargaFrontalC,
        bordeLateralGuiando: capRes.bordeLateralGuiando,
      }
    );
    poseP2 = phys.pose;
    if (phys.valve && phys.valve.gate === 0) {
      sawGate0 = true;
      minSpeedDuringGate0 = Math.min(minSpeedDuringGate0, Math.abs(poseP2.speed));
    }
    if (Math.abs(poseP2.x) >= 0.7) sawLateralProgress = true;
    if (poseP2.z <= -1.2) maxDistBypassedWall = true;
    const dFood = Math.hypot(poseP2.x - foodsP2[0].x, poseP2.z - foodsP2[0].z);
    if (dFood < minFoodDist) minFoodDist = dFood;
  }

  const p2Pass =
    sawGate0 &&
    minSpeedDuringGate0 > 0.12 &&
    (sawLateralProgress || maxDistBypassedWall) &&
    minFoodDist < startFoodDist - 0.8;

  // =========================================================================
  // P3 — Pulso anti-estasis 1/9 (paso_actual % 9 === 0) rompe quietud
  // =========================================================================
  const bp3 = luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 42 });
  let poseP3 = createInitialBeetlePose();
  let sawPulse9 = false;
  let yawMovedAt9 = 0;

  for (let tick = 1; tick <= 18; tick++) {
    luctBrainMetabolicStep(bp3, Math.abs(poseP3.speed) > 0.15, false);
    luctBrainTick(bp3);
    const snap3 = luctBrainReadOutput(bp3);
    const phys = stepBeetlePhysics3D(
      poseP3,
      snap3,
      true,
      [],
      true,
      bp3.paso_actual,
      0.05,
      0,
      null,
      {
        cargaFlancoIzq: 4, // menor memoria en C izquierda -> debe elegir +1
        cargaFlancoDer: 18,
        cargaFrontalC: 4,
        bordeLateralGuiando: false,
      }
    );
    const dyaw = Math.abs(phys.pose.yaw - poseP3.yaw);
    if (phys.valve?.antiStasis19Active && bp3.paso_actual % 9 === 0) {
      sawPulse9 = true;
      yawMovedAt9 += dyaw;
    }
    poseP3 = phys.pose;
  }

  const p3Pass = sawPulse9 && yawMovedAt9 > 0.01 && Math.abs(poseP3.yaw) > 0.04;

  // =========================================================================
  // P4 — Conservación Δ = 0 en 420 y 4200 pulsos + integridad SHA-256 C99
  // =========================================================================
  const bp4 = luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 42 });
  const sync4 = createFoodGepSyncState();
  let sumAt420 = 0;
  let deltaAt420 = -1;
  let sumAt4200 = 0;
  let deltaAt4200 = -1;

  for (let tick = 1; tick <= 4200; tick++) {
    luctBrainWriteInput(bp4, CANAL_OJO_IZQ, tick % 11 === 0 ? 6 : 0);
    luctBrainWriteInput(bp4, CANAL_OJO_DER, tick % 13 === 0 ? 6 : 0);
    luctBrainMetabolicStep(bp4, bp4.hambre_gate === 1, false);
    luctBrainTick(bp4);
    const snap4 = luctBrainReadOutput(bp4);
    stepFoodGepSynchronizer(sync4, {
      motorActivo: true,
      hambreGate: snap4.hambre_gate,
      estomagoMasa: snap4.estomago_masa,
      estomagoMaxMasa: ESTOMAGO_MAX_MASA,
      pesoPorBit: LUCT_PORT_PESO_BIT,
      contactFood: null,
      currentF6BoundaryOcc: 0,
      beetlePos: { x: 0, z: 2.65, yaw: 0 },
      red: bp4.red,
      brainStepTick: bp4.paso_actual,
    });
    computeBeetleStructuralValve({ snapshot: snap4, pasoActual: bp4.paso_actual });

    if (tick === 420) {
      sumAt420 = snap4.estomago_masa + snap4.reserva_masa;
      deltaAt420 = snap4.delta_masa;
    }
    if (tick === 4200) {
      sumAt4200 = snap4.estomago_masa + snap4.reserva_masa;
      deltaAt4200 = snap4.delta_masa;
    }
  }
  const p4Pass =
    sumAt420 === 108 &&
    deltaAt420 === 0 &&
    sumAt4200 === 108 &&
    deltaAt4200 === 0 &&
    FROZEN_AUTOMATA_H_SHA256.length === 64 &&
    FROZEN_AUTOMATA_C_SHA256.length === 64;

  // =========================================================================
  // CN1 — Parada metabólica obligatoria (estomago_masa == 0 -> 0.00 m/s)
  // =========================================================================
  const bpCn1 = luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 12 });
  luctBrainForceHungerSpend(bpCn1, 12);
  let poseCn1 = createInitialBeetlePose();
  let speedCn1 = -1;
  let pulseActiveCn1 = true;
  for (let i = 1; i <= 9; i++) {
    luctBrainTick(bpCn1);
    const snapCn1 = luctBrainReadOutput(bpCn1);
    const physCn1 = stepBeetlePhysics3D(
      poseCn1,
      snapCn1,
      true,
      [],
      true,
      bpCn1.paso_actual,
      0.05
    );
    poseCn1 = physCn1.pose;
    if (i === 9) {
      speedCn1 = Math.abs(poseCn1.speed);
      pulseActiveCn1 = physCn1.valve?.antiStasis19Active ?? true;
    }
  }
  const cn1Pass = speedCn1 === 0 && !pulseActiveCn1;

  // =========================================================================
  // CN2 — Frontera nula sin singularidad (occA = 63 o occB = 0 -> 0 sin NaN)
  // =========================================================================
  const tZeroA = structuralTensionFloor(0, 63);
  const tZeroB = structuralTensionFloor(63, 0);
  const tBothZero = structuralTensionFloor(0, 0);
  const evMaxA = evaluateBoundaryCrossGate(63, 0);
  const cn2Pass =
    Number.isFinite(tZeroA) &&
    tZeroA === 0 &&
    Number.isFinite(tZeroB) &&
    tZeroB === 0 &&
    Number.isFinite(tBothZero) &&
    tBothZero === 0 &&
    evMaxA.tFree === 0 &&
    evMaxA.sOcc === 0;

  // =========================================================================
  // CN3 — Desacople sin depredador en escena 3D (cero entidades de amenaza)
  // =========================================================================
  const allObsLabels = getObstaclePreset('formas_desordenadas').map((o) =>
    o.label.toLowerCase()
  );
  const allFoodLabels = getFoodPreset('sala_mixta').map((f) => f.label.toLowerCase());
  const predatorCount = [...allObsLabels, ...allFoodLabels].filter(
    (lbl) => lbl.includes('depredador') || lbl.includes('amenaza') || lbl.includes('predator')
  ).length;
  const cn3Pass = predatorCount === 0 && BEETLE_RADIUS > 0;

  // =========================================================================
  // P5 — Autopercepción por comparación pura de bits (6 cm/bit) sin trigonometría
  // =========================================================================
  // Muro a ambos flancos dejando exactamente 3 columnas centrales libres (sector 1,2,3 libres)
  const gapGridL = [
    1, 1, 1, 0, 0,
    1, 1, 1, 0, 0,
    1, 1, 1, 0, 0,
  ];
  const gapGridR = [
    0, 0, 1, 1, 1,
    0, 0, 1, 1, 1,
    0, 0, 1, 1, 1,
  ];
  const gapAs3b = evaluarBrechaYAutopercepcion(gapGridL, gapGridR, 3, 0);
  const gapAs4b = evaluarBrechaYAutopercepcion(gapGridL, gapGridR, 4, 0);
  const p5Pass =
    gapAs3b.maxFreeBins === 3 &&
    gapAs3b.cabe &&
    gapAs3b.brechaBits === 0 &&
    !gapAs4b.cabe &&
    gapAs4b.brechaBits === 9;

  // =========================================================================
  // P6 — Cabeza rotatoria resuelve equilibrio de esquina L ≈ R sin mover patas
  // =========================================================================
  const headState6 = createHeadConditionSolverState();
  const capMem6 = createCapacitiveMemoryState(0);
  const valve6 = computeBeetleStructuralValve({
    snapshot: luctBrainReadOutput(luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 36 })),
    pasoActual: 1,
  });
  let pose6 = createInitialBeetlePose();
  let sawScanHoldZeroSpeed = false;
  let resolvedGoalYaw: number | null = null;

  for (let s = 1; s <= 7; s++) {
    const isCenterSector = headState6.sweepIdx === 2;
    const obsL = isCenterSector ? 9 : 0;
    const obsR = isCenterSector ? 9 : 0;
    stepHeadConditionSolver(headState6, {
      motorActivo: true,
      pasoActual: s,
      pose: pose6,
      bitsL: s <= 2 ? 9 : obsL,
      bitsR: s <= 2 ? 9 : obsR,
      cabe: s <= 2 ? false : !isCenterSector,
      freeBitCols: s <= 2 ? 1 : isCenterSector ? 1 : 5,
      floorShadowDarkness: 0,
      inShadowNow: false,
      hambreGate: 1,
      estomagoMasa: 36,
      olfIzqBits: s === 1 ? 0 : 4,
      olfDerBits: 0,
      valve: valve6,
      capMemory: capMem6,
    });
    const phys6 = stepBeetlePhysics3D(
      pose6,
      luctBrainReadOutput(luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 36 })),
      true,
      [],
      true,
      s,
      0.05,
      0,
      null,
      null,
      null,
      null,
      null,
      {
        headYaw: headState6.headYaw,
        legsHoldForScan: headState6.legsHoldForScan,
        goalHeadingYaw: headState6.goalHeadingYaw,
        cornerScanActive: headState6.cornerScanActive,
        goalConditionType: headState6.goalConditionType,
      }
    );
    pose6 = phys6.pose;
    if (headState6.legsHoldForScan && Math.abs(pose6.speed) === 0) {
      sawScanHoldZeroSpeed = true;
    }
    if (headState6.goalHeadingYaw !== null) {
      resolvedGoalYaw = headState6.goalHeadingYaw;
    }
  }
  const p6Pass = sawScanHoldZeroSpeed && resolvedGoalYaw !== null;

  // =========================================================================
  // P7 — Refugio de sombra con 3 bloques apilados (detección por sombra pura)
  // =========================================================================
  const disordered7 = generateDisorderedShapesPreset(1);
  const roof1 = disordered7.find((o) => o.id === 'refugio_1_techo');
  const dorsalInside = roof1
    ? computeDorsalShadowSensor({ x: roof1.x, y: 0, z: roof1.z }, disordered7)
    : { inShadow: false, dorsalLux: 215, occluderLabel: null };
  const shadowGap7 = evaluarBrechaYAutopercepcion(
    new Array(15).fill(0),
    new Array(15).fill(0),
    3,
    60
  );
  // Verificación óptica de sombra proyectada bajo refugio techado (u=0 techo, u=1 vano libre, u=2 sombra)
  // y triangulación binocular entre Ojo Izquierdo (v=2) y Ojo Derecho (v=1 -> dispLR > 0, sesgo izquierda)
  const buildRoofShadowRgba7 = (shadowCol: number): Uint8Array => {
    const buf = new Uint8Array(EYE_TEX_WIDTH * EYE_TEX_HEIGHT * 4);
    for (let topY = 0; topY < EYE_TEX_HEIGHT; topY++) {
      const glY = EYE_TEX_HEIGHT - 1 - topY;
      for (let x = 0; x < EYE_TEX_WIDTH; x++) {
        const off = (glY * EYE_TEX_WIDTH + x) * 4;
        const u = Math.floor(topY / 6);
        const v = Math.floor(x / 6);
        let r = 218;
        let g = 220;
        let b = 224;
        if (u === 0 && v >= 1 && v <= 3) {
          // Techo sólido del refugio en fila superior u=0
          r = 42;
          g = 48;
          b = 56;
        } else if (u === 2) {
          if (v === shadowCol) {
            // Sombra proyectada en el piso bajo el techo del refugio
            r = 104;
            g = 104;
            b = 104;
          } else {
            // Piso iluminado neutro adyacente
            r = 212;
            g = 212;
            b = 212;
          }
        }
        buf[off] = r;
        buf[off + 1] = g;
        buf[off + 2] = b;
        buf[off + 3] = 255;
      }
    }
    return buf;
  };
  const eyeShadowL7 = extractRetina5x3FromRgbaBuffer(buildRoofShadowRgba7(2));
  const eyeShadowR7 = extractRetina5x3FromRgbaBuffer(buildRoofShadowRgba7(1));
  const shadowTri7 = computeBinocularShadowTriangulation(eyeShadowL7, eyeShadowR7);
  const opticalShadowTriPass7 =
    eyeShadowL7.grillaL[2] === 1 &&
    eyeShadowL7.grillaL[12] === 0 &&
    eyeShadowL7.floorShadowDarkness > 0 &&
    eyeShadowR7.floorShadowDarkness > 0 &&
    shadowTri7.detected &&
    shadowTri7.disparityLR > 0 &&
    shadowTri7.triangulatedDistM !== null &&
    shadowTri7.steerBias > 0 &&
    shadowTri7.guideIzqBits > 0 &&
    shadowTri7.guideDerBits === 0;
  const p7Pass =
    Boolean(roof1 && (roof1.elevationY ?? 0) >= 0.25) &&
    dorsalInside.inShadow &&
    shadowGap7.hasShadowRefuge &&
    opticalShadowTriPass7;

  // =========================================================================
  // P8 — Lectura B: Letargo reversible (CN1 en 0 sin autorreanimación; Reanimar 54+54=108)
  // =========================================================================
  const bpP8 = luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 0 });
  let poseP8 = createInitialBeetlePose();
  let stayedZeroDuringSleep = true;
  for (let i = 1; i <= 12; i++) {
    luctBrainMetabolicStep(bpP8, false, false, 1, false);
    luctBrainTick(bpP8);
    const snapSleep = luctBrainReadOutput(bpP8);
    const physSleep = stepBeetlePhysics3D(poseP8, snapSleep, true, [], true, i, 0.05);
    poseP8 = physSleep.pose;
    if (
      snapSleep.estomago_masa !== 0 ||
      snapSleep.reserva_masa !== ESTOMAGO_MAX_MASA ||
      poseP8.speed !== 0
    ) {
      stayedZeroDuringSleep = false;
    }
  }
  const movedP8 = luctBrainReanimateFromReserve(bpP8, ESTOMAGO_REANIMAR_MASA);
  const snapAfterReanimate = luctBrainReadOutput(bpP8);
  const physAfterReanimate = stepBeetlePhysics3D(
    poseP8,
    snapAfterReanimate,
    true,
    [],
    true,
    13,
    0.05
  );
  const p8Pass =
    stayedZeroDuringSleep &&
    movedP8 === 54 &&
    snapAfterReanimate.estomago_masa === 54 &&
    snapAfterReanimate.reserva_masa === 54 &&
    snapAfterReanimate.estomago_masa + snapAfterReanimate.reserva_masa === ESTOMAGO_MAX_MASA &&
    snapAfterReanimate.hambre_gate === 1 &&
    physAfterReanimate.pose.speed > 0;

  // =========================================================================
  // P9 — Profundidad binocular a distancia + equilibrio T_s(a,b) + prioridad de vista
  // =========================================================================
  const makeEyeRgbBuf = (cellLum: number, cellCromaR: number, cols: number[]): Uint8Array => {
    const buf = new Uint8Array(EYE_TEX_WIDTH * EYE_TEX_HEIGHT * 4);
    for (let i = 0; i < buf.length; i += 4) {
      buf[i] = 226;
      buf[i + 1] = 230;
      buf[i + 2] = 236;
      buf[i + 3] = 255;
    }
    for (const v of cols) {
      for (let topY = 0; topY < 12; topY++) {
        const glY = EYE_TEX_HEIGHT - 1 - topY;
        for (let dx = 0; dx < 6; dx++) {
          const x = v * 6 + dx;
          const p = (glY * EYE_TEX_WIDTH + x) * 4;
          buf[p] = Math.min(255, cellLum + cellCromaR);
          buf[p + 1] = cellLum;
          buf[p + 2] = cellLum;
        }
      }
    }
    return buf;
  };
  // Objeto lejano a la izquierda en ambos ojos (sin disparar F6 cercano pero sí occFront >= 10)
  const farL = extractRetina5x3FromRgbaBuffer(makeEyeRgbBuf(176, 16, [0, 1]));
  const farR = extractRetina5x3FromRgbaBuffer(makeEyeRgbBuf(182, 14, [1]));
  const depthFar = computeBinocularDepthTension(farL, farR);
  // Punto de equilibrio T_s(32, 31) = 15 en 31/32
  const eqL = extractRetina5x3FromRgbaBuffer(makeEyeRgbBuf(145, 0, [1, 2]));
  const eqR = extractRetina5x3FromRgbaBuffer(makeEyeRgbBuf(145, 0, [2, 3]));
  const depthEq = computeBinocularDepthTension(eqL, eqR);
  // Prioridad de vista sobre núcleo 2D: si ojo izq ve obstáculo y núcleo pide izq, manda vista (+giro_neto)
  const bpP9 = luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 36 });
  luctBrainWriteInput(bpP9, CANAL_OJO_IZQ, 9);
  luctBrainWriteInput(bpP9, CANAL_OJO_DER, 0);
  luctBrainWriteInput(bpP9, CANAL_OLFATO_IZQ, 9);
  luctBrainWriteInput(bpP9, CANAL_OLFATO_DER, 0);
  luctBrainTick(bpP9);
  const snapP9 = luctBrainReadOutput(bpP9);
  const p9Pass =
    farL.grillaL.every((b) => b === 0) &&
    depthFar.occFront >= 10 &&
    !depthFar.equilibriumReached &&
    depthFar.steerSign === -1 &&
    depthEq.equilibriumReached &&
    depthEq.tensionTs === 15 &&
    snapP9.giro_neto > 0;

  // =========================================================================
  // P10 — Cámara 2D de núcleo detecta mancha de 1 px a distancia y guía navegación
  // =========================================================================
  const odorBuf1Px = new Uint8Array(EYE_TEX_WIDTH * EYE_TEX_HEIGHT * 4);
  odorBuf1Px.fill(255);
  // Mancha negra 1 px en x=12 (dentro de columna central v=2, a la izquierda del centro 14,5)
  const glY10 = EYE_TEX_HEIGHT - 1 - 9;
  const idx10 = (glY10 * EYE_TEX_WIDTH + 12) * 4;
  odorBuf1Px[idx10] = 0;
  odorBuf1Px[idx10 + 1] = 0;
  odorBuf1Px[idx10 + 2] = 0;
  const ext10 = extractOdorCaloric5x3FromRgbaBuffer(odorBuf1Px, 1, 1, 0, 36, 90);
  // Si la mancha está fuera del cono (activeTargetSteered === 'NINGUNO'), ejecuta barrido suave
  const bpSearch = luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 36 });
  const snapSearch = luctBrainReadOutput(bpSearch);
  const physSearch = stepBeetlePhysics3D(
    createInitialBeetlePose(),
    snapSearch,
    true,
    [],
    true,
    1,
    0.05,
    0,
    null,
    null,
    null,
    null,
    null,
    null,
    { depth: null, odorGuidanceActive: false }
  );
  const p10Pass =
    ext10.detectedSealType === 'COMIDA' &&
    ext10.comidaBitsCount === 1 &&
    ext10.activeTargetSteered === 'COMIDA' &&
    ext10.olfIzqBits > 0 &&
    ext10.olfDerBits === 0 &&
    Math.abs(physSearch.pose.yawRate) > 0.1;

  // =========================================================================
  // FOCO_P1 — Régimen 2D Global a distancia (< 6 bits): enFoco === false, dispLR === 0
  // =========================================================================
  const farGridL = [
    0, 0, 0, 0, 0,
    0, 0, 0, 0, 0,
    0, 1, 1, 0, 0,
  ];
  const farGridR = [
    0, 0, 0, 0, 0,
    0, 0, 0, 0, 0,
    0, 0, 1, 1, 0,
  ];
  const focoFar = evaluateFoco3D(farGridL, farGridR);
  const focoP1Pass =
    !focoFar.enFoco &&
    focoFar.activosConjuntos < UMBRAL_FOCO_BITS &&
    focoFar.dispLR === 0 &&
    focoFar.dispBinocular === 0 &&
    ext10.olfIzqBits > 0;

  // =========================================================================
  // FOCO_P2 — Activación de Foco 3D (>= 6 bits y solape >= 3) y disparidad dispLR
  // =========================================================================
  const nearGridL = [
    0, 0, 0, 0, 0,
    0, 1, 1, 1, 0,
    0, 1, 1, 1, 0,
  ]; // 6 bits, centro col = 2.0 (cxL = 20)
  const nearGridR = [
    0, 0, 0, 0, 0,
    0, 0, 1, 1, 1,
    0, 0, 1, 1, 1,
  ]; // 6 bits, centro col = 3.0 (cxR = 30), solape = 4 (>= 3)
  const focoNear = evaluateFoco3D(nearGridL, nearGridR);
  const focoP2Pass =
    focoNear.enFoco &&
    focoNear.activosConjuntos >= UMBRAL_FOCO_BITS &&
    focoNear.solapamientoLR >= UMBRAL_SOLAPE_MIN &&
    focoNear.dispLR === -10 &&
    focoNear.dispBinocular === 10;

  // =========================================================================
  // FOCO_P3 — Desambiguación Comida vs Agua vs Muro + Regla de No-Ceguera
  // =========================================================================
  const wallGrid15 = [
    1, 1, 1, 1, 1,
    1, 1, 1, 1, 1,
    0, 1, 1, 1, 0,
  ];
  const focoWall = evaluateFoco3D(wallGrid15, wallGrid15);
  const adnVistaWall = computeGridUnionAdn20(wallGrid15, wallGrid15);
  const crossWall = resolveFirmaCruzada3D({
    foco: focoWall,
    adnVista: adnVistaWall,
    comidaMask5x3: null,
    aguaMask5x3: null,
    hambreGate: 1,
    sedGate: 0,
  });

  const adnVistaLow = computeGridUnionAdn20(nearGridL, nearGridR);
  const crossComida = resolveFirmaCruzada3D({
    foco: focoNear,
    adnVista: adnVistaLow,
    comidaMask5x3: SELLO_COMIDA_5X3,
    aguaMask5x3: null,
    hambreGate: 1,
    sedGate: 0,
  });

  // No-ceguera: con hambreGate=1 y sedGate=0, reconoce AGUA_SELLO_5X3 sin autorizar consumo
  const crossAguaNoCeguera = resolveFirmaCruzada3D({
    foco: focoNear,
    adnVista: adnVistaLow,
    comidaMask5x3: null,
    aguaMask5x3: SELLO_AGUA_5X3,
    hambreGate: 1,
    sedGate: 0,
  });
  const crossAguaSed = resolveFirmaCruzada3D({
    foco: focoNear,
    adnVista: adnVistaLow,
    comidaMask5x3: null,
    aguaMask5x3: SELLO_AGUA_5X3,
    hambreGate: 0,
    sedGate: 1,
  });
  const dictComida = lookupDiccionarioCruzado3D(
    crossComida.adnVista,
    crossComida.adnNucleo,
    true,
    2,
    { u0Activo: false }
  );
  const dictAgua = lookupDiccionarioCruzado3D(
    crossAguaSed.adnVista,
    crossAguaSed.adnNucleo,
    true,
    2,
    { u0Activo: false }
  );
  const dictMuro = lookupDiccionarioCruzado3D(
    crossWall.adnVista,
    crossWall.adnNucleo,
    true,
    2,
    { u0Activo: true }
  );
  const focoP3Pass =
    crossWall.objetoCruzado === 'MURO' &&
    crossComida.objetoCruzado === 'COMIDA_5X3' &&
    crossComida.puedeAbsorber &&
    crossAguaNoCeguera.objetoCruzado === 'AGUA_SELLO_5X3' &&
    !crossAguaNoCeguera.puedeAbsorber &&
    crossAguaSed.objetoCruzado === 'AGUA_SELLO_5X3' &&
    crossAguaSed.puedeAbsorber &&
    dictComida.categoria === 'COMIDA_5X3' &&
    dictAgua.categoria === 'AGUA_SELLO_5X3' &&
    dictMuro.categoria === 'MURO';

  // =========================================================================
  // FOCO_P4 — Conservación Dual Δ = 0 en 420 y 1260 ticks (Estómago + Agua)
  // =========================================================================
  const bpDual = luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 42 });
  luctBrainForceThirstSpend(bpDual, 36); // agua_masa = 30 (sed_gate = 1)
  let sumDual420 = false;
  let sumDual1260 = false;
  for (let t = 1; t <= 1260; t++) {
    luctBrainMetabolicStep(bpDual, t % 3 !== 0, false, 1, false);
    if (t % 20 === 0 && bpDual.hambre_gate === 1) {
      luctBrainEatFood(bpDual, 6, false);
    }
    if (t % 20 === 0 && bpDual.sed_gate === 1) {
      const nextAgua = luctBrainReadOutput(bpDual).agua_masa + 6;
      luctBrainDrinkWater(bpDual, 6, nextAgua >= AGUA_MAX_MASA);
    }
    luctBrainTick(bpDual);
    const snapD = luctBrainReadOutput(bpDual);
    if (t === 420) {
      sumDual420 =
        snapD.estomago_masa + snapD.reserva_masa === ESTOMAGO_MAX_MASA &&
        snapD.agua_masa + snapD.reserva_agua_masa === AGUA_MAX_MASA &&
        snapD.delta_masa === 0;
    }
    if (t === 1260) {
      sumDual1260 =
        snapD.estomago_masa + snapD.reserva_masa === ESTOMAGO_MAX_MASA &&
        snapD.agua_masa + snapD.reserva_agua_masa === AGUA_MAX_MASA &&
        snapD.delta_masa === 0;
    }
  }
  const snapDualEnd = luctBrainReadOutput(bpDual);
  const focoP4Pass = sumDual420 && sumDual1260;

  // =========================================================================
  // FOCO_CN1 — Cámara Calórica OFF (caloricDisabled=true -> ADN_nucleo=0, no absorbe)
  // =========================================================================
  const crossCn1 = resolveFirmaCruzada3D({
    foco: focoNear,
    adnVista: adnVistaLow,
    comidaMask5x3: SELLO_COMIDA_5X3,
    aguaMask5x3: SELLO_AGUA_5X3,
    caloricDisabled: true,
    hambreGate: 1,
    sedGate: 1,
  });
  const focoCn1Pass =
    crossCn1.adnNucleo === 0 &&
    crossCn1.objetoCruzado === 'MURO' &&
    !crossCn1.puedeAbsorber;

  // =========================================================================
  // FOCO_CN2 — Foco 3D forzado OFF (enFoco=false -> dispLR=0, no absorbe)
  // =========================================================================
  const forcedOffFoco = { ...focoNear, enFoco: false };
  const crossCn2 = resolveFirmaCruzada3D({
    foco: forcedOffFoco,
    adnVista: adnVistaLow,
    comidaMask5x3: SELLO_COMIDA_5X3,
    aguaMask5x3: null,
    hambreGate: 1,
    sedGate: 0,
  });
  const focoCn2Pass =
    !crossCn2.enFoco3D &&
    crossCn2.dispLR === 0 &&
    crossCn2.dispBinocular === 0 &&
    !crossCn2.puedeAbsorber;

  // =========================================================================
  // FOCO_CN3 — Integridad C99 congelado (SHA-256 sin alteraciones)
  // =========================================================================
  const focoCn3Pass =
    FROZEN_AUTOMATA_H_SHA256 ===
      '3244d5243b4987de6ce6bd952eee2fb9861520a20280b29d7c66d224a22de4fd' &&
    FROZEN_AUTOMATA_C_SHA256 ===
      'fe35ea59d73769aa1ae4fc037b5d9b0334f42f0168f0e63d661183a912e3c684';

  // =========================================================================
  // P11: Metabolismo lento (reposo conserva más) + Luz espacial móvil quita
  //      sombra del refugio y obliga al escarabajo saciado a reubicarse.
  // =========================================================================
  const bp11 = luctBrainOpen({
    pesoPorBit: LUCT_PORT_PESO_BIT,
    f7Mode: 'GUARDA_00',
    initialEstomago: ESTOMAGO_MAX_MASA,
  });
  luctBrainDrinkWater(bp11, AGUA_MAX_MASA - luctBrainReadOutput(bp11).agua_masa, true);
  for (let t = 0; t < 60; t++) {
    luctBrainTick(bp11);
    luctBrainMetabolicStep(bp11, false, false, 1, false);
  }
  const snapP11At60 = luctBrainReadOutput(bp11);
  for (let t = 60; t < 140; t++) {
    luctBrainTick(bp11);
    luctBrainMetabolicStep(bp11, false, false, 1, false);
  }
  const snapP11At140 = luctBrainReadOutput(bp11);

  const obsRefuge11 = generateDisorderedShapesPreset(1);
  const refugeRoof11 = obsRefuge11.find((o) => o.id === 'refugio_1_techo');
  const poseRefuge11 = {
    ...createInitialBeetlePose(),
    x: refugeRoof11 ? refugeRoof11.x : -2.6,
    y: 0,
    z: refugeRoof11 ? refugeRoof11.z : -2.2,
    yaw: 0,
    speed: 0,
  };
  const lateralLight11 = syncRoomLightPosition({
    ...createDefaultRoomLightState('MANUAL'),
    azimuthDeg: 90,
    elevationDeg: 28,
  });
  const dorsalShaded11 = computeDorsalShadowSensor(poseRefuge11, obsRefuge11, lateralLight11);
  const physRest11 = stepBeetlePhysics3D(
    poseRefuge11,
    snapP11At60,
    true,
    obsRefuge11,
    true,
    10,
    0.05,
    0,
    null,
    null,
    null,
    null,
    { inShadow: dorsalShaded11.inShadow, dorsalLux: dorsalShaded11.dorsalLux }
  );

  // Al rotar la luz para iluminar la boca del refugio, pierde la sombra real, limpia memoria C y sale a buscar otro refugio
  const exposedLight11 = aimLightToExposePose(
    { ...lateralLight11 },
    poseRefuge11,
    obsRefuge11
  );
  const dorsalExposed11 = computeDorsalShadowSensor(poseRefuge11, obsRefuge11, exposedLight11);
  const capMem11 = createCapacitiveMemoryState(0);
  const zeros11 = new Array<number>(15).fill(0);
  stepCapacitiveMirrorMemory(capMem11, poseRefuge11, zeros11, zeros11, 1, false, {
    floorDarkness: 90,
    cabe: true,
    inShadowNow: true,
  });
  stepCapacitiveMirrorMemory(capMem11, poseRefuge11, zeros11, zeros11, 2, false, {
    floorDarkness: 0,
    cabe: true,
    inShadowNow: dorsalExposed11.inShadow,
  });
  const physRelocate11 = stepBeetlePhysics3D(
    poseRefuge11,
    snapP11At60,
    true,
    obsRefuge11,
    true,
    11,
    0.05,
    0,
    null,
    null,
    null,
    null,
    { inShadow: dorsalExposed11.inShadow, dorsalLux: dorsalExposed11.dorsalLux }
  );

  const slowMetaPass11 =
    snapP11At60.estomago_masa === ESTOMAGO_MAX_MASA &&
    snapP11At60.agua_masa === AGUA_MAX_MASA &&
    snapP11At140.estomago_masa === ESTOMAGO_MAX_MASA - 1 &&
    snapP11At140.agua_masa === AGUA_MAX_MASA - 1 &&
    snapP11At140.delta_masa === 0;
  const lightMigrationPass11 =
    dorsalShaded11.inShadow === true &&
    physRest11.pose.speed === 0 &&
    dorsalExposed11.inShadow === false &&
    dorsalExposed11.dorsalLux >= 215 &&
    physRelocate11.pose.speed > 0;
  const p11Pass = slowMetaPass11 && lightMigrationPass11;

  // =========================================================================
  // P12: Condición estricta de vuelo por necesidad + núcleo en altura u=0,
  //      mirada hacia arriba, plataforma elevada 0,96 m, élitros 54+54 B y aterrizaje
  // =========================================================================
  let zMirrorAllPass = true;
  for (let m = 0; m <= 63; m++) {
    const zRes = computeVisualDepthMirrorZ(m);
    if (zRes.zDirecto + zRes.zEspejo !== 10 || zRes.zDirecto < 1 || zRes.zDirecto > 9) {
      zMirrorAllPass = false;
      break;
    }
  }

  // (a) Regla de no-vuelo sin necesidad: hambre=0, sed=0 en AUTO nunca despega
  const flNoNeed12 = createFlightElytraState('AUTO', 'RECOGIDAS');
  const gridFloorOnly = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1]; // u0=0, u2=5 por ojo
  stepFlightElytraBridge(flNoNeed12, {
    dtSec: 0.05,
    motorActivo: true,
    estomagoMasa: 90,
    c3Flow: 18,
    c6Flow: 18,
    muteDuctC3: false,
    muteDuctC6: false,
    f6Escape: 54,
    f6Tacto: 0,
    f6Brecha: 0,
    valveGate: 0,
    currentY: 0,
    groundBelowY: 0,
    grillaL15: gridFloorOnly,
    grillaR15: gridFloorOnly,
    occFront63: 32,
    wantsLandingForGoal: false,
    exposedToLightSatiated: false,
    hambreGate: 0,
    sedGate: 0,
    nucleoTargetElevated: true,
    nucleoTargetBelow: false,
    nucleoVerticalBias: 0.7,
    pasoActual: 11,
  });
  const noNeedStaysGrounded12 =
    !flNoNeed12.isAirborne &&
    flNoNeed12.elitroIzqLoad === 0 &&
    flNoNeed12.elitroDerLoad === 0 &&
    flNoNeed12.motivo === 'SIN_NECESIDAD';

  // (b) 3.ª cámara detecta núcleo biológico de comida en fila superior u=0 (topY = 2)
  const elevatedCoreRgba = new Uint8Array(EYE_TEX_WIDTH * EYE_TEX_HEIGHT * 4);
  elevatedCoreRgba.fill(255);
  const topY12 = 2;
  const glY12 = EYE_TEX_HEIGHT - 1 - topY12;
  for (let x = 13; x <= 16; x++) {
    const off = (glY12 * EYE_TEX_WIDTH + x) * 4;
    elevatedCoreRgba[off] = 4;
    elevatedCoreRgba[off + 1] = 6;
    elevatedCoreRgba[off + 2] = 8;
    elevatedCoreRgba[off + 3] = 255;
  }
  const odorElevated12 = extractOdorCaloric5x3FromRgbaBuffer(elevatedCoreRgba, 1, 1, 0, 36, 90);

  // (c) Con hambre_gate=1 + núcleo en u=0: obliga a subir la mirada y despega (OBJETIVO_ALTURA)
  const fl12 = createFlightElytraState('AUTO', 'RECOGIDAS');
  stepFlightElytraBridge(fl12, {
    dtSec: 0.05,
    motorActivo: true,
    estomagoMasa: 36,
    c3Flow: 18,
    c6Flow: 18,
    muteDuctC3: false,
    muteDuctC6: false,
    f6Escape: 54,
    f6Tacto: 0,
    f6Brecha: 0,
    valveGate: 0,
    currentY: 0,
    groundBelowY: 0,
    grillaL15: gridFloorOnly,
    grillaR15: gridFloorOnly,
    occFront63: 32,
    wantsLandingForGoal: false,
    exposedToLightSatiated: false,
    hambreGate: 1,
    sedGate: 0,
    nucleoTargetElevated: odorElevated12.targetElevatedAbove,
    nucleoTargetBelow: odorElevated12.targetBelowHorizon,
    nucleoVerticalBias: odorElevated12.targetVerticalBias,
    pasoActual: 12,
  });

  // (d) Al llegar sobre la plataforma elevada (0,96 m) con núcleo a nivel/debajo -> aterriza
  const flLand12 = createFlightElytraState('AUTO', 'RECOGIDAS');
  flLand12.autoFlightHoldSec = 2.0;
  stepFlightElytraBridge(flLand12, {
    dtSec: 0.05,
    motorActivo: true,
    estomagoMasa: 36,
    c3Flow: 18,
    c6Flow: 18,
    muteDuctC3: false,
    muteDuctC6: false,
    f6Escape: 0,
    f6Tacto: 0,
    f6Brecha: 0,
    valveGate: 1,
    currentY: 1.45,
    groundBelowY: 0.96,
    grillaL15: new Array(15).fill(0),
    grillaR15: new Array(15).fill(0),
    occFront63: 0,
    wantsLandingForGoal: true,
    exposedToLightSatiated: false,
    hambreGate: 1,
    sedGate: 0,
    nucleoTargetElevated: false,
    nucleoTargetBelow: true,
    nucleoVerticalBias: -0.5,
    pasoActual: 14,
  });

  // (e) Escenario plataforma_vuelo: comida a y=0,96 m no es comible desde y=0, sí desde y=0,96 m
  const platObs12 = getObstaclePreset('plataforma_vuelo', 1);
  const platFoods12 = getFoodPreset('plataforma_vuelo', 1);
  const platFood0 = platFoods12[0];
  const groundOnPlat12 = computeGroundHeightAtPose(platFood0.x, platFood0.z, platObs12, 1.4);
  const contactFromFloor12 = findContactFoodSource(
    { ...createInitialBeetlePose(), x: platFood0.x, y: 0, z: platFood0.z },
    platFoods12
  );
  const contactOnPlatform12 = findContactFoodSource(
    { ...createInitialBeetlePose(), x: platFood0.x, y: platFood0.y, z: platFood0.z },
    platFoods12
  );

  const legs12 = createSixLegsBridgeState();
  stepSixLegsChipBridge(legs12, {
    motorActivo: true,
    c3Flow: 18,
    c6Flow: 18,
    speedMps: 1.5,
    yawRate: 0,
    isTouching: false,
    hambreGate: 1,
    flowMaskMotor: 1,
    airborne: true,
    airLegsMode: 'RECOGIDAS',
  });
  const tuckedOk12 =
    legs12.legsTuckedForFlight &&
    legs12.legs.every((l) => l.ductLoad === 0 && l.sweepRad === 0 && l.swingLiftM === 0);

  // Control negativo CN1/CN4 en vuelo: motor OFF corta élitros y baja al suelo
  const flOff12 = createFlightElytraState('VUELO', 'RECOGIDAS');
  stepFlightElytraBridge(flOff12, {
    dtSec: 0.05,
    motorActivo: false,
    estomagoMasa: 75,
    c3Flow: 18,
    c6Flow: 18,
    muteDuctC3: false,
    muteDuctC6: false,
    f6Escape: 54,
    f6Tacto: 0,
    f6Brecha: 0,
    valveGate: 1,
    currentY: 1.38,
    groundBelowY: 0,
    grillaL15: gridFloorOnly,
    grillaR15: gridFloorOnly,
    occFront63: 10,
    wantsLandingForGoal: false,
    exposedToLightSatiated: false,
    hambreGate: 1,
    sedGate: 0,
    nucleoTargetElevated: true,
    pasoActual: 13,
  });

  // Sobrevuelo 3D sobre un bloque de 1,00 m de alto sin colisión horizontal
  const testBlock12: Obstacle3D[] = [
    {
      id: 'muro_vuelo_p12',
      shape: 'box',
      x: 0,
      z: 0,
      radius: 0.5,
      width: 1.2,
      depth: 0.8,
      height: 1.0,
      elevationY: 0,
      colorHex: '#1E293B',
      accentHex: '#38BDF8',
      label: 'Muro Prueba Vuelo',
    },
  ];
  const groundOverBlock12 = computeGroundHeightAtPose(0, 0, testBlock12, 1.38);
  const bp12 = luctBrainOpen({
    pesoPorBit: LUCT_PORT_PESO_BIT,
    f7Mode: 'GUARDA_00',
    initialEstomago: 36,
  });
  luctBrainTick(bp12);
  const snap12 = luctBrainReadOutput(bp12);
  const flyPose12 = {
    ...createInitialBeetlePose(),
    x: 0,
    y: 1.38,
    z: 0.15,
    yaw: 0,
    speed: 1.4,
    isAirborne: true,
  };
  const flyStep12 = stepBeetlePhysics3D(
    flyPose12,
    snap12,
    true,
    testBlock12,
    true,
    12,
    0.05,
    0,
    null,
    null,
    null,
    null,
    { inShadow: false, dorsalLux: 215 },
    null,
    null,
    {
      isAirborne: true,
      targetAltitudeM: 1.55,
      targetPitchRad: fl12.targetPitchRad,
      targetRollRad: 0,
      targetHeadPitchRad: fl12.targetHeadPitchRad,
      airTurnBiasRadSec: 0,
      airSpeedScale: 1.15,
      obstaculoDebajo: true,
      elitroIzqLoad: fl12.elitroIzqLoad,
      elitroDerLoad: fl12.elitroDerLoad,
      liftAccelMps2: fl12.liftAccelMps2,
      wingRollTorque: fl12.wingRollTorque,
      wingPitchTorque: fl12.wingPitchTorque,
      campo15Enabled: true,
    }
  );

  // Prueba causal de turbulencia en vuelo: Campo 15 ON vs OFF bajo ráfaga ↓ (-2,8 m/s²) + lateral (+4,4 rad/s²)
  const emptyGrid12 = new Array(15).fill(0);
  const flTurbOn = createFlightElytraState('VUELO', 'RECOGIDAS', true);
  const flTurbOff = createFlightElytraState('VUELO', 'RECOGIDAS', false);
  let poseTurbOn: BeetlePose3D = {
    ...createInitialBeetlePose(),
    x: 0,
    y: 1.05,
    z: 0,
    vy: 0,
    rollRad: 0,
    rollRate: 0,
    pitchRad: 0,
    pitchRate: 0,
    speed: 0.8,
    isAirborne: true,
  };
  let poseTurbOff: BeetlePose3D = { ...poseTurbOn };
  let minYOn = poseTurbOn.y;
  let minYOff = poseTurbOff.y;
  let maxRollOn = 0;
  let maxRollOff = 0;
  let sawSwapOn = false;
  let peakLiftOn = 0;

  for (let step = 1; step <= 30; step++) {
    stepFlightElytraBridge(flTurbOn, {
      dtSec: 0.05,
      motorActivo: true,
      estomagoMasa: 72,
      c3Flow: 18,
      c6Flow: 18,
      muteDuctC3: false,
      muteDuctC6: false,
      f6Escape: 0,
      f6Tacto: 0,
      f6Brecha: 0,
      valveGate: 1,
      currentY: poseTurbOn.y,
      currentVy: poseTurbOn.vy ?? 0,
      currentRollRad: poseTurbOn.rollRad ?? 0,
      currentRollRate: poseTurbOn.rollRate ?? 0,
      currentPitchRad: poseTurbOn.pitchRad ?? 0,
      currentPitchRate: poseTurbOn.pitchRate ?? 0,
      groundBelowY: 0,
      grillaL15: emptyGrid12,
      grillaR15: emptyGrid12,
      occFront63: 0,
      wantsLandingForGoal: false,
      exposedToLightSatiated: false,
      hambreGate: 1,
      sedGate: 0,
      windY: -2.8,
      windX: -2.2,
      pasoActual: step,
    });
    if (Math.abs(flTurbOn.campo15RollSwap) > 0) sawSwapOn = true;
    if (flTurbOn.liftAccelMps2 > peakLiftOn) peakLiftOn = flTurbOn.liftAccelMps2;

    poseTurbOn = stepBeetlePhysics3D(
      poseTurbOn,
      snap12,
      true,
      [],
      true,
      step,
      0.05,
      0,
      null,
      null,
      null,
      null,
      { inShadow: false, dorsalLux: 215 },
      null,
      null,
      {
        isAirborne: flTurbOn.isAirborne,
        targetAltitudeM: flTurbOn.targetAltitudeM,
        targetPitchRad: flTurbOn.targetPitchRad,
        targetRollRad: flTurbOn.targetRollRad,
        targetHeadPitchRad: flTurbOn.targetHeadPitchRad,
        airTurnBiasRadSec: 0,
        airSpeedScale: 1,
        obstaculoDebajo: false,
        elitroIzqLoad: flTurbOn.elitroIzqLoad,
        elitroDerLoad: flTurbOn.elitroDerLoad,
        liftAccelMps2: flTurbOn.liftAccelMps2,
        wingRollTorque: flTurbOn.wingRollTorque,
        wingPitchTorque: flTurbOn.wingPitchTorque,
        windY: -2.8,
        windX: -2.2,
        windZ: 0,
        gustRollTorque: 4.4,
        gustPitchTorque: -1.4,
        campo15Enabled: true,
      }
    ).pose;
    if (poseTurbOn.y < minYOn) minYOn = poseTurbOn.y;
    if (Math.abs(poseTurbOn.rollRad ?? 0) > maxRollOn) {
      maxRollOn = Math.abs(poseTurbOn.rollRad ?? 0);
    }

    stepFlightElytraBridge(flTurbOff, {
      dtSec: 0.05,
      motorActivo: true,
      estomagoMasa: 72,
      c3Flow: 18,
      c6Flow: 18,
      muteDuctC3: false,
      muteDuctC6: false,
      f6Escape: 0,
      f6Tacto: 0,
      f6Brecha: 0,
      valveGate: 1,
      currentY: poseTurbOff.y,
      currentVy: poseTurbOff.vy ?? 0,
      currentRollRad: poseTurbOff.rollRad ?? 0,
      currentRollRate: poseTurbOff.rollRate ?? 0,
      currentPitchRad: poseTurbOff.pitchRad ?? 0,
      currentPitchRate: poseTurbOff.pitchRate ?? 0,
      groundBelowY: 0,
      grillaL15: emptyGrid12,
      grillaR15: emptyGrid12,
      occFront63: 0,
      wantsLandingForGoal: false,
      exposedToLightSatiated: false,
      hambreGate: 1,
      sedGate: 0,
      windY: -2.8,
      windX: -2.2,
      pasoActual: step,
    });
    poseTurbOff = stepBeetlePhysics3D(
      poseTurbOff,
      snap12,
      true,
      [],
      true,
      step,
      0.05,
      0,
      null,
      null,
      null,
      null,
      { inShadow: false, dorsalLux: 215 },
      null,
      null,
      {
        isAirborne: flTurbOff.isAirborne,
        targetAltitudeM: flTurbOff.targetAltitudeM,
        targetPitchRad: flTurbOff.targetPitchRad,
        targetRollRad: flTurbOff.targetRollRad,
        targetHeadPitchRad: flTurbOff.targetHeadPitchRad,
        airTurnBiasRadSec: 0,
        airSpeedScale: 1,
        obstaculoDebajo: false,
        elitroIzqLoad: flTurbOff.elitroIzqLoad,
        elitroDerLoad: flTurbOff.elitroDerLoad,
        liftAccelMps2: flTurbOff.liftAccelMps2,
        wingRollTorque: flTurbOff.wingRollTorque,
        wingPitchTorque: flTurbOff.wingPitchTorque,
        windY: -2.8,
        windX: -2.2,
        windZ: 0,
        gustRollTorque: 4.4,
        gustPitchTorque: -1.4,
        campo15Enabled: false,
      }
    ).pose;
    if (poseTurbOff.y < minYOff) minYOff = poseTurbOff.y;
    if (Math.abs(poseTurbOff.rollRad ?? 0) > maxRollOff) {
      maxRollOff = Math.abs(poseTurbOff.rollRad ?? 0);
    }
  }

  const campo15TurbulencePass =
    minYOn > 0.35 &&
    minYOff < minYOn - 0.35 &&
    maxRollOn < maxRollOff * 0.55 &&
    sawSwapOn &&
    peakLiftOn > FLIGHT_GRAVITY_MPS2 + 1.5 &&
    flTurbOff.campo15Status === 'BYPASS_OFF' &&
    flTurbOff.campo15RollSwap === 0;

  // Prueba de corte de alas en el aire: wingsCutOff=true apaga élitros (0/0) y cae por gravedad real
  const flCut12 = createFlightElytraState('VUELO', 'RECOGIDAS', true);
  flCut12.wingsCutOff = true;
  let poseCut12: BeetlePose3D = {
    ...createInitialBeetlePose(),
    x: 0,
    y: 1.2,
    z: 0,
    vy: 0,
    isAirborne: true,
    elytraOpen: 1,
  };
  for (let s = 1; s <= 22; s++) {
    stepFlightElytraBridge(flCut12, {
      dtSec: 0.05,
      motorActivo: true,
      estomagoMasa: 72,
      c3Flow: 18,
      c6Flow: 18,
      muteDuctC3: false,
      muteDuctC6: false,
      f6Escape: 0,
      f6Tacto: 0,
      f6Brecha: 0,
      valveGate: 1,
      currentY: poseCut12.y,
      currentVy: poseCut12.vy ?? 0,
      groundBelowY: 0,
      grillaL15: emptyGrid12,
      grillaR15: emptyGrid12,
      occFront63: 0,
      wantsLandingForGoal: false,
      exposedToLightSatiated: false,
      hambreGate: 1,
      sedGate: 0,
      pasoActual: s,
    });
    poseCut12 = stepBeetlePhysics3D(
      poseCut12,
      snap12,
      true,
      [],
      true,
      s,
      0.05,
      0,
      null,
      null,
      null,
      null,
      { inShadow: false, dorsalLux: 215 },
      null,
      null,
      {
        isAirborne: flCut12.isAirborne,
        targetAltitudeM: 0,
        targetPitchRad: 0,
        targetRollRad: 0,
        targetHeadPitchRad: 0,
        airTurnBiasRadSec: 0,
        airSpeedScale: 1,
        obstaculoDebajo: false,
        elitroIzqLoad: flCut12.elitroIzqLoad,
        elitroDerLoad: flCut12.elitroDerLoad,
        liftAccelMps2: flCut12.liftAccelMps2,
        wingRollTorque: 0,
        wingPitchTorque: 0,
        campo15Enabled: true,
      }
    ).pose;
  }
  const wingsCutFreeFallPass =
    flCut12.motivo === 'CORTE_ALAS' &&
    flCut12.elitroIzqLoad === 0 &&
    flCut12.elitroDerLoad === 0 &&
    flCut12.liftAccelMps2 === 0 &&
    poseCut12.y <= 0.05;

  // Prueba de giro en vuelo por balanceo lateral (C3 vs C6 -> alabeo roll -> curva yaw -> nivelación 0°)
  const flBank12 = createFlightElytraState('VUELO', 'RECOGIDAS', true);
  let poseBank12: BeetlePose3D = {
    ...createInitialBeetlePose(),
    x: 0,
    y: 1.05,
    z: 0,
    yaw: 0,
    vy: 0,
    rollRad: 0,
    rollRate: 0,
    speed: 1.15,
    isAirborne: true,
  };
  let peakBankLeft = 0;
  for (let s = 1; s <= 18; s++) {
    stepFlightElytraBridge(flBank12, {
      dtSec: 0.05,
      motorActivo: true,
      estomagoMasa: 72,
      c3Flow: 6,
      c6Flow: 24,
      muteDuctC3: false,
      muteDuctC6: false,
      f6Escape: 0,
      f6Tacto: 0,
      f6Brecha: 0,
      valveGate: 1,
      currentY: poseBank12.y,
      currentVy: poseBank12.vy ?? 0,
      currentRollRad: poseBank12.rollRad ?? 0,
      currentRollRate: poseBank12.rollRate ?? 0,
      currentPitchRad: poseBank12.pitchRad ?? 0,
      currentPitchRate: poseBank12.pitchRate ?? 0,
      turnDemandRadSec: 1.6,
      groundBelowY: 0,
      grillaL15: emptyGrid12,
      grillaR15: emptyGrid12,
      occFront63: 0,
      wantsLandingForGoal: false,
      exposedToLightSatiated: false,
      hambreGate: 1,
      sedGate: 0,
      pasoActual: s,
    });
    poseBank12 = stepBeetlePhysics3D(
      poseBank12,
      snap12,
      true,
      [],
      true,
      s,
      0.05,
      0,
      null,
      null,
      null,
      null,
      { inShadow: false, dorsalLux: 215 },
      null,
      null,
      {
        isAirborne: flBank12.isAirborne,
        targetAltitudeM: flBank12.targetAltitudeM,
        targetPitchRad: flBank12.targetPitchRad,
        targetRollRad: flBank12.targetRollRad,
        targetHeadPitchRad: flBank12.targetHeadPitchRad,
        airTurnBiasRadSec: 0,
        airSpeedScale: 1,
        obstaculoDebajo: false,
        elitroIzqLoad: flBank12.elitroIzqLoad,
        elitroDerLoad: flBank12.elitroDerLoad,
        liftAccelMps2: flBank12.liftAccelMps2,
        wingRollTorque: flBank12.wingRollTorque,
        wingPitchTorque: flBank12.wingPitchTorque,
        campo15Enabled: true,
      }
    ).pose;
    if ((poseBank12.rollRad ?? 0) > peakBankLeft) peakBankLeft = poseBank12.rollRad ?? 0;
  }
  const yawAfterLeftBank = poseBank12.yaw;
  // Al equilibrar C3 == C6 sin demanda lateral, regresa a horizontal 0°
  for (let s = 19; s <= 40; s++) {
    stepFlightElytraBridge(flBank12, {
      dtSec: 0.05,
      motorActivo: true,
      estomagoMasa: 72,
      c3Flow: 18,
      c6Flow: 18,
      muteDuctC3: false,
      muteDuctC6: false,
      f6Escape: 0,
      f6Tacto: 0,
      f6Brecha: 0,
      valveGate: 1,
      currentY: poseBank12.y,
      currentVy: poseBank12.vy ?? 0,
      currentRollRad: poseBank12.rollRad ?? 0,
      currentRollRate: poseBank12.rollRate ?? 0,
      currentPitchRad: poseBank12.pitchRad ?? 0,
      currentPitchRate: poseBank12.pitchRate ?? 0,
      turnDemandRadSec: 0,
      groundBelowY: 0,
      grillaL15: emptyGrid12,
      grillaR15: emptyGrid12,
      occFront63: 0,
      wantsLandingForGoal: false,
      exposedToLightSatiated: false,
      hambreGate: 1,
      sedGate: 0,
      pasoActual: s,
    });
    poseBank12 = stepBeetlePhysics3D(
      poseBank12,
      snap12,
      true,
      [],
      true,
      s,
      0.05,
      0,
      null,
      null,
      null,
      null,
      { inShadow: false, dorsalLux: 215 },
      null,
      null,
      {
        isAirborne: flBank12.isAirborne,
        targetAltitudeM: flBank12.targetAltitudeM,
        targetPitchRad: flBank12.targetPitchRad,
        targetRollRad: flBank12.targetRollRad,
        targetHeadPitchRad: flBank12.targetHeadPitchRad,
        airTurnBiasRadSec: 0,
        airSpeedScale: 1,
        obstaculoDebajo: false,
        elitroIzqLoad: flBank12.elitroIzqLoad,
        elitroDerLoad: flBank12.elitroDerLoad,
        liftAccelMps2: flBank12.liftAccelMps2,
        wingRollTorque: flBank12.wingRollTorque,
        wingPitchTorque: flBank12.wingPitchTorque,
        campo15Enabled: true,
      }
    ).pose;
  }
  const bankedTurnPass =
    peakBankLeft > 0.22 &&
    yawAfterLeftBank > 0.32 &&
    Math.abs(poseBank12.rollRad ?? 1) < 0.08;

  const smoothLandingWingsOnPass =
    flLand12.isLandingDescent &&
    flLand12.elitroIzqLoad > 0 &&
    flLand12.elitroDerLoad > 0 &&
    flLand12.liftAccelMps2 > 3.0;

  // Regresión de visión de muro frontal: un muro 3×3 (9 bits) en v=1,2,3 conserva 9/9 bits en C
  const wallMem12 = createCapacitiveMemoryState(0);
  const frontWall9 = [0, 1, 1, 1, 0, 0, 1, 1, 1, 0, 0, 1, 1, 1, 0];
  let frontWallPreserved12 = true;
  for (let s = 1; s <= 4; s++) {
    const r = stepCapacitiveMirrorMemory(
      wallMem12,
      { x: 0, z: 1.0 - s * 0.08, yaw: 0, isTouchingWallOrObs: false, speed: 1.6 },
      frontWall9,
      frontWall9,
      s,
      false
    );
    if (r.bitsNoveltyL !== 9 || r.bitsNoveltyR !== 9) {
      frontWallPreserved12 = false;
      break;
    }
  }

  // Verificación de altura de sobrevuelo Campo 15 sobre plataforma de 0,96 m y mirada aérea descendente
  const flClimb12 = createFlightElytraState('AUTO', 'RECOGIDAS', true);
  let poseClimb12: BeetlePose3D = {
    ...createInitialBeetlePose(),
    x: 0,
    y: 0,
    z: 0,
    vy: 0,
    speed: 0.9,
  };
  let peakYClimb12 = 0;
  let downwardPitchAirborne12 = 0;
  for (let s = 1; s <= 40; s++) {
    stepFlightElytraBridge(flClimb12, {
      dtSec: 0.05,
      motorActivo: true,
      estomagoMasa: 36,
      c3Flow: 18,
      c6Flow: 18,
      muteDuctC3: false,
      muteDuctC6: false,
      f6Escape: 0,
      f6Tacto: 0,
      f6Brecha: 0,
      valveGate: 1,
      currentY: poseClimb12.y,
      currentVy: poseClimb12.vy ?? 0,
      groundBelowY: 0,
      grillaL15: emptyGrid12,
      grillaR15: emptyGrid12,
      occFront63: 0,
      wantsLandingForGoal: false,
      exposedToLightSatiated: false,
      hambreGate: 1,
      sedGate: 0,
      nucleoTargetElevated: poseClimb12.y < 0.8,
      nucleoTargetBelow: poseClimb12.y >= 1.1,
      nucleoVerticalBias: poseClimb12.y < 0.8 ? 0.65 : -0.45,
      pasoActual: s,
    });
    poseClimb12 = stepBeetlePhysics3D(
      poseClimb12,
      snap12,
      true,
      [],
      true,
      s,
      0.05,
      0,
      null,
      null,
      null,
      null,
      { inShadow: false, dorsalLux: 215 },
      null,
      null,
      {
        isAirborne: flClimb12.isAirborne,
        targetAltitudeM: flClimb12.targetAltitudeM,
        targetPitchRad: flClimb12.targetPitchRad,
        targetRollRad: flClimb12.targetRollRad,
        targetHeadPitchRad: flClimb12.targetHeadPitchRad,
        airTurnBiasRadSec: 0,
        airSpeedScale: 1,
        obstaculoDebajo: false,
        elitroIzqLoad: flClimb12.elitroIzqLoad,
        elitroDerLoad: flClimb12.elitroDerLoad,
        liftAccelMps2: flClimb12.liftAccelMps2,
        wingRollTorque: flClimb12.wingRollTorque,
        wingPitchTorque: flClimb12.wingPitchTorque,
        campo15Enabled: true,
      }
    ).pose;
    if (poseClimb12.y > peakYClimb12) peakYClimb12 = poseClimb12.y;
    if (poseClimb12.y >= 1.15 && flClimb12.targetHeadPitchRad < downwardPitchAirborne12) {
      downwardPitchAirborne12 = flClimb12.targetHeadPitchRad;
    }
  }
  const overheadFoodClearancePass12 =
    peakYClimb12 >= 1.25 && downwardPitchAirborne12 <= -0.34;

  // Verificación de cruce 3 cámaras C=(V_L|V_R)&N (sólido comida vs hueco agua),
  // tensión triangular 1/4->3/4 T_s(A,B) y frenado Campo 15 sin pasarse de largo (< 0,80 m)
  const solidFoodMask = [
    0, 1, 1, 1, 0,
    0, 1, 1, 1, 0,
    0, 1, 1, 1, 0,
  ]; // centro (u=1,v=2 -> idx 7) = 1 (sólido)
  const hollowWaterMask = [
    0, 1, 1, 1, 0,
    0, 1, 0, 1, 0,
    0, 1, 1, 1, 0,
  ]; // centro (u=1,v=2 -> idx 7) = 0 (transparente al medio)
  const farFreeMask = [
    0, 0, 0, 0, 0,
    0, 0, 1, 0, 0,
    0, 0, 0, 0, 0,
  ]; // 1/9 = 11% (< 1/4)
  const midApproachMask = [
    0, 0, 0, 0, 0,
    0, 1, 1, 1, 0,
    0, 0, 1, 1, 0,
  ]; // 5/9 = 56% (1/4..3/4)
  const nearFocusMask = [
    0, 0, 1, 0, 0,
    0, 1, 1, 1, 0,
    0, 1, 1, 1, 0,
  ]; // 7/9 = 78% (>= 3/4)
  const u2CrossMask = [
    0, 0, 0, 0, 0,
    0, 0, 0, 0, 0,
    0, 1, 1, 1, 0,
  ]; // cruce en fila inferior u=2

  const regMonocular = evaluateThreeCameraCrossAndPulse15({
    grillaL15: nearFocusMask,
    grillaR15: emptyGrid12,
    nucleoComida15: nearFocusMask,
    estomagoMasa: 90,
    hambreGate: 1,
    sedGate: 0,
  });
  const regSolidHungry = evaluateThreeCameraCrossAndPulse15({
    grillaL15: solidFoodMask,
    grillaR15: solidFoodMask,
    nucleoComida15: solidFoodMask,
    estomagoMasa: 90,
    hambreGate: 1,
    sedGate: 0,
  });
  const regSolidThirstyOnly = evaluateThreeCameraCrossAndPulse15({
    grillaL15: solidFoodMask,
    grillaR15: solidFoodMask,
    nucleoComida15: solidFoodMask,
    estomagoMasa: 90,
    hambreGate: 0,
    sedGate: 1,
  });
  const regHollowThirsty = evaluateThreeCameraCrossAndPulse15({
    grillaL15: hollowWaterMask,
    grillaR15: hollowWaterMask,
    nucleoAgua15: hollowWaterMask,
    estomagoMasa: 90,
    hambreGate: 0,
    sedGate: 1,
  });
  const regHollowHungryOnly = evaluateThreeCameraCrossAndPulse15({
    grillaL15: hollowWaterMask,
    grillaR15: hollowWaterMask,
    nucleoAgua15: hollowWaterMask,
    estomagoMasa: 90,
    hambreGate: 1,
    sedGate: 0,
  });
  const regFree = evaluateThreeCameraCrossAndPulse15({
    grillaL15: farFreeMask,
    grillaR15: farFreeMask,
    nucleoComida15: farFreeMask,
    estomagoMasa: 108,
    hambreGate: 1,
    sedGate: 0,
    isAirborne: true,
  });
  const regMid = evaluateThreeCameraCrossAndPulse15({
    grillaL15: midApproachMask,
    grillaR15: midApproachMask,
    nucleoComida15: midApproachMask,
    estomagoMasa: 108,
    hambreGate: 1,
    sedGate: 0,
    isAirborne: true,
  });
  const regNear = evaluateThreeCameraCrossAndPulse15({
    grillaL15: nearFocusMask,
    grillaR15: nearFocusMask,
    nucleoComida15: nearFocusMask,
    estomagoMasa: 108,
    hambreGate: 1,
    sedGate: 0,
    isAirborne: true,
  });
  const regTouchdown = evaluateThreeCameraCrossAndPulse15({
    grillaL15: u2CrossMask,
    grillaR15: u2CrossMask,
    nucleoComida15: u2CrossMask,
    estomagoMasa: 90,
    hambreGate: 1,
    sedGate: 0,
    targetBelowHorizon: true,
    isAirborne: true,
    isLandingDescent: true,
    overElevatedPlatform: true,
  });

  // Simulación de descenso desde y=1,48 m hasta plataforma y=0,96 m con regulador Campo 15:
  // debe tocar la plataforma avanzando menos de 0,65 m (< 0,80 m mitad de plataforma -> sin pasarse de largo)
  const platTouchObs12: Obstacle3D[] = [
    {
      id: 'plat_touchdown_p12',
      shape: 'box',
      x: 0,
      z: 0,
      radius: 0.8,
      width: 1.6,
      depth: 1.6,
      height: 0.96,
      elevationY: 0,
      colorHex: '#1E293B',
      accentHex: '#38BDF8',
      label: 'Plataforma Descenso P12',
    },
  ];
  const flTouch12 = createFlightElytraState('AUTO', 'RECOGIDAS', true);
  let poseTouch12: BeetlePose3D = {
    ...createInitialBeetlePose(),
    x: 0,
    y: 1.48,
    z: 0,
    yaw: 0,
    vy: 0,
    speed: 1.1,
    isAirborne: true,
  };
  for (let s = 1; s <= 36; s++) {
    stepFlightElytraBridge(flTouch12, {
      dtSec: 0.05,
      motorActivo: true,
      estomagoMasa: 72,
      c3Flow: 18,
      c6Flow: 18,
      muteDuctC3: false,
      muteDuctC6: false,
      f6Escape: 0,
      f6Tacto: 0,
      f6Brecha: 0,
      valveGate: 1,
      currentY: poseTouch12.y,
      currentVy: poseTouch12.vy ?? 0,
      groundBelowY: 0.96,
      grillaL15: u2CrossMask,
      grillaR15: u2CrossMask,
      occFront63: 0,
      wantsLandingForGoal: true,
      exposedToLightSatiated: false,
      hambreGate: 1,
      sedGate: 0,
      nucleoTargetElevated: false,
      nucleoTargetBelow: true,
      nucleoVerticalBias: -0.6,
      pasoActual: s,
    });
    const pulseStepTouch = evaluateThreeCameraCrossAndPulse15({
      grillaL15: u2CrossMask,
      grillaR15: u2CrossMask,
      nucleoComida15: u2CrossMask,
      estomagoMasa: 72,
      hambreGate: 1,
      sedGate: 0,
      targetBelowHorizon: true,
      isAirborne: flTouch12.isAirborne,
      isLandingDescent: flTouch12.isLandingDescent,
      overElevatedPlatform: true,
    });
    poseTouch12 = stepBeetlePhysics3D(
      poseTouch12,
      snap12,
      true,
      platTouchObs12,
      true,
      s,
      0.05,
      0,
      null,
      null,
      null,
      null,
      { inShadow: false, dorsalLux: 215 },
      null,
      { pulseRegulator: pulseStepTouch },
      {
        isAirborne: flTouch12.isAirborne,
        isLandingDescent: flTouch12.isLandingDescent,
        targetAltitudeM: flTouch12.targetAltitudeM,
        targetPitchRad: flTouch12.targetPitchRad,
        targetRollRad: flTouch12.targetRollRad,
        targetHeadPitchRad: flTouch12.targetHeadPitchRad,
        airTurnBiasRadSec: 0,
        airSpeedScale: 1,
        obstaculoDebajo: false,
        elitroIzqLoad: flTouch12.elitroIzqLoad,
        elitroDerLoad: flTouch12.elitroDerLoad,
        liftAccelMps2: flTouch12.liftAccelMps2,
        wingRollTorque: flTouch12.wingRollTorque,
        wingPitchTorque: flTouch12.wingPitchTorque,
        campo15Enabled: true,
      }
    ).pose;
    if (poseTouch12.y <= 0.97) break;
  }
  const touchdownHorizDist12 = Math.abs(poseTouch12.z);

  const threeCamPulseRegPass12 =
    regMonocular.triTensionTs === 0 &&
    regSolidHungry.centerSolid === 1 &&
    regSolidHungry.crossTopologyKind === 'SOLIDO_COMIDA' &&
    regSolidHungry.crossMatchesNeed === true &&
    regSolidThirstyOnly.crossMatchesNeed === false &&
    regHollowThirsty.centerSolid === 0 &&
    regHollowThirsty.crossTopologyKind === 'HUECO_AGUA' &&
    regHollowThirsty.crossMatchesNeed === true &&
    regHollowHungryOnly.crossMatchesNeed === false &&
    regFree.overlapRegime === 'LIBRE_<1/4' &&
    regFree.pulseLevel15 === 15 &&
    regMid.overlapRegime === 'ACERCAMIENTO_1/4_3/4' &&
    regMid.pulseLevel15 < regFree.pulseLevel15 &&
    regMid.pulseLevel15 > regNear.pulseLevel15 &&
    regNear.overlapRegime === 'FOCO_>=3/4' &&
    regNear.pulseLevel15 <= 2 &&
    regTouchdown.u2TargetBrakeActive &&
    regTouchdown.pulseSpeedMps <= 0.24 &&
    poseTouch12.y <= 0.97 &&
    touchdownHorizDist12 < 0.65;

  const p12Pass =
    zMirrorAllPass &&
    noNeedStaysGrounded12 &&
    odorElevated12.targetElevatedAbove &&
    fl12.gazeUpActive &&
    fl12.targetHeadPitchRad > 0.2 &&
    fl12.motivo === 'OBJETIVO_ALTURA' &&
    fl12.estratoZ7 + fl12.rebote180Z7 === 7 &&
    fl12.elitroIzq54B.length + fl12.elitroDer54B.length === ELITRO_BYTES_TOTAL &&
    fl12.isAirborne &&
    fl12.deltaV > 0 &&
    fl12.pitchBalanceInt === 10 &&
    flLand12.autoFlightHoldSec === 0 &&
    flLand12.targetAltitudeM === 0.96 &&
    flLand12.motivo === 'ATERRIZAJE' &&
    Math.abs(platFood0.y - 0.96) < 0.01 &&
    Math.abs(groundOnPlat12 - 0.96) < 0.01 &&
    contactFromFloor12 === null &&
    contactOnPlatform12 !== null &&
    tuckedOk12 &&
    flOff12.elitroIzqLoad === 0 &&
    flOff12.elitroDerLoad === 0 &&
    flOff12.targetAltitudeM === 0 &&
    groundOverBlock12 === 1.0 &&
    !flyStep12.collided &&
    flyStep12.pose.y >= 1.38 &&
    frontWallPreserved12 &&
    campo15TurbulencePass &&
    wingsCutFreeFallPass &&
    bankedTurnPass &&
    smoothLandingWingsOnPass &&
    overheadFoodClearancePass12 &&
    threeCamPulseRegPass12;

  return [
    {
      id: 'P1_INVERSION_63_64',
      titulo: 'P1: Inversión exacta en 63/64 (20 + 42/43/44)',
      pass: p1Pass,
      medido: `42→g=${ev42.gate} | 43→T=${ev43.tFree},S=${ev43.sOcc},g=${ev43.gate} | 44→${ev44.lhs}<${ev44.rhs},g=${ev44.gate}`,
      criterio: 'En 63 T=S=13 gate=1; en 64 52288<54560 gate=0',
    },
    {
      id: 'P2_DESVIO_MURO_COMIDA',
      titulo: 'P2: Desvío por muro frente a comida 5×3',
      pass: p2Pass,
      medido: `gate0=${sawGate0} v_min=${minSpeedDuringGate0 === 99 ? '0.00' : minSpeedDuringGate0.toFixed(2)} d_min=${minFoodDist.toFixed(2)}m`,
      criterio: 'gate=0 elige flanco con mayor T libre sin 0.00 m/s',
    },
    {
      id: 'P3_PULSO_ANTIESTASIS_1_9',
      titulo: 'P3: Pulso anti-estasis 1/9 (paso mod 9 == 0)',
      pass: p3Pass,
      medido: `pulso9=${sawPulse9} Δyaw9=${yawMovedAt9.toFixed(3)} ΔyawTot=${Math.abs(poseP3.yaw).toFixed(3)}`,
      criterio: 'Rompe quietud hacia flanco con menor memoria C',
    },
    {
      id: 'P4_CONSERVACION_4200_C99',
      titulo: 'P4: Conservación 420 / 4200 pulsos + C99 intacto',
      pass: p4Pass,
      medido: `420:Σ=${sumAt420}(Δ=${deltaAt420}) | 4200:Σ=${sumAt4200}(Δ=${deltaAt4200})`,
      criterio: 'est+res==108 (Δ=0) y SHA-256 C99 congelado',
    },
    {
      id: 'P5_AUTOPERCEPCION_BITS_1A1',
      titulo: 'P5: Autopercepción 30×18 cm por bits (6 cm/bit)',
      pass: p5Pass,
      medido: `3b→libre=${gapAs3b.maxFreeBins}b cabe=${gapAs3b.cabe} | 4b→cabe=${gapAs4b.cabe}`,
      criterio: 'Compara huecos libres contra patrón corporal sin trigonometría',
    },
    {
      id: 'P6_CABEZA_EQUILIBRIO_ESQUINA',
      titulo: 'P6: Cabeza rotatoria rompe equilibrio L≈R sin mover patas',
      pass: p6Pass,
      medido: `scan0=${sawScanHoldZeroSpeed} goalYaw=${resolvedGoalYaw !== null ? resolvedGoalYaw.toFixed(2) : 'null'}`,
      criterio: 'Patas a 0.00 m/s en barrido hasta fijar ruta válida',
    },
    {
      id: 'P7_CUEVA_3_BLOQUES_SOMBRA',
      titulo: 'P7: Refugio 3 bloques + triangulación binocular óptica de sombra',
      pass: p7Pass,
      medido: `techoY=${roof1?.elevationY ?? 0}m inShadow=${dorsalInside.inShadow} | tri:disp=${shadowTri7.disparityLR} d≈${shadowTri7.triangulatedDistM ?? '--'}m sesgo=${shadowTri7.steerBias.toFixed(2)} C3=${shadowTri7.guideIzqBits}b`,
      criterio: 'Detecta sombra proyectada bajo techo en u=2 sin confundir muro y triangula dirección/distancia en L/R',
    },
    {
      id: 'P8_LETARGO_REANIMACION_54',
      titulo: 'P8: Letargo CN1 en 0 y Reanimar manual (54 + 54 = 108)',
      pass: p8Pass,
      medido: `letargo=${stayedZeroDuringSleep} mov=${movedP8} est=${snapAfterReanimate.estomago_masa} res=${snapAfterReanimate.reserva_masa} vel=${physAfterReanimate.pose.speed.toFixed(2)}`,
      criterio: 'Mantiene 0.00 m/s en 0; Reanimar transfiere 54 con Δ=0 y retoma marcha',
    },
    {
      id: 'P9_PROFUNDIDAD_EQUILIBRIO_TS',
      titulo: 'P9: Profundidad binocular T_s(a,b) y prioridad de vista',
      pass: p9Pass,
      medido: `farOcc=${depthFar.occFront} steer=${depthFar.steerSign} eqTs=${depthEq.tensionTs} giro=${snapP9.giro_neto}`,
      criterio: 'Desvío temprano sin F6 cercano, Ts=15 en equilibrio 31/32 y vista manda sobre guía',
    },
    {
      id: 'P10_CAMARA_NUCLEO_2D_GUIA',
      titulo: 'P10: Cámara 2D detecta mancha 1 px a distancia y barre si no la ve',
      pass: p10Pass,
      medido: `sello=${ext10.detectedSealType} olfL=${ext10.olfIzqBits} sweepYaw=${physSearch.pose.yawRate.toFixed(2)}`,
      criterio: '1 px en x=12 guía olfL>0; sin mancha activa barrido de búsqueda',
    },
    {
      id: 'P11_LUZ_MOVIL_Y_METABOLISMO_LENTO',
      titulo: 'P11: Metabolismo lento (Δ=0) + luz móvil desaloja refugio',
      pass: p11Pass,
      medido: `t60=${snapP11At60.estomago_masa}/${snapP11At60.agua_masa} t140=${snapP11At140.estomago_masa}/${snapP11At140.agua_masa} | sombra=${dorsalShaded11.inShadow}(v=${physRest11.pose.speed.toFixed(2)}) -> luz=${!dorsalExposed11.inShadow}(v=${physRelocate11.pose.speed.toFixed(2)})`,
      criterio: 'Reposo 120/140 ticks (Δ=0); al entrar luz en refugio pasa de 0.00 a marcha autónoma',
    },
    {
      id: 'P12_VUELO_MURO_180_Y_ELITROS',
      titulo: 'P12: Cruce 3-cám + pulso C15 (1/4–3/4), sobrevuelo >1,25 m y posado exacto',
      pass: p12Pass,
      medido: `pulso ${regFree.pulseLevel15}→${regMid.pulseLevel15}→${regNear.pulseLevel15}→${regTouchdown.pulseLevel15}/15 | posado Δz=${touchdownHorizDist12.toFixed(2)}m (<0,80m) | sobrevuelo=${peakYClimb12.toFixed(2)}m | bank=${Math.round((peakBankLeft * 180) / Math.PI)}°`,
      criterio: 'Cruce sólido(1)/hueco(0), frenado 1/4→3/4 T_s(A,B) en Campo 15, posado <0,65 m sobre plataforma y caída al cortar alas',
    },
    {
      id: 'CN1_PARADA_METABOLICA_0',
      titulo: 'CN1: Parada metabólica (estomago == 0)',
      pass: cn1Pass,
      medido: `vel=${speedCn1.toFixed(2)} m/s pulso1/9=${pulseActiveCn1}`,
      criterio: '0.00 m/s y sin pulso exploratorio',
    },
    {
      id: 'CN2_FRONTERA_NULA_SIN_NAN',
      titulo: 'CN2: Frontera nula sin NaN / Infinity',
      pass: cn2Pass,
      medido: `T(0,63)=${tZeroA} T(63,0)=${tZeroB} S(63,0)=${evMaxA.sOcc}`,
      criterio: 'Denominador nulo devuelve 0 entero exacto',
    },
    {
      id: 'CN3_DESACOPLE_SIN_DEPREDADOR',
      titulo: 'CN3: Desacople sin depredador en escena 3D',
      pass: cn3Pass,
      medido: `amenazas=${predatorCount} (solo urgencia, muro y memoria C)`,
      criterio: '0 entidades de depredador instanciadas',
    },
    {
      id: 'FOCO_P1_2D_GLOBAL',
      titulo: 'Foco §7 P1: Régimen 2D Global (< 6 bits)',
      pass: focoP1Pass,
      medido: `act=${focoFar.activosConjuntos}b foco=${focoFar.enFoco} dispLR=${focoFar.dispLR} olfL=${ext10.olfIzqBits}`,
      criterio: 'Sin Foco 3D dispLR=0 y Calórica guía en 2D plano',
    },
    {
      id: 'FOCO_P2_ACTIVACION_DISPARIDAD',
      titulo: 'Foco §7 P2: Activación Foco 3D y dispLR',
      pass: focoP2Pass,
      medido: `act=${focoNear.activosConjuntos}b sol=${focoNear.solapamientoLR} dispLR=${focoNear.dispLR}`,
      criterio: 'act>=6 y sol>=3 activan Foco 3D con disparidad entera',
    },
    {
      id: 'FOCO_P3_CRUCE_COMIDA_AGUA_MURO',
      titulo: 'Foco §7 P3: Cruce Comida/Agua/Muro + No-Ceguera',
      pass: focoP3Pass,
      medido: `C=${crossComida.objetoCruzado} A_noc=${crossAguaNoCeguera.objetoCruzado}(abs=${crossAguaNoCeguera.puedeAbsorber}) M=${crossWall.objetoCruzado}`,
      criterio: 'Desambigua ADN_v×ADN_n y reconoce Agua sin consumir si sed=0',
    },
    {
      id: 'FOCO_P4_CONSERVACION_DUAL_1260',
      titulo: 'Foco §7 P4: Conservación Dual 420 / 1260 ticks (Δ=0)',
      pass: focoP4Pass,
      medido: `est+res=${snapDualEnd.estomago_masa + snapDualEnd.reserva_masa} agua+res=${snapDualEnd.agua_masa + snapDualEnd.reserva_agua_masa} Δ=${snapDualEnd.delta_masa}`,
      criterio: 'Ambos tanques conservan 108 (Δ=0) tras consumo y metabolismo',
    },
    {
      id: 'FOCO_CN1_CALORICA_OFF',
      titulo: 'Foco §7 CN1: Cámara Calórica OFF',
      pass: focoCn1Pass,
      medido: `ADN_n=${formatAdn20Hex(crossCn1.adnNucleo)} cruce=${crossCn1.objetoCruzado} abs=${crossCn1.puedeAbsorber}`,
      criterio: 'Sin ADN_nucleo clasifica sólido y no absorbe',
    },
    {
      id: 'FOCO_CN2_FOCO_FORZADO_OFF',
      titulo: 'Foco §7 CN2: Foco 3D forzado OFF',
      pass: focoCn2Pass,
      medido: `foco=${crossCn2.enFoco3D} dispLR=${crossCn2.dispLR} abs=${crossCn2.puedeAbsorber}`,
      criterio: 'Bloqueo de Foco anula disparidad y absorción 1 a 1',
    },
    {
      id: 'FOCO_CN3_INTEGRIDAD_C99',
      titulo: 'Foco §7 CN3: Integridad C99 congelada',
      pass: focoCn3Pass,
      medido: `.h=${FROZEN_AUTOMATA_H_SHA256.slice(0, 8)} .c=${FROZEN_AUTOMATA_C_SHA256.slice(0, 8)}`,
      criterio: 'SHA-256 intacto en luct_automata.h/.c',
    },
    (() => {
      // P13: Segundo ciclo de comida (107 -> 108, firma 4 bits) + Cueva Lectura A (T H I D S) + Geometría hueca
      const bp13 = luctBrainOpen({ pesoPorBit: 6, f7Mode: 'PEDAL_ACTIVO', initialEstomago: 108 });
      // Llevar estomago a 107 (108 - 1 = 107) vía gasto metabólico exacto: 60 ticks caminando saciado
      for (let t = 1; t <= 60; t++) {
        luctBrainTick(bp13);
        luctBrainMetabolicStep(bp13, true, false, 1, false);
      }
      // Forzar hambre_gate=1 con 107/108 (escenario exacto del desfase 107 < 108 tras comer 6 en 6)
      bp13.hambre_gate = 1;
      const snapBefore13 = luctBrainReadOutput(bp13);
      const sync13 = createFoodGepSyncState();
      // Construir comida con 4 bits remanentes (sin el centro idx 7) tras primer ciclo
      const rem4GepL = [1, 1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1];
      const rem4GepC = rem4GepL.map((b) => (b === 1 ? 0 : 1));
      let rem4BitMask15 = 0;
      for (let i = 0; i < 15; i++) {
        if (rem4GepL[i] === 1) rem4BitMask15 |= 1 << i;
      }
      const foodRem4 = {
        id: 'food_rem4',
        x: 0,
        z: -1.0,
        gep: {
          gepL: rem4GepL,
          gepC: rem4GepC,
          bitMask15: rem4BitMask15,
          activeBits: 4,
          absorbedBits: 11,
          initialBits: 15,
        },
      };

      // Cruce 3 cámaras con 4 bits periféricos (sin centro idx 7): nucleoComida15 mantiene centerSolid === 1
      const rem4Cross = evaluateThreeCameraCrossAndPulse15({
        grillaL15: rem4GepL,
        grillaR15: rem4GepL,
        nucleoComida15: rem4GepL,
        nucleoAgua15: new Array(15).fill(0),
        estomagoMasa: snapBefore13.estomago_masa,
        hambreGate: 1,
        sedGate: 0,
      });

      // Absorber el residuo final 107 -> 108 (1 unidad, Δ = 0) en ciclo sincronizado de 20 ticks
      let totalSwappedEnergy13 = 0;
      for (let k = 1; k <= 25; k++) {
        const res13 = stepFoodGepSynchronizer(sync13, {
          motorActivo: true,
          hambreGate: bp13.hambre_gate,
          estomagoMasa: luctBrainReadOutput(bp13).estomago_masa,
          estomagoMaxMasa: ESTOMAGO_MAX_MASA,
          pesoPorBit: 6,
          contactFood: foodRem4,
          currentF6BoundaryOcc: 0,
          beetlePos: { x: 0, z: -0.65, yaw: 0 },
          red: bp13.red,
          brainStepTick: 60 + k,
        });
        if (res13.swappedEnergyUnits > 0) {
          totalSwappedEnergy13 += res13.swappedEnergyUnits;
          luctBrainEatFood(bp13, res13.swappedEnergyUnits);
        }
      }
      const snapAfter13 = luctBrainReadOutput(bp13);

      // Evaluar invariante T H I D S (Lectura A) sobre 4 formas de cueva y 4 controles negativos
      const mkRows = (r0: string, r1: string, r2: string): number[] =>
        `${r0}${r1}${r2}`.split('').map((c) => (c === '1' ? 1 : 0));
      const shMid5 = [0, 40, 40, 40, 0];
      const shSmall5 = [0, 40, 0, 0, 0];
      const shEmpty5 = [0, 0, 0, 0, 0];

      const caveSquare = evaluateCaveInvariantTHIDS({
        grillaL15: mkRows('11111', '10001', '10001'),
        grillaR15: mkRows('11111', '10001', '10001'),
        floorShadowMaskL5: shMid5,
        floorShadowMaskR5: shMid5,
      });
      const caveTri = evaluateCaveInvariantTHIDS({
        grillaL15: mkRows('00100', '01010', '10001'),
        grillaR15: mkRows('00100', '01010', '10001'),
        floorShadowMaskL5: shMid5,
        floorShadowMaskR5: shMid5,
      });
      const caveArch = evaluateCaveInvariantTHIDS({
        grillaL15: mkRows('01110', '10001', '10001'),
        grillaR15: mkRows('01110', '10001', '10001'),
        floorShadowMaskL5: shMid5,
        floorShadowMaskR5: shMid5,
      });
      const caveFarShifted = evaluateCaveInvariantTHIDS({
        grillaL15: mkRows('01000', '10100', '10100'),
        grillaR15: mkRows('01000', '10100', '10100'),
        floorShadowMaskL5: shSmall5,
        floorShadowMaskR5: shSmall5,
      });
      const negSolidWall = evaluateCaveInvariantTHIDS({
        grillaL15: mkRows('11111', '11111', '11111'),
        grillaR15: mkRows('11111', '11111', '11111'),
        floorShadowMaskL5: shMid5,
        floorShadowMaskR5: shMid5,
      });
      const negClosedTri = evaluateCaveInvariantTHIDS({
        grillaL15: mkRows('00100', '01010', '11111'),
        grillaR15: mkRows('00100', '01010', '11111'),
        floorShadowMaskL5: shMid5,
        floorShadowMaskR5: shMid5,
      });
      const negLitCorridor = evaluateCaveInvariantTHIDS({
        grillaL15: mkRows('11111', '10001', '10001'),
        grillaR15: mkRows('11111', '10001', '10001'),
        floorShadowMaskL5: shEmpty5,
        floorShadowMaskR5: shEmpty5,
      });
      const negOpenShadow = evaluateCaveInvariantTHIDS({
        grillaL15: new Array(15).fill(0),
        grillaR15: new Array(15).fill(0),
        floorShadowMaskL5: shMid5,
        floorShadowMaskR5: shMid5,
      });

      // Geometría plataforma_vuelo: hueco transitable bajo plataforma y dentro de cueva triangular NE
      const platObs13 = getObstaclePreset('plataforma_vuelo');
      const underPlatPose: BeetlePose3D = {
        ...createInitialBeetlePose(),
        x: 0,
        y: 0,
        z: -0.85,
      };
      const groundUnderPlat = computeGroundHeightAtPose(0, -0.85, platObs13, 0);
      const groundAbovePlat = computeGroundHeightAtPose(0, -0.85, platObs13, 1.4);
      const dorsalUnderPlat = computeDorsalShadowSensor(underPlatPose, platObs13);

      const insideTriPose: BeetlePose3D = {
        ...createInitialBeetlePose(),
        x: 2.35,
        y: 0,
        z: -1.85,
      };
      const dorsalInsideTri = computeDorsalShadowSensor(insideTriPose, platObs13);
      const stepInsideTri = stepBeetlePhysics3D(
        { ...insideTriPose, yaw: 0, z: -1.2 },
        snapAfter13,
        true,
        platObs13,
        true,
        1,
        0.1,
        0,
        null,
        null,
        null,
        null,
        {
          inShadow: false,
          dorsalLux: 215,
          preferCaveSearch: true,
        }
      );

      const p13Pass =
        snapBefore13.estomago_masa === 107 &&
        totalSwappedEnergy13 === 1 &&
        snapAfter13.estomago_masa === 108 &&
        snapAfter13.hambre_gate === 0 &&
        snapAfter13.delta_masa === 0 &&
        rem4Cross.centerSolid === 1 &&
        rem4Cross.crossTopologyKind === 'SOLIDO_COMIDA' &&
        caveSquare.isCave &&
        caveSquare.word5Bin === '11111' &&
        caveTri.isCave &&
        caveTri.word5Bin === '11111' &&
        caveArch.isCave &&
        caveArch.word5Bin === '11111' &&
        caveFarShifted.isCave &&
        caveFarShifted.word5Bin === '11111' &&
        !negSolidWall.isCave &&
        !negClosedTri.isCave &&
        !negLitCorridor.isCave &&
        negLitCorridor.word5Bin === '11110' &&
        !negOpenShadow.isCave &&
        negOpenShadow.word5Bin === '01001' &&
        groundUnderPlat === 0 &&
        Math.abs(groundAbovePlat - 0.96) < 0.02 &&
        dorsalUnderPlat.underRoof === true &&
        dorsalUnderPlat.inShadow === true &&
        dorsalInsideTri.underRoof === true &&
        dorsalInsideTri.inShadow === true &&
        !stepInsideTri.collided;

      return {
        id: 'P13_SEGUNDO_CICLO_Y_CUEVA_THIDS' as const,
        titulo: 'P13: 2° ciclo (107→108 + 4b) y Cueva Lectura A (T H I D S)',
        pass: p13Pass,
        medido: `est=${snapBefore13.estomago_masa}→${snapAfter13.estomago_masa}(+${totalSwappedEnergy13},Δ=${snapAfter13.delta_masa},gate=${snapAfter13.hambre_gate}) 4b=${rem4Cross.crossTopologyKind} | THIDS:sq=${caveSquare.word5Bin},tri=${caveTri.word5Bin},arc=${caveArch.word5Bin},far=${caveFarShifted.word5Bin},neg=${negLitCorridor.word5Bin}/${negOpenShadow.word5Bin} | techoPlat=${dorsalUnderPlat.underRoof}(y0=${groundUnderPlat},yTop=${groundAbovePlat.toFixed(2)}) tri=${dorsalInsideTri.underRoof}`,
        criterio: 'Absorbe residuo 107→108 (Δ=0), 4 bits siguen sólidos, THIDS=11111 en cueva cuadrada/triangular/arco/lejana y rechaza muro/pasillo/sombra abierta',
      };
    })(),
    (() => {
      // P14: Anillo modular de retorno (mod 12, Δ = 0, sin X/Z) + Escototaxis de umbral (< 0,60 m) + Reposo bajo techo
      const ring14 = createPathRing12State();
      // 1) Fijar en 0 neto al salir de la cueva (12 × 9 = 108, Δ = 0)
      stepPathRing12Integrator(ring14, {
        yawRad: 0,
        forwardDistM: 0,
        underRoofInShadow: true,
      });
      const zeroAtCaveOk =
        ring14.homeRegistered &&
        ring14.totalMass === RING12_TOTAL_MASS &&
        ring14.deltaMasa === 0 &&
        ring14.netDisplacement === 0;

      // 2) Avanzar 4 pulsos al Norte (sector 0 -> transfiere desde opuesto 6 = (0+6)%12)
      stepPathRing12Integrator(ring14, {
        yawRad: 0,
        forwardDistM: 0,
        underRoofInShadow: false,
        explicitPulses: 4,
      });
      const northDispOk =
        oppositeSector12(0) === 6 &&
        ring14.sectors[0] === 13 &&
        ring14.sectors[6] === 5 &&
        ring14.deltaMasa === 0 &&
        ring14.returnSector === 6 &&
        Math.abs(ring14.steerBias) >= 0.5 &&
        ring14.guideIzqBits >= 5;

      // 3) Girar al Oeste (+π/2 = sector 3) y avanzar 2 pulsos -> retorno debe apuntar hacia S6/S9 (mitad derecha si mira Norte)
      stepPathRing12Integrator(ring14, {
        yawRad: Math.PI / 2,
        forwardDistM: 0,
        underRoofInShadow: false,
        explicitPulses: 2,
      });
      // Al mirar de nuevo al Norte (sector 0), el sector de retorno S9 (Este) queda en la mitad derecha (d=9)
      stepPathRing12Integrator(ring14, {
        yawRad: 0,
        forwardDistM: 0,
        underRoofInShadow: false,
        explicitPulses: 0,
      });
      const turnRightHomeOk =
        ring14.sectors[3] === 11 &&
        ring14.sectors[9] === 7 &&
        ring14.deltaMasa === 0 &&
        ring14.rightHalfReturn > ring14.leftHalfReturn &&
        ring14.steerBias < 0 &&
        ring14.guideDerBits >= 5;

      // 4) Desandar el camino (4 pulsos Sur + 2 pulsos Este) debe volver a 0 neto con Δ = 0
      stepPathRing12Integrator(ring14, {
        yawRad: Math.PI,
        forwardDistM: 0,
        underRoofInShadow: false,
        explicitPulses: 4,
      });
      stepPathRing12Integrator(ring14, {
        yawRad: -Math.PI / 2,
        forwardDistM: 0,
        underRoofInShadow: false,
        explicitPulses: 2,
      });
      const cancelBackToZeroOk =
        ring14.netDisplacement === 0 &&
        ring14.totalMass === RING12_TOTAL_MASS &&
        ring14.deltaMasa === 0;

      // 5) Escototaxis de umbral (< 0,60 m): enganche THIDS=11111 -> caída de techo T=0 (01111) -> cruce bajo techo -> reposo 0,00 m/s
      const mkRows14 = (r0: string, r1: string, r2: string): number[] =>
        `${r0}${r1}${r2}`.split('').map((c) => (c === '1' ? 1 : 0));
      const shMid14 = [0, 42, 48, 42, 0];

      const thidsFull = evaluateCaveInvariantTHIDS({
        grillaL15: mkRows14('11111', '10001', '10001'),
        grillaR15: mkRows14('11111', '10001', '10001'),
        floorShadowMaskL5: shMid14,
        floorShadowMaskR5: shMid14,
      });
      // A < 0,60 m el techo sale por arriba de u=0 (T=0), pilares siguen en bordes, hueco H=1 y sombra S=1
      const thidsThreshold = evaluateCaveInvariantTHIDS({
        grillaL15: mkRows14('00000', '10001', '10001'),
        grillaR15: mkRows14('00000', '10001', '10001'),
        floorShadowMaskL5: shMid14,
        floorShadowMaskR5: shMid14,
      });
      const thidsWallBlock = evaluateCaveInvariantTHIDS({
        grillaL15: mkRows14('11111', '11111', '11111'),
        grillaR15: mkRows14('11111', '11111', '11111'),
        floorShadowMaskL5: shMid14,
        floorShadowMaskR5: shMid14,
      });

      const entry14 = createCaveEntryScototaxisState();
      // Paso A: enganche THIDS=11111 a distancia
      stepCaveEntryScototaxis(entry14, {
        hambreGate: 0,
        sedGate: 0,
        dorsalInShadow: false,
        dorsalUnderRoof: false,
        dorsalUnderRoofFullBody: false,
        caveNow: thidsFull,
        totalFloorShadowDark: 80,
        touchingWallOrObs: false,
      });
      const latchedOk =
        entry14.phase === 'ENGANCHE_THIDS_11111' &&
        entry14.active &&
        entry14.suppressWallAvoidance &&
        !entry14.confirmedRestUnderRoof;

      // Paso B: entra en sombra proyectada exterior (< 0,60 m) donde T cae a 0 -> NO frena afuera, mantiene escototaxis recta
      stepCaveEntryScototaxis(entry14, {
        hambreGate: 0,
        sedGate: 0,
        dorsalInShadow: true,
        dorsalUnderRoof: false,
        dorsalUnderRoofFullBody: false,
        caveNow: thidsThreshold,
        totalFloorShadowDark: 90,
        touchingWallOrObs: false,
      });
      const thresholdOk =
        entry14.phase === 'ESCOTOTAXIS_UMBRAL' &&
        entry14.active &&
        entry14.suppressWallAvoidance &&
        !entry14.confirmedRestUnderRoof;

      // Verificar en física 3D que en sombra exterior sigue avanzando recto hacia la boca de la plataforma
      const bp14 = luctBrainOpen({ pesoPorBit: 6, f7Mode: 'PEDAL_ACTIVO', initialEstomago: 108 });
      const snapSatiated14 = luctBrainReadOutput(bp14);
      const platObs14 = getObstaclePreset('plataforma_vuelo');
      const poseDoorway14: BeetlePose3D = {
        ...createInitialBeetlePose(),
        x: 0,
        y: 0,
        z: 0.25,
        yaw: 0,
        speed: 0.9,
      };
      const stepOutsideShadow = stepBeetlePhysics3D(
        poseDoorway14,
        snapSatiated14,
        true,
        platObs14,
        true,
        10,
        0.05,
        0,
        null,
        null,
        null,
        null,
        { inShadow: true, dorsalLux: 66, preferCaveSearch: true },
        null,
        {
          odorGuidanceActive: true,
          odorSteerBias: entry14.steerBias,
          caveThresholdStraight: true,
        }
      );
      const keepsMovingInExteriorShadow =
        stepOutsideShadow.pose.speed > 0.5 &&
        stepOutsideShadow.pose.z < poseDoorway14.z &&
        !stepOutsideShadow.collided;

      // Paso C: cruza completamente bajo techo en sombra -> confirma reposo en 0,00 m/s
      const insidePlatPose14: BeetlePose3D = {
        ...createInitialBeetlePose(),
        x: 0,
        y: 0,
        z: -0.85,
        yaw: 0,
        speed: 0.9,
      };
      const dorsalInside14 = computeDorsalShadowSensor(insidePlatPose14, platObs14);
      stepCaveEntryScototaxis(entry14, {
        hambreGate: 0,
        sedGate: 0,
        dorsalInShadow: dorsalInside14.inShadow,
        dorsalUnderRoof: Boolean(dorsalInside14.underRoof),
        dorsalUnderRoofFullBody: Boolean(dorsalInside14.underRoofFullBody),
        caveNow: thidsThreshold,
        totalFloorShadowDark: 90,
        touchingWallOrObs: false,
      });
      const restInsidePhys = stepBeetlePhysics3D(
        { ...insidePlatPose14, speed: 0 },
        snapSatiated14,
        true,
        platObs14,
        true,
        15,
        0.05,
        0,
        null,
        null,
        null,
        null,
        { inShadow: dorsalInside14.inShadow, dorsalLux: dorsalInside14.dorsalLux, preferCaveSearch: false }
      );
      const restUnderRoofOk =
        dorsalInside14.underRoof === true &&
        dorsalInside14.underRoofFullBody === true &&
        entry14.phase === 'REFUGIO_BAJO_TECHO' &&
        entry14.confirmedRestUnderRoof &&
        restInsidePhys.pose.speed === 0;

      // Control negativo: si aparece un muro sólido (H=0) durante el cerrojo, suelta el cerrojo de inmediato
      const entryNeg14 = createCaveEntryScototaxisState();
      stepCaveEntryScototaxis(entryNeg14, {
        hambreGate: 0,
        sedGate: 0,
        dorsalInShadow: false,
        dorsalUnderRoof: false,
        caveNow: thidsFull,
        totalFloorShadowDark: 80,
        touchingWallOrObs: false,
      });
      stepCaveEntryScototaxis(entryNeg14, {
        hambreGate: 0,
        sedGate: 0,
        dorsalInShadow: false,
        dorsalUnderRoof: false,
        caveNow: thidsWallBlock,
        totalFloorShadowDark: 80,
        touchingWallOrObs: false,
      });
      const wallReleasesLatchOk =
        !entryNeg14.suppressWallAvoidance && entryNeg14.phase === 'BUSCANDO';

      const p14Pass =
        zeroAtCaveOk &&
        northDispOk &&
        turnRightHomeOk &&
        cancelBackToZeroOk &&
        latchedOk &&
        thresholdOk &&
        keepsMovingInExteriorShadow &&
        restUnderRoofOk &&
        wallReleasesLatchOk;

      return {
        id: 'P14_ANILLO_MOD12_Y_ESCOTOTAXIS_CUEVA' as const,
        titulo: 'P14: Anillo mod 12 (Δ=0) + escototaxis <0,60 m + reposo bajo techo',
        pass: p14Pass,
        medido: `ringΔ=${ring14.deltaMasa}(108) opp0=${oppositeSector12(0)} vuelta0=${cancelBackToZeroOk} | umbral=${thresholdOk}(vExt=${stepOutsideShadow.pose.speed.toFixed(2)}m/s) | techoFull=${dorsalInside14.underRoofFullBody}(vIn=${restInsidePhys.pose.speed.toFixed(2)}m/s) | negMuro=${wallReleasesLatchOk}`,
        criterio: 'Anillo mod 12 conserva 108 (Δ=0) sin X/Z, escototaxis sostiene entrada sin evadir pilares en sombra exterior y frena en 0.00 m/s solo bajo techo',
      };
    })(),

    // P15: Desplazamiento por pulso de bit, ritmo cardíaco t_mod7 (4 marchas), M_cuerpo & M_hueco (u=0,1 vs u=2),
    // recorte por fatiga (Estómago <= 48), Campo 15 (1..15) y parada exacta 0,00 m/s (Estómago = 0 o MOTOR OFF)
    (() => {
      // 1) Ritmo cardíaco discreto t_mod7: t_mod7 == 0 pausa obligatoria (0x00) y frecuencias de 4 marchas
      let restZeroOk = true;
      let pulsesG0 = 0;
      let pulsesG1 = 0;
      let pulsesG2 = 0;
      let pulsesG3 = 0;
      for (let t = 0; t < 28; t++) {
        const g0 = evaluateBitPulsePacemaker({
          pasoActual: t,
          motorActivo: true,
          estomagoMasa: 90,
          hambreGate: 0,
          sedGate: 0,
          satiatedNeedsShade: false,
        });
        const g1 = evaluateBitPulsePacemaker({
          pasoActual: t,
          motorActivo: true,
          estomagoMasa: 90,
          hambreGate: 0,
          sedGate: 0,
          satiatedNeedsShade: true,
        });
        const g2 = evaluateBitPulsePacemaker({
          pasoActual: t,
          motorActivo: true,
          estomagoMasa: 90,
          hambreGate: 1,
          sedGate: 0,
          rawPulseLevel15: 9,
        });
        const g3 = evaluateBitPulsePacemaker({
          pasoActual: t,
          motorActivo: true,
          estomagoMasa: 90,
          hambreGate: 1,
          sedGate: 0,
          isAirborne: true,
          rawPulseLevel15: 15,
        });
        if (t % 7 === 0) {
          if (
            g0.moveMask !== BIT_PULSE_FLOW_CLOSED ||
            g1.moveMask !== BIT_PULSE_FLOW_CLOSED ||
            g2.moveMask !== BIT_PULSE_FLOW_CLOSED ||
            g3.moveMask !== BIT_PULSE_FLOW_CLOSED
          ) {
            restZeroOk = false;
          }
        }
        pulsesG0 += g0.effectiveStepEmitted;
        pulsesG1 += g1.effectiveStepEmitted;
        pulsesG2 += g2.effectiveStepEmitted;
        pulsesG3 += g3.effectiveStepEmitted;
      }
      // En 28 ticks = 4 ciclos × 7 = 24 fases activas: G0=0, G1=24/4=6, G2=4×3=12, G3=4×6=24
      const gearsCadenceOk =
        restZeroOk && pulsesG0 === 0 && pulsesG1 === 6 && pulsesG2 === 12 && pulsesG3 === 24;

      // 2) Recorte automático por fatiga: >48 -> M3, <=48 -> M2, <=18 -> M1, 0 -> M0 + 0,00 m/s
      const fatFull = evaluateBitPulsePacemaker({
        pasoActual: 1,
        motorActivo: true,
        estomagoMasa: 90,
        hambreGate: 1,
        sedGate: 0,
        isAirborne: true,
      });
      const fat48 = evaluateBitPulsePacemaker({
        pasoActual: 1,
        motorActivo: true,
        estomagoMasa: 48,
        hambreGate: 1,
        sedGate: 0,
        isAirborne: true,
      });
      const fat18 = evaluateBitPulsePacemaker({
        pasoActual: 1,
        motorActivo: true,
        estomagoMasa: 18,
        hambreGate: 1,
        sedGate: 0,
        isAirborne: true,
      });
      const fat0 = evaluateBitPulsePacemaker({
        pasoActual: 1,
        motorActivo: true,
        estomagoMasa: 0,
        hambreGate: 1,
        sedGate: 0,
        isAirborne: true,
      });
      const fatigueOk =
        fatFull.marcha === 3 &&
        !fatFull.fatigueCapped &&
        fat48.marcha === 2 &&
        fat48.fatigueCapped &&
        fat18.marcha === 1 &&
        fat18.fatigueCapped &&
        fat0.marcha === 0 &&
        fat0.flowMask === BIT_PULSE_FLOW_CLOSED &&
        fat0.bitPulseSpeedMps === 0;

      // 3) Separación u=0,1 (muros) vs u=2 (sombra en piso) + M_cuerpo & M_hueco == 0
      const onlyShadowU2 = new Array<number>(15).fill(0);
      for (let col = 0; col < 5; col++) onlyShadowU2[10 + col] = 1; // Solo fila u=2
      const gapShadowOnly = evaluarBrechaYAutopercepcion(onlyShadowU2, onlyShadowU2, 3, 95);
      const shadowSeparadoOk =
        gapShadowOnly.mHuecoMask5 === 0 &&
        gapShadowOnly.bodyAndGapMask === 0 &&
        gapShadowOnly.frontFlowMask === BIT_PULSE_FLOW_OPEN &&
        gapShadowOnly.cabe;

      const frontWallU01 = new Array<number>(15).fill(0);
      for (let row = 0; row < 2; row++) {
        for (let col = 0; col < 5; col++) frontWallU01[row * 5 + col] = 1;
      }
      const gapWallBlocked = evaluarBrechaYAutopercepcion(frontWallU01, frontWallU01, 3, 0);
      const pmWallBlocked = evaluateBitPulsePacemaker({
        pasoActual: 1,
        motorActivo: true,
        estomagoMasa: 72,
        hambreGate: 1,
        sedGate: 0,
        bodyGapAndMask: gapWallBlocked.bodyAndGapMask,
        f6FrontalWall: 54,
      });

      const bp15 = luctBrainOpen({ initialEstomago: 72 });
      luctBrainTick(bp15);
      const snap15 = luctBrainReadOutput(bp15);
      const poseInit15: BeetlePose3D = { ...createInitialBeetlePose(), speed: 1.4 };

      // En bloqueo frontal (F6 >= 54 y M_cuerpo & M_hueco != 0): traslación = 0,00 m/s y giro puro C3/C6
      const physWallSpin = stepBeetlePhysics3D(
        poseInit15,
        { ...snap15, f6: 54, hambre_gate: 1 },
        true,
        [],
        true,
        1,
        0.05,
        0,
        gapWallBlocked,
        null,
        null,
        null,
        null,
        null,
        { bitPulsePacemaker: pmWallBlocked }
      );
      const wallPureRotateOk =
        gapWallBlocked.bodyAndGapMask !== 0 &&
        gapWallBlocked.frontFlowMask === BIT_PULSE_FLOW_CLOSED &&
        pmWallBlocked.flowMask === BIT_PULSE_FLOW_CLOSED &&
        pmWallBlocked.blockedFrontRotateOnly &&
        physWallSpin.pose.speed === 0 &&
        Math.abs(physWallSpin.pose.yawRate) > 0.1;

      // 4) Parada total exacta en 0,00 m/s en MOTOR OFF y en Estómago = 0 y en t_mod7 == 0
      const pmMotorOff = evaluateBitPulsePacemaker({
        pasoActual: 1,
        motorActivo: false,
        estomagoMasa: 72,
        hambreGate: 1,
        sedGate: 0,
      });
      const physMotorOff = stepBeetlePhysics3D(
        poseInit15,
        { ...snap15, hambre_gate: 1 },
        false,
        [],
        true,
        1,
        0.05,
        0,
        null,
        null,
        null,
        null,
        null,
        null,
        { bitPulsePacemaker: pmMotorOff }
      );
      const physZeroEnergy = stepBeetlePhysics3D(
        poseInit15,
        { ...snap15, estomago_masa: 0, reserva_masa: 108, hambre_gate: 1 },
        true,
        [],
        true,
        1,
        0.05,
        0,
        null,
        null,
        null,
        null,
        null,
        null,
        { bitPulsePacemaker: fat0 }
      );
      const pmRestT0 = evaluateBitPulsePacemaker({
        pasoActual: 7, // t_mod7 == 0
        motorActivo: true,
        estomagoMasa: 72,
        hambreGate: 1,
        sedGate: 0,
      });
      // Desde reposo (speed=0), t_mod7==0 nunca arranca (0,00 m/s); en marcha, planea suavemente sin emitir impulso
      const physRestT0FromStop = stepBeetlePhysics3D(
        { ...poseInit15, speed: 0 },
        { ...snap15, hambre_gate: 1 },
        true,
        [],
        true,
        7,
        0.05,
        0,
        null,
        null,
        null,
        null,
        null,
        null,
        { bitPulsePacemaker: pmRestT0 }
      );
      const physRestT0Glide = stepBeetlePhysics3D(
        poseInit15,
        { ...snap15, hambre_gate: 1 },
        true,
        [],
        true,
        7,
        0.05,
        0,
        null,
        null,
        null,
        null,
        null,
        null,
        { bitPulsePacemaker: pmRestT0 }
      );
      const exactZeroStopsOk =
        physMotorOff.pose.speed === 0 &&
        physMotorOff.pose.yawRate === 0 &&
        physZeroEnergy.pose.speed === 0 &&
        physZeroEnergy.pose.yawRate === 0 &&
        physRestT0FromStop.pose.speed === 0 &&
        physRestT0Glide.pose.speed > 0.9 &&
        physRestT0Glide.pose.speed < poseInit15.speed;

      // 5) Transferencia conservativa exacta 1 unidad Estómago -> Reserva (Estómago + Reserva = 108, Δ = 0)
      let deltaZeroStepsOk = true;
      const beforeEst = luctBrainReadOutput(bp15).estomago_masa;
      for (let s = 0; s < 10; s++) {
        const moved = luctBrainSpendBitStep(bp15, 1);
        const st = luctBrainReadOutput(bp15);
        if (moved !== 1 || st.estomago_masa + st.reserva_masa !== ESTOMAGO_MAX_MASA) {
          deltaZeroStepsOk = false;
          break;
        }
      }
      const afterEst = luctBrainReadOutput(bp15).estomago_masa;
      const accum15 = { food: 0, water: 0 };
      luctBrainMetabolicStep(bp15, false, false, 1, false, {
        effectivePulseFired: false,
        stridePulsesAccum: accum15,
      });
      const reposoZeroSpendOk = luctBrainReadOutput(bp15).estomago_masa === afterEst;
      const energyStepOk = deltaZeroStepsOk && beforeEst - afterEst === 10 && reposoZeroSpendOk;

      // 6) Límites físicos de vuelo en Campo 15 (1..15) alrededor de flotación neutra 54
      const fl15 = createFlightElytraState('VUELO', 'RECOGIDAS', true);
      const empty15 = new Array<number>(15).fill(0);
      stepFlightElytraBridge(fl15, {
        dtSec: 0.05,
        motorActivo: true,
        estomagoMasa: 72,
        c3Flow: 0,
        c6Flow: 0,
        muteDuctC3: false,
        muteDuctC6: false,
        f6Escape: 0,
        f6Tacto: 0,
        f6Brecha: 0,
        valveGate: 1,
        currentY: 1.35,
        groundBelowY: 0,
        grillaL15: empty15,
        grillaR15: empty15,
        occFront63: 0,
        wantsLandingForGoal: false,
        exposedToLightSatiated: false,
        hambreGate: 1,
        sedGate: 0,
        pasoActual: 1,
      });
      const campo15FlightOk =
        fl15.campo15ThrustStep >= 1 &&
        fl15.campo15ThrustStep <= LUCT_CAMPO_15 &&
        fl15.campo15Slot >= 0 &&
        fl15.campo15Slot <= LUCT_CAMPO_15 - 1 &&
        fl15.elitroIzq54B.length + fl15.elitroDer54B.length === ELITRO_BYTES_TOTAL;

      // 7) Puntos fijados con cambio dinámico de prioridad según necesidad principal (COMIDA -> AGUA -> REFUGIO -> REPOSO)
      const obs15 = getObstaclePreset('plataforma_vuelo', 1);
      const foods15 = getFoodPreset('plataforma_vuelo', 1);
      const waters15 = getWaterBowlPreset('plataforma_vuelo', 1);
      const wpFood = evaluatePriorityWaypoint({
        pose: poseInit15,
        snapshot: { ...snap15, estomago_masa: 30, agua_masa: 90, hambre_gate: 1, sed_gate: 0 },
        motorActivo: true,
        foods: foods15,
        waterBowls: waters15,
        obstacles: obs15,
        groundBelowY: 0,
        satiatedNeedsShade: false,
      });
      const wpWater = evaluatePriorityWaypoint({
        pose: poseInit15,
        snapshot: { ...snap15, estomago_masa: 40, agua_masa: 20, hambre_gate: 1, sed_gate: 1 },
        motorActivo: true,
        foods: foods15,
        waterBowls: waters15,
        obstacles: obs15,
        groundBelowY: 0,
        satiatedNeedsShade: false,
        prev: wpFood,
      });
      const wpRefuge = evaluatePriorityWaypoint({
        pose: poseInit15,
        snapshot: { ...snap15, estomago_masa: 96, agua_masa: 96, hambre_gate: 0, sed_gate: 0 },
        motorActivo: true,
        foods: foods15,
        waterBowls: waters15,
        obstacles: obs15,
        groundBelowY: 0,
        satiatedNeedsShade: true,
        prev: wpWater,
      });
      const wpRest = evaluatePriorityWaypoint({
        pose: poseInit15,
        snapshot: { ...snap15, estomago_masa: 96, agua_masa: 96, hambre_gate: 0, sed_gate: 0 },
        motorActivo: true,
        foods: foods15,
        waterBowls: waters15,
        obstacles: obs15,
        groundBelowY: 0,
        satiatedNeedsShade: false,
        prev: wpRefuge,
      });
      const prioritySwitchOk =
        wpFood.priority === 'COMIDA' &&
        wpFood.hasPoint &&
        wpFood.elevatedTarget &&
        wpWater.priority === 'AGUA' &&
        wpWater.hasPoint &&
        wpWater.switchCount === 1 &&
        wpRefuge.priority === 'REFUGIO' &&
        wpRefuge.hasPoint &&
        wpRefuge.switchCount === 2 &&
        wpRest.priority === 'REPOSO' &&
        !wpRest.hasPoint &&
        wpRest.switchCount === 3;

      const p15Pass =
        gearsCadenceOk &&
        fatigueOk &&
        shadowSeparadoOk &&
        wallPureRotateOk &&
        exactZeroStopsOk &&
        energyStepOk &&
        campo15FlightOk &&
        prioritySwitchOk;

      return {
        id: 'P15_PULSO_BIT_RITMO_CARDIACO' as const,
        titulo: 'P15: Pulso de bit + planeo t_mod7 + prioridad dinámica + fatiga + Δ=0',
        pass: p15Pass,
        medido: `cad=${pulsesG0}/${pulsesG1}/${pulsesG2}/${pulsesG3}(28t) fat=${fatFull.marcha}/${fat48.marcha}/${fat18.marcha}/${fat0.marcha} | glideT0=${physRestT0Glide.pose.speed.toFixed(2)}m/s | stop0=${exactZeroStopsOk} | wp=${wpFood.priority}->${wpWater.priority}->${wpRefuge.priority}->${wpRest.priority}(sw=${wpRest.switchCount}) | C15=${fl15.campo15ThrustStep}/15`,
        criterio: 't_mod7==0 sin impulso con planeo fluido, 4 marchas (0/6/12/24 en 28t), prioridad dinámica COMIDA/AGUA/REFUGIO/REPOSO, u=2 aislado de muros u=0,1, 1u/paso Δ=0 y parada exacta 0,00 m/s en MOTOR OFF / Estómago=0',
      };
    })(),
  ];
}
