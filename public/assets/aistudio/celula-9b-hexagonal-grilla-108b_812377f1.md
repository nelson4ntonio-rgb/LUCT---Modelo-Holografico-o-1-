# Especificación Unificada de la Célula Hexagonal de 9 Bytes y su Convivencia en la Grilla de 108 Bytes

Este documento consolida la actualización arquitectónica del modelo **Informática Cinética (LUCT)** para su implementación y validación como una nueva versión ejecutable. Su propósito es unificar dos capas que en las especificaciones anteriores operaban desacopladas: la célula elemental de $9\text{ bytes}$ ($72\text{ bits}$) y la dinámica hexagonal sobre el grupo multiplicativo finito $\mathbb{Z}_7^*$. Al integrar ambas bajo una geometría común —proyectada desde el cubo de arista $6$ y plegada en la bipirámide surcada de $108\text{ bytes}$—, la célula deja de ser un registro pasivo de coordenadas redundantes y pasa a codificar directamente seis direcciones hexagonales, dos surcos de acoplamiento y un reloj modular.

En estricta observancia de la gobernanza metodológica del proyecto, esta especificación opera como un marco computacional discreto en $\mathcal{O}(1)$ y **no reclama constituir una nueva física fundamental**. Toda la aritmética modular y binaria descrita en las secciones internas pertenece al dominio formal de las estructuras discretas (Nivel 1), las mediciones de latencia y conservación pertenecen al contraste empírico en silicio (Nivel 2), y cualquier traducción hacia fenómenos físicos externos requiere validación independiente y preregistro previo (Nivel 3).

---

## 1. Del Empaquetado Redundante a la Célula Hexagonal Unificada

La revisión de las implementaciones previas del proyecto evidenció una fractura de diseño entre el núcleo de memoria del Capítulo 1 y Capítulo 4 frente al motor de fluidos del Capítulo 2. En los registros anteriores (`Celula9B` y `luct_cell_t`), la célula de $9\text{ bytes}$ destinaba entre $3$ y $6\text{ bytes}$ a almacenar coordenadas espaciales explícitas (`pos_x`, `pos_y`, `pos_z`) junto a campos sueltos de lectura (`t_mod7`, `m_div8`, `s_root9`, `id_clase`, `densidad`, `enlace_c0`), mientras que la lógica hexagonal en $\mathbb{Z}_7^*$ vivía aislada en nodos de $6\text{ bits}$ ($1\text{ byte}$) desacoplados del contenedor de $108\text{ bytes}$.

En una estación fija de memoria donde la conmutación ocurre sin traslación física de objetos en el *heap*, almacenar coordenadas $(x, y, z)$ dentro de cada célula resulta redundante, pues la ubicación espacial ya queda determinada por el índice fijo de la celda dentro de la matriz. Al mismo tiempo, la matriz canónica de $108\text{ bytes}$ ($12\text{ filas} \times 9\text{ columnas}$) ya dividía cada fila en seis columnas de carga, dos columnas de enlace y una columna temporal ($6 + 2 + 1$), anticipando la geometría de un hexágono atravesado por tres surcos.

| Dimensión Arquitectónica | Diseño Previo (Capítulos 1, 2 y 4) | Diseño Unificado Actual (Hexagonal 9B / 108B) |
| :--- | :--- | :--- |
| **Rol de la célula de 9 bytes** | Registro de coordenadas redundantes (`pos_x, pos_y, pos_z`) y contadores sueltos (`t_mod7`, `m_div8`, `s_root9`). | Un hexágono completo de $72\text{ bits}$: $6$ sectores direccionales de carga, $2$ surcos de enlace y $1$ reloj. |
| **Acoplamiento hexagonal $\mathbb{Z}_7^*$** | Desacoplado en nodos independientes de $6\text{ bits}$ ($1\text{ byte}$) para el gas reticular FHP-I. | Integrado nativamente en las $6$ columnas de carga (`C1–C2, C4–C5, C7–C8`) de cada fila de $9\text{ bytes}$. |
| **Conservación en célula aislada** | Violada en `luct_step` v1.1 (el acumulador crecía $+27$ por ciclo, registrado como Negativo N10). | Conservación estricta $\Delta = 0$ mediante intercambio conservativo (`SWAP`) y reloj `C9` desacoplado de la carga. |
| **Relación con la grilla 108B** | Contenedor plano de $12 \times 9$ o almacenamiento arbitrario de $50\text{ B}$ útiles en Ficha 05. | Arreglo de $12$ hexágonos organizados en $2$ hemisferios de $6$ hexágonos ($54\text{ B} + 54\text{ B}$). |

