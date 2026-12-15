/**
 * @file motor_bipiramidal_648b.c
 * @brief Motor determinista en enteros puros (ISO C99 estricto) con implementacion dual:
 *        - step_bipyramid_648_branchless: 0 saltos condicionales (objdump -d) en tiempo constante.
 *        - step_bipyramid_648_masked: selector booleano wall_mask (6 bits) + row_mask (6x12 bits) +
 *          C9 mod 7 sin division + empaquetado sub-byte 0x3F / 0x40 / 0x80 con paridad diffs == 0.
 */

#define _POSIX_C_SOURCE 200112L

#include <stdint.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <time.h>

#define BIP_CONTAINER_BYTES 108u
#define BIP_WALLS           6u
#define BIP_TOTAL_BYTES     648u
#define BIP_CELL_MAX_CAP    63
#define BIP_PAYLOAD_MASK    0x3Fu
#define BIP_FLAG_BOUNCE     0x40u
#define BIP_FLAG_CROSS      0x80u

#define ROW_F1   0u
#define ROW_F2   1u
#define ROW_F3   2u
#define ROW_F4   3u
#define ROW_F5   4u
#define ROW_F6   5u
#define ROW_F7   6u
#define ROW_F8   7u
#define ROW_F9   8u
#define ROW_F10  9u
#define ROW_F11 10u
#define ROW_F12 11u

#define OFF(w, r, c) ((w) * 108u + (r) * 9u + (c))

typedef struct {
    uint8_t *buf;
    int16_t *delta;
    int16_t *cap_rem;
    uint8_t wall_mask;
    uint16_t row_mask[BIP_WALLS];
    int64_t initial_charge;
    uint32_t tick;
    uint64_t total_crossings;
    uint64_t total_bounces;
} Bipyramid648State;

static inline int32_t branchless_clamp_cap(int32_t x) {
    int32_t pos = x & ~(x >> 31);
    int32_t over = pos - BIP_CELL_MAX_CAP;
    int32_t mask_le = over >> 31;
    return (pos & mask_le) | (BIP_CELL_MAX_CAP & ~mask_le);
}

static inline void clear_f6_flags_pair(uint8_t *buf, uint32_t wA, uint32_t wB) {
    buf[OFF(wA, ROW_F6, 0u)] &= (uint8_t)BIP_PAYLOAD_MASK;
    buf[OFF(wA, ROW_F6, 1u)] &= (uint8_t)BIP_PAYLOAD_MASK;
    buf[OFF(wA, ROW_F6, 2u)] &= (uint8_t)BIP_PAYLOAD_MASK;
    buf[OFF(wA, ROW_F6, 3u)] &= (uint8_t)BIP_PAYLOAD_MASK;
    buf[OFF(wA, ROW_F6, 5u)] &= (uint8_t)BIP_PAYLOAD_MASK;
    buf[OFF(wA, ROW_F6, 6u)] &= (uint8_t)BIP_PAYLOAD_MASK;

    buf[OFF(wB, ROW_F6, 0u)] &= (uint8_t)BIP_PAYLOAD_MASK;
    buf[OFF(wB, ROW_F6, 1u)] &= (uint8_t)BIP_PAYLOAD_MASK;
    buf[OFF(wB, ROW_F6, 2u)] &= (uint8_t)BIP_PAYLOAD_MASK;
    buf[OFF(wB, ROW_F6, 3u)] &= (uint8_t)BIP_PAYLOAD_MASK;
    buf[OFF(wB, ROW_F6, 5u)] &= (uint8_t)BIP_PAYLOAD_MASK;
    buf[OFF(wB, ROW_F6, 6u)] &= (uint8_t)BIP_PAYLOAD_MASK;
}

static inline void f6_exchange_pass_branchless(
    uint8_t *buf,
    uint32_t wA,
    uint32_t wB,
    uint32_t c0,
    uint32_t c1,
    uint32_t c2,
    uint32_t active_mask,
    uint32_t *crossings,
    uint32_t *bounces
) {
    uint32_t offA[3] = { OFF(wA, ROW_F6, c0), OFF(wA, ROW_F6, c1), OFF(wA, ROW_F6, c2) };
    uint32_t offB[3] = { OFF(wB, ROW_F6, c0), OFF(wB, ROW_F6, c1), OFF(wB, ROW_F6, c2) };

    uint32_t curA[3] = {
        (uint32_t)(buf[offA[0]] & BIP_PAYLOAD_MASK),
        (uint32_t)(buf[offA[1]] & BIP_PAYLOAD_MASK),
        (uint32_t)(buf[offA[2]] & BIP_PAYLOAD_MASK)
    };
    uint32_t curB[3] = {
        (uint32_t)(buf[offB[0]] & BIP_PAYLOAD_MASK),
        (uint32_t)(buf[offB[1]] & BIP_PAYLOAD_MASK),
        (uint32_t)(buf[offB[2]] & BIP_PAYLOAD_MASK)
    };

    uint32_t nxtA[3] = { curA[0], curA[1], curA[2] };
    uint32_t nxtB[3] = { curB[0], curB[1], curB[2] };
    uint32_t flgA[3] = { 0u, 0u, 0u };
    uint32_t flgB[3] = { 0u, 0u, 0u };

    for (int k = 0; k < 3; k++) {
        int dst = (k + 1) % 3;
        uint32_t occA = curA[k];
        uint32_t occB = curB[k];
        uint32_t has_load = (uint32_t)((occA + occB) > 0u) & active_mask;

        uint32_t freeA = (uint32_t)BIP_CELL_MAX_CAP - occA;
        uint32_t freeB = (uint32_t)BIP_CELL_MAX_CAP - occB;
        uint64_t lhs = (uint64_t)freeA * (uint64_t)freeB * (uint64_t)(occA + occB);
        uint64_t rhs = (uint64_t)occA * (uint64_t)occB * (uint64_t)(freeA + freeB);
        uint32_t gate = (uint32_t)(lhs >= rhs) & (uint32_t)((occA + occB) <= (uint32_t)BIP_CELL_MAX_CAP);

        uint32_t roomA = (uint32_t)BIP_CELL_MAX_CAP - nxtA[dst];
        uint32_t roomB = (uint32_t)BIP_CELL_MAX_CAP - nxtB[dst];
        uint32_t can_rotate = (uint32_t)(occA <= roomB) & (uint32_t)(occB <= roomA);

        uint32_t do_rot = has_load & gate & can_rotate;
        uint32_t do_dir = has_load & gate & (1u - can_rotate);
        uint32_t do_bnc = has_load & (1u - gate);

        nxtA[k]   = (1u - do_dir) * (nxtA[k] - do_rot * occA) + do_dir * occB;
        nxtB[k]   = (1u - do_dir) * (nxtB[k] - do_rot * occB) + do_dir * occA;
        nxtB[dst] = nxtB[dst] + do_rot * occA;
        nxtA[dst] = nxtA[dst] + do_rot * occB;

        uint32_t hasA = (uint32_t)(occA > 0u);
        uint32_t hasB = (uint32_t)(occB > 0u);
        flgB[dst] |= (do_rot * hasA) * BIP_FLAG_CROSS;
        flgA[dst] |= (do_rot * hasB) * BIP_FLAG_CROSS;
        flgA[k]   |= ((do_dir * hasB) * BIP_FLAG_CROSS) | ((do_bnc * hasA) * BIP_FLAG_BOUNCE);
        flgB[k]   |= ((do_dir * hasA) * BIP_FLAG_CROSS) | ((do_bnc * hasB) * BIP_FLAG_BOUNCE);

        *crossings += (has_load & gate);
        *bounces   += do_bnc;
    }

    uint32_t keep = 1u - active_mask;
    for (int k = 0; k < 3; k++) {
        buf[offA[k]] = (uint8_t)((keep * (uint32_t)buf[offA[k]]) | (active_mask * (nxtA[k] | flgA[k])));
        buf[offB[k]] = (uint8_t)((keep * (uint32_t)buf[offB[k]]) | (active_mask * (nxtB[k] | flgB[k])));
    }
}

