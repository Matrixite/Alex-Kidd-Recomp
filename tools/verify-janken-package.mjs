// Verify the portable theatre at original, wide and ultrawide framing.
// The test restores the user's settings and needs no stale reference captures.
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const root=path.resolve(fileURLToPath(new URL('..',import.meta.url)));
const run=spawnSync(process.execPath,['--test','tests/janken-wide.test.mjs'],{
  cwd:root,stdio:'inherit',windowsHide:true,timeout:300000,
  env:{...process.env,AK_VERIFY_PACKAGE:'1'}
});
if(run.error)throw run.error;
process.exitCode=run.status??1;
