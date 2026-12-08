/* ============================================================================
 * LUCT BOOST - PUENTE NATIVO WINDOWS VFS (WinFsp) CON 1024 SRWLOCK PARTICIONADOS
 * ----------------------------------------------------------------------------
 * Monta una unidad virtual (ej. Z:) respaldada por una carpeta real en C:\ o D:\
 * e intercepta peticiones de archivos y directorios a traves de WinFsp:
 *   - Limpieza de unidades Z: colgadas tras cierres abruptos (DefineDosDeviceW).
 *   - Soporte integro de archivos > 4 GiB (LARGE_INTEGER / SetFilePointerEx).
 *   - Mapeo seguro de NTSTATUS sin abortar ni desbordar buffers en juegos AAA.
 *   - Multihilo 8..16 hilos con 1024 SRWLOCK exclusivos + io_lock por descriptor.
 *
 * REQUISITO REAL EN WINDOWS:
 *   Instalar WinFsp (winfsp-x64.msi con Developer) para winfsp-x64.sys/dll.
 *   Este archivo NO inyecta DLLs ni usa API hooking en juegos externos.
 * ============================================================================ */

#include "luct_boost_cell.h"

#ifdef _WIN32

#ifndef _WIN32_WINNT
#define _WIN32_WINNT 0x0A00
#endif
#define WIN32_LEAN_AND_MEAN
#include <windows.h>

#if defined(__GNUC__)
#ifdef _ReadWriteBarrier
#undef _ReadWriteBarrier
#endif
void _ReadWriteBarrier(void);
void _ReadWriteBarrier(void) {
    __asm__ __volatile__ ("" ::: "memory");
}
#if !defined(__cplusplus) && !defined(static_assert)
#define static_assert _Static_assert
#define LUCT_UNDEF_STATIC_ASSERT 1
#endif
#pragma GCC diagnostic push
#pragma GCC diagnostic ignored "-Wparentheses"
#pragma GCC diagnostic ignored "-Wunknown-pragmas"
#pragma GCC diagnostic ignored "-Wunused-variable"
#endif

#include <winfsp/winfsp.h>

#if defined(__GNUC__)
#pragma GCC diagnostic pop
#ifdef LUCT_UNDEF_STATIC_ASSERT
#undef static_assert
#undef LUCT_UNDEF_STATIC_ASSERT
#endif
#endif

#include <stdio.h>
#include <stdlib.h>
#include <string.h>

#define LUCT_FULL_PATH_CHARS 1024U

typedef struct {
    FSP_FILE_SYSTEM        *file_system;
    WCHAR                   backing_root[LUCT_FULL_PATH_CHARS];
    WCHAR                   mount_point[8];
    luct_ram_cache_t        cache;
    luct_vfs_cell_t        *cells_mem;
    luct_slab_slot_t       *slots_mem;
    luct_superpage_entry_t *superpages_mem;
    SRWLOCK                 stripes[LUCT_LOCK_STRIPES];
    volatile LONG           mounted;
} luct_winfsp_ctx_t;

typedef struct {
    HANDLE   file_handle;
    uint32_t file_id;
    uint8_t  is_directory;
    uint8_t  reserved[3];
    uint64_t file_size_bytes;
    PVOID    dir_buffer;
    SRWLOCK  io_lock;
    WCHAR    full_path[LUCT_FULL_PATH_CHARS];
} luct_winfsp_file_ctx_t;

typedef struct {
    luct_winfsp_file_ctx_t *fctx;
    uint64_t                byte_offset;
} luct_win_backing_req_t;

static luct_winfsp_ctx_t *g_luct_vfs = NULL;
static DWORD              g_last_win_err = 0U;
static volatile LONG      g_dbg_ops_seen = 0;
static WCHAR              g_active_mount_point[8] = L"Z:";

static NTSTATUS luct_win32_to_ntstatus(DWORD err) {
    switch (err) {
        case ERROR_SUCCESS:
            return STATUS_UNSUCCESSFUL;
        case ERROR_FILE_NOT_FOUND:
            return STATUS_OBJECT_NAME_NOT_FOUND;
        case ERROR_PATH_NOT_FOUND:
            return STATUS_OBJECT_PATH_NOT_FOUND;
        case ERROR_ACCESS_DENIED:
            return STATUS_ACCESS_DENIED;
        case ERROR_SHARING_VIOLATION:
            return STATUS_SHARING_VIOLATION;
        case ERROR_INVALID_NAME:
        case ERROR_BAD_PATHNAME:
        case ERROR_FILENAME_EXCED_RANGE:
            return STATUS_OBJECT_NAME_INVALID;
        case ERROR_NOT_ENOUGH_MEMORY:
        case ERROR_OUTOFMEMORY:
            return STATUS_INSUFFICIENT_RESOURCES;
        case ERROR_HANDLE_EOF:
            return STATUS_END_OF_FILE;
        default:
            return FspNtStatusFromWin32(err);
    }
}

static uint32_t luct_fnv1a_32_wide(const WCHAR *s) {
    uint32_t h = 2166136261U;
    if (!s) {
        return h;
    }
    while (*s != L'\0') {
        h ^= (uint32_t)(*s++);
        h *= 16777619U;
    }
    return h;
}

