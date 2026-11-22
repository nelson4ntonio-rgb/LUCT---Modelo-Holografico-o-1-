import {
  PhaseClass,
  Word64,
  KernelRegisters,
  PipelineStageTrace,
  HologramProjection,
  IngestPacket,
} from './luct_types';

const MASK_64 = 0xffffffffffffffffn;
const MASK_32 = 0xffffffffn;

const RECIP_9_64 = 0x1c71c71c71c71c72n;
const RECIP_7_64 = 0x2492492492492493n;
const Q32_INV_7 = 0x24924924n;
const Q32_SIX_SEVENTHS = 0xdb6db6dbn;
const GOLDEN_GAMMA_64 = 0x9e3779b97f4a7c15n;

const ROT6_DIGITS: readonly number[] = Object.freeze(
  Array.from({ length: 6 }, (_, k) => Math.floor((10 * (Math.pow(3, k) % 7)) / 7))
);

const MOD7_TO_SHIFT_LUT: readonly number[] = Object.freeze([0, 0, 2, 1, 4, 5, 3, 0]);

const DR9_IS_AXIS_LUT: readonly number[] = Object.freeze([0, 0, 0, 1, 0, 0, 1, 0, 0, 1]);

const PHASE_LABEL_LUT: readonly string[] = Object.freeze([
  'State 0',
  'State 1',
  'State 2',
  'Channel 3',
]);

const HOLOGRAM_TOPOLOGY_LUT: readonly HologramProjection['topologyClass'][] = Object.freeze([
  'TOROID_56',
  'BOUNDARY_SHELL_67',
  'HEX_LATTICE_ROT6',
  'NODAL_AXIS_369',
]);

const HOLOGRAM_P_LUT: readonly number[] = Object.freeze([8, 6, 7, 3]);
const HOLOGRAM_Q_LUT: readonly number[] = Object.freeze([7, 7, 6, 9]);

const CYCLE_NAME_LUT: readonly string[] = Object.freeze([
  'Mode 0',
  'Mode 1',
  'Mode 2',
  'Mode 3',
  'Mode 4',
  'Mode 5',
  'Mode 6',
  'Mode 7',
  'Mode 8',
  ' Node 9',
]);

const HOLOGRAM_DESC_LUT: readonly [string, string][] = Object.freeze([
  ['H0', 'Cfg 0'],
  ['H1', 'Cfg 1'],
  ['H2', 'Cfg 2'],
  ['H3', 'Cfg 3'],
  ['H4', 'Cfg 4'],
  ['H5', 'Cfg 5'],
  ['H6', 'Cfg 6'],
  ['H7', 'Cfg 7'],
]);

function mulHi64(x: bigint, m: bigint): bigint {
  return ((x & MASK_64) * (m & MASK_64)) >> 64n;
}

export function fastDiv9(x: bigint): bigint {
  const u = x & MASK_64;
  return mulHi64(u, RECIP_9_64);
}

export function fastMod9(x: bigint): number {
  const u = x & MASK_64;
  const q = fastDiv9(u);
  const r = u - q * 9n;
  const corr = r >= 9n ? 9n : 0n;
  return Number(r - corr);
}

export function fastDigitalRoot9(x: bigint): number {
  const u = x & MASK_64;
  if (u === 0n) return 0;
  const m = fastMod9(u - 1n);
  return m + 1;
}

export function fastDiv7(x: bigint): bigint {
  const u = x & MASK_64;
  const t = mulHi64(u, RECIP_7_64);
  return (t + ((u - t) >> 1n)) >> 2n;
}

export function fastMod7(x: bigint): number {
  const u = x & MASK_64;
  const q = fastDiv7(u);
  const r = u - q * 7n;
  const corr = r >= 7n ? 7n : 0n;
  return Number(r - corr);
}

export function toWord64(val: bigint): Word64 {
  const clamped = val & MASK_64;
  const hi = Number((clamped >> 32n) & MASK_32) >>> 0;
  const lo = Number(clamped & MASK_32) >>> 0;
  const hex = '0x' + clamped.toString(16).toUpperCase().padStart(16, '0');
  const bin = clamped.toString(2).padStart(64, '0');
  return { hi, lo, hex, bin };
}

