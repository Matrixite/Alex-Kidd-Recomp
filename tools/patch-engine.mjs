import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const project=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const bus=path.join(project,'vendor/genesis/runner/video/genesis_bus.c');
let text=await fs.readFile(bus,'utf8');
const old='a >= 0xFF0000u';
const replacement='a >= 0xE00000u';
const count=text.split(old).length-1;
if(count===4){
  text=text.replaceAll(old,replacement);
  await fs.writeFile(bus,text);
  console.log('Applied work-RAM mirror correction to four bus access paths.');
}else if(count!==0||text.split(replacement).length-1!==4){
  throw Error('Unexpected pinned bus source: RAM mirror patch requires review');
}

// Keep hardware clocks and region reporting consistent for this PAL release.
async function replace(relative, before, after, expected=1){
  const filename=path.join(project,'vendor/genesis/runner',relative);
  let source=await fs.readFile(filename,'utf8');
  if(source.includes(after)) return;
  const n=source.split(before).length-1;
  if(n===expected) await fs.writeFile(filename,source.replaceAll(before,after));
  else if(n!==0||!source.includes(after)) throw Error(`Pinned patch mismatch: ${relative}: ${before}`);
}
await replace('include/genesis_clocks.h','#endif /* GENESIS_CLOCKS_H */',`#ifndef GENESIS_REGION_PAL
#define GENESIS_REGION_PAL 0
#endif
#if GENESIS_REGION_PAL
#define GENESIS_MASTER_CLOCK 53203424u
#define GENESIS_LINES_PER_FRAME 313u
#define GENESIS_VERSION 0xC0
#else
#define GENESIS_MASTER_CLOCK GENESIS_MASTER_CLOCK_NTSC
#define GENESIS_LINES_PER_FRAME 262u
#define GENESIS_VERSION 0x80
#endif
#define GENESIS_MASTER_PER_FRAME (GENESIS_LINES_PER_FRAME * 3420u)
#define GENESIS_FPS ((double)GENESIS_MASTER_CLOCK / GENESIS_MASTER_PER_FRAME)
#define GENESIS_PSG_SAMPLE_RATE (GENESIS_MASTER_CLOCK / 240u)
#define GENESIS_M68K_PER_FRAME (GENESIS_LINES_PER_FRAME * 488u)
#endif /* GENESIS_CLOCKS_H */`);
for(const file of ['video/genesis_bus.c','video/genesis_vdp.c','video/genesis_machine.c','glue.c','sim_step.c','audio/ym2612_ymfm.cpp']){
  const marker='/* AK_REGION_CLOCKS */';
  const filename=path.join(project,'vendor/genesis/runner',file);
  const source=await fs.readFile(filename,'utf8');
  const include=`#include "${file.includes('/')?'../include':'include'}/genesis_clocks.h"`;
  if(!source.includes(marker)) await fs.writeFile(filename,`${marker}\n${include}\n${source}`);
  else if(source.includes(`${marker}\n#include "genesis_clocks.h"`))
    await fs.writeFile(filename,source.replace(`${marker}\n#include "genesis_clocks.h"`,`${marker}\n${include}`));
}
await replace('video/genesis_bus.c','(262ull * 3420ull)','((uint64_t)GENESIS_MASTER_PER_FRAME)');
await replace('video/genesis_bus.c','b->version = 0x80;','b->version = GENESIS_VERSION;');
await replace('video/genesis_machine.c','#define LINES_TOTAL     262','#define LINES_TOTAL     GENESIS_LINES_PER_FRAME');
await replace('video/genesis_vdp.c','if (v->dma_active)       s |= 0x0002;','if (v->dma_active)       s |= 0x0002;\n    s |= GENESIS_REGION_PAL ? 1 : 0;',2);
await replace('glue.c','127856u','GENESIS_M68K_PER_FRAME',3);
// The PAL raster/pacer must drain a PAL-length audio block. The pinned runner
// still used a fixed NTSC span here, starving playback by roughly 16 percent.
await replace('sim_step.c',
  '#define GENESIS_SIM_WALL_FRAME_MASTER_CYCLES 895780u',
  '#define GENESIS_SIM_WALL_FRAME_MASTER_CYCLES GENESIS_MASTER_PER_FRAME');
