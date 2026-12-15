/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 *
 * EQUILIBRADOR GEOMÉTRICO DE VUELO LUCT (CAMPO 15 · PROPORCIÓN 53/54 · ALABEO C3↔C6 · 54 B + 54 B)
 *
 * Dos equilibrios físicos acoplados sin altura fija ni giro plano de suelo en el aire:
 *  1. Eje vertical en Campo 15 (8² − 7² = 64 − 49 = 15 ranuras: slot 0..14, centro 7, balance −7..+7):
 *     - Gravedad como gradiente continuo 53/54 hacia −Y (Nadir, G = 4,80 m/s²).
 *     - Sustentación de los élitros (54 B Izq + 54 B Der = 108 B) por divisor de corriente ΔV y salto 3/2:
 *       empujeMedio = floor((elitroIzq + elitroDer) / 2), salto32 = floor((empujeMedio * 3) / 2),
 *       liftAccel = (salto32 / 54) * G (equilibrio neutro exacto en 36 -> salto32 = 54).
 *     - Aterrizaje controlado: al bajar no apaga las alas en el aire; desplaza el balance hacia ranuras
 *       negativas (−2..−1) para descender suave y solo pliega las alas al apoyar en el suelo (≤ 0,04 m).
 *     - Corte causal de alas (`wingsCutOff = true`, Motor OFF o Estómago = 0): apaga ambos élitros a 0/0
 *       y el cuerpo cae por gravedad real desde el aire.
 *  2. Giro aéreo por balanceo lateral (Roll/Bank), no rotación plana de patas:
 *     - El diferencial lateral C3 vs C6 (más demanda lateral del cerebro) produce un intercambio
 *       conservativo Δ = 0 entre elitroIzq y elitroDer que ladea el cuerpo hacia el interior de la curva.
 *     - El cambio de rumbo horizontal (yaw) emerge físicamente de la inclinación lateral (rollRad) del
 *       vector de sustentación y regresa a 0° horizontal cuando C3 ≈ C6.
 *     - Cabeceo suave (pitch) acoplado al gradiente Norte/Sur (u=0 vs u=2) y velocidad vertical vy.
 */

import { LUCT_CAMPO_15, structuralTensionFloor } from './luct_ports_engine';

export type FlightControlMode = 'AUTO' | 'VUELO' | 'TIERRA';
export type AirLegsMode = 'RECOGIDAS' | 'CADENCIA_SUAVE';
export type WindTurbulenceMode = 'CALMA' | 'TURBULENCIA';
export type Campo15FlightStatus = 'REPOSO' | 'EQUILIBRADO_C15' | 'RESCATE_C15' | 'BYPASS_OFF';

export const ELITRO_BYTES_POR_FLANCO = 54; // 6 × 9 B (mismo tamaño que 6 patas Celula9B)
export const ELITRO_BYTES_TOTAL = ELITRO_BYTES_POR_FLANCO * 2; // 54 + 54 = 108 B
export const FLIGHT_WEIGHT_THRESHOLD = 36; // LUCT_UMBRAL_POLO = 36
export const FLIGHT_HOVER_TRIM_DRIVE = 36; // floor(36 * 3 / 2) = 54 -> liftAccel === G (+74% margen hasta 63->94)
export const FLIGHT_HOVER_SALTO32 = 54; // Empuje exacto de sustentación neutra (coincide con 54 B y F6=54)
export const FLIGHT_GRAVITY_RATIO_NUM = 53; // Proporción geométrica continua 53/54 hacia -Y (Nadir)
export const FLIGHT_GRAVITY_RATIO_DEN = 54;
export const CAMPO15_SLOTS = 15; // 8² − 7² = 64 − 49 = 15 ranuras (0..14)
export const CAMPO15_CENTER_SLOT = 7; // Centro neutro (7 abajo + 1 centro + 7 arriba = 15)
export const FLIGHT_GRAVITY_MPS2 = 4.8; // Gravedad efectiva en escala insecto (m/s²)
export const FLIGHT_MAX_ALTITUDE_M = 2.45; // Techo de sala 2,80 m menos margen superior

export interface WindTurbulenceState {
  mode: WindTurbulenceMode;
  timeSec: number;
  /** Aceleración de viento vertical instantánea (m/s²): >0 ráfaga ascendente, <0 ráfaga descendente */
  windY: number;
  /** Aceleración de viento lateral en X del mundo (m/s²) */
  windX: number;
  /** Aceleración de viento frontal en Z del mundo (m/s²) */
  windZ: number;
  /** Par de alabeo inducido por cizalladura lateral (rad/s²) */
  gustRollTorque: number;
  /** Par de cabeceo inducido por ráfaga longitudinal (rad/s²) */
  gustPitchTorque: number;
  /** Impulso manual transitorio en curso (decae exponencialmente) */
  impulseY: number;
  impulseX: number;
  impulseZ: number;
  impulseRoll: number;
  impulsePitch: number;
  /** Etiqueta de la última ráfaga activa */
  activeGustLabel: string;
}

export function createWindTurbulenceState(
  mode: WindTurbulenceMode = 'CALMA'
): WindTurbulenceState {
  return {
    mode,
    timeSec: 0,
    windY: 0,
    windX: 0,
    windZ: 0,
    gustRollTorque: 0,
    gustPitchTorque: 0,
    impulseY: 0,
    impulseX: 0,
    impulseZ: 0,
    impulseRoll: 0,
    impulsePitch: 0,
    activeGustLabel: 'CALMA',
  };
}

