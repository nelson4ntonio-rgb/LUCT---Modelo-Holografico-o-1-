# Especificación de la Grilla Espejo Programable (GEP)
**Capa de programación lineal, moldeable y visual sobre el núcleo `luct-c99` (sin modificar el motor)**

---

## 1. La idea explicada en simple (sin enredos internos)

El motor interno (`luct_automata.c`) es como una **caja de cambios cerrada**: por dentro tiene `12 × 9 = 108` bytes plegados, un reloj en `C9`, ductos en `C3/C6` y una válvula en `F6`. Funciona perfecto y conserva `Δ = 0`, pero **programar directo ahí adentro es incómodo** porque hay que recordar qué fila está despierta y qué columna es ducto.

La **Grilla Espejo Programable (GEP)** es una **hoja cuadriculada plana que pones por encima** para programar a tu gusto, como armar bloques de LEGO:

1. **Tú dibujas en plano (`X, Y`):** Creas una grilla del tamaño que quieras (por ejemplo `16 × 16` o `32 × 32`).
2. **Armas «Cajas» (sub-grillas anidadas):** Encierras un rectángulo de celdas y le pones un nombre (ej. `Ojo_Izq`, `Cerebro`, `Filtro_A`). Por cada caja que dibujas, el traductor crea **1 nodo real** en el motor (`LuctRed`, hasta `64` nodos).
3. **Marcas Entradas (`IN`) y Salidas (`OUT`):**
   * Donde pintas **`IN`**, tú metes un `1` (un punto de luz, un dato o una forma).
   * Donde pintas **`OUT`**, tú lees la respuesta que devolvió el motor.
4. **Tiras «Cables» entre Cajas:** Conectas el `OUT` de una caja con el `IN` de otra (hasta `128` cables).

**Regla de oro:** El motor C99 **no se toca ni una línea**. La GEP solo **traduce** tu dibujo plano a llamadas limpias del motor y te devuelve los resultados a tu tablero plano.

---

## 2. Cómo se ve en pantalla (las 3 capas)

```text
  [1. TU GRILLA ESPEJO (PLANA Y LIBRE)]
  ┌─────────────────────────────────────────┐
  │  Caja: Ojo_Izq      Caja: Ojo_Der       │
  │  [IN][IN][ ]        [ ][IN][IN]         │
  │  [ ][OUT] ───cable──► [IN_C5] ◄──cable──┤
  │                       Caja: Cerebro     │
  │                 [OUT_C3] [OUT_F6] [OUT_C6]
  └──────────────────────┬──────────────────┘
                         │  (Traductor GEP: escala ×9, 4 sub-ticks)
                         ▼
  [2. MOTOR LUCT-C99 INTACTO (LuctRed)]
  Nodo 0 (108 B) ──► Nodo 2 (108 B) ◄── Nodo 1 (108 B)
  (Δ = 0 garantizado, C9 intocable, F7 protegida)
```

---

## 3. Las 4 piezas que necesitas para programarla (Estructura de Datos)

Si quieres programarla tú mismo en **TypeScript / JavaScript** (o pasársela al sistema web), solo necesitas estos **4 moldes simples**:

```ts
// 1. Qué rol cumple cada casilla que pintas en tu Grilla Espejo
export type TipoCeldaGEP =
  | 'VACIO'      // No hace nada
  | 'IN'         // Aquí inyectas datos (ej. 1 = punto de luz / dato)
  | 'OUT_F6'     // Aquí lees el disparo principal (F6, C5)
  | 'OUT_C3'     // Aquí lees cuánto salió hacia la izquierda (ducto C3)
  | 'OUT_C6'     // Aquí lees cuánto salió hacia la derecha (ducto C6)
  | 'OUT_ADN20'; // Aquí lees la firma de 20 bits de la Cruz ADN (C5 ∪ F6)

// 2. Una "Caja" (sub-grilla) dibujada dentro de tu tablero
export interface CajaGEP {
  id: string;               // Nombre corto, ej: "cerebro"
  nodoIndex: number;        // Índice real en LuctRed (0..63)
  filaInicio: number;       // Dónde empieza en tu tablero plano
  colInicio: number;
  alto: number;             // Cuántas filas ocupa en tu tablero
  ancho: number;            // Cuántas columnas ocupa en tu tablero
  modoInicio: 'N1_ELASTICO' | 'N6_COMPLETO';
  modoF7: 'PEDAL_ACTIVO' | 'GUARDA_00';
  pesoPorBit: number;       // Recomendado: 9 (1 punto tuyo = 9 unidades en motor)
}

// 3. Un "Cable" que une la salida de una caja con la entrada de otra
export interface CableGEP {
  desdeCajaId: string;
  puertoOrigen: 'F6_C5_OUT' | 'C3' | 'C6';
  haciaCajaId: string;
  puertoDestino: 'C5_IN' | 'C3' | 'C6';
}

// 4. Tu Grilla Espejo completa
export interface GrillaEspejoGEP {
  nombre: string;
  filasTotales: number;
  colsTotales: number;
  subTicksPorPaso: number;  // Recomendado: 4 (da tiempo a que cruce la onda)
  cajas: CajaGEP[];
  cables: CableGEP[];
  // Matriz plana de lo que pintaste: celdas[fila][col]
  celdas: {
    tipo: TipoCeldaGEP;
    cajaId: string | null;
    valorEntrada: number;   // Lo que tú metes (0 o 1, o un entero)
    valorSalida: number;    // Lo que el motor te devuelve aquí
  }[][];
}
```

