#pragma once
#include <cstdint>
#include <vector>
namespace ak {
struct MenuPanel { int x,y,w,h; };
struct MenuLetter { int x,y; char value; };
struct MenuPlane { std::vector<MenuPanel> panels; std::vector<MenuLetter> letters; };
inline uint16_t menuWord(const uint8_t* vram,int address) {
    return uint16_t(vram[address&65535]<<8|vram[(address+1)&65535]);
}
// $654E writes the options alphabet directly as tiles $12..$2B.
// Decode the live planes, including transient NO CREDITS and sound-test text.
// Border identities are from $3B8E2..$3B933; require complete rectangles.
inline MenuPlane optionsPlane(const uint8_t* vram,int base,int stride) {
    MenuPlane result;
    auto at=[&](int x,int y){return menuWord(vram,base+2*(y*stride+x));};
    for(int y=0;y<28;y++)for(int x=0;x<40;x++) {
        int attr=at(x,y),tile=attr&2047;
        if((attr&0x1fff)==0x2b1) {
            int right=x+1,bottom=y+1;
            while(right<40&&(at(right,y)&0x1fff)==0x2b2)++right;
            while(bottom<28&&(at(x,bottom)&0x1fff)==0x2b3)++bottom;
            bool complete=right<40&&bottom<28&&(at(right,y)&0x1fff)==0xab1&&
               (at(x,bottom)&0x1fff)==0x12b1&&(at(right,bottom)&0x1fff)==0x1ab1;
            if(complete){
                for(int row=y+1;row<bottom;row++)if((at(right,row)&0x1fff)!=0xab3)complete=false;
                for(int col=x+1;col<right;col++)if((at(col,bottom)&0x1fff)!=0x12b2)complete=false;
            }
            if(complete)result.panels.push_back({x*32,y*32,(right-x+1)*32,(bottom-y+1)*32});
        }
        if((attr&0xe000)==0xa000&&tile>=0x12&&tile<=0x2b)
            result.letters.push_back({x*32,y*32,char('A'+tile-0x12)});
    }
    return result;
}
inline int menuGlyph(char c) {
    if(c>='A'&&c<='Z')return 12+c-'A';
    if(c>='0'&&c<='9')return 1+c-'0';
    return 0;
}
}
