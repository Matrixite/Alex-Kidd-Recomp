import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));

function assertGoldGameOver(hd,original){
  // Keep the original panel around the HD text and its exact screen position.
  for(let y=92;y<116;y++)for(let x=84;x<236;x++)if(y<96||y>=112||x<88||x>=232)
    assert.equal(hd.px.readUInt32LE(((y*4)*hd.w+x*4)*4),original.px.readUInt32LE((y*original.w+x)*4));
  for(const [i,char] of [...'Game Over'].entries()){
    let gold=0,white=0;
    for(let y=96*4;y<112*4;y++)for(let x=(88+i*16)*4;x<(104+i*16)*4;x++){
      const p=(y*hd.w+x)*4,r=hd.px[p],g=hd.px[p+1],b=hd.px[p+2];
      if(r>180&&g>100&&g<r&&b<g*.85)gold++;
      if(r===255&&g===255&&b===255)white++;
    }
    assert.ok(char===' '?gold===0:gold>150,`Game Over character ${char} must use gold HD lettering (${gold})`);
    assert.equal(white,0,'Native white Game Over glyphs must be replaced');
  }
}

test('Game Over retains HD scenery and preserves the original return to title',{timeout:90000},async()=>{
  const scenario=JSON.parse(await fs.readFile(path.join(root,'tests/scenarios/game-over.json'),'utf8'));
  const out=path.join(root,'evidence/captures/game-over-test');await fs.mkdir(out,{recursive:true});
  await fs.rm(path.join(out,'hd.png'),{force:true});
  for(const mode of ['original','hd']){
    const actions=new Map(),add=(f,line)=>actions.set(f,[...(actions.get(f)||[]),line]);
    for(const e of scenario.input)for(const b of e.buttons)add(e.begin,`PRESS ${b} ${e.end-e.begin}`);
    for(const f of [3200,3400])add(f,`DUMP_RAM ../../evidence/captures/game-over-test/${mode}-${f}.ram`);
    add(3200,`SCREENSHOT ../../evidence/captures/game-over-test/${mode}-native.png`);
    add(3200,`DUMP_VRAM ../../evidence/captures/game-over-test/${mode}.vram`);
    let script='',last=0;
    for(const [f,lines] of [...actions].sort((a,b)=>a[0]-b[0])){
      if(f>last)script+=`WAIT ${f-last}\n`;script+=lines.join('\n')+'\n';last=f;
    }
    const input=path.join(out,mode+'.input');await fs.writeFile(input,script);
    const run=spawnSync(path.join(root,'build/native/AlexKiddRecomp.exe'),[
      path.join(root,'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),
      '--max-frames',String(scenario.frames),'--turbo','--no-launcher','--input-script',input],{
      cwd:root,encoding:'utf8',windowsHide:true,timeout:40000,env:{...process.env,
        LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',GENESIS_STRICT_JSR_STACK:'1',AK_VIDEO:mode,
        AK_CAPTURE_FRAME:'3200',AK_CAPTURE_PATH:path.join(out,'hd.png')}});
    assert.equal(run.status,0,run.stderr?.slice(-2000));
  }
  for(const [f,scene] of [[3200,0xac],[3400,0x84]]){
    const ram=await fs.readFile(path.join(out,`hd-${f}.ram`));
    assert.equal(ram[0xc141],scene,`Expected scene at frame ${f}`);
    assert.deepEqual(ram,await fs.readFile(path.join(out,`original-${f}.ram`)));
  }
  assert.deepEqual(await fs.readFile(path.join(out,'hd-native.png')),await fs.readFile(path.join(out,'original-native.png')));
  const hd=readPNG(await fs.readFile(path.join(out,'hd.png')));
  const original=readPNG(await fs.readFile(path.join(out,'original-native.png')));
  assert.equal(hd.w,1280);assert.equal(hd.h,896);
  assertGoldGameOver(hd,original);
  let changed=0;
  for(let y=0;y<hd.h;y++)for(let x=0;x<hd.w;x++)
    if(hd.px.readUInt32LE((y*hd.w+x)*4)!==original.px.readUInt32LE(((y>>2)*original.w+(x>>2))*4))changed++;
  assert.ok(changed>hd.w*hd.h*.2,'Game Over must keep substantial HD scenery');
  // These opaque black pixels are the blue bounce blocks' right-hand shadows.
  // Transparent gaps in the HD painting used to expose green foliage here.
  // Allow the painting's near-black shading, but require the same dark result
  // on all three identical blocks despite the different foliage behind them.
  for(const x of [199,215,231])for(const y of [54,55,56,57]){
    const native=(y*original.w+x)*4,painted=((y*4+2)*hd.w+x*4+2)*4;
    assert.equal(original.px.readUInt32LE(native),0xff000000,'Fixture must contain a solid black block shadow');
    assert.ok(Math.max(...hd.px.subarray(painted,painted+3))<=16,`Bounce block shadow missing at ${x},${y}`);
    const first=((y*4+2)*hd.w+199*4+2)*4;
    assert.equal(hd.px.readUInt32LE(painted),hd.px.readUInt32LE(first),'Opaque block shadows must not pick up the scenery behind them');
  }
  for(const [name,rx,ry,rw,rh] of [['chests',58,162,60,28],['platforms',186,42,44,12]]){
    let different=0;
    for(let y=ry*4;y<(ry+rh)*4;y++)for(let x=rx*4;x<(rx+rw)*4;x++)
      if(hd.px.readUInt32LE((y*hd.w+x)*4)!==original.px.readUInt32LE(((y>>2)*original.w+(x>>2))*4))different++;
    assert.ok(different>rw*rh*16*.5,`${name} must use HD object art`);
  }
});

test('Janken Game Over retains the same HD lettering and native panel',{timeout:100000},async()=>{
  const route=JSON.parse(await fs.readFile(path.join(root,'tests/scenarios/town-janken.json'),'utf8'));
  const out=path.join(root,'evidence/captures/janken-game-over');await fs.mkdir(out,{recursive:true});
  await fs.rm(path.join(out,'hd.png'),{force:true});
  for(const mode of ['original','hd']){
    const events=new Map(),add=(f,line)=>events.set(f,[...(events.get(f)||[]),line]);
    for(const e of route.input)if(e.begin<7100)for(const b of e.buttons)add(e.begin,`PRESS ${b} ${e.end-e.begin}`);
    // Reach the real theatre using input, then invoke the ROM's Game Over
    // initializer. This is a presentation fixture, not a natural losing run.
    add(7200,'WRITE_RAM8 FFC141 2C');
    add(7250,`DUMP_RAM ../../evidence/captures/janken-game-over/${mode}.ram`);
    add(7250,`SCREENSHOT ../../evidence/captures/janken-game-over/${mode}-native.png`);
    let script='',last=0;
    for(const [frame,lines] of [...events].sort((a,b)=>a[0]-b[0])){
      script+=`WAIT ${frame-last}\n`+lines.join('\n')+'\n';last=frame;
    }
    const input=path.join(out,mode+'.input');await fs.writeFile(input,script);
    const run=spawnSync(path.join(root,'build/native/AlexKiddRecomp.exe'),[
      path.join(root,'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),
      '--max-frames','7252','--turbo','--no-launcher','--input-script',input],{
      cwd:root,encoding:'utf8',windowsHide:true,timeout:45000,env:{...process.env,
        LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',GENESIS_STRICT_JSR_STACK:'1',AK_VIDEO:mode,
        AK_CAPTURE_FRAME:'7250',AK_CAPTURE_PATH:path.join(out,'hd.png')}});
    assert.equal(run.status,0,run.stderr?.slice(-1500));
  }
  const ram=await fs.readFile(path.join(out,'hd.ram'));
  assert.equal(ram[0xc141],0xac);assert.notEqual(ram[0xc1c8],0);
  assert.ok(ram.equals(await fs.readFile(path.join(out,'original.ram'))));
  assert.ok((await fs.readFile(path.join(out,'hd-native.png'))).equals(await fs.readFile(path.join(out,'original-native.png'))));
  assertGoldGameOver(readPNG(await fs.readFile(path.join(out,'hd.png'))),readPNG(await fs.readFile(path.join(out,'original-native.png'))));
});
