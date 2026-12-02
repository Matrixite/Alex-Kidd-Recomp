#include "graphics_settings.h"
#include "app_config.h"
#include <algorithm>
#include <cstdio>
#include <string>
#include <vector>
namespace {
struct Resolution {int w,h;};
SDL_Window* window=nullptr;
bool opened=false,pending=false;
int row=0,choice=0,fullscreen=0,smooth=1,widescreen=1;
std::vector<Resolution> sizes;
std::string status,value;
SDL_Rect usable(int display){
    SDL_Rect b={0,0,1280,960};
    if(SDL_GetDisplayUsableBounds(display<0?0:display,&b)!=0)SDL_GetDisplayBounds(0,&b);
    b.w=(std::max)(320,b.w-32);b.h=(std::max)(224,b.h-64);return b;
}
void apply(){
    pending=false;if(!window||sizes.empty())return;
    const auto size=sizes[choice];
    int oldW,oldH;SDL_GetWindowSize(window,&oldW,&oldH);
    Uint32 oldFlags=SDL_GetWindowFlags(window)&SDL_WINDOW_FULLSCREEN_DESKTOP;
    if(SDL_SetWindowFullscreen(window,fullscreen?SDL_WINDOW_FULLSCREEN_DESKTOP:0)!=0){status="DISPLAY CHANGE FAILED";return;}
    if(!fullscreen){
        SDL_SetWindowSize(window,size.w,size.h);
        int w,h;SDL_GetWindowSize(window,&w,&h);
        if(w!=size.w||h!=size.h){
            SDL_SetWindowSize(window,oldW,oldH);SDL_SetWindowFullscreen(window,oldFlags);
            status="RESOLUTION CHANGE FAILED";return;
        }
        int display=SDL_GetWindowDisplayIndex(window);SDL_Rect b=usable(display);
        SDL_SetWindowPosition(window,b.x+(b.w+32-w)/2,b.y+(b.h+64-h)/2);
    }
    g_app_config.window_width=size.w;g_app_config.window_height=size.h;
    g_app_config.fullscreen=fullscreen;g_app_config.linear_filter=smooth;
    g_app_config.adaptive_widescreen=widescreen;
    char* base=SDL_GetBasePath();std::string file=base?std::string(base)+"settings.ini":"settings.ini";SDL_free(base);
    status=app_config_save(file.c_str())?"SETTINGS SAVED":"APPLIED BUT NOT SAVED";
    fprintf(stderr,"[GRAPHICS] Applied %dx%d fullscreen=%d filter=%d\n",size.w,size.h,
        (SDL_GetWindowFlags(window)&SDL_WINDOW_FULLSCREEN)!=0,smooth);
}
}
extern "C" void ak_graphics_window_size(int* w,int* h){
    if(g_app_config.window_width>=320&&g_app_config.window_width<=8192&&g_app_config.window_height>=224&&g_app_config.window_height<=8192){
        *w=g_app_config.window_width;*h=g_app_config.window_height;
    }
    auto b=usable(0);*w=std::clamp(*w,320,b.w);*h=std::clamp(*h,224,b.h);
}
extern "C" void ak_graphics_settings_open(){
    if(!window)return;
    fullscreen=(SDL_GetWindowFlags(window)&SDL_WINDOW_FULLSCREEN)!=0;
    smooth=g_app_config.linear_filter!=0;row=0;status.clear();pending=false;sizes.clear();
    widescreen=g_app_config.adaptive_widescreen!=0;
    int w,h;SDL_GetWindowSize(window,&w,&h);
    if(fullscreen){w=g_app_config.window_width;h=g_app_config.window_height;
        if(w<320||h<224){w=320*g_app_config.window_scale;h=224*g_app_config.window_scale;}}
    auto b=usable(SDL_GetWindowDisplayIndex(window));w=std::clamp(w,320,b.w);h=std::clamp(h,224,b.h);
    for(auto s:std::vector<Resolution>{{320,224},{640,448},{800,600},{960,672},{1280,720},{1280,896},{1600,900},{1920,1080},{2560,1440},{3840,2160}})
        if(s.w<=b.w&&s.h<=b.h)sizes.push_back(s);
    if(std::none_of(sizes.begin(),sizes.end(),[&](auto s){return s.w==w&&s.h==h;}))sizes.push_back({w,h});
    std::sort(sizes.begin(),sizes.end(),[](auto a,auto b){return a.w*a.h<b.w*b.h;});
    for(int i=0;i<int(sizes.size());i++)if(sizes[i].w==w&&sizes[i].h==h)choice=i;
    opened=true;
}
extern "C" void ak_graphics_settings_close(){opened=false;pending=false;}
extern "C" int ak_graphics_settings_opened(){return opened;}
extern "C" int ak_graphics_settings_row(){return row;}
extern "C" const char* ak_graphics_settings_status(){return status.c_str();}
extern "C" const char* ak_graphics_settings_value(int r){
    if(r==0){if(fullscreen)return "DESKTOP";if(sizes.empty())return "";auto s=sizes[choice];value=std::to_string(s.w)+" X "+std::to_string(s.h);return value.c_str();}
    if(r==1)return fullscreen?"FULLSCREEN":"WINDOWED";
    if(r==2)return smooth?"SMOOTH":"SHARP";
    if(r==3)return widescreen?"ON":"OFF";
    return "";
}
extern "C" void ak_graphics_settings_input(unsigned buttons){
    if(buttons&0x10){ak_graphics_settings_close();return;}
    if(buttons&1){row=(std::max)(0,row-1);return;}
    if(buttons&2){row=(std::min)(5,row+1);return;}
    if(!(buttons&0x6c))return;
    if(row==4){if(buttons&0x60)pending=true;return;}
    if(row==5){if(buttons&0x60)ak_graphics_settings_close();return;}
    status.clear();
    if(row==0&&!fullscreen){int n=int(sizes.size());choice=(choice+((buttons&4)?n-1:1))%n;}
    if(row==1)fullscreen=!fullscreen;
    if(row==2)smooth=!smooth;
    if(row==3)widescreen=!widescreen;
}
extern "C" int ak_graphics_settings_update(SDL_Renderer* r,SDL_Texture* native){
    window=SDL_RenderGetWindow(r);if(pending)apply();
    SDL_ScaleMode mode=g_app_config.linear_filter?SDL_ScaleModeLinear:SDL_ScaleModeNearest;
    SDL_SetTextureScaleMode(native,mode);SDL_GetTextureScaleMode(native,&mode);
    return mode!=SDL_ScaleModeNearest;
}