static NTSTATUS luct_build_full_path(
    const luct_winfsp_ctx_t *ctx,
    PWSTR rel_name,
    WCHAR *out_path,
    size_t out_chars
) {
    size_t root_len;
    size_t rel_len;
    size_t offset = 0U;
    int need_long_prefix = 0;

    if (!ctx || !rel_name || !out_path || out_chars < 16U) {
        return STATUS_INVALID_PARAMETER;
    }

    root_len = wcslen(ctx->backing_root);
    if (root_len > 0U && ctx->backing_root[root_len - 1U] == L'\\' && rel_name[0] == L'\\') {
        rel_name++;
    }
    rel_len = wcslen(rel_name);

    /* Soporta rutas profundas > 260 caracteres en juegos grandes usando \\?\ */
    if ((root_len + rel_len) >= 248U &&
        root_len >= 2U &&
        ctx->backing_root[1] == L':' &&
        wcsncmp(ctx->backing_root, L"\\\\?\\", 4U) != 0) {
        need_long_prefix = 1;
        offset = 4U;
    }

    if ((offset + root_len + rel_len + 1U) > out_chars) {
        out_path[0] = L'\0';
        return STATUS_OBJECT_NAME_INVALID;
    }

    if (need_long_prefix) {
        memcpy(out_path, L"\\\\?\\", 4U * sizeof(WCHAR));
    }
    memcpy(out_path + offset, ctx->backing_root, root_len * sizeof(WCHAR));
    memcpy(out_path + offset + root_len, rel_name, rel_len * sizeof(WCHAR));
    out_path[offset + root_len + rel_len] = L'\0';
    return STATUS_SUCCESS;
}

static void luct_fill_file_info_from_bhfi(
    const BY_HANDLE_FILE_INFORMATION *bhfi,
    FSP_FSCTL_FILE_INFO *file_info
) {
    LARGE_INTEGER li_sz;
    li_sz.LowPart = bhfi->nFileSizeLow;
    li_sz.HighPart = (LONG)bhfi->nFileSizeHigh;

    file_info->FileAttributes = bhfi->dwFileAttributes;
    file_info->ReparseTag = 0;
    file_info->FileSize = (UINT64)li_sz.QuadPart;
    file_info->AllocationSize = (file_info->FileSize + 4095ULL) & ~4095ULL;
    file_info->CreationTime = ((UINT64)bhfi->ftCreationTime.dwHighDateTime << 32) | bhfi->ftCreationTime.dwLowDateTime;
    file_info->LastAccessTime = ((UINT64)bhfi->ftLastAccessTime.dwHighDateTime << 32) | bhfi->ftLastAccessTime.dwLowDateTime;
    file_info->LastWriteTime = ((UINT64)bhfi->ftLastWriteTime.dwHighDateTime << 32) | bhfi->ftLastWriteTime.dwLowDateTime;
    file_info->ChangeTime = file_info->LastWriteTime;
    file_info->IndexNumber = ((UINT64)bhfi->nFileIndexHigh << 32) | bhfi->nFileIndexLow;
}

static void luct_fill_file_info_from_find(
    const WIN32_FIND_DATAW *fd,
    FSP_FSCTL_FILE_INFO *file_info
) {
    LARGE_INTEGER li_sz;
    li_sz.LowPart = fd->nFileSizeLow;
    li_sz.HighPart = (LONG)fd->nFileSizeHigh;

    file_info->FileAttributes = fd->dwFileAttributes;
    file_info->ReparseTag = 0;
    file_info->FileSize = (UINT64)li_sz.QuadPart;
    file_info->AllocationSize = (file_info->FileSize + 4095ULL) & ~4095ULL;
    file_info->CreationTime = ((UINT64)fd->ftCreationTime.dwHighDateTime << 32) | fd->ftCreationTime.dwLowDateTime;
    file_info->LastAccessTime = ((UINT64)fd->ftLastAccessTime.dwHighDateTime << 32) | fd->ftLastAccessTime.dwLowDateTime;
    file_info->LastWriteTime = ((UINT64)fd->ftLastWriteTime.dwHighDateTime << 32) | fd->ftLastWriteTime.dwLowDateTime;
    file_info->ChangeTime = file_info->LastWriteTime;
    file_info->IndexNumber = 0;
}

static uint8_t luct_win_read_backing_block(
    void *user_ctx,
    uint64_t block_key,
    uint8_t *out_block,
    size_t block_size
) {
    luct_win_backing_req_t *req = (luct_win_backing_req_t *)user_ctx;
    LARGE_INTEGER li_offset;
    DWORD bytes_read = 0;
    BOOL ok = FALSE;
    DWORD err = 0;

    (void)block_key;
    if (!req || !req->fctx || req->fctx->file_handle == INVALID_HANDLE_VALUE || !out_block) {
        return 0U;
    }

    memset(out_block, 0, block_size);
    li_offset.QuadPart = (LONGLONG)((req->byte_offset / LUCT_BLOCK_SIZE) * LUCT_BLOCK_SIZE);

    AcquireSRWLockExclusive(&req->fctx->io_lock);
    if (SetFilePointerEx(req->fctx->file_handle, li_offset, NULL, FILE_BEGIN)) {
        ok = ReadFile(req->fctx->file_handle, out_block, (DWORD)block_size, &bytes_read, NULL);
        if (!ok) {
            err = GetLastError();
        }
    } else {
        err = GetLastError();
    }
    ReleaseSRWLockExclusive(&req->fctx->io_lock);

    if (!ok && err != ERROR_HANDLE_EOF) {
        return 0U;
    }
    return 1U;
}

static NTSTATUS GetVolumeInfo(
    FSP_FILE_SYSTEM *fs,
    FSP_FSCTL_VOLUME_INFO *volume_info
) {
    luct_winfsp_ctx_t *ctx;
    ULARGE_INTEGER avail, total, free_b;

    if (!fs || !fs->UserContext || !volume_info) {
        return STATUS_INVALID_PARAMETER;
    }
    InterlockedIncrement(&g_dbg_ops_seen);
    ctx = (luct_winfsp_ctx_t *)fs->UserContext;

    if (!GetDiskFreeSpaceExW(ctx->backing_root, &avail, &total, &free_b)) {
        return luct_win32_to_ntstatus(GetLastError());
    }

    volume_info->TotalSize = total.QuadPart;
    volume_info->FreeSize = avail.QuadPart;
    wcscpy_s(volume_info->VolumeLabel, sizeof(volume_info->VolumeLabel) / sizeof(WCHAR), L"LUCT_BOOST_Z");
    volume_info->VolumeLabelLength = (UINT16)(wcslen(volume_info->VolumeLabel) * sizeof(WCHAR));
    return STATUS_SUCCESS;
}

