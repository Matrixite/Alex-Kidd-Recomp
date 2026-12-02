import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const project = fileURLToPath(new URL('..', import.meta.url));
const root = path.resolve(project, '..');
const cli = path.join(project, 'tools', 'prepare-assets.mjs');
const rom = 'Alex Kidd in the Enchanted Castle (Europe) (Rev A).md';
function run(rootPath, output) {
  return spawnSync(process.execPath, [cli, rootPath, output], {encoding:'utf8'});
}

test('exports all supplied gameplay assets with source coordinates and stable output', async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'alex assets '));
  const out = path.join(temp, 'index.json');
  try {
    const result = run(root, out);
    assert.equal(result.status, 0, result.stderr);
    const data = JSON.parse(await fs.readFile(out, 'utf8'));
    assert.equal(data.levels.length, 11);
    assert.equal(data.levels.flatMap(l=>l.planes.flatMap(p=>p.chunks)).length, 217);
    assert.equal(data.atlases.length, 11);
    assert.equal(data.atlases.reduce((n,a)=>n+Object.keys(a.frames).length,0), 353);
    assert.equal(data.music.natural.length, 28);
    assert.match(data.title, /alex-kidd-title-modern-matrix-retro-labs-1920x1080\.png$/);
    assert.equal(data.janken, 'windows-recomp/runtime-assets/janken/theatre-hd.png');
    assert.equal(data.jankenCursor, 'windows-recomp/runtime-assets/janken/selection-hand-hd.png');
    assert.equal(data.jankenReactions.image, 'windows-recomp/runtime-assets/janken/reactions-hd.png');
    assert.deepEqual(data.jankenReactions.frames.map(f=>f.address),
      [0x3a1c2,0x3a1e4,0x3a1f6,0x3a208,0x3a21a,0x3a22c,0x3a258,0x3a264,0x3a276,0x3a296,0x3a2ac]);
    assert.equal(data.itemMenu, 'windows-recomp/runtime-assets/item-menu/icons-hd.png');
    assert.equal(data.levels[0].planes[0].chunks[0].sourceRect.x, 4);
    assert.equal(data.atlases[0].frames.alex_3ba74.romFrameOffset, 244340);
    assert.equal(data.animations.animations.find(a=>a.name==='run_right').ticksPerFrame, 4);
    const before = await fs.readFile(out);
    assert.equal(run(root, out).status, 0);
    assert.deepEqual(await fs.readFile(out), before);
  } finally { await fs.rm(temp, {recursive:true,force:true}); }
});

test('rejects a different ROM before producing an asset index', async () => {
  const temp = await fs.mkdtemp(path.join(os.tmpdir(), 'alex bad rom '));
  try {
    await fs.writeFile(path.join(temp,rom), Buffer.alloc(262144));
    const result=run(temp,path.join(temp,'index.json'));
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/ROM.*SHA-256|SHA-256.*ROM/);
    await assert.rejects(fs.stat(path.join(temp,'index.json')),{code:'ENOENT'});
  } finally {await fs.rm(temp,{recursive:true,force:true});}
});

test('identifies a missing required asset by filename', async () => {
  const temp=await fs.mkdtemp(path.join(os.tmpdir(),'alex missing '));
  try {
    await fs.copyFile(path.join(root,rom),path.join(temp,rom));
    const result=run(temp,path.join(temp,'index.json'));
    assert.notEqual(result.status,0);
    assert.match(result.stderr,/remaster-maps[\\/]manifest\.json/);
    await assert.rejects(fs.stat(path.join(temp,'index.json')),{code:'ENOENT'});
  } finally {await fs.rm(temp,{recursive:true,force:true});}
});
