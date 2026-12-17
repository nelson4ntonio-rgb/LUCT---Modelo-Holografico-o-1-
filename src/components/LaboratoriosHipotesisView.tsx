/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Menú extensible de Laboratorios de Hipótesis (Nivel 3) con Ficha de Puente de 5 campos
 * y Laboratorio 01 completo: Gravedad Geométrica (53/54) y Órbitas de Impedancia (R·v² = G·M).
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Download,
  Plus,
  RotateCcw,
  Play,
  Pause,
  Trash2,
  ExternalLink,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  ChevronDown,
  ChevronUp,
  Edit3,
  Save,
  X,
} from 'lucide-react';
import type { NavTab } from './Header';
import {
  DROP_DT_SEC,
  DROP_FALSIFICATION_CRITERIA,
  ORBIT_DT_YEARS,
  ORBIT_FALSIFICATION_CRITERIA,
  ORBIT_G_NORM,
  ORBIT_PRESETS,
  PLANET_ORDER,
  SOLAR_SYSTEM_BODIES,
  UNIT_STANDARDS,
  advanceOrbitState,
  computePlanetMirrorMapping,
  createInitialDropState,
  createInitialOrbitState,
  evaluateDropAuditStats,
  evaluateOrbitRegime,
  inspectDropCellRegister,
  runGravityLabAuditSuite,
  stepDropContainerDiscrete,
  type DropContainerState,
  type OrbitPresetId,
  type OrbitSimState,
  type PlanetId,
  type UnitStandardId,
} from '../kernel/luct_gravity_lab_engine';
import {
  DropComparisonChartSvg,
  FreeFallChamberCanvas,
  OrbitImpedanceCanvas,
  OrbitSeriesChartSvg,
  type DropChartMode,
} from './GravityOrbitCanvases';
import { ThermoEinsteinLabSection } from './ThermoEinsteinLabSection';
import { runThermoEinsteinAuditSuite } from '../kernel/luct_thermo_einstein_lut';
import { Collider126LabSection } from './Collider126LabSection';
import { runCollider126AuditSuite } from '../kernel/luct_collider126_engine';
import { KirchhoffLcLabSection } from './KirchhoffLcLabSection';
import { runLab05AuditSuite } from '../kernel/luct_lab05_kirchhoff_lc_engine';
import { FhpLab04Section } from './FhpLab04Section';
import { runLab04FhpAuditSuite } from '../kernel/luct_fhp_fluid_engine';

/* =========================================================================
 * REGISTRO DE LABORATORIOS DE HIPÓTESIS (FICHA DE PUENTE DE 5 CAMPOS)
 * ========================================================================= */

export type HypothesisStatus = 'pendiente' | 'en_prueba' | 'aprobada' | 'refutada';

export interface HypothesisBridgeRecord {
  id: string;
  code: string;
  title: string;
  domain: string;
  level:
    | 'Nivel 2 · Verificado'
    | 'Nivel 2.3 · Verificado'
    | 'Nivel 2 (5A) · Nivel 3 (5B)'
    | 'Nivel 3 · Hipótesis';
  status: HypothesisStatus;
  isBuiltin: boolean;
  /** Enlace opcional a una vista interactiva existente de la app (ej. fhp_fluid). */
  linkedTab?: NavTab;
  /** Ficha de Puente de 5 campos (Espejo Métrico). */
  campo1Instrumento: string;
  campo2EspejoIda: string;
  campo3ReglaDiscreta: string;
  campo4CriterioFallo: string;
  campo5ContrasteNotas: string;
}

const STORAGE_KEY_HYPOTHESIS_LABS = 'luct_hypothesis_labs_registry_v1';

const BUILTIN_HYPOTHESIS_LABS: HypothesisBridgeRecord[] = [
  {
    id: 'lab_gravity_orbits',
    code: 'LAB-01',
    title: 'Gravedad Geométrica y Órbitas de Impedancia',
    domain: 'Gravitación y Mecánica Orbital',
    level: 'Nivel 3 · Hipótesis',
    status: 'en_prueba',
    isBuiltin: true,
    campo1Instrumento:
      'Escala seleccionable (1 celda = 0,30 m o 1,00 m), reloj discreto dt = 1/60 s, unidades intercambiables m / ft / km y referencias planetarias NASA.',
    campo2EspejoIda:
      'Módulo 1: proporción adimensional Φ_cuerpo = (53/54) · (M_rel / R_rel²) menos término centrífugo en gigantes. Módulo 2: impedancia Z = (R · v²) / (G · M).',
    campo3ReglaDiscreta:
      'Acumulador entero simpléctico sin fórmula ½·g·t² (reloj ℤ₇*, paridad ÷ 8 y tanque L-C Ep ↔ Ec) e integrador Velocity-Verlet sin elipses precalculadas.',
    campo4CriterioFallo:
      'Caída libre: aprobado si R² >= 0,9900, |error g| <= 1,50 % y deriva ΔE <= 0,10 %. Órbitas: aprobado si |a³/T² - M| / M <= 0,50 % y |ΔL/L₀| <= 0,01 %.',
    campo5ContrasteNotas:
      '53/54 × 10 ≈ 9,8148 m/s² queda acotado como puente de Nivel 3 dependiente del estándar SI; la invarianza real se audita cambiando m ↔ ft ↔ km sobre M_rel / R_rel².',
  },
  {
    id: 'lab_thermo_einstein',
    code: 'LAB-02',
    title: 'Termodinámica Discreta: Grafito, Diamante y Corindón',
    domain: 'Termodinámica Cristalina · NIST',
    level: 'Nivel 2.3 · Verificado',
    status: 'aprobada',
    isBuiltin: true,
    campo1Instrumento:
      'Temperatura T en Kelvin (100–1200 K), capacidad calorífica molar en J/(mol·K) y referencias experimentales oficiales NIST SRM 720 (Corindón, 17 pts), NIST-JANAF (Grafito, 15 pts) y CODATA (Diamante, 298,15 K).',
    campo2EspejoIda:
      'Razón adimensional x = θ / T en punto fijo Q16 (16 bits fraccionales) mapeada al índice entero idx = x >> 9 sobre un dominio x ∈ [0, 15,5].',
    campo3ReglaDiscreta:
      'LUT fija de 3972 bytes (993 × 2 B base + 993 × 2 B pendiente), evaluación O(1) sin ramificaciones ni exp() en ruta caliente; 2 umbrales anisótropos en grafito (2/3 θ_p = 1710 K + 1/3 θ_z = 480 K).',
    campo4CriterioFallo:
      'Conforme si el error RMS frente a NIST es <= 5,0 % y el error máximo de truncamiento de F(x) es <= 5,0×10⁻⁴. Grafito con 1 umbral isótropo (RMS > 25 %) queda refutado.',
    campo5ContrasteNotas:
      'Nivel 2.3 verificado en silicio con θ, θ_p y θ_z calibrados a la red. Queda separado de la hipótesis abierta de Nivel 3 (Eje 6); curva completa de diamante y germanio pendiente.',
  },
  {
    id: 'lab_collider_126',
    code: 'LAB-03',
    title: 'Colisionador 126 (v2): Bus Neutrónico y Cierre DNS',
    domain: 'Física Nuclear · Nivel 1 + Nivel 3',
    level: 'Nivel 3 · Hipótesis',
    status: 'en_prueba',
    isBuiltin: true,
    campo1Instrumento:
      'Cargas Z₁, Z₂ y neutrones N₁, N₂ en registros binarios de 7–9 bits; masas A; energías en MeV; longitudes en fm; σ_ER en pb; T₁/₂^α en s y ms.',
    campo2EspejoIda:
      'Nivel 1: Axiomas 1–3, Z₁ & Z₂ = 0, N₁ & N₂ = 58, mod 7, ÷ 8, mod 9. Nivel 3: funcional LDM + Strutinsky (+247,80 MeV), barrera Bass, DNS (P_CN) y Viola-Seaborg.',
    campo3ReglaDiscreta:
      'Ortogonalidad de carga Z (82 & 44 = 0, XOR = 126) + cohesión total de bus neutrónico (126 & 58 = 58) acoplados al formalismo DNS (σ_ER = σ_cap · P_CN · P_surv).',
    campo4CriterioFallo:
      'Rechazo en Paso 1 si Z₁ & Z₂ ≠ 0; Paso 2 si E_c.m. < V_B o E* < 0 (252 MeV); Paso 7: ausencia de eventos en 60,4 pb (0,0604 nb) a E_lab ≈ 593,5 MeV señala atenuación adicional 10⁻³ en P_surv(4n).',
    campo5ContrasteNotas:
      'Cierre Lectura A (errata 10³ nb/pb corregida): E* = +45,75 MeV (4n), P_CN = 1,12×10⁻⁵, σ_ER = 0,0604 nb (60,4 pb) y T₁/₂^α ≈ 331 s como predicción determinista por geometría y enfriamiento secuencial.',
  },
  {
    id: 'lab_fhp_poiseuille',
    code: 'LAB-04',
    title: 'Fluidos Reticulares FHP-I (Poiseuille)',
    domain: 'Hidrodinámica Discreta',
    level: 'Nivel 2 · Verificado',
    status: 'aprobada',
    isBuiltin: true,
    linkedTab: 'fhp_fluid',
    campo1Instrumento:
      'Canal reticular hexagonal discreto con partículas de velocidad unitaria, frontera no-slip y gradiente de presión controlado.',
    campo2EspejoIda:
      'Densidad local de ocupación por nodo (6 direcciones) y conteo entero de momento sin introducir la ecuación de Navier-Stokes.',
    campo3ReglaDiscreta:
      'Por defecto: FHP-I Clásico (5/64, +60° fijo) con forzado modular 100 % determinista (0 rng) y evacuación expansiva con guarda ≤ 6 × nodos fluidos (Δ = 0). Modo comparativo: FHP Extendido (20/64, ±60° + espectador).',
    campo4CriterioFallo:
      'Aprobado si Δ = 0 en todas las transiciones/pincel, 0 llamadas rng en modo Determinista, LUT 64/64 exacta y convergencia Poiseuille (R² = 0,988–0,996 en 320×64).',
    campo5ContrasteNotas:
      'Nivel 2 verificado con suite de transiciones y controles negativos CN1–CN3 tipo LAB-05. Conserva FHP-I Clásico como predeterminado y compara viscosidad, ruido y asimetría transversal frente a FHP Extendido 20/64.',
  },
  {
    id: 'lab_lc_tank_delta0',
    code: 'LAB-05',
    title: 'Conservación Δ = 0: Kirchhoff DC/CO₂ y Tanque L-C',
    domain: 'Circuitos DC / CO₂ (5A) · Fase 420 (5B)',
    level: 'Nivel 2 (5A) · Nivel 3 (5B)',
    status: 'en_prueba',
    isBuiltin: true,
    campo1Instrumento:
      '5A (Nivel 2): R (kΩ), V (V), I (mA) y gas CO₂ NIST en P (Pa), V (m³), T (K). 5B (Nivel 3): carga entera (0…63), ticks discretos y escalas 1A (432 B) / 1B (3888 B).',
    campo2EspejoIda:
      '5A: V en int32 Q20, g en uint16 Q16 (∑g <= 32768), SWAP por rama y Triángulo de Ohm en CO₂. 5B: filas F1–F5/F8–F12 como L, Canal Neutro F6–F7 como C y cierre lcm(20, 21) = 420.',
    campo3ReglaDiscreta:
      '5A: transferencia antisimétrica SWAP (Q_tot invariante en int64), I2 (40 B) === I3 (108 B, 50 B útiles), C9 y Celda 0 inertes. 5B: respiro 54 → 55 → 56 con guarda F7 = 0x00.',
    campo4CriterioFallo:
      '5A: fallo si error > 1 % en A1–A3/A5, deriva de Q_tot (A4), no convergencia en T_max o I2 !== I3. 5B: fallo si máx |Δ| ≠ 0, F7 ≠ 0x00, cierre ≠ (0,0) en 420 o falla CN1–CN5.',
    campo5ContrasteNotas:
      'Separación epistémica estricta: 5A alcanza Nivel 2 (● Aprobada) frente a LU exacto y NIST (0,00 Pa); 5B permanece en Nivel 3 (▲ En prueba) sin contraste contra oscilador continuo.',
  },
];

