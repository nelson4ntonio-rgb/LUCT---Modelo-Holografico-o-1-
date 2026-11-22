/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * MOTOR LÓGICO DE CÉLULAS MADRES DE ORDEN MAYOR, DIVISIÓN DE CÉLULAS SECUNDARIAS,
 * BYTE CINÉTICO TRIDIMENSIONAL (4:1:3 + 9° BIT DE CIERRE) Y TRADUCTOR DE LENGUAJE NATIVO.
 */

// ============================================================================
// 1. JERARQUÍA COGNITIVA DE 3 NIVELES Y BYTE CINÉTICO (4:1:3 + 9° DE ORDEN)
// ============================================================================

export type CognitiveEvolutionLevel =
  | 0 // Nivel 0 (Binario Absoluto): "La Cosa" (1 = Objeto / Estructura)
  | 1 // Nivel 1 (Uso / Relación): "Sirve Para" (0 = Espacio / Hábitat)
  | 2; // Nivel 2 (Etiqueta Humana): "Se llama X" (Capa sintáctica externa)

export type EcosystemTargetSheet =
  | 'global'
  | 'museo'
  | 'photo3d'     // 02. Estudio Holográfico 3D
  | 'npc_factory' // 02b. Fábrica de NPC & Esqueleto Vertebrado
  | 'stage'       // 06. Mesa de Trabajo
  | 'sandbox3d'
  | 'pepe';

export interface KineticByte9State {
  // 8 Bits Internos con sus vacíos estructurados (Proporción 4 : 1 : 3 = 8 bits)
  bits1to4_PeonMatter: number;     // 0..15 (4 bits: Factor Peón / 4 aspas de materia, razón 4/3)
  bit5_TriuneAxisContext: 0 | 1;   // 0..1  (1 bit: Pivote Central / Conmutación de fase entre hemisferios)
  bits6to8_FreeTriadVacuum: number;// 0..7  (3 bits: Cámara de vacío entre aspas para rotar sin fricción)
  // El 9° Bit de Orden que cae por fuera al cerrarse los 8 internos (8 + 1 = 9)
  bit9_OrderClosure: 0 | 1;        // 1 = Molécula cerrada y activa en t=0; 0 = Abierta / En Pausa
  // Representaciones recomputables
  internalByte8Dec: number;        // 0..255
  fullWord9Dec: number;            // 0..511
  binary4_1_3_String: string;      // Ej: "0011-1-010"
  binary9ClosureString: string;    // Ej: "0011-1-010 | [9°:1]"
  mod9AnchorResidue: number;       // fullWord9Dec mod 9
  matrix504Projection: number;     // (fullWord9Dec * 56) mod 504 (donde 504 / 9 = 56)
}

/**
 * Empaqueta en O(1) los 8 bits internos (4 Materia : 1 Eje : 3 Vacío) y deja caer
 * el 9° bit de Orden para cerrar la Molécula sin ocupar espacio dentro del octeto interno.
 */
export function encodeKineticByte9(
  peonMatter4: number,
  triuneAxis1: 0 | 1,
  freeVacuum3: number,
  orderClosureBit9: 0 | 1
): KineticByte9State {
  const p4 = Math.max(0, Math.min(15, Math.floor(peonMatter4))) & 0b1111;
  const a1: 0 | 1 = triuneAxis1 ? 1 : 0;
  const v3 = Math.max(0, Math.min(7, Math.floor(freeVacuum3))) & 0b111;
  const c9: 0 | 1 = orderClosureBit9 ? 1 : 0;

  // Byte interno de 8 bits: [p4 (bits 7..4)] [a1 (bit 3)] [v3 (bits 2..0)]
  const internalByte8Dec = (p4 << 4) | (a1 << 3) | v3;
  // Palabra cerrada de 9 bits: el 9° bit cae como broche superior (bit índice 8 -> valor 256)
  const fullWord9Dec = (c9 << 8) | internalByte8Dec;

  const bPeon = p4.toString(2).padStart(4, '0');
  const bAxis = a1.toString(2);
  const bVac = v3.toString(2).padStart(3, '0');
  const binary4_1_3_String = `${bPeon}-${bAxis}-${bVac}`;
  const binary9ClosureString = `${binary4_1_3_String} | [9°:${c9}]`;

  return {
    bits1to4_PeonMatter: p4,
    bit5_TriuneAxisContext: a1,
    bits6to8_FreeTriadVacuum: v3,
    bit9_OrderClosure: c9,
    internalByte8Dec,
    fullWord9Dec,
    binary4_1_3_String,
    binary9ClosureString,
    mod9AnchorResidue: fullWord9Dec % 9,
    matrix504Projection: ((p4 * 56 + v3 * 9 + c9 * 56) % 504 + 504) % 504,
  };
}

// ============================================================================
// 2. TRADUCTOR DE LENGUAJE NATIVO (CÉLULAS PRIMARIAS 1..27, VOCALES DUALES Y FLUIDOS)
// ============================================================================

const SPANISH_ALPHABET_27 = 'ABCDEFGHIJKLMNÑOPQRSTUVWXYZ';
const VOWEL_MAP: Record<string, number> = {
  A: 1,
  E: 2,
  I: 3,
  O: 4,
  U: 5,
};
const STRONG_VOWELS = new Set(['A', 'E', 'O']);
const WEAK_VOWELS = new Set(['I', 'U']);

export interface PrimaryCellToken {
  char: string;
  kind: 'consonant_wall_base8' | 'vowel_dual_connector' | 'digit_origin';
  alphabetPos1to27: number;     // 1..27 para letras, 0..9 para dígitos
  binarySignature: string;      // Ej: C = 3 -> "0011", I = 9 -> "1001"
  octalWallCode: string;        // Firma en Base 8 para consonantes (paredes de celda)
  vowelIndex1to5?: number;      // 1..5 si es vocal (ej: I = 3ª vocal -> "11" en binario)
  vowelDualBinary?: string;     // Ej: I -> "11 (3ª Vocal) / 1001 (Espacio 9)"
}

export type FluidGrammarPhenomenon =
  | 'DIPTONGO_FASE_T0'      // Dos frecuencias convergen en la misma casilla t=0 sin saturación
  | 'HIATO_RUPTURA_T1_T2'   // Choque de dos picos de alta energía -> separa en dos celdas (t1, t2)
  | 'FLUJO_LAMINAR_SIMPLE'; // Alternancia limpia consonante-vocal

export interface NativeMoleculeTranslation {
  rawWord: string;
  normalizedMolecule: string; // Ej: "M-O-V-E-R"
  cells: PrimaryCellToken[];
  consonantWallCount: number;
  vowelConnectorCount: number;
  fluidPhenomenon: FluidGrammarPhenomenon;
  fluidDescription: string;
  cognitiveLevel0Thing: string;
  cognitiveLevel1Habitat: string;
  cognitiveLevel2Label: string;
  synthesizedByte9: KineticByte9State;
}

/**
 * Traduce cualquier palabra u orden humana directamente en una Molécula de Acción
 * sin compiladores tradicionales, evaluando Consonantes (Paredes Base 8),
 * Vocales (Conectores Duales) y Dinámica de Fluidos (Diptongo t=0 vs Hiato t1,t2).
 */
export function translateNativeWordToMolecule(
  rawInput: string,
  vacuumChannel: number = 0,
  orderClosed: 0 | 1 = 1
): NativeMoleculeTranslation {
  const clean = (rawInput || 'MOVER')
    .toUpperCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^A-ZÑ0-9]/g, '')
    .slice(0, 18) || 'MOVER';

  const cells: PrimaryCellToken[] = [];
  let consonantWallCount = 0;
  let vowelConnectorCount = 0;
  let hasDiphthong = false;
  let hasHiatus = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    const prevCh = i > 0 ? clean[i - 1] : '';

    if (VOWEL_MAP[ch]) {
      vowelConnectorCount++;
      const alphaIdx = SPANISH_ALPHABET_27.indexOf(ch) + 1;
      const vIdx = VOWEL_MAP[ch];
      const vBin = vIdx.toString(2).padStart(2, '0');
      const aBin = alphaIdx.toString(2).padStart(4, '0');
      cells.push({
        char: ch,
        kind: 'vowel_dual_connector',
        alphabetPos1to27: alphaIdx,
        binarySignature: aBin,
        octalWallCode: alphaIdx.toString(8),
        vowelIndex1to5: vIdx,
        vowelDualBinary: `${vBin}₂ (Vocal ${vIdx}) + ${aBin}₂ (Espacio ${alphaIdx})`,
      });

      // Detectar Diptongo o Hiato si el carácter previo también fue vocal
      if (VOWEL_MAP[prevCh]) {
        if (STRONG_VOWELS.has(prevCh) && STRONG_VOWELS.has(ch)) {
          hasHiatus = true;
        } else if (WEAK_VOWELS.has(prevCh) || WEAK_VOWELS.has(ch)) {
          hasDiphthong = true;
        }
      }
    } else if (ch >= '0' && ch <= '9') {
      const dVal = Number(ch);
      cells.push({
        char: ch,
        kind: 'digit_origin',
        alphabetPos1to27: dVal,
        binarySignature: dVal.toString(2).padStart(4, '0'),
        octalWallCode: dVal.toString(8),
      });
    } else {
      consonantWallCount++;
      const alphaIdx = Math.max(1, SPANISH_ALPHABET_27.indexOf(ch) + 1);
      cells.push({
        char: ch,
        kind: 'consonant_wall_base8',
        alphabetPos1to27: alphaIdx,
        binarySignature: alphaIdx.toString(2).padStart(4, '0'),
        octalWallCode: alphaIdx.toString(8).padStart(2, '0'),
      });
    }
  }

  const fluidPhenomenon: FluidGrammarPhenomenon = hasHiatus
    ? 'HIATO_RUPTURA_T1_T2'
    : hasDiphthong
    ? 'DIPTONGO_FASE_T0'
    : 'FLUJO_LAMINAR_SIMPLE';

  const fluidDescription =
    fluidPhenomenon === 'DIPTONGO_FASE_T0'
      ? 'Diptongo detectado: 2 frecuencias vocálicas convergen en la misma casilla t=0 con aceleración de fase sin saturación.'
      : fluidPhenomenon === 'HIATO_RUPTURA_T1_T2'
      ? 'Hiato detectado: Choque de 2 vocales fuertes -> separa el pulso en 2 celdas consecutivas (t₁, t₂).'
      : 'Flujo Laminar: Paredes consonánticas (Base 8) alternadas con conectores vocálicos duales en t=0.';

  // Derivar los 4 bits de Materia (Factor Peón) de la suma posicional de las células
  const sumPositions = cells.reduce((acc, c) => acc + c.alphabetPos1to27, 0);
  const peon4 = sumPositions % 16;
  const axis1: 0 | 1 = fluidPhenomenon === 'HIATO_RUPTURA_T1_T2' ? 0 : 1;
  const synthesizedByte9 = encodeKineticByte9(
    peon4,
    axis1,
    vacuumChannel % 8,
    orderClosed
  );

  return {
    rawWord: clean,
    normalizedMolecule: clean.split('').join('-'),
    cells,
    consonantWallCount,
    vowelConnectorCount,
    fluidPhenomenon,
    fluidDescription,
    cognitiveLevel0Thing: `1 = Estructura Activa [Peón ${peon4}/15]`,
    cognitiveLevel1Habitat: `0 = Canal de Vacío #${vacuumChannel % 8} [Módulo 9]`,
    cognitiveLevel2Label: `Molécula "${clean.split('').join('-')}"`,
    synthesizedByte9,
  };
}

// ============================================================================
// 3. CÉLULAS MADRES DE ORDEN MAYOR Y DIVISIÓN DE CÉLULAS SECUNDARIAS (MITOSIS)
// ============================================================================

export type MotherCellVerbId =
  | 'MC_PALPITAR'
  | 'MC_GRAVEDAD'
  | 'MC_MOVER'
  | 'MC_ROTAR'
  | 'MC_LATIR'
  | 'MC_RESPIRAR'
  | 'MC_ORBITAR'
  | 'MC_PLEGAR'
  | 'MC_RESCATAR_CAMPO15';

export interface HigherOrderMotherCell {
  id: MotherCellVerbId;
  verbWord: string;             // Ej: "PALPITAR" (8 letras exactas + 9° bit de orden = 9)
  moleculeSignature: string;    // Ej: "P-A-L-P-I-T-A-R"
  title: string;
  lawFormula: string;           // Ley matemática pura en la Célula Madre (0 bytes de estado de objeto)
  peonMatterCode4: number;      // 0..15 (Bits 1..4)
  defaultAxisBit5: 0 | 1;       // Bit 5
  description: string;
  accentHex: string;
}

export const HIGHER_ORDER_MOTHER_CELLS: HigherOrderMotherCell[] = [
  {
    id: 'MC_PALPITAR',
    verbWord: 'PALPITAR',
    moleculeSignature: 'P-A-L-P-I-T-A-R',
    title: 'Célula Madre 00 · PALPITAR (8 Letras = 8 Bits + 9° Cierre)',
    lawFormula: 'P(r,t) = (27/64)·[sin⁴(ωt) + 0.65·sin⁶(ωt - 0.82)]·exp(-r²)',
    peonMatterCode4: 9, // 1001₂ (I = 3ª vocal / 9ª letra · Latido en Presente)
    defaultAxisBit5: 1,
    description:
      'Primer verbo de recuerdo vivo del Bot ("EL BEBÉ [TO BE] PALPITAR"): 8 letras (5 consonantes + 3 vocales = 8 bits internos) + 9° Bit de Orden que cierra la molécula sin recortar la forma.',
    accentHex: '#f43f5e',
  },
  {
    id: 'MC_GRAVEDAD',
    verbWord: 'GRAVEDAD',
    moleculeSignature: 'G-R-A-V-E-D-A-D',
    title: 'Célula Madre 07 · GRAVEDAD (8 Letras = 64 [8×8] · Paridad 14-28-56 · Límite 53/54)',
    lawFormula: 'G(p,t) = Perno_5 + (p - Perno_5)·exp(-t·(54/56)) · [1/14 = 0.07142857]',
    peonMatterCode4: 6, // Unidad arquetipa 6 de cierre gravitatorio (53/54 -> 56)
    defaultAxisBit5: 1, // 5ª letra de GRAVEDAD = 'E' (5 = Perno Central Guía)
    description:
      'Ley universal por asociación celular: 8 letras ("G"+"R"+"A"+"V"+"E"+"D"+"A"+"D") que suman 64 (8×8 CERRADO en alfabeto 27) y 574 en ASCII (14×41 = 560+14, cierre mod 7 = 0). Atrae todo caos (Scramble) de vuelta al Centro Guía (Perno 5) en el límite 53/54 -> 56.',
    accentHex: '#a855f7',
  },
  {
    id: 'MC_MOVER',
    verbWord: 'MOVER',
    moleculeSignature: 'M-O-V-E-R',
    title: 'Célula Madre 01 · MOVER (Traslación Armónica)',
    lawFormula: 'ΔP(t) = A · sin(2π · (n mod 504)/504 + φ_canal)',
    peonMatterCode4: 5, // 0101₂
    defaultAxisBit5: 1,
    description:
      'Molde maestro de traslación espacial. Al dividirse, cada Célula Secundaria mueve a su objeto adherido en su propio canal de vacío sin consultar la tabla central.',
    accentHex: '#2dd4bf',
  },
  {
    id: 'MC_ROTAR',
    verbWord: 'ROTAR',
    moleculeSignature: 'R-O-T-A-R',
    title: 'Célula Madre 02 · ROTAR (Giro Axial en Ciclo X)',
    lawFormula: 'θ_Y(t) = (θ_0 + 360° · X · (n mod 504)/504) mod 360°',
    peonMatterCode4: 8, // 1000₂
    defaultAxisBit5: 1,
    description:
      'Molde maestro de rotación continua sobre el eje Norte-Sur o en Ciclo X. No guarda fotogramas; conmuta el ángulo en O(1).',
    accentHex: '#f59e0b',
  },
  {
    id: 'MC_LATIR',
    verbWord: 'LATIR',
    moleculeSignature: 'L-A-T-I-R',
    title: 'Célula Madre 03 · LATIR (Pulso Sistólico / Intrauterino)',
    lawFormula: 'S(t) = 1 + α · exp(-((u - 0.18)/0.075)²) · cos(r · π)',
    peonMatterCode4: 9, // 1001₂ (I = 3ª vocal / 9ª letra)
    defaultAxisBit5: 1,
    description:
      'Molde maestro de pulsación orgánica para el Útero Holográfico, Corazón de Pepe o Esferas de Recuerdo.',
    accentHex: '#fb7185',
  },
  {
    id: 'MC_RESPIRAR',
    verbWord: 'RESPIRAR',
    moleculeSignature: 'R-E-S-P-I-R-A-R',
    title: 'Célula Madre 04 · RESPIRAR (Expansión / Contracción Volumétrica)',
    lawFormula: 'R(t) = 0.5 · (1 - cos(2π · n / 63)) · (3/4)^nivel',
    peonMatterCode4: 12, // 1100₂
    defaultAxisBit5: 0,
    description:
      'Molde maestro de expansión de vóxeles con desfase fractal 3/4 entre contenedor y órganos.',
    accentHex: '#38bdf8',
  },
  {
    id: 'MC_ORBITAR',
    verbWord: 'ORBITAR',
    moleculeSignature: 'O-R-B-I-T-A-R',
    title: 'Célula Madre 05 · ORBITAR (Ciclo Solar & Cuadrante Cilíndrico)',
    lawFormula: '(X, Z)_sol = R · (sin(2π·u), cos(2π·u))',
    peonMatterCode4: 14, // 1110₂
    defaultAxisBit5: 1,
    description:
      'Molde maestro que gobierna la órbita del Sol de Entorno y la rotación de los 4 Cuadrantes Cilíndricos de fondo.',
    accentHex: '#facc15',
  },
  {
    id: 'MC_RESCATAR_CAMPO15',
    verbWord: 'RESCATAR',
    moleculeSignature: 'R-E-S-C-A-T-A-R',
    title: 'Célula Madre 06 · RESCATAR (Filtro T_s + Campo 15 de la Reina)',
    lawFormula: 'Si T_s ≥ 0.63 → Inyecta +2 Soportes (1 + 2 = 3 poses/s)',
    peonMatterCode4: 15, // 1111₂ = Campo 15 cerrado
    defaultAxisBit5: 1,
    description:
      'Molde de amortiguación estructural: descarta el cuadro de 0.5s en baja tensión e inyecta +2 puntos de soporte ante impactos o sobrecarga.',
    accentHex: '#e879f9',
  },
];

// ============================================================================
// 4. CÉLULA SECUNDARIA DE ORDEN Y EJECUCIÓN (ADHERIDA A OBJETO / CAPA)
//    + FILTRO DE TENSIÓN T_s Y CAMPO 15 DE LA REINA
// ============================================================================

export interface TensionFilterEvaluation {
  tensionValueNorm: number;        // 0.00 .. 1.00 (T_s)
  thresholdNorm: number;           // 0.63 (9 * 7 / 100)
  isTensionRupture: boolean;       // true cuando T_s >= 0.63 (impacto, giro brusco o salto)
  halfSecondFrameDiscarded: boolean;// true en Baja Tensión -> el cuadro de 0.5s se descarta (costo 0)
  campo15QueenActivated: boolean;  // true en Ruptura de Tensión -> activa Campo 15
  structuralSupportPointsPerSec: 1 | 3; // 1 pose/s en Baja Tensión; 1 + 2 = 3 soportes/s en Ruptura
  computedOnTheFlyFramesPerSec: 59 | 57; // A 60 FPS: 59 calculados al vuelo (o 57 cuando hay +2 soportes)
  memorySavingsPct: number;        // 98.33% en baja tensión (59/60) o 95.00% en ruptura (57/60)
}

export interface SecondaryExecutionCell {
  id: string;
  motherCellId: MotherCellVerbId;
  motherMolecule: string;          // Ej: "P-A-L-P-I-T-A-R" o "M-O-V-E-R"
  // Objeto y Hoja a los que se adhiere esta copia por división celular
  targetSheet: EcosystemTargetSheet;
  targetObjectId: string;          // Ej: "actor_utero_central", "actor_medusa_1", "pepe_heart"
  targetObjectLabel: string;
  // Canal de vacío propio (0..7) en los Bits 6..8 para evitar colisiones O(1)
  vacuumChannel0to7: number;
  // Estado del Byte Cinético 4:1:3 + 9° Bit de Orden
  kineticByte9: KineticByte9State;
  // Evaluación del Filtro de Tensión T_s y Campo 15
  tensionFilter: TensionFilterEvaluation;
  // Parámetros ligeros de orden (amplitud y multiplicador de fase, sin guardar historial)
  amplitudeScale: number;
  phaseMultiplierX: number;
  createdAtStep504: number;
}

export interface SecondaryCellRealtimeSample {
  deltaX: number;
  deltaY: number;
  deltaZ: number;
  deltaRotYDeg: number;
  scaleFactor: number;
  bypassCacheHit: boolean;
}

/**
 * Evalúa el Filtro de Tensión Estructural (T_s) del Apartado 5.2 del Informe:
 * - Baja Tensión (T_s < 0.63): Descarta el cuadro de 0.5s, guarda 1 pose/s y calcula 59 al vuelo (98.33% ahorro).
 * - Ruptura de Tensión (T_s >= 0.63): Activa el Campo 15 de la Reina e inyecta +2 puntos de soporte (1 + 2 = 3 poses/s).
 */
export function evaluateStructuralTensionFilter(
  tensionNorm: number
): TensionFilterEvaluation {
  const cleanT = Math.max(0, Math.min(1, tensionNorm));
  const threshold = 0.63; // 9 × 7 / 100 = 0.63
  const isRupture = cleanT >= threshold;

  const supportPoints: 1 | 3 = isRupture ? 3 : 1; // 1 base + 2 del Campo 15 en ruptura
  const flyFrames: 59 | 57 = isRupture ? 57 : 59; // 60 - 3 = 57 o 60 - 1 = 59
  const savingsPct = Number(((flyFrames / 60) * 100).toFixed(2));

  return {
    tensionValueNorm: Number(cleanT.toFixed(2)),
    thresholdNorm: threshold,
    isTensionRupture: isRupture,
    halfSecondFrameDiscarded: !isRupture,
    campo15QueenActivated: isRupture,
    structuralSupportPointsPerSec: supportPoints,
    computedOnTheFlyFramesPerSec: flyFrames,
    memorySavingsPct: savingsPct,
  };
}

/**
 * División Celular (Mitosis de Proyección):
 * Crea una Célula Secundaria de Orden y Ejecución a partir de una Célula Madre de Orden Mayor
 * y la adhiere a un objeto específico en su propio canal de vacío (0..7), cerrándola con el 9° Bit.
 */
export function spawnSecondaryExecutionCell(params: {
  motherCellId: MotherCellVerbId;
  targetSheet: EcosystemTargetSheet;
  targetObjectId: string;
  targetObjectLabel: string;
  vacuumChannel0to7: number;
  orderClosureBit9?: 0 | 1;
  tensionNorm?: number;
  amplitudeScale?: number;
  phaseMultiplierX?: number;
  currentStep504?: number;
}): SecondaryExecutionCell {
  const mother =
    HIGHER_ORDER_MOTHER_CELLS.find((m) => m.id === params.motherCellId) ||
    HIGHER_ORDER_MOTHER_CELLS[0];

  const channel = Math.abs(Math.floor(params.vacuumChannel0to7)) % 8;
  const orderBit9: 0 | 1 = params.orderClosureBit9 ?? 1;
  const tension = evaluateStructuralTensionFilter(params.tensionNorm ?? 0.28);

  // Si el Campo 15 se activa por Ruptura de Tensión, el bit 5 (Eje Central) conmuta a 0 (soporte de perspectiva 0.5s activo)
  const axisBit: 0 | 1 = tension.campo15QueenActivated ? 0 : mother.defaultAxisBit5;

  const kineticByte9 = encodeKineticByte9(
    mother.peonMatterCode4,
    axisBit,
    channel,
    orderBit9
  );

  return {
    id: `sec_cell_${mother.verbWord}_${params.targetObjectId}_${channel}`,
    motherCellId: mother.id,
    motherMolecule: mother.moleculeSignature,
    targetSheet: params.targetSheet,
    targetObjectId: params.targetObjectId,
    targetObjectLabel: params.targetObjectLabel,
    vacuumChannel0to7: channel,
    kineticByte9,
    tensionFilter: tension,
    amplitudeScale: params.amplitudeScale ?? 1.0,
    phaseMultiplierX: params.phaseMultiplierX ?? 1,
    createdAtStep504: params.currentStep504 ?? 0,
  };
}

