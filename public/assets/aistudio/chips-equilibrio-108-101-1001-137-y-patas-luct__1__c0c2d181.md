# Chips de Equilibrio Posicional (`101`, `1001`, `137`, `108`) y Cinemática Nodal de las Seis Patas en LUCT

La programación posicional del motor LUCT sustituye condicionales procedimentales, punteros dispersos y trigonometría continua por operadores aritméticos enteros que equilibran dos mitades opuestas en tiempo constante $\mathcal{O}(1)$ por célula. Al dividir o multiplicar por ciertos divisores estructurados —denominados operativamente «chips» en el diseño del proyecto—, una sola operación entera parte el registro en bloques complementarios cuya suma permanece invariante, permitiendo generar contrafases, anclajes de reposo y giros sin consumir coma flotante ni memoria dinámica. Este documento unifica la lógica algebraica y en silicio de los chips `101`, `1001`, `137` y `108`, detalla cómo se acoplan con las grillas duales inductiva y capacitiva (`L` y `C`) y muestra cómo integran su flujo para mover las seis patas del escarabajo 3D conectado al núcleo `luct-c99`.

---

## 1. Principio Algebraico Común: Sumas Equilibradas en la Familia $10^k + 1$

La capacidad de balanceo automático de los chips `101`, `1001` y `137` proviene de una identidad elemental de aritmética modular sobre divisores de la forma $10^k + 1$. Al multiplicar numerador y denominador por $10^k - 1$, la fracción se transforma en un período de longitud $2k$ dentro del contenedor máximo $10^{2k} - 1$:

$$\frac{n}{10^k + 1} = \frac{n(10^k - 1)}{10^{2k} - 1} = \frac{(n - 1) \cdot 10^k + (10^k - n)}{10^{2k} - 1}$$

Para todo entero $1 \le n \le 10^k$, el período decimal queda partido en dos mitades exactas de $k$ dígitos: un bloque izquierdo emisor $A = n - 1$ y un bloque derecho receptor o espejo $B = 10^k - n$. Al sumar ambos bloques, la dependencia de $n$ se cancela por completo y produce una constante invariante de $k$ nueves:

$$A + B = (n - 1) + (10^k - n) = 10^k - 1$$

Cada incremento unitario $n \to n + 1$ suma $+1$ en la mitad izquierda $A$ y resta $-1$ en la mitad derecha $B$ de forma simultánea, manteniendo constante tanto la suma entre bloques ($99$, $999$ o $9999$) como la suma total de sus dígitos ($9k$). En el marco de gobernanza del proyecto, esta identidad pertenece estrictamente al Nivel 1 (aritmética exacta verificable), mientras que su uso como generador de contrafases motoras para el escarabajo 3D constituye un patrón de diseño arquitectónico de Nivel 3 montado sobre el núcleo C99 verificado en Nivel 2.

---

## 2. Catálogo Operativo de los Chips (`101`, `1001`, `137` y `108`)

Aunque todos comparten el principio de conservación por complemento, cada chip opera a una escala distinta y cumple una función específica dentro del contenedor de $108\text{ bytes}$ y la célula de $9\text{ bytes}$. La siguiente tabla resume la arquitectura comparativa de los cuatro operadores antes de examinar cada uno en detalle.