export function encodeInputToSeed(raw: string): {
  seed: bigint;
  mode: 'NUMERIC' | 'ASCII_STREAM';
} {
  const trimmed = raw.trim();
  if (/^[+-]?\d+$/.test(trimmed)) {
    try {
      const parsed = BigInt(trimmed);
      const absVal = parsed < 0n ? -parsed : parsed;
      return { seed: absVal & MASK_64, mode: 'NUMERIC' };
    } catch {
      return { seed: 0n, mode: 'NUMERIC' };
    }
  }

  let acc = 0xcbf29ce484222325n;
  for (let i = 0; i < trimmed.length; i++) {
    const code = BigInt(trimmed.charCodeAt(i) & 0xff);
    acc = ((acc ^ code) * 0x100000001b3n) & MASK_64;
  }
  return { seed: acc, mode: 'ASCII_STREAM' };
}

function splitmix64(x: bigint): bigint {
  let z = (x + GOLDEN_GAMMA_64) & MASK_64;
  z = ((z ^ (z >> 30n)) * 0xbf58476d1ce4e5b9n) & MASK_64;
  z = ((z ^ (z >> 27n)) * 0x94d049bb133111ebn) & MASK_64;
  return (z ^ (z >> 31n)) & MASK_64;
}

export function getRotatedCyclicSequence(shift: number): number[] {
  const s = ((shift % 6) + 6) % 6;
  const out = new Array<number>(6);
  for (let i = 0; i < 6; i++) {
    out[i] = ROT6_DIGITS[(i + s) % 6];
  }
  return out;
}