static NTSTATUS GetSecurityByName(
    FSP_FILE_SYSTEM *fs,
    PWSTR file_name,
    PUINT32 p_file_attributes,
    PSECURITY_DESCRIPTOR security_descriptor,
    SIZE_T *p_security_descriptor_size
) {
    luct_winfsp_ctx_t *ctx;
    WCHAR full_path[LUCT_FULL_PATH_CHARS];
    NTSTATUS path_st;
    DWORD attrs;

    if (!fs || !fs->UserContext || !file_name) {
        return STATUS_INVALID_PARAMETER;
    }
    InterlockedIncrement(&g_dbg_ops_seen);
    ctx = (luct_winfsp_ctx_t *)fs->UserContext;

    path_st = luct_build_full_path(ctx, file_name, full_path, LUCT_FULL_PATH_CHARS);
    if (!NT_SUCCESS(path_st)) {
        return path_st;
    }

    attrs = GetFileAttributesW(full_path);
    if (attrs == INVALID_FILE_ATTRIBUTES) {
        return luct_win32_to_ntstatus(GetLastError());
    }

    if (p_file_attributes) {
        *p_file_attributes = attrs;
    }

    if (p_security_descriptor_size) {
        if (security_descriptor && *p_security_descriptor_size > 0U) {
            DWORD needed = 0;
            if (!GetFileSecurityW(
                    full_path,
                    OWNER_SECURITY_INFORMATION | GROUP_SECURITY_INFORMATION | DACL_SECURITY_INFORMATION,
                    security_descriptor,
                    (DWORD)*p_security_descriptor_size,
                    &needed)) {
                DWORD err = GetLastError();
                if (err == ERROR_INSUFFICIENT_BUFFER) {
                    *p_security_descriptor_size = needed;
                    return STATUS_BUFFER_OVERFLOW;
                }
                *p_security_descriptor_size = 0;
            } else {
                *p_security_descriptor_size = GetSecurityDescriptorLength(security_descriptor);
            }
        } else {
            *p_security_descriptor_size = 0;
        }
    }

    return STATUS_SUCCESS;
}

static NTSTATUS Open(
    FSP_FILE_SYSTEM *fs,
    PWSTR file_name,
    UINT32 create_options,
    UINT32 granted_access,
    PVOID *p_file_context,
    FSP_FSCTL_FILE_INFO *file_info
) {
    luct_winfsp_ctx_t *ctx;
    WCHAR full_path[LUCT_FULL_PATH_CHARS];
    NTSTATUS path_st;
    HANDLE h;
    BY_HANDLE_FILE_INFORMATION bhfi;
    LARGE_INTEGER li_sz;
    luct_winfsp_file_ctx_t *fctx;
    DWORD flags = FILE_FLAG_BACKUP_SEMANTICS;

    (void)create_options;
    (void)granted_access;

    if (!fs || !fs->UserContext || !file_name || !p_file_context || !file_info) {
        return STATUS_INVALID_PARAMETER;
    }
    InterlockedIncrement(&g_dbg_ops_seen);
    *p_file_context = NULL;
    ctx = (luct_winfsp_ctx_t *)fs->UserContext;

    path_st = luct_build_full_path(ctx, file_name, full_path, LUCT_FULL_PATH_CHARS);
    if (!NT_SUCCESS(path_st)) {
        return path_st;
    }

    h = CreateFileW(
        full_path,
        GENERIC_READ,
        FILE_SHARE_READ | FILE_SHARE_WRITE | FILE_SHARE_DELETE,
        NULL,
        OPEN_EXISTING,
        flags,
        NULL
    );

    if (h == INVALID_HANDLE_VALUE) {
        return luct_win32_to_ntstatus(GetLastError());
    }

    if (!GetFileInformationByHandle(h, &bhfi)) {
        DWORD err = GetLastError();
        CloseHandle(h);
        return luct_win32_to_ntstatus(err);
    }

    fctx = (luct_winfsp_file_ctx_t *)calloc(1, sizeof(luct_winfsp_file_ctx_t));
    if (!fctx) {
        CloseHandle(h);
        return STATUS_INSUFFICIENT_RESOURCES;
    }

    li_sz.LowPart = bhfi.nFileSizeLow;
    li_sz.HighPart = (LONG)bhfi.nFileSizeHigh;

    fctx->file_handle = h;
    fctx->file_id = luct_fnv1a_32_wide(file_name);
    fctx->is_directory = (uint8_t)((bhfi.dwFileAttributes & FILE_ATTRIBUTE_DIRECTORY) != 0);
    fctx->file_size_bytes = (uint64_t)li_sz.QuadPart;
    fctx->dir_buffer = NULL;
    InitializeSRWLock(&fctx->io_lock);
    wcsncpy_s(fctx->full_path, LUCT_FULL_PATH_CHARS, full_path, _TRUNCATE);

    luct_fill_file_info_from_bhfi(&bhfi, file_info);
    *p_file_context = fctx;
    return STATUS_SUCCESS;
}

static VOID Close(FSP_FILE_SYSTEM *fs, PVOID file_context) {
    luct_winfsp_file_ctx_t *fctx = (luct_winfsp_file_ctx_t *)file_context;
    (void)fs;
    if (fctx) {
        if (fctx->dir_buffer) {
            FspFileSystemDeleteDirectoryBuffer(&fctx->dir_buffer);
        }
        if (fctx->file_handle != INVALID_HANDLE_VALUE) {
            CloseHandle(fctx->file_handle);
            fctx->file_handle = INVALID_HANDLE_VALUE;
        }
        free(fctx);
    }
}

