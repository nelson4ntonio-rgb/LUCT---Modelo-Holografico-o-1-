/* ============================================================================
 * LUCT CELULA 9 - INTERFAZ GRAFICA NATIVA WIN32 (SIN DRIVERS NI OCULTAMIENTO)
 * ----------------------------------------------------------------------------
 * - Cero dependencias de WinFsp o discos virtuales Z:.
 * - Procesamiento en hilo trabajador separado (la ventana nunca se congela).
 * - Nunca se oculta ni se cierra al operar: log visible en vivo + barra real.
 * - Instancia unica con CreateMutexW (Local\LUCT_Celula9_SingleInstance).
 * ============================================================================ */

#include "luct_cell_core.h"

#ifdef _WIN32

#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0A00
#endif
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <commctrl.h>
#include <commdlg.h>
#include <shellapi.h>
#include <objbase.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <wchar.h>

#define LUCT_C9_CLASS          L"LUCTCelula9MainWnd"
#define LUCT_C9_MUTEX          L"Local\\LUCT_Celula9_SingleInstance"
#define LUCT_C9_W              780
#define LUCT_C9_H              660
#define LUCT_C9_MAX_FILES_UI   256U
#define LUCT_PAYPAL_URL        L"https://www.paypal.com/donate/?business=nelson4ntonio%40gmail.com&no_recurring=0&currency_code=USD"

#define WM_APP_LOG             (WM_APP + 10)
#define WM_APP_PROGRESS        (WM_APP + 11)
#define WM_APP_JOB_DONE        (WM_APP + 12)

#define IDC_EDIT_VAULT         101
#define IDC_BTN_PICK_VAULT     102
#define IDC_BTN_STORE_FILE     103
#define IDC_BTN_RESTORE_FILE   104
#define IDC_BTN_VERIFY_ALL     105
#define IDC_BTN_SELFTEST       106
#define IDC_BTN_PIPE_TOGGLE    107
#define IDC_BTN_PAYPAL         108
#define IDC_LIST_FILES         109
#define IDC_PROGRESS_BAR       110
#define IDC_EDIT_LOG           111

#define COL_BG                 RGB(13, 18, 28)
#define COL_CARD               RGB(21, 29, 44)
#define COL_INPUT              RGB(16, 23, 36)
#define COL_BORDER             RGB(42, 60, 92)
#define COL_TEXT               RGB(232, 240, 252)
#define COL_MUTED              RGB(148, 163, 184)
#define COL_CYAN               RGB(56, 189, 248)
#define COL_EMERALD            RGB(16, 185, 129)
#define COL_AMBER              RGB(245, 158, 11)
#define COL_PAYPAL             RGB(0, 112, 186)

typedef enum {
    JOB_STORE = 1,
    JOB_RESTORE = 2,
    JOB_VERIFY = 3,
    JOB_SELFTEST = 4
} luct_job_type_t;

typedef struct {
    luct_job_type_t type;
    char            vault_u8[LUCT_CELL9_PATH_MAX];
    char            src_or_dst_u8[LUCT_CELL9_PATH_MAX];
    uint32_t        file_index;
} luct_worker_job_t;

static HINSTANCE              g_hinst = NULL;
static HWND                   g_hwnd = NULL;
static HWND                   g_edit_vault = NULL;
static HWND                   g_btn_pick_vault = NULL;
static HWND                   g_btn_store = NULL;
static HWND                   g_btn_restore = NULL;
static HWND                   g_btn_verify = NULL;
static HWND                   g_btn_selftest = NULL;
static HWND                   g_btn_pipe = NULL;
static HWND                   g_btn_paypal = NULL;
static HWND                   g_list_files = NULL;
static HWND                   g_progress = NULL;
static HWND                   g_edit_log = NULL;
static HICON                  g_hicon = NULL;
static HBRUSH                 g_br_bg = NULL;
static HBRUSH                 g_br_input = NULL;
static HFONT                  g_f_title = NULL;
static HFONT                  g_f_sub = NULL;
static HFONT                  g_f_bold = NULL;
static HFONT                  g_f_mono = NULL;
static HFONT                  g_f_metric = NULL;

static luct_node_stats_t      g_stats;
static luct_vault_file_info_t g_files[LUCT_C9_MAX_FILES_UI];
static uint32_t               g_file_count = 0U;
static volatile LONG          g_busy = 0L;
static volatile LONG          g_pipe_running = 0L;
static volatile LONG          g_pipe_stop = 0L;
static HANDLE                 g_pipe_thread = NULL;

static void luct_w_to_u8(const WCHAR *w, char *out_u8, int max_bytes) {
    if (!w || !out_u8 || max_bytes <= 0) return;
    out_u8[0] = '\0';
    WideCharToMultiByte(CP_UTF8, 0, w, -1, out_u8, max_bytes, NULL, NULL);
}

static void luct_u8_to_w(const char *u8, WCHAR *out_w, int max_chars) {
    if (!u8 || !out_w || max_chars <= 0) return;
    out_w[0] = L'\0';
    MultiByteToWideChar(CP_UTF8, 0, u8, -1, out_w, max_chars);
}

