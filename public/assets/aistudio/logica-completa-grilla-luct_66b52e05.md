# Lógica Completa de la Grilla LUCT: Arquitectura de 9, 64, 108 y 432 Bytes, Proyección 3D y Dinámica Discreta en 8³

La arquitectura de Informática Cinética (LUCT — Lógica Unificada de Contenedor Toroidal) sustituye el espacio continuo en coma flotante (IEEE 754) por una estación fija de memoria discreta gobernada por aritmética entera y modular en tiempo constante $\mathcal{O}(1)$. Este documento consolida en una sola especificación técnica toda la lógica estructural, aritmética, geométrica y cinemática de la grilla: desde la célula elemental de $9\text{ bytes}$ y el contenedor canónico de $12 \times 9 = 108\text{ bytes}$ hasta su despliegue cartesiano en 3D, las leyes de división finita en base $10$ y binario, la corrección del crecimiento fractal sobre la matriz $8^3$ ($512$ vóxeles), las reglas de conservación exacta ($\Delta = 0$) y los límites declarados junto con los negativos oficiales registrados durante las auditorías en silicio.

---

## 1. Principio Rector y Niveles de Evidencia de la Grilla

El núcleo LUCT parte de cuatro postulados operacionales documentados en la especificación de flujo determinista sobre aritmética modular: tratar la unidad como contenedor binario lleno ($R_n = 2^n - 1$, postulado P1), prohibir la pérdida de información reinyectando todo excedente mediante intercambio conservativo (postulado P2), resolver el estado por lectura posicional directa sobre la red en lugar de integrar trayectorias dinámicas en punto flotante (postulado P3) y exigir autovalidación endógena mediante controles negativos (postulados P4 y P5).

Para evitar confusiones entre matemática pura, mediciones reproducibles en hardware e hipótesis de modelado, el corpus metodológico del Capítulo 7 separa estrictamente el modelo en tres niveles epistémicos. Toda identidad modular, conteo entero y teorema algebraico pertenece al **Nivel 1**. Toda ejecución determinista compilada bajo ANSI/ISO C99 estricto (`-std=c99 -O3 -Wall -Wextra -Werror`) o verificada en TypeScript sin ramas ni pérdida de masa pertenece al **Nivel 2**. Finalmente, las lecturas fenomenológicas sobre física de frontera o analogías estructurales quedan delimitadas en el **Nivel 3**, bajo la regla explícita de que LUCT no reclama constituir una nueva física fundamental ni sustituye las ecuaciones del continuo en $\mathbb{R}^3$.

---

## 2. Jerarquía de Empaquetamiento en Silicio: de 9 Bytes a 3888 Bytes

Uno de los errores más frecuentes al intentar generar simulaciones 3D consiste en confundir los estratos de memoria de la arquitectura. La célula de $9\text{ bytes}$ no se reemplaza al escalar: crece por agregación jerárquica contigua sobre arreglos planos (`Uint8Array` en TypeScript o estructuras empaquetadas `#pragma pack(1)` en C99), eliminando punteros dinámicos en *heap*, árboles dispersos (*Octrees* / BVH) y dependencia de memoria VRAM.

La siguiente tabla resume los cinco estratos exactos de la jerarquía y el rol específico de cada uno dentro del motor completo.

| Estrato | Composición Exacta | Tamaño | Función Arquitectónica en el Sistema |
| :--- | :--- | :---: | :--- |
| **Nivel 0: Célula elemental** | $1$ fila de $9$ columnas ($72\text{ bits}$) | $9\text{ B}$ | Unidad atómica de estado: coordenadas discretas, material, densidad y reloj modular en $\mathbb{Z}_7^*$. |
| **Alineación L1: Nodo de caché** | $7$ células ($63\text{ B}$) + $1\text{ B}$ de guarda | $64\text{ B}$ | Unidad física de transporte en CPU; satura una línea de caché L1 con cero *cache-line splits* en barrido secuencial. |
| **Nivel 1: Contenedor canónico** | $12\text{ filas} \times 9\text{ columnas}$ | $108\text{ B}$ | Molécula cerrada dipolar ($54 + 54\text{ B}$), con $90\text{ B}$ activos y $18\text{ B}$ de Celda 0 para tránsito conservativo. |
| **Nivel 2: Ciclo de 4 cuadrantes (1A)** | $4$ contenedores de $108\text{ B}$ | $432\text{ B}$ | Bloque mínimo cerrado para giro planar ($360\text{ B}$ activos = $40$ células) y salto 3D por Celda 0 ($72\text{ B}$ = $8$ células). |
| **Nivel 3: Bloque expandido (1B)** | $9$ ciclos 1A ($36$ contenedores) | $3888\text{ B}$ | Escala superior donde la unidad libre pasa de byte a célula: $360$ células activas ($3240\text{ B}$) + $72$ células libres ($648\text{ B}$). |

En la unidad de $9\text{ bytes}$, los Capítulos 1 y 4 documentan dos distribuciones complementarias según el módulo: el kernel de ejecución (`Celula9B` en `luct_kernel_c99.c`) empaqueta $3$ coordenadas `int16_t` (`x, y, z`, $6\text{ B}$) seguidas de `material` ($1\text{ B}$), `densidad` ($1\text{ B}$) y `fase` ($1\text{ B}$), mientras que el formato de almacenamiento plano (`luct_cell_t` en `test_luct_storage.c`) asigna $1\text{ byte}$ por campo a `pos_x, pos_y, pos_z, t_mod7, m_div8, s_root9, id_clase, densidad, enlace_c0`. Al agruparse en el nodo L1 de $64\text{ bytes}$ (`BloqueL1_64B`), las $7$ células contiguas se subdividen en un núcleo inercial de $3\text{ células}$ ($27\text{ B}$) más una corteza de propagación de $4\text{ células}$ ($36\text{ B}$) y $1\text{ byte}$ de guarda (`peaje_c0`).

