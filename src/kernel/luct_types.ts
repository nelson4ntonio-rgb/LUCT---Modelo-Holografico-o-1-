export enum PhaseClass {
  PHASE_ANCHOR = 0,
  PHASE_6_7_BOUNDARY = 1,
  PHASE_CYCLIC_ROT6 = 2,
  PHASE_IMMATERIAL_369 = 3,
}

export interface Word64 {
  hi: number;
  lo: number;
  hex: string;
  bin: string;
}

export interface KernelRegisters {
  R0_RAW_INPUT: Word64;
  R1_NORM_SEED: Word64;
  R2_MOD9_ATTRACTOR: Word64;
  R3_MOD7_RESIDUE: Word64;
  R4_FIXED_Q32_32: Word64;
  R5_ANCHOR_POS: Word64;
  R6_PHASE_VECTOR: Word64;
  R7_HOLOGRAM_DESC: Word64;
}

export interface PipelineStageTrace {
  stageId: number;
  mnemonic: string;
  registerTarget: keyof KernelRegisters;
  operationFormula: string;
  inputHex: string;
  outputHex: string;
  cyclesCost: 1 | 2;
  deterministicInvariant: string;
}

export interface HologramProjection {
  descriptorHex: string;
  topologyClass: 'TOROID_56' | 'HEX_LATTICE_ROT6' | 'NODAL_AXIS_369' | 'BOUNDARY_SHELL_67';
  primaryRadius: number;
  secondaryRadius: number;
  toroidalTurnsP: number;
  poloidalTurnsQ: number;
  phaseAngleRad: number;
  nodalPoints: {
    index: number;
    x: number;
    y: number;
    z: number;
    weight: number;
    glyphDigit: number;
    isImmaterialAxis: boolean;
  }[];
  fieldDensityMetric: number;
  invariantChecksum: string;
}

export interface IngestPacket {
  id: string;
  timestampMs: number;
  rawInput: string;
  inputMode: 'NUMERIC' | 'ASCII_STREAM';
  numericSeed: bigint;
  digitalRoot9: number;
  digitalRoot: number;
  mod7Residue: number;
  mod6: number;
  signatureHex: string;
  cyclicShiftIndex: number;
  cyclicSequence: number[];
  phaseClass: PhaseClass;
  phaseLabel: string;
  registers: KernelRegisters;
  pipelineTrace: PipelineStageTrace[];
  hologram: HologramProjection;
}
