import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
test('active objects beyond the original sprite cutoff appear gently in widescreen margins',{timeout:60000},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native');
  const settings=path.join(bin,'settings.ini'),before=await fs.readFile(settings).catch(()=>null);
  const group=portable?'widescreen-edges-package':'widescreen-edges';
  try{
    await fs.writeFile(settings,'[video]\nwindow_width=1008\nwindow_height=432\nfullscreen=0\nadaptive_widescreen=1\n[rewind]\nenabled=0\n[launcher]\nskip_launcher=1\n');
    for(const mode of ['baseline','hd','original']){
      const dir=path.join(root,'evidence/captures',group,mode);await fs.mkdir(dir,{recursive:true});
      let input='WAIT 1200\nPRESS START 10\nWAIT 300\nPRESS START 10\nWAIT 300\n';
      // Known inert food actor: x=360 is past the ROM sprite submission limit
      // of x=352, but within the extended map and the actor's lifetime bounds.
      if(mode!=='baseline'){
        for(let o=0;o<64;o+=4)input+=`WRITE_RAM32 ${(0xffd400+o).toString(16)} 0\n`;
        for(const [o,size,value] of [[0,8,0xc3],[6,32,0x39f90],[0x11,8,8],[0x12,8,1],[0x13,8,0x20],[0x14,16,218],[0x18,16,488]])
          input+=`WRITE_RAM${size} ${(0xffd400+o).toString(16)} ${value.toString(16)}\n`;
      }
      input+='WAIT 14\n';
      if(mode!=='baseline')input+='WRITE_RAM8 FFD402 40\n';
      input+='WAIT 3\n';
      if(mode!=='baseline')input+='WRITE_RAM8 FFD402 0\n';
      input+=`WAIT 3\nDUMP_RAM ../../evidence/captures/${group}/${mode}/state.ram\nSCREENSHOT ../../evidence/captures/${group}/${mode}/native.png\n`;
      for(const file of ['1801.png','1804.png','1812.png','1816.png','1820.png','state.ram','native.png'])await fs.rm(path.join(dir,file),{force:true});
      await fs.writeFile(path.join(dir,'input.txt'),input);
      const run=spawnSync(path.join(bin,'AlexKiddRecomp.exe'),[path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--no-launcher','--turbo','--max-frames','1822','--input-script',path.join(dir,'input.txt')],{
        cwd:root,encoding:'utf8',windowsHide:true,timeout:20000,env:{...process.env,LNG_SCRIPT:'1',LNG_TEST_HIDDEN:'1',AK_TEST_ROM_INTRO:'1',AK_VIDEO:mode==='original'?'original':'hd',AK_OUTPUT_CAPTURE_FRAMES:'1801,1804,1812,1816,1820',AK_OUTPUT_CAPTURE_DIR:dir,...(portable?{AK_ASSETS:path.join(bin,'assets')}:{})}});
      await fs.writeFile(path.join(dir,'run.log'),run.stdout+run.stderr);assert.equal(run.status,0,run.stderr?.slice(-1500));
    }
    const read=(mode,file)=>fs.readFile(path.join(root,'evidence/captures',group,mode,file));
    assert.ok((await read('hd','state.ram')).equals(await read('original','state.ram')),'Presentation must preserve guest RAM');
    assert.ok((await read('hd','native.png')).equals(await read('original','native.png')),'Native video must stay unchanged');
    const differences=[];
    for(const frame of [1801,1804,1812,1816,1820]){
      const base=readPNG(await read('baseline',`${frame}.png`)),im=readPNG(await read('hd',`${frame}.png`));let delta=0;
      for(let y=120;y<190;y++)for(let x=665;x<725;x++)for(let c=0;c<3;c++){let p=(y*im.w+x)*4+c;delta+=Math.abs(im.px[p]-base.px[p]);}
      differences.push(delta);
      // Everything in the original 320-pixel area is still native-authoritative.
      for(let y=0;y<432;y++)assert.ok(im.px.subarray(y*1008*4,(y*1008+615)*4).equals(base.px.subarray(y*1008*4,(y*1008+615)*4)));
    }
    assert.ok(differences[2]>10000,'The already-active offscreen food must be visible in the wide margin');
    assert.ok(differences[0]<differences[1]&&differences[1]<differences[2],'Its first appearance must fade in over several frames');
    assert.equal(differences[3],0,'Native hidden/blink frames must still be hidden');
    assert.ok(differences[4]>=differences[2]*0.95,'A visibility blink must not restart the arrival fade');
  }finally{if(before)await fs.writeFile(settings,before);else await fs.rm(settings,{force:true});}
});
