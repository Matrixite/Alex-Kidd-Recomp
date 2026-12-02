import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
const frames=[8600,8650,8700,8750,8950,9050];

function weightColors(shot,x,y){
  const colors=new Set();
  for(let py=Math.max(0,(y-30)*2);py<Math.min(shot.h,(y-2)*2);py++)for(let px=Math.max(0,(x-15)*2);px<Math.min(shot.w,(x+15)*2);px++){
    const p=(py*shot.w+px)*4;
    if(shot.px[p]<70&&shot.px[p+1]<70&&shot.px[p+2]<100)colors.add(shot.px.readUInt32LE(p));
  }
  return colors.size;
}

test('Janken loss uses HD weight and kicking frames without changing the simulation',{timeout:200000},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native'),config=path.join(bin,'settings.ini');
  const before=await fs.readFile(config).catch(()=>null),group=portable?'janken-loss-package':'janken-loss';
  const backup=path.join(root,'build',group+'-settings-backup.json');
  await fs.writeFile(backup,JSON.stringify({path:config,content:before?.toString('utf8')??null}));
  const route=JSON.parse(await fs.readFile(path.join(root,'tests/scenarios/town-janken.json'),'utf8')),results=[];
  try{
    for(const [name,mode,wide] of [['original','original',0],['hd','hd',0],['wide','hd',1]]){
      const dir=path.join(root,'evidence/captures',group,name);await fs.mkdir(dir,{recursive:true});
      const rel=path.relative(bin,dir).replaceAll('\\','/');
      await fs.writeFile(config,`[video]\nwindow_width=${wide?796:640}\nwindow_height=448\nfullscreen=0\nlinear_filter=0\nadaptive_widescreen=${wide}\n[rewind]\nenabled=0\n`);
      const events=new Map(),add=(f,line)=>events.set(f,[...(events.get(f)||[]),line]);
      for(const e of route.input)for(const b of e.buttons)add(e.begin,`PRESS ${b} ${e.end-e.begin}`);
      // Select scissors during the real countdown, losing to the opponent's rock.
      add(8000,'PRESS UP 2');add(8600,'PRESS C 2');add(8900,'PRESS C 2');
      for(const f of frames){add(f,`DUMP_RAM ${rel}/${f}.ram`);add(f,`SCREENSHOT ${rel}/${f}-native.png`);}
      let input='',last=0;for(const [f,lines] of [...events].sort((a,b)=>a[0]-b[0])){input+=`WAIT ${f-last}\n${lines.join('\n')}\n`;last=f;}
      await fs.writeFile(path.join(dir,'input.txt'),input);
      for(const f of frames)for(const ext of ['.png','.ram','-native.png'])await fs.rm(path.join(dir,f+ext),{force:true});
      const run=spawnSync(path.join(bin,'AlexKiddRecomp.exe'),[path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--no-launcher','--turbo','--max-frames','9052','--input-script',path.join(dir,'input.txt')],{
        cwd:root,encoding:'utf8',windowsHide:true,timeout:60000,env:{...process.env,LNG_SCRIPT:'1',LNG_TEST_HIDDEN:'1',AK_TEST_ROM_INTRO:'1',AK_VIDEO:mode,AK_OUTPUT_CAPTURE_FRAMES:frames.join(','),AK_OUTPUT_CAPTURE_DIR:dir,AK_AUDIO_TRACE:path.join(dir,'audio.csv'),AK_SOUNDTRACK:'natural',...(portable?{AK_ASSETS:path.join(bin,'assets')}:{})}});
      await fs.writeFile(path.join(dir,'run.log'),run.stdout+run.stderr);assert.equal(run.status,0,run.stderr?.slice(-1500));
      results.push({dir,wide,ram:await Promise.all(frames.map(f=>fs.readFile(path.join(dir,f+'.ram')))),native:await Promise.all(frames.map(f=>fs.readFile(path.join(dir,f+'-native.png')))),audio:await fs.readFile(path.join(dir,'audio.csv'),'utf8')});
    }
    const original=results[0];
    assert.equal(original.ram[0][0xc391],0x1d,'Must reach the real losing dialogue');
    assert.deepEqual(original.ram.slice(0,5).map(r=>r.readUInt32BE(0xe186)),[0x3a1c2,0x3a258,0x3a276,0x3a2ac,0x3a296]);
    assert.equal(original.ram[5][0xc141],0x88,'Loss must return to gameplay');
    for(const result of results.slice(1)){
      assert.deepEqual(result.ram,original.ram);assert.deepEqual(result.native,original.native);assert.equal(result.audio,original.audio);
      for(const [i,f] of frames.slice(0,5).entries()){
        const shot=readPNG(await fs.readFile(path.join(result.dir,f+'.png')));
        const ram=result.ram[i];
        const colors=weightColors(shot,ram.readInt16BE(0xe198)-128+(result.wide?39:0),ram.readInt16BE(0xe194)-128);
        assert.ok(colors>32,`${result.wide?'wide':'normal'} frame ${f}: weight must use HD shading, found ${colors} colors`);
      }
    }
  }finally{if(before)await fs.writeFile(config,before);else await fs.rm(config,{force:true});await fs.rm(backup,{force:true});}
});
