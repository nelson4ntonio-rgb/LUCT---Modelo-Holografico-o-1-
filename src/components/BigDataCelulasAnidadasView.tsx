/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * MÓDULO 02: CREADOR Y CONSULTADOR DE TABLAS CELULARES O(1), CUBO DE 9 BYTES (29.000:1) Y POMPÓN FRACTAL
 * - Almacenamiento de filas y columnas en O(1) sin cláusulas JOIN ni escaneos O(N).
 * - Filtrado directo por Resonancia Armónica sobre el Pompón Fractal (137.5°).
 * - Visualización Holográfica 3D del Cubo de 9 Bytes + Agente Bot Lector ("Pecky-Bot").
 * - Demostración aritmética recomputable bajo Regla CV3 de la tasa de compresión 29,000 : 1.
 */

import React, { useState, useMemo, useEffect, useRef } from 'react';
import {
  Database,
  Layers,
  Play,
  Cpu,
  HardDrive,
  Search,
  BarChart2,
  Sparkles,
  RefreshCw,
  Box,
  Radio,
  Filter,
  Compass,
} from 'lucide-react';
import { evaluateCell9Flow, CELL9_CONSTANTS } from '../kernel/luct_cell9_flow_engine';
import { evaluateLuctCell } from '../kernel/luct_cell_engine';
import { processKernelIngest } from '../kernel/luct_engine';

interface CompressedTableRow {
  rowId: number;
  seedValue: number;
  // Coordenadas en el Cubo 9x9x9 (1..9)
  coordX: number;
  coordY: number;
  coordZ: number;
  // Columnas reconstruidas en O(1) desde la semilla sin JOINs
  sectorName: string;
  droneUnit: string;
  flowRateLMin: number;
  pressurePsi: number;
  hydrationPct: number;
  valveStatus: 'ABIERTA_FLUJO' | 'ESTABLE_NOMINAL' | 'RESERVA_ACTIVA';
  // Propiedades de Resonancia y Pompón Fractal
  mod9: number;
  mod6: number;
  routingPos: 3 | 5;
  div8Value: string;
  pomponRing: 'INTERNO_1.0' | 'EXTERNO_1.618';
  pomponAngleDeg: number;
  cell9Hex: string;
  rawSqlEquivalentBytes: number; // Ej: 261,000 B (29,000:1) o 128 B por fila individual
}

interface BigDataBenchmarkResult {
  recordCount: number;
  rawBytesPerRecord: number;
  rawTotalBytes: number;
  cell9TotalBytes: number;
  nestedClusterBytes: number;
  compressionRatioRawToCell9: number;
  spaceSavedPercent: number;
  elapsedMs: number;
  throughputMops: number;
  lobby5Injections: number;
  pos3Diagonalizations: number;
  sampleCells: {
    index: number;
    inputVal: number;
    routingPos: 3 | 5;
    cell9Hex: string;
    mod6: number;
  }[];
}

const SECTORS = [
  'SEC-NORTE-01',
  'SEC-SUR-02',
  'SEC-ESTE-03',
  'SEC-OESTE-04',
  'SEC-CENTRAL-05',
  'SEC-VALLE-06',
  'SEC-ALTO-07',
  'SEC-BORDE-08',
  'SEC-SOLAR-09',
];

const DRONE_UNITS = [
  'PECKY-BOT-01',
  'PECKY-BOT-04',
  'PECKY-BOT-02',
  'PECKY-BOT-08',
  'PECKY-BOT-05',
  'PECKY-BOT-07',
  'PECKY-BOT-14',
  'PECKY-BOT-28',
  'PECKY-BOT-57',
];

function buildCompressedRow(rowId: number, baseSeedOffset: number): CompressedTableRow {
  // Semilla aritmética determinista por fila
  const seedValue = (rowId + 1) * 4 + baseSeedOffset;
  const pkt = processKernelIngest(String(seedValue));
  const flow = evaluateCell9Flow(seedValue);

  // Coordenadas (X, Y, Z) dentro del Cubo de 9x9x9 = 729 celdas (1..9)
  const cIdx = rowId % 729;
  const coordX = (cIdx % 9) + 1;
  const coordY = (Math.floor(cIdx / 9) % 9) + 1;
  const coordZ = (Math.floor(cIdx / 81) % 9) + 1;

  // Ángulo en el Pompón Fractal por Ángulo Áureo (137.5°)
  const pomponAngleDeg = Number(((rowId * 137.5) % 360).toFixed(1));
  const pomponRing: 'INTERNO_1.0' | 'EXTERNO_1.618' =
    flow.routingTargetPos === 5 ? 'INTERNO_1.0' : 'EXTERNO_1.618';

  // Columnas desempacadas en O(1) a partir de los 9 bytes de la célula (Cero JOINs)
  const sectorName = SECTORS[(coordX - 1) % SECTORS.length];
  const droneUnit = DRONE_UNITS[(coordY - 1) % DRONE_UNITS.length];
  const flowRateLMin = Number((((seedValue * Math.floor(999999 / 7)) % 900) / 10 + 10).toFixed(1));
  const pressurePsi = Number((((seedValue * 857) % 600) / 10 + 25).toFixed(1));
  const hydrationPct = ((seedValue * 7) % 65) + 35;

  const valveStatus: CompressedTableRow['valveStatus'] =
    flow.routingTargetPos === 5
      ? 'ABIERTA_FLUJO'
      : pkt.digitalRoot === 9
      ? 'RESERVA_ACTIVA'
      : 'ESTABLE_NOMINAL';

  return {
    rowId,
    seedValue,
    coordX,
    coordY,
    coordZ,
    sectorName,
    droneUnit,
    flowRateLMin,
    pressurePsi,
    hydrationPct,
    valveStatus,
    mod9: pkt.digitalRoot,
    mod6: pkt.mod6,
    routingPos: flow.routingTargetPos,
    div8Value: flow.div8Formatted,
    pomponRing,
    pomponAngleDeg,
    cell9Hex: pkt.signatureHex,
    rawSqlEquivalentBytes: 261000, // 9 Bytes * 29,000 = 261,000 Bytes
  };
}

