#include "graphics_mode.h"
#include "hd_renderer.h"
#include "music_mode.h"
#include <cstdlib>
#include <cstdio>
extern "C" { extern unsigned char g_ram[0x10000]; }
namespace {
ak::GraphicsMode& mode(){static ak::GraphicsMode current(std::getenv("AK_VIDEO"));return current;}
}
extern "C" int ak_graphics_hd(){return mode().hd();}
extern "C" int ak_graphics_handle_event(const SDL_Event* event,int host_gameplay){
    if(!event)return 0;
    // All runner event drains already use this presentation hook and its
    // runtime-menu gate. Music handles its own key and shared audio state.
    if(ak_music_handle_event(event,host_gameplay))return 1;
    bool before=mode().hd();int consumed=mode().handle(*event,host_gameplay&&ak::graphicsSwitchAllowed(g_ram[0xc141]));
    if(before!=mode().hd()){
        const char* label=mode().hd()?"HD":"Original";
        fprintf(stderr,"[VIDEO] Graphics switched to %s\n",label);
        if(auto* window=SDL_GetKeyboardFocus())SDL_SetWindowTitle(window,mode().hd()?
            "Alex Kidd - HD graphics (F10 / L3 during gameplay)":"Alex Kidd - Original graphics (F10 / L3 during gameplay)");
    }
    return consumed;
}
