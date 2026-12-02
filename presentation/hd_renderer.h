#pragma once
#include <SDL.h>
#include "graphics_settings.h"
#ifdef __cplusplus
extern "C" {
#endif
int ak_present(SDL_Renderer* renderer);
int ak_graphics_hd(void);
int ak_graphics_handle_event(const SDL_Event* event, int host_gameplay);
void ak_present_capture_output(SDL_Renderer* renderer);
void ak_present_overlay(SDL_Renderer* renderer);
int ak_present_save_states(SDL_Renderer* renderer);
void ak_present_shutdown(void);
#ifdef __cplusplus
}
#endif