static NTSTATUS GetFileInfo(
    FSP_FILE_SYSTEM *fs,
    PVOID file_context,
    FSP_FSCTL_FILE_INFO *file_info
) {
    luct_winfsp_file_ctx_t *fctx = (luct_winfsp_file_ctx_t *)file_context;
    BY_HANDLE_FILE_INFORMATION bhfi;
    LARGE_INTEGER li_sz;
    (void)fs;

    if (!fctx || fctx->file_handle == INVALID_HANDLE_VALUE || !file_info) {
        return STATUS_INVALID_PARAMETER;
    }

    if (!GetFileInformationByHandle(fctx->file_handle, &bhfi)) {
        return luct_win32_to_ntstatus(GetLastError());
    }

    li_sz.LowPart = bhfi.nFileSizeLow;
    li_sz.HighPart = (LONG)bhfi.nFileSizeHigh;
    fctx->file_size_bytes = (uint64_t)li_sz.QuadPart;

    luct_fill_file_info_from_bhfi(&bhfi, file_info);
    return STATUS_SUCCESS;
}

static NTSTATUS ReadDirectory(
    FSP_FILE_SYSTEM *fs,
    PVOID file_context,
    PWSTR pattern,
    PWSTR marker,
    PVOID buffer,
    ULONG length,
    PULONG p_bytes_transferred
) {
    luct_winfsp_file_ctx_t *fctx = (luct_winfsp_file_ctx_t *)file_context;
    NTSTATUS dir_buf_status = STATUS_SUCCESS;
    WCHAR search_path[LUCT_FULL_PATH_CHARS];
    WIN32_FIND_DATAW fd;
    HANDLE h_find;
    union {
        FSP_FSCTL_DIR_INFO V;
        UINT8 B[sizeof(FSP_FSCTL_DIR_INFO) + MAX_PATH * sizeof(WCHAR)];
    } dir_info_buf;
    FSP_FSCTL_DIR_INFO *dir_info = &dir_info_buf.V;

    (void)fs;
    if (!fctx || !p_bytes_transferred) {
        return STATUS_INVALID_PARAMETER;
    }
    *p_bytes_transferred = 0;

    if (FspFileSystemAcquireDirectoryBuffer(&fctx->dir_buffer, (NULL == marker), &dir_buf_status)) {
        size_t plen = wcslen(fctx->full_path);
        const WCHAR *pat = (pattern && pattern[0] != L'\0') ? pattern : L"*";
        if ((plen + wcslen(pat) + 3U) >= LUCT_FULL_PATH_CHARS) {
            FspFileSystemReleaseDirectoryBuffer(&fctx->dir_buffer);
            return STATUS_OBJECT_NAME_INVALID;
        }
        if (plen > 0U && fctx->full_path[plen - 1U] == L'\\') {
            _snwprintf(search_path, LUCT_FULL_PATH_CHARS, L"%s%s", fctx->full_path, pat);
        } else {
            _snwprintf(search_path, LUCT_FULL_PATH_CHARS, L"%s\\%s", fctx->full_path, pat);
        }
        search_path[LUCT_FULL_PATH_CHARS - 1U] = L'\0';

        h_find = FindFirstFileW(search_path, &fd);
        if (h_find != INVALID_HANDLE_VALUE) {
            do {
                size_t name_chars = wcslen(fd.cFileName);
                size_t name_bytes;
                if (name_chars >= MAX_PATH) {
                    name_chars = MAX_PATH - 1U;
                }
                name_bytes = name_chars * sizeof(WCHAR);
                memset(dir_info, 0, sizeof(*dir_info));
                dir_info->Size = (UINT16)(sizeof(FSP_FSCTL_DIR_INFO) + name_bytes);
                luct_fill_file_info_from_find(&fd, &dir_info->FileInfo);
                memcpy(dir_info->FileNameBuf, fd.cFileName, name_bytes);
                if (!FspFileSystemFillDirectoryBuffer(&fctx->dir_buffer, dir_info, &dir_buf_status)) {
                    break;
                }
            } while (FindNextFileW(h_find, &fd));
            FindClose(h_find);
        } else {
            DWORD err = GetLastError();
            if (err != ERROR_FILE_NOT_FOUND && err != ERROR_NO_MORE_FILES) {
                dir_buf_status = luct_win32_to_ntstatus(err);
            }
        }

        FspFileSystemReleaseDirectoryBuffer(&fctx->dir_buffer);
    }

    if (!NT_SUCCESS(dir_buf_status)) {
        return dir_buf_status;
    }

    FspFileSystemReadDirectoryBuffer(&fctx->dir_buffer, marker, buffer, length, p_bytes_transferred);
    return STATUS_SUCCESS;
}

