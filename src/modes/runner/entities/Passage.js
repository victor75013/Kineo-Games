import * as THREE from '../../../core/three.js';
import { galleryRadius, rampY, LEVEL, MOUTH } from '../logic/Passage.js';

const underwaterGallery = {
  walls: [0x12313e,0x134252,0x145964,0x1e7378,0x238b8e,0x359d9d,0x53c7bd],
  deck: [0x426073,0x48677a,0x334f63],
  trim: [0x265969,0x408e91,0x143745],
  glow: 0x6efadf,
  marker: 0xabeedc,
  scenery: [0x399a82,0x73cdb5],
  rib: 'vec3(.07,.22,.28)',
  accent: 'vec3(.30,.86,.78)',
  light: 'vec3(.38,.80,.80)',
  veil: 0x74e3d6
};

const surfaceGallery = {
  walls: [0x342b24,0x493a2d,0x60503c,0x7d6950,0x8e785b,0xa18b69,0xb6a07c],
  deck: [0x665344,0x73604b,0x514135],
  trim: [0x725335,0xb77b44,0x40382e],
  glow: 0xffc875,
  marker: 0xeac88b,
  scenery: [0x5c6640,0x989956],
  rib: 'vec3(.25,.17,.10)',
  accent: 'vec3(.98,.70,.38)',
  light: 'vec3(.99,.81,.55)',
  veil: 0xffe6a3
};

// Section of a glazed gallery. The ribs, inlays and slabs share the same
// profile as the camera. All static bands are baked into one vertex buffer.
const cloudyGallery = {
  ...surfaceGallery,
  walls: [0x303b40,0x405056,0x506168,0x60727a,0x72838a,0x85949a,0x98a5aa],
  deck: [0x455158,0x53626a,0x344148],
  trim: [0x46534f,0x65746c,0x333e42],
  glow: 0xb9d3dc,
  marker: 0xc3d0d1,
  rib: 'vec3(.16,.22,.26)',
  accent: 'vec3(.64,.77,.82)',
  light: 'vec3(.61,.71,.75)',
  veil: 0xb1c4cb
};

const surfaceGalleries = {
  normal: surfaceGallery,
  overcast: cloudyGallery,
  rain: {
    ...cloudyGallery,
    deck: [0x2f414c,0x3e5360,0x26343e],
    light: 'vec3(.44,.55,.63)',
    veil: 0x829ba9
  },
  night: {
    ...cloudyGallery,
    walls: [0x141d2e,0x1e2b42,0x29354e,0x334363,0x405379,0x4b608a,0x5e759e],
    deck: [0x2d3747,0x374458,0x202c3b],
    glow: 0xf6bf79,
    accent: 'vec3(.94,.59,.28)',
    light: 'vec3(.26,.39,.61)',
    veil: 0x4d6897
  },
  snow: {
    ...cloudyGallery,
    walls: [0x40596b,0x597789,0x6f91a4,0x89aabd,0xa0bfce,0xb7d2df,0xd4e7ef],
    trim: [0xa7c3d2,0xe2f3fb,0x708e9f],
    glow: 0xe9f9ff,
    marker: 0xeaf5fa,
    scenery: [0xb2deef,0xe9f9ff],
    light: 'vec3(.76,.88,.96)',
    veil: 0xd5e9f4
  }
};

