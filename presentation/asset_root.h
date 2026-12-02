#pragma once
#include <windows.h>
#include <filesystem>
#include <stdexcept>
namespace ak {
inline std::filesystem::path assetRoot(){
    if(const char*p=std::getenv("AK_ASSETS"))return std::filesystem::u8path(p);
    wchar_t exe[32768];DWORD n=GetModuleFileNameW(nullptr,exe,32768);
    if(!n||n==32768)throw std::runtime_error("Cannot resolve executable directory");
    auto base=std::filesystem::path(exe).parent_path();
    if(std::filesystem::exists(base/L"assets"))return base/L"assets";
    return base.parent_path().parent_path().parent_path();
}
}
