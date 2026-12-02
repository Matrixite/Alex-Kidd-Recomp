import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';

test('adaptive Janken keeps live actors, choices, dialogue and Game Over aligned',{timeout:300000},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native');
  const config=path.join(bin,'settings.ini'),before=await fs.readFile(config).catch(()=>null);
  const group=portable?'janken-wide-package':'janken-wide';
  // Keep a durable recovery copy as well as finally restoration in case the
  // entire test process is terminated while a game subprocess is running.
  const backup=path.join(root,'build',`${group}-settings-backup.json`);
  await fs.writeFile(backup,JSON.stringify({path:config,content:before?.toString('utf8')??null},null,2));
  const route=JSON.parse(await fs.readFile(path.join(root,'tests/scenarios/town-janken.json'),'utf8'));
  const frames=[7000,7200,7250,8600,8750],results=[];
  try{
    // Half-sized output preserves an exact 2:1 canvas mapping and fits the
    // desktop; oversized hidden windows can be clamped by the window manager.
    for(const [name,width,wide,mode] of [['off',796,0,'hd'],['wide',796,1,'hd'],['ultrawide',1046,1,'hd'],['original-off',796,0,'original'],['original-on',796,1,'original']]){
      const dir=path.join(root,'evidence/captures',group,name);await fs.mkdir(dir,{recursive:true});
      const rel=path.relative(bin,dir).replaceAll('\\','/');
      await fs.writeFile(config,`[video]\nwindow_width=${width}\nwindow_height=448\nfullscreen=0\nlinear_filter=0\nadaptive_widescreen=${wide}\n[rewind]\nenabled=0\n`);
      const events=new Map(),add=(f,line)=>events.set(f,[...(events.get(f)||[]),line]);
      for(const e of route.input)if(e.begin<8600)for(const b of e.buttons)add(e.begin,`PRESS ${b} ${e.end-e.begin}`);
      // Reach the theatre by ordinary input, then use the ROM Game Over
      // initializer to check that the retained theatre stays wide as well.
      add(8700,'WRITE_RAM8 FFC141 2C');
      for(const f of frames){
        add(f,`DUMP_RAM ${rel}/${f}.ram`);add(f,`SCREENSHOT ${rel}/${f}-native.png`);
        for(const file of [`${f}.png`,`${f}.ram`,`${f}-native.png`])await fs.rm(path.join(dir,file),{force:true});
      }
      await fs.rm(path.join(dir,'canvas.png'),{force:true});
      let input='',last=0;
      for(const [f,lines] of [...events].sort((a,b)=>a[0]-b[0])){input+=`WAIT ${f-last}\n${lines.join('\n')}\n`;last=f;}
      await fs.writeFile(path.join(dir,'input.txt'),input);
      const run=spawnSync(path.join(bin,'AlexKiddRecomp.exe'),[path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--no-launcher','--turbo','--max-frames','8752','--input-script',path.join(dir,'input.txt')],{
        cwd:root,encoding:'utf8',windowsHide:true,timeout:55000,env:{...process.env,LNG_SCRIPT:'1',LNG_TEST_HIDDEN:'1',AK_TEST_ROM_INTRO:'1',AK_VIDEO:mode,AK_CAPTURE_FRAME:'8750',AK_CAPTURE_PATH:path.join(dir,'canvas.png'),AK_OUTPUT_CAPTURE_FRAMES:frames.join(','),AK_OUTPUT_CAPTURE_DIR:dir,AK_AUDIO_TRACE:path.join(dir,'audio.csv'),AK_SOUNDTRACK:'natural',...(portable?{AK_ASSETS:path.join(bin,'assets')}:{})}});
      await fs.writeFile(path.join(dir,'run.log'),run.stdout+run.stderr);assert.equal(run.status,0,run.stderr?.slice(-1500));
      const result={name,width,mode,dir,shots:[],ram:[],native:[],audio:await fs.readFile(path.join(dir,'audio.csv'))};
      for(const f of frames){result.shots.push(readPNG(await fs.readFile(path.join(dir,`${f}.png`))));result.ram.push(await fs.readFile(path.join(dir,`${f}.ram`)));result.native.push(await fs.readFile(path.join(dir,`${f}-native.png`)));}
      assert.equal(result.shots[0].w,width);assert.equal(result.shots[0].h,448);
      if(mode==='hd')assert.equal(readPNG(await fs.readFile(path.join(dir,'canvas.png'))).w,wide?width*2:1280,`${name} theatre must follow the Widescreen setting`);
      results.push(result);
      console.log(`Verified ${name} route`);
    }
    const base=results[0],baseLeft=(base.width-640)/2;
    for(const r of results){
      assert.deepEqual(r.ram,base.ram,`${r.name} changed guest RAM`);assert.deepEqual(r.native,base.native,`${r.name} changed native video`);assert.deepEqual(r.audio,base.audio,`${r.name} changed sound events`);
      assert.equal(r.ram[0][0xc141],0x94);assert.equal(r.ram[4][0xc141],0xac);assert.notEqual(r.ram[4][0xc1c8],0);
      if(r.mode!=='hd')continue;
      const left=Math.floor((r.width/2-320)/2)*2;
      const compare=(index,x,y,w,h,foreground=false)=>{
        x/=2;y/=2;w/=2;h/=2;
        let checked=0;const a=base.shots[index],b=r.shots[index];
        for(let yy=y;yy<y+h;yy++)for(let xx=x;xx<x+w;xx++){
          const p=(yy*a.w+xx+baseLeft)*4,q=(yy*b.w+xx+left)*4;
          if(foreground&&!(a.px[p]>a.px[p+1]+10||a.px[p+2]>a.px[p+1]+10))continue;
          const message=`${r.name} frame ${frames[index]} at ${xx},${yy}`;
          // Nearly opaque painted edges blend with the expanded green backdrop.
          // Measured variation is at most one channel level; opaque panels,
          // the audience and text remain exact comparisons below.
          if(foreground)assert.ok([0,1,2,3].every(c=>Math.abs(b.px[q+c]-a.px[p+c])<=1),message);
          else assert.equal(b.px.readUInt32LE(q),a.px.readUInt32LE(p),message);
          checked++;
        }
        assert.ok(checked>200,'Fixture must include visible foreground pixels');
      };
      for(const i of [0,1,2,3]){
        compare(i,96,32,1088,208); // live dialogue panel
        compare(i,512,520,256,176); // prize stand
        compare(i,0,704,1280,192); // money and audience at unchanged scale
        compare(i,264,572,100,128,true); // Alex, excluding the green backdrop
        compare(i,920,512,200,184,true); // opponent
      }
      for(const i of [1,2])compare(i,96,288,320,224); // No/Yes and pointing hand
      compare(4,336,368,608,96); // retained theatre's Game Over panel
      if(r!==base)for(const x of [2,r.width-3]){
        let colored=0;for(let y=0;y<448;y++){const p=(y*r.width+x)*4;if(r.shots[1].px[p]||r.shots[1].px[p+1]||r.shots[1].px[p+2])colored++;}
        assert.ok(colored>425,'Widescreen must fill both theatre edges');
      }
    }
    assert.deepEqual(results[3].shots,results[4].shots,'Original graphics must not expand');
  }finally{
    if(before)await fs.writeFile(config,before);else await fs.rm(config,{force:true});
    await fs.rm(backup,{force:true});
  }
});