En términos de compresión espacial pura, almacenar $1.000.000$ de vóxeles mediante células de $9\text{ bytes}$ exige exactamente $9.000.000\text{ bytes}$ ($8{,}58\text{ MiB}$ planos). Frente a un vóxel clásico en `float32` de $64\text{ bytes}$ ($61{,}04\text{ MiB}$), la reducción verificada en el Informe de Etapa A asciende exactamente a $1 - 9/64 = 85{,}94\,\%$, logrando un recorrido secuencial en CPU medido en torno a $0{,}54\text{ ns/vóxel}$ ($0{,}48\text{ ns}$ en nodos de $64\text{ B}$) frente a $2{,}63\text{ ns/vóxel}$ en la estructura clásica.

### Desacoplamiento Obligatorio Entre Motores

La documentación de los Capítulos 1, 2 y 4 establece una frontera estricta entre tres motores que conviven en el proyecto pero operan con estructuras distintas:

1. **Kernel autoportante de $9\text{ bytes}$ (`luct_step_branchless`):** Evoluciona cada célula de forma independiente en $\mathcal{O}(1)$ sin saltos condicionales. Como demostró el Negativo N10, su campo interno acumula $+27$ por ciclo de $7$ ticks, por lo que está reclasificado formalmente como **registro de fase modular**, no como masa física conservada.
2. **Simulador hidrodinámico FHP-I en $\mathbb{Z}_7^*$:** Modela fluidos laminares incompresibles sobre una celosía hexagonal bidimensional utilizando nodos de **$1\text{ byte}$ ($6\text{ bits}$)** y una tabla de colisión canónica de $64$ entradas. En la corrida v1.3 (`NX = 320`, `NY = 64`, `20.000` pasos, forzado `0,15 %`), alcanza conservación exacta $\Delta = 0$ sobre $35.586$ partículas y perfil parabólico de Poiseuille con $R^2 = 0{,}9899$.
3. **Motor posicional de $108\text{ B}$ / $432\text{ B}$:** Es el eslabón que acopla $12$ células de $9\text{ bytes}$ en un contenedor conservativo ($90 + 18\text{ B}$) y $4$ contenedores en un ciclo de $4$ cuadrantes ($360 + 72\text{ B}$), habilitando el transporte conservativo ($\Delta = 0$) hacia la tercera dimensión sin pisar las regiones activas de los cuadrantes adyacentes.

---

## 3. Anatomía Interna de la Matriz 12 × 9 (108 Bytes)

El contenedor canónico de $108\text{ bytes}$ ($864\text{ bits}$) responde a la razón armónica invariante de $12\text{ filas}$ por $9\text{ columnas}$ ($12 / 9 = 4 / 3$). Cada fila $F_k$ ($k \in \{1, \dots, 12\}$) comienza en el desplazamiento $\text{offset}(F_k) = (k - 1) \times 9$.

### 3.1 Partición Vertical Dipolar y Escisión de Celda 0 (F6 vs. F7)

En la lectura estructural básica, las $12$ filas se dividen en un Hemisferio Superior ($F_1$ a $F_6$, offsets `000–053`, $54\text{ B}$) dedicado al potencial externo y la conducción libre, y un Hemisferio Inferior ($F_7$ a $F_{12}$, offsets `054–107`, $54\text{ B}$) dedicado a la masa inercial y la retención. En el ecuador geométrico ($54 \mid 54$) reside la **Celda 0** ($F_6 + F_7 = 18\text{ B}$).

Sin embargo, el desarrollo de la métrica de respiro demostró que Celda 0 no puede operar como un bloque indistinto ni como sumidero libre (Negativo N8, que destruía el $-96{,}8\,\%$ de la masa en $100$ ticks). Para garantizar conservación exacta y evitar colisiones entre hemisferios, las $12$ filas se estructuran funcionalmente en cuatro zonas diferenciadas:

| Rango de Filas | Offsets (Decimal / Hex) | Bytes | Rol Funcional en el Contenedor |
| :--- | :--- | :---: | :--- |
| **$F_1$ – $F_5$** | `000–044` (`0x00–0x2C`) | $45\text{ B}$ | **Hemisferio Superior activo:** potencial elástico, impulso y conducción periférica. |
| **$F_6$** | `045–053` (`0x2D–0x35`) | $9\text{ B}$ | **Esclusa activa de Celda 0:** canal de tránsito con retardo de $1$ tick ($54 \to 55 \to 56$, $v = 0$). |
| **$F_7$** | `054–062` (`0x36–0x3E`) | $9\text{ B}$ | **Estátor de guarda inmutable:** debe permanecer estrictamente en `0x00` en el $100\,\%$ de los ticks. |
| **$F_8$ – $F_{12}$** | `063–107` (`0x3F–0x6B`) | $45\text{ B}$ | **Hemisferio Inferior activo:** masa inercial, retención y contraparte del intercambio. |

En la escala 1A ($4$ cuadrantes $\times 108\text{ B} = 432\text{ B}$), los $72\text{ bytes}$ de Celda 0 quedan partidos exactamente en **$36\text{ B}$ de tránsito activo ($4 \times F_6$)** y **$36\text{ B}$ de barrera aislante ($4 \times F_7 = \texttt{0x00}$)**. Durante la transición de respiro, todo paquete que alcanza el límite $54$ entra en $F_6$ en el tick $t$ (estado $55$, incrementando el contador del eje $Z$ sin alterar la suma total de carga) y se libera al hemisferio opuesto en el tick $t + 1$ cerrando en el piso $56$ (o redistribuyendo $56 + 1$ en el mismo hemisferio si excede la cota).

### 3.2 Anatomía Horizontal de las 9 Columnas y el Estátor {3, 6, 9}

Dentro de cada fila de $9\text{ bytes}$, las columnas $C_1$ a $C_9$ se organizan en tres funciones ortogonales que separan los $6$ dígitos activos del grupo multiplicativo $\mathbb{Z}_7^*$ ($1, 4, 2, 8, 5, 7$) del estátor de control disjunto $\{3, 6, 9\}$:

* **Columnas de Carga / Materia ($C_1\text{–}C_2$, $C_4\text{–}C_5$, $C_7\text{–}C_8$, $6\text{ bytes}$ / $48\text{ bits}$):** Almacenan coordenadas discretas $(X, Y, Z)$, masa inercial, densidad de bits y valores de potencial o flujo.
* **Compuertas de Enlace y Valencia ($C_3$ y $C_6$, $2\text{ bytes}$ / $16\text{ bits}$):** Actúan como puertos de acoplamiento e impedancia hacia registros adyacentes y saltos a la tercera dimensión sin requerir punteros dinámicos.
* **Columna Temporal ($C_9$, $1\text{ byte}$ / $8\text{ bits}$):** Gobierna el reloj cíclico módulo $7$ ($6$ fases activas y $1$ fase neutra de cierre en $t \equiv 0 \pmod 7$) y el cierre de paridad digital módulo $9$.

En conjunto, las columnas $\{3, 6, 9\}$ constituyen el **estátor fijo ("El Silencio")**: jamás transportan materia inercial directa, sino que regulan la conectividad ($C_3, C_6$) y la cadencia temporal ($C_9$) de las $6$ columnas de datos.

---

## 4. Proyección Cartesiana de 2D a 3D dentro de los 108 Bytes

Cuando la matriz $12 \times 9$ se proyecta como un tablero cartesiano tridimensional, la simetría bilateral de las $9$ columnas y la compresión de las $12$ filas explican cómo el contenedor aloja los ejes $(X, Y, Z)$ sin añadir bytes externos.

### 4.1 La Columna Central C5 y la Compresión 108 → 90 → 54 + 36

Dividir la matriz verticalmente por su eje central —la **Columna 5 ($C_5$)**— parte cada fila en $4{,}5$ columnas a la izquierda y $4{,}5$ columnas a la derecha ($4\text{ bytes} + 0{,}5\text{ de } C_5$ por lado). Sobre los distintos cortes horizontales, el reparto de bytes entre ambos hemisferios laterales es exacto:

| Nivel de Corte | Filas Activas | Total Bytes | Lado Izquierdo | Lado Derecho | Significado Geométrico |
| :--- | :---: | :---: | :---: | :---: | :--- |
| **Contenedor completo** | $12$ filas | $108\text{ B}$ | $54\text{ B}$ | $54\text{ B}$ | Partición dipolar completa ($6 + 6$ filas). |
| **Corte de guarda ($-18\text{ B}$)** | $10$ filas | $90\text{ B}$ | $45\text{ B}$ | $45\text{ B}$ | Espejo $45 \mid 45$ en base decimal ($10 \times 9$) y $\pmod 9$. |
| **Plano $XY$ activo ($-36\text{ B}$ a $Z$)** | $6$ filas | $54\text{ B}$ | $27\text{ B}$ | $27\text{ B}$ | Las $6$ filas activas de $XY$, emparejadas con el ciclo de $6$ fases $142857$ ($\sum = 27$). |
| **Soporte de eje $Z$** | $4$ filas | $36\text{ B}$ | $18\text{ B}$ | $18\text{ B}$ | Cuatro filas de anclaje en profundidad que sostienen los límites de $Z$. |

La suma recompone exactamente el contenedor completo: $54\text{ B (plano } XY) + 36\text{ B (eje } Z) + 18\text{ B (Celda 0: } F_6 + F_7) = 108\text{ bytes}$. En esta lectura, las $6$ filas activas del plano $XY$ ($54\text{ B}$) coinciden una a una con las $6$ estaciones de $\mathbb{Z}_7^*$ ($1, 4, 2, 8, 5, 7$), mientras que el eje $C_5$ mantiene el equilibrio $27 \mid 27$ entre los dos lados.

### 4.2 Variante de Anclaje en Extremos (F1, F5, F7, F12 en Z) y Desbalance en XY

Si se asignan al eje $Z$ las dos filas que flanquean a $F_6$ ($F_5$ y $F_7$, $18\text{ B}$) junto con las dos filas de cierre exterior ($F_1$ y $F_{12}$, $18\text{ B}$), el soporte en $Z$ conserva los mismos $36\text{ bytes}$ ($4$ filas), mientras que el plano $XY$ restante queda formado por **$8$ filas ($72\text{ B}$)** descompuestas en $3 \times 9\text{ B}$ arriba ($F_2\text{–}F_4 = 27\text{ B}$), $1 \times 9\text{ B}$ en el centro desplazado ($F_6 = 9\text{ B}$) y $4 \times 9\text{ B}$ abajo ($F_8\text{–}F_{11} = 36\text{ B}$). Como $12$ es par, elegir a $F_6$ sola como centro desplazado introduce una diferencia estructural de exactamente $1$ fila ($9\text{ B}$) entre el bloque inferior ($4 \times 9$) y el superior ($3 \times 9$), evitando el empate estático y manteniendo $8$ filas activas en $XY$ correspondientes a la base octal ($\div 8$).

---

## 5. Fundamentos Aritméticos y Geométricos que Gobiernan la Grilla

La dinámica de la grilla no usa funciones trigonométricas ni aproximaciones continuas porque sus constantes de escala y sus ángulos de giro emergen de cuatro propiedades exactas de la aritmética entera y decimal.

### 5.1 División por 8 (5³ = 125), División por 5 y la Singularidad del 6

Por el **Lema de División por 8** (Capítulo 1), todo entero no negativo $N$ se descompone en tiempo constante mediante desplazamiento binario (`N >> 3`) y máscara (`N & 0x07`) sin FPU:

$$\frac{N}{8} = Q + \frac{R \cdot 125}{10^3}, \qquad R \in \{0, 1, 2, 3, 4, 5, 6, 7\}$$

Al multiplicar las fracciones unitarias de $\div 8$ por $10^3$, el divisor $8 = 2^3$ cancela el factor $2^3$ de $1000$, dejando intacta la base cúbica $5^3 = 125$. Al analizar las fracciones dentro de la unidad $(0, 1)$ bajo el filtro de eliminar decimales infinitos ajenos al ciclo del $7$ (los múltiplos de $3$ y $9$), toda la geometría finita se parte en dos familias disjuntas en base $10 = 2 \times 5$:

1. **Bisecciones por potencias de $2$ ($\div 2, \div 4, \div 8$):** Todos sus resultados finitos terminan en $5$. Los $4$ octavos pares ($0{,}25; 0{,}5; 0{,}75; 1$) se repiten en $\div 2$, $\div 4$ y $\div 6$, mientras que los **$4$ octavos impares** son exclusivos de $\div 8$ dentro de la unidad y se factorizan como $5^3 \times \{1, 3, 5, 7\}$: $125 = 5^3$, $375 = 5^3 \times 3$, $625 = 5^4$ y $875 = 5^3 \times 7$. Sus longitudes decimales ($3, 2, 3$ antes de $0{,}5$ y $3, 2, 3$ después) forman el equilibrio simétrico **$8 \mid 1 \mid 8$** en torno al cierre medio $4/8 = 0{,}5$.
2. **Paridad doblada por división entre $5$ ($\div 5$):** En base $10$, dividir entre $5$ equivale a multiplicar por $2$ y correr la coma ($N / 5 = 2N / 10$). Por ello, los únicos decimales cerrados que no terminan en $5$ en la unidad ($0{,}2; 0{,}4; 0{,}6; 0{,}8$) y en la escala $N = 6..9$ ($1{,}2; 1{,}4; 1{,}6; 1{,}8$, equivalentes a $6\times 2, 7\times 2, 8\times 2, 9\times 2$ escalados por $10$) corresponden exclusivamente a la división por $5$, marcando la banda límite antes de cerrar en entero.

Asimismo, al dividir $N / d$ para $N \in \{2, \dots, 9\}$, el **$6$** es el único número que no produce ningún decimal infinito al dividirse por todos sus antecesores ($6/1=6, 6/2=3, 6/3=2, 6/4=1{,}5, 6/5=1{,}2, 6/6=1$), mientras que al invertir hacia la unidad ($k / D$) es el **$8$** el único compuesto grande que absorbe a $2$ y $4$ sin producir decimales infinitos.

### 5.2 El Plano de Apoyo Z = 5, Paralelogramo 5 × 5 y Binarios Zero-Carry

Si se asignan los dígitos decimales de las fracciones finitas a coordenadas espaciales fijando el **$5$** (el punto medio $4/8 = 0{,}5$) como plano de apoyo exclusivo $Z = 5$ (con $Z = 0$ en el cierre $1{,}0$), se observa una transición directa de 1D a 2D entre $\div 4$ y $\div 8$:

* **En $\div 4$:** Los dos extremos fraccionarios ($0{,}25$ y $0{,}75$) fijan únicamente las alturas $2$ y $7$ sobre $Z = 5$ ($2 + 7 = 9$), formando un segmento vertical de longitud $5$ sin desplazamiento en $X$.
* **En $\div 8$:** Los cuatro octavos impares de $3$ decimales viven todos exactamente en el plano $Z = 5$ y despliegan los niveles $y = 2$ y $y = 7$ horizontalmente en un **paralelogramo exacto de lado $5$ y altura $5$**: $(1, 2, 5)$, $(3, 7, 5)$, $(6, 2, 5)$ y $(8, 7, 5)$. Sus diagonales se cruzan en el centro $(4{,}5;\; 4{,}5;\; 5)$ formando dos triángulos opuestos (reloj de arena invertido), y cada par espejo que suma $1$ cumple la involución a $9$ en ambos ejes planos ($1 + 8 = 9$, $3 + 6 = 9$, $2 + 7 = 9$).

Al extraer los pares planos $(x, y)$ de esos cuatro vértices como enteros decimales (**$12, 37, 62, 87$**), su estructura binaria exhibe propiedades exactas de empaquetamiento:

| Fracción | Coordenada $(x, y, z)$ | Par $(x, y)$ | Binario (7 bits) | Residuo mod 7 / mod 9 | Propiedad Binaria Clave |
| :---: | :---: | :---: | :---: | :---: | :--- |
| **$1/8$** | $(1, 2, 5)$ | $12$ | `0001100` | $5$ / $3$ | Comparte el bit $2^2 = 4$ con los otros tres vértices. |
| **$3/8$** | $(3, 7, 5)$ | $37$ | `0100101` | $2$ / $1$ | Con $62$: `37 OR 62 = 63` (toro completo de 6 bits). |
| **$5/8$** | $(6, 2, 5)$ | $62$ | `0111110` | $6$ / $8$ | Con $37$: `37 AND 62 = 36`, `37 XOR 62 = 27`, `37 + 62 = 99`. |
| **$7/8$** | $(8, 7, 5)$ | $87$ | `1010111` | $3$ / $6$ | Con $12$: `12 AND 87 = 4`, `12 XOR 87 = 91`, `12 + 87 = 99`. |

Los cuatro números avanzan con paso constante $+25$ ($5^2$), poseen $4$ como único bit encendido en común (`12 & 37 & 62 & 87 = 4`) y su par interior ($37, 62$) satura exactamente los $6$ bits del toro ($63 = 111111_2$) con diferencia simétrica $27$. A su vez, el Teorema 5.1 (*Isomorfismo Zero-Carry*) demuestra que la multiplicación de cadenas binarias leídas como decimales coincide dígito a dígito con el producto binario cuando ningún coeficiente de la convolución alcanza $2$ ($\max_k c_k < 2$). Los siete cruces maestros del contenedor cumplen esta condición sin acarreo: $7 \times 9 = 63$ (`111111`), $7 \times 8 = 56$ (`111000`), $6 \times 9 = 54$ (`110110`), $5 \times 9 = 45$ (`101101`), $3 \times 9 = 27$ (`11011`), $3 \times 5 = 15$ (`1111`) y $8 \times 9 = 72$ (`1001000`), frente al control negativo $3 \times 3 = 9$ donde `11 x 11 = 121` diverge de `1001`.