export function resetWindTurbulenceState(
  state: WindTurbulenceState,
  keepMode = false
): void {
  const m = keepMode ? state.mode : 'CALMA';
  Object.assign(state, createWindTurbulenceState(m));
}

export type ManualGustKind = 'ARRIBA' | 'ABAJO' | 'LATERAL_IZQ' | 'LATERAL_DER';

/**
 * Inyecta una ráfaga física puntual (vertical o lateral) que decae de forma realista (~1,1 s)
 * para auditar la respuesta del equilibrador Campo 15 frente a perturbaciones externas.
 */
export function injectManualWindGust(
  state: WindTurbulenceState,
  kind: ManualGustKind
): void {
  if (kind === 'ARRIBA') {
    state.impulseY = 4.4;
    state.impulsePitch = 1.6;
    state.activeGustLabel = 'RÁFAGA ↑ (+4,4 m/s²)';
  } else if (kind === 'ABAJO') {
    state.impulseY = -4.6;
    state.impulsePitch = -1.8;
    state.activeGustLabel = 'RÁFAGA ↓ (-4,6 m/s²)';
  } else if (kind === 'LATERAL_IZQ') {
    state.impulseX = -3.4;
    state.impulseRoll = 4.6;
    state.activeGustLabel = 'LATERAL ← (+4,6 rad/s²)';
  } else {
    state.impulseX = 3.4;
    state.impulseRoll = -4.6;
    state.activeGustLabel = 'LATERAL → (-4,6 rad/s²)';
  }
}

/**
 * Evoluciona el campo de viento y turbulencias (ráfagas continuas multi-frecuencia + impulsos manuales).
 */
export function stepWindTurbulence(
  state: WindTurbulenceState,
  dtSec: number
): WindTurbulenceState {
  const dt = Math.min(0.1, Math.max(0.004, dtSec));
  state.timeSec += dt;

  // Decaimiento natural de ráfagas manuales (~0,9 s de vida media)
  const decay = Math.exp(-1.55 * dt);
  state.impulseY *= decay;
  state.impulseX *= decay;
  state.impulseZ *= decay;
  state.impulseRoll *= decay;
  state.impulsePitch *= decay;
  if (Math.abs(state.impulseY) < 0.05) state.impulseY = 0;
  if (Math.abs(state.impulseX) < 0.05) state.impulseX = 0;
  if (Math.abs(state.impulseZ) < 0.05) state.impulseZ = 0;
  if (Math.abs(state.impulseRoll) < 0.05) state.impulseRoll = 0;
  if (Math.abs(state.impulsePitch) < 0.05) state.impulsePitch = 0;

  let baseY = 0;
  let baseX = 0;
  let baseZ = 0;
  let baseRoll = 0;
  let basePitch = 0;

  if (state.mode === 'TURBULENCIA') {
    const t = state.timeSec;
    // Mezcla no periódica de frecuencias 20:21 y 7:9 para ráfagas orgánicas ascendentes, descendentes y laterales
    baseY =
      Math.sin(t * 1.9) * 2.1 +
      Math.cos(t * 3.15) * 1.45 +
      Math.sin(t * 0.78) * 1.05;
    baseX = Math.sin(t * 1.45 + 0.8) * 1.85 + Math.cos(t * 2.7) * 1.1;
    baseZ = Math.cos(t * 1.25 - 0.5) * 1.25;
    baseRoll = Math.sin(t * 2.35 + 0.4) * 3.2 + Math.cos(t * 4.1) * 1.4;
    basePitch = Math.cos(t * 2.1 - 0.3) * 1.65;
  }

  state.windY = Number((baseY + state.impulseY).toFixed(3));
  state.windX = Number((baseX + state.impulseX).toFixed(3));
  state.windZ = Number((baseZ + state.impulseZ).toFixed(3));
  state.gustRollTorque = Number((baseRoll + state.impulseRoll).toFixed(3));
  state.gustPitchTorque = Number((basePitch + state.impulsePitch).toFixed(3));

  if (
    Math.abs(state.impulseY) > 0.2 ||
    Math.abs(state.impulseX) > 0.2 ||
    Math.abs(state.impulseRoll) > 0.2
  ) {
    // Mantener etiqueta del impulso manual mientras dure
  } else if (state.mode === 'TURBULENCIA') {
    state.activeGustLabel =
      state.windY >= 0.8
        ? `ASCENDENTE (+${state.windY.toFixed(1)})`
        : state.windY <= -0.8
          ? `DESCENDENTE (${state.windY.toFixed(1)})`
          : 'TURBULENCIA LATERAL';
  } else {
    state.activeGustLabel = 'CALMA';
  }

  return state;
}