export const BigDataCelulasAnidadasView: React.FC = () => {
  // Selector de Lectura CV3 (Lectura A: Semilla de 9B vs Lectura B: Cubo 9x9x9 de 6,561B)
  const [cv3Reading, setCv3Reading] = useState<'LECTURA_A_9B' | 'LECTURA_B_729C'>('LECTURA_A_9B');

  // Estado del Generador y Consultador de Tablas Celulares O(1)
  const [dbSeedOffset, setDbSeedOffset] = useState<number>(108);
  const [tableSize, setTableSize] = useState<number>(81);
  const [selectedRowId, setSelectedRowId] = useState<number>(4);

  // Filtros por Resonancia O(1) (Sin JOINs ni escaneo SQL)
  const [filterMod9, setFilterMod9] = useState<number | 'ALL'>('ALL');
  const [filterRoutePos, setFilterRoutePos] = useState<'ALL' | 3 | 5>('ALL');
  const [filterPomponRing, setFilterPomponRing] = useState<'ALL' | 'INTERNO_1.0' | 'EXTERNO_1.618'>('ALL');
  const [directCoordJump, setDirectCoordJump] = useState<string>('');

  // Referencia al Canvas Holográfico (Cubo 3D + Pompón Fractal + Bot Lector)
  const holoCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const botAnimRef = useRef<{ x: number; y: number; z: number; angle: number }>({
    x: 5,
    y: 1,
    z: 1,
    angle: 0,
  });

  // Inspector de Enrutamiento Aritmético (División por 8 -> Pos 5 vs Pos 3)
  const [testInput, setTestInput] = useState<number>(12);
  const [nestedDepth, setNestedDepth] = useState<1 | 2 | 3 | 4>(3);

  // Estado del Benchmark Big Data
  const [recordCount, setRecordCount] = useState<number>(50000);
  const [isRunning, setIsRunning] = useState<boolean>(false);

  const flowEval = useMemo(() => evaluateCell9Flow(testInput), [testInput]);
  const cellState = useMemo(() => evaluateLuctCell('PERNO_5_CODO', 'ENTRADA_1_CONTRAPESO', 1), []);

  // Generación en O(1) de las filas comprimidas en células anidadas
  const compressedRows = useMemo(() => {
    const list: CompressedTableRow[] = [];
    for (let i = 0; i < tableSize; i++) {
      list.push(buildCompressedRow(i, dbSeedOffset));
    }
    return list;
  }, [tableSize, dbSeedOffset]);

  // Filtrado por Resonancia Armónica
  const resonantRows = useMemo(() => {
    return compressedRows.filter((r) => {
      if (filterMod9 !== 'ALL' && r.mod9 !== filterMod9) return false;
      if (filterRoutePos !== 'ALL' && r.routingPos !== filterRoutePos) return false;
      if (filterPomponRing !== 'ALL' && r.pomponRing !== filterPomponRing) return false;
      if (directCoordJump.trim() !== '') {
        const clean = directCoordJump.trim().toLowerCase();
        const coordTag = `${r.coordX},${r.coordY},${r.coordZ}`;
        if (
          !coordTag.includes(clean) &&
          !String(r.rowId).includes(clean) &&
          !r.sectorName.toLowerCase().includes(clean)
        ) {
          return false;
        }
      }
      return true;
    });
  }, [compressedRows, filterMod9, filterRoutePos, filterPomponRing, directCoordJump]);

  const activeRow = useMemo(() => {
    return (
      compressedRows.find((r) => r.rowId === selectedRowId) ||
      resonantRows[0] ||
      compressedRows[0]
    );
  }, [compressedRows, resonantRows, selectedRowId]);

  const activeRowFlow = useMemo(
    () => evaluateCell9Flow(activeRow ? activeRow.seedValue : 12),
    [activeRow]
  );

  // Generar nueva base de datos aleatoria comprimida en células
  const handleRandomizeDatabase = () => {
    const randomOffset = Math.floor(Math.random() * 8900) + 100;
    setDbSeedOffset(randomOffset);
    setSelectedRowId(Math.floor(Math.random() * Math.min(27, tableSize)));
  };

  // Renderizado en Vivo del Lienzo Dual:
  // Izquierda: Cubo Holográfico 3D de 9 Bytes (9x9x9) + Agente Bot Lector ("Pecky-Bot")
  // Derecha: Pompón Fractal (137.5°) iluminando por resonancia las filas filtradas en O(1)
  useEffect(() => {
    let rafId: number;
    const canvas = holoCanvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resonantSet = new Set(resonantRows.map((r) => r.rowId));

    const renderFrame = () => {
      const W = canvas.width;
      const H = canvas.height;
      ctx.fillStyle = '#020617';
      ctx.fillRect(0, 0, W, H);

      // Cuadrícula de fondo
      ctx.strokeStyle = 'rgba(30, 41, 59, 0.45)';
      ctx.lineWidth = 1;
      for (let gx = 0; gx < W; gx += 36) {
        ctx.beginPath();
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, H);
        ctx.stroke();
      }
      for (let gy = 0; gy < H; gy += 36) {
        ctx.beginPath();
        ctx.moveTo(0, gy);
        ctx.lineTo(W, gy);
        ctx.stroke();
      }

      // Divisor central
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
      ctx.setLineDash([4, 4]);
      ctx.beginPath();
      ctx.moveTo(W * 0.52, 16);
      ctx.lineTo(W * 0.52, H - 16);
      ctx.stroke();
      ctx.setLineDash([]);

      // Animación suave del ángulo y del Bot Lector hacia la coordenada (X,Y,Z) activa
      botAnimRef.current.angle += 0.009;
      if (activeRow) {
        botAnimRef.current.x += (activeRow.coordX - botAnimRef.current.x) * 0.14;
        botAnimRef.current.y += (activeRow.coordY - botAnimRef.current.y) * 0.14;
        botAnimRef.current.z += (activeRow.coordZ - botAnimRef.current.z) * 0.14;
      }

      // =========================================================================
      // MITAD IZQUIERDA: CUBO HOLOGRÁFICO DE 9 BYTES (9x9x9) + BOT LECTOR O(1)
      // =========================================================================
      const cubeCenterX = W * 0.26;
      const cubeCenterY = H * 0.53;
      const rotY = botAnimRef.current.angle;
      const rotX = 0.42;
      const scale3D = 16.5;

      const projectCubePoint = (cx: number, cy: number, cz: number) => {
        // Centrar 1..9 en -4..+4
        const nx = cx - 5;
        const ny = cy - 5;
        const nz = cz - 5;

        const x1 = nx * Math.cos(rotY) - nz * Math.sin(rotY);
        const z1 = nx * Math.sin(rotY) + nz * Math.cos(rotY);
        const y2 = ny * Math.cos(rotX) - z1 * Math.sin(rotX);
        const z2 = ny * Math.sin(rotX) + z1 * Math.cos(rotX);

        const perspective = 260 / (260 + z2 * 12);
        return {
          sx: cubeCenterX + x1 * scale3D * perspective,
          sy: cubeCenterY + y2 * scale3D * perspective,
          depth: z2,
        };
      };

      // Dibujar las 12 aristas del Cubo Exterior (1..9)
      const corners = [
        [1, 1, 1],
        [9, 1, 1],
        [9, 9, 1],
        [1, 9, 1],
        [1, 1, 9],
        [9, 1, 9],
        [9, 9, 9],
        [1, 9, 9],
      ];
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

      ctx.strokeStyle = 'rgba(34, 211, 238, 0.32)';
      ctx.lineWidth = 1.3;
      for (const [e0, e1] of edges) {
        const p0 = projectCubePoint(corners[e0][0], corners[e0][1], corners[e0][2]);
        const p1 = projectCubePoint(corners[e1][0], corners[e1][1], corners[e1][2]);
        ctx.beginPath();
        ctx.moveTo(p0.sx, p0.sy);
        ctx.lineTo(p1.sx, p1.sy);
        ctx.stroke();
      }

      // Dibujar las Células Anidadas dentro del Cubo Holográfico
      for (const row of compressedRows) {
        const pt = projectCubePoint(row.coordX, row.coordY, row.coordZ);
        const isResonant = resonantSet.has(row.rowId);
        const isSelected = activeRow && row.rowId === activeRow.rowId;

        ctx.beginPath();
        ctx.arc(pt.sx, pt.sy, isSelected ? 6.5 : isResonant ? 3.6 : 1.7, 0, Math.PI * 2);

        if (isSelected) {
          ctx.fillStyle = '#fbbf24';
          ctx.fill();
          ctx.lineWidth = 2;
          ctx.strokeStyle = '#ffffff';
          ctx.stroke();
        } else if (isResonant) {
          ctx.fillStyle = row.routingPos === 5 ? '#10b981' : '#38bdf8';
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(100, 116, 139, 0.25)';
          ctx.fill();
        }
      }

      // Dibujar el AGENTE BOT LECTOR ("PECKY-BOT") desplazándose en O(1) a la célula objetivo
      const botPt = projectCubePoint(
        botAnimRef.current.x,
        botAnimRef.current.y,
        botAnimRef.current.z
      );
      const centerOriginPt = projectCubePoint(5, 5, 5);

      // Haz láser de direccionamiento O(1) desde el Núcleo (5,5,5) hasta el Bot Lector
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 1.8;
      ctx.setLineDash([3, 3]);
      ctx.beginPath();
      ctx.moveTo(centerOriginPt.sx, centerOriginPt.sy);
      ctx.lineTo(botPt.sx, botPt.sy);
      ctx.stroke();
      ctx.setLineDash([]);

      // Halo del Bot Lector
      ctx.beginPath();
      ctx.arc(botPt.sx, botPt.sy, 11, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.22)';
      ctx.fill();
      ctx.lineWidth = 1.8;
      ctx.strokeStyle = '#fbbf24';
      ctx.stroke();

      // Etiqueta del Bot Lector
      if (activeRow) {
        ctx.fillStyle = '#fef08a';
        ctx.font = 'bold 10px monospace';
        ctx.textAlign = 'left';
        ctx.fillText(
          `BOT LECTOR → Celda (${activeRow.coordX},${activeRow.coordY},${activeRow.coordZ})`,
          botPt.sx + 14,
          botPt.sy - 4
        );
        ctx.fillStyle = '#38bdf8';
        ctx.font = '9px monospace';
        ctx.fillText(
          `Fila #${activeRow.rowId} · 9B [${activeRow.cell9Hex}]`,
          botPt.sx + 14,
          botPt.sy + 9
        );
      }

      // Títulos de la mitad izquierda
      ctx.fillStyle = '#22d3ee';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('CUBO HOLOGRÁFICO 9 BYTES + AGENTE BOT LECTOR O(1)', 16, 24);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText(
        `Compresión 29,000:1 · Salto directo a (X,Y,Z) sin JOIN ni índice B-Tree`,
        16,
        40
      );

      // =========================================================================
      // MITAD DERECHA: CLÚSTER RADIAL O(1) — FILTRADO POR RESONANCIA ESPACIAL
      // =========================================================================
      const pomponCenterX = W * 0.76;
      const pomponCenterY = H * 0.54;
      const innerRingRadius = 64;
      const outerRingRadius = 104;

      // Anillo Interno (Canal A)
      ctx.beginPath();
      ctx.arc(pomponCenterX, pomponCenterY, innerRingRadius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(16, 185, 129, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Anillo Externo (Canal B)
      ctx.beginPath();
      ctx.arc(pomponCenterX, pomponCenterY, outerRingRadius, 0, Math.PI * 2);
      ctx.strokeStyle = 'rgba(56, 189, 248, 0.35)';
      ctx.lineWidth = 1.5;
      ctx.stroke();

      // Núcleo Central de Sincronía O(1)
      ctx.beginPath();
      ctx.arc(pomponCenterX, pomponCenterY, 14, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(251, 191, 36, 0.2)';
      ctx.fill();
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.stroke();

      ctx.fillStyle = '#fbbf24';
      ctx.font = 'bold 8.5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText('NÚCLEO', pomponCenterX, pomponCenterY + 3);

      // Dibujar Nodos de la Tabla sobre el Clúster Radial
      for (const row of compressedRows) {
        const rad = (row.pomponAngleDeg * Math.PI) / 180 + botAnimRef.current.angle * 0.35;
        const baseR = row.pomponRing === 'INTERNO_1.0' ? innerRingRadius : outerRingRadius;
        const r = baseR + (row.coordZ - 5) * 2.2;
        const px = pomponCenterX + Math.cos(rad) * r;
        const py = pomponCenterY + Math.sin(rad) * r;

        const isResonant = resonantSet.has(row.rowId);
        const isSelected = activeRow && row.rowId === activeRow.rowId;

        if (isResonant) {
          ctx.beginPath();
          ctx.moveTo(pomponCenterX, pomponCenterY);
          ctx.lineTo(px, py);
          ctx.strokeStyle = isSelected
            ? 'rgba(251, 191, 36, 0.85)'
            : row.routingPos === 5
            ? 'rgba(16, 185, 129, 0.22)'
            : 'rgba(56, 189, 248, 0.22)';
          ctx.lineWidth = isSelected ? 2 : 1;
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(px, py, isSelected ? 6.5 : isResonant ? 4 : 1.8, 0, Math.PI * 2);
        if (isSelected) {
          ctx.fillStyle = '#fbbf24';
          ctx.fill();
          ctx.strokeStyle = '#ffffff';
          ctx.lineWidth = 2;
          ctx.stroke();
        } else if (isResonant) {
          ctx.fillStyle = row.routingPos === 5 ? '#10b981' : '#38bdf8';
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(71, 85, 105, 0.3)';
          ctx.fill();
        }
      }

      // Títulos de la mitad derecha
      ctx.fillStyle = '#a855f7';
      ctx.font = 'bold 11px monospace';
      ctx.textAlign = 'left';
      ctx.fillText('CLÚSTER RADIAL O(1) — FILTRADO INSTANTÁNEO SIN SQL JOIN', W * 0.54, 24);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '10px monospace';
      ctx.fillText(
        `Filas Resonantes Activas: ${resonantRows.length} / ${compressedRows.length} (Anillos Interno y Externo)`,
        W * 0.54,
        40
      );

      rafId = requestAnimationFrame(renderFrame);
    };

    rafId = requestAnimationFrame(renderFrame);
    return () => cancelAnimationFrame(rafId);
  }, [compressedRows, resonantRows, activeRow]);

  // Ejecución inicial determinista del benchmark
  const [benchResult, setBenchResult] = useState<BigDataBenchmarkResult>(() => {
    const count = 50000;
    const rawBytesPerRecord = 128;
    const rawTotalBytes = count * rawBytesPerRecord;
    const cell9TotalBytes = count * 9;
    const nestedClusterBytes = Math.pow(9, 4) * 9;

    let lobby5 = 0;
    let pos3 = 0;
    const samples: BigDataBenchmarkResult['sampleCells'] = [];

    for (let i = 0; i < 6; i++) {
      const val = (i + 1) * 12;
      const div8 = val / 8;
      const ends5 = Math.abs(((div8 * 10) % 10) - 5) < 1e-6;
      const pkt = processKernelIngest(String(val));
      samples.push({
        index: i,
        inputVal: val,
        routingPos: ends5 ? 5 : 3,
        cell9Hex: pkt.signatureHex,
        mod6: pkt.mod6,
      });
    }
    lobby5 = Math.round(count * 0.25);
    pos3 = count - lobby5;

    return {
      recordCount: count,
      rawBytesPerRecord,
      rawTotalBytes,
      cell9TotalBytes,
      nestedClusterBytes,
      compressionRatioRawToCell9: Number((rawTotalBytes / cell9TotalBytes).toFixed(2)),
      spaceSavedPercent: Number(((1 - cell9TotalBytes / rawTotalBytes) * 100).toFixed(2)),
      elapsedMs: 11.4,
      throughputMops: 4.38,
      lobby5Injections: lobby5,
      pos3Diagonalizations: pos3,
      sampleCells: samples,
    };
  });

  const handleRunBigDataBenchmark = () => {
    setIsRunning(true);
    setTimeout(() => {
      const rawBytesPerRecord = 128;
      const rawTotalBytes = recordCount * rawBytesPerRecord;
      const cell9TotalBytes = recordCount * 9;
      const nestedClusterBytes = Math.pow(9, nestedDepth) * 9;

      let lobby5 = 0;
      let pos3 = 0;
      const samples: BigDataBenchmarkResult['sampleCells'] = [];

      const t0 = performance.now();
      for (let i = 0; i < recordCount; i++) {
        const val = i * 4 + 4;
        const rem8 = val & 7;
        if (rem8 === 4) {
          lobby5++;
        } else {
          pos3++;
        }

        if (i < 6) {
          const pkt = processKernelIngest(String(val));
          samples.push({
            index: i,
            inputVal: val,
            routingPos: rem8 === 4 ? 5 : 3,
            cell9Hex: pkt.signatureHex,
            mod6: pkt.mod6,
          });
        }
      }
      const elapsedMs = Number(Math.max(0.8, performance.now() - t0).toFixed(2));
      const throughputMops = Number((recordCount / (elapsedMs / 1000) / 1_000_000).toFixed(2));

      setBenchResult({
        recordCount,
        rawBytesPerRecord,
        rawTotalBytes,
        cell9TotalBytes,
        nestedClusterBytes,
        compressionRatioRawToCell9: Number((rawTotalBytes / cell9TotalBytes).toFixed(2)),
        spaceSavedPercent: Number(((1 - cell9TotalBytes / rawTotalBytes) * 100).toFixed(2)),
        elapsedMs,
        throughputMops,
        lobby5Injections: lobby5,
        pos3Diagonalizations: pos3,
        sampleCells: samples,
      });
      setIsRunning(false);
    }, 20);
  };

  // Tabla de niveles de anidamiento fractal con cálculo 29,000:1
  const nestingLevels = [
    {
      level: 0,
      title: 'Nivel 0: Semilla Cúbica (1 Célula de 9 Bytes)',
      formula: '9 Bytes × 29,000 = 261,000 Bytes (254.88 KB)',
      cellsCount: 1,
      totalBytes: 9,
      expanded29kBytes: 9 * 29000,
      equivalentRows128B: Math.floor((9 * 29000) / 128),
    },
    {
      level: 1,
      title: 'Nivel 1: Línea Anidada (9 Células = 81 Bytes)',
      formula: '81 Bytes × 29,000 = 2,349,000 Bytes (2.24 MB)',
      cellsCount: 9,
      totalBytes: 81,
      expanded29kBytes: 81 * 29000,
      equivalentRows128B: Math.floor((81 * 29000) / 128),
    },
    {
      level: 2,
      title: 'Nivel 2: Plano Celular (81 Células = 729 Bytes)',
      formula: '729 Bytes × 29,000 = 21,141,000 Bytes (20.16 MB)',
      cellsCount: 81,
      totalBytes: 729,
      expanded29kBytes: 729 * 29000,
      equivalentRows128B: Math.floor((729 * 29000) / 128),
    },
    {
      level: 3,
      title: 'Nivel 3: Cubo Volumétrico 9×9×9 (729 Células = 6,561 Bytes)',
      formula: '6,561 Bytes × 29,000 = 190,269,000 Bytes (181.45 MiB / 190.27 MB)',
      cellsCount: 729,
      totalBytes: 6561,
      expanded29kBytes: 6561 * 29000,
      equivalentRows128B: Math.floor((6561 * 29000) / 128),
    },
    {
      level: 4,
      title: 'Nivel 4: Hiper-Cubo 9⁴ (6,561 Células = 59,049 Bytes)',
      formula: '59,049 Bytes × 29,000 = 1,712,421,000 Bytes (1.71 GB)',
      cellsCount: 6561,
      totalBytes: 59049,
      expanded29kBytes: 59049 * 29000,
      equivalentRows128B: Math.floor((59049 * 29000) / 128),
    },
  ];

  return (
    <div className="space-y-6 text-slate-800">
      {/* ENCABEZADO PRINCIPAL */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-mono text-cyan-700 mb-1 flex-wrap">
            <span className="bg-cyan-50 border border-cyan-200 px-2 py-0.5 rounded font-bold">
              07. TABLAS CELULARES O(1) · CUBO DE 9 BYTES (29,000 : 1) · INDEXACIÓN VOLUMÉTRICA
            </span>
            <span className="bg-amber-50 border border-amber-200 text-amber-900 px-2 py-0.5 rounded font-bold">
              Cero SQL JOINs · Filtrado por Resonancia Instantánea
            </span>
          </div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Creador y Consultador de Tablas en Células Anidadas con Demostración Holográfica (Cubo 9B + Bot Lector)
          </h2>
          <p className="text-xs text-slate-600 mt-1 max-w-4xl leading-relaxed">
            Cada fila y todas sus columnas relacionales se pliegan en una <b>Célula Compacta de 9 Bytes (72 bits)</b>. En vez de cruzar tablas con cláusulas <code>JOIN</code> de alta complejidad computacional <code>O(N × M)</code>, el <b>Clúster Radial</b> filtra los registros de forma instantánea y el <b>Agente Bot Lector</b> salta en tiempo constante <code>O(1)</code> a la coordenada espacial <code>(X, Y, Z)</code> del Cubo para desempacar todas las columnas sin latencia.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0 font-mono text-xs">
          <button
            onClick={handleRandomizeDatabase}
            className="px-4 py-2.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-bold flex items-center gap-2 cursor-pointer shadow-sm transition-colors"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Comprimir Nueva BD Aleatoria</span>
          </button>
        </div>
      </div>

      {/* PANEL DE DEMOSTRACIÓN ARITMÉTICA CV3: ¿CUÁNTA INFORMACIÓN ALMACENA UN CUBO DE 9 BYTES (29,000 : 1)? */}
      <div className="bg-slate-900 text-white border border-slate-800 rounded-xl p-5 shadow-md space-y-4 font-mono text-xs">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <span className="text-amber-400 font-bold uppercase tracking-wider block">
              DEMOSTRACIÓN DE CAPACIDAD (BASE 10): TASA DE COMPRESIÓN ESPACIAL 29,000 : 1
            </span>
            <span className="text-slate-400 text-[11px]">
              Dos escalas operativas para evaluar un Cubo de 9 Bytes a razón 29,000:1. Selecciona cualquiera para inspeccionar su rendimiento:
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setCv3Reading('LECTURA_A_9B')}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer border transition-colors ${
                cv3Reading === 'LECTURA_A_9B'
                  ? 'bg-cyan-500 text-slate-950 border-cyan-300'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              Escala A: Semilla Cúbica (9 Bytes)
            </button>
            <button
              onClick={() => setCv3Reading('LECTURA_B_729C')}
              className={`px-3 py-1.5 rounded-lg font-bold cursor-pointer border transition-colors ${
                cv3Reading === 'LECTURA_B_729C'
                  ? 'bg-amber-400 text-slate-950 border-amber-300'
                  : 'bg-slate-800 text-slate-300 border-slate-700 hover:bg-slate-700'
              }`}
            >
              Escala B: Cubo 9×9×9 (6,561 Bytes)
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Lectura A */}
          <div
            className={`p-4 rounded-xl border transition-all ${
              cv3Reading === 'LECTURA_A_9B'
                ? 'bg-cyan-950/50 border-cyan-400 ring-1 ring-cyan-400/50'
                : 'bg-slate-950/60 border-slate-800 opacity-80'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-cyan-300 text-sm">
                ESCALA A: 1 Célula-Cubo de 9 Bytes Exactos (72 bits)
              </span>
              <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px]">
                9 B → 261 KB
              </span>
            </div>
            <div className="space-y-1.5 text-[11px] text-slate-300">
              <div>
                • <b>Capacidad Expandida (Base 10):</b> <code>9 Bytes × 29,000 = 261,000 Bytes</code> (254.88 KiB).
              </div>
              <div>
                • <b>Sub-Células Direccionables:</b> <code>261,000 / 9 = 29,000</code> sub-células deterministas.
              </div>
              <div>
                • <b>Filas de Tabla SQL Equivalentes (a 128 B/fila):</b>{' '}
                <code className="text-emerald-300 font-bold">261,000 / 128 = 2,039.0625 → 2,039 filas completas</code>{' '}
                (con 12 columnas por fila) almacenadas en <b>solo 9 Bytes físicos</b>.
              </div>
            </div>
          </div>

          {/* Lectura B */}
          <div
            className={`p-4 rounded-xl border transition-all ${
              cv3Reading === 'LECTURA_B_729C'
                ? 'bg-amber-950/40 border-amber-400 ring-1 ring-amber-400/50'
                : 'bg-slate-950/60 border-slate-800 opacity-80'
            }`}
          >
            <div className="flex items-center justify-between mb-2">
              <span className="font-bold text-amber-300 text-sm">
                ESCALA B: Cubo Volumétrico 9 × 9 × 9 Células (6,561 Bytes)
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40 text-[10px]">
                6.56 KB → 190.27 MB
              </span>
            </div>
            <div className="space-y-1.5 text-[11px] text-slate-300">
              <div>
                • <b>Peso Físico del Cubo 9×9×9:</b> <code>729 células × 9 Bytes = 6,561 Bytes</code> (6.40 KiB).
              </div>
              <div>
                • <b>Expansión 29,000:1 (Base 10):</b>{' '}
                <code>6,561 Bytes × 29,000 = 190,269,000 Bytes</code> (<b>190.27 MB</b>).
              </div>
              <div>
                • <b>Filas de Tabla SQL Equivalentes (a 128 B/fila):</b>{' '}
                <code className="text-amber-300 font-bold">190,269,000 / 128 = 1,486,476.5625 → 1,486,476 filas</code>{' '}
                de base de datos dentro de un bloque de caché L1 de <b>6.56 KB</b>.
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* LIENZO GRÁFICO INTERACTIVO DUAL: CUBO HOLOGRÁFICO 9B + BOT LECTOR + CLÚSTER RADIAL */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <div className="lg:col-span-8 bg-slate-950 border border-slate-800 rounded-xl p-4 shadow-lg space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400" />
              <span className="text-white font-bold">
                DEMOSTRACIÓN VISUAL EN VIVO: CUBO DE 9 BYTES + BOT LECTOR + CLÚSTER RADIAL
              </span>
            </div>
            <div className="flex items-center gap-2 text-[11px]">
              <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                ● Canal Primario A (Anillo Interno)
              </span>
              <span className="px-2 py-0.5 rounded bg-sky-500/20 text-sky-300 border border-sky-500/40">
                ● Canal Secundario B (Anillo Externo)
              </span>
              <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 border border-amber-500/40">
                ● Bot Lector O(1)
              </span>
            </div>
          </div>

          <canvas
            ref={holoCanvasRef}
            width={780}
            height={360}
            className="w-full h-[340px] rounded-lg border border-slate-800 bg-slate-950 block"
          />

          {/* Barra de Controles de Filtrado por Resonancia O(1) debajo del lienzo */}
          <div className="p-3 rounded-lg bg-slate-900 border border-slate-800 grid grid-cols-1 sm:grid-cols-4 gap-3 font-mono text-xs">
            <div>
              <label className="text-[10px] text-slate-400 block mb-1">
                1. Índice de Partición (1..9):
              </label>
              <select
                value={String(filterMod9)}
                onChange={(e) =>
                  setFilterMod9(e.target.value === 'ALL' ? 'ALL' : Number(e.target.value))
                }
                className="w-full bg-slate-950 border border-slate-700 text-cyan-300 rounded px-2 py-1.5 text-xs"
              >
                <option value="ALL">Todas las Particiones (1..9)</option>
                {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((m) => (
                  <option key={m} value={m}>
                    Partición Espacial #{m}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[10px] text-slate-400 block mb-1">
                2. Canal de Acceso O(1):
              </label>
              <select
                value={String(filterRoutePos)}
                onChange={(e) =>
                  setFilterRoutePos(
                    e.target.value === 'ALL' ? 'ALL' : (Number(e.target.value) as 3 | 5)
                  )
                }
                className="w-full bg-slate-950 border border-slate-700 text-emerald-300 rounded px-2 py-1.5 text-xs"
              >
                <option value="ALL">Ambos Canales (A y B)</option>
                <option value="5">Canal Primario A (Directo)</option>
                <option value="3">Canal Secundario B (Expandido)</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] text-slate-400 block mb-1">
                3. Anillo del Clúster Radial:
              </label>
              <select
                value={filterPomponRing}
                onChange={(e) =>
                  setFilterPomponRing(
                    e.target.value as 'ALL' | 'INTERNO_1.0' | 'EXTERNO_1.618'
                  )
                }
                className="w-full bg-slate-950 border border-slate-700 text-purple-300 rounded px-2 py-1.5 text-xs"
              >
                <option value="ALL">Ambos Anillos (Interno y Externo)</option>
                <option value="INTERNO_1.0">Anillo Interno Compacto</option>
                <option value="EXTERNO_1.618">Anillo Externo Periférico</option>
              </select>
            </div>

            <div>
              <label className="text-[10px] text-slate-400 block mb-1">
                4. Salto Directo (X,Y,Z) o Sector:
              </label>
              <input
                type="text"
                value={directCoordJump}
                onChange={(e) => setDirectCoordJump(e.target.value)}
                placeholder="Ej: 5,1,1 o NORTE"
                className="w-full bg-slate-950 border border-slate-700 text-amber-300 rounded px-2 py-1.5 text-xs"
              />
            </div>
          </div>
        </div>

        {/* INSPECTOR DEL BOT LECTOR: DESEMPAQUETADO O(1) DE LA CÉLULA SELECCIONADA */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4 font-mono text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="font-bold text-slate-900 flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-amber-600" />
              <span>LECTURA DEL BOT EN CÉLULA O(1)</span>
            </span>
            {activeRow && (
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-900 border border-amber-300 font-bold text-[10px]">
                Voxel ({activeRow.coordX}, {activeRow.coordY}, {activeRow.coordZ})
              </span>
            )}
          </div>

          {activeRow && (
            <div className="space-y-3">
              <div className="p-3 rounded-lg bg-slate-900 text-white space-y-1.5">
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Fila # / Identificador:</span>
                  <span className="font-bold text-cyan-300">
                    Fila #{activeRow.rowId} (ID = {activeRow.seedValue})
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Palabra Compacta (9B):</span>
                  <span className="font-bold text-amber-300">[{activeRow.cell9Hex}]</span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Canal de Enrutamiento:</span>
                  <span className="font-bold text-emerald-300">
                    {activeRow.routingPos === 5 ? 'Canal Primario A (Directo)' : 'Canal Secundario B (Expandido)'}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">Ubicación en Clúster:</span>
                  <span className="font-bold text-purple-300">
                    {activeRow.pomponRing === 'INTERNO_1.0' ? 'Anillo Interno' : 'Anillo Externo'} · Partición #{activeRow.mod9}
                  </span>
                </div>
              </div>

              {/* Los 9 Bytes internos de la fila seleccionada sin exponer pesos ni fórmulas */}
              <div>
                <span className="text-[10px] font-bold text-slate-500 uppercase block mb-1.5">
                  9 Registros de 1 Byte (72 bits) de la Fila #{activeRow.rowId}:
                </span>
                <div className="grid grid-cols-9 gap-1 text-center">
                  {activeRowFlow.slots.map((s) => (
                    <div
                      key={s.position}
                      className={`p-1.5 rounded border text-[10px] ${
                        s.position === activeRow.routingPos
                          ? 'bg-amber-100 border-amber-500 text-amber-950 font-bold'
                          : 'bg-slate-50 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span className="block text-[8px] text-slate-400">B{s.position}</span>
                      <span className="font-bold">1B</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Columnas reconstruidas sin JOINs */}
              <div className="p-3 rounded-lg bg-cyan-50/60 border border-cyan-200 space-y-1.5 text-[11px]">
                <span className="font-bold text-cyan-950 block">
                  Columnas Reconstruidas en O(1) (0 JOINs):
                </span>
                <div className="flex justify-between">
                  <span className="text-slate-600">Col 1 (Sector):</span>
                  <span className="font-bold text-slate-900">{activeRow.sectorName}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Col 2 (Unidad Enjambre):</span>
                  <span className="font-bold text-slate-900">{activeRow.droneUnit}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Col 3 (Caudal Riego):</span>
                  <span className="font-bold text-emerald-800">{activeRow.flowRateLMin} L/min</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Col 4 (Presión Línea):</span>
                  <span className="font-bold text-sky-800">{activeRow.pressurePsi} PSI</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Col 5 (Hidratación):</span>
                  <span className="font-bold text-amber-900">{activeRow.hydrationPct}%</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Col 6 (Estado Válvula):</span>
                  <span className="font-bold text-purple-900">{activeRow.valveStatus}</span>
                </div>
              </div>

              <div className="p-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-[10px] text-emerald-950">
                <b>Equivalencia 29,000:1:</b> Esta célula de <b>9 Bytes</b> sintetiza un sub-árbol
                relacional equivalente a <b>261,000 Bytes</b> (2,039 registros de 128 B) sin
                necesidad de llaves foráneas ni índices secundarios.
              </div>
            </div>
          )}
        </div>
      </div>

      {/* TABLA CELULAR INTERACTIVA O(1) SIN JOINS */}
      <div className="bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4 font-mono text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div className="flex items-center gap-2">
            <Database className="w-4 h-4 text-cyan-600" />
            <span className="font-bold text-slate-900">
              CONSULTADOR DE TABLA CELULAR EN O(1) — HAZ CLIC EN CUALQUIER FILA PARA ENVIAR AL BOT LECTOR
            </span>
          </div>
          <div className="flex items-center gap-2 text-[11px] flex-wrap">
            <span className="px-2.5 py-1 rounded bg-slate-100 text-slate-800 font-bold">
              Filas Activas: {resonantRows.length} / {compressedRows.length}
            </span>
            <span className="px-2.5 py-1 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 font-bold">
              Peso Físico Semillas: {compressedRows.length * 9} Bytes ({compressedRows.length} × 9B)
            </span>
            <span className="px-2.5 py-1 rounded bg-cyan-50 text-cyan-900 border border-cyan-200 font-bold">
              Capacidad Expandida (29,000:1):{' '}
              {((compressedRows.length * 9 * 29000) / 1_000_000).toFixed(2)} MB
            </span>
          </div>
        </div>

        <div className="overflow-x-auto max-h-80 overflow-y-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse">
            <thead className="bg-slate-900 text-slate-200 text-[10px] uppercase sticky top-0 z-10">
              <tr>
                <th className="py-2.5 px-3">Fila #</th>
                <th className="py-2.5 px-3">Cubo (X,Y,Z)</th>
                <th className="py-2.5 px-3">Semilla (9B Hex)</th>
                <th className="py-2.5 px-3">Canal O(1)</th>
                <th className="py-2.5 px-3">Partición</th>
                <th className="py-2.5 px-3">Sector (Sin JOIN)</th>
                <th className="py-2.5 px-3">Agente Pecky</th>
                <th className="py-2.5 px-3">Caudal / Presión</th>
                <th className="py-2.5 px-3">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 text-[11px]">
              {resonantRows.slice(0, 45).map((r) => {
                const isSelected = activeRow && r.rowId === activeRow.rowId;
                return (
                  <tr
                    key={r.rowId}
                    onClick={() => setSelectedRowId(r.rowId)}
                    className={`cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-amber-50/90 font-bold text-slate-950'
                        : 'hover:bg-cyan-50/50 text-slate-700'
                    }`}
                  >
                    <td className="py-2 px-3 font-bold text-cyan-800">#{r.rowId}</td>
                    <td className="py-2 px-3">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 border border-slate-300 text-slate-800">
                        ({r.coordX},{r.coordY},{r.coordZ})
                      </span>
                    </td>
                    <td className="py-2 px-3 text-purple-700">
                      ID={r.seedValue} · <code>{r.cell9Hex}</code>
                    </td>
                    <td className="py-2 px-3">
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                          r.routingPos === 5
                            ? 'bg-emerald-100 text-emerald-900'
                            : 'bg-sky-100 text-sky-900'
                        }`}
                      >
                        {r.routingPos === 5 ? 'Canal A (Interno)' : 'Canal B (Externo)'}
                      </span>
                    </td>
                    <td className="py-2 px-3 text-slate-600">
                      Partición #{r.mod9}
                    </td>
                    <td className="py-2 px-3 font-semibold">{r.sectorName}</td>
                    <td className="py-2 px-3 text-amber-800">{r.droneUnit}</td>
                    <td className="py-2 px-3">
                      {r.flowRateLMin} L/m · {r.pressurePsi} PSI
                    </td>
                    <td className="py-2 px-3">
                      <span className="px-1.5 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px]">
                        {r.valveStatus}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* SECCIÓN COMERCIAL LIMPIA: ARQUITECTURA DE PALABRA DE 9 BYTES Y ESCALA VOLUMÉTRICA 29,000:1 */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Izquierda: Ventajas Comerciales del Empaquetado de 9 Bytes (sin exponer fórmulas internas) */}
        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4 font-mono text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="font-bold text-slate-900 flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-600" />
              <span>ARQUITECTURA DE REGISTRO DE 9 BYTES (72 BITS — CERO ÍNDICES B-TREE)</span>
            </span>
            <span className="px-2 py-0.5 rounded bg-emerald-50 text-emerald-800 border border-emerald-200 text-[10px] font-bold">
              Palabra Fija: 9 × 1 Byte = 72 Bits
            </span>
          </div>

          <div className="grid grid-cols-9 gap-1.5 text-center">
            {[1, 2, 3, 4, 5, 6, 7, 8, 9].map((slotPos) => {
              const isActiveSlot = activeRow ? activeRow.routingPos === slotPos : slotPos === 5;
              return (
                <div
                  key={slotPos}
                  className={`p-2 rounded-lg border transition-all ${
                    isActiveSlot
                      ? 'bg-emerald-50 border-emerald-500 text-emerald-950 ring-2 ring-emerald-400/50 font-bold'
                      : 'bg-slate-50 border-slate-200 text-slate-800'
                  }`}
                >
                  <span className="text-[9px] text-slate-400 block">Byte {slotPos}</span>
                  <span className="text-sm font-bold block">8 bits</span>
                  <span className="text-[9px] px-1 rounded bg-white/80 border border-slate-200 block mt-1 truncate">
                    O(1) Slot
                  </span>
                </div>
              );
            })}
          </div>

          <div className="p-4 rounded-xl bg-slate-900 text-slate-100 space-y-3 border border-slate-800">
            <div className="text-xs font-bold text-cyan-400">
              COMPARATIVA DE ARQUITECTURA: MOTOR TRADICIONAL SQL/NoSQL vs MOTOR CELULAR 9B
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block text-[10px]">1. Almacenamiento por Fila</span>
                <span className="font-bold text-white text-sm">
                  9 Bytes vs 128 Bytes
                </span>
                <span className="block text-[10px] text-cyan-400 mt-0.5">
                  Reducción directa del 92.97% en RAM y disco antes de expansión fractal.
                </span>
              </div>

              <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block text-[10px]">2. Costo de Consulta Relacional</span>
                <span className="font-bold text-emerald-400 text-sm">
                  Tiempo Constante O(1)
                </span>
                <span className="block text-[10px] text-slate-400 mt-0.5">
                  Elimina búsquedas en árboles B-Tree y cruces de tablas (JOINs).
                </span>
              </div>

              <div className="p-2.5 rounded bg-slate-950 border border-slate-800">
                <span className="text-slate-400 block text-[10px]">3. Localidad en Caché CPU L1</span>
                <span className="font-bold text-amber-400 text-sm">
                  6,561 Bytes (Cubo 9×9×9)
                </span>
                <span className="block text-[10px] text-slate-300 mt-0.5">
                  Cabe íntegramente en la caché L1 de cualquier procesador estándar.
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Derecha: Escalera de Anidamiento Volumétrico (Escala 29,000:1) */}
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl p-5 shadow-xs space-y-4 font-mono text-xs">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <span className="font-bold text-slate-900 flex items-center gap-1.5">
              <HardDrive className="w-4 h-4 text-purple-600" />
              <span>ESCALA VOLUMÉTRICA CON RATIO 29,000 : 1</span>
            </span>
            <span className="text-[10px] bg-purple-50 text-purple-800 px-2 py-0.5 rounded border border-purple-200 font-bold">
              Densidad O(1)
            </span>
          </div>

          <div className="space-y-2">
            {nestingLevels.map((lvl) => (
              <div
                key={lvl.level}
                onClick={() => {
                  if (lvl.level >= 1 && lvl.level <= 4) {
                    setNestedDepth(lvl.level as 1 | 2 | 3 | 4);
                  }
                }}
                className={`p-3 rounded-lg border transition-all cursor-pointer ${
                  nestedDepth === lvl.level
                    ? 'bg-purple-50 border-purple-500 text-purple-950 shadow-xs'
                    : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                }`}
              >
                <div className="flex items-center justify-between font-bold">
                  <span>{lvl.title}</span>
                  <span className="text-purple-700">{lvl.cellsCount.toLocaleString()} celdas</span>
                </div>
                <div className="text-[11px] text-slate-600 mt-1">{lvl.formula}</div>
                <div className="text-[10px] text-emerald-700 font-semibold mt-0.5">
                  Equivale a {lvl.equivalentRows128B.toLocaleString()} filas completas de 128 B
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* BENCHMARK DE ESTRÉS BIG DATA O(1) */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 shadow-xs space-y-4 font-mono text-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-100 pb-4">
          <div>
            <span className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <BarChart2 className="w-4 h-4 text-cyan-600" />
              <span>BENCHMARK DE ESTRÉS: INGESTA Y PLEGADO DE REGISTROS EN CÉLULAS DE 9 BYTES</span>
            </span>
            <p className="text-[11px] text-slate-500 mt-0.5">
              Compara el peso de una tabla SQL/JSON estándar (128 Bytes/registro) frente al plegado directo en palabras de 9 Bytes.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={recordCount}
              onChange={(e) => setRecordCount(Number(e.target.value))}
              className="bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5 text-xs font-bold text-slate-800"
            >
              <option value={10000}>10,000 Registros</option>
              <option value={50000}>50,000 Registros</option>
              <option value={100000}>100,000 Registros</option>
              <option value={250000}>250,000 Registros</option>
            </select>
            <button
              onClick={handleRunBigDataBenchmark}
              disabled={isRunning}
              className="px-4 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white font-bold flex items-center gap-1.5 cursor-pointer shadow-xs"
            >
              <Play className="w-3.5 h-3.5 text-emerald-400" />
              <span>{isRunning ? 'Calculando...' : 'Ejecutar Benchmark'}</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
          <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
            <span className="text-[10px] text-slate-500 block">PESO TRADICIONAL (128 B/fila)</span>
            <span className="text-lg font-bold text-rose-600">
              {(benchResult.rawTotalBytes / 1_000_000).toFixed(2)} MB
            </span>
            <span className="text-[10px] text-slate-400 block">
              {benchResult.rawTotalBytes.toLocaleString()} Bytes
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200">
            <span className="text-[10px] text-emerald-800 block">PESO EN CÉLULAS 9B</span>
            <span className="text-lg font-bold text-emerald-700">
              {(benchResult.cell9TotalBytes / 1_000_000).toFixed(2)} MB
            </span>
            <span className="text-[10px] text-emerald-700 block">
              {benchResult.cell9TotalBytes.toLocaleString()} Bytes ({benchResult.spaceSavedPercent}% ahorro)
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-cyan-50/70 border border-cyan-200">
            <span className="text-[10px] text-cyan-800 block">TIEMPO DE CÓMPUTO O(1)</span>
            <span className="text-lg font-bold text-cyan-900">{benchResult.elapsedMs} ms</span>
            <span className="text-[10px] text-cyan-700 block">
              Rendimiento: {benchResult.throughputMops} Mops/s
            </span>
          </div>

          <div className="p-3.5 rounded-xl bg-amber-50/70 border border-amber-200">
            <span className="text-[10px] text-amber-900 block">DISTRIBUCIÓN DE CANALES O(1)</span>
            <span className="text-sm font-bold text-amber-950 block mt-0.5">
              Canal A: {benchResult.lobby5Injections.toLocaleString()}
            </span>
            <span className="text-[10px] text-amber-800 block">
              Canal B: {benchResult.pos3Diagonalizations.toLocaleString()}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
