# Especificación Técnica: Foco Físico 3D, Comparación Binocular y Cruce `ADN20` (Visión × Cámara Calórica)

**Arquitectura de percepción ciega en dos regímenes (2D Global a distancia frente a Foco 3D cercano), codificación dual `ADN_vista × ADN_nucleo` en `NODO_CEREBRO` y desambiguación de Comida `5 × 3` frente a Pocillo de Agua (`forma sello`) con conservación `Δ = 0` (sin modificar `luct-c99`)**

---

## 1. Principio Rector: Sensores Ciegos y Separación 2D Global vs. Foco 3D

En el motor actual ya operan la escala corporal **`30 × 18 cm`** sobre el recinto **`1080 × 1080 cm`** (`36 × 36` celdas de `30 cm`), las cámaras de ojos **`OJO_IZQ` / `OJO_DER`** (`30 × 18 px` → `5 × 3` celdas de `6 × 6 cm`) y la tercera cámara WebGL (**Cámara Calórica** sobre el plano acromático del suelo).

Para evitar proyectar profundidad 3D sobre toda la habitación y lograr que el reconocimiento de objetos nazca del cruce físico de códigos sin reglas semánticas ocultas:

1. **Sensores estrictamente ciegos:** Ni los ojos (`OJO_IZQ`, `OJO_DER`) ni la Cámara Calórica (`NODO_OLFATO_IZQ`, `NODO_OLFATO_DER`) saben qué es un muro, comida o agua. Cada cámara captura únicamente su matriz de luminancia `5 × 3` y la proyecta hacia la cruz ecuatorial `(C5 ∪ F6)` para extraer una huella binaria **`ADN20`** de `20` bits (`0x00000` a `0xFFFFF`).
2. **Régimen 2D Global (largo alcance, sin Foco 3D):** Mientras un objeto o núcleo está lejos y su silueta visual **no** cubre el umbral mínimo de celdas en la grilla `5 × 3`, el sistema **no** calcula profundidad binocular 3D. La Cámara Calórica entrega únicamente orientación plana horizontal (`Izquierda`, `Centro`, `Derecha`) sobre los `10,8 m` del recinto, mientras los ojos esquivan sólidos cercanos.
3. **Régimen 3D «Foco» (alcance físico cercano):** La percepción de profundidad 3D se activa **exclusivamente** cuando un objeto entra en rango físico y su proyección visual cubre el umbral mínimo de la grilla `5 × 3` (`umbralFoco5x3`). Solo dentro de esa ventana física tiene sentido comparar ambos ojos entre sí y cruzar su forma con el código nuclear de la Cámara Calórica.

---

## 2. Definición Geométrica del «Foco» (`5 × 3` a escala `30 × 18 cm`)

Cada ojo captura `30 × 18` píxeles reducidos a una grilla `5 × 3 = 15` celdas, donde cada bit equivale a `6 × 6 cm` en el plano frontal del organismo (`5 × 6 = 30 cm` de ancho por `3 × 6 = 18 cm` de alto).

### 2.1 Condición de Entrada en Foco (Enteros puros, sin trigonometría)

Sea `activosL` la cantidad de bits activos (`0..15`) en la grilla inductiva `L` de `OJO_IZQ` y `activosR` (`0..15`) en `OJO_DER`:

```text
  activosConjuntos = max(activosL, activosR)
  solapamientoLR   = popcount15(grillaL_15b & grillaR_15b)

  focoActivo = (activosConjuntos >= UMBRAL_FOCO_BITS) && (solapamientoLR >= UMBRAL_SOLAPE_MIN)
```

* Valores recomendados en base decimal para calibración inicial:
  * **`UMBRAL_FOCO_BITS = 6`** (al menos `6` de `15` celdas cubiertas, equivalente al `40%` de la ventana frontal `30 × 18 cm`, es decir, un objeto ocupando `~18 × 12 cm` efectivos en retina).
  * **`UMBRAL_SOLAPE_MIN = 3`** (ambos ojos ven simultáneamente al menos `3` celdas equivalentes del mismo objeto).
* **Consecuencia física:** Un objeto pequeño o lejano en el recinto de `10,8 m` genera `1` a `4` bits dispersos: **no entra en foco 3D** y se trata en **2D global**. En cuanto el escarabajo se acerca hasta cubrir `>= 6` bits en `5 × 3` con solape binocular `>= 3`, el objeto **entra en Foco 3D**.

