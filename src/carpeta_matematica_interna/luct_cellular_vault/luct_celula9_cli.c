#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "luct_cell_core.h"

static void cli_usage(void) {
    printf("Uso:\n");
    printf("  luct_celula9_cli selftest\n");
    printf("  luct_celula9_cli store <archivo_entrada> <boveda.luct9>\n");
    printf("  luct_celula9_cli list <boveda.luct9>\n");
    printf("  luct_celula9_cli restore <indice_archivo> <archivo_salida> <boveda.luct9>\n");
    printf("  luct_celula9_cli verify <boveda.luct9>\n");
#ifdef _WIN32
    printf("  luct_celula9_cli pipe\n");
#endif
}

#ifdef _WIN32
static void cli_log(const char *msg, void *ctx) {
    (void)ctx;
    printf("[PUENTE] %s\n", msg);
    fflush(stdout);
}
#endif

int main(int argc, char **argv) {
    if (argc < 2) {
        return luct_run_full_selftest(1);
    }

    if (strcmp(argv[1], "selftest") == 0) {
        return luct_run_full_selftest(1);
    }

    if (strcmp(argv[1], "store") == 0 && argc >= 4) {
        luct_node_stats_t st;
        int rc = luct_vault_store_file(argv[3], argv[2], NULL, &st, NULL, NULL);
        if (rc != 0) {
            fprintf(stderr, "Error store rc=%d\n", rc);
            return 1;
        }
        printf("Guardado OK en %s | archivos=%u | bloques_unicos=%u | hits_nodo1=%llu | bits_in=%llu == bits_cel9=%llu\n",
               argv[3], st.total_files, st.unique_blocks_cell9,
               (unsigned long long)st.node1_dedup_hits,
               (unsigned long long)st.total_bits_in,
               (unsigned long long)st.total_bits_cell9);
        return 0;
    }

    if (strcmp(argv[1], "list") == 0 && argc >= 3) {
        luct_vault_file_info_t items[256];
        uint32_t total = 0U;
        luct_node_stats_t st;
        uint32_t i;
        if (luct_vault_list_files(argv[2], items, 256U, &total, &st) != 0) {
            fprintf(stderr, "Error listando %s\n", argv[2]);
            return 1;
        }
        printf("Boveda: %s | archivos=%u | bloques_unicos_cel9=%u | dedup_nodo1=%llu\n",
               argv[2], total, st.unique_blocks_cell9, (unsigned long long)st.node1_dedup_hits);
        for (i = 0U; i < total && i < 256U; i++) {
            printf("  [%u] %s | %llu bytes | %u bloques (%u dedup)\n",
                   items[i].file_index,
                   items[i].name_utf8,
                   (unsigned long long)items[i].original_size,
                   items[i].block_count,
                   items[i].dedup_blocks);
        }
        return 0;
    }

    if (strcmp(argv[1], "restore") == 0 && argc >= 5) {
        uint32_t idx = (uint32_t)strtoul(argv[2], NULL, 10);
        luct_node_stats_t st;
        int rc = luct_vault_restore_file(argv[4], idx, argv[3], &st, NULL, NULL);
        if (rc != 0) {
            fprintf(stderr, "Error restore rc=%d\n", rc);
            return 1;
        }
        printf("Reconstruido OK -> %s | verificaciones_espejo=%llu | bits_out=%llu\n",
               argv[3], (unsigned long long)st.node3_mirror_ok, (unsigned long long)st.total_bits_out);
        return 0;
    }

    if (strcmp(argv[1], "verify") == 0 && argc >= 3) {
        luct_node_stats_t st;
        uint32_t corrupt = 0U;
        int rc = luct_vault_verify_all(argv[2], &st, &corrupt);
        printf("Verificacion %s: bloques=%u | corruptos=%u | estado=%s\n",
               argv[2], st.unique_blocks_cell9, corrupt, rc == 0 ? "100% INTEGRO" : "FALLO");
        return rc == 0 ? 0 : 1;
    }

#ifdef _WIN32
    if (strcmp(argv[1], "pipe") == 0) {
        volatile long stop = 0L;
        return luct_win_run_pipe_bridge(&stop, cli_log, NULL);
    }
#endif

    cli_usage();
    return 1;
}
