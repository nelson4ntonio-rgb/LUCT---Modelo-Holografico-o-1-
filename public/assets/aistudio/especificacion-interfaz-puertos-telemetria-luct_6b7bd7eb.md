# Especificación Técnica Cerrada: Interfaz de Puertos, Telemetría y Simulación Autocontenida sobre el Núcleo `luct-c99`

El presente documento establece la especificación técnica definitiva para operar el núcleo `luct-c99` mediante una interfaz de puertos de entrada y salida equivalente al patrón arquitectónico de *dotFly* y *Fly Dino*, ejecutada de forma íntegra en entorno local sin dependencias externas, sin entrenamiento estadístico y sin modificar los archivos fuente del motor (`luct_automata.h` y `luct_automata.c`). Cada parámetro, estructura de datos, regla de decodificación, escenario de prueba y criterio de validación queda fijado de manera unívoca para impedir interpretaciones libres durante la implementación en C99 y su réplica exacta en la interfaz web.

---

## 1. Principio de Diseño Autocontenido y Restricción de Núcleo Inmutable

Las implementaciones contemporáneas de simulación conectómica —como *dotFly* sobre el grafo MaleCNS (166.700 neuronas y 24,9–25,6 millones de sinapsis) o *Fly Dino* (subcircuito de 80 neuronas)— demuestran que un sistema dinámico complejo no debe exponer su topología interna al usuario ni al entorno de pruebas. En todos estos casos, el programa principal desconoce el cableado interno y se limita a escribir estímulos en puertos sensoriales y leer tasas de respuesta en un conjunto reducido de nodos de salida.

La interfaz definida en este documento adopta exactamente esa misma separación en tres capas sobre la arquitectura `luct-c99`, con una diferencia operativa fundamental: la simulación completa del mundo de prueba, el procesamiento del núcleo, la decodificación de acciones y la verificación causal se ejecutan de manera **100 % autocontenida**. No se utilizan motores físicos externos (como Godot o MuJoCo), redes neuronales externas, servicios en la nube ni bibliotecas de terceros. Todo el cómputo descansa sobre aritmética entera determinista con conservación exacta ($\Delta = 0$) en `LuctRed` (2.080 bytes de estructura para un máximo de 64 nodos de 108 bytes y 128 enlaces).

Para garantizar la integridad del repositorio auditado, rige una restricción absoluta de inmutabilidad: los archivos `luct_automata.h` y `luct_automata.c` permanecen sin alteración alguna. Toda la lógica de puertos, escalado, decodificación, telemetría y simulación de entorno reside en una capa superior denominada `luct_ports` (`luct_ports.h` y `luct_ports.c` en C99, junto a su espejo bit a bit en TypeScript para la vista web).

---

## 2. Arquitectura de Tres Capas y Equivalencia Funcional

La separación de responsabilidades divide el flujo de ejecución en tres capas estrictas que garantizan que tanto la versión compilada en C99 como la interfaz visual web produzcan exactamente los mismos valores numéricos paso a paso. Antes de detallar el contrato de programación, la siguiente tabla establece la correspondencia exacta entre los componentes del paradigma *dotFly* / *Fly Dino* y su materialización en `luct-c99`.

| Capa del Sistema | Referencia en *dotFly* / *Fly Dino* | Implementación Exacta en `luct_ports` | Responsabilidad Única |
| :--- | :--- | :--- | :--- |
| **1. Mundo y Codificador Fijo** | Escena 3D (Godot) + métricas visuales (`LC4`, `T4a-d`) o 8 rasgos en *Fly Dino* | Corredor discreto determinista + `luct_brain_write_input` | Traduce obstáculos (izquierda, derecha, centro) a pulsos enteros escalados ($\times 9$) hacia los nodos de entrada. |
| **2. Núcleo Fijo (Caja Negra)** | Grafo MaleCNS / FlyWire + modelo LIF con pesos fijos | `LuctRed` (`luct_automata.c`) con 3 nodos y 2 enlaces | Ejecuta `subTicksPorPaso = 4` ciclos internos de `luct_red_step` preservando $\Delta = 0$ y sin exponer la matriz $12 \times 9$. |
| **3. Lecturas (*Readouts*)** | 38 neuronas en 13 grupos (`DNp04 L/R`, `DNp01`, `MN9`) | `luct_brain_read_output` (`LuctPortSnapshot`) | Extrae exclusivamente las lecturas de salida del nodo cerebro (`out_f6_c5`, `flujo_c3_acum`, `flujo_c6_acum`, `cruz_20b`) y los disparos recientes de ambos ojos (`total_disparos_f6`). |
| **4. Decodificador Visible** | Reglas explícitas en pantalla (`yaw`, `speed`) o red de 243 pesos | Ecuaciones enteras fijas + diccionario `ADN20` | Convierte las lecturas en semáforo (`ARMONICO` / `INARMONICO` / `REPOSO`) y acción motora (`GIRO_IZQ`, `GIRO_DER`, `FRENAR_ESQUIVAR`, `AVANZAR`). |
| **5. Control Causal** | Desconexión de sinapsis o apagado del circuito (caída de 2.886 a 41) | Bandera booleana `motor_activo` (`true` / `false`) | Cuando está en `false`, omite `luct_red_step` y deja las salidas en cero para demostrar que el agente depende del núcleo. |

