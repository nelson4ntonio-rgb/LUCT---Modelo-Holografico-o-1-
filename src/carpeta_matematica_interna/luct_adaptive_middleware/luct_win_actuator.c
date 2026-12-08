/* ============================================================================
 * LUCT ADAPTIVE MIDDLEWARE - MOTOR DUAL-CHANNEL WINDOWS (CANAL 1 + CANAL 2)
 * ----------------------------------------------------------------------------
 * - Cero WinFsp, cero montaje Z:, cero bloqueo de archivos, 0 bytes en disco.
 * - Canal 1 (Entrada): Perfilador hardware + Auto-deteccion de proceso activo
 *   + lectura IO_COUNTERS + clasificacion L1 (anillo 4032) / L2 (anillo 36288).
 * - Canal 2 (Salida): Priorizacion CPU/E/S/Memoria + Precalentamiento real
 *   en System File Cache (PrefetchVirtualMemory / MapViewOfFile) + QPC real.
 * - Resolucion dinamica en kernel32.dll y ntdll.dll (compila limpio en w64devkit).
 * ============================================================================ */

#include "luct_win_actuator.h"
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <ctype.h>
#include <time.h>

/* ============================================================================
 * NUCLEO COMPARTIDO DE AUDITORIA CIEGA (PRE / ACTIVO / POST) EN C99 PURO
 * ============================================================================ */

#define LUCT_AUDIT_MAX_SAMPLES 512U
#define LUCT_AUDIT_MAX_PROCS   64U
#define LUCT_AUDIT_TOP_N       5U

typedef struct {
    char     name[64];
    double   cpu_pct;
    uint64_t ram_mb;
    double   pf_per_sec;
    double   read_mb_s;
} luct_audit_proc_point_t;

typedef struct {
    luct_audit_phase_t      phase;
    char                    time_hms[16];
    double                  sys_cpu_pct;
    uint64_t                ram_used_mb;
    uint64_t                ram_avail_mb;
    uint32_t                proc_count;
    luct_audit_proc_point_t top[LUCT_AUDIT_TOP_N];
} luct_audit_sample_t;

typedef struct {
    char     name[64];
    uint32_t count[3];
    double   sum_cpu[3];
    uint64_t sum_ram_mb[3];
    double   sum_pf[3];
    double   sum_read[3];
    uint32_t total_seen;
} luct_audit_proc_agg_t;

typedef struct {
    luct_audit_phase_t    current_phase;
    uint32_t              sample_cursor;
    uint32_t              sample_total;
    uint32_t              phase_count[3];
    double                phase_sum_sys_cpu[3];
    uint64_t              phase_sum_ram_used[3];
    uint64_t              phase_sum_ram_avail[3];
    double                last_sys_cpu_pct;
    luct_audit_sample_t   samples[LUCT_AUDIT_MAX_SAMPLES];
    uint32_t              proc_agg_count;
    luct_audit_proc_agg_t proc_aggs[LUCT_AUDIT_MAX_PROCS];
} luct_audit_store_t;

static luct_audit_store_t g_audit;

static int luct_ascii_icmp(const char *a, const char *b) {
    unsigned char ca, cb;
    if (!a || !b) return 1;
    while (*a && *b) {
        ca = (unsigned char)tolower((unsigned char)*a);
        cb = (unsigned char)tolower((unsigned char)*b);
        if (ca != cb) return (int)ca - (int)cb;
        a++; b++;
    }
    return (int)(unsigned char)tolower((unsigned char)*a) -
           (int)(unsigned char)tolower((unsigned char)*b);
}

static const char *luct_audit_phase_str(luct_audit_phase_t p) {
    switch (p) {
        case LUCT_PHASE_PRE_OFF:  return "PRE_APAGADO";
        case LUCT_PHASE_ACTIVE:   return "LUCT_ENCENDIDO";
        case LUCT_PHASE_POST_OFF: return "POST_APAGADO";
        default:                  return "DESCONOCIDO";
    }
}

static void luct_audit_core_reset(void) {
    memset(&g_audit, 0, sizeof(g_audit));
    g_audit.current_phase = LUCT_PHASE_PRE_OFF;
}

static void luct_audit_core_record(
    const char *time_hms,
    double sys_cpu_pct,
    uint64_t ram_used_mb,
    uint64_t ram_avail_mb,
    const luct_audit_proc_point_t *procs,
    uint32_t proc_count
) {
    uint32_t ph = (uint32_t)g_audit.current_phase;
    uint32_t slot, i, k;
    luct_audit_sample_t *s;

    if (ph > 2U) ph = 0U;
    if (sys_cpu_pct < 0.0) sys_cpu_pct = 0.0;
    if (sys_cpu_pct > 100.0) sys_cpu_pct = 100.0;

    slot = g_audit.sample_cursor % LUCT_AUDIT_MAX_SAMPLES;
    s = &g_audit.samples[slot];
    memset(s, 0, sizeof(*s));
    s->phase = g_audit.current_phase;
    {
        const char *ts = time_hms ? time_hms : "00:00:00";
        size_t tlen = strlen(ts);
        if (tlen >= sizeof(s->time_hms)) tlen = sizeof(s->time_hms) - 1U;
        memcpy(s->time_hms, ts, tlen);
        s->time_hms[tlen] = '\0';
    }
    s->sys_cpu_pct = sys_cpu_pct;
    s->ram_used_mb = ram_used_mb;
    s->ram_avail_mb = ram_avail_mb;
    if (proc_count > LUCT_AUDIT_TOP_N) proc_count = LUCT_AUDIT_TOP_N;
    s->proc_count = proc_count;
    for (i = 0U; i < proc_count; i++) {
        s->top[i] = procs[i];

        /* Agrega estadisticas por proceso y fase */
        {
            int found = -1;
            for (k = 0U; k < g_audit.proc_agg_count; k++) {
                if (luct_ascii_icmp(g_audit.proc_aggs[k].name, procs[i].name) == 0) {
                    found = (int)k;
                    break;
                }
            }
            if (found < 0 && g_audit.proc_agg_count < LUCT_AUDIT_MAX_PROCS) {
                found = (int)g_audit.proc_agg_count++;
                memset(&g_audit.proc_aggs[found], 0, sizeof(g_audit.proc_aggs[found]));
                memcpy(g_audit.proc_aggs[found].name, procs[i].name,
                       sizeof(g_audit.proc_aggs[found].name) - 1U);
                g_audit.proc_aggs[found].name[sizeof(g_audit.proc_aggs[found].name) - 1U] = '\0';
            }
            if (found >= 0) {
                luct_audit_proc_agg_t *ag = &g_audit.proc_aggs[found];
                ag->count[ph]++;
                ag->sum_cpu[ph] += procs[i].cpu_pct;
                ag->sum_ram_mb[ph] += procs[i].ram_mb;
                ag->sum_pf[ph] += procs[i].pf_per_sec;
                ag->sum_read[ph] += procs[i].read_mb_s;
                ag->total_seen++;
            }
        }
    }

    g_audit.sample_cursor = (g_audit.sample_cursor + 1U) % LUCT_AUDIT_MAX_SAMPLES;
    if (g_audit.sample_total < LUCT_AUDIT_MAX_SAMPLES) {
        g_audit.sample_total++;
    }

    g_audit.phase_count[ph]++;
    g_audit.phase_sum_sys_cpu[ph] += sys_cpu_pct;
    g_audit.phase_sum_ram_used[ph] += ram_used_mb;
    g_audit.phase_sum_ram_avail[ph] += ram_avail_mb;
    g_audit.last_sys_cpu_pct = sys_cpu_pct;
}

static void luct_audit_core_fill_summary(luct_audit_summary_t *out) {
    if (!out) return;
    memset(out, 0, sizeof(*out));
    out->current_phase = g_audit.current_phase;
    out->samples_pre = g_audit.phase_count[0];
    out->samples_active = g_audit.phase_count[1];
    out->samples_post = g_audit.phase_count[2];
    out->last_sys_cpu_pct = g_audit.last_sys_cpu_pct;
    if (g_audit.phase_count[0] > 0U) {
        out->avg_sys_cpu_pre = g_audit.phase_sum_sys_cpu[0] / (double)g_audit.phase_count[0];
    }
    if (g_audit.phase_count[1] > 0U) {
        out->avg_sys_cpu_active = g_audit.phase_sum_sys_cpu[1] / (double)g_audit.phase_count[1];
    }
    if (g_audit.phase_count[2] > 0U) {
        out->avg_sys_cpu_post = g_audit.phase_sum_sys_cpu[2] / (double)g_audit.phase_count[2];
    }
}

