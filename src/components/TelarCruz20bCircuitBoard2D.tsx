/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Tablero 2D Sincronizado de 3 Paneles — Telar Toroidal v3 ("Final"):
 * - Panel 1: Vista "Placa de Circuito" (12 x 9 plano + flechas SWAP conservativas por tick).
 * - Panel 2: Osciloscopio de Regímenes (4 curvas: F4+F5, F6, F11, OUT + umbrales 36/54/60).
 * - Panel 3: Tira ADN de 20 LEDs (C5 U F6) + Balanza Ala Izq (C2,C4) vs Ala Der (C7,C8) y Ductos C3/C6.
 */

import React, { useMemo, useState } from 'react';
import { Activity, Cpu, Scale, ShieldCheck } from 'lucide-react';
import {
  TELAR_ACTIVE_BYTES_BY_LEVEL,
  TELAR_CENTER_COL,
  TELAR_COLS,
  TELAR_DUCT_L_COL,
  TELAR_DUCT_R_COL,
  TELAR_NUCLEO_F6,
  TELAR_ROWS,
  TELAR_ROW_F11,
  TELAR_ROW_F6,
  TELAR_TECHO_F6,
  TELAR_UMBRAL_POLO,
  TELAR_UMBRAL_REPOSO,
  Telar432GridState,
  TelarCruzLedStatus,
  TelarOscilloscopeSample,
  TelarSwapArrow,
  TelarSwapArrowKind,
  computeTelarCruz20bBytes,
  computeTelarDuctsResidual,
  computeTelarWingBalance,
  isTelarCellActive,
  rowSumGrid,
} from '../kernel/luct_telar_toroidal_108b_engine';

export interface TelarCruz20bCircuitBoard2DProps {
  telarState: Telar432GridState;
  oscHistory: readonly TelarOscilloscopeSample[];
  selectedContainer: number;
  selectedRow: number;
  onSelectContainer: (c: number) => void;
  onSelectRow: (r: number) => void;
  renderVersion: number;
}

const COL_HEADERS: ReadonlyArray<{ col: number; label: string; role: string }> = [
  { col: 0, label: 'C1', role: 'Lím' },
  { col: 1, label: 'C2', role: 'Alm' },
  { col: 2, label: 'C3', role: 'Duc' },
  { col: 3, label: 'C4', role: 'Alm' },
  { col: 4, label: 'C5', role: 'Válv' },
  { col: 5, label: 'C6', role: 'Duc' },
  { col: 6, label: 'C7', role: 'Alm' },
  { col: 7, label: 'C8', role: 'Alm' },
  { col: 8, label: 'C9', role: 'Lím' },
];

type ArrowFilterMode = 'all' | 'ducts_c5' | 'valve_f6';

function getArrowStyle(kind: TelarSwapArrowKind): {
  stroke: string;
  dash?: string;
  priority: number;
} {
  switch (kind) {
    case 'c5_to_duct':
      return { stroke: '#22d3ee', priority: 5 };
    case 'duct_to_wing':
      return { stroke: '#34d399', priority: 5 };
    case 'overpressure_f6':
      return { stroke: '#f59e0b', priority: 6 };
    case 'disparo_c5':
      return { stroke: '#fb7185', priority: 7 };
    case 'retorno_b':
      return { stroke: '#10b981', priority: 6 };
    case 'pedaleo':
      return { stroke: '#38bdf8', dash: '3 2', priority: 4 };
    case 'pulmon_f11':
    case 'expansion':
      return { stroke: '#a78bfa', priority: 6 };
    case 'loop':
    default:
      return { stroke: '#64748b', priority: 2 };
  }
}

function buildLinearArrowPoints(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  headSize: number
): { tipX: number; tipY: number; wing1X: number; wing1Y: number; wing2X: number; wing2Y: number } | null {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1e-3) return null;
  const ux = dx / len;
  const uy = dy / len;
  const px = -uy;
  const py = ux;
  const baseX = x2 - ux * headSize;
  const baseY = y2 - uy * headSize;
  const spread = headSize * 0.55;
  return {
    tipX: x2,
    tipY: y2,
    wing1X: baseX + px * spread,
    wing1Y: baseY + py * spread,
    wing2X: baseX - px * spread,
    wing2Y: baseY - py * spread,
  };
}

function ledBadgeStyle(status: TelarCruzLedStatus): {
  card: string;
  badge: string;
  shortLabel: string;
} {
  switch (status) {
    case 'SATURADO':
      return {
        card: 'border-rose-500/70 bg-rose-950/35 text-rose-100',
        badge: 'text-rose-300',
        shortLabel: 'SAT',
      };
    case 'UMBRAL':
      return {
        card: 'border-amber-400/70 bg-amber-950/35 text-amber-100',
        badge: 'text-amber-300',
        shortLabel: 'UMB',
      };
    case 'ACTIVO':
      return {
        card: 'border-cyan-500/60 bg-cyan-950/30 text-cyan-100',
        badge: 'text-cyan-300',
        shortLabel: 'ACT',
      };
    case 'APAGADO':
    default:
      return {
        card: 'border-slate-800 bg-slate-950/80 text-slate-400',
        badge: 'text-slate-500',
        shortLabel: 'OFF',
      };
  }
}