### 5.3 Del 2×2×2 al 3×3×3: Máscaras 4/5 y 5/4, Espejo del 9 y Criba 6k ± 1

En cubos de lado par ($2\times 2\times 2$ o $4\times 4\times 4$), el centro geométrico cae en la junta entre bloques (centro $= 0$). Al pasar del $2\times 2$ ($4$ bloques) al $3\times 3$ ($9$ bloques), emerge un bloque central físico ($1$) rodeado por $5$ celdas de margen ($3^2 - 2^2 = 5$), mientras que en 3D el margen crece en $19$ celdas ($3^3 - 2^3 = 19$). Sobre esa grilla de $3 \times 3$, las dos máscaras simétricas —la cruz diagonal `X` (`101 / 010 / 101`) y la cruz ortogonal `+` (`010 / 111 / 010`)— comparten únicamente el centro `1` y particionan el plano exactamente en **$5$ unos y $4$ ceros** (o **$4$ unos y $5$ ceros** si se aísla la periferia).

Esta partición $4/5 \leftrightarrow 5/4$ se refleja de forma directa en el **Espejo Posicional del 9**: para todo índice $k \in \{1, \dots, 5\}$ y su espejo $11 - k$, el producto $9 \times k = 10A + B$ se invierte sin cálculo en $9 \times (11 - k) = 10B + A$ ($09 \leftrightarrow 90$, $18 \leftrightarrow 81$, $27 \leftrightarrow 72$, $36 \leftrightarrow 63$, $45 \leftrightarrow 54$). Las restas sucesivas entre pares son $81, 63, 45, 27, 9$ (paso $-18 = -2 \times 9$), y el pivote central ocurre exactamente entre $k = 5$ ($45$) y $k = 6$ ($54$), donde los hemisferios del contenedor de $108\text{ B}$ ($54 + 54$) y el tramo activo de $90\text{ B}$ ($45 + 45$) intercambian signo con diferencia $54 - 45 = 9$ y soporte $45 - 27 = 18$.

En paralelo, la malla prima se filtra mediante las clases $6k - 1$ (eje $X$) y $6k + 1$ (eje $Y$). Mientras ambos candidatos son primos ($k = 1, 2, 3$: pares $(5, 7)$, $(11, 13)$, $(17, 19)$), el desplazamiento avanza en diagonal recta $1:1$ hasta $(3, 3)$. En **$k = 4$** ($4 \times 6 = 24$, borde en $25$), aparece el primer número compuesto de la secuencia ($5 \times 5 = 25$), que deja al $23$ como primer primo huérfano y anula el avance en $Y$, quebrando la recta hacia $(4, 3)$ e introduciendo curvatura discreta por huecos enteros sin necesidad de decimales infinitos.

### 5.4 El Ciclo 1/7 (142857): Caras del Cubo y Flujo en Altura Z ∈ {0, 5, 7}

El teorema 1.1 establece que $10 \equiv 3 \pmod 7$ es raíz primitiva módulo $7$, generando el collar periódico puro de longitud $6$ para $1/7 = 0{,}\overline{142857}$. Esta secuencia cumple tres funciones simultáneas dentro de la grilla:

1. **Mapeo de las $6$ caras del cubo en $\mathcal{O}(1)$:** La bipartición $142 \mid 857$ ($142 + 857 = 999$) asigna las $3$ caras frontales visibles a $(1, 4, 2)$ y sus $3$ contracaras opuestas a $(8, 5, 7)$. En $\mathbb{Z}_7^*$, las potencias $10^k \bmod 7$ ordenan las direcciones en $\{1, 3, 2, 6, 4, 5\}$, y el salto modular $(k + 3) \bmod 6$ invierte cualquier cara en su contracara opuesta ($7 - a$, suma $9$ en cifras decimales) sin recalcular matrices de rotación. Además, los pares desde los extremos hacia el centro suman $1+7=8$, $4+5=9$ y $2+8=10$, con total $27$.
2. **Doble órbita de duplicación:** Bajo multiplicación por $2 \pmod{999999}$, las $6$ rotaciones del collar se dividen en dos órbitas de longitud $3$: $142857 \to 285714 \to 571428$ y $428571 \to 857142 \to 714285$.
3. **Flujo cíclico con $Z$ acotado en $\{0, 5, 7\}$:** Como en $\div 8$ la primera cifra decimal recorre $\{1, 2, 3, 5, 6, 7, 8\}$ dejando vacío el dígito $4$, el ciclo $1/7$ entra en ese hueco con el primer par $(1, 4)$ en la base ($Z = 0$), duplica exactamente en $(2, 8)$ al cruzar el plano de apoyo $Z = 5$ y realiza el salto de *carry-over* $+2$ hasta $Z = 7$ en $(5, 7)$. Al recorrer el ciclo cerrado $57 \to 14 \to 28 \to 57$, el tramo de retorno $(5, 7) \to (1, 4)$ forma un vector $(-4, -3)$ de longitud pitagórica entera exacta $\sqrt{4^2 + 3^2} = 5$, y los tres quiebres suman una rotación completa de $-360{,}0^\circ$ horarios ($-140{,}9^\circ$, $-94{,}4^\circ$ y $-124{,}7^\circ$). Al cruzar por $(2, 8) \leftrightarrow (7, 1)$ sobre el plano $Z = 5$ hacia su complemento a $9$ ($6/7 = 0{,}\overline{857142}$), la trayectoria atraviesa el centro $(4{,}5;\; 4{,}5)$ y despliega el lóbulo espejo opuesto ($42 \to 85 \to 71 \to 42$) sin solaparse.

---

## 6. Dinámica 3D Discreta sobre la Matriz 8³ (512 Vóxeles) y Corrección del Vórtice

La implementación del vórtice tridimensional sobre la matriz de $8 \times 8 \times 8 = 512$ vóxeles (`Uint8Array(512 * 9) = 4608 bytes`, con indexación directa `(z << 6) | (y << 3) | x` y desplazamiento `idx * 9`) permitió detectar y resolver cuatro errores críticos que rompían el crecimiento fractal en versiones previas.

