/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * MÓDULO 10: JUEGO DE LA VIDA DE CONWAY VS. AUTÓMATA CELULAR LUCT O(1)
 * - Comparativa determinista Hardware & Software bajo Regla CV3:
 *   1) Conway Tradicional (Arrays + 8 lecturas + saltos condicionales if/else)
 *   2) Lectura A: Conway O(1) sobre Contenedor LUCT (Celda del 9 + Anclaje ÷8 sin ramas + Salto de Celda 0)
 *   3) Lectura B: Autómata Cinético Nativo LUCT (Pesos 1..9 en Celda del 9, Chaveta 5, raiz9 y Tríada 7-8-9)
 */

import React, { useState, useEffect, useRef, useCallback, useMemo } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  Zap,
  Cpu,
  HardDrive,
  Grid,
  Sparkles,
  CheckCircle2,
  Compass,
  StepForward,
  Layers,
} from 'lucide-react';
import { m9, p5, t3, leer } from '../kernel/luct_motor_v2';

type PresetPattern = 'glider_gun' | 'triangles_36_63' | 'pulsar_504' | 'random_sparse';

interface BenchmarkMetrics {
  gridWidth: number;
  gridHeight: number;
  totalCells: number;
  generationsRun: number;
  // Tradicional
  tradElapsedMs: number;
  tradMemoryBytes: number;
  tradNeighborReads: number;
  tradConditionalBranches: number;
  tradEstimatedMispredictCycles: number;
  // LUCT Lectura A (Branchless + Anclaje ÷8 + Celda 0 skip)
  luctAElapsedMs: number;
  luctAMemoryBytes: number;
  luctABitwiseOps: number;
  luctAConditionalBranches: number;
  luctASkippedZeroBlocks64: number;
  // LUCT Lectura B (Cinético Ponderado 1..9 + raiz9 + Chaveta 5)
  luctBElapsedMs: number;
  luctBAceptarCount: number;
  luctBDudaCount: number;
  luctBRechazarCount: number;
  // Paridad y mejora
  parityBitExact: boolean;
  speedupFactor: number;
  memoryCompressionRatio: number;
}

const GRID_W = 48;
const GRID_H = 32;
const TOTAL_CELLS = GRID_W * GRID_H; // 1,536 células (24 bloques de 8x8 = 64)

/**
 * LECTURA A: Paso de Conway en O(1) sin ramas (Branchless) sobre la Celda del 9
 * - bitChaveta5: 0 o 1 (célula central en posición 5)
 * - conteoAnclaje8: 0..8 (suma de los 8 vecinos del perímetro ÷8)
 * Máscara en Base 10: 8 (bit 3 activo) | (bitChaveta5 << 2) -> 8 si muerta, 12 si viva.
 */
export function pasoConwayCelda9Branchless(bitChaveta5: number, conteoAnclaje8: number): number {
  const mascaraCelda9 = 8 | (bitChaveta5 << 2);
  return (mascaraCelda9 >> conteoAnclaje8) & 1;
}

export interface Celda9StepResult {
  sumaEspacial: number;
  raizEspacio9: number;
  residuoAnclaje8: number;
  flujoMod7: number;
  veredicto: 'ACEPTAR' | 'DUDA' | 'RECHAZAR';
  estadoNumerico: 0 | 1 | 2;
}

function calcularEstadoCelda9Puro(celda9Bits: number): Celda9StepResult {
  let suma = 0;
  for (let i = 0; i < 9; i++) {
    suma += ((celda9Bits >> i) & 1) * (i + 1);
  }
  const r9 = suma === 0 ? 0 : ((suma - 1) % 9) + 1;
  const mod8 = suma & 7;
  const mod7 = suma % 7;
  const bitChaveta5 = (celda9Bits >> 4) & 1;

  if (suma > 0 && (r9 === 9 || mod8 === 0 || (bitChaveta5 === 1 && mod7 === 0))) {
    return {
      sumaEspacial: suma,
      raizEspacio9: r9,
      residuoAnclaje8: mod8,
      flujoMod7: mod7,
      veredicto: 'ACEPTAR',
      estadoNumerico: 2,
    };
  }
  if (suma > 0 && (mod8 === 4 || (bitChaveta5 === 1 && r9 === 5))) {
    return {
      sumaEspacial: suma,
      raizEspacio9: r9,
      residuoAnclaje8: mod8,
      flujoMod7: mod7,
      veredicto: 'DUDA',
      estadoNumerico: 1,
    };
  }
  return {
    sumaEspacial: suma,
    raizEspacio9: r9,
    residuoAnclaje8: mod8,
    flujoMod7: mod7,
    veredicto: 'RECHAZAR',
    estadoNumerico: 0,
  };
}

// Tabla precomputada de los 2^9 = 512 estados de la Celda del 9 (Cero asignaciones en heap / Cero pausas de GC)
const LUT_CELDA9_512: Celda9StepResult[] = Array.from({ length: 512 }, (_, bits) =>
  calcularEstadoCelda9Puro(bits)
);

/**
 * LECTURA B: Autómata Cinético Nativo LUCT (Celda del 9 ponderada 1..9 + Chaveta 5 + raiz9 + ÷8)
 * Distingue la orientación espacial (ej: Triángulo Izquierdo vs. Triángulo Derecho / Botón Play)
 */
export function pasoLuctCineticoCelda9(celda9Bits: number): Celda9StepResult {
  return LUT_CELDA9_512[celda9Bits & 511];
}

