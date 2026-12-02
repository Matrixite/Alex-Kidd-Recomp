import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';

test('round cards use HD names, progress icons, Alex and lives without changing the guest',{timeout:120000},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native');
  const settings=path.join(bin,'settings.ini'),before=await fs.readFile(settings).catch(()=>null);
  const group=portable?'round-start-package':'round-start';
  try{
    await fs.writeFile(settings,'[video]\nwindow_width=960\nwindow_height=672\nfullscreen=0\nadaptive_widescreen=1\n[rewind]\nenabled=0\n');
    for(const round of [1,2,11]){
      const shots={};
      for(const mode of ['original','hd']){
        const dir=path.join(root,'evidence/captures',group,`${round}-${mode}`);await fs.mkdir(dir,{recursive:true});
        const rel=path.relative(bin,dir).replaceAll('\\','/');
        // Round 1 is a natural start. Later cards invoke the ROM initializer
        // after reaching gameplay; these are presentation fixtures, not wins.
        const frame=round===1?1620:1900,end=round===1?1800:2120;
        let script='WAIT 1200\nPRESS START 10\nWAIT 300\nPRESS START 10\n';
        if(round!==1)script+=`WAIT 300\nWRITE_RAM16 FFFE0A ${(round-1).toString(16)}\nWRITE_RAM8 FFC141 30\nWAIT 100\n`;
        else script+='WAIT 120\n';
        script+=`DUMP_RAM ${rel}/card.ram\nDUMP_VRAM ${rel}/card.vram\nSCREENSHOT ${rel}/native.png\nWAIT ${end-frame}\nDUMP_RAM ${rel}/after.ram\n`;
        await fs.writeFile(path.join(dir,'input.txt'),script);
        for(const file of ['canvas.png','native.png','card.ram','after.ram'])await fs.rm(path.join(dir,file),{force:true});
        const run=spawnSync(path.join(bin,'AlexKiddRecomp.exe'),[path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--no-launcher','--turbo','--max-frames',String(end+2),'--input-script',path.join(dir,'input.txt')],{
          cwd:root,encoding:'utf8',windowsHide:true,timeout:25000,env:{...process.env,LNG_SCRIPT:'1',LNG_TEST_HIDDEN:'1',AK_TEST_ROM_INTRO:'1',AK_VIDEO:mode,AK_CAPTURE_FRAME:String(frame),AK_CAPTURE_PATH:path.join(dir,'canvas.png'),...(portable?{AK_ASSETS:path.join(bin,'assets')}:{})}});
        await fs.writeFile(path.join(dir,'run.log'),run.stdout+run.stderr);assert.equal(run.status,0,run.stderr?.slice(-1500));
        shots[mode]={dir,ram:await fs.readFile(path.join(dir,'card.ram')),after:await fs.readFile(path.join(dir,'after.ram')),native:await fs.readFile(path.join(dir,'native.png'))};
      }
      assert.equal(shots.hd.ram[0xc141],0xb0);assert.equal(shots.hd.ram.readUInt16BE(0xfe0a),round-1);
      assert.equal(shots.hd.after[0xc141],0x88,'The card must finish at the original time');
      for(const key of ['ram','after','native'])assert.deepEqual(shots.hd[key],shots.original[key],`${key} changed for round ${round}`);
      assert.ok(await fs.stat(path.join(shots.hd.dir,'canvas.png')).then(()=>true,()=>false),'Round card must use the HD renderer');
      const hd=readPNG(await fs.readFile(path.join(shots.hd.dir,'canvas.png'))),native=readPNG(shots.original.native);
      assert.equal(hd.w,1280);assert.equal(hd.h,896);
      const v=await fs.readFile(path.join(shots.hd.dir,'card.vram'));
      for(let x=0;x<39;x+=1){
        // Every nonblank 16px title cell must contain gold HD lettering.
        if(x%2!==1||!(v.readUInt16BE(0xc000+6*128+x*2)&2047))continue;
        let gold=0;
        for(let y=192;y<256;y++)for(let xx=x*32;xx<x*32+64;xx++){
          const p=(y*hd.w+xx)*4;if(hd.px[p]>180&&hd.px[p+1]>100&&hd.px[p+1]<hd.px[p]&&hd.px[p+2]<hd.px[p+1]*.85)gold++;
        }
        assert.ok(gold>150,`Round ${round} title cell ${x} lacks HD lettering`);
      }
      for(const [name,x,y,w,h] of [['Alex',128,136,24,32],['lives',160,152,24,16],...Array.from({length:round},(_,i)=>['rice',112+i%6*16,96+Math.floor(i/6)*16,16,16])]){
        let colors=new Set(),different=0;
        for(let yy=y*4;yy<(y+h)*4;yy++)for(let xx=x*4;xx<(x+w)*4;xx++){
          const c=hd.px.readUInt32LE((yy*hd.w+xx)*4);colors.add(c);
          if(c!==native.px.readUInt32LE(((yy>>2)*native.w+(xx>>2))*4))different++;
        }
        assert.ok(colors.size>100,`${name} must contain detailed HD artwork`);
        assert.ok(different>w*h*8,`${name} must replace the original pixels`);
      }
    }
  }finally{if(before)await fs.writeFile(settings,before);else await fs.rm(settings,{force:true});}
});
