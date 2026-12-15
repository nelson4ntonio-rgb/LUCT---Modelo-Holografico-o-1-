# Especificación Técnica: Comida GEP $5 \times 3$, Absorción $1$ a $1$ y Sincronía Temporal $20:21$ ($1:3$)

La interacción autónoma entre un agente móvil y los objetos de su entorno no requiere árboles de decisión procedimentales ni cálculo geométrico de trayectorias cuando la información reside directamente en la forma discreta del objeto. En la arquitectura de Lógica Unificada de Contenedor Toroidal (LUCT), modelar cada fuente de alimento como una **grilla GEP de $5 \times 3$** ($15$ bits) acoplada a un **campo de olor binario acromático** permite demostrar la transferencia de información por gradiente, la absorción conservativa bit a bit ($1$ a $1$) o el choque mecánico en frontera, y la detención motora descentralizada mientras el organismo se alimenta. Para que la transición entre desplazamiento, acople y absorción ocurra sin colisiones de memoria ni pérdida de masa ($\Delta = 0$), ambas tareas deben acoplarse bajo la **sincronía temporal $20:21$** (derivada de $60/63$) y la **razón de partición $1:3$**, manteniendo intactos los archivos congelados del núcleo C99 (`luct_automata.h` y `luct_automata.c`).

---

## 1. Arquitectura Dual de la Comida: Olor Específico y Forma GEP $5 \times 3$

Un objeto de alimento en la escena no se representa mediante una coordenada puntual con un valor escalar arbitrario, sino mediante dos capas físicas acopladas que separan el **alcance a distancia** de la **transferencia efectiva en contacto**. Esta separación evita que el organismo calcule rutas hacia puntos invisibles o dispare falsos frenos visuales antes de llegar al recurso.

En el plano espacial del recinto ($10{,}8\text{ m} \times 10{,}8\text{ m}$), el sistema distingue dos dominios complementarios que interactúan con el `InsectoContenedor` sin cruzar sus canales sensoriales: mientras la Cámara Calórica proyecta únicamente entre $6$ y $9$ bits ($36$ a $54$ unidades) sobre el flanco más oscuro cuando `hambre_gate == 1` y la asimetría relativa satisface $|\text{rel}| \ge 0{,}08$, la grilla `GrillaEspejoGEP` de la comida expone su paquete geométrico de $5 \times 3$ celdas y su firma `ADN20` (`C5 ∪ F6` en el rango `0x00000`..`0xFFFFF`) para el reconocimiento y la transferencia en contacto.

| Capa del Objeto Comida | Representación en el Sistema | Papel Operativo | Receptor en el Organismo |
| :--- | :--- | :--- | :--- |
| **Olor Específico (Gradiente)** | Grilla radial acromática $36 \times 36$ ($0{,}30\text{ m}$/celda), emisión $q = 6$ desde $E_0 = 360$, rango finito con oclusión por muros ($> 0{,}34\text{ m}$). | Guía el acercamiento a distancia mediante escala pura de oscuridad ($0 \to 255$, $63 \to 35$, croma $0$) inyectando $6..9$ bits ($36..54$ unidades) si $|\text{rel}| \ge 0{,}08$. | Cámara Calórica ($30 \times 18 \to 5 \times 3$) hacia `NODO_OLFATO_IZQ` (`C3`) y `NODO_OLFATO_DER` (`C6`) con guarda anti-saturación. |
| **Forma GEP $5 \times 3$ (Masa)** | Grilla Espejo Programable (`GrillaEspejoGEP`) de $15$ celdas ($5 \times 3$) con par dual Inductivo (`L`) y Capacitivo (`C`), calibrada con `pesoPorBit = 6`. | Porta la carga discreta real del alimento ($0..15$ bits activos, $0..90$ unidades), define el acople/choque y proyecta huella `ADN20` en contacto. | Compuerta metabólica del nodo `Estómago` (`estomago + reserva = 81 + 27 = 108`) y lectura `ADN20` del `Cerebro`. |

### 1.1 El Campo $15$ como Paquete de Información Alimentaria

La elección de una matriz de $5 \times 3 = 15$ celdas para la forma de la comida responde a la identidad del **Campo de Rescate Planar** demostrada en el Anexo Matemático del corpus LUCT:

$$8^2 - 7^2 = 4^2 - 1 = 15$$