Como se observa en la tabla anterior, la matriz interna de $12 \times 9 = 108$ bytes queda completamente oculta para el usuario final en la interfaz operativa. Al igual que en *dotFly*, el usuario no programa celdas individuales ni escribe en registros internos; únicamente observa los estímulos de entrada, las lecturas de salida, el estado del decodificador y el efecto inmediato del interruptor causal.

---

## 3. Contrato Cerrado de la Capa de Puertos (`luct_ports`)

Para que la implementación en C99 y la réplica en navegador compartan exactamente el mismo comportamiento sin ambigüedades, la capa de puertos fija sus constantes de configuración, sus estructuras de datos y cuatro funciones públicas únicas. Cualquier implementación que respete este contrato obtendrá resultados idénticos bit a bit.

### 3.1 Constantes y Topología Fija de Arranque

Al abrir una instancia del cerebro mediante `luct_brain_open`, se inicializa una `LuctRed` con exactamente **3 nodos** y **2 enlaces** dirigidos, replicando el circuito mínimo validado para sensores bilaterales y nodo integrador central:

1. **Nodo 0 (`NODO_OJO_IZQ`)**: recibe estímulos del sensor lateral izquierdo.
2. **Nodo 1 (`NODO_OJO_DER`)**: recibe estímulos del sensor lateral derecho.
3. **Nodo 2 (`NODO_CEREBRO`)**: integra las descargas de ambos ojos y emite las lecturas finales de decisión.

Los enlaces de la red quedan conectados de forma fija mediante `luct_red_conectar`:
* Enlace 0: `NODO_OJO_IZQ` puerto `LUCT_PUERTO_F6_C5_OUT` hacia `NODO_CEREBRO` puerto `LUCT_PUERTO_C5_IN`.
* Enlace 1: `NODO_OJO_DER` puerto `LUCT_PUERTO_F6_C5_OUT` hacia `NODO_CEREBRO` puerto `LUCT_PUERTO_C5_IN`.

La configuración inicial de `LuctConfig` utiliza `LUCT_START_ELASTICO_N1`, `LUCT_F7_PEDAL_ACTIVO` y los umbrales canónicos del núcleo: `umbral_polo = 36`, `techo_f6 = 54`, `nucleo_f6 = 27` y `umbral_reposo = 60`. El factor de escala de entrada queda fijado en `LUCT_PORT_PESO_BIT = 9` y la ventana de propagación por paso en `LUCT_PORT_SUBTICKS = 4`.

### 3.2 Estructuras de Datos del Contrato

El siguiente bloque define la cabecera exacta en C99 para `luct_ports.h`, operando directamente sobre `LuctRed` de `luct_automata.h`:

