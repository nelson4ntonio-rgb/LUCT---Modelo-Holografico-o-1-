/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * CAPÍTULO 2: SIMULADOR DE FLUIDOS FHP-I EN Z7* + BANCO DE PRUEBAS PARA PROGRAMADORES (BCI & KERNEL)
 * - Totalmente independiente del conversor 2D a 3D (módulo puro luct_fhp_fluid_engine.ts).
 * - Nodos discretos de 6 bits (doble búfer Uint8Array), LUT_COLISION6 exacta y rebote bounce-back.
 */

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  StepForward,
  Eraser,
  Pencil,
  CheckCircle2,
  AlertTriangle,
  FlaskConical,
  Cpu,
  Download,
  Layers,
  Archive,
  FileText,
} from 'lucide-react';
import {
  downloadComparativeAuditReportMd,
  downloadGithubZenodoReleaseZip,
  downloadUnifiedAutomataC,
  downloadUnifiedAutomataH,
} from '../utils/zenodoGithubBundle';
import { Positional108bLabSection } from './Positional108bLabSection';
import {
  FhpCollisionMode,
  FhpCollisionRegime,
  FhpObstaclePreset,
  FhpSimulationState,
  FhpPoiseuilleStats,
  FHP_DEFAULT_NX,
  FHP_DEFAULT_NY,
  FHP_DEFAULT_DENSITY,
  FHP_DEFAULT_FORCING_PERMILLE,
  FHP_Z7_DIRECTORS,
  LUT_COLISION6,
  auditFhpCollisionLut,
  auditAllFhpCollisionLuts,
  createFhpSimulation,
  stepFhpSimulation,
  paintFhpObstacleBrush,
  setFhpObstaclePreset,
  setFhpClutchEngaged,
  resetFhpAveragingWindow,
  computeFhpPoiseuilleStats,
} from '../kernel/luct_fhp_fluid_engine';
import { runTelarToroidal108bAudit } from '../kernel/luct_telar_toroidal_108b_engine';

type LabSection = 'fluid' | 'bci_tests' | 'positional_108b';
type BrushTool = 'wall' | 'erase';

