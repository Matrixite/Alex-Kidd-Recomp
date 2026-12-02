// Register the corrected six-pose painting to the existing ROM frame anchors.
import {fs,readPNG,png,bbox,crop,resize,paste,flip} from '../../hd-sprites/tools/sprite-tools.mjs';
import {fileURLToPath} from 'node:url';
const root=fileURLToPath(new URL('..',import.meta.url));
const directory=root+'/runtime-assets/onigiri/';
const source=readPNG(await fs.readFile(directory+'source.png'));
const common=JSON.parse(await fs.readFile(root+'/../hd-sprites/hd/objects-common.json','utf8'));
const frames={},atlas={w:384*6,h:384,px:Buffer.alloc(384*6*384*4)};
for(const [i,address] of [0x39f90,0x39f98,0x39fa0,0x39fa8,0x39fb0,0x39fb8].entries()){
  // The ROM has two shapes plus hardware flips. Derive the same flips here
  // rather than letting separately painted copies change shape as they spin.
  const canonical=i<2?0:2;
  const left=Math.round(canonical*source.w/6),right=Math.round((canonical+1)*source.w/6);
  const cell=crop(source,left,0,right-left,source.h),bounds=bbox(cell,16);
  if(!bounds||bounds.x===0||bounds.x+bounds.w>=cell.w)throw Error('Clipped onigiri pose '+i);
  const id='common_'+address.toString(16),f=structuredClone(common.frames[id]),b=f.contentBounds;
  f.frame={x:i*384,y:0,w:384,h:384};
  let art=resize(crop(cell,bounds.x,bounds.y,bounds.w,bounds.h),b.w,b.h);
  if(i===3||i===5)art=flip(art);
  if(i===1||i===4||i===5){
    const px=Buffer.alloc(art.px.length);
    for(let y=0;y<art.h;y++)art.px.copy(px,(art.h-1-y)*art.w*4,y*art.w*4,(y+1)*art.w*4);
    art={...art,px};
  }
  paste(atlas,art,f.frame.x+b.x,b.y);
  frames[id]=f;
}
await fs.writeFile(directory+'atlas.png',png(atlas.w,atlas.h,atlas.px));
await fs.writeFile(directory+'frames.json',JSON.stringify({frames,meta:{image:'atlas.png',scale:'4',size:{w:atlas.w,h:atlas.h}}},null,2)+'\n');
console.log('Registered six solid onigiri poses at the original size and pivots.');
