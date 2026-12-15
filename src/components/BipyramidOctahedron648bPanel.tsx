/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * VISUALIZADOR Y AUDITORÍA DE GRILLA BIPIRAMIDAL SURCADA (108 B) & OCTAEDRO DE 3 TOROIDES (648 B)
 * Conectado 100% al estado real en bytes de `state.buf` (`Uint8Array` de 648 B).
 * Cero Math.cos, cero Math.sin, cero rotateZ3D, cero reinicios por tick % 24.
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
  Diamond,
  PlusCircle,
  Zap,
} from 'lucide-react';
import {
  BipyramidCouplingMode,
  BipyramidState,
  BipyramidStepResult,
  CELL_MAX_CAP,
  CELL_PAYLOAD_MASK,
  CLOCK_COL,
  CONTAINER_BYTES,
  F1,
  F2,
  F3,
  F4,
  F5,
  F6,
  F7,
  F8,
  F9,
  F10,
  F11,
  F12,
  FWD_COLS,
  OCTAHEDRON_WALLS_META,
  PATH_FORWARD,
  PATH_RETURN,
  RET_COLS,
  TOROID_PAIR_META,
  cellOffset,
  computeTotalCharge,
  createModeBipyramidState,
  evalGateTs,
  getOrderedF6Trail,
  injectPole1To3,
  inspectF6GateForPair,
  measureBipyramidUiMetrics,
  runBipyramid648Audit,
  stepBipyramidMode,
} from '../kernel/luct_bipyramid_648b_engine';

type ToroidFilter = 'ALL' | 0 | 1 | 2;

const TWO_PI = 6.283185307179586;

/**
 * Aproximación racional de Bhaskara I en aritmética pura (cero Math.cos / Math.sin)
 * únicamente para proyectar la cámara isométrica del usuario sobre el canvas 2D.
 */
function sinDegRational(deg: number): number {
  let a = deg % 360;
  if (a > 180) a -= 360;
  if (a < -180) a += 360;
  const sign = a < 0 ? -1 : 1;
  const absA = a < 0 ? -a : a;
  const prod = absA * (180 - absA);
  return sign * ((4 * prod) / (40500 - prod));
}

function cosDegRational(deg: number): number {
  return sinDegRational(deg + 90);
}

function projectIso3DPure(
  x: number,
  y: number,
  z: number,
  yawDeg: number,
  pitchDeg: number,
  cx: number,
  cy: number,
  scale: number
): { px: number; py: number; depth: number } {
  const cosY = cosDegRational(yawDeg);
  const sinY = sinDegRational(yawDeg);
  const x1 = x * cosY + z * sinY;
  const z1 = -x * sinY + z * cosY;

  const cosP = cosDegRational(pitchDeg);
  const sinP = sinDegRational(pitchDeg);
  const y2 = y * cosP - z1 * sinP;
  const z2 = y * sinP + z1 * cosP;

  const dist = 5.6;
  const persp = dist / (dist - z2);
  return {
    px: cx + x1 * scale * persp,
    py: cy - y2 * scale * persp,
    depth: z2,
  };
}

function rowRoleLabel(r: number): { tag: string; domain: 'zplus' | 'zminus' | 'f6' | 'front3' | 'front4' } {
  if (r === F1 || r === F12) return { tag: `F${r + 1} (Z+)`, domain: 'zplus' };
  if (r === F5 || r === F7) return { tag: `F${r + 1} (Z-)`, domain: 'zminus' };
  if (r === F6) return { tag: 'F6 (0.5)', domain: 'f6' };
  if (r >= F2 && r <= F4) return { tag: `F${r + 1} (3↑)`, domain: 'front3' };
  return { tag: `F${r + 1} (4↓)`, domain: 'front4' };
}

function getWallRowPoint3D(
  wallId: number,
  row: number,
  lane: 'FWD' | 'RET',
  colLaneIdx: 0 | 1 | 2,
  mode: BipyramidCouplingMode
): readonly [number, number, number] {
  const meta = OCTAHEDRON_WALLS_META[wallId];
  const [nx, ny, nz] = meta.normal;
  const [ux, uy, uz] = meta.tangentU;
  const [vx, vy, vz] = meta.tangentV;

  // Coordenada longitudinal nMag (de polo exterior Z+ al centro F6 y de vuelta) y desplazamiento transversal uMag
  let nMag = 0.5;
  let uMag = 0;

  if (mode === 'single_108b') {
    // Bipirámide única vertical sobre eje Y: Z+ arriba (+1.55), F6 en 0, Z- abajo (-1.55)
    const signU = lane === 'FWD' ? 1 : -1;
    let yCoord = 0;
    let radU = 0.5;
    if (row === F1) {
      yCoord = 1.58;
      radU = 0.04;
    } else if (row === F12) {
      yCoord = 1.54;
      radU = 0.08;
    } else if (row === F2) {
      yCoord = 1.12;
      radU = 0.36;
    } else if (row === F3) {
      yCoord = 0.72;
      radU = 0.62;
    } else if (row === F4) {
      yCoord = 0.35;
      radU = 0.86;
    } else if (row === F6) {
      yCoord = 0.0;
      radU = 1.04;
    } else if (row === F8) {
      yCoord = -0.34;
      radU = 0.90;
    } else if (row === F9) {
      yCoord = -0.68;
      radU = 0.70;
    } else if (row === F10) {
      yCoord = -1.02;
      radU = 0.48;
    } else if (row === F11) {
      yCoord = -1.32;
      radU = 0.26;
    } else if (row === F5) {
      yCoord = -1.56;
      radU = 0.06;
    } else {
      // F7
      yCoord = -1.56;
      radU = 0.08;
    }
    const vSpread = (colLaneIdx - 1) * 0.22;
    return [signU * radU, yCoord, vSpread];
  }

  // Modo 216B (paredes ±X) o Octaedro 648B (6 paredes ±X, ±Y, ±Z convergiendo en centro F6)
  if (lane === 'FWD') {
    if (row === F1) {
      nMag = 1.62;
      uMag = 0.0;
    } else if (row === F2) {
      nMag = 1.24;
      uMag = 0.16;
    } else if (row === F3) {
      nMag = 0.88;
      uMag = 0.22;
    } else if (row === F4) {
      nMag = 0.52;
      uMag = 0.18;
    } else if (row === F6) {
      nMag = 0.14;
      uMag = 0.12;
    } else if (row === F8) {
      nMag = 0.44;
      uMag = 0.40;
    } else if (row === F9) {
      nMag = 0.74;
      uMag = 0.46;
    } else if (row === F10) {
      nMag = 1.04;
      uMag = 0.40;
    } else if (row === F11) {
      nMag = 1.32;
      uMag = 0.26;
    } else {
      // F5
      nMag = 1.50;
      uMag = 0.10;
    }
  } else {
    if (row === F7) {
      nMag = 1.50;
      uMag = -0.10;
    } else if (row === F11) {
      nMag = 1.32;
      uMag = -0.26;
    } else if (row === F10) {
      nMag = 1.04;
      uMag = -0.40;
    } else if (row === F9) {
      nMag = 0.74;
      uMag = -0.46;
    } else if (row === F8) {
      nMag = 0.44;
      uMag = -0.40;
    } else if (row === F6) {
      nMag = 0.14;
      uMag = -0.12;
    } else if (row === F4) {
      nMag = 0.52;
      uMag = -0.18;
    } else if (row === F3) {
      nMag = 0.88;
      uMag = -0.22;
    } else if (row === F2) {
      nMag = 1.24;
      uMag = -0.16;
    } else {
      // F12
      nMag = 1.62;
      uMag = -0.04;
    }
  }

  const vSpread = (colLaneIdx - 1) * 0.065;
  return [
    nx * nMag + ux * uMag + vx * vSpread,
    ny * nMag + uy * uMag + vy * vSpread,
    nz * nMag + uz * uMag + vz * vSpread,
  ];
}