static void luct_post_log_u8(const char *msg_u8) {
    size_t len;
    char *copy;
    if (!g_hwnd || !msg_u8) return;
    len = strlen(msg_u8);
    copy = (char *)malloc(len + 1U);
    if (copy) {
        memcpy(copy, msg_u8, len + 1U);
        if (!PostMessageW(g_hwnd, WM_APP_LOG, 0, (LPARAM)copy)) {
            free(copy);
        }
    }
}

static void luct_append_log_w(const WCHAR *line) {
    int len;
    if (!g_edit_log || !line) return;
    len = GetWindowTextLengthW(g_edit_log);
    if (len > 24000) {
        SetWindowTextW(g_edit_log, L"");
        len = 0;
    }
    SendMessageW(g_edit_log, EM_SETSEL, (WPARAM)len, (LPARAM)len);
    SendMessageW(g_edit_log, EM_REPLACESEL, FALSE, (LPARAM)line);
    SendMessageW(g_edit_log, EM_REPLACESEL, FALSE, (LPARAM)L"\r\n");
}

static HICON luct_create_toroidal_icon(void) {
    BITMAPV5HEADER bi;
    HDC hdc;
    HBITMAP hbm_c = NULL, hbm_m = NULL;
    uint32_t *px = NULL;
    ICONINFO ii;
    HICON ico = NULL;
    int x, y;

    memset(&bi, 0, sizeof(bi));
    bi.bV5Size = sizeof(BITMAPV5HEADER);
    bi.bV5Width = 32;
    bi.bV5Height = -32;
    bi.bV5Planes = 1;
    bi.bV5BitCount = 32;
    bi.bV5Compression = BI_BITFIELDS;
    bi.bV5RedMask   = 0x00FF0000U;
    bi.bV5GreenMask = 0x0000FF00U;
    bi.bV5BlueMask  = 0x000000FFU;
    bi.bV5AlphaMask = 0xFF000000U;

    hdc = GetDC(NULL);
    hbm_c = CreateDIBSection(hdc, (BITMAPINFO *)&bi, DIB_RGB_COLORS, (void **)&px, NULL, 0);
    ReleaseDC(NULL, hdc);
    hbm_m = CreateBitmap(32, 32, 1, 1, NULL);

    if (hbm_c && hbm_m && px) {
        for (y = 0; y < 32; y++) {
            for (x = 0; x < 32; x++) {
                int dx = x - 16, dy = y - 16, r2 = dx * dx + dy * dy;
                uint32_t c = 0x00000000U;
                if (r2 <= 225) {
                    c = 0xFF0D121CU;
                    if (r2 >= 144 && r2 <= 196) c = 0xFF38BDF8U;
                    else if (r2 >= 49 && r2 <= 81) c = 0xFF10B981U;
                    else if (r2 <= 16) c = 0xFFF59E0BU;
                }
                px[y * 32 + x] = c;
            }
        }
        memset(&ii, 0, sizeof(ii));
        ii.fIcon = TRUE;
        ii.hbmColor = hbm_c;
        ii.hbmMask = hbm_m;
        ico = CreateIconIndirect(&ii);
    }
    if (hbm_c) DeleteObject(hbm_c);
    if (hbm_m) DeleteObject(hbm_m);
    return ico;
}

static void luct_refresh_vault_ui(void) {
    WCHAR wvault[LUCT_CELL9_PATH_MAX];
    char u8vault[LUCT_CELL9_PATH_MAX];
    uint32_t total = 0U;
    uint32_t i;

    GetWindowTextW(g_edit_vault, wvault, (int)LUCT_CELL9_PATH_MAX);
    luct_w_to_u8(wvault, u8vault, (int)LUCT_CELL9_PATH_MAX);

    memset(&g_stats, 0, sizeof(g_stats));
    g_file_count = 0U;
    if (luct_vault_list_files(u8vault, g_files, LUCT_C9_MAX_FILES_UI, &total, &g_stats) == 0) {
        g_file_count = (total < LUCT_C9_MAX_FILES_UI) ? total : LUCT_C9_MAX_FILES_UI;
    }

    SendMessageW(g_list_files, LB_RESETCONTENT, 0, 0);
    for (i = 0U; i < g_file_count; i++) {
        WCHAR wname[LUCT_VAULT_MAX_NAME];
        WCHAR row[LUCT_VAULT_MAX_NAME + 128];
        luct_u8_to_w(g_files[i].name_utf8, wname, (int)LUCT_VAULT_MAX_NAME);
        swprintf_s(row, LUCT_VAULT_MAX_NAME + 128,
                   L"[%u] %s  (%llu B | %u bloques | %u dedup 3->6)",
                   g_files[i].file_index,
                   wname,
                   (unsigned long long)g_files[i].original_size,
                   g_files[i].block_count,
                   g_files[i].dedup_blocks);
        SendMessageW(g_list_files, LB_ADDSTRING, 0, (LPARAM)row);
    }
    if (g_file_count > 0U) {
        SendMessageW(g_list_files, LB_SETCURSEL, 0, 0);
    }
    InvalidateRect(g_hwnd, NULL, FALSE);
}

static void luct_set_buttons_enabled(BOOL enabled) {
    EnableWindow(g_btn_pick_vault, enabled);
    EnableWindow(g_btn_store, enabled);
    EnableWindow(g_btn_restore, enabled);
    EnableWindow(g_btn_verify, enabled);
    EnableWindow(g_btn_selftest, enabled);
}

