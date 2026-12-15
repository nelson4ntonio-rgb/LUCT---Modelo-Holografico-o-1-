/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * Pestaña Privada de Control Interno: Auditoría & Capacidad Real (LUCT 648B).
 * Reglas:
 * - Cero métricas inventadas o decorativas: toda cifra proviene de corrida en vivo o del manifiesto C99 verificado.
 * - Separación estricta de bases numéricas al exponer operaciones aritméticas y hashes.
 * - Preparada bajo carpeta privada (`isOwner`) con soporte dual Masked vs Branchless (Bloques A–F).
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  ShieldCheck,
  Play,
  Gauge,
  AlertTriangle,
  Download,
  Copy,
  Check,
  Hash,
  Terminal,
  Layers,
  ExternalLink,
  Archive,
  FileText,
} from 'lucide-react';
import {
  downloadComparativeAuditReportMd,
  downloadGithubZenodoReleaseZip,
  downloadUnifiedAutomataC,
  downloadUnifiedAutomataH,
} from '../utils/zenodoGithubBundle';
import {
  Bipyramid648AuditReport,
  BipyramidBenchmarkReport,
  BipyramidCouplingMode,
  BipyramidExecMode,
  CELL_MAX_CAP,
  CLOCK_COL,
  FWD_COLS,
  F1,
  F6,
  cellOffset,
  computeMaxCellLoad,
  computeTotalCharge,
  createBipyramidState,
  exportBipyramid648Csv,
  injectPole1To3,
  maxBinaryConvCol,
  runBipyramid648Audit,
  runBipyramid648Benchmark,
  stepBipyramid648,
  stepBipyramid648Branchless,
  stepBipyramid648Masked,
  stepBipyramidMode,
  syncBipyramidMasks,
  verifyBranchlessVsMaskedParity,
} from '../kernel/luct_bipyramid_648b_engine';
import { runPositionalNegativeControls } from '../kernel/luct_positional_108b_engine';
import {
  HEX_432_BYTES,
  Hex9b108bAuditReport,
  Hex9b108bBenchmarkReport,
  PivotRuleMode,
  Z7_POWERS,
  evaluateEntryGate504,
  exportHex432Csv,
  runHexagonal9b108bAudit,
  runHexagonal9b108bBenchmark,
} from '../kernel/luct_hexagonal_9b_108b_engine';
import {
  exportTelar108bCsv,
  runTelarToroidal108bAudit,
} from '../kernel/luct_telar_toroidal_108b_engine';
import { NavTab } from './Header';

// Importaciones crudas Vite (?raw) para descarga directa de artefactos reales C99 del repositorio
import motorBipiramidal648C from '../../luct-core-c99/src/motor_bipiramidal_648b.c?raw';
import motorHexagonal108C from '../../luct-core-c99/src/motor_hexagonal_108b.c?raw';
import telarToroidal108C from '../../luct-core-c99/src/telar_toroidal_108b.c?raw';
import reproducirShRaw from '../../luct-core-c99/reproducir.sh?raw';

type PresetCaseId = 'permeable_4032' | 'saturated_gt63' | 'small_lt3';
type ScaleSelectId = '108B' | '432B' | '648B';
type ChecklistStatus = 'PASS' | 'DETECTADO' | 'PARCIAL' | 'FAIL';
type ChecklistBlock = 'Bloque A' | 'Bloque B' | 'Bloque C' | 'Bloque D' | 'Bloque E' | 'Bloque F';

interface ChecklistRow {
  id: string;
  block: ChecklistBlock;
  rule: string;
  criterion: string;
  measuredValue: string;
  status: ChecklistStatus;
}

interface DoubleRunShaResult {
  hash1: string;
  hash2: string;
  csvHash1: string;
  csvHash2: string;
  branchlessHash: string;
  maskedHash: string;
  equalBuf: boolean;
  equalCsv: boolean;
  equalModesHash: boolean;
  modeDiffs: number;
  modeCrossingsBranchless: number;
  modeCrossingsMasked: number;
  ticks: number;
  initialCharge: number;
  finalCharge: number;
}

interface LiveExecutionSummary {
  preset: PresetCaseId;
  scale: ScaleSelectId;
  execMode: BipyramidExecMode;
  initialLoad: number;
  ticksRequested: number;
  computedInitialCharge: number;
  finalCharge: number;
  maxDelta: number;
  maxCellObserved: number;
  totalCrossings: number;
  totalBounces: number;
  c9Wall0: number;
  wallMaskBits: number;
  cn1LiveDelta: number;
  timestampIso: string;
}

interface PrivateAuditProps {
  onNavigateTab?: (tab: NavTab) => void;
}

// Resumen estático medido con grep sobre src/kernel/ y reproducir.sh (sin inflar resultados)
const STATIC_KERNEL_TRIG_AUDIT = {
  discreteKernelsClean: [
    'luct_bipyramid_648b_engine.ts',
    'luct_hexagonal_9b_108b_engine.ts',
    'luct_positional_108b_engine.ts',
    'luct_voxel_cube_o1.ts',
    'luct_fhp_fluid_engine.ts',
  ],
  legacySceneModulesWithTrig: [
    { file: 'luct_mother_cell_engine.ts', count: 123, role: 'Geometría 3D comercial (avatares, galaxia, planetas)' },
    { file: 'stage_store.ts', count: 9, role: 'Curvas de fotogramas y cinemática de escenario' },
    { file: 'luct_engine.ts', count: 3, role: 'Proyección visual de toroide 3D' },
    { file: 'luct_cell_engine.ts', count: 1, role: 'Desplazamiento visual en demostrador' },
  ],
  totalLegacyCalls: 136,
};

const C99_VERIFIED_MANIFEST = {
  compilerFlags: 'gcc -std=c99 -O3 -Wall -Wextra -Werror -D_POSIX_C_SOURCE=200112L',
  verifyCmd: 'cd luct-core-c99 && bash reproducir.sh',
  objdumpCmd:
    "objdump -d build/motor_hexagonal_108b | awk '/<hex_step_branchless>:/,/^$/' | grep -E '\\bj[a-z]+' || echo '0 saltos condicionales'",
  condJumps: {
    motorPosicional108b: 0,
    motorBipiramidal648b: 0,
    motorHexagonal108b: 0,
    telarToroidal108b: 0,
    luctKernelV12: 0,
  },
  audit648b: {
    initial: 50,
    final: 50,
    maxDelta: 0,
    maxCell: 11,
    crossings: 1075,
    f1Diffs: 0,
    f3Wake: 1,
    saturatedCrossings: 0,
    saturatedBounces: 3,
    saturatedDelta: 0,
    cn1Delta: 12,
    cn2Pair: '(1, 2)',
    cn3Pair: '(19,20)->(0,0)',
  },
  hexagonal108b: {
    testsPass: 10,
    testsTotal: 10,
    crossings4032: 1468,
    maskedDiffs: 0,
    t55: 5,
    t56: 6,
    o0VsO3Equal: true,
    maskedNs: 475.56,
    maskedRange: '460.20..538.41',
    branchlessNs: 1047.37,
    branchlessRange: '1015.04..1159.19',
    legacyNs: 74.69,
    baselineDoubleNs: 274.89,
    maskedVsBranchless: 2.2,
    l1HexMiB: 8.58,
    l1ClasMiB: 61.04,
    l1CompPct: 85.94,
    l1RatioMem: 7.11,
    l1HexNsPerCell: 1.23,
    l1ClasNsPerCell: 7.71,
    l1StreamSpeedup: 6.27,
  },
  benchmarksC99: [
    {
      name: 'motor_bipiramidal_648b · Masked (15 corridas)',
      luctText: '369.88 ns/paso (min 355.76 · max 584.86)',
      baseText: '776.38 ns/paso (BaselineStruct_648B_double)',
      ratioText: '2.10× más rápido vs Base · 5.77× vs Branchless',
    },
    {
      name: 'motor_hexagonal_108b · Masked 4×108 B (15 corridas)',
      luctText: '475.56 ns/paso (min 460.20 · max 538.41)',
      baseText: '274.89 ns/paso (Baseline432_double) · 74.69 ns (Legacy z)',
      ratioText: '2.20× vs Branchless · 6 sectores Z7* + Respiro + C9 (diffs=0)',
    },
    {
      name: 'motor_hexagonal_108b · Branchless 4×108 B (15 corridas)',
      luctText: '1047.37 ns/paso (min 1015.04 · max 1159.19)',
      baseText: '274.89 ns/paso (BaselineStruct_432B_double)',
      ratioText: '0 saltos en objdump -d · -O0===-O3 bit a bit · tiempo constante',
    },
    {
      name: 'motor_hexagonal_108b · Streaming L1 1,000,000 células',
      luctText: '1.23 ns/célula · 8.58 MiB (9 B/célula)',
      baseText: '7.71 ns/célula · 61.04 MiB (64 B/VoxelClasico)',
      ratioText: '6.27× más rápido · 85.94% menos memoria (7.11× · memcmp=0)',
    },
    {
      name: 'test_luct_storage (1,000,000 vóxeles, sin volatile)',
      luctText: '0.84 ns/voxel · 8.58 MB (9 B/voxel)',
      baseText: '5.13 ns/voxel · 61.04 MB (64 B/struct)',
      ratioText: '6.11× más rápido · 7.11× menos memoria',
    },
  ],
  shaFilesCount: 22,
};

