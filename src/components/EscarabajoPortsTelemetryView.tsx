/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  Play,
  Pause,
  RotateCcw,
  StepForward,
  Download,
  CheckCircle2,
  BookmarkPlus,
  ShieldCheck,
  RefreshCw,
  Box,
  Shuffle,
  Camera,
  Hammer,
  Sun,
  Crosshair,
  ChevronDown,
  ChevronRight,
  Wind,
} from 'lucide-react';
import testLuctPortsSourceC99 from '../../luct-c99/test_luct_ports.c?raw';
import {
  AGUA_MAX_MASA,
  Adn20PatternEntry,
  BitPulsePacemakerResult,
  CANAL_BRECHA_TAMANO,
  CANAL_CAP_DER,
  CANAL_CAP_IZQ,
  CANAL_OJO_DER,
  CANAL_OJO_IZQ,
  CANAL_OLFATO_DER,
  CANAL_OLFATO_IZQ,
  CANAL_TACTO_BUMPER,
  Calibracion5x3Row,
  ControlNegativoResult,
  ESTOMAGO_MAX_MASA,
  ESTOMAGO_REANIMAR_MASA,
  FROZEN_AUTOMATA_C_SHA256,
  BasalClockState,
  FROZEN_AUTOMATA_H_SHA256,
  CaveInvariantTHIDS,
  FirmaCruzada3D,
  Foco3DState,
  LuctBrainPort,
  LuctPortAuditResult,
  LuctPortSnapshot,
  LuctTraceEntry,
  MODO_AUDITORIA_VISIBLE,
  MetabolicMultiplier,
  StructuralTensionValveResult,
  ThreeCameraPulseRegulator,
  buildTrazaAuditJson,
  computeBeetleStructuralValve,
  computeCadenciaF6,
  computeGridUnionAdn20,
  createBasalClockState,
  describeActiveDecoderRule,
  evaluateBitPulsePacemaker,
  evaluateCaveInvariantTHIDS,
  evaluateFoco3D,
  evaluateThreeCameraCrossAndPulse15,
  formatAdn20Hex,
  getAccionMotoraNombre,
  getDefaultAdn20Patterns,
  getEstadoArmonicoNombre,
  hammingDistanceAdn20,
  luctBrainDrinkWater,
  luctBrainEatFood,
  luctBrainForceHungerSpend,
  luctBrainForceThirstSpend,
  luctBrainMetabolicStep,
  luctBrainOpen,
  luctBrainReadOutput,
  luctBrainReanimateFromReserve,
  luctBrainSetCausal,
  luctBrainTick,
  luctBrainWriteInput,
  resetBasalClockState,
  resolveFirmaCruzada3D,
  runCalibracion5x3Suite,
  runControlesNegativosCN1aCN4,
  runLuctPortsAuditSuite,
} from '../kernel/luct_ports_engine';
import {
  CaveEntryScototaxisState,
  PathRing12State,
  createCaveEntryScototaxisState,
  createPathRing12State,
  resetCaveEntryScototaxisState,
  resetPathRing12State,
  stepCaveEntryScototaxis,
  stepPathRing12Integrator,
} from '../kernel/luct_path_ring12';
import {
  DUAL_CELDAS_BASE,
  FichaPuenteCV3,
  buildGrid5x3WithBits,
  evaluarGrillaDual,
  loadFichaPuenteCV3,
} from '../kernel/luct_dual_grid_bridge';
import {
  luctContenedorSumaFila,
} from '../kernel/luct_c99_red_mirror';
import {
  BeetleBodyBitCols,
  BeetlePose3D,
  BinocularDepthTension,
  BinocularShadowTriangulation,
  CapacitiveNavContext,
  CapacitiveReferenceMode,
  EyeRetinaExtraction,
  Burrow3D,
  FallingObject3D,
  FoodSource3D,
  GapSelfPerception,
  Obstacle3D,
  ObstaclePresetId,
  OlfactoryReading,
  PerceptionFocusLatchState,
  PriorityWaypointState,
  RoomLightMode,
  RoomLightState,
  TactileProbesReading,
  WaterBowl3D,
  aimLightToExposePose,
  computeBinocularDepthTension,
  computeBinocularShadowTriangulation,
  computeDorsalShadowSensor,
  computeGroundHeightAtPose,
  createDefaultRoomLightState,
  createEmptyPriorityWaypointState,
  createEmptyTactileProbesReading,
  createInitialBeetlePose,
  createPerceptionFocusLatchState,
  evaluarBrechaYAutopercepcion,
  evaluateBeetleTactileProbes,
  evaluateOrthographicBodyBox5x3,
  evaluatePriorityWaypoint,
  findContactFoodSource,
  findContactWaterBowl,
  getBurrowPreset,
  getFoodPreset,
  getNearestActiveFoodDist,
  getNearestWaterBowlDist,
  getObstaclePreset,
  getObstaclePresetMeta,
  getWaterBowlPreset,
  hasClimbableObjectAhead,
  mergeOrthographicSelfPerception,
  resetPerceptionFocusLatchState,
  spawnRandomDroppedObjects,
  stepBeetlePhysics3D,
  stepFallingObjects3D,
  stepPerceptionFocusLatch,
  stepRoomLightState,
  syncRoomLightPosition,
} from '../kernel/luct_3d_dotfly_world';
import {
  AirLegsMode,
  FlightControlMode,
  FlightElytraState,
  ManualGustKind,
  WindTurbulenceMode,
  WindTurbulenceState,
  createFlightElytraState,
  createWindTurbulenceState,
  injectManualWindGust,
  resetFlightElytraState,
  resetWindTurbulenceState,
  stepFlightElytraBridge,
  stepWindTurbulence,
} from '../kernel/luct_flight_elytra';
import {
  CapacitiveMemoryState,
  createCapacitiveMemoryState,
  resetCapacitiveMemoryState,
  stepCapacitiveMirrorMemory,
} from '../kernel/luct_capacitive_map';
import {
  HeadConditionSolverState,
  createHeadConditionSolverState,
  resetHeadConditionSolverState,
  stepHeadConditionSolver,
} from '../kernel/luct_head_condition_solver';
import {
  SixLegsBridgeState,
  createSixLegsBridgeState,
  resetSixLegsBridgeState,
  stepSixLegsChipBridge,
} from '../kernel/luct_legs_chip_bridge';
import {
  OdorCaloricExtraction,
  OdorGridState,
  createOdorGridState,
  rebuildOdorObstacleMask,
  recordResourceFootprint,
  resetOdorGridState,
  stepOdorGridAndFoods,
} from '../kernel/luct_odor_grid';
import {
  FoodGep5x3,
  FoodGepSyncState,
  createFoodGepSyncState,
  resetFoodGep5x3,
  resetFoodGepSyncState,
  stepFoodGepSynchronizer,
} from '../kernel/luct_food_gep_sync';
import {
  ComidaGepAuditResult,
  runComidaGepSyncAuditSuite,
} from '../kernel/luct_food_gep_tests';
import {
  StructuralValveAuditResult,
  runStructuralValveAuditSuite,
} from '../kernel/luct_structural_valve_tests';
import {
  CameraViewMode,
  Escarabajo3DDotFlyViewport,
  FrameVisionPayload,
  TrailPoint3D,
  getCameraModeLabel,
} from './Escarabajo3DDotFlyViewport';
import {
  EscarabajoDotFlyLeftPanels,
  LiveCanvasTelemetryData,
  TelemetrySample,
} from './EscarabajoDotFlyLeftPanels';
import { EscarabajoDorsalServoPanel } from './EscarabajoDorsalServoPanel';
import { EscarabajoBottomRoboticsBand } from './EscarabajoBottomRoboticsBand';
import { EscarabajoMissionChecklistBar } from './EscarabajoMissionChecklistBar';

type BottomLabTab = 'manual_5x3' | 'calibracion_cn' | 'auditoria_c99' | 'inspector_1188';

