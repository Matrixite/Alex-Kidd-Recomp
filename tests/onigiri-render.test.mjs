import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
test('six live onigiri poses retain solid seaweed with unchanged guest simulation',{timeout:60000},async()=>{
  const out=path.join(root,'evidence/captures/onigiri');await fs.mkdir(out,{recursive:true});
  const poses=[0x39f90,0x39f98,0x39fa0,0x39fa8,0x39fb0,0x39fb8];
  // Deliberate rendering fixture: place six initialized native food actors in
  // round one. This tests the live SAT matcher, not a complete level route.
  let script='WAIT 1200\nPRESS START 10\nWAIT 300\nPRESS START 10\nWAIT 300\n';
  for(const [i,pose] of poses.entries()){
    const a=0xd400+i*64,hex=n=>n.toString(16);
    for(let o=0;o<64;o+=4)script+=`WRITE_RAM32 ${hex(0xff0000+a+o)} 0\n`;
    for(const [o,size,value] of [[0,8,0xc3],[6,32,pose],[0x11,8,8],[0x12,8,1],[0x13,8,0x20],[0x14,16,218],[0x18,16,232+i*32]])
      script+=`WRITE_RAM${size} ${hex(0xff0000+a+o)} ${hex(value)}\n`;
  }
  for(const mode of ['original','hd']){
    const input=path.join(out,mode+'.input');
    await fs.writeFile(input,script+`WAIT 4\nDUMP_RAM ../../evidence/captures/onigiri/${mode}.ram\nSCREENSHOT ../../evidence/captures/onigiri/${mode}-native.png\n`);
    const run=spawnSync(path.join(root,'build/native/AlexKiddRecomp.exe'),[
      path.join(root,'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),
      '--max-frames','1806','--turbo','--no-launcher','--input-script',input],{
      cwd:root,encoding:'utf8',windowsHide:true,timeout:25000,env:{...process.env,
        LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',GENESIS_STRICT_JSR_STACK:'1',AK_VIDEO:mode,
        AK_CAPTURE_FRAME:'1804',AK_CAPTURE_PATH:path.join(out,'hd.png')}});
    await fs.writeFile(path.join(out,mode+'.log'),(run.stdout||'')+(run.stderr||''));
    assert.equal(run.status,0,run.stderr?.slice(-1000));
  }
  const ram=await fs.readFile(path.join(out,'hd.ram'));
  assert.ok(ram.equals(await fs.readFile(path.join(out,'original.ram'))),'HD presentation changed guest RAM');
  assert.ok((await fs.readFile(path.join(out,'hd-native.png'))).equals(await fs.readFile(path.join(out,'original-native.png'))),'HD presentation changed native pixels');
  const hd=readPNG(await fs.readFile(path.join(out,'hd.png')));
  for(const [i,pose] of poses.entries()){
    const a=0xd400+i*64;
    assert.equal(ram.readUInt32BE(a+6),pose,'Fixture pose must remain live');
    const x=(ram.readUInt16BE(a+24)-128)*4,y=(ram.readUInt16BE(a+20)-128)*4;
    // Interior seaweed, with room for the white rice along the edge.
    let dark=0;const colors=new Set();
    for(let yy=y-38;yy<y-26;yy++)for(let xx=x-6;xx<x+6;xx++){
      const p=(yy*hd.w+xx)*4;
      if(Math.max(...hd.px.subarray(p,p+3))<100)dark++;
      colors.add(hd.px.readUInt32LE(p));
    }
    assert.ok(dark>=120,`Pose ${pose.toString(16)} must retain solid seaweed (${dark}/144)`);
    assert.ok(colors.size>16,`Pose ${pose.toString(16)} must use HD shading`);
  }
});
