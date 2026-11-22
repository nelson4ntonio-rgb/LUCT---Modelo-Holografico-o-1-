import React, { useState, useEffect, useRef } from 'react';
import {
  Camera,
  Upload,
  Scan,
  Layers,
  Plus,
  Trash2,
  CheckCircle2,
  Send,
  MessageSquare,
  Sparkles,
  Database,
  ArrowRight,
  GitMerge,
  Eye,
  Cpu,
  RotateCcw,
  Hash,
  Orbit,
} from 'lucide-react';
import {
  extractPolygonsFromCanvas,
  renderDemoScenario,
  DetectedShapePolygon,
} from '../kernel/luct_vision_vault';

// ─── VOCABULARIO BASE (~100 PALABRAS FRECUENTES DEL ESPAÑOL) ─────────────────
export interface RelationalVerb {
  verb: string;
  weight: number;
  roleType: 'UBICACION' | 'IDENTIDAD' | 'EXISTENCIA' | 'ACCION';
}

export const CORE_RELATIONAL_VERBS: RelationalVerb[] = [
  { verb: 'está en', weight: 36, roleType: 'UBICACION' },
  { verb: 'es', weight: 63, roleType: 'IDENTIDAD' },
  { verb: 'hay en', weight: 45, roleType: 'EXISTENCIA' },
  { verb: 'tiene', weight: 54, roleType: 'EXISTENCIA' },
  { verb: 'vive en', weight: 36, roleType: 'UBICACION' },
  { verb: 'funciona en', weight: 72, roleType: 'ACCION' },
  { verb: 'acompaña a', weight: 27, roleType: 'UBICACION' },
];

export type SpatialSlotRole =
  | 'FOCAL_CENTRO'
  | 'PERIFERICO_IZQ'
  | 'PERIFERICO_DER'
  | 'CONTENEDOR';

export interface ChainedSentenceRow {
  id: string;
  subject: string;
  verb: string;
  objectContext: string;
  spatialRole: SpatialSlotRole;
  polygonPoints?: { x: number; y: number }[];
  polygonColor?: string;
  vertexCount?: number;
}

export interface LearnedContextMolecule {
  id: string;
  title: string;
  rootContext: string;
  scenarioSource: string;
  compositeLogoType?: 'youtube_block' | 'parque_block' | 'custom_block';
  rows: ChainedSentenceRow[];
  createdAt: number;
}

// ─── EMPAQUETADO DE PALABRA COMO ASCII PURO (NÚMERO + CONDICIÓN FRACTAL) ─────
export interface PackagedWordCell {
  rawWord: string;
  cleanWord: string;
  asciiCodes: number[];
  asciiWeight: number; // Suma decimal pura de bytes ASCII
  fractalRoot9: number; // Raíz digital Mod 9 (1..9) -> Posición en Célula de Oración
  grammaticalRole: 'CONECTOR_PIVOTE' | 'OPERADOR_VERBO' | 'BLOQUE_MEMORIA' | 'MODIFICADOR';
  matchedBlockName?: string;
  matchedMoleculeId?: string;
  resonanceSimilarity?: number;
}

export interface ChatTurn {
  id: string;
  sender: 'user' | 'bot';
  text: string;
  perspectiveCode?: '36 (Directa)' | '63 (Espejo)';
  packagedWords?: PackagedWordCell[];
  activatedMolecules?: string[];
  substitutionNote?: string;
  chainedTrace?: string[];
  timestamp: string;
}

export interface SpatialCanvasState {
  mode:
    | 'MIRROR_YOUTUBE_IN_PARQUE' // "youtube en el parque" -> Parque es contenedor, Bloque YouTube reemplaza al Niño
    | 'FUSION_NINO_IN_YOUTUBE'   // "niño en youtube" -> YouTube es contenedor, Niño reemplaza al Botón Play
    | 'SINGLE_YOUTUBE'
    | 'SINGLE_PARQUE'
    | 'CUSTOM_BLOCK_FUSION';
  perspectiveWeight: 36 | 63;
  containerContext: string;
  containerMoleculeId: string;
  focalSubject: string;
  focalIsCompositeYoutube?: boolean;
  replacedSubject?: string;
  focalPoints: { x: number; y: number }[];
  focalColor: string;
  peripheralLeft?: {
    label: string;
    points: { x: number; y: number }[];
    color: string;
  };
  peripheralRight?: {
    label: string;
    points: { x: number; y: number }[];
    color: string;
  };
  activeChains: string[];
  packagedSentenceCells: PackagedWordCell[];
  resonanceScore: number;
}

const STORAGE_KEY_CONTEXT_MOLECULES = 'LUCT_CHAINED_CONTEXT_MOLECULES_V3';

// ─── MOLÉCULAS BASE: FOTO 1 (YOUTUBE) Y FOTO 2 (PARQUE) ──────────────────────
const INITIAL_MOLECULES: LearnedContextMolecule[] = [
  {
    id: 'mol_youtube_context',
    title: 'Foto 1: Bloque YouTube (Reproductor Web)',
    rootContext: 'youtube',
    scenarioSource: 'youtube_ui',
    compositeLogoType: 'youtube_block',
    createdAt: Date.now() - 3600000,
    rows: [
      {
        id: 'row_yt_1',
        subject: 'el boton play',
        verb: 'está en',
        objectContext: 'youtube',
        spatialRole: 'FOCAL_CENTRO',
        polygonColor: '#ffffff',
        vertexCount: 3,
        polygonPoints: [
          { x: 0.15, y: 0.1 },
          { x: 0.9, y: 0.5 },
          { x: 0.15, y: 0.9 },
        ],
      },
      {
        id: 'row_yt_2',
        subject: 'youtube',
        verb: 'está en',
        objectContext: 'el navegador',
        spatialRole: 'CONTENEDOR',
        polygonColor: '#ef4444',
        vertexCount: 4,
        polygonPoints: [
          { x: 0.05, y: 0.15 },
          { x: 0.95, y: 0.15 },
          { x: 0.95, y: 0.85 },
          { x: 0.05, y: 0.85 },
        ],
      },
      {
        id: 'row_yt_3',
        subject: 'el navegador',
        verb: 'está en',
        objectContext: 'un computador',
        spatialRole: 'CONTENEDOR',
      },
      {
        id: 'row_yt_4',
        subject: 'computador',
        verb: 'es',
        objectContext: 'una maquina',
        spatialRole: 'CONTENEDOR',
      },
    ],
  },
  {
    id: 'mol_parque_context',
    title: 'Foto 2: Bloque Parque (Niño, Árboles y Juegos)',
    rootContext: 'el parque',
    scenarioSource: 'parque_nino',
    compositeLogoType: 'parque_block',
    createdAt: Date.now() - 1800000,
    rows: [
      {
        id: 'row_pk_1',
        subject: 'un niño',
        verb: 'está en',
        objectContext: 'el parque',
        spatialRole: 'FOCAL_CENTRO',
        polygonColor: '#38bdf8',
        vertexCount: 6,
        polygonPoints: [
          { x: 0.5, y: 0.08 },
          { x: 0.85, y: 0.35 },
          { x: 0.72, y: 0.92 },
          { x: 0.5, y: 0.72 },
          { x: 0.28, y: 0.92 },
          { x: 0.15, y: 0.35 },
        ],
      },
      {
        id: 'row_pk_2',
        subject: 'el parque',
        verb: 'es',
        objectContext: 'un conjunto de arboles',
        spatialRole: 'CONTENEDOR',
      },
      {
        id: 'row_pk_3',
        subject: 'el arbol',
        verb: 'está en',
        objectContext: 'el parque',
        spatialRole: 'PERIFERICO_IZQ',
        polygonColor: '#22c55e',
        vertexCount: 5,
        polygonPoints: [
          { x: 0.5, y: 0.05 },
          { x: 0.92, y: 0.55 },
          { x: 0.65, y: 0.95 },
          { x: 0.35, y: 0.95 },
          { x: 0.08, y: 0.55 },
        ],
      },
      {
        id: 'row_pk_4',
        subject: 'juegos',
        verb: 'hay en',
        objectContext: 'el parque',
        spatialRole: 'PERIFERICO_DER',
        polygonColor: '#f59e0b',
        vertexCount: 4,
        polygonPoints: [
          { x: 0.15, y: 0.15 },
          { x: 0.85, y: 0.15 },
          { x: 0.95, y: 0.9 },
          { x: 0.05, y: 0.9 },
        ],
      },
    ],
  },
];