export interface FlightElytraState {
  /** Búfer contiguo de 54 B para elitro_izq (alimentado por ducto C3) */
  elitroIzq54B: Uint8Array;
  /** Búfer contiguo de 54 B para elitro_der (alimentado por ducto C6) */
  elitroDer54B: Uint8Array;
  mode: FlightControlMode;
  airLegsMode: AirLegsMode;
  /** Interruptor del equilibrador geométrico Campo 15 (false = control negativo en lazo abierto) */
  campo15Enabled: boolean;
  /** Corte manual de alas en vuelo (true = apaga ambos élitros a 0/0 y cae por gravedad real) */
  wingsCutOff: boolean;
  isAirborne: boolean;
  /** True durante descenso controlado en Campo 15 antes de tocar suelo (sin apagar alas en el aire) */
  isLandingDescent: boolean;
  /** Tiempo restante de compromiso de sobrevuelo en modo AUTO (s) */
  autoFlightHoldSec: number;
  /** Estrato discreto a ∈ {1..6} sobre el suelo/soporte inferior (paso 0,28 m) */
  estratoZ7: number;
  /** Presión de rebote a 180° en Z7*: complemento 7 - a ∈ {1..6} */
  rebote180Z7: number;
  /** Carga superior u = 0 (0..10 bits conjuntos L+R) */
  cargaU0: number;
  /** Carga inferior u = 2 (0..10 bits conjuntos L+R) */
  cargaU2: number;
  /** Equilibrio vertical entero sin trigonometría: cargaU2 - cargaU0 ∈ [-10..+10] */
  pitchBalanceInt: number;
  /** Presión ventral total (0..63): colchón 180° + inercia caída + succión objetivo u=0 */
  vAbajo: number;
  /** Presión dorsal total (0..63): estrato superior + proporción 53/54 + inercia ascenso + techo */
  vArriba: number;
  /** Gradiente geométrico vertical ΔV = V_abajo - V_arriba (-63..+63) */
  deltaV: number;
  /** Tensión estructural vertical T_s(V_abajo, V_arriba) = floor((a·b)/(a+b)) */
  tensionTsVert: number;
  /** Ranura actual dentro de la banda del Campo 15 (0..14; centro neutro = 7) */
  campo15Slot: number;
  /** Desplazamiento respecto al centro neutro del Campo 15 (-7..+7; 0 = flotación neutra) */
  campo15Balance: number;
  /** Nivel discreto de potencia alar en Campo 15: 0 (apagado) o 1..15 (8 = flotación neutra 54) */
  campo15ThrustStep: number;
  /** Cadencia discreta de aleteo acotada por las 15 ranuras del Campo 15 (Hz) */
  wingCadenceHz: number;
  /** Carga integral del equilibrador Campo 15 (0..20; <= 15 banda estable, > 15 rescate activo) */
  campo15Load: number;
  /** Estado del equilibrador Campo 15 */
  campo15Status: Campo15FlightStatus;
  /** Intercambio conservativo Δ = 0 Izq ↔ Der aplicado por Campo 15 para alabeo/ráfagas (-18..+18) */
  campo15RollSwap: number;
  /** Ángulo de alabeo (bank) objetivo generado por asimetría lateral C3 vs C6 (rad: + izq, − der) */
  desiredBankRad: number;
  /** Empuje proyectado por salto 3/2 desde los élitros (0..94) */
  salto32Empuje: number;
  /** Aceleración vertical real de sustentación producida por las alas (m/s²) */
  liftAccelMps2: number;
  /** Par de alabeo real producido por el diferencial elitroIzq - elitroDer (rad/s²) */
  wingRollTorque: number;
  /** Par de cabeceo restaurador real producido por el equilibrador Norte/Sur (rad/s²) */
  wingPitchTorque: number;
  /** Carga de empuje por flanco (0..63) desde C3 y C6 tras intercambio conservativo Δ=0 */
  elitroIzqLoad: number;
  elitroDerLoad: number;
  /** Profundidad visual directa Z ∈ {1..9} por paridad (m & 7, s_root9 & 3) */
  zDirecto: number;
  /** Operador Espejo Z_espejo = 10 - Z_directo (invariante suma === 10) */
  zEspejo: number;
  /** True si el obstáculo frontal está por debajo de la altitud de vuelo */
  obstaculoDebajo: boolean;
  /** Referencia informativa de techo/suelo (0 cuando aterriza; la altura real emerge de liftAccel - G) */
  targetAltitudeM: number;
  /** Cabeceo de equilibrio objetivo (rad: >0 morro arriba en ascenso, <0 morro abajo en descenso) */
  targetPitchRad: number;
  /** Alabeo de equilibrio objetivo (rad) */
  targetRollRad: number;
  /** Inclinación vertical de cabeza/cámaras (rad): >0 sube mirada al núcleo en u=0; <0 mira plataforma en vuelo */
  targetHeadPitchRad: number;
  /** True si la cámara de núcleo detectó objetivo necesitado en altura (u=0) obligando a subir la mirada */
  gazeUpActive: boolean;
  /** Sesgo angular aéreo si un ducto (C3 o C6) está silenciado */
  airTurnBiasRadSec: number;
  /** Escala de avance aéreo (0..1) según élitros activos */
  airSpeedScale: number;
  /** Motivo textual corto para telemetría */
  motivo:
    | 'TIERRA'
    | 'SIN_NECESIDAD'
    | 'MANUAL'
    | 'OBJETIVO_ALTURA'
    | 'ATAJO_MADRIGUERA'
    | 'ATERRIZAJE'
    | 'CORTE_ALAS'
    | 'SIN_MOTOR';
}

