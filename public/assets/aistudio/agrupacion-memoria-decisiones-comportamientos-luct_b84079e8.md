# Agrupación Nodal, Memoria de Decisiones y Transición a Comportamientos Naturales en la Arquitectura LUCT

El paso de un autómata reactivo básico —capaz de esquivar obstáculos o seguir bordes— hacia un organismo artificial con **comportamientos naturales** exige resolver dos problemas previos sin romper la conservación estricta del núcleo en C99 (`luct_automata.c`): cómo se **agrupa** la información desde los sensores periféricos hasta un centro integrador, y en qué capas se **memorizan las decisiones** sin recurrir a árboles de comportamiento (*behavior trees*), redes neuronales con retropropagación ni coma flotante. Este documento consolida las características arquitectónicas de agrupación, almacenamiento de memoria en tres niveles y desacoplamiento sensorial-motor sobre el motor LUCT, estableciendo la base operativa sobre la cual emergen la intención, el equilibrio homeostático y la exploración autónoma.

---

## 1. Agrupación Jerárquica de Información: De la Célula de `9` Bytes al Cerebro Mayor

En el modelo LUCT, la información no se agrupa mediante punteros dinámicos en *heap* ni listas enlazadas variables, sino por **empaquetamiento posicional en contenedores de tamaño fijo**. Cada nivel jerárquico preserva la conservación entera de masa ($\Delta = 0$) y se alinea con la jerarquía de memoria física del procesador.

### 1.1 Escala de Empaquetamiento y Contención

La arquitectura organiza la materia computacional en cinco escalones concéntricos que permiten escalar desde una unidad motora mínima hasta un cerebro multi-nodal manteniendo un protocolo único de lectura. La siguiente tabla resume los niveles estructurales documentados en el código C99 y en las especificaciones de unificación.

| Nivel Jerárquico | Estructura / Tipo | Tamaño Fijo | Composición Interna | Rol en la Agrupación |
| :--- | :--- | :--- | :--- | :--- |
| **Nivel 0 (Célula)** | `Celula9B` | $9\text{ bytes}$ ($72\text{ bits}$) | $6\text{ B}$ de carga/sectores + $2\text{ B}$ de enlace (`C3`, `C6`) + $1\text{ B}$ de reloj (`C9`) | Unidad motora elemental (por ejemplo, cada una de las $6$ patas `I1..I3`, `D1..D3`). |
| **Nivel L1 (Caché)** | `BloqueL1_64B` | $64\text{ bytes}$ | $7 \times 9\text{ B} = 63\text{ B}$ útiles + $1\text{ B}$ de guarda (`peaje_c0`) | Alineación exacta a línea de caché L1 sin *cache-line splits*. |
| **Nivel 1 (Molécula / Contenedor)** | `Contenedor108B` | $108\text{ bytes}$ ($864\text{ bits}$) | $12 \times 9\text{ B}$: $90\text{ B}$ activos ($10$ filas) + $18\text{ B}$ en Celda 0 (`F6`, `F7`) | Estación fija de integración (`Ojo Izq`, `Ojo Der`, `Cerebro`, `Estómago`). |
| **Nivel 2 (Ciclo 4 Cuadrantes)** | Bloque 1A | $432\text{ bytes}$ ($4 \times 108\text{ B}$) | $360\text{ B}$ activos ($40$ células) + $72\text{ B}$ libres en Celda 0 ($8$ células) | Giro planar completo sin sobrescribir cuadrantes propios; cabe en $7$ líneas L1. |
| **Nivel 3 (Malla Expandida)** | Bloque 1B / `LuctRed` | $3888\text{ bytes}$ (hasta $64$ nodos) | $36 \times 108\text{ B}$ ($3240\text{ B}$ activos + $648\text{ B}$ libres), o grafo de hasta $64$ nodos y $128$ enlaces | Agrupación de órganos completos ("núcleos como bytes") hacia un integrador central. |