static void luct_audit_core_write_fp(FILE *fp, const luct_hw_profile_t *hw, const luct_mw_budget_t *budget) {
    uint32_t i, start_idx, shown;
    if (!fp) return;

    fprintf(fp, "================================================================================\n");
    fprintf(fp, "  LUCT v%s - BITACORA CIEGA DE AUDITORIA (PRE / ACTIVO / POST)\n", LUCT_MW_VERSION_STR);
    fprintf(fp, "================================================================================\n");
    if (hw && budget) {
        fprintf(fp, "Contenedor: %s | CPU: %s (%u hilos)\n",
                luct_mw_tier_label(budget->tier), hw->cpu_name, hw->cpu_threads);
        fprintf(fp, "RAM Total:  %llu MB | Disco (%c): %s | Presupuesto L1/L2: %u+%u MB\n",
                (unsigned long long)hw->ram_total_mb,
                hw->drive_letter ? hw->drive_letter : '?',
                hw->disk_has_seek_penalty ? "HDD" : "SSD/NVMe",
                budget->l1_budget_mb, budget->l2_budget_mb);
    }
    fprintf(fp, "Regla de medicion: exactamente las mismas lecturas del sistema en las 3 fases.\n\n");

    fprintf(fp, "1. RESUMEN GLOBAL DEL SISTEMA POR FASE\n");
    fprintf(fp, "--------------------------------------------------------------------------------\n");
    fprintf(fp, "%-16s | %-8s | %-13s | %-15s | %-15s\n",
            "FASE", "MUESTRAS", "CPU SIST %", "RAM USADA MB", "RAM DISP MB");
    fprintf(fp, "--------------------------------------------------------------------------------\n");
    for (i = 0U; i < 3U; i++) {
        uint32_t n = g_audit.phase_count[i];
        double avg_cpu = n ? (g_audit.phase_sum_sys_cpu[i] / (double)n) : 0.0;
        double avg_used = n ? ((double)g_audit.phase_sum_ram_used[i] / (double)n) : 0.0;
        double avg_avail = n ? ((double)g_audit.phase_sum_ram_avail[i] / (double)n) : 0.0;
        fprintf(fp, "%-16s | %8u | %12.2f%% | %15.0f | %15.0f\n",
                luct_audit_phase_str((luct_audit_phase_t)i), n, avg_cpu, avg_used, avg_avail);
    }

    fprintf(fp, "\n2. COMPARATIVA POR APLICACION (PRE vs LUCT ENCENDIDO vs POST)\n");
    fprintf(fp, "--------------------------------------------------------------------------------\n");
    fprintf(fp, "%-26s | %-18s | %-18s | %-18s | %-10s\n",
            "PROCESO", "PRE CPU% (RAM/PF)", "ACTIVO CPU% (RAM/PF)", "POST CPU% (RAM/PF)", "DELTA CPU");
    fprintf(fp, "--------------------------------------------------------------------------------\n");
    for (i = 0U; i < g_audit.proc_agg_count; i++) {
        const luct_audit_proc_agg_t *ag = &g_audit.proc_aggs[i];
        char c0[48], c1[48], c2[48], dstr[32];
        double a0 = ag->count[0] ? (ag->sum_cpu[0] / (double)ag->count[0]) : -1.0;
        double a1 = ag->count[1] ? (ag->sum_cpu[1] / (double)ag->count[1]) : -1.0;
        double a2 = ag->count[2] ? (ag->sum_cpu[2] / (double)ag->count[2]) : -1.0;
        uint64_t r0 = ag->count[0] ? (ag->sum_ram_mb[0] / ag->count[0]) : 0ULL;
        uint64_t r1 = ag->count[1] ? (ag->sum_ram_mb[1] / ag->count[1]) : 0ULL;
        uint64_t r2 = ag->count[2] ? (ag->sum_ram_mb[2] / ag->count[2]) : 0ULL;
        double p0 = ag->count[0] ? (ag->sum_pf[0] / (double)ag->count[0]) : 0.0;
        double p1 = ag->count[1] ? (ag->sum_pf[1] / (double)ag->count[1]) : 0.0;
        double p2 = ag->count[2] ? (ag->sum_pf[2] / (double)ag->count[2]) : 0.0;

        if (a0 >= 0.0) snprintf(c0, sizeof(c0), "%5.1f%% %4lluM/%.0f", a0, (unsigned long long)r0, p0);
        else           snprintf(c0, sizeof(c0), "sin datos");
        if (a1 >= 0.0) snprintf(c1, sizeof(c1), "%5.1f%% %4lluM/%.0f", a1, (unsigned long long)r1, p1);
        else           snprintf(c1, sizeof(c1), "sin datos");
        if (a2 >= 0.0) snprintf(c2, sizeof(c2), "%5.1f%% %4lluM/%.0f", a2, (unsigned long long)r2, p2);
        else           snprintf(c2, sizeof(c2), "sin datos");

        if (a0 >= 0.0 && a1 >= 0.0) snprintf(dstr, sizeof(dstr), "%+.1f%%", a1 - a0);
        else                        snprintf(dstr, sizeof(dstr), "--");

        fprintf(fp, "%-26.26s | %-18s | %-18s | %-18s | %-10s\n",
                ag->name, c0, c1, c2, dstr);
    }

    fprintf(fp, "\n3. BITACORA CRONOLOGICA POR PULSO (TOP PROCESOS EN CADA CAPTURA)\n");
    fprintf(fp, "--------------------------------------------------------------------------------\n");
    start_idx = (g_audit.sample_total == LUCT_AUDIT_MAX_SAMPLES) ? g_audit.sample_cursor : 0U;
    for (shown = 0U; shown < g_audit.sample_total; shown++) {
        uint32_t idx = (start_idx + shown) % LUCT_AUDIT_MAX_SAMPLES;
        const luct_audit_sample_t *s = &g_audit.samples[idx];
        uint32_t p;
        fprintf(fp, "[%s] %-14s | CPU_Sis=%5.1f%% | RAM_Disp=%5llu MB | Top:",
                s->time_hms, luct_audit_phase_str(s->phase),
                s->sys_cpu_pct, (unsigned long long)s->ram_avail_mb);
        for (p = 0U; p < s->proc_count && p < 3U; p++) {
            fprintf(fp, " %s(%.1f%%,%lluM,%.0fpf/s)",
                    s->top[p].name, s->top[p].cpu_pct,
                    (unsigned long long)s->top[p].ram_mb, s->top[p].pf_per_sec);
        }
        fprintf(fp, "\n");
    }
    fprintf(fp, "================================================================================\n");
}

#ifdef _WIN32

#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0A00
#endif
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <tlhelp32.h>
#include <wchar.h>
#include <stdarg.h>

#define LUCT_IOCTL_STORAGE_QUERY_PROPERTY 0x002D1400UL
#define LUCT_WARM_QUEUE_CAP               64U
#define LUCT_RECENT_HASH_CAP              256U

typedef struct {
    DWORD  cb;
    DWORD  PageFaultCount;
    SIZE_T PeakWorkingSetSize;
    SIZE_T WorkingSetSize;
    SIZE_T QuotaPeakPagedPoolUsage;
    SIZE_T QuotaPagedPoolUsage;
    SIZE_T QuotaPeakNonPagedPoolUsage;
    SIZE_T QuotaNonPagedPoolUsage;
    SIZE_T PagefileUsage;
    SIZE_T PeakPagefileUsage;
} luct_proc_mem_counters_t;

typedef struct {
    PVOID  VirtualAddress;
    SIZE_T NumberOfBytes;
} luct_vm_range_entry_t;

typedef struct {
    ULONG Version;
    ULONG ControlMask;
    ULONG StateMask;
} luct_power_throttle_t;

typedef struct {
    DWORD PropertyId;
    DWORD QueryType;
    BYTE  AdditionalParameters[1];
} luct_storage_query_t;

typedef struct {
    DWORD   Version;
    DWORD   Size;
    BOOLEAN IncursSeekPenalty;
} luct_seek_penalty_desc_t;

typedef BOOL (WINAPI *pfn_GetProcMemInfo_t)(HANDLE, luct_proc_mem_counters_t *, DWORD);
typedef BOOL (WINAPI *pfn_PrefetchVirtualMemory_t)(HANDLE, ULONG_PTR, luct_vm_range_entry_t *, ULONG);
typedef BOOL (WINAPI *pfn_SetProcessInformation_t)(HANDLE, INT, LPVOID, DWORD);
typedef LONG (NTAPI *pfn_NtSetInformationProcess_t)(HANDLE, ULONG, PVOID, ULONG);
typedef BOOL (WINAPI *pfn_QueryFullProcNameW_t)(HANDLE, DWORD, LPWSTR, PDWORD);

typedef struct {
    WCHAR    path[MAX_PATH];
    uint64_t size_bytes;
    uint64_t hash64;
    uint32_t ring_slot;
    uint8_t  is_l2;
} luct_warm_job_t;

static pfn_GetProcMemInfo_t          g_pfn_mem_info = NULL;
static pfn_PrefetchVirtualMemory_t   g_pfn_prefetch = NULL;
static pfn_SetProcessInformation_t   g_pfn_set_proc_info = NULL;
static pfn_NtSetInformationProcess_t g_pfn_nt_set_proc = NULL;
static pfn_QueryFullProcNameW_t      g_pfn_query_proc_name = NULL;
static int                           g_apis_resolved = 0;