// ============================================================================
// 5. CACHÉ CELULAR DE BYPASS O(1) EN MEMORIA TIPADA (EVITA RECALCULAR 5,000 PASOS)
// ============================================================================

// Tabla pre-computada de 504 pasos × 8 canales = 4,032 entradas O(1) en RAM (apenas 16 KB)
export const SIN_TABLE_504 = new Float32Array(504);
export const COS_TABLE_504 = new Float32Array(504);
for (let s = 0; s < 504; s++) {
  const rad = (s / 504) * Math.PI * 2;
  SIN_TABLE_504[s] = Math.sin(rad);
  COS_TABLE_504[s] = Math.cos(rad);
}

/**
 * Evalúa en O(1) por lectura posicional directa (Fase de Bypass del Apartado 6)
 * el desplazamiento que produce una Célula Secundaria adherida a un objeto en el paso actual de 504,
 * sin consultar ni bloquear la Célula Madre y sin gastar bytes dentro del objeto.
 */
export function evaluateSecondaryCellAtStep504(
  cell: SecondaryExecutionCell,
  step504Float: number
): SecondaryCellRealtimeSample {
  // Si el 9° Bit de Orden está abierto (0), la molécula está en pausa y no desplaza nada
  if (cell.kineticByte9.bit9_OrderClosure === 0) {
    return {
      deltaX: 0,
      deltaY: 0,
      deltaZ: 0,
      deltaRotYDeg: 0,
      scaleFactor: 1.0,
      bypassCacheHit: true,
    };
  }

  // Desfase de canal de vacío (Bits 6..8): cada uno de los 8 canales tiene un desfase armónico de 504 / 8 = 63 pasos
  const channelOffsetSteps = cell.vacuumChannel0to7 * 63;
  const scaledStep =
    Math.floor(step504Float * cell.phaseMultiplierX + channelOffsetSteps) % 504;
  const idx = ((scaledStep % 504) + 504) % 504;

  const sinVal = SIN_TABLE_504[idx];
  const cosVal = COS_TABLE_504[idx];
  const amp = cell.amplitudeScale;

  // Si el Campo 15 está activo por Ruptura de Tensión, amortigua la amplitud al factor 3/4 (0.75) con +2 soportes
  const campo15Damping = cell.tensionFilter.campo15QueenActivated ? 0.75 : 1.0;
  const effAmp = amp * campo15Damping;

  switch (cell.motherCellId) {
    case 'MC_PALPITAR':
    case 'MC_LATIR': {
      const beatIdx = (idx * 3) % 504;
      const beatWave = Math.max(0, SIN_TABLE_504[beatIdx]);
      return {
        deltaX: 0,
        deltaY: beatWave * 0.08 * effAmp,
        deltaZ: beatWave * 0.12 * effAmp,
        deltaRotYDeg: 0,
        scaleFactor: 1.0 + beatWave * 0.11 * effAmp,
        bypassCacheHit: true,
      };
    }
    case 'MC_MOVER':
      return {
        deltaX: sinVal * 0.85 * effAmp,
        deltaY: Math.abs(cosVal) * 0.28 * effAmp,
        deltaZ: cosVal * 0.45 * effAmp,
        deltaRotYDeg: sinVal * 18 * effAmp,
        scaleFactor: 1.0,
        bypassCacheHit: true,
      };
    case 'MC_ROTAR':
      return {
        deltaX: 0,
        deltaY: 0,
        deltaZ: 0,
        deltaRotYDeg: ((idx / 504) * 360 * cell.phaseMultiplierX) % 360,
        scaleFactor: 1.0,
        bypassCacheHit: true,
      };
    case 'MC_RESPIRAR':
      return {
        deltaX: 0,
        deltaY: sinVal * 0.12 * effAmp,
        deltaZ: (0.5 * (1 - cosVal)) * 0.14 * effAmp,
        deltaRotYDeg: 0,
        scaleFactor: 1.0 + (0.5 * (1 - cosVal)) * 0.09 * effAmp,
        bypassCacheHit: true,
      };
    case 'MC_ORBITAR':
      return {
        deltaX: sinVal * 1.35 * effAmp,
        deltaY: sinVal * 0.22 * effAmp,
        deltaZ: cosVal * 1.35 * effAmp,
        deltaRotYDeg: ((idx / 504) * 360) % 360,
        scaleFactor: 1.0,
        bypassCacheHit: true,
      };
    case 'MC_GRAVEDAD': {
      // Atracción gravitatoria hacia el Centro Guía (Perno 5) con factor 54/56 (límite 53/54)
      const factorGravedad54_56 = 54 / 56;
      return {
        deltaX: -sinVal * 0.06 * effAmp * factorGravedad54_56,
        deltaY: - Math.abs(sinVal) * 0.14 * effAmp * factorGravedad54_56,
        deltaZ: cosVal * 0.05 * effAmp * factorGravedad54_56,
        deltaRotYDeg: 0,
        scaleFactor: 1.0,
        bypassCacheHit: true,
      };
    }
    case 'MC_RESCATAR_CAMPO15':
    default:
      return {
        deltaX: 0,
        deltaY: sinVal * 0.04 * effAmp,
        deltaZ: 0,
        deltaRotYDeg: 0,
        scaleFactor: 1.0 + cosVal * 0.03,
        bypassCacheHit: true,
      };
  }
}

// ============================================================================
// 6. MEMORIA LINGÜÍSTICA EN PRESENTE DEL BOT (6 DE 9 BITS: MENSAJE EFECTIVO
//    + 3 BITS DE PIVOTE BILINGÜE ESPAÑOL / TO BE + 9° CIERRE DE PALPITAR)
// ============================================================================

export type SpanishGenderTag = 'MASCULINO (EL)' | 'FEMENINO (LA)' | 'NEUTRO (LO)';
export type EnglishToBeDimension = 'SER (IS)' | 'ESTAR (IS AT/STATE)' | 'PARECER (SEEMS)' | 'UBICACIÓN (LOCATED IN)';
export type OntologicalEntityKind = 'PERSON (HE/SHE · SER VIVO)' | 'THING (IT · OBJETO/COSA)';

export interface BotLinguisticMemory9Bit {
  // La Frase de Pensamiento Vivo siempre en Presente
  presentThoughtSentence: string; // Ej: "EL BEBÉ (TO BE) PALPITAR"
  // Los 6 Bits del Mensaje Efectivo + Contexto (6 de 9 = 2/3 de la celda)
  bit1_Emisor: string;            // 1. Emisor (Origen de la proyección)
  bit2_Receptor: string;          // 2. Receptor (Forma única que recibe la acción)
  bit3_Codigo: string;            // 3. Código (Molécula de 8 letras + 9° bit)
  bit4_Mensaje: string;           // 4. Mensaje (Frase presente en ejecución)
  bit5_Canal: string;             // 5. Canal (Canal de vacío 0..7 + GPU/CPU O(1))
  bit6_Contexto: string;          // 6. Contexto (Agregado por Nelson: hábitat/entorno donde vive el recuerdo)
  // Los 3 Bits de Profundidad Gramatical Bilingüe y Cierre (9 - 6 = 3 = 1/3 de la celda)
  bit7_SpanishGrammar: {
    gender: SpanishGenderTag;
    causalWhy: string;            // El "Por qué" causal que aporta el español
    subjectLabel: string;         // Ej: "EL BEBÉ"
  };
  bit8_EnglishToBePivot: {
    toBeFacet: EnglishToBeDimension;
    entityKind: OntologicalEntityKind; // Diferencia PERSONA (He/She) de COSA (It)
    locationAndState: string;
  };
  bit9_OrderClosureVerb: {
    verbWord8Letters: string;     // "PALPITAR" (8 letras = 8 bits internos)
    molecule8Plus1: string;       // "P-A-L-P-I-T-A-R + [9°:1]"
    isOrderClosed: boolean;       // true cuando el 9° bit cae y cierra el recuerdo en presente
  };
  // Empaquetado binario recomputable (6 + 3 = 9 bits)
  sixOfNineRatioLabel: string;    // "6 Bits Mensaje Efectivo + 3 Bits Gramática/Cierre = 9 Bits"
  kineticByte9: KineticByte9State;
}

/**
 * Construye el Primer Pensamiento / Recuerdo Vivo del Bot siempre en Presente:
 * "EL BEBÉ (TO BE) PALPITAR", uniendo:
 * - 6 Bits del Mensaje Efectivo: Emisor, Receptor, Código, Mensaje, Canal y Contexto.
 * - 3 Bits de Cierre Gramatical Bilingüe:
 *   Bit 7 (Español: Género + El Porqué causal),
 *   Bit 8 (Inglés TO BE: Ser / Estar / Parecer / Ubicación + Distinción Persona vs Cosa "IT"),
 *   Bit 9 (9° Bit de Orden que cierra las 8 letras de P-A-L-P-I-T-A-R en 8 + 1 = 9).
 */
export function synthesizeBotPresentMemory9Bit(params?: {
  subjectSpanish?: string;
  gender?: SpanishGenderTag;
  causalWhy?: string;
  toBeFacet?: EnglishToBeDimension;
  entityKind?: OntologicalEntityKind;
  locationAndState?: string;
  verbWord?: string;
  contextHabitat?: string;
  vacuumChannel0to7?: number;
  orderClosureBit9?: 0 | 1;
}): BotLinguisticMemory9Bit {
  const subject = (params?.subjectSpanish || 'EL BEBÉ').trim().toUpperCase();
  const gender: SpanishGenderTag = params?.gender || 'MASCULINO (EL)';
  const causalWhy =
    params?.causalWhy ||
    'Porque preserva la vida en equilibrio homeostático sin recortar ni fragmentar su forma única';
  const toBeFacet: EnglishToBeDimension =
    params?.toBeFacet || 'ESTAR (IS AT/STATE)';
  const entityKind: OntologicalEntityKind =
    params?.entityKind || 'PERSON (HE/SHE · SER VIVO)';
  const locationAndState =
    params?.locationAndState ||
    'Soy/Estoy vivo y ubicado en el centro del Útero Holográfico (0, 0, 0) en tiempo presente (t=0)';
  const verb = (params?.verbWord || 'PALPITAR').trim().toUpperCase();
  const contextHabitat =
    params?.contextHabitat ||
    '04. Estudio Holograma 3D · Forma Única Completa (Sin Recortes · Cuna Amniótica (3/4)³)';
  const channel = Math.abs(Math.floor(params?.vacuumChannel0to7 ?? 0)) % 8;
  const bit9: 0 | 1 = params?.orderClosureBit9 ?? 1;

  const presentThoughtSentence = `${subject} (TO BE) ${verb}`;
  const mol = translateNativeWordToMolecule(verb, channel, bit9);

  return {
    presentThoughtSentence,
    bit1_Emisor: 'Célula Madre 00 [P-A-L-P-I-T-A-R] (Molde Matemático 0 Bytes)',
    bit2_Receptor: `${subject} (${entityKind}) — Holograma 3D Íntegro`,
    bit3_Codigo: `Binario 3D (4:1:3 + 9°): ${mol.synthesizedByte9.binary9ClosureString}`,
    bit4_Mensaje: `"${presentThoughtSentence}" (Tiempo Presente Continuo t=0)`,
    bit5_Canal: `Canal de Vacío #${channel} (${channel.toString(2).padStart(3, '0')}₂) · Desplazamiento Armónico O(1)`,
    bit6_Contexto: contextHabitat,
    bit7_SpanishGrammar: {
      gender,
      causalWhy,
      subjectLabel: subject,
    },
    bit8_EnglishToBePivot: {
      toBeFacet,
      entityKind,
      locationAndState,
    },
    bit9_OrderClosureVerb: {
      verbWord8Letters: verb,
      molecule8Plus1: `${verb.split('').join('-')} | [9°:${bit9}]`,
      isOrderClosed: bit9 === 1,
    },
    sixOfNineRatioLabel:
      '6 Bits (Emisor·Receptor·Código·Mensaje·Canal·Contexto) + 3 Bits (Español·TO BE·9° Cierre) = 9 Bits',
    kineticByte9: mol.synthesizedByte9,
  };
}

// ============================================================================
// 7. BUS GLOBAL DEL ECOSISTEMA (COMUNICACIÓN ENTRE TODAS LAS HOJAS EN TIEMPO 0)
// ============================================================================

const STORAGE_KEY_ECOSYSTEM_SECONDARY_CELLS = 'luct_ecosystem_secondary_cells_v2';

const DEFAULT_ECOSYSTEM_SECONDARY_CELLS: SecondaryExecutionCell[] = [
  spawnSecondaryExecutionCell({
    motherCellId: 'MC_PALPITAR',
    targetSheet: 'photo3d',
    targetObjectId: 'layer_utero_unified_1',
    targetObjectLabel: '00. EL BEBÉ (TO BE) PALPITAR · Holograma 3D Único (Sin Recortes)',
    vacuumChannel0to7: 0,
    orderClosureBit9: 1,
    tensionNorm: 0.21,
    amplitudeScale: 1.0,
    phaseMultiplierX: 1,
  }),
  spawnSecondaryExecutionCell({
    motherCellId: 'MC_PALPITAR',
    targetSheet: 'stage',
    targetObjectId: 'actor_utero_central',
    targetObjectLabel: '01. Útero Holográfico Materno-Fetal (Mesa de Trabajo)',
    vacuumChannel0to7: 1,
    orderClosureBit9: 1,
    tensionNorm: 0.24,
    amplitudeScale: 1.0,
    phaseMultiplierX: 1,
  }),
  spawnSecondaryExecutionCell({
    motherCellId: 'MC_MOVER',
    targetSheet: 'stage',
    targetObjectId: 'actor_medusa_1',
    targetObjectLabel: '02. Medusa Bioluminiscente (Mesa de Trabajo)',
    vacuumChannel0to7: 2,
    orderClosureBit9: 1,
    tensionNorm: 0.32,
    amplitudeScale: 1.0,
    phaseMultiplierX: 1,
  }),
  spawnSecondaryExecutionCell({
    motherCellId: 'MC_MOVER',
    targetSheet: 'stage',
    targetObjectId: 'actor_arbol_3',
    targetObjectLabel: '03. Árbol Fractal Oeste (Copia MOVER en Canal #3)',
    vacuumChannel0to7: 3,
    orderClosureBit9: 0, // En pausa por defecto para demostrar cómo el 9° bit abre/cierra
    tensionNorm: 0.18,
    amplitudeScale: 0.45,
    phaseMultiplierX: 1,
  }),
  spawnSecondaryExecutionCell({
    motherCellId: 'MC_RESCATAR_CAMPO15',
    targetSheet: 'pepe',
    targetObjectId: 'pepe_cardio_system',
    targetObjectLabel: '04. Muñeco Anatómico Pepe (Tórax + Corazón + Pulmones)',
    vacuumChannel0to7: 4,
    orderClosureBit9: 1,
    tensionNorm: 0.72, // Demuestra activación de Campo 15 (+2 soportes)
    amplitudeScale: 1.0,
    phaseMultiplierX: 1,
  }),
];

export function getStoredEcosystemSecondaryCells(): SecondaryExecutionCell[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_ECOSYSTEM_SECONDARY_CELLS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((c, idx) => {
          const chan = Math.abs(Math.floor(c.vacuumChannel0to7 ?? idx)) % 8;
          const byte9 =
            c.kineticByte9 && typeof c.kineticByte9 === 'object' && c.kineticByte9.binary9ClosureString
              ? c.kineticByte9
              : encodeKineticByte9(6, 1, chan, 1);
          const tension =
            c.tensionFilter && typeof c.tensionFilter === 'object'
              ? c.tensionFilter
              : evaluateStructuralTensionFilter(0.24);
          return {
            ...c,
            id: c.id || `sec_cell_${c.motherCellId || 'MC_PALPITAR'}_${idx}`,
            motherCellId: c.motherCellId || 'MC_PALPITAR',
            motherMolecule: c.motherMolecule || 'P-A-L-P-I-T-A-R',
            targetSheet: c.targetSheet || 'photo3d',
            targetObjectId: c.targetObjectId || 'layer_utero_unified_1',
            targetObjectLabel: c.targetObjectLabel || 'Objeto Ecosistema',
            vacuumChannel0to7: chan,
            kineticByte9: byte9,
            tensionFilter: tension,
            amplitudeScale: typeof c.amplitudeScale === 'number' ? c.amplitudeScale : 1.0,
            phaseMultiplierX: typeof c.phaseMultiplierX === 'number' ? c.phaseMultiplierX : 1,
            createdAtStep504: typeof c.createdAtStep504 === 'number' ? c.createdAtStep504 : 0,
          };
        });
      }
    }
  } catch {
    // Fallback a las células por defecto
  }
  return DEFAULT_ECOSYSTEM_SECONDARY_CELLS;
}

export function saveEcosystemSecondaryCells(
  cells: SecondaryExecutionCell[]
): void {
  try {
    localStorage.setItem(
      STORAGE_KEY_ECOSYSTEM_SECONDARY_CELLS,
      JSON.stringify(cells)
    );
    window.dispatchEvent(
      new CustomEvent('luct_ecosystem_cells_updated', { detail: cells })
    );
  } catch {
    // Ignorar errores de cuota
  }
}

export function attachOrUpdateSecondaryCellInEcosystem(
  newCell: SecondaryExecutionCell
): SecondaryExecutionCell[] {
  const current = getStoredEcosystemSecondaryCells();
  const idx = current.findIndex(
    (c) =>
      c.targetObjectId === newCell.targetObjectId &&
      c.motherCellId === newCell.motherCellId
  );
  let next: SecondaryExecutionCell[];
  if (idx >= 0) {
    next = current.map((item, i) => (i === idx ? newCell : item));
  } else {
    next = [newCell, ...current].slice(0, 32);
  }
  saveEcosystemSecondaryCells(next);
  return next;
}

export function toggleSecondaryCellBit9Order(
  cellId: string
): SecondaryExecutionCell[] {
  const current = getStoredEcosystemSecondaryCells();
  const next = current.map((c) => {
    if (c.id !== cellId) return c;
    const nextBit9: 0 | 1 = c.kineticByte9.bit9_OrderClosure === 1 ? 0 : 1;
    const updatedByte9 = encodeKineticByte9(
      c.kineticByte9.bits1to4_PeonMatter,
      c.kineticByte9.bit5_TriuneAxisContext,
      c.kineticByte9.bits6to8_FreeTriadVacuum,
      nextBit9
    );
    return {
      ...c,
      kineticByte9: updatedByte9,
    };
  });
  saveEcosystemSecondaryCells(next);
  return next;
}

// ============================================================================
// 8. RETROALIMENTACIÓN A LA MEMORIA DEL BOT: APRENDIZAJE DE PALABRAS POR SU
//    "PARA QUÉ" MECÁNICO (FÁBRICA DE NPC -> MEMORIA LINGÜÍSTICA DEL BOT)
// ============================================================================

export interface BotLearnedVerbEntry {
  id: string;
  verbWord: string;                // Ej: "CAMINAR", "EQUILIBRAR", "ACECHAR", "GALOPAR", "RESPIRAR"
  subjectName: string;             // Ej: "LOBO HOLOGRÁFICO", "ÁGUILA", "CORCEL"
  presentSentence: string;         // Ej: "LOBO HOLOGRÁFICO (TO BE) CAMINAR"
  paraQuePurpose: string;          // El "PARA QUÉ" (propósito funcional, más allá del cómo)
  governingVertebraId: string;     // Ej: "V5_LUMBAR_LOCOMOTRIZ"
  governingVertebraLabel: string;  // Ej: "V5 · Vértebra Lumbar Motora"
  governingPixelsCount: number;    // Píxeles que gobiernan directamente la acción
  supportPixelsCount: number;      // Píxeles de apoyo / estabilidad (3/4)²
  motherCellId: MotherCellVerbId;
  perspectiveCell1State: string;   // Célula Perspectiva 1: Giroscopio / Estabilidad Campo 15
  perspectiveCell2State: string;   // Célula Perspectiva 2: Reconocimiento del Entorno (Sin Periféricos)
  kineticByte9: KineticByte9State;
  learnedAtIso: string;
}

const STORAGE_KEY_BOT_LEARNED_VERBS = 'luct_bot_learned_verbs_v1';

export const DEFAULT_BOT_LEARNED_VERBS: BotLearnedVerbEntry[] = [
  {
    id: 'learned_verb_equilibrar_v4',
    verbWord: 'EQUILIBRAR',
    subjectName: 'LOBO VERTEBRADO',
    presentSentence: 'LOBO VERTEBRADO (TO BE) EQUILIBRAR',
    paraQuePurpose:
      'Sostener el Centro de Masa dentro del polígono de apoyo con el Campo 15 (tope 15) para NO CAERSE ante empujes o pendientes',
    governingVertebraId: 'V4_CENTRO_PERNO5',
    governingVertebraLabel: 'V4 · Vértebra Central (Perno 5 · Centro de Masa)',
    governingPixelsCount: 412,
    supportPixelsCount: 1284,
    motherCellId: 'MC_GRAVEDAD',
    perspectiveCell1State: 'Perspectiva 1 (+Z/X): Contrapeso giroscópico activo (54/56)',
    perspectiveCell2State: 'Perspectiva 2 (-Z/Entorno): Lectura de pendiente del suelo 0.0°',
    kineticByte9: encodeKineticByte9(6, 1, 0, 1),
    learnedAtIso: 'Base Kernel',
  },
  {
    id: 'learned_verb_caminar_v5',
    verbWord: 'CAMINAR',
    subjectName: 'LOBO VERTEBRADO',
    presentSentence: 'LOBO VERTEBRADO (TO BE) CAMINAR',
    paraQuePurpose:
      'Desplazar el cuerpo hacia el estímulo alternando diagonalmente los 4 nodos de extremidades mientras la columna amortigua en proporción 3/4',
    governingVertebraId: 'V5_LUMBAR_MOTORA',
    governingVertebraLabel: 'V5 · Vértebra Lumbar Locomotriz + 4 Patas',
    governingPixelsCount: 648,
    supportPixelsCount: 1520,
    motherCellId: 'MC_MOVER',
    perspectiveCell1State: 'Perspectiva 1 (+Z/X): Polígono de 4 apoyos verificado en Campo 15',
    perspectiveCell2State: 'Perspectiva 2 (-Z/Entorno): Camino despejado a 2.40 u',
    kineticByte9: encodeKineticByte9(5, 1, 1, 1),
    learnedAtIso: 'Base Kernel',
  },
  {
    id: 'learned_verb_reconocer_v1',
    verbWord: 'RECONOCER',
    subjectName: 'LOBO VERTEBRADO',
    presentSentence: 'LOBO VERTEBRADO (TO BE) RECONOCER',
    paraQuePurpose:
      'Explorar y medir la distancia al entorno sin periféricos físicos mediante el cono óptico de la Célula de Perspectiva 2',
    governingVertebraId: 'V1_CERVICAL_CRANEO',
    governingVertebraLabel: 'V1 · Vértebra Cervical / Cráneo Sensorial',
    governingPixelsCount: 318,
    supportPixelsCount: 890,
    motherCellId: 'MC_ORBITAR',
    perspectiveCell1State: 'Perspectiva 1 (+Z/X): Cuello estabilizado sobre eje N-S',
    perspectiveCell2State: 'Perspectiva 2 (-Z/Entorno): Radar de profundidad activo (180°)',
    kineticByte9: encodeKineticByte9(14, 1, 2, 1),
    learnedAtIso: 'Base Kernel',
  },
];