export function createFlightElytraState(
  mode: FlightControlMode = 'AUTO',
  airLegsMode: AirLegsMode = 'RECOGIDAS',
  campo15Enabled = true
): FlightElytraState {
  return {
    elitroIzq54B: new Uint8Array(ELITRO_BYTES_POR_FLANCO),
    elitroDer54B: new Uint8Array(ELITRO_BYTES_POR_FLANCO),
    mode,
    airLegsMode,
    campo15Enabled,
    wingsCutOff: false,
    isAirborne: false,
    isLandingDescent: false,
    autoFlightHoldSec: 0,
    estratoZ7: 1,
    rebote180Z7: 6,
    cargaU0: 0,
    cargaU2: 0,
    pitchBalanceInt: 0,
    vAbajo: 40,
    vArriba: 11,
    deltaV: 29,
    tensionTsVert: 8,
    campo15Slot: CAMPO15_CENTER_SLOT,
    campo15Balance: 0,
    campo15ThrustStep: 0,
    wingCadenceHz: 0,
    campo15Load: 0,
    campo15Status: 'REPOSO',
    campo15RollSwap: 0,
    desiredBankRad: 0,
    salto32Empuje: 0,
    liftAccelMps2: 0,
    wingRollTorque: 0,
    wingPitchTorque: 0,
    elitroIzqLoad: 0,
    elitroDerLoad: 0,
    zDirecto: 1,
    zEspejo: 9,
    obstaculoDebajo: false,
    targetAltitudeM: 0,
    targetPitchRad: 0,
    targetRollRad: 0,
    targetHeadPitchRad: 0,
    gazeUpActive: false,
    airTurnBiasRadSec: 0,
    airSpeedScale: 1,
    motivo: 'TIERRA',
  };
}

export function resetFlightElytraState(
  state: FlightElytraState,
  keepModes = true
): void {
  const mode = keepModes ? state.mode : 'AUTO';
  const airLegsMode = keepModes ? state.airLegsMode : 'RECOGIDAS';
  const campo15Enabled = keepModes ? state.campo15Enabled : true;
  const fresh = createFlightElytraState(mode, airLegsMode, campo15Enabled);
  state.elitroIzq54B.fill(0);
  state.elitroDer54B.fill(0);
  state.mode = fresh.mode;
  state.airLegsMode = fresh.airLegsMode;
  state.campo15Enabled = fresh.campo15Enabled;
  state.wingsCutOff = false;
  state.isAirborne = false;
  state.isLandingDescent = false;
  state.autoFlightHoldSec = 0;
  state.estratoZ7 = fresh.estratoZ7;
  state.rebote180Z7 = fresh.rebote180Z7;
  state.cargaU0 = 0;
  state.cargaU2 = 0;
  state.pitchBalanceInt = 0;
  state.vAbajo = fresh.vAbajo;
  state.vArriba = fresh.vArriba;
  state.deltaV = fresh.deltaV;
  state.tensionTsVert = fresh.tensionTsVert;
  state.campo15Slot = CAMPO15_CENTER_SLOT;
  state.campo15Balance = 0;
  state.campo15ThrustStep = 0;
  state.wingCadenceHz = 0;
  state.campo15Load = 0;
  state.campo15Status = 'REPOSO';
  state.campo15RollSwap = 0;
  state.desiredBankRad = 0;
  state.salto32Empuje = 0;
  state.liftAccelMps2 = 0;
  state.wingRollTorque = 0;
  state.wingPitchTorque = 0;
  state.elitroIzqLoad = 0;
  state.elitroDerLoad = 0;
  state.zDirecto = 1;
  state.zEspejo = 9;
  state.obstaculoDebajo = false;
  state.targetAltitudeM = 0;
  state.targetPitchRad = 0;
  state.targetRollRad = 0;
  state.targetHeadPitchRad = 0;
  state.gazeUpActive = false;
  state.airTurnBiasRadSec = 0;
  state.airSpeedScale = 1;
  state.motivo = 'TIERRA';
}

/**
 * Profundidad visual Z en O(1) por paridad (m & 7 y s_root9 & 3) y cierre
 * de volumen por Operador Espejo: Z_espejo = 10 - Z_directo (suma exacta = 10).
 */
export function computeVisualDepthMirrorZ(mCargaFrontal: number): {
  paridad7: number;
  sRoot9: number;
  cuadrante3: number;
  zDirecto: number;
  zEspejo: number;
} {
  const m = Math.max(0, Math.floor(mCargaFrontal));
  const paridad7 = m & 7; // 0..7
  const sRoot9 = m === 0 ? 0 : 1 + ((m - 1) % 9); // 0..9
  const cuadrante3 = sRoot9 & 3; // 0..3
  const combinado = paridad7 + cuadrante3; // 0..10
  const zDirecto = Math.max(1, Math.min(9, 1 + Math.floor((combinado * 8) / 10)));
  const zEspejo = 10 - zDirecto;
  return { paridad7, sRoot9, cuadrante3, zDirecto, zEspejo };
}

export interface StepFlightElytraInput {
  dtSec: number;
  motorActivo: boolean;
  estomagoMasa: number;
  c3Flow: number;
  c6Flow: number;
  muteDuctC3: boolean;
  muteDuctC6: boolean;
  f6Escape: number;
  f6Tacto: number;
  f6Brecha: number;
  valveGate: 0 | 1;
  currentY: number;
  /** Velocidad vertical real del cuerpo (m/s) sentida por los halterios */
  currentVy?: number;
  /** Alabeo actual (rad) y velocidad angular de alabeo (rad/s) */
  currentRollRad?: number;
  currentRollRate?: number;
  /** Cabeceo actual (rad) y velocidad angular de cabeceo (rad/s) */
  currentPitchRad?: number;
  currentPitchRate?: number;
  /** Demanda lateral de giro del cerebro/visión/olfato (rad/s: >0 izquierda, <0 derecha) */
  turnDemandRadSec?: number;
  groundBelowY: number;
  grillaL15: readonly number[];
  grillaR15: readonly number[];
  occFront63: number;
  /** True si está cerca de comida/agua necesitada en la misma cubierta o refugio en sombra */
  wantsLandingForGoal: boolean;
  /** True si está saciado pero expuesto a luz sin sombra */
  exposedToLightSatiated: boolean;
  /** Compuertas de necesidad metabólica (en AUTO no vuela si ambas son 0) */
  hambreGate?: 0 | 1;
  sedGate?: 0 | 1;
  /** True si la 3.ª cámara de núcleo detecta el objetivo necesitado en fila superior u=0 (en altura) */
  nucleoTargetElevated?: boolean;
  /** True si la 3.ª cámara de núcleo detecta el objetivo necesitado en fila inferior u=2 (debajo) */
  nucleoTargetBelow?: boolean;
  /** Centroide vertical fino del núcleo activo (-1 abajo .. +1 arriba) */
  nucleoVerticalBias?: number;
  /** True si el Foco de Percepción enclavó vuelo de atajo sobre obstáculos hacia la Madriguera */
  burrowShortcutFlight?: boolean;
  /** Perturbación actual de viento/turbulencia (para lectura de carga Campo 15) */
  windY?: number;
  windX?: number;
  pasoActual: number;
}

