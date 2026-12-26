// The scans without mesh compression, for programs that cannot read Draco.
// It uses the packages of tools/optimize: npm ci --prefix tools/optimize
import { createRequire } from 'node:module'
import { fileURLToPath, pathToFileURL } from 'node:url'

const root = new URL('../../', import.meta.url)
const find = createRequire(new URL('tools/optimize/package.json', root)).resolve
const load = name => import(pathToFileURL(find(name)))
const { NodeIO } = await load('@gltf-transform/core')
const { ALL_EXTENSIONS, KHRDracoMeshCompression } = await load('@gltf-transform/extensions')
const { default: draco } = await load('draco3dgltf')

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'draco3d.decoder': await draco.createDecoderModule() })
for (const model of ['watch', 'lighter', 'camera', 'jewel_box', 'dagger', 'perfume', 'chalice', 'ring', 'mask']) {
  const scan = await io.read(fileURLToPath(new URL(`assets/models/${model}.glb`, root)))
  for (const extension of scan.getRoot().listExtensionsUsed()) {
    if (extension.extensionName === KHRDracoMeshCompression.EXTENSION_NAME) extension.dispose()
  }
  await io.write(`${process.argv[2]}/${model}.glb`, scan)
}