function loadCustomLabs(): HypothesisBridgeRecord[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY_HYPOTHESIS_LABS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is HypothesisBridgeRecord =>
        item && typeof item.id === 'string' && typeof item.title === 'string' && !item.isBuiltin
    );
  } catch {
    return [];
  }
}

function saveCustomLabs(customLabs: HypothesisBridgeRecord[]): void {
  try {
    localStorage.setItem(STORAGE_KEY_HYPOTHESIS_LABS, JSON.stringify(customLabs));
  } catch {
    // Entorno sin almacenamiento local disponible
  }
}

function statusMeta(status: HypothesisStatus): { label: string; textClass: string; glyph: string } {
  switch (status) {
    case 'aprobada':
      return { label: 'Aprobada', textClass: 'text-[#52D19C]', glyph: '●' };
    case 'en_prueba':
      return { label: 'En prueba', textClass: 'text-[#DFAA5B]', glyph: '▲' };
    case 'refutada':
      return { label: 'Refutada', textClass: 'text-[#F27474]', glyph: '✖' };
    default:
      return { label: 'Pendiente', textClass: 'text-slate-400', glyph: '○' };
  }
}

interface LaboratoriosHipotesisViewProps {
  onNavigateTab?: (tab: NavTab) => void;
}

export const LaboratoriosHipotesisView: React.FC<LaboratoriosHipotesisViewProps> = ({
  onNavigateTab,
}) => {
  /* ---- Menú de Laboratorios de Hipótesis ---- */
  const [customLabs, setCustomLabs] = useState<HypothesisBridgeRecord[]>(() => loadCustomLabs());
  const allLabs = useMemo(() => [...BUILTIN_HYPOTHESIS_LABS, ...customLabs], [customLabs]);
  const [selectedLabId, setSelectedLabId] = useState<string>('lab_lc_tank_delta0');
  const [isCreatingLab, setIsCreatingLab] = useState<boolean>(false);
  const [editingCustomLabId, setEditingCustomLabId] = useState<string | null>(null);

  const [draftForm, setDraftForm] = useState({
    code: 'LAB-06',
    title: '',
    domain: '',
    status: 'pendiente' as HypothesisStatus,
    campo1Instrumento: '',
    campo2EspejoIda: '',
    campo3ReglaDiscreta: '',
    campo4CriterioFallo: '',
    campo5ContrasteNotas: '',
  });

  const selectedLab =
    allLabs.find((lab) => lab.id === selectedLabId) ?? BUILTIN_HYPOTHESIS_LABS[0];

  /* ---- Sub-pestaña interna del Lab 01 (Gravedad y Órbitas) ---- */
  const [lab01Tab, setLab01Tab] = useState<'caida' | 'orbitas' | 'protocolo'>('caida');

  /* ---- Estado Módulo 1: Caída Libre ---- */
  const [planetId, setPlanetId] = useState<PlanetId>('earth');
  const [unit, setUnit] = useState<UnitStandardId>('m');
  const [heightMeters, setHeightMeters] = useState<number>(120);
  const [cellScaleMeters, setCellScaleMeters] = useState<0.3 | 1.0>(0.3);
  const [useRapidRotation, setUseRapidRotation] = useState<boolean>(false);
  const [dropSpeed, setDropSpeed] = useState<number>(1);
  const [dropChartMode, setDropChartMode] = useState<DropChartMode>('y');
  const [dropRunning, setDropRunning] = useState<boolean>(false);
  const [showDropCode, setShowDropCode] = useState<boolean>(false);

  const [dropState, setDropState] = useState<DropContainerState>(() =>
    createInitialDropState('earth', 120, false, 0.3)
  );
  const dropRunningRef = useRef<boolean>(false);
  dropRunningRef.current = dropRunning;
  const dropSpeedRef = useRef<number>(1);
  dropSpeedRef.current = dropSpeed;

  /* ---- Estado Módulo 2: Órbitas por Impedancia ---- */
  const [orbitPreset, setOrbitPreset] = useState<OrbitPresetId>('earth');
  const [orbitRadiusAU, setOrbitRadiusAU] = useState<number>(1.0);
  const [orbitMassSun, setOrbitMassSun] = useState<number>(1.0);
  const [orbitKv, setOrbitKv] = useState<number>(1.0);
  const [orbitToll, setOrbitToll] = useState<boolean>(true);
  const [orbitSpeed, setOrbitSpeed] = useState<number>(1);
  const [orbitRunning, setOrbitRunning] = useState<boolean>(true);
  const [showOrbitCode, setShowOrbitCode] = useState<boolean>(false);

  const [orbitState, setOrbitState] = useState<OrbitSimState>(() =>
    createInitialOrbitState(1.0, 1.0, 1.0)
  );
  const orbitRunningRef = useRef<boolean>(true);
  orbitRunningRef.current = orbitRunning;
  const orbitSpeedRef = useRef<number>(1);
  orbitSpeedRef.current = orbitSpeed;

  const [resetArmed, setResetArmed] = useState<boolean>(false);

  /* ---- Autoverificación determinista de los motores (Gravedad 5 + Termo 5 + Colisionador 5 + LAB-04 5 + LAB-05 6 = 26) ---- */
  const auditSuiteResults = useMemo(() => runGravityLabAuditSuite(), []);
  const auditPassedCount = auditSuiteResults.filter((c) => c.pass).length;
  const thermoAuditResults = useMemo(() => runThermoEinsteinAuditSuite(), []);
  const thermoAuditPassedCount = thermoAuditResults.filter((c) => c.pass).length;
  const colliderAuditResults = useMemo(() => runCollider126AuditSuite(), []);
  const colliderAuditPassedCount = colliderAuditResults.filter((c) => c.pass).length;
  const lab04AuditReport = useMemo(() => runLab04FhpAuditSuite(), []);
  const lab04AuditPassedCount = lab04AuditReport.checks.filter((c) => c.pass).length;
  const lab05AuditResults = useMemo(() => runLab05AuditSuite(), []);
  const lab05AuditPassedCount = lab05AuditResults.filter((c) => c.pass).length;
  const totalMotorChecks =
    auditSuiteResults.length +
    thermoAuditResults.length +
    colliderAuditResults.length +
    lab04AuditReport.checks.length +
    lab05AuditResults.length;
  const totalMotorPassed =
    auditPassedCount +
    thermoAuditPassedCount +
    colliderAuditPassedCount +
    lab04AuditPassedCount +
    lab05AuditPassedCount;

  /* ---- Reiniciar simulación de caída al cambiar parámetros físicos ---- */
  const rebuildDrop = (
    nextPlanet: PlanetId,
    nextHeightM: number,
    nextRapidRot: boolean,
    nextCellScale: 0.3 | 1.0
  ) => {
    setDropRunning(false);
    setDropState(createInitialDropState(nextPlanet, nextHeightM, nextRapidRot, nextCellScale));
  };

  /* ---- Loop de animación Módulo 1 (60 ticks/s discretos) ---- */
  useEffect(() => {
    if (!dropRunning) return;
    let rafId = 0;
    let lastNow = performance.now();
    let acc = 0;

    const frame = (now: number) => {
      if (!dropRunningRef.current) return;
      const elapsed = Math.min(0.05, (now - lastNow) / 1000) * dropSpeedRef.current;
      lastNow = now;
      acc += elapsed;

      const ticksToRun = Math.floor(acc / DROP_DT_SEC);
      if (ticksToRun > 0) {
        acc -= ticksToRun * DROP_DT_SEC;
        setDropState((prev) => {
          let cur = prev;
          for (let i = 0; i < ticksToRun && !cur.finished; i++) {
            cur = stepDropContainerDiscrete(cur);
          }
          if (cur.finished) {
            setDropRunning(false);
          }
          return cur;
        });
      }
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [dropRunning]);

  /* ---- Loop de animación Módulo 2 (Velocity-Verlet continuo cuando Lab 01 · Órbitas está activo) ---- */
  useEffect(() => {
    if (selectedLabId !== 'lab_gravity_orbits' || lab01Tab !== 'orbitas' || !orbitRunning) return;
    let rafId = 0;
    let lastNow = performance.now();

    const frame = (now: number) => {
      if (!orbitRunningRef.current) return;
      const dtReal = Math.min(0.05, (now - lastNow) / 1000);
      lastNow = now;
      const simAdvance = dtReal * 0.28 * orbitSpeedRef.current;
      const subSteps = Math.max(1, Math.min(18, Math.round(simAdvance / ORBIT_DT_YEARS)));
      setOrbitState((prev) => advanceOrbitState(prev, subSteps));
      rafId = requestAnimationFrame(frame);
    };

    rafId = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(rafId);
  }, [selectedLabId, lab01Tab, orbitRunning]);

  /* ---- Derivados Módulo 1 ---- */
  const unitSpec = UNIT_STANDARDS[unit];
  const mapping = useMemo(
    () => computePlanetMirrorMapping(planetId, useRapidRotation),
    [planetId, useRapidRotation]
  );
  const dropAudit = useMemo(() => evaluateDropAuditStats(dropState), [dropState]);
  const cellRegister = useMemo(() => inspectDropCellRegister(dropState), [dropState]);
  const lastDropSample = dropState.history[dropState.history.length - 1];

  const marsRefMapping = useMemo(() => computePlanetMirrorMapping('mars', false), []);
  const earthRefMapping = useMemo(() => computePlanetMirrorMapping('earth', false), []);
  const marsEarthInvariant = marsRefMapping.phiEffective / earthRefMapping.phiEffective;

  const gLuctInUnit = mapping.gLuctSI / unitSpec.toMeters;
  const gNasaInUnit = mapping.gNasaSI / unitSpec.toMeters;
  const gDec = unit === 'km' ? 6 : 4;
  const posDec = unit === 'km' ? 4 : unit === 'ft' ? 1 : 2;
  const heightInUnit = heightMeters / unitSpec.toMeters;
  const expectedImpactSec = Math.sqrt((2 * heightMeters) / mapping.gLuctSI);
  const expectedFinalVelInUnit = (mapping.gLuctSI * expectedImpactSec) / unitSpec.toMeters;

  /* ---- Derivados Módulo 2 ---- */
  const orbitRegime = useMemo(
    () => evaluateOrbitRegime(orbitState, orbitToll),
    [orbitState, orbitToll]
  );

  /* ---- Acciones Módulo 1 ---- */
  const handleSelectPlanet = (nextId: PlanetId) => {
    setPlanetId(nextId);
    rebuildDrop(nextId, heightMeters, useRapidRotation, cellScaleMeters);
  };

  const handleHeightInUnitChange = (raw: string) => {
    const num = parseFloat(raw);
    if (Number.isNaN(num) || num <= 0) return;
    const clampedM = Math.min(50000, Math.max(0.5, num * unitSpec.toMeters));
    setHeightMeters(clampedM);
    rebuildDrop(planetId, clampedM, useRapidRotation, cellScaleMeters);
  };

  const handleToggleRapidRot = () => {
    const next = !useRapidRotation;
    setUseRapidRotation(next);
    rebuildDrop(planetId, heightMeters, next, cellScaleMeters);
  };

  const handleCellScaleChange = (nextScale: 0.3 | 1.0) => {
    setCellScaleMeters(nextScale);
    rebuildDrop(planetId, heightMeters, useRapidRotation, nextScale);
  };

  const handleToggleDropPlay = () => {
    if (dropState.finished) {
      setDropState(createInitialDropState(planetId, heightMeters, useRapidRotation, cellScaleMeters));
      setDropRunning(true);
      return;
    }
    setDropRunning((r) => !r);
  };

  const handleCycleDropSpeed = () => {
    const list = [1, 0.5, 2];
    setDropSpeed(list[(list.indexOf(dropSpeed) + 1) % list.length]);
  };

  /* ---- Acciones Módulo 2 ---- */
  const rebuildOrbit = (r: number, m: number, kv: number) => {
    setOrbitState(createInitialOrbitState(r, m, kv));
  };

  const handleLoadOrbitPreset = (presetId: Exclude<OrbitPresetId, 'custom'>) => {
    const p = ORBIT_PRESETS.find((x) => x.id === presetId);
    if (!p) return;
    setOrbitPreset(presetId);
    setOrbitRadiusAU(p.radiusAU);
    setOrbitMassSun(p.massSun);
    setOrbitKv(p.kv);
    rebuildOrbit(p.radiusAU, p.massSun, p.kv);
  };

  const handleOrbitRadiusChange = (raw: string) => {
    const v = parseFloat(raw);
    if (Number.isNaN(v) || v < 0.2) return;
    const clamped = Math.min(6.0, Math.max(0.2, v));
    setOrbitPreset('custom');
    setOrbitRadiusAU(clamped);
    rebuildOrbit(clamped, orbitMassSun, orbitKv);
  };

  const handleOrbitMassChange = (raw: string) => {
    const v = parseFloat(raw);
    if (Number.isNaN(v) || v < 0.1) return;
    const clamped = Math.min(10.0, Math.max(0.1, v));
    setOrbitPreset('custom');
    setOrbitMassSun(clamped);
    rebuildOrbit(orbitRadiusAU, clamped, orbitKv);
  };

  const handleOrbitKvChange = (raw: string) => {
    const v = parseFloat(raw);
    if (Number.isNaN(v) || v < 0.05) return;
    const clamped = Math.min(2.5, Math.max(0.05, v));
    setOrbitPreset('custom');
    setOrbitKv(clamped);
    rebuildOrbit(orbitRadiusAU, orbitMassSun, clamped);
  };

  const handleSnapImpedance = () => {
    setOrbitPreset('custom');
    setOrbitKv(1.0);
    rebuildOrbit(orbitRadiusAU, orbitMassSun, 1.0);
  };

  const handleCycleOrbitSpeed = () => {
    const list = [1, 2, 0.5];
    setOrbitSpeed(list[(list.indexOf(orbitSpeed) + 1) % list.length]);
  };

  const handleResetAll = () => {
    if (!resetArmed) {
      setResetArmed(true);
      setTimeout(() => setResetArmed(false), 3200);
      return;
    }
    setResetArmed(false);
    setPlanetId('earth');
    setUnit('m');
    setHeightMeters(120);
    setCellScaleMeters(0.3);
    setUseRapidRotation(false);
    setDropSpeed(1);
    setDropRunning(false);
    setDropState(createInitialDropState('earth', 120, false, 0.3));

    setOrbitPreset('earth');
    setOrbitRadiusAU(1.0);
    setOrbitMassSun(1.0);
    setOrbitKv(1.0);
    setOrbitToll(true);
    setOrbitSpeed(1);
    setOrbitRunning(true);
    setOrbitState(createInitialOrbitState(1.0, 1.0, 1.0));
  };

  /* ---- Exportar CSV (Módulo 1 o Módulo 2) ---- */
  const handleExportCsv = () => {
    let csv = '';
    let filename = '';
    if (lab01Tab === 'orbitas') {
      const lines = [
        '# AUDITORIA_LUCT_NIVEL_3_ORBITAS',
        `# R0_UA: ${orbitRadiusAU.toFixed(3)} | M_Msol: ${orbitMassSun.toFixed(3)} | k_v: ${orbitKv.toFixed(4)} | Regimen: ${orbitRegime.label}`,
        `# T_emergente_a: ${orbitState.measuredPeriod?.toFixed(5) ?? 'pendiente'} | a3_T2: ${orbitRegime.keplerRatioR3T2?.toFixed(5) ?? 'N/A'} | dL_max_pct: ${orbitState.maxAngularMomentumDriftPct.toFixed(6)}`,
        't_anos,r_UA,Z_impedancia',
      ];
      for (const pt of orbitState.series) {
        lines.push(`${pt.t.toFixed(4)},${pt.r.toFixed(5)},${pt.zRatio.toFixed(5)}`);
      }
      csv = lines.join('\n');
      filename = `luct_orbitas_R${orbitRadiusAU.toFixed(2)}_M${orbitMassSun.toFixed(2)}.csv`;
    } else {
      const lines = [
        '# AUDITORIA_LUCT_NIVEL_3_CAIDA_LIBRE',
        `# Cuerpo: ${mapping.planet.name} | Unidad: ${unit} | EscalaCelda_m: ${cellScaleMeters} | RotacionRapida: ${useRapidRotation}`,
        `# Phi_cuerpo: ${mapping.phiEffective.toFixed(8)} | g_LUCT_SI: ${mapping.gLuctSI.toFixed(6)} | g_NASA_SI: ${mapping.gNasaSI.toFixed(6)} | R2: ${dropAudit.r2.toFixed(6)} | dE_max_pct: ${dropAudit.maxEnergyDriftPct.toFixed(5)}`,
        'tick,t_s,y_LUCT_m,y_NASA_m,v_LUCT_ms,v_NASA_ms,Epot_Jkg,Ekin_Jkg,deriva_E_pct',
      ];
      for (const pt of dropState.history) {
        lines.push(
          `${pt.tick},${pt.tSec.toFixed(4)},${pt.yLuctMeters.toFixed(5)},${pt.yClassMeters.toFixed(5)},${pt.vLuctMps.toFixed(4)},${pt.vClassMps.toFixed(4)},${pt.ePotSpec.toFixed(3)},${pt.eKinSpec.toFixed(3)},${pt.energyDriftPct.toFixed(5)}`
        );
      }
      csv = lines.join('\n');
      filename = `luct_caida_${planetId}_${unit}.csv`;
    }

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  /* ---- Gestión del Menú Extensible de Hipótesis ---- */
  const openCreateLabForm = () => {
    const nextNum = allLabs.length + 1;
    setEditingCustomLabId(null);
    setDraftForm({
      code: `LAB-${String(nextNum).padStart(2, '0')}`,
      title: '',
      domain: '',
      status: 'pendiente',
      campo1Instrumento: '',
      campo2EspejoIda: '',
      campo3ReglaDiscreta: '',
      campo4CriterioFallo: '',
      campo5ContrasteNotas: '',
    });
    setIsCreatingLab(true);
  };

  const openEditCustomLab = (lab: HypothesisBridgeRecord) => {
    if (lab.isBuiltin) return;
    setEditingCustomLabId(lab.id);
    setDraftForm({
      code: lab.code,
      title: lab.title,
      domain: lab.domain,
      status: lab.status,
      campo1Instrumento: lab.campo1Instrumento,
      campo2EspejoIda: lab.campo2EspejoIda,
      campo3ReglaDiscreta: lab.campo3ReglaDiscreta,
      campo4CriterioFallo: lab.campo4CriterioFallo,
      campo5ContrasteNotas: lab.campo5ContrasteNotas,
    });
    setIsCreatingLab(true);
  };

  const handleSaveCustomLab = (e: React.FormEvent) => {
    e.preventDefault();
    const titleTrim = draftForm.title.trim();
    if (!titleTrim) return;

    if (editingCustomLabId) {
      const updated = customLabs.map((item) =>
        item.id === editingCustomLabId
          ? {
              ...item,
              code: draftForm.code.trim() || item.code,
              title: titleTrim,
              domain: draftForm.domain.trim() || 'Física / Geometría LUCT',
              status: draftForm.status,
              campo1Instrumento: draftForm.campo1Instrumento.trim() || 'Por definir.',
              campo2EspejoIda: draftForm.campo2EspejoIda.trim() || 'Por definir.',
              campo3ReglaDiscreta: draftForm.campo3ReglaDiscreta.trim() || 'Por definir.',
              campo4CriterioFallo: draftForm.campo4CriterioFallo.trim() || 'Por definir.',
              campo5ContrasteNotas: draftForm.campo5ContrasteNotas.trim() || 'Sin notas aún.',
            }
          : item
      );
      setCustomLabs(updated);
      saveCustomLabs(updated);
      setSelectedLabId(editingCustomLabId);
    } else {
      const newId = `lab_custom_${Date.now()}`;
      const record: HypothesisBridgeRecord = {
        id: newId,
        code: draftForm.code.trim() || `LAB-${String(allLabs.length + 1).padStart(2, '0')}`,
        title: titleTrim,
        domain: draftForm.domain.trim() || 'Física / Geometría LUCT',
        level: 'Nivel 3 · Hipótesis',
        status: draftForm.status,
        isBuiltin: false,
        campo1Instrumento: draftForm.campo1Instrumento.trim() || 'Escala de celda y reloj discreto Δt por calibrar.',
        campo2EspejoIda: draftForm.campo2EspejoIda.trim() || 'Razón adimensional de entrada al contenedor.',
        campo3ReglaDiscreta: draftForm.campo3ReglaDiscreta.trim() || 'Evolución entera sin atajo analítico (Δ = 0).',
        campo4CriterioFallo: draftForm.campo4CriterioFallo.trim() || 'Aprobado si R² >= 0,99 frente a referencia empírica.',
        campo5ContrasteNotas: draftForm.campo5ContrasteNotas.trim() || 'Pendiente de primera corrida experimental.',
      };
      const next = [...customLabs, record];
      setCustomLabs(next);
      saveCustomLabs(next);
      setSelectedLabId(newId);
    }

    setIsCreatingLab(false);
    setEditingCustomLabId(null);
  };

  const handleDeleteCustomLab = (id: string) => {
    const next = customLabs.filter((l) => l.id !== id);
    setCustomLabs(next);
    saveCustomLabs(next);
    if (selectedLabId === id) {
      setSelectedLabId('lab_gravity_orbits');
    }
  };

  const handleUpdateCustomStatus = (id: string, nextStatus: HypothesisStatus) => {
    const next = customLabs.map((l) => (l.id === id ? { ...l, status: nextStatus } : l));
    setCustomLabs(next);
    saveCustomLabs(next);
  };

  const handleExportHypothesisRegistryJson = () => {
    const blob = new Blob([JSON.stringify(allLabs, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'luct_laboratorios_hipotesis_nivel3.json';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="w-full text-[#F2ECE1] space-y-6">
      {/* Encabezado Principal del Centro de Laboratorios de Hipótesis */}
      <section className="bg-[#0A101D] border border-[#21304D] rounded-md p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 text-xs font-mono text-[#9BA8BF] pb-4 border-b border-[#21304D]">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[#DFAA5B]">Laboratorios de Hipótesis · Nivel 3</span>
            <span aria-hidden="true">·</span>
            <span>Espejo Métrico Bidireccional</span>
            <span aria-hidden="true">·</span>
            <span>Base técnica verificada separada del marco en contraste</span>
          </div>
          <div className="flex items-center gap-3 tabular-nums">
            <span>{allLabs.length} laboratorios registrados</span>
            <span aria-hidden="true">·</span>
            <span className={totalMotorPassed === totalMotorChecks ? 'text-[#52D19C]' : 'text-[#F27474]'}>
              Autopruebas motor: {totalMotorPassed}/{totalMotorChecks}
            </span>
          </div>
        </div>

        <div className="pt-5 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
          <div className="max-w-3xl">
            <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-[#F2ECE1] [text-wrap:balance]">
              Banco de Pruebas de Hipótesis LUCT y Geometría Gravitacional
            </h1>
            <p className="mt-2 text-sm text-[#9BA8BF] leading-relaxed">
              Cada laboratorio sigue el protocolo de Espejo Métrico en cuatro etapas: entrada en unidades humanas, mapeo a razones adimensionales del contenedor, ejecución discreta sin programar la ecuación final y retorno a unidades del observador para medir convergencia o falsación.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={openCreateLabForm}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded bg-[#DFAA5B] hover:bg-[#E9BC74] text-[#0A101D] text-xs font-mono font-semibold transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-4 h-4" />
              <span>Nueva hipótesis</span>
            </button>
            <button
              type="button"
              onClick={handleExportHypothesisRegistryJson}
              className="inline-flex items-center gap-1.5 min-h-[40px] px-3.5 py-2 rounded border border-[#384D73] hover:bg-[#17243C] text-[#F2ECE1] text-xs font-mono transition-colors cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar fichas JSON</span>
            </button>
          </div>
        </div>
      </section>

      {/* Layout Asimétrico: Menú Lateral de Laboratorios + Área Activa */}
      <div className="grid grid-cols-1 xl:grid-cols-[290px_minmax(0,1fr)] gap-6 items-start">
        {/* MENÚ DE LABORATORIOS DE HIPÓTESIS */}
        <aside
          aria-label="Menú de laboratorios de hipótesis"
          className="bg-[#0E1626] border border-[#21304D] rounded-md p-4 space-y-4 xl:sticky xl:top-24"
        >
          <div className="flex items-center justify-between border-b border-[#21304D] pb-3">
            <div>
              <h2 className="text-sm font-semibold text-[#F2ECE1]">Menú de Laboratorios</h2>
              <p className="text-xs text-[#9BA8BF]">Ficha de Puente de 5 campos</p>
            </div>
            <button
              type="button"
              onClick={openCreateLabForm}
              className="min-h-[34px] px-2.5 py-1 rounded border border-[#384D73] hover:bg-[#17243C] text-[#DFAA5B] text-xs font-mono cursor-pointer whitespace-nowrap"
              title="Agregar un nuevo laboratorio de hipótesis"
            >
              + Agregar
            </button>
          </div>

          <nav className="space-y-1.5">
            {allLabs.map((lab) => {
              const active = !isCreatingLab && selectedLabId === lab.id;
              const st = statusMeta(lab.status);
              return (
                <button
                  key={lab.id}
                  type="button"
                  onClick={() => {
                    setIsCreatingLab(false);
                    setEditingCustomLabId(null);
                    setSelectedLabId(lab.id);
                  }}
                  className={`w-full text-left p-3 rounded border transition-colors cursor-pointer ${
                    active
                      ? 'bg-[#17243C] border-[#DFAA5B] text-[#F2ECE1]'
                      : 'bg-[#0A101D] border-[#21304D] text-[#CBD5E1] hover:bg-[#111B2E] hover:border-[#384D73]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 text-[11px] font-mono">
                    <span className={active ? 'text-[#DFAA5B]' : 'text-[#7CC4E8]'}>{lab.code}</span>
                    <span className={st.textClass}>
                      {st.glyph} {st.label}
                    </span>
                  </div>
                  <div className="mt-1 text-sm font-medium leading-snug">{lab.title}</div>
                  <div className="mt-1 text-[11px] text-[#9BA8BF] truncate">
                    {lab.level} · {lab.domain}
                  </div>
                </button>
              );
            })}
          </nav>

          <div className="pt-3 border-t border-[#21304D] text-xs text-[#9BA8BF] space-y-2">
            <div className="font-mono text-[11px] text-[#7CC4E8]">Separación de niveles</div>
            <p className="leading-relaxed">
              El kernel discreto (Nivel 1–2) permanece separado como base técnica verificada. Los módulos de este menú corren como hipótesis contrastables (Nivel 3).
            </p>
          </div>
        </aside>

        {/* CONTENIDO DEL LABORATORIO SELECCIONADO O FORMULARIO DE NUEVA HIPÓTESIS */}
        <div className="min-w-0 space-y-6">
          {isCreatingLab ? (
            <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-6">
              <div className="flex items-center justify-between pb-4 border-b border-[#21304D]">
                <div>
                  <h2 className="text-lg font-semibold text-[#F2ECE1]">
                    {editingCustomLabId
                      ? 'Editar Ficha de Laboratorio de Hipótesis'
                      : 'Registrar Nuevo Laboratorio de Hipótesis (Ficha de Puente)'}
                  </h2>
                  <p className="text-xs text-[#9BA8BF] mt-0.5">
                    Declara el estándar de entrada, el mapeo adimensional y el criterio de fallo antes de iniciar pruebas.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setIsCreatingLab(false);
                    setEditingCustomLabId(null);
                  }}
                  className="min-h-[38px] px-3 py-1.5 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#CBD5E1] cursor-pointer inline-flex items-center gap-1"
                >
                  <X className="w-3.5 h-3.5" />
                  <span>Cancelar</span>
                </button>
              </div>

              <form onSubmit={handleSaveCustomLab} className="mt-5 space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <div>
                    <label className="block text-xs font-mono text-[#9BA8BF] mb-1">Código</label>
                    <input
                      type="text"
                      value={draftForm.code}
                      onChange={(e) => setDraftForm({ ...draftForm, code: e.target.value })}
                      className="w-full min-h-[42px] px-3 rounded bg-[#0A101D] border border-[#384D73] text-sm font-mono text-[#F2ECE1]"
                      placeholder="LAB-04"
                      required
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="block text-xs font-mono text-[#9BA8BF] mb-1">
                      Nombre del laboratorio / hipótesis
                    </label>
                    <input
                      type="text"
                      value={draftForm.title}
                      onChange={(e) => setDraftForm({ ...draftForm, title: e.target.value })}
                      className="w-full min-h-[42px] px-3 rounded bg-[#0A101D] border border-[#384D73] text-sm text-[#F2ECE1]"
                      placeholder="Ej. Propagación acústica en retícula 108B"
                      required
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-mono text-[#9BA8BF] mb-1">Dominio físico</label>
                    <input
                      type="text"
                      value={draftForm.domain}
                      onChange={(e) => setDraftForm({ ...draftForm, domain: e.target.value })}
                      className="w-full min-h-[42px] px-3 rounded bg-[#0A101D] border border-[#384D73] text-sm text-[#F2ECE1]"
                      placeholder="Ej. Electromagnetismo, Acústica, Termodinámica"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-[#9BA8BF] mb-1">Estado inicial</label>
                    <select
                      value={draftForm.status}
                      onChange={(e) =>
                        setDraftForm({ ...draftForm, status: e.target.value as HypothesisStatus })
                      }
                      className="w-full min-h-[42px] px-3 rounded bg-[#0A101D] border border-[#384D73] text-sm font-mono text-[#F2ECE1]"
                    >
                      <option value="pendiente">Pendiente</option>
                      <option value="en_prueba">En prueba</option>
                      <option value="aprobada">Aprobada</option>
                      <option value="refutada">Refutada</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <label className="block text-xs font-mono text-[#DFAA5B] mb-1">
                      Campo 1 · Estándar del instrumento (unidades humanas y escala)
                    </label>
                    <textarea
                      rows={2}
                      value={draftForm.campo1Instrumento}
                      onChange={(e) =>
                        setDraftForm({ ...draftForm, campo1Instrumento: e.target.value })
                      }
                      className="w-full p-3 rounded bg-[#0A101D] border border-[#384D73] text-sm text-[#F2ECE1]"
                      placeholder="Ej. 1 celda = 0,30 m; 1 tick = 1/60 s; datos medidos de entrada..."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-[#DFAA5B] mb-1">
                      Campo 2 · Espejo de ida (razón adimensional del contenedor)
                    </label>
                    <textarea
                      rows={2}
                      value={draftForm.campo2EspejoIda}
                      onChange={(e) =>
                        setDraftForm({ ...draftForm, campo2EspejoIda: e.target.value })
                      }
                      className="w-full p-3 rounded bg-[#0A101D] border border-[#384D73] text-sm text-[#F2ECE1]"
                      placeholder="Ej. Cómo se eliminan metros/segundos para pasar razones puras al contenedor..."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-[#DFAA5B] mb-1">
                      Campo 3 · Regla discreta del motor (sin atajo analítico)
                    </label>
                    <textarea
                      rows={2}
                      value={draftForm.campo3ReglaDiscreta}
                      onChange={(e) =>
                        setDraftForm({ ...draftForm, campo3ReglaDiscreta: e.target.value })
                      }
                      className="w-full p-3 rounded bg-[#0A101D] border border-[#384D73] text-sm text-[#F2ECE1]"
                      placeholder="Ej. Intercambio de pulsos conservando Δ = 0 y reloj modular..."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-[#7CC4E8] mb-1">
                      Campo 4 · Criterio de fallo / falsación declarado antes de correr
                    </label>
                    <textarea
                      rows={2}
                      value={draftForm.campo4CriterioFallo}
                      onChange={(e) =>
                        setDraftForm({ ...draftForm, campo4CriterioFallo: e.target.value })
                      }
                      className="w-full p-3 rounded bg-[#0A101D] border border-[#384D73] text-sm text-[#F2ECE1]"
                      placeholder="Ej. Aprobado si R² >= 0,99 y error <= 1,00 % frente a curva medida..."
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-mono text-[#9BA8BF] mb-1">
                      Campo 5 · Notas de contraste y límites declarados
                    </label>
                    <textarea
                      rows={2}
                      value={draftForm.campo5ContrasteNotas}
                      onChange={(e) =>
                        setDraftForm({ ...draftForm, campo5ContrasteNotas: e.target.value })
                      }
                      className="w-full p-3 rounded bg-[#0A101D] border border-[#384D73] text-sm text-[#F2ECE1]"
                      placeholder="Observaciones experimentales, fuentes de referencia y límites..."
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => {
                      setIsCreatingLab(false);
                      setEditingCustomLabId(null);
                    }}
                    className="min-h-[42px] px-4 py-2 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#CBD5E1] cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="inline-flex items-center gap-1.5 min-h-[42px] px-5 py-2 rounded bg-[#DFAA5B] hover:bg-[#E9BC74] text-[#0A101D] text-xs font-mono font-semibold cursor-pointer"
                  >
                    <Save className="w-4 h-4" />
                    <span>Guardar laboratorio</span>
                  </button>
                </div>
              </form>
            </section>
          ) : selectedLab.id === 'lab_gravity_orbits' ? (
            /* =====================================================================
             * LAB 01: GRAVEDAD GEOMÉTRICA (53/54) Y ÓRBITAS DE IMPEDANCIA (R·v²=G·M)
             * ===================================================================== */
            <>
              {/* Barra de Submódulos + Acciones de Lab 01 */}
              <div className="bg-[#111B2E] border border-[#21304D] rounded-md p-4 flex flex-wrap items-center justify-between gap-3">
                <div
                  className="inline-flex flex-wrap bg-[#0A101D] border border-[#384D73] rounded p-1 gap-1"
                  role="tablist"
                  aria-label="Módulos del laboratorio de gravedad"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={lab01Tab === 'caida'}
                    onClick={() => setLab01Tab('caida')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                      lab01Tab === 'caida'
                        ? 'bg-[#DFAA5B] text-[#0A101D] font-semibold'
                        : 'text-[#CBD5E1] hover:bg-[#17243C]'
                    }`}
                  >
                    Módulo 1 · Caída Libre (53/54)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={lab01Tab === 'orbitas'}
                    onClick={() => setLab01Tab('orbitas')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                      lab01Tab === 'orbitas'
                        ? 'bg-[#DFAA5B] text-[#0A101D] font-semibold'
                        : 'text-[#CBD5E1] hover:bg-[#17243C]'
                    }`}
                  >
                    Módulo 2 · Órbitas (R·v² = G·M)
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={lab01Tab === 'protocolo'}
                    onClick={() => setLab01Tab('protocolo')}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                      lab01Tab === 'protocolo'
                        ? 'bg-[#DFAA5B] text-[#0A101D] font-semibold'
                        : 'text-[#CBD5E1] hover:bg-[#17243C]'
                    }`}
                  >
                    Ficha de Puente y Regla R9
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleExportCsv}
                    className="inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#F2ECE1] cursor-pointer whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5 text-[#7CC4E8]" />
                    <span>Exportar CSV</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleResetAll}
                    className={`inline-flex items-center gap-1.5 min-h-[38px] px-3 py-1.5 rounded border text-xs font-mono cursor-pointer whitespace-nowrap transition-colors ${
                      resetArmed
                        ? 'border-[#F27474] bg-[#2D1418] text-[#F27474]'
                        : 'border-[#384D73] hover:bg-[#17243C] text-[#CBD5E1]'
                    }`}
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>{resetArmed ? 'Confirmar reinicio' : 'Reiniciar'}</span>
                  </button>
                </div>
              </div>

              {/* ===============================================================
               * MÓDULO 1: CÁMARA DE CAÍDA LIBRE (PLIEGUE 53/54 + ESPEJO MÉTRICO)
               * =============================================================== */}
              {lab01Tab === 'caida' && (
                <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-5 sm:p-6 space-y-6">
                  {/* Criterio de Falsación Declarado ANTES de Correr */}
                  <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
                    <div className="space-y-0.5">
                      <div className="text-[#7CC4E8]">Criterio de fallo declarado antes de la prueba</div>
                      <div className="text-[#CBD5E1] tabular-nums">
                        Aprobado si R² &ge; {DROP_FALSIFICATION_CRITERIA.minR2.toFixed(2)} · |Error g| &le;{' '}
                        {DROP_FALSIFICATION_CRITERIA.maxGravityErrorPct.toFixed(2)}% · Deriva tanque L-C &le;{' '}
                        {DROP_FALSIFICATION_CRITERIA.maxEnergyDriftPct.toFixed(2)}%
                      </div>
                    </div>
                    <div className="flex items-center gap-2 font-semibold tabular-nums">
                      {dropAudit.verdict === 'APROBADA' ? (
                        <span className="inline-flex items-center gap-1.5 text-[#52D19C]">
                          <CheckCircle2 className="w-4 h-4" />
                          <span>Aprobada en criterio</span>
                        </span>
                      ) : dropAudit.verdict === 'REVISAR' ? (
                        <span className="inline-flex items-center gap-1.5 text-[#DFAA5B]">
                          <AlertTriangle className="w-4 h-4" />
                          <span>Revisar brecha de gravedad ({mapping.errPct.toFixed(2)}%)</span>
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1.5 text-[#F27474]">
                          <XCircle className="w-4 h-4" />
                          <span>Refutada bajo umbral</span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Consola Asimétrica: Columna de Control + Escenario Visual */}
                  <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-6 items-start">
                    {/* Columna de Parámetros */}
                    <div className="space-y-4">
                      <div>
                        <label
                          htmlFor="luct-planet-select"
                          className="flex items-center justify-between text-xs font-mono text-[#9BA8BF] mb-1.5"
                        >
                          <span>Cuerpo celeste (NASA)</span>
                          <span className="text-[#7CC4E8]">{mapping.planet.type}</span>
                        </label>
                        <select
                          id="luct-planet-select"
                          value={planetId}
                          onChange={(e) => handleSelectPlanet(e.target.value as PlanetId)}
                          className="w-full min-h-[42px] px-3 rounded bg-[#0A101D] border border-[#384D73] text-sm font-mono text-[#F2ECE1] cursor-pointer"
                        >
                          {PLANET_ORDER.map((id) => {
                            const p = SOLAR_SYSTEM_BODIES[id];
                            return (
                              <option key={id} value={id}>
                                {p.name} (M_rel {p.mRel.toFixed(4)} · R_rel {p.rMeanRel.toFixed(4)})
                              </option>
                            );
                          })}
                        </select>
                      </div>

                      {/* Prueba de invarianza de estándar de unidades */}
                      <div>
                        <div className="flex items-center justify-between text-xs font-mono text-[#9BA8BF] mb-1.5">
                          <span>Estándar de unidades</span>
                          <span className="text-[#DFAA5B]">Prueba de invarianza</span>
                        </div>
                        <div className="grid grid-cols-3 bg-[#0A101D] border border-[#384D73] rounded overflow-hidden">
                          {(['m', 'ft', 'km'] as UnitStandardId[]).map((uId) => (
                            <button
                              key={uId}
                              type="button"
                              aria-pressed={unit === uId}
                              onClick={() => setUnit(uId)}
                              className={`min-h-[40px] text-xs font-mono border-r last:border-r-0 border-[#21304D] transition-colors cursor-pointer ${
                                unit === uId
                                  ? 'bg-[#DFAA5B] text-[#0A101D] font-semibold'
                                  : 'text-[#CBD5E1] hover:bg-[#17243C]'
                              }`}
                            >
                              {UNIT_STANDARDS[uId].label === 'm'
                                ? 'Metros (m)'
                                : UNIT_STANDARDS[uId].label === 'ft'
                                  ? 'Pies (ft)'
                                  : 'Km'}
                            </button>
                          ))}
                        </div>
                        <p className="mt-1.5 text-[11px] font-mono tabular-nums text-[#9BA8BF]">
                          Razón Marte/Tierra = {marsEarthInvariant.toFixed(4)} · Φ_cuerpo ={' '}
                          {mapping.phiEffective.toFixed(6)} (invariante al cambiar unidad)
                        </p>
                      </div>

                      {/* Escala de celda del instrumento */}
                      <div>
                        <div className="flex items-center justify-between text-xs font-mono text-[#9BA8BF] mb-1.5">
                          <span>Escala de celda del instrumento</span>
                          <span className="text-[#9BA8BF]">dt = 1/60 s</span>
                        </div>
                        <div className="grid grid-cols-2 bg-[#0A101D] border border-[#384D73] rounded overflow-hidden">
                          {([0.3, 1.0] as const).map((sc) => (
                            <button
                              key={sc}
                              type="button"
                              aria-pressed={cellScaleMeters === sc}
                              onClick={() => handleCellScaleChange(sc)}
                              className={`min-h-[38px] text-xs font-mono border-r last:border-r-0 border-[#21304D] transition-colors cursor-pointer ${
                                cellScaleMeters === sc
                                  ? 'bg-[#17243C] text-[#DFAA5B] font-semibold'
                                  : 'text-[#CBD5E1] hover:bg-[#111B2E]'
                              }`}
                            >
                              1 celda = {sc.toFixed(2)} m
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Altura inicial */}
                      <div>
                        <label
                          htmlFor="luct-height-num"
                          className="flex items-center justify-between text-xs font-mono text-[#9BA8BF] mb-1.5"
                        >
                          <span>Altura inicial (h₀)</span>
                          <span className="text-[#7CC4E8]">{unitSpec.label}</span>
                        </label>
                        <div className="grid grid-cols-[1fr_104px] gap-2 items-center">
                          <input
                            type="range"
                            min={unitSpec.minHeight}
                            max={unitSpec.maxHeight}
                            step={unitSpec.stepHeight}
                            value={Math.min(
                              unitSpec.maxHeight,
                              Math.max(unitSpec.minHeight, heightInUnit)
                            )}
                            onChange={(e) => handleHeightInUnitChange(e.target.value)}
                            className="w-full accent-[#DFAA5B] cursor-pointer"
                            aria-label="Altura inicial de caída"
                          />
                          <input
                            id="luct-height-num"
                            type="number"
                            step="any"
                            min={0.001}
                            value={Number(heightInUnit.toFixed(unitSpec.decimals))}
                            onChange={(e) => handleHeightInUnitChange(e.target.value)}
                            className="min-h-[40px] px-2.5 rounded bg-[#0A101D] border border-[#384D73] text-sm font-mono tabular-nums text-[#F2ECE1] text-right"
                          />
                        </div>
                      </div>

                      {/* Rotación rápida gigantes gaseosos */}
                      <div className="bg-[#0A101D] border border-[#21304D] rounded p-3 flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-xs font-mono text-[#F2ECE1]">
                            Rotación rápida (gigantes gaseosos)
                          </div>
                          <p className="text-[11px] text-[#9BA8BF] leading-snug">
                            {mapping.planet.isGasGiant && useRapidRotation
                              ? `Activo en ${mapping.planet.name}: R_eq = ${mapping.rRelUsed.toFixed(3)} R⊕ y término centrífugo −${mapping.centrifugalSI.toFixed(2)} m/s².`
                              : 'Aplica radio ecuatorial oblatado R_eq y término centrífugo ω²·R_eq en Júpiter, Saturno, Urano y Neptuno.'}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={useRapidRotation}
                          onClick={handleToggleRapidRot}
                          className={`relative w-11 h-6 rounded-full border transition-colors shrink-0 cursor-pointer ${
                            useRapidRotation
                              ? 'bg-[#DFAA5B] border-[#DFAA5B]'
                              : 'bg-[#17243C] border-[#384D73]'
                          }`}
                          aria-label="Activar corrección por rotación rápida en gigantes gaseosos"
                        >
                          <span
                            className={`block w-4 h-4 rounded-full transition-transform ${
                              useRapidRotation
                                ? 'translate-x-5 bg-[#0A101D]'
                                : 'translate-x-1 bg-[#F2ECE1]'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Controles de ejecución */}
                      <div className="space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-mono text-[#9BA8BF]">
                          <span>Simulación discreta</span>
                          <span className="text-[#CBD5E1]">
                            {dropRunning
                              ? 'Cayendo (ticks discretos)'
                              : dropState.finished
                                ? `Impacto en ${lastDropSample.tSec.toFixed(2)} s`
                                : dropState.tick > 0
                                  ? 'Pausado'
                                  : 'En reposo'}
                          </span>
                        </div>
                        <div className="flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={handleToggleDropPlay}
                            className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded bg-[#DFAA5B] hover:bg-[#E9BC74] text-[#0A101D] text-xs font-mono font-semibold cursor-pointer whitespace-nowrap"
                          >
                            {dropRunning ? (
                              <>
                                <Pause className="w-3.5 h-3.5" />
                                <span>Pausar</span>
                              </>
                            ) : (
                              <>
                                <Play className="w-3.5 h-3.5" />
                                <span>
                                  {dropState.finished
                                    ? 'Repetir caída'
                                    : dropState.tick > 0
                                      ? 'Reanudar'
                                      : 'Soltar masa'}
                                </span>
                              </>
                            )}
                          </button>
                          <button
                            type="button"
                            onClick={() =>
                              rebuildDrop(planetId, heightMeters, useRapidRotation, cellScaleMeters)
                            }
                            className="min-h-[42px] px-3 py-2 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#F2ECE1] cursor-pointer"
                          >
                            Reiniciar
                          </button>
                          <button
                            type="button"
                            onClick={handleCycleDropSpeed}
                            className="min-h-[42px] px-3 py-2 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono tabular-nums text-[#7CC4E8] cursor-pointer"
                          >
                            {dropSpeed}×
                          </button>
                        </div>
                      </div>

                      {/* Registro 9B en vuelo */}
                      <div className="bg-[#0A101D] border border-[#21304D] rounded p-3 font-mono text-xs space-y-1 tabular-nums">
                        <div className="text-[#7CC4E8] text-[11px]">Registro discreto en vuelo</div>
                        <div className="text-[#F2ECE1]">
                          Tick k = {dropState.tick} · Fase ℤ₇* = {dropState.phaseZ7}/7 (
                          {dropState.phaseZ7 === 0 ? 'Anclaje' : 'Pulso'})
                        </div>
                        <div className="text-[#CBD5E1]">
                          Celdas = {cellRegister.cellsFallen.toFixed(1)} · Octal (÷8) ={' '}
                          {cellRegister.octalFractionLabel} · mod 9 = {cellRegister.digitalRootMod9}
                        </div>
                        <div className="text-[#9BA8BF]">
                          Deriva tanque L-C (ΔE) = {dropAudit.maxEnergyDriftPct.toFixed(4)}%
                        </div>
                      </div>
                    </div>

                    {/* Escenario de Resultados y Visualización */}
                    <div className="space-y-4 min-w-0">
                      {/* 4 KPIs Principales */}
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                        <div className="bg-[#0E1626] border border-[#21304D] rounded p-3.5">
                          <div className="text-[11px] font-mono text-[#9BA8BF]">Gravedad LUCT (53/54)</div>
                          <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#DFAA5B]">
                            {gLuctInUnit.toFixed(gDec)}{' '}
                            <span className="text-xs font-normal text-[#9BA8BF]">{unitSpec.label}/s²</span>
                          </div>
                          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#9BA8BF]">
                            Φ = {mapping.phiEffective.toFixed(6)}
                          </div>
                        </div>

                        <div className="bg-[#0E1626] border border-[#21304D] rounded p-3.5">
                          <div className="text-[11px] font-mono text-[#9BA8BF]">Referencia NASA</div>
                          <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#7CC4E8]">
                            {gNasaInUnit.toFixed(gDec)}{' '}
                            <span className="text-xs font-normal text-[#9BA8BF]">{unitSpec.label}/s²</span>
                          </div>
                          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#9BA8BF]">
                            Brecha: {mapping.errPct >= 0 ? '+' : ''}
                            {mapping.errPct.toFixed(3)}%
                          </div>
                        </div>

                        <div className="bg-[#0E1626] border border-[#21304D] rounded p-3.5">
                          <div className="text-[11px] font-mono text-[#9BA8BF]">Ajuste Dinámico R²</div>
                          <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#52D19C]">
                            {dropAudit.r2.toFixed(6)}
                          </div>
                          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#9BA8BF]">
                            RMSE: {(dropAudit.rmseMeters / unitSpec.toMeters).toFixed(4)} {unitSpec.label}
                          </div>
                        </div>

                        <div className="bg-[#0E1626] border border-[#21304D] rounded p-3.5">
                          <div className="text-[11px] font-mono text-[#9BA8BF]">Posición y Velocidad (t)</div>
                          <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#F2ECE1]">
                            {(lastDropSample.yLuctMeters / unitSpec.toMeters).toFixed(posDec)}{' '}
                            <span className="text-xs font-normal text-[#9BA8BF]">{unitSpec.label}</span>
                          </div>
                          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#9BA8BF]">
                            v={(lastDropSample.vLuctMps / unitSpec.toMeters).toFixed(posDec)}{' '}
                            {unitSpec.label}/s · t={lastDropSample.tSec.toFixed(2)}s
                          </div>
                        </div>
                      </div>

                      {/* Traza del Espejo Métrico en 3 pasos */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono tabular-nums">
                        <div className="bg-[#0A101D] border border-[#21304D] rounded p-3">
                          <div className="text-[#DFAA5B] text-[11px]">1. Entrada humana</div>
                          <div className="mt-1 text-[#F2ECE1]">
                            h₀ = {heightInUnit.toFixed(unitSpec.decimals)} {unitSpec.label} ·{' '}
                            {mapping.planet.name}
                          </div>
                        </div>
                        <div className="bg-[#0A101D] border border-[#21304D] rounded p-3">
                          <div className="text-[#DFAA5B] text-[11px]">2. Contenedor adimensional</div>
                          <div className="mt-1 text-[#F2ECE1]">
                            M/R² = {mapping.ratioGeom.toFixed(4)} · Δp ={' '}
                            {dropState.aTickInt.toLocaleString('es-ES')} u/tick
                          </div>
                        </div>
                        <div className="bg-[#0A101D] border border-[#21304D] rounded p-3">
                          <div className="text-[#DFAA5B] text-[11px]">3. Salida traducida</div>
                          <div className="mt-1 text-[#F2ECE1]">
                            t_caída ≈ {expectedImpactSec.toFixed(3)} s · v_fin ≈{' '}
                            {expectedFinalVelInUnit.toFixed(2)} {unitSpec.label}/s
                          </div>
                        </div>
                      </div>

                      {/* Split Cámara 2D + Gráfico Comparativo SVG */}
                      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,0.95fr)_minmax(0,1.25fr)] gap-4">
                        <div className="bg-[#0A101D] border border-[#21304D] rounded p-3 space-y-2">
                          <div className="flex items-center justify-between text-xs font-mono">
                            <span className="text-[#7CC4E8]">Cámara de caída · LUCT vs NASA</span>
                            <span className="text-[#9BA8BF]">Escala: {unitSpec.label}</span>
                          </div>
                          <FreeFallChamberCanvas dropState={dropState} unit={unit} />
                        </div>

                        <div className="bg-[#0A101D] border border-[#21304D] rounded p-3 space-y-2 flex flex-col justify-between">
                          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                            <span className="text-[#7CC4E8]">Trayectoria emergente comparada</span>
                            <div className="inline-flex bg-[#111B2E] border border-[#21304D] rounded p-0.5 gap-0.5">
                              {(['y', 'v', 'a'] as DropChartMode[]).map((m) => (
                                <button
                                  key={m}
                                  type="button"
                                  aria-pressed={dropChartMode === m}
                                  onClick={() => setDropChartMode(m)}
                                  className={`px-2.5 py-1 rounded text-[11px] font-mono cursor-pointer ${
                                    dropChartMode === m
                                      ? 'bg-[#17243C] text-[#DFAA5B] font-semibold'
                                      : 'text-[#9BA8BF] hover:text-[#F2ECE1]'
                                  }`}
                                >
                                  {m}(t)
                                </button>
                              ))}
                            </div>
                          </div>
                          <DropComparisonChartSvg
                            dropState={dropState}
                            mapping={mapping}
                            unit={unit}
                            mode={dropChartMode}
                          />
                        </div>
                      </div>

                      {/* Desplegable de honestidad algorítmica */}
                      <div className="bg-[#0E1626] border border-[#21304D] rounded">
                        <button
                          type="button"
                          onClick={() => setShowDropCode((s) => !s)}
                          className="w-full px-4 py-3 flex items-center justify-between text-xs font-mono text-[#7CC4E8] cursor-pointer"
                        >
                          <span>Inspeccionar algoritmo discreto interno (sin atajo ½·g·t²)</span>
                          {showDropCode ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                        {showDropCode && (
                          <pre className="px-4 pb-4 text-[11px] font-mono text-[#CBD5E1] overflow-x-auto leading-relaxed">
                            {`phi_cuerpo = (53 / 54) * (M_rel / (R_rel * R_rel)) - phi_centrifuga_rot;
a_tick_int = Math.round(phi_cuerpo * 10 * 1_000_000 * (1 / 60));

// En cada tick discreto k (sin multiplicar t^2):
fase_z7 = (fase_z7 + 1) % 7;
v_mid_int = vel_int + 0.5 * a_tick_int;
pos_int = Math.max(0, pos_int - Math.round(v_mid_int * (1 / 60)));
vel_int = vel_int + a_tick_int;

// Referencia externa solo para medir R² en el espejo de vuelta:
y_nasa(t) = Math.max(0, h0 - 0.5 * g_NASA * t * t);`}
                          </pre>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* Tabla de Auditoría Completa del Sistema Solar */}
                  <div className="pt-2 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono text-[#9BA8BF]">
                      <span>
                        Auditoría del Sistema Solar (NASA Planetary Fact Sheet vs Pliegue 53/54) · Haz clic en una fila para cargarla
                      </span>
                      <span className="text-[#7CC4E8]">
                        {useRapidRotation
                          ? 'Modo: Ecuatorial + Rotación en gigantes'
                          : 'Modo: Esfera media (R_mean)'}
                      </span>
                    </div>
                    <div className="overflow-x-auto border border-[#21304D] rounded bg-[#0A101D]">
                      <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                        <thead>
                          <tr className="bg-[#0E1626] text-[#9BA8BF] border-b border-[#21304D]">
                            <th className="py-2.5 px-3 font-medium">Cuerpo</th>
                            <th className="py-2.5 px-3 font-medium text-right">M_rel (M⊕)</th>
                            <th className="py-2.5 px-3 font-medium text-right">R_rel usado</th>
                            <th className="py-2.5 px-3 font-medium text-right">Φ_cuerpo (Adim.)</th>
                            <th className="py-2.5 px-3 font-medium text-right">
                              g_LUCT ({unitSpec.label}/s²)
                            </th>
                            <th className="py-2.5 px-3 font-medium text-right">
                              g_NASA ({unitSpec.label}/s²)
                            </th>
                            <th className="py-2.5 px-3 font-medium text-right">Error %</th>
                            <th className="py-2.5 px-3 font-medium text-right">Criterio</th>
                          </tr>
                        </thead>
                        <tbody>
                          {PLANET_ORDER.map((id) => {
                            const m = computePlanetMirrorMapping(id, useRapidRotation);
                            const active = id === planetId;
                            const decT = unit === 'km' ? 6 : 3;
                            return (
                              <tr
                                key={id}
                                onClick={() => handleSelectPlanet(id)}
                                className={`border-b last:border-b-0 border-[#1A2740] cursor-pointer transition-colors ${
                                  active ? 'bg-[#2B261C]/65' : 'hover:bg-[#111B2E]'
                                }`}
                              >
                                <td className="py-2.5 px-3 text-[#F2ECE1] whitespace-nowrap">
                                  <span className="font-semibold">{m.planet.name}</span>{' '}
                                  <span className="text-[#9BA8BF]">({m.planet.type})</span>
                                </td>
                                <td className="py-2.5 px-3 text-right text-[#CBD5E1]">
                                  {m.planet.mRel.toFixed(4)}
                                </td>
                                <td className="py-2.5 px-3 text-right text-[#CBD5E1]">
                                  {m.rRelUsed.toFixed(4)}
                                </td>
                                <td className="py-2.5 px-3 text-right text-[#F2ECE1]">
                                  {m.phiEffective.toFixed(5)}
                                </td>
                                <td className="py-2.5 px-3 text-right text-[#DFAA5B]">
                                  {(m.gLuctSI / unitSpec.toMeters).toFixed(decT)}
                                </td>
                                <td className="py-2.5 px-3 text-right text-[#7CC4E8]">
                                  {(m.gNasaSI / unitSpec.toMeters).toFixed(decT)}
                                </td>
                                <td className="py-2.5 px-3 text-right text-[#CBD5E1]">
                                  {m.errPct >= 0 ? '+' : ''}
                                  {m.errPct.toFixed(2)}%
                                </td>
                                <td className="py-2.5 px-3 text-right whitespace-nowrap">
                                  {m.passesGravityBound ? (
                                    <span className="text-[#52D19C]">● Pasa</span>
                                  ) : (
                                    <span className="text-[#DFAA5B]">▲ Revisar</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}

              {/* ===============================================================
               * MÓDULO 2: SIMULADOR DE ÓRBITAS POR IMPEDANCIA (R · v² = G · M)
               * =============================================================== */}
              {lab01Tab === 'orbitas' && (
                <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-5 sm:p-6 space-y-6">
                  {/* Criterio de Falsación Declarado ANTES de Correr */}
                  <div className="bg-[#0A101D] border border-[#21304D] rounded p-3.5 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
                    <div className="space-y-0.5">
                      <div className="text-[#7CC4E8]">Criterio de fallo orbital declarado antes de la prueba</div>
                      <div className="text-[#CBD5E1] tabular-nums">
                        Órbita ligada aprobada si |a³/T² − M| / M &le;{' '}
                        {ORBIT_FALSIFICATION_CRITERIA.maxKeplerErrorPct.toFixed(2)}% · Deriva |ΔL/L₀| &le;{' '}
                        {ORBIT_FALSIFICATION_CRITERIA.maxAngularMomentumDriftPct.toFixed(2)}%
                      </div>
                    </div>
                    <div
                      className={`font-semibold ${
                        orbitRegime.code === 'coupled'
                          ? 'text-[#52D19C]'
                          : orbitRegime.code === 'decay'
                            ? 'text-[#F27474]'
                            : orbitRegime.code === 'escape'
                              ? 'text-[#E07A5F]'
                              : 'text-[#7CC4E8]'
                      }`}
                    >
                      {orbitRegime.label}
                    </div>
                  </div>

                  {/* Consola Asimétrica Orbital */}
                  <div className="grid grid-cols-1 lg:grid-cols-[320px_minmax(0,1fr)] gap-6 items-start">
                    {/* Columna de Controles Orbitales */}
                    <div className="space-y-4">
                      <div>
                        <div className="text-xs font-mono text-[#9BA8BF] mb-1.5">
                          Escenarios astronómicos
                        </div>
                        <div className="grid grid-cols-2 gap-1.5">
                          {ORBIT_PRESETS.map((p) => (
                            <button
                              key={p.id}
                              type="button"
                              aria-pressed={orbitPreset === p.id}
                              onClick={() => handleLoadOrbitPreset(p.id)}
                              className={`min-h-[36px] px-2.5 py-1.5 rounded border text-[11px] font-mono text-left transition-colors cursor-pointer truncate ${
                                orbitPreset === p.id
                                  ? 'bg-[#17243C] border-[#7CC4E8] text-[#7CC4E8] font-semibold'
                                  : 'bg-[#0A101D] border-[#21304D] text-[#CBD5E1] hover:bg-[#17243C]'
                              }`}
                            >
                              {p.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Radio orbital inicial */}
                      <div>
                        <label
                          htmlFor="orbit-r0-num"
                          className="flex items-center justify-between text-xs font-mono text-[#9BA8BF] mb-1.5"
                        >
                          <span>Radio orbital inicial R₀</span>
                          <span className="text-[#7CC4E8]">UA</span>
                        </label>
                        <div className="grid grid-cols-[1fr_92px] gap-2 items-center">
                          <input
                            type="range"
                            min={0.25}
                            max={3.5}
                            step={0.01}
                            value={Math.min(3.5, Math.max(0.25, orbitRadiusAU))}
                            onChange={(e) => handleOrbitRadiusChange(e.target.value)}
                            className="w-full accent-[#DFAA5B] cursor-pointer"
                            aria-label="Radio orbital inicial en UA"
                          />
                          <input
                            id="orbit-r0-num"
                            type="number"
                            step={0.01}
                            min={0.2}
                            max={6.0}
                            value={Number(orbitRadiusAU.toFixed(2))}
                            onChange={(e) => handleOrbitRadiusChange(e.target.value)}
                            className="min-h-[38px] px-2 rounded bg-[#0A101D] border border-[#384D73] text-sm font-mono tabular-nums text-[#F2ECE1] text-right"
                          />
                        </div>
                      </div>

                      {/* Masa central */}
                      <div>
                        <label
                          htmlFor="orbit-m-num"
                          className="flex items-center justify-between text-xs font-mono text-[#9BA8BF] mb-1.5"
                        >
                          <span>Masa central M</span>
                          <span className="text-[#7CC4E8]">M☉</span>
                        </label>
                        <div className="grid grid-cols-[1fr_92px] gap-2 items-center">
                          <input
                            type="range"
                            min={0.1}
                            max={4.0}
                            step={0.05}
                            value={Math.min(4.0, Math.max(0.1, orbitMassSun))}
                            onChange={(e) => handleOrbitMassChange(e.target.value)}
                            className="w-full accent-[#DFAA5B] cursor-pointer"
                            aria-label="Masa central en masas solares"
                          />
                          <input
                            id="orbit-m-num"
                            type="number"
                            step={0.05}
                            min={0.1}
                            max={10.0}
                            value={Number(orbitMassSun.toFixed(2))}
                            onChange={(e) => handleOrbitMassChange(e.target.value)}
                            className="min-h-[38px] px-2 rounded bg-[#0A101D] border border-[#384D73] text-sm font-mono tabular-nums text-[#F2ECE1] text-right"
                          />
                        </div>
                      </div>

                      {/* Factor de fase / velocidad k_v */}
                      <div className="space-y-2">
                        <label
                          htmlFor="orbit-kv-num"
                          className="flex items-center justify-between text-xs font-mono text-[#9BA8BF]"
                        >
                          <span>Factor fase k_v = v₀ / v_eq</span>
                          <span className="text-[#DFAA5B] tabular-nums">
                            {orbitRegime.v0Kms.toFixed(2)} km/s
                          </span>
                        </label>
                        <div className="grid grid-cols-[1fr_92px] gap-2 items-center">
                          <input
                            type="range"
                            min={0.15}
                            max={1.65}
                            step={0.005}
                            value={Math.min(1.65, Math.max(0.15, orbitKv))}
                            onChange={(e) => handleOrbitKvChange(e.target.value)}
                            className="w-full accent-[#DFAA5B] cursor-pointer"
                            aria-label="Factor de fase velocidad orbital"
                          />
                          <input
                            id="orbit-kv-num"
                            type="number"
                            step={0.005}
                            min={0.05}
                            max={2.5}
                            value={Number(orbitKv.toFixed(3))}
                            onChange={(e) => handleOrbitKvChange(e.target.value)}
                            className="min-h-[38px] px-2 rounded bg-[#0A101D] border border-[#384D73] text-sm font-mono tabular-nums text-[#F2ECE1] text-right"
                          />
                        </div>
                        <button
                          type="button"
                          onClick={handleSnapImpedance}
                          className="w-full min-h-[38px] px-3 py-1.5 rounded border border-[#7CC4E8]/50 bg-[#7CC4E8]/10 hover:bg-[#7CC4E8]/20 text-[#7CC4E8] text-xs font-mono cursor-pointer"
                        >
                          Acoplar balance exacto (R·v² = G·M)
                        </button>
                      </div>

                      {/* Banda de peaje 3/1001 */}
                      <div className="bg-[#0A101D] border border-[#21304D] rounded p-3 flex items-start justify-between gap-3">
                        <div className="space-y-1">
                          <div className="text-xs font-mono text-[#F2ECE1]">
                            Banda de peaje 3/1001 (2,997‰)
                          </div>
                          <p className="text-[11px] text-[#9BA8BF] leading-snug">
                            Evalúa si |R·v²/(G·M) − 1| queda absorbido dentro de la tolerancia estructural 3/1001.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={orbitToll}
                          onClick={() => setOrbitToll((v) => !v)}
                          className={`relative w-11 h-6 rounded-full border transition-colors shrink-0 cursor-pointer ${
                            orbitToll
                              ? 'bg-[#DFAA5B] border-[#DFAA5B]'
                              : 'bg-[#17243C] border-[#384D73]'
                          }`}
                          aria-label="Activar banda de peaje 3/1001"
                        >
                          <span
                            className={`block w-4 h-4 rounded-full transition-transform ${
                              orbitToll
                                ? 'translate-x-5 bg-[#0A101D]'
                                : 'translate-x-1 bg-[#F2ECE1]'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Controles de reproducción orbital */}
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          onClick={() => setOrbitRunning((r) => !r)}
                          className="flex-1 inline-flex items-center justify-center gap-1.5 min-h-[42px] px-3 py-2 rounded bg-[#DFAA5B] hover:bg-[#E9BC74] text-[#0A101D] text-xs font-mono font-semibold cursor-pointer"
                        >
                          {orbitRunning ? (
                            <>
                              <Pause className="w-3.5 h-3.5" />
                              <span>Pausar</span>
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" />
                              <span>Reanudar</span>
                            </>
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() => rebuildOrbit(orbitRadiusAU, orbitMassSun, orbitKv)}
                          className="min-h-[42px] px-3 py-2 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#F2ECE1] cursor-pointer"
                        >
                          Reiniciar
                        </button>
                        <button
                          type="button"
                          onClick={handleCycleOrbitSpeed}
                          className="min-h-[42px] px-3 py-2 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono tabular-nums text-[#7CC4E8] cursor-pointer"
                        >
                          {orbitSpeed}×
                        </button>
                      </div>

                      {/* Diagnóstico instantáneo */}
                      <div className="bg-[#0A101D] border border-[#21304D] rounded p-3 font-mono text-xs space-y-1 tabular-nums">
                        <div className="text-[#7CC4E8] text-[11px]">Diagnóstico de impedancia</div>
                        <div className="text-[#F2ECE1]">
                          Z_inst = {orbitRegime.zInst.toFixed(4)} · r ={' '}
                          {Math.hypot(orbitState.x, orbitState.y).toFixed(3)} UA
                        </div>
                        <div className="text-[#CBD5E1]">
                          r_min={orbitState.rMin.toFixed(3)} · r_max={orbitState.rMax.toFixed(3)} · e=
                          {orbitRegime.eccentricityMeasured.toFixed(3)}
                        </div>
                        <div className="text-[#9BA8BF]">
                          ΔL_max = {orbitState.maxAngularMomentumDriftPct.toFixed(5)}% · T ={' '}
                          {orbitState.measuredPeriod !== null
                            ? `${orbitState.measuredPeriod.toFixed(4)} a`
                            : 'midiendo 1ª vuelta (2π)'}
                        </div>
                      </div>
                    </div>

                    {/* Escenario Orbital + Gráfica */}
                    <div className="space-y-4 min-w-0">
                      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
                        <div className="bg-[#0E1626] border border-[#21304D] rounded p-3.5">
                          <div className="text-[11px] font-mono text-[#9BA8BF]">Balance R·v² / (G·M)</div>
                          <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#DFAA5B]">
                            {orbitRegime.zInit.toFixed(4)}
                          </div>
                          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#9BA8BF]">
                            Desajuste: {orbitRegime.mismatchPermil.toFixed(2)}‰ (
                            {orbitRegime.inTollBand ? 'en peaje' : 'fuera de peaje'})
                          </div>
                        </div>

                        <div className="bg-[#0E1626] border border-[#21304D] rounded p-3.5">
                          <div className="text-[11px] font-mono text-[#9BA8BF]">Velocidad v₀ vs v_eq</div>
                          <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#7CC4E8]">
                            {orbitRegime.v0Kms.toFixed(2)}{' '}
                            <span className="text-xs font-normal text-[#9BA8BF]">km/s</span>
                          </div>
                          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#9BA8BF]">
                            v_eq: {orbitRegime.vEqKms.toFixed(2)} km/s
                          </div>
                        </div>

                        <div className="bg-[#0E1626] border border-[#21304D] rounded p-3.5">
                          <div className="text-[11px] font-mono text-[#9BA8BF]">Período T Emergente</div>
                          <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#F2ECE1]">
                            {orbitRegime.code === 'escape' || orbitRegime.code === 'decay'
                              ? 'Abierta'
                              : `${(orbitState.measuredPeriod ?? orbitRegime.tKeplerYears).toFixed(3)} a`}
                          </div>
                          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#9BA8BF]">
                            Kepler √(a³/M): {orbitRegime.tKeplerYears.toFixed(3)} a
                          </div>
                        </div>

                        <div className="bg-[#0E1626] border border-[#21304D] rounded p-3.5">
                          <div className="text-[11px] font-mono text-[#9BA8BF]">Invariante a³/T² vs M</div>
                          <div className="mt-1 text-xl font-mono font-semibold tabular-nums text-[#52D19C]">
                            {orbitRegime.keplerRatioR3T2 !== null
                              ? orbitRegime.keplerRatioR3T2.toFixed(4)
                              : orbitRegime.code === 'escape' || orbitRegime.code === 'decay'
                                ? 'N/A'
                                : 'Midiendo'}
                          </div>
                          <div className="mt-1 text-[11px] font-mono tabular-nums text-[#9BA8BF]">
                            M = {orbitMassSun.toFixed(2)} M☉ ·{' '}
                            {orbitRegime.keplerErrorPct !== null
                              ? `err ${orbitRegime.keplerErrorPct.toFixed(3)}%`
                              : `e = ${orbitRegime.eccentricityMeasured.toFixed(3)}`}
                          </div>
                        </div>
                      </div>

                      {/* Traza Espejo Métrico Orbital */}
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs font-mono tabular-nums">
                        <div className="bg-[#0A101D] border border-[#21304D] rounded p-3">
                          <div className="text-[#DFAA5B] text-[11px]">1. Entrada astronómica</div>
                          <div className="mt-1 text-[#F2ECE1]">
                            R₀={orbitRadiusAU.toFixed(2)} UA · M={orbitMassSun.toFixed(2)} M☉ · v₀=
                            {orbitRegime.v0Kms.toFixed(2)} km/s
                          </div>
                        </div>
                        <div className="bg-[#0A101D] border border-[#21304D] rounded p-3">
                          <div className="text-[#DFAA5B] text-[11px]">2. Integrador simpléctico</div>
                          <div className="mt-1 text-[#F2ECE1]">
                            μ={(ORBIT_G_NORM * orbitMassSun).toFixed(2)} UA³/a² · Δτ={ORBIT_DT_YEARS} a
                          </div>
                        </div>
                        <div className="bg-[#0A101D] border border-[#21304D] rounded p-3">
                          <div className="text-[#DFAA5B] text-[11px]">3. Estado emergente</div>
                          <div className="mt-1 text-[#F2ECE1]">{orbitRegime.summary}</div>
                        </div>
                      </div>

                      {/* Split Plano Orbital + Curva r(t) y Z(t) */}
                      <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)] gap-4">
                        <div className="bg-[#0A101D] border border-[#21304D] rounded p-3 space-y-2">
                          <div className="flex items-center justify-between text-xs font-mono">
                            <span className="text-[#7CC4E8]">Plano orbital · Velocity-Verlet</span>
                            <span className="text-[#9BA8BF] tabular-nums">
                              t = {orbitState.t.toFixed(3)} años
                            </span>
                          </div>
                          <OrbitImpedanceCanvas orbitState={orbitState} regime={orbitRegime} />
                        </div>

                        <div className="bg-[#0A101D] border border-[#21304D] rounded p-3 space-y-2 flex flex-col justify-between">
                          <div className="flex items-center justify-between text-xs font-mono">
                            <span className="text-[#7CC4E8]">Radio r(t) e impedancia Z(t)</span>
                            <span className="text-[#9BA8BF]">Estabilidad de fase</span>
                          </div>
                          <OrbitSeriesChartSvg orbitState={orbitState} showTollBand={orbitToll} />
                        </div>
                      </div>

                      {/* Desplegable de honestidad del integrador */}
                      <div className="bg-[#0E1626] border border-[#21304D] rounded">
                        <button
                          type="button"
                          onClick={() => setShowOrbitCode((s) => !s)}
                          className="w-full px-4 py-3 flex items-center justify-between text-xs font-mono text-[#7CC4E8] cursor-pointer"
                        >
                          <span>Inspeccionar integrador Velocity-Verlet (sin elipses analíticas)</span>
                          {showOrbitCode ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                        {showOrbitCode && (
                          <pre className="px-4 pb-4 text-[11px] font-mono text-[#CBD5E1] overflow-x-auto leading-relaxed">
                            {`// Sin cos(ωt) ni solución analítica de Kepler:
r1 = Math.hypot(x, y);
ax1 = -mu * x / (r1 * r1 * r1);
ay1 = -mu * y / (r1 * r1 * r1);

x += vx * dt + 0.5 * ax1 * dt * dt;
y += vy * dt + 0.5 * ay1 * dt * dt;

r2 = Math.hypot(x, y);
ax2 = -mu * x / (r2 * r2 * r2);
ay2 = -mu * y / (r2 * r2 * r2);

vx += 0.5 * (ax1 + ax2) * dt;
vy += 0.5 * (ay1 + ay2) * dt;
// Condición estacionaria: R·v² = G·M <=> Z = 1,0000`}
                          </pre>
                        )}
                      </div>
                    </div>
                  </div>
                </section>
              )}

              {/* ===============================================================
               * SUB-PESTAÑA 3: FICHA DE PUENTE, REGLA R9 Y AUTOPRUEBAS
               * =============================================================== */}
              {lab01Tab === 'protocolo' && (
                <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-6 space-y-6">
                  <div className="border-b border-[#21304D] pb-4">
                    <div className="text-xs font-mono text-[#7CC4E8]">
                      Gobernanza Metodológica · Principio Bidireccional y Regla R9
                    </div>
                    <h2 className="mt-1 text-xl font-semibold text-[#F2ECE1]">
                      Ficha de Puente de 5 Campos y Límites Declarados
                    </h2>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
                      <div className="text-xs font-mono text-[#DFAA5B]">
                        1. Estándar del instrumento
                      </div>
                      <p className="text-sm text-[#CBD5E1] leading-relaxed">
                        {selectedLab.campo1Instrumento}
                      </p>
                    </div>
                    <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
                      <div className="text-xs font-mono text-[#DFAA5B]">
                        2. Espejo de ida (razón adimensional)
                      </div>
                      <p className="text-sm text-[#CBD5E1] leading-relaxed">
                        {selectedLab.campo2EspejoIda}
                      </p>
                    </div>
                    <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
                      <div className="text-xs font-mono text-[#DFAA5B]">
                        3. Regla discreta sin atajos
                      </div>
                      <p className="text-sm text-[#CBD5E1] leading-relaxed">
                        {selectedLab.campo3ReglaDiscreta}
                      </p>
                    </div>
                    <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
                      <div className="text-xs font-mono text-[#7CC4E8]">
                        4. Criterio de fallo declarado
                      </div>
                      <p className="text-sm text-[#CBD5E1] leading-relaxed">
                        {selectedLab.campo4CriterioFallo}
                      </p>
                    </div>
                  </div>

                  <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
                    <div className="text-xs font-mono text-[#9BA8BF]">
                      5. Límites declarados y dependencia de escala SI
                    </div>
                    <p className="text-sm text-[#CBD5E1] leading-relaxed">
                      {selectedLab.campo5ContrasteNotas}
                    </p>
                  </div>

                  {/* Resultados en vivo de la suite determinista del motor */}
                  <div className="space-y-2">
                    <div className="text-xs font-mono text-[#7CC4E8]">
                      Verificación determinista del motor ({auditPassedCount}/{auditSuiteResults.length} aprobadas)
                    </div>
                    <div className="overflow-x-auto border border-[#21304D] rounded bg-[#0A101D]">
                      <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                        <thead>
                          <tr className="bg-[#0E1626] text-[#9BA8BF] border-b border-[#21304D]">
                            <th className="py-2 px-3">Código</th>
                            <th className="py-2 px-3">Prueba</th>
                            <th className="py-2 px-3">Resultado medido</th>
                            <th className="py-2 px-3 text-right">Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {auditSuiteResults.map((chk) => (
                            <tr key={chk.id} className="border-b last:border-b-0 border-[#1A2740]">
                              <td className="py-2 px-3 text-[#7CC4E8] whitespace-nowrap">{chk.id}</td>
                              <td className="py-2 px-3 text-[#F2ECE1]">{chk.label}</td>
                              <td className="py-2 px-3 text-[#CBD5E1]">{chk.detail}</td>
                              <td className="py-2 px-3 text-right whitespace-nowrap">
                                {chk.pass ? (
                                  <span className="text-[#52D19C]">● Pasa</span>
                                ) : (
                                  <span className="text-[#F27474]">✖ Falla</span>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </section>
              )}
            </>
          ) : selectedLab.id === 'lab_thermo_einstein' ? (
            /* =====================================================================
             * LAB 02: TERMODINÁMICA DISCRETA (LUT 3972 B · NIST SRM 720 / JANAF / CODATA)
             * ===================================================================== */
            <ThermoEinsteinLabSection />
          ) : selectedLab.id === 'lab_collider_126' ? (
            /* =====================================================================
             * LAB 03: COLISIONADOR DE FUSIÓN SIMÉTRICA — ELEMENTO 126 Y 3ER FACTOR
             * ===================================================================== */
            <Collider126LabSection />
          ) : selectedLab.id === 'lab_fhp_poiseuille' ? (
            /* =====================================================================
             * LAB 04: FLUIDOS RETICULARES FHP-I (NIVEL 2 · OPCIÓN B + CN1–CN3)
             * ===================================================================== */
            <FhpLab04Section
              onOpenSimulator={onNavigateTab ? () => onNavigateTab('fhp_fluid') : undefined}
            />
          ) : selectedLab.id === 'lab_lc_tank_delta0' ? (
            /* =====================================================================
             * LAB 05: CONSERVACIÓN Δ = 0 — KIRCHHOFF DC/CO2 (5A) Y TANQUE L-C (5B)
             * ===================================================================== */
            <KirchhoffLcLabSection />
          ) : (
            /* =====================================================================
             * OTROS LABORATORIOS DEL MENÚ (FHP-I, TANQUE LC O HIPÓTESIS CREADAS)
             * ===================================================================== */
            <section className="bg-[#111B2E] border border-[#21304D] rounded-md p-6 space-y-6">
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-[#21304D]">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-[#9BA8BF]">
                    <span className="text-[#DFAA5B]">{selectedLab.code}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedLab.level}</span>
                    <span aria-hidden="true">·</span>
                    <span>{selectedLab.domain}</span>
                  </div>
                  <h2 className="mt-1 text-2xl font-semibold text-[#F2ECE1]">{selectedLab.title}</h2>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {selectedLab.linkedTab && onNavigateTab && (
                    <button
                      type="button"
                      onClick={() => onNavigateTab(selectedLab.linkedTab!)}
                      className="inline-flex items-center gap-1.5 min-h-[40px] px-4 py-2 rounded bg-[#DFAA5B] hover:bg-[#E9BC74] text-[#0A101D] text-xs font-mono font-semibold cursor-pointer"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      <span>Abrir simulador integrado</span>
                    </button>
                  )}

                  {!selectedLab.isBuiltin && (
                    <>
                      <select
                        value={selectedLab.status}
                        onChange={(e) =>
                          handleUpdateCustomStatus(
                            selectedLab.id,
                            e.target.value as HypothesisStatus
                          )
                        }
                        aria-label="Cambiar estado de la hipótesis"
                        className="min-h-[40px] px-3 rounded bg-[#0A101D] border border-[#384D73] text-xs font-mono text-[#F2ECE1] cursor-pointer"
                      >
                        <option value="pendiente">Estado: Pendiente</option>
                        <option value="en_prueba">Estado: En prueba</option>
                        <option value="aprobada">Estado: Aprobada</option>
                        <option value="refutada">Estado: Refutada</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => openEditCustomLab(selectedLab)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded border border-[#384D73] hover:bg-[#17243C] text-xs font-mono text-[#F2ECE1] cursor-pointer"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        <span>Editar ficha</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCustomLab(selectedLab.id)}
                        className="inline-flex items-center gap-1.5 min-h-[40px] px-3 py-2 rounded border border-[#F27474]/50 hover:bg-[#2D1418] text-xs font-mono text-[#F27474] cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        <span>Eliminar</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Ficha de Puente de 5 Campos */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
                  <div className="text-xs font-mono text-[#DFAA5B]">
                    Campo 1 · Estándar del instrumento
                  </div>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    {selectedLab.campo1Instrumento}
                  </p>
                </div>
                <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
                  <div className="text-xs font-mono text-[#DFAA5B]">
                    Campo 2 · Espejo de ida (adimensional)
                  </div>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    {selectedLab.campo2EspejoIda}
                  </p>
                </div>
                <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
                  <div className="text-xs font-mono text-[#DFAA5B]">
                    Campo 3 · Regla discreta del motor
                  </div>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    {selectedLab.campo3ReglaDiscreta}
                  </p>
                </div>
                <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
                  <div className="text-xs font-mono text-[#7CC4E8]">
                    Campo 4 · Criterio de fallo / falsación
                  </div>
                  <p className="text-sm text-[#CBD5E1] leading-relaxed">
                    {selectedLab.campo4CriterioFallo}
                  </p>
                </div>
              </div>

              <div className="bg-[#0A101D] border border-[#21304D] rounded p-4 space-y-1.5">
                <div className="text-xs font-mono text-[#9BA8BF]">
                  Campo 5 · Notas de contraste, resultados y límites
                </div>
                <p className="text-sm text-[#CBD5E1] leading-relaxed">
                  {selectedLab.campo5ContrasteNotas}
                </p>
              </div>
            </section>
          )}
        </div>
      </div>
    </div>
  );
};
