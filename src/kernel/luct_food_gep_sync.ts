/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * COMIDA GEP 5×3, POCILLO DE AGUA, ABSORCIÓN 1 BLOQUE / 1,0 s Y SINCRONÍA 20:21 (1:3)
 * - Campo 15: 8² − 7² = 4² − 1 = 15 celdas (5×3) por fuente de comida (L_comida + C_comida, Δ = 0).
 * - Ritmo sincronizado 1:1 en medidas: 1 bloque (1 bit = 6 unidades) cada 1,0 s (20 ticks a 20 Hz) al comer/beber.
 * - Lectura A (Δ = 0 estricta): la comida solo se agota por consumo; los bloques sobrantes tras saciarse
 *   en 108 permanecen intactos en su sitio hasta consumir el último (0/15), momento en que nace otra.
 * - No modifica luct-c99/luct_automata.h ni luct-c99/luct_automata.c.
 */

import {
  LUCT_MAX_CARGA_CELDA,
  LuctRed,
  luctAduanaEvaluar,
  luctConfigDefault,
  luctContenedorInit,
  luctContenedorInyectarC5,
  luctContenedorMasaTotal,
  luctContenedorStep,
  luctContenedorSumaFila,
} from './luct_c99_red_mirror';
import { DUAL_CELDAS_BASE } from './luct_dual_grid_bridge';

export const GEP_FOOD_COLS = 5;
export const GEP_FOOD_ROWS = 3;
export const GEP_FOOD_CELLS = DUAL_CELDAS_BASE; // 5 × 3 = 15 (8² − 7² = 4² − 1)
export const GEP_FOOD_FULL_MASK15 = 0x7fff;

export const SYNC_CLOCK_EXT = 20; // Reloj externo (20 ticks = 1,0 s a 20 Hz)
export const SYNC_CLOCK_TORUS = 21; // Reloj interno del contenedor (63 / 3)
export const SYNC_LCM_420 = 420; // lcm(20, 21) = 420
export const SYNC_MASTER_1260 = 1260; // MCM(60, 63) = 1260 (20 rev torus vs 21 rev ext)
export const TICKS_PER_BLOCK_1S = SYNC_CLOCK_EXT; // 1 bloque por 1,0 s = 20 ticks exactos

/**
 * Firmas sello geométricas fijas 5×3 (distintas de objetos/muros):
 * - Comida: bloque compacto central 3×3 (9 bits activos, centro=1).
 * - Pocillo de Agua: anillo con hueco central (8 bits activos, centro=0).
 */
export const SELLO_COMIDA_5X3: readonly number[] = [
  0, 1, 1, 1, 0,
  0, 1, 1, 1, 0,
  0, 1, 1, 1, 0,
];

export const SELLO_AGUA_5X3: readonly number[] = [
  0, 1, 1, 1, 0,
  0, 1, 0, 1, 0,
  0, 1, 1, 1, 0,
];

export type BreatherState545556 = 54 | 55 | 56;
export type SyncRegime = 'MARCHA' | 'RESPIRO_55' | 'ABSORCION_56' | 'REBOTE_SACIEDAD';
export type PartitionPhase13 = 'ADUANA_1_DE_4' | 'FLUJO_3_DE_4';
export type ActiveIntakeKind = 'NINGUNO' | 'COMIDA' | 'AGUA';

export interface FoodGep5x3 {
  gepL: number[]; // 15 celdas (1 = bit activo, 0 = vacío)
  gepC: number[]; // 15 celdas complementarias (1 = hueco registrado, 0 = lleno)
  bitMask15: number; // Máscara entera 0x0000..0x7FFF
  activeBits: number; // 0..15
  absorbedBits: number; // 0..15 (activeBits + absorbedBits === initialBits, Δ = 0)
  initialBits: number; // 15
}

