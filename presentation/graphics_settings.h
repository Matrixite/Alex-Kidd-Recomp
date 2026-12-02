#pragma once
#include <SDL.h>
#ifdef __cplusplus
extern "C" {
#endif
void ak_graphics_settings_open(void);
void ak_graphics_settings_close(void);
int ak_graphics_settings_opened(void);
void ak_graphics_settings_input(unsigned buttons);
int ak_graphics_settings_row(void);
const char* ak_graphics_settings_value(int row);
const char* ak_graphics_settings_status(void);
int ak_graphics_settings_update(SDL_Renderer*,SDL_Texture*);
void ak_graphics_window_size(int* width,int* height);
#ifdef __cplusplus
}
#endif