static CRITICAL_SECTION              g_cs;
static int                           g_cs_init = 0;
static volatile LONG                 g_running = 0L;
static volatile LONG                 g_stop_req = 0L;
static HANDLE                        g_ch1_thread = NULL;
static HANDLE                        g_ch2_thread = NULL;

static luct_mw_telemetry_t           g_tel;
static luct_cell_t                   g_master_cell;
static luct_warm_job_t               g_jobs[LUCT_WARM_QUEUE_CAP];
static uint32_t                      g_job_head = 0U;
static uint32_t                      g_job_tail = 0U;
static uint64_t                      g_recent_hashes[LUCT_RECENT_HASH_CAP];
static uint32_t                      g_recent_cursor = 0U;
static uint32_t                      g_cycle_warmed_mb = 0U;

static DWORD                         g_boosted_pid = 0U;
static DWORD                         g_saved_prio_class = NORMAL_PRIORITY_CLASS;
static int                           g_has_saved_prio = 0;

static void luct_ensure_cs(void) {
    if (!g_cs_init) {
        InitializeCriticalSection(&g_cs);
        g_cs_init = 1;
    }
}

static void luct_resolve_apis(void) {
    HMODULE hK32, hNt, hPsapi;
    if (g_apis_resolved) return;
    hK32 = GetModuleHandleW(L"kernel32.dll");
    hNt = GetModuleHandleW(L"ntdll.dll");
    if (hK32) {
        g_pfn_mem_info = (pfn_GetProcMemInfo_t)(void *)GetProcAddress(hK32, "K32GetProcessMemoryInfo");
        g_pfn_prefetch = (pfn_PrefetchVirtualMemory_t)(void *)GetProcAddress(hK32, "PrefetchVirtualMemory");
        g_pfn_set_proc_info = (pfn_SetProcessInformation_t)(void *)GetProcAddress(hK32, "SetProcessInformation");
        g_pfn_query_proc_name = (pfn_QueryFullProcNameW_t)(void *)GetProcAddress(hK32, "QueryFullProcessImageNameW");
    }
    if (!g_pfn_mem_info) {
        hPsapi = LoadLibraryW(L"psapi.dll");
        if (hPsapi) {
            g_pfn_mem_info = (pfn_GetProcMemInfo_t)(void *)GetProcAddress(hPsapi, "GetProcessMemoryInfo");
        }
    }
    if (hNt) {
        g_pfn_nt_set_proc = (pfn_NtSetInformationProcess_t)(void *)GetProcAddress(hNt, "NtSetInformationProcess");
    }
    g_apis_resolved = 1;
}

static void luct_w_to_u8(const WCHAR *w, char *out, size_t max_bytes) {
    if (!out || max_bytes == 0U) return;
    out[0] = '\0';
    if (!w) return;
    WideCharToMultiByte(CP_UTF8, 0, w, -1, out, (int)max_bytes, NULL, NULL);
}

static size_t luct_wjoin2(WCHAR *dst, size_t max_chars, const WCHAR *a, const WCHAR *sep, const WCHAR *b) {
    size_t pos = 0U, i;
    if (!dst || max_chars == 0U) return 0U;
    if (a) {
        for (i = 0U; a[i] != L'\0' && pos + 1U < max_chars; i++) dst[pos++] = a[i];
    }
    if (sep) {
        for (i = 0U; sep[i] != L'\0' && pos + 1U < max_chars; i++) dst[pos++] = sep[i];
    }
    if (b) {
        for (i = 0U; b[i] != L'\0' && pos + 1U < max_chars; i++) dst[pos++] = b[i];
    }
    dst[pos] = L'\0';
    return pos;
}

static void luct_set_status(const char *msg) {
    luct_ensure_cs();
    EnterCriticalSection(&g_cs);
    snprintf(g_tel.status_line, sizeof(g_tel.status_line), "%s", msg ? msg : "");
    LeaveCriticalSection(&g_cs);
}

static uint8_t luct_probe_drive_seek_penalty(WCHAR drive_letter) {
    WCHAR vol_path[16];
    HANDLE hDev;
    luct_storage_query_t q;
    luct_seek_penalty_desc_t desc;
    DWORD bytes_ret = 0U;
    uint8_t seek_penalty = 0U;

    vol_path[0] = L'\\'; vol_path[1] = L'\\'; vol_path[2] = L'.'; vol_path[3] = L'\\';
    vol_path[4] = drive_letter; vol_path[5] = L':'; vol_path[6] = L'\0';

    hDev = CreateFileW(vol_path, 0U, FILE_SHARE_READ | FILE_SHARE_WRITE,
                       NULL, OPEN_EXISTING, 0U, NULL);
    if (hDev != INVALID_HANDLE_VALUE) {
        memset(&q, 0, sizeof(q));
        memset(&desc, 0, sizeof(desc));
        q.PropertyId = 7U; /* StorageDeviceSeekPenaltyProperty */
        q.QueryType  = 0U; /* PropertyStandardQuery */
        if (DeviceIoControl(hDev, LUCT_IOCTL_STORAGE_QUERY_PROPERTY,
                            &q, sizeof(q), &desc, sizeof(desc), &bytes_ret, NULL)) {
            seek_penalty = desc.IncursSeekPenalty ? 1U : 0U;
        }
        CloseHandle(hDev);
    }
    return seek_penalty;
}

static void luct_read_cpu_brand(char *out, size_t out_sz) {
    HKEY hKey = NULL;
    WCHAR wname[96];
    DWORD sz = sizeof(wname);
    DWORD type = 0U;
    if (!out || out_sz == 0U) return;
    snprintf(out, out_sz, "CPU x64 Windows");
    if (RegOpenKeyExW(HKEY_LOCAL_MACHINE,
                      L"HARDWARE\\DESCRIPTION\\System\\CentralProcessor\\0",
                      0U, KEY_READ, &hKey) == ERROR_SUCCESS) {
        memset(wname, 0, sizeof(wname));
        if (RegQueryValueExW(hKey, L"ProcessorNameString", NULL, &type, (LPBYTE)wname, &sz) == ERROR_SUCCESS) {
            char tmp[96];
            size_t i = 0U;
            luct_w_to_u8(wname, tmp, sizeof(tmp));
            while (tmp[i] == ' ') i++;
            snprintf(out, out_sz, "%s", tmp[i] ? &tmp[i] : "CPU x64 Windows");
        }
        RegCloseKey(hKey);
    }
}

int luct_win_probe_hardware(luct_hw_profile_t *out_hw, luct_mw_budget_t *out_budget) {
    MEMORYSTATUSEX ms;
    SYSTEM_INFO si;
    WCHAR sys_dir[MAX_PATH];
    WCHAR drive = L'C';
    luct_hw_profile_t hw;

    memset(&hw, 0, sizeof(hw));
    memset(&ms, 0, sizeof(ms));
    ms.dwLength = sizeof(ms);
    if (GlobalMemoryStatusEx(&ms)) {
        hw.ram_total_mb = (uint64_t)(ms.ullTotalPhys / (1024ULL * 1024ULL));
        hw.ram_avail_mb = (uint64_t)(ms.ullAvailPhys / (1024ULL * 1024ULL));
    } else {
        hw.ram_total_mb = 8192ULL;
        hw.ram_avail_mb = 3072ULL;
    }

    GetSystemInfo(&si);
    hw.cpu_threads = si.dwNumberOfProcessors > 0U ? (uint32_t)si.dwNumberOfProcessors : 4U;
    hw.page_size_bytes = si.dwPageSize > 0U ? (uint32_t)si.dwPageSize : LUCT_MW_PAGE_BYTES;

    if (GetSystemDirectoryW(sys_dir, MAX_PATH) >= 2U && sys_dir[1] == L':') {
        drive = sys_dir[0];
    }
    hw.drive_letter = (char)drive;
    hw.disk_has_seek_penalty = luct_probe_drive_seek_penalty(drive);
    luct_read_cpu_brand(hw.cpu_name, sizeof(hw.cpu_name));

    if (out_hw) *out_hw = hw;
    if (out_budget) luct_mw_compute_budget(&hw, out_budget);
    return 0;
}

static int luct_wcs_icmp(const WCHAR *a, const WCHAR *b) {
    if (!a || !b) return 1;
    return _wcsicmp(a, b);
}

static int luct_is_ignored_process(const WCHAR *exe_name) {
    static const WCHAR * const ignored[] = {
        L"System", L"Registry", L"smss.exe", L"csrss.exe", L"wininit.exe",
        L"services.exe", L"lsass.exe", L"svchost.exe", L"fontdrvhost.exe",
        L"dwm.exe", L"explorer.exe", L"SearchHost.exe", L"StartMenuExperienceHost.exe",
        L"ShellExperienceHost.exe", L"taskmgr.exe", L"conhost.exe",
        L"RuntimeBroker.exe", L"TextInputHost.exe", L"sihost.exe",
        L"LUCT_Acelerador.exe", L"luct_adaptive_cli.exe", L"LUCT_Celula9.exe",
        L"MsMpEng.exe", L"NisSrv.exe", L"SecurityHealthService.exe",
        L"Memory Compression", L"Idle", L"spoolsv.exe", L"audiodg.exe"
    };
    size_t i;
    for (i = 0U; i < sizeof(ignored) / sizeof(ignored[0]); i++) {
        if (luct_wcs_icmp(exe_name, ignored[i]) == 0) return 1;
    }
    return 0;
}