export interface FoodGepSyncState {
  syncTick: number;
  mod20: number;
  mod21: number;
  mod60: number;
  mod63: number;
  phase420: number;
  phase1260: number;
  partitionPhase: PartitionPhase13;
  subPhase13Index: 0 | 1 | 2 | 3; // 0 = Aduana (1/4), 1..3 = Flujo (3/4)
  regime: SyncRegime;
  breatherState: BreatherState545556;
  targetFoodId: string | null;
  intakeKind: ActiveIntakeKind;
  eatCycleTicks: number; // 0..20: sincroniza 1 bloque/sorbo cada 20 ticks (1,0 s)
  flowMaskMotor: 0 | 1; // 0 = 0x00 anclado durante SWAP/respiro en F6; 1 = marcha libre
  zShadowCount: number; // Ticks acumulados en tránsito F6 (estado 55)
  maxF7GuardBytes: number; // Auditoría de guarda F7 == 0x00
  gateOpen: 0 | 1;
  lastAndMask: number;
  lastBoundaryOccSum: number;
  bounceTicksRemaining: number; // 0..2 ticks de rebote lateral por saciedad/AND!=0
  bounceSign: 1 | -1;
  totalBitsSwapped: number;
  totalWaterSips: number;
  lastEventLabel: string;
}

export function createFullFoodGep5x3(): FoodGep5x3 {
  return {
    gepL: new Array<number>(GEP_FOOD_CELLS).fill(1),
    gepC: new Array<number>(GEP_FOOD_CELLS).fill(0),
    bitMask15: GEP_FOOD_FULL_MASK15,
    activeBits: GEP_FOOD_CELLS,
    absorbedBits: 0,
    initialBits: GEP_FOOD_CELLS,
  };
}

export function resetFoodGep5x3(gep: FoodGep5x3): void {
  gep.gepL.fill(1);
  gep.gepC.fill(0);
  gep.bitMask15 = GEP_FOOD_FULL_MASK15;
  gep.activeBits = GEP_FOOD_CELLS;
  gep.absorbedBits = 0;
  gep.initialBits = GEP_FOOD_CELLS;
}

export function computeGepDeltaConservation(gep: FoodGep5x3): number {
  let sumL = 0;
  let sumC = 0;
  for (let i = 0; i < GEP_FOOD_CELLS; i++) {
    sumL += gep.gepL[i] ? 1 : 0;
    sumC += gep.gepC[i] ? 1 : 0;
  }
  return sumL + sumC - gep.initialBits;
}

export function createFoodGepSyncState(): FoodGepSyncState {
  return {
    syncTick: 0,
    mod20: 0,
    mod21: 0,
    mod60: 0,
    mod63: 0,
    phase420: 0,
    phase1260: 0,
    partitionPhase: 'ADUANA_1_DE_4',
    subPhase13Index: 0,
    regime: 'MARCHA',
    breatherState: 54,
    targetFoodId: null,
    intakeKind: 'NINGUNO',
    eatCycleTicks: 0,
    flowMaskMotor: 1,
    zShadowCount: 0,
    maxF7GuardBytes: 0,
    gateOpen: 0,
    lastAndMask: 0,
    lastBoundaryOccSum: 0,
    bounceTicksRemaining: 0,
    bounceSign: 1,
    totalBitsSwapped: 0,
    totalWaterSips: 0,
    lastEventLabel: 'MARCHA_LIBRE',
  };
}

export function resetFoodGepSyncState(state: FoodGepSyncState): void {
  const fresh = createFoodGepSyncState();
  Object.assign(state, fresh);
}

/**
 * Calcula la máscara de ocupación de los 15 slots receptores del Estómago a partir
 * de los bits libres frente a la comida (para verificación booleana AND == 0).
 */
export function buildStomachReceptorMask15(
  hambreGate: 0 | 1,
  estomagoMasa: number,
  estomagoMaxMasa: number,
  pesoPorBit: number,
  foodMask15: number
): number {
  if (hambreGate === 0 || estomagoMasa >= estomagoMaxMasa) {
    return GEP_FOOD_FULL_MASK15;
  }
  const remainingSpace = Math.max(0, estomagoMaxMasa - estomagoMasa);
  const freeSlots =
    remainingSpace > 0
      ? Math.min(GEP_FOOD_CELLS, Math.ceil(remainingSpace / Math.max(1, pesoPorBit)))
      : 0;
  if (freeSlots === 0) return GEP_FOOD_FULL_MASK15;

  let receptorOccMask = GEP_FOOD_FULL_MASK15;
  let opened = 0;
  for (let i = 0; i < GEP_FOOD_CELLS && opened < freeSlots; i++) {
    if ((foodMask15 & (1 << i)) !== 0) {
      receptorOccMask &= ~(1 << i);
      opened += 1;
    }
  }
  return receptorOccMask;
}

