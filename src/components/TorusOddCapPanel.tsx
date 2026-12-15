/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PROTOTIPO AISLADO EN 06. PROGRAMADORES:
 * Toroide Dipolar 3D: Núcleo Par m³ con Respiración Natural 2³ → 4³ → 6³ ⇄ Muro Límite 7³ (343)
 * y Diagonales Desfasadas (1 Eje · 2 Ejes X · 4 Ejes / 6 Pirámides de Base Cuadrada, 0 Choques).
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
  Orbit,
} from 'lucide-react';
import {
  BREATHING_STAGES_343,
  CLOSED_CRYSTAL_BINARIES,
  COUNTER_STAGES_2_8,
  LECTURA_B_N8_STEPS,
  TorusOddCapAuditReport,
  TorusOddCapState,
  VORTEX_PATH_C_68,
  createTorusOddCapState,
  evalBinaryContainerIsomorphism,
  runTorusOddCapAudit,
  stepTorusOddCapState,
  voxel8ToNorm3D,
} from '../kernel/luct_voxel_cube_o1';

const EVEN_CORES = [2, 4, 6, 8] as const;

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

  const dist = 4.8;
  const perspective = dist / (dist - z2);
  return {
    px: cx + x1 * scale * perspective,
    py: cy - y2 * scale * perspective,
    depth: z2,
  };
}

