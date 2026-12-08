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
} from 'lucide-react';
import {
  FhpCollisionMode,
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
  createFhpSimulation,
  stepFhpSimulation,
  paintFhpObstacleBrush,
  setFhpObstaclePreset,
  resetFhpAveragingWindow,
  computeFhpPoiseuilleStats,
} from '../kernel/luct_fhp_fluid_engine';
import {
  createLuctFlatVoxelBuffer,
  writeLuctCellInt,
  luctStepBranchless,
  computeLuctFlatMemoryStats,
} from '../kernel/luct_cell9b_flat_engine';

type LabSection = 'fluid' | 'bci_tests';
type BrushTool = 'wall' | 'erase';

interface BciTestVectorRow {
  label: string;
  signalPos: number;
  quotientDiv8: number;
  remMod8: number;
  fracMilli: number;
  remMod7: number;
  remMod6: number;
  twinStep: string;
  digitalRoot9: number;
  hammingPopcount: number;
  anchor82Ortho: boolean;
  anchorStatus: string;
}

function popcount32(x: number): number {
  let v = x >>> 0;
  v = v - ((v >>> 1) & 0x55555555);
  v = (v & 0x33333333) + ((v >>> 2) & 0x33333333);
  return (Math.imul((v + (v >>> 4)) & 0x0f0f0f0f, 0x01010101) >>> 24) & 0xff;
}

function decodeBciVector(label: string, signalPos: number): BciTestVectorRow {
  const pos = signalPos >>> 0;
  const quotientDiv8 = pos >>> 3;
  const remMod8 = pos & 0x07;
  const fracMilli = remMod8 * 125;
  const remMod7 = pos % 7;
  const remMod6 = pos % 6;
  const twinStep =
    remMod6 === 5 ? '+1X (6k-1)' : remMod6 === 1 ? '+1Y (6k+1)' : 'Neutro (0,0)';
  const digitalRoot9 = pos === 0 ? 0 : ((pos - 1) % 9) + 1;
  const hammingPopcount = popcount32(pos);
  const anchor82Ortho = (pos & 82) === 0;
  const anchorStatus =
    pos === 0
      ? 'RUIDO_DESCARTADO (0)'
      : (remMod8 & 1) === 1 || remMod8 === 0
      ? 'ANCLADO (.000 / Impar)'
      : remMod8 === 4
      ? 'MEDIA_POSICION (.500)'
      : 'TRANSICION (.250/.750)';

  return {
    label,
    signalPos: pos,
    quotientDiv8,
    remMod8,
    fracMilli,
    remMod7,
    remMod6,
    twinStep,
    digitalRoot9,
    hammingPopcount,
    anchor82Ortho,
    anchorStatus,
  };
}

