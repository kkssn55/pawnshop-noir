import * as T from 'three'
import { seeded } from '../scene/craft.js'

// Particles are in shop coordinates. Walking through the door passes
// through the rain volume, then through dust caught by the desk lamp.
export function atmosphere(scene) {
  const random=seeded(907)
  const count=1152
  const src=new Float32Array(count*3)
  for (let i=0;i<count;i++) {
    const j=i*3
    src[j]=random()
    src[j+1]=random()
    src[j+2]=random()
  }
  const u={ clock:{value:0}, density:{value:1} }
  const add=(rain,n) => {
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.BufferAttribute(src.subarray(0,n*3),3))
    const m=new T.ShaderMaterial({
      uniforms:u, defines:{ OUTSIDE:rain?1:0 },
      transparent:true, depthTest:true, depthWrite:false, blending:T.AdditiveBlending,
      vertexShader:`
        uniform float clock, density;
        varying float illumination;
        void main(){
          vec3 p=position;
          #if OUTSIDE == 1
            p.y=fract(p.y-clock*(.57+.21*position.x)) * 6.-1.32;
            p.x=(p.x-.4)*9.+.08*p.y;
            p.z=-3.99-p.z*5.77;
            illumination=.071*(.24+.76*position.z)+.068*position.x;
          #else
            p.x=(p.x-.5)*3.7+sin(p.y*56.+clock*.36)*.096;
            p.z=(p.z-.69)*3.3;
            p.y=fract(p.y+clock*.017+sin(clock*.42+p.z*1.86)*.021)*2.18;
            float d=length(p-vec3(.8,.51,.162));
            illumination=(.039+.27*exp(-1.4*d*d))*(.55+.45*cos(position.x*87.+clock));
          #endif
          vec4 mv=modelViewMatrix*vec4(p,1.);
          gl_Position=projectionMatrix*mv;
          illumination*=smoothstep(.22,1.,-mv.z);
          #if OUTSIDE == 1
            gl_PointSize=clamp(32./(-mv.z),2.,26.)*density;
          #else
            gl_PointSize=clamp(5./(-mv.z),1.,6.)*density;
          #endif
        }`,
      fragmentShader:`
        varying float illumination;
        void main(){
          vec2 q=gl_PointCoord-.5;
          #if OUTSIDE == 1
            float beam=abs(q.x+.077*q.y);
            float a=(1.-smoothstep(.0,.069,beam))*(1.-smoothstep(.035,.51,abs(q.y)));
            gl_FragColor=vec4(.51,.812,.94,a*illumination);
          #else
            gl_FragColor=vec4(1.,.852,.613,illumination*(1.-smoothstep(.03,.51,length(q))));
          #endif
        }`
    })
    const mist=new T.Points(g,m)
    mist.frustumCulled=false
    mist.renderOrder=8
    scene.add(mist)
    return mist
  }
  const streaks=add(true,count)
  add(false,327)
  return (t,density,exterior) => {
    streaks.visible=exterior>.001
    u.clock.value=t
    u.density.value=density
  }
}
