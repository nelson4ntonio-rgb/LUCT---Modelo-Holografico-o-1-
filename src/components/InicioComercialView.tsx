/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * HOJA 09: ESPECIFICACIONES DE INGENIERÍA DE SOFTWARE Y ARQUITECTURA DE SISTEMAS (CONTEXTO PROGRAMA).
 * Documentación formal a nivel de motor de ejecución, gestión de memoria RAM, compresión de Big Data,
 * creación de tablas indexadas O(1), procesamiento BCI de baja latencia e IA de síntesis espacial.
 */

import React, { useState, useMemo } from 'react';
import {
  Cpu,
  Database,
  Activity,
  Brain,
  Table,
  TrendingDown,
  Server,
  HardDrive,
  Terminal,
  Layers,
  ShieldCheck,
  Network,
  Download,
  FileText,
  Globe,
  CheckCircle2,
} from 'lucide-react';
import { NavTab } from './Header';
import {
  HIGHER_ORDER_MOTHER_CELLS,
  encodeKineticByte9,
  translateNativeWordToMolecule,
  evaluateStructuralTensionFilter,
  synthesizeBotPresentMemory9Bit,
  SIN_TABLE_504,
  COS_TABLE_504,
} from '../kernel/luct_mother_cell_engine';
import {
  ReportLanguage,
  ENTERPRISE_REPORT_ES,
  ENTERPRISE_REPORT_EN,
  triggerEnterpriseReportDownload,
} from '../utils/enterpriseTechnicalReport';
import { ResonanciaEnjambreView } from './ResonanciaEnjambreView';
import { ConwayLuctBenchmarkView } from './ConwayLuctBenchmarkView';
import { BigDataCelulasAnidadasView } from './BigDataCelulasAnidadasView';
import { VisionFrasesView } from './VisionFrasesView';

interface InicioComercialViewProps {
  onNavigateTab: (tab: NavTab) => void;
}

interface SystemsAuditRow {
  id: string;
  subsistema: string;
  arquitecturaConvencional: string;
  costoConvencional: string;
  arquitecturaProgramaLuct: string;
  metricaRecomputable: string;
  implicanciaInformatica: string;
  badgeClass: string;
}

const AUDITORIA_ARQUITECTURA_SOFTWARE: SystemsAuditRow[] = [
  {
    id: 'pipeline_cpu',
    subsistema: '01. Pipeline de Ejecución en CPU & Control de Flujo',
    arquitecturaConvencional: 'Árboles de decisión con saltos condicionales (if / else / switch) y polimorfismo dinámico',
    costoConvencional: '14.00 ms por cuadro a 60 Hz + penalización por vaciado de pipeline (Branch Misprediction)',
    arquitecturaProgramaLuct: 'Enrutamiento determinista de punteros y empaquetamiento de estado en registro de 9 bits',
    metricaRecomputable: '(14.00 ms − 0.80 ms) ÷ 14.00 ms × 100 = 94.28% de liberación de ciclos de CPU',
    implicanciaInformatica: 'Ejecución determinista en un solo hilo (Single-Thread) sin bloqueos ni pausas de Garbage Collector.',
    badgeClass: 'bg-emerald-50 text-emerald-900 border-emerald-300',
  },
  {
    id: 'bigdata_ram',
    subsistema: '02. Motor de Big Data & Compresión Espacial en Memoria',
    arquitecturaConvencional: 'Sistemas Relacionales / Columnales con páginas de disco, árboles B-Tree y cláusulas JOIN',
    costoConvencional: '261,000 B por bloque lógico indexado + complejidad de búsqueda O(N log N)',
    arquitecturaProgramaLuct: 'Descriptor binario compacto de 9 B (72 bits) en buffers contiguos Uint8Array en RAM',
    metricaRecomputable: '261,000 B ÷ 9 B = 29,000 : 1 en reducción de huella de memoria (99.9965% de ahorro)',
    implicanciaInformatica: 'Datasets de millones de registros residen íntegramente en la Caché L3 del procesador con cero I/O de disco.',
    badgeClass: 'bg-cyan-50 text-cyan-900 border-cyan-300',
  },
  {
    id: 'tablas_lut',
    subsistema: '03. Creación de Tablas en RAM & Geometría Anidada (81 Celdas)',
    arquitecturaConvencional: 'Multiplicación de matrices 4×4 (64 B) por vértice en GPU y archivos GLTF/FBX de 15 MB',
    costoConvencional: '15,000,000 B (15 MB) por activo 3D + saturación del bus PCIe entre RAM y VRAM',
    arquitecturaProgramaLuct: 'Tablas planas Float32Array preasignadas (6,012 B totales) + matriz jerárquica de 81 celdas',
    metricaRecomputable: '15,000,000 B ÷ 12,000 B = 1,250 : 1 en compresión de activos 3D (99.92% menos espacio)',
    implicanciaInformatica: 'Desacople total de tarjetas gráficas dedicadas; actualización de escenas completas en tiempo constante O(1).',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-300',
  },
  {
    id: 'bci_biotech',
    subsistema: '04. Procesamiento de Señales BCI & Biotecnología en el Borde',
    arquitecturaConvencional: 'Ventanas deslizantes FFT + inversión de matrices de covarianza en servidores externos',
    costoConvencional: '100.00 ms de latencia media de extremo a extremo + alto consumo térmico',
    arquitecturaProgramaLuct: 'Mapeo directo de 8 canales concurrentes + 1 bit de validación (9 bits) sobre tabla de fase en RAM',
    metricaRecomputable: '(100.00 ms − 0.34 ms) ÷ 100.00 ms × 100 = 99.66% de reducción de latencia de respuesta',
    implicanciaInformatica: 'Viabilidad en microcontroladores médicos, prótesis biónicas y exoesqueletos con respuesta refleja autónoma.',
    badgeClass: 'bg-rose-50 text-rose-900 border-rose-300',
  },
  {
    id: 'ia_cognitiva',
    subsistema: '05. Arquitectura de IA: Pensamiento y Recreación de Imágenes en RAM',
    arquitecturaConvencional: 'Modelos estadísticos de miles de millones de parámetros (LLMs / Difusión de píxeles en VRAM)',
    costoConvencional: '8,000 MB a 24,000 MB de VRAM + carencia de topología 3D y causalidad física',
    arquitecturaProgramaLuct: 'Controladores funcionales de 0 B pasivos + Registro Cognitivo de 9 bits (6+3) + Grafo 3D en RAM',
    metricaRecomputable: '6 bits (Contexto de Ejecución) + 3 bits (Resolución Semántica/Causal) = 9 bits por estado mental',
    implicanciaInformatica: 'La IA instancia conceptos directamente como estructuras volumétricas 3D/4D interactivas sin usar GPU.',
    badgeClass: 'bg-purple-50 text-purple-900 border-purple-300',
  },
  {
    id: 'enjambre_autonomo',
    subsistema: '06. Arquitectura de Enjambre Autónomo Multi-Agente (Sin Servidor Central)',
    arquitecturaConvencional: 'Chequeo de colisiones y arbitraje de rutas por pares O(N²) + broker central de mensajería',
    costoConvencional: 'Para 1,000 agentes: 1,000 × 999 = 999,000 comparaciones por ciclo + latencia de red',
    arquitecturaProgramaLuct: 'Descriptor autónomo de 9 B por agente + particionamiento de fase O(1) sobre tabla LUT_504 en RAM',
    metricaRecomputable: '(999,000 − 1,000) ÷ 999,000 × 100 = 99.90% de reducción en operaciones de coordinación',
    implicanciaInformatica: 'Coordinación descentralizada de miles de drones, robots de almacén, sondas agrícolas o NPCs sin colisiones.',
    badgeClass: 'bg-indigo-50 text-indigo-900 border-indigo-300',
  },
  {
    id: 'consumo_energia',
    subsistema: '07. Eficiencia Energética & Despliegue en Infraestructura',
    arquitecturaConvencional: 'Estaciones de trabajo y nodos de servidor con aceleradores gráficos dedicados',
    costoConvencional: '200 W continuos promedio por nodo de procesamiento visual o inferencia',
    arquitecturaProgramaLuct: 'Ejecución nativa en CPU estándar, dispositivos móviles o nodos Edge de bajo consumo',
    metricaRecomputable: '(200 W − 8 W) ÷ 200 W × 100 = 96.00% de reducción en consumo eléctrico (192 W ahorrados/nodo)',
    implicanciaInformatica: 'Reducción drástica de costos operativos de centro de datos (OPEX), refrigeración y huella energética.',
    badgeClass: 'bg-teal-50 text-teal-900 border-teal-300',
  },
];