Dentro de cada `Contenedor108B`, la matriz de $12\text{ filas} \times 9\text{ columnas}$ mantiene una proporción estructural $4/3$ y una partición dipolar simétrica de $54 + 54\text{ bytes}$: el **Hemisferio Superior** (`F1–F6`, $54\text{ B}$) concentra el potencial entrante y la conducción periférica, mientras el **Hemisferio Inferior** (`F7–F12`, $54\text{ B}$) retiene la masa inercial y el cierre armónico. Ambas mitades convergen en el eje ecuatorial de la **Celda 0** (`F6–F7`, $18\text{ B}$), donde la fila `F7` puede operar en modo de pedaleo activo (`LUCT_F7_PEDAL_ACTIVO`) o como guarda aislante estricta (`LUCT_F7_GUARDA_00`, `F7 = 0x00`).

### 1.2 Núcleos como Bytes y Topología en `LuctRed`

Para procesar escenas o estados complejos sin ampliar la matriz interna de $108\text{ bytes}$, el sistema aplica el principio de **núcleos como bytes**. Un órgano completo —como un ojo conectado a una grilla externa de $5 \times 3$ celdas (`pesoPorBit = 6`, techo $15 \times 6 = 90$ por polo), una antena de olfato o un sensor táctil— comprime su estímulo local a través de la aduana de entrada (`div 9`, `div 8`, `div 7`, `mod 504`, acotado a `LUCT_MAX_CARGA_CELDA = 63`) y evacua únicamente su excedente sobre `nucleo_f6 = 27` por su puerto de salida único `(F6, C5)`.

En la red multi-contenedor `LuctRed` (que soporta hasta `LUCT_MAX_NODOS = 64` contenedores de $108\text{ B}$ y `LUCT_MAX_ENLACES = 128` enlaces dirigidos), cada núcleo periférico funciona como un único nodo emisor cuyo disparo `out_f6_c5` ingresa al puerto `C5_IN` del nodo integrador central (**Tórax / Cerebro**). En la especificación anatómica del escarabajo (`InsectoContenedor`), el organismo completo agrupa $10$ grillas que suman $324\text{ B}$ activos iniciales ($756\text{ B}$ máximo al expandirse por `F11`: `ojo_izq`, `ojo_der`, `cerebro`, `estomago` y las $6$ patas `pata_i1..i3`, `pata_d1..d3`), mientras que en la capa de puertos actual (`LuctBrainPort`) la red enlaza $7$ contenedores de $108\text{ B}$ (`OJO_IZQ`, `OJO_DER`, `CEREBRO`, `TACTO`, `BRECHA`, `CAP_IZQ`, `CAP_DER`). De este modo, las formas o patrones espaciales se sostienen por la relación posicional y de presión entre múltiples nodos en red sin que ninguno de los sensores aislados conozca la figura global.

### 1.3 Regla de Acoplamiento en `F6_C5_OUT` frente a `DUCTO_C3` y `DUCTO_C6`

Al agrupar órganos hacia el Cerebro y distribuir órdenes hacia las extremidades, el código congelado de `luct_automata.c` impone una asimetría crítica en `luct_red_step` que determina cómo debe cablearse la red:

1. **Reparto equitativo en `LUCT_PUERTO_F6_C5_OUT`:** El motor calcula explícitamente el factor de abanico (`fanout_f6`) y divide la carga emitida por `(F6, C5)` en partes iguales entre todos sus nodos destinos.
2. **Reparto secuencial decreciente en `DUCTO_C3` y `DUCTO_C6`:** Los enlaces laterales leen directamente lo que resta en las columnas `C2` (`col = 1`) o `C8` (`col = 7`) aplicando `q = carga >> 1` de forma secuencial por orden de enlace. Si se conectaran en cadena tres extremidades dentro de `LuctRed`, la primera recibiría $\frac{1}{2}$, la segunda $\frac{1}{4}$ y la tercera $\frac{1}{8}$ de la carga disponible.
3. **Incompatibilidad de tamaño en `LuctRed`:** La estructura `LuctRed` solo acopla nodos `Contenedor108B` de $108\text{ B}$ y no puede alojar directamente estructuras `Celula9B` de $9\text{ B}$.

Por estas tres razones, las $6$ patas (`Pata I1..I3` en el flanco izquierdo y `Pata D1..D3` en el flanco derecho) se agrupan mediante un **bus motor paralelo** en la capa de puente externo: leen los acumuladores `flujo_c3_acum` y `flujo_c6_acum` del `NODO_CEREBRO` con idéntica ganancia base por flanco y avanzan sus $6$ estructuras `Celula9B` en contrafase de trípode mediante el operador `137` (`73 * paso`, `A + B = 9999`, `gate = paso mod 2`) y el anclaje de apoyo `c9_clk == 0`.

