# Arquitectura de Grillas Intercaladas Inductiva y Capacitiva en el Motor LUCT: Calibración, Ciclo de Llenado y Protocolo de Pruebas

La arquitectura de Lógica Unificada de Contenedor Toroidal (LUCT) separa de forma estricta el cómputo interno de estado de la interfaz sensorial externa. Mientras el núcleo en C99 (`luct-c99`) ejecuta transiciones deterministas en enteros sobre una estación fija de $108\text{ bytes}$ ($12\text{ filas} \times 9\text{ columnas}$), la interacción con señales visuales, espaciales o físicas se resuelve en la frontera mediante un par de grillas simétricas de polaridad opuesta: una **grilla inductiva** de recepción activa y una **grilla capacitiva** de retención histórica. Este documento evalúa con rigor epistémico el estado actual de calibración del sistema, formaliza la lógica de ambas grillas intercaladas, describe el ciclo completo de llenado con evacuación central y reserva energética, y establece el protocolo de pruebas reproducible para Google AI Studio.

---

## 1. Diagnóstico de Calibración: Qué Está Verificado y Qué Falta para un Instrumento Pleno

Antes de emplear la dupla inductiva-capacitiva como instrumento de medición o percepción, resulta indispensable distinguir entre los componentes que ya cuentan con verificación determinista en silicio y las capas de frontera que permanecen en fase de diseño o prototipo. Según los criterios de gobernanza metodológica del corpus LUCT (Capítulo 7 y Ficha de Puente 05), un sistema solo puede declararse calibrado cuando supera una Ficha de Puente de cinco campos congelada *a priori* y supera controles negativos sin ajuste posterior de parámetros.

El núcleo aritmético y el motor unificado `luct-c99` sí alcanzan un grado de verificación reproducible en compilación estricta (`-std=c99 -O3 -Wall -Wextra -Werror`), pero el acoplamiento visual de grillas opuestas y la lectura de diferencia de potencial como sensor universal todavía requieren cerrar su calibración formal frente a datos externos.

| Subsistema o Capa | Estado Actual de Evidencia | Qué Está Verificado | Qué Falta para Calibración Total |
| :--- | :--- | :--- | :--- |
| **Núcleo `luct-c99` (`108 B`, `64 B`, `9 B`)** | **Verificado en silicio (Nivel 2)** | Aserciones de tamaño exacto ($9$, $64$ y $108\text{ B}$), $0$ saltos condicionales en `luct_step_branchless`, paridad bit a bit `-O3` frente a `-O0` y conservación de masa $\Delta = 0$ en $4200$ pasos. | Ampliar pruebas de mutación en la suite estándar para cubrir el $100\%$ de defectos de drenaje en `C5` y empaquetamiento `pack_108b`. |
| **Circuito de Potencial (Ficha de Puente 05: Ohm/Kirchhoff)** | **Borrador congelable (Nivel 2)** | Mapa de $50\text{ B}$ útiles sin solapes sobre $108\text{ B}$, esquema de transferencia `SWAP` ($\Delta = 0$) y $8$ casos con solución analítica cerrada. | Compilar y ejecutar la comparativa frente a `double` y `struct` simple, verificando umbral $\le 1\%$ y controles negativos `NC1`–`NC4`. |
| **Grilla Dual Inductiva / Capacitiva (`B/N ± RGB`, `4 ↔ 5`)** | **Prototipo experimental (Nivel 3)** | Pruebas mínimas en simulador demuestran anulación de fondo gris mediante lectura sombra, portadora vibrante $4 \leftrightarrow 5$ y disparo en `(F6, C5)` al superar $108$ unidades en `C5`. | Redactar y congelar la Ficha de Puente de $5$ campos específica para visión/sensado y validar sobre conjuntos de fotogramas reales sin ajustar `pesoPorBit` *a posteriori*. |
| **Núcleos como Bytes y Memoria Externa en Cerebro** | **Arquitectura propuesta (Nivel 3)** | Soporte estructural en `LuctRed` hasta $64$ contenedores y $128$ enlaces con $\Delta = 0$, separando el sensor ciego del decodificador central. | Implementar pruebas sistemáticas de clasificación sobre memoria externa acoplada al nodo integrador con tasa de acierto y falsación medidas. |

