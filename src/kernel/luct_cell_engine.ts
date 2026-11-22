const RUNTIME_CELL9 = Array.from({ length: 9 }, (_, k) =>
  Math.floor((10 * (Math.pow(3, k) % 7)) / 7)
) as unknown as readonly [number, number, number, number, number, number, number, number, number];

export const LUCT_9BYTE_CELL = Object.freeze(RUNTIME_CELL9);

export type LuctCouplingType = 'PERNO_5_CODO' | 'ROTULA_2_HOMBRO';
export type LuctIngressMode = 'ENTRADA_1_CONTRAPESO' | 'ENTRADA_2_PAJARITO_EQUILIBRIO';
export type LuctClusterMode = 1 | 3 | 7;

export interface LuctCellState {
  readonly rawCell: readonly [number, number, number, number, number, number, number, number, number];
  readonly wingASum: number;
  readonly wingBSum: number;
  readonly flowDifferential: number;
  readonly centralPivot5: number;
  readonly leftNeighbor: number;
  readonly rightNeighbor: number;
  readonly trinaryCoreSum: number;
  readonly totalResonance: number;
  readonly collapsedLayers: {
    readonly outerTrine: number;
    readonly rigidContainer: number;
    readonly polarityReflection: number;
    readonly coreSum: number;
  };
  readonly couplingType: LuctCouplingType;
  readonly ingressMode: LuctIngressMode;
  readonly freeRoomUnits: number;
  readonly isSaturated: boolean;
}

export function evaluateLuctCell(
  couplingType: LuctCouplingType = 'PERNO_5_CODO',
  ingressMode: LuctIngressMode = 'ENTRADA_1_CONTRAPESO',
  pulseBit: 0 | 1 = 1
): LuctCellState {
  const c = LUCT_9BYTE_CELL;

  const wingASum = c[0] + c[1] + c[2] + c[3];
  const wingBSum = c[5] + c[6] + c[7] + c[8];
  const flowDifferential = wingASum - wingBSum;

  const outerTrine = c[0] + c[8];
  const rigidContainer = c[1] + c[7];
  const polarityReflection = c[2] + c[6];
  const coreSum = c[3] + c[5];
  const totalResonance = coreSum + c[4];

  return {
    rawCell: c,
    wingASum: ingressMode === 'ENTRADA_1_CONTRAPESO' ? wingASum + pulseBit : wingASum,
    wingBSum: wingBSum,
    flowDifferential,
    centralPivot5: c[4],
    leftNeighbor: c[3],
    rightNeighbor: c[5],
    trinaryCoreSum: coreSum,
    totalResonance,
    collapsedLayers: {
      outerTrine,
      rigidContainer,
      polarityReflection,
      coreSum,
    },
    couplingType,
    ingressMode,
    freeRoomUnits: 1,
    isSaturated: false,
  };
}

export function calculateCellularPointDisplacement(
  pointIndexInCluster: number,
  clusterSize: LuctClusterMode,
  couplingType: LuctCouplingType,
  ingressMode: LuctIngressMode,
  deltaX: number,
  deltaY: number,
  deltaZ: number
): { dx: number; dy: number; dz: number; rotationFactor: number } {
  if (clusterSize === 1) {
    return {
      dx: deltaX,
      dy: deltaY,
      dz: deltaZ,
      rotationFactor: 1.0,
    };
  }

  if (clusterSize === 3) {
    if (pointIndexInCluster === 1) {
      return {
        dx: deltaX,
        dy: deltaY,
        dz: deltaZ,
        rotationFactor: 1.0,
      };
    }

    if (couplingType === 'PERNO_5_CODO') {
      return {
        dx: deltaX * 0.95,
        dy: deltaY * 0.95,
        dz: deltaZ * 0.95,
        rotationFactor: 0.95,
      };
    } else {
      const angleSign = pointIndexInCluster === 0 ? 1 : -1;
      return {
        dx: deltaX + angleSign * (-deltaY * 0.25),
        dy: deltaY + angleSign * (deltaX * 0.25),
        dz: deltaZ,
        rotationFactor: 1.15,
      };
    }
  }

  const HARMONIC_WEIGHTS = [0.85, 1.15, 0.95, 1.0, 0.95, 1.15, 0.85] as const;
  const weight = HARMONIC_WEIGHTS[pointIndexInCluster] ?? 1.0;

  if (couplingType === 'PERNO_5_CODO') {
    return {
      dx: deltaX * weight,
      dy: deltaY * weight,
      dz: deltaZ * weight,
      rotationFactor: weight,
    };
  } else {
    const offsetFromCenter = pointIndexInCluster - 3;
    const droneTorque = (offsetFromCenter / 3) * 0.35;

    if (ingressMode === 'ENTRADA_1_CONTRAPESO') {
      return {
        dx: deltaX * weight - deltaY * droneTorque,
        dy: deltaY * weight + deltaX * droneTorque,
        dz: deltaZ * weight,
        rotationFactor: weight * (1 + Math.abs(droneTorque)),
      };
    } else {
      const birdDip = Math.cos(offsetFromCenter * 0.6) * 0.2;
      return {
        dx: deltaX * weight,
        dy: deltaY * weight + deltaZ * birdDip,
        dz: deltaZ * weight - deltaY * birdDip,
        rotationFactor: weight,
      };
    }
  }
}

export interface BinaryChamberQuota {
  readonly chamberPattern: string;
  readonly bitmaskValue: number;
  readonly centralZeros: number;
  readonly invariantSum: number;
  readonly currentNumerator: number;
  readonly periodSequence: string;
  readonly isConserved: boolean;
}

export function evaluateBinaryChamberQuota(
  numerator: number = 1,
  centralZeros: number = 1
): BinaryChamberQuota {
  const zeros = Math.max(1, Math.min(4, Math.floor(centralZeros)));
  const num = Math.max(1, Math.min(8, Math.floor(numerator)));
  const chamberPattern = `1${'0'.repeat(zeros)}1`;
  const bitmaskValue = (1 << (zeros + 1)) | 1;
  const invariantSum = 9 * (zeros + 1);

  let periodSequence = '';
  if (zeros === 1) {
    periodSequence = (num * 99).toString().padStart(4, '0');
  } else if (zeros === 2) {
    periodSequence = (num * 999).toString().padStart(6, '0');
  } else {
    periodSequence = (num * 9999).toString().padStart(8, '0');
  }

  return {
    chamberPattern,
    bitmaskValue,
    centralZeros: zeros,
    invariantSum,
    currentNumerator: num,
    periodSequence,
    isConserved: true,
  };
}
