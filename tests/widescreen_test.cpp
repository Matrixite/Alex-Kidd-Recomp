#include "widescreen.h"
#include <cassert>
int main(){
    auto v=ak::wideView(1920,1080,1536,200);assert(v.width==398&&v.left==39);
    v=ak::wideView(1920,1080,1536,0);assert(v.left==0);
    v=ak::wideView(1920,1080,1536,1216);assert(v.left==78);
    v=ak::wideView(2560,1080,512,1000);assert(v.width==512&&v.left==192);
    v=ak::wideView(640,896,1536,200);assert(v.width==320&&v.left==0);
    v=ak::wideView(100000,1,1536,-100);assert(v.width==1024&&v.left==0);
    v=ak::wideView(0,0,1536,200);assert(v.width==320&&v.left==0);
    ak::WideTileHistory h;h.begin(0x88,0);h.observe(0,100,0,42);
    h.begin(0x9c,0);h.begin(0x88,0);assert(h.get(0,100,42)==0);
    h.begin(0x94,0);h.begin(0x88,0);assert(h.get(0,100,42)==0);
    h.begin(0xb0,0);assert(h.get(0,100,42)==42);
    h.observe(0,100,0,42);h.begin(0x88,1);assert(h.get(0,100,42)==42);
    h.observe(0,100,0,42);h.observe(0,100,42,42);assert(h.get(0,100,42)==42);
    ak::WideEdgeFade fade;fade.begin(100,1);
    assert(fade.opacity(5,0x43,100,true)==0);
    unsigned prior=0;
    for(int i=1;i<=8;i++){
        fade.begin(100+i,1);auto alpha=fade.opacity(5,0x43,100+i,true);
        assert(alpha>prior);prior=alpha;
    }
    assert(prior==255);
    assert(fade.opacity(0,1,108,false)==255); // central actors never fade
    fade.begin(109,1);assert(fade.opacity(5,0x44,109,true)==0); // slot reused
    fade.begin(200,1);assert(fade.opacity(5,0x44,200,true)==0); // scene gap
}
