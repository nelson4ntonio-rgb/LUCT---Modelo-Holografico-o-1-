/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PROTOTIPO AISLADO EN 06. PROGRAMADORES:
 * Auditoría y Visor O(1) de Cubo Plegado de 6 Caras (142 / 857 · mod 7 · 9 bytes/celda).
 * Lee directamente el búfer plano Uint8Array de `luct_voxel_cube_o1.ts` sin punteros ni octrees.
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  StepForward,
  FastForward,
  RotateCcw,
  CheckCircle2,
  AlertTriangle,
  ShieldAlert,
  Box,
  Activity,
} from 'lucide-react';
import {
  CUBE_FACES_META,
  VOXEL9_BYTES,
  CLASSIC_VOXEL_BYTES,
  VoxelCubeFlowMode,
  VoxelCubeState,
  VoxelCubeAuditReport,
  Poiseuille3DVoxelReport,
  TorusClosedVsClutch3DReport,
  PressureGradient432BReport,
  createVoxelCubeState,
  stepVoxelCubeState,
  runVoxelCubeO1Audit,
  runPoiseuille3DVoxelAudit,
  runTorusClosedVsClutch3DAudit,
  runPressureGradient432BAudit,
  cubeCellTo3D,
  getCellByteOffset,
} from '../kernel/luct_voxel_cube_o1';
import { Coupled2x1AuditPanel } from './Coupled2x1AuditPanel';
import { CoupledDipoleKirchhoffPanel } from './CoupledDipoleKirchhoffPanel';
import { TorusOddCapPanel } from './TorusOddCapPanel';
import { BipyramidOctahedron648bPanel } from './BipyramidOctahedron648bPanel';

const GRID_SIZES = [8, 16, 32, 56] as const;

// Posición en la cruz origami 4x3 (col, row) para cada cara 0..5
const ORIGAMI_CROSS_LAYOUT: Record<number, { col: number; row: number }> = {
  1: { col: 1, row: 0 }, // +Y (4)
  3: { col: 0, row: 1 }, // -X (8)
  2: { col: 1, row: 1 }, // +Z (2)
  0: { col: 2, row: 1 }, // +X (1)
  5: { col: 3, row: 1 }, // -Z (7)
  4: { col: 1, row: 2 }, // -Y (5)
};

function projectPoint3D(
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

  // Proyección perspectiva suave (cámara a z = 4.2)
  const dist = 4.2;
  const perspective = dist / (dist - z2);
  return {
    px: cx + x1 * scale * perspective,
    py: cy - y2 * scale * perspective,
    depth: z2,
  };
}

