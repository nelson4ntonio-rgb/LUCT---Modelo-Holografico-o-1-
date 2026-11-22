

export type CubicFaceKey = 'F' | 'B' | 'R' | 'L' | 'U' | 'D';
export type TetraDiagonalKey = 'D1' | 'D2' | 'D3' | 'D4';
export type ProjectionSlotKey = CubicFaceKey | TetraDiagonalKey;

export interface CubicFaceDefinition {
  id: CubicFaceKey;
  name: string;
  tag: string;
  vector: [number, number, number]; // Dirección de la normal
  eulerRotation: [number, number, number]; // Rotación en radianes para posicionar la cara en Three.js
  colorHex: string;
  colorName: string;
  opposite: CubicFaceKey;
  cyclicChannel: number; // 1, 4, 2, 8, 5, 7
  corePieceType: 'square_base' | 'l_joint' | 'master_anchor';
}

export interface TetraDiagonalDefinition {
  id: TetraDiagonalKey;
  name: string;
  tag: string;
  vector: [number, number, number]; // Dirección normalizada
  eulerRotation: [number, number, number];
  colorHex: string;
  vertexSigns: [number, number, number];
  oppositeDiagonal: TetraDiagonalKey;
}

export interface ProjectionSlotState {
  key: ProjectionSlotKey;
  name: string;
  enabled: boolean;
  imageSrc: string | null;
  depthWeight: number; // 0..2.0
  reliefCatenary: number; // Curvatura catenaria
  opacity: number;
  // Posicionamiento y rotación individual de la pieza en la grilla 3D
  offsetX: number; // -2.0 .. +2.0 u
  offsetY: number; // -2.0 .. +2.0 u
  offsetZ: number; // -2.0 .. +2.0 u
  rotX: number;    // -180° .. +180°
  rotY: number;    // -180° .. +180°
  rotZ: number;    // -180° .. +180°
  scale: number;   // 0.2 .. 2.5x
}

// ─── DEFINICIÓN DE LAS 6 CARAS CÚBICAS ORTOGONALES ───────────────────────────
export const CUBIC_FACES: Record<CubicFaceKey, CubicFaceDefinition> = {
  F: {
    id: 'F',
    name: 'Frontal (F)',
    tag: 'Frente Z+',
    vector: [0, 0, 1],
    eulerRotation: [0, 0, 0],
    colorHex: '#22c55e', // Verde estándar Rubik
    colorName: 'Verde',
    opposite: 'B',
    cyclicChannel: 1,
    corePieceType: 'square_base',
  },
  B: {
    id: 'B',
    name: 'Trasera (B)',
    tag: 'Atrás Z-',
    vector: [0, 0, -1],
    eulerRotation: [0, Math.PI, 0],
    colorHex: '#3b82f6', // Azul
    colorName: 'Azul',
    opposite: 'F',
    cyclicChannel: 4,
    corePieceType: 'square_base',
  },
  R: {
    id: 'R',
    name: 'Derecha (R)',
    tag: 'Lado X+',
    vector: [1, 0, 0],
    eulerRotation: [0, Math.PI / 2, 0],
    colorHex: '#ef4444', // Rojo
    colorName: 'Rojo',
    opposite: 'L',
    cyclicChannel: 2,
    corePieceType: 'square_base',
  },
  L: {
    id: 'L',
    name: 'Izquierda (L)',
    tag: 'Lado X-',
    vector: [-1, 0, 0],
    eulerRotation: [0, -Math.PI / 2, 0],
    colorHex: '#f97316', // Naranja
    colorName: 'Naranja',
    opposite: 'R',
    cyclicChannel: 8,
    corePieceType: 'l_joint',
  },
  U: {
    id: 'U',
    name: 'Superior (U)',
    tag: 'Arriba Y+',
    vector: [0, 1, 0],
    eulerRotation: [-Math.PI / 2, 0, 0],
    colorHex: '#f8fafc', // Blanco
    colorName: 'Blanco',
    opposite: 'D',
    cyclicChannel: 5,
    corePieceType: 'l_joint',
  },
  D: {
    id: 'D',
    name: 'Inferior (D)',
    tag: 'Abajo Y-',
    vector: [0, -1, 0],
    eulerRotation: [Math.PI / 2, 0, 0],
    colorHex: '#eab308', // Amarillo
    colorName: 'Amarillo',
    opposite: 'U',
    cyclicChannel: 7,
    corePieceType: 'master_anchor',
  },
};