---

## 4. El Traductor (los 3 candados para que nunca falle)

Para evitar el bug que tenía el escarabajo (donde los pulsos eran muy chicos o no alcanzaban a cruzar antes de moverse), el traductor entre tu **Grilla Espejo** y el motor **`LuctRed`** aplica estas `3` reglas automáticas:

### Regla 1: No tocar zonas prohibidas del motor
* Tú pintas `IN` en cualquier celda dentro de tu **Caja**.
* El traductor **nunca** escribe en la columna temporal `C9` ni en la fila `F7` (si la caja está en `GUARDA_00`). Siempre convierte tu celda `IN` a la columna `C5` (`4`) de la fila activa que corresponda (`F6` por defecto si es `N1`, o repartida en filas activas si es `N6`), usando `luct_red_inyectar`.

### Regla 2: Escala automática (`1` lógico → `9` del motor)
* En tu Grilla Espejo tú solo piensas en `0` y `1` (encendido / apagado).
* El traductor multiplica tu `1` por `caja.pesoPorBit` (por defecto **`9`**). Así, una forma pequeña de `4` o `6` celdas alcanza limpiamente los umbrales reales del motor (`36` y `54`) y hace disparar `OUT_F6`.

### Regla 3: Sub-ticks por cada paso tuyo
* Cuando tú presionas **"Ejecutar 1 Paso"** en tu Grilla Espejo:
  1. **Carga:** El traductor copia todos tus `IN` hacia el motor.
  2. **Motor:** Corre `subTicksPorPaso` veces (por defecto **`4`**) la función `luct_red_step`.
  3. **Lectura:** El traductor copia los resultados de cada nodo (`out_f6_c5`, `flujo_c3_acum`, `flujo_c6_acum` y `luct_contenedor_cruz_20b`) a tus casillas `OUT_*` para que las veas iluminadas en tu tablero plano.

---

## 5. Tutorial paso a paso para novatos (en código simple)

Así es como tú mismo puedes usar la GEP sin saber nada de punteros ni memoria C99:

### Paso A: Creas una plantilla vacía
```ts
function crearGEP(filas: number, cols: number): GrillaEspejoGEP {
  const celdas = Array.from({ length: filas }, () =>
    Array.from({ length: cols }, () => ({
      tipo: 'VACIO' as TipoCeldaGEP,
      cajaId: null,
      valorEntrada: 0,
      valorSalida: 0,
    }))
  );
  return {
    nombre: 'Mi primera GEP',
    filasTotales: filas,
    colsTotales: cols,
    subTicksPorPaso: 4,
    cajas: [],
    cables: [],
    celdas,
  };
}
```

### Paso B: Agregas una Caja y marcas dónde entran y salen datos
```ts
function agregarCaja(gep: GrillaEspejoGEP, caja: CajaGEP) {
  if (gep.cajas.length >= 64) throw new Error('Máximo 64 cajas (límite LuctRed)');
  gep.cajas.push(caja);
  for (let f = caja.filaInicio; f < caja.filaInicio + caja.alto; f++) {
    for (let c = caja.colInicio; c < caja.colInicio + caja.ancho; c++) {
      gep.celdas[f][c].cajaId = caja.id;
    }
  }
}

function pintarCelda(gep: GrillaEspejoGEP, f: number, c: number, tipo: TipoCeldaGEP) {
  gep.celdas[f][c].tipo = tipo;
}
```

