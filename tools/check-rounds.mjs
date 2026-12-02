// Deliberate stage-load fixtures, NOT a complete playthrough. Change only the
// stage selector during the original round card, before ROM $3F66 loads it.
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import {roundPassed} from './round-verification.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const rom=path.join(root,'../Alex Kidd in the Enchanted Castle (Europe) (Rev A).md');
const results=[];
for(let round=1;round<=11;round++){
  const out=path.join(root,`evidence/captures/round-${round}`);await fs.mkdir(out,{recursive:true});
  const rel=path.relative(path.join(root,'build/native'),out).replaceAll('\\','/');
  await fs.writeFile(path.join(out,'native.input'),`WAIT 1200\nPRESS START 10\nWAIT 300\nPRESS START 10\nWAIT 20\nWRITE_RAM16 FFFE0A ${(round-1).toString(16)}\nWAIT 300\nPRESS RIGHT 180\nWAIT 20\nPRESS C 12\nWAIT 160\nDUMP_RAM ${rel}/native.ram\n`);
  await fs.writeFile(path.join(out,'reference.input'),`1200 1210 128\n1500 1510 128\n1820 2000 8\n1840 1852 32\nW 1520 fe0a 0\nW 1520 fe0b ${(round-1).toString(16)}\n`);
  const run=spawnSync(path.join(root,'build/native/AlexKiddRecomp.exe'),[rom,'--max-frames','2002','--turbo','--no-launcher','--input-script',path.join(out,'native.input')],
    {cwd:root,encoding:'utf8',windowsHide:true,timeout:60000,env:{...process.env,LNG_SCRIPT:'1',AK_TEST_ROM_INTRO:'1',LNG_TEST_HIDDEN:'1',AK_VIDEO:'hd',AK_SOUNDTRACK:'natural',AK_CAPTURE_FRAME:'2000',AK_CAPTURE_PATH:path.join(out,'hd.png'),GENESIS_SCREENSHOT_AT_EXIT:path.join(out,'native.png'),GENESIS_STRICT_JSR_STACK:'1'}});
  await fs.writeFile(path.join(out,'native.log'),run.stdout+run.stderr);
  const result={stage:round,nativeExit:run.status,error:run.error?.message};results.push(result);
  if(run.status!==0){console.log(JSON.stringify(result));continue;}
  const ref=spawnSync(path.join(root,'build/reference_capture.exe'),[path.join(root,'../audio-extracted/tools/genesis/genesis_plus_gx_libretro.dll'),rom,path.join(out,'reference'),'pal','2002',path.join(out,'reference.input')],{cwd:root,encoding:'utf8',windowsHide:true,timeout:60000});
  await fs.writeFile(path.join(out,'reference.log'),ref.stdout+ref.stderr);result.referenceExit=ref.status;
  if(ref.status!==0){console.log(JSON.stringify(result));continue;}
  const n=await fs.readFile(path.join(out,'native.ram')),r=(await fs.readFile(path.join(out,'reference-2000.ram'))).swap16();
  for(const [name,addr,size] of [['scene',0xc141,1],['round',0xfe0a,2],['map',0xc160,4],['x',0xd018,2],['y',0xd014,2]]){
    result[name]=[n.readUIntBE(addr,size),r.readUIntBE(addr,size)];
  }
  result.hdCapture=await fs.stat(path.join(out,'hd.png')).then(()=>true,()=>false);
  console.log(JSON.stringify(result));
}
await fs.writeFile(path.join(root,'evidence/round-loads.json'),JSON.stringify({fixture:'Stage selector injected during round card; not a playthrough',results},null,2)+'\n');
if(results.some(r=>!roundPassed(r)))process.exitCode=1;