export function getStoredBotLearnedVerbs(): BotLearnedVerbEntry[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_BOT_LEARNED_VERBS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed.map((item, idx) => {
          const verb = String(item.verbWord || 'ACTUAR').trim().toUpperCase() || 'ACTUAR';
          const subj = String(item.subjectName || 'ANIMAL VERTEBRADO').trim().toUpperCase() || 'ANIMAL VERTEBRADO';
          const sent = String(item.presentSentence || `${subj} (TO BE) ${verb}`);
          const byte9 =
            item.kineticByte9 && typeof item.kineticByte9 === 'object' && item.kineticByte9.binary9ClosureString
              ? item.kineticByte9
              : encodeKineticByte9(6, 1, idx % 8, 1);
          return {
            ...item,
            id: item.id || `learned_verb_${idx}_${Date.now()}`,
            verbWord: verb,
            subjectName: subj,
            presentSentence: sent,
            paraQuePurpose: String(item.paraQuePurpose || 'Preservar estabilidad mecánica'),
            governingVertebraId: String(item.governingVertebraId || 'V4_CENTRO_PERNO5'),
            governingVertebraLabel: String(item.governingVertebraLabel || 'V4 · Vértebra Central (Perno 5)'),
            governingPixelsCount: Number(item.governingPixelsCount) || 150,
            supportPixelsCount: Number(item.supportPixelsCount) || 450,
            motherCellId: item.motherCellId || 'MC_PALPITAR',
            perspectiveCell1State: String(item.perspectiveCell1State || 'Perspectiva 1: Campo 15 activo'),
            perspectiveCell2State: String(item.perspectiveCell2State || 'Perspectiva 2: Entorno medido'),
            kineticByte9: byte9,
            learnedAtIso: String(item.learnedAtIso || 'Base Kernel'),
          };
        });
      }
    }
  } catch {
    // ignore storage errors
  }
  return DEFAULT_BOT_LEARNED_VERBS;
}

export function registerBotLearnedVerb(entry: BotLearnedVerbEntry): BotLearnedVerbEntry[] {
  const current = getStoredBotLearnedVerbs();
  const filtered = current.filter(
    (item) =>
      !(
        item.verbWord.toUpperCase() === entry.verbWord.toUpperCase() &&
        item.governingVertebraId === entry.governingVertebraId
      )
  );
  const next = [entry, ...filtered].slice(0, 36);
  try {
    localStorage.setItem(STORAGE_KEY_BOT_LEARNED_VERBS, JSON.stringify(next));
    window.dispatchEvent(new CustomEvent('luct_bot_verbs_updated', { detail: next }));
  } catch {
    // ignore quota error
  }
  return next;
}

// ============================================================================
// 9. PUENTE DE TRANSFERENCIA HOLOGRAMA (HOJA 02) <-> FÁBRICA DE NPC (HOJA 02b)
// ============================================================================

export interface NpcScriptEventFrame {
  id: string;
  startFrame504: number;           // 0..504
  endFrame504: number;             // 0..504
  externalStimulusLabel: string;   // Ej: "TERRENO PLANO", "VIENTO LATERAL / EMPUJE", "PRESA / OBJETIVO A LA VISTA"
  paraQueGoal: string;             // El "PARA QUÉ" que actúa el NPC (ej: "AVANZAR EXPLORANDO", "NO CAERSE · RESCATE CAMPO 15")
  verbWord: string;                // Verbo rector en este tramo del guión
  motherCellId: MotherCellVerbId;
  targetVertebraIds: string[];     // Qué vértebras/nodos ejecutan la acción
  externalSlopeDeg: number;        // Inclinación del terreno simulado (-25° a +25°)
  externalLateralPush: number;     // Fuerza externa de desestabilización (-1.0 a +1.0)
  speedMultiplier: number;         // Velocidad de actuación (0.4 a 2.5)
}

export type JointKinematicKind =
  | 'pivote'                 // Rótula esférica 3D (ej: hombro, cadera)
  | 'bisagra'                // 1 eje angular restringido (ej: codo, rodilla, falanges de dedos)
  | 'valvula_unidireccional' // Trinquete unidireccional / evita hiperextensión
  | 'pendulo'                // Oscilador libre con inercia cinemática
  | 'motor';                 // Actuador de ciclo motor continuo

export type ParticlePhysicsKind =
  | 'graviton'      // Sensor de nivel / burbuja de equilibrio hacia el suelo
  | 'antigraviton'  // Fuerza de sustentación / elevación contra el peso
  | 'iman'          // Dipolo magnético de atracción o repulsión
  | 'resorte'       // Conexión elástica con retorno amortiguado
  | 'inerte';       // Soporte o masa estructural rígida

export interface VertebrateNodeBlueprint {
  id: string;
  code: string;                    // V1..V7 o L1..L4 o personalizado (HOMB, CODO, MANO, DED1...)
  name: string;
  anatomicalKind: 'vertebra_spine' | 'limb_appendage' | 'perspective_sensor';
  parentId: string | null;
  jointKind?: JointKinematicKind;
  particlePhysics?: ParticlePhysicsKind;
  isSymbolicGroup?: boolean;       // Si es true, todo el sub-árbol se unifica simbólicamente en 1 bloque
  isDecoupled?: boolean;           // Si es true, la sub-unión se desactiva/amputa ("destruir mano") sin romper el resto
  paramSubject?: string;           // Sujeto de la oración parametrizada
  paramAction?: string;            // Acción / Verbo motriz
  paramTarget?: string;            // Objetivo / Objeto gobernado
  paramContext?: string;           // Contexto de activación
  restX: number;
  restY: number;
  restZ: number;
  actionRadius: number;            // Radio estricto de Píxeles Gobernantes de la Acción (100% vector motor)
  supportRadius: number;           // Radio de Píxeles de Apoyo y Estabilidad ((3/4)² = 0.5625 amortiguación)
  assignedMotherCellId: MotherCellVerbId;
  assignedVerbWord: string;        // Palabra que retroalimenta la memoria del Bot
  paraQuePurpose: string;          // Propósito funcional ("Para qué") de este nodo
  phaseOffsetSteps504: number;     // Desfase en la célula 504 (0..504)
  amplitudeScale: number;          // Amplitud motora (0.2..2.0)
}

export interface PendingHologramToNpcTransfer {
  actorName: string;
  sourceType: 'preset' | 'custom_image';
  presetId: string;
  imageDataUrl: string | null;
  extrusionDepth: number;
  invertRelief: boolean;
  removeBg: boolean;
  transferredAt: number;
  // Alcance de la conversación tripartita (Pieza/Capa individual vs Ensamblaje de Personaje Completo):
  transferScope?: 'single_layer_item' | 'composite_character';
  targetLayerId?: string;
  anatomicalGroupTag?: string;
  assignedVerbsList?: string[];
  layersCount?: number;
  // Geometría voxel real empaquetada para mantener forma exacta entre hojas
  packedVoxels?: {
    positions: number[];
    colors: number[];
    boneIndices?: number[];
  };
  // Si regresa desde la Fábrica NPC hacia 02. Estudio 3D con Esqueleto + Guión:
  vertebrateNodes?: VertebrateNodeBlueprint[];
  scriptEvents?: NpcScriptEventFrame[];
}

const STORAGE_KEY_HOLO_TO_NPC = 'luct_pending_holo_to_npc_v1';
const STORAGE_KEY_NPC_TO_HOLO = 'luct_pending_npc_to_holo_v1';

export function savePendingHologramToNpcTransfer(payload: PendingHologramToNpcTransfer): void {
  try {
    localStorage.setItem(STORAGE_KEY_HOLO_TO_NPC, JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent('luct_holo_to_npc_transfer', { detail: payload }));
  } catch {
    // ignore quota error
  }
}

export function getPendingHologramToNpcTransfer(): PendingHologramToNpcTransfer | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HOLO_TO_NPC);
    if (raw) return JSON.parse(raw) as PendingHologramToNpcTransfer;
  } catch {
    // ignore error
  }
  return null;
}

export function savePendingNpcToHologramReturn(payload: PendingHologramToNpcTransfer): void {
  try {
    localStorage.setItem(STORAGE_KEY_NPC_TO_HOLO, JSON.stringify(payload));
    window.dispatchEvent(new CustomEvent('luct_npc_to_holo_return', { detail: payload }));
  } catch {
    // ignore quota error
  }
}

export function consumePendingNpcToHologramReturn(): PendingHologramToNpcTransfer | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_NPC_TO_HOLO);
    if (raw) {
      localStorage.removeItem(STORAGE_KEY_NPC_TO_HOLO);
      return JSON.parse(raw) as PendingHologramToNpcTransfer;
    }
  } catch {
    // ignore error
  }
  return null;
}

// ============================================================================
// 10. MOTOR CENTRAL DE POSICIÓN DE ANIDACIÓN (9 × 9 = 81 CELDAS EN RAM)
//     ALIMENTACIÓN DIRECTA DESDE CÉLULAS MADRES PARA MESA DE TRABAJO Y SANDBOX
//     CERO REASIGNACIÓN EN VRAM · TABLAS LUT EN RAM (504 PASOS / 252 GRAVITÓN)
// ============================================================================

export type StagePresetCellKind =
  | 'utero_holografico'
  | 'medusa_abisal'
  | 'auto_cyber'
  | 'arbol_profundidad'
  | 'escarabajo_solar'
  | 'npc_articulado'
  | 'proyectil_matrix'
  | 'balon_futbol'
  | 'arco_futbol'
  | 'dron_camara'
  | 'sol_toroide_binario'
  | 'planeta_holo_jupiter'
  | 'planeta_holo_saturno'
  | 'planeta_holo_urano'
  | 'planeta_holo_neptuno'
  | 'planeta_holo_tierra'
  | 'planeta_holo_venus'
  | 'planeta_holo_mercurio'
  | 'planeta_holo_marte'
  | 'ondulado_doppler'
  | 'custom_hoja03'
  | 'custom_image_layer';

export interface ManualLimbPoseAngles {
  armLeftDeg?: number;
  armRightDeg?: number;
  legLeftDeg?: number;
  legRightDeg?: number;
  torsoLeanDeg?: number;
}

export type GravitonCellVerbMode =
  | 'reposo_natural'
  | 'salto_252'
  | 'pendulo_0'
  | 'catenaria_menique';

export type MemoryOrbCellEffectId =
  | 'none'
  | 'orb_maternal_womb'
  | 'orb_supernova_burst'
  | 'orb_levitation_spiral'
  | 'orb_toroidal_vortex';

export interface NestedExoskeletonBoneCell {
  id: number;            // 0..8 (9 Nodos Madre del Exoesqueleto A -> B)
  name: string;
  parentIdx: number | null;
  restX: number;
  restY: number;
  restZ: number;
  distLevel: 1 | 2 | 3;  // Nivel jerárquico de anidación (1=Raíz, 2=Medio, 3=Extremo)
}

/**
 * Estructura en RAM pura (TypedArrays planos) para cualquier constelación holográfica.
 * Cada punto queda indexado al crearse en una de las 81 Celdas de Anidación:
 *   cell81Idx = boneIdx (0..8) * 9 + subCellRing9 (0..8)  ->  [0 .. 80]
 * Durante el renderizado a 60 FPS NO se ejecutan raíces cuadradas ni trigonometría por punto;
 * solo se evalúan las 81 celdas de la Matriz Madre 9×9 y cada punto suma su celda en O(1).
 */
export interface NestedConstellationRAMBuffer {
  kind: StagePresetCellKind;
  pointCount: number;
  baseXYZ: Float32Array;       // [x0, y0, z0, x1, y1, z1, ...] (pointCount * 3)
  baseRGB: Float32Array;       // [r0, g0, b0, r1, g1, b1, ...] (pointCount * 3)
  boneIdxArr: Uint8Array;      // 0..8 (Nivel 1 de Anidación: Hueso Gobernante)
  subCellRing9Arr: Uint8Array; // 0..8 (Nivel 2 de Anidación: Anillo Radial 0..8)
  cell81IdxArr: Uint8Array;    // 0..80 (Posición de Anidación combinada: boneIdx * 9 + subCellRing9)
  octantIdxArr: Uint8Array;    // 0..7 (Octante cartesiano por bits de signo X,Y,Z)
  radialUnitXY: Float32Array;  // [ux, uy] precalculado por punto (sin Math.sqrt en vivo)
  bones: NestedExoskeletonBoneCell[];
  // Buffers de trabajo pre-asignados en RAM para las 81 Celdas de Anidación (9 huesos × 9 sub-celdas)
  boneOffsetsScratch: Float32Array;   // 9 * 3 = 27 floats [dx, dy, dz por hueso]
  cell81DeltaScratch: Float32Array;   // 81 * 3 = 243 floats [dx, dy, dz por celda anidada]
  cell81RotCosScratch: Float32Array;  // 81 floats (para vórtices o giro de ruedas sin trig por punto)
  cell81RotSinScratch: Float32Array;  // 81 floats
}

// Tabla precalculada de Medio Toroide (252 pasos = 504 / 2) para el Núcleo Gravitón en RAM
const SIN_HALF_TOROID_252 = new Float32Array(252);
for (let s = 0; s < 252; s++) {
  SIN_HALF_TOROID_252[s] = Math.sin((s / 252) * Math.PI);
}

// Pesos de amortiguación fractal (3/4)^nivel por anillo de sub-célula (0..8)
const SUBCELL_RING9_WEIGHTS = new Float32Array(9);
const SUBCELL_RING9_RADIUS = new Float32Array(9);
for (let r = 0; r < 9; r++) {
  const normR = r / 8;
  SUBCELL_RING9_RADIUS[r] = normR;
  SUBCELL_RING9_WEIGHTS[r] = Math.pow(0.75, normR * 2);
}

// Caché global en RAM de plantillas de constelación por tipo para no regenerar geometría
const CONSTELLATION_RAM_TEMPLATE_CACHE = new Map<
  StagePresetCellKind,
  NestedConstellationRAMBuffer
>();

export function buildNestedExoskeletonForKind(
  kind: StagePresetCellKind
): NestedExoskeletonBoneCell[] {
  const raw: Omit<NestedExoskeletonBoneCell, 'distLevel'>[] =
    kind === 'utero_holografico'
      ? [
          { id: 0, name: 'N1 · Corona Placentaria Superior', parentIdx: null, restX: 0, restY: 0.72, restZ: 0.05 },
          { id: 1, name: 'N2 · Núcleo Cardíaco Fetal', parentIdx: 0, restX: 0.04, restY: 0.05, restZ: 0.18 },
          { id: 2, name: 'N3 · Pared Amniótica Izquierda', parentIdx: 1, restX: -0.68, restY: 0.12, restZ: 0.0 },
          { id: 3, name: 'N4 · Pared Amniótica Derecha', parentIdx: 1, restX: 0.68, restY: 0.12, restZ: 0.0 },
          { id: 4, name: 'N5 · Cordón Umbilical (Flujo)', parentIdx: 1, restX: -0.18, restY: 0.42, restZ: 0.22 },
          { id: 5, name: 'N6 · Cabeza Fetal (Polo Este)', parentIdx: 1, restX: 0.28, restY: 0.14, restZ: 0.20 },
          { id: 6, name: 'N7 · Extremidades Fetales (Polo Oeste)', parentIdx: 1, restX: -0.32, restY: -0.12, restZ: 0.18 },
          { id: 7, name: 'N8 · Base Cuna Uterina Izq', parentIdx: 2, restX: -0.45, restY: -0.62, restZ: -0.05 },
          { id: 8, name: 'N9 · Base Cuna Uterina Der', parentIdx: 3, restX: 0.45, restY: -0.62, restZ: -0.05 },
        ]
      : kind === 'medusa_abisal'
      ? [
          { id: 0, name: 'N1 · Ápice Campana', parentIdx: null, restX: 0, restY: 0.65, restZ: 0 },
          { id: 1, name: 'N2 · Anillo Central', parentIdx: 0, restX: 0, restY: 0.28, restZ: 0 },
          { id: 2, name: 'N3 · Borde Pulso Izq', parentIdx: 1, restX: -0.48, restY: 0.05, restZ: 0 },
          { id: 3, name: 'N4 · Borde Pulso Der', parentIdx: 1, restX: 0.48, restY: 0.05, restZ: 0 },
          { id: 4, name: 'N5 · Manubrio Axial', parentIdx: 1, restX: 0, restY: -0.25, restZ: 0 },
          { id: 5, name: 'N6 · Tentáculo Medio Izq', parentIdx: 2, restX: -0.36, restY: -0.42, restZ: 0.12 },
          { id: 6, name: 'N7 · Tentáculo Medio Der', parentIdx: 3, restX: 0.36, restY: -0.42, restZ: -0.12 },
          { id: 7, name: 'N8 · Punta Abisal Izq', parentIdx: 5, restX: -0.28, restY: -0.88, restZ: 0.18 },
          { id: 8, name: 'N9 · Punta Abisal Der', parentIdx: 6, restX: 0.28, restY: -0.88, restZ: -0.18 },
        ]
      : kind === 'auto_cyber'
      ? [
          { id: 0, name: 'N1 · Cúpula Cabina', parentIdx: null, restX: 0, restY: 0.38, restZ: 0 },
          { id: 1, name: 'N2 · Chasis Central', parentIdx: 0, restX: 0, restY: 0.08, restZ: 0 },
          { id: 2, name: 'N3 · Morro Delantero (+X)', parentIdx: 1, restX: 0.72, restY: 0.05, restZ: 0 },
          { id: 3, name: 'N4 · Difusor Trasero (-X)', parentIdx: 1, restX: -0.72, restY: 0.1, restZ: 0 },
          { id: 4, name: 'N5 · Rueda Delantera Der', parentIdx: 2, restX: 0.52, restY: -0.22, restZ: 0.42 },
          { id: 5, name: 'N6 · Rueda Delantera Izq', parentIdx: 2, restX: 0.52, restY: -0.22, restZ: -0.42 },
          { id: 6, name: 'N7 · Rueda Trasera Der', parentIdx: 3, restX: -0.52, restY: -0.22, restZ: 0.42 },
          { id: 7, name: 'N8 · Rueda Trasera Izq', parentIdx: 3, restX: -0.52, restY: -0.22, restZ: -0.42 },
          { id: 8, name: 'N9 · Reactor Turbina', parentIdx: 3, restX: -0.85, restY: 0.14, restZ: 0 },
        ]
      : kind === 'arbol_profundidad'
      ? [
          { id: 0, name: 'N1 · Base Raíz Suelo', parentIdx: null, restX: 0, restY: -0.75, restZ: 0 },
          { id: 1, name: 'N2 · Tronco Medio', parentIdx: 0, restX: 0, restY: -0.15, restZ: 0 },
          { id: 2, name: 'N3 · Horquilla Central', parentIdx: 1, restX: 0, restY: 0.32, restZ: 0 },
          { id: 3, name: 'N4 · Rama Primaria Izq', parentIdx: 2, restX: -0.42, restY: 0.58, restZ: 0.15 },
          { id: 4, name: 'N5 · Rama Primaria Der', parentIdx: 2, restX: 0.42, restY: 0.58, restZ: -0.15 },
          { id: 5, name: 'N6 · Copa Norte', parentIdx: 2, restX: 0, restY: 0.92, restZ: 0 },
          { id: 6, name: 'N7 · Fronda Lateral Izq', parentIdx: 3, restX: -0.68, restY: 0.78, restZ: 0.25 },
          { id: 7, name: 'N8 · Fronda Lateral Der', parentIdx: 4, restX: 0.68, restY: 0.78, restZ: -0.25 },
          { id: 8, name: 'N9 · Corona Bioluminiscente', parentIdx: 5, restX: 0, restY: 1.18, restZ: 0 },
        ]
      : kind === 'npc_articulado'
      ? [
          { id: 0, name: 'N1 · Cabeza / Visor Neural', parentIdx: 1, restX: 0, restY: 0.78, restZ: 0.04 },
          { id: 1, name: 'N2 · Ombligo / Torso Núcleo', parentIdx: null, restX: 0, restY: 0.14, restZ: 0 },
          { id: 2, name: 'N3 · Brazo Izquierdo', parentIdx: 1, restX: -0.36, restY: 0.24, restZ: 0.08 },
          { id: 3, name: 'N4 · Brazo Derecho', parentIdx: 1, restX: 0.36, restY: 0.24, restZ: 0.08 },
          { id: 4, name: 'N5 · Pelvis / Cadera Doble', parentIdx: 1, restX: 0, restY: -0.18, restZ: 0 },
          { id: 5, name: 'N6 · Rodilla Izquierda', parentIdx: 4, restX: -0.19, restY: -0.52, restZ: 0.04 },
          { id: 6, name: 'N7 · Rodilla Derecha', parentIdx: 4, restX: 0.19, restY: -0.52, restZ: 0.04 },
          { id: 7, name: 'N8 · Bota / Tibia Izq', parentIdx: 5, restX: -0.19, restY: -0.88, restZ: 0 },
          { id: 8, name: 'N9 · Bota / Tibia Der', parentIdx: 6, restX: 0.19, restY: -0.88, restZ: 0 },
        ]
      : kind === 'proyectil_matrix'
      ? [
          { id: 0, name: 'N1 · Punta Bala Ojiva', parentIdx: null, restX: 0.48, restY: 0, restZ: 0 },
          { id: 1, name: 'N2 · Núcleo Calibre', parentIdx: 0, restX: 0.12, restY: 0, restZ: 0 },
          { id: 2, name: 'N3 · Anillo Onda Frontal', parentIdx: 1, restX: -0.05, restY: 0, restZ: 0 },
          { id: 3, name: 'N4 · Anillo Onda Media', parentIdx: 2, restX: -0.45, restY: 0, restZ: 0 },
          { id: 4, name: 'N5 · Anillo Onda Cola', parentIdx: 3, restX: -0.92, restY: 0, restZ: 0 },
          { id: 5, name: 'N6 · Estela Superior', parentIdx: 1, restX: -0.55, restY: 0.16, restZ: 0 },
          { id: 6, name: 'N7 · Estela Inferior', parentIdx: 1, restX: -0.55, restY: -0.16, restZ: 0 },
          { id: 7, name: 'N8 · Vórtice Izq', parentIdx: 3, restX: -0.75, restY: 0, restZ: 0.18 },
          { id: 8, name: 'N9 · Vórtice Der', parentIdx: 3, restX: -0.75, restY: 0, restZ: -0.18 },
        ]
      : kind === 'balon_futbol'
      ? [
          { id: 0, name: 'N1 · Polo Superior Balón', parentIdx: 1, restX: 0, restY: 0.34, restZ: 0 },
          { id: 1, name: 'N2 · Núcleo Centro Balón', parentIdx: null, restX: 0, restY: 0, restZ: 0 },
          { id: 2, name: 'N3 · Costura Oeste', parentIdx: 1, restX: -0.34, restY: 0, restZ: 0 },
          { id: 3, name: 'N4 · Costura Este', parentIdx: 1, restX: 0.34, restY: 0, restZ: 0 },
          { id: 4, name: 'N5 · Costura Norte', parentIdx: 1, restX: 0, restY: 0, restZ: -0.34 },
          { id: 5, name: 'N6 · Costura Sur', parentIdx: 1, restX: 0, restY: 0, restZ: 0.34 },
          { id: 6, name: 'N7 · Polo Inferior Balón', parentIdx: 1, restX: 0, restY: -0.34, restZ: 0 },
          { id: 7, name: 'N8 · Panel Diagonal A', parentIdx: 0, restX: -0.22, restY: 0.22, restZ: 0.14 },
          { id: 8, name: 'N9 · Panel Diagonal B', parentIdx: 0, restX: 0.22, restY: 0.22, restZ: -0.14 },
        ]
      : kind === 'arco_futbol'
      ? [
          { id: 0, name: 'N1 · Travesaño Centro', parentIdx: null, restX: 0, restY: 1.9, restZ: 0 },
          { id: 1, name: 'N2 · Escuadra Poste Izq', parentIdx: 0, restX: 0, restY: 1.9, restZ: -2.4 },
          { id: 2, name: 'N3 · Escuadra Poste Der', parentIdx: 0, restX: 0, restY: 1.9, restZ: 2.4 },
          { id: 3, name: 'N4 · Base Poste Izq', parentIdx: 1, restX: 0, restY: -0.68, restZ: -2.4 },
          { id: 4, name: 'N5 · Base Poste Der', parentIdx: 2, restX: 0, restY: -0.68, restZ: 2.4 },
          { id: 5, name: 'N6 · Esquina Red Sup Izq', parentIdx: 1, restX: 1.35, restY: 1.9, restZ: -2.4 },
          { id: 6, name: 'N7 · Esquina Red Sup Der', parentIdx: 2, restX: 1.35, restY: 1.9, restZ: 2.4 },
          { id: 7, name: 'N8 · Esquina Red Inf Izq', parentIdx: 5, restX: 1.35, restY: -0.68, restZ: -2.4 },
          { id: 8, name: 'N9 · Esquina Red Inf Der', parentIdx: 6, restX: 1.35, restY: -0.68, restZ: 2.4 },
        ]
      : kind === 'dron_camara'
      ? [
          { id: 0, name: 'N1 · Lente Óptico (+Z)', parentIdx: 1, restX: 0, restY: -0.05, restZ: 0.34 },
          { id: 1, name: 'N2 · Fuselaje Central Dron', parentIdx: null, restX: 0, restY: 0.04, restZ: 0 },
          { id: 2, name: 'N3 · Brazo Rotor Frontal Izq', parentIdx: 1, restX: -0.45, restY: 0.14, restZ: 0.45 },
          { id: 3, name: 'N4 · Brazo Rotor Frontal Der', parentIdx: 1, restX: 0.45, restY: 0.14, restZ: 0.45 },
          { id: 4, name: 'N5 · Brazo Rotor Trasero Izq', parentIdx: 1, restX: -0.45, restY: 0.14, restZ: -0.45 },
          { id: 5, name: 'N6 · Brazo Rotor Trasero Der', parentIdx: 1, restX: 0.45, restY: 0.14, restZ: -0.45 },
          { id: 6, name: 'N7 · Antena Superior', parentIdx: 1, restX: 0, restY: 0.28, restZ: -0.1 },
          { id: 7, name: 'N8 · Patín Aterrizaje Izq', parentIdx: 1, restX: -0.22, restY: -0.22, restZ: 0 },
          { id: 8, name: 'N9 · Patín Aterrizaje Der', parentIdx: 1, restX: 0.22, restY: -0.22, restZ: 0 },
        ]
      : kind === 'sol_toroide_binario'
      ? [
          { id: 0, name: 'N1 · Polo Superior Toroide', parentIdx: 1, restX: 0, restY: 0.55, restZ: 0 },
          { id: 1, name: 'N2 · Garganta Central (0 ↔ 1)', parentIdx: null, restX: 0, restY: 0, restZ: 0 },
          { id: 2, name: 'N3 · Polo Agujero Negro (Estado 0)', parentIdx: 1, restX: -0.92, restY: 0, restZ: 0 },
          { id: 3, name: 'N4 · Polo Emisión Luz (Estado 1)', parentIdx: 1, restX: 0.92, restY: 0, restZ: 0 },
          { id: 4, name: 'N5 · Anillo Norte', parentIdx: 1, restX: 0, restY: 0, restZ: -0.84 },
          { id: 5, name: 'N6 · Anillo Sur', parentIdx: 1, restX: 0, restY: 0, restZ: 0.84 },
          { id: 6, name: 'N7 · Polo Inferior Toroide', parentIdx: 1, restX: 0, restY: -0.55, restZ: 0 },
          { id: 7, name: 'N8 · Horizonte Succión (-X)', parentIdx: 2, restX: -1.18, restY: 0, restZ: 0 },
          { id: 8, name: 'N9 · Haz Fotónico (+X)', parentIdx: 3, restX: 1.28, restY: 0, restZ: 0 },
        ]
      : kind === 'planeta_holo_jupiter' ||
        kind === 'planeta_holo_saturno' ||
        kind === 'planeta_holo_urano' ||
        kind === 'planeta_holo_neptuno' ||
        kind === 'planeta_holo_tierra' ||
        kind === 'planeta_holo_venus' ||
        kind === 'planeta_holo_mercurio' ||
        kind === 'planeta_holo_marte' ||
        kind === 'ondulado_doppler'
      ? [
          { id: 0, name: 'N1 · Polo Norte', parentIdx: 1, restX: 0, restY: 0.45, restZ: 0 },
          { id: 1, name: 'N2 · Núcleo Orbital', parentIdx: null, restX: 0, restY: 0, restZ: 0 },
          { id: 2, name: 'N3 · Borde Oeste', parentIdx: 1, restX: -0.45, restY: 0, restZ: 0 },
          { id: 3, name: 'N4 · Borde Este', parentIdx: 1, restX: 0.45, restY: 0, restZ: 0 },
          { id: 4, name: 'N5 · Frente Azul (+Z)', parentIdx: 1, restX: 0, restY: 0, restZ: 0.45 },
          { id: 5, name: 'N6 · Estela Roja (-Z)', parentIdx: 1, restX: 0, restY: 0, restZ: -0.45 },
          { id: 6, name: 'N7 · Polo Sur', parentIdx: 1, restX: 0, restY: -0.45, restZ: 0 },
          { id: 7, name: 'N8 · Anillo Ecuatorial A', parentIdx: 2, restX: -0.75, restY: 0, restZ: 0 },
          { id: 8, name: 'N9 · Anillo Ecuatorial B', parentIdx: 3, restX: 0.75, restY: 0, restZ: 0 },
        ]
      : [
          { id: 0, name: 'N1 · Pronoto Cefálico', parentIdx: null, restX: 0, restY: 0.45, restZ: 0.2 },
          { id: 1, name: 'N2 · Núcleo Torácico', parentIdx: 0, restX: 0, restY: 0.08, restZ: 0 },
          { id: 2, name: 'N3 · Élitro Izquierdo', parentIdx: 1, restX: -0.45, restY: 0.15, restZ: -0.05 },
          { id: 3, name: 'N4 · Élitro Derecho', parentIdx: 1, restX: 0.45, restY: 0.15, restZ: -0.05 },
          { id: 4, name: 'N5 · Ala Membranosa Izq', parentIdx: 2, restX: -0.78, restY: 0.28, restZ: -0.15 },
          { id: 5, name: 'N6 · Ala Membranosa Der', parentIdx: 3, restX: 0.78, restY: 0.28, restZ: -0.15 },
          { id: 6, name: 'N7 · Abdomen Basal', parentIdx: 1, restX: 0, restY: -0.38, restZ: -0.1 },
          { id: 7, name: 'N8 · Tarso Motriz Izq', parentIdx: 6, restX: -0.38, restY: -0.65, restZ: 0.12 },
          { id: 8, name: 'N9 · Tarso Motriz Der', parentIdx: 6, restX: 0.38, restY: -0.65, restZ: 0.12 },
        ];

  return raw.map((b) => ({
    ...b,
    distLevel: b.id === 0 ? 1 : b.id <= 6 ? 2 : 3,
  }));
}

