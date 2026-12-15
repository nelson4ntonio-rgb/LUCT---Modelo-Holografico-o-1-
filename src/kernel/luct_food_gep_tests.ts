/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * SUITE DE VERIFICACIÓN COMIDA GEP 5×3, ABSORCIÓN 1 A 1 Y SINCRONÍA 20:21 (1:3)
 * - Pruebas P1, P2, P3 y Controles Negativos CN1, CN2, CN3 según especificación §5.2.
 */

import {
  luctConfigDefault,
  luctContenedorInit,
  luctContenedorInyectarC5,
  luctContenedorMasaTotal,
  luctContenedorStep,
  luctContenedorSumaFila,
} from './luct_c99_red_mirror';
import {
  ADN20_SELLO_AGUA,
  ADN20_SELLO_COMIDA,
  AGUA_MAX_MASA,
  CANAL_OJO_DER,
  CANAL_OJO_IZQ,
  CANAL_OLFATO_DER,
  CANAL_OLFATO_IZQ,
  ESTOMAGO_MAX_MASA,
  LUCT_PORT_PESO_BIT,
  luctBrainDrinkWater,
  luctBrainEatFood,
  luctBrainForceHungerSpend,
  luctBrainForceThirstSpend,
  luctBrainMetabolicStep,
  luctBrainOpen,
  luctBrainReadOutput,
  luctBrainSetCausal,
  luctBrainTick,
  luctBrainWriteInput,
  matchMaskToDnaSeal,
} from './luct_ports_engine';
import {
  BEETLE_RADIUS,
  FoodSource3D,
  WaterBowl3D,
  computeDorsalShadowSensor,
  createInitialBeetlePose,
  findContactFoodSource,
  findContactWaterBowl,
  getFoodPreset,
  getObstaclePreset,
  getWaterBowlPreset,
  stepBeetlePhysics3D,
} from './luct_3d_dotfly_world';
import {
  createOdorGridState,
  extractOdorCaloric5x3FromRgbaBuffer,
  recordResourceFootprint,
  stepOdorGridAndFoods,
} from './luct_odor_grid';
import { stepSixLegsChipBridge, createSixLegsBridgeState } from './luct_legs_chip_bridge';
import {
  SELLO_AGUA_5X3,
  SELLO_COMIDA_5X3,
  SYNC_CLOCK_EXT,
  SYNC_CLOCK_TORUS,
  SYNC_LCM_420,
  SYNC_MASTER_1260,
  TICKS_PER_BLOCK_1S,
  computeGepDeltaConservation,
  createFullFoodGep5x3,
  createFoodGepSyncState,
  executeGepBitSwap1To1,
  stepFoodGepSynchronizer,
} from './luct_food_gep_sync';

export interface ComidaGepAuditResult {
  id:
    | 'P1_ABSORCION_1A1'
    | 'P2_CHOQUE_SACIEDAD'
    | 'P3_SINCRONIA_20_21'
    | 'P4_AGOTAMIENTO_OTRO_SECTOR'
    | 'P5_AGUA_SELLO_ADN20'
    | 'CN1_ROTURA_SWAP'
    | 'CN2_FUERA_VENTANA_F7'
    | 'CN3_MOTOR_OFF';
  titulo: string;
  pass: boolean;
  medido: string;
  criterio: string;
}

function createFullFoodAt(x: number, z: number): FoodSource3D {
  return {
    ...getFoodPreset('sala_mixta')[0],
    id: 'test_food_gep',
    x,
    z,
    active: true,
    internalEnergy: 720,
    maxEnergy: 720,
    gep: createFullFoodGep5x3(),
  };
}

