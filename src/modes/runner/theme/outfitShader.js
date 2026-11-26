export function applyOutfitShader(material, colors, isAtlas) {
  material.customProgramCacheKey = () => isAtlas ? 'runner-outfit-atlas' : 'runner-outfit-single';
  material.onBeforeCompile = shader => {
    shader.uniforms.runnerShirt = colors.shirt;
    shader.uniforms.runnerPants = colors.pants;
    shader.uniforms.runnerPreview = colors.preview;
    shader.uniforms.runnerPreviewMask = colors.previewMask;
    shader.uniforms.runnerPreviewTints = colors.previewTints;
    shader.uniforms.runnerOutfitDetails = colors.outfitDetails;
    shader.uniforms.runnerOutfitDetailsEnabled = colors.outfitDetailsEnabled;
    shader.uniforms.runnerOutfitCell = colors.outfitCell;
    shader.uniforms.runnerOutfitStyle = colors.outfitStyle;
    shader.uniforms.runnerExposedSkin = colors.exposedSkin;
    shader.uniforms.runnerAppearance = colors.appearance;
    shader.uniforms.runnerSkin = colors.skin;
    shader.uniforms.runnerHair = colors.hair;
    shader.uniforms.runnerHaircut = colors.haircut;
    shader.uniforms.runnerHead = colors.head;
    shader.uniforms.runnerHairSheet = colors.hairSheet;
    shader.uniforms.runnerPuffSheet = colors.puffSheet;
    shader.uniforms.runnerPuffPlacement = colors.puffPlacement;
    shader.uniforms.runnerHairPlacement = colors.hairPlacement;
    shader.uniforms.runnerHairTile = colors.hairTile;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
#ifdef USE_MAP
  vec4 texelColor = texture2D(map, vUv);
  if (runnerPreview) {
    vec2 clothes = texture2D(runnerPreviewMask, vUv).rg * runnerPreviewTints;
    float light = dot(texelColor.rgb, vec3(0.299, 0.587, 0.114));
    texelColor.rgb = mix(texelColor.rgb, runnerShirt.rgb * clamp(light / 0.40, 0.40, 1.65), clothes.r);
    texelColor.rgb = mix(texelColor.rgb, runnerPants.rgb * clamp(light / 0.28, 0.40, 1.65), clothes.g);
  } else if (runnerShirt.a + runnerPants.a + runnerSkin.a + runnerHair.a + runnerHaircut > 0.0) {
    vec3 originalColor = texelColor.rgb;
    vec2 localUv = ${isAtlas ? 'fract(vUv * 2.0)' : 'vUv'};
    float localV = localUv.y;
    float portrait = min(runnerAppearance, 1.0);
    float luminance = dot(originalColor, vec3(0.299, 0.587, 0.114));
    float greenRatio = originalColor.g / max(originalColor.r, 0.05);
    float blueRatio = originalColor.b / max(originalColor.g, 0.05);
    float shirtMask = smoothstep(0.61, 0.69, greenRatio)
      * (1.0 - smoothstep(0.52, 0.65, blueRatio))
      * (1.0 - mix(smoothstep(0.86, 0.95, localV), smoothstep(0.785, 0.812, localV), portrait));
    float pantsMask = smoothstep(0.006, 0.062, originalColor.g - originalColor.r)
      * smoothstep(-0.015, 0.055, originalColor.b - originalColor.r + 0.024);
    vec3 shirt = runnerShirt.rgb * clamp(luminance / 0.43, 0.25, 1.7);
    vec3 pants = runnerPants.rgb * clamp(luminance / 0.28, 0.22, 1.65);
    texelColor.rgb = mix(texelColor.rgb, shirt, shirtMask * runnerShirt.a);
    texelColor.rgb = mix(texelColor.rgb, pants, pantsMask * runnerPants.a);
    vec2 hairPoint = (localUv - runnerHead.xy) / runnerHead.zw;
    float hairShape = 1.0 - smoothstep(0.72, 1.1, length(hairPoint));
    if (runnerAppearance > 1.0) {
      vec2 paintedLock = (vec2(abs(hairPoint.x), hairPoint.y) - vec2(0.86, -0.59)) / vec2(0.47, 1.32);
      hairShape = max(hairShape, 1.0 - smoothstep(0.76, 1.13, length(paintedLock)));
      if (vUv.y < 0.5) {
        vec2 paintedNape = (hairPoint - vec2(0.0, -0.38)) / vec2(1.1, 1.05);
        hairShape = max(hairShape, 1.0 - smoothstep(0.8, 1.12, length(paintedNape)));
      }
    }
    float face = (1.0 - smoothstep(0.72, 1.0, length((hairPoint - vec2(0.0, -1.05)) / vec2(0.89, 1.08))))
      * portrait * step(0.5, vUv.y);
    float hairMask = hairShape * (1.0 - face * 0.9) * (1.0 - smoothstep(0.43, 0.58, luminance));
    float skinMask = smoothstep(0.12, 0.25, originalColor.r - originalColor.b)
      * smoothstep(0.53, 0.64, blueRatio) * (1.0 - smoothstep(0.75, 0.89, blueRatio))
      * smoothstep(0.28, 0.43, luminance);
    skinMask = max(skinMask, face * smoothstep(0.16, 0.36, luminance) *
      smoothstep(0.04, 0.12, originalColor.r - originalColor.b))
      * (1.0 - max(shirtMask * (1.0 - face), hairMask));
    vec3 skin = runnerSkin.rgb * clamp(luminance / 0.59, 0.3, 1.45);
    if (runnerSkin.r < 0.6) {
      vec3 skinGain = runnerSkin.rgb / vec3(0.76, 0.51, 0.33);
      skin = originalColor * skinGain;
      float warmSkin = smoothstep(0.11, 0.22, originalColor.r - originalColor.b)
        * smoothstep(0.50, 0.59, blueRatio) * (1.0 - smoothstep(0.77, 0.90, blueRatio))
        * smoothstep(0.19, 0.34, luminance);
      float facialSkin = face * smoothstep(0.05, 0.13, originalColor.r - originalColor.b);
      skinMask = max(skinMask, max(warmSkin, facialSkin) * (1.0 - max(hairMask, shirtMask * (1.0 - face))));
    }
    vec3 hair = runnerHair.rgb * clamp(luminance / 0.31, 0.32, 1.45);
    texelColor.rgb = mix(texelColor.rgb, skin, skinMask * runnerSkin.a);
    texelColor.rgb = mix(texelColor.rgb, hair, hairMask * runnerHair.a);

    if (runnerOutfitDetailsEnabled) {
      vec2 detailsUv = (runnerOutfitCell + clamp(localUv, vec2(0.004), vec2(0.996))) / vec2(16.0, 8.0);
      vec3 details = texture2D(runnerOutfitDetails, detailsUv).rgb * runnerOutfitStyle;
      vec3 legSkin = runnerExposedSkin * clamp(0.62 + luminance, 0.67, 1.22);
      texelColor.rgb = mix(texelColor.rgb, legSkin, details.r);
      texelColor.rgb = mix(texelColor.rgb, runnerShirt.rgb * clamp(luminance / 0.57, 0.42, 1.28), details.g);
      vec3 trim = mix(runnerShirt.rgb, vec3(0.87, 0.81, 0.65), 0.78) * clamp(luminance / 0.48, 0.53, 1.3);
      texelColor.rgb = mix(texelColor.rgb, trim, details.b);
    }

    if (runnerHaircut > 0.0) {
      vec2 uv = runnerHairPlacement.xy + hairPoint * runnerHairPlacement.zw;
      vec2 tileMin = runnerHairTile.xy + vec2(0.002);
      vec2 tileMax = runnerHairTile.xy + vec2(0.498);
      vec4 paintedHair = vec4(0.0);
      if (all(greaterThan(uv, tileMin)) && all(lessThan(uv, tileMax))) {
        paintedHair = texture2D(runnerHairSheet, uv);
      }
      if (runnerPuffPlacement.z > 0.0 && portrait * step(0.5, vUv.y) < 0.5) {
        paintedHair.a *= smoothstep(-1.2, -0.86, hairPoint.y);
      }
      if (paintedHair.a > 0.0 || runnerPuffPlacement.z > 0.0) {
        if (runnerPuffPlacement.z > 0.0) {
          vec2 puffPoint = hairPoint - runnerPuffPlacement.xy;
          vec2 puffScale = vec2(0.27, 0.24);
          if (runnerPuffPlacement.z == 2.0) {
            float root = smoothstep(-0.7, 0.75, puffPoint.y);
            puffPoint.x = hairPoint.x - runnerPuffPlacement.x * (1.0 - root);
            puffScale = vec2(mix(0.28, 0.44, root), 0.24);
          }
          vec2 puffUv = vec2(0.738, 0.765) + puffPoint * puffScale;
          if (all(greaterThan(puffUv, vec2(0.502))) && all(lessThan(puffUv, vec2(0.998)))) {
            vec4 puff = texture2D(runnerPuffSheet, puffUv);
            if (runnerPuffPlacement.z == 1.0) puff.a *= 1.0 - texelColor.a * (1.0 - paintedHair.a);
            puff.rgb *= 1.45;
            if (runnerPuffPlacement.z == 2.0) {
              float alpha = puff.a + paintedHair.a * (1.0 - puff.a);
              paintedHair.rgb = mix(paintedHair.rgb, puff.rgb, puff.a / max(alpha, 0.001));
              paintedHair.a = alpha;
            } else {
              float alpha = paintedHair.a + puff.a * (1.0 - paintedHair.a);
              paintedHair.rgb = mix(puff.rgb, paintedHair.rgb, paintedHair.a / max(alpha, 0.001));
              paintedHair.a = alpha;
            }
          }
        }
        if (runnerHaircut >= 3.0 && portrait > 0.5 && vUv.y >= 0.5) {
          vec2 facialArea = (hairPoint - vec2(0.0, -1.05)) / vec2(0.82, 0.84);
          paintedHair.a *= smoothstep(0.82, 1.12, length(facialArea));
        }
        float paintedLight = dot(paintedHair.rgb, vec3(0.299, 0.587, 0.114));
        vec3 dyedHair = runnerHair.rgb * clamp(paintedLight / runnerHairTile.z, 0.32, 1.5);
        vec3 strandColor = mix(paintedHair.rgb, dyedHair, runnerHair.a);
        float combinedAlpha = paintedHair.a + texelColor.a * (1.0 - paintedHair.a);
        texelColor.rgb = mix(texelColor.rgb, strandColor, paintedHair.a / max(combinedAlpha, 0.001));
        texelColor.a = combinedAlpha;
      }
    }
  }
  texelColor = mapTexelToLinear(texelColor);
  diffuseColor *= texelColor;
#endif
      `
    );
    shader.fragmentShader = `
uniform vec4 runnerShirt;
uniform vec4 runnerPants;
uniform bool runnerPreview;
uniform sampler2D runnerPreviewMask;
uniform vec2 runnerPreviewTints;
uniform sampler2D runnerOutfitDetails;
uniform bool runnerOutfitDetailsEnabled;
uniform vec2 runnerOutfitCell;
uniform vec3 runnerOutfitStyle;
uniform vec3 runnerExposedSkin;
uniform float runnerAppearance;
uniform vec4 runnerSkin;
uniform vec4 runnerHair;
uniform float runnerHaircut;
uniform vec4 runnerHead;
uniform sampler2D runnerHairSheet;
uniform sampler2D runnerPuffSheet;
uniform vec3 runnerPuffPlacement;
uniform vec4 runnerHairPlacement;
uniform vec3 runnerHairTile;
` + shader.fragmentShader;
  };
}
