#if !defined(BlueprintPBRMetal_lib)
    #define BlueprintPBRMetal_lib

    #include "PBRLighting.glsl";

struct SurfaceInputs {
    vec3 baseColor;
    float alpha;
    float metallic;
    float specular;
    vec3 specularColor;
    float smoothness;
    float occlusion;
    vec3 emissionColor;

    vec3 normalTS;

    // #ifdef IOR
    float ior;
    // #endif // IOR

    // #ifdef CLEARCOAT
    float clearCoat;
    float clearCoatRoughness;
    // #ifdef CLEARCOAT_NORMAL
    vec3 clearCoatNormalTS;
    // #endif // CLEARCOAT_NORMAL
    // #endif // CLEARCOAT

    // #ifdef SHEEN
    vec3 sheenColor;
    float sheenRoughness;
    // #endif // SHEEN

    // #ifdef ANISOTROPIC
    float anisotropy;
    float anisotropyRotation;
    // #endif // ANISOTROPIC

    // #ifdef IRIDESCENCE
    float iridescence;
    float iridescenceIor;
    float iridescenceThickness;
    // #endif // IRIDESCENCE

    // #ifdef TRANSMISSION
    float transmission;
    // #endif // TRANSMISSION
};

void initSurface(inout Surface surface, const in SurfaceInputs inputs)
{
    surface.alpha = inputs.alpha;
    surface.normalTS = inputs.normalTS;

    vec3 baseColor = inputs.baseColor;
    float metallic = saturate(inputs.metallic);
    float perceptualRoughness = 1.0 - saturate(inputs.smoothness);

    #ifdef IOR
    float ior = max(1.0, inputs.ior);
    surface.ior = ior;
    vec3 f0 = vec3(dielectricIorToF0(ior));
    #else // IOR
    vec3 f0 = vec3(dielectricSpecularToF0(saturate(inputs.specular)));
    surface.ior = dielectricF0ToIor(f0.x);
    #endif // IOR

    f0 *= inputs.specularColor;

    surface.perceptualRoughness = max(perceptualRoughness, MIN_PERCEPTUAL_ROUGHNESS);
    surface.roughness = surface.perceptualRoughness * surface.perceptualRoughness;
    surface.diffuseColor = computeDiffuse(baseColor, metallic);
    surface.f0 = computeF0(f0, baseColor, metallic);
    surface.f90 = computeF90(surface.f0);

    surface.occlusion = saturate(inputs.occlusion);

    #ifdef EMISSION
    surface.emissionColor = inputs.emissionColor;
    #endif // EMISSION

    #ifdef SHEEN
    surface.sheenColor = max(inputs.sheenColor, vec3(0.0, 0.0, 0.0));
    surface.sheenPerceptualRoughness = max(inputs.sheenRoughness, MIN_PERCEPTUAL_ROUGHNESS);
    surface.sheenRoughness = pow2(surface.sheenPerceptualRoughness);
    #endif // SHEEN

    #ifdef CLEARCOAT
    surface.clearCoat = saturate(inputs.clearCoat);
    surface.clearCoatPerceptualRoughness = clamp(inputs.clearCoatRoughness, MIN_PERCEPTUAL_ROUGHNESS, 1.0);
    surface.clearCoatRoughness = surface.clearCoatPerceptualRoughness * surface.clearCoatPerceptualRoughness;
	#ifdef CLEARCOAT_NORMAL
    surface.clearCoatNormalTS = inputs.clearCoatNormalTS;
	#endif // CLEARCOAT_NORMAL
    #endif // CLEARCOAT

    #ifdef ANISOTROPIC
    surface.anisotropy = saturate(inputs.anisotropy);
    vec2 anisotropyDirection = vec2(1.0, 0.0);
    float anisotropyRot = saturate(inputs.anisotropyRotation) * 2.0 * PI;
    vec2 anisotropyRotation = vec2(cos(anisotropyRot), sin(anisotropyRot));
    mat2 anisotropyRotMat = mat2(anisotropyRotation.x, anisotropyRotation.y, -anisotropyRotation.y, anisotropyRotation.x);
    surface.anisotropyDirection = anisotropyRotMat * anisotropyDirection;
    #endif // ANISOTROPIC

    #ifdef IRIDESCENCE
    surface.iridescence = saturate(inputs.iridescence);
    surface.iridescenceIor = max(inputs.iridescenceIor, 1.0);
    surface.iridescenceThickness = max(inputs.iridescenceThickness, 0.0);
    #endif // IRIDESCENCE

    #ifdef TRANSMISSION
    surface.transmission = saturate(inputs.transmission);
    #endif // TRANSMISSION
}

