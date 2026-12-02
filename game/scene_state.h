#pragma once
#include <cstdint>
#include <vector>
namespace ak {
enum class SceneKind { Unknown, Title, Gameplay, Demo, Janken, RoundStart };
struct Actor { unsigned slot; uint32_t frame; int x,y; uint8_t flags,attributes; };
struct SceneState {
    SceneKind kind=SceneKind::Unknown;
    int round=0,cameraX[2]={0,0},cameraY=0;
    uint32_t mapSource=0;
    uint8_t terrainPhase=0;
    std::vector<Actor> actors;
};
uint16_t be16(const uint8_t*,unsigned);
uint32_t be32(const uint8_t*,unsigned);
SceneState captureScene(const uint8_t* ram,int sourceWidth);
}