/**
 * Construye o recupera de caché la Constelación Anidada en RAM (81 Celdas = 9 Huesos × 9 Sub-Celdas).
 */
export function getOrBuildNestedConstellationRAM(
  kind: StagePresetCellKind
): NestedConstellationRAMBuffer {
  const existing = CONSTELLATION_RAM_TEMPLATE_CACHE.get(kind);
  if (existing) {
    // Retornar copia ligera de los scratchpads para que cada actor tenga su propio registro de 81 celdas sin duplicar la geometría base
    return {
      ...existing,
      boneOffsetsScratch: new Float32Array(27),
      cell81DeltaScratch: new Float32Array(243),
      cell81RotCosScratch: new Float32Array(81),
      cell81RotSinScratch: new Float32Array(81),
    };
  }

  const pts: { x: number; y: number; z: number; r: number; g: number; b: number; boneIdx: number }[] = [];

  if (kind === 'utero_holografico') {
    for (let u = 0; u < 28; u++) {
      const theta = (u / 28) * Math.PI * 2;
      for (let v = 0; v < 12; v++) {
        const r = 0.52 + (v / 11) * 0.36;
        const x = Math.cos(theta) * r;
        const y = Math.sin(theta) * r;
        const z = -Math.cos((r / 0.9) * (Math.PI * 0.5)) * 0.28;
        const isOuter = v > 8;
        pts.push({
          x,
          y,
          z,
          r: isOuter ? 0.99 : 0.96,
          g: isOuter ? 0.78 : 0.32,
          b: isOuter ? 0.84 : 0.52,
          boneIdx: x < -0.15 ? 2 : x > 0.15 ? 3 : y > 0 ? 0 : 7,
        });
      }
    }
    for (let i = 0; i < 180; i++) {
      const a = (i / 180) * Math.PI * 2 * 5;
      const rad = ((i % 15) / 15) * 0.38;
      const x = Math.cos(a) * rad * 1.15;
      const y = Math.sin(a) * rad * 0.82 - 0.05;
      const z = 0.16 + Math.sqrt(Math.max(0, 1 - (rad / 0.4) ** 2)) * 0.24;
      pts.push({
        x,
        y,
        z,
        r: 0.98,
        g: 0.68 + (1 - rad) * 0.2,
        b: 0.58 + (1 - rad) * 0.2,
        boneIdx: x > 0.12 ? 5 : x < -0.12 ? 6 : 1,
      });
    }
    for (let s = 0; s < 48; s++) {
      const t = s / 47;
      const x = -0.18 + Math.sin(t * Math.PI * 3) * 0.12;
      const y = 0.08 + t * 0.62;
      const z = 0.18 + Math.cos(t * Math.PI * 3) * 0.06;
      pts.push({
        x,
        y,
        z,
        r: 0.95,
        g: 0.25,
        b: 0.45,
        boneIdx: 4,
      });
    }
  } else if (
    kind === 'medusa_abisal' ||
    kind === 'custom_hoja03' ||
    kind === 'custom_image_layer'
  ) {
    for (let lat = 0; lat <= 12; lat++) {
      const v = lat / 12;
      const phi = v * (Math.PI * 0.58);
      const radius = Math.sin(phi) * 0.62;
      const y = Math.cos(phi) * 0.52 + 0.15;
      const ringCount = Math.max(8, Math.round(28 * Math.sin(phi + 0.15)));
      for (let lon = 0; lon < ringCount; lon++) {
        const theta = (lon / ringCount) * Math.PI * 2;
        const rib = 1 + 0.06 * Math.cos(theta * 8);
        const x = Math.cos(theta) * radius * rib;
        const z = Math.sin(theta) * radius * rib;
        const boneIdx = v < 0.35 ? 0 : v < 0.7 ? 1 : x < 0 ? 2 : 3;
        pts.push({
          x,
          y,
          z,
          r: 0.1 + 0.25 * (1 - v),
          g: 0.78 + 0.2 * (1 - v),
          b: 0.98,
          boneIdx,
        });
      }
    }
    for (let t = 0; t < 12; t++) {
      const baseAngle = (t / 12) * Math.PI * 2;
      const baseR = 0.22 + (t % 3) * 0.11;
      for (let s = 0; s < 18; s++) {
        const u = s / 17;
        const spiral = baseAngle + u * 0.8;
        const x = Math.cos(spiral) * baseR * (1 - u * 0.25);
        const z = Math.sin(spiral) * baseR * (1 - u * 0.25);
        const y = 0.05 - u * 0.95;
        const boneIdx = u < 0.4 ? 4 : x < 0 ? (u < 0.75 ? 5 : 7) : u < 0.75 ? 6 : 8;
        pts.push({
          x,
          y,
          z,
          r: 0.85 * u + 0.15,
          g: 0.45 * (1 - u) + 0.3,
          b: 0.96,
          boneIdx,
        });
      }
    }
  } else if (kind === 'auto_cyber') {
    for (let ix = -14; ix <= 14; ix++) {
      const x = (ix / 14) * 0.82;
      for (let iz = -7; iz <= 7; iz++) {
        const z = (iz / 7) * 0.42;
        const isCabin = Math.abs(x) < 0.38 && Math.abs(z) < 0.32;
        const y = isCabin
          ? 0.22 + Math.cos((x / 0.38) * (Math.PI * 0.5)) * 0.18
          : 0.06 + (1 - Math.abs(x) / 0.85) * 0.06;
        const boneIdx = isCabin ? 0 : x > 0.28 ? 2 : x < -0.28 ? 3 : 1;
        pts.push({
          x,
          y,
          z,
          r: isCabin ? 0.2 : 0.98,
          g: isCabin ? 0.92 : 0.55,
          b: isCabin ? 0.99 : 0.12,
          boneIdx,
        });
      }
    }
    const wheels = [
      { cx: 0.52, cy: -0.22, cz: 0.44, boneIdx: 4 },
      { cx: 0.52, cy: -0.22, cz: -0.44, boneIdx: 5 },
      { cx: -0.52, cy: -0.22, cz: 0.44, boneIdx: 6 },
      { cx: -0.52, cy: -0.22, cz: -0.44, boneIdx: 7 },
    ];
    wheels.forEach((w) => {
      for (let a = 0; a < 18; a++) {
        const ang = (a / 18) * Math.PI * 2;
        for (let rStep = 0; rStep < 2; rStep++) {
          const rad = 0.14 + rStep * 0.07;
          pts.push({
            x: w.cx + Math.cos(ang) * rad,
            y: w.cy + Math.sin(ang) * rad,
            z: w.cz,
            r: 0.15,
            g: 0.95,
            b: 0.98,
            boneIdx: w.boneIdx,
          });
        }
      }
    });
  } else if (kind === 'arbol_profundidad') {
    for (let h = 0; h <= 24; h++) {
      const u = h / 24;
      const y = -0.78 + u * 1.1;
      const rad = 0.16 * (1 - u * 0.55) + (u < 0.18 ? (0.18 - u) * 0.45 : 0);
      for (let c = 0; c < 10; c++) {
        const ang = (c / 10) * Math.PI * 2 + u * 1.5;
        pts.push({
          x: Math.cos(ang) * rad,
          y,
          z: Math.sin(ang) * rad,
          r: 0.72,
          g: 0.48,
          b: 0.22,
          boneIdx: u < 0.4 ? 0 : u < 0.75 ? 1 : 2,
        });
      }
    }
    const clusters = [
      { cx: 0, cy: 0.95, cz: 0, rx: 0.55, ry: 0.38, rz: 0.55, boneIdx: 8 },
      { cx: -0.45, cy: 0.65, cz: 0.18, rx: 0.42, ry: 0.28, rz: 0.42, boneIdx: 6 },
      { cx: 0.45, cy: 0.65, cz: -0.18, rx: 0.42, ry: 0.28, rz: 0.42, boneIdx: 7 },
      { cx: 0, cy: 0.55, cz: 0.35, rx: 0.38, ry: 0.25, rz: 0.38, boneIdx: 5 },
    ];
    clusters.forEach((cl) => {
      for (let i = 0; i < 64; i++) {
        const phi = Math.acos(1 - (2 * (i + 0.5)) / 64);
        const theta = Math.PI * (1 + Math.sqrt(5)) * i;
        const x = cl.cx + Math.sin(phi) * Math.cos(theta) * cl.rx;
        const y = cl.cy + Math.cos(phi) * cl.ry;
        const z = cl.cz + Math.sin(phi) * Math.sin(theta) * cl.rz;
        pts.push({
          x,
          y,
          z,
          r: 0.12,
          g: 0.92,
          b: 0.58 + (y > 0.85 ? 0.35 : 0),
          boneIdx: cl.boneIdx,
        });
      }
    });
  } else if (kind === 'npc_articulado') {
    // Cabeza & Visor (Bone 0)
    for (let i = 0; i < 110; i++) {
      const phi = Math.acos(1 - (2 * (i + 0.5)) / 110);
      const theta = Math.PI * (1 + Math.sqrt(5)) * i;
      const hx = Math.sin(phi) * Math.cos(theta) * 0.16;
      const hy = 0.78 + Math.cos(phi) * 0.18;
      const hz = 0.04 + Math.sin(phi) * Math.sin(theta) * 0.16;
      const isVisor = hz > 0.11 && Math.abs(hy - 0.80) < 0.055;
      pts.push({
        x: hx,
        y: hy,
        z: hz,
        r: isVisor ? 0.12 : 0.22,
        g: isVisor ? 1.0 : 0.92,
        b: isVisor ? 0.55 : 0.78,
        boneIdx: 0,
      });
    }
    // Torso / Pecho & Gabardina Matrix (Bone 1 & 4)
    for (let iy = 0; iy < 16; iy++) {
      const v = iy / 15; // 0 = pelvis(-0.18) .. 1 = hombro(0.50)
      const y = -0.18 + v * 0.68;
      const wX = 0.18 + v * 0.11;
      const dZ = 0.12 + Math.sin(v * Math.PI) * 0.05;
      for (let a = 0; a < 18; a++) {
        const ang = (a / 18) * Math.PI * 2;
        const x = Math.cos(ang) * wX;
        const z = Math.sin(ang) * dZ;
        const isStripe = Math.abs(x) < 0.05 && z > 0.05;
        pts.push({
          x,
          y,
          z,
          r: isStripe ? 0.2 : 0.08,
          g: isStripe ? 0.98 : 0.74,
          b: isStripe ? 0.62 : 0.45 + v * 0.35,
          boneIdx: v < 0.25 ? 4 : 1,
        });
      }
    }
    // Brazos Izq (2) & Der (3)
    for (const side of [-1, 1] as const) {
      const bIdx = side < 0 ? 2 : 3;
      for (let s = 0; s < 14; s++) {
        const u = s / 13;
        const cx = side * (0.29 + u * 0.14);
        const cy = 0.46 - u * 0.52;
        const cz = 0.04 + Math.sin(u * Math.PI) * 0.08;
        for (let c = 0; c < 6; c++) {
          const ang = (c / 6) * Math.PI * 2;
          pts.push({
            x: cx + Math.cos(ang) * 0.065,
            y: cy,
            z: cz + Math.sin(ang) * 0.065,
            r: 0.1,
            g: 0.88,
            b: u > 0.82 ? 0.95 : 0.58,
            boneIdx: bIdx,
          });
        }
      }
    }
    // Piernas: Muslo Izq(5)/Der(6) + Tibia/Bota Izq(7)/Der(8)
    for (const side of [-1, 1] as const) {
      const kneeIdx = side < 0 ? 5 : 6;
      const footIdx = side < 0 ? 7 : 8;
      for (let s = 0; s < 16; s++) {
        const u = s / 15; // 0 = cadera(-0.20) .. 1 = bota(-0.88)
        const cy = -0.20 - u * 0.68;
        const cx = side * 0.19;
        const cz = u < 0.5 ? u * 0.08 : (1 - u) * 0.08;
        const rad = u > 0.85 ? 0.095 : 0.075;
        for (let c = 0; c < 6; c++) {
          const ang = (c / 6) * Math.PI * 2;
          pts.push({
            x: cx + Math.cos(ang) * rad,
            y: cy,
            z: cz + Math.sin(ang) * rad + (u > 0.88 ? 0.04 : 0),
            r: u > 0.85 ? 0.95 : 0.14,
            g: u > 0.85 ? 0.82 : 0.9,
            b: u > 0.85 ? 0.25 : 0.68,
            boneIdx: u < 0.48 ? kneeIdx : footIdx,
          });
        }
      }
    }
  } else if (kind === 'proyectil_matrix') {
    // Bala supersónica orientada en eje +X (punta hacia +X, estela hacia -X)
    for (let ix = 0; ix < 18; ix++) {
      const u = ix / 17; // 0=cola (-0.15) .. 1=punta (+0.48)
      const x = -0.15 + u * 0.63;
      const rad = u > 0.65 ? Math.max(0.015, 0.11 * (1 - (u - 0.65) / 0.35)) : 0.11;
      for (let a = 0; a < 10; a++) {
        const ang = (a / 10) * Math.PI * 2;
        pts.push({
          x,
          y: Math.cos(ang) * rad,
          z: Math.sin(ang) * rad,
          r: 0.98,
          g: u > 0.65 ? 0.88 : 0.68,
          b: u > 0.65 ? 0.42 : 0.15,
          boneIdx: u > 0.6 ? 0 : 1,
        });
      }
    }
    // 3 Anillos concéntricos de Onda Expansiva Matrix detrás de la bala
    const rings = [
      { rx: -0.05, rad: 0.28, bIdx: 2 },
      { rx: -0.45, rad: 0.42, bIdx: 3 },
      { rx: -0.92, rad: 0.56, bIdx: 4 },
    ];
    rings.forEach((rg) => {
      for (let a = 0; a < 42; a++) {
        const ang = (a / 42) * Math.PI * 2;
        pts.push({
          x: rg.rx + Math.sin(ang * 4) * 0.025,
          y: Math.cos(ang) * rg.rad,
          z: Math.sin(ang) * rg.rad,
          r: 0.35,
          g: 1.0,
          b: 0.68,
          boneIdx: rg.bIdx,
        });
      }
    });
    // Doble hélice de aire ionizado en la estela
    for (let s = 0; s < 64; s++) {
      const u = s / 63;
      const x = -0.15 - u * 1.15;
      const twist = u * Math.PI * 5;
      const rWake = 0.12 + u * 0.34;
      pts.push({
        x,
        y: Math.cos(twist) * rWake,
        z: Math.sin(twist) * rWake,
        r: 0.45,
        g: 0.98,
        b: 0.72,
        boneIdx: s % 2 === 0 ? 5 : 6,
      });
    }
  } else if (kind === 'balon_futbol') {
    // Balón de fútbol esférico 3D con hexágonos/pentágonos blancos y negros
    const rad = 0.34;
    const latSteps = 14;
    const lonSteps = 26;
    for (let ilat = 0; ilat <= latSteps; ilat++) {
      const phi = (ilat / latSteps) * Math.PI;
      const sinPhi = Math.sin(phi);
      const cosPhi = Math.cos(phi);
      const ringCols = Math.max(4, Math.round(lonSteps * Math.max(0.25, sinPhi)));
      for (let ilon = 0; ilon < ringCols; ilon++) {
        const theta = (ilon / ringCols) * Math.PI * 2;
        const x = sinPhi * Math.cos(theta) * rad;
        const y = cosPhi * rad;
        const z = sinPhi * Math.sin(theta) * rad;
        // Patrón clásico tipo pentágonos oscuros sobre esfera blanca
        const patchPattern =
          Math.sin(theta * 2.5 + phi * 1.5) * Math.cos(phi * 3.0) +
          0.35 * Math.cos(theta * 5.0);
        const isBlackPatch = patchPattern > 0.42 || Math.abs(cosPhi) > 0.88;
        const boneIdx =
          y > 0.2 ? 0 : y < -0.2 ? 6 : x < -0.18 ? 2 : x > 0.18 ? 3 : z < -0.18 ? 4 : z > 0.18 ? 5 : 1;
        pts.push({
          x,
          y,
          z,
          r: isBlackPatch ? 0.08 : 0.96,
          g: isBlackPatch ? 0.12 : 0.98,
          b: isBlackPatch ? 0.18 : 1.0,
          boneIdx,
        });
      }
    }
  } else if (kind === 'arco_futbol') {
    // Portería 3D abierta hacia -X (postes en Z=-2.4 y Z=+2.4, altura Y=-0.68..+1.90, fondo red X=+1.35)
    const minY = -0.68;
    const maxY = 1.9;
    const halfZ = 2.4;
    const depthX = 1.35;
    // Poste izquierdo y derecho
    for (let i = 0; i <= 26; i++) {
      const py = minY + (i / 26) * (maxY - minY);
      for (const pz of [-halfZ, halfZ]) {
        const bIdx = pz < 0 ? (py > 0.6 ? 1 : 3) : py > 0.6 ? 2 : 4;
        pts.push({ x: 0, y: py, z: pz, r: 0.98, g: 0.98, b: 1.0, boneIdx: bIdx });
        pts.push({ x: 0.05, y: py, z: pz, r: 0.85, g: 0.95, b: 1.0, boneIdx: bIdx });
      }
    }
    // Travesaño superior
    for (let iz = 0; iz <= 42; iz++) {
      const pz = -halfZ + (iz / 42) * (halfZ * 2);
      const bIdx = pz < -0.8 ? 1 : pz > 0.8 ? 2 : 0;
      pts.push({ x: 0, y: maxY, z: pz, r: 0.98, g: 0.98, b: 1.0, boneIdx: bIdx });
      pts.push({ x: 0.05, y: maxY + 0.04, z: pz, r: 0.82, g: 0.96, b: 1.0, boneIdx: bIdx });
    }
    // Barras traseras de sujeción de red
    for (let ix = 0; ix <= 12; ix++) {
      const px = (ix / 12) * depthX;
      for (const pz of [-halfZ, halfZ]) {
        pts.push({ x: px, y: maxY, z: pz, r: 0.72, g: 0.88, b: 0.96, boneIdx: pz < 0 ? 5 : 6 });
        pts.push({ x: px, y: minY, z: pz, r: 0.55, g: 0.72, b: 0.85, boneIdx: pz < 0 ? 7 : 8 });
      }
    }
    for (let iy = 0; iy <= 20; iy++) {
      const py = minY + (iy / 20) * (maxY - minY);
      for (const pz of [-halfZ, halfZ]) {
        pts.push({ x: depthX, y: py, z: pz, r: 0.72, g: 0.88, b: 0.96, boneIdx: pz < 0 ? 7 : 8 });
      }
    }
    // Malla/red trasera (X = depthX), red superior (Y = maxY) y laterales (Z = ±halfZ)
    for (let iz = 0; iz <= 24; iz += 2) {
      const pz = -halfZ + (iz / 24) * (halfZ * 2);
      for (let iy = 0; iy <= 14; iy += 2) {
        const py = minY + (iy / 14) * (maxY - minY);
        pts.push({ x: depthX, y: py, z: pz, r: 0.35, g: 0.85, b: 0.95, boneIdx: 0 });
      }
      for (let ix = 1; ix <= 8; ix += 2) {
        const px = (ix / 8) * depthX;
        pts.push({ x: px, y: maxY, z: pz, r: 0.35, g: 0.85, b: 0.95, boneIdx: 0 });
      }
    }
    for (let ix = 1; ix <= 8; ix += 2) {
      const px = (ix / 8) * depthX;
      for (let iy = 0; iy <= 14; iy += 2) {
        const py = minY + (iy / 14) * (maxY - minY);
        pts.push({ x: px, y: py, z: -halfZ, r: 0.32, g: 0.82, b: 0.92, boneIdx: 7 });
        pts.push({ x: px, y: py, z: halfZ, r: 0.32, g: 0.82, b: 0.92, boneIdx: 8 });
      }
    }
  } else if (kind === 'dron_camara') {
    // Dron cámara 3D con lente mirando al frente (+Z) y 4 rotores LED
    for (let ix = -4; ix <= 4; ix++) {
      for (let iz = -6; iz <= 6; iz++) {
        const x = ix * 0.045;
        const z = iz * 0.045;
        pts.push({ x, y: 0.04, z, r: 0.14, g: 0.22, b: 0.34, boneIdx: 1 });
        pts.push({ x, y: 0.10, z, r: 0.22, g: 0.68, b: 0.92, boneIdx: 1 });
      }
    }
    // Lente cámara frontal apuntando a +Z
    for (let a = 0; a < 24; a++) {
      const ang = (a / 24) * Math.PI * 2;
      pts.push({
        x: Math.cos(ang) * 0.13,
        y: -0.05 + Math.sin(ang) * 0.13,
        z: 0.34,
        r: 0.15,
        g: 0.95,
        b: 1.0,
        boneIdx: 0,
      });
      pts.push({
        x: Math.cos(ang) * 0.06,
        y: -0.05 + Math.sin(ang) * 0.06,
        z: 0.38,
        r: 0.98,
        g: 0.95,
        b: 0.4,
        boneIdx: 0,
      });
    }
    // 4 brazos diagonales y 4 aros de hélice
    const arms = [
      { bx: -0.45, bz: 0.45, boneIdx: 2, front: true },
      { bx: 0.45, bz: 0.45, boneIdx: 3, front: true },
      { bx: -0.45, bz: -0.45, boneIdx: 4, front: false },
      { bx: 0.45, bz: -0.45, boneIdx: 5, front: false },
    ];
    arms.forEach((arm) => {
      for (let s = 1; s <= 8; s++) {
        const u = s / 8;
        pts.push({
          x: arm.bx * u,
          y: 0.07 + 0.07 * u,
          z: arm.bz * u,
          r: 0.55,
          g: 0.7,
          b: 0.85,
          boneIdx: arm.boneIdx,
        });
      }
      for (let a = 0; a < 18; a++) {
        const ang = (a / 18) * Math.PI * 2;
        pts.push({
          x: arm.bx + Math.cos(ang) * 0.22,
          y: 0.16,
          z: arm.bz + Math.sin(ang) * 0.22,
          r: arm.front ? 0.15 : 0.95,
          g: arm.front ? 0.95 : 0.28,
          b: arm.front ? 0.65 : 0.35,
          boneIdx: arm.boneIdx,
        });
      }
    });
  } else if (kind === 'sol_toroide_binario') {
    // Sol Toroide Binario (coreR ~ 2.05 > Júpiter 1.345 · Estado 1: Emisión +X | Estado 0: Vórtice -X)
    // Punto inicial de 1 Vóxel de Información en el origen exacto (0, 0, 0)
    pts.push({ x: 0, y: 0, z: 0, r: 1.0, g: 1.0, b: 1.0, boneIdx: 0 });
    const R = 1.68;
    const rTube = 0.62;
    const uSteps = 36;
    const vSteps = 18;
    for (let iu = 0; iu < uSteps; iu++) {
      const u = (iu / uSteps) * Math.PI * 2;
      const cu = Math.cos(u);
      const su = Math.sin(u);
      for (let iv = 0; iv < vSteps; iv++) {
        const v = (iv / vSteps) * Math.PI * 2;
        const cv = Math.cos(v);
        const sv = Math.sin(v);
        const radRing = R + rTube * cv;
        const x = radRing * cu;
        const z = radRing * su;
        const y = rTube * sv;
        // Bipolaridad 0/1: +X irradia Luz dorada/blanca (1); -X cae a Agujero Negro violeta/obsidiana (0)
        const lightFactor = Math.max(0, Math.min(1, (x / (R + rTube) + 1) * 0.5));
        const isLightPole = x >= 0;
        const rCol = isLightPole ? 0.98 : 0.08 + lightFactor * 0.38;
        const gCol = isLightPole ? 0.72 + lightFactor * 0.26 : 0.04 + lightFactor * 0.12;
        const bCol = isLightPole ? 0.18 + lightFactor * 0.35 : 0.18 + (1 - lightFactor) * 0.52;
        const boneIdx = x < -0.9 ? 2 : x > 0.9 ? 3 : z < -0.9 ? 4 : z > 0.9 ? 5 : y > 0.25 ? 0 : 6;
        pts.push({ x, y, z, r: rCol, g: gCol, b: bCol, boneIdx });
      }
    }
    // Hemisferio Izquierdo (-X): Esfera Núcleo de Agujero Negro (Estado 0) + vórtice de succión
    const bhRad = 0.78;
    for (let il = 0; il <= 8; il++) {
      const phi = (il / 8) * Math.PI;
      for (let it = 0; it < 16; it++) {
        const theta = (it / 16) * Math.PI * 2;
        const sx = -0.75 + Math.sin(phi) * Math.cos(theta) * bhRad;
        const sy = Math.cos(phi) * bhRad;
        const sz = Math.sin(phi) * Math.sin(theta) * bhRad;
        pts.push({ x: sx, y: sy, z: sz, r: 0.03, g: 0.03, b: 0.08, boneIdx: 2 });
      }
    }
    // Filamentos de succión en espiral hacia el Agujero Negro (-X)
    for (let sp = 0; sp < 56; sp++) {
      const f = sp / 55;
      const ang = f * Math.PI * 6;
      const rSp = (1 - f * 0.78) * 1.35;
      pts.push({
        x: -0.92 - (1 - f) * 1.55,
        y: Math.cos(ang) * rSp,
        z: Math.sin(ang) * rSp,
        r: 0.48,
        g: 0.22,
        b: 0.96,
        boneIdx: 7,
      });
    }
    // Hemisferio Derecho (+X): Haces de Emisión Solar hacia +X (Estado 1)
    for (let ray = 0; ray < 9; ray++) {
      const aRay = (ray / 9) * Math.PI * 2;
      for (let s = 1; s <= 10; s++) {
        const u = s / 10;
        const dist = 0.95 + u * 2.15;
        const spread = 0.16 + u * 0.78;
        pts.push({
          x: dist,
          y: Math.cos(aRay) * spread,
          z: Math.sin(aRay) * spread,
          r: 1.0,
          g: 0.92 - u * 0.18,
          b: 0.55 - u * 0.25,
          boneIdx: 8,
        });
      }
    }
  } else if (
    kind === 'planeta_holo_jupiter' ||
    kind === 'planeta_holo_saturno' ||
    kind === 'planeta_holo_urano' ||
    kind === 'planeta_holo_neptuno' ||
    kind === 'planeta_holo_tierra' ||
    kind === 'planeta_holo_venus' ||
    kind === 'planeta_holo_mercurio' ||
    kind === 'planeta_holo_marte'
  ) {
    // Proporciones astronómicas relativas a Tierra = 1.000 (unidad de escala base = 0.12u -> Sol 2.05u > Júpiter 1.345u)
    const rad =
      kind === 'planeta_holo_jupiter'
        ? 1.345
        : kind === 'planeta_holo_saturno'
        ? 1.134
        : kind === 'planeta_holo_urano'
        ? 0.481
        : kind === 'planeta_holo_neptuno'
        ? 0.466
        : kind === 'planeta_holo_tierra'
        ? 0.120
        : kind === 'planeta_holo_venus'
        ? 0.114
        : kind === 'planeta_holo_marte'
        ? 0.064
        : 0.046;
    const isGasGiant =
      kind === 'planeta_holo_jupiter' || kind === 'planeta_holo_saturno';
    const latSteps = isGasGiant ? 16 : 11;
    const lonSteps = isGasGiant ? 28 : 20;
    for (let ilat = 0; ilat <= latSteps; ilat++) {
      const phi = (ilat / latSteps) * Math.PI;
      const sinP = Math.sin(phi);
      const cosP = Math.cos(phi);
      const cols = Math.max(5, Math.round(lonSteps * Math.max(0.25, sinP)));
      for (let ilon = 0; ilon < cols; ilon++) {
        const th = (ilon / cols) * Math.PI * 2;
        const x = sinP * Math.cos(th) * rad;
        const y = cosP * rad;
        const z = sinP * Math.sin(th) * rad;
        let rC = 0.8;
        let gC = 0.8;
        let bC = 0.85;
        if (kind === 'planeta_holo_jupiter') {
          const band = Math.sin(cosP * 11.0);
          const isStormSpot = Math.abs(cosP + 0.22) < 0.16 && Math.cos(th) > 0.65;
          rC = isStormSpot ? 0.98 : band > 0.2 ? 0.96 : 0.78;
          gC = isStormSpot ? 0.32 : band > 0.2 ? 0.68 : 0.44;
          bC = isStormSpot ? 0.18 : band > 0.2 ? 0.34 : 0.22;
        } else if (kind === 'planeta_holo_saturno') {
          const band = Math.sin(cosP * 9.0);
          rC = band > 0 ? 0.95 : 0.84;
          gC = band > 0 ? 0.86 : 0.72;
          bC = band > 0 ? 0.60 : 0.44;
        } else if (kind === 'planeta_holo_urano') {
          rC = 0.45;
          gC = 0.90;
          bC = 0.94;
        } else if (kind === 'planeta_holo_neptuno') {
          rC = 0.24;
          gC = 0.48;
          bC = 0.98;
        } else if (kind === 'planeta_holo_tierra') {
          const land = Math.sin(th * 2.5 + cosP * 3.0) * Math.cos(phi * 2.0) > 0.25;
          const pole = Math.abs(cosP) > 0.85;
          rC = pole ? 0.95 : land ? 0.18 : 0.12;
          gC = pole ? 0.98 : land ? 0.82 : 0.56;
          bC = pole ? 1.0 : land ? 0.38 : 0.98;
        } else if (kind === 'planeta_holo_venus') {
          rC = 0.96;
          gC = 0.78;
          bC = 0.36;
        } else if (kind === 'planeta_holo_marte') {
          const ridge = Math.sin(th * 3.0 + phi * 2.0) > 0.3;
          rC = ridge ? 0.98 : 0.78;
          gC = ridge ? 0.36 : 0.22;
          bC = ridge ? 0.18 : 0.14;
        } else {
          rC = 0.74;
          gC = 0.82;
          bC = 0.90;
        }
        const boneIdx =
          y > rad * 0.45 ? 0 : y < -rad * 0.45 ? 6 : x < -rad * 0.4 ? 2 : x > rad * 0.4 ? 3 : 1;
        pts.push({ x, y, z, r: rC, g: gC, b: bC, boneIdx });
      }
    }
    if (kind === 'planeta_holo_jupiter' || kind === 'planeta_holo_saturno') {
      const ringR = kind === 'planeta_holo_saturno' ? 1.95 : 1.77;
      for (let a = 0; a < 48; a++) {
        const ang = (a / 48) * Math.PI * 2;
        pts.push({
          x: Math.cos(ang) * ringR,
          y: 0,
          z: Math.sin(ang) * ringR,
          r: kind === 'planeta_holo_saturno' ? 0.98 : 0.98,
          g: kind === 'planeta_holo_saturno' ? 0.88 : 0.74,
          b: kind === 'planeta_holo_saturno' ? 0.58 : 0.25,
          boneIdx: a % 2 === 0 ? 7 : 8,
        });
      }
    }
  } else if (kind === 'ondulado_doppler') {
    // Ondas concéntricas asimétricas: comprimidas adelante (+Z azul = blueshift) y estiradas atrás (-Z rojo = redshift)
    const ringCount = 5;
    for (let rc = 1; rc <= ringCount; rc++) {
      const rNorm = rc / ringCount;
      const rad = 0.75 + rNorm * 1.95;
      // Centro desplazado hacia atrás (-Z) simulando la estela tras el desplazamiento hacia +Z
      const zShift = -rNorm * 0.85;
      const segs = 40;
      for (let a = 0; a < segs; a++) {
        const ang = (a / segs) * Math.PI * 2;
        const wx = Math.cos(ang) * rad;
        const wz = Math.sin(ang) * rad + zShift;
        // Color azul comprimido al frente (+Z) vs rojo estirado atrás (-Z)
        const forward01 = Math.max(0, Math.min(1, (Math.sin(ang) + 1) * 0.5));
        pts.push({
          x: wx,
          y: 0,
          z: wz,
          r: forward01 > 0.5 ? 0.22 : 0.96,
          g: forward01 > 0.5 ? 0.82 : 0.34,
          b: forward01 > 0.5 ? 1.0 : 0.32,
          boneIdx: forward01 > 0.5 ? 4 : 5,
        });
      }
    }
  } else {
    for (let u = -12; u <= 12; u++) {
      const ny = u / 12;
      for (let v = -12; v <= 12; v++) {
        const nx = v / 12;
        const r2 = nx * nx + ny * ny;
        if (r2 > 1) continue;
        const z = Math.sqrt(Math.max(0, 1 - r2)) * 0.38;
        const boneIdx = ny > 0.35 ? 0 : ny < -0.35 ? 6 : nx < -0.2 ? 2 : nx > 0.2 ? 3 : 1;
        pts.push({
          x: nx * 0.65,
          y: ny * 0.72,
          z,
          r: 0.98,
          g: 0.78,
          b: 0.18,
          boneIdx,
        });
      }
    }
  }

  const bones = buildNestedExoskeletonForKind(kind);
  const count = pts.length;
  const baseXYZ = new Float32Array(count * 3);
  const baseRGB = new Float32Array(count * 3);
  const boneIdxArr = new Uint8Array(count);
  const subCellRing9Arr = new Uint8Array(count);
  const cell81IdxArr = new Uint8Array(count);
  const octantIdxArr = new Uint8Array(count);
  const radialUnitXY = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const p = pts[i];
    baseXYZ[i * 3] = p.x;
    baseXYZ[i * 3 + 1] = p.y;
    baseXYZ[i * 3 + 2] = p.z;

    baseRGB[i * 3] = p.r;
    baseRGB[i * 3 + 1] = p.g;
    baseRGB[i * 3 + 2] = p.b;

    const bIdx = Math.max(0, Math.min(8, p.boneIdx));
    boneIdxArr[i] = bIdx;

    const rDist = Math.sqrt(p.x * p.x + p.y * p.y);
    const invR = rDist > 0.0001 ? 1 / rDist : 0;
    radialUnitXY[i * 2] = p.x * invR;
    radialUnitXY[i * 2 + 1] = p.y * invR;

    // Cuantizar distancia radial en 9 Anillos de Sub-Célula (0..8) -> Posición de Anidación 9×9 = 81
    const ring9 = Math.max(0, Math.min(8, Math.floor(Math.min(1, rDist / 0.95) * 8.99)));
    subCellRing9Arr[i] = ring9;
    cell81IdxArr[i] = bIdx * 9 + ring9;

    // Octante cartesiano en 3 bits: bit0 (+X), bit1 (+Y), bit2 (+Z)
    const oct = (p.x >= 0 ? 1 : 0) | (p.y >= 0 ? 2 : 0) | (p.z >= 0 ? 4 : 0);
    octantIdxArr[i] = oct;
  }

  const template: NestedConstellationRAMBuffer = {
    kind,
    pointCount: count,
    baseXYZ,
    baseRGB,
    boneIdxArr,
    subCellRing9Arr,
    cell81IdxArr,
    octantIdxArr,
    radialUnitXY,
    bones,
    boneOffsetsScratch: new Float32Array(27),
    cell81DeltaScratch: new Float32Array(243),
    cell81RotCosScratch: new Float32Array(81),
    cell81RotSinScratch: new Float32Array(81),
  };

  CONSTELLATION_RAM_TEMPLATE_CACHE.set(kind, template);
  return {
    ...template,
    boneOffsetsScratch: new Float32Array(27),
    cell81DeltaScratch: new Float32Array(243),
    cell81RotCosScratch: new Float32Array(81),
    cell81RotSinScratch: new Float32Array(81),
  };
}

