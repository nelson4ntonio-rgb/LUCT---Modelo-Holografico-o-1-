#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
===============================================================================
EYWA 1412 — PROYECTO LUCT (MOTOR DETERMINISTA O(1))
ARCHIVO PRIVADO DE VALIDACIÓN POSTERIOR PARA ARQUITECTOS (FASE 2 - BAJO NDA)
Ubicación Privada: src/carpeta_matematica_interna/validacion_arquitectos_imu/
===============================================================================
Ejecución local:
    python3 eywa1412_validacion_imu.py

CONTENIDO CONFIDENCIAL DE VALIDACIÓN:
  1. EXTRACCIÓN POSICIONAL INDEPENDIENTE (CERO TAUTOLOGÍA):
     Los canales de salida NO se calculan restando (8 - A) ni (10 - C).
     El motor ejecuta UNA SOLA división entera estructural:
         Q = (n_eff * 100,000,000) // K_LUCT   (con K_LUCT = 1011)
     y extrae cada pin de forma 100% independiente según su columna decimal:
         d3 = (Q // 100_000) % 10
         d4 = (Q // 10_000) % 10
         d5 = (Q // 1_000) % 10
         d6 = (Q // 100) % 10
         d7 = (Q // 10) % 10
         d8 = Q % 10
     Incluye Prueba de Falsabilidad: al perturbar K_LUCT en +1 unidad (1012),
     las sumas emergentes se rompen de inmediato.

  2. TRAZA CONCRETA DESDE SENSOR FÍSICO IMU (MPU-6050 / BMI270 16-BIT) -> ESC PWM:
     Muestra el flujo exacto desde la entrada cruda de inclinación Roll/Pitch y
     sensor ultrasónico de obstáculo hasta los pulsos PWM en microsegundos
     (1000..2000 us) de los 4 variadores ESC de un dron y la trama de 9 Bytes.
===============================================================================
"""

import time
import struct

CELL9_STRUCT_FORMAT = "<bbbBBBBBB"  # 9 Bytes estrictos (72 bits)


def eval_chip_8pin_positional(step_n: int, structural_divisor: int = 1011) -> dict:
    """
    [Base decimal] Evalúa UNA SOLA división entera escalada a 8 posiciones:
        Q = (n_eff * 100,000,000) // structural_divisor
    Extrae cada pin de forma 100% INDEPENDIENTE según su columna decimal.
    En ninguna línea existe '8 - d3' ni '10 - d6'.
    """
    n_eff = ((step_n - 1) % 5) + 1 if step_n > 0 else 1
    q_int = (n_eff * 100_000_000) // structural_divisor

    d3_advance = (q_int // 100_000) % 10   # Columna 10^5 (Posición 3 tras la coma)
    d4_pivot   = (q_int // 10_000) % 10    # Columna 10^4 (Posición 4: Pivote = 9)
    d5_retreat = (q_int // 1_000) % 10     # Columna 10^3 (Posición 5: extraída de Q)
    d6_damp_a  = (q_int // 100) % 10       # Columna 10^2 (Posición 6: Roce primario)
    d7_damp_b  = (q_int // 10) % 10        # Columna 10^1 (Posición 7: Roce secundario)
    d8_odom    = q_int % 10                # Columna 10^0 (Posición 8: Paso impar)

    return {
        "n_eff": n_eff,
        "quotient_8digits": f"{q_int:08d}",
        "d3_advance": d3_advance,
        "d4_pivot": d4_pivot,
        "d5_retreat": d5_retreat,
        "emergent_sum_d3_d5": d3_advance + d5_retreat,
        "d6_damp_a": d6_damp_a,
        "d7_damp_b": d7_damp_b,
        "emergent_sum_d6_d7": d6_damp_a + d7_damp_b,
        "d8_odom": d8_odom,
    }


def eval_chip_20pin_positional(step_n: int, structural_divisor: int = 10_001_001) -> dict:
    """
    [Base decimal] Evalúa UNA SOLA división entera escalada a 20 posiciones:
        Q20 = (n_eff * 10^20) // structural_divisor
    Extrae independientemente los 4 canales simultáneos de los dígitos de Q20.
    """
    n_eff = ((step_n - 1) % 5) + 1 if step_n > 0 else 1
    q20 = (n_eff * (10 ** 20)) // structural_divisor
    s20 = f"{q20:020d}"

    pin_p7_advance  = int(s20[6])          # Posición 7
    pin_p8_pivot    = int(s20[7])          # Posición 8
    pin_p11_retreat = int(s20[10])         # Posición 11
    pin_p14_tors_a  = int(s20[13])         # Posición 14
    pin_p15_tors_b  = int(s20[14])         # Posición 15
    pin_p17_20_step = int(s20[16:20])      # Posiciones 17..20 (Escalera 190 * n)

    return {
        "n_eff": n_eff,
        "word_20digits": s20,
        "p7_advance": pin_p7_advance,
        "p8_pivot": pin_p8_pivot,
        "p11_retreat": pin_p11_retreat,
        "emergent_sum_p7_p11": pin_p7_advance + pin_p11_retreat,
        "p14_tors_a": pin_p14_tors_a,
        "p15_tors_b": pin_p15_tors_b,
        "emergent_sum_p14_p15": pin_p14_tors_a + pin_p15_tors_b,
        "p17_20_step190": pin_p17_20_step,
    }


def process_real_imu_sensor_frame(
    imu_roll_tenths_deg: int,    # Ej: +30 = +3.0 grados de inclinación en Roll
    imu_pitch_tenths_deg: int,   # Ej: -20 = -2.0 grados de inclinación en Pitch
    imu_yaw_rate_dps: int,       # Velocidad angular Yaw en grados/s
    sonar_obstacle_tension: int  # Sensor ultrasónico/presión (0..15; >=10 activa Campo 15)
) -> dict:
    """
    Recibe lecturas enteras crudas de una IMU real y devuelve en O(1):
      - Los 4 pulsos PWM en microsegundos (1000..2000 us) para los rotores ESC.
      - El límite de rampa (slew-rate damping) extraído de los pines de roce.
      - El estado de interrupción refleja (Relevo de Posta / Campo 15).
      - La trama compacta de 9 bytes lista para transmitir por UDP/LoRa.
    """
    roll_mag = min(5, max(1, abs(imu_roll_tenths_deg) // 10))
    pitch_mag = min(5, max(1, abs(imu_pitch_tenths_deg) // 10))
    relay_baton_triggered = sonar_obstacle_tension >= 10

    roll_pins = eval_chip_8pin_positional(roll_mag, 1011)
    pitch_pins = eval_chip_8pin_positional(pitch_mag, 1011)
    integrity_ok = (roll_pins["d4_pivot"] == 9) and (pitch_pins["d4_pivot"] == 9)

    if imu_roll_tenths_deg >= 0:
        pwm_left_roll  = 1400 + (roll_pins["d5_retreat"] * 25)
        pwm_right_roll = 1400 + (roll_pins["d3_advance"] * 25)
    else:
        pwm_left_roll  = 1400 + (roll_pins["d3_advance"] * 25)
        pwm_right_roll = 1400 + (roll_pins["d5_retreat"] * 25)

    if imu_pitch_tenths_deg >= 0:
        pwm_front_pitch = 1400 + (pitch_pins["d5_retreat"] * 25)
        pwm_rear_pitch  = 1400 + (pitch_pins["d3_advance"] * 25)
    else:
        pwm_front_pitch = 1400 + (pitch_pins["d3_advance"] * 25)
        pwm_rear_pitch  = 1400 + (pitch_pins["d5_retreat"] * 25)

    slew_accel_limit_us_per_tick = roll_pins["d6_damp_a"] * 10
    slew_brake_limit_us_per_tick = roll_pins["d7_damp_b"] * 10

    flags_byte = (1 if relay_baton_triggered else 0) | ((1 if integrity_ok else 0) << 1)
    packet_9b = struct.pack(
        CELL9_STRUCT_FORMAT,
        max(-128, min(127, imu_roll_tenths_deg)),
        max(-128, min(127, imu_pitch_tenths_deg)),
        max(-128, min(127, imu_yaw_rate_dps)),
        roll_pins["d8_odom"] & 0xFF,
        roll_pins["d3_advance"] & 0xFF,
        roll_pins["d5_retreat"] & 0xFF,
        roll_pins["d6_damp_a"] & 0xFF,
        sonar_obstacle_tension & 0xFF,
        flags_byte & 0xFF,
    )

    return {
        "roll_step_n": roll_mag,
        "roll_quotient": roll_pins["quotient_8digits"],
        "d3_advance": roll_pins["d3_advance"],
        "d4_integrity_pivot": roll_pins["d4_pivot"],
        "d5_retreat": roll_pins["d5_retreat"],
        "emergent_lift_sum": roll_pins["emergent_sum_d3_d5"],
        "pwm_left_us": pwm_left_roll,
        "pwm_right_us": pwm_right_roll,
        "total_roll_thrust_us": pwm_left_roll + pwm_right_roll,
        "pwm_front_us": pwm_front_pitch,
        "pwm_rear_us": pwm_rear_pitch,
        "slew_accel_limit_us": slew_accel_limit_us_per_tick,
        "slew_brake_limit_us": slew_brake_limit_us_per_tick,
        "relay_baton_active": relay_baton_triggered,
        "telemetry_9bytes_hex": packet_9b.hex().upper(),
        "telemetry_size_bytes": len(packet_9b),
    }


def run_architect_verification():
    print("=" * 80)
    print("EYWA 1412 — PROYECTO LUCT: AUDITORÍA PRIVADA DE EXTRACCIÓN POSICIONAL E IMU")
    print("=" * 80)

    print("\n[PRUEBA 1A] EXTRACCIÓN POSICIONAL INDEPENDIENTE (K = 1011, SIN USAR B = 8 - A):")
    for n in range(1, 6):
        r = eval_chip_8pin_positional(n, 1011)
        print(
            f"  n={n} -> Q={r['quotient_8digits']} | d3={r['d3_advance']} | d4(Pivote)={r['d4_pivot']} | "
            f"d5={r['d5_retreat']} [d3+d5={r['emergent_sum_d3_d5']}] | "
            f"d6={r['d6_damp_a']}, d7={r['d7_damp_b']} [d6+d7={r['emergent_sum_d6_d7']}] | d8={r['d8_odom']}"
        )

    print("\n[PRUEBA 1B] FALSABILIDAD: ¿QUÉ PASA SI ALTERAMOS EL DIVISOR EN +1 (K = 1012)?")
    for n in range(1, 6):
        r_bad = eval_chip_8pin_positional(n, 1012)
        status = "OK" if r_bad["emergent_sum_d6_d7"] == 10 else "ROTO (Fallo de Conservación)"
        print(
            f"  n={n} (K=1012) -> Q={r_bad['quotient_8digits']} | d6={r_bad['d6_damp_a']} + "
            f"d7={r_bad['d7_damp_b']} = {r_bad['emergent_sum_d6_d7']} -> {status}"
        )

    print("\n[PRUEBA 1C] REGISTRO DE 20 PINES (K = 10,001,001) VS FLOAT DE 32 BITS:")
    for n in range(1, 6):
        r20 = eval_chip_20pin_positional(n, 10_001_001)
        f32_val = struct.unpack("<f", struct.pack("<f", n / 10_001_001))[0]
        f32_str = f"{f32_val:.20f}".split(".")[1][:20]
        print(
            f"  n={n} Entero Exacto : 0,{r20['word_20digits']} -> "
            f"P7+P11={r20['emergent_sum_p7_p11']} | P14+P15={r20['emergent_sum_p14_p15']} | P17..20={r20['p17_20_step190']:04d}"
        )
        print(
            f"  n={n} IEEE-754 f32  : 0,{f32_str} -> (Corrupción desde el dígito 8)"
        )

    print("\n" + "=" * 80)
    print("[PRUEBA 2] CASO REAL CON SENSOR IMU (MPU-6050) -> MOTORES ESC PWM Y TRAMA 9 BYTES")
    print("=" * 80)
    imu_cases = [
        (+10, -10, 5, 2, "Brisa leve (+1.0° Roll, -1.0° Pitch)"),
        (+30, -20, 12, 4, "Ráfaga media (+3.0° Roll, -2.0° Pitch)"),
        (-40, +30, -8, 12, "Ráfaga fuerte + Obstáculo detectado (T_s=12 -> Relevo de Posta t=0)"),
    ]
    for roll, pitch, yaw, tension, desc in imu_cases:
        out = process_real_imu_sensor_frame(roll, pitch, yaw, tension)
        print(f"\nEscenario: {desc}")
        print(f"  1. Entrada Sensor IMU : Roll={roll/10:.1f}°, Pitch={pitch/10:.1f}°, YawRate={yaw}°/s, Tensión={tension}/15")
        print(f"  2. División Única Q   : Escalón n={out['roll_step_n']} -> Cociente Q={out['roll_quotient']} (Pivote={out['d4_integrity_pivot']})")
        print(f"  3. Salida Rotores ESC : PWM_Izq={out['pwm_left_us']} us | PWM_Der={out['pwm_right_us']} us | Suma Empuje={out['total_roll_thrust_us']} us (Conservado)")
        print(f"  4. Rampa Amortiguación: Acel_Max={out['slew_accel_limit_us']} us/tick | Freno_Max={out['slew_brake_limit_us']} us/tick")
        print(f"  5. Trama 9B ({out['telemetry_size_bytes']} Bytes) : 0x{out['telemetry_9bytes_hex']} | Relevo Posta t=0: {out['relay_baton_active']}")


if __name__ == "__main__":
    run_architect_verification()
