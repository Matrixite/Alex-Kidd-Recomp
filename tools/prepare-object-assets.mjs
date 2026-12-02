import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {readPNG,png,resize,crop,bbox,decodeRD} from '../../hd-backgrounds/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url))),workspace=path.dirname(root);
const sha=b=>createHash('sha256').update(b).digest('hex');
const objectIds=[...Array.from({length:19},(_,i)=>i+1),28,29];
const nibble=(bytes,x,y)=>(bytes[y*4+(x>>1)]>>((x&1)?0:4))&15;
function splitRow(sheet,widths){
  const runs=[];let start=-1;
  for(let x=0;x<=sheet.w;x++){
    let count=0;
    if(x<sheet.w)for(let y=0;y<sheet.h;y++)if(sheet.px[(y*sheet.w+x)*4+3]>64)count++;
    if(count>=Math.max(2,sheet.h*.01)){if(start<0)start=x;}
    else if(start>=0){if(x-start>16)runs.push({start,end:x});start=-1;}
  }
  if(runs.length!==widths.length)throw Error(`Expected ${widths.length} separated sprites, found ${runs.length}`);
  const boundaries=[0,...runs.slice(1).map((r,i)=>Math.floor((runs[i].end+r.start)/2)),sheet.w];
  return widths.map((width,i)=>{
    const left=boundaries[i],cell=crop(sheet,left,0,boundaries[i+1]-left,sheet.h),bounds=bbox(cell,64);
    return {image:resize(crop(cell,bounds.x,bounds.y,bounds.w,bounds.h),width,64),
      sourceRect:{x:left+bounds.x,y:bounds.y,w:bounds.w,h:bounds.h}};
  });
}