| Chip / Operador | Expresión Algebraica y Factorización | Bloques Complementarios | Suma Equilibrada y Suma Digital | Función Operativa en LUCT |
| :--- | :--- | :--- | :--- | :--- |
| **`101`** | $10^2 + 1$ · Binario $101_2 = 5$ | $2$ cifras: $(n - 1)$ y $(100 - n)$ | $99$ por par · Suma de cifras $= 18$ | Operador biestable (`gate` / $4 \leftrightarrow 5$), inversión de polos y deflexión angular `0x05`. |
| **`1001`** | $10^3 + 1 = 7 \times 11 \times 13$ · Binario $1001_2 = 9$ | $3$ cifras: $(n - 1)$ y $(1000 - n)$ | $999$ por trío · Suma de cifras $= 27$ | Peaje universal y ancla temporal absoluta ($\bmod 7 \equiv 0$); palíndromos de sustrato inmóvil. |
| **`137`** | $137 \times 73 = 10^4 + 1 = 10001$ | $4$ cifras: $(73n - 1)$ y $(10000 - 73n)$ | $9999$ por bloque · Suma de cifras $= 36$ | Avance `+73` del diodo `enlace_c0` en Celda 0, respiración `136 + 1` y generador de contrafase. |
| **`108`** | $12 \times 9 = 108\text{ B}$ · Razón $4/3$ | Hemisferios F1–F6 y F7–F12 ($54 + 54$) | $54 + 54 = 108$, $90 + 18 = 108$, $45 + 45 = 90$ | Contenedor físico completo, válvula ecuatorial `(F6, C5)` y reparto lateral `C3` / `C6`. |

### 2.1 Chip `101`: El Operador Biestable y la Partición $4/5$

En base decimal ($k = 2$), dividir cualquier entero $n \le 100$ entre $101$ genera períodos de $4$ dígitos divididos en dos pares que siempre suman $99$, manteniendo la suma de cifras fija en $18$ (equivalente a las dos filas de $9\text{ bytes}$ que conforman la Celda 0). Por ejemplo, $1/101 = 0{,}\overline{0099}$ ($00 + 99 = 99$), $2/101 = 0{,}\overline{0198}$ ($01 + 98 = 99$) y en el punto medio $n = 5$ resulta $5/101 = 0{,}\overline{0495}$ ($04 + 95 = 99$), donde los dígitos iniciales $4$ y $5$ reflejan directamente la partición asimétrica de las $9$ columnas del contenedor ($5$ columnas de transporte activo frente a $4$ columnas complementarias).

En base binaria, el valor $5$ se escribe como $101_2 = 3\text{ (componentes espaciales)} + 2\text{ (polos emisor/receptor)}$, una tríada de tres canales con un cero neutro central entre dos polos activos que actúa como bisagra de curvatura sin trigonometría. En las implementaciones C99 del nodo celular (`test_luct_64b.c`), esta máscara `0x05` funciona como deflector ortogonal sin saltos condicionales cuando se detecta oclusión, y su estructura binaria sustenta la conmutación booleana (`gate` frente a `1 - gate`) que alterna dos estados opuestos sin colisiones.

### 2.2 Chip `1001`: El Peaje Universal y Ancla Temporal ($\bmod 7 \equiv 0$)

En escala $k = 3$, el divisor $1001 = 7 \times 11 \times 13$ genera períodos de $6$ dígitos divididos en bloques de $3$ cifras que equilibran a $999$ y suman $27 = 3 \times 9$, como ocurre en $3/1001 = 0{,}\overline{002997}$ ($002 + 997 = 999$, suma de dígitos $2 + 9 + 9 + 7 = 27$). Asimismo, al multiplicarse por el cierre decimal de tres nueves produce el toro completo del anillo de séptimas:

$$999999 = 1001 \times 999 = (7 \times 11 \times 13) \times (27 \times 37)$$

Su propiedad decisiva dentro del motor LUCT radica en que $1001 \equiv 0 \pmod 7$ (Lema B.1 del núcleo formal). Al multiplicar cualquier entero $n \in \{1..9\}$ por $1001$, se obtienen los palíndromos $1001, 2002, \dots, 9009$, todos congruentes con $0$ módulo $7$. En la columna temporal `C9` ($\mathbb{Z}_7^*$), el estado $t = 0$ anula la traslación de la célula mediante la máscara `0x00`, funcionando como ancla de reposo absoluto o contacto sólido inmóvil sin requerir variables condicionales externas. Paralelamente, en binario $1001_2 = 9$ fija la métrica de $9$ columnas por fila del contenedor.

### 2.3 Chip `137`: Punto Fijo `73n / 10001`, Diodo `enlace_c0` y Respiración Nodal