```c
#ifndef LUCT_PORTS_H
#define LUCT_PORTS_H

#include "luct_automata.h"

#define LUCT_PORT_PESO_BIT     9u
#define LUCT_PORT_SUBTICKS     4u
#define LUCT_PORT_TOL_ARMONICA 0u

typedef enum {
    CANAL_OJO_IZQ = 0,
    CANAL_OJO_DER = 1
} LuctCanalEntrada;

typedef enum {
    ESTADO_REPOSO     = 0,
    ESTADO_ARMONICO   = 1,
    ESTADO_INARMONICO = 2
} LuctEstadoArmonico;

typedef enum {
    ACCION_AVANZAR         = 0,
    ACCION_GIRO_IZQ        = 1,
    ACCION_GIRO_DER        = 2,
    ACCION_FRENAR_ESQUIVAR = 3
} LuctAccionMotora;

typedef struct {
    uint64_t f6;               /* out_f6_c5 del nodo cerebro */
    uint64_t c3;               /* flujo_c3_acum del nodo cerebro */
    uint64_t c6;               /* flujo_c6_acum del nodo cerebro */
    uint32_t adn20;            /* luct_contenedor_cruz_20b del nodo cerebro */
    uint32_t disparos_ojo_izq; /* delta de total_disparos_f6 en el paso */
    uint32_t disparos_ojo_der; /* delta de total_disparos_f6 en el paso */
    uint64_t masa_total;
    int64_t  delta_masa;
    LuctEstadoArmonico estado;
    LuctAccionMotora   accion;
    int64_t            giro_neto;
} LuctPortSnapshot;

typedef struct {
    LuctRed  red;
    bool     motor_activo; /* Interruptor causal: true = ON, false = OFF */
    uint32_t adn20_previo;
    uint32_t prev_disp_izq;
    uint32_t prev_disp_der;
    uint32_t ult_disp_izq;
    uint32_t ult_disp_der;
    uint32_t paso_actual;
    uint32_t choques_con_on;
    uint32_t choques_con_off;
} LuctBrainPort;

bool             luct_brain_open(LuctBrainPort *bp);
void             luct_brain_close(LuctBrainPort *bp);
void             luct_brain_set_causal(LuctBrainPort *bp, bool activo);
void             luct_brain_write_input(LuctBrainPort *bp, LuctCanalEntrada canal, uint32_t intensidad_logica);
void             luct_brain_tick(LuctBrainPort *bp);
LuctPortSnapshot luct_brain_read_output(const LuctBrainPort *bp);

#endif
```

### 3.3 Comportamiento Exacto de las Cuatro Funciones Operativas

Cada función del contrato ejecuta una secuencia determinista sin estados ocultos ni ramificaciones no documentadas:

1. **`luct_brain_open(bp)`**: Inicializa `LuctRed` con los 3 nodos y 2 enlaces descritos en la sección 3.1, fija `motor_activo = true`, `adn20_previo = 0`, `prev_disp_izq = 0`, `prev_disp_der = 0`, `ult_disp_izq = 0`, `ult_disp_der = 0`, `paso_actual = 0` y contadores de choque en cero.
2. **`luct_brain_write_input(bp, canal, intensidad_logica)`**: Si `intensidad_logica == 0`, no inyecta masa. Si `intensidad_logica > 0`, calcula `carga = intensidad_logica * LUCT_PORT_PESO_BIT`. Inyecta `carga` mediante `luct_red_inyectar(&bp->red, nodo_destino, 5u, carga)`, donde `nodo_destino` es `0` para `CANAL_OJO_IZQ` y `1` para `CANAL_OJO_DER`, y la fila `5` (`F6`) es la compuerta ecuatorial segura en `N1`. Nunca escribe en la columna `C9` ni en la fila `F7`.
3. **`luct_brain_tick(bp)`**: Incrementa `bp->paso_actual` y guarda el valor previo de `adn20` del nodo cerebro en `adn20_previo`. Si `bp->motor_activo == true`, ejecuta exactamente `LUCT_PORT_SUBTICKS` (4) iteraciones consecutivas de `luct_red_step(&bp->red)` y calcula los disparos ocurridos en esa ventana como `ult_disp_izq = red.nodos[0].total_disparos_f6 - prev_disp_izq` y `ult_disp_der = red.nodos[1].total_disparos_f6 - prev_disp_der`, actualizando luego `prev_disp_izq` y `prev_disp_der`. Si `bp->motor_activo == false` (control causal apagado), omite las llamadas a `luct_red_step` y fija `ult_disp_izq = 0` y `ult_disp_der = 0`.
4. **`luct_brain_read_output(bp)`**: Si `bp->motor_activo == false`, retorna un `LuctPortSnapshot` con `f6 = 0`, `c3 = 0`, `c6 = 0`, `adn20 = 0`, `disparos_ojo_izq = 0`, `disparos_ojo_der = 0`, `estado = ESTADO_REPOSO`, `accion = ACCION_AVANZAR` y `giro_neto = 0`, preservando `masa_total` y `delta_masa = (int64_t)masa_total - (int64_t)bp->red.masa_total_inyectada`. Si `bp->motor_activo == true`, lee los acumulados del nodo `2` (`NODO_CEREBRO`), calcula el semáforo armónico y evalúa las reglas fijas del decodificador.

---

## 4. Reglas Exactas de Traducción y Decodificación

Para evitar discrepancias entre el entorno web y el binario C99, la conversión desde las lecturas del núcleo hacia el estado semántico y la acción motora se rige por ecuaciones enteras explícitas sin pesos flotantes ni ajuste estadístico.

