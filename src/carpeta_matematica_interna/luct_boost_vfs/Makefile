ifeq ($(origin CC),default)
  CC = gcc
endif
CFLAGS  = -std=c99 -O2 -Wall -Wextra -Werror -pedantic

# Deteccion automatica de entorno: en Windows 'make' compila LUCT_Boost.exe directo
ifeq ($(OS),Windows_NT)
  WIN_CC      ?= gcc
  WIN_WINDRES ?= windres
  TARGET_ALL   = windows
  TEST_BIN     = luct_boost_test.exe
  TEST_SRCS    = luct_boost_engine.c main.c
else
  WIN_CC      ?= x86_64-w64-mingw32-gcc
  WIN_WINDRES ?= x86_64-w64-mingw32-windres
  TARGET_ALL   = test
  TEST_BIN     = luct_boost_test
  TEST_SRCS    = luct_boost_engine.c luct_win_vfs_bridge.c luct_boost_gui.c main.c
endif

# Rutas automaticas de WinFsp SDK en Windows (permite sobreescribir con WINFSP_DIR=...)
ifdef WINFSP_DIR
  WINFSP_INC_FLAGS = -isystem "$(WINFSP_DIR)/inc"
  WINFSP_LIB_FLAGS = -L"$(WINFSP_DIR)/lib"
else
  WINFSP_INC_FLAGS = -isystem "C:/Program Files (x86)/WinFsp/inc" -isystem "C:/Program Files/WinFsp/inc" -isystem "D:/Program Files (x86)/WinFsp/inc" -isystem "D:/WinFsp/inc"
  WINFSP_LIB_FLAGS = -L"C:/Program Files (x86)/WinFsp/lib" -L"C:/Program Files/WinFsp/lib" -L"D:/Program Files (x86)/WinFsp/lib" -L"D:/WinFsp/lib"
endif

WIN_CFLAGS  = -std=c99 -O2 -s -Wall -Wextra -Werror -DUNICODE -D_UNICODE -D_WIN32_WINNT=0x0A00 $(WINFSP_INC_FLAGS)
WIN_LDFLAGS = $(WINFSP_LIB_FLAGS) -mwindows -municode -lwinfsp-x64 -lcomctl32 -lcomdlg32 -lole32 -lshell32 -lgdi32 -luuid -ladvapi32

.PHONY: all test windows clean

all: $(TARGET_ALL)

test: $(TEST_BIN)
	./$(TEST_BIN)

$(TEST_BIN): luct_boost_cell.h $(TEST_SRCS)
	$(CC) $(CFLAGS) $(TEST_SRCS) -o $(TEST_BIN)

# Compila el ejecutable GUI nativo Windows LUCT_Boost.exe (< 500 KB)
windows: LUCT_Boost.exe

LUCT_Boost.exe: luct_boost_cell.h luct_boost_engine.c luct_win_vfs_bridge.c luct_boost_gui.c luct_boost.rc
	$(WIN_WINDRES) luct_boost.rc -O coff -o luct_boost_res.o
	$(WIN_CC) $(WIN_CFLAGS) \
		luct_boost_engine.c luct_win_vfs_bridge.c luct_boost_gui.c luct_boost_res.o \
		-o LUCT_Boost.exe $(WIN_LDFLAGS)

clean:
	-rm -f luct_boost_test luct_boost_test.exe luct_boost_res.o LUCT_Boost.exe
