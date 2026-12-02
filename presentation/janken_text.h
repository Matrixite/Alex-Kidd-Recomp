#pragma once
#include <array>
#include <cstdint>
namespace ak {
// Dialogue uploads reuse tile numbers for successive letters. Match the live
// 16x16 pixels against the ROM font, including each quadrant's flip bits.
class JankenFont {
    using Shape=std::array<uint16_t,16>;
    std::array<Shape,71> shapes{};
    std::array<uint8_t,128> pushPixels{};
public:
    explicit JankenFont(const uint8_t* rom){
        // The blinking 32x8 PUSH sprite uses the small ROM font, with its
        // white background/black letters expanded into palette indices 1/2.
        for(int i=0;i<128;i++){
            int bits=(rom[0xc9ea+i/4]>>(6-(i%4)*2))&3;
            pushPixels[i]=uint8_t(((bits&2)?0x10:0x20)|((bits&1)?1:2));
        }
        for(int c=1;c<=70;c++)for(int y=0;y<16;y++)for(int x=0;x<16;x++){
            int p=0xd062+c*8+((y/8)*2+x/8)*2;
            int attr=rom[p]*256+rom[p+1];
            int tx=(attr&0x800)?7-x%8:x%8,ty=(attr&0x1000)?7-y%8:y%8;
            int bit=(attr&2047)*64+ty*8+tx;
            if((rom[0xca3a+bit/8]>>(7-bit%8))&1)shapes[c][y]|=uint16_t(1u<<x);
        }
    }
    int match(const uint8_t* vram,const std::array<int,4>& attrs,int background)const{
        Shape shape{};
        for(int y=0;y<16;y++)for(int x=0;x<16;x++){
            int attr=attrs[(y/8)*2+x/8];
            int tx=(attr&0x800)?7-x%8:x%8,ty=(attr&0x1000)?7-y%8:y%8;
            int color=(vram[(attr&2047)*32+ty*4+tx/2]>>(tx%2?0:4))&15;
            if(color==1)shape[y]|=uint16_t(1u<<x);
            else if(color!=background)return 0;
        }
        for(int c=1;c<=70;c++)if(shape==shapes[c])return c;
        return 0;
    }
    int dialogue(const uint8_t* vram,const std::array<int,4>& attrs)const{
        int first=attrs[0]&2047;
        if(first<0x498||first>=0x600||(first-0x498)%4)return 0;
        for(int q=0;q<4;q++)if((attrs[q]&2047)!=first+q||
            (attrs[q]&0xe000)!=(attrs[0]&0xe000))return 0;
        return match(vram,attrs,2);
    }
    std::array<int,2> money(const uint8_t* vram,int attr,int size)const{
        std::array<int,2> codes{};
        int w=((size>>2)&3)+1,h=(size&3)+1;
        if(h!=2||w%2)return codes;
        for(int cell=0;cell<w/2;cell++){
            std::array<int,4> attrs{};
            for(int y=0;y<2;y++)for(int x=0;x<2;x++){
                int tx=cell*2+x,ty=y;
                if(attr&0x800)tx=w-1-tx;if(attr&0x1000)ty=1-ty;
                attrs[y*2+x]=(attr&0xf800)|(((attr&2047)+tx*2+ty)&2047);
            }
            int code=match(vram,attrs,0);
            if(code>=1&&code<=11)codes[cell]=code;
        }
        return codes;
    }
    bool push(const uint8_t* vram,int attr,int size)const{
        if((size&15)!=12||(attr&0x1fff)!=0x491)return false;
        for(int i=0;i<128;i++)if(vram[0x491*32+i]!=pushPixels[i])return false;
        return true;
    }
};
}
