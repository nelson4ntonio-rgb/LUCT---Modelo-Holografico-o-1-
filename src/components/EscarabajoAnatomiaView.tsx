/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * PESTAÑA 1: ANATOMÍA DEL ESCARABAJO (InsectoContenedor)
 * Editor estructural y visual de grillas replegables 9 B / 18 B .. 108 B,
 * silueta dorsal interactiva, cableado de compuertas (F6, C5) / C3 / C6 → C5
 * e inspector de memoria y crecimiento F11 (mod 9). Sin ticks de simulación.
 */

import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  Download,
  Eye,
  Layers,
  Link2,
  Maximize2,
  Minimize2,
  Plus,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  ESCARABAJO_STORAGE_KEY,
  EnlaceCompuerta,
  GrillaOrgano,
  InsectoContenedor,
  PuertoGrilla,
  ZONA_ANATOMICA_META,
  addEnlaceCompuerta,
  computeGrillaActiveBytes,
  computeGrillaMaxBytes,
  computeInsectoActiveBytesTotal,
  computeInsectoMaxBytesTotal,
  createDefaultInsectoContenedor,
  parseInsectoContenedorJson,
  removeEnlaceCompuerta,
  renameGrillaOrgano,
  runEscabajoAnatomiaValidation,
  serializeInsectoContenedorJson,
  setAllGrillasFolded,
  setGrillaLevel,
  toggleAntenaOlfato,
  toggleElitrosZ,
  toggleGrillaAutoF11,
  toggleGrillaFold,
  toggleLegCellSize,
  toggleOjosMode,
} from '../kernel/luct_escarabajo_anatomia';
import {
  TELAR_CENTER_COL,
  TELAR_COLS,
  TELAR_DUCT_L_COL,
  TELAR_DUCT_R_COL,
  TELAR_ROWS,
  TELAR_ROW_F11,
  TELAR_ROW_F6,
} from '../kernel/luct_telar_toroidal_108b_engine';

function loadInitialInsecto(): InsectoContenedor {
  if (typeof window === 'undefined') return createDefaultInsectoContenedor();
  try {
    const raw = window.localStorage.getItem(ESCARABAJO_STORAGE_KEY);
    if (!raw) return createDefaultInsectoContenedor();
    return parseInsectoContenedorJson(raw) ?? createDefaultInsectoContenedor();
  } catch {
    return createDefaultInsectoContenedor();
  }
}

function portShortLabel(p: PuertoGrilla): string {
  switch (p) {
    case 'F6_C5_OUT':
      return '(F6, C5)';
    case 'DUCTO_C3':
      return 'Ducto C3';
    case 'DUCTO_C6':
      return 'Ducto C6';
    case 'C5_IN':
    default:
      return 'Entrada C5';
  }
}

function linkStrokeColor(p: PuertoGrilla, isRelated: boolean): string {
  if (p === 'DUCTO_C3') return isRelated ? '#22d3ee' : '#0891b2';
  if (p === 'DUCTO_C6') return isRelated ? '#2dd4bf' : '#0d9488';
  return isRelated ? '#fbbf24' : '#b45309';
}

function zoneAccentClasses(zona: GrillaOrgano['zona'], selected: boolean): string {
  if (selected) {
    return 'border-cyan-400 bg-slate-900/95 ring-1 ring-cyan-400/60';
  }
  switch (zona) {
    case 'TORAX_CEREBRO':
      return 'border-amber-400/50 bg-[#0d1322]/95 hover:border-amber-300';
    case 'ABDOMEN_ESTOMAGO':
      return 'border-emerald-500/50 bg-[#0b1418]/95 hover:border-emerald-300';
    case 'ELITRO_Z':
      return 'border-purple-400/50 bg-[#121022]/95 hover:border-purple-300';
    case 'CABEZA_OLFATO':
      return 'border-teal-400/50 bg-[#0c161d]/95 hover:border-teal-300';
    case 'CABEZA_VISTA':
      return 'border-sky-500/45 bg-[#0b1220]/95 hover:border-sky-300';
    default:
      return 'border-slate-700 bg-[#0b0f1a]/95 hover:border-cyan-400/70';
  }
}

interface UnfoldedMatrixProps {
  grilla: GrillaOrgano;
}

