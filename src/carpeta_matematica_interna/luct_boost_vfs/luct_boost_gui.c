/* ============================================================================
 * LUCT BOOST VFS - INTERFAZ GRAFICA NATIVA WIN32 + SYSTEM TRAY (C99 PURO)
 * ----------------------------------------------------------------------------
 * - Instancia unica garantizada con CreateMutexW (Local\LUCT_Boost_SingleInstance_Mutex).
 * - Limpieza automatica de unidades Z: colgadas al arrancar (DefineDosDeviceW).
 * - Escaner automatico de .exe + ComboBox + [ Examinar .exe... ] +
 *   boton principal [ MONTAR Y LANZAR JUEGO ] con ocultado automatico a bandeja.
 * - Al minimizar, cerrar o lanzar juego, detiene SetTimer (0.0% CPU en reposo).
 * ============================================================================ */

#include "luct_boost_cell.h"

#ifdef _WIN32

#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0A00
#endif
#define WIN32_LEAN_AND_MEAN
#include <windows.h>
#include <commctrl.h>
#include <commdlg.h>
#include <shellapi.h>
#include <shlobj.h>
#include <stdio.h>
#include <wchar.h>

#define LUCT_WND_CLASS              L"LUCTBoostVfsDashboardWnd"
#define LUCT_SINGLE_INSTANCE_MUTEX  L"Local\\LUCT_Boost_SingleInstance_Mutex"
#define LUCT_WND_WIDTH              700
#define LUCT_WND_HEIGHT             560
#define LUCT_GUI_PATH_CHARS         1024U

#define WM_TRAYICON                 (WM_APP + 1)
#define IDT_TELEMETRY_TIMER         1001U
#define IDI_TRAY_ICON               2001U

#define IDC_EDIT_SOURCE_DIR         101
#define IDC_BTN_BROWSE              102
#define IDC_BTN_MOUNT_TOGGLE        103
#define IDC_BTN_PAYPAL              104
#define IDC_COMBO_EXE               105
#define IDC_BTN_BROWSE_EXE          106
#define IDC_BTN_MOUNT_LAUNCH        107

#define IDM_TRAY_OPEN               301
#define IDM_TRAY_TOGGLE_MOUNT       302
#define IDM_TRAY_TELEMETRY          303
#define IDM_TRAY_EXIT               304

#define LUCT_DEFAULT_RAM_MB         128U
#define LUCT_PAYPAL_DONATE_URL      L"https://www.paypal.com/donate/?business=nelson4ntonio%40gmail.com&no_recurring=0&currency_code=USD"

/* Paleta Oscura Moderna (Hardware Dashboard) */
#define COL_BG_DARK                 RGB(13, 18, 28)
#define COL_CARD_BG                 RGB(21, 29, 44)
#define COL_INPUT_BG                RGB(16, 23, 36)
#define COL_BORDER                  RGB(42, 60, 92)
#define COL_TEXT_PRIMARY            RGB(232, 240, 252)
#define COL_TEXT_MUTED              RGB(148, 163, 184)
#define COL_ACCENT_CYAN             RGB(56, 189, 248)
#define COL_ACCENT_EMERALD          RGB(16, 185, 129)
#define COL_ACCENT_AMBER            RGB(245, 158, 11)
#define COL_ACCENT_PAYPAL           RGB(0, 112, 186)

static HINSTANCE        g_hinst = NULL;
static HWND             g_hwnd_main = NULL;
static HWND             g_hwnd_edit_dir = NULL;
static HWND             g_hwnd_btn_browse = NULL;
static HWND             g_hwnd_btn_mount = NULL;
static HWND             g_hwnd_combo_exe = NULL;
static HWND             g_hwnd_btn_browse_exe = NULL;
static HWND             g_hwnd_btn_launch = NULL;
static HWND             g_hwnd_btn_paypal = NULL;
static HICON            g_hicon_app = NULL;
static HBRUSH           g_br_bg = NULL;
static HBRUSH           g_br_card = NULL;
static HBRUSH           g_br_input = NULL;
static HFONT            g_font_title = NULL;
static HFONT            g_font_sub = NULL;
static HFONT            g_font_bold = NULL;
static HFONT            g_font_mono = NULL;
static HFONT            g_font_metric = NULL;
static NOTIFYICONDATAW  g_nid;
static uint8_t          g_tray_added = 0U;
static uint8_t          g_is_hidden = 0U;
static luct_telemetry_t g_last_tel;

static WCHAR luct_ascii_tolower_w(WCHAR ch) {
    if (ch >= L'A' && ch <= L'Z') {
        return (WCHAR)(ch + (L'a' - L'A'));
    }
    return ch;
}

static int luct_wcs_starts_with_icase(const WCHAR *str, const WCHAR *prefix) {
    while (*prefix != L'\0') {
        if (*str == L'\0' || luct_ascii_tolower_w(*str) != luct_ascii_tolower_w(*prefix)) {
            return 0;
        }
        str++;
        prefix++;
    }
    return 1;
}

static int luct_wcs_contains_icase(const WCHAR *haystack, const WCHAR *needle) {
    size_t i;
    size_t nlen;
    if (!haystack || !needle || needle[0] == L'\0') {
        return 0;
    }
    nlen = wcslen(needle);
    for (i = 0U; haystack[i] != L'\0'; i++) {
        size_t j = 0U;
        while (j < nlen && haystack[i + j] != L'\0' &&
               luct_ascii_tolower_w(haystack[i + j]) == luct_ascii_tolower_w(needle[j])) {
            j++;
        }
        if (j == nlen) {
            return 1;
        }
    }
    return 0;
}

