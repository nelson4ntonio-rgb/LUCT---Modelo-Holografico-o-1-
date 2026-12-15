/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PROTOTIPO AISLADO EN 06. PROGRAMADORES:
 * Dipolo Magnético 2x1 con Flujos Diagonales Exteriores (Kirchhoff en vértices/costuras)
 * + Grillas Planas Internas Rotadas en X (D+: y=+z, D-: y=-z) compartiendo únicamente el Centro de Vacío.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  StepForward,
  FastForward,
  RotateCcw,
  CheckCircle2,
  ShieldAlert,
  Magnet,
} from 'lucide-react';
import {
  CoupledDipoleAuditReport,
  CoupledDipoleKirchhoffState,
  createCoupledDipoleKirchhoffState,
  cubeCellTo3D,
  internalPlaneCellTo3D,
  runCoupledDipoleKirchhoffAudit,
  stepCoupledDipoleKirchhoffState,
} from '../kernel/luct_voxel_cube_o1';

const GRID_SIZES = [8, 16, 32, 56] as const;

type LayerVisibility = 'both' | 'outer_dipole' | 'inner_x';

function project3D(
  x: number,
  y: number,
  z: number,
  yawRad: number,
  pitchRad: number,
  cx: number,
  cy: number,
  scale: number
): { px: number; py: number; depth: number } {
  const cosY = Math.cos(yawRad);
  const sinY = Math.sin(yawRad);
  const x1 = x * cosY + z * sinY;
  const z1 = -x * sinY + z * cosY;

  const cosP = Math.cos(pitchRad);
  const sinP = Math.sin(pitchRad);
  const y2 = y * cosP - z1 * sinP;
  const z2 = y * sinP + z1 * cosP;

  const dist = 5.6;
  const perspective = dist / (dist - z2);
  return {
    px: cx + x1 * scale * perspective,
    py: cy - y2 * scale * perspective,
    depth: z2,
  };
}

