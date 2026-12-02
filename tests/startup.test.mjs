import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
const group=portable?'startup-package':'startup';
test('startup goes directly to title and supports Start and Options in both graphics modes',{timeout:90000},async()=>{
  for(const interpreted of [0,1])for(const mode of ['hd','original'])for(const destination of ['game','options']){
    const out=path.join(root,'evidence/captures',group,`${mode}-${interpreted}-${destination}`);await fs.mkdir(out,{recursive:true});
    const script=path.join(out,'input.txt');
    await fs.writeFile(script,`WAIT 30\nDUMP_RAM ../../evidence/captures/${group}/${mode}-${interpreted}-${destination}/title.ram\nWAIT 170\nPRESS START 1\nWAIT 100\nPRESS START 1\nWAIT 100\n${destination==='game'?'PRESS START 1\nWAIT 350':'PRESS DOWN 1\nWAIT 100\nPRESS START 1\nWAIT 250'}\nDUMP_RAM ../../evidence/captures/${group}/${mode}-${interpreted}-${destination}/game.ram\n`);
    for(const f of ['title.ram','game.ram','1.png','10.png','30.png','60.png','90.png','120.png','native.png'])await fs.rm(path.join(out,f),{force:true});
    const run=spawnSync(path.join(root,portable?'dist/AlexKiddRecomp/AlexKiddRecomp.exe':'build/native/AlexKiddRecomp.exe'),[
      path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),
      '--max-frames','752','--turbo','--no-launcher','--input-script',script],{
      cwd:root,encoding:'utf8',windowsHide:true,timeout:20000,env:{...process.env,
        ...(portable?{AK_ASSETS:path.join(root,'dist/AlexKiddRecomp/assets')}:{}),
        LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'0',LNG_TEST_HIDDEN:'1',AK_VIDEO:mode,GENESIS_FORCE_INTERP:String(interpreted),GENESIS_STRICT_JSR_STACK:'1',
        AK_OUTPUT_CAPTURE_FRAMES:'1,10,30,60,90,120',AK_OUTPUT_CAPTURE_DIR:out,GENESIS_SCREENSHOT_AT_EXIT:path.join(out,'native.png')}});
    await fs.writeFile(path.join(out,'run.log'),(run.stdout||'')+(run.stderr||''));
    assert.equal(run.status,0,run.stderr?.slice(-1500));
    const title=await fs.readFile(path.join(out,'title.ram'));
    assert.equal(title[0xc141],0x84,'Title state must be active within 30 frames, without waiting for the Sega logo');
    const shot=readPNG(await fs.readFile(path.join(out,'120.png'))),colors=new Set();
    for(let p=0;p<shot.px.length;p+=4)colors.add(shot.px.readUInt32LE(p));
    assert.ok(colors.size>(mode==='hd'?100:4),'The title must display artwork');
    const game=await fs.readFile(path.join(out,'game.ram'));
    assert.equal(game[0xc141],destination==='game'?0x88:0xa8,`Title controls must enter ${destination} after the shortened boot`);
  }
});