/* Genera icono vectorial toroidal LUCT 32x32 en memoria (sin .ico externo) */
static HICON luct_create_vector_icon(void) {
    BITMAPV5HEADER bi;
    HDC hdc;
    HBITMAP hbm_color = NULL;
    HBITMAP hbm_mask = NULL;
    uint32_t *pixels = NULL;
    ICONINFO ii;
    HICON icon = NULL;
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
    hbm_color = CreateDIBSection(hdc, (BITMAPINFO *)&bi, DIB_RGB_COLORS, (void **)&pixels, NULL, 0);
    ReleaseDC(NULL, hdc);
    hbm_mask = CreateBitmap(32, 32, 1, 1, NULL);

    if (hbm_color && hbm_mask && pixels) {
        for (y = 0; y < 32; y++) {
            for (x = 0; x < 32; x++) {
                int dx = x - 16;
                int dy = y - 16;
                int r2 = dx * dx + dy * dy;
                uint32_t col = 0x00000000U;

                if (r2 <= 225) {
                    col = 0xFF0D121CU;
                    if (r2 >= 144 && r2 <= 196) {
                        col = 0xFF38BDF8U;
                    } else if (r2 >= 49 && r2 <= 81) {
                        col = 0xFF10B981U;
                    } else if (r2 <= 16) {
                        col = 0xFFF59E0BU;
                    }
                }
                pixels[y * 32 + x] = col;
            }
        }
        memset(&ii, 0, sizeof(ii));
        ii.fIcon = TRUE;
        ii.hbmColor = hbm_color;
        ii.hbmMask = hbm_mask;
        icon = CreateIconIndirect(&ii);
    }

    if (hbm_color) DeleteObject(hbm_color);
    if (hbm_mask) DeleteObject(hbm_mask);
    return icon;
}

static void luct_update_tray_tooltip(void) {
    const WCHAR *mp = luct_vfs_get_mount_point();
    if (!g_tray_added) {
        return;
    }
    if (luct_vfs_is_mounted()) {
        swprintf_s(g_nid.szTip, 128, L"LUCT Boost VFS \x2014 %s ACTIVA (%u.%02u%%)",
                   mp, g_last_tel.efficiency_bps / 100U, g_last_tel.efficiency_bps % 100U);
    } else {
        wcscpy_s(g_nid.szTip, 128, L"LUCT Boost VFS \x2014 En reposo (0.0% CPU)");
    }
    Shell_NotifyIconW(NIM_MODIFY, &g_nid);
}

static void luct_sync_mount_ui(void) {
    uint8_t mounted = luct_vfs_is_mounted();
    const WCHAR *mp = luct_vfs_get_mount_point();
    WCHAR btn_mount_txt[64];
    WCHAR btn_launch_txt[64];

    swprintf_s(btn_mount_txt, 64, mounted ? L"Desmontar %s" : L"Montar Unidad Z:", mp);
    swprintf_s(btn_launch_txt, 64, mounted ? L"LANZAR JUEGO EN %s" : L"MONTAR Y LANZAR JUEGO", mp);

    SetWindowTextW(g_hwnd_btn_mount, btn_mount_txt);
    SetWindowTextW(g_hwnd_btn_launch, btn_launch_txt);
    EnableWindow(g_hwnd_edit_dir, mounted ? FALSE : TRUE);
    EnableWindow(g_hwnd_btn_browse, mounted ? FALSE : TRUE);
    luct_update_tray_tooltip();
    InvalidateRect(g_hwnd_main, NULL, FALSE);
}

static void luct_hide_to_tray(HWND hwnd) {
    KillTimer(hwnd, IDT_TELEMETRY_TIMER);
    ShowWindow(hwnd, SW_HIDE);
    g_is_hidden = 1U;
    luct_update_tray_tooltip();
}

static void luct_restore_from_tray(HWND hwnd) {
    g_is_hidden = 0U;
    ShowWindow(hwnd, SW_SHOW);
    ShowWindow(hwnd, SW_RESTORE);
    SetForegroundWindow(hwnd);
    luct_vfs_get_telemetry(&g_last_tel);
    SetTimer(hwnd, IDT_TELEMETRY_TIMER, 500U, NULL);
    InvalidateRect(hwnd, NULL, FALSE);
}

static void luct_scan_executables_in_dir(const WCHAR *dir) {
    WCHAR pattern[LUCT_GUI_PATH_CHARS];
    WIN32_FIND_DATAW fd;
    HANDLE h_find;
    size_t len;
    int best_idx = 0;
    int idx = 0;
    int found_preferred = 0;

    if (!g_hwnd_combo_exe || !dir || dir[0] == L'\0') {
        return;
    }

    SendMessageW(g_hwnd_combo_exe, CB_RESETCONTENT, 0, 0);

    len = wcslen(dir);
    if (len + 8U >= LUCT_GUI_PATH_CHARS) {
        return;
    }
    if (dir[len - 1U] == L'\\' || dir[len - 1U] == L'/') {
        swprintf_s(pattern, LUCT_GUI_PATH_CHARS, L"%s*.exe", dir);
    } else {
        swprintf_s(pattern, LUCT_GUI_PATH_CHARS, L"%s\\*.exe", dir);
    }

    h_find = FindFirstFileW(pattern, &fd);
    if (h_find != INVALID_HANDLE_VALUE) {
        do {
            if (!(fd.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY)) {
                SendMessageW(g_hwnd_combo_exe, CB_ADDSTRING, 0, (LPARAM)fd.cFileName);
                if (!found_preferred &&
                    !luct_wcs_contains_icase(fd.cFileName, L"unins") &&
                    !luct_wcs_contains_icase(fd.cFileName, L"crash") &&
                    !luct_wcs_contains_icase(fd.cFileName, L"handler") &&
                    !luct_wcs_contains_icase(fd.cFileName, L"crs-") &&
                    !luct_wcs_contains_icase(fd.cFileName, L"reporter") &&
                    !luct_wcs_contains_icase(fd.cFileName, L"redist") &&
                    !luct_wcs_contains_icase(fd.cFileName, L"setup")) {
                    best_idx = idx;
                    found_preferred = 1;
                }
                idx++;
            }
        } while (FindNextFileW(h_find, &fd));
        FindClose(h_find);
    }

    if (idx > 0) {
        SendMessageW(g_hwnd_combo_exe, CB_SETCURSEL, (WPARAM)best_idx, 0);
    }
}

static void luct_browse_folder(HWND hwnd) {
    BROWSEINFOW bi;
    PIDLIST_ABSOLUTE pidl;
    WCHAR chosen[MAX_PATH];

    memset(&bi, 0, sizeof(bi));
    bi.hwndOwner = hwnd;
    bi.lpszTitle = L"Selecciona la carpeta del juego (ej. D:\\Juegos\\GoWR) para acelerar en Z:";
    bi.ulFlags = BIF_RETURNONLYFSDIRS | BIF_NEWDIALOGSTYLE;

    pidl = SHBrowseForFolderW(&bi);
    if (pidl) {
        if (SHGetPathFromIDListW(pidl, chosen)) {
            SetWindowTextW(g_hwnd_edit_dir, chosen);
            luct_scan_executables_in_dir(chosen);
        }
        CoTaskMemFree(pidl);
    }
}