Esta unificación elimina la duplicación entre estructura de memoria y geometría de flujo, estableciendo que cada fila de la grilla de $108\text{ bytes}$ representa una unidad hexagonal completa.

---

## 2. Coordenadas Geométricas de la Forma: Cubo `(6, 6, 6)` y Bipirámide Surcada

La estructura de la célula y del contenedor no parte de una convención arbitraria, sino de dos construcciones geométricas exactas que fijan las coordenadas de forma y sus proyecciones.

### 2.1 El Vóxel Cúbico de Arista 6 y su Proyección Hexagonal

En el espacio discreto tridimensional, la celda unitaria programable se define mediante tres ternas de coordenadas $(x, y, z)$ que fijan su origen, su centro de simetría y su extremo opuesto: el vértice inicial en $P_1 = (1, 2, 3)$, el punto medio de equilibrio en $P_2 = (4, 5, 6)$ y el vértice opuesto en $P_3 = (7, 8, 9)$. La diferencia vectorial entre los extremos arroja la diagonal principal del contorno cúbico:

$$P_3 - P_1 = (7 - 1,\; 8 - 2,\; 9 - 3) = (6, 6, 6)$$

Este vector delimita un cubo de arista exacta $L = 6$, cuyo centro $P_2 = (4, 5, 6)$ se ubica a una distancia perpendicular $h = 3$ de cada una de las seis caras cuadradas ($6 \times 6 = 36$). Al unir el centro $P_2$ con las seis caras del contorno, el cubo queda particionado en exactamente seis pirámides cuadradas congruentes, cada una con volumen $\frac{1}{3} \times 36 \times 3 = 36$. El cubo de arista $6$ constituye el único entero positivo en el que el área superficial total de sus seis caras ($6 \times 36 = 216$) coincide numéricamente con su volumen interior ($6^3 = 216$).

Cuando este vóxel cúbico se proyecta ortográficamente en pantalla a lo largo del eje de mirada dado por la diagonal $(6, 6, 6)$, los tres puntos colineales $P_1$, $P_2$ y $P_3$ colapsan exactamente sobre el origen central de la proyección, mientras las aristas y diagonales del cubo forman un hexágono regular dividido en seis triángulos equiláteros alrededor del centro. Sobre las seis caras del cubo, el ciclo de $1/7$ (`1 → 4 → 2 → 8 → 5 → 7 → 1`) asigna las tres caras frontales visibles (`1, 4, 2`) frente a sus tres contracaras inversas (`8, 5, 7`), manteniendo una suma constante de $9$ por par opuesto y $27$ por ciclo completo. Así, la célula hexagonal de seis sectores emerge directamente de la proyección frontal del vóxel cúbico $(6, 6, 6)$ sobre el plano de lectura.

### 2.2 Plegado de la Grilla `12 × 9` en la Bipirámide Surcada

Al escalar de una célula ($9\text{ bytes}$) al contenedor canónico completo de $108\text{ bytes}$ ($12\text{ filas} \times 9\text{ columnas}$, proporción invariante $12/9 = 4/3$), el tablero plano admite un plegado hacia el eje $Z$ que lo transforma en una bipirámide surcada tridimensional.

Para efectuar este plegado, cuatro filas de la matriz plana se repliegan hacia los polos verticales: las filas extremas `F1` y `F12` convergen en el polo superior $Z+$, mientras que las filas `F5` y `F7` convergen en el polo inferior $Z-$. La distribución resultante de los $108\text{ bytes}$ en la bipirámide queda fijada sin solapes en tres zonas estructurales, tal como muestra la partición del diagrama canónico de la bipirámide surcada.