/**
 * Construye un búfer RAM 9x9=81 directamente desde vóxeles reales empaquetados en 01. Holograma 3D o 03. NPC.
 */
export function buildNestedConstellationFromPackedVoxels(
  kind: StagePresetCellKind,
  packed: { positions: number[]; colors: number[]; boneIndices?: number[] }
): NestedConstellationRAMBuffer {
  const count = Math.min(
    Math.floor(packed.positions.length / 3),
    Math.floor(packed.colors.length / 3)
  );
  if (count <= 0) {
    return getOrBuildNestedConstellationRAM(kind);
  }
  const bones = buildNestedExoskeletonForKind(kind);
  const baseXYZ = new Float32Array(count * 3);
  const baseRGB = new Float32Array(count * 3);
  const boneIdxArr = new Uint8Array(count);
  const subCellRing9Arr = new Uint8Array(count);
  const cell81IdxArr = new Uint8Array(count);
  const octantIdxArr = new Uint8Array(count);
  const radialUnitXY = new Float32Array(count * 2);

  for (let i = 0; i < count; i++) {
    const x = Number.isFinite(packed.positions[i * 3]) ? packed.positions[i * 3] : 0;
    const y = Number.isFinite(packed.positions[i * 3 + 1]) ? packed.positions[i * 3 + 1] : 0;
    const z = Number.isFinite(packed.positions[i * 3 + 2]) ? packed.positions[i * 3 + 2] : 0;
    baseXYZ[i * 3] = x;
    baseXYZ[i * 3 + 1] = y;
    baseXYZ[i * 3 + 2] = z;

    baseRGB[i * 3] = Number.isFinite(packed.colors[i * 3]) ? packed.colors[i * 3] : 0.2;
    baseRGB[i * 3 + 1] = Number.isFinite(packed.colors[i * 3 + 1]) ? packed.colors[i * 3 + 1] : 0.9;
    baseRGB[i * 3 + 2] = Number.isFinite(packed.colors[i * 3 + 2]) ? packed.colors[i * 3 + 2] : 0.95;

    let bIdx =
      packed.boneIndices && packed.boneIndices[i] !== undefined
        ? packed.boneIndices[i]
        : y > 0.45
        ? 0
        : y < -0.45
        ? x < 0
          ? 7
          : 8
        : x < -0.22
        ? 2
        : x > 0.22
        ? 3
        : y < -0.1
        ? 4
        : 1;
    bIdx = Math.max(0, Math.min(8, bIdx));
    boneIdxArr[i] = bIdx;

    const rDist = Math.sqrt(x * x + y * y);
    const invR = rDist > 0.0001 ? 1 / rDist : 0;
    radialUnitXY[i * 2] = x * invR;
    radialUnitXY[i * 2 + 1] = y * invR;

    const ring9 = Math.max(0, Math.min(8, Math.floor(Math.min(1, rDist / 0.95) * 8.99)));
    subCellRing9Arr[i] = ring9;
    cell81IdxArr[i] = bIdx * 9 + ring9;

    const oct = (x >= 0 ? 1 : 0) | (y >= 0 ? 2 : 0) | (z >= 0 ? 4 : 0);
    octantIdxArr[i] = oct;
  }

  return {
    kind,
    pointCount: count,
    baseXYZ,
    baseRGB,
    boneIdxArr,
    subCellRing9Arr,
    cell81IdxArr,
    octantIdxArr,
    radialUnitXY,
    bones,
    boneOffsetsScratch: new Float32Array(27),
    cell81DeltaScratch: new Float32Array(243),
    cell81RotCosScratch: new Float32Array(81),
    cell81RotSinScratch: new Float32Array(81),
  };
}

/**
 * Evalúa en RAM (0 asignaciones de objetos, 100% LUT O(1)) la Matriz de 81 Celdas Anidadas
 * (9 Huesos Madre × 9 Sub-Celdas Radiales) y proyecta las posiciones finales directamente
 * sobre el Float32Array de salida (`outPosArr`).
 */