static void luct_browse_executable(HWND hwnd) {
    OPENFILENAMEW ofn;
    WCHAR file_buf[LUCT_GUI_PATH_CHARS];
    WCHAR cur_dir[LUCT_GUI_PATH_CHARS];
    size_t dir_len;

    memset(&ofn, 0, sizeof(ofn));
    memset(file_buf, 0, sizeof(file_buf));
    GetWindowTextW(g_hwnd_edit_dir, cur_dir, (int)LUCT_GUI_PATH_CHARS);

    ofn.lStructSize = sizeof(ofn);
    ofn.hwndOwner = hwnd;
    ofn.lpstrFilter = L"Ejecutables de Windows (*.exe)\0*.exe\0Todos los archivos (*.*)\0*.*\0";
    ofn.lpstrFile = file_buf;
    ofn.nMaxFile = (DWORD)LUCT_GUI_PATH_CHARS;
    ofn.lpstrInitialDir = (cur_dir[0] != L'\0') ? cur_dir : NULL;
    ofn.lpstrTitle = L"Seleccionar ejecutable (.exe) del juego";
    ofn.Flags = OFN_FILEMUSTEXIST | OFN_PATHMUSTEXIST | OFN_NOCHANGEDIR;

    if (!GetOpenFileNameW(&ofn)) {
        return;
    }

    dir_len = wcslen(cur_dir);
    while (dir_len > 0U && (cur_dir[dir_len - 1U] == L'\\' || cur_dir[dir_len - 1U] == L'/')) {
        cur_dir[--dir_len] = L'\0';
    }

    if (dir_len > 0U &&
        luct_wcs_starts_with_icase(file_buf, cur_dir) &&
        (file_buf[dir_len] == L'\\' || file_buf[dir_len] == L'/')) {
        const WCHAR *rel_exe = file_buf + dir_len + 1U;
        int match = (int)SendMessageW(g_hwnd_combo_exe, CB_FINDSTRINGEXACT, (WPARAM)-1, (LPARAM)rel_exe);
        if (match == CB_ERR) {
            match = (int)SendMessageW(g_hwnd_combo_exe, CB_ADDSTRING, 0, (LPARAM)rel_exe);
        }
        if (match != CB_ERR) {
            SendMessageW(g_hwnd_combo_exe, CB_SETCURSEL, (WPARAM)match, 0);
        }
        SetWindowTextW(g_hwnd_combo_exe, rel_exe);
    } else if (!luct_vfs_is_mounted()) {
        WCHAR parent_dir[LUCT_GUI_PATH_CHARS];
        WCHAR *last_sep;
        wcsncpy_s(parent_dir, LUCT_GUI_PATH_CHARS, file_buf, _TRUNCATE);
        last_sep = wcsrchr(parent_dir, L'\\');
        if (last_sep) {
            const WCHAR *exe_name = last_sep + 1U;
            *last_sep = L'\0';
            SetWindowTextW(g_hwnd_edit_dir, parent_dir);
            luct_scan_executables_in_dir(parent_dir);
            SetWindowTextW(g_hwnd_combo_exe, exe_name);
        }
    } else {
        MessageBoxW(
            hwnd,
            L"La unidad Z: esta montada. Selecciona un .exe dentro de la carpeta origen actual o desmonta Z: primero.",
            L"LUCT Boost VFS",
            MB_ICONINFORMATION | MB_OK
        );
    }
}

static int luct_mount_internal(HWND hwnd, const WCHAR *source_dir) {
    static const WCHAR * const k_drive_candidates[] = { L"Z:", L"Y:", L"X:", L"W:", L"V:" };
    size_t idx;
    int last_rc = -1;
    uint32_t last_err = 0U;

    for (idx = 0U; idx < (sizeof(k_drive_candidates) / sizeof(k_drive_candidates[0])); idx++) {
        const WCHAR *drv = k_drive_candidates[idx];
        uint32_t wait_ms = (idx == 0U) ? 2000U : 1200U;
        last_rc = luct_vfs_mount(source_dir, drv, LUCT_DEFAULT_RAM_MB);
        if (last_rc == -1 || last_rc == -2 || last_rc == -3 || last_rc == -4 || last_rc == -6) {
            last_err = luct_vfs_get_last_error();
            break;
        }
        if (last_rc == 0) {
            if (luct_vfs_verify_ready(drv, wait_ms)) {
                luct_vfs_get_telemetry(&g_last_tel);
                return 1;
            }
            last_err = luct_vfs_get_last_error();
            luct_vfs_unmount();
            luct_vfs_cleanup_stale_drive(drv);
        } else {
            last_err = luct_vfs_get_last_error();
        }
    }

    {
        WCHAR msg[320];
        if (last_rc == -2) {
            wcscpy_s(msg, 320, L"La carpeta de origen no existe. Selecciona un directorio valido.");
        } else if (last_rc == -3) {
            wcscpy_s(msg, 320, L"Memoria RAM insuficiente para reservar la cache LUCT.");
        } else if (last_rc == -4 || last_rc == -5 || last_rc == -6) {
            swprintf_s(msg, 320,
                       L"No se pudo inicializar WinFsp (rc=%d, Win32=%lu). Verifica WinFsp o reinicia el equipo si Z: quedo bloqueada en kernel.",
                       last_rc, (unsigned long)last_err);
        } else {
            swprintf_s(msg, 320,
                       L"WinFsp monto la unidad pero no respondio al sondeo de archivos (Win32=%lu, ops=%lu). Reinicia el servicio WinFsp.Launcher o el equipo.",
                       (unsigned long)last_err, (unsigned long)luct_vfs_get_ops_count());
        }
        MessageBoxW(hwnd, msg, L"LUCT Boost VFS", MB_ICONWARNING | MB_OK);
    }
    return 0;
}

static void luct_toggle_mount_action(HWND hwnd) {
    WCHAR source_dir[LUCT_GUI_PATH_CHARS];

    if (luct_vfs_is_mounted()) {
        WCHAR mp_copy[8];
        wcsncpy_s(mp_copy, 8, luct_vfs_get_mount_point(), _TRUNCATE);
        luct_vfs_unmount();
        luct_vfs_cleanup_stale_drive(mp_copy);
        memset(&g_last_tel, 0, sizeof(g_last_tel));
        luct_sync_mount_ui();
        return;
    }

    GetWindowTextW(g_hwnd_edit_dir, source_dir, (int)LUCT_GUI_PATH_CHARS);
    (void)luct_mount_internal(hwnd, source_dir);
    luct_sync_mount_ui();
}

