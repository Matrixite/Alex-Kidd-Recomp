#include "options_music.h"
#include "sound_bridge.h"
#include "graphics_settings.h"
extern "C" {extern unsigned char g_ram[0x10000];}
namespace {int focused=0;}
extern "C" int ak_options_extra_focus(){return g_ram[0xc141]==0xa8&&g_ram[0xd024]==0?focused:0;}
extern "C" int ak_options_music_focused(){return ak_options_extra_focus()==1;}
extern "C" void ak_options_music_input(){
    // $5E96 precedes the ROM's Options input handlers. Its main menu ends
    // with Exit (D030=5); Down there enters our additional host-only row.
    // Read the same remapped keyboard/controller edges as all native choices.
    if(g_ram[0xc141]!=0xa8||g_ram[0xd000]!=0x62||g_ram[0xd024]!=0){focused=0;ak_graphics_settings_close();return;}
    auto&buttons=g_ram[0xc145];
    if(buttons&0x80){focused=0;ak_graphics_settings_close();return;} // Start keeps the native exit path.
    if(ak_graphics_settings_opened()){ak_graphics_settings_input(buttons);buttons=0;return;}
    if(focused){
        if(buttons&0x10){focused=0;return;} // B keeps native Back behavior.
        if(buttons&1)--focused; // Graphics -> Music -> native Exit.
        else if(buttons&2)focused=2;
        else if(focused==1&&(buttons&0x6c))ak_audio_set_remixed(!ak_audio_enabled());
        else if(focused==2&&(buttons&0x68))ak_graphics_settings_open(); // Right/A/C.
        buttons=0; // Consume only while our extra row owns focus.
    }else if(g_ram[0xd030]==5&&(buttons&2)&&!(buttons&0x60)){
        focused=1;buttons&=~2;
    }
}
