# ============================================================================
# Makefile - Motor de Procesamiento BCI LUCT O(1) (Archivos Físicos Separados)
# Compatible con GCC Host, arm-none-eabi-gcc (STM32 / nRF52) y avr-gcc (ATmega328P)
# ============================================================================

CC          = gcc
CFLAGS      = -std=c99 -O2 -Wall -Wextra -Werror -pedantic
LOWRAM_FLAG = -DLUCT_LOW_RAM_PROFILE

TARGET_STD  = luct_bci_std_8kb
TARGET_LOW  = luct_bci_lowram_512b
SRCS        = luct_bci_engine.c main.c
HDRS        = luct_bci_engine.h

all: $(TARGET_STD) $(TARGET_LOW)

# Perfil Estándar: 16 x 64 x 8 bytes = 8,192 bytes (8 KB SRAM) para STM32 / ESP32 / Nordic
$(TARGET_STD): $(SRCS) $(HDRS)
	$(CC) $(CFLAGS) $(SRCS) -o $(TARGET_STD)

# Perfil Ultra-Compacto: 4 x 16 x 8 bytes = 512 bytes (0.5 KB SRAM) para ATmega328P (2 KB RAM)
$(TARGET_LOW): $(SRCS) $(HDRS)
	$(CC) $(CFLAGS) $(LOWRAM_FLAG) $(SRCS) -o $(TARGET_LOW)

run: $(TARGET_STD)
	./$(TARGET_STD)

run-lowram: $(TARGET_LOW)
	./$(TARGET_LOW)

clean:
	rm -f $(TARGET_STD) $(TARGET_LOW) *.o
