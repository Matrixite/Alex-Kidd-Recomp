import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
const project=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const lock=JSON.parse(await fs.readFile(path.join(project,'dependencies.lock.json'),'utf8'));
await fs.mkdir(path.join(project,'.cache'),{recursive:true});
for(const entry of lock.repositories) {
  const destination=path.resolve(project,entry.directory);
  if(!destination.startsWith(project+path.sep)) throw Error('Dependency outside project');
  const marker=path.join(destination,'.alex-source.json');
  try {if(JSON.parse(await fs.readFile(marker,'utf8')).commit===entry.commit) continue;} catch(e) {if(e.code!=='ENOENT')throw e;}
  const url=`https://codeload.github.com/${entry.repository}/tar.gz/${entry.commit}`;
  console.log(`Fetching ${entry.repository}@${entry.commit.slice(0,12)}`);
  const response=await fetch(url,{signal:AbortSignal.timeout(120000)});
  if(!response.ok)throw Error(`${url}: HTTP ${response.status}`);
  const buffer=Buffer.from(await response.arrayBuffer());
  const archive=path.join(project,'.cache',entry.commit+'.tar.gz');
  await fs.writeFile(archive,buffer);
  await fs.mkdir(destination,{recursive:true});
  execFileSync('tar',['-xzf',archive,'-C',destination,'--strip-components=1'],{stdio:'inherit'});
  await fs.writeFile(marker,JSON.stringify({...entry,url,archiveSha256:createHash('sha256').update(buffer).digest('hex')},null,2)+'\n');
}
console.log('Pinned dependencies ready.');