static inline void push_arc_branchless(
    const uint8_t *buf,
    int16_t *delta,
    int16_t *cap_rem,
    uint32_t si,
    uint32_t di,
    int32_t keep_src_mask
) {
    int32_t avail = (int32_t)(buf[si] & BIP_PAYLOAD_MASK);
    int32_t cap = (int32_t)cap_rem[di];
    int32_t diff = avail - cap;
    int32_t m_lt = diff >> 31;
    int32_t q = (avail & m_lt) | (cap & ~m_lt);
    int32_t pos = q & ~(q >> 31);

    cap_rem[di] = (int16_t)(cap - pos);
    delta[si] = (int16_t)((int32_t)delta[si] - (pos & keep_src_mask));
    delta[di] = (int16_t)((int32_t)delta[di] + pos);
}

#define PUSH_FWD_WALL(w, c) \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F1,  (c)), OFF((w), ROW_F2,  (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F2,  (c)), OFF((w), ROW_F3,  (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F3,  (c)), OFF((w), ROW_F4,  (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F4,  (c)), OFF((w), ROW_F6,  (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F6,  (c)), OFF((w), ROW_F8,  (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F8,  (c)), OFF((w), ROW_F9,  (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F9,  (c)), OFF((w), ROW_F10, (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F10, (c)), OFF((w), ROW_F11, (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F11, (c)), OFF((w), ROW_F5,  (c)), keep_src)

#define PUSH_RET_WALL(w, c) \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F7,  (c)), OFF((w), ROW_F11, (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F11, (c)), OFF((w), ROW_F10, (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F10, (c)), OFF((w), ROW_F9,  (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F9,  (c)), OFF((w), ROW_F8,  (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F8,  (c)), OFF((w), ROW_F6,  (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F6,  (c)), OFF((w), ROW_F4,  (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F4,  (c)), OFF((w), ROW_F3,  (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F3,  (c)), OFF((w), ROW_F2,  (c)), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F2,  (c)), OFF((w), ROW_F12, (c)), keep_src)

#define STEP_WALL_ALL(w) \
    PUSH_FWD_WALL((w), 2u); \
    PUSH_FWD_WALL((w), 5u); \
    PUSH_FWD_WALL((w), 3u); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F5, 2u), OFF((w), ROW_F7, 0u), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F5, 5u), OFF((w), ROW_F7, 1u), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F5, 3u), OFF((w), ROW_F7, 6u), keep_src); \
    PUSH_RET_WALL((w), 0u); \
    PUSH_RET_WALL((w), 1u); \
    PUSH_RET_WALL((w), 6u); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F12, 0u), OFF((w), ROW_F1, 2u), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F12, 1u), OFF((w), ROW_F1, 5u), keep_src); \
    push_arc_branchless(buf, delta, cap_rem, OFF((w), ROW_F12, 6u), OFF((w), ROW_F1, 3u), keep_src)

#define INIT_DELTA_WALL_ROW(w, r) \
    delta[OFF((w), (r), 0u)] = 0; delta[OFF((w), (r), 1u)] = 0; \
    delta[OFF((w), (r), 2u)] = 0; delta[OFF((w), (r), 3u)] = 0; \
    delta[OFF((w), (r), 5u)] = 0; delta[OFF((w), (r), 6u)] = 0; \
    cap_rem[OFF((w), (r), 0u)] = (int16_t)(BIP_CELL_MAX_CAP - (int32_t)(buf[OFF((w), (r), 0u)] & BIP_PAYLOAD_MASK)); \
    cap_rem[OFF((w), (r), 1u)] = (int16_t)(BIP_CELL_MAX_CAP - (int32_t)(buf[OFF((w), (r), 1u)] & BIP_PAYLOAD_MASK)); \
    cap_rem[OFF((w), (r), 2u)] = (int16_t)(BIP_CELL_MAX_CAP - (int32_t)(buf[OFF((w), (r), 2u)] & BIP_PAYLOAD_MASK)); \
    cap_rem[OFF((w), (r), 3u)] = (int16_t)(BIP_CELL_MAX_CAP - (int32_t)(buf[OFF((w), (r), 3u)] & BIP_PAYLOAD_MASK)); \
    cap_rem[OFF((w), (r), 5u)] = (int16_t)(BIP_CELL_MAX_CAP - (int32_t)(buf[OFF((w), (r), 5u)] & BIP_PAYLOAD_MASK)); \
    cap_rem[OFF((w), (r), 6u)] = (int16_t)(BIP_CELL_MAX_CAP - (int32_t)(buf[OFF((w), (r), 6u)] & BIP_PAYLOAD_MASK))

