#!/usr/bin/env bash
set -euo pipefail

echo "================================================================"
echo " LUCT C99 :: REPRODUCCION VERIFICABLE DE NUCLEO UNICO"
echo "================================================================"

make clean
make all

# Detector de saltos condicionales x86-64 compatible con mawk y gawk (sin \b)
contar_saltos_fn() {
  local bin="$1"
  local sym="$2"
  objdump -d "${bin}" | awk -v sym="<${sym}>:" '
    $0 ~ sym { found=1; inside=1; next }
    inside && /^[0-9a-f]+ </ { inside=0 }
    inside {
      if ($0 ~ /[[:space:]]j(e|ne|z|nz|a|ae|b|be|g|ge|l|le|s|ns|c|nc|o|no|p|np|cxz|ecxz|rcxz)([[:space:]]|$)/) {
        count++
      }
    }
    END {
      if (!found) print -1
      else print count+0
    }
  '
}

echo "[1/5] Autoprueba del detector de saltos + Desensamblado -O3 y -O0..."
AUTOTEST_CNT=$(printf "0000000000001000 <dummy>:\n    1000:\t75 05\tjne    1007\n" | awk '
  /<dummy>:/ { found=1; inside=1; next }
  inside {
    if ($0 ~ /[[:space:]]j(e|ne|z|nz|a|ae|b|be|g|ge|l|le|s|ns|c|nc|o|no|p|np|cxz|ecxz|rcxz)([[:space:]]|$)/) count++
  }
  END { print (found ? count+0 : -1) }
')
if [ "${AUTOTEST_CNT}" -ne 1 ]; then
  echo "ERROR CRITICO: el detector de saltos no supero la autoprueba (esperado=1, medido=${AUTOTEST_CNT})."
  exit 1
fi

BRANCH_O3=$(contar_saltos_fn build/luct_audit luct_step_branchless)
BRANCH_O0=$(contar_saltos_fn build/luct_audit_o0 luct_step_branchless)
echo "      Saltos en <luct_step_branchless> (-O3): ${BRANCH_O3} | (-O0): ${BRANCH_O0} (autoprueba detector OK)"
if [ "${BRANCH_O3}" -ne 0 ] || [ "${BRANCH_O0}" -ne 0 ]; then
  echo "ERROR: simbolo ausente (<0) o saltos detectados en <luct_step_branchless>."
  exit 1
fi

echo "[2/5] Ejecutando auditoria bajo -O3 y -O0 y comparando salidas bit a bit..."
./build/luct_audit    > build/out_o3.txt
./build/luct_audit_o0 > build/out_o0.txt
cmp -s build/out_o3.txt build/out_o0.txt
echo "      Paridad exacta -O3 === -O0 confirmada (cmp -s codigo 0)."

echo "[3/5] Resultado de la ejecucion (-O3):"
cat build/out_o3.txt

echo "[4/5] Ejecutando test adversarial, fuzzing 40.000 ticks y benchmark comparativo..."
./build/test_adversarial

if [ -f SHA256SUMS.txt ]; then
  echo "[5/5] Verificando integridad SHA-256 del paquete fuente..."
  sha256sum -c SHA256SUMS.txt
else
  echo "[5/5] SHA256SUMS.txt no presente aun; omitiendo comprobacion."
fi

echo "================================================================"
echo " VERIFICACION COMPLETA: EXIT 0"
echo "================================================================"