| Zona Geométrica de la Bipirámide | Filas y Columnas Implicadas | Huella en Bytes | Función Estructural |
| :--- | :--- | :---: | :--- |
| **Caras frontales superiores** | `F2`, `F3`, `F4` (en columnas de carga `C1–C2, C4–C5, C7–C8`) | $18\text{ B}$ | Proyección ascendente (`3` niveles) del hemisferio de potencial. |
| **Ecuador de tránsito (`F6`)** | `F6` (en las $6$ columnas de carga, con pivote `0,5`) | $6\text{ B}$ | Plano central de cruce y bisagra entre ambos hemisferios. |
| **Caras frontales inferiores** | `F8`, `F9`, `F10`, `F11` (en columnas de carga) | $24\text{ B}$ | Proyección descendente (`4` niveles) del hemisferio de masa inercial. |
| **Polos desplegados en eje Z** | `F1` y `F12` en $Z+$; `F5` y `F7` en $Z-$ (todas las columnas) | $36\text{ B}$ | Anclajes polares que cierran el volumen tridimensional ($4 \times 9\text{ B}$). |
| **Tres surcos axiales (`S` y `Z`)** | `C3`, `C6`, `C9` en las $8$ filas frontales (`F2–F4, F6, F8–F11`) | $24\text{ B}$ | Canales de valencia (`C3, C6`) y reloj (`C9`) que surcan la bipirámide. |

La suma exacta de las partes frontales ($18 + 6 + 24 = 48\text{ B}$), los polos en el eje $Z$ ($36\text{ B}$) y los tres surcos axiales ($24\text{ B}$) totaliza exactamente $48 + 36 + 24 = 108\text{ bytes}$. En su sombra lateral proyectada, los tres niveles superiores frontales (`F2–F4`) y los cuatro niveles inferiores frontales (`F8–F11`) articulados sobre el plano ecuatorial `F6` forman el triángulo rectángulo discreto `3-4-5`, donde la hipotenusa de valor $5$ enlaza ambos hemisferios.

---

## 3. Anatomía Bit a Bit de la Célula Hexagonal de 9 Bytes

Reemplazando las coordenadas redundantes por el mapeo geométrico directo, cada fila de $9\text{ bytes}$ ($72\text{ bits}$) codifica un nodo hexagonal completo. La partición $6 + 2 + 1$ asigna seis bytes a los seis triángulos proyectados (mapeados biyectivamente al grupo $\mathbb{Z}_7^* = \{1, 3, 2, 6, 4, 5\}$), dos bytes a los surcos de enlace y un byte al reloj temporal y de paridad.

La lectura bit a bit de cada registro de $9\text{ bytes}$ queda especificada de la siguiente manera:

| Columna | Índice de Byte | Rango de Bits | Rol en el Hexágono y la Bipirámide | Definición Bit a Bit de los Campos |
| :--- | :---: | :---: | :--- | :--- |
| **`C1`** | `0` | `0–7` | Sector `c0` ($a = 1 \in \mathbb{Z}_7^*$, ángulo $0^\circ$) | `bits 0–5`: carga/energía del sector (`0..63`, techo $63$); `bits 6–7`: polaridad y paridad de flujo. |
| **`C2`** | `1` | `8–15` | Sector `c1` ($a = 3 \in \mathbb{Z}_7^*$, ángulo $+60^\circ$) | `bits 0–5`: carga del sector (`0..63`); `bits 6–7`: estado de rebote e incidencia. |
| **`C3`** | `2` | `16–23` | Surco de Enlace 1 (Valencia / Frontera A) | `bits 0–5`: umbral de acoplamiento con vecino o `F6`; `bit 6`: válvula booleana `gate`; `bit 7`: marca de saturación. |
| **`C4`** | `3` | `24–31` | Sector `c2` ($a = 2 \in \mathbb{Z}_7^*$, ángulo $+120^\circ$) | `bits 0–5`: carga del sector (`0..63`); `bits 6–7`: polaridad y paridad de flujo. |
| **`C5`** | `4` | `32–39` | Sector `c3` ($a = 6 \in \mathbb{Z}_7^*$, opuesto $180^\circ$ a `c0`) | `bits 0–5`: carga del sector (`0..63`); `bits 6–7`: estado de rebote complementario ($7 - a$). |
| **`C6`** | `5` | `40–47` | Surco de Enlace 2 (Valencia / Frontera B) | `bits 0–5`: acoplamiento al hemisferio opuesto (`SWAP` por `F6`); `bits 6–7`: carril activo `(k + 1) mod 3`. |
| **`C7`** | `6` | `48–55` | Sector `c4` ($a = 4 \in \mathbb{Z}_7^*$, opuesto $180^\circ$ a `c1`) | `bits 0–5`: carga del sector (`0..63`); `bits 6–7`: polaridad y paridad de flujo. |
| **`C8`** | `7` | `56–63` | Sector `c5` ($a = 5 \in \mathbb{Z}_7^*$, opuesto $180^\circ$ a `c2`) | `bits 0–5`: carga del sector (`0..63`); `bits 6–7`: estado de rebote complementario ($7 - a$). |
| **`C9`** | `8` | `64–71` | Surco Temporal (Reloj $\mathbb{Z}_7^*$ y Paridad) | `bits 0–2`: fase del reloj (`0..6`); `bit 3`: paridad `(u + v) mod 2`; `bits 4–7`: clase modular (`mod 9`). |