#define INIT_DELTA_WALL(w) \
    INIT_DELTA_WALL_ROW((w), 0u);  INIT_DELTA_WALL_ROW((w), 1u);  INIT_DELTA_WALL_ROW((w), 2u); \
    INIT_DELTA_WALL_ROW((w), 3u);  INIT_DELTA_WALL_ROW((w), 4u);  INIT_DELTA_WALL_ROW((w), 5u); \
    INIT_DELTA_WALL_ROW((w), 6u);  INIT_DELTA_WALL_ROW((w), 7u);  INIT_DELTA_WALL_ROW((w), 8u); \
    INIT_DELTA_WALL_ROW((w), 9u);  INIT_DELTA_WALL_ROW((w), 10u); INIT_DELTA_WALL_ROW((w), 11u)

#define APPLY_CELL_KEEP_FLAGS(w, r, c) do { \
    uint32_t _idx = OFF((w), (r), (c)); \
    uint8_t _hw = (uint8_t)(buf[_idx] & 0xC0u); \
    int32_t _p = branchless_clamp_cap((int32_t)(buf[_idx] & BIP_PAYLOAD_MASK) + (int32_t)delta[_idx]); \
    buf[_idx] = (uint8_t)((uint8_t)_p | _hw); \
} while (0)

#define APPLY_ROW_BRANCHLESS(w, r) \
    APPLY_CELL_KEEP_FLAGS((w), (r), 0u); \
    APPLY_CELL_KEEP_FLAGS((w), (r), 1u); \
    APPLY_CELL_KEEP_FLAGS((w), (r), 2u); \
    APPLY_CELL_KEEP_FLAGS((w), (r), 3u); \
    APPLY_CELL_KEEP_FLAGS((w), (r), 5u); \
    APPLY_CELL_KEEP_FLAGS((w), (r), 6u); \
    do { \
        uint8_t f = (uint8_t)(buf[OFF((w), (r), 8u)] + 1u); \
        uint8_t ge = (uint8_t)(f >= 7u); \
        buf[OFF((w), (r), 8u)] = (uint8_t)(f - (uint8_t)(7u * ge)); \
    } while (0)

#define APPLY_WALL_ALL(w) \
    APPLY_ROW_BRANCHLESS((w), 0u);  APPLY_ROW_BRANCHLESS((w), 1u);  APPLY_ROW_BRANCHLESS((w), 2u); \
    APPLY_ROW_BRANCHLESS((w), 3u);  APPLY_ROW_BRANCHLESS((w), 4u);  APPLY_ROW_BRANCHLESS((w), 5u); \
    APPLY_ROW_BRANCHLESS((w), 6u);  APPLY_ROW_BRANCHLESS((w), 7u);  APPLY_ROW_BRANCHLESS((w), 8u); \
    APPLY_ROW_BRANCHLESS((w), 9u);  APPLY_ROW_BRANCHLESS((w), 10u); APPLY_ROW_BRANCHLESS((w), 11u)

void step_bipyramid_648_branchless(
    Bipyramid648State *st,
    uint32_t sabotage_skip_swap,
    uint32_t *out_crossings,
    uint32_t *out_bounces
);

void step_bipyramid_648_masked(
    Bipyramid648State *st,
    uint32_t sabotage_skip_swap,
    uint32_t *out_crossings,
    uint32_t *out_bounces
);

#if defined(__GNUC__) || defined(__clang__)
__attribute__((noinline))
#endif
void step_bipyramid_648_branchless(
    Bipyramid648State *st,
    uint32_t sabotage_skip_swap,
    uint32_t *out_crossings,
    uint32_t *out_bounces
) {
    uint8_t *buf = st->buf;
    int16_t *delta = st->delta;
    int16_t *cap_rem = st->cap_rem;

    uint32_t active_toroid = st->tick % 3u;
    uint32_t m0 = (uint32_t)(active_toroid == 0u);
    uint32_t m1 = (uint32_t)(active_toroid == 1u);
    uint32_t m2 = (uint32_t)(active_toroid == 2u);

    uint32_t cross = 0u;
    uint32_t bounc = 0u;

    /* Limpiar flags F6 previas en el toroide activo manteniendo 0 saltos condicionales */
    uint32_t wA_turn = active_toroid * 2u;
    uint32_t wB_turn = active_toroid * 2u + 1u;
    clear_f6_flags_pair(buf, wA_turn, wB_turn);

    f6_exchange_pass_branchless(buf, 0u, 1u, 2u, 5u, 3u, m0, &cross, &bounc);
    f6_exchange_pass_branchless(buf, 0u, 1u, 0u, 1u, 6u, m0, &cross, &bounc);

    f6_exchange_pass_branchless(buf, 2u, 3u, 2u, 5u, 3u, m1, &cross, &bounc);
    f6_exchange_pass_branchless(buf, 2u, 3u, 0u, 1u, 6u, m1, &cross, &bounc);

    f6_exchange_pass_branchless(buf, 4u, 5u, 2u, 5u, 3u, m2, &cross, &bounc);
    f6_exchange_pass_branchless(buf, 4u, 5u, 0u, 1u, 6u, m2, &cross, &bounc);

    INIT_DELTA_WALL(0u); INIT_DELTA_WALL(1u); INIT_DELTA_WALL(2u);
    INIT_DELTA_WALL(3u); INIT_DELTA_WALL(4u); INIT_DELTA_WALL(5u);

    int32_t keep_src = -(int32_t)(sabotage_skip_swap == 0u);

    STEP_WALL_ALL(0u); STEP_WALL_ALL(1u); STEP_WALL_ALL(2u);
    STEP_WALL_ALL(3u); STEP_WALL_ALL(4u); STEP_WALL_ALL(5u);

    APPLY_WALL_ALL(0u); APPLY_WALL_ALL(1u); APPLY_WALL_ALL(2u);
    APPLY_WALL_ALL(3u); APPLY_WALL_ALL(4u); APPLY_WALL_ALL(5u);

    st->tick++;
    st->total_crossings += cross;
    st->total_bounces += bounc;
    *out_crossings = cross;
    *out_bounces = bounc;
}

static void sync_bip_masks(Bipyramid648State *st) {
    uint8_t *buf = st->buf;
    uint8_t next_wmask = 0u;
    for (uint32_t w = 0u; w < BIP_WALLS; w++) {
        uint16_t rmask = 0u;
        uint32_t w_active = 0u;
        for (uint32_t r = 0u; r < 12u; r++) {
            uint8_t nonzero =
                (uint8_t)((buf[OFF(w, r, 0u)] & BIP_PAYLOAD_MASK) |
                          (buf[OFF(w, r, 1u)] & BIP_PAYLOAD_MASK) |
                          (buf[OFF(w, r, 2u)] & BIP_PAYLOAD_MASK) |
                          (buf[OFF(w, r, 3u)] & BIP_PAYLOAD_MASK) |
                          (buf[OFF(w, r, 5u)] & BIP_PAYLOAD_MASK) |
                          (buf[OFF(w, r, 6u)] & BIP_PAYLOAD_MASK));
            if (nonzero != 0u) {
                rmask |= (uint16_t)(1u << r);
                w_active = 1u;
            }
        }
        st->row_mask[w] = rmask;
        if (w_active) next_wmask |= (uint8_t)(1u << w);
    }
    st->wall_mask = next_wmask;
}

