#include "audio_mixer.h"
#include <cassert>
#include <cmath>
#include <fstream>
#include <filesystem>
static void near(float a,float b){assert(std::abs(a-b)<.0001f);}
int main(){
    using namespace ak;
    // Four stereo frames expose interpolation, the intro boundary and wrap.
    auto intro=std::make_shared<PCM>();intro->rate=4;intro->samples={.1f,.2f,.3f,.4f};
    auto loop=std::make_shared<PCM>();loop->rate=4;loop->samples={.5f,.6f,.7f,.8f};
    Voice voice{intro,loop};
    auto a=voice.sample(8);near(a[0],.1f);near(a[1],.2f);
    a=voice.sample(8);near(a[0],.2f);
    voice.sample(8);a=voice.sample(8);near(a[0],.4f); // interpolate into loop
    a=voice.sample(8);near(a[0],.5f);
    voice.sample(8);voice.sample(8);a=voice.sample(8);near(a[0],.6f); // wrap interpolation
    a=voice.sample(8);near(a[0],.5f);
    Mixer mix;mix.music={intro,loop};
    int16_t out[8]={};mix.paused=true;mix.render(out,4,4);
    for(auto v:out)assert(v==0);assert(mix.music.position==0);
    mix.paused=false;mix.render(out,1,4);assert(out[0]>3200&&out[0]<3300);
    mix.effects.push_back({Voice{intro},2});
    mix.effects.push_back({Voice{intro},8});
    mix.stopEffects(2);assert(mix.effects.size()==1&&mix.effects[0].mask==8);
    mix.stop();mix.render(out,4,4);for(auto v:out)assert(v==0);
    // Real RIFF parsing: signed 24-bit stereo, an odd-size ancillary chunk,
    // and a malformed data length. No audio device is needed.
    auto path=std::filesystem::temp_directory_path()/"ak-audio-unit.wav";
    unsigned char bytes[]={ 'R','I','F','F',52,0,0,0,'W','A','V','E',
      'J','U','N','K',1,0,0,0,42,0,'f','m','t',' ',16,0,0,0,
      1,0,2,0,4,0,0,0,24,0,0,0,6,0,24,0,'d','a','t','a',6,0,0,0,
      0,0,64,0,0,192};
    {std::ofstream f(path,std::ios::binary);f.write((char*)bytes,sizeof(bytes));}
    auto pcm=loadPCM(path);assert(pcm->rate==4&&pcm->frames()==1);
    near(pcm->samples[0],.5f);near(pcm->samples[1],-.5f);
    {std::ofstream f(path,std::ios::binary);f.write((char*)bytes,sizeof(bytes)-1);}
    bool rejected=false;try{loadPCM(path);}catch(...){rejected=true;}assert(rejected);
    std::filesystem::remove(path);
}
