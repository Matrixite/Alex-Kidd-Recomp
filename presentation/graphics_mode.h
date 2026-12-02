#pragma once
#include <SDL.h>
#include <string_view>
#include <unordered_set>
namespace ak {
// Use the raw ROM scene, not the renderer's classification: attract demos and
// Game Over can reuse gameplay art while remaining non-interactive screens.
inline bool graphicsSwitchAllowed(unsigned scene){return scene==0x88||scene==0x94;}
class GraphicsMode {
    bool useHD;
    std::unordered_set<SDL_JoystickID> held;
public:
    explicit GraphicsMode(const char* initial):useHD(!initial||std::string_view(initial)!="original"){}
    bool hd()const{return useHD;}
    bool handle(const SDL_Event& event,bool gameplay){
        if((event.type==SDL_KEYDOWN||event.type==SDL_KEYUP)&&event.key.keysym.sym==SDLK_F10){
            if(event.key.keysym.mod&(KMOD_CTRL|KMOD_ALT|KMOD_GUI|KMOD_SHIFT))return false;
            if(gameplay&&event.type==SDL_KEYDOWN&&!event.key.repeat)useHD=!useHD;
            return true;
        }
        if((event.type==SDL_CONTROLLERBUTTONDOWN||event.type==SDL_CONTROLLERBUTTONUP)&&
           event.cbutton.button==SDL_CONTROLLER_BUTTON_LEFTSTICK){
            if(event.type==SDL_CONTROLLERBUTTONDOWN){
                // Track presses/releases even outside gameplay, so a held
                // button cannot turn into a new press at the scene boundary.
                if(held.insert(event.cbutton.which).second&&gameplay)useHD=!useHD;
            }else held.erase(event.cbutton.which);
            return true;
        }
        if(event.type==SDL_CONTROLLERDEVICEREMOVED)held.erase(event.cdevice.which);
        if(event.type==SDL_WINDOWEVENT&&event.window.event==SDL_WINDOWEVENT_FOCUS_LOST)held.clear();
        return false;
    }
};
}