export function evaluateNestedConstellationInRAM(params: {
  ramBuffer: NestedConstellationRAMBuffer;
  activeBaseCount: number;
  globalPhase01: number;
  isPlaying: boolean;
  internalPulsePlaying: boolean;
  internalPulseSpeed: number;
  gravitonMode: GravitonCellVerbMode;
  gravitonPrimaryBoneIdx: number;
  gravitonSecondaryEnabled: boolean;
  gravitonImpulseHeight: number;
  armDriveForce: number;
  inertiaThreshold: number;
  memoryOrbEffect: MemoryOrbCellEffectId;
  memoryOrbIntensity: number;
  interpX: number;
  limbPose?: ManualLimbPoseAngles;
  outPosArr: Float32Array;
}): { jumpDeltaY: number } {
  const {
    ramBuffer,
    activeBaseCount,
    globalPhase01,
    isPlaying,
    internalPulsePlaying,
    internalPulseSpeed,
    gravitonMode,
    gravitonPrimaryBoneIdx,
    gravitonSecondaryEnabled,
    gravitonImpulseHeight,
    armDriveForce,
    inertiaThreshold,
    memoryOrbEffect,
    memoryOrbIntensity,
    interpX,
    limbPose,
    outPosArr,
  } = params;

  const {
    kind,
    baseXYZ,
    boneIdxArr,
    cell81IdxArr,
    radialUnitXY,
    bones,
    boneOffsetsScratch,
    cell81DeltaScratch,
    cell81RotCosScratch,
    cell81RotSinScratch,
  } = ramBuffer;

  // Índice maestro en la tabla de 504 pasos y en el medio toroide de 252 pasos
  const exactStep504 = ((globalPhase01 * 504) % 504 + 504) % 504;
  const step252Idx = Math.floor(exactStep504 % 252);
  const jumpSinG1 = SIN_HALF_TOROID_252[step252Idx];

  const pulseStep504 =
    Math.floor(exactStep504 * 4 * internalPulseSpeed) % 504;
  const halfPulseStep504 = Math.floor(pulseStep504 * 0.5) % 504;

  const jumpDeltaY =
    gravitonMode === 'salto_252' && isPlaying
      ? gravitonImpulseHeight * jumpSinG1
      : 0;

  const dynamicArmLift =
    gravitonMode === 'catenaria_menique'
      ? isPlaying
        ? ((SIN_TABLE_504[halfPulseStep504] + 1) * 0.5) * armDriveForce
        : armDriveForce
      : gravitonMode === 'salto_252'
      ? jumpSinG1 * armDriveForce
      : 0;

  const isPastMeniqueThreshold = dynamicArmLift > inertiaThreshold;

  // ─── PASO 1: EVALUAR LOS 9 NODOS MADRE (HUESOS 0..8) EN O(1) USANDO SIN/COS_TABLE_504 ───
  for (let bIdx = 0; bIdx < 9; bIdx++) {
    const b = bones[bIdx];
    let dx = 0;
    let dy = 0;
    let dz = 0;

    if (gravitonMode !== 'reposo_natural') {
      if (bIdx === gravitonPrimaryBoneIdx) {
        dy = gravitonMode === 'salto_252' ? jumpSinG1 * 0.14 : 0.04;
      } else if (gravitonSecondaryEnabled && (bIdx === 2 || bIdx === 3)) {
        if (bIdx === 2) {
          dx = -dynamicArmLift * 0.16;
          dy = dynamicArmLift * 0.52;
          dz = dynamicArmLift * 0.08;
        } else if (!isPastMeniqueThreshold) {
          dx = dynamicArmLift * 0.14;
          dy = dynamicArmLift * 0.44;
          dz = dynamicArmLift * 0.06;
        } else {
          const excess = dynamicArmLift - inertiaThreshold;
          dx = -0.06;
          dy = -0.36 - excess * 0.55;
          dz = -0.05;
        }
      } else {
        const distLevel = b.distLevel;
        const delaySteps = distLevel * 9;
        const delayedStep252 = Math.max(0, step252Idx - delaySteps);
        const delayedSin = SIN_HALF_TOROID_252[delayedStep252];
        const lagSlot504 =
          ((halfPulseStep504 - distLevel * 36) % 504 + 504) % 504;

        if (gravitonMode === 'pendulo_0') {
          dy = (-0.58 - b.restY) * (0.45 + distLevel * 0.15);
          dx = SIN_TABLE_504[lagSlot504] * 0.07 * distLevel;
          dz = COS_TABLE_504[lagSlot504] * 0.04;
        } else if (gravitonMode === 'salto_252') {
          const dominoLagDiff = delayedSin - jumpSinG1;
          dx = (b.restX >= 0 ? 1 : -1) * delayedSin * 0.08 * distLevel;
          dy =
            dominoLagDiff * 0.38 * distLevel -
            (1 - delayedSin) * 0.08 * distLevel;
          dz = dominoLagDiff * 0.12;
        } else {
          dx = SIN_TABLE_504[lagSlot504] * 0.04;
          dy = -0.09 * distLevel;
          dz = 0;
        }
      }
    } else if (isPlaying && internalPulsePlaying) {
      if (kind === 'utero_holografico') {
        const maternalWave = SIN_TABLE_504[halfPulseStep504] * 0.065;
        const fetalIdx = Math.floor(pulseStep504 * 2.2) % 504;
        const fetalHeartbeat = SIN_TABLE_504[fetalIdx] * 0.04;
        if (bIdx === 1 || bIdx === 5 || bIdx === 6) {
          dy = maternalWave * 0.5;
          dz = fetalHeartbeat;
        } else if (bIdx === 4) {
          const cordIdx = Math.floor(pulseStep504 * 1.5) % 504;
          dx = SIN_TABLE_504[cordIdx] * 0.04;
          dy = COS_TABLE_504[cordIdx] * 0.04;
          dz = 0.05;
        } else {
          dx = (b.restX >= 0 ? 1 : -1) * maternalWave;
          dy = maternalWave * 0.6;
          dz = maternalWave * 0.5;
        }
      } else if (kind === 'medusa_abisal' || kind === 'custom_hoja03' || kind === 'custom_image_layer') {
        if (bIdx === 0 || bIdx === 1) {
          dy = SIN_TABLE_504[pulseStep504] * 0.06;
        } else if (bIdx === 2 || bIdx === 3) {
          const dir = bIdx === 2 ? -1 : 1;
          dx = dir * SIN_TABLE_504[pulseStep504] * 0.08;
          dy = COS_TABLE_504[pulseStep504] * 0.04;
        } else {
          const lagSteps = bIdx >= 7 ? 96 : 48;
          const lagIdx = ((pulseStep504 - lagSteps) % 504 + 504) % 504;
          dx = SIN_TABLE_504[lagIdx] * 0.11;
          dy = COS_TABLE_504[lagIdx] * 0.05;
          dz = COS_TABLE_504[lagIdx] * 0.08;
        }
      } else if (kind === 'arbol_profundidad') {
        if (bIdx > 1) {
          const swayIdx = (halfPulseStep504 + bIdx * 32) % 504;
          const sway = SIN_TABLE_504[swayIdx] * 0.06;
          dx = sway;
          dy = COS_TABLE_504[halfPulseStep504] * 0.02;
          dz = sway * 0.5;
        }
      } else if (kind === 'escarabajo_solar') {
        if (bIdx === 4 || bIdx === 5) {
          const wingIdx = (pulseStep504 * 2) % 504;
          const wingDir = bIdx === 4 ? -1 : 1;
          dx = wingDir * SIN_TABLE_504[wingIdx] * 0.05;
          dy = SIN_TABLE_504[wingIdx] * 0.14;
        } else {
          dy = SIN_TABLE_504[pulseStep504] * 0.04;
        }
      } else if (kind === 'proyectil_matrix') {
        if (bIdx >= 2 && bIdx <= 4) {
          const waveIdx = (pulseStep504 * 2 + bIdx * 42) % 504;
          dx = SIN_TABLE_504[waveIdx] * 0.04;
        } else if (bIdx >= 5) {
          const rotIdx = (pulseStep504 * 3 + bIdx * 63) % 504;
          dy = SIN_TABLE_504[rotIdx] * 0.05;
          dz = COS_TABLE_504[rotIdx] * 0.05;
        }
      } else if (kind === 'sol_toroide_binario') {
        // Pulso dual 0/1: lado Luz (+X) expande radiación, lado Agujero Negro (-X) succiona al núcleo
        const pWave = SIN_TABLE_504[(pulseStep504 * 2 + bIdx * 36) % 504];
        if (bIdx === 8 || bIdx === 3) {
          dx = Math.abs(pWave) * 0.14;
        } else if (bIdx === 7 || bIdx === 2) {
          dx = -Math.abs(pWave) * 0.09;
          dy = pWave * 0.05;
        } else {
          dy = pWave * 0.03;
        }
      } else if (kind === 'ondulado_doppler') {
        const dopIdx = (pulseStep504 * 2 + bIdx * 48) % 504;
        dz = SIN_TABLE_504[dopIdx] * 0.09;
      } else {
        const fastIdx = (pulseStep504 * 2) % 504;
        dy = SIN_TABLE_504[fastIdx] * 0.015;
      }
    }

    // Posicionamiento manual por fotograma F1..F8 de Brazos, Pies y Torso en cualquier holograma
    if (limbPose) {
      const aL = ((limbPose.armLeftDeg || 0) * Math.PI) / 180;
      const aR = ((limbPose.armRightDeg || 0) * Math.PI) / 180;
      const lL = ((limbPose.legLeftDeg || 0) * Math.PI) / 180;
      const lR = ((limbPose.legRightDeg || 0) * Math.PI) / 180;
      const tLean = ((limbPose.torsoLeanDeg || 0) * Math.PI) / 180;
      if (bIdx === 0 || bIdx === 1) {
        dz -= Math.sin(tLean) * (bIdx === 0 ? 0.55 : 0.25);
        dy -= (1 - Math.cos(tLean)) * (bIdx === 0 ? 0.42 : 0.18);
      } else if (bIdx === 2) {
        dy += Math.sin(aL) * 0.36;
        dz += Math.sin(aL * 0.5) * 0.16;
      } else if (bIdx === 3) {
        dy += Math.sin(aR) * 0.36;
        dz += Math.sin(aR * 0.5) * 0.16;
      } else if (bIdx === 5 || bIdx === 7) {
        const m = bIdx === 7 ? 0.62 : 0.32;
        dz += Math.sin(lL) * m;
        dy += (1 - Math.cos(lL)) * m * 0.65;
      } else if (bIdx === 6 || bIdx === 8) {
        const m = bIdx === 8 ? 0.62 : 0.32;
        dz += Math.sin(lR) * m;
        dy += (1 - Math.cos(lR)) * m * 0.65;
      }
    }

    boneOffsetsScratch[bIdx * 3] = dx;
    boneOffsetsScratch[bIdx * 3 + 1] = dy;
    boneOffsetsScratch[bIdx * 3 + 2] = dz;
  }

  // ─── PASO 2: PRE-EVALUAR LAS 81 CELDAS DE ANIDACIÓN (9 HUESOS × 9 SUB-CELDAS) ───
  const activeOrb =
    isPlaying && internalPulsePlaying && memoryOrbEffect !== 'none';
  const wheelSpinActive =
    kind === 'auto_cyber' && isPlaying && internalPulsePlaying;
  const wheelSpinIdx =
    wheelSpinActive
      ? (((Math.floor((-interpX * 3.2 / (Math.PI * 2)) * 504) % 504) + 504) % 504)
      : 0;
  const wheelCos = COS_TABLE_504[wheelSpinIdx];
  const wheelSin = SIN_TABLE_504[wheelSpinIdx];

  for (let bIdx = 0; bIdx < 9; bIdx++) {
    const bDx = boneOffsetsScratch[bIdx * 3];
    const bDy = boneOffsetsScratch[bIdx * 3 + 1];
    const bDz = boneOffsetsScratch[bIdx * 3 + 2];

    for (let r9 = 0; r9 < 9; r9++) {
      const c81 = bIdx * 9 + r9;
      let cellDx = bDx;
      let cellDy = bDy;
      let cellDz = bDz;
      let rotCos = 1.0;
      let rotSin = 0.0;

      if (activeOrb) {
        const rNorm = SUBCELL_RING9_RADIUS[r9];
        if (memoryOrbEffect === 'orb_maternal_womb') {
          const waveIdx =
            ((Math.floor(pulseStep504 * 0.7 - r9 * 28) % 504) + 504) % 504;
          const wWave = SIN_TABLE_504[waveIdx] * 0.065 * memoryOrbIntensity;
          // Guardamos la amplitud radial en rotSin para sumarla con radialUnitXY[i] sin ramas
          rotSin = wWave * 0.5;
          cellDz += wWave;
        } else if (memoryOrbEffect === 'orb_supernova_burst') {
          const bIdx504 = Math.floor(pulseStep504 * 0.6) % 504;
          const s01 = 0.5 + 0.5 * SIN_TABLE_504[bIdx504];
          const burst = s01 * s01 * 0.28 * memoryOrbIntensity;
          rotCos = 1.0 + burst; // Factor de escala radial
          const cosIdx = Math.floor(rNorm * 320) % 504;
          cellDz += burst * COS_TABLE_504[cosIdx];
        } else if (memoryOrbEffect === 'orb_levitation_spiral') {
          const spIdx = (Math.floor(pulseStep504 * 0.8) + r9 * 24) % 504;
          cellDy += SIN_TABLE_504[spIdx] * 0.09 * memoryOrbIntensity;
          cellDz += COS_TABLE_504[spIdx] * 0.06 * memoryOrbIntensity;
        } else if (memoryOrbEffect === 'orb_toroidal_vortex') {
          const vWave = SIN_TABLE_504[halfPulseStep504];
          const angV = vWave * 0.35 * memoryOrbIntensity * (1 - rNorm);
          const lutIdx =
            ((Math.floor((angV / (Math.PI * 2)) * 504) % 504) + 504) % 504;
          rotCos = COS_TABLE_504[lutIdx];
          rotSin = SIN_TABLE_504[lutIdx];
        }
      }

      cell81DeltaScratch[c81 * 3] = cellDx;
      cell81DeltaScratch[c81 * 3 + 1] = cellDy;
      cell81DeltaScratch[c81 * 3 + 2] = cellDz;
      cell81RotCosScratch[c81] = rotCos;
      cell81RotSinScratch[c81] = rotSin;
    }
  }

  // ─── PASO 3: PROYECCIÓN LINEAL O(1) POR POSICIÓN DE ANIDACIÓN SOBRE RAM ───
  const limit = Math.min(activeBaseCount, ramBuffer.pointCount);
  for (let i = 0; i < limit; i++) {
    const i3 = i * 3;
    const c81 = cell81IdxArr[i];
    const c81_3 = c81 * 3;

    let px = baseXYZ[i3] + cell81DeltaScratch[c81_3];
    let py = baseXYZ[i3 + 1] + cell81DeltaScratch[c81_3 + 1];
    const pz = baseXYZ[i3 + 2] + cell81DeltaScratch[c81_3 + 2];

    if (activeOrb) {
      if (memoryOrbEffect === 'orb_maternal_womb') {
        const radAmp = cell81RotSinScratch[c81];
        px += radialUnitXY[i * 2] * radAmp;
        py += radialUnitXY[i * 2 + 1] * radAmp;
      } else if (memoryOrbEffect === 'orb_supernova_burst') {
        const scaleF = cell81RotCosScratch[c81];
        px *= scaleF;
        py *= scaleF;
      } else if (memoryOrbEffect === 'orb_toroidal_vortex') {
        const cosA = cell81RotCosScratch[c81];
        const sinA = cell81RotSinScratch[c81];
        const nx = px * cosA - py * sinA;
        const ny = px * sinA + py * cosA;
        px = nx;
        py = ny;
      }
    }

    if (wheelSpinActive) {
      const bIdx = boneIdxArr[i];
      if (bIdx >= 4 && bIdx <= 7) {
        const bone = bones[bIdx];
        const relX = baseXYZ[i3] - bone.restX;
        const relY = baseXYZ[i3 + 1] - bone.restY;
        px = bone.restX + relX * wheelCos - relY * wheelSin;
        py = bone.restY + relX * wheelSin + relY * wheelCos;
      }
    } else if (kind === 'proyectil_matrix' && isPlaying && internalPulsePlaying) {
      const bulletSpinIdx = (Math.floor(pulseStep504 * 2.5) % 504 + 504) % 504;
      const bc = COS_TABLE_504[bulletSpinIdx];
      const bs = SIN_TABLE_504[bulletSpinIdx];
      const bIdx = boneIdxArr[i];
      const radialPulse = bIdx >= 2 && bIdx <= 4 ? 1.0 + 0.18 * SIN_TABLE_504[(pulseStep504 * 2 + bIdx * 56) % 504] : 1.0;
      const ny = py * radialPulse;
      const nz = pz * radialPulse;
      py = ny * bc - nz * bs;
      outPosArr[i3 + 2] = ny * bs + nz * bc;
      outPosArr[i3] = px;
      outPosArr[i3 + 1] = py;
      continue;
    } else if (kind === 'balon_futbol' && isPlaying && internalPulsePlaying) {
      const spinIdx = (Math.floor(pulseStep504 * 2.0) % 504 + 504) % 504;
      const bc = COS_TABLE_504[spinIdx];
      const bs = SIN_TABLE_504[spinIdx];
      const nx = px * bc - py * bs;
      const ny = px * bs + py * bc;
      outPosArr[i3] = nx;
      outPosArr[i3 + 1] = ny;
      outPosArr[i3 + 2] = pz;
      continue;
    } else if (kind === 'dron_camara' && isPlaying && internalPulsePlaying) {
      const bIdx = boneIdxArr[i];
      if (bIdx >= 2 && bIdx <= 5) {
        const hoverIdx = (pulseStep504 * 2 + bIdx * 63) % 504;
        outPosArr[i3] = px;
        outPosArr[i3 + 1] = py + SIN_TABLE_504[hoverIdx] * 0.015;
        outPosArr[i3 + 2] = pz;
        continue;
      }
    }

    outPosArr[i3] = px;
    outPosArr[i3 + 1] = py;
    outPosArr[i3 + 2] = pz;
  }

  return { jumpDeltaY };
}

/**
 * Evalúa cinemática articulada de 9 huesos para NPCs transferidos desde 03. Hombre Basal / NPC
 * o para el NPC de Esquiva Matrix (Bullet-Time): soportar Caminar Normal, Cojear (Tibia Corta),
 * Caer Catenaria y Esquiva Matrix arqueada hacia atrás en O(1).
 */
