import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';

test('M switches gameplay music independently of F10 and L3 without restarting songs',{timeout:120000},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native'),config=path.join(bin,'settings.ini');
  const before=await fs.readFile(config).catch(()=>null),group=portable?'music-toggle-package':'music-toggle',results={};
  const backup=path.join(root,'build',group+'-settings-backup.json');
  await fs.writeFile(backup,JSON.stringify({path:config,content:before?.toString('utf8')??null}));
  const captures=[600,2000,2400,2550,2700];
  try{
    await fs.writeFile(config,'[video]\nwindow_width=640\nwindow_height=448\nfullscreen=0\nadaptive_widescreen=0\n[rewind]\nenabled=0\n');
    for(const name of ['natural','original','switch']){
      const dir=path.join(root,'evidence/captures',group,name);await fs.mkdir(dir,{recursive:true});
      const rel=path.relative(bin,dir).replaceAll('\\','/'),events=new Map(),add=(f,s)=>events.set(f,[...(events.get(f)||[]),s]);
      add(1200,'PRESS START 10');add(1500,'PRESS START 10');
      add(2500,'HOST_KEY F10');add(2600,'HOST_PAD leftstick');
      if(name==='switch')for(const f of [400,1850,2200])add(f,'HOST_KEY M');
      for(const f of captures){add(f,`DUMP_RAM ${rel}/${f}.ram`);for(const ext of ['.ram','.png'])await fs.rm(path.join(dir,f+ext),{force:true});}
      let script='',last=0;for(const [f,commands] of [...events].sort((a,b)=>a[0]-b[0])){script+=`WAIT ${f-last}\n${commands.join('\n')}\n`;last=f;}
      await fs.writeFile(path.join(dir,'input.txt'),script);await fs.rm(path.join(dir,'audio.wav'),{force:true});
      const run=spawnSync(path.join(bin,'AlexKiddRecomp.exe'),[path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--max-frames','2702','--turbo','--no-launcher','--input-script',path.join(dir,'input.txt'),'--wav',path.join(dir,'audio.wav')],{
        cwd:root,encoding:'utf8',windowsHide:true,timeout:35000,env:{...process.env,LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',AK_VIDEO:'hd',AK_SOUNDTRACK:name==='original'?'original':'natural',AK_AUDIO_TRACE:path.join(dir,'audio.csv'),AK_OUTPUT_CAPTURE_FRAMES:captures.join(','),AK_OUTPUT_CAPTURE_DIR:dir,...(portable?{AK_ASSETS:path.join(bin,'assets')}:{})}});
      const log=(run.stdout||'')+(run.stderr||'');await fs.writeFile(path.join(dir,'run.log'),log);assert.equal(run.status,0,log.slice(-1800));
      results[name]={dir,log,wav:await fs.readFile(path.join(dir,'audio.wav')),trace:await fs.readFile(path.join(dir,'audio.csv'),'utf8')};
    }
    const changed=results.switch;
    assert.match(changed.log,/\[MUSIC\] Original at frame 185\d/);
    assert.match(changed.log,/\[MUSIC\] Remixed at frame 220\d/);
    assert.equal((changed.log.match(/\[MUSIC\]/g)||[]).length,2,'Title press must not switch music');
    const segment=(wav,start,end)=>wav.subarray(44+Math.floor(start*313*3420/240)*4,44+Math.floor(end*313*3420/240)*4);
    assert.ok(segment(changed.wav,2000,2050).equals(segment(results.original.wav,2000,2050)),'M must select the native audio stream');
    assert.ok(segment(changed.wav,2350,2400).equals(segment(results.natural.wav,2350,2400)),'Remix must resume at its current position');
    assert.ok(segment(changed.wav,2520,2580).equals(segment(results.natural.wav,2520,2580)),'F10 must not change music');
    assert.ok(segment(changed.wav,2650,2700).equals(segment(results.natural.wav,2650,2700)),'L3 must not change music');
    assert.ok(!segment(results.original.wav,2000,2050).equals(segment(results.natural.wav,2000,2050)),'Baseline music streams must differ');
    for(const name of ['original','switch']){
      assert.equal(results[name].trace,results.natural.trace);
      assert.equal((results[name].log.match(/\[VIDEO\] Graphics switched/g)||[]).length,2);
      for(const f of captures)for(const ext of ['.ram','.png'])assert.deepEqual(await fs.readFile(path.join(results[name].dir,f+ext)),await fs.readFile(path.join(results.natural.dir,f+ext)),`${name}: music must not affect RAM or graphics at ${f}`);
    }
    for(const f of captures)assert.equal((await fs.readFile(path.join(changed.dir,f+'.ram')))[0xc141],f===600?0x84:0x88);
  }finally{if(before)await fs.writeFile(config,before);else await fs.rm(config,{force:true});await fs.rm(backup,{force:true});}
});