### 2.2 Comparación Binocular en Foco (`OJO_IZQ` frente a `OJO_DER`)

Únicamente cuando `focoActivo == true`, el **Cerebro Mayor** evalúa la disparidad horizontal y de densidad entre ambos ojos usando enteros puros:

| Magnitud Binocular | Fórmula Entera | Significado Físico en Foco |
| :--- | :--- | :--- |
| **Centroide columna Izq (`cxL`)** | `sum(c * filaSumL[c]) / activosL` (en escala `× 10`, `0..40`) | Posición horizontal del objeto en retina izquierda |
| **Centroide columna Der (`cxR`)** | `sum(c * filaSumR[c]) / activosR` (en escala `× 10`, `0..40`) | Posición horizontal del objeto en retina derecha |
| **Disparidad binocular (`dispLR`)** | `cxL - cxR` (con signo) | Proximidad/profundidad real: a menor distancia al frente, mayor convergencia `|dispLR|` |
| **Asimetría de área (`deltaArea`)** | `activosL - activosR` | Inclinación o lateralidad del volumen respecto al eje del escarabajo |
| **Distancia Hamming L/R (`hamLR`)** | `popcount15(grillaL_15b ^ grillaR_15b)` | Grado de diferencia geométrica entre ambas vistas |

Esta lectura binocular alimenta a `NODO_BRECHA` y al **Cerebro Mayor** sin usar `Math.sin`, `Math.cos` ni raycasting de distancia externa.

---

## 3. Doble Firma `ADN20`: `ADN_vista` y `ADN_nucleo`

Ambos canales sensoriales utilizan la misma función de lectura `luct_contenedor_cruz_20b` (`C5` de `12` filas + `F6` de `9` columnas sin repetir `(F6, C5)` = `20` bits, rango `0x00000..0xFFFFF`):

1. **`ADN_vista` (Canal Geométrico Binocular):**
   * Proviene de la proyección conjunta de `OJO_IZQ` y `OJO_DER` sobre `NODO_CEREBRO` (o de la máscara combinada `grillaL_15b | grillaR_15b` al entrar en foco).
   * Codifica la **forma externa** del objeto (muro alto, bloque bajo, sombra en `u = 2`, paquete compacto o borde de pocillo).
2. **`ADN_nucleo` (Canal Calórico / Nuclear):**
   * Proviene de la Cámara Calórica (`30 × 18 px` → `5 × 3` sobre el plano del suelo acromático, `croma = 0`) proyectada sobre un contenedor auxiliar de lectura o sobre los puertos `NODO_OLFATO_IZQ` / `NODO_OLFATO_DER`.
   * Codifica la **firma interna de emisión** en el núcleo oscuro `5 × 3`:
     * **Comida (`paquete 5 × 3`):** bloque compacto de `15` bits (`0x7FFF` en ventana `5 × 3`, que decrece `1 a 1` al ser absorbido por `SWAP`).
     * **Pocillo de Agua (`forma sello 5 × 3`):** patrón fijo en anillo/marco de `12` bits externos con `3` celdas centrales vacías (`0b11111_10001_11111` = `0x7E3F` en `5 × 3`, distinto al bloque lleno de comida y al fondo vacío `0x0000`).
     * **Muro o Sombra neutra:** emisión nuclear nula (`ADN_nucleo == 0x00000`).

---

## 4. El Cruce `ADN_vista × ADN_nucleo` en el Cerebro Mayor

En lugar de que cada cámara decida por separado, el **Cerebro Mayor** cruza ambas huellas mediante una **clave compuesta de `40` bits** (o par `(adnVista, adnNucleo)`) consultada con tolerancia entera por distancia de Hamming (`hammingDistanceAdn20` en `luct_ports_engine.ts` y `diccionarioExterno.ts`):

```ts
export interface FirmaCruzada3D {
  adnVista: number;      // 20 bits (0x00000..0xFFFFF)
  adnNucleo: number;     // 20 bits (0x00000..0xFFFFF)
  dispBinocular: number; // |cxL - cxR| en foco (profundidad)
  enFoco3D: boolean;     // true si activosConjuntos >= 6 && solapamientoLR >= 3
}
```

### 4.1 Tabla de Reconocimiento Emergente (Sin Coordenadas ni Etiquetas Hardcodeadas)

