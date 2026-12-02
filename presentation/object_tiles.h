#pragma once
#include <algorithm>
#include <array>
#include <cstdint>
#include <unordered_map>
namespace ak {
struct ObjectTile {std::array<uint8_t,32> pixels;int x,y;};
using ObjectTileBindings=std::unordered_map<unsigned,ObjectTile>;
inline unsigned objectTileKey(unsigned attr){return (attr&2047)+((attr>>13)&3)*2048;}
class ObjectTileIndex {
    std::array<const ObjectTile*,8192> resolved{};
public:
    void update(const ObjectTileBindings& bindings,const uint8_t* vram){
        resolved.fill(nullptr);
        for(const auto& entry:bindings){
            const auto key=entry.first;
            if(key<resolved.size()&&std::equal(entry.second.pixels.begin(),entry.second.pixels.end(),vram+(key%2048)*32))
                resolved[key]=&entry.second;
        }
    }
    const ObjectTile* find(unsigned attr)const{return resolved[objectTileKey(attr)];}
};
}
