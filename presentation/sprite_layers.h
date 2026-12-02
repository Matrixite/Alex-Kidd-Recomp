#pragma once
#include <SDL.h>
#include <functional>
namespace ak {
// Resolve SAT ownership before compositing either priority against map planes.
class SpriteLayers {
    SDL_Renderer* renderer;
    SDL_Texture *layers[2]={},*destination=nullptr;
public:
    SpriteLayers(SDL_Renderer*,int width,int height);
    ~SpriteLayers();
    void begin();
    void draw(int priority,const std::function<void(SDL_BlendMode)>&);
    void finish();
    void present(int priority);
};
}
