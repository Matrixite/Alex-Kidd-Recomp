#pragma once
#include <cstdint>
namespace ak {
// Validate the complete mutable body record before using it outside the
// native SAT area. Only the third piece's mouth bank changes within a pose.
inline int octopusFrameIndex(const uint8_t* record,const uint8_t* rom){
    const unsigned sources[]={0x38ba6,0x38bc2},mouths[]={0x132,0x14a,0x150};
    for(int facing=0;facing<2;facing++)for(int phase=0;phase<3;phase++){
        const auto* source=rom+sources[facing];
        unsigned attr=((source[14]<<8|source[15])&0xf800)|mouths[phase];
        bool same=true;
        for(int i=0;i<27;i++){
            unsigned expected=i==14?attr>>8:i==15?attr&255:source[i];
            if(record[i]!=expected){same=false;break;}
        }
        if(same)return facing*3+phase;
    }
    return -1;
}
}
