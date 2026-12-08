/* ============================================================================
 * LUCT ADAPTIVE MIDDLEWARE - INTERFAZ TELEMETRIA WIN32 (1 SOLO CLIC)
 * ----------------------------------------------------------------------------
 * - Cero seleccion de carpetas: detecta hardware y juego activo automaticamente.
 * - Un boton principal: [ ENCENDER LUCT ] / [ APAGAR LUCT ].
 * - Nunca se cierra ni se oculta solo; incluye [Minimizar a Bandeja] opcional.
 * - Telemetria en tiempo real + Boton [Apoyar · PayPal] visible.
 * ============================================================================ */

#include "luct_mw_core.h"
#include "luct_win_actuator.h"

#ifdef _WIN32

#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0A00
#endif
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <commctrl.h>
#include <shellapi.h>
#include <objbase.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <wchar.h>
#include <stdarg.h>

#define LUCT_GUI_CLASS       L"LUCTAdaptiveTelemetryWnd"
#define LUCT_GUI_MUTEX       L"Local\\LUCT_AdaptiveMiddleware_Single"
#define LUCT_PAYPAL_URL      L"https://www.paypal.com/donate/?business=nelson4ntonio%40gmail.com&no_recurring=0&currency_code=USD"

#define LUCT_W               780
#define LUCT_H               570
#define LUCT_TIMER_ID        1U
#define LUCT_TRAY_ID         901U
#define WM_LUCT_TRAY         (WM_APP + 55)

#define IDC_BTN_TOGGLE       201
#define IDC_BTN_TRAY         202
#define IDC_BTN_PAYPAL       203
#define IDC_BTN_SELFTEST     204
#define IDC_BTN_EXPORT       205

#define COL_BG               RGB(10, 15, 24)
#define COL_CARD             RGB(19, 27, 42)
#define COL_CARD_ACTIVE      RGB(15, 36, 38)
#define COL_BORDER           RGB(42, 62, 94)
#define COL_BORDER_ON        RGB(16, 185, 129)
#define COL_TEXT             RGB(236, 243, 255)
#define COL_MUTED            RGB(148, 163, 184)
#define COL_CYAN             RGB(56, 189, 248)
#define COL_EMERALD          RGB(16, 185, 129)
#define COL_AMBER            RGB(245, 158, 11)
#define COL_RED              RGB(239, 68, 68)
#define COL_PAYPAL           RGB(0, 112, 186)

static HINSTANCE         g_hinst = NULL;
static HWND              g_hwnd = NULL;
static HWND              g_btn_toggle = NULL;
static HWND              g_btn_tray = NULL;
static HWND              g_btn_paypal = NULL;
static HWND              g_btn_selftest = NULL;
static HWND              g_btn_export = NULL;
static HICON             g_hicon = NULL;
static HFONT             g_f_title = NULL;
static HFONT             g_f_sub = NULL;
static HFONT             g_f_bold = NULL;
static HFONT             g_f_metric = NULL;
static HFONT             g_f_mono = NULL;
static NOTIFYICONDATAW   g_nid;
static int               g_tray_added = 0;
static int               g_selftest_ok = -1;
static uint32_t          g_timer_ticks = 0U;
static uint32_t          g_status_hold_ticks = 0U;
static char              g_status_hold_msg[160];
static luct_mw_telemetry_t g_snap;
static luct_audit_summary_t g_audit_sum;

static void luct_u8_to_w(const char *u8, WCHAR *out, size_t max_chars) {
    if (!out || max_chars == 0U) return;
    out[0] = L'\0';
    if (!u8) return;
    MultiByteToWideChar(CP_UTF8, 0, u8, -1, out, (int)max_chars);
}

static void luct_wfmt(WCHAR *dst, size_t max_chars, const char *fmt_u8, ...) {
    char tmp_u8[512];
    va_list ap;
    if (!dst || max_chars == 0U || !fmt_u8) return;
    va_start(ap, fmt_u8);
    vsnprintf(tmp_u8, sizeof(tmp_u8), fmt_u8, ap);
    va_end(ap);
    tmp_u8[sizeof(tmp_u8) - 1U] = '\0';
    luct_u8_to_w(tmp_u8, dst, max_chars);
}