// ─── FUNCIONES ARITMÉTICAS DE EMPAQUETADO ASCII PURO Y RESONANCIA ────────────
export function computePureAsciiPackage(word: string): {
  clean: string;
  codes: number[];
  sum: number;
  root9: number;
} {
  const clean = word
    .trim()
    .toLowerCase()
    .replace(/[.,;!?¿¡"']/g, '');
  const codes: number[] = [];
  let sum = 0;
  for (let i = 0; i < clean.length; i++) {
    const c = clean.charCodeAt(i);
    codes.push(c);
    sum += c;
  }
  const root9 = sum === 0 ? 0 : ((sum - 1) % 9) + 1;
  return { clean, codes, sum, root9 };
}

// Compara dos palabras empaquetadas como números ASCII + superposición de caracteres
// Permite que "yotube" (ASCII 664, R9=7) resuene con "youtube" (ASCII 781, R9=7)
function computeAsciiWordResonance(wordA: string, wordB: string): number {
  const pkgA = computePureAsciiPackage(wordA);
  const pkgB = computePureAsciiPackage(wordB);
  if (!pkgA.clean || !pkgB.clean) return 0;
  if (pkgA.clean === pkgB.clean) return 100;

  // Coincidencia de borde inicial y final + proporción de letras compartidas
  let shared = 0;
  const usedB = new Array(pkgB.clean.length).fill(false);
  for (let i = 0; i < pkgA.clean.length; i++) {
    for (let j = 0; j < pkgB.clean.length; j++) {
      if (!usedB[j] && pkgA.clean[i] === pkgB.clean[j]) {
        shared++;
        usedB[j] = true;
        break;
      }
    }
  }
  const maxLen = Math.max(pkgA.clean.length, pkgB.clean.length);
  const charOverlap = (shared / maxLen) * 100;

  // Bono si comparten la misma raíz digital Mod 9 (ej. 'u' = 117 = 9*13 no altera el Mod 9)
  const mod9Bonus = pkgA.root9 === pkgB.root9 ? 12 : 0;
  const startsSame = pkgA.clean[0] === pkgB.clean[0] ? 10 : 0;

  return Math.min(99, Math.round(charOverlap * 0.8 + mod9Bonus + startsSame));
}

const STOP_MODIFIERS = new Set([
  'el', 'la', 'los', 'las', 'un', 'una', 'unos', 'unas', 'puede', 'puedes',
  'pensar', 'piensa', 'recuerda', 'imagina', 'ver', 'pon', 'cambia', 'cruza',
  'que', 'como', 'si', 'del', 'al', 'y', 'o'
]);

const PIVOT_PREPOSITIONS = new Set(['en', 'dentro', 'sobre', 'con']);
const VERB_TOKENS = new Set(['está', 'esta', 'es', 'hay', 'tiene', 'vive']);

// Empaqueta cada palabra de una oración en una Célula Numérica ASCII y localiza su bloque en memoria
export function packageSentenceIntoCells(
  sentence: string,
  molecules: LearnedContextMolecule[]
): PackagedWordCell[] {
  const rawTokens = sentence
    .trim()
    .split(/\s+/)
    .filter((t) => t.length > 0);

  // Construir catálogo de tokens clave conocidos en las moléculas
  const catalog: {
    keyword: string;
    fullLabel: string;
    moleculeId: string;
  }[] = [];

  molecules.forEach((mol) => {
    const rootWords = mol.rootContext
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => !STOP_MODIFIERS.has(w));
    rootWords.forEach((rw) => {
      catalog.push({
        keyword: rw,
        fullLabel: mol.rootContext,
        moleculeId: mol.id,
      });
    });

    mol.rows.forEach((r) => {
      r.subject
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => !STOP_MODIFIERS.has(w))
        .forEach((sw) => {
          catalog.push({
            keyword: sw,
            fullLabel: r.subject,
            moleculeId: mol.id,
          });
        });
      r.objectContext
        .toLowerCase()
        .split(/\s+/)
        .filter((w) => !STOP_MODIFIERS.has(w))
        .forEach((ow) => {
          catalog.push({
            keyword: ow,
            fullLabel: r.objectContext,
            moleculeId: mol.id,
          });
        });
    });
  });

  return rawTokens.map((raw) => {
    const pkg = computePureAsciiPackage(raw);

    if (PIVOT_PREPOSITIONS.has(pkg.clean)) {
      return {
        rawWord: raw,
        cleanWord: pkg.clean,
        asciiCodes: pkg.codes,
        asciiWeight: pkg.sum,
        fractalRoot9: pkg.root9,
        grammaticalRole: 'CONECTOR_PIVOTE',
      };
    }

    if (VERB_TOKENS.has(pkg.clean)) {
      return {
        rawWord: raw,
        cleanWord: pkg.clean,
        asciiCodes: pkg.codes,
        asciiWeight: pkg.sum,
        fractalRoot9: pkg.root9,
        grammaticalRole: 'OPERADOR_VERBO',
      };
    }

    if (STOP_MODIFIERS.has(pkg.clean)) {
      return {
        rawWord: raw,
        cleanWord: pkg.clean,
        asciiCodes: pkg.codes,
        asciiWeight: pkg.sum,
        fractalRoot9: pkg.root9,
        grammaticalRole: 'MODIFICADOR',
      };
    }

    // Buscar resonancia con los bloques de memoria (exacta o por peso ASCII fractal >= 82%)
    let bestMatch: {
      keyword: string;
      fullLabel: string;
      moleculeId: string;
      score: number;
    } | null = null;

    for (const item of catalog) {
      const score = computeAsciiWordResonance(pkg.clean, item.keyword);
      if (score >= 82 && (!bestMatch || score > bestMatch.score)) {
        bestMatch = { ...item, score };
      }
    }

    if (bestMatch) {
      return {
        rawWord: raw,
        cleanWord: pkg.clean,
        asciiCodes: pkg.codes,
        asciiWeight: pkg.sum,
        fractalRoot9: pkg.root9,
        grammaticalRole: 'BLOQUE_MEMORIA',
        matchedBlockName: bestMatch.fullLabel,
        matchedMoleculeId: bestMatch.moleculeId,
        resonanceSimilarity: bestMatch.score,
      };
    }

    return {
      rawWord: raw,
      cleanWord: pkg.clean,
      asciiCodes: pkg.codes,
      asciiWeight: pkg.sum,
      fractalRoot9: pkg.root9,
      grammaticalRole: 'MODIFICADOR',
    };
  });
}

