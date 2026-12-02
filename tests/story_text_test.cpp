#include "story_text.h"
#include <algorithm>
#include <array>
#include <cassert>
#include <fstream>
#include <iterator>
int main(int argc,char**argv){
    assert(argc==2);std::ifstream f(argv[1],std::ios::binary);assert(f);
    std::vector<uint8_t> rom{std::istreambuf_iterator<char>(f),{}};
    assert(rom.size()>0x3a4bf);
    auto glyphs=ak::openingStory(rom.data());assert(!glyphs.empty());
    // The first line is "  Hi! I'm Alex", not a new transcription.
    const unsigned first[]={0x13,0x34,0x46,0x14,0x28,0x38,0x0c,0x37,0x30,0x43};
    const int columns[]={2,3,4,6,7,8,10,11,12,13};
    for(unsigned i=0;i<10;i++)assert(glyphs[i].code==first[i]&&glyphs[i].x==columns[i]*16&&glyphs[i].y==152);
    assert(glyphs.back().code==0x2b&&glyphs.back().y==152+31*24);
    std::array<uint8_t,65536> vram{};
    for(unsigned pixel=0;pixel<196*64;pixel++)
        vram[pixel/2]|=((rom[0xca3a+pixel/8]>>(7-pixel%8))&1)<<((pixel%2)?0:4);
    assert(ak::storyFontMatches(rom.data(),vram.data()));
    vram[123]^=1;assert(!ak::storyFontMatches(rom.data(),vram.data()));vram[123]^=1;
    // A letter crossing the bottom/top viewport edges needs only its live half.
    std::vector<ak::StoryGlyph> sample{{0x13,32,216}};
    auto put=[&](int quadrant){
        unsigned source=0xd062+0x13*8+quadrant*2;
        unsigned dest=0xc000+(27+quadrant/2)*128+8+(quadrant%2)*2;
        vram[dest]=rom[source];vram[dest+1]=rom[source+1];
    };
    put(0);put(1);
    assert(ak::storyMapMatches(sample,rom.data(),vram.data(),0));
    assert(!ak::storyMapMatches(sample,rom.data(),vram.data(),216));
    put(2);put(3);assert(ak::storyMapMatches(sample,rom.data(),vram.data(),216));
    vram[0xc000+27*128+8]=0xff;
    assert(ak::storyMapMatches(sample,rom.data(),vram.data(),224));
    assert(!ak::storyMapMatches(sample,rom.data(),vram.data(),223));
    assert(!ak::storyMapMatches(sample,rom.data(),vram.data(),705));
    // FD padding is checked; the parser cannot wander beyond the requested range.
    rom[0x3a2c2]=0xfd;rom[0x3a2c3]=0xff;bool rejected=false;
    try{ak::openingStory(rom.data());}catch(const std::runtime_error&){rejected=true;}
    assert(rejected);
}