export const TorusOddCapPanel: React.FC = () => {
  const [breathingMode, setBreathingMode] = useState<boolean>(true);
  const [coreM, setCoreM] = useState<number>(4);
  const [axisCount, setAxisCount] = useState<1 | 2 | 4 | 11>(11);
  const [totalQ, setTotalQ] = useState<number>(12);
  const [pendulumEnabled, setPendulumEnabled] = useState<boolean>(true);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [ticksPerSec, setTicksPerSec] = useState<number>(6);
  const [yawDeg, setYawDeg] = useState<number>(-34);
  const [pitchDeg, setPitchDeg] = useState<number>(22);
  const [vortexFilter, setVortexFilter] = useState<'ALL' | 'A' | 'B' | 'C'>('ALL');
  const [renderVersion, setRenderVersion] = useState<number>(0);

  const simRef = useRef<TorusOddCapState>(
    createTorusOddCapState(4, 12, true, 11, true)
  );
  const sliceCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const torus3dCanvasRef = useRef<HTMLCanvasElement | null>(null);

  const auditReport: TorusOddCapAuditReport = useMemo(
    () => runTorusOddCapAudit(coreM, totalQ),
    [coreM, totalQ]
  );

  const handleReset = useCallback(
    (
      nextM = coreM,
      nextQ = totalQ,
      nextPendulum = pendulumEnabled,
      nextAxes = axisCount,
      nextBreathing = breathingMode
    ) => {
      simRef.current = createTorusOddCapState(
        nextM,
        nextQ,
        nextPendulum,
        nextAxes,
        nextBreathing
      );
      setCoreM(nextM);
      setTotalQ(nextQ);
      setPendulumEnabled(nextPendulum);
      setAxisCount(nextAxes);
      setBreathingMode(nextBreathing);
      setRenderVersion((v) => v + 1);
    },
    [coreM, totalQ, pendulumEnabled, axisCount, breathingMode]
  );

  const handleStep = useCallback((steps: number) => {
    stepTorusOddCapState(simRef.current, steps);
    setRenderVersion((v) => v + 1);
  }, []);

  const drawCrossSection2D = useCallback(() => {
    const canvas = sliceCanvasRef.current;
    const sim = simRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const w = canvas.width;
    const h = canvas.height;
    ctx.fillStyle = '#07090e';
    ctx.fillRect(0, 0, w, h);

    if (sim.breathingMode && (sim.axisCount === 11 || sim.axisCount === 1)) {
      // Malla 8x8 discreta: capas anidadas 2³→4³→6³→8³ con Estátor {3,6,9} en F7=0x00 + Rotor 142857 + Pentagrama 9
      const side = 8;
      const gridPx = Math.min(w - 170, h - 125);
      const cellPx = Math.floor(gridPx / side);
      const totalPx = cellPx * side;
      const ox = Math.floor((w - 72 - totalPx) / 2);
      const oy = 38;

      const stage = COUNTER_STAGES_2_8[sim.breathingStageIdx % COUNTER_STAGES_2_8.length];
      ctx.fillStyle = sim.celda0VelocityZero ? '#fde047' : '#e2e8f0';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(stage.label, w / 2, 20);
      ctx.textAlign = 'left';

      const showA = sim.axisCount === 1 || vortexFilter === 'ALL' || vortexFilter === 'A';
      const showB = sim.axisCount === 11 && (vortexFilter === 'ALL' || vortexFilter === 'B');
      const mAInt = Math.round(sim.vortexMA);
      const mBInt = Math.round(sim.vortexMB);
      const padA = (side - mAInt) / 2;
      const padB = (side - mBInt) / 2;

      for (let iy = 0; iy < side; iy++) {
        for (let ix = 0; ix < side; ix++) {
          const px = ox + ix * cellPx;
          const py = oy + (side - 1 - iy) * cellPx;
          const inA = showA && ix >= padA && ix < padA + mAInt && iy >= padA && iy < padA + mAInt;
          const inB = showB && ix >= padB && ix < padB + mBInt && iy >= padB && iy < padB + mBInt;

          if (inA && inB) {
            ctx.fillStyle = sim.celda0VelocityZero ? 'rgba(250, 204, 21, 0.36)' : 'rgba(250, 204, 21, 0.22)';
            ctx.fillRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
            ctx.strokeStyle = 'rgba(250, 204, 21, 0.60)';
            ctx.strokeRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
          } else if (inA) {
            ctx.fillStyle = 'rgba(14, 116, 144, 0.72)';
            ctx.fillRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.78)';
            ctx.strokeRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
          } else if (inB) {
            ctx.fillStyle = 'rgba(244, 63, 94, 0.36)';
            ctx.fillRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
            ctx.strokeStyle = 'rgba(251, 113, 133, 0.75)';
            ctx.strokeRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
          } else {
            ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
            ctx.fillRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
            ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
            ctx.strokeRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
          }
        }
      }

      // Estátor central inamovible {3, 6, 9} ("El Silencio" en guarda F7 = 0x00) + garganta 1/8 o 3/8 (Campo 15/8)
      const center2X = ox + totalPx / 2;
      const center2Y = oy + totalPx / 2;
      ctx.save();
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = sim.celda0VelocityZero ? 'rgba(250, 204, 21, 0.95)' : 'rgba(250, 204, 21, 0.65)';
      ctx.beginPath();
      ctx.moveTo(center2X, oy);
      ctx.lineTo(center2X, oy + totalPx);
      ctx.moveTo(ox, center2Y);
      ctx.lineTo(ox + totalPx, center2Y);
      ctx.stroke();

      // Triángulo Estátor fijo {3, 6, 9} dentro de Celda 0 (nunca rota con los cubos)
      const rStator = (1.15 / 8) * (totalPx / 2);
      ctx.setLineDash([]);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.85)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (let k = 0; k < 3; k++) {
        const ang = -Math.PI / 2 + (k * 2 * Math.PI) / 3;
        const sx = center2X + rStator * Math.cos(ang);
        const sy = center2Y + rStator * Math.sin(ang);
        if (k === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('F7:{3,6,9}', center2X, center2Y + rStator + 11);

      const throatPx = (sim.vortexWaistFloatEighths / 8) * (totalPx / 2);
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = sim.vortexCampo15Active ? 'rgba(250, 204, 21, 0.92)' : 'rgba(192, 132, 252, 0.85)';
      ctx.lineWidth = sim.vortexCampo15Active ? 2 : 1.4;
      ctx.beginPath();
      ctx.arc(center2X, center2Y, throatPx, 0, Math.PI * 2);
      ctx.stroke();

      // Marco de Espacio 7 (7/8) donde el flujo exterior retorna y reinyecta 7 -> 1
      const r7Px = (7 / 8) * (totalPx / 2);
      ctx.strokeStyle = sim.activeSwitchMode === 'DESBORDE_6_7' ? 'rgba(250, 204, 21, 0.85)' : 'rgba(52, 211, 153, 0.58)';
      ctx.lineWidth = sim.activeSwitchMode === 'DESBORDE_6_7' ? 2 : 1.4;
      ctx.strokeRect(center2X - r7Px, center2Y - r7Px, r7Px * 2, r7Px * 2);

      if (sim.streams.length >= 1) {
        const showC2D = sim.axisCount === 11 && (vortexFilter === 'ALL' || vortexFilter === 'C');
        if (showA) {
          const stA = sim.streams[0];
          ctx.setLineDash([]);
          ctx.fillStyle = '#22d3ee';
          ctx.beginPath();
          ctx.arc(center2X + stA.x * (totalPx / 2), center2Y - stA.y * (totalPx / 2), 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        if (showB) {
          const stB = sim.streams[1];
          ctx.setLineDash([]);
          ctx.fillStyle = '#fb7185';
          ctx.beginPath();
          ctx.arc(center2X + stB.x * (totalPx / 2), center2Y - stB.y * (totalPx / 2), 4.2, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
        if (showC2D && sim.streams.length >= 3) {
          const stC = sim.streams[2];
          const cxDot = center2X + stC.x * (totalPx / 2);
          const cyDot = center2Y - stC.y * (totalPx / 2);
          ctx.setLineDash([]);
          ctx.fillStyle = sim.celda0VelocityZero ? '#fde047' : stC.inSpine ? '#38bdf8' : '#c084fc';
          ctx.beginPath();
          ctx.arc(cxDot, cyDot, 4.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // Pentagrama Vertical de 9 niveles (5 líneas impares + 4 espacios pares = 9) a la derecha del corte 8x8
      const staffX = ox + totalPx + 18;
      const staffW = 54;
      ctx.setLineDash([]);
      ctx.fillStyle = '#94a3b8';
      ctx.font = 'bold 9px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText('5+4=9', staffX + staffW / 2, oy - 4);
      for (let lvl = 1; lvl <= 9; lvl++) {
        const yLvl = oy + totalPx - ((lvl - 1) / 8) * totalPx;
        const isLine = lvl % 2 === 1; // 1,3,5,7,9 = 5 líneas; 2,4,6,8 = 4 espacios
        const isCurr = sim.verticalStaffLevel === lvl;
        ctx.strokeStyle = isCurr
          ? '#fde047'
          : isLine
          ? 'rgba(148, 163, 184, 0.45)'
          : 'rgba(56, 189, 248, 0.22)';
        ctx.lineWidth = isCurr ? 2.2 : isLine ? 1.1 : 0.8;
        if (!isLine) ctx.setLineDash([2, 2]);
        else ctx.setLineDash([]);
        ctx.beginPath();
        ctx.moveTo(staffX, yLvl);
        ctx.lineTo(staffX + staffW - 14, yLvl);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = isCurr ? '#fde047' : '#64748b';
        ctx.textAlign = 'right';
        ctx.fillText(`${lvl}`, staffX + staffW - 2, yLvl + 3);
        if (isCurr) {
          ctx.fillStyle = '#fde047';
          ctx.beginPath();
          ctx.arc(staffX + staffW / 2 - 7, yLvl, 3.3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();

      // Barra de las 6 estaciones del Rotor {1, 4, 2, 8, 5, 7} + indicador de guarda F6(55)
      const barY = oy + totalPx + 20;
      const stepW = 54;
      const startBX = Math.floor((w - stepW * 6 - 20) / 2);
      const rotorCards = [
        { digit: 1, pair: '1↔8', tag: '1·+X' },
        { digit: 4, pair: '4↔5', tag: '4·+Y' },
        { digit: 2, pair: '2↔7', tag: '2·3/7' },
        { digit: 8, pair: '8↔1', tag: '8·-X' },
        { digit: 5, pair: '5↔4', tag: '5·-Y' },
        { digit: 7, pair: '7↔2', tag: '7·6/7' },
      ];
      for (let i = 0; i < 6; i++) {
        const bx = startBX + i * (stepW + 4);
        const active = sim.capa7QuadDirIdx === i;
        ctx.fillStyle = active
          ? sim.celda0VelocityZero
            ? '#fde047'
            : sim.activeSwitchMode === 'DESBORDE_6_7'
            ? '#fb7185'
            : sim.activeSwitchMode === 'SOSTEN_3_7'
            ? '#34d399'
            : '#22d3ee'
          : '#1e293b';
        ctx.fillRect(bx, barY, stepW, 18);
        ctx.fillStyle = active ? '#020617' : '#94a3b8';
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(rotorCards[i].tag, bx + stepW / 2, barY + 12);
      }
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `A=${mAInt}³ B=${mBInt}³ · Rotor[${sim.vortexStation142857}] (${sim.rotorMirrorPair}) · ${sim.celda0VelocityZero ? 'F6:55 v=0' : `Est.${sim.transitStateCode}`} · P₇=${sim.capa7PressureLoad}/${sim.capa7PeakPressure} · Δ=${sim.currentTotalLoad - sim.initialTotalLoad}`,
        w / 2,
        barY + 36
      );
      ctx.textAlign = 'left';
      return;
    }

    if (sim.breathingMode) {
      // Malla fija límite 7x7 (= corte de 7³ = 343): muestra crecer 2x2 -> 4x4 -> 6x6 dentro de 3x3 -> 5x5 -> 7x7
      const side = 7;
      const gridPx = Math.min(w - 130, h - 120);
      const cellPx = Math.floor(gridPx / side);
      const totalPx = cellPx * side;
      const ox = Math.floor((w - totalPx) / 2);
      const oy = 38;

      const stage = BREATHING_STAGES_343[sim.breathingStageIdx];
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(stage.label, w / 2, 20);
      ctx.textAlign = 'left';

      // Centrado dinámico del marco (m+1)x(m+1) dentro del límite 7x7:
      const padOdd = Math.floor((7 - sim.oddSide) / 2);
      const oddMin = padOdd;
      const oddMax = padOdd + sim.oddSide - 1;
      // Dentro del marco oddSide x oddSide, si polarity === 1 el núcleo m×m está abajo-izq (oddMin..oddMin+m-1) y el muro arriba-der; si polarity === -1 se invierte
      const coreMin = sim.polarity === 1 ? oddMin : oddMin + 1;
      const coreMax = coreMin + sim.m - 1;

      for (let iy = 0; iy < side; iy++) {
        for (let ix = 0; ix < side; ix++) {
          const px = ox + ix * cellPx;
          const py = oy + (side - 1 - iy) * cellPx;
          const inOdd = ix >= oddMin && ix <= oddMax && iy >= oddMin && iy <= oddMax;
          const inCore = ix >= coreMin && ix <= coreMax && iy >= coreMin && iy <= coreMax;

          if (inCore) {
            ctx.fillStyle = 'rgba(14, 116, 144, 0.78)';
            ctx.fillRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
            ctx.strokeStyle = 'rgba(34, 211, 238, 0.55)';
            ctx.strokeRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
          } else if (inOdd) {
            ctx.fillStyle =
              sim.polarity === 1
                ? 'rgba(16, 185, 129, 0.48)'
                : 'rgba(249, 115, 22, 0.48)';
            ctx.fillRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
            ctx.strokeStyle =
              sim.polarity === 1
                ? 'rgba(52, 211, 153, 0.85)'
                : 'rgba(251, 146, 60, 0.85)';
            ctx.strokeRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
          } else {
            // Reservorio libre restante hasta el muro cristalino 7x7 (343)
            ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
            ctx.fillRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
            ctx.strokeStyle = 'rgba(71, 85, 105, 0.35)';
            ctx.strokeRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
          }
        }
      }

      // Barra de progreso de las 6 fases respiratorias (2->4->6->7->6->4->2 = 120 ticks)
      const barY = oy + totalPx + 22;
      const stepW = 54;
      const startBX = Math.floor((w - stepW * 6 - 25) / 2);
      const labels = ['2³+', '4³+', '6³→7³', '7³→6³', '4³-', '2³-'];
      for (let i = 0; i < 6; i++) {
        const bx = startBX + i * (stepW + 5);
        const active = i === sim.breathingStageIdx;
        ctx.fillStyle = active
          ? i < 3
            ? '#34d399'
            : '#fb923c'
          : '#1e293b';
        ctx.fillRect(bx, barY, stepW, 18);
        ctx.fillStyle = active ? '#020617' : '#94a3b8';
        ctx.font = 'bold 10px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.textAlign = 'center';
        ctx.fillText(labels[i], bx + stepW / 2, barY + 12);
      }
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.fillText(
        `Núcleo ${sim.m}³ (${sim.coreCells}) + Reservorio ${sim.reservoir343Cells} = 343 (7³) · Δ=${sim.currentTotalLoad - sim.initialTotalLoad}`,
        w / 2,
        barY + 36
      );
      ctx.textAlign = 'left';
      return;
    }

    // Modo fijo manual (m+2) x (m+2)
    const side = sim.outerSide;
    const gridPx = Math.min(w - 120, h - 120);
    const cellPx = Math.floor(gridPx / side);
    const totalPx = cellPx * side;
    const ox = Math.floor((w - totalPx) / 2);
    const oy = 38;

    ctx.fillStyle = '#94a3b8';
    ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `Corte 2D Fijo: Núcleo Par ${sim.m}×${sim.m} + Marco Impar ${sim.oddSide}×${sim.oddSide}`,
      w / 2,
      20
    );
    ctx.textAlign = 'left';

    for (let iy = 0; iy < side; iy++) {
      for (let ix = 0; ix < side; ix++) {
        const px = ox + ix * cellPx;
        const py = oy + (side - 1 - iy) * cellPx;
        const inCore = ix >= 1 && ix <= sim.m && iy >= 1 && iy <= sim.m;
        const inCapPlus = !inCore && ix >= 1 && iy >= 1;
        const inCapMinus = !inCore && ix <= sim.m && iy <= sim.m;

        if (inCore) {
          ctx.fillStyle = 'rgba(14, 116, 144, 0.72)';
          ctx.fillRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
          ctx.strokeStyle = 'rgba(34, 211, 238, 0.35)';
          ctx.strokeRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
        } else if (inCapPlus) {
          const active = sim.polarity === 1;
          ctx.fillStyle = active ? 'rgba(16, 185, 129, 0.52)' : 'rgba(30, 41, 59, 0.45)';
          ctx.fillRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
          ctx.strokeStyle = active ? 'rgba(52, 211, 153, 0.85)' : 'rgba(71, 85, 105, 0.4)';
          ctx.strokeRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
        } else if (inCapMinus) {
          const active = sim.polarity === -1;
          ctx.fillStyle = active ? 'rgba(249, 115, 22, 0.52)' : 'rgba(30, 41, 59, 0.45)';
          ctx.fillRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
          ctx.strokeStyle = active ? 'rgba(251, 146, 60, 0.85)' : 'rgba(71, 85, 105, 0.4)';
          ctx.strokeRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
        } else {
          ctx.fillStyle = 'rgba(139, 92, 246, 0.34)';
          ctx.fillRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
          ctx.strokeStyle = 'rgba(167, 139, 250, 0.65)';
          ctx.strokeRect(px + 1, py + 1, cellPx - 2, cellPx - 2);
        }
      }
    }

    if (sim.axisCount === 11 && sim.streams.length >= 2) {
      const minC = (8 - sim.m) / 2;
      const showA = vortexFilter === 'ALL' || vortexFilter === 'A';
      const showB = vortexFilter === 'ALL' || vortexFilter === 'B';
      if (showA) {
        const stA = sim.streams[0];
        const ixA = 1 + ((stA.vx ?? minC) - minC);
        const iyA = 1 + ((stA.vy ?? minC) - minC);
        const pxA = ox + (ixA + 0.5) * cellPx;
        const pyA = oy + (side - 1 - iyA + 0.5) * cellPx;
        ctx.fillStyle = '#22d3ee';
        ctx.beginPath();
        ctx.arc(pxA, pyA, Math.max(4, cellPx * 0.18), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
      if (showB) {
        const stB = sim.streams[1];
        const ixB = 1 + ((stB.vx ?? minC) - minC);
        const iyB = 1 + ((stB.vy ?? minC) - minC);
        const pxB = ox + (ixB + 0.5) * cellPx;
        const pyB = oy + (side - 1 - iyB + 0.5) * cellPx;
        ctx.fillStyle = '#fb7185';
        ctx.beginPath();
        ctx.arc(pxB, pyB, Math.max(4, cellPx * 0.18), 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 1.2;
        ctx.stroke();
      }
    }

    const barY = oy + totalPx + 24;
    ctx.fillStyle = '#cbd5e1';
    ctx.font = '11px ui-monospace, SFMono-Regular, Menlo, monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `Polo activo: ${sim.polarity === 1 ? 'Cap+ (Esmeralda)' : 'Cap- (Naranja)'} · Envolvente = ${sim.m}³ (${sim.coreCells}) + 2×${sim.oddCapCells} + ${sim.beltCells} cinturón`,
      w / 2,
      barY + 20
    );
    ctx.textAlign = 'left';
  }, [vortexFilter]);

  const drawTorus3D = useCallback(() => {
    const canvas = torus3dCanvasRef.current;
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

    const drawBoxWireframe = (r: number, stroke: string, dash: number[] = []) => {
      const pts = [
        [-r, -r, -r],
        [r, -r, -r],
        [r, r, -r],
        [-r, r, -r],
        [-r, -r, r],
        [r, -r, r],
        [r, r, r],
        [-r, r, r],
      ].map(([x, y, z]) => project3D(x, y, z, yawRad, pitchRad, cx, cy, scale));
      const edges = [
        [0, 1],
        [1, 2],
        [2, 3],
        [3, 0],
        [4, 5],
        [5, 6],
        [6, 7],
        [7, 4],
        [0, 4],
        [1, 5],
        [2, 6],
        [3, 7],
      ];
      ctx.save();
      if (dash.length > 0) ctx.setLineDash(dash);
      ctx.strokeStyle = stroke;
      ctx.lineWidth = 1;
      for (const [a, b] of edges) {
        ctx.beginPath();
        ctx.moveTo(pts[a].px, pts[a].py);
        ctx.lineTo(pts[b].px, pts[b].py);
        ctx.stroke();
      }
      ctx.restore();
    };

    const rLimit = 1;
    const isCounter28 = sim.axisCount === 11;

    if (isCounter28) {
      const showA = vortexFilter === 'ALL' || vortexFilter === 'A';
      const showB = vortexFilter === 'ALL' || vortexFilter === 'B';
      const showC = vortexFilter === 'ALL' || vortexFilter === 'C';
      const activeLayerR = sim.vortexMA / 8;

      // Cubos anidados fijos a 0° sobre la matriz [0..7]³: 2³, 4³, 6³ y 8³ (Espacio 7 = 7/8)
      drawBoxWireframe(1, 'rgba(148, 163, 184, 0.16)', [4, 4]);
      drawBoxWireframe(7 / 8, showC ? 'rgba(52, 211, 153, 0.30)' : 'rgba(52, 211, 153, 0.12)', [3, 3]);
      drawBoxWireframe(6 / 8, sim.vortexMA === 6 && (showA || showB) ? 'rgba(34, 211, 238, 0.52)' : 'rgba(148, 163, 184, 0.14)', [2, 3]);
      drawBoxWireframe(4 / 8, sim.vortexMA === 4 && (showA || showB) ? 'rgba(34, 211, 238, 0.58)' : 'rgba(148, 163, 184, 0.14)', [2, 3]);
      drawBoxWireframe(2 / 8, sim.vortexMA === 2 && (showA || showB) ? 'rgba(34, 211, 238, 0.72)' : 'rgba(148, 163, 184, 0.16)', []);
      if (showA || showB) {
        drawBoxWireframe(activeLayerR, 'rgba(34, 211, 238, 0.42)', []);
      }

      // Láminas planas cruzadas D+ (y = z) y D- (y = 7 - z) dentro de 8³ con SWAP en eje vacío central
      const rPlane = 7 / 8;
      const crossSlices: Array<{ zSign: 1 | -1; fill: string; stroke: string }> = [
        { zSign: 1, fill: 'rgba(16, 185, 129, 0.05)', stroke: 'rgba(52, 211, 153, 0.26)' },
        { zSign: -1, fill: 'rgba(192, 132, 252, 0.05)', stroke: 'rgba(232, 121, 249, 0.26)' },
      ];
      for (const sl of crossSlices) {
        const pts = [
          project3D(-rPlane, -rPlane, -sl.zSign * rPlane, yawRad, pitchRad, cx, cy, scale),
          project3D(rPlane, -rPlane, -sl.zSign * rPlane, yawRad, pitchRad, cx, cy, scale),
          project3D(rPlane, rPlane, sl.zSign * rPlane, yawRad, pitchRad, cx, cy, scale),
          project3D(-rPlane, rPlane, sl.zSign * rPlane, yawRad, pitchRad, cx, cy, scale),
        ];
        ctx.save();
        ctx.fillStyle = sl.fill;
        ctx.strokeStyle = sl.stroke;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pts[0].px, pts[0].py);
        for (let k = 1; k < 4; k++) ctx.lineTo(pts[k].px, pts[k].py);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // Guía poloidal de las 4 espiras de Flujo C (+Y, +Z, -Y, -Z) alrededor de la garganta [3..4]×[3..4]
      if (showC) {
        ctx.save();
        ctx.strokeStyle =
          vortexFilter === 'C' ? 'rgba(192, 132, 252, 0.45)' : 'rgba(192, 132, 252, 0.24)';
        ctx.lineWidth = 1.15;
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        for (let i = 0; i < VORTEX_PATH_C_68.length; i++) {
          const [vx, vy, vz] = VORTEX_PATH_C_68[i];
          const nPt = voxel8ToNorm3D(vx, vy, vz);
          const pr = project3D(nPt.x, nPt.y, nPt.z, yawRad, pitchRad, cx, cy, scale);
          if (i === 0) ctx.moveTo(pr.px, pr.py);
          else ctx.lineTo(pr.px, pr.py);
        }
        ctx.stroke();

        // Bocas de la garganta central [3..4]×[3..4] en x=1 y x=6
        for (const gx of [1, 6]) {
          const ring = (
            [
              [gx, 3, 3],
              [gx, 4, 3],
              [gx, 4, 4],
              [gx, 3, 4],
            ] as const
          ).map(([rx, ry, rz]) => {
            const np = voxel8ToNorm3D(rx, ry, rz);
            return project3D(np.x, np.y, np.z, yawRad, pitchRad, cx, cy, scale);
          });
          ctx.strokeStyle = 'rgba(103, 232, 249, 0.32)';
          ctx.lineWidth = 1;
          ctx.setLineDash([2, 3]);
          ctx.beginPath();
          ctx.moveTo(ring[0].px, ring[0].py);
          for (let k = 1; k < 4; k++) ctx.lineTo(ring[k].px, ring[k].py);
          ctx.closePath();
          ctx.stroke();
        }
        ctx.restore();
      }

      // Eje vacío central (y=0, z=0) donde D+ y D- ejecutan SWAP Int16 en F6 (t=54→55)
      const axL = project3D(-rPlane, 0, 0, yawRad, pitchRad, cx, cy, scale);
      const axR = project3D(rPlane, 0, 0, yawRad, pitchRad, cx, cy, scale);
      ctx.save();
      ctx.strokeStyle =
        sim.celda0VelocityZero || sim.last432SwapFired
          ? '#fde047'
          : 'rgba(103, 232, 249, 0.62)';
      ctx.lineWidth = sim.celda0VelocityZero || sim.last432SwapFired ? 2.4 : 1.3;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(axL.px, axL.py);
      ctx.lineTo(axR.px, axR.py);
      ctx.stroke();
      ctx.restore();

      const lbl = project3D(0, 1.1, 0, yawRad, pitchRad, cx, cy, scale);
      ctx.fillStyle = sim.celda0VelocityZero ? '#fde047' : '#e2e8f0';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        sim.breathingMode
          ? `Matriz 8³ fija (0°) · Capa ${Math.round(sim.vortexMA)}³ · Ciclo ${sim.vortexCycle67Tick}/67 · Saltos>1=${sim.vortexJumpsGt1Count} · ${sim.capa7PhaseName}`
          : `Matriz 8³ fija (0°) · Capa fija ${sim.m}³ · Envolvente (${sim.outerSide})³ · Saltos>1=${sim.vortexJumpsGt1Count}`,
        lbl.px,
        lbl.py
      );
      ctx.textAlign = 'left';
    } else if (sim.axisCount === 1 && sim.breathingMode) {
      drawBoxWireframe(1, 'rgba(148, 163, 184, 0.28)', [4, 4]);
      drawBoxWireframe(7 / 8, 'rgba(52, 211, 153, 0.35)', [3, 3]);
      drawBoxWireframe(6 / 8, sim.vortexMA === 6 ? 'rgba(34, 211, 238, 0.72)' : 'rgba(148, 163, 184, 0.22)', [2, 3]);
      drawBoxWireframe(4 / 8, sim.vortexMA === 4 ? 'rgba(34, 211, 238, 0.72)' : 'rgba(148, 163, 184, 0.22)', [2, 3]);
      drawBoxWireframe(2 / 8, sim.vortexMA === 2 ? 'rgba(34, 211, 238, 0.85)' : 'rgba(250, 204, 21, 0.28)', []);
      drawBoxWireframe(sim.vortexMA / 8, 'rgba(34, 211, 238, 0.65)', []);
      const lbl1 = project3D(0, 1.1, 0, yawRad, pitchRad, cx, cy, scale);
      ctx.fillStyle = sim.celda0VelocityZero ? '#fde047' : '#e2e8f0';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `Lectura B Discreta 8³ (0°) · Capa ${Math.round(sim.vortexMA)}³ · Paso ${sim.vortexCycle67Tick}/67`,
        lbl1.px,
        lbl1.py
      );
      ctx.textAlign = 'left';
    } else {
      const rOdd = sim.breathingMode ? (sim.m + 1) / 7 : 1;
      const rCore = sim.breathingMode ? sim.m / 7 : sim.m / (sim.m + 2);

      // Límite cristalino 7³ (343) + Muro impar (m+1)³ + Núcleo Par m³
      drawBoxWireframe(rLimit, 'rgba(250, 204, 21, 0.20)', [4, 4]);
      if (sim.breathingMode && rOdd < 0.99) {
        drawBoxWireframe(rOdd, 'rgba(148, 163, 184, 0.34)', [2, 2]);
      }
      drawBoxWireframe(rCore, 'rgba(34, 211, 238, 0.60)');

      // Capuchón impar asimétrico activo (3 caras al vértice p * rOdd)
      const p = sim.polarity;
      const bound = p * rOdd;
      const opp = -p * rCore;
      const capColor = p === 1 ? 'rgba(52, 211, 153, 0.13)' : 'rgba(251, 146, 60, 0.13)';
      const capStroke = p === 1 ? 'rgba(52, 211, 153, 0.45)' : 'rgba(251, 146, 60, 0.45)';
      const capQuads: Array<Array<[number, number, number]>> = [
        [
          [bound, opp, opp],
          [bound, bound, opp],
          [bound, bound, bound],
          [bound, opp, bound],
        ],
        [
          [opp, bound, opp],
          [bound, bound, opp],
          [bound, bound, bound],
          [opp, bound, bound],
        ],
        [
          [opp, opp, bound],
          [bound, opp, bound],
          [bound, bound, bound],
          [opp, bound, bound],
        ],
      ];
      for (const q of capQuads) {
        const pts = q.map(([x, y, z]) => project3D(x, y, z, yawRad, pitchRad, cx, cy, scale));
        ctx.fillStyle = capColor;
        ctx.strokeStyle = capStroke;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(pts[0].px, pts[0].py);
        for (let k = 1; k < 4; k++) ctx.lineTo(pts[k].px, pts[k].py);
        ctx.closePath();
        ctx.fill();
        ctx.stroke();
      }

      // Dibujar ejes diagonales activos
      const diagSigns: readonly [number, number, number][] =
        sim.axisCount === 1
          ? [[1, 1, 1]]
          : sim.axisCount === 2
          ? [
              [1, 1, 1],
              [-1, 1, 1],
            ]
          : [
              [1, 1, 1],
              [-1, 1, 1],
              [1, -1, 1],
              [-1, -1, 1],
            ];
      ctx.save();
      ctx.setLineDash([3, 4]);
      ctx.strokeStyle = 'rgba(250, 204, 21, 0.28)';
      ctx.lineWidth = 1;
      for (const [sx, sy, sz] of diagSigns) {
        const a = project3D(sx * rOdd, sy * rOdd, sz * rOdd, yawRad, pitchRad, cx, cy, scale);
        const b = project3D(-sx * rOdd, -sy * rOdd, -sz * rOdd, yawRad, pitchRad, cx, cy, scale);
        ctx.beginPath();
        ctx.moveTo(a.px, a.py);
        ctx.lineTo(b.px, b.py);
        ctx.stroke();
      }
      ctx.restore();

      // En modo 1 Hilo (Lectura B), trazar la ruta única cerrada de 8 aristas (X-Y-X-Z-X-Y-X-Z)
      if (sim.axisCount === 1) {
        const rShell = sim.breathingMode ? (sim.m + 0.5) / 7 : (sim.m + 0.5) / (sim.m + 2);
        ctx.save();
        for (let i = 0; i < LECTURA_B_N8_STEPS.length; i++) {
          const edge = LECTURA_B_N8_STEPS[i];
          const a = project3D(
            p * rShell * edge.from[0],
            p * rShell * edge.from[1],
            p * rShell * edge.from[2],
            yawRad,
            pitchRad,
            cx,
            cy,
            scale
          );
          const b = project3D(
            p * rShell * edge.to[0],
            p * rShell * edge.to[1],
            p * rShell * edge.to[2],
            yawRad,
            pitchRad,
            cx,
            cy,
            scale
          );
          const visited = i <= sim.lecturaBStepIdx;
          ctx.strokeStyle = visited
            ? i === 3 || i === 7
              ? 'rgba(250, 204, 21, 0.72)'
              : 'rgba(34, 211, 238, 0.55)'
            : 'rgba(148, 163, 184, 0.22)';
          ctx.lineWidth = visited ? 2.0 : 1.0;
          ctx.setLineDash(visited ? [] : [3, 3]);
          ctx.beginPath();
          ctx.moveTo(a.px, a.py);
          ctx.lineTo(b.px, b.py);
          ctx.stroke();
        }
        ctx.restore();
      }

      const labelAnchor = project3D(p * rOdd * 1.12, p * rOdd * 1.12, p * rOdd * 1.12, yawRad, pitchRad, cx, cy, scale);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 11px ui-monospace, SFMono-Regular, Menlo, monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        sim.breathingMode ? `Núcleo ${sim.m}³ / Muro ${sim.oddSide}³` : p === 1 ? 'ÁPICE +' : 'ÁPICE -',
        labelAnchor.px,
        labelAnchor.py
      );
      ctx.textAlign = 'left';
    }

    // Dibujar corrientes activas (1 eje = 3 lóbulos, 2 ejes = 6 lóbulos, 4 ejes = 4 diagonales desfasadas 1/4)
    const palette: readonly string[] =
      sim.axisCount === 11
        ? ['34,211,238', '244,63,94', '192,132,252']
        : ['34,211,238', '52,211,153', '251,146,60', '217,70,239', '56,189,248', '250,204,21'];
    for (let idx = 0; idx < sim.streams.length; idx++) {
      if (isCounter28) {
        if (idx === 0 && vortexFilter !== 'ALL' && vortexFilter !== 'A') continue;
        if (idx === 1 && vortexFilter !== 'ALL' && vortexFilter !== 'B') continue;
        if (idx === 2 && vortexFilter !== 'ALL' && vortexFilter !== 'C') continue;
      }
      const st = sim.streams[idx];
      const rgb = palette[idx % palette.length];
      const tr = st.trail;
      for (let i = 1; i < tr.length; i++) {
        const a = tr[i - 1];
        const b = tr[i];
        if (sim.axisCount !== 11 && !(sim.axisCount === 1 && sim.breathingMode)) {
          if (a.polarity !== b.polarity) continue;
          if (a.stageIdx !== b.stageIdx) continue;
        }
        const hasVoxelCoords =
          a.vx !== undefined &&
          a.vy !== undefined &&
          a.vz !== undefined &&
          b.vx !== undefined &&
          b.vy !== undefined &&
          b.vz !== undefined;
        const manhattan = hasVoxelCoords
          ? Math.abs(b.vx! - a.vx!) + Math.abs(b.vy! - a.vy!) + Math.abs(b.vz! - a.vz!)
          : 0;
        const isJump = hasVoxelCoords ? manhattan > 1 : false;
        const pa = project3D(a.x, a.y, a.z, yawRad, pitchRad, cx, cy, scale);
        const pb = project3D(b.x, b.y, b.z, yawRad, pitchRad, cx, cy, scale);
        const alpha = i / tr.length;
        ctx.save();
        if (isJump) {
          ctx.setLineDash([4, 4]);
          ctx.strokeStyle = 'rgba(251, 113, 133, 0.85)';
          ctx.lineWidth = 1.6;
        } else {
          ctx.strokeStyle = b.inSpine
            ? `rgba(250, 204, 21, ${(0.45 + alpha * 0.55).toFixed(2)})`
            : `rgba(${rgb}, ${(0.28 + alpha * 0.72).toFixed(2)})`;
          ctx.lineWidth = b.inSpine ? 3.2 : isCounter28 && idx === 2 ? 2.7 : 2.2;
        }
        ctx.beginPath();
        ctx.moveTo(pa.px, pa.py);
        ctx.lineTo(pb.px, pb.py);
        ctx.stroke();

        // Pulso vivo en cada SWAP real del contenedor 432B (F6 55->56)
        if (!isJump && b.swapPulsed && isCounter28) {
          ctx.fillStyle = `rgba(253, 224, 71, ${(0.35 + alpha * 0.65).toFixed(2)})`;
          ctx.beginPath();
          ctx.arc(pb.px, pb.py, idx === 2 ? 3.1 : 2.4, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.restore();
      }
      const ph = project3D(st.x, st.y, st.z, yawRad, pitchRad, cx, cy, scale);
      const prev = tr.length >= 2 ? tr[tr.length - 2] : tr[0];
      const pp = project3D(prev.x, prev.y, prev.z, yawRad, pitchRad, cx, cy, scale);
      const tangentAngle = Math.atan2(ph.py - pp.py, ph.px - pp.px);

      ctx.save();
      ctx.translate(ph.px, ph.py);
      ctx.rotate(tangentAngle);
      ctx.fillStyle = st.inSpine ? '#fde047' : `rgb(${rgb})`;
      ctx.beginPath();
      ctx.ellipse(0, 0, st.inSpine ? 7.4 : 6.6, st.inSpine ? 3.3 : 3.1, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.restore();
    }
  }, [yawDeg, pitchDeg, vortexFilter]);

  useEffect(() => {
    drawCrossSection2D();
    drawTorus3D();
  }, [renderVersion, drawCrossSection2D, drawTorus3D]);

  useEffect(() => {
    if (!isRunning) return;
    let rafId = 0;
    let lastTime = performance.now();
    let accum = 0;
    const stepIntervalMs = 1000 / Math.max(1, ticksPerSec);
    const tick = (now: number) => {
      const dt = Math.min(100, Math.max(0, now - lastTime));
      lastTime = now;
      accum += dt;
      let stepped = 0;
      while (accum >= stepIntervalMs && stepped < 4) {
        stepTorusOddCapState(simRef.current, 1);
        accum -= stepIntervalMs;
        stepped++;
      }
      if (stepped > 0) {
        drawCrossSection2D();
        drawTorus3D();
        setRenderVersion((v) => (v + 1) % 1_000_000);
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [isRunning, ticksPerSec, drawCrossSection2D, drawTorus3D]);

  const sim = simRef.current;
  const massDelta = sim.currentTotalLoad - sim.initialTotalLoad;
  const streamSumText = sim.streams.map((s) => s.loadQ).join('+');
  const activeN8 = LECTURA_B_N8_STEPS[sim.lecturaBStepIdx] ?? LECTURA_B_N8_STEPS[0];
  const activeBinContainer = evalBinaryContainerIsomorphism(sim.containerStepK);

  return (
    <div className="space-y-4">
      {/* Cabecera */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <span>Prototipo Experimental · Kepler T²/R³ = 9/8 · Estátor F7 &#123;3,6,9&#125; · Respiro 54→55→56</span>
            <span aria-hidden="true">·</span>
            <span>Núcleo {sim.m}³ ({sim.coreCells})</span>
            <span aria-hidden="true">·</span>
            <span>
              {sim.axisCount === 11
                ? 'Vórtice Discreto 2³(T=3) ↔ 8³(T=24) · Ciclo 1008 / 4032'
                : sim.axisCount === 4
                ? '4 Ejes · 6 Pirámides'
                : sim.axisCount === 2
                ? '2 Ejes Cruzados'
                : '1 Hilo · Lectura B (sin levantar lápiz)'}
            </span>
          </div>
          <h2 className="text-base sm:text-lg font-bold text-white flex items-center gap-2">
            <Orbit className="w-4 h-4 text-cyan-400 shrink-0" />
            <span>Toroide Dipolar: Vórtice 2↔8 · Escala 3/7 & 6/7 · Reloj 1008/4032</span>
          </h2>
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
              handleStep((sim.axisCount === 11 || sim.axisCount === 1) && sim.breathingMode ? 67 : sim.torusPeriodTicks);
            }}
            className="px-3 py-1.5 rounded-lg bg-emerald-400 hover:bg-emerald-300 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>+{(sim.axisCount === 11 || sim.axisCount === 1) && sim.breathingMode ? '67 (Ciclo 68t)' : `${sim.torusPeriodTicks} (Etapa)`}</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setIsRunning(false);
              handleStep(sim.axisCount === 11 && sim.breathingMode ? 1008 : sim.breathingMode ? 120 : sim.pendulumFullPeriodTicks);
            }}
            className="px-3 py-1.5 rounded-lg bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <FastForward className="w-3.5 h-3.5" />
            <span>
              {sim.axisCount === 11 && sim.breathingMode
                ? '+1008 (2×504)'
                : sim.breathingMode
                ? '+120 (Respiración)'
                : `+${sim.pendulumFullPeriodTicks} (Vaivén)`}
            </span>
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

      {/* 4 KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3">
        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            Reparto sin Choques ({sim.streams.length} flujos)
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-xl font-bold text-cyan-300 truncate">
              {streamSumText} = {sim.totalChargeQ}
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-emerald-400 truncate">
            {sim.axisCount === 11
              ? 'A/B(16t) · C(24t/3t) · Ciclo 1008t / 4032t'
              : `Espina ${sim.spineSteps}t : Exterior ${sim.lobeOuterSteps}t (1 : 3)`}
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            {sim.axisCount === 11 && sim.breathingMode
              ? 'Kepler T²/R³ = 9/8 · Estátor F7 {3,6,9}'
              : sim.breathingMode
              ? 'Reservorio Límite 7³ (343)'
              : 'Partición Par / Impar / Cinturón'}
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-xl font-bold text-white">
              {sim.axisCount === 11 && sim.breathingMode
                ? `${sim.coreCells} + ${sim.reservoir343Cells} + P₇=${sim.capa7PressureLoad}`
                : sim.breathingMode
                ? `${sim.coreCells} + ${sim.reservoir343Cells} = 343`
                : `${sim.coreCells} / ${sim.oddCapCells} / ${sim.beltCells}`}
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums truncate">
            {sim.axisCount === 11 && sim.breathingMode
              ? `A=${Math.round(sim.vortexMA)}³(T=${Math.round(sim.vortexMA) === 2 ? 3 : 24}) · B=${Math.round(sim.vortexMB)}³(T=${Math.round(sim.vortexMB) === 2 ? 3 : 24}) · F7=${sim.f7GuardBytesZero ? '0x00' : 'ERR'}`
              : `Muro actual: ${sim.oddSide}³ (${sim.oddSide ** 3}) · Margen ${sim.oddCapCells}`}
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            {sim.axisCount === 11 ? 'Conmutadores 3/7 · 6/7 & Respiro F6' : 'Polaridad / Inversión en 7³'}
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-xl font-bold text-amber-300 truncate">
              {sim.axisCount === 11
                ? sim.celda0VelocityZero
                  ? 'F6 Estado 55 (v=0)'
                  : sim.activeSwitchMode === 'DESBORDE_6_7'
                  ? 'Desborde 6/7 · 15/8'
                  : sim.activeSwitchMode === 'SOSTEN_3_7'
                  ? 'El Sostén 3/7 (10/7)'
                  : `Rotor ${sim.vortexStation142857} (${sim.rotorMirrorPair})`
                : sim.polarity === 1
                ? 'Expande (+1)'
                : 'Contrae (-1)'}
            </span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums truncate">
            {sim.axisCount === 11
              ? `Garganta ${sim.vortexWaistFloatEighths}/8 · Nivel ${sim.verticalStaffLevel}/9 · Est.${sim.transitStateCode}`
              : `Inversiones: ${sim.pendulumSwingsCount} · Cristalización 6³/6 = 36`}
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 min-w-0">
          <div className="text-[11px] font-mono text-slate-400 uppercase tracking-wider truncate">
            Conservación & Ciclo 1008 / 4032
          </div>
          <div className="mt-1 flex items-baseline gap-2 font-mono tabular-nums">
            <span className="text-xl font-bold text-emerald-400">Δ = {massDelta}</span>
          </div>
          <div className="mt-1 text-xs font-mono text-slate-300 tabular-nums truncate">
            {sim.axisCount === 11
              ? `1008: ${sim.masterCycle1008Tick}/1008 · 4032: ${sim.masterCycle4032Tick}/4032`
              : `Carga viva: ${sim.currentTotalLoad.toLocaleString()} · Tick ${sim.tickCount}`}
          </div>
        </div>
      </div>

      {/* Controles de Respiración Natural 2->4->6->7, Diagonales y Velocidad */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-400">Crecimiento:</span>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => handleReset(2, totalQ, true, axisCount, true)}
              className={`px-2.5 py-1 rounded cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                breathingMode
                  ? 'bg-emerald-400 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              Auto 2³→4³→6³⇄7³
            </button>
            {EVEN_CORES.map((mVal) => (
              <button
                key={mVal}
                type="button"
                onClick={() => handleReset(mVal, totalQ, pendulumEnabled, axisCount, false)}
                className={`px-2 py-1 rounded tabular-nums cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  !breathingMode && coreM === mVal
                    ? 'bg-cyan-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {mVal}³ fija
              </button>
            ))}
          </div>

          <span className="text-slate-400 ml-1">Recorrido:</span>
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            {(
              [
                { n: 11, label: 'Vórtice 2→8 vs 8→2' },
                { n: 1, label: '1 Hilo · Lectura B' },
                { n: 2, label: '2 Ejes X (6 Lóbulos)' },
                { n: 4, label: '4 Ejes · 6 Pirámides' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.n}
                type="button"
                onClick={() => handleReset(coreM, totalQ, pendulumEnabled, opt.n, breathingMode)}
                className={`px-2.5 py-1 rounded cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  axisCount === opt.n
                    ? 'bg-amber-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-slate-300">
          <label className="flex items-center gap-2">
            <span className="tabular-nums whitespace-nowrap">Carga Q: {totalQ}</span>
            <input
              type="range"
              min={12}
              max={36}
              step={12}
              value={totalQ}
              onChange={(e) =>
                handleReset(coreM, Number(e.target.value), pendulumEnabled, axisCount, breathingMode)
              }
              className="w-20 accent-cyan-400 cursor-pointer"
            />
          </label>
          <span className="text-slate-400">Vel:</span>
          <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            {[
              { tps: 2, label: '0.1×' },
              { tps: 6, label: '0.25×' },
              { tps: 14, label: '0.5×' },
              { tps: 30, label: '1×' },
              { tps: 60, label: '2×' },
            ].map((sp) => (
              <button
                key={sp.tps}
                type="button"
                onClick={() => setTicksPerSec(sp.tps)}
                className={`px-2 py-1 rounded tabular-nums cursor-pointer transition-colors ${
                  ticksPerSec === sp.tps
                    ? 'bg-cyan-400 text-slate-950 font-bold'
                    : 'text-slate-300 hover:text-white'
                }`}
              >
                {sp.label}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Selector 1-a-1 de Hilos del Vórtice y Diagnóstico de Saltos / Rotaciones */}
      {sim.axisCount === 11 && sim.streams.length >= 3 && (
        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-3.5 space-y-3 text-xs font-mono">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-slate-400">Inspección 1×1:</span>
              {(
                [
                  { id: 'ALL', label: 'Todos (A + B + C)', activeCls: 'bg-white text-slate-950 font-bold' },
                  { id: 'A', label: 'Solo Hilo A (Cian)', activeCls: 'bg-cyan-400 text-slate-950 font-bold' },
                  { id: 'B', label: 'Solo Hilo B (Rosa)', activeCls: 'bg-rose-400 text-slate-950 font-bold' },
                  { id: 'C', label: 'Solo Flujo C (Toroide 4 Espiras)', activeCls: 'bg-purple-400 text-slate-950 font-bold' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVortexFilter(opt.id)}
                  className={`px-2.5 py-1 rounded cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    vortexFilter === opt.id
                      ? opt.activeCls
                      : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-emerald-300 tabular-nums">
              432B (XY={sim.xyLoad432B} · Z={sim.zLoad432B} · F6={sim.f6TransitLoad432B} · C9={sim.clockC9Mod7}/7) · SWAPs={sim.molecule432SwapsCount} ({sim.last432GateMode}) · Saltos&gt;1={sim.vortexJumpsGt1Count} · Δ_432B={sim.currentLoad432B - sim.initialLoad432B} · F7={sim.f7Guard432Zero ? '0x00' : 'ERR'}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-2.5 tabular-nums">
            {([0, 1, 2] as const).map((idx) => {
              const st = sim.streams[idx];
              const tr = st.trail;
              const prevPt = tr.length >= 2 ? tr[tr.length - 2] : null;
              const manStep =
                prevPt &&
                prevPt.vx !== undefined &&
                prevPt.vy !== undefined &&
                prevPt.vz !== undefined &&
                st.vx !== undefined &&
                st.vy !== undefined &&
                st.vz !== undefined
                  ? Math.abs(st.vx - prevPt.vx) +
                    Math.abs(st.vy - prevPt.vy) +
                    Math.abs(st.vz - prevPt.vz)
                  : 0;
              const isJump = manStep > 1;
              const vx = st.vx ?? 0;
              const vy = st.vy ?? 0;
              const vz = st.vz ?? 0;
              const cellIdx = ((vz & 7) << 6) | ((vy & 7) << 3) | (vx & 7);
              const metaInfo = `Capa=${Math.round(sim.vortexMA)}³ · idx=${cellIdx} (off=${cellIdx * 9}B) · paso ${sim.vortexCycle67Tick}/67`;
              const filterMatches =
                vortexFilter === 'ALL' ||
                (idx === 0 && vortexFilter === 'A') ||
                (idx === 1 && vortexFilter === 'B') ||
                (idx === 2 && vortexFilter === 'C');

              return (
                <div
                  key={st.id}
                  className={`rounded-lg border p-2.5 space-y-1 transition-opacity ${
                    filterMatches
                      ? isJump
                        ? 'bg-rose-950/30 border-rose-500/70'
                        : 'bg-slate-900/70 border-slate-700'
                      : 'bg-slate-950/40 border-slate-800/50 opacity-45'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-bold text-white truncate">{st.label}</span>
                    <span
                      className={`text-[11px] font-bold ${
                        isJump ? 'text-rose-300' : 'text-emerald-400'
                      }`}
                    >
                      |Δ|={manStep} {isJump ? 'SALTO' : sim.celda0VelocityZero ? 'v=0 F6' : 'OK'}
                    </span>
                  </div>
                  <div className="text-[11px] text-slate-300 truncate">
                    celda=({vx},{vy},{vz}) · cubo=0° · swaps={sim.f6SwapsCount}
                  </div>
                  <div className="text-[11px] text-slate-400 truncate">{metaInfo}</div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Doble visor */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-6 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between gap-2 text-xs font-mono">
            <span className="font-semibold text-white truncate">
              1. Escalera Par/Impar dentro de Límite 7³ (343)
            </span>
            <span className="text-emerald-400 tabular-nums shrink-0">
              6 etapas · 120 ticks
            </span>
          </div>
          <canvas
            ref={sliceCanvasRef}
            width={560}
            height={380}
            className="w-full h-auto rounded-lg border border-slate-800 bg-[#07090e]"
          />
          <p className="text-[11px] font-mono text-slate-400">
            Al chocar contra su muro impar (3³, 5³, 7³), el núcleo par crece 2³ → 4³ → 6³ hasta el
            límite 7³ (343) donde invierte y contrae 6³ → 4³ → 2³ conservando 343 celdas totales.
          </p>
        </div>

        <div className="lg:col-span-6 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col justify-between space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <span className="font-semibold text-white truncate">
              2. Toroide 3D ({sim.axisCount === 11 ? 'Vórtice 2→8 vs 8→2' : `${sim.axisCount} Ejes`})
            </span>
            <div className="flex flex-wrap items-center gap-2 text-slate-300">
              <button
                type="button"
                onClick={() => {
                  setYawDeg(-34);
                  setPitchDeg(22);
                }}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-purple-300 text-[10px] font-mono cursor-pointer transition-colors"
                title="Perspectiva isométrica 3/4 de las 4 espiras poloidales alrededor de la garganta [3..4]²"
              >
                Toroide 3/4 (-34°/22°)
              </button>
              <button
                type="button"
                onClick={() => {
                  setYawDeg(102);
                  setPitchDeg(-75);
                }}
                className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 text-[10px] font-mono cursor-pointer transition-colors"
                title="Enfoque frontal del vórtice en cara del cubo"
              >
                Vórtice (102°/-75°)
              </button>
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
            ref={torus3dCanvasRef}
            width={560}
            height={380}
            className="w-full h-auto rounded-lg border border-slate-800 bg-[#07090e]"
          />
          <p className="text-[11px] font-mono text-slate-400 tabular-nums">
            {sim.axisCount === 11
              ? `Matriz 8³ fija (0° · 512×9=4.608B): A/B en crecimiento cúbico 2³→4³→6³→8³ por vértice ancla + Flujo C en 4 espiras poloidales (garganta [3..4]² ↔ Espacio 7), SWAP D+/D- en F6 estado 55, max|Δ|=${auditReport.maxVortexManhattanStep}, saltos>1=${auditReport.vortexJumpsGt1Count}, Δ_buffer=${auditReport.voxelLoad8Delta}.`
              : sim.axisCount === 1
              ? sim.breathingMode
                ? `Lectura B discreta 8³ (0°): celda=(${sim.streams[0]?.vx ?? 3},${sim.streams[0]?.vy ?? 3},${sim.streams[0]?.vz ?? 3}) · ciclo ${sim.vortexCycle67Tick}/67 · saltos>1=${sim.vortexJumpsGt1Count}.`
                : `Lectura B (1 trazo continuo): arista ${activeN8.n}/8 (${activeN8.axis}) · ID="${activeN8.decDigits}" · 8 aristas únicas sin repetir.`
              : `Las 4 diagonales desfasadas 1/4 de ciclo cruzan el centro (0,0,0) de una en una (distancia mín. ${auditReport.min4DiagDistance.toFixed(3)}) definiendo 6 pirámides.`}
          </p>
        </div>
      </div>

      {/* Telemetría posicional: Lectura B (n/8) e Isomorfismo Contenedor 101 / 1001 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 text-xs font-mono">
        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white">
              Lectura B · Mapa Posicional n/8 (Longitudes 3, 2, 3, 1, 3, 2, 3)
            </span>
            <span className="text-cyan-300 tabular-nums">Paso {activeN8.n}/8 · {activeN8.role}</span>
          </div>
          <div className="grid grid-cols-4 sm:grid-cols-8 gap-1.5 tabular-nums">
            {LECTURA_B_N8_STEPS.map((st, idx) => {
              const isCurr = (sim.axisCount === 1 || sim.axisCount === 11) && idx === sim.lecturaBStepIdx;
              return (
                <div
                  key={st.n}
                  className={`rounded-lg px-2 py-1.5 border text-center ${
                    isCurr
                      ? 'bg-cyan-500/20 border-cyan-400 text-white font-bold'
                      : 'bg-slate-900/70 border-slate-800 text-slate-400'
                  }`}
                >
                  <div>{st.n}/8 ({st.axis})</div>
                  <div className="text-[10px] text-amber-300">"{st.decDigits}" · L{st.decLen}</div>
                </div>
              );
            })}
          </div>
          <div className="text-[10px] text-slate-400 tabular-nums pt-1">
            Muros llenos (cristalizados, 0 vacío interior):{' '}
            {CLOSED_CRYSTAL_BINARIES.map((c) => `${c.bits}₂=${c.dec}`).join(' · ')}
          </div>
        </div>

        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-white">
              Contenedor Binario Isomórfico (101₂ · 1001₂ bit a bit)
            </span>
            <span className="text-emerald-400 tabular-nums">k = {activeBinContainer.k}</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 tabular-nums">
            <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2">
              <div className="text-slate-400 text-[10px]">k / 101 (Base 10)</div>
              <div className="text-cyan-300 font-bold">{activeBinContainer.div101Period4}</div>
              <div className="text-[10px] text-slate-300">
                {activeBinContainer.div101Left2} | {activeBinContainer.div101Right2} · Σ={activeBinContainer.div101Sum}
              </div>
            </div>
            <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2">
              <div className="text-slate-400 text-[10px]">k / 1001 (Base 10)</div>
              <div className="text-emerald-300 font-bold">{activeBinContainer.div1001Period6}</div>
              <div className="text-[10px] text-slate-300">
                {activeBinContainer.div1001Left3} | {activeBinContainer.div1001Right3} · Σ={activeBinContainer.div1001Sum}
              </div>
            </div>
            <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-2">
              <div className="text-slate-400 text-[10px]">k / 1001₂ (Base 2)</div>
              <div className="text-amber-300 font-bold">
                {activeBinContainer.bin1001Left3} | {activeBinContainer.bin1001Right3}
              </div>
              <div className="text-[10px] text-slate-300">
                3 unos + 3 ceros · bit a bit
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tabla de auditoría T_TORUS_CAP */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex items-center justify-between text-xs font-mono">
          <span className="font-semibold text-white flex items-center gap-1.5">
            <ShieldAlert className="w-4 h-4 text-cyan-400" />
            <span>Auditoría T_TORUS_CAP · Respiración 2³→4³→6³⇄7³ y 4 Diagonales</span>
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
                <td className="py-1.5 pr-3 font-semibold text-white">T_TC1 · Partición Disjunta</td>
                <td className="py-1.5 pr-3">
                  {auditReport.coreCells} + 2×{auditReport.oddCapCells} + {auditReport.beltCells} ={' '}
                  {auditReport.totalWrapperCells} ({auditReport.partitionOverlapErrors} solapes)
                </td>
                <td className="py-1.5 pr-3">0 solapes en ({auditReport.outerSide})³ completo</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.partitionOverlapErrors === 0 ? 'PASS' : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_TC2 · Relación 1 : 3 y Carga</td>
                <td className="py-1.5 pr-3">
                  Espina={auditReport.spineSteps}t · Lóbulos={auditReport.lobeOuterSteps}t · ΔQ=
                  {auditReport.lobeLoadSumDelta}
                </td>
                <td className="py-1.5 pr-3">Razón 1:3 exacta · ΔQ == 0 en vértice</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.lobeOuterSteps === 3 * auditReport.spineSteps &&
                  auditReport.lobeLoadSumDelta === 0
                    ? 'PASS'
                    : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_TC3 · Vaivén Pendular</td>
                <td className="py-1.5 pr-3">
                  Δ_masa={auditReport.massDeltaFullPeriod} · Σ_momento=
                  {auditReport.centroidMomentSumFullPeriod} en {auditReport.pendulumFullPeriodTicks}t
                </td>
                <td className="py-1.5 pr-3">Conservación Δ == 0 y centro promedio en (0,0,0)</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.massDeltaFullPeriod === 0 &&
                  auditReport.centroidMomentSumFullPeriod === 0
                    ? 'PASS'
                    : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_TC4 · 4 Diagonales Desfasadas</td>
                <td className="py-1.5 pr-3">
                  Dist. mín. 4 ejes = {auditReport.min4DiagDistance.toFixed(3)} · 3 lóbulos ={' '}
                  {auditReport.minInterLobeDistance.toFixed(3)}
                </td>
                <td className="py-1.5 pr-3">0 choques en centro (0,0,0) en todo el ciclo</td>
                <td className="py-1.5 text-cyan-300 font-bold">
                  {auditReport.min4DiagDistance > 0.15 && auditReport.minInterLobeDistance > 0.25
                    ? 'PASS'
                    : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_TC5 · Respiración 120t (7³)</td>
                <td className="py-1.5 pr-3">
                  Δ_ciclo120 = {auditReport.breathingCycle120TicksDelta} · Retorno exacto a 2³ (+):{' '}
                  {auditReport.breathingReturnedToStart ? 'SÍ' : 'NO'}
                </td>
                <td className="py-1.5 pr-3">Ciclo 2→4→6⇄7³→6→4→2 (12+20+28+28+20+12 = 120t)</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.breathingCycle120TicksDelta === 0 && auditReport.breathingReturnedToStart
                    ? 'PASS'
                    : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_TC6 · Lectura B & Contenedor 101/1001</td>
                <td className="py-1.5 pr-3">
                  Aristas={auditReport.lecturaBUniqueEdges}/8 · Repetidas={auditReport.lecturaBRepeatedEdges} · Σ101=18 ({auditReport.container101Sum18Ok ? 'OK' : 'ERR'}) · Σ1001=27 ({auditReport.container1001Sum27Ok ? 'OK' : 'ERR'})
                </td>
                <td className="py-1.5 pr-3">1 hilo continuo sin repetir arista + invariantes 18 y 27</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.lecturaBUniqueEdges === 8 &&
                  auditReport.lecturaBRepeatedEdges === 0 &&
                  auditReport.container101Sum18Ok &&
                  auditReport.container1001Sum27Ok
                    ? 'PASS'
                    : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_TC7 · Matriz 8³ (0°) + Vértice Ancla (68t)</td>
                <td className="py-1.5 pr-3">
                  max|Δ|={auditReport.maxVortexManhattanStep} · Saltos&gt;1={auditReport.vortexJumpsGt1Count} · Δ_buffer={auditReport.voxelLoad8Delta} · Cierre (3,3,3)={auditReport.vortexClosedAt333Ok ? 'OK' : 'ERR'}
                </td>
                <td className="py-1.5 pr-3">max|Δ| ≤ 1 · 0 saltos · Δ_buffer == 0 · cierre exacto t=67</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.maxVortexManhattanStep <= 1 &&
                  auditReport.vortexJumpsGt1Count === 0 &&
                  auditReport.voxelLoad8Delta === 0 &&
                  auditReport.vortexClosedAt333Ok &&
                  auditReport.kepler9Over8ExactOk &&
                  auditReport.cycle1008ReturnedExactOk
                    ? 'PASS'
                    : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_TC8 · Estátor F7 &#123;3,6,9&#125; + SWAP D+/D− + 54→55→56</td>
                <td className="py-1.5 pr-3">
                  F7=0x00 ({auditReport.statorF7ZeroAll1008Ok ? 'OK' : 'ERR'}) · 54→55(v=0)→56 ({auditReport.respiro545556ExactOk ? 'OK' : 'ERR'}) · SWAPs={auditReport.vortexF6SwapsCount} · 3/7 &amp; 6/7 ({auditReport.switches37And67TriggeredOk ? 'OK' : 'ERR'})
                </td>
                <td className="py-1.5 pr-3">Estátor &#123;3,6,9&#125; intacto · SWAP D+/D− en F6 · Δ == 0</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.statorF7ZeroAll1008Ok &&
                  auditReport.respiro545556ExactOk &&
                  auditReport.switches37And67TriggeredOk &&
                  auditReport.vortexF6SwapsCount > 0
                    ? 'PASS'
                    : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_TC9 · Empaquetado Canónico 108B→3D (4×108 = 432 B)</td>
                <td className="py-1.5 pr-3">
                  {auditReport.molecule432Bytes} B (54 XY + 36 Z + 18 Celda 0) · Δ_432B={auditReport.molecule432Delta} · F7=0x00 ({auditReport.molecule432F7ZeroAll1008Ok ? '100%' : 'ERR'}) · SWAPs={auditReport.molecule432SwapsCount}
                </td>
                <td className="py-1.5 pr-3">Δ == 0 en 432B · F7 == 0x00 (36B) en 100% · max|Δ_paso| ≤ 1</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.molecule432Delta === 0 &&
                  auditReport.molecule432F7ZeroAll1008Ok &&
                  auditReport.molecule432Partition108Ok &&
                  auditReport.vortexJumpsGt1Count === 0
                    ? 'PASS'
                    : 'FAIL'}
                </td>
              </tr>
              <tr>
                <td className="py-1.5 pr-3 font-semibold text-white">T_TC10 · Gradiente de Presión 432B (792/396/198/198)</td>
                <td className="py-1.5 pr-3">
                  Equilibrio={auditReport.pressureGradient432BEqTicks}t · spread final={auditReport.pressureGradient432BFinalSpread} · F7=0x00 · Δ_432B=0
                </td>
                <td className="py-1.5 pr-3">Equilibrio por SWAP en F6 (spread ≤ 2) · F7 intacto (0x00)</td>
                <td className="py-1.5 text-emerald-400 font-bold">
                  {auditReport.pressureGradient432BOk ? 'PASS' : 'FAIL'}
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <div className="text-[11px] font-mono text-slate-400 pt-1">
          Nota: Las pruebas de fluido 3D (Poiseuille FCHC 20,000t y Toroide Cerrado vs Chaveta 3D 4,000t) están integradas interactivamente en la pestaña <span className="text-amber-300">1 Cubo (6 Caras · 4 Flujos)</span>.
        </div>
      </div>
    </div>
  );
};
