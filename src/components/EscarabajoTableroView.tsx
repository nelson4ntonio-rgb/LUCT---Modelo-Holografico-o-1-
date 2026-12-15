/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PESTAÑA 2 (FASE 2) — TABLERO ESPACIAL PASIVO (64×64) Y PROYECCIÓN VISUAL 1:1
 * Conecta el InsectoContenedor (Fase 1) con:
 * 1) Panel Izquierdo: Tablero cartesiano 64×64, pinceles de prueba e interruptor causal.
 * 2) Panel Central: Grillas Ojo Izquierdo / Ojo Derecho (o Vista Central) y Cerebro 12×9.
 * 3) Panel Derecho: Bitácora ciega (ID 20 bits + C3/C6) vs. Diccionario Global Externo.
 * + Validación de 5 criterios deterministas.
 */

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  StepForward,
  RotateCcw,
  Trash2,
  Eye,
  EyeOff,
  Compass,
  CheckCircle2,
  XCircle,
  BookOpen,
  Eraser,
  RefreshCw,
  ArrowRight,
  Tag,
} from 'lucide-react';
import {
  ESCARABAJO_STORAGE_KEY,
  InsectoContenedor,
  createDefaultInsectoContenedor,
  parseInsectoContenedorJson,
} from '../kernel/luct_escarabajo_anatomia';
import {
  TELAR_CENTER_COL,
  TELAR_COLS,
  TELAR_DUCT_L_COL,
  TELAR_DUCT_R_COL,
  TELAR_ROWS,
  TELAR_ROW_F6,
} from '../kernel/luct_telar_toroidal_108b_engine';
import {
  EscarabajoSimState,
  FormaPlantilla,
  RumboCardinal,
  TABLERO_DIM,
  UMBRAL_SATURACION_F6C5,
  cloneEscarabajoSimState,
  createEscarabajoSimState,
  escribirTablero,
  getRumboDelta,
  leerTablero,
  projectRelativeToBoard,
  senseOjosYCerebro,
  stampFormaInBoard,
  stepEscarabajoTableroTick,
  syncEscarabajoAnatomyParams,
} from '../kernel/luct_escarabajo_tablero_vista';
import {
  EntradaDiccionarioExterno,
  crearCopiaDiccionarioEditable,
  lookupDiccionarioExterno,
} from '../kernel/diccionarioExterno';
import { runFase2TableroValidation } from '../kernel/luct_escarabajo_tablero_validacion';
import {
  FichaPuenteCV3,
  loadFichaPuenteCV3,
} from '../kernel/luct_dual_grid_bridge';

type BrushTool =
  | 'muro_recto'
  | 'esquina_l'
  | 'objeto_2x2'
  | 'solido'
  | 'olor'
  | 'borrador'
  | 'mover_escarabajo';

function loadSavedAnatomy(): InsectoContenedor {
  try {
    const raw = localStorage.getItem(ESCARABAJO_STORAGE_KEY);
    if (raw) {
      const parsed = parseInsectoContenedorJson(raw);
      if (parsed) return parsed;
    }
  } catch {
    // Fallback al modelo por defecto
  }
  return createDefaultInsectoContenedor();
}

const TOOL_LABELS: Array<{ id: BrushTool; label: string; hint: string }> = [
  { id: 'muro_recto', label: 'Muro 9×1', hint: 'Barra sólida continua' },
  { id: 'esquina_l', label: 'Esquina L', hint: 'Brazo frontal 5 + lateral 5' },
  { id: 'objeto_2x2', label: 'Objeto 2×2', hint: 'Bloque compacto 2×2' },
  { id: 'solido', label: 'Materia (1)', hint: 'Pincel sólido visible' },
  { id: 'olor', label: 'Olor (2)', hint: 'Partícula de gas (invisible a Vista)' },
  { id: 'borrador', label: 'Borrador', hint: 'Vaciar celda (0)' },
  { id: 'mover_escarabajo', label: 'Mover 🪲', hint: 'Reposicionar escarabajo' },
];

