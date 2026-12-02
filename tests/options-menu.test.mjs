import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
const group=portable?'options-menu-package':'options-menu';
const route=JSON.parse(await fs.readFile(path.join(root,'tests/scenarios/options-menu.json'),'utf8'));
test('Options accepts a held Start press in compiled and interpreted execution',{timeout:90000},async()=>{
  for(const interpreted of [0,1]){
    const dir=path.join(root,'evidence/captures',group,`held-${interpreted}`);await fs.mkdir(dir,{recursive:true});
    const script=path.join(dir,'input.txt');
    await fs.writeFile(script,`WAIT 1200\nPRESS START 10\nWAIT 100\nPRESS DOWN 10\nWAIT 100\nPRESS START 10\nWAIT 300\nDUMP_RAM ../../evidence/captures/${group}/held-${interpreted}/open.ram\n`);
    await fs.rm(path.join(dir,'open.ram'),{force:true});
    const binary=path.join(root,portable?'dist/AlexKiddRecomp/AlexKiddRecomp.exe':'build/native/AlexKiddRecomp.exe');
    const rom=path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md');
    const run=spawnSync(binary,[rom,'--max-frames','1702','--turbo','--no-launcher','--input-script',script],{
      cwd:root,encoding:'utf8',windowsHide:true,timeout:35000,env:{...process.env,
        LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',AK_VIDEO:'original',GENESIS_FORCE_INTERP:String(interpreted),GENESIS_STRICT_JSR_STACK:'1'}});
    await fs.writeFile(path.join(dir,'run.log'),(run.stdout||'')+(run.stderr||''));
    assert.equal(run.status,0,run.stderr?.slice(-2000));
    const ram=await fs.readFile(path.join(dir,'open.ram'));assert.equal(ram[0xc141],0xa8);assert.equal(ram[0xd024],0);
  }
});
test('HD title and options preserve native settings, navigation and audio while blocking graphics switches',{timeout:180000},async()=>{
  const out=path.join(root,'evidence/captures',group);
  for(const mode of ['original','hd','toggle']){
    const dir=path.join(out,mode);await fs.mkdir(dir,{recursive:true});
    const events=new Map(),add=(f,s)=>events.set(f,[...(events.get(f)||[]),s]);
    // On returning to the title, HD opens choices at 4000 already. Keep
    // confirmation at 4200 in all modes for the gameplay comparison.
    for(const [f,key] of route.input)if(f!==4100||mode==='original')add(f,`PRESS ${key} 1`);
    add(1650,`DUMP_VRAM ../../evidence/captures/${group}/${mode}/menu.vram`);
    if(mode==='toggle')for(const [f,key] of route.toggles)add(f,key);
    for(const f of route.captures){
      add(f,`DUMP_RAM ../../evidence/captures/${group}/${mode}/${f}.ram`);
      for(const ext of ['ram','png'])await fs.rm(path.join(dir,`${f}.${ext}`),{force:true});
    }
    for(const file of ['hd.png','native.png','audio.csv','menu.vram'])await fs.rm(path.join(dir,file),{force:true});
    let last=0,script='';
    for(const [f,commands] of [...events].sort((a,b)=>a[0]-b[0])){script+=`WAIT ${f-last}\n${commands.join('\n')}\n`;last=f;}
    const input=path.join(dir,'input.txt');await fs.writeFile(input,script);
    const binary=path.join(root,portable?'dist/AlexKiddRecomp/AlexKiddRecomp.exe':'build/native/AlexKiddRecomp.exe');
    const rom=path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md');
    const cwd=portable?path.join(root,'build/release test cwd'):root;await fs.mkdir(cwd,{recursive:true});
    const run=spawnSync(binary,[rom,'--max-frames',String(route.frames),'--turbo','--no-launcher','--input-script',input],{
      cwd,encoding:'utf8',windowsHide:true,timeout:45000,env:{...process.env,
        ...(portable?{AK_ASSETS:path.join(root,'dist/AlexKiddRecomp/assets')}:{}),
        LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',GENESIS_FORCE_INTERP:'0',GENESIS_STRICT_JSR_STACK:'1',
        AK_VIDEO:mode==='original'?'original':'hd',AK_SOUNDTRACK:'natural',
        AK_CAPTURE_FRAME:'1650',AK_CAPTURE_PATH:path.join(dir,'hd.png'),
        AK_OUTPUT_CAPTURE_FRAMES:route.captures.join(','),AK_OUTPUT_CAPTURE_DIR:dir,
        AK_AUDIO_TRACE:path.join(dir,'audio.csv'),GENESIS_SCREENSHOT_AT_EXIT:path.join(dir,'native.png')}});
    await fs.writeFile(path.join(dir,'run.log'),(run.stdout||'')+(run.stderr||''));
    assert.equal(run.status,0,run.stderr?.slice(-2000));
  }
  const read=(mode,f,ext)=>fs.readFile(path.join(out,mode,`${f}.${ext}`));
  const decoded=spawnSync(path.join(root,'build/native/options_menu_test.exe'),[path.join(out,'hd/menu.vram')],{encoding:'utf8',windowsHide:true,timeout:5000});
  assert.equal(decoded.status,0,`Live menu labels/panel failed to decode: ${decoded.stderr}`);
  assert.ok((await fs.stat(path.join(out,'hd/hd.png')).catch(()=>null))?.size>0,'Options must use the HD renderer');
  for(const f of route.captures){
    const ram=await read('hd',f,'ram');
    for(const mode of ['original','toggle']){
      const reference=await read(mode,f,'ram');
      if(f===4050&&mode==='original'){
        assert.equal(ram[0xc141],0x84);assert.equal(reference[0xc141],0x84);
        assert.equal(ram.readUInt16BE(0xc150),0xfffe,'HD must reopen choices in one press');
        assert.ok(reference.readUInt16BE(0xc150)<0x168,'Original still needs its second press');
      }else assert.ok(ram.equals(reference),`Frame ${f}: presentation changed guest RAM`);
    }
    // Every attempted switch in this route occurs inside Options. They must
    // remain ignored, including after leaving the menu and starting gameplay.
    assert.ok((await read('toggle',f,'png')).equals(await read('hd',f,'png')),`Frame ${f}: Options accepted or deferred a blocked graphics switch`);
    if(f<3300)assert.ok(!(await read('hd',f,'png')).equals(await read('original',f,'png')),`Frame ${f}: HD menu missing`);
  }
  assert.ok(!(await read('hd',1250,'png')).equals(await read('hd',1350,'png')),'HD title must show its live Start/Options selection');
  for(const [f,state] of route.optionStates){const ram=await read('hd',f,'ram');assert.equal(ram[0xc141],0xa8,`Frame ${f}: Options unexpectedly exited`);assert.equal(ram[0xd024],state,`Frame ${f}: wrong submenu`);}
  const settings=await read('hd',2230,'ram');assert.equal(settings[0xfe06],1,'Hard difficulty must be applied');assert.equal(settings[0xfe1c],1,'Reverse controls must be applied');
  const game=await read('hd',4500,'ram');assert.equal(game[0xc141],0x88,'Exit and Start must reach gameplay');assert.equal(game[0xfe1c],1,'Chosen controls must survive starting a game');
  for(const mode of ['original','toggle'])for(const file of ['native.png','audio.csv'])assert.ok(
    (await fs.readFile(path.join(out,mode,file))).equals(await fs.readFile(path.join(out,'hd',file))),`${file}: presentation changed native video or audio commands`);
});
