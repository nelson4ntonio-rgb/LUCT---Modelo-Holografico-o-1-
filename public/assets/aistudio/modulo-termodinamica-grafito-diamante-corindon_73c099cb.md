# Módulo Termodinámico Discreto: Grafito, Diamante y Corindón (Nivel 2 — Datos NIST)

## 1. Propósito del Módulo y Delimitación Epistémica

La caracterización térmica de sólidos cristalinos constituye una de las pruebas experimentales más exigentes para cualquier motor de cálculo discreto, porque enfrenta el cómputo entero sin punto flotante contra curvas de capacidad calorífica medidas con precisión metrológica. Mientras la ley clásica de Dulong–Petit predice un techo constante de $3R \approx 24{,}9434\text{ J/(mol}\cdot\text{K)}$ basado en tres grados de libertad espaciales por átomo, los sólidos reales sufren un congelamiento progresivo de sus modos vibracionales a medida que desciende la temperatura. Incorporar este módulo al Laboratorio Modular permite contrastar en tiempo real una tabla discreta de **3972 bytes** frente a datos oficiales de laboratorio del **NIST SRM 720**, **NIST-JANAF** y **CODATA**, demostrando por qué la geometría cristalina del contenedor —y no el número atómico aislado— gobierna la absorción de energía térmica.

Para preservar el rigor científico exigido por la gobernanza metodológica del marco LUCT, el módulo separa de forma estricta la evidencia empírica verificada en silicio de las interpretaciones estructurales abiertas:

*   **Nivel 2.3 (Verificado en Silicio y Contrastado con NIST):** Discretización de la función de capacidad calorífica de Einstein (1907) mediante dos tablas de solo lectura (*Look-Up Tables*, LUT) que suman exactamente **3972 bytes** en punto fijo Q16, ejecutadas sin funciones trascendentes (`exp()`, `pow()`) en la ruta caliente y ajustadas frente a curvas experimentales de Corindón y Grafito. Las temperaturas características ($\theta$, $\theta_p$, $\theta_z$) se declaran explícitamente como parámetros físicos calibrados según la rigidez de cada red.
*   **Nivel 3 (Hipótesis Abierta de Frontera):** La lectura interpretativa del «Eje 6» como nodo de balance estructural inmaterial en el autómata celular para explicar el colapso térmico del Carbono en fase Diamante ($Z = 6$). En el plano físico estándar, esta reducción responde a la coordinación tetraédrica $sp^3$ de enlaces covalentes cortos ($154\text{ pm}$) y alta rigidez elástica efectiva ($\theta = 1309\text{ K}$), sin postular impedancias estrictamente infinitas ($Z \to \infty$) ni sustituir la cuantización de fonones.

Esta separación epistémica garantiza que un evaluador externo o una herramienta de desarrollo pueda implementar y auditar el motor térmico de Nivel 2.3 de forma autónoma, manteniendo claramente acotado el marco interpretativo de Nivel 3.

---

## 2. Arquitectura del Motor Térmico en Silicio: LUT de Einstein de 3972 Bytes

En la mecánica estadística clásica formulada por Albert Einstein (1907), la capacidad calorífica molar a volumen constante $C_v(T)$ queda determinada por la razón adimensional $x = \theta / T$ entre el umbral característico de la red ($\theta = \hbar\omega / k_B$, en Kelvin) y la temperatura absoluta ($T$):

$$C_v(T) = 3R \cdot F\!\left(\frac{\theta}{T}\right), \qquad F(x) = \frac{x^2 e^x}{(e^x - 1)^2}$$

Evaluar directamente $F(x)$ en simulaciones masivas o microcontroladores embebidos exige invocar funciones exponenciales en coma flotante (`exp()`, `pow()`) con latencias del orden de $65\text{–}110\text{ ns}$ por llamada. Para erradicar ese costo de la ruta crítica manteniendo determinismo bit a bit, el motor discretiza el dominio útil $x \in [0, 16]$ en dos arreglos estáticos contiguos de 993 entradas que residen íntegramente dentro de la caché L1 de datos ($32\text{ KB}$).

