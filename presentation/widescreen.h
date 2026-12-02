#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <unordered_map>
namespace ak {
struct WideView {int width=320,left=0;};
inline WideView wideView(int outputWidth,int outputHeight,int mapWidth,int camera){
    WideView v;
    if(outputHeight>0)v.width=std::clamp(int(std::lround(224.0*outputWidth/outputHeight)),320,1024);
    mapWidth=(std::max)(320,mapWidth);v.width=(std::min)(v.width,mapWidth);
    camera=std::clamp(camera,0,mapWidth-320);
    int extra=v.width-320;
    v.left=std::clamp(extra/2,(std::max)(0,extra-(mapWidth-320-camera)),(std::min)(extra,camera));
    return v;
}
class WideTileHistory {
    int round=-1;
    std::array<std::unordered_map<int,int>,2> changes;
public:
    void begin(unsigned scene,int currentRound){
        // Title, round card and stage initialization reset the world. Pause,
        // shops and Janken can return to the same modified stage.
        unsigned mode=scene&0x7c;
        if(round!=currentRound||mode==4||mode==0x30||scene==8||scene==12)
            for(auto& plane:changes)plane.clear();
        round=currentRound;
    }
    void observe(int plane,int cell,int live,int original){
        if(live!=original)changes[plane][cell]=live;else changes[plane].erase(cell);
    }
    int get(int plane,int cell,int original)const{
        auto found=changes[plane].find(cell);
        return found==changes[plane].end()?original:found->second;
    }
};
class WideEdgeFade {
    struct Life {uint64_t seen=0,born=0;unsigned type=0;bool fade=false,valid=false;};
    std::array<Life,80> lives{};
    uint64_t last=0;int round=-1;
public:
    void begin(uint64_t frame,int currentRound){
        if(currentRound!=round||frame>last+1||frame<last)lives={};
        last=frame;round=currentRound;
    }
    unsigned opacity(unsigned slot,unsigned type,uint64_t frame,bool peripheral){
        if(slot>=lives.size())return 255;
        auto& life=lives[slot];
        if(!life.valid||life.type!=type||frame>life.seen+1){life={frame,frame,type,peripheral,true};}
        life.seen=frame;
        if(!life.fade||frame-life.born>=8)return 255;
        double t=double(frame-life.born)/8;return unsigned(std::lround(255*t*t*(3-2*t)));
    }
};
}
