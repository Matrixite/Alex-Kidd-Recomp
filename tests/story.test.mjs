import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
test('story glyphs have transparent gutters and visible punctuation',async()=>{
  const atlas=readPNG(await fs.readFile(path.join(root,'runtime-assets/story/glyphs.png')));
  for(let code=1;code<=70;code++){
    let visible=0;
    for(let y=0;y<64;y++)for(let x=0;x<64;x++){
      const alpha=atlas.px[(((code>>4)*64+y)*atlas.w+(code%16)*64+x)*4+3];
      if(x<2||x>=62||y<2||y>=62)assert.equal(alpha,0,`Glyph ${code}: artwork crosses filtering gutter`);
      visible+=alpha>0;
    }
    if(code!==11)assert.ok(visible>0,`Missing glyph ${code}`);
  }
});
test('opening story uses HD lettering while preserving scrolling, completion and Start skip',{timeout:100000},async()=>{
  const out=path.join(root,'evidence/captures/story-test');await fs.mkdir(out,{recursive:true});
  await fs.rm(path.join(out,'hd.png'),{force:true});
  for(const skip of [false,true])for(const mode of ['original','hd']){
    const name=mode+(skip?'-skip':'');
    let script=`WAIT 1500\nDUMP_RAM ../../evidence/captures/story-test/${name}-1500.ram\nWAIT 500\nDUMP_RAM ../../evidence/captures/story-test/${name}-2000.ram\nSCREENSHOT ../../evidence/captures/story-test/${name}-native.png\n`;
    script+=skip?`WAIT 200\nPRESS START 10\nWAIT 300\nDUMP_RAM ../../evidence/captures/story-test/${name}-end.ram\n`:
      `WAIT 2000\nDUMP_RAM ../../evidence/captures/story-test/${name}-4000.ram\nWAIT 1000\nDUMP_RAM ../../evidence/captures/story-test/${name}-end.ram\n`;
    const input=path.join(out,name+'.input');await fs.writeFile(input,script);
    const run=spawnSync(path.join(root,'build/native/AlexKiddRecomp.exe'),[
      path.join(root,'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),
      '--max-frames',skip?'2512':'5002','--turbo','--no-launcher','--input-script',input],{
      cwd:root,encoding:'utf8',windowsHide:true,timeout:35000,env:{...process.env,
        LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',GENESIS_STRICT_JSR_STACK:'1',AK_VIDEO:mode,
        AK_CAPTURE_FRAME:'2000',AK_CAPTURE_PATH:path.join(out,skip?'hd-skip.png':'hd.png')}});
    assert.equal(run.status,0,run.stderr?.slice(-2000));
  }
  for(const skip of [false,true]){
    const suffix=skip?'-skip':'';
    for(const f of [1500,2000,...(skip?[]:[4000]),'end']){
      const ram=await fs.readFile(path.join(out,`hd${suffix}-${f}.ram`));
      assert.deepEqual(ram,await fs.readFile(path.join(out,`original${suffix}-${f}.ram`)));
      assert.equal(ram[0xc141],f==='end'?0x84:0xa0);
    }
    assert.deepEqual(await fs.readFile(path.join(out,`hd${suffix}-native.png`)),await fs.readFile(path.join(out,`original${suffix}-native.png`)));
  }
  assert.ok(await fs.stat(path.join(out,'hd.png')).then(()=>true,()=>false),'Opening story must have an HD presentation');
  const hd=readPNG(await fs.readFile(path.join(out,'hd.png'))),native=readPNG(await fs.readFile(path.join(out,'original-native.png')));
  assert.equal(hd.w,1280);assert.equal(hd.h,896);
  let changed=0;const colors=new Set();
  for(let y=0;y<hd.h;y++)for(let x=0;x<hd.w;x++){
    const c=hd.px.readUInt32LE((y*hd.w+x)*4);colors.add(c);
    if(c!==native.px.readUInt32LE(((y>>2)*native.w+(x>>2))*4))changed++;
  }
  assert.ok(colors.size>64,'HD lettering must contain smooth shading');
  assert.ok(changed>30000,'Story lettering must visibly change');
});
