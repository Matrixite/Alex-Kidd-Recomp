import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';

test('round-card widescreen expands the panel and centers unchanged artwork, following the saved option',{timeout:120000},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native');
  const settings=path.join(bin,'settings.ini'),before=await fs.readFile(settings).catch(()=>null);
  const group=portable?'round-start-wide-package':'round-start-wide',results=[];
  try{
    for(const [name,w,h,wide,mode] of [
      ['off',960,540,0,'hd'],['wide',960,540,1,'hd'],['ultrawide',1008,432,1,'hd'],
      ['narrow',800,600,1,'hd'],['original-off',960,540,0,'original'],['original-on',960,540,1,'original']
    ]){
      const dir=path.join(root,'evidence/captures',group,name);await fs.mkdir(dir,{recursive:true});
      const rel=path.relative(bin,dir).replaceAll('\\','/');
      await fs.writeFile(settings,`[video]\nwindow_width=${w}\nwindow_height=${h}\nfullscreen=0\nadaptive_widescreen=${wide}\n[rewind]\nenabled=0\n`);
      await fs.writeFile(path.join(dir,'input.txt'),`WAIT 1200\nPRESS START 10\nWAIT 300\nPRESS START 10\nWAIT 120\nDUMP_RAM ${rel}/card.ram\nSCREENSHOT ${rel}/native.png\nWAIT 180\nDUMP_RAM ${rel}/after.ram\n`);
      for(const file of ['canvas.png','1620.png','card.ram','after.ram','native.png'])await fs.rm(path.join(dir,file),{force:true});
      const run=spawnSync(path.join(bin,'AlexKiddRecomp.exe'),[path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--no-launcher','--turbo','--max-frames','1802','--input-script',path.join(dir,'input.txt')],{
        cwd:root,encoding:'utf8',windowsHide:true,timeout:20000,env:{...process.env,LNG_SCRIPT:'1',LNG_TEST_HIDDEN:'1',AK_TEST_ROM_INTRO:'1',AK_VIDEO:mode,AK_CAPTURE_FRAME:'1620',AK_CAPTURE_PATH:path.join(dir,'canvas.png'),AK_OUTPUT_CAPTURE_FRAMES:'1620',AK_OUTPUT_CAPTURE_DIR:dir,...(portable?{AK_ASSETS:path.join(bin,'assets')}:{})}});
      await fs.writeFile(path.join(dir,'run.log'),run.stdout+run.stderr);assert.equal(run.status,0,run.stderr?.slice(-1500));
      const result={name,ram:await fs.readFile(path.join(dir,'card.ram')),after:await fs.readFile(path.join(dir,'after.ram')),native:await fs.readFile(path.join(dir,'native.png')),output:readPNG(await fs.readFile(path.join(dir,'1620.png')))};
      if(mode==='hd'){
        result.canvas=readPNG(await fs.readFile(path.join(dir,'canvas.png')));
        const width=wide?Math.max(320,Math.min(1024,Math.round(224*w/h))):320;
        assert.equal(result.canvas.w,width*4,`${name} canvas must follow adaptive widescreen`);
        assert.equal(result.canvas.h,896);
      }
      results.push(result);
    }
    const base=results[0];
    for(const r of results){
      assert.equal(r.ram[0xc141],0xb0);assert.equal(r.after[0xc141],0x88);
      for(const key of ['ram','after','native'])assert.deepEqual(r[key],base[key],`${r.name} ${key} must not change`);
      if(!r.canvas)continue;
      const offset=Math.floor((r.canvas.w/4-320)/2)*4;
      // Compare the panel's interior: only its border and backdrop may expand.
      // This catches stretching or misalignment of the title, rice, Alex or X.
      for(let y=160;y<704;y++){
        const row=base.canvas.px.subarray((y*1280+160)*4,(y*1280+1120)*4);
        assert.ok(row.equals(r.canvas.px.subarray((y*r.canvas.w+160+offset)*4,(y*r.canvas.w+1120+offset)*4)),`${r.name}: centered content changed on row ${y}`);
      }
    }
    for(const r of results.slice(1,3)){
      const p=(Math.floor(r.output.h/2)*r.output.w+2)*4;
      assert.ok(r.output.px[p]+r.output.px[p+1]+r.output.px[p+2]>0,`${r.name} must fill the side margins`);
    }
    const p=(Math.floor(base.output.h/2)*base.output.w+2)*4;
    assert.equal(base.output.px.readUInt32LE(p)&0xffffff,0,'Off must retain side bars');
    assert.deepEqual(results[4].output,results[5].output,'Original graphics must retain their aspect ratio');
  }finally{if(before)await fs.writeFile(settings,before);else await fs.rm(settings,{force:true});}
});