### 4.1 Semáforo Armónico, Inarmónico y Reposo

Dados los valores leídos del nodo integrador (`NODO_CEREBRO`) en el paso actual —`f6`, `c3`, `c6` y `adn20`—, los disparos laterales recientes (`disparos_ojo_izq`, `disparos_ojo_der`) y la huella del paso inmediatamente anterior (`adn20_previo`), el estado se determina en orden estricto mediante tres reglas excluyentes:

1. **Reposo (`ESTADO_REPOSO`)**: Se asigna cuando `f6 == 0`, `c3 == 0`, `c6 == 0`, `disparos_ojo_izq == 0` y `disparos_ojo_der == 0`. Indica ausencia de actividad o motor causal desconectado.
2. **Armónico (`ESTADO_ARMONICO`)**: Se asigna cuando existe actividad y el balance lateral neto se mantiene equilibrado (`disparos_ojo_izq == disparos_ojo_der` y `|c3 - c6| <= LUCT_PORT_TOL_ARMONICA`, por defecto `0`), cumpliéndose además que haya disparo frontal (`f6 > 0`) o estabilidad exacta de firma (`adn20 != 0 && adn20 == adn20_previo`).
3. **Inarmónico (`ESTADO_INARMONICO`)**: Se asigna en cualquier otro caso activo, específicamente cuando existe asimetría sensorial (`disparos_ojo_izq != disparos_ojo_der` o `c3 != c6`) o cuando la firma `adn20` varía sin alcanzar disparo frontal en `F6`.

### 4.2 Ecuaciones del Decodificador Visible

El decodificador toma únicamente las lecturas del `LuctPortSnapshot` y calcula la acción del agente mediante reglas deterministas en enteros. Dado que `luct_red_step` transfiere la masa emitida por `out_f6_c5` de ambos ojos hacia el puerto central `C5_IN` del nodo cerebro (conservando $\Delta = 0$) y que dentro de un mismo contenedor la válvula `C5` reparte simétricamente hacia `C3` y `C6`, el balance lateral neto combina los disparos de cada canal sensorial con el diferencial interno del integrador:

$$\text{giro\_neto} = \big((\text{int64\_t})\text{disparos\_ojo\_izq} - (\text{int64\_t})\text{disparos\_ojo\_der}\big) \times 27 + \big((\text{int64\_t})\text{c3} - (\text{int64\_t})\text{c6}\big)$$

La selección de `accion` sigue esta precedencia fija:

1. **Prioridad 1 — Amenaza o Choque Frontal (`ACCION_FRENAR_ESQUIVAR`)**: Si `f6 > 0`, ambos flujos laterales convergieron superando el techo `54` en `F6`; el agente frena y ejecuta maniobra evasiva frontal.
2. **Prioridad 2 — Desvío hacia la Derecha (`ACCION_GIRO_DER`)**: Si `f6 == 0` y `giro_neto > 0`, el estímulo proviene predominantemente del lado izquierdo; el agente gira en sentido opuesto hacia la derecha para alejarse del obstáculo.
3. **Prioridad 3 — Desvío hacia la Izquierda (`ACCION_GIRO_IZQ`)**: Si `f6 == 0` y `giro_neto < 0`, el estímulo proviene predominantemente del lado derecho; el agente gira hacia la izquierda.
4. **Prioridad 4 — Marcha Libre (`ACCION_AVANZAR`)**: Si `f6 == 0` y `giro_neto == 0`, no existe amenaza frontal ni desbalance lateral; el agente avanza en línea recta.

### 4.3 Memoria de Formas por Distancia de Hamming en `ADN20`

De forma complementaria al reflejo inmediato de giro y freno, la interfaz permite asociar etiquetas de patrones conocidos a la huella de 20 bits (`adn20`). Para comparar una huella entrante $A$ contra una huella almacenada $B$ sin métricas flotantes, se emplea la distancia de Hamming entera sobre los 20 bits inferiores mediante conteo de bits activos (`popcount`) de la operación `XOR`:

$$d_H(A, B) = \text{popcount}\big((A \oplus B) \mathbin{\&} \texttt{0xFFFFF}\big)$$

La coincidencia se acepta cuando $d_H(A, B) \le \text{tolerancia}$, con $\text{tolerancia} \in \{0, 1, 2\}$ seleccionable en la vista de usuario.

---

## 5. Simulación Autocontenida del Entorno (Sin Ayuda Externa)

