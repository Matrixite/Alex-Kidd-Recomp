#include "music_mode.h"
#include "sound_bridge.h"
extern "C" { extern unsigned char g_ram[0x10000]; }
extern "C" int ak_music_handle_event(const SDL_Event* event,int host_gameplay){
    if(!event||(event->type!=SDL_KEYDOWN&&event->type!=SDL_KEYUP)||event->key.keysym.sym!=SDLK_m)return 0;
    if(event->key.keysym.mod&(KMOD_CTRL|KMOD_ALT|KMOD_GUI|KMOD_SHIFT))return 0;
    // Use the same shared selection as Options and let the mixer crossfade.
    // Raw scenes exclude the attract demo and Game Over's retained stage art.
    const unsigned scene=g_ram[0xc141];
    if(host_gameplay&&(scene==0x88||scene==0x94)&&event->type==SDL_KEYDOWN&&!event->key.repeat)
        ak_audio_set_remixed(!ak_audio_enabled());
    return 1;
}