### 6.1 Los 4 Errores Corregidos en el Vórtice

El contraste entre el código defectuoso (`axisCount === 11`) y el motor discreto real de vóxeles evidenció cuatro causas exactas de discontinuidad:

1. **Rotación flotante fuera de grilla (`rotateZ3D`):** Girar coordenadas continuas en $[-1, 1]^3$ a $\pm 5^\circ/\text{tick}$ con `Math.cos` y `Math.sin` sacaba los puntos de las celdas enteras. El cubo debe permanecer fijo a $0^\circ$; la rotación emerge únicamente de los giros discretos de $90^\circ$ en esquinas y costuras.
2. **Teletransporte de escala $2 \leftrightarrow 8$ a mitad de arista:** Invertir $m_A$ de $2$ a $8$ y la polaridad en `tick = 24` ($24 \equiv 8 \pmod{16}$, con período de arista $16$) teletransportaba ambos hilos a mitad de camino ($d = 2{,}030$ en Hilo A y $d = 1{,}797$ en Hilo B). Toda inversión debe ocurrir al completar una arista o etapa.
3. **Salto trigonométrico al origen `(0, 0, 0)` en Flujo C:** `evalCapa7TorusReturn3D` calculaba curvas continuas sin búfer de $9\text{ bytes}$ y forzaba `(0, 0, 0)` en `tick = 23`, produciendo saltos de $d = 1{,}083$ y $d = 1{,}112$.
4. **Salto abrupto de `rShell` entre etapas (`2³ → 4³ → 6³`):** Al terminar una etapa cúbica, multiplicar `rShell = (m + 0,5) / 7` de golpe rompía la continuidad entre niveles.

### 6.2 Tabla Verificada de Crecimiento Fractal Continuo (68 Ticks, 0 Saltos)

Para que el crecimiento $2^3 \to 4^3 \to 6^3 \to 8^3$ cumpla estrictamente la continuidad discreta ($\lvert\Delta x\rvert + \lvert\Delta y\rvert + \lvert\Delta z\rvert = 1$ en cada paso, o $0$ únicamente en la pausa `v = 0` de $F_6$), cada capa concéntrica ($[3..4]^3$, $[2..5]^3$, $[1..6]^3$, $[0..7]^3$) se conecta con la siguiente caminando $3$ pasos unitarios por su único vértice esquina de anclaje:

| Ticks | Etapa / Transición | Origen → Destino `(x, y, z)` | Regla de Avance Discreto |
| :---: | :--- | :--- | :--- |
| **`0 → 5`** | Anillo $2^3$ (`[3..4]³`) | `(3,3,3) → (4,4,4)` | $5$ pasos unitarios por las aristas de $2^3$. |
| **`5 → 8`** | Puente $2^3 \to 4^3$ | `(4,4,4) → (5,5,5)` | $3$ pasos unitarios por vértice ancla (`+1 X, +1 Y, +1 Z`). |
| **`8 → 23`** | Anillo $4^3$ (`[2..5]³`) | `(5,5,5) → (2,2,2)` | $15$ pasos unitarios recorriendo el contorno inverso de $4^3$. |
| **`23 → 26`** | Puente $4^3 \to 6^3$ | `(2,2,2) → (1,1,1)` | $3$ pasos unitarios por vértice ancla (`-1 X, -1 Y, -1 Z`). |
| **`26 → 51`** | Anillo $6^3$ (`[1..6]³`) | `(1,1,1) → (6,6,6)` | $25$ pasos unitarios sobre el borde de $6^3$. |
| **`51 → 54`** | Salida a Espacio 7 (`[0..7]³`) | `(6,6,6) → (7,7,7)` | $3$ pasos unitarios hacia el límite exterior $8^3$. |
| **`54 → 55`** | Pausa `v = 0` en `F6` + `SWAP` | `(7,7,7) → (7,7,7)` | $1$ tick en estado $55$, `F7 = 0x00` intacto; `SWAP` `Int16` en eje vacío entre `D+` y `D-`. |
| **`55 → 67`** | Retorno por Espacio 7 | `(7,7,7) → (3,3,3)` | $12$ pasos unitarios escalonados cerrando en el origen `(3,3,3)`. |

La verificación sobre los $68$ ticks completos arroja $0$ saltos mayores a $1$ celda ($\max\lvert\Delta\rvert = 1$) y cierre exacto en `(3,3,3)`. Para que el toroide envolvente aparezca en 3D sin desarmar la geometría cúbica de los Hilos A y B (que se rompería si A y B cambiaran sus anillos por escaleras ortogonales sobre las láminas diagonales $D^+/D^-$), se adopta la **Lectura A**: A y B conservan su crecimiento cúbico $2^3 \to 4^3 \to 6^3 \to 8^3$, mientras **Flujo C** sustituye su lazo plano por $4$ o $6$ espiras poloidales ortogonales ($90^\circ$ por celda, $\lvert\Delta x\rvert + \lvert\Delta y\rvert + \lvert\Delta z\rvert = 1$) que cruzan la garganta central $[3..4] \times [3..4]$, se abren hacia las caras externas de $[0..7]^3$ y reingresan por la garganta opuesta sin colisionar con A ni con B.

### 6.3 Asimetría Par/Impar y Cubo de 4 Flujos (MCM = 4032)

Al encajar un cubo par $m^3$ dentro del contenedor impar $(m + 1)^3$, el espacio libre nunca es simétrico: deja exactamente $3$ caras adyacentes, $3$ aristas y **$1$ único vértice esquina** de anclaje ($27 - 8 = 19$, $125 - 64 = 61$, $343 - 216 = 127$, $729 - 512 = 217$), mientras que en 2D deja $2$ franjas de largo $m$ más $1$ esquina ($5, 9, 13, 17$). En $m = 6$, el cubo alcanza la singularidad única donde área superficial y volumen coinciden ($6 \times 36 = 216 = 6^3$), y $36 + (5 + 9 + 13) = 63$. En el vaivén dipolar conservativo ($m = 4$), la carga $Q = 6$ entra por el vértice ancla en $5$ ticks, se divide en $3$ lóbulos ($2 + 2 + 2$) durante $15$ ticks y bascula cada $40$ ticks con $\Delta = 0$.

