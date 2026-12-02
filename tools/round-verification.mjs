export function roundPassed(result){
  return result.nativeExit===0&&result.referenceExit===0&&result.hdCapture===true&&
    result.round?.[0]===result.stage-1&&result.scene?.[0]===0x88&&
    ['scene','round','map','x','y'].every(k=>Array.isArray(result[k])&&result[k].length===2&&result[k][0]===result[k][1]);
}
