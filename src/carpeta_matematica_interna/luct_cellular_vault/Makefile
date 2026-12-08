# ==============================================================================
# LUCT CELULA 9 - AUTOMATA CELULAR DE BLOQUES BINARIOS (C99 PURO, CERO DRIVERS)
# - En Windows (w64devkit / MinGW): 'make' compila luct_celula9_cli.exe y LUCT_Celula9.exe
# - En Linux / POSIX: 'make' compila luct_celula9_cli y ejecuta autotest completo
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
WIN_LDFLAGS = -mwindows -municode -lcomctl32 -lcomdlg32 -lshell32 -lgdi32 -lole32 -luuid

.PHONY: all test windows clean

all: $(TARGET_ALL)

test: luct_celula9_cli
	./luct_celula9_cli selftest

luct_celula9_cli: luct_cell_core.h luct_cell_core.c luct_celula9_cli.c
	$(CC) $(CFLAGS) luct_cell_core.c luct_celula9_cli.c -o luct_celula9_cli

windows: luct_celula9_cli.exe LUCT_Celula9.exe

luct_celula9_cli.exe: luct_cell_core.h luct_cell_core.c luct_celula9_cli.c
	$(WIN_CC) -std=c99 -O2 -s -Wall -Wextra -Werror luct_cell_core.c luct_celula9_cli.c -o luct_celula9_cli.exe

LUCT_Celula9.exe: luct_cell_core.h luct_cell_core.c luct_celula9_gui.c luct_celula9.rc
	$(WIN_WINDRES) luct_celula9.rc -O coff -o luct_celula9_res.o
	$(WIN_CC) $(WIN_CFLAGS) \
		luct_cell_core.c luct_celula9_gui.c luct_celula9_res.o \
		-o LUCT_Celula9.exe $(WIN_LDFLAGS)

clean:
	-rm -f luct_celula9_cli luct_celula9_cli.exe luct_celula9_res.o LUCT_Celula9.exe luct_selftest_*.bin luct_selftest_*.luct9
