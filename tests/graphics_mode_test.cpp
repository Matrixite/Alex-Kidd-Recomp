#define SDL_MAIN_HANDLED
#include "graphics_mode.h"
#include <cassert>
int main(){
    ak::GraphicsMode mode(nullptr);assert(mode.hd());
    ak::GraphicsMode original("original");assert(!original.hd());
    SDL_Event event{};event.type=SDL_KEYDOWN;event.key.keysym.sym=SDLK_F10;
    assert(mode.handle(event,true)&&!mode.hd());
    assert(original.handle(event,true)&&original.hd());
    event.key.repeat=1;assert(mode.handle(event,true)&&!mode.hd());
    event.type=SDL_KEYUP;assert(mode.handle(event,true)&&!mode.hd());
    event.type=SDL_KEYDOWN;event.key.repeat=0;event.key.keysym.mod=KMOD_ALT;
    assert(!mode.handle(event,true)&&!mode.hd());
    event.key.keysym.mod=KMOD_NONE;event.key.keysym.sym=SDLK_RETURN;
    assert(!mode.handle(event,true)&&!mode.hd());
    event={};event.type=SDL_CONTROLLERBUTTONDOWN;event.cbutton.which=7;
    event.cbutton.button=SDL_CONTROLLER_BUTTON_LEFTSTICK;
    assert(mode.handle(event,true)&&mode.hd());assert(mode.handle(event,true)&&mode.hd());
    event.type=SDL_CONTROLLERBUTTONUP;assert(mode.handle(event,true)&&mode.hd());
    event.type=SDL_CONTROLLERBUTTONDOWN;assert(mode.handle(event,true)&&!mode.hd());
    event={};event.type=SDL_CONTROLLERDEVICEREMOVED;event.cdevice.which=7;
    assert(!mode.handle(event,true));
    event={};event.type=SDL_CONTROLLERBUTTONDOWN;event.cbutton.which=7;
    event.cbutton.button=SDL_CONTROLLER_BUTTON_LEFTSTICK;
    assert(mode.handle(event,true)&&mode.hd());
    event={};event.type=SDL_WINDOWEVENT;event.window.event=SDL_WINDOWEVENT_FOCUS_LOST;
    assert(!mode.handle(event,true));
    event={};event.type=SDL_CONTROLLERBUTTONDOWN;event.cbutton.which=7;
    event.cbutton.button=SDL_CONTROLLER_BUTTON_LEFTSTICK;
    assert(mode.handle(event,true)&&!mode.hd());
    event.cbutton.button=SDL_CONTROLLER_BUTTON_A;assert(!mode.handle(event,true)&&!mode.hd());
    // Only active stage play and Janken permit switching. Game Over shares
    // artwork with gameplay but is not an active gameplay state.
    for(int scene=0;scene<256;scene++)
        assert(ak::graphicsSwitchAllowed(scene)==(scene==0x88||scene==0x94));
    ak::GraphicsMode gated(nullptr);
    event={};event.type=SDL_KEYDOWN;event.key.keysym.sym=SDLK_F10;
    assert(gated.handle(event,false)&&gated.hd());
    event.key.repeat=1;assert(gated.handle(event,true)&&gated.hd());
    event.type=SDL_KEYUP;assert(gated.handle(event,false)&&gated.hd());
    event.type=SDL_KEYDOWN;event.key.repeat=0;assert(gated.handle(event,true)&&!gated.hd());
    event={};event.type=SDL_CONTROLLERBUTTONDOWN;event.cbutton.which=11;
    event.cbutton.button=SDL_CONTROLLER_BUTTON_LEFTSTICK;
    assert(gated.handle(event,false)&&!gated.hd());
    assert(gated.handle(event,true)&&!gated.hd()); // blocked hold cannot carry into play
    event.type=SDL_CONTROLLERBUTTONUP;assert(gated.handle(event,false)&&!gated.hd());
    event.type=SDL_CONTROLLERBUTTONDOWN;assert(gated.handle(event,true)&&gated.hd());
    event.type=SDL_CONTROLLERBUTTONUP;assert(gated.handle(event,false)&&gated.hd());
    event.type=SDL_CONTROLLERBUTTONDOWN;assert(gated.handle(event,true)&&!gated.hd());
}