static int luct_is_priority_game_name(const WCHAR *exe_name) {
    static const WCHAR * const games[] = {
        L"GoWR.exe", L"GoW.exe", L"Cyberpunk2077.exe", L"eldenring.exe",
        L"RDR2.exe", L"GTA5.exe", L"FortniteClient-Win64-Shipping.exe",
        L"Valorant-Win64-Shipping.exe", L"cs2.exe", L"dota2.exe",
        L"RobloxPlayerBeta.exe", L"javaw.exe", L"Minecraft.Windows.exe",
        L"witcher3.exe", L"bg3.exe", L"bg3_dx11.exe", L"Starfield.exe",
        L"helldivers2.exe", L"PathOfExile.exe", L"League of Legends.exe"
    };
    size_t i;
    for (i = 0U; i < sizeof(games) / sizeof(games[0]); i++) {
        if (luct_wcs_icmp(exe_name, games[i]) == 0) return 1;
    }
    return 0;
}

static uint64_t luct_proc_working_set_mb(HANDLE hProc) {
    luct_proc_mem_counters_t pmc;
    if (!g_pfn_mem_info || !hProc) return 0ULL;
    memset(&pmc, 0, sizeof(pmc));
    pmc.cb = sizeof(pmc);
    if (g_pfn_mem_info(hProc, &pmc, sizeof(pmc))) {
        return (uint64_t)(pmc.WorkingSetSize / (1024ULL * 1024ULL));
    }
    return 0ULL;
}

static void luct_restore_boosted_process(void) {
    HANDLE hProc;
    if (g_boosted_pid != 0U && g_has_saved_prio) {
        hProc = OpenProcess(PROCESS_SET_INFORMATION | PROCESS_QUERY_LIMITED_INFORMATION, FALSE, g_boosted_pid);
        if (hProc) {
            SetPriorityClass(hProc, g_saved_prio_class);
            CloseHandle(hProc);
        }
    }
    g_boosted_pid = 0U;
    g_has_saved_prio = 0;
}

static void luct_apply_process_boost(DWORD pid, uint8_t *out_cpu_ok, uint8_t *out_io_ok) {
    HANDLE hProc;
    ULONG io_prio = 3U;   /* IoPriorityHigh */
    ULONG page_prio = 5U; /* MEMORY_PRIORITY_NORMAL */
    luct_power_throttle_t pwr;

    *out_cpu_ok = 0U;
    *out_io_ok = 0U;
    if (pid == 0U) return;

    if (g_boosted_pid != pid) {
        luct_restore_boosted_process();
    }

    hProc = OpenProcess(PROCESS_SET_INFORMATION | PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
    if (!hProc) return;

    if (!g_has_saved_prio) {
        DWORD cur = GetPriorityClass(hProc);
        if (cur != 0U) {
            g_saved_prio_class = cur;
            g_has_saved_prio = 1;
            g_boosted_pid = pid;
        }
    }

    if (SetPriorityClass(hProc, HIGH_PRIORITY_CLASS)) {
        *out_cpu_ok = 1U;
    }

    if (g_pfn_set_proc_info) {
        pwr.Version = 1U;
        pwr.ControlMask = 1U; /* PROCESS_POWER_THROTTLING_EXECUTION_SPEED */
        pwr.StateMask = 0U;   /* Desactiva modo eco */
        g_pfn_set_proc_info(hProc, 4 /* ProcessPowerThrottling */, &pwr, sizeof(pwr));
    }

    if (g_pfn_nt_set_proc) {
        if (g_pfn_nt_set_proc(hProc, 33U /* ProcessIoPriority */, &io_prio, sizeof(io_prio)) == 0L) {
            *out_io_ok = 1U;
        } else {
            io_prio = 2U; /* IoPriorityNormal */
            if (g_pfn_nt_set_proc(hProc, 33U, &io_prio, sizeof(io_prio)) == 0L) {
                *out_io_ok = 1U;
            }
        }
        g_pfn_nt_set_proc(hProc, 39U /* ProcessPagePriority */, &page_prio, sizeof(page_prio));
    }

    CloseHandle(hProc);
}

static DWORD luct_detect_best_target(WCHAR *out_name, size_t max_name, uint64_t *out_ram_mb) {
    HANDLE snap;
    PROCESSENTRY32W pe;
    HWND fg_hwnd;
    DWORD fg_pid = 0U;
    DWORD self_pid = GetCurrentProcessId();
    DWORD best_pid = 0U;
    uint64_t best_score = 0ULL;
    WCHAR best_name[MAX_PATH];

    best_name[0] = L'\0';
    fg_hwnd = GetForegroundWindow();
    if (fg_hwnd) {
        GetWindowThreadProcessId(fg_hwnd, &fg_pid);
    }

    snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0U);
    if (snap == INVALID_HANDLE_VALUE) return 0U;

    memset(&pe, 0, sizeof(pe));
    pe.dwSize = sizeof(pe);
    if (Process32FirstW(snap, &pe)) {
        do {
            HANDLE hProc;
            uint64_t ws_mb = 0ULL;
            uint64_t score = 0ULL;
            int is_known_game = 0;

            if (pe.th32ProcessID == 0U || pe.th32ProcessID == self_pid) continue;
            if (luct_is_ignored_process(pe.szExeFile)) continue;

            is_known_game = luct_is_priority_game_name(pe.szExeFile);
            hProc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pe.th32ProcessID);
            if (hProc) {
                ws_mb = luct_proc_working_set_mb(hProc);
                CloseHandle(hProc);
            } else if (!is_known_game) {
                continue;
            }

            if (!is_known_game && ws_mb < 160ULL && pe.th32ProcessID != fg_pid) continue;

            score = ws_mb;
            if (is_known_game) score += 8000ULL;
            if (pe.th32ProcessID == fg_pid) score += 2000ULL;

            if (score > best_score) {
                best_score = score;
                best_pid = pe.th32ProcessID;
                wcsncpy(best_name, pe.szExeFile, MAX_PATH - 1);
                best_name[MAX_PATH - 1] = L'\0';
                if (out_ram_mb) *out_ram_mb = ws_mb;
            }
        } while (Process32NextW(snap, &pe));
    }
    CloseHandle(snap);

    if (best_pid != 0U && out_name && max_name > 0U) {
        wcsncpy(out_name, best_name, max_name - 1);
        out_name[max_name - 1] = L'\0';
    }
    return best_pid;
}

static int luct_recent_has_or_add(uint64_t h) {
    uint32_t i;
    int found = 0;
    EnterCriticalSection(&g_cs);
    for (i = 0U; i < LUCT_RECENT_HASH_CAP; i++) {
        if (g_recent_hashes[i] == h) {
            found = 1;
            break;
        }
    }
    if (!found) {
        g_recent_hashes[g_recent_cursor % LUCT_RECENT_HASH_CAP] = h;
        g_recent_cursor = (g_recent_cursor + 1U) % LUCT_RECENT_HASH_CAP;
    }
    LeaveCriticalSection(&g_cs);
    return found;
}

static void luct_enqueue_file(const WCHAR *path, uint64_t size_bytes, const luct_mw_budget_t *budget) {
    uint64_t h;
    uint32_t next_head;
    uint32_t ring_pos;
    uint8_t is_l2;
    size_t wlen;

    if (!path || size_bytes < 4096ULL) return;
    if (size_bytes > ((uint64_t)budget->l2_max_file_mb * 1024ULL * 1024ULL)) {
        /* Archivos gigantes > umbral: tomar solo ventana inicial por L2 sin saturar */
    }
    wlen = wcslen(path);
    h = luct_mw_fnv1a64(path, wlen * sizeof(WCHAR));
    if (luct_recent_has_or_add(h)) return;

    is_l2 = (size_bytes > ((uint64_t)budget->l1_max_file_kb * 1024ULL)) ? 1U : 0U;

    EnterCriticalSection(&g_cs);
    next_head = (g_job_head + 1U) % LUCT_WARM_QUEUE_CAP;
    if (next_head != g_job_tail) {
        luct_mw_cell_step(&g_master_cell);
        g_tel.cell_ticks++;
        g_tel.last_cell_root9 = g_master_cell.s_root9;

        if (is_l2) {
            ring_pos = luct_mw_route_l2(h, (uint32_t)g_tel.cell_ticks);
            g_tel.l2_ring_cursor = ring_pos;
        } else {
            ring_pos = luct_mw_route_l1(h, (uint32_t)g_tel.cell_ticks);
            g_tel.l1_ring_cursor = ring_pos;
        }

        wcsncpy(g_jobs[g_job_head].path, path, MAX_PATH - 1);
        g_jobs[g_job_head].path[MAX_PATH - 1] = L'\0';
        g_jobs[g_job_head].size_bytes = size_bytes;
        g_jobs[g_job_head].hash64 = h;
        g_jobs[g_job_head].ring_slot = ring_pos;
        g_jobs[g_job_head].is_l2 = is_l2;
        g_job_head = next_head;
    }
    LeaveCriticalSection(&g_cs);
}