export const BipyramidOctahedron648bPanel: React.FC = () => {
  const [mode, setMode] = useState<BipyramidCouplingMode>('octahedron_648b');
  const [selectedWall, setSelectedWall] = useState<number>(0);
  const [toroidFilter, setToroidFilter] = useState<ToroidFilter>('ALL');
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [speedTicks, setSpeedTicks] = useState<number>(1);
  const [yawDeg, setYawDeg] = useState<number>(-36);
  const [pitchDeg, setPitchDeg] = useState<number>(22);
  const [saturatedPreset, setSaturatedPreset] = useState<boolean>(false);
  const [sabotageSkipSwap, setSabotageSkipSwap] = useState<boolean>(false);
  const [injectLoadAmt, setInjectLoadAmt] = useState<number>(7);
  const [renderVersion, setRenderVersion] = useState<number>(0);

  const simRef = useRef<BipyramidState>(createModeBipyramidState('octahedron_648b', 'nominal'));
  const lastStepRef = useRef<BipyramidStepResult>({
    tick: 0,
    totalCharge: simRef.current.initialCharge,
    deltaFromInitial: 0,
    centerCrossings: 0,
    centerBounces: 0,
    activeToroid: 0,
    maxCellValue: simRef.current.maxCellObserved,
  });

  const boardCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const iso3dCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const auditReport = useMemo(() => runBipyramid648Audit(), []);

  const wallsCount = mode === 'single_108b' ? 1 : mode === 'coupled_216b' ? 2 : 6;

  const applyPresetReset = useCallback(
    (nextMode: BipyramidCouplingMode, sat: boolean) => {
      const next = createModeBipyramidState(nextMode, sat ? 'saturated_f6' : 'nominal');
      simRef.current = next;
      lastStepRef.current = {
        tick: 0,
        totalCharge: next.initialCharge,
        deltaFromInitial: 0,
        centerCrossings: 0,
        centerBounces: 0,
        activeToroid: 0,
        maxCellValue: next.maxCellObserved,
      };
      setRenderVersion((v) => v + 1);
    },
    []
  );

  const handleModeChange = (nextMode: BipyramidCouplingMode) => {
    setMode(nextMode);
    setSelectedWall(0);
    setSaturatedPreset(false);
    applyPresetReset(nextMode, false);
  };

  const handleToggleSaturated = () => {
    const nextSat = !saturatedPreset;
    setSaturatedPreset(nextSat);
    applyPresetReset(mode, nextSat);
  };

  const handleInjectPulse = () => {
    const targetWall = Math.min(selectedWall, wallsCount - 1);
    injectPole1To3(simRef.current, targetWall, injectLoadAmt);
    lastStepRef.current = {
      ...lastStepRef.current,
      totalCharge: computeTotalCharge(simRef.current.buf),
      deltaFromInitial: computeTotalCharge(simRef.current.buf) - simRef.current.initialCharge,
    };
    setRenderVersion((v) => v + 1);
  };

  const runSteps = useCallback(
    (n: number) => {
      for (let i = 0; i < n; i++) {
        lastStepRef.current = stepBipyramidMode(simRef.current, mode, sabotageSkipSwap);
      }
      setRenderVersion((v) => v + 1);
    },
    [mode, sabotageSkipSwap]
  );

  const drawBoardAndGate = useCallback(() => {
    const canvas = boardCanvasRef.current;
    const sim = simRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);

    const wallIdx = Math.min(selectedWall, wallsCount - 1);
    const oppWall = OCTAHEDRON_WALLS_META[wallIdx].oppWallId;
    const gateSnap = inspectF6GateForPair(
      sim.buf,
      wallIdx,
      mode === 'single_108b' ? wallIdx : oppWall
    );

    const padL = 74;
    const padT = 30;
    const boardW = w - padL - 18;
    const boardH = 224;
    const cellW = boardW / 9;
    const cellH = boardH / 12;

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `Tablero Uint8Array 12×9 = ${CONTAINER_BYTES} B · Pared ${OCTAHEDRON_WALLS_META[wallIdx].label} (Offset ${wallIdx * CONTAINER_BYTES}..${wallIdx * CONTAINER_BYTES + 107})`,
      12,
      18
    );

    // Encabezado inferior de columnas marcando canales disjuntos
    for (let c = 0; c < 9; c++) {
      const isFwd = (FWD_COLS as readonly number[]).includes(c);
      const isRet = (RET_COLS as readonly number[]).includes(c);
      const isClk = c === CLOCK_COL;
      ctx.fillStyle = isFwd ? '#22d3ee' : isRet ? '#fb923c' : isClk ? '#c084fc' : '#64748b';
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      const suffix = isFwd ? '↑' : isRet ? '↓' : isClk ? 'CLK' : '';
      ctx.fillText(`C${c + 1}${suffix}`, padL + (c + 0.5) * cellW, padT + boardH + 14);
    }
    ctx.textAlign = 'left';

    for (let r = 0; r < 12; r++) {
      const role = rowRoleLabel(r);
      const ry = padT + r * cellH;
      ctx.fillStyle =
        role.domain === 'zplus'
          ? '#60a5fa'
          : role.domain === 'zminus'
          ? '#fb923c'
          : role.domain === 'f6'
          ? '#fbbf24'
          : '#94a3b8';
      ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(role.tag, 8, ry + cellH * 0.68);

      for (let c = 0; c < 9; c++) {
        const rx = padL + c * cellW;
        const rawByte = sim.buf[cellOffset(wallIdx, r, c)];
        const isClk = c === CLOCK_COL;
        const val = isClk ? rawByte : rawByte & CELL_PAYLOAD_MASK;
        const isFwd = (FWD_COLS as readonly number[]).includes(c);
        const isRet = (RET_COLS as readonly number[]).includes(c);

        if (isClk) {
          ctx.fillStyle = 'rgba(126, 34, 206, 0.22)';
        } else if (val > 0) {
          if (isFwd) ctx.fillStyle = 'rgba(6, 182, 212, 0.48)';
          else if (isRet) ctx.fillStyle = 'rgba(234, 88, 12, 0.48)';
          else ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        } else if (r === F6) {
          ctx.fillStyle = 'rgba(245, 158, 11, 0.16)';
        } else if (isFwd) {
          ctx.fillStyle = 'rgba(8, 51, 68, 0.42)';
        } else if (isRet) {
          ctx.fillStyle = 'rgba(67, 20, 7, 0.38)';
        } else {
          ctx.fillStyle = 'rgba(15, 23, 42, 0.85)';
        }

        ctx.fillRect(rx + 1, ry + 1, cellW - 2, cellH - 2);
        ctx.strokeStyle =
          val > 0 && !isClk
            ? isFwd
              ? '#22d3ee'
              : '#fb923c'
            : r === F6
            ? 'rgba(251, 191, 36, 0.45)'
            : 'rgba(51, 65, 85, 0.65)';
        ctx.lineWidth = val > 0 && !isClk ? 1.6 : 1;
        ctx.strokeRect(rx + 1, ry + 1, cellW - 2, cellH - 2);

        ctx.fillStyle = isClk ? '#d8b4fe' : val > 0 ? '#ffffff' : '#64748b';
        ctx.font = val > 0 ? 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace' : '10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(String(val), rx + cellW / 2, ry + cellH * 0.68);
        ctx.textAlign = 'left';
      }
    }

    // Gráfica inferior: Curva entera de Válvula Óptica T_s en F6 (Techo 63 = 7×9)
    const gx = 48;
    const gy = 294;
    const gw = w - 68;
    const gh = h - gy - 26;

    const occA = gateSnap.occA;
    const split63X = gx + ((CELL_MAX_CAP - occA) / CELL_MAX_CAP) * gw;
    ctx.fillStyle = 'rgba(16, 185, 129, 0.08)';
    ctx.fillRect(gx, gy, Math.max(0, split63X - gx), gh);
    ctx.fillStyle = 'rgba(244, 63, 94, 0.08)';
    ctx.fillRect(split63X, gy, Math.max(0, gx + gw - split63X), gh);

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;
    ctx.strokeRect(gx, gy, gw, gh);

    const maxY = 21;
    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let occB = 0; occB <= CELL_MAX_CAP; occB++) {
      const freeA = CELL_MAX_CAP - occA;
      const freeB = CELL_MAX_CAP - occB;
      const freeDen = freeA + freeB;
      const tVal = freeDen > 0 ? (freeA * freeB) / freeDen : 0;
      const px = gx + (occB / CELL_MAX_CAP) * gw;
      const py = gy + gh - (Math.min(maxY, tVal) / maxY) * gh;
      if (occB === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    ctx.strokeStyle = '#fb923c';
    ctx.lineWidth = 2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    for (let occB = 0; occB <= CELL_MAX_CAP; occB++) {
      const occDen = occA + occB;
      const sVal = occDen > 0 ? (occA * occB) / occDen : 0;
      const px = gx + (occB / CELL_MAX_CAP) * gw;
      const py = gy + gh - (Math.min(maxY, sVal) / maxY) * gh;
      if (occB === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1;
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(split63X, gy);
    ctx.lineTo(split63X, gy + gh);
    ctx.stroke();
    ctx.setLineDash([]);

    const livePx = gx + (gateSnap.occB / CELL_MAX_CAP) * gw;
    const livePyT = gy + gh - (Math.min(maxY, gateSnap.tStep) / maxY) * gh;
    ctx.fillStyle = gateSnap.gate === 1 ? '#34d399' : '#f43f5e';
    ctx.beginPath();
    ctx.arc(livePx, livePyT, 5, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.fillStyle = '#cbd5e1';
    ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `Válvula F6 (Techo 63): occA=${occA}, occB=${gateSnap.occB} (Σ=${gateSnap.combinedOcc}) · T=${gateSnap.tStep.toFixed(1)} vs S=${gateSnap.sTension.toFixed(1)} → GATE=${gateSnap.gate}`,
      gx,
      gy - 6
    );
    ctx.fillStyle = '#94a3b8';
    ctx.font = '10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText('0', gx - 12, gy + gh + 12);
    ctx.fillText('63 (Techo)', gx + gw - 52, gy + gh + 12);
  }, [selectedWall, wallsCount, mode]);

  const drawIso3D = useCallback(() => {
    const canvas = iso3dCanvasRef.current;
    const sim = simRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2;
    const cy = h / 2 + 8;
    const scale = Math.min(w, h) * 0.245;

    const proj = (pt: readonly [number, number, number]) =>
      projectIso3DPure(pt[0], pt[1], pt[2], yawDeg, pitchDeg, cx, cy, scale);

    if (mode === 'single_108b') {
      // 1 Bipirámide Surcada (108 B): rieles reales de PATH_FORWARD (cian) y PATH_RETURN (ámbar) leídos de state.buf
      const eqOct: Array<readonly [number, number, number]> = [
        [1.04, 0, 0],
        [0.74, 0, 0.74],
        [0, 0, 1.04],
        [-0.74, 0, 0.74],
        [-1.04, 0, 0],
        [-0.74, 0, -0.74],
        [0, 0, -1.04],
        [0.74, 0, -0.74],
      ];
      const eqP = eqOct.map(proj);
      const pTop = proj([0, 1.58, 0]);
      const pBot = proj([0, -1.56, 0]);

      ctx.strokeStyle = 'rgba(148, 163, 184, 0.28)';
      ctx.lineWidth = 1;
      for (let k = 0; k < 8; k++) {
        ctx.beginPath();
        ctx.moveTo(pTop.px, pTop.py);
        ctx.lineTo(eqP[k].px, eqP[k].py);
        ctx.lineTo(pBot.px, pBot.py);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(eqP[0].px, eqP[0].py);
      for (let k = 1; k < 8; k++) ctx.lineTo(eqP[k].px, eqP[k].py);
      ctx.closePath();
      ctx.stroke();

      // Dibujar los 3 carriles FWD y 3 carriles RET reales desde state.buf
      for (let k = 0; k < 3; k++) {
        const colIdx = k as 0 | 1 | 2;
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        PATH_FORWARD.forEach((row, idx) => {
          const p = proj(getWallRowPoint3D(0, row, 'FWD', colIdx, 'single_108b'));
          if (idx === 0) ctx.moveTo(p.px, p.py);
          else ctx.lineTo(p.px, p.py);
        });
        ctx.stroke();

        ctx.strokeStyle = 'rgba(251, 146, 60, 0.45)';
        ctx.setLineDash([4, 3]);
        ctx.beginPath();
        PATH_RETURN.forEach((row, idx) => {
          const p = proj(getWallRowPoint3D(0, row, 'RET', colIdx, 'single_108b'));
          if (idx === 0) ctx.moveTo(p.px, p.py);
          else ctx.lineTo(p.px, p.py);
        });
        ctx.stroke();
        ctx.setLineDash([]);
      }

      // Renderizar cada byte > 0 directamente desde state.buf
      for (let k = 0; k < 3; k++) {
        const colIdx = k as 0 | 1 | 2;
        for (const row of PATH_FORWARD) {
          const val = sim.buf[cellOffset(0, row, FWD_COLS[k])] & CELL_PAYLOAD_MASK;
          if (val > 0) {
            const p = proj(getWallRowPoint3D(0, row, 'FWD', colIdx, 'single_108b'));
            const radius = Math.min(9, 4 + val * 0.22);
            ctx.fillStyle = '#22d3ee';
            ctx.beginPath();
            ctx.arc(p.px, p.py, radius, 0, TWO_PI);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.fillStyle = '#ecfeff';
            ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.fillText(`F${row + 1}:${val}`, p.px + radius + 3, p.py + 3);
          }
        }
        for (const row of PATH_RETURN) {
          const val = sim.buf[cellOffset(0, row, RET_COLS[k])] & CELL_PAYLOAD_MASK;
          if (val > 0) {
            const p = proj(getWallRowPoint3D(0, row, 'RET', colIdx, 'single_108b'));
            const radius = Math.min(9, 4 + val * 0.22);
            ctx.fillStyle = '#fb923c';
            ctx.beginPath();
            ctx.arc(p.px, p.py, radius, 0, TWO_PI);
            ctx.fill();
            ctx.strokeStyle = '#ffffff';
            ctx.lineWidth = 1.2;
            ctx.stroke();
            ctx.fillStyle = '#ffedd5';
            ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
            ctx.fillText(`F${row + 1}:${val}`, p.px - 42, p.py + 3);
          }
        }
      }

      ctx.fillStyle = '#38bdf8';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText('Polo Z+ (F1/F12) · Inyección 1→3', pTop.px - 88, pTop.py - 12);
      ctx.fillStyle = '#fb923c';
      ctx.fillText('Polo Z- (F5→F7)', pBot.px - 46, pBot.py + 18);
      return;
    }

    // Modo Acoplado 216B (paredes 0↔1) u Octaedro 648B (paredes 0..5, 3 toroides)
    const wallCountRender = mode === 'coupled_216b' ? 2 : 6;
    const rOct = 1.62;
    const wallVerts = OCTAHEDRON_WALLS_META.map((wm) =>
      proj([wm.normal[0] * rOct, wm.normal[1] * rOct, wm.normal[2] * rOct])
    );

    if (mode === 'octahedron_648b') {
      const octaEdges = [
        [0, 2], [0, 3], [0, 4], [0, 5],
        [1, 2], [1, 3], [1, 4], [1, 5],
        [2, 4], [4, 3], [3, 5], [5, 2],
      ];
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.24)';
      ctx.lineWidth = 1;
      for (const [a, b] of octaEdges) {
        ctx.beginPath();
        ctx.moveTo(wallVerts[a].px, wallVerts[a].py);
        ctx.lineTo(wallVerts[b].px, wallVerts[b].py);
        ctx.stroke();
      }
    }

    const activeToroid = mode === 'coupled_216b' ? 0 : sim.tick % 3;
    const centerPt = proj([0, 0, 0]);

    // Dibujar rieles longitudinales FWD (Ida) y RET (Retorno) de cada pared activa + cruce por centro F6
    for (let wId = 0; wId < wallCountRender; wId++) {
      const tIdx = OCTAHEDRON_WALLS_META[wId].toroidIdx;
      if (mode === 'octahedron_648b' && toroidFilter !== 'ALL' && toroidFilter !== tIdx) {
        continue;
      }
      const isTurn = tIdx === activeToroid;

      // Carril central FWD (colLaneIdx = 1 -> C6)
      ctx.strokeStyle = isTurn ? 'rgba(34, 211, 238, 0.72)' : 'rgba(34, 211, 238, 0.28)';
      ctx.lineWidth = isTurn ? 2.1 : 1.1;
      ctx.beginPath();
      PATH_FORWARD.forEach((row, idx) => {
        const p = proj(getWallRowPoint3D(wId, row, 'FWD', 1, mode));
        if (idx === 0) ctx.moveTo(p.px, p.py);
        else ctx.lineTo(p.px, p.py);
      });
      ctx.stroke();

      // Transición Z- F5 -> F7
      const pF5 = proj(getWallRowPoint3D(wId, F5, 'FWD', 1, mode));
      const pF7 = proj(getWallRowPoint3D(wId, F7, 'RET', 1, mode));
      ctx.strokeStyle = 'rgba(251, 191, 36, 0.55)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(pF5.px, pF5.py);
      ctx.lineTo(pF7.px, pF7.py);
      ctx.stroke();

      // Carril central RET (colLaneIdx = 1 -> C2)
      ctx.strokeStyle = isTurn ? 'rgba(251, 146, 60, 0.72)' : 'rgba(251, 146, 60, 0.28)';
      ctx.lineWidth = isTurn ? 2.1 : 1.1;
      ctx.setLineDash([4, 3]);
      ctx.beginPath();
      PATH_RETURN.forEach((row, idx) => {
        const p = proj(getWallRowPoint3D(wId, row, 'RET', 1, mode));
        if (idx === 0) ctx.moveTo(p.px, p.py);
        else ctx.lineTo(p.px, p.py);
      });
      ctx.stroke();
      ctx.setLineDash([]);

      // Cierre Z+ F12 -> F1
      const pF12 = proj(getWallRowPoint3D(wId, F12, 'RET', 1, mode));
      const pF1 = proj(getWallRowPoint3D(wId, F1, 'FWD', 1, mode));
      ctx.strokeStyle = 'rgba(96, 165, 250, 0.55)';
      ctx.beginPath();
      ctx.moveTo(pF12.px, pF12.py);
      ctx.lineTo(pF1.px, pF1.py);
      ctx.stroke();
    }

    // Estela histórica multi-tick de cruces F6_A <-> F6_B (anillo circular pre-alojado)
    const orderedTrail = getOrderedF6Trail(sim);
    const trailLen = orderedTrail.length;
    for (let idx = 0; idx < trailLen; idx++) {
      const ev = orderedTrail[idx];
      if (mode === 'octahedron_648b' && toroidFilter !== 'ALL' && toroidFilter !== ev.toroidId) {
        continue;
      }
      if (ev.wallFrom >= wallCountRender || ev.wallTo >= wallCountRender) continue;
      const ageFrac = (idx + 1) / Math.max(1, trailLen);
      const pFrom = proj(getWallRowPoint3D(ev.wallFrom, F6, ev.channel, ev.laneFrom, mode));
      const pTo = proj(getWallRowPoint3D(ev.wallTo, F6, ev.channel, ev.laneTo, mode));
      ctx.strokeStyle =
        ev.gate === 1
          ? `rgba(52, 211, 153, ${(0.18 + 0.65 * ageFrac).toFixed(2)})`
          : `rgba(244, 63, 94, ${(0.18 + 0.65 * ageFrac).toFixed(2)})`;
      ctx.lineWidth = 1.2 + ageFrac * 1.8;
      ctx.beginPath();
      ctx.moveTo(pFrom.px, pFrom.py);
      ctx.lineTo(pTo.px, pTo.py);
      ctx.stroke();
    }

    // Puente de acoplamiento central F6_A <-> F6_B del toroide activo
    const pairWallA = activeToroid * 2;
    const pairWallB = activeToroid * 2 + 1;
    const gateNow = inspectF6GateForPair(sim.buf, pairWallA, pairWallB);
    const bridgeColor = gateNow.gate === 1 ? '#34d399' : '#f43f5e';
    const pF6A = proj(getWallRowPoint3D(pairWallA, F6, 'FWD', 1, mode));
    const pF6B = proj(getWallRowPoint3D(pairWallB, F6, 'FWD', 1, mode));
    ctx.strokeStyle = bridgeColor;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(pF6A.px, pF6A.py);
    ctx.lineTo(pF6B.px, pF6B.py);
    ctx.stroke();

    // Centro común F6
    ctx.fillStyle = '#07090e';
    ctx.beginPath();
    ctx.arc(centerPt.px, centerPt.py, 7, 0, TWO_PI);
    ctx.fill();
    ctx.strokeStyle = bridgeColor;
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Vértices polares de cada pared activa
    for (let wId = 0; wId < wallCountRender; wId++) {
      const wm = OCTAHEDRON_WALLS_META[wId];
      if (mode === 'octahedron_648b' && toroidFilter !== 'ALL' && toroidFilter !== wm.toroidIdx) {
        continue;
      }
      const pt = wallVerts[wId];
      const isSel = selectedWall === wId;
      const tColor = TOROID_PAIR_META[wm.toroidIdx].color;
      ctx.fillStyle = tColor;
      ctx.beginPath();
      ctx.arc(pt.px, pt.py, isSel ? 6 : 4.2, 0, TWO_PI);
      ctx.fill();
      if (isSel) {
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.6;
        ctx.stroke();
      }
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(`Pared ${wm.label}`, pt.px + 7, pt.py + 3);
    }

    // PAQUETES REALES LEÍDOS DIRECTAMENTE DE state.buf (Uint8Array)
    for (let wId = 0; wId < wallCountRender; wId++) {
      const wm = OCTAHEDRON_WALLS_META[wId];
      if (mode === 'octahedron_648b' && toroidFilter !== 'ALL' && toroidFilter !== wm.toroidIdx) {
        continue;
      }

      for (let r = 0; r < 12; r++) {
        let sumFwd = 0;
        for (let k = 0; k < 3; k++) sumFwd += sim.buf[cellOffset(wId, r, FWD_COLS[k])] & CELL_PAYLOAD_MASK;
        let sumRet = 0;
        for (let k = 0; k < 3; k++) sumRet += sim.buf[cellOffset(wId, r, RET_COLS[k])] & CELL_PAYLOAD_MASK;

        if (sumFwd > 0) {
          const p = proj(getWallRowPoint3D(wId, r, 'FWD', 1, mode));
          const rad = Math.min(10, 4.2 + sumFwd * 0.14);
          ctx.fillStyle = r === F6 ? (gateNow.gate === 1 ? '#34d399' : '#f43f5e') : '#22d3ee';
          ctx.beginPath();
          ctx.arc(p.px, p.py, rad, 0, TWO_PI);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.fillStyle = '#ecfeff';
          ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillText(`${wm.label}·F${r + 1}:${sumFwd}`, p.px + rad + 3, p.py - 2);
        }

        if (sumRet > 0) {
          const p = proj(getWallRowPoint3D(wId, r, 'RET', 1, mode));
          const rad = Math.min(10, 4.2 + sumRet * 0.14);
          ctx.fillStyle = r === F6 ? (gateNow.gate === 1 ? '#34d399' : '#f43f5e') : '#fb923c';
          ctx.beginPath();
          ctx.arc(p.px, p.py, rad, 0, TWO_PI);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1.3;
          ctx.stroke();
          ctx.fillStyle = '#ffedd5';
          ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
          ctx.fillText(`${wm.label}·F${r + 1}:${sumRet}`, p.px + rad + 3, p.py + 10);
        }
      }
    }

    const totalNow = computeTotalCharge(sim.buf);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.fillText(
      `Centro F6 · Turno ${TOROID_PAIR_META[activeToroid].walls.map((x) => OCTAHEDRON_WALLS_META[x].label).join('↔')} · GATE=${gateNow.gate} (Δ=${totalNow - sim.initialCharge})`,
      12,
      h - 12
    );
  }, [yawDeg, pitchDeg, toroidFilter, selectedWall, mode]);

  useEffect(() => {
    drawBoardAndGate();
    drawIso3D();
  }, [renderVersion, drawBoardAndGate, drawIso3D]);

  useEffect(() => {
    if (!isRunning) return;
    let rafId = 0;
    let frameAcc = 0;
    const tickLoop = () => {
      frameAcc++;
      if (frameAcc % 10 === 0) {
        runSteps(speedTicks);
      }
      rafId = requestAnimationFrame(tickLoop);
    };
    rafId = requestAnimationFrame(tickLoop);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning, speedTicks, runSteps]);

  const sim = simRef.current;
  const mem = measureBipyramidUiMetrics(sim, wallsCount);
  const currentTotalCharge = computeTotalCharge(sim.buf);
  const massDelta = currentTotalCharge - sim.initialCharge;
  const activeToroid = mode === 'octahedron_648b' ? sim.tick % 3 : 0;
  const activeGateSnap = inspectF6GateForPair(
    sim.buf,
    activeToroid * 2,
    mode === 'single_108b' ? 0 : activeToroid * 2 + 1
  );

  return (
    <div className="space-y-4">
      {/* Cabecera */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <span>Motor Determinista Int16Array · Doble Pasada Síncrona</span>
            <span aria-hidden="true">·</span>
            <span>Canales Disjuntos FWD [C3,C6,C4] / RET [C1,C2,C7]</span>
            <span aria-hidden="true">·</span>
            <span>Cero Math.cos/Math.sin</span>
          </div>
          <h3 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Diamond className="w-4 h-4 text-amber-400 shrink-0" />
            <span>
              Bipirámide 108 B, Prisma 216 B y Octaedro de 3 Toroides (648 B)
            </span>
          </h3>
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
              runSteps(1);
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <StepForward className="w-3.5 h-3.5" />
            <span>+1 Tick</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              runSteps(20);
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-cyan-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>+20t (1 ciclo)</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              runSteps(4032);
            }}
            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>+4,032t</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setSaturatedPreset(false);
              applyPresetReset(mode, false);
            }}
            className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-mono flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reiniciar</span>
          </button>
        </div>
      </div>

      {/* 4 KPIs reales leídos de state.buf */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 font-mono tabular-nums">
        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider">
            Búfer Uint8Array Contiguo
          </div>
          <div className="mt-1 text-2xl font-bold text-white">
            {mem.totalBytes} B ({mem.cells9B} cél.)
          </div>
          <div className="mt-1 text-xs text-cyan-300">
            Ida FWD: {mem.fwdLoad} B · Retorno RET: {mem.retLoad} B
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider">
            Conservación Exacta · C9 mod 7
          </div>
          <div
            className={`mt-1 text-2xl font-bold ${
              massDelta === 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            Δ = {massDelta}
          </div>
          <div className="mt-1 text-xs text-slate-300">
            Carga C1..C8: {currentTotalCharge}/{sim.initialCharge} · Reloj C9={mem.clockC9}
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider">
            Válvula Dual T_s en F6 (Techo 63)
          </div>
          <div
            className={`mt-1 text-2xl font-bold ${
              activeGateSnap.gate === 1 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            GATE = {activeGateSnap.gate} ({activeGateSnap.gate === 1 ? 'CRUCE' : 'REBOTE'})
          </div>
          <div className="mt-1 text-xs text-slate-300">
            F6 occA={activeGateSnap.occA} + occB={activeGateSnap.occB} = {activeGateSnap.combinedOcc}/63
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5">
          <div className="text-[11px] text-slate-400 uppercase tracking-wider">
            Cruces F6 de Lado a Lado
          </div>
          <div className="mt-1 text-2xl font-bold text-amber-300">
            {sim.totalCrossings} cruces
          </div>
          <div className="mt-1 text-xs text-slate-300">
            Rebotes F6: {sim.totalBounces} · Tick {sim.tick} · Turno {TOROID_PAIR_META[activeToroid].code}
          </div>
        </div>
      </div>

      {/* Controles de Topología, Inyección 1->3, Saturación >63 y CN1 */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-3 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-400">Topología:</span>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            {(
              [
                { id: 'single_108b', label: '1 Bipirámide (108 B)' },
                { id: 'coupled_216b', label: 'Acoplada 2×1 (216 B)' },
                { id: 'octahedron_648b', label: 'Octaedro 3 Toroides (648 B)' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => handleModeChange(opt.id)}
                className={`px-2.5 py-1 rounded cursor-pointer transition-colors ${
                  mode === opt.id
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <span className="text-slate-400 ml-1">Vel:</span>
          <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            {[1, 2, 5].map((sp) => (
              <button
                key={sp}
                type="button"
                onClick={() => setSpeedTicks(sp)}
                className={`px-2 py-1 rounded cursor-pointer ${
                  speedTicks === sp
                    ? 'bg-cyan-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {sp}×
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1.5 bg-slate-900 border border-slate-700 rounded px-2 py-1">
            <span className="text-slate-400">Inyectar Z+ ({OCTAHEDRON_WALLS_META[selectedWall]?.label ?? '+X'}):</span>
            <select
              value={injectLoadAmt}
              onChange={(e) => setInjectLoadAmt(Number(e.target.value))}
              className="bg-slate-950 text-cyan-300 border border-slate-700 rounded px-1 py-0.5 cursor-pointer"
            >
              <option value={1}>1 B (residuo 1%3)</option>
              <option value={2}>2 B (residuo 2%3)</option>
              <option value={7}>7 B</option>
              <option value={17}>17 B</option>
              <option value={31}>31 B</option>
            </select>
            <button
              type="button"
              onClick={handleInjectPulse}
              className="px-2 py-0.5 rounded bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-500/50 text-cyan-300 font-bold flex items-center gap-1 cursor-pointer"
            >
              <PlusCircle className="w-3 h-3" />
              <span>1→3</span>
            </button>
          </div>

          <button
            type="button"
            onClick={handleToggleSaturated}
            className={`px-2.5 py-1.5 rounded border text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer ${
              saturatedPreset
                ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-rose-400'
            }`}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>{saturatedPreset ? 'Frontera Saturada (40+30=70 > 63)' : 'Probar Saturación F6 (>63)'}</span>
          </button>

          <button
            type="button"
            onClick={() => setSabotageSkipSwap((prev) => !prev)}
            className={`px-2.5 py-1.5 rounded border text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer ${
              sabotageSkipSwap
                ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:border-amber-400'
            }`}
          >
            <AlertTriangle className="w-3.5 h-3.5" />
            <span>{sabotageSkipSwap ? 'CN1 Activo: Sin SWAP (Deriva Δ≠0)' : 'Probar CN1: Romper SWAP'}</span>
          </button>
        </div>
      </div>

      {/* Doble Visor: Tablero 12x9 + Válvula 63 | Visor 3D Conectado a state.buf */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="font-semibold text-white">1. Tablero 12×9 (108 B) &amp; Válvula T_s (Techo 63)</span>
            <div className="flex flex-wrap gap-1">
              {Array.from({ length: wallsCount }, (_, i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setSelectedWall(i)}
                  className={`px-2 py-0.5 rounded text-[11px] cursor-pointer ${
                    selectedWall === i
                      ? 'bg-cyan-400 text-slate-950 font-bold'
                      : 'bg-slate-900 border border-slate-800 text-slate-300'
                  }`}
                >
                  {OCTAHEDRON_WALLS_META[i].label} ({mem.wallLoads[i]}B)
                </button>
              ))}
            </div>
          </div>
          <canvas
            ref={boardCanvasRef}
            width={560}
            height={420}
            className="w-full h-auto rounded-lg border border-slate-800 bg-[#07090e]"
          />
          <p className="text-[11px] font-mono text-slate-400">
            Ida (cian): F1→F2→F3→F4→F6(cruce opuesto)→F8→F9→F10→F11→F5→F7 · Retorno (naranja): F7→F11..F8→F6→F4..F2→F12→F1. C9 = reloj mod 7.
          </p>
        </div>

        <div className="lg:col-span-6 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="font-semibold text-white">2. Proyección Isométrica 3D · Estado Real de state.buf</span>
            <div className="flex flex-wrap items-center gap-2 text-slate-300">
              {mode === 'octahedron_648b' && (
                <div className="flex items-center gap-1 p-0.5 bg-slate-900 border border-slate-800 rounded">
                  {(['ALL', 0, 1, 2] as const).map((rf) => (
                    <button
                      key={String(rf)}
                      type="button"
                      onClick={() => setToroidFilter(rf)}
                      className={`px-1.5 py-0.5 rounded text-[10px] cursor-pointer ${
                        toroidFilter === rf ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300'
                      }`}
                    >
                      {rf === 'ALL' ? '3 Toroides' : TOROID_PAIR_META[rf].code}
                    </button>
                  ))}
                </div>
              )}
              <button
                type="button"
                onClick={() => {
                  setYawDeg(-36);
                  setPitchDeg(22);
                }}
                className="px-1.5 py-0.5 rounded bg-slate-900 border border-slate-700 text-[10px] text-slate-300 hover:text-white cursor-pointer"
              >
                3/4
              </button>
              <label
                className="flex items-center gap-1 select-none"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <span>Yaw {yawDeg}°</span>
                <input
                  type="range"
                  min={-180}
                  max={180}
                  value={yawDeg}
                  onKeyDown={(e) => e.stopPropagation()}
                  onChange={(e) => setYawDeg(Number(e.target.value))}
                  className="w-16 accent-cyan-400 cursor-pointer touch-none"
                />
              </label>
              <label
                className="flex items-center gap-1 select-none"
                onPointerDown={(e) => e.stopPropagation()}
              >
                <span>Pitch {pitchDeg}°</span>
                <input
                  type="range"
                  min={-75}
                  max={75}
                  value={pitchDeg}
                  onKeyDown={(e) => e.stopPropagation()}
                  onChange={(e) => setPitchDeg(Number(e.target.value))}
                  className="w-16 accent-amber-400 cursor-pointer touch-none"
                />
              </label>
            </div>
          </div>
          <canvas
            ref={iso3dCanvasRef}
            width={560}
            height={420}
            className="w-full h-auto rounded-lg border border-slate-800 bg-[#07090e]"
          />
          <p className="text-[11px] font-mono text-slate-400 truncate">
            Lectura directa Uint8Array ({mem.totalBytes} B): Cian = FWD [C3,C6,C4] · Naranja = RET [C1,C2,C7] · Verde = Puente F6 permeable.
          </p>
        </div>
      </div>

      {/* Auditoría Oficial runBipyramid648Audit() */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="font-semibold text-white flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-amber-400" />
            <span>Auditoría Determinista Oficial (`runBipyramid648Audit()`)</span>
          </span>
          <span
            className={`font-bold flex items-center gap-1.5 ${
              auditReport.permeable4032.pass &&
              auditReport.saturatedGate.pass &&
              auditReport.cn1BreakDetected.pass &&
              auditReport.cn2CarryDetected.pass &&
              auditReport.cn3ClockMisalignment.pass
                ? 'text-emerald-400'
                : 'text-rose-400'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              {auditReport.permeable4032.pass &&
              auditReport.saturatedGate.pass &&
              auditReport.cn1BreakDetected.pass &&
              auditReport.cn2CarryDetected.pass &&
              auditReport.cn3ClockMisalignment.pass
                ? 'PASS COMPLETO'
                : 'FALLO'}
            </span>
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono tabular-nums">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-1.5 pr-3">Caso de Auditoría</th>
                <th className="py-1.5 pr-3">Salida Medida Exacta</th>
                <th className="py-1.5 pr-3">Criterio Requerido</th>
                <th className="py-1.5">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 text-slate-200">
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">1. Permeable 4,032 ticks (17 + 31 + 2 = 50 B)</td>
                <td className="py-1.5 pr-3">
                  initial={auditReport.permeable4032.initialCharge}, final={auditReport.permeable4032.finalCharge}, maxDelta={auditReport.permeable4032.maxDelta}, maxCell={auditReport.permeable4032.maxCellObserved}/63, cruces={auditReport.permeable4032.totalCrossings}
                </td>
                <td className="py-1.5 pr-3">maxDelta === 0, maxCell ≤ 63 y cruces &gt; 0</td>
                <td className="py-1.5 font-bold text-emerald-400">
                  {auditReport.permeable4032.pass ? 'PASS' : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">2. Frontera Saturada F6 (40 + 30 = 70 &gt; 63)</td>
                <td className="py-1.5 pr-3">
                  crossings={auditReport.saturatedGate.crossings}, bounces={auditReport.saturatedGate.bounces}, delta={auditReport.saturatedGate.delta}
                </td>
                <td className="py-1.5 pr-3">crossings === 0, bounces === 3, delta === 0</td>
                <td className="py-1.5 font-bold text-emerald-400">
                  {auditReport.saturatedGate.pass ? 'PASS' : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-amber-300">3. Control Negativo CN1 (sabotageSkipSwap = true)</td>
                <td className="py-1.5 pr-3">
                  deltaOnBreak = +{auditReport.cn1BreakDetected.deltaOnBreak} B
                </td>
                <td className="py-1.5 pr-3">deltaOnBreak !== 0 detectado inmediatamente</td>
                <td className="py-1.5 font-bold text-amber-300">
                  {auditReport.cn1BreakDetected.pass ? 'DETECTADO' : 'CIEGO'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-amber-300">4. Control Negativo CN2 (Acarreo 8×9 vs 3×3)</td>
                <td className="py-1.5 pr-3">
                  maxCol(8×9)={auditReport.cn2CarryDetected.maxCol8x9}, maxCol(3×3)={auditReport.cn2CarryDetected.maxCol3x3}
                </td>
                <td className="py-1.5 pr-3">8×9 = 1 (zero-carry) y 3×3 &ge; 2</td>
                <td className="py-1.5 font-bold text-amber-300">
                  {auditReport.cn2CarryDetected.pass ? 'DETECTADO' : 'CIEGO'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-amber-300">5. Control Negativo CN3 (Desfase 419 vs 420)</td>
                <td className="py-1.5 pr-3">
                  t419=({auditReport.cn3ClockMisalignment.tick419Clock20},{auditReport.cn3ClockMisalignment.tick419Clock21}) · t420=({auditReport.cn3ClockMisalignment.tick420Clock20},{auditReport.cn3ClockMisalignment.tick420Clock21})
                </td>
                <td className="py-1.5 pr-3">(19,20) en 419 y cierre (0,0) en 420</td>
                <td className="py-1.5 font-bold text-amber-300">
                  {auditReport.cn3ClockMisalignment.pass ? 'DETECTADO' : 'CIEGO'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