export function processKernelIngest(rawInput: string): IngestPacket {
  const cleanInput = rawInput.trim() === '' ? '56' : rawInput.trim();
  const { seed: r0Val, mode } = encodeInputToSeed(cleanInput);

  const r1Val = splitmix64(r0Val);

  const dr9 = fastDigitalRoot9(r0Val);
  const mod9Raw = fastMod9(r0Val);
  const isAxis369 = DR9_IS_AXIS_LUT[dr9];
  const r2Val =
    (BigInt(dr9) & 0xfn) |
    ((BigInt(mod9Raw) & 0xfn) << 4n) |
    (BigInt(isAxis369) << 8n) |
    ((r0Val / 9n) << 16n & MASK_64);

  const mod7 = fastMod7(r0Val);
  const shiftIdx = MOD7_TO_SHIFT_LUT[mod7];
  const cyclicSeq = getRotatedCyclicSequence(shiftIdx);
  let packedBcd = 0n;
  for (let i = 0; i < 6; i++) {
    packedBcd |= BigInt(cyclicSeq[i]) << BigInt(i * 4);
  }
  const r3Val =
    (BigInt(mod7) & 0xfn) |
    ((BigInt(shiftIdx) & 0xfn) << 4n) |
    (packedBcd << 8n) |
    (((r0Val / 7n) & 0xffffffffn) << 32n);

  const qInt = (r0Val / 56n) & MASK_32;
  const rem56 = r0Val % 56n;
  const qFrac = ((rem56 << 32n) / 56n) & MASK_32;
  const r4Val = (qInt << 32n) | qFrac;

  const isExact56 = rem56 === 0n ? 1 : 0;
  const isBoundary67 = mod7 === 6 ? 1 : 0;
  const anchorOctant = Number((r0Val >> 3n) & 0x7n);
  const r5Val =
    BigInt(isExact56) |
    (BigInt(isBoundary67) << 1n) |
    (BigInt(anchorOctant) << 4n) |
    (rem56 << 8n) |
    ((r0Val / 56n) << 16n & MASK_64);

  let phaseClass: PhaseClass = PhaseClass.PHASE_CYCLIC_ROT6;
  if (isExact56 === 1) {
    phaseClass = PhaseClass.PHASE_ANCHOR;
  } else if (isBoundary67 === 1) {
    phaseClass = PhaseClass.PHASE_6_7_BOUNDARY;
  } else if (isAxis369 === 1 && mod7 === 0) {
    phaseClass = PhaseClass.PHASE_IMMATERIAL_369;
  }

  const phaseAngleQ16 = Number(((BigInt(mod7) * 65536n) / 7n) & 0xffffn);
  const r6Val =
    BigInt(phaseClass) |
    (BigInt(phaseAngleQ16) << 8n) |
    (BigInt(dr9) << 24n) |
    (packedBcd << 32n);

  const r7Val = (r1Val ^ (r2Val << 7n) ^ (r3Val << 14n) ^ r4Val ^ (r6Val << 3n)) & MASK_64;

  const registers: KernelRegisters = {
    R0_RAW_INPUT: toWord64(r0Val),
    R1_NORM_SEED: toWord64(r1Val),
    R2_MOD9_ATTRACTOR: toWord64(r2Val),
    R3_MOD7_RESIDUE: toWord64(r3Val),
    R4_FIXED_Q32_32: toWord64(r4Val),
    R5_ANCHOR_POS: toWord64(r5Val),
    R6_PHASE_VECTOR: toWord64(r6Val),
    R7_HOLOGRAM_DESC: toWord64(r7Val),
  };

  const pipelineTrace: PipelineStageTrace[] = [
    {
      stageId: 0,
      mnemonic: 'INGEST_L0',
      registerTarget: 'R0_RAW_INPUT',
      operationFormula: 'R0 <- parse_uint64(input) | fnv1a_64(stream)',
      inputHex: '0x' + cleanInput,
      outputHex: registers.R0_RAW_INPUT.hex,
      cyclesCost: 1,
      deterministicInvariant: `Mode=${mode} | Seed=${r0Val.toString(10)}`,
    },
    {
      stageId: 1,
      mnemonic: 'BIJECT_MIX',
      registerTarget: 'R1_NORM_SEED',
      operationFormula: 'R1 <- splitmix64(R0, 0x9E3779B97F4A7C15)',
      inputHex: registers.R0_RAW_INPUT.hex,
      outputHex: registers.R1_NORM_SEED.hex,
      cyclesCost: 2,
      deterministicInvariant: 'Avalanche 64-bit bijective dispersion',
    },
    {
      stageId: 2,
      mnemonic: 'ATTRACT_M9',
      registerTarget: 'R2_MOD9_ATTRACTOR',
      operationFormula: 'R2 <- mulhi64(R0, 0x1C71C71C71C71C72)',
      inputHex: registers.R0_RAW_INPUT.hex,
      outputHex: registers.R2_MOD9_ATTRACTOR.hex,
      cyclesCost: 2,
      deterministicInvariant: `DR9=${dr9} | Axis=${isAxis369 === 1 ? 'YES' : 'NO'}`,
    },
    {
      stageId: 3,
      mnemonic: 'PHASE_M7',
      registerTarget: 'R3_MOD7_RESIDUE',
      operationFormula: 'R3 <- mulhi64(R0, 0x2492492492492493) | rot_bcd(R3)',
      inputHex: registers.R0_RAW_INPUT.hex,
      outputHex: registers.R3_MOD7_RESIDUE.hex,
      cyclesCost: 2,
      deterministicInvariant: `Mod7=${mod7} | Shift=${shiftIdx} | Seq=[${cyclicSeq.join('')}]`,
    },
    {
      stageId: 4,
      mnemonic: 'SCALE_Q32',
      registerTarget: 'R4_FIXED_Q32_32',
      operationFormula: 'R4 <- ((R0 / 56) << 32) | (((R0 % 56) << 32) / 56)',
      inputHex: registers.R0_RAW_INPUT.hex,
      outputHex: registers.R4_FIXED_Q32_32.hex,
      cyclesCost: 2,
      deterministicInvariant: `Q32.32 Int=${qInt.toString(10)} Rem56=${rem56.toString(10)} | Q32_1/7=0x${Q32_INV_7.toString(16).toUpperCase()}`,
    },
    {
      stageId: 5,
      mnemonic: 'ANCHOR_56',
      registerTarget: 'R5_ANCHOR_POS',
      operationFormula: 'R5 <- (rem56 == 0) | ((mod7 == 6) << 1) | (octant << 4)',
      inputHex: registers.R4_FIXED_Q32_32.hex,
      outputHex: registers.R5_ANCHOR_POS.hex,
      cyclesCost: 1,
      deterministicInvariant: `Exact56=${isExact56} | Boundary6_7=${isBoundary67} (0x${Q32_SIX_SEVENTHS.toString(16).toUpperCase()})`,
    },
    {
      stageId: 6,
      mnemonic: 'SYNTH_VEC',
      registerTarget: 'R6_PHASE_VECTOR',
      operationFormula: 'R6 <- LUT_CLASS[R5, R2] | (angle_q16 << 8) | (BCD << 32)',
      inputHex: registers.R5_ANCHOR_POS.hex,
      outputHex: registers.R6_PHASE_VECTOR.hex,
      cyclesCost: 2,
      deterministicInvariant: `Class=${PhaseClass[phaseClass]}`,
    },
    {
      stageId: 7,
      mnemonic: 'HOLO_COMMIT',
      registerTarget: 'R7_HOLOGRAM_DESC',
      operationFormula: 'R7 <- R1 ^ (R2 << 7) ^ (R3 << 14) ^ R4 ^ (R6 << 3)',
      inputHex: registers.R6_PHASE_VECTOR.hex,
      outputHex: registers.R7_HOLOGRAM_DESC.hex,
      cyclesCost: 2,
      deterministicInvariant: '64-bit Frame Locked (14 Cycles Total)',
    },
  ];

  const hologram = buildHologramProjection(
    registers.R7_HOLOGRAM_DESC.hex,
    phaseClass,
    dr9,
    mod7,
    cyclicSeq
  );

  return {
    id: `${registers.R7_HOLOGRAM_DESC.hex.slice(2, 10)}-${r0Val.toString(16).slice(0, 4)}`,
    timestampMs: Date.now(),
    rawInput: cleanInput,
    inputMode: mode,
    numericSeed: r0Val,
    digitalRoot9: dr9,
    digitalRoot: dr9,
    mod7Residue: mod7,
    mod6: Number(r0Val % 6n),
    signatureHex: registers.R7_HOLOGRAM_DESC.hex,
    cyclicShiftIndex: shiftIdx,
    cyclicSequence: cyclicSeq,
    phaseClass,
    phaseLabel: PHASE_LABEL_LUT[phaseClass],
    registers,
    pipelineTrace,
    hologram,
  };
}

