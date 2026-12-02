#include "audio_mixer.h"
#include <algorithm>
#include <cmath>
#include <fstream>
#include <stdexcept>
#include <cstring>
namespace ak {
static unsigned u16(const uint8_t*p){return p[0]|(p[1]<<8);}
static uint32_t u32(const uint8_t*p){return u16(p)|(uint32_t(u16(p+2))<<16);}
std::shared_ptr<PCM> loadPCM(const std::filesystem::path&path,size_t maxFrames){
    auto fail=[&](){return std::runtime_error("Invalid or missing PCM WAV: "+path.u8string());};
    std::ifstream f(path,std::ios::binary|std::ios::ate);if(!f)throw fail();
    auto length=f.tellg();f.seekg(0);uint8_t h[16];
    if(!f.read((char*)h,12)||memcmp(h,"RIFF",4)||memcmp(h+8,"WAVE",4))throw fail();
    uint64_t end=uint64_t(u32(h+4))+8;if(end>uint64_t(length))throw fail();
    unsigned rate=0,bits=0,align=0;std::streamoff data=0;size_t bytes=0;
    while(uint64_t(f.tellg())+8<=end){
        if(!f.read((char*)h,8))throw fail();uint32_t n=u32(h+4);
        auto start=f.tellg();if(uint64_t(start)+n>end)throw fail();
        if(!memcmp(h,"fmt ",4)){
            if(n<16||!f.read((char*)h,16))throw fail();
            if(u16(h)!=1||u16(h+2)!=2)throw fail();
            rate=u32(h+4);bits=u16(h+14);align=u16(h+12);
            if(!rate||(bits!=16&&bits!=24)||align!=bits/8*2)throw fail();
        }else if(!memcmp(h,"data",4)){data=start;bytes=n;}
        f.seekg(start+std::streamoff(n+(n&1)));
    }
    if(!data||!rate||!align||bytes%align)throw fail();
    size_t count=std::min(bytes/align,maxFrames);if(count>48000ull*60*10)throw fail();
    std::vector<uint8_t> raw(count*align);f.seekg(data);
    if(!f.read((char*)raw.data(),raw.size()))throw fail();
    auto pcm=std::make_shared<PCM>();pcm->rate=rate;pcm->samples.resize(count*2);
    for(size_t i=0;i<count*2;i++){
        auto*p=raw.data()+i*(bits/8);int32_t v=int32_t(u16(p));
        if(bits==24){v|=int32_t(p[2])<<16;if(v&0x800000)v-=0x1000000;pcm->samples[i]=float(v)/8388608.f;}
        else pcm->samples[i]=float(int16_t(v))/32768.f;
    }
    return pcm;
}
std::array<float,2> Voice::sample(unsigned rate){
    if(!pcm||!pcm->frames())return {};
    while(position>=pcm->frames()){
        position-=pcm->frames();pcm=loop;
        if(!pcm||!pcm->frames()){pcm.reset();return {};}
        position=std::fmod(position,double(pcm->frames()));
    }
    size_t i=size_t(position),j=i+1;double t=position-i;
    const PCM* next=pcm.get();
    if(j>=pcm->frames()){j=0;next=loop&&loop->frames()?loop.get():nullptr;}
    std::array<float,2> result;
    for(int ch=0;ch<2;ch++){
        float a=pcm->samples[i*2+ch],b=next?next->samples[j*2+ch]:0;
        result[ch]=float(a+(b-a)*t);
    }
    position+=double(pcm->rate)/rate;return result;
}
void Mixer::stopEffects(unsigned mask){effects.erase(std::remove_if(effects.begin(),effects.end(),[&](auto&e){return bool(e.mask&mask);}),effects.end());}
void Mixer::render(int16_t*out,size_t frames,unsigned rate){
    std::fill(out,out+frames*2,0);if(paused)return;
    for(size_t i=0;i<frames;i++){
        auto m=music.sample(rate),v=voice.sample(rate);
        for(int c=0;c<2;c++)m[c]=m[c]*musicGain+v[c];
        for(auto&e:effects){auto s=e.voice.sample(rate);for(int c=0;c<2;c++)m[c]+=s[c];}
        for(int c=0;c<2;c++)out[i*2+c]=int16_t(std::clamp(m[c]*32768.f,-32768.f,32767.f));
    }
    effects.erase(std::remove_if(effects.begin(),effects.end(),[](auto&e){return !e.voice.pcm;}),effects.end());
}
}