static int luct_has_interesting_ext(const WCHAR *name) {
    const WCHAR *dot = wcsrchr(name, L'.');
    if (!dot) return 0;
    if (luct_wcs_icmp(dot, L".dll") == 0) return 1;
    if (luct_wcs_icmp(dot, L".exe") == 0) return 1;
    if (luct_wcs_icmp(dot, L".pak") == 0) return 1;
    if (luct_wcs_icmp(dot, L".ucas") == 0) return 1;
    if (luct_wcs_icmp(dot, L".utoc") == 0) return 1;
    if (luct_wcs_icmp(dot, L".bin") == 0) return 1;
    if (luct_wcs_icmp(dot, L".dat") == 0) return 1;
    if (luct_wcs_icmp(dot, L".wad") == 0) return 1;
    if (luct_wcs_icmp(dot, L".vpk") == 0) return 1;
    if (luct_wcs_icmp(dot, L".cso") == 0) return 1;
    return 0;
}

static void luct_scan_target_files(DWORD pid, const luct_mw_budget_t *budget) {
    HANDLE snap, hProc;
    MODULEENTRY32W me;
    WCHAR exe_path[MAX_PATH];
    DWORD len = MAX_PATH;
    WCHAR *slash;
    uint32_t queued = 0U;

    /* 1. Modulos DLL/EXE cargados en memoria (carril L1 critico) */
    snap = CreateToolhelp32Snapshot(TH32CS_SNAPMODULE | TH32CS_SNAPMODULE32, pid);
    if (snap != INVALID_HANDLE_VALUE) {
        memset(&me, 0, sizeof(me));
        me.dwSize = sizeof(me);
        if (Module32FirstW(snap, &me)) {
            do {
                if (queued >= 24U) break;
                luct_enqueue_file(me.szExePath, (uint64_t)me.modBaseSize, budget);
                queued++;
            } while (Module32NextW(snap, &me));
        }
        CloseHandle(snap);
    }

    /* 2. Carpeta del ejecutable objetivo (activos de juego L1/L2) */
    exe_path[0] = L'\0';
    hProc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
    if (hProc) {
        if (g_pfn_query_proc_name && g_pfn_query_proc_name(hProc, 0U, exe_path, &len)) {
            slash = wcsrchr(exe_path, L'\\');
            if (slash) {
                WCHAR pattern[MAX_PATH + 8];
                WIN32_FIND_DATAW fd;
                HANDLE hFind;
                *slash = L'\0';
                luct_wjoin2(pattern, MAX_PATH + 8, exe_path, L"\\", L"*");
                hFind = FindFirstFileW(pattern, &fd);
                if (hFind != INVALID_HANDLE_VALUE) {
                    uint32_t dir_count = 0U;
                    do {
                        if (dir_count >= 48U) break;
                        if (!(fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) && luct_has_interesting_ext(fd.cFileName)) {
                            WCHAR full[MAX_PATH * 2 + 16];
                            uint64_t fsz = ((uint64_t)fd.nFileSizeHigh << 32) | (uint64_t)fd.nFileSizeLow;
                            size_t n = luct_wjoin2(full, MAX_PATH * 2 + 16, exe_path, L"\\", fd.cFileName);
                            if (n > 0U && n < MAX_PATH) {
                                luct_enqueue_file(full, fsz, budget);
                                dir_count++;
                            }
                        }
                    } while (FindNextFileW(hFind, &fd));
                    FindClose(hFind);
                }
            }
        }
        CloseHandle(hProc);
    }
}

static void luct_warm_single_file(const luct_warm_job_t *job, const luct_mw_budget_t *budget) {
    HANDLE hFile = INVALID_HANDLE_VALUE;
    HANDLE hMap = NULL;
    LPVOID pView = NULL;
    LARGE_INTEGER fsize;
    SIZE_T warm_bytes;
    uint32_t total_budget_mb = budget->l1_budget_mb + budget->l2_budget_mb;
    LARGE_INTEGER freq, t0, t1, t2, t3;
    BYTE sample_buf[65536];
    DWORD bytes_read = 0U;
    double cold_ms = 0.0, warm_ms = 0.0;
    SIZE_T sample_sz = sizeof(sample_buf);

    if (!job || g_cycle_warmed_mb >= total_budget_mb) return;

    hFile = CreateFileW(job->path, GENERIC_READ,
                        FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
                        NULL, OPEN_EXISTING, FILE_FLAG_SEQUENTIAL_SCAN, NULL);
    if (hFile == INVALID_HANDLE_VALUE) return;

    if (!GetFileSizeEx(hFile, &fsize) || fsize.QuadPart < 4096LL) {
        CloseHandle(hFile);
        return;
    }

    warm_bytes = (SIZE_T)fsize.QuadPart;
    if (job->is_l2) {
        SIZE_T cap = (SIZE_T)budget->l2_window_mb * 1024ULL * 1024ULL;
        if (warm_bytes > cap) warm_bytes = cap;
    } else {
        SIZE_T cap = (SIZE_T)budget->l1_max_file_kb * 1024ULL;
        if (warm_bytes > cap) warm_bytes = cap;
    }

    if ((SIZE_T)fsize.QuadPart < sample_sz) {
        sample_sz = (SIZE_T)fsize.QuadPart;
    }

    QueryPerformanceFrequency(&freq);

    /* Lectura 1 (medida real previa a prefetch) */
    QueryPerformanceCounter(&t0);
    if (ReadFile(hFile, sample_buf, (DWORD)sample_sz, &bytes_read, NULL)) {
        QueryPerformanceCounter(&t1);
        cold_ms = ((double)(t1.QuadPart - t0.QuadPart) * 1000.0) / (double)freq.QuadPart;
    }

    /* Precalentamiento en System File Cache via MapViewOfFile + PrefetchVirtualMemory */
    hMap = CreateFileMappingW(hFile, NULL, PAGE_READONLY, 0U, 0U, NULL);
    if (hMap) {
        pView = MapViewOfFile(hMap, FILE_MAP_READ, 0U, 0U, warm_bytes);
        if (pView) {
            if (g_pfn_prefetch) {
                luct_vm_range_entry_t entry;
                entry.VirtualAddress = pView;
                entry.NumberOfBytes = warm_bytes;
                g_pfn_prefetch(GetCurrentProcess(), 1U, &entry, 0U);
            } else {
                volatile BYTE acc = 0;
                const volatile BYTE *vp = (const volatile BYTE *)pView;
                SIZE_T off;
                for (off = 0U; off < warm_bytes; off += LUCT_MW_PAGE_BYTES) {
                    acc ^= vp[off];
                }
                (void)acc;
            }
            UnmapViewOfFile(pView);
        }
        CloseHandle(hMap);
    }

    /* Lectura 2 (medida real tras calentar la cache en RAM) */
    {
        LARGE_INTEGER zero;
        zero.QuadPart = 0LL;
        SetFilePointerEx(hFile, zero, NULL, FILE_BEGIN);
        QueryPerformanceCounter(&t2);
        if (ReadFile(hFile, sample_buf, (DWORD)sample_sz, &bytes_read, NULL)) {
            QueryPerformanceCounter(&t3);
            warm_ms = ((double)(t3.QuadPart - t2.QuadPart) * 1000.0) / (double)freq.QuadPart;
        }
    }

    CloseHandle(hFile);

    g_cycle_warmed_mb += (uint32_t)(warm_bytes / (1024ULL * 1024ULL)) + 1U;

    EnterCriticalSection(&g_cs);
    g_tel.warmed_total_mb += (uint64_t)(warm_bytes / (1024ULL * 1024ULL)) + (warm_bytes >= (1024ULL * 1024ULL) ? 0ULL : 1ULL);
    if (job->is_l2) g_tel.warmed_l2_files++;
    else g_tel.warmed_l1_files++;

    if (cold_ms > 0.0 && warm_ms > 0.0) {
        g_tel.cold_latency_ms = cold_ms;
        g_tel.warm_latency_ms = warm_ms;
        if (cold_ms > warm_ms) {
            g_tel.latency_gain_pct = ((cold_ms - warm_ms) / cold_ms) * 100.0;
        } else {
            g_tel.latency_gain_pct = 0.0;
        }
    }
    LeaveCriticalSection(&g_cs);
}