await replace('main.c','(60000.0 / 1001.0);  /* NTSC */','GENESIS_FPS; /* hardware region cadence */');
await replace('main.c','audio_init(GENESIS_PSG_SAMPLE_RATE_NTSC)','audio_init(GENESIS_PSG_SAMPLE_RATE)');
await replace('audio/sn76489.c','(GENESIS_MASTER_CLOCK_NTSC / PSG_SAMPLE_DIVISOR_MASTER)','(GENESIS_MASTER_CLOCK / PSG_SAMPLE_DIVISOR_MASTER)');
await replace('audio/ym2612_ymfm.cpp','constexpr uint32_t YM_CLOCK = 7670453u;','constexpr uint32_t YM_CLOCK = GENESIS_MASTER_CLOCK / 7u;');
await replace('main.c','#include "game_spec.h"',`#include "game_spec.h"
#ifdef AK_PRESENTATION
#include "hd_renderer.h"
#endif`);
await replace('main.c','        SDL_RenderCopy(renderer, frame_texture, &src, NULL);',`#ifdef AK_PRESENTATION
        if (!ak_present(renderer))
#endif
        SDL_RenderCopy(renderer, frame_texture, &src, NULL);`);
await replace('main.c','    SDL_DestroyRenderer(renderer);',`#ifdef AK_PRESENTATION
    ak_present_shutdown();
#endif
    SDL_DestroyRenderer(renderer);`);
await replace('../external/m68k-recomp-core/profiles/genesis/code_generator.c',
`    case MN_RTS:
        /* A stack skip`,
`    case MN_RTS:
        /* A net push at RTS is a guest continuation (e.g. PEA epilogue).
         * Consume its actual stack slot and dispatch it before returning to
         * the native caller, whose ordinary return slot remains untouched. */
        fprintf(f, "  { int _continuation_delta = %s + g_split_sp_popped;\\n",
                *has_sp_adjust ? "_sp_popped" : "0");
        fprintf(f, "    if (_continuation_delta <= -4) {\\n");
        fprintf(f, "      uint32_t _continuation_pc = m68k_read32(g_cpu.A[7]);\\n");
        fprintf(f, "      g_cpu.A[7] += 4;\\n");
        fprintf(f, "      g_split_sp_popped = _continuation_delta + 4;\\n");
        if (*has_sp_adjust) fprintf(f, "      _sp_popped = 0;\\n");
        emit_cycle_accounting(f, "      ", estimate_cycles(instr));
        fprintf(f, "      recomp_tail_call(_continuation_pc); return;\\n");
        fprintf(f, "    }\\n  }\\n");
        /* A stack skip`);
for(const file of ['main.c','audio.c','video/genesis_bus.c']){
  const filename=path.join(project,'vendor/genesis/runner',file);
  const source=await fs.readFile(filename,'utf8');
  const header='#ifdef AK_PRESENTATION\n#include "sound_bridge.h"\n#endif\n';
  if(!source.includes(header))await fs.writeFile(filename,header+source);
}
await replace('video/genesis_bus.c',
  '    if (addr < 0x4000u) return b->z80_ram[addr & 0x1FFFu];',
  `#ifdef AK_PRESENTATION
    /* ROM driver $1028 reads the command selected by its priority arbiter. */
    if (addr == 0x1D03u) ak_audio_command(b->z80_ram[addr]);
#endif
    if (addr < 0x4000u) return b->z80_ram[addr & 0x1FFFu];`);
await replace('video/genesis_bus.c',
  '        if (o == 1 && b->z80_reset_off == 0) b->z80_reset_pending = 1;',
  `        if (o == 1 && b->z80_reset_off == 0) {
            b->z80_reset_pending = 1;
#ifdef AK_PRESENTATION
            /* ROM $1BBC/$1C4A distinguish SMPS upload from Janken DAC. */
            ak_audio_command(g_ram[0xFE19] == 1 ? 0x101 : 0x100);
#endif
        }`);