La estructura de memoria y las métricas medidas en silicio confirman que la interpolación lineal entera en punto fijo Q16 sustituye al cálculo trascendente sin pérdida apreciable de exactitud física, tal como resume la siguiente tabla de especificaciones.

| Parámetro de Arquitectura | Especificación Medida | Impacto Operativo |
| :--- | :--- | :--- |
| **Tabla de valores base** | `EINSTEIN_LUT_BASE[993]` (`uint16_t`) | **1986 bytes**; almacena $F(x_i)$ escalado en punto fijo Q16 ($0\text{ a }65535$). |
| **Tabla de pendientes** | `EINSTEIN_LUT_SLOPE[993]` (`int16_t`) | **1986 bytes**; almacena diferencias $\Delta F_i$ para interpolación lineal directa. |
| **Huella total verificada** | **3972 bytes exactos** ($< 4\text{ KB}$) | Protegida en compilación C99 mediante `assert_lut_3972b`; cabe en caché L1. |
| **Complejidad y flujo** | $\mathcal{O}(1)$ *branchless* (Q16) | Cero saltos condicionales, cero `libm` y cero coma flotante en ruta caliente. |
| **Latencia en silicio** | $\approx \mathbf{7{,}07\text{ ns}}$ por evaluación | Medida en Intel Xeon $2{,}1\text{ GHz}$ (`gcc -O3`), frente a $65\text{–}110\text{ ns}$ en `libm`. |
| **Error máx. de truncamiento** | $1{,}12 \times 10^{-5}\text{ a }2{,}24 \times 10^{-4}$ sobre $F(x)$ | Equivale a una desviación menor a $0{,}00028\text{–}0{,}0056\text{ J/(mol}\cdot\text{K)}$. |

En el límite de alta temperatura ($T \gg \theta$, es decir $x \to 0$), la tabla satura limpiamente en $F(0) = 1$, recuperando la asíntota clásica de Dulong–Petit ($C_v \to 3R \approx 24{,}9434\text{ J/(mol}\cdot\text{K)}$). En el extremo opuesto ($x \ge 16$), la función cae por debajo de $2{,}9 \times 10^{-5}$ y la lógica *branchless* satura el resultado a cero de forma determinista sin desbordamientos.

---

## 3. Banco de Contraste Experimental: Corindón, Grafito y Diamante

El valor demostrativo de este módulo reside en comparar cómo responde un único umbral térmico frente a redes cristalinas con distinta simetría espacial. El contraste abarca tres materiales de referencia con datos oficiales de laboratorio: un óxido tridimensional isótropo (Corindón), un cristal laminar fuertemente anisótropo (Grafito) y un sólido covalente tetraédrico rígido (Diamante), estos dos últimos compartiendo exactamente el mismo número atómico ($Z = 6$).

La siguiente tabla maestra consolida los resultados experimentales registrados frente a la evaluación discreta en enteros y los modelos clásicos de referencia.

| Material Evaluado | Fuente Experimental | Rango Térmico | Configuración de Umbrales | Error RMS Medido | Referencia Clásica (Debye / Dulong–Petit) |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **Corindón ($\text{Al}_2\text{O}_3$)** | NIST SRM 720 (17 puntos) | $310\text{–}1000\text{ K}$ | 1 umbral isótropo calibrado ($\theta = 710\text{ K}$) | **1,82 %** (1,8 % en ficha) | Supera al modelo clásico de Debye ($\theta_D = 940\text{ K}$, RMS: $2{,}0\%$). |
| **Grafito (1 Umbral Isótropo)** | NIST-JANAF (15 puntos) | $100\text{–}1200\text{ K}$ | 1 umbral isótropo calibrado ($\theta = 1081\text{ K}$) | **28,6 % – 34,76 %** (Falla) | El modelo de Debye isótropo también falla ($\theta_D = 1480\text{ K}$, RMS: $19{,}4\%$). |
| **Grafito (2 Umbrales Anisótropos)** | NIST-JANAF (15 puntos) | $100\text{–}1200\text{ K}$ | $2/3$ plano basal ($\theta_p = 1700\text{–}1710\text{ K}$) y $1/3$ eje perpendicular ($\theta_z = 480\text{ K}$) | **2,10 % – 3,02 %** (Conforme) | Captura la rigidez planar $sp^2$ y la debilidad interplanar de Van der Waals. |
| **Diamante (Carbono $Z = 6$)** | CODATA ($298\text{ K}$) | Punto singular ($298\text{ K}$) | 1 umbral tetraédrico calibrado ($\theta = 1309\text{ K}$) | **$< 0{,}1\%$** en punto fijo | $C_v = 6{,}115\text{ J/(mol}\cdot\text{K)}$; caída del **$-75{,}5\%$** frente a $3R$. |

