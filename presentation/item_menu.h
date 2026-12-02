#pragma once
#include <array>
#include <cstdint>
#include "options_menu.h"
namespace ak {
// $5576 constructs the inventory in the full-screen window. The original
// $56CC/$54BC routines draw clamped counts using the ROM's digit tile table.
// Decode what was actually uploaded rather than anticipating RAM updates.
inline std::array<int,8> itemMenuCounts(const uint8_t* vram,const uint8_t* rom,int base){
    std::array<int,8> result;result.fill(-1);
    for(int i=0;i<8;i++){
        int x=10+(i%4)*9,y=14+(i/4)*10;
        for(int digit=0;digit<10;digit++){
            bool same=true;
            for(int q=0;q<4;q++){
                int attr=menuWord(vram,base+(y+q/2)*128+(x+q%2)*2);
                int p=0xd06a+digit*8+q*2;
                if(attr!=((rom[p]<<8)|rom[p+1]))same=false;
            }
            if(same){result[i]=digit;break;}
        }
    }
    return result;
}
}