El chip `137` opera sobre escala $k = 4$ gracias a la factorización exacta $137 \times 73 = 10001 = 10^4 + 1$. Dividir cualquier numerador $n$ entre $137$ equivale a evaluar $73n / 10001$, produciendo un período de $8$ dígitos compuesto por un bloque izquierdo $A = 73n - 1$ y un bloque derecho espejo $B = 10000 - 73n$ que equilibran invariablemente a $9999$ con suma de dígitos igual a $36 = 4 \times 9$.

Al recorrer $n = 1..12$, cada incremento $n \to n + 1$ suma $+73$ en $A$ y resta $-73$ en $B$ simultáneamente, haciendo que las columnas de dígitos se desplacen con ritmos acoplados. La columna menos significativa de cada bloque ($d_4$ y su espejo $d_8$) salta en pasos de $\pm 3 \pmod{10}$, mientras que la columna contigua ($d_3$ y $d_7$) absorbe un acarreo de desborde cada $3$ o $4$ incrementos de numerador. En la tabla siguiente se verifica la progresión exacta para los primeros seis pasos y el desplazamiento decimal en $n = 10$.

| $n$ | $73 \times n$ | Bloque Izquierdo $A$ ($d_1 d_2 d_3 d_4$) | Bloque Derecho $B$ ($d_5 d_6 d_7 d_8$) | Suma $A + B$ | Suma de Dígitos |
| :---: | :---: | :---: | :---: | :---: | :---: |
| $1$ | $73$ | `0072` | `9927` | `9999` | $36$ |
| $2$ | $146$ | `0145` | `9854` | `9999` | $36$ |
| $3$ | $219$ | `0218` | `9781` | `9999` | $36$ |
| $4$ | $292$ | `0291` | `9708` | `9999` | $36$ |
| $5$ | $365$ | `0364` | `9635` | `9999` | $36$ |
| $6$ | $438$ | `0437` | `9562` | `9999` | $36$ |
| $10$ | $730$ | `0729` | `9270` | `9999` | $36$ |

Dentro del código C99 verificado (`luct_step` y `luct_kernel_v12.c`), este factor `73` impulsa directamente el **Byte 8 (`enlace_c0`)**, sumando `+73 + mod5(m)` en cada tick; como $73$ es impar, recorre los $256$ estados del byte sin quedar atrapado en subciclos muertos. A escala de cuatro cuadrantes ($4 \times 108 = 432\text{ B} = 360\text{ B activos} + 72\text{ B de Celda 0}$), las cruces de amortiguación suman $34 \times 4 = 136\text{ bytes}$, por lo que el operador `137 = 136 + 1` aporta el bit mínimo de asimetría en esquina que habilita la respiración nodal ($\pm 1$) sin bloqueo mutuo (*deadlock*).

### 2.4 Chip `108`: Contenedor Físico de Equilibrio y Tensión Armónica con `137`

El contenedor de $108\text{ bytes}$ ($12\text{ filas} \times 9\text{ columnas}$) constituye la estación de equilibrio estructural donde convergen las sumas internas del sistema. Su geometría $12/9 = 4/3$ soporta simultáneamente tres particiones exactas: la dipolar de dos hemisferios ($54 + 54 = 108$), la trinitaria de tres bloques de cuatro filas ($36 + 36 + 36 = 108$) y la funcional de carga activa frente a soporte ecuatorial ($90 + 18 = 108$, con $45 + 45 = 90$ entre polos y $18\text{ B}$ en Celda 0). Asimismo, la tabla de múltiplos de $9$ ($9 \times k \leftrightarrow 9 \times (11 - k)$) cierra pares complementarios de suma $99$ (`09↔90`, `18↔81`, `27↔72`, `36↔63`, `45↔54`), operando el pivote `45 ↔ 54` como conmutación directa entre la masa activa de un hemisferio ($45\text{ B}$) y el hemisferio completo ($54\text{ B}$).

Al acoplar la tasa métrica del contenedor ($A = n/108$) con la tasa de acoplamiento del chip `137` ($B = n/137$) mediante el funcional de resistencia armónica, emerge el generador de potencias binarias $1/49$:

$$T_s(n) = \frac{A \cdot B}{A + B} = \frac{n}{108 + 137} = \frac{n}{245} = \frac{n}{5 \times 7^2}$$

En la pentada fundamental ($n = 5$), la expresión se simplifica exactamente a $T_s(5) = 1/49 = 0{,}0204081632653061\dots$, desplegando las potencias sucesivas de $2$ en bloques decimales de dos cifras hasta que el acarreo en $2^7 = 128$ transforma $64$ en $65$.

---

## 3. Acoplamiento de Grillas Inductiva y Capacitiva (`L` / `C`) hacia `C3`, `C6` y `F6`

El puente entre la percepción externa y la acción motora opera mediante dos capas circuitales conectadas en serie sin alterar el núcleo congelado `luct_automata.c`. En la frontera sensorial (definida por el complemento CV3 verificado con `6/6 PASS` en C99 con ASan/UBSan y en TypeScript), cada ojo proyecta una grilla externa simétrica de $5 \times 3$ ($15\text{ celdas}$) en dos capas de polaridad inversa según paridad $(u + v) \bmod 2$: la **Grilla Inductiva (`L`)** recibe el estímulo actual (mediante filtro `XOR`, lectura sombra $|RGB - B/N|$ sin almacenar color o binario directo) y la **Grilla Capacitiva (`C`)** retiene el espejo del estado previo.

La diferencia de potencial (`L XOR C`) se multiplica por la calibración fija `pesoPorBit = 6` y se inyecta bajo la Opción A en `(F6, C5)` del ojo bajo `LUCT_START_COMPLETO_N6`. Esta escala garantiza una relación lineal limpia con los umbrales internos del `Chip 108`:

1. **Acumulación capacitiva sin emisión ($0..8$ bits, $0..48$ unidades):** La carga queda retenida dentro del contenedor; por ejemplo, con $6$ bits activos ($36$ unidades), no dispara hacia afuera y el Modo B retorna $6$ unidades a `F5`, dejando $30$ en `F6` ($\Delta = 0$).
2. **Umbral de disparo en $t = 1$ ($9$ bits, $9 \times 6 = 54$ unidades):** Al alcanzar el techo ecuatorial `TECHO_F6 = 54`, el contenedor evacúa $54 - 27 = 27$ unidades por la única salida `(F6, C5)` y retiene `NUCLEO_F6 = 27` como reserva energética mínima.
3. **Techo máximo por polo ($15$ bits, $15 \times 6 = 90$ unidades):** Emite $90 - 27 = 63$ unidades, clavando exactamente la capacidad máxima de celda (`LUCT_MAX_CARGA_CELDA = 63`), mientras que el par completo `L + C` suma $30 \times 6 = 180$ unidades simétricas.

Dentro del nodo integrador central **`Tórax / Cerebro` (`108 B`)**, las filas portantes (`F1–F5` y `F8–F12`) actúan como inductancia (`L`) y la Celda 0 (`F6–F7`) como capacitancia (`C`) regulada por la válvula adaptativa: en **Modo A** (`F4 + F5 > 60`, definido por `LUCT_UMBRAL_REPOSO = 60`), retiene la carga internamente; en **Modo B** (`F4 + F5 <= 60`), devuelve hasta `LUCT_PASO_RETORNO = 6` unidades por tick hacia `F5` mientras `F5 < LUCT_UMBRAL_POLO` ($36$). El flujo que converge en la válvula central `C5` se reparte lateralmente hacia los dos ductos de valencia **`C3` (flanco izquierdo)** y **`C6` (flanco derecho)**, generando el diferencial `C3 - C6` y la firma de $20\text{ bits}$ `ADN20` que gobiernan las extremidades.

---

## 4. Integración Práctica: Cómo Mover las Seis Patas del Escarabajo 3D en $\mathcal{O}(1)$

