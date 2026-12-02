#include "sprite_layers.h"
#include <stdexcept>
namespace ak {
static SDL_BlendMode eraseMode(){
    return SDL_ComposeCustomBlendMode(SDL_BLENDFACTOR_ZERO,SDL_BLENDFACTOR_ONE_MINUS_SRC_ALPHA,SDL_BLENDOPERATION_ADD,
        SDL_BLENDFACTOR_ZERO,SDL_BLENDFACTOR_ONE_MINUS_SRC_ALPHA,SDL_BLENDOPERATION_ADD);
}
SpriteLayers::SpriteLayers(SDL_Renderer*r,int w,int h):renderer(r){
    auto premultiplied=SDL_ComposeCustomBlendMode(SDL_BLENDFACTOR_ONE,SDL_BLENDFACTOR_ONE_MINUS_SRC_ALPHA,SDL_BLENDOPERATION_ADD,
        SDL_BLENDFACTOR_ONE,SDL_BLENDFACTOR_ONE_MINUS_SRC_ALPHA,SDL_BLENDOPERATION_ADD);
    for(auto& layer:layers){
        layer=SDL_CreateTexture(r,SDL_PIXELFORMAT_ARGB8888,SDL_TEXTUREACCESS_TARGET,w,h);
        if(!layer||SDL_SetTextureBlendMode(layer,premultiplied)!=0){
            for(auto*t:layers)SDL_DestroyTexture(t);
            throw std::runtime_error("Renderer cannot composite sprite priority layers");
        }
    }
}
SpriteLayers::~SpriteLayers(){for(auto*t:layers)SDL_DestroyTexture(t);}
void SpriteLayers::begin(){
    destination=SDL_GetRenderTarget(renderer);
    for(auto*t:layers){SDL_SetRenderTarget(renderer,t);SDL_SetRenderDrawColor(renderer,0,0,0,0);SDL_RenderClear(renderer);}
}
void SpriteLayers::draw(int priority,const std::function<void(SDL_BlendMode)>& drawSprite){
    SDL_SetRenderTarget(renderer,layers[1-priority]);drawSprite(eraseMode());
    SDL_SetRenderTarget(renderer,layers[priority]);drawSprite(SDL_BLENDMODE_BLEND);
}
void SpriteLayers::finish(){SDL_SetRenderTarget(renderer,destination);}
void SpriteLayers::present(int priority){SDL_RenderCopy(renderer,layers[priority],nullptr,nullptr);}
}