### Paso C: Ejecutas un paso (el bucle completo en 25 líneas)
```ts
function ejecutarPasoGEP(gep: GrillaEspejoGEP, red: MotorLuctRed) {
  // 1. Limpiar lecturas anteriores
  for (let f = 0; f < gep.filasTotales; f++) {
    for (let c = 0; c < gep.colsTotales; c++) {
      gep.celdas[f][c].valorSalida = 0;
    }
  }

  // 2. Empujar todas tus entradas IN hacia el motor (con escala × pesoPorBit)
  for (const caja of gep.cajas) {
    for (let f = caja.filaInicio; f < caja.filaInicio + caja.alto; f++) {
      for (let c = caja.colInicio; c < caja.colInicio + caja.ancho; c++) {
        const celda = gep.celdas[f][c];
        if (celda.tipo === 'IN' && celda.valorEntrada > 0) {
          const filaDestino = caja.modoInicio === 'N1_ELASTICO' ? 5 : ((f - caja.filaInicio) % 12);
          // Nunca inyecta en F7 si es GUARDA_00 (el motor ya la protege, pero filtramos aquí también)
          const filaSegura = (caja.modoF7 === 'GUARDA_00' && filaDestino === 6) ? 7 : filaDestino;
          red.inyectar(caja.nodoIndex, filaSegura, celda.valorEntrada * caja.pesoPorBit);
        }
      }
    }
  }

  // 3. Dejar trabajar al motor los sub-ticks necesarios
  for (let t = 0; t < gep.subTicksPorPaso; t++) {
    red.step();
  }

  // 4. Reflejar las salidas del motor de vuelta en tus casillas OUT
  for (const caja of gep.cajas) {
    const estado = red.leerEstadoNodo(caja.nodoIndex);
    for (let f = caja.filaInicio; f < caja.filaInicio + caja.alto; f++) {
      for (let c = caja.colInicio; c < caja.colInicio + caja.ancho; c++) {
        const celda = gep.celdas[f][c];
        if (celda.tipo === 'OUT_F6')    celda.valorSalida = estado.outF6C5;
        if (celda.tipo === 'OUT_C3')    celda.valorSalida = estado.flujoC3;
        if (celda.tipo === 'OUT_C6')    celda.valorSalida = estado.flujoC6;
        if (celda.tipo === 'OUT_ADN20') celda.valorSalida = estado.cruz20Bits;
      }
    }
  }
}
```

---

## 6. Ejemplo práctico: el Escarabajo armado con GEP en 15 líneas

Con esto reemplazas el cableado complejo por `3` cajas fáciles de leer en una grilla de `12 × 12`:

```ts
const gep = crearGEP(12, 12);

// 1. Tres cajas anidadas en tu tablero plano
agregarCaja(gep, {
  id: 'ojo_izq', nodoIndex: 0, filaInicio: 0, colInicio: 0, alto: 4, ancho: 4,
  modoInicio: 'N1_ELASTICO', modoF7: 'PEDAL_ACTIVO', pesoPorBit: 9
});
agregarCaja(gep, {
  id: 'ojo_der', nodoIndex: 1, filaInicio: 0, colInicio: 6, alto: 4, ancho: 4,
  modoInicio: 'N1_ELASTICO', modoF7: 'PEDAL_ACTIVO', pesoPorBit: 9
});
agregarCaja(gep, {
  id: 'cerebro', nodoIndex: 2, filaInicio: 5, colInicio: 2, alto: 6, ancho: 6,
  modoInicio: 'N1_ELASTICO', modoF7: 'PEDAL_ACTIVO', pesoPorBit: 9
});

// 2. Pones los cables (exactamente los de LuctRed)
gep.cables.push(
  { desdeCajaId: 'ojo_izq', puertoOrigen: 'F6_C5_OUT', haciaCajaId: 'cerebro', puertoDestino: 'C5_IN' },
  { desdeCajaId: 'ojo_der', puertoOrigen: 'F6_C5_OUT', haciaCajaId: 'cerebro', puertoDestino: 'C5_IN' }
);

// 3. Pintas dónde entran los puntos de luz de cada ojo y dónde lees la decisión
pintarCelda(gep, 1, 1, 'IN');        // Entrada ojo izquierdo
pintarCelda(gep, 3, 2, 'OUT_F6');    // Salida ojo izquierdo
pintarCelda(gep, 1, 7, 'IN');        // Entrada ojo derecho
pintarCelda(gep, 3, 8, 'OUT_F6');    // Salida ojo derecho

pintarCelda(gep, 8, 2, 'OUT_C3');    // Giro izquierda (C3)
pintarCelda(gep, 8, 5, 'OUT_F6');    // Alerta de choque frontal (F6)
pintarCelda(gep, 8, 7, 'OUT_C6');    // Giro derecha (C6)
pintarCelda(gep, 10, 5, 'OUT_ADN20'); // ID ciego de 20 bits para el diccionario
```

