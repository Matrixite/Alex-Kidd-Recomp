export function validateBuildReceipt(receipt, executableSha256, assetIndexSha256) {
  if (receipt.configuration !== 'Release')
    throw Error('Portable packaging requires a Release build receipt.');
  if (receipt.executableSha256 !== executableSha256)
    throw Error('Built executable differs from its receipt. Run tools/build.ps1 again.');
  if (receipt.assetIndexSha256 !== assetIndexSha256)
    throw Error('The asset index differs from the built bindings. Run tools/build.ps1 again.');
}
