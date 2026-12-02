import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {prepareObjectAssets} from '../tools/prepare-object-assets.mjs';
import {readPNG,decodeRD} from '../../hd-backgrounds/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url))),workspace=path.dirname(root);

test('HD object atlas covers all round placements and moving-platform source tiles',async()=>{
  const out=path.join(root,'build/object-assets-test'),manifest=await prepareObjectAssets(out);
  const bytes=await fs.readFile(path.join(out,'atlas.png')),image=readPNG(bytes);
  assert.equal(createHash('sha256').update(bytes).digest('hex'),manifest.atlasSha256);
  const original=JSON.parse(await fs.readFile(path.join(workspace,'hd-backgrounds/source/extraction-manifest.json'),'utf8'));
  const rom=await fs.readFile(path.join(workspace,'Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'));
  assert.equal(manifest.rounds.length,11);
  for(const stage of original.stages){
    const bank=Buffer.alloc(65536);
    for(const load of stage.loads)decodeRD(rom,load.graphicsRomOffset).data.copy(bank,load.destinationTile*32);
    decodeRD(rom,0x1824a).data.copy(bank,0x460*32);
    const bindings=new Map(manifest.rounds[stage.stage-1].tiles.map(t=>[t.key,t]));
    const check=attr=>{
      const raw=bank.subarray((attr&2047)*32,(attr&2047)*32+32);
      if(raw.every(b=>b===0))return;
      const found=bindings.get((attr&2047)+((attr>>13)&3)*2048);
      assert.ok(found,`Round ${stage.stage}: missing live tile ${attr.toString(16)}`);
      assert.equal(found.pixels,raw.toString('hex'));
    };
    for(const layer of stage.layers){
      const map=await fs.readFile(path.join(workspace,'hd-backgrounds/source',layer.mapFile));
      for(const id of map)if((id>=1&&id<=19)||id===28||id===29)
        for(let j=0;j<4;j++)check(rom.readUInt16BE(layer.blockTable+id*8+j*2));
    }
    // Always-loaded cloud sprites; other moving platforms use stage-specific banks.
    const frames=[0x2620,0x262c,...(stage.stage===6?[0x3a15c]:[]),
      ...([8,9].includes(stage.stage)?[0x3a168]:[]),...(stage.stage===11?[0x3a188]:[])];
    for(const frame of frames)for(let i=0;i<=rom[frame];i++){
      const p=frame+2+i*5,attr=rom.readUInt16BE(p+2),size=rom[p+1],count=(((size>>2)&3)+1)*((size&3)+1);
      for(let j=0;j<count;j++)check((attr&0xf800)|((attr+j)&2047));
    }
  }
  for(const tile of manifest.tiles){
    const source=Buffer.from(tile.pixels,'hex');let visible=0,originallyOpaque=0;
    for(let y=0;y<32;y++)for(let x=0;x<32;x++){
      const n=(source[(y>>2)*4+(x>>3)]>>((x&4)?0:4))&15;
      const alpha=image.px[((tile.y+y)*image.w+tile.x+x)*4+3];
      if(!n)assert.equal(alpha,0,'HD artwork must not fill cleared source pixels');
      if(n)originallyOpaque++;
      if(alpha)visible++;
    }
    assert.ok(visible>0,`Empty HD tile: ${tile.label}`);
    if(['sprite-3a15c','sprite-3a168','sprite-3a188'].includes(tile.label))
      assert.ok(visible>originallyOpaque*.7,`Platform crop lost its visible surface: ${tile.index} ${tile.label}`);
  }
  const before=await fs.readFile(path.join(out,'manifest.json'));
  await prepareObjectAssets(out);
  assert.deepEqual(await fs.readFile(path.join(out,'manifest.json')),before);
  assert.deepEqual(await fs.readFile(path.join(out,'atlas.png')),bytes);
});