static inline void push_arc_masked(
    const uint8_t *buf,
    int16_t *delta,
    int16_t *cap_rem,
    uint32_t si,
    uint32_t di,
    int32_t keep_src_mask
) {
    int32_t avail = (int32_t)(buf[si] & BIP_PAYLOAD_MASK);
    if (avail <= 0) return;
    int32_t cap = (int32_t)cap_rem[di];
    int32_t q = avail <= cap ? avail : cap;
    if (q > 0) {
        cap_rem[di] = (int16_t)(cap - q);
        delta[si] = (int16_t)((int32_t)delta[si] - (q & keep_src_mask));
        delta[di] = (int16_t)((int32_t)delta[di] + q);
    }
}

#if defined(__GNUC__) || defined(__clang__)
__attribute__((noinline))
#endif
void step_bipyramid_648_masked(
    Bipyramid648State *st,
    uint32_t sabotage_skip_swap,
    uint32_t *out_crossings,
    uint32_t *out_bounces
) {
    static const uint32_t pf[10] = { 0u, 1u, 2u, 3u, 5u, 7u, 8u, 9u, 10u, 4u };
    static const uint32_t pr[10] = { 6u, 10u, 9u, 8u, 7u, 5u, 3u, 2u, 1u, 11u };
    static const uint32_t fwd[3] = { 2u, 5u, 3u };
    static const uint32_t ret[3] = { 0u, 1u, 6u };

    uint8_t *buf = st->buf;
    int16_t *delta = st->delta;
    int16_t *cap_rem = st->cap_rem;

    uint32_t active_toroid = st->tick % 3u;
    uint32_t wA = active_toroid * 2u;
    uint32_t wB = active_toroid * 2u + 1u;

    uint32_t cross = 0u;
    uint32_t bounc = 0u;

    clear_f6_flags_pair(buf, wA, wB);

    if ((((uint32_t)st->wall_mask >> wA) & 1u) | (((uint32_t)st->wall_mask >> wB) & 1u)) {
        for (int pass = 0; pass < 2; pass++) {
            const uint32_t *cols = (pass == 0) ? fwd : ret;
            uint32_t cA0 = (uint32_t)(buf[OFF(wA, ROW_F6, cols[0])] & BIP_PAYLOAD_MASK);
            uint32_t cA1 = (uint32_t)(buf[OFF(wA, ROW_F6, cols[1])] & BIP_PAYLOAD_MASK);
            uint32_t cA2 = (uint32_t)(buf[OFF(wA, ROW_F6, cols[2])] & BIP_PAYLOAD_MASK);
            uint32_t cB0 = (uint32_t)(buf[OFF(wB, ROW_F6, cols[0])] & BIP_PAYLOAD_MASK);
            uint32_t cB1 = (uint32_t)(buf[OFF(wB, ROW_F6, cols[1])] & BIP_PAYLOAD_MASK);
            uint32_t cB2 = (uint32_t)(buf[OFF(wB, ROW_F6, cols[2])] & BIP_PAYLOAD_MASK);

            uint32_t nA[3] = { cA0, cA1, cA2 };
            uint32_t nB[3] = { cB0, cB1, cB2 };
            uint8_t fA[3] = { 0u, 0u, 0u };
            uint8_t fB[3] = { 0u, 0u, 0u };
            uint32_t origA[3] = { cA0, cA1, cA2 };
            uint32_t origB[3] = { cB0, cB1, cB2 };
            int touched = 0;

            for (int k = 0; k < 3; k++) {
                uint32_t occA = origA[k];
                uint32_t occB = origB[k];
                if (occA + occB == 0u) continue;

                uint32_t freeA = (uint32_t)BIP_CELL_MAX_CAP - occA;
                uint32_t freeB = (uint32_t)BIP_CELL_MAX_CAP - occB;
                uint64_t lhs = (uint64_t)freeA * (uint64_t)freeB * (uint64_t)(occA + occB);
                uint64_t rhs = (uint64_t)occA * (uint64_t)occB * (uint64_t)(freeA + freeB);
                uint32_t gate = (uint32_t)(lhs >= rhs) & (uint32_t)(occA + occB <= (uint32_t)BIP_CELL_MAX_CAP);
                int dest = (k + 1) % 3;

                if (gate) {
                    if (occA <= (uint32_t)BIP_CELL_MAX_CAP - nB[dest] &&
                        occB <= (uint32_t)BIP_CELL_MAX_CAP - nA[dest]) {
                        nA[k] -= occA;
                        nB[k] -= occB;
                        nB[dest] += occA;
                        nA[dest] += occB;
                        if (occA > 0u) fB[dest] |= (uint8_t)BIP_FLAG_CROSS;
                        if (occB > 0u) fA[dest] |= (uint8_t)BIP_FLAG_CROSS;
                    } else {
                        nA[k] = occB;
                        nB[k] = occA;
                        if (occB > 0u) fA[k] |= (uint8_t)BIP_FLAG_CROSS;
                        if (occA > 0u) fB[k] |= (uint8_t)BIP_FLAG_CROSS;
                    }
                    touched = 1;
                    cross++;
                    st->wall_mask |= (uint8_t)((1u << wA) | (1u << wB));
                    st->row_mask[wA] |= (uint16_t)(1u << ROW_F6);
                    st->row_mask[wB] |= (uint16_t)(1u << ROW_F6);
                } else {
                    touched = 1;
                    bounc++;
                    if (occA > 0u) fA[k] |= (uint8_t)BIP_FLAG_BOUNCE;
                    if (occB > 0u) fB[k] |= (uint8_t)BIP_FLAG_BOUNCE;
                }
            }

            if (touched) {
                for (int k = 0; k < 3; k++) {
                    buf[OFF(wA, ROW_F6, cols[k])] = (uint8_t)(nA[k] | fA[k]);
                    buf[OFF(wB, ROW_F6, cols[k])] = (uint8_t)(nB[k] | fB[k]);
                }
            }
        }
    }

    int32_t keep_src = (sabotage_skip_swap != 0u) ? 0 : -1;
    uint8_t next_wmask = 0u;

    for (uint32_t w = 0u; w < BIP_WALLS; w++) {
        if ((((uint32_t)st->wall_mask >> w) & 1u) == 0u) {
            continue;
        }
        uint16_t rmask = st->row_mask[w];

        INIT_DELTA_WALL(w);

        for (int i = 0; i < 9; i++) {
            uint32_t rSrc = pf[i];
            if (((rmask >> rSrc) & 1u) == 0u) continue;
            uint32_t rDst = pf[i + 1];
            push_arc_masked(buf, delta, cap_rem, OFF(w, rSrc, 2u), OFF(w, rDst, 2u), keep_src);
            push_arc_masked(buf, delta, cap_rem, OFF(w, rSrc, 5u), OFF(w, rDst, 5u), keep_src);
            push_arc_masked(buf, delta, cap_rem, OFF(w, rSrc, 3u), OFF(w, rDst, 3u), keep_src);
        }
        if ((rmask >> ROW_F5) & 1u) {
            push_arc_masked(buf, delta, cap_rem, OFF(w, ROW_F5, 2u), OFF(w, ROW_F7, 0u), keep_src);
            push_arc_masked(buf, delta, cap_rem, OFF(w, ROW_F5, 5u), OFF(w, ROW_F7, 1u), keep_src);
            push_arc_masked(buf, delta, cap_rem, OFF(w, ROW_F5, 3u), OFF(w, ROW_F7, 6u), keep_src);
        }
        for (int i = 0; i < 9; i++) {
            uint32_t rSrc = pr[i];
            if (((rmask >> rSrc) & 1u) == 0u) continue;
            uint32_t rDst = pr[i + 1];
            push_arc_masked(buf, delta, cap_rem, OFF(w, rSrc, 0u), OFF(w, rDst, 0u), keep_src);
            push_arc_masked(buf, delta, cap_rem, OFF(w, rSrc, 1u), OFF(w, rDst, 1u), keep_src);
            push_arc_masked(buf, delta, cap_rem, OFF(w, rSrc, 6u), OFF(w, rDst, 6u), keep_src);
        }
        if ((rmask >> ROW_F12) & 1u) {
            push_arc_masked(buf, delta, cap_rem, OFF(w, ROW_F12, 0u), OFF(w, ROW_F1, 2u), keep_src);
            push_arc_masked(buf, delta, cap_rem, OFF(w, ROW_F12, 1u), OFF(w, ROW_F1, 5u), keep_src);
            push_arc_masked(buf, delta, cap_rem, OFF(w, ROW_F12, 6u), OFF(w, ROW_F1, 3u), keep_src);
        }

        uint16_t next_rmask = 0u;
        uint32_t w_active = 0u;
        for (uint32_t r = 0u; r < 12u; r++) {
            uint32_t row_nz = 0u;
            for (int k = 0; k < 3; k++) {
                uint32_t cf = fwd[k];
                uint32_t cr = ret[k];

                uint32_t idxf = OFF(w, r, cf);
                int16_t df = delta[idxf];
                uint32_t pf_val = (uint32_t)(buf[idxf] & BIP_PAYLOAD_MASK);
                if (df != 0) {
                    pf_val = (uint32_t)branchless_clamp_cap((int32_t)pf_val + (int32_t)df);
                    buf[idxf] = (uint8_t)(pf_val | (buf[idxf] & 0xC0u));
                }
                row_nz |= pf_val;

                uint32_t idxr = OFF(w, r, cr);
                int16_t dr = delta[idxr];
                uint32_t pr_val = (uint32_t)(buf[idxr] & BIP_PAYLOAD_MASK);
                if (dr != 0) {
                    pr_val = (uint32_t)branchless_clamp_cap((int32_t)pr_val + (int32_t)dr);
                    buf[idxr] = (uint8_t)(pr_val | (buf[idxr] & 0xC0u));
                }
                row_nz |= pr_val;
            }
            if (row_nz != 0u) {
                next_rmask |= (uint16_t)(1u << r);
                w_active = 1u;
            }
        }
        st->row_mask[w] = next_rmask;
        if (w_active) next_wmask |= (uint8_t)(1u << w);
    }
    st->wall_mask = next_wmask;

    /* Reloj C9 sin instruccion DIV en todas las paredes para mantener paridad exacta 648B */
    for (uint32_t w = 0u; w < BIP_WALLS; w++) {
        for (uint32_t r = 0u; r < 12u; r++) {
            uint32_t c9 = OFF(w, r, 8u);
            uint8_t nxt = (uint8_t)(buf[c9] + 1u);
            uint8_t ge = (uint8_t)(nxt >= 7u);
            buf[c9] = (uint8_t)(nxt - (uint8_t)(7u * ge));
        }
    }

    st->tick++;
    st->total_crossings += cross;
    st->total_bounces += bounc;
    *out_crossings = cross;
    *out_bounces = bounc;
}