static NTSTATUS Read(
    FSP_FILE_SYSTEM *fs,
    PVOID file_context,
    PVOID buffer,
    UINT64 offset,
    ULONG length,
    PULONG p_bytes_transferred
) {
    luct_winfsp_ctx_t *ctx;
    luct_winfsp_file_ctx_t *fctx = (luct_winfsp_file_ctx_t *)file_context;
    LARGE_INTEGER file_size;
    UINT64 avail_64;
    ULONG remaining;
    ULONG copied = 0;
    uint8_t block_tmp[LUCT_BLOCK_SIZE];

    if (!fs || !fs->UserContext || !fctx || fctx->file_handle == INVALID_HANDLE_VALUE || !p_bytes_transferred) {
        return STATUS_INVALID_PARAMETER;
    }
    *p_bytes_transferred = 0;
    ctx = (luct_winfsp_ctx_t *)fs->UserContext;

    if (fctx->is_directory) {
        return STATUS_INVALID_DEVICE_REQUEST;
    }
    if (length == 0U) {
        return STATUS_SUCCESS;
    }
    if (!buffer) {
        return STATUS_INVALID_PARAMETER;
    }

    if (!GetFileSizeEx(fctx->file_handle, &file_size)) {
        return luct_win32_to_ntstatus(GetLastError());
    }
    if (file_size.QuadPart <= 0 || offset >= (UINT64)file_size.QuadPart) {
        return STATUS_END_OF_FILE;
    }

    avail_64 = (UINT64)file_size.QuadPart - offset;
    remaining = (avail_64 < (UINT64)length) ? (ULONG)avail_64 : length;

    while (copied < remaining) {
        uint64_t cur_off = offset + copied;
        uint32_t lba_idx = (uint32_t)(cur_off / LUCT_BLOCK_SIZE);
        uint32_t in_block_off = (uint32_t)(cur_off % LUCT_BLOCK_SIZE);
        uint32_t chunk = LUCT_BLOCK_SIZE - in_block_off;
        uint64_t block_key;
        uint32_t stripe;
        luct_win_backing_req_t req;

        if (chunk > remaining - copied) {
            chunk = remaining - copied;
        }

        block_key = (((uint64_t)fctx->file_id) << 32U) | (uint64_t)lba_idx;
        stripe = luct_cache_stripe_for_key(block_key);

        req.fctx = fctx;
        req.byte_offset = cur_off;

        AcquireSRWLockExclusive(&ctx->stripes[stripe]);
        luct_cache_read_block(
            &ctx->cache,
            block_key,
            block_tmp,
            LUCT_BLOCK_SIZE,
            luct_win_read_backing_block,
            &req
        );
        ReleaseSRWLockExclusive(&ctx->stripes[stripe]);

        memcpy((uint8_t *)buffer + copied, block_tmp + in_block_off, chunk);
        copied += chunk;
    }

    *p_bytes_transferred = copied;
    return STATUS_SUCCESS;
}

static VOID Cleanup(
    FSP_FILE_SYSTEM *fs,
    PVOID file_context,
    PWSTR file_name,
    ULONG flags
) {
    (void)fs;
    (void)file_context;
    (void)file_name;
    (void)flags;
}

static NTSTATUS Flush(
    FSP_FILE_SYSTEM *fs,
    PVOID file_context,
    FSP_FSCTL_FILE_INFO *file_info
) {
    (void)fs;
    if (!file_context) {
        return STATUS_SUCCESS;
    }
    return GetFileInfo(fs, file_context, file_info);
}

static NTSTATUS GetSecurity(
    FSP_FILE_SYSTEM *fs,
    PVOID file_context,
    PSECURITY_DESCRIPTOR security_descriptor,
    SIZE_T *p_security_descriptor_size
) {
    luct_winfsp_file_ctx_t *fctx = (luct_winfsp_file_ctx_t *)file_context;
    DWORD needed = 0;
    (void)fs;

    if (!fctx || !p_security_descriptor_size) {
        return STATUS_INVALID_PARAMETER;
    }
    if (!security_descriptor || *p_security_descriptor_size == 0U) {
        *p_security_descriptor_size = 0;
        return STATUS_SUCCESS;
    }
    if (!GetFileSecurityW(
            fctx->full_path,
            OWNER_SECURITY_INFORMATION | GROUP_SECURITY_INFORMATION | DACL_SECURITY_INFORMATION,
            security_descriptor,
            (DWORD)*p_security_descriptor_size,
            &needed)) {
        DWORD err = GetLastError();
        if (err == ERROR_INSUFFICIENT_BUFFER) {
            *p_security_descriptor_size = needed;
            return STATUS_BUFFER_OVERFLOW;
        }
        *p_security_descriptor_size = 0;
        return STATUS_SUCCESS;
    }
    *p_security_descriptor_size = GetSecurityDescriptorLength(security_descriptor);
    return STATUS_SUCCESS;
}

static NTSTATUS SetVolumeLabelReadOnly(FSP_FILE_SYSTEM *fs, PWSTR volume_label, FSP_FSCTL_VOLUME_INFO *volume_info) {
    (void)fs; (void)volume_label; (void)volume_info;
    return STATUS_MEDIA_WRITE_PROTECTED;
}

static NTSTATUS CreateReadOnly(
    FSP_FILE_SYSTEM *fs, PWSTR file_name, UINT32 create_options, UINT32 granted_access,
    UINT32 file_attributes, PSECURITY_DESCRIPTOR security_descriptor, UINT64 allocation_size,
    PVOID *p_file_context, FSP_FSCTL_FILE_INFO *file_info
) {
    (void)fs; (void)file_name; (void)create_options; (void)granted_access;
    (void)file_attributes; (void)security_descriptor; (void)allocation_size;
    (void)p_file_context; (void)file_info;
    return STATUS_MEDIA_WRITE_PROTECTED;
}

static NTSTATUS OverwriteReadOnly(
    FSP_FILE_SYSTEM *fs, PVOID file_context, UINT32 file_attributes,
    BOOLEAN replace_file_attributes, UINT64 allocation_size, FSP_FSCTL_FILE_INFO *file_info
) {
    (void)fs; (void)file_context; (void)file_attributes;
    (void)replace_file_attributes; (void)allocation_size; (void)file_info;
    return STATUS_MEDIA_WRITE_PROTECTED;
}

