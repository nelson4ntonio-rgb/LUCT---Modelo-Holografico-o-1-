/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * ResonanciaEnjambreView.tsx
 * DEMOSTRACIÓN EMPRESARIAL AGROINDUSTRIAL: ENJAMBRE DESCENTRALIZADO "PECKY" — CAÑA DE AZÚCAR (ÓPTIMO 15%)
 * Diseñado para presentación ante Ingenieros Agrónomos, Jefes de Campo y Directores de Zafra / Ingenios Azucareros.
 *
 * MECANISMOS REALES DE CAMPO INTEGRADOS:
 * 1. Termografía Foliar Infrarroja (T_c en °C) y Delta Térmico del Dosel (ΔT = T_c - T_amb, Índice CWSI):
 *    - T_amb de referencia = 28.0 °C.
 *    - Planta Pequeña / Rezagada con Estrés (T_c = 31.0 °C a 34.5 °C, ΔT > +3.0 °C): Cierre estomático por déficit radicular; no transpira ni elonga entrenudos (altura 0.95 m a 1.65 m).
 *    - Transpiración Vegetativa Activa (T_c = 26.0 °C a 27.2 °C, ΔT = -2.0 °C a -0.8 °C): Estomas abiertos, elongación celular rápida pero baja concentración de sacarosa (< 13.0% POL).
 *    - Meseta Térmica de Madurez Óptima de Zafra (T_c = 28.0 °C a 28.8 °C, ΔT = 0.0 °C a +0.8 °C): Equilibrio hídrico del 15.0% y concentración comercial de sacarosa en 15.0% POL (150 kg azúcar / t caña).
 *
 * 2. Gestión Selectiva de Plantas Más Pequeñas (Crecimiento Diferencial por Tallo):
 *    - Cada parcela modela 5 tallos individuales con su propia altura (m) y temperatura foliar (°C).
 *    - Si en una parcela unos tallos ya miden 2.85 m - 3.00 m y otros están rezagados (1.10 m - 1.65 m con calor foliar > 31 °C), el dron Pecky IGNORA los tallos altos y SOLO interviene sobre los tallos más pequeños con micro-riego y bioestimulante hasta nivelar el porte del lote.
 *    - Regla Agronómica Estricta: El Madurante se BLOQUEA automáticamente sobre plantas pequeñas (< 2.45 m) para no enanizarlas ni perder tonelaje (TCH).
 *
 * 3. Aplicación Visible de Madurante (Pre-Zafra 45-60 días) y Dictamen de Cosecha vs Falta de Madurez:
 *    - Cuando los tallos alcanzan porte uniforme (>= 2.55 m) pero el calor foliar indica vigor vegetativo acuoso (T_c < 27.3 °C, humedad > 15% y Sacarosa POL < 14.5%), el sistema emite [⏳ ALERTA: FALTA MADUREZ EN EL LOTE] y el dron nebuliza visiblemente [🧪 MADURANTE] sobre el cogollo.
 *    - El madurante frena el meristemo apical, lleva la reserva hídrica al 15.0% y concentra la sacarosa hasta el 15.0% POL (Índice de Madurez Brix_sup/Brix_inf >= 0.96), activando la [🚜 ALERTA DE COSECHA ÓPTIMA (LISTO PARA CORTE)].
 *
 * 4. Detección Termográfica de Hormigueros (SOLO AVISO por Infraestructura):
 *    - Los nidos subterráneos (Atta / Acromyrmex) generan una anomalía térmica en suelo (+3.5 °C por cámara de hongo). Por límite físico de chasis (45g a 65g), el micro-dron NO fumiga el hormiguero: fija una baliza O(1) georreferenciada para la brigada terrestre.
 */

import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  CloudRain,
  Wind,
  Bug,
  Plus,
  Shield,
  Droplets,
  FlaskConical,
  AlertTriangle,
  Cpu,
  Maximize2,
  Minimize2,
  Download,
  CheckCircle2,
  Sprout,
  Scale,
  Radio,
  Thermometer,
  Eye,
  TrendingUp,
} from 'lucide-react';

export type DroneToolAttachment =
  | 'MULTI_RIEGO_MADURANTE'
  | 'INSECTICIDA_FOLIAR'
  | 'TERMOGRAFIA_INFRARROJA';

export type DroneRole = 'WORKER' | 'SENTINEL';

export type DroneActionState =
  | 'PATROL_MATRIX'
  | 'NURTURE_SMALL_STALKS'
  | 'APPLY_RIPENER_CROWN'
  | 'APPLY_IRRIGATION'
  | 'APPLY_INSECTICIDE'
  | 'MARKING_ANTHILL_ALERT'
  | 'EXECUTING_CUSTOM_TASK'
  | 'RECHARGING_BASE';

export type CaneInterventionChoice =
  | 'AUTO_LUCT'
  | 'SOLO_PEQUENAS'
  | 'MADURANTE'
  | 'RIEGO'
  | 'INSECTICIDA';

export type LotMaturityVerdict =
  | 'CRECIMIENTO_DESIGUAL'
  | 'FALTA_MADUREZ'
  | 'MADURANDO_CON_INSUMO'
  | 'LISTO_PARA_COSECHA';

export interface IndividualCaneStalk {
  index: number;
  /** Altura real del tallo en metros (0.85 m = plántula/rezagada, 3.00 m = tallo adulto de zafra) */
  heightMeters: number;
  /** Temperatura foliar infrarroja del tallo (°C). Óptimo zafra = 28.0–28.8 °C; Estrés en planta pequeña > 31.0 °C */
  leafTempC: number;
  /** Indica si actualmente está recibiendo micro-riego focalizado por ser más pequeña */
  beingNurtured: boolean;
}

export interface CaneSectorNode {
  id: string;
  code: string;
  col: number;
  row: number;
  x: number;
  y: number;
  /** 5 tallos individuales dentro de la parcela para visualizar crecimiento desigual y gestión selectiva */
  stalks: IndividualCaneStalk[];
  /** Temperatura foliar promedio del dosel (°C) */
  avgCanopyTempC: number;
  /** Saturación / Reserva Funcional Hídrica (%). Óptimo fijo = 15.0% */
  hydrationReservePct: number;
  /** Concentración comercial de Sacarosa POL (% Caña). Óptimo comercial = 15.0% (150 kg azúcar / t caña) */
  sucrosePolPct: number;
  /** Índice de Madurez Refractométrico (Brix Superior / Brix Inferior, óptimo de corte >= 0.95) */
  brixMaturityIndex: number;
  /** Dosis acumulada de Madurante aplicada en cogollo (0..100%) */
  ripenerAppliedPct: number;
  /** Proporción de salud de Biomasa Estructural (85% fibra/agua + 15% sacarosa) */
  stalkBiomassHealthPct: number;
  /** Nivel de plaga foliar en hojas/tallo (0..100) — tratable por micro-dron */
  foliarPestLevel: number;
  /** Hormiguero subterráneo detectado por anomalía térmica — SOLO AVISO (no fumigable por micro-dron) */
  hasAntHill: boolean;
  antHillAlertLogged: boolean;
  antHillSeverity: number;
  /** Dictamen agronómico automático del lote a partir de temperatura, altura y sacarosa */
  maturityVerdict: LotMaturityVerdict;
  /** Alerta de cosecha ya emitida en bitácora */
  harvestAlertLogged: boolean;
  /** Tarea adicional asignada al vuelo */
  customTask: null | {
    type: 'MADURANTE' | 'RIEGO_PEQUENAS' | 'PODA_DESHOJE' | 'FERTILIZANTE';
    label: string;
    progressPct: number;
  };
  lastActionLabel: string;
}

export interface PeckyDroneUnit {
  id: string;
  name: string;
  x: number;
  y: number;
  vx: number;
  vy: number;
  angle: number;
  role: DroneRole;
  state: DroneActionState;
  tool: DroneToolAttachment;
  weightGrams: number; // 45g a 65g nominal (rango 35g a 85g)
  chipModel: 'ESP32-C3 (RISC-V)' | 'STM32F4 (Cortex-M4)';
  batteryPct: number;
  payloadPct: number;
  targetSectorId: string | null;
  /** Índice del tallo pequeño (0..4) que está gestionando selectivamente */
  targetStalkIdx: number | null;
  colorHex: string;
  byte9Signature: string;
}

export interface FieldAlertEntry {
  id: string;
  timestamp: string;
  sectorCode: string;
  coordsLabel: string;
  kind:
    | 'ALERTA_COSECHA_OPTIMA'
    | 'FALTA_MADUREZ_LOTE'
    | 'GESTION_PLANTA_PEQUENA'
    | 'HORMIGUERO_AVISO_SOLO'
    | 'CENTINELA_ASUME_TAREA';
  title: string;
  detail: string;
}

const AMBIENT_TEMP_C = 28.0;
const OPTIMAL_CANE_SATURATION_PCT = 15.0;
const OPTIMAL_SUCROSE_RATIO_PCT = 15.0; // 15.0% Sacarosa recuperable / 85.0% Fibra+Jugo
const TARGET_ADULT_HEIGHT_M = 2.85; // Altura comercial objetivo antes de maduración (2.85 m - 3.00 m)
const MIN_HEIGHT_FOR_RIPENER_M = 2.45; // Regla agronómica: prohibido aplicar madurante a tallos < 2.45 m

function computeSectorMetrics(
  stalks: IndividualCaneStalk[],
  hydrationReservePct: number,
  sucrosePolPct: number,
  ripenerAppliedPct: number
): {
  avgCanopyTempC: number;
  brixMaturityIndex: number;
  maturityVerdict: LotMaturityVerdict;
  minStalkHeight: number;
  maxStalkHeight: number;
  smallStalksCount: number;
} {
  const heights = stalks.map((s) => s.heightMeters);
  const minStalkHeight = Math.min(...heights);
  const maxStalkHeight = Math.max(...heights);
  const smallStalksCount = stalks.filter((s) => s.heightMeters < MIN_HEIGHT_FOR_RIPENER_M).length;
  const avgCanopyTempC =
    stalks.reduce((acc, s) => acc + s.leafTempC, 0) / Math.max(1, stalks.length);

  // Índice de Madurez (IM = Brix superior / Brix inferior): converge a 0.98 - 1.00 cuando POL llega a 15.0%
  const brixMaturityIndex = Number(
    Math.min(1.02, Math.max(0.65, (sucrosePolPct / OPTIMAL_SUCROSE_RATIO_PCT) * 0.98)).toFixed(2)
  );

  let maturityVerdict: LotMaturityVerdict = 'FALTA_MADUREZ';
  if (smallStalksCount > 0) {
    maturityVerdict = 'CRECIMIENTO_DESIGUAL';
  } else if (
    sucrosePolPct >= 14.7 &&
    Math.abs(hydrationReservePct - OPTIMAL_CANE_SATURATION_PCT) <= 1.8 &&
    avgCanopyTempC >= 27.8 &&
    avgCanopyTempC <= 29.1
  ) {
    maturityVerdict = 'LISTO_PARA_COSECHA';
  } else if (ripenerAppliedPct > 15 && sucrosePolPct < 14.7) {
    maturityVerdict = 'MADURANDO_CON_INSUMO';
  } else {
    maturityVerdict = 'FALTA_MADUREZ';
  }

  return {
    avgCanopyTempC: Number(avgCanopyTempC.toFixed(1)),
    brixMaturityIndex,
    maturityVerdict,
    minStalkHeight: Number(minStalkHeight.toFixed(2)),
    maxStalkHeight: Number(maxStalkHeight.toFixed(2)),
    smallStalksCount,
  };
}

