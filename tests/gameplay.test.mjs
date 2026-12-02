import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
test('Start enters gameplay and pause without corrupting guest return addresses',async()=>{
  const script=path.join(root,'build/native/gameplay-test.input');
  await fs.writeFile(script,'WAIT 1200\nPRESS START 10\nWAIT 300\nPRESS START 10\nWAIT 300\nPRESS START 10\nWAIT 500\nASSERT_RAM8 0xFFC141 0x9C\n');
  const run=spawnSync(path.join(root,'build/native/AlexKiddRecomp.exe'),[
    path.join(root,'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),
    '--max-frames','2400','--turbo','--no-launcher','--input-script',script,'--fresh-evidence'],
    {cwd:root,encoding:'utf8',timeout:60000,windowsHide:true,
    env:{...process.env,AK_VIDEO:'original',LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',GENESIS_STRICT_JSR_STACK:'1',GENESIS_FORCE_INTERP:'0'}});
  const log=run.stdout+run.stderr;
  assert.equal(run.status,0,log.slice(-3000));
  assert.doesNotMatch(log,/unrunnable RAM|declined miss|FLOOR\]\[UNSAFE|stack mismatch/);
  assert.match(log,/2400 frames completed/);
});