static void luct_mount_and_launch_action(HWND hwnd) {
    WCHAR source_dir[LUCT_GUI_PATH_CHARS];
    WCHAR exe_rel[LUCT_GUI_PATH_CHARS];
    WCHAR target_exe[LUCT_GUI_PATH_CHARS];
    WCHAR work_dir[LUCT_GUI_PATH_CHARS];
    const WCHAR *mp;
    const WCHAR *rel_ptr;
    WCHAR *last_sep;
    STARTUPINFOW si;
    PROCESS_INFORMATION pi;
    DWORD attrs;

    GetWindowTextW(g_hwnd_edit_dir, source_dir, (int)LUCT_GUI_PATH_CHARS);
    GetWindowTextW(g_hwnd_combo_exe, exe_rel, (int)LUCT_GUI_PATH_CHARS);

    if (source_dir[0] == L'\0') {
        MessageBoxW(hwnd, L"Selecciona primero la carpeta del juego.", L"LUCT Boost VFS", MB_ICONWARNING | MB_OK);
        return;
    }
    if (exe_rel[0] == L'\0') {
        MessageBoxW(
            hwnd,
            L"No hay ningun ejecutable (.exe) seleccionado. Usa la lista desplegable o 'Examinar .exe...'.",
            L"LUCT Boost VFS",
            MB_ICONWARNING | MB_OK
        );
        return;
    }

    if (!luct_vfs_is_mounted()) {
        if (!luct_mount_internal(hwnd, source_dir)) {
            luct_sync_mount_ui();
            return;
        }
        luct_sync_mount_ui();
    } else if (!luct_vfs_verify_ready(luct_vfs_get_mount_point(), 1000U)) {
        MessageBoxW(hwnd, L"La unidad virtual no responde. Desmonta y vuelve a intentar.", L"LUCT Boost VFS", MB_ICONWARNING | MB_OK);
        return;
    }

    mp = luct_vfs_get_mount_point();
    rel_ptr = exe_rel;
    while (*rel_ptr == L'\\' || *rel_ptr == L'/') {
        rel_ptr++;
    }
    if (wcslen(rel_ptr) + 4U >= LUCT_GUI_PATH_CHARS) {
        MessageBoxW(hwnd, L"La ruta del ejecutable excede el limite permitido.", L"LUCT Boost VFS", MB_ICONWARNING | MB_OK);
        return;
    }

    swprintf_s(target_exe, LUCT_GUI_PATH_CHARS, L"%s\\%s", mp, rel_ptr);
    attrs = GetFileAttributesW(target_exe);
    if (attrs == INVALID_FILE_ATTRIBUTES || (attrs & FILE_ATTRIBUTE_DIRECTORY)) {
        WCHAR not_found_msg[LUCT_GUI_PATH_CHARS + 128U];
        swprintf_s(not_found_msg, LUCT_GUI_PATH_CHARS + 128U,
                   L"No se encontro %s dentro de la unidad virtual (Win32=%lu).",
                   target_exe, (unsigned long)GetLastError());
        MessageBoxW(hwnd, not_found_msg, L"LUCT Boost VFS", MB_ICONWARNING | MB_OK);
        return;
    }

    wcsncpy_s(work_dir, LUCT_GUI_PATH_CHARS, target_exe, _TRUNCATE);
    last_sep = wcsrchr(work_dir, L'\\');
    if (last_sep && last_sep > work_dir + 2) {
        *last_sep = L'\0';
    } else {
        swprintf_s(work_dir, LUCT_GUI_PATH_CHARS, L"%s\\", mp);
    }

    memset(&si, 0, sizeof(si));
    memset(&pi, 0, sizeof(pi));
    si.cb = sizeof(si);

    if (CreateProcessW(target_exe, NULL, NULL, NULL, FALSE, 0, NULL, work_dir, &si, &pi)) {
        CloseHandle(pi.hThread);
        CloseHandle(pi.hProcess);
        luct_hide_to_tray(hwnd);
        return;
    }

    if (GetLastError() == ERROR_ELEVATION_REQUIRED) {
        HINSTANCE sh = ShellExecuteW(hwnd, L"open", target_exe, NULL, work_dir, SW_SHOWNORMAL);
        if ((INT_PTR)sh > 32) {
            luct_hide_to_tray(hwnd);
            return;
        }
    }

    {
        WCHAR err_msg[LUCT_GUI_PATH_CHARS + 128U];
        swprintf_s(err_msg, LUCT_GUI_PATH_CHARS + 128U,
                   L"No se pudo iniciar %s (Codigo Win32: %lu).", target_exe, (unsigned long)GetLastError());
        MessageBoxW(hwnd, err_msg, L"LUCT Boost VFS", MB_ICONERROR | MB_OK);
    }
}

static void luct_show_tray_menu(HWND hwnd) {
    POINT pt;
    HMENU hmenu;
    uint8_t mounted = luct_vfs_is_mounted();

    GetCursorPos(&pt);
    hmenu = CreatePopupMenu();
    if (!hmenu) {
        return;
    }

    AppendMenuW(hmenu, MF_STRING, IDM_TRAY_OPEN, L"Abrir Panel");
    AppendMenuW(hmenu, MF_STRING, IDM_TRAY_TOGGLE_MOUNT,
                mounted ? L"Desmontar Z:" : L"Montar Z:");
    AppendMenuW(hmenu, MF_STRING, IDM_TRAY_TELEMETRY, L"Ver Telemetria");
    AppendMenuW(hmenu, MF_SEPARATOR, 0, NULL);
    AppendMenuW(hmenu, MF_STRING, IDM_TRAY_EXIT, L"Salir");

    SetForegroundWindow(hwnd);
    TrackPopupMenu(hmenu, TPM_RIGHTBUTTON | TPM_BOTTOMALIGN, pt.x, pt.y, 0, hwnd, NULL);
    PostMessageW(hwnd, WM_NULL, 0, 0);
    DestroyMenu(hmenu);
}

