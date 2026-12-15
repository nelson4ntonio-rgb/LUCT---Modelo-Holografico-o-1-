# Núcleo de Grilla Bipiramidal de 108 Bytes: Especificación Topológica, Reglas Discretas y Guía de Visualización Vóxel

## 1. Propósito y Delimitación Epistémica del Modelo

La arquitectura de Informática Cinética (LUCT) sustituye la representación espacial basada en vértices en coma flotante y árboles jerárquicos dispersos por estaciones fijas de memoria plana en aritmética entera. Sobre la matriz canónica de $12\text{ filas} \times 9\text{ columnas} = 108\text{ bytes}$ ($864\text{ bits}$), las especificaciones previas de silicio validaron una partición dipolar simétrica de $54/54\text{ bytes}$ con la fila `F7` bloqueada en `0x00` como membrana aislante y la fila `F6` operando como esclusa de tránsito con retardo de $1\text{ tick}$ (`54 -> 55 -> 56`), compilada en ISO C99 estricto con conservación exacta de carga ($\Delta = 0$) y sincronía múltiple de $420$ y $4032\text{ ticks}$.

El presente documento formaliza la **topología de grilla bipiramidal surcada de 108 bytes**, concebida como especificación maestra para actualizar la visualización tridimensional del vóxel y someter a prueba funcional el acoplamiento multi-prisma. En estricta observancia de la gobernanza metodológica del Capítulo 7, se mantiene una separación explícita entre los estratos ya verificados y la nueva propuesta geométrica:

* **Estrato verificado (Nivel 1 y Nivel 2):** La aritmética modular en $\mathbb{Z}_7^*$, el lema de división octal en $\mathcal{O}(1)$ (`>> 3` y `& 0x07`), el empaquetamiento plano de la `Celula9B` en bloques L1 de $64\text{ bytes}$ ($7 \times 9\text{ B} + 1\text{ B}$ de guarda), el contenedor de $108\text{ B}$, la compresión de $1{.}000{.}000$ de vóxeles en $8{,}58\text{ MB}$ planos ($-85{,}94\%$ de huella frente al vóxel clásico de $64\text{ B}$ en `float32`, con $0\text{ MB}$ de VRAM), el funcional de tensión $T_s = \frac{A \cdot B}{A + B}$ con techo $63$ y la regla de conservación `SWAP` ($\Delta = 0$).
* **Estrato experimental en transición (Topología Bipiramidal y Acoplamiento Multi-Prisma):** La reasignación de $4$ filas hacia los polos de profundidad `Z+` y `Z-`, la conversión de `{C3, C6, C9}` en $3$ surcos longitudinales de conducción, la lectura óptica discreta ($1 \to 3$) y el acoplamiento de múltiples prismas a lo largo del eje `Z` constituyen reglas topológicas nuevas sobre los mismos $108\text{ bytes}$, sujetas a verificación de conservación ($\Delta = 0$) y controles negativos antes de consolidarse en el registro definitivo.

---

## 2. Anatomía del Contenedor Bipiramidal de 108 Bytes

Al plegar la matriz plana de $12 \times 9 = 108\text{ bytes}$ sin modificar su tamaño en memoria ni introducir punteros dinámicos, el tablero deja de leerse únicamente como dos hemisferios planos apilados y adopta la geometría de una **bipirámide surcada**. El cambio clave consiste en extraer $4$ filas hacia el eje de profundidad `Z` para conservar un anillo frontal de $8$ filas centrado exactamente en `F6` ($4/8 = 0{,}500$).

Esta partición reorganiza los $108\text{ bytes}$ en tres dominios funcionales disjuntos y sin solapes: $48\text{ bytes}$ de datos frontales, $36\text{ bytes}$ de polos `Z` y $24\text{ bytes}$ de surcos frontales, completando exactamente $48 + 36 + 24 = 108\text{ bytes}$. En las filas frontales, la distribución alrededor del ecuador `F6` produce exactamente $3$ filas superiores (`F2..F4`) y $4$ filas inferiores (`F8..F11`), inscribiendo de forma natural la proporción entera del triángulo rectángulo $3\text{–}4\text{–}5$ ($3^2 + 4^2 = 5^2 = 25$) dentro del anillo octogonal.