---

## 2. Arquitectura de Tres Memorias: Frontera, Sustrato Interno y Diccionario `ADN20`

LUCT no concentra toda la memoria en un único arreglo de pesos sinápticos. La retención de estado y la memorización de decisiones se distribuyen en **tres capas de memoria complementarias**, cada una con una escala temporal y una función operativa distinta.

| Capa de Memoria | Dónde Reside | Formato y Rango | Persistencia y Regla de Actualización | Qué Memoriza en la Práctica |
| :--- | :--- | :--- | :--- | :--- |
| **1. Memoria de Frontera** | Grilla Capacitiva `C` (`5 × 3` o espejo del recinto) | Enteros acotados `0..63` por celda + portadora `4 ↔ 5` | Carga al detectar borde/estímulo y decaimiento gradual por paso (`Lectura B + Lectura A`). | Paredes laterales vistas, obstáculos recién sorteados y camino recorrido para no repetir choques. |
| **2. Memoria Elástica Interna** | `Celda 0` (`F6–F7`) y válvulas de `Contenedor108B` | Enteros en matriz `12 × 9` (`nucleo_f6 = 27`, `umbral_reposo = 60`) | Retención en `Modo A` (`F4+F5 > 60`), retorno en `Modo B` (`<= 60`, hasta `6`/tick) y deformación residual. | Inercia energética inmediata, historia reciente de presión y rigidez acumulada por uso. |
| **3. Memoria Asociativa Externa** | Tabla/Diccionario en el **Cerebro Mayor** (fuera de `luct_automata.c`) | Firma `ADN20` (`20 bits`, `0x00000..0xFFFFF`) + `F6`, `C3`, `C6`, `nivel` | Indexación directa por `ADN20` y búsqueda por distancia de Hamming (`distanciaHamming20`). | Asociación entre huellas geométricas (`Muro`, `Comida`, `Corredor`) y decisiones motoras aprendidas. |

### 2.1 Memoria de Frontera en la Grilla Capacitiva `C`

En la interfaz sensorial externa, la **Grilla Inductiva (`L`)** capta el estímulo presente (mediante filtro `XOR`, lectura sombra `|RGB - B/N|` sin almacenar color, o binario directo), mientras la **Grilla Capacitiva (`C`)** actúa como el condensador de historia o «pensamiento previo». Para evitar que el organismo olvide una muralla en el instante en que gira y deja de mirarla de frente, la memoria de frontera combina dos mecanismos:

* **Persistencia con decaimiento y portadora mínima:** Cada casilla de `C` almacena un entero persistente en el rango `0..63` que se carga al registrar un borde y decae gradualmente en cada paso, manteniendo la oscilación portadora `4 ↔ 5` (`4 + 5 = 9`) en las zonas libres para evitar que el sensor caiga en silencio muerto.
* **Doble espejo espacial y egocéntrico (`Lectura B + Lectura A`):** La grilla `C` del recinto se indexa en bloques simétricos de $5 \times 3 = 15$ celdas (`Lectura B`), preservando la huella de los bordes ya vistos y el rastro del camino, mientras la ventana de cada ojo aplica el desplazamiento egocéntrico inverso al giro (`Lectura A`). Al quedar paralelo a una pared, la presión asimétrica sostenida entre `Ojo Izq` (`C3`) y `Ojo Der` (`C6`) convierte el borde lateral en un **carril guía de avance paralelo**, reservando los giros para cuando `F6` satura de frente (`>= 54`) y empujando entonces el rumbo hacia el flanco con menor carga acumulada en `C`.

### 2.2 Memoria Elástica y Deformación Residual en el Núcleo

Dentro del contenedor de $108\text{ bytes}$, la memoria no se guarda como una etiqueta simbólica, sino como **estado de compresión y reserva** gobernado por `luct_contenedor_step`:

* **Retención de reserva (`nucleo_f6 = 27`):** Cuando `F6` alcanza o supera `techo_f6 = 54`, el contenedor dispara por `(F6, C5)` únicamente `f6_sum - 27`, asegurando que el núcleo jamás se vacíe por completo y conserve un potencial basal de arranque.
* **Válvula adaptativa de 1 bit (`Modo A` frente a `Modo B`):** Si la presión combinada `F4 + F5` supera `LUCT_UMBRAL_REPOSO = 60`, el **Modo A** bloquea el retorno hacia arriba y retiene la carga en `F6` (acumulación capacitiva). Cuando `F4 + F5 <= 60` y `F5` dispone de espacio por debajo de `LUCT_UMBRAL_POLO = 36`, el **Modo B** devuelve hasta `LUCT_PASO_RETORNO = 6` unidades por tick hacia `F5`, sosteniendo la oscilación interna incluso sin estímulo nuevo.
* **Deformación plástica residual:** En la dinámica de largo plazo de la Celda 0 (`F6–F7`), la acumulación repetida de impactos reduce progresivamente la holgura elástica disponible ($9/9 \to 8/9 \to 7/9$), dejando registrada la historia mecánica del nodo en su propia rigidez de tránsito.

### 2.3 Memoria Asociativa Externa por Firma `ADN20` y Distancia de Hamming

La memorización explícita de patrones y la asociación con decisiones residen exclusivamente en la **capa de memoria externa acoplada al Cerebro Mayor**, manteniendo intacto el motor determinista fijo (siguiendo el patrón de *reservoir computing* de tres capas: *Codificador → Núcleo fijo → Decodificador*). Además, al dividir cualquier entorno o tabla en bloques `5 × 3` ($15$ bits por polo `L`, $30$ bits para el par `L + C`), un filtro `L ^ C == 0` descarta en un solo ciclo de CPU los bloques sin cambio antes de invocar la actualización de firma.

La función `luct_contenedor_cruz_20b` extrae una huella binaria compacta de $20\text{ bits}$ (`ADN20`, rango `0x00000` a `0xFFFFF`) formada por los $12\text{ bits}$ de actividad de la columna central `C5` (`F1..F12`) más los $8\text{ bits}$ restantes de la fila ecuatorial `F6` (excluyendo `C5` ya contado). Junto con `out_f6_c5`, el diferencial lateral `C3` frente a `C6` y el `nivel` de expansión (`N1..N6`), esta firma alimenta el diccionario de lectura del Cerebro:

1. **Clasificación estructural instantánea:** El decodificador compara la simetría lateral $|C3 - C6|$ frente a la tolerancia entera del puente y evalúa `F6` y `ADN20`. Si todo es nulo, clasifica **REPOSO**; si $|C3 - C6|$ está dentro de tolerancia con `F6 > 0` o `ADN20` estable, clasifica **ARMÓNICO** (disparo frontal o estado estable); si existe asimetría lateral o cambio transitorio sin cierre en `F6`, clasifica **INARMÓNICO** y señala desvío hacia `C3` o `C6`.
2. **Indexación `O(1)` y tolerancia por distancia de Hamming:** Cada patrón conocido se indexa directamente por su entero `ADN20` de $20\text{ bits}$ (`EntradaDiccionarioGEP`) junto con su etiqueta, estado armónico original, frecuencia de aparición (`vecesVisto`) y acción motora asociada. Si no hay coincidencia exacta, `distanciaHamming20(a, b)` cuenta mediante operaciones de bits cuántos de los $20\text{ bits}$ difieren (`(a ^ b) & 0xFFFFF`), permitiendo reconocer formas parcialmente ocluidas o rotadas dentro de un umbral entero `dH` sin entrenar pesos ni recorrer matrices flotantes.
3. **Cadencia temporal en `F6`:** Sobre una ventana de pasos consecutivos, la frecuencia de ráfagas emitidas por `(F6, C5)` distingue entre una portadora estática estable, un pico súbito de desplazamiento o una alteración de geometría.

---

## 3. Desacoplamiento entre Entradas Ciegas y Decisión Central

Una restricción arquitectónica indispensable para pasar de respuestas reflejas a comportamientos complejos es **impedir que los sensores periféricos tomen decisiones motoras**. Si la lógica de giro o frenado se coloca directamente en los ojos para evitar colisiones, el sistema termina recortando o limitando la señal visual con tal de estabilizar el movimiento.

