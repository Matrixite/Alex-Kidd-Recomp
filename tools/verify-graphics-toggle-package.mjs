import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
const run=spawnSync(process.execPath,['--test',fileURLToPath(new URL('../tests/graphics-toggle.test.mjs',import.meta.url))],{
  stdio:'inherit',windowsHide:true,env:{...process.env,AK_VERIFY_PACKAGE:'1'}});
if(run.error)throw run.error;
process.exitCode=run.status??1;