| Región de la Matriz $12 \times 9$ | Filas y Columnas Asignadas | Huella Exacta | Rol en la Geometría Bipiramidal |
| :--- | :--- | :--- | :--- |
| **Polo Superior (`Z+`)** | `F1` y `F12` (`C1..C9`) | $18\text{ bytes}$ | Ápice positivo de la bipirámide; incluye $6\text{ bytes}$ de cruce polar en `{C3, C6, C9}`. |
| **Polo Inferior (`Z-`)** | `F5` y `F7` (`C1..C9`) | $18\text{ bytes}$ | Ápice negativo que flanquea a `F6`; incluye $6\text{ bytes}$ de cruce polar en `{C3, C6, C9}`. |
| **Anillo Ecuatorial (`4/8 = 0,5`)** | `F6` (`C1, C2, C4, C5, C7, C8`) | $6\text{ bytes}$ | Plano medio regulador, cámara de cruce y umbral de conmutación óptica/tensional. |
| **Bloque Frontal Superior (`3`)** | `F2..F4` (`C1, C2, C4, C5, C7, C8`) | $18\text{ bytes}$ | Tres caras/filas superiores del octágono frontal (cateto entero $3$). |
| **Bloque Frontal Inferior (`4`)** | `F8..F11` (`C1, C2, C4, C5, C7, C8`) | $24\text{ bytes}$ | Cuatro caras/filas inferiores del octágono frontal (cateto entero $4$). |
| **Surcos Transversales (`S`)** | `F2..F4, F6, F8..F11` en `{C3, C6, C9}` | $24\text{ bytes}$ | Tres nervios o rieles longitudinales de valencia (`C3, C6`) y fase (`C9`) en el frente. |

Es imprescindible contrastar esta nueva distribución con la versión anterior validada en `432 B` (`4 × 108 B`) para evitar conflictos de implementación en el código. En la arquitectura previa, `F7` permanecía estrictamente inmutable en `0x00` (`36 bytes` en cero en el ciclo de $4$ cuadrantes) y el eje `Z` ocupaba las filas `F1, F5, F8, F12`. En la nueva grilla bipiramidal, **`F7` deja de ser una fila pasiva en cero** y pasa a formar el polo `Z-` junto con `F5`, mientras los $3$ canales de profundidad transversal se anclan en las columnas `{C3, C6, C9}`, sumando $12\text{ bytes}$ de cruce en los polos ($4\text{ filas } Z \times 3\text{ columnas}$) más $24\text{ bytes}$ de surcos en las $8$ filas frontales.

---

## 3. Reglas Operativas del Autómata Bipiramidal

Para que el plegado en bipirámide funcione como un autómata celular determinista y no como una malla gráfica decorativa, toda evolución de estado sobre el arreglo plano de $108\text{ bytes}$ debe sujetarse a cinco reglas operativas estrictas en aritmética entera y modular:

1. **Lectura Dimensional y Temporal en $\mathcal{O}(1)$:** Cada entrada escalar $S_0$ se descompone en un ciclo de reloj mediante desplazamiento binario para la dimensión octal (`S_0 >> 3` y residuo `S_0 & 0x07`, donde toda fracción $R/8$ termina exactamente en tres decimales) y mediante el grupo multiplicativo $\mathbb{Z}_7^* = \{1, 3, 2, 6, 4, 5\}$ en la columna `C9` para la fase temporal. El cierre en $7 \equiv 0 \pmod 7$ fija el punto de reposo y reinicio de ciclo.
2. **Conservación Estricta por Intercambio Atómico (`SWAP`):** Queda prohibido sumar carga sin restarla del emisor o volcar paquetes a un sumidero sin retorno (errores documentados en los Negativos Oficiales N8 y N10, que provocan pérdidas del $-96{,}8\%$ o deriva $+27$ por ciclo). Todo movimiento de estado $q$ entre polos (`Z+` $\leftrightarrow$ `Z-`), surcos o anillo `F6` se ejecuta como resta en el origen y suma en el destino, reteniendo cualquier residuo indivisible en el emisor o en `F6` para garantizar $\Delta = 0$ en el $100\%$ de los ticks.
3. **Reparto `1 → 3` por los Surcos `{C3, C6, C9}`:** Cuando un pulso o haz de información incide sobre el ápice polar (`Z+` en `F1, F12`), la carga no se dispersa isotrópicamente ni usa trigonometría continua; se divide entre las tres compuertas columnares `C3` (enlace `XY`), `C6` (enlace `Z`/cruce) y `C9` (fase modular), reproduciendo la razón exacta $1:3$ verificada en las simulaciones de flujo toroidal.
4. **Compuerta Dual de Tensión en la Frontera `F6` (Umbral `63`):** Al alcanzar el plano ecuatorial `F6` o la interfaz con un prisma vecino, el sistema evalúa el funcional entero de tensión estructural sin flotantes ni divisiones continuas de punto flotante:

$$T = \frac{\text{free}_A \cdot \text{free}_B}{\text{free}_A + \text{free}_B}, \qquad S = \frac{\text{occ}_A \cdot \text{occ}_B}{\text{occ}_A + \text{occ}_B}$$

donde $\text{free} = 63 - \text{occ}$ respecto al techo de saturación $63 = 7 \times 9$. Un único bit de compuerta (`GATE = 1` si $T \ge S$ o carga combinada $\le 63$; `GATE = 0` si satura) conmuta en $\mathcal{O}(1)$ mediante `salida = gate * paso + (1 - gate) * rebote`: si `GATE = 1`, el haz se refracta atravesando el interior en $4N + 2\text{ ticks}$; si `GATE = 0`, rebota internamente en $2\text{ ticks}$ exactos.
5. **Rebote Rígido y Múltiplos de Cierre:** Todo choque contra una frontera saturada invierte la dirección en $180^\circ$ mediante el complemento modular $7 - a$ (equivalente al desplazamiento $(k + 3) \bmod 6$ en el anillo hexagonal) o mediante el complemento a $9$ sobre las ternas de la cinta $142857$ (`142 + 857 = 999`), sincronizando los relojes externos e internos en los múltiplos maestros $420 = \mathrm{mcm}(20, 21)$, $504 = 7 \times 8 \times 9$ o $4032 = \mathrm{mcm}(56, 64, 63)$.

---

## 4. Por Qué un Vóxel Bipiramidal Es Permitido Frente al Vóxel Cúbico

En la computación gráfica tradicional, el vóxel suele asociarse por costumbre a un cubo unitario con coordenadas cartesianas $(x, y, z)$, normales y atributos en coma flotante (`64 bytes` en `float32`). Sin embargo, esa forma cúbica es una convención de renderizado de la GPU, no un requisito de la arquitectura de memoria. En el modelo LUCT, **un vóxel es una estación fija de estado discreto** (`Celula9B` de $9\text{ bytes}$ a nivel atómico o `Contenedor108B` de $108\text{ bytes}$ a nivel molecular) cuyo almacenamiento vive en un búfer plano contiguo (`Uint8Array` o arreglo C99 alineado a línea de caché L1 de $64\text{ bytes}$).

Esta separación entre el **sustrato de memoria** y la **proyección geométrica** explica por qué el vóxel bipiramidal no solo está permitido, sino que resuelve limitaciones concretas del cubo simple:

* **Invariancia del búfer plano:** La CPU y la memoria L1 únicamente leen secuencias contiguas de $9\text{ bytes}$ o $108\text{ bytes}$ sin punteros en *heap* (`memcmp() == 0`). Que el transductor visual proyecte esos $12 \times 9\text{ bytes}$ como un cubo de $6$ caras, como un octágono frontal o como una bipirámide surcada no altera la localidad espacial ni añade un solo byte de huella.
* **Eliminación de coordenadas fuera de grilla (`rotateZ3D`):** Como quedó demostrado en la auditoría de errores de código del vórtice, aplicar rotaciones trigonométricas continuas (`Math.cos` y `Math.sin`) sobre un cubo o poliedro desplaza sus vértices a coordenadas irracionales fuera de las celdas enteras de una retícula $8^3$ ($512$ vóxeles). En contraste, la bipirámide surcada mantiene su malla fija a $0^\circ$ y genera la apariencia de giro mediante transiciones discretas entre sus $8$ caras frontales ($45^\circ$ por paso), sus $3$ surcos y sus $2$ polos, sin salir jamás de los índices enteros.
* **Capacidad multi-eje superior al cubo ortogonal:** Un cubo simple con solo $6$ vecinos ortogonales ($\pm X, \pm Y, \pm Z$) presenta anisotropía axial al simular fluidos o propagación radial en 3D. Al plegar las $12$ filas en una bipirámide con base de $8$ y $3$ nervios diagonales/transversales `{C3, C6, C9}`, el mismo vóxel de $108\text{ bytes}$ incorpora diagonales internas de cruce en `F6` y $12$ aristas de conexión polar ($4\text{ filas } Z \times 3\text{ columnas}$), habilitando geometría poliédrica con ángulos fijos predefinidos (`45°` en el anillo octogonal y pendientes enteras `3–4–5` en las caras) sin trigonometría en tiempo de ejecución.

