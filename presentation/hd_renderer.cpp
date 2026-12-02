#include "hd_renderer.h"
#include "assets.h"
#include "scene_state.h"
#include "sprite_layers.h"
#include "story_text.h"
#include "options_menu.h"
#include "janken_text.h"
#include "item_menu.h"
#include "options_music.h"
#include "sound_bridge.h"
#include "app_config.h"
#include "widescreen.h"
#include "octopus_frame.h"
#include <algorithm>
#include <memory>
#include <stdexcept>
#include <cmath>
#include <string_view>
extern "C" {
#include "genesis_machine.h"
#include "genesis_dac.h"
#include "png_write.h"
#include "local_states.h"
#include "game_spec.h"
extern uint8_t g_ram[0x10000];
extern uint8_t g_rom[0x400000];
extern uint64_t g_frame_count;
}
namespace {
std::unique_ptr<ak::AssetStore> assets;
std::unique_ptr<ak::SpriteLayers> spriteLayers;
SDL_Texture *target=nullptr,*tiles=nullptr;
SDL_Texture *saveThumbnail=nullptr;
int sceneWidth=320,sceneLeft=0,targetWidth=0;
ak::WideTileHistory observedTiles;
ak::WideEdgeFade edgeFade;
int drawX(int x){return (x+sceneLeft)*4;}
std::vector<uint32_t> tilePixels(1024*512);
ak::SceneState previousScene;
ak::ObjectTileIndex objectTiles;
std::vector<ak::StoryGlyph> storyGlyphs;
std::unique_ptr<ak::JankenFont> jankenFont;
int mod(int a,int b){int r=a%b;return r<0?r+b:r;}
uint16_t vw(const GVDP&v,int a){return (v.vram[a&65535]<<8)|v.vram[(a+1)&65535];}
int tileCount(int n){return n==1?64:n==3?128:32;}
void updateTiles(SDL_Renderer*r,const GVDP&v){
    if(!tiles){
        tiles=SDL_CreateTexture(r,SDL_PIXELFORMAT_ARGB8888,SDL_TEXTUREACCESS_STREAMING,1024,512);
        SDL_SetTextureBlendMode(tiles,SDL_BLENDMODE_BLEND);
        // These tightly packed 8px cells have no filtering gutters. Inherit
        // smoothing only for the final output, never across native tile edges.
        SDL_SetTextureScaleMode(tiles,SDL_ScaleModeNearest);
    }
    for(int p=0;p<4;p++)for(int t=0;t<2048;t++){
        int cell=p*2048+t,dx=cell%128*8,dy=cell/128*8;
        for(int y=0;y<8;y++)for(int x=0;x<8;x++){
            int byte=v.vram[t*32+y*4+x/2],c=(x&1)?byte&15:byte>>4;
            tilePixels[(dy+y)*1024+dx+x]=c?genesis_dac_cram_to_argb(v.cram[p*16+c],0):0;
        }
    }
    SDL_UpdateTexture(tiles,nullptr,tilePixels.data(),4096);
}
void nativeTile(SDL_Renderer*r,int attr,int x,int y,SDL_BlendMode blend=SDL_BLENDMODE_BLEND){
    int cell=(attr&2047)+((attr>>13)&3)*2048;
    SDL_Rect src={cell%128*8,cell/128*8,8,8},dst={drawX(x),y*4,32,32};
    SDL_RendererFlip flip=SDL_RendererFlip(((attr&0x800)?SDL_FLIP_HORIZONTAL:0)|((attr&0x1000)?SDL_FLIP_VERTICAL:0));
    // Keep the live opaque silhouette beneath the painting. Generated art can
    // have transparent gaps where the ROM has solid black shadows or borders.
    // Palette index zero stays transparent; both passes share sprite priority
    // erasure/blending and the same flip, so holes cannot reveal a rear sprite.
    if(SDL_SetTextureBlendMode(tiles,blend)!=0)throw std::runtime_error(SDL_GetError());
    SDL_RenderCopyEx(r,tiles,&src,&dst,0,nullptr,flip);
    if(const auto* replacement=objectTiles.find(attr)){
        auto*t=assets->texture(assets->data.objects);
        src={replacement->x,replacement->y,32,32};
        if(SDL_SetTextureBlendMode(t,blend)!=0)throw std::runtime_error(SDL_GetError());
        SDL_RenderCopyEx(r,t,&src,&dst,0,nullptr,flip);return;
    }
}
void jankenLetter(SDL_Renderer*,const GVDP&,int,int,int,int,SDL_BlendMode,int);
void plane(SDL_Renderer*r,const GVDP&v,const ak::Round&level,const ak::SceneState&s,int p,int priority){
    int wt=tileCount(v.reg[16]&3),ht=tileCount((v.reg[16]>>4)&3);
    int base=p?((v.reg[4]&7)<<13):((v.reg[2]&0x38)<<10);
    int hbase=(v.reg[13]&63)<<10;
    int hs=vw(v,hbase+p*2)&1023,vs=v.vsram[p]&1023;
    // Work RAM can already contain next-frame movement. Align its unwrapped
    // world position to the scroll value actually delivered to the VDP.
    int scroll=ak::be16(g_ram,p?0xc254:0xc234);
    int delta=mod(scroll-hs+512,1024)-512;
    int camX=s.cameraX[p]+delta;
    int camY=s.cameraY+(mod(vs-s.cameraY+512,1024)-512);
    bool replaced[29][131]={};
    auto at=[&](int x,int y){return vw(v,base+2*(mod((y+vs)/8,ht)*wt+mod((x-hs)/8,wt)));};
    for(int y=-mod(vs,8);y<224;y+=8)for(int x=-mod(-hs,8)-((sceneLeft+7)/8)*8;x<sceneWidth-sceneLeft;x+=8){
        int gx=(x+((sceneLeft+7)/8)*8+7)/8,gy=(y+7)/8,attr=at(x,y);
        int wx=camX+x,wy=camY+y;
        bool inMap=wx>=0&&wy>=0&&wx<level.width&&wy<level.height&&mod(wx,8)==0&&mod(wy,8)==0;
        bool outside=x+8<=0||x>=320;
        int cell=inMap?(wy/8)*(level.width/8)+wx/8:0;
        if(outside){
            if(!inMap)continue;
            // Compiled maps mark interactive cells with bit 16 so they bypass
            // the static scenery chunks. It is metadata, not a VDP priority bit.
            // Retain the marker in the source identity below, but draw only the
            // actual 16-bit attribute through nativeTile and its HD object atlas.
            attr=observedTiles.get(p,cell,level.tiles[p][cell])&0xffff;
        }else if(inMap&&g_ram[0xc141]!=0xac&&!g_ram[0xc391]){
            // Dialogue panels are temporary screen content, not world edits
            // to remember when extending the map into widescreen margins.
            observedTiles.observe(p,cell,attr,level.tiles[p][cell]);
        }
        if(replaced[gy][gx]||(attr>>15)!=priority)continue;
        // Level-ending Janken and Game Over upload dialogue onto the
        // scrolling foreground plane, rather than the shop's VDP window.
        // Match complete live glyphs before replacing them; the ROM retains
        // control of appearance, palette, panel, priority and text lifetime.
        if((g_ram[0xc141]==0xac||g_ram[0xc391])&&p==0&&!outside&&x<312&&gy<28){
            std::array<int,4> attrs={attr,at(x+8,y),at(x,y+8),at(x+8,y+8)};
            if(int code=jankenFont->dialogue(v.vram,attrs)){
                uint32_t bg=genesis_dac_cram_to_argb(v.cram[((attr>>13)&3)*16+2],0);
                SDL_SetRenderDrawColor(r,(bg>>16)&255,(bg>>8)&255,bg&255,255);
                SDL_Rect box={drawX(x),y*4,64,64};SDL_RenderFillRect(r,&box);
                jankenLetter(r,v,code,attr,x,y,SDL_BLENDMODE_BLEND,64);
                replaced[gy][gx+1]=replaced[gy+1][gx]=replaced[gy+1][gx+1]=true;
                continue;
            }
        }
        bool known=inMap;
        if(known)known=level.tiles[p][(wy/8)*(level.width/8)+wx/8]==attr;
        int tile=attr&2047;
        // Animated source tiles are uploaded in three independently phased banks.
        if(known&&tile>=1140&&tile<1152){
            int bank=(tile-1140)/4,part=(tile-1140)%4;
            int phase=s.terrainPhase;
            // ROM $44D0 copies the current phase before advancing C503.
            // Read phase from uploaded pixels rather than imposing a host timer.
            const int source[3]={0x4508,0x4708,0x4908};
            bool found=false;
            for(int f=0;f<4;f++)if(std::equal(v.vram+tile*32,v.vram+tile*32+32,g_rom+source[bank]+f*128+part*32)){phase=f;found=true;break;}
            if(found){SDL_Rect src={phase*64+(part%2)*32,bank*64+(part/2)*32,32,32},dst={drawX(x),y*4,32,32};SDL_RenderCopy(r,assets->texture(assets->data.terrain),&src,&dst);continue;}
            known=false; // Animation atlas omits unknown uploads; retain live pixels.
        }
        if(known){
            SDL_Rect world={wx*4,wy*4,32,32};
            for(const auto&c:level.chunks){
                if(c.plane!=p||c.priority!=priority)continue;
                SDL_Rect bounds={c.x,c.y,c.w,c.h},overlap;
                if(!SDL_IntersectRect(&world,&bounds,&overlap))continue;
                SDL_Rect src={overlap.x-c.x+c.sx,overlap.y-c.y+c.sy,overlap.w,overlap.h};
                SDL_Rect dst={drawX(x)+overlap.x-world.x,y*4+overlap.y-world.y,overlap.w,overlap.h};
                SDL_RenderCopy(r,assets->texture(c.file),&src,&dst);
            }
        }else nativeTile(r,attr,x,y);
    }
}
struct Sat {int x,y,size,attr;};
struct Replacement {const ak::SpriteFrame* frame;int x,y,priority,index;unsigned slot;bool extended=false;};
bool octopusActor(const ak::Actor& actor){return (actor.frame&0xffffff)==0xffc31c&&g_ram[0xd000+actor.slot*64]==0x88;}
void drawWideSprite(SDL_Renderer*r,SDL_Texture*t,const SDL_Rect&src,const SDL_Rect&dst,SDL_BlendMode blend,unsigned alpha,bool extended,SDL_RendererFlip flip=SDL_FLIP_NONE){
    if(SDL_SetTextureBlendMode(t,blend)!=0)throw std::runtime_error(SDL_GetError());
    SDL_SetTextureAlphaMod(t,255);
    auto draw=[&](){if(flip==SDL_FLIP_NONE)SDL_RenderCopy(r,t,&src,&dst);else SDL_RenderCopyEx(r,t,&src,&dst,0,nullptr,flip);};
    if(sceneWidth==320||(!extended&&alpha==255)){draw();return;}
    // Keep the native play area fully opaque and exact. Only the extra margins
    // receive the short arrival fade; display-only actors cannot enter the core.
    if(!extended){SDL_Rect core={sceneLeft*4,0,1280,896};SDL_RenderSetClipRect(r,&core);draw();}
    SDL_SetTextureAlphaMod(t,Uint8(alpha));
    for(SDL_Rect margin: {SDL_Rect{0,0,sceneLeft*4,896},SDL_Rect{(sceneLeft+320)*4,0,(sceneWidth-sceneLeft-320)*4,896}})
        if(margin.w>0){SDL_RenderSetClipRect(r,&margin);draw();}
    SDL_RenderSetClipRect(r,nullptr);SDL_SetTextureAlphaMod(t,255);
}
void jankenBackground(SDL_Renderer*r){
    auto*t=assets->texture(assets->data.janken);
    int w,h;SDL_QueryTexture(t,nullptr,nullptr,&w,&h);
    // Register the painted floor to the ROM's fixed actor baseline (y=176).
    int floor=h*793/1049;
    SDL_Rect src={0,0,w,floor},dst={0,0,1280,704};
    if(sceneWidth==320)SDL_RenderCopy(r,t,&src,&dst);
    else{
        // Keep the side curtains at their painted scale, moving them to the
        // edges. Only the central green backdrop and valance expand.
        const int edge=w/10;
        src={0,0,edge,floor};dst={0,0,128,704};SDL_RenderCopy(r,t,&src,&dst);
        src={edge,0,w-2*edge,floor};dst={128,0,targetWidth-256,704};SDL_RenderCopy(r,t,&src,&dst);
        src={w-edge,0,edge,floor};dst={targetWidth-128,0,128,704};SDL_RenderCopy(r,t,&src,&dst);
    }
    // Repeat the audience/floor strip in the extra margins instead of widening
    // its figures. The original central strip stays aligned to the live stage.
    src={0,floor,w,h-floor};
    for(int x=mod(drawX(0),1280)-1280;x<targetWidth;x+=1280){
        dst={x,704,1280,192};SDL_RenderCopy(r,t,&src,&dst);
    }
    // The prize and cheering figures remain live sprites above this plinth.
    SDL_SetRenderDrawColor(r,104,43,66,255);SDL_Rect box={drawX(128),512,256,192};SDL_RenderFillRect(r,&box);
    for(int y=0;y<184;y++){
        SDL_SetRenderDrawColor(r,238-y/5,131-y/6,162-y/7,255);
        SDL_RenderDrawLine(r,drawX(130),516+y,drawX(0)+759,516+y);
    }
    SDL_SetRenderDrawColor(r,255,217,115,255);SDL_Rect rim={drawX(128),512,256,8};SDL_RenderFillRect(r,&rim);
    rim={drawX(128),696,256,8};SDL_RenderFillRect(r,&rim);
}
void jankenLetter(SDL_Renderer*r,const GVDP&v,int code,int attr,int x,int y,SDL_BlendMode blend=SDL_BLENDMODE_BLEND,int size=64){
    auto*t=assets->texture(assets->data.story);
    uint32_t color=genesis_dac_cram_to_argb(v.cram[((attr>>13)&3)*16+1],0);
    Uint8 light=Uint8(std::max({(color>>16)&255,(color>>8)&255,color&255}));
    SDL_SetTextureColorMod(t,light,light,light);SDL_SetTextureBlendMode(t,blend);
    SDL_Rect src={code%16*64,code/16*64,64,64},dst={drawX(x),y*4,size,size};
    SDL_RenderCopy(r,t,&src,&dst);
}
void jankenWindow(SDL_Renderer*r,const GVDP&v,int priority){
    const int base=(v.reg[3]&0x3c)<<10;
    bool replaced[28][40]={};
    // ROM $4EE4 selects a full-screen H40 window. $600..$662 are the
    // static theatre; lower tiles contain live dialogue, borders and choices.
    for(int y=0;y<28;y++)for(int x=0;x<40;x++){
        int attr=vw(v,base+y*128+x*2),tile=attr&2047;
        if(replaced[y][x]||(attr>>15)!=priority)continue;
        if(x<39&&y<27){
            int a=base+y*128+x*2;
            std::array<int,4> attrs={attr,vw(v,a+2),vw(v,a+128),vw(v,a+130)};
            if(int code=jankenFont->dialogue(v.vram,attrs)){
                uint32_t bg=genesis_dac_cram_to_argb(v.cram[((attr>>13)&3)*16+2],0);
                SDL_SetRenderDrawColor(r,(bg>>16)&255,(bg>>8)&255,bg&255,255);
                SDL_Rect box={drawX(x*8),y*32,64,64};SDL_RenderFillRect(r,&box);
                jankenLetter(r,v,code,attr,x*8,y*8);
                replaced[y][x+1]=replaced[y+1][x]=replaced[y+1][x+1]=true;
                continue;
            }
        }
        if((attr>>15)==priority&&(tile<0x600||tile>0x662))nativeTile(r,attr,x*8,y*8);
    }
}
void drawRoundStart(SDL_Renderer*,const GVDP&);
void drawScene(SDL_Renderer*r,const GVDP&v,const ak::Round&level,const ak::SceneState&s){
    // Gameplay and Janken share the live currency font uploads.
    if(!jankenFont)jankenFont=std::make_unique<ak::JankenFont>(g_rom);
    objectTiles.update(level.objects,v.vram);
    updateTiles(r,v);
    std::vector<Sat> sat;std::vector<Replacement> hd;bool used[80]={},matched[80]={};
    const bool wideStage=sceneWidth>320&&(s.kind==ak::SceneKind::Gameplay||s.kind==ak::SceneKind::Demo);
    std::array<unsigned,80> opacity;opacity.fill(255);
    if(wideStage){
        edgeFade.begin(g_frame_count,s.round);
        // Track lifetime independently of the ROM's blink/visibility flag.
        // A hidden animation frame is not a newly spawned object on reappearance.
        for(unsigned slot=0;slot<70;slot++){
            unsigned a=0xd000+slot*64;if(!g_ram[a])continue;
            int x=int16_t(ak::be16(g_ram,a+24))-128;
            opacity[slot]=edgeFade.opacity(slot,g_ram[a],g_frame_count,slot!=0&&!(g_ram[a+2]&1)&&(x<24||x>296));
        }
    }
    int base=(v.reg[5]&0x7e)<<9,index=0;
    for(int n=0;n<80;n++){
        int a=base+index*8;
        sat.push_back({(vw(v,a+6)&511)-128,(vw(v,a)&511)-128,v.vram[(a+2)&65535],vw(v,a+4)});
        index=v.vram[(a+3)&65535]&127;if(!index||index>=80)break;
    }
    auto actors=s.actors;
    if(previousScene.round==s.round&&previousScene.kind==s.kind)
        actors.insert(actors.end(),previousScene.actors.begin(),previousScene.actors.end());
    for(const auto&actor:actors){
        std::array<const ak::SpriteFrame*,6> candidates{};int count=0;
        if(octopusActor(actor)){
            // RAM can already hold the next mouth/head pose. Match the actual
            // complete SAT group against the six known bodies before replacing.
            for(const auto& frame:assets->data.octopusFrames)candidates[count++]=&frame;
        }else{
            auto f=assets->data.frames.find(actor.frame);if(f==assets->data.frames.end())continue;
            candidates[count++]=&f->second;
        }
        for(int candidate=0;candidate<count;candidate++){
            const auto &frame=*candidates[candidate];
            if(frame.file.empty()&&s.kind!=ak::SceneKind::Janken)continue;
            std::vector<int> matches;
            for(const auto&p:frame.pieces){
                int found=-1,attr=p.attr|(int(actor.attributes)<<8);
                for(int i=0;i<int(sat.size());i++)if(!used[i]&&std::find(matches.begin(),matches.end(),i)==matches.end()){
                    auto&a=sat[i];if(a.x==actor.x+p.x&&a.y==actor.y+p.y&&a.size==p.size&&a.attr==attr){found=i;break;}
                }
                if(found<0){matches.clear();break;}matches.push_back(found);
            }
            if(matches.empty())continue;
            int priority=sat[matches[0]].attr>>15;
            if(std::any_of(matches.begin(),matches.end(),[&](int i){return (sat[i].attr>>15)!=priority;}))continue;
            for(int i:matches)used[i]=true;
            matched[actor.slot]=true;
            hd.push_back({&frame,actor.x,actor.y,priority,*std::min_element(matches.begin(),matches.end()),actor.slot});
            break;
        }
    }
    int drawCount=int(sat.size());
    std::vector<int> drawOrder;for(int i=0;i<drawCount;i++)drawOrder.push_back(i);
    if(wideStage)for(const auto& current:s.actors){
        if(matched[current.slot]||current.slot==0||(current.flags&1))continue;
        // ROM $393A..$3948 excludes live actors outside x=-32..352 from SAT.
        // They still update in RAM. Render known frames beyond that draw cutoff
        // without adding sprites to the guest VDP or changing object activation.
        const ak::Actor* actor=&current;
        if(previousScene.round==s.round&&previousScene.kind==s.kind)
            for(const auto& old:previousScene.actors)if(old.slot==current.slot){actor=&old;break;}
        if((actor->x>=-32&&actor->x<=352)||actor->y< -16||actor->y>288)continue;
        const ak::SpriteFrame* extendedFrame=nullptr;
        if(octopusActor(*actor)){
            int pose=ak::octopusFrameIndex(g_ram+0xc31c,g_rom);
            if(pose>=0)extendedFrame=&assets->data.octopusFrames[pose];
        }else{
            auto found=assets->data.frames.find(actor->frame);
            if(found!=assets->data.frames.end())extendedFrame=&found->second;
        }
        if(!extendedFrame||extendedFrame->file.empty()||extendedFrame->pieces.empty())continue;
        const auto& frame=*extendedFrame;
        int priority=(frame.pieces[0].attr|(int(actor->attributes)<<8))>>15;
        if(std::any_of(frame.pieces.begin(),frame.pieces.end(),[&](const auto&p){return ((p.attr|(int(actor->attributes)<<8))>>15)!=priority;}))continue;
        int before=int(sat.size());
        for(const auto& existing:hd)if(!existing.extended&&existing.slot>actor->slot)before=(std::min)(before,existing.index);
        // Insert between matched native actor slots, preserving their SAT order.
        // This keeps overlap ownership stable as an actor crosses the cutoff.
        auto insertion=before==int(sat.size())?drawOrder.end():std::find(drawOrder.begin(),drawOrder.end(),before);
        drawOrder.insert(insertion,drawCount);
        hd.push_back({&frame,actor->x,actor->y,priority,drawCount++,actor->slot,true});
    }
    if(!spriteLayers)spriteLayers=std::make_unique<ak::SpriteLayers>(r,sceneWidth*4,896);
    spriteLayers->begin();
    for(auto order=drawOrder.rbegin();order!=drawOrder.rend();++order){
            int i=*order;
            for(const auto&h:hd)if(h.index==i){
                if(h.frame->file.empty())continue;
                SDL_Rect dst={drawX(h.x)-h.frame->pivotX,h.y*4-h.frame->pivotY,
                    h.frame->drawWidth?h.frame->drawWidth:h.frame->rect.w,
                    h.frame->drawHeight?h.frame->drawHeight:h.frame->rect.h};
                auto*t=assets->texture(h.frame->file);
                spriteLayers->draw(h.priority,[&](SDL_BlendMode blend){
                    if(h.frame->flipTop){
                        // The ROM turns the head while retaining the lower body.
                        SDL_Rect src=h.frame->rect,part=dst;
                        src.h=h.frame->flipTop;part.h=dst.h*src.h/h.frame->rect.h;
                        drawWideSprite(r,t,src,part,blend,opacity[h.slot],h.extended,SDL_FLIP_HORIZONTAL);
                        src.y+=src.h;src.h=h.frame->rect.h-src.h;part.y+=part.h;part.h=dst.h-part.h;
                        drawWideSprite(r,t,src,part,blend,opacity[h.slot],h.extended);
                    }else drawWideSprite(r,t,h.frame->rect,dst,blend,opacity[h.slot],h.extended);
                });
            }
            if(i>=int(sat.size()))continue;
            auto &a=sat[i];if(used[i])continue;
            if((s.kind==ak::SceneKind::Janken||g_ram[0xc391])&&jankenFont->push(v.vram,a.attr,a.size)){
                spriteLayers->draw(a.attr>>15,[&](SDL_BlendMode blend){
                    const char* text="PUSH";
                    for(int c=0;c<4;c++)jankenLetter(r,v,ak::menuGlyph(text[c]),a.attr,a.x+c*8,a.y,blend,32);
                });
                continue;
            }
            // The counter packs one or two 16x16 characters into each sprite,
            // using relocated font uploads and a high flag in the size byte.
            // ROM $9E60 anchors the gameplay HUD at (192,8), with the two
            // packed digit sprites at x=208 and x=240. Restrict stage matching
            // to those positions, then validate the actual uploaded pixels.
            const bool gameplayMoney=a.y==8&&(a.x==192||a.x==208||a.x==240);
            auto money=(s.kind==ak::SceneKind::Janken||gameplayMoney)?jankenFont->money(v.vram,a.attr,a.size):std::array<int,2>{};
            spriteLayers->draw(a.attr>>15,[&](SDL_BlendMode blend){
            for(int cell=0;cell<2;cell++)if(money[cell])
                jankenLetter(r,v,money[cell],a.attr,a.x+cell*16,a.y,blend);
            int w=((a.size>>2)&3)+1,h=(a.size&3)+1;
            for(int y=0;y<h;y++)for(int x=0;x<w;x++){
                if(money[x/2])continue;
                int tx=(a.attr&0x800)?w-1-x:x,ty=(a.attr&0x1000)?h-1-y:y;
                int attr=(a.attr&0xf800)|(((a.attr&2047)+tx*h+ty)&2047);
                nativeTile(r,attr,a.x+x*8,a.y+y*8,blend);
            }
            });
    }
    spriteLayers->finish();
    if(s.kind==ak::SceneKind::RoundStart){
        drawRoundStart(r,v);spriteLayers->present(0);spriteLayers->present(1);return;
    }
    if(s.kind==ak::SceneKind::Janken){
        jankenBackground(r);jankenWindow(r,v,0);spriteLayers->present(0);
        jankenWindow(r,v,1);spriteLayers->present(1);return;
    }
    plane(r,v,level,s,1,0);plane(r,v,level,s,0,0);spriteLayers->present(0);
    plane(r,v,level,s,1,1);plane(r,v,level,s,0,1);spriteLayers->present(1);
}
bool openingStoryReady(const GVDP&v){
    if((v.reg[2]&0x38)!=0x30||v.reg[16]!=0x11||(v.reg[11]&7)!=0||
       (v.reg[12]&7)!=1||v.vsram[0]!=v.vsram[1])return false;
    if(storyGlyphs.empty())storyGlyphs=ak::openingStory(g_rom);
    return ak::storyFontMatches(g_rom,v.vram)&&ak::storyMapMatches(storyGlyphs,g_rom,v.vram,v.vsram[0]);
}
void drawOpeningStory(SDL_Renderer*r,const GVDP&v){
    SDL_SetRenderDrawColor(r,0,0,0,255);SDL_RenderClear(r);
    auto* texture=assets->texture(assets->data.story);
    // Follow the original palette fade while retaining the gold artwork's hue.
    uint32_t color=genesis_dac_cram_to_argb(v.cram[1],0);
    Uint8 light=Uint8(std::max({(color>>16)&255,(color>>8)&255,color&255}));
    SDL_SetTextureColorMod(texture,light,light,light);
    for(const auto& g:storyGlyphs){
        int y=g.y-v.vsram[0];if(y>=224||y+16<=0)continue;
        SDL_Rect src={int(g.code%16)*64,int(g.code/16)*64,64,64};
        SDL_Rect dst={g.x*4,y*4,64,64};SDL_RenderCopy(r,texture,&src,&dst);
    }
}
void menuText(SDL_Renderer*r,std::string_view text,int x,int y,int size){
    auto*t=assets->texture(assets->data.story);
    SDL_SetTextureColorMod(t,255,255,255);
    for(char c:text){
        int code=ak::menuGlyph(c);
        if(code){SDL_Rect src={code%16*64,code/16*64,64,64},dst={x,y,size,size};SDL_RenderCopy(r,t,&src,&dst);}
        x+=size;
    }
}
void roundedFill(SDL_Renderer*r,SDL_Rect box,int radius,SDL_Color color){
    SDL_SetRenderDrawColor(r,color.r,color.g,color.b,color.a);
    for(int y=0;y<box.h;y++){
        int dy=y<radius?radius-y-1:y>=box.h-radius?y-(box.h-radius):0;
        int inset=dy?radius-int(std::sqrt(double(radius*radius-dy*dy))):0;
        SDL_RenderDrawLine(r,box.x+inset,box.y+y,box.x+box.w-1-inset,box.y+y);
    }
}
void menuPanel(SDL_Renderer*r,SDL_Rect box){
    SDL_Rect shadow={box.x+5,box.y+7,box.w,box.h};
    roundedFill(r,shadow,16,{3,19,28,255});
    roundedFill(r,box,16,{242,190,82,255});
    SDL_Rect inner={box.x+3,box.y+3,box.w-6,box.h-6};
    roundedFill(r,inner,13,{9,62,68,255});
    SDL_SetRenderDrawColor(r,22,94,96,255);
    SDL_RenderDrawLine(r,box.x+18,box.y+5,box.x+box.w-19,box.y+5);
}
void menuPointer(SDL_Renderer*r,int x,int y,int size){
    // Smooth geometric selection arrow, independent of the original hand pixels.
    SDL_SetRenderDrawColor(r,255,215,108,255);
    for(int i=0;i<size;i++)SDL_RenderDrawLine(r,x+i,y+i/2,x+i,y+size-1-i/2);
}
void drawTitleMenu(SDL_Renderer*r,int width,int height){
    int selection=ak::be16(g_ram,0xc150);
    if(selection!=0xfffe&&selection!=0xfffd)return;
    float scale=(std::min)(width/1280.0f,height/896.0f);
    int panelW=(std::max)(int(width*.32f),int(396*scale));
    int panelH=(std::max)(int(height*.095f),int(76*scale));
    int cx=width/2,cy=height/2,left=cx-panelW/2;
    // Cover the artwork's baked-in PRESS START at any aspect ratio. Text and
    // cursor use a uniform scale independent of the full-window background.
    menuPanel(r,{left,cy-panelH/2,panelW,panelH});
    int top=cy-int(32*scale),rowH=(std::max)(1,int(32*scale));
    int y=top+(selection==0xfffd?rowH:0),inset=int(12*scale);
    roundedFill(r,{left+inset,y,panelW-2*inset,rowH},(std::max)(1,int(8*scale)),{20,106,106,255});
    menuPointer(r,left+int(40*scale),y+int(6*scale),(std::max)(1,int(20*scale)));
    int font=(std::max)(1,int(30*scale));
    menuText(r,"START",cx-5*font/2,top,font);
    menuText(r,"OPTIONS",cx-7*font/2,top+rowH,font);
    std::string_view help="UP OR DOWN SELECT    ENTER CONFIRM";
    int small=(std::max)(1,int(22*scale)),helpW=int(help.size())*small;
    int helpY=cy+panelH/2+int(20*scale),pad=(std::max)(3,int(10*scale));
    roundedFill(r,{cx-helpW/2-pad,helpY-pad,helpW+2*pad,small+2*pad},pad,{9,62,68,255});
    menuText(r,help,cx-helpW/2,helpY,small);
}
void drawTitle(SDL_Renderer*r,int width,int height){
    auto*t=assets->texture(assets->data.title);
    SDL_SetTextureColorMod(t,255,255,255);
    SDL_SetTextureScaleMode(t,g_app_config.linear_filter?SDL_ScaleModeLinear:SDL_ScaleModeNearest);
    SDL_Rect dst={0,0,width,height};SDL_RenderCopy(r,t,nullptr,&dst);
    drawTitleMenu(r,width,height);
}
void drawRoundStart(SDL_Renderer*r,const GVDP&v){
    SDL_SetRenderDrawColor(r,4,27,34,255);SDL_RenderClear(r);
    auto*title=assets->texture(assets->data.title);
    SDL_SetTextureColorMod(title,28,48,52);
    SDL_Rect backdrop={0,88,targetWidth,720};SDL_RenderCopy(r,title,nullptr,&backdrop);
    SDL_SetTextureColorMod(title,255,255,255);
    menuPanel(r,{128,136,targetWidth-256,608});
    // The ROM writes the stage name, progress markers and spare-life count
    // into plane A. Read those live cells, including blanks and digit changes,
    // instead of guessing the displayed contents from the stage selector.
    const int base=(v.reg[2]&0x38)<<10,wt=tileCount(v.reg[16]&3);
    auto at=[&](int x,int y){return vw(v,base+2*(y*wt+x));};
    bool replaced[28][40]={};
    for(int y=0;y<28;y++)for(int x=0;x<40;x++){
        if(replaced[y][x])continue;
        int attr=at(x,y);if(!(attr&2047))continue;
        if(x<39&&y<27){
            std::array<int,4> attrs={attr,at(x+1,y),at(x,y+1),at(x+1,y+1)};
            if(int code=jankenFont->match(v.vram,attrs,0)){
                jankenLetter(r,v,code,attr,x*8,y*8);
                replaced[y][x+1]=replaced[y+1][x]=replaced[y+1][x+1]=true;
                continue;
            }
            if(attrs==std::array<int,4>{0x220,0xa20,0x221,0xa21}){
                const auto&rice=assets->data.frames.at(0x39f90);
                // The registered atlas has transparent padding around a 16x16
                // rice ball. Crop to its native bounds for the progress icons.
                SDL_Rect src={rice.rect.x+rice.pivotX-32,rice.rect.y+rice.pivotY-64,64,64};
                SDL_Rect dst={drawX(x*8),y*32,64,64};
                SDL_RenderCopy(r,assets->texture(rice.file),&src,&dst);
                replaced[y][x+1]=replaced[y+1][x]=replaced[y+1][x+1]=true;
                continue;
            }
        }
        if((attr&0x1fff)==0xc4)menuText(r,"X",drawX(x*8),y*32,32);
        else nativeTile(r,attr,x*8,y*8);
    }
}
void drawMusicOption(SDL_Renderer*r){
    if(g_ram[0xd024]!=0||g_ram[0xd000]!=0x62)return;
    for(int i=1;i<=2;i++){
        int y=710+(i-1)*56;menuPanel(r,{384,y,512,48});
        if(ak_options_extra_focus()==i){
            roundedFill(r,{392,y+6,496,36},9,{20,106,106,255});
            menuPointer(r,400,y+14,20);
        }
        menuText(r,i==2?"GRAPHICS":ak_audio_enabled()?"MUSIC  REMIXED":"MUSIC  ORIGINAL",440,y+12,26);
    }
}
void drawOptions(SDL_Renderer*r,const GVDP&v){
    SDL_SetRenderDrawColor(r,4,27,34,255);SDL_RenderClear(r);
    auto*title=assets->texture(assets->data.title);
    SDL_SetTextureColorMod(title,42,65,70);
    SDL_Rect backdrop={0,88,1280,720};SDL_RenderCopy(r,title,nullptr,&backdrop);
    SDL_SetTextureColorMod(title,255,255,255);
    menuText(r,"OPTIONS",500,34,40);
    // Keep the ROM's panel layering and text positions, including submenus,
    // NO CREDITS and all twenty sound-test entries. This only reads VRAM.
    for(int base:{(v.reg[4]&7)<<13,(v.reg[2]&0x38)<<10}){
        auto plane=ak::optionsPlane(v.vram,base,tileCount(v.reg[16]&3));
        for(const auto&p:plane.panels)menuPanel(r,{p.x,p.y,p.w,p.h});
        for(const auto&g:plane.letters)menuText(r,std::string_view(&g.value,1),g.x,g.y,32);
    }
    if(g_ram[0xd000]==0x62&&!ak_options_extra_focus()){
        int x=(ak::be16(g_ram,0xd018)-128)*4;
        int y=(ak::be16(g_ram,0xd014)-128)*4;
        menuPointer(r,x+8,y+4,28);
    }
    const bool sound=g_ram[0xd024]==4;
    drawMusicOption(r);
    menuText(r,ak_options_music_focused()?"LEFT OR RIGHT CHANGE MUSIC   Z OR C TOGGLE":"ARROWS SELECT   Z OR C CONFIRM   ENTER EXIT",189,828,22);
    std::string_view help=ak_options_music_focused()?"UP TO EXIT   X BACK   ENTER LEAVE OPTIONS":sound?"CHOOSE EXIT TO RETURN FROM SOUND TEST":"X BACK";
    menuText(r,help,(1280-int(help.size())*22)/2,862,22);
}
void drawGraphicsSettings(SDL_Renderer*r){
    SDL_SetRenderDrawColor(r,4,27,34,255);SDL_RenderClear(r);
    auto*title=assets->texture(assets->data.title);SDL_SetTextureColorMod(title,28,48,52);
    SDL_Rect backdrop={0,88,1280,720};SDL_RenderCopy(r,title,nullptr,&backdrop);SDL_SetTextureColorMod(title,255,255,255);
    menuText(r,"GRAPHICS",464,80,44);menuPanel(r,{144,196,992,528});
    const char*labels[]={"RESOLUTION","DISPLAY","FILTERING","WIDESCREEN","APPLY","BACK"};
    const int rows[]={230,305,380,455,550,640};
    for(int i=0;i<6;i++){
        if(ak_graphics_settings_row()==i){roundedFill(r,{168,rows[i]-10,944,64},10,{20,106,106,255});menuPointer(r,184,rows[i]+5,26);}
        menuText(r,labels[i],240,rows[i],30);
        if(i<4)menuText(r,ak_graphics_settings_value(i),648,rows[i]+2,28);
    }
    std::string_view status=ak_graphics_settings_status();
    if(!status.empty())menuText(r,status,(1280-int(status.size())*24)/2,752,24);
    else menuText(r,"FULLSCREEN USES DESKTOP RESOLUTION",244,752,24);
    menuText(r,"LEFT RIGHT CHANGE   Z OR C CONFIRM",244,814,24);
    menuText(r,"APPLY SAVES   X BACK   ENTER LEAVE OPTIONS",200,856,22);
}
bool itemMenuReady(const GVDP&v){
    if((v.reg[18]&0x9f)!=28||(v.reg[12]&1)==0)return false;
    auto counts=ak::itemMenuCounts(v.vram,g_rom,(v.reg[3]&0x3c)<<10);
    return std::all_of(counts.begin(),counts.end(),[](int n){return n>=0;});
}
void drawItemMenu(SDL_Renderer*r,const GVDP&v){
    SDL_SetRenderDrawColor(r,4,27,34,255);SDL_RenderClear(r);
    auto*title=assets->texture(assets->data.title);
    SDL_SetTextureColorMod(title,28,48,52);
    SDL_Rect backdrop={0,88,1280,720};SDL_RenderCopy(r,title,nullptr,&backdrop);
    SDL_SetTextureColorMod(title,255,255,255);
    menuPanel(r,{64,56,800,120});menuText(r,"PICK ONE",224,88,56);
    menuPanel(r,{928,56,288,120});menuText(r,"EXIT",992,96,40);
    auto counts=ak::itemMenuCounts(v.vram,g_rom,(v.reg[3]&0x3c)<<10);
    auto*icons=assets->texture(assets->data.itemMenu);
    int w,h;SDL_QueryTexture(icons,nullptr,nullptr,&w,&h);
    // These coordinates preserve the ROM's 4x2 layout. The life card is a
    // counter; selections 2..8 are items and selection 1 is Exit.
    const int selection=g_ram[0xe140]==0x5d?g_ram[0xe164]:0;
    bool equipped[8]={};
    // $5C70..$5DAE move four separate equipped-marker actors. Off-screen
    // markers mean unequipped; use their live position/visibility and item ID.
    for(unsigned a=0xe180;a<=0xe240;a+=64){
        int item=g_ram[a+0x24],x=int16_t(ak::be16(g_ram,a+24))-128;
        if(g_ram[a]&&!(g_ram[a+2]&0x40)&&ak::be32(g_ram,a+6)&&x>=0&&x<320&&item>=2&&item<=8)
            equipped[item-1]=true;
    }
    for(int i=0;i<8;i++){
        int x=64+(i%4)*296,y=224+(i/4)*280;
        menuPanel(r,{x,y,264,252});
        if(selection==i+1&&i>0)roundedFill(r,{x+8,y+8,248,236},12,{20,106,106,255});
        SDL_Rect src={i%4*w/4,i/4*h/2,(i%4+1)*w/4-i%4*w/4,(i/4+1)*h/2-i/4*h/2};
        SDL_Rect dst={x+36,y+8,192,192};SDL_RenderCopy(r,icons,&src,&dst);
        std::string count="X ";count+=char('0'+counts[i]);
        menuText(r,count,x+148,y+202,34);
        if(equipped[i]){roundedFill(r,{x+12,y+204,88,32},8,{42,123,109,255});menuText(r,"ON",x+29,y+208,24);}
    }
    // Reuse the HD Janken pointing hand, following the cursor actor's blink.
    if(selection>=1&&selection<=8&&!(g_ram[0xe142]&0x40)&&ak::be32(g_ram,0xe146)){
        int x=selection==1?936:64+((selection-1)%4)*296;
        int y=selection==1?118:248+((selection-1)/4)*280;
        const auto&hand=assets->data.frames.at(0x52ee);
        SDL_Rect dst={x-24,y-24,80,54};SDL_RenderCopy(r,assets->texture(hand.file),&hand.rect,&dst);
    }
    menuText(r,"ARROWS SELECT   Z X OR C EQUIP   ENTER RESUME",124,822,24);
    // Follow the native palette fade as the menu opens/closes.
    unsigned light=0;
    for(int i=0;i<16;i++){
        auto c=genesis_dac_cram_to_argb(v.cram[i],0);
        light=std::max({light,(c>>16)&255,(c>>8)&255,c&255});
    }
    if(light<255){
        SDL_SetRenderDrawBlendMode(r,SDL_BLENDMODE_BLEND);SDL_SetRenderDrawColor(r,0,0,0,255-light);
        SDL_RenderFillRect(r,nullptr);SDL_SetRenderDrawBlendMode(r,SDL_BLENDMODE_NONE);
    }
}
}
extern "C" int ak_present(SDL_Renderer*r){
    sceneLeft=0;sceneWidth=320;
    observedTiles.begin(g_ram[0xc141],ak::be16(g_ram,0xfe0a));
    if(!ak_graphics_hd()&&!ak_graphics_settings_opened()){previousScene={};return 0;}
    try{
        if(!assets)assets=std::make_unique<ak::AssetStore>(r);
        int round=ak::be16(g_ram,0xfe0a);
        if(round<0||round>=int(assets->data.rounds.size()))return 0;
        const auto&level=assets->data.rounds[round];
        auto scene=ak::captureScene(g_ram,level.width);
        const auto &v=g_machine.vdp;
        const bool story=g_ram[0xc141]==0xa0;
        const bool options=g_ram[0xc141]==0xa8;
        const bool items=g_ram[0xc141]==0x9c;
        const bool roundStart=scene.kind==ak::SceneKind::RoundStart;
        if((scene.kind==ak::SceneKind::Unknown&&!story&&!options&&!items)||!(v.reg[1]&0x40))return 0;
        if(story&&!openingStoryReady(v))return 0;
        if(items&&!itemMenuReady(v))return 0;
        if(roundStart&&(!ak::storyFontMatches(g_rom,v.vram)||(v.reg[2]&0x38)!=0x30||
           (v.reg[11]&7)!=0||(v.reg[12]&7)!=1||v.vsram[0]!=0))return 0;
        if(scene.kind==ak::SceneKind::Janken){
            if((v.reg[18]&0x9f)!=28||(v.reg[12]&1)==0)return 0;
        }else if(!story&&!options&&!items&&!roundStart&&scene.kind!=ak::SceneKind::Title&&(scene.mapSource!=level.mapSource||(v.reg[11]&7)!=0||(v.reg[12]&6)!=0))return 0;
        assets->nextFrame();
        if(g_app_config.adaptive_widescreen&&(roundStart||scene.kind==ak::SceneKind::Janken)){
            int w,h;SDL_GetRendererOutputSize(r,&w,&h);
            // Cards and theatres have no map boundaries. Expand their scenery
            // while centering the live content at its unchanged scale.
            if(h>0)sceneWidth=std::clamp(int(std::lround(224.0*w/h)),320,1024);
            sceneLeft=(sceneWidth-320)/2;
        }
        if(g_app_config.adaptive_widescreen&&(scene.kind==ak::SceneKind::Gameplay||scene.kind==ak::SceneKind::Demo)){
            int w,h;SDL_GetRendererOutputSize(r,&w,&h);
            auto view=ak::wideView(w,h,level.width,scene.cameraX[0]);sceneWidth=view.width;sceneLeft=view.left;
        }
        if(targetWidth!=sceneWidth*4){SDL_DestroyTexture(target);target=nullptr;spriteLayers.reset();targetWidth=sceneWidth*4;}
        if(!target)target=SDL_CreateTexture(r,SDL_PIXELFORMAT_ARGB8888,SDL_TEXTUREACCESS_TARGET,targetWidth,896);
        if(!target)throw std::runtime_error(SDL_GetError());
        SDL_SetTextureScaleMode(target,g_app_config.linear_filter?SDL_ScaleModeLinear:SDL_ScaleModeNearest);
        int lw,lh;SDL_RenderGetLogicalSize(r,&lw,&lh);
        SDL_SetRenderTarget(r,target);SDL_RenderSetLogicalSize(r,0,0);SDL_RenderSetLogicalSize(r,targetWidth,896);
        uint32_t back=genesis_dac_cram_to_argb(v.cram[v.reg[7]&63],0);
        SDL_SetRenderDrawColor(r,(back>>16)&255,(back>>8)&255,back&255,255);SDL_RenderClear(r);
        if(story)drawOpeningStory(r,v);
        else if(options){if(ak_graphics_settings_opened())drawGraphicsSettings(r);else drawOptions(r,v);}
        else if(items)drawItemMenu(r,v);
        else if(scene.kind==ak::SceneKind::Title)drawTitle(r,targetWidth,896);
        else drawScene(r,v,level,scene);
        previousScene=scene;
        if(const char* f=std::getenv("AK_CAPTURE_FRAME"))if(g_frame_count==std::strtoull(f,nullptr,10)){
            const char* output=std::getenv("AK_CAPTURE_PATH");
            if(output){std::vector<uint32_t> pixels(targetWidth*896);SDL_RenderReadPixels(r,nullptr,SDL_PIXELFORMAT_ARGB8888,pixels.data(),targetWidth*4);png_write_argb(output,pixels.data(),targetWidth,896,targetWidth);}
        }
        SDL_SetRenderTarget(r,nullptr);SDL_RenderSetLogicalSize(r,0,0);
        SDL_SetRenderDrawColor(r,0,0,0,255);SDL_RenderClear(r);
        if(scene.kind==ak::SceneKind::Title){
            int w,h;SDL_GetRendererOutputSize(r,&w,&h);drawTitle(r,w,h);
        }else{
            SDL_RenderSetLogicalSize(r,targetWidth,896);
            SDL_RenderCopy(r,target,nullptr,nullptr);
        }
        SDL_RenderSetLogicalSize(r,0,0);SDL_RenderSetLogicalSize(r,lw,lh);return 1;
    }catch(const std::exception&e){fprintf(stderr,"[HD] %s\n",e.what());exit(4);}
}
extern "C" void ak_present_shutdown(){spriteLayers.reset();assets.reset();SDL_DestroyTexture(target);SDL_DestroyTexture(tiles);SDL_DestroyTexture(saveThumbnail);target=tiles=saveThumbnail=nullptr;previousScene={};}
extern "C" int ak_present_save_states(SDL_Renderer*r){
    if(!ak_graphics_hd()||genesis_local_states_is_open()!=2)return 0;
    try{
        if(!assets)assets=std::make_unique<ak::AssetStore>(r);
        assets->nextFrame();
        int lw,lh,w,h;SDL_RenderGetLogicalSize(r,&lw,&lh);SDL_GetRendererOutputSize(r,&w,&h);
        SDL_BlendMode blend;SDL_GetRenderDrawBlendMode(r,&blend);
        // Expand the backdrop to any window shape while keeping the nine
        // cards and their labels together at a readable, uniform scale.
        int cw=(std::max)(1280,int(896.0*w/(std::max)(1,h)));
        int ch=(std::max)(896,int(1280.0*h/(std::max)(1,w)));
        SDL_RenderSetLogicalSize(r,cw,ch);
        SDL_RenderCopy(r,assets->texture(assets->data.title),nullptr,nullptr);
        SDL_SetRenderDrawBlendMode(r,SDL_BLENDMODE_BLEND);
        SDL_SetRenderDrawColor(r,3,30,38,230);SDL_RenderFillRect(r,nullptr);
        SDL_SetRenderDrawBlendMode(r,SDL_BLENDMODE_NONE);
        int left=(cw-1280)/2,top=(ch-896)/2;
        auto centered=[&](std::string_view s,int y,int size){menuText(r,s,(cw-int(s.size())*size)/2,top+y,size);};
        menuPanel(r,{cw/2-288,top+24,576,92});
        centered("SAVE STATES",48,44);
        centered("CHOOSE A SLOT",128,22);
        for(int i=0;i<9;i++){
            int x=left+64+(i%3)*392,y=top+180+(i/3)*190;
            bool selected=genesis_local_states_selected_slot()==i+1;
            const uint32_t* preview=nullptr;
            bool exists=genesis_local_states_slot_view(i,&preview)!=0;
            if(selected)roundedFill(r,{x-6,y-6,380,188},22,{255,221,126,255});
            menuPanel(r,{x,y,368,176});
            if(selected)roundedFill(r,{x+7,y+7,354,162},10,{18,91,94,255});
            char name[16];snprintf(name,sizeof name,"SLOT %d",i+1);
            menuText(r,name,x+24,y+14,24);
            if(selected)menuPointer(r,x+328,y+18,18);
            SDL_Rect image={x+16,y+50,160,112};
            roundedFill(r,{image.x-2,image.y-2,image.w+4,image.h+4},4,{3,28,36,255});
            if(preview){
                if(!saveThumbnail){
                    saveThumbnail=SDL_CreateTexture(r,SDL_PIXELFORMAT_ARGB8888,SDL_TEXTUREACCESS_STREAMING,128,90);
                    if(!saveThumbnail)throw std::runtime_error(SDL_GetError());
                    SDL_SetTextureScaleMode(saveThumbnail,SDL_ScaleModeLinear);
                }
                SDL_UpdateTexture(saveThumbnail,nullptr,preview,128*4);SDL_RenderCopy(r,saveThumbnail,nullptr,&image);
            }else{
                menuText(r,exists?"SAVED":"EMPTY",x+41,y+94,22);
            }
            menuText(r,exists?"SAVED":"EMPTY",x+200,y+69,24);
            menuText(r,selected?"SELECTED":"SLOT",x+200,y+113,18);
        }
        std::string_view status=genesis_local_states_status();
        const char* unavailable=g_game_spec.state_unavailable_reason?g_game_spec.state_unavailable_reason():nullptr;
        if(!status.empty())centered(status,764,24);
        else if(unavailable)centered("SAVING AND LOADING ARE CURRENTLY UNAVAILABLE",764,20);
        centered("ARROWS SELECT   ENTER LOAD   S SAVE   ESC BACK",816,22);
        centered("CONTROLLER   D PAD SELECT   A LOAD   X SAVE   B BACK",854,20);
        SDL_RenderSetLogicalSize(r,lw,lh);SDL_SetRenderDrawBlendMode(r,blend);
        return 1;
    }catch(const std::exception&e){fprintf(stderr,"[HD] %s\n",e.what());exit(4);}
}
extern "C" void ak_present_overlay(SDL_Renderer*r){
    // The host-only music setting remains accessible with original graphics.
    if(ak_graphics_hd()||ak_graphics_settings_opened()||g_ram[0xc141]!=0xa8||g_ram[0xd024]!=0||!(g_machine.vdp.reg[1]&0x40))return;
    try{
        if(!assets)assets=std::make_unique<ak::AssetStore>(r);
        assets->nextFrame();int lw,lh;SDL_RenderGetLogicalSize(r,&lw,&lh);
        SDL_RenderSetLogicalSize(r,1280,896);
        if(ak_options_extra_focus()){
            // Cover the native hand over Exit with the menu's own fill tile.
            updateTiles(r,g_machine.vdp);
            int x=(ak::be16(g_ram,0xd018)-128)&~7,y=(ak::be16(g_ram,0xd014)-128)&~7;
            // The 16px hand starts between tile boundaries (y=150 on Exit).
            for(int dy=0;dy<24;dy+=8)for(int dx=0;dx<24;dx+=8)nativeTile(r,0x82b4,x+dx,y+dy);
        }
        drawMusicOption(r);
        menuText(r,"ARROWS SELECT   Z OR C CONFIRM   ENTER EXIT",160,838,24);
        SDL_RenderSetLogicalSize(r,lw,lh);
    }catch(const std::exception&e){fprintf(stderr,"[HD] %s\n",e.what());exit(4);}
}
// Optional verification capture after either HD drawing or native fallback.
extern "C" void ak_present_capture_output(SDL_Renderer*r){
    const char* frames=std::getenv("AK_OUTPUT_CAPTURE_FRAMES");
    const char* directory=std::getenv("AK_OUTPUT_CAPTURE_DIR");
    if(!frames||!directory)return;
    while(*frames){
        char* end=nullptr;auto frame=std::strtoull(frames,&end,10);
        if(end==frames)return;
        if(frame==g_frame_count){
            int w,h;SDL_GetRendererOutputSize(r,&w,&h);
            std::vector<uint32_t> pixels(size_t(w)*h);
            // ReadPixels(NULL) reads only the current viewport. Disable logical
            // letterboxing briefly so a capture includes the entire window.
            int lw,lh;SDL_RenderGetLogicalSize(r,&lw,&lh);SDL_RenderSetLogicalSize(r,0,0);
            if(SDL_RenderReadPixels(r,nullptr,SDL_PIXELFORMAT_ARGB8888,pixels.data(),w*4)!=0){fprintf(stderr,"[VIDEO] Output capture failed: %s\n",SDL_GetError());exit(4);}
            SDL_RenderSetLogicalSize(r,lw,lh);
            auto file=std::filesystem::u8path(directory)/(std::to_string(frame)+".png");
            if(png_write_argb(file.u8string().c_str(),pixels.data(),w,h,w)!=0){fprintf(stderr,"[VIDEO] Cannot write output capture\n");exit(4);}
            return;
        }
        if(*end!=',')return;frames=end+1;
    }
}
