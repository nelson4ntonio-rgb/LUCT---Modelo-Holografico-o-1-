# Especificación de Pestaña 2 (Fase 2): Tablero Espacial Pasivo y Proyección Visual `1:1` (`Vista → Cerebro`)

## 1. Propósito de la Fase 2

Esta pestaña conecta el chasis anatómico construido en la **Pestaña 1 (`InsectoContenedor`)** con un **tablero espacial cartesiano pasivo**, para demostrar que el escarabajo:

1. **Capta formas puras sin etiquetas (`1 bit = 1 punto de luz`):** proyecta un rectángulo frontal del tablero directamente sobre `ojo_izq` y `ojo_der`, sin reescalar ni recibir nombres de objetos.
2. **Hace viajar los bits hacia la Cruz ADN `(C5, F6)`:** los pulsos entran por los ojos, circulan por el telar y se acomodan en los **`20 bytes` de `(C5, F6)`** dentro de `cerebro`, generando un código binario único (`ID`).
3. **Separa capas reales de percepción:** la Vista copia únicamente materia sólida (`tipo = 1`) e **ignora por completo las partículas de olor (`tipo = 2`)**, probando que no existe un escáner global leyendo el mapa.
4. **Prueba su lectura contra un diccionario ciego:** el motor del escarabajo reporta únicamente códigos binarios; una tabla externa de inspección humana traduce esos códigos a nombres para verificar que la forma capturada coincide sin que el insecto conozca el diccionario.

> **Alcance explícito:** En esta fase todavía no se activa la homeostasis de hambre (`estomago`) ni el olfato. Para permitir que el escarabajo recorra el tablero mientras se valida la visión, se incluye un **«Motor Basal Temporal»** etiquetado abiertamente en la interfaz (y reemplazable en la Fase 3).

---

## 2. El Tablero Espacial Pasivo (`64 × 64`)

El tablero es únicamente una cuadrícula cartesiana de **`64 × 64` celdas** (`4.096` casillas) que almacena el estado del entorno y lo dibuja en pantalla. **No calcula rutas, no ejecuta `A*` ni entrega coordenadas de obstáculos al cerebro.**

### Tipos de celda en el tablero
* `0 — Vacío`: espacio transitable.
* `1 — Materia sólida`: bloques, muros o formas de prueba. **Visible para `Vista`.**
* `2 — Partícula de olor (gas)`: celdas sueltas colocadas para prueba de aislamiento de capas. **Invisible para `Vista`** (reservada para la capa de Olfato en Fase 3).

### Estado espacial del Escarabajo sobre el tablero
* Posición `(x, y)` entera dentro de `[0..63, 0..63]`.
* Orientación discreta en `4` rumbos cardinales: `0 = Norte (▲)`, `1 = Este (►)`, `2 = Sur (▼)`, `3 = Oeste (◄)`.

---

## 3. Regla de Proyección Simétrica `1:1` (`Ojos ↔ Tablero`)

El alcance visual del escarabajo depende directamente de la configuración heredada desde la **Pestaña 1**:

* **Profundidad según el Nivel `N` de los ojos (`N1..N6`):**
  * `N1` (`18 B`) = **`2` filas** adelante (`d = 1..2`)
  * `N2` (`36 B`) = **`4` filas** adelante (`d = 1..4`)
  * `N3` (`54 B`) = **`6` filas** adelante (`d = 1..6`)
  * `N4` (`72 B`) = **`8` filas** adelante (`d = 1..8`)
  * `N5` (`90 B`) = **`10` filas** adelante (`d = 1..10`)
  * `N6` (`108 B`) = **`12` filas** adelante (`d = 1..12`)
* **Ancho simétrico de `9` columnas (`w = -4..+4` respecto al eje del escarabajo):**
  * `ojo_izq` lee la mitad izquierda más el eje central (`w = -4..0` → columnas `C1..C5` de su grilla).
  * `ojo_der` lee el eje central más la mitad derecha (`w = 0..+4` → columnas `C5..C9` de su grilla).
  * Si el usuario configuró en la Pestaña 1 una sola grilla `vista_central`, esta lee las `9` columnas completas (`w = -4..+4` → `C1..C9`).

