/* ============================================================================
 * LUCT ADAPTIVE MIDDLEWARE - HERRAMIENTA CLI DE PRUEBA Y PERFILADO (C99)
 * ----------------------------------------------------------------------------
 * Uso:
 *   luct_adaptive_cli selftest   -> Verifica nucleo 9B, anillos 4032/36288,
 *                                   paso +5 y auditoria Pre/Activo/Post TXT
 *   luct_adaptive_cli profile    -> Inspecciona capacidades del contenedor local
 * ============================================================================ */

#include "luct_mw_core.h"
#include "luct_win_actuator.h"
#include <stdio.h>
#include <string.h>

static int luct_cli_test_audit(void) {
    luct_audit_summary_t sum;
    char out_path[256];

    luct_win_audit_init();
    luct_win_audit_set_phase(LUCT_PHASE_PRE_OFF);
    luct_win_audit_sample_tick();
    luct_win_audit_sample_tick();

    luct_win_audit_set_phase(LUCT_PHASE_ACTIVE);
    luct_win_audit_sample_tick();
    luct_win_audit_sample_tick();
    luct_win_audit_sample_tick();

    luct_win_audit_set_phase(LUCT_PHASE_POST_OFF);
    luct_win_audit_sample_tick();

    luct_win_audit_get_summary(&sum);
    if (sum.samples_pre != 2U || sum.samples_active != 3U || sum.samples_post != 1U) {
        return 1;
    }

    if (luct_win_audit_export_txt("luct_audit_selftest.txt", out_path, sizeof(out_path)) != 0) {
        return 1;
    }
    remove("luct_audit_selftest.txt");
    printf("[6] Auditoria ciega Pre/Activo/Post (.TXT): Pre=%u Act=%u Post=%u -> 100%% OK\n",
           sum.samples_pre, sum.samples_active, sum.samples_post);
    return 0;
}

int main(int argc, char **argv) {
    luct_hw_profile_t hw;
    luct_mw_budget_t budget;
    int rc;

    if (argc >= 2 && strcmp(argv[1], "profile") == 0) {
        luct_win_probe_hardware(&hw, &budget);
        printf("== PERFIL DE CONTENEDOR LUCT v%s ==\n", LUCT_MW_VERSION_STR);
        printf("CPU:            %s (%u hilos)\n", hw.cpu_name, hw.cpu_threads);
        printf("RAM Total/Disp: %llu MB / %llu MB\n",
               (unsigned long long)hw.ram_total_mb,
               (unsigned long long)hw.ram_avail_mb);
        printf("Disco (%c):      %s\n", hw.drive_letter,
               hw.disk_has_seek_penalty ? "HDD Mecanico" : "SSD / NVMe");
        printf("Clasificacion:  %s\n", luct_mw_tier_label(budget.tier));
        printf("Presupuesto L1: %u MB (anillo %u, paso +%u)\n",
               budget.l1_budget_mb, LUCT_MW_RING_L1, LUCT_MW_STRIDE_COPRIME);
        printf("Presupuesto L2: %u MB (anillo %u, ventana %u MB, paso +%u)\n",
               budget.l2_budget_mb, LUCT_MW_RING_L2, budget.l2_window_mb, LUCT_MW_STRIDE_COPRIME);
        return 0;
    }

    rc = luct_mw_run_selftest(1);
    if (rc == 0) {
        rc = luct_cli_test_audit();
    }
    return rc;
}
