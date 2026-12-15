# Complemento Técnico CV3: Contrato de Inyección, Grilla Dual 5×3, Calibración `pesoPorBit = 6` e Integración en Dos Pestañas

Este documento complementa el informe *Arquitectura de Grillas Intercaladas Inductiva y Capacitiva en el Motor LUCT* cerrando de manera formal las definiciones pendientes de la revisión **CV3** antes de intervenir el código de interfaz y visualización. Mientras el núcleo en C99 (`luct_automata.c` y `luct_automata.h`) permanece congelado e intacto con conservación estricta de masa ($\Delta = 0$), aquí se fija el contrato exacto de acoplamiento para la Capa de Entrada Dual (Grilla Inductiva $L$ y Grilla Capacitiva $C$), la justificación geométrica del módulo base $5 \times 3$, la calibración de escala `pesoPorBit = 6`, la Ficha de Puente de cinco campos congelada y su integración operativa dentro de las dos pestañas existentes del entorno.

---

## 1. Resolución de la Discrepancia CV3 (`54` frente a `108`) y Contrato Oficial de Inyección

La auditoría cruzada entre el informe previo y la implementación congelada de `luct_automata.c` detectó dos lecturas distintas respecto al umbral necesario en el puerto de entrada para obtener un disparo inmediato por `(F6, C5)` en el primer sub-tick ($t = 1$). Resolver esta bifurcación es indispensable para no programar la interfaz sobre supuestos de versiones previas del autómata.

### 1.1 Origen de las Dos Lecturas en el Código

La discrepancia surge de comparar el comportamiento del borrador preliminar (`luct_automata_master.c`) frente a la versión unificada vigente (`luct_automata.c`). En el borrador antiguo, el paso 2 de `automata_step` dividía a la mitad la carga de todas las filas —incluida `F6`— para enviarla hacia los ductos laterales `C3` y `C6`, lo que provocaba un autodrenaje en `F6` y obligaba a inyectar al menos $108\text{ unidades}$ en `C5` para conservar $54$ tras el reparto.

En el núcleo congelado vigente (`luct_automata.c`), esa regla fue corregida: la función `fila_permitida(a, 5)` excluye explícitamente a la fila ecuatorial `F6` (índice `5`) tanto del transporte vertical toroidal (Paso 2) como del reparto de la válvula `C5` hacia `C3` y `C6` (Paso 3). Además, en las filas activas de tránsito, cada ducto recibe $(x \gg 3)$ para $x \ge 8$ (un cuarto entre ambos ductos, no la mitad). En consecuencia, el comportamiento en $t = 1$ depende estrictamente de la fila de inyección y del modo de arranque elegidos.

| Criterio Evaluado | Lectura 1: Núcleo Congelado en `(F6, C5)` con `N6` | Lectura 2: Arranque `N1` o Inyección en Fila de Tránsito |
| :--- | :--- | :--- |
| **Configuración de arranque** | `LUCT_START_COMPLETO_N6` (`nivel = 6`, `mascara_filas = 0xFFF`) | `LUCT_START_ELASTICO_N1` (`nivel = 1`, `0x420`) o inyección en `F1` / `F5` |
| **Comportamiento en Paso 1–3** | `F6` está excluida de Pasos 2 y 3; la carga inyectada permanece íntegra hasta Paso 6 | Paso 1 extrae `q - 27` para abrir `N1 → N2`, o el flujo circula primero por alas `C3/C6` |
| **Umbral mínimo para disparo en $t = 1$** | **$54\text{ unidades}$** (`LUCT_TECHO_F6 = 54`) | Superior a $54$ (del orden de $108$ o varios sub-ticks de acumulación) |
| **Traza exacta con estímulo $54$ en $t = 1$** | Emite $54 - 27 = 27$ por `out_f6_c5`; Paso 7 retorna $6$ a `F5`; quedan $21$ en `F6`, $6$ en `F5` y $27$ emitidos ($\Delta = 0$) | No dispara en $t = 1$; queda retenido en `27` en `F6` abriendo capa elástica |
| **Traza exacta con estímulo $81$ en $t = 1$** | Emite $81 - 27 = 54$ por `out_f6_c5`; quedan $21$ en `F6` y $6$ en `F5` ($\Delta = 0$) | En el borrador antiguo autodrenaba quedando en $35$; en `luct_automata.c` bajo `N1` abre nivel |

### 1.2 Contrato Oficial Adoptado (Opción A)

Para mantener `luct_automata.c` sin modificaciones y garantizar que la capa de puertos (`luct_ports`) opere de forma determinista con la ventana estándar de `4` sub-ticks por paso (`LUCT_PORT_SUBTICKS = 4`), se adopta oficialmente la **Opción A**:

