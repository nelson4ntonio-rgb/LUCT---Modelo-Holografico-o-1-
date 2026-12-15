# LUCT Automata C99 — Núcleo Único

Implementación mínima en **ANSI/ISO C99** (`0` dependencias externas) del autómata celular posicional LUCT bajo **un único motor paramétrico**, sin módulos redundantes ni copias paralelas.

## Estructura exacta del repositorio

- `luct_automata.h`: contrato único de tipos (`Celula9B` `9 B`, `BloqueL1_64B` `64 B`, instantánea de matriz `Contenedor108B` `108 B` y motor runtime `LuctContenedor` `992 B` en `uint64_t`) y API pública (incluyendo `luct_contenedor_pack_108b` / `luct_contenedor_unpack_108b`).
- `luct_automata.c`: implementación única del motor (`luct_step_branchless`, `luct_fhp_collide_6b`, `luct_aduana_evaluar` en `0..4032`, `luct_contenedor_step`, `luct_red_step`).
- `luct_audit.c`: suite de verificación (`5` bloques: geometría `9/64/108/992 B` y branchless, aduana `504` + colisión FHP `64/64` con masa/momento/biyección, contratos `N1..N6` + umbral `53/54` + `F7 = 0x00` + `LuctRed` `2080 B` + instantánea `pack/unpack 108B` celda a celda + válvula/drenaje, ciclo límite post-transitorio `periodo=2` y controles negativos funcionales `CN1..CN4`).
- `test_adversarial.c`: fuzzing determinista de conservación (`40,000` ticks en `4` modos), bordes hostiles (`nucleo_f6 > techo_f6`, `C5_IN` como origen, auto-bucles, duplicados) y benchmark CPU (`branchless` vs ramas, mediana sobre `7` corridas de `20M` iteraciones).
- `INFORME_AUDITORIA.md`: informe técnico comparativo de fallos y mediciones.
- `Makefile`, `reproducir.sh`, `SHA256SUMS.txt`, `CITATION.cff`, `.zenodo.json`, `LICENSE`, `.github/workflows/c99-audit.yml`.

## Reproducción en un comando

```bash
chmod +x reproducir.sh
./reproducir.sh
```

Qué verifica `./reproducir.sh` automáticamente:
1. Compilación estricta bajo `gcc -std=c99 -O3 -Wall -Wextra -Werror -pedantic` y `-O0`.
2. Desensamblado con `objdump -d` comprobando `0` saltos condicionales dentro de `<luct_step_branchless>`.
3. Igualdad bit a bit (`cmp -s`) entre las salidas compiladas con `-O3` y `-O0`.
4. Verificación criptográfica `sha256sum -c SHA256SUMS.txt` sobre los artefactos fuente.

## Resumen de modos configurables sobre la misma base

| Parámetro (`LuctConfig`) | Valores | Comportamiento |
| :--- | :--- | :--- |
| `start_mode` | `LUCT_START_ELASTICO_N1` / `LUCT_START_COMPLETO_N6` | Inicia en `18` bytes (`N1`, `F6 + F11`) y escala hasta `108` bytes (`N6`), o arranca con `12 × 9 = 108` bytes activos. |
| `f7_mode` | `LUCT_F7_PEDAL_ACTIVO` / `LUCT_F7_GUARDA_00` | Alterna pedaleo `F5 <-> F7` o aísla `F7 = 0x00` cruzando vía puente `F6`. |
| `LuctRed` | `1..64` contenedores en grafo libre | Conecta contenedores `108 B` (`4 × 108 = 432 B`, `6 × 108 = 648 B`, etc.) por puertos `F6_C5_OUT`, `C3`, `C6`, `C5_IN` con conservación `Δ = 0`. |
