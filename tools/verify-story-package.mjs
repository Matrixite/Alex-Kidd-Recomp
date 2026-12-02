// Run tests/story.test.mjs first to produce the source-build reference.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const pkg=path.join(root,'dist/AlexKiddRecomp'),out=path.join(root,'build/release test cwd');
await fs.mkdir(out,{recursive:true});
const capture=path.join(out,'packaged-story.png');await fs.rm(capture,{force:true});
const run=spawnSync(path.join(pkg,'AlexKiddRecomp.exe'),[
  path.join(pkg,'game.md'),'--max-frames','5002','--turbo','--no-launcher'],{
  cwd:out,encoding:'utf8',windowsHide:true,timeout:55000,env:{...process.env,
    LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',GENESIS_STRICT_JSR_STACK:'1',
    AK_ASSETS:path.join(pkg,'assets'),AK_VIDEO:'hd',AK_SOUNDTRACK:'natural',
    AK_CAPTURE_FRAME:'2000',AK_CAPTURE_PATH:capture}});
await fs.writeFile(path.join(out,'packaged-story.log'),(run.stdout||'')+(run.stderr||''));
assert.equal(run.status,0,run.stderr||String(run.error));
assert.deepEqual(await fs.readFile(capture),await fs.readFile(path.join(root,'evidence/captures/story-test/hd.png')),
  'Packaged opening-story lettering must match the tested source build');
console.log('Packaged opening story completed 5002 frames; HD output exactly matches the tested build.');
