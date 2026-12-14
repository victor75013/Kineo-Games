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
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.11,.55,.62),depth*.68);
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
    const count=r<.75?5:8;
    for(const k of r<.75?[0,2,4]:[0,1,2,3,4]) {
      const row=[];
      for(let j=0;j<count;j++) {
        const a=angle+j*Math.PI*2/count, width=steps[k]*r*(.84+rand()*.22);
        row.push([x+width*Math.cos(a)+r*.05*k,y+h*(heights[k]+rand()*.067),z+width*.73*Math.sin(a)]);
      }
      if(prev) for(let j=0;j<count;j++) {
        const n=(j+1)%count;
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
  function coral(cx,y,z,h) {
    // Turn the fans towards the side windows, including at grazing angles.
    const angle=.45+rand()*.95;
    const point=(x,y)=>[cx+x*Math.cos(angle),y,z+x*Math.sin(angle)*Math.sign(cx)];
    const tint=rand()<.5?0xff8460:0xef7091;
    function fork(x,y,a,len,w,level) {
      const u=x+len*Math.sin(a),v=y+len*Math.cos(a);
      const shade=level===2?0x953e54:tint;
      quad(point(x-w,y),point(x+w,y),point(u+w*.64,v),point(u-w*.64,v),shade,level?tint:0xffcca0);
      if(level) for(const side of [-1,1]) fork(u,v,a*.61+side*(.29+rand()*.65),len*.74,w*.66,level-1);
    }
    for(let i=-1;i<=1;i++) fork(0,y,i*.95,h*.48,h*.084,2);
  }
  // Hollow tube sponges, with a bright lip and a recessed opening.
  function sponge(x,y,z,h,tint) {
    const lean=(rand()-.5)*.54;
    const ring=(t,r)=>Array.from({length:7},(_,i)=>{
      const a=i*Math.PI*2/7;
      return [x+h*(lean*t+r*Math.cos(a)),y+h*t,z+h*r*Math.sin(a)];
    });
    let bottom=ring(0,.14);
    for(const [t,r,base,top] of [[.93,.23,0x623960,tint],[1,.17,tint,0xffcb99],[.65,.1,0x994969,0x392745]]) {
      const row=ring(t,r);
      for(let i=0;i<7;i++) {
        const j=(i+1)%7;
        quad(bottom[i],bottom[j],row[j],row[i],base,top);
      }
      bottom=row;
    }
  }

  for(const side of [-1,1]) {
    for(let i=0;i<8;i++) {
      const x=side*(radius+26+rand()*5), z=(rand()-.5)*length;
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
  // Low garden islands below the swimming routes, with open sand between them.
  for(const side of [-1,1]) {
    for(let i=0;i<10;i++) {
      const x=side*(radius+4+rand()*16), z=(rand()-.5)*(length-3);
      const h=.38+rand()*1.14;
      rock(x,-3.32,z,h*1.22,h+.32);
      for(let j=0;j<4;j++) {
        const a=rand()*6.28, r=.14+rand()*.36;
        rock(x+h*Math.cos(a),-3.18,z+h*Math.sin(a),r*1.4,r+.19);
      }
      if(i%3===0) {
        const tint=rand()<.5?0xef9052:0xc579a9;
        for(let j=0;j<5;j++) sponge(x+(rand()-.5)*h*.65,h-3.12,z+(rand()-.5)*h*.6,.38+rand()*.62,tint);
      } else if(i%3===1) coral(x,h-3.1,z,.7+rand()*.84);
      for(let j=0;j<6;j++) {
        const offset=(rand()-.5)*1.6;
        kelp(x-side*h*.85+offset*.44,-3.14,z+offset,.64+rand()*1.62);
      }
    }
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  geo.setAttribute('sway',new THREE.Float32BufferAttribute(sway,1));
  return new THREE.Mesh(geo,material);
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

// Periodic dunes keep the normals and colours aligned as the tunnel recycles.
export function sandBed(length) {
  const columns=96, rows=32;
  const bed=new THREE.PlaneGeometry(76,length,columns,rows);
  bed.rotateX(-Math.PI/2);
  const position=bed.attributes.position, colors=[];
  const deep=new THREE.Color(0x34656c), sand=new THREE.Color(0xb7bd8c);
  for(let i=0;i<position.count;i++) {
    const x=position.getX(i), z=position.getZ(i)*Math.PI*2/length;
    const dune=Math.sin(z+.73*x)+.44*Math.cos(z*2-.55*x);
    const ripple=Math.sin(9*z+2.6*x+1.6*dune);
    position.setY(i,-3.05+.096*dune+.026*ripple);
    const light=(.65+.14*dune+.08*ripple)*(1-THREE.MathUtils.smoothstep(Math.abs(x),10,31));
    const c=deep.clone().lerp(sand,light);
    colors.push(c.r,c.g,c.b);
  }
  bed.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  bed.computeVertexNormals();
  for(let i=0;i<=columns;i++) {
    const n=bed.attributes.normal, end=i+rows*(columns+1);
    const v=new THREE.Vector3().fromBufferAttribute(n,i).add(new THREE.Vector3().fromBufferAttribute(n,end)).normalize();
    n.setXYZ(i,v.x,v.y,v.z);
    n.setXYZ(end,v.x,v.y,v.z);
  }
  return bed;
}