### Regla estricta de copia por celda (por tick)
Para cada fila `f` (`0..filasActivas - 1`, donde `f = 0` es la celda inmediatamente frente a la cabeza en `d = 1`) y cada columna `c` (`0..8`) del campo visual rotado según el rumbo del escarabajo:

```ts
// Copia ciega 1:1 — ignora tipo === 2 (olor) y fuera de bordes
const celdaTablero = leerTablero(px, py); // 0, 1 o 2 (fuera de mapa = 1 sólido)
const bitVisual = (celdaTablero === 1) ? 1 : 0;
```

* Si `bitVisual === 1`, se inyecta `1` punto de luz en la posición `(f, c)` de la grilla óptica correspondiente.
* Las partículas de olor (`celdaTablero === 2`) producen **`bitVisual = 0`**, quedando demostrado que la capa óptica no las percibe.

---

## 4. Viaje del pulso y firma en la Cruz ADN (`Vista → Cerebro`)

1. **Propagación interna en los ojos:** Cada tick, los bits capturados en `ojo_izq` y `ojo_der` convergen hacia su eje central `C5` y descienden hacia su salida **`(F6, C5)`**.
2. **Inyección al `cerebro` (`108 B`):** Las salidas `(F6, C5)` de ambos ojos entran por el puerto `C5` de `cerebro` mediante transferencia conservativa (`SWAP`, `Δ = 0`), distribuyendo la asimetría izquierda/derecha a través de los ductos **`C3`** (izquierda) y **`C6`** (derecha) y la presión vertical en **`F6`**.
3. **Lectura de la firma binaria (`ID` de `20` bits):**
   * Sin leer las `108` celdas, el inspector extrae únicamente los **`20 bytes` de la Cruz ADN `(C5, F6)`** de `cerebro` (`12` celdas de `C5` + `9` de `F6` − intersección `(F6, C5)`).
   * Cada celda de la cruz con carga `> 0` aporta `1` bit activo a una máscara entera de `20` bits (`0x00000 .. 0xFFFFF`).
   * Ese entero es el **`ID` ciego** que reporta el escarabajo en cada estímulo.

---

## 5. Las `3` Formas de Prueba y el Diccionario Global Externo

Para validar que el escarabajo distingue geometrías sin haber recibido etiquetas, el tablero incluye **3 plantillas colocables** (además de un pincel libre de materia sólida y un pincel de partículas de olor):

| Forma de prueba | Geometría en el tablero (`tipo = 1`) | Firma esperada en los ojos y `cerebro` |
| :--- | :--- | :--- |
| **1. Muro Recto** | Barra sólida continua de `9 × 1` (o `9 × 2`) celdas | Satura simétricamente `ojo_izq` y `ojo_der` por igual; carga pareja en `C3` y `C6`, empuje máximo en `F6`. |
| **2. Esquina en `L`** | Brazo frontal de `5` celdas + brazo lateral de `5` celdas | Desequilibra un ojo respecto al otro; dispara asimetría marcada entre `C3` (izq.) y `C6` (der.). |
| **3. Objeto Pequeño** | Bloque compacto aislado de `2 × 2` celdas | Activa solo el eje central `C5` sin llenar las alas laterales (`C2, C8`); `F6` permanece bajo el umbral de saturación. |

### Regla de separación del Diccionario Global
* **Archivo independiente (`diccionarioExterno.ts`):** Contiene el mapa `{ idBinario20b → etiquetaHumana }`, calibrado inicialmente registrando el `ID` que produce cada una de las `3` formas frente al escarabajo.
* **Prohibición de importación:** Ni `ojo_izq`, ni `ojo_der`, ni `cerebro` pueden importar o consultar `diccionarioExterno.ts`. Si el código del insecto compila aislado en un paquete aparte sin el diccionario, debe seguir generando exactamente los mismos `IDs`.