// ─── DEFINICIÓN DE LAS 4 DIAGONALES TETRAÉDRICAS (PYRAMINX) ─────────────────
const INV_SQRT3 = 1 / Math.sqrt(3);

export const TETRA_DIAGONALS: Record<TetraDiagonalKey, TetraDiagonalDefinition> = {
  D1: {
    id: 'D1',
    name: 'Tetraedro D1 (+++)',
    tag: 'Vértice Pyraminx 1',
    vector: [INV_SQRT3, INV_SQRT3, INV_SQRT3],
    eulerRotation: [Math.PI / 4, Math.PI / 4, 0],
    colorHex: '#a855f7',
    vertexSigns: [1, 1, 1],
    oppositeDiagonal: 'D4',
  },
  D2: {
    id: 'D2',
    name: 'Tetraedro D2 (--+)',
    tag: 'Vértice Pyraminx 2',
    vector: [-INV_SQRT3, -INV_SQRT3, INV_SQRT3],
    eulerRotation: [-Math.PI / 4, -Math.PI / 4, 0],
    colorHex: '#ec4899',
    vertexSigns: [-1, -1, 1],
    oppositeDiagonal: 'D3',
  },
  D3: {
    id: 'D3',
    name: 'Tetraedro D3 (-+-)',
    tag: 'Vértice Pyraminx 3',
    vector: [-INV_SQRT3, INV_SQRT3, -INV_SQRT3],
    eulerRotation: [Math.PI / 4, -Math.PI / 4, 0],
    colorHex: '#06b6d4',
    vertexSigns: [-1, 1, -1],
    oppositeDiagonal: 'D2',
  },
  D4: {
    id: 'D4',
    name: 'Tetraedro D4 (+--)',
    tag: 'Vértice Pyraminx 4',
    vector: [INV_SQRT3, -INV_SQRT3, -INV_SQRT3],
    eulerRotation: [-Math.PI / 4, Math.PI / 4, 0],
    colorHex: '#10b981',
    vertexSigns: [1, -1, -1],
    oppositeDiagonal: 'D1',
  },
};

// ─── ANATOMÍA DE LAS 6 PIEZAS DEL NÚCLEO 2x2 (CENTROS) ─────────────────────
export interface CoreCenterPiece3D {
  id: string;
  name: string;
  type: 'square_base' | 'l_joint' | 'master_anchor';
  channel: number;
  color: string;
  relativePos: [number, number, number];
  size: [number, number, number];
}

export const CUBIC_CORE_CENTERS: CoreCenterPiece3D[] = [
  // 3 piezas casi cuadradas (bases)
  {
    id: 'core_sq_1',
    name: 'Centro Base F (Canal 1)',
    type: 'square_base',
    channel: 1,
    color: '#22c55e',
    relativePos: [0, 0, 0.28],
    size: [0.38, 0.38, 0.18],
  },
  {
    id: 'core_sq_2',
    name: 'Centro Base B (Canal 4)',
    type: 'square_base',
    channel: 4,
    color: '#3b82f6',
    relativePos: [0, 0, -0.28],
    size: [0.38, 0.38, 0.18],
  },
  {
    id: 'core_sq_3',
    name: 'Centro Base R (Canal 2)',
    type: 'square_base',
    channel: 2,
    color: '#ef4444',
    relativePos: [0.28, 0, 0],
    size: [0.18, 0.38, 0.38],
  },
  // 2 piezas tipo "L" (articulaciones)
  {
    id: 'core_l_1',
    name: 'Articulación L-1 (Canal 8)',
    type: 'l_joint',
    channel: 8,
    color: '#f97316',
    relativePos: [-0.22, 0.22, 0],
    size: [0.32, 0.32, 0.24],
  },
  {
    id: 'core_l_2',
    name: 'Articulación L-2 (Canal 5)',
    type: 'l_joint',
    channel: 5,
    color: '#f8fafc',
    relativePos: [0, 0.28, -0.2],
    size: [0.24, 0.32, 0.32],
  },
  // 1 pieza central maestra (núcleo ancla esférico)
  {
    id: 'core_master',
    name: 'Pivote Ancla Maestro (Canal 7)',
    type: 'master_anchor',
    channel: 7,
    color: '#eab308',
    relativePos: [0, -0.15, 0],
    size: [0.46, 0.46, 0.46],
  },
];