En la arquitectura consolidada, el **Cerebro Mayor (`NODO_CEREBRO`, $108\text{ B}$)** opera como el único receptor de órdenes y decisor:

* **Periféricos ciegos al significado:** `Ojo Izq`, `Ojo Der`, `Abdomen/Estómago`, `Tacto` y `antena_olfato` se limitan a traducir sus grillas duales (`L` y `C`) a pulsos enteros y entregarlos al Cerebro. No saben si observan un muro, un corredor o una fuente de alimento.
* **Observación completa en reposo:** Cuando el Cerebro decide detener el avance del escarabajo para inspeccionar una escena, los ojos no se apagan ni reducen su campo `5 × 3`: continúan capturando el $100\%$ de `L` y `C`, alimentando `F6` y la firma `ADN20` para que el diccionario externo consolide el reconocimiento antes de emitir la siguiente orden a las patas.
* **Profundidad binocular por unificación hemisférica en `F6`:** La profundidad no se calcula en un ojo aislado. Al converger simultáneamente las proyecciones de `Ojo Izq` y `Ojo Der` dentro del mismo contenedor de $108\text{ B}$ del Cerebro, el Hemisferio Superior (`F1–F6`) y el Hemisferio Inferior (`F7–F12`) se unifican en la fila ecuatorial `F6`. La diferencia binocular entre ambos flancos se expresa directamente en el balance `C3` frente a `C6`, en la presión conjunta en `F6` y en la firma `ADN20` resultante, permitiendo leer cercanía, asimetría y profundidad desde dos planos 2D sin trigonometría.

---

## 4. Transición a Comportamientos Naturales sin Árboles de Decisión

Con la agrupación en `LuctRed`, las tres escalas de memoria y el Cerebro Mayor centralizado, los comportamientos naturales dejan de programarse como reglas manuales (`if hambre then buscar_comida else patrullar`) y pasan a emerger de **desequilibrios físicos y gradientes de saturación** dentro del propio contenedor.

### 4.1 Atractor `53,5` y Residuo `1/9`: Intención y Exploración Autónoma

Dentro de la dinámica del contenedor, la relación entre la capacidad activa previa al colapso ($53$ unidades) y el techo de fricción de borde ($54$ unidades, $63 \times 6/7 = 54$) define la razón de saturación $\Phi_{\text{sat}} = 53/54 \approx 0{,}98148$. En el comportamiento autónomo de agentes:

* **El atractor `53,5` como intención:** La tensión permanente entre el estado activo en $53$ y la pared de condensación en $54$ impide que el agente alcance un reposo absoluto mientras exista gradiente externo, generando una «intención» continua que lo empuja a desplazarse buscando equilibrio de bits.
* **El residuo `1/9` como motor de exploración:** Al proyectar las particiones sobre el ancho de $9$ columnas, el residuo ineliminable de $1/9$ evita que el organismo quede congelado en un mínimo local una vez equilibrado su entorno inmediato, sosteniendo la exploración continua sin temporizadores aleatorios artificiales.

### 4.2 Homeostasis por Gradiente (`Estómago`, `antena_olfato` y Conservación $\Delta = 0$)

El acoplamiento del órgano **Abdomen / Estómago** introduce la necesidad fisiológica interna (hambre frente a saciedad). Para integrar la homeostasis sin violar la conservación de masa de `luct_automata.c` ni bloquear la locomoción, el diseño resuelve tres riesgos críticos identificados en la auditoría de la red (`Análisis LUCT`):