| Estado en Foco | `ADN_vista` (Ojos L/R) | `ADN_nucleo` (Cámara Calórica) | Complemento Resuelto en Cerebro Mayor | Acción Habilitada (según Compuerta Fisiológica) |
| :--- | :--- | :--- | :--- | :--- |
| **Objeto Sólido / Muro** | Activo en `u = 0, 1` (`> 0`) | `0x00000` (nulo) | **Obstáculo inerte** | Esquiva por `C3 / C6` o barrido de ruta alternativa (`gate = 0`) |
| **Refugio de Sombra** | Libre en `u = 0, 1`; oscuro en `u = 2` (`<= 110`) | `0x00000` (nulo) | **Sombra habitable** | Si `hambre_gate == 0 && sed_gate == 0`: entrar y detenerse (`0,00 m/s`) |
| **Comida (`5 × 3`)** | Forma baja compacta en `u = 2` | Firma `ADN_nucleo_COMIDA` (patrón sólido `5 × 3`) | **Fuente calórica `SWAP`** | Si `hambre_gate == 1`: centrar en foco, detener marcha y absorber `1 a 1` (`1 × 6 = 6` u/s) |
| **Pocillo de Agua (`Sello`)** | Forma baja con borde en `u = 2` | Firma `ADN_nucleo_AGUA` (patrón sello en anillo `5 × 3`) | **Fuente hídrica (`Forma Sello`)** | Si `sed_gate == 1`: centrar en foco, detener marcha y beber hasta cerrar `Agua = 108` |
| **Lejos (Sin Foco 3D)** | Disperso (`< 6` bits en `5 × 3`) | Gradiente direccional (`Izq / Centro / Der`) | **Orientación 2D Global** | Girar hacia el flanco de la necesidad activa sin activar profundidad 3D |

> **Regla de no-ceguera:** Si el escarabajo está en foco frente al **Pocillo de Agua** (`ADN_nucleo_AGUA`) pero solo tiene hambre (`hambre_gate == 1, sed_gate == 0`), el Cerebro Mayor **reconoce** el sello pero **no** dispara la parada de consumo: sigue orientándose hacia la firma de comida. Ninguna cámara se apaga ni recorta su lectura.

---

## 5. Circuitos Fisiológicos Conservados (`Δ = 0`) y Arbitraje de Necesidades

Se mantienen dos circuitos independientes y estrictamente conservados (ninguno inyecta carga directamente en `(F6, C5)` de `NODO_CEREBRO` para no disparar falsos `FRENAR_ESQUIVAR`):

1. **Circuito Energético (Comida):**
   * `estomago_masa + reserva_comida = 108` (`Δ = 0`).
   * `hambre_gate = 1` cuando `estomago_masa <= 48`; cierra a `0` al alcanzar `108`.
   * Consumo sincronizado `20 : 21` (`1` bloque por `20` ticks = `1,0 s`, aportando `6` unidades por bloque hasta completar `108`; los bloques sobrantes de la grilla `5 × 3` permanecen en el sitio con `Δ = 0`).
2. **Circuito Hídrico (Agua):**
   * `agua_masa + reserva_agua = 108` (`Δ = 0`).
   * `sed_gate = 1` cuando `agua_masa <= 48`; cierra a `0` al alcanzar `108`.
   * Al entrar en foco sobre la **forma sello `5 × 3`** con `sed_gate == 1`, la marcha se detiene (`0,00 m/s`) y transfiere carga desde `reserva_agua` hacia `agua_masa` en ciclos síncronos de `20` ticks (`1,0 s`), conservando `108`.

### 5.1 Arbitraje cuando Hambre y Sed Compiten (`Tensión Estructural`)

Cuando `hambre_gate == 1` y `sed_gate == 1` simultáneamente, el Cerebro Mayor prioriza el canal con mayor déficit usando enteros puros (o la relación de Tensión Estructural `(A × B) / (A + B)`):

```text
  deficitComida = 108 - estomago_masa
  deficitAgua   = 108 - agua_masa

  prioridad = (deficitAgua > deficitComida) ? 'AGUA' : 'COMIDA'
```

Si la necesidad prioritaria queda bloqueada en foco (`gate = 0` por muro) mientras la secundaria está libre en la Cámara Calórica, el barrido de cabeza (`-60°` a `+60°`) puede conmutar hacia el canal secundario sin quedarse atrapado.

---

## 6. Modificaciones Mínimas sobre el Código Existente (Sin Tocar C99)

