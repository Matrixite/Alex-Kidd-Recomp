import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawn} from 'node:child_process';
import net from 'node:net';
const project=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const build=path.join(project,'build/native');
await fs.writeFile(path.join(build,'debug.ini'),'port=4388\n');
const child=spawn(path.join(build,'AlexKiddRecomp.exe'),[path.join(project,'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md'),'--no-launcher','--max-frames','1200'],{cwd:build,windowsHide:true,env:{...process.env,LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1'}});
let output=''; child.stdout.on('data',d=>output+=d);child.stderr.on('data',d=>output+=d);
const done=new Promise(resolve=>child.on('close',resolve));
const timer=setTimeout(()=>child.kill(),15000);
try {
  await new Promise(r=>setTimeout(r,3500));
  const socket=net.createConnection({host:'127.0.0.1',port:4388});
  let buffer='';let responses=[];
  socket.on('data',d=>buffer+=d);
  await new Promise((resolve,reject)=>{socket.once('connect',resolve);socket.once('error',reject)});
  for(const cmd of ['get_registers','crash_trail','vdp_state','vdp_events']) {
    socket.write(JSON.stringify({id:responses.length+1,cmd,...(cmd==='vdp_events'?{kind:4,count:16384}:{})})+'\n');
    await new Promise(r=>setTimeout(r,120));responses.push({cmd});
  }
  socket.end();
  await fs.writeFile(path.join(project,'evidence/captures/runtime-probe.jsonl'),buffer);
  console.log(buffer.slice(0,3000));
}finally {
  child.kill();await done;clearTimeout(timer);
  await fs.writeFile(path.join(project,'evidence/captures/runtime-probe.log'),output);
  await fs.unlink(path.join(build,'debug.ini'));
}