> **Veredicto técnico de calibración:** El motor interno `luct-c99` es un sustrato determinista auditado y calibrado en su conservación entera ($\Delta = 0$), pero el conjunto completo «Grilla Inductiva + Grilla Capacitiva + Decodificador de Potencial» **no es todavía un instrumento totalmente calibrado** para medición física o visual general. Funciona como un prototipo operativo cuya calibración definitiva exige fijar la relación de escala en la aduana de entrada y someterla a pruebas ciegas con controles negativos obligatorios.

---

## 2. Lógica de las Grillas Intercaladas: Simetría de Tamaño y Polaridad Opuesta

La eficacia del acoplamiento entre el mundo externo y el contenedor fijo de $108\text{ bytes}$ descansa en dos principios geométricos: la **independencia dimensional respecto al núcleo** y la **simetría estricta en polaridad opuesta** entre las dos grillas de interfaz.

### 2.1 Independencia Dimensional de las Grillas Externas

El contenedor interno posee una geometría fija de $12\text{ filas} \times 9\text{ columnas}$ ($108\text{ bytes}$), organizada en una proporción invariante $4/3$ con partición dipolar de $54 + 54\text{ bytes}$. Sin embargo, las grillas externas que interactúan con pantalla, sensores o bloques no necesitan reproducir esa dimensión de $12 \times 9$. Operan como **transductores de frontera** cuyo único requisito es empaquetar su estado en enteros acotados al rango de $6\text{ bits}$ ($0..63$) admitido por la aduana de entrada (`LUCT_MAX_CARGA_CELDA = 63`).

Por esta razón, una grilla externa puede configurarse, por ejemplo, como una matriz intercalada de $5 \times 3$ casillas «blancas» más $5 \times 3$ casillas «negras» ($30$ posiciones totales), mientras su contraparte capacitiva conserva exactamente las mismas dimensiones ($5 \times 3 + 5 \times 3$), pero en polaridad inversa. La simetría obligatoria no es entre la grilla externa y el núcleo interno, sino **entre la grilla inductiva y la grilla capacitiva entre sí** —reflejando la misma complementariedad opuesta a $180^\circ$ del grupo $\mathbb{Z}_7^*$ ($a \leftrightarrow 7 - a$) en el núcleo—, de modo que todo estímulo de entrada encuentre su espejo exacto en el polo opuesto y el fondo en reposo se cancele sin sesgos.

### 2.2 Paridad en Tablero de Ajedrez y Oscilación Mínima ($4 \leftrightarrow 5$ sobre $9$)

Para evitar que dos flujos simultáneos colisionen de manera destructiva al compartir una misma grilla, la arquitectura aplica el criterio de paridad alternada sobre el tablero:

$$P(u, v) = (u + v) \bmod 2$$

Bajo esta regla, las casillas con residuo $0$ («blancas» o hemisferio izquierdo) y las casillas con residuo $1$ («negras» o hemisferio derecho) permanecen siempre disjuntas en cada paso ortogonal, ya que cualquier desplazamiento de una unidad invierte la paridad ($0 \leftrightarrow 1$).

Cuando este patrón intercalado se proyecta sobre una fila o célula elemental de longitud impar igual a $9\text{ bytes}$, la partición no puede dividirse en mitades iguales, produciendo una **oscilación mínima obligatoria entre $4$ y $5$ bits activos**:

$$4 + 5 = 9$$

Este residuo impar garantiza que el sensor jamás caiga en un silencio absoluto de cero bits mientras la portadora siga alternando su paridad. De forma paralela, dentro del contenedor de $108\text{ B}$, las columnas de transporte activo vertical (`active_cols` en `luct_automata.c`: `C2`, `C4`, `C5`, `C7` y `C8`) suman exactamente $5$ de las $9$ columnas totales, dejando a `C3` y `C6` como ductos de enlace, a `C1` como límite lateral y a `C9` como reloj modular desacoplado en $\mathbb{Z}_7^*$.

---

## 3. Grilla Inductiva como Receptor de Información Sin Almacenar Color

En el modelo circuital discreto de LUCT, las filas portantes actúan como una **inductancia ($L$)**: reciben el impulso entrante desde el entorno, acumulan inercia de flujo y se oponen a cambios bruscos de corriente. Cuando la grilla inductiva se utiliza como periférico visual o sensorial, su función no es copiar una fotografía en memoria, sino extraer únicamente el contraste y el desplazamiento.

### 3.1 Lectura Sombra (`|RGB - B/N|`) y Descarte Cromático

