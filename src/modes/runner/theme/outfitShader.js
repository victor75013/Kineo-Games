export function applyOutfitShader(material, colors, isAtlas) {
  material.customProgramCacheKey = () => isAtlas ? 'runner-outfit-atlas' : 'runner-outfit-single';
  material.onBeforeCompile = shader => {
    shader.uniforms.runnerShirt = colors.shirt;
    shader.uniforms.runnerPants = colors.pants;
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <map_fragment>',
      `
#ifdef USE_MAP
  vec4 texelColor = texture2D(map, vUv);
  if (runnerShirt.a + runnerPants.a > 0.0) {
    vec3 originalColor = texelColor.rgb;
    float localV = ${isAtlas ? 'fract(vUv.y * 2.0)' : 'vUv.y'};
    float luminance = dot(originalColor, vec3(0.299, 0.587, 0.114));
    float greenRatio = originalColor.g / max(originalColor.r, 0.05);
    float blueRatio = originalColor.b / max(originalColor.g, 0.05);
    float shirtMask = smoothstep(0.61, 0.69, greenRatio)
      * (1.0 - smoothstep(0.52, 0.65, blueRatio))
      * (1.0 - smoothstep(0.86, 0.95, localV));
    float pantsMask = smoothstep(0.006, 0.062, originalColor.g - originalColor.r)
      * smoothstep(-0.015, 0.055, originalColor.b - originalColor.r + 0.024);
    vec3 shirt = runnerShirt.rgb * clamp(luminance / 0.43, 0.25, 1.7);
    vec3 pants = runnerPants.rgb * clamp(luminance / 0.28, 0.22, 1.65);
    texelColor.rgb = mix(texelColor.rgb, shirt, shirtMask * runnerShirt.a);
    texelColor.rgb = mix(texelColor.rgb, pants, pantsMask * runnerPants.a);
  }
  texelColor = mapTexelToLinear(texelColor);
  diffuseColor *= texelColor;
#endif
      `
    );
    shader.fragmentShader = 'uniform vec4 runnerShirt;\nuniform vec4 runnerPants;\n' + shader.fragmentShader;
  };
}
