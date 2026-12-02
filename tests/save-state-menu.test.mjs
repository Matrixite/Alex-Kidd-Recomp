import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {spawn,spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {setTimeout as delay} from 'node:timers/promises';
import {readPNG} from '../../remaster-maps/tools/image-tools.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const portable=process.env.AK_VERIFY_PACKAGE==='1';
const group=portable?'save-state-menu-package':'save-state-menu';
test('save browser uses HD panels, navigates slots, reports failure and resumes unchanged',{timeout:120000},async()=>{
  const bin=path.join(root,portable?'dist/AlexKiddRecomp':'build/native');
  const results=[];
  for(const [mode,w,h] of [['original',640,448],['hd',640,448],['hd',960,540],['hd',600,800]]){
    const dir=path.join(root,'evidence/captures',group,`${mode}-${w}`);await fs.mkdir(dir,{recursive:true});
    // Separate executable directory isolates settings and every save slot.
    for(const file of ['AlexKiddRecomp.exe','SDL2.dll'])await fs.copyFile(path.join(bin,file),path.join(dir,file));
    const saved=Buffer.from('Unavailable test state');
    for(const slot of [8,9])await fs.writeFile(path.join(dir,`native_save_${slot}.bin`),saved);
    const thumb=Buffer.alloc(8+128*90*4);thumb.write('GTHUMB1');
    for(let y=0;y<90;y++)for(let x=0;x<128;x++)thumb.writeUInt32LE(0xff406080+(x<<16)+(y<<8),8+(y*128+x)*4);
    await fs.writeFile(path.join(dir,'native_save_9.bin.thumb'),thumb);
    await fs.writeFile(path.join(dir,'settings.ini'),`[video]\nwindow_width=${w}\nwindow_height=${h}\nfullscreen=0\n[rewind]\nenabled=0\n[launcher]\nskip_launcher=1\n`);
    await fs.writeFile(path.join(dir,'input.txt'),'WAIT 1200\nPRESS START 10\nWAIT 300\nPRESS START 10\nWAIT 400\nHOST_KEY F7\nWAIT 20\nDUMP_RAM after.ram\nSCREENSHOT native.png\n');
    for(const file of ['1901.png','after.ram','native.png'])await fs.rm(path.join(dir,file),{force:true});
    const proc=spawn(path.join(dir,'AlexKiddRecomp.exe'),[path.join(root,'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--no-launcher','--turbo','--max-frames','1922','--input-script',path.join(dir,'input.txt')],{
      cwd:dir,windowsHide:true,env:{...process.env,LNG_SCRIPT:'1',LNG_TEST_HIDDEN:'1',AK_TEST_ROM_INTRO:'1',AK_VIDEO:mode,
        AK_ASSETS:portable?path.join(bin,'assets'):path.dirname(root),AK_OUTPUT_CAPTURE_DIR:dir,AK_OUTPUT_CAPTURE_FRAMES:'1901'}});
    let log='';proc.stdout.on('data',d=>log+=d);proc.stderr.on('data',d=>log+=d);
    const done=new Promise(resolve=>proc.on('exit',code=>resolve(code)));
    const key=k=>{const r=spawnSync('powershell.exe',['-NoProfile','-ExecutionPolicy','Bypass','-File',path.join(root,'tests/send-window-key.ps1'),'-ProcessId',String(proc.pid),'-Key',String(k)],{windowsHide:true,encoding:'utf8',timeout:10000});assert.equal(r.status,0,r.stderr);};
    const capture=async(name,previous)=>{
      for(let i=0;i<100;i++){
        const data=await fs.readFile(path.join(dir,'1901.png')).catch(()=>null);
        if(data&&(!previous||!data.equals(previous))){try{const im=readPNG(data);await fs.writeFile(path.join(dir,name+'.png'),data);return {data,im};}catch{}}
        await delay(50);
      }
      assert.fail(`No fresh modal capture: ${mode}/${name}\n${log.slice(-1200)}`);
    };
    try{
      // The normal frame may be captured immediately before the queued F7
      // event opens the modal. Wait for the modal to repaint that same frame.
      await capture('before-modal');
      const initialTime=(await fs.stat(path.join(dir,'1901.png'))).mtimeMs;
      for(let i=0;i<100;i++){
        await delay(50);
        if((await fs.stat(path.join(dir,'1901.png'))).mtimeMs>initialTime)break;
      }
      const first=await capture('slot-1');assert.equal(first.im.w,w);assert.equal(first.im.h,h);
      // Match the established teal HD panels; the native cards are dark blue.
      if(mode==='hd'){
        const scale=Math.min(w/1280,h/896),ox=(w-1280*scale)/2,oy=(h-896*scale)/2;
        for(let i=0;i<9;i++){
          const x=Math.round(ox+(64+i%3*392+190)*scale),y=Math.round(oy+(180+Math.floor(i/3)*190+85)*scale),p=(y*w+x)*4;
          assert.ok(first.im.px[p]<40&&first.im.px[p+1]>=60&&first.im.px[p+2]<=110,`Slot ${i+1} must have the HD teal panel`);
        }
      }
      key(0x27);const second=await capture('slot-2',first.data);
      key(0x28);const fifth=await capture('slot-5',second.data);
      key(0x53);const failed=await capture('save-failed',fifth.data);
      key(0x28);const eighth=await capture('slot-8',failed.data);
      key(0x0d);const loadFailed=await capture('load-failed',eighth.data);
      key(0x79);await delay(150); // F10 is blocked inside the browser.
      assert.ok((await capture('blocked-toggle')).data.equals(loadFailed.data));
      key(0x1b);assert.equal(await Promise.race([done,delay(10000,-999,{ref:false})]),0,log.slice(-1800));
      results.push({ram:await fs.readFile(path.join(dir,'after.ram')),native:await fs.readFile(path.join(dir,'native.png'))});
      assert.match(log,/\[SAVE\] unavailable/,'Styling must retain existing save availability');
      assert.match(log,/\[LOAD\] unavailable/);
      assert.equal(await fs.stat(path.join(dir,'native_save_5.bin')).catch(()=>null),null);
      for(const slot of [8,9])assert.ok((await fs.readFile(path.join(dir,`native_save_${slot}.bin`))).equals(saved));
    }finally{if(proc.exitCode===null)proc.kill();await done;await fs.writeFile(path.join(dir,'run.log'),log);}
  }
  for(const result of results)assert.equal(result.ram[0xc141],0x88,'Closing the browser must resume gameplay');
  for(const result of results.slice(1)){
    assert.ok(result.ram.equals(results[0].ram),'Browser interactions must not modify guest RAM');
    assert.ok(result.native.equals(results[0].native),'Native framebuffer must remain unchanged');
  }
});
