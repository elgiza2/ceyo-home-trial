import{o as e}from"./rolldown-runtime-C0FnF6B9.js";import{t}from"./react-eq8zrF0J.js";import{t as n}from"./jsx-runtime-BdxMnOeJ.js";var r=n(),i=e(t(),1);function a(e){let t=e.replace(`#`,``);return t.length===3&&(t=t[0]+t[0]+t[1]+t[1]+t[2]+t[2]),[parseInt(t.slice(0,2),16)/255,parseInt(t.slice(2,4),16)/255,parseInt(t.slice(4,6),16)/255]}function o(e){let t=e.replace(`#`,``);(t.length===3||t.length===4)&&(t=t.split(``).map(e=>e+e).join(``));let n=t.length>=8?parseInt(t.slice(6,8),16)/255:1;return[parseInt(t.slice(0,2),16)/255,parseInt(t.slice(2,4),16)/255,parseInt(t.slice(4,6),16)/255,n]}function s(e,t,n){e/=255,t/=255,n/=255;let r=Math.max(e,t,n),i=r-Math.min(e,t,n),a=0,o=r===0?0:i/r;return i!==0&&(a=r===e?((t-n)/i+6)%6:r===t?(n-e)/i+2:(e-t)/i+4,a/=6),[a,o,r]}function c(e,t,n){let r=Math.floor(e*6),i=e*6-r,a=n*(1-t),o=n*(1-i*t),s=n*(1-(1-i)*t),c=0,l=0,u=0;switch(r%6){case 0:c=n,l=s,u=a;break;case 1:c=o,l=n,u=a;break;case 2:c=a,l=n,u=s;break;case 3:c=a,l=o,u=n;break;case 4:c=s,l=a,u=n;break;case 5:c=n,l=a,u=o}return[Math.round(c*255),Math.round(l*255),Math.round(u*255)]}var l=66,u=66,d=1500,f=1,p=16,m=96,h=2,g=0,_=1,v=2,y=3,b=4,x=0,S=1,C=2,w={colorBack:`#00000000`,speed:1,repetition:1.5,softness:.05,shiftRed:.3,shiftBlue:.3,distortion:.1,contour:.4,angle:90,shape:0,scale:1,rotation:0,offsetX:0,offsetY:0,originX:.5,originY:.5,worldWidth:0,worldHeight:0,fit:1},T={chromatic:{name:`chromatic`,modes:{dark:{...w,colorTint:`#88ccff2e`,shiftRed:.75,shiftBlue:.75,repetition:2,softness:.09,shaderOpacity:1},light:{...w,colorTint:`#66b0ff99`,shiftRed:.6,shiftBlue:.6,shaderOpacity:1}}},silver:{name:`silver`,modes:{dark:{...w,colorTint:`#ffffff66`,shaderOpacity:.88},light:{...w,colorTint:`#ffffff40`,shaderOpacity:1}}},gold:{name:`gold`,modes:{dark:{...w,colorTint:`#ffcc55cc`,speed:.85,shaderOpacity:.92},light:{...w,colorTint:`#f7d488aa`,shaderOpacity:1}}}},E=`#version 300 es
precision mediump float;

uniform sampler2D u_image;
uniform float u_imageAspectRatio;

uniform vec2 u_resolution;
uniform float u_time;

uniform vec4 u_colorBack;
uniform vec4 u_colorTint;

uniform float u_softness;
uniform float u_repetition;
uniform float u_shiftRed;
uniform float u_shiftBlue;
uniform float u_distortion;
uniform float u_contour;
uniform float u_angle;

uniform float u_shape;
uniform bool u_isImage;

in vec2 v_objectUV;
in vec2 v_responsiveUV;
in vec2 v_responsiveBoxGivenSize;
in vec2 v_imageUV;

out vec4 fragColor;


#define TWO_PI 6.28318530718
#define PI 3.14159265358979323846


vec2 rotate(vec2 uv, float th) {
  return mat2(cos(th), sin(th), -sin(th), cos(th)) * uv;
}


vec3 permute(vec3 x) { return mod(((x * 34.0) + 1.0) * x, 289.0); }
float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439,
    -0.577350269189626, 0.024390243902439);
  vec2 i = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1;
  i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod(i, 289.0);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0))
    + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy),
      dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x = a0.x * x0.x + h.x * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}


float getColorChanges(float c1, float c2, float stripe_p, vec3 w, float blur, float bump, float tint) {

  float ch = mix(c2, c1, smoothstep(.0, 2. * blur, stripe_p));

  float border = w[0];
  ch = mix(ch, c2, smoothstep(border, border + 2. * blur, stripe_p));

  if (u_isImage == true) {
    bump = smoothstep(.2, .8, bump);
  }
  border = w[0] + .4 * (1. - bump) * w[1];
  ch = mix(ch, c1, smoothstep(border, border + 2. * blur, stripe_p));

  border = w[0] + .5 * (1. - bump) * w[1];
  ch = mix(ch, c2, smoothstep(border, border + 2. * blur, stripe_p));

  border = w[0] + w[1];
  ch = mix(ch, c1, smoothstep(border, border + 2. * blur, stripe_p));

  float gradient_t = (stripe_p - w[0] - w[1]) / w[2];
  float gradient = mix(c1, c2, smoothstep(0., 1., gradient_t));
  ch = mix(ch, gradient, smoothstep(border, border + .5 * blur, stripe_p));

  // Tint color is applied with color burn blending
  ch = mix(ch, 1. - min(1., (1. - ch) / max(tint, 0.0001)), u_colorTint.a);
  return ch;
}

float getImgFrame(vec2 uv, float th) {
  float frame = 1.;
  frame *= smoothstep(0., th, uv.y);
  frame *= 1.0 - smoothstep(1. - th, 1., uv.y);
  frame *= smoothstep(0., th, uv.x);
  frame *= 1.0 - smoothstep(1. - th, 1., uv.x);
  return frame;
}

float blurEdge3x3(sampler2D tex, vec2 uv, vec2 dudx, vec2 dudy, float radius, float centerSample) {
  vec2 texel = 1.0 / vec2(textureSize(tex, 0));
  vec2 r = radius * texel;

  float w1 = 1.0, w2 = 2.0, w4 = 4.0;
  float norm = 16.0;
  float sum = w4 * centerSample;

  sum += w2 * textureGrad(tex, uv + vec2(0.0, -r.y), dudx, dudy).r;
  sum += w2 * textureGrad(tex, uv + vec2(0.0, r.y), dudx, dudy).r;
  sum += w2 * textureGrad(tex, uv + vec2(-r.x, 0.0), dudx, dudy).r;
  sum += w2 * textureGrad(tex, uv + vec2(r.x, 0.0), dudx, dudy).r;

  sum += w1 * textureGrad(tex, uv + vec2(-r.x, -r.y), dudx, dudy).r;
  sum += w1 * textureGrad(tex, uv + vec2(r.x, -r.y), dudx, dudy).r;
  sum += w1 * textureGrad(tex, uv + vec2(-r.x, r.y), dudx, dudy).r;
  sum += w1 * textureGrad(tex, uv + vec2(r.x, r.y), dudx, dudy).r;

  return sum / norm;
}

float lst(float edge0, float edge1, float x) {
  return clamp((x - edge0) / (edge1 - edge0), 0.0, 1.0);
}

void main() {

  const float firstFrameOffset = 2.8;
  float t = .3 * (u_time + firstFrameOffset);

  vec2 uv = v_imageUV;
  vec2 dudx = dFdx(v_imageUV);
  vec2 dudy = dFdy(v_imageUV);
  vec4 img = textureGrad(u_image, uv, dudx, dudy);

  if (u_isImage == false) {
    uv = v_objectUV + .5;
    uv.y = 1. - uv.y;
  }

  float cycleWidth = u_repetition;
  float edge = 0.;
  float contOffset = 1.;

  vec2 rotatedUV = uv - vec2(.5);
  float angle = (-u_angle + 70.) * PI / 180.;
  float cosA = cos(angle);
  float sinA = sin(angle);
  rotatedUV = vec2(
  rotatedUV.x * cosA - rotatedUV.y * sinA,
  rotatedUV.x * sinA + rotatedUV.y * cosA
  ) + vec2(.5);

  if (u_isImage == true) {
    float edgeRaw = img.r;
    edge = blurEdge3x3(u_image, uv, dudx, dudy, 6., edgeRaw);
    edge = pow(edge, 1.6);
    edge *= mix(0.0, 1.0, smoothstep(0.0, 0.4, u_contour));
  } else {
    if (u_shape < 1.) {
      // full-fill on canvas
      vec2 borderUV = v_responsiveUV + .5;
      float ratio = v_responsiveBoxGivenSize.x / v_responsiveBoxGivenSize.y;
      vec2 mask = min(borderUV, 1. - borderUV);
      vec2 pixel_thickness = min(250. / v_responsiveBoxGivenSize, vec2(.5));
      float maskX = smoothstep(0.0, pixel_thickness.x, mask.x);
      float maskY = smoothstep(0.0, pixel_thickness.y, mask.y);
      maskX = pow(maskX, .25);
      maskY = pow(maskY, .25);
      edge = clamp(1. - maskX * maskY, 0., 1.);

      uv = v_responsiveUV;
      if (ratio > 1.) {
        uv.y /= ratio;
      } else {
        uv.x *= ratio;
      }
      uv += .5;
      uv.y = 1. - uv.y;

      cycleWidth *= 2.;
      contOffset = 1.5;

    } else if (u_shape < 2.) {
      // circle
      vec2 shapeUV = uv - .5;
      shapeUV *= .67;
      edge = pow(clamp(3. * length(shapeUV), 0., 1.), 18.);
    } else if (u_shape < 3.) {
      // daisy
      vec2 shapeUV = uv - .5;
      shapeUV *= 1.68;

      float r = length(shapeUV) * 2.;
      float a = atan(shapeUV.y, shapeUV.x) + .2;
      r *= (1. + .05 * sin(3. * a + 2. * t));
      float f = abs(cos(a * 3.));
      edge = smoothstep(f, f + .7, r);
      edge *= edge;

      uv *= .8;
      cycleWidth *= 1.6;

    } else if (u_shape < 4.) {
      // diamond
      vec2 shapeUV = uv - .5;
      shapeUV = rotate(shapeUV, .25 * PI);
      shapeUV *= 1.42;
      shapeUV += .5;
      vec2 mask = min(shapeUV, 1. - shapeUV);
      vec2 pixel_thickness = vec2(.15);
      float maskX = smoothstep(0.0, pixel_thickness.x, mask.x);
      float maskY = smoothstep(0.0, pixel_thickness.y, mask.y);
      maskX = pow(maskX, .25);
      maskY = pow(maskY, .25);
      edge = clamp(1. - maskX * maskY, 0., 1.);
    } else if (u_shape < 5.) {
      // metaballs
      vec2 shapeUV = uv - .5;
      shapeUV *= 1.3;
      edge = 0.;
      for (int i = 0; i < 5; i++) {
        float fi = float(i);
        float speed = 1.5 + 2./3. * sin(fi * 12.345);
        float angle = -fi * 1.5;
        vec2 dir1 = vec2(cos(angle), sin(angle));
        vec2 dir2 = vec2(cos(angle + 1.57), sin(angle + 1.));
        vec2 traj = .4 * (dir1 * sin(t * speed + fi * 1.23) + dir2 * cos(t * (speed * 0.7) + fi * 2.17));
        float d = length(shapeUV + traj);
        edge += pow(1.0 - clamp(d, 0.0, 1.0), 4.0);
      }
      edge = 1. - smoothstep(.65, .9, edge);
      edge = pow(edge, 4.);
    }

    edge = mix(smoothstep(.9 - 2. * fwidth(edge), .9, edge), edge, smoothstep(0.0, 0.4, u_contour));

  }

  float opacity = 0.;
  if (u_isImage == true) {
    opacity = img.g;
    float frame = getImgFrame(v_imageUV, 0.);
    opacity *= frame;
  } else {
    opacity = 1. - smoothstep(.9 - 2. * fwidth(edge), .9, edge);
    if (u_shape < 2.) {
      edge = 1.2 * edge;
    } else if (u_shape < 5.) {
      edge = 1.8 * pow(edge, 1.5);
    }
  }

  float diagBLtoTR = rotatedUV.x - rotatedUV.y;
  float diagTLtoBR = rotatedUV.x + rotatedUV.y;

  vec3 color = vec3(0.);
  vec3 color1 = vec3(.98, 0.98, 1.);
  vec3 color2 = vec3(.1, .1, .1 + .1 * smoothstep(.7, 1.3, diagTLtoBR));

  vec2 grad_uv = uv - .5;

  float dist = length(grad_uv + vec2(0., .2 * diagBLtoTR));
  grad_uv = rotate(grad_uv, (.25 - .2 * diagBLtoTR) * PI);
  float direction = grad_uv.x;

  float bump = pow(1.8 * dist, 1.2);
  bump = 1. - bump;
  bump *= pow(uv.y, .3);


  float thin_strip_1_ratio = .12 / cycleWidth * (1. - .4 * bump);
  float thin_strip_2_ratio = .07 / cycleWidth * (1. + .4 * bump);
  float wide_strip_ratio = (1. - thin_strip_1_ratio - thin_strip_2_ratio);

  float thin_strip_1_width = cycleWidth * thin_strip_1_ratio;
  float thin_strip_2_width = cycleWidth * thin_strip_2_ratio;

  float noise = snoise(uv - t);

  edge += (1. - edge) * u_distortion * noise;

  direction += diagBLtoTR;
  float contour = 0.;
  direction -= 2. * noise * diagBLtoTR * (smoothstep(0., 1., edge) * (1.0 - smoothstep(0., 1., edge)));
  direction *= mix(1., 1. - edge, smoothstep(.5, 1., u_contour));
  direction -= 1.7 * edge * smoothstep(.5, 1., u_contour);
  direction += .2 * pow(u_contour, 4.) * (1.0 - smoothstep(0., 1., edge));

  bump *= clamp(pow(uv.y, .1), .3, 1.);
  direction *= (.1 + (1.1 - edge) * bump);

  direction *= (.4 + .6 * (1.0 - smoothstep(.5, 1., edge)));
  direction += .18 * (smoothstep(.1, .2, uv.y) * (1.0 - smoothstep(.2, .4, uv.y)));
  direction += .03 * (smoothstep(.1, .2, 1. - uv.y) * (1.0 - smoothstep(.2, .4, 1. - uv.y)));

  direction *= (.5 + .5 * pow(uv.y, 2.));
  direction *= cycleWidth;
  direction -= t;


  float colorDispersion = (1. - bump);
  colorDispersion = clamp(colorDispersion, 0., 1.);
  float dispersionRed = colorDispersion;
  dispersionRed += .03 * bump * noise;
  dispersionRed += 5. * (smoothstep(-.1, .2, uv.y) * (1.0 - smoothstep(.1, .5, uv.y))) * (smoothstep(.4, .6, bump) * (1.0 - smoothstep(.4, 1., bump)));
  dispersionRed -= diagBLtoTR;

  float dispersionBlue = colorDispersion;
  dispersionBlue *= 1.3;
  dispersionBlue += (smoothstep(0., .4, uv.y) * (1.0 - smoothstep(.1, .8, uv.y))) * (smoothstep(.4, .6, bump) * (1.0 - smoothstep(.4, .8, bump)));
  dispersionBlue -= .2 * edge;

  dispersionRed *= (u_shiftRed / 20.);
  dispersionBlue *= (u_shiftBlue / 20.);

  float blur = 0.;
  float rExtraBlur = 0.;
  float gExtraBlur = 0.;
  if (u_isImage == true) {
    float softness = 0.05 * u_softness;
    blur = softness + .5 * smoothstep(1., 10., u_repetition) * smoothstep(.0, 1., edge);
    float smallCanvasT = 1.0 - smoothstep(100., 500., min(u_resolution.x, u_resolution.y));
    blur += smallCanvasT * smoothstep(.0, 1., edge);
    rExtraBlur = softness * (0.05 + .1 * (u_shiftRed / 20.) * bump);
    gExtraBlur = softness * 0.05 / max(0.001, abs(1. - diagBLtoTR));
  } else {
    blur = u_softness / 15. + .3 * contour;
  }

  vec3 w = vec3(thin_strip_1_width, thin_strip_2_width, wide_strip_ratio);
  w[1] -= .02 * smoothstep(.0, 1., edge + bump);
  float stripe_r = fract(direction + dispersionRed);
  float r = getColorChanges(color1.r, color2.r, stripe_r, w, blur + fwidth(stripe_r) + rExtraBlur, bump, u_colorTint.r);
  float stripe_g = fract(direction);
  float g = getColorChanges(color1.g, color2.g, stripe_g, w, blur + fwidth(stripe_g) + gExtraBlur, bump, u_colorTint.g);
  float stripe_b = fract(direction - dispersionBlue);
  float b = getColorChanges(color1.b, color2.b, stripe_b, w, blur + fwidth(stripe_b), bump, u_colorTint.b);

  color = vec3(r, g, b);
  color *= opacity;

  vec3 bgColor = u_colorBack.rgb * u_colorBack.a;
  color = color + bgColor * (1. - opacity);
  opacity = opacity + u_colorBack.a * (1. - opacity);

  
  color += 1. / 256. * (fract(sin(dot(.014 * gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453123) - .5);


  fragColor = vec4(color, opacity);
}
`,D=`#version 300 es
precision mediump float;

layout(location = 0) in vec4 a_position;

uniform vec2 u_resolution;
uniform float u_pixelRatio;
uniform float u_imageAspectRatio;
uniform float u_originX;
uniform float u_originY;
uniform float u_worldWidth;
uniform float u_worldHeight;
uniform float u_fit;
uniform float u_scale;
uniform float u_rotation;
uniform float u_offsetX;
uniform float u_offsetY;

out vec2 v_objectUV;
out vec2 v_objectBoxSize;
out vec2 v_responsiveUV;
out vec2 v_responsiveBoxGivenSize;
out vec2 v_patternUV;
out vec2 v_patternBoxSize;
out vec2 v_imageUV;

vec3 getBoxSize(float boxRatio, vec2 givenBoxSize) {
  vec2 box = vec2(0.);
  // fit = none
  box.x = boxRatio * min(givenBoxSize.x / boxRatio, givenBoxSize.y);
  float noFitBoxWidth = box.x;
  if (u_fit == 1.) { // fit = contain
    box.x = boxRatio * min(u_resolution.x / boxRatio, u_resolution.y);
  } else if (u_fit == 2.) { // fit = cover
    box.x = boxRatio * max(u_resolution.x / boxRatio, u_resolution.y);
  }
  box.y = box.x / boxRatio;
  return vec3(box, noFitBoxWidth);
}

void main() {
  gl_Position = a_position;

  vec2 uv = gl_Position.xy * .5;
  vec2 boxOrigin = vec2(.5 - u_originX, u_originY - .5);
  vec2 givenBoxSize = vec2(u_worldWidth, u_worldHeight);
  givenBoxSize = max(givenBoxSize, vec2(1.)) * u_pixelRatio;
  float r = u_rotation * 3.14159265358979323846 / 180.;
  mat2 graphicRotation = mat2(cos(r), sin(r), -sin(r), cos(r));
  vec2 graphicOffset = vec2(-u_offsetX, u_offsetY);


  // ===================================================

  float fixedRatio = 1.;
  vec2 fixedRatioBoxGivenSize = vec2(
  (u_worldWidth == 0.) ? u_resolution.x : givenBoxSize.x,
  (u_worldHeight == 0.) ? u_resolution.y : givenBoxSize.y
  );

  v_objectBoxSize = getBoxSize(fixedRatio, fixedRatioBoxGivenSize).xy;
  vec2 objectWorldScale = u_resolution.xy / v_objectBoxSize;

  v_objectUV = uv;
  v_objectUV *= objectWorldScale;
  v_objectUV += boxOrigin * (objectWorldScale - 1.);
  v_objectUV += graphicOffset;
  v_objectUV /= u_scale;
  v_objectUV = graphicRotation * v_objectUV;

  // ===================================================

  v_responsiveBoxGivenSize = vec2(
  (u_worldWidth == 0.) ? u_resolution.x : givenBoxSize.x,
  (u_worldHeight == 0.) ? u_resolution.y : givenBoxSize.y
  );
  float responsiveRatio = v_responsiveBoxGivenSize.x / v_responsiveBoxGivenSize.y;
  vec2 responsiveBoxSize = getBoxSize(responsiveRatio, v_responsiveBoxGivenSize).xy;
  vec2 responsiveBoxScale = u_resolution.xy / responsiveBoxSize;

  v_responsiveUV = uv;
  v_responsiveUV *= responsiveBoxScale;
  v_responsiveUV += boxOrigin * (responsiveBoxScale - 1.);
  v_responsiveUV += graphicOffset;
  v_responsiveUV /= u_scale;
  v_responsiveUV.x *= responsiveRatio;
  v_responsiveUV = graphicRotation * v_responsiveUV;
  v_responsiveUV.x /= responsiveRatio;

  // ===================================================

  float patternBoxRatio = givenBoxSize.x / givenBoxSize.y;
  vec2 patternBoxGivenSize = vec2(
  (u_worldWidth == 0.) ? u_resolution.x : givenBoxSize.x,
  (u_worldHeight == 0.) ? u_resolution.y : givenBoxSize.y
  );
  patternBoxRatio = patternBoxGivenSize.x / patternBoxGivenSize.y;

  vec3 boxSizeData = getBoxSize(patternBoxRatio, patternBoxGivenSize);
  v_patternBoxSize = boxSizeData.xy;
  float patternBoxNoFitBoxWidth = boxSizeData.z;
  vec2 patternBoxScale = u_resolution.xy / v_patternBoxSize;

  v_patternUV = uv;
  v_patternUV += graphicOffset / patternBoxScale;
  v_patternUV += boxOrigin;
  v_patternUV -= boxOrigin / patternBoxScale;
  v_patternUV *= u_resolution.xy;
  v_patternUV /= u_pixelRatio;
  if (u_fit > 0.) {
    v_patternUV *= (patternBoxNoFitBoxWidth / v_patternBoxSize.x);
  }
  v_patternUV /= u_scale;
  v_patternUV = graphicRotation * v_patternUV;
  v_patternUV += boxOrigin / patternBoxScale;
  v_patternUV -= boxOrigin;
  // x100 is a default multiplier between vertex and fragmant shaders
  // we use it to avoid UV presision issues
  v_patternUV *= .01;

  // ===================================================

  vec2 imageBoxSize;
  if (u_fit == 1.) { // contain
    imageBoxSize.x = min(u_resolution.x / u_imageAspectRatio, u_resolution.y) * u_imageAspectRatio;
  } else if (u_fit == 2.) { // cover
    imageBoxSize.x = max(u_resolution.x / u_imageAspectRatio, u_resolution.y) * u_imageAspectRatio;
  } else {
    imageBoxSize.x = min(10.0, 10.0 / u_imageAspectRatio * u_imageAspectRatio);
  }
  imageBoxSize.y = imageBoxSize.x / u_imageAspectRatio;
  vec2 imageBoxScale = u_resolution.xy / imageBoxSize;

  v_imageUV = uv;
  v_imageUV *= imageBoxScale;
  v_imageUV += boxOrigin * (imageBoxScale - 1.);
  v_imageUV += graphicOffset;
  v_imageUV /= u_scale;
  v_imageUV.x *= u_imageAspectRatio;
  v_imageUV = graphicRotation * v_imageUV;
  v_imageUV.x /= u_imageAspectRatio;

  v_imageUV += .5;
  v_imageUV.y = 1. - v_imageUV.y;
}`,O=E;function k(e,t,n){let r=e.createShader(t);if(!r)throw Error(`metal-fx: gl.createShader returned null`);if(e.shaderSource(r,n),e.compileShader(r),!e.getShaderParameter(r,e.COMPILE_STATUS)){let t=e.getShaderInfoLog(r);throw e.deleteShader(r),Error(`metal-fx: shader compile failed: ${t??`(no info log)`}`)}return r}function A(e,t,n){let r=e.createProgram();if(!r)throw Error(`metal-fx: gl.createProgram returned null`);if(e.attachShader(r,t),e.attachShader(r,n),e.linkProgram(r),!e.getProgramParameter(r,e.LINK_STATUS)){let t=e.getProgramInfoLog(r);throw e.deleteProgram(r),Error(`metal-fx: program link failed: ${t??`(no info log)`}`)}return r}var j=140,M=40,N=1.6,P=1.3,F=null,I=null;function L(){var e;if(I!==null)return I;if(typeof document>`u`)return I=!1;try{let t=document.createElement(`canvas`).getContext(`webgl2`);I=!!t,(e=t?.getExtension(`WEBGL_lose_context`))==null||e.loseContext()}catch{I=!1}return I}var R=null;function z(e){R=e}var B=[`u_resolution`,`u_time`,`u_pixelRatio`,`u_colorBack`,`u_colorTint`,`u_repetition`,`u_softness`,`u_shiftRed`,`u_shiftBlue`,`u_distortion`,`u_contour`,`u_angle`,`u_shape`,`u_isImage`,`u_image`,`u_originX`,`u_originY`,`u_worldWidth`,`u_worldHeight`,`u_fit`,`u_scale`,`u_rotation`,`u_offsetX`,`u_offsetY`,`u_imageAspectRatio`];function ee(e){e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA);let t=A(e,k(e,e.VERTEX_SHADER,D),k(e,e.FRAGMENT_SHADER,O));e.useProgram(t);let n=e.createBuffer();if(!n)throw Error(`metal-fx: gl.createBuffer returned null`);e.bindBuffer(e.ARRAY_BUFFER,n),e.bufferData(e.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),e.STATIC_DRAW);let r=e.getAttribLocation(t,`a_position`);e.enableVertexAttribArray(r),e.vertexAttribPointer(r,2,e.FLOAT,!1,0,0);let i={};for(let n of B)i[n]=e.getUniformLocation(t,n);let a=e.createTexture();return a&&(e.activeTexture(e.TEXTURE0),e.bindTexture(e.TEXTURE_2D,a),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array([0,0,0,255])),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.LINEAR),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_S,e.CLAMP_TO_EDGE),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_WRAP_T,e.CLAMP_TO_EDGE),i.u_image&&e.uniform1i(i.u_image,0)),{program:t,buffer:n,uniforms:i,dummyTexture:a}}function te(){if(F)return F;let e=Math.min(h,typeof window<`u`&&window.devicePixelRatio||1),t=Math.round(m*e),n=typeof OffscreenCanvas<`u`,r,i;if(n)r=new OffscreenCanvas(t,t),i=r.getContext(`webgl2`,{alpha:!0,premultipliedAlpha:!0,antialias:!1});else{let e=document.createElement(`canvas`);e.width=t,e.height=t,i=e.getContext(`webgl2`,{alpha:!0,premultipliedAlpha:!0,antialias:!1,preserveDrawingBuffer:!0}),r=e}if(!i)throw Error(`metal-fx: WebGL2 not supported`);let{program:a,buffer:o,uniforms:s,dummyTexture:c}=ee(i);return r.addEventListener(`webglcontextlost`,e=>{e.preventDefault(),F&&(F.contextLost=!0)},!1),r.addEventListener(`webglcontextrestored`,()=>{if(!F)return;let e=ee(F.gl);F.program=e.program,F.buffer=e.buffer,F.uniforms=e.uniforms,F.dummyTexture=e.dummyTexture,F.presetDirty=!0,F.contextLost=!1,R?.()},!1),F={glCanvas:r,gl:i,program:a,buffer:o,uniforms:s,dummyTexture:c,preset:T.chromatic.modes.dark,presetDirty:!0,contextLost:!1,useOffscreen:n,frameBitmap:null,startMs:performance.now(),pausedMs:0,pausedAtMs:null,rafId:0,dpr:e,instances:new Set,frameCount:0,glowQueue:[],glowIdx:0,glowSkip:0,glowPixels:new Uint8Array(t*t*4),glowPixelsW:t,glowPixelsH:t},F}function ne(){var e;if(!F)return;let{gl:t,program:n,buffer:r,frameBitmap:i,dummyTexture:a}=F;try{i?.close(),t.deleteBuffer(r),t.deleteProgram(n),a&&t.deleteTexture(a),(e=t.getExtension(`WEBGL_lose_context`))==null||e.loseContext()}catch{}F=null}var V=0;function re(){if(!F)return;let e=performance.now();if(e-V<d)return;V=e;let{gl:t,glCanvas:n}=F,r=n.width,i=n.height;(F.glowPixelsW!==r||F.glowPixelsH!==i)&&(F.glowPixelsW=r,F.glowPixelsH=i,F.glowPixels=new Uint8Array(r*i*4)),t.readPixels(0,0,r,i,t.RGBA,t.UNSIGNED_BYTE,F.glowPixels)}var ie={bx:0,by:0};function ae(e,t,n){if(!F)return ie.bx=0,ie.by=0,ie;let{glCanvas:r}=F,i=r.width,a=r.height,o=e.dpr,s=e.cssWidth*o,c=e.cssHeight*o,l=j*o,u=M*o,d=i/l*s/e.shaderScale,f=a/u*c/e.shaderScale;d>i&&(d=i),f>a&&(f=a);let p=(i-d)/2,m=(a-f)/2,h=p+t/e.cssWidth*d,g=m+n/e.cssHeight*f;return ie.bx=Math.round(h),ie.by=Math.round(a-1-g),ie}var H={r:0,g:0,b:0,lum:0,count:0};function U(e,t,n,r,i,a){let o=Math.max(1,a|0),s=Math.max(0,r-o),c=Math.min(t,r+o+1),l=Math.max(0,i-o),u=Math.min(n,i+o+1);H.r=0,H.g=0,H.b=0,H.lum=0,H.count=0;for(let n=l;n<u;n++){let r=n*t;for(let t=s;t<c;t++){let n=(r+t)*4;H.r+=e[n],H.g+=e[n+1],H.b+=e[n+2],H.lum+=(.2126*e[n]+.7152*e[n+1]+.0722*e[n+2])/255,H.count++}}return H}var W={r:255,g:255,b:255};function G(e,t,n,r){if(!F)return 0;let i=ae(e,t,n),a=U(F.glowPixels,F.glowPixelsW,F.glowPixelsH,i.bx,i.by,r);return a.count>0?a.lum/a.count:0}function oe(e,t,n,r){if(!F)return W.r=255,W.g=255,W.b=255,W;let i=ae(e,t,n),a=U(F.glowPixels,F.glowPixelsW,F.glowPixelsH,i.bx,i.by,r);return a.count===0?(W.r=255,W.g=255,W.b=255,W):(W.r=a.r/a.count,W.g=a.g/a.count,W.b=a.b/a.count,W)}function se(e,t,n,r){if(!F)return W.r=255,W.g=255,W.b=255,W;let i=ae(e,t,n),{glowPixels:a,glowPixelsW:o,glowPixelsH:s}=F,c=Math.max(1,r|0),l=Math.max(0,i.bx-c),u=Math.min(o,i.bx+c+1),d=Math.max(0,i.by-c),f=Math.min(s,i.by+c+1),p=-1;W.r=255,W.g=255,W.b=255;for(let e=d;e<f;e++){let t=e*o;for(let e=l;e<u;e++){let n=(t+e)*4,r=a[n],i=a[n+1],o=a[n+2],s=Math.max(r,i,o),c=(s>0?(s-Math.min(r,i,o))/s:0)*(.35+s/255*.65);c>p&&(p=c,W.r=r,W.g=i,W.b=o)}}return W}var K={r:255,g:255,b:255,lum:0};function ce(e,t,n,r){if(K.r=255,K.g=255,K.b=255,K.lum=0,!F)return K;let i=ae(e,t,n),{glowPixels:a,glowPixelsW:o,glowPixelsH:s}=F,c=Math.max(1,r|0),l=Math.max(0,i.bx-c),u=Math.min(o,i.bx+c+1),d=Math.max(0,i.by-c),f=Math.min(s,i.by+c+1);for(let e=d;e<f;e++){let t=e*o;for(let e=l;e<u;e++){let n=(t+e)*4,r=(.2126*a[n]+.7152*a[n+1]+.0722*a[n+2])/255;r>K.lum&&(K.lum=r,K.r=a[n],K.g=a[n+1],K.b=a[n+2])}}return K}var q=14,le=1.5,ue={x:0,y:0};function J(e=512){return{xy:new Float32Array(e*2),n:0}}function Y(e,t,n,r,i,a,o=J()){i=Math.max(0,Math.min(i,Math.min(n,r)/2));let s=60+Math.ceil(2*(n+r)/le)+8;o.xy.length<s*2&&(o.xy=new Float32Array(s*2));let c=o.xy,l=0,u=(e,t)=>{a?(a(e,t,ue),c[l*2]=ue.x,c[l*2+1]=ue.y):(c[l*2]=e,c[l*2+1]=t),l++},d=(e,t,n,r)=>{let i=Math.hypot(n-e,r-t),a=Math.max(1,Math.ceil(i/le));for(let i=0;i<a;i++){let o=i/a;u(e+(n-e)*o,t+(r-t)*o)}},f=(e,t,n,r)=>{for(let a=0;a<=q;a++){let o=n+(r-n)*(a/q);u(e+i*Math.cos(o),t+i*Math.sin(o))}};return d(e+i,t,e+n-i,t),f(e+n-i,t+i,-Math.PI/2,0),d(e+n,t+i,e+n,t+r-i),f(e+n-i,t+r-i,0,Math.PI/2),d(e+n-i,t+r,e+i,t+r),f(e+i,t+r-i,Math.PI/2,Math.PI),d(e,t+r-i,e,t+i),f(e+i,t+i,Math.PI,1.5*Math.PI),o.n=l,o}z(()=>{F&&F.instances.size>0&&F.pausedAtMs===null&&Be()}),typeof document<`u`&&document.addEventListener(`visibilitychange`,()=>{!F||F.pausedAtMs!==null||F.contextLost||(document.hidden?Ve():F.instances.size>0&&Be())});function de(e){let t=te(),n=e.hostCanvas.getContext(`2d`,{alpha:!0});if(!n)throw Error(`metal-fx: canvas 2D context unavailable`);let r=e.scale??1,i={canvas:e.hostCanvas,ctx:n,cssWidth:e.cssWidth,cssHeight:e.cssHeight,cornerRadius:e.cornerRadius,kind:e.kind,ringCssPx:e.ringCssPx??(e.kind===`circle`?2:1)*r,shaderScale:e.shaderScale??(e.kind===`circle`?P:N)*r,opacityMul:e.opacityMul??1,glowGain:e.glowGain??1,visible:!0,paused:e.paused??!1,everCopied:!1,frozen:null,dpr:typeof window<`u`&&window.devicePixelRatio||1,scale:r,onAfterFrame:e.onAfterFrame,onComposite:e.onComposite,onFirstCopy:e.onFirstCopy,mask:e.mask??null,deform:null,deformLayers:null,overscan:0,cursorLight:null,glowFast:!1,rawCanvas:null,wantRaw:!1,ringCanvas:null,wantRing:!1};return Ae(i),t.instances.add(i),t.rafId===0&&t.pausedAtMs===null&&Be(),i}function fe(e){if(!F)return;F.instances.delete(e);let t=F.glowQueue.indexOf(e);t!==-1&&F.glowQueue.splice(t,1),F.instances.size===0&&(Ve(),ne())}function pe(e){F&&(F.glowQueue.includes(e)||F.glowQueue.push(e))}function me(e){if(!F)return;let t=F.glowQueue.indexOf(e);t!==-1&&F.glowQueue.splice(t,1)}function he(e,t){let n=!1;t.mask!==void 0&&(e.mask=t.mask),t.cssWidth!==void 0&&t.cssWidth!==e.cssWidth&&(e.cssWidth=t.cssWidth,n=!0),t.cssHeight!==void 0&&t.cssHeight!==e.cssHeight&&(e.cssHeight=t.cssHeight,n=!0),t.cornerRadius!==void 0&&(e.cornerRadius=t.cornerRadius),t.scale!==void 0&&(e.scale=t.scale),t.kind!==void 0&&t.kind!==e.kind&&(e.kind=t.kind,t.shaderScale===void 0&&(e.shaderScale=(t.kind===`circle`?P:N)*e.scale),t.ringCssPx===void 0&&(e.ringCssPx=(t.kind===`circle`?2:1)*e.scale)),t.shaderScale!==void 0&&(e.shaderScale=t.shaderScale),t.ringCssPx!==void 0&&(e.ringCssPx=t.ringCssPx),t.opacityMul!==void 0&&(e.opacityMul=t.opacityMul),t.glowGain!==void 0&&(e.glowGain=t.glowGain),t.paused!==void 0&&t.paused!==e.paused&&(e.paused=t.paused,t.paused?Pe(e):e.frozen=null,!t.paused&&F&&F.rafId===0&&F.pausedAtMs===null&&!F.contextLost&&Be()),n&&Ae(e)}function ge(e,t){e.visible=t,t&&F&&F.rafId===0&&F.pausedAtMs===null&&!F.contextLost&&Be()}function _e(e,t,n=null,r=0){let i=be(e);if(!i)return!1;i.deform=t,i.deformLayers=t?n:null;let a=t?Math.max(0,Math.round(r)):0;return a!==i.overscan&&(i.overscan=a,Ae(i)),Fe(i),!0}function ve(e){return(typeof window<`u`&&window.devicePixelRatio||1)!==e.dpr&&(Ae(e),Fe(e),!0)}function ye(e){let t=be(e);t&&Fe(t)}function be(e){if(!F)return null;for(let t of F.instances)if(t.canvas===e)return t;return null}var xe=null;function Se(e,t){let n=te();n.preset=xe??T[e].modes[t],n.presetDirty=!0}function Ce(e){let t=te();xe=e,e&&(t.preset=e,t.presetDirty=!0)}function we(){return F?{...F.preset}:null}function Te(){!F||F.pausedAtMs!==null||(F.pausedAtMs=performance.now(),Ve())}function Ee(){!F||F.pausedAtMs===null||(F.pausedMs+=performance.now()-F.pausedAtMs,F.pausedAtMs=null,F.instances.size>0&&Be())}var De=null;function Oe(e){De=e}function ke(e,t){!De||!F||!e.visible||e.paused||F.glowQueue.includes(e)&&(e.glowFast=!!De(e,t))}function Ae(e){e.dpr=typeof window<`u`&&window.devicePixelRatio||1;let t=e.overscan,n=Math.max(1,Math.round((e.cssWidth+2*t)*e.dpr)),r=Math.max(1,Math.round((e.cssHeight+2*t)*e.dpr));e.canvas.width!==n&&(e.canvas.width=n),e.canvas.height!==r&&(e.canvas.height=r);let i=e.canvas.style;t>0?(i.left=`${-t}px`,i.top=`${-t}px`,i.width=`calc(100% + ${2*t}px)`,i.height=`calc(100% + ${2*t}px)`,i.borderRadius=`0`):i.left!==``&&(i.left=``,i.top=``,i.width=`100%`,i.height=`100%`,i.borderRadius=``)}function je(e){let{ctx:t,dpr:n,canvas:r}=e,i=e.ringCssPx*n,a=r.width,o=r.height,s=Math.max(0,(e.cornerRadius-e.ringCssPx)*n);t.save(),t.globalCompositeOperation=`destination-out`,t.fillStyle=`#000`,t.beginPath(),t.roundRect(i,i,a-2*i,o-2*i,s),t.fill(),t.restore()}var Me=J();function Ne(e,t,n,r,i,a,o,s){let{xy:c,n:l}=Y(t,n,r,i,a,o,Me);e.beginPath();for(let t=0;t<l;t++)t===0?e.moveTo(c[0]*s,c[1]*s):e.lineTo(c[t*2]*s,c[t*2+1]*s);e.closePath()}function Pe(e){if(!F)return null;let t=F.frameBitmap??F.glCanvas,n=F.glCanvas.width,r=F.glCanvas.height;if(n<1||r<1)return null;let i=e.frozen;i||(i=document.createElement(`canvas`),e.frozen=i),(i.width!==n||i.height!==r)&&(i.width=n,i.height=r);let a=i.getContext(`2d`);return a?(a.clearRect(0,0,n,r),a.drawImage(t,0,0),i):(e.frozen=null,null)}function Fe(e){var t,n;if(!F)return;let r=(e.paused?e.frozen??Pe(e):null)??F.frameBitmap??F.glCanvas,i=e.dpr,a=e.canvas.width,o=e.canvas.height;if(a<1||o<1)return;let s=Math.max(1,Math.round(e.cssWidth*i)),c=Math.max(1,Math.round(e.cssHeight*i)),l=e.overscan*i,u=r.width,d=r.height,f=j*i,p=M*i,m=u/f*s/e.shaderScale,h=d/p*c/e.shaderScale;m>u&&(m=u),h>d&&(h=d);let g=Math.max(0,(u-m)/2),_=Math.max(0,(d-h)/2),v=e.opacityMul*F.preset.shaderOpacity,y=e.ctx;y.clearRect(0,0,a,o);let b=e.deform;if(e.mask){if(v<1&&(y.globalAlpha=v),y.drawImage(r,g,_,m,h,0,0,a,o),v<1&&(y.globalAlpha=1),e.wantRaw){let t=e.rawCanvas;t||(t=document.createElement(`canvas`),e.rawCanvas=t),(t.width!==a||t.height!==o)&&(t.width=a,t.height=o);let n=t.getContext(`2d`);n&&(n.clearRect(0,0,a,o),n.drawImage(e.canvas,0,0))}y.save(),y.globalCompositeOperation=`destination-in`,y.fillStyle=`#000`,e.mask(y,a,o,i),y.restore(),y.globalCompositeOperation=`source-over`}else if(!b)v<1&&(y.globalAlpha=v),y.drawImage(r,g,_,m,h,0,0,a,o),v<1&&(y.globalAlpha=1),je(e);else{let t=e.cssWidth,n=e.cssHeight,f=e.cornerRadius,p=e.ringCssPx,g=e.deformLayers;y.save(),y.translate(l,l);let _=s/m,x=c/h,S=Math.min(u,m*(s+2*l)/s),C=Math.min(d,h*(c+2*l)/c),w=Math.max(0,(u-S)/2),T=Math.max(0,(d-C)/2),E=S*_,D=C*x;if(v<1&&(y.globalAlpha=v),y.drawImage(r,w,T,S,C,s/2-E/2,c/2-D/2,E,D),v<1&&(y.globalAlpha=1),y.globalCompositeOperation=`destination-in`,Ne(y,0,0,t,n,f,b,i),y.fillStyle=`#000`,y.fill(),y.globalCompositeOperation=`destination-out`,Ne(y,p,p,t-2*p,n-2*p,Math.max(0,f-p),b,i),y.fill(),e.wantRing){let u=e.ringCanvas;u||(u=document.createElement(`canvas`),e.ringCanvas=u),(u.width!==a||u.height!==o)&&(u.width=a,u.height=o);let d=u.getContext(`2d`);d&&(d.setTransform(1,0,0,1,0,0),d.globalCompositeOperation=`source-over`,d.clearRect(0,0,a,o),d.translate(l,l),v<1&&(d.globalAlpha=v),d.drawImage(r,w,T,S,C,s/2-E/2,c/2-D/2,E,D),d.globalAlpha=1,d.globalCompositeOperation=`destination-out`,Ne(d,p,p,t-2*p,n-2*p,Math.max(0,f-p),b,i),d.fillStyle=`#000`,d.fill(),d.globalCompositeOperation=`source-over`,d.setTransform(1,0,0,1,0,0))}if(g!=null&&g.hairline){let e=g.hairline;y.globalCompositeOperation=`destination-over`,Ne(y,e.inset,e.inset,t-2*e.inset,n-2*e.inset,Math.max(0,f-e.inset),b,i),y.lineWidth=e.width*i,y.strokeStyle=e.color,y.stroke()}if(g!=null&&g.fill&&(y.globalCompositeOperation=`destination-over`,Ne(y,0,0,t,n,f,b,i),y.fillStyle=g.fill,y.fill()),g!=null&&g.rim){let e=g.rim;y.globalCompositeOperation=`source-over`,y.save(),Ne(y,0,0,t,n,f,b,i),y.clip();let r=e.inset+e.width/2;Ne(y,r,r,t-2*r,n-2*r,Math.max(0,f-r),b,i),y.lineWidth=e.width*i,y.strokeStyle=e.color,y.stroke(),y.restore()}y.restore(),y.globalCompositeOperation=`source-over`}if((t=e.onComposite)==null||t.call(e),e.onFirstCopy){let t=e.onFirstCopy;e.onFirstCopy=void 0,t()}(n=e.onAfterFrame)==null||n.call(e)}function Ie(){if(!F)return;let{gl:e,uniforms:t,preset:n,glCanvas:r,dpr:i}=F;t.u_resolution&&e.uniform2f(t.u_resolution,r.width,r.height),t.u_pixelRatio&&e.uniform1f(t.u_pixelRatio,i),t.u_colorBack&&e.uniform4fv(t.u_colorBack,o(n.colorBack)),t.u_colorTint&&e.uniform4fv(t.u_colorTint,o(n.colorTint)),t.u_repetition&&e.uniform1f(t.u_repetition,n.repetition),t.u_softness&&e.uniform1f(t.u_softness,n.softness),t.u_shiftRed&&e.uniform1f(t.u_shiftRed,n.shiftRed),t.u_shiftBlue&&e.uniform1f(t.u_shiftBlue,n.shiftBlue),t.u_distortion&&e.uniform1f(t.u_distortion,n.distortion),t.u_contour&&e.uniform1f(t.u_contour,n.contour),t.u_angle&&e.uniform1f(t.u_angle,n.angle),t.u_shape&&e.uniform1f(t.u_shape,n.shape),t.u_isImage&&e.uniform1i(t.u_isImage,0),t.u_imageAspectRatio&&e.uniform1f(t.u_imageAspectRatio,1),t.u_originX&&e.uniform1f(t.u_originX,n.originX),t.u_originY&&e.uniform1f(t.u_originY,n.originY),t.u_worldWidth&&e.uniform1f(t.u_worldWidth,n.worldWidth),t.u_worldHeight&&e.uniform1f(t.u_worldHeight,n.worldHeight),t.u_fit&&e.uniform1f(t.u_fit,n.fit),t.u_scale&&e.uniform1f(t.u_scale,n.scale),t.u_rotation&&e.uniform1f(t.u_rotation,n.rotation),t.u_offsetX&&e.uniform1f(t.u_offsetX,n.offsetX),t.u_offsetY&&e.uniform1f(t.u_offsetY,n.offsetY),F.presetDirty=!1}function Le(e){if(!F)return;let{gl:t,uniforms:n,preset:r,glCanvas:i}=F,a=(e-F.startMs-F.pausedMs)/1e3*r.speed;t.viewport(0,0,i.width,i.height),t.clearColor(0,0,0,0),t.clear(t.COLOR_BUFFER_BIT),F.presetDirty&&Ie(),n.u_time&&t.uniform1f(n.u_time,a),t.drawArrays(t.TRIANGLES,0,6),F.frameCount++}var Re=0;function ze(e){var t;if(!F)return;if(F.contextLost){F.rafId=0;return}let n=!1;for(let e of F.instances)if(e.visible&&(!e.paused||!e.everCopied)){n=!0;break}if(!n){F.rafId=0;return}if(F.rafId=requestAnimationFrame(ze),e-Re<l){if(De)for(let t of F.glowQueue)t.glowFast&&t.visible&&!t.paused&&(t.glowFast=!!De(t,e));return}Re=e,Le(e),re(),F.useOffscreen&&((t=F.frameBitmap)==null||t.close(),F.frameBitmap=F.glCanvas.transferToImageBitmap());for(let e of F.instances)e.visible&&(e.paused&&e.everCopied||(Fe(e),e.everCopied=!0));if(De&&F.glowQueue.length>0&&++F.glowSkip%f===0)for(let t of F.glowQueue)t.visible&&!t.paused&&(t.glowFast=!!De(t,e))}function Be(){!F||F.rafId!==0||(F.rafId=requestAnimationFrame(ze))}function Ve(){F&&(F.rafId!==0&&cancelAnimationFrame(F.rafId),F.rafId=0)}var He={linear:e=>e,smoothstep:e=>e*e*(3-2*e)};function Ue(e,t,n,r=He.linear){return{from:e,to:t,dur:n,ease:r,startMs:-1,val:e,done:!1}}function We(e,t){e.startMs=t,e.val=e.from,e.done=!1}function Ge(e,t){if(e.done||e.startMs<0)return e.val;let n=Math.min(1,(t-e.startMs)/e.dur);return e.val=e.from+(e.to-e.from)*e.ease(n),n>=1&&(e.done=!0),e.val}var Ke=new Set([`haloHalfLen`,`extraHalfLen`,`haloStrokeXl`,`haloStrokeLg`,`haloStrokeMd`,`haloStrokeSm`,`haloBlurXl`,`haloBlurLg`,`haloBlurMd`,`haloBlurSm`,`haloOpXl`,`haloOpLg`,`haloOpMd`,`haloOpSm`,`extraStrokeOuter`,`extraStrokeCore`,`extraBlurOuter`,`extraBlurCore`,`extraFadeR`,`extraOpOuter`]),qe=Object.freeze({haloOpMul:2,extraIntensity:3.51,peakOp:.85,baseOp:.34,inset:1.5,extraOutward:1,wanderRange:15,wanderLerp:.0075,fadeRate:.00875,lumLo:.08,lumHi:.32,minDwellMs:1500,relocFadeMs:300,relocFadeOutMs:450,pointGain:2.5,haloHalfLen:7.8,extraHalfLen:9.13952/3,haloStrokeXl:26.4,haloStrokeLg:15.6,haloStrokeMd:7.2,haloStrokeSm:3,haloBlurXl:8.4,haloBlurLg:4.8,haloBlurMd:2.1,haloBlurSm:.9,haloOpXl:.385,haloOpLg:.595,haloOpMd:.7,haloOpSm:.7,extraStrokeOuter:4/3,extraStrokeCore:2/3,extraBlurOuter:2/3,extraBlurCore:1.35/3,extraFadeR:13/3,extraOpOuter:.85}),X={...qe},Je=new Set;function Ye(e){let t=!1;for(let n of Object.keys(e)){let r=e[n];r===void 0||X[n]===r||(X[n]=r,Ke.has(n)&&(t=!0))}for(let e of Je)e(t)}function Xe(){Ye({...qe})}function Ze(e){return Je.add(e),()=>{Je.delete(e)}}var Qe=Object.freeze({enabled:!0,reach:56,fadeMs:200,cursor:!0,cursorDistance:186,cursorStrength:3.35,cursorDiffuse:1.4,cursorFalloff:37,cursorDepth:.4,cursorEdge:0,cursorReach:11.5,cursorBlur:.5,cursorZoom:3,spill:!1,spillRadius:48,spillStrength:.55,spillOffset:.35,spillLumGain:.7,spillSaturation:1.3,spillInside:.5,spillBlur:0,catchLight:!1,catchFollow:.25,catchGain:1}),$e={...Qe};function et(e){Object.assign($e,e),!$e.spill&&jt&&bn(),$e.cursor||_n(),qt()}function tt(){et({...Qe})}var nt=null,rt=null,it=0;function at(){let e=window.devicePixelRatio||1;return it>0?it/e:1}function ot(e,t){if(!Yt||!nt)return;let n=at(),r=(e-nt.hotX*n).toFixed(2),i=(t-nt.hotY*n).toFixed(2);Yt.style.transform=n===1?`translate3d(${r}px,${i}px,0)`:`translate3d(${r}px,${i}px,0) scale(${n.toFixed(4)})`}var st=!1,ct=0,lt=0,ut=null,dt={x:0,y:0},ft=null,pt=0;function mt(e,t,n,r,i){if(ft&&pt===n&&ft.length===r*i)return ft;let a=document.createElement(`canvas`);a.width=r,a.height=i;let o=a.getContext(`2d`,{willReadFrequently:!0});if(!o)return null;o.scale(n,n),o.drawImage(e,0,0,t.width,t.height);let s=o.getImageData(0,0,r,i).data,c=new Uint8ClampedArray(r*i);for(let e=0,t=3;e<c.length;e++,t+=4)c[e]=s[t]>=128?255:0;return ft=c,pt=n,c}function ht(e,t,n,r){let i=e.getImageData(0,0,t,n),a=i.data;for(let e=0,i=0,o=3;e<n;e++)for(let n=0;n<t;n++,i++,o+=4){let t=a[o];if(t===0)continue;let s=r(n,e,i);a[o]=s>=1?t:s<=0?0:t*s}e.putImageData(i,0,0)}function gt(e,t){let n=document.createElement(`canvas`);n.width=Math.ceil(t.width*2),n.height=Math.ceil(t.height*2);let r=n.getContext(`2d`,{willReadFrequently:!0});if(!r)return;r.drawImage(e,0,0,n.width,n.height);let i=r.getImageData(0,0,n.width,n.height).data,a=[],o=0,s=0,c=0;for(let e=0;e<n.height;e++)for(let t=0;t<n.width;t++){if(i[(e*n.width+t)*4+3]<128)continue;let r=(t+.5)/2,l=(e+.5)/2;a.push(r,l),o+=r,s+=l,c++}if(c===0)return;dt.x=t.centerX??o/c,dt.y=t.centerY??s/c;let l=new Float32Array(a.length);for(let e=0;e<a.length;e+=2)l[e]=a[e]-dt.x,l[e+1]=a[e+1]-dt.y;ut=l;let u=document.createElement(`canvas`);u.width=n.width,u.height=n.height;let d=u.getContext(`2d`);if(d){let e=d.createImageData(n.width,n.height);for(let t=3;t<i.length;t+=4)i[t]>=128&&(e.data[t-3]=255,e.data[t-2]=255,e.data[t-1]=255,e.data[t]=255);d.putImageData(e,0,0)}}function _t(e,t){if(!ut)return 0;let n=-1/0;for(let r=0;r<ut.length;r+=2){let i=ut[r]*e+ut[r+1]*t;i>n&&(n=i)}return n===-1/0?0:n}function vt(e){if(nt=e,rt=null,ut=null,ft=null,st=!1,ct=0,lt=0,it=(typeof window<`u`&&window.devicePixelRatio||1)>=1.5?2:1,_n(),!e||typeof Image>`u`)return;let t=new Image;t.decoding=`async`,t.onload=()=>{nt===e&&(gt(t,e),rt=t,qt())},t.src=e.src}var yt=0,bt=!1,xt=0,St=0,Ct=NaN,wt=NaN,Tt=0,Et=0,Dt=0,Ot=0,Z=null,Q={d:0,nx:0,ny:0,k:1,left:0,top:0},kt={x:0,y:0},At={r:255,g:255,b:255},jt=null,Mt=``,Nt=-1,Pt=-1,Ft=!1;function It(){yt++,Bt()}function Lt(){yt=Math.max(0,yt-1),yt===0&&Vt()}var Rt=e=>typeof window.matchMedia==`function`&&window.matchMedia(e).matches;function zt(){if(st||performance.now()<ct||!nt||!rt||Rt(`(prefers-reduced-motion: reduce)`)||Rt(`(forced-colors: active)`)||!Rt(`(pointer: fine)`)||!Rt(`(hover: hover)`))return!1;let e=window.visualViewport;return!(e&&Math.abs(e.scale-1)>.001)}function Bt(){bt||yt===0||typeof document>`u`||Rt(`(pointer: fine)`)&&(bt=!0,document.addEventListener(`pointermove`,Wt,{passive:!0}),document.addEventListener(`pointerleave`,Kt),document.addEventListener(`pointercancel`,Kt),document.addEventListener(`keydown`,Gt,{passive:!0}),document.addEventListener(`visibilitychange`,Kt),window.addEventListener(`blur`,Kt))}function Vt(){bt&&(bt=!1,document.removeEventListener(`pointermove`,Wt),document.removeEventListener(`pointerleave`,Kt),document.removeEventListener(`pointercancel`,Kt),document.removeEventListener(`keydown`,Gt),document.removeEventListener(`visibilitychange`,Kt),window.removeEventListener(`blur`,Kt),xt!==0&&(cancelAnimationFrame(xt),xt=0),Z&&=(Z.cursorLight=null,null),Dt=0,Ot=0,jt&&(jt.remove(),jt=null,Mt=``,Nt=-1,Pt=-1,Ft=!1),_n(),Yt&&=(Yt.remove(),null))}var Ht=!0,Ut=!1;function Wt(e){Ht=e.pointerType===`mouse`||e.pointerType===``,Ut=!1,Ct=Tt=e.clientX,wt=Et=e.clientY,rn&&Yt&&(Ht&&hn(Ct,wt)?ot(Ct,wt):_n()),qt()}function Gt(){Ut=!0,_n()}function Kt(){Ct=wt=NaN,qt()}function qt(){!bt||xt!==0||(St=performance.now(),xt=requestAnimationFrame(xn))}function Jt(e,t,n,r,i,a,o){let s=a===`circle`?Math.min(n,r)/2:Math.max(0,Math.min(i,Math.min(n,r)/2)),c=n/2,l=r/2,u=Math.max(0,n/2-s),d=Math.max(0,r/2-s),f=Math.max(-u,Math.min(u,e-c)),p=Math.max(-d,Math.min(d,t-l)),m=e-c-f,h=t-l-p,g=Math.hypot(m,h);if(g>1e-6)return o.x=c+f+m/g*s,o.y=l+p+h/g*s,g-s;let _=e,v=n-e,y=t,b=r-t,x=Math.min(_,v,y,b);return x===_?(o.x=0,o.y=t):x===v?(o.x=n,o.y=t):x===y?(o.x=e,o.y=0):(o.x=e,o.y=r),-x}var Yt=null,Xt=null,Zt=null,$=null,Qt=null,$t=!1,en=0,tn=0,nn=0,rn=!1,an=!1,on=``,sn=null,cn=``,ln=/^(INPUT|TEXTAREA|SELECT)$/,un=new WeakMap,dn=0,fn=null;function pn(e){let t=e;for(;t&&t!==document.body;){if(ln.test(t.tagName)||t.isContentEditable)return!0;t=t.parentElement}return!1}function mn(){if(Yt)return!0;let e=document.createElement(`div`);e.className=`metal-fx-cursor`,e.setAttribute(`aria-hidden`,`true`),e.style.cssText=`position:fixed;left:0;top:0;pointer-events:none;z-index:2147483001;will-change:transform;transform-origin:0 0;display:none`;let t=document.createElement(`canvas`);t.style.display=`block`,e.appendChild(t),document.body.appendChild(e);let n=t.getContext(`2d`),r=document.createElement(`canvas`),i=r.getContext(`2d`);return!n||!i?(e.remove(),!1):(Yt=e,Xt=t,Zt=n,$=r,Qt=i,!0)}function hn(e,t,n=!1){let r=performance.now();if(!n&&an&&r-dn<12)return!0;dn=r;let i=document.elementFromPoint(e,t);if(!i)return gn(),!1;if(i===fn&&an)return!0;fn=i;let a=un.get(i);if(a===void 0){if(a=!pn(i),a){let e=getComputedStyle(i).cursor;a=e===`auto`||e==="default"||e===`none`}un.set(i,a)}if(!a)return gn(),!1;if(!an){let e=document.documentElement;on=e.style.cursor,e.style.cursor=`none`,an=!0}return i!==sn&&(sn&&(sn.style.cursor=cn,sn=null,cn=``),getComputedStyle(i).cursor!==`none`&&(sn=i,cn=i.style.cursor,i.style.cursor=`none`)),!0}function gn(){sn&&(sn.isConnected&&(sn.style.cursor=cn),sn=null,cn=``),an&&(document.documentElement.style.cursor=on,an=!1,on=``),fn=null,un=new WeakMap}function _n(){gn(),Yt&&rn&&(Yt.style.display=`none`,rn=!1)}function vn(e,t,n){if(!Zt||!Qt||!Xt||!$||!Yt||!nt||!rt)return;let r=nt,i=Math.min(3,window.devicePixelRatio||1);if((i!==en||r.width!==tn||r.height!==nn)&&(en=i,tn=r.width,nn=r.height,Xt.width=$.width=Math.ceil(r.width*i),Xt.height=$.height=Math.ceil(r.height*i),Xt.style.width=`${r.width}px`,Xt.style.height=`${r.height}px`),!$t&&(Qt=$.getContext(`2d`,{willReadFrequently:!0}),$t=!0,!Qt))return;let a=Zt,o=Qt,s=r.width,c=r.height;a.setTransform(1,0,0,1,0,0),a.clearRect(0,0,Xt.width,Xt.height),a.scale(i,i),a.drawImage(rt,0,0,s,c);let l=Q.left+Q.nx*Q.k,u=Q.top+Q.ny*Q.k,d=Tt-r.hotX+dt.x,f=Et-r.hotY+dt.y,p=l-d,m=u-f,h=Math.hypot(p,m),g=_t(h>.01?p/h:1,h>.01?m/h:0)+t.cursorEdge,_=Math.max(0,h-g),v=Math.max(1,t.cursorFalloff),y=1/(1+_/v*(_/v)),b=e.cssWidth/2,x=e.cssHeight/2,S=b-Q.nx,C=x-Q.ny,w=Math.hypot(S,C)||1,T=e.mask?0:e.ringCssPx*.5+1,E=ce(e,Q.nx+S/w*T,Q.ny+C/w*T,4),D=E.lum,O=E.r,k=E.g,A=E.b,j=t.cursorStrength*y*n,M=t.cursorDiffuse*y*(.5+.5*Math.min(1,D/.5))*n;if(h>.01&&j+M>.005){let n=p/h,l=m/h,u=Math.atan2(l,n),d=Math.max(.1,Math.min(1,t.cursorDepth)),f=dt.x+g*n,_=dt.y+g*l,v=Math.max(1,t.cursorReach);if(o.setTransform(1,0,0,1,0,0),o.clearRect(0,0,$.width,$.height),o.scale(i,i),j>.005){o.save(),o.filter=t.cursorBlur>0?`blur(${t.cursorBlur}px)`:`none`;let r=Math.max(1,t.cursorZoom);o.translate(f,_),o.rotate(u),o.scale(-1,1),o.translate((h-g)*d,0),o.rotate(-u),o.scale(r,r);let a=e.overscan,s=Q.k,c=Math.max(1,Math.ceil(j));o.globalAlpha=Math.min(1,j/c),o.globalCompositeOperation=`lighter`;let p=e.mask&&e.rawCanvas?e.rawCanvas:e.canvas;for(let t=0;t<c;t++)o.drawImage(p,-(Q.nx+a)*s,-(Q.ny+a)*s,(e.cssWidth+2*a)*s,(e.cssHeight+2*a)*s);o.restore();let m=1/i,y=1/v;ht(o,$.width,$.height,(e,t)=>{let r=-(((e+.5)*m-f)*n+((t+.5)*m-_)*l);return r<=0?1:1-r*y})}if(M>.005){let e=Math.max(O,k,A)||1,t=Math.round(O*255/e),r=Math.round(k*255/e),i=Math.round(A*255/e),a=v*1.2,u=o.createLinearGradient(f+.5*n,_+.5*l,f-a*n,_-a*l),d=Math.min(1,M);u.addColorStop(0,`rgba(${t},${r},${i},${d.toFixed(3)})`),u.addColorStop(.45,`rgba(${t},${r},${i},${(d*.4).toFixed(3)})`),u.addColorStop(1,`rgba(${t},${r},${i},0)`),o.globalCompositeOperation=`lighter`,o.fillStyle=u,o.fillRect(0,0,s,c),o.globalCompositeOperation=`source-over`}let y=mt(rt,r,i,$.width,$.height);y&&ht(o,$.width,$.height,(e,t,n)=>y[n]===0?0:1),a.globalCompositeOperation=`lighter`,a.drawImage($,0,0,s,c),a.globalCompositeOperation=`source-over`}ot(Tt,Et),rn||=(Yt.style.display=``,!0)}function yn(){if(jt)return jt;let e=document.createElement(`div`);return e.className=`metal-fx-cursor-spill`,e.setAttribute(`aria-hidden`,`true`),e.style.cssText=`position:fixed;left:0;top:0;pointer-events:none;z-index:2147483000;border-radius:50%;mix-blend-mode:plus-lighter;will-change:transform,opacity;opacity:0;display:none`,document.body.appendChild(e),jt=e,e}function bn(){!jt||!Ft||(jt.style.display=`none`,jt.style.opacity=`0`,Ft=!1)}function xn(e){if(xt=0,!bt)return;let t=performance.now();try{Sn(e)}catch(e){st=!0,_n(),bn(),Z&&=(Z.cursorLight=null,null),typeof console<`u`&&console.warn(`metal-fx: cursor light disabled after error`,e);return}performance.now()-t>6?++lt>=20&&(lt=0,ct=performance.now()+5e3,_n()):lt>0&&lt--}function Sn(e){let t=$e,n=Math.min(.05,Math.max(.001,(e-St)/1e3));St=e;let r=null,i=0,a=0;if(t.enabled&&F&&!Number.isNaN(Ct)){let e=1/0,n=Math.max(1,t.reach),o=t.cursor&&zt()?Math.max(1,t.cursorDistance):0,s=Math.max(n,o);for(let t of F.instances){if(!t.visible||!t.canvas.isConnected)continue;let n=t.canvas.getBoundingClientRect();if(n.width<=0)continue;let i=t.overscan,a=n.width/(t.cssWidth+2*i),o=n.left+i*a,c=n.top+i*a,l=s*a;if(Ct<o-l||Ct>o+t.cssWidth*a+l||wt<c-l||wt>c+t.cssHeight*a+l)continue;let u=Jt((Ct-o)/a,(wt-c)/a,t.cssWidth,t.cssHeight,t.cornerRadius,t.kind,kt),d=Math.abs(u);d<=s&&d<e&&(e=d,r=t,Q.d=u,Q.nx=kt.x,Q.ny=kt.y,Q.k=a,Q.left=o,Q.top=c)}if(r){if(e<=n){let t=1-e/n;i=t*t*(3-2*t)}e<=o&&(a=Math.min(1,(1-e/o)*3)),r.mask&&(Q.nx=r.cssWidth/2,Q.ny=r.cssHeight/2,r.wantRaw=!0)}}let o=1-Math.exp(-(n*1e3)/(Math.max(1,t.fadeMs)/3));if(Dt+=(i-Dt)*o,Ot+=(a-Ot)*o,r&&r!==Z&&(Z&&(Z.cursorLight=null,ke(Z,e)),Z=r),!r&&Dt<.002&&Ot<.002){Dt=0,Ot=0,Z&&=(Z.cursorLight=null,ke(Z,e),null),bn(),_n();return}if(Z){if(t.catchLight){let e=Z.cursorLight??(Z.cursorLight={x:0,y:0,w:0});e.x=Q.nx,e.y=Q.ny,e.w=Dt}else Z.cursorLight&&(Z.cursorLight=null);if(ke(Z,e),t.cursor&&Ot>.002&&Ht&&!Ut&&!Number.isNaN(Ct)&&zt()&&mn()&&hn(Ct,wt)?vn(Z,t,Ot):_n(),t.spill){let e=yn(),n=oe(Z,Q.nx,Q.ny,2),r=G(Z,Q.nx,Q.ny,3),i=Math.max(n.r,n.g,n.b)||1,a=s(n.r*255/i,n.g*255/i,n.b*255/i),[o,l,u]=c(a[0],Math.min(1,a[1]*t.spillSaturation),1);At.r+=(o-At.r)*.15,At.g+=(l-At.g)*.15,At.b+=(u-At.b)*.15;let d=Math.round(At.r/6)*6,f=Math.round(At.g/6)*6,p=Math.round(At.b/6)*6,m=`radial-gradient(closest-side, rgba(${d},${f},${p},1) 0%, rgba(${d},${f},${p},0.35) 45%, rgba(${d},${f},${p},0) 100%)`;m!==Mt&&(Mt=m,e.style.background=m);let h=Math.max(1,t.spillRadius*Q.k);h!==Nt&&(Nt=h,e.style.width=`${(2*h).toFixed(1)}px`,e.style.height=`${(2*h).toFixed(1)}px`),t.spillBlur!==Pt&&(Pt=t.spillBlur,e.style.filter=t.spillBlur>0?`blur(${t.spillBlur}px)`:``);let g=Q.left+Q.nx*Q.k,_=Q.top+Q.ny*Q.k,v=Tt+(g-Tt)*t.spillOffset,y=Et+(_-Et)*t.spillOffset;e.style.transform=`translate3d(${(v-h).toFixed(2)}px,${(y-h).toFixed(2)}px,0)`;let b=Math.min(1,Math.max(0,r/.3)),x=1-t.spillLumGain+t.spillLumGain*b,S=Q.d<0?t.spillInside:1,C=Math.max(0,Math.min(1,t.spillStrength*Dt*x*S));Ft||=(e.style.display=``,!0),e.style.opacity=C.toFixed(3)}else bn();xt=requestAnimationFrame(xn)}}var Cn=new Map;function wn(e,t){let n=Math.sqrt(12*e*e/t+1),r=Math.floor(n);r%2==0&&r--;let i=r+2,a=(12*e*e-t*r*r-4*t*r-3*t)/(-4*r-4),o=Math.round(a),s=[];for(let e=0;e<t;e++)s.push(e<o?r:i);return s}function Tn(e,t,n,r,i){let a=1/(i+i+1);for(let o=0;o<r;o++){let r=o*n,s=0;for(let t=-i;t<=i;t++)s+=e[r+Math.min(n-1,Math.max(0,t))];for(let o=0;o<n;o++){t[r+o]=s*a;let c=r+Math.max(0,o-i),l=r+Math.min(n-1,o+i+1);s+=e[l]-e[c]}}}function En(e,t,n,r,i){let a=1/(i+i+1);for(let o=0;o<n;o++){let s=0;for(let t=-i;t<=i;t++)s+=e[Math.min(r-1,Math.max(0,t))*n+o];for(let c=0;c<r;c++){t[c*n+o]=s*a;let l=Math.max(0,c-i)*n+o,u=Math.min(r-1,c+i+1)*n+o;s+=e[u]-e[l]}}}function Dn(e,t,n,r){if(r<=.05)return e;let i=new Float32Array(e.length),a=e;for(let e of wn(r,3)){let r=(e-1)/2;Tn(a,i,t,n,r),En(i,a,t,n,r)}return a}function On(e,t,n,r,i,a,o){let s=document.createElement(`canvas`);s.width=n,s.height=r;let c=s.getContext(`2d`,{willReadFrequently:!0}),l=new Float32Array(n*r);if(!c)return l;c.scale(i,i),c.strokeStyle=`#fff`,c.lineCap=`round`,c.lineJoin=`round`,c.lineWidth=t,c.beginPath(),c.moveTo(a-e,o),c.lineTo(a+e,o),c.stroke();let u=c.getImageData(0,0,n,r).data;for(let e=0,t=3;e<l.length;e++,t+=4)l[e]=u[t]/255;return l}function kn(e,t,n,r,i){let a=0;for(let t of e)a=Math.max(a,(t.stroke/2+3*t.blur)*n);let o=Math.ceil(a)+1,s=2*t+2*o,c=2*o,l=Math.ceil(s*r),u=Math.ceil(c*r),d=new Float32Array(l*u);for(let i of e){let e=On(t,i.stroke*n,l,u,r,o,o);e=Dn(e,l,u,i.blur*n*r);let a=i.opacity;for(let t=0;t<d.length;t++){let n=e[t]*a;d[t]=d[t]+n*(1-d[t])}}if(i>0){let e=o*r,t=o*r,a=i*n*r;for(let n=0;n<u;n++)for(let r=0;r<l;r++){let i=Math.hypot(r+.5-e,n+.5-t)/a,o;o=i<=.3?1:i<=.65?1-(i-.3)/.35*.75:i<1?.25*(1-(i-.65)/.35):0,d[n*l+r]*=o}}let f=document.createElement(`canvas`);f.width=l,f.height=u;let p=f.getContext(`2d`),m=new Uint8ClampedArray(l*u);for(let e=0;e<d.length;e++)m[e]=Math.round(Math.min(1,d[e])*255);if(p){let e=p.createImageData(l,u),t=e.data;for(let e=0,n=0;e<d.length;e++,n+=4)t[n]=255,t[n+1]=255,t[n+2]=255,t[n+3]=m[e];p.putImageData(e,0,0)}return{canvas:f,alpha:m,w:s,h:c,ax:o,ay:o}}function An(){return[X.haloStrokeXl,X.haloStrokeLg,X.haloStrokeMd,X.haloStrokeSm,X.haloBlurXl,X.haloBlurLg,X.haloBlurMd,X.haloBlurSm,X.haloOpXl,X.haloOpLg,X.haloOpMd,X.haloOpSm,X.extraStrokeOuter,X.extraStrokeCore,X.extraBlurOuter,X.extraBlurCore,X.extraFadeR,X.extraOpOuter].join(`,`)}function jn(e,t,n){let r=`h|${e.toFixed(2)}|${t}|${n}|${An()}`,i=Cn.get(r);return i||(i=kn([{stroke:X.haloStrokeXl,blur:X.haloBlurXl,opacity:X.haloOpXl},{stroke:X.haloStrokeLg,blur:X.haloBlurLg,opacity:X.haloOpLg},{stroke:X.haloStrokeMd,blur:X.haloBlurMd,opacity:X.haloOpMd},{stroke:X.haloStrokeSm,blur:X.haloBlurSm,opacity:X.haloOpSm}],e,t,n,0),Cn.set(r,i)),i}function Mn(e,t,n){let r=`e|${e.toFixed(2)}|${t}|${n}|${An()}`,i=Cn.get(r);return i||(i=kn([{stroke:X.extraStrokeOuter,blur:X.extraBlurOuter,opacity:X.extraOpOuter},{stroke:X.extraStrokeCore,blur:X.extraBlurCore,opacity:1}],e,t,n,X.extraFadeR),Cn.set(r,i)),i}function Nn(e,t,n,r,i){let a=t<<16|n<<8|r;if(i.canvas&&i.tint===a&&i.src===e)return i.canvas;let o=i.canvas,s=i.img;(!o||!s||i.src!==e)&&(o=document.createElement(`canvas`),o.width=e.canvas.width,o.height=e.canvas.height,s=o.getContext(`2d`)?.createImageData(o.width,o.height)??null);let c=o.getContext(`2d`);if(c&&s){let i=s.data,a=e.alpha;for(let e=0,o=0;e<a.length;e++,o+=4)i[o]=t,i[o+1]=n,i[o+2]=r,i[o+3]=a[e];c.putImageData(s,0,0)}return i.canvas=o,i.img=s,i.tint=a,i.src=e,o}function Pn(e,t,n){let r=Math.max(0,Math.min(n,Math.min(e,t)/2));return 2*Math.max(0,e-2*r)+2*Math.max(0,t-2*r)+2*Math.PI*r}function Fn(e,t,n,r){return r===`circle`?2*Math.PI*Math.max(0,Math.min(n,Math.min(e,t)/2)):Pn(e,t,n)}function In(e,t,n,r,i,a,o,s){let c=s||{x:0,y:0},l=Math.max(0,Math.min(r,Math.min(t,n)/2));if(o===`circle`){let r=2*Math.PI*l;if(r<=1e-4)return c.x=t*.5,c.y=n*.5,c;e=(e%r+r)%r;let o=-Math.PI/2+e/r*Math.PI*2,s=Math.max(0,l-i+a);return c.x=t*.5+s*Math.cos(o),c.y=n*.5+s*Math.sin(o),c}let u=Math.max(0,t-2*l),d=Math.max(0,n-2*l),f=Math.PI*l/2,p=2*(u+d)+4*f;e=(e%p+p)%p;let m=Math.max(0,l-i+a),h=e;if(h<u)return c.x=l+h,c.y=i-a,c;if(h-=u,h<f){let e=-Math.PI/2+(f>0?h/f:0)*(Math.PI/2);return c.x=t-l+m*Math.cos(e),c.y=l+m*Math.sin(e),c}if(h-=f,h<d)return c.x=t-i+a,c.y=l+h,c;if(h-=d,h<f){let e=(f>0?h/f:0)*(Math.PI/2);return c.x=t-l+m*Math.cos(e),c.y=n-l+m*Math.sin(e),c}if(h-=f,h<u)return c.x=t-l-h,c.y=n-i+a,c;if(h-=u,h<f){let e=Math.PI/2+(f>0?h/f:0)*(Math.PI/2);return c.x=l+m*Math.cos(e),c.y=n-l+m*Math.sin(e),c}if(h-=f,h<d)return c.x=i-a,c.y=n-l-h,c;h-=d;let g=Math.PI+(f>0?h/f:0)*(Math.PI/2);return c.x=l+m*Math.cos(g),c.y=l+m*Math.sin(g),c}function Ln(e,t,n,r,i,a){let o=Math.max(0,Math.min(i,Math.min(n,r)/2));if(a===`circle`){let i=2*Math.PI*o;return i<=1e-4?0:((Math.atan2(t-r/2,e-n/2)+Math.PI/2)/(2*Math.PI)*i%i+i)%i}let s=Math.max(0,n-2*o),c=Math.max(0,r-2*o),l=Math.PI*o/2,u=Math.PI/2,d=s,f=d+l,p=f+c,m=p+l,h=m+s,g=h+l,_=g+c,v=e>=o&&e<=n-o,y=t>=o&&t<=r-o;if(v&&y){let i=e,a=n-e,s=t,c=r-t,l=Math.min(i,a,s,c);return l===s?e-o:l===a?f+(t-o):l===c?m+(n-o-e):g+(r-o-t)}return v?t<r/2?e-o:m+(n-o-e):y?e>n/2?f+(t-o):g+(r-o-t):e>n/2&&t<r/2?d+(Math.atan2(t-o,e-(n-o))+u)/u*l:e>n/2?p+Math.atan2(t-(r-o),e-(n-o))/u*l:t>r/2?h+(Math.atan2(t-(r-o),e-o)-u)/u*l:_+(Math.atan2(t-o,e-o)+Math.PI)/u*l}var Rn={x:0,y:0},zn={x:0,y:0};function Bn(e,t,n,r,i,a){return In(e-.1,t,n,r,i,0,a,Rn),In(e+.1,t,n,r,i,0,a,zn),Math.atan2(zn.y-Rn.y,zn.x-Rn.x)}function Vn(e,t,n){if(e===t)return n<e?0:1;let r=Math.max(0,Math.min(1,(n-e)/(t-e)));return r*r*(3-2*r)}function Hn(e){if(e.samplePoints&&e.samplePoints.length>0)return e.samplePoints.map((e,t)=>({x:e.x,y:e.y,arc:t}));let t=Fn(e.width,e.height,e.cornerRadius,e.kind),n=X.inset*(e.scale??1),r=[];for(let i=0;i<p;i++){let a=i/p*t,o=In(a,e.width,e.height,e.cornerRadius,n,0,e.kind);r.push({x:o.x,y:o.y,arc:a})}return r}var Un=.05,Wn=1e3/15*120,Gn=1e3/15,Kn=2e3,qn=400,Jn=2.625,Yn=1.008,Xn=.31,Zn=140,Qn=40,$n=20,er=34,tr=.25,nr=.01,rr=.004,ir=.5,ar=3.5,or={x:0,y:0};function sr(e,t){let{width:n,height:r}=t,i=t.scale??1,a=Math.min(3,typeof window<`u`&&window.devicePixelRatio||1),o=Fn(n,r,t.cornerRadius,t.kind)/Pn(Zn,Qn,$n),s=Math.max(1,X.haloHalfLen*o),c=Math.max(.6,X.extraHalfLen*o),l=jn(s,i,a),u=Mn(c,i,a),d=Math.ceil(Math.max(l.ay,u.ay)+X.extraOutward*o*i+2),f=document.createElement(`div`);f.className=`metal-fx-glow-svg`,f.setAttribute(`aria-hidden`,`true`);let p=document.createElement(`div`);p.className=`metal-fx-glow-env`,p.style.cssText=`position:absolute;inset:0;pointer-events:none;opacity:0`;let m=document.createElement(`canvas`);m.className=`metal-fx-glow-canvas`;let h=n+2*d,g=r+2*d;m.width=Math.ceil(h*a),m.height=Math.ceil(g*a),m.style.cssText=`position:absolute;left:${-d}px;top:${-d}px;width:${h}px;height:${g}px;pointer-events:none`,p.appendChild(m),f.appendChild(p),e.appendChild(f);let _=m.getContext(`2d`,{willReadFrequently:!!t.maskDataUrl});if(!_)throw Error(`metal-fx: glow canvas 2D context unavailable`);let v={wrap:f,env:p,canvas:m,ctx:_,surroundPath:null,bandPath:null,maskAlpha:null,maskReady:!1,margin:d,dpr:a,halo:l,extra:u,haloTint:{canvas:null,img:null,tint:-1,src:null},extraTint:{canvas:null,img:null,tint:-1,src:null},mO:J(),mI:J(),maskSum:NaN,maskDeformed:!1,deform:null,width:n,height:r,cornerRadius:t.cornerRadius,kind:t.kind,scale:i,perim:Hn(t),pointMode:!!(t.samplePoints&&t.samplePoints.length>0),currentIdx:0,appearedAt:0,glowOpacity:0,relocTween:null,relocNextIdx:-1,relocMul:0,envClock:0,cursorMode:!1,cursorArc:0,cursorTargetArc:0,lastTickMs:0,wanderS:0,wanderTargetS:0,wanderFrames:0,tintFrom:{r:255,g:255,b:255},tintTarget:{r:255,g:255,b:255},tintTween:null,tintHoldUntil:0,dX:NaN,dY:NaN,dAng:NaN,dEX:NaN,dEY:NaN,dHOp:NaN,dEOp:NaN,dHaloTint:``,dExtraTint:``,dirty:!0,dEnv:-1};if(t.maskDataUrl){let e=new Image;e.onload=()=>{let t=document.createElement(`canvas`);t.width=m.width,t.height=m.height;let i=t.getContext(`2d`,{willReadFrequently:!0});if(!i)return;i.scale(a,a),i.drawImage(e,d,d,n,r);let o=i.getImageData(0,0,t.width,t.height).data,s=t.width*t.height,c=new Float32Array(s);for(let e=0,t=3;e<s;e++,t+=4)c[e]=o[t]/255;let l=Dn(Float32Array.from(c),t.width,t.height,ar*a),u=0;for(let e=0;e<s;e++)l[e]>u&&(u=l[e]);let f=u>0?ir/u:0,p=new Uint8ClampedArray(s);for(let e=0;e<s;e++)p[e]=Math.round(Math.max(c[e],l[e]*f)*255);v.maskAlpha=p,v.maskReady=!0,v.dirty=!0},e.src=t.maskDataUrl}else cr(v,null);return v}function cr(e,t){if(e.pointMode)return;let{margin:n,width:r,height:i,cornerRadius:a}=e,o=e.kind===`circle`?2:1;Y(0,0,r,i,a,t,e.mO),Y(o,o,r-2*o,i-2*o,Math.max(0,a-o),t,e.mI);let s=new Path2D;lr(s,e.mO,n);let c=new Path2D;lr(c,e.mO,n),lr(c,e.mI,n);let l=new Path2D;l.rect(0,0,r+2*n,i+2*n),l.addPath(s),e.surroundPath=l,e.bandPath=c,e.maskReady=!0}function lr(e,t,n){let r=t.xy;for(let i=0;i<t.n;i++){let t=r[i*2]+n,a=r[i*2+1]+n;i===0?e.moveTo(t,a):e.lineTo(t,a)}e.closePath()}function ur(e,t){if(!e)return 0;Y(0,0,t.width,t.height,t.cornerRadius,e,t.mO);let n=0,r=t.mO.xy;for(let e=0;e<t.mO.n;e+=4)n+=r[e*2]*1.37+r[e*2+1];return n}function dr(e,t){if(e.deform=t,!e.pointMode)if(t){let n=ur(t,e);n!==e.maskSum&&(e.maskSum=n,cr(e,t),e.maskDeformed=!0,e.dirty=!0)}else e.maskDeformed&&(e.maskSum=NaN,cr(e,null),e.maskDeformed=!1,e.dirty=!0)}function fr(e,t,n,r,i=`dark`){var a;let{width:o,height:l,cornerRadius:u,perim:d}=e;if(d.length===0)return!1;let f=-1,p=e.currentIdx,m=0;for(let n=0;n<d.length;n++){let r=d[n],i=G(t,r.x,r.y,2);i>f&&(f=i,p=n),n===e.currentIdx&&(m=i)}let h=e.appearedAt>0&&n-e.appearedAt<X.minDwellMs,g=X.baseOp+(X.peakOp-X.baseOp)*Vn(X.lumLo,X.lumHi,m),_=!h&&f-m>Un,v=t.cursorLight,y=$e.enabled&&$e.catchLight&&!e.pointMode&&!!v&&v.w>.02,b=Fn(o,l,u,e.kind);y&&(e.cursorTargetArc=Ln(v.x,v.y,o,l,u,e.kind));let x=y?Math.min(1,X.peakOp*$e.catchGain*v.w):0,S=e.lastTickMs>0?Math.min(200,Math.max(.5,n-e.lastTickMs)):Gn;e.lastTickMs=n,e.envClock+=Math.min(S,er);let C=e=>1-(1-e)**(S/Gn),w=Math.max(1,X.relocFadeMs),T=Math.max(1,X.relocFadeOutMs),E=()=>{e.appearedAt=n,e.wanderS=0,e.wanderTargetS=0,e.wanderFrames=0,e.relocTween=Ue(0,1,w,He.smoothstep),We(e.relocTween,e.envClock)},D=t=>{e.relocNextIdx=t,e.relocTween=Ue(1,0,T,He.smoothstep),We(e.relocTween,e.envClock)};if((a=e.relocTween)!=null&&a.done&&e.relocTween.to===0){let n=e.relocNextIdx;if(n===-2&&!y&&(n=-3),n===-3)e.cursorMode=!1,e.appearedAt=0,e.relocTween=null;else if(n===-2)e.cursorMode=!0,e.cursorArc=e.cursorTargetArc,e.glowOpacity=x,E();else{e.currentIdx=n;let r=d[e.currentIdx],i=G(t,r.x,r.y,2);e.glowOpacity=X.baseOp+(X.peakOp-X.baseOp)*Vn(X.lumLo,X.lumHi,i),E()}}if((!e.relocTween||e.relocTween.done)&&(e.appearedAt===0?(y?(e.cursorMode=!0,e.cursorArc=e.cursorTargetArc,e.glowOpacity=x):(e.cursorMode=!1,e.currentIdx=p,e.glowOpacity=g),E()):y===e.cursorMode?!e.cursorMode&&_&&D(p):D(y?-2:-3)),e.cursorMode){y&&(e.glowOpacity=x);let t=1-(1-Math.max(.01,Math.min(1,$e.catchFollow)))**(S/(1e3/60)),n=e.cursorTargetArc-e.cursorArc;n=(n%b+b*1.5)%b-b/2,e.cursorArc+=n*t}else e.glowOpacity+=(g-e.glowOpacity)*C(X.fadeRate);e.glowOpacity=Math.max(0,Math.min(1,e.glowOpacity)),e.relocMul=e.relocTween?Ge(e.relocTween,e.envClock):1;let O=Fn(o,l,u,e.kind)/Pn(Zn,Qn,$n),k=X.wanderRange*O;e.wanderFrames+=S,e.wanderFrames>=Wn&&(e.wanderTargetS=(Math.random()*2-1)*k,e.wanderFrames=0),e.wanderS+=(e.wanderTargetS-e.wanderS)*C(X.wanderLerp);let A,j,M,N,P;if(e.pointMode){let t=d[e.currentIdx];A=t.x+e.wanderS,j=t.y,M=0,N=A,P=j}else{let t=e.cursorMode?e.cursorArc:d[e.currentIdx].arc+e.wanderS,n=X.inset*e.scale;In(t,o,l,u,n,0,e.kind,or),A=or.x,j=or.y,M=Bn(t,o,l,u,n,e.kind),In(t,o,l,u,n,X.extraOutward*O*e.scale,e.kind,or),N=or.x,P=or.y}e.deform&&(e.deform(A,j,or),A=or.x,j=or.y,e.deform(N,P,or),N=or.x,P=or.y);let F=i===`light`,I=F?se(t,A,j,2):oe(t,A,j,2);e.tintTween?e.tintTween.done&&(F?(e.tintFrom={r:e.tintFrom.r+(e.tintTarget.r-e.tintFrom.r)*e.tintTween.val,g:e.tintFrom.g+(e.tintTarget.g-e.tintFrom.g)*e.tintTween.val,b:e.tintFrom.b+(e.tintTarget.b-e.tintFrom.b)*e.tintTween.val},e.tintTarget={...I},e.tintTween=Ue(0,1,qn),We(e.tintTween,n)):n>=e.tintHoldUntil&&(e.tintFrom={...e.tintTarget},e.tintTarget={...I},e.tintTween=Ue(0,1,qn),We(e.tintTween,n),e.tintHoldUntil=n+Kn)):(e.tintFrom={...I},e.tintTarget={...I},e.tintTween=Ue(0,1,qn),We(e.tintTween,n),e.tintHoldUntil=F?0:n+Kn),Ge(e.tintTween,n);let L=e.tintTween.val,R,z,B;if(F)R=Math.round(e.tintFrom.r+(e.tintTarget.r-e.tintFrom.r)*L),z=Math.round(e.tintFrom.g+(e.tintTarget.g-e.tintFrom.g)*L),B=Math.round(e.tintFrom.b+(e.tintTarget.b-e.tintFrom.b)*L);else{let t=e.tintFrom.r+(e.tintTarget.r-e.tintFrom.r)*L,n=e.tintFrom.g+(e.tintTarget.g-e.tintFrom.g)*L,r=e.tintFrom.b+(e.tintTarget.b-e.tintFrom.b)*L,i=Math.max(t,n,r)||1;R=Math.round(t/i*255),z=Math.round(n/i*255),B=Math.round(r/i*255)}let ee=`rgb(${R},${z},${B})`,te=`#ffffff`;if(F){let e=s(R,z,B),[t,n,r]=c(e[0],Math.min(1,e[1]*Jn),Math.max(Xn,e[2]*Yn));te=`rgb(${t},${n},${r})`}let ne=Math.max(0,Math.min(1,r))*(e.pointMode?X.pointGain:1),V=Math.min(1,e.glowOpacity*X.haloOpMul*ne),re=Math.min(1,e.glowOpacity*X.extraIntensity*ne);if(Math.abs(e.relocMul-e.dEnv)>.002){let t=e.relocMul>=.998&&e.dEnv<.998;e.dEnv=e.relocMul,e.env.style.opacity=e.relocMul.toFixed(3),t&&(e.dirty=!0)}let ie=!!(e.relocTween&&!e.relocTween.done)||e.cursorMode,ae=!(Math.abs(A-e.dX)<tr&&Math.abs(j-e.dY)<tr&&Math.abs(M-e.dAng)<nr&&Math.abs(N-e.dEX)<tr&&Math.abs(P-e.dEY)<tr),H=!(Math.abs(V-e.dHOp)<rr&&Math.abs(re-e.dEOp)<rr),U=ee!==e.dHaloTint||te!==e.dExtraTint;return(e.dirty||ae||H||U)&&(e.dX=A,e.dY=j,e.dAng=M,e.dEX=N,e.dEY=P,e.dHOp=V,e.dEOp=re,e.dHaloTint=ee,e.dExtraTint=te,e.dirty=!1,pr(e,A,j,M,N,P,V,re,ee,te)),ie}function pr(e,t,n,r,i,a,o,s,c,l){let{ctx:u,canvas:d,dpr:f,margin:p}=e;if(u.setTransform(1,0,0,1,0,0),u.globalCompositeOperation=`source-over`,u.globalAlpha=1,u.clearRect(0,0,d.width,d.height),o<=.002&&s<=.002||!e.maskReady)return;let m=o>.002?Nn(e.halo,...hr(c),e.haloTint):null,h=s>.002?l===`#ffffff`?e.extra.canvas:Nn(e.extra,...hr(l),e.extraTint):null,g=c=>{m&&(u.save(),u.translate(t+p,n+p),u.rotate(r),u.globalAlpha=o*c,u.drawImage(m,-e.halo.ax,-e.halo.ay,e.halo.w,e.halo.h),u.restore()),h&&(u.save(),u.translate(i+p,a+p),u.rotate(r),u.globalAlpha=s*c,u.drawImage(h,-e.extra.ax,-e.extra.ay,e.extra.w,e.extra.h),u.restore())};if(!e.pointMode&&e.surroundPath&&e.bandPath){u.save(),u.scale(f,f),u.clip(e.surroundPath,`evenodd`),g(.5),u.restore(),u.save(),u.scale(f,f),u.clip(e.bandPath,`evenodd`),g(1),u.restore();return}u.save(),u.scale(f,f),g(1),u.restore();let _=e.maskAlpha;if(!_)return;let v=u.getImageData(0,0,d.width,d.height),y=v.data;for(let e=0,t=3;e<_.length;e++,t+=4){let n=_[e];if(n!==255){if(n===0){y[t]=0;continue}y[t]=(y[t]*n+127)/255}}u.putImageData(v,0,0)}var mr=[255,255,255];function hr(e){if(e[0]===`#`)return mr[0]=parseInt(e.slice(1,3),16),mr[1]=parseInt(e.slice(3,5),16),mr[2]=parseInt(e.slice(5,7),16),mr;let t=4,n=0,r=0;for(;t<e.length&&r<3;){let i=e.charCodeAt(t++);i>=48&&i<=57?n=n*10+(i-48):(i===44||i===41)&&(mr[r++]=n,n=0)}return mr}function gr(e,t){e.pointMode===t.pointMode&&(t.currentIdx=Math.min(e.currentIdx,Math.max(0,t.perim.length-1)),t.appearedAt=e.appearedAt,t.glowOpacity=e.glowOpacity,t.relocTween=e.relocTween,t.relocNextIdx=e.relocNextIdx,t.relocMul=e.relocMul,t.envClock=e.envClock,t.cursorMode=e.cursorMode,t.cursorArc=e.cursorArc,t.cursorTargetArc=e.cursorTargetArc,t.lastTickMs=e.lastTickMs,t.wanderS=e.wanderS,t.wanderTargetS=e.wanderTargetS,t.wanderFrames=e.wanderFrames,t.tintFrom=e.tintFrom,t.tintTarget=e.tintTarget,t.tintTween=e.tintTween,t.tintHoldUntil=e.tintHoldUntil,t.dEnv=e.relocMul,t.env.style.opacity=e.relocMul.toFixed(3))}var _r=Object.freeze({offsetY:1,blur:.5,alpha:.9,color:`#ffffff`});function vr(e,t,n){let r=Math.min(3,typeof window<`u`&&window.devicePixelRatio||1),i=Math.ceil(3*n.blur+Math.abs(n.offsetY)+1),a=t.width+2*i,o=t.height+2*i,s=document.createElement(`canvas`);s.className=`metal-fx-rim-canvas`,s.setAttribute(`aria-hidden`,`true`),s.width=Math.ceil(a*r),s.height=Math.ceil(o*r),s.style.cssText=`position:absolute;left:${-i}px;top:${-i}px;width:${a}px;height:${o}px;pointer-events:none`;let c=s.getContext(`2d`),l=document.createElement(`canvas`);l.width=s.width,l.height=s.height;let u=l.getContext(`2d`,{willReadFrequently:!0});if(!c||!u)return null;e.appendChild(s);let d={canvas:s,ctx:c,scratch:l,sctx:u,width:t.width,height:t.height,cornerRadius:t.cornerRadius,kind:t.kind,ring:t.ring,margin:i,dpr:r,opts:n,mO:J(),mI:J(),sum:NaN};return br(d,null,!0),d}function yr(e,t,n){let r=t.xy;for(let i=0;i<t.n;i++){let t=r[i*2]+n,a=r[i*2+1]+n;i===0?e.moveTo(t,a):e.lineTo(t,a)}e.closePath()}function br(e,t,n=!1){let{width:r,height:i,cornerRadius:a,ring:o,margin:s,dpr:c}=e;Y(0,0,r,i,a,t,e.mO),Y(o,o,r-2*o,i-2*o,Math.max(0,a-o),t,e.mI);let l=0,u=e.mO.xy;for(let t=0;t<e.mO.n;t+=4)l+=u[t*2]*1.37+u[t*2+1];if(!n&&l===e.sum)return;e.sum=l;let{sctx:d,scratch:f,ctx:p,canvas:m,opts:h}=e,g=f.width,_=f.height;d.setTransform(1,0,0,1,0,0),d.clearRect(0,0,g,_),d.scale(c,c),d.fillStyle=`#fff`,d.beginPath(),yr(d,e.mO,s),yr(d,e.mI,s),d.fill(`evenodd`);let v=d.getImageData(0,0,g,_).data,y=g*_,b=new Float32Array(y);for(let e=0,t=3;e<y;e++,t+=4)b[e]=v[t]/255;let x=Math.round(h.offsetY*c)*g,S=new Float32Array(y);if(x>=0)for(let e=0;e<y;e++)S[e]=Math.max(0,b[e]-(e>=x?b[e-x]:0));else for(let e=0;e<y;e++)S[e]=Math.max(0,b[e]-(e-x<y?b[e-x]:0));let C=Dn(S,g,_,h.blur*c),w=parseInt(h.color.slice(1,3),16),T=parseInt(h.color.slice(3,5),16),E=parseInt(h.color.slice(5,7),16),D=p.createImageData(g,_),O=D.data;for(let e=0,t=0;e<y;e++,t+=4)O[t]=w,O[t+1]=T,O[t+2]=E,O[t+3]=Math.round(Math.min(1,C[e]*b[e]*h.alpha)*255);p.setTransform(1,0,0,1,0,0),p.putImageData(D,0,0)}function xr(e){e&&e.canvas.remove()}var Sr=12,Cr=32,wr=1,Tr=.55,Er=1,Dr=.85,Or=0,kr=1.3,Ar=3.6,jr=.7,Mr=1,Nr=.52,Pr=1,Fr=.044,Ir=235,Lr=2.535,Rr=.7,zr=.5,Br=new Set([`INPUT`,`TEXTAREA`,`SELECT`,`OPTION`]);function Vr(e,t){let n=Math.max(e.left-t.right,t.left-e.right,0),r=Math.max(e.top-t.bottom,t.top-e.bottom,0);return Math.sqrt(n*n+r*r)}function Hr(e,t,n,r){return!(Math.min(e.bottom,t.bottom)-Math.max(e.top,t.top)<n||Math.max(e.left-t.right,t.left-e.right,0)>r)}function Ur(e,t,n,r){return Math.min(e.right,t.right)-Math.max(e.left,t.left)<n?!1:Math.max(e.top-t.bottom,t.top-e.bottom,0)<=r}function Wr(e,t,n,r,i,a){let o=Math.max(0,Math.min(a,r*.5,i*.5)),s=e.roundRect;if(typeof s==`function`){s.call(e,t,n,r,i,o);return}e.moveTo(t+o,n),e.lineTo(t+r-o,n),e.quadraticCurveTo(t+r,n,t+r,n+o),e.lineTo(t+r,n+i-o),e.quadraticCurveTo(t+r,n+i,t+r-o,n+i),e.lineTo(t+o,n+i),e.quadraticCurveTo(t,n+i,t,n+i-o),e.lineTo(t,n+o),e.quadraticCurveTo(t,n,t+o,n)}function Gr(e,t,n,r,i){if(!i.flipX&&!i.flipY){e.drawImage(t,i.sx??0,i.sy??0,n,r,i.x,i.y,i.w,i.h);return}e.save(),i.flipX&&(e.translate(i.x+i.w,0),e.scale(-1,1)),i.flipY&&(e.translate(0,i.y+i.h),e.scale(1,-1)),e.drawImage(t,i.sx??0,i.sy??0,n,r,i.flipX?0:i.x,i.flipY?0:i.y,i.w,i.h),e.restore()}function Kr(e,t,n,r,i,a,o){if(r<=2*o||i<=2*o){e.beginPath(),Wr(e,t,n,r,i,a),e.clip();return}e.beginPath(),Wr(e,t,n,r,i,a),Wr(e,t+o,n+o,r-2*o,i-2*o,Math.max(0,a-o)),e.clip(`evenodd`)}function qr(e,t,n,r,i,a,o,s,c,l,u,d){let f=d??Math.max(1,Math.round(24*u)),p=Math.max(0,o),m=!0;for(let o=0;o<3&&p>1e-4;o++){let o=Math.min(1,p);e.save(),Kr(e,l.x,l.y,l.w,l.h,l.r,f),e.globalCompositeOperation=m?`source-over`:`lighter`,m=!1,e.globalAlpha=o,Gr(e,t,n,r,c),e.globalAlpha=1,e.globalCompositeOperation=`destination-in`,e.fillStyle=s,e.fillRect(0,0,i,a),e.restore(),p-=o}}function Jr(e,t,n,r,i,a,o){let s=o|0;if(s<1||r<=2*s||i<=2*s){e.beginPath(),Wr(e,t,n,r,i,a),e.clip();return}e.beginPath(),Wr(e,t,n,r,i,a),Wr(e,t+s,n+s,r-2*s,i-2*s,Math.max(0,a-s)),e.clip(`evenodd`)}function Yr(e,t,n,r,i,a,o,s,c,l,u,d){let f=s*u,p=!0;for(let s=0;s<3&&f>1e-4;s++){let s=Math.min(1,f);e.save(),Jr(e,o.x,o.y,o.w,o.h,o.r,c),e.globalCompositeOperation=p?`source-over`:`lighter`,p=!1,e.globalAlpha=s,Gr(e,t,n,r,d),e.globalAlpha=1,e.globalCompositeOperation=`destination-in`,e.fillStyle=l,e.fillRect(0,0,i,a),e.restore(),f-=s}}function Xr(e,t,n,r,i,a,o,s){let c=e.createLinearGradient(r,i,a,o);c.addColorStop(0,`rgba(255,255,255,${s.toFixed(3)})`),c.addColorStop(.5,`rgba(255,255,255,${(s*.45).toFixed(3)})`),c.addColorStop(1,`rgba(255,255,255,0)`),e.save(),Jr(e,t.x,t.y,t.w,t.h,t.r,n),e.globalCompositeOperation=`lighter`,e.lineWidth=n*2,e.strokeStyle=c,e.beginPath(),Wr(e,t.x,t.y,t.w,t.h,t.r),e.stroke(),e.restore()}function Zr(e){let t=getComputedStyle(e),n=[parseFloat(t.borderTopLeftRadius)||0,parseFloat(t.borderTopRightRadius)||0,parseFloat(t.borderBottomRightRadius)||0,parseFloat(t.borderBottomLeftRadius)||0].filter(e=>e>0);return n.length?Math.min.apply(null,n):0}function Qr(e){let t=getComputedStyle(e),n=Math.max(parseFloat(t.borderTopWidth)||0,parseFloat(t.borderRightWidth)||0,parseFloat(t.borderBottomWidth)||0,parseFloat(t.borderLeftWidth)||0),r=0,i=0,a=t.boxShadow;if(a&&a!==`none`){let e=a.replace(/rgba?\([^)]*\)/g,e=>e.replace(/,/g,`\0`)).split(/,\s*/),t=1/0,n=1/0;for(let r of e){let e=r.match(/-?\d+(?:\.\d+)?px/g);if(!e||e.length<4)continue;let i=parseFloat(e[3]);i>0&&(/\binset\b/.test(r)?i<t&&(t=i):i<n&&(n=i))}Number.isFinite(t)&&(r=t),Number.isFinite(n)&&(i=n)}return{width:Math.max(n,r,i)||1,outerCssPx:Math.max(n,i)}}function $r(e){e.cornerRadius=Zr(e.el);let t=Qr(e.el);e.hairlineWidth=t.width,e.hairlineOuterCssPx=t.outerCssPx}function ei(e){typeof ResizeObserver<`u`&&(e.resizeObserver=new ResizeObserver(()=>$r(e)),e.resizeObserver.observe(e.el)),typeof MutationObserver<`u`&&(e.mutationObserver=new MutationObserver(()=>$r(e)),e.mutationObserver.observe(e.el,{attributes:!0,attributeFilter:[`style`,`class`]}))}function ti(e){var t,n;(t=e.resizeObserver)==null||t.disconnect(),e.resizeObserver=null,(n=e.mutationObserver)==null||n.disconnect(),e.mutationObserver=null}var ni=new Set,ri=Object.freeze({enabled:!0,radius:11.5,strength:.57,penumbra:.55,falloff:.21,edgeFade:.7,softness:.24,repaintMs:36}),ii={...ri};function ai(e){Object.assign(ii,e),di()}function oi(){ai({...ri})}var si=null,ci=0,li=0,ui=!1;function di(){ci!==0||typeof requestAnimationFrame>`u`||(ci=requestAnimationFrame(e=>{if(ci=0,e-li<ii.repaintMs){di();return}li=e,Ei()}))}var fi=!1;function pi(e,t){let n=ii.radius;for(let r of ni){let i=r.anchorEl.getBoundingClientRect(),a=r.el.getBoundingClientRect(),o=Math.min(i.left,a.left)-n,s=Math.max(i.right,a.right)+n,c=Math.min(i.top,a.top)-n,l=Math.max(i.bottom,a.bottom)+n;if(e>=o&&e<=s&&t>=c&&t<=l)return!0}return!1}function mi(e){if(si={x:e.clientX,y:e.clientY},!ii.enabled)return;let t=pi(e.clientX,e.clientY);(t||fi)&&di(),fi=t}function hi(){si=null,fi&&di(),fi=!1}function gi(e){typeof document>`u`||e===ui||(ui=e,e?(document.addEventListener(`pointermove`,mi,{passive:!0}),document.addEventListener(`pointerleave`,hi),window.addEventListener(`blur`,hi)):(document.removeEventListener(`pointermove`,mi),document.removeEventListener(`pointerleave`,hi),window.removeEventListener(`blur`,hi),si=null))}function _i(e,t,n,r,i,a,o,s,c){if(!si)return;let l=ii;if(!l.enabled||l.strength<=0)return;let u=l.radius,d,f,p,m,h,g;if(i){let e=n.left>=r.right;d=e?r.right:n.right,f=e?n.left:r.left,p=si.x,m=si.y,h=Math.max(n.top,r.top),g=Math.min(n.bottom,r.bottom)}else{let e=n.top>=r.bottom;d=e?r.bottom:n.bottom,f=e?n.top:r.top,p=si.y,m=si.x,h=Math.max(n.left,r.left),g=Math.min(n.right,r.right)}let _=Math.min(d,f),v=Math.max(d,f),y=Math.max(1,v-_);if(p<_-u||p>v+u||m<h-u||m>g+u)return;let b=Math.max(0,Math.min(1,Math.abs(p-d)/y)),x=Math.max(.5,u*l.edgeFade),S=Math.min(1,Math.min(p-(_-u),v+u-p)/x),C=Math.min(1,Math.min(m-(h-u),g+u-m)/x),w=l.strength*(1-l.falloff*b)*S*C;if(w<=.001)return;let T=u*c*(1+l.penumbra*b),E=i?(m-r.top+s)*c:(m-r.left+s)*c,D=Math.max(0,Math.min(.5,(1-l.softness)*.5)),O=Math.max(.001,.5-D),k=i?o:a,A=Math.max(0,Math.floor(E-T)),j=Math.min(k,Math.ceil(E+T));if(j<=A)return;let M=new Float32Array(j-A);for(let e=A;e<j;e++){let t=(e+.5-(E-T))/(2*T),n=t<O?t/O:t>1-O?(1-t)/O:1;M[e-A]=1-w*Math.max(0,Math.min(1,n))}for(let n of[e,t]){let e=i?0:A,t=i?A:0,r=i?a:j-A,s=i?j-A:o,c=n.getImageData(e,t,r,s),l=c.data;if(i)for(let e=0;e<s;e++){let t=M[e];if(!(t>=.999))for(let n=e*r*4+3,i=(e+1)*r*4;n<i;n+=4)l[n]=l[n]*t}else for(let e=0;e<s;e++)for(let t=0;t<r;t++){let n=M[t];if(n>=.999)continue;let i=(e*r+t)*4+3;l[i]=l[i]*n}n.putImageData(c,e,t)}}var vi=null,yi=null,bi=null,xi=null;function Si(e,t){return vi||(vi=document.createElement(`canvas`),yi=document.createElement(`canvas`),bi=vi.getContext(`2d`,{alpha:!0}),xi=yi.getContext(`2d`,{alpha:!0})),!bi||!xi||!vi||!yi?!1:(vi.width!==e&&(vi.width=e,yi.width=e),vi.height!==t&&(vi.height=t,yi.height=t),bi.setTransform(1,0,0,1,0,0),xi.setTransform(1,0,0,1,0,0),bi.globalCompositeOperation=`source-over`,xi.globalCompositeOperation=`source-over`,bi.clearRect(0,0,e,t),xi.clearRect(0,0,e,t),!0)}function Ci(e,t,n,r=1){if(typeof document>`u`||Br.has(e.tagName))return null;for(let t of ni)if(t.el===e)return t.strength=r,t;let i=document.createElement(`div`);i.setAttribute(`data-metal-fx-reflection`,``),i.setAttribute(`aria-hidden`,`true`);let a=document.createElement(`canvas`);a.className=`metal-fx-reflection-canvas`;let o=a.getContext(`2d`,{alpha:!0,willReadFrequently:!0});if(!o)return null;let s=document.createElement(`canvas`);s.className=`metal-fx-reflection-stroke-canvas`;let c=s.getContext(`2d`,{alpha:!0,willReadFrequently:!0});if(!c)return null;i.appendChild(a),i.appendChild(s);let l=getComputedStyle(e),u=!1;l.position===`static`&&(e.style.position=`relative`,u=!0);let d=!1;l.isolation!==`isolate`&&(e.style.isolation=`isolate`,d=!0),e.setAttribute(`data-metal-fx-reflect-host`,``),e.insertBefore(i,e.firstChild);let f=Qr(e),p={el:e,anchor:t,anchorEl:n,strength:r,wrap:i,canvas:a,ctx:o,strokeCanvas:s,strokeCtx:c,cornerRadius:Zr(e),hairlineWidth:f.width,hairlineOuterCssPx:f.outerCssPx,appliedPositionRelative:u,appliedIsolation:d,resizeObserver:null,mutationObserver:null};return ei(p),ni.add(p),gi(!0),p}function wi(e){for(let t of ni)if(t.el===e){ti(t),t.canvas.width=0,t.canvas.height=0,t.strokeCanvas.width=0,t.strokeCanvas.height=0,t.wrap.parentNode===t.el&&t.el.removeChild(t.wrap),t.el.removeAttribute(`data-metal-fx-reflect-host`),t.appliedPositionRelative&&(t.el.style.position=``),t.appliedIsolation&&(t.el.style.isolation=``),ni.delete(t),ni.size===0&&gi(!1);return}}function Ti(e,t,n,r,i){if(r<1||i<1)return null;let a=e.getContext(`2d`);if(!a)return null;let o=a.getImageData(t,n,r,i).data,s=r,c=i,l=-1,u=-1;for(let e=0;e<i;e++){let t=e*r;for(let n=0;n<r;n++)o[(t+n)*4+3]>8&&(n<s&&(s=n),n>l&&(l=n),e<c&&(c=e),e>u&&(u=e))}return l<0?null:{x:t+s,y:n+c,w:l-s+1,h:u-c+1}}function Ei(){if(ni.size===0)return;let e=typeof window<`u`&&window.devicePixelRatio||1,t=new Map;for(let n of ni){let r=n.el.getBoundingClientRect(),i=t.get(n.anchorEl);if(i||(i=n.anchorEl.getBoundingClientRect(),t.set(n.anchorEl,i)),r.width<1||r.height<1||i.width<1||i.height<1)continue;let a=n.el.hasAttribute(`data-metal-fx-text`);if(a&&!n.glyphStyled&&(n.canvas.style.filter=`blur(0.4px) saturate(1.35) brightness(1.2)`,n.glyphStyled=!0),!Hr(i,r,wr,Cr)&&!Ur(i,r,wr,Cr)){n.canvas.width!==1&&(n.canvas.width=1,n.canvas.height=1),n.strokeCanvas.width!==1&&(n.strokeCanvas.width=1,n.strokeCanvas.height=1);continue}let o=a&&!!n.anchor.mask;o&&!n.anchor.wantRaw&&(n.anchor.wantRaw=!0),n.anchor.wantRing||(n.anchor.wantRing=!0);let s=!!n.anchor.deform&&!!n.anchor.ringCanvas,c=o&&n.anchor.rawCanvas?n.anchor.rawCanvas:s?n.anchor.ringCanvas:n.anchor.canvas,l=Math.round(n.anchor.overscan*e),u=l,d=l,f=(c.width|0)-2*l,p=(c.height|0)-2*l;if(n.anchor.mask&&!o){let e=Ti(c,u,d,f,p);e&&(u=e.x,d=e.y,f=e.w,p=e.h)}if(f<4||p<4)continue;let m=(i.left+i.right)*.5,h=(i.top+i.bottom)*.5,g=(r.left+r.right)*.5,_=(r.top+r.bottom)*.5,v=m-g,y=h-_,b=Math.max(i.left-r.right,r.left-i.right,0)>=Math.max(i.top-r.bottom,r.top-i.bottom,0),x=Vr(i,r),S=1-Math.min(1,x/Sr);S=S*S*(3-2*S);let C=Tr+.44999999999999996*S,w=Math.min(Ar,C*kr*jr)*n.strength,T=i.left>=r.left&&i.right<=r.right&&i.top>=r.top&&i.bottom<=r.bottom?[!0,!1]:[b],E=n.anchor.scale??1,D=Math.max(Mr*E,n.hairlineWidth),O=Math.max(1,Math.round(D*e)),k=Math.max(1,Math.round(Math.max(Pr*E,n.hairlineWidth)*e)),A=n.hairlineOuterCssPx;n.wrap.style.inset=`${-A}px`,n.wrap.style.borderRadius=`${Math.max(0,n.cornerRadius)}px`;let j=Math.max(1,Math.round((r.width+A*2)*e)),M=Math.max(1,Math.round((r.height+A*2)*e));n.canvas.width!==j&&(n.canvas.width=j),n.canvas.height!==M&&(n.canvas.height=M),n.strokeCanvas.width!==j&&(n.strokeCanvas.width=j),n.strokeCanvas.height!==M&&(n.strokeCanvas.height=M);let N=n.ctx;N.setTransform(1,0,0,1,0,0),N.clearRect(0,0,j,M);let P=n.strokeCtx;P.setTransform(1,0,0,1,0,0),P.clearRect(0,0,j,M);for(let[t,o]of T.entries()){let s=t>0&&Si(j,M),l=s?bi:N,m=s?xi:P,h=Math.min((a?Sr*1.5:Sr)*e,Math.max(j,M)),g,_,b,x;o?(g=v>0?j:0,b=v>0?j-h:h,_=M*.5,x=M*.5):(_=y>0?M:0,x=y>0?M-h:h,g=j*.5,b=j*.5);let S=N.createLinearGradient(g,_,b,x);S.addColorStop(0,`rgba(0,0,0,${Er})`),S.addColorStop(.5,`rgba(0,0,0,${Dr})`),S.addColorStop(1,`rgba(0,0,0,${Or})`);let C=f/e,T=a?Math.max(1,Math.min(o?j:M,Math.round(o?f:p))):Math.max(1,Math.round(Ir*Math.max(.1,C/140)*e)),E,D,F,I,L=!1,R=!1;if(o){let t=Math.max(i.top,r.top),n=Math.min(i.bottom,r.bottom);L=!0,E=v>0?j-T:0,D=Math.round((t-r.top+A)*e),F=T,I=Math.max(1,Math.round((n-t)*e))}else{let t=Math.max(i.left,r.left),n=Math.min(i.right,r.right);R=!0,E=Math.round((t-r.left+A)*e),D=y>0?M-T:0,F=Math.max(1,Math.round((n-t)*e)),I=T}let z={x:E,y:D,w:F,h:I,flipX:L,flipY:R,sx:u,sy:d},B={x:0,y:0,w:j,h:M,r:Math.max(0,n.cornerRadius*e)},ee=a?Math.min(1,w*Rr):Math.min(Ar,w*Lr*Rr*zr);qr(l,c,f,p,j,M,ee,S,z,B,e,a?Math.max(j,M):void 0),a||(Yr(m,c,f,p,j,M,B,w,O,S,Nr,z),Xr(m,B,k,g,_,b,x,Math.min(.85,Fr*w))),s&&(N.globalCompositeOperation=`lighter`,N.drawImage(vi,0,0),P.globalCompositeOperation=`lighter`,P.drawImage(yi,0,0))}for(let t of T)_i(N,P,i,r,t,j,M,A,e);N.globalCompositeOperation=`source-over`,P.globalCompositeOperation=`source-over`}}var Di=!1,Oi=0;function ki(){Di||(Di=!0,!(typeof requestAnimationFrame>`u`)&&requestAnimationFrame(e=>{Di=!1,!(e-Oi<u)&&(Oi=e,Ei())}))}var Ai=`metal-fx-styles`,ji=`
.metal-fx-root {
  position: relative;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  isolation: isolate;
  overflow: visible;
  background: #272727;
  color: #f8f8f8;
}
.metal-fx-root[data-theme='light'] {
  background: #ffffff;
  color: #1d1d1d;
}

.metal-fx-root::before {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  z-index: 2;
  box-shadow: inset 0 0 50px 0 rgba(255, 255, 255, 0.02);
}
.metal-fx-root[data-theme='light']::before {
  box-shadow: inset 0 0 50px 0 rgba(0, 0, 0, 0.02);
}

.metal-fx-root::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: inherit;
  pointer-events: none;
  z-index: 4;
  box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.1);
}
.metal-fx-root[data-theme='light']::after {
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.06);
}
/* Circle variant gets a thicker outer rim than the button variant. */
.metal-fx-root[data-variant='circle']::after {
  box-shadow: inset 0 0 0 2px rgba(255, 255, 255, 0.1);
}
.metal-fx-root[data-theme='light'][data-variant='circle']::after {
  box-shadow: inset 0 0 0 2px rgba(0, 0, 0, 0.06);
}

.metal-fx-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  z-index: 0;
  pointer-events: none;
  border-radius: inherit;
}

/* The inner spacer — defines the inset geometry where the metal ring meets
   the interior (3 px for Button, 1-2 px for Circle) and carries the Circle dark
   hairline ('box-shadow: inset' rules below). Intentionally transparent so
   the wrapper's background propagates through to the punched shader centre,
   giving consumers a single surface tone to override. See "Single-surface
   background" in the file header for the rationale. */
.metal-fx-inner {
  position: absolute;
  inset: 3px;
  border-radius: inherit;
  z-index: 1;
  pointer-events: none;
}

.metal-fx-root[data-variant='button'][data-shape='pill'] .metal-fx-inner {
  border-radius: calc(var(--mfx-radius, 20px) - 3px);
}
.metal-fx-root[data-variant='button'][data-shape='circle'] .metal-fx-inner {
  border-radius: calc(var(--mfx-radius, 16px) - 3px);
}
.metal-fx-root[data-variant='circle'][data-shape='pill'] .metal-fx-inner {
  inset: 0;
  border-radius: var(--mfx-radius, 20px);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45);
}
.metal-fx-root[data-variant='circle'][data-shape='circle'] .metal-fx-inner {
  inset: 0;
  border-radius: var(--mfx-radius, 16px);
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.45);
}
/* Circle-variant hairline alpha — light mode.
   Source-of-truth: index.html L2261-2267. The 0.45-alpha black inset that
   reads as a single-pixel frame against the dark interior is too heavy
   on a #ffffff inner: it ends up looking like a hard 2-px black ring
   against the iridescent shader. Suppressed entirely (alpha 0) — the
   shader's own iridescent rim already defines the silhouette in light
   mode, so an extra dark hairline only competes with it. The rule is
   kept (rather than deleted) as a tunable hook in case a future variant
   wants to re-introduce a soft edge. NOTE: we keep the dark-mode inset
   and border-radius values because — unlike index.html — our renderer
   does NOT overscan the canvas in light mode, so there is no 1-px gap
   between inner element and shader to compensate for. */
.metal-fx-root[data-theme='light'][data-variant='circle'][data-shape='pill'] .metal-fx-inner,
.metal-fx-root[data-theme='light'][data-variant='circle'][data-shape='circle'] .metal-fx-inner {
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0);
}

/* ─── Combined glow SVG (z=3) ──────────────────────────────────────────────
   Single SVG per instance that holds BOTH the wide-halo group
   (#mfx_haloTravel) and the catch-light group (#mfx_extraTravel), exactly
   mirroring canonical's _buildGlowSvgInner (index.html L8078). One
   mix-blend-mode: screen lifts the combined composite onto the shader
   ring; per-frame opacity attributes on each inner group still drive the
   independent fade-in / fade-out cycles for the halo and the catch-light.

   Why a single SVG: the circle variant anchors halo + catch-light at the same
   perimeter point, so they overlap in the bright zone. Two separately-
   screened SVGs would double-screen the overlap (A + B + C - AB - AC -
   BC + ABC instead of A + B + C - AB - AC once both groups composite
   in source-over inside one SVG and then screen against the host once).
   That overlap looked muted versus canonical specifically on the circle
   variant where both layers travel together.

   Source-of-truth opacity: #btnGlowSvg drops to 0.7 in dark and 0.2746 in
   light (index.html L632/L643). */
.metal-fx-glow-svg {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  overflow: visible;
  z-index: 3;
  pointer-events: none;
  opacity: 0.7;
}
.metal-fx-root[data-theme='light'] .metal-fx-glow-svg {
  /* Light-mode 1-px overscan mirrors .btn-glow-svg in metal.html so the
     halo stays glued to the visible silhouette (the shader ring there sits
     1 px outside the host's padding box). */
  inset: -1px;
  width: calc(100% + 2px);
  height: calc(100% + 2px);
  mix-blend-mode: multiply;
  /* Source-of-truth: html[data-theme="light"] #btnGlowSvg { opacity: 0.2746 }
     → −35 % from 0.4225 from the original 0.7 dark-mode opacity. */
  opacity: 0.2746;
  filter: saturate(5.355) brightness(0.78);
}
/* Circle light-mode small variants (e.g. 36×36 send button): the geometrically
   shrunk halo loses density when multiplied against #ffffff. Mirror the
   canonical override at index.html L2316 — bump saturation + drop brightness
   so the small glow holds together visually. */
.metal-fx-root[data-variant='circle'][data-shape='circle'][data-theme='light'] .metal-fx-glow-svg {
  filter: saturate(7.5) brightness(0.6);
}

/* The wrapped child — hoisted into z=5 so it sits above every overlay, with
   normalized chrome so consumer button styles don't fight the metal frame. */
.metal-fx-content {
  position: relative;
  z-index: 5;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 100%;
  pointer-events: none;
}
.metal-fx-content > * {
  pointer-events: auto;
}
.metal-fx-root[data-normalize='true'] .metal-fx-content > * {
  background: transparent !important;
  border: 0 !important;
  outline: 0 !important;
  box-shadow: none !important;
  /* Sizing: we deliberately DO NOT force \`width: 100%; height: 100%\` on the
     child here. That used to be the contract ("the wrapper is the visible
     button surface; the child stretches to fill it"), but it created a cyclic
     percentage dependency: the wrapper is \`inline-flex\` with no intrinsic
     size, .metal-fx-content is \`width/height: 100%\` of the wrapper, and the
     child was \`100%\` of .metal-fx-content. With nothing breaking the cycle,
     icon-only / class-sized children collapsed.

     The new contract: the child sizes itself (intrinsic content, CSS class,
     or inline style — all work), and the wrapper's \`inline-flex\` wraps it
     tightly. Consumers who want a metal frame BIGGER than the child (e.g.
     padding around an icon) size <MetalFx style={{ width, height }}> AND
     explicitly set width/height on the child to fill (or accept that the
     child renders at its intrinsic size, centered).

     Typography is intentionally NOT touched. We used to apply
     \`color: inherit; font: inherit;\` here to "match" the wrapper, but
     \`font: inherit\` is a shorthand that overrides font-family, font-size,
     font-weight, AND line-height on the child — which (a) shrank the
     button height (line-height changes propagate through the flex
     content box) and (b) scaled em-based icons / font-icons inside the
     child to whatever the wrapper inherited. The wrapper now stays out
     of the child's typography entirely; consumers who want typographic
     normalization can apply it themselves on the child element. */
}

[data-metal-fx-reflection] {
  position: absolute;
  inset: 0;
  pointer-events: none;
  border-radius: inherit;
  overflow: hidden;
  z-index: 0;
  isolation: isolate;
}
.metal-fx-reflection-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  filter: blur(4px) saturate(1.2) brightness(1.58);
}
.metal-fx-reflection-stroke-canvas {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  display: block;
  filter: saturate(1.35) brightness(1.75);
}
/* Hosts that participate as reflection targets need positioning + isolation
   so the wrap composites only against the host (not the parent stack). The
   wrap injects these inline as well, but stating them here keeps reflections
   working on hosts that already have other inline styles applied. */
[data-metal-fx-reflect-host] {
  isolation: isolate;
}
`,Mi=!1;function Ni(){if(Mi||typeof document>`u`)return;if(document.getElementById(Ai)){Mi=!0;return}let e=document.createElement(`style`);e.id=Ai,e.textContent=ji,document.head.appendChild(e),Mi=!0}Ni();var Pi={position:`absolute`,inset:0,width:`100%`,height:`100%`},Fi={position:`absolute`,inset:3},Ii={position:`absolute`,inset:0,pointerEvents:`none`,zIndex:3,borderRadius:`inherit`},Li={position:`absolute`,inset:0,pointerEvents:`none`,zIndex:4},Ri=new Map;function zi(){let e=globalThis;e.__MFX_DEBUG__&&(e.__mfxGlow=Ri)}Oe((e,t)=>{let n=Ri.get(e);return n?fr(n.handles,e,t,e.opacityMul*e.glowGain,n.themeRef.current):!1});function Bi(e){let[t,n]=(0,i.useState)(()=>e===`auto`?typeof window>`u`||!window.matchMedia||window.matchMedia(`(prefers-color-scheme: dark)`).matches?`dark`:`light`:e);return(0,i.useEffect)(()=>{if(e!==`auto`){n(e);return}if(typeof window>`u`||!window.matchMedia)return;let t=window.matchMedia(`(prefers-color-scheme: dark)`),r=()=>n(t.matches?`dark`:`light`);return r(),t.addEventListener(`change`,r),()=>t.removeEventListener(`change`,r)},[e]),t}var Vi=(0,i.forwardRef)(function({children:e,variant:t=`button`,preset:n=`chromatic`,theme:a=`auto`,strength:o=1,glowGain:s=1,paused:c=!1,borderRadius:l,normalizeHostStyles:u=!0,reflectionTargets:d,disableGlow:f=!1,innerShadow:p,shaderScale:m,ringCssPx:h,scale:g=1,mask:_,glowMode:v=`mask`,className:y,style:b,...x},S){let C=(0,i.useRef)(null),w=(0,i.useRef)(null),T=(0,i.useRef)(null),E=(0,i.useRef)(null),D=(0,i.useRef)(null),O=(0,i.useRef)(null),k=(0,i.useRef)(null),A=(0,i.useRef)(null),j=(0,i.useRef)(`dark`),M=(0,i.useRef)(0),[N,P]=(0,i.useState)(!1),F=Bi(a),I=(0,i.useMemo)(()=>L(),[]);j.current=F;let R=t===`circle`?`circle`:`pill`,z=!f;(0,i.useImperativeHandle)(S,()=>C.current,[]);let B=(e,t)=>{if(R===`circle`)return Math.min(e,t)/2;let n=typeof l==`number`?l:(()=>{let e=O.current?.firstElementChild;if(e){let t=parseFloat(getComputedStyle(e).borderTopLeftRadius);if(Number.isFinite(t)&&t>0)return t}return M.current})();return Math.min(n,Math.min(e,t)/2)};(0,i.useEffect)(()=>{I&&Se(n,F)},[n,F,I]),(0,i.useEffect)(()=>{let e=k.current;e&&he(e,{mask:_??null})},[_]),(0,i.useEffect)(()=>{let e=k.current;e&&he(e,{paused:c})},[c]),(0,i.useEffect)(()=>{let e=k.current;if(!e)return;let t={};m!==void 0&&(t.shaderScale=m),h!==void 0&&(t.ringCssPx=h),g!==void 0&&(t.scale=g),Object.keys(t).length>0&&he(e,t)},[m,h,g]),(0,i.useLayoutEffect)(()=>{let e=w.current,t=C.current,n=T.current;if(!e||!t||!I)return;{let e=getComputedStyle(t),n=parseFloat(e.borderTopLeftRadius);M.current=Number.isFinite(n)?n:0}let r=()=>{let e=t.getBoundingClientRect(),n=Math.max(1,Math.round(e.width)),r=Math.max(1,Math.round(e.height));return{cssWidth:n,cssHeight:r,cornerRadius:B(n,r)}},i=r();k.current=de({onComposite:()=>{let e=k.current,t=A.current;e&&t&&dr(t,e.deform);let n=D.current;e&&n&&br(n,e.deform)},hostCanvas:e,cssWidth:i.cssWidth,cssHeight:i.cssHeight,cornerRadius:i.cornerRadius,kind:R,paused:c,shaderScale:m,ringCssPx:h,scale:g,mask:_??null,onFirstCopy:()=>P(!0)}),t.style.setProperty(`--mfx-radius`,`${i.cornerRadius}px`),t.style.borderRadius=`${i.cornerRadius}px`;let a=(e,t)=>{if(!_||v===`ring`)return{};let n=window.devicePixelRatio||1,r=document.createElement(`canvas`);r.width=Math.max(1,Math.round(e*n)),r.height=Math.max(1,Math.round(t*n));let i=r.getContext(`2d`);if(!i)return{};i.fillStyle=`#fff`,_(i,r.width,r.height,n);let a=i.getImageData(0,0,r.width,r.height).data,o=[],s=Math.max(1,Math.round(2*n));for(let e=s>>1;e<r.height;e+=s)for(let t=s>>1;t<r.width;t+=s)a[(e*r.width+t)*4+3]>128&&o.push({x:t/n,y:e/n});return{samplePoints:o,maskDataUrl:r.toDataURL(`image/png`)}};n&&(A.current=sr(n,{width:i.cssWidth,height:i.cssHeight,cornerRadius:i.cornerRadius,kind:R,scale:g,...a(i.cssWidth,i.cssHeight)}));let o=e=>{if(!n)return;let t=A.current;n.innerHTML=``,A.current=sr(n,{width:e.cssWidth,height:e.cssHeight,cornerRadius:e.cornerRadius,kind:R,scale:g,...a(e.cssWidth,e.cssHeight)}),t&&gr(t,A.current);let r=k.current;r&&A.current&&Ri.set(r,{handles:A.current,themeRef:j})},s=()=>p?p===!0?_r:{..._r,...p}:null,l=e=>{let t=E.current,n=k.current;xr(D.current),D.current=null;let r=s();!t||!n||!r||(D.current=vr(t,{width:e.cssWidth,height:e.cssHeight,cornerRadius:e.cornerRadius,kind:R,ring:n.ringCssPx},r))};l(i);let u=0,d=i.cssWidth,f=i.cssHeight,y=i.cornerRadius,b=new ResizeObserver(()=>{u===0&&(u=requestAnimationFrame(()=>{u=0;let e=r(),n=k.current;!n||Math.abs(e.cssWidth-d)<.5&&Math.abs(e.cssHeight-f)<.5&&Math.abs(e.cornerRadius-y)<.5||(d=e.cssWidth,f=e.cssHeight,y=e.cornerRadius,he(n,{cssWidth:e.cssWidth,cssHeight:e.cssHeight,cornerRadius:e.cornerRadius}),t.style.setProperty(`--mfx-radius`,`${e.cornerRadius}px`),t.style.borderRadius=`${e.cornerRadius}px`,o(e),l(e))}))});b.observe(t);let x=null,S=()=>{let e=k.current;if(e&&ve(e)){let e=r();o(e),l(e)}O()},O=()=>{x?.removeEventListener(`change`,S),x=typeof window.matchMedia==`function`?window.matchMedia(`(resolution: ${window.devicePixelRatio||1}dppx)`):null,x?.addEventListener(`change`,S)};O();let N=Ze(e=>{e&&k.current&&o(r())}),F=null;return typeof IntersectionObserver<`u`&&(F=new IntersectionObserver(e=>{let t=k.current;if(t)for(let n of e)ge(t,n.isIntersecting)},{rootMargin:`64px`}),F.observe(t)),k.current&&A.current&&(Ri.set(k.current,{handles:A.current,themeRef:j}),pe(k.current)),It(),zi(),()=>{Lt(),xr(D.current),D.current=null,b.disconnect(),x?.removeEventListener(`change`,S),F?.disconnect(),N(),u!==0&&cancelAnimationFrame(u);let e=k.current;e&&(Ri.delete(e),me(e),fe(e)),k.current=null,A.current=null,n&&(n.innerHTML=``)}},[R]),(0,i.useEffect)(()=>{let e=k.current;e&&he(e,{opacityMul:Math.max(0,Math.min(1,o)),glowGain:Math.max(0,s)})},[o,s,t]),(0,i.useEffect)(()=>{let e=k.current,t=C.current;if(!e||!t||!d||F!==`dark`)return;e.onAfterFrame=ki;let n=d.flatMap(e=>{let t=`current`in e?e:e.ref,n=`current`in e?1:e.strength??1;return t.current?[{el:t.current,strength:n}]:[]});for(let{el:r,strength:i}of n)Ci(r,e,t,i);return()=>{e.onAfterFrame=void 0;for(let{el:e}of n)wi(e)}},[d,F]),(0,i.useEffect)(()=>{let e=C.current,t=k.current;if(!e||!t)return;let n=B(t.cssWidth,t.cssHeight);he(t,{cornerRadius:n}),e.style.setProperty(`--mfx-radius`,`${n}px`),e.style.borderRadius=`${n}px`},[l,F,t,R]);let ee=(0,i.useMemo)(()=>({...b,"--mfx-strength":String(Math.min(1,Math.max(0,o))),opacity:+!!N,visibility:N?`visible`:`hidden`,transition:N?`opacity 0.15s ease-out`:`none`}),[b,o,N]);return I?(0,r.jsxs)(`div`,{...x,ref:C,className:y?`metal-fx-root ${y}`:`metal-fx-root`,"data-variant":t,"data-shape":R,"data-theme":F,"data-paused":c?`true`:void 0,"data-normalize":u?`true`:`false`,style:ee,children:[(0,r.jsx)(`canvas`,{ref:w,className:`metal-fx-canvas`,style:Pi}),(0,r.jsx)(`div`,{className:`metal-fx-inner`,"aria-hidden":`true`,style:Fi}),(0,r.jsx)(`div`,{ref:T,"aria-hidden":`true`,style:{...Ii,display:z?void 0:`none`}}),p?(0,r.jsx)(`div`,{ref:E,"aria-hidden":`true`,style:Li}):null,(0,r.jsx)(`div`,{ref:O,className:`metal-fx-content`,children:e})]}):(0,r.jsx)(`div`,{...x,ref:C,className:y?`metal-fx-fallback ${y}`:`metal-fx-fallback`,"data-metal-fx-unsupported":``,style:{display:`inline-flex`,...b},children:e})});Vi.displayName=`MetalFx`;function Hi(e,t,n,r){let i=getComputedStyle(n),a=t.getBoundingClientRect(),o=document.createRange();o.selectNodeContents(n);let s=o.getBoundingClientRect();o.detach(),e.save(),e.scale(r,r),e.font=`${i.fontStyle} ${i.fontWeight} ${i.fontSize} ${i.fontFamily}`,e.textAlign=`left`,e.textBaseline=`alphabetic`;let c=n.textContent??``,l=e.measureText(c),u=l.fontBoundingBoxAscent??parseFloat(i.fontSize)*.9,d=l.fontBoundingBoxDescent??parseFloat(i.fontSize)*.2,f=s.left-a.left,p=s.top-a.top+(s.height-(u+d))/2+u;e.fillText(c,f,p),e.restore()}function Ui(e,t){let n=window.devicePixelRatio||1,r=e.getBoundingClientRect(),i=document.createElement(`canvas`);i.width=Math.max(1,Math.round(r.width*n)),i.height=Math.max(1,Math.round(r.height*n));let a=i.getContext(`2d`);return a?(a.fillStyle=`#fff`,Hi(a,e,t,n),i.toDataURL(`image/png`)):null}var Wi={offsetY:1,blur:.5,alpha:.9},Gi=Object.freeze({metalOpacity:.62,shaderScale:2.8,glowGain:2.5,innerShadow:Wi});function Ki(e,t,n,r){let i=window.devicePixelRatio||1,a=t.getBoundingClientRect(),o=Math.max(1,Math.round(a.width*i)),s=Math.max(1,Math.round(a.height*i)),c=document.createElement(`canvas`);c.width=o,c.height=s;let l=c.getContext(`2d`,{willReadFrequently:!0}),u=e.getContext(`2d`);if(!l||!u)return;l.fillStyle=`#fff`,Hi(l,t,n,i);let d=l.getImageData(0,0,o,s).data,f=o*s,p=new Float32Array(f);for(let e=0,t=3;e<f;e++,t+=4)p[e]=d[t]/255;let m=Math.max(1,Math.round(r.offsetY*i))*o,h=new Float32Array(f);for(let e=0;e<f;e++){let t=e>=m?p[e-m]:0;h[e]=Math.max(0,p[e]-t)}let g=Dn(h,o,s,r.blur*i);e.width=o,e.height=s,e.style.width=`${a.width}px`,e.style.height=`${a.height}px`;let _=u.createImageData(o,s),v=_.data;for(let e=0,t=0;e<f;e++,t+=4)v[t]=255,v[t+1]=255,v[t+2]=255,v[t+3]=Math.round(Math.min(1,g[e]*p[e]*r.alpha)*255);u.putImageData(_,0,0)}var qi=`mfx-bare-style`,Ji=`.metal-fx-root[data-mfx-bare]{background:transparent!important}.metal-fx-root[data-mfx-bare]::before,.metal-fx-root[data-mfx-bare]::after{box-shadow:none!important}.metal-fx-root[data-mfx-bare] .metal-fx-inner{display:none!important}`;function Yi({children:e,font:t,color:n,strength:a=1,theme:o,reflectionTargets:s,className:c,innerShadow:l=Wi,glow:u=!1,glowGain:d=Gi.glowGain,metalOpacity:f=Gi.metalOpacity,shaderScale:p=Gi.shaderScale}){let m=(0,i.useRef)(null),h=(0,i.useRef)(null);(0,i.useEffect)(()=>{var e;if(!document.getElementById(qi)){let e=document.createElement(`style`);e.id=qi,e.textContent=Ji,document.head.appendChild(e)}(e=m.current)==null||e.setAttribute(`data-mfx-bare`,``);let t=m.current?.querySelector(`canvas.metal-fx-canvas`);t&&(t.style.zIndex=`6`);let n=m.current?.querySelector(`.metal-fx-glow-svg`)?.parentElement;n&&(n.style.zIndex=`7`)},[]),(0,i.useEffect)(()=>{var e;let t=m.current,n=h.current;if(!t||!n||!l)return;let r=document.createElement(`canvas`);r.className=`metal-fx-text-rim`,r.setAttribute(`aria-hidden`,`true`),r.style.cssText=`position:absolute;left:0;top:0;pointer-events:none;z-index:8`,t.appendChild(r);let i=()=>Ki(r,t,n,l);i();let a=!0;(e=document.fonts)==null||e.ready.then(()=>{a&&i()});let o=new ResizeObserver(i);o.observe(t);let s=null,c=()=>{s?.removeEventListener(`change`,u),s=typeof window.matchMedia==`function`?window.matchMedia(`(resolution: ${window.devicePixelRatio||1}dppx)`):null,s?.addEventListener(`change`,u)},u=()=>{a&&(i(),c())};return c(),()=>{a=!1,o.disconnect(),s?.removeEventListener(`change`,u),r.remove()}},[l]);let g=(0,i.useCallback)((e,t,n,r)=>{let i=m.current,a=h.current;i&&a&&Hi(e,i,a,r)},[]),_={font:t,color:n,letterSpacing:0,whiteSpace:`nowrap`};return(0,r.jsx)(Vi,{ref:m,preset:`chromatic`,theme:o,strength:a*f,glowGain:d,disableGlow:!u,mask:g,reflectionTargets:s,shaderScale:p,borderRadius:4,style:{background:`transparent`,borderRadius:4},children:(0,r.jsx)(`span`,{ref:h,className:c,style:_,"aria-label":e,children:e})})}var Xi=55.556,Zi=45,Qi=25,$i=18.333/2,ea={position:`absolute`,inset:0,pointerEvents:`none`},ta=(e,t)=>`inset 0px 0px ${8.333*e}px 0px rgba(255,255,255,${t}), inset 0px 0px ${8.333*e}px 0px rgba(255,255,255,${t}), inset 0px 0px 0px ${.833*e}px rgba(255,255,255,0.5), inset 0px ${.833*e}px 0px 0px rgba(255,255,255,0.78)`,na=Object.freeze({metalOpacity:.8,shaderScale:1.6,core:Object.freeze({r:46,blur:100,a:.94,size:49}),gradient:0,glow:.41});function ra({children:e=`New`,strength:t=1,theme:n,scale:a=1,reflectionTargets:o,metalOpacity:s=na.metalOpacity,shaderScale:c=na.shaderScale,core:l=na.core,gradient:u=na.gradient,glow:d=na.glow,textColor:f=`#323232`}){let p=(0,i.useRef)(null),m=s,h=(0,i.useCallback)((e,t,n,r)=>{e.beginPath(),e.roundRect(0,0,t,n,Xi*r),e.fill()},[]);return(0,r.jsx)(Vi,{ref:p,preset:`chromatic`,theme:n,strength:t*m,shaderScale:c,mask:h,glowMode:`ring`,reflectionTargets:o,borderRadius:Xi*a,style:{background:`#ffffff`,borderRadius:Xi*a},children:(0,r.jsxs)(`div`,{style:{position:`relative`,width:Zi*a,height:Qi*a,borderRadius:Xi*a},children:[(0,r.jsx)(`div`,{"aria-hidden":`true`,style:{...ea,borderRadius:Xi*a,background:`radial-gradient(ellipse ${l.size}% ${l.size}% at 50% 50%, rgba(255,255,255,1) ${l.r}%, rgba(255,255,255,0) ${Math.min(100,l.r+l.blur)}%)`,opacity:l.a}}),(0,r.jsx)(`div`,{"aria-hidden":`true`,style:{...ea,borderRadius:Xi*a,background:`linear-gradient(to bottom, rgba(255,255,255,${u}), rgba(255,255,255,0))`,boxShadow:ta(a,d)}}),(0,r.jsx)(`span`,{style:{position:`relative`,display:`flex`,alignItems:`center`,justifyContent:`center`,boxSizing:`border-box`,width:Zi*a,height:Qi*a,paddingLeft:$i*a,paddingRight:$i*a,font:`600 ${12.222*a}px/1.4 Inter, sans-serif`,color:f,letterSpacing:0,whiteSpace:`nowrap`},"aria-label":e,children:e})]})})}var ia=Object.freeze({enabled:!0,applyTo:`ring`,strength:.74,fadeInMs:200,fadeOutMs:350,smoothMs:140,reach:36,blob:13,liquidBlob:10,maxDisp:9,gain:.6,pressGain:.55,pullGain:.49,press:5,liquid:7.5,liquidReach:8,liquidStiffness:53,liquidDamping:9,stiffness:260,damping:13,mass:1,follow:.32,mapRes:2,smooth:.25}),aa={...ia};function oa(e){Object.assign(aa,e)}function sa(){Object.assign(aa,ia)}function ca(e,t=()=>aa){(0,i.useEffect)(()=>{let n=e.current;if(!n||typeof document>`u`)return;let r=n.querySelector(`canvas.metal-fx-canvas`),i=n.querySelector(`.metal-fx-inner`),a=null,o=null,s=!1,c=!1,l=0,u=0,d=0,f=0,p=0,m=0,h=0,g=0,_=0,v=0,y=0,b=0,x=0,S=0,C=0,w=0,T=0,E=0,D=NaN,O=NaN,k=NaN,A=NaN,j=NaN,M=0,N=0,P=0,F=1,I=1,L=(e,t,n)=>{let r=e-l,i=t-u,a=r*r+i*i,o=Math.exp(-a/F),s=Math.exp(-a/I);n.x=M*o+r*P*s,n.y=N*o+i*P*s},R={x:0,y:0},z=(e,t,n)=>{L(e,t,R),n.x=e+R.x,n.y=t+R.y},B=`mfx-bend-style`;if(!document.getElementById(B)){let e=document.createElement(`style`);e.id=B,e.textContent=`.metal-fx-root[data-mfx-bend]::before,.metal-fx-root[data-mfx-bend]::after{box-shadow:none!important}`,document.head.appendChild(e)}let ee=!1,te=null,ne=n.style.background,V=i?.style.visibility??``,re=e=>{if(!e||e===`none`)return null;let t=e.match(/^(rgba?\([^)]*\)|#[0-9a-fA-F]+|[a-z]+)\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px\s+(-?[\d.]+)px/);return t?{color:t[1],spread:Math.abs(parseFloat(t[5]))}:null},ie=e=>{if(ee||!r)return;let t=re(getComputedStyle(n,`::after`).boxShadow),a=i?re(getComputedStyle(i).boxShadow):null,o=i&&parseFloat(getComputedStyle(i).inset)||0;te={fill:getComputedStyle(n).backgroundColor,rim:t&&t.spread>0?{inset:0,width:t.spread,color:t.color}:null,hairline:a&&a.spread>0?{inset:o,width:a.spread,color:a.color}:null},n.style.background=`transparent`,n.setAttribute(`data-mfx-bend`,``),i&&(i.style.visibility=`hidden`),_e(r,z,te,e),ee=!0},ae=()=>{!ee||!r||(_e(r,null,null,0),n.style.background=ne,n.removeAttribute(`data-mfx-bend`),i&&(i.style.visibility=V),ee=!1)},H=`mfx-bend-${Math.random().toString(36).slice(2,8)}`,U=`http://www.w3.org/2000/svg`,W=.75,G=document.createElementNS(U,`svg`);G.setAttribute(`aria-hidden`,`true`),G.style.cssText=`position:absolute;width:0;height:0;overflow:hidden;pointer-events:none`;let oe=document.createElementNS(U,`filter`);oe.setAttribute(`id`,H),oe.setAttribute(`x`,`-${W*100}%`),oe.setAttribute(`y`,`-${W*100}%`),oe.setAttribute(`width`,`250%`),oe.setAttribute(`height`,`250%`),oe.setAttribute(`color-interpolation-filters`,`sRGB`);let se=document.createElementNS(U,`feFlood`);se.setAttribute(`flood-color`,`rgb(128,128,0)`),se.setAttribute(`flood-opacity`,`1`),se.setAttribute(`result`,`neutral`);let K=document.createElementNS(U,`feImage`);K.setAttribute(`result`,`img`),K.setAttribute(`preserveAspectRatio`,`none`);let ce=document.createElementNS(U,`feComposite`);ce.setAttribute(`in`,`img`),ce.setAttribute(`in2`,`neutral`),ce.setAttribute(`operator`,`over`),ce.setAttribute(`result`,`map`);let q=document.createElementNS(U,`feDisplacementMap`);q.setAttribute(`in`,`SourceGraphic`),q.setAttribute(`in2`,`map`),q.setAttribute(`xChannelSelector`,`R`),q.setAttribute(`yChannelSelector`,`G`),q.setAttribute(`result`,`bent`);let le=document.createElementNS(U,`feGaussianBlur`);le.setAttribute(`in`,`bent`),le.setAttribute(`stdDeviation`,`0`);for(let e of[se,K,ce,q,le])oe.appendChild(e);G.appendChild(oe),document.body.appendChild(G);let ue=document.createElement(`canvas`),J=ue.getContext(`2d`,{alpha:!1,willReadFrequently:!0}),Y=null,de=null,fe=!1,pe=n.style.filter,me=()=>{fe&&=(n.style.filter=pe,!1)},he=(e,t,r,i)=>{if(!J)return;let a=Math.max(.25,e.mapRes),o=-t*W,s=-r*W,c=t*2.5,d=r*2.5,f=Math.max(2,Math.round(c*a)),p=Math.max(2,Math.round(d*a));(ue.width!==f||ue.height!==p||!Y||!de)&&(ue.width=f,ue.height=p,Y=J.createImageData(f,p),de=new Uint32Array(Y.data.buffer)),de.fill(4278222976);let m=Y.data,h=3*Math.max(e.blob,e.liquidBlob),g=Math.max(0,Math.floor((l-h-o)*a)),_=Math.min(f-1,Math.ceil((l+h-o)*a)),v=Math.max(0,Math.floor((u-h-s)*a)),y=Math.min(p-1,Math.ceil((u+h-s)*a)),b=255/i;for(let e=v;e<=y;e++){let t=s+(e+.5)/a,n=(e*f+g)*4;for(let e=g;e<=_;e++,n+=4){let r=o+(e+.5)/a;L(r,t,R);let i=127.5-R.x*b;i=i<0?0:i>255?255:i;let s=127.5-R.y*b;s=s<0?0:s>255?255:s,m[n]=i,m[n+1]=s}}J.putImageData(Y,0,0),K.setAttribute(`x`,o.toFixed(2)),K.setAttribute(`y`,s.toFixed(2)),K.setAttribute(`width`,c.toFixed(2)),K.setAttribute(`height`,d.toFixed(2)),K.setAttribute(`href`,ue.toDataURL(`image/png`)),q.setAttribute(`scale`,i.toFixed(2)),le.setAttribute(`stdDeviation`,Math.max(0,e.smooth).toFixed(3)),fe||=(n.style.filter=`url(#${H})`,!0)},ge=()=>{w===0&&(T=performance.now(),w=requestAnimationFrame(ve))},ve=e=>{w=0;let i=t(),o=Math.min(.032,Math.max(.001,(e-T)/1e3));T=e;let L=n.getBoundingClientRect(),R=L.width,z=L.height,B=R/2,te=z/2,ne=0,V=0;if(b=0,i.enabled&&a){let e=a.x-L.left,t=a.y-L.top,n=e-B,r=t-te,s=Math.hypot(n,r),d=Math.min(R,z)/2,f=Math.max(R,z)/2+i.reach,p=c;c=s<f;let m=Math.max(0,1-Math.abs(s-d)/Math.max(1,i.liquidReach));if(b=m*m*(3-2*m),c){p||(l=e,u=t);let a=1-(1-Math.min(.999,i.follow))**(o*60);l+=(e-l)*a,u+=(t-u)*a;let c=1-Math.max(0,(s-(f-i.reach))/i.reach);ne=S*(i.gain/100)*c,V=C*(i.gain/100)*c;let m=s>.001?n/s:0,h=s>.001?r/s:0,g=d-s;if(g>0){let e=g*i.pressGain;ne-=m*e,V-=h*e}else{let e=-g,t=Math.max(0,1-e/Math.max(1,i.reach)),n=e*i.pullGain*(t*t*(3-2*t));ne+=m*n,V+=h*n}let _=Math.hypot(ne,V);_>i.maxDisp&&(ne*=i.maxDisp/_,V*=i.maxDisp/_)}}else c=!1;S*=Math.exp(-o*12),C*=Math.exp(-o*12);let re=1-Math.exp(-(o*1e3)/Math.max(1,i.smoothMs));_+=(ne-_)*re,v+=(V-v)*re;let H=Math.max(.05,i.mass);p+=(-i.stiffness*(d-_)-i.damping*p)/H*o,m+=(-i.stiffness*(f-v)-i.damping*m)/H*o,d+=p*o,f+=m*o;let U=s&&c&&i.enabled?i.press:0,W=c&&i.enabled?i.liquid*(b+(s?.5:0)):0;y+=(W-y)*re,g+=(-i.liquidStiffness*(h-y)-i.liquidDamping*g)/H*o,h+=g*o;let G=c&&i.enabled?1:0,oe=Math.max(1,G?i.fadeInMs:i.fadeOutMs)/3;x+=(G-x)*(1-Math.exp(-(o*1e3)/oe)),x<.002&&G===0&&(x=0);let se=!c&&x===0&&Math.hypot(d,f)<.05&&Math.hypot(p,m)<1&&Math.abs(h)<.05&&U===0;if(i.applyTo===`ring`?me():ae(),se){d=f=p=m=h=g=0,_=v=y=0,D=O=k=A=j=NaN,ae(),me();return}let K=Math.max(0,i.strength)*x,ce=B-l,q=te-u,le=Math.hypot(ce,q)||1;ce/=le,q/=le;let ue=Math.max(.5,i.blob),J=Math.max(.5,i.liquidBlob);F=2*ue*ue,I=2*J*J,M=(d+ce*U)*K,N=(f+q*U)*K,P=h/J*K;let Y=!(Math.abs(d-D)<.05&&Math.abs(f-O)<.05&&Math.abs(h-k)<.05&&Math.abs(l-A)<.05&&Math.abs(u-j)<.05),de=e-E>=1e3/60-.5;if(Y&&de)if(E=e,D=d,O=f,k=h,A=l,j=u,i.applyTo===`ring`&&r){let e=Math.ceil((i.maxDisp+i.liquid*1.5)*Math.max(1,i.strength))+4;ie(e),ye(r)}else{let e=Math.max(1,(i.maxDisp+i.liquid*1.5)*2*Math.max(1,i.strength));he(i,R,z,e)}else i.applyTo===`ring`&&r&&!ee&&ie(Math.ceil((i.maxDisp+i.liquid*1.5)*Math.max(1,i.strength))+4);w=requestAnimationFrame(ve)},be=e=>{let t=performance.now();if(o){let n=Math.max(.004,(t-o.t)/1e3),r=1-Math.exp(-n/.04);S+=((e.clientX-o.x)/n-S)*r,C+=((e.clientY-o.y)/n-C)*r}o={x:e.clientX,y:e.clientY,t},a={x:e.clientX,y:e.clientY},ge()},xe=()=>{a=null,o=null,ge()},Se=()=>{s=!0,ge()},Ce=()=>{s=!1,ge()};return document.addEventListener(`pointermove`,be,{passive:!0}),document.addEventListener(`pointerleave`,xe),window.addEventListener(`blur`,xe),n.addEventListener(`pointerdown`,Se),document.addEventListener(`pointerup`,Ce),document.addEventListener(`pointercancel`,Ce),()=>{w!==0&&cancelAnimationFrame(w),document.removeEventListener(`pointermove`,be),document.removeEventListener(`pointerleave`,xe),window.removeEventListener(`blur`,xe),n.removeEventListener(`pointerdown`,Se),document.removeEventListener(`pointerup`,Ce),document.removeEventListener(`pointercancel`,Ce),ae(),me(),G.parentNode&&G.parentNode.removeChild(G)}},[e,t])}function la(e){(0,i.useEffect)(()=>{var t;let n=e.current;if(!n)return;n.setAttribute(`data-metal-fx-text`,``);let r=0,i=!1,a=0,o=()=>{if(i)return;let e=n.querySelector(`:scope > [data-metal-fx-reflection]`);if(!e){a++<300&&(r=requestAnimationFrame(o));return}a=0;let t=Ui(n,n);if(!t)return;let s=`url("${t}")`;e.style.maskImage=s,e.style.webkitMaskImage=s,e.style.maskRepeat=`no-repeat`,e.style.webkitMaskRepeat=`no-repeat`,e.style.maskSize=`100% 100%`,e.style.webkitMaskSize=`100% 100%`,e.style.mixBlendMode=`normal`};o();let s=new ResizeObserver(()=>o());s.observe(n),(t=document.fonts)==null||t.ready.then(()=>o());let c=new MutationObserver(e=>{for(let t of e)for(let e of Array.from(t.addedNodes))if(e instanceof HTMLElement&&e.hasAttribute(`data-metal-fx-reflection`)){o();return}});return c.observe(n,{childList:!0}),()=>{i=!0,r&&cancelAnimationFrame(r),s.disconnect(),c.disconnect()}},[e])}export{aa as BEND,ia as BEND_DEFAULTS,$e as CURSOR_LIGHT,Qe as CURSOR_LIGHT_DEFAULTS,S as FIT_CONTAIN,C as FIT_COVER,x as FIT_NONE,X as GLOW,qe as GLOW_DEFAULTS,Ke as GLOW_MARKUP_KEYS,na as METAL_BADGE_DEFAULTS,Gi as METAL_TEXT_DEFAULTS,ra as MetalBadge,Vi as MetalFx,Yi as MetalText,T as PRESETS,ii as REFLECTION_OCCLUDER,ri as REFLECTION_OCCLUDER_DEFAULTS,_r as RIM_DEFAULTS,_ as SHAPE_CIRCLE,v as SHAPE_DAISY,y as SHAPE_DIAMOND,b as SHAPE_METABALLS,g as SHAPE_NONE,de as createInstance,fe as destroyInstance,we as getSharedPreset,a as hexToRgb,o as hexToRgba,L as isMetalFxSupported,Hi as paintTextRun,Te as pauseShared,ye as redrawInstance,sa as resetBendConfig,tt as resetCursorLightConfig,Xe as resetGlowConfig,oi as resetReflectionOccluderConfig,Ee as resumeShared,oa as setBendConfig,et as setCursorLightConfig,vt as setCursorSprite,Ye as setGlowConfig,_e as setInstanceDeform,ai as setReflectionOccluderConfig,Se as setSharedPreset,Ce as setSharedPresetMode,Ze as subscribeGlowConfig,Ui as textMaskDataUrl,he as updateInstance,ca as useMetalBend,la as useMetalTextReflection};