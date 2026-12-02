/* Offline test harness for the existing Genesis Plus GX libretro DLL.
 * Run the original ROM, capture video and work RAM. Optional W timeline rows
 * inject a documented test fixture into RAM; the ROM remains unchanged. */
#include <windows.h>
#include <stdint.h>
#include <stdbool.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include "libretro.h"
#include "png_write.h"
static uint32_t pixels[720*576];
static unsigned width,height,format=RETRO_PIXEL_FORMAT_0RGB1555,frame;
static const char *region;
static struct {unsigned begin,end,mask;} events[1024];
static unsigned event_count;
static struct {unsigned frame,address,value;} writes[1024];
static unsigned write_count;
static bool environment(unsigned command,void *data) {
    if(command==RETRO_ENVIRONMENT_SET_PIXEL_FORMAT){format=*(unsigned*)data;return true;}
    if(command==RETRO_ENVIRONMENT_GET_VARIABLE){
        struct retro_variable *v=data;
        if(!strcmp(v->key,"genesis_plus_gx_region_detect"))v->value=region;
        else if(!strcmp(v->key,"genesis_plus_gx_audio_filter"))v->value="disabled";
        else if(!strcmp(v->key,"genesis_plus_gx_ym2612"))v->value="mame (ym2612)";
        else {v->value=NULL;return false;} return true;
    }
    if(command==RETRO_ENVIRONMENT_GET_VARIABLE_UPDATE){*(bool*)data=false;return true;}
    if(command==RETRO_ENVIRONMENT_GET_CAN_DUPE){*(bool*)data=true;return true;}
    if(command==RETRO_ENVIRONMENT_GET_SYSTEM_DIRECTORY || command==RETRO_ENVIRONMENT_GET_SAVE_DIRECTORY || command==RETRO_ENVIRONMENT_GET_CORE_ASSETS_DIRECTORY){*(const char**)data=".";return true;}
    if(command==RETRO_ENVIRONMENT_GET_LANGUAGE){*(unsigned*)data=RETRO_LANGUAGE_ENGLISH;return true;}
    return false;
}
static void video(const void *data,unsigned w,unsigned h,size_t pitch){
    if(!data||w>720||h>576)return; width=w;height=h;
    for(unsigned y=0;y<h;y++)for(unsigned x=0;x<w;x++){
        const uint8_t *row=(const uint8_t*)data+y*pitch;uint32_t c;
        if(format==RETRO_PIXEL_FORMAT_XRGB8888)c=((const uint32_t*)row)[x]|0xFF000000;
        else {unsigned v=((const uint16_t*)row)[x];unsigned r,g,b;
            if(format==RETRO_PIXEL_FORMAT_RGB565){r=(v>>11)&31;g=(v>>5)&63;b=v&31;g=g*255/63;}
            else {r=(v>>10)&31;g=((v>>5)&31)*255/31;b=v&31;}
            c=0xFF000000|(r*255/31<<16)|(g<<8)|(b*255/31);}
        pixels[y*w+x]=c;
    }
}
static void audio(int16_t l,int16_t r){(void)l;(void)r;}
static size_t batch(const int16_t *data,size_t count){(void)data;return count;}
static void poll(void){}
static int16_t input(unsigned port,unsigned device,unsigned index,unsigned id){
    (void)device;(void)index;
    if(port)return 0;
    const unsigned ids[8]={RETRO_DEVICE_ID_JOYPAD_UP,RETRO_DEVICE_ID_JOYPAD_DOWN,
        RETRO_DEVICE_ID_JOYPAD_LEFT,RETRO_DEVICE_ID_JOYPAD_RIGHT,RETRO_DEVICE_ID_JOYPAD_B,
        RETRO_DEVICE_ID_JOYPAD_A,RETRO_DEVICE_ID_JOYPAD_Y,RETRO_DEVICE_ID_JOYPAD_START};
    unsigned mask=0;
    for(unsigned e=0;e<event_count;e++)if(frame>=events[e].begin&&frame<events[e].end)mask|=events[e].mask;
    for(unsigned b=0;b<8;b++)if(id==ids[b])return (mask>>b)&1;
    return 0;
}
#define LOAD(name) FARPROC name##_p=GetProcAddress(dll,#name); if(!name##_p){fprintf(stderr,"Missing %s\n",#name);return 2;}
int main(int argc,char **argv){
    if(argc!=7){fprintf(stderr,"reference_capture <dll> <rom> <output-prefix> <pal|ntsc> <frames> <timeline>\n");return 2;}
    region=argv[4];unsigned limit=(unsigned)atoi(argv[5]);
    FILE *timeline=fopen(argv[6],"r");if(!timeline)return 2;
    char line[256];
    while(fgets(line,sizeof(line),timeline)){
        if(line[0]=='W'){
            if(write_count>=1024||sscanf(line,"W %u %x %x",&writes[write_count].frame,&writes[write_count].address,&writes[write_count].value)!=3)return 2;
            if(writes[write_count].address>65535||writes[write_count].value>255)return 2;
            write_count++;
        }else{
            if(event_count>=1024||sscanf(line,"%u %u %u",&events[event_count].begin,&events[event_count].end,&events[event_count].mask)!=3)return 2;
            event_count++;
        }
    }
    fclose(timeline);
    HMODULE dll=LoadLibraryA(argv[1]);if(!dll){fprintf(stderr,"DLL load error %lu\n",GetLastError());return 2;}
    LOAD(retro_set_environment);LOAD(retro_set_video_refresh);LOAD(retro_set_audio_sample);LOAD(retro_set_audio_sample_batch);LOAD(retro_set_input_poll);LOAD(retro_set_input_state);LOAD(retro_init);LOAD(retro_load_game);LOAD(retro_run);LOAD(retro_get_memory_data);LOAD(retro_get_memory_size);LOAD(retro_get_system_av_info);LOAD(retro_unload_game);LOAD(retro_deinit);
    ((void(*)(retro_environment_t))retro_set_environment_p)(environment);
    ((void(*)(retro_video_refresh_t))retro_set_video_refresh_p)(video);
    ((void(*)(retro_audio_sample_t))retro_set_audio_sample_p)(audio);
    ((void(*)(retro_audio_sample_batch_t))retro_set_audio_sample_batch_p)(batch);
    ((void(*)(retro_input_poll_t))retro_set_input_poll_p)(poll);
    ((void(*)(retro_input_state_t))retro_set_input_state_p)(input);
    ((void(*)(void))retro_init_p)();
    FILE *f=fopen(argv[2],"rb");if(!f)return 2;fseek(f,0,SEEK_END);long size=ftell(f);rewind(f);
    void *rom=malloc(size);if(!rom||fread(rom,1,size,f)!=(size_t)size)return 2;fclose(f);
    struct retro_game_info game={argv[2],rom,(size_t)size,NULL};
    if(!((bool(*)(const struct retro_game_info*))retro_load_game_p)(&game)){fprintf(stderr,"ROM load failed\n");return 3;}
    struct retro_system_av_info av;((void(*)(struct retro_system_av_info*))retro_get_system_av_info_p)(&av);
    printf("Reference region=%s fps=%.9f\n",region,av.timing.fps);
    char output[2048];
    for(frame=0;frame<limit;frame++){
        for(unsigned w=0;w<write_count;w++)if(writes[w].frame==frame){
            uint8_t* ram=((void*(*)(unsigned))retro_get_memory_data_p)(RETRO_MEMORY_SYSTEM_RAM);
            size_t n=((size_t(*)(unsigned))retro_get_memory_size_p)(RETRO_MEMORY_SYSTEM_RAM);
            if(n!=65536)return 2;
            ram[writes[w].address^1]=writes[w].value; // libretro host-endian words
        }
        ((void(*)(void))retro_run_p)();
        if((frame+1)%100==0||frame==limit-1){
            snprintf(output,sizeof(output),"%s-%u.png",argv[3],frame+1);png_write_argb(output,pixels,width,height,width);
            void *ram=((void*(*)(unsigned))retro_get_memory_data_p)(RETRO_MEMORY_SYSTEM_RAM);
            size_t n=((size_t(*)(unsigned))retro_get_memory_size_p)(RETRO_MEMORY_SYSTEM_RAM);
            snprintf(output,sizeof(output),"%s-%u.ram",argv[3],frame+1);f=fopen(output,"wb");if(!f)return 2;fwrite(ram,1,n,f);fclose(f);
            printf("Captured frame=%u size=%ux%u RAM=%zu\n",frame+1,width,height,n);
        }
    }
    ((void(*)(void))retro_unload_game_p)();((void(*)(void))retro_deinit_p)();free(rom);FreeLibrary(dll);return 0;
}