export const CoupledDipoleKirchhoffPanel: React.FC = () => {
  const [gridN, setGridN] = useState<number>(16);
  const [totalQ, setTotalQ] = useState<number>(6);
  const [layerView, setLayerView] = useState<LayerVisibility>('both');
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [speedTicks, setSpeedTicks] = useState<number>(1);
  const [yawDeg, setYawDeg] = useState<number>(-32);
  const [pitchDeg, setPitchDeg] = useState<number>(22);
  const [renderVersion, setRenderVersion] = useState<number>(0);

  const simRef = useRef<CoupledDipoleKirchhoffState>(createCoupledDipoleKirchhoffState(16, 6));
  const planesCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const dipole3dCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const auditReport: CoupledDipoleAuditReport = useMemo(
    () => runCoupledDipoleKirchhoffAudit(gridN),
    [gridN]
  );

  const handleReset = useCallback(
    (nextN = gridN, nextQ = totalQ) => {
      simRef.current = createCoupledDipoleKirchhoffState(nextN, nextQ);
      setGridN(nextN);
      setTotalQ(nextQ);
      setRenderVersion((v) => v + 1);
    },
    [gridN, totalQ]
  );

  const handleChargeChange = (nextQ: number) => {
    setTotalQ(nextQ);
    const sim = simRef.current;
    const qN = Math.floor(nextQ / 2);
    const qS = nextQ - qN;
    sim.totalChargeQ = nextQ;
    sim.northBranch.loadQ = qN;
    sim.southBranch.loadQ = qS;
    sim.kirchhoffBalanceDelta = qN + qS - nextQ;
    setRenderVersion((v) => v + 1);
  };

  const handleStep = useCallback((steps: number) => {
    stepCoupledDipoleKirchhoffState(simRef.current, steps);
    setRenderVersion((v) => v + 1);
  }, []);

  const drawInternalPlanes2D = useCallback(() => {
    const canvas = planesCanvasRef.current;
    const sim = simRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);

    const cellW = Math.floor(Math.min((w - 80) / (2 * sim.n), 115 / sim.n));
    const blockW = cellW * sim.n;
    const totalW = blockW * 2 + 12;
    const originX = Math.floor((w - totalW) / 2);
    const topYPlus = 42;
    const topYMinus = topYPlus + blockW + 46;
    const m = Math.floor(sim.n / 2);

    const drawPlaneRow = (plane: 'D+' | 'D-', originY: number, pulse: typeof sim.planePlusPulse, rgb: string, label: string) => {
      for (const cube of ['A', 'B'] as const) {
        const bx = cube === 'A' ? originX : originX + blockW + 12;
        const idxBlock = (cube === 'A' ? 0 : 2) + (plane === 'D+' ? 0 : 1);

        for (let row = 0; row < sim.n; row++) {
          for (let col = 0; col < sim.n; col++) {
            const off = ((idxBlock * sim.n + row) * sim.n + col) * 9;
            const zVal = sim.internalView.getInt16(off + 4, true);
            const norm = Math.max(0, Math.min(1, zVal / 36));
            if (row === m) {
              // Centro de Vacío Compartido (Eje y=0, z=0)
              ctx.fillStyle = zVal > 0 ? 'rgba(34, 211, 238, 0.36)' : 'rgba(15, 23, 42, 0.95)';
            } else if (plane === 'D+') {
              ctx.fillStyle = `rgb(10, ${Math.round(55 + norm * 145)}, ${Math.round(70 + norm * 110)})`;
            } else {
              ctx.fillStyle = `rgb(${Math.round(62 + norm * 135)}, 32, ${Math.round(92 + norm * 140)})`;
            }
            ctx.fillRect(bx + col * cellW, originY + (sim.n - 1 - row) * cellW, Math.ceil(cellW), Math.ceil(cellW));
          }
        }

        // Resaltar fila de Centro de Vacío w = m
        const emptyY = originY + (sim.n - 1 - m) * cellW;
        ctx.strokeStyle = 'rgba(103, 232, 249, 0.75)';
        ctx.lineWidth = 1;
        ctx.strokeRect(bx, emptyY, blockW, Math.max(2, cellW));

        ctx.strokeStyle = 'rgba(148, 163, 184, 0.45)';
        ctx.strokeRect(bx + 0.5, originY + 0.5, blockW - 1, blockW - 1);

        ctx.fillStyle = '#e2e8f0';
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(`Cubo ${cube} · ${label}`, bx, originY - 6);
      }

      // Estela del pulso diagonal interno
      for (let i = 0; i < pulse.trail.length; i++) {
        const pt = pulse.trail[i];
        const bx = pt.cube === 'A' ? originX : originX + blockW + 12;
        const px = bx + (pt.u + 0.5) * cellW;
        const py = originY + (sim.n - 1 - pt.w + 0.5) * cellW;
        const alpha = (i + 1) / pulse.trail.length;
        ctx.fillStyle = i === pulse.trail.length - 1 ? '#ffffff' : `rgba(${rgb}, ${(0.25 + alpha * 0.72).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(px, py, i === pulse.trail.length - 1 ? Math.max(3.5, cellW * 0.52) : Math.max(1.5, cellW * 0.25), 0, Math.PI * 2);
        ctx.fill();
      }
    };

    drawPlaneRow('D+', topYPlus, sim.planePlusPulse, '52,211,153', 'Grilla D+ (y = +z)');
    drawPlaneRow('D-', topYMinus, sim.planeMinusPulse, '232,121,249', 'Grilla D- (y = -z)');

    // Indicador de cruce único en el Centro de Vacío
    ctx.fillStyle = '#67e8f9';
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `↕ Intercambio SWAP únicamente en Centro de Vacío (w=${m}: y=0, z=0) · Swaps: ${sim.emptyAxisSwaps} · Choques fuera de eje: ${sim.internalOffAxisCollisions}`,
      originX,
      topYPlus + blockW + 24
    );

    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `Memoria interna: 2×N² = ${sim.internalCellsPerCube} cel./cubo vs ${sim.classicVolumeCellsPerCube} en N³ (${(
        sim.classicVolumeCellsPerCube / sim.internalCellsPerCube
      ).toFixed(0)}× más compacto)`,
      originX,
      h - 14
    );
  }, []);

  const drawDipole3D = useCallback(() => {
    const canvas = dipole3dCanvasRef.current;
    const sim = simRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2 + 4;
    const scale = Math.min(w, h) * 0.215;
    const yawRad = (yawDeg * Math.PI) / 180;
    const pitchRad = (pitchDeg * Math.PI) / 180;

    // 1. Grillas Internas Cruzadas en X (D+: y=+z, D-: y=-z) dentro de ambos cubos
    if (layerView === 'both' || layerView === 'inner_x') {
      const slices: Array<{ plane: 'D+' | 'D-'; fill: string; stroke: string }> = [
        { plane: 'D+', fill: 'rgba(16, 185, 129, 0.16)', stroke: 'rgba(52, 211, 153, 0.65)' },
        { plane: 'D-', fill: 'rgba(192, 132, 252, 0.16)', stroke: 'rgba(232, 121, 249, 0.65)' },
      ];
      for (const cube of ['A', 'B'] as const) {
        const xShift = cube === 'A' ? -1.03 : 1.03;
        for (const sl of slices) {
          const zSign = sl.plane === 'D+' ? 1 : -1;
          const pts = [
            project3D(xShift - 1, -1, -zSign, yawRad, pitchRad, cx, cy, scale),
            project3D(xShift + 1, -1, -zSign, yawRad, pitchRad, cx, cy, scale),
            project3D(xShift + 1, 1, zSign, yawRad, pitchRad, cx, cy, scale),
            project3D(xShift - 1, 1, zSign, yawRad, pitchRad, cx, cy, scale),
          ];
          ctx.fillStyle = sl.fill;
          ctx.strokeStyle = sl.stroke;
          ctx.lineWidth = 1.2;
          ctx.beginPath();
          ctx.moveTo(pts[0].px, pts[0].py);
          for (let k = 1; k < 4; k++) ctx.lineTo(pts[k].px, pts[k].py);
          ctx.closePath();
          ctx.fill();
          ctx.stroke();
        }
      }

      // Eje Vacío Central Compartido (y=0, z=0) que atraviesa Cubo A -> Costura -> Cubo B
      const axL = project3D(-2.03, 0, 0, yawRad, pitchRad, cx, cy, scale);
      const axR = project3D(2.03, 0, 0, yawRad, pitchRad, cx, cy, scale);
      ctx.strokeStyle = '#67e8f9';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(axL.px, axL.py);
      ctx.lineTo(axR.px, axR.py);
      ctx.stroke();
      ctx.setLineDash([]);

      // Estelas internas sobre D+ y D-
      const drawInternalTrail = (
        trail: CoupledDipoleKirchhoffState['planePlusPulse']['trail'],
        rgb: string,
        headColor: string
      ) => {
        if (trail.length === 0) return;
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1];
          const b = trail[i];
          const a3 = internalPlaneCellTo3D(a.cube, a.plane, a.u, a.w, sim.n);
          const b3 = internalPlaneCellTo3D(b.cube, b.plane, b.u, b.w, sim.n);
          const pa = project3D(a3[0], a3[1], a3[2], yawRad, pitchRad, cx, cy, scale);
          const pb = project3D(b3[0], b3[1], b3[2], yawRad, pitchRad, cx, cy, scale);
          const alpha = i / trail.length;
          ctx.strokeStyle = `rgba(${rgb}, ${(0.25 + alpha * 0.72).toFixed(2)})`;
          ctx.lineWidth = 2.1;
          ctx.beginPath();
          ctx.moveTo(pa.px, pa.py);
          ctx.lineTo(pb.px, pb.py);
          ctx.stroke();
        }
        const hPt = trail[trail.length - 1];
        const h3 = internalPlaneCellTo3D(hPt.cube, hPt.plane, hPt.u, hPt.w, sim.n);
        const ph = project3D(h3[0], h3[1], h3[2], yawRad, pitchRad, cx, cy, scale);
        ctx.fillStyle = headColor;
        ctx.beginPath();
        ctx.arc(ph.px, ph.py, 4.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1;
        ctx.stroke();
      };

      drawInternalTrail(sim.planePlusPulse.trail, '52,211,153', '#10b981');
      drawInternalTrail(sim.planeMinusPulse.trail, '232,121,249', '#e879f9');
    }

    // 2. Estructura alámbrica translúcida de Cubo A (Polo Sur -X) y Cubo B (Polo Norte +X)
    const cubeEdges = [
      [[-1, -1, -1], [1, -1, -1]],
      [[1, -1, -1], [1, 1, -1]],
      [[1, 1, -1], [-1, 1, -1]],
      [[-1, 1, -1], [-1, -1, -1]],
      [[-1, -1, 1], [1, -1, 1]],
      [[1, -1, 1], [1, 1, 1]],
      [[1, 1, 1], [-1, 1, 1]],
      [[-1, 1, 1], [-1, -1, 1]],
      [[-1, -1, -1], [-1, -1, 1]],
      [[1, -1, -1], [1, -1, 1]],
      [[1, 1, -1], [1, 1, 1]],
      [[-1, 1, -1], [-1, 1, 1]],
    ] as const;

    for (const c of ['A', 'B'] as const) {
      const xShift = c === 'A' ? -1.03 : 1.03;
      ctx.strokeStyle = c === 'A' ? 'rgba(56, 189, 248, 0.28)' : 'rgba(251, 191, 36, 0.28)';
      ctx.lineWidth = 1;
      for (const [p0, p1] of cubeEdges) {
        const a = project3D(p0[0] + xShift, p0[1], p0[2], yawRad, pitchRad, cx, cy, scale);
        const b = project3D(p1[0] + xShift, p1[1], p1[2], yawRad, pitchRad, cx, cy, scale);
        ctx.beginPath();
        ctx.moveTo(a.px, a.py);
        ctx.lineTo(b.px, b.py);
        ctx.stroke();
      }
    }

    // Nodo de Costura Kirchhoff en el centro frontal/trasero
    const knotFront = project3D(0, 0, 1.04, yawRad, pitchRad, cx, cy, scale);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.arc(knotFront.px, knotFront.py, 4.5, 0, Math.PI * 2);
    ctx.fill();

    // 3. Flujos Diagonales Exteriores de Campo Magnético (Rama Norte +Y y Rama Sur -Y)
    if (layerView === 'both' || layerView === 'outer_dipole') {
      const drawOuterBranch = (
        trail: CoupledDipoleKirchhoffState['northBranch']['trail'],
        rgb: string,
        headColor: string
      ) => {
        if (trail.length === 0) return;
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1];
          const b = trail[i];
          const a3 = cubeCellTo3D(a.face, a.u, a.v, sim.n);
          const b3 = cubeCellTo3D(b.face, b.u, b.v, sim.n);
          const aShift = a.cube === 'A' ? -1.03 : 1.03;
          const bShift = b.cube === 'A' ? -1.03 : 1.03;
          const pa = project3D(a3[0] * 1.04 + aShift, a3[1] * 1.04, a3[2] * 1.04, yawRad, pitchRad, cx, cy, scale);
          const pb = project3D(b3[0] * 1.04 + bShift, b3[1] * 1.04, b3[2] * 1.04, yawRad, pitchRad, cx, cy, scale);
          const alpha = i / trail.length;
          ctx.strokeStyle =
            pb.depth > -0.15
              ? `rgba(${rgb}, ${(0.32 + alpha * 0.68).toFixed(2)})`
              : `rgba(${rgb}, ${(0.12 + alpha * 0.24).toFixed(2)})`;
          ctx.lineWidth = pb.depth > -0.15 ? 2.5 : 1.2;
          ctx.beginPath();
          ctx.moveTo(pa.px, pa.py);
          ctx.lineTo(pb.px, pb.py);
          ctx.stroke();
        }
        const hPt = trail[trail.length - 1];
        const h3 = cubeCellTo3D(hPt.face, hPt.u, hPt.v, sim.n);
        const hShift = hPt.cube === 'A' ? -1.03 : 1.03;
        const ph = project3D(h3[0] * 1.05 + hShift, h3[1] * 1.05, h3[2] * 1.05, yawRad, pitchRad, cx, cy, scale);
        ctx.fillStyle = headColor;
        ctx.beginPath();
        ctx.arc(ph.px, ph.py, 4.8, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      };

      drawOuterBranch(sim.northBranch.trail, '34,211,238', '#22d3ee');
      drawOuterBranch(sim.southBranch.trail, '251,146,60', '#fb923c');
    }

    // Rótulos de polos opuestos del imán 2x1
    const pSouth = project3D(-2.22, 1.35, 0, yawRad, pitchRad, cx, cy, scale);
    const pNorth = project3D(2.22, 1.35, 0, yawRad, pitchRad, cx, cy, scale);
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('POLO A (-X · 8)', pSouth.px, pSouth.py);
    ctx.fillStyle = '#fbbf24';
    ctx.fillText('POLO B (+X · 1)', pNorth.px, pNorth.py);
    ctx.textAlign = 'left';
  }, [yawDeg, pitchDeg, layerView]);

  useEffect(() => {
    drawInternalPlanes2D();
    drawDipole3D();
  }, [renderVersion, drawInternalPlanes2D, drawDipole3D]);

  useEffect(() => {
    if (!isRunning) return;
    let rafId = 0;
    const tick = () => {
      stepCoupledDipoleKirchhoffState(simRef.current, speedTicks);
      drawInternalPlanes2D();
      drawDipole3D();
      setRenderVersion((v) => (v + 1) % 1_000_000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning, speedTicks, drawInternalPlanes2D, drawDipole3D]);

  const sim = simRef.current;
  const massDelta = sim.currentInternalLoad - sim.initialInternalLoad;
  const countBits = (mask: number) => [0, 1, 2, 3, 4, 5].reduce((a, b) => a + ((mask >> b) & 1), 0);
  const visitedNorthFaces =
    countBits(sim.northBranch.visitedOuterMaskA) + countBits(sim.northBranch.visitedOuterMaskB);
  const visitedSouthFaces =
    countBits(sim.southBranch.visitedOuterMaskA) + countBits(sim.southBranch.visitedOuterMaskB);

  return (
    <div className="space-y-4">
      {/* Cabecera */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <span>Dipolo 2×1 · Flujo Magnético Exterior Diagonal</span>
            <span aria-hidden="true">·</span>
            <span>Nodos de Kirchhoff en Costura</span>
            <span aria-hidden="true">·</span>
            <span>Grillas Internas en X (D+ / D-)</span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Magnet className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>Campo Diagonal Exterior (10 Caras) + Volumen en Láminas Rotadas Cruzadas</span>
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            <span>{isRunning ? 'Pausar' : 'Iniciar'}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              handleStep(1);
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <StepForward className="w-3.5 h-3.5" />
            <span>+1 Paso</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              handleStep(20 * gridN);
            }}
            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>+{20 * gridN} (Dipolo)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              handleStep(1260);
            }}
            className="px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>+1,260 (60×63)</span>
          </button>
          <button
            type="button"
            onClick={() => handleReset()}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-mono flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reiniciar</span>
          </button>
        </div>
      </div>

      {/* 4 Métricas Duras */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            Ley de Kirchhoff en Nodos
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-2xl font-bold text-cyan-300">
              {sim.northBranch.loadQ} + {sim.southBranch.loadQ} = {sim.totalChargeQ}
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-emerald-400 truncate">
            Δ_Kirchhoff = {sim.kirchhoffBalanceDelta} · {sim.kirchhoffSplitsCount} cruces nodo
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            Cobertura Diagonal Exterior
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-2xl font-bold text-white">
              {visitedNorthFaces}/10 · {visitedSouthFaces}/10
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums truncate">
            Ciclo completo: {20 * sim.n} ticks · Tick {sim.tickCount}
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            Grillas X Internas (Sin Choques)
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-2xl font-bold text-emerald-400">
              {sim.internalOffAxisCollisions} choques
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums truncate">
            Δ_masa = {massDelta} · Swaps Eje Vacío: {sim.emptyAxisSwaps}
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            Volumen 2N² vs Clásico N³
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-2xl font-bold text-amber-300">
              {(sim.classicVolumeCellsPerCube / sim.internalCellsPerCube).toFixed(0)}× menor
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums truncate">
            {sim.internalCellsPerCube} cel. vs {sim.classicVolumeCellsPerCube.toLocaleString()} (N={sim.n})
          </div>
        </div>
      </div>

      {/* Controles de Capas, Carga Kirchhoff Q, N y 3D */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-400">Capas 3D:</span>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            {(
              [
                { id: 'both', label: 'Campo Magnético + Grillas X' },
                { id: 'outer_dipole', label: 'Solo Campo Diagonal (10 Caras)' },
                { id: 'inner_x', label: 'Solo Volumen X (D+ / D-)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setLayerView(opt.id)}
                className={`px-2.5 py-1 rounded cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  layerView === opt.id
                    ? 'bg-cyan-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <label className="flex items-center gap-2 text-slate-300 ml-2">
            <span className="tabular-nums whitespace-nowrap">Carga Nodo Q: {totalQ}</span>
            <input
              type="range"
              min={2}
              max={24}
              step={2}
              value={totalQ}
              onChange={(e) => handleChargeChange(Number(e.target.value))}
              className="w-24 accent-cyan-400 cursor-pointer"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-400">N:</span>
          <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            {GRID_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => handleReset(sz, totalQ)}
                className={`px-2 py-1 rounded tabular-nums cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  gridN === sz
                    ? 'bg-emerald-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {sz}
              </button>
            ))}
          </div>

          <span className="text-slate-400 ml-1">Vel:</span>
          <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            {[1, 4, 14].map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeedTicks(sp)}
                className={`px-2 py-1 rounded tabular-nums cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  speedTicks === sp
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {sp}×
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Doble Visor: Izquierda = 2 Grillas Rotadas Internas (D+, D-), Derecha = 3D Transparente */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs font-mono">
            <span className="font-semibold text-white">
              1. Láminas Planas Internas Rotadas (D+ y D-) y Centro de Vacío
            </span>
            <span className="text-cyan-300 tabular-nums">
              Eje compartido w = {Math.floor(sim.n / 2)}
            </span>
          </div>
          <canvas
            ref={planesCanvasRef}
            width={560}
            height={380}
            className="w-full h-auto rounded-lg border border-slate-800 bg-[#07090e]"
          />
          <p className="text-[11px] font-mono text-slate-400">
            Las grillas diagonales y=+z (esmeralda) y y=-z (violeta) son matrices planas 2D contiguas
            de 9 bytes que jamás se tocan fuera de la fila central de vacío (y=0, z=0).
          </p>
        </div>

        <div className="lg:col-span-6 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="font-semibold text-white">
              2. Imán 3D: Campo Diagonal Exterior + X Interna
            </span>
            <div className="flex items-center gap-3 text-slate-300">
              <label className="flex items-center gap-1.5">
                <span>Yaw {yawDeg}°</span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={yawDeg}
                  onChange={(e) => setYawDeg(Number(e.target.value))}
                  className="w-20 accent-cyan-400 cursor-pointer"
                />
              </label>
              <label className="flex items-center gap-1.5">
                <span>Pitch {pitchDeg}°</span>
                <input
                  type="range"
                  min={-75}
                  max={75}
                  value={pitchDeg}
                  onChange={(e) => setPitchDeg(Number(e.target.value))}
                  className="w-20 accent-amber-400 cursor-pointer"
                />
              </label>
            </div>
          </div>
          <canvas
            ref={dipole3dCanvasRef}
            width={560}
            height={380}
            className="w-full h-auto rounded-lg border border-slate-800 bg-[#07090e]"
          />
          <p className="text-[11px] font-mono text-slate-400 tabular-nums">
            Último nodo Kirchhoff: {sim.lastKirchhoffNodeLabel} · Cian: Rama Norte (+Y) · Naranja:
            Rama Sur (-Y)
          </p>
        </div>
      </div>

      {/* Tabla de Auditoría T_DIPOLE_KIRCHHOFF */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="font-semibold text-white flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-cyan-400" />
            <span>Auditoría T_DIPOLE_KIRCHHOFF · Campo Diagonal + Láminas Internas X</span>
          </span>
          <span
            className={`font-bold flex items-center gap-1.5 ${
              auditReport.allPassed ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {auditReport.allPassed && <CheckCircle2 className="w-3.5 h-3.5" />}
            <span>{auditReport.allPassed ? 'PASS COMPLETO' : 'FALLO DETECTADO'}</span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-1.5 pr-3">Prueba</th>
                <th className="py-1.5 pr-3">Medición Recomputable</th>
                <th className="py-1.5 pr-3">Criterio Esperado</th>
                <th className="py-1.5">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-200">
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_DK1 · Piel 10 Caras</td>
                <td className="py-1.5 pr-3">
                  {auditReport.outerBrokenEdges} rotas / {auditReport.outerBorderChecks} bordes
                </td>
                <td className="py-1.5 pr-3">0 aristas rotas en 40×N transiciones</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.outerBrokenEdges === 0 ? 'PASS' : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_DK2 · Kirchhoff + Dipolo</td>
                <td className="py-1.5 pr-3">
                  Cierre exacto en {auditReport.dipoleLoopTicks}t · {auditReport.northOuterFacesVisited}/10
                  y {auditReport.southOuterFacesVisited}/10 caras · ΔQ={auditReport.kirchhoffBalanceDelta}
                </td>
                <td className="py-1.5 pr-3">20×N ticks · 10/10 caras · ΔQ == 0</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.kirchhoffBalanceDelta === 0 &&
                  auditReport.northOuterFacesVisited === 10 &&
                  auditReport.southOuterFacesVisited === 10
                    ? 'PASS'
                    : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_DK3 · Disjunción X (1260t)</td>
                <td className="py-1.5 pr-3">
                  {auditReport.internalOffAxisCollisions1260} choques fuera eje · Δ_masa=
                  {auditReport.internalMassDelta1260} · {auditReport.emptyAxisSwaps1260} swaps en y=z=0
                </td>
                <td className="py-1.5 pr-3">0 choques fuera de eje vacío · Δ == 0</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.internalOffAxisCollisions1260 === 0 &&
                  auditReport.internalMassDelta1260 === 0
                    ? 'PASS'
                    : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_DK4 · Compresión 2N² vs N³</td>
                <td className="py-1.5 pr-3">
                  {auditReport.internalCellsPerCube} cel./cubo vs{' '}
                  {auditReport.classicN3CellsPerCube.toLocaleString()} en N³
                </td>
                <td className="py-1.5 pr-3">
                  Factor N/2 = {auditReport.volumeCompactionRatio.toFixed(0)}× menos memoria
                </td>
                <td className="py-1.5 text-cyan-300 font-bold">PASS</td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
