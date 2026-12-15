# Especificación Integrada LUCT: Percepción Táctil (Cuerno + Antenas + Patas), Detección de Refugios, Vuelo en Campo 15 y Consola Robótica

> **Regla de arquitectura:** Toda la lógica de control, sensores externos y telemetría descrita en este documento se acopla sobre el núcleo entero congelado en C99 (`luct_automata.h` y `luct_automata.c`, `1.188` celdas en `6.363 bytes` = `6,36 KB` de RAM, conservación exacta `Δ = 0`), manteniendo intacta la separación auditable entre núcleo determinista y capa de emulación/actuadores (HAL).

---

## 1. Arquitectura Sensorial: Separar la Vista del Tanteo Físico

La vista no debe usarse como parachoques frontal para chocar contra objetos; el sistema separa la lectura óptica a distancia del contacto físico a nivel de bit (`AND`), igual que un insecto extiende antenas y extremidades en la oscuridad:

### 1.1 Cuerno Táctil Delantero (Tipo Martillo — Sonda Frontal `AND`)
* **Función:** Operar como sonda física delantera por delante del chasis, sin importar su geometría estética, para detectar contacto antes de que el cuerpo impacte contra una muralla o alcance un centro/objetivo.
* **Lógica binaria (`O(1)`):**
  * `AND == 0`: Espacio frontal libre; el avance laminar continúa sin fricción.
  * `AND != 0`: Toque físico confirmado en `1` bit de contacto frontal antes de la colisión del cuerpo. Permite frenar o deslizar el rumbo sin depender exclusivamente de la saturación visual.

### 1.2 Dos Antenas Diferenciales (`Izq / Der` → `C3 / C6`)
* **Cambio respecto al estado actual:** Reemplazar la lectura de una sola antena conectada de forma simétrica a `C5_IN` por **dos antenas laterales independientes** (separación lateral aproximada de `~0,42 m` en la grilla `36 × 36`).
* **Conexión diferencial:**
  * **Antena Izquierda** inyecta presión hacia **`C3`**.
  * **Antena Derecha** inyecta presión hacia **`C6`**.
* **Guarda anti-saturación:** Las antenas deben operar con techo de carga acotado para corregir el rumbo y bordear esquinas o pasillos **sin disparar `F6 >= 54` (`FRENAR_ESQUIVAR`)**.

### 1.3 Sensibilidad Táctil en Patas (`I1..I3` / `D1..D3` — Tigmotaxis)
* **Retorno binario de flanco:** Acoplar el contacto superficial de las patas izquierdas (`I1..I3`) y derechas (`D1..D3`) mediante `AND != 0` para recorrer paredes internas y grietas casi a ciegas:
  * Roce en flanco izquierdo (`I1..I3`) → corrección suave hacia `C6` (despegue lateral sin retroceder).
  * Roce en flanco derecho (`D1..D3`) → corrección suave hacia `C3`.
* En conjunto con la sombra del suelo, el contacto táctil transforma los muros laterales de la cueva en **guías físicas** en lugar de bloqueos que expulsen al agente.

### 1.4 Separación de Canales en las Retinas Oculares (`5 × 3`)
* **Filas superiores (`u = 0, 1`):** Lectura de muros sólidos, dinteles y bordes altos para despejar el camino con anticipación (`C3` vs `C6` hacia columnas en `0`), evitando esperar al último instante para girar.
* **Fila inferior (`u = 2`):** Separar la sombra del suelo del bloqueo de muro sólido para que la oscuridad del piso actúe como guía (escototaxis) en lugar de disparar `FRENAR_ESQUIVAR`.

---

## 2. Detección Universal de Entradas y Refugios (Sin Plantillas Rígidas)

El agente no busca «una pirámide», «un círculo» ni «un cuadrado» por plantillas fijas; detecta **cualquier espacio transitable flanqueado y techado** mediante un invariante estructural independiente de escala y ángulo.

### 2.1 Invariante Estructural de `5` bits (`T H I D S`)
Sobre la unión de las retinas `V_L | V_R` (`5 × 3` celdas) más la lectura de sombra en piso:
* **`T` (Techo):** Bit `1` en la fila superior `u = 0` sobre la columna del vano (captura dintel plano `11111`, vértice triangular/pirámide `00100` o arco circular `01110`).
* **`H` (Hueco transitable):** Bit `1` cuando la columna del vano está libre (`0`) en `u = 1` y `u = 2`.
* **`I` (Flanco Izquierdo):** Bit `1` si existe cierre sólido a la izquierda del vano en `u = 1` o `u = 2`.
* **`D` (Flanco Derecho):** Bit `1` si existe cierre sólido a la derecha del vano en `u = 1` o `u = 2`.
* **`S` (Sombra en piso):** Bit `1` cuando la fila inferior `u = 2` detecta oscuridad proyectada dentro de la columna hueca.
* **Resultado:** `THIDS = 11111` confirma refugio cerrado; `10110/10111` es muro macizo (`H = 0`); `01001` es sombra abierta sin estructura (`T = I = D = 0`).

