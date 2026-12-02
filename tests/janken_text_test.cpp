#include "janken_text.h"
#include <algorithm>
#include <cassert>
#include <fstream>
#include <iterator>
#include <vector>
int main(int argc,char**argv){
    assert(argc==2);std::ifstream f(argv[1],std::ios::binary);assert(f);
    std::vector<uint8_t> rom{std::istreambuf_iterator<char>(f),{}};
    assert(rom.size()>0xd299);ak::JankenFont font(rom.data());
    std::array<uint8_t,65536> vram{};
    for(int code=1;code<=70;code++){
        std::array<int,4> attrs{};
        for(int q=0;q<4;q++){
            int p=0xd062+code*8+q*2,source=rom[p]*256+rom[p+1];
            attrs[q]=0x8000|(source&0x1800)|(0x498+q);
            for(int pixel=0;pixel<64;pixel++){
                int bit=(source&2047)*64+pixel;
                int color=((rom[0xca3a+bit/8]>>(7-bit%8))&1)?1:2;
                int dest=(0x498+q)*32+pixel/2;
                if(pixel%2)vram[dest]|=color;else vram[dest]=color<<4;
            }
        }
        assert(font.dialogue(vram.data(),attrs)==code);
        auto bad=attrs;bad[3]^=0x2000;assert(!font.dialogue(vram.data(),bad));
        bad=attrs;bad[1]+=1;assert(!font.dialogue(vram.data(),bad));
        vram[0x498*32]=0xff;assert(!font.dialogue(vram.data(),attrs));
    }
    // Native money sprites use the same font with transparent background.
    for(int pixel=0;pixel<196*64;pixel++){
        int color=(rom[0xca3a+pixel/8]>>(7-pixel%8))&1;
        if(pixel%2)vram[pixel/2]|=color;else vram[pixel/2]=color<<4;
    }
    for(int code=1;code<=11;code++){
        int first=(code-1)*4+1;
        assert(font.match(vram.data(),{first,first+2,first+1,first+3},0)==code);
    }
    assert(!font.match(vram.data(),{0,0,0,0},0));
    // Real Janken counter uploads are relocated and may pack two digits.
    // Upper size-byte flags must not change the hardware dimensions.
    std::copy_n(vram.data()+17*32,4*32,vram.data()+0x534*32); // 4
    std::copy_n(vram.data()+9*32,4*32,vram.data()+0x538*32); // 2
    std::copy_n(vram.data()+1*32,4*32,vram.data()+0x53c*32); // 0
    std::copy_n(vram.data()+41*32,4*32,vram.data()+0x52c*32); // yen
    assert((font.money(vram.data(),0xa538,0x8d)==std::array<int,2>{3,1}));
    assert((font.money(vram.data(),0xa530,0x8d)==std::array<int,2>{0,5}));
    assert((font.money(vram.data(),0xa52c,0x85)==std::array<int,2>{11,0}));
    assert((font.money(vram.data(),0xa538,0x8f)==std::array<int,2>{0,0}));
    for(int pixel=0;pixel<256;pixel++){
        int color=((rom[0xc9ea+pixel/8]>>(7-pixel%8))&1)?1:2;
        int dest=0x491*32+pixel/2;
        if(pixel%2)vram[dest]|=color;else vram[dest]=color<<4;
    }
    assert(font.push(vram.data(),0x2491,0x0c));
    assert(!font.push(vram.data(),0x2c91,0x0c)); // unknown mirrored word
    assert(!font.push(vram.data(),0x2491,0x0d));
    vram[0x491*32]^=1;assert(!font.push(vram.data(),0x2491,0x0c));
}