// ─── GENERADOR DE TEXTURA PROCEDURAL PARA CADA CARA DE CALIBRACIÓN ─────────
export function createProceduralFaceTexture(
  slotKey: ProjectionSlotKey,
  size: number = 256
): string {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const isDiagonal = slotKey.startsWith('D');
  const color = isDiagonal
    ? TETRA_DIAGONALS[slotKey as TetraDiagonalKey].colorHex
    : CUBIC_FACES[slotKey as CubicFaceKey].colorHex;
  const name = isDiagonal
    ? TETRA_DIAGONALS[slotKey as TetraDiagonalKey].name
    : CUBIC_FACES[slotKey as CubicFaceKey].name;

  // Fondo con gradiente radial hacia el centro
  const grad = ctx.createRadialGradient(size / 2, size / 2, 10, size / 2, size / 2, size * 0.7);
  grad.addColorStop(0, '#0f172a');
  grad.addColorStop(0.7, '#020617');
  grad.addColorStop(1, '#000000');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // Marco de color representativo de la cara
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, size - 16, size - 16);

  // Cuadrícula 2x2 o 3x3 de prueba
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.15)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(size / 2, 8);
  ctx.lineTo(size / 2, size - 8);
  ctx.moveTo(8, size / 2);
  ctx.lineTo(size - 8, size / 2);
  ctx.stroke();

  // Patrón geométrico central (Círculo o Triángulo)
  ctx.fillStyle = color;
  ctx.beginPath();
  if (isDiagonal) {
    // Triángulo Pyraminx
    ctx.moveTo(size / 2, size * 0.25);
    ctx.lineTo(size * 0.8, size * 0.75);
    ctx.lineTo(size * 0.2, size * 0.75);
    ctx.closePath();
  } else {
    // Círculo central de relieve
    ctx.arc(size / 2, size / 2, size * 0.28, 0, Math.PI * 2);
  }
  ctx.fill();

  // Letra grande de la cara
  ctx.fillStyle = '#000000';
  ctx.font = `bold ${Math.round(size * 0.22)}px monospace`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(slotKey, size / 2, size / 2);

  // Leyenda en la parte inferior
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px monospace';
  ctx.fillText(name, size / 2, size - 22);

  return canvas.toDataURL('image/png');
}

// ─── ESTADO INICIAL DE LOS 10 SLOTS DE PROYECCIÓN ───────────────────────────
export function createDefaultProjectionSlots(): Record<ProjectionSlotKey, ProjectionSlotState> {
  const slots: Record<string, ProjectionSlotState> = {};

  // 6 Caras Cúbicas
  (Object.keys(CUBIC_FACES) as CubicFaceKey[]).forEach((key) => {
    slots[key] = {
      key,
      name: CUBIC_FACES[key].name,
      enabled: true,
      imageSrc: null, // Se asigna proceduralmente o por upload
      depthWeight: 1.0,
      reliefCatenary: 0.35,
      opacity: 0.85,
      offsetX: 0,
      offsetY: 0,
      offsetZ: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      scale: 1.0,
    };
  });

  // 4 Diagonales Tetraédricas (Pyraminx)
  (Object.keys(TETRA_DIAGONALS) as TetraDiagonalKey[]).forEach((key) => {
    slots[key] = {
      key,
      name: TETRA_DIAGONALS[key].name,
      enabled: false, // Opcionales / deshabilitadas por defecto para no recargar si solo se quieren las 6 caras
      imageSrc: null,
      depthWeight: 0.85,
      reliefCatenary: 0.25,
      opacity: 0.7,
      offsetX: 0,
      offsetY: 0,
      offsetZ: 0,
      rotX: 0,
      rotY: 0,
      rotZ: 0,
      scale: 1.0,
    };
  });

  return slots as Record<ProjectionSlotKey, ProjectionSlotState>;
}

export const CYCLE_ROT6 = Object.freeze(
  Array.from({ length: 6 }, (_, k) => Math.floor((10 * (Math.pow(3, k) % 7)) / 7))
);

export type StimulusType = 'light_flash' | 'obstacle_hit' | 'thermal_flux' | 'mass_impulse';