static DWORD WINAPI luct_ch1_monitor_thread(LPVOID param) {
    DWORD last_pid = 0U;
    uint64_t prev_bytes = 0ULL;
    uint64_t prev_ops = 0ULL;
    DWORD prev_tick = GetTickCount();
    uint32_t scan_round = 0U;
    (void)param;

    while (!InterlockedCompareExchange(&g_stop_req, 0L, 0L)) {
        WCHAR wname[96];
        uint64_t ram_mb = 0ULL;
        DWORD pid;
        luct_mw_budget_t budget;
        DWORD now_tick;
        double dt_sec;

        wname[0] = L'\0';
        pid = luct_detect_best_target(wname, 96U, &ram_mb);

        EnterCriticalSection(&g_cs);
        budget = g_tel.budget;
        LeaveCriticalSection(&g_cs);

        now_tick = GetTickCount();
        dt_sec = (double)(now_tick - prev_tick) / 1000.0;
        if (dt_sec < 0.1) dt_sec = 0.5;

        if (pid != 0U) {
            HANDLE hProc;
            IO_COUNTERS ioc;
            double mb_s = 0.0;
            uint64_t ops_s = 0ULL;
            char uname[96];

            luct_w_to_u8(wname, uname, sizeof(uname));
            hProc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pid);
            if (hProc) {
                memset(&ioc, 0, sizeof(ioc));
                if (GetProcessIoCounters(hProc, &ioc)) {
                    if (pid == last_pid && ioc.ReadTransferCount >= prev_bytes) {
                        mb_s = ((double)(ioc.ReadTransferCount - prev_bytes) / (1024.0 * 1024.0)) / dt_sec;
                        ops_s = (uint64_t)((double)(ioc.ReadOperationCount - prev_ops) / dt_sec);
                    }
                    prev_bytes = ioc.ReadTransferCount;
                    prev_ops = ioc.ReadOperationCount;
                }
                CloseHandle(hProc);
            }

            EnterCriticalSection(&g_cs);
            g_tel.target_found = 1U;
            g_tel.target_pid = (uint32_t)pid;
            snprintf(g_tel.target_name, sizeof(g_tel.target_name), "%s", uname);
            g_tel.read_mb_per_sec = mb_s;
            g_tel.read_ops_per_sec = ops_s;
            g_tel.target_ram_mb = ram_mb;
            LeaveCriticalSection(&g_cs);

            if (pid != last_pid || (scan_round % 6U) == 0U) {
                if (pid != last_pid) {
                    EnterCriticalSection(&g_cs);
                    memset(g_recent_hashes, 0, sizeof(g_recent_hashes));
                    g_cycle_warmed_mb = 0U;
                    LeaveCriticalSection(&g_cs);
                    luct_set_status("Canal 1 enlazo el proceso activo y calibro anillos L1/L2.");
                }
                luct_scan_target_files(pid, &budget);
            }
            last_pid = pid;
        } else {
            EnterCriticalSection(&g_cs);
            g_tel.target_found = 0U;
            g_tel.target_pid = 0U;
            snprintf(g_tel.target_name, sizeof(g_tel.target_name), "Esperando juego o app...");
            g_tel.read_mb_per_sec = 0.0;
            g_tel.read_ops_per_sec = 0ULL;
            g_tel.target_ram_mb = 0ULL;
            g_tel.boost_applied = 0U;
            g_tel.io_prio_applied = 0U;
            LeaveCriticalSection(&g_cs);
            last_pid = 0U;
            luct_set_status("Canal 1 en espera: abre tu juego para enganche automatico.");
        }

        prev_tick = now_tick;
        scan_round++;

        /* Actualiza RAM disponible en vivo */
        if ((scan_round % 4U) == 0U) {
            luct_hw_profile_t fresh_hw;
            luct_mw_budget_t fresh_b;
            luct_win_probe_hardware(&fresh_hw, &fresh_b);
            EnterCriticalSection(&g_cs);
            g_tel.hw = fresh_hw;
            g_tel.budget = fresh_b;
            LeaveCriticalSection(&g_cs);
        }

        Sleep(budget.scan_interval_ms > 0U ? budget.scan_interval_ms : 500U);
    }

    return 0U;
}

static DWORD WINAPI luct_ch2_actuator_thread(LPVOID param) {
    DWORD last_boosted = 0U;
    (void)param;

    while (!InterlockedCompareExchange(&g_stop_req, 0L, 0L)) {
        DWORD target_pid = 0U;
        luct_mw_budget_t budget;
        luct_warm_job_t job;
        int has_job = 0;

        EnterCriticalSection(&g_cs);
        target_pid = (DWORD)g_tel.target_pid;
        budget = g_tel.budget;
        if (g_job_tail != g_job_head) {
            job = g_jobs[g_job_tail];
            g_job_tail = (g_job_tail + 1U) % LUCT_WARM_QUEUE_CAP;
            has_job = 1;
        }
        LeaveCriticalSection(&g_cs);

        if (target_pid != 0U && target_pid != last_boosted) {
            uint8_t cpu_ok = 0U, io_ok = 0U;
            luct_apply_process_boost(target_pid, &cpu_ok, &io_ok);
            EnterCriticalSection(&g_cs);
            g_tel.boost_applied = cpu_ok;
            g_tel.io_prio_applied = io_ok;
            LeaveCriticalSection(&g_cs);
            last_boosted = target_pid;
            if (cpu_ok) {
                luct_set_status("Canal 2 activo: prioridad CPU/E/S y cache L1/L2 en marcha.");
            }
        } else if (target_pid == 0U && last_boosted != 0U) {
            luct_restore_boosted_process();
            last_boosted = 0U;
        }

        if (has_job) {
            luct_warm_single_file(&job, &budget);
            Sleep(15U);
        } else {
            Sleep(120U);
        }
    }

    luct_restore_boosted_process();
    return 0U;
}

int luct_win_engine_start(void) {
    luct_hw_profile_t hw;
    luct_mw_budget_t budget;

    luct_ensure_cs();
    luct_resolve_apis();
    luct_mw_init_tables();

    if (InterlockedCompareExchange(&g_running, 0L, 0L) != 0L) {
        return 0;
    }

    luct_win_probe_hardware(&hw, &budget);

    EnterCriticalSection(&g_cs);
    memset(&g_tel, 0, sizeof(g_tel));
    memset(g_jobs, 0, sizeof(g_jobs));
    memset(g_recent_hashes, 0, sizeof(g_recent_hashes));
    g_job_head = 0U;
    g_job_tail = 0U;
    g_recent_cursor = 0U;
    g_cycle_warmed_mb = 0U;
    luct_mw_cell_init(&g_master_cell, 1U, 4U, 2U, 0U, 8U, 1U, 5U);
    g_tel.active = 1U;
    g_tel.hw = hw;
    g_tel.budget = budget;
    g_tel.last_cell_root9 = g_master_cell.s_root9;
    snprintf(g_tel.target_name, sizeof(g_tel.target_name), "Buscando proceso activo...");
    snprintf(g_tel.status_line, sizeof(g_tel.status_line),
             "Motor LUCT encendido (%s). Esperando juego.", luct_mw_tier_label(budget.tier));
    LeaveCriticalSection(&g_cs);

    InterlockedExchange(&g_stop_req, 0L);
    InterlockedExchange(&g_running, 1L);
    luct_win_audit_set_phase(LUCT_PHASE_ACTIVE);

    g_ch1_thread = CreateThread(NULL, 0U, luct_ch1_monitor_thread, NULL, 0U, NULL);
    g_ch2_thread = CreateThread(NULL, 0U, luct_ch2_actuator_thread, NULL, 0U, NULL);
    if (!g_ch1_thread || !g_ch2_thread) {
        luct_win_engine_stop();
        return -1;
    }
    return 0;
}

void luct_win_engine_stop(void) {
    HANDLE handles[2];
    DWORD count = 0U;

    luct_ensure_cs();
    if (InterlockedCompareExchange(&g_running, 0L, 0L) == 0L) {
        return;
    }

    InterlockedExchange(&g_stop_req, 1L);
    if (g_ch1_thread) handles[count++] = g_ch1_thread;
    if (g_ch2_thread) handles[count++] = g_ch2_thread;
    if (count > 0U) {
        WaitForMultipleObjects(count, handles, TRUE, 3000U);
    }
    if (g_ch1_thread) { CloseHandle(g_ch1_thread); g_ch1_thread = NULL; }
    if (g_ch2_thread) { CloseHandle(g_ch2_thread); g_ch2_thread = NULL; }

    luct_restore_boosted_process();
    InterlockedExchange(&g_running, 0L);
    luct_win_audit_set_phase(LUCT_PHASE_POST_OFF);

    EnterCriticalSection(&g_cs);
    g_tel.active = 0U;
    g_tel.boost_applied = 0U;
    g_tel.io_prio_applied = 0U;
    snprintf(g_tel.status_line, sizeof(g_tel.status_line),
             "LUCT apagado. Prioridades restauradas limpiamente.");
    LeaveCriticalSection(&g_cs);
}

int luct_win_engine_is_running(void) {
    return InterlockedCompareExchange(&g_running, 0L, 0L) ? 1 : 0;
}

void luct_win_get_telemetry(luct_mw_telemetry_t *out) {
    if (!out) return;
    luct_ensure_cs();
    EnterCriticalSection(&g_cs);
    *out = g_tel;
    LeaveCriticalSection(&g_cs);
}

