import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const workspace=path.dirname(root);
const index=JSON.parse(await fs.readFile(path.join(root,'build/asset-index.json'),'utf8'));
const extraction=JSON.parse(await fs.readFile(path.join(workspace,'hd-backgrounds/source/extraction-manifest.json'),'utf8'));
const rom=await fs.readFile(path.join(workspace,index.rom.file));
const player=JSON.parse(await fs.readFile(path.join(workspace,'hd-sprites/source/player-frames.json'),'utf8'));
const enemies=JSON.parse(await fs.readFile(path.join(workspace,'hd-sprites/source/enemy-frames.json'),'utf8'));
const pieces=new Map([...player.frames.map(f=>[f.romOffset,f.pieces]),...enemies.groups.flatMap(g=>g.frames.map(f=>[f.address,f.pieces]))]);
const q=JSON.stringify;
let out='#include "assets.h"\nnamespace ak { AssetData compiledAssets(){ AssetData a;\n';
out+=`a.title=${q(index.title)};a.terrain=${q(index.terrainAnimations.atlas)};a.janken=${q(index.janken)};\n`;
out+=`a.objects=${q(index.objects.atlas)};\n`;
out+=`a.story=${q(index.story)};\n`;
out+=`a.itemMenu=${q(index.itemMenu)};\n`;
for(const level of index.levels){
  const stage=extraction.stages.find(s=>s.stage===level.round);
  out+=`{Round r; r.width=${level.sourceWidth};r.height=${level.sourceHeight};r.mapSource=${stage.layers[0].map};\n`;
  for(const binding of index.objects.rounds.find(r=>r.round===level.round).tiles){
    const t=index.objects.tiles[binding.index];
    out+=`r.objects[${binding.key}]={{${[...Buffer.from(binding.pixels,'hex')].join(',')}},${t.x},${t.y}};\n`;
  }
  for(const p of level.planes)for(const c of p.chunks)
    out+=`r.chunks.push_back({${q(c.file)},${p.index},${c.priority==='high'?1:0},${c.x},${c.y},${c.width},${c.height},${c.sourceRect.x},${c.sourceRect.y}});\n`;
  for(let p=0;p<2;p++){
    const layer=stage.layers[p];
    const cells=await fs.readFile(path.join(workspace,'hd-backgrounds/source',layer.mapFile));
    const width=level.sourceWidth/8,height=level.sourceHeight/8;
    const attrs=Array(width*height).fill(0);
    for(let n=0;n<cells.length;n++)for(let j=0;j<4;j++){
      const x=n%(width/2)*2+j%2,y=Math.floor(n/(width/2))*2+Math.floor(j/2);
      const interactive=(cells[n]>=1&&cells[n]<=19)||cells[n]===28||cells[n]===29;
      attrs[y*width+x]=rom.readUInt16BE(layer.blockTable+cells[n]*8+j*2)|(interactive?0x10000:0);
    }
    out+=`static const uint32_t map${p}[]={${attrs.join(',')}};r.tiles[${p}].assign(std::begin(map${p}),std::end(map${p}));\n`;
  }
  out+='a.rounds.push_back(std::move(r));}\n';
}
for(const atlas of index.atlases)for(const f of Object.values(atlas.frames)){
  const r=f.frame;
  const parts=pieces.get(f.romFrameOffset);
  if(!parts)throw Error('Missing ROM sprite pieces '+f.romFrameOffset);
  // ROM $1780/$1784 consume the player's graphics and collision prefix;
  // the object points two bytes beyond the asset's frame-record address.
  const address=f.romFrameOffset+(atlas.image.endsWith('/alex-hd.png')?2:0);
  out+=`a.frames[${address}]={${q(atlas.image)},{${r.x},${r.y},${r.w},${r.h}},${Math.round(f.pivot.x*r.w)},${Math.round(f.pivot.y*r.h)},{${parts.map(p=>`{${p.x},${p.y},${p.size},${p.attr}}`).join(',')}}};\n`;
}
// The theatre audience is already painted in the HD background. Still match
// its complete ROM/SAT identity before suppressing those decorative sprites.
function romPieces(address,mouth){
  return Array.from({length:rom[address]+1},(_,i)=>{
    const a=address+2+i*5;
    const attr=rom.readUInt16BE(a+2);
    return `{${rom.readInt8(a+4)},${rom.readInt8(a)},${rom[a+1]},${mouth!==undefined&&i===2?(attr&0xf800)|mouth:attr}}`;
  }).join(',');
}
// The octopus copies its body record to RAM $C31C, turns only the head,
// and swaps the mouth bank. Register all six legitimate SAT identities.
for(const [facing,address] of [0x38ba6,0x38bc2].entries())for(const [phase,mouth] of [0x132,0x14a,0x150].entries()){
  out+=`{auto f=a.frames.at(0x38ba6);f.pieces={${romPieces(address,mouth)}};f.flipTop=${facing?224:0};a.octopusFrames[${facing*3+phase}]=std::move(f);}\n`;
}
out+=`a.frames[0x3f1a2]={"",{0,0,0,0},0,0,{${romPieces(0x3f1a2)}}};\n`;
// Janken's enlarged pendant uses a different sprite record/VRAM bank from
// the collectible. Reuse the supplied HD pendant at its presentation size.
const common=index.atlases.find(a=>a.image.endsWith('/objects-common.png'));
const pendant=common.frames.common_39f56,b=pendant.contentBounds,r=pendant.frame;
out+=`a.frames[0x52e2]={${q(common.image)},{${r.x+b.x},${r.y+b.y},${b.w},${b.h}},64,192,{${romPieces(0x52e2)}},128,192};\n`;
// The Yes/No hand is its own ROM actor. Crop transparent generation padding
// and retain the original 16px-wide selection footprint and live anchor.
out+=`a.frames[0x52ee]={${q(index.jankenCursor)},{206,347,850,568},32,56,{${romPieces(0x52ee)}},64,44};\n`;
// Falling weight, impact puffs, eyes and kicking feet share the original
// reaction actor. Bind each complete ROM frame so native timing is retained.
for(const f of index.jankenReactions.frames){
  const r=f.rect;
  out+=`a.frames[${f.address}]={${q(index.jankenReactions.image)},{${r.x},${r.y},${r.w},${r.h}},${f.pivotX},${f.pivotY},{${romPieces(f.address)}}};\n`;
}
out+='return a;} }\n';
await fs.mkdir(path.join(root,'build/generated'),{recursive:true});
const destination=path.join(root,'build/generated/asset_data.cpp');
if(await fs.readFile(destination,'utf8').catch(()=>null)!==out)await fs.writeFile(destination,out);
console.log('Compiled all map chunks, original tile identities and sprite frame bindings.');
let audio='#include "audio_assets.h"\nnamespace ak { AudioAssets compiledAudio(){ AudioAssets a;\n';
for(const style of ['natural','retro']){
  const songs=index.music[style];
  for(const full of songs.filter(s=>s.kind==='full'||s.loop===false)){
    const loop=songs.find(s=>s.id===full.id&&(s.kind==='loops'||s.loop===true));
    let intro=0;
    if(loop){
      const notes=JSON.parse(await fs.readFile(path.join(workspace,'remixed-music/source',full.id.slice(2)+'-notes.json'),'utf8'));
      const ticks=full.source_loop_start_tick+(full.source_loop_period_ticks??full.source_loop_length_ticks);
      intro=Math.round(ticks*notes.seconds_per_tick*full.sample_rate);
      if(!Number.isSafeInteger(intro)||intro<=0)throw Error('Invalid intro timing '+full.id);
    }
    audio+=`a.${style}[${Number(full.id)}]={${q(full.file)},${q(loop?.file??'')},${intro}};\n`;
  }
}
for(const effect of index.effects){
  if(effect.kind==='voice'){audio+=`a.voice=${q(effect.file)};\n`;continue;}
  const id=Number(effect.id);
  const header=0x13cfa+rom.readUInt16LE(0x13cfa+(id>=0xc0?0x11e6+(id-0xc0)*2:0x11ea+(id-0xa0)*2));
  const count=rom[header],channel=rom[header+2];
  const first=id>=0xc0?0:count===3?1:count===2?2:({2:1,5:2,6:3}[channel]);
  if(first===undefined||count>3)throw Error('Unknown sound header '+effect.id);
  const mask=((1<<count)-1)<<first;
  audio+=`a.effects[${id}]={${q(effect.file)},${mask},${!!effect.looping_or_sustained}};\n`;
}
const stems=JSON.parse(await fs.readFile(path.join(root,'runtime-assets/audio-stems/manifest.json'),'utf8'));
if(stems.romSha256!==index.rom.sha256)throw Error('Effect stems target a different ROM');
for(const stem of stems.stems){
  const file='windows-recomp/runtime-assets/'+stem.file;
  const bytes=await fs.readFile(path.join(workspace,file));
  if(createHash('sha256').update(bytes).digest('hex')!==stem.sha256)throw Error('Effect stem SHA-256 mismatch: '+file);
  audio+=`a.effects[${stem.id}].stems.push_back({${q(file)},${stem.mask}});\n`;
}
audio+='return a;} }\n';
const audioDestination=path.join(root,'build/generated/audio_data.cpp');
if(await fs.readFile(audioDestination,'utf8').catch(()=>null)!==audio)await fs.writeFile(audioDestination,audio);
