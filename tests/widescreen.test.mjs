import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
test('adaptive widescreen expands scenery without changing simulation or stretching the core view',{timeout:90000},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native');
  const config=path.join(bin,'settings.ini'),before=await fs.readFile(config).catch(()=>null);
  const group=portable?'widescreen-package':'widescreen';
  try{
    for(const [w,h,mode] of [[960,540,'hd'],[1008,432,'hd'],[960,540,'original']]){
      const images=[],rams=[],canvases=[];
      for(const enabled of [0,1]){
        const name=(mode==='original'?'original-':'')+`${w}-${enabled}`;
        const dir=path.join(root,'evidence/captures',group,name);await fs.mkdir(dir,{recursive:true});
        for(const file of ['750.png','canvas.png','game.ram'])await fs.rm(path.join(dir,file),{force:true});
        await fs.writeFile(config,`[video]\nwindow_width=${w}\nwindow_height=${h}\nfullscreen=0\nlinear_filter=0\nadaptive_widescreen=${enabled}\n[rewind]\nenabled=0\n[launcher]\nskip_launcher=1\n`);
        const input=path.join(dir,'input.txt');
        await fs.writeFile(input,`WAIT 200\n${mode==='original'?'PRESS START 1\n':''}WAIT 100\nPRESS START 1\nWAIT 100\nPRESS START 1\nWAIT 350\nDUMP_RAM ../../evidence/captures/${group}/${name}/game.ram\n`);
        const run=spawnSync(path.join(bin,'AlexKiddRecomp.exe'),[path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--no-launcher','--turbo','--max-frames','752','--input-script',input],{
          cwd:root,encoding:'utf8',windowsHide:true,timeout:25000,env:{...process.env,LNG_SCRIPT:'1',LNG_TEST_HIDDEN:'1',AK_VIDEO:mode,AK_TEST_ROM_INTRO:'0',AK_OUTPUT_CAPTURE_DIR:dir,AK_OUTPUT_CAPTURE_FRAMES:'750',AK_CAPTURE_FRAME:'750',AK_CAPTURE_PATH:path.join(dir,'canvas.png'),...(portable?{AK_ASSETS:path.join(bin,'assets')}:{})}});
        await fs.writeFile(path.join(dir,'run.log'),run.stdout+run.stderr);assert.equal(run.status,0,run.stderr?.slice(-1500));
        images.push(readPNG(await fs.readFile(path.join(dir,'750.png'))));rams.push(await fs.readFile(path.join(dir,'game.ram')));
        if(mode==='hd')canvases.push(readPNG(await fs.readFile(path.join(dir,'canvas.png'))));
      }
      assert.ok(rams[0].equals(rams[1]),'Widescreen must not change guest RAM');
      assert.equal(rams[1][0xc141],0x88);
      if(mode==='original'){assert.ok(images[0].px.equals(images[1].px),'Original graphics must stay unchanged');continue;}
      assert.equal(canvases[0].w,1280);assert.equal(canvases[0].h,896);
      assert.equal(canvases[1].w,Math.round(224*w/h)*4);assert.equal(canvases[1].h,896);
      for(let y=0;y<896;y++)assert.ok(canvases[0].px.subarray(y*1280*4,(y+1)*1280*4).equals(canvases[1].px.subarray(y*canvases[1].w*4,(y*canvases[1].w+1280)*4)),`Core artwork changed at row ${y}`);
      const colored=(im,x)=>{let n=0;for(let y=20;y<im.h-20;y++){const p=(y*im.w+x)*4;if(im.px[p]||im.px[p+1]||im.px[p+2])n++;}return n;};
      assert.equal(colored(images[0],w-9),0,'Off retains pillarboxing');
      assert.ok(colored(images[1],8)>100,'On must render scenery in the former side border');
      assert.ok(colored(images[1],w-9)>100,'Both screen edges must be filled');
    }
  }finally{if(before)await fs.writeFile(config,before);else await fs.rm(config,{force:true});}
});

test('wide stage-load fixtures preserve live core rendering and RAM in all eleven rounds',{timeout:180000,skip:process.env.AK_WIDE_SKIP_ROUNDS==='1'},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native');
  const config=path.join(bin,'settings.ini'),before=await fs.readFile(config).catch(()=>null);
  const group=portable?'widescreen-rounds-package':'widescreen-rounds';
  try{
    for(let round=1;round<=11;round++){
      const canvases=[],rams=[];
      for(const enabled of [0,1]){
        const dir=path.join(root,'evidence/captures',group,`${round}-${enabled}`);await fs.mkdir(dir,{recursive:true});
        await fs.writeFile(config,`[video]\nwindow_width=960\nwindow_height=540\nfullscreen=0\nlinear_filter=0\nadaptive_widescreen=${enabled}\n[rewind]\nenabled=0\n[launcher]\nskip_launcher=1\n`);
        const input=path.join(dir,'input.txt');
        await fs.writeFile(input,`WAIT 1200\nPRESS START 10\nWAIT 300\nPRESS START 10\nWAIT 20\nWRITE_RAM16 FFFE0A ${(round-1).toString(16)}\nWAIT 300\nPRESS RIGHT 180\nWAIT 20\nPRESS C 12\nWAIT 160\nDUMP_RAM ../../evidence/captures/${group}/${round}-${enabled}/game.ram\n`);
        for(const file of ['canvas.png','game.ram'])await fs.rm(path.join(dir,file),{force:true});
        const run=spawnSync(path.join(bin,'AlexKiddRecomp.exe'),[path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--no-launcher','--turbo','--max-frames','2002','--input-script',input],{
          cwd:root,encoding:'utf8',windowsHide:true,timeout:25000,env:{...process.env,LNG_SCRIPT:'1',LNG_TEST_HIDDEN:'1',AK_VIDEO:'hd',AK_TEST_ROM_INTRO:'1',AK_CAPTURE_FRAME:'2000',AK_CAPTURE_PATH:path.join(dir,'canvas.png'),...(portable?{AK_ASSETS:path.join(bin,'assets')}:{})}});
        await fs.writeFile(path.join(dir,'run.log'),run.stdout+run.stderr);assert.equal(run.status,0,run.stderr?.slice(-1500));
        canvases.push(readPNG(await fs.readFile(path.join(dir,'canvas.png'))));rams.push(await fs.readFile(path.join(dir,'game.ram')));
      }
      assert.ok(rams[0].equals(rams[1]),`Round ${round}: guest RAM changed`);
      assert.equal(rams[1][0xc141],0x88);assert.equal(rams[1].readUInt16BE(0xfe0a),round-1);
      const [normal,wide]=canvases;assert.equal(normal.w,1280);assert.equal(wide.w,1592);
      let match=false;
      for(let x=0;x<=wide.w-normal.w&&!match;x+=4){
        match=true;
        for(let y=0;y<896&&match;y++)match=normal.px.subarray(y*1280*4,(y+1)*1280*4).equals(wide.px.subarray((y*wide.w+x)*4,(y*wide.w+x+1280)*4));
      }
      assert.ok(match,`Round ${round}: original core artwork must appear unchanged inside the wider canvas`);
    }
  }finally{if(before)await fs.writeFile(config,before);else await fs.rm(config,{force:true});}
});