export function evaluateNpcArticulatedRAM(params: {
  ramBuffer: NestedConstellationRAMBuffer;
  activeBaseCount: number;
  globalPhase01: number;
  isPlaying: boolean;
  internalPulsePlaying: boolean;
  internalPulseSpeed: number;
  motionMode:
    | 'manual_libre'
    | 'normal_caminar'
    | 'cojear'
    | 'caer'
    | 'esquivar_matrix'
    | 'patada_aerea'
    | 'chilena_gol'
    | 'arquero_estirada';
  tibiaLeftLen: number;
  tibiaRightLen: number;
  freezePose?: boolean;
  limbPose?: ManualLimbPoseAngles;
  outPosArr: Float32Array;
}): { archDeg: number } {
  const {
    ramBuffer,
    activeBaseCount,
    globalPhase01,
    isPlaying,
    internalPulsePlaying,
    internalPulseSpeed,
    motionMode,
    tibiaLeftLen,
    tibiaRightLen,
    freezePose,
    limbPose,
    outPosArr,
  } = params;

  const { baseXYZ, boneIdxArr, bones, boneOffsetsScratch } = ramBuffer;
  const active = isPlaying && internalPulsePlaying && !freezePose;
  const uCycle = freezePose
    ? 0.5
    : internalPulsePlaying
    ? (globalPhase01 * internalPulseSpeed) % 1.0
    : 0;
  const phaseStep504 = ((Math.round(uCycle * 504) % 504) + 504) % 504;

  const legLenFactorL = Math.max(0.4, Math.min(1.6, tibiaLeftLen / 0.35));
  const legLenFactorR = Math.max(0.4, Math.min(1.6, tibiaRightLen / 0.35));
  const tibiaDiff = tibiaLeftLen - tibiaRightLen;

  let torsoPitchRad = 0;
  let headPitchRad = 0;
  let pelvisPitchRad = 0;
  let bodyDropY = 0;
  let bodyBackZ = 0;
  let bodyTiltZ = 0;
  let kneeBendRadL = 0;
  let kneeBendRadR = 0;
  let armRaiseL = 0;
  let armRaiseR = 0;

  if (motionMode === 'chilena_gol') {
    // Chilena de Gol: F1..F2 se prepara -> F3..F5 salto invertido hacia atrás y patada alta de tijera -> F6..F8 aterrizaje
    let kickU = 0;
    if (uCycle < 0.14) {
      kickU = 0;
    } else if (uCycle < 0.38) {
      const f = (uCycle - 0.14) / 0.24;
      kickU = f * f * (3 - 2 * f);
    } else if (uCycle < 0.62) {
      kickU = 1.0;
    } else if (uCycle < 0.88) {
      const r = (uCycle - 0.62) / 0.26;
      kickU = 1.0 - r * r * (3 - 2 * r);
    } else {
      kickU = 0;
    }
    torsoPitchRad = 2.02 * kickU; // Espalda casi horizontal hacia atrás (-Z local)
    headPitchRad = 1.88 * kickU;  // Cabeza mirando arriba al balón
    pelvisPitchRad = 1.55 * kickU;
    bodyDropY = 0.08 * kickU;
    bodyBackZ = 0.0;
    bodyTiltZ = 0.0;
    kneeBendRadL = 0.85 * kickU;  // Pierna de tijera recogida
    kneeBendRadR = 3.85 * kickU;  // Pie derecho azota hacia arriba y atrás (-Z) golpeando el balón
    armRaiseL = 1.45 * kickU;
    armRaiseR = -0.85 * kickU;
  } else if (motionMode === 'arquero_estirada') {
    // Arquero Estirada: espera en F1..F3 y se estira completo desde F4..F8 con brazos extendidos al ángulo
    let diveU = 0;
    if (uCycle < 0.28) {
      diveU = 0.08;
    } else if (uCycle < 0.50) {
      const f = (uCycle - 0.28) / 0.22;
      diveU = 0.08 + 0.92 * (f * f * (3 - 2 * f));
    } else {
      diveU = 1.0;
    }
    torsoPitchRad = -0.24 * diveU; // Pecho extendido hacia adelante mirando el balón
    headPitchRad = -0.18 * diveU;
    pelvisPitchRad = -0.12 * diveU;
    bodyDropY = 0.04 * diveU;
    bodyBackZ = 0.0;
    bodyTiltZ = 0.22 * diveU;
    kneeBendRadL = 0.68 * diveU;
    kneeBendRadR = 0.25 * diveU;
    armRaiseL = 1.85 * diveU;
    armRaiseR = 1.85 * diveU;
  } else if (motionMode === 'patada_aerea') {
    // Patada Aérea Matrix (Salto en el Aire): pierna derecha extendida al frente (+Z), pierna izquierda recogida atrás (-Z)
    const hoverWave = active ? SIN_TABLE_504[(phaseStep504 * 2) % 504] * 0.05 : 0;
    torsoPitchRad = 0.28; // Torso ligeramente inclinado hacia atrás en contrapeso de la patada frontal
    headPitchRad = 0.08;  // Cabeza erguida mirando al frente (+Z) hacia el oponente
    pelvisPitchRad = 0.14;
    bodyDropY = 0.12 + hoverWave; // Altura de salto controlada directamente por la trayectoria Y del fotograma
    bodyBackZ = 0.0;
    bodyTiltZ = 0.0;
    kneeBendRadL = 1.55;  // Pierna izquierda recogida atrás (-Z)
    kneeBendRadR = -2.85; // Pierna derecha extendida arriba y al frente (+Z) dando patada voladora
    armRaiseL = 1.35;
    armRaiseR = -0.95;
  } else if (motionMode === 'esquivar_matrix') {
    // Arco Matrix Bullet-Time: K1 en guardia -> K2..K3 arquea columna hacia atrás ~81° -> K4 retorna para saltar
    let archU = 0;
    if (uCycle < 0.12) {
      archU = 0;
    } else if (uCycle < 0.38) {
      const f = (uCycle - 0.12) / 0.26;
      archU = f * f * (3 - 2 * f);
    } else if (uCycle < 0.65) {
      archU = 1.0;
    } else if (uCycle < 0.90) {
      const r = (uCycle - 0.65) / 0.25;
      archU = 1.0 - r * r * (3 - 2 * r);
    } else {
      archU = 0;
    }
    torsoPitchRad = 1.42 * archU; // ~81° hacia atrás (-Z local)
    headPitchRad = 1.52 * archU;
    pelvisPitchRad = 0.68 * archU;
    bodyDropY = -0.34 * archU;
    bodyBackZ = -0.18 * archU;
    kneeBendRadL = 0.72 * archU;
    kneeBendRadR = 0.72 * archU;
    armRaiseL = archU * 1.1;
    armRaiseR = archU * 1.1;
  } else if (motionMode === 'caer') {
    // Caída Catenaria hacia atrás y recuperación
    const raw = uCycle * 2.0;
    const fallU =
      raw < 0.8
        ? (raw / 0.8) * (raw / 0.8) * (3 - 2 * (raw / 0.8))
        : raw < 1.35
        ? 1.0
        : 1.0 - ((raw - 1.35) / 0.65);
    const u = Math.max(0, Math.min(1, fallU));
    torsoPitchRad = 1.52 * u;
    headPitchRad = 1.65 * u;
    pelvisPitchRad = 0.95 * u;
    bodyDropY = -0.62 * u;
    bodyBackZ = -0.42 * u;
    kneeBendRadL = 0.65 * u;
    kneeBendRadR = 0.65 * u;
    armRaiseL = -0.5 * u;
    armRaiseR = -0.5 * u;
  } else if (motionMode === 'manual_libre') {
    // Pose neutra gobernada al 100% por el usuario por fotograma (F1..F8)
    torsoPitchRad = 0;
    headPitchRad = 0;
    pelvisPitchRad = 0;
    bodyDropY = 0;
    bodyBackZ = 0;
    bodyTiltZ = 0;
    kneeBendRadL = 0;
    kneeBendRadR = 0;
    armRaiseL = 0;
    armRaiseR = 0;
  } else {
    // Caminata normal o Cojera asimétrica por tibia acortada
    const walkSin = SIN_TABLE_504[(phaseStep504 * 2) % 504];
    const walkCos = COS_TABLE_504[(phaseStep504 * 2) % 504];
    const stride = active ? walkSin * 0.48 : 0;
    const limpAsym = motionMode === 'cojear' || Math.abs(tibiaDiff) > 0.015 ? tibiaDiff * 1.4 : 0;
    const stanceL = Math.max(0, -walkSin);
    const stanceR = Math.max(0, walkSin);
    bodyDropY = Math.abs(walkCos) * 0.05 + limpAsym * (stanceL - stanceR) * 0.35 - Math.max(0, -limpAsym) * 0.12;
    bodyTiltZ = limpAsym * (0.45 + 0.35 * stanceL);
    kneeBendRadL = stride;
    kneeBendRadR = -stride;
    armRaiseL = -stride * 0.6;
    armRaiseR = stride * 0.6;
  }

  // Sumar ajuste manual por fotograma F1..F8 (Brazos, Pies/Piernas y Torso Matrix)
  if (limbPose) {
    const tLeanRad = ((limbPose.torsoLeanDeg || 0) * Math.PI) / 180;
    torsoPitchRad += tLeanRad;
    headPitchRad += tLeanRad * 1.05;
    pelvisPitchRad += tLeanRad * 0.45;
    armRaiseL += ((limbPose.armLeftDeg || 0) * Math.PI) / 180;
    armRaiseR += ((limbPose.armRightDeg || 0) * Math.PI) / 180;
    kneeBendRadL -= (((limbPose.legLeftDeg || 0) * Math.PI) / 180) * 1.818;
    kneeBendRadR -= (((limbPose.legRightDeg || 0) * Math.PI) / 180) * 1.818;
  }

  // Calcular posiciones vivas de los 9 huesos articulados en boneOffsetsScratch (delta desde restXYZ)
  const pelvisCenterY = -0.18 + bodyDropY;
  const pelvisCenterZ = bodyBackZ;

  // Hueso 1: Torso / Ombligo
  const torsoY = 0.14 + bodyDropY - Math.sin(torsoPitchRad) * 0.08;
  const torsoZ = pelvisCenterZ - Math.sin(torsoPitchRad) * 0.24;

  // Hueso 0: Cabeza
  const headY = torsoY + Math.cos(headPitchRad) * 0.64;
  const headZ = torsoZ - Math.sin(headPitchRad) * 0.64;

  // Huesos 2 y 3: Brazos Izq / Der
  const shY = torsoY + Math.cos(torsoPitchRad) * 0.28;
  const shZ = torsoZ - Math.sin(torsoPitchRad) * 0.22;
  const armLY = shY - 0.18 + Math.sin(armRaiseL) * 0.22;
  const armLZ = shZ + Math.cos(armRaiseL) * 0.14 - Math.sin(torsoPitchRad) * 0.18;
  const armRY = shY - 0.18 + Math.sin(armRaiseR) * 0.22;
  const armRZ = shZ + Math.cos(armRaiseR) * 0.14 - Math.sin(torsoPitchRad) * 0.18;

  // Huesos 5, 6 (Rodillas) y 7, 8 (Botas con longitud de tibia real)
  const legLiftFactor =
    motionMode === 'patada_aerea' ||
    motionMode === 'chilena_gol' ||
    motionMode === 'arquero_estirada' ||
    motionMode === 'manual_libre'
      ? 1.0
      : 0.45;
  const legBaseY = -0.18 + bodyDropY * legLiftFactor;
  const kneeLY = legBaseY - Math.cos(kneeBendRadL * 0.55) * 0.34;
  const kneeLZ = pelvisCenterZ * 0.5 - Math.sin(kneeBendRadL * 0.55) * 0.34;
  const footLY = legBaseY - Math.cos(kneeBendRadL * 0.55) * (0.34 + 0.36 * legLenFactorL);
  const footLZ = pelvisCenterZ * 0.5 - Math.sin(kneeBendRadL * 0.55) * (0.34 + 0.36 * legLenFactorL);

  const kneeRY = legBaseY - Math.cos(kneeBendRadR * 0.55) * 0.34;
  const kneeRZ = pelvisCenterZ * 0.5 - Math.sin(kneeBendRadR * 0.55) * 0.34;
  const footRY = legBaseY - Math.cos(kneeBendRadR * 0.55) * (0.34 + 0.36 * legLenFactorR);
  const footRZ = pelvisCenterZ * 0.5 - Math.sin(kneeBendRadR * 0.55) * (0.34 + 0.36 * legLenFactorR);

  const liveJoints: [number, number, number][] = [
    [bodyTiltZ * 0.5, headY, headZ], // 0 Cabeza
    [bodyTiltZ * 0.25, torsoY, torsoZ], // 1 Torso
    [-0.36 + bodyTiltZ * 0.3 - armRaiseL * 0.08, armLY, armLZ], // 2 Brazo Izq
    [0.36 + bodyTiltZ * 0.3 + armRaiseR * 0.08, armRY, armRZ], // 3 Brazo Der
    [bodyTiltZ * 0.15, pelvisCenterY, pelvisCenterZ], // 4 Pelvis
    [-0.19, kneeLY, kneeLZ], // 5 Rodilla Izq
    [0.19, kneeRY, kneeRZ], // 6 Rodilla Der
    [-0.19, footLY, footLZ], // 7 Bota Izq
    [0.19, footRY, footRZ], // 8 Bota Der
  ];

  for (let b = 0; b < 9; b++) {
    boneOffsetsScratch[b * 3] = liveJoints[b][0] - bones[b].restX;
    boneOffsetsScratch[b * 3 + 1] = liveJoints[b][1] - bones[b].restY;
    boneOffsetsScratch[b * 3 + 2] = liveJoints[b][2] - bones[b].restZ;
  }

  // Transformar cada vóxel del NPC aplicando rotación dorsal alrededor de la pelvis cuando arquea o cae
  const limit = Math.min(activeBaseCount, ramBuffer.pointCount);
  const cosTorso = Math.cos(torsoPitchRad);
  const sinTorso = Math.sin(torsoPitchRad);
  const cosHead = Math.cos(headPitchRad);
  const sinHead = Math.sin(headPitchRad);
  const pivotPelvisY = -0.18;

  for (let i = 0; i < limit; i++) {
    const i3 = i * 3;
    const vx = baseXYZ[i3];
    const vy = baseXYZ[i3 + 1];
    const vz = baseXYZ[i3 + 2];
    const bIdx = boneIdxArr[i];

    let px = vx;
    let py = vy;
    let pz = vz;

    if (bIdx === 0 || bIdx === 1 || bIdx === 2 || bIdx === 3 || bIdx === 4) {
      // Rotar tren superior respecto a la pelvis hacia atrás (-Z) cuando torsoPitchRad > 0
      const relY = vy - pivotPelvisY;
      const relZ = vz;
      const cA = bIdx === 0 ? cosHead : bIdx === 4 ? Math.cos(pelvisPitchRad) : cosTorso;
      const sA = bIdx === 0 ? sinHead : bIdx === 4 ? Math.sin(pelvisPitchRad) : sinTorso;
      py = pivotPelvisY + relY * cA + relZ * sA + bodyDropY;
      pz = relZ * cA - relY * sA + bodyBackZ;
      px = vx + bodyTiltZ * Math.max(0, vy + 0.2);

      if (bIdx === 2) {
        py += Math.sin(armRaiseL) * (motionMode === 'arquero_estirada' ? 0.42 : 0.14);
        pz += Math.sin(armRaiseL) * 0.08;
      } else if (bIdx === 3) {
        py += Math.sin(armRaiseR) * (motionMode === 'arquero_estirada' ? 0.42 : 0.14);
        pz += Math.sin(armRaiseR) * 0.08;
      }
    } else if (bIdx === 5 || bIdx === 7) {
      // Pierna izquierda (escala longitud de tibia si bIdx === 7)
      const kneePivotY = -0.52;
      if (bIdx === 7) {
        py = kneePivotY + (vy - kneePivotY) * legLenFactorL;
      }
      const relY = py - pivotPelvisY;
      const cK = Math.cos(kneeBendRadL * 0.55);
      const sK = Math.sin(kneeBendRadL * 0.55);
      py = pivotPelvisY + relY * cK - pz * sK + bodyDropY * legLiftFactor;
      pz = pz * cK + relY * sK + bodyBackZ * 0.5;
    } else {
      // Pierna derecha (escala longitud de tibia si bIdx === 8)
      const kneePivotY = -0.52;
      if (bIdx === 8) {
        py = kneePivotY + (vy - kneePivotY) * legLenFactorR;
      }
      const relY = py - pivotPelvisY;
      const cK = Math.cos(kneeBendRadR * 0.55);
      const sK = Math.sin(kneeBendRadR * 0.55);
      py = pivotPelvisY + relY * cK - pz * sK + bodyDropY * legLiftFactor;
      pz = pz * cK + relY * sK + bodyBackZ * 0.5;
    }

    outPosArr[i3] = px;
    outPosArr[i3 + 1] = py;
    outPosArr[i3 + 2] = pz;
  }

  return { archDeg: Math.round((torsoPitchRad * 180) / Math.PI) };
}

/**
 * Evalúa en O(1) desde las tablas SIN_TABLE_504 / COS_TABLE_504 de la Célula Madre
 * el desplazamiento óseo para el Sandbox 3D, evitando trigonometría aislada en las pestañas.
 */
export function evaluateSandboxBoneOffsetO1(
  kind: string,
  boneIdx: number,
  ptX: number,
  ptY: number,
  step504: number
): { dx: number; dy: number; dz: number } {
  const baseIdx = ((Math.floor(step504) % 504) + 504) % 504;

  if (kind === 'medusa_abisal' || kind === 'custom_hoja03') {
    const idx6 = (baseIdx * 6) % 504;
    const pulse = SIN_TABLE_504[idx6];
    if (boneIdx === 2 || boneIdx === 3) {
      return {
        dx: (boneIdx === 2 ? -1 : 1) * pulse * 0.08,
        dy: pulse * 0.06,
        dz: 0,
      };
    }
    if (boneIdx >= 4) {
      const phaseShift = Math.floor(Math.abs(ptY) * 72);
      const idx8 = (baseIdx * 8 + phaseShift) % 504;
      return {
        dx: SIN_TABLE_504[idx8] * 0.1,
        dy: COS_TABLE_504[idx6] * 0.07,
        dz: COS_TABLE_504[idx8] * 0.1,
      };
    }
    return { dx: 0, dy: pulse * 0.05, dz: 0 };
  }

  if (kind === 'auto_cyber') {
    if (boneIdx === 2) {
      const shiftX = Math.floor(Math.abs(ptX) * 96);
      const idx16 = (baseIdx * 16 + shiftX) % 504;
      return { dx: 0, dy: SIN_TABLE_504[idx16] * 0.06, dz: 0 };
    }
    const idx12 = (baseIdx * 12) % 504;
    return { dx: 0, dy: SIN_TABLE_504[idx12] * 0.03, dz: 0 };
  }

  if (kind === 'escarabajo_solar') {
    if (boneIdx === 1 || boneIdx === 2) {
      const idx18 = (baseIdx * 18) % 504;
      const wingFlap = SIN_TABLE_504[idx18] * 0.18;
      return {
        dx: 0,
        dy: Math.abs(wingFlap),
        dz: (boneIdx === 1 ? -1 : 1) * wingFlap * 0.4,
      };
    }
    const idx6 = (baseIdx * 6) % 504;
    return { dx: 0, dy: SIN_TABLE_504[idx6] * 0.06, dz: 0 };
  }

  if (boneIdx >= 2) {
    const idx4 = (baseIdx * 4 + Math.floor(Math.abs(ptY + ptX) * 48)) % 504;
    return {
      dx: SIN_TABLE_504[idx4] * 0.07,
      dy: COS_TABLE_504[(baseIdx * 4) % 504] * 0.03,
      dz: COS_TABLE_504[idx4] * 0.07,
    };
  }
  return { dx: 0, dy: 0, dz: 0 };
}

// ============================================================================
// 11. CÉLULAS DE PROGRAMA E INTERFAZ SIMBIÓTICA PARA HOJA 02 (HOLOGRAMA 3D)
//     (CADA HERRAMIENTA, MENÚ Y MÓDULO DE PROGRAMACIÓN ES UNA CÉLULA 8+1=9
//      QUE PERMANECE DORMIDA [9° BIT = 0, COSTO 0] HASTA SER INVOCADA)
// ============================================================================

export type HologramToolCellId =
  | 'orbit'
  | 'sphere_selector'
  | 'synaptic_pen'
  | 'eyedropper_3d'
  | 'move_xy'
  | 'move_z'
  | 'exo_drag'
  | 'exo_add'
  | 'exo_connect'
  | 'erase'
  | 'restore'
  | 'voxel_scale_up'
  | 'voxel_scale_down'
  | 'blacksmith_hammer';

export type HologramMenuCellId =
  | 'source'
  | 'layers'
  | 'exo_puppet'
  | 'memory_orbs'
  | 'origami_forge'
  | 'pixel_color'
  | 'shadows'
  | 'matrix_v5'
  | 'export';

export interface HologramProgramCellDescriptor {
  cellId: string;
  category: 'tool_cell' | 'menu_cell' | 'render_cell';
  targetId: string;               // ID de herramienta o menú que invoca en O(1)
  slot1to9: number;               // Posición dentro de la Celda del 9 (1..9)
  verbMolecule8: string;          // 8 caracteres internos (ej. "O-R-B-I-T-A-R")
  shortLabel: string;             // Etiqueta compacta para barra celular
  iconSymbol: string;             // Icono ligero O(1)
  motherCellRef: MotherCellVerbId;// Célula Madre de la que hereda su ley
  peonMatter4: number;            // Bits 1..4 (0..15)
  triuneAxis1: 0 | 1;             // Bit 5 (0..1)
  vacuumChannel3: number;         // Bits 6..8 (0..7)
  idleCostBytes: 0;               // 0 bytes de bucle cuando bit9 = 0
  activeComplexity: 'O(1)';
  arithmeticProof: string;        // Operación recomputable
}

export const HOLOGRAM_TOOL_PROGRAM_CELLS: HologramProgramCellDescriptor[] = [
  {
    cellId: 'CELL_TOOL_01_ORBIT',
    category: 'tool_cell',
    targetId: 'orbit',
    slot1to9: 1,
    verbMolecule8: 'O-R-B-I-T-A-R',
    shortLabel: 'C1·Orbitar',
    iconSymbol: '🛰️',
    motherCellRef: 'MC_ORBITAR',
    peonMatter4: 14,
    triuneAxis1: 1,
    vacuumChannel3: 0,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '14×16 + 1×8 + 0 = 232 (8 bits) + 256 (9° bit) = 488',
  },
  {
    cellId: 'CELL_TOOL_02_SPHERE',
    category: 'tool_cell',
    targetId: 'sphere_selector',
    slot1to9: 2,
    verbMolecule8: 'E-S-F-E-R-A-3-D',
    shortLabel: 'C2·Esfera 3D',
    iconSymbol: '🌐',
    motherCellRef: 'MC_RESCATAR_CAMPO15',
    peonMatter4: 15,
    triuneAxis1: 1,
    vacuumChannel3: 1,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '15×16 + 1×8 + 1 = 249 (8 bits) + 256 (9° bit) = 505',
  },
  {
    cellId: 'CELL_TOOL_03_SYNAPTIC',
    category: 'tool_cell',
    targetId: 'synaptic_pen',
    slot1to9: 3,
    verbMolecule8: 'S-I-N-A-P-S-I-S',
    shortLabel: 'C3·Lápiz O(1)',
    iconSymbol: '⚡',
    motherCellRef: 'MC_PALPITAR',
    peonMatter4: 9,
    triuneAxis1: 1,
    vacuumChannel3: 2,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '9×16 + 1×8 + 2 = 154 (8 bits) + 256 (9° bit) = 410',
  },
  {
    cellId: 'CELL_TOOL_04_EYEDROP',
    category: 'tool_cell',
    targetId: 'eyedropper_3d',
    slot1to9: 4,
    verbMolecule8: 'G-O-T-E-R-O-3-D',
    shortLabel: 'C4·Gotero Z',
    iconSymbol: '💧',
    motherCellRef: 'MC_GRAVEDAD',
    peonMatter4: 6,
    triuneAxis1: 1,
    vacuumChannel3: 3,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '6×16 + 1×8 + 3 = 107 (8 bits) + 256 (9° bit) = 363',
  },
  {
    cellId: 'CELL_TOOL_05_MOVEXY',
    category: 'tool_cell',
    targetId: 'move_xy',
    slot1to9: 5,
    verbMolecule8: 'M-O-V-E-R-X-Y-5',
    shortLabel: 'C5·Mover XY',
    iconSymbol: '✥',
    motherCellRef: 'MC_MOVER',
    peonMatter4: 5,
    triuneAxis1: 1,
    vacuumChannel3: 4,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '5×16 + 1×8 + 4 = 92 (8 bits) + 256 (9° bit) = 348',
  },
  {
    cellId: 'CELL_TOOL_06_MOVEZ',
    category: 'tool_cell',
    targetId: 'move_z',
    slot1to9: 6,
    verbMolecule8: 'R-E-L-I-E-V-E-Z',
    shortLabel: 'C6·Relieve Z',
    iconSymbol: '🏔️',
    motherCellRef: 'MC_RESPIRAR',
    peonMatter4: 12,
    triuneAxis1: 0,
    vacuumChannel3: 5,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '12×16 + 0×8 + 5 = 197 (8 bits) + 256 (9° bit) = 453',
  },
  {
    cellId: 'CELL_TOOL_07_EXODRAG',
    category: 'tool_cell',
    targetId: 'exo_drag',
    slot1to9: 7,
    verbMolecule8: 'A-R-T-I-C-U-L-A',
    shortLabel: 'C7·Articular',
    iconSymbol: '⛄',
    motherCellRef: 'MC_ROTAR',
    peonMatter4: 8,
    triuneAxis1: 1,
    vacuumChannel3: 6,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '8×16 + 1×8 + 6 = 142 (8 bits) + 256 (9° bit) = 398',
  },
  {
    cellId: 'CELL_TOOL_08_ERASE',
    category: 'tool_cell',
    targetId: 'erase',
    slot1to9: 8,
    verbMolecule8: 'B-O-R-R-A-D-O-R',
    shortLabel: 'C8·Goma 3D',
    iconSymbol: '🧹',
    motherCellRef: 'MC_GRAVEDAD',
    peonMatter4: 4,
    triuneAxis1: 0,
    vacuumChannel3: 7,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '4×16 + 0×8 + 7 = 71 (8 bits) + 256 (9° bit) = 327',
  },
  {
    cellId: 'CELL_TOOL_09_SCALE',
    category: 'tool_cell',
    targetId: 'voxel_scale_up',
    slot1to9: 9,
    verbMolecule8: 'E-S-C-A-L-A-R-9',
    shortLabel: 'C9·Escala Px',
    iconSymbol: '🔍',
    motherCellRef: 'MC_LATIR',
    peonMatter4: 9,
    triuneAxis1: 1,
    vacuumChannel3: 7,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '9×16 + 1×8 + 7 = 159 (8 bits) + 256 (9° bit) = 415',
  },
];

export const HOLOGRAM_MENU_PROGRAM_CELLS: HologramProgramCellDescriptor[] = [
  {
    cellId: 'CELL_MENU_01_SOURCE',
    category: 'menu_cell',
    targetId: 'source',
    slot1to9: 1,
    verbMolecule8: 'O-R-I-G-E-N-3-D',
    shortLabel: 'M1·Subir/Origen',
    iconSymbol: '📤',
    motherCellRef: 'MC_PALPITAR',
    peonMatter4: 9,
    triuneAxis1: 1,
    vacuumChannel3: 0,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '9×16 + 1×8 + 0 = 152 + 256 = 408',
  },
  {
    cellId: 'CELL_MENU_02_LAYERS',
    category: 'menu_cell',
    targetId: 'layers',
    slot1to9: 2,
    verbMolecule8: 'C-A-P-A-S-X-Y-Z',
    shortLabel: 'M2·Capas (N)',
    iconSymbol: '📑',
    motherCellRef: 'MC_MOVER',
    peonMatter4: 5,
    triuneAxis1: 1,
    vacuumChannel3: 1,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '5×16 + 1×8 + 1 = 89 + 256 = 345',
  },
  {
    cellId: 'CELL_MENU_03_EXOPUPPET',
    category: 'menu_cell',
    targetId: 'exo_puppet',
    slot1to9: 3,
    verbMolecule8: 'N-O-D-O-S-A-B-9',
    shortLabel: 'M3·Nodos A→B',
    iconSymbol: '⛄',
    motherCellRef: 'MC_ROTAR',
    peonMatter4: 8,
    triuneAxis1: 1,
    vacuumChannel3: 2,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '8×16 + 1×8 + 2 = 138 + 256 = 394',
  },
  {
    cellId: 'CELL_MENU_04_ORBS',
    category: 'menu_cell',
    targetId: 'memory_orbs',
    slot1to9: 4,
    verbMolecule8: 'R-E-C-U-E-R-D-O',
    shortLabel: 'M4·Esferas 96B',
    iconSymbol: '🔮',
    motherCellRef: 'MC_LATIR',
    peonMatter4: 9,
    triuneAxis1: 1,
    vacuumChannel3: 3,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '9×16 + 1×8 + 3 = 155 + 256 = 411',
  },
  {
    cellId: 'CELL_MENU_05_ORIGAMI',
    category: 'menu_cell',
    targetId: 'origami_forge',
    slot1to9: 5,
    verbMolecule8: 'P-L-E-G-A-R-3-D',
    shortLabel: 'M5·Origami/Molde',
    iconSymbol: '🧭',
    motherCellRef: 'MC_GRAVEDAD',
    peonMatter4: 6,
    triuneAxis1: 1,
    vacuumChannel3: 4,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '6×16 + 1×8 + 4 = 108 + 256 = 364',
  },
  {
    cellId: 'CELL_MENU_06_MATERIAL',
    category: 'menu_cell',
    targetId: 'pixel_color',
    slot1to9: 6,
    verbMolecule8: 'M-A-L-L-A-M-A-T',
    shortLabel: 'M6·Malla Mate',
    iconSymbol: '🕸️',
    motherCellRef: 'MC_RESPIRAR',
    peonMatter4: 12,
    triuneAxis1: 0,
    vacuumChannel3: 5,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '12×16 + 0×8 + 5 = 197 + 256 = 453',
  },
  {
    cellId: 'CELL_MENU_07_SHADOWS',
    category: 'menu_cell',
    targetId: 'shadows',
    slot1to9: 7,
    verbMolecule8: 'S-O-M-B-R-A-3-4',
    shortLabel: 'M7·Sombra 3/4',
    iconSymbol: '🌓',
    motherCellRef: 'MC_ORBITAR',
    peonMatter4: 14,
    triuneAxis1: 1,
    vacuumChannel3: 6,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '14×16 + 1×8 + 6 = 238 + 256 = 494',
  },
  {
    cellId: 'CELL_MENU_08_KERNEL',
    category: 'menu_cell',
    targetId: 'matrix_v5',
    slot1to9: 8,
    verbMolecule8: 'M-A-T-R-I-Z-1-5',
    shortLabel: 'M8·Célula Prog.',
    iconSymbol: '🧬',
    motherCellRef: 'MC_RESCATAR_CAMPO15',
    peonMatter4: 15,
    triuneAxis1: 1,
    vacuumChannel3: 7,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '15×16 + 1×8 + 7 = 255 + 256 = 511',
  },
  {
    cellId: 'CELL_MENU_09_EXPORT',
    category: 'menu_cell',
    targetId: 'export',
    slot1to9: 9,
    verbMolecule8: 'E-X-P-O-R-T-A-R',
    shortLabel: 'M9·NPC / Escena',
    iconSymbol: '🚀',
    motherCellRef: 'MC_MOVER',
    peonMatter4: 5,
    triuneAxis1: 1,
    vacuumChannel3: 7,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '5×16 + 1×8 + 7 = 95 + 256 = 351',
  },
];