Cuando sobre el cubo de $6$ caras operan los **4 Flujos Simultáneos** (F1 horizontal, F2 vertical negado, F3 toroidal directo y F4 toroidal contrarrotante), los flujos ortogonales (F1 y F2) tienen período $4 \times N$ pasos ($224$ para $N = 56$) y los toroidales (F3 y F4) tienen período $6 \times N$ ($336$ para $N = 56$), dando un período espacial conjunto de $12 \times N$ ($672$ en $N = 56$). La ausencia total de colisiones se garantiza asignando los pares a paridades opuestas de tablero $(u + v) \bmod 2$: F1 y F3 en residuo $0$, F2 y F4 desplazados $1$ paso inicial en residuo $1$. Como todo paso ortogonal invierte la paridad, ambos grupos permanecen siempre disjuntos. Su sincronía global cierra en $\mathrm{MCM}(56, 64, 63) = 4032$ ticks ($4032 / 56 = 72$, $4032 / 64 = 63$, $4032 / 63 = 64$), completando $6$ ciclos exactos en $N = 56$ ($4032 / 672 = 6$) frente a $10{,}5$ ciclos en $N = 32$ (porque $384$ exige potencia $128$ de $2$), con $0$ choques y $\Delta = 0$ en $N = 8, 16, 32, 56$.

---

## 7. Mecanismos de Conmutación, Relojes y Conservación Exacta (Δ = 0)

Para que la física discreta del contenedor se sostenga sin derivas numéricas, todo intercambio de carga o transición de fase debe obedecer reglas deterministas de conservación entera.

### 7.1 Protocolo SWAP Conservativo y Retención de Residuos

Toda transferencia entre dos filas, láminas ($D^+: y = z$ y $D^-: y = 7 - z$ sobre el eje vacío $w = m$) o nodos vecinos $A$ y $B$ se calcula **una sola vez** por enlace a través de las compuertas $C_3/C_6$. El emisor resta exactamente el flujo entero $q$ ($A \mathrel{-}= q$), lo deposita en la esclusa $F_6$ (estado $55$, con $F_7 = \texttt{0x00}$) y en el tick siguiente $F_6$ lo entrega al receptor ($B \mathrel{+}= q$). Si la razón aplicada ($3/2$ o $10/7$) deja un residuo indivisible, ese resto permanece retenido en el emisor o en $F_6$ sin redondearse ni destruirse, garantizando $\Delta = 0$ en el $100\,\%$ de los ticks.

### 7.2 Pivotes de Enrutamiento, Válvula Booleana Dual y Relojes (420 y 504)

El enrutamiento de flujo dentro del contenedor se gobierna mediante tres mecanismos sincronizados:

1. **Pivote $3/2$ frente a redistribución $10/7$:** Al evaluar la dimensión $VD = S_0 \gg 3$ (división entre $8$), el pivote canonizado en módulo $8$ es $S_0 \equiv 40 \pmod{64}$ (opción 2A: frecuencia $1/64$, donde $40 \times 3/2 = 60$ entero exacto frente a los $63$ estados complementarios de $10/7$). La variante de banda octal completa ($40..47 \pmod{64}$, opción 2B: cociente $Q \equiv 5 \pmod 8$) eleva la frecuencia a $8/64 = 12{,}5\,\%$ frente a $56/64$, reteniendo en $F_6$ el residuo $1$ de los impares.
2. **Válvula Booleana Dual ($T$ vs. $S$ en el techo $63$):** En el acoplamiento $2\times 1$ de dos cubos, la capacidad libre $T = (\text{freeA} \times \text{freeB}) / (\text{freeA} + \text{freeB})$ y la tensión ocupada $S = (\text{occA} \times \text{occB}) / (\text{occA} + \text{occB})$ se igualan exactamente en $\text{occA} + \text{occB} = 63$ (por ejemplo, $20 + 43 = 63 \Rightarrow T = S = 13$). Al alcanzar $64$, el producto cruzado entero invierte la desigualdad y un único bit de compuerta (`gate = T >= S ? 1 : 0`) selecciona en $\mathcal{O}(1)$ (`salida = gate * paso_B + (1 - gate) * rebote_A`) entre atravesar al vecino ($66$ ticks en $N = 16$) o rebotar en frontera ($2$ ticks), con $\Delta = 0$.
3. **Sincronía $420$ y Módulo Maestro $504$:** Los relojes de escala humana ($\bmod 20$, múltiplo $60$) y del toroide ($\bmod 21$, múltiplo $63$) cierran simultáneamente en $\mathrm{MCM}(20, 21) = 420$ ticks ($1260 = 3 \times 420$ en el acoplamiento $60:63$). Por encima de ambos, el **Módulo Maestro $504 = 7 \times 8 \times 9$** exige que los períodos de los hilos del vórtice sean divisores exactos de $504$ ($24, 56, 63, 72$) —o $1008 = \mathrm{MCM}(504, 16)$ si se conserva el período $16$— para evitar desfases modulares en $\mathbb{Z}_7^*$.

### 7.3 Modos de Rotor Fluido y Puentes Circuitales (Kirchhoff / Ohm)

Al aplicar la partición bipolar $F_6/F_7$ sobre la malla FHP-I real ($320 \times 64$ nodos, $20.000$ pasos), emergen dos configuraciones mecánicas verificadas con $\Delta = 0$: el **modo rodamiento libre** (tabique $F_7$ cerrado en $x = 18..301$ y compuertas $F_6$ abiertas en los extremos), que genera circulación interna continua sin arrastrar el canal externo ($-0{,}00011$, neto nulo), y el **modo chaveta anclada** (ventana abierta en $y = 43$), que transfiere momento lineal sostenido hacia el canal pasivo externo ($-0{,}01054$, $95{,}8\times$ mayor que el modo aislado).