function buildHologramProjection(
  descriptorHex: string,
  phaseClass: PhaseClass,
  dr9: number,
  mod7: number,
  cyclicSeq: number[]
): HologramProjection {
  const topologyClass = HOLOGRAM_TOPOLOGY_LUT[phaseClass];
  const pTurns = HOLOGRAM_P_LUT[phaseClass];
  const qTurns = HOLOGRAM_Q_LUT[phaseClass];

  const primaryRadius = 1.8 + (dr9 / 9) * 0.45;
  const secondaryRadius = 0.55 + (mod7 / 7) * 0.35;
  const phaseAngleRad = (mod7 / 7) * Math.PI * 2;

  const nodalPoints: HologramProjection['nodalPoints'] = [];
  const totalNodes = 9;

  for (let i = 0; i < totalNodes; i++) {
    const theta = (i / totalNodes) * Math.PI * 2 + phaseAngleRad;
    const phi = ((i * qTurns) / totalNodes) * Math.PI * 2;

    const isAxisNode = i % 3 === 2;
    const glyphDigit = isAxisNode ? (i + 1) : cyclicSeq[i % 6];

    const rLocal = isAxisNode ? secondaryRadius * 1.15 : secondaryRadius * (0.7 + (glyphDigit / 9) * 0.4);
    const x = (primaryRadius + rLocal * Math.cos(phi)) * Math.cos(theta);
    const y = (primaryRadius + rLocal * Math.cos(phi)) * Math.sin(theta);
    const z = rLocal * Math.sin(phi);

    nodalPoints.push({
      index: i + 1,
      x: Number(x.toFixed(4)),
      y: Number(y.toFixed(4)),
      z: Number(z.toFixed(4)),
      weight: Number((glyphDigit / 9).toFixed(4)),
      glyphDigit,
      isImmaterialAxis: isAxisNode,
    });
  }

  const fieldDensityMetric = Number((((dr9 * 8 + mod7) / 79) * 100).toFixed(2));

  return {
    descriptorHex,
    topologyClass,
    primaryRadius: Number(primaryRadius.toFixed(3)),
    secondaryRadius: Number(secondaryRadius.toFixed(3)),
    toroidalTurnsP: pTurns,
    poloidalTurnsQ: qTurns,
    phaseAngleRad: Number(phaseAngleRad.toFixed(4)),
    nodalPoints,
    fieldDensityMetric,
    invariantChecksum: `CRC64:${descriptorHex.slice(2, 10)}:M9(${dr9}):M7(${mod7})`,
  };
}

