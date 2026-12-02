// Normal-speed device test. Run alone so other benchmarks do not starve audio.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
const out=path.join(root,'evidence/captures/audio-crackle');await fs.mkdir(out,{recursive:true});
const label=portable?'package':'buffered';
const dump=path.join(out,`${label}-delivery.txt`),log=path.join(out,`${label}-realtime.log`);
if(!process.argv.includes('--check-before')){
  const script=path.join(out,'playback.input');
  await fs.writeFile(script,'WAIT 1200\nPRESS START 10\nWAIT 300\nPRESS START 10\nWAIT 340\nPRESS C 12\nWAIT 60\nPRESS B 8\n');
  await fs.rm(dump,{force:true});await fs.rm(log,{force:true});
  const binary=path.join(root,portable?'dist/AlexKiddRecomp/AlexKiddRecomp.exe':'build/native/AlexKiddRecomp.exe');
  const rom=path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md');
  const run=spawnSync(binary,[rom,'--measure-runtime','2400','--no-launcher','--input-script',script],{
    cwd:root,encoding:'utf8',windowsHide:true,timeout:90000,env:{...process.env,
      ...(portable?{AK_ASSETS:path.join(root,'dist/AlexKiddRecomp/assets')}:{}),
      LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',AK_VIDEO:'hd',AK_SOUNDTRACK:'natural',AK_AUDIO_DELIVERY_DUMP:dump}});
  await fs.writeFile(log,(run.stdout||'')+(run.stderr||''));
  assert.equal(run.status,0,run.stderr?.slice(-2000));
}
const before=process.argv.includes('--check-before');
const delivery=await fs.readFile(before?path.join(out,'natural-delivery.txt'):dump,'utf8');
const output=await fs.readFile(before?path.join(out,'natural-realtime.log'):log,'utf8');
const match=delivery.match(/pushed=(\d+) pulled=(\d+) concealed=(\d+) conceal_events=(\d+) overflow=(\d+)/);
assert.ok(match,'Missing audio callback delivery measurements');
const [pushed,pulled,concealed,concealEvents,overflow]=match.slice(1).map(Number);
const bench=JSON.parse(output.match(/GENESISRECOMP_BENCHMARK (\{[^\r\n]+\})/)[1]);
assert.equal(bench.complete,true);assert.ok(Math.abs(bench.fps-49.7015)<1,'Host did not sustain normal PAL speed');
assert.ok(Math.abs(pushed-2400*313*3420/240)<=2400,'Audio duration does not match PAL video');
const deviceRate=Number(output.match(/internal -> (\d+) Hz device/)[1]);
assert.ok(pulled>bench.seconds*deviceRate*.95,'Device callback was not running continuously');
assert.equal(overflow,0,'Playback dropped source samples');
assert.equal(concealed,0,'Playback repeated samples to conceal a buffer underrun');
console.log(JSON.stringify({portable,frames:bench.frames,seconds:bench.seconds,fps:bench.fps,pushed,pulled,concealed,concealEvents,overflow},null,2));