static int alloc_bip_state(Bipyramid648State *st) {
    void *p1 = NULL, *p2 = NULL, *p3 = NULL;
    if (posix_memalign(&p1, 64u, BIP_TOTAL_BYTES) != 0 || !p1) return -1;
    if (posix_memalign(&p2, 64u, BIP_TOTAL_BYTES * sizeof(int16_t)) != 0 || !p2) { free(p1); return -1; }
    if (posix_memalign(&p3, 64u, BIP_TOTAL_BYTES * sizeof(int16_t)) != 0 || !p3) { free(p1); free(p2); return -1; }
    memset(p1, 0, BIP_TOTAL_BYTES);
    memset(p2, 0, BIP_TOTAL_BYTES * sizeof(int16_t));
    memset(p3, 0, BIP_TOTAL_BYTES * sizeof(int16_t));
    st->buf = (uint8_t *)p1;
    st->delta = (int16_t *)p2;
    st->cap_rem = (int16_t *)p3;
    st->wall_mask = 0u;
    memset(st->row_mask, 0, sizeof(st->row_mask));
    st->initial_charge = 0;
    st->tick = 0u;
    st->total_crossings = 0ULL;
    st->total_bounces = 0ULL;
    return 0;
}

static void free_bip_state(Bipyramid648State *st) {
    free(st->buf);
    free(st->delta);
    free(st->cap_rem);
    st->buf = NULL;
    st->delta = NULL;
    st->cap_rem = NULL;
}