export async function prepareObjectAssets(destination=path.join(root,'runtime-assets/objects')){
  const rom=await fs.readFile(path.join(workspace,'Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'));
  const meta=JSON.parse(await fs.readFile(path.join(workspace,'hd-backgrounds/source/extraction-manifest.json'),'utf8'));
  if(sha(rom)!==meta.romSha256)throw Error('Object assets require the recorded Europe Rev A ROM');
  const townBytes=await fs.readFile(path.join(workspace,'remaster-maps/source/generated/town-atlas.png'));
  // Asset registration/atlas assembly only: the supplied painting is unchanged.
  const town=resize(readPNG(townBytes),1024,832);
  const extraBytes=await fs.readFile(path.join(root,'runtime-assets/objects/supplemental-source.png'));
  const extra=readPNG(extraBytes);
  const supplementalCuts=splitRow(extra,[128,64,64]),parts=supplementalCuts.map(c=>c.image);
  const platformBytes=await fs.readFile(path.join(root,'runtime-assets/objects/platforms-source.png'));
  const platformSheet=readPNG(platformBytes);
  const platformCuts=splitRow(platformSheet,[192,128,192,192,192]),platformArt=platformCuts.map(c=>c.image);
  const banks=meta.stages.map(s=>{
    const bank=Buffer.alloc(65536);
    for(const load of s.loads)decodeRD(rom,load.graphicsRomOffset).data.copy(bank,load.destinationTile*32);
    // Shared graphics load table at ROM $3FCE: cloud bank to VRAM $8C00.
    decodeRD(rom,0x1824a).data.copy(bank,0x460*32);
    return bank;
  });
  const table=async s=>fs.readFile(path.join(workspace,'hd-backgrounds/source',`blocks-${s.layers[0].blockTable.toString(16)}.bin`));
  const first=await table(meta.stages[0]);
  const artBySignature=new Map(),tiles=[];
  function register(attr,bank,art,qx,qy,label){
    const pixels=bank.subarray((attr&2047)*32,(attr&2047)*32+32);
    if(pixels.every(v=>v===0))return null;
    const signature=((attr>>13)&3)+':'+pixels.toString('hex');
    if(artBySignature.has(signature))return artBySignature.get(signature);
    const px=Buffer.alloc(32*32*4);
    for(let y=0;y<32;y++)for(let x=0;x<32;x++){
      // Remove the source block's flips so the live VDP attributes can apply them.
      const sx=(attr&0x800)?31-x:x,sy=(attr&0x1000)?31-y:y;
      const src=((qy+sy)*art.w+qx+sx)*4,dst=(y*32+x)*4;
      art.px.copy(px,dst,src,src+4);
      if(!nibble(pixels,x>>2,y>>2))px[dst+3]=0;
    }
    const index=tiles.length,entry={index,pixels:pixels.toString('hex'),palette:(attr>>13)&3,label,px};
    tiles.push(entry);artBySignature.set(signature,entry);return entry;
  }
  for(const id of [...Array.from({length:14},(_,i)=>i+4),18,19,28,29])
    for(let j=0;j<4;j++)register(first.readUInt16BE(id*8+j*2),banks[0],town,
      (id%16)*64+(j%2)*32,Math.floor(id/16)*64+Math.floor(j/2)*32,`town-block-${id}`);
  const spriteSources=[[1,0x2620,0],[1,0x262c,1],[6,0x3a15c,2],[8,0x3a168,3],[11,0x3a188,4]];
  for(const [round,address,artIndex] of spriteSources){
    const image=platformArt[artIndex],originX=artIndex===1?-16:-24;
    for(let piece=0;piece<=rom[address];piece++){
      const p=address+2+piece*5,attr=rom.readUInt16BE(p+2),size=rom[p+1];
      const w=((size>>2)&3)+1,h=(size&3)+1,dx=rom.readInt8(p+4),dy=rom.readInt8(p);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++){
        const tx=(attr&0x800)?w-1-x:x,ty=(attr&0x1000)?h-1-y:y;
        const tileAttr=(attr&0xf800)|(((attr&2047)+tx*h+ty)&2047);
        register(tileAttr,banks[round-1],image,(dx-originX+x*8)*4,(dy+16+y*8)*4,`sprite-${address.toString(16)}`);
      }
    }
  }
  const rounds=[];
  for(const s of meta.stages){
    const bank=banks[s.stage-1],blocks=await table(s),used=new Set();
    for(const layer of s.layers)for(const id of await fs.readFile(path.join(workspace,'hd-backgrounds/source',layer.mapFile)))
      if(objectIds.includes(id))used.add(id);
    const bindings=new Map(),coverage=[];
    for(const id of objectIds){
      let mapped=0,empty=0;
      for(let j=0;j<4;j++){
        const attr=blocks.readUInt16BE(id*8+j*2),pixels=bank.subarray((attr&2047)*32,(attr&2047)*32+32);
        if(pixels.every(v=>v===0)){empty++;continue;}
        const signature=((attr>>13)&3)+':'+pixels.toString('hex');
        let art=artBySignature.get(signature);
        if(!art){
          let image=null,x=j%2*32,y=Math.floor(j/2)*32;
          if(s.stage===2&&(id===1||id===2)){image=parts[0];x+=(id-1)*64;}
          if(s.stage===6&&id===18)image=parts[1];
          if(s.stage===11&&id===18)image=parts[2];
          // The final round has a distinct source pattern for the same red orb.
          if(s.stage===11&&id===29){image=town;x+=13*64;y+=64;}
          if(image)art=register(attr,bank,image,x,y,`round-${s.stage}-block-${id}`);
        }
        if(art){
          mapped++;
          const key=(attr&2047)+((attr>>13)&3)*2048;
          bindings.set(key,{key,tile:attr&2047,index:art.index,pixels:art.pixels});
        }
      }
      if(used.has(id)){
        if(mapped+empty!==4)throw Error(`Uncovered interactive block: round ${s.stage}, id ${id}`);
        coverage.push({blockId:id,mappedTiles:mapped,emptyTiles:empty});
      }
    }
    // Include sprite platforms and every relocated copy of recognized graphics.
    // Live matching still checks all32 bytes; no tile-number-only replacement.
    for(let tile=0;tile<2048;tile++)for(let palette=0;palette<4;palette++){
      const pixels=bank.subarray(tile*32,tile*32+32),art=artBySignature.get(palette+':'+pixels.toString('hex'));
      if(art){const key=tile+palette*2048;bindings.set(key,{key,tile,index:art.index,pixels:art.pixels});}
    }
    rounds.push({round:s.stage,coverage,tiles:[...bindings.values()].sort((a,b)=>a.key-b.key)});
  }
  const cols=16,stride=36,w=cols*stride,h=Math.ceil(tiles.length/cols)*stride,px=Buffer.alloc(w*h*4);
  for(const t of tiles){
    t.x=t.index%cols*stride+2;t.y=Math.floor(t.index/cols)*stride+2;
    for(let y=-2;y<34;y++)for(let x=-2;x<34;x++){
      const src=(Math.max(0,Math.min(31,y))*32+Math.max(0,Math.min(31,x)))*4;
      t.px.copy(px,((t.y+y)*w+t.x+x)*4,src,src+4);
    }
  }
  const atlas=png(w,h,px);
  const manifest={schemaVersion:1,romSha256:meta.romSha256,atlas:'windows-recomp/runtime-assets/objects/atlas.png',
    atlasSha256:sha(atlas),sourceTownSha256:sha(townBytes),supplementalSha256:sha(extraBytes),
    platformsSha256:sha(platformBytes),spriteSources:spriteSources.map(([round,address])=>({round,address})),
    sourceRects:{supplemental:supplementalCuts.map(c=>c.sourceRect),platforms:platformCuts.map(c=>c.sourceRect)},
    tileSize:32,gutter:2,tiles:tiles.map(({px,...t})=>t),rounds};
  await fs.mkdir(destination,{recursive:true});
  for(const [name,bytes] of [['atlas.png',atlas],['manifest.json',Buffer.from(JSON.stringify(manifest,null,2)+'\n')]]){
    const dest=path.join(destination,name),old=await fs.readFile(dest).catch(()=>null);
    if(!old?.equals(bytes))await fs.writeFile(dest,bytes);
  }
  return manifest;
}
if(process.argv[1]&&path.resolve(process.argv[1])===fileURLToPath(import.meta.url)){
  const data=await prepareObjectAssets();
  console.log(`Prepared ${data.tiles.length} HD object tile identities covering all interactive placements in ${data.rounds.length} rounds.`);
}