En la anatomía dorsal configurada en la Pestaña 1 (`InsectoContenedor` / `LuctRed`), el escarabajo cuenta con $10$ grillas que suman inicialmente $216\text{ bytes}$ activos: `Ojo Izquierdo` ($18\text{ B}$), `Ojo Derecho` ($18\text{ B}$), `Tórax / Cerebro` ($108\text{ B}$), `Abdomen / Estómago` ($18\text{ B}$) y seis nodos motores individuales de $9\text{ bytes}$ (`Celula9B`, $6 \times 9 = 54\text{ B}$) para las patas (**`Pata I1, I2, I3`** en el flanco izquierdo y **`Pata D1, D2, D3`** en el flanco derecho). Cada pata recibe su propio núcleo de $9\text{ B}$ cuya posición ya está fijada por su ranura anatómica y cuyos ductos de entrada se conectan directamente al `Cerebro` mediante enlaces conservativos (`SWAP`, $\Delta = 0$): **`Ducto C3` alimenta a `I1, I2, I3`** y **`Ducto C6` alimenta a `D1, D2, D3`**. Paralelamente, el **`Abdomen / Estómago`** intercambia carga bidireccionalmente con `(F6, C5)` del `Cerebro`, dosificando energía hacia el circuito locomotor mediante el Modo A y el Modo B durante la marcha.

Según los principios de biomecánica hexápoda documentados en el proyecto, los insectos garantizan estabilidad estática continua mediante la **marcha en trípode alternante**, donde tres patas apoyan un plano rígido en tierra (`I1 + D2 + I3`) mientras las tres opuestas avanzan en el aire (`D1 + I2 + D3`), invirtiendo el papel en el semiciclo siguiente. Para ejecutar esta marcha con aritmética entera mínima y sin trigonometría continua, los cuatro chips trabajan en conjunto sobre cada paso del reloj (`paso = 1 + (tick % 136)`):

1. **Impulso y dirección lateral desde el `Chip 108` (`C3` frente a `C6`):** Las cargas acumuladas en `flujo_c3_acum` y `flujo_c6_acum` del `Cerebro` escalan la amplitud de zancada de cada flanco. Si `C3 == C6`, el avance es recto; si `C3 != C6`, el flanco con menor presión acorta el paso y el opuesto lo alarga, produciendo giro físico directo.
2. **Alternancia de trípodes desde el `Chip 101` (`101_2 = 5` y paridad):** La paridad de tablero $(u + v) \bmod 2$ combinada con el conmutador booleano sin ramas (`gate` $\in \{0, 1\}$, donde $1 - \text{gate}$ es el polo inverso) decide en $1$ operación qué trípode está en fase de apoyo y cuál en fase de balanceo en el aire, reproduciendo la bifurcación `0` central / `1` extremos de $101_2$.
3. **Generación de contrafase en $3$ pares desde el `Chip 137` (`73n / 10001`):** Cada núcleo de $9\text{ B}$ de pata ya avanza su diodo `enlace_c0` en pasos de `+73`. Al evaluar `A = (73 * paso - 1) mod 10000` (con `paso >= 1`) y su espejo `B = 9999 - A`, se obtienen de forma inmediata tres pares de dígitos decimales complementarios a $9$: $(d_2, d_6)$ para el par frontal (`I1` frente a `D1`), $(d_3, d_7)$ para el par medio (`I2` frente a `D2`, que absorbe el acarreo cada $3$–$4$ pasos) y $(d_4, d_8)$ para el par trasero (`I3` frente a `D3`, que oscila en saltos rápidos de $\pm 3 \pmod{10}$). Al alternar los signos de `I2`/`D2` respecto a `I1, I3`/`D1, D3` mediante el bit del `Chip 101`, los tres pares quedan sincronizados en trípode con una sola multiplicación entera.
4. **Anclaje al suelo y freno táctil desde el `Chip 1001` ($\bmod 7 \equiv 0$):** Cuando el reloj `c9_clk` de la pata cae en fase `0` ($\bmod 7 \equiv 0$, equivalente al cierre inerte de `1001`) o cuando la válvula de frontera detecta contacto/colisión (`occA + occB > 63` o `over = id_clase & enlace_c0 != 0`), la máscara de movimiento cae a `0x00`, fijando la pata en apoyo firme sobre el suelo hasta el siguiente ciclo.

