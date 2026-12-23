// Get the WebKit that belongs to the installed version of Playwright out of its
// official container image. This is for a Linux computer whose network does not
// allow the servers that "npx playwright install webkit" loads from.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, renameSync, rmSync } from 'node:fs'
import { basename, dirname, join } from 'node:path'
import { webkit } from 'playwright'

const registry = 'https://mcr.microsoft.com/v2/playwright/'
const { version } = JSON.parse(readFileSync(new URL('../node_modules/playwright/package.json', import.meta.url), 'utf8'))
const release = readFileSync('/etc/os-release', 'utf8').match(/^VERSION_CODENAME=(\w+)/m)[1]
const processor = { x64: 'amd64', arm64: 'arm64' }[process.arch]
const folder = dirname(webkit.executablePath())
const part = folder + '-part'

// curl knows the proxy and the certificates of this computer. An image names
// everything in it by checksum, so compare that with what arrives.
function load(path) {
  const data = execFileSync('curl', ['-fsSL', '-H', 'Accept: application/vnd.oci.image.index.v1+json, application/vnd.oci.image.manifest.v1+json', registry + path], { maxBuffer: 2 ** 30 })
  const [, checksum] = path.split('sha256:')
  if (checksum) assert.equal(createHash('sha256').update(data).digest('hex'), checksum, 'Damaged download: ' + path)
  return data
}
const read = path => JSON.parse(load(path))

// Playwright leaves this file when it has unpacked everything.
if (existsSync(join(folder, 'INSTALLATION_COMPLETE'))) console.log(folder + ' is already there')
else {
  const { manifests } = read(`manifests/v${version}-${release}`)
  const { digest } = manifests.find(({ platform }) => platform.architecture === processor)
  const { config, layers } = read('manifests/' + digest)
  const steps = read('blobs/' + config.digest).history.filter(step => !step.empty_layer)
  const layer = layers[steps.findIndex(step => step.created_by.includes('install webkit'))]
  console.log(`WebKit for Playwright ${version}, ${Math.round(layer.size / 1e6)} MB`)
  const archive = load('blobs/' + layer.digest)
  // Unpack beside it, so that an interruption never leaves half a browser there.
  for (const unfinished of [part, folder]) rmSync(unfinished, { recursive: true, force: true })
  mkdirSync(part, { recursive: true })
  execFileSync('tar', ['-xz', '-C', part, '--strip-components=2', 'ms-playwright/' + basename(folder)], { input: archive })
  renameSync(part, folder)
  console.log(folder + '\nIts system libraries: npx playwright install-deps webkit')
}