await replace('audio.c','    MIX_INTO(psg_frames);',`    MIX_INTO(psg_frames);
#ifdef AK_PRESENTATION
    ak_audio_mix(s_out, psg_frames, GENESIS_PSG_SAMPLE_RATE);
#endif`);
// Migrate existing workspaces; fresh pinned sources take the normal patch.
if((await fs.readFile(path.join(project,'vendor/genesis/runner/main.c'),'utf8')).includes('              || ak_audio_enabled()'))
  await replace('main.c','              || ak_audio_enabled()','              || ak_audio_updates_required()');
await replace('main.c','          if (!turbo || audio_wav_active())',`          if (!turbo || audio_wav_active()
#ifdef AK_PRESENTATION
              || ak_audio_updates_required()
#endif
          )`);
await replace('main.c','    ak_present_shutdown();','    ak_present_shutdown();\n    ak_audio_shutdown();');
await replace('audio.c','#include "audio.h"','#include "audio.h"\n#include "include/genesis_clocks.h"');
await replace('audio.c','wav_write_header(s_wav_file, 223721,','wav_write_header(s_wav_file, GENESIS_PSG_SAMPLE_RATE,',2);

// Opt-in delivery evidence includes concealed/repeated samples, which the
// upstream underrun counter does not count while stretch concealment is on.
// Consecutive first-HD-stage uploads consumed up to 130 ms of cushion.
// Keep 180 ms headroom (including a callback block and scheduling margin);
// the existing 200 ms startup pre-roll and drift limit remain unchanged.
await replace('audio.c','    cfg.preroll_ms     = 200.0;',`    cfg.preroll_ms     = 200.0;
    cfg.target_ms      = 180.0;
    cfg.ring_ms        = 300.0;`);
await replace('audio.c',`void audio_close(void)
{
    if (s_dev != 0) {`, `void audio_close(void)
{
    if (s_dev != 0) {
        SDL_PauseAudioDevice(s_dev, 1);
        const char *dump = getenv("AK_AUDIO_DELIVERY_DUMP");
        if (dump && *dump && audio_delivery_dump(dump) != 0)
            fprintf(stderr, "[audio] Cannot write delivery evidence: %s\\n", dump);`);
await replace('audio.c',`    fprintf(f, "# audio delivery rings`, `    rab_stats bridge_stats;
    if (s_dev) SDL_LockAudioDevice(s_dev);
    rab_get_stats(&s_bridge, &bridge_stats);
    if (s_dev) SDL_UnlockAudioDevice(s_dev);
    fprintf(f, "# bridge: pushed=%llu pulled=%llu concealed=%llu conceal_events=%llu overflow=%llu\\n",
            (unsigned long long)bridge_stats.pushed_frames,
            (unsigned long long)bridge_stats.pulled_frames,
            (unsigned long long)bridge_stats.stretch_frames,
            (unsigned long long)bridge_stats.stretch_events,
            (unsigned long long)bridge_stats.overflow_drops);
    fprintf(f, "# audio delivery rings`);

// Presentation-level test input travels through the same SDL queue as hardware.
await replace('main.c',`            do {
                gamepad_handle_event(&ev);`,`            do {
#ifdef AK_PRESENTATION
                if (ak_graphics_handle_event(&ev, 0)) continue;
#endif
                gamepad_handle_event(&ev);`);
await replace('main.c',`        if (SDL_WaitEventTimeout(&ev, 16)) {
            gamepad_handle_event(&ev);`,`        if (SDL_WaitEventTimeout(&ev, 16)) {
#ifdef AK_PRESENTATION
            if (ak_graphics_handle_event(&ev, 0)) continue;
#endif
            gamepad_handle_event(&ev);`);
await replace('main.c',`            while (SDL_PollEvent(&pev)) {
                gamepad_handle_event(&pev);`,`            while (SDL_PollEvent(&pev)) {
#ifdef AK_PRESENTATION
                if (ak_graphics_handle_event(&pev, 0)) continue;
#endif
                gamepad_handle_event(&pev);`);
await replace('main.c','        SDL_RenderCopy(renderer, game, &src, NULL);',`#ifdef AK_PRESENTATION
        if (!ak_present(renderer))
#endif
        SDL_RenderCopy(renderer, game, &src, NULL);`);