export const TelarCruz20bCircuitBoard2D: React.FC<TelarCruz20bCircuitBoard2DProps> = ({
  telarState,
  oscHistory,
  selectedContainer,
  selectedRow,
  onSelectContainer,
  onSelectRow,
  renderVersion,
}) => {
  const [arrowFilter, setArrowFilter] = useState<ArrowFilterMode>('all');
  const [hoveredCell, setHoveredCell] = useState<{ r: number; c: number } | null>(null);

  const activeC = Math.max(0, Math.min(3, selectedContainer));
  const cont = telarState.containers[activeC];
  const activeBytes = TELAR_ACTIVE_BYTES_BY_LEVEL[cont.nivel] ?? 108;
  const cruzBytes = useMemo(() => computeTelarCruz20bBytes(cont), [cont, renderVersion]);
  const balance = useMemo(() => computeTelarWingBalance(cont), [cont, renderVersion]);
  const ductsResidual = computeTelarDuctsResidual(cont);

  // Geometría exacta de la Placa de Circuito 12 x 9 en SVG
  const cellW = 58;
  const cellH = 38;
  const boardLeft = 82;
  const boardTop = 44;
  const boardW = TELAR_COLS * cellW; // 522
  const boardH = TELAR_ROWS * cellH; // 456
  const svgW = boardLeft + boardW + 46; // 650
  const svgH = boardTop + boardH + 28; // 528

  const cellCenter = (r: number, c: number) => ({
    x: boardLeft + c * cellW + cellW * 0.5,
    y: boardTop + r * cellH + cellH * 0.5,
  });

  // Filtrado de flechas SWAP del último tick
  const visibleArrows = useMemo(() => {
    const raw = cont.lastArrows;
    return raw.filter((a) => {
      if (arrowFilter === 'ducts_c5') {
        return (
          a.kind === 'c5_to_duct' ||
          a.kind === 'duct_to_wing' ||
          a.kind === 'pedaleo'
        );
      }
      if (arrowFilter === 'valve_f6') {
        return (
          a.kind === 'overpressure_f6' ||
          a.kind === 'disparo_c5' ||
          a.kind === 'retorno_b' ||
          a.kind === 'pulmon_f11' ||
          a.kind === 'expansion'
        );
      }
      return true;
    });
  }, [cont.lastArrows, arrowFilter, renderVersion]);

  // Geometría Panel 2: Osciloscopio de Regímenes (4 curvas + umbrales 36/54/60)
  const oscW = 540;
  const oscH = 228;
  const oPadL = 38;
  const oPadR = 14;
  const oPadT = 16;
  const oPadB = 26;
  const oPlotW = oscW - oPadL - oPadR;
  const oPlotH = oscH - oPadT - oPadB;

  const oscStats = useMemo(() => {
    const pts = oscHistory;
    let maxY = 72;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i];
      if (p.f4PlusF5 > maxY) maxY = p.f4PlusF5;
      if (p.f6 > maxY) maxY = p.f6;
      if (p.f11 > maxY) maxY = p.f11;
      if (p.outC5 > maxY) maxY = p.outC5;
    }
    const yCeil = Math.max(72, Math.ceil(maxY / 12) * 12);
    const toX = (idx: number) =>
      pts.length <= 1 ? oPadL + oPlotW * 0.5 : oPadL + (idx / (pts.length - 1)) * oPlotW;
    const toY = (val: number) => oPadT + oPlotH - (Math.min(yCeil, Math.max(0, val)) / yCeil) * oPlotH;

    const lineF4F5 = pts.map((p, idx) => `${toX(idx).toFixed(1)},${toY(p.f4PlusF5).toFixed(1)}`).join(' ');
    const lineF6 = pts.map((p, idx) => `${toX(idx).toFixed(1)},${toY(p.f6).toFixed(1)}`).join(' ');
    const lineF11 = pts.map((p, idx) => `${toX(idx).toFixed(1)},${toY(p.f11).toFixed(1)}`).join(' ');
    const lineOut = pts.map((p, idx) => `${toX(idx).toFixed(1)},${toY(p.outC5).toFixed(1)}`).join(' ');

    return {
      yCeil,
      toY,
      lineF4F5,
      lineF6,
      lineF11,
      lineOut,
      firstTick: pts[0]?.tick ?? cont.tick,
      lastTick: pts[pts.length - 1]?.tick ?? cont.tick,
      latest: pts[pts.length - 1] ?? null,
    };
  }, [oscHistory, cont.tick, oPadL, oPlotW, oPadT, oPlotH]);

  const f4PlusF5Now = rowSumGrid(cont.grid, 3) + rowSumGrid(cont.grid, 4);
  const f6Now = rowSumGrid(cont.grid, TELAR_ROW_F6);
  const f11Now = cont.grid[TELAR_ROW_F11 * TELAR_COLS + TELAR_CENTER_COL];
  const wingDiff = Math.abs(balance.leftC2C4 - balance.rightC7C8);
  const wingSum = Math.max(1, balance.leftC2C4 + balance.rightC7C8);
  const leftPct = Math.round((balance.leftC2C4 / wingSum) * 100);
  const rightPct = 100 - leftPct;
  const ductDiff = Math.abs(balance.c3Duct - balance.c6Duct);

  const hoveredVal = hoveredCell
    ? cont.grid[hoveredCell.r * TELAR_COLS + hoveredCell.c]
    : null;

  return (
    <div className="space-y-4" data-board-version={renderVersion}>
      {/* PANEL 1: VISTA PLACA DE CIRCUITO 12 x 9 + FLECHAS SWAP */}
      <div className="bg-[#07090e] border border-slate-800 rounded-xl p-3.5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-mono text-slate-400">
              <span className="text-cyan-300 font-bold">
                Panel 1 · Placa de Circuito 12 × 9 ({activeBytes}/108 B activos · N{cont.nivel}/6)
              </span>
              <span aria-hidden="true">·</span>
              <span>Partición 4/3 (3 bloques × 3 cols · 3 pisos × 4 filas)</span>
            </div>
            <h3 className="text-sm font-semibold text-white flex items-center gap-2 mt-0.5">
              <Cpu className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>
                Cruz ADN 20 B (C5 ∪ F6) + Ductos Activos C3/C6 y Flujos SWAP en Q{activeC} (t={cont.tick})
              </span>
            </h3>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono">
            {[0, 1, 2, 3].map((idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => onSelectContainer(idx)}
                className={`px-2 py-1 rounded cursor-pointer transition-colors ${
                  activeC === idx
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'bg-slate-900 border border-slate-800 text-slate-300 hover:text-white'
                }`}
              >
                Q{idx}
              </button>
            ))}
            <span className="mx-1 text-slate-700">|</span>
            {(
              [
                { id: 'all', label: 'Todos los SWAP' },
                { id: 'ducts_c5', label: 'Ductos C3/C6 + Pedaleo' },
                { id: 'valve_f6', label: 'Válvula F6 / F11 / OUT' },
              ] as const
            ).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setArrowFilter(f.id)}
                className={`px-2 py-1 rounded border cursor-pointer transition-colors ${
                  arrowFilter === f.id
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                    : 'bg-slate-900 border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>
        </div>

        {/* SVG Placa de Circuito 12 x 9 con flechas SWAP perfectamente alineadas */}
        <div className="bg-[#05070c] border border-slate-800/90 rounded-lg p-2 overflow-x-auto">
          <svg
            viewBox={`0 0 ${svgW} ${svgH}`}
            className="w-full h-auto block min-w-[540px]"
            role="img"
            aria-label="Placa de Circuito 2D 12 por 9 con Cruz ADN de 20 bytes, ductos C3 y C6 y flechas SWAP"
          >
            <defs>
              <pattern id="ductStripe" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
                <line x1="0" y1="0" x2="0" y2="6" stroke="#0f766e" strokeWidth="1" strokeOpacity="0.32" />
              </pattern>
            </defs>

            {/* Encabezados de bloques de columnas 4/3 (3 bloques de ancho 3) */}
            {[
              { x: boardLeft, w: cellW * 3, text: 'BLOQUE 1 · [C1 | C2 · C3]' },
              { x: boardLeft + cellW * 3, w: cellW * 3, text: 'BLOQUE 2 · [C4 · C5 · C6]' },
              { x: boardLeft + cellW * 6, w: cellW * 3, text: 'BLOQUE 3 · [C7 · C8 | C9]' },
            ].map((blk) => (
              <g key={blk.text}>
                <rect x={blk.x + 1} y={4} width={blk.w - 2} height={15} rx={3} fill="#0f172a" stroke="#1e293b" />
                <text
                  x={blk.x + blk.w * 0.5}
                  y={14}
                  textAnchor="middle"
                  fill="#94a3b8"
                  fontSize="8.5"
                  fontFamily="monospace"
                >
                  {blk.text}
                </text>
              </g>
            ))}

            {/* Encabezados de columnas C1..C9 */}
            {COL_HEADERS.map((colInfo) => {
              const x = boardLeft + colInfo.col * cellW;
              const isC5 = colInfo.col === TELAR_CENTER_COL;
              const isDuct = colInfo.col === TELAR_DUCT_L_COL || colInfo.col === TELAR_DUCT_R_COL;
              const isWall = colInfo.col === 0 || colInfo.col === 8;
              return (
                <text
                  key={colInfo.col}
                  x={x + cellW * 0.5}
                  y={35}
                  textAnchor="middle"
                  fill={isC5 ? '#34d399' : isDuct ? '#22d3ee' : isWall ? '#64748b' : '#cbd5e1'}
                  fontSize="9.5"
                  fontWeight={isC5 || isDuct ? 'bold' : 'normal'}
                  fontFamily="monospace"
                >
                  {colInfo.label} {colInfo.role}
                </text>
              );
            })}

            {/* Llaves laterales de 3 pisos x 4 filas (Partición 4/3) */}
            {[
              { rStart: 0, label: 'PISO 1 (4)' },
              { rStart: 4, label: 'PISO 2 (4)' },
              { rStart: 8, label: 'PISO 3 (4)' },
            ].map((fl) => {
              const y = boardTop + fl.rStart * cellH;
              const h = cellH * 4;
              return (
                <g key={fl.label}>
                  <line x1={6} y1={y + 2} x2={6} y2={y + h - 2} stroke="#334155" strokeWidth="1.5" />
                  <line x1={6} y1={y + 2} x2={12} y2={y + 2} stroke="#334155" strokeWidth="1.5" />
                  <line x1={6} y1={y + h - 2} x2={12} y2={y + h - 2} stroke="#334155" strokeWidth="1.5" />
                  <text
                    x={13}
                    y={y + h * 0.5 + 3}
                    fill="#64748b"
                    fontSize="8"
                    fontFamily="monospace"
                  >
                    {fl.label}
                  </text>
                </g>
              );
            })}

            {/* Celdas 12 x 9 */}
            {Array.from({ length: TELAR_ROWS }).map((_, r) => {
              const y = boardTop + r * cellH;
              const isSelRow = r === selectedRow;
              const isF6 = r === TELAR_ROW_F6;
              const isF11 = r === TELAR_ROW_F11;
              const isPed = r === 4 || r === 6;
              const rowLabel = isF6 ? 'F6 ADN' : isF11 ? 'F11 m9' : isPed ? `F${r + 1} PED` : `F${r + 1}`;
              return (
                <g key={r}>
                  <text
                    x={boardLeft - 6}
                    y={y + cellH * 0.5 + 3.5}
                    textAnchor="end"
                    fill={isF6 ? '#34d399' : isF11 ? '#c4b5fd' : isPed ? '#fbbf24' : isSelRow ? '#22d3ee' : '#94a3b8'}
                    fontSize="9"
                    fontWeight={isF6 || isSelRow ? 'bold' : 'normal'}
                    fontFamily="monospace"
                  >
                    {rowLabel}
                  </text>

                  {Array.from({ length: TELAR_COLS }).map((__, c) => {
                    const x = boardLeft + c * cellW;
                    const val = cont.grid[r * TELAR_COLS + c];
                    const active = isTelarCellActive(cont.nivel, r, c);
                    const isWall = c === 0 || c === 8;
                    const isC5 = c === TELAR_CENTER_COL;
                    const isDuct = c === TELAR_DUCT_L_COL || c === TELAR_DUCT_R_COL;
                    const inCross = isC5 || isF6;

                    let fill = '#0b101b';
                    if (isWall) fill = '#04060b';
                    else if (!active) fill = '#070a12';
                    else if (isF6 && isC5) {
                      fill = val >= TELAR_TECHO_F6 ? '#4c0519' : val > 0 ? '#064e3b' : '#0b2228';
                    } else if (isC5) {
                      fill = val >= TELAR_UMBRAL_POLO ? '#422006' : val > 0 ? '#082f49' : '#0b1523';
                    } else if (isF6) {
                      fill = val > 0 ? '#064e3b' : '#0a1e24';
                    } else if (isDuct) {
                      fill = '#081826';
                    } else if (val > 0) {
                      fill = c < 4 ? '#082032' : '#1b1908';
                    }

                    const stroke =
                      isSelRow && hoveredCell?.r === r && hoveredCell?.c === c
                        ? '#f8fafc'
                        : inCross
                        ? '#22d3ee'
                        : isDuct
                        ? '#0e7490'
                        : isSelRow
                        ? '#38bdf8'
                        : '#1e293b';

                    const valColor = !active
                      ? '#334155'
                      : isWall
                      ? '#475569'
                      : isF6 && isC5
                      ? '#6ee7b7'
                      : isDuct
                      ? '#22d3ee'
                      : val > 0
                      ? c < 4
                        ? '#bae6fd'
                        : c > 4
                        ? '#fde68a'
                        : '#f8fafc'
                      : '#475569';

                    return (
                      <g
                        key={c}
                        className="cursor-pointer"
                        onClick={() => onSelectRow(r)}
                        onMouseEnter={() => setHoveredCell({ r, c })}
                        onMouseLeave={() => setHoveredCell(null)}
                      >
                        <rect
                          x={x + 1.5}
                          y={y + 1.5}
                          width={cellW - 3}
                          height={cellH - 3}
                          rx={4}
                          fill={fill}
                          stroke={stroke}
                          strokeWidth={inCross ? 1.5 : 1}
                          opacity={active || isWall ? 1 : 0.48}
                        />
                        {isDuct && (
                          <rect
                            x={x + 2}
                            y={y + 2}
                            width={cellW - 4}
                            height={cellH - 4}
                            rx={3}
                            fill="url(#ductStripe)"
                          />
                        )}
                        <text
                          x={x + cellW * 0.5}
                          y={y + cellH * 0.5 + 4}
                          textAnchor="middle"
                          fill={valColor}
                          fontSize={val >= 100 ? '11' : '12'}
                          fontWeight={val > 0 || inCross ? 'bold' : 'normal'}
                          fontFamily="monospace"
                        >
                          {val}
                        </text>
                        {!active && (
                          <text
                            x={x + cellW - 5}
                            y={y + 10}
                            textAnchor="end"
                            fill="#475569"
                            fontSize="7"
                            fontFamily="monospace"
                          >
                            OFF
                          </text>
                        )}
                        {isDuct && active && (
                          <text
                            x={x + cellW - 5}
                            y={y + 10}
                            textAnchor="end"
                            fill="#0891b2"
                            fontSize="7"
                            fontFamily="monospace"
                          >
                            {c === TELAR_DUCT_L_COL ? 'C3' : 'C6'}
                          </text>
                        )}
                      </g>
                    );
                  })}
                </g>
              );
            })}

            {/* Divisores geométricos explícitos de la Partición 4/3 (3x3 cols, 3x4 filas) */}
            {[3, 6].map((colDiv) => (
              <line
                key={`cd-${colDiv}`}
                x1={boardLeft + colDiv * cellW}
                y1={boardTop - 2}
                x2={boardLeft + colDiv * cellW}
                y2={boardTop + boardH + 2}
                stroke="#475569"
                strokeWidth="1.2"
                strokeDasharray="4 3"
              />
            ))}
            {[4, 8].map((rowDiv) => (
              <line
                key={`rd-${rowDiv}`}
                x1={boardLeft - 2}
                y1={boardTop + rowDiv * cellH}
                x2={boardLeft + boardW + 2}
                y2={boardTop + rowDiv * cellH}
                stroke="#475569"
                strokeWidth="1.2"
                strokeDasharray="4 3"
              />
            ))}

            {/* Contorno brillante continuo de la Cruz ADN 20 B (C5 ∪ F6) */}
            <rect
              x={boardLeft + TELAR_CENTER_COL * cellW}
              y={boardTop}
              width={cellW}
              height={boardH}
              fill="none"
              stroke="#22d3ee"
              strokeWidth="1.8"
              strokeOpacity="0.65"
              pointerEvents="none"
            />
            <rect
              x={boardLeft}
              y={boardTop + TELAR_ROW_F6 * cellH}
              width={boardW}
              height={cellH}
              fill="none"
              stroke="#34d399"
              strokeWidth="1.8"
              strokeOpacity="0.65"
              pointerEvents="none"
            />

            {/* Capa vectorial de Flechas SWAP del último tick */}
            <g pointerEvents="none">
              {visibleArrows.map((arrow: TelarSwapArrow, idx: number) => {
                const style = getArrowStyle(arrow.kind);
                const sw = Math.min(3.5, Math.max(1.2, 1.0 + arrow.amount / 12));

                // Caso especial: Disparo por salida única (F6, C5) hacia borde derecho
                if (arrow.kind === 'disparo_c5') {
                  const pFrom = cellCenter(arrow.fromRow, arrow.fromCol);
                  const outX = boardLeft + boardW + 32;
                  const outY = pFrom.y;
                  const head = buildLinearArrowPoints(pFrom.x + 10, outY, outX, outY, 7);
                  return (
                    <g key={`disp-${idx}`}>
                      <line
                        x1={pFrom.x + 8}
                        y1={outY}
                        x2={outX}
                        y2={outY}
                        stroke={style.stroke}
                        strokeWidth={Math.max(2, sw)}
                        strokeOpacity={0.92}
                      />
                      {head && (
                        <polygon
                          points={`${head.tipX},${head.tipY} ${head.wing1X},${head.wing1Y} ${head.wing2X},${head.wing2Y}`}
                          fill={style.stroke}
                        />
                      )}
                    </g>
                  );
                }

                // Caso especial: Bucle Z+ de cierre F12 -> F1 bordeado por el lateral
                if (arrow.kind === 'loop' && arrow.fromRow === 11 && arrow.toRow === 0) {
                  const pA = cellCenter(11, arrow.fromCol);
                  const pB = cellCenter(0, arrow.toCol);
                  const offsetX = arrow.fromCol < 4 ? pA.x - 16 : pA.x + 16;
                  const head = buildLinearArrowPoints(offsetX, pB.y + 8, pB.x, pB.y + 4, 5.5);
                  return (
                    <g key={`wrap-${idx}`} opacity={0.75}>
                      <polyline
                        fill="none"
                        stroke="#64748b"
                        strokeWidth={1.3}
                        strokeDasharray="3 2"
                        points={`${pA.x},${pA.y} ${offsetX},${pA.y} ${offsetX},${pB.y} ${pB.x},${pB.y + 4}`}
                      />
                      {head && (
                        <polygon
                          points={`${head.tipX},${head.tipY} ${head.wing1X},${head.wing1Y} ${head.wing2X},${head.wing2Y}`}
                          fill="#94a3b8"
                        />
                      )}
                    </g>
                  );
                }

                // Caso especial: Pedaleo F5 <-> F7 rodeando F6 sin cruzarla
                if (arrow.kind === 'pedaleo') {
                  const pTop = cellCenter(4, arrow.fromCol);
                  const pBot = cellCenter(6, arrow.toCol);
                  const bendX = pTop.x + (arrow.fromCol <= 4 ? -15 : 15);
                  return (
                    <g key={`ped-${idx}`} opacity={0.85}>
                      <polyline
                        fill="none"
                        stroke={style.stroke}
                        strokeWidth={1.6}
                        strokeDasharray="3 2"
                        points={`${pTop.x},${pTop.y} ${bendX},${pTop.y + 10} ${bendX},${pBot.y - 10} ${pBot.x},${pBot.y}`}
                      />
                    </g>
                  );
                }

                // Flecha lineal directa celda -> celda (C5->C3/C6, C3/C6->Alas, Loop, F6, Modo B, F11)
                const p1 = cellCenter(arrow.fromRow, arrow.fromCol);
                const p2 = cellCenter(arrow.toRow, arrow.toCol);
                const dx = p2.x - p1.x;
                const dy = p2.y - p1.y;
                const dist = Math.hypot(dx, dy);
                if (dist < 1) return null;
                const trimStart = Math.min(12, dist * 0.22);
                const trimEnd = Math.min(14, dist * 0.25);
                const ux = dx / dist;
                const uy = dy / dist;
                const sx = p1.x + ux * trimStart;
                const sy = p1.y + uy * trimStart;
                const ex = p2.x - ux * trimEnd;
                const ey = p2.y - uy * trimEnd;
                const head = buildLinearArrowPoints(sx, sy, ex, ey, 6);

                return (
                  <g key={`arr-${idx}`} opacity={arrow.kind === 'loop' ? 0.45 : 0.92}>
                    <line
                      x1={sx}
                      y1={sy}
                      x2={ex}
                      y2={ey}
                      stroke={style.stroke}
                      strokeWidth={sw}
                      strokeDasharray={style.dash}
                    />
                    {head && (
                      <polygon
                        points={`${head.tipX},${head.tipY} ${head.wing1X},${head.wing1Y} ${head.wing2X},${head.wing2Y}`}
                        fill={style.stroke}
                      />
                    )}
                  </g>
                );
              })}

              {/* Indicador numérico de salida en boquilla (F6, C5) cuando dispara */}
              {cont.lastDisparo > 0 && (
                <text
                  x={boardLeft + boardW + 4}
                  y={cellCenter(TELAR_ROW_F6, 8).y - 10}
                  fill="#fb7185"
                  fontSize="9"
                  fontWeight="bold"
                  fontFamily="monospace"
                >
                  OUT+{cont.lastDisparo}
                </text>
              )}
            </g>
          </svg>
        </div>

        {/* Leyenda explícita + inspección de celda + telemetría instantánea de flechas */}
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] font-mono text-slate-300">
          <div className="flex flex-wrap items-center gap-3">
            <span className="flex items-center gap-1.5 text-cyan-300">
              <span className="inline-block w-3 h-0.5 bg-cyan-400" />
              <span>C5 → C3/C6 (+{cont.lastFluxC3}/+{cont.lastFluxC6})</span>
            </span>
            <span className="flex items-center gap-1.5 text-emerald-300">
              <span className="inline-block w-3 h-0.5 bg-emerald-400" />
              <span>C3/C6 → Alas · Modo B (+{cont.lastTransfer})</span>
            </span>
            <span className="flex items-center gap-1.5 text-sky-300">
              <span className="inline-block w-3 h-0.5 border-t border-dashed border-sky-400" />
              <span>Pedaleo F5↔F7</span>
            </span>
            <span className="flex items-center gap-1.5 text-amber-300">
              <span className="inline-block w-3 h-0.5 bg-amber-400" />
              <span>Sobrepresión &gt;36 → F6</span>
            </span>
            <span className="flex items-center gap-1.5 text-rose-300">
              <span className="inline-block w-3 h-0.5 bg-rose-400" />
              <span>Disparo (F6,C5) ≥54</span>
            </span>
          </div>
          <div className="text-slate-400 tabular-nums">
            {hoveredCell
              ? `Celda (F${hoveredCell.r + 1}, C${hoveredCell.c + 1}) = ${hoveredVal} · Flechas: ${visibleArrows.length}`
              : `Flechas activas este tick: ${visibleArrows.length} · OUT Q${activeC}=${cont.outC5}`}
          </div>
        </div>
      </div>

      {/* PANEL 2 y PANEL 3 LADO A LADO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* PANEL 2: OSCILOSCOPIO DE REGIMENES (4 CURVAS + UMBRALES 36 / 54 / 60) */}
        <div className="lg:col-span-6 bg-[#07090e] border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono text-cyan-300 font-bold">
                Panel 2 · Osciloscopio de Regímenes (Q{activeC})
              </div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-1.5 mt-0.5">
                <Activity className="w-4 h-4 text-cyan-400 shrink-0" />
                <span>4 Curvas en el Tiempo vs Umbrales 36 / 54 / 60</span>
              </h3>
            </div>
            <div
              className={`px-2 py-1 rounded border text-[11px] font-mono font-bold ${
                cont.lastModeB === 1
                  ? 'border-emerald-500/60 bg-emerald-950/40 text-emerald-300'
                  : 'border-amber-500/60 bg-amber-950/40 text-amber-300'
              }`}
            >
              {cont.lastModeB === 1 ? 'MODO B · RETORNA (≤60)' : 'MODO A · RETIENE (>60)'}
            </div>
          </div>

          <div className="bg-[#05070c] border border-slate-800 rounded-lg p-2">
            <svg
              viewBox={`0 0 ${oscW} ${oscH}`}
              className="w-full h-auto block"
              role="img"
              aria-label="Osciloscopio de Regímenes F4+F5, F6, F11 y OUT contra umbrales 36, 54 y 60"
            >
              {/* Guías horizontales de umbrales 36, 54, 60 */}
              {[
                { val: TELAR_UMBRAL_POLO, label: '36 POLO', color: '#38bdf8' },
                { val: TELAR_TECHO_F6, label: '54 TECHO F6', color: '#fb7185' },
                { val: TELAR_UMBRAL_REPOSO, label: '60 IF A/B', color: '#f59e0b' },
              ].map((thr) => {
                const ty = oscStats.toY(thr.val);
                return (
                  <g key={thr.val}>
                    <line
                      x1={oPadL}
                      y1={ty}
                      x2={oPadL + oPlotW}
                      y2={ty}
                      stroke={thr.color}
                      strokeWidth="1"
                      strokeOpacity="0.5"
                      strokeDasharray="4 3"
                    />
                    <text
                      x={oPadL + oPlotW - 2}
                      y={ty - 3}
                      textAnchor="end"
                      fill={thr.color}
                      fontSize="8.5"
                      fontFamily="monospace"
                    >
                      {thr.label}
                    </text>
                  </g>
                );
              })}

              {/* Ticks Y */}
              {[0, Math.round(oscStats.yCeil / 2), oscStats.yCeil].map((yv) => {
                const gy = oscStats.toY(yv);
                return (
                  <g key={yv}>
                    <line x1={oPadL} y1={gy} x2={oPadL + oPlotW} y2={gy} stroke="#1e293b" strokeWidth="0.8" />
                    <text x={oPadL - 5} y={gy + 3} textAnchor="end" fill="#64748b" fontSize="9" fontFamily="monospace">
                      {yv}
                    </text>
                  </g>
                );
              })}

              {/* Curvas */}
              {oscHistory.length > 1 && (
                <>
                  <polyline fill="none" stroke="#22d3ee" strokeWidth="2.2" points={oscStats.lineF4F5} />
                  <polyline fill="none" stroke="#34d399" strokeWidth="2.2" points={oscStats.lineF6} />
                  <polyline fill="none" stroke="#a78bfa" strokeWidth="1.8" strokeDasharray="4 2" points={oscStats.lineF11} />
                  <polyline fill="none" stroke="#fbbf24" strokeWidth="2" points={oscStats.lineOut} />
                </>
              )}

              <text x={oPadL} y={oscH - 6} fill="#64748b" fontSize="9" fontFamily="monospace">
                t={oscStats.firstTick}
              </text>
              <text x={oPadL + oPlotW * 0.5} y={oscH - 6} textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
                Ventana temporal ({oscHistory.length} muestras)
              </text>
              <text x={oPadL + oPlotW} y={oscH - 6} textAnchor="end" fill="#64748b" fontSize="9" fontFamily="monospace">
                t={oscStats.lastTick}
              </text>
            </svg>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px] font-mono tabular-nums">
            <div className="p-2 rounded bg-slate-900 border border-slate-800">
              <div className="text-cyan-300 font-bold">F4+F5 Presión</div>
              <div className="text-white text-sm font-bold">{f4PlusF5Now}</div>
            </div>
            <div className="p-2 rounded bg-slate-900 border border-slate-800">
              <div className="text-emerald-300 font-bold">F6 Válvula</div>
              <div className="text-white text-sm font-bold">
                {f6Now} <span className="text-[10px] text-slate-400">/ {TELAR_TECHO_F6}</span>
              </div>
            </div>
            <div className="p-2 rounded bg-slate-900 border border-slate-800">
              <div className="text-violet-300 font-bold">F11 Pulmón</div>
              <div className="text-white text-sm font-bold">
                {f11Now} <span className="text-[10px] text-slate-400">m9={cont.f11Mod9}</span>
              </div>
            </div>
            <div className="p-2 rounded bg-slate-900 border border-slate-800">
              <div className="text-amber-300 font-bold">OUT (F6,C5)</div>
              <div className="text-white text-sm font-bold">{cont.outC5}</div>
            </div>
          </div>
        </div>

        {/* PANEL 3: TIRA ADN 20 LEDs (C5 U F6) + BALANZA ALA IZQ VS ALA DER */}
        <div className="lg:col-span-6 bg-[#07090e] border border-slate-800 rounded-xl p-3.5 flex flex-col justify-between space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-mono text-emerald-300 font-bold">
                Panel 3 · Tira ADN 20 Bytes (C5 ∪ F6) &amp; Balanza C2,C4 vs C7,C8
              </div>
              <h3 className="text-sm font-semibold text-white flex items-center gap-1.5 mt-0.5">
                <Scale className="w-4 h-4 text-emerald-400 shrink-0" />
                <span>Lectura O(1) en 20 LEDs + Conductividad C3/C6</span>
              </h3>
            </div>
            <div className="flex items-center gap-1.5 px-2 py-1 rounded border border-emerald-500/50 bg-emerald-950/30 text-[11px] font-mono font-bold text-emerald-300">
              <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
              <span>Antirretorno C5: {balance.antiReturnViolations} viol</span>
            </div>
          </div>

          {/* Tira ADN de exactamente 20 bytes */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
              <span>20 Bytes de Control (12 de C5 + 8 exteriores de F6) · Núcleo={TELAR_NUCLEO_F6}</span>
              <span>OFF=0 · ACT=1..35 · UMB=36..53 · SAT≥54</span>
            </div>
            <div className="grid grid-cols-5 sm:grid-cols-10 gap-1.5 font-mono tabular-nums">
              {cruzBytes.map((led) => {
                const st = ledBadgeStyle(led.status);
                return (
                  <button
                    key={led.label}
                    type="button"
                    onClick={() => onSelectRow(led.row)}
                    title={`${led.label} (${led.axis}) = ${led.value} [${led.status}]`}
                    className={`p-1.5 rounded border text-left cursor-pointer transition-colors hover:border-white/50 ${st.card}`}
                  >
                    <div className="flex items-center justify-between text-[9px]">
                      <span className="font-bold truncate">{led.label}</span>
                    </div>
                    <div className="text-xs font-bold leading-tight mt-0.5">{led.value}</div>
                    <div className={`text-[8px] font-bold ${st.badge}`}>{st.shortLabel}</div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Balanza Ala Izquierda (C2,C4) vs Ala Derecha (C7,C8) y Ductos C3 vs C6 */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-[11px] font-mono tabular-nums">
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-300 font-bold">Alas C2+C4 vs C7+C8</span>
                <span className={wingDiff === 0 ? 'text-emerald-400 font-bold' : 'text-cyan-300 font-bold'}>
                  Δ={wingDiff}
                </span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-cyan-300 font-bold">Izq: {balance.leftC2C4}</span>
                <span className="text-amber-300 font-bold">Der: {balance.rightC7C8}</span>
              </div>
              <div className="h-2.5 w-full rounded bg-slate-950 border border-slate-800 overflow-hidden flex">
                <div
                  className="h-full bg-cyan-400 transition-all"
                  style={{ width: `${leftPct}%` }}
                />
                <div
                  className="h-full bg-amber-400 transition-all"
                  style={{ width: `${rightPct}%` }}
                />
              </div>
              <div className="flex justify-between text-[10px] text-slate-400">
                <span>Eje C5: {balance.c5Spine}</span>
                <span>Brazo F6: {balance.f6Arm}</span>
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-slate-300 font-bold">Ductos Libres C3 vs C6</span>
                <span className={ductsResidual === 0 && ductDiff <= 1 ? 'text-emerald-400 font-bold' : 'text-amber-300 font-bold'}>
                  Residuo={ductsResidual}
                </span>
              </div>
              <div className="flex justify-between text-[11px]">
                <span className="text-cyan-300 font-bold">
                  C3: {balance.c3Duct} (+{cont.lastFluxC3})
                </span>
                <span className="text-emerald-300 font-bold">
                  C6: {balance.c6Duct} (+{cont.lastFluxC6})
                </span>
              </div>
              <div className="grid grid-cols-2 gap-1.5 text-[10px]">
                <div className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-cyan-200">
                  C3→&#123;C2,C4,esq&#125;: OK
                </div>
                <div className="px-2 py-1 rounded bg-slate-950 border border-slate-800 text-emerald-200">
                  C6→&#123;C7,C8,esq&#125;: OK
                </div>
              </div>
              <div className="text-[10px] text-slate-400 truncate">
                Simetría |C3 − C6| = {ductDiff} · Estado: {cont.fluxC6 > 0 ? 'CONDUCTOR ACTIVO' : 'ESPERA'}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
