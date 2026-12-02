#include <assert.h>
#include <stdint.h>
#include <stdio.h>
#include "genesis_bus.h"
#include "audio/event_queue.h"
uint8_t g_rom[0x400000],g_ram[0x10000],g_sndwatch[0x2000];
uint32_t g_audio_cycle_counter,g_68k_stamp_rebase;
unsigned long g_snd_frame;
unsigned g_snd_pcz;
unsigned g_snd_line;
uint64_t g_snd_mc;
void snd_trace_chip(int fm,int port,uint8_t value){(void)fm;(void)port;(void)value;}
uint32_t machine_z80_stamp(void){return 0;}
uint32_t machine_z80_pc(void){return 0;}
void glue_charge_68k_stall(uint32_t n){(void)n;}
void snd_trace_68k_write(uint16_t o,uint8_t old,uint8_t v,int b,int r){(void)o;(void)old;(void)v;(void)b;(void)r;}
void snd_trace_z80(uint16_t o,uint8_t v,int w){(void)o;(void)v;(void)w;}
void snd_trace_busreq(const char *s,int v){(void)s;(void)v;}
int main(void){
    static GenesisBus bus;static GVDP vdp;
    gvdp_init(&vdp);gbus_init(&bus,&vdp);
    assert(gbus_read8(&bus,0xA10001)==0xC0);
    assert((gvdp_peek_status(&vdp)&1)==1);
    assert((gvdp_read_control(&vdp)&1)==1);
    gbus_write16(&bus,0xFF0000,0x1234);
    assert(gbus_read16(&bus,0xFE0000)==0x1234);
    assert(gbus_peek16(&bus,0xE00000)==0x1234);
    gbus_write16(&bus,0xE12346,0xABCD);
    assert(gbus_read16(&bus,0xFF2346)==0xABCD);
    gbus_write8(&bus,0xFE2347,0x56);
    assert(gbus_read8(&bus,0xFF2347)==0x56);
    assert(gbus_peek8(&bus,0xE02346)==0xAB);
    assert(gbus_read16(&bus,0xDFFFFE)==0xFFFF);
    puts("All work-RAM mirror read/write paths pass.");return 0;
}
