// Run tests/game-over.test.mjs first to produce the source-build reference.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const pkg=path.join(root,'dist/AlexKiddRecomp');
const out=path.join(root,'build/release test cwd');
await fs.mkdir(out,{recursive:true});
for(const [name,frames,frame] of [['game-over-test',3402,3200],['janken-game-over',7252,7250]]){
const reference=path.join(root,'evidence/captures',name);
const label=name==='game-over-test'?'game-over':name;
const input=path.join(out,label+'.input'),capture=path.join(out,'packaged-'+label+'.png');
await fs.writeFile(input,(await fs.readFile(path.join(reference,'hd.input'),'utf8'))
  .replace(/^(?:DUMP_\w+|SCREENSHOT).*\r?\n/gm,''));
await fs.rm(capture,{force:true});
const run=spawnSync(path.join(pkg,'AlexKiddRecomp.exe'),[
  path.join(pkg,'game.md'),'--max-frames',String(frames),'--turbo','--no-launcher','--input-script',input],{
  cwd:out,encoding:'utf8',windowsHide:true,timeout:55000,env:{...process.env,
    LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',GENESIS_STRICT_JSR_STACK:'1',
    AK_ASSETS:path.join(pkg,'assets'),AK_VIDEO:'hd',AK_SOUNDTRACK:'natural',
    AK_CAPTURE_FRAME:String(frame),AK_CAPTURE_PATH:capture}});
await fs.writeFile(path.join(out,'packaged-'+label+'.log'),(run.stdout||'')+(run.stderr||''));
assert.equal(run.status,0,run.stderr||String(run.error));
assert.ok((await fs.readFile(capture)).equals(await fs.readFile(path.join(reference,'hd.png'))),
  'Packaged Game Over must retain the tested HD lettering, panel and scenery');
console.log(`Packaged ${label} completed ${frames} frames; HD output exactly matches the tested build.`);
}
