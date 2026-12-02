import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
const binary=path.join(root,portable?'dist/AlexKiddRecomp/AlexKiddRecomp.exe':'build/native/AlexKiddRecomp.exe');
const rom=path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md');
const group=portable?'graphics-toggle-package':'graphics-toggle';
test('F10 and L3 switch only during gameplay and leave non-gameplay output unchanged',{timeout:180000},async()=>{
  const out=path.join(root,'evidence/captures',group);await fs.mkdir(out,{recursive:true});
  const cwd=portable?path.join(root,'build/release test cwd'):root;await fs.mkdir(cwd,{recursive:true});
  const gameOver=JSON.parse(await fs.readFile(path.join(root,'tests/scenarios/game-over.json'),'utf8'));
  for(const route of [
    {name:'story',frames:2102,input:[],captures:[600,1000,1800,2000],scenes:[0x84,0x84,0xa0,0xa0],switched:[false,false,false,false],toggles:[[400,'HOST_KEY F10'],[800,'HOST_PAD leftstick'],[1600,'HOST_PAD leftstick'],[1900,'HOST_KEY F10']]},
    {name:'game',frames:3452,input:gameOver.input,captures:[2000,2400,3202,3450],scenes:[0x88,0x88,0xac,0x84],switched:[true,false,false,false],toggles:[[1850,'HOST_KEY F10'],[2200,'HOST_PAD leftstick'],[3200,'HOST_PAD leftstick'],[3400,'HOST_KEY F10']]}
  ]){
    for(const name of ['original','hd','toggle-hd','toggle-original']){
      const dir=path.join(out,route.name,name);await fs.mkdir(dir,{recursive:true});
      const events=new Map(),add=(f,s)=>events.set(f,[...(events.get(f)||[]),s]);
      for(const e of route.input)for(const b of e.buttons)add(e.begin,`PRESS ${b} ${e.end-e.begin}`);
      if(name.startsWith('toggle'))for(const [f,s] of route.toggles)add(f,s);
      for(const f of route.captures)add(f,`DUMP_RAM ../../evidence/captures/${group}/${route.name}/${name}/${f}.ram`);
      let script='',last=0;
      for(const [f,commands] of [...events].sort((a,b)=>a[0]-b[0])){if(f>last)script+=`WAIT ${f-last}\n`;script+=commands.join('\n')+'\n';last=f;}
      const input=path.join(dir,'input.txt');await fs.writeFile(input,script);
      // A dump failure must not reuse evidence from an earlier run.
      for(const f of route.captures)for(const ext of ['png','ram'])await fs.rm(path.join(dir,`${f}.${ext}`),{force:true});
      await fs.rm(path.join(dir,'native.png'),{force:true});
      await fs.rm(path.join(dir,'audio.csv'),{force:true});
      const run=spawnSync(binary,[rom,
        '--max-frames',String(route.frames),'--turbo','--no-launcher','--input-script',input],{
        cwd,encoding:'utf8',windowsHide:true,timeout:30000,env:{...process.env,
          ...(portable?{AK_ASSETS:path.join(root,'dist/AlexKiddRecomp/assets')}:{}),
          LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',GENESIS_STRICT_JSR_STACK:'1',
          AK_VIDEO:name.endsWith('original')?'original':'hd',AK_SOUNDTRACK:'natural',
          AK_AUDIO_TRACE:path.join(dir,'audio.csv'),
          AK_OUTPUT_CAPTURE_FRAMES:route.captures.join(','),AK_OUTPUT_CAPTURE_DIR:dir,
          GENESIS_SCREENSHOT_AT_EXIT:path.join(dir,'native.png')}});
      await fs.writeFile(path.join(dir,'run.log'),(run.stdout||'')+(run.stderr||''));
      assert.equal(run.status,0,run.stderr?.slice(-2000));
    }
    for(const [i,f] of route.captures.entries()){
      const baseline=async(mode,ext)=>fs.readFile(path.join(out,route.name,mode,`${f}.${ext}`));
      assert.equal((await baseline('hd','ram'))[0xc141],route.scenes[i],`Expected ${route.name} scene at ${f}`);
      assert.ok(!(await baseline('original','png')).equals(await baseline('hd','png')),'Original and HD baselines must differ');
      for(const mode of ['hd','original']){
        const expected=route.switched[i]?(mode==='hd'?'original':'hd'):mode;
        assert.ok((await baseline(`toggle-${mode}`,'png')).equals(await baseline(expected,'png')),`${route.name} frame ${f}: switch from ${mode} must display ${expected}`);
        assert.ok((await baseline(`toggle-${mode}`,'ram')).equals(await baseline('hd','ram')),`${route.name} frame ${f}: guest RAM changed`);
      }
    }
    for(const name of ['original','toggle-hd','toggle-original'])assert.ok(
      (await fs.readFile(path.join(out,route.name,name,'native.png'))).equals(await fs.readFile(path.join(out,route.name,'hd/native.png'))),'Native framebuffer changed');
    for(const name of ['original','toggle-hd','toggle-original'])assert.ok(
      (await fs.readFile(path.join(out,route.name,name,'audio.csv'))).equals(await fs.readFile(path.join(out,route.name,'hd/audio.csv'))),'Audio command sequence changed');
  }
});
