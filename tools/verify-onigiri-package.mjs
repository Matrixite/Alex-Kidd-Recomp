// Run tests/onigiri-render.test.mjs first to produce the source reference.
import fs from 'node:fs/promises';
import path from 'node:path';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const pkg=path.join(root,'dist/AlexKiddRecomp'),out=path.join(root,'build/release test cwd');
await fs.mkdir(out,{recursive:true});
const input=path.join(out,'onigiri.input'),capture=path.join(out,'packaged-onigiri.png');
await fs.writeFile(input,(await fs.readFile(path.join(root,'evidence/captures/onigiri/hd.input'),'utf8')).replace(/^(?:DUMP_RAM|SCREENSHOT).*\r?\n/gm,''));
await fs.rm(capture,{force:true});
const run=spawnSync(path.join(pkg,'AlexKiddRecomp.exe'),[path.join(pkg,'game.md'),
  '--max-frames','1806','--turbo','--no-launcher','--input-script',input],{
  cwd:out,encoding:'utf8',windowsHide:true,timeout:30000,env:{...process.env,
    LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',GENESIS_STRICT_JSR_STACK:'1',AK_VIDEO:'hd',
    AK_ASSETS:path.join(pkg,'assets'),AK_CAPTURE_FRAME:'1804',AK_CAPTURE_PATH:capture}});
assert.equal(run.status,0,run.stderr?.slice(-1500));
assert.ok((await fs.readFile(capture)).equals(await fs.readFile(path.join(root,'evidence/captures/onigiri/hd.png'))),
  'Packaged onigiri must exactly match the tested source build');
console.log('Packaged six-pose onigiri fixture matches source build exactly.');
