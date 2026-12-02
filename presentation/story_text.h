#pragma once
#include <cstdint>
#include <stdexcept>
#include <vector>
namespace ak {
struct StoryGlyph {unsigned code;int x,y;};
inline std::vector<StoryGlyph> openingStory(const uint8_t* rom){
    std::vector<StoryGlyph> glyphs;int column=0,line=0;
    for(unsigned p=0x3a2c2;p<0x3a4c0;p++){
        unsigned code=rom[p];
        if(code==0xff)return glyphs;
        if(code==0xfe)column+=2;
        else if(code==0xfd){
            if(++p>=0x3a4c0)throw std::runtime_error("Truncated opening story control");
            column+=rom[p]+1;
        }else{
            if(code>0x46)throw std::runtime_error("Unknown opening story glyph");
            if(code)glyphs.push_back({code,column*16,152+line*24});
            column++;
        }
        if(column>20)throw std::runtime_error("Opening story line overflow");
        if(column==20){column=0;line++;}
    }
    throw std::runtime_error("Unterminated opening story");
}
// $C586 expands the ROM's one-bit font into palette-index 0/1 VDP tiles.
inline bool storyFontMatches(const uint8_t* rom,const uint8_t* vram){
    for(unsigned i=0;i<196*32;i++){
        unsigned bit=i*2,bits=rom[0xca3a+bit/8]>>(6-(bit&7));
        if(vram[i]!=(((bits>>1)&1)*16+(bits&1)))return false;
    }
    return true;
}
// Check only visible quadrants: the next tile row may not be uploaded yet.
// This preserves partially visible letters at both screen edges and VRAM wrap.
inline bool storyMapMatches(const std::vector<StoryGlyph>& glyphs,const uint8_t* rom,
                            const uint8_t* vram,int scroll){
    if(scroll<0||scroll>704)return false;
    for(const auto& g:glyphs)for(int q=0;q<4;q++){
        int y=g.y+(q/2)*8-scroll;
        if(y>=224||y+8<=0)continue;
        unsigned source=0xd062+g.code*8+q*2;
        unsigned map=0xc000+(((g.y/8+q/2)%64)*64+g.x/8+q%2)*2;
        if(vram[map]!=rom[source]||vram[map+1]!=rom[source+1])return false;
    }
    return true;
}
}
