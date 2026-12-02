#include "options_menu.h"
#include <cassert>
#include <array>
#include <fstream>
#include <string>
int main(int argc,char**argv) {
    std::array<uint8_t,65536> v{};
    auto put=[&](int x,int y,int a){int p=0xc000+(y*64+x)*2;v[p]=a>>8;v[p+1]=a;};
    put(18,10,0x82b1);put(19,10,0x82b2);put(20,10,0x8ab1);
    put(18,11,0x82b3);put(20,11,0x8ab3);
    put(18,12,0x92b1);put(19,12,0x92b2);put(20,12,0x9ab1);
    put(19,11,0xa012);put(21,11,0xa02b);put(22,11,0x0012);
    auto p=ak::optionsPlane(v.data(),0xc000,64);
    assert(p.panels.size()==1&&p.panels[0].x==576&&p.panels[0].w==96&&p.panels[0].h==96);
    assert(p.letters.size()==2&&p.letters[0].value=='A'&&p.letters[1].value=='Z');
    put(20,11,0);assert(ak::optionsPlane(v.data(),0xc000,64).panels.empty());
    put(20,11,0x8ab3);put(19,12,0);assert(ak::optionsPlane(v.data(),0xc000,64).panels.empty());
    put(19,12,0x92b2);put(20,12,0);assert(ak::optionsPlane(v.data(),0xc000,64).panels.empty());
    assert(ak::menuGlyph('A')==12&&ak::menuGlyph('Z')==37&&ak::menuGlyph(' ')==0);
    if(argc>1){
        std::ifstream file(argv[1],std::ios::binary);file.read(reinterpret_cast<char*>(v.data()),v.size());
        assert(file.gcount()==v.size());
        const auto live=ak::optionsPlane(v.data(),0xe000,64);
        std::string text;for(const auto&g:live.letters)text+=g.value;
        assert(live.panels.size()==1);
        assert(text=="CONTINUEDIFFICULTYCONTROLSOUNDTESTJANKENEXIT");
    }
}
