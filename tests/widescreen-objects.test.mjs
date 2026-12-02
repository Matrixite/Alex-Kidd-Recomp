import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
test('real level chests and bouncy blocks are rendered before reaching the original screen edge',{timeout:60000},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native');
  const settings=path.join(bin,'settings.ini'),before=await fs.readFile(settings).catch(()=>null);
  const group=portable?'widescreen-objects-package':'widescreen-objects',images=[],rams=[],native=[];
  try{
    for(const enabled of [0,1]){
      const dir=path.join(root,'evidence/captures',group,String(enabled));await fs.mkdir(dir,{recursive:true});
      await fs.writeFile(settings,`[video]\nwindow_width=1008\nwindow_height=432\nfullscreen=0\nadaptive_widescreen=${enabled}\n[rewind]\nenabled=0\n`);
      const input=path.join(dir,'input.txt');await fs.writeFile(input,`WAIT 300\nPRESS START 1\nWAIT 100\nPRESS START 1\nWAIT 350\nDUMP_RAM ../../evidence/captures/${group}/${enabled}/state.ram\nSCREENSHOT ../../evidence/captures/${group}/${enabled}/native.png\n`);
      for(const name of ['canvas.png','state.ram','native.png'])await fs.rm(path.join(dir,name),{force:true});
      const run=spawnSync(path.join(bin,'AlexKiddRecomp.exe'),[path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--no-launcher','--turbo','--max-frames','752','--input-script',input],{
        cwd:root,encoding:'utf8',windowsHide:true,timeout:20000,env:{...process.env,LNG_SCRIPT:'1',LNG_TEST_HIDDEN:'1',AK_TEST_ROM_INTRO:'0',AK_VIDEO:'hd',AK_CAPTURE_FRAME:'750',AK_CAPTURE_PATH:path.join(dir,'canvas.png'),AK_OUTPUT_CAPTURE_FRAMES:'750',AK_OUTPUT_CAPTURE_DIR:dir,...(portable?{AK_ASSETS:path.join(bin,'assets')}:{})}});
      await fs.writeFile(path.join(dir,'run.log'),run.stdout+run.stderr);assert.equal(run.status,0,run.stderr?.slice(-1500));
      images.push(readPNG(await fs.readFile(path.join(dir,'canvas.png'))));rams.push(await fs.readFile(path.join(dir,'state.ram')));native.push(await fs.readFile(path.join(dir,'native.png')));
    }
    assert.ok(rams[0].equals(rams[1]),'Guest RAM must stay identical');assert.ok(native[0].equals(native[1]),'Native video must stay identical');
    const [normal,wide]=images;
    for(let y=0;y<896;y++)assert.ok(normal.px.subarray(y*1280*4,(y+1)*1280*4).equals(wide.px.subarray(y*wide.w*4,(y*wide.w+1280)*4)),'Original viewport changed');
    const rom=await fs.readFile(path.join(root,'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'));
    const meta=JSON.parse(await fs.readFile(path.join(root,'../hd-backgrounds/source/extraction-manifest.json'),'utf8'));
    const objects=JSON.parse(await fs.readFile(path.join(root,'runtime-assets/objects/manifest.json'),'utf8'));
    const atlas=readPNG(await fs.readFile(path.join(root,'runtime-assets/objects/atlas.png')));
    const bindings=objects.rounds.find(r=>r.round===1).tiles;
    // Actual Round 1 map cells, with no actor or map injection.
    for(const [wx,wy,block] of [[336,160,4],[368,160,8],[464,16,8],[464,48,17],[480,48,17],[496,48,17]]){
      let checked=0,matched=0;
      for(let j=0;j<4;j++){
        const attr=rom.readUInt16BE(meta.stages[0].layers[0].blockTable+block*8+j*2),key=(attr&2047)+((attr>>13)&3)*2048;
        const binding=bindings.find(b=>b.key===key);assert.ok(binding,'HD object tile binding missing');const tile=objects.tiles[binding.index];
        for(let y=0;y<32;y++)for(let x=0;x<32;x++){
          const ax=tile.x+((attr&0x800)?31-x:x),ay=tile.y+((attr&0x1000)?31-y:y),a=(ay*atlas.w+ax)*4;
          // The generated painting is nearly opaque (mostly alpha 252/253).
          // Allow its <=5/255 blend with the native silhouette underneath.
          if(atlas.px[a+3]<250)continue;
          const p=(((wy+Math.floor(j/2)*8)*4+y)*wide.w+(wx+j%2*8)*4+x)*4;
          checked++;if([0,1,2].every(c=>Math.abs(wide.px[p+c]-atlas.px[a+c])<=7))matched++;
        }
      }
      assert.ok(checked>200);assert.ok(matched>checked*.95,`Block ${block} at ${wx},${wy}: ${matched}/${checked} HD pixels visible`);
    }
  }finally{if(before)await fs.writeFile(settings,before);else await fs.rm(settings,{force:true});}
});
