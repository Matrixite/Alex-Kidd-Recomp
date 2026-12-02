import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {prepareAssets} from '../tools/prepare-assets.mjs';
import {readPNG,crop} from '../../hd-sprites/tools/sprite-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url))),workspace=path.dirname(root);
test('all six onigiri poses have solid dark seaweed and retain their original anchors',async()=>{
  const index=await prepareAssets(workspace,path.join(root,'build/onigiri-test-index.json'));
  const original=JSON.parse(await fs.readFile(path.join(workspace,'hd-sprites/hd/objects-common.json'),'utf8'));
  const artwork=[];
  for(const address of [0x39f90,0x39f98,0x39fa0,0x39fa8,0x39fb0,0x39fb8]){
    const id='common_'+address.toString(16),matches=index.atlases.filter(a=>a.frames[id]);
    assert.equal(matches.length,1,'Each ROM pose must have one unambiguous binding');
    const atlas=matches[0],f=atlas.frames[id],old=original.frames[id];
    assert.deepEqual(f.pivot,old.pivot);assert.deepEqual(f.contentBounds,old.contentBounds);
    assert.equal(f.romFrameOffset,address);
    const image=readPNG(await fs.readFile(path.join(workspace,atlas.image)));
    artwork.push(crop(image,f.frame.x+f.contentBounds.x,f.frame.y+f.contentBounds.y,f.contentBounds.w,f.contentBounds.h));
    // Every pose has seaweed through its centre. The former arrow-shaped art
    // left this region transparent, exposing the level behind the food.
    const b=f.contentBounds;let solidDark=0;
    for(let y=0;y<12;y++)for(let x=0;x<12;x++){
      const px=f.frame.x+b.x+Math.floor(b.w/2)-6+x,py=f.frame.y+b.y+Math.floor(b.h/2)-6+y;
      const p=(py*image.w+px)*4;
      if(image.px[p+3]>=240&&Math.max(...image.px.subarray(p,p+3))<100)solidDark++;
    }
    assert.ok(solidDark>=130,`${id}: seaweed must be solid dark artwork (${solidDark}/144)`);
  }
  for(const [from,to,fx,fy] of [[0,1,false,true],[2,3,true,false],[2,4,false,true],[2,5,true,true]]){
    const a=artwork[from],b=artwork[to];
    for(let y=0;y<a.h;y++)for(let x=0;x<a.w;x++)
      assert.equal(a.px.readUInt32LE((y*a.w+x)*4),b.px.readUInt32LE(((fy?a.h-1-y:y)*b.w+(fx?a.w-1-x:x))*4),'Spinning poses must retain the same artwork under the ROM flips');
  }
});