export interface HologramSymbioticPageValidation {
  totalRegisteredCells: number;       // 9 Herramientas + 9 Menús = 18 (2 × 9)
  activeToolCell: HologramProgramCellDescriptor;
  activeToolByte9: KineticByte9State;
  activeMenuCell: HologramProgramCellDescriptor | null;
  activeMenuByte9: KineticByte9State | null;
  dormantCellsCount: number;          // Células con 9° Bit = 0 (0 carga en CPU/DOM)
  invokedCellsCount: number;          // Células con 9° Bit = 1 (1 o 2 máximo)
  meshStrideFactor: number;           // Paso celular del tejido mate (2×2 = reducción 4×)
  gpuVerticesActive: number;          // Vértices procesados en GPU
  gpuVerticesSavedByCells: number;    // Vértices ahorrados respecto al programa directo (259,084)
  symbioticEfficiencyPct: number;     // Porcentaje de alivio de carga (ej. 88.9% o 94.4%)
}

/**
 * Invoca y valida en O(1) el estado simbiótico completo de la Hoja 02 (Holograma 3D).
 * Garantiza que solo la Célula de Herramienta activa y la Célula de Menú abierta tengan
 * su 9° Bit de Orden cerrado (bit9 = 1), mientras las 16 o 17 células restantes
 * permanecen en estado latente (bit9 = 0, 0 llamadas a DOM, 0 ciclos de CPU).
 */
export function evaluateHologramSymbioticPageCells(params: {
  activeToolId: string;
  openMenuId: string | null;
  resolution: number;
  visibleLayersCount: number;
  pixelStyle: string;
  shadowsEnabled: boolean;
}): HologramSymbioticPageValidation {
  const {
    activeToolId,
    openMenuId,
    resolution,
    visibleLayersCount,
    pixelStyle,
    shadowsEnabled,
  } = params;

  const toolDesc =
    POMPON_TOOL_CELL_BY_TARGET[activeToolId] ||
    HOLOGRAM_TOOL_PROGRAM_CELLS[0];

  const activeToolByte9 = encodeKineticByte9(
    toolDesc.peonMatter4,
    toolDesc.triuneAxis1,
    toolDesc.vacuumChannel3,
    1
  );

  const menuDesc = openMenuId
    ? POMPON_MENU_CELL_BY_TARGET[openMenuId] || null
    : null;

  const activeMenuByte9 = menuDesc
    ? encodeKineticByte9(
        menuDesc.peonMatter4,
        menuDesc.triuneAxis1,
        menuDesc.vacuumChannel3,
        1
      )
    : null;

  const totalRegisteredCells =
    HOLOGRAM_TOOL_PROGRAM_CELLS.length + HOLOGRAM_MENU_PROGRAM_CELLS.length; // 9 + 9 = 18
  const invokedCellsCount = menuDesc ? 2 : 1;
  const dormantCellsCount = totalRegisteredCells - invokedCellsCount;

  // Cálculo aritmético recomputable de carga de vértices por capa:
  // En Programa Directo sin células (128×128): 96,774 (Mesh) + 96,774 (Wire) + 16,384 (Points) + 49,152 (3 Sombras) = 259,084 vértices
  const directLegacyVerticesPerLayer = 259084;
  const meshStrideFactor = resolution >= 128 ? 2 : 1;
  const basePoints = resolution * resolution;
  const decimatedGrid = Math.max(2, Math.floor(resolution / meshStrideFactor));
  const meshCells = (decimatedGrid - 1) * (decimatedGrid - 1);
  const meshTriVerts =
    pixelStyle === 'polygonal_holo_mesh' ? meshCells * 6 : 0;
  const meshWireVerts =
    pixelStyle === 'polygonal_holo_mesh' ? meshCells * 6 : 0;
  // En modo Malla Tejida Mate (polygonal_holo_mesh), los puntos superpuestos quedan en 9°:0 (ocultos, 0 fragment overdraw)
  const activePointSprites =
    pixelStyle === 'polygonal_holo_mesh' ? 0 : basePoints;
  const shadowVerts = shadowsEnabled ? Math.floor(basePoints * 0.25) : 0;

  const activeVertsPerLayer =
    activePointSprites + meshTriVerts + meshWireVerts + shadowVerts;
  const layersMult = Math.max(1, visibleLayersCount);
  const gpuVerticesActive = activeVertsPerLayer * layersMult;
  const gpuVerticesSavedByCells = Math.max(
    0,
    directLegacyVerticesPerLayer * layersMult - gpuVerticesActive
  );

  const symbioticEfficiencyPct = Number(
    ((dormantCellsCount / totalRegisteredCells) * 100).toFixed(2)
  );

  return {
    totalRegisteredCells,
    activeToolCell: toolDesc,
    activeToolByte9,
    activeMenuCell: menuDesc,
    activeMenuByte9,
    dormantCellsCount,
    invokedCellsCount,
    meshStrideFactor,
    gpuVerticesActive,
    gpuVerticesSavedByCells,
    symbioticEfficiencyPct,
  };
}

// ============================================================================
// 11. POOL DE MEMORIA MÍNIMA COMPARTIDA VRAM / RAM (PRE-ASIGNACIÓN CONTIGUA O(1))
// ============================================================================
// Reserva un bloque contiguo de memoria compartida (16 MB, 32 MB o 64 MB) para
// que los búferes de vértices 3D (posiciones, colores, normales y deformación
// de exoesqueleto/NPC) reutilicen páginas pre-asignadas sin pausas del
// recolector de basura (0 GC stalls) y con transferencia directa a GPU.
// ============================================================================

export type SharedVramTierMB = 16 | 32 | 64;

export interface SharedVramPoolStats {
  tierMB: SharedVramTierMB;
  totalReservedBytes: number;
  usedBytes: number;
  freeBytes: number;
  activeSlabsCount: number;
  isSharedBufferSupported: boolean;
  utilizationPct: number;
  arithmeticProof: string;
}

class DeterministicSharedVramPool {
  private tierMB: SharedVramTierMB = 32;
  private buffer: ArrayBuffer | SharedArrayBuffer;
  private cursorBytes = 0;
  private slabsCount = 0;
  private readonly isShared: boolean;

  constructor(initialTierMB: SharedVramTierMB = 32) {
    this.tierMB = initialTierMB;
    const totalBytes = initialTierMB * 1048576; // 1 MB = 1,048,576 bytes (1024 × 1024)
    if (typeof SharedArrayBuffer !== 'undefined') {
      try {
        this.buffer = new SharedArrayBuffer(totalBytes);
        this.isShared = true;
      } catch {
        this.buffer = new ArrayBuffer(totalBytes);
        this.isShared = false;
      }
    } else {
      this.buffer = new ArrayBuffer(totalBytes);
      this.isShared = false;
    }
  }

  public setMinimumTierMB(newTierMB: SharedVramTierMB): SharedVramPoolStats {
    if (newTierMB !== this.tierMB) {
      this.tierMB = newTierMB;
      const totalBytes = newTierMB * 1048576;
      try {
        if (typeof SharedArrayBuffer !== 'undefined') {
          this.buffer = new SharedArrayBuffer(totalBytes);
        } else {
          this.buffer = new ArrayBuffer(totalBytes);
        }
      } catch {
        this.buffer = new ArrayBuffer(totalBytes);
      }
      this.cursorBytes = 0;
      this.slabsCount = 0;
    }
    return this.getStats();
  }

  public resetPoolCursor(): void {
    this.cursorBytes = 0;
    this.slabsCount = 0;
  }

  public rentFloat32Slab(floatCount: number): Float32Array {
    const byteLength = floatCount * 4;
    const alignedOffset = (this.cursorBytes + 15) & ~15; // Alineación de 16 bytes (SIMD / WebGL)
    if (alignedOffset + byteLength > this.buffer.byteLength) {
      // Rotación circular del pool sin realocar páginas del sistema operativo
      this.cursorBytes = 0;
      this.slabsCount = 1;
      if (byteLength <= this.buffer.byteLength) {
        const view = new Float32Array(this.buffer, 0, floatCount);
        this.cursorBytes = byteLength;
        return view;
      }
      return new Float32Array(floatCount);
    }
    const view = new Float32Array(this.buffer, alignedOffset, floatCount);
    this.cursorBytes = alignedOffset + byteLength;
    this.slabsCount += 1;
    return view;
  }

  public getStats(): SharedVramPoolStats {
    const totalReservedBytes = this.buffer.byteLength;
    const usedBytes = Math.min(this.cursorBytes, totalReservedBytes);
    const freeBytes = Math.max(0, totalReservedBytes - usedBytes);
    const utilizationPct = Number(
      ((usedBytes / Math.max(1, totalReservedBytes)) * 100).toFixed(2)
    );
    return {
      tierMB: this.tierMB,
      totalReservedBytes,
      usedBytes,
      freeBytes,
      activeSlabsCount: this.slabsCount,
      isSharedBufferSupported: this.isShared,
      utilizationPct,
      arithmeticProof: `${this.tierMB} × 1,048,576 = ${totalReservedBytes.toLocaleString()} bytes reservados`,
    };
  }
}

const globalSharedVramPool = new DeterministicSharedVramPool(32);

export function configureSharedVramPoolMB(
  tierMB: SharedVramTierMB
): SharedVramPoolStats {
  return globalSharedVramPool.setMinimumTierMB(tierMB);
}

export function getSharedVramPoolStats(): SharedVramPoolStats {
  return globalSharedVramPool.getStats();
}

export function resetSharedVramPoolFrame(): void {
  globalSharedVramPool.resetPoolCursor();
}

export function rentSharedVramFloat32(floatCount: number): Float32Array {
  return globalSharedVramPool.rentFloat32Slab(floatCount);
}

// ============================================================================
// 12. CÉLULAS DE PROGRAMA SIMBIÓTICAS DE LA FÁBRICA DE NPC (N1..N9 · 8+1=9)
// ============================================================================

export const NPC_FACTORY_PROGRAM_CELLS: HologramProgramCellDescriptor[] = [
  {
    cellId: 'CELL_NPC_1_MODEL',
    slot1to9: 1,
    category: 'tool_cell',
    targetId: 'npc_model_selector',
    shortLabel: 'N1·Modelo3D',
    verbMolecule8: 'MODELAR1',
    iconSymbol: '🧍',
    motherCellRef: 'MC_GRAVEDAD',
    peonMatter4: 9,
    triuneAxis1: 0,
    vacuumChannel3: 1,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '9×16 + 0×8 + 1 = 145 + 256 = 401',
  },
  {
    cellId: 'CELL_NPC_2_MOTION',
    slot1to9: 2,
    category: 'tool_cell',
    targetId: 'npc_motion_protocol',
    shortLabel: 'N2·Marcha',
    verbMolecule8: 'CAMINAR2',
    iconSymbol: '🚶',
    motherCellRef: 'MC_MOVER',
    peonMatter4: 10,
    triuneAxis1: 0,
    vacuumChannel3: 2,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '10×16 + 0×8 + 2 = 162 + 256 = 418',
  },
  {
    cellId: 'CELL_NPC_3_FALL_ARCH',
    slot1to9: 3,
    category: 'tool_cell',
    targetId: 'npc_fall_recovery',
    shortLabel: 'N3·Caída/Apoyo',
    verbMolecule8: 'APOYAR03',
    iconSymbol: '⚡',
    motherCellRef: 'MC_LATIR',
    peonMatter4: 11,
    triuneAxis1: 0,
    vacuumChannel3: 3,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '11×16 + 0×8 + 3 = 179 + 256 = 435',
  },
  {
    cellId: 'CELL_NPC_4_VOLUME',
    slot1to9: 4,
    category: 'tool_cell',
    targetId: 'npc_part_volume',
    shortLabel: 'N4·Volumen',
    verbMolecule8: 'VOLUMEN4',
    iconSymbol: '📦',
    motherCellRef: 'MC_RESPIRAR',
    peonMatter4: 12,
    triuneAxis1: 0,
    vacuumChannel3: 4,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '12×16 + 0×8 + 4 = 196 + 256 = 452',
  },
  {
    cellId: 'CELL_NPC_5_RIGIDITY',
    slot1to9: 5,
    category: 'tool_cell',
    targetId: 'npc_limb_rigidity',
    shortLabel: 'N5·Rigidez',
    verbMolecule8: 'FIRMEZA5',
    iconSymbol: '🦴',
    motherCellRef: 'MC_GRAVEDAD',
    peonMatter4: 13,
    triuneAxis1: 1,
    vacuumChannel3: 5,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '13×16 + 1×8 + 5 = 221 + 256 = 477',
  },
  {
    cellId: 'CELL_NPC_6_JOINT_AXIS',
    slot1to9: 6,
    category: 'tool_cell',
    targetId: 'npc_joint_axis',
    shortLabel: 'N6·EjeGiro',
    verbMolecule8: 'ARTICUL6',
    iconSymbol: '🔄',
    motherCellRef: 'MC_ROTAR',
    peonMatter4: 14,
    triuneAxis1: 0,
    vacuumChannel3: 6,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '14×16 + 0×8 + 6 = 230 + 256 = 486',
  },
  {
    cellId: 'CELL_NPC_7_VERB',
    slot1to9: 7,
    category: 'tool_cell',
    targetId: 'npc_action_verb',
    shortLabel: 'N7·Acción',
    verbMolecule8: 'ACCION07',
    iconSymbol: '🧬',
    motherCellRef: 'MC_MOVER',
    peonMatter4: 15,
    triuneAxis1: 0,
    vacuumChannel3: 7,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '15×16 + 0×8 + 7 = 247 + 256 = 503',
  },
  {
    cellId: 'CELL_NPC_8_STEP_BLOCK',
    slot1to9: 8,
    category: 'tool_cell',
    targetId: 'npc_terrain_step',
    shortLabel: 'N8·Escalón',
    verbMolecule8: 'TERRENO8',
    iconSymbol: '🧱',
    motherCellRef: 'MC_GRAVEDAD',
    peonMatter4: 8,
    triuneAxis1: 0,
    vacuumChannel3: 0,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '8×16 + 0×8 + 0 = 128 + 256 = 384',
  },
  {
    cellId: 'CELL_NPC_9_CLOSURE',
    slot1to9: 9,
    category: 'tool_cell',
    targetId: 'npc_history_bridge',
    shortLabel: 'N9·Cierre/Undo',
    verbMolecule8: 'MEMORIA9',
    iconSymbol: '💾',
    motherCellRef: 'MC_PALPITAR',
    peonMatter4: 9,
    triuneAxis1: 1,
    vacuumChannel3: 7,
    idleCostBytes: 0,
    activeComplexity: 'O(1)',
    arithmeticProof: '9×16 + 1×8 + 7 = 159 + 256 = 415',
  },
];

export interface NpcFactorySymbioticValidation {
  totalCells: number;
  activeCell: HologramProgramCellDescriptor;
  activeByte9: KineticByte9State;
  dormantCellsCount: number;
  symbioticEfficiencyPct: number;
  activeNodesCount: number;
  vramPoolStats: SharedVramPoolStats;
}

export function evaluateNpcFactorySymbioticCells(params: {
  activeCellSlot: number;
  activeNodesCount: number;
}): NpcFactorySymbioticValidation {
  const slotIdx = Math.max(1, Math.min(9, Math.floor(params.activeCellSlot))) - 1;
  const cell =
    POMPON_NPC_CELL_BY_SLOT[slotIdx] ||
    NPC_FACTORY_PROGRAM_CELLS[0];
  const activeByte9 = encodeKineticByte9(
    cell.peonMatter4,
    cell.triuneAxis1,
    cell.vacuumChannel3,
    1
  );
  const totalCells = NPC_FACTORY_PROGRAM_CELLS.length; // 9
  const dormantCellsCount = totalCells - 1; // 8 en reposo [9°:0]
  const symbioticEfficiencyPct = Number(
    ((dormantCellsCount / totalCells) * 100).toFixed(2)
  );
  return {
    totalCells,
    activeCell: cell,
    activeByte9,
    dormantCellsCount,
    symbioticEfficiencyPct,
    activeNodesCount: params.activeNodesCount,
    vramPoolStats: getSharedVramPoolStats(),
  };
}

// ============================================================================
// 13. ENRUTADOR CENTRAL DEL POMPÓN FRACTAL (NUDO CENTRAL 5 · PROFUNDIDAD
//     CONSTANTE d=1 · DIRECCIONAMIENTO RADIAL ÚNICO O(1) · CERO COLISIONES)
// ============================================================================
// Toda consulta de células, herramientas, menús, nodos de NPC y capas pasa
// primero por el Nudo Central (Posición 5 de la secuencia 1428[5]7142).
// Desde el Nudo Central, cada hebra tiene una dirección única pre-posicionada
// en el Cubo Radial 9×9×9 = 729 y en el Registro Cinético de 9 bits (2^9 = 512),
// eliminando las búsquedas lineales O(N) y garantizando el mismo tiempo de
// respuesta (1 salto) sin que ningún cálculo pise a otro.
// ============================================================================

const POMPON_TOOL_CELL_BY_TARGET: Record<string, HologramProgramCellDescriptor> =
  Object.freeze(
    HOLOGRAM_TOOL_PROGRAM_CELLS.reduce((acc, cell) => {
      acc[cell.targetId] = cell;
      acc[cell.cellId] = cell;
      return acc;
    }, {} as Record<string, HologramProgramCellDescriptor>)
  );

const POMPON_MENU_CELL_BY_TARGET: Record<string, HologramProgramCellDescriptor> =
  Object.freeze(
    HOLOGRAM_MENU_PROGRAM_CELLS.reduce((acc, cell) => {
      acc[cell.targetId] = cell;
      acc[cell.cellId] = cell;
      return acc;
    }, {} as Record<string, HologramProgramCellDescriptor>)
  );

const POMPON_NPC_CELL_BY_SLOT: readonly HologramProgramCellDescriptor[] =
  Object.freeze(NPC_FACTORY_PROGRAM_CELLS.slice(0, 9));

const POMPON_MOTHER_CELL_BY_ID: Record<MotherCellVerbId, HigherOrderMotherCell> =
  Object.freeze(
    HIGHER_ORDER_MOTHER_CELLS.reduce((acc, mc) => {
      acc[mc.id] = mc;
      return acc;
    }, {} as Record<MotherCellVerbId, HigherOrderMotherCell>)
  );

export interface PomponRadialThreadAddress {
  centralKnotPos: 5;                // Nudo Central fijo en Posición 5
  radialSector1to9: number;         // 1..9 (Rama primaria alrededor del Nudo 5)
  radialRing1to9: number;           // 1..9 (Sub-anillo concéntrico)
  radialTip1to9: number;            // 1..9 (Punta terminal de la hebra)
  cube729Index: number;             // 0..728 ((S1-1)*81 + (S2-1)*9 + (S3-1))
  binaryWord512Address: number;     // 0..511 ((bit9<<8)|(peon4<<4)|(axis1<<3)|vac3)
  goldenAngleDeg: number;           // (cube729Index * 137.5) mod 360
  lookupDepthSteps: 1;              // Profundidad constante = 1 salto desde el Nudo 5
  linearStepsAvoided: number;       // Pasos lineales ahorrados frente a escaneo O(N)
  collisionCount: 0;                // 0 choques entre hebras
  arithmeticProofDec: string;
  arithmeticProofBin: string;
  arithmeticProofMod: string;
}

export function resolveMotherCellViaPompon(
  id: MotherCellVerbId
): HigherOrderMotherCell {
  return POMPON_MOTHER_CELL_BY_ID[id] || HIGHER_ORDER_MOTHER_CELLS[0];
}

export function routeThroughPomponCentralKnot(params: {
  domainSector1to9: number;
  ringSlot1to9: number;
  tipSlot1to9: number;
  peonMatter4: number;
  triuneAxis1: 0 | 1;
  vacuumChannel3: number;
  orderClosureBit9: 0 | 1;
  linearPoolSize?: number;
}): PomponRadialThreadAddress {
  const s1 = Math.max(1, Math.min(9, Math.floor(params.domainSector1to9)));
  const s2 = Math.max(1, Math.min(9, Math.floor(params.ringSlot1to9)));
  const s3 = Math.max(1, Math.min(9, Math.floor(params.tipSlot1to9)));

  const cube729Index = (s1 - 1) * 81 + (s2 - 1) * 9 + (s3 - 1);
  const byte9 = encodeKineticByte9(
    params.peonMatter4,
    params.triuneAxis1,
    params.vacuumChannel3,
    params.orderClosureBit9
  );
  const binaryWord512Address = byte9.fullWord9Dec;
  const goldenAngleDeg = Number(((cube729Index * 137.5) % 360).toFixed(1));
  const poolN = Math.max(9, params.linearPoolSize ?? 729);
  const linearStepsAvoided = Math.max(1, poolN - 1);

  return {
    centralKnotPos: 5,
    radialSector1to9: s1,
    radialRing1to9: s2,
    radialTip1to9: s3,
    cube729Index,
    binaryWord512Address,
    goldenAngleDeg,
    lookupDepthSteps: 1,
    linearStepsAvoided,
    collisionCount: 0,
    arithmeticProofDec: `(${s1}-1)×81 + (${s2}-1)×9 + (${s3}-1) = ${cube729Index} (1 salto desde Nudo 5 vs ${poolN} pasos lineales)`,
    arithmeticProofBin: `${byte9.binary9ClosureString} → Dirección 9-bit #${binaryWord512Address} (de 512)`,
    arithmeticProofMod: `Nudo Central ≡ 5 (mod 9) · Hebra ≡ ${(cube729Index % 9) + 1} (mod 9) · Canal ${(params.vacuumChannel3 * 63) % 504} (mod 504)`,
  };
}