await replace('main.c',`        while (SDL_PollEvent(&ev)) {
            gamepad_handle_event(&ev);`,`        while (SDL_PollEvent(&ev)) {
#ifdef AK_PRESENTATION
            int graphics_gameplay = !overlay_request;
#if RECOMP_LAUNCHER
            graphics_gameplay = graphics_gameplay && !recomp_runtime_ui_is_open(s_runtime_ui.ui);
#endif
            if (ak_graphics_handle_event(&ev, graphics_gameplay)) continue;
#endif
            gamepad_handle_event(&ev);`);
await replace('input_script.c','#include "input_script.h"','#include "input_script.h"\n#ifdef AK_PRESENTATION\n#include <SDL.h>\n#endif');
await replace('input_script.c','    OP_SCREENSHOT,','    OP_SCREENSHOT,\n#ifdef AK_PRESENTATION\n    OP_HOST_KEY, OP_HOST_PAD,\n#endif');
await replace('input_script.c','    } else if (!_stricmp(tok, "SCREENSHOT")) {',`#ifdef AK_PRESENTATION
    } else if (!_stricmp(tok, "HOST_KEY") && n >= 2) {
        o->op = OP_HOST_KEY; o->arg32 = SDL_GetKeyFromName(a1);
        if (o->arg32 == SDLK_UNKNOWN) goto bad;
    } else if (!_stricmp(tok, "HOST_PAD") && n >= 2) {
        o->op = OP_HOST_PAD; o->arg32 = SDL_GameControllerGetButtonFromString(a1);
        if ((int)o->arg32 == SDL_CONTROLLER_BUTTON_INVALID) goto bad;
#endif
    } else if (!_stricmp(tok, "SCREENSHOT")) {`);
await replace('input_script.c','            case OP_SCREENSHOT:',`#ifdef AK_PRESENTATION
            case OP_HOST_KEY:
            case OP_HOST_PAD: {
                SDL_Event event = {0};
                if (o->op == OP_HOST_KEY) {
                    event.type = SDL_KEYDOWN; event.key.keysym.sym = o->arg32;
                    event.key.state = SDL_PRESSED; SDL_PushEvent(&event);
                    event.type = SDL_KEYUP; event.key.state = SDL_RELEASED;
                } else {
                    event.type = SDL_CONTROLLERBUTTONDOWN; event.cbutton.which = -1;
                    event.cbutton.button = (Uint8)o->arg32;
                    event.cbutton.state = SDL_PRESSED; SDL_PushEvent(&event);
                    event.type = SDL_CONTROLLERBUTTONUP; event.cbutton.state = SDL_RELEASED;
                }
                SDL_PushEvent(&event); s_pc++; break;
            }
#endif
            case OP_SCREENSHOT:`);
const oldCapture='#ifdef AK_PRESENTATION\n        ak_present_capture_output(renderer);\n#endif';
const musicCapture='#ifdef AK_PRESENTATION\n        ak_present_overlay(renderer);\n        ak_present_capture_output(renderer);\n#endif';
if((await fs.readFile(path.join(project,'vendor/genesis/runner/main.c'),'utf8')).includes(oldCapture))
  await replace('main.c',oldCapture,musicCapture);
await replace('main.c','        SDL_RenderCopy(renderer, frame_texture, &src, NULL);',`        SDL_RenderCopy(renderer, frame_texture, &src, NULL);
#ifdef AK_PRESENTATION
        ak_present_overlay(renderer);
        ak_present_capture_output(renderer);
#endif`);

// Persist explicit window resolutions alongside the runner's existing video
// settings. A runtime-menu scale choice clears the explicit size again.
await replace('app_config.h','    int fullscreen;', '    int window_width, window_height; /* zero uses window_scale */\n    int fullscreen;');
await replace('app_config.c','    g_app_config.fullscreen       = 0;', '    g_app_config.window_width = g_app_config.window_height = 0;\n    g_app_config.fullscreen       = 0;');
await replace('app_config.c','            else if (!strcmp(key, "fullscreen")) {', `            else if (!strcmp(key, "window_width")) g_app_config.window_width = atoi(val);
            else if (!strcmp(key, "window_height")) g_app_config.window_height = atoi(val);
            else if (!strcmp(key, "fullscreen")) {`);