---

## 5. Lecturas Múltiples, Resonancia sin Traslación y Rotación en Eje Z

Al acoplar dos o más bipirámides o leer simultáneamente sus polos y surcos, el vóxel de $108\text{ bytes}$ se comporta como una unidad con **múltiples lecturas de información resueltas internamente**, sin que los bits tengan que desplazarse físicamente por la memoria durante el renderizado.

### 5.1 Conmutación sin Traslación Física y Resolución Interna

En el hardware real, la estación de $108\text{ bytes}$ permanece inmóvil en RAM o caché L1. El movimiento percibido en pantalla o el viaje de un "haz de luz" discreto a través del cristal ocurre por **conmutación de estado y fase** entre registros fijos mediante máscaras booleanas y rotaciones en `C9`, siguiendo el mismo principio de las láminas cruzadas `D+` y `D-` que intercambian carga por `SWAP` exclusivamente en el eje vacío central ($w = m$, equivalente al plano `F6`). Un mismo patrón binario alojado en las $6$ columnas de carga (`C1–C2, C4–C5, C7–C8`) admite simultáneamente una lectura dimensional (`>> 3`), una lectura de fase temporal (`mod 7`), una lectura de paridad complementaria (`142 ↔ 857`, suma $9$) y una lectura de tensión de frontera (`T_s` contra `63`). Todas se resuelven sobre el mismo bloque de $108\text{ bytes}$ sin copiar objetos ni reasignar memoria dinámica.

### 5.2 Comunicación en Serie por Resonancia de Fase

Dos prismas bipiramidales no necesitan enviarse paquetes pesados de geometría 3D para coordinarse a distancia dentro de la grilla. Cuando comparten un mismo reloj maestro (`C9 mod 7`, `420` o `504`) y acoplan sus compuertas `{C3, C6, C9}`, la salida de un nodo actúa como entrada de fase del nodo siguiente mediante acoplamiento en serie. Tal como se verificó en el estudio del rotor cerrado frente a la **chaveta anclada** ($95{,}8\times$ de incremento en el flujo del canal externo al abrir la ventana de contacto), la transmisión de estado entre nodos exige únicamente que exista una interfaz compartida (enlace `C3/C6` o ventana de frontera abierta); en ausencia de ese contacto o enlace, la oscilación dipolar interna permanece aislada con momento neto nulo hacia el exterior.

### 5.3 Rotación Discreta en Eje Z: Bases de 6 Columnas y Acople de 2

La rotación en torno al eje `Z` dentro del vóxel bipiramidal se ejecuta sobre dos niveles discretos complementarios, sin emplear ángulos continuos:

* **Rotación de las bases de 6 unidades:** Las $6$ columnas activas de carga `{C1, C2, C4, C5, C7, C8}` (y en general el anillo de $6$ fases activas de $\mathbb{Z}_7^* = \{1, 3, 2, 6, 4, 5\}$) rotan en pasos discretos de $60^\circ$ por simple multiplicación modular ($a \to 3a \pmod 7$, equivalente a rotar el índice $k \to (k + 1) \bmod 6$), o bien permutan sus $3$ caras frontales (`1, 4, 2`) con sus $3$ contracaras (`8, 5, 7`) mediante un salto $+3 \pmod 6$.
* **Acoplamiento binario de 2 unidades (Dipolo `A ↔ B`):** La rotación de dos polos opuestos o de dos prismas enfrentados se coordina mediante alternancia de paridad $(u + v) \bmod 2$ y oposición de signo en `Z+` y `Z-`. En las pruebas de `Cubo 4 Flujos`, asignar paridades opuestas en tablero a los pares de flujo garantiza $0$ colisiones destructivas durante todo el ciclo completo de $4032\text{ ticks}$, permitiendo que dos mitades o dos prismas giren en contrarrotación sin interferirse.

---

## 6. Acoplamiento Multi-Prisma por Eje Z y el Núcleo Tipo Megaminx