function synthesizeDualCoreBuffer(
  pose: { x: number; z: number; yaw: number },
  foods: readonly FoodSource3D[],
  waterBowls: readonly WaterBowl3D[] = []
): Uint8Array {
  const navBuf = new Uint8Array(30 * 18 * 4);
  navBuf.fill(255); // Fondo limpio blanco (255) sin muros ni suelo

  const maxTanH = Math.tan((76 * Math.PI) / 360) * (30 / 18);
  const paintPx = (xPx: number, topY: number, lum: number) => {
    if (xPx < 0 || xPx >= 30 || topY < 0 || topY >= 18) return;
    const glY = 17 - topY;
    const idx = (glY * 30 + xPx) * 4;
    navBuf[idx] = lum;
    navBuf[idx + 1] = lum;
    navBuf[idx + 2] = lum;
    navBuf[idx + 3] = 255;
  };

  const projectPoint = (tx: number, tz: number): { cx: number; cy: number } | null => {
    const dx = tx - pose.x;
    const dz = tz - pose.z;
    const fwd = dx * -Math.sin(pose.yaw) + dz * -Math.cos(pose.yaw);
    if (fwd <= 0.05) return null;
    const right = dx * Math.cos(pose.yaw) + dz * -Math.sin(pose.yaw);
    const ndcX = right / fwd / maxTanH;
    if (Math.abs(ndcX) > 1.05) return null;
    const cx = Math.max(1, Math.min(28, Math.round((ndcX + 1) * 0.5 * 29)));
    return { cx, cy: 9 };
  };

  for (let i = 0; i < waterBowls.length; i++) {
    const b = waterBowls[i];
    if (!b.active) continue;
    const pt = projectPoint(b.x, b.z);
    if (!pt) continue;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const lum = dx === 0 && dy === 0 ? 255 : 100; // Anillo hueco medio-oscuro (59..175)
        paintPx(pt.cx + dx, pt.cy + dy, lum);
      }
    }
  }

  for (let i = 0; i < foods.length; i++) {
    const f = foods[i];
    if (!f.active) continue;
    const pt = projectPoint(f.x, f.z);
    if (!pt) continue;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        paintPx(pt.cx + dx, pt.cy + dy, 20); // Núcleo compacto oscuro (<= 58)
      }
    }
  }

  return navBuf;
}

