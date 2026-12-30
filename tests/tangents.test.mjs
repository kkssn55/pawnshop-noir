import { test } from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { repairTangents } from '../src/scene/tripo.js'
import { sharedPortraitLayout, portraitUV } from '../src/live/scan-uv.js'

const attr=(a,n=4)=>new T.BufferAttribute(new Float32Array(a),n)
const axes=m=>[...m.normalScale.toArray(),...m.clearcoatNormalScale.toArray()]

test('an invalid tangent switches to the same axes as a GLB without that channel',async()=>{
  // Exercise the loader that also reads a raw replacement file. r180 applies
  // the derivative sign even without a normal texture, so this tiny fixture
  // needs no DOM, driver or network request.
  const load=async(tangent)=>{
    const mesh=new T.Mesh(new T.BufferGeometry(),new T.MeshPhysicalMaterial())
    const gltf=await new GLTFLoader().parseAsync({asset:{version:'2.0'},scenes:[{}]},'')
    mesh.material.normalScale.set(.75,.91)
    mesh.material.clearcoatNormalScale.set(.4,.79)
    mesh.geometry.setAttribute('normal',attr([0,0,1],3))
    if(tangent)mesh.geometry.setAttribute('tangent',tangent)
    gltf.parser.assignFinalMaterial(mesh)
    repairTangents(mesh)
    return mesh
  }
  const derivative=await load(null)
  const good=await load(attr([1,0,0,-1]))
  assert.deepEqual(axes(good.material),[.75,.91,.4,.79])
  assert.deepEqual(axes(derivative.material),[.75,-.91,.4,-.79])
  for(const tangent of [attr([1,0,0],3),attr([1,0,NaN,1])]){
    const sample=await load(tangent)
    assert.equal(sample.geometry.getAttribute('tangent'),undefined)
    assert.deepEqual(axes(sample.material),axes(derivative.material))
    repairTangents(sample)
    assert.deepEqual(axes(sample.material),axes(derivative.material))
  }
})

test('shared material stays correct for both authored and derived tangent spaces',()=>{
  const original=new T.MeshPhysicalMaterial({normalMap:new T.Texture()})
  const broken=new T.BufferGeometry().setAttribute('tangent',attr([1,0,0],3))
  const good=new T.BufferGeometry().setAttribute('tangent',attr([1,0,0,1]))
  const scene=new T.Scene()
  const a=new T.Mesh(broken,original),b=new T.Mesh(broken,[original,original])
  const c=new T.Mesh(good,original)
  scene.add(a,b,c)
  repairTangents(scene)
  assert.equal(a.material,b.material[0])
  assert.equal(a.material,b.material[1])
  assert.equal(c.material,original)
  assert.equal(a.material.normalMap,original.normalMap)
  assert.deepEqual(axes(a.material),[1,-1,1,-1])
  assert.deepEqual(axes(original),[1,1,1,1])
  assert.equal(good.getAttribute('tangent').itemSize,4)
})

test('Tripo portrait UVs share an interpolator only for matching, fixed map transforms',()=>{
  const m=new T.MeshStandardMaterial()
  assert.equal(sharedPortraitLayout(m),false)
  m.map=new T.Texture()
  m.normalMap=new T.Texture()
  m.metalnessMap=m.roughnessMap=new T.Texture()
  assert.equal(sharedPortraitLayout(m),true)
  m.normalMap.offset.setX(.1)
  assert.equal(sharedPortraitLayout(m),false)
  m.normalMap.offset.setX(0)
  m.roughnessMap.channel=1
  assert.equal(sharedPortraitLayout(m),false)
  m.roughnessMap.channel=0
  m.metalnessMap=new T.Texture()
  assert.equal(sharedPortraitLayout(m),false)
  m.metalnessMap=m.roughnessMap
  m.normalMap.matrixAutoUpdate=false
  m.normalMap.matrix.identity()
  assert.equal(sharedPortraitLayout(m),true)
  m.normalMap.matrix.scale(.98,.97)
  assert.equal(sharedPortraitLayout(m),false)
})

test('the portrait shader aliases three PBR varyings without changing sample expressions',()=>{
  const {vertexShader,fragmentShader}=T.ShaderLib.standard
  const shader={vertexShader,fragmentShader}
  portraitUV(shader)
  assert.match(shader.vertexShader,/vMapUv = \( mapTransform/)
  for(const name of ['Normal','Roughness','Metalness']){
    assert.ok(!shader.vertexShader.includes('v'+name+'MapUv'))
    assert.ok(shader.fragmentShader.includes('#define v'+name+'MapUv vMapUv'))
  }
  assert.match(shader.fragmentShader,/#include <normal_fragment_maps>/)
  assert.match(shader.fragmentShader,/#include <roughnessmap_fragment>/)
  assert.ok(shader.vertexShader.includes('vClearcoatNormalMapUv'))
  assert.strictEqual(T.ShaderLib.standard.vertexShader,vertexShader)
})
