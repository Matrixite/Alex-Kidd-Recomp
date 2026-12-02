#include "audio_assets.h"
#include "audio_mixer.h"
#include <cassert>
#include <filesystem>
int main(int argc,char**argv){
    assert(argc==2);auto root=std::filesystem::path(argv[1]);auto a=ak::compiledAudio();
    for(auto* songs:{&a.natural,&a.retro}){
        assert(songs->size()==18);int loops=0;
        for(auto&entry:*songs){auto&s=entry.second;
            auto full=ak::loadPCM(root/s.full,s.loop.empty()?SIZE_MAX:s.introFrames);
            assert(full->rate==48000&&full->frames()>0);
            if(!s.loop.empty()){loops++;assert(full->frames()==s.introFrames);
                auto loop=ak::loadPCM(root/s.loop);assert(loop->rate==48000&&loop->frames()>48000);}
        }
        assert(loops==10);
    }
    assert(a.effects.size()==28);
    for(auto&entry:a.effects){auto pcm=ak::loadPCM(root/entry.second.file);assert(pcm->rate==44100&&pcm->frames()>0);
        const auto&sound=entry.second;
        if(sound.mask==12){
            assert(sound.stems.size()==2);ak::Mixer mixer;
            for(const auto&stem:sound.stems){
                auto p=ak::loadPCM(root/stem.file);assert(p->rate==44100&&p->frames()>0);
                mixer.effects.push_back({ak::Voice{p},stem.mask});
            }
            mixer.stopEffects(8); // A0 interrupts only the second A6/AF/B7 track.
            assert(mixer.effects.size()==1&&mixer.effects[0].mask==4);
            int16_t output[2];mixer.render(output,1,44100);
            assert(mixer.effects[0].voice.position>0);
        }
    }
    auto voice=ak::loadPCM(root/a.voice);assert(voice->rate==44100&&voice->frames()==60611);
}