export function runComidaGepSyncAuditSuite(): ComidaGepAuditResult[] {
  const zeros15 = new Array<number>(15).fill(0);

  // Verificación previa de modelo: 1 solo objeto de comida + inmovilidad sin energía o sin hambre
  const singleFoodPresetCount = getFoodPreset('sala_mixta').length;
  const bpZeroEnergy = luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 0 });
  const snapZero = luctBrainReadOutput(bpZeroEnergy);
  const physZero = stepBeetlePhysics3D(
    createInitialBeetlePose(),
    snapZero,
    true,
    [],
    true,
    1,
    0.05
  );
  const noMoveZeroEnergy = Math.abs(physZero.pose.speed) === 0;

  const bpNoHunger = luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 90, initialAgua: 90 });
  const snapNoHunger = luctBrainReadOutput(bpNoHunger);
  const physNoHunger = stepBeetlePhysics3D(
    createInitialBeetlePose(),
    snapNoHunger,
    true,
    [],
    true,
    1,
    0.05
  );
  const noMoveNoStimulus = Math.abs(physNoHunger.pose.speed) === 0;

  // Verificación de detección de núcleo único a larga distancia (>= 7.5 m sin expansión de olor) y refugio en sombra
  const farFood = createFullFoodAt(-2.5, -5.0);
  const farDistM = Math.hypot(farFood.x - 0, farFood.z - 2.65);
  const farBuf = synthesizeDualCoreBuffer({ x: 0, z: 2.65, yaw: 0 }, [farFood]);
  const farExt = extractOdorCaloric5x3FromRgbaBuffer(farBuf, 1, 1, 0, 36, 90);
  const longRangeCoreDetected =
    farDistM >= 7.5 && farExt.detectedSealType === 'COMIDA' && farExt.olfIzqBits > 0;
  const disorderedObs = getObstaclePreset('formas_desordenadas', 1);
  const shelterRoof = disorderedObs.find((o) => (o.elevationY ?? 0) >= 0.22);
  const dorsalLit = computeDorsalShadowSensor({ x: 0, y: 0, z: 2.65 }, disorderedObs);
  const dorsalShade = shelterRoof
    ? computeDorsalShadowSensor({ x: shelterRoof.x, y: 0, z: shelterRoof.z }, disorderedObs)
    : { inShadow: false, dorsalLux: 215, occluderLabel: null };
  const physSatiatedLit = stepBeetlePhysics3D(
    createInitialBeetlePose(),
    snapNoHunger,
    true,
    disorderedObs,
    true,
    1,
    0.05,
    0,
    null,
    null,
    null,
    null,
    { inShadow: dorsalLit.inShadow, dorsalLux: dorsalLit.dorsalLux }
  );
  const physSatiatedShade = stepBeetlePhysics3D(
    createInitialBeetlePose(),
    snapNoHunger,
    true,
    disorderedObs,
    true,
    1,
    0.05,
    0,
    null,
    null,
    null,
    null,
    { inShadow: dorsalShade.inShadow, dorsalLux: dorsalShade.dorsalLux }
  );
  const shadeBehaviorOk =
    longRangeCoreDetected &&
    !dorsalLit.inShadow &&
    dorsalShade.inShadow &&
    physSatiatedLit.pose.speed > 0.1 &&
    physSatiatedShade.pose.speed === 0;

  // ===========================================================================
  // P1: 1 comida, núcleo puntual + parada F6 + SWAP 1 bloque/1,0 s (15 -> 0) + reposo
  // ===========================================================================
  const bp1 = luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 12, initialAgua: 108 });
  const foodP1 = createFullFoodAt(-0.55, 1.35);
  const foodsP1 = [foodP1];
  const odorP1 = createOdorGridState([]);
  stepOdorGridAndFoods(odorP1, foodsP1, 0.05);

  const syncP1 = createFoodGepSyncState();
  const legsP1 = createSixLegsBridgeState();
  let poseP1 = createInitialBeetlePose();
  poseP1.yaw = 0;

  let sawRespiro55 = false;
  let sawStopWhileFeeding = false;
  let sawStoppedAfterSatiated = false;
  let clockLockedAllTicks = true;
  let deltaGepMax = 0;
  let deltaRedMax = 0;
  let lastSwapTick = 0;
  let minSwapInterval = 999;
  const estStart = luctBrainReadOutput(bp1).estomago_masa;
  let snapP1 = luctBrainReadOutput(bp1);

  for (let tick = 1; tick <= 480; tick++) {
    stepOdorGridAndFoods(odorP1, foodsP1, 0.05);
    const calBuf = synthesizeDualCoreBuffer(poseP1, foodsP1);
    const cal = extractOdorCaloric5x3FromRgbaBuffer(
      calBuf,
      snapP1.hambre_gate,
      poseP1.evasionSign,
      snapP1.sed_gate,
      snapP1.estomago_masa,
      snapP1.agua_masa
    );

    const contactFood = findContactFoodSource(poseP1, foodsP1);
    const currentF6Boundary = luctContenedorSumaFila(bp1.red.nodos[2], 5);

    const syncRes = stepFoodGepSynchronizer(syncP1, {
      motorActivo: bp1.motor_activo,
      hambreGate: snapP1.hambre_gate,
      estomagoMasa: snapP1.estomago_masa,
      estomagoMaxMasa: ESTOMAGO_MAX_MASA,
      pesoPorBit: LUCT_PORT_PESO_BIT,
      contactFood: contactFood
        ? { id: contactFood.id, gep: contactFood.gep, x: contactFood.x, z: contactFood.z }
        : null,
      sedGate: snapP1.sed_gate,
      aguaMasa: snapP1.agua_masa,
      aguaMaxMasa: AGUA_MAX_MASA,
      currentF6BoundaryOcc: currentF6Boundary,
      beetlePos: poseP1,
      red: bp1.red,
      brainStepTick: bp1.paso_actual + 1,
    });

    if (syncP1.breatherState === 55) sawRespiro55 = true;

    if (syncRes.swappedEnergyUnits > 0 && contactFood) {
      if (lastSwapTick > 0) {
        minSwapInterval = Math.min(minSwapInterval, tick - lastSwapTick);
      }
      lastSwapTick = tick;
      luctBrainEatFood(bp1, syncRes.swappedEnergyUnits, syncRes.foodDepleted);
      if (syncRes.foodDepleted) {
        contactFood.active = false;
        contactFood.respawnSec = 12;
        contactFood.internalEnergy = 0;
      }
    }

    deltaGepMax = Math.max(deltaGepMax, Math.abs(computeGepDeltaConservation(foodP1.gep)));

    luctBrainWriteInput(bp1, CANAL_OJO_IZQ, 0);
    luctBrainWriteInput(bp1, CANAL_OJO_DER, 0);
    luctBrainWriteInput(bp1, CANAL_OLFATO_IZQ, cal.olfIzqBits);
    luctBrainWriteInput(bp1, CANAL_OLFATO_DER, cal.olfDerBits);
    const isFeedingNow =
      syncP1.intakeKind === 'COMIDA' &&
      (syncP1.regime === 'RESPIRO_55' || syncP1.regime === 'ABSORCION_56');
    luctBrainMetabolicStep(bp1, Math.abs(poseP1.speed) > 0.15, isFeedingNow);
    luctBrainTick(bp1);
    snapP1 = luctBrainReadOutput(bp1);
    deltaRedMax = Math.max(deltaRedMax, Math.abs(snapP1.delta_masa));
    if (syncP1.syncTick !== bp1.paso_actual) clockLockedAllTicks = false;

    const legStep = stepSixLegsChipBridge(legsP1, {
      motorActivo: bp1.motor_activo,
      c3Flow: snapP1.c3,
      c6Flow: snapP1.c6,
      speedMps: poseP1.speed,
      yawRate: poseP1.yawRate,
      isTouching: poseP1.isTouchingWallOrObs,
      hambreGate: snapP1.hambre_gate,
      flowMaskMotor: syncP1.flowMaskMotor,
    });

    // Avanzar sub-pasos físicos con estado sincronizado de patas y cerebro
    for (let s = 0; s < 3; s++) {
      const phys = stepBeetlePhysics3D(
        poseP1,
        snapP1,
        bp1.motor_activo,
        [],
        true,
        bp1.paso_actual,
        0.035,
        0,
        null,
        null,
        {
          causalSpeedScale: legStep.causalSpeedScale,
          causalTurnBiasRadSec: legStep.causalTurnBiasRadSec,
        },
        syncP1.bounceTicksRemaining > 0
          ? { bounceTicksRemaining: syncP1.bounceTicksRemaining, bounceSign: syncP1.bounceSign }
          : null
      );
      poseP1 = phys.pose;
    }

    if (syncP1.flowMaskMotor === 0 && Math.abs(poseP1.speed) < 0.05) {
      sawStopWhileFeeding = true;
    }
    if (
      foodP1.gep.activeBits === 0 &&
      snapP1.hambre_gate === 0 &&
      syncP1.breatherState === 54 &&
      Math.abs(poseP1.speed) < 0.08
    ) {
      sawStoppedAfterSatiated = true;
      break;
    }
  }

  const estGain = snapP1.estomago_masa - estStart;
  const p1Pass =
    singleFoodPresetCount === 1 &&
    noMoveZeroEnergy &&
    noMoveNoStimulus &&
    shadeBehaviorOk &&
    clockLockedAllTicks &&
    minSwapInterval >= TICKS_PER_BLOCK_1S &&
    foodP1.gep.activeBits === 0 &&
    foodP1.gep.absorbedBits === 15 &&
    estGain >= 84 &&
    estGain <= 90 &&
    snapP1.estomago_masa + snapP1.reserva_masa === 108 &&
    deltaGepMax === 0 &&
    deltaRedMax === 0 &&
    sawRespiro55 &&
    sawStopWhileFeeding &&
    sawStoppedAfterSatiated;

  // ===========================================================================
  // P2: Choque por saciedad (hambre_gate = 0 -> gate = 0 -> rebote en 2 ticks, 0 bits)
  // ===========================================================================
  const bp2 = luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 90 }); // estomago=90, reserva=18, hambre_gate=0
  const foodP2 = createFullFoodAt(0, 2.25); // En contacto directo con pose inicial (0, 2.65)
  const syncP2 = createFoodGepSyncState();
  const legsP2 = createSixLegsBridgeState();
  let poseP2 = createInitialBeetlePose();
  poseP2.yaw = 0;
  let snapP2 = luctBrainReadOutput(bp2);
  let yawChangeP2 = 0;
  let bounceTicksSeen = 0;

  for (let tick = 1; tick <= 4; tick++) {
    const contactFood = findContactFoodSource(poseP2, [foodP2]);
    const resP2 = stepFoodGepSynchronizer(syncP2, {
      motorActivo: bp2.motor_activo,
      hambreGate: snapP2.hambre_gate,
      estomagoMasa: snapP2.estomago_masa,
      estomagoMaxMasa: ESTOMAGO_MAX_MASA,
      pesoPorBit: LUCT_PORT_PESO_BIT,
      contactFood: contactFood
        ? { id: contactFood.id, gep: contactFood.gep, x: contactFood.x, z: contactFood.z }
        : null,
      currentF6BoundaryOcc: 0,
      beetlePos: poseP2,
      red: bp2.red,
      brainStepTick: bp2.paso_actual + 1,
    });
    if (resP2.bounceTriggered || syncP2.bounceTicksRemaining > 0) bounceTicksSeen += 1;

    luctBrainTick(bp2);
    snapP2 = luctBrainReadOutput(bp2);
    const legStep = stepSixLegsChipBridge(legsP2, {
      motorActivo: bp2.motor_activo,
      c3Flow: snapP2.c3,
      c6Flow: snapP2.c6,
      speedMps: poseP2.speed,
      yawRate: poseP2.yawRate,
      isTouching: poseP2.isTouchingWallOrObs,
      hambreGate: snapP2.hambre_gate,
      flowMaskMotor: syncP2.flowMaskMotor,
    });
    const phys = stepBeetlePhysics3D(
      poseP2,
      snapP2,
      bp2.motor_activo,
      [],
      true,
      tick,
      0.05,
      0,
      null,
      null,
      {
        causalSpeedScale: legStep.causalSpeedScale,
        causalTurnBiasRadSec: legStep.causalTurnBiasRadSec,
      },
      { bounceTicksRemaining: syncP2.bounceTicksRemaining, bounceSign: syncP2.bounceSign }
    );
    yawChangeP2 += Math.abs(phys.pose.yaw - poseP2.yaw);
    poseP2 = phys.pose;
  }

  const p2Pass =
    foodP2.gep.activeBits === 15 &&
    syncP2.totalBitsSwapped === 0 &&
    bounceTicksSeen >= 1 &&
    yawChangeP2 > 0.05 &&
    snapP2.delta_masa === 0;

  // ===========================================================================
  // P3: Sincronía 20:21 (tick 419 -> (19,20), tick 420 -> (0,0), MCM 1260) & respiro 54->55->56
  // ===========================================================================
  const bp3 = luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 36 });
  const foodP3 = createFullFoodAt(0, 2.25);
  const syncP3 = createFoodGepSyncState();
  let t419: [number, number] = [-1, -1];
  let t420: [number, number] = [-1, -1];
  let t1260: [number, number] = [-1, -1];
  let aduanaTicks = 0;
  let flujoTicks = 0;
  const seqStates: number[] = [syncP3.breatherState];

  for (let tick = 1; tick <= SYNC_MASTER_1260; tick++) {
    const snap3 = luctBrainReadOutput(bp3);
    stepFoodGepSynchronizer(syncP3, {
      motorActivo: true,
      hambreGate: snap3.hambre_gate,
      estomagoMasa: snap3.estomago_masa,
      estomagoMaxMasa: ESTOMAGO_MAX_MASA,
      pesoPorBit: LUCT_PORT_PESO_BIT,
      contactFood: tick <= 5 ? { id: foodP3.id, gep: foodP3.gep, x: foodP3.x, z: foodP3.z } : null,
      currentF6BoundaryOcc: 0,
      beetlePos: { x: 0, z: 2.65, yaw: 0 },
      red: bp3.red,
      brainStepTick: tick,
    });
    if (tick <= 4) seqStates.push(syncP3.breatherState);
    if (syncP3.partitionPhase === 'ADUANA_1_DE_4') aduanaTicks += 1;
    else flujoTicks += 1;

    if (tick === 419) t419 = [syncP3.mod20, syncP3.mod21];
    if (tick === 420) t420 = [syncP3.mod20, syncP3.mod21];
    if (tick === 1260) t1260 = [syncP3.mod60, syncP3.mod63];
  }

  const has545556 =
    seqStates[0] === 54 && seqStates[1] === 55 && seqStates[2] === 56;
  const p3Pass =
    t419[0] === 19 &&
    t419[1] === 20 &&
    t420[0] === 0 &&
    t420[1] === 0 &&
    t1260[0] === 0 &&
    t1260[1] === 0 &&
    SYNC_CLOCK_EXT * SYNC_CLOCK_TORUS === SYNC_LCM_420 &&
    aduanaTicks === 315 &&
    flujoTicks === 945 &&
    has545556 &&
    syncP3.zShadowCount >= 1 &&
    syncP3.maxF7GuardBytes === 0;

  // ===========================================================================
  // CN1: Ruptura SWAP en absorción (restar 1 bit en L_comida sin sumarlo al Estómago)
  // ===========================================================================
  const cn1Gep = createFullFoodGep5x3();
  const bpCn1 = luctBrainOpen({ f7Mode: 'GUARDA_00' });
  luctBrainForceHungerSpend(bpCn1, 36);
  // Mutación ilícita: apagar bit 0 en L_comida sin registrarlo en C_comida ni Estómago
  cn1Gep.gepL[0] = 0;
  const cn1Delta = computeGepDeltaConservation(cn1Gep);
  const cn1Pass = cn1Delta !== 0;

  // ===========================================================================
  // CN2: Inyección fuera de ventana (saltando respiro 55) y escritura directa sobre F7
  // ===========================================================================
  const cn2Gep = createFullFoodGep5x3();
  const resCn2 = executeGepBitSwap1To1({
    gep: cn2Gep,
    breatherState: 54, // Intento ilícito saltándose el respiro 55 -> 56
    gateOpen: 1,
    attemptDirectToF7: true,
  });
  const guardCn2 = luctContenedorInit(
    luctConfigDefault('LUCT_START_COMPLETO_N6', 'LUCT_F7_GUARDA_00')
  );
  luctContenedorInyectarC5(guardCn2, 6, 54);
  luctContenedorStep(guardCn2);
  const cn2F7 = luctContenedorSumaFila(guardCn2, 6);
  const cn2Delta = luctContenedorMasaTotal(guardCn2) - guardCn2.masa_inyectada;
  const cn2Pass =
    resCn2.rejectedOutOfPhase &&
    resCn2.swappedMass === 0 &&
    cn2Gep.activeBits === 15 &&
    resCn2.f7GuardAfterCheck === 0 &&
    cn2F7 === 0 &&
    cn2Delta === 0;

  // ===========================================================================
  // CN3: Corte causal MOTOR OFF dentro del rango de una comida 5×3 activa
  // ===========================================================================
  const bpCn3 = luctBrainOpen({ f7Mode: 'GUARDA_00' });
  luctBrainForceHungerSpend(bpCn3, 36); // hambre_gate = 1
  luctBrainSetCausal(bpCn3, false); // MOTOR OFF
  const foodCn3 = createFullFoodAt(0, 2.25);
  const syncCn3 = createFoodGepSyncState();
  for (let t = 0; t < 10; t++) {
    stepFoodGepSynchronizer(syncCn3, {
      motorActivo: bpCn3.motor_activo,
      hambreGate: 1,
      estomagoMasa: 36,
      estomagoMaxMasa: ESTOMAGO_MAX_MASA,
      pesoPorBit: LUCT_PORT_PESO_BIT,
      contactFood: { id: foodCn3.id, gep: foodCn3.gep, x: foodCn3.x, z: foodCn3.z },
      currentF6BoundaryOcc: 0,
      beetlePos: { x: 0, z: 2.65, yaw: 0 },
      red: bpCn3.red,
    });
    luctBrainTick(bpCn3);
  }
  const snapCn3 = luctBrainReadOutput(bpCn3);
  const cn3Pass =
    syncCn3.totalBitsSwapped === 0 &&
    foodCn3.gep.activeBits === 15 &&
    snapCn3.f6 === 0 &&
    syncCn3.flowMaskMotor === 0 &&
    snapCn3.delta_masa === 0;

  // ===========================================================================
  // P4: Lectura A — sobrantes permanecen en sitio hasta consumir 0/15 y luego reaparece en otro cuadrante
  // ===========================================================================
  const labObs = getObstaclePreset('laberinto_geometrico', 1);
  const waterP4 = getWaterBowlPreset('laberinto_geometrico', 1);
  const odorP4 = createOdorGridState(labObs);
  const foodP4 = createFullFoodAt(-2.25, -2.25); // Sector Noroeste (x<0, z<0)
  const foodsP4 = [foodP4];
  const beetleAtP4 = { x: foodP4.x, z: foodP4.z };
  // Simular llegada con Estómago=42 -> absorbe 11 bits (66 u -> 108) y quedan 4 bloques sobrantes (192 u)
  foodP4.gep.absorbedBits = 11;
  foodP4.gep.activeBits = 4;
  for (let b = 0; b < 11; b++) {
    foodP4.gep.gepL[b] = 0;
    foodP4.gep.gepC[b] = 1;
  }
  foodP4.internalEnergy = 4 * 48;

  // Sin comer esos 4 bloques durante 60 ticks (3,0 s): NO debe desgastarse ni desaparecer
  for (let wait = 0; wait < 60; wait++) {
    stepOdorGridAndFoods(odorP4, foodsP4, 0.05, beetleAtP4, labObs, waterP4);
  }
  const leftoversKeptIntact =
    foodP4.active && foodP4.gep.activeBits === 4 && foodP4.internalEnergy === 192;

  // Consumir los 4 bloques restantes hasta 0/15 -> entonces desaparece y reaparece en otro cuadrante
  for (let b = 11; b < 15; b++) {
    foodP4.gep.gepL[b] = 0;
    foodP4.gep.gepC[b] = 1;
  }
  foodP4.gep.absorbedBits = 15;
  foodP4.gep.activeBits = 0;

  let sawExhausted = false;
  let sawRespawn1 = false;
  let pos1 = { x: foodP4.x, z: foodP4.z };
  let pos2 = { x: foodP4.x, z: foodP4.z };
  let footprintAfterRespawn = 0;

  for (let s = 0; s < 260; s++) {
    stepOdorGridAndFoods(odorP4, foodsP4, 0.05, beetleAtP4, labObs, waterP4);
    if (!foodP4.active && foodP4.internalEnergy === 0) {
      sawExhausted = true;
    }
    if (sawExhausted && foodP4.active && !sawRespawn1) {
      sawRespawn1 = true;
      pos1 = { x: foodP4.x, z: foodP4.z };
      stepOdorGridAndFoods(odorP4, foodsP4, 0.05, beetleAtP4, labObs, waterP4);
      footprintAfterRespawn = odorP4.comidaFootprintBits;
      // Agotar segunda comida también hasta 0/15 para comprobar 2.º salto de sector
      foodP4.gep.activeBits = 0;
      foodP4.gep.absorbedBits = 15;
      foodP4.gep.gepL.fill(0);
      foodP4.gep.gepC.fill(1);
    } else if (sawRespawn1 && foodP4.active && odorP4.respawnCount >= 2) {
      pos2 = { x: foodP4.x, z: foodP4.z };
      break;
    }
  }

  const getQuad = (p: { x: number; z: number }): number =>
    p.x < 0 && p.z < 0 ? 0 : p.x >= 0 && p.z < 0 ? 1 : p.x >= 0 && p.z >= 0 ? 2 : 3;
  const sector0 = getQuad({ x: -2.25, z: -2.25 });
  const sector1 = getQuad(pos1);
  const sector2 = getQuad(pos2);
  const jump1Dist = Math.hypot(pos1.x - -2.25, pos1.z - -2.25);
  const jump2Dist = Math.hypot(pos2.x - pos1.x, pos2.z - pos1.z);
  const distFromBeetle1 = Math.hypot(pos1.x - beetleAtP4.x, pos1.z - beetleAtP4.z);
  const p4Pass =
    leftoversKeptIntact &&
    sawExhausted &&
    sawRespawn1 &&
    odorP4.respawnCount >= 2 &&
    sector1 !== sector0 &&
    sector2 !== sector1 &&
    jump1Dist >= 3.2 &&
    jump2Dist >= 3.2 &&
    distFromBeetle1 >= 2.2 &&
    foodP4.gep.activeBits === 15 &&
    footprintAfterRespawn === 15;

  // ===========================================================================
  // P5: Forma sello ADN20 (comida vs agua), cámara dual y circuito de sed Agua+Reserva_Agua=108
  // ===========================================================================
  const sealMatchComida = matchMaskToDnaSeal(SELLO_COMIDA_5X3);
  const sealMatchAgua = matchMaskToDnaSeal(SELLO_AGUA_5X3);
  const sealsDistinct =
    ADN20_SELLO_COMIDA !== ADN20_SELLO_AGUA &&
    sealMatchComida.sealKind === 'COMIDA' &&
    sealMatchAgua.sealKind === 'AGUA';

  const dualFood = createFullFoodAt(-1.4, -1.5);
  const dualWater: WaterBowl3D = {
    id: 'water_p5',
    x: 1.4,
    z: -1.5,
    radius: 0.22,
    active: true,
    label: 'Pocillo P5',
    sealMask5x3: SELLO_AGUA_5X3,
  };
  const dualBuf = synthesizeDualCoreBuffer({ x: 0, z: 2.65, yaw: 0 }, [dualFood], [dualWater]);
  const dualWhenThirsty = extractOdorCaloric5x3FromRgbaBuffer(dualBuf, 0, 1, 1, 90, 36);
  const dualWhenHungry = extractOdorCaloric5x3FromRgbaBuffer(dualBuf, 1, 1, 0, 36, 90);
  const dualCamArbitrates =
    dualWhenThirsty.detectedSealType === 'AMBAS' &&
    dualWhenThirsty.comidaBitsCount > 0 &&
    dualWhenThirsty.aguaBitsCount > 0 &&
    dualWhenThirsty.activeTargetSteered === 'AGUA' &&
    dualWhenThirsty.olfDerBits > 0 &&
    dualWhenHungry.activeTargetSteered === 'COMIDA' &&
    dualWhenHungry.olfIzqBits > 0;

  // Circuito de sed: beber 1 sorbo / 1,0 s conservando Agua + Reserva_Agua = 108 (Δ = 0)
  const bp5 = luctBrainOpen({ f7Mode: 'GUARDA_00', initialEstomago: 90, initialAgua: 66 });
  luctBrainForceThirstSpend(bp5, 30); // Agua baja a 36 -> sed_gate = 1
  const syncP5 = createFoodGepSyncState();
  const bowlContact: WaterBowl3D = { ...dualWater, x: 0, z: 2.5 };
  let snapP5 = luctBrainReadOutput(bp5);
  const aguaStart = snapP5.agua_masa;
  let totalDrank = 0;

  for (let t = 1; t <= 48; t++) {
    const contactW = findContactWaterBowl({ x: 0, z: 2.65 }, [bowlContact]);
    const resW = stepFoodGepSynchronizer(syncP5, {
      motorActivo: true,
      hambreGate: snapP5.hambre_gate,
      estomagoMasa: snapP5.estomago_masa,
      estomagoMaxMasa: ESTOMAGO_MAX_MASA,
      pesoPorBit: LUCT_PORT_PESO_BIT,
      contactFood: null,
      contactWater: contactW ? { id: contactW.id, x: contactW.x, z: contactW.z } : null,
      sedGate: snapP5.sed_gate,
      aguaMasa: snapP5.agua_masa,
      aguaMaxMasa: AGUA_MAX_MASA,
      currentF6BoundaryOcc: 0,
      beetlePos: { x: 0, z: 2.65, yaw: 0 },
      red: bp5.red,
      brainStepTick: bp5.paso_actual + 1,
    });
    if (resW.drankWaterUnits > 0) {
      totalDrank += resW.drankWaterUnits;
      luctBrainDrinkWater(
        bp5,
        resW.drankWaterUnits,
        snapP5.agua_masa + resW.drankWaterUnits >= AGUA_MAX_MASA
      );
    }
    luctBrainMetabolicStep(bp5, false, false, 1, resW.drankWaterUnits > 0 || syncP5.intakeKind === 'AGUA');
    luctBrainTick(bp5);
    snapP5 = luctBrainReadOutput(bp5);
  }
  const odorP5 = createOdorGridState([]);
  recordResourceFootprint(odorP5, bowlContact.x, bowlContact.z, 'AGUA', 8);

  const p5Pass =
    sealsDistinct &&
    dualCamArbitrates &&
    totalDrank >= 12 &&
    snapP5.agua_masa > aguaStart &&
    snapP5.agua_masa + snapP5.reserva_agua_masa === 108 &&
    snapP5.estomago_masa <= 90 &&
    snapP5.delta_masa === 0 &&
    odorP5.aguaFootprintBits === 8;

  void zeros15;
  void BEETLE_RADIUS;

  return [
    {
      id: 'P1_ABSORCION_1A1',
      titulo: 'P1: 1 Bloque/1,0 s + Parada F6 + SWAP 15→0 + Reposo',
      pass: p1Pass,
      medido: `bits=${foodP1.gep.absorbedBits}/15 minΔt=${minSwapInterval}t +${estGain}m (est=${snapP1.estomago_masa}) Δ=${deltaRedMax}`,
      criterio: '1 bloque/20t (1s), Δ=0, reloj acoplado y reposo al saciarse',
    },
    {
      id: 'P2_CHOQUE_SACIEDAD',
      titulo: 'P2: Choque por Saciedad (gate=0, 2 ticks)',
      pass: p2Pass,
      medido: `bits=${foodP2.gep.activeBits}/15 swapped=${syncP2.totalBitsSwapped} Δyaw=${yawChangeP2.toFixed(2)}`,
      criterio: '0 bits cedidos, forma intacta, rebote lateral',
    },
    {
      id: 'P3_SINCRONIA_20_21',
      titulo: 'P3: Sincronía 20:21 (420/1260), 1:3 y 54→55→56',
      pass: p3Pass,
      medido: `419=(${t419[0]},${t419[1]}) 420=(${t420[0]},${t420[1]}) 1:3=${aduanaTicks}:${flujoTicks} F7=${syncP3.maxF7GuardBytes}`,
      criterio: '419→(19,20) 420→(0,0) 1:3 exacto y F7==0',
    },
    {
      id: 'P4_AGOTAMIENTO_OTRO_SECTOR',
      titulo: 'P4: Lectura A (sobrantes intactos) y reaparición al llegar a 0',
      pass: p4Pass,
      medido: `sobra4=${leftoversKeptIntact} saltos=${odorP4.respawnCount} q=${sector0}->${sector1}->${sector2} d1=${jump1Dist.toFixed(2)}m`,
      criterio: 'Conserva 4/15 sobrantes; solo reubica al consumir 0/15',
    },
    {
      id: 'P5_AGUA_SELLO_ADN20',
      titulo: 'P5: Sello ADN20 Comida vs Agua, cámara dual y sed Δ=0',
      pass: p5Pass,
      medido: `C=${ADN20_SELLO_COMIDA.toString(16)} A=${ADN20_SELLO_AGUA.toString(16)} bebió=${totalDrank}u agua+res=${snapP5.agua_masa + snapP5.reserva_agua_masa}`,
      criterio: 'ADN20 distinto, cámara dual AMBAS y Agua+Reserva_Agua=108',
    },
    {
      id: 'CN1_ROTURA_SWAP',
      titulo: 'CN1: Ruptura de SWAP en L_comida',
      pass: cn1Pass,
      medido: `Δ_gep=${cn1Delta}`,
      criterio: 'Δ ≠ 0 detectado inmediatamente',
    },
    {
      id: 'CN2_FUERA_VENTANA_F7',
      titulo: 'CN2: Inyección fuera de fase (sin 55) y F7',
      pass: cn2Pass,
      medido: `rechazada=${resCn2.rejectedOutOfPhase} F7=${cn2F7} Δ=${cn2Delta}`,
      criterio: 'Rechaza SWAP sin respiro 55 y F7==0x00',
    },
    {
      id: 'CN3_MOTOR_OFF',
      titulo: 'CN3: Corte causal MOTOR OFF en rango',
      pass: cn3Pass,
      medido: `swapped=${syncCn3.totalBitsSwapped} outF6=${snapCn3.f6} bits=${foodCn3.gep.activeBits}/15`,
      criterio: '0 bits absorbidos y out_f6_c5==0',
    },
  ];
}