export interface FoodGateEvalResult {
  gateOpen: 0 | 1;
  andMask: number;
  boundaryOccSum: number;
  aduanaEstado: string;
  f7GuardBytes: number;
  reason: string;
}

export function evaluateFoodCouplerGate(params: {
  motorActivo: boolean;
  hambreGate: 0 | 1;
  estomagoMasa: number;
  estomagoMaxMasa: number;
  pesoPorBit: number;
  gep: FoodGep5x3;
  currentF6BoundaryOcc: number;
  red?: LuctRed | null;
}): FoodGateEvalResult {
  const f7GuardBytes = auditF7GuardBytes(params.red ?? null);

  if (!params.motorActivo) {
    return {
      gateOpen: 0,
      andMask: GEP_FOOD_FULL_MASK15,
      boundaryOccSum: params.currentF6BoundaryOcc,
      aduanaEstado: 'CN3_MOTOR_OFF',
      f7GuardBytes,
      reason: 'CN3_MOTOR_OFF',
    };
  }

  let candidateBitMask = 0;
  for (let i = 0; i < GEP_FOOD_CELLS; i++) {
    if (params.gep.gepL[i] === 1) {
      candidateBitMask = 1 << i;
      break;
    }
  }

  const receptorOccMask = buildStomachReceptorMask15(
    params.hambreGate,
    params.estomagoMasa,
    params.estomagoMaxMasa,
    params.pesoPorBit,
    params.gep.bitMask15
  );
  const andMask = candidateBitMask & receptorOccMask;
  const boundaryOccSum = Math.max(0, Math.floor(params.currentF6BoundaryOcc)) + params.pesoPorBit;
  const ticket = luctAduanaEvaluar(params.pesoPorBit, 0);

  if (params.hambreGate === 0 || params.estomagoMasa >= params.estomagoMaxMasa) {
    return {
      gateOpen: 0,
      andMask: candidateBitMask,
      boundaryOccSum,
      aduanaEstado: ticket.estado,
      f7GuardBytes,
      reason: 'SACIEDAD_HAMBRE_GATE_0',
    };
  }

  if (candidateBitMask === 0 || andMask !== 0) {
    return {
      gateOpen: 0,
      andMask,
      boundaryOccSum,
      aduanaEstado: ticket.estado,
      f7GuardBytes,
      reason: candidateBitMask === 0 ? 'GEP_VACIO_0_BITS' : 'COLISION_AND_NO_NULO',
    };
  }

  if (boundaryOccSum > LUCT_MAX_CARGA_CELDA || ticket.estado === 'ADUANA_ENLACE_SATURADO') {
    return {
      gateOpen: 0,
      andMask,
      boundaryOccSum,
      aduanaEstado: 'ADUANA_ENLACE_SATURADO',
      f7GuardBytes,
      reason: 'VALVULA_FRONTERA_MAYOR_63',
    };
  }

  return {
    gateOpen: 1,
    andMask: 0,
    boundaryOccSum,
    aduanaEstado: ticket.estado,
    f7GuardBytes,
    reason: 'LAMINAR_AND_0_OCC_LE_63',
  };
}

export function auditF7GuardBytes(red: LuctRed | null): number {
  if (!red) return 0;
  let sum = 0;
  for (let i = 0; i < red.num_nodos; i++) {
    const n = red.nodos[i];
    if (n.cfg.f7_mode === 'LUCT_F7_GUARDA_00') {
      sum += luctContenedorSumaFila(n, 6);
    }
  }
  return sum;
}

