/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PROTOTIPO AISLADO EN 06. PROGRAMADORES:
 * Acoplamiento 2x1 (Cubo A + Cubo B) con Válvula Booleana O(1),
 * Lectura 1 (capacidad libre (A*B)/(A+B)), Lectura 2 (tensión ocupada (A*B)/(A+B)),
 * Flujo Perimetral de 10 caras (6*N) y Flujo de Volumen con eco en ticks.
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
  ArrowRightLeft,
} from 'lucide-react';
import {
  COUPLED_MAX_OCC,
  CUBE_FACES_META,
  Coupled2x1AuditReport,
  Coupled2x1VoxelState,
  CoupledClockRatioMode,
  CoupledValveMode,
  createCoupled2x1State,
  cubeCellTo3D,
  evaluateCoupledValveO1,
  getCellByteOffset,
  runCoupled2x1Audit,
  stepCoupled2x1State,
} from '../kernel/luct_voxel_cube_o1';

const GRID_SIZES = [8, 16, 32, 56] as const;

function projectDual3D(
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

  const dist = 5.4;
  const perspective = dist / (dist - z2);
  return {
    px: cx + x1 * scale * perspective,
    py: cy - y2 * scale * perspective,
    depth: z2,
  };
}

export const Coupled2x1AuditPanel: React.FC = () => {
  const [gridN, setGridN] = useState<number>(16);
  const [occA, setOccA] = useState<number>(15);
  const [occB, setOccB] = useState<number>(18);
  const [valveMode, setValveMode] = useState<CoupledValveMode>('booleana_dual');
  const [clockRatio, setClockRatio] = useState<CoupledClockRatioMode>('60_63');
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [speedTicks, setSpeedTicks] = useState<number>(1);
  const [yawDeg, setYawDeg] = useState<number>(-28);
  const [pitchDeg, setPitchDeg] = useState<number>(22);
  const [renderVersion, setRenderVersion] = useState<number>(0);

  const simRef = useRef<Coupled2x1VoxelState>(
    createCoupled2x1State(16, 15, 18, 'booleana_dual', '60_63')
  );
  const crossCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cube3dCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const auditReport: Coupled2x1AuditReport = useMemo(() => runCoupled2x1Audit(gridN), [gridN]);
  const liveMetrics = useMemo(
    () => evaluateCoupledValveO1(occA, occB, valveMode, gridN),
    [occA, occB, valveMode, gridN]
  );

  // Actualiza densidad y modos en vivo sin reiniciar la trayectoria si solo cambia occA/occB/válvula
  useEffect(() => {
    const sim = simRef.current;
    sim.occA = occA;
    sim.occB = occB;
    sim.valveMode = valveMode;
    sim.clockRatio = clockRatio;
    sim.clockModA = clockRatio === '60_63' ? 60 : 63;
    sim.clockModB = clockRatio === '60_63' ? 63 : 60;
    setRenderVersion((v) => v + 1);
  }, [occA, occB, valveMode, clockRatio]);

  const handleReset = useCallback(
    (
      nextN = gridN,
      nextOccA = occA,
      nextOccB = occB,
      nextValve = valveMode,
      nextClock = clockRatio
    ) => {
      simRef.current = createCoupled2x1State(nextN, nextOccA, nextOccB, nextValve, nextClock);
      setGridN(nextN);
      setOccA(nextOccA);
      setOccB(nextOccB);
      setValveMode(nextValve);
      setClockRatio(nextClock);
      setRenderVersion((v) => v + 1);
    },
    [gridN, occA, occB, valveMode, clockRatio]
  );

  const handleStep = useCallback((steps: number) => {
    stepCoupled2x1State(simRef.current, steps);
    setRenderVersion((v) => v + 1);
  }, []);

  const drawCross2D = useCallback(() => {
    const canvas = crossCanvasRef.current;
    const sim = simRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);

    const m = evaluateCoupledValveO1(sim.occA, sim.occB, sim.valveMode, sim.n);

    // Bandas ecuatoriales unfolded:
    // Cubo A: [-X (3)] [ +Z (2) ] [+X muro (0)] | MEMBRANA | B: [-X muro (3)] [ +Z (2) ] [ +X (0) ] [ -Z (5) ]
    // Mostramos los 4 paneles principales simétricos alrededor de la membrana central:
    // Izquierda: A(-X face 3), A(+Z face 2), A(-Z face 5) | Centro: Muro 0<->3 | Derecha: B(+Z face 2), B(+X face 0), B(-Z face 5)
    const faceSize = 96;
    const wallGap = 42;
    const leftBlockW = faceSize * 2;
    const totalW = leftBlockW * 2 + wallGap;
    const originX = Math.floor((w - totalW) / 2);
    const topY = 58;
    const cellPx = faceSize / sim.n;

    const panels: Array<{
      cube: 'A' | 'B';
      face: number;
      title: string;
      x: number;
      y: number;
    }> = [
      { cube: 'A', face: 3, title: 'A -X [8]', x: originX, y: topY },
      { cube: 'A', face: 2, title: 'A +Z [2]', x: originX + faceSize, y: topY },
      { cube: 'A', face: 5, title: 'A -Z [7]', x: originX + faceSize, y: topY + faceSize + 18 },
      {
        cube: 'A',
        face: 0,
        title: 'A +X [1] (Muro)',
        x: originX,
        y: topY + faceSize + 18,
      },
      {
        cube: 'B',
        face: 2,
        title: 'B +Z [2]',
        x: originX + leftBlockW + wallGap,
        y: topY,
      },
      {
        cube: 'B',
        face: 0,
        title: 'B +X [1]',
        x: originX + leftBlockW + wallGap + faceSize,
        y: topY,
      },
      {
        cube: 'B',
        face: 3,
        title: 'B -X [8] (Muro)',
        x: originX + leftBlockW + wallGap,
        y: topY + faceSize + 18,
      },
      {
        cube: 'B',
        face: 5,
        title: 'B -Z [7]',
        x: originX + leftBlockW + wallGap + faceSize,
        y: topY + faceSize + 18,
      },
    ];

    const panelPosMap = new Map<string, { x: number; y: number }>();

    for (const p of panels) {
      panelPosMap.set(`${p.cube}:${p.face}`, { x: p.x, y: p.y });
      const view = p.cube === 'A' ? sim.viewA : sim.viewB;
      const densityFactor = p.cube === 'A' ? sim.occA / COUPLED_MAX_OCC : sim.occB / COUPLED_MAX_OCC;

      for (let v = 0; v < sim.n; v++) {
        for (let u = 0; u < sim.n; u++) {
          const off = getCellByteOffset(p.face, u, v, sim.n);
          const zVal = view.getInt16(off + 4, true);
          const norm = Math.max(0, Math.min(1, zVal / 55));
          if (p.cube === 'A') {
            ctx.fillStyle = `rgb(${Math.round(12 + densityFactor * 28)}, ${Math.round(58 + norm * 145)}, ${Math.round(92 + norm * 145)})`;
          } else {
            ctx.fillStyle = `rgb(${Math.round(52 + densityFactor * 165)}, ${Math.round(48 + norm * 115 - densityFactor * 22)}, ${Math.round(30 + (1 - densityFactor) * 90)})`;
          }
          ctx.fillRect(
            p.x + u * cellPx,
            p.y + (sim.n - 1 - v) * cellPx,
            Math.ceil(cellPx),
            Math.ceil(cellPx)
          );
        }
      }

      const isWallFace = (p.cube === 'A' && p.face === 0) || (p.cube === 'B' && p.face === 3);
      ctx.strokeStyle = isWallFace
        ? m.gate === 1
          ? '#34d399'
          : '#f59e0b'
        : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = isWallFace ? 1.8 : 1;
      ctx.strokeRect(p.x + 0.5, p.y + 0.5, faceSize - 1, faceSize - 1);

      ctx.fillStyle = 'rgba(7, 9, 14, 0.8)';
      ctx.fillRect(p.x + 3, p.y + 3, faceSize - 6, 15);
      ctx.fillStyle = p.cube === 'A' ? '#67e8f9' : '#fcd34d';
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(p.title, p.x + 6, p.y + 13);
    }

    // Muro Compartido Central / Válvula Booleana (Epiglotis)
    const wallX = originX + leftBlockW + Math.floor(wallGap / 2);
    ctx.strokeStyle = m.gate === 1 ? '#10b981' : '#f43f5e';
    ctx.lineWidth = m.gate === 1 ? 3 : 5;
    ctx.setLineDash(m.gate === 1 ? [6, 5] : []);
    ctx.beginPath();
    ctx.moveTo(wallX, topY - 8);
    ctx.lineTo(wallX, topY + faceSize * 2 + 24);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = m.gate === 1 ? '#064e3b' : '#4c0519';
    ctx.strokeStyle = m.gate === 1 ? '#34d399' : '#fb7185';
    ctx.lineWidth = 1.5;
    ctx.fillRect(wallX - 18, topY + faceSize - 12, 36, 36);
    ctx.strokeRect(wallX - 18, topY + faceSize - 12, 36, 36);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(m.gate === 1 ? 'GATE 1' : 'GATE 0', wallX, topY + faceSize + 4);
    ctx.fillText(m.gate === 1 ? 'ABRE' : 'REBOTA', wallX, topY + faceSize + 17);
    ctx.textAlign = 'left';

    // Etiquetas superiores de reloj 60:63 / 63:60
    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `CUBO A (occ=${sim.occA}/63 · reloj ${sim.tickCount % sim.clockModA}/${sim.clockModA})`,
      originX,
      36
    );
    ctx.fillText(
      `CUBO B (occ=${sim.occB}/63 · reloj ${sim.tickCount % sim.clockModB}/${sim.clockModB})`,
      originX + leftBlockW + wallGap,
      36
    );

    // Estelas Perímetro (Cian) y Volumen (Esmeralda si gate=1 / Ámbar si gate=0)
    const drawTrail = (
      trail: Coupled2x1VoxelState['perimTrail'],
      colorBase: string,
      headColor: string
    ) => {
      for (let i = 0; i < trail.length; i++) {
        const pt = trail[i];
        const pos = panelPosMap.get(`${pt.cube}:${pt.face}`);
        if (!pos) continue;
        const px = pos.x + (pt.u + 0.5) * cellPx;
        const py = pos.y + (sim.n - 1 - pt.v + 0.5) * cellPx;
        const alpha = (i + 1) / trail.length;
        ctx.fillStyle =
          i === trail.length - 1
            ? headColor
            : `rgba(${colorBase}, ${(0.22 + alpha * 0.72).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(
          px,
          py,
          i === trail.length - 1 ? Math.max(3.4, cellPx * 0.55) : Math.max(1.5, cellPx * 0.28),
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    };

    drawTrail(sim.perimTrail, '34,211,238', '#ffffff');
    drawTrail(
      sim.volTrail,
      sim.lastGate === 1 ? '52,211,153' : '251,146,60',
      sim.lastGate === 1 ? '#6ee7b7' : '#fda4af'
    );

    // Leyenda inferior
    ctx.fillStyle = '#94a3b8';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `Cian: Perímetro exterior 10 caras (${sim.lastPerimLoopTicks}t vs ${8 * sim.n}t)   |   Verde/Ámbar: Sonda Volumen ↔ Muro (eco ${sim.lastEchoWallTicks}t)`,
      18,
      h - 14
    );
  }, []);

  const drawCubes3D = useCallback(() => {
    const canvas = cube3dCanvasRef.current;
    const sim = simRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);

    const m = evaluateCoupledValveO1(sim.occA, sim.occB, sim.valveMode, sim.n);
    const cx = w / 2;
    const cy = h / 2 + 8;
    const scale = Math.min(w, h) * 0.21;
    const yawRad = (yawDeg * Math.PI) / 180;
    const pitchRad = (pitchDeg * Math.PI) / 180;

    // Cubo A centrado en x = -1.03, Cubo B centrado en x = +1.03 (muro compartido en x ≈ 0)
    const cubesSpec: Array<{
      cube: 'A' | 'B';
      xShift: number;
      view: DataView;
      occNorm: number;
    }> = [
      { cube: 'A', xShift: -1.03, view: sim.viewA, occNorm: sim.occA / COUPLED_MAX_OCC },
      { cube: 'B', xShift: 1.03, view: sim.viewB, occNorm: sim.occB / COUPLED_MAX_OCC },
    ];

    const faceItems: Array<{
      cube: 'A' | 'B';
      faceId: number;
      xShift: number;
      view: DataView;
      occNorm: number;
      depth: number;
    }> = [];

    for (const c of cubesSpec) {
      for (const meta of CUBE_FACES_META) {
        const pCenter = projectDual3D(
          meta.normal[0] + c.xShift,
          meta.normal[1],
          meta.normal[2],
          yawRad,
          pitchRad,
          cx,
          cy,
          scale
        );
        faceItems.push({
          cube: c.cube,
          faceId: meta.faceId,
          xShift: c.xShift,
          view: c.view,
          occNorm: c.occNorm,
          depth: pCenter.depth,
        });
      }
    }
    faceItems.sort((a, b) => a.depth - b.depth);

    const step = sim.n >= 48 ? 4 : sim.n >= 24 ? 2 : 1;

    for (const item of faceItems) {
      const meta = CUBE_FACES_META[item.faceId];
      // Ocultar caras traseras al observador excepto si queremos borde suave
      const isSharedSeamFace =
        (item.cube === 'A' && item.faceId === 0) || (item.cube === 'B' && item.faceId === 3);

      // En un par 2x1, las caras frontales de cara al observador se ven según su vector normal respecto a cámara
      const nRotZ =
        (-meta.normal[0] * Math.sin(yawRad) + meta.normal[2] * Math.cos(yawRad)) *
          Math.cos(pitchRad) +
        meta.normal[1] * Math.sin(pitchRad);

      if (nRotZ < -0.05 && !isSharedSeamFace) {
        continue;
      }

      if (isSharedSeamFace) {
        // Resaltar la membrana compartida central x ≈ 0
        const seamCorners = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([s, t]) =>
          projectDual3D(
            meta.normal[0] + item.xShift + s * meta.axisU[0] + t * meta.axisV[0],
            meta.normal[1] + s * meta.axisU[1] + t * meta.axisV[1],
            meta.normal[2] + s * meta.axisU[2] + t * meta.axisV[2],
            yawRad,
            pitchRad,
            cx,
            cy,
            scale
          )
        );
        ctx.fillStyle =
          m.gate === 1 ? 'rgba(16, 185, 129, 0.22)' : 'rgba(244, 63, 94, 0.28)';
        ctx.strokeStyle = m.gate === 1 ? '#34d399' : '#fb7185';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(seamCorners[0].px, seamCorners[0].py);
        for (let k = 1; k < 4; k++) ctx.lineTo(seamCorners[k].px, seamCorners[k].py);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        continue;
      }

      for (let v = 0; v < sim.n; v += step) {
        for (let u = 0; u < sim.n; u += step) {
          const s0 = (2 * u) / sim.n - 1;
          const s1 = (2 * Math.min(sim.n, u + step)) / sim.n - 1;
          const t0 = (2 * v) / sim.n - 1;
          const t1 = (2 * Math.min(sim.n, v + step)) / sim.n - 1;

          const p00 = projectDual3D(
            meta.normal[0] + item.xShift + s0 * meta.axisU[0] + t0 * meta.axisV[0],
            meta.normal[1] + s0 * meta.axisU[1] + t0 * meta.axisV[1],
            meta.normal[2] + s0 * meta.axisU[2] + t0 * meta.axisV[2],
            yawRad,
            pitchRad,
            cx,
            cy,
            scale
          );
          const p10 = projectDual3D(
            meta.normal[0] + item.xShift + s1 * meta.axisU[0] + t0 * meta.axisV[0],
            meta.normal[1] + s1 * meta.axisU[1] + t0 * meta.axisV[1],
            meta.normal[2] + s1 * meta.axisU[2] + t0 * meta.axisV[2],
            yawRad,
            pitchRad,
            cx,
            cy,
            scale
          );
          const p11 = projectDual3D(
            meta.normal[0] + item.xShift + s1 * meta.axisU[0] + t1 * meta.axisV[0],
            meta.normal[1] + s1 * meta.axisU[1] + t1 * meta.axisV[1],
            meta.normal[2] + s1 * meta.axisU[2] + t1 * meta.axisV[2],
            yawRad,
            pitchRad,
            cx,
            cy,
            scale
          );
          const p01 = projectDual3D(
            meta.normal[0] + item.xShift + s0 * meta.axisU[0] + t1 * meta.axisV[0],
            meta.normal[1] + s0 * meta.axisU[1] + t1 * meta.axisV[1],
            meta.normal[2] + s0 * meta.axisU[2] + t1 * meta.axisV[2],
            yawRad,
            pitchRad,
            cx,
            cy,
            scale
          );

          const off = getCellByteOffset(item.faceId, u, v, sim.n);
          const zVal = item.view.getInt16(off + 4, true);
          const norm = Math.max(0, Math.min(1, zVal / 55));

          if (item.cube === 'A') {
            ctx.fillStyle = `rgb(${Math.round(14 + item.occNorm * 35)}, ${Math.round(68 + norm * 140)}, ${Math.round(105 + norm * 135)})`;
          } else {
            ctx.fillStyle = `rgb(${Math.round(58 + item.occNorm * 165)}, ${Math.round(55 + norm * 105 - item.occNorm * 20)}, ${Math.round(36 + (1 - item.occNorm) * 85)})`;
          }

          ctx.beginPath();
          ctx.moveTo(p00.px, p00.py);
          ctx.lineTo(p10.px, p10.py);
          ctx.lineTo(p11.px, p11.py);
          ctx.lineTo(p01.px, p01.py);
          ctx.closePath();
          ctx.fill();
        }
      }

      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([s, t]) =>
        projectDual3D(
          meta.normal[0] + item.xShift + s * meta.axisU[0] + t * meta.axisV[0],
          meta.normal[1] + s * meta.axisU[1] + t * meta.axisV[1],
          meta.normal[2] + s * meta.axisU[2] + t * meta.axisV[2],
          yawRad,
          pitchRad,
          cx,
          cy,
          scale
        )
      );
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.45)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(corners[0].px, corners[0].py);
      for (let k = 1; k < 4; k++) ctx.lineTo(corners[k].px, corners[k].py);
      ctx.closePath();
      ctx.stroke();
    }

    // Dibujar estelas 3D continuas (Perímetro cian + Sonda de Volumen)
    const drawTrail3D = (
      trail: Coupled2x1VoxelState['perimTrail'],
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
        const pa = projectDual3D(
          a3[0] * 1.02 + aShift,
          a3[1] * 1.02,
          a3[2] * 1.02,
          yawRad,
          pitchRad,
          cx,
          cy,
          scale
        );
        const pb = projectDual3D(
          b3[0] * 1.02 + bShift,
          b3[1] * 1.02,
          b3[2] * 1.02,
          yawRad,
          pitchRad,
          cx,
          cy,
          scale
        );
        const alpha = i / trail.length;
        ctx.strokeStyle = `rgba(${rgb}, ${(0.25 + alpha * 0.72).toFixed(2)})`;
        ctx.lineWidth = pb.depth > -0.2 ? 2.4 : 1.2;
        ctx.beginPath();
        ctx.moveTo(pa.px, pa.py);
        ctx.lineTo(pb.px, pb.py);
        ctx.stroke();
      }
      const head = trail[trail.length - 1];
      const h3 = cubeCellTo3D(head.face, head.u, head.v, sim.n);
      const hShift = head.cube === 'A' ? -1.03 : 1.03;
      const ph = projectDual3D(
        h3[0] * 1.03 + hShift,
        h3[1] * 1.03,
        h3[2] * 1.03,
        yawRad,
        pitchRad,
        cx,
        cy,
        scale
      );
      ctx.fillStyle = headColor;
      ctx.beginPath();
      ctx.arc(ph.px, ph.py, 4.6, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    };

    drawTrail3D(sim.perimTrail, '34,211,238', '#22d3ee');
    drawTrail3D(
      sim.volTrail,
      sim.lastGate === 1 ? '52,211,153' : '251,146,60',
      sim.lastGate === 1 ? '#10b981' : '#f97316'
    );

    // Etiquetas 3D sobre A y B
    const pLabA = projectDual3D(-1.03, 1.48, 0, yawRad, pitchRad, cx, cy, scale);
    const pLabB = projectDual3D(1.03, 1.48, 0, yawRad, pitchRad, cx, cy, scale);
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#67e8f9';
    ctx.fillText(`CUBO A · occ=${sim.occA}`, pLabA.px, pLabA.py);
    ctx.fillStyle = '#fcd34d';
    ctx.fillText(`CUBO B · occ=${sim.occB}`, pLabB.px, pLabB.py);
    ctx.textAlign = 'left';
  }, [yawDeg, pitchDeg]);

  useEffect(() => {
    drawCross2D();
    drawCubes3D();
  }, [renderVersion, drawCross2D, drawCubes3D]);

  useEffect(() => {
    if (!isRunning) return;
    let rafId = 0;
    const tick = () => {
      stepCoupled2x1State(simRef.current, speedTicks);
      drawCross2D();
      drawCubes3D();
      setRenderVersion((v) => (v + 1) % 1_000_000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning, speedTicks, drawCross2D, drawCubes3D]);

  const sim = simRef.current;
  const massDelta = sim.currentTotalLoad - sim.initialTotalLoad;

  return (
    <div className="space-y-4">
      {/* Cabecera de control de tiempo */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <span>Prototipo 2×1 Acoplado</span>
            <span aria-hidden="true">·</span>
            <span>Muro Compartido +X[1] ↔ -X[8]</span>
            <span aria-hidden="true">·</span>
            <span>Sincronía {clockRatio === '60_63' ? '60 : 63' : '63 : 60'}</span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <ArrowRightLeft className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>Acoplamiento Dual: Perímetro (10 Caras) vs Volumen & Válvula Booleana O(1)</span>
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
              handleStep(420);
            }}
            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>+420 (20×21)</span>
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

      {/* 4 Métricas Duras en Tiempo Real (Lectura 1, Lectura 2, Válvula/Eco, Conservación) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            Lectura 1 · Paso Libre (A×B)/(A+B)
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-2xl font-bold text-emerald-300">T = {liveMetrics.permFreeT}</span>
            <span className="text-xs text-slate-400 truncate">
              libres: {liveMetrics.freeA} y {liveMetrics.freeB}
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums truncate">
            ({liveMetrics.freeA}×{liveMetrics.freeB})÷({liveMetrics.freeA + liveMetrics.freeB}) ={' '}
            {liveMetrics.permFreeT}
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            Lectura 2 · Tensión Ocupada (A×B)/(A+B)
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-2xl font-bold text-amber-300">S = {liveMetrics.tensionOccS}</span>
            <span className="text-xs text-slate-400 truncate">
              cargas: {liveMetrics.occA} y {liveMetrics.occB}
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums truncate">
            ({liveMetrics.occA}×{liveMetrics.occB})÷({liveMetrics.occA + liveMetrics.occB}) ={' '}
            {liveMetrics.tensionOccS} · Presión {liveMetrics.pressurePct}%
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            Válvula Booleana O(1) · Eco en Muro
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span
              className={`text-2xl font-bold ${
                liveMetrics.gate === 1 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {liveMetrics.gate === 1 ? 'GATE 1 · ABRE' : 'GATE 0 · REBOTA'}
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums truncate">
            Eco real: {sim.lastEchoWallTicks} ticks (esperado {liveMetrics.expectedEchoTicks}t)
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            Conservación y Ahorro Perimetral
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-2xl font-bold text-white">Δ = {massDelta}</span>
            <span className="text-xs text-cyan-300 truncate">
              {sim.lastPerimLoopTicks}t vs {8 * sim.n}t (-25%)
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-emerald-400 tabular-nums flex items-center gap-1.5">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate">
              Choques P↔V: {sim.collisionPVCount} · Ticks: {sim.tickCount}
            </span>
          </div>
        </div>
      </div>

      {/* Controles de Material / Saturación, Válvula Booleana y Reloj 60:63 */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono text-slate-400">Válvula CV3:</span>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
              {(
                [
                  { id: 'booleana_dual', label: 'Dual Booleana (T ≥ S)' },
                  { id: 'lectura_1_libre', label: 'Lectura 1 (Libre T > 0)' },
                  { id: 'lectura_2_tension', label: 'Lectura 2 (Tensión S < 12)' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setValveMode(opt.id)}
                  className={`px-2.5 py-1 rounded text-xs font-mono cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    valveMode === opt.id
                      ? 'bg-emerald-400 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-mono text-slate-400">Relojes A:B:</span>
            <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
              {(
                [
                  { id: '60_63', label: '60 : 63' },
                  { id: '63_60', label: '63 : 60' },
                ] as const
              ).map((r) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => setClockRatio(r.id)}
                  className={`px-2.5 py-1 rounded text-xs font-mono tabular-nums cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    clockRatio === r.id
                      ? 'bg-cyan-400 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {r.label}
                </button>
              ))}
            </div>

            <span className="text-xs font-mono text-slate-400 ml-1">N:</span>
            <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
              {GRID_SIZES.map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => handleReset(sz, occA, occB, valveMode, clockRatio)}
                  className={`px-2 py-1 rounded text-xs font-mono tabular-nums cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    gridN === sz
                      ? 'bg-cyan-500 text-slate-950 font-bold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {sz}
                </button>
              ))}
            </div>

            <span className="text-xs font-mono text-slate-400 ml-1">Vel:</span>
            <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
              {[1, 4, 14].map((sp) => (
                <button
                  key={sp}
                  type="button"
                  onClick={() => setSpeedTicks(sp)}
                  className={`px-2 py-1 rounded text-xs font-mono tabular-nums cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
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

        {/* Sliders de densidad / material + presets instantáneos */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-center pt-2 border-t border-slate-800/80 text-xs font-mono text-slate-300">
          <label className="lg:col-span-3 flex items-center justify-between gap-2">
            <span className="tabular-nums whitespace-nowrap">Ocupación A: {occA}/63</span>
            <input
              type="range"
              min={0}
              max={63}
              value={occA}
              onChange={(e) => setOccA(Number(e.target.value))}
              className="w-32 accent-cyan-400 cursor-pointer"
            />
          </label>
          <label className="lg:col-span-3 flex items-center justify-between gap-2">
            <span className="tabular-nums whitespace-nowrap">Ocupación B: {occB}/63</span>
            <input
              type="range"
              min={0}
              max={63}
              value={occB}
              onChange={(e) => setOccB(Number(e.target.value))}
              className="w-32 accent-amber-400 cursor-pointer"
            />
          </label>
          <div className="lg:col-span-6 flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400 mr-1">Material Cubo B:</span>
            {[
              { label: 'Vacío (0)', val: 0 },
              { label: 'Fluido (21)', val: 21 },
              { label: 'Umbral 63 (48)', val: 48 },
              { label: 'Sólido Denso (63)', val: 63 },
            ].map((preset) => (
              <button
                key={preset.val}
                type="button"
                onClick={() => setOccB(preset.val)}
                className={`px-2.5 py-1 rounded border text-xs font-mono cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  occB === preset.val
                    ? 'bg-slate-200 text-slate-950 border-white font-bold'
                    : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Doble Visor Sincronizado 2D Membrana + 3D Cubos Acoplados */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs font-mono">
            <span className="font-semibold text-white">
              1. Corte Plano Dual y Válvula en Membrana 0 ↔ 3
            </span>
            <span className="text-slate-400 tabular-nums">
              Cruce A+B ≤ 63 ({occA + occB}/63)
            </span>
          </div>
          <canvas
            ref={crossCanvasRef}
            width={560}
            height={360}
            className="w-full h-auto rounded-lg border border-slate-800 bg-[#07090e]"
          />
          <p className="text-[11px] font-mono text-slate-400">
            Cuando Cubo B es permeable (occA + occB ≤ 63), la compuerta booleana abre el volumen
            (eco largo {4 * sim.n + 2} ticks). Cuando B se satura, la válvula cierra y refleja en{' '}
            2 ticks exactos con presión 100%.
          </p>
        </div>

        <div className="lg:col-span-6 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="font-semibold text-white">
              2. Cubos 3D Acoplados (10 Caras Externas + Costura)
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
            ref={cube3dCanvasRef}
            width={560}
            height={360}
            className="w-full h-auto rounded-lg border border-slate-800 bg-[#07090e]"
          />
          <p className="text-[11px] font-mono text-slate-400 tabular-nums">
            Impactos en muro: {sim.wallHitsCount} · Penetraciones en B: {sim.penetrationCount} ·
            Rebotes rígidos: {sim.reboundCount} · Carga A={sim.loadCubeA.toLocaleString()} / B=
            {sim.loadCubeB.toLocaleString()}
          </p>
        </div>
      </div>

      {/* Tabla de Auditoría T_COUPLED_2X1 */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="font-semibold text-white flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-emerald-400" />
            <span>Auditoría T_COUPLED_2X1 · Validación de Ambas Lecturas y Válvula Booleana</span>
          </span>
          <span
            className={`font-bold ${auditReport.allPassed ? 'text-emerald-400' : 'text-rose-400'}`}
          >
            {auditReport.allPassed ? 'PASS COMPLETO' : 'FALLO DETECTADO'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-1.5 pr-3">Prueba</th>
                <th className="py-1.5 pr-3">Medición Real (1,260 ticks · 60×63)</th>
                <th className="py-1.5 pr-3">Criterio Esperado</th>
                <th className="py-1.5">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-200">
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_C1 · Conservación A+B</td>
                <td className="py-1.5 pr-3">Δ = {auditReport.massDelta1260} (suave + sólido)</td>
                <td className="py-1.5 pr-3">Δ == 0 exacto en 1,260 ticks</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.massDelta1260 === 0 ? 'PASS' : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_C2 · Contraste Dureza</td>
                <td className="py-1.5 pr-3">
                  B=18 → Gate {auditReport.softGate} ({auditReport.softOccBEchoTicks}t) · B=63 → Gate{' '}
                  {auditReport.solidGate} ({auditReport.solidOccBEchoTicks}t,{' '}
                  {auditReport.solidPressurePct}%)
                </td>
                <td className="py-1.5 pr-3">
                  Suave penetra ({4 * auditReport.n + 2}t) · Sólido rebota en 2t
                </td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.softGate === 1 &&
                  auditReport.solidGate === 0 &&
                  auditReport.solidOccBEchoTicks === 2
                    ? 'PASS'
                    : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_C3 · Ahorro Perimetral</td>
                <td className="py-1.5 pr-3">
                  {auditReport.perimLoopTicks} ticks vs {auditReport.isolatedLoopTicks} aislados (-
                  {auditReport.perimCycleSavingsPct.toFixed(0)}%)
                </td>
                <td className="py-1.5 pr-3">6×N ticks en piel compartida de 10 caras</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.perimLoopTicks === 6 * auditReport.n ? 'PASS' : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_C4 · Dualidad Exacta 63</td>
                <td className="py-1.5 pr-3">
                  Inversión en occA + occB = 63 (T == S) sin empate por redondeo
                </td>
                <td className="py-1.5 pr-3">20+43 → Gate 1 · 20+44 → Gate 0</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.dualFlipAt63Confirmed ? 'PASS' : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_C5 · Cero Choques P↔V</td>
                <td className="py-1.5 pr-3">{auditReport.collisionPV1260} colisiones en 1,260t</td>
                <td className="py-1.5 pr-3">0 choques simultáneos entre ambos flujos</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.collisionPV1260 === 0 ? 'PASS' : 'FAIL'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