static void luct_job_progress_cb(uint64_t done, uint64_t total, void *ctx) {
    WPARAM pct = 100U;
    (void)ctx;
    if (total > 0ULL) {
        pct = (WPARAM)((done * 100ULL) / total);
        if (pct > 100U) pct = 100U;
    }
    if (g_hwnd) {
        PostMessageW(g_hwnd, WM_APP_PROGRESS, pct, 0);
    }
}

static DWORD WINAPI luct_worker_proc(LPVOID param) {
    luct_worker_job_t *job = (luct_worker_job_t *)param;
    luct_node_stats_t st;
    int rc = 0;
    char msg[512];

    memset(&st, 0, sizeof(st));
    if (job->type == JOB_STORE) {
        luct_post_log_u8("[NODO 1->2->CELULA 9] Procesando archivo bloque a bloque (Z7* biyectivo)...");
        rc = luct_vault_store_file(job->vault_u8, job->src_or_dst_u8, NULL, &st, luct_job_progress_cb, NULL);
        if (rc == 0) {
            snprintf(msg, sizeof(msg),
                     "GUARDADO OK -> Unicos Cel9=%u | Hits Nodo1(3->6)=%llu | Paridad T0 bits_in=%llu == bits_cel9=%llu",
                     st.unique_blocks_cell9,
                     (unsigned long long)st.node1_dedup_hits,
                     (unsigned long long)st.total_bits_in,
                     (unsigned long long)st.total_bits_cell9);
        } else {
            snprintf(msg, sizeof(msg), "ERROR al guardar en Celula 9 (codigo=%d)", rc);
        }
        luct_post_log_u8(msg);
    } else if (job->type == JOB_RESTORE) {
        luct_post_log_u8("[CELULA 9->NODO 3] Reconstruyendo archivo (857 inverso + espejo metrico)...");
        rc = luct_vault_restore_file(job->vault_u8, job->file_index, job->src_or_dst_u8, &st, luct_job_progress_cb, NULL);
        if (rc == 0) {
            snprintf(msg, sizeof(msg),
                     "RECONSTRUCCION 100%% EXACTA -> Espejos verificados=%llu | bits_out=%llu == bits_in=%llu",
                     (unsigned long long)st.node3_mirror_ok,
                     (unsigned long long)st.total_bits_out,
                     (unsigned long long)st.total_bits_in);
        } else {
            snprintf(msg, sizeof(msg), "ERROR al reconstruir archivo (codigo=%d)", rc);
        }
        luct_post_log_u8(msg);
    } else if (job->type == JOB_VERIFY) {
        uint32_t corrupt = 0U;
        luct_post_log_u8("[VERIFICACION TOTAL] Auditando todos los bloques en Celula 9...");
        rc = luct_vault_verify_all(job->vault_u8, &st, &corrupt);
        snprintf(msg, sizeof(msg),
                 "AUDITORIA COMPLETA -> Bloques Celula 9=%u | Corruptos=%u | Estado=%s",
                 st.unique_blocks_cell9, corrupt, rc == 0 ? "100% INTEGRO" : "FALLO");
        luct_post_log_u8(msg);
    } else if (job->type == JOB_SELFTEST) {
        luct_post_log_u8("[AUTOTEST C99] Probando reloj 1792 + biyeccion 64<->64 Z7* + ciclo real en disco...");
        rc = luct_run_full_selftest(0);
        snprintf(msg, sizeof(msg),
                 rc == 0
                 ? "AUTOTEST SUPERADO: 9B=OK | Periodo 1792=OK | Biyeccion Z7* 0 perdidas=OK | memcmp Celula 9=0 errores."
                 : "AUTOTEST FALLO (errores=%d).",
                 rc);
        luct_post_log_u8(msg);
    }

    free(job);
    PostMessageW(g_hwnd, WM_APP_PROGRESS, 100U, 0);
    PostMessageW(g_hwnd, WM_APP_JOB_DONE, (WPARAM)rc, 0);
    return 0;
}

static void luct_start_job(luct_worker_job_t *job) {
    HANDLE ht;
    if (InterlockedCompareExchange(&g_busy, 1L, 0L) != 0L) {
        free(job);
        MessageBoxW(g_hwnd, L"Hay una operacion en curso. Espera a que termine.", L"LUCT Celula 9", MB_ICONINFORMATION | MB_OK);
        return;
    }
    luct_set_buttons_enabled(FALSE);
    SendMessageW(g_progress, PBM_SETPOS, 0, 0);
    ht = CreateThread(NULL, 0, luct_worker_proc, job, 0, NULL);
    if (ht) {
        CloseHandle(ht);
    } else {
        InterlockedExchange(&g_busy, 0L);
        luct_set_buttons_enabled(TRUE);
        free(job);
    }
}

static void luct_pipe_log_cb(const char *msg, void *ctx) {
    (void)ctx;
    luct_post_log_u8(msg);
}