### 3.1. Corindón ($\text{Al}_2\text{O}_3$): Validación Isótropa en Red Tridimensional
En el Corindón, los enlaces atómicos se distribuyen de manera suficientemente homogénea en las tres dimensiones espaciales como para ser representados por un único escalón térmico ($\theta = 710\text{ K}$). Al evaluar los 17 puntos experimentales del estándar **NIST SRM 720** entre $310\text{ K}$ y $1000\text{ K}$, la LUT de 3972 bytes alcanza un error cuadrático medio (RMS) de **$1{,}82\%$**, superando ligeramente la precisión del modelo continuo de Debye ($\theta_D = 940\text{ K}$, RMS $2{,}0\%$). Asimismo, dividir el material en dos subredes independientes ($2\text{ Al} + 3\text{ O}$) arroja un RMS de $1{,}81\%$, demostrando que en una red isótropa un solo umbral basta para describir el comportamiento térmico sin sobreparametrización.

### 3.2. Grafito: El Golpe Visual de la Anisotropía Geométrica ($2/3$ frente a $1/3$)
Cuando se aplica un único umbral térmico isótropo al Grafito ($\theta = 1081\text{ K}$) sobre los 15 puntos de **NIST-JANAF** entre $100\text{ K}$ y $1200\text{ K}$, el modelo fracasa de forma severa con un error RMS de entre **$28{,}6\%$ y $34{,}76\%$** (y el modelo clásico de Debye isótropo también falla con un $19{,}4\%$). La causa física es estructural: el grafito no es un sólido isótropo, sino un apilamiento de láminas hexagonales planas con enlaces covalentes $sp^2$ muy rígidos en el plano basal bidimensional ($XY$) y fuerzas débiles de Van der Waals entre capas a lo largo del eje perpendicular ($Z$).

Al desdoblar el cálculo en dos umbrales ponderados por pesos fijos derivados directamente de la geometría espacial —**$2/3$** asignados a los dos grados de libertad del plano basal ($\theta_p = 1710\text{ K}$ en rejilla fina o $1700\text{ K}$ en ficha base) y **$1/3$** al eje perpendicular ($\theta_z = 480\text{ K}$)—, la formulación discreta se expresa como:

$$C_v^{\text{Grafito}}(T) = 3R \cdot \left[\frac{2}{3} F\!\left(\frac{\theta_p}{T}\right) + \frac{1}{3} F\!\left(\frac{\theta_z}{T}\right)\right]$$

Con esta partición geométrica fija, sin parámetros estadísticos libres añadidos a posteriori, el error RMS colapsa de golpe al **$2{,}10\%\text{–}3{,}02\%$**. Como cautela metodológica documentada en las auditorías del proyecto, esta ponderación por capas es análoga a modelos clásicos de sólidos laminares (como el modelo de Tarasov), por lo que el resultado respalda el principio de pesos por geometría del contenedor sin reclamar exclusividad histórica.