### 2.2 Acercamiento Diagonal y Filtro Anti-Esquina Sombreada
Cuando el escarabajo está saciado (`hambre_gate = 0`, `sed_gate = 0`) y bajo luz directa:
1. **Orientación previa desde diagonales:** Si aún no completa `11111`, usa el contraste oscuro en `u = 2` entre `V_L` y `V_R` (inyectando en `C3 / C6`) para enderezar el rumbo hacia la zona de sombra.
2. **Filtro obligatorio de cueva real:** Para no confundir una esquina sombreada abierta (`1` pared + sombra sin techo) con un refugio, exige **`T = 1` en `u = 0`** sobre la columna oscura:
   * `cueva_enganche = T & H & S & (I | D)`
   * Si `T = 0`, descarta la zona como esquina o sombra expuesta aunque exista pared lateral y oscuridad en el piso.
3. **Aproximación por disparidad `V_L` vs `V_R`:** Mientras `cueva_enganche` esté activo en diagonal, utiliza el desfase de columnas entre ambos ojos para esquivar el flanco más cercano mientras centra el vano oscuro hasta completar `THIDS = 11111`.

### 2.3 Cierre de Umbral (`< 0,60 m`) y Reposo Real
* Al quedar a menos de `~0,60 m` de la boca, el techo sale por arriba de `u = 0` (`T` pasa a `0`) o un pilar sale del borde lateral.
* Como `cueva_enganche` ya fue validado antes de entrar al umbral, se activa el **sostén de entrada por escototaxis + tigmotaxis**: mantiene el avance recto guiado por la oscuridad centrada en `u = 2` (`H = 1, S = 1`) y las correcciones táctiles de antenas/patas, **suprimiendo la evasión de muro contra los pilares laterales**.
* El reposo (`0,00 m/s`) se confirma **únicamente** cuando el sensor dorsal registra cobertura superior real bajo techo (nunca sobre la sombra proyectada exterior).

---

## 3. Memoria Direccional de Retorno (Anillo Modular `mod 12`, `Δ = 0`)

Para evitar que el agente dependa del azar o dé vueltas inútiles tras bajar de comer de espaldas al refugio, se incorpora un **integrador de camino sin coordenadas `X, Z` globales**:
* **Estructura:** Un anillo discreto de `12` sectores (alineado con las `12` filas del contenedor LUCT), donde el opuesto a `180°` del sector `k` es `(k + 6) mod 12`.
* **Operación conservativa (`Δ = 0`):**
  1. Al salir de una cueva o registrarla como refugio válido, el acumulador del anillo se fija en `0`.
  2. En cada pulso de avance mirando hacia el sector `k`, se transfiere `1` unidad desde `(k + 6) mod 12` hacia `k` manteniendo la masa total constante.
  3. Al quedar saciado (`hambre_gate = 0`, `sed_gate = 0`) y expuesto a luz, la diferencia entre la mitad izquierda y la mitad derecha del anillo respecto al vector de retorno sesga directamente `C3 / C6`, orientando al escarabajo de vuelta hacia la vecindad de la cueva donde `THIDS` y los sensores táctiles toman el relevo.

---

## 4. Vuelo Natural, Balanceo Lateral y Velocidad Gradual en Campo `15`

### 4.1 Equilibrio Vertical Dinámico (Sin Sumas Fijas en `Y`)
* **Gravedad como gradiente continuo:** Se modela como presión geométrica constante hacia `-Y` (`~53/54`), actuando como límite inferior continuo sin requerir un muro físico debajo.
* **Sustentación y holgura en Campo `15`:** El diferencial de flujo sobre `Fila 6` frente a las filas inferiores (`ΔV = V_abajo - V_arriba`) y el intercambio conservativo `54 + 54 = 108` (`rollSwap`) entre `elitro_izq` y `elitro_der` equilibran el ascenso, flotación y descenso dentro de las `15` ranuras del **Campo `15`** (`8² - 7² = 15`).
* **Migración pendiente al núcleo:** Trasladar este equilibrador desde el puente externo TypeScript hacia contenedores `12 × 9 = 108` ejecutados dentro de `luct_contenedor_step()` en C99.

