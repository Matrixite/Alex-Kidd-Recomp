import fs from 'node:fs/promises';
import path from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
const ROM='Alex Kidd in the Enchanted Castle (Europe) (Rev A).md';
const HASH='2350db9a337486a673dcc82e6ca9885dc47793759b5ca884607448bd0259a948';
const slash=p=>p.split(path.sep).join('/');

export async function prepareAssets(workspaceRoot, outputFile) {
  const root=path.resolve(workspaceRoot);
  async function file(relative) {
    const full=path.resolve(root,relative);
    if(!full.startsWith(root+path.sep))throw Error(`Asset outside workspace: ${relative}`);
    try {if(!(await fs.stat(full)).isFile())throw Error('Not a file');}
    catch {throw Error(`Missing required asset: ${relative}`);}
    return slash(relative);
  }
  async function json(relative) {return JSON.parse(await fs.readFile(path.join(root,await file(relative)),'utf8'));}
  const rom=await fs.readFile(path.join(root,await file(ROM)));
  const hash=createHash('sha256').update(rom).digest('hex');
  if(hash!==HASH)throw Error(`ROM SHA-256 mismatch: ${ROM}; expected ${HASH}, found ${hash}`);
  const maps=await json('remaster-maps/manifest.json');
  if(maps.sourceRomSha256!==HASH)throw Error('Map manifest ROM hash mismatch');
  const levels=[];
  for(const entry of maps.levels) {
    const manifest=path.join('remaster-maps',entry.manifest);
    const directory=path.dirname(manifest);
    const level=await json(manifest);
    for(const plane of level.planes) {
      plane.fullImage=await file(path.join(directory,plane.fullImage));
      for(const chunk of plane.chunks)chunk.file=await file(path.join(directory,chunk.file));
    }
    levels.push(level);
  }
  const spriteManifest=await json('hd-sprites/manifest.json');
  const atlases=[];
  for(const atlas of spriteManifest.atlases) {
    const table=await json(path.join('hd-sprites',atlas.json));
    atlases.push({image:await file(path.join('hd-sprites',atlas.image)),frames:table.frames,meta:table.meta});
  }
  // Correct the six hollow onigiri drawings without changing the supplied pack.
  const onigiri=await json('windows-recomp/runtime-assets/onigiri/frames.json');
  const common=atlases.find(a=>a.image.endsWith('/objects-common.png'));
  for(const [id,frame] of Object.entries(onigiri.frames)){
    if(!common.frames[id]||common.frames[id].romFrameOffset!==frame.romFrameOffset)
      throw Error('Unknown onigiri frame '+id);
    delete common.frames[id];
  }
  atlases.push({image:await file('windows-recomp/runtime-assets/onigiri/atlas.png'),frames:onigiri.frames,meta:onigiri.meta});
  const animations=await json('hd-sprites/hd/alex-animations.json');
  const terrainAnimations=await json('remaster-maps/animations/animations.json');
  terrainAnimations.atlas=await file(path.join('remaster-maps/animations',terrainAnimations.atlas));
  for(const group of terrainAnimations.groups)for(const frame of group.frames)frame.file=await file(path.join('remaster-maps/animations',frame.file));
  async function audio(folder) {
    const manifest=await json(`${folder}/manifest.json`);
    const result=[];
    for(const entry of manifest.assets)result.push({...entry,file:await file(path.join(folder,entry.file))});
    return result;
  }
  const original=await audio('audio-extracted');
  const index={schemaVersion:1,rom:{file:ROM,sha256:hash,size:rom.length},scale:4,
    title:await file('hd-title-screen/hd/alex-kidd-title-modern-matrix-retro-labs-1920x1080.png'),
    janken:await file('windows-recomp/runtime-assets/janken/theatre-hd.png'),
    jankenCursor:await file('windows-recomp/runtime-assets/janken/selection-hand-hd.png'),
    jankenReactions:await json('windows-recomp/runtime-assets/janken/reactions.json'),
    itemMenu:await file('windows-recomp/runtime-assets/item-menu/icons-hd.png'),
    story:await file('windows-recomp/runtime-assets/story/glyphs.png'),
    objects:await json('windows-recomp/runtime-assets/objects/manifest.json'),
    levels,atlases,animations,terrainAnimations,
    music:{natural:await audio('remixed-music-natural'),retro:await audio('remixed-music'),original:original.filter(a=>a.kind==='music')},
    effects:original.filter(a=>a.kind!=='music')};
  index.objects.atlas=await file(index.objects.atlas);
  index.jankenReactions.image=await file(index.jankenReactions.image);
  if(index.objects.romSha256!==HASH)throw Error('Object manifest ROM hash mismatch');
  if(createHash('sha256').update(await fs.readFile(path.join(root,index.objects.atlas))).digest('hex')!==index.objects.atlasSha256)
    throw Error('Object atlas SHA-256 mismatch');
  await fs.mkdir(path.dirname(path.resolve(outputFile)),{recursive:true});
  await fs.writeFile(outputFile,JSON.stringify(index,null,2)+'\n');
  return index;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href) {
  try {
    if(process.argv.length!==4)throw Error('Usage: node prepare-assets.mjs <workspace> <output.json>');
    const index=await prepareAssets(process.argv[2],process.argv[3]);
    console.log(`Validated ${index.levels.length} levels, ${index.atlases.length} atlases and ${index.music.natural.length} natural music files.`);
  }catch(e){console.error(e.message);process.exitCode=1;}
}
