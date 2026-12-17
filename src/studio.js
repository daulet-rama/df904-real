import * as T from 'three'
export function finishMaterial(m, id) {
  if (m.map) m.map.anisotropy = 4
  if (id === 'exhaust' && m.name === 'steel') {
    // Filter the perforations as the camera moves away from the heat shield.
    m.color.set(0x5f6368)
    m.roughness = 0.42
    m.onBeforeCompile = (shader) => {
      shader.vertexShader =
        'varying vec3 shield;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          `
     #include <begin_vertex>
     shield=mat3(modelMatrix)*position;
   `,
        )
      shader.fragmentShader =
        'varying vec3 shield;\n' +
        shader.fragmentShader.replace(
          '#include <map_fragment>',
          `
     #include <map_fragment>
     vec3 wall=normalize(vNormal*mat3(viewMatrix));
     vec2 grid=vec2(atan(wall.z,wall.x)*7.63944,shield.y*84.);
     float aa=length(fwidth(grid));
     grid.x+=mod(floor(grid.y),2.)*.5;
     float cut=1.-smoothstep(.21,.31,length(fract(grid)-.5));
     diffuseColor.rgb*=1.-.92*mix(cut,.21,smoothstep(.38,1.,aa));
   `,
        )
    }
  } else if (m.name === 'window') {
    m.transparent = true
    m.side = T.FrontSide
    m.depthWrite = false
    m.opacity = 1
    m.normalMap = null
    m.metalnessMap = m.roughnessMap = null
    m.roughness = 0.185
    m.metalness = 0.14
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      #include <map_fragment>
      vec3 paint=diffuseColor.rgb;
      float pane=smoothstep(.025,.20,min(paint.b,min(paint.g,paint.r)));
      vec3 R = reflect(-normalize(vViewPosition), normalize(vNormal));
      float softbox = smoothstep(.04,.08,R.y+.29*R.x)*(1.-smoothstep(.33,.58,R.y+.29*R.x));
      float bar = smoothstep(.66,.69,R.x)*(1.-smoothstep(.77,.85,R.x));
      diffuseColor.rgb=mix(paint,vec3(.092,.141,.175)+.2*paint+vec3(.28,.33,.37)*(softbox+.7*bar),pane);
      diffuseColor.a*=mix(1.,.32+softbox*.14+.12*bar,pane);
    `,
      )
    }
  } else if (m.name === 'Tire') {
    m.metalness = 0
    m.roughnessMap = null
    m.roughness = 0.683
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
    #include <map_fragment>
    diffuseColor.rgb = min(diffuseColor.rgb * 1.18, vec3(.072));
   `,
      )
    }
  } else if (m.name === 'frame' || m.name === 'body') {
    m.onBeforeCompile = (shader) => {
      shader.fragmentShader = shader.fragmentShader.replace(
        '#include <roughnessmap_fragment>',
        `
   #include <roughnessmap_fragment>
   roughnessFactor=clamp(roughnessFactor+.083,.24,.91);
   `,
      )
    }
  } else if (m.name === 'ivory') {
    m.color.set(0xcacdd2)
    m.roughness = 0.336
    m.metalness = 0.52
  } else if (m.name === 'motor') {
    m.color.set(0x3b424c)
    m.roughness = 0.346
  } else if (m.name === 'rubber') {
    m.color.set(0x292a2b)
  }
}