function gallery(entering, weather) {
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
  const palette = entering ? underwaterGallery : surfaceGalleries[weather];
  const shade=k=>palette.walls[Math.floor(Math.min(k,24-k)/2)];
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
      strip(0,.66,palette.deck[Number(s%2===0)],palette.deck[2]);
      strip(.66,.69,palette.glow);
      strip(.69,.86,palette.trim[0],palette.trim[1]);
      strip(.86,.9,palette.marker);
      strip(.9,1,palette.trim[2]);
      const a=side<0 ? Math.PI-.33 : .33;
      quad(point(s,a,.022),point(s+1,a,.022),point(s+1,a+.018,.022),point(s,a+.018,.022),palette.glow);
      if (s >= 0 && s%3===1) {
        // Fronds grow from the seabed. Vines hang from the stone vault.
        const base = entering ? .11 : 1.17;
        const direction = entering ? 1 : -1;
        const leaf = (d, angle) => point(s+d, side<0 ? Math.PI-angle : angle, .055);
        if (weather === 'night') {
          quad(leaf(.31,.44),leaf(.63,.44),leaf(.63,.69),leaf(.31,.69),palette.trim[2]);
          quad(leaf(.36,.48),leaf(.58,.48),leaf(.58,.65),leaf(.36,.65),palette.glow,0xffe6af);
        } else {
          for (const [offset, height] of [[.18,.24],[.43,.36],[.66,.19]]) {
            const tip = leaf(offset+.08,base+direction*height);
            quad(leaf(offset,base),leaf(offset+.13,base),
              weather === 'snow' ? tip : leaf(offset+.20,base+direction*height*.56),
              tip,...palette.scenery);
          }
        }
      }
    }
    // Bronze-edged sleepers, inlaid with directional ivory chevrons.
    for(const side of [-1,1]) {
      const mark=(d,f)=>deck(d,side*f,.005);
      quad(mark(s,0),mark(s,.9),mark(s+.036,.9),mark(s+.036,0),palette.trim[2]);
      if(s%3===1) quad(mark(s+.12,.38),mark(s+.5,0),mark(s+.62,0),mark(s+.24,.38),palette.marker);
    }
  }
  const geometry=new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
  geometry.setAttribute('wall',new THREE.Float32BufferAttribute(wall,1));
  geometry.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));
  const surface = new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.DoubleSide,fog:false});
  surface.extensions = { derivatives:true };
  surface.customProgramCacheKey=()=>`gallery-${weather}`;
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
        vec3 accent = ${palette.accent};
        diffuseColor.rgb = mix(diffuseColor.rgb,${palette.rib},shell*rib*.8*nearLens);
        diffuseColor.rgb = mix(diffuseColor.rgb,accent,shell*inlay*nearLens*.77);
        ${entering ? `
        float wave = sin(4.*localPos.x+localPos.z+sin(localPos.y*3.+travel*.21));
        float ray = sin(localPos.z*2.7 + localPos.y*4. + wave + travel*.32);
        float glimmer = smoothstep(.83,1.,ray)*smoothstep(-.4,.95,wave);
        diffuseColor.rgb += vec3(.065,.19,.16)*glimmer;
        ` : ''}
        ${weather === 'rain' ? `
        float streak = 1.-smoothstep(.06,.18,abs(sin(localPos.z*5.+localPos.y*.38)));
        float wet = .5+.5*sin(localPos.y*3.+localPos.z*2.);
        diffuseColor.rgb += vec3(.12,.17,.22)*streak*wet;
        ` : ''}
        float shade = .86+.12*cos(localPos.z*2.094+1.);
        diffuseColor.rgb *= shade;
        // Soft reflected light from the opening, including on the deck.
        float mist = smoothstep(4.,17.,-localPos.z-travel);
        float spill = smoothstep(9.,20.,-localPos.z);
        vec3 daylight = ${palette.light};
        diffuseColor.rgb = mix(diffuseColor.rgb,daylight,.38*mist+.24*spill);
      `);
  };
  group.add(new THREE.Mesh(geometry,surface));
  const veil=new THREE.Mesh(new THREE.PlaneGeometry(7,8),new THREE.MeshBasicMaterial({
    color:palette.veil,transparent:true,depthWrite:false,fog:false
  }));
  veil.material.customProgramCacheKey=()=>`gallery-veil-${weather}`;
  veil.material.onBeforeCompile=shader=>{
    shader.vertexShader='varying vec2 aperture;\n'+shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\naperture=uv;');
    shader.fragmentShader='varying vec2 aperture;\n'+shader.fragmentShader.replace(
      '#include <color_fragment>', `
        #include <color_fragment>
        float centre = 1.-smoothstep(.02,.31,length(aperture-vec2(.5,.46)));
        diffuseColor.rgb = mix(${palette.rib},diffuseColor.rgb,centre);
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
  const ramps = new Map();
  function getRamp(key) {
    if (!ramps.has(key)) {
      const ramp = gallery(key === 'underwater', key);
      scene.add(ramp.group);
      ramp.group.visible = false;
      ramps.set(key, ramp);
    }
    return ramps.get(key);
  }
  const surfaceKey = weather => Object.hasOwn(surfaceGalleries, weather) ? weather : 'normal';
  const entrance = getRamp('underwater').group;
  let active;
  return {
    entrance,
    prepareExit(weather) {
      getRamp(surfaceKey(weather));
    },
    show({s,x,entering,weather}) {
      const key = entering ? 'underwater' : surfaceKey(weather);
      const ramp = getRamp(key);
      if (active && active !== ramp) active.group.visible = false;
      active = ramp;
      const {group,veil,travel} = ramp;
      travel.value=s;
      group.visible=true;
      group.position.set(x,0,s);
      veil.material.opacity=1-THREE.MathUtils.clamp((s-LEVEL)/(MOUTH+1-LEVEL),0,1);
      veil.visible=veil.material.opacity>0;
    },
    hide() {
      if (active) active.group.visible = false;
    }
  };
}
