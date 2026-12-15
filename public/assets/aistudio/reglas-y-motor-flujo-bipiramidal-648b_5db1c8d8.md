# Motor y Reglas Exactas de Flujo Bipiramidal (`108 B` / `648 B`) — Sin Margen de Interpretación

Este documento entrega la especificación cerrada y el código TypeScript de referencia para eliminar los bloqueos (*deadlocks*) y reinicios prematuros de los flujos dentro de las bipirámides en el visor 3D.

---

## 1. Por qué se traban o reinician los flujos antes de llegar al centro

Si el otro modelo dejó el flujo atascado o reiniciando a mitad de camino, el problema proviene de una o más de estas **4 fallas concretas**:

1. **Reinicio por módulo temporal corto (`t % 24` / `t % 48`):** Cortar o invertir la trayectoria con un reloj visual menor que la longitud de la ruta (`PATH_FORWARD` de `10` pasos) reinicia la posición o fuerza `(0, 0, 0)` antes de que el paquete cruce el plano central `F6`.
2. **Escritura y lectura en el mismo búfer sin doble pasada (`F6` sobrescrito):** Si `PATH_FORWARD` (`F4 -> F6`) y `PATH_RETURN` (`F6 -> F4`) operan sobre el mismo arreglo en el mismo tick, el paquete que entra a `F6` es expulsado o cancelado en ese mismo tick antes de que la válvula central `T_s` lo evalúe.
3. **Zona muerta por división entera (`floor(carga / 3) == 0`) o saturación sin descarga (`63`):** Al repartir cargas `< 3` entre `3` surcos sin asignar el residuo (`carga % 3`), el flujo se redondea a `0` y queda inmóvil. Si `F6` llega a `63` sin turno de `SWAP` hacia la pared opuesta, `GATE` queda en `0` indefinidamente.
4. **Mezcla de reloj `C9` con carga o `F7` bloqueada en `0x00`:** En la topología bipiramidal nueva, `F7` forma parte del polo `Z-` (no está congelada en `0x00`). Además, `C9` debe reservarse exclusivamente para el reloj `mod 7`, manteniendo la carga en los bytes `C1..C8` para no contaminar la conservación `Δ == 0`.

---

## 2. Reglas Inmutables de Implementación (Para el Otro Modelo)

1. **Búfer binario plano obligatorio:** `Uint8Array` de `108` bytes por bipirámide (`12 filas × 9 columnas`) o `648` bytes para el octaedro completo de `6` paredes (`±X, ±Y, ±Z` = `3` toroides ortogonales).
2. **Prohibido usar `Math.cos`, `Math.sin`, `rotateZ3D` o reinicios por `tick % 24`:** Todo desplazamiento ocurre por transferencia entera (`SWAP`) paso a paso entre filas adyacentes.
3. **Canales disjuntos por sentido (evita anulación mutua en `F6`):**
   * **Ida (`Z+ -> F6 -> Z-`):** surcos `C3 (col 2)`, `C6 (col 5)` y `C4 (col 3)`.
   * **Retorno (`Z- -> F6 -> Z+`):** canales `C1 (col 0)`, `C2 (col 1)` y `C7 (col 6)`.
   * **Reloj temporal:** `C9 (col 8)` exclusivo para `(C9 + 1) % 7` (nunca suma en `totalCharge`).
4. **Ejecución en 3 sub-pasos estrictos por tick:**
   * **Sub-paso 1 (Válvula central `T_s` en `F6`):** Solo para el toroide activo (`tick % 3`, alternando `XY`, `XZ`, `YZ` sin colisiones). Evalúa `GATE = 1` si `freeA * freeB * (occA + occB) >= occA * occB * (freeA + freeB)` (con techo `63`). Si `GATE == 1`, intercambia `F6_A <-> F6_B`; si `GATE == 0`, retiene/rebota sin perder carga.
   * **Sub-paso 2 (Propagación longitudinal síncrona con `Int16Array` de deltas):** Calcula todas las transferencias `emisor -> receptor` acotadas por `cap = 63 - buf[dst]` y las aplica al final del tick (`Δ == 0` exacto).
   * **Sub-paso 3 (Reloj `C9 mod 7` y auditoría):** Avanza `C9` y verifica `totalCharge === initialCharge` y `0 <= buf[i] <= 63`.