export const ResonanciaEnjambreView: React.FC = () => {
  const MAP_WIDTH = 980;
  const MAP_HEIGHT = 560;

  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [isFullscreen, setIsFullscreen] = useState<boolean>(false);
  const [thermalOverlayActive, setThermalOverlayActive] = useState<boolean>(true);

  // Variables de Entorno y Estrés (Entradas Dinámicas)
  const [rainActive, setRainActive] = useState<boolean>(false);
  const [rainIntensity, setRainIntensity] = useState<number>(60);
  const [windActive, setWindActive] = useState<boolean>(false);
  const [windSpeedKmh, setWindSpeedKmh] = useState<number>(28);
  const [windAngleDeg] = useState<number>(35);

  // Modo de decisión agronómica
  const [selectedInterventionMode, setSelectedInterventionMode] =
    useState<CaneInterventionChoice>('AUTO_LUCT');

  const [customTaskTypeToInject, setCustomTaskTypeToInject] = useState<
    'MADURANTE' | 'RIEGO_PEQUENAS' | 'PODA_DESHOJE' | 'FERTILIZANTE'
  >('MADURANTE');

  const [selectedSectorId, setSelectedSectorId] = useState<string>('sec_1_2');

  const containerRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  // Inicializar Matriz Descentralizada de 12 Parcelas con casos reales inmediatos:
  // - Parcelas con crecimiento desigual (plantas pequeñas calientes > 32°C junto a plantas altas de 2.90m)
  // - Parcelas ya altas (2.90m) pero faltas de madurez (T_c = 26.4°C, humedad 22%, POL 11.4%) listas para recibir MADURANTE
  // - Parcelas ya en Óptimo de Cosecha (T_c = 28.3°C, altura 2.95m, 15.0% Sacarosa, 15.0% Saturación)
  // - Parcela con Hormiguero detectado por anomalía térmica subterránea (SOLO AVISO)
  const createInitialSectors = (): CaneSectorNode[] => {
    const list: CaneSectorNode[] = [];
    const cols = 4;
    const rows = 3;
    const startX = 195;
    const startY = 115;
    const stepX = 220;
    const stepY = 165;

    let idx = 1;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // Caso 1: Crecimiento desigual (plantas pequeñas con estrés térmico > 32.2 °C junto a plantas altas)
        const hasUnevenSmallPlants = idx === 2 || idx === 5 || idx === 9;
        // Caso 2: Lote alto pero FALTA MADUREZ (requiere aplicación inmediata de 🧪 MADURANTE en cogollo)
        const needsRipenerNow = idx === 3 || idx === 8 || idx === 11;
        // Caso 3: Hormiguero subterráneo (Solo Aviso)
        const hasInitialAntHill = idx === 7;
        // Caso 4: Plaga foliar
        const hasInitialFoliarPest = idx === 6;

        const stalks: IndividualCaneStalk[] = [0, 1, 2, 3, 4].map((sIdx) => {
          if (hasUnevenSmallPlants) {
            // Tallos 1 y 3 son pequeños (1.15m y 1.35m) y tienen fiebre foliar (32.6°C); los demás ya miden 2.88m
            const isSmall = sIdx === 1 || sIdx === 3;
            return {
              index: sIdx,
              heightMeters: isSmall ? (sIdx === 1 ? 1.15 : 1.38) : 2.88,
              leafTempC: isSmall ? 32.6 : 28.2,
              beingNurtured: false,
            };
          }
          if (needsRipenerNow) {
            // Tallos ya altos (2.82m - 2.92m), pero transpirando en exceso (T_c = 26.3°C) y sin madurar sacarosa
            return {
              index: sIdx,
              heightMeters: 2.82 + (sIdx % 3) * 0.05,
              leafTempC: 26.3,
              beingNurtured: false,
            };
          }
          // Parcela adulta ya en ventana óptima de cosecha (2.95m, T_c = 28.4°C)
          return {
            index: sIdx,
            heightMeters: 2.92 + (sIdx % 2) * 0.04,
            leafTempC: 28.4,
            beingNurtured: false,
          };
        });

        const hydrationReservePct = hasUnevenSmallPlants
          ? 9.2
          : needsRipenerNow
          ? 21.8
          : 15.0;
        const sucrosePolPct = hasUnevenSmallPlants
          ? 11.8
          : needsRipenerNow
          ? 11.5
          : 15.0;
        const ripenerAppliedPct = needsRipenerNow || hasUnevenSmallPlants ? 0 : 100;

        const computed = computeSectorMetrics(
          stalks,
          hydrationReservePct,
          sucrosePolPct,
          ripenerAppliedPct
        );

        list.push({
          id: `sec_${r + 1}_${c + 1}`,
          code: `CAÑA-${String(idx).padStart(2, '0')}`,
          col: c + 1,
          row: r + 1,
          x: startX + c * stepX,
          y: startY + r * stepY,
          stalks,
          avgCanopyTempC: computed.avgCanopyTempC,
          hydrationReservePct,
          sucrosePolPct,
          brixMaturityIndex: computed.brixMaturityIndex,
          ripenerAppliedPct,
          stalkBiomassHealthPct: hasInitialAntHill ? 88.0 : 98.5,
          foliarPestLevel: hasInitialFoliarPest ? 44 : 0,
          hasAntHill: hasInitialAntHill,
          antHillAlertLogged: false,
          antHillSeverity: hasInitialAntHill ? 70 : 0,
          maturityVerdict: computed.maturityVerdict,
          harvestAlertLogged: computed.maturityVerdict === 'LISTO_PARA_COSECHA',
          customTask: null,
          lastActionLabel: hasUnevenSmallPlants
            ? '🌡️ Calor foliar >32°C en 2 plantas pequeñas: Gestionando SOLO las pequeñas'
            : needsRipenerNow
            ? '⏳ Falta madurez (POL 11.5%): Requiere 🧪 Madurante en cogollo'
            : hasInitialAntHill
            ? '🐜 Anomalía térmica de suelo: Hormiguero (Solo Aviso)'
            : '🚜 LISTO PARA COSECHA (T_c 28.4°C · Sacarosa 15.0% · Altura 2.95m)',
        });
        idx++;
      }
    }
    return list;
  };

  const [sectors, setSectors] = useState<CaneSectorNode[]>(createInitialSectors);

  const createInitialDrones = (): PeckyDroneUnit[] => {
    const specs: Array<{
      role: DroneRole;
      tool: DroneToolAttachment;
      weight: number;
      chip: 'ESP32-C3 (RISC-V)' | 'STM32F4 (Cortex-M4)';
      color: string;
      byte9: string;
    }> = [
      {
        role: 'SENTINEL',
        tool: 'MULTI_RIEGO_MADURANTE',
        weight: 48,
        chip: 'ESP32-C3 (RISC-V)',
        color: '#facc15',
        byte9: '1101_1_001_1',
      },
      {
        role: 'SENTINEL',
        tool: 'TERMOGRAFIA_INFRARROJA',
        weight: 44,
        chip: 'STM32F4 (Cortex-M4)',
        color: '#fbbf24',
        byte9: '1011_1_010_1',
      },
      {
        role: 'WORKER',
        tool: 'MULTI_RIEGO_MADURANTE',
        weight: 56,
        chip: 'ESP32-C3 (RISC-V)',
        color: '#38bdf8',
        byte9: '0110_1_011_1',
      },
      {
        role: 'WORKER',
        tool: 'MULTI_RIEGO_MADURANTE',
        weight: 62,
        chip: 'STM32F4 (Cortex-M4)',
        color: '#c084fc',
        byte9: '0111_1_100_1',
      },
      {
        role: 'WORKER',
        tool: 'MULTI_RIEGO_MADURANTE',
        weight: 54,
        chip: 'ESP32-C3 (RISC-V)',
        color: '#a855f7',
        byte9: '1001_1_101_1',
      },
      {
        role: 'WORKER',
        tool: 'MULTI_RIEGO_MADURANTE',
        weight: 58,
        chip: 'STM32F4 (Cortex-M4)',
        color: '#22d3ee',
        byte9: '1100_1_110_1',
      },
      {
        role: 'WORKER',
        tool: 'INSECTICIDA_FOLIAR',
        weight: 46,
        chip: 'ESP32-C3 (RISC-V)',
        color: '#34d399',
        byte9: '0101_1_111_1',
      },
      {
        role: 'SENTINEL',
        tool: 'MULTI_RIEGO_MADURANTE',
        weight: 50,
        chip: 'ESP32-C3 (RISC-V)',
        color: '#f43f5e',
        byte9: '1111_1_000_1',
      },
    ];

    return specs.map((sp, i) => {
      const ang = (i / specs.length) * Math.PI * 2;
      return {
        id: `pecky_${i + 1}`,
        name: `PECKY-0${i + 1}`,
        x: 78 + Math.cos(ang) * 26,
        y: MAP_HEIGHT / 2 + Math.sin(ang) * 65,
        vx: 0,
        vy: 0,
        angle: 0,
        role: sp.role,
        state: 'PATROL_MATRIX',
        tool: sp.tool,
        weightGrams: sp.weight,
        chipModel: sp.chip,
        batteryPct: 98 - i * 2,
        payloadPct: 100,
        targetSectorId: null,
        targetStalkIdx: null,
        colorHex: sp.color,
        byte9Signature: sp.byte9,
      };
    });
  };

  const [drones, setDrones] = useState<PeckyDroneUnit[]>(createInitialDrones);

  const [alertsLog, setAlertsLog] = useState<FieldAlertEntry[]>([
    {
      id: 'init_1',
      timestamp: '00:00:01',
      sectorCode: 'CAÑA-01, 04, 10, 12',
      coordsLabel: '[Termografía 28.4 °C]',
      kind: 'ALERTA_COSECHA_OPTIMA',
      title: '🚜 ALERTA DE COSECHA ÓPTIMA (ZAFRA AUTORIZADA — 15.0% SACAROSA)',
      detail:
        'Lectura térmica foliar estable en 28.4 °C (ΔT +0.4 °C), porte uniforme de 2.95 m, Índice de Madurez Brix 0.98 y 15.0% de sacarosa recuperable (150 kg azúcar/t).',
    },
    {
      id: 'init_2',
      timestamp: '00:00:02',
      sectorCode: 'CAÑA-02, 05, 09',
      coordsLabel: '[Fiebre Foliar 32.6 °C]',
      kind: 'GESTION_PLANTA_PEQUENA',
      title: '🌱 CRECIMIENTO DESIGUAL DETECTADO POR CALOR — GESTIONANDO SOLO PLANTAS PEQUEÑAS',
      detail:
        'Tallos 2 y 4 miden 1.15 m–1.38 m con temperatura foliar de 32.6 °C (estomas cerrados), mientras los tallos vecinos ya miden 2.88 m. Los drones ignoran las plantas altas y riegan/nutren únicamente las pequeñas. Madurante bloqueado hasta nivelar altura.',
    },
    {
      id: 'init_3',
      timestamp: '00:00:03',
      sectorCode: 'CAÑA-03, 08, 11',
      coordsLabel: '[T_c 26.3 °C · POL 11.5%]',
      kind: 'FALTA_MADUREZ_LOTE',
      title: '⏳ ALERTA: FALTA MADUREZ EN SUB-LOTES — APLICANDO 🧪 MADURANTE EN COGOLLO',
      detail:
        'Caña con altura completa (2.87 m) pero temperatura foliar fría (26.3 °C) por exceso de agua vegetativa (21.8%). Drones nebulizando Madurante en cogollo para llevar sacarosa al 15.0%.',
    },
  ]);

  const sectorsRef = useRef(sectors);
  sectorsRef.current = sectors;

  const pushAlert = (entry: Omit<FieldAlertEntry, 'id' | 'timestamp'>) => {
    const now = new Date();
    const ts = now.toTimeString().split(' ')[0];
    setAlertsLog((prev) => [
      {
        ...entry,
        id: `al_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        timestamp: ts,
      },
      ...prev.slice(0, 15),
    ]);
  };

  // ESCENARIO 1 EN 1 CLIC: Simular Plantas Pequeñas con Fiebre Foliar (>32.5°C) para ver crecer solo las pequeñas
  const handleSimulateUnevenSmallPlants = () => {
    setSelectedInterventionMode('AUTO_LUCT');
    setSectors((prev) =>
      prev.map((sec, idx) => {
        if (idx % 2 !== 0) return sec;
        const newStalks = sec.stalks.map((st, sIdx) => {
          const makeSmall = sIdx === 1 || sIdx === 3;
          return {
            ...st,
            heightMeters: makeSmall ? 1.12 + sIdx * 0.08 : 2.9,
            leafTempC: makeSmall ? 33.1 : 28.3,
            beingNurtured: false,
          };
        });
        const comp = computeSectorMetrics(newStalks, 9.4, 11.8, 0);
        return {
          ...sec,
          stalks: newStalks,
          hydrationReservePct: 9.4,
          sucrosePolPct: 11.8,
          ripenerAppliedPct: 0,
          avgCanopyTempC: comp.avgCanopyTempC,
          brixMaturityIndex: comp.brixMaturityIndex,
          maturityVerdict: comp.maturityVerdict,
          harvestAlertLogged: false,
          lastActionLabel:
            '🔥 Plantas pequeñas a 33.1°C (1.2m): Dron gestionará SOLO las pequeñas hasta igualar 2.85m',
        };
      })
    );
    pushAlert({
      sectorCode: 'LOTES PARES',
      coordsLabel: '[Termografía 33.1 °C]',
      kind: 'GESTION_PLANTA_PEQUENA',
      title: '🌱 SIMULACIÓN DE CRECIMIENTO DESIGUAL ACTIVADA',
      detail:
        'Observa en el mapa cómo los tallos pequeños (rojos/naranjas a 33.1 °C) son atendidos selectivamente por los drones Pecky sin tocar los tallos altos, enfriándose y creciendo en tiempo real.',
    });
  };

  // ESCENARIO 2 EN 1 CLIC: Simular Lote Alto pero Inmaduro y Ordenar Nebulización Visible de 🧪 MADURANTE
  const handleTriggerRipenerWave = () => {
    setSelectedInterventionMode('MADURANTE');
    setSectors((prev) =>
      prev.map((sec, idx) => {
        if (idx % 2 === 0) {
          // Ponemos tallos altos (2.88m) pero fríos/acuosos (26.2°C, humedad 22.5%, sacarosa 11.4%) para que el dron aplique Madurante
          const tallImmatureStalks = sec.stalks.map((st) => ({
            ...st,
            heightMeters: Math.max(2.85, st.heightMeters),
            leafTempC: 26.2,
            beingNurtured: false,
          }));
          const comp = computeSectorMetrics(tallImmatureStalks, 22.5, 11.4, 10);
          return {
            ...sec,
            stalks: tallImmatureStalks,
            hydrationReservePct: 22.5,
            sucrosePolPct: 11.4,
            ripenerAppliedPct: 10,
            avgCanopyTempC: comp.avgCanopyTempC,
            brixMaturityIndex: comp.brixMaturityIndex,
            maturityVerdict: 'FALTA_MADUREZ',
            harvestAlertLogged: false,
            lastActionLabel:
              '⏳ Falta madurez (T_c 26.2°C, POL 11.4%): Nebulizando 🧪 MADURANTE en cogollo',
          };
        }
        return sec;
      })
    );
    pushAlert({
      sectorCode: 'CAMPAÑA PRE-ZAFRA',
      coordsLabel: '[Cogollo 26.2 °C -> 28.4 °C]',
      kind: 'FALTA_MADUREZ_LOTE',
      title: '🧪 CAMPAÑA DE MADURANTE ACTIVADA EN TALLOS ALTOS INMADUROS',
      detail:
        'Los drones Pecky vuelan hacia las parcelas de porte completo (>= 2.85 m) con baja sacarosa y proyectan nebulización violeta/dorada de Madurante sobre el cogollo hasta alcanzar 15.0% POL y disparar la Alerta de Cosecha.',
    });
  };

  // Botón [🐜 Invasión de Hormigas / Insectos]
  const handleTriggerPestAndAntHill = () => {
    setSectors((prev) => {
      const next = [...prev];
      const randomIdx1 = Math.floor(Math.random() * next.length);
      const randomIdx2 = (randomIdx1 + 3) % next.length;

      next[randomIdx1] = {
        ...next[randomIdx1],
        hasAntHill: true,
        antHillAlertLogged: false,
        antHillSeverity: Math.min(100, next[randomIdx1].antHillSeverity + 65),
        lastActionLabel: '⚠️ Anomalía térmica subterránea (+3.5°C): Hormiguero detectado',
      };

      next[randomIdx2] = {
        ...next[randomIdx2],
        foliarPestLevel: Math.min(100, next[randomIdx2].foliarPestLevel + 60),
        lastActionLabel: '🦟 Plaga foliar detectada en tallo/hoja',
      };

      return next;
    });
  };

  // Botón [➕ Agregar Tarea Opcional]
  const handleAddCustomTask = () => {
    const labelMap: Record<typeof customTaskTypeToInject, string> = {
      MADURANTE: '🧪 Nebulizar Madurante en Cogollo (Meta 15% Sacarosa)',
      RIEGO_PEQUENAS: '🌱 Micro-Riego Focal SOLO en Plantas Pequeñas',
      PODA_DESHOJE: '✂️ Deshoje de Biomasa Seca (15% Cogollo)',
      FERTILIZANTE: '⚡ Bio-Estimulante Potásico de Elongación',
    };

    setSectors((prev) =>
      prev.map((s) =>
        s.id === selectedSectorId
          ? {
              ...s,
              customTask: {
                type: customTaskTypeToInject,
                label: labelMap[customTaskTypeToInject],
                progressPct: 0,
              },
              lastActionLabel: `Orden asignada: ${labelMap[customTaskTypeToInject]}`,
            }
          : s
      )
    );
  };

  // Botón [🛡️ Asignar Centinela]
  const handleToggleSentinel = () => {
    setDrones((prev) => {
      const workerIdx = prev.findIndex((d) => d.role === 'WORKER');
      if (workerIdx !== -1) {
        const updated = [...prev];
        updated[workerIdx] = {
          ...updated[workerIdx],
          role: 'SENTINEL',
          colorHex: '#facc15',
        };
        pushAlert({
          sectorCode: 'MATRIZ-GLOBAL',
          coordsLabel: '[Red O(1)]',
          kind: 'CENTINELA_ASUME_TAREA',
          title: `🛡️ ${updated[workerIdx].name} promovido a Centinela Termográfico Dinámico`,
          detail:
            'Patrulla leyendo el calor foliar (T_c) de todo el lote y asume de inmediato el riego de plantas pequeñas, aplicación de madurante o aviso de hormiguero.',
        });
        return updated;
      }
      const newId = prev.length + 1;
      return [
        ...prev,
        {
          id: `pecky_${Date.now()}`,
          name: `PECKY-0${newId}`,
          x: 78,
          y: MAP_HEIGHT / 2,
          vx: 0,
          vy: 0,
          angle: 0,
          role: 'SENTINEL',
          state: 'PATROL_MATRIX',
          tool: 'MULTI_RIEGO_MADURANTE',
          weightGrams: 48,
          chipModel: 'ESP32-C3 (RISC-V)',
          batteryPct: 100,
          payloadPct: 100,
          targetSectorId: null,
          targetStalkIdx: null,
          colorHex: '#facc15',
          byte9Signature: '1110_1_010_1',
        },
      ];
    });
  };

  const handleResetSimulation = () => {
    setRainActive(false);
    setWindActive(false);
    setSelectedInterventionMode('AUTO_LUCT');
    setSectors(createInitialSectors());
    setDrones(createInitialDrones());
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen().catch(() => {});
      setIsFullscreen(true);
    } else {
      document.exitFullscreen().catch(() => {});
      setIsFullscreen(false);
    }
  };

  // BUCLE FISIOLÓGICO Y DE NAVEGACIÓN DESCENTRALIZADA O(1)
  useEffect(() => {
    if (!isRunning) return;

    let rafId: number;
    let lastTime = performance.now();

    const stepSimulation = (now: number) => {
      const dt = Math.min(0.05, (now - lastTime) / 1000);
      lastTime = now;

      // 1. Dinámica fisiológica y térmica de cada tallo y parcela de Caña de Azúcar
      setSectors((prevSectors) =>
        prevSectors.map((sec) => {
          let hydration = sec.hydrationReservePct;
          let sucrose = sec.sucrosePolPct;
          let biomass = sec.stalkBiomassHealthPct;
          const foliarPest = sec.foliarPestLevel;
          const ripener = sec.ripenerAppliedPct;

          if (rainActive) {
            hydration = Math.min(40.0, hydration + dt * (rainIntensity * 0.022));
            if (hydration > 18.0) {
              sucrose = Math.max(9.8, sucrose - dt * 0.1);
            }
          } else {
            hydration = Math.max(5.5, hydration - dt * 0.12);
          }

          // Evolución natural de cada uno de los 5 tallos según su temperatura foliar y humedad
          const nextStalks = sec.stalks.map((st) => {
            let h = st.heightMeters;
            let temp = st.leafTempC;

            // Si la planta es pequeña (< 2.45m) y no está siendo regada mientras falta agua, su calor sube
            if (h < MIN_HEIGHT_FOR_RIPENER_M && hydration < 12.0 && !st.beingNurtured) {
              temp = Math.min(34.2, temp + dt * 0.18);
            } else if (!st.beingNurtured) {
              // Relajación térmica suave hacia el equilibrio según humedad
              const naturalTargetTemp =
                hydration > 18.0 ? 26.3 : hydration < 11.0 ? 31.5 : 28.4;
              temp += (naturalTargetTemp - temp) * dt * 0.35;
            }

            // Si el tallo tiene temperatura saludable (26.0°C a 29.0°C) y aún no alcanza 2.92m, crece gradualmente
            if (temp <= 29.2 && h < 2.94 && ripener < 50) {
              h = Math.min(2.96, h + dt * 0.035);
            }

            return {
              ...st,
              heightMeters: Number(h.toFixed(3)),
              leafTempC: Number(temp.toFixed(2)),
              beingNurtured: false, // se reactiva en el paso de los drones si un dron la está regando
            };
          });

          const comp = computeSectorMetrics(nextStalks, hydration, sucrose, ripener);

          // Emitir Alerta de Cosecha Óptima cuando una parcela recién alcanza el estado LISTO_PARA_COSECHA
          let harvestLogged = sec.harvestAlertLogged;
          let actionLabel = sec.lastActionLabel;
          if (comp.maturityVerdict === 'LISTO_PARA_COSECHA' && !harvestLogged) {
            harvestLogged = true;
            actionLabel = `🚜 ALERTA DE COSECHA: T_c ${comp.avgCanopyTempC}°C · Altura ${comp.minStalkHeight}m · 15.0% Sacarosa`;
            pushAlert({
              sectorCode: sec.code,
              coordsLabel: `[T_c ${comp.avgCanopyTempC} °C · IM ${comp.brixMaturityIndex}]`,
              kind: 'ALERTA_COSECHA_OPTIMA',
              title: `🚜 ALERTA DE COSECHA EN ${sec.code}: LOTE EN ÓPTIMO TÉRMICO Y 15% SACAROSA`,
              detail: `Todos los tallos superan ${comp.minStalkHeight} m con temperatura foliar óptima (${comp.avgCanopyTempC} °C), reserva hídrica en ${hydration.toFixed(1)}% y sacarosa comercial en ${sucrose.toFixed(1)}% POL (150 kg azúcar/t). Listo para corte.`,
            });
          }

          if (sec.hasAntHill) {
            biomass = Math.max(40, biomass - dt * 0.25);
          }
          if (foliarPest > 0) {
            biomass = Math.max(40, biomass - dt * 0.2);
          }

          return {
            ...sec,
            stalks: nextStalks,
            avgCanopyTempC: comp.avgCanopyTempC,
            hydrationReservePct: Number(hydration.toFixed(2)),
            sucrosePolPct: Number(sucrose.toFixed(2)),
            brixMaturityIndex: comp.brixMaturityIndex,
            maturityVerdict: comp.maturityVerdict,
            harvestAlertLogged: harvestLogged,
            stalkBiomassHealthPct: Number(biomass.toFixed(1)),
            lastActionLabel: actionLabel,
          };
        })
      );

      // 2. Navegación Descentralizada O(1) de los Micro-Drones Pecky
      setDrones((prevDrones) => {
        const currentSectors = sectorsRef.current;
        const windRad = (windAngleDeg * Math.PI) / 180;
        const windForceX = windActive ? Math.cos(windRad) * (windSpeedKmh * 0.022) : 0;
        const windForceY = windActive ? Math.sin(windRad) * (windSpeedKmh * 0.022) : 0;
        const rainDragFactor = rainActive ? Math.max(0.6, 1 - rainIntensity * 0.003) : 1.0;

        return prevDrones.map((drone, dIdx) => {
          let {
            x,
            y,
            vx,
            vy,
            angle,
            state,
            targetSectorId,
            targetStalkIdx,
            batteryPct,
            payloadPct,
          } = drone;

          const drainRate = (0.14 + (rainActive ? 0.12 : 0) + (windActive ? 0.08 : 0)) * dt;
          batteryPct = Math.max(5, batteryPct - drainRate);

          if (batteryPct < 15 || payloadPct < 6) {
            state = 'RECHARGING_BASE';
            targetSectorId = null;
            targetStalkIdx = null;
          }

          if (state === 'RECHARGING_BASE') {
            const baseX = 72;
            const baseY = MAP_HEIGHT / 2 + ((dIdx % 5) - 2) * 36;
            const dx = baseX - x;
            const dy = baseY - y;
            const dist = Math.hypot(dx, dy);
            if (dist > 14) {
              angle = Math.atan2(dy, dx);
              vx = Math.cos(angle) * 3.4 * rainDragFactor + windForceX * 0.35;
              vy = Math.sin(angle) * 3.4 * rainDragFactor + windForceY * 0.35;
              x += vx;
              y += vy;
            } else {
              batteryPct = Math.min(100, batteryPct + dt * 32);
              payloadPct = Math.min(100, payloadPct + dt * 40);
              if (batteryPct >= 95 && payloadPct >= 95) {
                state = 'PATROL_MATRIX';
              }
            }
            return {
              ...drone,
              x,
              y,
              vx,
              vy,
              angle,
              state,
              targetSectorId,
              targetStalkIdx,
              batteryPct,
              payloadPct,
            };
          }

          let targetSec = currentSectors.find((s) => s.id === targetSectorId) || null;

          // Asignación descentralizada de tareas evitando que todos los drones vayan a la misma parcela
          const assignedIdsByOthers = new Set(
            prevDrones
              .filter((other, idx) => idx !== dIdx && other.targetSectorId)
              .map((other) => other.targetSectorId)
          );

          if (!targetSec) {
            // Prioridad 1: Hormiguero detectado por calor subterráneo sin aviso registrado (SOLO AVISO)
            const unloggedAntHill = currentSectors.find(
              (s) => s.hasAntHill && !s.antHillAlertLogged && !assignedIdsByOthers.has(s.id)
            );
            if (unloggedAntHill) {
              targetSec = unloggedAntHill;
              targetSectorId = unloggedAntHill.id;
              targetStalkIdx = null;
              state = 'MARKING_ANTHILL_ALERT';
            }

            // Prioridad 2: Tarea personalizada inyectada al vuelo
            if (!targetSec) {
              const customSec = currentSectors.find(
                (s) =>
                  s.customTask &&
                  s.customTask.progressPct < 100 &&
                  !assignedIdsByOthers.has(s.id)
              );
              if (customSec) {
                targetSec = customSec;
                targetSectorId = customSec.id;
                targetStalkIdx = null;
                state = 'EXECUTING_CUSTOM_TASK';
              }
            }

            // Prioridad 3: Plaga foliar en hoja/tallo
            if (
              !targetSec &&
              (selectedInterventionMode === 'INSECTICIDA' ||
                drone.tool === 'INSECTICIDA_FOLIAR')
            ) {
              const pestSec = currentSectors.find(
                (s) => s.foliarPestLevel > 5 && !assignedIdsByOthers.has(s.id)
              );
              if (pestSec) {
                targetSec = pestSec;
                targetSectorId = pestSec.id;
                targetStalkIdx = null;
                state = 'APPLY_INSECTICIDE';
              }
            }

            // Prioridad 4 (REGLA DE NELSON): Si una planta crece menos que las otras y tiene calor foliar elevado,
            // SOLO gestionar las plantas más pequeñas hasta que alcancen el porte del lote
            if (
              !targetSec &&
              (selectedInterventionMode === 'AUTO_LUCT' ||
                selectedInterventionMode === 'SOLO_PEQUENAS' ||
                selectedInterventionMode === 'RIEGO')
            ) {
              const unevenPlot = currentSectors.find(
                (s) =>
                  s.stalks.some((st) => st.heightMeters < MIN_HEIGHT_FOR_RIPENER_M) &&
                  !assignedIdsByOthers.has(s.id)
              );
              if (unevenPlot) {
                const smallIdx = unevenPlot.stalks.findIndex(
                  (st) => st.heightMeters < MIN_HEIGHT_FOR_RIPENER_M
                );
                targetSec = unevenPlot;
                targetSectorId = unevenPlot.id;
                targetStalkIdx = smallIdx !== -1 ? smallIdx : 1;
                state = 'NURTURE_SMALL_STALKS';
              }
            }

            // Prioridad 5: Aplicar 🧪 MADURANTE en cogollo cuando los tallos YA son altos (>= 2.45m)
            // pero falta madurez en el lote (Sacarosa POL < 14.8% o exceso de humedad vegetativa)
            if (
              !targetSec &&
              (selectedInterventionMode === 'AUTO_LUCT' ||
                selectedInterventionMode === 'MADURANTE')
            ) {
              const readyForRipenerPlot = currentSectors.find(
                (s) =>
                  s.stalks.every((st) => st.heightMeters >= MIN_HEIGHT_FOR_RIPENER_M) &&
                  (s.sucrosePolPct < OPTIMAL_SUCROSE_RATIO_PCT - 0.25 ||
                    s.hydrationReservePct > OPTIMAL_CANE_SATURATION_PCT + 1.2) &&
                  !assignedIdsByOthers.has(s.id)
              );
              if (readyForRipenerPlot) {
                targetSec = readyForRipenerPlot;
                targetSectorId = readyForRipenerPlot.id;
                targetStalkIdx = null;
                state = 'APPLY_RIPENER_CROWN';
              }
            }
          }

          if (targetSec) {
            // Si está gestionando una planta pequeña específica, posicionarse exactamente sobre ese tallo
            const plotLeft = targetSec.x - 90;
            const stalkOffsetX =
              targetStalkIdx !== null ? plotLeft + 26 + targetStalkIdx * 31 : targetSec.x;
            const destX = state === 'NURTURE_SMALL_STALKS' ? stalkOffsetX : targetSec.x;
            const destY =
              state === 'APPLY_RIPENER_CROWN' ? targetSec.y - 24 : targetSec.y - 10;

            const dx = destX - x;
            const dy = destY - y;
            const dist = Math.hypot(dx, dy);

            if (dist > 16) {
              const desiredAngle = Math.atan2(dy, dx);
              angle +=
                Math.atan2(Math.sin(desiredAngle - angle), Math.cos(desiredAngle - angle)) *
                0.25;
              const speed = (drone.role === 'SENTINEL' ? 3.8 : 3.2) * rainDragFactor;
              vx = vx * 0.72 + (Math.cos(angle) * speed + windForceX) * 0.28;
              vy = vy * 0.72 + (Math.sin(angle) * speed + windForceY) * 0.28;
              x += vx;
              y += vy;
            } else {
              vx *= 0.35;
              vy *= 0.35;

              if (state === 'MARKING_ANTHILL_ALERT') {
                if (!targetSec.antHillAlertLogged) {
                  setSectors((prevS) =>
                    prevS.map((s) =>
                      s.id === targetSec!.id
                        ? {
                            ...s,
                            antHillAlertLogged: true,
                            lastActionLabel: `🚩 AVISO HORMIGUERO emitido por ${drone.name} (Sin fumigación aérea)`,
                          }
                        : s
                    )
                  );
                  pushAlert({
                    sectorCode: targetSec.code,
                    coordsLabel: `[Anomalía Suelo +3.5 °C]`,
                    kind: 'HORMIGUERO_AVISO_SOLO',
                    title: `🚩 AVISO DE HORMIGUERO EN ${targetSec.code} (${drone.name} · ${drone.weightGrams}g)`,
                    detail:
                      'Termografía detectó calor subterráneo de colonia de hormigas. Por límite físico de infraestructura (micro-dron de 45g-65g), NO se fumiga y se emite coordenada O(1) para brigada terrestre.',
                  });
                }
                targetSectorId = null;
                targetStalkIdx = null;
                state = 'PATROL_MATRIX';
              } else if (state === 'NURTURE_SMALL_STALKS') {
                // GESTIÓN SELECTIVA: Solo riega/enfría y hace crecer los tallos más pequeños (< 2.45m)
                payloadPct = Math.max(0, payloadPct - dt * 4);
                setSectors((prevS) =>
                  prevS.map((s) => {
                    if (s.id !== targetSec!.id) return s;

                    let stillHasSmall = false;
                    let nextTargetStalk: number | null = null;

                    const updatedStalks = s.stalks.map((st, idx) => {
                      if (st.heightMeters < TARGET_ADULT_HEIGHT_M - 0.08) {
                        stillHasSmall = true;
                        if (nextTargetStalk === null) nextTargetStalk = idx;
                        // Enfría el calor foliar de >32°C hacia 27.2°C (transpiración activa) y acelera su crecimiento
                        const cooledTemp = Math.max(27.2, st.leafTempC - dt * 2.8);
                        const grownHeight = Math.min(
                          TARGET_ADULT_HEIGHT_M,
                          st.heightMeters + dt * 0.42
                        );
                        return {
                          ...st,
                          heightMeters: Number(grownHeight.toFixed(2)),
                          leafTempC: Number(cooledTemp.toFixed(1)),
                          beingNurtured: true,
                        };
                      }
                      // Los tallos que ya son grandes NO se tocan
                      return { ...st, beingNurtured: false };
                    });

                    targetStalkIdx = nextTargetStalk;
                    const nextHyd = Math.min(
                      OPTIMAL_CANE_SATURATION_PCT,
                      s.hydrationReservePct + dt * 3.2
                    );
                    const comp = computeSectorMetrics(
                      updatedStalks,
                      nextHyd,
                      s.sucrosePolPct,
                      s.ripenerAppliedPct
                    );

                    return {
                      ...s,
                      stalks: updatedStalks,
                      hydrationReservePct: Number(nextHyd.toFixed(2)),
                      avgCanopyTempC: comp.avgCanopyTempC,
                      brixMaturityIndex: comp.brixMaturityIndex,
                      maturityVerdict: comp.maturityVerdict,
                      lastActionLabel: stillHasSmall
                        ? `🌱 ${drone.name} gestionando SOLO tallos pequeños (Altura mín ${comp.minStalkHeight}m · T_c ${comp.avgCanopyTempC}°C)`
                        : `✓ Porte nivelado a ${comp.minStalkHeight}m: Listo para fase de 🧪 Madurante`,
                    };
                  })
                );

                const refreshedSec = sectorsRef.current.find((s) => s.id === targetSec!.id);
                if (
                  !refreshedSec ||
                  refreshedSec.stalks.every((st) => st.heightMeters >= TARGET_ADULT_HEIGHT_M - 0.12)
                ) {
                  targetSectorId = null;
                  targetStalkIdx = null;
                  state = 'PATROL_MATRIX';
                }
              } else if (state === 'APPLY_RIPENER_CROWN') {
                // APLICACIÓN VISIBLE DE 🧪 MADURANTE EN COGOLLO
                payloadPct = Math.max(0, payloadPct - dt * 4.5);
                setSectors((prevS) =>
                  prevS.map((s) => {
                    if (s.id !== targetSec!.id) return s;
                    const nextHyd =
                      s.hydrationReservePct > OPTIMAL_CANE_SATURATION_PCT
                        ? Math.max(
                            OPTIMAL_CANE_SATURATION_PCT,
                            s.hydrationReservePct - dt * 4.2
                          )
                        : OPTIMAL_CANE_SATURATION_PCT;
                    const nextSuc = Math.min(
                      OPTIMAL_SUCROSE_RATIO_PCT,
                      s.sucrosePolPct + dt * 1.95
                    );
                    const nextRipener = Math.min(100, s.ripenerAppliedPct + dt * 28);

                    // El madurante estabiliza la temperatura foliar en la meseta óptima de cosecha (28.4 °C)
                    const ripenedStalks = s.stalks.map((st) => ({
                      ...st,
                      leafTempC: Number(
                        (st.leafTempC + (28.4 - st.leafTempC) * dt * 2.4).toFixed(1)
                      ),
                    }));

                    const comp = computeSectorMetrics(
                      ripenedStalks,
                      nextHyd,
                      nextSuc,
                      nextRipener
                    );

                    return {
                      ...s,
                      stalks: ripenedStalks,
                      hydrationReservePct: Number(nextHyd.toFixed(2)),
                      sucrosePolPct: Number(nextSuc.toFixed(2)),
                      ripenerAppliedPct: Number(nextRipener.toFixed(0)),
                      avgCanopyTempC: comp.avgCanopyTempC,
                      brixMaturityIndex: comp.brixMaturityIndex,
                      maturityVerdict: comp.maturityVerdict,
                      lastActionLabel:
                        nextSuc >= 14.8
                          ? `🚜 ¡LISTO PARA COSECHA! Sacarosa ${nextSuc.toFixed(1)}% · T_c ${comp.avgCanopyTempC}°C`
                          : `🧪 Nebulizando MADURANTE (${Math.round(nextRipener)}%) -> Sacarosa ${nextSuc.toFixed(1)}% / 15%`,
                    };
                  })
                );

                const refreshedSec = sectorsRef.current.find((s) => s.id === targetSec!.id);
                if (
                  !refreshedSec ||
                  (refreshedSec.sucrosePolPct >= OPTIMAL_SUCROSE_RATIO_PCT - 0.15 &&
                    Math.abs(refreshedSec.hydrationReservePct - OPTIMAL_CANE_SATURATION_PCT) <= 0.8)
                ) {
                  targetSectorId = null;
                  state = 'PATROL_MATRIX';
                }
              } else if (state === 'EXECUTING_CUSTOM_TASK' && targetSec.customTask) {
                const nextProg = Math.min(100, targetSec.customTask.progressPct + dt * 42);
                payloadPct = Math.max(0, payloadPct - dt * 5);
                setSectors((prevS) =>
                  prevS.map((s) => {
                    if (s.id !== targetSec!.id || !s.customTask) return s;
                    const done = nextProg >= 100;
                    const updatedStalks = s.stalks.map((st) => ({
                      ...st,
                      heightMeters:
                        s.customTask?.type === 'RIEGO_PEQUENAS'
                          ? Math.max(TARGET_ADULT_HEIGHT_M, st.heightMeters)
                          : st.heightMeters,
                      leafTempC: 28.4,
                    }));
                    const nextHyd = OPTIMAL_CANE_SATURATION_PCT;
                    const nextSuc =
                      s.customTask.type === 'MADURANTE'
                        ? OPTIMAL_SUCROSE_RATIO_PCT
                        : s.sucrosePolPct;
                    const comp = computeSectorMetrics(
                      updatedStalks,
                      nextHyd,
                      nextSuc,
                      s.customTask.type === 'MADURANTE' ? 100 : s.ripenerAppliedPct
                    );
                    return {
                      ...s,
                      stalks: updatedStalks,
                      hydrationReservePct: nextHyd,
                      sucrosePolPct: nextSuc,
                      ripenerAppliedPct:
                        s.customTask.type === 'MADURANTE' ? 100 : s.ripenerAppliedPct,
                      avgCanopyTempC: comp.avgCanopyTempC,
                      brixMaturityIndex: comp.brixMaturityIndex,
                      maturityVerdict: comp.maturityVerdict,
                      customTask: done ? null : { ...s.customTask, progressPct: nextProg },
                      lastActionLabel: done
                        ? `✓ ${s.customTask.label} completado por ${drone.name}`
                        : `Ejecutando ${s.customTask.label} (${Math.round(nextProg)}%)`,
                    };
                  })
                );
                if (nextProg >= 100) {
                  targetSectorId = null;
                  state = 'PATROL_MATRIX';
                }
              } else if (state === 'APPLY_INSECTICIDE') {
                payloadPct = Math.max(0, payloadPct - dt * 6);
                setSectors((prevS) =>
                  prevS.map((s) => {
                    if (s.id !== targetSec!.id) return s;
                    const nextPest = Math.max(0, s.foliarPestLevel - dt * 38);
                    return {
                      ...s,
                      foliarPestLevel: Number(nextPest.toFixed(1)),
                      lastActionLabel:
                        nextPest <= 1
                          ? `✓ Tallo/Hoja limpio por ${drone.name}`
                          : `🦟 Micro-control foliar (${drone.name})`,
                    };
                  })
                );
                if (targetSec.foliarPestLevel <= 2) {
                  targetSectorId = null;
                  state = 'PATROL_MATRIX';
                }
              }
            }
          } else {
            state = 'PATROL_MATRIX';
            targetStalkIdx = null;
            const orbitCenterX = MAP_WIDTH * 0.54;
            const orbitCenterY = MAP_HEIGHT * 0.5;
            const orbitAngle = now * 0.00075 + dIdx * ((Math.PI * 2) / prevDrones.length);
            const targetX = orbitCenterX + Math.cos(orbitAngle) * (250 + (dIdx % 2) * 65);
            const targetY = orbitCenterY + Math.sin(orbitAngle) * (155 + (dIdx % 2) * 45);
            angle = Math.atan2(targetY - y, targetX - x);
            const patrolSpeed = 2.1 * rainDragFactor;
            vx = vx * 0.8 + (Math.cos(angle) * patrolSpeed + windForceX) * 0.2;
            vy = vy * 0.8 + (Math.sin(angle) * patrolSpeed + windForceY) * 0.2;
            x += vx;
            y += vy;
          }

          x = Math.max(24, Math.min(MAP_WIDTH - 24, x));
          y = Math.max(24, Math.min(MAP_HEIGHT - 24, y));

          return {
            ...drone,
            x,
            y,
            vx,
            vy,
            angle,
            state,
            targetSectorId,
            targetStalkIdx,
            batteryPct,
            payloadPct,
          };
        });
      });

      rafId = requestAnimationFrame(stepSimulation);
    };

    rafId = requestAnimationFrame(stepSimulation);
    return () => cancelAnimationFrame(rafId);
  }, [
    isRunning,
    rainActive,
    rainIntensity,
    windActive,
    windSpeedKmh,
    windAngleDeg,
    selectedInterventionMode,
  ]);

  // RENDERIZADO DEL LIENZO 2D: TALLOS INDIVIDUALES CON ALTURA DIFERENCIAL, CALOR FOLIAR (°C), NEBULIZACIÓN DE MADURANTE Y ALERTAS DE COSECHA
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.fillStyle = '#020617';
    ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);

    // 1. Rejilla de Coordenadas de la Matriz Descentralizada O(1)
    ctx.strokeStyle = 'rgba(6, 182, 212, 0.1)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= MAP_WIDTH; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, MAP_HEIGHT);
      ctx.stroke();
    }
    for (let y = 0; y <= MAP_HEIGHT; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(MAP_WIDTH, y);
      ctx.stroke();
    }

    // 2. Estación Base de Acoplamiento Rápido (Izquierda)
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#22d3ee';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(16, MAP_HEIGHT / 2 - 125, 96, 250, 14);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#22d3ee';
    ctx.font = 'bold 10px monospace';
    ctx.textAlign = 'center';
    ctx.fillText('BASE PECKY', 64, MAP_HEIGHT / 2 - 102);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '8.5px monospace';
    ctx.fillText('Tanques Micro:', 64, MAP_HEIGHT / 2 - 86);
    ctx.fillStyle = '#c084fc';
    ctx.fillText('• Madurante', 64, MAP_HEIGHT / 2 - 73);
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('• Riego/Nutr.', 64, MAP_HEIGHT / 2 - 61);
    ctx.fillStyle = '#34d399';
    ctx.fillText('• Bio-Foliar', 64, MAP_HEIGHT / 2 - 49);
    ctx.fillStyle = '#facc15';
    ctx.fillText('IR Térmico °C', 64, MAP_HEIGHT / 2 + 92);
    ctx.fillText('0 MB VRAM', 64, MAP_HEIGHT / 2 + 106);
    ctx.restore();

    // 3. Dibujar las 12 Parcelas de Caña de Azúcar con sus 5 Tallos Individuales, Altura en Metros, Calor (°C) y Dictamen de Zafra
    sectors.forEach((sec) => {
      ctx.save();
      const isSelected = sec.id === selectedSectorId;
      const w = 184;
      const h = 136;
      const rx = sec.x - w / 2;
      const ry = sec.y - h / 2;

      // Color de fondo y borde según el Dictamen de Madurez y Termografía
      const verdictBg =
        sec.maturityVerdict === 'LISTO_PARA_COSECHA'
          ? 'rgba(6, 78, 59, 0.42)'
          : sec.maturityVerdict === 'CRECIMIENTO_DESIGUAL'
          ? 'rgba(124, 45, 18, 0.36)'
          : sec.maturityVerdict === 'MADURANDO_CON_INSUMO'
          ? 'rgba(88, 28, 135, 0.36)'
          : 'rgba(30, 41, 59, 0.72)';

      const verdictStroke = isSelected
        ? '#facc15'
        : sec.hasAntHill
        ? '#f43f5e'
        : sec.maturityVerdict === 'LISTO_PARA_COSECHA'
        ? '#10b981'
        : sec.maturityVerdict === 'CRECIMIENTO_DESIGUAL'
        ? '#fb923c'
        : sec.maturityVerdict === 'MADURANDO_CON_INSUMO'
        ? '#c084fc'
        : '#38bdf8';

      ctx.fillStyle = verdictBg;
      ctx.strokeStyle = verdictStroke;
      ctx.lineWidth = isSelected ? 3 : 1.8;
      ctx.beginPath();
      ctx.roundRect(rx, ry, w, h, 12);
      ctx.fill();
      ctx.stroke();

      // Cabecera: Código de parcela + Lectura Térmica Foliar Promedio (°C)
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px monospace';
      ctx.textAlign = 'left';
      ctx.fillText(`${sec.code}`, rx + 8, ry + 14);

      const tempColor =
        sec.avgCanopyTempC > 30.2
          ? '#fb7185'
          : sec.avgCanopyTempC < 27.3
          ? '#38bdf8'
          : '#fde047';
      ctx.fillStyle = tempColor;
      ctx.font = 'bold 9.5px monospace';
      ctx.textAlign = 'right';
      ctx.fillText(
        `🌡️${sec.avgCanopyTempC.toFixed(1)}°C | POL:${sec.sucrosePolPct.toFixed(1)}%`,
        rx + w - 7,
        ry + 14
      );

      // Línea punteada de Altura Comercial Objetivo (2.85 m) para ver claramente qué planta es más pequeña
      const groundY = ry + 84;
      const targetLineY = groundY - 46; // 2.85m = 46px de alto
      ctx.save();
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.setLineDash([3, 3]);
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(rx + 12, targetLineY);
      ctx.lineTo(rx + w - 12, targetLineY);
      ctx.stroke();
      ctx.restore();

      // Dibujar los 5 tallos individuales de caña con su altura real (m) y su color térmico infrarrojo
      sec.stalks.forEach((st, k) => {
        const sx = rx + 26 + k * 31;
        // Escala visual: 3.0m -> 48px, 1.1m -> 17px
        const stalkH = Math.max(14, (st.heightMeters / 3.0) * 48);
        const topY = groundY - stalkH;
        const isSmallStalk = st.heightMeters < MIN_HEIGHT_FOR_RIPENER_M;

        // Halo térmico si la cámara termográfica está activa
        if (thermalOverlayActive) {
          const haloGrad = ctx.createRadialGradient(
            sx,
            topY + stalkH * 0.4,
            2,
            sx,
            topY + stalkH * 0.4,
            14
          );
          if (st.leafTempC > 30.5) {
            // Fiebre foliar en planta pequeña (>30.5°C) -> Rojo/Naranja intenso
            haloGrad.addColorStop(0, 'rgba(244, 63, 94, 0.55)');
            haloGrad.addColorStop(1, 'rgba(244, 63, 94, 0)');
          } else if (st.leafTempC < 27.3) {
            // Transpiración fría vegetativa (<27.3°C) -> Azul/Cian
            haloGrad.addColorStop(0, 'rgba(56, 189, 248, 0.45)');
            haloGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
          } else {
            // Meseta térmica óptima de cosecha (28.0–28.8°C) -> Esmeralda/Dorado
            haloGrad.addColorStop(0, 'rgba(16, 185, 129, 0.4)');
            haloGrad.addColorStop(1, 'rgba(16, 185, 129, 0)');
          }
          ctx.fillStyle = haloGrad;
          ctx.beginPath();
          ctx.arc(sx, topY + stalkH * 0.4, 14, 0, Math.PI * 2);
          ctx.fill();
        }

        // Tallo segmentado (entrenudos de la caña)
        ctx.strokeStyle =
          st.leafTempC > 30.5
            ? '#fb7185'
            : sec.maturityVerdict === 'LISTO_PARA_COSECHA'
            ? '#34d399'
            : '#a3e635';
        ctx.lineWidth = isSmallStalk ? 3.2 : 4.2;
        ctx.beginPath();
        ctx.moveTo(sx, groundY);
        ctx.lineTo(sx, topY);
        ctx.stroke();

        // Hojas del cogollo (15% superior)
        ctx.strokeStyle =
          sec.ripenerAppliedPct > 25 && !isSmallStalk ? '#e879f9' : '#10b981';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(sx, topY);
        ctx.lineTo(sx - 8, topY - 6);
        ctx.moveTo(sx, topY);
        ctx.lineTo(sx + 8, topY - 6);
        ctx.stroke();

        // Etiqueta de altura (m) o temperatura (°C) sobre cada tallo individual
        ctx.fillStyle = isSmallStalk ? '#fda4af' : '#cbd5e1';
        ctx.font = isSmallStalk ? 'bold 7.5px monospace' : '7px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(
          thermalOverlayActive
            ? `${st.leafTempC.toFixed(0)}°`
            : `${st.heightMeters.toFixed(1)}m`,
          sx,
          topY - 9
        );

        // Indicador debajo del tallo de su altura en metros
        ctx.fillStyle = isSmallStalk ? '#fb923c' : '#94a3b8';
        ctx.font = '7px monospace';
        ctx.fillText(`${st.heightMeters.toFixed(1)}m`, sx, groundY + 9);
      });

      // Barra de Reserva Hídrica (Óptimo 15%) y Dosis de Madurante
      const barX = rx + 8;
      const barY = ry + 98;
      const barW = w - 16;
      ctx.fillStyle = '#090d16';
      ctx.fillRect(barX, barY, barW, 6);

      const fillRatio = Math.min(1, sec.hydrationReservePct / 30.0);
      ctx.fillStyle =
        Math.abs(sec.hydrationReservePct - OPTIMAL_CANE_SATURATION_PCT) <= 1.8
          ? '#10b981'
          : sec.hydrationReservePct < OPTIMAL_CANE_SATURATION_PCT
          ? '#f59e0b'
          : '#38bdf8';
      ctx.fillRect(barX, barY, barW * fillRatio, 6);

      // Marca amarilla del 15.0% al centro
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(barX + barW * 0.5, barY - 2);
      ctx.lineTo(barX + barW * 0.5, barY + 8);
      ctx.stroke();

      // Etiqueta de DICTAMEN DE COSECHA / FALTA DE MADUREZ / GESTIÓN DE PEQUEÑAS en la base de la parcela
      let badgeBg = '#1e293b';
      let badgeText = '';
      let badgeColor = '#e2e8f0';

      if (sec.maturityVerdict === 'LISTO_PARA_COSECHA') {
        badgeBg = 'rgba(16, 185, 129, 0.28)';
        badgeColor = '#6ee7b7';
        badgeText = '🚜 ALERTA COSECHA (15% POL · ÓPTIMO)';
      } else if (sec.maturityVerdict === 'CRECIMIENTO_DESIGUAL') {
        badgeBg = 'rgba(234, 88, 12, 0.32)';
        badgeColor = '#fdba74';
        badgeText = '🌱 SOLO PLANTAS PEQUEÑAS (MAD. BLOQ)';
      } else if (sec.maturityVerdict === 'MADURANDO_CON_INSUMO') {
        badgeBg = 'rgba(168, 85, 247, 0.32)';
        badgeColor = '#e9d5ff';
        badgeText = `🧪 MADURANTE ACTIVO (${sec.ripenerAppliedPct}%) -> 15%`;
      } else {
        badgeBg = 'rgba(2, 132, 199, 0.32)';
        badgeColor = '#7dd3fc';
        badgeText = '⏳ FALTA MADUREZ (REQUIERE MADURANTE)';
      }

      ctx.fillStyle = badgeBg;
      ctx.beginPath();
      ctx.roundRect(rx + 6, ry + 110, w - 12, 20, 6);
      ctx.fill();

      ctx.fillStyle = badgeColor;
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(badgeText, sec.x, ry + 123);

      // Indicador de Hormiguero (SOLO AVISO)
      if (sec.hasAntHill) {
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.roundRect(rx + w - 58, ry + 20, 52, 15, 5);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = 'bold 7.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(sec.antHillAlertLogged ? '🚩AVISO O(1)' : '🐜HORMIG.', rx + w - 32, ry + 30);
      }

      ctx.restore();
    });

    // 4. Dibujar los Micro-Drones "Pecky" (45g-65g) y sus Conos Visibles de Nebulización (🧪 Madurante Violeta/Oro vs 🌱 Riego Focal en Planta Pequeña)
    const nowMs = performance.now();
    drones.forEach((d) => {
      ctx.save();
      ctx.translate(d.x, d.y);

      // CONO VISIBLE CUANDO APLICA 🧪 MADURANTE EN COGOLLO
      if (d.state === 'APPLY_RIPENER_CROWN') {
        const grad = ctx.createLinearGradient(0, 0, 0, 52);
        grad.addColorStop(0, 'rgba(192, 132, 252, 0.75)');
        grad.addColorStop(0.6, 'rgba(250, 204, 21, 0.45)');
        grad.addColorStop(1, 'rgba(192, 132, 252, 0.0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-6, 4);
        ctx.lineTo(-38, 52);
        ctx.lineTo(38, 52);
        ctx.lineTo(6, 4);
        ctx.closePath();
        ctx.fill();

        // Micro-gotas de Madurante cayendo sobre el cogollo
        ctx.fillStyle = '#f0abfc';
        for (let p = 0; p < 6; p++) {
          const py = ((nowMs * 0.08 + p * 9) % 44) + 6;
          const px = Math.sin(nowMs * 0.01 + p) * (py * 0.55);
          ctx.beginPath();
          ctx.arc(px, py, 2.2, 0, Math.PI * 2);
          ctx.fill();
        }

        // Etiqueta flotante clara de 🧪 MADURANTE
        ctx.fillStyle = '#581c87';
        ctx.strokeStyle = '#e879f9';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-56, -34, 112, 16, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#fde047';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('🧪 ROCIANDO MADURANTE', 0, -23);
      }

      // CONO FOCALIZADO CUANDO SOLO GESTIONA UNA PLANTA PEQUEÑA
      if (d.state === 'NURTURE_SMALL_STALKS') {
        const grad = ctx.createLinearGradient(0, 0, 0, 56);
        grad.addColorStop(0, 'rgba(56, 189, 248, 0.85)');
        grad.addColorStop(1, 'rgba(16, 185, 129, 0.05)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(-3, 4);
        ctx.lineTo(-14, 56);
        ctx.lineTo(14, 56);
        ctx.lineTo(3, 4);
        ctx.closePath();
        ctx.fill();

        ctx.fillStyle = '#064e3b';
        ctx.strokeStyle = '#34d399';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(-62, -34, 124, 16, 6);
        ctx.fill();
        ctx.stroke();
        ctx.fillStyle = '#6ee7b7';
        ctx.font = 'bold 8px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('🌱 SOLO PLANTA PEQUEÑA', 0, -23);
      }

      // Halo según rol
      ctx.beginPath();
      ctx.arc(0, 0, d.role === 'SENTINEL' ? 15 : 11, 0, Math.PI * 2);
      ctx.fillStyle =
        d.role === 'SENTINEL'
          ? 'rgba(250, 204, 21, 0.22)'
          : 'rgba(56, 189, 248, 0.18)';
      ctx.fill();

      // Brazos del micro-dron
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(-8, -8);
      ctx.lineTo(8, 8);
      ctx.moveTo(8, -8);
      ctx.lineTo(-8, 8);
      ctx.stroke();

      // 4 Rotores
      [
        [-8, -8],
        [8, -8],
        [-8, 8],
        [8, 8],
      ].forEach(([rx, ry]) => {
        ctx.beginPath();
        ctx.arc(rx, ry, 3.8, 0, Math.PI * 2);
        ctx.strokeStyle = d.colorHex;
        ctx.lineWidth = 1.5;
        ctx.stroke();
      });

      // Chasis central (ESP32-C3 / STM32)
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fillStyle = d.colorHex;
      ctx.fill();

      // Nombre y peso del dron
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${d.name} (${d.weightGrams}g)`, 0, -12);

      ctx.restore();
    });

    // 5. Efectos de Lluvia y Viento
    if (rainActive) {
      ctx.save();
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.42)';
      ctx.lineWidth = 1.2;
      const t = performance.now() * 0.4;
      for (let i = 0; i < 40; i++) {
        const rx = (i * 97 + t) % MAP_WIDTH;
        const ry = (i * 61 + t * 1.7) % MAP_HEIGHT;
        ctx.beginPath();
        ctx.moveTo(rx, ry);
        ctx.lineTo(rx - 4, ry + 14);
        ctx.stroke();
      }
      ctx.restore();
    }
  }, [sectors, drones, selectedSectorId, rainActive, windActive, thermalOverlayActive]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const scaleX = MAP_WIDTH / rect.width;
    const scaleY = MAP_HEIGHT / rect.height;
    const clickX = (e.clientX - rect.left) * scaleX;
    const clickY = (e.clientY - rect.top) * scaleY;

    const clicked = sectors.find(
      (s) => Math.abs(clickX - s.x) <= 92 && Math.abs(clickY - s.y) <= 68
    );
    if (clicked) {
      setSelectedSectorId(clicked.id);
    }
  };

  // Métricas Globales del Lote para Ingenieros de Campo y Zafra
  const globalMetrics = useMemo(() => {
    const n = Math.max(1, sectors.length);
    const avgHydration = sectors.reduce((acc, s) => acc + s.hydrationReservePct, 0) / n;
    const avgSucrose = sectors.reduce((acc, s) => acc + s.sucrosePolPct, 0) / n;
    const avgTemp = sectors.reduce((acc, s) => acc + s.avgCanopyTempC, 0) / n;
    const readyForHarvestCount = sectors.filter(
      (s) => s.maturityVerdict === 'LISTO_PARA_COSECHA'
    ).length;
    const unevenGrowthCount = sectors.filter(
      (s) => s.maturityVerdict === 'CRECIMIENTO_DESIGUAL'
    ).length;
    const lackingMaturityCount = sectors.filter(
      (s) =>
        s.maturityVerdict === 'FALTA_MADUREZ' ||
        s.maturityVerdict === 'MADURANDO_CON_INSUMO'
    ).length;
    const sugarKgPerTon = Number((avgSucrose * 10).toFixed(1));

    return {
      avgHydration: Number(avgHydration.toFixed(1)),
      avgSucrose: Number(avgSucrose.toFixed(2)),
      avgTemp: Number(avgTemp.toFixed(1)),
      sugarKgPerTon,
      readyForHarvestCount,
      unevenGrowthCount,
      lackingMaturityCount,
    };
  }, [sectors]);

  const selectedSector = useMemo(
    () => sectors.find((s) => s.id === selectedSectorId) || sectors[0],
    [sectors, selectedSectorId]
  );

  // Exportador de Prototipo Standalone en 1 solo archivo .HTML con Termografía, Crecimiento Diferencial y Madurante
  const handleDownloadStandaloneHtml = () => {
    const standaloneHtml = `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0" />
<title>Enjambre Descentralizado PECKY · Termografía, Madurante y Cosecha Caña 15%</title>
<style>
  body { margin: 0; background: #020617; color: #f8fafc; font-family: system-ui, -apple-system, sans-serif; padding: 18px; }
  .wrap { max-width: 1200px; margin: 0 auto; display: flex; flex-direction: column; gap: 14px; }
  .card { background: #0f172a; border: 1px solid #1e293b; border-radius: 14px; padding: 16px; }
  .btns { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
  button { background: #0284c7; color: #fff; border: none; padding: 10px 14px; border-radius: 8px; font-weight: 700; cursor: pointer; }
  .btn-purple { background: #9333ea; }
  .btn-amber { background: #f59e0b; color: #020617; }
  .btn-emerald { background: #10b981; color: #020617; }
  .btn-rose { background: #e11d48; }
  canvas { width: 100%; max-width: 960px; background: #020617; border: 1px solid #334155; border-radius: 12px; display: block; margin: 0 auto; }
</style>
</head>
<body>
<div class="wrap">
  <div class="card">
    <h1 style="margin:0 0 6px 0;color:#38bdf8;">🐝 Enjambre Descentralizado "PECKY" — Termografía Foliar (°C), Crecimiento Selectivo y Madurante (Caña 15%)</h1>
    <p style="margin:0;color:#cbd5e1;font-size:14px;">1) Lectura del calor foliar (T_c): Si una planta crece menos que las vecinas y sube a >32°C, el dron SOLO gestiona las plantas pequeñas hasta nivelar altura (2.85m). 2) Madurante en cogollo: Se aplica solo a plantas altas inmaduras para concentrar el 15% de sacarosa y emitir la Alerta de Cosecha.</p>
    <div class="btns">
      <button class="btn-amber" onclick="simSmallPlants()">🌱 Simular Plantas Pequeñas (33°C · Gestionar SOLO Pequeñas)</button>
      <button class="btn-purple" onclick="simRipener()">🧪 Aplicar Madurante en Lote Alto (Subir a 15% Sacarosa)</button>
      <button class="btn-rose" onclick="simAntHill()">🐜 Hormiguero (Solo Aviso O(1))</button>
    </div>
  </div>
  <div class="card">
    <canvas id="sim" width="920" height="440"></canvas>
    <p id="log" style="font-family:monospace;color:#facc15;margin:10px 0 0 0;">Dictamen en vivo: Leyendo temperatura foliar (°C), altura por tallo (m) y sacarosa POL (Meta 15.0%).</p>
  </div>
</div>
<script>
const c = document.getElementById('sim'), ctx = c.getContext('2d'), logEl = document.getElementById('log');
const plots = Array.from({length: 8}, (_, i) => ({
  code: 'CAÑA-0'+(i+1), x: 145 + (i%4)*195, y: 125 + Math.floor(i/4)*195,
  stalks: [0,1,2,3,4].map(k => ({ h: (i%2===0 && (k===1||k===3)) ? 1.2 : 2.9, t: (i%2===0 && (k===1||k===3)) ? 32.8 : 28.4 })),
  suc: i%2===0 ? 11.6 : 15.0, ripener: i%2===0 ? 0 : 100, ant: i===6
}));
const drones = Array.from({length: 6}, (_, i) => ({ name: 'PECKY-0'+(i+1), x: 60, y: 70+i*55, w: 48+i*3 }));
function simSmallPlants(){
  plots.forEach((p, i) => { if(i%2===0){ p.stalks[1].h=1.15; p.stalks[1].t=33.1; p.stalks[3].h=1.3; p.stalks[3].t=32.5; p.suc=11.5; p.ripener=0; } });
  logEl.textContent = '🌱 Plantas pequeñas con calor foliar (33.1°C) detectadas: Drones gestionando SOLO los tallos pequeños hasta alcanzar 2.85m.';
}
function simRipener(){
  plots.forEach(p => { p.stalks.forEach(s => { s.h = 2.9; s.t = 26.3; }); p.suc = 11.8; p.ripener = 20; });
  logEl.textContent = '🧪 Lote en altura completa pero inmaduro (POL 11.8%): Drones rociando MADURANTE en cogollo para llevar sacarosa a 15.0%.';
}
function simAntHill(){ plots[2].ant = true; logEl.textContent = '🚩 AVISO DE HORMIGUERO en CAÑA-03: Registrada baliza O(1) sin fumigación aérea por infraestructura.'; }
function loop(){
  ctx.fillStyle='#020617'; ctx.fillRect(0,0,920,440);
  plots.forEach(p => {
    const hasSmall = p.stalks.some(s => s.h < 2.5);
    const ready = !hasSmall && p.suc >= 14.8;
    ctx.strokeStyle = p.ant ? '#f43f5e' : ready ? '#10b981' : hasSmall ? '#fb923c' : '#c084fc';
    ctx.lineWidth = 2; ctx.strokeRect(p.x-75, p.y-58, 150, 116);
    ctx.fillStyle='#fff'; ctx.font='bold 10px monospace';
    const avgT = p.stalks.reduce((a,b)=>a+b.t,0)/5;
    ctx.fillText(p.code + ' | ' + avgT.toFixed(1)+'°C | POL:'+p.suc.toFixed(1)+'%', p.x-70, p.y-42);
    p.stalks.forEach((s, k) => {
      const sx = p.x - 52 + k*26, gy = p.y + 28, sh = (s.h/3.0)*46;
      ctx.strokeStyle = s.t > 30.5 ? '#fb7185' : ready ? '#34d399' : '#a3e635';
      ctx.lineWidth = s.h < 2.5 ? 3 : 4;
      ctx.beginPath(); ctx.moveTo(sx, gy); ctx.lineTo(sx, gy-sh); ctx.stroke();
      ctx.fillStyle='#cbd5e1'; ctx.font='7.5px monospace'; ctx.fillText(s.h.toFixed(1)+'m', sx-10, gy+10);
    });
    ctx.fillStyle = ready ? '#10b981' : hasSmall ? '#fb923c' : '#c084fc';
    ctx.font='bold 8.5px monospace';
    ctx.fillText(ready ? '🚜 ALERTA COSECHA (15%)' : hasSmall ? '🌱 SOLO PLANTAS PEQUEÑAS' : '🧪 APLICANDO MADURANTE', p.x-68, p.y+50);
  });
  drones.forEach((d, i) => {
    const t = plots[i % plots.length];
    d.x += (t.x - d.x)*0.05; d.y += (t.y - 25 - d.y)*0.05;
    if(Math.hypot(t.x-d.x, (t.y-25)-d.y) < 25){
      const small = t.stalks.find(s => s.h < 2.85);
      if(small){ small.h = Math.min(2.9, small.h + 0.012); small.t = Math.max(28.2, small.t - 0.08); }
      else if(t.suc < 15.0){
        t.suc = Math.min(15.0, t.suc + 0.025);
        t.stalks.forEach(s => s.t += (28.4 - s.t)*0.05);
        ctx.fillStyle='rgba(192,132,252,0.45)';
        ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(d.x-25, d.y+40); ctx.lineTo(d.x+25, d.y+40); ctx.fill();
      }
    }
    ctx.fillStyle='#facc15'; ctx.beginPath(); ctx.arc(d.x, d.y, 6, 0, Math.PI*2); ctx.fill();
  });
  requestAnimationFrame(loop);
}
loop();
</script>
</body>
</html>`;

    const blob = new Blob([standaloneHtml], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'pecky_termografia_madurante_cosecha_cana_15pct.html';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div
      ref={containerRef}
      className={`space-y-6 max-w-7xl mx-auto pb-12 ${
        isFullscreen ? 'fixed inset-0 z-50 bg-slate-950 p-6 overflow-y-auto' : ''
      }`}
    >
      {/* ═══════════════════════════════════════════════════════════════════════════
          1. CABECERA EJECUTIVA: TERMOGRAFÍA FOLIAR (°C), CRECIMIENTO DIFERENCIAL, MADURANTE Y COSECHA 15%
         ═══════════════════════════════════════════════════════════════════════════ */}
      <section className="rounded-2xl bg-gradient-to-r from-slate-900 via-[#041421] to-slate-950 border-2 border-cyan-500/60 p-5 sm:p-6 shadow-2xl space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-1 rounded-full bg-amber-400 text-slate-950 font-mono text-xs font-black uppercase">
                🐝 ENJAMBRE &quot;PECKY&quot; · INGENIERÍA DE CAMPO Y ZAFRA (CAÑA 15%)
              </span>
              <span className="px-2.5 py-1 rounded-full bg-rose-500/20 border border-rose-400 text-rose-200 font-mono text-xs font-bold">
                🌡️ LECTURA DE CALOR DE LA PLANTA (T_c °C)
              </span>
              <span className="px-2.5 py-1 rounded-full bg-purple-500/20 border border-purple-400 text-purple-200 font-mono text-xs font-bold">
                🧪 MADURANTE PRE-ZAFRA &amp; ALERTA DE COSECHA
              </span>
            </div>

            <h1 className="text-xl sm:text-3xl font-black text-white tracking-tight">
              Control por Calor Foliar (°C): Gestión Selectiva de Plantas Pequeñas, Nebulización de Madurante y Alerta de Cosecha (15% Sacarosa)
            </h1>

            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
              Tal como opera la fisiología real de la caña de azúcar en ingenios: el micro-dron lee la <strong>temperatura de la hoja (T_c en °C)</strong> y la <strong>altura de cada tallo (m)</strong>. Si una planta crece menos que las vecinas y acumula calor (<strong>&gt; 31.5 °C por cierre estomático</strong>), el enjambre <strong>ignora las plantas altas y solo gestiona las más pequeñas</strong> hasta que alcanzan <strong>2.85 m</strong>. Solo cuando el lote tiene altura uniforme pero sigue vegetativo (<strong>&lt; 27.3 °C y baja sacarosa</strong>), el dron rocía visiblemente <strong>🧪 Madurante en el cogollo</strong> para concentrar el <strong>15.0% de sacarosa (150 kg azúcar/t)</strong> y activar la <strong>🚜 Alerta de Cosecha</strong>.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleDownloadStandaloneHtml}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 hover:from-emerald-300 hover:to-cyan-300 text-slate-950 font-black text-xs flex items-center gap-2 cursor-pointer shadow-[0_0_20px_rgba(16,185,129,0.4)]"
            >
              <Download className="w-4 h-4" />
              <span>Descargar Demo .HTML (1 Archivo)</span>
            </button>

            <button
              type="button"
              onClick={() => setThermalOverlayActive((v) => !v)}
              className={`px-3.5 py-2.5 rounded-xl border font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer ${
                thermalOverlayActive
                  ? 'bg-rose-950/90 border-rose-400 text-rose-200'
                  : 'bg-slate-800 border-slate-600 text-slate-200'
              }`}
            >
              <Thermometer className="w-4 h-4 text-rose-400" />
              <span>{thermalOverlayActive ? 'Termografía IR: ON' : 'Termografía IR: OFF'}</span>
            </button>

            <button
              type="button"
              onClick={toggleFullscreen}
              className="px-3 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-white font-mono text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              {isFullscreen ? (
                <Minimize2 className="w-4 h-4 text-cyan-400" />
              ) : (
                <Maximize2 className="w-4 h-4 text-cyan-400" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setIsRunning(!isRunning)}
              className={`px-4 py-2.5 rounded-xl font-mono text-xs font-black flex items-center gap-1.5 cursor-pointer ${
                isRunning
                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  : 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
              }`}
            >
              {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isRunning ? 'Pausar' : 'Reanudar'}</span>
            </button>

            <button
              type="button"
              onClick={handleResetSimulation}
              className="p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-600 text-slate-200 cursor-pointer"
              title="Reiniciar simulación"
            >
              <RotateCcw className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 4 INDICADORES DE CAMPO PARA INGENIEROS AGRÓNOMOS Y JEFES DE COSECHA */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 pt-3 border-t border-slate-800">
          <div className="p-3.5 rounded-xl bg-slate-950/90 border border-orange-500/50">
            <div className="flex items-center justify-between text-xs font-mono text-orange-300">
              <span>1. PLANTAS PEQUEÑAS (CALOR &gt; 31°C)</span>
              <Thermometer className="w-4 h-4 text-orange-400" />
            </div>
            <div className="text-2xl font-black font-mono text-white mt-1">
              {globalMetrics.unevenGrowthCount} Sub-lotes{' '}
              <span className="text-xs font-normal text-orange-300">en nivelación</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              El dron lee la fiebre foliar y riega/nutre <strong>SOLO los tallos pequeños</strong> hasta igualar 2.85 m.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/90 border border-purple-500/50">
            <div className="flex items-center justify-between text-xs font-mono text-purple-300">
              <span>2. FALTA MADUREZ / 🧪 MADURANTE</span>
              <FlaskConical className="w-4 h-4 text-purple-400" />
            </div>
            <div className="text-2xl font-black font-mono text-white mt-1">
              {globalMetrics.lackingMaturityCount} Sub-lotes{' '}
              <span className="text-xs font-normal text-purple-300">en maduración</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Tallos ya altos (&ge;2.85m) pero con POL &lt;15%: se rocía <strong>Madurante en cogollo</strong>.
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/90 border border-emerald-500/50">
            <div className="flex items-center justify-between text-xs font-mono text-emerald-300">
              <span>3. 🚜 ALERTA DE COSECHA ÓPTIMA</span>
              <CheckCircle2 className="w-4 h-4 text-emerald-400" />
            </div>
            <div className="text-2xl font-black font-mono text-white mt-1">
              {globalMetrics.readyForHarvestCount} / {sectors.length}{' '}
              <span className="text-xs font-normal text-emerald-300">Listos Zafra</span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Meseta térmica 28.0–28.8 °C, altura 2.90 m, 15.0% Sacarosa ({globalMetrics.sugarKgPerTon} kg/t).
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950/90 border border-rose-500/50">
            <div className="flex items-center justify-between text-xs font-mono text-rose-300">
              <span>4. HORMIGUEROS (SOLO AVISO O(1))</span>
              <AlertTriangle className="w-4 h-4 text-rose-400" />
            </div>
            <div className="text-2xl font-black font-mono text-white mt-1">
              T_c Media {globalMetrics.avgTemp}°C{' '}
              <span className="text-xs font-normal text-rose-300">
                | POL {globalMetrics.avgSucrose}%
              </span>
            </div>
            <p className="text-[11px] text-slate-400 mt-1">
              Anomalía térmica de nido (+3.5 °C): el dron (45g-65g) NO fumiga, fija baliza terrestre.
            </p>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════════
          2. BOTONES DE DEMOSTRACIÓN EN VIVO PARA EL PERSONAL ENCARGADO DE CAMPO / ZAFRA
         ═══════════════════════════════════════════════════════════════════════════ */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 rounded-2xl bg-slate-900/95 border border-slate-800 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-xs font-mono font-black text-cyan-300 uppercase flex items-center gap-1.5">
              <TrendingUp className="w-4 h-4 text-cyan-400" />
              <span>1. Demostraciones Directas en Vivo (Para Mostrar a los Ingenieros de Campo)</span>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={handleSimulateUnevenSmallPlants}
              className="p-3 rounded-xl border-2 border-orange-500/70 bg-orange-950/50 hover:bg-orange-900/60 text-left cursor-pointer transition-all"
            >
              <div className="flex items-center gap-1.5 font-black text-xs text-orange-300">
                <Sprout className="w-4 h-4 shrink-0" />
                <span>🌱 1. Simular Plantas Pequeñas con Calor (&gt;33°C)</span>
              </div>
              <p className="text-[11px] text-orange-100/80 mt-1 leading-snug">
                Crea tallos pequeños (1.15 m a 33.1 °C) junto a tallos altos (2.90 m). Verás al dron <strong>gestionar SOLO las plantas pequeñas</strong> y hacerlas crecer en vivo.
              </p>
            </button>

            <button
              type="button"
              onClick={handleTriggerRipenerWave}
              className="p-3 rounded-xl border-2 border-purple-500/70 bg-purple-950/50 hover:bg-purple-900/60 text-left cursor-pointer transition-all"
            >
              <div className="flex items-center gap-1.5 font-black text-xs text-purple-300">
                <FlaskConical className="w-4 h-4 shrink-0" />
                <span>🧪 2. Ver Aplicación de MADURANTE (Subir a 15% POL)</span>
              </div>
              <p className="text-[11px] text-purple-100/80 mt-1 leading-snug">
                En lotes que ya tienen altura completa (2.88 m) pero les falta madurez (11.4% POL), los drones <strong>rocían neblina violeta/dorada de Madurante</strong> hasta disparar la Alerta de Cosecha.
              </p>
            </button>
          </div>

          {/* Botones de Clima, Hormigueros y Centinelas */}
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 pt-1">
            <button
              type="button"
              onClick={() => setRainActive((v) => !v)}
              className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                rainActive
                  ? 'bg-sky-950 border-sky-400 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-300'
              }`}
            >
              <div className="font-black text-xs text-sky-300">🌧️ Lluvia</div>
              <div className="text-[10px] text-slate-400">
                {rainActive ? 'Diluye POL' : 'Sube humedad'}
              </div>
            </button>

            <button
              type="button"
              onClick={() => setWindActive((v) => !v)}
              className={`p-2.5 rounded-xl border text-left cursor-pointer ${
                windActive
                  ? 'bg-teal-950 border-teal-400 text-white'
                  : 'bg-slate-950 border-slate-800 text-slate-300'
              }`}
            >
              <div className="font-black text-xs text-teal-300">💨 Viento</div>
              <div className="text-[10px] text-slate-400">
                {windActive ? `${windSpeedKmh} km/h` : 'Deriva física'}
              </div>
            </button>

            <button
              type="button"
              onClick={handleTriggerPestAndAntHill}
              className="p-2.5 rounded-xl border border-rose-500/60 bg-rose-950/50 text-left cursor-pointer"
            >
              <div className="font-black text-xs text-rose-300">🐜 Hormiguero</div>
              <div className="text-[10px] text-rose-200/80">Solo Aviso O(1)</div>
            </button>

            <button
              type="button"
              onClick={handleAddCustomTask}
              className="p-2.5 rounded-xl border border-purple-500/60 bg-purple-950/50 text-left cursor-pointer"
            >
              <div className="font-black text-xs text-purple-300">➕ Orden Vuelo</div>
              <div className="text-[10px] text-purple-200/80">En {selectedSector.code}</div>
            </button>

            <button
              type="button"
              onClick={handleToggleSentinel}
              className="p-2.5 rounded-xl border border-amber-400/70 bg-amber-950/50 text-left cursor-pointer"
            >
              <div className="font-black text-xs text-amber-300">🛡️ Centinela</div>
              <div className="text-[10px] text-amber-200/80">Termografía + Red</div>
            </button>
          </div>
        </div>

        {/* Selector de Regla Agronómica (5 cols) */}
        <div className="lg:col-span-5 rounded-2xl bg-slate-900/95 border border-emerald-500/40 p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <span className="text-xs font-mono font-black text-emerald-300 uppercase flex items-center gap-1.5">
              <Eye className="w-4 h-4 text-emerald-400" />
              <span>2. Modo de Gestión por Temperatura y Porte de la Caña</span>
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {[
              {
                id: 'AUTO_LUCT' as const,
                label: '⚡ Automático Termográfico O(1)',
                desc: '1° Crece las pequeñas (>31°C) · 2° Aplica Madurante · 3° Alerta Cosecha',
              },
              {
                id: 'SOLO_PEQUENAS' as const,
                label: '🌱 Priorizar SOLO Pequeñas',
                desc: 'Enfoca el enjambre únicamente en tallos < 2.45m con estrés térmico',
              },
              {
                id: 'MADURANTE' as const,
                label: '🧪 Priorizar Madurante Pre-Zafra',
                desc: 'Nebuliza cogollo en tallos altos (>=2.45m) para llegar a 15% Sacarosa',
              },
              {
                id: 'INSECTICIDA' as const,
                label: '🦟 Control Foliar + Aviso Hormiga',
                desc: 'Limpia hoja/tallo y marca hormigueros sin gasto inútil de fumigación',
              },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setSelectedInterventionMode(opt.id)}
                className={`p-2.5 rounded-xl border text-left cursor-pointer transition-all ${
                  selectedInterventionMode === opt.id
                    ? 'bg-emerald-950 border-emerald-400 text-white'
                    : 'bg-slate-950 border-slate-800 text-slate-300 hover:border-emerald-500/40'
                }`}
              >
                <div className="text-xs font-black">{opt.label}</div>
                <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">{opt.desc}</div>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 pt-1 text-xs">
            <span className="text-slate-400 font-mono text-[11px] shrink-0">
              Orden manual en {selectedSector.code}:
            </span>
            <select
              value={customTaskTypeToInject}
              onChange={(e) =>
                setCustomTaskTypeToInject(
                  e.target.value as
                    | 'MADURANTE'
                    | 'RIEGO_PEQUENAS'
                    | 'PODA_DESHOJE'
                    | 'FERTILIZANTE'
                )
              }
              className="flex-1 px-2.5 py-1.5 rounded-lg bg-slate-950 border border-slate-700 text-cyan-200 font-mono text-xs"
            >
              <option value="MADURANTE">🧪 Rociar Madurante en Cogollo (15% POL)</option>
              <option value="RIEGO_PEQUENAS">🌱 Riego Focal SOLO en Tallos Pequeños</option>
              <option value="PODA_DESHOJE">✂️ Deshoje de Biomasa Seca</option>
              <option value="FERTILIZANTE">⚡ Bio-Estimulante de Crecimiento</option>
            </select>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════════
          3. MAPA VISUAL 2D CON TALLOS DE DISTINTA ALTURA, TERMOGRAFÍA (°C) Y CONO DE MADURANTE + INSPECTOR DE TALLOS
         ═══════════════════════════════════════════════════════════════════════════ */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
        {/* Lienzo Canvas 2D (8 cols) */}
        <div className="lg:col-span-8 rounded-2xl bg-slate-950 border-2 border-slate-800 p-4 shadow-2xl space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-slate-300">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-ping" />
              <span>
                <strong>Vista Termográfica + Crecimiento por Tallo en Vivo:</strong> Cada parcela muestra 5 tallos con su altura en metros (abajo) y su calor foliar en °C (arriba).
              </span>
            </div>
            <span className="text-amber-300 font-bold">
              Línea Punteada = Altura Meta 2.85 m
            </span>
          </div>

          <div className="rounded-xl overflow-hidden border border-slate-800 bg-[#020617]">
            <canvas
              ref={canvasRef}
              width={MAP_WIDTH}
              height={MAP_HEIGHT}
              onClick={handleCanvasClick}
              className="w-full h-auto block cursor-pointer"
            />
          </div>

          {/* Leyenda Agronómica y Termográfica */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-2 text-[11px] font-mono pt-1">
            <div className="p-2 rounded-lg bg-orange-950/40 border border-orange-500/40 text-orange-200">
              <strong>🔥 Tallo Rojo (&gt;31°C, 1.1m–1.6m):</strong> Planta pequeña con estrés. El dron <strong>solo gestiona esta planta</strong> hasta que crece.
            </div>
            <div className="p-2 rounded-lg bg-purple-950/40 border border-purple-500/40 text-purple-200">
              <strong>🧪 Cono Violeta/Oro:</strong> Dron aplicando <strong>Madurante en cogollo</strong> a plantas altas (&ge;2.45m) para subir Sacarosa al 15%.
            </div>
            <div className="p-2 rounded-lg bg-emerald-950/40 border border-emerald-500/40 text-emerald-200">
              <strong>🚜 Borde Verde (28.4°C, 15% POL):</strong> <strong>Alerta de Cosecha Óptima</strong> (150 kg azúcar/t y 85% biomasa).
            </div>
            <div className="p-2 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-200">
              <strong>🚩 Aviso Hormiguero:</strong> Detectado por calor de nido (+3.5°C). <strong>Solo Aviso O(1)</strong> sin fumigar por peso (45g-65g).
            </div>
          </div>
        </div>

        {/* Columna Derecha: Inspector Detallado de los 5 Tallos de la Parcela + Semáforo de Cosecha y Bitácora (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Inspector de Parcela Seleccionada con Altura y Temperatura de cada Planta */}
          <div className="rounded-2xl bg-slate-900/95 border-2 border-cyan-500/50 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <div>
                <span className="text-[10px] font-mono font-bold text-cyan-300 uppercase">
                  INSPECTOR TERMOGRAFÍA Y MADUREZ DE LOTE
                </span>
                <h3 className="text-base font-black text-white font-mono">
                  {selectedSector.code} · Coordenada [{selectedSector.row}, {selectedSector.col}]
                </h3>
              </div>
              <span
                className={`px-2.5 py-1 rounded-full font-mono text-[10px] font-black ${
                  selectedSector.maturityVerdict === 'LISTO_PARA_COSECHA'
                    ? 'bg-emerald-400 text-slate-950'
                    : selectedSector.maturityVerdict === 'CRECIMIENTO_DESIGUAL'
                    ? 'bg-orange-400 text-slate-950'
                    : 'bg-purple-400 text-slate-950'
                }`}
              >
                {selectedSector.maturityVerdict === 'LISTO_PARA_COSECHA'
                  ? '🚜 LISTO COSECHA'
                  : selectedSector.maturityVerdict === 'CRECIMIENTO_DESIGUAL'
                  ? '🌱 CREC. DESIGUAL'
                  : '⏳ FALTA MADUREZ'}
              </span>
            </div>

            {/* Desglose de los 5 Tallos Individuales de la Parcela Seleccionada */}
            <div className="space-y-1.5">
              <div className="text-[11px] font-mono font-bold text-slate-300 flex items-center justify-between">
                <span>Lectura Individual por Planta (5 Tallos):</span>
                <span className="text-amber-300">Meta: 2.85m | 28.4°C</span>
              </div>
              <div className="grid grid-cols-5 gap-1.5">
                {selectedSector.stalks.map((st) => {
                  const isSmall = st.heightMeters < MIN_HEIGHT_FOR_RIPENER_M;
                  return (
                    <div
                      key={st.index}
                      className={`p-2 rounded-xl border text-center font-mono ${
                        isSmall
                          ? 'bg-orange-950/60 border-orange-400 text-orange-200'
                          : 'bg-slate-950 border-emerald-500/40 text-emerald-200'
                      }`}
                    >
                      <div className="text-[10px] font-bold">P-{st.index + 1}</div>
                      <div className="text-xs font-black text-white mt-0.5">
                        {st.heightMeters.toFixed(2)}m
                      </div>
                      <div
                        className={`text-[10px] font-bold mt-0.5 ${
                          st.leafTempC > 30.5
                            ? 'text-rose-400'
                            : st.leafTempC < 27.3
                            ? 'text-sky-300'
                            : 'text-amber-300'
                        }`}
                      >
                        {st.leafTempC.toFixed(1)}°C
                      </div>
                      <div className="text-[9px] mt-0.5 text-slate-300">
                        {isSmall ? '🌱 Pequeña' : '✓ Adulta'}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs font-mono">
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-400">Calor Dosel (T_c)</div>
                <div className="text-base font-black text-rose-300">
                  {selectedSector.avgCanopyTempC}°C{' '}
                  <span className="text-[10px] text-slate-400">/ Ópt 28.4°C</span>
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-400">Sacarosa (POL %)</div>
                <div className="text-base font-black text-amber-300">
                  {selectedSector.sucrosePolPct}%{' '}
                  <span className="text-[10px] text-slate-400">/ Meta 15%</span>
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-400">Madurante en Cogollo</div>
                <div className="text-base font-black text-purple-300">
                  {selectedSector.ripenerAppliedPct}%{' '}
                  <span className="text-[10px] text-slate-400">
                    (IM {selectedSector.brixMaturityIndex})
                  </span>
                </div>
              </div>
              <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800">
                <div className="text-[10px] text-slate-400">Reserva Hídrica</div>
                <div className="text-base font-black text-emerald-300">
                  {selectedSector.hydrationReservePct}%{' '}
                  <span className="text-[10px] text-slate-400">/ Ópt 15%</span>
                </div>
              </div>
            </div>

            <div className="p-2.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-cyan-200">
              <strong>Estado en Vivo:</strong> {selectedSector.lastActionLabel}
            </div>
          </div>

          {/* Bitácora de Alertas de Cosecha, Falta de Madurez, Plantas Pequeñas y Hormigueros */}
          <div className="rounded-2xl bg-slate-900/95 border border-slate-800 p-4 space-y-3">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2">
              <span className="text-xs font-mono font-black text-amber-300 uppercase">
                📋 Bitácora de Zafra: Cosecha, Madurez y Hormigueros
              </span>
            </div>

            <div className="space-y-2 max-h-64 overflow-y-auto pr-1">
              {alertsLog.map((al) => (
                <div
                  key={al.id}
                  className={`p-2.5 rounded-xl border text-xs space-y-1 ${
                    al.kind === 'ALERTA_COSECHA_OPTIMA'
                      ? 'bg-emerald-950/40 border-emerald-500/60 text-emerald-100'
                      : al.kind === 'GESTION_PLANTA_PEQUENA'
                      ? 'bg-orange-950/40 border-orange-500/60 text-orange-100'
                      : al.kind === 'FALTA_MADUREZ_LOTE'
                      ? 'bg-purple-950/40 border-purple-500/60 text-purple-100'
                      : 'bg-rose-950/40 border-rose-500/60 text-rose-100'
                  }`}
                >
                  <div className="flex items-center justify-between font-mono text-[10px] opacity-80">
                    <span>
                      {al.sectorCode} {al.coordsLabel}
                    </span>
                    <span>{al.timestamp}</span>
                  </div>
                  <div className="font-bold leading-snug">{al.title}</div>
                  <p className="text-[11px] opacity-90 leading-relaxed">{al.detail}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════════════════════
          4. CUADRO TÉCNICO COMPARATIVO PARA LA EMPRESA (TRADICIONAL vs ENJAMBRE PECKY LUCT)
         ═══════════════════════════════════════════════════════════════════════════ */}
      <section className="rounded-2xl bg-slate-900/95 border-2 border-cyan-500/40 p-5 sm:p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <span className="text-xs font-mono font-black uppercase text-cyan-400">
              VALIDACIÓN ANTE ESPECIALISTAS DE INGENIO AZUCARERO
            </span>
            <h2 className="text-lg sm:text-xl font-black text-white">
              Fisiología Real de Caña (Termografía T_c + Crecimiento Selectivo + Madurante 15%) vs Fumigación Masiva Tradicional
            </h2>
          </div>
          <span className="px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400 text-emerald-300 font-mono text-xs font-bold">
            Cero Derroche en Plantas Altas · Cero Enanización por Madurante
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-700 bg-slate-950/90 font-mono text-cyan-300">
                <th className="p-3">Criterio Agronómico e Industrial</th>
                <th className="p-3 text-rose-300">Manejo Agrícola Tradicional (Avioneta / Dron Pesado 25 kg)</th>
                <th className="p-3 text-emerald-300">Enjambre Descentralizado &quot;Pecky&quot; LUCT (45g–65g · O(1))</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800 text-slate-300">
              <tr>
                <td className="p-3 font-bold text-white">
                  1. Crecimiento Desigual en el Lote (Plantas pequeñas junto a altas)
                </td>
                <td className="p-3">
                  Riego y fertilización pareja a ciegas; desperdicia hasta 70% de insumo en plantas que ya alcanzaron 2.90 m.
                </td>
                <td className="p-3 text-emerald-200 font-medium">
                  Lee el calor foliar (&gt;31.5 °C por cierre estomático) y la altura: <strong>ignora las plantas altas y gestiona SOLO las más pequeñas</strong> hasta nivelar el lote.
                </td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-white">
                  2. Aplicación de 🧪 Madurante (Meta 15.0% Sacarosa POL)
                </td>
                <td className="p-3">
                  Barrido aéreo generalizado: si cae madurante sobre caña pequeña (&lt;2.45 m), frena su meristemo y reduce las toneladas por hectárea (TCH).
                </td>
                <td className="p-3 text-emerald-200 font-medium">
                  <strong>Bloquea el madurante en plantas pequeñas</strong> y lo nebuliza en el cogollo únicamente cuando el tallo supera 2.45 m–2.85 m, subiendo la sacarosa al 15.0% (150 kg azúcar/t).
                </td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-white">
                  3. Dictamen de Cosecha vs Falta de Madurez por Temperatura
                </td>
                <td className="p-3">
                  Muestreo manual lento en bordes del lote; riesgo de cortar caña inmadura (&lt;12% POL) o pasada de madurez.
                </td>
                <td className="p-3 text-emerald-200 font-medium">
                  Monitoreo continuo de la <strong>meseta térmica de madurez (28.0–28.8 °C)</strong> e Índice de Madurez Brix (&ge;0.95) para emitir <strong>🚜 Alerta de Cosecha</strong> o <strong>⏳ Alerta de Falta de Madurez</strong>.
                </td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-white">
                  4. Detección de Hormigueros Subterráneos
                </td>
                <td className="p-3">
                  No los detecta bajo el dosel o gasta insecticida aéreo superficial que no penetra la galería subterránea.
                </td>
                <td className="p-3 text-emerald-200 font-medium">
                  Detecta la anomalía térmica del nido (+3.5 °C). Por infraestructura (45g–65g), <strong>NO malgasta fumigación: deja Baliza de Aviso O(1)</strong> para brigada terrestre.
                </td>
              </tr>
              <tr>
                <td className="p-3 font-bold text-white">
                  5. Hardware a Bordo y Cómputo
                </td>
                <td className="p-3">
                  Requiere GPUs pesadas, enlace constante a nube y alto consumo de batería.
                </td>
                <td className="p-3 text-emerald-200 font-medium">
                  Microcontrolador <strong>ESP32-C3 / STM32F4 (&lt; 1.6 MB, 0 MB VRAM)</strong>; conmutación en 0.0012 ms a t=0 sin servidor central.
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
};