Al proyectar el ápice `Z+` (`F1, F12`) de una segunda bipirámide (**B**) hacia el centro `F6` de la primera (**A**) y viceversa, como se ilustra en el tercer panel de `trazado_rayo_bipiramide_108b.png`, ambas estructuras se interpenetran formando un **prisma octaédrico acoplado** con $2$ picos exteriores (`Z+_A` y `Z-_B`), $2$ vértices focales internos (`Z+_B` dentro de `A` y `Z-_A` dentro de `B`) y una cámara ecuatorial compartida entre `F6_A` y `F6_B`. Surge entonces la cuestión arquitectónica de si es posible ensamblar **múltiples prismas** ocupando el centro mediante sus ejes `Z`, de forma análoga a un poliedro multipolar tipo **Megaminx** (dodecaedro de $12$ caras).

Desde el punto de vista de la geometría discreta y la memoria LUCT, **ese núcleo multi-prisma es constructivamente viable como extensión experimental (sujeta a verificación de $\Delta = 0$)**, pero exige respetar tres restricciones topológicas precisas para no romper el determinismo:

1. **Coincidencia exacta con los $12$ ejes y $12$ filas del contenedor:** Un dodecaedro (la geometría base de un Megaminx) posee exactamente **$12$ caras** pentagonales, cada una con un eje central normal hacia el núcleo común, formando **$6$ pares de polos opuestos** ($12 / 2 = 6$). En la matriz canónica de $108\text{ bytes}$, existen exactamente **$12$ filas (`F1..F12`)** y cada fila cuenta con $9\text{ bytes}$. Esto permite asignar $1$ fila de $9\text{ bytes}$ a cada uno de los $12$ sectores radiales o, en escala expandida ($12 \times 108\text{ B} = 1296\text{ B}$), dedicar un contenedor completo de $108\text{ B}$ por cada prisma acoplado al centro común.
2. **El límite de empaquetamiento y la regla de adyacencia:** En el espacio euclidiano 3D, los dodecaedros regulares no teselan el volumen infinito sin dejar huecos, a diferencia de los cubos. Sin embargo, como **núcleo poliédrico cerrado** (un nodo maestro compuesto por $N$ prismas concurrentes en una cámara central común), la estructura no necesita teselar el espacio hacia afuera de forma cúbica: le basta con definir una **tabla fija de adyacencia** entre los surcos `{C3, C6, C9}` de cada prisma concurrente. Tal como en la Ficha de Puente 05 (donde `F12` almacena la tabla de vecinos `uint16` de cada puerto), cada prisma conserva su estado interno y transfiere carga por `SWAP` únicamente hacia el centro compartido o hacia sus vecinos directos en tabla.
3. **Diferencia crítica entre la base `6` de la bipirámide y la base `5` del Megaminx:** Conviene marcar una distinción matemática exacta para evitar errores de diseño al programar el visor. Un Megaminx clásico tiene caras de **$5$ lados** (simetría pentagonal, rotación de $72^\circ = 360^\circ / 5$), mientras que las bipirámides descritas en este informe operan con **$6$ columnas activas** (simetría hexagonal en $\mathbb{Z}_7^*$, rotación de $60^\circ$) y **$8$ filas frontales** (anillo octogonal de $45^\circ$). Si se acoplan prismas bipiramidales alrededor de un centro común:
   * En **acoplamiento axial de 2 prismas (`2×1` en eje `Z`)** o **3 ejes ortogonales (`6` polos = octaedro completo de $6$ vértices y $12$ aristas)**, las bases de $6$ columnas y los $3$ surcos `{C3, C6, C9}` encajan sin deformación angular ni residuos irracionales.
   * Si se desea escalar a **12 prismas radiales tipo Megaminx** alrededor de un único núcleo central, cada puerto de entrada al núcleo debe mapearse sobre las **$12$ filas (`F1..F12`)** con paso de rotación en **múltiplos de $5$ o $6$ según la cara** (usando el operador de contracción $3/2$ para el residuo $5$, conectado al pivote $S_0 \equiv 40 \pmod{64}$), garantizando que la suma total de los $12$ prismas y la cámara central conserve $\Delta = 0$ en cada giro.