/**
 * Evalúa 1 paso del vuelo LUCT por dos equilibrios acoplados:
 *  1) Equilibrio vertical en Campo 15 (15 ranuras: −7..+7) entre gravedad 53/54 (−Y) y divisor ΔV (+Y).
 *  2) Balanceo lateral (alabeo C3↔C6) con intercambio conservativo Δ = 0 para girar en curva aerodinámica.
 */
export function stepFlightElytraBridge(
  state: FlightElytraState,
  input: StepFlightElytraInput
): FlightElytraState {
  const dt = Math.min(0.1, Math.max(0.004, input.dtSec));
  const curVy = input.currentVy ?? 0;
  const curRoll = input.currentRollRad ?? 0;
  const curRollRate = input.currentRollRate ?? 0;
  const curPitch = input.currentPitchRad ?? 0;
  const curPitchRate = input.currentPitchRate ?? 0;

  // 1. Contar filas superior (u = 0, índices 0..4) e inferior/suelo (u = 2, índices 10..14)
  let u0 = 0;
  let u2 = 0;
  for (let col = 0; col < 5; col++) {
    if (input.grillaL15[col] > 0) u0 += 1;
    if (input.grillaR15[col] > 0) u0 += 1;
    if (input.grillaL15[10 + col] > 0) u2 += 1;
    if (input.grillaR15[10 + col] > 0) u2 += 1;
  }
  state.cargaU0 = u0;
  state.cargaU2 = u2;
  state.pitchBalanceInt = u2 - u0;

  // 2. Profundidad Z por paridad + Operador Espejo (Z_directo + Z_espejo === 10)
  const depthZ = computeVisualDepthMirrorZ(input.occFront63);
  state.zDirecto = depthZ.zDirecto;
  state.zEspejo = depthZ.zEspejo;

  // 3. Sensor ventral a 180° en Z7* (complemento 7 - a, pasos de 0,28 m)
  const clearanceM = Math.max(0, input.currentY - input.groundBelowY);
  const estratoZ7 = Math.max(1, Math.min(6, 1 + Math.floor(clearanceM / 0.28)));
  const rebote180Z7 = 7 - estratoZ7; // 6 cerca del suelo -> 1 arriba
  state.estratoZ7 = estratoZ7;
  state.rebote180Z7 = rebote180Z7;

  // 4. Control negativo causal (CN1 / CN4) o corte manual de alas: apaga élitros a 0/0 -> caída libre real
  const hasPower = input.motorActivo && input.estomagoMasa > 0;
  if (!hasPower || state.wingsCutOff) {
    state.elitroIzq54B.fill(0);
    state.elitroDer54B.fill(0);
    state.elitroIzqLoad = 0;
    state.elitroDerLoad = 0;
    state.salto32Empuje = 0;
    state.liftAccelMps2 = 0;
    state.wingRollTorque = 0;
    state.wingPitchTorque = 0;
    state.vAbajo = Math.min(63, rebote180Z7 * 9);
    state.vArriba = 63;
    state.deltaV = state.vAbajo - state.vArriba;
    state.tensionTsVert = structuralTensionFloor(state.vAbajo, state.vArriba);
    state.campo15Slot = 0;
    state.campo15Balance = -7;
    state.campo15ThrustStep = 0;
    state.wingCadenceHz = 0;
    state.campo15Load = 0;
    state.campo15Status = 'REPOSO';
    state.campo15RollSwap = 0;
    state.desiredBankRad = 0;
    state.autoFlightHoldSec = 0;
    state.isLandingDescent = false;
    state.targetAltitudeM = input.groundBelowY;
    state.isAirborne = clearanceM > 0.04;
    state.obstaculoDebajo = false;
    state.targetPitchRad = 0;
    state.targetRollRad = 0;
    state.targetHeadPitchRad = 0;
    state.gazeUpActive = false;
    state.airTurnBiasRadSec = 0;
    state.airSpeedScale = hasPower ? 1 : 0;
    state.motivo = !hasPower ? 'SIN_MOTOR' : 'CORTE_ALAS';
    return state;
  }

  // 5. Condición específica de despegue y aterrizaje controlado (NUNCA apaga las alas en el aire al aterrizar)
  const hasActiveNeed = (input.hambreGate ?? 0) === 1 || (input.sedGate ?? 0) === 1;
  const nucleoElevated = Boolean(input.nucleoTargetElevated) && hasActiveNeed;
  const nucleoBelow = Boolean(input.nucleoTargetBelow) && hasActiveNeed;
  const verticalBias = input.nucleoVerticalBias ?? 0;

  state.gazeUpActive = nucleoElevated;

  let wantsFlight = false;
  if (state.mode === 'VUELO') {
    wantsFlight = true;
    state.motivo = 'MANUAL';
  } else if (state.mode === 'TIERRA') {
    state.autoFlightHoldSec = 0;
    wantsFlight = false;
    state.motivo = clearanceM > 0.04 ? 'ATERRIZAJE' : 'TIERRA';
  } else {
    // Modo AUTO: despega con necesidad activa + objetivo elevado en núcleo,
    // o cuando el Foco de Percepción enclava un vuelo de atajo sobre obstáculos hacia la Madriguera.
    const wantsBurrowShortcut =
      Boolean(input.burrowShortcutFlight) &&
      !input.wantsLandingForGoal &&
      input.estomagoMasa > 36;
    if (!hasActiveNeed && !wantsBurrowShortcut) {
      state.autoFlightHoldSec = 0;
      wantsFlight = false;
      state.motivo = clearanceM > 0.04 ? 'ATERRIZAJE' : 'SIN_NECESIDAD';
    } else if (wantsBurrowShortcut && !hasActiveNeed) {
      state.autoFlightHoldSec = Math.max(state.autoFlightHoldSec, 0.6);
      wantsFlight = true;
      state.motivo = 'ATAJO_MADRIGUERA';
    } else if (input.wantsLandingForGoal && !nucleoElevated) {
      state.autoFlightHoldSec = 0;
      wantsFlight = false;
      state.motivo = clearanceM > 0.04 ? 'ATERRIZAJE' : 'TIERRA';
    } else if (nucleoElevated) {
      state.autoFlightHoldSec = Math.max(state.autoFlightHoldSec, 4.5);
      wantsFlight = true;
      state.motivo = 'OBJETIVO_ALTURA';
    } else if (state.autoFlightHoldSec > 0) {
      state.autoFlightHoldSec = Math.max(0, state.autoFlightHoldSec - dt);
      wantsFlight = state.autoFlightHoldSec > 0;
      state.motivo = wantsFlight
        ? 'OBJETIVO_ALTURA'
        : clearanceM > 0.04
          ? 'ATERRIZAJE'
          : 'TIERRA';
    } else {
      wantsFlight = false;
      state.motivo = clearanceM > 0.04 ? 'ATERRIZAJE' : 'TIERRA';
    }
  }

  // Si está en el aire (> 0,04 m) y cerró vuelo -> descenso controlado dentro de Campo 15 (alas activas)
  const isLandingDescent = !wantsFlight && clearanceM > 0.04;
  const wingsActive = wantsFlight || isLandingDescent;
  state.isLandingDescent = isLandingDescent;

  // 6. EQUILIBRIO VERTICAL EN CAMPO 15 (15 ranuras: −7..+7, centro = 7) + GRADIENTE GRAVITATORIO 53/54
  //    Sin altura fija: el equilibrio emerge donde presión ventral (+Y) == presión dorsal (−Y).
  //    Con colchón 48−18h frente a estrato 6+13h (incluye sesgo 53/54), flota en ~1,35 m (sobre plataforma 0,96 m).
  const effVentralClearanceM =
    input.groundBelowY >= 0.45 && input.currentY >= 1.12
      ? Math.max(clearanceM, input.currentY - 0.32)
      : clearanceM;
  const effDorsalClearanceM =
    input.groundBelowY >= 0.45 ? Math.max(clearanceM, input.currentY * 0.82) : clearanceM;
  const ventralCushion = Math.max(6, Math.min(48, Math.round(48 - effVentralClearanceM * 18)));
  // Proporción continua 53/54 hacia -Y (Nadir): +1 de sesgo gravitatorio constante
  const nadirBias5354 = 1;
  const dorsalStratum = Math.max(6, Math.min(42, Math.round(5 + effDorsalClearanceM * 13) + nadirBias5354));
  const ceilClearM = Math.max(0, FLIGHT_MAX_ALTITUDE_M - input.currentY);
  const ceilPush = ceilClearM < 0.72 ? Math.round((0.72 - ceilClearM) * 32) : 0;

  // Sensor inercial de halterios (en aterrizaje suave apunta a vy = -0,42 m/s para posarse sin golpe)
  const refVy = isLandingDescent ? -0.42 : 0;
  const velYErr = curVy - refVy;
  const velYInt = Math.max(-34, Math.min(34, Math.round(velYErr * 22)));
  const fallPressureDown = Math.max(0, -velYInt); // Caída o ráfaga ↓ comprime colchón ventral
  const risePressureUp = Math.max(0, velYInt); // Ascenso o ráfaga ↑ comprime colchón dorsal

  // Presión por obstáculo frontal o sobrevuelo de objetivo elevado (supera bloques de 0,96..1,45 m)
  const frontWallClimb =
    wantsFlight &&
    !isLandingDescent &&
    (input.occFront63 >= 12 || input.f6Escape > 0 || u0 >= 1) &&
    clearanceM < 1.68
      ? 14
      : 0;
  const crossingToElevatedBoost =
    wantsFlight &&
    !isLandingDescent &&
    (state.motivo === 'OBJETIVO_ALTURA' || state.motivo === 'ATAJO_MADRIGUERA') &&
    input.groundBelowY < 0.45 &&
    input.currentY < 1.52
      ? 12
      : 0;
  const targetUpPull =
    wantsFlight && nucleoElevated ? 18 + Math.round(Math.max(0, verticalBias) * 14) : 0;
  const targetDownPull =
    wantsFlight && nucleoBelow && input.groundBelowY >= 0.45
      ? 10 + Math.round(Math.max(0, -verticalBias) * 12)
      : 0;
  const u2FloorBoost = wantsFlight && clearanceM < 0.65 ? Math.min(10, u2) : 0;

  let vAbajo = Math.max(
    0,
    Math.min(
      63,
      ventralCushion +
        fallPressureDown +
        targetUpPull +
        u2FloorBoost +
        frontWallClimb +
        crossingToElevatedBoost
    )
  );
  let vArriba = Math.max(
    0,
    Math.min(63, dorsalStratum + risePressureUp + ceilPush + targetDownPull)
  );

  if (isLandingDescent) {
    // En aterrizaje controlado desplaza suavemente el balance hacia ranuras negativas (−2..−1)
    vAbajo = Math.max(0, Math.min(63, 31 + fallPressureDown));
    vArriba = Math.max(0, Math.min(63, 35 + risePressureUp));
  }

  const deltaV = vAbajo - vArriba; // >0 sube empuje; <0 reduce empuje; 0 flotación neutra
  const tensionTsVert = structuralTensionFloor(vAbajo, vArriba);

  state.vAbajo = vAbajo;
  state.vArriba = vArriba;
  state.deltaV = deltaV;
  state.tensionTsVert = tensionTsVert;

  // Cuantización estricta en las 15 ranuras del Campo 15 (8² − 7² = 15: balance −7..+7, centro = 7 -> paso 8)
  const campo15Balance = wingsActive
    ? Math.max(-7, Math.min(7, Math.round(deltaV / 4.2)))
    : 0;
  const campo15Slot = Math.max(0, Math.min(LUCT_CAMPO_15 - 1, CAMPO15_CENTER_SLOT + campo15Balance)); // 0..14
  const campo15ThrustStep = wingsActive ? Math.max(1, Math.min(LUCT_CAMPO_15, campo15Slot + 1)) : 0; // 0 o 1..15
  state.campo15Balance = campo15Balance;
  state.campo15Slot = campo15Slot;
  state.campo15ThrustStep = campo15ThrustStep;
  state.wingCadenceHz = wingsActive ? 18 + campo15ThrustStep * 2 : 0;

  // 7. GIRO EN VUELO POR BALANCEO LATERAL (ROLL/BANK) DESDE ASIMETRÍA C3 ↔ C6 (SIN GIRO PLANO)
  //    c6 > c3 o turnDemand > 0 => giro a IZQUIERDA => bank positivo (+rad, ala izq baja, ala der sube)
  //    c3 > c6 o turnDemand < 0 => giro a DERECHA   => bank negativo (-rad, ala der baja, ala izq sube)
  const hemiDiffNorm = Math.max(-1, Math.min(1, (input.c6Flow - input.c3Flow) / 24));
  const turnCmd = input.turnDemandRadSec ?? 0;
  let desiredBankRad = 0;
  if (wantsFlight && !isLandingDescent) {
    const rawBank =
      Math.abs(turnCmd) > 0.04 ? turnCmd * 0.24 : hemiDiffNorm * 0.34;
    desiredBankRad = Math.max(-0.50, Math.min(0.50, rawBank));
  }
  state.desiredBankRad = Number(desiredBankRad.toFixed(3));

  // Carga integral del Campo 15 (0..20) midiendo desviación respecto al equilibrio dinámico (vertical + roll + pitch)
  const rollErrFromBank = curRoll - desiredBankRad;
  const rollErrInt = Math.round(Math.abs(rollErrFromBank) * 18 + Math.abs(curRollRate) * 4);
  const pitchErrInt = Math.round(Math.abs(curPitch) * 14 + Math.abs(curPitchRate) * 3);
  const vertErrInt = Math.round(Math.abs(deltaV) * 0.45);
  const campo15Load = wingsActive
    ? Math.min(20, Math.max(0, vertErrInt + Math.round(rollErrInt * 0.6) + Math.round(pitchErrInt * 0.4)))
    : 0;
  state.campo15Load = campo15Load;

  // 8. Empuje de élitros (54 B Izq + 54 B Der = 108 B) acotado al sobre Campo 15 [15..63] alrededor de 36 (salto32 = 54)
  //    con intercambio conservativo Δ = 0 para alabeo (loadIzq + loadDer = 2 * baseDrive).
  let loadIzq = 0;
  let loadDer = 0;
  let rollSwap = 0;

  if (wingsActive) {
    if (state.campo15Enabled) {
      // Equilibrador Campo 15 ACTIVO: 7 ranuras arriba (36..63) y 7 ranuras abajo (15..36) alrededor de flotación neutra 54
      const rescueGain = campo15Load > LUCT_CAMPO_15 ? 1.15 : 1.0;
      const rawBaseDrive = Math.max(
        15,
        Math.min(
          63,
          Math.round(
            FLIGHT_HOVER_TRIM_DRIVE +
              (campo15Balance * 3.85 + (deltaV - campo15Balance * 4.2) * 0.45) * rescueGain
          )
        )
      );

      // Intercambio conservativo Δ = 0 entre elitro_izq (C3) y elitro_der (C6):
      // rollErrFromBank < 0 (necesita alabear a izq) => swap < 0 => loadDer > loadIzq => wingRollTorque > 0
      // rollErrFromBank > 0 (necesita alabear a der o nivelar ráfaga +) => swap > 0 => loadIzq > loadDer => wingRollTorque < 0
      const desiredSwap = Math.round(rollErrFromBank * 32 + curRollRate * 11);
      const reservedRollMargin = Math.min(10, Math.abs(desiredSwap));
      const baseDrive = Math.max(
        15 + reservedRollMargin,
        Math.min(63 - reservedRollMargin, rawBaseDrive)
      );
      const maxSwap = Math.min(18, baseDrive - 8, 63 - baseDrive);
      rollSwap = Math.max(-maxSwap, Math.min(maxSwap, desiredSwap));

      loadIzq = input.muteDuctC3 ? 0 : Math.max(0, Math.min(63, baseDrive + rollSwap));
      loadDer = input.muteDuctC6 ? 0 : Math.max(0, Math.min(63, baseDrive - rollSwap));
      state.campo15Status = campo15Load > LUCT_CAMPO_15 ? 'RESCATE_C15' : 'EQUILIBRADO_C15';
    } else {
      // CONTROL NEGATIVO (Campo 15 OFF): lazo abierto fijo 36/36 (salto32 = 54) sin equilibrador
      loadIzq = input.muteDuctC3 ? 0 : FLIGHT_HOVER_TRIM_DRIVE;
      loadDer = input.muteDuctC6 ? 0 : FLIGHT_HOVER_TRIM_DRIVE;
      rollSwap = 0;
      state.campo15Status = 'BYPASS_OFF';
    }
  } else {
    state.campo15Status = 'REPOSO';
  }

  state.campo15RollSwap = rollSwap;
  state.elitroIzqLoad = loadIzq;
  state.elitroDerLoad = loadDer;

  // Poblar búferes enteros de 54 B + 54 B = 108 B (6 células de 9 B por élitro)
  const clkMod7 = input.pasoActual % 7;
  for (let i = 0; i < 6; i++) {
    const off = i * 9;
    state.elitroIzq54B[off + 0] = loadIzq;
    state.elitroIzq54B[off + 6] = loadIzq; // v_c3
    state.elitroIzq54B[off + 7] = 0;
    state.elitroIzq54B[off + 8] = (clkMod7 + i) % 7;

    state.elitroDer54B[off + 0] = loadDer;
    state.elitroDer54B[off + 6] = 0;
    state.elitroDer54B[off + 7] = loadDer; // v_c6
    state.elitroDer54B[off + 8] = (clkMod7 + i) % 7;
  }

  const empujeMedio = Math.floor((loadIzq + loadDer) / 2); // 0..63
  const salto32 = Math.floor((empujeMedio * 3) / 2); // 0..94 (en 36 -> 54 exacto = hover)
  state.salto32Empuje = salto32;

  // 9. Fuerzas físicas reales del mecanismo alar (cero altura fija, cero giro plano en el aire)
  const activeWingCount = (loadIzq > 0 ? 1 : 0) + (loadDer > 0 ? 1 : 0);
  const liftAccelMps2 =
    activeWingCount > 0 ? (salto32 / FLIGHT_HOVER_SALTO32) * FLIGHT_GRAVITY_MPS2 : 0;
  state.liftAccelMps2 = Number(liftAccelMps2.toFixed(3));

  // Par de alabeo real desde el diferencial Izq ↔ Der (54 B vs 54 B)
  state.wingRollTorque = Number((-((loadIzq - loadDer) / 63) * 32.0).toFixed(3));

  // Cabeceo suave Norte/Sur (u=0 vs u=2 y gradiente vertical vy): >0 morro arriba al trepar, <0 al bajar
  const desiredPitch = wingsActive
    ? Math.max(-0.24, Math.min(0.26, curVy * 0.14 + (u0 - u2) * 0.012))
    : 0;
  state.targetPitchRad = Number(desiredPitch.toFixed(3));
  state.wingPitchTorque =
    wingsActive && state.campo15Enabled
      ? Number(((desiredPitch - curPitch) * 11.5 - curPitchRate * 3.4).toFixed(3))
      : 0;

  const canSustainLift = wantsFlight && activeWingCount > 0 && salto32 >= FLIGHT_WEIGHT_THRESHOLD;
  state.isAirborne = canSustainLift || clearanceM > 0.04;
  state.targetAltitudeM = wantsFlight ? input.currentY : input.groundBelowY;

  state.obstaculoDebajo =
    state.isAirborne &&
    u0 <= 1 &&
    (u2 >= 1 || input.groundBelowY > 0.12 || depthZ.zEspejo >= 5);

  if (state.gazeUpActive) {
    state.targetHeadPitchRad = Math.min(0.42, 0.22 + Math.max(0, verticalBias) * 0.22);
  } else if (state.isAirborne) {
    // En vuelo sobre objetos, inclina la cabeza y cámara de núcleo hacia abajo (−22°..−28°) para identificar comida desde la altura
    state.targetHeadPitchRad =
      nucleoBelow || state.obstaculoDebajo || input.currentY >= 1.1 ? -0.46 : -0.34;
  } else {
    state.targetHeadPitchRad = 0;
  }

  // Asimetría por ducto silenciado (si falla C3 o C6 gira hacia el lado débil)
  const ductFaultAsym =
    input.muteDuctC3 && !input.muteDuctC6 ? 0.65 : input.muteDuctC6 && !input.muteDuctC3 ? -0.65 : 0;
  state.targetRollRad = state.isAirborne ? desiredBankRad : 0;
  state.airTurnBiasRadSec = state.isAirborne ? ductFaultAsym * 1.45 : 0;
  state.airSpeedScale =
    !state.isAirborne ? 1 : activeWingCount === 2 ? 1.08 : activeWingCount === 1 ? 0.58 : 0.2;

  return state;
}