static int64_t compute_total_charge(const uint8_t *buf) {
    int64_t total = 0;
    for (uint32_t w = 0u; w < BIP_WALLS; w++) {
        for (uint32_t r = 0u; r < 12u; r++) {
            for (uint32_t c = 0u; c < 8u; c++) {
                total += (int64_t)(buf[OFF(w, r, c)] & BIP_PAYLOAD_MASK);
            }
        }
    }
    return total;
}

static uint32_t compute_max_cell(const uint8_t *buf) {
    uint32_t mx = 0u;
    for (uint32_t w = 0u; w < BIP_WALLS; w++) {
        for (uint32_t r = 0u; r < 12u; r++) {
            for (uint32_t c = 0u; c < 8u; c++) {
                uint32_t v = (uint32_t)(buf[OFF(w, r, c)] & BIP_PAYLOAD_MASK);
                if (v > mx) mx = v;
            }
        }
    }
    return mx;
}

static void inject_pole_1_to_3(Bipyramid648State *st, uint32_t wall, uint32_t load) {
    const uint32_t fwd[3] = { 2u, 5u, 3u };
    uint32_t q = load / 3u;
    uint32_t rem = load % 3u;
    for (uint32_t i = 0u; i < 3u; i++) {
        uint32_t idx = OFF(wall, ROW_F1, fwd[i]);
        uint8_t hw = (uint8_t)(st->buf[idx] & 0xC0u);
        uint32_t add = q + (i < rem ? 1u : 0u);
        uint32_t cur = (uint32_t)(st->buf[idx] & BIP_PAYLOAD_MASK);
        uint32_t nxt = cur + add;
        if (nxt > (uint32_t)BIP_CELL_MAX_CAP) nxt = (uint32_t)BIP_CELL_MAX_CAP;
        st->buf[idx] = (uint8_t)((uint8_t)nxt | hw);
    }
    sync_bip_masks(st);
    st->initial_charge = compute_total_charge(st->buf);
}

static uint32_t max_binary_conv_col(uint32_t a, uint32_t b) {
    uint32_t max_col = 0u;
    for (uint32_t k = 0u; k < 16u; k++) {
        uint32_t sum = 0u;
        for (uint32_t i = 0u; i <= k; i++) {
            sum += ((a >> i) & 1u) & ((b >> (k - i)) & 1u);
        }
        if (sum > max_col) max_col = sum;
    }
    return max_col;
}

static uint64_t now_ns(void) {
    struct timespec ts;
    clock_gettime(CLOCK_MONOTONIC, &ts);
    return (uint64_t)ts.tv_sec * 1000000000ULL + (uint64_t)ts.tv_nsec;
}

static int cmp_double(const void *a, const void *b) {
    double da = *(const double *)a;
    double db = *(const double *)b;
    return (da > db) - (da < db);
}

static int64_t step_baseline_648_double(double *buf, double *delta, uint32_t tick) {
    static const uint32_t fwd[3] = { 2u, 5u, 3u };
    static const uint32_t ret[3] = { 0u, 1u, 6u };
    static const uint32_t pf[10] = { 0u, 1u, 2u, 3u, 5u, 7u, 8u, 9u, 10u, 4u };
    static const uint32_t pr[10] = { 6u, 10u, 9u, 8u, 7u, 5u, 3u, 2u, 1u, 11u };

    uint32_t act = tick % 3u;
    uint32_t wA = act * 2u;
    uint32_t wB = act * 2u + 1u;

    for (int pass = 0; pass < 2; pass++) {
        const uint32_t *cols = (pass == 0) ? fwd : ret;
        for (int k = 0; k < 3; k++) {
            uint32_t iA = OFF(wA, ROW_F6, cols[k]);
            uint32_t iB = OFF(wB, ROW_F6, cols[k]);
            double occA = buf[iA];
            double occB = buf[iB];
            if (occA + occB > 0.0) {
                double freeA = 63.0 - occA;
                double freeB = 63.0 - occB;
                if (freeA * freeB * (occA + occB) >= occA * occB * (freeA + freeB) && (occA + occB) <= 63.0) {
                    buf[iA] = occB;
                    buf[iB] = occA;
                }
            }
        }
    }

    for (uint32_t i = 0u; i < BIP_TOTAL_BYTES; i++) delta[i] = 0.0;
    for (uint32_t w = 0u; w < BIP_WALLS; w++) {
        for (int i = 0; i < 9; i++) {
            for (int k = 0; k < 3; k++) {
                uint32_t si = OFF(w, pf[i], fwd[k]);
                uint32_t di = OFF(w, pf[i + 1], fwd[k]);
                if (buf[si] > 0.0) {
                    double q = buf[si] <= (63.0 - buf[di]) ? buf[si] : (63.0 - buf[di]);
                    if (q > 0.0) { delta[si] -= q; delta[di] += q; }
                }
            }
        }
        for (int k = 0; k < 3; k++) {
            uint32_t si = OFF(w, ROW_F5, fwd[k]);
            uint32_t di = OFF(w, ROW_F7, ret[k]);
            if (buf[si] > 0.0) {
                double q = buf[si] <= (63.0 - buf[di]) ? buf[si] : (63.0 - buf[di]);
                if (q > 0.0) { delta[si] -= q; delta[di] += q; }
            }
        }
        for (int i = 0; i < 9; i++) {
            for (int k = 0; k < 3; k++) {
                uint32_t si = OFF(w, pr[i], ret[k]);
                uint32_t di = OFF(w, pr[i + 1], ret[k]);
                if (buf[si] > 0.0) {
                    double q = buf[si] <= (63.0 - buf[di]) ? buf[si] : (63.0 - buf[di]);
                    if (q > 0.0) { delta[si] -= q; delta[di] += q; }
                }
            }
        }
        for (int k = 0; k < 3; k++) {
            uint32_t si = OFF(w, ROW_F12, ret[k]);
            uint32_t di = OFF(w, ROW_F1, fwd[k]);
            if (buf[si] > 0.0) {
                double q = buf[si] <= (63.0 - buf[di]) ? buf[si] : (63.0 - buf[di]);
                if (q > 0.0) { delta[si] -= q; delta[di] += q; }
            }
        }
    }
    for (uint32_t i = 0u; i < BIP_TOTAL_BYTES; i++) {
        if (delta[i] != 0.0) {
            double v = buf[i] + delta[i];
            if (v < 0.0) v = 0.0;
            if (v > 63.0) v = 63.0;
            buf[i] = v;
        }
    }
    for (uint32_t w = 0u; w < BIP_WALLS; w++) {
        for (uint32_t r = 0u; r < 12u; r++) {
            double c9 = buf[OFF(w, r, 8u)] + 1.0;
            buf[OFF(w, r, 8u)] = (c9 >= 7.0) ? 0.0 : c9;
        }
    }
    return (int64_t)(buf[OFF(0u, ROW_F1, 2u)] + buf[OFF(2u, ROW_F6, 2u)]);
}