1. **Punto de inyección único:** Toda carga procedente de la Capa de Entrada Dual ($L$ y $C$) se inyecta en la coordenada ecuatorial **`(F6, C5)`** (puerto `C5_IN` en `luct_red_inyectar`).
2. **Modo de inicialización sensorial:** Los nodos que reciben grillas externas se inicializan bajo **`LUCT_START_COMPLETO_N6`** (`12 × 9 = 108 B` activas), respetando el papel del modo `f7_mode` configurado.
3. **Umbral canónico de disparo en $t = 1$:** El umbral mínimo de disparo efectivo es exactamente **`54` unidades** (`TECHO_F6 = 54`), emitiendo `f6_sum - 27` por `out_f6_c5`, conservando `NUCLEO_F6 = 27` antes del retorno adaptativo de Paso 7 (`LUCT_PASO_RETORNO = 6` hacia `F5` en `Modo B` cuando `F4 + F5 <= 60`) y preservando $\Delta = 0$ en cada sub-tick.

---

## 2. Geometría de la Grilla `5 × 3` y Escalado Proporcional en Múltiplos de `15`

La elección de una matriz externa de **$5 \times 3$** ($15\text{ celdas}$) por cada polo frente a mallas arbitrarias como $8 \times 8$ ($64\text{ celdas}$) responde a una congruencia estructural directa con la anatomía fija del contenedor de $12 \times 9 = 108\text{ bytes}$. La grilla externa no necesita medir $12 \times 9$ para acoplarse al núcleo, pero al adoptar $5 \times 3$ su crecimiento escala en múltiplos exactos de la capacidad interna.

### 2.1 Congruencia de los Factores `3`, `5` y `15` con el Contenedor `12 × 9`

Los dos ejes de la grilla `5 × 3` coinciden con las particiones naturales del tablero de $108\text{ bytes}$:

* **Divisibilidad por el factor `3`:** El lado de $3$ unidades divide de forma exacta las $9$ columnas del contenedor ($3$ bloques de $3$ columnas) y las $12$ filas ($4$ bloques de $3$ filas, es decir, $2$ bloques por cada hemisferio de $6$ filas).
* **Correspondencia con el factor `5`:** El lado de $5$ unidades coincide con las **$5$ columnas activas de transporte vertical** definidas en `luct_automata.c` (`active_cols = {C2, C4, C5, C7, C8}`, dejando $4$ columnas complementarias `{C1, C3, C6, C9}` bajo la partición $5 + 4 = 9$) y con las **$5$ filas activas** de cada hemisferio (`F1–F5` en el superior y `F8–F12` en el inferior, totalizando $5 \times 9 = 45\text{ bytes}$ activos por hemisferio).
* **Identidad del Campo `15` ($3 \times 5 = 15$):** En la aritmética *zero-carry* del núcleo, $3 \times 5 = 15$ (`11_2 × 101_2 = 1111_2`, $\max c_k = 1$) corresponde al *Campo de Rescate* ($8^2 - 7^2 = 15$), el cual escala linealmente hasta cubrir toda la zona activa de la matriz de $108\text{ bytes}$.

### 2.2 Tabla de Escalado en Múltiplos de `15` y Par Intercalado `15 × 2`

Al emparejar una grilla inductiva $L$ de $5 \times 3$ con una grilla capacitiva $C$ simétrica de $5 \times 3$ en paridad invertida, la unidad mínima intercalada del sistema completo es **$15 \times 2 = 30\text{ celdas}$**. A partir de esa unidad base, el escalado en múltiplos de $15$ mantiene proporción exacta con los hemisferios y el contenedor completo:

| Escala de Grilla Externa | Celdas Totales | Equivalencia en Matriz `12 × 9` (`108 B`) | Función Arquitectónica en el Sistema |
| :--- | :---: | :--- | :--- |
| **Unidad Base (`5 × 3`, `1` polo)** | $15$ | $1$ bloque elemental (*Campo 15*) | Grilla inductiva $L$ mínima (o grilla capacitiva $C$ mínima) |
| **Par Intercalado Mínimo (`5 × 3 + 5 × 3`)** | $30$ ($15 \times 2$) | Par simétrico $L \oplus C$ | Unidad mínima operativa con polaridad opuesta $(u + v) \bmod 2$ |
| **Hemisferio Activo (`3 × 15`)** | $45$ ($15 \times 3$) | $5\text{ filas} \times 9\text{ columnas} = 45\text{ B}$ | Capacidad activa de un hemisferio (`F1–F5` o `F8–F12`) |
| **Contenedor Activo (`6 × 15`)** | $90$ ($15 \times 6$) | $10\text{ filas activas} \times 9\text{ col.} = 90\text{ B}$ | Capacidad activa total de $1$ contenedor (más $18\text{ B}$ de Celda 0 $= 108\text{ B}$) |

