#include "sound_bridge.h"
#include "audio_assets.h"
#include "audio_mixer.h"
#include <cassert>
#include <cstdlib>
#include <algorithm>
extern "C" {
#include "genesis_machine.h"
GenesisMachine g_machine={};
uint64_t g_frame_count=0;
}
int main(int argc,char**argv){
    assert(argc==2);_putenv_s("AK_ASSETS",argv[1]);_putenv_s("AK_SOUNDTRACK","natural");
    auto root=std::filesystem::path(argv[1]);auto assets=ak::compiledAudio();
    int16_t actual[3000],expected[3000];
    ak::Mixer oracle;
    for(const auto&s:assets.effects.at(0xa6).stems)oracle.effects.push_back({ak::Voice{ak::loadPCM(root/s.file)},s.mask});
    ak_audio_command(0xa6);ak_audio_mix(actual,1500,44100);oracle.render(expected,1500,44100);
    assert(std::equal(std::begin(actual),std::end(actual),std::begin(expected)));
    oracle.stopEffects(8);oracle.effects.push_back({ak::Voice{ak::loadPCM(root/assets.effects.at(0xa0).file)},8});
    ak_audio_command(0xa0);ak_audio_mix(actual,1500,44100);oracle.render(expected,1500,44100);
    assert(std::equal(std::begin(actual),std::end(actual),std::begin(expected)));
    assert(oracle.effects.size()==2); // first A6 channel remains audible
    ak_audio_command(0xc5);ak_audio_mix(actual,1500,44100);
    assert(std::all_of(std::begin(actual),std::end(actual),[](auto v){return v==0;}));
    ak_audio_command(0x81);g_machine.bus.z80_ram[0x1d08]=1;
    ak_audio_mix(actual,1500,44100);assert(std::all_of(std::begin(actual),std::end(actual),[](auto v){return v==0;}));
    g_machine.bus.z80_ram[0x1d08]=0;ak_audio_mix(actual,1500,44100);
    ak_audio_command(0x91);ak_audio_mix(actual,1500,44100);
    assert(std::all_of(std::begin(actual),std::end(actual),[](auto v){return v==0;}));
    ak_audio_command(0x101);ak_audio_mix(actual,1500,44100);
    oracle.stop();oracle.voice={ak::loadPCM(root/assets.voice)};oracle.render(expected,1500,44100);
    assert(std::equal(std::begin(actual),std::end(actual),std::begin(expected)));
    ak_audio_command(0x100);ak_audio_mix(actual,1500,44100);
    assert(std::all_of(std::begin(actual),std::end(actual),[](auto v){return v==0;}));
    ak_audio_shutdown();
}