static NTSTATUS WriteReadOnly(
    FSP_FILE_SYSTEM *fs, PVOID file_context, PVOID buffer, UINT64 offset, ULONG length,
    BOOLEAN write_to_end_of_file, BOOLEAN constrained_io, PULONG p_bytes_transferred,
    FSP_FSCTL_FILE_INFO *file_info
) {
    (void)fs; (void)file_context; (void)buffer; (void)offset; (void)length;
    (void)write_to_end_of_file; (void)constrained_io; (void)file_info;
    if (p_bytes_transferred) *p_bytes_transferred = 0;
    return STATUS_MEDIA_WRITE_PROTECTED;
}

static NTSTATUS SetBasicInfoReadOnly(
    FSP_FILE_SYSTEM *fs, PVOID file_context, UINT32 file_attributes,
    UINT64 creation_time, UINT64 last_access_time, UINT64 last_write_time,
    UINT64 change_time, FSP_FSCTL_FILE_INFO *file_info
) {
    (void)fs; (void)file_context; (void)file_attributes; (void)creation_time;
    (void)last_access_time; (void)last_write_time; (void)change_time; (void)file_info;
    return STATUS_MEDIA_WRITE_PROTECTED;
}

static NTSTATUS SetFileSizeReadOnly(
    FSP_FILE_SYSTEM *fs, PVOID file_context, UINT64 new_size,
    BOOLEAN set_allocation_size, FSP_FSCTL_FILE_INFO *file_info
) {
    (void)fs; (void)file_context; (void)new_size; (void)set_allocation_size; (void)file_info;
    return STATUS_MEDIA_WRITE_PROTECTED;
}

static NTSTATUS CanDeleteReadOnly(FSP_FILE_SYSTEM *fs, PVOID file_context, PWSTR file_name) {
    (void)fs; (void)file_context; (void)file_name;
    return STATUS_MEDIA_WRITE_PROTECTED;
}

static NTSTATUS RenameReadOnly(
    FSP_FILE_SYSTEM *fs, PVOID file_context, PWSTR file_name, PWSTR new_file_name, BOOLEAN replace_if_exists
) {
    (void)fs; (void)file_context; (void)file_name; (void)new_file_name; (void)replace_if_exists;
    return STATUS_MEDIA_WRITE_PROTECTED;
}

static NTSTATUS SetSecurityReadOnly(
    FSP_FILE_SYSTEM *fs, PVOID file_context, SECURITY_INFORMATION security_information,
    PSECURITY_DESCRIPTOR modification_descriptor
) {
    (void)fs; (void)file_context; (void)security_information; (void)modification_descriptor;
    return STATUS_MEDIA_WRITE_PROTECTED;
}

static FSP_FILE_SYSTEM_INTERFACE g_luct_winfsp_iface = {
    .GetVolumeInfo     = GetVolumeInfo,
    .SetVolumeLabel    = SetVolumeLabelReadOnly,
    .GetSecurityByName = GetSecurityByName,
    .Create            = CreateReadOnly,
    .Open              = Open,
    .Overwrite         = OverwriteReadOnly,
    .Cleanup           = Cleanup,
    .Close             = Close,
    .Read              = Read,
    .Write             = WriteReadOnly,
    .Flush             = Flush,
    .GetFileInfo       = GetFileInfo,
    .SetBasicInfo      = SetBasicInfoReadOnly,
    .SetFileSize       = SetFileSizeReadOnly,
    .CanDelete         = CanDeleteReadOnly,
    .Rename            = RenameReadOnly,
    .GetSecurity       = GetSecurity,
    .SetSecurity       = SetSecurityReadOnly,
    .ReadDirectory     = ReadDirectory
};

static uint32_t luct_ram_mb_to_pow2_blocks(uint32_t ram_mb) {
    uint32_t target_blocks;
    uint32_t p = 16384U; /* Minimo 64 MiB */
    if (ram_mb < 64U) ram_mb = 64U;
    if (ram_mb > 2048U) ram_mb = 2048U;
    target_blocks = ram_mb * 256U; /* 1 MiB = 256 bloques de 4096 B */
    while ((p << 1U) <= target_blocks && p < 524288U) {
        p <<= 1U;
    }
    return p;
}

void luct_vfs_cleanup_stale_drive(const wchar_t *mount_point) {
    WCHAR drive_dos[8];
    WCHAR root_probe[8];
    WCHAR dos_target[512];

    if (g_luct_vfs != NULL) {
        luct_vfs_unmount();
    }

    if (!mount_point || mount_point[0] == L'\0') {
        return;
    }

    drive_dos[0] = mount_point[0];
    drive_dos[1] = L':';
    drive_dos[2] = L'\0';

    root_probe[0] = mount_point[0];
    root_probe[1] = L':';
    root_probe[2] = L'\\';
    root_probe[3] = L'\0';

    memset(dos_target, 0, sizeof(dos_target));
    if (QueryDosDeviceW(drive_dos, dos_target, 512) > 0U) {
        DWORD attrs = GetFileAttributesW(root_probe);
        DWORD err = (attrs == INVALID_FILE_ATTRIBUTES) ? GetLastError() : ERROR_SUCCESS;
        int is_winfsp_dev = (wcsstr(dos_target, L"WinFsp") != NULL || wcsstr(dos_target, L"Fsp") != NULL);
        int is_broken_dev = (attrs == INVALID_FILE_ATTRIBUTES &&
                             (err == ERROR_NOT_READY || err == ERROR_BAD_NETPATH ||
                              err == ERROR_DEV_NOT_EXIST || err == ERROR_PATH_NOT_FOUND ||
                              err == ERROR_INVALID_PARAMETER || err == ERROR_FILE_NOT_FOUND));

        if (is_winfsp_dev || is_broken_dev) {
            DefineDosDeviceW(
                DDD_RAW_TARGET_PATH | DDD_REMOVE_DEFINITION | DDD_EXACT_MATCH_ON_REMOVE,
                drive_dos,
                dos_target
            );
            DefineDosDeviceW(DDD_REMOVE_DEFINITION, drive_dos, NULL);
        }
    }
}

