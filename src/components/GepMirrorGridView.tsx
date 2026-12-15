/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PESTAÑA 9: GRILLA ESPEJO PROGRAMABLE (GEP)
 * Capa plana, visual y moldeable sobre el núcleo intacto luct-c99 (LuctRed).
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  StepForward,
  RotateCcw,
  Plus,
  Trash2,
  Download,
  Upload,
  Code2,
  Cable,
  Box,
  CheckCircle2,
  AlertTriangle,
  Eye,
} from 'lucide-react';
import {
  LUCT_COLS,
  LUCT_FILAS,
  LuctRed,
  luctRedMasaTotal,
} from '../kernel/luct_c99_red_mirror';
import {
  CableGEP,
  CajaGEP,
  GepAuditReport,
  GepPasoResumen,
  GepPresetId,
  GrillaEspejoGEP,
  TipoCeldaGEP,
  agregarCajaGEP,
  capturarResumenGEP,
  clonarGEP,
  conectarCableGEP,
  construirRedDesdeGEP,
  crearGEP,
  crearPresetGEP,
  ejecutarPasoGEP,
  eliminarCableGEP,
  eliminarCajaGEP,
  exportarGepAC99,
  exportarGepJson,
  importarGepJson,
  pintarCeldaGEP,
  runGepAuditSuite,
} from '../kernel/luct_gep_engine';
import { downloadTextArtifact } from '../utils/zenodoGithubBundle';

type HerramientaGEP =
  | 'TOGGLE_IN'
  | 'IN'
  | 'OUT_F6'
  | 'OUT_C3'
  | 'OUT_C6'
  | 'OUT_ADN20'
  | 'VACIO'
  | 'DIBUJAR_CAJA';

const CAJA_PALETTE = [
  { border: 'border-cyan-400/80', bg: 'bg-cyan-500/10', stroke: '#22d3ee', text: 'text-cyan-300' },
  { border: 'border-emerald-400/80', bg: 'bg-emerald-500/10', stroke: '#34d399', text: 'text-emerald-300' },
  { border: 'border-amber-400/80', bg: 'bg-amber-500/10', stroke: '#fbbf24', text: 'text-amber-300' },
  { border: 'border-violet-400/80', bg: 'bg-violet-500/10', stroke: '#a78bfa', text: 'text-violet-300' },
  { border: 'border-sky-400/80', bg: 'bg-sky-500/10', stroke: '#38bdf8', text: 'text-sky-300' },
  { border: 'border-rose-400/80', bg: 'bg-rose-500/10', stroke: '#fb7185', text: 'text-rose-300' },
] as const;

const COL_LABELS = ['C1', 'C2', 'C3', 'C4', 'C5', 'C6', 'C7', 'C8', 'C9'];

