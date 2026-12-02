#include "object_tiles.h"
#include <cassert>
int main(){
    std::array<uint8_t,65536> vram{};
    ak::ObjectTile chest{{},2,2};for(int i=0;i<32;i++)chest.pixels[i]=uint8_t(i*7+1);
    ak::ObjectTileBindings bindings{{ak::objectTileKey(0x6301),chest}};
    std::copy(chest.pixels.begin(),chest.pixels.end(),vram.begin()+0x301*32);
    ak::ObjectTileIndex index;index.update(bindings,vram.data());
    assert(index.find(0x6301));assert(index.find(0xfb01)); // flips and priority do not change identity
    assert(!index.find(0x4301)); // an unrelated palette must not become a red chest
    vram[0x301*32+17]^=1;index.update(bindings,vram.data());
    assert(!index.find(0x6301)); // partial matches are unsafe
    std::fill(vram.begin(),vram.end(),0);index.update(bindings,vram.data());
    assert(!index.find(0x6301)); // deleted chest must remain deleted
    std::copy(chest.pixels.begin(),chest.pixels.end(),vram.begin()+0x281*32);
    bindings={{ak::objectTileKey(0x6281),chest}};index.update(bindings,vram.data());
    assert(index.find(0x6281));assert(!index.find(0x6301)); // round4 relocated bank
}