1. **`luct-c99/luct_automata.h` y `luct-c99/luct_automata.c`:** **Intactos** (mismo SHA-256).
2. **`src/kernel/luct_ports_engine.ts`:**
   * Agregar cálculo de `Foco3DState` (`enFoco`, `activosL`, `activosR`, `solapamientoLR`, `dispLR`) sobre las grillas `5 × 3` de `OJO_IZQ` y `OJO_DER`.
   * Extraer `adnVista` (cruz `20` bits de proyección visual) y `adnNucleo` (cruz `20` bits de la Cámara Calórica `5 × 3`).
   * Incorporar el segundo circuito conservado `agua_masa + reserva_agua = 108` (`Δ = 0`, `sed_gate`).
3. **`src/kernel/diccionarioExterno.ts`:**
   * Extender el diccionario para indexar entradas cruzadas `(adnVista, adnNucleo)` con búsqueda por `hammingDistanceAdn20 <= maxToleranciaBits` (por defecto `2` bits), diferenciando `MURO`, `SOMBRA`, `COMIDA_5X3` y `AGUA_SELLO_5X3`.
4. **`src/components/Escarabajo3DDotFlyViewport.tsx`:**
   * Proyectar simultáneamente en el plano de la Cámara Calórica (invisible a `eyeCamL/R`) el núcleo de **Comida (`5 × 3` sólido)** y el núcleo de **Pocillo de Agua (`5 × 3` forma sello en anillo)** en escala acromática pura (`croma = 0`).
   * Mostrar en el panel izquierdo el estado en vivo: `Régimen: 2D GLOBAL | FOCO 3D`, `ADN_vista`, `ADN_nucleo`, `Disparidad L/R`, `Objeto Cruzado` y los dos medidores `Estómago (108)` y `Agua (108)`.

---

## 7. Matriz de Verificación y Controles Negativos Obligatorios

### 7.1 Pruebas Funcionales (`P1–P4`)

* **`P1` (Régimen 2D Global a distancia):** Con la comida o el agua a `> 3,5 m`, `activosConjuntos < 6`: `focoActivo == false`, no se computa disparidad 3D y la Cámara Calórica solo entrega dirección horizontal (`Izq / Centro / Der`).
* **`P2` (Activación de Foco 3D):** Al acercarse a `< 1,0 m` hasta cubrir `>= 6` bits en `5 × 3` con `solapamientoLR >= 3`: `focoActivo == true`, se activa la lectura de profundidad `dispLR` y el cruce `ADN_vista × ADN_nucleo`.
* **`P3` (Desambiguación Comida vs. Agua vs. Muro):** Con `ADN_vista` activo en foco:
  * Si `ADN_nucleo == 0x00000` → clasifica `MURO` (esquiva).
  * Si `ADN_nucleo` coincide con patrón sólido `5 × 3` → clasifica `COMIDA_5X3` (absorbe `1 a 1` si `hambre_gate == 1`).
  * Si `ADN_nucleo` coincide con patrón sello `5 × 3` → clasifica `AGUA_SELLO_5X3` (hidrata `Agua + Reserva_Agua = 108` si `sed_gate == 1`).
* **`P4` (Conservación Dual `Δ = 0`):** Tras `420` y `1260` ticks con consumo de comida, bebida y metabolismo activo, `estomago_masa + reserva_comida == 108` y `agua_masa + reserva_agua == 108` con `Δ = 0` en ambos circuitos.

### 7.2 Controles Negativos (`CN1–CN3`)

* **`CN1` (Cámara Calórica deshabilitada):** Si se anula la entrada de la Cámara Calórica (`ADN_nucleo = 0`), el organismo en foco no puede distinguir comida ni agua de un obstáculo bajo y no inicia absorción.
* **`CN2` (Foco 3D forzado a `false`):** Si se bloquea la comparación binocular, el organismo mantiene orientación 2D pero pierde la lectura de profundidad `dispLR` para centrar el contacto `1 a 1`.
* **`CN3` (Integridad del núcleo C99):** Verificar que `luct-c99/luct_automata.h` (`SHA-256 3244d524...`) y `luct-c99/luct_automata.c` (`SHA-256 fe35ea59...`) permanecen idénticos y que `tsc --noEmit` y las suites previas (`AUDIT`, `CAL`, `CN`, `GEP`, `VALVE`) siguen pasando sin errores.