En esta disposición, el techo de carga de cada uno de los seis sectores está acotado estrictamente a $6\text{ bits}$ ($2^6 - 1 = 63 = 9 \times 7$), dejando los dos bits superiores de cada byte de carga para control de polaridad, paridad o rebote. El byte `C9` permanece aislado de la suma de cargas en cumplimiento estricto del **Negativo N10**, garantizando que el avance del reloj no altere la masa ni la energía del nodo.

---

## 4. Convivencia Jerárquica en la Grilla: `9 B → 108 B → 432 B` y Caché L1

La célula hexagonal de $9\text{ bytes}$ escala por agregación determinista hacia estructuras cerradas superiores sin modificar su tamaño elemental ni introducir punteros dinámicos.

### 4.1 Niveles de Agregación y Partición `54 / 54` (`90 + 18`)

En el **Nivel 0 (atómico)** reside una única célula hexagonal de $9\text{ bytes}$. Al agrupar doce células contiguas ($12 \times 9 = 108\text{ bytes}$), se conforma el **Nivel 1 (molécula cerrada `Contenedor108B`)**, particionado en dos hemisferios simétricos de $54\text{ bytes}$ cada uno: el Hemisferio Superior (`F1–F6`, desplazamientos `000–053`) destinado a potencial y conducción libre, y el Hemisferio Inferior (`F7–F12`, desplazamientos `054–107`) destinado a masa inercial y retención.

Dentro de los $108\text{ bytes}$, diez filas externas (`F1–F5` y `F8–F12`, totalizando $90\text{ bytes}$) retienen el estado activo del contenedor —subdivididas en cada hemisferio en tres filas de núcleo inercial ($27\text{ B}$) y dos filas de soporte ($18\text{ B}$), donde $27 + 18 = 45\text{ B}$ por hemisferio—. Las dos filas ecuatoriales centrales (`F6` en `045–053` y `F7` en `054–062`, totalizando $18\text{ bytes}$) conforman la **Celda 0**, cumpliendo la identidad $90 + 18 = 108\text{ bytes}$.

Al acoplar cuatro contenedores moleculares en el **Nivel 2 (ciclo completo de 4 cuadrantes)**, el bloque alcanza $4 \times 108 = 432\text{ bytes}$. De este total, $4 \times 90 = 360\text{ bytes}$ ($40$ células de $9\text{ B}$) corresponden al espacio activo de rotación planar, mientras que $4 \times 18 = 72\text{ bytes}$ ($8$ células de $9\text{ B}$, producto *zero-carry* $8 \times 9 = 72$) quedan reservados en Celda 0 como canal exclusivo de transferencia hacia el hemisferio opuesto, impidiendo que la escritura entre cuadrantes sobrescriba los $360\text{ bytes}$ activos. Apilando nueve ciclos de Nivel 2 ($9 \times 432 = 3888\text{ bytes}$, equivalente a $36$ contenedores de $108\text{ B}$), se obtiene el bloque extendido de $360$ células activas ($3240\text{ B}$) y $72$ células libres de reserva ($648\text{ B}$).

### 4.2 Empaquetamiento en Línea de Caché L1 (`64 Bytes`)

Para el barrido secuencial en procesadores modernos sin fallos de cruce de línea de caché (*cache-line splits*), las células se agrupan en bloques planos alineados a $64\text{ bytes}$ (`__attribute__((aligned(64)))`): siete células de $9\text{ bytes}$ ocupan $63\text{ bytes}$ útiles y el byte restante actúa como byte de guarda y alineación (`peaje_c0`), completando exactamente $64\text{ bytes}$. A escala de ciclo de Nivel 2, el bloque completo de $432\text{ bytes}$ cabe íntegramente dentro de siete líneas de caché L1 ($7 \times 64 = 448\text{ bytes}$).

En términos de huella pura de almacenamiento frente a una estructura clásica de vóxel en coma flotante de $64\text{ bytes}$, la célula de $9\text{ bytes}$ ocupa $9.000.000\text{ bytes}$ ($8{,}58\text{ MiB}$) por cada millón de vóxeles frente a $64.000.000\text{ bytes}$ ($61{,}04\text{ MiB}$), lo que equivale a una reducción exacta de $1 - 9/64 = 85{,}94\,\%$ ($7{,}11\times$ más compacto) y $0\text{ MB}$ de dependencia de VRAM.

