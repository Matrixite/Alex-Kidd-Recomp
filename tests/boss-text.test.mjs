import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url))),portable=process.env.AK_VERIFY_PACKAGE==='1';
test('level-ending Janken dialogue uses HD text across the challenge actors',{timeout:240000},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native'),config=path.join(bin,'settings.ini'),group=portable?'boss-text-package':'boss-text';
  const before=await fs.readFile(config).catch(()=>null),backup=path.join(root,'build',group+'-settings-backup.json');await fs.writeFile(backup,JSON.stringify({path:config,content:before?.toString('utf8')??null}));
  try{
    for(const [round,type,dialogue] of [[5,0x19,5],[6,0x21,0xa],[8,0x29,0xe],[11,0x38,0x12]]){
      let original;
      for(const [mode,wide] of [['original',0],['hd',0],['hd',1]]){
        const dir=path.join(root,'evidence/captures',group,`${round}-${mode}${wide?'-wide':''}`);await fs.mkdir(dir,{recursive:true});const rel=path.relative(bin,dir).replaceAll('\\','/');
        await fs.writeFile(config,`[video]\nwindow_width=${wide?796:640}\nwindow_height=448\nfullscreen=0\nlinear_filter=0\nadaptive_widescreen=${wide}\n[rewind]\nenabled=0\n`);
        // Load the actual round and move its end-of-level challenge actor to
        // the initial viewport. The ROM initializes the dialogue and pages.
        let script=`WAIT 1200\nPRESS START 10\nWAIT 300\nPRESS START 10\nWAIT 20\nWRITE_RAM16 FFFE0A ${(round-1).toString(16)}\nWAIT 380\nWRITE_RAM16 FFE100 ${(type<<8).toString(16)}\nWRITE_RAM16 FFE114 130\nWRITE_RAM16 FFE118 180\nWAIT 300\nDUMP_RAM ${rel}/2200.ram\nSCREENSHOT ${rel}/2200-native.png\nWAIT 100\nPRESS C 2\nWAIT 200\nDUMP_RAM ${rel}/2500.ram\nSCREENSHOT ${rel}/2500-native.png\n`;
        await fs.writeFile(path.join(dir,'input.txt'),script);for(const f of [2200,2500])for(const ext of ['.ram','.png','-native.png'])await fs.rm(path.join(dir,f+ext),{force:true});
        const run=spawnSync(path.join(bin,'AlexKiddRecomp.exe'),[path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--max-frames','2502','--turbo','--no-launcher','--input-script',path.join(dir,'input.txt')],{cwd:root,encoding:'utf8',windowsHide:true,timeout:30000,env:{...process.env,LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',AK_VIDEO:mode,AK_OUTPUT_CAPTURE_FRAMES:'2200,2500',AK_OUTPUT_CAPTURE_DIR:dir,AK_AUDIO_TRACE:path.join(dir,'audio.csv'),AK_SOUNDTRACK:'natural',...(portable?{AK_ASSETS:path.join(bin,'assets')}:{})}});
        await fs.writeFile(path.join(dir,'run.log'),run.stdout+run.stderr);assert.equal(run.status,0,run.stderr?.slice(-1500));
        const result={ram:await Promise.all([2200,2500].map(f=>fs.readFile(path.join(dir,f+'.ram')))),native:await Promise.all([2200,2500].map(f=>fs.readFile(path.join(dir,f+'-native.png')))),audio:await fs.readFile(path.join(dir,'audio.csv'),'utf8')};
        assert.equal(result.ram[0][0xc141],0x88,`Round ${round}: challenge must retain the stage`);assert.equal(result.ram[0][0xc391],dialogue,`Round ${round}: real challenge greeting`);
        if(mode==='original'){original=result;continue;}
        assert.deepEqual(result,original,`Round ${round}: HD text must preserve native simulation, video and audio commands`);
        for(const f of [2200,2500]){
          const shot=readPNG(await fs.readFile(path.join(dir,f+'.png')));let gold=0;
          for(let y=24;y<120;y++)for(let x=56;x<584;x++){const p=(y*shot.w+x)*4,r=shot.px[p],g=shot.px[p+1],b=shot.px[p+2];if(r>180&&g>100&&g<r&&b<g*.85)gold++;}
          assert.ok(gold>150,`Round ${round} frame ${f}, wide ${wide}: challenge dialogue must use HD gold lettering (${gold})`);
          const native=readPNG(original.native[f===2200?0:1]);
          for(const y of [16,40])for(let x=32;x<288;x+=16){
            let white=0,painted=0;
            for(let dy=0;dy<16;dy++)for(let dx=0;dx<16;dx++){
              const p=((y+dy)*native.w+x+dx)*4;
              if(native.px[p]>240&&native.px[p+1]>240&&native.px[p+2]>240)white++;
            }
            for(let dy=0;dy<32;dy++)for(let dx=0;dx<32;dx++){
              const p=((y*2+dy)*shot.w+x*2+dx)*4,r=shot.px[p],g=shot.px[p+1],b=shot.px[p+2];
              if(r>180&&g>100&&g<r&&b<g*.85)painted++;
            }
            if(white)assert.ok(painted>0,`Round ${round} frame ${f}: missing HD glyph at ${x},${y}`);
          }
        }
      }
    }
  }finally{if(before)await fs.writeFile(config,before);else await fs.rm(config,{force:true});await fs.rm(backup,{force:true});}
});
