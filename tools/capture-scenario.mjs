import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const scenario=JSON.parse(await fs.readFile(process.argv[2],'utf8'));
const out=path.join(root,'evidence/captures',scenario.name);
const nativeOut=path.relative(path.join(root,'build/native'),out).replaceAll('\\','/');
await fs.mkdir(out,{recursive:true});
const buttons=['UP','DOWN','LEFT','RIGHT','B','C','A','START'];
let timeline='',script='',last=0;
const actions=new Map();
function add(f,line){actions.set(f,[...(actions.get(f)||[]),line]);}
for(const {begin,end,buttons:held} of scenario.input){
  let mask=0;
  for(const button of held){mask|=1<<buttons.indexOf(button);add(begin,`PRESS ${button} ${end-begin}`);}
  timeline+=`${begin} ${end} ${mask}\n`;
}
for(let f=100;f<=scenario.frames;f+=100){
  // The native script runs before a frame; capture requests are serviced after it.
  add(f-1,`DUMP_RAM ${nativeOut}/native-${f}.ram`);
  add(f-1,`SCREENSHOT ${nativeOut}/native-${f}.png`);
}
for(const [frame,lines] of [...actions].sort((a,b)=>a[0]-b[0])){
  if(frame>last)script+=`WAIT ${frame-last}\n`;
  script+=lines.join('\n')+'\n';last=frame;
}
await fs.writeFile(path.join(out,'timeline.txt'),timeline);
await fs.writeFile(path.join(out,'native.input'),script);
async function run(exe,args,log){
  const p=spawn(exe,args,{cwd:root,env:{...process.env,LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1'},windowsHide:true});
  let output='';p.stdout.on('data',b=>output+=b);p.stderr.on('data',b=>output+=b);
  const code=await new Promise((resolve,reject)=>{p.on('error',reject);p.on('exit',resolve);});
  await fs.writeFile(path.join(out,log),output);if(code!==0)throw Error(`${exe} failed: ${code}\n${output.slice(-2000)}`);
}
const rom=path.join(root,'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md');
await run(path.join(root,'build/native/AlexKiddRecomp.exe'),[rom,'--max-frames',String(scenario.frames),'--turbo','--no-launcher','--input-script',path.join(out,'native.input'),'--fresh-evidence'],'native.log');
await run(path.join(root,'build/reference_capture.exe'),[path.join(root,'../audio-extracted/tools/genesis/genesis_plus_gx_libretro.dll'),rom,path.join(out,'reference'),'pal',String(scenario.frames),path.join(out,'timeline.txt')],'reference.log');
for(let frame=100;frame<=scenario.frames;frame+=100){
  const a=await fs.readFile(path.join(out,`native-${frame}.ram`));
  const b=(await fs.readFile(path.join(out,`reference-${frame}.ram`))).swap16();
  const fields=[0xc141,0xfe0a,0xd014,0xd018,0xc234,0xc244];
  console.log(frame,fields.map(addr=>`${addr.toString(16)}:${a.readUInt16BE(addr).toString(16)}/${b.readUInt16BE(addr).toString(16)}`).join(' '));
}