export function executeGepBitSwap1To1(params: {
  gep: FoodGep5x3;
  breatherState: BreatherState545556;
  gateOpen: 0 | 1;
  attemptDirectToF7?: boolean;
}): {
  swappedBitIndex: number;
  swappedMass: number;
  rejectedOutOfPhase: boolean;
  f7GuardAfterCheck: number;
} {
  const guardCont = luctContenedorInit(
    luctConfigDefault('LUCT_START_COMPLETO_N6', 'LUCT_F7_GUARDA_00')
  );
  if (params.attemptDirectToF7) {
    luctContenedorInyectarC5(guardCont, 6, 6);
  }
  luctContenedorStep(guardCont);
  const f7GuardAfterCheck = luctContenedorSumaFila(guardCont, 6);

  if (params.breatherState !== 56 || params.gateOpen !== 1) {
    return {
      swappedBitIndex: -1,
      swappedMass: 0,
      rejectedOutOfPhase: true,
      f7GuardAfterCheck,
    };
  }

  for (let i = 0; i < GEP_FOOD_CELLS; i++) {
    if (params.gep.gepL[i] === 1) {
      params.gep.gepL[i] = 0;
      params.gep.gepC[i] = 1;
      params.gep.bitMask15 &= ~(1 << i);
      params.gep.activeBits = Math.max(0, params.gep.activeBits - 1);
      params.gep.absorbedBits += 1;
      return {
        swappedBitIndex: i,
        swappedMass: 1,
        rejectedOutOfPhase: false,
        f7GuardAfterCheck,
      };
    }
  }

  return {
    swappedBitIndex: -1,
    swappedMass: 0,
    rejectedOutOfPhase: false,
    f7GuardAfterCheck,
  };
}

export interface StepSyncCouplingResult {
  swappedBits: number;
  swappedEnergyUnits: number;
  drankWaterUnits: number;
  foodId: string | null;
  waterId: string | null;
  foodDepleted: boolean;
  bounceTriggered: boolean;
  bounceSign: 1 | -1;
}

/**
 * Avanza sincronía 20:21 / 1:3, respiro 54->55->56 y consumo estricto 1 bloque / 1,0 s (20 ticks)
 * tanto para la Comida GEP 5×3 como para el Pocillo de Agua único.
 */