---

## 5. Mecánica de Tránsito Interno (Paso 1: De Adentro Hacia Afuera)

Para evitar arrastrar sesgos desde la frontera hacia el núcleo, la arquitectura define primero cómo circula, rota, colisiona y cruza la información dentro de la matriz cerrada, de modo que esas exigencias internas dicten después las reglas de entrada.

### 5.1 Operadores Direccionales y Colisiones Intra-Hexágono

Dentro de cada célula de $9\text{ bytes}$, el tránsito entre los seis sectores de carga (`C1, C2, C4, C5, C7, C8`) obedece al isomorfismo con las potencias de la raíz primitiva $3 \pmod 7$, que genera el ciclo ordenado $\{1, 3, 2, 6, 4, 5\}$:

1. **Rotación de $+60^\circ$ (paso de fase quiral):** Equivale a multiplicar el valor director $a \in \mathbb{Z}_7^*$ por $3 \pmod 7$, avanzando el índice de sector como $k \to (k + 1) \bmod 6$.
2. **Rebote de $180^\circ$ en frontera (*bounce-back*):** Equivale al complemento aditivo $7 - a$, invirtiendo directamente las parejas opuestas del hexágono (`C1 ↔ C5`, `C2 ↔ C7`, `C4 ↔ C8`, es decir $k \to (k + 3) \bmod 6$).
3. **Colisiones frontales binarias conservativas ($\Delta = 0$):** Dos paquetes que inciden en direcciones opuestas rotan $+60^\circ$ en ciclo cerrado $\{1, 6\} \to \{3, 4\} \to \{2, 5\} \to \{1, 6\}$ (`0x09 → 0x12 → 0x24 → 0x09`).
4. **Colisiones triples simétricas a $120^\circ$ ($\Delta = 0$):** Tres paquetes equidistantes conmutan de forma biyectiva entre los tripletes complementarios $\{1, 2, 4\} \leftrightarrow \{3, 5, 6\}$ (`0x15 ↔ 0x2A`).
5. **Paridad alternada sin choques destructivos:** Cuando coexisten múltiples flujos simultáneos (como la prueba de cuatro flujos ortogonales y toroidales sobre las seis caras del cubo), los pares de flujos se asignan a paridades opuestas de tablero $(u + v) \bmod 2$. Dado que cada paso invierte la paridad, los grupos permanecen disjuntos en celdas, logrando cero colisiones destructivas y $\Delta = 0$.

Estas reglas bloquean de raíz la creación espuria de partículas documentada en el **Negativo N7** (donde invertir los bits no colisionantes generó un exceso de $+245\,\%$).

### 5.2 Tránsito Inter-Hemisferio, Válvula Booleana y Respiro `54 → 55 → 56`

El acoplamiento entre hemisferios (`F1–F6 ↔ F7–F12`) y entre contenedores vecinos opera mediante cuatro mecanismos deterministas en $\mathcal{O}(1)$ sin saltos condicionales en la ruta caliente:

1. **Intercambio conservativo `SWAP` ($\Delta = 0$):** Toda transferencia entre dos nodos o entre hemisferios resta una cantidad entera exacta $q$ del emisor y suma $q$ al receptor. Cualquier residuo indivisible permanece en el origen o en `F6`, impidiendo la fuga de masa del **Negativo N8** ($-96{,}8\,\%$ al usar Celda 0 como sumidero).
2. **Válvula booleana en los surcos `{C3, C6}`:** Para un techo por celda de $63$, los surcos evalúan la suma de ocupación de frontera $\text{occ}_A + \text{occ}_B$ mediante un bit de compuerta `gate` ($1$ si $\text{occ}_A + \text{occ}_B \le 63$; $0$ si $\text{occ}_A + \text{occ}_B > 63$) y resuelven la ruta por multiplicación entera sin `if/else`: $\text{salida} = \text{gate} \cdot \text{paso}_B + (1 - \text{gate}) \cdot \text{rebote}_A$.
3. **Respiro temporal `54 → 55 → 56` y guarda aislante `F7 = 0x00`:** Cuando `gate == 1` (régimen permeable), el paquete abandona el borde del hemisferio (`54`) e ingresa a la fila ecuatorial `F6` en el tick $t$ (estado `55`, desplegando el contador de estela en $Z$), y se libera hacia el hemisferio opuesto en el tick $t + 1$ cerrando en `56`. Durante la totalidad de la ejecución, los nueve bytes de la fila `F7` (desplazamientos `054–062`, `0x36–0x3E`) permanecen estrictamente en `0x00` como guarda aislante. Cuando `gate == 0` (régimen saturado), la compuerta se cierra y el flujo rebota en exactamente $2$ ticks con cero cruces y $\Delta = 0$.
4. **Permutación de carril, reloj `C9` y cierres de sincronía:** En cada cruce válido por `F6`, el carril de tránsito permuta discretamente mediante $(k + 1) \bmod 3$ y la columna `C9` avanza $(C_9 + 1) \bmod 7$ sin sumarse a la carga. Los relojes acoplados cierran simultáneamente en cero cada $420 = \mathrm{mcm}(20, 21)$ ticks (unificando la referencia sexagesimal $60$ y el toro $63$) y, en el régimen de cuatro flujos sobre el cubo de seis caras, cada $4032 = \mathrm{mcm}(56, 64, 63)$ ticks.