export const FhpFluidSimulatorView: React.FC = () => {
  const [section, setSection] = useState<LabSection>('fluid');

  // Parámetros de simulación FHP-I
  const [collisionMode, setCollisionMode] = useState<FhpCollisionMode>('deterministic');
  const [obstaclePreset, setObstaclePreset] = useState<FhpObstaclePreset>('poiseuille');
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
      preset: 'poiseuille',
    })
  );

  const [stats, setStats] = useState<FhpPoiseuilleStats>(() =>
    computeFhpPoiseuilleStats(simRef.current)
  );

  const latticeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const isDrawingRef = useRef<boolean>(false);

  // Estado del banco de pruebas BCI (Programadores)
  const [customSignalInput, setCustomSignalInput] = useState<string>('44');
  const [lutAudit] = useState(() => auditFhpCollisionLut());
  const [kernel9bCheck, setKernel9bCheck] = useState<{
    ticksTMod7: number[];
    mDiv8Before: number;
    mDiv8After: number;
    octalQ: number;
    octalR: number;
    flatMB1M: number;
    classicMB1M: number;
  } | null>(null);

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

    // 2. Superposición de vectores de velocidad promediados por celda gruesa (8x4)
    if (showVelocityVectors) {
      const bxSize = 8;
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

  // Sincronizar cambios de modo y forzado con el simulador activo
  useEffect(() => {
    simRef.current.mode = collisionMode;
  }, [collisionMode]);

  useEffect(() => {
    simRef.current.forcingPermille = forcingPermille;
  }, [forcingPermille]);

  // Bucle de animación en tiempo real
  useEffect(() => {
    let rafId = 0;
    let frameCounter = 0;

    const tick = () => {
      if (isRunning && section === 'fluid') {
        stepFhpSimulation(simRef.current, stepsPerFrame);
        renderLatticeCanvas();
        frameCounter++;
        if (frameCounter % 10 === 0) {
          setStats(computeFhpPoiseuilleStats(simRef.current));
        }
      }
      rafId = requestAnimationFrame(tick);
    };

    renderLatticeCanvas();
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning, stepsPerFrame, section, renderLatticeCanvas]);

  const handleResetSimulation = useCallback(
    (nextPreset?: FhpObstaclePreset, nextDensity?: number) => {
      const targetPreset = nextPreset ?? obstaclePreset;
      const targetDensity = nextDensity ?? density;
      simRef.current = createFhpSimulation({
        nx: FHP_DEFAULT_NX,
        ny: FHP_DEFAULT_NY,
        density: targetDensity,
        forcingPermille,
        mode: collisionMode,
        preset: targetPreset,
      });
      renderLatticeCanvas();
      setStats(computeFhpPoiseuilleStats(simRef.current));
    },
    [obstaclePreset, density, forcingPermille, collisionMode, renderLatticeCanvas]
  );

  const handleApplyPreset = (preset: FhpObstaclePreset) => {
    setObstaclePreset(preset);
    setFhpObstaclePreset(simRef.current, preset);
    renderLatticeCanvas();
    setStats(computeFhpPoiseuilleStats(simRef.current));
  };

  const handleStepOnce = (countSteps: number) => {
    stepFhpSimulation(simRef.current, countSteps);
    renderLatticeCanvas();
    setStats(computeFhpPoiseuilleStats(simRef.current));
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

  const handleExportPoiseuilleCsv = () => {
    const lines = ['y,u_medido,u_teorico_parabola'];
    for (let y = 0; y < stats.uProfile.length; y++) {
      lines.push(`${y},${stats.uProfile[y].toFixed(6)},${stats.uTheoretical[y].toFixed(6)}`);
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `perfil_poiseuille_${collisionMode}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleRunKernel9bAudit = () => {
    const buf = createLuctFlatVoxelBuffer(1, 64, 64);
    writeLuctCellInt(buf, 0, 10, 20, 128, 0, 14, 1, 0x05, 16, 0);
    const mDiv8Before = buf.data[4];
    const ticks: number[] = [];
    for (let i = 0; i < 9; i++) {
      luctStepBranchless(buf.data, 0, 0x03);
      ticks.push(buf.data[3]);
    }
    const mDiv8After = buf.data[4];
    const mem = computeLuctFlatMemoryStats(1_000_000, 'cap4_u8');
    setKernel9bCheck({
      ticksTMod7: ticks,
      mDiv8Before,
      mDiv8After,
      octalQ: (mDiv8After >> 3) & 0x1f,
      octalR: mDiv8After & 0x07,
      flatMB1M: mem.flatMB,
      classicMB1M: mem.classicMB,
    });
  };

  // Construcción de puntos SVG para el perfil u_x(y)
  const chartW = 460;
  const chartH = 290;
  const padL = 44;
  const padR = 16;
  const padT = 18;
  const padB = 34;
  const plotW = chartW - padL - padR;
  const plotH = chartH - padT - padB;

  let rawMaxU = 0.08;
  for (let y = 0; y < stats.uProfile.length; y++) {
    if (stats.uProfile[y] > rawMaxU) rawMaxU = stats.uProfile[y];
    if (stats.uTheoretical[y] > rawMaxU) rawMaxU = stats.uTheoretical[y];
  }
  const maxPlotU = Math.max(0.1, Math.ceil((rawMaxU * 1.15) * 20) / 20);

  const measuredPolyline = Array.from(stats.uProfile)
    .map((u, y) => {
      const px = padL + Math.max(0, Math.min(1, u / maxPlotU)) * plotW;
      const py = padT + (y / (stats.uProfile.length - 1)) * plotH;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');

  const theoreticalPolyline = Array.from(stats.uTheoretical)
    .map((u, y) => {
      const px = padL + Math.max(0, Math.min(1, u / maxPlotU)) * plotW;
      const py = padT + (y / (stats.uTheoretical.length - 1)) * plotH;
      return `${px.toFixed(1)},${py.toFixed(1)}`;
    })
    .join(' ');

  const parsedSignal = Number.parseInt(customSignalInput.trim() || '0', 10);
  const safeSignal = Number.isFinite(parsedSignal) ? Math.max(0, parsedSignal) >>> 0 : 0;
  const bciVectors: BciTestVectorRow[] = [
    decodeBciVector('Ancla Inerte (82)', 82),
    decodeBciVector('Complemento Ortogonal (44)', 44),
    decodeBciVector('Toro Cooper (126)', 126),
    decodeBciVector('Entrada Usuario', safeSignal),
  ];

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

        <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg self-start lg:self-auto">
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
            <span>Programadores: Pruebas BCI &amp; LUT</span>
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
                </span>
              </div>
            </div>

            <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
              <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
                Test T2 · Ajuste Parabólico R²
              </div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums min-w-0">
                <span className="text-2xl font-bold text-cyan-300">
                  {stats.rSquared.toFixed(4)}
                </span>
                <span className="text-xs text-slate-400 truncate">meta ≥ 0.9850</span>
              </div>
              <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums truncate whitespace-nowrap">
                u_max/u_med: {stats.uRatioMaxMean.toFixed(3)} (2D: 1.500)
              </div>
            </div>

            <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
              <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
                Velocidad Longitudinal u_x
              </div>
              <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums min-w-0">
                <span className="text-2xl font-bold text-white">{stats.uMax.toFixed(4)}</span>
                <span className="text-xs text-slate-400 truncate">u_max</span>
              </div>
              <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums truncate whitespace-nowrap">
                u_med: {stats.uMean.toFixed(4)} · Flujo: {stats.throatFluxRatio.toFixed(3)}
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
                {(stats.bufferBytes / 1024).toFixed(1)} KB · {stats.fluidNodeCount.toLocaleString()} fluidos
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
                  LUT: 0x09 → 0x12 → 0x24 → 0x09 · 0x15 ↔ 0x2A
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
                  </div>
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
                    <span>{(forcingPermille / 10).toFixed(1)}% ({forcingPermille}‰)</span>
                  </div>
                  <input
                    type="range"
                    min={1}
                    max={50}
                    step={1}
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
                    width={768}
                    height={384}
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
                  <span>Paredes rígidas fijas en y = 0 e y = {FHP_DEFAULT_NY - 1}</span>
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
                        const val = frac * maxPlotU;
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

                      {[0, 16, 32, 48, 63].map((yv) => {
                        const gy = padT + (yv / (FHP_DEFAULT_NY - 1)) * plotH;
                        return (
                          <g key={yv}>
                            <line
                              x1={padL}
                              y1={gy}
                              x2={padL + plotW}
                              y2={gy}
                              stroke={yv === 0 || yv === 63 ? '#475569' : '#1e293b'}
                              strokeDasharray={yv === 0 || yv === 63 ? '4 2' : '2 3'}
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

                      {/* Curva teórica parabólica */}
                      <polyline
                        fill="none"
                        stroke="#f59e0b"
                        strokeWidth="2"
                        strokeDasharray="5 4"
                        points={theoreticalPolyline}
                      />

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
                        <span className="text-slate-400">Razón Flujo Garganta:</span>
                        <span className="text-emerald-300">{stats.throatFluxRatio.toFixed(3)}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </>
      ) : (
        /* BANCO DE PRUEBAS PARA PROGRAMADORES: LUT FHP-I, BCI PHASE/ANCHOR-82 Y KERNEL 9B */
        <div className="space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Auditoría exhaustiva LUT_COLISION6 */}
            <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  1. Auditoría Exhaustiva LUT_COLISION6 (64 estados)
                </h2>
                <span className="text-xs font-mono text-emerald-400 font-bold">
                  {lutAudit.allPassed ? '64 / 64 EXACTA' : 'ERROR'}
                </span>
              </div>
              <p className="text-xs text-slate-400">
                Verifica cada una de las 64 configuraciones posibles de 6 bits para comprobar masa
                invariante (Test T0) y momento lineal nulo/conservado.
              </p>
              <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                  <div className="text-slate-400">Conservación de Masa:</div>
                  <div className="text-lg font-bold text-emerald-300">
                    {lutAudit.massConservedCount} / {lutAudit.totalStates}
                  </div>
                </div>
                <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
                  <div className="text-slate-400">Conservación de Momento:</div>
                  <div className="text-lg font-bold text-cyan-300">
                    {lutAudit.momentumConservedCount} / {lutAudit.totalStates}
                  </div>
                </div>
              </div>
              <div className="p-2.5 rounded-lg bg-slate-900/70 border border-slate-800 text-[11px] font-mono text-slate-300 space-y-1">
                <div>
                  Binaria +60°: 0x09 → 0x{LUT_COLISION6[0x09].toString(16).toUpperCase()} → 0x
                  {LUT_COLISION6[0x12].toString(16).toUpperCase()} → 0x
                  {LUT_COLISION6[0x24].toString(16).toUpperCase()}
                </div>
                <div>
                  Triple 120°: 0x15 → 0x{LUT_COLISION6[0x15].toString(16).toUpperCase()} · 0x2A → 0x
                  {LUT_COLISION6[0x2a].toString(16).toUpperCase()}
                </div>
              </div>
            </div>

            {/* Verificación del Kernel Plano 9B */}
            <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">
                  2. Prueba en Vivo Motor Plano 9B (Branchless Cap. 4)
                </h2>
                <button
                  type="button"
                  onClick={handleRunKernel9bAudit}
                  className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-bold cursor-pointer transition-colors"
                >
                  Ejecutar Prueba 9B
                </button>
              </div>
              <p className="text-xs text-slate-400">
                Ejecuta 9 pasos sin ramas de <span className="font-mono">luctStepBranchless</span>{' '}
                sobre <span className="font-mono">Uint8Array(9)</span> verificando ciclo mod 7 y
                registro octal <span className="font-mono">m_div8</span> (Negativo N10).
              </p>
              {kernel9bCheck ? (
                <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 text-xs font-mono tabular-nums space-y-1.5">
                  <div>
                    t_mod7 (9 pasos):{' '}
                    <span className="text-cyan-300">[{kernel9bCheck.ticksTMod7.join(', ')}]</span>
                  </div>
                  <div>
                    m_div8: {kernel9bCheck.mDiv8Before} → {kernel9bCheck.mDiv8After} (cociente{' '}
                    &gt;&gt; 3 = {kernel9bCheck.octalQ}, residuo &amp; 7 = {kernel9bCheck.octalR})
                  </div>
                  <div>
                    1,000,000 vóxeles: {kernel9bCheck.flatMB1M.toFixed(3)} MB (9B) vs{' '}
                    {kernel9bCheck.classicMB1M.toFixed(3)} MB (64B)
                  </div>
                </div>
              ) : (
                <div className="p-3 rounded-lg bg-slate-900/50 border border-slate-800 text-xs text-slate-400 font-mono">
                  Pulsa "Ejecutar Prueba 9B" para inspeccionar el vector en vivo.
                </div>
              )}
            </div>
          </div>

          {/* Banco de Pruebas BCI: Ancla 82, Complemento 44, División ÷8 y Primos Gemelos mod 6 */}
          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-semibold text-white">
                  3. Banco de Vectores BCI O(1) (Ancla 82 / 44, ÷8 y Primos Gemelos mod 6)
                </h2>
                <p className="text-xs text-slate-400">
                  Evaluación determinista entera de señales EEG/ADC según las invariantes de{' '}
                  <span className="font-mono">luct_bci_engine.h</span> (82 &amp; 44 ={' '}
                  {82 & 44}, 82 | 44 = {82 | 44}).
                </p>
              </div>
              <div className="flex items-center gap-2">
                <label className="text-xs text-slate-300 font-mono" htmlFor="bci-signal-input">
                  signal_pos:
                </label>
                <input
                  id="bci-signal-input"
                  type="number"
                  min={0}
                  value={customSignalInput}
                  onChange={(e) => setCustomSignalInput(e.target.value)}
                  className="w-28 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-white font-mono text-xs tabular-nums focus:outline-none focus:border-cyan-400"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-2 pr-3">Vector</th>
                    <th className="py-2 pr-3">signal_pos</th>
                    <th className="py-2 pr-3">÷8 (q / r / .m)</th>
                    <th className="py-2 pr-3">mod 7</th>
                    <th className="py-2 pr-3">mod 6</th>
                    <th className="py-2 pr-3">raiz9</th>
                    <th className="py-2 pr-3">Hamming</th>
                    <th className="py-2 pr-3">Ortogonal 82</th>
                    <th className="py-2">Estado Anclaje</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {bciVectors.map((row) => (
                    <tr key={row.label} className="text-slate-200">
                      <td className="py-2 pr-3 text-white font-semibold">{row.label}</td>
                      <td className="py-2 pr-3">{row.signalPos}</td>
                      <td className="py-2 pr-3">
                        {row.quotientDiv8} / {row.remMod8} (.{String(row.fracMilli).padStart(3, '0')})
                      </td>
                      <td className="py-2 pr-3">{row.remMod7}</td>
                      <td className="py-2 pr-3">
                        {row.remMod6} ({row.twinStep})
                      </td>
                      <td className="py-2 pr-3 text-cyan-300">{row.digitalRoot9}</td>
                      <td className="py-2 pr-3">{row.hammingPopcount}</td>
                      <td className="py-2 pr-3">
                        {row.anchor82Ortho ? (
                          <span className="text-emerald-400">SÍ (== 0)</span>
                        ) : (
                          <span className="text-slate-400">NO ({row.signalPos & 82})</span>
                        )}
                      </td>
                      <td className="py-2 text-amber-300">{row.anchorStatus}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
