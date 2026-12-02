#include "scene_state.h"
namespace ak {
uint16_t be16(const uint8_t* p,unsigned a){return (p[a]<<8)|p[a+1];}
uint32_t be32(const uint8_t* p,unsigned a){return (uint32_t(be16(p,a))<<16)|be16(p,a+2);}
SceneState captureScene(const uint8_t* r,int width){
    SceneState s;
    switch(r[0xc141]){
        case 0x84:s.kind=SceneKind::Title;break;
        case 0x88:s.kind=SceneKind::Gameplay;break;
        case 0x8c:s.kind=SceneKind::Demo;break;
        case 0x94:s.kind=SceneKind::Janken;break;
        case 0xb0:s.kind=SceneKind::RoundStart;break;
        // Game Over ($69B8) keeps the live stage and adds a dialogue box.
        // Its $6A0E branch uses C1C8 to select the retained theatre layout.
        case 0xac:s.kind=r[0xc1c8]?SceneKind::Janken:SceneKind::Gameplay;break;
        default:return s;
    }
    s.round=be16(r,0xfe0a)+1;
    s.cameraX[0]=width-int16_t(be16(r,0xc234));
    s.cameraX[1]=width-int16_t(be16(r,0xc254));
    s.cameraY=int16_t(be16(r,0xc244));
    s.mapSource=be32(r,0xc160);
    s.terrainPhase=r[0xc503]&3;
    // ROM $3AAE draws the player plus 69 slots. Janken's $3A8E/$3AA4
    // additionally draws E100..E380, including the two cheering figures.
    const unsigned slots=s.kind==SceneKind::Janken?79:70;
    for(unsigned slot=0;slot<slots;slot++){
        unsigned a=0xd000+slot*64;
        const auto frame=be32(r,a+6);
        if(!r[a]||!frame||(r[a+2]&0x40))continue;
        s.actors.push_back({slot,frame,int16_t(be16(r,a+24))-128,
            int16_t(be16(r,a+20))-128,r[a+2],r[a+19]});
    }
    return s;
}
}
