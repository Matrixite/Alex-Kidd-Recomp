import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
const group=(portable?'graphics-options-package':'graphics-options')+(process.env.AK_TEST_VIDEO==='original'?'-original':'');
test('Graphics submenu applies display settings and restores them on next launch',{timeout:90000},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native'),dir=path.join(root,'evidence/captures',group);
  await fs.mkdir(dir,{recursive:true});
  const settings=path.join(bin,'settings.ini'),before=await fs.readFile(settings).catch(()=>null);
  const env={...process.env,LNG_SCRIPT:'1',LNG_TEST_HIDDEN:'1',AK_TEST_ROM_INTRO:'0',GENESIS_STRICT_JSR_STACK:'1',AK_VIDEO:process.env.AK_TEST_VIDEO||'hd',
    ...(portable?{AK_ASSETS:path.join(root,'dist/AlexKiddRecomp/assets')}:{}),AK_OUTPUT_CAPTURE_FRAMES:'1180,1600,2000,2400',AK_OUTPUT_CAPTURE_DIR:dir};
  const exe=path.join(bin,'AlexKiddRecomp.exe'),rom=path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md');
  try{
    await fs.writeFile(settings,'[video]\nwindow_scale=2\nfullscreen=0\nlinear_filter=1\n[rewind]\nenabled=0\n[launcher]\nskip_launcher=1\n');
    const events=new Map(),add=(f,s)=>events.set(f,[...(events.get(f)||[]),s]);
    const keys=[[200,'START'],[300,'START'],[400,'DOWN'],[500,'START'],[800,'DOWN'],[850,'DOWN'],[900,'DOWN'],[950,'DOWN'],[1000,'DOWN'],[1050,'DOWN'],[1100,'DOWN'],[1150,'A'],
      [1200,'RIGHT'],[1250,'DOWN'],[1300,'RIGHT'],[1350,'DOWN'],[1400,'RIGHT'],[1450,'DOWN'],[1455,'RIGHT'],[1460,'DOWN'],[1500,'A'],
      [1640,'UP'],[1650,'UP'],[1700,'UP'],[1750,'LEFT'],[1800,'DOWN'],[1850,'DOWN'],[1860,'DOWN'],[1900,'A'],
      [2005,'UP'],[2015,'RIGHT'],[2025,'UP'],[2035,'RIGHT'],[2050,'B'],[2100,'UP'],[2150,'UP'],[2200,'A']];
    for(const [f,key]of keys)if(f!==200||process.env.AK_TEST_VIDEO==='original')add(f,`PRESS ${key} 1`);
    for(const f of [1180,1600,2000,2400]){
      add(f,`DUMP_RAM ../../evidence/captures/${group}/${f}.ram`);
      for(const ext of ['png','ram'])await fs.rm(path.join(dir,`${f}.${ext}`),{force:true});
    }
    let script='',last=0;for(const [f,commands]of [...events].sort((a,b)=>a[0]-b[0])){script+=`WAIT ${f-last}\n${commands.join('\n')}\n`;last=f;}
    const input=path.join(dir,'input.txt');await fs.writeFile(input,script);
    const run=spawnSync(exe,[rom,'--no-launcher','--turbo','--max-frames','2402','--input-script',input],{cwd:root,env,encoding:'utf8',windowsHide:true,timeout:50000});
    const log=(run.stdout||'')+(run.stderr||'');await fs.writeFile(path.join(dir,'run.log'),log);assert.equal(run.status,0,log.slice(-1800));
    assert.match(log,/\[GRAPHICS\] Applied 800x600 fullscreen=1 filter=0/);
    assert.match(log,/\[GRAPHICS\] Applied 800x600 fullscreen=0 filter=0/);
    assert.equal((log.match(/\[GRAPHICS\] Applied/g)||[]).length,2,'Back must discard unapplied display/filter changes');
    const screen=readPNG(await fs.readFile(path.join(dir,'2000.png')));assert.equal(screen.w,800);assert.equal(screen.h,600);
    const saved=await fs.readFile(settings,'utf8');assert.match(saved,/window_width\s*=\s*800/);assert.match(saved,/window_height\s*=\s*600/);
    assert.match(saved,/fullscreen\s*=\s*0/);assert.match(saved,/linear_filter\s*=\s*0/);
    assert.match(saved,/adaptive_widescreen\s*=\s*0/,'The Widescreen toggle must save and Back must discard its subsequent draft');
    assert.equal((saved.match(/^window_width\s*=/gm)||[]).length,1,'Save must not duplicate video settings');
    for(const f of [1180,1600,2000,2400])assert.equal((await fs.readFile(path.join(dir,`${f}.ram`)))[0xc141],f===2400?0x84:0xa8,'Native menu must not react behind Graphics');
    const restarted=spawnSync(exe,[rom,'--no-launcher','--turbo','--max-frames','40'],{cwd:root,env:{...env,AK_OUTPUT_CAPTURE_FRAMES:'30'},encoding:'utf8',windowsHide:true,timeout:15000});
    assert.equal(restarted.status,0,restarted.stderr);assert.match(restarted.stdout+restarted.stderr,/\[VIDEO\] window 800x600/);
    const restored=readPNG(await fs.readFile(path.join(dir,'30.png')));assert.equal(restored.w,800);assert.equal(restored.h,600);
  }finally{if(before)await fs.writeFile(settings,before);else await fs.rm(settings,{force:true});}
});
