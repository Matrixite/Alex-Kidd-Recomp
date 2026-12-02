import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
test('every runner event drain forwards graphics-button releases',async()=>{
  const source=await fs.readFile(fileURLToPath(new URL('../vendor/genesis/runner/main.c',import.meta.url)),'utf8');
  const calls=[...source.matchAll(/gamepad_handle_event\(&(ev|pev)\);/g)];
  assert.equal(calls.length,4,'Review new event drains when updating the runner');
  for(const [i,call] of calls.entries())assert.ok(source.slice(call.index-160,call.index).includes(`ak_graphics_handle_event(&${call[1]}, ${i<3?'0':'graphics_gameplay'})`),
    `Event drain near offset ${call.index} can swallow L3 releases`);
  assert.ok(source.includes('int graphics_gameplay = !overlay_request;'));
  assert.ok(source.includes('graphics_gameplay = graphics_gameplay && !recomp_runtime_ui_is_open(s_runtime_ui.ui);'));
});
