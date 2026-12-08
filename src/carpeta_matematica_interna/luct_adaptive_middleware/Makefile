# ==============================================================================
# LUCT ADAPTIVE MIDDLEWARE v1.0 (C99 PURO, CERO WINFSP / CERO DRIVERS)
# - En Windows (w64devkit / MinGW): 'make' compila luct_adaptive_cli.exe y LUCT_Acelerador.exe
# - En Linux / POSIX: 'make' compila luct_adaptive_cli y ejecuta autotest completo
# ==============================================================================

ifeq ($(origin CC),default)
  CC = gcc
endif

CFLAGS = -std=c99 -O2 -Wall -Wextra -Werror -pedantic

ifeq ($(OS),Windows_NT)
  WIN_CC      ?= gcc
  WIN_WINDRES ?= windres
  TARGET_ALL   = windows
else
  TARGET_ALL   = test
endif

WIN_CFLAGS  = -std=c99 -O2 -s -Wall -Wextra -Werror -DUNICODE -D_UNICODE -D_WIN32_WINNT=0x0A00
WIN_LDFLAGS = -mwindows -municode -lcomctl32 -lshell32 -lgdi32 -lole32 -luuid -ladvapi32

.PHONY: all test windows clean

all: $(TARGET_ALL)

test: luct_adaptive_cli
	./luct_adaptive_cli selftest
	./luct_adaptive_cli profile

luct_adaptive_cli: luct_mw_core.h luct_mw_core.c luct_win_actuator.h luct_win_actuator.c luct_adaptive_cli.c
	$(CC) $(CFLAGS) luct_mw_core.c luct_win_actuator.c luct_adaptive_cli.c -o luct_adaptive_cli

windows: luct_adaptive_cli.exe LUCT_Acelerador.exe

luct_adaptive_cli.exe: luct_mw_core.h luct_mw_core.c luct_win_actuator.h luct_win_actuator.c luct_adaptive_cli.c
	$(WIN_CC) $(WIN_CFLAGS) luct_mw_core.c luct_win_actuator.c luct_adaptive_cli.c -o luct_adaptive_cli.exe

LUCT_Acelerador.exe: luct_mw_core.h luct_mw_core.c luct_win_actuator.h luct_win_actuator.c luct_adaptive_gui.c luct_adaptive.rc
	$(WIN_WINDRES) luct_adaptive.rc -O coff -o luct_adaptive_res.o
	$(WIN_CC) $(WIN_CFLAGS) \
		luct_mw_core.c luct_win_actuator.c luct_adaptive_gui.c luct_adaptive_res.o \
		-o LUCT_Acelerador.exe $(WIN_LDFLAGS)

clean:
	-rm -f luct_adaptive_cli luct_adaptive_cli.exe luct_adaptive_res.o LUCT_Acelerador.exe
