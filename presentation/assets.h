#pragma once
#include <SDL.h>
#include <array>
#include <cstdint>
#include <filesystem>
#include <string>
#include <unordered_map>
#include <vector>
#include "object_tiles.h"
namespace ak {
struct Chunk {std::string file;int plane,priority,x,y,w,h,sx,sy;};
struct Piece {int x,y,size,attr;};
struct SpriteFrame {std::string file;SDL_Rect rect;int pivotX,pivotY;std::vector<Piece> pieces;int drawWidth=0,drawHeight=0,flipTop=0;};
struct Round {int width,height;uint32_t mapSource;std::array<std::vector<uint32_t>,2> tiles;std::vector<Chunk> chunks;ObjectTileBindings objects;};
struct AssetData {std::string title,terrain,janken,objects,story,itemMenu;std::vector<Round> rounds;std::unordered_map<uint32_t,SpriteFrame> frames;std::array<SpriteFrame,6> octopusFrames;};
AssetData compiledAssets();
class AssetStore {
    struct Entry {SDL_Texture* texture;size_t bytes;uint64_t touched;};
    SDL_Renderer* renderer;std::filesystem::path root;
    std::unordered_map<std::string,Entry> textures;
    uint64_t tick=0;size_t bytes=0;
    bool comInitialized=false;
public:
    AssetData data;
    explicit AssetStore(SDL_Renderer*);
    ~AssetStore();
    SDL_Texture* texture(const std::string&);
    void nextFrame(){++tick;}
};
}
