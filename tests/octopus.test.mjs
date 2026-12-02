import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';

test('the live octopus body uses its HD atlas while preserving native simulation',{timeout:100000},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native'),config=path.join(bin,'settings.ini');
  const before=await fs.readFile(config).catch(()=>null),group=portable?'octopus-package':'octopus';
  const backup=path.join(root,'build',`${group}-settings-backup.json`);
  await fs.writeFile(backup,JSON.stringify({path:config,content:before?.toString('utf8')??null}));
  const results=[];
  try{
    for(const [name,mode,wide] of [['original','original',0],['hd','hd',0],['wide','hd',1]]){
      const dir=path.join(root,'evidence/captures',group,name);await fs.mkdir(dir,{recursive:true});
      const rel=path.relative(bin,dir).replaceAll('\\','/');
      await fs.writeFile(config,`[video]\nwindow_width=960\nwindow_height=540\nfullscreen=0\nadaptive_widescreen=${wide}\n[rewind]\nenabled=0\n`);
      // Load Round 3 through the ROM, then reach/dive beside the live octopus.
      // The round selector is the only injected game state.
      const input=`WAIT 1200\nPRESS START 10\nWAIT 300\nPRESS START 10\nWAIT 20\nWRITE_RAM16 FFFE0A 2\nWAIT 280\nPRESS RIGHT 900\nWAIT 900\nPRESS DOWN 400\nWAIT 50\nDUMP_RAM ${rel}/2750.ram\nWAIT 50\nDUMP_RAM ${rel}/2800.ram\nWAIT 100\nDUMP_RAM ${rel}/2900.ram\nSCREENSHOT ${rel}/native.png\n`;
      await fs.writeFile(path.join(dir,'input.txt'),input);
      for(const file of ['canvas.png','native.png','2750.ram','2800.ram','2900.ram','2750.png','2800.png','2900.png'])await fs.rm(path.join(dir,file),{force:true});
      const run=spawnSync(path.join(bin,'AlexKiddRecomp.exe'),[path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--no-launcher','--turbo','--max-frames','2902','--input-script',path.join(dir,'input.txt')],{
        cwd:root,encoding:'utf8',windowsHide:true,timeout:30000,env:{...process.env,LNG_SCRIPT:'1',LNG_TEST_HIDDEN:'1',AK_TEST_ROM_INTRO:'1',AK_VIDEO:mode,AK_CAPTURE_FRAME:'2900',AK_CAPTURE_PATH:path.join(dir,'canvas.png'),AK_OUTPUT_CAPTURE_FRAMES:'2750,2800,2900',AK_OUTPUT_CAPTURE_DIR:dir,...(portable?{AK_ASSETS:path.join(bin,'assets')}:{})}});
      await fs.writeFile(path.join(dir,'run.log'),run.stdout+run.stderr);assert.equal(run.status,0,run.stderr?.slice(-1500));
      results.push({dir,ram:await Promise.all([2750,2800,2900].map(f=>fs.readFile(path.join(dir,`${f}.ram`)))),native:await fs.readFile(path.join(dir,'native.png')),wide});
    }
    const original=results[0],atlas=readPNG(await fs.readFile(path.join(root,'../hd-sprites/hd/enemies-stage3.png')));
    const r=original.ram[2];assert.equal(r[0xc141],0x88);assert.equal(r.readUInt16BE(0xfe0a),2);
    const slot=Array.from({length:70},(_,i)=>0xd000+i*64).find(a=>r[a]===0x88&&(r.readUInt32BE(a+6)&0xffffff)===0xffc31c);
    assert.ok(slot,'Live RAM-built octopus frame must be present');
    assert.deepEqual(original.ram.map(r=>r.readUInt16BE(0xc31c+14)&2047),[0x150,0x14a,0x150],'Fixture must exercise live mouth variants');
    for(const result of results.slice(1)){
      assert.deepEqual(result.ram,original.ram);assert.deepEqual(result.native,original.native);
      const hd=readPNG(await fs.readFile(path.join(result.dir,'canvas.png')));
      const meta=JSON.parse(await fs.readFile(path.join(root,'build/asset-index.json'),'utf8'));
      const level=meta.levels.find(l=>l.round===3),camera=level.sourceWidth-r.readInt16BE(0xc234);
      const extra=hd.w/4-320,left=Math.max(Math.max(0,extra-(level.sourceWidth-320-camera)),Math.min(extra/2|0,camera));
      const anchorX=(r.readInt16BE(slot+24)-128+left)*4,anchorY=(r.readInt16BE(slot+20)-128)*4;
      let checked=0,matched=0;
      // Opaque body pixels, excluding the outer tentacle-attachment strip.
      for(let y=96;y<320;y++)for(let x=112;x<272;x++){
        const sx=y<224?383-x:x,p=(y*atlas.w+sx)*4;
        if(atlas.px[p+3]<250)continue;
        const dx=anchorX-192+x,dy=anchorY-320+y;
        if(dx<0||dy<0||dx>=hd.w||dy>=hd.h)continue;
        const q=(dy*hd.w+dx)*4;checked++;
        if([0,1,2].every(c=>Math.abs(hd.px[q+c]-atlas.px[p+c])<=6))matched++;
      }
      assert.ok(checked>12000);assert.ok(matched>checked*.9,`HD body atlas match: ${matched}/${checked}`);
    }
  }finally{if(before)await fs.writeFile(config,before);else await fs.rm(config,{force:true});await fs.rm(backup,{force:true});}
});