---

## 6. Andamio Temporal y Control Causal (`Botón de Desconexión`)

Para observar el flujo mientras se mueve el insecto y evitar la «trampa del adaptador»:

1. **Motor Basal Temporal (etiquetado en UI):**
   * Avanza `1` celda por tick en la dirección actual cuando la salida `(F6, C5)` del cerebro está por debajo del umbral de saturación.
   * Si `(F6, C5)` dispara saturación por objeto sólido frontal, gira `90°` hacia el ducto con menor carga (`C3` frente a `C6`).
2. **Interruptor causal `Ojos → Cerebro [ON / OFF]`:**
   * Al pasarlo a **`OFF`**, se corta el envío de los enlaces `(F6, C5) → cerebro.C5` manteniendo intacto el motor basal temporal.
   * Permite comprobar visualmente que, sin la señal de los ojos, la bitácora deja de capturar `IDs` y el escarabajo choca contra el muro recto (validación causal equivalente al control de *Fly Dino*).

---

## 7. Diseño de interfaz de la Pestaña 2 (3 paneles)

1. **Panel Izquierdo — Tablero Espacial (`64 × 64`):**
   * Muestra el mapa, el escarabajo y un **rectángulo semitransparente delante de su cabeza** marcando su alcance exacto (`N1..N6 × 9`).
   * Barra superior: `Play / Pausa / +1 Tick`, velocidad, pinceles (`Muro Recto`, `Esquina L`, `Objeto 2×2`, `Materia libre`, `Partícula de Olor`, `Borrador`) e interruptor **`Ojos → Cerebro (ON/OFF)`**.
   * Badge visible: `Motor Basal Temporal activo (Fase 2)`.
2. **Panel Central — Flujo `Ojos → Cerebro` en vivo:**
   * Muestra lado a lado las grillas de **`Ojo Izquierdo`**, **`Ojo Derecho`** y **`Tórax / Cerebro` (`12 × 9`)** iluminando en tiempo real cada `1 bit = 1 punto de luz`, los ductos `C3/C6` en cian y la **Cruz ADN `20 B`** en dorado.
3. **Panel Derecho — Bitácora Ciega vs. Diccionario Externo:**
   * Tabla dividida en dos mitades claras:
     * **Lo que ve el Escarabajo (Ciego):** `Tick` · `ID Binario (20b)` · `Balance C3 vs. C6`.
     * **Lectura Humana (Diccionario Externo):** `Forma reconocida` (`Muro Recto`, `Esquina`, `Objeto Pequeño` o `Patrón nuevo — Calibrar`).

---

## 8. Criterios de validación de la Pestaña 2

1. **`T_PROYECCION_1A1`:** Cambiar el nivel de los ojos en Pestaña 1 (`N1 → N6`) cambia exactamente el rectángulo de alcance en el tablero de `2` a `12` filas sin interpolación.
2. **`T_AISLAMIENTO_CAPA_OLOR`:** Colocar únicamente partículas de olor (`tipo = 2`) dentro del alcance visual mantiene los ojos en `0` y la bitácora sin nuevos `IDs`.
3. **`T_DETERMINISMO_3_FORMAS`:** Colocar a distancia fija `Muro Recto`, `Esquina L` y `Objeto 2×2` produce `3` códigos binarios de `20` bits distintos y 100 % reproducibles entre ejecuciones.
4. **`T_CEGUERA_DICCIONARIO`:** El módulo de simulación del escarabajo no tiene dependencias ni referencias al archivo del diccionario humano.
5. **`T_CORTE_CAUSAL`:** Con el interruptor `Ojos → Cerebro` en `OFF`, los ojos siguen viendo el muro en su grilla local pero `cerebro` no recibe pulsos, la bitácora no registra el `ID` y el escarabajo no esquiva el muro.