int main(int argc, char **argv) {
    const char *csv_out = "bipyramid_648b_estados.csv";
    int write_bench = 1;
    if (argc >= 3 && strcmp(argv[1], "--run") == 0) {
        csv_out = (strcmp(argv[2], "2") == 0) ? "bipyramid_648b_run2.csv" : "bipyramid_648b_run1.csv";
        write_bench = (strcmp(argv[2], "1") == 0);
    }

    Bipyramid648State st_branch, st_masked;
    if (alloc_bip_state(&st_branch) != 0 || alloc_bip_state(&st_masked) != 0) {
        fprintf(stderr, "Error posix_memalign 648B\n");
        return 1;
    }
    inject_pole_1_to_3(&st_branch, 0u, 17u);
    inject_pole_1_to_3(&st_branch, 2u, 31u);
    inject_pole_1_to_3(&st_branch, 4u, 2u);

    inject_pole_1_to_3(&st_masked, 0u, 17u);
    inject_pole_1_to_3(&st_masked, 2u, 31u);
    inject_pole_1_to_3(&st_masked, 4u, 2u);

    FILE *f_csv = fopen(csv_out, "w");
    if (!f_csv) {
        free_bip_state(&st_branch);
        free_bip_state(&st_masked);
        return 1;
    }
    fprintf(f_csv, "tick,active_toroid,total_charge,delta_from_initial,center_crossings,center_bounces,c9_wall0,max_cell_value\n");

    int64_t max_delta = 0;
    uint32_t max_cell_obs = compute_max_cell(st_masked.buf);
    for (uint32_t t = 0u; t < 4032u; t++) {
        uint32_t cr_b = 0u, bn_b = 0u;
        uint32_t cr_m = 0u, bn_m = 0u;
        uint32_t active_t = st_masked.tick % 3u;
        step_bipyramid_648_branchless(&st_branch, 0u, &cr_b, &bn_b);
        step_bipyramid_648_masked(&st_masked, 0u, &cr_m, &bn_m);

        int64_t tot = compute_total_charge(st_masked.buf);
        int64_t d = tot - st_masked.initial_charge;
        int64_t ad = d < 0 ? -d : d;
        if (ad > max_delta) max_delta = ad;
        uint32_t mc = compute_max_cell(st_masked.buf);
        if (mc > max_cell_obs) max_cell_obs = mc;

        if (st_masked.tick <= 24u || (st_masked.tick % 64u) == 0u || st_masked.tick == 4032u) {
            fprintf(f_csv, "%u,%u,%lld,%lld,%u,%u,%u,%u\n",
                    st_masked.tick, active_t, (long long)tot, (long long)d,
                    cr_m, bn_m, st_masked.buf[OFF(0u, ROW_F1, 8u)], mc);
        }
    }
    fclose(f_csv);

    /* F1: Paridad exacta byte a byte Branchless vs Masked */
    uint32_t parity_diffs = 0u;
    for (uint32_t i = 0u; i < BIP_TOTAL_BYTES; i++) {
        if (st_branch.buf[i] != st_masked.buf[i]) parity_diffs++;
    }
    int parity_ok = (parity_diffs == 0u &&
                     st_branch.total_crossings == st_masked.total_crossings &&
                     st_branch.total_bounces == st_masked.total_bounces);

    /* F3: Reactivacion de pared 1 al cruzar por F6 e aislamiento & 0x3F */
    Bipyramid648State wake;
    alloc_bip_state(&wake);
    inject_pole_1_to_3(&wake, 0u, 9u);
    int w1_initially_off = (((wake.wall_mask >> 1u) & 1u) == 0u);
    for (uint32_t t = 0u; t < 16u; t++) {
        uint32_t wc = 0u, wb = 0u;
        step_bipyramid_648_masked(&wake, 0u, &wc, &wb);
    }
    int w1_woke = w1_initially_off && (((wake.wall_mask >> 1u) & 1u) == 1u);
    int64_t wake_charge = compute_total_charge(wake.buf);

    /* Caso saturado (> 63) */
    Bipyramid648State sat;
    alloc_bip_state(&sat);
    sat.buf[OFF(0u, ROW_F6, 2u)] = 40u; sat.buf[OFF(1u, ROW_F6, 2u)] = 30u;
    sat.buf[OFF(0u, ROW_F6, 5u)] = 40u; sat.buf[OFF(1u, ROW_F6, 5u)] = 30u;
    sat.buf[OFF(0u, ROW_F6, 3u)] = 40u; sat.buf[OFF(1u, ROW_F6, 3u)] = 30u;
    sync_bip_masks(&sat);
    sat.initial_charge = compute_total_charge(sat.buf);
    uint32_t sat_cr = 0u, sat_bn = 0u;
    step_bipyramid_648_masked(&sat, 0u, &sat_cr, &sat_bn);
    int64_t sat_delta = compute_total_charge(sat.buf) - sat.initial_charge;

    /* CN1 */
    Bipyramid648State cn1;
    alloc_bip_state(&cn1);
    inject_pole_1_to_3(&cn1, 0u, 12u);
    uint32_t cn1_cr = 0u, cn1_bn = 0u;
    step_bipyramid_648_masked(&cn1, 1u, &cn1_cr, &cn1_bn);
    int64_t cn1_delta = compute_total_charge(cn1.buf) - cn1.initial_charge;

    /* CN2 y CN3 */
    uint32_t cn2_8x9 = max_binary_conv_col(8u, 9u);
    uint32_t cn2_3x3 = max_binary_conv_col(3u, 3u);
    uint32_t c20 = 0u, c21 = 0u, c20_419 = 0u, c21_419 = 0u;
    for (uint32_t t = 1u; t <= 420u; t++) {
        c20 = (c20 + 1u) % 20u;
        c21 = (c21 + 1u) % 21u;
        if (t == 419u) { c20_419 = c20; c21_419 = c21; }
    }

    int all_pass = (max_delta == 0 && max_cell_obs <= (uint32_t)BIP_CELL_MAX_CAP && st_masked.total_crossings > 0ULL &&
                    parity_ok && w1_woke && wake_charge == 9 &&
                    sat_cr == 0u && sat_bn == 3u && sat_delta == 0 &&
                    cn1_delta != 0 && cn2_8x9 == 1u && cn2_3x3 >= 2u &&
                    c20_419 == 19u && c21_419 == 20u && c20 == 0u && c21 == 0u);

    printf("[648B C99] csv=%s initial=%lld final=%lld maxDelta=%lld maxCell=%u/63 crossings=%llu sat=(cr=%u,bn=%u,d=%lld) CN1=%lld CN2=(%u,%u) CN3=(%u,%u)->(%u,%u) F1_diffs=%u F3_wake=%d PASS=%d\n",
           csv_out, (long long)st_masked.initial_charge, (long long)compute_total_charge(st_masked.buf),
           (long long)max_delta, max_cell_obs, (unsigned long long)st_masked.total_crossings,
           sat_cr, sat_bn, (long long)sat_delta, (long long)cn1_delta,
           cn2_8x9, cn2_3x3, c20_419, c21_419, c20, c21, parity_diffs, w1_woke, all_pass);

    if (write_bench) {
        enum { RUNS = 15, BENCH_TICKS = 4032 };
        double branch_ns[RUNS], masked_ns[RUNS], base_ns[RUNS];
        uint64_t sink_b = 0ULL, sink_m = 0ULL;
        int64_t sink_d = 0;

        double f_buf[BIP_TOTAL_BYTES];
        double f_delta[BIP_TOTAL_BYTES];
        for (int r = 0; r < RUNS; r++) {
            Bipyramid648State b1, b2;
            alloc_bip_state(&b1);
            alloc_bip_state(&b2);
            inject_pole_1_to_3(&b1, 0u, 17u);
            inject_pole_1_to_3(&b1, 2u, 31u);
            inject_pole_1_to_3(&b1, 4u, 2u);

            inject_pole_1_to_3(&b2, 0u, 17u);
            inject_pole_1_to_3(&b2, 2u, 31u);
            inject_pole_1_to_3(&b2, 4u, 2u);

            uint32_t dc = 0u, db = 0u;
            uint64_t t0 = now_ns();
            for (int t = 0; t < BENCH_TICKS; t++) {
                step_bipyramid_648_branchless(&b1, 0u, &dc, &db);
            }
            uint64_t t1 = now_ns();
            branch_ns[r] = (double)(t1 - t0) / (double)BENCH_TICKS;
            sink_b += (uint64_t)compute_total_charge(b1.buf) + b1.total_crossings;

            uint64_t m0 = now_ns();
            for (int t = 0; t < BENCH_TICKS; t++) {
                step_bipyramid_648_masked(&b2, 0u, &dc, &db);
            }
            uint64_t m1 = now_ns();
            masked_ns[r] = (double)(m1 - m0) / (double)BENCH_TICKS;
            sink_m += (uint64_t)compute_total_charge(b2.buf) + b2.total_crossings;

            free_bip_state(&b1);
            free_bip_state(&b2);

            memset(f_buf, 0, sizeof(f_buf));
            f_buf[OFF(0u, ROW_F1, 2u)] = 6.0; f_buf[OFF(0u, ROW_F1, 5u)] = 6.0; f_buf[OFF(0u, ROW_F1, 3u)] = 5.0;
            f_buf[OFF(2u, ROW_F1, 2u)] = 11.0; f_buf[OFF(2u, ROW_F1, 5u)] = 10.0; f_buf[OFF(2u, ROW_F1, 3u)] = 10.0;
            f_buf[OFF(4u, ROW_F1, 2u)] = 1.0; f_buf[OFF(4u, ROW_F1, 5u)] = 1.0;
            uint64_t b0 = now_ns();
            for (int t = 0; t < BENCH_TICKS; t++) {
                sink_d += step_baseline_648_double(f_buf, f_delta, (uint32_t)t);
            }
            uint64_t d1 = now_ns();
            base_ns[r] = (double)(d1 - b0) / (double)BENCH_TICKS;
        }
        qsort(branch_ns, RUNS, sizeof(double), cmp_double);
        qsort(masked_ns, RUNS, sizeof(double), cmp_double);
        qsort(base_ns, RUNS, sizeof(double), cmp_double);

        double med_branch = branch_ns[RUNS / 2];
        double med_masked = masked_ns[RUNS / 2];
        double med_base   = base_ns[RUNS / 2];
        double sp_masked_vs_base = med_base / (med_masked > 0.0 ? med_masked : 1.0);
        double sp_branch_vs_base = med_base / (med_branch > 0.0 ? med_branch : 1.0);
        double sp_masked_vs_branch = med_branch / (med_masked > 0.0 ? med_masked : 1.0);

        printf("[648B BENCH 15-RUNS] Masked_med=%.2f ns/paso (min=%.2f, max=%.2f) | Branchless_med=%.2f ns/paso | Baseline648_double_med=%.2f ns/paso | Masked_vs_Base=%.2fx | Masked_vs_Branch=%.2fx | sinks=(%llu,%llu,%lld)\n",
               med_masked, masked_ns[0], masked_ns[RUNS - 1],
               med_branch, med_base, sp_masked_vs_base, sp_masked_vs_branch,
               (unsigned long long)sink_m, (unsigned long long)sink_b, (long long)sink_d);

        FILE *fb = fopen("benchmark_bipiramidal_648b_local.csv", "w");
        if (fb) {
            fprintf(fb, "modulo,mediana_ns_paso,min_ns_paso,max_ns_paso,razon_speedup_vs_base,sink\n");
            fprintf(fb, "Bipyramid648_masked,%.3f,%.3f,%.3f,%.3f,%llu\n",
                    med_masked, masked_ns[0], masked_ns[RUNS - 1], sp_masked_vs_base, (unsigned long long)sink_m);
            fprintf(fb, "Bipyramid648_branchless,%.3f,%.3f,%.3f,%.3f,%llu\n",
                    med_branch, branch_ns[0], branch_ns[RUNS - 1], sp_branch_vs_base, (unsigned long long)sink_b);
            fprintf(fb, "BaselineStruct_648B_double,%.3f,%.3f,%.3f,1.000,%lld\n",
                    med_base, base_ns[0], base_ns[RUNS - 1], (long long)sink_d);
            fclose(fb);
        }
    }

    free_bip_state(&wake);
    free_bip_state(&sat);
    free_bip_state(&cn1);
    free_bip_state(&st_branch);
    free_bip_state(&st_masked);
    return all_pass ? 0 : 2;
}
