/* ============================================================================
 * LUCT ADAPTIVE MIDDLEWARE - PUENTE DUAL-CHANNEL WINDOWS (CANAL 1 + CANAL 2)
 * ============================================================================ */

#ifndef LUCT_WIN_ACTUATOR_H
#define LUCT_WIN_ACTUATOR_H

#include "luct_mw_core.h"

#ifdef __cplusplus
extern "C" {
#endif

int  luct_win_probe_hardware(luct_hw_profile_t *out_hw, luct_mw_budget_t *out_budget);
int  luct_win_engine_start(void);
void luct_win_engine_stop(void);
int  luct_win_engine_is_running(void);
void luct_win_get_telemetry(luct_mw_telemetry_t *out);

/* Auditoria ciega Pre / Encendido / Post (misma medicion en los 3 estados) */
void luct_win_audit_init(void);
void luct_win_audit_set_phase(luct_audit_phase_t phase);
void luct_win_audit_sample_tick(void);
void luct_win_audit_get_summary(luct_audit_summary_t *out);
int  luct_win_audit_export_txt(const char *optional_path_u8, char *out_saved_path_u8, size_t max_out);

#ifdef __cplusplus
}
#endif

#endif /* LUCT_WIN_ACTUATOR_H */
