import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
test('Janken uses HD artwork and preserves the original simulation', {timeout:120000},async()=>{
  const scenario=JSON.parse(await fs.readFile(path.join(root,'tests/scenarios/town-janken.json'),'utf8'));
  const out=path.join(root,'evidence/captures/janken-test');await fs.mkdir(out,{recursive:true});
  await fs.rm(path.join(out,'hd.png'),{force:true});
  for(const mode of ['original','hd']){
    const captures=path.join(out,mode);await fs.mkdir(captures,{recursive:true});
    for(const frame of [7000,7200,7250,7300,7600,8000])await fs.rm(path.join(captures,frame+'.png'),{force:true});
    const actions=new Map();
    const add=(f,line)=>actions.set(f,[...(actions.get(f)||[]),line]);
    for(const e of scenario.input)for(const b of e.buttons)add(e.begin,`PRESS ${b} ${e.end-e.begin}`);
    add(7000,`DUMP_RAM ../../evidence/captures/janken-test/${mode}-intro.ram`);
    for(const frame of [7200,7250])add(frame,`DUMP_RAM ../../evidence/captures/janken-test/${mode}-${frame}.ram`);
    add(8600,`DUMP_RAM ../../evidence/captures/janken-test/${mode}.ram`);
    add(8600,`DUMP_VRAM ../../evidence/captures/janken-test/${mode}.vram`);
    let script='',last=0;
    for(const [f,lines] of [...actions].sort((a,b)=>a[0]-b[0])){
      if(f>8600)break;if(f>last)script+=`WAIT ${f-last}\n`;
      script+=lines.join('\n')+'\n';last=f;
    }
    const input=path.join(out,mode+'.input');await fs.writeFile(input,script);
    const run=spawnSync(path.join(root,'build/native/AlexKiddRecomp.exe'),[
      path.join(root,'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),
      '--max-frames','8602','--turbo','--no-launcher','--input-script',input],{
      cwd:root,encoding:'utf8',windowsHide:true,timeout:55000,env:{...process.env,
        LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',GENESIS_STRICT_JSR_STACK:'1',AK_VIDEO:mode,
        AK_CAPTURE_FRAME:'8600',AK_CAPTURE_PATH:path.join(out,'hd.png'),
        AK_AUDIO_TRACE:path.join(out,mode+'-audio.csv'),AK_SOUNDTRACK:'natural',
        AK_OUTPUT_CAPTURE_FRAMES:'7000,7200,7250,7300,7600,8000',AK_OUTPUT_CAPTURE_DIR:captures,
        GENESIS_SCREENSHOT_AT_EXIT:path.join(out,mode+'-native.png')}});
    assert.equal(run.status,0,run.stderr?.slice(-2000));
  }
  const hdRam=await fs.readFile(path.join(out,'hd.ram'));
  assert.equal(hdRam[0xc141],0x94,'Route must reach the Janken stage');
  assert.equal(hdRam.readUInt32BE(0xd006),0x3bc2e,'Route must reach the revealed rock pose');
  assert.equal(hdRam[0xc391],0x1b,'Route must reach the tie dialogue');
  const trace=await fs.readFile(path.join(out,'hd-audio.csv'),'utf8');
  assert.match(trace,/,08B\r?\n/,'Janken countdown music must start');
  assert.match(trace,/,101\r?\n/,'Janken voice must be triggered');
  assert.deepEqual(hdRam,await fs.readFile(path.join(out,'original.ram')));
  assert.deepEqual(await fs.readFile(path.join(out,'hd-intro.ram')),await fs.readFile(path.join(out,'original-intro.ram')));
  assert.equal(trace,await fs.readFile(path.join(out,'original-audio.csv'),'utf8'));
  assert.deepEqual(await fs.readFile(path.join(out,'hd-native.png')),await fs.readFile(path.join(out,'original-native.png')));
  const hd=readPNG(await fs.readFile(path.join(out,'hd.png')));
  const original=readPNG(await fs.readFile(path.join(out,'original-native.png')));
  assert.equal(hd.w,1280);assert.equal(hd.h,896);
  let different=0;
  for(let y=0;y<hd.h;y++)for(let x=0;x<hd.w;x++)
    if(hd.px.readUInt32LE((y*hd.w+x)*4)!==original.px.readUInt32LE(((y>>2)*original.w+(x>>2))*4))different++;
  assert.ok(different>hd.w*hd.h*.5,'The theatre must use substantial HD artwork');
  let goldText=0;
  for(let y=64;y<224;y++)for(let x=128;x<1152;x++){
    const p=(y*hd.w+x)*4,r=hd.px[p],g=hd.px[p+1],b=hd.px[p+2];
    if(r>180&&g>100&&g<r&&b<g*.85)goldText++;
  }
  assert.ok(goldText>1500,'Janken dialogue must use the smooth gold HD font');
  let whiteCounter=0;
  for(let y=704;y<768;y++)for(let x=32;x<352;x++){
    const p=(y*hd.w+x)*4;
    if(hd.px[p]===255&&hd.px[p+1]===255&&hd.px[p+2]===255)whiteCounter++;
  }
  assert.ok(whiteCounter<100,'The money counter must replace its white pixel glyphs');
  for(const [frame,actorY] of [[7200,120],[7250,96]]){
    const ram=await fs.readFile(path.join(out,`hd-${frame}.ram`));
    assert.ok(ram.equals(await fs.readFile(path.join(out,`original-${frame}.ram`))),'Cursor presentation changed selection state');
    assert.equal(ram.readUInt32BE(0xe246),0x52ee,'Selection hand frame must be live');
    assert.equal(ram.readUInt16BE(0xe254)-128,actorY,'Hand must follow No/Yes selection');
    const shot=readPNG(await fs.readFile(path.join(out,'hd',frame+'.png'))),scale=shot.w/320,colors=new Set();
    for(let y=(actorY-16)*scale;y<actorY*scale;y++)for(let x=28*scale;x<44*scale;x++)
      colors.add(shot.px.readUInt32LE((y*shot.w+x)*4));
    assert.ok(colors.size>64,`Frame ${frame}: selection hand must use smooth HD shading`);
  }
  for(const frame of [7000,7300,7600]){
    const shot=readPNG(await fs.readFile(path.join(out,'hd',frame+'.png'))),scale=shot.w/1280;
    let gold=0,area=0;
    for(let y=256*scale;y<288*scale;y++)for(let x=1040*scale;x<1168*scale;x++){
      const p=(y*shot.w+x)*4,r=shot.px[p],g=shot.px[p+1],b=shot.px[p+2];area++;
      if(r>180&&g>100&&g<r&&b<g*.85)gold++;
    }
    assert.ok(frame===7600?gold===0:gold>area*.05,`Frame ${frame}: PUSH must use HD lettering and retain its blink timing`);
  }
});