export const EscarabajoTableroView: React.FC = () => {
  const [anatomia, setAnatomia] = useState<InsectoContenedor>(() => loadSavedAnatomy());
  const [simState, setSimState] = useState<EscarabajoSimState>(() =>
    createEscarabajoSimState(loadSavedAnatomy())
  );
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speedTicksPerSec, setSpeedTicksPerSec] = useState<1 | 4 | 10>(4);
  const [activeTool, setActiveTool] = useState<BrushTool>('muro_recto');
  const [hoverCell, setHoverCell] = useState<{ x: number; y: number; val: number } | null>(null);
  const [diccionario, setDiccionario] = useState<Record<number, EntradaDiccionarioExterno>>(() =>
    crearCopiaDiccionarioEditable()
  );
  const [customLabelInput, setCustomLabelInput] = useState<string>('');
  const [fichaPuente, setFichaPuente] = useState<FichaPuenteCV3>(() =>
    loadFichaPuenteCV3()
  );
  const [auditTickKey, setAuditTickKey] = useState<number>(0);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isPointerDownRef = useRef<boolean>(false);

  // Sincronizar si el usuario regresa desde Pestaña 1 con nueva configuración de ojos o Ficha de Puente
  const handleSyncAnatomy = () => {
    const fresh = loadSavedAnatomy();
    setAnatomia(fresh);
    setFichaPuente(loadFichaPuenteCV3());
    setSimState((prev) => {
      const next = cloneEscarabajoSimState(prev);
      syncEscarabajoAnatomyParams(next, fresh);
      return next;
    });
    setAuditTickKey((k) => k + 1);
  };

  useEffect(() => {
    handleSyncAnatomy();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Bucle determinista de simulación cuando Play está activo
  useEffect(() => {
    if (!isPlaying) return;
    const intervalMs = Math.round(1000 / speedTicksPerSec);
    const id = window.setInterval(() => {
      setSimState((prev) => {
        const next = cloneEscarabajoSimState(prev);
        stepEscarabajoTableroTick(next);
        return next;
      });
    }, intervalMs);
    return () => window.clearInterval(id);
  }, [isPlaying, speedTicksPerSec]);

  // Dibujar tablero 64 × 64 en Canvas
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const CELL = 8; // 64 × 8 = 512 px
    const W = TABLERO_DIM * CELL;
    ctx.clearRect(0, 0, W, W);

    // Fondo base
    ctx.fillStyle = '#060a14';
    ctx.fillRect(0, 0, W, W);

    // Grilla sutil cada celda y línea mayor cada 8 celdas
    ctx.strokeStyle = 'rgba(30, 41, 59, 0.55)';
    ctx.lineWidth = 0.5;
    for (let i = 0; i <= TABLERO_DIM; i++) {
      const pos = i * CELL;
      ctx.beginPath();
      ctx.moveTo(pos, 0);
      ctx.lineTo(pos, W);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, pos);
      ctx.lineTo(W, pos);
      ctx.stroke();
    }

    // Celdas del tablero (1 = sólido, 2 = partícula de olor)
    for (let py = 0; py < TABLERO_DIM; py++) {
      for (let px = 0; px < TABLERO_DIM; px++) {
        const val = simState.tablero[py * TABLERO_DIM + px];
        if (val === 1) {
          ctx.fillStyle = '#e2e8f0';
          ctx.fillRect(px * CELL + 0.5, py * CELL + 0.5, CELL - 1, CELL - 1);
          ctx.strokeStyle = '#64748b';
          ctx.lineWidth = 0.75;
          ctx.strokeRect(px * CELL + 0.5, py * CELL + 0.5, CELL - 1, CELL - 1);
        } else if (val === 2) {
          // Partícula de olor (gas verde esmeralda translúcido, invisible para Vista)
          const cx = px * CELL + CELL / 2;
          const cy = py * CELL + CELL / 2;
          ctx.fillStyle = 'rgba(16, 185, 129, 0.35)';
          ctx.beginPath();
          ctx.arc(cx, cy, CELL * 0.36, 0, Math.PI * 2);
          ctx.fill();
          ctx.strokeStyle = '#34d399';
          ctx.lineWidth = 0.9;
          ctx.beginPath();
          ctx.arc(cx, cy, CELL * 0.36, 0, Math.PI * 2);
          ctx.stroke();
        }
      }
    }

    // Rectángulo semitransparente de proyección visual 1:1 (filasActivas × 9 columnas)
    const maxRows = Math.max(simState.nivelOjoIzq, simState.nivelOjoDer) * 2;
    for (let d = 1; d <= maxRows; d++) {
      for (let w = -4; w <= 4; w++) {
        const { px, py } = projectRelativeToBoard(simState.x, simState.y, simState.rumbo, d, w);
        if (px < 0 || px >= TABLERO_DIM || py < 0 || py >= TABLERO_DIM) continue;
        const cellVal = leerTablero(simState.tablero, px, py);
        // Si es sólido detectado dentro del cono 1:1, resaltar en cian intenso
        ctx.fillStyle =
          cellVal === 1 ? 'rgba(34, 211, 238, 0.42)' : 'rgba(6, 182, 212, 0.14)';
        ctx.fillRect(px * CELL, py * CELL, CELL, CELL);
        ctx.strokeStyle = 'rgba(34, 211, 238, 0.45)';
        ctx.lineWidth = 0.6;
        ctx.strokeRect(px * CELL + 0.3, py * CELL + 0.3, CELL - 0.6, CELL - 0.6);
      }
    }

    // Dibujar Escarabajo en (x, y) orientado según rumbo
    const bx = simState.x * CELL + CELL / 2;
    const by = simState.y * CELL + CELL / 2;
    ctx.save();
    ctx.translate(bx, by);
    ctx.rotate((simState.rumbo * Math.PI) / 2);

    // Chasis dorsal
    ctx.fillStyle = simState.ultimoChoque
      ? '#f43f5e'
      : simState.ojosConectadosACerebro
      ? '#f59e0b'
      : '#94a3b8';
    ctx.beginPath();
    ctx.ellipse(0, 0.5, CELL * 0.44, CELL * 0.52, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Cabeza y par de ojos mirando hacia adelante (-Y local tras rotación)
    ctx.fillStyle = '#0f172a';
    ctx.beginPath();
    ctx.arc(0, -CELL * 0.34, CELL * 0.24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = simState.ojosConectadosACerebro ? '#22d3ee' : '#64748b';
    ctx.fillRect(-CELL * 0.22, -CELL * 0.48, 1.8, 1.8);
    ctx.fillRect(CELL * 0.22 - 1.8, -CELL * 0.48, 1.8, 1.8);
    ctx.restore();
  }, [simState]);

  const applyToolAtCell = (px: number, py: number, isDrag = false) => {
    if (px < 0 || px >= TABLERO_DIM || py < 0 || py >= TABLERO_DIM) return;
    // Las plantillas compuestas solo se estampan en clic inicial (no en arrastre)
    if (
      isDrag &&
      (activeTool === 'muro_recto' ||
        activeTool === 'esquina_l' ||
        activeTool === 'objeto_2x2' ||
        activeTool === 'mover_escarabajo')
    ) {
      return;
    }

    setSimState((prev) => {
      const next = cloneEscarabajoSimState(prev);
      if (activeTool === 'mover_escarabajo') {
        if (leerTablero(next.tablero, px, py) !== 1) {
          next.x = px;
          next.y = py;
          next.ultimoChoque = false;
        }
      } else if (activeTool === 'muro_recto') {
        stampFormaInBoard(next.tablero, 'muro_recto', px, py, next.rumbo);
      } else if (activeTool === 'esquina_l') {
        stampFormaInBoard(next.tablero, 'esquina_l', px, py, next.rumbo);
      } else if (activeTool === 'objeto_2x2') {
        stampFormaInBoard(next.tablero, 'objeto_2x2', px, py, next.rumbo);
      } else if (activeTool === 'solido') {
        escribirTablero(next.tablero, px, py, 1);
      } else if (activeTool === 'olor') {
        escribirTablero(next.tablero, px, py, 2);
      } else if (activeTool === 'borrador') {
        escribirTablero(next.tablero, px, py, 0);
      }
      senseOjosYCerebro(next);
      return next;
    });
  };

  const getBoardCoordsFromPointer = (
    e: React.PointerEvent<HTMLCanvasElement>
  ): { px: number; py: number } => {
    const canvas = canvasRef.current;
    if (!canvas) return { px: -1, py: -1 };
    const rect = canvas.getBoundingClientRect();
    const normX = (e.clientX - rect.left) / rect.width;
    const normY = (e.clientY - rect.top) / rect.height;
    return {
      px: Math.max(0, Math.min(TABLERO_DIM - 1, Math.floor(normX * TABLERO_DIM))),
      py: Math.max(0, Math.min(TABLERO_DIM - 1, Math.floor(normY * TABLERO_DIM))),
    };
  };

  const handlePlaceShapeInFront = (
    kind: FormaPlantilla | 'olor_frente'
  ) => {
    setIsPlaying(false);
    setSimState((prev) => {
      const next = cloneEscarabajoSimState(prev);
      // Limpiar la ventana frontal 12×9 para prueba limpia a distancia fija d = 2
      for (let d = 1; d <= 12; d++) {
        for (let w = -4; w <= 4; w++) {
          const { px, py } = projectRelativeToBoard(next.x, next.y, next.rumbo, d, w);
          escribirTablero(next.tablero, px, py, 0);
        }
      }
      const { px: cx, py: cy } = projectRelativeToBoard(
        next.x,
        next.y,
        next.rumbo,
        2,
        0
      );
      if (kind === 'olor_frente') {
        for (let d = 1; d <= 2; d++) {
          for (let w = -4; w <= 4; w++) {
            const p = projectRelativeToBoard(next.x, next.y, next.rumbo, d, w);
            escribirTablero(next.tablero, p.px, p.py, 2);
          }
        }
      } else {
        stampFormaInBoard(next.tablero, kind, cx, cy, next.rumbo);
      }
      senseOjosYCerebro(next);
      // Registrar inmediatamente en la bitácora si hay señal > 0
      if (next.ojosConectadosACerebro && next.cruzId20b > 0) {
        next.bitacora = [
          {
            tick: next.tick,
            idBinario20b: next.cruzId20b,
            idHex: next.cruzIdHex,
            idBinarioStr: next.cruzIdBin,
            fluxC3: next.fluxC3,
            fluxC6: next.fluxC6,
            f6c5: next.f6c5,
            deltaMass: next.deltaMass,
            ojoIzqBits: next.ojoIzqBits,
            ojoDerBits: next.ojoDerBits,
            ojosConectados: next.ojosConectadosACerebro,
            accion: 'OBSERVA' as const,
          },
          ...next.bitacora,
        ].slice(0, 60);
      }
      return next;
    });
  };

  const handleStepOnce = () => {
    setIsPlaying(false);
    setSimState((prev) => {
      const next = cloneEscarabajoSimState(prev);
      stepEscarabajoTableroTick(next);
      return next;
    });
  };

  const handleToggleOjosCerebro = () => {
    setSimState((prev) => {
      const next = cloneEscarabajoSimState(prev);
      next.ojosConectadosACerebro = !next.ojosConectadosACerebro;
      senseOjosYCerebro(next);
      return next;
    });
  };

  const handleRotateManual = (delta: 1 | 3) => {
    setSimState((prev) => {
      const next = cloneEscarabajoSimState(prev);
      next.rumbo = ((next.rumbo + delta) & 3) as RumboCardinal;
      senseOjosYCerebro(next);
      return next;
    });
  };

  const handleResetArena = (emptyBoard: boolean) => {
    setIsPlaying(false);
    const freshAnatomia = loadSavedAnatomy();
    setAnatomia(freshAnatomia);
    setSimState(createEscarabajoSimState(freshAnatomia, { emptyBoard }));
  };

  const handleCalibratePattern = (idBinario20b: number) => {
    const clean = customLabelInput.trim() || `Patrón 0x${idBinario20b.toString(16).toUpperCase().padStart(5, '0')}`;
    setDiccionario((prev) => ({
      ...prev,
      [idBinario20b]: {
        idBinario20b,
        etiqueta: clean,
        categoria: 'Personalizado',
        distanciaRef: 'Calibrado en vivo',
        calibradoPorUsuario: true,
      },
    }));
    setCustomLabelInput('');
  };

  const validationReport = useMemo(
    () => runFase2TableroValidation(anatomia),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [anatomia, auditTickKey]
  );

  const rumboInfo = getRumboDelta(simState.rumbo);
  const currentHumanEntry =
    simState.cruzId20b > 0 ? lookupDiccionarioExterno(simState.cruzId20b, diccionario) : null;
  const maxViewRows = Math.max(simState.nivelOjoIzq, simState.nivelOjoDer) * 2;
  const satF6C5 = simState.ojosConectadosACerebro && simState.f6c5 >= UMBRAL_SATURACION_F6C5;

  return (
    <div className="space-y-4 text-slate-100">
      {/* Cinta superior Fase 2 */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-sans text-slate-400">
            <span>Fase 1 · Anatomía ({anatomia.grillas.length} grillas)</span>
            <span aria-hidden="true">·</span>
            <span className="text-cyan-300 font-semibold">
              Fase 2 · Tablero Espacial 1:1 (Activa)
            </span>
            <span aria-hidden="true">·</span>
            <span>Fase 3 · Homeostasis y Vuelo Z (Próxima)</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Tablero Espacial Pasivo (64 × 64) y Proyección Visual 1:1 (Vista → Cerebro)
          </h1>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs font-sans font-semibold tabular-nums text-slate-300">
            <span className="text-cyan-300">
              {simState.modoCentral
                ? `Vista Central N${simState.nivelOjoIzq} (${simState.nivelOjoIzq * 2} × 9 = ${simState.nivelOjoIzq * 18} celdas)`
                : `Ojo Izq N${simState.nivelOjoIzq} (${simState.nivelOjoIzq * 2}f) + Ojo Der N${simState.nivelOjoDer} (${simState.nivelOjoDer * 2}f) · Ancho 9 cols`}
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-amber-300">
              Motor Basal Temporal activo (Fase 2)
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span>
              Cerebro N{simState.nivelCerebro} · Cruz ADN 20 B
            </span>
            <span aria-hidden="true" className="text-slate-600">·</span>
            <span className="text-emerald-300">
              Puente {fichaPuente.escalaMultiplo15 * 15} celdas · ×{fichaPuente.pesoPorBit} · {fichaPuente.reglaEmparejamiento}
            </span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleSyncAnatomy}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            title="Recargar niveles N1..N6 y modo de ojos configurados en la Pestaña 1"
          >
            <RefreshCw className="w-3.5 h-3.5 text-cyan-400" />
            <span>Sincronizar Anatomía (Fase 1)</span>
          </button>

          <button
            type="button"
            onClick={handleToggleOjosCerebro}
            className={`px-3.5 py-2 rounded-lg border text-xs font-mono font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              simState.ojosConectadosACerebro
                ? 'bg-emerald-500/15 border-emerald-400 text-emerald-300 hover:bg-emerald-500/25'
                : 'bg-rose-500/15 border-rose-400 text-rose-300 hover:bg-rose-500/25'
            }`}
            title="Interruptor causal: desconecta (F6, C5) de los ojos hacia C5 del cerebro manteniendo activo el Motor Basal"
          >
            {simState.ojosConectadosACerebro ? (
              <Eye className="w-3.5 h-3.5" />
            ) : (
              <EyeOff className="w-3.5 h-3.5" />
            )}
            <span>
              Ojos → Cerebro: {simState.ojosConectadosACerebro ? 'ON (Conectado)' : 'OFF (Corte Causal)'}
            </span>
          </button>
        </div>
      </div>

      {/* TABLERO PRINCIPAL DE 3 PANELES SINCRONIZADOS */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* PANEL IZQUIERDO (5 cols): Tablero Espacial 64×64 */}
        <div className="xl:col-span-5 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-white">
                1. Tablero Espacial Pasivo (64 × 64)
              </h2>
              <p className="text-[11px] font-sans tabular-nums text-slate-400">
                Pos ({simState.x}, {simState.y}) · Rumbo {rumboInfo.flecha} {rumboInfo.etiqueta} · Alcance {maxViewRows} × 9
              </p>
            </div>

            <div className="flex items-center gap-1.5 font-mono tabular-nums text-xs">
              <span className="text-slate-400">Tick</span>
              <span className="font-bold text-cyan-300">{simState.tick}</span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span className={simState.colisiones > 0 ? 'text-rose-400 font-bold' : 'text-slate-400'}>
                Choques: {simState.colisiones}
              </span>
            </div>
          </div>

          {/* Barra de Reproducción y Velocidad */}
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className={`px-3 py-1.5 rounded-lg text-xs font-mono font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isPlaying
                  ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                  : 'bg-cyan-400 text-slate-950 hover:bg-cyan-300'
              }`}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pausa' : 'Play'}</span>
            </button>

            <button
              type="button"
              onClick={handleStepOnce}
              className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono font-semibold flex items-center gap-1 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <StepForward className="w-3.5 h-3.5 text-cyan-300" />
              <span>+1 Tick</span>
            </button>

            <div className="flex items-center gap-0.5 bg-slate-900 border border-slate-800 rounded-lg p-0.5 text-[11px] font-mono tabular-nums">
              {([1, 4, 10] as const).map((spd) => (
                <button
                  key={spd}
                  type="button"
                  onClick={() => setSpeedTicksPerSec(spd)}
                  className={`px-2 py-1 rounded cursor-pointer ${
                    speedTicksPerSec === spd
                      ? 'bg-slate-700 text-white font-bold'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {spd}t/s
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1 ml-auto">
              <button
                type="button"
                onClick={() => handleRotateManual(3)}
                className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-mono cursor-pointer"
                title="Girar escarabajo 90° a la izquierda"
              >
                ↺ 90°
              </button>
              <button
                type="button"
                onClick={() => handleRotateManual(1)}
                className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-mono cursor-pointer"
                title="Girar escarabajo 90° a la derecha"
              >
                ↻ 90°
              </button>
              <button
                type="button"
                onClick={() => handleResetArena(false)}
                className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-300 text-xs font-mono cursor-pointer"
                title="Restaurar arena de prueba inicial"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => handleResetArena(true)}
                className="px-2 py-1.5 rounded-lg bg-slate-900 hover:bg-rose-950/60 border border-slate-700 text-slate-300 hover:text-rose-200 text-xs font-mono cursor-pointer"
                title="Limpiar todo el tablero a 0 (vacío)"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          {/* Selector de Pinceles y Plantillas */}
          <div className="grid grid-cols-3 sm:grid-cols-4 gap-1 text-[11px] font-mono">
            {TOOL_LABELS.map((t) => {
              const active = activeTool === t.id;
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveTool(t.id)}
                  title={t.hint}
                  className={`px-2 py-1.5 rounded-lg border text-left truncate cursor-pointer transition-colors ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-700'
                  }`}
                >
                  {t.label}
                </button>
              );
            })}
          </div>

          {/* Pruebas rápidas a distancia fija d = 2 frente al escarabajo */}
          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono pt-0.5">
            <span className="text-slate-400">Probar en d=2:</span>
            <button
              type="button"
              onClick={() => handlePlaceShapeInFront('muro_recto')}
              className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
            >
              Muro Recto
            </button>
            <button
              type="button"
              onClick={() => handlePlaceShapeInFront('esquina_l')}
              className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
            >
              Esquina L
            </button>
            <button
              type="button"
              onClick={() => handlePlaceShapeInFront('objeto_2x2')}
              className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer"
            >
              Objeto 2×2
            </button>
            <button
              type="button"
              onClick={() => handlePlaceShapeInFront('olor_frente')}
              className="px-2 py-1 rounded bg-slate-900 hover:bg-emerald-950/60 border border-emerald-700/60 text-emerald-300 cursor-pointer"
            >
              Solo Olor (tipo 2)
            </button>
          </div>

          {/* Lienzo Cartesiano 64 × 64 */}
          <div className="relative rounded-lg overflow-hidden border border-slate-800 bg-[#060a14]">
            <canvas
              ref={canvasRef}
              width={512}
              height={512}
              onPointerDown={(e) => {
                isPointerDownRef.current = true;
                const { px, py } = getBoardCoordsFromPointer(e);
                applyToolAtCell(px, py, false);
              }}
              onPointerMove={(e) => {
                const { px, py } = getBoardCoordsFromPointer(e);
                setHoverCell({ x: px, y: py, val: leerTablero(simState.tablero, px, py) });
                if (isPointerDownRef.current) {
                  applyToolAtCell(px, py, true);
                }
              }}
              onPointerUp={() => {
                isPointerDownRef.current = false;
              }}
              onPointerLeave={() => {
                isPointerDownRef.current = false;
                setHoverCell(null);
              }}
              className="w-full aspect-square block cursor-crosshair touch-none"
            />
            {hoverCell && (
              <div className="absolute bottom-2 left-2 px-2 py-1 rounded bg-slate-950/90 border border-slate-800 text-[11px] font-mono tabular-nums text-slate-200 pointer-events-none">
                ({hoverCell.x}, {hoverCell.y}) ·{' '}
                {hoverCell.val === 1
                  ? '1: Materia sólida'
                  : hoverCell.val === 2
                  ? '2: Partícula de olor'
                  : '0: Vacío'}
              </div>
            )}
          </div>

          {/* Leyenda limpia del tablero */}
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-sans text-slate-400">
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-slate-200 border border-slate-500 inline-block" />
              Materia sólida (1 · visible)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/35 border border-emerald-400 inline-block" />
              Partícula de olor (2 · invisible a Vista)
            </span>
            <span className="flex items-center gap-1.5">
              <span className="w-2.5 h-2.5 bg-cyan-400/25 border border-cyan-400 inline-block" />
              Alcance 1:1 ({maxViewRows}×9)
            </span>
          </div>
        </div>

        {/* PANEL CENTRAL (4 cols): Flujo Ojos -> Cerebro en vivo */}
        <div className="xl:col-span-4 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-white">
                2. Flujo en Vivo · Ojos → Cerebro
              </h2>
              <p className="text-[11px] font-sans text-slate-400">
                1 bit = 1 punto de luz · Cruz ADN 20 B en dorado · Ductos C3/C6 en cian
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-emerald-300 font-bold">
              Δ = {simState.deltaMass}
            </div>
          </div>

          {/* Grillas de Ojos */}
          {simState.modoCentral ? (
            <LiveEyeGrid12x9
              title={`Vista Central (N${simState.nivelOjoIzq} · ${simState.nivelOjoIzq * 2} filas)`}
              grid={simState.vistaCentralGrid}
              activeRows={simState.nivelOjoIzq * 2}
              activeColStart={0}
              activeColEnd={8}
              litCount={simState.ojoIzqBits}
            />
          ) : (
            <div className="grid grid-cols-2 gap-2.5">
              <LiveEyeGrid12x9
                title={`Ojo Izq (N${simState.nivelOjoIzq} · C1..C5)`}
                grid={simState.ojoIzqGrid}
                activeRows={simState.nivelOjoIzq * 2}
                activeColStart={0}
                activeColEnd={4}
                litCount={simState.ojoIzqBits}
              />
              <LiveEyeGrid12x9
                title={`Ojo Der (N${simState.nivelOjoDer} · C5..C9)`}
                grid={simState.ojoDerGrid}
                activeRows={simState.nivelOjoDer * 2}
                activeColStart={4}
                activeColEnd={8}
                litCount={simState.ojoDerBits}
              />
            </div>
          )}

          {/* Puente de Compuerta (F6, C5) -> C5_IN */}
          <div
            className={`px-3 py-2 rounded-lg border text-xs font-mono tabular-nums flex items-center justify-between gap-2 ${
              simState.ojosConectadosACerebro
                ? 'bg-slate-900 border-cyan-500/40 text-cyan-200'
                : 'bg-rose-950/30 border-rose-500/50 text-rose-300'
            }`}
          >
            <span className="flex items-center gap-1.5 font-semibold">
              <ArrowRight className="w-3.5 h-3.5 shrink-0" />
              {simState.ojosConectadosACerebro
                ? `(F6, C5) → Cerebro C5_IN`
                : `CORTE CAUSAL OFF · Sin envío a Cerebro`}
            </span>
            <span className="font-bold">
              {simState.ojosConectadosACerebro
                ? `+${simState.cerebroMassIn} B`
                : '0 B'}
            </span>
          </div>

          {/* Grilla Tórax / Cerebro (12 × 9) */}
          <LiveCerebroGrid12x9
            grid={simState.cerebroGrid}
            f6c5={simState.f6c5}
            saturated={satF6C5}
            connected={simState.ojosConectadosACerebro}
          />

          {/* Telemetría Cruz ADN y Ductos C3/C6 */}
          <div className="grid grid-cols-2 gap-2 pt-1 text-xs font-mono tabular-nums">
            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-sans text-slate-400">Balance Ductos</div>
              <div className="text-cyan-300 font-bold mt-0.5">
                C3={simState.fluxC3} · C6={simState.fluxC6}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                {simState.fluxC3 === simState.fluxC6
                  ? 'Simétrico (C3 = C6)'
                  : simState.fluxC3 > simState.fluxC6
                  ? 'Mayor carga izquierda (C3)'
                  : 'Mayor carga derecha (C6)'}
              </div>
            </div>

            <div className="p-2.5 rounded-lg bg-slate-900 border border-slate-800">
              <div className="text-[10px] font-sans text-slate-400">Salida (F6, C5)</div>
              <div
                className={`font-bold mt-0.5 ${
                  satF6C5 ? 'text-rose-300' : 'text-amber-300'
                }`}
              >
                {simState.f6c5} / {UMBRAL_SATURACION_F6C5}{' '}
                {satF6C5 ? '(SATURADO)' : '(Libre)'}
              </div>
              <div className="text-[10px] text-slate-400 mt-0.5">
                Acción: {simState.ultimaAccion}
              </div>
            </div>
          </div>

          {/* Firma Binaria de 20 bits extraída de Cruz ADN */}
          <div className="p-2.5 rounded-lg bg-slate-950 border border-amber-500/40 font-mono tabular-nums space-y-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-amber-300 font-semibold">Firma Cruz ADN (20 bits)</span>
              <span className="text-white font-bold">{simState.cruzIdHex}</span>
            </div>
            <div className="text-[11px] text-slate-400 tracking-tight break-all">
              {simState.cruzIdBin}
            </div>
          </div>
        </div>

        {/* PANEL DERECHO (3 cols): Bitácora Ciega vs Diccionario Externo */}
        <div className="xl:col-span-3 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2 border-b border-slate-800">
            <div>
              <h2 className="text-sm font-bold text-white">
                3. Bitácora Ciega vs. Diccionario
              </h2>
              <p className="text-[11px] font-sans text-slate-400">
                El insecto emite solo enteros 20b; el diccionario traduce fuera.
              </p>
            </div>
            <BookOpen className="w-4 h-4 text-amber-300 shrink-0" />
          </div>

          {/* Lectura instantánea frente a frente */}
          <div className="grid grid-cols-1 gap-2 p-2.5 rounded-lg bg-slate-900 border border-slate-800 text-xs">
            <div className="flex items-center justify-between font-mono tabular-nums">
              <span className="text-slate-400">ID Escarabajo (Ciego):</span>
              <span className="font-bold text-cyan-300">
                {simState.ojosConectadosACerebro ? simState.cruzIdHex : 'SIN SEÑAL (OFF)'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="text-slate-400 text-xs">Lectura Humana:</span>
              <span
                className={`font-semibold text-right truncate ${
                  currentHumanEntry
                    ? 'text-emerald-300'
                    : simState.cruzId20b > 0
                    ? 'text-amber-300'
                    : 'text-slate-500'
                }`}
              >
                {!simState.ojosConectadosACerebro
                  ? 'Corte causal activo'
                  : simState.cruzId20b === 0
                  ? 'Campo limpio (0)'
                  : currentHumanEntry
                  ? currentHumanEntry.etiqueta
                  : 'Patrón nuevo — Calibrar'}
              </span>
            </div>

            {/* Calibrador en vivo cuando aparece un patrón no registrado */}
            {simState.ojosConectadosACerebro &&
              simState.cruzId20b > 0 &&
              !currentHumanEntry && (
                <div className="pt-2 mt-1 border-t border-slate-800 flex items-center gap-1.5">
                  <input
                    type="text"
                    value={customLabelInput}
                    onChange={(e) => setCustomLabelInput(e.target.value)}
                    placeholder="Nombre humano (ej. Pasillo)"
                    className="flex-1 min-w-0 px-2 py-1 rounded bg-slate-950 border border-slate-700 text-xs text-white focus:outline-none focus:border-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => handleCalibratePattern(simState.cruzId20b)}
                    className="px-2.5 py-1 rounded bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-mono font-bold flex items-center gap-1 shrink-0 cursor-pointer"
                  >
                    <Tag className="w-3 h-3" />
                    <span>Calibrar</span>
                  </button>
                </div>
              )}
          </div>

          {/* Tabla dividida: Lo que ve el Escarabajo vs Lectura Humana */}
          <div className="border border-slate-800 rounded-lg overflow-hidden">
            <div className="grid grid-cols-12 bg-slate-900 border-b border-slate-800 px-2 py-1.5 text-[10px] font-mono text-slate-400">
              <div className="col-span-2">Tick</div>
              <div className="col-span-4">ID (20b) · C3/C6</div>
              <div className="col-span-6 text-right">Diccionario Externo</div>
            </div>

            <div className="max-h-72 overflow-y-auto divide-y divide-slate-800/70">
              {simState.bitacora.length === 0 ? (
                <div className="p-4 text-center text-xs font-sans text-slate-500">
                  {simState.ojosConectadosACerebro
                    ? 'Sin estímulos sólidos capturados todavía. Pulsa Play, +1 Tick o coloca una forma en d=2.'
                    : 'Ojos → Cerebro en OFF: la bitácora no captura ningún ID.'}
                </div>
              ) : (
                simState.bitacora.map((row, idx) => {
                  const human = lookupDiccionarioExterno(row.idBinario20b, diccionario);
                  return (
                    <div
                      key={`${row.tick}-${row.idBinario20b}-${idx}`}
                      className="grid grid-cols-12 items-center px-2 py-1.5 text-[11px] font-mono tabular-nums hover:bg-slate-900/60"
                    >
                      <div className="col-span-2 text-slate-400">t={row.tick}</div>
                      <div className="col-span-4">
                        <div className="text-cyan-300 font-bold">{row.idHex}</div>
                        <div className="text-[10px] text-slate-400">
                          {row.fluxC3}/{row.fluxC6}
                        </div>
                      </div>
                      <div className="col-span-6 text-right font-sans">
                        {human ? (
                          <span className="text-emerald-300 font-medium block truncate">
                            {human.etiqueta}
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => handleCalibratePattern(row.idBinario20b)}
                            className="text-amber-300 hover:text-amber-200 underline text-[11px] cursor-pointer"
                            title="Asignar etiqueta a este ID en el diccionario externo"
                          >
                            Patrón nuevo — Calibrar
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          <div className="flex items-center justify-between text-[11px] font-sans text-slate-400 pt-1">
            <span>Entradas calibradas: {Object.keys(diccionario).length}</span>
            <button
              type="button"
              onClick={() => setDiccionario(crearCopiaDiccionarioEditable())}
              className="text-slate-300 hover:text-white flex items-center gap-1 cursor-pointer"
            >
              <Eraser className="w-3 h-3" />
              <span>Restaurar diccionario base</span>
            </button>
          </div>
        </div>
      </div>

      {/* VALIDACIÓN DE FASE 2 (5 CRITERIOS) */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-bold text-white">
              Validación Determinista de Fase 2 (Tablero 1:1 y Separación de Diccionario)
            </h2>
            <p className="text-xs font-sans text-slate-400">
              Verifica proyección 1:1 sin interpolación, aislamiento total de olor (tipo 2), determinismo de 3 formas, ceguera y corte causal.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setAuditTickKey((k) => k + 1)}
              className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200 cursor-pointer"
            >
              Re-ejecutar
            </button>
            <div
              className={`px-3 py-1 rounded-lg border text-xs font-mono font-bold flex items-center gap-1.5 ${
                validationReport.allPassed
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/40 text-rose-300'
              }`}
            >
              {validationReport.allPassed ? (
                <CheckCircle2 className="w-4 h-4" />
              ) : (
                <XCircle className="w-4 h-4" />
              )}
              <span>
                {validationReport.tests.filter((t) => t.pass).length} /{' '}
                {validationReport.tests.length} PASS
              </span>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3 font-semibold">Prueba</th>
                <th className="py-2 pr-3 font-semibold">Medición Recomputable</th>
                <th className="py-2 pr-3 font-semibold">Criterio Esperado</th>
                <th className="py-2 text-right font-semibold">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {validationReport.tests.map((t) => (
                <tr key={t.id}>
                  <td className="py-2 pr-3 text-slate-200 font-semibold whitespace-nowrap">
                    {t.id} · {t.title}
                  </td>
                  <td className="py-2 pr-3 text-cyan-300">{t.measured}</td>
                  <td className="py-2 pr-3 text-slate-400">{t.expected}</td>
                  <td className="py-2 text-right font-bold">
                    <span className={t.pass ? 'text-emerald-400' : 'text-rose-400'}>
                      {t.pass ? 'PASS' : 'FAIL'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

interface LiveEyeGridProps {
  title: string;
  grid: Uint8Array;
  activeRows: number;
  activeColStart: number;
  activeColEnd: number;
  litCount: number;
}

const LiveEyeGrid12x9: React.FC<LiveEyeGridProps> = ({
  title,
  grid,
  activeRows,
  activeColStart,
  activeColEnd,
  litCount,
}) => {
  return (
    <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
        <span className="text-slate-200 font-semibold truncate">{title}</span>
        <span className="text-cyan-300 font-bold shrink-0">{litCount} bits</span>
      </div>

      <div className="grid grid-cols-9 gap-[2px]">
        {Array.from({ length: TELAR_ROWS }).map((_, r) =>
          Array.from({ length: TELAR_COLS }).map((__, c) => {
            const val = grid[r * TELAR_COLS + c];
            const rowActive = r < activeRows;
            const colInEye = c >= activeColStart && c <= activeColEnd;
            const isActiveZone = rowActive && colInEye;
            const isCenterAxis = c === TELAR_CENTER_COL;
            const isF6C5Out = r === TELAR_ROW_F6 && c === TELAR_CENTER_COL;

            return (
              <div
                key={`${r}-${c}`}
                title={`F${r + 1}·C${c + 1} = ${val}`}
                className={`h-3.5 rounded-[2px] flex items-center justify-center text-[9px] font-mono tabular-nums ${
                  val > 0
                    ? 'bg-cyan-400 text-slate-950 font-bold'
                    : isF6C5Out
                    ? 'bg-amber-950/50 border border-amber-500/60 text-amber-300'
                    : isActiveZone
                    ? isCenterAxis
                      ? 'bg-slate-800 border border-cyan-500/40 text-slate-500'
                      : 'bg-slate-900 border border-slate-700/80 text-slate-600'
                    : 'bg-slate-950 border border-slate-900 text-slate-800'
                }`}
              >
                {val > 0 ? val : isF6C5Out ? '·' : ''}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};

interface LiveCerebroGridProps {
  grid: Uint8Array;
  f6c5: number;
  saturated: boolean;
  connected: boolean;
}

const LiveCerebroGrid12x9: React.FC<LiveCerebroGridProps> = ({
  grid,
  f6c5,
  saturated,
  connected,
}) => {
  return (
    <div className="p-2.5 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
      <div className="flex items-center justify-between text-[11px] font-mono tabular-nums">
        <span className="text-white font-semibold">
          Tórax / Cerebro (12 × 9 = 108 B)
        </span>
        <span className={connected ? 'text-amber-300 font-bold' : 'text-rose-400 font-bold'}>
          {connected ? `Cruz ADN · F6·C5=${f6c5}` : 'DESCONECTADO'}
        </span>
      </div>

      {/* Cabecera de columnas C1..C9 destacando C3, C5, C6 */}
      <div className="grid grid-cols-9 gap-[2px] text-[9px] font-mono text-center">
        {Array.from({ length: TELAR_COLS }).map((_, c) => (
          <div
            key={c}
            className={
              c === TELAR_CENTER_COL
                ? 'text-amber-300 font-bold'
                : c === TELAR_DUCT_L_COL || c === TELAR_DUCT_R_COL
                ? 'text-cyan-300 font-bold'
                : 'text-slate-500'
            }
          >
            C{c + 1}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-9 gap-[2px]">
        {Array.from({ length: TELAR_ROWS }).map((_, r) =>
          Array.from({ length: TELAR_COLS }).map((__, c) => {
            const val = grid[r * TELAR_COLS + c];
            const isCruz = c === TELAR_CENTER_COL || r === TELAR_ROW_F6;
            const isJunction = r === TELAR_ROW_F6 && c === TELAR_CENTER_COL;
            const isDuct = c === TELAR_DUCT_L_COL || c === TELAR_DUCT_R_COL;

            let cellClass = 'bg-slate-900 border border-slate-800 text-slate-600';
            if (isJunction) {
              if (saturated) {
                cellClass = 'bg-rose-500 border border-rose-200 text-slate-950 font-black';
              } else if (val > 0) {
                cellClass = 'bg-amber-400 border border-amber-200 text-slate-950 font-black';
              } else {
                cellClass = 'bg-amber-950/60 border border-amber-400/80 text-amber-300';
              }
            } else if (val > 0) {
              cellClass = isCruz
                ? 'bg-amber-400 border border-amber-200 text-slate-950 font-bold'
                : 'bg-cyan-400 border border-cyan-200 text-slate-950 font-bold';
            } else if (isCruz) {
              cellClass = 'bg-amber-950/25 border border-amber-500/45 text-amber-500/50';
            } else if (isDuct) {
              cellClass = 'bg-cyan-950/25 border border-cyan-500/40 text-cyan-500/50';
            }

            return (
              <div
                key={`${r}-${c}`}
                title={`F${r + 1}·C${c + 1} = ${val}`}
                className={`h-4 rounded-[2px] flex items-center justify-center text-[9px] font-mono tabular-nums ${cellClass}`}
              >
                {val > 0 ? val : isJunction ? '0' : ''}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
};