if(!(await fs.readFile(path.join(project,'vendor/genesis/runner/app_config.c'),'utf8')).includes('fprintf(f, "window_width = %d\\nwindow_height = %d\\n",'))
await replace('app_config.c','    fprintf(f, "window_scale = %d\\n",     g_app_config.window_scale);', `    fprintf(f, "window_scale = %d\\n",     g_app_config.window_scale);
    fprintf(f, "window_width = %d\\nwindow_height = %d\\n", g_app_config.window_width, g_app_config.window_height);`);
await replace('main.c','        g_app_config.window_scale = v;', '        g_app_config.window_scale = v;\n        g_app_config.window_width = g_app_config.window_height = 0;');
await replace('main.c','    /* Scripted launcher tests must stay hidden after the handoff to gameplay. */', `#ifdef AK_PRESENTATION
    ak_graphics_window_size(&win_w, &win_h);
#endif
    /* Scripted launcher tests must stay hidden after the handoff to gameplay. */`);
await replace('main.c','        update_render_logical_size(renderer);\n        SDL_RenderClear(renderer);', `#ifdef AK_PRESENTATION
        s_frame_texture_filtered = ak_graphics_settings_update(renderer, texture);
#endif
        update_render_logical_size(renderer);
        SDL_RenderClear(renderer);`);

// Alex Kidd's HD map extension is separate from the runner's game-specific
// widescreen hooks. It changes presentation only, never the guest viewport.
await replace('app_config.h','    int window_width, window_height;', '    int adaptive_widescreen;\n    int window_width, window_height;');
await replace('app_config.c','    g_app_config.window_width = g_app_config.window_height = 0;', '    g_app_config.adaptive_widescreen = 1;\n    g_app_config.window_width = g_app_config.window_height = 0;');
await replace('app_config.c','            else if (!strcmp(key, "window_width"))', '            else if (!strcmp(key, "adaptive_widescreen")) g_app_config.adaptive_widescreen = atoi(val) != 0;\n            else if (!strcmp(key, "window_width"))');
await replace('app_config.c','    fprintf(f, "window_width = %d\\nwindow_height = %d\\n",', '    fprintf(f, "adaptive_widescreen = %d\\n", g_app_config.adaptive_widescreen);\n    fprintf(f, "window_width = %d\\nwindow_height = %d\\n",');

// Include the frozen modal in the existing optional output-capture facility.
await replace('main.c','        SDL_RenderCopy(renderer, panel, NULL, &dst);\n        SDL_RenderPresent(renderer);',`        SDL_RenderCopy(renderer, panel, NULL, &dst);
#ifdef AK_PRESENTATION
        ak_present_capture_output(renderer);
#endif
        SDL_RenderPresent(renderer);`);

// Read-only metadata for the HD browser. Save/load and navigation stay native.
await replace('local_states.h','int  genesis_local_states_selected_slot(void);',`int  genesis_local_states_selected_slot(void);
int genesis_local_states_slot_view(int index, const uint32_t **thumbnail);
const char *genesis_local_states_status(void);`);
await replace('local_states.c','int genesis_local_states_selected_slot(void) { return s_selected + 1; }',`int genesis_local_states_selected_slot(void) { return s_selected + 1; }
int genesis_local_states_slot_view(int index, const uint32_t **thumbnail)
{
    *thumbnail = NULL;
    if (index < 0 || index >= SLOT_COUNT || s_mode != 2) return 0;
    if (s_slot_exists[index] && s_slot_has_thumb[index])
        *thumbnail = s_slot_thumb[index];
    return s_slot_exists[index];
}
const char *genesis_local_states_status(void) { return s_status; }`);
await replace('main.c','        SDL_RenderCopy(renderer, panel, NULL, &dst);',`#ifdef AK_PRESENTATION
        if (!ak_present_save_states(renderer))
#endif
        SDL_RenderCopy(renderer, panel, NULL, &dst);`);