function triggerDownload(filename: string, content: string, mime: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const EscarabajoPortsTelemetryView: React.FC = () => {
  const [ficha, setFicha] = useState<FichaPuenteCV3>(() => loadFichaPuenteCV3());

  const brainRef = useRef<LuctBrainPort | null>(null);
  if (!brainRef.current) {
    brainRef.current = luctBrainOpen({
      pesoPorBit: ficha.pesoPorBit,
      f7Mode: ficha.f7Mode,
    });
  }

  const poseRef = useRef<BeetlePose3D>(createInitialBeetlePose());
  const trailRef = useRef<TrailPoint3D[]>([
    { x: poseRef.current.x, z: poseRef.current.z },
  ]);
  const snapshotRef = useRef<LuctPortSnapshot>(luctBrainReadOutput(brainRef.current));
  const capMemoryRef = useRef<CapacitiveMemoryState>(
    createCapacitiveMemoryState(poseRef.current.yaw)
  );
  const capContextRef = useRef<CapacitiveNavContext | null>(null);

  const prevGridLRef = useRef<number[]>(new Array(DUAL_CELDAS_BASE).fill(0));
  const prevGridRRef = useRef<number[]>(new Array(DUAL_CELDAS_BASE).fill(0));
  const wasCollidingRef = useRef<boolean>(false);
  const collisionTicksRef = useRef<number>(0);

  const [presetId, setPresetId] = useState<ObstaclePresetId>('plataforma_vuelo');
  const [shapesSeed, setShapesSeed] = useState<number>(1);
  const [obstacles, setObstacles] = useState<Obstacle3D[]>(() =>
    getObstaclePreset('plataforma_vuelo', 1)
  );
  const foodsRef = useRef<FoodSource3D[]>(getFoodPreset('plataforma_vuelo', 1));
  const waterBowlsRef = useRef<WaterBowl3D[]>(getWaterBowlPreset('plataforma_vuelo', 1));
  const odorGridRef = useRef<OdorGridState>(
    (() => {
      const og = createOdorGridState(obstacles);
      stepOdorGridAndFoods(
        og,
        foodsRef.current,
        0.05,
        poseRef.current,
        obstacles,
        waterBowlsRef.current
      );
      return og;
    })()
  );
  const legsBridgeRef = useRef<SixLegsBridgeState>(createSixLegsBridgeState());
  const foodSyncRef = useRef<FoodGepSyncState>(createFoodGepSyncState());
  const flightRef = useRef<FlightElytraState>(createFlightElytraState('AUTO', 'RECOGIDAS', true));
  const windRef = useRef<WindTurbulenceState>(createWindTurbulenceState('TURBULENCIA'));
  const latestValveGateRef = useRef<0 | 1>(1);
  const [flightMode, setFlightMode] = useState<FlightControlMode>('AUTO');
  const [airLegsMode, setAirLegsMode] = useState<AirLegsMode>('RECOGIDAS');
  const [campo15FlightOn, setCampo15FlightOn] = useState<boolean>(true);
  const [wingsCutOff, setWingsCutOff] = useState<boolean>(false);
  const [windMode, setWindMode] = useState<WindTurbulenceMode>('TURBULENCIA');
  const [windTelemetry, setWindTelemetry] = useState<WindTurbulenceState>(() => ({
    ...windRef.current,
  }));
  const [flightState, setFlightState] = useState<FlightElytraState>(() => ({
    ...flightRef.current,
  }));

  const [motorActivo, setMotorActivo] = useState<boolean>(true);
  const [isRunning, setIsRunning] = useState<boolean>(true);
  const [cameraMode, setCameraMode] = useState<CameraViewMode>('orbit_beetle');
  const [blockEditorEnabled, setBlockEditorEnabled] = useState<boolean>(false);
  const [metabolicMultiplier, setMetabolicMultiplier] = useState<MetabolicMultiplier>(1);
  const roomLightRef = useRef<RoomLightState>(createDefaultRoomLightState('ORBITA_SOLAR'));
  const [roomLightMode, setRoomLightMode] = useState<RoomLightMode>('ORBITA_SOLAR');
  const [manualAzimuth, setManualAzimuth] = useState<number>(42);
  const [manualElevation, setManualElevation] = useState<number>(28);
  const tactileRef = useRef<TactileProbesReading>(createEmptyTactileProbesReading());
  const [tactileState, setTactileState] = useState<TactileProbesReading>(() =>
    createEmptyTactileProbesReading()
  );
  const [dorsalShadow, setDorsalShadow] = useState<{ inShadow: boolean; dorsalLux: number }>({
    inShadow: false,
    dorsalLux: 215,
  });
  const [showOdorFloor, setShowOdorFloor] = useState<boolean>(true);
  const [colisionesActivas, setColisionesActivas] = useState<boolean>(true);
  const [capacitiveMode, setCapacitiveMode] = useState<CapacitiveReferenceMode>(
    'MEMORIA_CAPACITIVA_ESPEJO'
  );
  const [bodyBitCols, setBodyBitCols] = useState<BeetleBodyBitCols>(3);
  const bodyBitColsRef = useRef<BeetleBodyBitCols>(3);
  bodyBitColsRef.current = bodyBitCols;

  const headSolverRef = useRef<HeadConditionSolverState>(createHeadConditionSolverState());
  const depthTensionRef = useRef<BinocularDepthTension | null>(null);
  const shadowTriRef = useRef<BinocularShadowTriangulation | null>(null);
  const caveRef = useRef<CaveInvariantTHIDS | null>(null);
  const pathRing12Ref = useRef<PathRing12State>(createPathRing12State());
  const caveEntryRef = useRef<CaveEntryScototaxisState>(createCaveEntryScototaxisState());
  const odorGuidanceActiveRef = useRef<boolean>(false);
  const odorSteerBiasRef = useRef<number>(0);
  const foco3DRef = useRef<Foco3DState | null>(null);
  const firmaCruzadaRef = useRef<FirmaCruzada3D | null>(null);
  const pulseRegRef = useRef<ThreeCameraPulseRegulator | null>(null);
  const pacemakerRef = useRef<BitPulsePacemakerResult | null>(null);
  const priorityWaypointRef = useRef<PriorityWaypointState>(createEmptyPriorityWaypointState());
  const burrowRef = useRef<Burrow3D>(getBurrowPreset('plataforma_vuelo', obstacles));
  const perceptionFocusLatchRef = useRef<PerceptionFocusLatchState>(
    createPerceptionFocusLatchState()
  );
  const fallingObjectsRef = useRef<FallingObject3D[]>([]);
  const dropSeedRef = useRef<number>(1);
  const stridePulsesAccumRef = useRef<{ food: number; water: number }>({ food: 0, water: 0 });
  const basalClockRef = useRef<BasalClockState>(createBasalClockState(1));
  const [foco3DState, setFoco3DState] = useState<Foco3DState | null>(null);
  const [firmaCruzadaState, setFirmaCruzadaState] = useState<FirmaCruzada3D | null>(null);
  const [shadowTriState, setShadowTriState] = useState<BinocularShadowTriangulation | null>(null);
  const [caveState, setCaveState] = useState<CaveInvariantTHIDS | null>(null);
  const [pathRing12State, setPathRing12State] = useState<PathRing12State>(() => ({
    ...pathRing12Ref.current,
    sectors: [...pathRing12Ref.current.sectors],
  }));
  const [caveEntryState, setCaveEntryState] = useState<CaveEntryScototaxisState>(() => ({
    ...caveEntryRef.current,
  }));
  const [pulseRegState, setPulseRegState] = useState<ThreeCameraPulseRegulator | null>(null);
  const [pacemakerState, setPacemakerState] = useState<BitPulsePacemakerResult | null>(null);
  const [priorityWaypointState, setPriorityWaypointState] = useState<PriorityWaypointState>(() =>
    createEmptyPriorityWaypointState()
  );
  const [burrowState, setBurrowState] = useState<Burrow3D>(() => burrowRef.current);
  const [perceptionFocusLatchState, setPerceptionFocusLatchState] =
    useState<PerceptionFocusLatchState>(() => createPerceptionFocusLatchState());
  const [basalClockState, setBasalClockState] = useState<BasalClockState>(() =>
    createBasalClockState(1)
  );
  const [droppedCount, setDroppedCount] = useState<number>(0);
  const [placementMode, setPlacementMode] = useState<'NINGUNO' | 'COMIDA' | 'AGUA'>('NINGUNO');
  const [resourceCoords, setResourceCoords] = useState<{
    foodX: number;
    foodY: number;
    foodZ: number;
    waterX: number;
    waterZ: number;
  }>(() => ({
    foodX: foodsRef.current[0]?.x ?? 0,
    foodY: foodsRef.current[0]?.y ?? 0.96,
    foodZ: foodsRef.current[0]?.z ?? -0.85,
    waterX: waterBowlsRef.current[0]?.x ?? 2.35,
    waterZ: waterBowlsRef.current[0]?.z ?? 1.85,
  }));
  const [headSolverState, setHeadSolverState] = useState<HeadConditionSolverState>(() => ({
    ...headSolverRef.current,
    sectors: [...headSolverRef.current.sectors],
  }));

  const [snapshot, setSnapshot] = useState<LuctPortSnapshot>(snapshotRef.current);
  const [legsState, setLegsState] = useState<SixLegsBridgeState>(() => ({
    ...legsBridgeRef.current,
    legs: [...legsBridgeRef.current.legs],
    mutedLegs: [...legsBridgeRef.current.mutedLegs],
  }));
  const [foodSyncState, setFoodSyncState] = useState<FoodGepSyncState>(() => ({
    ...foodSyncRef.current,
  }));
  const [activeFoodGep, setActiveFoodGep] = useState<{ label: string; gep: FoodGep5x3 } | null>(
    null
  );
  const [olfReading, setOlfReading] = useState<OlfactoryReading | null>(null);
  const [odorEye, setOdorEye] = useState<OdorCaloricExtraction | null>(null);
  const [leftEye, setLeftEye] = useState<EyeRetinaExtraction | null>(null);
  const [rightEye, setRightEye] = useState<EyeRetinaExtraction | null>(null);
  const [cWindowL, setCWindowL] = useState<number[]>(() =>
    Array.from({ length: DUAL_CELDAS_BASE }, (_, i) => (i % 2 === 0 ? 4 : 5))
  );
  const [cWindowR, setCWindowR] = useState<number[]>(() =>
    Array.from({ length: DUAL_CELDAS_BASE }, (_, i) => (i % 2 === 0 ? 4 : 5))
  );
  const [capContext, setCapContext] = useState<CapacitiveNavContext | null>(null);
  const [baseMinima45, setBaseMinima45] = useState<4 | 5>(4);
  const [bitsL, setBitsL] = useState<number>(0);
  const [bitsR, setBitsR] = useState<number>(0);

  const [collisionFlash, setCollisionFlash] = useState<boolean>(false);
  const [hitLabel, setHitLabel] = useState<string | null>(null);
  const [isTouching, setIsTouching] = useState<boolean>(false);
  const [gapInfo, setGapInfo] = useState<GapSelfPerception | null>(null);
  const [valveState, setValveState] = useState<StructuralTensionValveResult | null>(() =>
    computeBeetleStructuralValve({
      snapshot: snapshotRef.current,
      pasoActual: 0,
      capContext: null,
      shadeInShadow: false,
    })
  );
  const [pasosTotales, setPasosTotales] = useState<number>(0);
  const [choquesOn, setChoquesOn] = useState<number>(0);
  const [choquesOff, setChoquesOff] = useState<number>(0);
  const waveHistoryRef = useRef<TelemetrySample[]>([]);
  const liveCanvasRef = useRef<LiveCanvasTelemetryData>({
    leftEye: null,
    rightEye: null,
    odorEye: null,
    leftMaskDelta: new Array(DUAL_CELDAS_BASE).fill(0),
    rightMaskDelta: new Array(DUAL_CELDAS_BASE).fill(0),
    snapshot: snapshotRef.current,
    history: [],
  });
  const [canvasVersion, setCanvasVersion] = useState<number>(0);
  const lastUiFlushMsRef = useRef<number>(0);
  const [showLabDrawer, setShowLabDrawer] = useState<boolean>(false);
  const [traza, setTraza] = useState<LuctTraceEntry[]>([]);

  // Grilla manual 5×3 para prueba directa en pausa
  const [ojoIzqManualL, setOjoIzqManualL] = useState<number[]>(() =>
    buildGrid5x3WithBits(9)
  );
  const [ojoIzqManualC, setOjoIzqManualC] = useState<number[]>(() =>
    new Array(DUAL_CELDAS_BASE).fill(0)
  );
  const [ojoDerManualL, setOjoDerManualL] = useState<number[]>(() =>
    buildGrid5x3WithBits(9)
  );
  const [ojoDerManualC, setOjoDerManualC] = useState<number[]>(() =>
    new Array(DUAL_CELDAS_BASE).fill(0)
  );

  const [toleranciaHamming, setToleranciaHamming] = useState<0 | 1 | 2>(
    () => ficha.toleranciaHamming
  );
  const [patronesAdn20, setPatronesAdn20] = useState<Adn20PatternEntry[]>(() =>
    getDefaultAdn20Patterns()
  );
  const [nuevaEtiquetaPatron, setNuevaEtiquetaPatron] = useState<string>('');
  const [exportFeedback, setExportFeedback] = useState<string | null>(null);
  const [bottomTab, setBottomTab] = useState<BottomLabTab>('manual_5x3');

  const auditResults = useMemo<LuctPortAuditResult[]>(
    () => (MODO_AUDITORIA_VISIBLE ? runLuctPortsAuditSuite() : []),
    []
  );
  const calibracionRows = useMemo<Calibracion5x3Row[]>(
    () => runCalibracion5x3Suite(),
    []
  );
  const controlesNegativos = useMemo<ControlNegativoResult[]>(
    () => runControlesNegativosCN1aCN4(),
    []
  );
  const comidaGepAudit = useMemo<ComidaGepAuditResult[]>(
    () => runComidaGepSyncAuditSuite(),
    []
  );
  const structuralValveAudit = useMemo<StructuralValveAuditResult[]>(
    () => runStructuralValveAuditSuite(),
    []
  );

  const latestBitsBalanceRef = useRef<number>(0);
  const gapInfoRef = useRef<GapSelfPerception | null>(null);
  const wasTouchingRef = useRef<boolean>(false);

  const handlePhysicsStep = useCallback(
    (dtSec: number) => {
      const bp = brainRef.current;
      if (!bp) return;

      // Registro de núcleo único de comida/agua y huella 36×36 (sin expansión volátil; Lectura A estricta)
      stepOdorGridAndFoods(
        odorGridRef.current,
        foodsRef.current,
        dtSec,
        poseRef.current,
        obstacles,
        waterBowlsRef.current
      );

      const legKinematics = {
        causalSpeedScale: legsBridgeRef.current.causalSpeedScale,
        causalTurnBiasRadSec: legsBridgeRef.current.causalTurnBiasRadSec,
      };

      stepRoomLightState(roomLightRef.current, dtSec);
      // Integrar caída física por gravedad de objetos aleatorios; al asentarse, pasarlos a obstáculos sólidos
      if (fallingObjectsRef.current.length > 0) {
        const allSettled = stepFallingObjects3D(fallingObjectsRef.current, dtSec);
        if (allSettled) {
          const settledObstacles = fallingObjectsRef.current.map((f) => ({
            ...f.obstacle,
            elevationY: f.targetBaseY,
          }));
          fallingObjectsRef.current = [];
          setObstacles((prev) => {
            const next = [...prev, ...settledObstacles];
            if (odorGridRef.current) {
              rebuildOdorObstacleMask(odorGridRef.current.blocked, next);
            }
            setDroppedCount(next.filter((o) => o.id.startsWith('drop_')).length);
            return next;
          });
        }
      }

      const dorsal = computeDorsalShadowSensor(poseRef.current, obstacles, roomLightRef.current);
      const groundBelowY = computeGroundHeightAtPose(
        poseRef.current.x,
        poseRef.current.z,
        obstacles,
        poseRef.current.y
      );

      const activeFoods = foodsRef.current.filter((f) => f.active);
      let nearestFood: FoodSource3D | null = null;
      let nearestFoodHorizDist = Infinity;
      for (const f of activeFoods) {
        const d = Math.hypot(f.x - poseRef.current.x, f.z - poseRef.current.z);
        if (d < nearestFoodHorizDist) {
          nearestFoodHorizDist = d;
          nearestFood = f;
        }
      }
      const foodSameDeck =
        nearestFood !== null && Math.abs((nearestFood.y ?? 0) - groundBelowY) <= 0.34;

      // Retorno limpio hacia la Madriguera única (Núcleo Ch3) + Foco de Percepción de 1 sola decisión
      const burrowNow = burrowRef.current;
      const distToBurrowM = Math.hypot(
        burrowNow.x - poseRef.current.x,
        burrowNow.z - poseRef.current.z
      );
      const insideBurrowNow =
        distToBurrowM <= burrowNow.entryRadiusM && poseRef.current.y <= 0.16;
      const returningToBurrowNow =
        snapshotRef.current.hambre_gate === 0 &&
        snapshotRef.current.sed_gate === 0 &&
        !insideBurrowNow;

      const odorEyeNow = liveCanvasRef.current.odorEye;
      const pfLatch = stepPerceptionFocusLatch(perceptionFocusLatchRef.current, {
        returningToBurrow: returningToBurrowNow,
        insideBurrow: insideBurrowNow,
        distToBurrowM,
        estomagoMasa: snapshotRef.current.estomago_masa,
        focusSample: odorEyeNow?.perceptionFocus ?? null,
        pasoActual: bp.paso_actual,
      });

      // Selector dinámico de punto fijado por prioridad de necesidad principal (COMIDA / AGUA / MADRIGUERA / REPOSO)
      const priorityWp = evaluatePriorityWaypoint({
        pose: poseRef.current,
        snapshot: snapshotRef.current,
        motorActivo: bp.motor_activo,
        foods: foodsRef.current,
        waterBowls: waterBowlsRef.current,
        obstacles,
        roomLight: roomLightRef.current,
        groundBelowY,
        satiatedNeedsShade: returningToBurrowNow,
        burrow: burrowNow,
        burrowFlightShortcut: pfLatch.flightShortcutActive,
        prev: priorityWaypointRef.current,
      });
      priorityWaypointRef.current = priorityWp;

      const foodElevatedAboveDeck =
        priorityWp.priority === 'COMIDA' &&
        nearestFood !== null &&
        (nearestFood.y ?? 0) > groundBelowY + 0.34;
      const foodIsOnElevatedPlatform = nearestFood !== null && (nearestFood.y ?? 0) >= 0.45;
      // En plataforma aérea (1,68 × 1,56 m), exige entrar al interior (<= 0,62 m del alimento) para evitar caer del borde
      const foodReadyToLand =
        foodSameDeck &&
        nearestFoodHorizDist <= (foodIsOnElevatedPlatform ? 0.62 : 0.95);
      const nearestWaterDist = getNearestWaterBowlDist(poseRef.current, waterBowlsRef.current);
      const waterReadyToLand =
        groundBelowY <= 0.25 && nearestWaterDist !== null && nearestWaterDist <= 0.95;
      const activeGoalReadyToLand =
        priorityWp.priority === 'COMIDA'
          ? foodReadyToLand
          : priorityWp.priority === 'AGUA'
            ? waterReadyToLand
            : priorityWp.priority === 'MADRIGUERA'
              ? pfLatch.wantsLandingAtBurrow || !pfLatch.flightShortcutActive
              : true;
      const nucleoTargetElevatedNow =
        foodSameDeck && groundBelowY >= 0.45 && priorityWp.priority === 'COMIDA'
          ? false
          : (priorityWp.priority === 'COMIDA' && priorityWp.elevatedTarget) ||
            (priorityWp.priority === 'COMIDA' && Boolean(odorEyeNow?.targetElevatedAbove)) ||
            Boolean(
              foodElevatedAboveDeck &&
                poseRef.current.y > 0.12 &&
                (odorEyeNow?.comidaBitsCount ?? 0) > 0
            );
      const wantsLandingForGoal =
        (activeGoalReadyToLand &&
          Boolean(pulseRegRef.current?.u2TargetBrakeActive) &&
          !nucleoTargetElevatedNow) ||
        (activeGoalReadyToLand &&
          Boolean(firmaCruzadaRef.current?.puedeAbsorber) &&
          !nucleoTargetElevatedNow) ||
        (priorityWp.priority === 'COMIDA' && foodReadyToLand) ||
        (priorityWp.priority === 'AGUA' && waterReadyToLand) ||
        (priorityWp.priority === 'MADRIGUERA' &&
          (pfLatch.wantsLandingAtBurrow || !pfLatch.flightShortcutActive)) ||
        priorityWp.priority === 'REPOSO' ||
        priorityWp.priority === 'PARADA';
      const exposedToLightSatiated = returningToBurrowNow;

      const windNow = stepWindTurbulence(windRef.current, dtSec);

      const fl = stepFlightElytraBridge(flightRef.current, {
        dtSec,
        motorActivo: bp.motor_activo,
        estomagoMasa: snapshotRef.current.estomago_masa,
        c3Flow: snapshotRef.current.c3,
        c6Flow: snapshotRef.current.c6,
        muteDuctC3: legsBridgeRef.current.muteDuctC3,
        muteDuctC6: legsBridgeRef.current.muteDuctC6,
        f6Escape: snapshotRef.current.f6,
        f6Tacto: snapshotRef.current.f6_tacto,
        f6Brecha: snapshotRef.current.f6_brecha,
        valveGate: latestValveGateRef.current,
        currentY: poseRef.current.y,
        currentVy: poseRef.current.vy ?? 0,
        currentRollRad: poseRef.current.rollRad ?? 0,
        currentRollRate: poseRef.current.rollRate ?? 0,
        currentPitchRad: poseRef.current.pitchRad ?? 0,
        currentPitchRate: poseRef.current.pitchRate ?? 0,
        turnDemandRadSec: poseRef.current.desiredTurnCmd ?? 0,
        groundBelowY,
        grillaL15: liveCanvasRef.current.leftEye?.grillaL ?? prevGridLRef.current,
        grillaR15: liveCanvasRef.current.rightEye?.grillaL ?? prevGridRRef.current,
        occFront63: depthTensionRef.current?.occFront ?? snapshotRef.current.f6,
        wantsLandingForGoal,
        exposedToLightSatiated,
        hambreGate: snapshotRef.current.hambre_gate,
        sedGate: snapshotRef.current.sed_gate,
        nucleoTargetElevated: nucleoTargetElevatedNow,
        nucleoTargetBelow: Boolean(odorEyeNow?.targetBelowHorizon),
        nucleoVerticalBias: odorEyeNow?.targetVerticalBias ?? 0,
        burrowShortcutFlight: pfLatch.flightShortcutActive,
        windY: windNow.windY,
        windX: windNow.windX,
        pasoActual: bp.paso_actual,
      });

      // Lectura B (60 Hz): caja frontal ortográfica 1:1 (0,30 m × 0,18 m, M_cuerpo = 00000 01110)
      const orthoPhys = evaluateOrthographicBodyBox5x3(poseRef.current, obstacles);
      gapInfoRef.current = mergeOrthographicSelfPerception(gapInfoRef.current, orthoPhys);
      const orthoAllowsArchOrTunnel =
        !fl.isAirborne &&
        orthoPhys.bodyFitsCenter &&
        (orthoPhys.overheadArchPass ||
          orthoPhys.overheadRoofInCorridor ||
          orthoPhys.flankedByWalls);
      const stripRoofU0ForPulse = (g: readonly number[]): number[] => {
        if (fl.isAirborne || !(orthoPhys.overheadArchPass || orthoPhys.overheadRoofInCorridor)) {
          return [...g];
        }
        const out = [...g];
        for (let col = 0; col < 5; col++) out[col] = 0;
        return out;
      };

      // Actualizar el regulador de pulsos Campo 15 con el estado actual de vuelo/descenso y plataforma
      const pulseNow = evaluateThreeCameraCrossAndPulse15({
        grillaL15: stripRoofU0ForPulse(
          liveCanvasRef.current.leftEye?.grillaL ?? prevGridLRef.current
        ),
        grillaR15: stripRoofU0ForPulse(
          liveCanvasRef.current.rightEye?.grillaL ?? prevGridRRef.current
        ),
        nucleoComida15: odorEyeNow?.comidaMask5x3 ?? null,
        nucleoAgua15: odorEyeNow?.aguaMask5x3 ?? null,
        estomagoMasa: snapshotRef.current.estomago_masa,
        hambreGate: snapshotRef.current.hambre_gate,
        sedGate: snapshotRef.current.sed_gate,
        inShadowSatiated:
          snapshotRef.current.hambre_gate === 0 &&
          snapshotRef.current.sed_gate === 0 &&
          insideBurrowNow,
        targetBelowHorizon: Boolean(odorEyeNow?.targetBelowHorizon),
        isAirborne: fl.isAirborne,
        isLandingDescent: fl.isLandingDescent,
        overElevatedPlatform: groundBelowY >= 0.45,
      });
      pulseRegRef.current = pulseNow;

      const tactileNow = evaluateBeetleTactileProbes(poseRef.current, obstacles, groundBelowY);
      tactileRef.current = tactileNow;

      const effectiveGuidanceActive = odorGuidanceActiveRef.current || priorityWp.hasPoint;
      const effectiveSteerBias =
        pulseNow.crossBits > 0 && pulseNow.crossMatchesNeed && Math.abs(pulseNow.crossSteerBias) >= 0.08
          ? pulseNow.crossSteerBias
          : priorityWp.hasPoint
            ? priorityWp.steerBias
            : odorSteerBiasRef.current;

      const climbingElevatedTargetNow = Boolean(
        fl.isAirborne &&
          !fl.isLandingDescent &&
          poseRef.current.y < 1.18 &&
          (snapshotRef.current.hambre_gate === 1 ||
            snapshotRef.current.sed_gate === 1 ||
            pfLatch.flightShortcutActive) &&
          effectiveGuidanceActive
      );
      const allowTargetAbsorbNow = Boolean(
        firmaCruzadaRef.current?.puedeAbsorber ||
          (pulseNow.crossBits > 0 && pulseNow.crossMatchesNeed)
      );
      const climbableStepAhead = hasClimbableObjectAhead(poseRef.current, obstacles);
      const pacemakerNow = evaluateBitPulsePacemaker({
        pasoActual: bp.paso_actual,
        motorActivo: bp.motor_activo,
        estomagoMasa: snapshotRef.current.estomago_masa,
        hambreGate: snapshotRef.current.hambre_gate,
        sedGate: snapshotRef.current.sed_gate,
        satiatedNeedsShade: returningToBurrowNow,
        isAirborne: fl.isAirborne,
        anchoredForIntake: foodSyncRef.current.flowMaskMotor === 0,
        legsHoldForScan: headSolverRef.current.legsHoldForScan,
        bodyGapAndMask: orthoPhys.orthoAndMask10,
        f6FrontalWall:
          climbableStepAhead || orthoAllowsArchOrTunnel ? 0 : snapshotRef.current.f6,
        f6Tacto: snapshotRef.current.f6_tacto,
        f6Brecha:
          climbableStepAhead || orthoPhys.bodyFitsCenter ? 0 : snapshotRef.current.f6_brecha,
        hornBlocked:
          tactileNow.hornBit === 1 &&
          !allowTargetAbsorbNow &&
          !climbingElevatedTargetNow &&
          !climbableStepAhead,
        allowCaveEntry: orthoAllowsArchOrTunnel,
        allowTargetAbsorption: allowTargetAbsorbNow,
        allowClimbOrFlight: Boolean(
          gapInfoRef.current?.estructuraEscalable || fl.isAirborne || climbableStepAhead
        ),
        rawPulseLevel15: pulseNow.pulseLevel15,
        u2TargetBrakeActive: pulseNow.u2TargetBrakeActive,
        crossMatchesNeed: pulseNow.crossMatchesNeed,
      });
      pacemakerRef.current = pacemakerNow;

      const phys = stepBeetlePhysics3D(
        poseRef.current,
        snapshotRef.current,
        bp.motor_activo,
        obstacles,
        colisionesActivas,
        bp.paso_actual,
        dtSec,
        latestBitsBalanceRef.current,
        gapInfoRef.current,
        capContextRef.current,
        legKinematics,
        foodSyncRef.current.bounceTicksRemaining > 0
          ? {
              bounceTicksRemaining: foodSyncRef.current.bounceTicksRemaining,
              bounceSign: foodSyncRef.current.bounceSign,
            }
          : null,
        {
          inShadow: insideBurrowNow,
          dorsalLux: dorsal.dorsalLux,
          preferCaveSearch: returningToBurrowNow,
        },
        {
          headYaw: headSolverRef.current.headYaw,
          legsHoldForScan: headSolverRef.current.legsHoldForScan,
          goalHeadingYaw: headSolverRef.current.goalHeadingYaw,
          cornerScanActive: headSolverRef.current.cornerScanActive,
          goalConditionType: headSolverRef.current.goalConditionType,
        },
        {
          depth: depthTensionRef.current,
          odorGuidanceActive: effectiveGuidanceActive,
          odorSteerBias: effectiveSteerBias,
          foco3D: foco3DRef.current,
          firmaCruzada: firmaCruzadaRef.current,
          pulseRegulator: pulseNow,
          caveThresholdStraight: false,
          tactile: tactileNow,
          bitPulsePacemaker: pacemakerNow,
        },
        {
          isAirborne: fl.isAirborne,
          isLandingDescent: fl.isLandingDescent,
          targetAltitudeM: fl.targetAltitudeM,
          targetPitchRad: fl.targetPitchRad,
          targetRollRad: fl.targetRollRad,
          targetHeadPitchRad: fl.targetHeadPitchRad,
          airTurnBiasRadSec: fl.airTurnBiasRadSec,
          airSpeedScale: fl.airSpeedScale,
          obstaculoDebajo: fl.obstaculoDebajo,
          elitroIzqLoad: fl.elitroIzqLoad,
          elitroDerLoad: fl.elitroDerLoad,
          liftAccelMps2: fl.liftAccelMps2,
          wingRollTorque: fl.wingRollTorque,
          wingPitchTorque: fl.wingPitchTorque,
          windY: windNow.windY,
          windX: windNow.windX,
          windZ: windNow.windZ,
          gustRollTorque: windNow.gustRollTorque,
          gustPitchTorque: windNow.gustPitchTorque,
          campo15Enabled: fl.campo15Enabled,
        }
      );
      poseRef.current = phys.pose;

      // Integrador de camino en anillo modular (mod 12, Δ = 0): usa solo avance propio y brújula yaw (sin X/Z globales)
      const forwardStepM = Math.max(0, phys.pose.speed) * dtSec;
      stepPathRing12Integrator(pathRing12Ref.current, {
        yawRad: phys.pose.yaw,
        forwardDistM: forwardStepM,
        underRoofInShadow: Boolean(dorsal.underRoof && dorsal.inShadow),
        caveSighted: Boolean(caveRef.current?.isCave),
        caveSteerBias: caveRef.current?.steerBias ?? 0,
      });

      if (phys.pose.isTouchingWallOrObs !== wasTouchingRef.current) {
        wasTouchingRef.current = phys.pose.isTouchingWallOrObs;
        setIsTouching(phys.pose.isTouchingWallOrObs);
      }

      if (phys.collided) {
        if (!wasCollidingRef.current || collisionTicksRef.current >= 36) {
          if (bp.motor_activo) bp.choques_con_on += 1;
          else bp.choques_con_off += 1;
          collisionTicksRef.current = 0;
        } else {
          collisionTicksRef.current += 1;
        }
        if (!wasCollidingRef.current) {
          setCollisionFlash(true);
          setHitLabel(phys.hitLabel);
          setChoquesOn(bp.choques_con_on);
          setChoquesOff(bp.choques_con_off);
        }
        wasCollidingRef.current = true;
      } else {
        if (wasCollidingRef.current) {
          setCollisionFlash(false);
          setHitLabel(null);
        }
        wasCollidingRef.current = false;
        collisionTicksRef.current = 0;
      }

      const lastTrail = trailRef.current[trailRef.current.length - 1];
      const distMoved = lastTrail
        ? Math.hypot(phys.pose.x - lastTrail.x, phys.pose.z - lastTrail.z)
        : 1;
      if (distMoved >= 0.06) {
        trailRef.current = [
          ...trailRef.current.slice(-260),
          { x: phys.pose.x, z: phys.pose.z },
        ];
      }
    },
    [colisionesActivas, obstacles]
  );

  const commitBrainStep = useCallback(
    (
      bL: number,
      bR: number,
      mL: number[],
      mR: number[],
      vision: FrameVisionPayload | null,
      tactoBits = 0,
      brechaBits = 0,
      capIzqBits = 0,
      capDerBits = 0,
      olfIzqBits = 0,
      olfDerBits = 0,
      floorShadowDarkness = 0,
      cabeGap = true,
      freeBitCols = 5
    ) => {
      const bp = brainRef.current;
      if (!bp) return;

      latestBitsBalanceRef.current = bL - bR;

      const dorsalNow = computeDorsalShadowSensor(poseRef.current, obstacles, roomLightRef.current);

      // Sincronía 20:21, partición 1:3, respiro 54->55->56 y consumo estricto 1 bloque / 1,0 s (Comida o Agua)
      const contactFood = findContactFoodSource(poseRef.current, foodsRef.current);
      const contactWater = findContactWaterBowl(poseRef.current, waterBowlsRef.current);
      const rawF6Boundary = luctContenedorSumaFila(bp.red.nodos[2], 5);
      // Si el escarabajo ya está en contacto con comida confirmada por cámara de núcleo sin tocar muro sólido,
      // evitar que la silueta residual de la propia comida dispare VALVULA_FRONTERA_MAYOR_63 (54 + 6 = 60 <= 63)
      const currentF6Boundary =
        contactFood &&
        bp.hambre_gate === 1 &&
        !poseRef.current.isTouchingWallOrObs &&
        ((vision?.odor.comidaBitsCount ?? 0) > 0 || Boolean(pulseRegRef.current?.crossMatchesNeed))
          ? Math.min(rawF6Boundary, 54)
          : rawF6Boundary;
      const nextBrainTick = bp.paso_actual + 1;
      const burrowCommit = burrowRef.current;
      const insideBurrowCommit =
        Math.hypot(burrowCommit.x - poseRef.current.x, burrowCommit.z - poseRef.current.z) <=
          burrowCommit.entryRadiusM && poseRef.current.y <= 0.16;
      const syncRes = stepFoodGepSynchronizer(foodSyncRef.current, {
        motorActivo: bp.motor_activo,
        hambreGate: bp.hambre_gate,
        estomagoMasa: snapshotRef.current.estomago_masa,
        estomagoMaxMasa: ESTOMAGO_MAX_MASA,
        pesoPorBit: bp.peso_por_bit,
        contactFood: contactFood
          ? { id: contactFood.id, gep: contactFood.gep, x: contactFood.x, z: contactFood.z }
          : null,
        contactWater: contactWater
          ? { id: contactWater.id, x: contactWater.x, z: contactWater.z }
          : null,
        sedGate: bp.sed_gate,
        aguaMasa: snapshotRef.current.agua_masa,
        aguaMaxMasa: AGUA_MAX_MASA,
        currentF6BoundaryOcc: currentF6Boundary,
        beetlePos: poseRef.current,
        red: bp.red,
        brainStepTick: nextBrainTick,
        satiatedNeedsShade:
          bp.hambre_gate === 0 && bp.sed_gate === 0 && !insideBurrowCommit,
      });

      if (syncRes.swappedEnergyUnits > 0 && contactFood) {
        luctBrainEatFood(bp, syncRes.swappedEnergyUnits, syncRes.foodDepleted);
        const energyPerBit = Math.floor(
          contactFood.maxEnergy / Math.max(1, contactFood.gep.initialBits)
        );
        contactFood.internalEnergy = Math.max(
          0,
          contactFood.internalEnergy - syncRes.swappedBits * energyPerBit
        );
        recordResourceFootprint(
          odorGridRef.current,
          contactFood.x,
          contactFood.z,
          'COMIDA',
          contactFood.gep.activeBits
        );
        // Lectura A estricta: los bloques sobrantes tras saciarse permanecen; solo reubica al quedar 0/15
        if (syncRes.foodDepleted || contactFood.gep.activeBits <= 0) {
          contactFood.active = false;
          contactFood.respawnSec = 1.8;
          contactFood.internalEnergy = 0;
        }
      }

      if (syncRes.drankWaterUnits > 0 && contactWater) {
        const nextAgua = snapshotRef.current.agua_masa + syncRes.drankWaterUnits;
        luctBrainDrinkWater(bp, syncRes.drankWaterUnits, nextAgua >= AGUA_MAX_MASA);
        recordResourceFootprint(
          odorGridRef.current,
          contactWater.x,
          contactWater.z,
          'AGUA',
          8
        );
      }

      luctBrainWriteInput(bp, CANAL_OJO_IZQ, bL);
      luctBrainWriteInput(bp, CANAL_OJO_DER, bR);
      luctBrainWriteInput(bp, CANAL_TACTO_BUMPER, tactoBits);
      luctBrainWriteInput(bp, CANAL_BRECHA_TAMANO, brechaBits);
      luctBrainWriteInput(bp, CANAL_CAP_IZQ, capIzqBits);
      luctBrainWriteInput(bp, CANAL_CAP_DER, capDerBits);
      luctBrainWriteInput(bp, CANAL_OLFATO_IZQ, olfIzqBits);
      luctBrainWriteInput(bp, CANAL_OLFATO_DER, olfDerBits);

      const isWalking = Math.abs(poseRef.current.speed) > 0.15;
      const isFeeding =
        foodSyncRef.current.intakeKind === 'COMIDA' &&
        (foodSyncRef.current.regime === 'RESPIRO_55' ||
          foodSyncRef.current.regime === 'ABSORCION_56');
      const isDrinking =
        foodSyncRef.current.intakeKind === 'AGUA' &&
        (foodSyncRef.current.regime === 'RESPIRO_55' ||
          foodSyncRef.current.regime === 'ABSORCION_56');
      luctBrainMetabolicStep(bp, isWalking, isFeeding, metabolicMultiplier, isDrinking, {
        effectivePulseFired: pacemakerRef.current?.effectiveStepEmitted === 1,
        stridePulsesAccum: stridePulsesAccumRef.current,
        isAirborne: flightRef.current.isAirborne,
        basalClock: basalClockRef.current,
      });

      luctBrainTick(bp);
      const snap = luctBrainReadOutput(bp);
      snapshotRef.current = snap;

      const orthoSafePassCommit = Boolean(
        !flightRef.current.isAirborne &&
          gapInfoRef.current?.orthoActive &&
          gapInfoRef.current?.bodyFitsCenter &&
          (gapInfoRef.current?.overheadArchPass ||
            gapInfoRef.current?.overheadRoofInCorridor ||
            gapInfoRef.current?.flankedByWalls)
      );
      const nextValve = computeBeetleStructuralValve({
        snapshot: snap,
        pasoActual: bp.paso_actual,
        capContext: capContextRef.current,
        shadeInShadow: dorsalNow.inShadow,
        depthContext:
          !firmaCruzadaRef.current?.puedeAbsorber &&
          !orthoSafePassCommit &&
          depthTensionRef.current &&
          (foco3DRef.current?.enFoco || depthTensionRef.current.occFront >= 14)
            ? {
                occFront: depthTensionRef.current.occFront,
                occLeft: depthTensionRef.current.occLeft,
                occRight: depthTensionRef.current.occRight,
              }
            : null,
      });

      latestValveGateRef.current = orthoSafePassCommit ? 1 : nextValve.gate;

      const nextHead = stepHeadConditionSolver(headSolverRef.current, {
        motorActivo: bp.motor_activo,
        pasoActual: bp.paso_actual,
        pose: poseRef.current,
        bitsL: bL,
        bitsR: bR,
        cabe: cabeGap,
        freeBitCols,
        floorShadowDarkness,
        inShadowNow: dorsalNow.inShadow,
        hambreGate: snap.hambre_gate,
        sedGate: snap.sed_gate,
        estomagoMasa: snap.estomago_masa,
        olfIzqBits,
        olfDerBits,
        inFocoTarget: Boolean(
          firmaCruzadaRef.current?.puedeAbsorber ||
            orthoSafePassCommit ||
            (odorGuidanceActiveRef.current && bL < 5 && bR < 5)
        ),
        valve: nextValve,
        capMemory: capMemoryRef.current,
      });
      poseRef.current.headYaw = nextHead.headYaw;
      poseRef.current.cornerScanActive = nextHead.cornerScanActive;
      poseRef.current.goalHeadingYaw = nextHead.goalHeadingYaw;
      poseRef.current.goalConditionType = nextHead.goalConditionType;

      // Puente motor paralelo de las 6 patas Celula9B sincronizado 1:1 con NODO_CEREBRO y conmutación en vuelo
      stepSixLegsChipBridge(legsBridgeRef.current, {
        motorActivo: bp.motor_activo,
        c3Flow: snap.c3,
        c6Flow: snap.c6,
        speedMps: poseRef.current.speed,
        yawRate: poseRef.current.yawRate,
        isTouching: poseRef.current.isTouchingWallOrObs,
        hambreGate: snap.hambre_gate === 1 || snap.sed_gate === 1 ? 1 : 0,
        flowMaskMotor: nextHead.legsHoldForScan ? 0 : foodSyncRef.current.flowMaskMotor,
        airborne: flightRef.current.isAirborne,
        airLegsMode: flightRef.current.airLegsMode,
      });

      const nextWaveSample: TelemetrySample = {
        f6: snap.f6,
        c3: snap.c3,
        c6: snap.c6,
        dispL: snap.disparos_ojo_izq,
        dispR: snap.disparos_ojo_der,
      };
      waveHistoryRef.current = [...waveHistoryRef.current.slice(-79), nextWaveSample];

      // 1) Actualizar los 6 lienzos (Ojos L/R, Núcleo, Cerebro 1.188 y Osciloscopio) fluidamente a 20 Hz
      liveCanvasRef.current = {
        leftEye: vision ? vision.left : liveCanvasRef.current.leftEye,
        rightEye: vision ? vision.right : liveCanvasRef.current.rightEye,
        odorEye: vision ? vision.odor : liveCanvasRef.current.odorEye,
        leftMaskDelta: mL,
        rightMaskDelta: mR,
        snapshot: snap,
        history: waveHistoryRef.current,
      };
      setCanvasVersion((v) => (v + 1) & 0xfffffff);

      // 2) Estrangular lecturas textuales DOM a ~4 Hz (250 ms) para erradicar el parpadeo de números
      const nowMs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      const shouldFlushText =
        !vision ||
        nowMs - lastUiFlushMsRef.current >= 150 ||
        basalClockRef.current.foodTickPulse === 1 ||
        basalClockRef.current.waterTickPulse === 1 ||
        snap.estomago_masa <= 0 ||
        dorsalNow.inShadow !== dorsalShadow.inShadow;

      if (shouldFlushText) {
        lastUiFlushMsRef.current = nowMs;
        if (vision) {
          setLeftEye(vision.left);
          setRightEye(vision.right);
          setOdorEye(vision.odor);
        }
        setDorsalShadow({ inShadow: dorsalNow.inShadow, dorsalLux: dorsalNow.dorsalLux });
        setFoco3DState(foco3DRef.current);
        setFirmaCruzadaState(firmaCruzadaRef.current);
        setShadowTriState(shadowTriRef.current);
        setCaveState(caveRef.current);
        setPathRing12State({
          ...pathRing12Ref.current,
          sectors: [...pathRing12Ref.current.sectors],
        });
        setCaveEntryState({ ...caveEntryRef.current });
        setPulseRegState(pulseRegRef.current);
        setPacemakerState(pacemakerRef.current);
        setPriorityWaypointState({ ...priorityWaypointRef.current });
        setPerceptionFocusLatchState({
          ...perceptionFocusLatchRef.current,
          subGrid6x6: [...perceptionFocusLatchRef.current.subGrid6x6],
        });
        setBasalClockState({ ...basalClockRef.current });
        setTactileState({ ...tactileRef.current });
        const f0 = foodsRef.current[0];
        const w0 = waterBowlsRef.current[0];
        if (f0 || w0) {
          setResourceCoords((prev) => {
            const fx = Number((f0?.x ?? prev.foodX).toFixed(2));
            const fy = Number((f0?.y ?? prev.foodY).toFixed(2));
            const fz = Number((f0?.z ?? prev.foodZ).toFixed(2));
            const wx = Number((w0?.x ?? prev.waterX).toFixed(2));
            const wz = Number((w0?.z ?? prev.waterZ).toFixed(2));
            if (
              prev.foodX === fx &&
              prev.foodY === fy &&
              prev.foodZ === fz &&
              prev.waterX === wx &&
              prev.waterZ === wz
            ) {
              return prev;
            }
            return { foodX: fx, foodY: fy, foodZ: fz, waterX: wx, waterZ: wz };
          });
        }
        setBitsL(bL);
        setBitsR(bR);
        setSnapshot(snap);
        setValveState(nextValve);
        setHeadSolverState({ ...nextHead, sectors: [...nextHead.sectors] });
        setFoodSyncState({ ...foodSyncRef.current });
        if (contactFood) {
          setActiveFoodGep({
            label: contactFood.label,
            gep: {
              ...contactFood.gep,
              gepL: [...contactFood.gep.gepL],
              gepC: [...contactFood.gep.gepC],
            },
          });
        } else {
          const nearestActive = foodsRef.current.find((f) => f.active);
          setActiveFoodGep(
            nearestActive
              ? {
                  label: nearestActive.label,
                  gep: {
                    ...nearestActive.gep,
                    gepL: [...nearestActive.gep.gepL],
                    gepC: [...nearestActive.gep.gepC],
                  },
                }
              : null
          );
        }
        setLegsState({
          ...legsBridgeRef.current,
          legs: [...legsBridgeRef.current.legs],
          mutedLegs: [...legsBridgeRef.current.mutedLegs],
        });
        setFlightState({ ...flightRef.current });
        setWindTelemetry({ ...windRef.current });
        setPasosTotales(bp.paso_actual);
        setChoquesOn(bp.choques_con_on);
        setChoquesOff(bp.choques_con_off);

        const traceItem: LuctTraceEntry = {
          paso_actual: bp.paso_actual,
          motor_activo: bp.motor_activo,
          escenario:
            bL > bR ? 'izq' : bR > bL ? 'der' : bL > 0 ? 'frontal' : 'libre',
          entrada_izq: bL,
          entrada_der: bR,
          carga_izq: bL * bp.peso_por_bit,
          carga_der: bR * bp.peso_por_bit,
          f6: snap.f6,
          c3: snap.c3,
          c6: snap.c6,
          disparos_ojo_izq: snap.disparos_ojo_izq,
          disparos_ojo_der: snap.disparos_ojo_der,
          adn20: snap.adn20,
          adn20_hex: formatAdn20Hex(snap.adn20),
          giro_neto: snap.giro_neto,
          estado: snap.estado,
          estado_nombre: getEstadoArmonicoNombre(snap.estado),
          accion: snap.accion,
          accion_nombre: getAccionMotoraNombre(snap.accion),
          masa_total: snap.masa_total,
          delta_masa: snap.delta_masa,
          colision_detectada: wasCollidingRef.current,
        };
        setTraza((prev) => [...prev.slice(-199), traceItem]);
      }
    },
    [dorsalShadow.inShadow, metabolicMultiplier, obstacles]
  );

  const handleVisionStep = useCallback(
    (vision: FrameVisionPayload) => {
      const bp = brainRef.current;
      if (!bp) return;

      const tactoBits = poseRef.current.isTouchingWallOrObs ? 9 : 0;
      const activeFoods = foodsRef.current.filter((f) => f.active);
      const minLifePct =
        activeFoods.length > 0
          ? Math.round(
              Math.min(
                ...activeFoods.map(
                  (f) => (f.internalEnergy / Math.max(1, f.maxEnergy)) * 100
                )
              )
            )
          : 0;
      const dorsal = computeDorsalShadowSensor(poseRef.current, obstacles, roomLightRef.current);
      const totalShadowDark =
        vision.left.floorShadowDarkness + vision.right.floorShadowDarkness;

      // Lectura B (20 Hz): caja frontal ortográfica 1:1 exclusiva para autopercepción (M_cuerpo & M_hueco)
      const orthoVis = evaluateOrthographicBodyBox5x3(poseRef.current, obstacles);

      const rawFoco3D = evaluateFoco3D(vision.left.grillaL, vision.right.grillaL);
      let maxDepthU0 = 0;
      let maxDepthLow = 0;
      for (let idx = 0; idx < 5; idx++) {
        const d0 = Math.max(
          vision.left.depthOccGrid15[idx] ?? 0,
          vision.right.depthOccGrid15[idx] ?? 0
        );
        if (d0 > maxDepthU0) maxDepthU0 = d0;
      }
      for (let idx = 5; idx < 15; idx++) {
        const dl = Math.max(
          vision.left.depthOccGrid15[idx] ?? 0,
          vision.right.depthOccGrid15[idx] ?? 0
        );
        if (dl > maxDepthLow) maxDepthLow = dl;
      }
      const u0IsDistantBgBehindCloseTarget =
        rawFoco3D.u0Activo &&
        maxDepthLow >= 28 &&
        maxDepthU0 < 28 &&
        maxDepthU0 <= maxDepthLow - 10;
      const u0IsElevatedPlatformClearBelow =
        !flightRef.current.isAirborne &&
        (orthoVis.overheadArchPass || orthoVis.overheadRoofInCorridor);
      const foco3D: Foco3DState =
        u0IsDistantBgBehindCloseTarget || u0IsElevatedPlatformClearBelow
          ? { ...rawFoco3D, u0Activo: false }
          : rawFoco3D;
      const adnVista = computeGridUnionAdn20(
        vision.left.grillaL,
        vision.right.grillaL,
        ficha.pesoPorBit
      );
      const firmaCruzada = resolveFirmaCruzada3D({
        foco: foco3D,
        adnVista,
        grillaL15: vision.left.grillaL,
        grillaR15: vision.right.grillaL,
        comidaMask5x3: vision.odor.comidaMask5x3,
        aguaMask5x3: vision.odor.aguaMask5x3,
        floorShadowDarkness: totalShadowDark,
        hambreGate: bp.hambre_gate,
        sedGate: bp.sed_gate,
        estomagoMasa: snapshotRef.current.estomago_masa,
        aguaMasa: snapshotRef.current.agua_masa,
        pesoPorBit: ficha.pesoPorBit,
        maxToleranciaBits: toleranciaHamming,
      });

      const groundNowVis = computeGroundHeightAtPose(
        poseRef.current.x,
        poseRef.current.z,
        obstacles,
        poseRef.current.y
      );
      const stripRoofU0Vis = (g: readonly number[]): number[] => {
        if (
          flightRef.current.isAirborne ||
          !(orthoVis.overheadArchPass || orthoVis.overheadRoofInCorridor)
        ) {
          return [...g];
        }
        const out = [...g];
        for (let col = 0; col < 5; col++) out[col] = 0;
        return out;
      };
      const pulseVis = evaluateThreeCameraCrossAndPulse15({
        grillaL15: stripRoofU0Vis(vision.left.grillaL),
        grillaR15: stripRoofU0Vis(vision.right.grillaL),
        nucleoComida15: vision.odor.comidaMask5x3,
        nucleoAgua15: vision.odor.aguaMask5x3,
        estomagoMasa: snapshotRef.current.estomago_masa,
        hambreGate: bp.hambre_gate,
        sedGate: bp.sed_gate,
        inShadowSatiated: bp.hambre_gate === 0 && bp.sed_gate === 0 && dorsal.inShadow,
        targetBelowHorizon: vision.odor.targetBelowHorizon,
        isAirborne: flightRef.current.isAirborne,
        isLandingDescent: flightRef.current.isLandingDescent,
        overElevatedPlatform: groundNowVis >= 0.45,
      });
      pulseRegRef.current = pulseVis;

      foco3DRef.current = foco3D;
      firmaCruzadaRef.current = firmaCruzada;
      odorSteerBiasRef.current = vision.odor.targetSteerBias;
      depthTensionRef.current = computeBinocularDepthTension(vision.left, vision.right);
      const shadowTri = computeBinocularShadowTriangulation(vision.left, vision.right);
      shadowTriRef.current = shadowTri;
      const caveNow = evaluateCaveInvariantTHIDS({
        grillaL15: vision.left.grillaL,
        grillaR15: vision.right.grillaL,
        floorShadowMaskL5: vision.left.floorShadowMask5,
        floorShadowMaskR5: vision.right.floorShadowMask5,
      });
      caveRef.current = caveNow;

      const hasRoofedRefugeVision = obstacles.some(
        (o) => (o.elevationY ?? 0) >= 0.24 || o.shape === 'triangular_cave'
      );
      const caveEntry = stepCaveEntryScototaxis(caveEntryRef.current, {
        hambreGate: bp.hambre_gate,
        sedGate: bp.sed_gate,
        dorsalInShadow: dorsal.inShadow,
        dorsalUnderRoof: Boolean(dorsal.underRoof),
        dorsalUnderRoofFullBody: Boolean(dorsal.underRoofFullBody),
        caveNow,
        shadowTri,
        totalFloorShadowDark: totalShadowDark,
        touchingWallOrObs: poseRef.current.isTouchingWallOrObs,
      });

      // Actualizar anclaje del anillo modular (mod 12, Δ = 0) al avistar THIDS=11111 o confirmar bajo techo
      stepPathRing12Integrator(pathRing12Ref.current, {
        yawRad: poseRef.current.yaw,
        forwardDistM: 0,
        underRoofInShadow: Boolean(dorsal.underRoof && dorsal.inShadow),
        caveSighted: caveNow.isCave,
        caveSteerBias: caveNow.steerBias,
      });

      odorGuidanceActiveRef.current = vision.odor.activeTargetSteered !== 'NINGUNO';
      let guidedIzqBits = vision.odor.olfIzqBits;
      let guidedDerBits = vision.odor.olfDerBits;

      // Lectura A (cruce directo de las 3 cámaras C = (V_L | V_R) & N):
      // Cuando el parche 2D y la cámara de núcleo coinciden en las mismas celdas y su topología
      // (1=sólido comida, 0=transparente agua) coincide con la necesidad activa, el cruce fija la dirección por defecto.
      if (pulseVis.crossBits > 0 && pulseVis.crossMatchesNeed) {
        odorGuidanceActiveRef.current = true;
        if (Math.abs(pulseVis.crossSteerBias) >= 0.08) {
          odorSteerBiasRef.current = pulseVis.crossSteerBias;
          if (pulseVis.crossSteerBias > 0) {
            guidedIzqBits = Math.min(9, Math.max(5, Math.round(5 + pulseVis.crossSteerBias * 4)));
            guidedDerBits = 0;
          } else {
            guidedDerBits = Math.min(9, Math.max(5, Math.round(5 - pulseVis.crossSteerBias * 4)));
            guidedIzqBits = 0;
          }
        }
      }

      // Limpieza de comportamiento en saciedad: el retorno apunta exclusivamente a la Madriguera (Núcleo Ch3).
      // La sombra solo desvía la trayectoria terrestre (-35° / 0° / +35°) en evaluatePriorityWaypoint.
      const burrowVis = burrowRef.current;
      const insideBurrowVis =
        Math.hypot(burrowVis.x - poseRef.current.x, burrowVis.z - poseRef.current.z) <=
          burrowVis.entryRadiusM && poseRef.current.y <= 0.16;
      if (bp.hambre_gate === 0 && bp.sed_gate === 0) {
        if (insideBurrowVis) {
          odorGuidanceActiveRef.current = false;
          odorSteerBiasRef.current = 0;
          guidedIzqBits = 0;
          guidedDerBits = 0;
        } else {
          const wpNow = priorityWaypointRef.current;
          odorGuidanceActiveRef.current = wpNow.hasPoint;
          odorSteerBiasRef.current = wpNow.hasPoint ? wpNow.steerBias : vision.odor.madrigueraSteerBias;
          const steerVal = odorSteerBiasRef.current;
          if (steerVal >= 0.12) {
            guidedIzqBits = Math.min(9, Math.max(5, Math.round(5 + steerVal * 4)));
            guidedDerBits = 0;
          } else if (steerVal <= -0.12) {
            guidedDerBits = Math.min(9, Math.max(5, Math.round(5 - steerVal * 4)));
            guidedIzqBits = 0;
          } else {
            guidedIzqBits = 0;
            guidedDerBits = 0;
          }
        }
      }

      const olf: OlfactoryReading = {
        olfIzqBits: guidedIzqBits,
        olfDerBits: guidedDerBits,
        smellIzqRaw: vision.odor.leftDarkness,
        smellDerRaw: vision.odor.rightDarkness,
        nearestFoodDistM: getNearestActiveFoodDist(poseRef.current, foodsRef.current),
        nearestWaterDistM: getNearestWaterBowlDist(poseRef.current, waterBowlsRef.current),
        activeFoodsCount: activeFoods.length,
        minRemainingLifePct: minLifePct,
        peakOdorConc: odorGridRef.current.maxActiveConc,
      };
      setOlfReading(olf);

      // Corrección selectiva por celda:
      // - Al cruzar umbral de cueva validado (< 0,60 m) o absorber comida/agua en foco cercano sin muro u=0,
      //   suprime el muro frontal para entrar o consumir.
      // - Al rastrear comida/agua a media o larga distancia, enmascara ÚNICAMENTE las celdas u=1,2 que
      //   coinciden con el objetivo (comidaMask5x3 / aguaMask5x3) preservando 100% los muros sólidos.
      const closeSolidWallU0 = foco3D.u0Activo && maxDepthU0 >= 44;
      const fullSuppressForAbsorptionOrCave =
        firmaCruzada.puedeAbsorber &&
        !closeSolidWallU0 &&
        !vision.odor.targetElevatedAbove;

      const maskOutTargetCells = (
        grid15: readonly number[],
        targetMask15: readonly number[]
      ): number[] => {
        const out = new Array<number>(DUAL_CELDAS_BASE);
        for (let i = 0; i < DUAL_CELDAS_BASE; i++) {
          out[i] = i >= 5 && (targetMask15[i] ?? 0) === 1 ? 0 : grid15[i];
        }
        return out;
      };

      const activeTargetMask15 =
        !closeSolidWallU0 && !vision.odor.targetElevatedAbove
          ? bp.hambre_gate === 1 && vision.odor.comidaBitsCount > 0
            ? vision.odor.comidaMask5x3
            : bp.sed_gate === 1 && vision.odor.aguaBitsCount > 0
              ? vision.odor.aguaMask5x3
              : null
          : null;

      const stripOverheadDeckU0 = (grid15: readonly number[]): number[] => {
        if (flightRef.current.isAirborne || !orthoVis.bodyFitsCenter) {
          return [...grid15];
        }
        const roofPassageClear = orthoVis.overheadArchPass || orthoVis.overheadRoofInCorridor;
        const out = [...grid15];
        for (let col = 0; col < 5; col++) {
          // En suelo con paso libre 1:1 (M_cuerpo & M_hueco == 0): una plataforma o dintel elevado
          // sobre la cabeza (u=0) y su sombra oscura proyectada en el centro del vano (u=1, cols 1..3)
          // nunca deben bloquear el cruce ni contaminar muros[] de la memoria capacitiva.
          const u1Empty = (out[5 + col] ?? 0) === 0;
          const orthoCenterOpen = col >= 1 && col <= 3 && roofPassageClear;
          if (u1Empty || orthoCenterOpen || (roofPassageClear && !orthoVis.u1OccupiedCols5[col])) {
            out[col] = 0;
          }
          if (orthoCenterOpen && !orthoVis.u1OccupiedCols5[col]) {
            out[5 + col] = 0;
          }
        }
        return out;
      };

      const rawWallGridL = fullSuppressForAbsorptionOrCave
        ? new Array<number>(DUAL_CELDAS_BASE).fill(0)
        : activeTargetMask15
          ? maskOutTargetCells(vision.left.grillaL, activeTargetMask15)
          : vision.left.grillaL;
      const rawWallGridR = fullSuppressForAbsorptionOrCave
        ? new Array<number>(DUAL_CELDAS_BASE).fill(0)
        : activeTargetMask15
          ? maskOutTargetCells(vision.right.grillaL, activeTargetMask15)
          : vision.right.grillaL;
      const wallGridL = stripOverheadDeckU0(rawWallGridL);
      const wallGridR = stripOverheadDeckU0(rawWallGridR);

      if (capacitiveMode === 'MEMORIA_CAPACITIVA_ESPEJO') {
        // Autopercepción corporal 1:1 exclusiva por caja ortográfica (M_cuerpo = 00000 01110)
        const perspGap = evaluarBrechaYAutopercepcion(
          wallGridL,
          wallGridR,
          bodyBitColsRef.current,
          totalShadowDark
        );
        const gap = mergeOrthographicSelfPerception(perspGap, orthoVis);
        gapInfoRef.current = gap;
        setGapInfo(gap);

        const capRes = stepCapacitiveMirrorMemory(
          capMemoryRef.current,
          poseRef.current,
          wallGridL,
          wallGridR,
          bp.paso_actual,
          gap.estructuraEscalable,
          {
            floorDarkness: totalShadowDark,
            cabe: gap.cabe,
            inShadowNow: dorsal.inShadow,
          }
        );

        prevGridLRef.current = wallGridL;
        prevGridRRef.current = wallGridR;

        const nextCapContext: CapacitiveNavContext = {
          cargaFlancoIzq: capRes.cargaFlancoIzq,
          cargaFlancoDer: capRes.cargaFlancoDer,
          cargaFrontalC: capRes.cargaFrontalC,
          bordeLateralGuiando: capRes.bordeLateralGuiando,
        };
        capContextRef.current = nextCapContext;
        setCapContext(nextCapContext);
        setCWindowL(capRes.cWindowL);
        setCWindowR(capRes.cWindowR);
        setBaseMinima45(capRes.baseMinima45);

        // Residuo anti-estasis 1/9: si el paso siguiente cae en mod 9 == 0 sin gradiente olfativo activo,
        // inyectar pulso mínimo (1 bit) hacia el flanco con menor carga capacitiva C
        let pulseOlfL = olf.olfIzqBits;
        let pulseOlfR = olf.olfDerBits;
        const canPulse19 =
          bp.motor_activo &&
          snapshotRef.current.estomago_masa > 0 &&
          !(bp.hambre_gate === 0 && bp.sed_gate === 0 && insideBurrowVis) &&
          (bp.paso_actual + 1) % 9 === 0 &&
          pulseOlfL === 0 &&
          pulseOlfR === 0 &&
          (!odorGuidanceActiveRef.current || Math.abs(poseRef.current.speed) < 0.35);
        if (canPulse19) {
          if (capRes.cargaFlancoIzq <= capRes.cargaFlancoDer) {
            pulseOlfL = 1;
          } else {
            pulseOlfR = 1;
          }
        }

        // Acoplamiento diferencial de las 2 antenas (Izq → C3, Der → C6, acotado <= 3 bits < 54)
        // más tigmotaxis de patas (I1..I3 → C6, D1..D3 → C3) sin disparar F6 >= 54.
        const tac = tactileRef.current;
        const antennaCapIzq =
          tac.antennaLeftBit === 1 && tac.antennaRightBit === 0
            ? tac.antennaLeftC3Bits
            : tac.legRightHit === 1 && tac.legLeftHit === 0
              ? 1
              : 0;
        const antennaCapDer =
          tac.antennaRightBit === 1 && tac.antennaLeftBit === 0
            ? tac.antennaRightC6Bits
            : tac.legLeftHit === 1 && tac.legRightHit === 0
              ? 1
              : 0;

        commitBrainStep(
          capRes.bitsNoveltyL,
          capRes.bitsNoveltyR,
          capRes.maskNoveltyL,
          capRes.maskNoveltyR,
          vision,
          tactoBits,
          gap.brechaBits,
          Math.max(capRes.capBitsIzq, antennaCapIzq),
          Math.max(capRes.capBitsDer, antennaCapDer),
          pulseOlfL,
          pulseOlfR,
          totalShadowDark,
          gap.cabe,
          gap.maxFreeBins
        );
        return;
      }

      capContextRef.current = null;
      setCapContext(null);

      const cLeft =
        capacitiveMode === 'CUADRO_ANTERIOR_T1'
          ? prevGridLRef.current
          : new Array(DUAL_CELDAS_BASE).fill(0);
      const cRight =
        capacitiveMode === 'CUADRO_ANTERIOR_T1'
          ? prevGridRRef.current
          : new Array(DUAL_CELDAS_BASE).fill(0);

      const evL = evaluarGrillaDual(wallGridL, cLeft, ficha, bp.paso_actual);
      const evR = evaluarGrillaDual(wallGridR, cRight, ficha, bp.paso_actual);

      prevGridLRef.current = wallGridL;
      prevGridRRef.current = wallGridR;

      setCWindowL(cLeft);
      setCWindowR(cRight);
      setBaseMinima45((bp.paso_actual & 1) === 0 ? 4 : 5);

      const perspGap = evaluarBrechaYAutopercepcion(
        evL.mascaraDelta,
        evR.mascaraDelta,
        bodyBitColsRef.current,
        totalShadowDark
      );
      const gap = mergeOrthographicSelfPerception(perspGap, orthoVis);
      gapInfoRef.current = gap;
      setGapInfo(gap);

      commitBrainStep(
        evL.bitsActivos,
        evR.bitsActivos,
        evL.mascaraDelta,
        evR.mascaraDelta,
        vision,
        tactoBits,
        gap.brechaBits,
        0,
        0,
        olf.olfIzqBits,
        olf.olfDerBits,
        totalShadowDark,
        gap.cabe,
        gap.maxFreeBins
      );
    },
    [capacitiveMode, commitBrainStep, ficha, obstacles, toleranciaHamming]
  );

  const resetSimulationForPreset = useCallback(
    (targetPreset: ObstaclePresetId, seedOverride?: number) => {
      const seedToUse = seedOverride ?? shapesSeed;
      const bp = luctBrainOpen({
        pesoPorBit: ficha.pesoPorBit,
        f7Mode: ficha.f7Mode,
      });
      luctBrainSetCausal(bp, motorActivo);
      brainRef.current = bp;
      const nextObstacles = getObstaclePreset(targetPreset, seedToUse);
      setObstacles(nextObstacles);
      foodsRef.current = getFoodPreset(targetPreset, seedToUse);
      waterBowlsRef.current = getWaterBowlPreset(targetPreset, seedToUse);
      const nextBurrow = getBurrowPreset(targetPreset, nextObstacles);
      burrowRef.current = nextBurrow;
      setBurrowState(nextBurrow);
      setResourceCoords({
        foodX: foodsRef.current[0]?.x ?? 0,
        foodY: foodsRef.current[0]?.y ?? 0,
        foodZ: foodsRef.current[0]?.z ?? 0,
        waterX: waterBowlsRef.current[0]?.x ?? 0,
        waterZ: waterBowlsRef.current[0]?.z ?? 0,
      });
      const initPose = createInitialBeetlePose();
      if (odorGridRef.current) {
        resetOdorGridState(odorGridRef.current, nextObstacles);
        stepOdorGridAndFoods(
          odorGridRef.current,
          foodsRef.current,
          0.05,
          initPose,
          nextObstacles,
          waterBowlsRef.current
        );
      }
      resetSixLegsBridgeState(legsBridgeRef.current);
      resetFlightElytraState(flightRef.current, true);
      resetWindTurbulenceState(windRef.current, true);
      setWingsCutOff(false);
      setFlightState({ ...flightRef.current });
      setWindTelemetry({ ...windRef.current });
      latestValveGateRef.current = 1;
      resetFoodGepSyncState(foodSyncRef.current);
      resetHeadConditionSolverState(headSolverRef.current);
      setHeadSolverState({
        ...headSolverRef.current,
        sectors: [...headSolverRef.current.sectors],
      });

      poseRef.current = initPose;
      trailRef.current = [{ x: initPose.x, z: initPose.z }];
      resetCapacitiveMemoryState(capMemoryRef.current, initPose.yaw);
      capContextRef.current = null;
      depthTensionRef.current = null;
      shadowTriRef.current = null;
      caveRef.current = null;
      resetPathRing12State(pathRing12Ref.current);
      resetCaveEntryScototaxisState(caveEntryRef.current);
      pulseRegRef.current = null;
      pacemakerRef.current = null;
      priorityWaypointRef.current = createEmptyPriorityWaypointState();
      resetPerceptionFocusLatchState(perceptionFocusLatchRef.current);
      fallingObjectsRef.current = [];
      setDroppedCount(0);
      stridePulsesAccumRef.current = { food: 0, water: 0 };
      resetBasalClockState(basalClockRef.current, metabolicMultiplier);
      odorGuidanceActiveRef.current = false;
      odorSteerBiasRef.current = 0;
      foco3DRef.current = null;
      firmaCruzadaRef.current = null;
      setFoco3DState(null);
      setFirmaCruzadaState(null);
      setShadowTriState(null);
      setCaveState(null);
      setPathRing12State({
        ...pathRing12Ref.current,
        sectors: [...pathRing12Ref.current.sectors],
      });
      setCaveEntryState({ ...caveEntryRef.current });
      setPulseRegState(null);
      setPacemakerState(null);
      setPriorityWaypointState(createEmptyPriorityWaypointState());
      setPerceptionFocusLatchState(createPerceptionFocusLatchState());
      setBasalClockState({ ...basalClockRef.current });
      prevGridLRef.current = new Array(DUAL_CELDAS_BASE).fill(0);
      prevGridRRef.current = new Array(DUAL_CELDAS_BASE).fill(0);
      wasCollidingRef.current = false;
      wasTouchingRef.current = false;
      gapInfoRef.current = null;

      const initSnap = luctBrainReadOutput(bp);
      snapshotRef.current = initSnap;
      setSnapshot(initSnap);
      setValveState(
        computeBeetleStructuralValve({
          snapshot: initSnap,
          pasoActual: 0,
          capContext: null,
          shadeInShadow: false,
        })
      );
      setFoodSyncState({ ...foodSyncRef.current });
      setActiveFoodGep(null);
      setLegsState({
        ...legsBridgeRef.current,
        legs: [...legsBridgeRef.current.legs],
        mutedLegs: [...legsBridgeRef.current.mutedLegs],
      });
      setOlfReading(null);
      setOdorEye(null);
      const d0 = computeDorsalShadowSensor(initPose, nextObstacles);
      setDorsalShadow({ inShadow: d0.inShadow, dorsalLux: d0.dorsalLux });
      setCollisionFlash(false);
      setHitLabel(null);
      setIsTouching(false);
      setGapInfo(null);
      setCapContext(null);
      setCWindowL(Array.from({ length: DUAL_CELDAS_BASE }, (_, i) => (i % 2 === 0 ? 4 : 5)));
      setCWindowR(Array.from({ length: DUAL_CELDAS_BASE }, (_, i) => (i % 2 === 0 ? 4 : 5)));
      setBaseMinima45(4);
      setPasosTotales(0);
      setChoquesOn(0);
      setChoquesOff(0);
      waveHistoryRef.current = [];
      lastUiFlushMsRef.current = 0;
      liveCanvasRef.current = {
        leftEye: null,
        rightEye: null,
        odorEye: null,
        leftMaskDelta: new Array(DUAL_CELDAS_BASE).fill(0),
        rightMaskDelta: new Array(DUAL_CELDAS_BASE).fill(0),
        snapshot: initSnap,
        history: [],
      };
      setCanvasVersion((v) => (v + 1) & 0xfffffff);
      setTraza([]);
      setBitsL(0);
      setBitsR(0);
    },
    [ficha.f7Mode, ficha.pesoPorBit, motorActivo, shapesSeed]
  );

  const handleResetAll = useCallback(() => {
    resetSimulationForPreset(presetId, shapesSeed);
  }, [presetId, resetSimulationForPreset, shapesSeed]);

  const handleShuffleShapesSeed = useCallback(() => {
    const nextSeed = shapesSeed + 1;
    setShapesSeed(nextSeed);
    setPresetId('formas_desordenadas');
    resetSimulationForPreset('formas_desordenadas', nextSeed);
  }, [resetSimulationForPreset, shapesSeed]);

  const handleFloorAddObstacle = useCallback((wx: number, wz: number) => {
    const cx = Number(Math.max(-4.35, Math.min(4.35, wx)).toFixed(2));
    const cz = Number(Math.max(-4.35, Math.min(4.35, wz)).toFixed(2));
    if (Math.hypot(cx - poseRef.current.x, cz - poseRef.current.z) < 0.85) return;
    const hitsFood = foodsRef.current.some(
      (f) => f.active && Math.abs(cx - f.x) < 0.95 && Math.abs(cz - f.z) < 0.95
    );
    const hitsWater = waterBowlsRef.current.some(
      (w) => w.active && Math.abs(cx - w.x) < 0.95 && Math.abs(cz - w.z) < 0.95
    );
    const hitsBurrow =
      Math.hypot(cx - burrowRef.current.x, cz - burrowRef.current.z) < 1.15;
    if (hitsFood || hitsWater || hitsBurrow) return;
    setObstacles((prev) => {
      const next: Obstacle3D[] = [
        ...prev,
        {
          id: `custom_${Date.now()}_${prev.length}`,
          shape: prev.length % 2 === 0 ? 'box' : 'cylinder',
          x: cx,
          z: cz,
          radius: 0.48,
          width: 0.96,
          depth: 0.96,
          height: 1.55,
          elevationY: 0,
          colorHex: '#1E293B',
          accentHex: '#38BDF8',
          label: `Bloque Manual #${prev.length + 1}`,
        },
      ];
      if (odorGridRef.current) {
        rebuildOdorObstacleMask(odorGridRef.current.blocked, next);
      }
      return next;
    });
  }, []);

  const handleRemoveObstacleById = useCallback((obsId: string) => {
    setObstacles((prev) => {
      const next = prev.filter((o) => o.id !== obsId);
      if (odorGridRef.current) {
        rebuildOdorObstacleMask(odorGridRef.current.blocked, next);
      }
      setDroppedCount(next.filter((o) => o.id.startsWith('drop_')).length);
      return next;
    });
  }, []);

  const handleDropRandomObjects = useCallback(() => {
    const existingDropped = obstacles.filter((o) => o.id.startsWith('drop_')).length;
    if (existingDropped >= 25) return;
    const nextDropSeed = dropSeedRef.current;
    dropSeedRef.current += 1;
    const burrowGuard: Obstacle3D = {
      id: 'burrow_guard',
      shape: 'cylinder',
      x: burrowRef.current.x,
      z: burrowRef.current.z,
      radius: 1.15,
      width: 2.3,
      depth: 2.3,
      height: 1.0,
      colorHex: '#000000',
      accentHex: '#000000',
      label: 'Guardia Madriguera',
    };
    const activeBatch = spawnRandomDroppedObjects({
      seed: nextDropSeed,
      existingObstacles: [
        ...obstacles,
        burrowGuard,
        ...fallingObjectsRef.current.map((f) => ({
          ...f.obstacle,
          elevationY: f.targetBaseY,
        })),
      ],
      pose: poseRef.current,
      foods: foodsRef.current,
      waterBowls: waterBowlsRef.current,
    });
    fallingObjectsRef.current = [...fallingObjectsRef.current, ...activeBatch];
  }, [obstacles]);

  const handleClearDroppedObjects = useCallback(() => {
    fallingObjectsRef.current = [];
    setObstacles((prev) => {
      const next = prev.filter((o) => !o.id.startsWith('drop_'));
      if (odorGridRef.current) {
        rebuildOdorObstacleMask(odorGridRef.current.blocked, next);
      }
      setDroppedCount(0);
      return next;
    });
  }, []);

  const handleRelocateResourceAtPoint = useCallback(
    (kind: 'COMIDA' | 'AGUA', wx: number, wy: number, wz: number) => {
      const cx = Number(Math.max(-4.6, Math.min(4.6, wx)).toFixed(2));
      const cz = Number(Math.max(-4.6, Math.min(4.6, wz)).toFixed(2));
      const cy = Number(Math.max(0, Math.min(1.4, wy)).toFixed(2));
      if (kind === 'COMIDA') {
        const food = foodsRef.current[0];
        if (food) {
          food.x = cx;
          food.y = cy;
          food.z = cz;
          food.active = true;
          food.respawnSec = 0;
          if (food.gep.activeBits <= 0) {
            resetFoodGep5x3(food.gep);
            food.internalEnergy = food.maxEnergy;
          }
          setResourceCoords((prev) => ({ ...prev, foodX: cx, foodY: cy, foodZ: cz }));
        }
      } else {
        const bowl = waterBowlsRef.current[0];
        if (bowl) {
          bowl.x = cx;
          bowl.z = cz;
          bowl.active = true;
          setResourceCoords((prev) => ({ ...prev, waterX: cx, waterZ: cz }));
        }
      }
      if (odorGridRef.current) {
        stepOdorGridAndFoods(
          odorGridRef.current,
          foodsRef.current,
          0,
          poseRef.current,
          obstacles,
          waterBowlsRef.current
        );
      }
    },
    [obstacles]
  );

  const handleChangePlacementMode = useCallback((mode: 'NINGUNO' | 'COMIDA' | 'AGUA') => {
    setPlacementMode(mode);
    if (mode !== 'NINGUNO') {
      setBlockEditorEnabled(false);
    }
  }, []);

  const handleCycleCameraMode = useCallback(() => {
    const order: CameraViewMode[] = ['chase', 'orbit_beetle', 'spectator', 'topdown', 'fpv'];
    setCameraMode((prev) => {
      const idx = order.indexOf(prev);
      return order[(idx + 1) % order.length];
    });
  }, []);

  const handleSyncFicha = () => {
    const fresh = loadFichaPuenteCV3();
    setFicha(fresh);
    setToleranciaHamming(fresh.toleranciaHamming);
    const bp = luctBrainOpen({
      pesoPorBit: fresh.pesoPorBit,
      f7Mode: fresh.f7Mode,
    });
    luctBrainSetCausal(bp, motorActivo);
    brainRef.current = bp;
    foodsRef.current = getFoodPreset(presetId, shapesSeed);
    waterBowlsRef.current = getWaterBowlPreset(presetId, shapesSeed);
    setResourceCoords({
      foodX: foodsRef.current[0]?.x ?? 0,
      foodY: foodsRef.current[0]?.y ?? 0,
      foodZ: foodsRef.current[0]?.z ?? 0,
      waterX: waterBowlsRef.current[0]?.x ?? 0,
      waterZ: waterBowlsRef.current[0]?.z ?? 0,
    });
    if (odorGridRef.current) {
      resetOdorGridState(odorGridRef.current, obstacles);
      stepOdorGridAndFoods(
        odorGridRef.current,
        foodsRef.current,
        0.05,
        poseRef.current,
        obstacles,
        waterBowlsRef.current
      );
    }
    resetSixLegsBridgeState(legsBridgeRef.current);
    resetFlightElytraState(flightRef.current, true);
    resetWindTurbulenceState(windRef.current, true);
    setWingsCutOff(false);
    setFlightState({ ...flightRef.current });
    setWindTelemetry({ ...windRef.current });
    latestValveGateRef.current = 1;
    resetFoodGepSyncState(foodSyncRef.current);
    resetHeadConditionSolverState(headSolverRef.current);
    setHeadSolverState({
      ...headSolverRef.current,
      sectors: [...headSolverRef.current.sectors],
    });
    resetCapacitiveMemoryState(capMemoryRef.current, poseRef.current.yaw);
    capContextRef.current = null;
    depthTensionRef.current = null;
    shadowTriRef.current = null;
    caveRef.current = null;
    resetPathRing12State(pathRing12Ref.current);
    resetCaveEntryScototaxisState(caveEntryRef.current);
    pulseRegRef.current = null;
    odorGuidanceActiveRef.current = false;
    odorSteerBiasRef.current = 0;
    foco3DRef.current = null;
    firmaCruzadaRef.current = null;
    setFoco3DState(null);
    setFirmaCruzadaState(null);
    setShadowTriState(null);
    setCaveState(null);
    setPathRing12State({
      ...pathRing12Ref.current,
      sectors: [...pathRing12Ref.current.sectors],
    });
    setCaveEntryState({ ...caveEntryRef.current });
    setPulseRegState(null);
    const initSnap = luctBrainReadOutput(bp);
    snapshotRef.current = initSnap;
    setSnapshot(initSnap);
    setValveState(
      computeBeetleStructuralValve({
        snapshot: initSnap,
        pasoActual: 0,
        capContext: null,
        shadeInShadow: false,
      })
    );
    setFoodSyncState({ ...foodSyncRef.current });
    setActiveFoodGep(null);
    setLegsState({
      ...legsBridgeRef.current,
      legs: [...legsBridgeRef.current.legs],
      mutedLegs: [...legsBridgeRef.current.mutedLegs],
    });
    setOlfReading(null);
    setOdorEye(null);
    setCapContext(null);
    setPasosTotales(0);
    setChoquesOn(0);
    setChoquesOff(0);
    waveHistoryRef.current = [];
    lastUiFlushMsRef.current = 0;
    liveCanvasRef.current = {
      ...liveCanvasRef.current,
      snapshot: initSnap,
      history: [],
    };
    setCanvasVersion((v) => (v + 1) & 0xfffffff);
    setTraza([]);
  };

  const handleToggleMotor = useCallback(() => {
    const bp = brainRef.current;
    if (!bp) return;
    const next = !motorActivo;
    luctBrainSetCausal(bp, next);
    setMotorActivo(next);
    const snap = luctBrainReadOutput(bp);
    snapshotRef.current = snap;
    liveCanvasRef.current = { ...liveCanvasRef.current, snapshot: snap };
    setCanvasVersion((v) => (v + 1) & 0xfffffff);
    setSnapshot(snap);
  }, [motorActivo]);

  const handleToggleLegMute = useCallback((legIdx: number) => {
    const st = legsBridgeRef.current;
    st.mutedLegs[legIdx] = !st.mutedLegs[legIdx];
    const bp = brainRef.current;
    stepSixLegsChipBridge(st, {
      motorActivo: bp?.motor_activo ?? true,
      c3Flow: snapshotRef.current.c3,
      c6Flow: snapshotRef.current.c6,
      speedMps: poseRef.current.speed,
      yawRate: poseRef.current.yawRate,
      isTouching: poseRef.current.isTouchingWallOrObs,
      hambreGate: bp?.hambre_gate ?? 0,
    });
    setLegsState({
      ...st,
      legs: [...st.legs],
      mutedLegs: [...st.mutedLegs],
    });
  }, []);

  const handleToggleDuctMute = useCallback((duct: 'C3' | 'C6') => {
    const st = legsBridgeRef.current;
    if (duct === 'C3') st.muteDuctC3 = !st.muteDuctC3;
    else st.muteDuctC6 = !st.muteDuctC6;
    const bp = brainRef.current;
    stepSixLegsChipBridge(st, {
      motorActivo: bp?.motor_activo ?? true,
      c3Flow: snapshotRef.current.c3,
      c6Flow: snapshotRef.current.c6,
      speedMps: poseRef.current.speed,
      yawRate: poseRef.current.yawRate,
      isTouching: poseRef.current.isTouchingWallOrObs,
      hambreGate: bp?.hambre_gate ?? 0,
    });
    setLegsState({
      ...st,
      legs: [...st.legs],
      mutedLegs: [...st.mutedLegs],
    });
  }, []);

  const handleForceHungerSpend = useCallback(() => {
    const bp = brainRef.current;
    if (!bp) return;
    const spend = Math.max(30, snapshotRef.current.estomago_masa - 36);
    luctBrainForceHungerSpend(bp, spend);
    const snap = luctBrainReadOutput(bp);
    snapshotRef.current = snap;
    if (snap.hambre_gate === 1 && snap.estomago_masa > 0 && bp.motor_activo) {
      foodSyncRef.current.flowMaskMotor = 1;
      foodSyncRef.current.lastEventLabel = 'EXPLORA_CON_HAMBRE';
    }
    liveCanvasRef.current = { ...liveCanvasRef.current, snapshot: snap };
    setCanvasVersion((v) => (v + 1) & 0xfffffff);
    setSnapshot(snap);
    setFoodSyncState({ ...foodSyncRef.current });
  }, []);

  const handleForceThirstSpend = useCallback(() => {
    const bp = brainRef.current;
    if (!bp) return;
    const spend = Math.max(30, snapshotRef.current.agua_masa - 36);
    luctBrainForceThirstSpend(bp, spend);
    const snap = luctBrainReadOutput(bp);
    snapshotRef.current = snap;
    if (snap.sed_gate === 1 && snap.estomago_masa > 0 && bp.motor_activo) {
      foodSyncRef.current.flowMaskMotor = 1;
      foodSyncRef.current.lastEventLabel = 'BUSCA_POCILLO_AGUA';
    }
    liveCanvasRef.current = { ...liveCanvasRef.current, snapshot: snap };
    setCanvasVersion((v) => (v + 1) & 0xfffffff);
    setSnapshot(snap);
    setFoodSyncState({ ...foodSyncRef.current });
  }, []);

  const handleReanimate = useCallback(() => {
    const bp = brainRef.current;
    if (!bp) return;
    const moved = luctBrainReanimateFromReserve(bp, ESTOMAGO_REANIMAR_MASA);
    if (moved <= 0) return;
    const snap = luctBrainReadOutput(bp);
    snapshotRef.current = snap;
    if (bp.motor_activo && snap.estomago_masa > 0) {
      foodSyncRef.current.flowMaskMotor = 1;
      foodSyncRef.current.lastEventLabel =
        snap.hambre_gate === 1 ? 'REANIMADO_CON_HAMBRE' : 'REANIMADO_MARCHA';
    }
    liveCanvasRef.current = { ...liveCanvasRef.current, snapshot: snap };
    setCanvasVersion((v) => (v + 1) & 0xfffffff);
    setSnapshot(snap);
    setFoodSyncState({ ...foodSyncRef.current });
  }, []);

  const handleChangeRoomLightMode = useCallback((mode: RoomLightMode) => {
    const rl = roomLightRef.current;
    rl.mode = mode;
    rl.spotActive = mode === 'FOCO_BARRIDO';
    if (mode === 'FIJA') {
      rl.azimuthDeg = 40.9;
      rl.elevationDeg = 50.0;
      rl.x = 4.5;
      rl.y = 8.2;
      rl.z = 5.2;
    } else {
      syncRoomLightPosition(rl);
    }
    setRoomLightMode(mode);
    setManualAzimuth(Math.round(rl.azimuthDeg));
    setManualElevation(Math.round(rl.elevationDeg));
  }, []);

  const handleManualLightSliders = useCallback((az: number, el: number) => {
    const rl = roomLightRef.current;
    rl.mode = 'MANUAL';
    rl.spotActive = false;
    rl.azimuthDeg = az;
    rl.elevationDeg = el;
    syncRoomLightPosition(rl);
    setRoomLightMode('MANUAL');
    setManualAzimuth(az);
    setManualElevation(el);
  }, []);

  const handleExposeBeetleRefuge = useCallback(() => {
    const rl = roomLightRef.current;
    rl.mode = 'MANUAL';
    aimLightToExposePose(rl, poseRef.current, obstacles);
    const dorsalNow = computeDorsalShadowSensor(poseRef.current, obstacles, rl);
    setRoomLightMode('MANUAL');
    setManualAzimuth(Math.round(rl.azimuthDeg));
    setManualElevation(Math.round(rl.elevationDeg));
    setDorsalShadow({ inShadow: dorsalNow.inShadow, dorsalLux: dorsalNow.dorsalLux });
  }, [obstacles]);

  const handleChangeFlightMode = useCallback((mode: FlightControlMode) => {
    flightRef.current.mode = mode;
    if (mode === 'VUELO') {
      flightRef.current.wingsCutOff = false;
      setWingsCutOff(false);
    } else if (mode === 'TIERRA') {
      flightRef.current.autoFlightHoldSec = 0;
    }
    setFlightMode(mode);
    setFlightState({ ...flightRef.current });
  }, []);

  const handleToggleWingsCutOff = useCallback(() => {
    const next = !flightRef.current.wingsCutOff;
    flightRef.current.wingsCutOff = next;
    setWingsCutOff(next);
    setFlightState({ ...flightRef.current });
  }, []);

  const handleChangeAirLegsMode = useCallback((mode: AirLegsMode) => {
    flightRef.current.airLegsMode = mode;
    setAirLegsMode(mode);
    setFlightState({ ...flightRef.current });
  }, []);

  const handleToggleCampo15Flight = useCallback(() => {
    const next = !flightRef.current.campo15Enabled;
    flightRef.current.campo15Enabled = next;
    setCampo15FlightOn(next);
    setFlightState({ ...flightRef.current });
  }, []);

  const handleChangeWindMode = useCallback((mode: WindTurbulenceMode) => {
    windRef.current.mode = mode;
    if (mode === 'CALMA') {
      resetWindTurbulenceState(windRef.current, false);
    }
    setWindMode(mode);
    setWindTelemetry({ ...windRef.current });
  }, []);

  const handleInjectWindGust = useCallback((kind: ManualGustKind) => {
    injectManualWindGust(windRef.current, kind);
    setWindTelemetry({ ...windRef.current });
  }, []);

  const dualManualL = useMemo(
    () => evaluarGrillaDual(ojoIzqManualL, ojoIzqManualC, ficha, pasosTotales),
    [ficha, ojoIzqManualC, ojoIzqManualL, pasosTotales]
  );
  const dualManualR = useMemo(
    () => evaluarGrillaDual(ojoDerManualL, ojoDerManualC, ficha, pasosTotales),
    [ficha, ojoDerManualC, ojoDerManualL, pasosTotales]
  );

  const handleStepManual5x3 = () => {
    setIsRunning(false);
    const gap = evaluarBrechaYAutopercepcion(
      dualManualL.mascaraDelta,
      dualManualR.mascaraDelta,
      bodyBitColsRef.current,
      0
    );
    gapInfoRef.current = gap;
    setGapInfo(gap);
    const tactoBits = poseRef.current.isTouchingWallOrObs ? 9 : 0;
    commitBrainStep(
      dualManualL.bitsActivos,
      dualManualR.bitsActivos,
      dualManualL.mascaraDelta,
      dualManualR.mascaraDelta,
      null,
      tactoBits,
      gap.brechaBits,
      0,
      0,
      0,
      0,
      0,
      gap.cabe,
      gap.maxFreeBins
    );
    handlePhysicsStep(0.05);
  };

  const handleToggleCell = (
    target: 'izqL' | 'izqC' | 'derL' | 'derC',
    idx: number
  ) => {
    const flip = (arr: number[]) => arr.map((v, i) => (i === idx ? (v ? 0 : 1) : v));
    if (target === 'izqL') setOjoIzqManualL(flip);
    else if (target === 'izqC') setOjoIzqManualC(flip);
    else if (target === 'derL') setOjoDerManualL(flip);
    else setOjoDerManualC(flip);
  };

  const handleApplyCalibrationPreset = (bits: number) => {
    setOjoIzqManualL(buildGrid5x3WithBits(bits));
    setOjoIzqManualC(new Array(DUAL_CELDAS_BASE).fill(0));
    setOjoDerManualL(buildGrid5x3WithBits(bits));
    setOjoDerManualC(new Array(DUAL_CELDAS_BASE).fill(0));
  };

  const handleGuardarPatronAdn20 = () => {
    const hex = formatAdn20Hex(snapshot.adn20);
    const etiqueta =
      nuevaEtiquetaPatron.trim() || `Captura Paso ${pasosTotales} (${presetId})`;
    setPatronesAdn20((prev) => [
      {
        id: `pat_${Date.now()}`,
        etiqueta,
        adn20: snapshot.adn20,
        adn20_hex: hex,
        origen: `Paso ${pasosTotales}`,
      },
      ...prev,
    ]);
    setNuevaEtiquetaPatron('');
  };

  const handleExportAuditPackage = () => {
    const bp = brainRef.current;
    if (!bp) return;
    const jsonTrace = buildTrazaAuditJson(traza, bp);
    triggerDownload('traza_luct_ports.json', jsonTrace, 'application/json');
    window.setTimeout(() => {
      triggerDownload('test_luct_ports.c', testLuctPortsSourceC99, 'text/x-c');
    }, 180);
    setExportFeedback(
      `Exportados traza_luct_ports.json (${traza.length} pasos) y test_luct_ports.c`
    );
    window.setTimeout(() => setExportFeedback(null), 4000);
  };

  const cadenciaF6 = computeCadenciaF6(
    brainRef.current?.historial_f6 ?? [],
    ficha.ventanaCadencia
  );

  const hammingEvaluations = patronesAdn20.map((pat) => {
    const dist = hammingDistanceAdn20(snapshot.adn20, pat.adn20);
    return {
      ...pat,
      distancia: dist,
      coincide: dist <= toleranciaHamming,
    };
  });

  const bestHamming = hammingEvaluations.reduce(
    (best, cur) => (cur.distancia < best.distancia ? cur : best),
    hammingEvaluations[0]
  );

  const decoderRule = describeActiveDecoderRule(snapshot, motorActivo);
  const presetMeta = getObstaclePresetMeta(presetId);
  const allAuditPassed =
    auditResults.length === 6 && auditResults.every((r) => r.pass);

  return (
    <section className="space-y-4 text-slate-100">
      {/* Barra superior compacta de escenario 3D, cámaras y control de ejecución */}
      <div className="rounded-xl border border-slate-800 bg-[#0B0E17] px-4 py-3 space-y-2.5">
        <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <div className="flex items-center gap-1.5 text-xs font-mono text-cyan-300 font-semibold mr-1">
              <Box className="w-4 h-4" />
              <span>Contenedor 3D:</span>
            </div>
            {(
              [
                'plataforma_vuelo',
                'sala_mixta',
                'slalom_columnas',
                'laberinto_geometrico',
                'camara_sombra',
                'tuneles_estrechos',
                'escalada_estructuras',
                'formas_desordenadas',
              ] as const
            ).map((pid) => {
              const meta = getObstaclePresetMeta(pid);
              const active = presetId === pid;
              return (
                <button
                  key={pid}
                  type="button"
                  onClick={() => {
                    setPresetId(pid);
                    resetSimulationForPreset(pid, shapesSeed);
                  }}
                  className={`px-2 py-1 rounded-md border font-mono text-[11px] cursor-pointer transition-colors ${
                    active
                      ? 'bg-cyan-500/20 border-cyan-400 text-white font-semibold'
                      : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                  title={meta.descripcion}
                >
                  {meta.nombre}
                </button>
              );
            })}
            <button
              type="button"
              onClick={handleShuffleShapesSeed}
              className="px-2 py-1 rounded-md border border-emerald-500/50 bg-emerald-500/15 hover:bg-emerald-500/25 font-mono text-[11px] text-emerald-200 flex items-center gap-1 cursor-pointer"
              title="Generar nueva disposición aleatoria con semilla y puentes de sombra"
            >
              <Shuffle className="w-3 h-3" />
              <span>Desordenar (#{shapesSeed})</span>
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
            <button
              type="button"
              onClick={() => setIsRunning((prev) => !prev)}
              className={`px-3 py-1.5 rounded-lg font-semibold flex items-center gap-1.5 cursor-pointer transition-colors ${
                isRunning
                  ? 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                  : 'bg-cyan-400 hover:bg-cyan-300 text-slate-950'
              }`}
            >
              {isRunning ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              <span>{isRunning ? 'Pausar [Space]' : 'Reanudar [Space]'}</span>
            </button>

            <button
              type="button"
              onClick={handleStepManual5x3}
              className="px-2.5 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-slate-200 flex items-center gap-1 cursor-pointer"
              title="Ejecutar 1 tick con la Grilla Manual 5×3"
            >
              <StepForward className="w-3.5 h-3.5 text-cyan-300" />
              <span>1 Paso 5×3</span>
            </button>

            <button
              type="button"
              onClick={handleResetAll}
              className="px-2.5 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-slate-300 flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Reiniciar</span>
            </button>

            <button
              type="button"
              onClick={handleSyncFicha}
              className="px-2.5 py-1.5 rounded-lg bg-[#111827] hover:bg-slate-800 border border-slate-700 text-cyan-300 flex items-center gap-1 cursor-pointer"
              title="Sincronizar parámetros congelados en Pestaña 1 Configurar"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              <span>Ficha (×{ficha.pesoPorBit})</span>
            </button>
          </div>
        </div>

        {/* Selector de 5 vistas de cámara + editor de bloques en mapa */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 font-mono text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1 text-slate-400 mr-1">
              <Camera className="w-3.5 h-3.5 text-cyan-300" />
              <span>Vista [C]:</span>
            </span>
            {(
              ['chase', 'orbit_beetle', 'spectator', 'topdown', 'fpv'] as const
            ).map((mode) => (
              <button
                key={mode}
                type="button"
                onClick={() => setCameraMode(mode)}
                className={`px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                  cameraMode === mode
                    ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 font-bold'
                    : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {getCameraModeLabel(mode)}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              onClick={handleDropRandomObjects}
              className="px-2.5 py-0.5 rounded border border-fuchsia-500/60 bg-fuchsia-500/15 hover:bg-fuchsia-500/25 text-fuchsia-200 font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
              title="Deja caer 5 objetos aleatorios que se ordenan por gravedad en escalones pisables y un hueco de refugio"
            >
              <Box className="w-3.5 h-3.5" />
              <span>Soltar Objetos{droppedCount > 0 ? ` (${droppedCount})` : ''}</span>
            </button>
            {droppedCount > 0 && (
              <button
                type="button"
                onClick={handleClearDroppedObjects}
                className="px-2 py-0.5 rounded border border-slate-700 bg-[#111827] hover:border-rose-400/60 text-slate-300 hover:text-rose-200 cursor-pointer transition-colors"
                title="Retira los objetos caídos aleatorios sin reiniciar el escenario"
              >
                Limpiar Caídos
              </button>
            )}
            <button
              type="button"
              onClick={() => setBlockEditorEnabled((prev) => !prev)}
              className={`px-2.5 py-0.5 rounded border flex items-center gap-1.5 cursor-pointer transition-colors ${
                blockEditorEnabled
                  ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold'
                  : 'bg-[#111827] border-slate-700 text-slate-300 hover:border-amber-400/60'
              }`}
              title="Activar para agregar bloques en el piso o eliminar bloques existentes con un clic"
            >
              <Hammer className="w-3.5 h-3.5" />
              <span>Editor de Bloques: {blockEditorEnabled ? 'ON (Clic=Editar)' : 'OFF'}</span>
            </button>
          </div>
        </div>

        {/* Control de luz espacial móvil para obligar cambio de refugio por pérdida real de sombra */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 font-mono text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1 text-amber-300 mr-1">
              <Sun className="w-3.5 h-3.5" />
              <span>Luz Espacial:</span>
            </span>
            {(
              [
                ['ORBITA_SOLAR', 'Órbita Solar (40 s)'],
                ['FOCO_BARRIDO', 'Foco Barrido'],
                ['MANUAL', 'Manual'],
                ['FIJA', 'Fija'],
              ] as const
            ).map(([mId, label]) => (
              <button
                key={mId}
                type="button"
                onClick={() => handleChangeRoomLightMode(mId)}
                className={`px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                  roomLightMode === mId
                    ? 'bg-amber-400/25 border-amber-400 text-amber-200 font-bold'
                    : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}

            {roomLightMode === 'MANUAL' && (
              <div className="flex flex-wrap items-center gap-3 ml-2 text-[10.5px] text-slate-300 tabular-nums">
                <label className="flex items-center gap-1.5">
                  <span>Azimut {manualAzimuth}°</span>
                  <input
                    type="range"
                    min={0}
                    max={359}
                    value={manualAzimuth}
                    onChange={(e) =>
                      handleManualLightSliders(Number(e.target.value), manualElevation)
                    }
                    className="w-24 accent-amber-400 cursor-pointer"
                  />
                </label>
                <label className="flex items-center gap-1.5">
                  <span>Elevación {manualElevation}°</span>
                  <input
                    type="range"
                    min={12}
                    max={68}
                    value={manualElevation}
                    onChange={(e) =>
                      handleManualLightSliders(manualAzimuth, Number(e.target.value))
                    }
                    className="w-20 accent-amber-400 cursor-pointer"
                  />
                </label>
              </div>
            )}
          </div>

          <button
            type="button"
            onClick={handleExposeBeetleRefuge}
            className="px-2.5 py-0.5 rounded border border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-semibold flex items-center gap-1.5 cursor-pointer transition-colors"
            title="Orienta la luz directamente sobre la posición actual del escarabajo para quitarle la sombra"
          >
            <Crosshair className="w-3.5 h-3.5" />
            <span>Iluminar refugio actual</span>
          </button>
        </div>

        {/* Control de vuelo LUCT por muro inferior 180° (u = 2) + divisor de corriente ΔV y élitros 54+54 B */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 font-mono text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="flex items-center gap-1 text-sky-300 mr-1">
              <Wind className="w-3.5 h-3.5" />
              <span>Vuelo 180° (Élitros 54+54 B):</span>
            </span>
            {(
              [
                ['AUTO', 'Auto (Solo Necesidad + u=0)'],
                ['VUELO', 'Volar Ahora'],
                ['TIERRA', 'Solo Tierra'],
              ] as const
            ).map(([mId, label]) => (
              <button
                key={mId}
                type="button"
                onClick={() => handleChangeFlightMode(mId)}
                className={`px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                  flightMode === mId
                    ? 'bg-sky-500/25 border-sky-400 text-sky-200 font-bold'
                    : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}

            <button
              type="button"
              onClick={handleToggleWingsCutOff}
              className={`ml-1 px-2 py-0.5 rounded border cursor-pointer font-bold transition-colors ${
                wingsCutOff
                  ? 'bg-rose-500/25 border-rose-400 text-rose-200'
                  : 'bg-[#111827] border-slate-700 text-slate-300 hover:border-rose-400/70 hover:text-rose-200'
              }`}
              title="Apaga los dos élitros (0/0) en pleno vuelo para comprobar caída libre por gravedad real (53/54)"
            >
              {wingsCutOff ? 'Alas: APAGADAS (Caída)' : 'Apagar Alas (Caída)'}
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400">Patas en aire:</span>
            {(
              [
                ['RECOGIDAS', 'Recogidas (C3/C6 → Élitros)'],
                ['CADENCIA_SUAVE', 'Cadencia 35%'],
              ] as const
            ).map(([mId, label]) => (
              <button
                key={mId}
                type="button"
                onClick={() => handleChangeAirLegsMode(mId)}
                className={`px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                  airLegsMode === mId
                    ? 'bg-cyan-500/25 border-cyan-400 text-cyan-200 font-bold'
                    : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Control de Equilibrador Geométrico Campo 15 y Ráfagas/Turbulencia reales */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 font-mono text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-emerald-300 font-semibold mr-0.5">Equilibrador Campo 15:</span>
            <button
              type="button"
              onClick={handleToggleCampo15Flight}
              className={`px-2 py-0.5 rounded border cursor-pointer transition-colors font-bold ${
                campo15FlightOn
                  ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200'
                  : 'bg-rose-500/20 border-rose-400 text-rose-200'
              }`}
              title="Enciende o apaga el equilibrador geométrico Campo 15 (OFF = lazo abierto 36/36, salto 3/2 = 54, sin respuesta a ráfagas)"
            >
              {campo15FlightOn ? 'ON (Halterios ΔV + Swap Δ=0)' : 'OFF (Lazo Abierto CN)'}
            </button>

            <span className="text-slate-400 ml-2">Viento:</span>
            {(
              [
                ['CALMA', 'Calma'],
                ['TURBULENCIA', 'Turbulencia Continua'],
              ] as const
            ).map(([mId, label]) => (
              <button
                key={mId}
                type="button"
                onClick={() => handleChangeWindMode(mId)}
                className={`px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                  windMode === mId
                    ? mId === 'TURBULENCIA'
                      ? 'bg-amber-500/25 border-amber-400 text-amber-200 font-bold'
                      : 'bg-slate-700/60 border-slate-500 text-slate-100 font-bold'
                    : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-slate-400">Inyectar ráfaga:</span>
            {(
              [
                ['ARRIBA', 'Ráfaga ↑', 'border-sky-500/60 bg-sky-500/15 hover:bg-sky-500/25 text-sky-200'],
                ['ABAJO', 'Ráfaga ↓', 'border-rose-500/60 bg-rose-500/15 hover:bg-rose-500/25 text-rose-200'],
                ['LATERAL_IZQ', 'Lateral ←', 'border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200'],
                ['LATERAL_DER', 'Lateral →', 'border-amber-500/60 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200'],
              ] as const
            ).map(([kind, label, cls]) => (
              <button
                key={kind}
                type="button"
                onClick={() => handleInjectWindGust(kind)}
                className={`px-2 py-0.5 rounded border cursor-pointer font-semibold transition-colors ${cls}`}
                title="Inyecta una ráfaga física real (m/s² y par rad/s²) para auditar la respuesta del equilibrador Campo 15"
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Reubicación manual en vivo de Comida y Agua (sin reiniciar la escena, comprueba cero rutas fijas) */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-800/80 font-mono text-[11px]">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-emerald-300 font-semibold">Reubicar en vivo:</span>
            <button
              type="button"
              onClick={() =>
                handleChangePlacementMode(placementMode === 'COMIDA' ? 'NINGUNO' : 'COMIDA')
              }
              className={`px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                placementMode === 'COMIDA'
                  ? 'bg-emerald-500/25 border-emerald-400 text-emerald-200 font-bold'
                  : 'bg-[#111827] border-slate-800 text-slate-300 hover:border-emerald-500/60'
              }`}
              title="Activa clic directo sobre el piso o la plataforma aérea en el visor 3D para mover la comida"
            >
              Clic 3D: Comida {placementMode === 'COMIDA' ? 'ON' : ''}
            </button>
            <button
              type="button"
              onClick={() =>
                handleChangePlacementMode(placementMode === 'AGUA' ? 'NINGUNO' : 'AGUA')
              }
              className={`px-2 py-0.5 rounded border cursor-pointer transition-colors ${
                placementMode === 'AGUA'
                  ? 'bg-sky-500/25 border-sky-400 text-sky-200 font-bold'
                  : 'bg-[#111827] border-slate-800 text-slate-300 hover:border-sky-500/60'
              }`}
              title="Activa clic directo sobre el piso en el visor 3D para mover el pocillo de agua"
            >
              Clic 3D: Agua {placementMode === 'AGUA' ? 'ON' : ''}
            </button>
            <button
              type="button"
              onClick={() => handleRelocateResourceAtPoint('COMIDA', 0, 0.96, -0.85)}
              className="px-2 py-0.5 rounded border border-slate-700 bg-[#111827] text-slate-300 hover:border-cyan-400 hover:text-cyan-200 cursor-pointer"
            >
              Comida ↑ 0,96m
            </button>
            <button
              type="button"
              onClick={() => handleRelocateResourceAtPoint('COMIDA', -2.4, 0, 1.8)}
              className="px-2 py-0.5 rounded border border-slate-700 bg-[#111827] text-slate-300 hover:border-emerald-400 hover:text-emerald-200 cursor-pointer"
            >
              Comida Piso SO
            </button>
            <button
              type="button"
              onClick={() => handleRelocateResourceAtPoint('COMIDA', 2.4, 0, 1.6)}
              className="px-2 py-0.5 rounded border border-slate-700 bg-[#111827] text-slate-300 hover:border-emerald-400 hover:text-emerald-200 cursor-pointer"
            >
              Comida Piso SE
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[10px]">
            <div className="flex items-center gap-1 text-emerald-300">
              <span>Comida</span>
              <label className="flex items-center gap-0.5 text-slate-400">
                x
                <input
                  type="number"
                  step={0.3}
                  min={-4.5}
                  max={4.5}
                  value={resourceCoords.foodX}
                  onChange={(e) =>
                    handleRelocateResourceAtPoint(
                      'COMIDA',
                      Number(e.target.value) || 0,
                      resourceCoords.foodY,
                      resourceCoords.foodZ
                    )
                  }
                  className="w-12 px-1 py-0.5 rounded bg-[#070A12] border border-slate-700 text-emerald-200 text-center"
                />
              </label>
              <label className="flex items-center gap-0.5 text-slate-400">
                z
                <input
                  type="number"
                  step={0.3}
                  min={-4.5}
                  max={4.5}
                  value={resourceCoords.foodZ}
                  onChange={(e) =>
                    handleRelocateResourceAtPoint(
                      'COMIDA',
                      resourceCoords.foodX,
                      resourceCoords.foodY,
                      Number(e.target.value) || 0
                    )
                  }
                  className="w-12 px-1 py-0.5 rounded bg-[#070A12] border border-slate-700 text-emerald-200 text-center"
                />
              </label>
              <label className="flex items-center gap-0.5 text-slate-400">
                y
                <input
                  type="number"
                  step={0.24}
                  min={0}
                  max={1.2}
                  value={resourceCoords.foodY}
                  onChange={(e) =>
                    handleRelocateResourceAtPoint(
                      'COMIDA',
                      resourceCoords.foodX,
                      Number(e.target.value) || 0,
                      resourceCoords.foodZ
                    )
                  }
                  className="w-12 px-1 py-0.5 rounded bg-[#070A12] border border-slate-700 text-emerald-200 text-center"
                />
              </label>
            </div>

            <div className="flex items-center gap-1 text-sky-300">
              <span>Agua</span>
              <label className="flex items-center gap-0.5 text-slate-400">
                x
                <input
                  type="number"
                  step={0.3}
                  min={-4.5}
                  max={4.5}
                  value={resourceCoords.waterX}
                  onChange={(e) =>
                    handleRelocateResourceAtPoint(
                      'AGUA',
                      Number(e.target.value) || 0,
                      0,
                      resourceCoords.waterZ
                    )
                  }
                  className="w-12 px-1 py-0.5 rounded bg-[#070A12] border border-slate-700 text-sky-200 text-center"
                />
              </label>
              <label className="flex items-center gap-0.5 text-slate-400">
                z
                <input
                  type="number"
                  step={0.3}
                  min={-4.5}
                  max={4.5}
                  value={resourceCoords.waterZ}
                  onChange={(e) =>
                    handleRelocateResourceAtPoint(
                      'AGUA',
                      resourceCoords.waterX,
                      0,
                      Number(e.target.value) || 0
                    )
                  }
                  className="w-12 px-1 py-0.5 rounded bg-[#070A12] border border-slate-700 text-sky-200 text-center"
                />
              </label>
            </div>
          </div>
        </div>
      </div>

      {/* CHECKLIST DE MISIÓN SIEMPRE VISIBLE: HAMBRE · SED · MADRIGUERA · DESCANSO + RELOJ VISUAL */}
      <EscarabajoMissionChecklistBar
        snapshot={snapshot}
        motorActivo={motorActivo}
        isTouching={isTouching}
        inShadow={dorsalShadow.inShadow}
        dorsalLux={dorsalShadow.dorsalLux}
        hasRoofedRefuge={obstacles.some(
          (o) => (o.elevationY ?? 0) >= 0.24 || o.shape === 'triangular_cave'
        )}
        odorEye={odorEye}
        foodSync={foodSyncState}
        flightState={flightState}
        valve={valveState}
        caveState={caveState}
        caveEntry={caveEntryState}
        pathRing12={pathRing12State}
        shadowTri={shadowTriState}
        burrow={burrowState}
        insideBurrow={
          Math.hypot(burrowState.x - poseRef.current.x, burrowState.z - poseRef.current.z) <=
            burrowState.entryRadiusM && poseRef.current.y <= 0.16
        }
        perceptionFocusLatch={perceptionFocusLatchState}
        priorityWaypoint={priorityWaypointState}
        basalClock={basalClockState}
        metabolicMultiplier={metabolicMultiplier}
        onChangeMetabolicMultiplier={setMetabolicMultiplier}
        onForceHungerSpend={handleForceHungerSpend}
        onForceThirstSpend={handleForceThirstSpend}
        onExposeLight={handleExposeBeetleRefuge}
      />

      {/* CONSOLA DE CONTROL ROBÓTICO EN UNA SOLA PANTALLA: 38% MAPA CEREBRAL/SERVOS + 62% ENTORNO 3D */}
      <div className="grid grid-cols-1 lg:grid-cols-[minmax(390px,38%)_1fr] gap-3 items-stretch lg:h-[calc(100vh-205px)] lg:min-h-[640px] lg:max-h-[840px]">
        {/* PANEL IZQUIERDO (~38%): MAPA DORSAL EN VIVO, PULSOS VIAJEROS, PWM SERVOS Y CORTES CAUSALES */}
        <div className="lg:h-full lg:overflow-y-auto min-w-0">
          <EscarabajoDorsalServoPanel
            snapshot={snapshot}
            bitsL={bitsL}
            bitsR={bitsR}
            odorEye={odorEye}
            legsState={legsState}
            flightState={flightState}
            tactileState={tactileState}
            motorActivo={motorActivo}
            onToggleMotor={handleToggleMotor}
            onToggleLegMute={handleToggleLegMute}
            onToggleDuctMute={handleToggleDuctMute}
            onForceHungerSpend={handleForceHungerSpend}
            onForceThirstSpend={handleForceThirstSpend}
            onReanimate={handleReanimate}
          />
        </div>

        {/* PANEL DERECHO (~62%): ENTORNO 3D DEL ROBOT + MINI-MAPA ISOMÉTRICO */}
        <div className="lg:h-full flex flex-col min-w-0">
          <Escarabajo3DDotFlyViewport
            obstacles={obstacles}
            poseRef={poseRef}
            snapshotRef={snapshotRef}
            trailRef={trailRef}
            capMemoryRef={capMemoryRef}
            foodsRef={foodsRef}
            waterBowlsRef={waterBowlsRef}
            odorGridRef={odorGridRef}
            legsBridgeRef={legsBridgeRef}
            roomLightRef={roomLightRef}
            windRef={windRef}
            tactileRef={tactileRef}
            priorityWaypointRef={priorityWaypointRef}
            burrowRef={burrowRef}
            fallingObjectsRef={fallingObjectsRef}
            showOdorFloor={showOdorFloor}
            onToggleOdorFloor={() => setShowOdorFloor((prev) => !prev)}
            cameraMode={cameraMode}
            isRunning={isRunning}
            motorActivo={motorActivo}
            colisionesActivas={colisionesActivas}
            collisionFlash={collisionFlash}
            hitLabel={hitLabel}
            pasoActual={pasosTotales}
            pesoPorBit={ficha.pesoPorBit}
            deltaMasa={snapshot.delta_masa}
            bitsL={bitsL}
            bitsR={bitsR}
            activeLabel={presetMeta.nombre}
            dorsalLux={dorsalShadow.dorsalLux}
            inShadow={dorsalShadow.inShadow}
            bodyBitCols={bodyBitCols}
            blockEditorEnabled={blockEditorEnabled}
            onToggleBlockEditor={() => {
              setBlockEditorEnabled((prev) => {
                if (!prev) setPlacementMode('NINGUNO');
                return !prev;
              });
            }}
            placementMode={placementMode}
            onChangePlacementMode={handleChangePlacementMode}
            onRelocateResourceAtPoint={handleRelocateResourceAtPoint}
            onFloorAddObstacle={handleFloorAddObstacle}
            onRemoveObstacleById={handleRemoveObstacleById}
            onToggleCamera={handleCycleCameraMode}
            onTogglePause={() => setIsRunning((prev) => !prev)}
            onToggleCollisions={() => setColisionesActivas((prev) => !prev)}
            onResetPose={handleResetAll}
            onVisionStep={handleVisionStep}
            onPhysicsStep={handlePhysicsStep}
          />
        </div>
      </div>

      {/* FRANJA INFERIOR SIEMPRE VISIBLE: TELEMETRÍA COMPLETA, 3 RETINAS 5×3, FICHA HARDWARE C99 Y TABLA PIN-A-PIN */}
      <EscarabajoBottomRoboticsBand
        liveCanvasRef={liveCanvasRef}
        canvasVersion={canvasVersion}
        snapshot={snapshot}
        bitsL={bitsL}
        bitsR={bitsR}
        motorActivo={motorActivo}
        speedMps={poseRef.current.speed}
        elevationY={poseRef.current.y}
        rollDeg={Math.round(((poseRef.current.rollRad ?? 0) * 180) / Math.PI)}
        dorsalLux={dorsalShadow.dorsalLux}
        inShadow={dorsalShadow.inShadow}
        hammingBestLabel={bestHamming?.etiqueta ?? ''}
        hammingBestDist={bestHamming?.distancia ?? 0}
        legsState={legsState}
        flightState={flightState}
        windState={windTelemetry}
        odorEye={odorEye}
        caveState={caveState}
        pathRing12={pathRing12State}
        caveEntry={caveEntryState}
        pulseReg={pulseRegState}
        pacemakerState={pacemakerState}
        priorityWaypoint={priorityWaypointState}
        burrow={burrowState}
        perceptionFocusLatch={perceptionFocusLatchState}
        basalClock={basalClockState}
        gapInfo={gapInfo}
        tactileState={tactileState}
        capacitiveMode={capacitiveMode}
        onChangeCapacitiveMode={setCapacitiveMode}
        metabolicMultiplier={metabolicMultiplier}
        onChangeMetabolicMultiplier={setMetabolicMultiplier}
      />

      {/* PANEL PLEGABLE DE LABORATORIO, GRILLA MANUAL 5×3 Y AUDITORÍA C99 (OCULTO POR DEFECTO) */}
      <div className="rounded-xl border border-slate-800 bg-[#0A0E17] overflow-hidden">
        <button
          type="button"
          onClick={() => setShowLabDrawer((prev) => !prev)}
          className="w-full px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-900/60 cursor-pointer transition-colors font-mono text-xs"
        >
          <div className="flex items-center gap-2 text-slate-200 font-semibold">
            {showLabDrawer ? (
              <ChevronDown className="w-4 h-4 text-cyan-300" />
            ) : (
              <ChevronRight className="w-4 h-4 text-slate-500" />
            )}
            <span>Laboratorio y Auditoría C99 (Grilla Manual 5×3 · Calibración · Paridad C99)</span>
          </div>
          <div className="flex flex-wrap items-center gap-3 text-[11px] tabular-nums text-slate-400">
            <span className="text-emerald-300 font-bold">
              C99 {auditResults.filter((r) => r.pass).length}/{auditResults.length} · GEP{' '}
              {comidaGepAudit.filter((r) => r.pass).length}/{comidaGepAudit.length} · Válvula{' '}
              {structuralValveAudit.filter((r) => r.pass).length}/{structuralValveAudit.length} PASS
            </span>
            <span>Choques ON: {choquesOn}</span>
            <span>OFF: {choquesOff}</span>
          </div>
        </button>

        {showLabDrawer && (
          <div className="p-4 pt-3 border-t border-slate-800 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div className="flex flex-wrap items-center gap-1.5 font-mono text-xs">
            <button
              type="button"
              onClick={() => setBottomTab('manual_5x3')}
              className={`px-3 py-1.5 rounded-md border cursor-pointer ${
                bottomTab === 'manual_5x3'
                  ? 'bg-cyan-500/20 border-cyan-400 text-cyan-200 font-bold'
                  : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              Grilla 5×3 Manual &amp; ADN20
            </button>
            <button
              type="button"
              onClick={() => setBottomTab('calibracion_cn')}
              className={`px-3 py-1.5 rounded-md border cursor-pointer ${
                bottomTab === 'calibracion_cn'
                  ? 'bg-amber-500/20 border-amber-400 text-amber-200 font-bold'
                  : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              Calibración (4/4), CN1–CN4, GEP 20:21 (
              {comidaGepAudit.filter((r) => r.pass).length}/{comidaGepAudit.length}) &amp; Válvula T/S (
              {structuralValveAudit.filter((r) => r.pass).length}/{structuralValveAudit.length})
            </button>
            {MODO_AUDITORIA_VISIBLE && (
              <button
                type="button"
                onClick={() => setBottomTab('auditoria_c99')}
                className={`px-3 py-1.5 rounded-md border cursor-pointer ${
                  bottomTab === 'auditoria_c99'
                    ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                    : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-white'
                }`}
              >
                Paridad C99 ({auditResults.filter((r) => r.pass).length}/6 PASS)
              </button>
            )}
            <button
              type="button"
              onClick={() => setBottomTab('inspector_1188')}
              className={`px-3 py-1.5 rounded-md border cursor-pointer ${
                bottomTab === 'inspector_1188'
                  ? 'bg-indigo-500/20 border-indigo-400 text-indigo-200 font-bold'
                  : 'bg-[#111827] border-slate-800 text-slate-400 hover:text-white'
              }`}
            >
              Inspector Red 1.188 Celdas
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
            <span className="text-slate-400">
              Pasos: <strong className="text-white">{pasosTotales}</strong>
            </span>
            <span className="text-slate-400">
              Choques ON: <strong className="text-emerald-300">{choquesOn}</strong>
            </span>
            <span className="text-slate-400">
              Choques OFF: <strong className="text-rose-300">{choquesOff}</strong>
            </span>
            <span className="text-slate-400">
              Regla: <strong className="text-cyan-300">{decoderRule.titulo}</strong>
            </span>
          </div>
        </div>

        {bottomTab === 'manual_5x3' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Prueba directa 5×3 L⊕C */}
            <div className="lg:col-span-7 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-xs font-mono text-amber-300 font-semibold">
                  Inyección Manual 5×3 (L ⊕ C) → 1 Paso Determinista
                </div>
                <div className="flex items-center gap-1 font-mono text-[10px]">
                  {[0, 6, 9, 15].map((b) => (
                    <button
                      key={b}
                      type="button"
                      onClick={() => handleApplyCalibrationPreset(b)}
                      className="px-2 py-1 rounded bg-[#111827] hover:bg-slate-800 border border-slate-700 text-slate-200 cursor-pointer tabular-nums"
                    >
                      {b}b
                    </button>
                  ))}
                  <button
                    type="button"
                    onClick={handleStepManual5x3}
                    className="px-2.5 py-1 rounded bg-cyan-400 hover:bg-cyan-300 text-slate-950 font-bold cursor-pointer ml-1"
                  >
                    Inyectar 1 Paso
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 font-mono text-[10px] tabular-nums">
                {[
                  {
                    titulo: 'Ojo Izquierdo (5×3)',
                    L: ojoIzqManualL,
                    C: ojoIzqManualC,
                    ev: dualManualL,
                    keyL: 'izqL' as const,
                    keyC: 'izqC' as const,
                  },
                  {
                    titulo: 'Ojo Derecho (5×3)',
                    L: ojoDerManualL,
                    C: ojoDerManualC,
                    ev: dualManualR,
                    keyL: 'derL' as const,
                    keyC: 'derC' as const,
                  },
                ].map((ojo) => (
                  <div
                    key={ojo.titulo}
                    className="rounded-lg border border-slate-800 bg-[#070A12] p-2.5 space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{ojo.titulo}</span>
                      <span className="text-cyan-300">
                        {ojo.ev.bitsActivos}b × {ficha.pesoPorBit} ={' '}
                        <strong>{ojo.ev.cargaInyectable}</strong>
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <div className="text-[9px] text-slate-400 mb-1">Grilla L</div>
                        <div className="grid grid-cols-5 gap-1">
                          {ojo.L.map((val, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => handleToggleCell(ojo.keyL, i)}
                              className={`h-5 rounded border cursor-pointer ${
                                val
                                  ? 'bg-cyan-400 border-cyan-300 text-slate-950 font-bold'
                                  : 'bg-[#111827] border-slate-800 text-slate-600'
                              }`}
                            >
                              {val}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div>
                        <div className="text-[9px] text-slate-400 mb-1">Grilla C</div>
                        <div className="grid grid-cols-5 gap-1">
                          {ojo.C.map((val, i) => (
                            <button
                              key={i}
                              type="button"
                              onClick={() => handleToggleCell(ojo.keyC, i)}
                              className={`h-5 rounded border cursor-pointer ${
                                val
                                  ? 'bg-amber-400 border-amber-300 text-slate-950 font-bold'
                                  : 'bg-[#111827] border-slate-800 text-slate-600'
                              }`}
                            >
                              {val}
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Memoria Hamming ADN20 */}
            <div className="lg:col-span-5 space-y-2.5 font-mono text-[11px]">
              <div className="flex items-center justify-between">
                <span className="text-emerald-300 font-semibold">
                  Memoria Hamming ADN20 (en vivo: {formatAdn20Hex(snapshot.adn20)})
                </span>
                <div className="flex items-center gap-1 text-[10px]">
                  {([0, 1, 2] as const).map((tol) => (
                    <button
                      key={tol}
                      type="button"
                      onClick={() => setToleranciaHamming(tol)}
                      className={`px-2 py-0.5 rounded border cursor-pointer ${
                        toleranciaHamming === tol
                          ? 'bg-emerald-500/20 border-emerald-400 text-emerald-200 font-bold'
                          : 'bg-[#111827] border-slate-700 text-slate-400'
                      }`}
                    >
                      ≤{tol}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex gap-2">
                <input
                  type="text"
                  value={nuevaEtiquetaPatron}
                  onChange={(e) => setNuevaEtiquetaPatron(e.target.value)}
                  placeholder="Etiqueta para capturar firma ADN20..."
                  className="flex-1 bg-[#111827] border border-slate-700 rounded-md px-2.5 py-1.5 text-xs text-slate-200 placeholder:text-slate-500 focus:outline-none focus:border-cyan-400"
                />
                <button
                  type="button"
                  onClick={handleGuardarPatronAdn20}
                  className="px-2.5 py-1.5 rounded-md bg-[#111827] hover:bg-slate-800 border border-slate-700 text-xs text-cyan-300 flex items-center gap-1 cursor-pointer shrink-0"
                >
                  <BookmarkPlus className="w-3.5 h-3.5" />
                  <span>Guardar</span>
                </button>
              </div>

              <div className="space-y-1.5 text-[10px] tabular-nums">
                {hammingEvaluations.slice(0, 4).map((pat) => (
                  <div
                    key={pat.id}
                    className={`px-2.5 py-1.5 rounded border flex items-center justify-between gap-2 ${
                      pat.coincide
                        ? 'bg-emerald-950/35 border-emerald-500/50 text-emerald-200'
                        : 'bg-[#111827] border-slate-800 text-slate-400'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold">{pat.etiqueta}</div>
                      <div className="text-slate-500">{pat.adn20_hex}</div>
                    </div>
                    <span className="shrink-0 font-bold">dH={pat.distancia}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {bottomTab === 'calibracion_cn' && (
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
            <div className="xl:col-span-7 overflow-x-auto">
              <table className="w-full text-left text-xs font-mono tabular-nums border-collapse">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-1.5 pr-2">Caso</th>
                    <th className="py-1.5 pr-2">Bits</th>
                    <th className="py-1.5 pr-2">Carga (×6)</th>
                    <th className="py-1.5 pr-2">out_f6_c5</th>
                    <th className="py-1.5 pr-2">Ret. F5</th>
                    <th className="py-1.5 pr-2">Saldo F6</th>
                    <th className="py-1.5 text-right">Δ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {calibracionRows.map((row) => (
                    <tr key={row.caso}>
                      <td className="py-1.5 pr-2 text-slate-200">{row.caso}</td>
                      <td className="py-1.5 pr-2 text-cyan-300">{row.bits}</td>
                      <td className="py-1.5 pr-2 text-white">{row.cargaInyectada}</td>
                      <td className="py-1.5 pr-2 text-amber-300 font-bold">
                        {row.outF6C5}{' '}
                        <span className="text-slate-500">({row.outEsperado})</span>
                      </td>
                      <td className="py-1.5 pr-2 text-slate-300">{row.retornoF5}</td>
                      <td className="py-1.5 pr-2 text-slate-300">{row.saldoF6}</td>
                      <td className="py-1.5 text-right font-bold">
                        <span className={row.pass ? 'text-emerald-400' : 'text-rose-400'}>
                          {row.deltaMasa} · {row.pass ? 'PASS' : 'FAIL'}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="xl:col-span-5 space-y-2 font-mono text-[11px]">
              {controlesNegativos.map((cn) => (
                <div
                  key={cn.id}
                  className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-2 ${
                    cn.pass
                      ? 'border-emerald-500/35 bg-[#111827]'
                      : 'border-rose-500/50 bg-rose-950/30'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="font-bold text-white">
                      {cn.id} · {cn.titulo}
                    </div>
                    <div className="text-[10px] text-slate-400 truncate">
                      {cn.medido} · {cn.criterio}
                    </div>
                  </div>
                  <span
                    className={`font-bold shrink-0 ${
                      cn.pass ? 'text-emerald-400' : 'text-rose-400'
                    }`}
                  >
                    {cn.pass ? 'PASS' : 'FAIL'}
                  </span>
                </div>
              ))}
            </div>

            <div className="xl:col-span-12 pt-2 border-t border-slate-800 space-y-2">
              <div className="text-xs font-mono text-cyan-300 font-semibold">
                Matriz P1–P3 &amp; Controles CN1–CN3 — Comida GEP 5×3, Absorción 1 a 1 y Sincronía 20:21 (1:3)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-2 font-mono text-[10.5px]">
                {comidaGepAudit.map((row) => (
                  <div
                    key={row.id}
                    className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-2 ${
                      row.pass
                        ? 'border-emerald-500/35 bg-[#111827]'
                        : 'border-rose-500/50 bg-rose-950/30'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{row.titulo}</div>
                      <div className="text-[10px] text-slate-300 truncate">{row.medido}</div>
                      <div className="text-[9.5px] text-slate-500 truncate">{row.criterio}</div>
                    </div>
                    <span
                      className={`font-bold shrink-0 ${
                        row.pass ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {row.pass ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="xl:col-span-12 pt-2 border-t border-slate-800 space-y-2">
              <div className="text-xs font-mono text-emerald-300 font-semibold">
                Matriz P1–P4 &amp; Controles CN1–CN3 — Válvula Dual Tensión Estructural (63/64), Campo 15 y Pulso 53,5 + 1/9
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2 font-mono text-[10.5px]">
                {structuralValveAudit.map((row) => (
                  <div
                    key={row.id}
                    className={`rounded-lg border px-3 py-2 flex items-center justify-between gap-2 ${
                      row.pass
                        ? 'border-emerald-500/35 bg-[#111827]'
                        : 'border-rose-500/50 bg-rose-950/30'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="font-bold text-white truncate">{row.titulo}</div>
                      <div className="text-[10px] text-slate-300 truncate">{row.medido}</div>
                      <div className="text-[9.5px] text-slate-500 truncate">{row.criterio}</div>
                    </div>
                    <span
                      className={`font-bold shrink-0 ${
                        row.pass ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {row.pass ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {bottomTab === 'auditoria_c99' && MODO_AUDITORIA_VISIBLE && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-center gap-2 font-mono text-xs text-slate-300">
                <ShieldCheck className="w-4 h-4 text-emerald-400" />
                <span>
                  SHA-256 congelado: .h ({FROZEN_AUTOMATA_H_SHA256.slice(0, 12)}…) · .c (
                  {FROZEN_AUTOMATA_C_SHA256.slice(0, 12)}…)
                </span>
              </div>
              <button
                type="button"
                onClick={handleExportAuditPackage}
                className={`px-3.5 py-1.5 rounded-lg font-mono text-xs font-semibold flex items-center gap-2 cursor-pointer transition-colors ${
                  allAuditPassed
                    ? 'bg-emerald-400 hover:bg-emerald-300 text-slate-950'
                    : 'bg-amber-400 hover:bg-amber-300 text-slate-950'
                }`}
              >
                <Download className="w-4 h-4" />
                <span>Exportar Paquete de Auditoría</span>
              </button>
            </div>

            {exportFeedback && (
              <div className="rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-3 py-2 text-xs font-mono text-emerald-200">
                {exportFeedback}
              </div>
            )}

            <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-6 gap-2.5 font-mono text-[11px]">
              {auditResults.map((res) => (
                <div
                  key={res.id}
                  className={`rounded-lg border p-3 space-y-1.5 ${
                    res.pass
                      ? 'border-emerald-500/40 bg-[#111827]'
                      : 'border-rose-500/50 bg-rose-950/30'
                  }`}
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-bold text-white truncate">{res.id}</span>
                    <span
                      className={`px-1.5 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 shrink-0 ${
                        res.pass
                          ? 'bg-emerald-500/20 text-emerald-300'
                          : 'bg-rose-500/20 text-rose-300'
                      }`}
                    >
                      <CheckCircle2 className="w-3 h-3" />
                      {res.pass ? 'PASS' : 'FAIL'}
                    </span>
                  </div>
                  <div className="text-[10px] text-slate-300 leading-snug">{res.resumen}</div>
                  <div className="text-[10px] text-slate-400 break-all tabular-nums">
                    {res.evidencia}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
        {bottomTab === 'inspector_1188' && (
          <div className="max-w-3xl">
            <EscarabajoDotFlyLeftPanels
              liveCanvasRef={liveCanvasRef}
              canvasVersion={canvasVersion}
              leftEye={leftEye}
              rightEye={rightEye}
              bitsL={bitsL}
              bitsR={bitsR}
              pesoPorBit={ficha.pesoPorBit}
              capacitiveMode={capacitiveMode}
              onChangeCapacitiveMode={setCapacitiveMode}
              red={brainRef.current.red}
              snapshot={snapshot}
              cadenciaTasaPct={cadenciaF6.tasaPorcentaje}
              cadenciaBin={cadenciaF6.ultimoPatronBin}
              motorActivo={motorActivo}
              onToggleMotor={handleToggleMotor}
              hammingBestLabel={bestHamming?.etiqueta ?? ''}
              hammingBestDist={bestHamming?.distancia ?? 0}
              speedMps={poseRef.current.speed}
              gapInfo={gapInfo}
              isTouching={isTouching}
              cWindowL={cWindowL}
              cWindowR={cWindowR}
              capContext={capContext}
              baseMinima45={baseMinima45}
              elevationY={poseRef.current.y}
              legsState={legsState}
              onToggleLegMute={handleToggleLegMute}
              onToggleDuctMute={handleToggleDuctMute}
              onForceHungerSpend={handleForceHungerSpend}
              onForceThirstSpend={handleForceThirstSpend}
              onReanimate={handleReanimate}
              odorFootprint={{
                comidaBits: odorGridRef.current.comidaFootprintBits,
                aguaBits: odorGridRef.current.aguaFootprintBits,
              }}
              olfReading={olfReading}
              odorEye={odorEye}
              foodSync={foodSyncState}
              activeFoodGep={activeFoodGep}
              metabolicMultiplier={metabolicMultiplier}
              onChangeMetabolicMultiplier={setMetabolicMultiplier}
              dorsalLux={dorsalShadow.dorsalLux}
              inShadow={dorsalShadow.inShadow}
              valve={valveState}
              bodyBitCols={bodyBitCols}
              onChangeBodyBitCols={setBodyBitCols}
              headState={headSolverState}
              foco3D={foco3DState}
              firmaCruzada={firmaCruzadaState}
              flightState={flightState}
              windState={windTelemetry}
              verticalSpeedMps={poseRef.current.vy ?? 0}
              rollDeg={Math.round(((poseRef.current.rollRad ?? 0) * 180) / Math.PI)}
              shadowTri={shadowTriState}
              caveState={caveState}
              pathRing12={pathRing12State}
              caveEntry={caveEntryState}
              pulseReg={pulseRegState}
            />
          </div>
        )}
          </div>
        )}
      </div>
    </section>
  );
};