static DWORD WINAPI luct_pipe_thread_proc(LPVOID param) {
    (void)param;
    luct_win_run_pipe_bridge(&g_pipe_stop, luct_pipe_log_cb, NULL);
    InterlockedExchange(&g_pipe_running, 0L);
    if (g_btn_pipe) {
        SetWindowTextW(g_btn_pipe, L"Activar Puente Pipe");
    }
    return 0;
}

static void luct_toggle_pipe(void) {
    if (InterlockedCompareExchange(&g_pipe_running, 0L, 0L) == 0L) {
        InterlockedExchange(&g_pipe_stop, 0L);
        InterlockedExchange(&g_pipe_running, 1L);
        g_pipe_thread = CreateThread(NULL, 0, luct_pipe_thread_proc, NULL, 0, NULL);
        if (g_pipe_thread) {
            CloseHandle(g_pipe_thread);
            g_pipe_thread = NULL;
            SetWindowTextW(g_btn_pipe, L"Detener Puente Pipe");
        } else {
            InterlockedExchange(&g_pipe_running, 0L);
        }
    } else {
        HANDLE poke;
        InterlockedExchange(&g_pipe_stop, 1L);
        poke = CreateFileW(LUCT_PIPE_NAME_W, GENERIC_READ | GENERIC_WRITE, 0, NULL, OPEN_EXISTING, 0, NULL);
        if (poke != INVALID_HANDLE_VALUE) {
            CloseHandle(poke);
        }
        SetWindowTextW(g_btn_pipe, L"Deteniendo...");
    }
}

static void luct_pick_vault_file(HWND hwnd) {
    OPENFILENAMEW ofn;
    WCHAR path[LUCT_CELL9_PATH_MAX];
    memset(&ofn, 0, sizeof(ofn));
    GetWindowTextW(g_edit_vault, path, (int)LUCT_CELL9_PATH_MAX);
    ofn.lStructSize = sizeof(ofn);
    ofn.hwndOwner = hwnd;
    ofn.lpstrFilter = L"Boveda LUCT Celula 9 (*.luct9)\0*.luct9\0Todos (*.*)\0*.*\0";
    ofn.lpstrFile = path;
    ofn.nMaxFile = (DWORD)LUCT_CELL9_PATH_MAX;
    ofn.lpstrDefExt = L"luct9";
    ofn.Flags = OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR;
    if (GetSaveFileNameW(&ofn)) {
        SetWindowTextW(g_edit_vault, path);
        luct_refresh_vault_ui();
    }
}

static void luct_pick_and_store_file(HWND hwnd) {
    OPENFILENAMEW ofn;
    WCHAR src[LUCT_CELL9_PATH_MAX];
    WCHAR vault[LUCT_CELL9_PATH_MAX];
    luct_worker_job_t *job;

    memset(&ofn, 0, sizeof(ofn));
    src[0] = L'\0';
    ofn.lStructSize = sizeof(ofn);
    ofn.hwndOwner = hwnd;
    ofn.lpstrFilter = L"Cualquier archivo (*.*)\0*.*\0";
    ofn.lpstrFile = src;
    ofn.nMaxFile = (DWORD)LUCT_CELL9_PATH_MAX;
    ofn.Flags = OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR;
    if (!GetOpenFileNameW(&ofn)) return;

    GetWindowTextW(g_edit_vault, vault, (int)LUCT_CELL9_PATH_MAX);
    job = (luct_worker_job_t *)calloc(1, sizeof(luct_worker_job_t));
    if (!job) return;
    job->type = JOB_STORE;
    luct_w_to_u8(vault, job->vault_u8, (int)LUCT_CELL9_PATH_MAX);
    luct_w_to_u8(src, job->src_or_dst_u8, (int)LUCT_CELL9_PATH_MAX);
    luct_start_job(job);
}

static void luct_pick_and_restore_file(HWND hwnd) {
    int sel = (int)SendMessageW(g_list_files, LB_GETCURSEL, 0, 0);
    OPENFILENAMEW ofn;
    WCHAR dst[LUCT_CELL9_PATH_MAX];
    WCHAR vault[LUCT_CELL9_PATH_MAX];
    luct_worker_job_t *job;

    if (sel < 0 || (uint32_t)sel >= g_file_count) {
        MessageBoxW(hwnd, L"Selecciona primero un archivo de la lista de Celula 9.", L"LUCT Celula 9", MB_ICONINFORMATION | MB_OK);
        return;
    }

    memset(&ofn, 0, sizeof(ofn));
    luct_u8_to_w(g_files[sel].name_utf8, dst, (int)LUCT_CELL9_PATH_MAX);
    ofn.lStructSize = sizeof(ofn);
    ofn.hwndOwner = hwnd;
    ofn.lpstrFilter = L"Cualquier archivo (*.*)\0*.*\0";
    ofn.lpstrFile = dst;
    ofn.nMaxFile = (DWORD)LUCT_CELL9_PATH_MAX;
    ofn.Flags = OFN_OVERWRITEPROMPT | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR;
    if (!GetSaveFileNameW(&ofn)) return;

    GetWindowTextW(g_edit_vault, vault, (int)LUCT_CELL9_PATH_MAX);
    job = (luct_worker_job_t *)calloc(1, sizeof(luct_worker_job_t));
    if (!job) return;
    job->type = JOB_RESTORE;
    job->file_index = g_files[sel].file_index;
    luct_w_to_u8(vault, job->vault_u8, (int)LUCT_CELL9_PATH_MAX);
    luct_w_to_u8(dst, job->src_or_dst_u8, (int)LUCT_CELL9_PATH_MAX);
    luct_start_job(job);
}