Esta igualdad expresa la holgura exacta entre la capacidad máxima de estados de la materia ($8^2 = 64$) y la saturación del ciclo temporal ($7^2 = 49$), al tiempo que coincide con la escala de transducción $1{,}5 \times 10 = 15$ y con el cruce *zero-carry* $3 \times 5 = 15$ ($11_2 \times 101_2 = 1111_2$). Dentro de la capa de puertos ya calibrada en `CV3` con `pesoPorBit = 6`, una grilla GEP de $5 \times 3$ completamente llena aporta $15 \times 6 = 90$ unidades de carga (equivalentes al techo de un polo inductivo o capacitivo y capaces de generar un disparo máximo de $90 - 27 = 63$ en celda de $6$ bits).

Para que la forma viva dentro del sustrato sin cálculos de trayectoria, cada celda de la grilla `5 × 3` de la comida mantiene dos registros binarios y de carga complementarios:

1. **Grilla Inductiva de la Comida (`L_comida`):** Representa los bits de materia activa disponibles para ser cedidos ($1$ = bit presente, $0$ = celda ya consumida o vacía). Al iniciar, una porción completa tiene hasta $15$ bits activos distribuidos según su morfología (bloque lleno, anillo o patrón asimétrico).
2. **Grilla Capacitiva de la Comida (`C_comida`):** Registra en polaridad opuesta las celdas vaciadas o la resistencia de contorno del objeto. Cada bit transferido desde `L_comida` hacia el organismo conmuta su estado en `C_comida`, de modo que la suma entre materia restante y hueco registrado conserva la geometría total del paquete ($15$ posiciones) con $\Delta = 0$.

---

## 2. Transferencia por Gradiente: Absorción $1$ a $1$ frente a Choque

Cuando el organismo entra en rango de contacto con la grilla GEP de la comida, la interacción no se resuelve mediante física continua de colisiones ni restas arbitrarias de puntos de vida. La decisión binaria entre **absorber información (comer)** y **chocar contra la forma** emerge de la superposición directa entre la máscara de bits del alimento y el estado de compuerta del `Estómago`.

### 2.1 Compuerta Booleana de Acople (`AND` y Suma de Frontera)

De acuerdo con las reglas de acople laminar en tiempo $\mathcal{O}(1)$ especificadas en el Bloque B y en el telar de fronteras, el encuentro entre la grilla de la comida (emisor $A$) y el puerto receptor del `Estómago` (receptor $B$) evalúa dos condiciones enteras simultáneas, manteniendo la guarda anti-saturación en los canales olfativos (`NODO_OLFATO_IZQ` / `NODO_OLFATO_DER`) para impedir que el estímulo alimentario eleve `F6 >= 54` en `NODO_CEREBRO` y dispare `FRENAR_ESQUIVAR` frente a la comida:

1. **Ortogonalidad de bits (`id_comida & id_estomago`):** Si la operación `AND` entre la máscara de bits entrante y la ocupación del canal receptor es nula (`AND == 0`), los bits encuentran espacio libre en el canal receptor y el flujo avanza en **régimen laminar** sin fricción. Si `AND != 0`, los canales compiten por la misma posición y se genera resistencia mecánica.
2. **Válvula de frontera (`occA + occB <= 63`):** Cada celda o puerto de enlace (`C3`, `C6`, `C5`) está acotado al techo de $6$ bits (`LUCT_MAX_CARGA_CELDA = 63`). Además, el `Estómago` mantiene una compuerta homeostática (`hambre_gate`) que vale $1$ cuando existe déficit respecto a su nivel de saciedad y $0$ cuando alcanza el equilibrio completo.

> **Regla de transferencia frente a choque:** La información de la forma $5 \times 3$ solo se absorbe cuando coexisten la apertura metabólica (`hambre_gate == 1`), la compatibilidad de bits (`AND == 0`) y la holgura de frontera (`occA + occB <= 63`). En ausencia de cualquiera de estas condiciones, la compuerta cierra (`gate = 0`) y la forma rebota en $2$ ticks sin ceder carga.

### 2.2 Absorción $1$ a $1$ en Tamaño y Conservación ($\Delta = 0$)

Cuando la compuerta permanece abierta (`gate = 1`), la transferencia se ejecuta mediante **intercambio conservativo (`SWAP`)** bit a bit entre la grilla $5 \times 3$ de la comida y la reserva interna del `Estómago`:

* **Aporte $1$ a $1$ en tamaño:** Por cada bit activo apagado en `L_comida` ($1 \to 0$), se transfiere exactamente su unidad entera de peso ($1$ bit equivalente a `pesoPorBit = 6` unidades en la escala de puerto, o $1$ unidad elemental en conteo de bits) hacia la grilla del `Estómago`, desplazando la masa equivalente desde el nodo `Entorno / Reserva` hacia `Estómago` para preservar $\Delta = 0$ global.
* **Contracción visible de la forma:** A medida que ocurre la absorción $1$ a $1$, la grilla $5 \times 3$ de la comida reduce su tamaño activo paso a paso ($15 \to 14 \to \dots \to 0$ bits), demostrando visualmente que la información no se copia ni se destruye, sino que se traslada desde la forma externa hacia el contenedor interno del organismo.
* **Comportamiento de choque sin cálculo de trayectoria:** Si el organismo alcanza un bloque cuya máscara tiene `AND != 0` (por ejemplo, un obstáculo sólido o una comida cuando el `Estómago` ya cerró `gate = 0` por saciedad), la válvula cierra el paso (`gate = 0`), impide la absorción y refleja el impulso en $2$ ticks por las columnas laterales. La forma externa permanece íntegra sin que el código haya tenido que calcular ángulos de incidencia ni trayectorias de rebote.

---

## 3. Sincronía de Reloj $20:21$ ($60/63$), Razón $1:3$ y Respiro de Transición

En una simulación descentralizada coexisten al menos dos relojes con periodos incompatibles a corto plazo: el reloj externo de desplazamiento e interfaz (anclado a la base sexagesimal $60$, múltiplo de $20$) y el reloj interno del contenedor toroidal (anclado al volumen $63 = 9 \times 7$, múltiplo de $21$). Si la tarea de alimentación intentara conmutar directamente desde la tarea de locomoción sin respetar la sincronía de fase, las escrituras sobre las celdas de enlace `C3`, `C6` y `F6` colisionarían en mitad de un ciclo de transporte o violarían la conservación $\Delta = 0$.

### 3.1 El Engranaje Vernier $60/63 = 20/21$ y las Ventanas $\operatorname{lcm}(20, 21) = 420$ y $1260$

El Teorema A.1 y el Corolario A.2 del Anexo Matemático establecen la relación exacta entre el ciclo externo $T_{\text{ciclo}} = 60$ y el volumen temporal-espacial del toro $V_{\text{toro}} = 63$:

$$\frac{T_{\text{ciclo}}}{V_{\text{toro}}} = \frac{60}{63} = \frac{3 \times 20}{3 \times 21} = \frac{20}{21} = 1 - \frac{1}{21}$$

Debido a que $\gcd(20, 21) = 1$, ambos contadores acumulan un desfase relativo irreducible de $1$ parte en $21$ por cada revolución. Como consecuencia, dos tareas acopladas entre la periferia externa (base $20$ / $60$) y el núcleo interno (base $21$ / $63$) únicamente alcanzan coincidencia exacta de fase cero al completar su mínimo común múltiplo:

$$\tau_{\text{sinc}} = \operatorname{lcm}(20, 21) = 20 \times 21 = 420 \text{ pulsos}$$

Al escalar por el factor común $3$ hasta el reloj completo de $60$ y $63$, el ciclo maestro de cierre absoluto se completa en $\operatorname{MCM}(60, 63) = 1260$ pulsos, donde el contenedor ejecuta exactamente $20$ revoluciones ($1260 / 63 = 20$) y el reloj externo ejecuta $21$ revoluciones ($1260 / 60 = 21$), con una holgura exacta de $21 - 20 = 1$ ciclo. En el tick $419$, los contadores modulares marcan `(419 mod 20, 419 mod 21) = (19, 20)` (desfase máximo previo al cierre), y en el tick $420$ ambos colapsan simultáneamente a `(0, 0)`.

### 3.2 La Razón $1:3$ como Partición de Ventana y Flujo

La razón $1:3$ fundamentada en el Teorema 3.1 ($S_0 = (k-1)/2$ frente a $S_1 = 3(k-1)/2$, donde el núcleo representa el $25\%$ o $1/4$ del espacio total y la envolvente representa el $75\%$ o $3/4$) organiza cómo se reparten los sub-pulsos dentro de una misma ventana de operación para evitar que la lectura de frontera y la transferencia de carga compitan entre sí.

En la interfaz entre desplazamiento y alimentación, dividir cada ciclo de acoplamiento bajo la proporción $1:3$ asigna `1` parte de la ventana al **chequeo de compuerta y sincronización** (evaluación de `AND`, `occA + occB <= 63` y alineación en `F6`, equivalente al reparto `5` de control frente a `15` de flujo que cierran en `20` ticks) y `3` partes al **flujo sostenido de transferencia o marcha** ($25\%$ control de aduana frente a $75\%$ transporte laminar). Esta partición se corresponde de forma directa con la factorización común $60 = 3 \times 20$ frente a $63 = 3 \times 21$ y con el ritmo de la grilla de $108\text{ bytes}$ ($12/9 = 4/3$).