export const VisionFrasesView: React.FC = () => {
  // 1. Estado del Escáner de Fotos y Polígonos
  const [scenario, setScenario] = useState<
    'youtube_ui' | 'parque_nino' | 'pyramid_desert' | 'forest_car'
  >('youtube_ui');
  const [entities, setEntities] = useState<DetectedShapePolygon[]>([]);
  const [selectedEntityId, setSelectedEntityId] = useState<string | null>(null);
  const [customImageLoaded, setCustomImageLoaded] = useState<boolean>(false);
  const [customImageName, setCustomImageName] = useState<string>('');

  const sourceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const memoryCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const swarmCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // 2. Estado de las Moléculas de Aprendizaje por Filas
  const [molecules, setMolecules] = useState<LearnedContextMolecule[]>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_CONTEXT_MOLECULES);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore
    }
    return INITIAL_MOLECULES;
  });

  // Formulario de creación de nueva molécula por filas encadenadas
  const [formTitle, setFormTitle] = useState<string>(
    'Foto 1: Bloque YouTube (Reproductor Web)'
  );
  const [formRootContext, setFormRootContext] = useState<string>('youtube');
  const [formRows, setFormRows] = useState<ChainedSentenceRow[]>(
    INITIAL_MOLECULES[0].rows
  );
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // 3. Estado del Chat de Resonancia Espacial y Lienzo Espejo (36 vs 63)
  const [chatInput, setChatInput] = useState<string>(
    'Puede pensar en yotube en el parque'
  );

  const initialPackaged = packageSentenceIntoCells(
    'Puede pensar en yotube en el parque',
    INITIAL_MOLECULES
  );

  const [spatialState, setSpatialState] = useState<SpatialCanvasState>({
    mode: 'MIRROR_YOUTUBE_IN_PARQUE',
    perspectiveWeight: 63,
    containerContext: 'el parque (es un conjunto de arboles)',
    containerMoleculeId: 'mol_parque_context',
    focalSubject: 'youtube (bloque reproductor + boton play)',
    focalIsCompositeYoutube: true,
    replacedSubject: 'un niño',
    focalPoints: INITIAL_MOLECULES[0].rows[1].polygonPoints || [],
    focalColor: '#ef4444',
    peripheralLeft: {
      label: 'el arbol',
      points: INITIAL_MOLECULES[1].rows[2].polygonPoints || [],
      color: '#22c55e',
    },
    peripheralRight: {
      label: 'juegos',
      points: INITIAL_MOLECULES[1].rows[3].polygonPoints || [],
      color: '#f59e0b',
    },
    activeChains: [
      'Empaquetado ASCII: "yotube" (Suma=664, Raíz Mod 9 = 7) resuena con bloque "youtube" (Suma=781, Raíz Mod 9 = 7; diferencia 117 = "u" ≡ 0 mod 9)',
      'Orden de Bloques (Prueba Espejo 63): Sujeto Móvil = [YOUTUBE] ➔ Operador "en" (211) ➔ Hábitat Contenedor = [EL PARQUE]',
      'SUSTITUCIÓN EN EL PARQUE: El bloque completo "youtube" toma el centro focal (Nodo 5) y reemplaza a "un niño" entre los árboles y los juegos.',
    ],
    packagedSentenceCells: initialPackaged,
    resonanceScore: 99.1,
  });

  const [chatHistory, setChatHistory] = useState<ChatTurn[]>([
    {
      id: 'turn_init_1',
      sender: 'user',
      text: 'Puede pensar en yotube en el parque',
      timestamp: 'Ahora',
    },
    {
      id: 'turn_init_2',
      sender: 'bot',
      perspectiveCode: '63 (Espejo)',
      packagedWords: initialPackaged,
      text: 'Prueba Espejo (Perspectiva 63) superada por empaquetado ASCII palabra por palabra: 1) "yotube" suma 664 en ASCII (Raíz Mod 9 = 7), idéntica en módulo 9 a "youtube" (781, Raíz Mod 9 = 7, ya que la letra "u"=117 es múltiplo exacto de 9). 2) Al analizar el orden de bloques ["yotube" -> "en" -> "el parque"], el Hábitat Contenedor es [EL PARQUE] y el Sujeto Focal que entra al centro (Nodo 5 del Enjambre) es el bloque [YOUTUBE], reemplazando a "un niño" en medio de los árboles y los juegos.',
      activatedMolecules: [
        'Sujeto Focal (Nodo 5): BLOQUE YOUTUBE',
        'Hábitat Contenedor: EL PARQUE',
      ],
      substitutionNote:
        'En el hábitat "el parque": el bloque "youtube" reemplaza a "un niño" en el centro focal',
      chainedTrace: [
        'Hábitat activo: el parque -> es -> un conjunto de arboles (con: el arbol, juegos)',
        'Bloque insertado en Centro (Nodo 5): youtube (con su boton play) -> está en -> el navegador -> computador',
      ],
      timestamp: 'Ahora',
    },
  ]);

  const selectedEntity =
    entities.find((e) => e.id === selectedEntityId) || entities[0] || null;

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY_CONTEXT_MOLECULES,
        JSON.stringify(molecules)
      );
    } catch {
      // ignore
    }
  }, [molecules]);

  const runPolygonScan = () => {
    const srcCanvas = sourceCanvasRef.current;
    if (!srcCanvas) return;

    const extracted = extractPolygonsFromCanvas(srcCanvas);
    setEntities(extracted);
    if (extracted.length > 0) {
      setSelectedEntityId(extracted[0].id);
    } else {
      setSelectedEntityId(null);
    }
  };

  const loadScenario = (
    target: 'youtube_ui' | 'parque_nino' | 'pyramid_desert' | 'forest_car'
  ) => {
    setScenario(target);
    setCustomImageLoaded(false);
    setCustomImageName('');
    const srcCanvas = sourceCanvasRef.current;
    if (!srcCanvas) return;
    renderDemoScenario(srcCanvas, target);
    runPolygonScan();

    if (target === 'youtube_ui') {
      setFormTitle('Foto 1: Bloque YouTube (Reproductor Web)');
      setFormRootContext('youtube');
      setFormRows(INITIAL_MOLECULES[0].rows.map((r) => ({ ...r })));
    } else if (target === 'parque_nino') {
      setFormTitle('Foto 2: Bloque Parque (Niño, Árboles y Juegos)');
      setFormRootContext('el parque');
      setFormRows(INITIAL_MOLECULES[1].rows.map((r) => ({ ...r })));
    }
  };

  useEffect(() => {
    loadScenario('parque_nino');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const srcCanvas = sourceCanvasRef.current;
        if (!srcCanvas) return;
        const ctx = srcCanvas.getContext('2d');
        if (!ctx) return;

        ctx.fillStyle = '#090d16';
        ctx.fillRect(0, 0, srcCanvas.width, srcCanvas.height);

        const scale = Math.min(
          srcCanvas.width / img.width,
          srcCanvas.height / img.height
        );
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const offsetX = (srcCanvas.width - drawW) / 2;
        const offsetY = (srcCanvas.height - drawH) / 2;

        ctx.drawImage(img, offsetX, offsetY, drawW, drawH);
        setCustomImageLoaded(true);
        setCustomImageName(file.name);
        runPolygonScan();
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Dibujar overlay de polígonos detectados sobre la foto
  useEffect(() => {
    const srcCanvas = sourceCanvasRef.current;
    const ovCanvas = overlayCanvasRef.current;
    if (!srcCanvas || !ovCanvas) return;
    const ctx = ovCanvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, ovCanvas.width, ovCanvas.height);
    ctx.drawImage(srcCanvas, 0, 0);

    ctx.fillStyle = 'rgba(2, 6, 23, 0.35)';
    ctx.fillRect(0, 0, ovCanvas.width, ovCanvas.height);

    entities.forEach((ent, idx) => {
      const isSelected = ent.id === (selectedEntity?.id || '');

      ctx.beginPath();
      ent.normalizedPoints.forEach((pt, i) => {
        const px = ent.box.x + pt.x * ent.box.w;
        const py = ent.box.y + pt.y * ent.box.h;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();

      ctx.fillStyle = isSelected
        ? 'rgba(16, 185, 129, 0.28)'
        : 'rgba(56, 189, 248, 0.12)';
      ctx.fill();
      ctx.lineWidth = isSelected ? 2.5 : 1.5;
      ctx.strokeStyle = isSelected ? '#10b981' : '#38bdf8';
      ctx.stroke();

      ent.normalizedPoints.forEach((pt) => {
        const px = ent.box.x + pt.x * ent.box.w;
        const py = ent.box.y + pt.y * ent.box.h;
        ctx.fillStyle = isSelected ? '#fbbf24' : '#38bdf8';
        ctx.beginPath();
        ctx.arc(px, py, isSelected ? 4 : 2.5, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = isSelected ? '#10b981' : '#0f172a';
      ctx.fillRect(ent.box.x, Math.max(0, ent.box.y - 20), 115, 18);
      ctx.fillStyle = isSelected ? '#020617' : '#38bdf8';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(
        `P${idx + 1}: ${ent.vertexCount}V ${isSelected ? '[ACTIVO]' : ''}`,
        ent.box.x + 4,
        Math.max(12, ent.box.y - 7)
      );
    });
  }, [entities, selectedEntity]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = overlayCanvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = canvas.width / rect.width;
    const scaleY = canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    const clicked = entities.find(
      (ent) =>
        x >= ent.box.x &&
        x <= ent.box.x + ent.box.w &&
        y >= ent.box.y &&
        y <= ent.box.y + ent.box.h
    );
    if (clicked) {
      setSelectedEntityId(clicked.id);
    }
  };

  const bindSelectedPolygonToRow = (rowIndex: number) => {
    if (!selectedEntity) return;
    setFormRows((prev) =>
      prev.map((row, idx) =>
        idx === rowIndex
          ? {
              ...row,
              polygonPoints: selectedEntity.normalizedPoints,
              polygonColor: selectedEntity.dominantColor,
              vertexCount: selectedEntity.vertexCount,
            }
          : row
      )
    );
  };

  const updateFormRow = (
    index: number,
    field: keyof ChainedSentenceRow,
    value: string
  ) => {
    setFormRows((prev) =>
      prev.map((row, i) => (i === index ? { ...row, [field]: value } : row))
    );
  };

  const addFormRow = () => {
    const lastRow = formRows[formRows.length - 1];
    const nextSubject = lastRow ? lastRow.objectContext : '';
    setFormRows((prev) => [
      ...prev,
      {
        id: `row_${Date.now()}_${prev.length}`,
        subject: nextSubject,
        verb: 'está en',
        objectContext: '',
        spatialRole: 'CONTENEDOR',
      },
    ]);
  };

  const removeFormRow = (index: number) => {
    if (formRows.length <= 1) return;
    setFormRows((prev) => prev.filter((_, i) => i !== index));
  };

  const handleSaveMolecule = () => {
    const validRows = formRows.filter(
      (r) => r.subject.trim() !== '' && r.objectContext.trim() !== ''
    );
    if (validRows.length === 0) return;

    const rootCtx =
      formRootContext.trim().toLowerCase() ||
      validRows[0].objectContext.trim().toLowerCase();
    const newMol: LearnedContextMolecule = {
      id: `mol_${Date.now()}`,
      title: formTitle.trim() || `Bloque: ${rootCtx.toUpperCase()}`,
      rootContext: rootCtx,
      scenarioSource: customImageLoaded ? customImageName : scenario,
      rows: validRows,
      createdAt: Date.now(),
    };

    setMolecules((prev) => {
      const existingIdx = prev.findIndex(
        (m) => m.rootContext.toLowerCase() === rootCtx
      );
      if (existingIdx >= 0) {
        const copy = [...prev];
        copy[existingIdx] = newMol;
        return copy;
      }
      return [newMol, ...prev];
    });

    setSaveSuccessMsg(
      `Molécula "${newMol.title}" empaquetada con ${validRows.length} filas en memoria.`
    );
    setTimeout(() => setSaveSuccessMsg(null), 4000);
  };

  // ─── MOTOR DE BLOQUES Y PRUEBA ESPEJO (36 vs 63) POR PESO ASCII ─────────────
  const processChatCommand = (rawPrompt: string) => {
    const prompt = rawPrompt.trim();
    if (!prompt) return;

    // 1. Empaquetar palabra por palabra como número ASCII puro y llevarla a la Célula de Oración
    const packagedCells = packageSentenceIntoCells(prompt, molecules);
    const memoryBlocks = packagedCells.filter(
      (c) => c.grammaticalRole === 'BLOQUE_MEMORIA'
    );

    const ytMol =
      molecules.find((m) => m.rootContext.includes('youtube')) ||
      INITIAL_MOLECULES[0];
    const pkMol =
      molecules.find((m) => m.rootContext.includes('parque')) ||
      INITIAL_MOLECULES[1];

    const userTurn: ChatTurn = {
      id: `user_${Date.now()}`,
      sender: 'user',
      text: prompt,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };

    // Analizar la posición de los bloques respecto al último pivote espacial ("en")
    // En español: "[BLOQUE SUJETO MÓVIL] en [BLOQUE HÁBITAT CONTENEDOR]"
    // Ejemplo A (Espejo 63): "Puede pensar en yotube en el parque" -> Bloque antes del último "en" = youtube; Bloque después del último "en" = el parque.
    // Ejemplo B (Directa 36): "Puede pensar en un niño en youtube" o "youtube con un niño en el parque"
    const lastBlock = memoryBlocks[memoryBlocks.length - 1];
    const firstBlock = memoryBlocks[0];

    const hasYoutubeBlock = memoryBlocks.some(
      (b) => b.matchedMoleculeId === ytMol.id
    );
    const hasParqueBlock = memoryBlocks.some(
      (b) => b.matchedMoleculeId === pkMol.id
    );

    // Determinar si hay conector "con" (ej: "youtube con un niño en el parque" -> youtube es contenedor anfitrión que recibe a niño)
    const hasConConnector = packagedCells.some((c) => c.cleanWord === 'con');

    // CASO ESPEJO (63): "yotube en el parque" / "youtube en el parque" / "el boton play en el parque"
    // El último bloque es del Parque (Hábitat = EL PARQUE) y el primer bloque es de YouTube (Sujeto que reemplaza al niño)
    if (
      hasYoutubeBlock &&
      hasParqueBlock &&
      !hasConConnector &&
      lastBlock?.matchedMoleculeId === pkMol.id &&
      firstBlock?.matchedMoleculeId === ytMol.id
    ) {
      const ytChain = ytMol.rows
        .map((r) => `${r.subject} [${r.verb}] ${r.objectContext}`)
        .join(' ➔ ');
      const pkChain = pkMol.rows
        .map((r) => `${r.subject} [${r.verb}] ${r.objectContext}`)
        .join(' ➔ ');

      const childRow =
        pkMol.rows.find((r) => r.spatialRole === 'FOCAL_CENTRO') ||
        pkMol.rows[0];
      const leftRow = pkMol.rows.find((r) => r.spatialRole === 'PERIFERICO_IZQ');
      const rightRow = pkMol.rows.find(
        (r) => r.spatialRole === 'PERIFERICO_DER'
      );

      // ¿Pidió específicamente "boton play" o el bloque "youtube" completo?
      const mentionsPlaySpecifically = memoryBlocks.some((b) =>
        b.matchedBlockName?.includes('play')
      );

      const subjectLabel = mentionsPlaySpecifically
        ? 'el boton play'
        : 'youtube (bloque reproductor + play)';

      setSpatialState({
        mode: 'MIRROR_YOUTUBE_IN_PARQUE',
        perspectiveWeight: 63,
        containerContext: 'el parque (es un conjunto de arboles)',
        containerMoleculeId: pkMol.id,
        focalSubject: subjectLabel,
        focalIsCompositeYoutube: !mentionsPlaySpecifically,
        replacedSubject: childRow.subject,
        focalPoints: mentionsPlaySpecifically
          ? INITIAL_MOLECULES[0].rows[0].polygonPoints!
          : INITIAL_MOLECULES[0].rows[1].polygonPoints!,
        focalColor: '#ef4444',
        peripheralLeft: leftRow
          ? {
              label: leftRow.subject,
              points:
                leftRow.polygonPoints ||
                INITIAL_MOLECULES[1].rows[2].polygonPoints!,
              color: leftRow.polygonColor || '#22c55e',
            }
          : undefined,
        peripheralRight: rightRow
          ? {
              label: rightRow.subject,
              points:
                rightRow.polygonPoints ||
                INITIAL_MOLECULES[1].rows[3].polygonPoints!,
              color: rightRow.polygonColor || '#f59e0b',
            }
          : undefined,
        activeChains: [
          `Hábitat Contenedor Reconocido: ${pkChain}`,
          `Bloque Sujeto Insertado en Centro (Nodo 5): ${ytChain}`,
          `PRUEBA ESPEJO (63): "${subjectLabel}" reemplaza a "${childRow.subject}" en el centro de "el parque".`,
        ],
        packagedSentenceCells: packagedCells,
        resonanceScore: 99.1,
      });

      const botTurn: ChatTurn = {
        id: `bot_${Date.now() + 1}`,
        sender: 'bot',
        perspectiveCode: '63 (Espejo)',
        packagedWords: packagedCells,
        text: `¡Prueba Espejo (Perspectiva 63) activada! Palabra por palabra, el motor empaquetó los pesos ASCII y detectó que [EL PARQUE] está después de la preposición "en", actuando como Hábitat Contenedor (con "${leftRow?.subject || 'el arbol'}" y "${rightRow?.subject || 'juegos'}"). El bloque [${subjectLabel.toUpperCase()}] entra al Nodo Central 5 de la Célula de Oración y reemplaza a "${childRow.subject}" en medio del parque.`,
        activatedMolecules: [
          `Sujeto Central (Nodo 5): ${subjectLabel.toUpperCase()}`,
          'Hábitat Contenedor: EL PARQUE',
        ],
        substitutionNote: `En el hábitat "el parque": "${subjectLabel}" reemplaza a "${childRow.subject}" en el centro`,
        chainedTrace: [pkChain, ytChain],
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setChatHistory((prev) => [...prev, userTurn, botTurn]);
      return;
    }

    // CASO DIRECTO (36): "un niño en youtube" o "youtube con un niño en el parque" o "el arbol en youtube"
    if (hasYoutubeBlock && hasParqueBlock) {
      const ytChain = ytMol.rows
        .map((r) => `${r.subject} [${r.verb}] ${r.objectContext}`)
        .join(' ➔ ');
      const pkChain = pkMol.rows
        .map((r) => `${r.subject} [${r.verb}] ${r.objectContext}`)
        .join(' ➔ ');

      // Determinar qué bloque del parque fue invocado para entrar a YouTube ("un niño", "el arbol", "juegos")
      const parkSubjectBlock = memoryBlocks.find(
        (b) =>
          b.matchedMoleculeId === pkMol.id &&
          b.matchedBlockName !== 'el parque'
      );
      const chosenParkRow =
        pkMol.rows.find((r) => r.subject === parkSubjectBlock?.matchedBlockName) ||
        pkMol.rows.find((r) => r.spatialRole === 'FOCAL_CENTRO') ||
        pkMol.rows[0];

      const playRow =
        ytMol.rows.find((r) => r.spatialRole === 'FOCAL_CENTRO') ||
        ytMol.rows[0];
      const leftRow = pkMol.rows.find((r) => r.spatialRole === 'PERIFERICO_IZQ');
      const rightRow = pkMol.rows.find(
        (r) => r.spatialRole === 'PERIFERICO_DER'
      );

      setSpatialState({
        mode: 'FUSION_NINO_IN_YOUTUBE',
        perspectiveWeight: 36,
        containerContext:
          'youtube ➔ el navegador ➔ un computador ➔ una maquina',
        containerMoleculeId: ytMol.id,
        focalSubject: chosenParkRow.subject,
        focalIsCompositeYoutube: false,
        replacedSubject: playRow.subject,
        focalPoints:
          chosenParkRow.polygonPoints ||
          INITIAL_MOLECULES[1].rows[0].polygonPoints!,
        focalColor: chosenParkRow.polygonColor || '#38bdf8',
        peripheralLeft: leftRow
          ? {
              label: leftRow.subject,
              points:
                leftRow.polygonPoints ||
                INITIAL_MOLECULES[1].rows[2].polygonPoints!,
              color: leftRow.polygonColor || '#22c55e',
            }
          : undefined,
        peripheralRight: rightRow
          ? {
              label: rightRow.subject,
              points:
                rightRow.polygonPoints ||
                INITIAL_MOLECULES[1].rows[3].polygonPoints!,
              color: rightRow.polygonColor || '#f59e0b',
            }
          : undefined,
        activeChains: [
          `Hábitat Contenedor Reconocido: ${ytChain}`,
          `Bloque Sujeto Insertado en Centro (Nodo 5): ${pkChain}`,
          `PERSPECTIVA DIRECTA (36): "${chosenParkRow.subject}" reemplaza a "${playRow.subject}" en el centro de YouTube.`,
        ],
        packagedSentenceCells: packagedCells,
        resonanceScore: 98.4,
      });

      const botTurn: ChatTurn = {
        id: `bot_${Date.now() + 1}`,
        sender: 'bot',
        perspectiveCode: '36 (Directa)',
        packagedWords: packagedCells,
        text: `Perspectiva Directa (36) resuelta por bloques ASCII: [YOUTUBE] actúa como Hábitat Contenedor (en el navegador ➔ computador ➔ máquina), y el bloque ["${chosenParkRow.subject}"] entra al Nodo Central 5 reemplazando a "${playRow.subject}".`,
        activatedMolecules: [
          'Hábitat Contenedor: YOUTUBE',
          `Sujeto Central (Nodo 5): ${chosenParkRow.subject.toUpperCase()}`,
        ],
        substitutionNote: `En el contenedor "youtube": "${chosenParkRow.subject}" reemplaza a "${playRow.subject}" en el centro`,
        chainedTrace: [ytChain, pkChain],
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setChatHistory((prev) => [...prev, userTurn, botTurn]);
      return;
    }

    // Caso 3: Solo Bloque YouTube
    if (hasYoutubeBlock && !hasParqueBlock) {
      const ytChain = ytMol.rows
        .map((r) => `${r.subject} [${r.verb}] ${r.objectContext}`)
        .join(' ➔ ');
      const playRow =
        ytMol.rows.find((r) => r.spatialRole === 'FOCAL_CENTRO') ||
        ytMol.rows[0];

      setSpatialState({
        mode: 'SINGLE_YOUTUBE',
        perspectiveWeight: 36,
        containerContext:
          'youtube ➔ el navegador ➔ un computador ➔ una maquina',
        containerMoleculeId: ytMol.id,
        focalSubject: playRow.subject,
        focalIsCompositeYoutube: false,
        replacedSubject: undefined,
        focalPoints:
          playRow.polygonPoints || INITIAL_MOLECULES[0].rows[0].polygonPoints!,
        focalColor: playRow.polygonColor || '#ffffff',
        peripheralLeft: undefined,
        peripheralRight: undefined,
        activeChains: [
          `Molécula Activa: ${ytChain}`,
          `Nodo Central 5: "${playRow.subject}" en el centro de YouTube.`,
        ],
        packagedSentenceCells: packagedCells,
        resonanceScore: 100,
      });

      const botTurn: ChatTurn = {
        id: `bot_${Date.now() + 1}`,
        sender: 'bot',
        perspectiveCode: '36 (Directa)',
        packagedWords: packagedCells,
        text: `Bloque [YOUTUBE] reconstruido desde sus pesos ASCII. "${playRow.subject}" ocupa el Nodo Central 5 dentro de YouTube (navegador ➔ computador ➔ máquina).`,
        activatedMolecules: ['Contexto: YOUTUBE'],
        chainedTrace: [ytChain],
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setChatHistory((prev) => [...prev, userTurn, botTurn]);
      return;
    }

    // Caso 4: Solo Bloque Parque
    if (hasParqueBlock && !hasYoutubeBlock) {
      const pkChain = pkMol.rows
        .map((r) => `${r.subject} [${r.verb}] ${r.objectContext}`)
        .join(' ➔ ');
      const childRow =
        pkMol.rows.find((r) => r.spatialRole === 'FOCAL_CENTRO') ||
        pkMol.rows[0];
      const leftRow = pkMol.rows.find((r) => r.spatialRole === 'PERIFERICO_IZQ');
      const rightRow = pkMol.rows.find(
        (r) => r.spatialRole === 'PERIFERICO_DER'
      );

      setSpatialState({
        mode: 'SINGLE_PARQUE',
        perspectiveWeight: 63,
        containerContext: 'el parque (es un conjunto de arboles)',
        containerMoleculeId: pkMol.id,
        focalSubject: childRow.subject,
        focalIsCompositeYoutube: false,
        replacedSubject: undefined,
        focalPoints:
          childRow.polygonPoints || INITIAL_MOLECULES[1].rows[0].polygonPoints!,
        focalColor: childRow.polygonColor || '#38bdf8',
        peripheralLeft: leftRow
          ? {
              label: leftRow.subject,
              points:
                leftRow.polygonPoints ||
                INITIAL_MOLECULES[1].rows[2].polygonPoints!,
              color: leftRow.polygonColor || '#22c55e',
            }
          : undefined,
        peripheralRight: rightRow
          ? {
              label: rightRow.subject,
              points:
                rightRow.polygonPoints ||
                INITIAL_MOLECULES[1].rows[3].polygonPoints!,
              color: rightRow.polygonColor || '#f59e0b',
            }
          : undefined,
        activeChains: [
          `Molécula Activa: ${pkChain}`,
          `Nodo Central 5: "${childRow.subject}" en el centro de "el parque".`,
        ],
        packagedSentenceCells: packagedCells,
        resonanceScore: 100,
      });

      const botTurn: ChatTurn = {
        id: `bot_${Date.now() + 1}`,
        sender: 'bot',
        perspectiveCode: '63 (Espejo)',
        packagedWords: packagedCells,
        text: `Bloque [EL PARQUE] reconstruido desde sus pesos ASCII. "${childRow.subject}" ocupa el Nodo Central 5 dentro del parque, rodeado por "${leftRow?.subject || 'el arbol'}" y "${rightRow?.subject || 'juegos'}".`,
        activatedMolecules: ['Contexto: EL PARQUE'],
        chainedTrace: [pkChain],
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setChatHistory((prev) => [...prev, userTurn, botTurn]);
      return;
    }

    // Caso 5: Cualquier otra molécula aprendida por el usuario
    if (memoryBlocks.length > 0) {
      const firstMol =
        molecules.find((m) => m.id === firstBlock.matchedMoleculeId) ||
        molecules[0];
      const lastMol =
        molecules.find((m) => m.id === lastBlock.matchedMoleculeId) || firstMol;

      const focalRow =
        firstMol.rows.find((r) => r.spatialRole === 'FOCAL_CENTRO') ||
        firstMol.rows[0];
      const replacedRow =
        lastMol.rows.find((r) => r.spatialRole === 'FOCAL_CENTRO') ||
        lastMol.rows[0];

      const trace1 = lastMol.rows
        .map((r) => `${r.subject} [${r.verb}] ${r.objectContext}`)
        .join(' ➔ ');
      const trace2 = firstMol.rows
        .map((r) => `${r.subject} [${r.verb}] ${r.objectContext}`)
        .join(' ➔ ');

      setSpatialState({
        mode: 'CUSTOM_BLOCK_FUSION',
        perspectiveWeight: 63,
        containerContext: lastMol.rootContext,
        containerMoleculeId: lastMol.id,
        focalSubject: focalRow.subject,
        focalIsCompositeYoutube: false,
        replacedSubject:
          firstMol.id !== lastMol.id ? replacedRow.subject : undefined,
        focalPoints:
          focalRow.polygonPoints || INITIAL_MOLECULES[0].rows[0].polygonPoints!,
        focalColor: focalRow.polygonColor || '#10b981',
        peripheralLeft: undefined,
        peripheralRight: undefined,
        activeChains: [trace1, ...(firstMol.id !== lastMol.id ? [trace2] : [])],
        packagedSentenceCells: packagedCells,
        resonanceScore: 95.0,
      });

      const botTurn: ChatTurn = {
        id: `bot_${Date.now() + 1}`,
        sender: 'bot',
        perspectiveCode: '63 (Espejo)',
        packagedWords: packagedCells,
        text: `Bloques empaquetados por ASCII: "${focalRow.subject}" se posiciona en el Nodo Central 5 dentro del hábitat "${lastMol.rootContext}".`,
        activatedMolecules: [
          `Sujeto: ${focalRow.subject.toUpperCase()}`,
          `Hábitat: ${lastMol.rootContext.toUpperCase()}`,
        ],
        chainedTrace: [trace1, ...(firstMol.id !== lastMol.id ? [trace2] : [])],
        timestamp: new Date().toLocaleTimeString([], {
          hour: '2-digit',
          minute: '2-digit',
        }),
      };

      setChatHistory((prev) => [...prev, userTurn, botTurn]);
      return;
    }

    const botTurn: ChatTurn = {
      id: `bot_${Date.now() + 1}`,
      sender: 'bot',
      packagedWords: packagedCells,
      text: `He empaquetado cada palabra en su código ASCII puro, pero ninguna coincide todavía con un bloque guardado en la bóveda. Prueba con "Puede pensar en yotube en el parque" o "un niño en youtube", o enseña nuevas palabras en el Paso 2.`,
      timestamp: new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
    };
    setChatHistory((prev) => [...prev, userTurn, botTurn]);
  };

  // ─── DIBUJAR EL LIENZO DE RECUERDO ESPACIAL (CON PRUEBA ESPEJO) ──────────
  useEffect(() => {
    const canvas = memoryCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    // Función auxiliar para dibujar un polígono recordado en una caja (boxX, boxY, boxW, boxH)
    const drawPolygonShape = (
      pts: { x: number; y: number }[],
      boxX: number,
      boxY: number,
      boxW: number,
      boxH: number,
      fillColor: string,
      strokeColor: string,
      label: string,
      subLabel?: string
    ) => {
      if (!pts || pts.length === 0) return;

      ctx.save();
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        const px = boxX + pt.x * boxW;
        const py = boxY + pt.y * boxH;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();

      ctx.fillStyle = fillColor;
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = strokeColor;
      ctx.stroke();

      pts.forEach((pt) => {
        const px = boxX + pt.x * boxW;
        const py = boxY + pt.y * boxH;
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(px, py, 3.5, 0, Math.PI * 2);
        ctx.fill();
      });

      ctx.fillStyle = 'rgba(2, 6, 23, 0.9)';
      ctx.fillRect(
        boxX - 16,
        boxY + boxH + 6,
        boxW + 32,
        subLabel ? 30 : 18
      );
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 1;
      ctx.strokeRect(
        boxX - 16,
        boxY + boxH + 6,
        boxW + 32,
        subLabel ? 30 : 18
      );

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(label.toUpperCase(), boxX + boxW / 2, boxY + boxH + 18);

      if (subLabel) {
        ctx.fillStyle = '#38bdf8';
        ctx.font = '9px monospace';
        ctx.fillText(subLabel, boxX + boxW / 2, boxY + boxH + 30);
      }
      ctx.restore();
    };

    // 1. DIBUJAR EL HÁBITAT CONTENEDOR SEGÚN EL MODO (PARQUE vs YOUTUBE)
    const isParkHabitat =
      spatialState.mode === 'MIRROR_YOUTUBE_IN_PARQUE' ||
      spatialState.mode === 'SINGLE_PARQUE';

    if (isParkHabitat) {
      // HÁBITAT CONTENEDOR = EL PARQUE (Cielo, Sol, Pasto Verde)
      const skyGrad = ctx.createLinearGradient(0, 0, 0, h * 0.65);
      skyGrad.addColorStop(0, '#082f49');
      skyGrad.addColorStop(1, '#0369a1');
      ctx.fillStyle = skyGrad;
      ctx.fillRect(0, 0, w, h * 0.65);

      // Sol del parque
      ctx.fillStyle = '#facc15';
      ctx.beginPath();
      ctx.arc(w - 45, 36, 16, 0, Math.PI * 2);
      ctx.fill();

      // Suelo verde de El Parque
      const grassGrad = ctx.createLinearGradient(0, h * 0.62, 0, h);
      grassGrad.addColorStop(0, '#15803d');
      grassGrad.addColorStop(1, '#14532d');
      ctx.fillStyle = grassGrad;
      ctx.fillRect(0, h * 0.62, w, h * 0.38);

      // Cinta superior del Hábitat
      ctx.fillStyle = 'rgba(2, 6, 23, 0.8)';
      ctx.fillRect(12, 10, w - 100, 24);
      ctx.strokeStyle = '#22c55e';
      ctx.strokeRect(12, 10, w - 100, 24);
      ctx.fillStyle = '#4ade80';
      ctx.font = 'bold 11px monospace';
      ctx.fillText(
        'HÁBITAT CONTENEDOR: EL PARQUE (conjunto de arboles)',
        20,
        26
      );
    } else if (
      spatialState.mode === 'FUSION_NINO_IN_YOUTUBE' ||
      spatialState.mode === 'SINGLE_YOUTUBE'
    ) {
      // HÁBITAT CONTENEDOR = YOUTUBE (Navegador -> Computador -> Máquina)
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, w, h);

      ctx.fillStyle = '#1e293b';
      ctx.fillRect(14, 12, w - 28, 28);
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      ctx.arc(28, 26, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#f59e0b';
      ctx.beginPath();
      ctx.arc(42, 26, 4.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#10b981';
      ctx.beginPath();
      ctx.arc(56, 26, 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(74, 17, w - 100, 18);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText(
        'https://youtube.com/watch?contexto=memoria_espacial',
        82,
        29
      );

      ctx.fillStyle = '#0f172a';
      ctx.fillRect(14, 40, w - 28, h - 54);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 2;
      ctx.strokeRect(14, 40, w - 28, h - 54);

      // Logo de YouTube en la esquina
      ctx.fillStyle = '#dc2626';
      ctx.beginPath();
      ctx.roundRect(26, 52, 42, 26, 6);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(43, 59);
      ctx.lineTo(54, 65);
      ctx.lineTo(43, 71);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('YouTube', 74, 69);

      ctx.fillStyle = '#64748b';
      ctx.font = '10px monospace';
      ctx.fillText('[youtube -> navegador -> computador -> maquina]', 142, 68);

      // Barra de progreso inferior de YouTube
      ctx.fillStyle = '#334155';
      ctx.fillRect(28, h - 28, w - 56, 5);
      ctx.fillStyle = '#ef4444';
      ctx.fillRect(28, h - 28, (w - 56) * 0.62, 5);
      ctx.beginPath();
      ctx.arc(28 + (w - 56) * 0.62, h - 25.5, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = '#090d16';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#10b981';
      ctx.strokeRect(14, 14, w - 28, h - 28);
      ctx.fillStyle = '#10b981';
      ctx.font = 'bold 12px monospace';
      ctx.fillText(
        `HÁBITAT CONTENEDOR: ${spatialState.containerContext.toUpperCase()}`,
        26,
        36
      );
    }

    // 2. Dibujar Polígono Periférico Izquierdo ("el arbol")
    if (spatialState.peripheralLeft) {
      drawPolygonShape(
        spatialState.peripheralLeft.points,
        34,
        88,
        88,
        112,
        'rgba(34, 197, 94, 0.65)',
        '#4ade80',
        spatialState.peripheralLeft.label,
        'está en -> el parque'
      );
    }

    // 3. Dibujar Polígono Periférico Derecho ("juegos")
    if (spatialState.peripheralRight) {
      drawPolygonShape(
        spatialState.peripheralRight.points,
        w - 125,
        98,
        88,
        102,
        'rgba(245, 158, 11, 0.65)',
        '#fbbf24',
        spatialState.peripheralRight.label,
        'hay en -> el parque'
      );
    }

    // 4. Posición Central (Nodo 5 de la Célula de Oración)
    const centerBoxW = 136;
    const centerBoxH = 104;
    const centerX = w / 2 - centerBoxW / 2;
    const centerY = h / 2 - centerBoxH / 2 - 4;

    // Si hubo sustitución en el centro, dibujar la silueta punteada del objeto reemplazado
    if (spatialState.replacedSubject) {
      const ghostPts =
        spatialState.mode === 'MIRROR_YOUTUBE_IN_PARQUE'
          ? INITIAL_MOLECULES[1].rows[0].polygonPoints! // Silueta fantasma del Niño reemplazado
          : INITIAL_MOLECULES[0].rows[0].polygonPoints!; // Silueta fantasma del Play reemplazado

      ctx.save();
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ghostPts.forEach((pt, i) => {
        const px = centerX + pt.x * centerBoxW;
        const py = centerY + pt.y * centerBoxH;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.45)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }

    // 5. Si el Sujeto Focal es el BLOQUE COMPUESTO YOUTUBE dentro de EL PARQUE ("yotube en el parque")
    if (spatialState.focalIsCompositeYoutube) {
      ctx.save();

      // Bloque Poligonal Rojo de YouTube (4 vértices)
      ctx.fillStyle = 'rgba(220, 38, 38, 0.92)';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.roundRect(centerX, centerY + 8, centerBoxW, centerBoxH - 16, 14);
      ctx.fill();
      ctx.stroke();

      // Vértices amarillos del bloque YouTube
      const corners = [
        { x: centerX + 6, y: centerY + 14 },
        { x: centerX + centerBoxW - 6, y: centerY + 14 },
        { x: centerX + centerBoxW - 6, y: centerY + centerBoxH - 14 },
        { x: centerX + 6, y: centerY + centerBoxH - 14 },
      ];
      corners.forEach((c) => {
        ctx.fillStyle = '#fbbf24';
        ctx.beginPath();
        ctx.arc(c.x, c.y, 4, 0, Math.PI * 2);
        ctx.fill();
      });

      // Triángulo Poligonal Blanco de Play anidado en el centro del bloque YouTube (3 vértices)
      const triX = centerX + centerBoxW * 0.38;
      const triY = centerY + centerBoxH * 0.28;
      const triW = centerBoxW * 0.28;
      const triH = centerBoxH * 0.44;

      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.moveTo(triX, triY);
      ctx.lineTo(triX + triW, triY + triH / 2);
      ctx.lineTo(triX, triY + triH);
      ctx.closePath();
      ctx.fill();

      // Etiqueta superior del bloque compuesto
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('BLOQUE: YOUTUBE', centerX + centerBoxW / 2, centerY + 24);

      // Etiqueta inferior explicando el reemplazo espejo
      ctx.fillStyle = 'rgba(2, 6, 23, 0.92)';
      ctx.fillRect(centerX - 24, centerY + centerBoxH + 4, centerBoxW + 48, 32);
      ctx.strokeStyle = '#ef4444';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(
        centerX - 24,
        centerY + centerBoxH + 4,
        centerBoxW + 48,
        32
      );

      ctx.fillStyle = '#f8fafc';
      ctx.font = 'bold 10px monospace';
      ctx.fillText(
        'YOUTUBE (EN EL PARQUE)',
        centerX + centerBoxW / 2,
        centerY + centerBoxH + 17
      );
      ctx.fillStyle = '#fbbf24';
      ctx.font = '9px monospace';
      ctx.fillText(
        `Reemplaza a: "${spatialState.replacedSubject || 'un niño'}"`,
        centerX + centerBoxW / 2,
        centerY + centerBoxH + 29
      );

      ctx.restore();
    } else {
      // Dibujar polígono individual en el centro (ej. "un niño" dentro de YouTube, o "el boton play")
      drawPolygonShape(
        spatialState.focalPoints,
        centerX + 14,
        centerY,
        centerBoxW - 28,
        centerBoxH,
        spatialState.mode === 'SINGLE_YOUTUBE'
          ? 'rgba(239, 68, 68, 0.8)'
          : 'rgba(56, 189, 248, 0.65)',
        spatialState.mode === 'SINGLE_YOUTUBE' ? '#ffffff' : '#38bdf8',
        spatialState.focalSubject,
        spatialState.replacedSubject
          ? `Reemplaza a: "${spatialState.replacedSubject}"`
          : 'Nodo Central 5 (FOCAL)'
      );
    }
  }, [spatialState]);

  // ─── DIBUJAR LA CÉLULA DE ORACIÓN (ENJAMBRE CÍCLICO DE RECUERDOS 9 NODOS) ───
  useEffect(() => {
    const canvas = swarmCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#050811';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2 + 6;
    const radius = Math.min(w, h) * 0.34;

    // Anillo geométrico cíclico del Enjambre de Oración
    ctx.strokeStyle = 'rgba(16, 185, 129, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    // Título superior
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'left';
    ctx.fillText(
      'CÉLULA DE ORACIÓN (ENJAMBRE CÍCLICO DE PALABRAS ASCII)',
      12,
      16
    );

    const cells = spatialState.packagedSentenceCells;
    const orbitalNodes = [1, 2, 3, 6, 9, 8, 7, 4]; // Ciclo perimetral alrededor del Centro 5

    // Dibujar los 8 nodos orbitales (posiciones 1,2,3,6,9,8,7,4)
    orbitalNodes.forEach((slotNum, idx) => {
      const angle = (idx / 8) * Math.PI * 2 - Math.PI / 2;
      const nx = cx + Math.cos(angle) * radius;
      const ny = cy + Math.sin(angle) * radius;

      // Buscar palabra de la oración cuya raíz fractal Mod 9 sea slotNum, o asignar por índice cíclico
      const matchingWord =
        cells.find((c) => c.fractalRoot9 === slotNum) ||
        cells[idx % Math.max(1, cells.length)];

      // Línea de resonancia hacia el Nodo Central 5
      ctx.strokeStyle =
        matchingWord?.grammaticalRole === 'BLOQUE_MEMORIA'
          ? 'rgba(56, 189, 248, 0.55)'
          : 'rgba(71, 85, 105, 0.35)';
      ctx.lineWidth =
        matchingWord?.grammaticalRole === 'BLOQUE_MEMORIA' ? 2 : 1;
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(nx, ny);
      ctx.stroke();

      // Nodo circular
      ctx.fillStyle =
        matchingWord?.grammaticalRole === 'BLOQUE_MEMORIA'
          ? '#0284c7'
          : matchingWord?.grammaticalRole === 'CONECTOR_PIVOTE'
          ? '#d97706'
          : '#1e293b';
      ctx.beginPath();
      ctx.arc(nx, ny, 18, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle =
        matchingWord?.grammaticalRole === 'BLOQUE_MEMORIA'
          ? '#38bdf8'
          : '#475569';
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        matchingWord ? matchingWord.cleanWord.slice(0, 7) : `N${slotNum}`,
        nx,
        ny - 1
      );
      ctx.fillStyle = '#fde047';
      ctx.font = '8px monospace';
      ctx.fillText(
        matchingWord ? `${matchingWord.asciiWeight}` : `R${slotNum}`,
        nx,
        ny + 9
      );
    });

    // Nodo Central 5 (El Sol / Pecho "Pecky" -> Anclaje del Sujeto Focal Activo)
    ctx.fillStyle = '#059669';
    ctx.beginPath();
    ctx.arc(cx, cy, 30, 0, Math.PI * 2);
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#34d399';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 9px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('NODO 5 (CENTRO)', cx, cy - 8);
    ctx.fillStyle = '#fef08a';
    ctx.font = 'bold 10px monospace';
    ctx.fillText(
      spatialState.focalSubject.split(' ')[0].toUpperCase(),
      cx,
      cy + 5
    );
    ctx.fillStyle = '#a7f3d0';
    ctx.font = '8px monospace';
    ctx.fillText(`En: ${spatialState.containerContext.split(' ')[0]}`, cx, cy + 16);
  }, [spatialState]);

  return (
    <div className="space-y-6 pb-12">
      {/* ENCABEZADO DEL MÓDULO */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-6 shadow-xl">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2 text-emerald-400 text-xs font-mono uppercase tracking-widest mb-1">
              <Scan className="w-4 h-4" />
              <span>
                05. Polígonos, Bloques ASCII & Prueba Espejo de Contextos (36 ↔ 63)
              </span>
            </div>
            <h2 className="text-2xl font-bold text-white tracking-tight">
              Empaquetado ASCII por Palabra, Célula de Oración Cíclica y Lienzo Espejo
            </h2>
          </div>
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
            <span className="px-3 py-1.5 rounded-lg bg-amber-950/60 border border-amber-700/50 text-amber-300">
              Palabra = Número ASCII Puro
            </span>
            <span className="px-3 py-1.5 rounded-lg bg-emerald-950/60 border border-emerald-700/50 text-emerald-300">
              Prueba Espejo 36 ↔ 63 Activa
            </span>
          </div>
        </div>

        <p className="mt-3 text-slate-300 text-sm leading-relaxed">
          <strong className="text-white">
            Cómo funciona la Prueba Espejo por Bloques ASCII:
          </strong>{' '}
          Cada palabra escrita se empaqueta como un{' '}
          <strong className="text-amber-300">número ASCII puro</strong> y su raíz fractal la posiciona en la{' '}
          <strong className="text-emerald-300">Célula de Oración (Enjambre de 9 Nodos)</strong>. Si escribes{' '}
          <code className="text-sky-300 bg-slate-950 px-1.5 py-0.5 rounded">
            "Puede pensar en yotube en el parque"
          </code>
          , el bloque después de <em>"en"</em> (<code className="text-emerald-300">el parque</code>) se convierte en el{' '}
          <strong>Hábitat Contenedor</strong>, y el bloque <code className="text-red-300">youtube</code> entra al centro del parque reemplazando a{' '}
          <code className="text-sky-300">un niño</code>. Si inviertes el espejo (<code className="text-sky-300 bg-slate-950 px-1.5 py-0.5 rounded">"un niño en youtube"</code>),{' '}
          <code className="text-red-300">youtube</code> es el contenedor y <code className="text-sky-300">un niño</code> reemplaza al botón Play.
        </p>
      </div>

      {/* ═════════════════════════════════════════════════════════════════════════
          PASO 3 (ARRIBA PARA PRUEBA INMEDIATA): CHAT + LIENZO ESPEJO + ENJAMBRE DE ORACIÓN
         ═════════════════════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* COLUMNA IZQUIERDA (6 COLUMNAS): CHAT DETERMINISTA Y TABLA DE PESO ASCII POR PALABRA */}
        <div className="lg:col-span-6 bg-slate-900/90 border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                  <MessageSquare className="w-4 h-4" />
                  Chat de Bloques por Peso ASCII (Prueba Espejo)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  Busca palabra por palabra como número ASCII y arma los bloques de recuerdo.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded bg-amber-950/60 border border-amber-700/50 text-amber-300 text-[11px] font-mono">
                Perspectiva Activa: {spatialState.perspectiveWeight}
              </span>
            </div>

            {/* Botones rápidos para probar ambas direcciones del Espejo (63 vs 36) */}
            <div className="space-y-1.5">
              <span className="text-[11px] font-mono text-slate-400 uppercase">
                Prueba de Fuego (Haz clic para invertir el espejo de contextos):
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <button
                  onClick={() => {
                    const q = 'Puede pensar en yotube en el parque';
                    setChatInput(q);
                    processChatCommand(q);
                  }}
                  className="px-3 py-2 rounded-lg bg-red-950/70 hover:bg-red-900/80 border border-red-500/60 text-red-100 text-xs font-mono text-left transition cursor-pointer"
                >
                  🔥 <strong>Espejo 63:</strong> "Puede pensar en yotube en el parque"
                  <span className="block text-[10px] text-red-300 mt-0.5">
                    ➔ YouTube reemplaza al Niño en el Parque
                  </span>
                </button>
                <button
                  onClick={() => {
                    const q = 'Puede pensar en un niño en youtube';
                    setChatInput(q);
                    processChatCommand(q);
                  }}
                  className="px-3 py-2 rounded-lg bg-sky-950/70 hover:bg-sky-900/80 border border-sky-500/60 text-sky-100 text-xs font-mono text-left transition cursor-pointer"
                >
                  ⚡ <strong>Directa 36:</strong> "Puede pensar en un niño en youtube"
                  <span className="block text-[10px] text-sky-300 mt-0.5">
                    ➔ El Niño reemplaza al Play en YouTube
                  </span>
                </button>
              </div>
              <div className="flex flex-wrap gap-1.5 pt-1">
                <button
                  onClick={() => {
                    const q = 'el arbol en youtube';
                    setChatInput(q);
                    processChatCommand(q);
                  }}
                  className="px-2.5 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 text-[11px] font-mono cursor-pointer"
                >
                  🌳 "el arbol en youtube"
                </button>
                <button
                  onClick={() => {
                    const q = 'el boton play en el parque';
                    setChatInput(q);
                    processChatCommand(q);
                  }}
                  className="px-2.5 py-1 rounded bg-slate-950 hover:bg-slate-800 border border-slate-800 text-slate-300 text-[11px] font-mono cursor-pointer"
                >
                  ▶ "el boton play en el parque"
                </button>
              </div>
            </div>

            {/* Barra de entrada del Chat */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                processChatCommand(chatInput);
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={chatInput}
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Escribe ej: Puede pensar en yotube en el parque..."
                className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-950 border border-slate-700 text-xs text-white focus:border-amber-500 focus:outline-none"
              />
              <button
                type="submit"
                className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 transition cursor-pointer shadow"
              >
                <Send className="w-3.5 h-3.5" />
                Ejecutar
              </button>
            </form>

            {/* Desglose en vivo: Empaquetado ASCII Palabra por Palabra */}
            <div className="bg-slate-950/90 border border-slate-800 rounded-xl p-3 space-y-2">
              <div className="flex items-center justify-between text-[11px] font-mono text-amber-300">
                <span className="flex items-center gap-1.5 font-bold uppercase">
                  <Hash className="w-3.5 h-3.5" />
                  Empaquetado ASCII Puro Palabra por Palabra:
                </span>
                <span className="text-slate-400">
                  {spatialState.packagedSentenceCells.length} células léxicas
                </span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {spatialState.packagedSentenceCells.map((cell, idx) => (
                  <div
                    key={idx}
                    className={`px-2 py-1 rounded border text-[10px] font-mono flex flex-col ${
                      cell.grammaticalRole === 'BLOQUE_MEMORIA'
                        ? 'bg-emerald-950/80 border-emerald-500/60 text-emerald-200'
                        : cell.grammaticalRole === 'CONECTOR_PIVOTE'
                        ? 'bg-amber-950/80 border-amber-500/60 text-amber-200'
                        : 'bg-slate-900 border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="flex items-center gap-1 font-bold">
                      <span>"{cell.cleanWord}"</span>
                      <span className="text-amber-400">#{cell.asciiWeight}</span>
                      <span className="text-sky-400">(R9={cell.fractalRoot9})</span>
                    </div>
                    {cell.matchedBlockName && (
                      <span className="text-[9px] text-emerald-300">
                        ➔ Bloque: {cell.matchedBlockName} ({cell.resonanceSimilarity}%)
                      </span>
                    )}
                    {cell.grammaticalRole === 'CONECTOR_PIVOTE' && (
                      <span className="text-[9px] text-amber-300">
                        ➔ Pivote de Hábitat
                      </span>
                    )}
                  </div>
                ))}
              </div>
            </div>

            {/* Historial de mensajes del Chat */}
            <div className="space-y-3 max-h-60 overflow-y-auto bg-slate-950/90 border border-slate-800 rounded-xl p-3.5">
              {chatHistory.map((turn) => (
                <div
                  key={turn.id}
                  className={`flex flex-col ${
                    turn.sender === 'user' ? 'items-end' : 'items-start'
                  }`}
                >
                  <div
                    className={`max-w-[94%] rounded-xl p-3 text-xs leading-relaxed ${
                      turn.sender === 'user'
                        ? 'bg-sky-950/80 border border-sky-700/60 text-sky-100'
                        : 'bg-slate-900 border border-slate-800 text-slate-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 mb-1 text-[10px] font-mono text-slate-400">
                      <span className="font-bold uppercase text-emerald-400">
                        {turn.sender === 'user'
                          ? 'Tú (Oración)'
                          : `Motor de Bloques ASCII ${
                              turn.perspectiveCode
                                ? `[${turn.perspectiveCode}]`
                                : ''
                            }`}
                      </span>
                      <span>{turn.timestamp}</span>
                    </div>
                    <p>{turn.text}</p>

                    {turn.substitutionNote && (
                      <div className="mt-2 p-2 rounded bg-amber-950/50 border border-amber-700/40 text-amber-200 font-mono text-[11px] flex items-center gap-1.5">
                        <GitMerge className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                        <span>{turn.substitutionNote}</span>
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* COLUMNA DERECHA (6 COLUMNAS): LIENZO DE RECUERDO ESPACIAL + ENJAMBRE DE ORACIÓN */}
        <div className="lg:col-span-6 bg-slate-900/90 border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                  <Eye className="w-4 h-4" />
                  Lienzo de Recuerdo Espacial (Reconstrucción por Bloques)
                </h3>
                <p className="text-xs text-slate-400 mt-0.5">
                  El bloque antes de "en" ocupa el Centro (Nodo 5); el bloque después de "en" arma el Hábitat.
                </p>
              </div>
              <span className="px-2.5 py-1 rounded bg-emerald-950/70 border border-emerald-700/50 text-emerald-300 text-xs font-mono">
                Resonancia: {spatialState.resonanceScore}%
              </span>
            </div>

            {/* Canvas Visual de Fusión Espacial */}
            <div className="rounded-xl overflow-hidden border border-slate-800 bg-slate-950 flex items-center justify-center p-2">
              <canvas
                ref={memoryCanvasRef}
                width={480}
                height={260}
                className="w-full h-56 object-contain rounded-lg"
              />
            </div>

            {/* Canvas del Enjambre Cíclico de la Célula de Oración */}
            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3 items-center bg-slate-950/90 border border-slate-800 rounded-xl p-3">
              <div className="sm:col-span-6">
                <canvas
                  ref={swarmCanvasRef}
                  width={260}
                  height={190}
                  className="w-full h-40 object-contain rounded border border-slate-800/80"
                />
              </div>
              <div className="sm:col-span-6 space-y-2 text-xs font-mono">
                <div className="text-emerald-400 font-bold flex items-center gap-1.5">
                  <Orbit className="w-4 h-4" />
                  <span>Enjambre de la Célula de Oración</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Igual que en el Enjambre Pecky, cada palabra empaquetada en ASCII tiene una raíz fractal ($1..9$) que la posiciona geométricamente alrededor del{' '}
                  <strong className="text-amber-300">Nodo Central 5</strong>.
                </p>
                <div className="p-2 rounded bg-slate-900 border border-slate-800 text-[10px] space-y-1">
                  <div>
                    <span className="text-slate-400">HÁBITAT (MARCO): </span>
                    <span className="text-emerald-300 font-bold">
                      {spatialState.containerContext}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400">CENTRO (NODO 5): </span>
                    <span className="text-sky-300 font-bold">
                      {spatialState.focalSubject}
                    </span>
                  </div>
                  {spatialState.replacedSubject && (
                    <div>
                      <span className="text-slate-400">REEMPLAZÓ A: </span>
                      <span className="text-amber-300 font-bold">
                        "{spatialState.replacedSubject}"
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ═════════════════════════════════════════════════════════════════════════
          SECCIÓN INFERIOR: PASO 1 (ESCANEO DE FOTOS) + PASO 2 (FORMULARIO DE FILAS)
         ═════════════════════════════════════════════════════════════════════════ */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* PASO 1: VISIÓN POLIGONAL Y CARGA DE FOTOS (5 COLUMNAS) */}
        <div className="lg:col-span-5 bg-slate-900/90 border border-slate-800 rounded-xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-2">
                <Camera className="w-4 h-4" />
                Paso 1. Subir Foto y Detectar Polígonos
              </h3>
              <button
                onClick={() => fileInputRef.current?.click()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs transition cursor-pointer shadow"
              >
                <Upload className="w-3.5 h-3.5" />
                Subir Foto Propia
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => loadScenario('youtube_ui')}
                className={`px-3 py-2 rounded-lg text-xs font-mono text-left border transition cursor-pointer ${
                  !customImageLoaded && scenario === 'youtube_ui'
                    ? 'bg-red-950/60 border-red-500 text-red-200 font-bold'
                    : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                ▶ Foto 1: YouTube (Play)
              </button>
              <button
                onClick={() => loadScenario('parque_nino')}
                className={`px-3 py-2 rounded-lg text-xs font-mono text-left border transition cursor-pointer ${
                  !customImageLoaded && scenario === 'parque_nino'
                    ? 'bg-emerald-950/60 border-emerald-500 text-emerald-200 font-bold'
                    : 'bg-slate-950/60 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                🌳 Foto 2: Niño en el Parque
              </button>
            </div>

            <div className="relative rounded-xl overflow-hidden border border-slate-800 bg-slate-950">
              <canvas
                ref={sourceCanvasRef}
                width={420}
                height={260}
                className="hidden"
              />
              <canvas
                ref={overlayCanvasRef}
                width={420}
                height={260}
                onClick={handleCanvasClick}
                className="w-full h-56 object-contain cursor-crosshair"
              />
              <div className="absolute bottom-2 left-2 right-2 flex items-center justify-between px-2.5 py-1 rounded bg-slate-950/85 border border-slate-800 text-[11px] font-mono text-slate-300">
                <span>
                  Polígonos extraídos:{' '}
                  <strong className="text-emerald-400">{entities.length}</strong>
                </span>
                <span>Haz clic en un polígono para seleccionarlo</span>
              </div>
            </div>
          </div>

          <div className="bg-slate-950/80 border border-slate-800/80 rounded-lg p-3 space-y-2">
            <div className="text-xs font-mono text-slate-400 flex items-center justify-between">
              <span>POLÍGONO ACTIVO:</span>
              {selectedEntity && (
                <span className="text-emerald-400 font-bold">
                  {selectedEntity.vertexCount} Vértices | Color{' '}
                  {selectedEntity.dominantColor}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {entities.map((ent, idx) => (
                <button
                  key={ent.id}
                  onClick={() => setSelectedEntityId(ent.id)}
                  className={`px-2.5 py-1 rounded text-xs font-mono border transition cursor-pointer ${
                    ent.id === selectedEntity?.id
                      ? 'bg-emerald-600 text-slate-950 border-emerald-400 font-bold'
                      : 'bg-slate-900 text-slate-300 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  Polígono P{idx + 1} ({ent.vertexCount}V)
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* PASO 2: FORMULARIO DE APRENDIZAJE POR FILAS ENCADENADAS (7 COLUMNAS) */}
        <div className="lg:col-span-7 bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold uppercase tracking-wider text-sky-400 flex items-center gap-2">
                <Layers className="w-4 h-4" />
                Paso 2. Formulario de Aprendizaje por Bloques y Filas
              </h3>
              <p className="text-xs text-slate-400 mt-0.5">
                Cada fila empaqueta las palabras en ASCII puro y las asocia a su polígono y contexto.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => loadScenario('youtube_ui')}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono cursor-pointer"
              >
                Plantilla YouTube
              </button>
              <button
                onClick={() => loadScenario('parque_nino')}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono cursor-pointer"
              >
                Plantilla Parque
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
                Título del Bloque / Molécula
              </label>
              <input
                type="text"
                value={formTitle}
                onChange={(e) => setFormTitle(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-sm text-white focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-mono uppercase text-slate-400 mb-1">
                Contexto Ancla Principal (Hábitat)
              </label>
              <input
                type="text"
                value={formRootContext}
                onChange={(e) => setFormRootContext(e.target.value)}
                className="w-full px-3 py-1.5 rounded-lg bg-slate-950 border border-slate-800 text-sm text-emerald-300 font-mono focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="space-y-2.5 max-h-64 overflow-y-auto pr-1">
            {formRows.map((row, idx) => {
              const sig = computePureAsciiPackage(
                `${row.subject} ${row.verb} ${row.objectContext}`
              );
              return (
                <div
                  key={row.id}
                  className="p-2.5 rounded-lg bg-slate-950/90 border border-slate-800/90 flex flex-col gap-2"
                >
                  <div className="flex items-center justify-between text-[11px] font-mono text-slate-400">
                    <span className="text-sky-400 font-bold">
                      FILA {idx + 1}
                    </span>
                    <div className="flex items-center gap-2">
                      {row.vertexCount ? (
                        <span className="px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-700/50 text-emerald-300">
                          Polígono ({row.vertexCount}V)
                        </span>
                      ) : null}
                      <button
                        type="button"
                        onClick={() => bindSelectedPolygonToRow(idx)}
                        className="px-2 py-0.5 rounded bg-slate-800 hover:bg-emerald-700 text-slate-200 hover:text-white transition cursor-pointer"
                      >
                        + Vincular Polígono
                      </button>
                      <span className="text-amber-400">
                        ASCII={sig.sum} (R9={sig.root9})
                      </span>
                      {formRows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => removeFormRow(idx)}
                          className="text-slate-500 hover:text-red-400 cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center">
                    <div className="sm:col-span-4">
                      <input
                        type="text"
                        value={row.subject}
                        onChange={(e) =>
                          updateFormRow(idx, 'subject', e.target.value)
                        }
                        placeholder="Sujeto"
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-xs text-white font-mono"
                      />
                    </div>
                    <div className="sm:col-span-3">
                      <select
                        value={row.verb}
                        onChange={(e) =>
                          updateFormRow(idx, 'verb', e.target.value)
                        }
                        className="w-full px-2 py-1.5 rounded bg-slate-900 border border-slate-800 text-xs text-amber-300 font-mono"
                      >
                        {CORE_RELATIONAL_VERBS.map((v) => (
                          <option key={v.verb} value={v.verb}>
                            {v.verb} (K={v.weight})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div className="sm:col-span-3">
                      <input
                        type="text"
                        value={row.objectContext}
                        onChange={(e) =>
                          updateFormRow(idx, 'objectContext', e.target.value)
                        }
                        placeholder="Contexto"
                        className="w-full px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-xs text-emerald-300 font-mono"
                      />
                    </div>
                    <div className="sm:col-span-2">
                      <select
                        value={row.spatialRole}
                        onChange={(e) =>
                          updateFormRow(
                            idx,
                            'spatialRole',
                            e.target.value as SpatialSlotRole
                          )
                        }
                        className="w-full px-1.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-[11px] text-sky-300 font-mono"
                      >
                        <option value="FOCAL_CENTRO">CENTRO</option>
                        <option value="CONTENEDOR">MARCO</option>
                        <option value="PERIFERICO_IZQ">LADO IZQ</option>
                        <option value="PERIFERICO_DER">LADO DER</option>
                      </select>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <button
              type="button"
              onClick={addFormRow}
              className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-mono transition cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5 text-sky-400" />
              Agregar Fila Encadenada
            </button>

            <button
              type="button"
              onClick={handleSaveMolecule}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-slate-950 font-bold text-xs transition cursor-pointer shadow-lg"
            >
              <CheckCircle2 className="w-4 h-4" />
              Guardar Bloque en Memoria
            </button>
          </div>

          {saveSuccessMsg && (
            <div className="p-2.5 rounded-lg bg-emerald-950/70 border border-emerald-600/50 text-emerald-200 text-xs font-mono flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{saveSuccessMsg}</span>
            </div>
          )}
        </div>
      </div>

      {/* BÓVEDA DE BLOQUES APRENDIDOS */}
      <div className="bg-slate-900/90 border border-slate-800 rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-emerald-400" />
            <h3 className="text-sm font-bold uppercase tracking-wider text-white">
              Bóveda de Bloques y Filas Guardadas ({molecules.length})
            </h3>
          </div>
          <button
            onClick={() => {
              setMolecules(INITIAL_MOLECULES);
              localStorage.removeItem(STORAGE_KEY_CONTEXT_MOLECULES);
            }}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-mono cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Restaurar Bloques Base
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {molecules.map((mol) => {
            const rootPkg = computePureAsciiPackage(mol.rootContext);
            return (
              <div
                key={mol.id}
                className="p-4 rounded-xl bg-slate-950 border border-slate-800 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-emerald-400 font-mono uppercase">
                    {mol.title}
                  </span>
                  <span className="px-2 py-0.5 rounded bg-slate-900 border border-slate-800 text-[10px] font-mono text-amber-300">
                    "{mol.rootContext}" [ASCII={rootPkg.sum} | R9={rootPkg.root9}]
                  </span>
                </div>

                <div className="space-y-1.5">
                  {mol.rows.map((r, i) => (
                    <div
                      key={r.id}
                      className="px-2.5 py-1.5 rounded bg-slate-900/80 border border-slate-800/80 text-xs font-mono flex items-center justify-between gap-2"
                    >
                      <div className="truncate">
                        <span className="text-slate-500 mr-1.5">F{i + 1}:</span>
                        <span className="text-white font-semibold">
                          "{r.subject}"
                        </span>{' '}
                        <span className="text-amber-300">[{r.verb}]</span>{' '}
                        <span className="text-emerald-300">
                          "{r.objectContext}"
                        </span>
                      </div>
                      <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-950 text-slate-400 shrink-0">
                        {r.spatialRole}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