void getPixelInfo(inout PixelInfo info, const in PixelParams pixel, const in Surface surface)
{
    info.positionWS = pixel.positionWS;
    info.vertexNormalWS = pixel.normalWS;

    info.normalWS = pixel.normalWS;
    #ifdef TANGENT
    info.normalWS = normalize(pixel.TBN * surface.normalTS);
    #else // TANGENT
	#ifdef CUSTOM_TANGENT
    info.normalWS = normalize(pixel.TBN * surface.normalTS);
	#else // CUSTOM_TANGENT
    info.normalWS = info.vertexNormalWS;
	#endif // CUSTOM_TANGENT
    #endif // TANGENT

    info.tangentWS = pixel.tangentWS;
    info.biNormalWS = pixel.biNormalWS;

    info.viewDir = normalize(u_CameraPos - info.positionWS);
    info.NoV = min(max(dot(info.normalWS, info.viewDir), MIN_N_DOT_V), 1.0);

    info.dfg = prefilteredDFG_LUT(surface.perceptualRoughness, info.NoV);

    #ifdef SHEEN
    info.energyCompensation = vec3(1.0);
    info.sheenDfg = prefilteredDFG_LUT(surface.sheenPerceptualRoughness, info.NoV).z;
    info.sheenScaling = 1.0 - vecmax(surface.sheenColor) * info.sheenDfg;
    #else // SHEEN
    info.energyCompensation = (1.0 + surface.f0 * (1.0 / info.dfg.y - 1.0));
    #endif // SHEEN

    #ifdef IRIDESCENCE
    info.iridescenceFresnel = evalIridescence(1.0, surface.iridescenceIor, info.NoV, surface.iridescenceThickness, surface.f0);
    #endif // IRIDESCENCE

    #ifdef CLEARCOAT
	#ifdef CLEARCOAT_NORMAL
    info.clearCoatNormal = normalize(pixel.TBN * surface.clearCoatNormalTS);
	#else // CLEARCOAT_NORMAL
    info.clearCoatNormal = info.vertexNormalWS;
	#endif // CLEARCOAT_NORMAL
    info.clearCoatNoV = min(max(dot(info.clearCoatNormal, info.viewDir), MIN_N_DOT_V), 1.0);
    #endif // CLEARCOAT

    #ifdef ANISOTROPIC
    mat3 anisotripyTBN = mat3(info.tangentWS, info.biNormalWS * -1.0, info.normalWS);
    info.anisotropicT = anisotripyTBN * normalize(vec3(surface.anisotropyDirection, 0.0));
    info.anisotropicB = cross(info.vertexNormalWS, info.anisotropicT);
    info.ToV = dot(info.anisotropicT, info.viewDir);
    info.BoV = dot(info.anisotropicB, info.viewDir);
    info.at = mix(surface.perceptualRoughness, 1.0, pow2(surface.anisotropy));
    info.ab = surface.perceptualRoughness;
    #endif // ANISOTROPIC

    #ifdef LIGHTMAP
	#ifdef UV1
    info.lightmapUV = pixel.uv1;
	#endif // UV1
    #endif // LIGHTMAP
}

vec4 SurfaceShading(const in Surface surface, const in PixelInfo info)
{
    vec3 positionWS = info.positionWS;
    vec3 normalWS = info.normalWS;

    vec3 lightColor = vec3(0.0);
    #ifdef DIRECTIONLIGHT
    for (int i = 0; i < CalculateLightCount; i++)
	{
	    if (i >= DirectionCount)
		break;
	    DirectionLight directionLight = getDirectionLight(i, positionWS);
	    // if (directionLight.lightMode == LightMode_Mix) //兼容WGSL
		// {
		//     continue;
		// }
        if (directionLight.lightMode != LightMode_Mix) {
	        Light light = getLight(directionLight);
	        lightColor += PBRLighting(surface, info, light) * light.attenuation;
        }
	}
    #endif // DIRECTIONLIGHT

    #if defined(POINTLIGHT) || defined(SPOTLIGHT)
    ivec4 clusterInfo = getClusterInfo(u_View, u_Viewport, positionWS, gl_FragCoord, u_ProjectionParams);
    #endif // POINTLIGHT || SPOTLIGHT

    #ifdef POINTLIGHT
    for (int i = 0; i < CalculateLightCount; i++)
	{
	    if (i >= clusterInfo.x)
		break;
	    PointLight pointLight = getPointLight(i, clusterInfo, positionWS);
	    // if (pointLight.lightMode == LightMode_Mix) //兼容WGSL
		// {
		//     continue;
		// }
        if (pointLight.lightMode != LightMode_Mix) {
	        Light light = getLight(pointLight, normalWS, positionWS);
	        lightColor += PBRLighting(surface, info, light) * light.attenuation;
        }
	}
    #endif // POINTLIGHT

    #ifdef SPOTLIGHT
    for (int i = 0; i < CalculateLightCount; i++)
	{
	    if (i >= clusterInfo.y)
		break;
	    SpotLight spotLight = getSpotLight(i, clusterInfo, positionWS);
	    // if (spotLight.lightMode == LightMode_Mix) //兼容WGSL
		// {
		//     continue;
		// }
        if (spotLight.lightMode != LightMode_Mix) {
	        Light light = getLight(spotLight, normalWS, positionWS);
	        lightColor += PBRLighting(surface, info, light) * light.attenuation;
        }
	}
    #endif // SPOTLIGHT

    vec3 giColor = PBRGI(surface, info);
    vec3 surfaceColor = lightColor + giColor;

    #ifdef EMISSION
    surfaceColor += surface.emissionColor;
    #endif // EMISSION

    return vec4(surfaceColor, surface.alpha);
}

#endif // BlueprintPBRMetal_lib