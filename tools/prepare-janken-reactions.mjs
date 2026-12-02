import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readPNG,png,bbox,crop,resize,flip,gridImages} from '../../hd-sprites/tools/sprite-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const folder=path.join(root,'runtime-assets/janken');
const source=readPNG(await fs.readFile(path.join(folder,'reaction-components-hd.png')));
const art=Array.from({length:6},(_,i)=>{
  const x=Math.floor(i%2*source.w/2),y=Math.floor(Math.floor(i/2)*source.h/3);
  const cell=crop(source,x,y,Math.floor(source.w/2),Math.floor(source.h/3)),b=bbox(cell);
  if(!b)throw Error('Missing Janken component '+i);
  return crop(cell,b.x,b.y,b.w,b.h);
});
const rom=await fs.readFile(path.join(root,'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'));
const addresses=[0x3a1c2,0x3a1e4,0x3a1f6,0x3a208,0x3a21a,0x3a22c,0x3a258,0x3a264,0x3a276,0x3a296,0x3a2ac];
function blend(dst,src,x,y){
  for(let sy=0;sy<src.h;sy++)for(let sx=0;sx<src.w;sx++){
    const p=(sy*src.w+sx)*4,q=((y+sy)*dst.w+x+sx)*4,a=src.px[p+3]/255,b=dst.px[q+3]/255,alpha=a+b*(1-a);
    for(let c=0;c<3;c++)dst.px[q+c]=alpha?Math.round((src.px[p+c]*a+dst.px[q+c]*b*(1-a))/alpha):0;
    dst.px[q+3]=Math.round(alpha*255);
  }
}
const entries=[];
const images=addresses.map((address,i)=>{
  const pieces=Array.from({length:rom[address]+1},(_,n)=>{const p=address+2+n*5;return {x:rom.readInt8(p+4),y:rom.readInt8(p),size:rom[p+1],attr:rom.readUInt16BE(p+2)};});
  const image={w:320,h:320,px:Buffer.alloc(320*320*4)};
  for(const p of [...pieces].reverse()){
    const tile=p.attr&2047;let component,w=((p.size>>2&3)+1)*8,h=((p.size&3)+1)*8,x=p.x,y=p.y;
    switch(tile){
      case 0x120:component=0;break;
      case 0x136:component=1;w=18;h=16;x=-9;y=-26;break;
      case 0x130:component=2;break;
      case 0x132:component=3;break;
      case 0x13c:component=4;break;
      case 0x13d:case 0x141:component=5;break;
      default:throw Error('Unknown reaction tile '+tile.toString(16));
    }
    let sprite=resize(art[component],w*4,h*4);if(p.attr&2048)sprite=flip(sprite);
    blend(image,sprite,160+x*4,224+y*4);
  }
  entries.push({address,rect:{x:i%6*320,y:Math.floor(i/6)*320,w:320,h:320},pivotX:160,pivotY:224});
  return image;
});
const atlas=gridImages(images,6,320);
await fs.writeFile(path.join(folder,'reactions-hd.png'),png(atlas.w,atlas.h,atlas.px));
await fs.writeFile(path.join(folder,'reactions.json'),JSON.stringify({image:'windows-recomp/runtime-assets/janken/reactions-hd.png',frames:entries},null,2)+'\n');
console.log('Prepared 11 HD Janken reaction frames.');