export interface EnvironmentalStimulus {
  face: CubicFaceKey;
  type: StimulusType;
  intensity: number; // 0.1 .. 2.0
  timestamp?: number;
  description: string;
}

export interface AgentEquilibriumReaction {
  comDelta: [number, number, number]; // [X, Y, Z] desplazamiento del centro de masa
  angularTilt: [number, number, number]; // [Pitch, Yaw, Roll] en radianes
  thoraxOffset: [number, number, number]; // Compensación en Raíz / Tórax
  leftWingOffset: [number, number, number]; // Élitro izquierdo (airbrake compensador)
  rightWingOffset: [number, number, number]; // Élitro derecho (airbrake compensador)
  headOffset: [number, number, number]; // Orientación de cabeza / clípeo hacia el estímulo
}

export interface CubicEquilibriumSystem {
  faceEnergies: Record<CubicFaceKey, number>;
  channelEnergies: Record<number, number>;
  activeTransfer: {
    sourceFace: CubicFaceKey;
    targetFace: CubicFaceKey;
    viaJoint: CubicFaceKey;
    cycleSequence: number[];
    progress: number; // 0..1
  } | null;
  equilibriumPercent: number; // 100% = Homeostasis perfecta
  totalSystemEntropy: number;
  lastStimulus: EnvironmentalStimulus | null;
  agentReaction: AgentEquilibriumReaction;
}

export function createInitialEquilibriumSystem(): CubicEquilibriumSystem {
  return {
    faceEnergies: { F: 0, B: 0, R: 0, L: 0, U: 0, D: 0 },
    channelEnergies: { 1: 0, 4: 0, 2: 0, 8: 0, 5: 0, 7: 0 },
    activeTransfer: null,
    equilibriumPercent: 100,
    totalSystemEntropy: 0,
    lastStimulus: null,
    agentReaction: {
      comDelta: [0, 0, 0],
      angularTilt: [0, 0, 0],
      thoraxOffset: [0, 0, 0],
      leftWingOffset: [0, 0, 0],
      rightWingOffset: [0, 0, 0],
      headOffset: [0, 0, 0],
    },
  };
}

/**
 * Mapeo del canal cíclico a la cara cúbica correspondiente
 */
export const CHANNEL_TO_FACE_MAP: Record<number, CubicFaceKey> = {
  1: 'F', // Base ortogonal Frontal
  4: 'B', // Base ortogonal Trasera
  2: 'R', // Base ortogonal Derecha
  8: 'L', // Articulación L-1 Izquierda
  5: 'U', // Articulación L-2 Superior
  7: 'D', // Pivote Ancla Maestro Inferior
};