export const FhpFluidSimulatorView: React.FC = () => {
  const [section, setSection] = useState<LabSection>('fluid');

  // Parámetros de simulación FHP-I (Clásico 5/64 +60° por defecto)
  const [collisionMode, setCollisionMode] = useState<FhpCollisionMode>('deterministic');
  const [collisionRegime, setCollisionRegime] = useState<FhpCollisionRegime>('classic');
  const [obstaclePreset, setObstaclePreset] = useState<FhpObstaclePreset>('poiseuille');
  const [clutchEngaged, setClutchEngaged] = useState<boolean>(true);
  const [density, setDensity] = useState<number>(FHP_DEFAULT_DENSITY);
  const [forcingPermille, setForcingPermille] = useState<number>(FHP_DEFAULT_FORCING_PERMILLE);
  const [stepsPerFrame, setStepsPerFrame] = useState<number>(16);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [showVelocityVectors, setShowVelocityVectors] = useState<boolean>(true);

  // Herramientas de dibujo de paredes / obstáculos
  const [brushTool, setBrushTool] = useState<BrushTool>('wall');
  const [brushRadius, setBrushRadius] = useState<number>(2);
  const [hoverNode, setHoverNode] = useState<{
    x: number;
    y: number;
    bits: number;
    isWall: boolean;
  } | null>(null);

  // Estado mutable del motor en ref para cero re-asignaciones en 60 FPS
  const simRef = useRef<FhpSimulationState>(
    createFhpSimulation({
      nx: FHP_DEFAULT_NX,
      ny: FHP_DEFAULT_NY,
      density: FHP_DEFAULT_DENSITY,
      forcingPermille: FHP_DEFAULT_FORCING_PERMILLE,
      mode: 'deterministic',
      regime: 'classic',
      preset: 'poiseuille',
      clutchEngaged: true,
    })
  );

  const [stats, setStats] = useState<FhpPoiseuilleStats>(() =>
    computeFhpPoiseuilleStats(simRef.current)
  );

  const latticeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);
  const transientStageRef = useRef<number>(0);

  // Estado del panel Programadores (Núcleo Único C99 + Aduana 504 + LUT 6-bit)
  const [customSignalInput, setCustomSignalInput] = useState<string>('40');
  const [lutAudit] = useState(() => auditFhpCollisionLut('classic'));
  const [allLutsAudit] = useState(() => auditAllFhpCollisionLuts());
  const [unifiedAudit] = useState(() => runTelarToroidal108bAudit());

  const renderLatticeCanvas = useCallback(() => {
    const canvas = latticeCanvasRef.current;
    const sim = simRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const { nx, ny, grid, walls } = sim;
    const w = canvas.width;
    const h = canvas.height;
    const cellW = w / nx;
    const cellH = h / ny;

    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);

    // 1. Renderizar nodos de fluido (velocidad local / densidad) y paredes bounce-back
    for (let y = 0; y < ny; y++) {
      const shiftX = (y & 1) * (cellW * 0.45);
      const rowOff = y * nx;
      const py = y * cellH;
      for (let x = 0; x < nx; x++) {
        const idx = rowOff + x;
        const px = x * cellW + shiftX;

        if (walls[idx] !== 0) {
          ctx.fillStyle = y === 0 || y === ny - 1 ? '#334155' : '#b45309';
          ctx.fillRect(px, py, Math.ceil(cellW), Math.ceil(cellH));
          if (y > 0 && y < ny - 1 && ((x + y) & 1) === 0) {
            ctx.fillStyle = '#f59e0b';
            ctx.fillRect(px + 1, py + 1, Math.max(1, cellW - 2), Math.max(1, cellH - 2));
          }
          continue;
        }

        const s = grid[idx];
        if (s === 0) continue;

        const n0 = s & 1;
        const n1 = (s >> 1) & 1;
        const n2 = (s >> 2) & 1;
        const n3 = (s >> 3) & 1;
        const n4 = (s >> 4) & 1;
        const n5 = (s >> 5) & 1;
        const count = n0 + n1 + n2 + n3 + n4 + n5;
        const vx = n0 - n3 + 0.5 * (n1 - n2 - n4 + n5);

        // Escala perceptual cian/esmeralda/ámbar según flujo longitudinal u_x
        if (vx > 0.25) {
          const intensity = Math.min(1, vx / 2.2);
          const r = Math.round(6 + intensity * 30);
          const g = Math.round(130 + intensity * 120);
          const b = Math.round(190 + intensity * 65);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
        } else if (vx < -0.25) {
          const intensity = Math.min(1, -vx / 2.0);
          const r = Math.round(140 + intensity * 100);
          const g = Math.round(70 + intensity * 40);
          const b = Math.round(45);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
        } else {
          const lum = 24 + count * 14;
          ctx.fillStyle = `rgb(14, ${lum + 28}, ${lum + 54})`;
        }
        ctx.fillRect(px, py, Math.max(1.5, cellW * 0.92), Math.max(1.5, cellH * 0.92));
      }
    }

    // 2. Superposición de vectores de velocidad promediados por celda gruesa
    if (showVelocityVectors) {
      const bxSize = nx >= 256 ? 12 : 8;
      const bySize = 4;
      ctx.strokeStyle = 'rgba(248, 250, 252, 0.72)';
      ctx.lineWidth = 1.1;

      for (let by = 2; by < ny - 2; by += bySize) {
        for (let bx = 2; bx < nx - 2; bx += bxSize) {
          let sumVx = 0;
          let sumVy = 0;
          let fluidN = 0;

          for (let dy = 0; dy < bySize && by + dy < ny - 1; dy++) {
            for (let dx = 0; dx < bxSize && bx + dx < nx; dx++) {
              const idx = (by + dy) * nx + (bx + dx);
              if (walls[idx] !== 0) continue;
              fluidN++;
              const s = grid[idx];
              const n0 = s & 1;
              const n1 = (s >> 1) & 1;
              const n2 = (s >> 2) & 1;
              const n3 = (s >> 3) & 1;
              const n4 = (s >> 4) & 1;
              const n5 = (s >> 5) & 1;
              sumVx += n0 - n3 + 0.5 * (n1 - n2 - n4 + n5);
              sumVy += 0.866 * (n1 + n2 - n4 - n5);
            }
          }

          if (fluidN === 0) continue;
          const mvx = sumVx / fluidN;
          const mvy = sumVy / fluidN;
          const mag = Math.hypot(mvx, mvy);
          if (mag < 0.04) continue;

          const cxPx = (bx + bxSize * 0.5) * cellW;
          const cyPx = (by + bySize * 0.5) * cellH;
          const scale = 28;
          const tx = cxPx + mvx * scale;
          const ty = cyPx + mvy * scale;

          ctx.beginPath();
          ctx.moveTo(cxPx, cyPx);
          ctx.lineTo(tx, ty);
          ctx.stroke();

          const angle = Math.atan2(ty - cyPx, tx - cxPx);
          ctx.beginPath();
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx - 4 * Math.cos(angle - 0.55), ty - 4 * Math.sin(angle - 0.55));
          ctx.moveTo(tx, ty);
          ctx.lineTo(tx - 4 * Math.cos(angle + 0.55), ty - 4 * Math.sin(angle + 0.55));
          ctx.stroke();
        }
      }
    }
  }, [showVelocityVectors]);

  // Sincronizar cambios de modo, régimen y forzado con el simulador activo
  useEffect(() => {
    simRef.current.mode = collisionMode;
    resetFhpAveragingWindow(simRef.current);
  }, [collisionMode]);

  useEffect(() => {
    simRef.current.regime = collisionRegime;
    resetFhpAveragingWindow(simRef.current);
  }, [collisionRegime]);

  useEffect(() => {
    simRef.current.forcingPermille = forcingPermille;
  }, [forcingPermille]);

  // Bucle de animación en tiempo real
  useEffect(() => {
    let rafId = 0;
    let frameCounter = 0;

    const tick = () => {
      if (isRunning && section === 'fluid') {
        const sim = simRef.current;
        stepFhpSimulation(sim, stepsPerFrame);
        if (transientStageRef.current === 0 && sim.stepCount >= 4000) {
          resetFhpAveragingWindow(sim);
          transientStageRef.current = 1;
        } else if (transientStageRef.current === 1 && sim.stepCount >= 12000) {
          resetFhpAveragingWindow(sim);
          transientStageRef.current = 2;
        }
        renderLatticeCanvas();
        frameCounter++;
        if (frameCounter % 10 === 0) {
          setStats(computeFhpPoiseuilleStats(sim));
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    renderLatticeCanvas();
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning, stepsPerFrame, section, renderLatticeCanvas]);

  const handleResetSimulation = useCallback(
    (
      nextPreset?: FhpObstaclePreset,
      nextDensity?: number,
      nextClutch?: boolean,
      nextRegime?: FhpCollisionRegime
    ) => {
      const targetPreset = nextPreset ?? obstaclePreset;
      const targetDensity = nextDensity ?? density;
      const targetClutch = nextClutch ?? clutchEngaged;
      const targetRegime = nextRegime ?? collisionRegime;
      transientStageRef.current = 0;
      simRef.current = createFhpSimulation({
        nx: FHP_DEFAULT_NX,
        ny: FHP_DEFAULT_NY,
        density: targetDensity,
        forcingPermille,
        mode: collisionMode,
        regime: targetRegime,
        preset: targetPreset,
        clutchEngaged: targetClutch,
      });
      renderLatticeCanvas();
      setStats(computeFhpPoiseuilleStats(simRef.current));
    },
    [
      obstaclePreset,
      density,
      clutchEngaged,
      collisionRegime,
      forcingPermille,
      collisionMode,
      renderLatticeCanvas,
    ]
  );

  const handleApplyPreset = (preset: FhpObstaclePreset) => {
    const res = setFhpObstaclePreset(simRef.current, preset);
    if (res.applied) {
      setObstaclePreset(preset);
      transientStageRef.current = 0;
    }
    renderLatticeCanvas();
    setStats(computeFhpPoiseuilleStats(simRef.current));
  };

  const handleToggleClutch = () => {
    const next = !clutchEngaged;
    const res = setFhpClutchEngaged(simRef.current, next);
    if (res.applied) {
      setClutchEngaged(next);
      transientStageRef.current = 0;
    }
    renderLatticeCanvas();
    setStats(computeFhpPoiseuilleStats(simRef.current));
  };

  const handleStepOnce = (countSteps: number) => {
    const sim = simRef.current;
    stepFhpSimulation(sim, countSteps);
    if (transientStageRef.current === 0 && sim.stepCount >= 4000) {
      resetFhpAveragingWindow(sim);
      transientStageRef.current = 1;
    } else if (transientStageRef.current === 1 && sim.stepCount >= 12000) {
      resetFhpAveragingWindow(sim);
      transientStageRef.current = 2;
    }
    renderLatticeCanvas();
    setStats(computeFhpPoiseuilleStats(sim));
  };

  const handleCanvasPointer = (
    e: React.PointerEvent<HTMLCanvasElement>,
    applyPaint: boolean
  ) => {
    const canvas = latticeCanvasRef.current;
    const sim = simRef.current;
    if (!canvas) return;

    const rect = canvas.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;
    const gx = Math.max(0, Math.min(sim.nx - 1, Math.floor(normX * sim.nx)));
    const gy = Math.max(0, Math.min(sim.ny - 1, Math.floor(normY * sim.ny)));

    const idx = gy * sim.nx + gx;
    setHoverNode({
      x: gx,
      y: gy,
      bits: sim.grid[idx],
      isWall: sim.walls[idx] !== 0,
    });

    if (applyPaint) {
      paintFhpObstacleBrush(sim, gx, gy, brushRadius, brushTool === 'wall');
      renderLatticeCanvas();
      setStats(computeFhpPoiseuilleStats(sim));
    }
  };

  const triggerDownload = (filename: string, content: string, mime = 'text/plain;charset=utf-8') => {
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleExportPoiseuilleCsv = () => {
    const lines = ['y,u_medido,u_teorico_parabola'];
    for (let y = 0; y < stats.uProfile.length; y++) {
      lines.push(`${y},${stats.uProfile[y].toFixed(6)},${stats.uTheoretical[y].toFixed(6)}`);
    }
    triggerDownload(`perfil_poiseuille_${collisionMode}.csv`, lines.join('\n'), 'text/csv;charset=utf-8');
  };

  // Construcción de puntos SVG para el perfil u_x(y) (soporta escala positiva y bipolar con signo)
  const chartW = 460;
  const chartH = 290;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  const isBipolarMode =
    obstaclePreset === 'bipolar' ||
    obstaclePreset === 'rotor_free' ||
    obstaclePreset === 'rotor_clutch' ||
    obstaclePreset === 'telar_f5f7_f6';

  let absMaxU = 0.08;
  let hasNegativeU = false;
  for (let y = 0; y < stats.uProfile.length; y++) {
    const absM = Math.abs(stats.uProfile[y]);
    const absT = Math.abs(stats.uTheoretical[y]);
    if (absM > absMaxU) absMaxU = absM;
    if (absT > absMaxU) absMaxU = absT;
    if (stats.uProfile[y] < -0.002 || stats.uTheoretical[y] < -0.002) {
      hasNegativeU = true;
    }
  }
  const boundPlotU = Math.max(0.1, Math.ceil(absMaxU * 1.15 * 20) / 20);
  const minPlotU = isBipolarMode || hasNegativeU ? -boundPlotU : 0;
  const maxPlotU = boundPlotU;
  const spanPlotU = Math.max(1e-6, maxPlotU - minPlotU);
  const zeroLineX = padL + ((0 - minPlotU) / spanPlotU) * plotW;

  const measuredPolyline = Array.from(stats.uProfile)
    .map((u, y) => {
      const px = padL + Math.max(0, Math.min(1, (u - minPlotU) / spanPlotU)) * plotW;
      const py = padT + (y / (stats.uProfile.length - 1)) * plotH;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');

  const theoreticalPolyline = Array.from(stats.uTheoretical)
    .map((u, y) => {
      const px = padL + Math.max(0, Math.min(1, (u - minPlotU) / spanPlotU)) * plotW;
      const py = padT + (y / (stats.uTheoretical.length - 1)) * plotH;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');

  const parsedSignal = Number.parseInt(customSignalInput.trim() || '0', 10);
  const safeProbeN = Number.isFinite(parsedSignal) ? Math.max(0, parsedSignal) >>> 0 : 0;
  const aduanaProbe = {
    n: safeProbeN,
    inRange: safeProbeN <= 4032,
    colMod9: safeProbeN % 9,
    qOct: safeProbeN >>> 3,
    rOct: safeProbeN & 0x07,
    tMod7: safeProbeN % 7,
    mod504: safeProbeN % 504,
    estado:
      safeProbeN > 4032
        ? 'ADUANA_RANGO_INSUFICIENTE (> 4032)'
        : safeProbeN % 9 === 0 && safeProbeN % 7 === 0
        ? 'ADUANA_REPOSO_CIERRE_C9 (div 9 y 7)'
        : safeProbeN % 9 === 3 || safeProbeN % 9 === 6
        ? `ADUANA_ENLACE_DUCTO (C${safeProbeN % 9})`
        : ((safeProbeN >>> 3) & 0x07) === 5
        ? 'ADUANA_ACTIVO_CONTRACCION (3/2, Q%8==5)'
        : 'ADUANA_ACTIVO_REDISTRIB (flujo 10/7)',
  };

  const t0Conserved = stats.deltaParticles === 0;

  return (
    <div className="space-y-4 text-slate-100">
      {/* Cinta superior del laboratorio (Título + Navegación Programadores) */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono">
            <span>Capítulo 2 · Gas Reticular FHP-I en Z7*</span>
            <span aria-hidden="true">·</span>
            <span>Espacio Programadores</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              Doble búfer Uint8Array ({stats.bufferBytes.toLocaleString()} bytes)
            </span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-white">
            Simulador de Fluidos FHP-I
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg self-start lg:self-auto">
          <button
            type="button"
            onClick={() => setSection('fluid')}
            className={`px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1.5 ${
              section === 'fluid'
                ? 'bg-cyan-500 text-slate-950 font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <FlaskConical className="w-3.5 h-3.5" />
            <span>Simulador de Fluidos FHP-I</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('bci_tests')}
            className={`px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1.5 ${
              section === 'bci_tests'
                ? 'bg-amber-400 text-slate-950 font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Cpu className="w-3.5 h-3.5" />
            <span>Programadores: Núcleo Único C99</span>
          </button>
          <button
            type="button"
            onClick={() => setSection('positional_108b')}
            className={`px-3.5 py-2 rounded-md text-xs font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors flex items-center gap-1.5 ${
              section === 'positional_108b'
                ? 'bg-emerald-400 text-slate-950 font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            <Layers className="w-3.5 h-3.5" />
            <span>Telar 108B · Flujos 2D/3D</span>
          </button>
        </div>
      </div>

      {/* Nota arquitectónica obligatoria (Desacoplamiento 6 bits vs 9 bytes + Alcance Navier-Stokes) */}
      <div className="bg-slate-900/80 border border-slate-800 rounded-xl px-4 py-3 text-xs text-slate-300 leading-relaxed flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <strong className="text-cyan-300">Aclaración de desacoplamiento y alcance físico:</strong>{' '}
          Este módulo opera sobre nodos discretos de <strong className="text-white">6 bits</strong>{' '}
          (<span className="font-mono">Uint8Array</span>, 1 byte/nodo) formalmente desacoplados del
          motor de célula autoportante de 9 bytes, y simula flujo laminar incompresible en el límite
          de bajo número de Mach (sin reclamar solución analítica 3D de Navier-Stokes).
        </div>
        <div className="font-mono text-[11px] text-slate-400 shrink-0 tabular-nums">
          Z7* = &#123;{FHP_Z7_DIRECTORS.join(', ')}&#125; · Rebotes = &#123;3,4,5,0,1,2&#125;
        </div>
      </div>

      {section === 'fluid' ? (
        <>
          {/* Cinta de telemetría principal: Test T0 + Poiseuille T2 + Continuidad T1 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
            <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
              <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
                Test T0 · Conservación de Masa
              </div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums min-w-0">
                <span className="text-2xl font-bold text-white">
                  {stats.currentParticles.toLocaleString()}
                </span>
                <span className="text-xs text-slate-400 truncate">
                  / {stats.initialParticles.toLocaleString()} part.
                </span>
              </div>
              <div
                className={`mt-1 text-xs font-mono tabular-nums flex items-center gap-1.5 min-w-0 ${
                  t0Conserved ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {t0Conserved ? (
                  <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                ) : (
                  <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                )}
                <span className="truncate whitespace-nowrap">
                  Δ = {stats.deltaParticles} ({t0Conserved ? '100% Conservación' : 'Desviación'})
                  {collisionMode === 'deterministic' ? ` · rng=${stats.deterministicRngCalls}` : ''}
                </span>
              </div>
              {stats.lastMutation?.blockedByCapacity && (
                <div className="mt-1 text-[11px] font-mono text-amber-300 truncate" title={stats.lastMutation.message}>
                  Guarda: bloqueo seguro (&gt; 6×nodos)
                </div>
              )}
            </div>

            <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
              <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
                {obstaclePreset === 'rotor_clutch'
                  ? 'Acople Chaveta · Canal Ext.'
                  : obstaclePreset === 'telar_f5f7_f6'
                  ? 'Telar 12×9 · Pedaleo F5↔F7'
                  : isBipolarMode
                  ? 'Par Bipolar · Torque Interno'
                  : 'Test T2 · Ajuste Parabólico R²'}
              </div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums min-w-0">
                <span className="text-2xl font-bold text-cyan-300">
                  {obstaclePreset === 'rotor_clutch'
                    ? stats.uExternalChannel.toFixed(5)
                    : isBipolarMode
                    ? stats.torqueMetric.toFixed(2)
                    : stats.rSquared.toFixed(4)}
                </span>
                <span className="text-xs text-slate-400 truncate">
                  {obstaclePreset === 'rotor_clutch'
                    ? '0% forz. ext.'
                    : obstaclePreset === 'telar_f5f7_f6'
                    ? 'circ. F5↔F7'
                    : isBipolarMode
                    ? 'torque'
                    : 'meta ≥ 0.9850'}
                </span>
              </div>
              <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums truncate whitespace-nowrap">
                {obstaclePreset === 'rotor_clutch'
                  ? `Chaveta: ${clutchEngaged ? 'ANCLADA' : 'SUELTA'} · Tq: ${stats.torqueMetric.toFixed(1)}`
                  : obstaclePreset === 'telar_f5f7_f6'
                  ? `v_y Pedaleo izq/der: ${stats.vGateLeft.toFixed(3)} / ${stats.vGateRight.toFixed(3)}`
                  : isBipolarMode
                  ? `R² sup: ${stats.rSquared.toFixed(4)} · vF6: ${stats.vGateRight.toFixed(3)}`
                  : `u_max/u_med: ${stats.uRatioMaxMean.toFixed(3)} (2D: 1.500)`}
              </div>
            </div>

            <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
              <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
                {obstaclePreset === 'telar_f5f7_f6'
                  ? 'Brazos F1..F5 (+X) / F7..F12 (-X)'
                  : isBipolarMode
                  ? 'Brazos Rotor (+X / -X)'
                  : 'Velocidad Longitudinal u_x'}
              </div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums min-w-0">
                <span className="text-2xl font-bold text-white">
                  {isBipolarMode ? stats.uSupPeak.toFixed(4) : stats.uMax.toFixed(4)}
                </span>
                <span className="text-xs text-slate-400 truncate">
                  {isBipolarMode ? 'u_sup (+X)' : 'u_max'}
                </span>
              </div>
              <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums truncate whitespace-nowrap">
                {isBipolarMode
                  ? `u_inf: ${stats.uInfPeak.toFixed(4)} · u_med: ${stats.uMean.toFixed(4)}`
                  : `u_med: ${stats.uMean.toFixed(4)} · Flujo: ${stats.throatFluxRatio.toFixed(3)}`}
              </div>
            </div>

            <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
              <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
                Pasos y Memoria Plana
              </div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums min-w-0">
                <span className="text-2xl font-bold text-amber-300">
                  {stats.stepCount.toLocaleString()}
                </span>
                <span className="text-xs text-slate-400 truncate">pasos</span>
              </div>
              <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums truncate whitespace-nowrap">
                {(stats.bufferBytes / 1024).toFixed(1)} KB · Vent: {stats.avgSamples.toLocaleString()}
              </div>
            </div>
          </div>

          {/* Consola dividida asimétrica: Controles a la izquierda, Lienzo + Perfil a la derecha */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Columna de parámetros y herramientas (4 cols) */}
            <div className="lg:col-span-4 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-5">
              {/* Modo de colisión */}
              <div className="space-y-2">
                <label className="block text-xs font-semibold text-slate-300">
                  Operador de Colisión FHP-I
                </label>
                <div className="grid grid-cols-1 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCollisionMode('deterministic')}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs font-mono cursor-pointer transition-colors ${
                      collisionMode === 'deterministic'
                        ? 'bg-cyan-500/15 border-cyan-400 text-cyan-200 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    Determinista Quiral (Z7* · +60° fijo)
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollisionMode('stochastic')}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs font-mono cursor-pointer transition-colors ${
                      collisionMode === 'stochastic'
                        ? 'bg-amber-500/15 border-amber-400 text-amber-200 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    Estocástico (FHP-I 1986 · ±60° 50/50)
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 font-mono">
                  {collisionMode === 'deterministic'
                    ? 'Forzado modular determinista (0 rng)'
                    : 'Forzado LCG estocástico (referencia viscosidad)'}
                </p>
              </div>

              {/* Régimen de colisión 6-bit (Clásico por defecto vs Extendido comparativo) */}
              <div className="pt-4 border-t border-slate-800 space-y-2">
                <label className="block text-xs font-semibold text-slate-300">
                  Régimen de Colisión 6-bit (64/64 exacto)
                </label>
                <div className="grid grid-cols-1 gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCollisionRegime('classic')}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs font-mono cursor-pointer transition-colors ${
                      collisionRegime === 'classic'
                        ? 'bg-cyan-500/15 border-cyan-400 text-cyan-200 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    FHP-I Clásico (5/64 · +60° fijo) [Defecto]
                  </button>
                  <button
                    type="button"
                    onClick={() => setCollisionRegime('extended')}
                    className={`w-full text-left px-3 py-2 rounded-lg border text-xs font-mono cursor-pointer transition-colors ${
                      collisionRegime === 'extended'
                        ? 'bg-emerald-500/15 border-emerald-400 text-emerald-200 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    FHP Extendido (20/64 · ±60° paridad + esp.)
                  </button>
                </div>
                <p className="text-[11px] text-slate-400 font-mono">
                  {collisionRegime === 'classic'
                    ? 'LUT clásica: 0x09 → 0x12 → 0x24 · 0x15 ↔ 0x2A'
                    : 'LUT extendida: +12 espectador +3 duales 4c · ±60° ((x+y+t)&1)'}
                </p>
              </div>

              {/* Dibujo de paredes y obstáculos */}
              <div className="pt-4 border-t border-slate-800 space-y-2.5">
                <label className="block text-xs font-semibold text-slate-300">
                  Paredes y Obstáculos (Bounce-Back)
                </label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setBrushTool('wall')}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      brushTool === 'wall'
                        ? 'bg-amber-500 text-slate-950 border-amber-400 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Dibujar Pared</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setBrushTool('erase')}
                    className={`px-3 py-2 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      brushTool === 'erase'
                        ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-bold'
                        : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    <span>Borrar</span>
                  </button>
                </div>

                <div className="flex items-center justify-between gap-3 text-xs text-slate-400">
                  <span>Radio de pincel: {brushRadius} nodos</span>
                  <input
                    type="range"
                    min={1}
                    max={5}
                    step={1}
                    value={brushRadius}
                    onChange={(e) => setBrushRadius(Number(e.target.value))}
                    className="w-28 accent-amber-400 cursor-pointer"
                  />
                </div>

                <div className="space-y-1.5 pt-1">
                  <span className="block text-[11px] text-slate-400">
                    Geometrías rápidas del canal:
                  </span>
                  <div className="grid grid-cols-1 gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleApplyPreset('poiseuille')}
                      className={`px-3 py-1.5 rounded-lg border text-xs text-left cursor-pointer transition-colors ${
                        obstaclePreset === 'poiseuille'
                          ? 'bg-slate-800 border-cyan-500 text-white font-semibold'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      Canal Limpio (Poiseuille clásico)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPreset('throat')}
                      className={`px-3 py-1.5 rounded-lg border text-xs text-left cursor-pointer transition-colors ${
                        obstaclePreset === 'throat'
                          ? 'bg-slate-800 border-cyan-500 text-white font-semibold'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      Estrechamiento / Garganta (Venturi)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPreset('block')}
                      className={`px-3 py-1.5 rounded-lg border text-xs text-left cursor-pointer transition-colors ${
                        obstaclePreset === 'block'
                          ? 'bg-slate-800 border-cyan-500 text-white font-semibold'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      Bloque Central en el Canal
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPreset('bipolar')}
                      className={`px-3 py-1.5 rounded-lg border text-xs text-left cursor-pointer transition-colors ${
                        obstaclePreset === 'bipolar'
                          ? 'bg-slate-800 border-emerald-400 text-emerald-200 font-semibold'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      Canal Bipolar en S (F7 central + -F)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPreset('rotor_free')}
                      className={`px-3 py-1.5 rounded-lg border text-xs text-left cursor-pointer transition-colors ${
                        obstaclePreset === 'rotor_free'
                          ? 'bg-slate-800 border-emerald-400 text-emerald-200 font-semibold'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      Rotor Cerrado (Rodamiento Libre)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPreset('rotor_clutch')}
                      className={`px-3 py-1.5 rounded-lg border text-xs text-left cursor-pointer transition-colors ${
                        obstaclePreset === 'rotor_clutch'
                          ? 'bg-slate-800 border-amber-400 text-amber-200 font-semibold'
                          : 'bg-slate-900/70 border-slate-800 text-slate-400 hover:text-white'
                      }`}
                    >
                      Rotor + Chaveta Acoplada (Tracción Externa)
                    </button>
                    <button
                      type="button"
                      onClick={() => handleApplyPreset('telar_f5f7_f6')}
                      className={`px-3 py-1.5 rounded-lg border text-xs text-left cursor-pointer transition-colors ${
                        obstaclePreset === 'telar_f5f7_f6'
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                          : 'bg-slate-900/70 border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      Telar 12×9 Actualizado (C1/C9 + F5↔F7 + Válvula C5)
                    </button>
                  </div>

                  {obstaclePreset === 'rotor_clutch' && (
                    <div className="pt-2">
                      <button
                        type="button"
                        onClick={handleToggleClutch}
                        className={`w-full px-3 py-2 rounded-lg border text-xs font-mono font-bold cursor-pointer transition-colors ${
                          clutchEngaged
                            ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                            : 'bg-slate-900 border-cyan-500/60 text-cyan-300'
                        }`}
                      >
                        {clutchEngaged
                          ? 'Chaveta: ANCLADA (Acople abierto y=43)'
                          : 'Chaveta: SUELTA (Rotor aislado y=43)'}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Densidad, forzado y velocidad de ejecución */}
              <div className="pt-4 border-t border-slate-800 space-y-3 text-xs">
                <div className="space-y-1">
                  <div className="flex justify-between font-mono tabular-nums text-slate-300">
                    <span>Densidad inicial (d):</span>
                    <span>{density.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={0.55}
                    step={0.05}
                    value={density}
                    onChange={(e) => {
                      const nextD = Number(e.target.value);
                      setDensity(nextD);
                      handleResetSimulation(obstaclePreset, nextD);
                    }}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-mono tabular-nums text-slate-300">
                    <span>Forzado longitudinal (bajo Mach):</span>
                    <span>
                      {(forcingPermille / 10).toFixed(2)}% ({Math.round(forcingPermille * 10)}/10000)
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.5}
                    max={15}
                    step={0.5}
                    value={forcingPermille}
                    onChange={(e) => setForcingPermille(Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <div className="space-y-1">
                  <div className="flex justify-between font-mono tabular-nums text-slate-300">
                    <span>Pasos por cuadro:</span>
                    <span>{stepsPerFrame}x</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={36}
                    step={1}
                    value={stepsPerFrame}
                    onChange={(e) => setStepsPerFrame(Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                </div>

                <label className="flex items-center gap-2 text-slate-300 cursor-pointer pt-1">
                  <input
                    type="checkbox"
                    checked={showVelocityVectors}
                    onChange={(e) => setShowVelocityVectors(e.target.checked)}
                    className="accent-cyan-400"
                  />
                  <span>Mostrar flechas de velocidad u(x, y)</span>
                </label>
              </div>

              {/* Barra de control inferior */}
              <div className="pt-4 border-t border-slate-800 space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setIsRunning((v) => !v)}
                    className={`px-3 py-2 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors ${
                      isRunning
                        ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                        : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                    }`}
                  >
                    {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                    <span>{isRunning ? 'Pausar' : 'Reanudar'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleResetSimulation()}
                    className="px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Reiniciar</span>
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => handleStepOnce(1000)}
                    className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 text-xs font-mono font-semibold flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <StepForward className="w-3.5 h-3.5" />
                    <span>+1,000 Pasos</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      transientStageRef.current = 2;
                      resetFhpAveragingWindow(simRef.current);
                      setStats(computeFhpPoiseuilleStats(simRef.current));
                    }}
                    className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-medium cursor-pointer transition-colors"
                  >
                    Limpiar Promedio
                  </button>
                </div>
              </div>
            </div>

            {/* Columna derecha: Lienzo de retícula hexagonal + Gráfico Poiseuille (8 cols) */}
            <div className="lg:col-span-8 space-y-4">
              {/* Lienzo de Retícula Hexagonal 128 x 64 */}
              <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Retícula Hexagonal FHP-I ({FHP_DEFAULT_NX} × {FHP_DEFAULT_NY} nodos)
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Haz clic o arrastra sobre el canal para {brushTool === 'wall' ? 'dibujar paredes' : 'borrar obstáculos'}.
                    </p>
                  </div>
                  <div className="font-mono text-[11px] text-slate-300 tabular-nums whitespace-nowrap shrink-0">
                    {hoverNode
                      ? `(${hoverNode.x}, ${hoverNode.y}) · ${
                          hoverNode.isWall
                            ? 'PARED [REBOTE]'
                            : `0x${hoverNode.bits.toString(16).toUpperCase().padStart(2, '0')} (${hoverNode.bits
                                .toString(2)
                                .padStart(6, '0')})`
                        }`
                      : 'Pasa el cursor sobre la malla'}
                  </div>
                </div>

                <div className="border border-slate-800 rounded-lg overflow-hidden bg-[#07090e]">
                  <canvas
                    ref={latticeCanvasRef}
                    width={960}
                    height={288}
                    onPointerDown={(e) => {
                      isDrawingRef.current = true;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      handleCanvasPointer(e, true);
                    }}
                    onPointerMove={(e) => {
                      handleCanvasPointer(e, isDrawingRef.current);
                    }}
                    onPointerUp={(e) => {
                      isDrawingRef.current = false;
                      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
                        e.currentTarget.releasePointerCapture(e.pointerId);
                      }
                    }}
                    onPointerLeave={() => {
                      isDrawingRef.current = false;
                      setHoverNode(null);
                    }}
                    className="w-full h-auto block cursor-crosshair touch-none"
                  />
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-400">
                  <span>Coloración: Azul/Cian = flujo +X · Naranja = contraflujo -X · Ámbar = obstáculo</span>
                  <span>
                    {obstaclePreset === 'telar_f5f7_f6'
                      ? 'Confinado C1/C9 · Ductos laterales F5↔F7 + Boquilla central (F6, C5)'
                      : `Paredes rígidas fijas en y = 0 e y = ${FHP_DEFAULT_NY - 1}`}
                  </span>
                </div>
              </div>

              {/* Gráfico en Vivo del Perfil Longitudinal u_x(y) */}
              <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-sm font-semibold text-white">
                      Perfil de Velocidad Longitudinal u_x(y) — Curva de Poiseuille
                    </h2>
                    <p className="text-[11px] text-slate-400">
                      Comparación directa entre la simulación discreta en Z7* y la parábola de Poiseuille 2D.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={handleExportPoiseuilleCsv}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 text-xs font-mono flex items-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar CSV</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
                  <div className="md:col-span-8 bg-[#07090e] border border-slate-800 rounded-lg p-2">
                    <svg
                      viewBox={`0 0 ${chartW} ${chartH}`}
                      className="w-full h-auto block"
                      role="img"
                      aria-label="Perfil longitudinal u_x(y) de Poiseuille"
                    >
                      {/* Ejes y grilla */}
                      {[0, 0.25, 0.5, 0.75, 1].map((frac) => {
                        const gx = padL + frac * plotW;
                        const val = minPlotU + frac * spanPlotU;
                        return (
                          <g key={frac}>
                            <line
                              x1={gx}
                              y1={padT}
                              x2={gx}
                              y2={padT + plotH}
                              stroke="#1e293b"
                              strokeDasharray="2 3"
                            />
                            <text
                              x={gx}
                              y={chartH - 10}
                              textAnchor="middle"
                              fill="#94a3b8"
                              fontSize="10"
                              fontFamily="monospace"
                            >
                              {val.toFixed(2)}
                            </text>
                          </g>
                        );
                      })}

                      {minPlotU < 0 && (
                        <line
                          x1={zeroLineX}
                          y1={padT}
                          x2={zeroLineX}
                          y2={padT + plotH}
                          stroke="#64748b"
                          strokeWidth="1.2"
                          strokeDasharray="4 3"
                        />
                      )}

                      {[0, 0.25, 0.5, 0.75, 1].map((fracY) => {
                        const maxYIdx = Math.max(1, stats.uProfile.length - 1);
                        const yv = Math.round(fracY * maxYIdx);
                        const gy = padT + (yv / maxYIdx) * plotH;
                        const isWallTick = yv === 0 || yv === maxYIdx;
                        return (
                          <g key={fracY}>
                            <line
                              x1={padL}
                              y1={gy}
                              x2={padL + plotW}
                              y2={gy}
                              stroke={isWallTick ? '#475569' : '#1e293b'}
                              strokeDasharray={isWallTick ? '4 2' : '2 3'}
                            />
                            <text
                              x={padL - 8}
                              y={gy + 3}
                              textAnchor="end"
                              fill="#94a3b8"
                              fontSize="10"
                              fontFamily="monospace"
                            >
                              {yv}
                            </text>
                          </g>
                        );
                      })}

                      {/* Curva teórica parabólica (oculta si no aplica en rotor cerrado) */}
                      {(obstaclePreset === 'poiseuille' ||
                        obstaclePreset === 'throat' ||
                        obstaclePreset === 'block' ||
                        obstaclePreset === 'bipolar') && (
                        <polyline
                          fill="none"
                          stroke="#f59e0b"
                          strokeWidth="2"
                          strokeDasharray="5 4"
                          points={theoreticalPolyline}
                        />
                      )}

                      {/* Perfil medido FHP-I */}
                      <polyline
                        fill="none"
                        stroke="#22d3ee"
                        strokeWidth="2.4"
                        points={measuredPolyline}
                      />

                      <text
                        x={padL + plotW / 2}
                        y={chartH - 2}
                        textAnchor="middle"
                        fill="#cbd5e1"
                        fontSize="10"
                        fontFamily="monospace"
                      >
                        Velocidad longitudinal media u_x(y)
                      </text>
                      <text
                        x={12}
                        y={padT + plotH / 2}
                        textAnchor="middle"
                        fill="#cbd5e1"
                        fontSize="10"
                        fontFamily="monospace"
                        transform={`rotate(-90 12 ${padT + plotH / 2})`}
                      >
                        Posición transversal y
                      </text>
                    </svg>
                  </div>

                  <div className="md:col-span-4 space-y-2.5 text-xs font-mono tabular-nums">
                    <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 space-y-1">
                      <div className="flex items-center gap-2 text-cyan-300 font-semibold">
                        <span className="inline-block w-3 h-0.5 bg-cyan-400" />
                        <span>FHP-I Medido ({collisionMode === 'deterministic' ? 'Z7*' : 'Estoc.'})</span>
                      </div>
                      <div className="flex items-center gap-2 text-amber-300 font-semibold">
                        <span className="inline-block w-3 h-0.5 bg-amber-400" />
                        <span>Parábola Teórica</span>
                      </div>
                    </div>

                    <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 space-y-1 text-[11px]">
                      {isBipolarMode ? (
                        <>
                          <div className="flex justify-between">
                            <span className="text-slate-400">u_sup (+X):</span>
                            <span className="text-cyan-300 font-bold">{stats.uSupPeak.toFixed(5)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">u_inf (-X):</span>
                            <span className="text-amber-300 font-bold">{stats.uInfPeak.toFixed(5)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">
                              {obstaclePreset === 'telar_f5f7_f6' ? 'v_y F5↔F7 (izq / der):' : 'v_y F6 (izq / der):'}
                            </span>
                            <span className="text-white">
                              {stats.vGateLeft.toFixed(3)} / {stats.vGateRight.toFixed(3)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Torque Interno:</span>
                            <span className="text-white">{stats.torqueMetric.toFixed(3)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Canal Ext. (0% forz.):</span>
                            <span className="text-emerald-300 font-bold">
                              {stats.uExternalChannel.toFixed(5)}
                            </span>
                          </div>
                        </>
                      ) : (
                        <>
                          <div className="flex justify-between">
                            <span className="text-slate-400">R² Parabólico:</span>
                            <span className="text-white font-bold">{stats.rSquared.toFixed(4)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">u_max (centro):</span>
                            <span className="text-white">{stats.uMax.toFixed(5)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">u_mean (canal):</span>
                            <span className="text-white">{stats.uMean.toFixed(5)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">u_max / u_mean:</span>
                            <span className="text-cyan-300 font-bold">
                              {stats.uRatioMaxMean.toFixed(3)}
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">RMSE rel / Asim. transv.:</span>
                            <span className="text-slate-200">
                              {stats.relativeRmsePct.toFixed(2)}% / {stats.transverseAsymmetryPct.toFixed(2)}%
                            </span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Viscosidad ν_eff:</span>
                            <span className="text-amber-300">{stats.effectiveViscosityIndex.toFixed(4)}</span>
                          </div>
                          <div className="flex justify-between">
                            <span className="text-slate-400">Razón Flujo Garganta:</span>
                            <span className="text-emerald-300">{stats.throatFluxRatio.toFixed(3)}</span>
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : section === 'bci_tests' ? (
        /* BANCO DE PRUEBAS PARA PROGRAMADORES: 3 BLOQUES SOBRE EL NÚCLEO ÚNICO C99 */
        <div className="space-y-4">
          {/* Bloque 1: Paquete Único C99 para GitHub y Zenodo (3 fuentes C99, 0 duplicados) */}
          <div className="bg-[#0b0e17] border border-cyan-500/40 rounded-xl p-4 space-y-3">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
                  <span className="text-emerald-400 font-bold">NÚCLEO ÚNICO C99 (GITHUB + ZENODO)</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-cyan-300">
                    luct_automata.h, luct_automata.c, luct_audit.c, test_adversarial.c + reproducir.sh + SHA256SUMS.txt
                  </span>
                </div>
                <h2 className="text-sm sm:text-base font-semibold text-white">
                  1. Motor Único Configurable sin Lógica Duplicada e Informe de Auditoría
                </h2>
                <p className="text-xs text-slate-300 leading-relaxed max-w-4xl">
                  Un solo núcleo C99 paramétrico cubre célula <span className="font-mono">9 B</span> branchless (
                  <span className="font-mono">0</span> saltos en{' '}
                  <span className="font-mono">&lt;luct_step_branchless&gt;</span> bajo <span className="font-mono">-O3</span> y{' '}
                  <span className="font-mono">-O0</span>), aduana <span className="font-mono">mod 504</span>, colisión{' '}
                  <span className="font-mono">6-bit</span> (<span className="font-mono">64/64</span> biyección y momento),
                  layout compacto <span className="font-mono">108 B</span> (motor runtime{' '}
                  <span className="font-mono">992 B</span> en <span className="font-mono">uint64_t</span>,{' '}
                  <span className="font-mono">N1..N6</span> y guarda <span className="font-mono">F7 = 0x00</span>) y red{' '}
                  <span className="font-mono">LuctRed</span> (<span className="font-mono">2080 B</span>). Salida{' '}
                  <span className="font-mono text-emerald-300">gcc -std=c99 -O3</span>:{' '}
                  <span className="font-mono text-emerald-300">
                    5/5 PASS · out = 124 · disp = 4 · periodo = 2 · fuzz 40k Δ = 0 · -O3 === -O0
                  </span>
                  .
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={downloadGithubZenodoReleaseZip}
                  className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
                >
                  <Archive className="w-3.5 h-3.5" />
                  <span>Paquete GitHub + Zenodo (.ZIP)</span>
                </button>
                <button
                  type="button"
                  onClick={downloadUnifiedAutomataH}
                  className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-500/50 text-emerald-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>luct_automata.h</span>
                </button>
                <button
                  type="button"
                  onClick={downloadUnifiedAutomataC}
                  className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-500/50 text-emerald-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>luct_automata.c</span>
                </button>
                <button
                  type="button"
                  onClick={downloadComparativeAuditReportMd}
                  className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/50 text-amber-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
                >
                  <FileText className="w-3.5 h-3.5" />
                  <span>INFORME_AUDITORIA.md</span>
                </button>
              </div>
            </div>
          </div>

          {/* Bloque 2: Validación Viva del Núcleo 108 B (5/5 PASS + Traza t=0..14) */}
          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <div className="flex items-center gap-2 text-xs font-mono">
                  <span className="text-emerald-400 font-bold">
                    {unifiedAudit.allPassed ? '5 / 5 PASS' : 'REVISAR'}
                  </span>
                  <span className="text-slate-500">·</span>
                  <span className="text-cyan-300">
                    Cruz ADN 20 B → 108 B · Ductos C3/C6 · Antirretorno C5 · Δ = 0
                  </span>
                </div>
                <h2 className="text-sm sm:text-base font-semibold text-white">
                  2. Validación de Conservación, Simetría C3/C6 y Traza t = 0..14
                </h2>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-2 text-[11px] font-mono tabular-nums">
              {unifiedAudit.tests.map((t) => (
                <div key={t.id} className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between gap-1">
                    <span className="text-cyan-300 font-bold truncate">{t.id}</span>
                    <span className={t.pass ? 'text-emerald-400 font-bold shrink-0' : 'text-rose-400 font-bold shrink-0'}>
                      {t.pass ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                  <div className="text-slate-300 truncate" title={t.measured}>
                    {t.measured}
                  </div>
                </div>
              ))}
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px] font-mono tabular-nums border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-1.5 pr-2">Tick</th>
                    <th className="py-1.5 pr-2">Inyec.</th>
                    <th className="py-1.5 pr-2">Nivel / Bytes</th>
                    <th className="py-1.5 pr-2 text-emerald-300">F6</th>
                    <th className="py-1.5 pr-2 text-purple-300">F11</th>
                    <th className="py-1.5 pr-2 text-cyan-300">C3/C6</th>
                    <th className="py-1.5 pr-2">Otras</th>
                    <th className="py-1.5 pr-2">Masa (Δ)</th>
                    <th className="py-1.5 pr-2">mod 9</th>
                    <th className="py-1.5">Evento de Expansión</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {unifiedAudit.growthTrace14.map((row) => (
                    <tr key={row.tick} className="text-slate-200">
                      <td className="py-1 pr-2 text-white font-bold">t={row.tick}</td>
                      <td className="py-1 pr-2">+{row.injection}</td>
                      <td className="py-1 pr-2 text-cyan-300">
                        N{row.nivel} ({row.activeBytes} B)
                      </td>
                      <td className="py-1 pr-2 text-emerald-300 font-bold">{row.f6}</td>
                      <td className="py-1 pr-2 text-purple-300 font-bold">{row.f11}</td>
                      <td className="py-1 pr-2 text-cyan-300">
                        {row.fluxC3}/{row.fluxC6}
                      </td>
                      <td className="py-1 pr-2">{row.otras}</td>
                      <td className="py-1 pr-2">
                        {row.totalMass} (Δ={row.delta})
                      </td>
                      <td className="py-1 pr-2">{row.f11Mod9}</td>
                      <td className="py-1 text-slate-300">{row.eventText}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Bloque 3: Colisión 6-bit (64/64) y Aduana de Entrada 504 */}
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  3a. Tabla Discreta FHP-I 6-bit (64 / 64 estados)
                </h2>
                <span className="text-xs font-mono text-emerald-400 font-bold">
                  {lutAudit.allPassed ? '64 / 64 EXACTA' : 'ERROR'}
                </span>
              </div>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                  <div className="text-slate-400">Masa Conservada:</div>
                  <div className="text-lg font-bold text-emerald-300">
                    {lutAudit.massConservedCount} / {lutAudit.totalStates}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                  <div className="text-slate-400">Momento Conservado:</div>
                  <div className="text-lg font-bold text-cyan-300">
                    {lutAudit.momentumConservedCount} / {lutAudit.totalStates}
                  </div>
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-[11px] font-mono text-slate-300 space-y-1">
                <div>
                  Clásica ({allLutsAudit.classicCw.activeCollisionStates}/64): 0x09 → 0x{LUT_COLISION6[0x09].toString(16).toUpperCase()} → 0x
                  {LUT_COLISION6[0x12].toString(16).toUpperCase()} → 0x
                  {LUT_COLISION6[0x24].toString(16).toUpperCase()} · 0x15 ↔ 0x
                  {LUT_COLISION6[0x15].toString(16).toUpperCase()}
                </div>
                <div className="text-emerald-300">
                  Extendida ({allLutsAudit.extendedCw.activeCollisionStates}/64): +12 espectador +3 duales 4c · CW/CCW ={' '}
                  {allLutsAudit.allPassed ? '64/64 OK' : 'ERROR'}
                </div>
              </div>
            </div>

            <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">
                  3b. Sonda Aduana 504 (div 9, div 8, div 7)
                </h2>
                <div className="flex items-center gap-2">
                  <label className="text-xs text-slate-300 font-mono" htmlFor="aduana-n-input">
                    N:
                  </label>
                  <input
                    id="aduana-n-input"
                    type="number"
                    min={0}
                    value={customSignalInput}
                    onChange={(e) => setCustomSignalInput(e.target.value)}
                    className="w-24 px-2.5 py-1 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono text-xs tabular-nums focus:outline-none focus:border-cyan-400"
                  />
                </div>
              </div>
              <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono tabular-nums space-y-1.5">
                <div className="text-cyan-300 font-bold">{aduanaProbe.estado}</div>
                <div className="text-slate-300">
                  base decimal: col (N mod 9) = {aduanaProbe.colMod9} · q (N &gt;&gt; 3) = {aduanaProbe.qOct} · r (N &amp; 7) = {aduanaProbe.rOct}
                </div>
                <div className="text-slate-300">
                  base modular: N mod 7 = {aduanaProbe.tMod7} · N mod 504 = {aduanaProbe.mod504} · rango 0..4032 = {aduanaProbe.inRange ? 'OK' : 'EXCEDE'}
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : (
        <Positional108bLabSection />
      )}
    </div>
  );
};
