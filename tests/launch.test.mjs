import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {spawnSync} from 'node:child_process';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
test('portable launcher validates from another directory and names missing files and wrong ROMs',async()=>{
  const dir=await fs.mkdtemp(path.join(os.tmpdir(),'alex launch '));
  try {
    await fs.copyFile(path.join(root,'tools/Launch.ps1'),path.join(dir,'Launch.ps1'));
    const rom=Buffer.from('fixture only'),hash=createHash('sha256').update(rom).digest('hex');
    await fs.writeFile(path.join(dir,'game.md'),rom);
    await fs.writeFile(path.join(dir,'required.png'),'PNG');
    await fs.writeFile(path.join(dir,'package-manifest.json'),JSON.stringify({rom:{file:'game.md',sha256:hash},files:[{file:'required.png',size:3}]}));
    const run=()=>spawnSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(dir,'Launch.ps1'),'-ValidateOnly'],{cwd:root,encoding:'utf8',windowsHide:true});
    let result=run();assert.equal(result.status,0,result.stderr);
    await fs.unlink(path.join(dir,'required.png'));result=run();assert.notEqual(result.status,0);assert.match(result.stderr,/Missing required file: required.png/);
    await fs.writeFile(path.join(dir,'game.md'),'wrong');result=run();assert.notEqual(result.status,0);assert.match(result.stderr,/ROM SHA-256 mismatch/);
  }finally{
    assert.equal(path.dirname(path.resolve(dir)),path.resolve(os.tmpdir()));
    await fs.rm(dir,{recursive:true,force:true});
  }
});
