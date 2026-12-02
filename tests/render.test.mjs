import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
test('HD scene changes presentation while preserving the exact guest RAM', {timeout:60000},async()=>{
  const out=path.join(root,'evidence/captures/render-test');await fs.mkdir(out,{recursive:true});
  for(const mode of ['original','hd']){
    const input=path.join(root,'build/native',`render-${mode}.input`);
    await fs.writeFile(input,`WAIT 1200\nPRESS START 10\nWAIT 300\nPRESS START 10\nWAIT 320\nPRESS RIGHT 300\nWAIT 20\nPRESS C 12\nWAIT 160\nDUMP_RAM ../../evidence/captures/render-test/${mode}.ram\n`);
    const run=spawnSync(path.join(root,'build/native/AlexKiddRecomp.exe'),[
      path.join(root,'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),
      '--max-frames','2001','--turbo','--no-launcher','--input-script',input],
      {cwd:root,encoding:'utf8',timeout:25000,windowsHide:true,env:{...process.env,LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',
        AK_VIDEO:mode,AK_CAPTURE_FRAME:'2000',AK_CAPTURE_PATH:path.join(out,'hd.png'),GENESIS_SCREENSHOT_AT_EXIT:path.join(out,`${mode}-native.png`)}});
    assert.equal(run.status,0,run.stderr?.slice(-2000));
    assert.doesNotMatch(run.stderr,/unrunnable|FLOOR\]\[UNSAFE|declined miss/);
  }
  assert.deepEqual(await fs.readFile(path.join(out,'hd.ram')),await fs.readFile(path.join(out,'original.ram')));
  assert.deepEqual(await fs.readFile(path.join(out,'hd-native.png')),await fs.readFile(path.join(out,'original-native.png')));
  const hd=readPNG(await fs.readFile(path.join(out,'hd.png')));
  const original=readPNG(await fs.readFile(path.join(out,'original-native.png')));
  assert.equal(hd.w,1280);assert.equal(hd.h,896);
  let different=0;
  for(let y=0;y<hd.h;y++)for(let x=0;x<hd.w;x++){
    if(hd.px.readUInt32LE((y*hd.w+x)*4)!==original.px.readUInt32LE(((y>>2)*original.w+(x>>2))*4))different++;
  }
  assert.ok(different>hd.w*hd.h*.2,`Expected substantial HD artwork; only ${different} pixels changed`);
});