uint8_t luct_vfs_verify_ready(const wchar_t *mount_point, uint32_t timeout_ms) {
    WCHAR root_probe[8];
    uint32_t elapsed = 0U;

    if (!g_luct_vfs || !g_luct_vfs->mounted || !mount_point || mount_point[0] == L'\0') {
        g_last_win_err = ERROR_NOT_READY;
        return 0U;
    }

    root_probe[0] = mount_point[0];
    root_probe[1] = L':';
    root_probe[2] = L'\\';
    root_probe[3] = L'\0';

    while (elapsed <= timeout_ms) {
        DWORD attrs = GetFileAttributesW(root_probe);
        if (attrs != INVALID_FILE_ATTRIBUTES && (attrs & FILE_ATTRIBUTE_DIRECTORY)) {
            g_last_win_err = 0U;
            return 1U;
        }
        g_last_win_err = GetLastError();
        Sleep(50U);
        elapsed += 50U;
    }
    return 0U;
}

int luct_vfs_mount(const wchar_t *mirror_dir, const wchar_t *mount_point, uint32_t ram_mb) {
    luct_winfsp_ctx_t *ctx;
    FSP_FSCTL_VOLUME_PARAMS vol_params;
    NTSTATUS status;
    DWORD attrs;
    uint32_t pool_blocks = 0U;
    uint32_t superpages_total = 16384U;
    uint32_t try_mb;
    uint32_t i;

    if (g_luct_vfs != NULL) {
        return 0; /* Ya montado */
    }
    if (!mirror_dir || !mount_point || mirror_dir[0] == L'\0' || mount_point[0] == L'\0') {
        return -1;
    }

    attrs = GetFileAttributesW(mirror_dir);
    if (attrs == INVALID_FILE_ATTRIBUTES || !(attrs & FILE_ATTRIBUTE_DIRECTORY)) {
        return -2;
    }

    /* Limpia definiciones Z: colgadas antes de crear nuevo montaje WinFsp */
    luct_vfs_cleanup_stale_drive(mount_point);
    g_dbg_ops_seen = 0;

    ctx = (luct_winfsp_ctx_t *)calloc(1, sizeof(luct_winfsp_ctx_t));
    if (!ctx) {
        return -3;
    }

    wcsncpy_s(ctx->backing_root, LUCT_FULL_PATH_CHARS, mirror_dir, _TRUNCATE);
    ctx->mount_point[0] = mount_point[0];
    ctx->mount_point[1] = L':';
    ctx->mount_point[2] = L'\0';
    for (i = 0U; i < LUCT_LOCK_STRIPES; i++) {
        InitializeSRWLock(&ctx->stripes[i]);
    }

    /* Reserva adaptativa (ram_mb -> 128 -> 64 MiB) para no colapsar bajo juegos AAA */
    try_mb = (ram_mb > 256U) ? 256U : ram_mb;
    while (try_mb >= 64U) {
        pool_blocks = luct_ram_mb_to_pow2_blocks(try_mb);
        ctx->cells_mem = (luct_vfs_cell_t *)calloc(pool_blocks, sizeof(luct_vfs_cell_t));
        ctx->slots_mem = (luct_slab_slot_t *)calloc(pool_blocks, sizeof(luct_slab_slot_t));
        ctx->superpages_mem = (luct_superpage_entry_t *)calloc(superpages_total, sizeof(luct_superpage_entry_t));
        if (ctx->cells_mem && ctx->slots_mem && ctx->superpages_mem) {
            break;
        }
        free(ctx->cells_mem);
        free(ctx->slots_mem);
        free(ctx->superpages_mem);
        ctx->cells_mem = NULL;
        ctx->slots_mem = NULL;
        ctx->superpages_mem = NULL;
        if (try_mb == 64U) {
            break;
        }
        try_mb >>= 1U;
    }

    if (!ctx->cells_mem || !ctx->slots_mem || !ctx->superpages_mem) {
        free(ctx);
        g_last_win_err = ERROR_OUTOFMEMORY;
        return -3;
    }

    if (!luct_cache_init(
            &ctx->cache,
            ctx->cells_mem,
            ctx->slots_mem,
            ctx->superpages_mem,
            pool_blocks,
            superpages_total)) {
        free(ctx->cells_mem);
        free(ctx->slots_mem);
        free(ctx->superpages_mem);
        free(ctx);
        g_last_win_err = ERROR_INVALID_PARAMETER;
        return -3;
    }

    memset(&vol_params, 0, sizeof(vol_params));
    vol_params.SectorSize = LUCT_BLOCK_SIZE;
    vol_params.SectorsPerAllocationUnit = 1;
    vol_params.MaxComponentLength = 255;
    vol_params.VolumeSerialNumber = 0x14285709U;
    vol_params.FileInfoTimeout = 1000;
    vol_params.CaseSensitiveSearch = 0;
    vol_params.CasePreservedNames = 1;
    vol_params.UnicodeOnDisk = 1;
    vol_params.PersistentAcls = 0;
    vol_params.ReadOnlyVolume = 0;
    wcscpy_s(vol_params.Prefix, sizeof(vol_params.Prefix) / sizeof(WCHAR), L"");
    wcscpy_s(vol_params.FileSystemName, sizeof(vol_params.FileSystemName) / sizeof(WCHAR), L"LUCT_BOOST_VFS");

    status = FspFileSystemCreate(
        L"" FSP_FSCTL_DISK_DEVICE_NAME,
        &vol_params,
        &g_luct_winfsp_iface,
        &ctx->file_system
    );
    if (!NT_SUCCESS(status)) {
        g_last_win_err = FspWin32FromNtStatus(status);
        free(ctx->cells_mem);
        free(ctx->slots_mem);
        free(ctx->superpages_mem);
        free(ctx);
        return -4;
    }

    ctx->file_system->UserContext = ctx;
    status = FspFileSystemSetMountPoint(ctx->file_system, ctx->mount_point);
    if (!NT_SUCCESS(status)) {
        g_last_win_err = FspWin32FromNtStatus(status);
        FspFileSystemDelete(ctx->file_system);
        free(ctx->cells_mem);
        free(ctx->slots_mem);
        free(ctx->superpages_mem);
        free(ctx);
        return -5;
    }

    status = FspFileSystemStartDispatcher(ctx->file_system, 0);
    if (!NT_SUCCESS(status)) {
        g_last_win_err = FspWin32FromNtStatus(status);
        FspFileSystemDelete(ctx->file_system);
        free(ctx->cells_mem);
        free(ctx->slots_mem);
        free(ctx->superpages_mem);
        free(ctx);
        return -6;
    }

    ctx->mounted = 1;
    g_luct_vfs = ctx;
    wcscpy_s(g_active_mount_point, 8, ctx->mount_point);
    g_last_win_err = 0U;
    return 0;
}

