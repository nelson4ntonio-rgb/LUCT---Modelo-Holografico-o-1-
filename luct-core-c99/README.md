# LUCT Core C99 (`luct-core-c99`)

Implementación verificada del núcleo posicional LUCT en **ANSI/ISO C99 estricto** (`-std=c99 -O3 -Wall -Wextra -Werror`), con cero dependencias de bibliotecas externas y ejecución 100 % determinista entre corridas y niveles de optimización (`-O0 === -O3`).

## Estructura del paquete (10 módulos C99 + metadatos GitHub / Zenodo)

```text
luct-core-c99/
├── .github/workflows/c99-audit.yml   # CI automática: ejecuta ./reproducir.sh en cada push/release
├── .zenodo.json                      # Metadatos de archivado para Zenodo
├── CITATION.cff                      # Cita formal GitHub / Zenodo (completar DOI al publicar release)
├── LICENSE                           # Apache License 2.0
├── Makefile                          # Compila los 10 binarios C99 estrictos en build/
├── README.md
├── SHA256SUMS.txt                    # Manifiesto criptográfico verificable
├── reproducir.sh                     # Compilación, objdump -d (0 saltos), -O0===-O3, tests y SHA-256
├── docs/
│   ├── ESPECIFICACION_NUCLEO_108B.md
│   └── INFORME_COMPARATIVO_FALLOS_Y_ARQUITECTURA.md
└── src/
    ├── luct_automata_master.c        # Núcleo Maestro en Blanco (9B->64B->108B->432B, Cruz 20B, N1..N6, F6, CN1-CN3)
    ├── telar_toroidal_108b.c         # Telar Toroidal Unificado v3 (Cruz ADN 20B, ductos C3/C6, pedaleo F5<->F7, F6)
    ├── motor_hexagonal_108b.c        # Especificación Hexagonal 6+2+1 bit a bit (432 B, Aduana 504, Respiro 54->55->56, CN1-CN5)
    ├── motor_posicional_108b.c       # Núcleo 108B (90+18), guarda F7=0x00, Espejo del 9, 6k±1, Escalas 1A y 1B
    ├── motor_bipiramidal_648b.c      # Motor 648 B (6 caras x 108 B), Masked vs Branchless bit-exacto
    ├── luct_kernel_v12.c             # Núcleo base Celda 9B branchless + autotest determinista (-DLUCT_SELFTEST)
    ├── test_luct_storage.c           # Auditoría de empaquetado 9B / bloque L1 64B e I/O plana sin punteros
    ├── fhp_poiseuille.c              # Hidrodinámica reticular FHP-I en Z7* (320x64, forzado 0.15%, Poiseuille)
    ├── fhp_rotor_chaveta.c           # Modos FHP-I Bipolar en S, Rotor Libre y Acople Chaveta O(1)
    └── test_canal_luct_variantes.c   # Arnés de colisiones intercambiables y canal convergente-divergente (T0-T2)
```

## Requisitos de entorno

- Compilador compatible con C99 (`gcc` o `clang`)
- `make`
- `objdump` (binutils)
- `sha256sum` (coreutils)
- `bash`

## Reproducción en un solo comando

```bash
chmod +x reproducir.sh
./reproducir.sh
```

Qué ejecuta `./reproducir.sh`:

1. Compila los diez binarios en `build/` bajo `-std=c99 -O3 -Wall -Wextra -Werror -D_POSIX_C_SOURCE=200112L`.
2. Audita el desensamblado (`objdump -d`) para confirmar **0 saltos condicionales** en las seis rutas calientes: `<luct_step_branchless>` (`luct_automata_master` y `motor_posicional_108b`), `<step_bipyramid_648_branchless>` (`motor_bipiramidal_648b`), `<hex_step_branchless>` (`motor_hexagonal_108b`), `<telar_step_branchless>` (`telar_toroidal_108b`) y `<luct_step>` (`luct_kernel_v12`).
3. Ejecuta los diez binarios y valida paridad bit a bit `-O3 === -O0` en `luct_automata_master`, `motor_hexagonal_108b` y `telar_toroidal_108b`, además de doble corrida idéntica en `motor_bipiramidal_648b`.
4. Genera `SHA256SUMS.txt` sobre fuentes, documentación, metadatos de publicación y salidas deterministas.
5. Verifica integridad con `sha256sum -c SHA256SUMS.txt`.

## Publicación en GitHub y Zenodo

1. Subir el contenido de esta carpeta como raíz de un repositorio público en GitHub (la acción `.github/workflows/c99-audit.yml` ejecutará `./reproducir.sh` automáticamente).
2. Vincular el repositorio en [Zenodo](https://zenodo.org) (GitHub → Settings → Zenodo) y crear un GitHub Release (`v1.0.0`).
3. Copiar el DOI emitido por Zenodo dentro de `CITATION.cff` si se desea citar la versión archivada.

Para el diagnóstico técnico comparativo sobre discrepancias detectadas entre la guía maestra, el código C99 y las implementaciones TypeScript de la aplicación web, consulta [`docs/INFORME_COMPARATIVO_FALLOS_Y_ARQUITECTURA.md`](docs/INFORME_COMPARATIVO_FALLOS_Y_ARQUITECTURA.md).
