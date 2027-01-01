function e(e,t,{omega:n,zeta:r},i){let a=e.x-t;if(r>.9995){let r=e.v+n*a,o=Math.exp(-n*i);e.x=t+(a+r*i)*o,e.v=(e.v-n*r*i)*o}else{let o=n*Math.sqrt(1-r*r),s=(e.v+r*n*a)/o,c=Math.exp(-r*n*i),l=Math.cos(o*i),u=Math.sin(o*i),d=(a*l+s*u)*c;e.x=t+d,e.v=c*o*(s*l-a*u)-r*n*d}let o=Math.max(1,Math.abs(t)),s=Math.abs(e.x-t)<5e-4*o&&Math.abs(e.v)<.005*o;return s&&(e.x=t,e.v=0),!s}var t={amount:3.55,stack:3,select:.45,selectReach:1.6,selectSpread:1.2,selectLeave:.5,reach:1.65,spread:3,hold:.2,riseSpeed:60,fadeSpeed:5.5,spreadSpeed:5,cover:.9,coverUntil:.1,coverFadeSpeed:10,halo:.35},n={line:1,band:.7,depth:.58,fall:1,soft:1,gain:1.8,dim:.65,under:.08,underFull:.24,reach:.55,reachMin:24,reachMax:96,near:.25,mid:.35,far:.4,bounce:.6,tint:1,fade:600},r={...t,reach:.7,spread:.7,riseSpeed:24,coverUntil:.5},i={hold:.05,riseSpeed:90,fadeSpeed:11,spreadSpeed:10},a={...t,stack:3.5,hold:.5};({...r}),a.stack,a.hold;var o={on:!0,strength:.3,strengthDark:.16,press:1,size:.9,sizeMin:36,sizeMax:180,rise:.24,riseBounce:.2,fade:.42},s={press:{omega:16,zeta:.6},hoverX:{omega:17,zeta:.42},hoverY:{omega:12,zeta:.34},dropletOut:{omega:5,zeta:.72},dropletIn:{omega:13,zeta:.7},budBody:{omega:9,zeta:.6},budOut:{omega:10.8,zeta:.75},budIn:{omega:31.46,zeta:1},slide:{omega:14,zeta:.75},drag:{omega:40,zeta:.999}},c={on:!0,smallUntil:72,smallReach:4,smallReachPerPx:.15,reach:3,reachPerPx:.04,reachMax:10,resistance:.55,follow:.18,followPerPx:5e-4,release:.5,releaseBounce:.42,stretch:.5,stretchPerSpeed:7e-5,stretchPerDrift:5e-5,smallStretchMax:.2,stretchMax:.12,driftIn:12,driftOut:10},l={on:!0,reach:1.2,reachMin:2,reachMax:6,light:.07,lightFade:1};function u(e){return l.on?Math.min(Math.max(l.reach*e,l.reachMin),Math.max(l.reachMin,l.reachMax)):0}var d={wait:.117,lead:.05,stagger:.02,from:.5,seed:.35,grown:.55,grownStep:.05,overshoot:.06,softness:.26},f=new WeakSet,p=`[data-glass-tempo=quick]{--glass-swap-time:.25s;--glass-swap-ease:cubic-bezier(0.23,1,0.32,1);--glass-letter-time:.25s;--glass-letter-ease:cubic-bezier(0.23,1,0.32,1)}
[data-glass-tempo=default]{--glass-swap-time:.38s;--glass-swap-ease:cubic-bezier(.2,.8,.2,1);--glass-letter-time:.4s;--glass-letter-ease:ease-out}`;function m(e,t,n=.55){return t>0?Math.sign(e)*t*(1-1/(Math.abs(e)*n/t+1)):0}var h=(e,t,n)=>e+(t-e)*n,g=(e,t=0,n=1)=>Math.max(t,Math.min(n,e)),_=(e,t,n)=>{let r=g((n-e)/(t-e));return r*r*(3-2*r)},v=(e,t,n)=>[h(e[0],t[0],n),h(e[1],t[1],n),h(e[2],t[2],n)],y=e=>`rgb(${Math.round(e[0]*255)} ${Math.round(e[1]*255)} ${Math.round(e[2]*255)})`,b=e=>!!e&&e!==`transparent`&&!/rgba\(.*,\s*0\)$/.test(e)&&!/\/\s*0\)$/.test(e);function x(e){for(let t=e;t;t=t.parentElement){let e=getComputedStyle(t).backgroundColor;if(b(e))return e}return getComputedStyle(document.documentElement).colorScheme.includes(`dark`)?`black`:`white`}var ee=[`uDrops[0]`,`uDrops[1]`,`uDrops[2]`,`uDrops[3]`],te=`#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`,ne=`#version 300 es
precision highp float;
uniform sampler2D uWas, uNext;
uniform vec4 uMix;
out vec4 o;
void main() {
  vec2 st = gl_FragCoord.xy / vec2(textureSize(uNext, 0)) + uMix.xy;
  o = mix(textureLod(uWas, st, 0.0), texelFetch(uNext, ivec2(gl_FragCoord.xy), 0), uMix.z);
}
`,re=`#version 300 es
precision highp float;
uniform vec2 uSize, uCenter, uHalf, uLightDir, uRoom;
uniform vec2 uAt;
uniform float uUnit, uDevicePx, uRadius, uBevel, uBodyX, uBand, uFieldRadius;
uniform vec4 uCorners, uFieldCorners;
#ifdef DROPS
uniform vec3 uDrop;
uniform vec4 uDrops[4];
uniform float uDropCount;
#endif
uniform float uNever;
uniform vec4 uBlob;
uniform vec2 uBlobShape, uBlobNeck, uBlobFade;
uniform vec4 uBlobLine;
uniform float uRim, uCaustic, uInner, uTopRefl, uTopBase, uRimWidth, uFresnel;
uniform float uShadow, uShadowSoft, uShadowOffset, uShadowFlush;
uniform float uLightMix, uEdgeClear;
uniform vec3 uSurface, uColor, uBorder;
uniform float uBorderWidth, uBorderAlpha;
uniform vec4 uOutline;
uniform float uOutlineWidth;
uniform sampler2D uBack, uFront;
uniform float uTextured, uRefract, uMag, uDisp, uBlurCenter, uBlurEdge, uBlurShift, uFrost, uFrostBlur, uFrostMix;
uniform float uFrostEdge, uSaturation, uBendCurve, uEdgeBand;
#ifdef BEND
uniform vec2 uRadial;
uniform vec4 uBezel;
#else
const vec2 uRadial = vec2(0.0);
const vec4 uBezel = vec4(0.0);
#endif
uniform float uBezelShine;
#ifdef FACE
#ifdef TAB
uniform vec4 uTab;
#else
const vec4 uTab = vec4(0.0, 0.0, 1.0, 0.0);
#endif
uniform vec4 uFace, uFaceBend, uFaceLight, uFaceCast;
uniform float uFaceAim;
uniform vec3 uFaceMore;
uniform vec4 uFaceTint;
uniform vec2 uFaceMade;
uniform vec4 uFrame;
uniform vec2 uFrameOn;
uniform vec3 uKept;
uniform highp sampler2DArray uKeptPic;
#endif
uniform vec4 uGlow;
uniform vec2 uGlowHalo;
uniform float uGlowBlob;
uniform vec4 uLight;
uniform vec4 uBlobMat;
uniform vec4 uBlobLook;
uniform sampler2D uFrostPic;
#ifdef PASS
uniform vec4 uFrostPass;
#else
const vec4 uFrostPass = vec4(0.0);
#endif
uniform float uBackSkip;
uniform float uCssPx;
uniform sampler2D uAround;
uniform vec4 uAroundBox;
uniform float uAroundScale, uReach;
uniform vec4 uMirror, uSeen;
uniform vec2 uBounce;
uniform float uFall, uSoft;
uniform vec2 uUnder;
uniform float uNearCount;
uniform vec4 uNear[4], uNearShape[4], uNearTint[4], uNearLine[4], uNearLook[4], uNearShade[4], uNearMirror[4], uNearGlow[4], uNearLight[4];
uniform vec2 uNearPair[4];
uniform float uNearFade;
out vec4 outColor;

vec2 toUv(vec2 d) {
  vec2 q = d * uUnit;
  return clamp(vec2(q.x / uSize.x, 1.0 - q.y / uSize.y), vec2(0.0005), vec2(0.9995));
}
vec3 backdrop(vec2 st, float lod) {
  vec4 c = textureLod(uBack, st, max(lod - uBackSkip, 0.0));
  return c.rgb + (1.0 - c.a) * uSurface;
}
vec3 around(vec2 d, float spread) {
  vec2 st = clamp((d - uAroundBox.xy) / uAroundBox.zw, vec2(0.002), vec2(0.998));
  vec4 c = textureLod(uAround, vec2(st.x, 1.0 - st.y), log2(max(spread * uAroundScale, 1.0)));
  return c.rgb + (1.0 - c.a) * uSurface;
}
#ifdef FACE
float tabProfile(float within, float band) {
  float t = clamp(within / max(band, 1e-4), 0.0, 1.0);
  return 1.0 - sqrt(t * (2.0 - t));
}
float faceCover(float d, float px) {
  return 1.0 - smoothstep(-0.8 * px, 0.8 * px, d);
}
float faceLine(float d, float width, float px) {
  float line = 7.0 * (faceCover(d - width * 0.173, px) + faceCover(d - width * 0.827, px)) + 16.0 * faceCover(d - width * 0.5, px);
  return max(line / 30.0 - faceCover(d, px), 0.0);
}
float faceEdge(float x) {
  float a = abs(x) * 0.70710678;
  float t = 1.0 + a * (0.278393 + a * (0.230389 + a * (0.000972 + a * 0.078108)));
  float t2 = t * t;
  return 0.5 * (1.0 + sign(x) * (1.0 - 1.0 / (t2 * t2)));
}
float faceLuma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
vec3 faceFinish(vec3 seen, vec2 n, float d, float px, vec2 light, float follow) {
  if (d <= -18.0 || follow < 0.0) return seen;
  float depth = max(-d, 0.0);
  vec2 from = normalize(mix(vec2(0.0, -1.0), uLightDir, follow) + vec2(1e-4, 0.0));
  float facing = follow > 0.0 ? dot(n, from) : -n.y;
  float flank = 1.0 - abs(facing);
  float bump = depth < 7.0 ? smoothstep(0.0, 7.0, depth) : 1.0 - smoothstep(7.0, 18.0, depth);
  seen *= 1.0 - 0.019 * (max(facing, 0.0) * bump + flank * (1.0 - smoothstep(5.0, 17.0, depth)));
  float shine = abs(facing * facing * facing);
  shine *= mix(1.0, facing > 0.0 ? 2.8 : 0.6, follow);
  seen += (1.0 - seen) * light.y * shine * max(1.0 - depth / 6.0, 0.0);
  return min(seen + light.x * shine * faceLine(-d, 1.02, px) / max(faceCover(d, px), 1e-4), vec3(1.0));
}
float faceHairline(vec3 page, vec2 n, float d, float px, vec2 dark) {
  return faceLine(d, 0.85, px) * min(dark.x * mix(dark.y, 1.0, 1.0 - abs(n.y)) / max(faceLuma(page), 0.35), 0.9);
}
vec3 tabField(vec2 p, vec2 h) {
  float r = min(h.x, h.y);
  vec2 v = p - clamp(p, r - h, h - r);
  float l = length(v);
  return vec3(l > 1e-4 ? v / l : vec2(0.0, -1.0), l - r);
}
vec2 tabUv(vec2 p) {
  return toUv(uCenter + vec2(uBodyX, 0.0) + p * uCssPx * uFaceCast.w);
}
vec3 tabSeen(vec2 p, vec2 h) {
  vec3 f = tabField(p, h);
  if (f.z >= 0.0) return backdrop(tabUv(p), 0.0);
  float within = -f.z;
  float size = 2.0 * min(h.x, h.y);
  float inner = min(60.0, 0.15 * size) * uTab.x * tabProfile(within, min(0.1 * size, 20.0) * uTab.x);
  float below = 9.0 * uTab.y * tabProfile(within + inner, 36.0);
  vec3 ground = backdrop(tabUv(p + f.xy * (below * uTab.x - inner)), 0.0);
  float material = 0.2 * size * uTab.x * tabProfile(within, 0.16 * size);
  float content = 17.5 * uTab.x * tabProfile(within + material, 11.2);
  vec4 label = textureLod(uFront, tabUv((p - f.xy * (material + content)) / max(uTab.z, 1e-3)), 0.0);
  label.rgb = min(label.rgb + label.a * uTab.w * 0.62 * max(ground - 0.06, 0.0), vec3(label.a));
  return label.rgb + ground * (1.0 - label.a);
}
vec3 tabLens(vec2 p) {
  vec2 h = uHalf / (uCssPx * uFaceCast.w);
  float px = uDevicePx / (uCssPx * uFaceCast.w);
  vec3 f = tabField(p, h);
  vec2 n = f.xy;
  float depth = max(-f.z, 0.0);
  vec3 seen = tabSeen(p, h);
  if (depth < 14.0) {
    vec2 way = mat2(-0.258819, 0.965926, 0.965926, 0.258819) * n * (2.0 * min(h.x, h.y) * uTab.x / 57.0);
    vec3 w1 = tabSeen(p + way, h);
    vec3 c1 = tabSeen(p - way, h);
    vec3 w2 = tabSeen(p + 2.0 * way, h);
    vec3 c2 = tabSeen(p - 2.0 * way, h);
    vec3 w3 = tabSeen(p + 3.0 * way, h);
    vec3 c3 = tabSeen(p - 3.0 * way, h);
    vec3 parted = vec3(
      (w1.r + 2.0 * w2.r + 3.0 * w3.r) / 6.0,
      (3.0 * seen.g + 2.0 * (w1.g + c1.g) + w2.g + c2.g) / 9.0,
      (c1.b + 2.0 * c2.b + 3.0 * c3.b) / 6.0);
    seen = mix(seen, parted, (1.0 - depth / 14.0) * smoothstep(0.0, px, depth) * uTab.x);
  }
  return seen;
}
vec4 tabFace(vec2 p) {
  vec2 h = uHalf / uCssPx;
  float px = uDevicePx / uCssPx;
  vec3 f = tabField(p, h);
  vec2 n = f.xy;
  float d = f.z;
  float cover = faceCover(d, px);
  float dark = 0.0;
  if (cover < 1.0) {
    float sigma = mix(1.0, 3.0, uTab.x);
    float drop = tabField(p - vec2(0.0, 8.0), h).z;
    dark = 0.1 * uTab.x * (faceEdge((drop + 4.0) / sigma) - faceEdge(drop / sigma));
    dark += min((1.45 + 0.6 * abs(n.y)) * faceHairline(backdrop(toUv(uCenter + vec2(uBodyX, 0.0) + p * uCssPx), 0.0), n, d, px, uFaceLight.zw), 0.95) * uTab.x * (1.0 - dark);
  }
  if (cover <= 0.0) return vec4(0.0, 0.0, 0.0, dark);
  vec3 seen = tabLens(p / uFaceCast.w);
  float depth = max(-d, 0.0);
  float weight = uTab.x * (1.0 - smoothstep(0.16, 0.4, depth / min(h.x, h.y)));
  if (weight > 0.0) {
    vec3 lit = faceFinish(seen, n, d, px, uFaceLight.xy, uFaceAim);
    lit *= 1.0 - min(faceLine(-d, px * 0.9, px) / max(cover, 1e-4), 1.0) * mix(0.16, 0.07 * (1.0 - abs(n.y)), uTab.w);
    seen = mix(seen, lit, weight);
  }
  return vec4(seen * cover, cover + dark * (1.0 - cover));
}
#endif
vec3 frosted(vec2 p, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    float w = exp(-0.5 * r * r / (sigma * sigma));
    sum += backdrop(toUv(p + r * vec2(cos(a), sin(a))), lod) * w;
    total += w;
  }
  return sum / total;
}
vec3 bent(vec2 p, vec2 bend, float split, float lod) {
  return vec3(
    backdrop(toUv(p + bend * (1.0 + split)), lod).r,
    backdrop(toUv(p + bend), lod).g,
    backdrop(toUv(p + bend * (1.0 - split)), lod).b);
}
float roundRect(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
#ifdef FACE
vec2 squircleTurn(float s, float psi) {
  float from = 1.5707963 - 0.7853982 * s;
  if (s < 1e-3 || psi <= from) return vec2(1.0, 0.0);
  float span = 1.5707963 + atan(s) - from;
  float root = sqrt(1.0 + s * s);
  float m1 = s * root * span;
  float k1 = s * s * (-0.76417 + s * (0.00658 + s * (1.63745 - 0.77474 * s)));
  float k2 = s * s * (0.29963 + s * (-0.15395 + s * (0.60184 + 0.57503 * s)));
  float u = clamp((psi - from) / span, 0.0, 1.0);
  float v = 1.0 - u;
  float bump = u * u * v * v;
  float bumps = 2.0 * u * v * v - 2.0 * u * u * v;
  float at = 1.0 + u * u * ((3.0 - 2.0 * u) * (root - 1.0) + (u - 1.0) * m1) + k1 * bump + k2 * bump * u;
  float slope = u * (6.0 * v * (root - 1.0) + (3.0 * u - 2.0) * m1) + k1 * bumps + k2 * (bumps * u + bump);
  return vec2(at, slope / span);
}
float squircle(vec2 p, vec2 b, float r, float much) {
  r = min(r, min(b.x, b.y));
  vec2 q = abs(p) - b + r;
  float edge = max(q.x, q.y) - r;
  if (r < 1e-3) return edge;
  vec2 s = clamp(b / r - 1.0, 0.0, 0.8125 * much);
  float span = length(q);
  if (span < 1e-4 || q.y < -s.y * q.x || q.x < -s.x * q.y) return edge;
  float phi = atan(q.y, q.x);
  bool top = phi > 0.7853982;
  vec2 turn = squircleTurn(top ? s.x : s.y, top ? phi : 1.5707963 - phi);
  float slope = turn.y / turn.x;
  return max((span - r * turn.x) * inversesqrt(1.0 + slope * slope), edge);
}
#endif
float bodyRect(vec2 p, vec4 r) {
#ifdef FACE
  if (uFaceMade.y > 0.0) return squircle(p, uHalf, p.x < 0.0 ? (p.y < 0.0 ? r.x : r.w) : (p.y < 0.0 ? r.y : r.z), uFaceMade.y);
#endif
  return roundRect(p, uHalf, p.x < 0.0 ? (p.y < 0.0 ? r.x : r.w) : (p.y < 0.0 ? r.y : r.z));
}
float melt(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (a - b) / k, 0.0, 1.0);
  return mix(a, b, h) - k * h * (1.0 - h);
}
float bodyShape(vec2 p) {
  float body = bodyRect(p - vec2(uBodyX, 0.0), uCorners);
#ifdef DROPS
  if (uDrop.y > 0.0) {
    float d = length(p - vec2(uDrop.x, 0.0)) - uDrop.y;
    float k = max(uDrop.z, 1e-3);
    float h = clamp(0.5 + 0.5 * (d - body) / k, 0.0, 1.0);
    body = mix(d, body, h) - k * h * (1.0 - h);
  }
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uDropCount) break;
    body = melt(length(p - uDrops[i].xy) - uDrops[i].z, body, max(uDrops[i].w, 1e-3));
  }
#endif
  return body;
}
float blobRect(vec2 p) {
#ifdef FACE
  if (uFrameOn.y > 0.0) return squircle(p - uBlob.xy, uBlob.zw, uBlobShape.x, 1.0);
#endif
  return roundRect(p - uBlob.xy, uBlob.zw, uBlobShape.x);
}
float blobSoft(vec2 p) {
  float k = uBlobShape.y;
  if (uBlobNeck.y > 0.0) {
    float n = (p.x - uBlobNeck.x) / uBlobNeck.y;
    k *= exp(0.2 - sqrt(n * n + 0.04));
  }
  if (uBlobFade.x > 0.0) {
    float back = smoothstep(-uHalf.y, -uHalf.y + 2.0 * uHalf.y * max(uBlobFade.y, 0.01), p.y * sign(uBlob.y));
    k *= mix(1.0, back, uBlobFade.x);
  }
  return max(k, 1e-3);
}
float selfShape(vec2 p) {
  float s = bodyShape(p);
#ifdef BLOB
  if (uBlobShape.y <= 0.0) return s;
  return melt(blobRect(p), s, blobSoft(p));
#else
  return s;
#endif
}
float nearBox(int i, vec2 p) {
  return roundRect(p - uNear[i].xy, uNear[i].zw, uNearShape[i].x);
}
float shape(vec2 p) {
  float s = selfShape(p);
#if defined(NEAR) || defined(BLOB)
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uNearCount) break;
    s = melt(nearBox(i, p), s, max(uNearShape[i].z, 1e-3));
  }
#else
  if (uNever > 0.0) s = min(s, length(p) - uNever);
#endif
  return s;
}
float caster(vec2 p) {
  return uBlobShape.y > 0.0 && uBlobLine.z > 0.5 ? bodyShape(p) : shape(p);
}
float field(vec2 p) {
  float f = bodyRect(p - vec2(uBodyX, 0.0), uFieldCorners);
#ifdef BLOB
  if (uBlobShape.y > 0.0) f = melt(blobRect(p), f, blobSoft(p));
#endif
#ifdef NEAR
  for (int i = 0; i < 4; i++) {
    if (float(i) >= uNearCount) break;
    f = melt(roundRect(p - uNear[i].xy, uNear[i].zw, uNearShape[i].y), f, max(uNearShape[i].z, 1e-3));
  }
#endif
  return f;
}
float dim(float k) { return pow(clamp(k, 0.0, 1.0), 1.0 / 2.2); }
vec3 dim(vec3 k) { return pow(clamp(k, 0.0, 1.0), vec3(1.0 / 2.2)); }
float height(vec2 p, float bevel) {
  float t = pow(clamp(-shape(p) / bevel, 0.0, 1.0), 1.0 / 1.4);
  return sqrt(1.0 - (1.0 - t) * (1.0 - t));
}
float radialRatio(float d) {
  return clamp(1.0 - abs(d) / (min(uHalf.x, uHalf.y) * uEdgeBand / 0.35), 0.0, 1.0);
}
vec2 radialBend(vec2 q, float d) {
  vec2 c = q - vec2(uBodyX, 0.0);
  float k = pow(radialRatio(d), uBendCurve) * smoothstep(1.5 * uCssPx, -0.5 * uCssPx, d);
  return -c / max(length(c), 1e-4) * k * uRadial;
}
vec3 frostedRadial(vec2 q, float dq, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    vec2 t = q + r * vec2(cos(a), sin(a));
    float dt = shape(t);
    float w = exp(-0.5 * r * r / (sigma * sigma)) * step(dt, 0.0);
    sum += backdrop(toUv(uCenter + t + radialBend(t, dt)), lod) * w;
    total += w;
  }
  return total > 1e-4 ? sum / total : backdrop(toUv(uCenter + q + radialBend(q, dq)), lod);
}
float frostDeep(float d) {
  if (uFrostPass.x < 1.5) return 0.0;
  float band = 4.0 * uFrostPass.y * uDevicePx;
  return 1.0 - smoothstep(-band, -0.5 * band, d);
}
vec3 frostPicture() {
  return texture(uFrostPic, (gl_FragCoord.xy - uAt) * uFrostPass.zw).rgb;
}

#ifdef FACE
vec4 spelled(float x) {
  highp uint bits = floatBitsToUint(x);
  return vec4(uvec4(bits, bits >> 8, bits >> 16, bits >> 24) & 255u) / 255.0;
}
float kept(int colour) {
  highp uvec4 b = uvec4(texelFetch(uKeptPic, ivec3(ivec2(gl_FragCoord.xy - uAt - uKept.yz), colour), 0) * 255.0 + 0.5);
  return uintBitsToFloat(b.x | b.y << 8 | b.z << 16 | b.w << 24);
}
vec3 faceFrost(vec2 p, float sigma) {
  float lod = max(log2(sigma * 0.8 * uUnit) - 0.5, 0.0);
  vec3 sum = vec3(0.0);
  float total = 0.0;
  for (int i = 0; i < 32; i++) {
    float f = float(i) + 0.5;
    float r = sqrt(f / 32.0) * 2.5 * sigma;
    float a = f * 2.39996323;
    float w = exp(-0.5 * r * r / (sigma * sigma));
    sum += pow(max(backdrop(toUv(p + r * vec2(cos(a), sin(a))), lod), vec3(0.0)), vec3(uFaceBend.w)) * w;
    total += w;
  }
  return pow(sum / total, vec3(1.0 / uFaceBend.w));
}
vec3 faceGlass(vec3 frost, vec2 local, vec2 n, float d) {
  float px = uDevicePx / uCssPx;
  float dist = d / uCssPx;
  float within = max(-dist, 0.0);
  float halfMin = min(uHalf.x, uHalf.y) / uCssPx;
  float luma = faceLuma(frost);
  float most = max(max(frost.r, frost.g), frost.b);
  float chroma = most - min(min(frost.r, frost.g), frost.b);
  float saturation = uFace.w * (1.0 - 0.38 * smoothstep(0.12, 0.72, chroma));
  vec3 seen = uFace.x > 0.0 ? clamp(vec3(uFace.x + luma * (uFace.y - uFace.z * luma)) + (frost - luma) * saturation, 0.0, 1.0) : frost;
  if (within < 1.0 && uFace.x > 0.0) {
    float outer = max(16.0, halfMin * 0.5) * tabProfile(within, max(16.0, halfMin * 0.4));
    seen = mix(seen, faceFrost(uCenter + local + n * outer * uCssPx, uFaceMore.y), 0.6 * (1.0 - within));
  }
  if (uFaceTint.a > 0.0) seen = mix(seen, clamp(uFaceTint.rgb * (0.75 + 0.5 * faceLuma(seen)), 0.0, 1.0), uFaceTint.a);
  vec3 lit = faceFinish(seen, n, dist, px, uFaceLight.xy, uFaceAim);
  bool crisp = uFaceMore.y <= 0.0;
  float reach = min(crisp ? 5.0 : 12.0, 0.6 * halfMin);
  if (within < reach && uFaceAim >= 0.0) {
    float wash = 1.0 - within / reach;
    vec2 edge = uCenter + local - n * d;
    vec2 ray = n * 60.0 * uCssPx;
    float soft = uFaceMore.y * 1.6;
    vec3 nearby;
    if (crisp) {
      vec2 side = vec2(-ray.y, ray.x) * 0.1;
      nearby = 0.24 * around(edge + ray * 0.24 - side, 0.0) + 0.22 * around(edge + ray * 0.4 + side, 0.0) + 0.2 * around(edge + ray * 0.57, 0.0) + 0.18 * around(edge + ray * 0.76 - side, 0.0) + 0.16 * around(edge + ray * 0.98 + side, 0.0);
    } else {
      vec3 far = around(edge + ray, soft);
      nearby = max(0.42 * around(edge + ray * 0.33, soft) + 0.34 * around(edge + ray * 0.66, soft) + 0.24 * far, 0.62 * far);
    }
    float hue = max(max(nearby.r, nearby.g), nearby.b) - min(min(nearby.r, nearby.g), nearby.b);
    if (hue > 0.008) {
      vec3 delta = max(nearby - around(edge, soft), vec3(0.0));
      float peak = max(max(delta.r, delta.g), delta.b);
      if (peak > 0.0) {
        float bevel = faceLine(-dist, 1.2, px) / max(faceCover(dist, px), 1e-4);
        vec2 off = (local - n * d - vec2(uBodyX, 0.0)) / uHalf;
        float glint = 1.0 - smoothstep(0.0, 0.75, abs(dot(off, vec2(-n.y, n.x))));
        lit += (1.0 - lit) * delta * (crisp ? 0.55 : inversesqrt(0.05 + peak)) * smoothstep(0.008, 0.075, hue) * (0.3 * wash * wash + (0.66 + 0.2 * glint) * bevel);
      }
    }
  }
  return lit;
}
#endif
void main() {
  bool pre = uFrostPass.x > 0.5 && uFrostPass.x < 1.5;
  vec2 fc = gl_FragCoord.xy - uAt;
  if (pre) fc *= uFrostPass.y;
  float frostReach = pre ? 1.0 + 2.0 * uFrostPass.y * uDevicePx : 1.0;
  vec2 px = vec2(fc.x, uSize.y - fc.y);
  vec2 local = px / uUnit - uCenter;
  float dist = shape(local);
#ifdef FACE
  bool faced = uFaceBend.x > 0.0;
  bool blends = faced && uFaceMore.x < 1.0;
  if (faced && uTab.x > 0.0) {
    outColor = pre ? vec4(0.0) : tabFace((local - vec2(uBodyX, 0.0)) / uCssPx);
    return;
  }
#endif

  float side = -1.0;
  float share = 1.0;
  float mine = dist;
  float nearTotal = 1.0;
  float nearT[4] = float[4](0.0, 0.0, 0.0, 0.0);
  float nearD[4] = float[4](0.0, 0.0, 0.0, 0.0);
  float scale = 1.0;
  float bevel = uBevel;
  float refract = uRefract;
  float blurShift = uBlurShift;
  float shadowAmount = uShadow;
  float shadowSoft = uShadowSoft;
  float shadowOffset = uShadowOffset;
  float ny = local.y / uHalf.y;
  float nx = (local.x - uBodyX) / uHalf.x;
  float ly = local.y;
  vec2 lightDir = uLightDir;
  vec3 lineColor = uBorder;
  float lineAlpha = step(1e-4, uBorderWidth) * uBorderAlpha;
  float lineWidth = uBorderWidth;
  vec3 mirrorShape = vec3(uMirror.z, uReach, uSoft);
  float glowNear = 0.0;
  float lightNear = 0.0;
  float ownLight = 1.0;
  if (uNearCount > 0.0) {
    mine = selfShape(local);
    float nearest = 1e9;
    float sumScale = 1.0;
    float sumBevel = uBevel;
    float sumRefract = uRefract;
    vec3 sumShadow = vec3(uShadow, uShadowSoft, uShadowOffset);
    vec3 sumPlace = vec3(ny, nx, ly);
    vec2 sumDir = uLightDir;
    vec3 sumLine = uBorder * lineAlpha;
    float sumAlpha = lineAlpha;
    float sumWidth = uBorderWidth * lineAlpha;
    vec3 sumMirror = mirrorShape;
    float apartAll = 0.0;
    float glowJoined = 0.0;
    float lightJoined = 0.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      float d = nearBox(i, local);
      nearD[i] = d;
      nearest = min(nearest, d);
      float t = clamp(0.5 + (mine - d) / max(uNearShape[i].z, 1e-3), 0.0, 1.0);
      nearT[i] = t;
      float r = t / max(1.0 - t, 1e-4);
      nearTotal += r;
      vec4 n = uNear[i];
      sumScale += r * uNearShade[i].w;
      sumBevel += r * uNearShape[i].w;
      sumRefract += r * uNearLook[i].x;
      sumShadow += r * uNearShade[i].xyz;
      sumPlace += r * vec3((local.y - n.y) / n.w, (local.x - n.x) / n.z, local.y - n.y);
      sumDir += r * vec2(cos(uNearLook[i].w), sin(uNearLook[i].w));
      float a = uNearLine[i].w;
      sumLine += r * a * uNearLine[i].rgb;
      sumAlpha += r * a;
      sumWidth += r * a * uNearLook[i].z;
      sumMirror += r * uNearMirror[i].xyz;
      float join = uNearPair[i].y * exp(-max(d - mine, 0.0) / max(uHalf.y * uNearFade, 0.5));
      float apart = r * (1.0 - join);
      apartAll += apart;
      vec2 gd = (local - uNearGlow[i].xy) / max(uNearGlow[i].z, 1.0);
      float glow = uNearGlow[i].w * exp(-dot(gd, gd));
      float light = uNearLight[i].w * max(1.0 - length(local - uNearLight[i].xy) / max(uNearLight[i].z, 1e-3), 0.0);
      glowNear += apart * glow;
      lightNear += apart * light;
      glowJoined += join * glow;
      lightJoined += join * light;
    }
    side = mine - nearest;
    share = clamp(0.5 - side / (4.0 * uDevicePx), 0.0, 1.0);
    scale = sumScale / nearTotal;
    bevel = sumBevel / nearTotal;
    refract = sumRefract / nearTotal;
    blurShift = uBlurShift + log2(max(scale, 1e-3));
    shadowAmount = sumShadow.x / nearTotal;
    shadowSoft = sumShadow.y / nearTotal;
    shadowOffset = sumShadow.z / nearTotal;
    ny = sumPlace.x / nearTotal;
    nx = sumPlace.y / nearTotal;
    ly = sumPlace.z / nearTotal;
    if (dot(sumDir, sumDir) > 1e-6) lightDir = normalize(sumDir);
    lineAlpha = sumAlpha / nearTotal;
    if (sumAlpha > 1e-4) {
      lineColor = sumLine / sumAlpha;
      lineWidth = sumWidth / sumAlpha;
    }
    mirrorShape = sumMirror / nearTotal;
    glowNear = glowNear / nearTotal + glowJoined;
    lightNear = lightNear / nearTotal + lightJoined;
    ownLight = 1.0 - apartAll / nearTotal;
  }

  float aa = max(fwidth(dist), 1e-4);
#ifdef FACE
  if (faced && !blends) aa = 0.8 * uDevicePx;
#endif
  float mask = 1.0 - smoothstep(-aa, aa, dist);
  float cover = 1.0;
#ifdef NEAR
  if (uNearCount > 0.0) {
    float fade = 4.0 * uCssPx;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      float s = mine - nearD[i];
      if (uNearPair[i].x > 0.5) cover *= step(s, fade + 2.0 * uDevicePx);
      else cover *= smoothstep(fade, -fade, s);
    }
  }
#else
  if (uNever > 0.0) cover *= uNever;
#endif
  bool bare = !pre && mask * cover < 1.0;

  float border = min(min(px.x - uRoom.x, px.y - uRoom.y), min(uSize.x - px.x - uRoom.x, uSize.y - px.y));
  float stacked = 0.0;
#ifdef NEAR
  if (bare && uNearCount > 0.0) {
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      vec4 n = uNear[i];
      float gapX = abs(n.x - uBodyX) - uHalf.x - n.z;
      float gapY = abs(n.y) - uHalf.y - n.w;
      stacked = max(stacked, smoothstep(0.0, 1.0, (gapY - gapX) / max(min(uHalf.y, n.w), 1e-3)));
    }
  }
#endif
  float sh = 0.0;
  bool shaded = bare && (uShadow > 0.0 || uNearCount > 0.0);
#ifdef FACE
  if (faced && !blends) shaded = false;
#endif
  if (shaded) {
    float vFade = smoothstep(-0.1, 0.9, ny) * 0.92 + 0.08;
    float outside = mix(smoothstep(-4.0 * scale, 14.0 * scale, dist), 1.0, uShadowFlush);
    float near = 1.0 - smoothstep(-6.0 * scale, shadowSoft, caster(local - vec2(0.0, shadowOffset)));
    float far = 1.0 - smoothstep(-10.0 * scale, shadowSoft * 1.5, caster(local - vec2(0.0, shadowOffset * 1.6)));
    sh = clamp((near + far) * shadowAmount * vFade * outside, 0.0, 0.85) * smoothstep(0.0, 14.0, border);
    if (stacked > 0.0) {
      bool alone = uBlobShape.y > 0.0 && uBlobLine.z > 0.5;
      vec2 nearAt = local - vec2(0.0, uShadowOffset);
      vec2 farAt = local - vec2(0.0, uShadowOffset * 1.6);
      float ownNear = 1.0 - smoothstep(-6.0, uShadowSoft, alone ? bodyShape(nearAt) : selfShape(nearAt));
      float ownFar = 1.0 - smoothstep(-10.0, uShadowSoft * 1.5, alone ? bodyShape(farAt) : selfShape(farAt));
      float ownFade = smoothstep(-0.1, 0.9, local.y / uHalf.y) * 0.92 + 0.08;
      float ownOutside = mix(smoothstep(-4.0, 14.0, mine), 1.0, uShadowFlush);
      float own = clamp((ownNear + ownFar) * uShadow * ownFade * ownOutside, 0.0, 0.85) * smoothstep(0.0, 14.0, border);
      sh = mix(sh, own, stacked);
    }
  }
  vec4 outsideCol = vec4(0.0, 0.0, 0.0, 1.0 - dim(1.0 - sh));
#ifdef FACE
  if (faced && bare) {
    float shade = uFaceCast.z * (1.0 - faceEdge(caster(local - vec2(0.0, uFaceCast.x * uCssPx)) / (uFaceCast.y * uCssPx)));
    float d = dist / uCssPx;
    if (d < 2.5 && uFaceLight.z > 0.0) {
      float e = 0.5 * uCssPx;
      vec2 n = normalize(vec2(shape(local + vec2(e, 0.0)) - dist, shape(local + vec2(0.0, e)) - dist) + 1e-6);
      shade += (1.0 - shade) * faceHairline(backdrop(toUv(uCenter + local), 0.0), n, d, uDevicePx / uCssPx, uFaceLight.zw);
    }
    outsideCol = mix(outsideCol, vec4(0.0, 0.0, 0.0, shade), uFaceMore.x);
  }
  float frameHere = uFrameOn.y > 0.0 ? max(uFrameOn.x, uBlobShape.y > 0.0 ? smoothstep(-2.0, 8.0, bodyRect(local - vec2(uBodyX, 0.0), uCorners)) : 0.0) : 0.0;
  vec2 frameOut = vec2(0.0, -1.0);
#ifdef FRAME
  if (frameHere > 0.0 && dist > -18.0 * uCssPx && dist < 2.5 * uCssPx) {
    float e = 0.5 * uCssPx;
    frameOut = normalize(vec2(shape(local + vec2(e, 0.0)) - shape(local - vec2(e, 0.0)), shape(local + vec2(0.0, e)) - shape(local - vec2(0.0, e))) + 1e-6);
    float line = frameHere * faceHairline(backdrop(toUv(uCenter + local), 0.0), frameOut, dist / uCssPx, uDevicePx / uCssPx, uFrame.zw);
    outsideCol = vec4(0.0, 0.0, 0.0, line) + outsideCol * (1.0 - line);
  }
#endif
#endif

  float glowAt = 0.0;
  if (uGlow.w > 0.0) {
    vec2 gd = (local - uGlow.xy) / max(uGlow.z, 1.0);
    glowAt = uGlow.w * exp(-dot(gd, gd));
    if (uGlowHalo.x > 0.5) {
      float edgeDist = uGlowHalo.x > 1.5 ? roundRect(local - uBlob.xy, uBlob.zw, uBlobShape.x) : bodyRect(local - vec2(uBodyX, 0.0), uCorners);
      float halo = glowAt * uGlowHalo.y * exp(-max(edgeDist, 0.0) / 28.0) * smoothstep(0.0, 14.0, border);
      float pageL = max(dot(uSurface, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
      float pageMax = max(max(uSurface.r, uSurface.g), uSurface.b);
      float cover = clamp((pow(pageL, 1.0 / (1.0 + halo)) / pageL - 1.0) * pageMax / max(1.0 - pageMax, 1e-3), 0.0, 1.0);
      outsideCol = vec4(uSurface / max(pageMax, 1e-3) * cover, cover + outsideCol.a * (1.0 - cover));
    }
  }

  if (uNearCount > 0.0) {
    outsideCol *= stacked > 0.0 ? mix(share, 1.0, stacked) : share;
    if (cover <= 0.0 && !pre) {
      outColor = outsideCol * (1.0 - mask);
      return;
    }
  }
  if (mask <= 0.0 && !pre) {
    outColor = outsideCol;
    return;
  }

#ifdef FACE
  vec3 faceBody = vec3(0.0);
  float faceShare = blends ? uFaceMore.x * (uBlobShape.y > 0.0 ? 1.0 - smoothstep(-2.0, uFaceMore.z, bodyRect(local - vec2(uBodyX, 0.0), uCorners)) : 1.0) : 1.0;
  if (faced && faceShare > 0.0 && !(pre && blends)) {
    float e = 0.5 * uCssPx;
    vec2 n = normalize(vec2(shape(local + vec2(e, 0.0)) - shape(local - vec2(e, 0.0)), shape(local + vec2(0.0, e)) - shape(local - vec2(0.0, e))) + 1e-6);
    float halfMin = min(uHalf.x, uHalf.y);
    float pull = halfMin * uFaceBend.y * tabProfile(max(-dist, 0.0), clamp(uFaceBend.x * uCssPx, uCssPx, halfMin));
    float deep = pre || blends ? 0.0 : frostDeep(dist);
    vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
    if (uKept.x > 3.5) frost = vec3(kept(0), kept(1), kept(2));
    else if (deep < 1.0) {
      vec2 at = uCenter + local;
      vec3 here = uFaceMore.y > 0.0 ? faceFrost(at - n * pull, uFaceMore.y) : backdrop(toUv(at - n * pull), 0.0);
      float parted = uFaceMade.x * pull / max(halfMin * uFaceBend.y, 1e-3);
      if (parted > 0.001) {
        vec2 red = at - n * pull * (1.0 - parted);
        vec2 blue = at - n * pull * (1.0 + parted);
        here.r = uFaceMore.y > 0.0 ? faceFrost(red, uFaceMore.y).r : backdrop(toUv(red), 0.0).r;
        here.b = uFaceMore.y > 0.0 ? faceFrost(blue, uFaceMore.y).b : backdrop(toUv(blue), 0.0).b;
      }
      frost = mix(here, frost, deep);
    }
    if (pre) {
      outColor = vec4(frost, 1.0);
      return;
    }
    if (uKept.x > 0.5 && uKept.x < 3.5) {
      outColor = spelled(uKept.x < 1.5 ? frost.r : uKept.x < 2.5 ? frost.g : frost.b);
      return;
    }
    vec3 face = faceGlass(frost * (1.0 - uFaceBend.z), local, n, dist);
    faceBody = face;
    if (uFaceAim >= 0.0) {
      float glow = glowAt;
      if (uNearCount > 0.0) glow = glow * ownLight + glowNear;
      float faceL = max(faceLuma(face), 1e-4);
      face *= pow(faceL, 1.0 / (1.0 + glow)) / faceL;
      float white = uLight.w > 0.0 ? uLight.w * max(1.0 - length(local - uLight.xy) / max(uLight.z, 1e-3), 0.0) : 0.0;
      if (uNearCount > 0.0) white = white * ownLight + lightNear;
      face = mix(face, vec3(1.0), min(white, 1.0));
#ifdef LIT
      if (!blends) {
        outColor = mix(outsideCol, vec4(clamp(face, 0.0, 1.0), 1.0), mask * cover);
        return;
      }
      faceBody = face;
#else
      outColor = mix(outsideCol, vec4(clamp(face, 0.0, 1.0), 1.0), mask * cover);
      return;
#endif
    }
  }
#endif

#ifdef LIT
  float lit = 1.0;
  if (uBlobShape.y > 0.0) lit = 1.0 - smoothstep(-2.0, 8.0, bodyRect(local - vec2(uBodyX, 0.0), uCorners));
  float own = (1.0 - lit) * uBlobLine.z;
  float frostCover = mix(uFrost, uBlobMat.x, own);
  float frostBlur = mix(uFrostBlur, uBlobMat.y, own);
  float bendCurve = mix(uBendCurve, uBlobMat.z, own);
  float edgeBand = mix(uEdgeBand, uBlobMat.w, own);

  float e = 1.25 * scale;
  float h = height(local, bevel);
  vec2 grad = vec2(height(local + vec2(e, 0.0), bevel) - h, height(local + vec2(0.0, e), bevel) - h) / e;
  vec3 normal = normalize(vec3(-grad * 42.0 * scale, 1.0));
  float depth = clamp(1.0 - h, 0.0, 1.0);
  float edge = 1.0 - smoothstep(0.0, bevel * edgeBand, -dist);
  vec2 dir = normalize(vec2(shape(local + vec2(e, 0.0)) - dist, shape(local + vec2(0.0, e)) - dist) + 1e-6);

  vec3 glass;
#ifdef FACE
  if (faced && !blends) {
    glass = faceBody;
  } else if (uTab.x > 0.0) {
    glass = tabLens((local - vec2(uBodyX, 0.0)) / (uCssPx * uFaceCast.w));
  } else
#endif
  if (uTextured > 0.5 && uBezel.x > 0.0) {
    float fd = field(local);
    vec2 way = normalize(vec2(field(local + vec2(e, 0.0)) - fd, field(local + vec2(0.0, e)) - fd) + 1e-6);
    float x = clamp(-dist / uBezel.x, 0.0, 1.0);
    float pull = uBezel.y * (1.0 - sqrt((2.0 - x) * x));
    vec2 middle = uCenter + vec2(uBodyX, 0.0);
    vec2 base = middle + (local - vec2(uBodyX, 0.0)) / uBezel.z - way * pull;
    vec2 spread = way * pull * uBezel.w;
    bool split = dot(spread, spread) * uUnit * uUnit >= 0.04;
    if (frostBlur > 0.0 && dist < frostReach) {
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) {
        vec3 here = split
          ? vec3(frosted(base + spread * 0.7778, frostBlur).r, frosted(base, frostBlur).g, frosted(base - spread * 0.7778, frostBlur).b)
          : frosted(base, frostBlur);
        frost = mix(here, frost, deep);
      }
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = frost;
    } else if (split) {
      float wide = max(log2(max(length(spread) * uUnit / 3.0, 1.0)), 0.0);
      vec3 a = backdrop(toUv(base + spread), wide);
      vec3 b = backdrop(toUv(base + spread * 0.6667), wide);
      vec3 c = backdrop(toUv(base + spread * 0.3333), wide);
      vec3 d = backdrop(toUv(base), wide);
      vec3 f = backdrop(toUv(base - spread * 0.3333), wide);
      vec3 g = backdrop(toUv(base - spread * 0.6667), wide);
      vec3 k = backdrop(toUv(base - spread), wide);
      glass = vec3(
        (a.r + b.r * 0.6667 + c.r * 0.3333) * 0.5,
        (b.g * 0.3333 + c.g * 0.6667 + d.g + f.g * 0.6667 + g.g * 0.3333) / 3.0,
        (f.b * 0.3333 + g.b * 0.6667 + k.b) * 0.5);
    } else {
      glass = backdrop(toUv(base), 0.0);
    }
    if (uSaturation != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, uSaturation), 0.0);
  } else if (uTextured > 0.5 && (uRadial.x > 0.0 || uRadial.y > 0.0)) {
    float ratio = radialRatio(dist);
    float sharpLod = max(uBlurShift, 0.0);
    if (uFrostBlur > 0.0 && dist < frostReach) {
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) frost = mix(frostedRadial(local, dist, uFrostBlur * mix(1.0, uFrostEdge, pow(ratio, 1.3))), frost, deep);
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = uFrostMix < 1.0 ? mix(bent(uCenter + local, radialBend(local, dist), uDisp * 0.35, sharpLod), frost, uFrostMix) : frost;
    } else {
      glass = bent(uCenter + local, radialBend(local, dist), uDisp * 0.35, sharpLod);
    }
    if (uSaturation != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, uSaturation), 0.0);
  } else if (uTextured > 0.5) {
    float bendEdge = edge;
    vec2 bendDir = dir;
    if (uBand > 0.0) {
      float fd = field(local);
      bendDir = normalize(vec2(field(local + vec2(e, 0.0)) - fd, field(local + vec2(0.0, e)) - fd) + 1e-6);
      bendEdge = 1.0 - smoothstep(0.0, uBand, -fd);
    }
    vec2 magnified = local / (uMag * h + 1.0);
    vec2 bend = -bendDir * refract * pow(bendEdge, bendCurve);
    float split = uDisp * 0.35 * (1.0 - own);
    float lod = max(mix(uBlurCenter, uBlurEdge, pow(bendEdge, 1.3)) + blurShift, 0.0);
    vec2 at = uCenter + magnified;
    if (frostBlur > 0.0 && dist < frostReach) {
      float deep = frostDeep(dist);
      vec3 frost = deep > 0.0 ? frostPicture() : vec3(0.0);
      if (deep < 1.0) frost = mix(frosted(at + bend, frostBlur * mix(1.0, uFrostEdge, pow(bendEdge, 1.3))), frost, deep);
      if (pre) {
        outColor = vec4(frost, 1.0);
        return;
      }
      glass = uFrostMix < 1.0 ? mix(bent(at, bend, split, lod), frost, uFrostMix) : frost;
    } else {
      glass = bent(at, bend, split, lod);
    }
    float vivid = mix(uSaturation, uBlobLook.w, own);
    if (vivid != 1.0) glass = max(mix(vec3(dot(glass, vec3(0.2126, 0.7152, 0.0722))), glass, vivid), 0.0);
  } else {
    glass = mix(uSurface, uColor, 1.0 - edge * uEdgeClear);
  }

  if (pre) {
    outColor = vec4(0.0);
    return;
  }

  float top = ((1.0 - smoothstep(-0.05, 0.75, ny)) * (1.0 - nx * 0.12) * uTopRefl * 0.6 + uTopBase) * lit;
  vec3 topDim = dim(1.0 - vec3(1.0, 1.0, 0.72) * top);
  glass *= topDim;
  vec3 seenThrough = glass;

  glass = mix(glass, mix(uColor, uBlobLook.rgb, own), frostCover * step(0.5, uTextured));
#ifdef FACE
  if (blends && uFaceAim < 0.0) glass = mix(glass, faceBody, faceShare);
#endif
  float mirrorShare = 1.0;
#ifdef NEAR
  if (uNearCount > 0.0) {
    vec3 sumLook = glass;
    float sumW = 1.0;
    float sumMirrors = 1.0;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      bool clearNear = uNearLook[i].y > 0.5;
      float t = clearNear == (uTextured > 0.5) ? nearT[i] : (clearNear ? 0.0 : min(1.0, 2.0 * nearT[i]));
      float w = t / max(1.0 - t, 1e-4);
      vec3 look = clearNear ? mix(seenThrough, uNearTint[i].rgb, uNearTint[i].a) : mix(uSurface, uNearTint[i].rgb, 1.0 - edge * uEdgeClear) * topDim;
      sumLook += w * look;
      sumW += w;
      sumMirrors += w * uNearMirror[i].w;
    }
    glass = sumLook / sumW;
    mirrorShare = sumMirrors / sumW;
    for (int i = 0; i < 4; i++) {
      if (float(i) >= uNearCount) break;
      mirrorShare *= 1.0 - 4.0 * nearT[i] * (1.0 - nearT[i]);
    }
  }
#endif

  float up = clamp(-dir.y, 0.0, 1.0);
  float right = clamp(dir.x, 0.0, 1.0);
  float left = clamp(-dir.x, 0.0, 1.0);
  float down = clamp(dir.y, 0.0, 1.0);
  float inner = uInner * lit;
  float innerBand = smoothstep(bevel * -0.19, bevel * -0.024, dist);
  glass *= dim(1.0 - innerBand * (up + left * 0.6 + right * 0.3 + down * 0.15) * inner * 2.2);
  float deepBand = smoothstep(bevel * -0.73, bevel * -0.13, dist);
  glass *= dim(1.0 - deepBand * left * inner * 2.0);
  float hx = (dist + bevel * 0.45) / (bevel * 0.26);
  float ring = exp(-hx * hx);
  glass *= dim(1.0 - ring * (right * 0.9 + up * 0.5 + left * 0.4 + down * 0.3) * inner * 1.5);

  float fresnel = pow(clamp(1.0 - normal.z, 0.0, 1.0), 6.0);
  float rimW = max(uDevicePx * 1.1, scale) * uRimWidth;
  float rimLine = 1.0 - smoothstep(0.0, rimW * 1.6, abs(dist + rimW * 1.8));
  float fall = exp(-(ly / (30.0 * scale)) * (ly / (30.0 * scale)));
  float studio = right * right * fall * 0.9 + down * down * 0.2 + left * left * 0.55;
  float lightCos = dot(dir, lightDir);
  float facing = clamp(lightCos, 0.0, 1.0);
  float away = clamp(-lightCos, 0.0, 1.0);
  float aimed = facing * facing * 0.9 + away * away * 0.55;
  float lean = uLightMix * 0.4;
  float rimDir = mix(studio, aimed, lean);
  float front = mix(right, facing, lean);
  float back = mix(left, away, lean);
  float into = clamp(-dist / mirrorShape.x, 0.0, 1.0);
  float look = mirrorShape.y * (1.0 - into);
  vec2 rimAt = uCenter + local - dir * dist;
  vec2 across = vec2(-dir.y, dir.x) * mirrorShape.z * 0.7;
  bool mirrors = uMirror.x + uMirror.y > 0.0 && into < 1.0;
  float inside = min(uHalf.x, uHalf.y);
  vec3 seen = vec3(0.0);
  vec3 under = mirrors ? vec3(0.0) : uSurface;
  for (int i = 0; i < 3; i++) {
    float ahead = look * (0.4 + 0.3 * float(i));
    vec2 at = rimAt + dir * ahead;
    seen += (around(at, mirrorShape.z) * 0.4 + around(at + across, mirrorShape.z) * 0.3 + around(at - across, mirrorShape.z) * 0.3) * uSeen[i];
    if (mirrors) {
      vec2 below = rimAt - dir * min(ahead, inside);
      under += (around(below, mirrorShape.z) * 0.4 + around(below + across, mirrorShape.z) * 0.3 + around(below - across, mirrorShape.z) * 0.3) * uSeen[i];
    }
  }
  vec3 lies = abs(under - uSurface);
  under = mix(uSurface, under, smoothstep(uUnder.x, uUnder.y, max(max(lies.r, lies.g), lies.b)));
  float seenMax = max(max(seen.r, seen.g), seen.b);
  vec3 bounce = mix(vec3(1.0), seen / max(seenMax, 1e-3), smoothstep(0.08, 0.5, seenMax) * uBounce.y);
  vec3 rimCol = mix(vec3(1.0), bounce, down * 0.6);
  rimCol = mix(rimCol, bounce * uBounce.x, back * 0.85);
  glass += rimCol * (rimLine * rimDir * uRim + fresnel * front * uFresnel * step(0.001, uRim)) * lit;

  vec3 differs = (seen - under) * uSeen.w;
  float much = max(max(abs(differs.r), abs(differs.g)), abs(differs.b));
  vec3 hue = differs / max(much, 1e-4);
  much = min(much, 1.0);
  float band = pow(1.0 - into, uFall) * uMirror.y * smoothstep(0.0, rimW * 1.8, -dist);
  float mirror = min(lit * max(rimLine * uMirror.x, band), 1.0) * much * mirrorShare;
  glass *= 1.0 - max(-hue, 0.0) * mirror * uMirror.w;
  glass += max(clamp(under + hue, 0.0, 1.0) - glass, 0.0) * mirror;

  float glassL = max(dot(glass, vec3(0.2126, 0.7152, 0.0722)), 1e-4);
  float glowHere = glowAt * mix(uGlowBlob, 1.0, lit);
  if (uNearCount > 0.0) glowHere = glowHere * ownLight + glowNear;
  glass *= pow(glassL, 1.0 / (1.0 + glowHere)) / glassL;

  float white = uLight.w > 0.0 ? uLight.w * max(1.0 - length(local - uLight.xy) / max(uLight.z, 1e-3), 0.0) : 0.0;
  if (uNearCount > 0.0) white = white * ownLight + lightNear;
  if (white > 0.0) glass = mix(glass, vec3(1.0), min(white, 1.0));

  glass += vec3(1.0, 0.92, 0.86) * smoothstep(0.72, 0.98, depth) * down * uCaustic * lit;

  glass = mix(glass, lineColor, smoothstep(-lineWidth - aa, -lineWidth + aa, dist) * lineAlpha);
  if (uOutlineWidth > 0.0) glass = mix(glass, uOutline.rgb, smoothstep(-uOutlineWidth - aa, -uOutlineWidth + aa, dist) * uOutline.a);
  if (uBezelShine > 0.0) {
    float toLight = abs(dir.x + dir.y);
    float along = max(-dist, 0.0) / (1.22 * uCssPx * sqrt(max(1.0, toLight)));
    if (along < 1.0) glass = mix(glass, vec3(1.0), uBezelShine * pow(min(1.0, toLight), 1.5) * (1.0 - pow(along, 1.5)));
  }
  glass = mix(glass, vec3(uBlobLine.w), smoothstep(-uBlobLine.x - aa, -uBlobLine.x + aa, dist) * uBlobLine.y * own);
#ifdef FACE
  if (frameHere > 0.0 && dist > -18.0 * uCssPx) {
    float px = uDevicePx / uCssPx;
    float d = dist / uCssPx;
    vec3 framed = faceFinish(clamp(glass, 0.0, 1.0), frameOut, d, px, uFrame.xy, 0.0);
    if (d > -12.0) {
      float wash = 1.0 + min(d, 0.0) / 12.0;
      vec2 edge = uCenter + local - frameOut * dist;
      vec2 ray = frameOut * 24.0 * uCssPx;
      float lod = log2(max(12.0 * uCssPx * uUnit, 1.0));
      vec3 nearby = 0.4 * backdrop(toUv(edge + ray * 0.33), lod) + 0.35 * backdrop(toUv(edge + ray * 0.66), lod) + 0.25 * backdrop(toUv(edge + ray), lod);
      vec3 delta = max(nearby - backdrop(toUv(edge), lod), vec3(0.0));
      float peak = max(max(delta.r, delta.g), delta.b);
      float hue = max(max(nearby.r, nearby.g), nearby.b) - min(min(nearby.r, nearby.g), nearby.b);
      if (peak > 0.0 && hue > 0.008) {
        float bevel = faceLine(-d, 1.2, px) / max(faceCover(d, px), 1e-4);
        framed += (1.0 - framed) * delta * inversesqrt(0.05 + peak) * smoothstep(0.008, 0.075, hue) * (0.3 * wash * wash + 0.76 * bevel);
      }
    }
    glass = mix(glass, framed, frameHere);
  }
  if (blends && uFaceAim >= 0.0) glass = mix(glass, faceBody, faceShare);
#endif
  vec4 col = mix(outsideCol, vec4(clamp(glass, 0.0, 1.0), 1.0), mask * cover);
  vec4 fg = texture(uFront, (gl_FragCoord.xy - uAt) / uSize) * mask * cover * uFrost * step(0.5, uTextured);
  outColor = fg + col * (1.0 - fg.a);
#endif
}
`;function ie(){let a=document.createElement(`canvas`),s=a.getContext(`webgl2`,{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1});if(!s)return null;let d=(e,t)=>{let n=s.createShader(e);return n?(s.shaderSource(n,t),s.compileShader(n),n):null},p=s.getExtension(`KHR_parallel_shader_compile`),v=d(s.VERTEX_SHADER,te);if(!v)return null;s.bindBuffer(s.ARRAY_BUFFER,s.createBuffer()),s.bufferData(s.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),s.STATIC_DRAW),s.enableVertexAttribArray(0),s.vertexAttribPointer(0,2,s.FLOAT,!1,0,0);let y=()=>{let e=document.createElement(`canvas`);return{canvas:e,ctx:e.getContext(`2d`)}},b=e=>{s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_S,s.CLAMP_TO_EDGE),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_WRAP_T,s.CLAMP_TO_EDGE),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MAG_FILTER,s.LINEAR),s.texParameteri(s.TEXTURE_2D,s.TEXTURE_MIN_FILTER,e?s.LINEAR_MIPMAP_LINEAR:s.LINEAR)},x=e=>{let t=s.createTexture();return s.bindTexture(s.TEXTURE_2D,t),s.texImage2D(s.TEXTURE_2D,0,s.RGBA,1,1,0,s.RGBA,s.UNSIGNED_BYTE,new Uint8Array(4)),b(e),e&&s.generateMipmap(s.TEXTURE_2D),t},ie={clear:y(),face:y()},ce=(e,t,n,r)=>e.tex&&e.w===t&&e.h===n?(s.bindTexture(s.TEXTURE_2D,e.tex),!1):(e.tex&&s.deleteTexture(e.tex),e.tex=s.createTexture(),s.bindTexture(s.TEXTURE_2D,e.tex),b(r),s.texStorage2D(s.TEXTURE_2D,r?Math.floor(Math.log2(Math.max(t,n)))+1:1,s.RGBA8,t,n),e.w=t,e.h=n,!0),le=(e,t,n,r,i=n,a=ie.clear)=>{let o=t.width,c=t.height;if(ce(e,o,c,n)&&(r=null),r&&a.ctx){let e=Math.min(o,Math.max(a.canvas.width,r.w)),n=Math.min(c,Math.max(a.canvas.height,r.h));(a.canvas.width!==e||a.canvas.height!==n)&&(a.canvas.width=e,a.canvas.height=n),r={x:Math.min(r.x,o-e),y:Math.min(r.y,c-n),w:e,h:n};let i=a.ctx;i.globalCompositeOperation=`copy`,i.imageSmoothingEnabled=!1,i.drawImage(t,r.x,r.y,r.w,r.h,0,0,r.w,r.h),s.texSubImage2D(s.TEXTURE_2D,0,r.x,c-r.y-r.h,s.RGBA,s.UNSIGNED_BYTE,a.canvas)}else r=null,s.texSubImage2D(s.TEXTURE_2D,0,0,0,s.RGBA,s.UNSIGNED_BYTE,t);return i&&s.generateMipmap(s.TEXTURE_2D),r??null},ue=y(),de=y();if(!ue.ctx||!de.ctx)return null;let S=new Map,fe=0,pe=(e,t)=>{let n=y();return n.canvas.width=e,n.canvas.height=t,n},me=(e,t,n,r,i)=>{let a=`${e}x${t}|${n}x${r}`,o=S.get(a);if(!o){if(S.size>=12){let e=``,t=1/0;for(let[n,r]of S)r.used<t&&([e,t]=[n,r.used]);let n=S.get(e);for(let e of n?[n.back,n.front]:[])e&&(e.canvas.width=e.canvas.height=0);S.delete(e)}S.set(a,o={back:pe(e,t),front:null,used:0,of:i})}return n&&!o.front&&(o.front=pe(n,r)),o.used=++fe,o},he={most:2},ge=(e,t)=>{let n=e.refraction;if(!n||e.blob?.material||g(n.blurMix??1)<1)return 0;let r=Math.max(0,n.blur??0)*Math.min(1,Math.max(.05,e.tune?.frostEdge??1))*t;return r>0?g(Math.floor(Math.log2(r*.8)-.5),0,he.most):0},_e=(e,t,n)=>{let r=e.refraction;return r.tab?!0:n||e.face||e.frame||(r.blur??0)>0||e.blob||(e.droplet?.r??0)>0||e.droplets?.length||(r.radial??0)>0||(r.bezel?.depth??0)>0?!1:Math.max(r.blurCenter,r.blurEdge)+Math.log2(Math.max(e.unit*t/2.27,.001))<-.01},ve=new Map,C=y();if(!C.ctx)return null;let ye=[],w=new Map,be=.5,xe=new Set,Se=.25,T=document.createElement(`canvas`),E=T.getContext(`2d`,{willReadFrequently:!0}),Ce=e=>{if(!E)return null;let t=Math.max(1,Math.round(e.width*Se)),n=Math.max(1,Math.round(e.height*Se));return(T.width<t||T.height<n)&&(T.width=Math.max(T.width,t),T.height=Math.max(T.height,n)),E.globalCompositeOperation=`copy`,E.imageSmoothingQuality=`high`,E.drawImage(e,0,0,e.width,e.height,0,0,t,n),E.getImageData(0,0,t,n).data},we=(e,t)=>{if(e.length!==t.length)return!0;for(let n=0;n<e.length;n++)if(Math.abs(e[n]-t[n])>2)return!0;return!1},D,Te=()=>{if(D!==void 0)return D;D=null;let e=d(s.FRAGMENT_SHADER,ne),t=s.createProgram(),n=s.createFramebuffer();return!e||!t||!n?null:(s.attachShader(t,v),s.attachShader(t,e),s.bindAttribLocation(t,0,`a`),s.linkProgram(t),D={program:t,at:null,fbo:n,sure:!1})},Ee=()=>{let e=Te();if(!e||e.sure)return!!e;if(s.getProgramParameter(e.program,s.LINK_STATUS)){s.useProgram(e.program),s.uniform1i(s.getUniformLocation(e.program,`uWas`),4),s.uniform1i(s.getUniformLocation(e.program,`uNext`),5),e.at=s.getUniformLocation(e.program,`uMix`);let t={tex:null,w:0,h:0};s.activeTexture(s.TEXTURE5),ce(t,1,1,!1),s.bindFramebuffer(s.FRAMEBUFFER,e.fbo),s.framebufferTexture2D(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,t.tex,0),e.sure=s.checkFramebufferStatus(s.FRAMEBUFFER)===s.FRAMEBUFFER_COMPLETE;for(let e of[s.TEXTURE4,s.TEXTURE5])s.activeTexture(e),s.bindTexture(s.TEXTURE_2D,je.front);e.sure&&(s.viewport(0,0,1,1),s.drawArrays(s.TRIANGLES,0,3)),s.deleteTexture(t.tex),s.bindFramebuffer(s.FRAMEBUFFER,null),s.useProgram(Be?.program??null)}return e.sure||(D=null),e.sure},De=e=>{[e.pic,e.next]=[e.next,e.pic],e.since=0},Oe=(e,t)=>{if(!Ee())return De(e);let n=D;s.activeTexture(s.TEXTURE4),s.bindTexture(s.TEXTURE_2D,e.was.tex),s.activeTexture(s.TEXTURE5),s.bindTexture(s.TEXTURE_2D,e.next.tex),s.activeTexture(s.TEXTURE2),ce(e.pic,e.w,e.h,!0),s.bindFramebuffer(s.FRAMEBUFFER,n.fbo),s.framebufferTexture2D(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,e.pic.tex,0),s.viewport(0,0,e.w,e.h),s.useProgram(n.program),s.uniform4f(n.at,e.dx,e.dy,t,0),s.drawArrays(s.TRIANGLES,0,3),s.bindFramebuffer(s.FRAMEBUFFER,null),s.useProgram(Be?.program??null),s.generateMipmap(s.TEXTURE_2D)},ke=!1,Ae=!1,je={back:x(!0),front:x(!1)};for(let e of[s.TEXTURE1,s.TEXTURE2,s.TEXTURE3])s.activeTexture(e),s.bindTexture(s.TEXTURE_2D,je.front);let Me=s.createTexture();s.activeTexture(s.TEXTURE6),s.bindTexture(s.TEXTURE_2D_ARRAY,Me),s.texStorage3D(s.TEXTURE_2D_ARRAY,1,s.RGBA8,1,1,3),s.activeTexture(s.TEXTURE0);let Ne={reach:48,after:600};s.pixelStorei(s.UNPACK_FLIP_Y_WEBGL,!0),s.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0);let Pe={area:15e4,sigma:5,texel:2.5,most:3},O={tex:null,fbo:null,w:0,h:0,broken:!1},Fe=(e,t)=>{if(O.broken)return!1;if(O.tex&&O.w>=e&&O.h>=t)return!0;let n=Math.max(O.w,e),r=Math.max(O.h,t);O.tex&&s.deleteTexture(O.tex),O.tex=s.createTexture(),s.activeTexture(s.TEXTURE3),s.bindTexture(s.TEXTURE_2D,O.tex),b(!1),s.texStorage2D(s.TEXTURE_2D,1,s.RGBA8,n,r);let i=!O.fbo;return O.fbo??=s.createFramebuffer(),s.bindFramebuffer(s.FRAMEBUFFER,O.fbo),s.framebufferTexture2D(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0,s.TEXTURE_2D,O.tex,0),i&&(O.broken=s.checkFramebufferStatus(s.FRAMEBUFFER)!==s.FRAMEBUFFER_COMPLETE),s.bindFramebuffer(s.FRAMEBUFFER,null),O.w=n,O.h=r,!O.broken},k={face:1,tab:2,frame:4,bend:8,pass:16,drops:32,blob:64,near:128,lit:256},Ie=[`FACE`,`TAB`,`FRAME`,`BEND`,`PASS`,`DROPS`,`BLOB`,`NEAR`,`LIT`],Le=k.face|k.tab|k.frame,Re=e=>p?e|(e&Le?k.face:k.lit)|(e&k.frame?k.lit:0)|(e&k.bend?k.pass:0):e&Le?511:511&~Le,ze=k.drops|k.blob|k.near,A=new Map,j=new Map,Be=null,M=e=>{let t=0;for(;e;e&=e-1)t++;return t},Ve=e=>{let t=A.get(e);if(t)return t;let n=d(s.FRAGMENT_SHADER,re.replace(`
`,`\n${Ie.map((t,n)=>e&1<<n?`#define ${t}\n`:``).join(``)}`)),r=s.createProgram();if(!n||!r)return;s.attachShader(r,v),s.attachShader(r,n),s.bindAttribLocation(r,0,`a`),s.linkProgram(r);let i={parts:e,started:r,shader:n};return A.set(e,i),i},He=e=>!p||!!s.getProgramParameter(e,p.COMPLETION_STATUS_KHR),Ue=e=>e.ready!==void 0||He(e.started),We=e=>{if(e.ready!==void 0)return e.ready;if(!s.getProgramParameter(e.started,s.LINK_STATUS))return s.isContextLost()||console.warn(`[liquid-glass] shader failed to compile`,[v,e.shader].map(e=>s.getShaderInfoLog(e)).join(` `)),e.ready=null;j.clear();let t=e.started;return s.useProgram(t),s.uniform1i(s.getUniformLocation(t,`uBack`),0),s.uniform1i(s.getUniformLocation(t,`uFront`),1),s.uniform1i(s.getUniformLocation(t,`uAround`),2),s.uniform1i(s.getUniformLocation(t,`uFrostPic`),3),s.uniform1i(s.getUniformLocation(t,`uKeptPic`),6),Be=e.ready={program:t,at:new Map,held:new Map,frostPassAt:s.getUniformLocation(t,`uFrostPass`),frostPassHeld:0,keptAt:s.getUniformLocation(t,`uKept`),reads:!1,origin:s.getUniformLocation(t,`uAt`),warm:!1}},Ge=(e,t)=>{let n,r=1/0;for(let i of A.values()){if((i.parts&e)!==e||(i.parts^e)&k.face||!t(i))continue;let a=16*M(i.parts&~e&ze)+M(i.parts&~e);a<r&&([n,r]=[i,a])}return n},Ke=e=>(e.sync&&s.getSyncParameter(e.sync,s.SYNC_STATUS)===s.SIGNALED&&(s.deleteSync(e.sync),e.sync=null,j.clear()),e.ready===null||!!e.ready?.warm&&!e.sync),qe=e=>{let t=j.get(e);if(t)return t;let n=Ge(e,e=>!!e.ready&&Ke(e))??Ge(e,e=>!!e.ready);for(;!n?.ready&&(n=Ge(e,e=>e.ready===void 0&&He(e.started))??Ge(e,e=>e.ready===void 0)??(A.has(e)?void 0:Ve(e)),n);)We(n);let r=n?.ready??(e&Le?qe(Re(e&~Le)):null);return r&&(j.set(e,r),p&&ht(e)),r},Je=e=>{Be!==e&&(Be=e,s.useProgram(e.program))},Ye=(e,t)=>{let n=e.refraction,r=n&&!e.blob?.material?Math.max(0,n.blur??0)*Math.min(1,Math.max(.05,e.tune?.frostEdge??1))*t:0,i=r>=Pe.sigma&&4*e.hx*e.hy*t*t>=Pe.area?Math.min(Pe.most,Math.floor(r/Pe.texel)):0;return i>=2?i:0},Xe=(e,t,n)=>{let r=e.refraction,i=0;e.face&&(i|=k.face),r?.tab&&(i|=k.tab),e.frame&&(i|=k.frame);let a=e.face?.bezel??0,o=a>0&&(e.face?.share??1)>=1;return!(o&&e.face?.kitLight===void 0)&&!(a>0&&(r?.tab?.lift??0)>0)&&(i|=k.lit),!o&&((r?.radial??0)>0||(r?.bezel?.depth??0)>0)&&(i|=k.bend),n&&(i|=k.pass),((e.droplet?.r??0)>0||e.droplets?.length)&&(i|=k.drops),e.blob&&(i|=k.blob),t&&(i|=k.near),Re(i)},Ze=[511,511&~Le],N=new Set,Qe=!1,P=[],F={wait:100,calm:1e3,most:4e3,last:2e3,tries:30,load:3e3},I=0,L=!1,$e=e=>!!Ge(e,t=>t.ready!==null&&!(t.parts&~e&ze)),R=e=>{let t=We(e);if(t){Je(t);for(let e of[s.TEXTURE2,s.TEXTURE1,s.TEXTURE0])s.activeTexture(e),s.bindTexture(s.TEXTURE_2D,je.front);s.viewport(0,0,1,1),s.drawArrays(s.TRIANGLES,0,3),e.sync=s.fenceSync(s.SYNC_GPU_COMMANDS_COMPLETE,0),s.flush(),t.warm=!0,j.clear()}},et=0,tt=0,nt=e=>{let{pointerType:t,buttons:n}=e;e.type===`pointermove`&&t===`mouse`&&!n?tt=performance.now():et=performance.now()},z=[`pointermove`,`pointerdown`,`touchmove`,`wheel`,`scroll`,`keydown`],rt=e=>{for(let t of z)e?window.addEventListener(t,nt,{passive:!0,capture:!0}):window.removeEventListener(t,nt,{capture:!0})},B=e=>Ze.includes(e.parts),it=0,at=()=>{let e=[...A.values()].filter(e=>e.sync||e.ready!==null&&!e.ready?.warm&&(it<F.tries||!B(e)));return e.find(e=>e.sync)??e.find(e=>!B(e)&&Ue(e))??e.find(e=>!B(e))??e[0]},ot=()=>p?Ze.filter(e=>!A.has(e)):[],st=()=>[...V.keys()].some(e=>e.visible),ct=!1,lt=()=>!!document.getAnimations?.().some(e=>e.playState===`running`&&e.playbackRate!==0),ut,dt=0,ft=0,pt=!1,mt=()=>{if(nn||st())return;if(I){if(!L||!P.length)return;clearTimeout(I)}I=0;let e=at();if(e!==ut&&([ut,dt]=[e,performance.now()]),pt!==!!e&&rt(pt=!!e),!e&&!P.length&&!ot().length)return;let t=()=>{if(I=0,nn)return rt(!1);if(st())return;if(document.hidden)return document.addEventListener(`visibilitychange`,mt,{once:!0});D&&!D.sure&&He(D.program)&&Ee();let e=ot();if(P.length){for(let e of P.splice(0))$e(e)||Ve(e);s.flush()}else if(e.length&&[...A.values()].every(Ue))e.forEach(Ve),s.flush();else{let e=performance.now(),t=at();if(t?.sync)Ke(t);else if(t&&Ue(t)){ft||=e;let n=e-(B(t)?Math.max(et,tt):et)>F.calm;n&&e-dt>F.calm&&!ur&&!lt()?R(t):B(t)?it+=+!!n:(n&&e-dt>F.most||!Ct()&&e-ft<F.load&&!ur&&e-et>F.wait)&&R(t)}}mt()};L=!P.length&&!!e&&B(e)&&!e.sync&&Ue(e);let n=F.calm+Math.max(et,tt,dt)-performance.now();I=window.setTimeout(()=>{L=!1,typeof requestIdleCallback==`function`?requestIdleCallback(t,{timeout:1e3}):t()},L?n>0?n+F.wait:F.last:F.wait)},ht=e=>{!P.includes(e)&&!$e(e)&&P.push(e),mt()},gt=e=>Re(e.reduce((e,t)=>e|k[t],0)),_t=(e=[`face`,`tab`,`lit`],t=!1)=>{let r=gt(e);if(t)return ht(r);N.add(r),!Qe&&(Qe=!0,queueMicrotask(()=>{Qe=!1;let e=[...N];if(N.clear(),!nn){for(let t of[k.face,0]){let n=e.filter(e=>(e&k.face)===t),r=n.reduce((e,t)=>e|t,0);n.length&&!Ge(r,e=>e.ready!==null)&&Ve(r)}n.fade>0&&Te(),s.flush(),p&&e.forEach(ht),mt()}}))},vt={most:2e4,after:5e3},V=new Map,yt=new Map,bt=!1,xt=!1,St=e=>{e.type===`pointerdown`&&(bt=!0);let t=e.target;if(t instanceof Node&&[...V.keys()].some(e=>X(e)?.contains(t))&&(xt=!0,Q()),bt&&!V.size)for(let e of[`pointerdown`,`keydown`])window.removeEventListener(e,St,{capture:!0})};for(let e of[`pointerdown`,`keydown`])window.addEventListener(e,St,{passive:!0,capture:!0});let Ct=()=>bt||navigator.userActivation?.hasBeenActive!==!1,wt=e=>{if(!p||Ct()||e.parts?.includes(`frame`))return!1;let t=performance.getEntriesByType(`navigation`)[0];return!t?.loadEventEnd||performance.now()-t.loadEventEnd<vt.after},Tt=e=>Ge(e,e=>!!e.ready&&Ke(e))??Ge(e,e=>e.ready!==null),Et=e=>V.get(e)?.need??gt(e.parts),Dt=e=>{let t=Tt(e);return!!t&&!Ke(t)},Ot=()=>[...V.keys()].some(e=>e.visible&&Dt(Et(e))),kt=(e,t)=>{let n=V.get(e);return!n||!e.visible?!1:(n.since||=t||1,!xt&&(Dt(Et(e))||Ot())&&t-n.since<vt.most?!0:(V.delete(e),yt.set(e,n),st()||mt(),!1))},At=(e,t)=>{let n=yt.get(e);return!n||(yt.delete(e),xt||performance.now()-n.since>=vt.most)||(!Tt(t)&&Ve(t)&&s.flush(),!Dt(t)&&!Ot())?!1:(n.need=t,V.set(e,n),e.dirty=!0,Q(),!0)},jt=({at:e,program:t},n)=>(e.has(n)||e.set(n,s.getUniformLocation(t,n)),e.get(n)??null),H=[],Mt=[],Nt=[],U=(e,t,n,r,i)=>{Mt.push(e),Nt.push(n===void 0?1:r===void 0?2:i===void 0?3:4),H.push(t,n??0,r??0,i??0)},Pt=e=>{let{held:t}=e;for(let n=0;n<Mt.length;n++){let r=n*4,i=H[r],a=H[r+1],o=H[r+2],c=H[r+3],l=t.get(Mt[n]);if(l&&l[0]===i&&l[1]===a&&l[2]===o&&l[3]===c)continue;l?[l[0],l[1],l[2],l[3]]=[i,a,o,c]:t.set(Mt[n],l=[i,a,o,c]);let u=jt(e,Mt[n]);u&&(Nt[n]===1?s.uniform1f(u,i):Nt[n]===2?s.uniform2f(u,i,a):Nt[n]===3?s.uniform3f(u,i,a,o):s.uniform4f(u,i,a,o,c))}},Ft=new WeakMap,W=new Set,G={step:256,most:2e6,side:2048,patience:12,rest:1e3,fit:64,spare:1/3},It=[],K={x:0,y:0,row:0},Lt=[],Rt=0,zt=0,Bt=null,Vt=!1,Ht=!1,Ut=e=>void(e.canvas.shows={}),Wt=()=>{for(let{v:e,x:t,y:n,w:r,h:i,only:o}of It){delete e.canvas.settle,Ut(e),e.ctx.clearRect(0,0,r,i);for(let r of o)e.ctx.drawImage(a,t+r.x,a.height-n-i+r.y,r.w,r.h,r.x,r.y,r.w,r.h)}It.length=0,K.x=K.y=K.row=0},Gt=(e,t)=>{Vt||=e>a.width||t>a.height,a.width!==e&&(a.width=e),a.height!==t&&(a.height=t)},Kt=(e,t=G.step)=>Math.ceil(e/t)*t,qt=(e,t)=>Gt(Math.max(a.width,Kt(e)),Math.max(a.height,Kt(t))),Jt=(e,t=1,n=a.width,r=G.step)=>{let i=0,o=n;for(let n=0;n<e.length;n+=2)i+=e[n]*e[n+1]*t,o=Math.max(o,e[n]);o=Kt(Math.max(o,Math.min(G.side,Math.sqrt(i))),r);let s=0,c=0,l=0;for(let n=0;n<e.length*t;n+=2){let t=n%e.length;s+e[t]>o&&(c+=l,s=l=0),s+=e[t],l=Math.max(l,e[t+1])}return{w:o,h:Math.min(c+l,G.side,Math.floor(G.most/o/r)*r)}},Yt=()=>{let e=[...W].filter(e=>e.visible&&Ft.get(e)?.clear===!1).map(({canvas:e})=>({w:e.width,h:e.height,b:e.getBoundingClientRect()})),t=[],n=0;for(;e.length;){let r=e.splice(-1),i=0;for(let{w:t,h:n,b:a}of r){i+=t*n;for(let t=e.length;t--;){let n=e[t].b;n.left<a.right&&n.right>a.left&&n.top<a.bottom&&n.bottom>a.top&&r.push(...e.splice(t,1))}}i<=n||(n=i,t=r.flatMap(({w:e,h:t})=>[e+e%2,t+t%2]))}return t},Xt=(e,t)=>{let n=e+e%2,r=t+t%2;if(Lt.push(n,r),K.x+n>a.width&&(K.y+=K.row,K.x=K.row=0),n>a.width||K.y+r>a.height){if(It.length&&(Wt(),++Rt>1&&!ke)){let{w:e,h:t}=Jt(Lt,2);qt(e,t)}K.x=K.y=K.row=0,qt(n,r)}It.length||s.invalidateFramebuffer(s.FRAMEBUFFER,[s.COLOR]);let i={x:K.x,y:K.y};return K.x+=n,K.row=Math.max(K.row,r),i},Zt=e=>{Wt(),Rt&&e&&(Bt=Jt(Lt)),Vt&&!e&&(Ht=!0),Vt=!1,zt=Rt?zt+1:0,Bt&&zt>=G.patience&&(qt(Bt.w,Bt.h),Bt=null),Rt=Lt.length=0},Qt=0,$t=()=>{if(Qt=0,nn||ur)return;let e=2,t=2,n=new Set;for(let{canvas:r}of W)e=Math.max(e,r.width),t=Math.max(t,r.height),n.add(`${r.width}x${r.height}`);if(Ht&&W.size){let n=Jt(Yt(),1,e,G.fit),r=Kt(Math.max(t,n.h),G.fit);(!(n.w<=a.width&&r<=a.height)||n.w*r<a.width*a.height*(1-G.spare))&&Gt(n.w,r)}else Bt&&qt(Bt.w,Bt.h);Bt=null,Ht=Vt=!1,(!W.size||a.width*a.height>G.most&&Kt(e)*Kt(t)<=G.most)&&Gt(Kt(e),Kt(t));for(let[e,t]of S)if(!n.has(t.of)){for(let e of[t.back,t.front])e&&(e.canvas.width=e.canvas.height=0);S.delete(e)}for(let[e,t]of ve)Ft.get(e)?.clear&&(s.deleteTexture(t.back.tex),s.deleteTexture(t.front.tex),ve.delete(e));for(let e of Jn.keys())$n(e);for(let e of w.values())if(!e.since)for(let t of[e.was,e.next])s.deleteTexture(t.tex),t.tex=null,t.w=t.h=0;if(!W.size){for(let e of[ie.clear,ie.face,C])e.canvas.width=e.canvas.height=1;T.width=T.height=1,O.tex&&s.deleteTexture(O.tex),s.activeTexture(s.TEXTURE3),s.bindTexture(s.TEXTURE_2D,je.front),O.tex=null,O.w=O.h=0}},en=()=>{Qt||=window.setTimeout($t,G.rest)},tn=window.matchMedia(`(prefers-reduced-motion: reduce)`),nn=!1,rn=document.createElement(`canvas`);rn.width=rn.height=1;let an=rn.getContext(`2d`,{willReadFrequently:!0}),on=/^(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)|black|white|transparent)$/i,sn=new Map,cn=e=>{if(!an)return[1,1,1,1];let t=on.test(e)&&!/currentcolor/i.test(e),n=t?sn.get(e):void 0;if(n)return[n[0],n[1],n[2],n[3]];let r=document.createElement(`span`);r.style.color=e,document.body.appendChild(r);let i=getComputedStyle(r).color;r.remove(),an.clearRect(0,0,1,1),an.fillStyle=i,an.fillRect(0,0,1,1);let[a,o,s,c]=an.getImageData(0,0,1,1).data;return t&&(sn.size>400&&sn.clear(),sn.set(e,[a/255,o/255,s/255,c/255])),[a/255,o/255,s/255,c/255]},q={x:0,y:0,active:!1,moved:!1,slid:!1,mix:0},J={x:0,y:0,over:null,id:-1},Y=new Map,ln=!1,X=e=>e.canvas.parentElement,un=e=>!!e.blob&&Math.abs(J.x-(e.sx-e.bodyX+e.blob.x))<=e.blob.hx&&Math.abs(J.y-(e.sy+e.blob.y))<=e.blob.hy,dn=(e,t)=>{if((Math.abs(J.x-t.sx)>t.hx||Math.abs(J.y-t.sy)>t.hy)&&!un(t))return!1;if(t.free)return!0;let n=X(e);return!!n&&J.over instanceof Node&&n.contains(J.over)&&!n.matches(`:disabled, [data-disabled], [aria-disabled="true"]`)},fn=e=>{let t=X(e);for(let[n,r]of Y){let i=X(n);if(n!==e&&!r.free&&n.visible&&t&&i&&i!==t&&t.contains(i)&&dn(n,r))return!1}return!0},pn=e=>{let t=Y.get(e);return!t||e.follows||t.free||t.lent||t.press||t.key||q.mix>0||w.get(e)?.due?!1:!(J.over instanceof Node&&X(e)?.contains(J.over))},mn=(t,n,r)=>{let i=Y.get(t);if(!i)return!1;let a=i.press||i.key,s=o.on&&a?o.press:0;if(r){let e=i.glow.x!==s;return i.glow.x=s,i.glow.v=0,e}return e(i.glow,s,a?{omega:2*Math.PI/Math.max(o.rise,.01),zeta:g(1-o.riseBounce,.05,1)}:{omega:2*Math.PI/Math.max(o.fade,.01),zeta:1},n)},hn=`:is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])`,gn=new Map,_n=(e,n=!1)=>{if(n)return{..._n(e),...i};if(e<=0)return t;if(e>=1)return r;let a={...t};for(let n of Object.keys(a))a[n]=h(t[n],r[n],e);return a},vn=(e,t,n,r,i,a=!1,o=!1)=>{let s=X(e);if(!s)return null;let c=gn.get(e);c||gn.set(e,c={glow:{x:0,v:0},spread:{x:0,v:0},x:0,y:0,hold:0,level:0,small:0,height:0,by:-1,key:!1,choice:!1,halo:!1,brief:!1});let l=s.getBoundingClientRect();c.glow.x<.08&&(c.spread.x=c.spread.v=0),c.x=t===void 0?0:g(t-(l.left+l.width/2),-l.width/2,l.width/2),c.y=n===void 0?0:g(n-(l.top+l.height/2),-l.height/2,l.height/2),c.choice=!!r,c.halo=a,c.brief=o,c.height=(r??i??s).offsetHeight,c.small=r?0:1-_(2,2.4,(i??s).offsetWidth/Math.max(c.height,1));let u=_n(c.small,c.brief),d=e.button===!0?1:e.flash??1;return c.level=Math.min(Math.max(c.glow.x,0)+(r?u.select:d),u.stack*d),c.hold=u.hold,Q(),c},yn=(t,n,r)=>{let i=gn.get(t);if(!i)return!1;if(r){let e=i.glow.x!==0;return i.glow.x=i.glow.v=i.spread.x=i.spread.v=i.hold=0,e}let a=i.by!==-1||i.key||i.hold>0,o=i.hold>0;i.hold=Math.max(0,i.hold-n);let s=_n(i.small,i.brief),c=e(i.glow,a?i.level:0,{omega:a?s.riseSpeed:s.fadeSpeed,zeta:1},n),l=e(i.spread,a||i.glow.x>.004?1:0,{omega:s.spreadSpeed,zeta:1},n);return o||c||l&&i.glow.x>.004},bn=e=>{let t=gn.get(e);if(!t||t.glow.x<=.004)return;let n=_n(t.small,t.brief),r=Math.max(.5,e.grow??1),i=g(t.spread.x),a=t.choice?n.selectReach+n.selectSpread*i:n.reach+n.spread*i;return{x:t.x/r,y:t.y/r,r:t.height*a,amount:Math.max(0,t.glow.x)*n.amount,blob:1,halo:t.halo?{around:`body`,amount:n.halo}:void 0}},xn=new Map,Sn=e=>{let t=xn.get(e);return t||xn.set(e,t={x:{x:0,v:0},y:{x:0,v:0},by:null,driftX:0,driftY:0,own:null,moved:``,scaled:``}),t},Cn=(e,t)=>{let n=e.getBoundingClientRect();return{x:n.left+n.width/2-t.x.x,y:n.top+n.height/2-t.y.x}},wn=(e,t)=>{t.by=null,e.held=!1},Tn=(t,n,r)=>{let i=xn.get(t);if(!i&&t.grow===void 0)return!1;let a=X(t);if(!a)return!1;let o=i??Sn(t);o.by&&(t.pull!==!0||!c.on)&&wn(t,o);let s=1,l=1,u=!1;if(r)o.x.x=o.x.v=o.y.x=o.y.v=o.driftX=o.driftY=0;else if(o.by||o.x.x!==0||o.y.x!==0||o.x.v!==0||o.y.v!==0||o.driftX!==0||o.driftY!==0){let t=Math.max(a.offsetWidth,1),r=Math.max(a.offsetHeight,1),i=Math.max(t,r),d=i<=c.smallUntil,f=0,p=0,h=o.by;if(h){let e=Cn(a,o),s=d?h.nowX-h.x-(e.x-h.cx):h.nowX-g(h.nowX,e.x-t/2,e.x+t/2),l=d?h.nowY-h.y-(e.y-h.cy):h.nowY-g(h.nowY,e.y-r/2,e.y+r/2),u=d?c.smallReach+c.smallReachPerPx*i:Math.min(c.reachMax,c.reach+c.reachPerPx*i);f=m(s,u,c.resistance),p=m(l,u,c.resistance),n>0&&(o.driftX+=((e.x-h.lastX)/n-o.driftX)*Math.min(1,n*c.driftIn),o.driftY+=((e.y-h.lastY)/n-o.driftY)*Math.min(1,n*c.driftIn)),h.lastX=e.x,h.lastY=e.y}else o.driftX=Math.abs(o.driftX)<1?0:o.driftX*Math.exp(-n*c.driftOut),o.driftY=Math.abs(o.driftY)<1?0:o.driftY*Math.exp(-n*c.driftOut);let _=h?{omega:2*Math.PI/(c.follow+c.followPerPx*h.size),zeta:1}:{omega:2*Math.PI/c.release,zeta:1-c.releaseBounce},v=e(o.x,f,_,n),y=e(o.y,p,_,n),b=d?c.smallStretchMax:c.stretchMax,x=(e,t,n)=>Math.min(b,c.stretch*Math.abs(e.x)/t+c.stretchPerSpeed*Math.abs(e.v)+c.stretchPerDrift*Math.abs(n)),ee=x(o.x,t,o.driftX),te=x(o.y,r,o.driftY);s=(1+ee)/Math.sqrt(1+te),l=(1+te)/Math.sqrt(1+ee),u=!!h||v||y||o.driftX!==0||o.driftY!==0}let d=Math.abs(o.x.x)>.01||Math.abs(o.y.x)>.01,f=`${o.x.x.toFixed(3)}px`,p=`${o.y.x.toFixed(3)}px`,h=d?o.own?`calc(${o.own[0]} + ${f}) calc(${o.own[1]??`0px`} + ${p})`:`${f} ${p}`:``,_=t.grow??1,v=Math.abs(s-1)<1e-4&&Math.abs(l-1)<1e-4,y=v?_===1?``:_.toFixed(4):`${(_*s).toFixed(5)} ${(_*l).toFixed(5)}`;(h!==o.moved||y!==o.scaled)&&(u=!0),h!==o.moved&&(a.style.translate=o.moved=h),y!==o.scaled&&(a.style.scale=o.scaled=y);let b=t.pulled??={x:0,y:0,sx:1,sy:1};return b.x=d?o.x.x:0,b.y=d?o.y.x:0,b.sx=v?1:s,b.sy=v?1:l,u},En=e=>{let t=q.x-e.screenX,n=q.y-e.screenY,r=Math.hypot(t,n),i=e.cursorLight||e.face?.follow?q.mix:0;return{aim:i>0&&r>.5?Math.round(360/Math.PI*Math.atan2(n,t))*Math.PI/360:-Math.PI/2,mix:i}},Dn=(e,t)=>{let n=o.on&&t.pointerLight!==!1?g(e.glow.x):0;if(n<=0)return null;let r=.2126*t.surface[0]+.7152*t.surface[1]+.0722*t.surface[2],i=e.onBlob&&e.blob?Math.max(e.blob.hx,e.blob.hy):Math.max(t.hx,t.hy),a=g(o.size*2*i,o.sizeMin,Math.max(o.sizeMin,o.sizeMax));return[e.x,e.y,a,n*g(h(o.strengthDark,o.strength,_(.25,.6,r)))]},On=Array.from({length:4},(e,t)=>[`uNear`,`uNearShape`,`uNearTint`,`uNearLine`,`uNearLook`,`uNearShade`,`uNearMirror`,`uNearGlow`,`uNearLight`].map(e=>`${e}[${t}]`)),kn=Array.from({length:4},(e,t)=>`uNearPair[${t}]`),An=On[0].length*4+2,jn=e=>e.refraction?e.strength*Math.max(0,e.tune?.mirror??1)*g((1-(e.face?.kitLight??e.refraction.frost))/.4):0,Mn=e=>{let t=e.reflection?g(e.reflection.height*n.reach,n.reachMin,Math.max(n.reachMin,n.reachMax)):0;return{deep:Math.max(.01,n.depth)*Math.max(1,Math.min(e.hx,e.hy,t||1/0)),reach:jn(e)>0&&e.reflection?t:0,soft:Math.max(0,n.soft)*t}},Nn=new Set,Z=new Map,Pn=new Set,Fn=!1,In=(e,t)=>{let n=X(e);if(!n||!t||t.width<2||t.height<2)return null;let r=t.scale&&t.scale>0?t.scale:1,i=Math.max(0,Math.min(t.radius,t.hx-.5,t.hy-.5)),a=t.refraction?(t.band??0)*t.unit:0;return{v:e,m:t,host:n,g:r,sx:t.screenX,sy:t.screenY,x:t.screenX+t.bodyX*r,y:t.screenY,hx:Math.max(t.hx,.5*t.unit)*r,hy:Math.max(t.hy,.5*t.unit)*r,r:i*r,fr:Math.min(Math.max(i,a),Math.max(0,Math.min(t.hx,t.hy)-.5))*r,rest:120*t.unit*r,du:t.unit*r}},Ln=e=>e.dialog===void 0?e.dialog=e.host.closest(`dialog, [role="dialog"], [role="alertdialog"]`):e.dialog,Rn=e=>Number.parseInt(getComputedStyle(e).zIndex)||0,zn=(e,t,n,r,i)=>{let a=1/e.du,o=t.m,s=o.refraction,c=o.border?Math.max(0,o.borderWidth??1):0,l=o.border??o.color;i.push((t.x-e.sx)*a,(t.y-e.sy)*a,t.hx*a,t.hy*a),i.push(t.r*a,t.fr*a,Math.max(n*a,.001),Math.max(o.bevel,2)*t.du*a),i.push(o.color[0],o.color[1],o.color[2],s?g(s.frost):0),i.push(l[0],l[1],l[2],c>0?g(o.borderAlpha??1):0),i.push((s?.refract??0)*t.du*a,+!!s,c*t.g*a,En(o).aim),i.push(o.shadow*o.strength,o.shadowSoftness*t.du*a,o.shadowOffset*t.du*a,t.du*a);let u=Mn(o),d=jn(e.m);i.push(u.deep*t.g*a,u.reach*t.g*a,u.soft*t.g*a,d>0?jn(o)/d:0);let f=o.glow??bn(t.v);f?i.push((t.sx+f.x*t.g-e.sx)*a,(t.sy+f.y*t.g-e.sy)*a,f.r*t.g*a,Math.max(0,f.amount)):i.push(0,0,1,0);let p=Y.get(t.v),m=p?Dn(p,o):null;m?i.push((t.sx+m[0]*t.g-e.sx)*a,(t.sy+m[1]*t.g-e.sy)*a,m[2]*t.g*a,m[3]):i.push(0,0,1,0);let[h,_]=[Rn(e.host),Rn(t.host)];i.push((h===_?e.host.compareDocumentPosition(t.host)&Node.DOCUMENT_POSITION_FOLLOWING:_>h)?1:0,r)},Bn=e=>{let t=[],n=new Set;for(let r of W){if(r.button!==!0||!r.visible)continue;n.add(r);let i=e.get(r);i===void 0&&e.set(r,i=r.lens(!1));let a=In(r,i);a&&t.push(a)}Pn=n;let r=new Set,i=new Set,a=new Set;for(let e of t){let n=[];for(let r of t){if(r===e)continue;let t=u(Math.min(e.rest,r.rest));if(t<=0)continue;let i=Math.max(Math.abs(r.x-e.x)-e.hx-r.hx,Math.abs(r.y-e.y)-e.hy-r.hy);if(i>=Math.max(t,28)||Ln(e)!==Ln(r)||e.host.contains(r.host)||r.host.contains(e.host))continue;if(i<28){let t=Xe(e.m,!0,!1);Nn.has(t)||(Nn.add(t),ht(t))}let a=t*(1-_(.5,1,i/t));a>.05&&n.push({b:r,gap:i,k:a,join:(1-_(t/4,t/2,i))*g(l.light)})}n.sort((e,t)=>e.gap-t.gap);let o=n.length?V.get(e.v):void 0;o&&(o.need=Xe(e.m,!0,Ye(e.m,Math.min(window.devicePixelRatio||1,2))>0),!Tt(o.need)&&Ve(o.need)&&s.flush());let c=[],d=[];for(let{b:t,k:r,join:i}of n.slice(0,4))zn(e,t,r,i,c),d.push(t.host);let f=Z.get(e.v);((f?.length??0)!==c.length||c.some((e,t)=>e!==f[t]))&&r.add(e.v),c.length?(Z.set(e.v,c),a.add(e.v)):Z.delete(e.v);let p=e.v.near??[];(p.length!==d.length||d.some(e=>!p.includes(e)))&&(e.v.near=d.length?d:void 0,i.add(e.v))}for(let e of[...Z.keys()])a.has(e)||(Z.delete(e),r.add(e));return{changed:r,regrouped:i}},Vn={grain:32,most:.85},Hn=(e,t,n,r,i,a)=>{let o=t.refraction;if(!o?.part||a||o.tab||(o.blur??0)>0||(o.radial??0)>0||o.bezel&&o.bezel.depth>0||o.magnify<=-1||t.blob||t.droplet&&t.droplet.r>0||t.droplets?.length||e.button===!0&&l.on&&Z.get(e)?.length)return null;let s=t.unit,c=o.magnify>=0?1:1/(1+o.magnify),u=Math.max(t.hx,s/2)+2,d=Math.max(t.hy,s/2)+2,f=Math.abs(o.refract)*(1+.35*Math.abs(o.dispersion))*s,p=Math.log2(Math.max(s*n/2.27,.001)),m=Math.max(o.blurCenter,o.blurEdge)+p;if(t.face){let e=Math.max(0,t.face.frost??0);f=Math.max(f,Math.max(16,Math.min(u,d)/2)+2.5*e),m=Math.max(m,Math.log2(Math.max(e*.8*n,1))-.5,Math.max(p,0)+1.4)}let h=2**(Math.ceil(Math.max(m,0))+2)+4,_=(e,t,r)=>{let i=Math.max(0,Math.floor(g(e*n,0,r)-h)),a=Math.min(r,Math.ceil(g(t*n,0,r)+h)),o=Math.min(r,Math.ceil((a-i)/Vn.grain)*Vn.grain);return[Math.max(0,Math.min(i,r-o)),o]},[v,y]=_(t.cx+Math.min(0,c*(t.bodyX-u))-f,t.cx+Math.max(0,c*(t.bodyX+u))+f,r),[b,x]=_(t.cy-c*d-f,t.cy+c*d+f,i);return y*x<Vn.most*r*i?{x:v,y:b,w:y,h:x}:null},Un=(e,t)=>!e||!!t&&e.x<=t.x&&e.y<=t.y&&e.x+e.w>=t.x+t.w&&e.y+e.h>=t.y+t.h,Wn={pad:3,most:.85},Gn=(e,t,n,r,i,a)=>{if(i||a||e.blob||e.droplet&&e.droplet.r>0||e.droplets?.length)return null;let o=e.unit,s=Math.max(e.hx/o,.5),c=Math.max(e.hy/o,.5),l=s,u=c,d=c;if(e.face){let t=(2.6*e.face.shadow.sigma+e.face.shadow.y+3)/o;l=s+t,u=c+t,d=c+t}if((!e.face||(e.face.share??1)<1)&&e.shadow*e.strength>0){let t=e.shadowSoftness,n=e.shadowOffset;if(!(t>0)||!Number.isFinite(n))return null;l=Math.max(l,s+1.5*t),u=Math.max(u,c+Math.max(0,t-n,1.5*t-1.6*n)),d=Math.max(d,c+Math.max(0,t+n,1.5*t+1.6*n))}let f=o*t,p=(e.cx+e.bodyX)/o,m=e.cy/o,h=Math.max(0,Math.floor((p-l)*f)-Wn.pad),g=Math.min(n,Math.ceil((p+l)*f)+Wn.pad),_=Math.max(0,Math.floor((m-u)*f)-Wn.pad),v=Math.min(r,Math.ceil((m+d)*f)+Wn.pad);return g>h&&v>_&&(g-h)*(v-_)<Wn.most*n*r?{x:h,y:_,w:g-h,h:v-_}:null},Kn=(e,t,n)=>{let r=(e,t,r)=>g(Math.round(e*n),t,t+r);return e.map(e=>{let n=r(e.x,t.x,t.w),i=r(e.y,t.y,t.h);return{x:n,y:i,w:r(e.x+e.w,t.x,t.w)-n,h:r(e.y+e.h,t.y,t.h)-i}}).filter(e=>e.w>0&&e.h>0)},qn={after:3,most:25e5},Jn=new Map,Yn=s.createFramebuffer(),Xn=new Set([`uFaceAim`,`uLightDir`,`uLightMix`,`uGlow`,`uGlowHalo`,`uGlowBlob`,`uLight`,`uAroundBox`,`uAroundScale`,`uReach`,...On.flatMap(e=>e.filter(e=>/Glow|Light/.test(e)))]),Zn=new Set([...On.flatMap(e=>e.filter(e=>/Look/.test(e)))]),Qn=e=>{if(e.length!==H.length)return!1;for(let t=0;t<Mt.length;t++){let n=t*4;if(!(e[n]===H[n]&&e[n+1]===H[n+1]&&e[n+2]===H[n+2]&&(e[n+3]===H[n+3]||Zn.has(Mt[t])))&&!Xn.has(Mt[t]))return!1}return!0},$n=e=>{let t=Jn.get(e);t&&(s.bindFramebuffer(s.FRAMEBUFFER,Yn),s.framebufferTextureLayer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0,null,0,0),s.bindFramebuffer(s.FRAMEBUFFER,null),s.activeTexture(s.TEXTURE6),s.bindTexture(s.TEXTURE_2D_ARRAY,Me),s.deleteTexture(t.tex),Jn.delete(e))},er=(e,t,n,r,i,a)=>{let o=a>0||!!t.blob||(t.droplet?.r??0)>0||!!t.droplets?.length,c=Math.max(t.hx,t.unit/2),l=Math.max(t.hy,t.unit/2),u=e=>Math.max(0,2*Math.floor(e/2)-2),d=o?0:u((t.cx+t.bodyX-c)*n),f=o?0:u(i-(t.cy+l)*n),p=(o?r:Math.min(r,Math.ceil((t.cx+t.bodyX+c)*n)+2))-d,m=(o?i:Math.min(i,Math.ceil(i-(t.cy-l)*n)+2))-f;if(!(p>0&&m>0))return;let h=Jn.get(e);if(h&&(h.w!==p||h.h!==m))$n(e);else if(h)return h.x=d,h.y=f,h;let g=p*m;for(let e of Jn.values())g+=e.w*e.h;if(!(g>qn.most))return h={tex:s.createTexture(),x:d,y:f,w:p,h:m,colours:0},s.activeTexture(s.TEXTURE6),s.bindTexture(s.TEXTURE_2D_ARRAY,h.tex),s.texParameteri(s.TEXTURE_2D_ARRAY,s.TEXTURE_MIN_FILTER,s.NEAREST),s.texParameteri(s.TEXTURE_2D_ARRAY,s.TEXTURE_MAG_FILTER,s.NEAREST),s.texStorage3D(s.TEXTURE_2D_ARRAY,1,s.RGBA8,p,m,3),Jn.set(e,h),h},tr=(e,t,r,i,a=!1,c=!1)=>{if(nn)return;e.canvas.settle&&Wt();let u=i===void 0?e.lens(t):i,d=Ft.get(e);if(d||Ft.set(e,d={sent:[],box:``,still:0}),!u||u.width<2||u.height<2){d.clear||(Ut(e),e.ctx.clearRect(0,0,e.canvas.width,e.canvas.height)),d.clear=!0,d.sent.length=0;return}if(!e.parts&&!xt&&st())return xt=e.dirty=!0,Q();let f=Math.min(window.devicePixelRatio||1,2);if(yt.has(e)&&At(e,Xe(u,e.button===!0&&!!Z.get(e)?.length,Ye(u,f)>0)))return;let p=`${u.left}|${u.top}|${u.width}|${u.height}`;if(p!==d.box){d.box=p;let t=e.canvas.style;t.left=`${u.left}px`,t.top=`${u.top}px`,t.width=`${u.width}px`,t.height=`${u.height}px`}let m=Math.max(2,Math.round(u.width*f)),h=Math.max(2,Math.round(u.height*f));(e.canvas.width!==m||e.canvas.height!==h)&&(Ut(e),e.canvas.width=m,e.canvas.height=h,d.sent.length=0);let _=u.unit,v=u.refraction,y=!0,b,x,te=!1,ne=!!v&&v.front!==!1&&v.paint.length>1,re=ge(u,f),ae=v?.part?Hn(e,u,f,m,h,re):null;if(v){b=ve.get(e),b||ve.set(e,b={back:{tex:null,w:0,h:0},front:{tex:null,w:0,h:0},w:0,h:0,skip:0,at:0,held:null,levels:!1,near:-1/0});let t=performance.now(),n=b.w===m&&b.h===h&&b.skip===re,i=Un(b.held,ae);q.active&&Math.abs(q.x-u.screenX)<=u.width/2+Ne.reach&&Math.abs(q.y-u.screenY)<=u.height/2+Ne.reach&&(b.near=t);let o=c&&t-b.near>Ne.after;if(y=!r&&n&&i&&(a||o||t-b.at<120),!y){let e=re?Math.max(2,Math.ceil(m/2**re)):m,r=re?Math.max(2,Math.ceil(h/2**re)):h,a=me(e,r,ne?m:0,ne?h:0,`${m}x${h}`);a.back.ctx.setTransform(1,0,0,1,0,0),a.back.ctx.clearRect(0,0,e,r),re?a.back.ctx.setTransform(e/u.width,0,0,r/u.height,0,0):a.back.ctx.setTransform(f,0,0,f,0,0),ne&&a.front&&(a.front.ctx.setTransform(1,0,0,1,0,0),a.front.ctx.clearRect(0,0,m,h),a.front.ctx.setTransform(f,0,0,f,0,0));let o=n&&i&&(!ne||!!b.front.tex&&b.front.w===m&&b.front.h===h),s=v.paint(a.back.ctx,(a.front??de).ctx,o);y=(s===!1||s===`same`)&&n&&i,s===`same`&&(b.at=t),y||(x=a,te=ne&&!(o&&s===`back`),b.w=m,b.h=h,b.skip=re,b.at=t)}}H.length=Mt.length=Nt.length=0;let oe=v?g((1-(u.face?.kitLight??v.frost))/.4):0,se=u.strength*Math.max(0,u.tune?.mirror??1)*oe,ce=!!u.face&&u.face.kitLight===void 0,ue=ce||se>.001?u.reflection:void 0;if(t&&u.reflection&&!ue){let t=w.get(e);t&&(t.due=!0)}let S,fe=!1,pe,he=-1;if(ue){let i=w.get(e);i||(n.fade>0&&Te(),w.set(e,i={pic:{tex:null,w:0,h:0},was:{tex:null,w:0,h:0},next:{tex:null,w:0,h:0},since:0,over:0,even:!1,dx:0,dy:0,glance:null,w:0,h:0,at:0,left:0,top:0,reach:0,due:!0,timer:0,busy:!1})),pe=i;let a=i,o=g(ue.height*n.reach,ce?84:n.reachMin,Math.max(n.reachMin,n.reachMax,ce?84:0)),s=Math.max(2,Math.ceil((u.width+2*o)*be)),c=Math.max(2,Math.ceil((u.height+2*o)*be)),l=performance.now();if((t||ue.live&&r||i.w!==s||i.h!==c||i.reach!==o)&&(i.due=!0),!(i.due&&i.w&&e.around===`moving`&&!ue.live)){if(i.due&&i.w&&ke&&!ue.live&&l-i.at<2e3)i.busy=!0;else if(i.due&&i.w&&l-i.at<400)i.timer||(i.timer=window.setTimeout(()=>{a.timer=0,w.get(e)===a&&(e.repaint=!0,Q())},400-(l-i.at)));else if(i.due){i.due=!1,(C.canvas.width!==s||C.canvas.height!==c)&&(C.canvas.width=s,C.canvas.height=c);let e=C.ctx;e.setTransform(1,0,0,1,0,0),e.clearRect(0,0,s,c),e.setTransform(be,0,0,be,o*be,o*be),ue.paint(e,o),S=i,i.since&&l-i.since>=i.over&&De(i);let t=Math.max(0,ue.live?Math.min(n.fade,400):n.fade),r=i.pic.tex!==null&&i.w===s&&i.h===c&&i.reach===o,a=t>0?Ce(C.canvas):null;r&&a&&i.glance&&we(a,i.glance)&&Te()?(fe=!0,i.since=l,i.over=t,i.even=!!ue.live,i.dx=(u.left-i.left)*be/s,i.dy=-(u.top-i.top)*be/c):r||(i.since=0),i.glance=a,i.w=s,i.h=c,i.at=l,i.left=u.left,i.top=u.top,i.reach=o,ye.push(i),y=!1}}if(i.since){y=!1;let t=(l-i.since)/i.over;he=t>=1?1:i.even?t:.5-.5*Math.cos(Math.PI*t),t<1&&xe.add(e)}U(`uAroundBox`,(i.left-u.left-i.reach)/_,(i.top-u.top-i.reach)/_,i.w/be/_,i.h/be/_),U(`uAroundScale`,be*_),U(`uReach`,o/_)}else U(`uAroundBox`,0,0,1,1),U(`uAroundScale`,1),U(`uReach`,0);U(`uTextured`,+!!v),U(`uRefract`,v?.refract??0),U(`uMag`,v?.magnify??0),U(`uDisp`,v?.dispersion??0),U(`uBlurCenter`,v?.blurCenter??0),U(`uBlurEdge`,v?.blurEdge??0),U(`uBlurShift`,Math.log2(Math.max(_*f/2.27,.001))),U(`uFrost`,v?.frost??0),U(`uBackSkip`,re),U(`uFrostBlur`,Math.max(0,v?.blur??0)/_),U(`uFrostMix`,g(v?.blurMix??1));let Se=Math.max(0,v?.radial??0);U(`uRadial`,Se&&Se*window.innerWidth/_,Se&&Se*window.innerHeight/_);let T=v?.bezel&&v.bezel.depth>0?v.bezel:void 0;U(`uBezel`,T?T.depth/_:0,T?T.bend/_:0,T?g(T.zoom??1,.25,8):1,T?Math.max(0,T.split??0):0),U(`uBezelShine`,T?g(T.shine??0):0);let E=u.face;if(E||v?.tab||u.frame){let e=u.frame;U(`uFrame`,e?.shine??0,e?.sheen??0,e?.hairline??0,e?.hairlineCap??0),U(`uFrameOn`,g(e?.body??0),+!!e),U(`uTab`,v?.tab?.lift??0,v?.tab?.size??0,v?.tab?.zoom??1,+!!v?.tab?.dark),U(`uFace`,E?.lift??0,E?.gain??0,E?.curve??0,E?.saturation??0),U(`uFaceBend`,E?.bezel??0,E?.pull??0,g(E?.dim??0),E?.gamma??1),U(`uFaceLight`,E?.shine??0,E?.sheen??0,E?.hairline??0,E?.hairlineCap??0),U(`uFaceMore`,g(E?.share??1),Math.max(0,E?.frost??v?.blur??0)/_,Math.max(1,E?.spread??3)/_);let t=E?.tint;U(`uFaceTint`,t?.color[0]??0,t?.color[1]??0,t?.color[2]??0,g(t?.alpha??0)),U(`uFaceMade`,E?.split??0,E?.squircle?1:g(e?.body??0)),U(`uFaceAim`,E?.kitLight===void 0?(E?.follow??0)*En(u).mix:-1),U(`uFaceCast`,E?.shadow.y??0,E?.shadow.sigma??1,E?.shadow.alpha??0,v?.tab?.px??1)}U(`uCssPx`,1/_),U(`uSize`,m,h),U(`uRoom`,Math.max(0,u.room?.x??0)*f,Math.max(0,u.room?.top??0)*f),U(`uUnit`,_*f),U(`uDevicePx`,1/(_*f)),U(`uCenter`,u.cx/_,u.cy/_),U(`uHalf`,Math.max(u.hx/_,.5),Math.max(u.hy/_,.5));let D=Math.max(0,Math.min(u.radius,u.hx-.5,u.hy-.5)/_);U(`uRadius`,D);let Ee=v?T?T.depth/_:u.band??0:0;U(`uBand`,Ee);let Ae=e=>Math.min(Math.max(e,Ee),Math.max(0,(Math.min(u.hx,u.hy)-.5)/_));U(`uFieldRadius`,Ae(D));let[Pe,k,Ie,Le]=u.corners?u.corners.map(e=>Math.max(0,Math.min(e,u.hx-.5,u.hy-.5)/_)):[D,D,D,D];U(`uCorners`,Pe,k,Ie,Le),U(`uFieldCorners`,Ae(Pe),Ae(k),Ae(Ie),Ae(Le)),U(`uBodyX`,u.bodyX/_),U(`uDrop`,(u.droplet?.x??0)/_,(u.droplet?.r??0)/_,(u.droplet?.k??0)/_);let Re=u.droplets,ze=Re?Math.min(ee.length,Re.length):0;U(`uDropCount`,ze);for(let e=0;e<ze;e++)U(ee[e],Re[e].x/_,Re[e].y/_,Re[e].r/_,Re[e].k/_);let A=u.blob;U(`uBlob`,(A?.x??0)/_,(A?.y??0)/_,(A?.hx??0)/_,(A?.hy??0)/_),U(`uBlobShape`,(A?.r??0)/_,(A?.k??0)/_),U(`uBlobNeck`,(A?.neck?.x??0)/_,(A?.neck?.w??0)/_),U(`uBlobFade`,A?.fade?.amount??0,A?.fade?.reach??.5);let j=A?.material;U(`uBlobMat`,g(j?.frost??0),Math.max(0,j?.blur??0)/_,Math.max(.05,j?.bendCurve??1.6),.35*Math.max(.05,j?.bendDepth??1)),U(`uBlobLine`,Math.max(0,j?.borderWidth??0)/_,g(j?.borderAlpha??0),+!!j,g(j?.borderShade??1));let Be=j?.color??u.color;U(`uBlobLook`,Be[0],Be[1],Be[2],Math.max(0,j?.saturation??u.tune?.saturation??1)),U(`uBevel`,Math.max(u.bevel,2));let M=u.tune??{};U(`uRim`,.55*u.strength*(M.rim??1)),U(`uCaustic`,.08*u.strength*(M.caustic??1)),U(`uInner`,.1*u.strength*(M.inner??1)),U(`uTopRefl`,.3*u.strength*(M.reflection??1)),U(`uTopBase`,.02*u.strength*(M.reflection??1)),U(`uRimWidth`,Math.max(.05,M.rimWidth??1)),U(`uFresnel`,.02*(M.fresnel??1));let Ve=u.reflection?g(u.reflection.height*n.reach,n.reachMin,Math.max(n.reachMin,n.reachMax)):0,He=Math.max(.01,n.depth)*Math.max(1,Math.min(u.hx,u.hy,Ve||1/0))/_;U(`uMirror`,g(n.line)*se,n.band*se,He,g(n.dim)),U(`uSoft`,Math.max(0,n.soft)*Ve/_);let Ue=Math.max(n.near+n.mid+n.far,.001);U(`uSeen`,n.near/Ue,n.mid/Ue,n.far/Ue,Math.max(0,n.gain)),U(`uBounce`,Math.max(0,n.bounce),g(n.tint)*oe),U(`uFall`,Math.max(.05,n.fall)),U(`uUnder`,Math.max(0,n.under),Math.max(n.under+.001,n.underFull)),U(`uBendCurve`,Math.max(.05,M.bendCurve??1.6)),U(`uEdgeBand`,.35*Math.max(.05,M.bendDepth??1)),U(`uSaturation`,Math.max(0,M.saturation??1)),U(`uFrostEdge`,Math.max(.05,M.frostEdge??1)),U(`uShadow`,u.shadow*u.strength),U(`uShadowSoft`,u.shadowSoftness),U(`uShadowOffset`,u.shadowOffset),U(`uShadowFlush`,+!!u.shadowFlush),U(`uSurface`,...u.surface),U(`uColor`,...u.color),U(`uEdgeClear`,u.edgeClear),U(`uBorder`,...u.border??u.color);let We=u.outline&&u.outline.alpha>0?Math.max(0,u.outline.width):0;U(`uBorderWidth`,u.border?(Math.max(0,u.borderWidth??1)+We)/_:0),U(`uOutline`,...u.outline?.color??u.color,We?g(u.outline.alpha):0),U(`uOutlineWidth`,We/_),U(`uBorderAlpha`,g(u.borderAlpha??1));let{aim:Ge,mix:Ke}=En(u);U(`uLightDir`,Math.cos(Ge),Math.sin(Ge)),U(`uLightMix`,Ke);let Ze=u.glow??bn(e);U(`uGlow`,(Ze?.x??0)/_,(Ze?.y??0)/_,(Ze?.r??0)/_,Math.max(0,Ze?.amount??0)),U(`uGlowHalo`,Ze?.halo?Ze.halo.around===`blob`&&A?2:1:0,g(Ze?.halo?.amount??0)),U(`uGlowBlob`,g(Ze?.blob??1));let N=Y.get(e),Qe=u.lightOf&&u.lightOf!==e?Y.get(u.lightOf):void 0;if(N&&(N.lent=!!Qe),Qe)N={...Qe,x:Qe.x+Qe.sx-Qe.bodyX-u.screenX,y:Qe.y+Qe.sy-u.screenY};else if(o.on&&u.pointerLight!==!1){if(!N){let t=X(e);N={glow:{x:0,v:0},x:0,y:0,press:!1,key:!1,free:!!t&&getComputedStyle(t).pointerEvents===`none`,sx:0,sy:0,hx:0,hy:0,bodyX:0,blob:null,onBlob:!1,lent:!1},Y.set(e,N)}N.sx=u.screenX+u.bodyX,N.sy=u.screenY,N.hx=u.hx,N.hy=u.hy,N.bodyX=u.bodyX,N.blob=A?{x:A.x,y:A.y,hx:A.hx,hy:A.hy}:null;let t=N.press||J.id!==-1&&dn(e,N)&&fn(e);t!==N.press&&(ln=!0,t&&(N.x=J.x-u.screenX,N.y=J.y-u.screenY,N.onBlob=un(N)&&(Math.abs(J.x-N.sx)>N.hx||Math.abs(J.y-N.sy)>N.hy))),N.press=t}let P=N?Dn(N,u):null;P?U(`uLight`,P[0]/_,P[1]/_,P[2]/_,P[3]):U(`uLight`,0,0,1,0);let F=e.button===!0&&l.on?Z.get(e):void 0,I=F?Math.min(4,F.length/An):0;U(`uNearCount`,I),I&&U(`uNearFade`,Math.max(.01,l.lightFade));for(let e=0;e<I;e++){let t=On[e];for(let n=0;n<t.length;n++){let r=e*An+n*4;U(t[n],F[r],F[r+1],F[r+2],F[r+3])}U(kn[e],F[e*An+An-2],F[e*An+An-1])}for(let e of u.shows??[])U(`uShows`,e.x,e.y,e.w,e.h);if(y&&d.sent.length===H.length&&H.every((e,t)=>e===d.sent[t]))return;d.still=!x&&u.face&&u.face.bezel>0&&(u.face.share??1)>=1&&!((v?.tab?.lift??0)>0)&&Qn(d.sent)?d.still+1:0,d.sent=H.slice(),d.clear=!1;let L=Xt(m,h);s.activeTexture(s.TEXTURE0);let $e=!!v&&!_e(u,f,I);b&&x?b.held=le(b.back,x.back.canvas,!0,ae,$e,u.face?ie.face:ie.clear):s.bindTexture(s.TEXTURE_2D,b?.back.tex??je.back),b?.back.tex&&($e&&!x&&!b.levels&&(s.generateMipmap(s.TEXTURE_2D),d.still=0),($e||x)&&(b.levels=$e)),s.activeTexture(s.TEXTURE1),b&&x?.front&&te?le(b.front,x.front.canvas,!1):s.bindTexture(s.TEXTURE_2D,ne&&b?.front.tex||je.front),S&&fe?([S.pic,S.was]=[S.was,S.pic],s.activeTexture(s.TEXTURE5),le(S.next,C.canvas,!0)):S&&(s.activeTexture(S.since?s.TEXTURE5:s.TEXTURE2),le(S.since?S.next:S.pic,C.canvas,!0)),pe?.since&&(he>=1?De(pe):Oe(pe,he)),s.activeTexture(s.TEXTURE2),s.bindTexture(s.TEXTURE_2D,pe?.pic.tex||je.back);let R=Ye(u,f),et=R?Math.ceil(m/R)+1:0,tt=R?Math.ceil(h/R)+1:0,nt=R>0&&Fe(et,tt),z=qe(Xe(u,I>0,nt));if(!z)return Tr(s.isContextLost()?void 0:null);Je(z),Pt(z);let rt=Jn.get(e);rt&&!d.still&&(rt.colours=0);let B=d.still>=qn.after&&z.keptAt?er(e,u,f,m,h,I):void 0,it=B?.colours===3;if(z.reads&&!it&&(s.uniform3f(z.keptAt,0,0,0),z.reads=!1),nt&&!it){let e=1/(R*O.w),t=1/(R*O.h);s.activeTexture(s.TEXTURE3),s.bindTexture(s.TEXTURE_2D,je.front),s.bindFramebuffer(s.FRAMEBUFFER,O.fbo),s.invalidateFramebuffer(s.FRAMEBUFFER,[s.COLOR_ATTACHMENT0]),s.viewport(0,0,et,tt),s.uniform4f(z.frostPassAt,1,R,e,t),s.uniform2f(z.origin,0,0),s.drawArrays(s.TRIANGLES,0,3),s.bindFramebuffer(s.FRAMEBUFFER,null),s.bindTexture(s.TEXTURE_2D,O.tex),s.uniform4f(z.frostPassAt,2,R,e,t),z.frostPassHeld=2}else z.frostPassHeld&&=(s.uniform4f(z.frostPassAt,0,1,0,0),0);B&&!it&&(s.activeTexture(s.TEXTURE6),s.bindTexture(s.TEXTURE_2D_ARRAY,Me),s.bindFramebuffer(s.FRAMEBUFFER,Yn),s.framebufferTextureLayer(s.FRAMEBUFFER,s.COLOR_ATTACHMENT0,B.tex,0,B.colours++),s.viewport(-B.x,-B.y,m,h),s.uniform3f(z.keptAt,B.colours,B.x,B.y),s.uniform2f(z.origin,-B.x,-B.y),s.drawArrays(s.TRIANGLES,0,3),s.bindFramebuffer(s.FRAMEBUFFER,null),z.reads=!0),(it||z.reads)&&(it&&(s.activeTexture(s.TEXTURE6),s.bindTexture(s.TEXTURE_2D_ARRAY,B.tex)),s.uniform3f(z.keptAt,it?4:0,B?.x??0,B?.y??0),z.reads=it);let at=Gn(u,f,m,h,I,!!Ze?.halo)??{x:0,y:0,w:m,h},ot=u.shows?Kn(u.shows,at,f):[at];s.uniform2f(z.origin,L.x,L.y),s.viewport(L.x,L.y,m,h),s.enable(s.SCISSOR_TEST);for(let e of ot)s.scissor(L.x+e.x,L.y+h-e.y-e.h,e.w,e.h),s.drawArrays(s.TRIANGLES,0,3);s.disable(s.SCISSOR_TEST),z.warm=!0,It.push({v:e,...L,w:m,h,only:ot}),e.canvas.settle=Wt,e.drawn?.()},nr=new WeakSet,rr=(...e)=>{try{tr(...e)}catch(t){nr.has(e[0])||console.error(`[liquid-glass] a glass could not be drawn`,t),nr.add(e[0]);let n=[ie.clear.canvas,ie.face.canvas,C.canvas,T];for(let e of S.values())for(let t of[e.back,e.front])t&&n.push(t.canvas);for(let e of n)e.width=e.height=0;ie.clear=y(),ie.face=y(),C=y(),T=document.createElement(`canvas`),E=T.getContext(`2d`,{willReadFrequently:!0}),S.clear()}},ir=new Set,ar=e=>{let t=!1;for(let n of[...ir])n(e)?t=!0:ir.delete(n);return t},or=!1,sr=0,cr=e=>{let t=sr?Math.min((e-sr)/1e3,1/30):1/60;sr=e,or=ar(t),or?requestAnimationFrame(cr):sr=0},lr=()=>{or||!ir.size||(or=!0,requestAnimationFrame(cr))},ur=0,dr=0,fr=e=>{if(ur=0,nn)return;for(let e of V.keys()){let t=e.visible?Tt(Et(e)):void 0;t?.ready===void 0&&t&&Ue(t)&&R(t)}yt.clear();let t=dr?Math.min((e-dr)/1e3,1/30):1/60;dr=e;let n=tn.matches,r=q.active&&!n?1:0,i=q.mix;q.mix+=(r-q.mix)*Math.min(1,t*6),Math.abs(q.mix-r)<.002&&(q.mix=r);let a=q.moved||q.mix!==i,o=q.slid;q.moved=q.slid=!1;let s=q.mix!==r;ke=Ae||s,ar(t)&&(s=ke=!0);let c=l.on;if(!c&&Z.size){for(let e of Z.keys())e.near=void 0,e.dirty=!0;Z.clear()}let u=[],d=!1,f=!1,p=Fn;Fn=!1;for(let r of W){if(V.size&&kt(r,e)){r.visible&&(f=!0);continue}let i=r.step(t,n),l=Tn(r,t,n),m=i||l,h=mn(r,t,n),g=yn(r,t,n),_=h||g;(m||_)&&(s=ke=!0);let v=c&&r.button===!0;v&&r.visible!==Pn.has(r)&&(p=!0);let y=xe.delete(r);if(!r.visible)continue;let b=r.repaint===!0;if(r.around===`changed`){let e=w.get(r);e&&d?f=!0:(r.around=void 0,e&&(d=y=e.due=!0))}let x=o&&!a&&pn(r),ee=a||o&&!x;if(x&&v&&(p=!0),m||_||r.dirty||b||ee||y){let e=!(m||_||r.dirty||b||ee),t=r.dirty;r.dirty=!1,r.repaint=!1;let n=!(m||_||t||b);if(v?u.push({v:r,refresh:t,repaint:m||t||b,kept:e,lightOnly:n}):rr(r,t,m||t||b,void 0,e,n),nn)return}}if(c&&(u.length||p)){let e=new Map;for(let t of u)e.set(t.v,t.v.lens(t.refresh));let{changed:t,regrouped:n}=Bn(e);for(let r of u)rr(r.v,r.refresh,r.repaint||n.has(r.v),e.get(r.v),r.kept,r.lightOnly&&!t.has(r.v)&&!n.has(r.v));for(let r of t)r.visible&&!V.has(r)&&!u.some(e=>e.v===r)&&rr(r,!1,n.has(r),e.get(r))}if(Zt(s),ln&&(s=!0),ln=!1,s)for(let e of ye)e.busy=!0;if(ye.length=0,Ae=s,s)Q();else{ur||(dr=0);let e=!1;for(let[t,n]of w)n.busy&&(n.busy=!1,n.due=!0,n.at=0,t.repaint=!0,e=!0);e&&Q()}(xe.size||f)&&Q(),ur||en();let m=V.size>0&&st();ct&&!m&&mt(),ct=m},Q=()=>{!ur&&!nn&&(ur=requestAnimationFrame(fr))},pr=()=>{for(let e of W)e.dirty=!0;Q()},$={at:0,timer:0,boxes:new Set,beside:new Set},mr=()=>{let e=120-(performance.now()-$.at);if(e>1){$.timer=window.setTimeout(mr,e);return}$.timer=0,$.boxes.clear();let t=!1;for(let e of $.beside)W.has(e)&&(e.around=`changed`,t=!0);$.beside.clear(),t&&Q()};window.addEventListener(`scroll`,e=>{let t=e.target instanceof Element?e.target:null;if(!(!t||!w.size)){if(!$.boxes.has(t)){$.boxes.add(t);let e;for(let[n,r]of w){if(!n.visible||!r.w||$.beside.has(n)||t.contains(n.canvas))continue;e??=t.getBoundingClientRect();let i=n.canvas.getBoundingClientRect();e.right>i.left-r.reach&&e.left<i.right+r.reach&&e.bottom>i.top-r.reach&&e.top<i.bottom+r.reach&&($.beside.add(n),n.around=`moving`)}}$.at=e.timeStamp,$.timer||=window.setTimeout(mr,120)}},{passive:!0,capture:!0}),window.addEventListener(`pointermove`,e=>{e.pointerType===`mouse`&&(q.x=e.clientX,q.y=e.clientY,q.active=!0,q.moved=!0,Q())},{passive:!0}),document.documentElement.addEventListener(`pointerleave`,()=>{q.active=!1,q.moved=!0,Q()}),window.addEventListener(`pointerdown`,e=>{if(!c.on||e.button!==0||tn.matches||!(e.target instanceof Node)||f.has(e))return;let t=null,n=null;for(let r of W){let i=X(r);if(!(r.pull!==!0||!i||!i.contains(e.target)||i.matches(`:disabled, [data-disabled], [aria-disabled="true"]`))){if(xn.get(r)?.by)return;(!n||n.contains(i))&&(t=r,n=i)}}if(!t||!n)return;let r=Sn(t);if(!r.moved){let e=getComputedStyle(n).translate;r.own=!e||e===`none`?null:e.split(` `)}let i=Cn(n,r);r.by={id:e.pointerId,x:e.clientX,y:e.clientY,nowX:e.clientX,nowY:e.clientY,cx:i.x,cy:i.y,lastX:i.x,lastY:i.y,size:Math.max(n.offsetWidth,n.offsetHeight)},r.driftX=r.driftY=0,t.held=!0,Q()},{passive:!0,capture:!0}),window.addEventListener(`pointermove`,e=>{for(let t of xn.values())t.by?.id===e.pointerId&&(t.by.nowX=e.clientX,t.by.nowY=e.clientY,Q())},{passive:!0,capture:!0});let hr=e=>{for(let[t,n]of xn)n.by?.id===e.pointerId&&(wn(t,n),Q())};window.addEventListener(`pointerup`,hr,{passive:!0,capture:!0}),window.addEventListener(`pointercancel`,hr,{passive:!0,capture:!0});let gr=()=>{q.moved=!0,Q()};window.addEventListener(`pointermove`,e=>{!o.on||e.pointerId!==J.id||(J.x=e.clientX,J.y=e.clientY,J.over=e.target,q.slid=!0,Q())},{passive:!0,capture:!0}),window.addEventListener(`pointerdown`,e=>{!o.on||e.button!==0||f.has(e)||(J.x=e.clientX,J.y=e.clientY,J.over=e.target,J.id=e.pointerId,gr())},{passive:!0,capture:!0});let _r=e=>{if(e.pointerId===J.id){J.id=-1,J.over=null;for(let e of Y.values())e.press=!1;gr()}};window.addEventListener(`pointerup`,_r,{passive:!0,capture:!0}),window.addEventListener(`pointercancel`,_r,{passive:!0,capture:!0}),window.addEventListener(`pointerdown`,e=>{if(e.button!==0||f.has(e)||!(e.target instanceof Node))return;let t=e.target instanceof Element?e.target.closest(hn):null,n=t&&!t.matches(`[data-disabled], [aria-disabled="true"]`)?t:null,r=null,i=null;for(let t of W){let a=X(t);!a||a.matches(`:disabled, [data-disabled], [aria-disabled="true"]`)||(t.button===!0||t.flash?!(t.pressArea??a).contains(e.target):!n||t.choices===!1||!t.visible||!a.contains(n))||(!i||i.contains(a))&&(r=t,i=a)}let a=r&&vn(r,e.clientX,e.clientY,r.button===!0||r.flash?void 0:n??void 0);a&&(a.by=e.pointerId)},{passive:!0,capture:!0});let vr=e=>{for(let t of gn.values())t.by===e.pointerId&&(t.by=-1,Q())};window.addEventListener(`pointerup`,vr,{passive:!0,capture:!0}),window.addEventListener(`pointercancel`,vr,{passive:!0,capture:!0});let yr=e=>{if(e.key!==` `&&e.key!==`Enter`)return;let t=e.type===`keydown`;if(t&&e.repeat)return;if(!t){for(let e of gn.values())e.key=!1;return Q()}let n=document.activeElement;if(!n)return;let r=n.closest(hn),i=r&&!r.matches(`[data-disabled], [aria-disabled="true"]`)?r:null,a=null,o=null;for(let e of W){let t=X(e);if(!(!t||t.matches(`:disabled, [data-disabled], [aria-disabled="true"]`)))if(e.button===!0){if(!n.contains(e.canvas))continue;let t=vn(e);t&&(t.key=!0)}else i&&e.choices!==!1&&e.visible&&t.contains(i)&&(!o||o.contains(t))&&(a=e,o=t)}if(a&&i){let e=i.getBoundingClientRect(),t=vn(a,e.left+e.width/2,e.top+e.height/2,i);t&&(t.key=!0)}Q()};window.addEventListener(`keydown`,yr,!0),window.addEventListener(`keyup`,yr,!0),window.addEventListener(`focusout`,()=>{for(let e of gn.values())e.key=!1;Q()},!0);let br=e=>{if(e.key!==` `&&e.key!==`Enter`)return;let t=e.type===`keydown`;if(t&&(!o.on||e.repeat))return;let n=document.activeElement;for(let[e,r]of Y){let i=t&&!r.free&&!!n&&n.contains(e.canvas);i&&!r.key&&!r.press&&(r.x=r.bodyX,r.y=0),r.key=i}Q()};window.addEventListener(`keydown`,br,!0),window.addEventListener(`keyup`,br,!0),window.addEventListener(`focusout`,()=>{for(let e of Y.values())e.key=!1;Q()},!0),new MutationObserver(pr).observe(document.documentElement,{attributes:!0,attributeFilter:[`class`,`data-theme`,`style`]}),new MutationObserver(pr).observe(document.body,{attributes:!0,attributeFilter:[`data-theme`],subtree:!0}),window.matchMedia(`(prefers-color-scheme: dark)`).addEventListener(`change`,pr),window.addEventListener(`resize`,pr,{passive:!0});let xr=new WeakSet,Sr=()=>{let e=y();return e.canvas.width=e.canvas.height=1,e},Cr=Sr(),wr=null;oe=e=>{if(xr.has(e))return!0;let t=s.getParameter(s.ACTIVE_TEXTURE);s.activeTexture(s.TEXTURE7),wr||s.bindTexture(s.TEXTURE_2D,wr=s.createTexture());try{return Cr.ctx.drawImage(e,0,0,1,1,0,0,1,1),s.texImage2D(s.TEXTURE_2D,0,s.RGBA,s.RGBA,s.UNSIGNED_BYTE,Cr.canvas),!s.isContextLost()}catch{return Cr=Sr(),!1}finally{s.activeTexture(t)}};let Tr=e=>{if(!nn){nn=!0,oe=null;for(let{v:e}of It)delete e.canvas.settle;It.length=0;for(let e of W)e.lost(),e.ctx.clearRect(0,0,e.canvas.width,e.canvas.height);for(let[e,t]of xn){let n=X(e);e.held=!1,n&&t.moved&&(n.style.translate=``),n&&t.scaled&&(n.style.scale=``)}xn.clear(),lr(),ae=e}};a.addEventListener(`webglcontextlost`,()=>Tr(void 0));for(let e of se.splice(0))_t(e,!0);return p||_t([]),{prepare:_t,add:e=>{W.add(e),xr.add(e.canvas),Fn=!0,e.parts&&(_t(e.parts),wt(e)&&V.set(e,{since:0})),Q()},remove:e=>{e.canvas.settle&&Wt(),delete e.canvas.shows,W.delete(e),en(),V.delete(e)&&mt(),Y.delete(e),gn.delete(e),e.button===!0&&(Fn=!0,Q()),Z.delete(e),Pn.delete(e),e.near=void 0;let t=xn.get(e);if(t){xn.delete(e),e.held=!1;let n=X(e);n&&t.moved&&(n.style.translate=``),n&&t.scaled&&(n.style.scale=``)}let n=w.get(e);n&&(w.delete(e),xe.delete(e),clearTimeout(n.timer),s.deleteTexture(n.pic.tex),s.deleteTexture(n.was.tex),s.deleteTexture(n.next.tex)),$n(e);let r=ve.get(e);r&&(ve.delete(e),s.deleteTexture(r.back.tex),s.deleteTexture(r.front.tex))},wake:Q,light:(e,t)=>{e.button===!0||t?.press?vn(e,void 0,void 0,void 0,t?.on,t?.press===!0&&e.button!==!0,t?.brief):vn(e,void 0,void 0,t?.on??X(e)??void 0,void 0,!1,t?.brief)},lit:e=>(gn.get(e)?.glow.x??0)>.004||(Y.get(e)?.glow.x??0)>.004,drive:e=>(ir.add(e),nn?lr():Q(),()=>void ir.delete(e)),awaits:e=>[...V.keys()].some(t=>t.visible&&X(t)===e),resolveColor:cn}}var ae,oe=null,se=[],ce=e=>(e.settle?.(),e);function le(){return typeof window>`u`?null:(ae===void 0&&(ae=ie()),ae)}var ue={light:{surface:`#dedfe2`,track:`#c6c5c9`,accent:`#3291FF`,accentDeep:`#02458f`,frostCenter:`#f9fafc`,frostEdge:`#e2e4e9`,text:`#1d1d1f`,textMuted:`#6e6e75`,well:`rgba(0, 0, 0, 0.055)`},dark:{surface:`#17181c`,track:`#34353b`,accent:`#3291FF`,accentDeep:`#02458f`,frostCenter:`#2a2c31`,frostEdge:`#1c1d21`,text:`#f5f5f7`,textMuted:`#8d8d95`,well:`rgba(255, 255, 255, 0.06)`}};function de(e){let t=e.replace(`#`,``),n=parseInt(t.length===3?t.replace(/./g,`$&$&`):t.slice(0,6),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}export{_,o as a,p as c,u as d,le as f,ce as g,y as h,f as i,oe as l,v as m,de as n,c as o,h as p,d as r,s,ue as t,g as u,e as v,x as y};