static void luct_draw_rounded_card(HDC hdc, RECT rc, COLORREF fill, COLORREF border) {
    HBRUSH br = CreateSolidBrush(fill);
    HPEN pen = CreatePen(PS_SOLID, 1, border);
    HBRUSH old_br = (HBRUSH)SelectObject(hdc, br);
    HPEN old_pen = (HPEN)SelectObject(hdc, pen);

    RoundRect(hdc, rc.left, rc.top, rc.right, rc.bottom, 12, 12);

    SelectObject(hdc, old_br);
    SelectObject(hdc, old_pen);
    DeleteObject(br);
    DeleteObject(pen);
}

static void luct_text_out_w(HDC hdc, int x, int y, const WCHAR *text) {
    TextOutW(hdc, x, y, text, (int)wcslen(text));
}

static void luct_paint_dashboard(HWND hwnd, HDC hdc) {
    RECT client;
    HDC memdc;
    HBITMAP bmp;
    HBITMAP old_bmp;
    uint8_t mounted = luct_vfs_is_mounted();
    WCHAR buf[128];

    GetClientRect(hwnd, &client);
    memdc = CreateCompatibleDC(hdc);
    bmp = CreateCompatibleBitmap(hdc, client.right, client.bottom);
    old_bmp = (HBITMAP)SelectObject(memdc, bmp);

    FillRect(memdc, &client, g_br_bg);
    SetBkMode(memdc, TRANSPARENT);

    /* 1. Cabecera con Logo + Titulo */
    RECT hdr = { 18, 14, client.right - 18, 86 };
    luct_draw_rounded_card(memdc, hdr, COL_CARD_BG, COL_BORDER);
    if (g_hicon_app) {
        DrawIconEx(memdc, 34, 30, g_hicon_app, 36, 36, 0, NULL, DI_NORMAL);
    }

    SelectObject(memdc, g_font_title);
    SetTextColor(memdc, COL_TEXT_PRIMARY);
    luct_text_out_w(memdc, 82, 24, L"LUCT Boost VFS \x2014 Acelerador de Almacenamiento Posicional");

    SelectObject(memdc, g_font_sub);
    SetTextColor(memdc, COL_TEXT_MUTED);
    luct_text_out_w(memdc, 82, 52, L"Motor C99 Branchless O(1) \x00B7 1024 SRWLOCK \x00B7 Superpaginas 1 MiB");

    /* Pastilla de estado Z:/Y: */
    RECT pill = { client.right - 144, 30, client.right - 32, 58 };
    luct_draw_rounded_card(
        memdc,
        pill,
        mounted ? RGB(10, 62, 48) : RGB(44, 36, 18),
        mounted ? COL_ACCENT_EMERALD : COL_ACCENT_AMBER
    );
    SelectObject(memdc, g_font_bold);
    SetTextColor(memdc, mounted ? COL_ACCENT_EMERALD : COL_ACCENT_AMBER);
    {
        WCHAR pill_txt[32];
        swprintf_s(pill_txt, 32, mounted ? L"%s ACTIVO" : L"EN REPOSO", luct_vfs_get_mount_point());
        DrawTextW(memdc, pill_txt, -1, &pill, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
    }

    /* 2. Tarjeta Selector de Carpeta + Lanzador Directo en Z: */
    RECT src_card = { 18, 98, client.right - 18, 232 };
    luct_draw_rounded_card(memdc, src_card, COL_CARD_BG, COL_BORDER);
    SelectObject(memdc, g_font_bold);
    SetTextColor(memdc, COL_ACCENT_CYAN);
    luct_text_out_w(memdc, 34, 108, L"Carpeta de Origen y Lanzador Directo en Unidad Virtual Z:");

    SelectObject(memdc, g_font_sub);
    SetTextColor(memdc, COL_TEXT_MUTED);
    luct_text_out_w(memdc, 34, 166, L"Ejecutable detectado (.exe) para lanzar desde Z:\\:");

    /* 3. Panel de Telemetria en Vivo (SetTimer 500 ms) */
    RECT tel_card = { 18, 244, client.right - 18, 430 };
    luct_draw_rounded_card(memdc, tel_card, COL_CARD_BG, COL_BORDER);

    SelectObject(memdc, g_font_bold);
    SetTextColor(memdc, COL_TEXT_PRIMARY);
    luct_text_out_w(memdc, 34, 258, L"Telemetria en Vivo (Actualizacion cada 500 ms / 0.0% CPU en bandeja)");

    /* Barra de Eficiencia de Bypass (%) */
    SelectObject(memdc, g_font_sub);
    SetTextColor(memdc, COL_TEXT_MUTED);
    luct_text_out_w(memdc, 34, 288, L"Eficiencia de Bypass en RAM:");

    swprintf_s(buf, 128, L"%u.%02u %%",
               g_last_tel.efficiency_bps / 100U, g_last_tel.efficiency_bps % 100U);
    SelectObject(memdc, g_font_bold);
    SetTextColor(memdc, COL_ACCENT_EMERALD);
    luct_text_out_w(memdc, client.right - 110, 286, buf);

    RECT bar_bg = { 34, 310, client.right - 34, 332 };
    luct_draw_rounded_card(memdc, bar_bg, COL_INPUT_BG, COL_BORDER);

    uint32_t bar_w = (uint32_t)(bar_bg.right - bar_bg.left - 4);
    uint32_t fill_w = (bar_w * g_last_tel.efficiency_bps) / 10000U;
    if (fill_w > 0U) {
        RECT bar_fill = {
            bar_bg.left + 2,
            bar_bg.top + 2,
            bar_bg.left + 2 + (LONG)fill_w,
            bar_bg.bottom - 2
        };
        HBRUSH br_fill = CreateSolidBrush(COL_ACCENT_EMERALD);
        FillRect(memdc, &bar_fill, br_fill);
        DeleteObject(br_fill);
    }

    /* 3 Sub-tarjetas de metricas numericas */
    int card_w = (client.right - 36 - 48) / 3;
    RECT m1 = { 34, 348, 34 + card_w, 416 };
    RECT m2 = { 34 + card_w + 16, 348, 34 + 2 * card_w + 16, 416 };
    RECT m3 = { 34 + 2 * card_w + 32, 348, client.right - 34, 416 };

    luct_draw_rounded_card(memdc, m1, COL_INPUT_BG, COL_BORDER);
    luct_draw_rounded_card(memdc, m2, COL_INPUT_BG, COL_BORDER);
    luct_draw_rounded_card(memdc, m3, COL_INPUT_BG, COL_BORDER);

    SelectObject(memdc, g_font_sub);
    SetTextColor(memdc, COL_TEXT_MUTED);
    luct_text_out_w(memdc, m1.left + 12, m1.top + 8, L"Aciertos RAM (Hits)");
    luct_text_out_w(memdc, m2.left + 12, m2.top + 8, L"Fallbacks a Disco");
    luct_text_out_w(memdc, m3.left + 12, m3.top + 8, L"Trafico Ahorrado (MB)");

    SelectObject(memdc, g_font_metric);
    SetTextColor(memdc, COL_ACCENT_EMERALD);
    swprintf_s(buf, 128, L"%llu", (unsigned long long)g_last_tel.bypass_hits);
    luct_text_out_w(memdc, m1.left + 12, m1.top + 30, buf);

    SetTextColor(memdc, COL_ACCENT_AMBER);
    swprintf_s(buf, 128, L"%llu", (unsigned long long)g_last_tel.cpu_fallbacks);
    luct_text_out_w(memdc, m2.left + 12, m2.top + 30, buf);

    {
        uint64_t saved_bytes = g_last_tel.bypass_hits * (uint64_t)LUCT_BLOCK_SIZE;
        uint64_t saved_mb_int = saved_bytes / (1024ULL * 1024ULL);
        uint64_t saved_mb_dec = ((saved_bytes % (1024ULL * 1024ULL)) * 100ULL) / (1024ULL * 1024ULL);
        SetTextColor(memdc, COL_ACCENT_CYAN);
        swprintf_s(buf, 128, L"%llu.%02llu MB",
                   (unsigned long long)saved_mb_int, (unsigned long long)saved_mb_dec);
        luct_text_out_w(memdc, m3.left + 12, m3.top + 30, buf);
    }

    /* 4. Pie de ventana: aclaracion honesta */
    RECT note_rc = { 18, 444, client.right - 252, 504 };
    SelectObject(memdc, g_font_sub);
    SetTextColor(memdc, COL_TEXT_MUTED);
    DrawTextW(
        memdc,
        L"Acelerador VFS en modo usuario basado en conmutacion branchless. "
        L"Soporta archivos >4 GiB, instancia unica y limpieza automatica de Z:. 100% seguro.",
        -1,
        &note_rc,
        DT_LEFT | DT_WORDBREAK
    );

    BitBlt(hdc, 0, 0, client.right, client.bottom, memdc, 0, 0, SRCCOPY);
    SelectObject(memdc, old_bmp);
    DeleteObject(bmp);
    DeleteDC(memdc);
}

static void luct_draw_owner_button(const DRAWITEMSTRUCT *dis) {
    COLORREF bg = RGB(36, 52, 78);
    COLORREF border = COL_BORDER;
    COLORREF fg = COL_TEXT_PRIMARY;
    WCHAR text[128];
    RECT rc = dis->rcItem;

    if (dis->CtlID == IDC_BTN_MOUNT_LAUNCH) {
        bg = (dis->itemState & ODS_SELECTED) ? RGB(5, 150, 105) : COL_ACCENT_EMERALD;
        border = RGB(110, 231, 183);
        fg = RGB(8, 15, 22);
    } else if (dis->CtlID == IDC_BTN_MOUNT_TOGGLE) {
        if (luct_vfs_is_mounted()) {
            bg = (dis->itemState & ODS_SELECTED) ? RGB(153, 27, 27) : RGB(185, 28, 28);
            border = RGB(248, 113, 113);
        } else {
            bg = (dis->itemState & ODS_SELECTED) ? RGB(14, 116, 144) : RGB(8, 145, 178);
            border = COL_ACCENT_CYAN;
        }
    } else if (dis->CtlID == IDC_BTN_PAYPAL) {
        bg = (dis->itemState & ODS_SELECTED) ? RGB(0, 92, 156) : COL_ACCENT_PAYPAL;
        border = COL_ACCENT_CYAN;
    } else if (dis->itemState & ODS_DISABLED) {
        bg = RGB(25, 32, 46);
        fg = COL_TEXT_MUTED;
    } else if (dis->itemState & ODS_SELECTED) {
        bg = RGB(49, 70, 104);
    }

    luct_draw_rounded_card(dis->hDC, rc, bg, border);
    GetWindowTextW(dis->hwndItem, text, 128);
    SetBkMode(dis->hDC, TRANSPARENT);
    SetTextColor(dis->hDC, fg);
    SelectObject(dis->hDC, g_font_bold);
    DrawTextW(dis->hDC, text, -1, &rc, DT_CENTER | DT_VCENTER | DT_SINGLELINE);
}

static LRESULT CALLBACK luct_wnd_proc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam) {
    switch (msg) {
        case WM_CREATE: {
            g_br_bg    = CreateSolidBrush(COL_BG_DARK);
            g_br_card  = CreateSolidBrush(COL_CARD_BG);
            g_br_input = CreateSolidBrush(COL_INPUT_BG);

            g_font_title  = CreateFontW(19, 0, 0, 0, FW_BOLD, 0, 0, 0, DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
            g_font_sub    = CreateFontW(14, 0, 0, 0, FW_NORMAL, 0, 0, 0, DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
            g_font_bold   = CreateFontW(15, 0, 0, 0, FW_BOLD, 0, 0, 0, DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Segoe UI");
            g_font_mono   = CreateFontW(15, 0, 0, 0, FW_NORMAL, 0, 0, 0, DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Consolas");
            g_font_metric = CreateFontW(22, 0, 0, 0, FW_BOLD, 0, 0, 0, DEFAULT_CHARSET, 0, 0, CLEARTYPE_QUALITY, 0, L"Consolas");

            g_hwnd_edit_dir = CreateWindowExW(
                WS_EX_CLIENTEDGE, L"EDIT", L"C:\\LUCT_Target",
                WS_CHILD | WS_VISIBLE | ES_AUTOHSCROLL | WS_TABSTOP,
                34, 132, 344, 28,
                hwnd, (HMENU)(UINT_PTR)IDC_EDIT_SOURCE_DIR, g_hinst, NULL
            );
            SendMessageW(g_hwnd_edit_dir, WM_SETFONT, (WPARAM)g_font_mono, TRUE);

            g_hwnd_btn_browse = CreateWindowExW(
                0, L"BUTTON", L"Examinar...",
                WS_CHILD | WS_VISIBLE | BS_OWNERDRAW | WS_TABSTOP,
                388, 132, 110, 28,
                hwnd, (HMENU)(UINT_PTR)IDC_BTN_BROWSE, g_hinst, NULL
            );

            g_hwnd_btn_mount = CreateWindowExW(
                0, L"BUTTON", L"Montar Unidad Z:",
                WS_CHILD | WS_VISIBLE | BS_OWNERDRAW | WS_TABSTOP,
                508, 132, 158, 28,
                hwnd, (HMENU)(UINT_PTR)IDC_BTN_MOUNT_TOGGLE, g_hinst, NULL
            );

            g_hwnd_combo_exe = CreateWindowExW(
                0, L"ComboBox", NULL,
                WS_CHILD | WS_VISIBLE | CBS_DROPDOWN | CBS_AUTOHSCROLL | WS_VSCROLL | WS_TABSTOP,
                34, 188, 294, 180,
                hwnd, (HMENU)(UINT_PTR)IDC_COMBO_EXE, g_hinst, NULL
            );
            SendMessageW(g_hwnd_combo_exe, WM_SETFONT, (WPARAM)g_font_mono, TRUE);

            g_hwnd_btn_browse_exe = CreateWindowExW(
                0, L"BUTTON", L"Examinar .exe...",
                WS_CHILD | WS_VISIBLE | BS_OWNERDRAW | WS_TABSTOP,
                338, 188, 122, 28,
                hwnd, (HMENU)(UINT_PTR)IDC_BTN_BROWSE_EXE, g_hinst, NULL
            );

            g_hwnd_btn_launch = CreateWindowExW(
                0, L"BUTTON", L"MONTAR Y LANZAR JUEGO",
                WS_CHILD | WS_VISIBLE | BS_OWNERDRAW | WS_TABSTOP,
                470, 188, 196, 28,
                hwnd, (HMENU)(UINT_PTR)IDC_BTN_MOUNT_LAUNCH, g_hinst, NULL
            );

            g_hwnd_btn_paypal = CreateWindowExW(
                0, L"BUTTON", L"\x2615 Apoyar el Proyecto en PayPal",
                WS_CHILD | WS_VISIBLE | BS_OWNERDRAW | WS_TABSTOP,
                454, 452, 228, 36,
                hwnd, (HMENU)(UINT_PTR)IDC_BTN_PAYPAL, g_hinst, NULL
            );

            luct_scan_executables_in_dir(L"C:\\LUCT_Target");

            memset(&g_nid, 0, sizeof(g_nid));
            g_nid.cbSize = sizeof(NOTIFYICONDATAW);
            g_nid.hWnd = hwnd;
            g_nid.uID = IDI_TRAY_ICON;
            g_nid.uFlags = NIF_ICON | NIF_MESSAGE | NIF_TIP;
            g_nid.uCallbackMessage = WM_TRAYICON;
            g_nid.hIcon = g_hicon_app;
            wcscpy_s(g_nid.szTip, 128, L"LUCT Boost VFS \x2014 En reposo");
            if (Shell_NotifyIconW(NIM_ADD, &g_nid)) {
                g_tray_added = 1U;
            }

            SetTimer(hwnd, IDT_TELEMETRY_TIMER, 500U, NULL);
            return 0;
        }

        case WM_TIMER:
            if (wParam == IDT_TELEMETRY_TIMER && !g_is_hidden) {
                luct_vfs_get_telemetry(&g_last_tel);
                luct_update_tray_tooltip();
                RECT tel_rc = { 18, 244, LUCT_WND_WIDTH - 18, 434 };
                InvalidateRect(hwnd, &tel_rc, FALSE);
            }
            return 0;

        case WM_COMMAND:
            if (LOWORD(wParam) == IDC_EDIT_SOURCE_DIR && HIWORD(wParam) == EN_KILLFOCUS) {
                WCHAR dir_buf[LUCT_GUI_PATH_CHARS];
                GetWindowTextW(g_hwnd_edit_dir, dir_buf, (int)LUCT_GUI_PATH_CHARS);
                if (!luct_vfs_is_mounted() && dir_buf[0] != L'\0') {
                    luct_scan_executables_in_dir(dir_buf);
                }
                return 0;
            }
            switch (LOWORD(wParam)) {
                case IDC_BTN_BROWSE:
                    luct_browse_folder(hwnd);
                    return 0;
                case IDC_BTN_BROWSE_EXE:
                    luct_browse_executable(hwnd);
                    return 0;
                case IDC_BTN_MOUNT_LAUNCH:
                    luct_mount_and_launch_action(hwnd);
                    return 0;
                case IDC_BTN_MOUNT_TOGGLE:
                case IDM_TRAY_TOGGLE_MOUNT:
                    luct_toggle_mount_action(hwnd);
                    return 0;
                case IDC_BTN_PAYPAL:
                    ShellExecuteW(NULL, L"open", LUCT_PAYPAL_DONATE_URL, NULL, NULL, SW_SHOWNORMAL);
                    return 0;
                case IDM_TRAY_OPEN:
                case IDM_TRAY_TELEMETRY:
                    luct_restore_from_tray(hwnd);
                    return 0;
                case IDM_TRAY_EXIT: {
                    WCHAR mp_copy[8];
                    wcsncpy_s(mp_copy, 8, luct_vfs_get_mount_point(), _TRUNCATE);
                    luct_vfs_unmount();
                    luct_vfs_cleanup_stale_drive(mp_copy);
                    if (g_tray_added) {
                        Shell_NotifyIconW(NIM_DELETE, &g_nid);
                        g_tray_added = 0U;
                    }
                    DestroyWindow(hwnd);
                    return 0;
                }
                default:
                    break;
            }
            break;

        case WM_SYSCOMMAND:
            if ((wParam & 0xFFF0U) == SC_MINIMIZE) {
                luct_hide_to_tray(hwnd);
                return 0;
            }
            break;

        case WM_CLOSE:
            luct_hide_to_tray(hwnd);
            return 0;

        case WM_TRAYICON:
            if (lParam == WM_LBUTTONDBLCLK) {
                luct_restore_from_tray(hwnd);
            } else if (lParam == WM_RBUTTONUP || lParam == WM_CONTEXTMENU) {
                luct_show_tray_menu(hwnd);
            }
            return 0;

        case WM_CTLCOLOREDIT:
        case WM_CTLCOLORLISTBOX: {
            HDC hdc = (HDC)wParam;
            SetTextColor(hdc, COL_TEXT_PRIMARY);
            SetBkColor(hdc, COL_INPUT_BG);
            return (LRESULT)g_br_input;
        }

        case WM_DRAWITEM:
            luct_draw_owner_button((const DRAWITEMSTRUCT *)lParam);
            return TRUE;

        case WM_ERASEBKGND:
            return 1;

        case WM_PAINT: {
            PAINTSTRUCT ps;
            HDC hdc = BeginPaint(hwnd, &ps);
            luct_paint_dashboard(hwnd, hdc);
            EndPaint(hwnd, &ps);
            return 0;
        }

        case WM_DESTROY: {
            WCHAR mp_copy[8];
            KillTimer(hwnd, IDT_TELEMETRY_TIMER);
            wcsncpy_s(mp_copy, 8, luct_vfs_get_mount_point(), _TRUNCATE);
            luct_vfs_unmount();
            luct_vfs_cleanup_stale_drive(mp_copy);
            if (g_tray_added) {
                Shell_NotifyIconW(NIM_DELETE, &g_nid);
                g_tray_added = 0U;
            }
            if (g_br_bg) DeleteObject(g_br_bg);
            if (g_br_card) DeleteObject(g_br_card);
            if (g_br_input) DeleteObject(g_br_input);
            if (g_font_title) DeleteObject(g_font_title);
            if (g_font_sub) DeleteObject(g_font_sub);
            if (g_font_bold) DeleteObject(g_font_bold);
            if (g_font_mono) DeleteObject(g_font_mono);
            if (g_font_metric) DeleteObject(g_font_metric);
            PostQuitMessage(0);
            return 0;
        }

        default:
            break;
    }
    return DefWindowProcW(hwnd, msg, wParam, lParam);
}

int WINAPI wWinMain(HINSTANCE hInstance, HINSTANCE hPrevInstance, PWSTR lpCmdLine, int nCmdShow) {
    HANDLE h_mutex;
    INITCOMMONCONTROLSEX icc;
    WNDCLASSEXW wc;
    MSG msg;
    RECT wr = { 0, 0, LUCT_WND_WIDTH, LUCT_WND_HEIGHT };
    int win_w, win_h, pos_x, pos_y;

    (void)hPrevInstance;
    (void)lpCmdLine;

    /* 1. Instancia unica (Single-Instance) con Mutex nombrado */
    h_mutex = CreateMutexW(NULL, TRUE, LUCT_SINGLE_INSTANCE_MUTEX);
    if (h_mutex != NULL && GetLastError() == ERROR_ALREADY_EXISTS) {
        HWND existing = FindWindowW(LUCT_WND_CLASS, NULL);
        if (existing != NULL) {
            ShowWindow(existing, SW_SHOW);
            ShowWindow(existing, SW_RESTORE);
            SetForegroundWindow(existing);
            PostMessageW(existing, WM_COMMAND, MAKEWPARAM(IDM_TRAY_OPEN, 0), 0);
        }
        CloseHandle(h_mutex);
        return 0;
    }

    /* 2. Limpieza de unidad Z: colgada de alguna sesion o cierre abrupto previo */
    luct_vfs_cleanup_stale_drive(L"Z:");

    CoInitializeEx(NULL, COINIT_APARTMENTTHREADED);
    icc.dwSize = sizeof(icc);
    icc.dwICC = ICC_STANDARD_CLASSES | ICC_PROGRESS_CLASS;
    InitCommonControlsEx(&icc);

    g_hinst = hInstance;
    g_hicon_app = luct_create_vector_icon();

    memset(&wc, 0, sizeof(wc));
    wc.cbSize = sizeof(wc);
    wc.lpfnWndProc = luct_wnd_proc;
    wc.hInstance = hInstance;
    wc.hIcon = g_hicon_app;
    wc.hIconSm = g_hicon_app;
    wc.hCursor = LoadCursorW(NULL, (LPCWSTR)IDC_ARROW);
    wc.lpszClassName = LUCT_WND_CLASS;

    if (!RegisterClassExW(&wc)) {
        if (g_hicon_app) DestroyIcon(g_hicon_app);
        CoUninitialize();
        if (h_mutex) {
            ReleaseMutex(h_mutex);
            CloseHandle(h_mutex);
        }
        return 1;
    }

    AdjustWindowRect(&wr, WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX, FALSE);
    win_w = wr.right - wr.left;
    win_h = wr.bottom - wr.top;
    pos_x = (GetSystemMetrics(SM_CXSCREEN) - win_w) / 2;
    pos_y = (GetSystemMetrics(SM_CYSCREEN) - win_h) / 2;

    g_hwnd_main = CreateWindowExW(
        0,
        LUCT_WND_CLASS,
        L"LUCT Boost VFS \x2014 Acelerador de Almacenamiento Posicional",
        WS_OVERLAPPED | WS_CAPTION | WS_SYSMENU | WS_MINIMIZEBOX,
        pos_x, pos_y, win_w, win_h,
        NULL, NULL, hInstance, NULL
    );

    if (!g_hwnd_main) {
        if (g_hicon_app) DestroyIcon(g_hicon_app);
        CoUninitialize();
        if (h_mutex) {
            ReleaseMutex(h_mutex);
            CloseHandle(h_mutex);
        }
        return 1;
    }

    ShowWindow(g_hwnd_main, nCmdShow);
    UpdateWindow(g_hwnd_main);

    while (GetMessageW(&msg, NULL, 0, 0) > 0) {
        if (!IsDialogMessageW(g_hwnd_main, &msg)) {
            TranslateMessage(&msg);
            DispatchMessageW(&msg);
        }
    }

    if (g_hicon_app) DestroyIcon(g_hicon_app);
    CoUninitialize();
    if (h_mutex) {
        ReleaseMutex(h_mutex);
        CloseHandle(h_mutex);
    }
    return (int)msg.wParam;
}

#else
/* Respaldo POSIX para verificacion estricta en compilacion cruzada */
int luct_boost_gui_posix_stub(void) {
    return 0;
}
#endif /* _WIN32 */