export function applyEnvironmentalStimulus(
  prevSys: CubicEquilibriumSystem,
  stimulus: EnvironmentalStimulus
): CubicEquilibriumSystem {
  const faceDef = CUBIC_FACES[stimulus.face];
  const oppositeFace = faceDef.opposite;
  const intensity = Math.min(2.5, Math.max(0.1, stimulus.intensity));

  const faceEnergies = { ...prevSys.faceEnergies };
  faceEnergies[stimulus.face] = intensity;

  const channelEnergies = { ...prevSys.channelEnergies };
  channelEnergies[faceDef.cyclicChannel] = intensity;

  // Cara opuesta recibe la contra-fuerza directa (reacción newtoniana)
  faceEnergies[oppositeFace] = intensity * 0.65;
  channelEnergies[CUBIC_FACES[oppositeFace].cyclicChannel] = intensity * 0.65;

  // Articulaciones intermedias L (canal 8) y U (canal 5) conducen el torque
  channelEnergies[8] += intensity * 0.45;
  channelEnergies[5] += intensity * 0.40;
  faceEnergies.L += intensity * 0.45;
  faceEnergies.U += intensity * 0.40;

  // Ancla maestro D (canal 7) absorbe y disipa el remanente en tierra
  channelEnergies[7] += intensity * 0.75;
  faceEnergies.D += intensity * 0.75;

  // Vector de la normal de la cara perturbada
  const [nx, ny, nz] = faceDef.vector;

  // Cálculo del contra-vector de masa (Centro de Masa opuesto al estímulo para restaurar equilibrio)
  const comFactor = 0.22 * intensity;
  const comDelta: [number, number, number] = [
    -nx * comFactor,
    -ny * comFactor,
    -nz * comFactor,
  ];

  // Cálculo de torque angular reactivo
  // Si viene de F (frente Z+): la cabeza gira hacia F (+Pitch para mirar), tórax retrocede (-Z)
  // Si viene de R (derecha X+): balancea élitro izquierdo para hacer contrapeso aerodinámico
  const angularTilt: [number, number, number] = [
    ny * 0.18 * intensity - nz * 0.14 * intensity,
    -nx * 0.22 * intensity,
    nx * 0.12 * intensity,
  ];

  // Reacción anatómica para Pepe Escarabajo / Marioneta Pinocho
  const thoraxOffset: [number, number, number] = [
    -nx * 0.18 * intensity,
    -ny * 0.15 * intensity,
    -nz * 0.18 * intensity,
  ];

  // Compensación de alas / élitros (Airbrake dinámico)
  const isRightHit = nx > 0.3;
  const isLeftHit = nx < -0.3;
  const isFrontHit = nz > 0.3;
  const isBackHit = nz < -0.3;

  let leftWingOffset: [number, number, number] = [0, 0, 0];
  let rightWingOffset: [number, number, number] = [0, 0, 0];

  if (isRightHit) {
    // Si golpea por derecha, élitro izquierdo abre para contrapesar la masa
    leftWingOffset = [-0.35 * intensity, -0.15 * intensity, 0.40 * intensity];
    rightWingOffset = [0.10 * intensity, 0.05 * intensity, -0.10 * intensity];
  } else if (isLeftHit) {
    // Si golpea por izquierda, élitro derecho abre para contrapesar
    leftWingOffset = [-0.10 * intensity, 0.05 * intensity, -0.10 * intensity];
    rightWingOffset = [0.35 * intensity, -0.15 * intensity, 0.40 * intensity];
  } else if (isFrontHit) {
    // Ambos élitros despliegan en V de amortiguación
    leftWingOffset = [-0.25 * intensity, -0.10 * intensity, 0.30 * intensity];
    rightWingOffset = [0.25 * intensity, -0.10 * intensity, 0.30 * intensity];
  } else if (isBackHit) {
    // Élitros se repliegan y cabeza se encoge
    leftWingOffset = [0.05 * intensity, 0.08 * intensity, -0.15 * intensity];
    rightWingOffset = [-0.05 * intensity, 0.08 * intensity, -0.15 * intensity];
  }

  // Cabeza se orienta hacia el estímulo para inspeccionar la perturbación
  const headOffset: [number, number, number] = [
    nx * 0.25 * intensity,
    ny * 0.18 * intensity,
    nz * 0.22 * intensity,
  ];

  const totalEnergy = Object.values(faceEnergies).reduce((sum, v) => sum + v, 0);
  const equilibriumPercent = Math.max(15, Math.round(100 - totalEnergy * 18));

  return {
    faceEnergies,
    channelEnergies,
    activeTransfer: {
      sourceFace: stimulus.face,
      targetFace: oppositeFace,
      viaJoint: faceDef.corePieceType === 'square_base' ? 'L' : 'D',
      cycleSequence: [
        faceDef.cyclicChannel,
        CUBIC_FACES[oppositeFace].cyclicChannel,
        8,
        5,
        7,
      ],
      progress: 0,
    },
    equilibriumPercent,
    totalSystemEntropy: totalEnergy,
    lastStimulus: stimulus,
    agentReaction: {
      comDelta,
      angularTilt,
      thoraxOffset,
      leftWingOffset,
      rightWingOffset,
      headOffset,
    },
  };
}

/**
 * Da un paso de simulación en el tiempo (dt en segundos):
 * Disipa la perturbación armónicamente mediante amortiguamiento catenario
 * devolviendo el sistema al 100% de equilibrio (homeostasis).
 */