/* ----------------------------------------------------------------------------
 * SENSOR PASIVO CIEGO WINDOWS (GETSYSTEMTIMES + TOP PROCESOS)
 * ---------------------------------------------------------------------------- */

#define LUCT_PID_TRACK_CAP 256U

typedef struct {
    DWORD    pid;
    uint64_t last_cpu_100ns;
    DWORD    last_pf;
    uint64_t last_read_bytes;
    uint8_t  seen;
} luct_pid_hist_t;

static luct_pid_hist_t g_pid_hist[LUCT_PID_TRACK_CAP];
static uint64_t        g_sys_prev_idle = 0ULL;
static uint64_t        g_sys_prev_kern = 0ULL;
static uint64_t        g_sys_prev_user = 0ULL;
static DWORD           g_audit_prev_tick = 0U;
static int             g_audit_baseline_ready = 0;

static uint64_t luct_ft_to_u64(FILETIME ft) {
    ULARGE_INTEGER ul;
    ul.LowPart = ft.dwLowDateTime;
    ul.HighPart = ft.dwHighDateTime;
    return (uint64_t)ul.QuadPart;
}

static luct_pid_hist_t *luct_find_or_alloc_hist(DWORD pid) {
    uint32_t i;
    int free_idx = -1;
    for (i = 0U; i < LUCT_PID_TRACK_CAP; i++) {
        if (g_pid_hist[i].seen && g_pid_hist[i].pid == pid) {
            return &g_pid_hist[i];
        }
        if (!g_pid_hist[i].seen && free_idx < 0) {
            free_idx = (int)i;
        }
    }
    if (free_idx >= 0) {
        memset(&g_pid_hist[free_idx], 0, sizeof(g_pid_hist[free_idx]));
        g_pid_hist[free_idx].pid = pid;
        g_pid_hist[free_idx].seen = 1U;
        return &g_pid_hist[free_idx];
    }
    return NULL;
}

static void luct_collect_win_snapshot(int record_sample) {
    FILETIME ft_i, ft_k, ft_u;
    uint64_t cur_i = 0ULL, cur_k = 0ULL, cur_u = 0ULL;
    double sys_cpu = 0.0;
    MEMORYSTATUSEX ms;
    uint64_t ram_used_mb = 0ULL, ram_avail_mb = 0ULL;
    DWORD now_tick = GetTickCount();
    double dt_sec;
    SYSTEM_INFO si;
    uint32_t ncpu;
    HANDLE snap;
    PROCESSENTRY32W pe;
    luct_audit_proc_point_t candidates[48];
    uint32_t cand_count = 0U;
    uint32_t i, j;

    if (!GetSystemTimes(&ft_i, &ft_k, &ft_u)) return;
    cur_i = luct_ft_to_u64(ft_i);
    cur_k = luct_ft_to_u64(ft_k);
    cur_u = luct_ft_to_u64(ft_u);

    GetSystemInfo(&si);
    ncpu = si.dwNumberOfProcessors > 0U ? (uint32_t)si.dwNumberOfProcessors : 1U;
    dt_sec = g_audit_baseline_ready ? ((double)(now_tick - g_audit_prev_tick) / 1000.0) : 1.0;
    if (dt_sec < 0.1) dt_sec = 0.5;

    if (g_audit_baseline_ready) {
        uint64_t di = (cur_i >= g_sys_prev_idle) ? (cur_i - g_sys_prev_idle) : 0ULL;
        uint64_t dk = (cur_k >= g_sys_prev_kern) ? (cur_k - g_sys_prev_kern) : 0ULL;
        uint64_t du = (cur_u >= g_sys_prev_user) ? (cur_u - g_sys_prev_user) : 0ULL;
        uint64_t dtot = dk + du;
        if (dtot > 0ULL && dtot >= di) {
            sys_cpu = ((double)(dtot - di) * 100.0) / (double)dtot;
        }
    }

    g_sys_prev_idle = cur_i;
    g_sys_prev_kern = cur_k;
    g_sys_prev_user = cur_u;
    g_audit_prev_tick = now_tick;

    memset(&ms, 0, sizeof(ms));
    ms.dwLength = sizeof(ms);
    if (GlobalMemoryStatusEx(&ms)) {
        uint64_t tot = (uint64_t)(ms.ullTotalPhys / (1024ULL * 1024ULL));
        ram_avail_mb = (uint64_t)(ms.ullAvailPhys / (1024ULL * 1024ULL));
        ram_used_mb = (tot >= ram_avail_mb) ? (tot - ram_avail_mb) : 0ULL;
    }

    snap = CreateToolhelp32Snapshot(TH32CS_SNAPPROCESS, 0U);
    if (snap != INVALID_HANDLE_VALUE) {
        memset(&pe, 0, sizeof(pe));
        pe.dwSize = sizeof(pe);
        if (Process32FirstW(snap, &pe)) {
            do {
                HANDLE hProc;
                FILETIME ct, et, kt, ut;
                luct_proc_mem_counters_t pmc;
                IO_COUNTERS ioc;
                uint64_t cpu_100ns = 0ULL;
                uint64_t ram_mb = 0ULL;
                DWORD pf_cnt = 0U;
                uint64_t read_bytes = 0ULL;
                luct_pid_hist_t *hist;
                double proc_cpu = 0.0, pf_s = 0.0, read_mbs = 0.0;

                if (pe.th32ProcessID == 0U) continue;
                hProc = OpenProcess(PROCESS_QUERY_LIMITED_INFORMATION, FALSE, pe.th32ProcessID);
                if (!hProc) continue;

                if (GetProcessTimes(hProc, &ct, &et, &kt, &ut)) {
                    cpu_100ns = luct_ft_to_u64(kt) + luct_ft_to_u64(ut);
                }
                if (g_pfn_mem_info) {
                    memset(&pmc, 0, sizeof(pmc));
                    pmc.cb = sizeof(pmc);
                    if (g_pfn_mem_info(hProc, &pmc, sizeof(pmc))) {
                        ram_mb = (uint64_t)(pmc.WorkingSetSize / (1024ULL * 1024ULL));
                        pf_cnt = pmc.PageFaultCount;
                    }
                }
                memset(&ioc, 0, sizeof(ioc));
                if (GetProcessIoCounters(hProc, &ioc)) {
                    read_bytes = ioc.ReadTransferCount;
                }
                CloseHandle(hProc);

                hist = luct_find_or_alloc_hist(pe.th32ProcessID);
                if (hist && g_audit_baseline_ready) {
                    if (cpu_100ns >= hist->last_cpu_100ns) {
                        uint64_t dc = cpu_100ns - hist->last_cpu_100ns;
                        double wall_100ns = dt_sec * 1e7 * (double)ncpu;
                        if (wall_100ns > 0.0) proc_cpu = ((double)dc * 100.0) / wall_100ns;
                        if (proc_cpu > 100.0) proc_cpu = 100.0;
                    }
                    if (pf_cnt >= hist->last_pf) {
                        pf_s = (double)(pf_cnt - hist->last_pf) / dt_sec;
                    }
                    if (read_bytes >= hist->last_read_bytes) {
                        read_mbs = ((double)(read_bytes - hist->last_read_bytes) / (1024.0 * 1024.0)) / dt_sec;
                    }
                }
                if (hist) {
                    hist->last_cpu_100ns = cpu_100ns;
                    hist->last_pf = pf_cnt;
                    hist->last_read_bytes = read_bytes;
                }

                if (record_sample && (proc_cpu >= 0.1 || ram_mb >= 60ULL)) {
                    luct_audit_proc_point_t pt;
                    memset(&pt, 0, sizeof(pt));
                    luct_w_to_u8(pe.szExeFile, pt.name, sizeof(pt.name));
                    pt.cpu_pct = proc_cpu;
                    pt.ram_mb = ram_mb;
                    pt.pf_per_sec = pf_s;
                    pt.read_mb_s = read_mbs;

                    if (cand_count < 48U) {
                        candidates[cand_count++] = pt;
                    } else {
                        /* reemplaza el menor si supera score */
                        uint32_t min_i = 0U;
                        double min_sc = 1e18;
                        double sc_new = pt.cpu_pct * 10.0 + (double)pt.ram_mb * 0.01;
                        for (i = 0U; i < cand_count; i++) {
                            double sc = candidates[i].cpu_pct * 10.0 + (double)candidates[i].ram_mb * 0.01;
                            if (sc < min_sc) { min_sc = sc; min_i = i; }
                        }
                        if (sc_new > min_sc) candidates[min_i] = pt;
                    }
                }
            } while (Process32NextW(snap, &pe));
        }
        CloseHandle(snap);
    }

    if (!record_sample || !g_audit_baseline_ready) {
        g_audit_baseline_ready = 1;
        return;
    }

    /* Ordena de mayor a menor por impacto */
    for (i = 0U; i < cand_count; i++) {
        for (j = i + 1U; j < cand_count; j++) {
            double si_v = candidates[i].cpu_pct * 10.0 + (double)candidates[i].ram_mb * 0.01;
            double sj_v = candidates[j].cpu_pct * 10.0 + (double)candidates[j].ram_mb * 0.01;
            if (sj_v > si_v) {
                luct_audit_proc_point_t tmp = candidates[i];
                candidates[i] = candidates[j];
                candidates[j] = tmp;
            }
        }
    }

    {
        SYSTEMTIME st;
        char hms[24];
        GetLocalTime(&st);
        snprintf(hms, sizeof(hms), "%02u:%02u:%02u",
                 (unsigned)(st.wHour % 24U),
                 (unsigned)(st.wMinute % 60U),
                 (unsigned)(st.wSecond % 60U));
        EnterCriticalSection(&g_cs);
        luct_audit_core_record(hms, sys_cpu, ram_used_mb, ram_avail_mb,
                               candidates, (cand_count < LUCT_AUDIT_TOP_N) ? cand_count : LUCT_AUDIT_TOP_N);
        LeaveCriticalSection(&g_cs);
    }
}