export function stepFoodGepSynchronizer(
  sync: FoodGepSyncState,
  params: {
    motorActivo: boolean;
    hambreGate: 0 | 1;
    estomagoMasa: number;
    estomagoMaxMasa: number;
    pesoPorBit: number;
    contactFood: { id: string; gep: FoodGep5x3; x: number; z: number } | null;
    contactWater?: { id: string; x: number; z: number } | null;
    sedGate?: 0 | 1;
    aguaMasa?: number;
    aguaMaxMasa?: number;
    currentF6BoundaryOcc: number;
    beetlePos: { x: number; z: number; yaw: number };
    red?: LuctRed | null;
    brainStepTick?: number;
    satiatedNeedsShade?: boolean;
  }
): StepSyncCouplingResult {
  const nextTick =
    typeof params.brainStepTick === 'number' ? params.brainStepTick : sync.syncTick + 1;
  sync.syncTick = nextTick;
  sync.mod20 = nextTick % SYNC_CLOCK_EXT;
  sync.mod21 = nextTick % SYNC_CLOCK_TORUS;
  sync.mod60 = nextTick % 60;
  sync.mod63 = nextTick % 63;
  sync.phase420 = nextTick % SYNC_LCM_420;
  sync.phase1260 = nextTick % SYNC_MASTER_1260;

  const subPhase = (nextTick % 4) as 0 | 1 | 2 | 3;
  sync.subPhase13Index = subPhase;
  sync.partitionPhase = subPhase === 0 ? 'ADUANA_1_DE_4' : 'FLUJO_3_DE_4';

  const f7Now = auditF7GuardBytes(params.red ?? null);
  sync.maxF7GuardBytes = Math.max(sync.maxF7GuardBytes, f7Now);

  const sedGate = params.sedGate ?? 0;
  const aguaMasa = params.aguaMasa ?? 108;
  const aguaMax = params.aguaMaxMasa ?? 108;

  // CN3: corte causal MOTOR OFF
  if (!params.motorActivo) {
    sync.gateOpen = 0;
    sync.flowMaskMotor = 0;
    sync.regime = 'MARCHA';
    sync.breatherState = 54;
    sync.eatCycleTicks = 0;
    sync.intakeKind = 'NINGUNO';
    sync.bounceTicksRemaining = 0;
    sync.lastEventLabel = 'CN3_MOTOR_OFF_CERO_ABSORCION';
    return {
      swappedBits: 0,
      swappedEnergyUnits: 0,
      drankWaterUnits: 0,
      foodId: null,
      waterId: null,
      foodDepleted: false,
      bounceTriggered: false,
      bounceSign: sync.bounceSign,
    };
  }

  if (sync.bounceTicksRemaining > 0) {
    sync.bounceTicksRemaining -= 1;
    if (sync.bounceTicksRemaining === 0 && !params.contactFood && !params.contactWater) {
      sync.regime = 'MARCHA';
      sync.breatherState = 54;
      const canMove =
        params.estomagoMasa > 0 &&
        (params.hambreGate === 1 || sedGate === 1 || Boolean(params.satiatedNeedsShade));
      sync.flowMaskMotor = canMove ? 1 : 0;
    }
  }

  const canDrinkNow = Boolean(params.contactWater && sedGate === 1 && aguaMasa < aguaMax);
  const wantsFoodNow = Boolean(params.contactFood && params.hambreGate === 1);

  // Priorizar comida si hay contacto con comida y hambre, o agua si contacto con pocillo y sed
  if (params.contactWater && canDrinkNow && !wantsFoodNow) {
    const water = params.contactWater;
    sync.targetFoodId = water.id;
    sync.intakeKind = 'AGUA';
    sync.gateOpen = 1;

    if (sync.breatherState === 54) {
      sync.breatherState = 55;
      sync.regime = 'RESPIRO_55';
      sync.flowMaskMotor = 0;
      sync.eatCycleTicks = 0;
      sync.zShadowCount += 1;
      sync.lastEventLabel = 'RESPIRO_55_AGUA_F6';
      return {
        swappedBits: 0,
        swappedEnergyUnits: 0,
        drankWaterUnits: 0,
        foodId: null,
        waterId: water.id,
        foodDepleted: false,
        bounceTriggered: false,
        bounceSign: sync.bounceSign,
      };
    }

    if (sync.breatherState === 55) {
      sync.breatherState = 56;
      sync.regime = 'ABSORCION_56';
      sync.flowMaskMotor = 0;
    }

    sync.eatCycleTicks += 1;
    if (sync.partitionPhase === 'ADUANA_1_DE_4' || sync.eatCycleTicks < TICKS_PER_BLOCK_1S) {
      sync.lastEventLabel = `BEBE_AGUA_1s (${sync.eatCycleTicks}/${TICKS_PER_BLOCK_1S}t)`;
      return {
        swappedBits: 0,
        swappedEnergyUnits: 0,
        drankWaterUnits: 0,
        foodId: null,
        waterId: water.id,
        foodDepleted: false,
        bounceTriggered: false,
        bounceSign: sync.bounceSign,
      };
    }

    sync.eatCycleTicks = 0;
    sync.totalWaterSips += 1;
    const drank = Math.min(params.pesoPorBit, Math.max(0, aguaMax - aguaMasa));
    const nextAgua = aguaMasa + drank;
    if (nextAgua >= aguaMax) {
      sync.regime = 'MARCHA';
      sync.breatherState = 54;
      sync.intakeKind = 'NINGUNO';
      sync.flowMaskMotor = params.hambreGate === 1 || Boolean(params.satiatedNeedsShade) ? 1 : 0;
      sync.lastEventLabel = 'AGUA_SACIADA_108';
    } else {
      sync.lastEventLabel = `SORBO_1A1_1s (+${drank}u)`;
    }
    return {
      swappedBits: 0,
      swappedEnergyUnits: 0,
      drankWaterUnits: drank,
      foodId: null,
      waterId: water.id,
      foodDepleted: false,
      bounceTriggered: false,
      bounceSign: sync.bounceSign,
    };
  }

  // Sin contacto con comida ni pocillo con sed: manejar rebote en pocillo si no tiene sed
  if (!params.contactFood) {
    if (params.contactWater && sedGate === 0) {
      const firstBounce = sync.bounceTicksRemaining === 0;
      if (firstBounce) {
        const rx = Math.cos(params.beetlePos.yaw);
        const rz = -Math.sin(params.beetlePos.yaw);
        const latDot =
          rx * (params.contactWater.x - params.beetlePos.x) +
          rz * (params.contactWater.z - params.beetlePos.z);
        sync.bounceSign = latDot >= 0 ? 1 : -1;
        sync.bounceTicksRemaining = 2;
      }
      sync.targetFoodId = params.contactWater.id;
      sync.intakeKind = 'NINGUNO';
      sync.eatCycleTicks = 0;
      sync.gateOpen = 0;
      sync.regime = 'REBOTE_SACIEDAD';
      sync.breatherState = 54;
      sync.flowMaskMotor = 1;
      sync.lastEventLabel = 'REBOTE_POCILLO_SIN_SED';
      return {
        swappedBits: 0,
        swappedEnergyUnits: 0,
        drankWaterUnits: 0,
        foodId: null,
        waterId: params.contactWater.id,
        foodDepleted: false,
        bounceTriggered: firstBounce,
        bounceSign: sync.bounceSign,
      };
    }

    sync.targetFoodId = null;
    sync.intakeKind = 'NINGUNO';
    sync.eatCycleTicks = 0;
    sync.gateOpen = 0;
    if (sync.bounceTicksRemaining === 0) {
      sync.regime = 'MARCHA';
      sync.breatherState = 54;
      if (params.estomagoMasa <= 0) {
        sync.flowMaskMotor = 0;
        sync.lastEventLabel = 'SIN_ENERGIA_DETENIDO';
      } else if (params.hambreGate === 0 && sedGate === 0) {
        if (params.satiatedNeedsShade) {
          sync.flowMaskMotor = 1;
          sync.lastEventLabel = 'BUSCA_SOMBRA_REFUGIO';
        } else {
          sync.flowMaskMotor = 0;
          sync.lastEventLabel = 'REPOSO_SACIADO_EN_SOMBRA';
        }
      } else {
        sync.flowMaskMotor = 1;
        sync.lastEventLabel =
          params.hambreGate === 1 && sedGate === 1
            ? 'ARBITRA_HAMBRE_Y_SED'
            : sedGate === 1
              ? 'BUSCA_POCILLO_AGUA'
              : 'EXPLORA_CON_HAMBRE';
      }
    }
    return {
      swappedBits: 0,
      swappedEnergyUnits: 0,
      drankWaterUnits: 0,
      foodId: null,
      waterId: null,
      foodDepleted: false,
      bounceTriggered: false,
      bounceSign: sync.bounceSign,
    };
  }

  // Contacto con Comida GEP 5×3
  const food = params.contactFood;
  const gateEval = evaluateFoodCouplerGate({
    motorActivo: params.motorActivo,
    hambreGate: params.hambreGate,
    estomagoMasa: params.estomagoMasa,
    estomagoMaxMasa: params.estomagoMaxMasa,
    pesoPorBit: params.pesoPorBit,
    gep: food.gep,
    currentF6BoundaryOcc: params.currentF6BoundaryOcc,
    red: params.red ?? null,
  });

  sync.gateOpen = gateEval.gateOpen;
  sync.lastAndMask = gateEval.andMask;
  sync.lastBoundaryOccSum = gateEval.boundaryOccSum;
  sync.maxF7GuardBytes = Math.max(sync.maxF7GuardBytes, gateEval.f7GuardBytes);

  // P2: Compuerta cerrada en contacto (saciedad o Estómago lleno en 108) -> rebote 2 ticks,
  // manteniendo los bloques sobrantes intactos (Lectura A)
  if (gateEval.gateOpen === 0) {
    const firstBounce = sync.bounceTicksRemaining === 0;
    if (firstBounce) {
      const rx = Math.cos(params.beetlePos.yaw);
      const rz = -Math.sin(params.beetlePos.yaw);
      const latDot = rx * (food.x - params.beetlePos.x) + rz * (food.z - params.beetlePos.z);
      sync.bounceSign = latDot >= 0 ? 1 : -1;
      sync.bounceTicksRemaining = 2;
    }
    sync.targetFoodId = food.id;
    sync.intakeKind = 'NINGUNO';
    sync.eatCycleTicks = 0;
    sync.regime = 'REBOTE_SACIEDAD';
    sync.breatherState = 54;
    sync.flowMaskMotor = 1;
    sync.lastEventLabel = `REBOTE_2_TICKS (${gateEval.reason})`;
    return {
      swappedBits: 0,
      swappedEnergyUnits: 0,
      drankWaterUnits: 0,
      foodId: food.id,
      waterId: null,
      foodDepleted: false,
      bounceTriggered: firstBounce,
      bounceSign: sync.bounceSign,
    };
  }

  sync.targetFoodId = food.id;
  sync.intakeKind = 'COMIDA';

  if (sync.breatherState === 54) {
    sync.breatherState = 55;
    sync.regime = 'RESPIRO_55';
    sync.flowMaskMotor = 0;
    sync.eatCycleTicks = 0;
    sync.zShadowCount += 1;
    sync.lastEventLabel = 'RESPIRO_55_F6_ZSHADOW';
    return {
      swappedBits: 0,
      swappedEnergyUnits: 0,
      drankWaterUnits: 0,
      foodId: food.id,
      waterId: null,
      foodDepleted: false,
      bounceTriggered: false,
      bounceSign: sync.bounceSign,
    };
  }

  if (sync.breatherState === 55) {
    sync.breatherState = 56;
    sync.regime = 'ABSORCION_56';
    sync.flowMaskMotor = 0;
  }

  // Sincronía estricta 1 bloque por 1,0 s (20 ticks a 20 Hz) respetando aduana 1:3
  sync.eatCycleTicks += 1;
  if (sync.partitionPhase === 'ADUANA_1_DE_4' || sync.eatCycleTicks < TICKS_PER_BLOCK_1S) {
    sync.lastEventLabel =
      sync.partitionPhase === 'ADUANA_1_DE_4'
        ? `ADUANA_1:3_BIT_${food.gep.activeBits}/15`
        : `COME_1_BLOQUE_1s (${sync.eatCycleTicks}/${TICKS_PER_BLOCK_1S}t)`;
    return {
      swappedBits: 0,
      swappedEnergyUnits: 0,
      drankWaterUnits: 0,
      foodId: food.id,
      waterId: null,
      foodDepleted: false,
      bounceTriggered: false,
      bounceSign: sync.bounceSign,
    };
  }

  const swapRes = executeGepBitSwap1To1({
    gep: food.gep,
    breatherState: sync.breatherState,
    gateOpen: sync.gateOpen,
  });
  sync.maxF7GuardBytes = Math.max(sync.maxF7GuardBytes, swapRes.f7GuardAfterCheck);

  if (swapRes.swappedMass > 0) {
    sync.eatCycleTicks = 0;
    sync.totalBitsSwapped += swapRes.swappedMass;
    const remainingSpace = Math.max(0, params.estomagoMaxMasa - params.estomagoMasa);
    const energyUnits = Math.min(remainingSpace, swapRes.swappedMass * params.pesoPorBit);
    const depleted = food.gep.activeBits === 0;
    const nextEstomago = params.estomagoMasa + energyUnits;
    const stomachFull = nextEstomago >= params.estomagoMaxMasa;
    if (depleted || stomachFull) {
      sync.regime = 'MARCHA';
      sync.breatherState = 54;
      sync.intakeKind = 'NINGUNO';
      const sigueConNecesidad =
        (!stomachFull && params.hambreGate === 1 && nextEstomago < 90) ||
        sedGate === 1;
      const buscaSombra = !sigueConNecesidad && Boolean(params.satiatedNeedsShade);
      sync.flowMaskMotor = sigueConNecesidad || buscaSombra ? 1 : 0;
      sync.targetFoodId = null;
      sync.lastEventLabel = stomachFull
        ? buscaSombra
          ? 'ESTOMAGO_108_BUSCA_CUEVA'
          : 'ESTOMAGO_LLENO_108'
        : sigueConNecesidad
          ? 'PAQUETE_0_BITS_REANUDA_MARCHA'
          : buscaSombra
            ? 'SACIADO_BUSCA_SOMBRA'
            : 'PAQUETE_0_BITS_SACIADO_REPOSO';
    } else {
      sync.lastEventLabel = `SWAP_1_BLOQUE_1s (${food.gep.activeBits}/15b)`;
    }
    return {
      swappedBits: swapRes.swappedMass,
      swappedEnergyUnits: energyUnits,
      drankWaterUnits: 0,
      foodId: food.id,
      waterId: null,
      foodDepleted: depleted,
      bounceTriggered: false,
      bounceSign: sync.bounceSign,
    };
  }

  sync.regime = 'MARCHA';
  sync.breatherState = 54;
  sync.intakeKind = 'NINGUNO';
  sync.eatCycleTicks = 0;
  sync.flowMaskMotor =
    params.estomagoMasa > 0 &&
    (params.hambreGate === 1 || sedGate === 1 || Boolean(params.satiatedNeedsShade))
      ? 1
      : 0;
  return {
    swappedBits: 0,
    swappedEnergyUnits: 0,
    drankWaterUnits: 0,
    foodId: food.id,
    waterId: null,
    foodDepleted: food.gep.activeBits === 0,
    bounceTriggered: false,
    bounceSign: sync.bounceSign,
  };
}
