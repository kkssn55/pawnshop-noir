import * as T from 'three'
import { reflectionMap } from '../src/scene/craft.js'
import { loadModel } from '../src/scene/models.js'
import { token } from '../src/scene/props.js'
import { assayKit } from '../src/scene/goldsmith.js'
import { Loot } from '../src/scene/loot.js'
import { GOODS } from '../src/game/balance.js'

window.renderStock=async()=>{
  const tile=192
  const r=new T.WebGLRenderer({antialias:true,alpha:true})
  r.setSize(tile*4,tile*2)
  r.autoClear=false
  r.setClearColor(0,0)
  r.clear()
  const scene=new T.Scene()
  scene.environment=reflectionMap()
  scene.environmentIntensity=1.13
  scene.add(new T.HemisphereLight(0xfff0dc,0xffdbc4,.894))
  const lights=[[0xffe1b1,2.464,-3,7,3],[0xe5f6ff,2.746,4,1,3],[0xffe9cb,2.79,1,4,-5]]
  for(const [color,intensity,x,y,z] of lights){
    const key=new T.DirectionalLight(color,intensity)
    key.position.set(x,y,z)
    scene.add(key)
  }
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,20)
  camera.position.z=5
  const box=new T.Box3()
  const [scale,rug,loupe,contract,...templates]=await Promise.all(['scale','hd_rug','hd_loupe_tools','hd_contract_set',...GOODS].map(loadModel))
  const {bar,stamp}=assayKit(scale,contract)
  const rig={cargo:new T.Group(),dish:new T.Group()}
  const goods=Object.fromEntries(GOODS.map((id,i)=>[id,templates[i]]))
  const loot=new Loot(rig,goods,bar,{rug},[])
  const purse=new T.Group()
  const coin=token(loupe)
  for(let i=0;i<9;i++){
    const c=coin.clone()
    c.position.set(i<6?-.079:.107,i<6?.018*i:.018*(i-6),i<6?0:.13)
    if(i===8)c.rotation.x=1.05
    c.rotation.y=i*.361
    purse.add(c)
  }

  const draw=(i,prop,rotation,span)=>{
    const root=new T.Group()
    const pivot=new T.Group()
    root.add(pivot)
    pivot.add(prop)
    pivot.rotation.set(...rotation)
    scene.add(root)
    box.setFromObject(pivot,true)
    const length=span||Math.max(...box.getSize(new T.Vector3()).toArray())
    const center=span?new T.Vector3(.018,.049,.07):box.getCenter(new T.Vector3())
    pivot.position.copy(center).multiplyScalar(-1)
    root.scale.setScalar(1.796/length)
    r.setViewport(i%4*tile,(1-Math.floor(i/4))*tile,tile,tile)
    r.render(scene,camera)
    root.removeFromParent()
  }
  draw(0,loot.items.fake_gem,[.377,.32,-.157])
  draw(1,loot.items.broken_watch,[.21,.52,-.48])
  draw(2,loot.items.scrap_iron,[.501,.88,.072])
  draw(3,bar,[.614,-.621,-.101])
  draw(4,loot.cover,[.693,-.642,.17])
  draw(5,purse,[.52,.06,-.021],.511)
  draw(6,stamp,[.419,-.27,-.34])
  draw(7,rig.cargo.children[0],[.418,.147,-.094])
  return r.domElement.toDataURL('image/png')
}
