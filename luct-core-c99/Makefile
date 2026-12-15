CC ?= gcc
CFLAGS := -std=c99 -O3 -Wall -Wextra -Werror -D_POSIX_C_SOURCE=200112L
LDFLAGS_MATH := -lm
BUILD_DIR := build

BINARIES := \
	$(BUILD_DIR)/luct_automata_master \
	$(BUILD_DIR)/motor_posicional_108b \
	$(BUILD_DIR)/motor_bipiramidal_648b \
	$(BUILD_DIR)/motor_hexagonal_108b \
	$(BUILD_DIR)/telar_toroidal_108b \
	$(BUILD_DIR)/luct_kernel_v12 \
	$(BUILD_DIR)/test_luct_storage \
	$(BUILD_DIR)/fhp_poiseuille \
	$(BUILD_DIR)/fhp_rotor_chaveta \
	$(BUILD_DIR)/test_canal_luct_variantes

.PHONY: all clean verify-branchless run

all: $(BINARIES)

$(BUILD_DIR):
	mkdir -p $(BUILD_DIR)

$(BUILD_DIR)/luct_automata_master: src/luct_automata_master.c | $(BUILD_DIR)
	$(CC) $(CFLAGS) $< -o $@

$(BUILD_DIR)/motor_posicional_108b: src/motor_posicional_108b.c | $(BUILD_DIR)
	$(CC) $(CFLAGS) $< -o $@

$(BUILD_DIR)/motor_bipiramidal_648b: src/motor_bipiramidal_648b.c | $(BUILD_DIR)
	$(CC) $(CFLAGS) $< -o $@

$(BUILD_DIR)/motor_hexagonal_108b: src/motor_hexagonal_108b.c | $(BUILD_DIR)
	$(CC) $(CFLAGS) $< -o $@

$(BUILD_DIR)/telar_toroidal_108b: src/telar_toroidal_108b.c | $(BUILD_DIR)
	$(CC) $(CFLAGS) $< -o $@

$(BUILD_DIR)/luct_kernel_v12: src/luct_kernel_v12.c | $(BUILD_DIR)
	$(CC) $(CFLAGS) -DLUCT_SELFTEST $< -o $@

$(BUILD_DIR)/test_luct_storage: src/test_luct_storage.c | $(BUILD_DIR)
	$(CC) $(CFLAGS) $< -o $@

$(BUILD_DIR)/fhp_poiseuille: src/fhp_poiseuille.c | $(BUILD_DIR)
	$(CC) $(CFLAGS) $< -o $@ $(LDFLAGS_MATH)

$(BUILD_DIR)/fhp_rotor_chaveta: src/fhp_rotor_chaveta.c | $(BUILD_DIR)
	$(CC) $(CFLAGS) $< -o $@ $(LDFLAGS_MATH)

$(BUILD_DIR)/test_canal_luct_variantes: src/test_canal_luct_variantes.c | $(BUILD_DIR)
	$(CC) $(CFLAGS) $< -o $@ $(LDFLAGS_MATH)

run: all
	./reproducir.sh

clean:
	rm -rf $(BUILD_DIR) \
		luct_automata_master_o3.txt \
		motor_posicional_estados.csv \
		motor_posicional_tiempos.csv \
		bipyramid_648b_run1.csv \
		bipyramid_648b_run2.csv \
		benchmark_bipiramidal_648b_local.csv \
		hexagonal_108b_run1.csv \
		hexagonal_108b_run2.csv \
		hexagonal_108b_O0.csv \
		telar_toroidal_108b_traza.csv \
		benchmark_hexagonal_108b.csv \
		perfil_poiseuille_medido.csv \
		perfil_rotor_chaveta.csv \
		benchmark_almacenamiento.csv \
		SHA256SUMS.txt