static void luct_draw_card(HDC hdc, RECT rc, COLORREF fill, COLORREF border) {
    HBRUSH br = CreateSolidBrush(fill);
    HPEN pen = CreatePen(PS_SOLID, 1, border);
    HBRUSH obr = (HBRUSH)SelectObject(hdc, br);
    HPEN open = (HPEN)SelectObject(hdc, pen);
    RoundRect(hdc, rc.left, rc.top, rc.right, rc.bottom, 12, 12);
    SelectObject(hdc, obr);
    SelectObject(hdc, open);
    DeleteObject(br);
    DeleteObject(pen);
}

static void luct_text_w(HDC hdc, int x, int y, const WCHAR *text) {
    TextOutW(hdc, x, y, text, (int)wcslen(text));
}

static void luct_paint(HWND hwnd, HDC hdc) {
    RECT cl, hdr, vcard, ncard, bcard;
    HDC mdc;
    HBITMAP bmp, obmp;
    WCHAR buf[128];
    int cw;

    GetClientRect(hwnd, &cl);
    mdc = CreateCompatibleDC(hdc);
    bmp = CreateCompatibleBitmap(hdc, cl.right, cl.bottom);
    obmp = (HBITMAP)SelectObject(mdc, bmp);

    FillRect(mdc, &cl, g_br_bg);
    SetBkMode(mdc, TRANSPARENT);

    hdr.left = 18; hdr.top = 14; hdr.right = cl.right - 18; hdr.bottom = 84;
    luct_draw_card(mdc, hdr, COL_CARD, COL_BORDER);
    if (g_hicon) DrawIconEx(mdc, 32, 30, g_hicon, 36, 36, 0, NULL, DI_NORMAL);

    SelectObject(mdc, g_f_title);
    SetTextColor(mdc, COL_TEXT);
    luct_text_w(mdc, 80, 22, L"LUCT Celula 9 \x2014 Automata Celular de Bloques Binarios");

    SelectObject(mdc, g_f_sub);
    SetTextColor(mdc, COL_MUTED);
    luct_text_w(mdc, 80, 50, L"Kernel 9B (Reloj 1792) + Biyeccion Z7* (64<->64) + 3 Nodos + Celula 9 (.luct9)");

    vcard.left = 18; vcard.top = 96; vcard.right = cl.right - 18; vcard.bottom = 192;
    luct_draw_card(mdc, vcard, COL_CARD, COL_BORDER);
    SelectObject(mdc, g_f_bold);
    SetTextColor(mdc, COL_CYAN);
    luct_text_w(mdc, 32, 106, L"Contenedor Celula 9 en Disco (.luct9) y Operaciones Pre / Post Procesador:");

    ncard.left = 18; ncard.top = 204; ncard.right = cl.right - 18; ncard.bottom = 326;
    luct_draw_card(mdc, ncard, COL_CARD, COL_BORDER);
    SelectObject(mdc, g_f_bold);
    SetTextColor(mdc, COL_TEXT);
    luct_text_w(mdc, 32, 214, L"Estado de los 3 Nodos y Conservacion de Paridad Contable T0:");

    cw = (cl.right - 36 - 48) / 3;
    {
        RECT m1 = { 32, 240, 32 + cw, 314 };
        RECT m2 = { 32 + cw + 16, 240, 32 + 2 * cw + 16, 314 };
        RECT m3 = { 32 + 2 * cw + 32, 240, cl.right - 32, 314 };

        luct_draw_card(mdc, m1, COL_INPUT, COL_BORDER);
        luct_draw_card(mdc, m2, COL_INPUT, COL_BORDER);
        luct_draw_card(mdc, m3, COL_INPUT, COL_BORDER);

        SelectObject(mdc, g_f_sub);
        SetTextColor(mdc, COL_MUTED);
        luct_text_w(mdc, m1.left + 10, m1.top + 8, L"Nodo 1: Hits 3->6");
        luct_text_w(mdc, m2.left + 10, m2.top + 8, L"Celula 9: Bloques Unicos");
        luct_text_w(mdc, m3.left + 10, m3.top + 8, L"Nodo 3: Paridad T0 Bits");

        SelectObject(mdc, g_f_metric);
        SetTextColor(mdc, COL_EMERALD);
        swprintf_s(buf, 128, L"%llu", (unsigned long long)g_stats.node1_dedup_hits);
        luct_text_w(mdc, m1.left + 10, m1.top + 32, buf);

        SetTextColor(mdc, COL_CYAN);
        swprintf_s(buf, 128, L"%u (%u arch.)", g_stats.unique_blocks_cell9, g_stats.total_files);
        luct_text_w(mdc, m2.left + 10, m2.top + 32, buf);

        SetTextColor(mdc, (g_stats.total_bits_in == g_stats.total_bits_cell9) ? COL_EMERALD : COL_AMBER);
        swprintf_s(buf, 128, L"%s", (g_stats.total_bits_in == g_stats.total_bits_cell9) ? L"100% EXACTA" : L"VERIFICAR");
        luct_text_w(mdc, m3.left + 10, m3.top + 32, buf);
    }

    bcard.left = 18; bcard.top = 338; bcard.right = cl.right - 18; bcard.bottom = 594;
    luct_draw_card(mdc, bcard, COL_CARD, COL_BORDER);
    SelectObject(mdc, g_f_bold);
    SetTextColor(mdc, COL_TEXT);
    luct_text_w(mdc, 32, 348, L"Archivos Almacenados en Celula 9 y Registro en Vivo:");

    BitBlt(hdc, 0, 0, cl.right, cl.bottom, mdc, 0, 0, SRCCOPY);
    SelectObject(mdc, obmp);
    DeleteObject(bmp);
    DeleteDC(mdc);
}

