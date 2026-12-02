#include "game_spec.h"
#include "genesis_runtime.h"
#include "genesis_machine.h"
#include "options_music.h"
#include <stddef.h>
#include <stdlib.h>
#include <string.h>

static void ak_entry(void) { recomp_call_addr(0x0035BEu); }
static void ak_irq(void) { recomp_call_addr(0x0036C6u); }
extern int glue_own_vint_service_latched(GVDP *vdp);
extern int ak_graphics_hd(void);
static int ak_instruction(uint32_t pc) {
    // The native animation handler normally spends the first Start only on
    // settling the title actors ($7522). In HD, finish that same setup and
    // open the native choices ($6ED0) before returning to the dispatcher.
    // Neither routine confirms a choice; a fresh Start edge is still needed.
    if (pc == 0x6E26u && ak_graphics_hd() &&
        g_ram[0xc141] == 0x84 && (g_ram[0xc145] & 0x80)) {
        recomp_call_addr(0x7522u);
        recomp_call_addr(0x6ED0u);
        return 1;
    }
    // $37AA calls this isolated Sega-logo routine before the normal title
    // setup. Return at its entry, before any logo upload/display/wait. The
    // caller still runs $1922, $37B8 and the complete title initializer.
    // A handled entry hook is an RTS in both generated and interpreted code.
    if (pc == 0x2DD4u) {
        // Original-ROM comparison fixtures replay inputs at fixed frames.
        // Only explicitly scripted verification may retain the ROM intro.
        const char *script = getenv("LNG_SCRIPT");
        const char *intro = getenv("AK_TEST_ROM_INTRO");
        return !(script && !strcmp(script, "1") && intro && !strcmp(intro, "1"));
    }
    // Local ROM/runtime evidence: $606A ANDI #$F8FF,SR follows a long
    // masked options upload. The cooperative scheduler otherwise misses this
    // brief unmasked interval. Deliver only an already-latched V-int; its
    // original handler reads input. No synthetic input or extra frame/IRQ.
    if (pc == 0x606Eu) glue_own_vint_service_latched(&g_machine.vdp);
    if (pc == 0x5E96u) ak_options_music_input();
    return 0;
}
static const char* ak_state_unavailable(void) {
    return "Save states and rewind are unavailable in this development build.";
}

const GameSpec g_game_spec = {
    .display_name = "Alex Kidd in the Enchanted Castle - Remaster development build",
    .short_name = "AlexKidd",
    .expected_rom_crc32 = 0x778A0F00u,
    .expected_rom_size = 0x40000u,
    .tier3_floor_default = 1,
    .state_unavailable_reason = ak_state_unavailable,
    .call_entry_point = ak_entry,
    .call_vblank = ak_irq,
    .call_hblank = ak_irq,
    .instruction_hook = ak_instruction,
};