Para garantizar que los resultados sean idénticos tanto en el navegador como en la ejecución pura en consola C99 sin motores externos, la escena de prueba se define como un **corredor discreto determinista** con cuatro situaciones de estímulo canónicas. No hay generación aleatoria no controlada ni físicas externas que introduzcan deriva.

### 5.1 Definición de los Cuatro Escenarios Canónicos de Estímulo

El sensor del agente traduce la geometría del obstáculo frente a él a un par de intensidades lógicas `(izq, der)` inyectadas mediante `luct_brain_write_input`:

| Escenario de Prueba | Entrada Lógica `(izq, der)` | Carga Inyectada en Motor ($\times 9$) | Respuesta Exacta con `Motor ON` (4 sub-ticks) | Respuesta Exacta con `Motor OFF` |
| :--- | :--- | :--- | :--- | :--- |
| **1. Pasillo Libre** | `(0, 0)` | `0` en ambos ojos | `f6 = 0`, `giro_neto = 0`, `REPOSO`, `AVANZAR` | `f6 = 0`, `giro_neto = 0`, `REPOSO`, `AVANZAR` |
| **2. Obstáculo Izquierdo** | `(6, 0)` | `54` en `Ojo_Izq`, `0` en `Ojo_Der` | `disparos_ojo_izq = 1`, `disparos_ojo_der = 0`, `f6 = 0`, `giro_neto = +27`, `INARMONICO`, `GIRO_DER` | Todo en `0`, `AVANZAR` (colisión) |
| **3. Obstáculo Derecho** | `(0, 6)` | `0` en `Ojo_Izq`, `54` en `Ojo_Der` | `disparos_ojo_izq = 0`, `disparos_ojo_der = 1`, `f6 = 0`, `giro_neto = -27`, `INARMONICO`, `GIRO_IZQ` | Todo en `0`, `AVANZAR` (colisión) |
| **4. Muro Frontal Simétrico** | `(6, 6)` | `54` en `Ojo_Izq`, `54` en `Ojo_Der` | `disparos_ojo_izq = 1`, `disparos_ojo_der = 1`, `f6 = 27 > 0`, `giro_neto = 0`, `ARMONICO`, `FRENAR_ESQUIVAR` | Todo en `0`, `AVANZAR` (colisión frontal) |

En una corrida de circuito cerrado (bucle de navegación de $T$ pasos), cada escenario coloca un obstáculo a una distancia discreta fija de pasos. Cuando el agente se encuentra en rango de detección, los sensores envían el par `(izq, der)` durante un paso. Si `motor_activo == true`, el decodificador ejecuta `FRENAR_ESQUIVAR`, `GIRO_DER` o `GIRO_IZQ` evitando la colisión; si `motor_activo == false`, el agente mantiene `ACCION_AVANZAR` sobre la celda ocupada y el contador `choques_con_off` se incrementa de forma determinista.

---

## 6. Diseño de la Interfaz Final y Telemetría a la Vista

La interfaz gráfica final se organiza en una única pantalla dividida en **dos columnas**, ocultando por completo las matrices de $12 \times 9$ bytes, los desplazamientos de memoria y el código C99 del usuario operativo.

### 6.1 Columna Izquierda: Entorno Simulado

La columna izquierda muestra el corredor bidimensional con el agente (escarabajo), los obstáculos activos y los dos conos sensoriales (`Ojo Izquierdo` y `Ojo Derecho`) iluminándose en el instante en que detectan un obstáculo. El usuario puede seleccionar cualquiera de los cuatro escenarios canónicos (Pasillo Libre, Obstáculo Izquierdo, Obstáculo Derecho, Muro Frontal) o iniciar una secuencia automática de recorrido continuo.

### 6.2 Columna Derecha: Panel de Telemetría en Vivo y Control Causal

La columna derecha concentra toda la observabilidad del sistema en cinco bloques verticales ordenados de arriba hacia abajo:

1. **Interruptor Causal (`MOTOR LUCT: ON / OFF`)**: Botón de conmutación inmediata. Al pasar a `OFF`, la interfaz muestra una franja de aviso indicando que los sensores siguen activos pero el núcleo `luct-c99` está desconectado, permitiendo observar el choque inmediato del agente contra los obstáculos.
2. **Medidores de Entrada**: Dos barras de nivel (`Estímulo Ojo Izquierdo` y `Estímulo Ojo Derecho`) que muestran tanto el valor lógico (`0..6`) como la carga escalada inyectada (`0..54`).
3. **Lecturas de Salida (`Snapshot`) y Semáforo**: Indicadores numéricos en vivo para `F6 (Disparo Frontal)`, `C3 (Flujo Izquierdo)`, `C6 (Flujo Derecho)`, `Disparos Ojo Izq / Ojo Der` y `ADN20` (formato hexadecimal de 5 dígitos), acompañados de la insignia de estado (`ARMONICO`, `INARMONICO` o `REPOSO`).
4. **Regla Activa del Decodificador**: Muestra de forma legible la evaluación del paso actual (por ejemplo, *"F6 = 27 > 0 → Regla 1 activa: FRENAR / ESQUIVAR"* o *"giro_neto = +27 → Regla 2 activa: GIRO DERECHA"*) para que la relación causa-efecto entre la lectura y el movimiento quede completamente transparente.
5. **Contadores de Sesión e Invariante**: Cuatro cifras acumuladas durante la corrida: `Pasos totales`, `Choques con Motor ON`, `Choques con Motor OFF` y `Δ de masa acumulado` (verificado en `0` en todo instante).

---

## 7. Protocolo de Auditoría Temporal y Criterios de Aceptación

Antes de la publicación definitiva del paquete, la interfaz incorpora un módulo de auditoría temporal destinado exclusivamente a verificar la paridad matemática entre la vista web y el ejecutable en C99. Este módulo se gobierna mediante una bandera booleana de configuración (`MODO_AUDITORIA_VISIBLE`), de modo que pueda desactivarse en una sola línea antes de liberar la versión pública sin descargas.

### 7.1 Contenido del Paquete de Auditoría Descargable

Cuando la bandera de auditoría está activa, el botón **Exportar Paquete de Auditoría** genera dos salidas verificables:

1. **Traza de Telemetría (`traza_luct_ports.json`)**: Registro secuencial paso a paso que contiene para cada `paso_actual`: estado del interruptor `motor_activo`, entradas `(izq, der)`, cargas inyectadas, valores exactos de `f6`, `c3`, `c6`, `disparos_ojo_izq`, `disparos_ojo_der`, `adn20`, `giro_neto`, `estado`, `accion`, `masa_total` y `delta_masa`.
2. **Programa de Prueba en C99 (`test_luct_ports.c`)**: Fuente mínimo autocontenido que enlaza `luct_ports.c` y `luct_automata.c` y compila sin advertencias bajo `-std=c99 -O3 -Wall -Wextra -Werror`.

### 7.2 Batería Obligatoria de Cinco Pruebas

La implementación final solo se considera conforme cuando supera las cinco pruebas deterministas siguientes con código de salida `0` y paridad exacta entre C99 y navegador:

| ID de Prueba | Condición de Entrada | Criterio de Aceptación Estricto (`PASS`) |
| :--- | :--- | :--- |
| **`T_PORT_SIN_TOCAR_MOTOR`** | Verificación de suma criptográfica SHA-256 de `luct_automata.c` y `luct_automata.h`, más 100 pasos con entradas mixtas | Checksums idénticos al núcleo congelado y `delta_masa == 0` en el 100 % de los pasos. |
| **`T_PORT_ASIMETRIA`** | Estímulo `(6, 0)` durante 1 paso con `motor_activo = true` | `disparos_ojo_izq == 1`, `disparos_ojo_der == 0`, `f6 == 0`, `giro_neto == 27`, `estado == ESTADO_INARMONICO` y `accion == ACCION_GIRO_DER`. |
| **`T_PORT_CHOQUE_FRONTAL`** | Estímulo `(6, 6)` durante 1 paso con `motor_activo = true` | `disparos_ojo_izq == 1`, `disparos_ojo_der == 1`, `f6 == 27`, `giro_neto == 0`, `estado == ESTADO_ARMONICO` y `accion == ACCION_FRENAR_ESQUIVAR`. |
| **`T_PORT_CAUSAL_OFF`** | Mismo estímulo `(6, 6)` con `motor_activo = false` | `f6 == 0`, `c3 == 0`, `c6 == 0`, `adn20 == 0`, `disparos_ojo_izq == 0`, `disparos_ojo_der == 0`, `accion == ACCION_AVANZAR` y registro de colisión en `choques_con_off`. |
| **`T_PORT_MEMORIA_ADN20`** | Comparación de `adn20` generado por `(6, 6)` frente a patrón guardado con tolerancia `0` y frente a patrón perturbado | Distancia de Hamming `0` ante entrada idéntica y distancia `> 0` detectable ante patrón distinto. |