---

## 6. Aduana de Entrada `IF` en `7, 8, 9` (Paso 2: Derivado del Interior)

Las reglas internas de la sección anterior imponen exigencias precisas a los datos externos: ninguna carga por sector puede superar $63$, ninguna escritura puede tocar `F7`, el régimen permeable frente al saturado depende de $\text{occ}_A + \text{occ}_B \le 63$, y los ejes activos requieren un residuo válido en $\mathbb{Z}_7^*$. Para no frenar la ruta caliente del motor, todas las comprobaciones condicionales (`IF`) se concentran **una sola vez en la aduana de inicialización ($t = 0$)**; una vez clasificado y admitido el dato, el núcleo ejecuta sin bifurcaciones.

### 6.1 Adimensionalización Previa y Lectura Triple en `504`

Conforme al Capítulo 5 y al Teorema de Vaschy-Buckingham, las unidades métricas humanas (metros, segundos, kilogramos) actúan únicamente como transductores del observador y no como propiedades intrínsecas del contenedor. Antes de evaluar cualquier condición `IF`, la magnitud externa se convierte en una razón adimensional o en un entero en punto fijo $N \in \mathbb{N}_0$, sobre el cual se calculan tres lecturas ortogonales:

* **Espacio (`div 9`):** $C = N \bmod 9$ (identifica la columna `C1..C8` o el cierre `C9` cuando $C = 0$) y $F = \lfloor N / 9 \rfloor$ (cuenta cuántas filas completas de $9\text{ B}$ se llenan).
* **Materia / Ocupación (`div 8`):** $Q = N \gg 3$ (octante de ocupación mediante desplazamiento de $3\text{ bits}$) y $R = N \mathbin{\&} 7$ (subposición octal de $0$ a $7$, cuya firma decimal termina exactamente en $0$, $1$, $2$ o $3$ cifras antes del $5$ final).
* **Tiempo (`div 7`):** $T = N \bmod 7$ (ubica la fase activa dentro de $\{1, 3, 2, 6, 4, 5\}$ frente al reposo de cierre $T = 0$).

Al ser $7$, $8$ y $9$ coprimos entre sí, la terna $(C, N \bmod 8, T)$ ubica cualquier estado de entrada de manera única e inequívoca dentro del **Módulo Maestro $504 = 7 \times 8 \times 9$**.

### 6.2 Tabla de Decisión `IF` de Entrada

La aduana de entrada evalúa en orden estricto las siguientes siete condiciones sobre $(N, C, Q, R, T)$ antes de habilitar la ejecución del kernel:

| Orden | Condición `IF` sobre $(N, C, Q, R, T)$ | Estado Asignado en la Grilla | Acción del Motor en `t = 0` |
| :---: | :--- | :--- | :--- |
| **1** | $N < 0$, o carga por sector $> 63$, o intento de escritura en `F7`, o violación de simetría/resolución | **`RANGO_INSUFICIENTE`** (*Wu Wei*) | **Rechazo inmediato.** No ejecuta ningún ciclo; el caso se declara fuera del dominio del instrumento. |
| **2** | $C == 0$ ($N \bmod 9 == 0$) y $T == 0$ ($N \bmod 7 == 0$) | **`REPOSO_CIERRE_C9`** (Cierre neutro $63 = 9 \times 7$) | **Admitido en reposo.** Se asigna a la columna temporal `C9` como ancla de referencia sin flujo activo. |
| **3** | $C \in \{3, 6\}$ y ocupación de frontera $\text{occ}_A + \text{occ}_B \le 63$ | **`ENLACE_PERMEABLE_F6`** (Válvula `gate = 1`) | **Admitido en puente.** Habilita intercambio `SWAP` ($\Delta = 0$) por `F6` (`54 → 55 → 56`) con `F7 = 0x00`. |
| **4** | $C \in \{3, 6\}$ y ocupación de frontera $\text{occ}_A + \text{occ}_B > 63$ | **`ENLACE_SATURADO`** (Válvula `gate = 0`) | **Admitido con rebote.** Cierra paso al hemisferio opuesto y refleja en $2$ ticks manteniendo $\Delta = 0$. |
| **5** | $C \in \{1, 2, 4, 5, 7, 8\}$ y pivote octal ($N \equiv 40 \pmod{64}$ en modo estricto, o $Q \equiv 5 \pmod 8$ en banda) y $T \in \{1..6\}$ | **`ACTIVO_CONTRACCION`** (Salto $3/2$) | **Admitido en eje activo de contracción.** Aplica el operador de salto $3/2$ (conservando residuo entero si se usa banda $40..47$). |
| **6** | $C \in \{1, 2, 4, 5, 7, 8\}$ y no cumple pivote octal y $T \in \{1..6\}$ | **`ACTIVO_REDISTRIBUCION`** (Flujo $10/7$) | **Admitido en eje activo de flujo.** Aplica el operador de redistribución $10/7$ avanzando por $\mathbb{Z}_7^*$. |
| **7** | $C == 0$ o $T == 0$ cuando el fenómeno declarado exige flujo activo continuo | **`INCOMPATIBLE_CON_INSTRUMENTO`** | **Rechazo previo.** Evita simular un fenómeno dinámico sobre un estado de reposo o cierre. |

Respecto a la condición 5, el pivote estricto $N \equiv 40 \pmod{64}$ ($R = 0$, $40 \times 3/2 = 60$ entero exacto) opera como configuración por defecto para preservar exactitud sin residuos en la rama de salto, mientras que la banda octal completa $Q \equiv 5 \pmod 8$ ($40..47$, $12{,}5\,\%$ de los estados) puede habilitarse como modo experimental reteniendo el residuo impar en `F6`.

---

## 7. Protocolo de Nuevas Pruebas de Rendimiento y Auditoría en Silicio

Para validar esta actualización en Google AI Studio y generar una nueva implementación ejecutable en C99 y TypeScript, el código resultante debe superar un protocolo de pruebas que incorpora las correcciones metodológicas del **Informe Etapa A** y la **Ficha de Puente 05**, evitando afirmaciones de rendimiento no medidas o comparativas asimétricas.

### 7.1 Estándar de Compilación, Líneas Base y Reglas de Medición

Todo código fuente en C99 debe compilar sin advertencias ni errores bajo estándar estricto (`gcc -std=c99 -O3 -Wall -Wextra -Werror`) empleando `posix_memalign` con `_POSIX_C_SOURCE 200112L` para alineación a $64\text{ bytes}$ (evitando `aligned_alloc` de C11, que falla bajo `-std=c99 -Werror`), validar en tiempo de compilación que `sizeof` de la nueva célula hexagonal sea exactamente $9\text{ bytes}$, el bloque L1 sea $64\text{ bytes}$ y el contenedor sea $108\text{ bytes}$, y verificar mediante `objdump -d` la ausencia total de saltos condicionales (`0` instrucciones `j*`) en la función *branchless* de actualización.

Para garantizar una comparativa justa en silicio, los benchmarks deben cumplir cinco condiciones obligatorias:

1. **Mediana de 15 corridas sin `volatile`:** Medir el tiempo por actualización en nanosegundos sobre la mediana de $15$ ejecuciones independientes utilizando acumuladores locales para el *checksum*, evitando que `volatile` fuerce escrituras artificiales a memoria que distorsionen la velocidad de la línea base.
2. **Tres implementaciones bajo idéntica carga:** Comparar la nueva célula hexagonal de $9\text{ bytes}$ (`108 B` / `432 B`) frente a la estructura previa `Celula9B` de coordenadas (`x, y, z, material, densidad, fase`) y frente a una línea base equivalente en coma flotante (`BaselineStruct_double`) ejecutando los mismos ticks y reglas de parada.
3. **Reporte honesto de código *branchless* frente a `if/else`:** Tal como demostró la Etapa A (donde `motor_posicional_108b` *branchless* marcó $22{,}589\text{ ns/paso}$ frente a $6{,}124\text{ ns/paso}$ de la línea base por crecimiento de instrucciones al desenrollar arcos), el reporte debe registrar la razón medida tal cual sin suponer que eliminar saltos es siempre más rápido que saltar celdas vacías.
4. **Cálculo exacto de huella y sellado criptográfico:** Reportar la compresión de $1 - 9/64 = 85{,}94\,\%$ ($8{,}58\text{ MiB}$ por $10^6$ células frente a $61{,}04\text{ MiB}$), medir la lectura plana secuencial en bloques L1 de $64\text{ bytes}$ con verificación `memcmp() == 0`, y sellar código, salidas CSV deterministas y reporte en `SHA256SUMS.txt`.
5. **Prohibición de trigonometría en núcleo:** Verificar estáticamente $0$ llamadas a `Math.cos`, `Math.sin`, `exp()`, `pow()` o `rotateZ3D` dentro de la ruta caliente.

### 7.2 Matriz de Invariantes y Controles Negativos Obligatorios

Además de la velocidad en silicio, la nueva versión solo se considera conforme si aprueba al $100\,\%$ la verificación de invariantes deterministas y detecta deliberadamente todos los controles negativos de sabotaje:

| ID de Prueba | Naturaleza | Condición Verificada o Sabotaje Inyectado | Criterio de Aceptación / Detección |
| :--- | :--- | :--- | :--- |
| **`T_HEX_ROT`** | Invariante | Rotación $+60^\circ$ ($3a \bmod 7$), rebote $7 - a$, colisiones `0x09→0x12→0x24` y `0x15↔0x2A` | $\Delta = 0$ en los $6$ sectores; $0$ bits perdidos o creados. |
| **`T_RESPIRO`** | Invariante | Ejecución de $420$ y $4200$ ticks en `432 B` (`360 + 72`) con frontera permeable | $\Delta = 0$ en todos los ticks; `F7 == 0x00` en el $100\,\%$ de ticks; retardo exacto `54→55→56`. |
| **`T_QUAD_4032`** | Invariante | Cuatro flujos simultáneos con paridad alternada $(u + v) \bmod 2$ durante $4032$ ticks | $0$ choques destructivos; $\Delta = 0$; cierre simultáneo en $\mathrm{mcm}(56, 64, 63) = 4032$. |
| **`T_HASH`** | Determinismo | Dos corridas independientes y comparación `-O0` vs `-O3` | `SHA-256` idéntico bit a bit en `SHA256SUMS.txt` y `cmp -s` igual a $0$ sobre CSV exportados. |
| **`T_C9_CEL0`** | Independencia | Congelar contador `C9` o escribir basura en bytes reservados de Celda 0 | Estado de carga de los $6$ sectores idéntico bit a bit (prueba de desacoplamiento N10). |
| **`CN1` (No-SWAP)** | Control Negativo | Aplicar transferencia en el receptor sin restar $q$ en el emisor | Falla inmediata de conservación ($\Delta \neq 0$ detectado). |
| **`CN2` (Acarreo)** | Control Negativo | Evaluar convolución $3 \times 3$ frente a $8 \times 9$ en tabla *zero-carry* | Detecta coeficiente de acarreo $\ge 2$ en $3 \times 3$ y $\le 1$ en $8 \times 9$. |
| **`CN3` (Desfase)** | Control Negativo | Inspeccionar relojes en el tick $419$ antes del cierre $420$ | Detecta desfase $(19, 20) \neq (0, 0)$. |
| **`CN4` (Guarda F7)** | Control Negativo | Inyectar escritura no nula sobre la fila `F7` (`054–062`) | Aduana o monitor detecta violación de guarda (`sum(F7) > 0`). |
| **`CN5` (Admitancia)** | Control Negativo | Inyectar carga $> 63$ por sector o entrada con $N < 0$ en `t = 0` | Aduana `IF` rechaza inmediatamente con `RANGO_INSUFICIENTE`. |

Al entregar este documento junto con los criterios de la tabla anterior, cualquier sistema auditor o entorno de generación como Google AI Studio dispone de la especificación exacta de memoria, las reglas de transición en $\mathcal{O}(1)$, las compuertas previas de entrada y los controles de falsación necesarios para implementar y verificar la nueva arquitectura sin ambigüedades.