export const GepMirrorGridView: React.FC = () => {
  const [presetId, setPresetId] = useState<GepPresetId>('escarabajo_3_cajas');
  const [gep, setGep] = useState<GrillaEspejoGEP>(() => crearPresetGEP('escarabajo_3_cajas'));
  const redRef = useRef<LuctRed | null>(null);
  const pasoNumRef = useRef<number>(0);

  if (!redRef.current) {
    redRef.current = construirRedDesdeGEP(gep);
  }

  const [resumen, setResumen] = useState<GepPasoResumen>(() =>
    redRef.current
      ? capturarResumenGEP(gep, redRef.current, 0, 0)
      : {
          pasoNumero: 0,
          subTicksEjecutados: 0,
          masaTotalInyectada: 0,
          masaTotalMotor: 0,
          deltaMasa: 0,
          inyeccionesPaso: 0,
          nodos: [],
        }
  );

  const [herramienta, setHerramienta] = useState<HerramientaGEP>('TOGGLE_IN');
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [selectedCajaId, setSelectedCajaId] = useState<string>('cerebro');
  const [hoverCoord, setHoverCoord] = useState<{ f: number; c: number } | null>(null);
  const [dragBoxStart, setDragBoxStart] = useState<{ f: number; c: number } | null>(null);
  const [statusError, setStatusError] = useState<string | null>(null);
  const [showInternalNode, setShowInternalNode] = useState<boolean>(false);
  const [showC99Code, setShowC99Code] = useState<boolean>(false);
  const [auditReport, setAuditReport] = useState<GepAuditReport>(() => runGepAuditSuite());

  // Formulario rápido para nueva caja
  const [newCajaId, setNewCajaId] = useState<string>('modulo_a');
  const [newCajaModoInicio, setNewCajaModoInicio] = useState<'N1_ELASTICO' | 'N6_COMPLETO'>('N6_COMPLETO');
  const [newCajaModoF7, setNewCajaModoF7] = useState<'PEDAL_ACTIVO' | 'GUARDA_00'>('GUARDA_00');
  const [newCajaPeso, setNewCajaPeso] = useState<number>(9);

  // Formulario rápido para nuevo cable
  const [cableDesde, setCableDesde] = useState<string>('ojo_izq');
  const [cablePuertoOrigen, setCablePuertoOrigen] = useState<CableGEP['puertoOrigen']>('F6_C5_OUT');
  const [cableHacia, setCableHacia] = useState<string>('cerebro');
  const [cablePuertoDestino, setCablePuertoDestino] = useState<CableGEP['puertoDestino']>('C3');

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const cajaColorMap = useMemo(() => {
    const map = new Map<string, (typeof CAJA_PALETTE)[number]>();
    gep.cajas.forEach((c, idx) => {
      map.set(c.id, CAJA_PALETTE[idx % CAJA_PALETTE.length]);
    });
    return map;
  }, [gep.cajas]);

  const rebuildMotor = useCallback((nextGep: GrillaEspejoGEP, preferredCaja?: string) => {
    const freshRed = construirRedDesdeGEP(nextGep);
    redRef.current = freshRed;
    pasoNumRef.current = 0;
    if (freshRed) {
      setResumen(capturarResumenGEP(nextGep, freshRed, 0, 0));
    } else {
      setResumen({
        pasoNumero: 0,
        subTicksEjecutados: 0,
        masaTotalInyectada: 0,
        masaTotalMotor: 0,
        deltaMasa: 0,
        inyeccionesPaso: 0,
        nodos: [],
      });
    }
    if (preferredCaja && nextGep.cajas.some((c) => c.id === preferredCaja)) {
      setSelectedCajaId(preferredCaja);
    } else if (nextGep.cajas.length > 0) {
      setSelectedCajaId(nextGep.cajas[0].id);
    } else {
      setSelectedCajaId('');
    }
    if (nextGep.cajas.length >= 2) {
      setCableDesde(nextGep.cajas[0].id);
      setCableHacia(nextGep.cajas[nextGep.cajas.length - 1].id);
    }
  }, []);

  const handleSelectPreset = useCallback(
    (id: GepPresetId) => {
      setIsPlaying(false);
      setStatusError(null);
      setPresetId(id);
      const next = crearPresetGEP(id);
      setGep(next);
      const pref = id === 'escarabajo_3_cajas' ? 'cerebro' : next.cajas[0]?.id;
      rebuildMotor(next, pref);
    },
    [rebuildMotor]
  );

  const handleResetMotorOnly = useCallback(() => {
    setIsPlaying(false);
    setStatusError(null);
    const cleaned = clonarGEP(gep);
    for (let f = 0; f < cleaned.filasTotales; f++) {
      for (let c = 0; c < cleaned.colsTotales; c++) {
        cleaned.celdas[f][c].valorSalida = 0;
      }
    }
    setGep(cleaned);
    rebuildMotor(cleaned, selectedCajaId);
  }, [gep, rebuildMotor, selectedCajaId]);

  const handleRunStep = useCallback(() => {
    if (gep.cajas.length === 0) {
      setStatusError('Agrega al menos 1 caja antes de ejecutar el motor.');
      setIsPlaying(false);
      return;
    }
    if (!redRef.current) {
      redRef.current = construirRedDesdeGEP(gep);
    }
    const red = redRef.current;
    if (!red) return;
    setStatusError(null);
    const nextGep = clonarGEP(gep);
    const nextPaso = pasoNumRef.current + 1;
    pasoNumRef.current = nextPaso;
    const stepSummary = ejecutarPasoGEP(nextGep, red, nextPaso);
    setGep(nextGep);
    setResumen(stepSummary);
  }, [gep]);

  useEffect(() => {
    if (!isPlaying) return;
    const timer = window.setInterval(() => {
      handleRunStep();
    }, 350);
    return () => window.clearInterval(timer);
  }, [isPlaying, handleRunStep]);

  const handleResizeGrid = (dim: number) => {
    setIsPlaying(false);
    setStatusError(null);
    const next = crearGEP(dim, dim, `Grilla Espejo ${dim}×${dim}`, gep.subTicksPorPaso);
    setGep(next);
    rebuildMotor(next);
  };

  const handleCellClick = (f: number, c: number) => {
    setStatusError(null);
    if (herramienta === 'DIBUJAR_CAJA') {
      if (!dragBoxStart) {
        setDragBoxStart({ f, c });
        return;
      }
      const f0 = Math.min(dragBoxStart.f, f);
      const c0 = Math.min(dragBoxStart.c, c);
      const alto = Math.abs(f - dragBoxStart.f) + 1;
      const ancho = Math.abs(c - dragBoxStart.c) + 1;
      setDragBoxStart(null);

      const candidateId =
        newCajaId.trim() && !gep.cajas.some((bx) => bx.id === newCajaId.trim())
          ? newCajaId.trim()
          : `caja_${gep.cajas.length}`;

      const next = clonarGEP(gep);
      const err = agregarCajaGEP(next, {
        id: candidateId,
        nodoIndex: next.cajas.length,
        filaInicio: f0,
        colInicio: c0,
        alto,
        ancho,
        modoInicio: newCajaModoInicio,
        modoF7: newCajaModoF7,
        pesoPorBit: newCajaPeso,
      });
      if (err) {
        setStatusError(err);
        return;
      }
      setNewCajaId(`caja_${next.cajas.length}`);
      setGep(next);
      rebuildMotor(next, candidateId);
      setHerramienta('TOGGLE_IN');
      return;
    }

    const next = clonarGEP(gep);
    const cell = next.celdas[f][c];
    if (cell.cajaId) {
      setSelectedCajaId(cell.cajaId);
    }

    if (herramienta === 'TOGGLE_IN') {
      if (cell.tipo === 'IN') {
        cell.valorEntrada = cell.valorEntrada > 0 ? 0 : 1;
      } else if (cell.cajaId) {
        pintarCeldaGEP(next, f, c, 'IN', 1);
      } else {
        setStatusError(`La celda (${f}, ${c}) está fuera de una caja. Dibuja o selecciona una caja primero.`);
        return;
      }
    } else {
      if (herramienta !== 'VACIO' && !cell.cajaId) {
        setStatusError(`Solo puedes asignar ${herramienta} dentro de una Caja.`);
        return;
      }
      pintarCeldaGEP(next, f, c, herramienta as TipoCeldaGEP, herramienta === 'IN' ? 1 : 0);
    }
    setGep(next);
  };

  const handleToggleEyeInputs = (targetCajaId: string, active: boolean) => {
    const next = clonarGEP(gep);
    const caja = next.cajas.find((c) => c.id === targetCajaId);
    if (!caja) return;
    for (let f = caja.filaInicio; f < caja.filaInicio + caja.alto; f++) {
      for (let c = caja.colInicio; c < caja.colInicio + caja.ancho; c++) {
        if (next.celdas[f][c].tipo === 'IN') {
          next.celdas[f][c].valorEntrada = active ? 1 : 0;
        }
      }
    }
    setGep(next);
  };

  const handleUpdateCajaConfig = (
    cajaId: string,
    patch: Partial<Pick<CajaGEP, 'modoInicio' | 'modoF7' | 'pesoPorBit'>>
  ) => {
    setIsPlaying(false);
    const next = clonarGEP(gep);
    const target = next.cajas.find((c) => c.id === cajaId);
    if (!target) return;
    Object.assign(target, patch);
    setGep(next);
    rebuildMotor(next, cajaId);
  };

  const handleDeleteCaja = (cajaId: string) => {
    setIsPlaying(false);
    const next = clonarGEP(gep);
    eliminarCajaGEP(next, cajaId);
    setGep(next);
    rebuildMotor(next);
  };

  const handleAddCable = () => {
    setStatusError(null);
    const next = clonarGEP(gep);
    const err = conectarCableGEP(next, {
      desdeCajaId: cableDesde,
      puertoOrigen: cablePuertoOrigen,
      haciaCajaId: cableHacia,
      puertoDestino: cablePuertoDestino,
    });
    if (err) {
      setStatusError(err);
      return;
    }
    setIsPlaying(false);
    setGep(next);
    rebuildMotor(next, selectedCajaId);
  };

  const handleDeleteCable = (idx: number) => {
    setIsPlaying(false);
    const next = clonarGEP(gep);
    eliminarCableGEP(next, idx);
    setGep(next);
    rebuildMotor(next, selectedCajaId);
  };

  const handleExportJson = () => {
    downloadTextArtifact(
      'programa_gep.json',
      exportarGepJson(gep),
      'application/json;charset=utf-8'
    );
  };

  const handleImportJsonFile = (ev: React.ChangeEvent<HTMLInputElement>) => {
    const file = ev.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const txt = typeof reader.result === 'string' ? reader.result : '';
      const { gep: imported, error } = importarGepJson(txt);
      if (error || !imported) {
        setStatusError(error || 'Archivo JSON inválido.');
        return;
      }
      setIsPlaying(false);
      setStatusError(null);
      setGep(imported);
      rebuildMotor(imported, imported.cajas[0]?.id);
    };
    reader.readAsText(file);
    ev.target.value = '';
  };

  const c99Source = useMemo(() => exportarGepAC99(gep), [gep]);

  const selectedCaja = gep.cajas.find((c) => c.id === selectedCajaId) ?? gep.cajas[0] ?? null;
  const selectedNodoRuntime =
    selectedCaja && redRef.current ? redRef.current.nodos[selectedCaja.nodoIndex] ?? null : null;

  const hoverCell = hoverCoord ? gep.celdas[hoverCoord.f]?.[hoverCoord.c] : null;
  const hoverCaja = hoverCell?.cajaId
    ? gep.cajas.find((b) => b.id === hoverCell.cajaId) ?? null
    : null;

  return (
    <div className="space-y-5 text-slate-100">
      {/* 1. CABECERA TELEMÉTRICA SUPERIOR */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono">
              <span>Grilla Espejo Programable (GEP)</span>
              <span aria-hidden="true">·</span>
              <span>Traductor plano sobre LuctRed (hasta 64 nodos, 128 cables)</span>
              <span aria-hidden="true">·</span>
              <span className="text-emerald-400">Núcleo C99 intacto</span>
            </div>
            <h1 className="text-lg sm:text-xl font-semibold text-white">
              Tablero Plano de Cajas, Entradas IN/OUT y Cableado Conservativo
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { id: 'escarabajo_3_cajas', label: 'Escarabajo 3 Cajas' },
                { id: 'pulso_umbral_54', label: 'Pulso 54 (1 Caja)' },
                { id: 'anillo_4_cajas', label: 'Anillo 4 Cajas' },
                { id: 'lienzo_libre_16', label: 'Lienzo Libre' },
              ] as const
            ).map((p) => (
              <button
                key={p.id}
                type="button"
                onClick={() => handleSelectPreset(p.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-mono transition-colors cursor-pointer whitespace-nowrap ${
                  presetId === p.id
                    ? 'bg-cyan-500 text-slate-950 font-bold'
                    : 'bg-slate-900 border border-slate-700 text-slate-300 hover:border-cyan-400'
                }`}
              >
                {p.label}
              </button>
            ))}
          </div>
        </div>

        {/* Cinta de métricas y controles de ejecución */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 pt-2 border-t border-slate-800/80 font-mono tabular-nums">
          <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
            <div className="text-[11px] text-slate-400">Paso GEP / Sub-ticks</div>
            <div className="text-base font-semibold text-white">
              {resumen.pasoNumero} <span className="text-xs text-slate-400">/ {resumen.subTicksEjecutados} ticks</span>
            </div>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
            <div className="text-[11px] text-slate-400">Cajas / Cables</div>
            <div className="text-base font-semibold text-cyan-300">
              {gep.cajas.length} <span className="text-xs text-slate-400">/ {gep.cables.length}</span>
            </div>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
            <div className="text-[11px] text-slate-400">Masa Inyectada</div>
            <div className="text-base font-semibold text-white">{resumen.masaTotalInyectada}</div>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
            <div className="text-[11px] text-slate-400">Masa en Motor</div>
            <div className="text-base font-semibold text-emerald-300">{resumen.masaTotalMotor}</div>
          </div>
          <div className="bg-slate-950 border border-slate-800 rounded-lg px-3 py-2">
            <div className="text-[11px] text-slate-400">Balance (Δ)</div>
            <div
              className={`text-base font-semibold ${
                resumen.deltaMasa === 0 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              Δ = {resumen.deltaMasa}
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleRunStep}
              className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <StepForward className="w-3.5 h-3.5" />
              <span>Ejecutar 1 Paso ({gep.subTicksPorPaso} sub-ticks)</span>
            </button>
            <button
              type="button"
              onClick={() => setIsPlaying((p) => !p)}
              className={`px-3.5 py-2 rounded-lg text-xs font-mono font-semibold flex items-center gap-1.5 border cursor-pointer whitespace-nowrap ${
                isPlaying
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200'
                  : 'bg-slate-900 border-slate-700 text-slate-200 hover:border-cyan-400'
              }`}
            >
              {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isPlaying ? 'Pausar' : 'Auto-Play'}</span>
            </button>
            <button
              type="button"
              onClick={handleResetMotorOnly}
              className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar Motor</span>
            </button>
          </div>

          {presetId === 'escarabajo_3_cajas' && (
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono">
              <span className="text-slate-400">Prueba rápida ojos:</span>
              <button
                type="button"
                onClick={() => {
                  handleToggleEyeInputs('ojo_izq', true);
                  handleToggleEyeInputs('ojo_der', false);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/50 text-cyan-300 cursor-pointer whitespace-nowrap"
              >
                Solo Ojo Izq
              </button>
              <button
                type="button"
                onClick={() => {
                  handleToggleEyeInputs('ojo_izq', false);
                  handleToggleEyeInputs('ojo_der', true);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-500/50 text-emerald-300 cursor-pointer whitespace-nowrap"
              >
                Solo Ojo Der
              </button>
              <button
                type="button"
                onClick={() => {
                  handleToggleEyeInputs('ojo_izq', true);
                  handleToggleEyeInputs('ojo_der', true);
                }}
                className="px-2.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/50 text-amber-300 cursor-pointer whitespace-nowrap"
              >
                Ambos Ojos
              </button>
            </div>
          )}
        </div>

        {statusError && (
          <div className="px-3 py-2 rounded-lg bg-rose-950/60 border border-rose-500/50 text-rose-200 text-xs font-mono">
            {statusError}
          </div>
        )}
      </div>

      {/* 2. CONSOLA ASIMÉTRICA: CONTROLES (IZQ) + TABLERO PLANO (CENTRO) */}
      <div className="grid grid-cols-1 xl:grid-cols-[360px_minmax(0,1fr)] gap-5 items-start">
        {/* Columna izquierda de edición */}
        <div className="space-y-4">
          {/* Paleta de celdas */}
          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white">1. Herramienta de Pintado</h2>
              <div className="flex items-center gap-1 text-[11px] font-mono">
                {[12, 16, 20].map((dim) => (
                  <button
                    key={dim}
                    type="button"
                    onClick={() => handleResizeGrid(dim)}
                    className={`px-2 py-0.5 rounded border cursor-pointer ${
                      gep.filasTotales === dim
                        ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200'
                        : 'bg-slate-900 border-slate-700 text-slate-400 hover:text-white'
                    }`}
                    title={`Reiniciar con grilla plana de ${dim}×${dim}`}
                  >
                    {dim}×{dim}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-xs font-mono">
              {(
                [
                  { id: 'TOGGLE_IN', label: 'Alternar IN (0/1)' },
                  { id: 'DIBUJAR_CAJA', label: '+ Dibujar Caja' },
                  { id: 'IN', label: 'Pintar IN' },
                  { id: 'OUT_F6', label: 'Pintar OUT_F6' },
                  { id: 'OUT_C3', label: 'Pintar OUT_C3' },
                  { id: 'OUT_C6', label: 'Pintar OUT_C6' },
                  { id: 'OUT_ADN20', label: 'Pintar OUT_ADN20' },
                  { id: 'VACIO', label: 'Borrar Celda' },
                ] as const
              ).map((tool) => (
                <button
                  key={tool.id}
                  type="button"
                  onClick={() => {
                    setHerramienta(tool.id);
                    setDragBoxStart(null);
                  }}
                  className={`px-2.5 py-2 rounded-lg border text-left transition-colors cursor-pointer truncate ${
                    herramienta === tool.id
                      ? 'bg-cyan-500 text-slate-950 border-cyan-300 font-bold'
                      : 'bg-slate-900 border-slate-800 text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {tool.label}
                </button>
              ))}
            </div>

            {herramienta === 'DIBUJAR_CAJA' && (
              <div className="p-3 rounded-lg bg-slate-950 border border-cyan-500/40 space-y-2 text-xs font-mono">
                <div className="text-cyan-300">
                  {dragBoxStart
                    ? `Esquina inicial (${dragBoxStart.f}, ${dragBoxStart.c}): haz clic en la esquina opuesta.`
                    : 'Haz clic en 2 celdas opuestas del tablero para crear la Caja.'}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400 block">Nombre Caja</span>
                    <input
                      type="text"
                      value={newCajaId}
                      onChange={(e) => setNewCajaId(e.target.value)}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-[10px] text-slate-400 block">Peso × bit</span>
                    <input
                      type="number"
                      min={1}
                      max={63}
                      value={newCajaPeso}
                      onChange={(e) => setNewCajaPeso(Math.max(1, Number(e.target.value) || 9))}
                      className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white tabular-nums"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newCajaModoInicio}
                    onChange={(e) =>
                      setNewCajaModoInicio(e.target.value as 'N1_ELASTICO' | 'N6_COMPLETO')
                    }
                    className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    <option value="N6_COMPLETO">N6_COMPLETO</option>
                    <option value="N1_ELASTICO">N1_ELASTICO</option>
                  </select>
                  <select
                    value={newCajaModoF7}
                    onChange={(e) =>
                      setNewCajaModoF7(e.target.value as 'PEDAL_ACTIVO' | 'GUARDA_00')
                    }
                    className="px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    <option value="GUARDA_00">F7 GUARDA_00</option>
                    <option value="PEDAL_ACTIVO">F7 PEDAL_ACTIVO</option>
                  </select>
                </div>
              </div>
            )}

            <div className="flex items-center justify-between pt-2 border-t border-slate-800/80 text-xs font-mono">
              <span className="text-slate-400">Sub-ticks por paso:</span>
              <input
                type="number"
                min={1}
                max={32}
                value={gep.subTicksPorPaso}
                onChange={(e) => {
                  const v = Math.max(1, Math.min(32, Math.floor(Number(e.target.value) || 4)));
                  const next = clonarGEP(gep);
                  next.subTicksPorPaso = v;
                  setGep(next);
                }}
                className="w-20 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white text-right tabular-nums"
              />
            </div>
          </div>

          {/* Lista de Cajas */}
          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
                <Box className="w-4 h-4 text-cyan-400" />
                <span>2. Cajas → Nodos LuctRed ({gep.cajas.length}/64)</span>
              </h2>
            </div>

            {gep.cajas.length === 0 ? (
              <p className="text-xs text-slate-400">
                Sin cajas todavía. Selecciona "+ Dibujar Caja" y marca 2 esquinas en la grilla.
              </p>
            ) : (
              <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
                {gep.cajas.map((caja) => {
                  const pal = cajaColorMap.get(caja.id) ?? CAJA_PALETTE[0];
                  const snap = resumen.nodos.find((n) => n.cajaId === caja.id);
                  const isSel = selectedCaja?.id === caja.id;
                  return (
                    <div
                      key={caja.id}
                      onClick={() => setSelectedCajaId(caja.id)}
                      className={`p-2.5 rounded-lg border text-xs font-mono space-y-2 cursor-pointer transition-colors ${
                        isSel
                          ? `bg-slate-900 ${pal.border}`
                          : 'bg-slate-950 border-slate-800 hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span className={`font-bold truncate ${pal.text}`}>{caja.id}</span>
                          <span className="text-slate-500">N{caja.nodoIndex}</span>
                          <span className="text-[11px] text-slate-400 tabular-nums">
                            [{caja.filaInicio},{caja.colInicio}] {caja.alto}×{caja.ancho}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteCaja(caja.id);
                          }}
                          className="text-slate-400 hover:text-rose-400 p-1 cursor-pointer"
                          title={`Eliminar caja ${caja.id}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 text-[11px]">
                        <select
                          value={caja.modoInicio}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            handleUpdateCajaConfig(caja.id, {
                              modoInicio: e.target.value as 'N1_ELASTICO' | 'N6_COMPLETO',
                            })
                          }
                          className="px-1.5 py-1 rounded bg-slate-900 border border-slate-800 text-slate-200"
                        >
                          <option value="N6_COMPLETO">N6</option>
                          <option value="N1_ELASTICO">N1</option>
                        </select>
                        <select
                          value={caja.modoF7}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            handleUpdateCajaConfig(caja.id, {
                              modoF7: e.target.value as 'PEDAL_ACTIVO' | 'GUARDA_00',
                            })
                          }
                          className="px-1.5 py-1 rounded bg-slate-900 border border-slate-800 text-slate-200"
                        >
                          <option value="GUARDA_00">F7=0</option>
                          <option value="PEDAL_ACTIVO">F7 Pedal</option>
                        </select>
                        <input
                          type="number"
                          min={1}
                          max={63}
                          value={caja.pesoPorBit}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) =>
                            handleUpdateCajaConfig(caja.id, {
                              pesoPorBit: Math.max(1, Math.min(63, Number(e.target.value) || 9)),
                            })
                          }
                          title="Peso por bit (recomendado 9)"
                          className="px-1.5 py-1 rounded bg-slate-900 border border-slate-800 text-white text-right tabular-nums"
                        />
                      </div>

                      {snap && (
                        <div className="text-[11px] text-slate-400 tabular-nums flex flex-wrap gap-x-2">
                          <span>F6_OUT={snap.outF6C5}</span>
                          <span>C3={snap.alaIzqC2C3C4}</span>
                          <span>C6={snap.alaDerC6C7C8}</span>
                          <span>ADN={snap.cruz20Hex}</span>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Cables entre Cajas */}
          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
            <h2 className="text-sm font-semibold text-white flex items-center gap-1.5">
              <Cable className="w-4 h-4 text-cyan-400" />
              <span>3. Cables entre Cajas ({gep.cables.length}/128)</span>
            </h2>

            {gep.cajas.length >= 2 ? (
              <div className="space-y-2 text-xs font-mono">
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={cableDesde}
                    onChange={(e) => setCableDesde(e.target.value)}
                    className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    {gep.cajas.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id}
                      </option>
                    ))}
                  </select>
                  <select
                    value={cablePuertoOrigen}
                    onChange={(e) =>
                      setCablePuertoOrigen(e.target.value as CableGEP['puertoOrigen'])
                    }
                    className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-cyan-300"
                  >
                    <option value="F6_C5_OUT">F6_C5_OUT</option>
                    <option value="C3">C3</option>
                    <option value="C6">C6</option>
                  </select>
                </div>
                <div className="grid grid-cols-2 gap-1.5">
                  <select
                    value={cableHacia}
                    onChange={(e) => setCableHacia(e.target.value)}
                    className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-white"
                  >
                    {gep.cajas.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.id}
                      </option>
                    ))}
                  </select>
                  <select
                    value={cablePuertoDestino}
                    onChange={(e) =>
                      setCablePuertoDestino(e.target.value as CableGEP['puertoDestino'])
                    }
                    className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-emerald-300"
                  >
                    <option value="C5_IN">C5_IN</option>
                    <option value="C3">C3</option>
                    <option value="C6">C6</option>
                  </select>
                </div>
                <button
                  type="button"
                  onClick={handleAddCable}
                  className="w-full py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-500/40 text-cyan-200 font-semibold flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Conectar Cable</span>
                </button>
              </div>
            ) : (
              <p className="text-xs text-slate-400">Necesitas al menos 2 cajas para tender cables.</p>
            )}

            {gep.cables.length > 0 && (
              <div className="space-y-1 max-h-36 overflow-y-auto text-[11px] font-mono">
                {gep.cables.map((cb, idx) => (
                  <div
                    key={`${cb.desdeCajaId}-${cb.puertoOrigen}-${cb.haciaCajaId}-${cb.puertoDestino}-${idx}`}
                    className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-950 border border-slate-800"
                  >
                    <span className="truncate text-slate-300">
                      {cb.desdeCajaId}.{cb.puertoOrigen} → {cb.haciaCajaId}.{cb.puertoDestino}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteCable(idx)}
                      className="text-slate-400 hover:text-rose-400 cursor-pointer shrink-0"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Columna derecha: Grilla Espejo plana + Inspector interno */}
        <div className="space-y-4">
          <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
              <div className="text-slate-300">
                <span className="text-white font-semibold">{gep.nombre}</span>
                <span className="text-slate-500 mx-2">·</span>
                <span>
                  {gep.filasTotales}×{gep.colsTotales} celdas
                </span>
              </div>
              <div className="text-slate-400 tabular-nums">
                {hoverCoord ? (
                  <span>
                    ({hoverCoord.f}, {hoverCoord.c}) · {hoverCaja ? hoverCaja.id : 'Sin caja'} ·{' '}
                    {hoverCell?.tipo ?? 'VACIO'} · IN={hoverCell?.valorEntrada ?? 0} · OUT=
                    {hoverCell?.tipo === 'OUT_ADN20'
                      ? `0x${(hoverCell.valorSalida >>> 0).toString(16).toUpperCase().padStart(5, '0')}`
                      : hoverCell?.valorSalida ?? 0}
                  </span>
                ) : (
                  <span>Haz clic sobre una celda IN para encender/apagar (0 ↔ 1)</span>
                )}
              </div>
            </div>

            {/* Tablero plano con overlay SVG de cables */}
            <div className="relative overflow-x-auto pb-1">
              <div
                className="relative mx-auto"
                style={{
                  width: '100%',
                  maxWidth: `${Math.min(760, gep.colsTotales * 54)}px`,
                }}
              >
                <div
                  className="grid gap-1 bg-slate-950 p-2 rounded-lg border border-slate-800 select-none"
                  style={{
                    gridTemplateColumns: `repeat(${gep.colsTotales}, minmax(0, 1fr))`,
                  }}
                >
                  {gep.celdas.map((row, f) =>
                    row.map((cell, c) => {
                      const pal = cell.cajaId ? cajaColorMap.get(cell.cajaId) : null;
                      const isDragOrigin = dragBoxStart?.f === f && dragBoxStart?.c === c;
                      const isActiveIn = cell.tipo === 'IN' && cell.valorEntrada > 0;
                      const isActiveOut = cell.tipo.startsWith('OUT_') && cell.valorSalida > 0;

                      let cellStyle = 'bg-slate-900/70 border-slate-800/80 text-slate-500';
                      if (pal) {
                        cellStyle = `${pal.bg} ${pal.border} text-slate-200`;
                      }
                      if (isActiveIn) {
                        cellStyle = 'bg-cyan-500/30 border-cyan-300 text-white font-bold';
                      } else if (cell.tipo === 'IN') {
                        cellStyle = 'bg-slate-900 border-cyan-500/50 text-cyan-300';
                      } else if (cell.tipo === 'OUT_F6') {
                        cellStyle = isActiveOut
                          ? 'bg-amber-500/35 border-amber-300 text-amber-100 font-bold'
                          : 'bg-slate-900 border-amber-500/40 text-amber-300';
                      } else if (cell.tipo === 'OUT_C3') {
                        cellStyle = isActiveOut
                          ? 'bg-sky-500/35 border-sky-300 text-sky-100 font-bold'
                          : 'bg-slate-900 border-sky-500/40 text-sky-300';
                      } else if (cell.tipo === 'OUT_C6') {
                        cellStyle = isActiveOut
                          ? 'bg-emerald-500/35 border-emerald-300 text-emerald-100 font-bold'
                          : 'bg-slate-900 border-emerald-500/40 text-emerald-300';
                      } else if (cell.tipo === 'OUT_ADN20') {
                        cellStyle = isActiveOut
                          ? 'bg-violet-500/35 border-violet-300 text-violet-100 font-bold'
                          : 'bg-slate-900 border-violet-500/40 text-violet-300';
                      }
                      if (isDragOrigin) {
                        cellStyle = 'bg-cyan-400/50 border-white text-white';
                      }

                      const shortTag =
                        cell.tipo === 'IN'
                          ? 'IN'
                          : cell.tipo === 'OUT_F6'
                          ? 'F6'
                          : cell.tipo === 'OUT_C3'
                          ? 'C3'
                          : cell.tipo === 'OUT_C6'
                          ? 'C6'
                          : cell.tipo === 'OUT_ADN20'
                          ? 'ADN'
                          : '';

                      const displayVal =
                        cell.tipo === 'IN'
                          ? String(cell.valorEntrada)
                          : cell.tipo === 'OUT_ADN20'
                          ? cell.valorSalida > 0
                            ? `${cell.valorSalida.toString(16).toUpperCase()}`
                            : '0'
                          : cell.tipo.startsWith('OUT_')
                          ? String(cell.valorSalida)
                          : '';

                      return (
                        <button
                          key={`${f}-${c}`}
                          type="button"
                          onMouseEnter={() => setHoverCoord({ f, c })}
                          onMouseLeave={() => setHoverCoord(null)}
                          onClick={() => handleCellClick(f, c)}
                          className={`aspect-square rounded border flex flex-col items-center justify-center leading-none font-mono tabular-nums cursor-crosshair transition-colors ${cellStyle}`}
                        >
                          {shortTag && (
                            <span className="text-[9px] tracking-tight opacity-85">{shortTag}</span>
                          )}
                          {displayVal !== '' && (
                            <span className="text-[11px] font-semibold mt-0.5 truncate max-w-full px-0.5">
                              {displayVal}
                            </span>
                          )}
                        </button>
                      );
                    })
                  )}
                </div>

                {/* Overlay SVG para visualizar cables entre cajas */}
                {gep.cables.length > 0 && (
                  <svg
                    viewBox={`0 0 ${gep.colsTotales * 100} ${gep.filasTotales * 100}`}
                    className="pointer-events-none absolute inset-2 w-[calc(100%-1rem)] h-[calc(100%-1rem)]"
                    preserveAspectRatio="none"
                  >
                    <defs>
                      <marker
                        id="gep-arrow"
                        markerWidth="6"
                        markerHeight="6"
                        refX="5"
                        refY="3"
                        orient="auto"
                      >
                        <path d="M0,0 L6,3 L0,6 Z" fill="#22d3ee" />
                      </marker>
                    </defs>
                    {gep.cables.map((cb, idx) => {
                      const src = gep.cajas.find((b) => b.id === cb.desdeCajaId);
                      const dst = gep.cajas.find((b) => b.id === cb.haciaCajaId);
                      if (!src || !dst) return null;
                      const x1 = (src.colInicio + src.ancho / 2) * 100;
                      const y1 = (src.filaInicio + src.alto) * 100 - 20;
                      const x2 = (dst.colInicio + dst.ancho / 2) * 100;
                      const y2 = dst.filaInicio * 100 + 20;
                      const cx = (x1 + x2) / 2;
                      const cy = (y1 + y2) / 2 - 40;
                      return (
                        <path
                          key={`wire-${idx}`}
                          d={`M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`}
                          fill="none"
                          stroke="#22d3ee"
                          strokeOpacity="0.55"
                          strokeWidth="4"
                          strokeDasharray="10 6"
                          markerEnd="url(#gep-arrow)"
                        />
                      );
                    })}
                  </svg>
                )}
              </div>
            </div>

            {/* Leyenda discreta + botón para inspeccionar el nodo LuctRed */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 text-xs font-mono">
              <div className="flex flex-wrap items-center gap-3 text-slate-400">
                <span className="text-cyan-300">IN: entrada × peso</span>
                <span className="text-amber-300">F6: disparo out_f6_c5</span>
                <span className="text-sky-300">C3: ala izquierda</span>
                <span className="text-emerald-300">C6: ala derecha</span>
                <span className="text-violet-300">ADN: firma 20 bits</span>
              </div>

              <button
                type="button"
                onClick={() => setShowInternalNode((v) => !v)}
                className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center gap-1.5 cursor-pointer"
              >
                <Eye className="w-3.5 h-3.5 text-cyan-400" />
                <span>{showInternalNode ? 'Ocultar' : 'Inspeccionar'} Nodo Interno 108 B</span>
              </button>
            </div>
          </div>

          {/* Inspector opcional del contenedor interno LuctRed (demuestra C9 y F7 intactos) */}
          {showInternalNode && selectedCaja && selectedNodoRuntime && (
            <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                <div className="text-white font-semibold">
                  Espejo Interno `LuctRed.nodos[{selectedCaja.nodoIndex}]` ({selectedCaja.id})
                </div>
                <div className="text-slate-400 tabular-nums">
                  Nivel N{selectedNodoRuntime.nivel} · Masa total={luctRedMasaTotal(redRef.current!)} · F7 masa=
                  {resumen.nodos.find((n) => n.cajaId === selectedCaja.id)?.f7Masa ?? 0}
                </div>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-center text-[11px] font-mono tabular-nums border-collapse">
                  <thead>
                    <tr className="border-b border-slate-800 text-slate-400">
                      <th className="py-1 px-1.5 text-left">Fila</th>
                      {COL_LABELS.map((colLbl) => (
                        <th key={colLbl} className="py-1 px-1.5">
                          {colLbl}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/60">
                    {Array.from({ length: LUCT_FILAS }, (_, r) => {
                      const isF6 = r === 5;
                      const isF7Guard = r === 6 && selectedCaja.modoF7 === 'GUARDA_00';
                      return (
                        <tr key={r} className={isF6 ? 'bg-amber-500/10' : isF7Guard ? 'bg-slate-900/80' : ''}>
                          <td className="py-1 px-1.5 text-left text-slate-400">
                            F{r + 1}
                            {isF6 ? ' (F6)' : isF7Guard ? ' (00)' : ''}
                          </td>
                          {Array.from({ length: LUCT_COLS }, (__, col) => {
                            const val =
                              col === 8
                                ? selectedNodoRuntime.c9_reloj[r]
                                : selectedNodoRuntime.m[r][col];
                            return (
                              <td
                                key={col}
                                className={`py-1 px-1.5 ${
                                  col === 8
                                    ? 'text-slate-500'
                                    : val > 0
                                    ? 'text-cyan-300 font-semibold'
                                    : 'text-slate-600'
                                }`}
                              >
                                {col === 8 ? `clk:${val}` : val}
                              </td>
                            );
                          })}
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. VALIDACIÓN AUTOMÁTICA 5/5 Y EXPORTACIÓN JSON / C99 */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2 text-xs font-mono">
              <span className={auditReport.allPassed ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                {auditReport.items.filter((i) => i.pass).length} / {auditReport.items.length} PASS
              </span>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400">Criterios oficiales de validación GEP (Sección 8)</span>
            </div>
            <h2 className="text-base font-semibold text-white">
              Auditoría GEP, Guardado JSON y Exportación Directa a C99
            </h2>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setAuditReport(runGepAuditSuite())}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono font-semibold cursor-pointer whitespace-nowrap"
            >
              Re-ejecutar 5/5
            </button>
            <button
              type="button"
              onClick={handleExportJson}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-emerald-500/50 text-emerald-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar JSON</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-cyan-500/50 text-cyan-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importar JSON</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportJsonFile}
              className="hidden"
            />
            <button
              type="button"
              onClick={() => setShowC99Code((v) => !v)}
              className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-amber-500/50 text-amber-300 text-xs font-mono font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Code2 className="w-3.5 h-3.5" />
              <span>{showC99Code ? 'Ocultar C99' : 'Ver C99'}</span>
            </button>
            <button
              type="button"
              onClick={() => downloadTextArtifact('mi_programa_gep.c', c99Source)}
              className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              <span>Exportar mi_programa_gep.c</span>
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-2.5 text-xs font-mono tabular-nums">
          {auditReport.items.map((item) => (
            <div
              key={item.id}
              className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-cyan-300 font-semibold truncate" title={item.id}>
                  {item.id}
                </span>
                <span
                  className={`flex items-center gap-1 font-bold shrink-0 ${
                    item.pass ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {item.pass ? (
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  ) : (
                    <AlertTriangle className="w-3.5 h-3.5" />
                  )}
                  {item.pass ? 'PASS' : 'FAIL'}
                </span>
              </div>
              <div className="text-slate-200 font-sans text-xs">{item.titulo}</div>
              <div className="text-[11px] text-slate-400 break-words">{item.medido}</div>
            </div>
          ))}
        </div>

        {showC99Code && (
          <div className="rounded-lg bg-slate-950 border border-slate-800 p-3 overflow-x-auto">
            <pre className="text-[11px] font-mono text-emerald-200 leading-relaxed whitespace-pre">
              {c99Source}
            </pre>
          </div>
        )}
      </div>
    </div>
  );
};