### 4.2 Giro en Vuelo por Alabeo (*Roll / Bank*)
* Al despegar (patas sin apoyo en tierra), se desacopla la rotación plana rígida propia del suelo.
* El diferencial lateral entre `C3` y `C6` (`elitro_izq` vs `elitro_der`) genera un **ángulo de alabeo (*roll*)** proporcional al desequilibrio: el cuerpo se ladea hacia el interior de la curva, derivando el cambio de rumbo (*yaw*) de forma aerodinámica y volviendo a `0°` cuando `C3 ≈ C6`, con cabeceo (*pitch*) suave acoplado al gradiente vertical.

### 4.3 Velocidad Gradual Bit a Bit (Regulador de Pulso en Campo `15`)
* En lugar de mantener velocidades fijas forzadas (como `1,18 m/s` con camino libre), la velocidad se regula como **frecuencia de pulso discreto** dentro de los `15` escalones del Campo `15`:
  * **Techo energético:** Definido por `Estómago` (`Estómago + Reserva = 108`, `Δ = 0`) y la necesidad activa (`hambre_gate`, `sed_gate`).
  * **Modulación por tensión de profundidad (`1/4 ↔ 3/4`):** El solape binocular en el centro triangular (`V_L & V_R`) crece de `1/4` (primer enganche) a `3/4` (cercanía inmediata). Esa tensión frena gradualmente el ritmo de pulsos (`15 → 10 → 5 → 1`) y, al caer el cruce `C = (V_L | V_R) & N` a `u = 2` sobre el objetivo, reduce el avance horizontal a `0,00..0,25 m/s` para aterrizar encima sin pasarse de largo.

---

## 5. Interfaz como Consola de Control Robótico (Pantalla Única)

Para demostrar la portabilidad directa hacia robótica física e industrial, el simulador se organiza en **tres paneles simultáneos visibles en todo momento**:

1. **Panel Izquierdo — Mapa Cerebral y Trazado a Servomotores (en vivo):**
   * Vista permanente del Mapa Dorsal (`V_L`, `V_R`, `N`, Cerebro `12 × 9`, Estómago, `6` Patas `I1..I3 / D1..D3`, `2` Antenas, Cuerno frontal y `2` Élitros).
   * **Pulso viajero interactivo:** Al activarse un nodo o al seleccionar un punto del cerebro (por ejemplo `(F6, C5)`, `C3` o `C6`), se ilumina el recorrido de la señal hasta el actuador destino mostrando su comando equivalente para servo físico en **PWM (`1000–2000 µs`, neutro `1500 µs`)**.
   * Interruptores de corte causal en vivo (`MOTOR ON/OFF`, silencio de pata o bloqueo de `C3/C6`).
2. **Panel Derecho — Arena 3D de Pruebas (HAL / Entorno):**
   * Escena 3D en tiempo real con obstáculos, comida/agua reubicables manualmente, cueva bajo losa aérea, cueva triangular abierta, luz móvil y ráfagas de viento.
3. **Franja Inferior — Telemetría Completa y Ficha de Hardware:**
   * **Fisiología y balance:** `Estómago`, `Reserva`, `Estómago + Reserva = 108 (Δ = 0)`, `hambre_gate`, `sed_gate` y estado del anillo `mod 12`.
   * **Puertos sinápticos:** Matrices `5 × 3` (`V_L`, `V_R`, `N`), bits de contacto (`Cuerno AND`, `Antena L/R`, `Patas`), palabra `THIDS`, firma `ADN20`, `C3 / C6` y `F6_C5_OUT`.
   * **Especificaciones del controlador:**
     * **Memoria RAM total (C99 puro):** `6.363 bytes` (`6,36 KB`) para `11 × (12 × 9) = 1.188` celdas enteras, **`0` bytes de VRAM**, sin `malloc`/`free`, sin coma flotante y `0` saltos condicionales en ruta crítica.
     * **Procesadores compatibles (sin MMU ni GPU):** **RP2040, ESP32, ARM Cortex-M0+/M4 (`48 MHz`, `< 1 %` de CPU)**, **RISC-V embebido** (DMA/XIP) y compilación nativa en **CPU x86/ARM (`gcc -O3`, 1 hilo: `184.293 pasos/s` = `9.215×` tiempo real a `20 Hz`)**, con margen de cómputo para escalar hasta `1.000 Hz` (`1 ms`) en salidas PWM de servos.
     * **Transparencia:** Especificación explícita de qué corre en el núcleo C99 congelado y qué pertenece al adaptador externo de visualización y sensores simulados.
