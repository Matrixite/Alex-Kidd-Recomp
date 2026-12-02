#pragma once
#include <array>
#include <cstdint>
#include <filesystem>
#include <memory>
#include <vector>
namespace ak {
struct PCM {unsigned rate=0;std::vector<float> samples;size_t frames()const{return samples.size()/2;}};
std::shared_ptr<PCM> loadPCM(const std::filesystem::path&,size_t maxFrames=SIZE_MAX);
struct Voice {
    std::shared_ptr<PCM> pcm,loop;
    double position=0;
    std::array<float,2> sample(unsigned rate);
};
struct Effect {Voice voice;unsigned mask;};
struct Mixer {
    Voice music,voice;
    std::vector<Effect> effects;
    bool paused=false;
    float musicGain=1;
    void render(int16_t*,size_t,unsigned);
    void stopEffects(unsigned mask);
    void stop(){music={};voice={};effects.clear();musicGain=1;}
};
}
