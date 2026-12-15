#!/usr/bin/env bash
set -euo pipefail

LC_ALL=C
export LC_ALL

echo "================================================================"
echo " LUCT-CORE-C99 :: COMPILACION, VERIFICACION Y REPRODUCIBILIDAD"
echo "================================================================"
echo "Arquitectura : $(uname -m)"
echo "Compilador   : $(gcc --version | head -n 1)"

echo ""
echo "[1/5] Limpieza y compilacion estricta (-std=c99 -O3 -Wall -Wextra -Werror)..."
make clean
make all

echo ""
echo "[2/5] Auditoria de ruta caliente (objdump -d: 0 saltos condicionales)..."
check_branchless() {
    local bin_path="$1"
    local fn_name="$2"
    local disasm
    disasm="$(objdump -d "$bin_path" | awk -v fn="<$fn_name>:" '
        $0 ~ fn { inside=1; next }
        inside && /^[0-9a-fA-F]+ </ { inside=0 }
        inside { print }
    ')"
    if [ -z "$disasm" ]; then
        echo "ERROR: No se encontro el simbolo <$fn_name> en $bin_path" >&2
        exit 1
    fi
    local cond_jumps
    cond_jumps="$(printf '%s\n' "$disasm" | awk '
        {
            for (i = 1; i <= NF; i++) {
                op = $i
                if (op ~ /^(je|jne|jz|jnz|jg|jge|jl|jle|ja|jae|jb|jbe|js|jns|jo|jno|jp|jnp|jcxz|jecxz|jrcxz|b\.[a-z]+|cbz|cbnz|tbz|tbnz)$/) {
                    print
                    break
                }
            }
        }
    ')"
    local count
    if [ -z "$cond_jumps" ]; then
        count=0
    else
        count="$(printf '%s\n' "$cond_jumps" | wc -l | tr -d ' ')"
    fi
    echo "  - $bin_path :: <$fn_name> -> saltos condicionales = $count"
    if [ "$count" -ne 0 ]; then
        printf '%s\n' "$cond_jumps" >&2
        echo "ERROR: Se detectaron $count saltos condicionales en <$fn_name>." >&2
        exit 1
    fi
}

check_branchless "build/luct_automata_master" "luct_step_branchless"
check_branchless "build/motor_posicional_108b" "luct_step_branchless"
check_branchless "build/motor_bipiramidal_648b" "step_bipyramid_648_branchless"
check_branchless "build/motor_hexagonal_108b" "hex_step_branchless"
check_branchless "build/telar_toroidal_108b" "telar_step_branchless"
check_branchless "build/luct_kernel_v12" "luct_step"

echo ""
echo "[3/5] Ejecucion de binarios deterministas y pruebas C99..."
./build/luct_automata_master | tee luct_automata_master_o3.txt
gcc -std=c99 -O0 -Wall -Wextra -Werror -D_POSIX_C_SOURCE=200112L src/luct_automata_master.c -o build/luct_automata_master_O0
./build/luct_automata_master_O0 > build/luct_automata_master_o0.txt
cmp -s luct_automata_master_o3.txt build/luct_automata_master_o0.txt
echo "  - T_PARIDAD_MASTER: -O3 === -O0 bit a bit (OK)"
echo ""
./build/motor_posicional_108b
echo ""
./build/motor_bipiramidal_648b --run 1
./build/motor_bipiramidal_648b --run 2
cmp -s bipyramid_648b_run1.csv bipyramid_648b_run2.csv
echo "  - Doble corrida determinista 648B: bipyramid_648b_run1.csv === bipyramid_648b_run2.csv (OK)"
echo ""
./build/motor_hexagonal_108b --run 1
./build/motor_hexagonal_108b --run 2
cmp -s hexagonal_108b_run1.csv hexagonal_108b_run2.csv
gcc -std=c99 -O0 -Wall -Wextra -Werror -D_POSIX_C_SOURCE=200112L src/motor_hexagonal_108b.c -o build/motor_hexagonal_108b_O0
./build/motor_hexagonal_108b_O0 --run 2 >/dev/null
mv hexagonal_108b_run2.csv hexagonal_108b_O0.csv
cmp -s hexagonal_108b_run1.csv hexagonal_108b_O0.csv
./build/motor_hexagonal_108b --run 2 >/dev/null
echo "  - T_HASH Hexagonal 108B: run1 === run2 === build(-O0) bit a bit (OK)"
echo ""
./build/telar_toroidal_108b
cp telar_toroidal_108b_traza.csv build/telar_o3.csv
gcc -std=c99 -O0 -Wall -Wextra -Werror -D_POSIX_C_SOURCE=200112L src/telar_toroidal_108b.c -o build/telar_toroidal_108b_O0
./build/telar_toroidal_108b_O0 >/dev/null
cmp -s build/telar_o3.csv telar_toroidal_108b_traza.csv
echo "  - T_TELAR_PARIDAD: -O3 === -O0 bit a bit (OK)"
echo ""
./build/luct_kernel_v12
echo ""
./build/test_luct_storage
echo ""
./build/fhp_poiseuille
echo ""
./build/fhp_rotor_chaveta
echo ""
./build/test_canal_luct_variantes 0
echo ""
./build/test_canal_luct_variantes 1

echo ""
echo "[4/5] Generacion de SHA256SUMS.txt (solo fuentes, docs, metadatos y salidas deterministas)..."
sha256sum \
    Makefile \
    README.md \
    LICENSE \
    CITATION.cff \
    .zenodo.json \
    reproducir.sh \
    .github/workflows/c99-audit.yml \
    docs/ESPECIFICACION_NUCLEO_108B.md \
    docs/INFORME_COMPARATIVO_FALLOS_Y_ARQUITECTURA.md \
    src/luct_automata_master.c \
    src/motor_posicional_108b.c \
    src/motor_bipiramidal_648b.c \
    src/motor_hexagonal_108b.c \
    src/telar_toroidal_108b.c \
    src/luct_kernel_v12.c \
    src/test_luct_storage.c \
    src/fhp_poiseuille.c \
    src/fhp_rotor_chaveta.c \
    src/test_canal_luct_variantes.c \
    luct_automata_master_o3.txt \
    motor_posicional_estados.csv \
    bipyramid_648b_run1.csv \
    bipyramid_648b_run2.csv \
    hexagonal_108b_run1.csv \
    hexagonal_108b_run2.csv \
    hexagonal_108b_O0.csv \
    telar_toroidal_108b_traza.csv \
    perfil_poiseuille_medido.csv \
    perfil_rotor_chaveta.csv \
    > SHA256SUMS.txt

echo ""
echo "[5/5] Verificacion de integridad (sha256sum -c SHA256SUMS.txt)..."
sha256sum -c SHA256SUMS.txt

echo ""
echo "================================================================"
echo " RESULTADO: NUCLEO C99 COMPILADO, AUDITADO Y VERIFICADO (EXIT 0)"
echo "================================================================"
