#include "sound_bridge.h"
#include "audio_mixer.h"
#include "audio_assets.h"
#include "asset_root.h"
#include <algorithm>
#include <cstdio>
extern "C" {
#include "genesis_machine.h"
extern uint64_t g_frame_count;
}
namespace {
std::vector<unsigned> events;
int remixed=-1;
struct Soundtrack {
    ak::AudioAssets assets=ak::compiledAudio();
    std::filesystem::path root=ak::assetRoot();
    ak::Mixer mixer;
    std::unordered_map<std::string,std::shared_ptr<ak::PCM>> effects;
    bool fading=false;
    float remixBlend=ak_audio_enabled()?1.f:0.f;
    std::vector<int16_t> remixedSamples;
    FILE* trace=nullptr;
    Soundtrack(){if(const char*p=std::getenv("AK_AUDIO_TRACE"))trace=fopen(p,"w");}
    ~Soundtrack(){if(trace)fclose(trace);}
    void command(unsigned id){
        if(trace){fprintf(trace,"%llu,%03X\n",(unsigned long long)g_frame_count,id);fflush(trace);}
        if(id==0x100||id==0||id==0xc5){mixer.stop();fading=false;return;}
        if(id==0x101){mixer.stop();mixer.voice={ak::loadPCM(root/assets.voice)};return;}
        if(id==0xc3){mixer.effects.clear();fading=true;return;}
        if(id>=0x81&&id<0xa0){
            mixer.stop();fading=false;
            const char* mode=std::getenv("AK_SOUNDTRACK");
            const auto& music=(mode&&std::string(mode)=="retro")?assets.retro:assets.natural;
            auto it=music.find(id);if(it==music.end())return; // $91 is an empty stop slot.
            const auto&a=it->second;
            auto full=ak::loadPCM(root/a.full,a.loop.empty()?SIZE_MAX:a.introFrames);
            mixer.music={full,a.loop.empty()?nullptr:ak::loadPCM(root/a.loop)};return;
        }
        if(id==0xb4){mixer.stopEffects(2);return;}
        if(id==0xc1){mixer.stopEffects(1);return;}
        auto it=assets.effects.find(id);if(it==assets.effects.end())return;
        const auto&a=it->second;mixer.stopEffects(a.mask);
        auto play=[&](const std::string&file,unsigned mask){
            auto&pcm=effects[file];if(!pcm)pcm=ak::loadPCM(root/file);
            mixer.effects.push_back({ak::Voice{pcm,a.sustained?pcm:nullptr},mask});
        };
        if(a.stems.empty())play(a.file,a.mask);
        else for(const auto&stem:a.stems)play(stem.file,stem.mask);
    }
    void render(int16_t*out,size_t frames,unsigned rate){
        for(auto id:events)command(id);events.clear();
        const auto*z=g_machine.bus.z80_ram;
        mixer.paused=z[0x1d08]!=0;
        // Only sustained effects follow the driver's active flags; one-shots
        // retain the short release tail already present in the exported WAV.
        for(auto&e:mixer.effects)if(e.voice.loop){
            bool active=false;
            for(int slot=0;slot<4;slot++)if((e.mask&(1u<<slot))&&(z[0x1e67+slot*0x30]&0x80))active=true;
            if(!active)e.voice={};
        }
        if(fading){mixer.musicGain=z[0x1d0c]/224.f;if(!z[0x1d0c]){mixer.music={};fading=false;}}
        // Keep both soundtracks advancing so switching does not restart a song
        // or replay old effects. Native FM/PSG continue running in the engine.
        remixedSamples.resize(frames*2);
        mixer.render(remixedSamples.data(),frames,rate);
        const float target=ak_audio_enabled()?1.f:0.f,step=1.f/(rate*.04f);
        for(size_t i=0;i<frames;i++){
            remixBlend=target>remixBlend?(std::min)(target,remixBlend+step):(std::max)(target,remixBlend-step);
            for(int ch=0;ch<2;ch++){
                size_t p=i*2+ch;
                if(remixBlend==1)out[p]=remixedSamples[p];
                else if(remixBlend>0)out[p]=int16_t(out[p]*(1-remixBlend)+remixedSamples[p]*remixBlend);
            }
        }
    }
};
std::unique_ptr<Soundtrack> soundtrack;
}
extern "C" int ak_audio_enabled(){
    if(remixed<0){const char*p=std::getenv("AK_SOUNDTRACK");remixed=!(p&&std::string(p)=="original");}
    return remixed;
}
extern "C" int ak_audio_updates_required(){return 1;}
extern "C" void ak_audio_set_remixed(int enabled){
    enabled=enabled!=0;if(ak_audio_enabled()==enabled)return;
    remixed=enabled;fprintf(stderr,"[MUSIC] %s at frame %llu\n",enabled?"Remixed":"Original",(unsigned long long)g_frame_count);
}
extern "C" void ak_audio_command(unsigned id){if(id!=0x80)events.push_back(id);}
extern "C" void ak_audio_mix(int16_t*out,size_t frames,unsigned rate){
    try{if(!soundtrack)soundtrack=std::make_unique<Soundtrack>();soundtrack->render(out,frames,rate);}
    catch(const std::exception&e){fprintf(stderr,"[AUDIO] %s\n",e.what());exit(5);}
}
extern "C" void ak_audio_shutdown(){soundtrack.reset();events.clear();remixed=-1;}
