# Especificación de Integración: Válvula de Tensión Estructural, Campo 15 y Atractor 53,5 + 1/9 en el Puente 3D LUCT

## 1. Estado del Motor y Alcance de la Fase Pre-Depredador

La arquitectura de simulación del escarabajo 3D ya opera con sincronía única entre `NODO_CEREBRO`, las seis patas `Celula9B` y el paquete de comida GEP de $5 \times 3$, conservando la masa metabólica total (`estomago + reserva = 108`, $\Delta = 0$) bajo un campo olfativo acromático en grilla de $36 \times 36$ sin modificar los archivos congelados `luct-c99/luct_automata.h` y `luct-c99/luct_automata.c`. Sin embargo, las auditorías del repositorio confirman que dos mecanismos fundamentales de la teoría posicional —el atractor $53{,}5$ con residuo ineliminable $1/9$ y la válvula dual de Tensión Estructural $(A \times B)/(A + B)$— aún no están acoplados al decodificador del entorno 3D.

El objetivo de esta fase es habilitar la toma de decisiones autónoma entre arriesgar una ruta directa o conmutar hacia una ruta alternativa cuando existe conflicto entre necesidad interna y bloqueo espacial, operando en tiempo constante $\mathcal{O}(1)$ y aritmética entera pura. Esta etapa excluye deliberadamente la introducción de un depredador móvil: primero debe verificarse que el organismo equilibra sus gradientes y resuelve rodeos por flancos libres frente a obstáculos estáticos y variaciones metabólicas antes de someterlo a una amenaza dinámica. Para lograrlo sin alterar el núcleo C99, el primer componente a incorporar en el puente es la válvula dual de tensión estructural.

---

## 2. Válvula Dual de Tensión Estructural en Base Entera

El funcional armónico de tensión estructural acopla dos canales ortogonales o en competencia mediante la mitad de su media armónica, evitando divisiones por cero y desbordamientos en registros finitos. Como se establece en la fundamentación matemática del modelo, para dos flujos o cargas no negativas $A$ y $B$ se define:

$$T_s(A, B) = \frac{A \cdot B}{A + B}$$

Esta formulación garantiza tres propiedades operativas en tiempo constante. En primer lugar, la asintótica de frontera nula asegura que $\lim_{B \to 0} T_s(A, B) = 0$, colapsando suavemente a reposo si cualquiera de los dos canales carece de flujo. En segundo lugar, el operador es simétrico ($T_s(A, B) = T_s(B, A)$). En tercer lugar, permanece estrictamente acotado por el canal más débil, cumpliendo $T_s(A, B) < \min(A, B)$ para todo $A, B > 0$, lo cual impide divergencias de presión en el decodificador.

Para convertir este funcional en una balanza de decisión sobre el techo de carga por celda $63 = 7 \times 9$, el puente aplica la lectura dual complementaria sobre una frontera entre dos ocupaciones $\text{occA}$ y $\text{occB}$. La **lectura de paso libre ($T$)** evalúa la holgura disponible a partir de las capacidades libres $\text{freeA} = 63 - \text{occA}$ y $\text{freeB} = 63 - \text{occB}$:

$$T = \frac{\text{freeA} \times \text{freeB}}{\text{freeA} + \text{freeB}}$$

De forma complementaria, la **lectura de tensión ocupada ($S$)** mide la presión de choque acumulada directamente entre ambas cargas activas:

$$S = \frac{\text{occA} \times \text{occB}}{\text{occA} + \text{occB}}$$

Ambas lecturas representan las dos mitades complementarias de la misma frontera y se invierten con exactitud aritmética en el umbral $63$. Para evaluar la condición `gate = (T >= S)` en aritmética entera pura sin divisiones ni coma flotante, el puente resuelve la desigualdad mediante producto cruzado entero:

$$\text{freeA} \cdot \text{freeB} \cdot (\text{occA} + \text{occB}) \ge \text{occA} \cdot \text{occB} \cdot (\text{freeA} + \text{freeB})$$

La siguiente tabla resume los tres regímenes exactos verificados sobre el techo $63$, mostrando cómo el producto cruzado invierte la compuerta de forma limpia al cruzar la frontera de saturación:

| Régimen de frontera | $\text{occA}$ | $\text{occB}$ | $\text{freeA}$ | $\text{freeB}$ | Suma $\text{occA} + \text{occB}$ | Evaluación entera ($T$ vs. $S$) | Estado de compuerta (`gate`) |
| :--- | :---: | :---: | :---: | :---: | :---: | :--- | :--- |
| **Canal permeable** | $20$ | $42$ | $43$ | $21$ | $62 \le 63$ | $T > S$ (holgura dominante) | `gate = 1` (avanza / ruta directa) |
| **Punto de equilibrio exacto** | $20$ | $43$ | $43$ | $20$ | $63$ | $T = \lfloor(43 \times 20)/63\rfloor = 13$ y $S = 13$ | `gate = 1` (límite de paso $T \ge S$) |
| **Saturación y desvío** | $20$ | $44$ | $43$ | $19$ | $64 > 63$ | $43 \times 19 \times 64 = 52288 < 20 \times 44 \times 62 = 54560$ | `gate = 0` (conmuta a ruta alternativa) |

Una vez obtenido el bit booleano `gate` $\in \{0, 1\}$, la selección de la salida motora se ejecuta sin saltos condicionales (*branchless*) mediante un multiplicador entero único:

$$\text{salida} = \text{gate} \cdot \text{ruta\_directa} + (1 - \text{gate}) \cdot \text{ruta\_alternativa}$$

Con esta válvula definida, el siguiente requisito consiste en dotarla de un margen de maniobra para desvíos graduales y de un pulso que evite el estancamiento cuando no existan gradientes intensos.

---

## 3. El Campo 15 y el Pulso de Desequilibrio (53,5 + 1/9)

La válvula dual necesita un colchón de holgura que amortigüe las transiciones cerca del umbral de saturación y un motor de asimetría que impida la parálisis estática. Ambos roles quedan cubiertos por el Campo 15 y el par atractor $53{,}5$ + residuo $1/9$, operando exclusivamente en la capa de puente externo.

### 3.1 El Campo 15 como banda de maniobra en desvíos

En la aritmética de contenedores concéntricos, la diferencia entre la piel completa del tablero de materia ($8^2 = 64$) y la saturación del ciclo temporal ($7^2 = 49$) define la identidad algebraica del Campo de Rescate Planar:

$$8^2 - 7^2 = 4^2 - 1 = 15$$

Descompuesto en $8$ unidades de materia y $7$ unidades de fase temporal, este margen de $15$ unidades actúa como cámara de descompresión para absorber acarreos de transición sin provocar singularidades de desbordamiento. En la toma de decisiones del puente 3D, el Campo 15 fija la banda de holgura operativa alrededor de la saturación: mientras la diferencia entre el espacio libre y la tensión ocupada permanezca contenida dentro de ese margen de maniobra, el escarabajo puede sostener un rodeo lateral progresivo por los ductos `C3` o `C6` sin quedar bloqueado en freno frontal absoluto (`F6 >= 54`).

### 3.2 Atractor 53,5 y residuo 1/9 contra la estasis térmica

Según la formalización de comportamiento nodal del tratado unificado, el techo de fricción hemisférico vale $54 = 63 \times 6/7$, mientras que la capacidad entera máxima previa al colapso de frontera es de $53$ unidades. La tensión permanente entre ambos estados ($53$ activo y $54$ de condensación) crea un gradiente atractor en $53{,}5$ que actúa como intención basal de movimiento. En paralelo, la partición en base $9$ deja un residuo ineliminable de $1/9$ que impide el reposo térmico muerto cuando el entorno inmediato se equilibra.

Dado que `luct_automata.c` mantiene sus umbrales internos fijos (`techo_f6 = 54`, `umbral_polo = 36`, `umbral_reposo = 60`), el pulso $53{,}5 + 1/9$ se integra en el puente externo junto al sincronizador de `paso_actual` mediante dos reglas enteras:

* **Registro de intención ($53{,}5$):** Mantiene una presión basal de desequilibrio en escala entera (por ejemplo, punto fijo $\times 2$ con referencia $107$ entre $106$ y $108$) que aporta empuje exploratorio cuando no existe un gradiente olfativo dominante ni obstáculo frontal.
* **Residuo anti-estasis ($1/9$):** Cada $9$ pulsos del reloj único (`paso_actual mod 9 == 0`), inyecta un pulso mínimo de exploración hacia el flanco con menor memoria capacitiva acumulada, salvo cuando el organismo está detenido por agotamiento metabólico (`estomago <= 0`) o descansando cubierto en sombra tras saciarse (`hambre_gate == 0`).

Definidos tanto la balanza dual como el impulso basal de exploración, es posible conectarlos directamente a las señales sensoriales y de necesidad que ya produce el escarabajo en la arena 3D.

---

## 4. Resolución de Rutas Alternativas en el Puente 3D (Sin Depredador)

Para demostrar que el sistema evalúa riesgo frente a desvío sin reglas de trayectoria precalculadas, la válvula dual $(A \times B)/(A + B)$ acopla las dos fuerzas reales que hoy coexisten en el recinto: la urgencia metabólica interna del organismo y la resistencia geométrica observada por `NODO_CEREBRO`.