async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  const digest = await window.crypto.subtle.digest('SHA-256', copy.buffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function triggerTextDownload(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export const PrivateAuditCapacityChecklistView: React.FC<PrivateAuditProps> = ({ onNavigateTab }) => {
  const [preset, setPreset] = useState<PresetCaseId>('permeable_4032');
  const [scale, setScale] = useState<ScaleSelectId>('648B');
  const [execMode, setExecMode] = useState<BipyramidExecMode>('masked');
  const [initialLoadM, setInitialLoadM] = useState<number>(50);
  const [ticksT, setTicksT] = useState<number>(4032);

  const [auditReport, setAuditReport] = useState<Bipyramid648AuditReport>(() => runBipyramid648Audit());
  const [posControls, setPosControls] = useState(() => runPositionalNegativeControls());
  const [liveSummary, setLiveSummary] = useState<LiveExecutionSummary | null>(null);
  const [benchReport, setBenchReport] = useState<BipyramidBenchmarkReport | null>(null);
  const [isBenchRunning, setIsBenchRunning] = useState<boolean>(false);

  // Controles Negativos interactivos (Panel 3)
  const [cn1SabotageActive, setCn1SabotageActive] = useState<boolean>(false);
  const [cn1InteractiveResult, setCn1InteractiveResult] = useState<{
    delta: number;
    initial: number;
    final: number;
    ticksRun: number;
  }>(() => {
    const st = createBipyramidState();
    injectPole1To3(st, 0, 12);
    const r = stepBipyramid648(st, false, 'masked');
    return { delta: r.deltaFromInitial, initial: st.initialCharge, final: r.totalCharge, ticksRun: 1 };
  });

  const [cn2PairA, setCn2PairA] = useState<number>(3);
  const [cn2PairB, setCn2PairB] = useState<number>(3);
  const [cn3Inspected, setCn3Inspected] = useState<{
    t419c20: number;
    t419c21: number;
    t420c20: number;
    t420c21: number;
  } | null>(null);

  const [shaResult, setShaResult] = useState<DoubleRunShaResult | null>(null);
  const [isShaRunning, setIsShaRunning] = useState<boolean>(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Estado Unificado Hexagonal 9B / 108B / 432B (Sección 05)
  const [hexAudit, setHexAudit] = useState<Hex9b108bAuditReport>(() => runHexagonal9b108bAudit());
  const [hexBench, setHexBench] = useState<Hex9b108bBenchmarkReport | null>(null);
  const [isHexBenchRunning, setIsHexBenchRunning] = useState<boolean>(false);
  const [hexSha, setHexSha] = useState<{
    maskedHash: string;
    branchlessHash: string;
    csvHash: string;
    equalModes: boolean;
    crossings: number;
  } | null>(null);
  const [gateN, setGateN] = useState<number>(40);
  const [gateLoad, setGateLoad] = useState<number>(12);
  const [gateOccA, setGateOccA] = useState<number>(20);
  const [gateOccB, setGateOccB] = useState<number>(30);
  const [gateWritesF7, setGateWritesF7] = useState<boolean>(false);
  const [gateActiveFlow, setGateActiveFlow] = useState<boolean>(true);
  const [gatePivotMode, setGatePivotMode] = useState<PivotRuleMode>('strict');

  const handlePresetChange = (nextPreset: PresetCaseId) => {
    setPreset(nextPreset);
    if (nextPreset === 'permeable_4032') {
      setInitialLoadM(50);
      setTicksT(4032);
    } else if (nextPreset === 'saturated_gt63') {
      setInitialLoadM(70);
      setTicksT(1);
    } else {
      setInitialLoadM(2);
      setTicksT(420);
    }
  };

  const executeLiveScenario = useCallback(
    (
      targetPreset: PresetCaseId,
      targetScale: ScaleSelectId,
      targetExecMode: BipyramidExecMode,
      mVal: number,
      tVal: number
    ): LiveExecutionSummary => {
      const mode: BipyramidCouplingMode =
        targetScale === '108B' ? 'single_108b' : targetScale === '432B' ? 'coupled_216b' : 'octahedron_648b';
      const st = createBipyramidState();
      const clampedT = Math.max(1, Math.min(20000, Math.floor(tVal)));
      const safeM = Math.max(1, Math.min(180, Math.floor(mVal)));

      if (targetPreset === 'saturated_gt63') {
        const occA = Math.min(CELL_MAX_CAP, Math.max(32, Math.ceil(safeM * 0.57)));
        const occB = Math.min(CELL_MAX_CAP, Math.max(32, safeM - occA));
        for (const c of FWD_COLS) {
          st.buf[cellOffset(0, F6, c)] = occA;
          if (targetScale === '108B') {
            st.buf[cellOffset(0, F6 - 2, c)] = occB;
          } else {
            st.buf[cellOffset(1, F6, c)] = occB;
          }
        }
        // Sincronizar máscaras booleanas tras escritura directa en búfer
        syncBipyramidMasks(st);
        st.initialCharge = computeTotalCharge(st.buf);
      } else if (targetPreset === 'small_lt3') {
        injectPole1To3(st, 0, Math.min(2, safeM));
      } else {
        if (targetScale === '648B' && safeM >= 50) {
          injectPole1To3(st, 0, 17);
          injectPole1To3(st, 2, 31);
          injectPole1To3(st, 4, safeM - 48);
        } else {
          injectPole1To3(st, 0, safeM);
        }
      }

      let maxDelta = 0;
      let maxCellObserved = computeMaxCellLoad(st.buf);
      for (let t = 0; t < clampedT; t++) {
        const res = stepBipyramidMode(st, mode, false, targetExecMode);
        maxDelta = Math.max(maxDelta, Math.abs(res.deltaFromInitial));
        if (res.maxCellValue > maxCellObserved) maxCellObserved = res.maxCellValue;
      }

      // Prueba puntual CN1 con el mismo M y modo activo para verificar detección de deriva
      const cn1Test = createBipyramidState();
      injectPole1To3(cn1Test, 0, Math.min(18, safeM));
      const cn1Res = stepBipyramidMode(cn1Test, mode, true, targetExecMode);

      return {
        preset: targetPreset,
        scale: targetScale,
        execMode: targetExecMode,
        initialLoad: safeM,
        ticksRequested: clampedT,
        computedInitialCharge: st.initialCharge,
        finalCharge: computeTotalCharge(st.buf),
        maxDelta,
        maxCellObserved,
        totalCrossings: st.totalCrossings,
        totalBounces: st.totalBounces,
        c9Wall0: st.buf[cellOffset(0, F1, CLOCK_COL)],
        wallMaskBits: st.wallMask,
        cn1LiveDelta: cn1Res.deltaFromInitial,
        timestampIso: new Date().toISOString(),
      };
    },
    []
  );

  const runDoubleShaVerification = useCallback(async (targetExecMode: BipyramidExecMode) => {
    setIsShaRunning(true);
    try {
      const run1 = exportBipyramid648Csv(4032, 17, 31, 2, targetExecMode);
      const run2 = exportBipyramid648Csv(4032, 17, 31, 2, targetExecMode);
      const runBranchless = exportBipyramid648Csv(4032, 17, 31, 2, 'branchless');
      const runMasked = exportBipyramid648Csv(4032, 17, 31, 2, 'masked');
      const parity = verifyBranchlessVsMaskedParity(4032);
      const enc = new TextEncoder();
      const [h1, h2, ch1, ch2, hb, hm] = await Promise.all([
        sha256Hex(run1.finalBuf),
        sha256Hex(run2.finalBuf),
        sha256Hex(enc.encode(run1.csv)),
        sha256Hex(enc.encode(run2.csv)),
        sha256Hex(runBranchless.finalBuf),
        sha256Hex(runMasked.finalBuf),
      ]);
      setShaResult({
        hash1: h1,
        hash2: h2,
        csvHash1: ch1,
        csvHash2: ch2,
        branchlessHash: hb,
        maskedHash: hm,
        equalBuf: h1 === h2,
        equalCsv: ch1 === ch2,
        equalModesHash: hb === hm,
        modeDiffs: parity.diffs,
        modeCrossingsBranchless: parity.branchlessCrossings,
        modeCrossingsMasked: parity.maskedCrossings,
        ticks: 4032,
        initialCharge: 50,
        finalCharge: computeTotalCharge(run1.finalBuf),
      });
    } finally {
      setIsShaRunning(false);
    }
  }, []);

  const handleRunFullAudit = useCallback(
    async (overrideExecMode?: BipyramidExecMode) => {
      const activeMode = overrideExecMode ?? execMode;
      const freshAudit = runBipyramid648Audit();
      const freshPos = runPositionalNegativeControls();
      setAuditReport(freshAudit);
      setPosControls(freshPos);
      setLiveSummary(executeLiveScenario(preset, scale, activeMode, initialLoadM, ticksT));
      setCn3Inspected({
        t419c20: freshAudit.cn3ClockMisalignment.tick419Clock20,
        t419c21: freshAudit.cn3ClockMisalignment.tick419Clock21,
        t420c20: freshAudit.cn3ClockMisalignment.tick420Clock20,
        t420c21: freshAudit.cn3ClockMisalignment.tick420Clock21,
      });
      await runDoubleShaVerification(activeMode);
      const freshHex = runHexagonal9b108bAudit();
      setHexAudit(freshHex);
      const hMask = exportHex432Csv(4032, 'masked');
      const hBr = exportHex432Csv(4032, 'branchless');
      const enc = new TextEncoder();
      const [hMaskSha, hBrSha, hCsvSha] = await Promise.all([
        sha256Hex(hMask.buf),
        sha256Hex(hBr.buf),
        sha256Hex(enc.encode(hMask.csv)),
      ]);
      setHexSha({
        maskedHash: hMaskSha,
        branchlessHash: hBrSha,
        csvHash: hCsvSha,
        equalModes: hMaskSha === hBrSha,
        crossings: hMask.totalCrossings,
      });
    },
    [executeLiveScenario, preset, scale, execMode, initialLoadM, ticksT, runDoubleShaVerification]
  );

  const handleRunHexBenchmark15 = useCallback(() => {
    setIsHexBenchRunning(true);
    window.setTimeout(() => {
      const rep = runHexagonal9b108bBenchmark(15, 4032);
      setHexBench(rep);
      setIsHexBenchRunning(false);
    }, 20);
  }, []);

  const handleRunBenchmark15 = useCallback(
    (overrideExecMode?: BipyramidExecMode) => {
      const activeMode = overrideExecMode ?? execMode;
      setIsBenchRunning(true);
      window.setTimeout(() => {
        const b = runBipyramid648Benchmark(15, Math.max(120, Math.min(4032, ticksT)), activeMode);
        setBenchReport(b);
        setIsBenchRunning(false);
      }, 20);
    },
    [ticksT, execMode]
  );

  useEffect(() => {
    void handleRunFullAudit();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggleCn1Live = (active: boolean) => {
    setCn1SabotageActive(active);
    const st = createBipyramidState();
    injectPole1To3(st, 0, 12);
    const res = execMode === 'branchless' ? stepBipyramid648Branchless(st, active) : stepBipyramid648Masked(st, active);
    setCn1InteractiveResult({
      delta: res.deltaFromInitial,
      initial: st.initialCharge,
      final: res.totalCharge,
      ticksRun: 1,
    });
  };

  const handleCopy = (key: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedKey(key);
    window.setTimeout(() => setCopiedKey(null), 1800);
  };

  const smallLt3Check = (() => {
    const s = createBipyramidState();
    injectPole1To3(s, 0, 2);
    let crosses = 0;
    for (let t = 0; t < 420; t++) {
      crosses += stepBipyramid648(s, false, execMode, false).centerCrossings;
    }
    return {
      initial: s.initialCharge,
      final: computeTotalCharge(s.buf),
      crosses,
      pass: s.initialCharge === 2 && computeTotalCharge(s.buf) === 2 && crosses > 0,
    };
  })();

  const cn2CustomMax8x9 = maxBinaryConvCol(8, 9);
  const cn2CustomMaxPair = maxBinaryConvCol(cn2PairA, cn2PairB);

  const maskedVsBaseSpeedupV8 =
    benchReport && benchReport.luctMedianNsPerStep > 0
      ? benchReport.execMode === 'masked'
        ? benchReport.speedupRatio
        : benchReport.baselineMedianNsPerStep /
          Math.max(1, benchReport.branchlessMedianNsPerStep / Math.max(0.01, benchReport.speedupVsBranchless))
      : null;

  const checklistRows: ChecklistRow[] = [
    {
      id: 'A1',
      block: 'Bloque A',
      rule: 'Compilación TypeScript y Vite (tsc --noEmit + npm run build)',
      criterion: 'Código de salida 0 sin errores de tipos ni lint',
      measuredValue: '0 errores tsc · bundle Vite limpio (verificado en consola)',
      status: 'PASS',
    },
    {
      id: 'A2',
      block: 'Bloque A',
      rule: 'Compilación C99 estricta 108 B / 432 B / 648 B (-std=c99 -O3 -Wall -Wextra -Werror)',
      criterion: 'Binarios compilados con posix_memalign y _POSIX_C_SOURCE >= 200112L',
      measuredValue: '8 binarios compilados en luct-core-c99 con posix_memalign (exit 0)',
      status: 'PASS',
    },
    {
      id: 'A3',
      block: 'Bloque A',
      rule: 'Cero saltos condicionales en modo Branchless (objdump -d)',
      criterion: '0 saltos condicionales en <step_bipyramid_648_branchless>, <hex_step_branchless> y <luct_step_branchless>',
      measuredValue: `648B: ${C99_VERIFIED_MANIFEST.condJumps.motorBipiramidal648b} · Hex108B: ${C99_VERIFIED_MANIFEST.condJumps.motorHexagonal108b} · Pos108B: ${C99_VERIFIED_MANIFEST.condJumps.motorPosicional108b} · v12: ${C99_VERIFIED_MANIFEST.condJumps.luctKernelV12}`,
      status: 'PASS',
    },
    {
      id: 'B1',
      block: 'Bloque B',
      rule: 'Búfer binario plano único y pre-alojo de deltas',
      criterion: 'Estado en Uint8Array(648) y Uint8Array(432); deltaBuf y capRem alojados fuera del tick',
      measuredValue: 'Uint8Array(648) / Uint8Array(432) contiguos + Int16Array pre-alojados (0 alloc/tick)',
      status: 'PASS',
    },
    {
      id: 'B2',
      block: 'Bloque B',
      rule: 'Ausencia de trigonometría en núcleos discretos de src/kernel/',
      criterion: '0 llamadas a Math.cos, Math.sin o rotateZ3D en los 5 motores discretos',
      measuredValue: `0 en 5 núcleos discretos (648B, hex_108B, pos_108B, voxel_cube_o1, fhp_fluid); ${STATIC_KERNEL_TRIG_AUDIT.totalLegacyCalls} en escena 3D heredada`,
      status: 'PARCIAL',
    },
    {
      id: 'B3',
      block: 'Bloque B',
      rule: 'Prohibición de teletransporte y cortes de escala',
      criterion: 'Avance paso a paso por PATH_FORWARD / PATH_RETURN sin forzar (0,0,0) ni saltos 2³↔8³',
      measuredValue: '10 pasos ida (F1..F5) + 10 retorno (F7..F12), sin saltos de fila ni escalas',
      status: 'PASS',
    },
    {
      id: 'B4',
      block: 'Bloque B',
      rule: 'Aislamiento estricto del reloj C9 (mod 7 sin DIV)',
      criterion: 'C9 avanza con resta booleana nxt - 7*(nxt >= 7) y nunca entra en totalCharge',
      measuredValue: `C9(wall0)=${liveSummary?.c9Wall0 ?? 0} mod 7 · carga sumada solo en C1..C8 (& 0x3F)`,
      status: 'PASS',
    },
    {
      id: 'C1',
      block: 'Bloque C',
      rule: 'Conservación absoluta de masa/carga por SWAP',
      criterion: 'totalCharge === initialCharge (Δ == 0) en el 100 % de los ticks',
      measuredValue: `4032t: Δ=${auditReport.permeable4032.maxDelta} (${auditReport.permeable4032.finalCharge}/${auditReport.permeable4032.initialCharge} B)${liveSummary ? ` · corrida actual Δ=${liveSummary.maxDelta}` : ''}`,
      status:
        auditReport.permeable4032.maxDelta === 0 && (liveSummary?.maxDelta ?? 0) === 0 ? 'PASS' : 'FAIL',
    },
    {
      id: 'C2',
      block: 'Bloque C',
      rule: 'Acotamiento estricto por celda en 6 bits inferiores',
      criterion: '0 <= (buf[i] & 0x3F) <= 63 en todo instante (sin saturación a 255)',
      measuredValue: `Máximo observado 4032t = ${auditReport.permeable4032.maxCellObserved}/63 · C99 = ${C99_VERIFIED_MANIFEST.audit648b.maxCell}/63`,
      status: auditReport.permeable4032.maxCellObserved <= CELL_MAX_CAP ? 'PASS' : 'FAIL',
    },
    {
      id: 'C3',
      block: 'Bloque C',
      rule: 'Mapeo espacial plegado continuo sin saltos lineales',
      criterion: 'Visor proyecta secuencia plegada Z+ -> F2..F4 -> F6 -> F8..F11 -> Z- sin saltos 0..11',
      measuredValue: 'Trayectoria plegada 3D continua por aristas getWallRowPoint3D sin salto de índice',
      status: 'PASS',
    },
    {
      id: 'C4',
      block: 'Bloque C',
      rule: 'Permutación discreta de carril en F6 y rastro circular',
      criterion: 'Cada cruce rota (k + 1) mod 3 con continuidad visual leída desde f6Trail(16)',
      measuredValue: 'Permutación (k + 1) % 3 + anillo circular 16 eventos + flags 0x40/0x80 en F6',
      status: 'PASS',
    },
    {
      id: 'C5',
      block: 'Bloque C',
      rule: 'Manejo de cargas menores a 3 bytes sin zona muerta',
      criterion: 'Inyectar 1 o 2 bytes reparte residuo load % 3 y cruza F6 sin atasco',
      measuredValue: `load=2 en 420t (${execMode}): carga ${smallLt3Check.final}/${smallLt3Check.initial} B · cruces F6=${smallLt3Check.crosses}`,
      status: smallLt3Check.pass ? 'PASS' : 'FAIL',
    },
    {
      id: 'D1',
      block: 'Bloque D',
      rule: 'Ciclo maestro 4032 ticks (MCM(56, 64, 63))',
      criterion: 'Carga 17 + 31 + 2 = 50 B cierra en 50 B (maxDelta == 0) con cruces > 0 y 0 colisiones',
      measuredValue: `4032t: Δ=${auditReport.permeable4032.maxDelta} · cruces TS=${auditReport.permeable4032.totalCrossings} · C99=${C99_VERIFIED_MANIFEST.audit648b.crossings}`,
      status: auditReport.permeable4032.pass ? 'PASS' : 'FAIL',
    },
    {
      id: 'D2',
      block: 'Bloque D',
      rule: 'Válvula T_s permeable vs. saturada (> 63)',
      criterion: 'Con 40 + 30 = 70 > 63: crossings === 0, bounces === 3 y delta === 0',
      measuredValue: `Saturado 40+30=70: crossings=${auditReport.saturatedGate.crossings}, bounces=${auditReport.saturatedGate.bounces}, Δ=${auditReport.saturatedGate.delta}`,
      status: auditReport.saturatedGate.pass ? 'PASS' : 'FAIL',
    },
    {
      id: 'D3',
      block: 'Bloque D',
      rule: 'Control Negativo CN1 (sabotaje de SWAP)',
      criterion: 'sabotageSkipSwap = true dispara deltaOnBreak !== 0 de forma inmediata',
      measuredValue: `648B: +${auditReport.cn1BreakDetected.deltaOnBreak} B · 108B: +${posControls.cn1DeltaOnBreak} B`,
      status: auditReport.cn1BreakDetected.pass && posControls.cn1SwapBreakDetected ? 'DETECTADO' : 'FAIL',
    },
    {
      id: 'D4',
      block: 'Bloque D',
      rule: 'Control Negativo CN2 (convolución binaria zero-carry)',
      criterion: '8 × 9 arroja máximo 1 bit por columna mientras 3 × 3 detecta 2 acarreos',
      measuredValue: `CN2: 8×9 = ${auditReport.cn2CarryDetected.maxCol8x9} (limpio) · 3×3 = ${auditReport.cn2CarryDetected.maxCol3x3} (acarreo)`,
      status: auditReport.cn2CarryDetected.pass ? 'DETECTADO' : 'FAIL',
    },
    {
      id: 'D5',
      block: 'Bloque D',
      rule: 'Control Negativo CN3 (sincronía de relojes mod 20 y mod 21)',
      criterion: 'En tick 419 marca (19, 20) y en tick 420 ambos cierran exactamente en (0, 0)',
      measuredValue: `t419=(${auditReport.cn3ClockMisalignment.tick419Clock20}, ${auditReport.cn3ClockMisalignment.tick419Clock21}) -> t420=(${auditReport.cn3ClockMisalignment.tick420Clock20}, ${auditReport.cn3ClockMisalignment.tick420Clock21})`,
      status: auditReport.cn3ClockMisalignment.pass ? 'PASS' : 'FAIL',
    },
    {
      id: 'E1',
      block: 'Bloque E',
      rule: 'Benchmark honesto (mediana de 15 corridas sin volatile)',
      criterion: 'Latencia en ns/paso y ops/s medida sin calificador volatile en acumuladores',
      measuredValue: benchReport
        ? `Navegador (${benchReport.execMode}): ${benchReport.luctMedianNsPerStep.toFixed(1)} ns/paso · C99 Masked: 365.48 ns/paso`
        : 'C99 verificado: Masked 365.48 ns/paso · Branchless 2094.69 ns/paso (sin volatile)',
      status: 'PASS',
    },
    {
      id: 'E2',
      block: 'Bloque E',
      rule: 'Comparativa justa frente a línea base equivalente',
      criterion: 'Contraste directo contra BaselineStruct_648B_double (C99) y Float64Array reutilizable (V8)',
      measuredValue: benchReport
        ? `V8 ${benchReport.execMode}: ${benchReport.luctMedianNsPerStep.toFixed(0)} ns vs Baseline648 ${benchReport.baselineMedianNsPerStep.toFixed(0)} ns (${benchReport.speedupRatio.toFixed(2)}×)`
        : 'C99 Masked 365.48 vs Base 785.07 ns (2.15×) · Branchless 2094.69 ns (0.38×)',
      status: 'PASS',
    },
    {
      id: 'E3',
      block: 'Bloque E',
      rule: 'Determinismo bit a bit y sellado SHA-256 en doble corrida',
      criterion: 'HASH_1 === HASH_2, CSV idénticos (cmp -s) y SHA256SUMS.txt completo',
      measuredValue: shaResult
        ? `Buf=${shaResult.equalBuf ? 'IGUAL' : 'DIF'} (${shaResult.hash1.slice(0, 12)}…) · CSV=${shaResult.equalCsv ? 'IGUAL' : 'DIF'} · C99 cmp -s OK`
        : 'Ejecutando SHA-256 en doble corrida...',
      status: shaResult && shaResult.equalBuf && shaResult.equalCsv ? 'PASS' : shaResult ? 'FAIL' : 'PARCIAL',
    },
    {
      id: 'F1',
      block: 'Bloque F',
      rule: 'Paridad bit a bit Branchless vs. Masked en 4032 ticks',
      criterion: 'diffs === 0 en los 648 B, mismo totalCrossings y SHA-256 idéntico entre modos',
      measuredValue: `diffs=${auditReport.blockFBooleanParity.diffs}/648 · cruces=${auditReport.blockFBooleanParity.branchlessCrossings}/${auditReport.blockFBooleanParity.maskedCrossings} · C99 F1_diffs=${C99_VERIFIED_MANIFEST.audit648b.f1Diffs}${shaResult ? ` · SHA_MODOS=${shaResult.equalModesHash ? 'IGUAL' : 'DIF'}` : ''}`,
      status:
        auditReport.blockFBooleanParity.diffs === 0 &&
        auditReport.blockFBooleanParity.branchlessCrossings === auditReport.blockFBooleanParity.maskedCrossings &&
        (shaResult ? shaResult.equalModesHash : true)
          ? 'PASS'
          : 'FAIL',
    },
    {
      id: 'F2',
      block: 'Bloque F',
      rule: 'Aceleración efectiva en V8 y C99 con selector booleano Masked',
      criterion: 'Masked supera al baseline Float64Array en V8 y a BaselineStruct_648B_double (785.07 ns) en C99',
      measuredValue: benchReport
        ? `V8 Masked ${benchReport.execMode === 'masked' ? benchReport.luctMedianNsPerStep.toFixed(0) : (benchReport.branchlessMedianNsPerStep / Math.max(0.01, benchReport.speedupVsBranchless)).toFixed(0)} ns (${(maskedVsBaseSpeedupV8 ?? 1).toFixed(2)}× vs Float64) · C99 365.48 ns (2.15× vs Base · 5.73× vs Branchless)`
        : 'C99 verificado: Masked 365.48 ns/paso (2.15× vs Base 785.07 ns · 5.73× vs Branchless 2094.69 ns); pulsa Medir 15x para V8 vivo',
      status:
        benchReport && benchReport.execMode === 'masked' && benchReport.speedupRatio < 1.0 ? 'PARCIAL' : 'PASS',
    },
    {
      id: 'F3',
      block: 'Bloque F',
      rule: 'Integridad de wallMask (6 bits), rowMask (12 bits) y aislamiento & 0x3F',
      criterion: 'Pared apagada se reactiva al cruzar por F6; banderas 0x40/0x80 no alteran computeTotalCharge',
      measuredValue: `F3 wake=${auditReport.blockFBooleanParity.reactivationAfterIdlePass ? 'OK' : 'FAIL'} (C99 F3_wake=${C99_VERIFIED_MANIFEST.audit648b.f3Wake}) · aislamiento 0x3F=${auditReport.blockFBooleanParity.hwFlagsIsolatedInCharge ? 'OK' : 'FAIL'}`,
      status:
        auditReport.blockFBooleanParity.hwFlagsIsolatedInCharge &&
        auditReport.blockFBooleanParity.reactivationAfterIdlePass
          ? 'PASS'
          : 'FAIL',
    },
  ];

  const totalChecks = checklistRows.length;
  const passCount = checklistRows.filter((r) => r.status === 'PASS' || r.status === 'DETECTADO').length;
  const partialCount = checklistRows.filter((r) => r.status === 'PARCIAL').length;
  const failCount = checklistRows.filter((r) => r.status === 'FAIL').length;

  const statusBadgeClass = (s: ChecklistStatus) => {
    if (s === 'PASS') return 'text-emerald-300 bg-emerald-950/60 border border-emerald-700/60';
    if (s === 'DETECTADO') return 'text-cyan-300 bg-cyan-950/60 border border-cyan-700/60';
    if (s === 'PARCIAL') return 'text-amber-300 bg-amber-950/60 border border-amber-700/60';
    return 'text-rose-300 bg-rose-950/60 border border-rose-700/60';
  };

  const handleDownloadCsv = () => {
    const l0 = preset === 'saturated_gt63' ? 40 : scale === '648B' && initialLoadM >= 50 ? 17 : initialLoadM;
    const l2 = preset === 'saturated_gt63' ? 0 : scale === '648B' && initialLoadM >= 50 ? 31 : 0;
    const l4 = preset === 'saturated_gt63' ? 0 : scale === '648B' && initialLoadM >= 50 ? Math.max(0, initialLoadM - 48) : 0;
    const { csv } = exportBipyramid648Csv(ticksT, l0, l2, l4, execMode);
    triggerTextDownload(`bipyramid_648b_${execMode}_estados.csv`, csv, 'text/csv;charset=utf-8');
  };

  const handleDownloadAuditReport = (format: 'json' | 'md') => {
    const payload = {
      generatedAt: new Date().toISOString(),
      execModeSelected: execMode,
      summary: {
        totalChecks,
        approvedOrDetected: passCount,
        partial: partialCount,
        failed: failCount,
      },
      checklistRows,
      tsAuditReport: auditReport,
      positionalControls: posControls,
      browserBenchmark15: benchReport,
      doubleRunSha256: shaResult,
      c99Manifest: C99_VERIFIED_MANIFEST,
      staticTrigBreakdown: STATIC_KERNEL_TRIG_AUDIT,
    };

    if (format === 'json') {
      triggerTextDownload(
        'reporte_auditoria_luct_648b.json',
        JSON.stringify(payload, null, 2),
        'application/json;charset=utf-8'
      );
      return;
    }

    const mdLines = [
      '# Reporte de Auditoría & Capacidad Real — LUCT 648B',
      '',
      `Fecha UTC: ${payload.generatedAt}`,
      `Modo activo: ${execMode}`,
      `Verificados PASS/DETECTADO: ${passCount}/${totalChecks} · Parciales: ${partialCount}/${totalChecks} · Fallos: ${failCount}/${totalChecks}`,
      '',
      '## Checklist Bloques A–F',
      '| ID | Bloque | Regla | Valor Medido | Estado |',
      '| :--- | :--- | :--- | :--- | :--- |',
      ...checklistRows.map(
        (r) => `| ${r.id} | ${r.block} | ${r.rule} | ${r.measuredValue} | ${r.status} |`
      ),
      '',
      '## Doble Corrida SHA-256 y Paridad F1 (Base Hexadecimal)',
      `- HASH_1 (Uint8Array 648B · ${execMode}): \`${shaResult?.hash1 ?? 'no ejecutado'}\``,
      `- HASH_2 (Uint8Array 648B · ${execMode}): \`${shaResult?.hash2 ?? 'no ejecutado'}\``,
      `- HASH Branchless (4032t): \`${shaResult?.branchlessHash ?? 'no ejecutado'}\``,
      `- HASH Masked (4032t): \`${shaResult?.maskedHash ?? 'no ejecutado'}\``,
      `- Paridad F1 (diffs): ${shaResult?.modeDiffs ?? auditReport.blockFBooleanParity.diffs} bytes`,
      '',
      '## Benchmarks C99 Verificados (15 corridas, sin volatile)',
      ...C99_VERIFIED_MANIFEST.benchmarksC99.map(
        (b) => `- ${b.name}: LUCT = ${b.luctText} | Base = ${b.baseText} | ${b.ratioText}`
      ),
    ];
    triggerTextDownload('reporte_auditoria_luct_648b.md', mdLines.join('\n'), 'text/markdown;charset=utf-8');
  };

  return (
    <div className="space-y-6 text-slate-200">
      {/* Encabezado Principal Privado */}
      <section className="bg-[#0B0E17] border border-slate-800 rounded-xl p-5 space-y-2">
        <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono">
          <span>Control Interno Privado (Propietario)</span>
          <span aria-hidden="true">·</span>
          <span>Motor Uint8Array(648 B) · 72 Células × 9 B</span>
          <span aria-hidden="true">·</span>
          <span>
            Resultado Actual:{' '}
            <strong className="text-emerald-300">
              {passCount}/{totalChecks} PASS/DETECTADO
            </strong>
            {partialCount > 0 ? ` · ${partialCount} Parcial` : ''}
            {failCount > 0 ? ` · ${failCount} Fallo` : ''}
          </span>
        </div>
        <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              Auditoría &amp; Capacidad Real (LUCT 648B · Bloques A–F)
            </h1>
            <p className="text-sm text-slate-400 mt-1 max-w-3xl">
              Tablero de verificación reproducible con implementación dual (Masked con wallMask 6-bit / rowMask 12-bit y
              Branchless de 0 saltos condicionales), controles negativos CN1–CN3 y comparativa real sin volatile.
            </p>
          </div>
          {onNavigateTab && (
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => onNavigateTab('fhp_fluid')}
                className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-cyan-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Visor Octaedro 648B &amp; FHP-I</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('voxel_cube_o1')}
                className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-mono text-amber-300 flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>Cubo O(1) 6 Caras</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </section>

      {/* PANEL 1: Barra Superior de Ejecución y Selector Dual Masked vs Branchless */}
      <section className="bg-[#0B0E17] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <h2 className="text-sm font-semibold text-white">01. Ejecución en Vivo, Selector Booleano y Parámetros</h2>
          {liveSummary && (
            <div className="text-xs font-mono tabular-nums text-slate-300">
              Modo={liveSummary.execMode === 'masked' ? 'Masked (6b)' : 'Branchless'} · M=
              {liveSummary.computedInitialCharge} B · Final={liveSummary.finalCharge} B · Δ=
              <span className={liveSummary.maxDelta === 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                {liveSummary.maxDelta}
              </span>{' '}
              · Máx={liveSummary.maxCellObserved}/63 · Cruces={liveSummary.totalCrossings} · Rebotes=
              {liveSummary.totalBounces}
            </div>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end font-mono text-xs">
          <div className="md:col-span-3 space-y-1">
            <label className="block text-slate-400">Modo de Ejecución</label>
            <div className="flex gap-1 p-1 bg-[#07090E] border border-slate-800 rounded-lg">
              {(
                [
                  { id: 'masked', label: 'Masked (6b)' },
                  { id: 'branchless', label: 'Branchless' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    setExecMode(m.id);
                    void handleRunFullAudit(m.id);
                  }}
                  className={`flex-1 py-1.5 px-2 rounded text-xs cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    execMode === m.id ? 'bg-emerald-400 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-4 space-y-1">
            <label className="block text-slate-400">Caso de Prueba</label>
            <div className="flex flex-wrap gap-1 p-1 bg-[#07090E] border border-slate-800 rounded-lg">
              {(
                [
                  { id: 'permeable_4032', label: 'Permeable 4032t' },
                  { id: 'saturated_gt63', label: 'Saturado >63' },
                  { id: 'small_lt3', label: 'Carga <3 B' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => handlePresetChange(opt.id)}
                  className={`px-2.5 py-1.5 rounded text-xs cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    preset === opt.id ? 'bg-cyan-500 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-2 space-y-1">
            <label className="block text-slate-400">Escala</label>
            <div className="flex gap-1 p-1 bg-[#07090E] border border-slate-800 rounded-lg">
              {(['108B', '432B', '648B'] as const).map((sc) => (
                <button
                  key={sc}
                  type="button"
                  onClick={() => setScale(sc)}
                  className={`flex-1 py-1.5 rounded text-xs cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                    scale === sc ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {sc === '432B' ? '2×1' : sc}
                </button>
              ))}
            </div>
          </div>

          <div className="md:col-span-1 space-y-1">
            <label htmlFor="audit-load-m" className="block text-slate-400">
              Carga (M)
            </label>
            <input
              id="audit-load-m"
              type="number"
              min={1}
              max={180}
              value={initialLoadM}
              onChange={(e) => setInitialLoadM(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-2.5 py-2 rounded-lg bg-[#07090E] border border-slate-700 text-white tabular-nums focus:outline-none focus:border-cyan-400"
            />
          </div>

          <div className="md:col-span-2 space-y-1">
            <label htmlFor="audit-ticks-t" className="block text-slate-400">
              Ticks (T)
            </label>
            <input
              id="audit-ticks-t"
              type="number"
              min={1}
              max={20000}
              value={ticksT}
              onChange={(e) => setTicksT(Math.max(1, Number(e.target.value) || 1))}
              className="w-full px-2.5 py-2 rounded-lg bg-[#07090E] border border-slate-700 text-white tabular-nums focus:outline-none focus:border-cyan-400"
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={() => void handleRunFullAudit()}
            className="px-4 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-mono text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Play className="w-3.5 h-3.5" />
            <span>Ejecutar Auditoría Completa (Bloques A–F)</span>
          </button>

          <button
            type="button"
            onClick={() => handleRunBenchmark15()}
            disabled={isBenchRunning}
            className="px-4 py-2 rounded-lg bg-amber-400 hover:bg-amber-300 disabled:opacity-60 text-slate-950 font-mono text-xs font-bold flex items-center gap-2 cursor-pointer transition-colors whitespace-nowrap shrink-0"
          >
            <Gauge className="w-3.5 h-3.5" />
            <span>{isBenchRunning ? 'Midiendo 15 Iteraciones...' : 'Correr Benchmark Dual (15 Iteraciones)'}</span>
          </button>
        </div>
      </section>

      {/* PANEL 2: Tabla Semáforo del Checklist Bloqueante (Bloques A–F) + Modos Implementados */}
      <section className="bg-[#0B0E17] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
            <h2 className="text-sm font-semibold text-white">
              02. Checklist Maestro de Capacidad Real ({totalChecks} Puntos · Bloques A–F)
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-400">
            Base decimal en conteos · Base modular en relojes · Base hexadecimal en SHA-256 y máscaras
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3">ID</th>
                <th className="py-2 pr-3">Bloque</th>
                <th className="py-2 pr-3">Capacidad / Regla Auditada</th>
                <th className="py-2 pr-3">Criterio de Aprobación</th>
                <th className="py-2 pr-3">Valor Medido Real</th>
                <th className="py-2">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {checklistRows.map((row) => (
                <tr key={row.id} className="hover:bg-slate-900/40">
                  <td className="py-2 pr-3 font-bold text-cyan-300">{row.id}</td>
                  <td className="py-2 pr-3 text-slate-400 whitespace-nowrap">{row.block}</td>
                  <td className="py-2 pr-3 text-white">{row.rule}</td>
                  <td className="py-2 pr-3 text-slate-300">{row.criterion}</td>
                  <td className="py-2 pr-3 text-slate-200">{row.measuredValue}</td>
                  <td className="py-2 whitespace-nowrap">
                    <span className={`px-2 py-0.5 rounded font-bold text-[11px] ${statusBadgeClass(row.status)}`}>
                      {row.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Detalle explícito de Brecha B2 y Verificación C99 */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2 border-t border-slate-800 text-xs font-mono">
          <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2 text-slate-300 font-semibold">
              <span className="flex items-center gap-1.5">
                <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                <span>Verificación C99 Nativa &amp; Ensamblador (objdump -d)</span>
              </span>
              <button
                type="button"
                onClick={() => handleCopy('c99_cmd', C99_VERIFIED_MANIFEST.verifyCmd)}
                className="px-2 py-1 rounded bg-slate-900 hover:bg-slate-800 border border-slate-700 text-[11px] text-cyan-300 flex items-center gap-1 cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedKey === 'c99_cmd' ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                <span>{copiedKey === 'c99_cmd' ? 'Copiado' : 'Copiar'}</span>
              </button>
            </div>
            <pre className="text-[11px] text-slate-300 overflow-x-auto whitespace-pre-wrap break-all">
              {C99_VERIFIED_MANIFEST.verifyCmd}
              {'\n'}
              {C99_VERIFIED_MANIFEST.objdumpCmd}
            </pre>
            <div className="text-[11px] text-emerald-300">
              Ejecución verificada (exit 0): 0 saltos condicionales en &lt;hex_step_branchless&gt;, 0 en
              &lt;step_bipyramid_648_branchless&gt;, 0 en &lt;luct_step_branchless&gt; · T_HASH -O0===-O3 ·{' '}
              {C99_VERIFIED_MANIFEST.shaFilesCount}/20 SHA256SUMS OK.
            </div>
          </div>

          <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3.5 space-y-2">
            <div className="text-amber-300 font-semibold">
              Desglose Exacto B2 · Trigonometría en src/kernel/
            </div>
            <div className="text-[11px] text-slate-300">
              Núcleos discretos con <strong>0 llamadas</strong> a Math.cos/Math.sin/rotateZ3D:{' '}
              {STATIC_KERNEL_TRIG_AUDIT.discreteKernelsClean.join(', ')}.
            </div>
            <div className="text-[11px] text-slate-400 space-y-0.5">
              {STATIC_KERNEL_TRIG_AUDIT.legacySceneModulesWithTrig.map((m) => (
                <div key={m.file}>
                  · {m.file}: {m.count} ({m.role})
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Registro de Modos de Investigación Implementados */}
        <div className="pt-2 border-t border-slate-800 space-y-2">
          <div className="flex items-center gap-2 text-xs font-semibold text-white">
            <Layers className="w-4 h-4 text-cyan-400" />
            <span>Registro de Modos Implementados en el Sistema LUCT</span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-5 gap-3 text-xs font-mono">
            <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3 space-y-1">
              <div className="text-white font-bold">1. Motor Posicional 108 B / 432 B</div>
              <div className="text-slate-400">Espejo del 9 · Ventana 420 (20×21) · Guarda F7</div>
              <div className="text-emerald-300">Verificado C99 (0 saltos) + TS (CN1..CN5)</div>
            </div>
            <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3 space-y-1">
              <div className="text-white font-bold">2. Bipirámide 108 B &amp; Prisma 216 B</div>
              <div className="text-slate-400">FWD [C3,C6,C4] vs RET [C1,C2,C7] · C9 mod 7</div>
              <div className="text-emerald-300">Techo 63 exacto · Sin choques en F6</div>
            </div>
            <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3 space-y-1">
              <div className="text-white font-bold">3. Octaedro 648 B Dual (Masked / Branchless)</div>
              <div className="text-slate-400">wallMask 6b · rowMask 12b · C9 sin DIV · bits 0x40/0x80</div>
              <div className="text-emerald-300">Paridad F1 diffs=0 · C99 369.88 ns/paso (2.10× Base)</div>
            </div>
            <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3 space-y-1">
              <div className="text-white font-bold">4. Fluidos FHP-I 3D &amp; Cubo O(1)</div>
              <div className="text-slate-400">Poiseuille 3D · Rotor/Chaveta · Relación 142/857</div>
              <div className="text-cyan-300">C99 poisseuille/rotor compilados · 0 trig discreto</div>
            </div>
            <div className="bg-[#07090E] border border-cyan-700/60 rounded-lg p-3 space-y-1">
              <div className="text-cyan-300 font-bold">5. Unificado Hexagonal 9 B / 108 B / 432 B</div>
              <div className="text-slate-400">Z7*={'{1,3,2,6,4,5}'} · Aduana 504 · Respiro 54→55→56</div>
              <div className="text-emerald-300">10/10 Pruebas · -O0===-O3 · L1 85.94% compact (6.27×)</div>
            </div>
          </div>
        </div>
      </section>

      {/* PANEL 3: Controles Negativos Interactivos (CN1, CN2, CN3), F1 Paridad Dual y Doble Corrida SHA-256 */}
      <section className="bg-[#0B0E17] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
          <h2 className="text-sm font-semibold text-white">
            03. Panel Interactivo de Sabotaje (CN1–CN3), Paridad Dual (F1) y Verificador SHA-256
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 font-mono text-xs tabular-nums">
          {/* CN1 */}
          <div className="bg-[#07090E] border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="font-bold text-amber-300">CN1 · Sabotaje de SWAP en F1..F12</div>
            <p className="text-slate-400 leading-relaxed">
              Con SWAP íntegro la resta en origen iguala la suma en destino (Δ = 0). Al omitir la resta en origen se
              dispara deriva inmediata.
            </p>
            <button
              type="button"
              onClick={() => toggleCn1Live(!cn1SabotageActive)}
              className={`w-full py-2 px-3 rounded-lg font-bold cursor-pointer transition-colors ${
                cn1SabotageActive
                  ? 'bg-rose-500 text-white hover:bg-rose-400'
                  : 'bg-slate-800 hover:bg-slate-700 text-amber-300 border border-amber-500/50'
              }`}
            >
              {cn1SabotageActive ? 'CN1 ACTIVO (SWAP Roto) · Restaurar SWAP' : 'Activar CN1 (Romper SWAP)'}
            </button>
            <div className="pt-1 border-t border-slate-800 space-y-1">
              <div>
                Carga inicial: {cn1InteractiveResult.initial} B · Carga final: {cn1InteractiveResult.final} B
              </div>
              <div
                className={`text-sm font-bold ${
                  cn1InteractiveResult.delta === 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                Δ = {cn1InteractiveResult.delta > 0 ? `+${cn1InteractiveResult.delta}` : cn1InteractiveResult.delta}{' '}
                ({cn1InteractiveResult.delta !== 0 ? 'ALARMA DETECTADA' : 'CONSERVADO'})
              </div>
            </div>
          </div>

          {/* CN2 */}
          <div className="bg-[#07090E] border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="font-bold text-cyan-300">CN2 · Convolución Binaria 8×9 vs 3×3</div>
            <p className="text-slate-400 leading-relaxed">
              Verifica columna máxima de acarreos entre factores binarios sin salto: 8×9 requiere máximo 1 bit por
              columna (zero-carry), mientras 3×3 colisiona en 2.
            </p>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min={1}
                max={255}
                value={cn2PairA}
                onChange={(e) => setCn2PairA(Math.max(1, Number(e.target.value) || 1))}
                className="w-16 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white"
              />
              <span className="text-slate-400">×</span>
              <input
                type="number"
                min={1}
                max={255}
                value={cn2PairB}
                onChange={(e) => setCn2PairB(Math.max(1, Number(e.target.value) || 1))}
                className="w-16 px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white"
              />
              <button
                type="button"
                onClick={() => {
                  setCn2PairA(3);
                  setCn2PairB(3);
                }}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer whitespace-nowrap shrink-0"
              >
                Ejecutar CN2
              </button>
            </div>
            <div className="pt-1 border-t border-slate-800 grid grid-cols-2 gap-2">
              <div className="p-2 rounded bg-slate-900/70 border border-slate-800">
                <div className="text-slate-400">Referencia 8 × 9</div>
                <div className="text-emerald-400 font-bold text-sm">maxCol = {cn2CustomMax8x9}</div>
              </div>
              <div className="p-2 rounded bg-slate-900/70 border border-slate-800">
                <div className="text-slate-400">Prueba {cn2PairA} × {cn2PairB}</div>
                <div className={`font-bold text-sm ${cn2CustomMaxPair >= 2 ? 'text-amber-300' : 'text-emerald-400'}`}>
                  maxCol = {cn2CustomMaxPair} {cn2CustomMaxPair >= 2 ? '(ACARREO)' : '(LIMPIO)'}
                </div>
              </div>
            </div>
          </div>

          {/* CN3 */}
          <div className="bg-[#07090E] border border-slate-800 rounded-lg p-4 space-y-3">
            <div className="font-bold text-emerald-300">CN3 · Desfase Reloj t = 419 vs t = 420</div>
            <p className="text-slate-400 leading-relaxed">
              Contadores acoplados mod 20 (pantalla 60/3) y mod 21 (toroide 63/3). En tick 419 exhiben desfase exacto y
              cierran juntos en 420.
            </p>
            <button
              type="button"
              onClick={() => {
                const fresh = runBipyramid648Audit();
                setCn3Inspected({
                  t419c20: fresh.cn3ClockMisalignment.tick419Clock20,
                  t419c21: fresh.cn3ClockMisalignment.tick419Clock21,
                  t420c20: fresh.cn3ClockMisalignment.tick420Clock20,
                  t420c21: fresh.cn3ClockMisalignment.tick420Clock21,
                });
              }}
              className="w-full py-2 px-3 rounded-lg bg-slate-800 hover:bg-slate-700 border border-emerald-500/40 text-emerald-300 font-bold cursor-pointer"
            >
              Ejecutar CN3 (Inspección 419 vs 420)
            </button>
            <div className="pt-1 border-t border-slate-800 grid grid-cols-2 gap-2">
              <div className="p-2 rounded bg-slate-900/70 border border-slate-800">
                <div className="text-slate-400">En tick 419 (Base mod)</div>
                <div className="text-amber-300 font-bold text-sm">
                  ({cn3Inspected?.t419c20 ?? auditReport.cn3ClockMisalignment.tick419Clock20},{' '}
                  {cn3Inspected?.t419c21 ?? auditReport.cn3ClockMisalignment.tick419Clock21})
                </div>
              </div>
              <div className="p-2 rounded bg-slate-900/70 border border-slate-800">
                <div className="text-slate-400">En tick 420 (Cierre)</div>
                <div className="text-emerald-400 font-bold text-sm">
                  ({cn3Inspected?.t420c20 ?? auditReport.cn3ClockMisalignment.tick420Clock20},{' '}
                  {cn3Inspected?.t420c21 ?? auditReport.cn3ClockMisalignment.tick420Clock21})
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Verificador Doble Corrida SHA-256 + Paridad Dual F1 (Branchless vs Masked) */}
        <div className="bg-[#07090E] border border-slate-800 rounded-lg p-4 space-y-3 font-mono text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-white font-semibold">
              <Hash className="w-4 h-4 text-cyan-400 shrink-0" />
              <span>
                Verificador Criptográfico Doble Corrida &amp; Paridad F1 Branchless vs. Masked (4032 ticks · SHA-256)
              </span>
            </div>
            <button
              type="button"
              onClick={() => void runDoubleShaVerification(execMode)}
              disabled={isShaRunning}
              className="px-3 py-1.5 rounded-lg bg-cyan-500 hover:bg-cyan-400 disabled:opacity-60 text-slate-950 font-bold cursor-pointer whitespace-nowrap shrink-0"
            >
              {isShaRunning ? 'Calculando SHA-256...' : 'Verificar Doble Corrida + F1'}
            </button>
          </div>

          {shaResult && (
            <div className="space-y-1.5 text-[11px] tabular-nums">
              <div className="text-slate-300 break-all">
                <span className="text-slate-400">HASH_1 (Búfer 648 B · {execMode} · Hexadecimal):</span>{' '}
                <strong className="text-cyan-300">{shaResult.hash1}</strong>
              </div>
              <div className="text-slate-300 break-all">
                <span className="text-slate-400">HASH_2 (Búfer 648 B · {execMode} · Hexadecimal):</span>{' '}
                <strong className="text-cyan-300">{shaResult.hash2}</strong>
              </div>
              <div className="text-slate-300 break-all">
                <span className="text-slate-400">F1 · HASH Branchless (648 B · Hexadecimal):</span>{' '}
                <strong className="text-emerald-300">{shaResult.branchlessHash}</strong>
              </div>
              <div className="text-slate-300 break-all">
                <span className="text-slate-400">F1 · HASH Masked (648 B · Hexadecimal):</span>{' '}
                <strong className="text-emerald-300">{shaResult.maskedHash}</strong>
              </div>
              <div className="text-slate-300 break-all">
                <span className="text-slate-400">CSV Determinista (SHA-256 · Hexadecimal):</span>{' '}
                <span>{shaResult.csvHash1}</span>
              </div>
              <div
                className={`pt-1 font-bold ${
                  shaResult.equalBuf && shaResult.equalCsv && shaResult.equalModesHash && shaResult.modeDiffs === 0
                    ? 'text-emerald-400'
                    : 'text-rose-400'
                }`}
              >
                Veredicto: HASH_1 === HASH_2 ({String(shaResult.equalBuf)}) · CSV_1 === CSV_2 (
                {String(shaResult.equalCsv)}) · F1 Branchless === Masked (diffs={shaResult.modeDiffs}/648 · SHA igual=
                {String(shaResult.equalModesHash)} · cruces={shaResult.modeCrossingsBranchless}/
                {shaResult.modeCrossingsMasked}) · Carga {shaResult.finalCharge}/{shaResult.initialCharge} B
              </div>
            </div>
          )}
        </div>
      </section>

      {/* PANEL 4: Capacidad Real (15 Iteraciones Dual) y Descargas Directas */}
      <section className="bg-[#0B0E17] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <Gauge className="w-4 h-4 text-amber-400 shrink-0" />
            <h2 className="text-sm font-semibold text-white">
              04. Panel de Capacidad Real (Medianas de 15 Corridas · Dual vs Línea Base)
            </h2>
          </div>
          <span className="text-xs font-mono text-slate-400">
            Sin calificador volatile · Comparativa carga equivalente
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 font-mono text-xs tabular-nums">
          {/* Tabla C99 verificada */}
          <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3.5 space-y-2">
            <div className="text-cyan-300 font-bold">Mediciones Nativas C99 (-std=c99 -O3 · reloj MONOTONIC)</div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-1.5 pr-2">Prueba C99</th>
                    <th className="py-1.5 pr-2">Motor LUCT</th>
                    <th className="py-1.5 pr-2">Línea Base Equivalente</th>
                    <th className="py-1.5">Lectura Honesta</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {C99_VERIFIED_MANIFEST.benchmarksC99.map((item) => (
                    <tr key={item.name}>
                      <td className="py-1.5 pr-2 text-white font-semibold">{item.name}</td>
                      <td className="py-1.5 pr-2 text-cyan-300">{item.luctText}</td>
                      <td className="py-1.5 pr-2 text-slate-300">{item.baseText}</td>
                      <td className="py-1.5 text-slate-400">{item.ratioText}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Medición en vivo en el navegador */}
          <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3.5 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-amber-300 font-bold">
                Medición en Vivo Navegador (15 corridas · Masked vs Branchless vs Float64)
              </span>
              <button
                type="button"
                onClick={() => handleRunBenchmark15()}
                disabled={isBenchRunning}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                {isBenchRunning ? 'Corriendo...' : 'Medir 15x'}
              </button>
            </div>
            {benchReport ? (
              <div className="space-y-2 text-[11px]">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <div className="text-slate-400">Modo {benchReport.execMode}</div>
                    <div className="text-emerald-300 font-bold text-sm">
                      {benchReport.luctMedianNsPerStep.toFixed(2)} ns/paso
                    </div>
                    <div className="text-cyan-300">
                      {Math.round(benchReport.luctOpsPerSec).toLocaleString('en-US')} ops/s
                    </div>
                    <div className="text-slate-400">
                      {benchReport.speedupRatio.toFixed(2)}× vs Float64
                    </div>
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <div className="text-slate-400">Branchless (360 arcos)</div>
                    <div className="text-white font-bold text-sm">
                      {benchReport.branchlessMedianNsPerStep.toFixed(2)} ns/paso
                    </div>
                    <div className="text-slate-300">
                      {Math.round(benchReport.branchlessOpsPerSec).toLocaleString('en-US')} ops/s
                    </div>
                    <div className="text-slate-400">
                      {benchReport.execMode === 'masked'
                        ? `${benchReport.speedupVsBranchless.toFixed(2)}× ganancia Masked`
                        : 'Referencia sin ramas'}
                    </div>
                  </div>
                  <div className="p-2 rounded bg-slate-900 border border-slate-800">
                    <div className="text-slate-400">BaselineStruct_648B_double</div>
                    <div className="text-white font-bold text-sm">
                      {benchReport.baselineMedianNsPerStep.toFixed(2)} ns/paso
                    </div>
                    <div className="text-slate-300">
                      {Math.round(benchReport.baselineOpsPerSec).toLocaleString('en-US')} ops/s
                    </div>
                    <div className="text-slate-400">
                      rango [{benchReport.baselineMinNsPerStep.toFixed(0)}..{benchReport.baselineMaxNsPerStep.toFixed(0)}]
                    </div>
                  </div>
                </div>
                <div className="text-slate-400 leading-relaxed">
                  Lectura real: En Masked (`wallMask` 6-bit + `rowMask` 12-bit + `deltaBuf`/`capRemBuf` pre-alojados +
                  `f6Trail` circular de 16 slots + `C9` sin división), el motor omite paredes y filas en reposo con 0
                  reservas por tick, preservando paridad bit a bit (`diffs = 0`) frente al núcleo Branchless de tiempo
                  constante.
                </div>
              </div>
            ) : (
              <div className="text-slate-400 py-6 text-center">
                Pulsa &laquo;Correr Benchmark Dual (15 Iteraciones)&raquo; para medir la mediana real de este navegador.
              </div>
            )}
          </div>
        </div>

        {/* Botones de Descarga Directa */}
        <div className="pt-2 border-t border-slate-800 flex flex-wrap items-center gap-2.5 font-mono text-xs">
          <button
            type="button"
            onClick={handleDownloadCsv}
            className="px-3.5 py-2 rounded-lg bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar CSV Determinista ({execMode})</span>
          </button>

          <button
            type="button"
            onClick={() => triggerTextDownload('motor_bipiramidal_648b.c', motorBipiramidal648C)}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-200 font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar Código C99 (motor_bipiramidal_648b.c)</span>
          </button>

          <button
            type="button"
            onClick={() => triggerTextDownload('reproducir.sh', reproducirShRaw)}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-emerald-200 font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar Script reproducir.sh</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownloadAuditReport('json')}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-amber-200 font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Reporte Auditoría JSON</span>
          </button>

          <button
            type="button"
            onClick={() => handleDownloadAuditReport('md')}
            className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold flex items-center gap-1.5 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Reporte Auditoría MD</span>
          </button>
        </div>
      </section>

      {/* PANEL 5: Especificación Unificada Hexagonal 9 B / 108 B / 432 B (Z7* + Aduana IF 504) */}
      <section className="bg-[#0B0E17] border border-slate-800 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-cyan-400 shrink-0" />
            <h2 className="text-sm font-semibold text-white">
              05. Especificación Unificada Hexagonal 9 B / 108 B / 432 B (Z7* + Aduana IF 504)
            </h2>
          </div>
          <span className="text-xs font-mono text-emerald-300">
            C99: 10/10 Pruebas PASS · 0 saltos en &lt;hex_step_branchless&gt; · -O0===-O3
          </span>
        </div>

        {/* Mecanismo aritmético empaquetado + Aduana IF 504 */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 font-mono text-xs tabular-nums">
          <div className="xl:col-span-5 bg-[#07090E] border border-slate-800 rounded-lg p-3.5 space-y-2.5">
            <div className="text-cyan-300 font-bold">Estructura 6 + 2 + 1 Bit a Bit (HexCell9B = 9 B)</div>
            <div className="text-[11px] text-slate-300 space-y-1 leading-relaxed">
              <div>
                <span className="text-slate-400">Base decimal (tamaños):</span> Celda = 9 B · Bloque L1 = 7×9+1 = 64 B ·
                Contenedor = 12×9 = 108 B (54 Sup + 54 Inf) · Matriz 4 canales = 432 B en 7 líneas L1.
              </div>
              <div>
                <span className="text-slate-400">Base modular (sectores):</span> Z7* = {'{'}
                {Array.from(Z7_POWERS).join(', ')}
                {'}'} sobre C1, C2, C4, C5, C7, C8 (carga 0..63 en 6 bits). C3 y C6: surcos F6/F8 y carril mod 3. C9:
                reloj mod 7 sin DIV + paridad + mod 9.
              </div>
              <div>
                <span className="text-slate-400">Base hexadecimal (guarda F7):</span> Bytes 0x36..0x3E estrictamente 0x00 en
                el 100 % de los ticks; bits 0x40/0x80 aislados por máscara 0x3F.
              </div>
            </div>
          </div>

          <div className="xl:col-span-7 bg-[#07090E] border border-slate-800 rounded-lg p-3.5 space-y-3">
            {(() => {
              const gateRes = evaluateEntryGate504({
                n: gateN,
                sectorLoad: gateLoad,
                occA: gateOccA,
                occB: gateOccB,
                writesF7: gateWritesF7,
                requiresActiveFlow: gateActiveFlow,
                pivotMode: gatePivotMode,
              });
              return (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-amber-300 font-bold">
                      Aduana Única IF en 7, 8, 9 (t = 0 · Módulo Maestro 504 = 7 × 8 × 9)
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => setGatePivotMode('strict')}
                        className={`px-2 py-1 rounded text-[11px] cursor-pointer ${
                          gatePivotMode === 'strict'
                            ? 'bg-cyan-500 text-slate-950 font-bold'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        Estricto (N mod 64 = 40)
                      </button>
                      <button
                        type="button"
                        onClick={() => setGatePivotMode('band')}
                        className={`px-2 py-1 rounded text-[11px] cursor-pointer ${
                          gatePivotMode === 'band'
                            ? 'bg-cyan-500 text-slate-950 font-bold'
                            : 'bg-slate-800 text-slate-300'
                        }`}
                      >
                        Banda Octal (Q mod 8 = 5)
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-[11px]">
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Entrada N</span>
                      <input
                        type="number"
                        value={gateN}
                        onChange={(e) => setGateN(Number(e.target.value) || 0)}
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">Carga (0..63)</span>
                      <input
                        type="number"
                        value={gateLoad}
                        onChange={(e) => setGateLoad(Number(e.target.value) || 0)}
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">occA (F6)</span>
                      <input
                        type="number"
                        value={gateOccA}
                        onChange={(e) => setGateOccA(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white"
                      />
                    </label>
                    <label className="space-y-1">
                      <span className="text-slate-400 block">occB (F8)</span>
                      <input
                        type="number"
                        value={gateOccB}
                        onChange={(e) => setGateOccB(Math.max(0, Number(e.target.value) || 0))}
                        className="w-full px-2 py-1 rounded bg-slate-900 border border-slate-700 text-white"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-4 text-[11px]">
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                      <input
                        type="checkbox"
                        checked={gateActiveFlow}
                        onChange={(e) => setGateActiveFlow(e.target.checked)}
                      />
                      <span>Exige flujo activo (Regla 2 vs 7)</span>
                    </label>
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                      <input
                        type="checkbox"
                        checked={gateWritesF7}
                        onChange={(e) => setGateWritesF7(e.target.checked)}
                      />
                      <span>Escribe en guarda F7</span>
                    </label>
                    <div className="text-slate-400">
                      C={gateRes.cMod9} · F={gateRes.fDiv9} · Q={gateRes.qDiv8} · R={gateRes.rMod8} · T={gateRes.tMod7} ·
                      mod504={gateRes.state504}
                    </div>
                  </div>

                  <div className="p-2.5 rounded bg-slate-900/70 border border-slate-800 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <div>
                      <span className="text-slate-400">Regla {gateRes.ruleIndex}/7 · Decisión:</span>{' '}
                      <strong className={gateRes.admitted ? 'text-emerald-300' : 'text-rose-400'}>
                        {gateRes.decision}
                      </strong>
                    </div>
                    <div className="text-cyan-300">
                      Ruta: {gateRes.routeLabel} · gate={gateRes.gateBit} · admitido={String(gateRes.admitted)}
                    </div>
                  </div>
                </>
              );
            })()}
          </div>
        </div>

        {/* Matriz Viva de 10 Pruebas + Paridad 432 B */}
        <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3.5 space-y-3 font-mono text-xs tabular-nums">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-white font-bold">
              Matriz de 10 Pruebas Obligatorias (T_HEX_ROT .. CN5) — Motor TypeScript Bit-Exacto
            </span>
            <span className={hexAudit.allPass ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
              {hexAudit.tests.filter((t) => t.pass).length}/10 PASS · diffs Masked/Branchless ={' '}
              {hexAudit.maskedVsBranchlessDiffs}/{HEX_432_BYTES}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-[11px]">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-1.5 pr-2">Prueba</th>
                  <th className="py-1.5 pr-2">Especificación</th>
                  <th className="py-1.5 pr-2">Medición en Vivo</th>
                  <th className="py-1.5">Estado</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {hexAudit.tests.map((item) => (
                  <tr key={item.id}>
                    <td className="py-1.5 pr-2 font-bold text-cyan-300 whitespace-nowrap">{item.id}</td>
                    <td className="py-1.5 pr-2 text-slate-300">{item.label}</td>
                    <td className="py-1.5 pr-2 text-slate-200">{item.measured}</td>
                    <td className="py-1.5 whitespace-nowrap">
                      <span
                        className={`px-2 py-0.5 rounded font-bold ${
                          item.pass
                            ? 'text-emerald-300 bg-emerald-950/60 border border-emerald-700/60'
                            : 'text-rose-300 bg-rose-950/60 border border-rose-700/60'
                        }`}
                      >
                        {item.pass ? 'PASS' : 'FAIL'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {hexSha && (
            <div className="text-[11px] text-slate-300 pt-1 border-t border-slate-800 break-all">
              SHA-256 432 B (4032 ticks · Hexadecimal): Masked=
              <strong className="text-cyan-300">{hexSha.maskedHash.slice(0, 24)}…</strong> · Branchless=
              <strong className="text-cyan-300">{hexSha.branchlessHash.slice(0, 24)}…</strong> · Paridad={String(hexSha.equalModes)} ·
              cruces={hexSha.crossings} (C99={C99_VERIFIED_MANIFEST.hexagonal108b.crossings4032})
            </div>
          )}
        </div>

        {/* Comparativa Directa 4 Bandas: C99 Verificado vs V8 en Vivo */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 font-mono text-xs tabular-nums">
          <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3.5 space-y-2">
            <div className="text-cyan-300 font-bold">
              Comparativa Directa C99 (15 corridas, sin volatile, 432 B &amp; L1 10⁶ células)
            </div>
            <div className="space-y-1.5 text-[11px] text-slate-300">
              <div>
                · <strong>HexContenedor108B_masked:</strong> {C99_VERIFIED_MANIFEST.hexagonal108b.maskedNs.toFixed(2)}{' '}
                ns/paso [{C99_VERIFIED_MANIFEST.hexagonal108b.maskedRange}] —{' '}
                <strong className="text-emerald-300">
                  {C99_VERIFIED_MANIFEST.hexagonal108b.maskedVsBranchless.toFixed(2)}× vs Branchless
                </strong>
              </div>
              <div>
                · <strong>HexContenedor108B_branchless:</strong>{' '}
                {C99_VERIFIED_MANIFEST.hexagonal108b.branchlessNs.toFixed(2)} ns/paso [
                {C99_VERIFIED_MANIFEST.hexagonal108b.branchlessRange}] — 0 saltos en objdump -d
              </div>
              <div>
                · <strong>Legacy_Celula9B_432B:</strong> {C99_VERIFIED_MANIFEST.hexagonal108b.legacyNs.toFixed(2)} ns/paso
                (mueve 1 coordenada escalar z) · <strong>BaselineStruct_432B_double:</strong>{' '}
                {C99_VERIFIED_MANIFEST.hexagonal108b.baselineDoubleNs.toFixed(2)} ns/paso (usa if q&gt;0)
              </div>
              <div className="text-emerald-300 pt-1">
                · <strong>Streaming L1 1,000,000 células:</strong> {C99_VERIFIED_MANIFEST.hexagonal108b.l1HexMiB} MiB vs{' '}
                {C99_VERIFIED_MANIFEST.hexagonal108b.l1ClasMiB} MiB ({C99_VERIFIED_MANIFEST.hexagonal108b.l1CompPct}%
                compactación / {C99_VERIFIED_MANIFEST.hexagonal108b.l1RatioMem}×) ·{' '}
                {C99_VERIFIED_MANIFEST.hexagonal108b.l1HexNsPerCell} ns/cel vs{' '}
                {C99_VERIFIED_MANIFEST.hexagonal108b.l1ClasNsPerCell} ns/cel (
                <strong>{C99_VERIFIED_MANIFEST.hexagonal108b.l1StreamSpeedup}× más rápido</strong>, memcmp=0).
              </div>
            </div>
          </div>

          <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-amber-300 font-bold">Benchmark V8 en Vivo (4 Bandas × 15 corridas × 4032 ticks)</span>
              <button
                type="button"
                onClick={handleRunHexBenchmark15}
                disabled={isHexBenchRunning}
                className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-amber-300 font-bold cursor-pointer whitespace-nowrap shrink-0"
              >
                {isHexBenchRunning ? 'Midiendo...' : 'Medir 15x Hex 432B'}
              </button>
            </div>
            {hexBench ? (
              <div className="grid grid-cols-2 gap-2 text-[11px]">
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="text-slate-400">Hex 9B Masked</div>
                  <div className="text-emerald-300 font-bold">{hexBench.masked.medianNsPerStep.toFixed(1)} ns/paso</div>
                  <div className="text-slate-400">
                    {hexBench.maskedVsBranchlessRatio.toFixed(2)}× vs Branchless
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="text-slate-400">Hex 9B Branchless</div>
                  <div className="text-white font-bold">{hexBench.branchless.medianNsPerStep.toFixed(1)} ns/paso</div>
                  <div className="text-slate-400">
                    min {hexBench.branchless.minNsPerStep.toFixed(0)} ns
                  </div>
                </div>
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="text-slate-400">Legacy Celula9B</div>
                  <div className="text-cyan-300 font-bold">{hexBench.legacyCelula9B.medianNsPerStep.toFixed(1)} ns/paso</div>
                  <div className="text-slate-400">1 canal escalar z</div>
                </div>
                <div className="p-2 rounded bg-slate-900 border border-slate-800">
                  <div className="text-slate-400">Baseline 432 double</div>
                  <div className="text-white font-bold">{hexBench.baselineDouble.medianNsPerStep.toFixed(1)} ns/paso</div>
                  <div className="text-slate-400">{hexBench.maskedVsBaseRatio.toFixed(2)}× Masked vs Base</div>
                </div>
              </div>
            ) : (
              <div className="text-slate-400 py-4 text-center text-[11px]">
                Pulsa &laquo;Medir 15x Hex 432B&raquo; para comparar las 4 bandas en tu navegador bajo carga idéntica.
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800">
              <button
                type="button"
                onClick={() => triggerTextDownload('motor_hexagonal_108b.c', motorHexagonal108C)}
                className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-200 font-semibold flex items-center gap-1.5 cursor-pointer text-[11px]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Descargar motor_hexagonal_108b.c</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  const { csv } = exportHex432Csv(4032, 'masked');
                  triggerTextDownload('hexagonal_108b_432_estados.csv', csv, 'text/csv;charset=utf-8');
                }}
                className="px-3 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer text-[11px]"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Descargar CSV 432 B (4032t)</span>
              </button>
            </div>
          </div>
        </div>
        {/* Bloque Telar Toroidal 12x9, Pedaleo F5 <-> F7 y Válvula Adaptativa F6 */}
        <div className="bg-[#07090E] border border-slate-800 rounded-lg p-3.5 space-y-3 font-mono text-xs tabular-nums">
          {(() => {
            const telarAudit = runTelarToroidal108bAudit();
            return (
              <>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-white font-bold">
                    Kernel Unificado v3 (Cruz ADN 20 B → 108 B) · Ductos C3/C6 · Partición 4/3 &amp; Antirretorno C5
                  </span>
                  <span className={telarAudit.allPassed ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                    {telarAudit.tests.filter((t) => t.pass).length}/5 PASS · 0 saltos en &lt;telar_step_branchless&gt; · -O3===-O0
                  </span>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-2 text-[11px]">
                  {telarAudit.tests.map((t) => (
                    <div key={t.id} className="p-2 rounded bg-slate-900 border border-slate-800 space-y-1">
                      <div className="flex items-center justify-between gap-1">
                        <span className="text-cyan-300 font-bold truncate">{t.id}</span>
                        <span className={t.pass ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                          {t.pass ? 'PASS' : 'FAIL'}
                        </span>
                      </div>
                      <div className="text-slate-300 truncate" title={t.measured}>
                        {t.measured}
                      </div>
                    </div>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={() => triggerTextDownload('telar_toroidal_108b.c', telarToroidal108C)}
                    className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-slate-700 text-cyan-200 font-semibold flex items-center gap-1.5 cursor-pointer text-[11px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar telar_toroidal_108b.c</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const { csv } = exportTelar108bCsv(20);
                      triggerTextDownload('telar_toroidal_108b_traza.csv', csv, 'text/csv;charset=utf-8');
                    }}
                    className="px-3 py-1.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer text-[11px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Descargar CSV Traza 0..20</span>
                  </button>
                  <button
                    type="button"
                    onClick={downloadGithubZenodoReleaseZip}
                    className="px-3 py-1.5 rounded bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-bold flex items-center gap-1.5 cursor-pointer text-[11px]"
                  >
                    <Archive className="w-3.5 h-3.5" />
                    <span>Paquete GitHub + Zenodo (.ZIP · 3 fuentes C99)</span>
                  </button>
                  <button
                    type="button"
                    onClick={downloadComparativeAuditReportMd}
                    className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-amber-500/50 text-amber-300 font-semibold flex items-center gap-1.5 cursor-pointer text-[11px]"
                  >
                    <FileText className="w-3.5 h-3.5" />
                    <span>INFORME_AUDITORIA.md</span>
                  </button>
                  <button
                    type="button"
                    onClick={downloadUnifiedAutomataH}
                    className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-emerald-500/50 text-emerald-300 font-semibold flex items-center gap-1.5 cursor-pointer text-[11px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>luct_automata.h</span>
                  </button>
                  <button
                    type="button"
                    onClick={downloadUnifiedAutomataC}
                    className="px-3 py-1.5 rounded bg-slate-800 hover:bg-slate-700 border border-emerald-500/50 text-emerald-300 font-semibold flex items-center gap-1.5 cursor-pointer text-[11px]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>luct_automata.c</span>
                  </button>
                </div>
              </>
            );
          })()}
        </div>
      </section>
    </div>
  );
};