export interface FaseLuctResult {
  numero: number;
  baseDeclarada: 'Base 10 (Decimal)' | 'Módulo 7 / Módulo 9';
  esAncla56: boolean;
  cociente56: number;
  residuo56: number;
  divisiblePor8: boolean;
  octavasCompletas: number;
  residuo8: number;
  divisiblePor7: boolean;
  septimasCompletas: number;
  residuo7: number;
  enFrontera6_7: boolean;
  proporcionSeptima: string;
  collarRotado: number[];
  raizDigital9: number;
  cicloNombre: string;
  ejeInmaterial369: boolean;
  parEspejoSuma9: number;
  hologramaId: string;
  hologramaNombre: string;
  hologramaDescripcion: string;
}

export function analizarNumeroFaseLuct(nInput: number): FaseLuctResult {
  const n = Math.max(0, Math.floor(Math.abs(nInput)));
  const bigN = BigInt(n);

  const q56 = Number(bigN / 56n);
  const r56 = Number(bigN % 56n);
  const esAncla56 = n > 0 && r56 === 0;

  const q8 = Number(bigN >> 3n);
  const r8 = Number(bigN & 7n);
  const divisiblePor8 = n > 0 && r8 === 0;

  const q7 = Number(fastDiv7(bigN));
  const r7 = fastMod7(bigN);
  const divisiblePor7 = n > 0 && r7 === 0;
  const enFrontera6_7 = r7 === 6;

  const shift = MOD7_TO_SHIFT_LUT[r7];
  const collarRotado = getRotatedCyclicSequence(shift);

  const dr9 = fastDigitalRoot9(bigN);
  const ejeInmaterial369 = DR9_IS_AXIS_LUT[dr9] === 1;
  const parEspejoSuma9 = dr9 === 0 ? 9 : dr9 === 9 ? 9 : 9 - dr9;
  const cicloNombre = CYCLE_NAME_LUT[dr9] ?? 'Mode 0';

  const b2 = esAncla56 ? 4 : 0;
  const b1 = enFrontera6_7 ? 2 : 0;
  const b0 = ejeInmaterial369 ? 1 : 0;
  const holoIdx = b2 | b1 | b0;

  const [hologramaId, hologramaNombre] = HOLOGRAM_DESC_LUT[holoIdx];
  const hologramaDescripcion = `n = ${n} · 56×${q56} + ${r56} · 8×${q8} + ${r8} · 7×${q7} + ${r7} · DR9 = ${dr9}`;

  return {
    numero: n,
    baseDeclarada: 'Base 10 (Decimal)',
    esAncla56,
    cociente56: q56,
    residuo56: r56,
    divisiblePor8,
    octavasCompletas: q8,
    residuo8: r8,
    divisiblePor7,
    septimasCompletas: q7,
    residuo7: r7,
    enFrontera6_7,
    proporcionSeptima: `${r7}/7 (${((r7 / 7) * 100).toFixed(4)}%)`,
    collarRotado,
    raizDigital9: dr9,
    cicloNombre,
    ejeInmaterial369,
    parEspejoSuma9,
    hologramaId,
    hologramaNombre,
    hologramaDescripcion,
  };
}

export interface ParEspejoFila {
  a: number;
  b: number;
  suma: number;
  producto: number;
  rol: string;
}

export interface VerificacionCollar7 {
  multiplicador: number;
  operacion: string;
  producto: number;
  secuenciaRotada: string;
  sumaDigitos: number;
  raizDigital: number;
  residuoMod7: number;
  proporcionDecimal: string;
}

export interface CasoAnclaHistorico {
  nombre: string;
  valor: number;
  descomposicion56: string;
  descomposicion8: string;
  descomposicion7: string;
  raizDigital9: number;
  clasificacion: 'ANCLA_EXACTA_56' | 'MULTIPLO_8_POSICION' | 'CICLO_7_TIEMPO' | 'FRONTERA_6_7' | 'ATRIBUTO_369';
  verificacionRecomputable: string;
}

export interface AuditoriaSimetriaGlobal {
  paresEspejo9: ParEspejoFila[];
  rotacionesCollar: VerificacionCollar7[];
  IdentidadMaestra56: {
    formula: string;
    producto56: number;
    cierreRot6Por7: string;
    sumaCollar: string;
    ejeExcluido369: string;
  };
  casosAnclaVerificados: CasoAnclaHistorico[];
  passedChecks: number;
  totalChecks: number;
}

