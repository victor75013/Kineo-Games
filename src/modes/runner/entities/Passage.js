import * as THREE from '../../../core/three.js';
import { galleryRadius, rampY, LEVEL, MOUTH } from '../logic/Passage.js';

// Section of a glazed gallery. The ribs, inlays and slabs share the same
// profile as the camera. All static bands are baked into one vertex buffer.
function gallery(entering) {
  const group = new THREE.Group();
  const positions=[], colors=[], wall=[];
  let shell=0;
  function point(s,angle,inset=0) {
    const radius=galleryRadius(s)-inset;
    return [Math.cos(angle)*radius,rampY(s,entering)+Math.sin(angle)*(radius+1.26),-s];
  }
  function quad(a,b,c,d,first,last=first) {
    for(const [v,color] of [[a,first],[b,first],[c,last],[a,first],[c,last],[d,last]]) {
      positions.push(...v);
      wall.push(shell);
      colors.push((color>>16)/255,((color>>8)&255)/255,(color&255)/255);
    }
  }
  const sea=0x6efadf, honey=0xffc875;
  const glow=entering ? sea : honey;
  const tones=[0x12313e,0x134252,0x145964,0x1e7378,0x238b8e,0x359d9d,0x53c7bd];
  const shade=k=>tones[Math.floor(Math.min(k,24-k)/2)];
  for(let s=-6;s<MOUTH;s++) {
    shell=1;
    for(let i=0;i<24;i++) {
      const a=i*Math.PI/24,b=(i+1)*Math.PI/24;
      quad(point(s,a),point(s+1,a),point(s+1,b),point(s,b),shade(i),shade(i+1));
    }
    shell=0;
    // Markings must lie on the exact chord of each deck panel.
    const deck=(d,f,lift=0)=>{
      const t=d-s;
      const y=rampY(s,entering)*(1-t)+rampY(s+1,entering)*t;
      return [(galleryRadius(s)*(1-t)+galleryRadius(s+1)*t)*f,y+.014+lift,-d];
    };
    for(const side of [-1,1]) {
      const strip=(a,b,color,far=color)=>quad(deck(s,a*side),deck(s+1,a*side),deck(s+1,b*side),deck(s,b*side),color,far);
      strip(0,.66,s%2 ? 0x426073 : 0x48677a,0x334f63);
      strip(.66,.69,glow);
      strip(.69,.86,0x725335,0xb77b44);
      strip(.86,.9,honey);
      strip(.9,1,0x143745);
      const a=side<0 ? Math.PI-.33 : .33;
      quad(point(s,a,.022),point(s+1,a,.022),point(s+1,a+.018,.022),point(s,a+.018,.022),sea);
    }
    // Bronze-edged sleepers, inlaid with directional ivory chevrons.
    for(const side of [-1,1]) {
      const mark=(d,f)=>deck(d,side*f,.005);
      quad(mark(s,0),mark(s,.9),mark(s+.036,.9),mark(s+.036,0),0x1d343f);
      if(s%3===1) quad(mark(s+.12,.38),mark(s+.5,0),mark(s+.62,0),mark(s+.24,.38),0xeac88b);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('wall',new THREE.Float32BufferAttribute(wall,1));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const surface = new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false});
  surface.extensions = { derivatives:true };
  surface.customProgramCacheKey=()=>entering ? "gallery-in" : "gallery-out";
  const travel = {value:0};
  surface.onBeforeCompile = shader => {
    shader.uniforms.travel=travel;
    shader.vertexShader='attribute float wall; varying float shell; varying vec3 localPos;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\nlocalPos=position; shell=wall;');
    shader.fragmentShader='varying float shell; varying vec3 localPos; uniform float travel;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>', `
        #include <color_fragment>
        // Continuous, softly lit ribs avoid sub-pixel flashes at grazing angles.
        float edge = abs(mod(localPos.z+2.,4.)-2.);
        float aa = max(.018,fwidth(localPos.z));
        float nearLens = smoothstep(-3.9,-1.45,-localPos.z-travel);
        float rib = 1.-smoothstep(.15,.23+aa,edge);
        float inlay = 1.-smoothstep(.024,.068+aa,edge);
        vec3 accent = ${entering ? 'vec3(.30,.86,.78)' : 'vec3(.98,.70,.38)'};
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.07,.22,.28),shell*rib*.8*nearLens);
        diffuseColor.rgb = mix(diffuseColor.rgb,accent,shell*inlay*nearLens*.77);
        float wave = sin(4.*localPos.x+localPos.z+sin(localPos.y*3.+travel*.21));
        float ray = sin(localPos.z*2.7 + localPos.y*4. + wave + travel*.32);
        float glimmer = smoothstep(.83,1.,ray)*smoothstep(-.4,.95,wave);
        float shade = .86+.12*cos(localPos.z*2.094+1.);
        diffuseColor.rgb *= shade;
        diffuseColor.rgb += vec3(.065,.19,.16)*glimmer;
        // Soft reflected light from the opening, including on the deck.
        float mist = smoothstep(4.,17.,-localPos.z-travel);
        float spill = smoothstep(9.,20.,-localPos.z);
        vec3 daylight = ${entering ? 'vec3(.38,.80,.80)' : 'vec3(.99,.81,.55)'};
        diffuseColor.rgb = mix(diffuseColor.rgb,daylight,.38*mist+.24*spill);
      `);
  };
  group.add(new THREE.Mesh(geometry,surface));
  const veil=new THREE.Mesh(new THREE.PlaneGeometry(7,8),new THREE.MeshBasicMaterial({
    color:entering?0x74e3d6:0xffe6a3,transparent:true,depthWrite:false,fog:false
  }));
  veil.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 aperture;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\naperture=uv;');
    shader.fragmentShader='varying vec2 aperture;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>', `
        #include <color_fragment>
        float centre = 1.-smoothstep(.02,.31,length(aperture-vec2(.5,.46)));
        diffuseColor.rgb = mix(vec3(.12,.43,.48),diffuseColor.rgb,centre);
        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(.98,.99,.94),.36*centre*centre);
        // Clear the centre before the edges, without exposing the hidden scene.
        float reveal = 1.-opacity;
        diffuseColor.a = 1.-smoothstep(0.,1.,reveal + (centre-.5)*reveal*opacity*1.6);
      `);
  };
  veil.position.set(0,2,-MOUTH-.01);
  veil.renderOrder=10;
  group.add(veil);
  return {group,veil,travel};
}

export function createPassage(scene) {
  const ramps=[gallery(false),gallery(true)];
  for(const {group} of ramps) {
    scene.add(group);
    group.visible=false;
  }
  return {
    show({s,x,entering}) {
      const {group,veil,travel}=ramps[Number(entering)];
      travel.value=s;
      group.visible=true;
      group.position.set(x,0,s);
      veil.material.opacity=1-THREE.MathUtils.clamp((s-LEVEL)/(MOUTH+1-LEVEL),0,1);
      veil.visible=veil.material.opacity>0;
    },
    hide() { for(const {group} of ramps) group.visible=false; }
  };
}