### 3.3 El Respiro $54 \to 55 \to 56$ para Conmutar Estados sin Colisión

Para impedir que una tarea entre directamente de un estado a otro en el mismo instante en que el otro hemisferio está leyendo o escribiendo, la fila ecuatorial `F6` (parte superior de Celda 0) impone un **retardo determinista de $1$ tick** denominado métrica de respiro (`54 -> 55 -> 56`), manteniendo la fila `F7 = 0x00` como guarda aislante:

1. **Estado `54` (Techo previo al cruce):** El paquete de entrada o solicitud de cambio de régimen alcanza el umbral del hemisferio en el tick $t - 1$.
2. **Estado `55` (Tránsito en `F6` durante $1$ tick):** En el tick $t$, el paquete queda retenido en `F6` (desplegando el contador de tránsito en eje `Z`, `z_shadow`, sin alterar la suma total de masa, $\Delta = 0$) mientras la columna temporal `C9` avanza $1$ unidad módulo $7$. Durante este tick de respiro, las salidas motoras y de transferencia quedan desacopladas en estado neutro.
3. **Estado `56` (Liberación en el nuevo régimen):** En el tick $t + 1$, el paquete se libera hacia el hemisferio o nodo destino (cerrando en el piso `56`), completando el cambio de estado de forma limpia y sincronizada.

---

## 4. Detención Descentralizada en Rango: Emergencia sin Cadenas Condicionales

El rasgo central que demuestra autonomía conductual frente a un programador es que **detener el movimiento mientras el insecto come no se programa como una orden externa** (del tipo «si distancia menor a $r$, velocidad igual a cero»), sino que **emerge de manera descentralizada** por la interacción física entre dos tareas acopladas al mismo sustrato.

La secuencia de detención y reanudación ocurre en tres fases encadenadas por geometría y conservación de flujo:

1. **Equilibrio lateral en el centro del gradiente (`C3 ≈ C6`):** Mientras el organismo se aproxima guiado por el olor binario, la mayor oscuridad en un flanco activa asimétricamente `NODO_OLFATO_IZQ` (`C3`) o `NODO_OLFATO_DER` (`C6`), produciendo el par de giro hacia la fuente. En el instante en que la cabeza y las antenas quedan centradas sobre el núcleo oscuro de la fuente ($v \to 63$, $L_{\text{bn}} \to 35$), ambos flancos reciben la misma densidad acromática; la asimetría relativa cae por debajo del umbral ($|\text{rel}| < 0{,}08$) y el diferencial `C3 - C6` colapsa a cero, eliminando de raíz el empuje de giro.
2. **Anclaje motor por ocupación de `F6` y reloj `c9_clk == 0`:** Al entrar en contacto con la grilla GEP $5 \times 3$ de la comida con `hambre_gate == 1`, la compuerta ecuatorial `F6` entra en ciclo de transferencia `SWAP` ($54 \to 55 \to 56$) con `Estómago`. Mientras dura el intercambio $1$ a $1$ bit por bit, la máscara de traslación locomotora sobre las $6$ patas `Celula9B` adopta el estado de reposo (`flow_mask = 0x00` / anclaje en `c9_clk == 0`, sin alterar la lectura visual de los ojos ni la lectura de la Cámara Calórica). El escarabajo permanece detenido en el rango de la comida porque su circuito de transferencia está ocupado absorbiendo la grilla $5 \times 3$, no porque un bloque `if/else` haya anulado su velocidad.
3. **Reanudación automática al cerrar el ciclo:** La detención termina por sí sola cuando ocurre cualquiera de dos condiciones físicas locales: la grilla $5 \times 3$ de la comida llega a $0$ bits activos (paquete completamente absorbido) o el `Estómago` alcanza su nivel de equilibrio y cierra su compuerta (`hambre_gate = 0`, `gate = 0`). Al cesar la transferencia `SWAP` en `F6`, la máscara motora queda nuevamente habilitada y el organismo retoma su marcha guiado por los ojos y por el siguiente gradiente disponible.

---

## 5. Contrato de Integración y Matriz de Verificación para Google AI Studio

Para trasladar esta especificación al código TypeScript y a la capa de puertos `luct_ports` en Google AI Studio sin alterar `luct_automata.h` ni `luct_automata.c`, los parámetros y los criterios de prueba quedan fijados en el siguiente contrato de puente.

### 5.1 Parámetros Congelados del Módulo Comida GEP $5 \times 3$

