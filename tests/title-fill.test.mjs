import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
test('HD title fills every window shape with widescreen enabled or disabled',{timeout:90000},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native');
  const config=path.join(bin,'settings.ini'),before=await fs.readFile(config).catch(()=>null);
  const group=portable?'title-fill-package':'title-fill';
  try{
    for(const [w,h,wide] of [[640,448,0],[960,540,1],[1008,432,0],[600,800,1]]){
      const name=`${w}-${h}`,dir=path.join(root,'evidence/captures',group,name);await fs.mkdir(dir,{recursive:true});
      await fs.writeFile(config,`[video]\nwindow_width=${w}\nwindow_height=${h}\nfullscreen=0\nadaptive_widescreen=${wide}\n[rewind]\nenabled=0\n[launcher]\nskip_launcher=1\n`);
      const input=path.join(dir,'input.txt');await fs.writeFile(input,'WAIT 200\nPRESS START 1\nWAIT 200\nPRESS DOWN 1\nWAIT 100\nPRESS START 1\n');
      for(const f of [120,350,450])await fs.rm(path.join(dir,`${f}.png`),{force:true});
      const run=spawnSync(path.join(bin,'AlexKiddRecomp.exe'),[path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--no-launcher','--turbo','--max-frames','752','--input-script',input],{
        cwd:root,encoding:'utf8',windowsHide:true,timeout:20000,env:{...process.env,LNG_SCRIPT:'1',LNG_TEST_HIDDEN:'1',AK_VIDEO:'hd',AK_TEST_ROM_INTRO:'0',AK_OUTPUT_CAPTURE_DIR:dir,AK_OUTPUT_CAPTURE_FRAMES:'120,350,450',...(portable?{AK_ASSETS:path.join(bin,'assets')}:{})}});
      await fs.writeFile(path.join(dir,'run.log'),run.stdout+run.stderr);assert.equal(run.status,0,run.stderr?.slice(-1500));
      for(const f of [120,350,450]){
        const im=readPNG(await fs.readFile(path.join(dir,`${f}.png`)));assert.equal(im.w,w);assert.equal(im.h,h);
        for(const [x,y] of [[1,1],[w-2,1],[1,h-2],[w-2,h-2],[w/2|0,1],[1,h/2|0],[w-2,h/2|0],[w/2|0,h-2]]){
          const p=(y*w+x)*4;assert.ok(im.px[p]+im.px[p+1]+im.px[p+2]>20,`${name} frame ${f}: black border at ${x},${y}`);
        }
      }
      assert.notDeepEqual(await fs.readFile(path.join(dir,'350.png')),await fs.readFile(path.join(dir,'450.png')),'Start/Options selection must stay visible');
    }
  }finally{if(before)await fs.writeFile(config,before);else await fs.rm(config,{force:true});}
});
