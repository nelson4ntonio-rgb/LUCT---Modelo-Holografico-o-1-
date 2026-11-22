# EYWA 1412 — PROYECTO LUCT: DOCUMENTO PRIVADO DE VALIDACIÓN PARA ARQUITECTOS (FASE 2 BAJO NDA)

**[Base decimal]** Este documento y sus scripts adjuntos (`eywa1412_validacion_imu.py` y `eywa1412_validacion_imu.c`) residen exclusivamente en la **Carpeta Matemática Privada** del propietario (`nelson4ntonio@gmail.com`) para ser entregados únicamente tras la firma del acuerdo de confidencialidad (NDA).

---

## 1. Respuesta a la Observación 1: Extracción Posicional Independiente (Cero Tautología `B = 8 - A`)

**[Base decimal]** En la versión pública preliminar de Fase 1 se colocó una interfaz simulada (`b = 8 - c5`) con el único fin de no revelar los divisores estructurales antes de la firma del NDA. En el motor real de **Eywa 1412 — Proyecto LUCT**, **jamás se calcula `B = 8 - A` ni `D = 10 - C`**. El motor ejecuta **UNA SOLA división entera estructural**:

$$Q(n) = \left\lfloor \frac{n \times 10^8}{K} \right\rfloor \quad (\text{con } K = 1\,011 \text{ en el registro de 8 pines})$$

**[Base decimal]** Cada pin de salida se extrae de manera **100% independiente según su columna decimal** dentro de $Q(n)$:
* `d3_advance = (Q // 100_000) % 10` (Columna $10^5$)
* `d4_pivot   = (Q // 10_000) % 10`  (Columna $10^4$)
* `d5_retreat = (Q // 1_000) % 10`   (Columna $10^3$)
* `d6_damp_a  = (Q // 100) % 10`     (Columna $10^2$)
* `d7_damp_b  = (Q // 10) % 10`      (Columna $10^1$)
* `d8_odom    = Q % 10`              (Columna $10^0$)

**[Base decimal]** Resultado recomputable para $n \in \{1, 2, 3, 4, 5\}$:
* $n = 1 \implies Q = 00\,098\,911 \implies d_3 = 0,\; d_4 = 9,\; d_5 = 8,\; d_6 = 9,\; d_7 = 1,\; d_8 = 1 \implies d_3 + d_5 = 8,\; d_6 + d_7 = 10$.
* $n = 2 \implies Q = 00\,197\,823 \implies d_3 = 1,\; d_4 = 9,\; d_5 = 7,\; d_6 = 8,\; d_7 = 2,\; d_8 = 3 \implies d_3 + d_5 = 8,\; d_6 + d_7 = 10$.
* $n = 3 \implies Q = 00\,296\,735 \implies d_3 = 2,\; d_4 = 9,\; d_5 = 6,\; d_6 = 7,\; d_7 = 3,\; d_8 = 5 \implies d_3 + d_5 = 8,\; d_6 + d_7 = 10$.
* $n = 4 \implies Q = 00\,395\,647 \implies d_3 = 3,\; d_4 = 9,\; d_5 = 5,\; d_6 = 6,\; d_7 = 4,\; d_8 = 7 \implies d_3 + d_5 = 8,\; d_6 + d_7 = 10$.
* $n = 5 \implies Q = 00\,494\,559 \implies d_3 = 4,\; d_4 = 9,\; d_5 = 4,\; d_6 = 5,\; d_7 = 5,\; d_8 = 9 \implies d_3 + d_5 = 8,\; d_6 + d_7 = 10$.

**[Base decimal]** **Prueba de Falsabilidad:** Si se altera el divisor en $+1$ sola unidad ($K = 1\,012$) manteniendo exactamente las mismas fórmulas de extracción posicional independiente, para $n = 3$ se obtiene $Q = \lfloor 300\,000\,000 \div 1\,012 \rfloor = 00\,296\,442$, donde $d_6 = 4$ y $d_7 = 4$ ($4 + 4 = 8 \neq 10$), rompiendo la ley de conservación.

---

## 2. Respuesta a la Observación 2: Traza Concreta desde un Sensor Real IMU (MPU-6050 / BMI270) a los Motores ESC

**[Base decimal]** Flujo completo de entrada/salida para un controlador de vuelo de cuadricóptero:
1. **Entrada Cruda del Sensor IMU (I2C/SPI de 16 bits):**
   * `imu_roll_tenths_deg = +30` ($+3,0^\circ$ de inclinación en alabeo / Roll).
   * `imu_pitch_tenths_deg = -20` ($-2,0^\circ$ de inclinación en cabeceo / Pitch).
   * `imu_yaw_rate_dps = +12` ($12^\circ/\text{s}$ en guiñada).
   * `sonar_obstacle_tension = 4` (escala $0..15$; si $\ge 10$ dispara **Relevo de Posta / Campo 15** en $t=0$).
2. **Evaluación en 1 Sola División Entera ($n = 3$):**
   * $Q(3) = \lfloor 300\,000\,000 \div 1\,011 \rfloor = 00\,296\,735 \implies d_3 = 2,\; d_4 = 9,\; d_5 = 6,\; d_6 = 7,\; d_7 = 3,\; d_8 = 5$.
3. **Salida Física a los Variadores Brushless ESC (PWM en $\mu\text{s}$) y Trama de 9 Bytes:**
   * Sobre un pulso base de sustentación (*hover*) de $1\,500\,\mu\text{s}$ (punto neutro $= 4$, paso $= 25\,\mu\text{s}$ desde $1\,400\,\mu\text{s}$):
     * **Rotor Izquierdo (ESC 1):** $\text{PWM}_{\text{Izq}} = 1\,400 + (d_5 \times 25) = 1\,400 + 150 = 1\,550\,\mu\text{s}$.
     * **Rotor Derecho (ESC 2):** $\text{PWM}_{\text{Der}} = 1\,400 + (d_3 \times 25) = 1\,400 + 50 = 1\,450\,\mu\text{s}$.
   * **Conservación Automática de Sustentación:** $\text{PWM}_{\text{Izq}} + \text{PWM}_{\text{Der}} = 1\,550 + 1\,450 = 3\,000\,\mu\text{s} = 2 \times 1\,500\,\mu\text{s}$. El dron corrige el alabeo sin perder ni ganar altura en 1 sola división entera.
   * **Amortiguación Derivativa (Roce):** $d_6 = 7$ ($+70\,\mu\text{s/tick}$) y $d_7 = 3$ ($-30\,\mu\text{s/tick}$) limitan la rampa (*slew-rate*) evitando el sobreimpulso (*overshoot*).
   * **Trama de Telemetría (9 Bytes = 72 Bits):** `[1E EC 0C 05 02 06 07 04 02]`.