static HICON luct_create_ring_icon(void) {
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
    hbm_c = CreateDIBSection(hdc, (BITMAPINFO *)&bi, DIB_RGB_COLORS, (void **)&px, NULL, 0U);
    ReleaseDC(NULL, hdc);
    hbm_m = CreateBitmap(32, 32, 1, 1, NULL);

    if (hbm_c && hbm_m && px) {
        for (y = 0; y < 32; y++) {
            for (x = 0; x < 32; x++) {
                int dx = x - 16, dy = y - 16;
                int r2 = dx * dx + dy * dy;
                uint32_t c = 0x00000000U;
                if (r2 <= 225) {
                    c = 0xFF0A0F18U;
                    if (r2 >= 144 && r2 <= 200) c = 0xFF10B981U;
                    else if (r2 >= 56 && r2 <= 90) c = 0xFF38BDF8U;
                    else if (r2 <= 18) c = 0xFFF59E0BU;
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

static void luct_tray_show(HWND hwnd) {
    if (!g_tray_added) {
        memset(&g_nid, 0, sizeof(g_nid));
        g_nid.cbSize = sizeof(NOTIFYICONDATAW);
        g_nid.hWnd = hwnd;
        g_nid.uID = LUCT_TRAY_ID;
        g_nid.uFlags = NIF_ICON | NIF_MESSAGE | NIF_TIP;
        g_nid.uCallbackMessage = WM_LUCT_TRAY;
        g_nid.hIcon = g_hicon;
        luct_wfmt(g_nid.szTip, 128U, "LUCT Acelerador Modular (Click para abrir)");
        Shell_NotifyIconW(NIM_ADD, &g_nid);
        g_tray_added = 1;
    }
    ShowWindow(hwnd, SW_HIDE);
}

static void luct_tray_remove(void) {
    if (g_tray_added) {
        Shell_NotifyIconW(NIM_DELETE, &g_nid);
        g_tray_added = 0;
    }
}

static void luct_update_button_labels(void) {
    int on = luct_win_engine_is_running();
    SetWindowTextW(g_btn_toggle, on ? L"APAGAR LUCT" : L"ENCENDER LUCT");
}

static void luct_draw_round_card(HDC hdc, int x, int y, int w, int h, COLORREF fill, COLORREF border) {
    HBRUSH br = CreateSolidBrush(fill);
    HPEN pen = CreatePen(PS_SOLID, 1, border);
    HGDIOBJ old_b = SelectObject(hdc, br);
    HGDIOBJ old_p = SelectObject(hdc, pen);
    RoundRect(hdc, x, y, x + w, y + h, 14, 14);
    SelectObject(hdc, old_b);
    SelectObject(hdc, old_p);
    DeleteObject(br);
    DeleteObject(pen);
}

static void luct_paint_text(HDC hdc, HFONT font, COLORREF col, int x, int y, const WCHAR *txt) {
    HGDIOBJ old_f = SelectObject(hdc, font);
    SetBkMode(hdc, TRANSPARENT);
    SetTextColor(hdc, col);
    TextOutW(hdc, x, y, txt, (int)wcslen(txt));
    SelectObject(hdc, old_f);
}

static void luct_draw_owner_button(const DRAWITEMSTRUCT *dis) {
    HDC hdc = dis->hDC;
    RECT rc = dis->rcItem;
    int pressed = (dis->itemState & ODS_SELECTED) ? 1 : 0;
    COLORREF bg = RGB(30, 41, 59);
    COLORREF border = COL_BORDER;
    COLORREF fg = COL_TEXT;
    WCHAR text[128];

    GetWindowTextW(dis->hwndItem, text, 128);

    if (dis->CtlID == IDC_BTN_TOGGLE) {
        if (luct_win_engine_is_running()) {
            bg = pressed ? RGB(185, 28, 28) : RGB(220, 38, 38);
            border = RGB(248, 113, 113);
            fg = RGB(255, 255, 255);
        } else {
            bg = pressed ? RGB(5, 150, 105) : RGB(16, 185, 129);
            border = RGB(110, 231, 183);
            fg = RGB(7, 19, 16);
        }
    } else if (dis->CtlID == IDC_BTN_PAYPAL) {
        bg = pressed ? RGB(0, 92, 156) : COL_PAYPAL;
        border = RGB(56, 189, 248);
        fg = RGB(255, 255, 255);
    } else if (dis->CtlID == IDC_BTN_EXPORT) {
        bg = pressed ? RGB(14, 116, 144) : RGB(15, 76, 92);
        border = COL_CYAN;
        fg = COL_TEXT;
    } else if (dis->CtlID == IDC_BTN_TRAY || dis->CtlID == IDC_BTN_SELFTEST) {
        bg = pressed ? RGB(36, 49, 71) : RGB(26, 36, 54);
        border = COL_BORDER;
        fg = COL_TEXT;
    }

    {
        HBRUSH br = CreateSolidBrush(bg);
        HPEN pen = CreatePen(PS_SOLID, 1, border);
        HGDIOBJ ob = SelectObject(hdc, br);
        HGDIOBJ op = SelectObject(hdc, pen);
        RoundRect(hdc, rc.left, rc.top, rc.right, rc.bottom, 10, 10);
        SelectObject(hdc, ob);
        SelectObject(hdc, op);
        DeleteObject(br);
        DeleteObject(pen);
    }

    SelectObject(hdc, (dis->CtlID == IDC_BTN_TOGGLE) ? g_f_title : g_f_bold);
    SetBkMode(hdc, TRANSPARENT);
    SetTextColor(hdc, fg);
    DrawTextW(hdc, text, -1, &rc, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
}

static void luct_paint_dashboard(HWND hwnd, HDC hdc) {
    RECT cr;
    HBRUSH bg_br;
    WCHAR wbuf[256];
    WCHAR wtmp[160];
    int on = g_snap.active ? 1 : 0;
    COLORREF card_fill = on ? COL_CARD_ACTIVE : COL_CARD;
    COLORREF card_border = on ? COL_BORDER_ON : COL_BORDER;

    GetClientRect(hwnd, &cr);
    bg_br = CreateSolidBrush(COL_BG);
    FillRect(hdc, &cr, bg_br);
    DeleteObject(bg_br);

    /* Tarjeta 0: Encabezado de marca + hardware detectado */
    luct_draw_round_card(hdc, 18, 16, LUCT_W - 36, 78, COL_CARD, on ? COL_CYAN : COL_BORDER);
    if (g_hicon) DrawIconEx(hdc, 32, 32, g_hicon, 40, 40, 0, NULL, DI_NORMAL);

    luct_paint_text(hdc, g_f_title, COL_TEXT, 86, 26,
                    L"LUCT  ·  Acelerador Modular Adaptativo");
    luct_wfmt(wbuf, 256U,
              "Contenedor: %s | RAM %llu/%llu MB | %u Hilos | %s | Presupuesto L1/L2: %u+%u MB",
              luct_mw_tier_label(g_snap.budget.tier),
              (unsigned long long)g_snap.hw.ram_avail_mb,
              (unsigned long long)g_snap.hw.ram_total_mb,
              g_snap.hw.cpu_threads,
              g_snap.hw.disk_has_seek_penalty ? "HDD" : "SSD/NVMe",
              g_snap.budget.l1_budget_mb,
              g_snap.budget.l2_budget_mb);
    luct_paint_text(hdc, g_f_sub, COL_MUTED, 86, 56, wbuf);

    /* Fila de controles (y = 108..164 ocupada por botones nativos) */

    /* 4 Tarjetas de Telemetria (2 x 2) */
    /* Card 1 (Arriba Izq): Proceso objetivo automatico */
    luct_draw_round_card(hdc, 18, 178, 364, 128, card_fill, card_border);
    luct_paint_text(hdc, g_f_bold, COL_MUTED, 34, 192, L"PROCESO DETECTADO (AUTOMATICO)");
    luct_u8_to_w(g_snap.target_name[0] ? g_snap.target_name : "En espera...", wtmp, 160U);
    luct_paint_text(hdc, g_f_metric, g_snap.target_found ? COL_EMERALD : COL_TEXT, 34, 222, wtmp);
    if (g_snap.target_found) {
        luct_wfmt(wbuf, 256U, "PID %u  |  RAM %llu MB  |  CPU: %s  |  E/S: %s",
                  g_snap.target_pid,
                  (unsigned long long)g_snap.target_ram_mb,
                  g_snap.boost_applied ? "Alta" : "Normal",
                  g_snap.io_prio_applied ? "Priorizada" : "Estandar");
    } else {
        luct_wfmt(wbuf, 256U, "%s",
                  on ? "Abre tu juego o app: enganche automatico." : "Presiona ENCENDER LUCT para comenzar.");
    }
    luct_paint_text(hdc, g_f_sub, COL_CYAN, 34, 268, wbuf);

    /* Card 2 (Arriba Der): Flujo Canal 1 <-> 2 */
    luct_draw_round_card(hdc, 398, 178, 364, 128, card_fill, card_border);
    luct_paint_text(hdc, g_f_bold, COL_MUTED, 414, 192, L"FLUJO DE LECTURA Y CACHE RAM (CANAL 1 <-> 2)");
    luct_wfmt(wbuf, 256U, "%.1f MB/s   |   +%llu MB en cache",
              g_snap.read_mb_per_sec,
              (unsigned long long)g_snap.warmed_total_mb);
    luct_paint_text(hdc, g_f_metric, COL_CYAN, 414, 222, wbuf);
    luct_wfmt(wbuf, 256U, "IOPS: %llu/s   |   Archivos L1: %u   |   Ventanas L2: %u",
              (unsigned long long)g_snap.read_ops_per_sec,
              g_snap.warmed_l1_files,
              g_snap.warmed_l2_files);
    luct_paint_text(hdc, g_f_sub, COL_TEXT, 414, 268, wbuf);

    /* Card 3 (Abajo Izq): Latencia medida real QPC */
    luct_draw_round_card(hdc, 18, 320, 364, 128, card_fill, card_border);
    luct_paint_text(hdc, g_f_bold, COL_MUTED, 34, 334, L"LATENCIA DE BLOQUE MEDIDA (ANTES -> CACHE)");
    if (g_snap.cold_latency_ms > 0.0 && g_snap.warm_latency_ms > 0.0) {
        luct_wfmt(wbuf, 256U, "%.2f ms -> %.2f ms  (-%.0f%%)",
                  g_snap.cold_latency_ms,
                  g_snap.warm_latency_ms,
                  g_snap.latency_gain_pct);
        luct_paint_text(hdc, g_f_metric, COL_EMERALD, 34, 364, wbuf);
    } else {
        luct_paint_text(hdc, g_f_metric, COL_AMBER, 34, 364, L"-- ms  ->  -- ms");
    }
    luct_paint_text(hdc, g_f_sub, COL_MUTED, 34, 410,
                    L"Medicion hardware real (QueryPerformanceCounter) sin simular.");

    /* Card 4 (Abajo Der): Centro Modular 4032 / 36288 + Reloj 9B */
    luct_draw_round_card(hdc, 398, 320, 364, 128, card_fill, card_border);
    luct_paint_text(hdc, g_f_bold, COL_MUTED, 414, 334, L"CENTRO MODULAR (9B · PASO +5 · ANILLOS)");
    luct_wfmt(wbuf, 256U, "L1 %u/4032   |   L2 %u/36288",
              g_snap.l1_ring_cursor,
              g_snap.l2_ring_cursor);
    luct_paint_text(hdc, g_f_metric, COL_AMBER, 414, 364, wbuf);
    luct_wfmt(wbuf, 256U, "Pulsos celula: %llu   |   Raiz s9: %u   |   Autotest: %s",
              (unsigned long long)g_snap.cell_ticks,
              g_snap.last_cell_root9,
              (g_selftest_ok == 0) ? "EXACTO" : "Listo");
    luct_paint_text(hdc, g_f_sub, COL_TEXT, 414, 410, wbuf);

    /* Barra inferior de estado y firma de auditoria ciega */
    luct_draw_round_card(hdc, 18, 462, LUCT_W - 36, 58, COL_CARD, on ? COL_EMERALD : COL_BORDER);
    luct_u8_to_w(g_snap.status_line[0] ? g_snap.status_line : "Listo. Presiona ENCENDER LUCT.", wtmp, 160U);
    luct_paint_text(hdc, g_f_mono, on ? COL_EMERALD : COL_TEXT, 32, 473, wtmp);
    luct_wfmt(wbuf, 256U,
              "Auditoria ciega -> CPU Sis: %.1f%% | Muestras Pre:%u Act:%u Post:%u | Nelson (PayPal)",
              g_audit_sum.last_sys_cpu_pct,
              g_audit_sum.samples_pre,
              g_audit_sum.samples_active,
              g_audit_sum.samples_post);
    luct_paint_text(hdc, g_f_sub, COL_MUTED, 32, 496, wbuf);
}

static LRESULT CALLBACK luct_wnd_proc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam) {
    switch (msg) {
        case WM_CREATE: {
            g_hicon = luct_create_ring_icon();
            if (g_hicon) {
                SendMessageW(hwnd, WM_SETICON, ICON_BIG, (LPARAM)g_hicon);
                SendMessageW(hwnd, WM_SETICON, ICON_SMALL, (LPARAM)g_hicon);
            }

            g_f_title  = CreateFontW(22, 0, 0, 0, FW_BOLD, FALSE, FALSE, FALSE,
                                     DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
            g_f_sub    = CreateFontW(14, 0, 0, 0, FW_NORMAL, FALSE, FALSE, FALSE,
                                     DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
            g_f_bold   = CreateFontW(14, 0, 0, 0, FW_BOLD, FALSE, FALSE, FALSE,
                                     DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
            g_f_metric = CreateFontW(21, 0, 0, 0, FW_BOLD, FALSE, FALSE, FALSE,
                                     DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Consolas");
            g_f_mono   = CreateFontW(15, 0, 0, 0, FW_SEMIBOLD, FALSE, FALSE, FALSE,
                                     DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Consolas");

            g_btn_toggle = CreateWindowW(L"BUTTON", L"ENCENDER LUCT",
                                         WS_CHILD | WS_VISIBLE | BS_OWNERDRAW,
                                         18, 108, 224, 52, hwnd, (HMENU)(UINT_PTR)IDC_BTN_TOGGLE, g_hinst, NULL);
            g_btn_tray   = CreateWindowW(L"BUTTON", L"Minimizar",
                                         WS_CHILD | WS_VISIBLE | BS_OWNERDRAW,
                                         252, 112, 106, 44, hwnd, (HMENU)(UINT_PTR)IDC_BTN_TRAY, g_hinst, NULL);
            g_btn_selftest = CreateWindowW(L"BUTTON", L"Validar Nucleo",
                                           WS_CHILD | WS_VISIBLE | BS_OWNERDRAW,
                                           368, 112, 122, 44, hwnd, (HMENU)(UINT_PTR)IDC_BTN_SELFTEST, g_hinst, NULL);
            g_btn_export = CreateWindowW(L"BUTTON", L"Exportar Log .TXT",
                                         WS_CHILD | WS_VISIBLE | BS_OWNERDRAW,
                                         500, 112, 138, 44, hwnd, (HMENU)(UINT_PTR)IDC_BTN_EXPORT, g_hinst, NULL);
            g_btn_paypal = CreateWindowW(L"BUTTON", L"Apoyar · PayPal",
                                         WS_CHILD | WS_VISIBLE | BS_OWNERDRAW,
                                         648, 112, 114, 44, hwnd, (HMENU)(UINT_PTR)IDC_BTN_PAYPAL, g_hinst, NULL);

            luct_mw_init_tables();
            memset(&g_snap, 0, sizeof(g_snap));
            memset(&g_audit_sum, 0, sizeof(g_audit_sum));
            luct_win_probe_hardware(&g_snap.hw, &g_snap.budget);
            luct_win_audit_init();
            luct_win_audit_get_summary(&g_audit_sum);
            snprintf(g_snap.status_line, sizeof(g_snap.status_line),
                     "Auditoria Pre-Encendido grabando cada 2s. Presiona ENCENDER LUCT.");
            SetTimer(hwnd, LUCT_TIMER_ID, 500U, NULL);
            return 0;
        }

        case WM_TIMER:
            if (wParam == LUCT_TIMER_ID) {
                g_timer_ticks++;
                if (g_timer_ticks == 2U || (g_timer_ticks % 4U) == 0U) {
                    luct_win_audit_sample_tick();
                    luct_win_audit_get_summary(&g_audit_sum);
                }
                if (luct_win_engine_is_running()) {
                    luct_win_get_telemetry(&g_snap);
                } else {
                    luct_win_probe_hardware(&g_snap.hw, &g_snap.budget);
                }
                if (g_status_hold_ticks > 0U) {
                    g_status_hold_ticks--;
                    snprintf(g_snap.status_line, sizeof(g_snap.status_line), "%s", g_status_hold_msg);
                }
                InvalidateRect(hwnd, NULL, FALSE);
            }
            return 0;

        case WM_DRAWITEM:
            luct_draw_owner_button((const DRAWITEMSTRUCT *)lParam);
            return TRUE;

        case WM_COMMAND:
            switch (LOWORD(wParam)) {
                case IDC_BTN_TOGGLE:
                    if (luct_win_engine_is_running()) {
                        luct_win_engine_stop();
                        luct_win_get_telemetry(&g_snap);
                    } else {
                        luct_win_engine_start();
                        luct_win_get_telemetry(&g_snap);
                    }
                    luct_win_audit_sample_tick();
                    luct_win_audit_get_summary(&g_audit_sum);
                    luct_update_button_labels();
                    InvalidateRect(hwnd, NULL, FALSE);
                    break;

                case IDC_BTN_TRAY:
                    luct_tray_show(hwnd);
                    break;

                case IDC_BTN_SELFTEST:
                    g_selftest_ok = luct_mw_run_selftest(0);
                    snprintf(g_snap.status_line, sizeof(g_snap.status_line), "%s",
                             g_selftest_ok == 0
                             ? "Autotest 9B + L1(4032)/L2(36288) paso +5: 100% EXACTO."
                             : "Autotest reporto discrepancia.");
                    InvalidateRect(hwnd, NULL, FALSE);
                    break;

                case IDC_BTN_EXPORT: {
                    char saved[MAX_PATH * 2];
                    memset(saved, 0, sizeof(saved));
                    if (luct_win_audit_export_txt(NULL, saved, sizeof(saved)) == 0) {
                        WCHAR wsaved[MAX_PATH * 2];
                        HINSTANCE sh_rc;
                        size_t slen = strlen(saved);
                        const char *shown = (slen > 140U) ? (saved + slen - 140U) : saved;
                        luct_u8_to_w(saved, wsaved, MAX_PATH * 2);
                        snprintf(g_status_hold_msg, sizeof(g_status_hold_msg),
                                 "Log TXT: %.140s", shown);
                        snprintf(g_snap.status_line, sizeof(g_snap.status_line), "%s", g_status_hold_msg);
                        g_status_hold_ticks = 14U;
                        sh_rc = ShellExecuteW(NULL, L"open", wsaved, NULL, NULL, SW_SHOWNORMAL);
                        if ((INT_PTR)sh_rc <= 32) {
                            ShellExecuteW(NULL, L"open", L"notepad.exe", wsaved, NULL, SW_SHOWNORMAL);
                        }
                    } else {
                        snprintf(g_status_hold_msg, sizeof(g_status_hold_msg),
                                 "No se pudo escribir el archivo .TXT (permisos de carpeta).");
                        snprintf(g_snap.status_line, sizeof(g_snap.status_line), "%s", g_status_hold_msg);
                        g_status_hold_ticks = 10U;
                    }
                    InvalidateRect(hwnd, NULL, FALSE);
                    break;
                }

                case IDC_BTN_PAYPAL:
                    ShellExecuteW(NULL, L"open", LUCT_PAYPAL_URL, NULL, NULL, SW_SHOWNORMAL);
                    break;
            }
            return 0;

        case WM_LUCT_TRAY:
            if (lParam == WM_LBUTTONUP || lParam == WM_LBUTTONDBLCLK || lParam == WM_RBUTTONUP) {
                luct_tray_remove();
                ShowWindow(hwnd, SW_SHOW);
                SetForegroundWindow(hwnd);
            }
            return 0;

        case WM_ERASEBKGND:
            return 1;

        case WM_PAINT: {
            PAINTSTRUCT ps;
            HDC hdc = BeginPaint(hwnd, &ps);
            HDC mem = CreateCompatibleDC(hdc);
            HBITMAP bmp = CreateCompatibleBitmap(hdc, LUCT_W, LUCT_H);
            HGDIOBJ old_bmp = SelectObject(mem, bmp);
            luct_paint_dashboard(hwnd, mem);
            BitBlt(hdc, 0, 0, LUCT_W, LUCT_H, mem, 0, 0, SRCCOPY);
            SelectObject(mem, old_bmp);
            DeleteObject(bmp);
            DeleteDC(mem);
            EndPaint(hwnd, &ps);
            return 0;
        }

        case WM_DESTROY:
            KillTimer(hwnd, LUCT_TIMER_ID);
            luct_tray_remove();
            luct_win_engine_stop();
            if (g_f_title) DeleteObject(g_f_title);
            if (g_f_sub) DeleteObject(g_f_sub);
            if (g_f_bold) DeleteObject(g_f_bold);
            if (g_f_metric) DeleteObject(g_f_metric);
            if (g_f_mono) DeleteObject(g_f_mono);
            if (g_hicon) DestroyIcon(g_hicon);
            PostQuitMessage(0);
            return 0;
    }
    return DefWindowProcW(hwnd, msg, wParam, lParam);
}

int WINAPI wWinMain(HINSTANCE hInstance, HINSTANCE hPrev, LPWSTR lpCmd, int nShow) {
    HANDLE hMutex;
    WNDCLASSEXW wc;
    RECT rc;
    MSG msg;
    INITCOMMONCONTROLSEX icc;
    (void)hPrev;
    (void)lpCmd;

    hMutex = CreateMutexW(NULL, FALSE, LUCT_GUI_MUTEX);
    if (hMutex && GetLastError() == ERROR_ALREADY_EXISTS) {
        HWND existing = FindWindowW(LUCT_GUI_CLASS, NULL);
        if (existing) {
            ShowWindow(existing, SW_RESTORE);
            SetForegroundWindow(existing);
        }
        CloseHandle(hMutex);
        return 0;
    }

    CoInitializeEx(NULL, COINIT_APARTMENTTHREADED);
    icc.dwSize = sizeof(icc);
    icc.dwICC = ICC_STANDARD_CLASSES;
    InitCommonControlsEx(&icc);

    g_hinst = hInstance;
    memset(&wc, 0, sizeof(wc));
    wc.cbSize = sizeof(wc);
    wc.lpfnWndProc = luct_wnd_proc;
    wc.hInstance = hInstance;
    wc.hCursor = LoadCursorW(NULL, (LPCWSTR)IDC_ARROW);
    wc.lpszClassName = LUCT_GUI_CLASS;
    if (!RegisterClassExW(&wc)) {
        CoUninitialize();
        if (hMutex) CloseHandle(hMutex);
        return 1;
    }

    rc.left = 0; rc.top = 0; rc.right = LUCT_W; rc.bottom = LUCT_H;
    AdjustWindowRect(&rc, WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX, FALSE);

    g_hwnd = CreateWindowExW(
        0U,
        LUCT_GUI_CLASS,
        L"LUCT  ·  Acelerador Modular Adaptativo (v1.0)",
        WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX,
        CW_USEDEFAULT, CW_USEDEFAULT,
        rc.right - rc.left, rc.bottom - rc.top,
        NULL, NULL, hInstance, NULL
    );

    if (!g_hwnd) {
        CoUninitialize();
        if (hMutex) CloseHandle(hMutex);
        return 1;
    }

    ShowWindow(g_hwnd, nShow);
    UpdateWindow(g_hwnd);

    while (GetMessageW(&msg, NULL, 0U, 0U) > 0) {
        TranslateMessage(&msg);
        DispatchMessageW(&msg);
    }

    CoUninitialize();
    if (hMutex) CloseHandle(hMutex);
    return (int)msg.wParam;
}

#else
int main(void) {
    return luct_mw_run_selftest(1);
}
#endif
