import fs from 'node:fs/promises';
import path from 'node:path';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {validateBuildReceipt} from './package-validation.mjs';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const workspace=path.dirname(root),out=path.join(root,'dist/AlexKiddRecomp');
const index=JSON.parse(await fs.readFile(path.join(root,'build/asset-index.json'),'utf8'));
const files=[];
const cache=await fs.readFile(path.join(root,'build/native/CMakeCache.txt'),'utf8');
if(!/^CMAKE_BUILD_TYPE:STRING=Release\r?$/m.test(cache))throw Error('Portable packaging requires a Release build. Run tools/build.ps1 -Configuration Release.');
const receipt=JSON.parse(await fs.readFile(path.join(root,'build/native/build-receipt.json'),'utf8'));
const sha256=async file=>createHash('sha256').update(await fs.readFile(file)).digest('hex');
validateBuildReceipt(receipt,await sha256(path.join(root,'build/native/AlexKiddRecomp.exe')),await sha256(path.join(root,'build/asset-index.json')));
const redist=process.env.AK_VC_REDIST;
if(!redist)throw Error('Run tools/package.ps1 to locate the installed Visual C++ runtime.');
await fs.access(path.join(redist,'vcruntime140.dll'));
async function copy(source,relative){
  const data=await fs.readFile(source),dest=path.join(out,relative);
  await fs.mkdir(path.dirname(dest),{recursive:true});await fs.writeFile(dest,data);
  files.push({file:relative.replaceAll('\\','/'),size:data.length,sha256:createHash('sha256').update(data).digest('hex')});
}
const assets=new Set([index.title,index.janken,index.jankenCursor,index.jankenReactions.image,index.itemMenu,index.story,index.objects.atlas,index.terrainAnimations.atlas,...index.atlases.map(a=>a.image),
  ...index.levels.flatMap(l=>l.planes.flatMap(p=>p.chunks.map(c=>c.file))),
  ...index.music.natural.map(a=>a.file),...index.music.retro.map(a=>a.file),...index.effects.map(a=>a.file)]);
const stems=JSON.parse(await fs.readFile(path.join(root,'runtime-assets/audio-stems/manifest.json'),'utf8'));
for(const stem of stems.stems)assets.add('windows-recomp/runtime-assets/'+stem.file);
for(const asset of [...assets].sort())await copy(path.join(workspace,asset),'assets/'+asset);
for(const file of ['AlexKiddRecomp.exe','SDL2.dll'])await copy(path.join(root,'build/native',file),file);
for(const file of ['msvcp140.dll','msvcp140_1.dll','msvcp140_2.dll','vcruntime140.dll','vcruntime140_1.dll','concrt140.dll'])await copy(path.join(redist,file),file);
await copy(path.join(workspace,index.rom.file),'game.md');
await copy(path.join(root,'tools/Launch.ps1'),'Launch.ps1');
for(const file of ['README.md','THIRD-PARTY-NOTICES.md'])await copy(path.join(root,file),file);
await copy(path.join(root,'runtime-assets/janken/PROVENANCE.md'),'licenses/Janken-background.md');
await copy(path.join(root,'runtime-assets/janken/CURSOR-PROVENANCE.md'),'licenses/Janken-selection-hand.md');
await copy(path.join(root,'runtime-assets/janken/REACTIONS-PROVENANCE.md'),'licenses/Janken-reactions.md');
await copy(path.join(root,'runtime-assets/objects/PROVENANCE.md'),'licenses/HD-objects.md');
await copy(path.join(root,'runtime-assets/onigiri/PROVENANCE.md'),'licenses/HD-onigiri.md');
await copy(path.join(root,'runtime-assets/item-menu/PROVENANCE.md'),'licenses/HD-item-menu.md');
await copy(path.join(root,'runtime-assets/story/PROVENANCE.md'),'licenses/HD-story.md');
const licenses=[
  ['vendor/genesis/LICENSE.md','genesis.txt'],
  ['vendor/genesis/external/m68k-recomp-core/LICENSE','m68k-recomp-core.txt'],
  ['vendor/genesis/external/z80-recomp-core/LICENSE','z80-recomp-core.txt'],
  ['vendor/genesis/external/rbengine/LICENSE','rbengine.txt'],
  ['vendor/genesis/external/recomp-net/LICENSE','recomp-net.txt'],
  ['vendor/genesis/runner/external/SDL2/SDL2-2.28.5/COPYING.txt','SDL2.txt'],
  ['vendor/genesis/runner/external/ymfm/LICENSE','ymfm.txt'],
  ['vendor/genesis/runner/external/superzazu/LICENSE','superzazu-z80.txt'],
  ['vendor/genesis/runner/external/minicoro/LICENSE','minicoro.txt'],
  ['vendor/genesis/runner/external/clowncommon/LICENCE.txt','clowncommon.txt'],
  ['../remixed-music-natural/libraries/MuseScore_General_License.md','MuseScore-General.md'],
  ['../remixed-music-natural/libraries/MuseScore_General_Sample_Sources.csv','MuseScore-General-Sample-Sources.csv']
];
for(const [source,name] of licenses)await copy(path.join(root,source),'licenses/'+name);
for(const [name,args] of [['Play - Natural','-Soundtrack natural'],['Play - Retro','-Soundtrack retro'],['Play - Original audio','-Soundtrack original'],['Play - Original graphics and audio','-Soundtrack original -Video original']]){
  await fs.writeFile(path.join(out,name+'.cmd'),`@echo off\r\npowershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0Launch.ps1" ${args}\r\nif errorlevel 1 pause\r\n`);
}
const settings=path.join(out,'settings.ini');
if(!await fs.stat(settings).then(()=>true,()=>false))await fs.writeFile(settings,'[video]\r\nwindow_scale=4\r\nfullscreen=0\r\nlinear_filter=1\r\n[rewind]\r\nenabled=0\r\n[launcher]\r\nskip_launcher=1\r\n');
await fs.writeFile(path.join(out,'package-manifest.json'),JSON.stringify({schemaVersion:1,status:'development build; full playthrough pending',rom:{file:'game.md',sha256:index.rom.sha256},files},null,2)+'\n');
console.log(`Packaged ${assets.size} runtime assets and ${files.length} verified files in ${out}`);