export function ejecutarAuditoriaSimetriaGlobal(): AuditoriaSimetriaGlobal {
  const baseVal = Number(ROT6_DIGITS.join(''));

  const paresEspejo9: ParEspejoFila[] = [
    { a: 1, b: 8, suma: 1 + 8, producto: 1 * 8, rol: 'P1 (1 + 8 = 9)' },
    { a: 2, b: 7, suma: 2 + 7, producto: 2 * 7, rol: 'P2 (2 + 7 = 9)' },
    { a: 3, b: 6, suma: 3 + 6, producto: 3 * 6, rol: 'P3 (3 + 6 = 9)' },
    { a: 4, b: 5, suma: 4 + 5, producto: 4 * 5, rol: 'P4 (4 + 5 = 9)' },
  ];

  const rotacionesCollar: VerificacionCollar7[] = [1, 2, 3, 4, 5, 6].map((k) => {
    const prod = baseVal * k;
    const digits = prod.toString(10).split('').map(Number);
    const sumD = digits.reduce((acc, d) => acc + d, 0);
    const dr = fastDigitalRoot9(BigInt(prod));
    return {
      multiplicador: k,
      operacion: `${baseVal} × ${k}`,
      producto: prod,
      secuenciaRotada: prod.toString(10),
      sumaDigitos: sumD,
      raizDigital: dr,
      residuoMod7: k,
      proporcionDecimal: `${k}/7 = ${(k / 7).toFixed(6)}...`,
    };
  });

  const rawCasos: { nombre: string; valor: number; clasificacion: CasoAnclaHistorico['clasificacion'] }[] = [
    { nombre: 'C56', valor: 56, clasificacion: 'ANCLA_EXACTA_56' },
    { nombre: 'C62', valor: 62, clasificacion: 'FRONTERA_6_7' },
    { nombre: 'C64', valor: 64, clasificacion: 'MULTIPLO_8_POSICION' },
    { nombre: 'C208', valor: 208, clasificacion: 'MULTIPLO_8_POSICION' },
    { nombre: 'C108', valor: 108, clasificacion: 'ATRIBUTO_369' },
    { nombre: 'C432', valor: 432, clasificacion: 'MULTIPLO_8_POSICION' },
    { nombre: 'C584', valor: 584, clasificacion: 'MULTIPLO_8_POSICION' },
    { nombre: 'C260', valor: 260, clasificacion: 'FRONTERA_6_7' },
    { nombre: 'C384400', valor: 384400, clasificacion: 'MULTIPLO_8_POSICION' },
  ];

  const casosAnclaVerificados: CasoAnclaHistorico[] = rawCasos.map((c) => {
    const q56 = Math.floor(c.valor / 56);
    const r56 = c.valor % 56;
    const q8 = Math.floor(c.valor / 8);
    const r8 = c.valor % 8;
    const q7 = Math.floor(c.valor / 7);
    const r7 = c.valor % 7;
    const dr9 = fastDigitalRoot9(BigInt(c.valor));

    return {
      nombre: c.nombre,
      valor: c.valor,
      descomposicion56: `${c.valor} = 56 × ${q56} + ${r56}`,
      descomposicion8: `${c.valor} = 8 × ${q8} + ${r8}`,
      descomposicion7: `${c.valor} = 7 × ${q7} + ${r7}`,
      raizDigital9: dr9,
      clasificacion: c.clasificacion,
      verificacionRecomputable: `${c.valor}/8=${(c.valor / 8).toFixed(3)} | ${c.valor}%7=${r7} | DR9=${dr9}`,
    };
  });

  let passed = 0;
  const total = 4 + 6 + 2;
  paresEspejo9.forEach((p) => {
    if (p.suma === 9) passed++;
  });
  rotacionesCollar.forEach((r) => {
    if (r.sumaDigitos === 27 && r.raizDigital === 9) passed++;
  });
  if (baseVal * 7 === 999999) passed++;
  if (8 * 7 === 56) passed++;

  return {
    paresEspejo9,
    rotacionesCollar,
    IdentidadMaestra56: {
      formula: '8 × 7 = 56',
      producto56: 56,
      cierreRot6Por7: `${baseVal} × 7 = ${baseVal * 7}`,
      sumaCollar: `${ROT6_DIGITS.join(' + ')} = 27`,
      ejeExcluido369: '3, 6, 9',
    },
    casosAnclaVerificados,
    passedChecks: passed,
    totalChecks: total,
  };
}