1. **Polaridad de saciedad y compuerta `gate`:** Una carga alta en `Estómago` representa reserva energética (saciedad, `gate = 0`), estado en el cual el agente ignora las señales de alimento aunque sean visibles. Al caminar, la reserva desciende hasta cruzar el umbral de déficit y abrir la compuerta (`gate = 1`), activando la búsqueda.
2. **Circuito metabólico cerrado ($\Delta = 0$):** Como `luct_red_step` conserva exactamente la masa en toda red cerrada, el gasto energético de caminar transfiere unidades enteras conservadas desde `Estómago` hacia un nodo auxiliar **`Entorno / Reserva`**; cuando el agente alcanza una fuente de alimento en la arena 3D, esa misma carga retorna a `Estómago`, manteniendo $\Delta = 0$ en toda la red.
3. **Aislamiento de `(F6, C5)` en `NODO_CEREBRO`:** Nunca debe conectarse `cerebro (F6_C5_OUT) -> estomago` dentro de `LuctRed` (pues vaciaría `out_f6_c5` antes de leer el freno frontal), ni debe inyectarse la carga del hambre hacia `(F6, C5)` del Cerebro (pues al sumar `>= 54` el Cerebro lo confundiría con un obstáculo frontal y paralizaría al escarabajo). En su lugar, el déficit de `Estómago` modula la ganancia locomotora y habilita **`antena_olfato`** (órgano de lectura de células sueltas con vacío central para gases), que proyecta la asimetría hacia `C3` y `C6` para guiar el giro hacia la comida sin interferir con el freno visual de `F6`.

### 4.3 Envejecimiento Natural y Escape en Eje `Z`

Dos comportamientos orgánicos adicionales completan el ciclo vital del autómata sin añadir lógica procedural externa:

* **Envejecimiento físico por rigidez de `Celda 0`:** A lo largo de ciclos acumulados de choque y transferencia, la deformación plástica no disipada en `F6–F7` reduce gradualmente la holgura elástica disponible ($9/9 \to 8/9 \to 7/9$), haciendo que el sustrato conduzca más lento y acorte su respuesta motora sin cronómetros artificiales.
* **Válvula de escape al eje `Z`:** Cuando todas las salidas en el plano bidimensional $(X, Y)$ quedan bloqueadas por saturación simultánea, la sobrepresión acumulada en `F6` (al transitar por el respiro `54 → 55 → 56` en la Celda 0) habilita el disparo hacia los **Élitros** (`elitro_izq`, `elitro_der`, `18 B → 54 B`), generando el salto vertical o permiso de vuelo como respuesta física directa al confinamiento.

---

## 5. Contrato Operativo para la Fase de Comportamientos Naturales

Antes de programar nuevos estados conductuales sobre la escena 3D o sobre el hardware C99, toda regla nueva debe respetar el contrato unificado de cinco invariantes que garantiza la compatibilidad entre el núcleo congelado y la capa cognitiva superior.

| Invariante del Contrato | Qué Fija en el Diseño | Qué Impide o Protege |
| :--- | :--- | :--- |
| **Inmutabilidad del núcleo** | `luct_automata.h` y `luct_automata.c` permanecen sin modificaciones; toda lógica conductual vive en `luct_ports`, el diccionario `ADN20` y el puente motor. | Evita introducir regresiones en las pruebas `6/6 PASS` con ASan/UBSan y conserva $\Delta = 0$ bit a bit. |
| **Bus paralelo para patas** | Las $6$ patas `Celula9B` leen `flujo_c3_acum` y `flujo_c6_acum` en paralelo con el operador `137` (`73 * paso`) y anclaje `c9_clk == 0`. | Evita el decaimiento exponencial $\frac{1}{2}, \frac{1}{4}, \frac{1}{8}$ de los enlaces secuenciales `DUCTO_C3/C6` en `LuctRed`. |
| **Aislamiento de `(F6, C5)`** | El estado de `Estómago` no drena `out_f6_c5` ni inyecta en `(F6, C5)` del Cerebro; solo habilita `antena_olfato` y modula ganancia. | Impide el drenaje silencioso del freno frontal (Riesgo A) y la parálisis por hambre (Riesgo B). |
| **Separación ciego-decisor** | Los ojos y sensores nunca filtran ni suprimen estímulos por reglas motoras; el Cerebro Mayor decide detenerse, seguir bordes o girar. | Garantiza lectura binocular completa (`L` y `C`) en `F6` incluso cuando el escarabajo está detenido. |
| **Falsación por controles negativos** | Todo comportamiento nuevo debe superar `CN1–CN4` (ruptura `SWAP`, guarda `F7 = 0x00`, saturación `<= 63` y apagado causal `MOTOR OFF`). | Demuestra que el comportamiento natural emerge causalmente del motor LUCT y no de atajos externos. |