---

## 3. Código de Referencia en TypeScript (`luct_bipyramid_648_engine.ts`)

Pasa este bloque íntegro al otro sistema para que lo integre y corra la auditoría automática:

```typescript
// luct_bipyramid_648_engine.ts
// Motor determinista en enteros para grilla bipiramidal de 108 B y octaedro de 648 B (3 toroides).
// Cero flotantes, cero trigonometría, cero saltos de escala, conservación exacta Delta = 0.

export const CONTAINER_BYTES = 108;
export const WALLS_OCTAHEDRON = 6; // 0:+X, 1:-X, 2:+Y, 3:-Y, 4:+Z, 5:-Z
export const TOTAL_BYTES_648 = CONTAINER_BYTES * WALLS_OCTAHEDRON; // 648 B (72 células de 9 B)
export const CELL_MAX_CAP = 63; // 7 x 9

// Índices de fila (0-based para F1..F12)
export const F1 = 0, F2 = 1, F3 = 2, F4 = 3, F5 = 4, F6 = 5;
export const F7 = 6, F8 = 7, F9 = 8, F10 = 9, F11 = 10, F12 = 11;

// Canales disjuntos (C9 = col 8 reservada al reloj mod 7)
export const FWD_COLS = [2, 5, 3] as const; // C3, C6, C4 (ida por surcos)
export const RET_COLS = [0, 1, 6] as const; // C1, C2, C7 (retorno sin pisar la ida)
export const CLOCK_COL = 8;                 // C9

// Rutas completas sin reinicios prematuros
export const PATH_FORWARD = [F1, F2, F3, F4, F6, F8, F9, F10, F11, F5] as const;
export const PATH_RETURN  = [F7, F11, F10, F9, F8, F6, F4, F3, F2, F12] as const;

export interface BipyramidStepResult {
  tick: number;
  totalCharge: number;
  deltaFromInitial: number;
  centerCrossings: number;
  centerBounces: number;
  activeToroid: number; // 0:XY (±X), 1:XZ (±Y), 2:YZ (±Z)
}

export interface BipyramidState {
  buf: Uint8Array;
  initialCharge: number;
  tick: number;
  totalCrossings: number;
  totalBounces: number;
}

export function cellOffset(wall: number, row: number, col: number): number {
  return wall * CONTAINER_BYTES + row * 9 + col;
}

export function createBipyramidState(): BipyramidState {
  return {
    buf: new Uint8Array(TOTAL_BYTES_648),
    initialCharge: 0,
    tick: 0,
    totalCrossings: 0,
    totalBounces: 0,
  };
}

export function computeTotalCharge(buf: Uint8Array): number {
  let total = 0;
  for (let w = 0; w < WALLS_OCTAHEDRON; w++) {
    for (let r = 0; r < 12; r++) {
      for (let c = 0; c < 8; c++) { // C1..C8; excluye C9 (reloj mod 7)
        total += buf[cellOffset(w, r, c)];
      }
    }
  }
  return total;
}

/**
 * Inyección 1 -> 3 en el polo Z+ (F1) repartiendo el residuo exacto (load % 3)
 * para evitar zonas muertas cuando load < 3 o no es múltiplo de 3.
 */
export function injectPole1To3(state: BipyramidState, wall: number, load: number): void {
  const safeLoad = Math.max(0, Math.floor(load));
  const q = Math.floor(safeLoad / 3);
  const rem = safeLoad % 3;
  for (let i = 0; i < 3; i++) {
    const idx = cellOffset(wall, F1, FWD_COLS[i]);
    const add = q + (i < rem ? 1 : 0);
    const nextVal = Math.min(CELL_MAX_CAP, state.buf[idx] + add);
    state.buf[idx] = nextVal;
  }
  state.initialCharge = computeTotalCharge(state.buf);
}

/**
 * Válvula dual T_s en enteros puros (sin flotantes):
 * GATE = 1 si T >= S (paso permeable), GATE = 0 si T < S (saturado / rebote).
 */
export function evalGateTs(occA: number, occB: number): 0 | 1 {
  const a = Math.min(CELL_MAX_CAP, Math.max(0, occA));
  const b = Math.min(CELL_MAX_CAP, Math.max(0, occB));
  const freeA = CELL_MAX_CAP - a;
  const freeB = CELL_MAX_CAP - b;
  const lhs = freeA * freeB * (a + b);
  const rhs = a * b * (freeA + freeB);
  return lhs >= rhs ? 1 : 0;
}

/**
 * Ejecuta 1 tick determinista sobre el octaedro de 648 B (3 toroides).
 * Garantiza: Delta === 0, sin choques en F6, sin bloqueos ni reinicios antes del centro.
 */
export function stepBipyramid648(state: BipyramidState, sabotageSkipSwap = false): BipyramidStepResult {
  const { buf } = state;
  let centerCrossings = 0;
  let centerBounces = 0;

  // SUB-PASO 1: Acoplamiento central F6 del toroide activo (tick % 3)
  const activeToroid = state.tick % 3;
  const wallA = activeToroid * 2;
  const wallB = activeToroid * 2 + 1;

  for (const cols of [FWD_COLS, RET_COLS]) {
    for (const c of cols) {
      const idxA = cellOffset(wallA, F6, c);
      const idxB = cellOffset(wallB, F6, c);
      const occA = buf[idxA];
      const occB = buf[idxB];
      if (occA + occB > 0) {
        const gate = evalGateTs(occA, occB);
        if (gate === 1) {
          buf[idxA] = occB;
          buf[idxB] = occA;
          centerCrossings++;
        } else {
          centerBounces++;
        }
      }
    }
  }

  // SUB-PASO 2: Propagación longitudinal síncrona (doble búfer de deltas)
  const delta = new Int16Array(TOTAL_BYTES_648);

  for (let w = 0; w < WALLS_OCTAHEDRON; w++) {
    // 2a. Ida: F1 -> F2 -> F3 -> F4 -> F6 -> F8 -> F9 -> F10 -> F11 -> F5
    for (let i = 0; i < PATH_FORWARD.length - 1; i++) {
      const rSrc = PATH_FORWARD[i];
      const rDst = PATH_FORWARD[i + 1];
      for (const c of FWD_COLS) {
        const si = cellOffset(w, rSrc, c);
        const di = cellOffset(w, rDst, c);
        const avail = buf[si];
        if (avail > 0) {
          const cap = CELL_MAX_CAP - buf[di];
          const q = avail <= cap ? avail : cap;
          if (q > 0) {
            if (!sabotageSkipSwap) delta[si] -= q; // Control negativo CN1 si sabotageSkipSwap === true
            delta[di] += q;
          }
        }
      }
    }

    // 2b. Transición en polo Z-: F5 (ida) -> F7 (retorno)
    for (let k = 0; k < 3; k++) {
      const si = cellOffset(w, F5, FWD_COLS[k]);
      const di = cellOffset(w, F7, RET_COLS[k]);
      const avail = buf[si];
      if (avail > 0) {
        const cap = CELL_MAX_CAP - buf[di];
        const q = avail <= cap ? avail : cap;
        if (q > 0) {
          if (!sabotageSkipSwap) delta[si] -= q;
          delta[di] += q;
        }
      }
    }

    // 2c. Retorno: F7 -> F11 -> F10 -> F9 -> F8 -> F6 -> F4 -> F3 -> F2 -> F12
    for (let i = 0; i < PATH_RETURN.length - 1; i++) {
      const rSrc = PATH_RETURN[i];
      const rDst = PATH_RETURN[i + 1];
      for (const c of RET_COLS) {
        const si = cellOffset(w, rSrc, c);
        const di = cellOffset(w, rDst, c);
        const avail = buf[si];
        if (avail > 0) {
          const cap = CELL_MAX_CAP - buf[di];
          const q = avail <= cap ? avail : cap;
          if (q > 0) {
            if (!sabotageSkipSwap) delta[si] -= q;
            delta[di] += q;
          }
        }
      }
    }

    // 2d. Cierre en polo Z+: F12 (retorno) -> F1 (ida)
    for (let k = 0; k < 3; k++) {
      const si = cellOffset(w, F12, RET_COLS[k]);
      const di = cellOffset(w, F1, FWD_COLS[k]);
      const avail = buf[si];
      if (avail > 0) {
        const cap = CELL_MAX_CAP - buf[di];
        const q = avail <= cap ? avail : cap;
        if (q > 0) {
          if (!sabotageSkipSwap) delta[si] -= q;
          delta[di] += q;
        }
      }
    }
  }

  // Aplicar deltas atómicamente
  for (let idx = 0; idx < TOTAL_BYTES_648; idx++) {
    if (delta[idx] !== 0) {
      buf[idx] = Math.max(0, Math.min(255, buf[idx] + delta[idx]));
    }
  }

  // SUB-PASO 3: Avanzar reloj modular C9 (mod 7)
  for (let w = 0; w < WALLS_OCTAHEDRON; w++) {
    for (let r = 0; r < 12; r++) {
      const c9 = cellOffset(w, r, CLOCK_COL);
      buf[c9] = (buf[c9] + 1) % 7;
    }
  }

  state.tick++;
  state.totalCrossings += centerCrossings;
  state.totalBounces += centerBounces;

  const totalCharge = computeTotalCharge(buf);
  return {
    tick: state.tick,
    totalCharge,
    deltaFromInitial: totalCharge - state.initialCharge,
    centerCrossings,
    centerBounces,
    activeToroid,
  };
}

/**
 * Suite de auto-verificación obligatoria (correr con npx tsx):
 * 1) 4032 ticks con cargas impares/pequeñas -> maxDelta === 0 y cruces > 0
 * 2) Frontera saturada (> 63) -> bounces > 0 y crossings === 0
 * 3) Control negativo CN1 (sin SWAP) -> delta !== 0 detectado
 */
export function runBipyramid648Audit() {
  // Caso 1: Permeable en 4032 ticks
  const st = createBipyramidState();
  injectPole1To3(st, 0, 17);
  injectPole1To3(st, 2, 31);
  injectPole1To3(st, 4, 2);

  let maxDelta = 0;
  for (let t = 0; t < 4032; t++) {
    const res = stepBipyramid648(st, false);
    maxDelta = Math.max(maxDelta, Math.abs(res.deltaFromInitial));
  }

  // Caso 2: Frontera saturada (> 63)
  const sat = createBipyramidState();
  for (const c of FWD_COLS) {
    sat.buf[cellOffset(0, F6, c)] = 40;
    sat.buf[cellOffset(1, F6, c)] = 30; // 40 + 30 = 70 > 63
  }
  sat.initialCharge = computeTotalCharge(sat.buf);
  const satRes = stepBipyramid648(sat, false);

  // Caso 3: Control Negativo CN1 (sin SWAP)
  const cn1 = createBipyramidState();
  injectPole1To3(cn1, 0, 12);
  const cn1Res = stepBipyramid648(cn1, true);

  return {
    permeable4032: {
      pass: maxDelta === 0 && st.totalCrossings > 0,
      initialCharge: st.initialCharge,
      finalCharge: computeTotalCharge(st.buf),
      maxDelta,
      totalCrossings: st.totalCrossings,
    },
    saturatedGate: {
      pass: satRes.centerCrossings === 0 && satRes.centerBounces === 3 && satRes.deltaFromInitial === 0,
      crossings: satRes.centerCrossings,
      bounces: satRes.centerBounces,
      delta: satRes.deltaFromInitial,
    },
    cn1BreakDetected: {
      pass: cn1Res.deltaFromInitial !== 0,
      deltaOnBreak: cn1Res.deltaFromInitial,
    },
  };
}
```

---

## 4. Instrucción Directa para Google AI Studio

Pega este archivo junto con el siguiente mensaje en Google AI Studio:

> *"Reemplaza la lógica actual de flujo dentro de las bipirámides por la implementación exacta de `luct_bipyramid_648_engine.ts` incluida en este documento. No uses `Math.cos`, `Math.sin`, `rotateZ3D` ni reinicios por `tick % 24`. Conecta el render 3D únicamente al estado real de `state.buf` (`Uint8Array` de `648 B`). Ejecuta `runBipyramid648Audit()`, `npx tsc --noEmit` y `npm run build`, y muéstrame la salida completa de consola."*
