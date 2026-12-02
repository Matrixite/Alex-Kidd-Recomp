#include "sprite_layers.h"
#include <SDL.h>
#include <cassert>
int main(int,char**){
    assert(SDL_Init(SDL_INIT_VIDEO)==0);
    auto*w=SDL_CreateWindow("Sprite priority test",0,0,8,8,SDL_WINDOW_HIDDEN);
    auto*r=SDL_CreateRenderer(w,-1,SDL_RENDERER_TARGETTEXTURE);
    assert(r);
    auto*base=SDL_CreateTexture(r,SDL_PIXELFORMAT_ARGB8888,SDL_TEXTUREACCESS_TARGET,8,8);
    auto*sprite=SDL_CreateTexture(r,SDL_PIXELFORMAT_ARGB8888,SDL_TEXTUREACCESS_STATIC,1,1);
    uint32_t white=0xffffffff;SDL_UpdateTexture(sprite,nullptr,&white,4);
    SDL_SetRenderTarget(r,base);
    {
        ak::SpriteLayers layers(r,8,8);layers.begin();
        auto draw=[&](int x,int width,int red,int green,SDL_BlendMode blend){
            SDL_SetTextureColorMod(sprite,red,green,0);SDL_SetTextureBlendMode(sprite,blend);
            SDL_Rect dst{x,0,width,8};SDL_RenderCopy(r,sprite,nullptr,&dst);
        };
        layers.draw(1,[&](SDL_BlendMode b){draw(0,8,0,255,b);}); // later SAT: high
        layers.draw(0,[&](SDL_BlendMode b){draw(0,4,255,0,b);}); // earlier SAT: low
        layers.finish();
        SDL_SetRenderDrawColor(r,0,0,0,255);SDL_RenderClear(r);layers.present(0);
        SDL_SetRenderDrawColor(r,0,0,255,255);SDL_Rect plane{2,0,4,8};SDL_RenderFillRect(r,&plane);
        layers.present(1);
        uint32_t p[64];assert(SDL_RenderReadPixels(r,nullptr,SDL_PIXELFORMAT_ARGB8888,p,32)==0);
        assert(p[0]==0xffff0000); // front low sprite defeats rear high sprite
        assert(p[2]==0xff0000ff); // high plane defeats that front low sprite
        assert(p[4]==0xff00ff00); // unoccluded rear high sprite defeats high plane
    }
    SDL_DestroyTexture(sprite);SDL_SetRenderTarget(r,nullptr);SDL_DestroyTexture(base);
    SDL_DestroyRenderer(r);SDL_DestroyWindow(w);SDL_Quit();return 0;
}
