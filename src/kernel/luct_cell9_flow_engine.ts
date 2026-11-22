export const CELL9_SEQUENCE: readonly number[] = Object.freeze(
  Array.from({ length: 9 }, (_, k) => Math.floor((10 * (Math.pow(3, k) % 7)) / 7))
);

export const CELL9_POSITIONS = {
  LEFT_WING: [1, 2, 3] as const,
  CENTER_CORE: [4, 5, 6] as const,
  RIGHT_WING: [7, 8, 9] as const,
  TRIAD_CHECKPOINTS: [3, 6, 9] as const,
  LOBBY_COUPLING_POS: 5 as const,
};

export const CELL9_CONSTANTS = {
  LEFT_WING_SUM: 7,
  CENTER_CORE_SUM: 20,
  RIGHT_WING_SUM: 7,
  TOTAL_CELL9_SUM: 34,
  CHAMBER_CAPACITY: 5,
  PAYLOAD_FIXED_UNITS: 4,
  FLUX_SLACK_AVAILABLE: 1,
  JUGGLE_DELTA_8_7: 1,
};

export interface Cell9SlotInfo {
  position: number;
  sequenceWeight: number;
  region: 'LEFT_WING' | 'CENTER_CORE' | 'RIGHT_WING';
  isTriad: boolean;
  isLobby: boolean;
  flowDirection: 'FORWARD_142' | 'CONVERGENCE_CORE' | 'REVERSE_241';
  allocatedPayload: number;
  freeFluxSlack: number;
  modulatedValue: number;
  statusLabel: string;
}

export interface Cell9FlowEvaluation {
  inputRaw: number;
  div8Value: number;
  div8Formatted: string;
  decimalTailStr: string;
  endsIn5: boolean;
  routingPath: 'DIRECT_LOBBY_DIV7' | 'DIAGONAL_10_7_POS3';
  routingTargetPos: 5 | 3;
  routingTargetLabel: string;
  phaseValue: number;
  phaseValueFormatted: string;
  triangulationBypassed: boolean;
  diagonalFactorApplied: string;
  slots: Cell9SlotInfo[];
  leftWingSum: number;
  centerCoreSum: number;
  rightWingSum: number;
  totalSum: number;
  digitalRoot: number;
  centerRegularized20: boolean;
  juggleBalanceDelta: number;
  flowSymmetryValid: boolean;
  verdictMessage: string;
}

export function checkDecimalEndsIn5(val: number): { endsIn5: boolean; tailStr: string; formatted: string } {
  const fixedStr = val.toFixed(8).replace(/0+$/, '').replace(/\.$/, '');
  const dotIdx = fixedStr.indexOf('.');
  if (dotIdx === -1) {
    return { endsIn5: false, tailStr: '0', formatted: fixedStr };
  }
  const decimalPart = fixedStr.slice(dotIdx + 1);
  const lastChar = decimalPart.charAt(decimalPart.length - 1);
  return {
    endsIn5: lastChar === '5',
    tailStr: decimalPart,
    formatted: fixedStr,
  };
}

export function evaluateCell9Flow(input: number): Cell9FlowEvaluation {
  const inputRaw = Number.isFinite(input) ? input : 1;
  const div8 = inputRaw / 8;
  const decCheck = checkDecimalEndsIn5(div8);

  let routingPath: 'DIRECT_LOBBY_DIV7' | 'DIAGONAL_10_7_POS3';
  let routingTargetPos: 5 | 3;
  let routingTargetLabel: string;
  let phaseValue: number;
  let phaseValueFormatted: string;
  let triangulationBypassed = false;
  let diagonalFactorApplied = 'NONE';

  if (decCheck.endsIn5) {
    triangulationBypassed = true;
    phaseValue = div8 / 7;
    routingPath = 'DIRECT_LOBBY_DIV7';
    routingTargetPos = 5;
    routingTargetLabel = 'Slot 5';
    phaseValueFormatted = phaseValue.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  } else {
    diagonalFactorApplied = '10/7';
    phaseValue = div8 * (10 / 7);
    routingPath = 'DIAGONAL_10_7_POS3';
    routingTargetPos = 3;
    routingTargetLabel = 'Slot 3';
    phaseValueFormatted = phaseValue.toFixed(6).replace(/0+$/, '').replace(/\.$/, '');
  }

  const slots: Cell9SlotInfo[] = CELL9_SEQUENCE.map((weight, idx) => {
    const pos = idx + 1;
    let region: 'LEFT_WING' | 'CENTER_CORE' | 'RIGHT_WING';
    let flowDirection: 'FORWARD_142' | 'CONVERGENCE_CORE' | 'REVERSE_241';

    if (pos <= 3) {
      region = 'LEFT_WING';
      flowDirection = 'FORWARD_142';
    } else if (pos <= 6) {
      region = 'CENTER_CORE';
      flowDirection = 'CONVERGENCE_CORE';
    } else {
      region = 'RIGHT_WING';
      flowDirection = 'REVERSE_241';
    }

    const isTriad = pos === 3 || pos === 6 || pos === 9;
    const isLobby = pos === 5;
    const modulatedValue = Math.round((phaseValue * weight * 100) % 256);

    let statusLabel = '';
    if (pos === routingTargetPos) {
      statusLabel = isLobby ? 'Slot 5 Active' : 'Slot 3 Active';
    } else if (isTriad) {
      statusLabel = `Node (${pos})`;
    } else if (pos === 4) {
      statusLabel = 'Node 4';
    } else if (pos === 6) {
      statusLabel = 'Node 6';
    } else {
      statusLabel = region === 'LEFT_WING' ? 'Segment L' : 'Segment R';
    }

    return {
      position: pos,
      sequenceWeight: weight,
      region,
      isTriad,
      isLobby,
      flowDirection,
      allocatedPayload: CELL9_CONSTANTS.PAYLOAD_FIXED_UNITS,
      freeFluxSlack: CELL9_CONSTANTS.FLUX_SLACK_AVAILABLE,
      modulatedValue,
      statusLabel,
    };
  });

  const leftWingSum = slots.slice(0, 3).reduce((acc, s) => acc + s.sequenceWeight, 0);
  const centerCoreSum = slots.slice(3, 6).reduce((acc, s) => acc + s.sequenceWeight, 0);
  const rightWingSum = slots.slice(6, 9).reduce((acc, s) => acc + s.sequenceWeight, 0);
  const totalSum = leftWingSum + centerCoreSum + rightWingSum;
  const digitalRoot = (totalSum % 9) || 9;

  const centerRegularized20 = centerCoreSum === 20;
  const juggleBalanceDelta = 8 - 7;
  const flowSymmetryValid = leftWingSum === 7 && rightWingSum === 7;

  const verdictMessage =
    routingPath === 'DIRECT_LOBBY_DIV7'
      ? `Slot 5 (${phaseValueFormatted})`
      : `Slot 3 (${phaseValueFormatted})`;

  return {
    inputRaw,
    div8Value: div8,
    div8Formatted: decCheck.formatted,
    decimalTailStr: decCheck.tailStr,
    endsIn5: decCheck.endsIn5,
    routingPath,
    routingTargetPos,
    routingTargetLabel,
    phaseValue,
    phaseValueFormatted,
    triangulationBypassed,
    diagonalFactorApplied,
    slots,
    leftWingSum,
    centerCoreSum,
    rightWingSum,
    totalSum,
    digitalRoot,
    centerRegularized20,
    juggleBalanceDelta,
    flowSymmetryValid,
    verdictMessage,
  };
}