void luct_win_audit_init(void) {
    luct_ensure_cs();
    luct_resolve_apis();
    EnterCriticalSection(&g_cs);
    luct_audit_core_reset();
    memset(g_pid_hist, 0, sizeof(g_pid_hist));
    g_audit_baseline_ready = 0;
    LeaveCriticalSection(&g_cs);
    luct_collect_win_snapshot(0);
}

void luct_win_audit_set_phase(luct_audit_phase_t phase) {
    luct_ensure_cs();
    EnterCriticalSection(&g_cs);
    g_audit.current_phase = phase;
    LeaveCriticalSection(&g_cs);
}

void luct_win_audit_sample_tick(void) {
    luct_ensure_cs();
    luct_resolve_apis();
    luct_collect_win_snapshot(1);
}

void luct_win_audit_get_summary(luct_audit_summary_t *out) {
    if (!out) return;
    luct_ensure_cs();
    EnterCriticalSection(&g_cs);
    luct_audit_core_fill_summary(out);
    LeaveCriticalSection(&g_cs);
}

int luct_win_audit_export_txt(const char *optional_path_u8, char *out_saved_path_u8, size_t max_out) {
    WCHAR wpath[MAX_PATH * 2];
    FILE *fp = NULL;
    luct_hw_profile_t hw;
    luct_mw_budget_t budget;

    luct_ensure_cs();
    luct_win_probe_hardware(&hw, &budget);

    if (optional_path_u8 && optional_path_u8[0]) {
        MultiByteToWideChar(CP_UTF8, 0, optional_path_u8, -1, wpath, (int)(MAX_PATH * 2));
        fp = _wfopen(wpath, L"wb");
    } else {
        WCHAR exe_dir[MAX_PATH];
        SYSTEMTIME st;
        WCHAR *slash;
        char fname_a[64];
        WCHAR fname_w[64];
        DWORD n = GetModuleFileNameW(NULL, exe_dir, MAX_PATH);
        if (n == 0U || n >= MAX_PATH) {
            wcscpy(exe_dir, L".");
        } else {
            slash = wcsrchr(exe_dir, L'\\');
            if (slash) *slash = L'\0';
        }
        GetLocalTime(&st);
        snprintf(fname_a, sizeof(fname_a), "LUCT_Auditoria_%04u%02u%02u_%02u%02u%02u.txt",
                 (unsigned)(st.wYear % 10000U),
                 (unsigned)(st.wMonth % 13U),
                 (unsigned)(st.wDay % 32U),
                 (unsigned)(st.wHour % 24U),
                 (unsigned)(st.wMinute % 60U),
                 (unsigned)(st.wSecond % 60U));
        MultiByteToWideChar(CP_UTF8, 0, fname_a, -1, fname_w, 64);
        luct_wjoin2(wpath, MAX_PATH * 2, exe_dir, L"\\", fname_w);
        fp = _wfopen(wpath, L"wb");
        if (!fp) {
            WCHAR temp_dir[MAX_PATH];
            DWORD tlen = GetTempPathW(MAX_PATH, temp_dir);
            if (tlen > 0U && tlen < MAX_PATH) {
                if (temp_dir[tlen - 1U] == L'\\') temp_dir[tlen - 1U] = L'\0';
                luct_wjoin2(wpath, MAX_PATH * 2, temp_dir, L"\\", fname_w);
                fp = _wfopen(wpath, L"wb");
            }
        }
    }

    if (!fp) return -1;

    EnterCriticalSection(&g_cs);
    luct_audit_core_write_fp(fp, &hw, &budget);
    LeaveCriticalSection(&g_cs);
    fclose(fp);

    if (out_saved_path_u8 && max_out > 0U) {
        luct_w_to_u8(wpath, out_saved_path_u8, max_out);
    }
    return 0;
}

#else /* POSIX / Linux verificacion de banco C99 */

#include <unistd.h>

static luct_mw_telemetry_t g_posix_tel;
static int                 g_posix_running = 0;

int luct_win_probe_hardware(luct_hw_profile_t *out_hw, luct_mw_budget_t *out_budget) {
    luct_hw_profile_t hw;
    long ncpu = sysconf(_SC_NPROCESSORS_ONLN);
    long pages = sysconf(_SC_PHYS_PAGES);
    long psize = sysconf(_SC_PAGESIZE);

    memset(&hw, 0, sizeof(hw));
    hw.cpu_threads = (ncpu > 0L) ? (uint32_t)ncpu : 4U;
    hw.page_size_bytes = (psize > 0L) ? (uint32_t)psize : 4096U;
    if (pages > 0L && psize > 0L) {
        hw.ram_total_mb = ((uint64_t)pages * (uint64_t)psize) / (1024ULL * 1024ULL);
    } else {
        hw.ram_total_mb = 8192ULL;
    }
    hw.ram_avail_mb = hw.ram_total_mb / 2ULL;
    hw.drive_letter = '/';
    snprintf(hw.cpu_name, sizeof(hw.cpu_name), "POSIX Testbench Host");

    if (out_hw) *out_hw = hw;
    if (out_budget) luct_mw_compute_budget(&hw, out_budget);
    return 0;
}

int luct_win_engine_start(void) {
    luct_mw_init_tables();
    memset(&g_posix_tel, 0, sizeof(g_posix_tel));
    luct_win_probe_hardware(&g_posix_tel.hw, &g_posix_tel.budget);
    g_posix_tel.active = 1U;
    g_posix_running = 1;
    snprintf(g_posix_tel.status_line, sizeof(g_posix_tel.status_line), "Simulacion POSIX activa.");
    return 0;
}

void luct_win_engine_stop(void) {
    g_posix_tel.active = 0U;
    g_posix_running = 0;
}

int luct_win_engine_is_running(void) {
    return g_posix_running;
}

void luct_win_get_telemetry(luct_mw_telemetry_t *out) {
    if (out) *out = g_posix_tel;
}

void luct_win_audit_init(void) {
    luct_audit_core_reset();
}

void luct_win_audit_set_phase(luct_audit_phase_t phase) {
    g_audit.current_phase = phase;
}

void luct_win_audit_sample_tick(void) {
    luct_audit_proc_point_t sim[2];
    double cpu_val = (g_audit.current_phase == LUCT_PHASE_ACTIVE) ? 4.2 : 18.5;
    memset(sim, 0, sizeof(sim));
    snprintf(sim[0].name, sizeof(sim[0].name), "chrome.exe");
    sim[0].cpu_pct = (g_audit.current_phase == LUCT_PHASE_ACTIVE) ? 2.5 : 14.0;
    sim[0].ram_mb = 820ULL;
    sim[0].pf_per_sec = (g_audit.current_phase == LUCT_PHASE_ACTIVE) ? 12.0 : 190.0;
    snprintf(sim[1].name, sizeof(sim[1].name), "GoWR.exe");
    sim[1].cpu_pct = (g_audit.current_phase == LUCT_PHASE_ACTIVE) ? 41.0 : 48.0;
    sim[1].ram_mb = 4200ULL;
    sim[1].pf_per_sec = (g_audit.current_phase == LUCT_PHASE_ACTIVE) ? 4.0 : 85.0;
    luct_audit_core_record("12:00:00", cpu_val, 5200ULL, 6725ULL, sim, 2U);
}

void luct_win_audit_get_summary(luct_audit_summary_t *out) {
    luct_audit_core_fill_summary(out);
}

int luct_win_audit_export_txt(const char *optional_path_u8, char *out_saved_path_u8, size_t max_out) {
    const char *path = (optional_path_u8 && optional_path_u8[0]) ? optional_path_u8 : "luct_audit_test.txt";
    FILE *fp = fopen(path, "w");
    luct_hw_profile_t hw;
    luct_mw_budget_t budget;
    if (!fp) return -1;
    luct_win_probe_hardware(&hw, &budget);
    luct_audit_core_write_fp(fp, &hw, &budget);
    fclose(fp);
    if (out_saved_path_u8 && max_out > 0U) {
        snprintf(out_saved_path_u8, max_out, "%s", path);
    }
    return 0;
}

#endif
