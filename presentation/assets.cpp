#include "assets.h"
#include "asset_root.h"
#include <windows.h>
#include <wincodec.h>
#include <wrl/client.h>
#include <stdexcept>
using Microsoft::WRL::ComPtr;
namespace ak {
AssetStore::AssetStore(SDL_Renderer*r):renderer(r),data(compiledAssets()){
    root=assetRoot();
    if(!std::filesystem::exists(root/std::filesystem::u8path(data.title)))
        throw std::runtime_error("Missing asset: "+(root/std::filesystem::u8path(data.title)).u8string());
    HRESULT initialized=CoInitializeEx(nullptr,COINIT_MULTITHREADED);
    comInitialized=SUCCEEDED(initialized);
    if(FAILED(initialized)&&initialized!=RPC_E_CHANGED_MODE)throw std::runtime_error("Cannot initialize PNG decoder");
}
AssetStore::~AssetStore(){for(auto& p:textures)SDL_DestroyTexture(p.second.texture);if(comInitialized)CoUninitialize();}
SDL_Texture* AssetStore::texture(const std::string& name){
    auto found=textures.find(name);
    if(found!=textures.end()){found->second.touched=tick;return found->second.texture;}
    ComPtr<IWICImagingFactory> factory;
    ComPtr<IWICBitmapDecoder> decoder;ComPtr<IWICBitmapFrameDecode> frame;ComPtr<IWICFormatConverter> converter;
    auto check=[&](HRESULT h){if(FAILED(h))throw std::runtime_error("Cannot decode PNG: "+name);};
    check(CoCreateInstance(CLSID_WICImagingFactory,nullptr,CLSCTX_INPROC_SERVER,IID_PPV_ARGS(&factory)));
    check(factory->CreateDecoderFromFilename((root/std::filesystem::u8path(name)).c_str(),nullptr,GENERIC_READ,WICDecodeMetadataCacheOnLoad,&decoder));
    check(decoder->GetFrame(0,&frame));check(factory->CreateFormatConverter(&converter));
    check(converter->Initialize(frame.Get(),GUID_WICPixelFormat32bppBGRA,WICBitmapDitherTypeNone,nullptr,0,WICBitmapPaletteTypeCustom));
    UINT w,h;check(converter->GetSize(&w,&h));
    if(!w||!h||w>16384||h>16384)throw std::runtime_error("Invalid PNG dimensions: "+name);
    std::vector<uint32_t> pixels(size_t(w)*h);
    check(converter->CopyPixels(nullptr,w*4,UINT(pixels.size()*4),reinterpret_cast<BYTE*>(pixels.data())));
    size_t needed=pixels.size()*4;
    while(bytes+needed>256*1024*1024&&!textures.empty()){
        auto oldest=textures.end();
        for(auto it=textures.begin();it!=textures.end();++it)
            if(it->second.touched!=tick&&(oldest==textures.end()||it->second.touched<oldest->second.touched))oldest=it;
        if(oldest==textures.end())break;
        bytes-=oldest->second.bytes;SDL_DestroyTexture(oldest->second.texture);textures.erase(oldest);
    }
    auto* t=SDL_CreateTexture(renderer,SDL_PIXELFORMAT_ARGB8888,SDL_TEXTUREACCESS_STATIC,w,h);
    if(!t)throw std::runtime_error("Cannot create texture: "+name+": "+SDL_GetError());
    SDL_UpdateTexture(t,nullptr,pixels.data(),w*4);SDL_SetTextureBlendMode(t,SDL_BLENDMODE_BLEND);
    SDL_SetTextureScaleMode(t,SDL_ScaleModeLinear);
    textures.emplace(name,Entry{t,needed,tick});bytes+=needed;return t;
}
}
