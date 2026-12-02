#include "octopus_frame.h"
#include <algorithm>
#include <array>
#include <cassert>
#include <fstream>
#include <iterator>
#include <vector>
int main(int argc,char**argv){
    assert(argc==2);std::ifstream file(argv[1],std::ios::binary);assert(file);
    std::vector<uint8_t> rom{std::istreambuf_iterator<char>(file),{}};
    assert(rom.size()>0x38be0);
    for(int facing=0;facing<2;facing++)for(int phase=0;phase<3;phase++){
        std::array<uint8_t,27> frame{};
        std::copy_n(rom.data()+(facing?0x38bc2:0x38ba6),27,frame.begin());
        const unsigned mouths[]={0x132,0x14a,0x150};
        unsigned attr=((frame[14]<<8|frame[15])&0xf800)|mouths[phase];
        frame[14]=uint8_t(attr>>8);frame[15]=uint8_t(attr);
        assert(ak::octopusFrameIndex(frame.data(),rom.data())==facing*3+phase);
        for(int i=0;i<27;i++){
            auto invalid=frame;invalid[i]^=0x40;
            assert(ak::octopusFrameIndex(invalid.data(),rom.data())==-1);
        }
    }
}
