import { batch, stoneDetails } from './ArchGeometry.js';
import * as THREE from '../../../core/three.js';

// Static colour washes, branching fans and grass share a single draw per reef.
export function createReefMaterial(time) {
  const material = new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide});
  material.onBeforeCompile = shader => {
    shader.uniforms.tide=time;
    shader.vertexShader='attribute float sway; uniform float tide; varying vec3 sea;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', `
        #include <begin_vertex>
        transformed.x += sway * sin(tide*1.6+position.z*1.2+position.y);
        sea=transformed;
      `);
    shader.fragmentShader='varying vec3 sea; uniform float tide;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>', `
        #include <color_fragment>
        float depth = smoothstep(7.,23.,abs(sea.x));
        float sun = sin(sea.z*1.6+sea.y*.9+sin(sea.x*2.+tide*.6));
        diffuseColor.rgb *= .93+.12*sun;
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.11,.55,.62),depth*.84);
      `);
  };
  return material;
}

export function reef(section,radius,length,material) {
  let seed=487+section*197;
  const rand=()=> (seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296;
  const pos=[],rgb=[],sway=[];
  function vertex(p,color) {
    pos.push(p[0],p[1],p[2]);
    rgb.push((color>>16)/255,((color>>8)&255)/255,(color&255)/255);
    sway.push(p[3] || 0);
  }
  function quad(a,b,c,d,base,tip) {
    vertex(a,base); vertex(b,base); vertex(c,tip);
    vertex(a,base); vertex(c,tip); vertex(d,tip);
  }
  function rock(x,y,z,r,h) {
    let prev;
    const steps=[1,.91,.72,.48,.015];
    const heights=[0,.58,.86,.98,1];
    const colors=[0x102e45,0x18465a,0x28616a,0x428e83,0x87b983];
    const angle=rand()*6;
    for(let k=0;k<5;k++) {
      const row=[];
      for(let j=0;j<8;j++) {
        const a=angle+j*Math.PI/4, width=steps[k]*r*(.84+rand()*.22);
        row.push([x+width*Math.cos(a)+r*.05*k,y+h*(heights[k]+rand()*.067),z+width*.73*Math.sin(a)]);
      }
      if(prev) for(let j=0;j<8;j++) {
        const n=(j+1)%8;
        quad(prev[j],prev[n],row[n],row[j],colors[k-1],colors[k-(j%3===0?1:0)]);
      }
      prev=row;
    }
  }
  function kelp(x,y,z,h) {
    const lean=rand()*1.25-.625;
    const tint=[0xaac849,0x50c49a,0x65b653,0x63d7bc][Math.floor(rand()*4)];
    let prev;
    for(let i=0;i<=7;i++) {
      const t=i/7, width=h*.058*(.08+Math.sin(t*Math.PI));
      const u=x+h*(lean*t*.53+.094*Math.sin(t*5));
      const row=[-1,0,1].map(s=>[u+width*s,y+t*h,z+.24*t+(s?0:width*.8),t*t*.21]);
      if(prev) for(let k=0;k<2;k++) {
        const color=j=>j<2?0x0d474c:j<5?(k?0x177c69:0x329e70):k?0x278e78:tint;
        quad(prev[k],prev[k+1],row[k+1],row[k],color(i-1),color(i));
      }
      prev=row;
    }
  }
  function coral(x,y,z,h) {
    const tint=rand()<.5?0xff8460:0xef7091;
    function fork(x,y,a,len,w,level) {
      const u=x+len*Math.sin(a),v=y+len*Math.cos(a);
      const shade=level===2?0x953e54:tint;
      quad([x-w,y,z],[x+w,y,z],[u+w*.64,v,z],[u-w*.64,v,z],shade,level?tint:0xffcca0);
      if(level) for(const side of [-1,1]) fork(u,v,a*.61+side*(.29+rand()*.65),len*.74,w*.66,level-1);
    }
    for(let i=-1;i<=1;i++) fork(x,y,i*.95,h*.48,h*.084,2);
  }
  for(const side of [-1,1]) {
    for(let i=0;i<8;i++) {
      const x=side*(16+rand()*9), z=(rand()-.5)*length;
      rock(x,-3.6,z,2.1+rand()*3.2,4.2+rand()*6);
    }
    for(let i=0;i<7;i++) {
      const x=side*(radius+1.55+rand()*.85),z=length*((i+.5)/7-.5);
      const y=-1.24+rand()*1.57;
      rock(x,-3.25,z,1.52,y+3.25);
      coral(x,y-.15,z,.76+rand()*.89);
      for(let j=0;j<6;j++) kelp(x+side*(rand()-.45),y-.26,z+rand()-.5,.62+rand()*(i%3===0?2.36:1.04));
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.setAttribute('sway',new THREE.Float32BufferAttribute(sway,1));
  return new THREE.Mesh(geo,material);
}

// Reuse the surface rampart's weathered blocks for broken offshore arcades.
export function sunkenArch(random,texture) {
  const stones=batch();
  const {brick,block,cluster}=stoneDetails(stones,stones,random,[0x417574,0x597c70,0x648677,0x508781]);
  for(const side of [-1,1]) {
    const x=side*2.35;
    for(let i=0;i<5;i++) brick(x-.64,x+.64,i*.92,i*.92+.91,.65,.68+i*.07);
    brick(x-.82,x+.82,4.59,5.02,.76);
    cluster(x,5.1,.77,.53,.74);
  }
  for(let i=0;i<11;i++) {
    const a=i*Math.PI/11,b=a+.282;
    const at=(angle,r)=>[Math.cos(angle)*r,5+Math.sin(angle)*r];
    block([at(a,1.81),at(a,2.88),at(b,2.88),at(b,1.81)],.61);
    if(i%3===0) cluster(...at(b,2.9),.67,.67,.91);
  }
  return stones.mesh(texture);
}

export function bubbles(time,radius,length) {
  const pos=[];
  for(let i=0;i<48;i++) {
    const sign=i%2 ? 1 : -1;
    pos.push(sign*(radius+1.6+.47*Math.sin(i*7)),i*.74,Math.sin(i*6.2)*length*.41);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  const mat=new THREE.ShaderMaterial({
    uniforms:{tide:time},transparent:true,depthWrite:false,
    vertexShader:`uniform float tide; varying float alpha;
      void main(){
        vec3 p=position;
        p.y=mod(p.y+tide*(.54+.15*sin(p.z)),7.)-.3;
        p.x+=.18*sin(p.y*2.+p.z);
        vec4 eye=modelViewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*eye;
        gl_PointSize=clamp((56.+22.*cos(position.y))/max(1.,-eye.z),1.,12.);
        alpha=smoothstep(0.,1.,p.y)*smoothstep(0.,1.,6.7-p.y)*(1.-smoothstep(10.,28.,-eye.z));
      }`,
    fragmentShader:`varying float alpha;
      void main(){
        vec2 uv=gl_PointCoord-.5;
        float rim=1.-smoothstep(.02,.12,abs(length(uv)-.37));
        float gleam=1.-smoothstep(.025,.16,length(uv+vec2(.18,.24)));
        gl_FragColor=vec4(.8,1.,1.,alpha*(.42*rim+.58*gleam));
      }`
  });
  return new THREE.Points(geo,mat);
}