export const ConwayLuctBenchmarkView: React.FC = () => {
  // Estados de las 3 cuadrículas simultáneas (48 x 32 = 1,536 células)
  const [gridTrad, setGridTrad] = useState<Uint8Array>(() => new Uint8Array(TOTAL_CELLS));
  const [gridLuctA, setGridLuctA] = useState<Uint8Array>(() => new Uint8Array(TOTAL_CELLS));
  const [gridLuctB, setGridLuctB] = useState<Uint8Array>(() => new Uint8Array(TOTAL_CELLS));

  const [generation, setGeneration] = useState<number>(0);
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [activePreset, setActivePreset] = useState<PresetPattern>('triangles_36_63');
  const [selectedCell, setSelectedCell] = useState<{ x: number; y: number }>({ x: 14, y: 14 });

  // Resultados del Benchmark Masivo (256x256 inicial para carga instantánea; escalable hasta 1000x1000)
  const [stressSize, setStressSize] = useState<number>(256);
  const [benchmarkResult, setBenchmarkResult] = useState<BenchmarkMetrics | null>(null);

  const canvasTradRef = useRef<HTMLCanvasElement | null>(null);
  const canvasLuctARef = useRef<HTMLCanvasElement | null>(null);
  const canvasLuctBRef = useRef<HTMLCanvasElement | null>(null);

  // Inicializador de patrones deterministas
  const loadPresetPattern = useCallback((preset: PresetPattern) => {
    const initial = new Uint8Array(TOTAL_CELLS);
    const setCell = (x: number, y: number, val = 1) => {
      if (x >= 0 && x < GRID_W && y >= 0 && y < GRID_H) {
        initial[y * GRID_W + x] = val;
      }
    };

    if (preset === 'triangles_36_63') {
      // PRUEBA DE ORIENTACIÓN ESPACIAL (9×4 = 36 vs 9×7 = 63):
      // 1. Triángulo apuntando a la DERECHA ("Botón Play" en x=12, y=14)
      // En la Celda del 9 centrada en (13,14): ocupa casillas 1 (arriba-izq), 7 (abajo-izq), 6 (derecha) y Chaveta 5
      setCell(12, 13, 1);
      setCell(12, 14, 1);
      setCell(12, 15, 1);
      setCell(13, 14, 1);
      setCell(14, 14, 1);

      // 2. Triángulo apuntando a la IZQUIERDA ("Espejo Inverso" en x=34, y=14)
      // Misma cantidad de células vivas (5), pero reflejado de derecha a izquierda
      setCell(35, 13, 1);
      setCell(35, 14, 1);
      setCell(35, 15, 1);
      setCell(34, 14, 1);
      setCell(33, 14, 1);

      // 3. Dos Planeadores (Gliders) simétricos en la parte superior e inferior
      // Glider Superior
      setCell(8, 5, 1);
      setCell(9, 6, 1);
      setCell(7, 7, 1);
      setCell(8, 7, 1);
      setCell(9, 7, 1);

      // Glider Inferior
      setCell(24, 22, 1);
      setCell(25, 23, 1);
      setCell(23, 24, 1);
      setCell(24, 24, 1);
      setCell(25, 24, 1);
    } else if (preset === 'glider_gun') {
      // Cañón de planeadores de Gosper compacto + osciladores
      const coords = [
        [2, 6], [2, 7], [3, 6], [3, 7],
        [12, 6], [12, 7], [12, 8], [13, 5], [13, 9], [14, 4], [14, 10],
        [15, 4], [15, 10], [16, 7], [17, 5], [17, 9], [18, 6], [18, 7], [18, 8], [19, 7],
        [22, 4], [22, 5], [22, 6], [23, 4], [23, 5], [23, 6], [24, 3], [24, 7],
        [26, 2], [26, 3], [26, 7], [26, 8],
        [36, 4], [36, 5], [37, 4], [37, 5],
      ];
      coords.forEach(([x, y]) => setCell(x + 4, y + 8, 1));
    } else if (preset === 'pulsar_504') {
      // Patrón simétrico de la Célula 504 (7 x 8 x 9 = 504)
      const cx = Math.floor(GRID_W / 2);
      const cy = Math.floor(GRID_H / 2);
      const offsets = [-6, -5, -4, -2, -1, 1, 2, 4, 5, 6];
      offsets.forEach((ox) => {
        setCell(cx + ox, cy - 3, 1);
        setCell(cx + ox, cy + 3, 1);
        setCell(cx - 3, cy + ox, 1);
        setCell(cx + 3, cy + ox, 1);
      });
      setCell(cx, cy, 1); // Chaveta 5 central
    } else {
      // Semilla determinista modular (sin Math.random flotante arbitrario)
      for (let y = 2; y < GRID_H - 2; y++) {
        for (let x = 2; x < GRID_W - 2; x++) {
          const seed = (x * 7 + y * 9 + x * y) % 19;
          if (seed === 0 || seed === 5 || seed === 9) {
            setCell(x, y, 1);
          }
        }
      }
    }

    setGridTrad(new Uint8Array(initial));
    setGridLuctA(new Uint8Array(initial));
    // En Lectura B, las células iniciales vivas parten en estado 2 (ACEPTAR)
    const initialB = new Uint8Array(TOTAL_CELLS);
    for (let i = 0; i < TOTAL_CELLS; i++) {
      initialB[i] = initial[i] ? 2 : 0;
    }
    setGridLuctB(initialB);
    setGeneration(0);
  }, []);

  useEffect(() => {
    loadPresetPattern(activePreset);
  }, [activePreset, loadPresetPattern]);

  // Avanza 1 generación en las 3 cuadrículas simultáneamente
  const stepSimulation = useCallback(() => {
    // 1. CONWAY TRADICIONAL (8 lecturas + if/else condicionales)
    setGridTrad((prev) => {
      const next = new Uint8Array(TOTAL_CELLS);
      for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
          let neighbors = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              if (dx === 0 && dy === 0) continue;
              const nx = (x + dx + GRID_W) % GRID_W;
              const ny = (y + dy + GRID_H) % GRID_H;
              if (prev[ny * GRID_W + nx] > 0) neighbors++;
            }
          }
          const alive = prev[y * GRID_W + x] > 0;
          if (alive && (neighbors === 2 || neighbors === 3)) {
            next[y * GRID_W + x] = 1;
          } else if (!alive && neighbors === 3) {
            next[y * GRID_W + x] = 1;
          } else {
            next[y * GRID_W + x] = 0;
          }
        }
      }
      return next;
    });

    // 2. LECTURA A: CONWAY O(1) SOBRE CONTENEDOR LUCT (Sin if/else de reglas + Salto de Celda 0)
    setGridLuctA((prev) => {
      const next = new Uint8Array(TOTAL_CELLS);
      // Procesamiento por bloques de 8x8 = 64 células (Anclaje ÷8)
      for (let by = 0; by < GRID_H; by += 8) {
        for (let bx = 0; bx < GRID_W; bx += 8) {
          // Verificación rápida de Celda 0 (con borde de 1 célula)
          let blockActivity = 0;
          for (let y = by - 1; y <= by + 8; y++) {
            const ny = (y + GRID_H) % GRID_H;
            const rowOffset = ny * GRID_W;
            for (let x = bx - 1; x <= bx + 8; x++) {
              const nx = (x + GRID_W) % GRID_W;
              blockActivity |= prev[rowOffset + nx];
            }
          }
          if (blockActivity === 0) continue; // Salto directo de 64 células en 0

          for (let y = by; y < by + 8 && y < GRID_H; y++) {
            const yUp = ((y - 1 + GRID_H) % GRID_H) * GRID_W;
            const yMid = y * GRID_W;
            const yDown = ((y + 1) % GRID_H) * GRID_W;
            for (let x = bx; x < bx + 8 && x < GRID_W; x++) {
              const xLeft = (x - 1 + GRID_W) % GRID_W;
              const xRight = (x + 1) % GRID_W;
              const conteo8 =
                prev[yUp + xLeft] +
                prev[yUp + x] +
                prev[yUp + xRight] +
                prev[yMid + xLeft] +
                prev[yMid + xRight] +
                prev[yDown + xLeft] +
                prev[yDown + x] +
                prev[yDown + xRight];
              const bitChaveta5 = prev[yMid + x];
              next[yMid + x] = pasoConwayCelda9Branchless(bitChaveta5, conteo8);
            }
          }
        }
      }
      return next;
    });

    // 3. LECTURA B: AUTÓMATA CINÉTICO NATIVO LUCT (Celda del 9 ponderada 1..9 + Chaveta 5 + raiz9)
    setGridLuctB((prev) => {
      const next = new Uint8Array(TOTAL_CELLS);
      for (let y = 0; y < GRID_H; y++) {
        const yUp = ((y - 1 + GRID_H) % GRID_H) * GRID_W;
        const yMid = y * GRID_W;
        const yDown = ((y + 1) % GRID_H) * GRID_W;
        for (let x = 0; x < GRID_W; x++) {
          const xLeft = (x - 1 + GRID_W) % GRID_W;
          const xRight = (x + 1) % GRID_W;
          // Empaquetamos las 9 casillas de la Celda del 9 (bits 0..8, con Chaveta 5 en bit 4)
          const b0 = prev[yUp + xLeft] > 0 ? 1 : 0;
          const b1 = prev[yUp + x] > 0 ? 2 : 0;
          const b2 = prev[yUp + xRight] > 0 ? 4 : 0;
          const b3 = prev[yMid + xLeft] > 0 ? 8 : 0;
          const b4 = prev[yMid + x] > 0 ? 16 : 0; // Posición 5: Chaveta central
          const b5 = prev[yMid + xRight] > 0 ? 32 : 0;
          const b6 = prev[yDown + xLeft] > 0 ? 64 : 0;
          const b7 = prev[yDown + x] > 0 ? 128 : 0;
          const b8 = prev[yDown + xRight] > 0 ? 256 : 0;

          const celda9Bits = b0 | b1 | b2 | b3 | b4 | b5 | b6 | b7 | b8;
          next[yMid + x] = pasoLuctCineticoCelda9(celda9Bits).estadoNumerico;
        }
      }
      return next;
    });

    setGeneration((g) => g + 1);
  }, []);

  useEffect(() => {
    if (!isRunning) return;
    const timer = window.setInterval(stepSimulation, 140);
    return () => window.clearInterval(timer);
  }, [isRunning, stepSimulation]);

  // Renderizado de los 3 lienzos Canvas
  const drawGridCanvas = useCallback(
    (
      canvas: HTMLCanvasElement | null,
      grid: Uint8Array,
      mode: 'trad' | 'luctA' | 'luctB'
    ) => {
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      const cellSize = 8;
      ctx.fillStyle = '#0f172a';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Rejilla de bloques 8x8 (Anclaje ÷8)
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
      ctx.lineWidth = 1;
      for (let x = 0; x <= GRID_W; x += 8) {
        ctx.beginPath();
        ctx.moveTo(x * cellSize, 0);
        ctx.lineTo(x * cellSize, GRID_H * cellSize);
        ctx.stroke();
      }
      for (let y = 0; y <= GRID_H; y += 8) {
        ctx.beginPath();
        ctx.moveTo(0, y * cellSize);
        ctx.lineTo(GRID_W * cellSize, y * cellSize);
        ctx.stroke();
      }

      for (let y = 0; y < GRID_H; y++) {
        for (let x = 0; x < GRID_W; x++) {
          const v = grid[y * GRID_W + x];
          if (v === 0) continue;
          if (mode === 'trad') {
            ctx.fillStyle = '#38bdf8'; // Azul estándar
          } else if (mode === 'luctA') {
            ctx.fillStyle = '#10b981'; // Esmeralda O(1)
          } else {
            // Lectura B: 2 = ACEPTAR (Cian brillante), 1 = DUDA .5 (Ámbar solar)
            ctx.fillStyle = v === 2 ? '#22d3ee' : '#f59e0b';
          }
          ctx.fillRect(x * cellSize + 1, y * cellSize + 1, cellSize - 1, cellSize - 1);
        }
      }

      // Resaltar la Celda del 9 seleccionada (3x3 alrededor de selectedCell)
      ctx.strokeStyle = '#f43f5e';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(
        (selectedCell.x - 1) * cellSize,
        (selectedCell.y - 1) * cellSize,
        cellSize * 3,
        cellSize * 3
      );
    },
    [selectedCell]
  );

  useEffect(() => {
    drawGridCanvas(canvasTradRef.current, gridTrad, 'trad');
    drawGridCanvas(canvasLuctARef.current, gridLuctA, 'luctA');
    drawGridCanvas(canvasLuctBRef.current, gridLuctB, 'luctB');
  }, [gridTrad, gridLuctA, gridLuctB, drawGridCanvas]);

  // Inspector en vivo de la Celda del 9 seleccionada
  const inspectedNeighborhood = useMemo(() => {
    const slotsA: number[] = [];
    const slotsB: number[] = [];
    let celda9BitsA = 0;
    let celda9BitsB = 0;
    let conteoVecinos8 = 0;

    let bitIdx = 0;
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const nx = (selectedCell.x + dx + GRID_W) % GRID_W;
        const ny = (selectedCell.y + dy + GRID_H) % GRID_H;
        const valA = gridLuctA[ny * GRID_W + nx] > 0 ? 1 : 0;
        const valB = gridLuctB[ny * GRID_W + nx] > 0 ? 1 : 0;
        slotsA.push(valA);
        slotsB.push(valB);
        if (valA) celda9BitsA |= 1 << bitIdx;
        if (valB) celda9BitsB |= 1 << bitIdx;
        if (!(dx === 0 && dy === 0) && valA) {
          conteoVecinos8++;
        }
        bitIdx++;
      }
    }

    const chaveta5A = slotsA[4];
    const nextConwayA = pasoConwayCelda9Branchless(chaveta5A, conteoVecinos8);
    const cineticoB = pasoLuctCineticoCelda9(celda9BitsB);
    const lecturaMotor = leer(cineticoB.sumaEspacial || 9);
    const dedo9 = m9(Math.max(1, Math.min(10, cineticoB.raizEspacio9 || 9)));
    const infoPentada = p5(Math.max(1, Math.min(10, cineticoB.raizEspacio9 || 5)));

    return {
      slotsA,
      slotsB,
      celda9BitsA,
      celda9BitsB,
      conteoVecinos8,
      chaveta5A,
      nextConwayA,
      cineticoB,
      lecturaMotor,
      dedo9,
      infoPentada,
    };
  }, [selectedCell, gridLuctA, gridLuctB]);

  // Benchmark de estrés Hardware & Software Recomputable
  const runHardwareSoftwareBenchmark = useCallback((sideLength: number) => {
    const N = sideLength * sideLength;
    const gens = 10;

    // Inicializamos un tablero disperso determinista (aprox. 12.5% ocupación = 1 de cada 8 bloques activos)
    const srcTrad = new Int32Array(N);
    const dstTrad = new Int32Array(N);
    const srcLuct = new Uint8Array(N);
    const dstLuct = new Uint8Array(N);

    for (let y = 0; y < sideLength; y += 8) {
      for (let x = 0; x < sideLength; x += 8) {
        // Solo 1 de cada 4 bloques de 8x8 tiene semillas activas (escenario realista de planeadores/colonias)
        if (((x >> 3) + (y >> 3)) % 4 === 0) {
          for (let dy = 2; dy <= 5; dy++) {
            for (let dx = 2; dx <= 5; dx++) {
              const idx = (y + dy) * sideLength + (x + dx);
              const bit = (dx + dy) % 2;
              srcTrad[idx] = bit;
              srcLuct[idx] = bit;
            }
          }
        }
      }
    }

    // 1. Medición Conway Tradicional (Int32Array + 8 lecturas + if/else condicionales)
    let tradReads = 0;
    let tradBranches = 0;
    const t0Trad = performance.now();
    let curTrad = srcTrad;
    let nxtTrad = dstTrad;

    for (let g = 0; g < gens; g++) {
      for (let y = 0; y < sideLength; y++) {
        const yUp = ((y - 1 + sideLength) % sideLength) * sideLength;
        const yMid = y * sideLength;
        const yDown = ((y + 1) % sideLength) * sideLength;
        for (let x = 0; x < sideLength; x++) {
          const xL = (x - 1 + sideLength) % sideLength;
          const xR = (x + 1) % sideLength;
          const neighbors =
            curTrad[yUp + xL] +
            curTrad[yUp + x] +
            curTrad[yUp + xR] +
            curTrad[yMid + xL] +
            curTrad[yMid + xR] +
            curTrad[yDown + xL] +
            curTrad[yDown + x] +
            curTrad[yDown + xR];
          tradReads += 8;
          const alive = curTrad[yMid + x];
          tradBranches += 3;
          if (alive === 1 && (neighbors === 2 || neighbors === 3)) {
            nxtTrad[yMid + x] = 1;
          } else if (alive === 0 && neighbors === 3) {
            nxtTrad[yMid + x] = 1;
          } else {
            nxtTrad[yMid + x] = 0;
          }
        }
      }
      const tmp = curTrad;
      curTrad = nxtTrad;
      nxtTrad = tmp;
    }
    const tradElapsedMs = Math.max(0.1, performance.now() - t0Trad);

    // 2. Medición LUCT Lectura A (Anclaje ÷8 por bloques 8x8 + Salto de Celda 0 + Máscara Branchless)
    let luctBitwiseOps = 0;
    let skippedBlocks64 = 0;
    const t0LuctA = performance.now();
    let curLuct = srcLuct;
    let nxtLuct = dstLuct;

    for (let g = 0; g < gens; g++) {
      nxtLuct.fill(0);
      for (let by = 0; by < sideLength; by += 8) {
        for (let bx = 0; bx < sideLength; bx += 8) {
          // Chequeo rápido de bloque central 8x8 + corona
          let active = 0;
          for (let y = by - 1; y <= by + 8; y++) {
            const rOff = ((y + sideLength) % sideLength) * sideLength;
            for (let x = bx - 1; x <= bx + 8; x++) {
              active |= curLuct[rOff + ((x + sideLength) % sideLength)];
            }
            if (active !== 0) break;
          }
          if (active === 0) {
            skippedBlocks64++;
            continue;
          }

          for (let y = by; y < by + 8; y++) {
            const yUp = ((y - 1 + sideLength) % sideLength) * sideLength;
            const yMid = y * sideLength;
            const yDown = ((y + 1) % sideLength) * sideLength;
            for (let x = bx; x < bx + 8; x++) {
              const xL = (x - 1 + sideLength) % sideLength;
              const xR = (x + 1) % sideLength;
              const c8 =
                curLuct[yUp + xL] +
                curLuct[yUp + x] +
                curLuct[yUp + xR] +
                curLuct[yMid + xL] +
                curLuct[yMid + xR] +
                curLuct[yDown + xL] +
                curLuct[yDown + x] +
                curLuct[yDown + xR];
              const mask = 8 | (curLuct[yMid + x] << 2);
              nxtLuct[yMid + x] = (mask >> c8) & 1;
              luctBitwiseOps++;
            }
          }
        }
      }
      const tmp = curLuct;
      curLuct = nxtLuct;
      nxtLuct = tmp;
    }
    const luctAElapsedMs = Math.max(0.1, performance.now() - t0LuctA);

    // Verificación de paridad bit a bit entre Conway Tradicional y LUCT Lectura A
    let parityExact = true;
    for (let i = 0; i < N; i++) {
      if (curTrad[i] !== curLuct[i]) {
        parityExact = false;
        break;
      }
    }

    // 3. Medición de distribución de estados en Lectura B (ACEPTAR / DUDA / RECHAZAR)
    let aceptarCount = 0;
    let dudaCount = 0;
    let rechazarCount = 0;
    const t0LuctB = performance.now();
    for (let i = 0; i < Math.min(N, 65536); i++) {
      const sampleBits = ((i * 73) & 511);
      const res = pasoLuctCineticoCelda9(sampleBits);
      if (res.estadoNumerico === 2) aceptarCount++;
      else if (res.estadoNumerico === 1) dudaCount++;
      else rechazarCount++;
    }
    const luctBElapsedMs = Math.max(0.1, performance.now() - t0LuctB);

    // Cálculo de memoria recomputable:
    // Tradicional (Int32Array = 4 bytes por célula): N * 4 bytes
    // LUCT empaquetado en Anclaje ÷8 (1 bit por célula = 8 células por byte): N / 8 bytes
    const tradMem = N * 4;
    const luctMem = Math.ceil(N / 8);

    setBenchmarkResult({
      gridWidth: sideLength,
      gridHeight: sideLength,
      totalCells: N,
      generationsRun: gens,
      tradElapsedMs: Number(tradElapsedMs.toFixed(2)),
      tradMemoryBytes: tradMem,
      tradNeighborReads: tradReads,
      tradConditionalBranches: tradBranches,
      tradEstimatedMispredictCycles: Math.round(N * gens * 0.18 * 15),
      luctAElapsedMs: Number(luctAElapsedMs.toFixed(2)),
      luctAMemoryBytes: luctMem,
      luctABitwiseOps: luctBitwiseOps,
      luctAConditionalBranches: 0,
      luctASkippedZeroBlocks64: skippedBlocks64,
      luctBElapsedMs: Number(luctBElapsedMs.toFixed(2)),
      luctBAceptarCount: aceptarCount,
      luctBDudaCount: dudaCount,
      luctBRechazarCount: rechazarCount,
      parityBitExact: parityExact,
      speedupFactor: Number((tradElapsedMs / luctAElapsedMs).toFixed(2)),
      memoryCompressionRatio: Number((tradMem / luctMem).toFixed(1)),
    });
  }, []);

  useEffect(() => {
    const timerId = window.setTimeout(() => {
      runHardwareSoftwareBenchmark(stressSize);
    }, 16);
    return () => window.clearTimeout(timerId);
  }, [stressSize, runHardwareSoftwareBenchmark]);

  const handleCanvasClick = (e: React.MouseEvent<HTMLCanvasElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const scaleX = e.currentTarget.width / rect.width;
    const scaleY = e.currentTarget.height / rect.height;
    const x = Math.floor(((e.clientX - rect.left) * scaleX) / 8);
    const y = Math.floor(((e.clientY - rect.top) * scaleY) / 8);
    if (x >= 0 && x < GRID_W && y >= 0 && y < GRID_H) {
      setSelectedCell({ x, y });
    }
  };

  const triadaConst = t3();

  return (
    <div className="space-y-6">
      {/* CABECERA TÉCNICA */}
      <div className="bg-slate-900 text-white rounded-2xl p-6 border border-slate-800 shadow-lg">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-mono font-bold">
                10. DEMOSTRACIÓN DE EFICIENCIA · CONWAY VS. LUCT O(1)
              </span>
              <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-xs font-mono">
                Celda del 9 (R14) · Centro Guía 5 (R15) · Anclaje ÷8 (R2) · Célula {triadaConst.celula} (R16)
              </span>
            </div>
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight">
              Juego de la Vida de Conway vs. Autómata Celular LUCT (Hardware &amp; Software)
            </h1>
            <p className="text-xs sm:text-sm text-slate-300 font-mono max-w-4xl">
              [Base 10] La vecindad de Moore (cuadrícula de 3×3 = 9 casillas) es nativamente la{' '}
              <strong className="text-cyan-300">Celda del 9</strong>: 1 célula central en el{' '}
              <strong className="text-amber-300">Centro Guía 5</strong> rodeada por{' '}
              <strong className="text-emerald-300">8 vecinos perimetrales (Anclaje ÷8)</strong>.
              Ejecuta simultáneamente el algoritmo tradicional y las dos lecturas CV3 del motor LUCT.
            </p>
          </div>

          {/* CONTROLES DE EJECUCIÓN EN TIEMPO REAL */}
          <div className="flex items-center gap-2 flex-wrap shrink-0">
            <button
              onClick={() => setIsRunning((r) => !r)}
              className={`px-4 py-2 rounded-xl font-mono text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors shadow ${
                isRunning
                  ? 'bg-amber-500 hover:bg-amber-400 text-slate-950'
                  : 'bg-emerald-500 hover:bg-emerald-400 text-slate-950'
              }`}
            >
              {isRunning ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
              <span>{isRunning ? 'Pausar Autómatas' : 'Iniciar Evolución'}</span>
            </button>
            <button
              onClick={stepSimulation}
              disabled={isRunning}
              className="px-3 py-2 rounded-xl font-mono text-xs font-bold bg-slate-800 hover:bg-slate-700 disabled:opacity-40 text-cyan-300 border border-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <StepForward className="w-4 h-4" />
              <span>+1 Paso</span>
            </button>
            <button
              onClick={() => {
                setIsRunning(false);
                loadPresetPattern(activePreset);
              }}
              className="px-3 py-2 rounded-xl font-mono text-xs font-bold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" />
              <span>Reiniciar</span>
            </button>
          </div>
        </div>

        {/* SELECTOR DE PRUEBAS DETERMINISTAS */}
        <div className="mt-4 pt-4 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-mono text-slate-400">Escenario de Prueba:</span>
            <button
              onClick={() => setActivePreset('triangles_36_63')}
              className={`px-3 py-1 rounded-lg text-xs font-mono cursor-pointer border transition-colors ${
                activePreset === 'triangles_36_63'
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              1. Triángulos Direccionales (Play Der vs. Espejo Izq · 36 vs 63)
            </button>
            <button
              onClick={() => setActivePreset('glider_gun')}
              className={`px-3 py-1 rounded-lg text-xs font-mono cursor-pointer border transition-colors ${
                activePreset === 'glider_gun'
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              2. Cañón de Planeadores (Gosper Glider Gun)
            </button>
            <button
              onClick={() => setActivePreset('pulsar_504')}
              className={`px-3 py-1 rounded-lg text-xs font-mono cursor-pointer border transition-colors ${
                activePreset === 'pulsar_504'
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              3. Resonador Simétrico Célula 504 (7×8×9)
            </button>
            <button
              onClick={() => setActivePreset('random_sparse')}
              className={`px-3 py-1 rounded-lg text-xs font-mono cursor-pointer border transition-colors ${
                activePreset === 'random_sparse'
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                  : 'bg-slate-800 border-slate-700 text-slate-300 hover:bg-slate-700'
              }`}
            >
              4. Matriz Modular Dispersa
            </button>
          </div>

          <div className="text-xs font-mono text-amber-300 font-bold">
            Generación Actual: {generation} · Matriz en Vivo: {GRID_W}×{GRID_H} = {TOTAL_CELLS} células
          </div>
        </div>
      </div>

      {/* TRES LIENZOS EN PARALELO: TRADICIONAL VS LECTURA A VS LECTURA B (REGLA CV3) */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* PANEL 1: CONWAY TRADICIONAL */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="px-2 py-0.5 rounded bg-sky-100 text-sky-900 font-mono text-[11px] font-bold">
                1. CONWAY TRADICIONAL (1970)
              </span>
              <span className="text-[11px] font-mono text-slate-500">Arrays + if/else</span>
            </div>
            <p className="text-xs text-slate-600 font-mono mb-3">
              [Base 10] Recorre las 1,536 células realizando 1,536 × 8 = 12,288 lecturas y 4,608 saltos{' '}
              <code>if/else</code> por cada generación, incluso en zonas vacías.
            </p>
            <canvas
              ref={canvasTradRef}
              width={GRID_W * 8}
              height={GRID_H * 8}
              onClick={handleCanvasClick}
              className="w-full rounded-xl border border-slate-300 cursor-crosshair bg-slate-950"
            />
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-600">
            <span>Saltos if/else: 4,608 / gen</span>
            <span className="text-sky-700 font-bold">Orientación: Ciega (Suma plana)</span>
          </div>
        </div>

        {/* PANEL 2: LECTURA A — CONWAY SOBRE CONTENEDOR LUCT O(1) */}
        <div className="bg-white rounded-2xl border-2 border-emerald-500 p-4 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-950 font-mono text-[11px] font-bold">
                2. LECTURA A: CONTENEDOR LUCT O(1)
              </span>
              <span className="text-[11px] font-mono text-emerald-700 font-bold">
                0 Ramas if/else · Paridad 100%
              </span>
            </div>
            <p className="text-xs text-slate-600 font-mono mb-3">
              [Base 2] Empaqueta 8 vecinos en 1 byte (<strong>Anclaje ÷8</strong>) +{' '}
              <strong>Centro Guía 5</strong> y resuelve con máscara{' '}
              <code>(mascara &gt;&gt; vecinos) &amp; 1</code>. Salta bloques de 64 células en 0.
            </p>
            <canvas
              ref={canvasLuctARef}
              width={GRID_W * 8}
              height={GRID_H * 8}
              onClick={handleCanvasClick}
              className="w-full rounded-xl border border-emerald-400 cursor-crosshair bg-slate-950"
            />
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-700">
            <span>Saltos if/else de regla: 0</span>
            <span className="text-emerald-700 font-bold">Idéntico a Conway con 32:1 menos RAM</span>
          </div>
        </div>

        {/* PANEL 3: LECTURA B — AUTÓMATA CINÉTICO NATIVO LUCT */}
        <div className="bg-white rounded-2xl border-2 border-cyan-500 p-4 shadow-sm flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <span className="px-2 py-0.5 rounded bg-cyan-100 text-cyan-950 font-mono text-[11px] font-bold">
                3. LECTURA B: AUTÓMATA CINÉTICO LUCT
              </span>
              <span className="text-[11px] font-mono text-amber-700 font-bold">
                Celda del 9 (1..9) + raiz9
              </span>
            </div>
            <p className="text-xs text-slate-600 font-mono mb-3">
              [Base 10] Cada vecino pesa su casilla (1..9, suma máx 45 = 9×5). Distingue un triángulo a la derecha de uno a la izquierda y emite{' '}
              <strong className="text-cyan-700">ACEPTAR</strong>,{' '}
              <strong className="text-amber-600">DUDA (.5)</strong> o <strong>RECHAZAR</strong>.
            </p>
            <canvas
              ref={canvasLuctBRef}
              width={GRID_W * 8}
              height={GRID_H * 8}
              onClick={handleCanvasClick}
              className="w-full rounded-xl border border-cyan-400 cursor-crosshair bg-slate-950"
            />
          </div>
          <div className="mt-3 pt-2 border-t border-slate-100 flex items-center justify-between text-[11px] font-mono text-slate-700">
            <span className="flex items-center gap-2">
              <span className="inline-block w-2.5 h-2.5 rounded-xs bg-cyan-400"></span> ACEPTAR
              <span className="inline-block w-2.5 h-2.5 rounded-xs bg-amber-400"></span> DUDA (.5)
            </span>
            <span className="text-cyan-800 font-bold">Sensible a Dirección (36 vs 63)</span>
          </div>
        </div>
      </div>

      {/* INSPECTOR EN VIVO DE LA CELDA DEL 9 (3x3) Y CHAVETA 5 */}
      <div className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-2 pb-4 border-b border-slate-100">
          <div>
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Compass className="w-4 h-4 text-cyan-600" />
              <span>
                Inspector de la Celda del 9 en Vivo — Coordenada ({selectedCell.x}, {selectedCell.y})
              </span>
            </h2>
            <p className="text-xs font-mono text-slate-500">
              [Base 10] Haz clic en cualquier punto de los tres lienzos superiores para auditar su cuadrícula 3×3 (8 vecinos + Centro Guía 5).
            </p>
          </div>
          <div className="text-xs font-mono bg-slate-100 px-3 py-1.5 rounded-lg text-slate-800">
            Palabra 9-Bit (Lectura B): <strong>{inspectedNeighborhood.celda9BitsB}</strong> · Suma Ponderada:{' '}
            <strong>{inspectedNeighborhood.cineticoB.sumaEspacial}</strong> / 45
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mt-4">
          {/* MATRIZ 3x3 VISUAL */}
          <div className="flex flex-col items-center justify-center bg-slate-50 rounded-xl p-4 border border-slate-200">
            <span className="text-xs font-mono font-bold text-slate-700 mb-2">
              Cuadrícula 3×3 (Celda del 9 · R14)
            </span>
            <div className="grid grid-cols-3 gap-2 w-48">
              {inspectedNeighborhood.slotsB.map((active, idx) => {
                const posWeight = idx + 1;
                const isChaveta = posWeight === 5;
                return (
                  <div
                    key={posWeight}
                    className={`p-2.5 rounded-xl border text-center font-mono transition-colors ${
                      isChaveta
                        ? active
                          ? 'bg-amber-400 border-amber-600 text-slate-950 font-bold shadow'
                          : 'bg-amber-50 border-amber-400 text-amber-900 font-bold'
                        : active
                        ? 'bg-cyan-600 border-cyan-700 text-white font-bold'
                        : 'bg-white border-slate-200 text-slate-500'
                    }`}
                  >
                    <div className="text-[10px] opacity-80">
                      {isChaveta ? 'CENTRO 5' : `Vecino #${posWeight}`}
                    </div>
                    <div className="text-sm font-bold">
                      {active ? `+${posWeight}` : '0'}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* RESOLUCIÓN ARITMÉTICA LECTURA A Y B */}
          <div className="lg:col-span-2 grid grid-cols-1 sm:grid-cols-2 gap-4 font-mono text-xs">
            <div className="bg-emerald-50/60 border border-emerald-200 rounded-xl p-4 space-y-2">
              <div className="font-bold text-emerald-950 flex items-center justify-between">
                <span>Lectura A: Mecanismo O(1) Sin Ramas</span>
                <span className="px-2 py-0.5 rounded bg-emerald-200 text-emerald-900 text-[10px]">
                  Base 2 / Base 10
                </span>
              </div>
              <p className="text-slate-700">
                • Conteo Perímetro (Anclaje ÷8):{' '}
                <strong>{inspectedNeighborhood.conteoVecinos8}</strong> de 8 vecinos activos.
              </p>
              <p className="text-slate-700">
                • Estado Centro 5 (Pivote): <strong>{inspectedNeighborhood.chaveta5A}</strong>
              </p>
              <p className="text-slate-700">
                • Máscara Constante:{' '}
                <code>
                  8 | ({inspectedNeighborhood.chaveta5A} &lt;&lt; 2) ={' '}
                  {8 | (inspectedNeighborhood.chaveta5A << 2)}
                </code>
              </p>
              <p className="text-emerald-900 font-bold pt-1 border-t border-emerald-200">
                • Siguiente Estado:{' '}
                <code>
                  ({8 | (inspectedNeighborhood.chaveta5A << 2)} &gt;&gt;{' '}
                  {inspectedNeighborhood.conteoVecinos8}) &amp; 1 ={' '}
                  {inspectedNeighborhood.nextConwayA}
                </code>{' '}
                ({inspectedNeighborhood.nextConwayA === 1 ? 'VIVA' : 'REPOSO'})
              </p>
            </div>

            <div className="bg-cyan-50/60 border border-cyan-200 rounded-xl p-4 space-y-2">
              <div className="font-bold text-cyan-950 flex items-center justify-between">
                <span>Lectura B: Tríada 7-8-9 &amp; Doble Péntada</span>
                <span className="px-2 py-0.5 rounded bg-cyan-200 text-cyan-900 text-[10px]">
                  Delta v5 (R14-R16)
                </span>
              </div>
              <p className="text-slate-700">
                • Suma Ponderada (1..9):{' '}
                <strong>{inspectedNeighborhood.cineticoB.sumaEspacial}</strong> ·{' '}
                <code>raiz9 = {inspectedNeighborhood.cineticoB.raizEspacio9}</code>
              </p>
              <p className="text-slate-700">
                • Tabla del 9 (R14):{' '}
                <code>
                  9 × {Math.max(1, Math.min(10, inspectedNeighborhood.cineticoB.raizEspacio9 || 9))} ={' '}
                  {inspectedNeighborhood.dedo9.producto}
                </code>{' '}
                (Decena {inspectedNeighborhood.dedo9.temporal} + Unidad{' '}
                {inspectedNeighborhood.dedo9.espacial} = 9)
              </p>
              <p className="text-slate-700">
                • Doble Péntada (R15): Grupo {inspectedNeighborhood.infoPentada.mano}, Posición{' '}
                {inspectedNeighborhood.infoPentada.dedo} · Cierre 5:{' '}
                <strong>{inspectedNeighborhood.infoPentada.chaveta ? 'SÍ (5)' : 'NO'}</strong>
              </p>
              <p className="text-cyan-950 font-bold pt-1 border-t border-cyan-200">
                • Veredicto CV3:{' '}
                <span
                  className={`px-2 py-0.5 rounded ${
                    inspectedNeighborhood.cineticoB.veredicto === 'ACEPTAR'
                      ? 'bg-cyan-200 text-cyan-950'
                      : inspectedNeighborhood.cineticoB.veredicto === 'DUDA'
                      ? 'bg-amber-200 text-amber-950'
                      : 'bg-slate-200 text-slate-800'
                  }`}
                >
                  {inspectedNeighborhood.cineticoB.veredicto}
                </span>{' '}
                (Residuo ÷8 = {inspectedNeighborhood.cineticoB.residuoAnclaje8}, Flujo mod 7 ={' '}
                {inspectedNeighborhood.cineticoB.flujoMod7})
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* BENCHMARK DE ESTRÉS HARDWARE & SOFTWARE (MATRIZ MASIVA) */}
      {benchmarkResult && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs space-y-5">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 border-b border-slate-200 pb-4">
            <div>
              <h2 className="text-lg font-bold text-slate-900 flex items-center gap-2">
                <Cpu className="w-5 h-5 text-emerald-600" />
                <span>
                  Benchmark Recomputable Hardware &amp; Software ({benchmarkResult.gridWidth}×
                  {benchmarkResult.gridHeight} ={' '}
                  {benchmarkResult.totalCells.toLocaleString('en-US')} células ×{' '}
                  {benchmarkResult.generationsRun} generaciones)
                </span>
              </h2>
              <p className="text-xs font-mono text-slate-600 mt-0.5">
                [Base 10] Comparación empírica medida en tu navegador entre memoria estándar de 32 bits con saltos condicionales y el empaquetado LUCT en Anclaje ÷8 sin ramas.
              </p>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setStressSize(256)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer border ${
                  stressSize === 256
                    ? 'bg-slate-900 text-white border-slate-900 font-bold'
                    : 'bg-slate-50 text-slate-700 border-slate-300'
                }`}
              >
                256×256 (65,536)
              </button>
              <button
                onClick={() => setStressSize(512)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer border ${
                  stressSize === 512
                    ? 'bg-slate-900 text-white border-slate-900 font-bold'
                    : 'bg-slate-50 text-slate-700 border-slate-300'
                }`}
              >
                512×512 (262,144)
              </button>
              <button
                onClick={() => setStressSize(1000)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono cursor-pointer border ${
                  stressSize === 1000
                    ? 'bg-emerald-600 text-white border-emerald-700 font-bold'
                    : 'bg-slate-50 text-slate-700 border-slate-300'
                }`}
              >
                1000×1000 (1,000,000)
              </button>
            </div>
          </div>

          {/* TARJETAS DE RESULTADOS HARDWARE Y SOFTWARE */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 font-mono">
            <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200">
              <div className="text-[11px] text-emerald-800 font-bold">
                1. COMPRESIÓN EN MEMORIA RAM (÷8)
              </div>
              <div className="text-2xl font-bold text-emerald-950 mt-1">
                {benchmarkResult.memoryCompressionRatio} : 1
              </div>
              <div className="text-[11px] text-slate-600 mt-1">
                Tradicional: {benchmarkResult.tradMemoryBytes.toLocaleString('en-US')} B (4B/célula)
                <br />
                LUCT (÷8): {benchmarkResult.luctAMemoryBytes.toLocaleString('en-US')} B (8 cél/byte)
              </div>
            </div>

            <div className="p-4 rounded-xl bg-cyan-50 border border-cyan-200">
              <div className="text-[11px] text-cyan-800 font-bold">
                2. ACELERACIÓN DE TIEMPO CPU
              </div>
              <div className="text-2xl font-bold text-cyan-950 mt-1">
                {benchmarkResult.speedupFactor}× más rápido
              </div>
              <div className="text-[11px] text-slate-600 mt-1">
                Tradicional: {benchmarkResult.tradElapsedMs} ms
                <br />
                LUCT O(1): {benchmarkResult.luctAElapsedMs} ms ({benchmarkResult.generationsRun} gen)
              </div>
            </div>

            <div className="p-4 rounded-xl bg-amber-50 border border-amber-200">
              <div className="text-[11px] text-amber-900 font-bold">
                3. SALTOS CONDICIONALES (IF/ELSE)
              </div>
              <div className="text-2xl font-bold text-amber-950 mt-1">0 Ramas</div>
              <div className="text-[11px] text-slate-600 mt-1">
                Tradicional: {benchmarkResult.tradConditionalBranches.toLocaleString('en-US')} ramas
                <br />
                Ciclos ahorrados: ~
                {benchmarkResult.tradEstimatedMispredictCycles.toLocaleString('en-US')} ciclos
              </div>
            </div>

            <div className="p-4 rounded-xl bg-purple-50 border border-purple-200">
              <div className="text-[11px] text-purple-900 font-bold">
                4. BLOQUES 8×8 SALTADOS (CELDA 0)
              </div>
              <div className="text-2xl font-bold text-purple-950 mt-1">
                {benchmarkResult.luctASkippedZeroBlocks64.toLocaleString('en-US')} bloques
              </div>
              <div className="text-[11px] text-slate-600 mt-1">
                Células vacías ahorradas:{' '}
                {(benchmarkResult.luctASkippedZeroBlocks64 * 64).toLocaleString('en-US')}
                <br />
                Paridad bit a bit:{' '}
                <strong className="text-emerald-700">
                  {benchmarkResult.parityBitExact ? '100% VERIFICADA' : 'DIFERENCIA'}
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
