#pragma once
#include <string>
#include <unordered_map>
#include <vector>
namespace ak {
struct MusicAsset {std::string full,loop;size_t introFrames;};
struct SoundStem {std::string file;unsigned mask;};
struct SoundAsset {std::string file;unsigned mask;bool sustained;std::vector<SoundStem> stems;};
struct AudioAssets {
    std::unordered_map<unsigned,MusicAsset> natural,retro;
    std::unordered_map<unsigned,SoundAsset> effects;
    std::string voice;
};
AudioAssets compiledAudio();
}
