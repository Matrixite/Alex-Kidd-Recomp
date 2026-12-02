import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
const group=portable?'audio-package':'audio-test';
test('natural and retro audio follow game commands without changing gameplay',{timeout:120000},async()=>{
  const out=path.join(root,'evidence/captures',group);await fs.mkdir(out,{recursive:true});
  const waves=[],rams=[];
  for(const mode of ['original','natural','retro']){
    const input=path.join(root,'build/native',`audio-${mode}.input`);
    await fs.writeFile(input,`WAIT 1200\nPRESS START 10\nWAIT 300\nPRESS START 10\nWAIT 340\nPRESS C 12\nWAIT 60\nPRESS B 8\nWAIT 50\nDUMP_RAM ../../evidence/captures/${group}/${mode}.ram\n`);
    for(const ext of ['wav','ram','csv'])await fs.rm(path.join(out,`${mode}.${ext}`),{force:true});
    const run=spawnSync(path.join(root,portable?'dist/AlexKiddRecomp/AlexKiddRecomp.exe':'build/native/AlexKiddRecomp.exe'),[
      path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),
      '--max-frames','1952','--turbo','--no-launcher','--input-script',input,'--wav',path.join(out,`${mode}.wav`)],
      {cwd:root,encoding:'utf8',timeout:35000,windowsHide:true,env:{...process.env,LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',
        ...(portable?{AK_ASSETS:path.join(root,'dist/AlexKiddRecomp/assets')}:{}),
        AK_VIDEO:'original',AK_SOUNDTRACK:mode,AK_AUDIO_TRACE:path.join(out,`${mode}.csv`)}});
    assert.equal(run.status,0,run.stderr?.slice(-2000));
    const wav=await fs.readFile(path.join(out,`${mode}.wav`));
    assert.equal(wav.readUInt32LE(24),Math.floor(53203424/240),'WAV header must use PAL sample clock');
    // A PAL header cannot compensate for an NTSC-sized audio drain.
    const samples=(wav.length-44)/4,expected=1952*313*3420/240;
    assert.ok(Math.abs(samples-expected)<=1952,
      `${mode}: ${samples} stereo samples, expected about ${expected} for 1952 PAL frames`);
    let audible=0;for(let i=44;i<wav.length;i+=200)if(Math.abs(wav.readInt16LE(i))>100)audible++;
    assert.ok(audible>100,'expected audible soundtrack');waves.push(wav);
    rams.push(await fs.readFile(path.join(out,`${mode}.ram`)));
    if(mode!=='original'){
      const trace=await fs.readFile(path.join(out,`${mode}.csv`),'utf8');
      assert.match(trace,/,081\r?\n/);assert.match(trace,/,082\r?\n/);
      assert.match(trace,/,0[A-B][0-9A-F]\r?\n/,'expected an accepted gameplay effect');
    }
  }
  assert.deepEqual(rams[1],rams[0]);assert.deepEqual(rams[2],rams[0]);
  assert.ok(!waves[0].equals(waves[1]));assert.ok(!waves[1].equals(waves[2]));
});