En una imagen plana bidimensional, almacenar canales de color completos (RGB) representa un sobrecosto innecesario para el núcleo. La capa codificadora previa aplica una operación diferencial denominada **lectura sombra**:

1. **Sustracción cromática instantánea:** Para cada píxel o región de la grilla, se contrasta la lectura de luminancia en blanco y negro ($B/N$) frente a la lectura de canales de color ($RGB$) mediante diferencia absoluta ($|RGB - B/N|$). Las zonas grises o neutras del fondo (donde $RGB \approx B/N$) se anulan a cero de inmediato, dejando activos únicamente los bordes cromáticos o figuras con contraste neto.
2. **Diferencia temporal entre fotogramas (`XOR`):** Para capturar movimiento y profundidad aparente (*looming* o expansión de silueta) desde planos 2D, la máscara binaria del fotograma actual $F_t$ se cruza bit a bit mediante operación `XOR` ($\oplus$) con la máscara del fotograma previo $F_{t-1}$.
3. **Descarte total del color:** Una vez generada la máscara binaria $0/1$ de diferencia, los valores $RGB$ se desechan por completo. El núcleo `luct-c99` nunca almacena ni procesa colores; únicamente recibe pulsos enteros derivados de los bits activos.

En la verificación experimental ejecutada sobre una escena sintética de $8 \times 8$ píxeles —con un bloque rojo ($R=240, G=60, B=60$) desplazándose y creciendo de $2 \times 2$ a $3 \times 3$ sobre un fondo gris neutro de idéntica luminancia ($B/N = 120$)—, la lectura sombra anuló el fondo gris por completo, rescató los $13\text{ bits}$ netos del desplazamiento (`F2 XOR F1`) y modificó la firma interna de la Cruz ADN de `0x6A010` a `0x6A871` con conservación estricta $\Delta = 0$.

### 3.2 Sensor Ciego y Memoria Externa en el Cerebro

Al igual que en el patrón biológico de tres capas (*Codificador → Grafo o Núcleo Fijo → Decodificador*), la grilla inductiva es **ciega al significado**. El sensor visual no «sabe» qué objeto está observando ni guarda etiquetas semánticas; se limita a transformar contraste y cambio espacial en presión dirigida hacia el eje central.

Cuando el sistema escala tratando **cada núcleo completo de $108\text{ B}$ como un único «byte» o vértice** dentro de una grilla inductiva superior —agrupados jerárquicamente en `LuctRed` desde $1$ contenedor ($108\text{ B}$) a $4$ cuadrantes ($432\text{ B} = 360\text{ B activos} + 72\text{ B de Celda 0}$), $36$ contenedores ($3888\text{ B}$) o hasta $64\text{ nodos}$ y $128\text{ enlaces}$—, una forma compleja puede sostenerse mediante la relación posicional entre múltiples nodos sin que ninguno de los sensores periféricos conozca la figura global. La memoria externa de reconocimiento se conecta exclusivamente en el **nodo integrador central («Cerebro»)**, que compara la huella compacta recibida (`out_f6_c5`, balance `C3` frente a `C6` y firma `ADN20`) contra sus registros históricos.

---

## 4. Grilla Capacitiva como Condensador de Historia y Reserva Energética

Frente a la grilla inductiva que capta el estímulo presente, la **grilla capacitiva ($C$)** opera como un condensador de historia o «pensamiento previo». En la anatomía del contenedor de $108\text{ bytes}$, esta función recae sobre la **Celda 0 (`F6–F7`, $18\text{ B}$)** y el **Hemisferio Inferior (`F7–F12`, $54\text{ B}$)**, dominio estructural de retención e impedancia.

### 4.1 Polaridad Inversa y Triangulación sobre la Fila 6 (`F6`)

Al configurar la grilla capacitiva como el espejo invertido ($0 \leftrightarrow 1$) de la grilla inductiva, se establece una **triangulación de tres vértices** análoga al circuito tanque $LC$:

1. **Vértice 1 — Grilla Inductiva ($L$):** Inyecta la corriente de estado del fotograma o estímulo presente.
2. **Vértice 2 — Grilla Capacitiva ($C$):** Mantiene comprimido el potencial del estado inmediatamente anterior.
3. **Vértice 3 — Punto de Apoyo Ecuatorial (`F6`):** Recibe ambas contribuciones en el centro del flujo y resuelve la **diferencia de potencial ($\Delta V$)** mediante intercambio conservativo (`SWAP`, $\Delta = 0$).

