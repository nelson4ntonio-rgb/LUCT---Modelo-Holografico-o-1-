CC        ?= gcc
CFLAGS    := -std=c99 -Wall -Wextra -Werror -pedantic -D_POSIX_C_SOURCE=200112L
BUILD_DIR := build

.PHONY: all clean check

all: $(BUILD_DIR)/luct_audit $(BUILD_DIR)/luct_audit_o0 $(BUILD_DIR)/test_adversarial

$(BUILD_DIR):
	mkdir -p $(BUILD_DIR)

$(BUILD_DIR)/luct_audit: luct_automata.c luct_audit.c luct_automata.h | $(BUILD_DIR)
	$(CC) $(CFLAGS) -O3 luct_automata.c luct_audit.c -o $@

$(BUILD_DIR)/luct_audit_o0: luct_automata.c luct_audit.c luct_automata.h | $(BUILD_DIR)
	$(CC) $(CFLAGS) -O0 luct_automata.c luct_audit.c -o $@

$(BUILD_DIR)/test_adversarial: test_adversarial.c luct_automata.c luct_automata.h | $(BUILD_DIR)
	$(CC) $(CFLAGS) -O3 test_adversarial.c luct_automata.c -o $@

check: all
	./$(BUILD_DIR)/luct_audit
	./$(BUILD_DIR)/test_adversarial

clean:
	rm -rf $(BUILD_DIR)