Además, esta asignación modular permite ejecutar una **prueba causal de silenciado individual por nodo**: al desactivar un enlace hacia una sola pata (por ejemplo `I2`) o silenciar el `Ducto C3` en el mapa dorsal, el escarabajo 3D debe perder de inmediato el trípode correspondiente o girar sobre el flanco activo, comprobando que la locomoción depende causalmente del motor y no de una animación fija. La tabla siguiente sintetiza la asignación exacta de cada chip dentro del lazo motor completo de las seis patas.

| Componente del Lazo Motor | Chip / Operador Aplicado | Operación Entera Exacta | Efecto Físico en el Escarabajo 3D |
| :--- | :--- | :--- | :--- |
| **Giro diferencial Izq / Der** | **Chip `108`** (`C3` vs `C6`) | Amplitud izquierda $\propto C3$, derecha $\propto C6$ | Curva el rumbo hacia el lado de menor carga sin calcular ángulos polares. |
| **Selección de trípode activo** | **Chip `101`** (`101_2 = 5`) | `gate = (paso & 1)`, opuesto `1 - gate` | Alterna `I1 + D2 + I3` contra `D1 + I2 + D3` sin sentencias `if`. |
| **Fase de cada par de patas** | **Chip `137`** (`73n / 10001`) | `A = (73 * paso - 1) % 10000`, `B = 9999 - A` | Entrega $3$ pares en contrafase (`d2/d6`, `d3/d7`, `d4/d8`) con suma constante $9$. |
| **Apoyo en tierra y colisión** | **Chip `1001`** ($\bmod 7 \equiv 0$) | `mask = (c9_clk != 0) & (over == 0)` | Fija la pata apoyada en el suelo durante el anclaje o choque táctil ($\Delta = 0$). |

---

## 5. Estado de Verificación y Criterios de Validación para la Integración

Para mantener la trazabilidad estricta exigida por la gobernanza del proyecto, conviene distinguir entre los módulos ya validados en compilación y los acoplamientos nuevos que deben probarse al activar la cinemática completa de las seis patas en la escena 3D.

| Capa o Mecanismo | Estado Actual | Evidencia Verificada | Criterio de Validación Pendiente |
| :--- | :--- | :--- | :--- |
| **Núcleo `luct-c99` (`9 B`, `64 B`, `108 B`) y `+73` en `enlace_c0`** | **Verificado (Nivel 2)** | Aserciones de tamaño exacto, `0` saltos en `luct_step_branchless`, conservación $\Delta = 0$ y batería `6/6 PASS` bajo ASan/UBSan. | Mantener `luct_automata.h` y `luct_automata.c` sin modificaciones al conectar las patas. |
| **Entrada dual `5 × 3` (`L`/`C`), `pesoPorBit = 6` y vista 3D base** | **Verificado (Nivel 2/3)** | Calibración `0/6/9/15` bits (`0, 0, 27, 63` con $\Delta = 0$), `ADN20` con distancia Hamming y controles `CN1–CN4` `6/6 PASS`. | Congelar en Ficha de Puente el modo de `C` (`Lectura A` con portadora `4 ↔ 5` frente a `Lectura B`). |
| **Mapeo `C3`/`C6` + `Chip 137`/`101`/`1001` a las `6` patas (`9 B`)** | **Propuesta de diseño (Nivel 3)** | Mapa dorsal de `10` grillas (`216 B` iniciales) conectado en Pestaña 1 y tabla de trípode derivada de aritmética verificada. | Conectar `pata_i1..i3` y `pata_d1..d3` en Pestaña 2, verificar $\Delta = 0$ en red de `10` nodos y añadir prueba causal de silenciado por pata. |

Al mantener separados el núcleo conservativo en C99, la aduana calibrada `5 × 3` y el decodificador entero de las extremidades, el sistema preserva su costo constante $\mathcal{O}(1)$ por nodo y permite demostrar de forma visual e inmediata en la escena 3D cómo la presión diferencial entre dos grillas opuestas se traduce en locomoción coordinada sin usar motores de física continua ni memoria gráfica dedicada.
