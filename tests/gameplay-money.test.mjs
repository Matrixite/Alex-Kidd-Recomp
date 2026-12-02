import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
const group=portable?'gameplay-money-package':'gameplay-money';
const cases=[[1810,0,'   0'],[1830,0x0010,'  10'],[1850,0x1230,'1230'],[1870,0x4560,'4560'],[1890,0x7890,'7890'],[1910,0,'   0']];
test('gameplay money uses live HD digits, clears leading blanks and preserves guest state',{timeout:60000},async()=>{
  const out=path.join(root,'evidence/captures',group);await fs.mkdir(out,{recursive:true});
  for(const mode of ['original','hd','toggle']){
    const dir=path.join(out,mode);await fs.mkdir(dir,{recursive:true});
    let input='WAIT 1200\nPRESS START 10\nWAIT 300\nPRESS START 10\n',last=1500;
    // Deliberate value fixtures: change the native BCD amount and request its
    // normal font upload. The renderer only reads the resulting live tiles.
    for(const [frame,value] of cases){
      input+=`WAIT ${frame-10-last}\nWRITE_RAM16 FFFE1F ${value.toString(16)}\nWRITE_RAM8 FFC15C 1\nWAIT 10\nDUMP_RAM ../../evidence/captures/${group}/${mode}/${frame}.ram\n`;
      last=frame;
      if(mode==='toggle'&&(frame===1850||frame===1890)){
        input+=`WAIT 5\n${frame===1850?'HOST_KEY F10':'HOST_PAD leftstick'}\n`;last+=5;
      }
    }
    const script=path.join(dir,'input.txt');await fs.writeFile(script,input);
    for(const [f] of cases)for(const ext of ['png','ram'])await fs.rm(path.join(dir,`${f}.${ext}`),{force:true});
    const run=spawnSync(path.join(root,portable?'dist/AlexKiddRecomp/AlexKiddRecomp.exe':'build/native/AlexKiddRecomp.exe'),[
      path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),
      '--max-frames','1912','--turbo','--no-launcher','--input-script',script],{
      cwd:portable?path.join(root,'build/release test cwd'):root,encoding:'utf8',windowsHide:true,timeout:25000,env:{...process.env,
        ...(portable?{AK_ASSETS:path.join(root,'dist/AlexKiddRecomp/assets')} : {}),
        LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',GENESIS_STRICT_JSR_STACK:'1',AK_VIDEO:mode==='original'?'original':'hd',
        AK_CAPTURE_FRAME:'1890',AK_CAPTURE_PATH:path.join(dir,'internal-hd.png'),
        AK_OUTPUT_CAPTURE_FRAMES:cases.map(c=>c[0]).join(','),AK_OUTPUT_CAPTURE_DIR:dir,
        GENESIS_SCREENSHOT_AT_EXIT:path.join(dir,'native.png')}});
    assert.equal(run.status,0,run.stderr?.slice(-1500));
  }
  assert.ok((await fs.readFile(path.join(out,'hd/native.png'))).equals(await fs.readFile(path.join(out,'original/native.png'))));
  for(const [frame,value,digits] of cases){
    const ram=await fs.readFile(path.join(out,`hd/${frame}.ram`));
    assert.equal(ram[0xc141],0x88);assert.equal(ram.readUInt16BE(0xfe1f),value);
    assert.ok(ram.equals(await fs.readFile(path.join(out,`original/${frame}.ram`))));
    assert.ok(ram.equals(await fs.readFile(path.join(out,`toggle/${frame}.ram`))));
    const switched=frame===1870||frame===1890?'original':'hd';
    assert.ok((await fs.readFile(path.join(out,`toggle/${frame}.png`))).equals(await fs.readFile(path.join(out,`${switched}/${frame}.png`))),'Graphics toggle must switch the live counter with the scene');
    const shot=readPNG(await fs.readFile(path.join(out,`hd/${frame}.png`))),scale=shot.w/320;
    for(const [i,char] of [...('¥'+digits)].entries()){
      let gold=0,white=0;
      for(let y=8*scale;y<24*scale;y++)for(let x=(192+i*16)*scale;x<(208+i*16)*scale;x++){
        const p=(y*shot.w+x)*4,r=shot.px[p],g=shot.px[p+1],b=shot.px[p+2];
        if(r>180&&g>100&&g<r&&b<g*.85)gold++;
        if(r===255&&g===255&&b===255)white++;
      }
      assert.ok(char===' '?gold===0:gold>100,`Frame ${frame} cell ${i} (${char}) must show the live gold HD glyph (${gold})`);
      assert.ok(white<10,'Original white pixels must be replaced');
    }
  }
  // Window sizes are user settings (source defaults to 2x, release to 4x).
  // Compare the internal 1280x896 HD target, before window scaling/filtering.
  if(portable)assert.ok((await fs.readFile(path.join(out,'hd/internal-hd.png'))).equals(await fs.readFile(path.join(root,'evidence/captures/gameplay-money/hd/internal-hd.png'))),'Packaged HD scene differs from tested source build');
});