Los valores operativos de la tabla deben fijarse como constantes antes de ejecutar pruebas de comportamiento, evitando ajustes posteriores sobre la marcha.

| Parámetro | Valor Fijado | Dominio / Unidad | Función en el Módulo |
| :--- | :--- | :--- | :--- |
| **Dimensión de forma comida** | $5 \times 3 = 15$ | Celdas (`L` y `C`) | Paquete unitario de masa/información alimentaria (`Campo 15`). |
| **Peso por bit activo** | `pesoPorBit = 6` | Unidades por bit | Mapeo entero de $0..15$ bits $\to 0..90$ unidades ($9$ bits $= 54 \to 27$; $15$ bits $= 90 \to 63$). |
| **Techo de celda / enlace** | `63` | Unidades (`6` bits) | Límite de válvula permeable `occA + occB <= 63` (`gate = 1` vs rebote) y guarda anti-saturación olfativa. |
| **Ventana de sincronía** | $420$ / $1260$ | Pulsos (`ticks`) | $\operatorname{lcm}(20, 21) = 420$ y $\operatorname{MCM}(60, 63) = 1260$ para acople de tareas. |
| **Partición de ventana** | $1 : 3$ | Sub-fases | $1$ parte chequeo/aduana de compuerta ($25\%$) frente a $3$ partes flujo activo ($75\%$). |
| **Respiro de conmutación** | $54 \to 55 \to 56$ | $1$ tick en `F6` | Retardo conservativo en `F6` (`z_shadow`) con `F7 = 0x00` al cambiar de marcha a absorción. |
| **Conservación metabólica** | `estomago + reserva == 108` | Masa entera | Balance cerrado (`81 + 27 = 108`) más transferencia $1$ a $1$ desde `L_comida` con $\Delta = 0$. |

### 5.2 Matriz de Pruebas Funcionales y Controles Negativos Obligatorios

Toda corrida de validación debe verificar los cuatro escenarios de comportamiento emergente junto con sus controles negativos para demostrar que la absorción, el choque y la parada motora dependen causalmente de las compuertas y relojes del sistema.

| Prueba o Control | Condición de Entrada | Comportamiento Esperado | Criterio de Aprobación (`PASS`) |
| :--- | :--- | :--- | :--- |
| **P1: Acercamiento + Absorción $1$ a $1$** | `hambre_gate = 1`, comida $5 \times 3$ con $15$ bits activos y olor radial encendido. | El olor guía por `C3/C6`, al centrarse (`C3 ≈ C6`) se detiene sin orden explícita y absorbe $15 \to 0$ bits por `SWAP`. | `Estómago` gana exactamente la masa cedida por `L_comida`, $\Delta = 0$ total y reanuda marcha al llegar a $0$ bits. |
| **P2: Choque por Saciedad (`gate = 0`)** | `hambre_gate = 0` (`Estómago` lleno en equilibrio) frente a comida $5 \times 3$ completa. | La compuerta cierra la absorción; la forma no cede bits y el contacto rebota en $2$ ticks por canales laterales. | `0` bits transferidos desde `L_comida`, forma $5 \times 3$ intacta y desvío lateral sin calcular trayectoria. |
| **P3: Sincronía $20:21$ y Respiro $54 \to 55 \to 56$** | Transición de marcha a absorción en ventana de $420$ ticks con registro de `tick % 20` y `tick % 21`. | El cambio de estado cruza `F6` en estado `55` durante $1$ tick (`F7 = 0x00`) y cierra fase en `420`. | En tick `419` marca `(19, 20)`, en tick `420` marca `(0, 0)`, `maxF7Bytes == 0` y $\Delta = 0$. |
| **CN1: Ruptura de `SWAP` en Absorción** | Restar $1$ bit en `L_comida` sin sumarlo a `Estómago` (o viceversa). | La auditoría de masa detecta pérdida o creación espuria inmediata. | Aborto inmediato con detección de $\Delta \neq 0$. |
| **CN2: Inyección Fuera de Ventana / Desfase** | Intentar transferir carga de comida saltándose el respiro `55` o forzando escritura directa en `F7`. | La aduana rechaza la transición directa y protege la guarda `F7`. | `F7 == 0x00` en todos los ticks y rechazo explícito de transición fuera de fase. |
| **CN3: Corte Causal (`MOTOR OFF`)** | Fijar bandera del motor en `false` sobre una comida $5 \times 3$ activa dentro del rango. | El organismo no absorbe bits ni ejecuta `SWAP` ni desplaza patas. | `bits_absorbidos == 0`, `out_f6_c5 == 0` y ausencia total de absorción por atajos externos. |