### 3.3. Diamante ($Z = 6$) y Predicción por Rigidez de Enlace
El contraste entre Grafito y Diamante refuta de inmediato cualquier modelo simplista basado únicamente en el número atómico: ambos son Carbono ($Z = 6$), pero a temperatura ambiente ($298\text{ K}$) el Grafito registra aproximadamente $8{,}52\text{–}8{,}76\text{ J/(mol}\cdot\text{K)}$, mientras que el Diamante cae a **$6{,}115\text{ J/(mol}\cdot\text{K)}$** (CODATA), lo que representa un desplome del **$-75{,}5\%$** respecto al límite clásico de Dulong–Petit ($3R = 24{,}9434\text{ J/(mol}\cdot\text{K)}$). En la ficha de puente térmica se documenta explícitamente como control negativo que aplicar una regla fija dependiente solo de $Z=6$ ($6{,}10$ constante) sobre el Grafito produce un error RMS del **$68\%$** ($-28\%$ a $298\text{ K}$ y $-73\%$ a $1200\text{ K}$).

La caída del Diamante se reproduce puntualmente calibrando $\theta = 1309\text{ K}$ en la LUT. Más aún, al someter la relación física $\theta \propto \sqrt{E_{\text{enlace}} / (m \cdot r^2)}$ a una prueba predictiva calibrada únicamente con la curva del Silicio ($\theta_E = 424\text{ K}$, RMS $6{,}0\%$), el modelo predice sin reajustar parámetros $\theta_{\text{pred}}(\text{Diamante}) = 1246\text{ K}$ ($C_p(298\text{ K}) = 6{,}88$, error $+12{,}5\%$ dentro del umbral de aceptación $< 15\%$) y $\theta_{\text{pred}}(\text{Germanio}) = 231\text{ K}$ ($C_p(298\text{ K}) = 23{,}73$ frente a $23{,}22$ observado, error $+2{,}2\%$), preservando el orden físico correcto $\theta(\text{C}) > \theta(\text{Si}) > \theta(\text{Ge})$ y superando ampliamente a los controles por masa pura (que fallan en Diamante con $+179\%$).

*(Nota sobre $C_p$ en metales alcalinos blandos: en elementos como Sodio $Z=11$ con $28{,}2$, Potasio $Z=19$ con $29{,}6$ y Rubidio $Z=37$ con $31{,}0\text{ J/(mol}\cdot\text{K)}$ a $298\text{ K}$, los valores experimentales corresponden a presión constante $C_p$; el exceso por encima de $3R$ proviene de la dilatación térmica volumétrica $C_p - C_v = V T \beta^2 / \kappa_T \approx 5\text{–}15\%$ y de la contribución electrónica $\gamma T$).*

Con el comportamiento experimental de los tres sólidos y sus umbrales de referencia establecidos, el siguiente paso es traducir esta lógica en una especificación operativa para la interfaz del laboratorio interactivo.

---

## 4. Especificación Funcional para el Laboratorio Modular

Para integrar este módulo como una pestaña interactiva dentro del Laboratorio Modular (por ejemplo, en un entorno web React/TypeScript o Google AI Studio), la interfaz debe replicar fielmente el cálculo discreto en enteros Q16 y exponer en tiempo real la comparación contra los puntos reales de laboratorio.

### 4.1. Controles Interactivos y Visualización en Pantalla
La vista principal debe organizarse en un gráfico comparativo de curva continua frente a puntos discretos experimentales, acompañado de un panel de control directo para el usuario:

1.  **Selector de Material:** Botones de selección rápida para conmutar entre **Corindón ($\text{Al}_2\text{O}_3$, NIST SRM 720)**, **Grafito (NIST-JANAF)** y **Diamante ($Z=6$, CODATA)**.
2.  **Deslizador de Temperatura ($100\text{–}1200\text{ K}$):** Permite recorrer todo el rango térmico en pasos de $10\text{ K}$ (con acceso rápido a puntos clave como $298{,}15\text{ K}$), actualizando un cursor vertical sobre la gráfica y mostrando el valor instantáneo de $C_v(T)$ en $\text{J/(mol}\cdot\text{K)}$ y en milésimas enteras (`ein_cv_mJ`).
3.  **Línea de Referencia Clásica (Dulong–Petit):** Trazado horizontal fijo en $3R = 24{,}9434\text{ J/(mol}\cdot\text{K)}$ para evidenciar visualmente la brecha cuántica/discreta a bajas temperaturas y la convergencia asintótica a altas temperaturas.
4.  **Interruptor de Geometría para Grafito (Golpe Visual):** Conmutador binario exclusivo cuando el Grafito está activo que alterna entre **Modo 1: Umbral Isótropo ($\theta = 1081\text{ K}$)** y **Modo 2: 2 Umbrales Anisótropos ($2/3$ plano $\theta_p = 1710\text{ K}$ + $1/3$ eje $\theta_z = 480\text{ K}$)**. Al activarlo, la curva roja discontinua de fallo (RMS $28{,}6\text{–}34{,}76\%$) es reemplazada en vivo por la curva verde ajustada sobre los 15 puntos NIST-JANAF (RMS $2{,}10\text{–}3{,}02\%$).
5.  **Indicador de Anomalía del Diamante ($298\text{ K}$):** Al seleccionar Diamante, resaltar el punto singular $T = 298\text{ K}$ mostrando el valor observado $6{,}115\text{ J/(mol}\cdot\text{K)}$ junto a la etiqueta de caída porcentual **$-75{,}5\%$** respecto al techo $3R$, y la curva proyectada con $\theta = 1309\text{ K}$ (con aviso explícito de que la validación completa requiere incorporar la curva multifrecuencia del Diamante, actualmente pendiente de carga).

### 4.2. Panel de Telemetría y Ficha de Puente (5 Campos)
Debajo o al costado del gráfico, un panel de auditoría debe mostrar en vivo las métricas de la Ficha de Puente congelada antes de la prueba:

*   **Magnitud de entrada:** Puntos experimentales activos (17 pts NIST SRM 720 para Corindón; 15 pts NIST-JANAF para Grafito; $C_p(298\text{ K})$ CODATA para Diamante).
*   **Mapeo al contenedor:** Variable adimensional $x = \theta / T$ (o $u = T / \theta$) en punto fijo Q16 dentro de la LUT de **3972 bytes** (993 entradas base + 993 pendientes).
*   **Regla y cantidad conservada:** Interpolación lineal *branchless* en $\mathcal{O}(1)$ con saturación en $3R$ y partición geométrica fija ($2/3$ y $1/3$) en redes laminares.
*   **Espejo de vuelta:** Capacidad calorífica en $\text{J/(mol}\cdot\text{K)}$ y error RMS porcentual calculado en vivo sobre los puntos experimentales visibles.
*   **Criterio de acierto y refutación:** Umbral de aceptación fijado a priori en **$\text{RMS} \le 5{,}0\%$** para curvas completas y error máximo de tabla **$F(x) \le 5 \times 10^{-4}$** (verificado en $2{,}24 \times 10^{-4}$). Si el modelo supera el $5\%$ (como ocurre en el Grafito de 1 umbral), el panel debe marcar estado **FALLA / REFUTADO** en rojo.

---

## 5. Núcleo de Referencia C99 y Datos Experimentales para Integración

Para garantizar que la pestaña web reproduzca exactamente la aritmética entera del motor auditado sin recurrir a `Math.exp()` en la evaluación térmica, el simulador debe inicializar una sola vez las dos tablas de 993 enteros de 16 bits (`3972 bytes` totales) y ejecutar la interpolación lineal en punto fijo Q16 equivalente a la función `luct_einstein_F_q16` del código fuente `luct_einstein_lut.c`:

```c
/* Tablas Look-Up Table (LUT) de 3972 bytes exactos (1986 B + 1986 B) */
static uint16_t EINSTEIN_LUT_BASE[993];
static int16_t  EINSTEIN_LUT_SLOPE[993];
typedef char assert_lut_3972b[(sizeof(EINSTEIN_LUT_BASE) + sizeof(EINSTEIN_LUT_SLOPE)) == 3972 ? 1 : -1];

/* Ruta caliente en punto fijo Q16: O(1), branchless, sin exp() ni pow() */
static inline uint16_t luct_einstein_F_q16(uint32_t x_q16) {
    uint32_t scaled = (uint32_t)(((uint64_t)x_q16 * 992u) >> 4);
    uint32_t idx = scaled >> 16;
    uint32_t frac = scaled & 0xFFFFu;

    uint32_t oob = (uint32_t)(idx >= 992u);
    uint32_t safe_idx = idx * (1u - oob) + 992u * oob;

    int32_t base = (int32_t)EINSTEIN_LUT_BASE[safe_idx];
    int32_t slope = (int32_t)EINSTEIN_LUT_SLOPE[safe_idx];
    int32_t interp = base + ((slope * (int32_t)frac) >> 16);

    return (uint16_t)((uint32_t)interp * (1u - oob));
}
```

### 5.1. Conjuntos de Puntos Experimentales (NIST)
Para que el gráfico del módulo web no dependa de datos sintéticos, se integran directamente las series experimentales de referencia documentadas en el código auditado:

*   **Corindón ($\text{Al}_2\text{O}_3$, NIST SRM 720, 17 puntos en $\text{K}$ y $\text{J/(mol-átomo}\cdot\text{K)}$):** Temperaturas `310, 330, 350, 380, 400, 450, 500, 550, 600, 650, 700, 750, 800, 850, 900, 950, 1000` con valores medidos `16.10, 16.94, 17.72, 18.93, 19.58, 20.78, 21.67, 22.23, 22.63, 22.88, 22.98, 23.02, 23.06, 23.10, 23.12, 23.19, 23.25`.
*   **Grafito (NIST-JANAF, 15 puntos en $\text{K}$ y $\text{J/(mol}\cdot\text{K)}$):** Temperaturas `100, 150, 200, 250, 298.15, 350, 400, 500, 600, 700, 800, 900, 1000, 1100, 1200` con valores medidos `1.64, 3.68, 5.35, 7.11, 8.76, 10.42, 11.62, 14.07, 16.35, 18.52, 19.98, 20.84, 21.05, 21.40, 22.06` (en la versión de ficha JANAF también figura la serie de referencia `1.674` a `22.766`, con la que 1 umbral da $28{,}6\%$ y 2 umbrales da $3{,}02\%$).

### 5.2. Checklist de Verificación Antes de Publicar la Pestaña
Para mantener la consistencia con el paquete reproducible en C99 (`gcc -std=c99 -O3 -Wall -Wextra -Werror luct_einstein_lut.c -o luct_einstein_lut -lm`), la implementación web debe verificar cinco condiciones mínimas:

1.  **Tamaño lógico de LUT:** Confirmar exactamente $993 \times 2 + 993 \times 2 = 3972\text{ bytes}$ (`Uint16Array(993)` e `Int16Array(993)` en TypeScript).
2.  **Cero `Math.exp` en el bucle de renderizado:** La función `exp` solo puede ejecutarse una vez durante `init_einstein_lut()` al cargar la pestaña, jamás al mover el deslizador de temperatura.
3.  **Separación de parámetros calibrados:** Mostrar en la interfaz una etiqueta visible indicando que $\theta$, $\theta_p$ y $\theta_z$ son parámetros físicos calibrados de la red, evitando presentarlos como constantes derivadas sin calibración.
4.  **Trazabilidad CSV:** Incluir un botón de descarga directa de `curvas_einstein_lut.csv` con las columnas `material,T,Cp_exp,Cv_calc_1u,Cv_calc_2u` para contraste externo en Python o R.
5.  **Límite declarado en Diamante:** Indicar explícitamente que el Diamante cuenta con validación en punto singular ($298\text{ K}$) y predicción $\theta \propto \sqrt{E_{\text{enlace}}/(m \cdot r^2)}$ ($+12{,}5\%$), quedando pendiente la carga de su curva térmica completa junto con la del Germanio.