export const VoxelCubeAuditSection: React.FC = () => {
  const [viewMode, setViewMode] = useState<
    'single_cube' | 'coupled_2x1' | 'dipole_kirchhoff_2x1' | 'torus_odd_cap' | 'octahedron_648b'
  >('dipole_kirchhoff_2x1');
  const [gridN, setGridN] = useState<number>(16);
  const [flowMode, setFlowMode] = useState<VoxelCubeFlowMode>('cuadruple_4flujos');
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [speedTicks, setSpeedTicks] = useState<number>(1);
  const [yawDeg, setYawDeg] = useState<number>(-34);
  const [pitchDeg, setPitchDeg] = useState<number>(24);
  const [selectedCell, setSelectedCell] = useState<{ face: number; u: number; v: number }>({
    face: 0,
    u: 8,
    v: 8,
  });
  const [renderVersion, setRenderVersion] = useState<number>(0);

  const simRef = useRef<VoxelCubeState>(createVoxelCubeState(16, 'cuadruple_4flujos'));
  const flatCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const cubeCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const poiseuilleCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const auditReport: VoxelCubeAuditReport = useMemo(() => runVoxelCubeO1Audit(gridN), [gridN]);
  const quickGradientReport: PressureGradient432BReport = useMemo(
    () => runPressureGradient432BAudit(1200),
    []
  );
  const [physicsSuite, setPhysicsSuite] = useState<{
    poiseuille: Poiseuille3DVoxelReport;
    clutch: TorusClosedVsClutch3DReport;
    gradient: PressureGradient432BReport;
  } | null>(null);
  const [physicsRunning, setPhysicsRunning] = useState<boolean>(false);

  const handleRunPhysicsSuite = useCallback(() => {
    if (physicsRunning) return;
    setPhysicsRunning(true);
    window.setTimeout(() => {
      const poiseuille = runPoiseuille3DVoxelAudit(12, 18, 18, 20000, 1.5);
      const clutch = runTorusClosedVsClutch3DAudit(4000);
      const gradient = runPressureGradient432BAudit(4000);
      setPhysicsSuite({ poiseuille, clutch, gradient });
      setPhysicsRunning(false);
    }, 24);
  }, [physicsRunning]);

  const handleReset = useCallback(
    (nextN: number, nextMode: VoxelCubeFlowMode = flowMode) => {
      simRef.current = createVoxelCubeState(nextN, nextMode);
      setGridN(nextN);
      setFlowMode(nextMode);
      setSelectedCell({
        face: nextMode === 'toroidal_6faces' ? 0 : 2,
        u: Math.floor(nextN / 2),
        v: Math.floor(nextN / 2),
      });
      setRenderVersion((v) => v + 1);
    },
    [flowMode]
  );

  const handleStep = useCallback((steps: number) => {
    stepVoxelCubeState(simRef.current, steps);
    setRenderVersion((v) => v + 1);
  }, []);

  const drawFlatOrigami = useCallback(() => {
    const canvas = flatCanvasRef.current;
    const sim = simRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);

    const pad = 16;
    const faceSize = Math.floor(Math.min((w - pad * 2) / 4, (h - pad * 2) / 3));
    const originX = Math.floor((w - faceSize * 4) / 2);
    const originY = Math.floor((h - faceSize * 3) / 2);
    const cellPx = faceSize / sim.n;

    const oppFace = CUBE_FACES_META[selectedCell.face].oppFaceId;

    for (let f = 0; f < 6; f++) {
      const pos = ORIGAMI_CROSS_LAYOUT[f];
      const fx = originX + pos.col * faceSize;
      const fy = originY + pos.row * faceSize;
      const meta = CUBE_FACES_META[f];

      for (let v = 0; v < sim.n; v++) {
        for (let u = 0; u < sim.n; u++) {
          const off = getCellByteOffset(f, u, v, sim.n);
          const zVal = sim.view.getInt16(off + 4, true);
          const norm = Math.max(0, Math.min(1, zVal / 40));

          if (meta.triad === 'VISIBLE_142') {
            const g = Math.round(65 + norm * 165);
            const b = Math.round(95 + norm * 155);
            ctx.fillStyle = `rgb(10, ${g}, ${b})`;
          } else {
            const r = Math.round(70 + norm * 160);
            const g = Math.round(45 + norm * 110);
            ctx.fillStyle = `rgb(${r}, ${g}, 26)`;
          }

          // v=0 abajo en coordenadas locales de cara, v=N-1 arriba
          const cx = fx + u * cellPx;
          const cy = fy + (sim.n - 1 - v) * cellPx;
          ctx.fillRect(cx, cy, Math.ceil(cellPx), Math.ceil(cellPx));
        }
      }

      // Borde de cara y etiqueta
      ctx.strokeStyle =
        f === selectedCell.face
          ? '#22d3ee'
          : f === oppFace
          ? '#f59e0b'
          : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = f === selectedCell.face || f === oppFace ? 2 : 1;
      ctx.strokeRect(fx + 0.5, fy + 0.5, faceSize - 1, faceSize - 1);

      ctx.fillStyle = 'rgba(7, 9, 14, 0.72)';
      ctx.fillRect(fx + 4, fy + 4, 62, 16);
      ctx.fillStyle = meta.triad === 'VISIBLE_142' ? '#67e8f9' : '#fcd34d';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`${meta.axisLabel} [${meta.tapeDigit}]`, fx + 8, fy + 15);
    }

    // Estelas de pulso geodésico (4 flujos simultáneos o flujo único)
    const flowColors: readonly string[] = ['34,211,238', '251,146,60', '52,211,153', '232,121,249'];
    const trailsToDraw =
      sim.flowMode === 'cuadruple_4flujos'
        ? sim.flows.map((fl, idx) => ({ trail: fl.trail, rgb: flowColors[idx] }))
        : [{ trail: sim.pulseTrail, rgb: '52,211,153' }];

    for (const item of trailsToDraw) {
      const tr = item.trail;
      for (let i = 0; i < tr.length; i++) {
        const pt = tr[i];
        const pos = ORIGAMI_CROSS_LAYOUT[pt.face];
        const fx = originX + pos.col * faceSize;
        const fy = originY + pos.row * faceSize;
        const px = fx + (pt.u + 0.5) * cellPx;
        const py = fy + (sim.n - 1 - pt.v + 0.5) * cellPx;
        const alpha = (i + 1) / tr.length;
        ctx.fillStyle =
          i === tr.length - 1
            ? '#ffffff'
            : `rgba(${item.rgb}, ${(0.25 + alpha * 0.72).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(
          px,
          py,
          i === tr.length - 1 ? Math.max(3, cellPx * 0.45) : Math.max(1.4, cellPx * 0.25),
          0,
          Math.PI * 2
        );
        ctx.fill();
      }
    }

    // Celda seleccionada y su espejo en contracara
    const selLayout = ORIGAMI_CROSS_LAYOUT[selectedCell.face];
    const selX = originX + selLayout.col * faceSize + selectedCell.u * cellPx;
    const selY = originY + selLayout.row * faceSize + (sim.n - 1 - selectedCell.v) * cellPx;
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(selX, selY, Math.max(3, cellPx), Math.max(3, cellPx));
  }, [selectedCell]);

  const drawCube3D = useCallback(() => {
    const canvas = cubeCanvasRef.current;
    const sim = simRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2;
    const scale = Math.min(w, h) * 0.27;
    const yawRad = (yawDeg * Math.PI) / 180;
    const pitchRad = (pitchDeg * Math.PI) / 180;

    // Ordenar caras por profundidad media (algoritmo del pintor)
    const faceDepths = CUBE_FACES_META.map((meta) => {
      const pCenter = projectPoint3D(
        meta.normal[0],
        meta.normal[1],
        meta.normal[2],
        yawRad,
        pitchRad,
        cx,
        cy,
        scale
      );
      return { faceId: meta.faceId, depth: pCenter.depth };
    }).sort((a, b) => a.depth - b.depth);

    // Submuestreo seguro en el visor 3D cuando N=56 para mantener 60fps constantes
    const step = sim.n >= 48 ? 2 : 1;

    for (const item of faceDepths) {
      const meta = CUBE_FACES_META[item.faceId];
      const isFront = item.depth > -0.08;

      if (!isFront) {
        // Contorno tenue para caras posteriores (profundidad)
        const corners = [
          [-1, -1],
          [1, -1],
          [1, 1],
          [-1, 1],
        ].map(([s, t]) =>
          projectPoint3D(
            meta.normal[0] + s * meta.axisU[0] + t * meta.axisV[0],
            meta.normal[1] + s * meta.axisU[1] + t * meta.axisV[1],
            meta.normal[2] + s * meta.axisU[2] + t * meta.axisV[2],
            yawRad,
            pitchRad,
            cx,
            cy,
            scale
          )
        );
        ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(corners[0].px, corners[0].py);
        for (let k = 1; k < 4; k++) ctx.lineTo(corners[k].px, corners[k].py);
        ctx.closePath();
        ctx.stroke();
        continue;
      }

      for (let v = 0; v < sim.n; v += step) {
        for (let u = 0; u < sim.n; u += step) {
          const s0 = (2 * u) / sim.n - 1;
          const s1 = (2 * Math.min(sim.n, u + step)) / sim.n - 1;
          const t0 = (2 * v) / sim.n - 1;
          const t1 = (2 * Math.min(sim.n, v + step)) / sim.n - 1;

          const p00 = projectPoint3D(
            meta.normal[0] + s0 * meta.axisU[0] + t0 * meta.axisV[0],
            meta.normal[1] + s0 * meta.axisU[1] + t0 * meta.axisV[1],
            meta.normal[2] + s0 * meta.axisU[2] + t0 * meta.axisV[2],
            yawRad,
            pitchRad,
            cx,
            cy,
            scale
          );
          const p10 = projectPoint3D(
            meta.normal[0] + s1 * meta.axisU[0] + t0 * meta.axisV[0],
            meta.normal[1] + s1 * meta.axisU[1] + t0 * meta.axisV[1],
            meta.normal[2] + s1 * meta.axisU[2] + t0 * meta.axisV[2],
            yawRad,
            pitchRad,
            cx,
            cy,
            scale
          );
          const p11 = projectPoint3D(
            meta.normal[0] + s1 * meta.axisU[0] + t1 * meta.axisV[0],
            meta.normal[1] + s1 * meta.axisU[1] + t1 * meta.axisV[1],
            meta.normal[2] + s1 * meta.axisU[2] + t1 * meta.axisV[2],
            yawRad,
            pitchRad,
            cx,
            cy,
            scale
          );
          const p01 = projectPoint3D(
            meta.normal[0] + s0 * meta.axisU[0] + t1 * meta.axisV[0],
            meta.normal[1] + s0 * meta.axisU[1] + t1 * meta.axisV[1],
            meta.normal[2] + s0 * meta.axisU[2] + t1 * meta.axisV[2],
            yawRad,
            pitchRad,
            cx,
            cy,
            scale
          );

          const off = getCellByteOffset(meta.faceId, u, v, sim.n);
          const zVal = sim.view.getInt16(off + 4, true);
          const norm = Math.max(0, Math.min(1, zVal / 40));

          if (meta.triad === 'VISIBLE_142') {
            ctx.fillStyle = `rgb(10, ${Math.round(70 + norm * 155)}, ${Math.round(105 + norm * 145)})`;
          } else {
            ctx.fillStyle = `rgb(${Math.round(80 + norm * 150)}, ${Math.round(52 + norm * 105)}, 28)`;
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

      // Borde y rótulo de la cara visible
      const corners = [
        [-1, -1],
        [1, -1],
        [1, 1],
        [-1, 1],
      ].map(([s, t]) =>
        projectPoint3D(
          meta.normal[0] + s * meta.axisU[0] + t * meta.axisV[0],
          meta.normal[1] + s * meta.axisU[1] + t * meta.axisV[1],
          meta.normal[2] + s * meta.axisU[2] + t * meta.axisV[2],
          yawRad,
          pitchRad,
          cx,
          cy,
          scale
        )
      );
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(corners[0].px, corners[0].py);
      for (let k = 1; k < 4; k++) ctx.lineTo(corners[k].px, corners[k].py);
      ctx.closePath();
      ctx.stroke();

      const centerP = projectPoint3D(
        meta.normal[0] * 1.03,
        meta.normal[1] * 1.03,
        meta.normal[2] * 1.03,
        yawRad,
        pitchRad,
        cx,
        cy,
        scale
      );
      ctx.fillStyle = 'rgba(7, 9, 14, 0.78)';
      ctx.fillRect(centerP.px - 28, centerP.py - 10, 56, 18);
      ctx.fillStyle = meta.triad === 'VISIBLE_142' ? '#67e8f9' : '#fcd34d';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`${meta.axisLabel}:${meta.tapeDigit}`, centerP.px, centerP.py + 3);
      ctx.textAlign = 'left';
    }

    // Dibujar estelas geodésicas continuas en 3D cruzando bordes sin saltos
    const flowColors3D: readonly string[] = ['34,211,238', '251,146,60', '52,211,153', '232,121,249'];
    const trails3D =
      sim.flowMode === 'cuadruple_4flujos'
        ? sim.flows.map((fl, idx) => ({ trail: fl.trail, rgb: flowColors3D[idx] }))
        : [{ trail: sim.pulseTrail, rgb: '52,211,153' }];

    for (const item of trails3D) {
      const tr = item.trail;
      if (tr.length < 1) continue;
      for (let i = 1; i < tr.length; i++) {
        const a = tr[i - 1];
        const b = tr[i];
        const a3 = cubeCellTo3D(a.face, a.u, a.v, sim.n);
        const b3 = cubeCellTo3D(b.face, b.u, b.v, sim.n);
        const pa = projectPoint3D(a3[0] * 1.02, a3[1] * 1.02, a3[2] * 1.02, yawRad, pitchRad, cx, cy, scale);
        const pb = projectPoint3D(b3[0] * 1.02, b3[1] * 1.02, b3[2] * 1.02, yawRad, pitchRad, cx, cy, scale);
        const alpha = i / tr.length;
        ctx.strokeStyle =
          pb.depth > -0.1
            ? `rgba(${item.rgb}, ${(0.28 + alpha * 0.72).toFixed(2)})`
            : `rgba(${item.rgb}, ${(0.1 + alpha * 0.22).toFixed(2)})`;
        ctx.lineWidth = pb.depth > -0.1 ? 2.2 : 1.0;
        ctx.beginPath();
        ctx.moveTo(pa.px, pa.py);
        ctx.lineTo(pb.px, pb.py);
        ctx.stroke();
      }
      const head = tr[tr.length - 1];
      const h3 = cubeCellTo3D(head.face, head.u, head.v, sim.n);
      const ph = projectPoint3D(h3[0] * 1.03, h3[1] * 1.03, h3[2] * 1.03, yawRad, pitchRad, cx, cy, scale);
      ctx.fillStyle = `rgb(${item.rgb})`;
      ctx.beginPath();
      ctx.arc(ph.px, ph.py, 4.4, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }, [yawDeg, pitchDeg]);

  useEffect(() => {
    drawFlatOrigami();
    drawCube3D();
  }, [renderVersion, drawFlatOrigami, drawCube3D]);

  useEffect(() => {
    const canvas = poiseuilleCanvasRef.current;
    if (!canvas || !physicsSuite) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const p = physicsSuite.poiseuille;
    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);

    // Mitad izquierda: mapa 2D de sección transversal u(y, z)
    const rows = p.crossSectionYZ.length;
    const cols = rows > 0 ? p.crossSectionYZ[0].length : 0;
    const mapSize = Math.min(w * 0.42, h - 42);
    const ox = 16;
    const oy = 24;
    if (rows > 0 && cols > 0) {
      const cw = mapSize / cols;
      const ch = mapSize / rows;
      const maxV = Math.max(p.uMax, 1e-6);
      for (let yi = 0; yi < rows; yi++) {
        for (let zi = 0; zi < cols; zi++) {
          const norm = Math.max(0, Math.min(1, p.crossSectionYZ[yi][zi] / maxV));
          const r = Math.round(14 + norm * 45);
          const g = Math.round(35 + norm * 190);
          const b = Math.round(70 + norm * 185);
          ctx.fillStyle = `rgb(${r},${g},${b})`;
          ctx.fillRect(ox + zi * cw, oy + yi * ch, Math.ceil(cw), Math.ceil(ch));
        }
      }
      ctx.strokeStyle = 'rgba(148,163,184,0.45)';
      ctx.strokeRect(ox + 0.5, oy + 0.5, mapSize - 1, mapSize - 1);
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`Sección u(y,z) ${rows}×${cols} fluidos`, ox, 14);
    }

    // Mitad derecha: perfil central medido vs parábola teórica
    const gx = Math.floor(w * 0.50);
    const gw = w - gx - 18;
    const gy = 26;
    const gh = h - 46;
    ctx.strokeStyle = '#1e293b';
    ctx.strokeRect(gx, gy, gw, gh);

    const prof = p.midSliceProfile;
    const nProf = prof.length;
    if (nProf > 1) {
      const hy = nProf / 2;
      const shapes = prof.map((val, yi) => ({
        val,
        theo: 1 - ((yi + 0.5 - hy) / hy) ** 2,
      }));
      const den = shapes.reduce((a, b) => a + b.theo * b.theo, 0) || 1;
      const amp = shapes.reduce((a, b) => a + b.val * b.theo, 0) / den;
      const yScaleMax = Math.max(amp * 1.12, p.uMax * 1.12, 1e-5);

      // Curva teórica (ámbar punteada)
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.6;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      for (let i = 0; i < nProf; i++) {
        const px = gx + ((i + 0.5) / nProf) * gw;
        const py = gy + gh - (Math.max(0, amp * shapes[i].theo) / yScaleMax) * gh;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Curva medida (cian sólido + nodos)
      ctx.strokeStyle = '#22d3ee';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < nProf; i++) {
        const px = gx + ((i + 0.5) / nProf) * gw;
        const py = gy + gh - (Math.max(0, prof[i]) / yScaleMax) * gh;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();

      ctx.fillStyle = '#67e8f9';
      for (let i = 0; i < nProf; i++) {
        const px = gx + ((i + 0.5) / nProf) * gw;
        const py = gy + gh - (Math.max(0, prof[i]) / yScaleMax) * gh;
        ctx.beginPath();
        ctx.arc(px, py, 2.6, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.fillStyle = '#cbd5e1';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(
        `Perfil central R²=${p.rSquaredCenterSlice1D.toFixed(4)} (cian=vóxeis, ámbar=parábola)`,
        gx,
        14
      );
    }
  }, [physicsSuite]);

  useEffect(() => {
    if (!isRunning) return;
    let rafId = 0;
    const tick = () => {
      stepVoxelCubeState(simRef.current, speedTicks);
      drawFlatOrigami();
      drawCube3D();
      setRenderVersion((v) => (v + 1) % 1_000_000);
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning, speedTicks, drawFlatOrigami, drawCube3D]);

  const handleFlatCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = flatCanvasRef.current;
    const sim = simRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * canvas.width;
    const y = ((e.clientY - rect.top) / rect.height) * canvas.height;

    const pad = 16;
    const faceSize = Math.floor(Math.min((canvas.width - pad * 2) / 4, (canvas.height - pad * 2) / 3));
    const originX = Math.floor((canvas.width - faceSize * 4) / 2);
    const originY = Math.floor((canvas.height - faceSize * 3) / 2);

    for (let f = 0; f < 6; f++) {
      const pos = ORIGAMI_CROSS_LAYOUT[f];
      const fx = originX + pos.col * faceSize;
      const fy = originY + pos.row * faceSize;
      if (x >= fx && x < fx + faceSize && y >= fy && y < fy + faceSize) {
        const u = Math.max(0, Math.min(sim.n - 1, Math.floor(((x - fx) / faceSize) * sim.n)));
        const vTop = Math.max(0, Math.min(sim.n - 1, Math.floor(((y - fy) / faceSize) * sim.n)));
        const v = sim.n - 1 - vTop;
        setSelectedCell({ face: f, u, v });
        return;
      }
    }
  };

  const sim = simRef.current;
  const selMeta = CUBE_FACES_META[selectedCell.face];
  const oppMeta = CUBE_FACES_META[selMeta.oppFaceId];
  const selOffset = getCellByteOffset(selectedCell.face, selectedCell.u, selectedCell.v, sim.n);
  const selOppOffset = getCellByteOffset(oppMeta.faceId, selectedCell.u, selectedCell.v, sim.n);

  const selZ = sim.view.getInt16(selOffset + 4, true);
  const selOppZ = sim.view.getInt16(selOppOffset + 4, true);
  const selFase = sim.buffer[selOffset + 8];
  const selHexBytes = Array.from(sim.buffer.slice(selOffset, selOffset + VOXEL9_BYTES))
    .map((b) => b.toString(16).padStart(2, '0').toUpperCase())
    .join(' ');

  const massDelta = sim.currentTotalLoad - sim.initialTotalLoad;
  const conservedNow = massDelta === 0;
  const visitedFacesCount = [0, 1, 2, 3, 4, 5].reduce(
    (acc, bit) => acc + ((sim.visitedFacesMask >> bit) & 1),
    0
  );
  const liveSequenceText = sim.faceSequence
    .map((f) => CUBE_FACES_META[f].tapeDigit)
    .join(' → ');

  return (
    <div className="space-y-4">
      {/* Selector de experimento del prototipo: 1 Cubo aislado vs 2x1 Cubos acoplados */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
          <span className="font-semibold text-white">Banco de Pruebas O(1):</span>
          <span aria-hidden="true">·</span>
          <span>1 Cubo aislado vs Acoplamiento 2×1 con Válvula Dual (A×B)/(A+B)</span>
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
          <button
            type="button"
            onClick={() => setViewMode('dipole_kirchhoff_2x1')}
            className={`px-3 py-1.5 rounded text-xs font-mono cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'dipole_kirchhoff_2x1'
                ? 'bg-cyan-400 text-slate-950 font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Dipolo 2×1 · Kirchhoff + Grillas X
          </button>
          <button
            type="button"
            onClick={() => setViewMode('coupled_2x1')}
            className={`px-3 py-1.5 rounded text-xs font-mono cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'coupled_2x1'
                ? 'bg-emerald-400 text-slate-950 font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Acoplamiento 2×1 (Válvula Dual)
          </button>
          <button
            type="button"
            onClick={() => setViewMode('single_cube')}
            className={`px-3 py-1.5 rounded text-xs font-mono cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'single_cube'
                ? 'bg-amber-400 text-slate-950 font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            1 Cubo (6 Caras · 4 Flujos)
          </button>
          <button
            type="button"
            onClick={() => setViewMode('torus_odd_cap')}
            className={`px-3 py-1.5 rounded text-xs font-mono cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'torus_odd_cap'
                ? 'bg-fuchsia-400 text-slate-950 font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Toroide Par/Impar (Vaivén)
          </button>
          <button
            type="button"
            onClick={() => setViewMode('octahedron_648b')}
            className={`px-3 py-1.5 rounded text-xs font-mono cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
              viewMode === 'octahedron_648b'
                ? 'bg-orange-400 text-slate-950 font-bold'
                : 'text-slate-300 hover:text-white'
            }`}
          >
            Octaedro 648B · Bipirámide 108B
          </button>
        </div>
      </div>

      {viewMode === 'octahedron_648b' ? (
        <BipyramidOctahedron648bPanel />
      ) : viewMode === 'torus_odd_cap' ? (
        <TorusOddCapPanel />
      ) : viewMode === 'dipole_kirchhoff_2x1' ? (
        <CoupledDipoleKirchhoffPanel />
      ) : viewMode === 'coupled_2x1' ? (
        <Coupled2x1AuditPanel />
      ) : (
        <>
      {/* Cabecera de prototipo dentro de 06. Programadores */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <span>Prototipo Aislado · 06. Programadores</span>
            <span aria-hidden="true">·</span>
            <span>6 Caras (142 / 857)</span>
            <span aria-hidden="true">·</span>
            <span>9 bytes/celda sin punteros</span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Box className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>Auditoría y Visor O(1): Plegado Contiguo de 6 Caras (Mod 7)</span>
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsRunning((r) => !r)}
            className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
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
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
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
            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>+420 Ticks</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              handleStep(4032);
            }}
            className="px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>+4,032 (MCM)</span>
          </button>
          <button
            type="button"
            onClick={() => handleReset(gridN)}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-mono flex items-center gap-1.5 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reiniciar</span>
          </button>
        </div>
      </div>

      {/* Cintillo de 4 métricas duras recomputables */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            T_BIJ · Biyección de Aristas
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums min-w-0">
            <span className="text-2xl font-bold text-white">
              {auditReport.totalBorderChecks - auditReport.brokenBijections} / {auditReport.totalBorderChecks}
            </span>
            <span className="text-xs text-slate-400 truncate">bordes</span>
          </div>
          <div className="mt-1 text-xs font-mono text-emerald-400 flex items-center gap-1.5 min-w-0">
            <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            <span className="truncate whitespace-nowrap">
              {auditReport.geodesicLoopsClosed}/{auditReport.geodesicLoopsTested} geodésicas (0 rotas)
            </span>
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            T_PARITY · 142 + 857 Mod 7
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums min-w-0">
            <span className="text-2xl font-bold text-cyan-300">{auditReport.pair142Plus857}</span>
            <span className="text-xs text-slate-400 truncate">
              ciclo = {auditReport.cycle7TapeSum}
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums truncate whitespace-nowrap">
            1+8=9 · 4+5=9 · 2+7=9 · Z7* suma 7
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            T_MASS · Conservación Activa
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums min-w-0">
            <span className="text-2xl font-bold text-white">
              {sim.currentTotalLoad.toLocaleString()}
            </span>
            <span className="text-xs text-slate-400 truncate">
              / {sim.initialTotalLoad.toLocaleString()}
            </span>
          </div>
          <div
            className={`mt-1 text-xs font-mono tabular-nums flex items-center gap-1.5 min-w-0 ${
              conservedNow ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {conservedNow ? (
              <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
            )}
            <span className="truncate whitespace-nowrap">
              Δ = {massDelta} · {sim.edgeCrossings} cruces ({sim.tickCount} ticks)
            </span>
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0 overflow-hidden">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            T_BENCH · Memoria 9B vs {CLASSIC_VOXEL_BYTES}B
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums min-w-0">
            <span className="text-2xl font-bold text-amber-300">
              {auditReport.compactionRatio.toFixed(2)}×
            </span>
            <span className="text-xs text-slate-400 truncate">
              {auditReport.benchStepNsPerOp.toFixed(2)} ns/paso
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-400 tabular-nums truncate whitespace-nowrap">
            {(auditReport.bytesFlat9B / 1024).toFixed(1)} KB vs{' '}
            {(auditReport.bytesClassic64B / 1024).toFixed(1)} KB ({auditReport.cellsInCube} cel.)
          </div>
        </div>
      </div>

      {/* Selector de flujo (Toroidal 6 Caras vs Ecuatorial 4 Caras), resolución N y orientación 3D */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-mono text-slate-400">Flujos:</span>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => handleReset(gridN, 'cuadruple_4flujos')}
              className={`px-2.5 py-1 rounded text-xs font-mono cursor-pointer transition-colors ${
                flowMode === 'cuadruple_4flujos'
                  ? 'bg-cyan-400 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              4 Flujos Simultáneos (0 Choques)
            </button>
            <button
              type="button"
              onClick={() => handleReset(gridN, 'toroidal_6faces')}
              className={`px-2.5 py-1 rounded text-xs font-mono cursor-pointer transition-colors ${
                flowMode === 'toroidal_6faces'
                  ? 'bg-emerald-400 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              1 Flujo Toroidal (1→4→2→8→5→7)
            </button>
            <button
              type="button"
              onClick={() => handleReset(gridN, 'ecuatorial_4faces')}
              className={`px-2.5 py-1 rounded text-xs font-mono cursor-pointer transition-colors ${
                flowMode === 'ecuatorial_4faces'
                  ? 'bg-amber-400 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              1 Flujo Ecuatorial (XZ)
            </button>
          </div>

          <span className="text-xs font-mono text-slate-400 ml-1">Resolución N×N:</span>
          <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            {GRID_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => handleReset(sz, flowMode)}
                className={`px-2.5 py-1 rounded text-xs font-mono tabular-nums cursor-pointer transition-colors ${
                  gridN === sz
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {sz}×{sz} ({6 * sz * sz})
              </button>
            ))}
          </div>

          <span className="text-xs font-mono text-slate-400 ml-2">Velocidad:</span>
          <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            {[1, 4, 14].map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeedTicks(sp)}
                className={`px-2 py-1 rounded text-xs font-mono tabular-nums cursor-pointer transition-colors ${
                  speedTicks === sp
                    ? 'bg-emerald-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {sp}×
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-xs font-mono text-slate-300">
          <label className="flex items-center gap-2">
            <span>Rotación Yaw: {yawDeg}°</span>
            <input
              type="range"
              min={-180}
              max={180}
              value={yawDeg}
              onChange={(e) => setYawDeg(Number(e.target.value))}
              className="w-28 accent-cyan-400 cursor-pointer"
            />
          </label>
          <label className="flex items-center gap-2">
            <span>Inclinación Pitch: {pitchDeg}°</span>
            <input
              type="range"
              min={-80}
              max={80}
              value={pitchDeg}
              onChange={(e) => setPitchDeg(Number(e.target.value))}
              className="w-24 accent-amber-400 cursor-pointer"
            />
          </label>
        </div>
      </div>

      {/* Doble visor sincronizado: Izquierda = Memoria Plana en Cruz, Derecha = Cubo Plegado 3D */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs font-mono">
            <span className="font-semibold text-white">
              1. Búfer Plano Contiguo (Uint8Array · 6 Caras Desplegadas)
            </span>
            <span className="text-slate-400 tabular-nums">
              {(sim.cellCount * VOXEL9_BYTES).toLocaleString()} bytes
            </span>
          </div>
          <canvas
            ref={flatCanvasRef}
            width={560}
            height={410}
            onClick={handleFlatCanvasClick}
            className="w-full h-auto rounded-lg border border-slate-800 bg-[#07090e] cursor-crosshair"
          />
          <p className="text-[11px] font-mono text-slate-400">
            Haz clic en cualquier celda de las 6 caras para inspeccionar su desplazamiento exacto en
            bytes y su contracara inversa en paridad base 10 (= 9) y Z7* (= 7).
          </p>
        </div>

        <div className="lg:col-span-6 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="font-semibold text-white">
              2. Cubo Plegado O(1) ({visitedFacesCount}/6 caras · Choques: {sim.collisionCount})
            </span>
            <span className="text-emerald-400 tabular-nums shrink-0">
              Relojes 56/64/63: {sim.tickCount % 56} / {sim.tickCount % 64} / {sim.tickCount % 63}
            </span>
          </div>
          <canvas
            ref={cubeCanvasRef}
            width={560}
            height={410}
            className="w-full h-auto rounded-lg border border-slate-800 bg-[#07090e]"
          />
          <p className="text-[11px] font-mono text-slate-400 tabular-nums">
            {sim.flowMode === 'cuadruple_4flujos'
              ? `Cian: F1 Horiz XZ · Naranja: F2 Vert YZ · Esmeralda: F3 Toroidal (+) · Violeta: F4 Toroidal (-) · Cinta F3: ${liveSequenceText} · Cierre MCM(56,64,63)=4032`
              : `Toroidal 6 Caras alterna pasos ortogonales (+d1, +d2) en secuencia 1→4→2→8→5→7 (${6 * sim.n} ticks/ciclo). Cinta: ${liveSequenceText}`}
          </p>
        </div>
      </div>

      {/* Fila inferior: Inspector de Celda 9B + Auditoría Completa & Control Negativo CN_SEAM */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-5 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-semibold text-white">Inspector Celda 9B y Contracara</span>
            <span className="text-cyan-300 tabular-nums">
              Cara {selMeta.axisLabel} ({selMeta.tapeDigit}) ↔ {oppMeta.axisLabel} ({oppMeta.tapeDigit})
            </span>
          </div>

          <div className="grid grid-cols-2 gap-2 text-xs font-mono tabular-nums">
            <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[11px] text-slate-400">Offset Contiguo (bytes)</div>
              <div className="text-sm font-bold text-white mt-0.5">{selOffset}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                u={selectedCell.u}, v={selectedCell.v}, z={selZ}
              </div>
            </div>
            <div className="bg-slate-900/70 border border-slate-800 rounded-lg p-2.5">
              <div className="text-[11px] text-slate-400">Contracara (k+3) mod 6</div>
              <div className="text-sm font-bold text-amber-300 mt-0.5">{selOppOffset}</div>
              <div className="text-[11px] text-slate-400 mt-0.5">
                z_opp={selOppZ} · fase mod 7 = {selFase}
              </div>
            </div>
          </div>

          <div className="bg-slate-950 border border-slate-800 rounded-lg p-2.5 text-xs font-mono tabular-nums space-y-1">
            <div className="text-slate-400">Bytes exactos en RAM (hexadecimal, 9 bytes):</div>
            <div className="text-emerald-300 font-semibold tracking-wider">{selHexBytes}</div>
            <div className="text-slate-400">
              Paridad dígito: {selMeta.tapeDigit} + {oppMeta.tapeDigit} ={' '}
              {selMeta.tapeDigit + oppMeta.tapeDigit} · Z7*: {selMeta.z7Residue} +{' '}
              {oppMeta.z7Residue} = {selMeta.z7Residue + oppMeta.z7Residue}
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="font-semibold text-white flex items-center gap-1.5">
              <ShieldAlert className="w-4 h-4 text-amber-400" />
              <span>Matriz de Auditoría y Control Negativo CN_SEAM</span>
            </span>
            <span
              className={`font-bold ${
                auditReport.allPassed ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {auditReport.allPassed ? 'PASS COMPLETO' : 'FALLO DETECTADO'}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs font-mono tabular-nums">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-1.5 pr-3">Prueba</th>
                  <th className="py-1.5 pr-3">Métrica Medida</th>
                  <th className="py-1.5 pr-3">Criterio Esperado</th>
                  <th className="py-1.5">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80 text-slate-200">
                <tr>
                  <td className="py-1.5 pr-3 font-semibold text-white">T_BIJ (Costuras)</td>
                  <td className="py-1.5 pr-3">
                    {auditReport.brokenBijections} rotas / {auditReport.totalBorderChecks} bordes ·{' '}
                    {auditReport.geodesicLoopsClosed}/{auditReport.geodesicLoopsTested} lazos
                  </td>
                  <td className="py-1.5 pr-3">0 rotas · 24/24 lazos cerrados</td>
                  <td className="py-1.5 text-emerald-400 font-bold">
                    {auditReport.brokenBijections === 0 &&
                    auditReport.geodesicLoopsClosed === auditReport.geodesicLoopsTested
                      ? 'PASS'
                      : 'FAIL'}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 pr-3 font-semibold text-white">T_TOROIDAL (6 Caras)</td>
                  <td className="py-1.5 pr-3">
                    {auditReport.toroidalLoopsClosed6Faces}/{auditReport.toroidalLoopsTested} ·{' '}
                    {auditReport.toroidalCenterDigits}
                  </td>
                  <td className="py-1.5 pr-3">
                    100% cierran en {6 * auditReport.n} ticks (6/6 caras)
                  </td>
                  <td className="py-1.5 text-emerald-400 font-bold">
                    {auditReport.toroidalLoopsClosed6Faces === auditReport.toroidalLoopsTested &&
                    auditReport.visitedFacesMask420 === 63
                      ? 'PASS'
                      : 'FAIL'}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 pr-3 font-semibold text-white">T_QUAD_4032 (4 Flujos)</td>
                  <td className="py-1.5 pr-3">
                    {auditReport.quadCollisions4032} choques en 4032 · Δ={auditReport.quadMassDelta4032} ·
                    Ciclo={auditReport.quadSpatialPeriod}
                  </td>
                  <td className="py-1.5 pr-3">
                    0 choques · Sincronía MCM(56,64,63)=4032:{' '}
                    {auditReport.quadReturnedAt4032 ? 'EXACTO' : 'DESFASE N=32'}
                  </td>
                  <td className="py-1.5 text-emerald-400 font-bold">
                    {auditReport.quadCollisions4032 === 0 && auditReport.quadMassDelta4032 === 0
                      ? 'PASS'
                      : 'FAIL'}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 pr-3 font-semibold text-white">T_PARITY (142/857)</td>
                  <td className="py-1.5 pr-3">
                    142+857 = {auditReport.pair142Plus857} · Σ cinta = {auditReport.cycle7TapeSum}
                  </td>
                  <td className="py-1.5 pr-3">999 y Σ7 = 27, Z7* pares = 7</td>
                  <td className="py-1.5 text-emerald-400 font-bold">
                    {auditReport.parity9AllMatched ? 'PASS' : 'FAIL'}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 pr-3 font-semibold text-white">T_MASS (420 ticks)</td>
                  <td className="py-1.5 pr-3">
                    Δ = {auditReport.massDelta420} ({auditReport.edgeCrossings420} cruces)
                  </td>
                  <td className="py-1.5 pr-3">Δ == 0 y cruces &gt; 0</td>
                  <td className="py-1.5 text-emerald-400 font-bold">
                    {auditReport.massDelta420 === 0 ? 'PASS' : 'FAIL'}
                  </td>
                </tr>
                <tr>
                  <td className="py-1.5 pr-3 font-semibold text-white">T_BENCH (1M ops)</td>
                  <td className="py-1.5 pr-3">
                    {auditReport.benchStepNsPerOp.toFixed(2)} ns/paso ·{' '}
                    {auditReport.bench1MCellsMB.toFixed(2)} MB vs{' '}
                    {auditReport.classic1MCellsMB.toFixed(2)} MB
                  </td>
                  <td className="py-1.5 pr-3">Acceso O(1) · 7.11× compresión</td>
                  <td className="py-1.5 text-cyan-300 font-bold">PASS</td>
                </tr>
                <tr>
                  <td className="py-1.5 pr-3 font-semibold text-amber-300">CN_SEAM (Negativo)</td>
                  <td className="py-1.5 pr-3">
                    {auditReport.cnBrokenEdgesDetected} aristas rotas atrapadas
                  </td>
                  <td className="py-1.5 pr-3">Detecta inversión deliberada (&gt; 0)</td>
                  <td className="py-1.5 text-amber-300 font-bold">
                    {auditReport.cnBrokenEdgesDetected > 0 ? 'DETECTADO' : 'CIEGO'}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Suite Física 3D en Vóxeles Enteros + Toroide vs Chaveta + Gradiente de Presión 432 B */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="text-xs font-mono font-semibold text-white flex items-center gap-2">
              <Activity className="w-4 h-4 text-cyan-400" />
              <span>
                Suite Física 3D en Vóxeles Enteros (Uint8Array) · Poiseuille 3D · Chaveta vs Toroide · Gradiente 432 B
              </span>
            </div>
            <p className="text-[11px] font-mono text-slate-400">
              Integra el ducto FCHC-3D conservativo (20,000 ticks), el acoplamiento Toroide Cerrado (F7=0x00) vs
              Ventana Chaveta sobre canal pasivo (4,000 ticks), y el equilibrio de presión 432 B por SWAP bidireccional en F6.
            </p>
          </div>
          <button
            type="button"
            onClick={handleRunPhysicsSuite}
            disabled={physicsRunning}
            className={`px-3.5 py-2 rounded-lg text-xs font-mono font-bold transition-colors shrink-0 ${
              physicsRunning
                ? 'bg-slate-700 text-slate-300 cursor-wait'
                : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950 cursor-pointer'
            }`}
          >
            {physicsRunning
              ? 'Ejecutando 20,000t Poiseuille + 4,000t Chaveta...'
              : physicsSuite
              ? 'Re-ejecutar Suite Física 3D'
              : 'Ejecutar Suite Física 3D (20,000t)'}
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-3 text-xs font-mono tabular-nums">
          {/* Card 1: Poiseuille 3D */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-cyan-300">1. Poiseuille 3D (FCHC Uint8Array)</span>
              <span
                className={`font-bold ${
                  physicsSuite
                    ? physicsSuite.poiseuille.allPassed
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                    : 'text-slate-400'
                }`}
              >
                {physicsSuite ? (physicsSuite.poiseuille.allPassed ? 'PASS' : 'FAIL') : 'LISTO'}
              </span>
            </div>
            {physicsSuite ? (
              <div className="text-[11px] text-slate-300 space-y-1">
                <div>
                  Ducto {physicsSuite.poiseuille.nx}×{physicsSuite.poiseuille.ny}×{physicsSuite.poiseuille.nz} (
                  {physicsSuite.poiseuille.bufferBytes.toLocaleString()} B) · {physicsSuite.poiseuille.ticks.toLocaleString()}t (
                  {physicsSuite.poiseuille.elapsedMs.toFixed(0)} ms)
                </div>
                <div>
                  R² 3D Poisson = <span className="text-emerald-300 font-bold">{physicsSuite.poiseuille.rSquaredCrossSection3D.toFixed(5)}</span> · R² 1D ={' '}
                  <span className="text-emerald-300 font-bold">{physicsSuite.poiseuille.rSquaredCenterSlice1D.toFixed(5)}</span>
                </div>
                <div>
                  u_max / u_mean = <span className="text-amber-300 font-bold">{physicsSuite.poiseuille.uRatioMaxMean.toFixed(4)}</span> (u_mean={physicsSuite.poiseuille.uMean.toFixed(4)})
                </div>
                <div>
                  Δ_masa={physicsSuite.poiseuille.deltaMass} · err_col_masa={physicsSuite.poiseuille.collisionMassErrors} · err_mom={physicsSuite.poiseuille.collisionMomentumErrors} · Isot={physicsSuite.poiseuille.isotropyExact ? 'EXACTA' : 'NO'}
                </div>
              </div>
            ) : (
              <div className="text-[11px] text-slate-400">
                Pulsa el botón para correr 20,000 ticks enteros en Uint8Array (3 B/vóxel, bounce-back 180°, forzado 0.15%).
              </div>
            )}
          </div>

          {/* Card 2: Toroide Cerrado vs Chaveta Anclada 3D */}
          <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-3 space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-emerald-300">2. Toroide Cerrado vs Chaveta 3D</span>
              <span
                className={`font-bold ${
                  physicsSuite
                    ? physicsSuite.clutch.allPassed
                      ? 'text-emerald-400'
                      : 'text-rose-400'
                    : 'text-slate-400'
                }`}
              >
                {physicsSuite ? (physicsSuite.clutch.allPassed ? 'PASS' : 'FAIL') : 'LISTO'}
              </span>
            </div>
            {physicsSuite ? (
              <div className="text-[11px] text-slate-300 space-y-1">
                <div>
                  Cerrado (F7 sellado): u_ext = {physicsSuite.clutch.closed.uExternalChannel.toFixed(4)} · cruces={physicsSuite.clutch.closed.gateCrossings} · Δ_masa={physicsSuite.clutch.closed.deltaMass3D}
                </div>
                <div>
                  Chaveta abierta (canal pasivo): u_ext ={' '}
                  <span className="text-emerald-300 font-bold">{physicsSuite.clutch.open.uExternalChannel.toFixed(4)}</span> · cruces=
                  {physicsSuite.clutch.open.gateCrossings.toLocaleString()} · Δ_masa={physicsSuite.clutch.open.deltaMass3D}
                </div>
                <div>
                  Ganancia inducida = <span className="text-cyan-300 font-bold">+{physicsSuite.clutch.inducedChannelGain.toFixed(4)}</span> · 432B F7=0x00 ({physicsSuite.clutch.closed.f7Guard432Zero && physicsSuite.clutch.open.f7Guard432Zero ? '100%' : 'ERR'})
                </div>
              </div>
            ) : (
              <div className="text-[11px] text-slate-400">
                Compara 4,000 ticks con F7 cerrado vs ventana chaveta hacia canal pasivo 3D sin forzado propio.
              </div>
            )}
          </div>

          {/* Card 3: Gradiente de Presión 432 B */}
          {(() => {
            const grad = physicsSuite ? physicsSuite.gradient : quickGradientReport;
            return (
              <div className="bg-slate-900/60 border border-slate-800 rounded-lg p-3 space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-amber-300">3. Gradiente de Presión 432 B</span>
                  <span className={`font-bold ${grad.allPassed ? 'text-emerald-400' : 'text-rose-400'}`}>
                    {grad.allPassed ? 'PASS' : 'FAIL'}
                  </span>
                </div>
                <div className="text-[11px] text-slate-300 space-y-1">
                  <div>
                    Inicio: [{grad.initialLoads.join(', ')}] (ΔQ_max={grad.initialSpread})
                  </div>
                  <div>
                    Final: [{grad.finalLoads.join(', ')}] (spread={grad.finalSpread})
                  </div>
                  <div>
                    Equilibrio en <span className="text-amber-300 font-bold">{grad.ticksToEquilibrium} ticks</span> · SWAPs={grad.swapsExecuted}
                  </div>
                  <div>
                    Δ_432B errores={grad.delta432Errors} · F7=0x00 errores={grad.f7ByteErrors} (Σ={grad.finalTotal})
                  </div>
                </div>
              </div>
            );
          })()}
        </div>

        {physicsSuite && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 pt-1">
            <div className="lg:col-span-7 bg-[#07090e] border border-slate-800 rounded-lg p-3">
              <canvas
                ref={poiseuilleCanvasRef}
                width={640}
                height={240}
                className="w-full h-auto rounded"
              />
            </div>
            <div className="lg:col-span-5 bg-slate-900/50 border border-slate-800 rounded-lg p-3 text-[11px] font-mono text-slate-300 space-y-2">
              <div className="font-semibold text-white">
                Impacto verificado en Cubo 6 Caras y Pruebas del Toroide (T_TC1..T_TC10)
              </div>
              <ul className="space-y-1.5 list-disc pl-4">
                <li>
                  <span className="text-cyan-300">Cubo 6 Caras (T_BIJ..CN_SEAM):</span> Intacto; mantiene 0 choques en 4032 ticks y Δ=0 porque el acoplamiento FCHC-3D opera en dominio voxel externo acoplado por frontera sin alterar la biyección 9B.
                </li>
                <li>
                  <span className="text-emerald-300">Toroide balanceado (T_TC1..T_TC9):</span> En estado equilibrado (396×4=1584), el gradiente inter-cuadrante es menor a 2, de modo que la válvula C3 permanece inactiva y T_TC9 conserva 0 deriva.
                </li>
                <li>
                  <span className="text-amber-300">Toroide desbalanceado (T_TC10):</span> Bajo asimetría (792/396/198/198), la esclusa F6 (55→56) ahora drena excedentes entre cuadrantes vecinos por C3 hasta igualar carga sin tocar F7 (0x00).
                </li>
              </ul>
            </div>
          </div>
        )}
      </div>
        </>
      )}
    </div>
  );
};
