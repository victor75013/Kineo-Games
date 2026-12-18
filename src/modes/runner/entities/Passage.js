import * as THREE from '../../../core/three.js';
import { beachRampX, galleryRadius, rampY, LEVEL, MOUTH } from '../logic/Passage.js';
import { fishGeometries } from './TunnelWildlife.js';
import { facets } from './SceneryGeometry.js';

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

function coastalFish(group, offset) {
  const species = [0xc5a654,0x599a99,0x467c9b].map(fishGeometries);
  const near = new THREE.MeshBasicMaterial({ vertexColors:true, side:THREE.DoubleSide, color:0xb8dbd5, fog:false });
  const far = new THREE.MeshBasicMaterial({ vertexColors:true, side:THREE.DoubleSide, color:0x5ba3ad, fog:false });
  const fish = Array.from({ length: 21 }, (_, index) => {
    const root = new THREE.Group();
    const model = species[Math.floor(index / 7)];
    const material = index >= 14 ? far : near;
    const tail = new THREE.Mesh(model.fork, material);
    tail.position.z = .58;
    root.add(new THREE.Mesh(model.fish, material), tail);
    root.scale.setScalar(.37 + (index % 5) * .062);
    group.add(root);
    return { root, tail };
  });
  return distance => {
    fish.forEach(({root,tail},index) => {
      const school = Math.floor(index / 7);
      const member = index % 7;
      const side = school === 1 ? -1 : 1;
      const direction = school === 0 ? -1 : 1;
      const swim = (school * 4.89 + member * .68 + distance * (.46 + school * .055)) % 15;
      const s = 2.1 + (direction > 0 ? swim : 15 - swim);
      const wave = distance * 1.08 + index * 1.57;
      const separation = .68 + school * .84 + (member % 3) * .22;
      root.position.set(offset(s) + side * (galleryRadius(s) + separation + .22 * Math.sin(wave * .49)),
        rampY(s,true) + 1.04 + school * .28 + (member % 3) * .31 + .12 * Math.cos(wave * .55), -s);
      root.rotation.y = (direction > 0 ? 0 : Math.PI) + .16 * Math.sin(wave);
      tail.rotation.y = .55 * Math.sin(wave);
      const entrance = Math.min(1, swim * 1.5, (15 - swim) * 1.5);
      root.scale.setScalar((.37 + member % 5 * .062) * Math.max(.001, entrance));
    });
  };
}

function addCoastalWater(group, vertices, travel, offset) {
  const water = new THREE.BufferGeometry();
  water.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  const material = new THREE.ShaderMaterial({
    side:THREE.DoubleSide,
    uniforms:{travel},
    vertexShader:`
      varying vec3 waterPoint;
      void main() {
        waterPoint = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.);
      }
    `,
    fragmentShader:`
      uniform float travel;
      varying vec3 waterPoint;
      void main() {
        float distanceFromView = length(vec2(waterPoint.x * .58,waterPoint.z + travel));
        float depth = smoothstep(-1.5,8.,waterPoint.y);
        vec3 color = mix(vec3(.027,.16,.23),vec3(.23,.61,.66),depth);
        vec2 drift = waterPoint.xz + vec2(travel*.15,-travel*.24);
        float ripples = sin(drift.x*1.36 + sin(drift.y*.91)) + sin(drift.y*1.47 + sin(drift.x*.83));
        float beams = .5+.5*sin(waterPoint.x*.78+waterPoint.y*.33+waterPoint.z*.23);
        color += vec3(.08,.19,.16)*smoothstep(1.02,1.94,ripples)*(.12+.46*depth);
        color += vec3(.08,.20,.17)*pow(beams,6.)*depth;
        color = mix(color,vec3(.083,.32,.38),smoothstep(5.,23.,distanceFromView)*.53);
        gl_FragColor = vec4(color,1.);
        #include <encodings_fragment>
      }
    `
  });
  group.add(new THREE.Mesh(water,material));

  const stone = new THREE.DodecahedronGeometry(.5);
  const coastRock = facets(add => {
    for (const side of [-1,1]) {
      for (let i=0;i<14;i++) {
        const s=1.6+i*1.22;
        const x=offset(s)+side*(galleryRadius(s)+1.4+(i%3)*.51);
        const y=rampY(s,true)-.51+(i%5)*.11;
        add(stone,i%2 ? 0x294e55 : 0x34616a,x,y,-s,1.9+(i%3)*.22,1.1+(i%4)*.26,1.87,i*.19,i*.67);
        if (i%2===0) add(stone,0x437a75,x+.13,y+.44,-s+.19,1.24,.51,1.19,.1,i*.15);
      }
    }
  });
  stone.dispose();
  group.add(new THREE.Mesh(coastRock,new THREE.MeshBasicMaterial({vertexColors:true,fog:false})));
}

