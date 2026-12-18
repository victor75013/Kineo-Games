import * as THREE from '../../../core/three.js';

export function createBeachSky() {
  const drift = { value: 0 };
  let time = 0;
  const material = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    toneMapped: false,
    extensions: { derivatives: true },
    uniforms: { drift, sunDirection: { value: new THREE.Vector3(.29, .23, -1).normalize() } },
    vertexShader: `
      varying vec3 skyRay;
      void main() {
        skyRay = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
      }
    `,
    fragmentShader: `
      uniform float drift;
      uniform vec3 sunDirection;
      varying vec3 skyRay;

      float hash(vec2 p) {
        p = fract(p * vec2(.1031, .11369));
        p += dot(p, p.yx + 19.19);
        return fract(p.x * p.y);
      }

      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3. - 2. * f);
        return mix(mix(hash(i), hash(i + vec2(1.,0.)), f.x),
                   mix(hash(i + vec2(0.,1.)), hash(i + 1.), f.x), f.y);
      }

      float softMin(float a, float b, float radius) {
        float join = max(radius - abs(a - b), 0.) / radius;
        return min(a, b) - join * join * radius * .25;
      }

      float cloudShape(vec2 p, vec2 center, vec2 size, float seed) {
        vec2 q = (p - center) / size;
        if (abs(q.x) > 1.38 || abs(q.y) > 1.36) return 2.;
        float footing = length((q - vec2(.02,-.20)) / vec2(1.11,.41)) - 1.;
        float left = length((q - vec2(-.52,-.04)) / vec2(.54,.56)) - 1.;
        float top = length((q - vec2(-.11,.23 + seed*.17)) / vec2(.51,.77)) - 1.;
        float right = length((q - vec2(.47,.02)) / vec2(.56,.60 - seed*.16)) - 1.;
        float body = softMin(softMin(footing,left,.34),softMin(top,right,.28),.38);
        float scallops = .24 * (noise(q * 7. + seed * 12.) - .5)
                       + .10 * (noise(q * 18. - seed * 8.) - .5);
        return body + scallops;
      }

      void main() {
        vec3 ray = normalize(skyRay);
        float altitude = max(0., ray.y);
        vec3 sky = mix(vec3(.75,.91,.94),vec3(.29,.69,.89),smoothstep(0.,.37,altitude));
        sky = mix(sky,vec3(.16,.42,.71),smoothstep(.24,.91,altitude));
        sky = mix(sky,vec3(.87,.94,.96),.44*exp(-altitude*18.));

        float facing = dot(ray,sunDirection);
        float separation = sqrt(max(0.,2.*(1.-facing)));
        float outerHalo = exp(-separation*separation*16.);
        float aureole = exp(-separation*separation*137.);
        sky = mix(sky,vec3(1.,.89,.71),outerHalo*.22);
        sky = mix(sky,vec3(1.,.96,.79),aureole*.48);
        float rim = max(.0012,fwidth(separation));
        float disk = 1.-smoothstep(.042-rim,.042+rim,separation);
        vec3 sunlight = mix(vec3(1.,.88,.59),vec3(1.,.995,.93),1.-smoothstep(0.,.049,separation));
        sky = mix(sky,sunlight,disk);

        vec2 p = vec2(atan(ray.x,-ray.z) - drift,ray.y);
        float clouds = cloudShape(p,vec2(-.45,.235),vec2(.19,.052),.1);
        clouds = min(clouds,cloudShape(p,vec2(-.85,.38),vec2(.24,.059),.64));
        clouds = min(clouds,cloudShape(p,vec2(.64,.36),vec2(.22,.063),.72));
        clouds = min(clouds,cloudShape(p,vec2(.79,.146),vec2(.17,.032),.4));
        clouds = min(clouds,cloudShape(p,vec2(-.17,.102),vec2(.11,.022),.8));
        clouds = min(clouds,cloudShape(p,vec2(-.39,.51),vec2(.27,.076),.49));
        float softCloud = 1.-smoothstep(-.095,.12,clouds);
        float thickCloud = 1.-smoothstep(-.49,-.02,clouds);
        float cloudNoise = noise(p*vec2(48.,71.))*.65 + noise(p*vec2(96.,154.))*.35;
        vec3 cloudColor = mix(vec3(.65,.78,.88),vec3(.97,.98,.97),
          min(1.,smoothstep(.10,.56,cloudNoise*.49+altitude*.52)+.16*thickCloud));
        cloudColor = mix(cloudColor,vec3(1.,.94,.83),outerHalo*.25);
        float cirrus = noise(p*vec2(7.5,46.) + vec2(0.,noise(p*10.)));
        float wisps = smoothstep(.63,.91,cirrus) * smoothstep(.10,.34,altitude)
                      * (1.-smoothstep(.45,.72,altitude));
        sky = mix(sky,vec3(.90,.95,.99),wisps*.27*(1.-aureole*.80));
        sky = mix(sky,cloudColor,softCloud*(.72+.28*thickCloud));
        gl_FragColor = vec4(sky,1.);
        #include <encodings_fragment>
      }
    `
  });
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(160, 48, 32), material);
  mesh.renderOrder = -100;
  return {
    mesh,
    update(dt) {
      time += dt;
      drift.value = .13 * Math.sin(time * .012);
    }
  };
}