static void luct_draw_btn(const DRAWITEMSTRUCT *dis) {
    COLORREF bg = RGB(36, 52, 78);
    COLORREF bd = COL_BORDER;
    COLORREF fg = COL_TEXT;
    WCHAR txt[128];
    RECT rc = dis->rcItem;

    if (dis->CtlID == IDC_BTN_STORE_FILE) {
        bg = (dis->itemState & ODS_SELECTED) ? RGB(5, 150, 105) : COL_EMERALD;
        bd = RGB(110, 231, 183);
        fg = RGB(8, 15, 22);
    } else if (dis->CtlID == IDC_BTN_RESTORE_FILE) {
        bg = (dis->itemState & ODS_SELECTED) ? RGB(14, 116, 144) : RGB(8, 145, 178);
        bd = COL_CYAN;
    } else if (dis->CtlID == IDC_BTN_PAYPAL) {
        bg = (dis->itemState & ODS_SELECTED) ? RGB(0, 92, 156) : COL_PAYPAL;
        bd = COL_CYAN;
    } else if (dis->itemState & ODS_DISABLED) {
        bg = RGB(25, 32, 46);
        fg = COL_MUTED;
    }

    luct_draw_card(dis->hDC, rc, bg, bd);
    GetWindowTextW(dis->hwndItem, txt, 128);
    SetBkMode(dis->hDC, TRANSPARENT);
    SetTextColor(dis->hDC, fg);
    SelectObject(dis->hDC, g_f_bold);
    DrawTextW(dis->hDC, txt, -1, &rc, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
}

static LRESULT CALLBACK luct_wnd_proc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam) {
    switch (msg) {
        case WM_CREATE: {
            WCHAR def_vault[LUCT_CELL9_PATH_MAX];
            WCHAR *last_sep;

            g_br_bg = CreateSolidBrush(COL_BG);
            g_br_input = CreateSolidBrush(COL_INPUT);
            g_f_title = CreateFontW(19, 0, 0, 0, FW_BOLD, 0, 0, 0, DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
            g_f_sub = CreateFontW(14, 0, 0, 0, FW_NORMAL, 0, 0, 0, DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
            g_f_bold = CreateFontW(15, 0, 0, 0, FW_BOLD, 0, 0, 0, DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
            g_f_mono = CreateFontW(15, 0, 0, 0, FW_NORMAL, 0, 0, 0, DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Consolas");
            g_f_metric = CreateFontW(20, 0, 0, 0, FW_BOLD, 0, 0, 0, DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Consolas");

            GetModuleFileNameW(NULL, def_vault, (DWORD)LUCT_CELL9_PATH_MAX);
            last_sep = wcsrchr(def_vault, L'\\');
            if (last_sep) {
                size_t rem = LUCT_CELL9_PATH_MAX - (size_t)((last_sep + 1) - def_vault);
                wcscpy_s(last_sep + 1, rem, L"luct_boveda.luct9");
            } else {
                wcscpy_s(def_vault, LUCT_CELL9_PATH_MAX, L"luct_boveda.luct9");
            }

            g_edit_vault = CreateWindowExW(WS_EX_CLIENTEDGE, L"EDIT", def_vault,
                WS_CHILD | WS_VISIBLE | ES_AUTOHSCROLL | WS_TABSTOP,
                32, 130, 560, 26, hwnd, (HMENU)(UINT_PTR)IDC_EDIT_VAULT, g_hinst, NULL);
            SendMessageW(g_edit_vault, WM_SETFONT, (WPARAM)g_f_mono, TRUE);

            g_btn_pick_vault = CreateWindowExW(0, L"BUTTON", L"Cambiar Boveda...",
                WS_CHILD | WS_VISIBLE | BS_OWNERDRAW | WS_TABSTOP,
                602, 130, 146, 26, hwnd, (HMENU)(UINT_PTR)IDC_BTN_PICK_VAULT, g_hinst, NULL);

            g_btn_store = CreateWindowExW(0, L"BUTTON", L"+ Guardar Archivo (Pre)",
                WS_CHILD | WS_VISIBLE | BS_OWNERDRAW | WS_TABSTOP,
                32, 162, 190, 24, hwnd, (HMENU)(UINT_PTR)IDC_BTN_STORE_FILE, g_hinst, NULL);

            g_btn_restore = CreateWindowExW(0, L"BUTTON", L"Reconstruir (Post)",
                WS_CHILD | WS_VISIBLE | BS_OWNERDRAW | WS_TABSTOP,
                232, 162, 165, 24, hwnd, (HMENU)(UINT_PTR)IDC_BTN_RESTORE_FILE, g_hinst, NULL);

            g_btn_verify = CreateWindowExW(0, L"BUTTON", L"Auditar Celula 9",
                WS_CHILD | WS_VISIBLE | BS_OWNERDRAW | WS_TABSTOP,
                407, 162, 135, 24, hwnd, (HMENU)(UINT_PTR)IDC_BTN_VERIFY_ALL, g_hinst, NULL);

            g_btn_selftest = CreateWindowExW(0, L"BUTTON", L"Autotest C99",
                WS_CHILD | WS_VISIBLE | BS_OWNERDRAW | WS_TABSTOP,
                552, 162, 196, 24, hwnd, (HMENU)(UINT_PTR)IDC_BTN_SELFTEST, g_hinst, NULL);

            g_list_files = CreateWindowExW(WS_EX_CLIENTEDGE, L"LISTBOX", NULL,
                WS_CHILD | WS_VISIBLE | LBS_NOTIFY | WS_VSCROLL | WS_TABSTOP,
                32, 374, 716, 100, hwnd, (HMENU)(UINT_PTR)IDC_LIST_FILES, g_hinst, NULL);
            SendMessageW(g_list_files, WM_SETFONT, (WPARAM)g_f_mono, TRUE);

            g_progress = CreateWindowExW(0, PROGRESS_CLASSW, NULL,
                WS_CHILD | WS_VISIBLE | PBS_SMOOTH,
                32, 480, 716, 16, hwnd, (HMENU)(UINT_PTR)IDC_PROGRESS_BAR, g_hinst, NULL);
            SendMessageW(g_progress, PBM_SETRANGE, 0, MAKELPARAM(0, 100));

            g_edit_log = CreateWindowExW(WS_EX_CLIENTEDGE, L"EDIT", L"",
                WS_CHILD | WS_VISIBLE | ES_MULTILINE | ES_AUTOVSCROLL | ES_READONLY | WS_VSCROLL,
                32, 502, 716, 82, hwnd, (HMENU)(UINT_PTR)IDC_EDIT_LOG, g_hinst, NULL);
            SendMessageW(g_edit_log, WM_SETFONT, (WPARAM)g_f_mono, TRUE);

            g_btn_pipe = CreateWindowExW(0, L"BUTTON", L"Activar Puente Pipe",
                WS_CHILD | WS_VISIBLE | BS_OWNERDRAW | WS_TABSTOP,
                18, 608, 190, 34, hwnd, (HMENU)(UINT_PTR)IDC_BTN_PIPE_TOGGLE, g_hinst, NULL);

            g_btn_paypal = CreateWindowExW(0, L"BUTTON", L"\x2615 Apoyar Proyecto en PayPal",
                WS_CHILD | WS_VISIBLE | BS_OWNERDRAW | WS_TABSTOP,
                524, 608, 238, 34, hwnd, (HMENU)(UINT_PTR)IDC_BTN_PAYPAL, g_hinst, NULL);

            luct_append_log_w(L"LUCT Celula 9 listo. Cero drivers externos. Usa 'Autotest C99' o '+ Guardar Archivo (Pre)'.");
            return 0;
        }

        case WM_APP_LOG: {
            char *u8 = (char *)lParam;
            if (u8) {
                WCHAR wline[1024];
                luct_u8_to_w(u8, wline, 1024);
                luct_append_log_w(wline);
                free(u8);
            }
            return 0;
        }

        case WM_APP_PROGRESS:
            SendMessageW(g_progress, PBM_SETPOS, wParam, 0);
            return 0;

        case WM_APP_JOB_DONE:
            InterlockedExchange(&g_busy, 0L);
            luct_set_buttons_enabled(TRUE);
            luct_refresh_vault_ui();
            return 0;

        case WM_COMMAND:
            switch (LOWORD(wParam)) {
                case IDC_BTN_PICK_VAULT:
                    luct_pick_vault_file(hwnd);
                    return 0;
                case IDC_BTN_STORE_FILE:
                    luct_pick_and_store_file(hwnd);
                    return 0;
                case IDC_BTN_RESTORE_FILE:
                    luct_pick_and_restore_file(hwnd);
                    return 0;
                case IDC_BTN_VERIFY_ALL: {
                    WCHAR wvault[LUCT_CELL9_PATH_MAX];
                    luct_worker_job_t *job = (luct_worker_job_t *)calloc(1, sizeof(luct_worker_job_t));
                    if (job) {
                        GetWindowTextW(g_edit_vault, wvault, (int)LUCT_CELL9_PATH_MAX);
                        job->type = JOB_VERIFY;
                        luct_w_to_u8(wvault, job->vault_u8, (int)LUCT_CELL9_PATH_MAX);
                        luct_start_job(job);
                    }
                    return 0;
                }
                case IDC_BTN_SELFTEST: {
                    luct_worker_job_t *job = (luct_worker_job_t *)calloc(1, sizeof(luct_worker_job_t));
                    if (job) {
                        job->type = JOB_SELFTEST;
                        luct_start_job(job);
                    }
                    return 0;
                }
                case IDC_BTN_PIPE_TOGGLE:
                    luct_toggle_pipe();
                    return 0;
                case IDC_BTN_PAYPAL:
                    ShellExecuteW(NULL, L"open", LUCT_PAYPAL_URL, NULL, NULL, SW_SHOWNORMAL);
                    return 0;
                default:
                    break;
            }
            break;

        case WM_CTLCOLOREDIT:
        case WM_CTLCOLORLISTBOX: {
            HDC hdc = (HDC)wParam;
            SetTextColor(hdc, COL_TEXT);
            SetBkColor(hdc, COL_INPUT);
            return (LRESULT)g_br_input;
        }

        case WM_DRAWITEM:
            luct_draw_btn((const DRAWITEMSTRUCT *)lParam);
            return TRUE;

        case WM_ERASEBKGND:
            return 1;

        case WM_PAINT: {
            PAINTSTRUCT ps;
            HDC hdc = BeginPaint(hwnd, &ps);
            luct_paint(hwnd, hdc);
            EndPaint(hwnd, &ps);
            return 0;
        }

        case WM_DESTROY:
            if (InterlockedCompareExchange(&g_pipe_running, 0L, 0L) != 0L) {
                luct_toggle_pipe();
                Sleep(100U);
            }
            if (g_br_bg) DeleteObject(g_br_bg);
            if (g_br_input) DeleteObject(g_br_input);
            if (g_f_title) DeleteObject(g_f_title);
            if (g_f_sub) DeleteObject(g_f_sub);
            if (g_f_bold) DeleteObject(g_f_bold);
            if (g_f_mono) DeleteObject(g_f_mono);
            if (g_f_metric) DeleteObject(g_f_metric);
            PostQuitMessage(0);
            return 0;

        default:
            break;
    }
    return DefWindowProcW(hwnd, msg, wParam, lParam);
}

int WINAPI wWinMain(HINSTANCE hInst, HINSTANCE hPrev, PWSTR lpCmd, int nShow) {
    HANDLE h_mutex;
    INITCOMMONCONTROLSEX icc;
    WNDCLASSEXW wc;
    MSG msg;
    RECT wr = { 0, 0, LUCT_C9_W, LUCT_C9_H };
    int ww, wh, px, py;

    (void)hPrev;
    (void)lpCmd;

    luct_core_init();
    h_mutex = CreateMutexW(NULL, TRUE, LUCT_C9_MUTEX);
    if (h_mutex != NULL && GetLastError() == ERROR_ALREADY_EXISTS) {
        HWND existing = FindWindowW(LUCT_C9_CLASS, NULL);
        if (existing) {
            ShowWindow(existing, SW_RESTORE);
            SetForegroundWindow(existing);
        }
        CloseHandle(h_mutex);
        return 0;
    }

    CoInitializeEx(NULL, COINIT_APARTMENTTHREADED);
    icc.dwSize = sizeof(icc);
    icc.dwICC = ICC_STANDARD_CLASSES | ICC_PROGRESS_CLASS;
    InitCommonControlsEx(&icc);

    g_hinst = hInst;
    g_hicon = luct_create_toroidal_icon();

    memset(&wc, 0, sizeof(wc));
    wc.cbSize = sizeof(wc);
    wc.lpfnWndProc = luct_wnd_proc;
    wc.hInstance = hInst;
    wc.hIcon = g_hicon;
    wc.hIconSm = g_hicon;
    wc.hCursor = LoadCursorW(NULL, (LPCWSTR)IDC_ARROW);
    wc.lpszClassName = LUCT_C9_CLASS;

    if (!RegisterClassExW(&wc)) {
        if (g_hicon) DestroyIcon(g_hicon);
        CoUninitialize();
        if (h_mutex) { ReleaseMutex(h_mutex); CloseHandle(h_mutex); }
        return 1;
    }

    AdjustWindowRect(&wr, WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX, FALSE);
    ww = wr.right - wr.left;
    wh = wr.bottom - wr.top;
    px = (GetSystemMetrics(SM_CXSCREEN) - ww) / 2;
    py = (GetSystemMetrics(SM_CYSCREEN) - wh) / 2;

    g_hwnd = CreateWindowExW(
        0, LUCT_C9_CLASS,
        L"LUCT Celula 9 \x2014 Automata Celular de Bloques Binarios",
        WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX,
        px, py, ww, wh, NULL, NULL, hInst, NULL
    );

    if (!g_hwnd) {
        if (g_hicon) DestroyIcon(g_hicon);
        CoUninitialize();
        if (h_mutex) { ReleaseMutex(h_mutex); CloseHandle(h_mutex); }
        return 1;
    }

    ShowWindow(g_hwnd, nShow);
    UpdateWindow(g_hwnd);
    luct_refresh_vault_ui();

    while (GetMessageW(&msg, NULL, 0, 0) > 0) {
        if (!IsDialogMessageW(g_hwnd, &msg)) {
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    }

    if (g_hicon) DestroyIcon(g_hicon);
    CoUninitialize();
    if (h_mutex) { ReleaseMutex(h_mutex); CloseHandle(h_mutex); }
    return (int)msg.wParam;
}

#else
int luct_celula9_gui_posix_stub(void) {
    return 0;
}
#endif