---

## 3. Calibración Definitiva con `pesoPorBit = 6`: Techos `90 / 180` y Salida `63`

La capa de puertos original (`luct_ports`) utilizaba un factor de escala `LUCT_PORT_PESO_BIT = 9` pensado para entradas dispersas en ojos sin grilla fija. Sin embargo, al acoplar la grilla simétrica `5 × 3` bajo la Opción A, mantener `pesoPorBit = 9` lleva el máximo de $1$ grilla llena a $15 \times 9 = 135$ ($270$ en el par), rompiendo la correspondencia directa con el techo activo de $90$ por contenedor y $180$ por pareja dipolar.

Al fijar **`pesoPorBit = 6`** como constante de calibración para la grilla `5 × 3`, todas las cotas del sistema cierran de forma exacta sobre los límites canónicos de `luct_automata.h`:

1. **Techo exacto de `90` por grilla y `180` en el par dual:** Con `pesoPorBit = 6`, una grilla inductiva `5 × 3` completamente activa ($15\text{ bits}$) entrega exactamente $15 \times 6 = 90\text{ unidades}$, igualando los $90\text{ bytes}$ activos del contenedor. El par simétrico completo ($L + C$, $30\text{ bits}$) suma una capacidad total de $30 \times 6 = 180\text{ unidades}$ ($90$ inductivos frente a $90$ capacitivos).
2. **Clavado del techo de salida en `63` (`LUCT_MAX_CARGA_CELDA`):** Al inyectar el pulso máximo de $1$ grilla ($90\text{ unidades}$) en `(F6, C5)` bajo la Opción A, el núcleo dispara exactamente $90 - 27 = 63\text{ unidades}$ por `out_f6_c5`, alcanzando justo el límite máximo de $6\text{ bits}$ por celda ($63 = 9 \times 7$) sin desbordamiento.
3. **Separación nítida entre retención capacitiva y disparo:** Los estados de baja densidad ($1$ a $8$ bits activos, equivalentes a $6$ hasta $48\text{ unidades}$) permanecen por debajo de `TECHO_F6 = 54`, quedando retenidos en el ciclo interno de capacitancia y retorno (`Modo B`). El umbral de disparo en $t = 1$ se alcanza exactamente al activar **`9` bits** ($9 \times 6 = 54$), emitiendo `27` unidades y dejando la reserva `NUCLEO_F6 = 27` antes del retorno de $6$ unidades a `F5`.

| Parámetro de Calibración | Con `pesoPorBit = 9` (Valor Previo) | Con `pesoPorBit = 6` (Calibración `5 × 3`) | Impacto Operativo |
| :--- | :---: | :---: | :--- |
| **Carga por bit activo** | $9$ | $6$ | Escala entera compatible con `div 6` y `54 = 9 × 6` |
| **Bits activos para tocar `TECHO_F6 = 54`** | $6\text{ bits}$ ($6 \times 9 = 54$) | **$9\text{ bits}$** ($9 \times 6 = 54$) | Amplía el rango de retención capacitiva ($1..8$ bits) |
| **Máximo de `1` grilla `5 × 3` ($15\text{ bits}$)** | $135$ | **$90$** | Coincide con los $90\text{ B}$ activos del contenedor |
| **Máximo del par dual `L + C` ($30\text{ bits}$)** | $270$ | **$180$** | Simetría exacta $90 + 90 = 180$ |
| **Emisión máxima `out_f6_c5` ($Q_{\text{máx}} - 27$)** | $108$ | **$63$** | Clava exactamente `LUCT_MAX_CARGA_CELDA = 63` |

---

## 4. Ficha de Puente de 5 Campos Congelada (Anexo de Implementación)

En cumplimiento de la regla de gobernanza del Capítulo 7 (que exige congelar los cinco campos de puente antes de ejecutar o modificar código de interfaz), queda establecida la siguiente Ficha de Puente oficial para la Capa de Entrada Dual sobre `luct_ports`:

| Campo de la Ficha de Puente | Especificación Congelada |
| :--- | :--- |
| **1. Geometría externa de entrada (`L` y `C`)** | Par simétrico mínimo **$5 \times 3$** ($15\text{ celdas}$ en Grilla Inductiva $L$ y $15\text{ celdas}$ en Grilla Capacitiva $C$; $15 \times 2 = 30$ en el par intercalado), escalable en múltiplos exactos de $15$ ($15, 30, 45, 90$). |
| **2. Regla de emparejamiento y filtrado** | Paridad alternada $(u + v) \bmod 2$ con polaridad inversa entre $L$ y $C$, operada mediante filtro diferencial `L XOR C` / $\Delta V$, con soporte opcional de **Lectura Sombra** ($\lvert \text{RGB} - \text{B/N} \rvert$ sin almacenar color) y portadora vibrante $4 \leftrightarrow 5$ o reposo en $0$. |
| **3. Mapeo adimensional (`pesoPorBit`)** | **`pesoPorBit = 6`** ($15 \times 6 = 90$ máximo por polo; $30 \times 6 = 180$ en el par; umbral de disparo en $9\text{ bits} = 54$; emisión máxima $90 - 27 = 63$). |
| **4. Regla de contenedor e invariante ($\Delta = 0$)** | **Opción A:** Inyección en **`(F6, C5)`** bajo **`LUCT_START_COMPLETO_N6`**, con `LUCT_PORT_SUBTICKS = 4` sub-ticks por paso, `luct_automata.c` intacto y verificación continua $\sum \text{masa\_interna} + \sum \text{out\_f6\_c5} == \text{masa\_total\_inyectada}$ ($\Delta = 0$). |
| **5. Regla de lectura, acierto y refutación** | Lectura exclusiva en puertos de salida (`out_f6_c5`, diferencial `C3 - C6`, firma `ADN20` de $20\text{ bits}$ y cadencia de ráfagas en `F6` sobre ventana de pasos). Se refuta automáticamente si $\Delta \neq 0$, si falla cualquier control negativo `CN1..CN4` o si `pesoPorBit = 6` no reproduce los valores exactos para $0, 6, 9$ y $15$ bits. |

---

## 5. Integración Operativa en las Dos Pestañas Existentes

Toda la lógica definida en la Ficha de Puente se integra dentro de las **dos pestañas unificadas** actuales del entorno (`Configurar` y `Operando y Decisiones`), manteniendo la separación arquitectónica de tres capas (*Entrada Dual → Núcleo Fijo LuctRed → Decodificador y Auditoría*) sin añadir pestañas nuevas ni alterar `luct_automata.c`.

### 5.1 Pestaña 1 · Escarabajo · Configurar (Bloque A y Bloque B)

La primera pestaña tiene la función exclusiva de parametrizar, cablear y congelar la Ficha de Puente antes de iniciar una corrida:

* **Bloque A — Capa de Entrada Dual (`L` y `C`):** Permite seleccionar el tamaño de grilla externa en múltiplos de $15$ (por defecto `5 × 3` por polo, par `15 × 2 = 30`), activar la paridad intercalada $(u + v) \bmod 2$ con polaridad inversa, elegir el modo de filtro de entrada (Lectura Sombra $\lvert \text{RGB} - \text{B/N} \rvert$, `XOR` temporal, o binario directo), fijar `pesoPorBit = 6` (con selector visible para verificación frente a $9$) y conmutar el régimen de reposo entre portadora vibrante $4 \leftrightarrow 5$ y reposo absoluto en $0$.
* **Bloque B — Anatomía y Cableado `GEP → LuctRed`:** Configura los nodos de la red (Ojos, Tórax/Cerebro y Patas), fija el modo de arranque **`LUCT_START_COMPLETO_N6`** en los sensores de entrada y el modo de la fila `F7` (`LUCT_F7_PEDAL_ACTIVO` o `LUCT_F7_GUARDA_00`), asigna los enlaces de compuertas (`F6_C5_OUT -> C5_IN`, `C3`, `C6`) y exporta en JSON o texto el manifiesto congelado de la Ficha de Puente de 5 campos junto con la definición C99.

### 5.2 Pestaña 2 · Escarabajo · Operando y Decisiones (Tubería en Vivo y Auditoría)

La segunda pestaña ejecuta en tiempo real la tubería completa paso a paso y concentra en un único panel las lecturas de decisión, los escenarios de validación y los controles negativos:

1. **Tubería por paso de simulación:** El estímulo procedente del Tablero `64 × 64` o de una escena de prueba entra en la **Grilla Inductiva $L$**, se contrasta contra la **Grilla Capacitiva $C$** (espejo de historia mediante $\Delta V$ / `XOR`), convierte los bits activos mediante `pesoPorBit = 6`, inyecta el entero resultante en **`(F6, C5)`** vía `luct_red_inyectar`, ejecuta `LUCT_PORT_SUBTICKS = 4` iteraciones de `luct_red_step` (si el interruptor causal está activo) y extrae únicamente las lecturas públicas del nodo integrador (`out_f6_c5`, `C3`, `C6`, `ADN20` y la cadencia de ráfagas de `F6` acumulada en ventana).
2. **Interruptor causal y panel único de decisión:** Expone el interruptor **`MOTOR ON / MOTOR OFF`** (`motor_activo`) para demostrar dependencia causal del núcleo, muestra la distancia de Hamming sobre `ADN20`, el estado entero decodificado (`ESTADO_REPOSO`, `ESTADO_ARMONICO`, `ESTADO_INARMONICO`), el balance lateral `C3 - C6`, la verificación en vivo de $\Delta = 0$, la batería de controles negativos `CN1..CN4` y los cuatro escenarios de prueba: reposo en `0` / portadora vibrante $4 \leftrightarrow 5$, asimetría izquierda/derecha en `C3` frente a `C6`, pulso frontal con lectura sombra sin almacenar color, y corte causal con `MOTOR OFF`.

---

## 6. Matriz de Calibración Determinista (`0`, `6`, `9` y `15` Bits) y Controles Negativos

Para validar de forma objetiva que la implementación en `luct_ports` y en las dos pestañas cumple exactamente la calibración de `Opción A + grilla 5×3 + pesoPorBit = 6`, el sistema debe reproducir sin desviaciones los cuatro puntos de control de $t = 1$ (en un contenedor `LUCT_START_COMPLETO_N6` bajo `Modo B`, donde `F4 + F5 <= 60` al inicio) y superar los cuatro controles negativos obligatorios.

### 6.1 Puntos Exactos de Calibración en `t = 1` (`pesoPorBit = 6`)

La siguiente tabla fija los valores enteros exactos que deben obtenerse en el primer sub-tick ($t = 1$) al inyectar en `(F6, C5)` desde una grilla `5 × 3` calibrada a `pesoPorBit = 6`:

| Caso de Calibración | Bits Activos en `L ⊕ C` | Carga Inyectada (`bits × 6`) | Disparo `out_f6_c5` en `t = 1` | Retorno Paso 7 a `F5` (`Modo B`) | Saldo en `F6` tras `t = 1` | Verificación $\Delta = 0$ |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- |
| **Reposo absoluto (`0` bits)** | $0$ | $0$ | **$0$** | $0$ | $0$ | $0 + 0 + 0 = 0$ ($\Delta = 0$) |
| **Sub-umbral capacitivo (`6` bits)** | $6$ | $36$ ($< 54$) | **$0$** (retenido) | $6$ | $30$ | $30 + 6 + 0 = 36$ ($\Delta = 0$) |
| **Umbral exacto de disparo (`9` bits)** | $9$ | $54$ ($\ge 54$) | **$27$** ($54 - 27$) | $6$ | $21$ | $21 + 6 + 27 = 54$ ($\Delta = 0$) |
| **Grilla `5 × 3` llena (`15` bits)** | $15$ | $90$ ($\ge 54$) | **$63$** ($90 - 27$) | $6$ | $21$ | $21 + 6 + 63 = 90$ ($\Delta = 0$) |

### 6.2 Controles Negativos Obligatorios (`CN1`–`CN4`)

Ninguna actualización de las pestañas o de `luct_ports` puede darse por aprobada si no detecta las cuatro perturbaciones deliberadas:

1. **Ruptura de conservación `SWAP` (`CN1`):** Alterar una transferencia omitiendo la resta en origen o la suma en destino debe disparar la alarma $\Delta \neq 0$ de inmediato.
2. **Violación de guarda `F7` (`CN2`):** Intentar inyectar masa directa en `F7` bajo modo `LUCT_F7_GUARDA_00` debe desviar la carga a `F8` manteniendo `F7 == 0x00` en todo tick.
3. **Saturación de frontera en enlace (`CN3`):** Superar `occA + occB > 63` en `C3/C6` debe cerrar la compuerta (`gate = 0`) y reflejar el flujo en $2\text{ ticks}$ sin exceder el tope de $6\text{ bits}$.
4. **Corte causal del motor (`CN4`):** Cambiar `motor_activo` a `false` (`MOTOR OFF`) frente a una entrada activa de $9$ o $15\text{ bits}$ debe llevar `out_f6_c5`, `ult_disp_izq` y `ult_disp_der` estrictamente a $0$, probando que la salida depende causalmente del núcleo.
