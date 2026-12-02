import test from 'node:test';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const project=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
test('native ROM baseline advances 600 frames and writes a title capture without traps',{timeout:65000},async()=>{
  const captures=path.join(project,'evidence/captures');
  await fs.mkdir(captures,{recursive:true});
  const screenshot=path.join(captures,'baseline-title.png');
  const result=spawnSync(path.join(project,'build/native/AlexKiddRecomp.exe'),[
    path.join(project,'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),
    '--max-frames','600','--turbo','--no-launcher','--hash-frames','100','--fresh-evidence'
  ],{cwd:path.join(project,'build/native'),encoding:'utf8',timeout:60000,windowsHide:true,
    env:{...process.env,AK_VIDEO:'original',LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',GENESIS_SCREENSHOT_AT_EXIT:screenshot}});
  await fs.writeFile(path.join(captures,'baseline-title.log'),(result.stdout||'')+(result.stderr||''));
  assert.equal(result.status,0,result.error?.message||result.stderr?.slice(-4000));
  assert.match(result.stderr,/\[DONE\] 600 frames completed/);
  assert.doesNotMatch(result.stderr,/FATAL|ILLEGAL.*trap|watchdog.*timeout/i);
  const png=await fs.readFile(screenshot);
  assert.deepEqual([...png.subarray(0,8)],[137,80,78,71,13,10,26,10]);
  const pixels=readPNG(png).px;
  const colors=new Set();
  for(let i=0;i<pixels.length;i+=4)colors.add(pixels.readUInt32LE(i));
  // Independent reference at frame 600 contains nine colors; a flat screen
  // must fail without requiring more colors than the actual title uses.
  assert.ok(colors.size>4,`title capture must contain artwork, not ${colors.size} flat colors`);
});
