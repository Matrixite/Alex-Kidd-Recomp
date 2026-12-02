import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';

const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
test('First Start opens HD title choices, holds safely, and leaves Original unchanged',{timeout:120000},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native');
  const settings=path.join(bin,'settings.ini'),before=await fs.readFile(settings).catch(()=>null);
  const backup=path.join(root,'build/title-start-settings-backup.json');
  await fs.writeFile(backup,JSON.stringify({settings,data:before?.toString('base64')??null}));
  try{
    await fs.writeFile(settings,'[video]\nwindow_scale=2\nfullscreen=0\n[rewind]\nenabled=0\n[launcher]\nskip_launcher=1\n');
    for(const interp of [0,1])for(const mode of ['original','hd'])for(const choice of ['start','options']){
      const group=portable?'title-start-package':'title-start',name=`${mode}-${interp}-${choice}`;
      const dir=path.join(root,'evidence/captures',group,name);await fs.mkdir(dir,{recursive:true});
      const events=new Map(),add=(f,s)=>events.set(f,[...(events.get(f)||[]),s]);
      add(200,'PRESS START 60');
      if(choice==='options')add(300,'PRESS DOWN 1');
      add(350,'PRESS START 1');
      for(const f of [190,205,270,330,650]){
        add(f,`DUMP_RAM ../../evidence/captures/${group}/${name}/${f}.ram`);
        await fs.rm(path.join(dir,`${f}.ram`),{force:true});
      }
      let script='',last=0;
      for(const [f,commands]of [...events].sort((a,b)=>a[0]-b[0])){script+=`WAIT ${f-last}\n${commands.join('\n')}\n`;last=f;}
      const input=path.join(dir,'input.txt');await fs.writeFile(input,script);
      const run=spawnSync(path.join(bin,'AlexKiddRecomp.exe'),[path.join(root,portable?'dist/AlexKiddRecomp/game.md':'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--no-launcher','--turbo','--max-frames','652','--input-script',input],{
        cwd:root,encoding:'utf8',windowsHide:true,timeout:20000,env:{...process.env,LNG_SCRIPT:'1',LNG_TEST_HIDDEN:'1',AK_TEST_ROM_INTRO:'0',AK_VIDEO:mode,
          GENESIS_FORCE_INTERP:String(interp),GENESIS_STRICT_JSR_STACK:'1',AK_OUTPUT_CAPTURE_DIR:dir,AK_OUTPUT_CAPTURE_FRAMES:'190,205,330,650',...(portable?{AK_ASSETS:path.join(bin,'assets')}:{})}});
      await fs.writeFile(path.join(dir,'run.log'),(run.stdout||'')+(run.stderr||''));assert.equal(run.status,0,run.stderr?.slice(-1800));
      const ram=async f=>fs.readFile(path.join(dir,`${f}.ram`));
      assert.equal((await ram(190)).readUInt16BE(0xc150),0xffff,'Fixture must start during the title animation');
      for(const f of [205,270]){
        const r=await ram(f);assert.equal(r[0xc141],0x84);
        if(mode==='hd')assert.equal(r.readUInt16BE(0xc150),0xfffe,`${name}: first Start must open choices without confirming`);
        else assert.ok(r.readUInt16BE(0xc150)<0x168,'Original must only skip its animation');
      }
      if(mode==='hd')assert.equal((await ram(330)).readUInt16BE(0xc150),choice==='options'?0xfffd:0xfffe);
      const end=await ram(650);
      assert.equal(end[0xc141],mode==='hd'?(choice==='options'?0xa8:0x88):0x84,`${name}: second press must confirm only in HD`);
      if(mode==='original')assert.equal(end.readUInt16BE(0xc150),0xfffe);
    }
  }finally{
    if(before)await fs.writeFile(settings,before);else await fs.rm(settings,{force:true});
    await fs.rm(backup,{force:true});
  }
});