La asignación de entradas hacia la válvula opera en $\mathcal{O}(1)$ sobre enteros acotados en el rango $[0, 63]$. En primer lugar, el canal **$\text{occA}$ (urgencia interna y empuje de intención)** combina el déficit energético de `NODO_ESTOMAGO` cuando `hambre_gate == 1` (escalado al rango $0..53$) con el pulso basal del atractor $53{,}5 + 1/9$; a mayor hambre, mayor es $\text{occA}$ y menor es $\text{freeA} = 63 - \text{occA}$. En segundo lugar, el canal **$\text{occB}$ (resistencia frontal y memoria de borde)** mide la convergencia de presión frontal en `F6` (`out_f6_c5` acotado a $0..63$) sumada a la carga persistente registrada en la grilla capacitiva espejo `C` sobre la dirección actual.

Cuando la válvula principal arroja `gate = 0` ($T < S$, es decir, $\text{occA} + \text{occB} > 63$), el puente evalúa en paralelo $T_{\text{izq}}$ y $T_{\text{der}}$ utilizando la ocupación libre de cada flanco (`C3` y memoria capacitiva izquierda frente a `C6` y memoria capacitiva derecha) y dirige el giro hacia el flanco con mayor paso libre $T$. De esta interacción emerge la decisión buscada sin árboles `if/else` de alto nivel: si el camino directo hacia la fuente de comida `5 × 3` está despejado, $T \ge S$ mantiene `gate = 1` y el insecto avanza directo siguiendo la Cámara Calórica; si un muro interpone resistencia alta en `F6` o la zona ya quedó marcada en `C`, la suma supera $63$, la válvula conmuta a `gate = 0` y desvía el avance hacia el flanco (`C3` o `C6`) con mayor holgura disponible dentro de la banda del Campo 15. Este acoplamiento cierra el diseño funcional y permite fijar las condiciones de verificación previas a la etapa del depredador.

---

## 5. Contrato de Integración sobre el Puente Externo y Criterios de Verificación

Toda la lógica descrita reside exclusivamente en la capa de puente TypeScript (`luct_ports_engine.ts`, `luct_3d_dotfly_world.ts` y telemetría asociada), preservando intactos los archivos `luct-c99/luct_automata.h` y `luct-c99/luct_automata.c` y manteniendo el paso único sobre `paso_actual` y la conservación $\Delta = 0$ en `estomago + reserva = 108`.

Para validar esta etapa antes de habilitar un depredador móvil en la fase siguiente, la batería de pruebas debe comprobar cuatro escenarios deterministas de funcionamiento y tres controles negativos obligatorios:

| Prueba | Escenario / Condición | Criterio de aceptación verificable |
| :--- | :--- | :--- |
| **P1 — Inversión exacta en 63/64** | Barrido de $\text{occA} = 20$ con $\text{occB} \in \{42, 43, 44\}$ | En $20+43=63$, $T = S = 13$ y `gate = 1`; en $20+44=64$, producto cruzado $52288 < 54560$ e inversión a `gate = 0`. |
| **P2 — Desvío por muro frente a comida** | Fuente `5 × 3` tras un obstáculo sólido en *Bloques & Muros* | Al subir $\text{occB}$, `gate` pasa a $0$ y conmuta hacia el flanco (`C3` o `C6`) con mayor $T$ libre sin quedar atrapado en `0.00 m/s`. |
| **P3 — Pulso anti-estasis 1/9** | Recinto sin gradiente calórico dominante y con energía disponible | Cada $9$ pasos (`paso_actual mod 9 == 0`), el residuo $1/9$ rompe la quietud y sostiene exploración hacia la zona con menor memoria `C`. |
| **P4 — Conservación e integridad C99** | Ejecución completa de $420$ y $4200$ pulsos | `estomago + reserva == 108` ($\Delta = 0$), `tsc --noEmit` sin errores y hashes SHA-256 de `luct_automata.h/.c` intactos. |
| **CN1 — Parada metabólica obligatoria** | Forzar `estomago_masa == 0` | El pulso $1/9$ y la válvula dual no mueven las patas; `flow_mask` mantiene `0.00 m/s`. |
| **CN2 — Frontera nula sin singularidad** | Fijar $\text{occA} = 63$ ($\text{freeA} = 0$) o $\text{occB} = 0$ | El denominador nulo se resuelve en $0$ sin `NaN`, `Infinity` ni división por cero. |
| **CN3 — Desacople sin depredador** | Verificar entidades activas en la escena 3D | Cero entidades de amenaza o depredador instanciadas en esta fase; toda conmutación proviene exclusivamente de urgencia, obstáculos y memoria `C`. |