**Qué ganas con esto:**
* Si ves que el escarabajo choca, miras `celdas[8][5].valorSalida` (`OUT_F6`): si está en `0`, ves al instante si falló la entrada en `ojo_izq` (`1, 1`) o si faltó `pesoPorBit` / `subTicksPorPaso`, sin tener que abrir `108` celdas internas.
* Si quieres construir otro experimento (un sumador, un filtro de formas o una red de `10` nodos), solo creas otro tablero con `crearGEP` y conectas tus cajas.

---

## 7. Puente directo hacia C99 (`luct_automata.h`)

Para que la interfaz web y el código en silicio hablen el mismo idioma, cada campo de la GEP mapea directamente al contrato único ya auditado:

| Elemento en GEP (UI) | Equivalente exacto en `luct_automata.h` |
| :--- | :--- |
| Lista de `CajaGEP` (`1..64`) | `luct_red_init(&red, num_nodos, cfg)` (`LUCT_MAX_NODOS = 64`) |
| `modoInicio` + `modoF7` | `luct_config_default(LuctStartMode, LuctF7Mode)` |
| Lista de `CableGEP` (`1..128`) | `luct_red_conectar(&red, orig, LuctPuerto, dest, LuctPuerto)` (`LUCT_MAX_ENLACES = 128`) |
| Celdas `IN` (`valorEntrada * pesoPorBit`) | `luct_red_inyectar(&red, nodoIndex, filaSegura, q)` |
| `subTicksPorPaso` ciclos | Bucle `for (t = 0; t < subTicks; t++) luct_red_step(&red);` |
| Celdas `OUT_F6` / `OUT_C3` / `OUT_C6` | `red.nodos[i].out_f6_c5`, `flujo_c3_acum`, `flujo_c6_acum` |
| Celdas `OUT_ADN20` | `luct_contenedor_cruz_20b(&red.nodos[i])` |

> **Botón «Exportar a C99»:** Como la GEP solo guarda cajas, cables y posiciones `IN/OUT`, la UI puede generar automáticamente un archivo `mi_programa_gep.c` con las llamadas exactas a `luct_red_init`, `luct_red_conectar` y `luct_red_inyectar` para compilarlo directo con `luct_automata.c`.

---

## 8. Criterios mínimos de validación de la pestaña GEP (`5 / 5 PASS`)

1. **`T_GEP_SIN_TOCAR_MOTOR`:** La GEP llama exclusivamente a la API pública del motor (`init`, `conectar`, `inyectar`, `step`, lectura de estado); no contiene lógica de flujo propia.
2. **`T_GEP_CONSERVACION_DELTA0`:** Tras inyectar `1`s en cualquier conjunto de celdas `IN` y correr `420` pasos, la masa total del motor sigue cumpliendo `Δ = 0`.
3. **`T_GEP_ESCALADO_PULSO`:** Inyectar `valorEntrada = 1` en `6` celdas `IN` con `pesoPorBit = 9` alcanza `54` unidades y dispara `OUT_F6 > 0` en `<= 4` sub-ticks.
4. **`T_GEP_ESCARABAJO_3_CAJAS`:** El ejemplo de `3` cajas (`ojo_izq`, `ojo_der`, `cerebro`) dispara asimetría en `OUT_C3` vs `OUT_C6` cuando solo entra luz por un ojo, y dispara `OUT_F6` cuando entran ambos.
5. **`T_GEP_EXPORT_JSON_C99`:** El tablero dibujado se guarda y recarga en JSON sin perder cajas ni cables, y genera un bloque C99 compilable con `luct_automata.c`.