En paralelo, la **Ficha de Puente 05 (Kirchhoff y Ohm)** demuestra la disciplina de mapeo explícito sobre los $108\text{ B}$: usa exactamente $50\text{ B}$ sin solapes ($V$ y $V_{\text{fija}}$ en $F_1$, conductancias $g$ en $C_3/C_6$ de $F_2\text{–}F_5$, flags en $F_8$, acumulador $A_b$ en $F_9$, flujo *staging* en $F_{10}\text{–}F_{11}$ e índices de vecinos en $F_{12}$, dejando $F_6$–$F_7$ y $C_9$ aislados), operando bajo relajación perezosa y la hipótesis nula explícita de equivalencia bit a bit frente a una `struct` simple de $40\text{ B}$.

---

## 8. Límites Declarados, Negativos Oficiales y Contrato de Implementación

El rigor metodológico del proyecto exige documentar qué límites acotan la grilla y qué hipótesis quedaron formalmente refutadas para evitar su reintroducción en futuras versiones.

### 8.1 Registro de Negativos Relevantes a la Grilla

La siguiente tabla reúne los negativos oficiales del Capítulo 7 que impactan directamente el diseño de la matriz de $108\text{ B}$, el kernel de $9\text{ B}$ y el flujo discreto.

| ID | Hipótesis Refutada | Evidencia Medida / Algebraica | Corrección Vigente en la Grilla |
| :--- | :--- | :--- | :--- |
| **N1** | Densidad del semigrupo $\{(3/2)^a(10/7)^b\}$ en $\mathbb{N}_0$ | Ínfimo $\ge 1$; no cubre $(0, 1)$. | Demostrado en $\mathbb{R}^+$ vía Teorema de Kronecker con generador $7/10$. |
| **N6** | Sustituir el contenedor madre $56$ por $57$ | $57$ sí divide a $10^{18} - 1$; premisa falsa. | Se mantiene $56 = 7 \times 8$ ligado a $\mathbb{Z}_7^*$. |
| **N7** | Complemento de bits en colisión frontal FHP-I | Creación espuria de partículas del $+245\,\%$. | Regla eliminada; se usa la LUT biyectiva de $64$ entradas. |
| **N8** | Sumidero libre de flujo en Celda 0 | Fuga masiva de masa del $-96{,}8\,\%$ en $100$ ticks. | Celda 0 opera estrictamente por `SWAP` conservativo ($F_6$ tránsito, $F_7 = \texttt{0x00}$). |
| **N9** | Razón de viscosidad quiral $\nu_{\text{det}}/\nu_{\text{est}} = 2/3$ | Refutado a $6{,}6\sigma$ ($0{,}707 \pm 0{,}006$ vs. $0{,}667$). | Reemplazado por autovalor complejo ($\approx 0{,}704$). |
| **N10** | Conservación de masa en `luct_step` v1.1 ($9\text{ B}$) | El acumulador crece $+27$ cada $7$ ticks. | Reclasificado como registro de fase temporal; la conservación aplica en $108\text{ B}$ y FHP-I. |

Asimismo, el Informe de Etapa A registra que en C99 la versión *branchless* de `9 B` ($2{,}40\text{ ns}$) no supera en velocidad a la versión con `if` ($2{,}20\text{ ns}$) y que un arreglo denso de $1\text{ B}$ ($0{,}22\text{ ns}$) recorre más rápido que el de $9\text{ B}$ ($0{,}54\text{ ns}$), aunque el diseño mantiene los $0$ saltos condicionales verificados vía `objdump`. Del mismo modo, la razón $53/54$ permanece estrictamente como límite geométrico interno de saturación hemisférica, nunca como derivación física de la gravedad en unidades SI.

### 8.2 Contrato Canónico de Implementación y Verificación

Cualquier módulo nuevo en TypeScript o C99 que implemente flujo 3D a partir de la grilla de $108\text{ B}$ / $432\text{ B}$ y la matriz $8^3$ debe satisfacer cuatro reglas constructivas y cinco pruebas obligatorias de aceptación antes de darse por válido:

1. **Almacenamiento plano sin flotantes:** Búfer único `Uint8Array` (`108 B` / `432 B` para la molécula y `512 * 9 B` para el cubo $8^3$ fijo a $0^\circ$), con prohibición absoluta de `Math.cos`, `Math.sin` y `rotateZ3D`.
2. **Aislamiento de `F7` y tránsito por `F6`:** Todo cruce entre hemisferios o salto hacia el eje $Z$ entra por las compuertas $C_3/C_6$ hacia $F_6$ (estado $55$, retardo de $1$ tick con $v = 0$) y se libera en el tick siguiente ($56$) mediante `SWAP` entero conservativo. `F7` (`054–062`) debe medir suma de bytes `0x00` en todo tick.
3. **Continuidad discreta en $8^3$:** Los hilos fractales ($2^3 \to 4^3 \to 6^3 \to 8^3$) y las espiras poloidales de Flujo C deben avanzar celda a celda con $\max\lvert\Delta_{\text{paso}}\rvert \le 1$, invirtiendo polaridad únicamente al cerrar etapa y manteniendo $0$ colisiones entre flujos.
4. **Suite de Verificación y Controles Negativos (`CN1–CN5`):** Toda corrida de prueba sobre $420$, $4032$ y $4200$ ticks debe certificar simultáneamente: $\Delta = 0$ de carga total, `F7 == 0x00` en el $100\,\%$ de los ticks, cierre simultáneo de los relojes $\bmod 20$ y $\bmod 21$ en múltiplos de $420$, y detección activa de los controles negativos `CN1` (ruptura de `SWAP` generando $\Delta = -10$), `CN2` (detección de acarreo en $3 \times 3$ frente a $8 \times 9$), `CN3` (desfase en tick $419$ frente a cierre en $420$), `CN4` (violación de guarda en `F7`) y `CN5` (rechazo de bit espurio).