void luct_vfs_unmount(void) {
    luct_winfsp_ctx_t *ctx = g_luct_vfs;
    if (!ctx) {
        return;
    }
    ctx->mounted = 0;
    g_luct_vfs = NULL;

    if (ctx->file_system) {
        FspFileSystemStopDispatcher(ctx->file_system);
        FspFileSystemDelete(ctx->file_system);
        ctx->file_system = NULL;
    }
    free(ctx->cells_mem);
    free(ctx->slots_mem);
    free(ctx->superpages_mem);
    free(ctx);
}

uint8_t luct_vfs_is_mounted(void) {
    return (uint8_t)(g_luct_vfs != NULL && g_luct_vfs->mounted != 0);
}

const wchar_t *luct_vfs_get_mount_point(void) {
    return (g_luct_vfs != NULL) ? g_luct_vfs->mount_point : g_active_mount_point;
}

uint32_t luct_vfs_get_last_error(void) {
    return (uint32_t)g_last_win_err;
}

uint32_t luct_vfs_get_ops_count(void) {
    return (uint32_t)g_dbg_ops_seen;
}

void luct_vfs_get_telemetry(luct_telemetry_t *out_tel) {
    luct_winfsp_ctx_t *ctx = g_luct_vfs;
    uint64_t req = 0ULL;
    uint64_t hits = 0ULL;
    uint64_t fallbacks = 0ULL;
    uint32_t active = 0U;
    uint32_t resonant = 0U;
    uint32_t active_sp = 0U;
    uint64_t denom;
    uint32_t i;

    if (!out_tel) {
        return;
    }
    memset(out_tel, 0, sizeof(*out_tel));
    if (!ctx || !ctx->mounted) {
        return;
    }

    /* Lee cada franja individualmente (estadistica + sus superpaginas) sin bloquear las 1024 a la vez */
    for (i = 0U; i < LUCT_LOCK_STRIPES; i++) {
        uint32_t sp_base = i * ctx->cache.sp_per_stripe;
        uint32_t j;
        AcquireSRWLockShared(&ctx->stripes[i]);
        req       += ctx->cache.stripe_stats[i].total_requests;
        hits      += ctx->cache.stripe_stats[i].bypass_hits;
        fallbacks += ctx->cache.stripe_stats[i].cpu_fallbacks;
        active    += ctx->cache.stripe_stats[i].active_cells;
        resonant  += ctx->cache.stripe_stats[i].resonant_cells;
        for (j = 0U; j < ctx->cache.sp_per_stripe; j++) {
            active_sp += (uint32_t)(ctx->cache.superpages[sp_base + j].valid != 0U);
        }
        ReleaseSRWLockShared(&ctx->stripes[i]);
    }

    denom = req + (uint64_t)(req == 0ULL);
    out_tel->total_requests = req;
    out_tel->bypass_hits = hits;
    out_tel->cpu_fallbacks = fallbacks;
    out_tel->active_cells = active;
    out_tel->resonant_cells = resonant;
    out_tel->active_superpages = active_sp;
    out_tel->efficiency_bps = (uint32_t)((hits * 10000ULL) / denom);
    out_tel->efficiency_ratio = (double)out_tel->efficiency_bps / 100.0;
}

#else
/* Implementacion POSIX segura para compilacion cruzada y testbench unitario */
#include <string.h>

static uint8_t g_posix_mounted_stub = 0U;

void luct_vfs_cleanup_stale_drive(const wchar_t *mount_point) {
    (void)mount_point;
    g_posix_mounted_stub = 0U;
}

uint8_t luct_vfs_verify_ready(const wchar_t *mount_point, uint32_t timeout_ms) {
    (void)mount_point;
    (void)timeout_ms;
    return g_posix_mounted_stub;
}

int luct_vfs_mount(const wchar_t *mirror_dir, const wchar_t *mount_point, uint32_t ram_mb) {
    (void)mirror_dir;
    (void)mount_point;
    (void)ram_mb;
    g_posix_mounted_stub = 1U;
    return 0;
}

void luct_vfs_unmount(void) {
    g_posix_mounted_stub = 0U;
}

uint8_t luct_vfs_is_mounted(void) {
    return g_posix_mounted_stub;
}

const wchar_t *luct_vfs_get_mount_point(void) {
    return L"Z:";
}

uint32_t luct_vfs_get_last_error(void) {
    return 0U;
}

uint32_t luct_vfs_get_ops_count(void) {
    return 0U;
}

void luct_vfs_get_telemetry(luct_telemetry_t *out_tel) {
    if (out_tel) {
        memset(out_tel, 0, sizeof(*out_tel));
    }
}
#endif /* _WIN32 */