export function stepEquilibriumSimulation(
  sys: CubicEquilibriumSystem,
  dt: number
): CubicEquilibriumSystem {
  if (sys.equilibriumPercent >= 99.8 && sys.totalSystemEntropy <= 0.005) {
    // Ya está en equilibrio completo
    return sys;
  }

  // Tasa de disipación catenaria e^(-gamma * dt)
  const dampingFactor = Math.exp(-2.2 * dt);

  const faceEnergies = { ...sys.faceEnergies };
  let totalEnergy = 0;
  (Object.keys(faceEnergies) as CubicFaceKey[]).forEach((k) => {
    faceEnergies[k] *= dampingFactor;
    if (faceEnergies[k] < 0.001) faceEnergies[k] = 0;
    totalEnergy += faceEnergies[k];
  });

  const channelEnergies = { ...sys.channelEnergies };
  Object.keys(channelEnergies).forEach((ch) => {
    const num = Number(ch);
    channelEnergies[num] *= dampingFactor;
    if (channelEnergies[num] < 0.001) channelEnergies[num] = 0;
  });

  // Retorno suave del centro de masa y articulaciones a reposo (0,0,0)
  const decayVec = (v: [number, number, number]): [number, number, number] => [
    v[0] * dampingFactor,
    v[1] * dampingFactor,
    v[2] * dampingFactor,
  ];

  const agentReaction: AgentEquilibriumReaction = {
    comDelta: decayVec(sys.agentReaction.comDelta),
    angularTilt: decayVec(sys.agentReaction.angularTilt),
    thoraxOffset: decayVec(sys.agentReaction.thoraxOffset),
    leftWingOffset: decayVec(sys.agentReaction.leftWingOffset),
    rightWingOffset: decayVec(sys.agentReaction.rightWingOffset),
    headOffset: decayVec(sys.agentReaction.headOffset),
  };

  const equilibriumPercent = Math.min(100, Math.round(100 - totalEnergy * 18));

  let activeTransfer = sys.activeTransfer;
  if (activeTransfer) {
    const nextProg = activeTransfer.progress + dt * 1.5;
    if (nextProg >= 1.0) {
      activeTransfer = null;
    } else {
      activeTransfer = { ...activeTransfer, progress: nextProg };
    }
  }

  return {
    ...sys,
    faceEnergies,
    channelEnergies,
    activeTransfer,
    equilibriumPercent,
    totalSystemEntropy: totalEnergy,
    agentReaction,
  };
}

/**
 * Catálogo de Estímulos Ambientales Preconfigurados
 */
export const PRESET_ENVIRONMENTAL_STIMULI: {
  id: string;
  name: string;
  face: CubicFaceKey;
  type: StimulusType;
  intensity: number;
  description: string;
  icon: string;
}[] = [
  {
    id: 'stim_front_light',
    name: '⚡ Luz Intensa Frontal (F)',
    face: 'F',
    type: 'light_flash',
    intensity: 1.4,
    description: 'Destello fotónico en cara F; propaga 1→4 (opuesto B), articula por L(8) y ancla en D(7).',
    icon: '☀️',
  },
  {
    id: 'stim_right_hit',
    name: '💥 Impacto Lateral Derecho (R)',
    face: 'R',
    type: 'obstacle_hit',
    intensity: 1.6,
    description: 'Obstáculo detectado en R; élitro izquierdo abre como airbrake aerodinámico para equilibrar.',
    icon: '🥊',
  },
  {
    id: 'stim_thermal_up',
    name: '🌪️ Flujo Térmico Superior (U)',
    face: 'U',
    type: 'thermal_flux',
    intensity: 1.2,
    description: 'Perturbación vertical en articulación U (canal 5); traslada carga hacia pivote ancla D (canal 7).',
    icon: '🔥',
  },
  {
    id: 'stim_back_thrust',
    name: '🌑 Empuje Cinético Trasero (B)',
    face: 'B',
    type: 'mass_impulse',
    intensity: 1.5,
    description: 'Empuje posterior en canal 4; contra-fuerza frontal proyectada a F e inclinación de tórax.',
    icon: '🚀',
  },
  {
    id: 'stim_left_hit',
    name: '⚡ Ráfaga Angular Izquierda (L)',
    face: 'L',
    type: 'obstacle_hit',
    intensity: 1.3,
    description: 'Torsión en la articulación angular L (canal 8); disipa a través de U(5) hacia el ancla maestro D.',
    icon: '🌪️',
  },
  {
    id: 'stim_ground_anchor',
    name: '⚓ Pulso Basal Ancla (D)',
    face: 'D',
    type: 'mass_impulse',
    intensity: 1.0,
    description: 'Vibración en base de sustentación D (canal 7); reajusta rigidez vertical del agente.',
    icon: '⚓',
  },
];