| Configuración de Acoplamiento | Ejes `Z` Activos | Simetría Resultante | Encaje con la Matriz $12 \times 9$ ($108\text{ B}$) |
| :--- | :--- | :--- | :--- |
| **1 Bipirámide aislada** | $1$ eje (`Z+` / `Z-`) | Bipirámide surcada ($3$ nervios, base $8$) | Nativo en $1 \times 108\text{ B}$ (`48 + 36 + 24`). |
| **2 Bipirámides acopladas (`2×1`)** | $2$ ejes colineales interpenetrados | Prisma octaédrico ($2$ picos externos + $2$ internos) | $2 \times 108\text{ B} = 216\text{ B}$ ($6^3$ exacto); cámara central `F6_A ↔ F6_B`. |
| **3 Ejes ortogonales (`6` polos)** | $3$ ejes (`±X, ±Y, ±Z`) | Octaedro / Estrella octaédrica completa ($6$ vértices, $12$ aristas) | $6$ polos acoplados por `{C3, C6, C9}` con $\Delta = 0$ y rotación de $60^\circ / 90^\circ$. |
| **Núcleo Multi-Prisma (`12` polos)** | $6$ ejes bipolares ($12$ sectores) | Núcleo dodecaédrico tipo Megaminx | $1$ fila de $9\text{ B}$ por sector ($108\text{ B}$) o $12 \times 108\text{ B} = 1296\text{ B}$ con tabla de vecinos. |

Definida esta jerarquía de acoplamiento y sus restricciones geométricas, el paso siguiente es traducir exactamente estas reglas a la capa gráfica y de estado de la interfaz.

---

## 7. Directiva de Implementación Visual para Google AI Studio

Al entregar este documento junto con los diagramas `bipiramide_surcada_108b.png` y `trazado_rayo_bipiramide_108b.png` a Google AI Studio para actualizar la visualización del vóxel, el motor gráfico y lógico debe cumplir obligatoriamente las siguientes especificaciones técnicas:

1. **Respaldo obligatorio en búfer binario plano:** Toda instancia de vóxel bipiramidal debe respaldarse en un `Uint8Array` contiguo de $108\text{ bytes}$ por unidad (o $432\text{ bytes}$ por ciclo de $4$ cuadrantes), prohibiendo estructuras de estado basadas exclusivamente en objetos con coordenadas flotantes `(x, y, z)`.
2. **Prohibición de trigonometría continua y saltos abruptos de escala:** Queda prohibido usar `rotateZ3D` (`Math.cos`/`Math.sin`) en la lógica del contenedor, así como calcular retornos por curvas trigonométricas continuas o teletransportar el vóxel entre escalas ($2^3 \to 4^3 \to 6^3$) sin recorrer las capas intermedias paso a paso. Las rotaciones de cámara del espectador pueden mantenerse en la capa de renderizado, pero la grilla interna permanece fija a $0^\circ$ y todo giro de fase en el eje `Z` se ejecuta por permutaciones enteras sobre `{C1, C2, C4, C5, C7, C8}`, `C9 mod 7` y `{C3, C6, C9}`.
3. **Representación visual diferenciada de los dominios de `108 B`:**
   * Dibujar las $8$ filas frontales (`F2..F4`, `F6`, `F8..F11`) como el anillo ecuatorial y las caras del triángulo `3–4–5`, destacando el plano medio `F6` ($4/8 = 0{,}5$).
   * Proyectar `F1, F12` hacia el vértice `Z+` y `F5, F7` hacia el vértice `Z-`, trazando los $3$ surcos `{C3, C6, C9}` como nervios activos que solo se iluminan cuando ocurre un `SWAP` real con `Δ == 0`.
   * En modo acoplamiento (`2×1` o multi-prisma), renderizar la cámara interna entre `F6_A` y `F6_B`, cambiando el color del trazado según el estado de la válvula `T_s` (transmisión verde cuando $\text{occ}_A + \text{occ}_B \le 63$; rebote ámbar/rojo en $2\text{ ticks}$ cuando satura en $63$).
4. **Panel de auditoría y controles negativos obligatorios:** La vista debe exponer en vivo los contadores de invariancia (`Δ == 0`, `C9 mod 7`, estado `GATE` de `T_s`, conteo de `SWAP`s por surco) e incluir interruptores de control negativo que permitan romper deliberadamente el `SWAP` (verificando detección de deriva de masa) o inyectar saturación $> 63$ para comprobar la conmutación óptica instantánea.
