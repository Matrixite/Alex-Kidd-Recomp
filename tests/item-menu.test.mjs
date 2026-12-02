import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
const group=portable?'item-menu-package':'item-menu-test';
test('HD Pick One preserves quantities, item selection, equipped markers and Exit',{timeout:90000},async()=>{
  const frames=[1000,1100,1250,1400,1550,1680,1900];
  for(const mode of ['original','hd','toggle']){
    const dir=path.join(root,'evidence/captures',group,mode);await fs.mkdir(dir,{recursive:true});
    const events=new Map(),add=(f,s)=>events.set(f,[...(events.get(f)||[]),s]);
    for(const [f,key] of [[200,'START'],[300,'START'],[400,'START'],[800,'START'],[1050,'A'],[1150,'RIGHT'],[1200,'A'],[1300,'DOWN'],[1350,'A'],[1450,'RIGHT'],[1500,'A'],[1600,'UP'],[1650,'UP'],[1700,'A']])if(f!==300||mode==='original')add(f,`PRESS ${key} 1`);
    // Seed owned items before opening the real menu, then use normal inputs.
    for(const [i,a] of [0xfe29,0xfe25,0xfe26,0xfe27,0xfe28,0xfe2b,0xfe2a].entries())add(750,`WRITE_RAM8 FF${a.toString(16)} ${i+1}`);
    if(mode==='toggle'){add(1020,'HOST_KEY F10');add(1320,'HOST_PAD leftstick');}
    for(const f of frames){
      add(f,`DUMP_RAM ../../evidence/captures/${group}/${mode}/${f}.ram`);
      add(f,`DUMP_VRAM ../../evidence/captures/${group}/${mode}/${f}.vram`);
      for(const ext of ['ram','vram','png'])await fs.rm(path.join(dir,`${f}.${ext}`),{force:true});
    }
    for(const f of ['hd.png','native.png'])await fs.rm(path.join(dir,f),{force:true});
    let script='',last=0;
    for(const [f,commands] of [...events].sort((a,b)=>a[0]-b[0])){script+=`WAIT ${f-last}\n${commands.join('\n')}\n`;last=f;}
    const input=path.join(dir,'input.txt');await fs.writeFile(input,script);
    const run=spawnSync(path.join(root,portable?'dist/AlexKiddRecomp/AlexKiddRecomp.exe':'build/native/AlexKiddRecomp.exe'),[
      path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),
      '--max-frames','1902','--turbo','--no-launcher','--input-script',input],{
      cwd:root,encoding:'utf8',windowsHide:true,timeout:25000,env:{...process.env,
        ...(portable?{AK_ASSETS:path.join(root,'dist/AlexKiddRecomp/assets')}:{}),
        LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'0',LNG_TEST_HIDDEN:'1',GENESIS_STRICT_JSR_STACK:'1',
        AK_VIDEO:mode==='original'?'original':'hd',AK_CAPTURE_FRAME:'1000',AK_CAPTURE_PATH:path.join(dir,'hd.png'),
        AK_OUTPUT_CAPTURE_FRAMES:frames.join(','),AK_OUTPUT_CAPTURE_DIR:dir,GENESIS_SCREENSHOT_AT_EXIT:path.join(dir,'native.png')}});
    await fs.writeFile(path.join(dir,'run.log'),(run.stdout||'')+(run.stderr||''));assert.equal(run.status,0,run.stderr?.slice(-1800));
  }
  const read=(mode,f,ext='ram')=>fs.readFile(path.join(root,'evidence/captures',group,mode,`${f}.${ext}`));
  for(const f of frames){
    const ram=await read('hd',f);assert.equal(ram[0xc141],f===1900?0x88:0x9c,`scene at ${f}`);
    for(const mode of ['original','toggle'])for(const ext of ['ram','vram'])assert.ok((await read(mode,f,ext)).equals(await read('hd',f,ext)),`${ext} changed at ${f}`);
    assert.ok((await read('toggle',f,'png')).equals(await read('hd',f,'png')),`blocked menu graphics switch at ${f}`);
  }
  assert.equal((await read('hd',1100))[0xfe29],0,'Bracelet must be consumed');
  assert.equal((await read('hd',1250)).readUInt16BE(0xfe22),1,'Bike must equip');
  assert.equal((await read('hd',1400))[0xc2aa],1,'Cloak must equip');
  assert.equal((await read('hd',1550))[0xc2ab],1,'Pendant must equip');
  assert.equal((await read('hd',1680))[0xe164],1,'Exit must be selected');
  assert.ok(!(await read('hd',1000,'png')).equals(await read('original',1000,'png')),'Pick One must use HD rendering');
  const shot=readPNG(await read('hd','hd','png'));
  assert.equal(shot.w,1280);assert.equal(shot.h,896);
  let gold=0;for(let y=80;y<152;y++)for(let x=180;x<760;x++){let p=(y*shot.w+x)*4;if(shot.px[p]>180&&shot.px[p+1]>100&&shot.px[p+2]<shot.px[p+1]*.85)gold++;}
  assert.ok(gold>1000,'Pick One heading must use HD gold lettering');
});