const UnfoldedOrganMatrix: React.FC<UnfoldedMatrixProps> = ({ grilla }) => {
  if (grilla.esCelulaUnitaria) {
    return (
      <div className="space-y-1.5 pt-1.5 border-t border-slate-800">
        <div className="text-[10px] font-mono text-slate-400 flex items-center justify-between gap-2">
          <span>Célula Unitaria 1 × 9 (9 B)</span>
          <span className="text-amber-300">C5 Eje</span>
        </div>
        <div className="grid grid-cols-9 gap-0.5 font-mono text-[10px] tabular-nums">
          {Array.from({ length: TELAR_COLS }).map((_, c) => {
            const val = grilla.celdas[c] ?? 0;
            const isCenter = c === TELAR_CENTER_COL;
            const isDuct = c === TELAR_DUCT_L_COL || c === TELAR_DUCT_R_COL;
            const isWall = c === 0 || c === 8;
            return (
              <div
                key={c}
                title={`C${c + 1} = ${val}`}
                className={`h-6 flex flex-col items-center justify-center rounded border ${
                  isCenter
                    ? 'bg-amber-500/20 border-amber-400/70 text-amber-200 font-bold'
                    : isDuct
                    ? 'bg-cyan-500/15 border-cyan-500/40 text-cyan-200'
                    : isWall
                    ? 'bg-slate-950 border-slate-800 text-slate-500'
                    : 'bg-slate-900 border-slate-800 text-slate-300'
                }`}
              >
                <span className="text-[8px] opacity-70 leading-none">C{c + 1}</span>
                <span className="leading-none">{val}</span>
              </div>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1 pt-1.5 border-t border-slate-800">
      <div className="flex items-center justify-between text-[10px] font-mono text-slate-400">
        <span>Matriz 12 × 9 ({computeGrillaActiveBytes(grilla)} B activos)</span>
        <span className="text-amber-300">Cruz ADN 20 B</span>
      </div>
      <div className="overflow-x-auto">
        <div className="grid grid-cols-10 gap-px font-mono text-[9px] tabular-nums min-w-[216px]">
          <div className="text-slate-500 text-center">F</div>
          {Array.from({ length: TELAR_COLS }).map((_, c) => {
            const isCenter = c === TELAR_CENTER_COL;
            const isDuct = c === TELAR_DUCT_L_COL || c === TELAR_DUCT_R_COL;
            const isWall = c === 0 || c === 8;
            return (
              <div
                key={c}
                className={`text-center font-bold ${
                  isCenter
                    ? 'text-amber-300'
                    : isDuct
                    ? 'text-cyan-300'
                    : isWall
                    ? 'text-slate-600'
                    : 'text-slate-400'
                }`}
              >
                C{c + 1}
              </div>
            );
          })}

          {Array.from({ length: TELAR_ROWS }).map((_, r) => {
            const rowActive = ((grilla.mascaraFilasActivas >> r) & 1) === 1;
            const isF6 = r === TELAR_ROW_F6;
            const isF11 = r === TELAR_ROW_F11;
            return (
              <React.Fragment key={r}>
                <div
                  className={`px-0.5 flex items-center justify-end pr-1 ${
                    isF6
                      ? 'text-amber-300 font-bold'
                      : isF11
                      ? 'text-purple-300 font-bold'
                      : rowActive
                      ? 'text-slate-300'
                      : 'text-slate-700'
                  }`}
                >
                  {r + 1}
                </div>
                {Array.from({ length: TELAR_COLS }).map((_, c) => {
                  const val = grilla.celdas[r * TELAR_COLS + c] ?? 0;
                  const isCruz = c === TELAR_CENTER_COL || isF6;
                  const isDuct = c === TELAR_DUCT_L_COL || c === TELAR_DUCT_R_COL;
                  const isWall = c === 0 || c === 8;
                  const cellActive = rowActive || c === TELAR_CENTER_COL;
                  return (
                    <div
                      key={c}
                      title={`F${r + 1}·C${c + 1} = ${val}`}
                      className={`h-4 flex items-center justify-center rounded-[2px] border ${
                        isCruz
                          ? 'bg-amber-500/20 border-amber-400/60 text-amber-200 font-bold'
                          : !cellActive
                          ? 'bg-slate-950/80 border-slate-900 text-slate-700 opacity-45'
                          : isDuct
                          ? 'bg-cyan-500/15 border-cyan-500/45 text-cyan-200'
                          : isWall
                          ? 'bg-slate-950 border-slate-800 text-slate-500'
                          : 'bg-slate-900 border-slate-800 text-slate-300'
                      }`}
                    >
                      {val}
                    </div>
                  );
                })}
              </React.Fragment>
            );
          })}
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2 text-[9px] font-mono text-slate-400 pt-0.5">
        <span className="text-amber-300">Dorado: Cruz (C5,F6)</span>
        <span className="text-cyan-300">Cian: Ductos C3/C6</span>
        <span className="text-slate-500">Oscuro: C1/C9 + inactivas</span>
      </div>
    </div>
  );
};

export const EscarabajoAnatomiaView: React.FC = () => {
  const [insecto, setInsecto] = useState<InsectoContenedor>(() => loadInitialInsecto());
  const [selectedId, setSelectedId] = useState<string>('cerebro');
  const [newLinkPort, setNewLinkPort] = useState<PuertoGrilla>('F6_C5_OUT');
  const [newLinkDestId, setNewLinkDestId] = useState<string>('estomago');
  const [linkError, setLinkError] = useState<string | null>(null);
  const [showJsonPreview, setShowJsonPreview] = useState<boolean>(false);

  // Persistir InsectoContenedor para continuidad hacia Fase 2
  useEffect(() => {
    try {
      window.localStorage.setItem(
        ESCARABAJO_STORAGE_KEY,
        serializeInsectoContenedorJson(insecto)
      );
    } catch {
      // Ignorar cuota llena en modo incógnito
    }
  }, [insecto]);

  const selectedGrilla = useMemo(() => {
    return (
      insecto.grillas.find((g) => g.id === selectedId) ?? insecto.grillas[0] ?? null
    );
  }, [insecto.grillas, selectedId]);

  // Ajustar destino sugerido cuando cambia el órgano seleccionado
  useEffect(() => {
    if (!selectedGrilla) return;
    const candidate = insecto.grillas.find((g) => g.id !== selectedGrilla.id);
    if (candidate) setNewLinkDestId(candidate.id);
    setLinkError(null);
  }, [selectedGrilla?.id, insecto.grillas]);

  const validation = useMemo(
    () => runEscabajoAnatomiaValidation(insecto),
    [insecto]
  );

  const bytesActivos = computeInsectoActiveBytesTotal(insecto.grillas);
  const bytesMax = computeInsectoMaxBytesTotal(insecto.grillas);

  const isCentralEye = insecto.grillas.some((g) => g.id === 'vista_central');
  const hasAntena = insecto.grillas.some((g) => g.id === 'antena_olfato');
  const hasElitros = insecto.grillas.some((g) => g.zona === 'ELITRO_Z');
  const anyUnfolded = insecto.grillas.some((g) => !g.replegada);

  const grillaById = useMemo(() => {
    const m = new Map<string, GrillaOrgano>();
    for (const g of insecto.grillas) m.set(g.id, g);
    return m;
  }, [insecto.grillas]);

  const incomingLinks = useMemo(() => {
    if (!selectedGrilla) return [];
    return insecto.enlaces.filter((e) => e.destinoId === selectedGrilla.id);
  }, [insecto.enlaces, selectedGrilla]);

  const outgoingLinks = useMemo(() => {
    if (!selectedGrilla) return [];
    return insecto.enlaces.filter((e) => e.origenId === selectedGrilla.id);
  }, [insecto.enlaces, selectedGrilla]);

  const handleExportJson = () => {
    const json = serializeInsectoContenedorJson(insecto);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', 'escarabajo_insecto_contenedor_fase1.json');
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handleAddLink = () => {
    if (!selectedGrilla || !newLinkDestId) return;
    const res = addEnlaceCompuerta(
      insecto,
      selectedGrilla.id,
      newLinkPort,
      newLinkDestId,
      'C5_IN'
    );
    if (res.error) {
      setLinkError(res.error);
      return;
    }
    setLinkError(null);
    setInsecto(res.insecto);
  };

  const jsonPreviewText = useMemo(
    () => (showJsonPreview ? serializeInsectoContenedorJson(insecto) : ''),
    [showJsonPreview, insecto]
  );

  return (
    <div className="space-y-4 text-slate-100">
      {/* Cinta superior del proyecto Escarabajo en 3 Fases */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-slate-400">
            <span className="text-amber-300 font-semibold">
              Fase 1 · Anatomía del Escarabajo
            </span>
            <span aria-hidden="true">·</span>
            <span>Operación y Decisiones (Pestaña 8)</span>
            <span aria-hidden="true">·</span>
            <span>Fase 3 · Homeostasis y Vuelo Z (Próxima)</span>
          </div>
          <h1 className="text-lg sm:text-xl font-bold text-white tracking-tight">
            Escarabajo Autónomo · Anatomía Estructural (InsectoContenedor)
          </h1>
          <div className="text-xs font-sans font-semibold tabular-nums text-cyan-300">
            Total Escarabajo: {insecto.grillas.length} grillas · {bytesActivos} B / {bytesMax} B máx. · {insecto.enlaces.length} enlaces
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setInsecto((prev) => setAllGrillasFolded(prev, anyUnfolded))}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            {anyUnfolded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            <span>{anyUnfolded ? 'Replegar Todas' : 'Desplegar Todas'}</span>
          </button>

          <button
            type="button"
            onClick={() => setShowJsonPreview((v) => !v)}
            className="px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-mono font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Eye className="w-3.5 h-3.5" />
            <span>{showJsonPreview ? 'Ocultar JSON' : 'Ver JSON'}</span>
          </button>

          <button
            type="button"
            onClick={() => {
              const fresh = createDefaultInsectoContenedor();
              setInsecto(fresh);
              setSelectedId('cerebro');
              setLinkError(null);
            }}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-white text-xs font-mono font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reiniciar Base</span>
          </button>

          <button
            type="button"
            onClick={handleExportJson}
            className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 text-xs font-mono font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Exportar JSON (Fase 2)</span>
          </button>
        </div>
      </div>

      {/* Barra rápida de ranuras anatómicas configurables (+ / -) */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-slate-400">Ranuras de Cabeza y Élitros:</span>
          <div className="flex items-center gap-1 p-1 bg-slate-900 border border-slate-800 rounded-lg">
            <button
              type="button"
              onClick={() => setInsecto((prev) => toggleOjosMode(prev, 'dual'))}
              className={`px-3 py-1.5 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                !isCentralEye
                  ? 'bg-cyan-500 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              2 Ojos Laterales
            </button>
            <button
              type="button"
              onClick={() => setInsecto((prev) => toggleOjosMode(prev, 'central'))}
              className={`px-3 py-1.5 rounded-md whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                isCentralEye
                  ? 'bg-cyan-500 text-slate-950 font-bold'
                  : 'text-slate-300 hover:text-white'
              }`}
            >
              1 Ojo Central
            </button>
          </div>

          <button
            type="button"
            onClick={() => setInsecto((prev) => toggleAntenaOlfato(prev))}
            className={`px-3 py-1.5 rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              hasAntena
                ? 'bg-teal-500/20 border-teal-400 text-teal-200 font-bold'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            {hasAntena ? '− Quitar Antena Olfato' : '+ Agregar Antena Olfato (18 B)'}
          </button>

          <button
            type="button"
            onClick={() => setInsecto((prev) => toggleElitrosZ(prev))}
            className={`px-3 py-1.5 rounded-lg border whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
              hasElitros
                ? 'bg-purple-500/20 border-purple-400 text-purple-200 font-bold'
                : 'bg-slate-900 border-slate-700 text-slate-300 hover:text-white'
            }`}
          >
            {hasElitros ? '− Quitar 2 Élitros (Vuelo Z)' : '+ Agregar 2 Élitros Z (2×18 B)'}
          </button>
        </div>

        <div className="text-slate-400 tabular-nums">
          Editor estructural pasivo · Sin ticks de simulación
        </div>
      </div>

      {/* Consola dividida: Lienzo Dorsal del Escarabajo (8 cols) + Inspector Lateral (4 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        {/* LIENZO CENTRAL: SILUETA DEL ESCARABAJO CON GRILLAS REPLEGABLES Y ENLACES */}
        <div className="lg:col-span-8 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 flex flex-col space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-semibold text-white">
                Mapa Dorsal del Escarabajo · Cableado (F6, C5) / C3 / C6 → C5
              </h2>
              <p className="text-[11px] font-mono text-slate-400">
                Haz clic en cualquier grilla para inspeccionarla o pulsa desplegar para abrir su matriz 12 × 9.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-400">
              <span className="text-amber-300">― (F6, C5) → C5</span>
              <span className="text-cyan-300">― Ducto C3 (Izq)</span>
              <span className="text-teal-300">― Ducto C6 (Der)</span>
            </div>
          </div>

          <div className="relative flex-1 min-h-[760px] w-full rounded-lg border border-slate-800 bg-[#07090e] overflow-auto">
            <div className="relative min-w-[780px] min-h-[760px] w-full h-full">
              {/* SVG Fondo Silueta Geométrica Dorsal + Enlaces Dirigidos */}
              <svg
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
                className="absolute inset-0 w-full h-full pointer-events-none"
                aria-hidden="true"
              >
                <defs>
                  <marker
                    id="arrow-gold"
                    viewBox="0 0 10 10"
                    refX="8.5"
                    refY="5"
                    markerWidth="4.5"
                    markerHeight="4.5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#fbbf24" />
                  </marker>
                  <marker
                    id="arrow-cyan"
                    viewBox="0 0 10 10"
                    refX="8.5"
                    refY="5"
                    markerWidth="4.5"
                    markerHeight="4.5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee" />
                  </marker>
                  <marker
                    id="arrow-teal"
                    viewBox="0 0 10 10"
                    refX="8.5"
                    refY="5"
                    markerWidth="4.5"
                    markerHeight="4.5"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="#2dd4bf" />
                  </marker>
                </defs>

                {/* Retícula técnica tenue */}
                <line x1="50" y1="2" x2="50" y2="98" stroke="#1e293b" strokeWidth="0.18" strokeDasharray="0.8 0.8" />
                <line x1="5" y1="45" x2="95" y2="45" stroke="#1e293b" strokeWidth="0.18" strokeDasharray="0.8 0.8" />

                {/* Patas estructurales (6 zócalos articulares) */}
                <path
                  d="M 35 39 L 23 34 L 15 34 M 34 46 L 22 50 L 13 50 M 35 53 L 23 66 L 15 66"
                  fill="none"
                  stroke="#164e63"
                  strokeWidth="0.55"
                />
                <path
                  d="M 65 39 L 77 34 L 85 34 M 66 46 L 78 50 L 87 50 M 65 53 L 77 66 L 85 66"
                  fill="none"
                  stroke="#134e4a"
                  strokeWidth="0.55"
                />

                {/* Antenas / Cabeza */}
                <path
                  d="M 44 13 Q 42 7 37 5 M 56 13 Q 58 7 63 5"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="0.45"
                />
                <ellipse
                  cx="50"
                  cy="19"
                  rx="14"
                  ry="8.5"
                  fill="#0b1220"
                  fillOpacity="0.65"
                  stroke="#334155"
                  strokeWidth="0.35"
                />

                {/* Tórax / Pronoto */}
                <path
                  d="M 32 32 C 32 27, 68 27, 68 32 L 71 54 C 71 58, 29 58, 29 54 Z"
                  fill="#0e1526"
                  fillOpacity="0.72"
                  stroke="#475569"
                  strokeWidth="0.4"
                />

                {/* Élitros / Abdomen */}
                <ellipse
                  cx="50"
                  cy="75"
                  rx="21"
                  ry="19"
                  fill="#0b131d"
                  fillOpacity="0.7"
                  stroke="#334155"
                  strokeWidth="0.38"
                />
                {hasElitros && (
                  <>
                    <path
                      d="M 32 56 C 24 62, 24 80, 48 88 L 49 57 Z"
                      fill="#2e1065"
                      fillOpacity="0.18"
                      stroke="#7c3aed"
                      strokeOpacity="0.45"
                      strokeWidth="0.32"
                    />
                    <path
                      d="M 68 56 C 76 62, 76 80, 52 88 L 51 57 Z"
                      fill="#2e1065"
                      fillOpacity="0.18"
                      stroke="#7c3aed"
                      strokeOpacity="0.45"
                      strokeWidth="0.32"
                    />
                  </>
                )}

                {/* Enlaces dirigidos EnlaceCompuerta */}
                {insecto.enlaces.map((e) => {
                  const src = grillaById.get(e.origenId);
                  const dst = grillaById.get(e.destinoId);
                  if (!src || !dst) return null;

                  // Desplazar punto de origen si sale de ducto lateral C3 o C6
                  const sxOff =
                    e.puertoOrigen === 'DUCTO_C3'
                      ? -4.5
                      : e.puertoOrigen === 'DUCTO_C6'
                      ? 4.5
                      : 0;
                  const sx = src.posCanvas.x + sxOff;
                  const sy = src.posCanvas.y;
                  const dx = dst.posCanvas.x;
                  const dy = dst.posCanvas.y;

                  // Separación lateral cuando hay enlace recíproco (ej. Estómago <-> Cerebro)
                  const hasReverse = insecto.enlaces.some(
                    (rev) => rev.origenId === e.destinoId && rev.destinoId === e.origenId
                  );
                  const mx = (sx + dx) * 0.5 + (hasReverse ? (sy > dy ? -5.5 : 5.5) : 0);
                  const my = (sy + dy) * 0.5;

                  const isRelated =
                    selectedGrilla !== null &&
                    (e.origenId === selectedGrilla.id || e.destinoId === selectedGrilla.id);
                  const stroke = linkStrokeColor(e.puertoOrigen, isRelated);
                  const markerId =
                    e.puertoOrigen === 'DUCTO_C3'
                      ? 'url(#arrow-cyan)'
                      : e.puertoOrigen === 'DUCTO_C6'
                      ? 'url(#arrow-teal)'
                      : 'url(#arrow-gold)';

                  return (
                    <path
                      key={e.id}
                      d={`M ${sx} ${sy} Q ${mx} ${my} ${dx} ${dy}`}
                      fill="none"
                      stroke={stroke}
                      strokeWidth={isRelated ? 0.55 : 0.34}
                      strokeOpacity={isRelated ? 0.95 : 0.62}
                      markerEnd={markerId}
                    />
                  );
                })}
              </svg>

              {/* Tarjetas de cada grilla sobre sus coordenadas anatómicas */}
              {insecto.grillas.map((g) => {
                const isSelected = selectedGrilla?.id === g.id;
                const activeB = computeGrillaActiveBytes(g);
                const maxB = computeGrillaMaxBytes(g);
                const meta = ZONA_ANATOMICA_META[g.zona];
                const isUnfolded = !g.replegada;

                return (
                  <div
                    key={g.id}
                    onClick={() => setSelectedId(g.id)}
                    style={{
                      left: `${g.posCanvas.x}%`,
                      top: `${g.posCanvas.y}%`,
                    }}
                    className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-lg border px-2.5 py-2 transition-shadow cursor-pointer select-none ${
                      isUnfolded
                        ? 'z-30 shadow-2xl min-w-[244px]'
                        : isSelected
                        ? 'z-20 min-w-[144px]'
                        : 'z-10 min-w-[136px]'
                    } ${zoneAccentClasses(g.zona, isSelected)}`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-white truncate">
                          {g.nombre}
                        </div>
                        <div className="text-[10px] font-mono text-slate-400 truncate">
                          {meta.capaFuncional} ·{' '}
                          {g.esCelulaUnitaria ? 'Célula' : `N${g.nivelInicial}`}
                          {g.crecimientoAutoF11 ? ' · F11' : ''}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={(ev) => {
                          ev.stopPropagation();
                          setSelectedId(g.id);
                          setInsecto((prev) => toggleGrillaFold(prev, g.id));
                        }}
                        title={isUnfolded ? 'Replegar grilla' : 'Desplegar matriz interna'}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 hover:text-white shrink-0 cursor-pointer"
                      >
                        {isUnfolded ? (
                          <Minimize2 className="w-3.5 h-3.5" />
                        ) : (
                          <Maximize2 className="w-3.5 h-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="mt-1 flex items-baseline justify-between gap-2 font-sans tabular-nums text-[11px]">
                      <span className="font-bold text-cyan-300">{activeB} B</span>
                      <span className="text-[11px] font-medium text-slate-300">/ {maxB} B</span>
                    </div>

                    {isUnfolded && <UnfoldedOrganMatrix grilla={g} />}
                  </div>
                );
              })}
            </div>
          </div>
        </div>

        {/* PANEL INSPECTOR LATERAL (4 cols) */}
        <div className="lg:col-span-4 bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-4 flex flex-col">
          {selectedGrilla ? (
            <>
              {/* 1. Identidad y Función */}
              <div className="space-y-2.5 pb-3 border-b border-slate-800">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-mono text-cyan-300 font-semibold">
                    Inspector de Grilla · {selectedGrilla.id}
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() =>
                        setInsecto((prev) => toggleGrillaFold(prev, selectedGrilla.id))
                      }
                      className="px-2.5 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-slate-200 cursor-pointer"
                    >
                      {selectedGrilla.replegada ? 'Desplegar' : 'Replegar'}
                    </button>
                    {ZONA_ANATOMICA_META[selectedGrilla.zona].opcional && (
                      <button
                        type="button"
                        onClick={() => {
                          if (selectedGrilla.id === 'antena_olfato') {
                            setInsecto((prev) => toggleAntenaOlfato(prev));
                            setSelectedId('cerebro');
                          } else if (selectedGrilla.zona === 'ELITRO_Z') {
                            setInsecto((prev) => toggleElitrosZ(prev));
                            setSelectedId('cerebro');
                          }
                        }}
                        title="Quitar ranura opcional"
                        className="p-1.5 rounded bg-rose-950/60 hover:bg-rose-900 border border-rose-500/40 text-rose-200 cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-[11px] font-mono text-slate-400">Nombre de Grilla</span>
                  <input
                    type="text"
                    value={selectedGrilla.nombre}
                    onChange={(e) =>
                      setInsecto((prev) =>
                        renameGrillaOrgano(prev, selectedGrilla.id, e.target.value)
                      )
                    }
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-700 text-sm text-white font-medium focus:outline-none focus:border-cyan-400"
                  />
                </label>

                <div className="grid grid-cols-2 gap-2 text-xs font-mono">
                  <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Zona Anatómica</div>
                    <div className="text-slate-100 font-semibold truncate">
                      {ZONA_ANATOMICA_META[selectedGrilla.zona].etiqueta}
                    </div>
                  </div>
                  <div className="p-2 rounded-lg bg-slate-900 border border-slate-800">
                    <div className="text-[10px] text-slate-400">Capa Funcional</div>
                    <div className="text-cyan-300 font-semibold">
                      {ZONA_ANATOMICA_META[selectedGrilla.zona].capaFuncional}
                    </div>
                  </div>
                </div>

                <p className="text-xs text-slate-400 leading-relaxed">
                  {ZONA_ANATOMICA_META[selectedGrilla.zona].descripcion}
                </p>
              </div>

              {/* 2. Memoria y Crecimiento F11 */}
              <div className="space-y-3 pb-3 border-b border-slate-800">
                <div className="flex items-baseline justify-between gap-2 font-sans tabular-nums">
                  <span className="text-xs font-semibold text-white flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-amber-300" />
                    <span>Memoria y Crecimiento</span>
                  </span>
                  <span className="text-sm font-bold text-cyan-300 whitespace-nowrap">
                    {computeGrillaActiveBytes(selectedGrilla)} B{' '}
                    <span className="text-slate-400 font-normal">/</span>{' '}
                    <span className="text-slate-200 font-semibold">
                      {computeGrillaMaxBytes(selectedGrilla)} B máx.
                    </span>
                  </span>
                </div>

                {selectedGrilla.zona === 'PATA_IZQ' || selectedGrilla.zona === 'PATA_DER' ? (
                  <div className="grid grid-cols-2 gap-1.5 text-xs font-mono">
                    <button
                      type="button"
                      onClick={() => {
                        if (!selectedGrilla.esCelulaUnitaria) {
                          setInsecto((prev) => toggleLegCellSize(prev, selectedGrilla.id));
                        }
                      }}
                      className={`py-2 px-3 rounded-lg border cursor-pointer ${
                        selectedGrilla.esCelulaUnitaria
                          ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      Célula 9 B (1×9)
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedGrilla.esCelulaUnitaria) {
                          setInsecto((prev) => toggleLegCellSize(prev, selectedGrilla.id));
                        }
                      }}
                      className={`py-2 px-3 rounded-lg border cursor-pointer ${
                        !selectedGrilla.esCelulaUnitaria
                          ? 'bg-cyan-500 text-slate-950 border-cyan-400 font-bold'
                          : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white'
                      }`}
                    >
                      Contenedor N1 (18 B)
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div className="text-[11px] font-mono text-slate-400">
                      Nivel Inicial (máx. N{ZONA_ANATOMICA_META[selectedGrilla.zona].nivelMaximo} ={' '}
                      {ZONA_ANATOMICA_META[selectedGrilla.zona].nivelMaximo * 18} B)
                    </div>
                    <div className="grid grid-cols-3 gap-1.5 text-xs font-mono tabular-nums">
                      {([1, 2, 3, 4, 5, 6] as const).map((lvl) => {
                        const maxLvl = ZONA_ANATOMICA_META[selectedGrilla.zona].nivelMaximo;
                        const disabled = lvl > maxLvl;
                        const active = selectedGrilla.nivelInicial === lvl;
                        return (
                          <button
                            key={lvl}
                            type="button"
                            disabled={disabled}
                            onClick={() =>
                              setInsecto((prev) => setGrillaLevel(prev, selectedGrilla.id, lvl))
                            }
                            className={`py-1.5 px-2 rounded-md border text-center transition-colors ${
                              disabled
                                ? 'bg-slate-950 border-slate-900 text-slate-700 cursor-not-allowed'
                                : active
                                ? 'bg-amber-400 text-slate-950 border-amber-300 font-bold cursor-pointer'
                                : 'bg-slate-900 border-slate-800 text-slate-300 hover:text-white cursor-pointer'
                            }`}
                          >
                            N{lvl} · {lvl * 18} B
                          </button>
                        );
                      })}
                    </div>

                    <label className="flex items-center justify-between gap-2 pt-1 text-xs font-mono text-slate-300 cursor-pointer">
                      <span>Crecimiento automático (F11 mod 9)</span>
                      <input
                        type="checkbox"
                        checked={selectedGrilla.crecimientoAutoF11}
                        onChange={() =>
                          setInsecto((prev) => toggleGrillaAutoF11(prev, selectedGrilla.id))
                        }
                        className="accent-cyan-400 w-4 h-4 cursor-pointer"
                      />
                    </label>
                  </div>
                )}

                {/* Máscara visual 12 bits de filas F1..F12 */}
                <div className="space-y-1">
                  <div className="flex items-center justify-between text-[10px] font-mono text-slate-400 tabular-nums">
                    <span>Máscara Filas F1..F12 (F11)</span>
                    <span>
                      0x{selectedGrilla.mascaraFilasActivas.toString(16).toUpperCase().padStart(3, '0')}
                    </span>
                  </div>
                  <div className="grid grid-cols-12 gap-0.5 font-mono text-[9px] tabular-nums">
                    {Array.from({ length: TELAR_ROWS }).map((_, r) => {
                      const on = ((selectedGrilla.mascaraFilasActivas >> r) & 1) === 1;
                      return (
                        <div
                          key={r}
                          title={`F${r + 1}: ${on ? 'Activa' : 'Inactiva'}`}
                          className={`py-1 text-center rounded-[2px] border ${
                            on
                              ? r === TELAR_ROW_F6
                                ? 'bg-amber-400/25 border-amber-400 text-amber-200 font-bold'
                                : 'bg-cyan-500/20 border-cyan-500/50 text-cyan-200 font-bold'
                              : 'bg-slate-950 border-slate-900 text-slate-700'
                          }`}
                        >
                          {r + 1}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* 3. Cableado de Compuertas */}
              <div className="space-y-3 flex-1">
                <div className="flex items-center justify-between text-xs font-mono">
                  <span className="font-semibold text-white flex items-center gap-1.5">
                    <Link2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>Cableado de Compuertas</span>
                  </span>
                  <span className="text-slate-400 tabular-nums">
                    {incomingLinks.length} in / {outgoingLinks.length} out
                  </span>
                </div>

                {/* Entradas IN -> C5 */}
                <div className="space-y-1">
                  <div className="text-[11px] font-mono text-slate-400">
                    Entradas (IN → {selectedGrilla.id}.C5)
                  </div>
                  {incomingLinks.length === 0 ? (
                    <div className="text-[11px] font-mono text-slate-500 py-1.5 px-2.5 rounded bg-slate-900/60 border border-slate-800/80">
                      Sin entradas conectadas
                    </div>
                  ) : (
                    <div className="space-y-1 max-h-28 overflow-y-auto pr-0.5">
                      {incomingLinks.map((e: EnlaceCompuerta) => (
                        <div
                          key={e.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-[11px] font-mono"
                        >
                          <span className="truncate text-slate-200">
                            {grillaById.get(e.origenId)?.nombre ?? e.origenId}{' '}
                            <span className="text-cyan-300">{portShortLabel(e.puertoOrigen)}</span>
                            <ArrowRight className="inline w-3 h-3 mx-1 text-slate-500" />
                            <span className="text-amber-300">C5</span>
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setInsecto((prev) => removeEnlaceCompuerta(prev, e.id))
                            }
                            title="Quitar enlace"
                            className="text-slate-500 hover:text-rose-400 cursor-pointer px-1"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Salidas OUT -> destino.C5 */}
                <div className="space-y-1">
                  <div className="text-[11px] font-mono text-slate-400">
                    Salidas ((F6, C5) / C3 / C6 → OUT)
                  </div>
                  {outgoingLinks.length === 0 ? (
                    <div className="text-[11px] font-mono text-slate-500 py-1.5 px-2.5 rounded bg-slate-900/60 border border-slate-800/80">
                      Sin salidas conectadas
                    </div>
                  ) : (
                    <div className="space-y-1 max-h-32 overflow-y-auto pr-0.5">
                      {outgoingLinks.map((e: EnlaceCompuerta) => (
                        <div
                          key={e.id}
                          className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded bg-slate-900 border border-slate-800 text-[11px] font-mono"
                        >
                          <span className="truncate text-slate-200">
                            <span className="text-cyan-300">{portShortLabel(e.puertoOrigen)}</span>
                            <ArrowRight className="inline w-3 h-3 mx-1 text-slate-500" />
                            {grillaById.get(e.destinoId)?.nombre ?? e.destinoId}
                          </span>
                          <button
                            type="button"
                            onClick={() =>
                              setInsecto((prev) => removeEnlaceCompuerta(prev, e.id))
                            }
                            title="Quitar enlace"
                            className="text-slate-500 hover:text-rose-400 cursor-pointer px-1"
                          >
                            ×
                          </button>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Añadir nuevo enlace */}
                <div className="pt-2 border-t border-slate-800 space-y-2 text-xs font-mono">
                  <div className="text-[11px] text-slate-300 font-semibold">
                    Conectar nueva salida desde {selectedGrilla.nombre}
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={newLinkPort}
                      onChange={(e) => setNewLinkPort(e.target.value as PuertoGrilla)}
                      className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-200 text-[11px] focus:outline-none focus:border-cyan-400"
                    >
                      <option value="F6_C5_OUT">(F6, C5) Salida</option>
                      <option value="DUCTO_C3">Ducto C3 (Izq)</option>
                      <option value="DUCTO_C6">Ducto C6 (Der)</option>
                    </select>
                    <select
                      value={newLinkDestId}
                      onChange={(e) => setNewLinkDestId(e.target.value)}
                      className="px-2 py-1.5 rounded bg-slate-900 border border-slate-700 text-slate-200 text-[11px] focus:outline-none focus:border-cyan-400"
                    >
                      {insecto.grillas
                        .filter((g) => g.id !== selectedGrilla.id)
                        .map((g) => (
                          <option key={g.id} value={g.id}>
                            → {g.nombre} (C5)
                          </option>
                        ))}
                    </select>
                  </div>
                  {linkError && (
                    <div className="text-[11px] text-rose-400">{linkError}</div>
                  )}
                  <button
                    type="button"
                    onClick={handleAddLink}
                    className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-cyan-500/40 text-cyan-200 font-bold text-xs flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    <span>Conectar a Destino (C5)</span>
                  </button>
                </div>
              </div>
            </>
          ) : null}
        </div>
      </div>

      {/* Vista previa JSON opcional para Fase 2 */}
      {showJsonPreview && (
        <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs font-mono">
            <span className="text-cyan-300 font-semibold">
              JSON Serializado · InsectoContenedor (Listo para Fase 2)
            </span>
            <span className="text-slate-400 tabular-nums">
              {jsonPreviewText.length.toLocaleString()} caracteres
            </span>
          </div>
          <pre className="p-3 rounded-lg bg-[#07090e] border border-slate-800 text-[11px] font-mono text-slate-300 max-h-64 overflow-auto">
            {jsonPreviewText}
          </pre>
        </div>
      )}

      {/* Criterios de Validación de la Pestaña 1 (5/5) */}
      <div className="bg-[#0b0e17] border border-slate-800 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
          <span className="flex items-center gap-1.5 font-semibold text-white">
            <ShieldAlert className="w-4 h-4 text-emerald-400" />
            <span>Validación Estructural Pestaña 1 · Anatomía del Escarabajo</span>
          </span>
          <span
            className={`font-bold flex items-center gap-1.5 ${
              validation.allPassed ? 'text-emerald-400' : 'text-amber-300'
            }`}
          >
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>
              {validation.tests.filter((t) => t.pass).length}/5 Criterios Cumplidos
            </span>
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-2.5 text-[11px] font-mono tabular-nums">
          {validation.tests.map((t) => (
            <div
              key={t.id}
              className="p-3 rounded-lg bg-slate-900 border border-slate-800 space-y-1"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-cyan-300 font-bold truncate" title={t.id}>
                  {t.id}
                </span>
                <span
                  className={
                    t.pass
                      ? 'text-emerald-400 font-bold shrink-0'
                      : 'text-rose-400 font-bold shrink-0'
                  }
                >
                  {t.pass ? 'PASS' : 'FAIL'}
                </span>
              </div>
              <div className="text-slate-200 font-medium truncate" title={t.title}>
                {t.title}
              </div>
              <div className="text-slate-400 truncate" title={t.measured}>
                {t.measured}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
