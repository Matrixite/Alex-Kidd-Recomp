import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
const group=(portable?'music-option-package':'music-option')+(process.env.AK_TEST_VIDEO==='original'?'-original':'')+(process.env.GENESIS_FORCE_INTERP==='1'?'-interp':'');
test('Options switches original/remixed music immediately and retains it after leaving',{timeout:150000},async()=>{
  const results={};
  for(const name of ['natural','original','switch']){
    const dir=path.join(root,'evidence/captures',group,name);await fs.mkdir(dir,{recursive:true});
    const events=new Map(),add=(f,s)=>events.set(f,[...(events.get(f)||[]),s]);
    for(const [f,key] of [[200,'START'],[300,'START'],[400,'DOWN'],[500,'START'],[800,'DOWN'],[850,'DOWN'],[900,'DOWN'],[950,'DOWN'],[1000,'DOWN'],[1050,'DOWN'],[1650,'UP'],[1700,'A'],[2100,'START'],[2200,'START'],[2300,'START']])if(f!==200||process.env.AK_TEST_VIDEO==='original')add(f,`PRESS ${key} 1`);
    if(name==='switch'){add(1200,'PRESS RIGHT 10');add(1500,'PRESS LEFT 10');}
    for(const f of [1150,1350,1600,2000,2700]){
      add(f,`DUMP_RAM ../../evidence/captures/${group}/${name}/${f}.ram`);
      for(const ext of ['ram','png'])await fs.rm(path.join(dir,`${f}.${ext}`),{force:true});
    }
    let last=0,script='';for(const [f,commands] of [...events].sort((a,b)=>a[0]-b[0])){script+=`WAIT ${f-last}\n${commands.join('\n')}\n`;last=f;}
    const input=path.join(dir,'input.txt');await fs.writeFile(input,script);
    await fs.rm(path.join(dir,'audio.wav'),{force:true});
    const run=spawnSync(path.join(root,portable?'dist/AlexKiddRecomp/AlexKiddRecomp.exe':'build/native/AlexKiddRecomp.exe'),[
      path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),
      '--max-frames','2702','--turbo','--no-launcher','--input-script',input,'--wav',path.join(dir,'audio.wav')],{
      cwd:root,encoding:'utf8',windowsHide:true,timeout:40000,env:{...process.env,
        ...(portable?{AK_ASSETS:path.join(root,'dist/AlexKiddRecomp/assets')}:{}),
        LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'0',LNG_TEST_HIDDEN:'1',GENESIS_STRICT_JSR_STACK:'1',
        AK_SOUNDTRACK:name==='original'?'original':'natural',AK_VIDEO:process.env.AK_TEST_VIDEO||'hd',
        AK_OUTPUT_CAPTURE_FRAMES:'1150,1350,1600,2000,2700',AK_OUTPUT_CAPTURE_DIR:dir}});
    const log=(run.stdout||'')+(run.stderr||'');await fs.writeFile(path.join(dir,'run.log'),log);assert.equal(run.status,0,log.slice(-1800));
    results[name]={log,wav:await fs.readFile(path.join(dir,'audio.wav'))};
  }
  assert.match(results.switch.log,/\[MUSIC\] Original/,'Music row must switch to original');
  assert.match(results.switch.log,/\[MUSIC\] Remixed/,'Music row must switch back to remixed');
  assert.equal((results.switch.log.match(/\[MUSIC\]/g)||[]).length,2,'Holding a button must not repeat toggles');
  if(process.env.AK_TEST_VIDEO==='original'){
    const shot=readPNG(await fs.readFile(path.join(root,'evidence/captures',group,'switch','1350.png'))),scale=shot.w/320;
    const background=shot.px.readUInt32LE(((140*scale)*shot.w+110*scale)*4);
    for(let y=150*scale;y<166*scale;y++)for(let x=100*scale;x<116*scale;x++)
      assert.equal(shot.px.readUInt32LE((y*shot.w+x)*4),background,'Native Exit hand must be completely hidden while Music has focus');
  }
  const segment=(wav,start,end)=>wav.subarray(44+Math.floor(start*313*3420/240)*4,44+Math.floor(end*313*3420/240)*4);
  assert.ok(segment(results.switch.wav,1350,1400).equals(segment(results.original.wav,1350,1400)),'Original selection must output the native audio stream');
  assert.ok(segment(results.switch.wav,1570,1620).equals(segment(results.natural.wav,1570,1620)),'Remix must resume at its current position without restarting');
  assert.ok(segment(results.switch.wav,1800,1950).equals(segment(results.natural.wav,1800,1950)),'Selection must survive leaving Options');
  assert.ok(segment(results.switch.wav,2600,2680).equals(segment(results.natural.wav,2600,2680)),'Selection must survive starting gameplay');
  assert.ok(!segment(results.original.wav,1350,1400).equals(segment(results.natural.wav,1350,1400)),'References must contain different audible music');
  for(const f of [1150,1350,1600,2000,2700]){
    const ram=await fs.readFile(path.join(root,'evidence/captures',group,'switch',`${f}.ram`));
    assert.equal(ram[0xc141],f===2700?0x88:f===2000?0x84:0xa8);
    for(const name of ['natural','original'])assert.ok(ram.equals(await fs.readFile(path.join(root,'evidence/captures',group,name,`${f}.ram`))),'Music selection must not alter guest state');
  }
});