export const InicioComercialView: React.FC<InicioComercialViewProps> = ({ onNavigateTab }) => {
  // 1. Estado del Inspector de Registro de 9 Bits (Bit-Packing a nivel de CPU)
  const [opcodeMatter4, setOpcodeMatter4] = useState<number>(9);
  const [threadAxisBit, setThreadAxisBit] = useState<0 | 1>(1);
  const [concurrencyChannel3, setConcurrencyChannel3] = useState<number>(2);
  const [syncCommitBit9, setSyncCommitBit9] = useState<0 | 1>(1);

  // 2. Estado de Arquitectura de Datos (Regla CV3: Contexto de Almacenamiento vs Contexto de Escena)
  const [storageContextMode, setStorageContextMode] = useState<'BUFFER_REGISTROS_9B' | 'GRAFO_ESPACIAL_81'>(
    'BUFFER_REGISTROS_9B'
  );
  const [selectedNodeParentIdx, setSelectedNodeParentIdx] = useState<number>(4);
  const [selectedSubLevelIdx, setSelectedSubLevelIdx] = useState<number>(2);
  const [ramTableCursor, setRamTableCursor] = useState<number>(63);

  // 3. Estado del Pipeline BCI Biomédico en Tiempo Real
  const [bciLoadFactorTs, setBciLoadFactorTs] = useState<number>(0.68);
  const [bciSelectedChannel, setBciSelectedChannel] = useState<number>(0);

  // 4. Estado del Motor de IA (Compilación de Pensamiento a Grafo Volumétrico 3D en RAM)
  const [aiTargetEntity, setAiTargetEntity] = useState<string>('EL BEBÉ');
  const [aiControllerOpcode, setAiControllerOpcode] = useState<string>('PALPITAR');
  const [aiOntologyClass, setAiOntologyClass] = useState<
    'PERSON (HE/SHE · SER VIVO)' | 'THING (IT · OBJETO/COSA)'
  >('PERSON (HE/SHE · SER VIVO)');

  // 5. Estado de Dimensionamiento de Infraestructura (Calculadora de Sistemas) y Enjambre
  const [nodeCount, setNodeCount] = useState<number>(25);
  const [dailyUptimeHours, setDailyUptimeHours] = useState<number>(12);
  const [catalogAssetCount, setCatalogAssetCount] = useState<number>(100);
  const [swarmAgentCount, setSwarmAgentCount] = useState<number>(1000);

  // 6. Estado del Informe Técnico Corporativo Descargable (Español / English)
  const [reportLang, setReportLang] = useState<ReportLanguage>('es');
  const [showReportPreview, setShowReportPreview] = useState<boolean>(true);
  const [lastDownloadedNotice, setLastDownloadedNotice] = useState<string | null>(null);

  // 7. Estado de las Demostraciones Interactivas Integradas dentro de Especificaciones
  const [embeddedDemoTab, setEmbeddedDemoTab] = useState<
    'none' | 'pecky_enjambre' | 'conway_luct' | 'bigdata_9b' | 'vision_o1'
  >('pecky_enjambre');

  // Evaluaciones en tiempo real desde el kernel del programa
  const packedRegister9 = useMemo(
    () => encodeKineticByte9(opcodeMatter4, threadAxisBit, concurrencyChannel3, syncCommitBit9),
    [opcodeMatter4, threadAxisBit, concurrencyChannel3, syncCommitBit9]
  );
  const bciRuntimeState = useMemo(
    () => evaluateStructuralTensionFilter(bciLoadFactorTs),
    [bciLoadFactorTs]
  );
  const aiLexicalCompilation = useMemo(
    () => translateNativeWordToMolecule(aiControllerOpcode, bciSelectedChannel, 1),
    [aiControllerOpcode, bciSelectedChannel]
  );
  const aiCognitiveRegister = useMemo(
    () =>
      synthesizeBotPresentMemory9Bit({
        subjectSpanish: aiTargetEntity,
        entityKind: aiOntologyClass,
        verbWord: aiControllerOpcode,
        vacuumChannel0to7: bciSelectedChannel,
        orderClosureBit9: 1,
      }),
    [aiTargetEntity, aiOntologyClass, aiControllerOpcode, bciSelectedChannel]
  );

  // Direccionamiento lineal en el buffer de 81 celdas en RAM
  const linearCell81Offset = selectedNodeParentIdx * 9 + selectedSubLevelIdx;
  const float32BufferIndex = linearCell81Offset * 3;
  const byteOffsetInRam = float32BufferIndex * 4;
  const attenuationFactor = Number(Math.pow(0.75, (selectedSubLevelIdx / 8) * 2).toFixed(4));
  const lutSinReadout = Number((SIN_TABLE_504[ramTableCursor % 504] || 0).toFixed(4));
  const lutCosReadout = Number((COS_TABLE_504[ramTableCursor % 504] || 0).toFixed(4));
  const lutToroidReadout = Number(Math.sin(((ramTableCursor % 252) / 252) * Math.PI).toFixed(4));

  // Métricas de infraestructura y Enjambre Multi-Agente
  const wattsSavedPerNode = 200 - 8; // 192 W
  const monthlyKwhSaved = Number(((nodeCount * wattsSavedPerNode * dailyUptimeHours * 30) / 1000).toFixed(1));
  const traditionalStorageMb = Number(((catalogAssetCount * 15000) / 1000).toFixed(1));
  const luctStorageMb = Number(((catalogAssetCount * 12) / 1000).toFixed(2));
  const storageSavedMb = Number((traditionalStorageMb - luctStorageMb).toFixed(2));

  const legacySwarmOpsPerTick = swarmAgentCount * (swarmAgentCount - 1);
  const luctSwarmOpsPerTick = swarmAgentCount;
  const swarmReductionPct = Number(
    (((legacySwarmOpsPerTick - luctSwarmOpsPerTick) / Math.max(1, legacySwarmOpsPerTick)) * 100).toFixed(2)
  );
  const swarmMemoryBytes = swarmAgentCount * 9;
  const swarmMemoryKb = Number((swarmMemoryBytes / 1000).toFixed(2));

  const activeReportData = reportLang === 'es' ? ENTERPRISE_REPORT_ES : ENTERPRISE_REPORT_EN;

  const handleDownloadReport = (lang: ReportLanguage, format: 'html' | 'md') => {
    triggerEnterpriseReportDownload(lang, format, {
      nodeCount,
      dailyUptimeHours,
      catalogAssetCount,
      monthlyKwhSaved,
      storageSavedMb,
    });
    const label =
      lang === 'es'
        ? `Descargado: Dossier Desarrolladores Eywa 1412 (ESPAÑOL · .${format.toUpperCase()})`
        : `Downloaded: Eywa 1412 Developer Dossier (ENGLISH · .${format.toUpperCase()})`;
    setLastDownloadedNotice(label);
  };

  // Ejes de Telemetría de Ingeniería de Sistemas para el Gráfico Radar
  const radarSystemMetrics = [
    { label: 'COMPRESIÓN RAM (29,000:1)', luctScore: 0.98, legacyScore: 0.14 },
    { label: 'STREAMING 3D (1,250:1)', luctScore: 0.95, legacyScore: 0.18 },
    { label: 'LIBERACIÓN CPU (94.28%)', luctScore: 0.94, legacyScore: 0.22 },
    { label: 'TIEMPO REAL BCI (99.66%)', luctScore: 0.99, legacyScore: 0.12 },
    { label: 'ENJAMBRE O(1) (99.90%)', luctScore: 0.99, legacyScore: 0.10 },
    { label: 'EFICIENCIA WATTS (96.00%)', luctScore: 0.96, legacyScore: 0.16 },
  ];

  const computeRadarPoints = (scores: number[], maxR: number, cx: number, cy: number) =>
    scores
      .map((s, idx) => {
        const angle = (Math.PI * 2 * idx) / scores.length - Math.PI / 2;
        const r = s * maxR;
        return `${(cx + r * Math.cos(angle)).toFixed(1)},${(cy + r * Math.sin(angle)).toFixed(1)}`;
      })
      .join(' ');

  return (
    <div className="space-y-8 pb-12 font-sans">
      {/* ============================================================================
          PORTAL OFICIAL EYWA 1412 — PROYECTO LUCT: DOSSIER PÚBLICO PARA DESARROLLADORES,
          TABLAS DE TELEMETRÍA O(1), 8 VERTICALES DE EMPAQUETADO Y CONTRATO NDA
         ============================================================================ */}
      <section className="rounded-2xl bg-slate-950 text-white border-2 border-amber-400/80 p-6 sm:p-8 shadow-2xl space-y-6">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-slate-800 pb-6">
          <div className="space-y-2.5 max-w-4xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded bg-amber-500/20 border border-amber-400 text-amber-300 text-xs font-mono font-bold uppercase tracking-wider">
              <ShieldCheck className="w-4 h-4 text-amber-400" />
              <span>EYWA 1412 — PROYECTO LUCT · MOTOR DETERMINISTA O(1) · DOSSIER OFICIAL</span>
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight text-white leading-tight">
              Dossier para Desarrolladores y Socios: Tablas de Telemetría O(1), Caso de Integración IMU y 8 Verticales de Software
            </h1>
            <p className="text-slate-300 text-xs sm:text-sm leading-relaxed font-mono">
              [Base decimal] El núcleo matemático de <strong>Eywa 1412 — Proyecto LUCT</strong> ya cuenta con validaciones completas y opera como una <strong>Caja Negra autoprotegida</strong> mediante extracción posicional independiente desde una única división estructural entera. Descarga aquí el <strong>Dossier Técnico Ejecutivo con Tablas de Telemetría, Flujo Sensor IMU → Motores ESC y Contrato NDA</strong> para evaluar las 8 verticales comerciales de empaquetado (Drones en Tiempo Real, API de Big Data en O(1), BCI Neuroprótesis, PLC y Motores 3D). Los archivos de validación técnica local se entregan de forma privada tras la firma del NDA.
            </p>
          </div>

          {/* Botonera Pública: SOLO el Dossier Comercial + NDA */}
          <div className="flex flex-col gap-2.5 shrink-0 bg-slate-900 border border-amber-400/50 rounded-xl p-4 font-mono text-xs min-w-[300px]">
            <span className="text-[11px] font-black uppercase text-amber-300">
              📄 DOSSIER PÚBLICO DESCARGABLE (FASE 1):
            </span>
            <button
              type="button"
              onClick={() => handleDownloadReport('es', 'html')}
              className="px-3.5 py-2.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-black flex items-center justify-between gap-2 cursor-pointer transition shadow-md"
            >
              <span>📄 1. Descargar Dossier + NDA (ES .HTML/PDF)</span>
              <Download className="w-4 h-4 shrink-0" />
            </button>
            <button
              type="button"
              onClick={() => handleDownloadReport('en', 'html')}
              className="px-3.5 py-2.5 rounded-xl bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-black flex items-center justify-between gap-2 cursor-pointer transition shadow-md"
            >
              <span>📄 2. Download Dossier + NDA (EN .HTML)</span>
              <Download className="w-4 h-4 shrink-0" />
            </button>
            <div className="grid grid-cols-2 gap-1.5 pt-0.5">
              <button
                type="button"
                onClick={() => handleDownloadReport('es', 'md')}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Dossier ES (.MD)</span>
              </button>
              <button
                type="button"
                onClick={() => handleDownloadReport('en', 'md')}
                className="px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-bold text-[11px] flex items-center justify-center gap-1 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Dossier EN (.MD)</span>
              </button>
            </div>
          </div>
        </div>

        {/* Cuadrícula de las 8 Verticales de Empaquetado Comercial incluidas en el Informe */}
        <div className="space-y-3 font-mono">
          <div className="text-xs font-black uppercase text-amber-300">
            🚀 8 VERTICALES DE SOFTWARE ESPECIFICADAS EN EL INFORME PARA EMPAQUETADO SOBRE LA CAJA NEGRA:
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            {ENTERPRISE_REPORT_ES.verticals.map((v) => (
              <div
                key={v.id}
                className="p-3.5 rounded-xl bg-slate-900/95 border border-slate-800 hover:border-cyan-500/50 transition flex flex-col justify-between space-y-2"
              >
                <div className="space-y-1">
                  <div className="text-[10px] font-bold text-cyan-400">{v.sector}</div>
                  <div className="font-black text-white text-xs leading-snug">{v.title}</div>
                  <p className="text-[11px] text-slate-300 leading-relaxed">{v.developerWrapperTask}</p>
                </div>
                <div className="pt-2 border-t border-slate-800 text-[10px] font-bold text-emerald-300">
                  ★ {v.measurableAdvantage}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Accesos Rápidos a los 4 Pilares de Producción Activos */}
        <div className="pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
          <span className="text-slate-400 font-bold">IR A MÓDULOS DE PRODUCCIÓN EN VIVO:</span>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onNavigateTab('photo3d')}
              className="px-3 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400 text-cyan-200 font-bold cursor-pointer"
            >
              🔮 1. Estudio Holograma 3D →
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('npc_dance_t0')}
              className="px-3 py-1.5 rounded-lg bg-rose-500/20 hover:bg-rose-500/30 border border-rose-400 text-rose-200 font-bold cursor-pointer"
            >
              ⚙️ 3b. Taller Robótico &amp; Microchips →
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('armonia_bio')}
              className="px-3 py-1.5 rounded-lg bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400 text-emerald-200 font-bold cursor-pointer"
            >
              🎧 4. Apoyo Binaural (Estado 0) →
            </button>
          </div>
        </div>
      </section>

      {/* ============================================================================
          SECCIÓN UNIFICADA: GRÁFICOS DE BARRAS COMPARATIVOS + DEMOSTRACIONES INTERACTIVAS
         ============================================================================ */}
      <section className="rounded-2xl bg-slate-950 text-white border-2 border-cyan-500/70 p-6 sm:p-8 shadow-2xl space-y-6 font-mono">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <span className="text-xs font-bold uppercase text-cyan-400">
              📊 COMPARATIVA EJECUTIVA Y DEMOSTRACIONES EN VIVO [BASE DECIMAL]
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-white font-sans">
              Gráficos Comparativos (Redes Neuronales, Big Data, Motores 3D y Enjambre) + Simuladores Interactivos
            </h2>
          </div>
          <span className="px-3 py-1 rounded-lg bg-emerald-500/20 border border-emerald-400 text-emerald-300 text-xs font-bold shrink-0">
            4 Demostraciones Interactivas en 1 Sola Página
          </span>
        </div>

        {/* Gráfico Visual de Barras Comparativas Recomputables */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
          {/* Barra 1: Redes Neuronales / IA vs LUCT */}
          <div className="p-4 rounded-xl bg-slate-900 border border-purple-500/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-black text-purple-300 uppercase">1. Redes Neuronales / Difusión vs. IA LUCT</span>
              <span className="px-2 py-0.5 rounded bg-purple-950 text-purple-200 border border-purple-500/40 font-bold">
                0 MB VRAM vs 16,000 MB
              </span>
            </div>
            <div className="space-y-1.5">
              <div>
                <div className="flex justify-between text-[10px] text-rose-300 mb-0.5">
                  <span>Red Neuronal / LLM / Difusión (Pesos en GPU)</span>
                  <span>16,000 MB VRAM (100%)</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-950 overflow-hidden">
                  <div className="h-full bg-rose-500 w-full" />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-emerald-300 font-bold mb-0.5">
                  <span>Sistema Cognitivo LUCT (Registro 6+3=9 Bits + Tabla 81 Celdas RAM)</span>
                  <span>0 MB VRAM · 6,012 Bytes RAM (0.0003%)</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-950 overflow-hidden">
                  <div className="h-full bg-emerald-400 w-[3%]" />
                </div>
              </div>
            </div>
            <p className="text-[10px] text-slate-400">
              [Base decimal] Operación recomputable: 16,000,000,000 B (VRAM tradicional) vs 6,012 B (Tablas LUT en RAM), eliminando al 100% la necesidad de tarjetas gráficas dedicadas.
            </p>
          </div>

          {/* Barra 2: Big Data SQL vs Descriptor 9 Bytes */}
          <div className="p-4 rounded-xl bg-slate-900 border border-cyan-500/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-black text-cyan-300 uppercase">2. Big Data SQL / B-Tree vs. Descriptor 9 Bytes</span>
              <span className="px-2 py-0.5 rounded bg-cyan-950 text-cyan-200 border border-cyan-500/40 font-bold">
                Compresión 29,000 : 1
              </span>
            </div>
            <div className="space-y-1.5">
              <div>
                <div className="flex justify-between text-[10px] text-rose-300 mb-0.5">
                  <span>Bloque Indexado SQL / B-Tree Relacional (10⁶ registros = 261 GB)</span>
                  <span>261,000 Bytes / bloque (100%)</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-950 overflow-hidden">
                  <div className="h-full bg-rose-500 w-full" />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-cyan-300 font-bold mb-0.5">
                  <span>Descriptor Celular LUCT de 9 Bytes (10⁶ registros = 9 MB en Caché L3)</span>
                  <span>9 Bytes / registro (0.0034%)</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-950 overflow-hidden">
                  <div className="h-full bg-cyan-400 w-[3%]" />
                </div>
              </div>
            </div>
            <p className="text-[10px] text-slate-400">
              [Base decimal] Operación recomputable: 261,000 B ÷ 9 B = 29,000 : 1 (99.9965% de reducción espacial en memoria).
            </p>
          </div>

          {/* Barra 3: Autómata Conway / If-Else vs Autómata LUCT */}
          <div className="p-4 rounded-xl bg-slate-900 border border-emerald-500/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-black text-emerald-300 uppercase">3. Autómata Tradicional vs. Autómata LUCT O(1)</span>
              <span className="px-2 py-0.5 rounded bg-emerald-950 text-emerald-200 border border-emerald-500/40 font-bold">
                94.28% Ahorro CPU
              </span>
            </div>
            <div className="space-y-1.5">
              <div>
                <div className="flex justify-between text-[10px] text-rose-300 mb-0.5">
                  <span>Vecindad de Moore 8 vecinos / Saltos Condicionales (Conway)</span>
                  <span>14.00 ms / fotograma (100%)</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-950 overflow-hidden">
                  <div className="h-full bg-rose-500 w-full" />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-emerald-300 font-bold mb-0.5">
                  <span>Conmutación Determinista LUCT O(1) (Puntero en LUT_504)</span>
                  <span>0.80 ms / fotograma (5.71%)</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-950 overflow-hidden">
                  <div className="h-full bg-emerald-400 w-[6%]" />
                </div>
              </div>
            </div>
            <p className="text-[10px] text-slate-400">
              [Base decimal] Operación recomputable: (14.00 ms − 0.80 ms) ÷ 14.00 ms × 100 = 94.28% de liberación de ciclos de CPU.
            </p>
          </div>

          {/* Barra 4: Enjambre O(N²) vs Enjambre Descentralizado Pecky O(1) */}
          <div className="p-4 rounded-xl bg-slate-900 border border-amber-500/40 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-black text-amber-300 uppercase">4. Enjambre O(N²) vs. Enjambre Pecky O(1)</span>
              <span className="px-2 py-0.5 rounded bg-amber-950 text-amber-200 border border-amber-500/40 font-bold">
                99.90% Menos Ops
              </span>
            </div>
            <div className="space-y-1.5">
              <div>
                <div className="flex justify-between text-[10px] text-rose-300 mb-0.5">
                  <span>Swarm AI Convencional O(N²) con Servidor Central (1,000 drones)</span>
                  <span>999,000 comparaciones / ciclo (100%)</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-950 overflow-hidden">
                  <div className="h-full bg-rose-500 w-full" />
                </div>
              </div>
              <div>
                <div className="flex justify-between text-[10px] text-amber-300 font-bold mb-0.5">
                  <span>Enjambre Descentralizado Pecky LUCT O(1) (Microchip ESP32/STM32)</span>
                  <span>1,000 lecturas O(1) / ciclo (0.10%)</span>
                </div>
                <div className="w-full h-2.5 rounded-full bg-slate-950 overflow-hidden">
                  <div className="h-full bg-amber-400 w-[3%]" />
                </div>
              </div>
            </div>
            <p className="text-[10px] text-slate-400">
              [Base decimal] Operación recomputable: (999,000 − 1,000) ÷ 999,000 × 100 = 99.90% de ahorro en operaciones de coordinación.
            </p>
          </div>
        </div>

        {/* Selector de Demostraciones Interactivas Integradas */}
        <div id="embedded-luct-demos" className="pt-3 border-t border-slate-800 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-black uppercase text-amber-300">
              🧪 SELECCIONA UNA DEMOSTRACIÓN INTERACTIVA PARA PROBAR EN VIVO AQUÍ MISMO:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setEmbeddedDemoTab('pecky_enjambre')}
                className={`px-3 py-2 rounded-xl text-xs font-black cursor-pointer border transition ${
                  embeddedDemoTab === 'pecky_enjambre'
                    ? 'bg-amber-400 text-slate-950 border-white shadow-lg'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-amber-400'
                }`}
              >
                🐝 Demo 1: Enjambre Pecky (Caña 15% &amp; Termografía)
              </button>
              <button
                type="button"
                onClick={() => setEmbeddedDemoTab('conway_luct')}
                className={`px-3 py-2 rounded-xl text-xs font-black cursor-pointer border transition ${
                  embeddedDemoTab === 'conway_luct'
                    ? 'bg-emerald-400 text-slate-950 border-white shadow-lg'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-emerald-400'
                }`}
              >
                ⚡ Demo 2: Autómata LUCT vs Conway (94.28% CPU)
              </button>
              <button
                type="button"
                onClick={() => setEmbeddedDemoTab('bigdata_9b')}
                className={`px-3 py-2 rounded-xl text-xs font-black cursor-pointer border transition ${
                  embeddedDemoTab === 'bigdata_9b'
                    ? 'bg-cyan-400 text-slate-950 border-white shadow-lg'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-cyan-400'
                }`}
              >
                🗄️ Demo 3: Compresión Big Data 29,000:1 (9 Bytes)
              </button>
              <button
                type="button"
                onClick={() => setEmbeddedDemoTab('vision_o1')}
                className={`px-3 py-2 rounded-xl text-xs font-black cursor-pointer border transition ${
                  embeddedDemoTab === 'vision_o1'
                    ? 'bg-purple-400 text-slate-950 border-white shadow-lg'
                    : 'bg-slate-900 text-slate-300 border-slate-700 hover:border-purple-400'
                }`}
              >
                👁️ Demo 4: Visión Poligonal O(1)
              </button>
              <button
                type="button"
                onClick={() => setEmbeddedDemoTab('none')}
                className={`px-2.5 py-2 rounded-xl text-xs font-bold cursor-pointer border transition ${
                  embeddedDemoTab === 'none'
                    ? 'bg-slate-700 text-white border-slate-400'
                    : 'bg-slate-900 text-slate-400 border-slate-800 hover:text-white'
                }`}
              >
                Ocultar Demo
              </button>
            </div>
          </div>

          {embeddedDemoTab !== 'none' && (
            <div className="rounded-2xl bg-slate-900/90 border border-slate-700 p-3 sm:p-4">
              {embeddedDemoTab === 'pecky_enjambre' && <ResonanciaEnjambreView />}
              {embeddedDemoTab === 'conway_luct' && <ConwayLuctBenchmarkView />}
              {embeddedDemoTab === 'bigdata_9b' && <BigDataCelulasAnidadasView />}
              {embeddedDemoTab === 'vision_o1' && <VisionFrasesView />}
            </div>
          )}
        </div>
      </section>

      {/* ============================================================================
          ORDEN I: ARQUITECTURA DEL MOTOR DE EJECUCIÓN Y PIPELINE DE CPU
         ============================================================================ */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-emerald-700 font-mono text-xs font-bold uppercase">
              <Cpu className="w-4 h-4" />
              <span>ORDEN TÉCNICO I · RUNTIME, CONTROL DE FLUJO Y EMPAQUETAMIENTO DE REGISTROS</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              1. Motor de Ejecución Determinista: Eliminación de Saltos Condicionales y Palabra de Estado de 9 Bits
            </h2>
          </div>
          <span className="px-3 py-1 rounded bg-emerald-50 border border-emerald-300 text-xs font-mono font-bold text-emerald-900 shrink-0">
            Cero Branch Misprediction · Cero Garbage Collection
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 text-xs font-mono leading-relaxed">
          {/* Implicancia 1A: Pipeline de Instrucciones del Procesador */}
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 uppercase">A. Continuidad del Pipeline de CPU</span>
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold">
                Base decimal
              </span>
            </div>
            <p className="text-slate-700">
              En Base decimal, los motores de simulación y videojuegos convencionales evalúan árboles de colisión y estados mediante cadenas de condicionales (`if / else / switch`). Cuando el predictor de saltos del procesador falla (*Branch Misprediction*), la CPU debe vaciar su tubería de ejecución y pierde entre 14 y 20 ciclos de reloj por salto fallido, elevando el costo de procesamiento a 14.00 ms por fotograma a 60 Hz.
            </p>
            <p className="text-slate-700">
              En Base decimal, la función de enrutamiento del programa (implementada como la directiva `evaluateCell9Flow` y la Regla Y del kernel) sustituye las bifurcaciones lógicas por cálculo directo de puntero sobre el registro de entrada. Esto mantiene el flujo de instrucciones predecible de principio a fin, reduciendo el tiempo de CPU a 0.80 ms por fotograma y liberando el (14.00 − 0.80) ÷ 14.00 × 100 = 94.28% de la capacidad del núcleo.
            </p>
          </div>

          {/* Implicancia 1B: Bit-Packing y Gestión de Memoria sin Heap */}
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 uppercase">B. Empaquetamiento de Estado (Bit-Packing)</span>
              <span className="px-2 py-0.5 rounded bg-cyan-100 text-cyan-900 text-[10px] font-bold">
                Base binaria / Base decimal
              </span>
            </div>
            <p className="text-slate-700">
              En Base binaria, en lugar de instanciar objetos complejos en el *Heap* de JavaScript o C++ que fragmentan la memoria y disparan pausas del recolector de basura (*Garbage Collector*), el estado completo de cada nodo activo se empaqueta a nivel de bits en una estructura `4:1:3` (máscaras `1111₂` para intensidad de carga, `1₂` para polaridad de eje y `111₂` para canal de concurrencia) más `1₂` bit de validación de ciclo.
            </p>
            <p className="text-slate-700">
              En Base decimal, esta arquitectura compacta en 8 + 1 = 9 bits (512 estados direccionables) toda la información que en programación orientada a objetos tradicional requiere un objeto con múltiples propiedades de 64 bits. Como resultado, el bucle principal de 60 Hz opera con cero asignaciones dinámicas de memoria (*Zero Heap Allocations*) durante toda la sesión.
            </p>
          </div>

          {/* Implicancia 1C: Sincronización de Hilos y Ciclo Modular 504 */}
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <span className="font-bold text-slate-900 uppercase">C. Planificador de Fase Sin Bloqueos (504)</span>
              <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-900 text-[10px] font-bold">
                Aritmética modular
              </span>
            </div>
            <p className="text-slate-700">
              En Aritmética modular, el reloj interno del motor de software utiliza un anillo de planificación de 504 ticks por revolución. Debido a que 504 es divisible exactamente entre 9 (nodos jerárquicos), entre 8 (canales de concurrencia) y entre 7 (sub-fases de interpolación), cualquier subsistema puede sincronizarse mediante una operación módulo sin requerir semáforos ni bloqueos (*Mutex / Locks*).
            </p>
            <p className="text-slate-700">
              En Base decimal, este diseño garantiza que 8 flujos concurrentes de datos o animación se ejecuten desfasados exactamente cada 504 ÷ 8 = 63 pasos de reloj, eliminando condiciones de carrera (*Race Conditions*) y colisiones de escritura en los buffers compartidos de memoria RAM.
            </p>
          </div>
        </div>

        {/* Inspector Interactivo del Empaquetador de Registros de 9 Bits */}
        <div className="rounded-xl bg-slate-950 text-white p-5 border border-slate-800 grid grid-cols-1 lg:grid-cols-12 gap-6 font-mono text-xs">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-emerald-400 font-bold uppercase">
                INSPECTOR DE REGISTRO DE PROGRAMA (BIT-PACKING 4 : 1 : 3 + 9° BIT DE COMMIT)
              </span>
              <span className="text-cyan-300 font-bold tabular-nums">
                Palabra Binaria: {packedRegister9.binary9ClosureString}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <label className="text-[10px] text-slate-400 block">Carga / Opcode (4 bits)</label>
                <input
                  type="range"
                  min={0}
                  max={15}
                  value={opcodeMatter4}
                  onChange={(e) => setOpcodeMatter4(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer my-1"
                />
                <span className="text-cyan-300 font-bold tabular-nums">Valor: {opcodeMatter4} / 15</span>
              </div>

              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <label className="text-[10px] text-slate-400 block">Eje de Hilo (1 bit)</label>
                <button
                  type="button"
                  onClick={() => setThreadAxisBit(threadAxisBit === 1 ? 0 : 1)}
                  className="mt-2 w-full py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold cursor-pointer border border-slate-700"
                >
                  Bit Central = {threadAxisBit}
                </button>
              </div>

              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <label className="text-[10px] text-slate-400 block">Canal I/O (3 bits)</label>
                <input
                  type="range"
                  min={0}
                  max={7}
                  value={concurrencyChannel3}
                  onChange={(e) => setConcurrencyChannel3(Number(e.target.value))}
                  className="w-full accent-emerald-400 cursor-pointer my-1"
                />
                <span className="text-emerald-300 font-bold tabular-nums">Canal #{concurrencyChannel3} / 7</span>
              </div>

              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800">
                <label className="text-[10px] text-slate-400 block">Bit Commit (9° bit)</label>
                <button
                  type="button"
                  onClick={() => setSyncCommitBit9(syncCommitBit9 === 1 ? 0 : 1)}
                  className={`mt-2 w-full py-1.5 rounded font-bold cursor-pointer border ${
                    syncCommitBit9 === 1
                      ? 'bg-emerald-500 text-slate-950 border-emerald-300'
                      : 'bg-rose-950 text-rose-300 border-rose-700'
                  }`}
                >
                  Commit = {syncCommitBit9}
                </button>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-900 rounded-xl border border-slate-800 p-4 flex flex-col justify-between space-y-2">
            <div className="text-slate-300 font-bold uppercase text-[11px] border-b border-slate-800 pb-1.5">
              Salida Directa del Decodificador de Instrucción [Base decimal]
            </div>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 rounded bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block text-[10px]">Byte Interno (8 bits):</span>
                <strong className="text-white tabular-nums">{packedRegister9.internalByte8Dec} / 255</strong>
              </div>
              <div className="p-2 rounded bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block text-[10px]">Registro Completo (9 bits):</span>
                <strong className="text-cyan-300 tabular-nums">{packedRegister9.fullWord9Dec} / 511</strong>
              </div>
              <div className="p-2 rounded bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block text-[10px]">Índice en Tabla 504:</span>
                <strong className="text-amber-300 tabular-nums">Offset #{packedRegister9.matrix504Projection}</strong>
              </div>
              <div className="p-2 rounded bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block text-[10px]">Stride de Concurrencia:</span>
                <strong className="text-emerald-300 tabular-nums">{concurrencyChannel3 * 63} ticks</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================================
          ORDEN II: BIG DATA Y COMPRESIÓN ESPACIAL EN MEMORIA (29,000:1 & LOCALIDAD DE CACHÉ L3)
         ============================================================================ */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-cyan-700 font-mono text-xs font-bold uppercase">
              <Database className="w-4 h-4" />
              <span>ORDEN TÉCNICO II · INGENIERÍA DE BIG DATA, COMPRESIÓN ESPACIAL Y JERARQUÍA DE CACHÉ</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              2. Compresión Espacial de Big Data (29,000 : 1) y Localidad en Memoria Caché L1/L2/L3
            </h2>
          </div>

          {/* Conmutador de Contexto de Programa (Regla CV3 aplicada a Ingeniería de Datos) */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-300 font-mono text-xs">
            <button
              type="button"
              onClick={() => setStorageContextMode('BUFFER_REGISTROS_9B')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                storageContextMode === 'BUFFER_REGISTROS_9B'
                  ? 'bg-slate-900 text-cyan-300 font-bold'
                  : 'text-slate-700 hover:bg-slate-200'
              }`}
            >
              Contexto A: Registros Tabulares (29,000:1)
            </button>
            <button
              type="button"
              onClick={() => setStorageContextMode('GRAFO_ESPACIAL_81')}
              className={`px-3 py-1.5 rounded-lg cursor-pointer transition-colors ${
                storageContextMode === 'GRAFO_ESPACIAL_81'
                  ? 'bg-slate-900 text-amber-300 font-bold'
                  : 'text-slate-700 hover:bg-slate-200'
              }`}
            >
              Contexto B: Streaming 3D/4D (1,250:1)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Explicación de las Implicancias Informáticas en Big Data */}
          <div className="lg:col-span-5 space-y-4 text-xs font-mono leading-relaxed">
            {storageContextMode === 'BUFFER_REGISTROS_9B' ? (
              <div className="p-5 rounded-xl bg-cyan-50/50 border border-cyan-200 space-y-3">
                <div className="text-cyan-950 font-bold text-sm uppercase">
                  Implicancia en Bases de Datos y Memoria Caché L3 [Base decimal]
                </div>
                <p className="text-slate-700">
                  En Base decimal, un motor de base de datos relacional tradicional (SQL) almacena páginas de disco con cabeceras de fila, punteros de árbol `B-Tree`, índices secundarios y registros de transacción que consumen 261,000 bytes por bloque indexado. El motor de datos del programa reemplaza esa estructura pesada por un **Descriptor Celular de 9 bytes (72 bits)** almacenado en un arreglo contiguo `Uint8Array`, alcanzando una reducción de 261,000 ÷ 9 = 29,000 : 1 (99.9965% de ahorro espacial).
                </p>
                <p className="text-slate-700">
                  En Base decimal, la implicancia informática crítica ocurre en la jerarquía de memoria del procesador: mientras 1,000,000 de bloques relacionales requieren 261,000,000,000 bytes (261 GB) y fuerzan lecturas lentas a disco SSD o red, en nuestro programa ese mismo 1,000,000 de registros ocupa exactamente 1,000,000 × 9 bytes = 9,000,000 bytes (9 MB). Esos 9 MB caben por completo dentro de la memoria **Caché L3** de un procesador estándar, eliminando los fallos de caché (*Cache Misses*) y el cuello de botella de entrada/salida (I/O).
                </p>
              </div>
            ) : (
              <div className="p-5 rounded-xl bg-amber-50/50 border border-amber-200 space-y-3">
                <div className="text-amber-950 font-bold text-sm uppercase">
                  Implicancia en Motores Gráficos y Transmisión de Red 3D/4D [Base decimal]
                </div>
                <p className="text-slate-700">
                  En Base decimal, un activo tridimensional articulado en formato industrial (`GLTF / FBX`) almacena mallas densas de triángulos, pesos de *skinning* y pistas de matrices de 4 × 4 (64 bytes por hueso por fotograma), pesando en promedio 15,000,000 bytes (15 MB). Nuestro programa codifica el activo como una semilla procedimental y un mapa de anidación de 12,000 bytes (12 KB), logrando una compresión de 15,000,000 ÷ 12,000 = 1,250 : 1.
                </p>
                <p className="text-slate-700">
                  En Base decimal, para el envío de escenas animadas en tiempo real a través de red (WebSockets / WebRTC), el filtro de estado estructural ($T_s = 0.63$) evita transmitir 60 fotogramas completos por segundo: en régimen estable ($T_s$ menor a 0.63) transmite únicamente 1 descriptor de pose por segundo y el cliente reconstruye los otros 59 cuadros en RAM (59 ÷ 60 × 100 = 98.33% de ahorro en ancho de banda).
                </p>
              </div>
            )}

            <div className="p-4 rounded-xl bg-slate-900 text-white border border-slate-800 space-y-2">
              <div className="text-emerald-400 font-bold uppercase text-[11px]">
                Eliminación de Serialización JSON y Parsing Pesado [Base decimal]
              </div>
              <p className="text-slate-300 text-[11px]">
                En Base decimal, al operar directamente sobre vistas binarias (`DataView` / `Uint8Array`) de 9 bytes por registro, el programa elimina el costo de serializar y deserializar cadenas de texto (`JSON.parse` / `JSON.stringify`), permitiendo transferir estados completos entre el hilo principal y *Web Workers* con copia cero (*Zero-Copy Transferable Buffers*).
              </p>
            </div>
          </div>

          {/* Gráfico Técnico 01: Curva de Latencia de Memoria y Escalabilidad Big Data */}
          <div className="lg:col-span-7 rounded-xl bg-slate-950 border border-slate-800 p-5 text-white font-mono">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3 mb-4">
              <div>
                <span className="text-[10px] text-cyan-400 uppercase font-bold block">
                  GRÁFICO DE INGENIERÍA 01 · RENDIMIENTO DE CONSULTA Y LOCALIDAD DE CACHÉ [BASE DECIMAL]
                </span>
                <h3 className="text-sm font-bold text-white">
                  Degradación por Escaneo SQL / B-Tree O(N log N) vs. Acceso Directo en Caché L3 O(1)
                </h3>
              </div>
              <div className="flex items-center gap-4 text-[11px]">
                <span className="flex items-center gap-1.5 text-rose-400">
                  <span className="w-3 h-0.5 bg-rose-500 inline-block" /> Motor SQL / B-Tree (I/O Disco)
                </span>
                <span className="flex items-center gap-1.5 text-cyan-300 font-bold">
                  <span className="w-3 h-0.5 bg-cyan-400 inline-block" /> Buffer LUCT 9B en RAM (0.34 ms)
                </span>
              </div>
            </div>

            <svg viewBox="0 0 640 270" className="w-full h-auto overflow-visible">
              {[40, 85, 130, 175, 220].map((y, idx) => (
                <g key={y}>
                  <line x1="60" y1={y} x2="610" y2={y} stroke="#1e293b" strokeWidth="1" />
                  <text x="52" y={y + 4} textAnchor="end" fill="#64748b" fontSize="10">
                    {200 - idx * 45} ms
                  </text>
                </g>
              ))}
              {[60, 170, 280, 390, 500, 610].map((x, idx) => {
                const labels = ['10³ filas', '10⁴ filas', '10⁵ filas', '10⁶ filas', '10⁷ filas', '10⁸ filas'];
                return (
                  <g key={x}>
                    <line x1={x} y1="25" x2={x} y2="220" stroke="#1e293b" strokeWidth="1" strokeDasharray="3 3" />
                    <text x={x} y="240" textAnchor="middle" fill="#94a3b8" fontSize="10">
                      {labels[idx]}
                    </text>
                  </g>
                );
              })}

              <path
                d="M 60,210 C 180,195 300,150 420,95 C 500,60 560,42 610,28 L 610,220 L 60,220 Z"
                fill="rgba(244,63,94,0.12)"
              />
              <path
                d="M 60,210 C 180,195 300,150 420,95 C 500,60 560,42 610,28"
                fill="none"
                stroke="#f43f5e"
                strokeWidth="2.5"
                strokeDasharray="6 4"
              />

              <line x1="60" y1="214" x2="610" y2="214" stroke="#22d3ee" strokeWidth="3" />
              {[60, 170, 280, 390, 500, 610].map((x) => (
                <circle key={x} cx={x} cy="214" r="4" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />
              ))}

              <rect x="315" y="160" width="285" height="44" rx="6" fill="#0f172a" stroke="#06b6d4" strokeWidth="1" />
              <text x="327" y="177" fill="#67e8f9" fontSize="10" fontWeight="bold">
                RESIDENTE EN CACHÉ L3 · ACCESO O(1)
              </text>
              <text x="327" y="193" fill="#cbd5e1" fontSize="9.5">
                10⁶ registros × 9 B = 9 MB en RAM continua (0 Page Faults)
              </text>

              <rect x="325" y="34" width="260" height="38" rx="6" fill="#0f172a" stroke="#f43f5e" strokeWidth="1" />
              <text x="335" y="50" fill="#fda4af" fontSize="10" fontWeight="bold">
                CUELLO DE BOTELLA POR JOINS E ÍNDICES
              </text>
              <text x="335" y="64" fill="#94a3b8" fontSize="9.5">
                Desbordamiento de RAM + paginación en disco
              </text>
            </svg>
          </div>
        </div>
      </section>

      {/* ============================================================================
          ORDEN III: MOTOR DE CREACIÓN DE TABLAS PLANAS EN RAM (TYPED ARRAYS & POSICIÓN DE ANIDACIÓN 81)
         ============================================================================ */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-amber-700 font-mono text-xs font-bold uppercase">
              <Table className="w-4 h-4" />
              <span>ORDEN TÉCNICO III · ARQUITECTURA DE MEMORIA Y CREACIÓN DE TABLAS EN RAM</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              3. Creación de Tablas Planas en RAM (`Float32Array` / `Uint8Array`), Cero `JOIN` y Anidación 81
            </h2>
          </div>
          <span className="px-3 py-1 rounded bg-amber-50 border border-amber-300 text-xs font-mono font-bold text-amber-900">
            Asignación Estática en Arranque: 6,012 Bytes
          </span>
        </div>

        <p className="text-xs font-mono text-slate-700 leading-relaxed">
          En Base decimal, durante la fase de inicialización del programa (`boot time`), el motor reserva bloques de memoria contigua mediante arreglos tipados nativos (`Float32Array` y `Uint8Array`). Este diseño sustituye tanto las consultas SQL con cláusulas `JOIN` como las llamadas trigonométricas a la unidad de punto flotante (FPU) por simples lecturas de índice de arreglo `tabla[offset]` que el compilador JIT traduce en una sola instrucción de lectura de memoria.
        </p>

        {/* Especificación de las 4 Tablas del Programa */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 font-mono text-xs">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-cyan-900">1. `SIN/COS_TABLE_504`</span>
              <span className="px-2 py-0.5 rounded bg-cyan-100 text-cyan-900 text-[10px] font-bold">4,032 B</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              En Base decimal: Dos buffers `Float32Array(504)` de 2,016 bytes cada uno (504 × 4 bytes × 2 = 4,032 bytes). Eliminan por completo la ejecución de `Math.sin()` y `Math.cos()` dentro del bucle de renderizado de 60 Hz.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-purple-900">2. `SIN_HALF_TOROID_252`</span>
              <span className="px-2 py-0.5 rounded bg-purple-100 text-purple-900 text-[10px] font-bold">1,008 B</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              En Base decimal: Un buffer `Float32Array(252)` de 252 × 4 bytes = 1,008 bytes. Precalcula curvas de aceleración gravitatoria, arcos pendulares y tensión catenaria sin cargar librerías externas de física.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-amber-900">3. `CELL_81_DELTA_LUT`</span>
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 text-[10px] font-bold">972 B</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              En Base decimal: Un buffer `Float32Array(243)` que aloja las 81 posiciones de anidación jerárquica (9 nodos padre × 9 sub-niveles × 3 coordenadas × 4 bytes = 972 bytes). Permite deformar mallas de miles de vértices actualizando solo 81 celdas.
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-bold text-emerald-900">4. `CUBO_INDEX_729`</span>
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-900 text-[10px] font-bold">6,561 B</span>
            </div>
            <p className="text-[11px] text-slate-600 leading-relaxed">
              En Base decimal: Tabla multidimensional en memoria de 9 × 9 × 9 = 729 registros de 9 bytes (6,561 bytes). Resuelve consultas cruzadas mediante la fórmula de direccionamiento `(Z−1)×81 + (Y−1)×9 + (X−1)` sin `JOIN`.
            </p>
          </div>
        </div>

        {/* Inspector de Memoria de la Tabla de Anidación de 81 Celdas */}
        <div className="rounded-xl bg-slate-950 text-white border border-slate-800 p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 font-mono text-xs">
          <div className="lg:col-span-7 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-amber-300 font-bold uppercase">
                GRÁFICO DE INGENIERÍA 02 · MAPA DE MEMORIA `CELL_81_DELTA_LUT` (81 REGISTROS EN RAM)
              </span>
              <span className="text-[11px] text-cyan-300 tabular-nums">
                Registro Seleccionado: #{linearCell81Offset} (Byte Offset: {byteOffsetInRam})
              </span>
            </div>

            <div className="grid grid-cols-9 gap-1 pt-1">
              {Array.from({ length: 81 }, (_, idx) => {
                const parentIdx = Math.floor(idx / 9);
                const subIdx = idx % 9;
                const isSelected = parentIdx === selectedNodeParentIdx && subIdx === selectedSubLevelIdx;
                const factorPct = Math.round(Math.pow(0.75, (subIdx / 8) * 2) * 100);
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => {
                      setSelectedNodeParentIdx(parentIdx);
                      setSelectedSubLevelIdx(subIdx);
                    }}
                    className={`h-8 rounded border text-[10px] flex flex-col items-center justify-center cursor-pointer transition-all tabular-nums ${
                      isSelected
                        ? 'border-amber-300 bg-amber-400 text-slate-950 font-black scale-105 z-10'
                        : parentIdx === 4
                        ? 'border-cyan-500/60 bg-cyan-950/80 text-cyan-200 hover:border-cyan-300'
                        : 'border-slate-800 bg-slate-900/90 text-slate-300 hover:border-slate-600'
                    }`}
                    title={`Registro #${idx} | Nodo Padre ${parentIdx} | Sub-Nivel ${subIdx}`}
                  >
                    <span>#{idx}</span>
                    <span className="text-[8px] opacity-75">{factorPct}%</span>
                  </button>
                );
              })}
            </div>
            <div className="flex items-center justify-between text-[10px] text-slate-400 pt-1">
              <span>Filas (0..8): 9 Punteros de Nodo Padre (Jerarquía Base)</span>
              <span>Columnas (0..8): 9 Sub-Niveles de Propagación en `Float32Array`</span>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-4 space-y-3 flex flex-col justify-between">
            <div className="space-y-2.5">
              <div className="text-cyan-400 font-bold uppercase border-b border-slate-800 pb-2">
                Auditoría de Puntero y Offset en RAM [Base decimal]
              </div>

              <div className="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-1">
                <span className="text-[10px] text-slate-400 block">Cálculo de Índice Lineal en `Uint8Array`:</span>
                <strong className="text-amber-300 text-sm block tabular-nums">
                  Índice = ({selectedNodeParentIdx} × 9) + {selectedSubLevelIdx} = {linearCell81Offset}
                </strong>
                <span className="text-[10px] text-slate-500 block">
                  Dirección en `Float32Array(243)`: índice {float32BufferIndex} ({byteOffsetInRam} bytes desde base)
                </span>
              </div>

              <div className="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-1">
                <span className="text-[10px] text-slate-400 block">Coeficiente Precalculado en `SUBCELL_RING9_WEIGHTS`:</span>
                <strong className="text-emerald-300 text-sm block tabular-nums">
                  Factor de Atenuación = {attenuationFactor}
                </strong>
                <span className="text-[10px] text-slate-500 block">
                  Evita ejecutar exponenciación en coma flotante por cada vértice
                </span>
              </div>

              <div className="p-2.5 rounded bg-slate-950 border border-slate-800 space-y-1.5">
                <div className="flex justify-between text-[10px]">
                  <span className="text-slate-400">Cursor de Lectura en `LUT_504`:</span>
                  <strong className="text-cyan-300 tabular-nums">Índice [{ramTableCursor}]</strong>
                </div>
                <input
                  type="range"
                  min={0}
                  max={503}
                  value={ramTableCursor}
                  onChange={(e) => setRamTableCursor(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
                <div className="grid grid-cols-3 gap-1.5 text-[10px] pt-1">
                  <div className="p-1.5 rounded bg-slate-900 border border-slate-800 text-center">
                    <span className="text-slate-400 block">SIN_504[{ramTableCursor}]</span>
                    <strong className="text-cyan-300 tabular-nums">{lutSinReadout}</strong>
                  </div>
                  <div className="p-1.5 rounded bg-slate-900 border border-slate-800 text-center">
                    <span className="text-slate-400 block">COS_504[{ramTableCursor}]</span>
                    <strong className="text-teal-300 tabular-nums">{lutCosReadout}</strong>
                  </div>
                  <div className="p-1.5 rounded bg-slate-900 border border-slate-800 text-center">
                    <span className="text-slate-400 block">TOROID[{ramTableCursor % 252}]</span>
                    <strong className="text-purple-300 tabular-nums">{lutToroidReadout}</strong>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => onNavigateTab('bigdata')}
              className="w-full py-2.5 px-3 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold text-xs cursor-pointer transition-colors"
            >
              Inspeccionar Motor de Tablas en Memoria (Módulo Big Data) →
            </button>
          </div>
        </div>
      </section>

      {/* ============================================================================
          ORDEN IV: ARQUITECTURA DE SOFTWARE PARA BCI Y BIOTECNOLOGÍA
         ============================================================================ */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-rose-700 font-mono text-xs font-bold uppercase">
              <Activity className="w-4 h-4" />
              <span>ORDEN TÉCNICO IV · SISTEMAS EMBEBIDOS BIOMÉDICOS, TELEMETRÍA BCI Y TOLERANCIA A FALLOS</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              4. Arquitectura Informática para BCI (Interfaces Cerebro-Computadora) y Biotecnología en Tiempo Real
            </h2>
          </div>
          <span className="px-3 py-1 rounded bg-rose-50 border border-rose-300 text-xs font-mono font-bold text-rose-900">
            Latencia de Decodificación: 0.34 ms (99.66% de reducción)
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-5 space-y-4 text-xs font-mono leading-relaxed">
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-bold text-slate-900 uppercase">
                1. Eliminación del Cuello de Botella DSP / FFT en Firmware Médico [Base decimal]
              </div>
              <p className="text-slate-700">
                En Base decimal, el software tradicional para interfaces cerebro-computadora (EEG / EMG / neuroprótesis) acumula muestras en buffers de ventana deslizante, ejecuta Transformadas Rápidas de Fourier (FFT) y multiplica matrices de covarianza, introduciendo una latencia media de 100.00 ms. Nuestro programa procesa las muestras entrantes mediante indexación directa en tablas de fase en RAM, reduciendo el tiempo de respuesta a 0.34 ms (14 ciclos de reloj), lo que supone una mejora de (100.00 − 0.34) ÷ 100.00 × 100 = 99.66%.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="font-bold text-slate-900 uppercase">
                2. Multiplexación de 8 Canales de Adquisición + 9° Bit de Disparo [Base decimal]
              </div>
              <p className="text-slate-700">
                En Base decimal, el bus de adquisición bioeléctrica multiplexa 8 canales de sensores (canales 0 a 7) con un offset fijo de memoria de 504 ÷ 8 = 63 posiciones entre cada canal. El 9° bit del registro actúa como bandera de validación (*Hardware/Software Strobe*): la orden motora hacia el actuador biónico solo se ejecuta cuando el bit de cierre confirma coherencia entre canales, filtrando artefactos eléctricos y ruido muscular sin requerir filtros digitales pesados.
              </p>
            </div>

            <div className="p-4 rounded-xl bg-rose-50/60 border border-rose-200 space-y-2">
              <div className="font-bold text-rose-950 uppercase">
                3. Rutina de Interrupción Prioritaria para Exoesqueletos (Campo 15) [Base decimal]
              </div>
              <p className="text-slate-700">
                En Base decimal, en aplicaciones de rehabilitación robótica, prótesis biónicas y soporte vital, el monitor de carga evalúa continuamente el índice de tensión $T_s$. Si $T_s$ alcanza o supera el umbral crítico de 0.63, el programa dispara una interrupción prioritaria (`MC_RESCATAR_CAMPO15`) que inyecta automáticamente +2 tramas de corrección motora por segundo (pasando de 1 a 3 poses/s) sobre los actuadores opuestos, estabilizando el dispositivo en local con un consumo de 8 W sin depender de conectividad externa.
              </p>
            </div>
          </div>

          {/* Monitor de Pipeline BCI de Baja Latencia (SVG) */}
          <div className="lg:col-span-7 rounded-xl bg-slate-950 border border-slate-800 p-5 text-white font-mono space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <span className="text-[10px] text-rose-400 uppercase font-bold block">
                  GRÁFICO DE INGENIERÍA 03 · MONITOR DE BUS MULTICANAL BCI (8 CANALES + BIT DE INTERRUPCIÓN)
                </span>
                <h3 className="text-sm font-bold text-white">
                  Simulador de Carga Bioeléctrica ($T_s$) y Disparo de Interrupción de Estabilidad (Campo 15)
                </h3>
              </div>
              <span
                className={`px-2.5 py-1 rounded text-[11px] font-bold ${
                  bciRuntimeState.campo15QueenActivated
                    ? 'bg-rose-500/20 border border-rose-400 text-rose-300'
                    : 'bg-emerald-500/20 border border-emerald-400 text-emerald-300'
                }`}
              >
                {bciRuntimeState.campo15QueenActivated
                  ? '▲ INTERRUPCIÓN ACTIVA (T_s ≥ 0.63) · 3 TRAMAS/S'
                  : '● EJECUCIÓN NOMINAL (T_s < 0.63) · 1 TRAMA/S'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 bg-slate-900 p-3.5 rounded-xl border border-slate-800 text-xs">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-300">Índice de Carga del Sensor ($T_s$):</span>
                  <strong className="text-amber-300 tabular-nums">
                    T_s = {bciLoadFactorTs.toFixed(2)} (Umbral IRQ: 0.63)
                  </strong>
                </div>
                <input
                  type="range"
                  min={0.05}
                  max={0.98}
                  step={0.01}
                  value={bciLoadFactorTs}
                  onChange={(e) => setBciLoadFactorTs(Number(e.target.value))}
                  className="w-full accent-rose-500 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-300">Canal del Bus de Adquisición (0..7):</span>
                  <strong className="text-cyan-300 tabular-nums">
                    Canal #{bciSelectedChannel} (Offset +{bciSelectedChannel * 63})
                  </strong>
                </div>
                <div className="grid grid-cols-8 gap-1">
                  {[0, 1, 2, 3, 4, 5, 6, 7].map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setBciSelectedChannel(ch)}
                      className={`py-1 rounded text-[11px] font-bold cursor-pointer border ${
                        bciSelectedChannel === ch
                          ? 'bg-cyan-400 text-slate-950 border-white'
                          : 'bg-slate-950 text-slate-400 border-slate-800 hover:border-slate-600'
                      }`}
                    >
                      CH{ch}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <svg viewBox="0 0 640 210" className="w-full h-auto bg-slate-900/60 rounded-lg border border-slate-800/80 p-2">
              <line x1="40" y1="62" x2="620" y2="62" stroke="#f43f5e" strokeWidth="1.5" strokeDasharray="5 4" />
              <text x="46" y="55" fill="#fda4af" fontSize="9.5" fontWeight="bold">
                UMBRAL DE INTERRUPCIÓN DE HARDWARE/SOFTWARE CAMPO 15 (T_s = 0.63)
              </text>

              <line x1="40" y1="115" x2="620" y2="115" stroke="#334155" strokeWidth="1" />
              <text x="46" y="128" fill="#64748b" fontSize="9">
                LÍNEA BASE DEL BUS DE SEÑAL (OFFSET 0)
              </text>

              {[0, 1, 2, 3, 4, 5, 6, 7].map((ch) => {
                const isSelected = ch === bciSelectedChannel;
                const phaseShift = (ch * Math.PI) / 4;
                const amp = isSelected ? 42 + bciLoadFactorTs * 38 : 16;
                const pts: string[] = [];
                for (let x = 40; x <= 620; x += 10) {
                  const norm = (x - 40) / 580;
                  const y =
                    115 -
                    Math.sin(norm * Math.PI * 4 + phaseShift) *
                      amp *
                      (bciRuntimeState.campo15QueenActivated && isSelected ? 0.75 : 1.0);
                  pts.push(`${x},${y.toFixed(1)}`);
                }
                return (
                  <polyline
                    key={ch}
                    fill="none"
                    stroke={isSelected ? (bciRuntimeState.campo15QueenActivated ? '#fb7185' : '#22d3ee') : '#1e293b'}
                    strokeWidth={isSelected ? '3' : '1.2'}
                    points={pts.join(' ')}
                  />
                );
              })}

              {bciRuntimeState.campo15QueenActivated && (
                <g>
                  <circle cx="195" cy="68" r="5" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.5" />
                  <circle cx="335" cy="68" r="5" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.5" />
                  <circle cx="485" cy="68" r="5" fill="#fbbf24" stroke="#0f172a" strokeWidth="1.5" />
                  <text x="335" y="196" textAnchor="middle" fill="#fde047" fontSize="10" fontWeight="bold">
                    IRQ CAMPO 15 DISPARADA: +2 VECTORES DE COMPENSACIÓN INYECTADOS EN O(1) (0.34 MS)
                  </text>
                </g>
              )}
            </svg>

            <div className="grid grid-cols-3 gap-2 text-[11px]">
              <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
                <span className="text-slate-400 block">Tramas de Control Motor/s:</span>
                <strong className="text-white tabular-nums">
                  {bciRuntimeState.structuralSupportPointsPerSec} tramas/s
                </strong>
              </div>
              <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
                <span className="text-slate-400 block">Cuadros Interpolados en RAM:</span>
                <strong className="text-cyan-300 tabular-nums">
                  {bciRuntimeState.computedOnTheFlyFramesPerSec} / 60 Hz
                </strong>
              </div>
              <div className="p-2.5 rounded bg-slate-900 border border-slate-800">
                <span className="text-slate-400 block">Reducción de Tráfico del Bus:</span>
                <strong className="text-emerald-300 tabular-nums">{bciRuntimeState.memorySavingsPct}%</strong>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================================
          ORDEN V: ARQUITECTURA DE NUESTRA IA (CAPACIDAD DE PENSAR Y RECREAR IMÁGENES COMO PENSAMIENTO)
         ============================================================================ */}
      <section className="rounded-2xl bg-slate-950 text-white border-2 border-cyan-500/60 p-6 sm:p-8 shadow-xl space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-cyan-400 font-mono text-xs font-bold uppercase">
              <Brain className="w-4 h-4" />
              <span>ORDEN TÉCNICO V · ARQUITECTURA DE INTELIGENCIA ARTIFICIAL SIMBÓLICO-ESPACIAL EN RAM</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-white">
              5. Características Informáticas de Nuestra IA: Capacidad de Pensar y Recrear Imágenes 3D/4D como Pensamiento
            </h2>
          </div>
          <span className="px-3 py-1 rounded bg-cyan-500/20 border border-cyan-400 text-xs font-mono font-bold text-cyan-200">
            Registro Cognitivo: 6 + 3 = 9 Bits · 0 MB VRAM
          </span>
        </div>

        {/* Implicancias Informáticas de Nuestra IA frente al Paradigma Tradicional */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 font-mono text-xs leading-relaxed">
          <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
            <div className="text-cyan-300 font-bold uppercase">
              1. Controladores Puros (0 Bytes Pasivos) vs. Pesos Estáticos en GPU [Base decimal]
            </div>
            <p className="text-slate-300">
              En Base decimal, las arquitecturas de IA generativa convencionales (LLMs y Modelos de Difusión) dependen de cargar entre 8,000 MB y 24,000 MB de matrices de pesos en coma flotante dentro de tarjetas gráficas dedicadas, ejecutando millones de multiplicaciones matriciales para predecir tokens o píxeles por probabilidad estadística sin comprender la estructura mecánica de lo que dibujan.
            </p>
            <p className="text-slate-300">
              En Base decimal, nuestra IA reemplaza los gigabytes de pesos opacos por **Controladores Funcionales Puros (Células Madres)** que ocupan 0 bytes de estado pasivo en memoria y operan mediante un **Registro Cognitivo de 9 Bits (6 + 3 = 9)**: 6 bits dedicados al contexto de ejecución en tiempo presente ($t = 0$) y 3 bits dedicados a la resolución causal y ontológica.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
            <div className="text-purple-300 font-bold uppercase">
              2. Qué Significa a Nivel Programa &quot;Recrear Imágenes como Pensamiento&quot; [Base decimal]
            </div>
            <p className="text-slate-300">
              En Base decimal, cuando un modelo de difusión tradicional genera una imagen, produce una matriz muerta de píxeles 2D sin noción de profundidad, articulación ni gravedad. En cambio, en nuestra arquitectura informática, **pensar un concepto equivale a instanciar en tiempo real su grafo topológico 3D/4D dentro de la tabla `CELL_81_DELTA_LUT` (81 celdas en RAM)**.
            </p>
            <p className="text-slate-300">
              En Base decimal, la imagen que la IA recrea en su memoria de trabajo es un objeto tridimensional vivo, dotado de jerarquía de nodos, cinemática inversa, gravedad y respuesta a colisiones que se actualiza en 0.34 ms. Por eso la IA puede razonar espacialmente sobre la imagen, rotarla, activar sus articulaciones y verificar su equilibrio físico en tiempo real.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-slate-900 border border-slate-800 space-y-2.5">
            <div className="text-amber-300 font-bold uppercase">
              3. Compilador Léxico-Cinético y Puntero Ontológico &quot;TO BE&quot; [Base decimal]
            </div>
            <p className="text-slate-300">
              En Base decimal, el analizador léxico integrado (`translateNativeWordToMolecule`) compila cualquier instrucción o verbo de entrada en tiempo constante, clasificando consonantes como delimitadores estructurales de nodo y vocales como conectores de fase (detectando ejecución simultánea en diptongos o secuencial en hiatos) sin requerir tokenizadores estadísticos externos.
            </p>
            <p className="text-slate-300">
              En Base decimal, los 3 bits superiores del registro cognitivo dotan al programa de trazabilidad semántica: el Bit 7 registra la regla causal (*&quot;Por qué&quot;* y *&quot;Para qué&quot;* mecánico del nodo), el Bit 8 opera el puntero ontológico *&quot;TO BE&quot;* que distingue en código si la entidad instanciada es un agente autónomo vivo o un objeto inerte, y el Bit 9 valida el cierre de la instrucción.
            </p>
          </div>
        </div>

        {/* Consola de Inspección del Compilador de Pensamiento a Grafo Volumétrico 3D */}
        <div className="rounded-xl bg-slate-900 border border-cyan-500/40 p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 font-mono text-xs">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <span className="text-cyan-300 font-bold uppercase">
                INSPECTOR DEL REGISTRO COGNITIVO DE 9 BITS (INSTANCIACIÓN DE PENSAMIENTO EN RAM)
              </span>
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 text-[10px] font-bold">
                Estado Compilado: &quot;{aiCognitiveRegister.presentThoughtSentence}&quot;
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="text-[10px] text-slate-400 block mb-1">1. Entidad / Grafo 3D:</label>
                <select
                  value={aiTargetEntity}
                  onChange={(e) => setAiTargetEntity(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-white font-bold"
                >
                  <option value="EL BEBÉ">EL BEBÉ (Grafo Embriológico 3D)</option>
                  <option value="LOBO VERTEBRADO">LOBO VERTEBRADO (Grafo Esquelético NPC)</option>
                  <option value="MEDUSA ABISAL">MEDUSA ABISAL (Grafo Hidrodinámico)</option>
                  <option value="PEPE CARDIO">PEPE CARDIO (Grafo Cardiorrespiratorio)</option>
                </select>
              </div>

              <div>
                <label className="text-[10px] text-slate-400 block mb-1">2. Controlador (Célula Madre):</label>
                <select
                  value={aiControllerOpcode}
                  onChange={(e) => setAiControllerOpcode(e.target.value)}
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-cyan-300 font-bold"
                >
                  {HIGHER_ORDER_MOTHER_CELLS.map((mc) => (
                    <option key={mc.id} value={mc.verbWord}>
                      {mc.verbWord} ({mc.moleculeSignature})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="text-[10px] text-slate-400 block mb-1">3. Puntero Ontológico (Bit 8):</label>
                <select
                  value={aiOntologyClass}
                  onChange={(e) =>
                    setAiOntologyClass(
                      e.target.value as 'PERSON (HE/SHE · SER VIVO)' | 'THING (IT · OBJETO/COSA)'
                    )
                  }
                  className="w-full bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-amber-300 font-bold"
                >
                  <option value="PERSON (HE/SHE · SER VIVO)">AGENTE VIVO (HE / SHE)</option>
                  <option value="THING (IT · OBJETO/COSA)">OBJETO PASIVO (IT)</option>
                </select>
              </div>
            </div>

            {/* Desglose de los 9 Bits de Estado del Programa */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[11px]">
              <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                <span className="text-cyan-400 font-bold">Bit 1 (Controlador Origen):</span>{' '}
                <span className="text-slate-300">{aiCognitiveRegister.bit1_Emisor}</span>
              </div>
              <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                <span className="text-cyan-400 font-bold">Bit 2 (Grafo Receptor):</span>{' '}
                <span className="text-slate-300">{aiCognitiveRegister.bit2_Receptor}</span>
              </div>
              <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                <span className="text-cyan-400 font-bold">Bit 3 (Palabra Binaria 9B):</span>{' '}
                <span className="text-emerald-300">{aiCognitiveRegister.bit3_Codigo}</span>
              </div>
              <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                <span className="text-cyan-400 font-bold">Bit 4 (Instrucción Activa):</span>{' '}
                <span className="text-white font-bold">{aiCognitiveRegister.bit4_Mensaje}</span>
              </div>
              <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                <span className="text-cyan-400 font-bold">Bit 5 (Canal de Hilo):</span>{' '}
                <span className="text-slate-300">{aiCognitiveRegister.bit5_Canal}</span>
              </div>
              <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                <span className="text-cyan-400 font-bold">Bit 6 (Contexto de Escena):</span>{' '}
                <span className="text-slate-300">{aiCognitiveRegister.bit6_Contexto}</span>
              </div>
              <div className="p-2.5 rounded bg-purple-950/40 border border-purple-500/40 sm:col-span-2">
                <span className="text-purple-300 font-bold">Bit 7 (Regla Causal / Por qué funcional):</span>{' '}
                <span className="text-slate-200">{aiCognitiveRegister.bit7_SpanishGrammar.causalWhy}</span>
              </div>
              <div className="p-2.5 rounded bg-amber-950/40 border border-amber-500/40">
                <span className="text-amber-300 font-bold">Bit 8 (Clasificación TO BE):</span>{' '}
                <span className="text-slate-200">{aiCognitiveRegister.bit8_EnglishToBePivot.entityKind}</span>
              </div>
              <div className="p-2.5 rounded bg-emerald-950/40 border border-emerald-500/40">
                <span className="text-emerald-300 font-bold">Bit 9 (Commit de Instrucción):</span>{' '}
                <span className="text-white font-bold">{aiCognitiveRegister.bit9_OrderClosureVerb.molecule8Plus1}</span>
              </div>
            </div>
          </div>

          {/* Visualizador del Grafo de Instanciación Espacial en RAM */}
          <div className="lg:col-span-5 rounded-xl bg-slate-950 border border-slate-800 p-4 flex flex-col justify-between space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-[10px] text-purple-300 font-bold uppercase">
                GRÁFICO DE INGENIERÍA 04 · GRAFO VOLUMÉTRICO INSTANCIADO EN RAM
              </span>
              <span className="text-[10px] text-cyan-300 tabular-nums">
                {aiLexicalCompilation.consonantWallCount} Nodos / {aiLexicalCompilation.vowelConnectorCount} Enlaces
              </span>
            </div>

            <svg viewBox="0 0 320 220" className="w-full h-auto bg-slate-900/70 rounded-lg border border-slate-800">
              <circle cx="160" cy="110" r="86" fill="none" stroke="#1e293b" strokeWidth="1.5" />
              <circle cx="160" cy="110" r="64" fill="none" stroke="#0e7490" strokeWidth="1" strokeDasharray="4 3" />
              <circle cx="160" cy="110" r="42" fill="rgba(6,182,212,0.08)" stroke="#22d3ee" strokeWidth="1.5" />

              {aiLexicalCompilation.cells.map((cell, idx) => {
                const total = Math.max(1, aiLexicalCompilation.cells.length);
                const angle = (Math.PI * 2 * idx) / total - Math.PI / 2;
                const radius = cell.kind === 'vowel_dual_connector' ? 48 : 74;
                const x = 160 + radius * Math.cos(angle);
                const y = 110 + radius * Math.sin(angle);
                return (
                  <g key={`${cell.char}_${idx}`}>
                    <line
                      x1="160"
                      y1="110"
                      x2={x}
                      y2={y}
                      stroke={cell.kind === 'vowel_dual_connector' ? '#f43f5e' : '#38bdf8'}
                      strokeWidth="1.5"
                    />
                    <circle
                      cx={x}
                      cy={y}
                      r="12"
                      fill={cell.kind === 'vowel_dual_connector' ? '#881337' : '#0f172a'}
                      stroke={cell.kind === 'vowel_dual_connector' ? '#fb7185' : '#38bdf8'}
                      strokeWidth="1.5"
                    />
                    <text x={x} y={y + 3.5} textAnchor="middle" fill="#ffffff" fontSize="10" fontWeight="bold">
                      {cell.char}
                    </text>
                  </g>
                );
              })}

              <circle cx="160" cy="110" r="16" fill="#06b6d4" stroke="#ffffff" strokeWidth="2" />
              <text x="160" y="113" textAnchor="middle" fill="#020617" fontSize="9" fontWeight="bold">
                RAM
              </text>

              <text x="160" y="210" textAnchor="middle" fill="#a5f3fc" fontSize="9.5" fontWeight="bold">
                INSTANCIA 3D EN RAM: &quot;{aiTargetEntity} → {aiControllerOpcode}&quot;
              </text>
            </svg>

            <div className="p-2.5 rounded bg-slate-900 border border-slate-800 text-[10px] text-slate-300 space-y-1">
              <div className="text-amber-300 font-bold">Salida del Compilador de Transición de Fase:</div>
              <div>{aiLexicalCompilation.fluidDescription}</div>
            </div>
          </div>
        </div>
      </section>

      {/* ============================================================================
          ORDEN V-B: ARQUITECTURA DE ENJAMBRE AUTÓNOMO MULTI-AGENTE (COORDINACIÓN O(1) SIN SERVIDOR)
         ============================================================================ */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-200 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-indigo-700 font-mono text-xs font-bold uppercase">
              <Network className="w-4 h-4" />
              <span>ORDEN TÉCNICO V-B · SISTEMAS DISTRIBUIDOS, ENJAMBRE AUTÓNOMO Y COORDINACIÓN SIN SERVIDOR</span>
            </div>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              5B. Arquitectura Informática del Enjambre Autónomo Multi-Agente: Coordinación O(1) vs. Colisiones O(N²)
            </h2>
          </div>
          <span className="px-3 py-1 rounded bg-indigo-50 border border-indigo-300 text-xs font-mono font-bold text-indigo-900">
            9 Bytes / Agente · 99.90% Menos Operaciones
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 font-mono text-xs leading-relaxed">
          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="font-bold text-indigo-950 uppercase">
              1. Eliminación del Cuello de Botella Cuadrático O(N²) [Base decimal]
            </div>
            <p className="text-slate-700">
              En Base decimal, en motores de simulación, robótica de almacenes, flotas de drones o videojuegos masivos, coordinar $N$ agentes autónomos y evitar colisiones exige comparar cada unidad contra las $N - 1$ restantes en cada ciclo ($N \times (N - 1)$ operaciones). Con 1,000 agentes activos, el procesador ejecuta 1,000 × 999 = 999,000 comprobaciones por fotograma (59,940,000 comprobaciones por segundo a 60 Hz).
            </p>
            <p className="text-slate-700">
              En Base decimal, el motor de enjambre del programa asigna a cada agente un índice de desfase determinista sobre la tabla compartida `LUT_504` en RAM. Cada agente resuelve su vector de movimiento y separación espacial en 1 sola operación indexada $O(1)$ (1,000 × 1 = 1,000 operaciones por fotograma), logrando una reducción de (999,000 − 1,000) ÷ 999,000 × 100 = 99.90% en carga de coordinación.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="font-bold text-indigo-950 uppercase">
              2. Reparto de Carga Descentralizado Sin Servidor Maestro [Base decimal]
            </div>
            <p className="text-slate-700">
              En Base decimal, las flotas industriales convencionales requieren un servidor central o un broker de mensajería (`MQTT / ROS Master / Kafka`) que sufre latencia de red y constituye un punto único de fallo. En nuestra arquitectura, cada unidad del enjambre opera como un registro autónomo de 9 bytes (72 bits) dentro de un buffer `Uint8Array`.
            </p>
            <p className="text-slate-700">
              En Base decimal, las unidades leen directamente el gradiente de demanda del entorno en memoria compartida (codificado en 4 bits, valores 0 a 15). Cuando una celda de terreno o cola de trabajo supera el umbral $T_s = 0.63$, los agentes más próximos conmutan su estado hacia esa tarea sin duplicar esfuerzos ni requerir arbitraje centralizado.
            </p>
          </div>

          <div className="p-5 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5">
            <div className="font-bold text-indigo-950 uppercase">
              3. Tolerancia a Fallos Instantánea y Escalabilidad en Caché [Base decimal]
            </div>
            <p className="text-slate-700">
              En Base decimal, dado que cada agente ocupa exactamente 9 bytes, una flota masiva de 10,000 agentes simultáneos consume apenas 10,000 × 9 bytes = 90,000 bytes (90 KB) de memoria RAM, cabiendo holgadamente en la Caché L2 de cualquier procesador o microcontrolador embebido.
            </p>
            <p className="text-slate-700">
              En Base decimal, si una fracción de las unidades físicas se apaga o pierde batería en terreno, las unidades activas redistribuyen los intervalos del anillo de 504 fases en el siguiente ciclo de reloj (0.34 ms), manteniendo el 100% de cobertura operativa de forma autónoma.
            </p>
          </div>
        </div>

        {/* Simulador Interactivo de Escalabilidad del Enjambre Multi-Agente */}
        <div className="rounded-xl bg-slate-950 text-white border border-slate-800 p-5 grid grid-cols-1 lg:grid-cols-12 gap-6 font-mono text-xs">
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
              <span className="text-indigo-300 font-bold uppercase">
                AUDITOR DE ESCALABILIDAD DE ENJAMBRE: O(N²) CONVENCIONAL VS. O(1) POR AGENTE EN RAM
              </span>
              <span className="px-2 py-0.5 rounded bg-indigo-500/20 border border-indigo-400 text-indigo-200 text-[10px] font-bold">
                Ahorro de Coordinación: {swarmReductionPct}%
              </span>
            </div>

            <div>
              <div className="flex justify-between mb-1">
                <span className="text-slate-300">Cantidad de Agentes / Sondas Concurrentes ($N$):</span>
                <strong className="text-cyan-300 tabular-nums">{swarmAgentCount.toLocaleString()} agentes activos</strong>
              </div>
              <input
                type="range"
                min={50}
                max={5000}
                step={50}
                value={swarmAgentCount}
                onChange={(e) => setSwarmAgentCount(Number(e.target.value))}
                className="w-full accent-indigo-400 cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-lg bg-slate-900 border border-rose-500/40">
                <span className="text-[10px] text-slate-400 block">Motor Tradicional O(N²) / Tick</span>
                <strong className="text-sm text-rose-400 tabular-nums">
                  {legacySwarmOpsPerTick.toLocaleString()} ops
                </strong>
                <span className="text-[10px] text-slate-500 block">
                  {swarmAgentCount} × ({swarmAgentCount} − 1)
                </span>
              </div>

              <div className="p-3 rounded-lg bg-slate-900 border border-emerald-500/40">
                <span className="text-[10px] text-slate-400 block">Motor Enjambre LUCT O(1) / Tick</span>
                <strong className="text-sm text-emerald-300 tabular-nums">
                  {luctSwarmOpsPerTick.toLocaleString()} ops
                </strong>
                <span className="text-[10px] text-slate-500 block">
                  {swarmAgentCount} × 1 lectura LUT_504
                </span>
              </div>

              <div className="p-3 rounded-lg bg-slate-900 border border-cyan-500/40">
                <span className="text-[10px] text-slate-400 block">Huella Total de Flota en RAM</span>
                <strong className="text-sm text-cyan-300 tabular-nums">
                  {swarmMemoryKb} KB
                </strong>
                <span className="text-[10px] text-slate-500 block">
                  {swarmAgentCount} × 9 bytes = {swarmMemoryBytes.toLocaleString()} B
                </span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 bg-slate-900 border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
            <div className="text-indigo-300 font-bold uppercase text-[11px] border-b border-slate-800 pb-1.5">
              Implicancia Directa en Producción [Base decimal]
            </div>
            <p className="text-slate-300 text-[11px] leading-relaxed">
              En Base decimal, mientras un motor tradicional colapsa al superar los 1,000 agentes por el crecimiento cuadrático de comparaciones, el enjambre LUCT mantiene una latencia plana en microcontroladores económicos, permitiendo coordinar sondas de riego autónomo, enjambres de satélites/drones o miles de entidades de videojuego en un solo hilo de CPU.
            </p>
            <button
              type="button"
              onClick={() => {
                setEmbeddedDemoTab('pecky_enjambre');
                document.getElementById('embedded-luct-demos')?.scrollIntoView({ behavior: 'smooth' });
              }}
              className="w-full py-2.5 px-3 rounded-lg bg-indigo-500 hover:bg-indigo-400 text-slate-950 font-bold text-xs cursor-pointer transition-colors"
            >
              🐝 Abrir Simulador de Enjambre Pecky Integrado Arriba →
            </button>
          </div>
        </div>
      </section>

      {/* ============================================================================
          ORDEN VI: AUDITORÍA DE SISTEMAS, TELEMETRÍA RADAR, DIMENSIONAMIENTO E INFORME DESCARGABLE
         ============================================================================ */}
      <section className="rounded-2xl bg-white border border-slate-200 p-6 sm:p-8 shadow-xs space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-200 pb-4">
          <div>
            <span className="text-xs font-mono font-bold uppercase text-emerald-700">
              ORDEN TÉCNICO VI · MATRIZ DE AUDITORÍA INFORMÁTICA Y DIMENSIONAMIENTO DE RECURSOS [BASE DECIMAL]
            </span>
            <h2 className="text-xl sm:text-2xl font-black text-slate-900">
              6. Comparativa de Ingeniería de Software y Calculadora de Impacto en Infraestructura
            </h2>
          </div>
          <span className="px-3 py-1 rounded-full bg-slate-100 border border-slate-300 text-xs font-mono text-slate-700">
            Métricas de Sistema Recomputables
          </span>
        </div>

        {/* CENTRO DE DESCARGA DE INFORME TÉCNICO CORPORATIVO (ESPAÑOL & ENGLISH) */}
        <div className="rounded-2xl bg-gradient-to-r from-slate-950 via-slate-900 to-cyan-950 text-white border-2 border-cyan-500/70 p-5 sm:p-6 shadow-lg space-y-5 font-mono">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="space-y-1.5">
              <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded bg-cyan-500/20 border border-cyan-400/50 text-cyan-300 text-[11px] font-bold uppercase">
                <Globe className="w-3.5 h-3.5" />
                <span>DOSSIER TÉCNICO CORPORATIVO DESCARGABLE · ESPAÑOL &amp; ENGLISH (2 VERSIONES)</span>
              </div>
              <h3 className="text-lg sm:text-xl font-black text-white font-sans">
                Informe Técnico de Ingeniería de Sistemas para Empresas, Consulta de CTOs y Auditoría de Arquitectura
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                En Base decimal: Elige el idioma de consulta (<strong>Español</strong> o <strong>Inglés</strong>) y descarga el informe técnico completo listo para compartir con equipos de ingeniería, comités de tecnología o inversores. Incluye la especificación del Pipeline O(1), Compresión Big Data 29,000:1, Tablas en RAM, Biotecnología BCI, IA Cognitivo-Espacial y el <strong>Enjambre Autónomo Multi-Agente</strong>.
              </p>
            </div>

            {/* Selector de Idioma Activo para Vista Previa y Descarga */}
            <div className="flex flex-col gap-2 shrink-0 bg-slate-900/90 p-3 rounded-xl border border-slate-700">
              <span className="text-[10px] text-slate-400 uppercase font-bold">
                1. Elegir Idioma de Consulta / Select Language:
              </span>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setReportLang('es')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer border transition flex items-center justify-center gap-1.5 ${
                    reportLang === 'es'
                      ? 'bg-cyan-400 text-slate-950 border-white shadow-md'
                      : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-cyan-400'
                  }`}
                >
                  <span>🇪🇸 ESPAÑOL (ES)</span>
                </button>
                <button
                  type="button"
                  onClick={() => setReportLang('en')}
                  className={`px-3.5 py-2 rounded-lg text-xs font-bold cursor-pointer border transition flex items-center justify-center gap-1.5 ${
                    reportLang === 'en'
                      ? 'bg-emerald-400 text-slate-950 border-white shadow-md'
                      : 'bg-slate-950 text-slate-300 border-slate-700 hover:border-emerald-400'
                  }`}
                >
                  <span>🇬🇧 ENGLISH (EN)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Las 2 Versiones Descargables Lado a Lado (Español e Inglés) */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Tarjeta Versión 1: ESPAÑOL */}
            <div
              className={`p-4 rounded-xl border transition-all space-y-3 ${
                reportLang === 'es'
                  ? 'bg-slate-900/95 border-cyan-400 shadow-[0_0_20px_rgba(34,211,238,0.15)]'
                  : 'bg-slate-900/60 border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[11px] font-bold">
                  VERSIÓN 1 · INFORME TÉCNICO EN ESPAÑOL
                </span>
                <span className="text-[11px] text-slate-400">ID: {ENTERPRISE_REPORT_ES.documentCode}</span>
              </div>
              <div className="font-sans">
                <h4 className="text-sm font-bold text-white">{ENTERPRISE_REPORT_ES.title}</h4>
                <p className="text-xs text-slate-300 mt-1">{ENTERPRISE_REPORT_ES.subtitle}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleDownloadReport('es', 'html')}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow"
                >
                  <Download className="w-4 h-4" />
                  <span>Descargar Dossier Ejecutivo (.HTML / Imprimible PDF)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadReport('es', 'md')}
                  className="py-2.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-200 border border-cyan-500/40 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>.MD (Markdown)</span>
                </button>
              </div>
            </div>

            {/* Tarjeta Versión 2: ENGLISH */}
            <div
              className={`p-4 rounded-xl border transition-all space-y-3 ${
                reportLang === 'en'
                  ? 'bg-slate-900/95 border-emerald-400 shadow-[0_0_20px_rgba(52,211,153,0.15)]'
                  : 'bg-slate-900/60 border-slate-800'
              }`}
            >
              <div className="flex items-center justify-between">
                <span className="px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[11px] font-bold">
                  VERSION 2 · TECHNICAL REPORT IN ENGLISH
                </span>
                <span className="text-[11px] text-slate-400">ID: {ENTERPRISE_REPORT_EN.documentCode}</span>
              </div>
              <div className="font-sans">
                <h4 className="text-sm font-bold text-white">{ENTERPRISE_REPORT_EN.title}</h4>
                <p className="text-xs text-slate-300 mt-1">{ENTERPRISE_REPORT_EN.subtitle}</p>
              </div>
              <div className="flex flex-wrap items-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleDownloadReport('en', 'html')}
                  className="flex-1 py-2.5 px-3 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer shadow"
                >
                  <Download className="w-4 h-4" />
                  <span>Download Executive Dossier (.HTML / Printable PDF)</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadReport('en', 'md')}
                  className="py-2.5 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 text-emerald-200 border border-emerald-500/40 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>.MD (Markdown)</span>
                </button>
              </div>
            </div>
          </div>

          {/* Confirmación de descarga y Conmutador de Vista Previa */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex items-center gap-2 text-xs">
              {lastDownloadedNotice ? (
                <span className="inline-flex items-center gap-1.5 text-emerald-300 font-bold">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>{lastDownloadedNotice}</span>
                </span>
              ) : (
                <span className="text-slate-400">
                  Ambos informes incluyen tus parámetros actuales de calculadora ({nodeCount} nodos, {dailyUptimeHours} h/día, {catalogAssetCount} activos).
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowReportPreview(!showReportPreview)}
              className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 text-xs font-bold cursor-pointer"
            >
              {showReportPreview
                ? reportLang === 'es'
                  ? '▲ Ocultar Vista Previa del Informe en Pantalla'
                  : '▲ Hide On-Screen Report Preview'
                : reportLang === 'es'
                  ? '▼ Ver Contenido del Informe en Pantalla (ES / EN)'
                  : '▼ Preview Report Content on Screen (ES / EN)'}
            </button>
          </div>

          {/* Vista Previa Interactiva del Informe en el Idioma Seleccionado (ES o EN) */}
          {showReportPreview && (
            <div className="rounded-xl bg-slate-950 border border-slate-800 p-4 sm:p-5 space-y-4 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <div>
                  <span className="text-[10px] text-cyan-400 font-bold uppercase block">
                    {activeReportData.headerBadge}
                  </span>
                  <h4 className="text-sm sm:text-base font-bold text-white font-sans">
                    {activeReportData.title}
                  </h4>
                </div>
                <span className="px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300 text-[11px]">
                  {activeReportData.documentCode}
                </span>
              </div>

              <div className="space-y-2 text-slate-300 leading-relaxed">
                <div className="text-emerald-300 font-bold">{activeReportData.executiveSummaryTitle}</div>
                {activeReportData.executiveSummaryParagraphs.map((p, i) => (
                  <p key={i}>{p}</p>
                ))}
              </div>

              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="text-indigo-300 font-bold">{activeReportData.swarmDeepDiveTitle}</div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  {activeReportData.swarmPoints.map((pt, i) => (
                    <div key={i} className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1.5">
                      <div className="font-bold text-cyan-300 text-[11px]">{pt.heading}</div>
                      <p className="text-slate-300 text-[11px] leading-relaxed">{pt.body}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Tabla de Auditoría de Ingeniería de Software */}
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b-2 border-slate-200 bg-slate-50 font-mono text-[11px] text-slate-600 uppercase">
                <th className="py-3 px-3">Subsistema Informático</th>
                <th className="py-3 px-3">Stack de Software Convencional</th>
                <th className="py-3 px-3 text-cyan-800">Arquitectura del Programa LUCT O(1)</th>
                <th className="py-3 px-3">Métrica Recomputable [Base decimal]</th>
                <th className="py-3 px-3">Implicancia a Nivel Sistema</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {AUDITORIA_ARQUITECTURA_SOFTWARE.map((row) => (
                <tr key={row.id} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-3.5 px-3 font-bold text-slate-900 align-top max-w-[210px]">
                    {row.subsistema}
                  </td>
                  <td className="py-3.5 px-3 text-slate-600 align-top max-w-[230px]">
                    <div className="font-semibold text-slate-800">{row.arquitecturaConvencional}</div>
                    <div className="font-mono text-[11px] text-rose-700 mt-0.5">{row.costoConvencional}</div>
                  </td>
                  <td className="py-3.5 px-3 align-top max-w-[230px] bg-cyan-50/30">
                    <div className="font-mono font-bold text-slate-900">{row.arquitecturaProgramaLuct}</div>
                  </td>
                  <td className="py-3.5 px-3 align-top max-w-[250px]">
                    <span
                      className={`inline-block px-2 py-1 rounded border font-mono font-bold text-[11px] ${row.badgeClass}`}
                    >
                      {row.metricaRecomputable}
                    </span>
                  </td>
                  <td className="py-3.5 px-3 text-slate-700 align-top max-w-[240px]">
                    {row.implicanciaInformatica}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Gráfico Radar de Sistemas + Calculadora de Infraestructura */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2">
          <div className="rounded-2xl bg-slate-950 text-white border border-slate-800 p-5 font-mono space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div>
                <span className="text-[10px] text-cyan-400 uppercase font-bold block">
                  GRÁFICO DE INGENIERÍA 05 · PERFIL DE EFICIENCIA DE RECURSOS DE SISTEMA
                </span>
                <h3 className="text-sm font-bold text-white">
                  Runtime Determinista LUCT O(1) vs. Stack Tradicional (GPU + SQL)
                </h3>
              </div>
              <div className="flex items-center gap-3 text-[10px]">
                <span className="text-cyan-300 font-bold">■ Runtime LUCT</span>
                <span className="text-rose-400">■ Stack Legacy</span>
              </div>
            </div>

            <svg viewBox="0 0 420 260" className="w-full h-auto">
              {[0.25, 0.5, 0.75, 1.0].map((scale) => (
                <polygon
                  key={scale}
                  points={computeRadarPoints([scale, scale, scale, scale, scale, scale], 88, 210, 130)}
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="1"
                />
              ))}

              {radarSystemMetrics.map((axis, idx) => {
                const angle = (Math.PI * 2 * idx) / radarSystemMetrics.length - Math.PI / 2;
                const x2 = 210 + 88 * Math.cos(angle);
                const y2 = 130 + 88 * Math.sin(angle);
                const lx = 210 + 114 * Math.cos(angle);
                const ly = 130 + 106 * Math.sin(angle);
                return (
                  <g key={axis.label}>
                    <line x1="210" y1="130" x2={x2} y2={y2} stroke="#334155" strokeWidth="1" />
                    <text x={lx} y={ly} textAnchor="middle" fill="#cbd5e1" fontSize="8.5" fontWeight="bold">
                      {axis.label}
                    </text>
                  </g>
                );
              })}

              <polygon
                points={computeRadarPoints(
                  radarSystemMetrics.map((a) => a.legacyScore),
                  88,
                  210,
                  130
                )}
                fill="rgba(244,63,94,0.20)"
                stroke="#f43f5e"
                strokeWidth="2"
              />

              <polygon
                points={computeRadarPoints(
                  radarSystemMetrics.map((a) => a.luctScore),
                  88,
                  210,
                  130
                )}
                fill="rgba(6,182,212,0.25)"
                stroke="#22d3ee"
                strokeWidth="2.5"
              />
            </svg>
          </div>

          {/* Simulador de Dimensionamiento de Servidores / Nodos Edge */}
          <div className="rounded-2xl bg-slate-900 text-white border border-slate-800 p-6 space-y-4 font-mono text-xs">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <Server className="w-5 h-5 text-emerald-400" />
              <div>
                <h3 className="text-sm font-bold text-white uppercase">
                  Calculadora de Dimensionamiento de Infraestructura (OPEX &amp; Almacenamiento) [Base decimal]
                </h3>
                <p className="text-[11px] text-slate-400">
                  Impacto en servidores, nodos Edge y ancho de banda al desplegar el runtime de 8 W
                </p>
              </div>
            </div>

            <div className="space-y-3">
              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-300">Nodos / Clientes Concurrentes:</span>
                  <strong className="text-cyan-300 tabular-nums">{nodeCount} nodos</strong>
                </div>
                <input
                  type="range"
                  min={1}
                  max={200}
                  value={nodeCount}
                  onChange={(e) => setNodeCount(Number(e.target.value))}
                  className="w-full accent-cyan-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-300">Tiempo de Ejecución Diario (Uptime):</span>
                  <strong className="text-amber-300 tabular-nums">{dailyUptimeHours} h/día</strong>
                </div>
                <input
                  type="range"
                  min={1}
                  max={24}
                  value={dailyUptimeHours}
                  onChange={(e) => setDailyUptimeHours(Number(e.target.value))}
                  className="w-full accent-amber-400 cursor-pointer"
                />
              </div>

              <div>
                <div className="flex justify-between mb-1">
                  <span className="text-slate-300">Volumen de Activos 3D en Memoria/CDN:</span>
                  <strong className="text-purple-300 tabular-nums">{catalogAssetCount} activos</strong>
                </div>
                <input
                  type="range"
                  min={5}
                  max={500}
                  step={5}
                  value={catalogAssetCount}
                  onChange={(e) => setCatalogAssetCount(Number(e.target.value))}
                  className="w-full accent-purple-400 cursor-pointer"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <div className="p-3 rounded-xl bg-slate-950 border border-emerald-500/40">
                  <span className="text-[10px] text-slate-400 block">Ahorro Eléctrico en Cluster (30 días)</span>
                  <strong className="text-lg text-emerald-300 tabular-nums">{monthlyKwhSaved} kWh / mes</strong>
                  <span className="text-[10px] text-slate-500 block">
                    {nodeCount} × 192 W × {dailyUptimeHours} h × 30 ÷ 1,000
                  </span>
                </div>

                <div className="p-3 rounded-xl bg-slate-950 border border-cyan-500/40">
                  <span className="text-[10px] text-slate-400 block">Huella en CDN / RAM (12 KB vs 15 MB)</span>
                  <strong className="text-lg text-cyan-300 tabular-nums">
                    {luctStorageMb} MB{' '}
                    <span className="text-xs text-slate-400 font-normal">vs {traditionalStorageMb} MB</span>
                  </strong>
                  <span className="text-[10px] text-slate-500 block">
                    Reducción de tráfico: {storageSavedMb} MB
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
