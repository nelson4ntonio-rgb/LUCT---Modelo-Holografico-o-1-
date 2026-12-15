# Especificación Técnica: Desplazamiento por Pulso de Bit, Ritmo Cardíaco Discreto y Comparación de Tamaño (LUCT)

**Objetivo:** Reemplazar la velocidad continua constante (que fuerza al agente a avanzar mientras evalúa muros y lo hace chocar) por un sistema discreto donde **el bit de energía desplazado genera el paso**, regulado por un **ritmo cardíaco (marcapasos)**, **límites físicos del cuerpo** y **comparación binaria de tamaño (`AND == 0`)** sin medir distancias en coma flotante.

---

## 1. Principio Central: El Bit Desplaza al Objeto (Cero Velocidad Constante)

En el núcleo LUCT, un cuerpo no se traslada porque un bucle fije una velocidad continua `v = Δx / Δt`, sino por **conmutación posicional discreta** habilitada únicamente cuando coinciden tres condiciones:

1. **Hay necesidad activa (`necesidad == 1`):** hambre (`hambre_gate == 1`), sed (`sed_gate == 1`) o exposición a luz directa buscando refugio cuando está saciado. Si no hay necesidad, el pulso de avance vale `0` (`0x00`).
2. **El camino frontal está libre (`flow_mask == 0xFF`):** si al comparar su plantilla corporal contra la grilla frontal hay superposición (`AND != 0`), **`flow_mask` cae a `0x00`**. El avance lineal se detiene en ese instante para permitir que solo giren la cabeza, las antenas o el rumbo (`C3` vs `C6`) hasta despejar el frente.
3. **Hay energía disponible en `Estómago`:** cada paso efectivo de extremidad o aleteo transfiere **1 unidad** desde `Estómago` hacia `Reserva`, manteniendo la conservación cerrada **`Estómago + Reserva = 108` (`Δ = 0`)**. El entorno actúa como sumidero de disipación del trabajo útil: al vaciar `Estómago`, el propio movimiento reabre la necesidad metabólica sin relojes artificiales.

---

## 2. Comparación de Tamaño Sin Medir (`M_cuerpo & M_hueco`)

En el recinto discreto (`18 × 18` celdas de `0,60 m` o `36 × 36` celdas de `0,30 m`), el chasis del escarabajo (`0,68 m × 0,34 m`) se compara directamente contra la retina `5 × 3` sin trigonometría ni cálculo de distancias continuas:

* **Separación de canales en la retina `5 × 3`:**
  * Filas `u = 0, 1` (superior y media): lectura de obstáculos sólidos, muros y bordes altos.
  * Fila `u = 2` (inferior): lectura de sombra en suelo para guía hacia refugios (escototaxis) sin disparar freno de muro.
* **Máscara propia del cuerpo (`M_cuerpo`):** define el ancho y alto mínimos libres en las columnas centrales de `u = 0, 1` necesarios para que quepa el chasis.
* **Regla de entrada en `O(1)`:**
  * **`(M_cuerpo & M_hueco) == 0`** (con flancos ocupados a izquierda/derecha y cierre o sombra protectora arriba): **el cuerpo cabe**, suprime `FRENAR_ESQUIVAR` (`F6 >= 54`) y habilita el pulso de avance hacia la columna libre.
  * **`(M_cuerpo & M_hueco) != 0`**: el hueco es más angosto que el chasis o está bloqueado; **`flow_mask` pasa a `0x00`** (frena el avance lineal) y desvía el pulso únicamente hacia `C3 / C6` para rotar en el sitio hasta encontrar un canal libre (`AND == 0`).

---

## 3. Ritmo Cardíaco Discreto (Marcapasos) y Velocidad Variable

La velocidad variable emerge de **cuántos latidos por ventana habilitan un paso discreto**, sincronizado con la cinta temporal `t_mod7` (`0..6`):

* **Ancla obligatoria (`t_mod7 == 0`):** fase `0` equivale a `move_mask = 0x00` (pausa de reposo/respiro obligatoria en cada ciclo de `7` ticks; ningún cuerpo sostiene esfuerzo continuo sin instante neutro).
* **Fases activas (`t_mod7 ∈ {1..6}`):** habilitan la emisión según la marcha cardíaca actual:

| Nivel de necesidad / estado | Marcha cardíaca | Frecuencia de pulso activo | Gasto (`Estómago → Reserva`) |
| :--- | :--- | :--- | :--- |
| **Reposo bajo sombra** (`necesidad == 0`) | **0 — Reposo** | `0` pulsos de paso (`flow_mask = 0x00`) | `0` unidades por desplazamiento |
| **Exploración tranquila** (saciado buscando sombra) | **1 — Paso lento** | `1` pulso cada `4` fases activas | `1` unidad por paso efectivo |
| **Búsqueda de comida / agua** (`hambre_gate == 1` o `sed_gate == 1`) | **2 — Trote** | `1` pulso cada `2` fases activas (`3` por ciclo) | `1` unidad por paso efectivo |
| **Urgencia crítica / Vuelo activo** | **3 — Máximo (`Campo 15`)** | Pulsos en todas las fases `{1..6}` escalados en `1..15` | `1` unidad por paso / escalón de empuje |

---

## 4. Límites Físicos del Cuerpo (Vuelo y Fatiga)

Para evitar aceleraciones descontroladas o bloqueos artificiales, los topes emergen de la propia estructura del contenedor:

1. **Tope de vuelo en `Campo 15` (`8² - 7² = 15` escalones):**
   * Los dos élitros (`54 + 54 = 108` bytes, con intercambio conservativo `rollSwap`) mantienen su punto de flotación neutra en `54` (`piso(36 × 3 / 2)`).
   * La potencia de ascenso y corrección ante ráfagas queda acotada estrictamente a las **`15` ranuras del Campo 15** (`0` = posado/planeo neutro, `15` = empuje máximo). No puede superar `15` sin saturar la holgura de descompresión.
2. **Recorte automático por fatiga metabólica (`Estómago + Reserva = 108`):**
   * Con `Estómago` alto (`> 48`), el cuerpo puede sostener hasta **Marcha 3 (`Campo 15`)**.
   * Al caer `Estómago <= 48` (umbral de hambre) o acercarse a la reserva mínima, el cuerpo recorta el techo de frecuencia cardíaca (baja de Marcha 3 → Marcha 2 o Marcha 1) para evitar vaciarse por completo antes de alcanzar alimento.
   * Si `Estómago == 0`, `necesidad` de movimiento queda sin combustible (`0` pulsos, parada total en `0,00 m/s`).
3. **Bloqueo de traslación al girar (`flow_mask = 0x00`):**
   * Cuando los ojos (`u = 0, 1`) o el contacto frontal (`AND != 0`) detectan muro de frente, **el pulso de avance lineal se anula por completo** mientras `C3 / C6` ejecuta el giro. El escarabajo nunca avanza mientras mira de lado a lado frente a una pared.

---

## 5. Lista de Control Rápida para Aplicar en el Código

1. **Desacoplar el avance del bucle continuo:** mover al escarabajo únicamente en los ticks donde `marcapasos_pulso == 1` y `flow_mask == 0xFF`.
2. **Pausa obligatoria al pensar/girar frente a muro:** si `(M_cuerpo & M_frente) != 0` o `F6 >= 54` por muro frontal, fijar avance lineal a `0` y permitir solo rotación diferencial `C3 / C6`.
3. **Acoplar gasto real al paso:** descontar `1` unidad de `Estómago` hacia `Reserva` (`Δ = 0`) por cada paso discreto ejecutado, en lugar de usar solo un temporizador fijo.
4. **Conectar la marcha de vuelo al `Campo 15`:** mapear la cadencia de aleteo y el alabeo lateral (`C3` vs `C6`) dentro de los `15` escalones discretos con retorno suave a flotación neutra `54`.
5. **Validar conservación (`Δ = 0`):** verificar que en toda la simulación `Estómago + Reserva == 108` y que bajo `MOTOR OFF` o `Estómago == 0` el desplazamiento sea exactamente `0,00 m/s`.