El significado operativo de esta triangulación es directo: si el estímulo entrante coincide con el estado retenido en el condensador, las polaridades opuestas se equilibran ($\Delta V \approx 0$) y el centro de flujo permanece en calma, indicando que el entorno es conocido o estático. Por el contrario, cuando un objeto aparece, se mueve o se fractura en la grilla inductiva, se rompe la simetría frente al espejo capacitivo y la diferencia de potencial $\Delta V \neq 0$ empuja una onda neta hacia la válvula `F6`.

### 4.2 Selector Adaptativo de Retención (`Modo A` frente a `Modo B`)

Dentro de `luct_contenedor_step`, el propio motor incorpora un mecanismo automático de $1\text{ bit}$ que gobierna el comportamiento capacitivo de la reserva sin utilizar saltos condicionales costosos en la lógica física:

* **Modo A (Retención Capacitiva):** Cuando la presión acumulada en las filas superiores supera el umbral de reposo (`F4 + F5 > 60`, definido por `LUCT_UMBRAL_REPOSO = 60`), la válvula bloquea el retorno hacia arriba y **retiene la carga adentro**, cargando el condensador interno.
* **Modo B (Descarga de Reserva):** Cuando la presión superior desciende por debajo de `60` y existe espacio libre en `F5` (por debajo de `LUCT_UMBRAL_POLO = 36`), la válvula devuelve gradualmente hasta `LUCT_PASO_RETORNO = 6` unidades por tick desde `F6` hacia `F5`, sosteniendo la oscilación del sistema incluso en ausencia de estímulo externo nuevo.

Esta regulación bidireccional entre retención y retorno gobierna la dinámica completa de llenado que conecta los bordes periféricos con la salida central.

---

## 5. El Ciclo Completo de Llenado, Saturación y Evacuación Central

El tránsito de la información desde las orillas de las grillas hasta la salida única central sigue una secuencia determinista en $8$ pasos dentro de cada tick de `luct_contenedor_step` (ejecutado por defecto en ventanas de `LUCT_PORT_SUBTICKS = 4` sub-ticks por paso de interfaz), garantizando en todo momento la conservación estricta de masa ($\Delta = 0$).

### 5.1 Ingreso Periférico, Crecimiento Elástico (`N1 → N6`) y Convergencia en `C5`

1. **Ingreso por puertos y bordes:** La carga convertida por la aduana de entrada (`div 9`, `div 8`, `div 7`) ingresa por `C5_IN` o converge desde las columnas laterales (`C2 → C5 ← C8`) y esquinas activas (`F2` y `F11`).
2. **Expansión elástica por saturación (`N1` a `N6`):** Si el contenedor inicia en modo elástico (`LUCT_START_ELASTICO_N1`, $18\text{ B}$ activos en `F6 + F11`), al alcanzar la suma de `F6` o `F11` el umbral de saturación (`UMBRAL_SAT = 54`), el núcleo cede el excedente sobre `27` hacia un nuevo par simétrico de filas (`{F5, F7}`, `{F1, F12}`, `{F2, F10}`, `{F3, F9}`, `{F4, F8}`), evolucionando progresivamente hasta completar los $108\text{ B}$ (`N6`).
3. **Transporte toroidal y reparto en `C5`:** Las filas activas transfieren la mitad de su carga de forma circular vertical (`F1 → ... → F12 → F1`), mientras la válvula central `C5` reparte simétricamente parte de su carga hacia los ductos laterales `C3` (izquierda) y `C6` (derecha), que a su vez drenan en el mismo tick hacia las alas `{C2, C4}` y `{C7, C8}`.
4. **Pedaleo en polo $Z^-$:** A partir de `N2`, las filas `F5` y `F7` intercambian carga directamente (modo pedal activo) o drenan hacia el puente `F6` manteniendo `F7 = 0x00` cuando opera en modo de guarda aislante estricta (`LUCT_F7_GUARDA_00`).

### 5.2 Saturación en `F6 = 54`, Evacuación Única y Conservación de Reserva (`27`)

Toda la presión acumulada converge finalmente en la fila ecuatorial **`F6`**. Cuando la suma total de carga de la fila `F6` alcanza o supera el techo canónico (`TECHO_F6 = 54`), se dispara la **evacuación por la única salida interna `(F6, C5)`**:

$$\text{Disparo emitido} = \text{suma\_fila}(F6) - \text{NUCLEO\_F6} = \text{suma\_fila}(F6) - 27$$

El excedente se transfiere al acumulador de salida `out_f6_c5` (incrementando el contador `total_disparos_f6`) y, si el nodo forma parte de una red `LuctRed`, `luct_red_step` transporta esa masa exacta hacia el puerto `C5_IN` del nodo receptor (el «Cerebro» o capa siguiente) conservando $\Delta = 0$. Al fijar la resta contra `NUCLEO_F6 = 27`, el contenedor **jamás se vacía por completo**: retiene un núcleo mínimo de reserva energética en el centro junto a la carga distribuida en el chasis.

En la prueba auditada de referencia del paquete `luct-c99` ($12$ unidades inyectadas durante $40\text{ pasos} = 480\text{ unidades totales}$), el contenedor evacuó exactamente **$124\text{ unidades}$** por `(F6, C5)` y retuvo **$356\text{ unidades}$** distribuidas como reserva interna ($124 + 356 = 480$, con $\Delta = 0$).

### 5.3 Umbral Efectivo de Disparo y Lectura por Frecuencia de Onda

Las simulaciones de flujo realizadas sobre este ciclo revelaron dos condiciones críticas de operación que deben respetarse al conectar grillas visuales:

* **Efecto del arranque elástico frente a `N6`:** En modo `N1` elástico, los primeros impulsos altos se consumen abriendo las capas internas del ojo (`N1 → N5`) antes de emitir por `out_f6_c5`. Para obtener respuesta inmediata hacia el cerebro desde el primer pulso, los nodos sensoriales deben inicializarse en `LUCT_START_COMPLETO_N6` o esperar la estabilización del régimen elástico.
* **Umbral real en `C5` (`>= 108` unidades):** Debido a que en el paso 2 la válvula `C5` reparte la mitad de la carga hacia `C3` y `C6` antes de evaluar `TECHO_F6 = 54`, un estímulo puntual de $9\text{ bits} \times 9 = 81\text{ unidades}$ queda en $35$ al final del primer sub-tick y no dispara `out_f6_c5`. Para disparar en el primer sub-tick ($t = 1$), la entrada debe alcanzar al menos **$108\text{ unidades}$** (por ejemplo, $9\text{ bits}$ con `pesoPorBit = 12`, o bien enlazar también los puertos laterales `C3` y `C6` de los ojos hacia el cerebro para estímulos pequeños).
* **Lectura de frecuencia en el intérprete:** Con una portadora vibrante $4 \leftrightarrow 5$ activa (`pesoPorBit = 24`), un objeto estático mantiene una onda base estable en `out_f6` (`44 ↔ 32` por tick), un desplazamiento genera un pico inmediato (`116` en el instante del cambio) y un cambio de geometría altera la frecuencia de disparo (pasando a `57, 0, 68, 0, 70`), permitiendo que el decodificador lea forma y movimiento por cadencia de onda sin inspeccionar la grilla.

---

## 6. Protocolo de Pruebas para Google AI Studio

Para validar de forma reproducible esta arquitectura de grillas opuestas y ciclo de llenado dentro de un entorno de pruebas en Google AI Studio (o sobre la interfaz de puertos `luct_ports` en C99/TypeScript), se establece el siguiente protocolo estructurado en tres fases.

### 6.1 Congelamiento Previo (Ficha de Puente de 5 Campos)

Antes de ejecutar cualquier batería de pruebas o ajustar pesos visuales, se deben fijar por escrito los cinco campos de control para evitar sesgos de ajuste posterior:

1. **Entrada calibrada:** Matriz binaria o $RGB$ de tamaño conocido (por ejemplo, $8 \times 8$ o doble $5 \times 3$ blanca/negra), especificando si opera en modo lectura sombra (`|RGB - B/N|`) o portadora vibrante ($4 \leftrightarrow 5$).
2. **Mapeo adimensional:** Conversión entera fija mediante `pesoPorBit` ($9$ para integración acumulativa, $12$ para disparo directo en $3 \times 3$, o $24$ para portadora continua) acotada a `0..63` por celda.
3. **Invariante conservado:** Verificación estricta de masa total de red en cada tick ($\sum \text{masa\_interna} + \sum \text{out\_f6\_c5} == \text{masa\_total\_inyectada}$, con $\Delta = 0$).
4. **Lectura de salida (Espejo de vuelta):** Extracción exclusiva de los registros públicos del nodo integrador (`out_f6_c5`, diferencial `C3 - C6`, firma `ADN20` de $20\text{ bits}$ y cadencia de disparos en `F6`).
5. **Criterio de aceptación y refutación:** Definición *a priori* de distancia de Hamming en `ADN20` o umbral de amplitud/frecuencia en `out_f6` que distingue reposo, movimiento y forma nueva, junto con el rechazo automático si se viola $\Delta = 0$.

