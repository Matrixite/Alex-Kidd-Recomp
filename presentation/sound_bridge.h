#pragma once
#include <stdint.h>
#include <stddef.h>
#ifdef __cplusplus
extern "C" {
#endif
int ak_audio_enabled(void);
int ak_audio_updates_required(void);
void ak_audio_set_remixed(int enabled);
void ak_audio_command(unsigned command);
void ak_audio_mix(int16_t* samples,size_t frames,unsigned rate);
void ak_audio_shutdown(void);
#ifdef __cplusplus
}
#endif
