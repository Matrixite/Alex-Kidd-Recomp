#define SDL_MAIN_HANDLED
#include <SDL.h>
#include <cassert>
#include <initializer_list>
#include "music_mode.h"
extern "C" { unsigned char g_ram[0x10000]{}; }
static int remixed=1,changes=0;
extern "C" int ak_audio_enabled(){return remixed;}
extern "C" void ak_audio_set_remixed(int enabled){remixed=enabled;changes++;}
int main(){
    assert(!ak_music_handle_event(nullptr,1));
    SDL_Event e{};e.type=SDL_KEYDOWN;e.key.keysym.sym=SDLK_m;
    for(unsigned scene=0;scene<256;scene++){
        g_ram[0xc141]=scene;remixed=1;changes=0;
        assert(ak_music_handle_event(&e,1));
        assert(changes==int(scene==0x88||scene==0x94));
        assert(remixed==int(scene!=0x88&&scene!=0x94));
    }
    g_ram[0xc141]=0x88;remixed=1;changes=0;
    assert(ak_music_handle_event(&e,0)&&remixed==1&&changes==0); // runtime UI
    e.key.repeat=1;assert(ak_music_handle_event(&e,1)&&changes==0);
    e.key.repeat=0;assert(ak_music_handle_event(&e,1)&&remixed==0&&changes==1);
    e.key.repeat=1;assert(ak_music_handle_event(&e,1)&&remixed==0&&changes==1);
    e.key.repeat=0;e.type=SDL_KEYUP;assert(ak_music_handle_event(&e,1)&&changes==1);
    e.type=SDL_KEYDOWN;remixed=1; // Options may change the shared choice between presses.
    assert(ak_music_handle_event(&e,1)&&remixed==0&&changes==2);
    assert(ak_music_handle_event(&e,1)&&remixed==1&&changes==3);
    for(auto mod:{KMOD_CTRL,KMOD_ALT,KMOD_GUI,KMOD_SHIFT}){
        e.key.keysym.mod=mod;assert(!ak_music_handle_event(&e,1)&&changes==3);
    }
    e.key.keysym.mod=KMOD_NONE;e.key.keysym.sym=SDLK_F10;
    assert(!ak_music_handle_event(&e,1)&&changes==3);
    e={};e.type=SDL_CONTROLLERBUTTONDOWN;e.cbutton.button=SDL_CONTROLLER_BUTTON_LEFTSTICK;
    assert(!ak_music_handle_event(&e,1)&&changes==3);
}