### 6.2 Matriz de Escenarios de Prueba en AI Studio

El evaluador o agente en Google AI Studio debe ejecutar secuencialmente los cuatro escenarios siguientes sobre la misma configuración congelada, registrando `out_f6_c5`, `C3`, `C6`, `ADN20`, `nivel` y `Delta` en cada tick:

| Escenario | Configuración de Entrada | Qué Valida | Resultado Esperado de Referencia |
| :--- | :--- | :--- | :--- |
| **Prueba 1: Portadora Vibrante Estática** | Grilla inductiva alternando $4 \leftrightarrow 5$ bits activos por tick frente a objeto quieto; grilla capacitiva en espejo inverso. | Que el sensor nunca se desconecta y mantiene un pulso base estable sin falso movimiento. | Oscilación periódica estable en `out_f6_c5` (sin picos de ruptura) y $\Delta = 0$. |
| **Prueba 2: Lectura Sombra en Desplazamiento** | Bloque de color sobre fondo gris de igual luminancia ($RGB \neq B/N$, misma luminancia) desplazándose entre `F1` y `F2`. | Anulación del fondo neutro sin guardar $RGB$, extracción de `XOR` temporal y cambio de firma `ADN20`. | Fondo gris en $0$, rescate exacto de bits desplazados, salto neto en `ADN20` y asimetría `C3` vs `C6`. |
| **Prueba 3: Ciclo de Llenado, Evacuación y Reserva** | Inyección sostenida en `N1` o `N6` hasta superar `TECHO_F6 = 54`, seguida de corte total de entrada (`0` bits). | Crecimiento elástico, evacuación por `(F6, C5)`, retención de `NUCLEO_F6 = 27` y descarga en `Modo B`. | Emisión limpia por `out_f6_c5`, retención constante de reserva interna y retorno controlado hasta `6` unidades/tick al bajar `F4 + F5 <= 60`. |
| **Prueba 4: Núcleos como Bytes y Escala Dual** | Red `LuctRed` de $3$ o más nodos (`Ojo_Izq`, `Ojo_Der`, `Cerebro`) con variación de bloques en la grilla inductiva superior. | Que el sensor ciego solo transmite presión y el nodo integrador distingue formas sin leer píxeles. | Diferenciación reproducible en `ADN20` y `C3/C6` del nodo `Cerebro` con $\Delta = 0$ en toda la red. |

### 6.3 Controles Negativos Obligatorios (`CN1`–`CN4`)

Ninguna corrida en Google AI Studio debe aceptarse como válida si no supera previamente los cuatro controles negativos diseñados para detectar fallos de conservación o de frontera:

1. **Ruptura de `SWAP` (`CN1`):** Simular la resta en el nodo origen sin sumar en el destino (o viceversa); la auditoría debe abortar al detectar inmediatamente $\Delta \neq 0$.
2. **Violación de guarda `F7` (`CN2`):** Intentar inyectar carga directa en la fila `F7` bajo modo `LUCT_F7_GUARDA_00`; el sistema debe desviar la escritura o rechazarla manteniendo `F7 == 0x00`.
3. **Saturación de frontera (`CN3`):** Forzar `occA + occB > 63` en un enlace `C3/C6`; la válvula debe cerrar el paso (`gate = 0`) y reflejar el flujo en $2\text{ ticks}$ sin desbordar la capacidad de $6\text{ bits}$.
4. **Apagado causal del motor (`CN4`):** Fijar la bandera de ejecución del núcleo en `false` manteniendo la misma entrada visual; todas las salidas del decodificador (`out_f6_c5`, `ult_disp_izq`, `ult_disp_der`) deben caer a cero, demostrando que la respuesta del agente depende causalmente del motor y no de atajos externos.