function coastalPane(vertices, offset) {
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  const normals=[];
  const normal = new THREE.Vector3();
  for(let i=0;i<vertices.length;i+=3) {
    const s=-vertices[i+2];
    normal.set((vertices[i]-offset(s))/galleryRadius(s),
      (vertices[i+1]-rampY(s,true))/(galleryRadius(s)+1.26),0).normalize();
    normals.push(normal.x,normal.y,normal.z);
  }
  geometry.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
  const pane = new THREE.ShaderMaterial({
    transparent:true, side:THREE.DoubleSide, depthWrite:false,
    vertexShader:`
      varying vec3 viewPoint,viewNormal,glassPoint;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position,1.);
        viewPoint = mv.xyz;
        viewNormal = normalMatrix * normal;
        glassPoint = position;
        gl_Position = projectionMatrix * mv;
      }
    `,
    fragmentShader:`
      varying vec3 viewPoint,viewNormal,glassPoint;
      void main() {
        float angle = abs(dot(normalize(viewPoint),normalize(viewNormal)));
        float fresnel = pow(1.-angle,3.8);
        float sheen = pow(.5+.5*sin(glassPoint.y*.84+glassPoint.z*.49),12.);
        vec3 tint = mix(vec3(.23,.52,.57),vec3(.73,.88,.84),.52*fresnel+.13*sheen);
        gl_FragColor = vec4(tint,.065 + fresnel*.32 + sheen*.05);
        #include <encodings_fragment>
      }
    `
  });
  const mesh = new THREE.Mesh(geometry,pane);
  mesh.renderOrder = 2;
  return mesh;
}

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
  const windows=[], water=[];
  let shell=0;
  const coastal = weather === 'beach' || weather === 'beach-underwater';
  const glassTunnel = coastal && entering;
  const offset = s => coastal ? beachRampX(s, entering) : 0;
  function point(s,angle,inset=0) {
    const radius=galleryRadius(s)-inset;
    return [offset(s)+Math.cos(angle)*radius,rampY(s,entering)+Math.sin(angle)*(radius+1.26),-s];
  }
  function quad(a,b,c,d,first,last=first) {
    for(const [v,color] of [[a,first],[b,first],[c,last],[a,first],[c,last],[d,last]]) {
      if (shell === 2) {
        windows.push(...v);
        continue;
      }
      if (shell === 3) {
        water.push(...v);
        continue;
      }
      positions.push(...v);
      wall.push(shell);
      colors.push((color>>16)/255,((color>>8)&255)/255,(color&255)/255);
    }
  }
  const palette = entering ? underwaterGallery : surfaceGalleries[coastal ? 'normal' : weather];
  const shade=k=>palette.walls[Math.floor(Math.min(k,24-k)/2)];
  for(let s=-6;s<MOUTH;s++) {
    shell=1;
    for(let i=0;i<24;i++) {
      const a=i*Math.PI/24,b=(i+1)*Math.PI/24;
      if (glassTunnel && s >= 1 && s < 18 && i > 0 && i < 23) {
        shell=2;
        quad(point(s,a),point(s+1,a),point(s+1,b),point(s,b),0);
        shell=3;
        quad(point(s,a,-5.7),point(s+1,a,-5.7),point(s+1,b,-5.7),point(s,b,-5.7),0);
        shell=1;
        if (s % 2 === 0) {
          quad(point(s,a,.025),point(s+.10,a,.025),point(s+.10,b,.025),point(s,b,.025),
            0x627d85,0x355660);
          quad(point(s+.09,a,.036),point(s+.109,a,.036),point(s+.109,b,.036),point(s+.09,b,.036),
            0xb9c9c4,0x738f92);
        }
        continue;
      }
      quad(point(s,a),point(s+1,a),point(s+1,b),point(s,b),shade(i),shade(i+1));
    }
    shell=0;
    // Markings must lie on the exact chord of each deck panel.
    const deck=(d,f,lift=0)=>{
      const t=d-s;
      const y=rampY(s,entering)*(1-t)+rampY(s+1,entering)*t;
      return [offset(d)+(galleryRadius(s)*(1-t)+galleryRadius(s+1)*t)*f,y+.014+lift,-d];
    };
    for(const side of [-1,1]) {
      const strip=(a,b,color,far=color)=>quad(deck(s,a*side),deck(s+1,a*side),deck(s+1,b*side),deck(s,b*side),color,far);
      const planks = glassTunnel && s < 4;
      strip(0,.66,planks ? (s%2 ? 0x916244 : 0xad7e54) : palette.deck[Number(s%2===0)],
        planks ? 0xb38a5f : palette.deck[2]);
      strip(.66,.69,glassTunnel ? 0x76b7b2 : palette.glow);
      strip(.69,.86,palette.trim[0],palette.trim[1]);
      strip(.86,.9,palette.marker);
      strip(.9,1,palette.trim[2]);
      const a=side<0 ? Math.PI-.33 : .33;
      quad(point(s,a,.022),point(s+1,a,.022),point(s+1,a+.018,.022),point(s,a+.018,.022),
        glassTunnel ? 0x6daaa6 : palette.glow);
      if (!glassTunnel && s >= 0 && s%3===1) {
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
  let animateFish;
  if (glassTunnel) {
    addCoastalWater(group,water,travel,offset);
    group.add(coastalPane(windows,offset));
    animateFish = coastalFish(group, offset);
  }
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
  veil.position.set(offset(MOUTH),2,-MOUTH-.01);
  veil.renderOrder=10;
  group.add(veil);
  return {group,veil,travel,animateFish};
}

export function createPassage(scene) {
  const ramps = new Map();
  function getRamp(key) {
    if (!ramps.has(key)) {
      const ramp = gallery(key === 'underwater' || key === 'beach-underwater', key);
      scene.add(ramp.group);
      ramp.group.visible = false;
      ramps.set(key, ramp);
    }
    return ramps.get(key);
  }
  getRamp('underwater');
  let active;
  return {
    show({s,x,entering,weather}) {
      const key = weather === 'beach' ? (entering ? 'beach-underwater' : 'beach')
        : entering ? 'underwater' : Object.hasOwn(surfaceGalleries, weather) ? weather : 'normal';
      const ramp = getRamp(key);
      if (active && active !== ramp) active.group.visible = false;
      active = ramp;
      const {group,veil,travel,animateFish} = ramp;
      travel.value=s;
      animateFish?.(s);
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
