#include "scene_state.h"
#include <cassert>
#include <fstream>
#include <vector>
#include <string>
static std::vector<uint8_t> read(const std::string& p){
    std::ifstream f(p,std::ios::binary);assert(f);
    return {std::istreambuf_iterator<char>(f),{}};
}
int main(int argc,char**argv){
    assert(argc==2);
    auto ram=read(std::string(argv[1])+"/reference-2000.ram");
    for(size_t i=0;i<ram.size();i+=2)std::swap(ram[i],ram[i+1]);
    auto scene=ak::captureScene(ram.data(),1536);
    assert(scene.kind==ak::SceneKind::Gameplay&&scene.round==1);
    assert(scene.cameraX[0]==166&&scene.cameraY==0);
    assert(!scene.actors.empty());
    const auto &p=scene.actors.front();
    assert(p.slot==0&&p.frame==0x3BAB2&&p.x==177&&p.y==128);
    auto title=read(std::string(argv[1])+"/reference-600.ram");
    for(size_t i=0;i<title.size();i+=2)std::swap(title[i],title[i+1]);
    assert(ak::captureScene(title.data(),1536).kind==ak::SceneKind::Title);
    // Janken's extended object list includes the second cheering figure and
    // the final choice marker; normal gameplay ends at slot 69.
    std::fill(ram.begin()+0xd000,ram.begin()+0xe3c0,0);
    for(unsigned slot:{69u,76u,78u}){
        auto a=0xd000+slot*64;ram[a]=1;ram[a+8]=0x12;ram[a+9]=0x34;
    }
    ram[0xc141]=0x88;
    assert(ak::captureScene(ram.data(),1536).actors.size()==1);
    ram[0xc141]=0x94;
    auto janken=ak::captureScene(ram.data(),1536);
    assert(janken.kind==ak::SceneKind::Janken&&janken.actors.size()==3);
    assert(janken.actors.back().slot==78);
    ram[0xc141]=0xac;ram[0xc1c8]=0;
    auto gameOver=ak::captureScene(ram.data(),1536);
    assert(gameOver.kind==ak::SceneKind::Gameplay&&gameOver.actors.size()==1);
    ram[0xc1c8]=0xff;
    auto theatreGameOver=ak::captureScene(ram.data(),1536);
    assert(theatreGameOver.kind==ak::SceneKind::Janken&&theatreGameOver.actors.size()==3);
    ram[0xc141]=0xb0;
    auto roundStart=ak::captureScene(ram.data(),1536);
    assert(roundStart.kind==ak::SceneKind::RoundStart&&roundStart.actors.size()==1);
    ram[0xc141]=0xFF;
    assert(ak::captureScene(ram.data(),1536).kind==ak::SceneKind::Unknown);
}
