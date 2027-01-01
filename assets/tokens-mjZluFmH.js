function e(e,t,{omega:n,zeta:r},i){let a=e.x-t;if(r>.9995){let r=e.v+n*a,o=Math.exp(-n*i);e.x=t+(a+r*i)*o,e.v=(e.v-n*r*i)*o}else{let o=n*Math.sqrt(1-r*r),s=(e.v+r*n*a)/o,c=Math.exp(-r*n*i),l=Math.cos(o*i),u=Math.sin(o*i),d=(a*l+s*u)*c;e.x=t+d,e.v=c*o*(s*l-a*u)-r*n*d}let o=Math.max(1,Math.abs(t)),s=Math.abs(e.x-t)<5e-4*o&&Math.abs(e.v)<.005*o;return s&&(e.x=t,e.v=0),!s}var t={amount:3.55,stack:3,select:.45,selectReach:1.6,selectSpread:1.2,selectLeave:.5,reach:1.65,spread:3,hold:.2,riseSpeed:60,fadeSpeed:5.5,spreadSpeed:5,cover:.9,coverUntil:.1,coverFadeSpeed:10,halo:.35},n={line:1,band:.7,depth:.58,fall:1,soft:1,gain:1.8,dim:.65,under:.08,underFull:.24,reach:.55,reachMin:24,reachMax:96,near:.25,mid:.35,far:.4,bounce:.6,tint:1,fade:600},r={...t,reach:.7,spread:.7,riseSpeed:24,coverUntil:.5},i={hold:.05,riseSpeed:90,fadeSpeed:11,spreadSpeed:10},a={...t,stack:3.5,hold:.5},o={...r,stack:a.stack,hold:a.hold},s={on:!0,strength:.3,strengthDark:.16,press:1,size:.9,sizeMin:36,sizeMax:180,rise:.24,riseBounce:.2,fade:.42},c={press:{omega:16,zeta:.6},hoverX:{omega:17,zeta:.42},hoverY:{omega:12,zeta:.34},dropletOut:{omega:5,zeta:.72},dropletIn:{omega:13,zeta:.7},budBody:{omega:9,zeta:.6},budOut:{omega:10.8,zeta:.75},budIn:{omega:31.46,zeta:1},slide:{omega:14,zeta:.75},drag:{omega:40,zeta:.999}},l={on:!0,smallUntil:72,smallReach:4,smallReachPerPx:.15,reach:3,reachPerPx:.04,reachMax:10,resistance:.55,follow:.18,followPerPx:5e-4,release:.5,releaseBounce:.42,stretch:.5,stretchPerSpeed:7e-5,stretchPerDrift:5e-5,smallStretchMax:.2,stretchMax:.12,driftIn:12,driftOut:10},u={on:!0,reach:1.2,reachMin:2,reachMax:6,light:.07,lightFade:1};function d(e){return u.on?Math.min(Math.max(u.reach*e,u.reachMin),Math.max(u.reachMin,u.reachMax)):0}var f={wait:.117,lead:.05,stagger:.02,from:.5,seed:.35,grown:.55,grownStep:.05,overshoot:.06,softness:.26},p=new WeakSet,m={stretch:{open:2.12,close:1.12},morph:{open:3.4,close:2.08},menu:{open:.4,close:.27}},h=`default`,g=new Set;function _(e){return g.add(e),()=>void g.delete(e)}var v=e=>e??h,y=`[data-glass-tempo=quick]{--glass-swap-time:.25s;--glass-swap-ease:cubic-bezier(0.23,1,0.32,1);--glass-letter-time:.25s;--glass-letter-ease:cubic-bezier(0.23,1,0.32,1)}
[data-glass-tempo=default]{--glass-swap-time:.38s;--glass-swap-ease:cubic-bezier(.2,.8,.2,1);--glass-letter-time:.4s;--glass-letter-ease:ease-out}`;function b(e,t,n=.55){return t>0?Math.sign(e)*t*(1-1/(Math.abs(e)*n/t+1)):0}var ee={weight:6,openSpeed:11,openDamping:1,closeSpeed:26,detachAt:.1,snapSpeed:5.6,neckSoftness:50,neckPull:11,kick:6,recoilSpeed:4,recoilDamping:1,triggerJolt:0,panelJolt:0,triggerSag:6,itemsAt:.85,itemsGap:.06,itemsFade:.22,smallNeckSoftness:14,smallEdgeFade:1,smallEdgeReach:.5,smallNeck:.6,smallNeckWide:1.2},x={openSpeed:30,openDamping:1,crossSpeed:16,crossDamping:.58,pinch:0,calmSpeed:12,closePace:1.7,labelOut:.02,contentFade:.75,labelBlur:0,contentBlur:5.5,zoom:1,gooey:0,softness:40,seed:1,cornersFrom:.3,weight:8,kick:8,swingSpeed:17.5,swingDamping:.6,throw:80,openDelay:.1,drop:60,dropDelay:.2,dropSpeed:9,dropDamping:1,closeDelay:0,closeSoft:1,closeSpeed:14,closeFade:.12,closeGlowReach:1,closeKick:1,frostFrom:0,frostTo:.05},te={open:.94,openBounce:.18,close:.56,closeBounce:.1,reach:.43,reachBounce:.47,size:.33,sizeBounce:0,reachAcross:.54,reachAcrossBounce:.28,sizeAcross:.58,sizeAcrossBounce:.2,round:.5,roundFrom:.55,roundUntil:.85,labelFrom:.01,labelTo:.12,labelBlur:3,contentFrom:.3,contentTo:.7,closeFade:.12,contentBlur:8,contentZoom:.22,contentZoomFrom:.45,frostFrom:0,frostTo:.3},ne=(e,t,n)=>e+(t-e)*n,S=(e,t=0,n=1)=>Math.max(t,Math.min(n,e)),re=(e,t,n)=>{let r=S((n-e)/(t-e));return r*r*(3-2*r)},C=(e,t,n)=>[ne(e[0],t[0],n),ne(e[1],t[1],n),ne(e[2],t[2],n)],ie=e=>`rgb(${Math.round(e[0]*255)} ${Math.round(e[1]*255)} ${Math.round(e[2]*255)})`,ae=e=>!!e&&e!==`transparent`&&!/rgba\(.*,\s*0\)$/.test(e)&&!/\/\s*0\)$/.test(e);function oe(e){for(let t=e;t;t=t.parentElement){let e=getComputedStyle(t).backgroundColor;if(ae(e))return e}return getComputedStyle(document.documentElement).colorScheme.includes(`dark`)?`black`:`white`}var se=[`uDrops[0]`,`uDrops[1]`,`uDrops[2]`,`uDrops[3]`],ce=`#version 300 es
in vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }
`,le=`#version 300 es
precision highp float;
uniform sampler2D uWas, uNext;
uniform vec4 uMix;
out vec4 o;
void main() {
  vec2 st = gl_FragCoord.xy / vec2(textureSize(uNext, 0)) + uMix.xy;
  o = mix(textureLod(uWas, st, 0.0), texelFetch(uNext, ivec2(gl_FragCoord.xy), 0), uMix.z);
}
`,ue=`#version 300 es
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
`;function w(){let a=document.createElement(`canvas`),o=a.getContext(`webgl2`,{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1});if(!o)return null;let c=(e,t)=>{let n=o.createShader(e);return n?(o.shaderSource(n,t),o.compileShader(n),n):null},f=o.getExtension(`KHR_parallel_shader_compile`),m=c(o.VERTEX_SHADER,ce);if(!m)return null;o.bindBuffer(o.ARRAY_BUFFER,o.createBuffer()),o.bufferData(o.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),o.STATIC_DRAW),o.enableVertexAttribArray(0),o.vertexAttribPointer(0,2,o.FLOAT,!1,0,0);let h=()=>{let e=document.createElement(`canvas`);return{canvas:e,ctx:e.getContext(`2d`)}},g=e=>{o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_S,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_WRAP_T,o.CLAMP_TO_EDGE),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MAG_FILTER,o.LINEAR),o.texParameteri(o.TEXTURE_2D,o.TEXTURE_MIN_FILTER,e?o.LINEAR_MIPMAP_LINEAR:o.LINEAR)},_=e=>{let t=o.createTexture();return o.bindTexture(o.TEXTURE_2D,t),o.texImage2D(o.TEXTURE_2D,0,o.RGBA,1,1,0,o.RGBA,o.UNSIGNED_BYTE,new Uint8Array(4)),g(e),e&&o.generateMipmap(o.TEXTURE_2D),t},v={clear:h(),face:h()},y=(e,t,n,r)=>e.tex&&e.w===t&&e.h===n?(o.bindTexture(o.TEXTURE_2D,e.tex),!1):(e.tex&&o.deleteTexture(e.tex),e.tex=o.createTexture(),o.bindTexture(o.TEXTURE_2D,e.tex),g(r),o.texStorage2D(o.TEXTURE_2D,r?Math.floor(Math.log2(Math.max(t,n)))+1:1,o.RGBA8,t,n),e.w=t,e.h=n,!0),ee=(e,t,n,r,i=n,a=v.clear)=>{let s=t.width,c=t.height;if(y(e,s,c,n)&&(r=null),r&&a.ctx){let e=Math.min(s,Math.max(a.canvas.width,r.w)),n=Math.min(c,Math.max(a.canvas.height,r.h));(a.canvas.width!==e||a.canvas.height!==n)&&(a.canvas.width=e,a.canvas.height=n),r={x:Math.min(r.x,s-e),y:Math.min(r.y,c-n),w:e,h:n};let i=a.ctx;i.globalCompositeOperation=`copy`,i.imageSmoothingEnabled=!1,i.drawImage(t,r.x,r.y,r.w,r.h,0,0,r.w,r.h),o.texSubImage2D(o.TEXTURE_2D,0,r.x,c-r.y-r.h,o.RGBA,o.UNSIGNED_BYTE,a.canvas)}else r=null,o.texSubImage2D(o.TEXTURE_2D,0,0,0,o.RGBA,o.UNSIGNED_BYTE,t);return i&&o.generateMipmap(o.TEXTURE_2D),r??null},x=h(),te=h();if(!x.ctx||!te.ctx)return null;let C=new Map,ie=0,ae=(e,t)=>{let n=h();return n.canvas.width=e,n.canvas.height=t,n},oe=(e,t,n,r,i)=>{let a=`${e}x${t}|${n}x${r}`,o=C.get(a);if(!o){if(C.size>=12){let e=``,t=1/0;for(let[n,r]of C)r.used<t&&([e,t]=[n,r.used]);let n=C.get(e);for(let e of n?[n.back,n.front]:[])e&&(e.canvas.width=e.canvas.height=0);C.delete(e)}C.set(a,o={back:ae(e,t),front:null,used:0,of:i})}return n&&!o.front&&(o.front=ae(n,r)),o.used=++ie,o},w={most:2},me=(e,t)=>{let n=e.refraction;if(!n||e.blob?.material||S(n.blurMix??1)<1)return 0;let r=Math.max(0,n.blur??0)*Math.min(1,Math.max(.05,e.tune?.frostEdge??1))*t;return r>0?S(Math.floor(Math.log2(r*.8)-.5),0,w.most):0},he=(e,t,n)=>{let r=e.refraction;return r.tab?!0:n||e.face||e.frame||(r.blur??0)>0||e.blob||(e.droplet?.r??0)>0||e.droplets?.length||(r.radial??0)>0||(r.bezel?.depth??0)>0?!1:Math.max(r.blurCenter,r.blurEdge)+Math.log2(Math.max(e.unit*t/2.27,.001))<-.01},ge=new Map,T=h();if(!T.ctx)return null;let _e=[],E=new Map,ve=.5,ye=new Set,be=.25,D=document.createElement(`canvas`),O=D.getContext(`2d`,{willReadFrequently:!0}),xe=e=>{if(!O)return null;let t=Math.max(1,Math.round(e.width*be)),n=Math.max(1,Math.round(e.height*be));return(D.width<t||D.height<n)&&(D.width=Math.max(D.width,t),D.height=Math.max(D.height,n)),O.globalCompositeOperation=`copy`,O.imageSmoothingQuality=`high`,O.drawImage(e,0,0,e.width,e.height,0,0,t,n),O.getImageData(0,0,t,n).data},Se=(e,t)=>{if(e.length!==t.length)return!0;for(let n=0;n<e.length;n++)if(Math.abs(e[n]-t[n])>2)return!0;return!1},k,Ce=()=>{if(k!==void 0)return k;k=null;let e=c(o.FRAGMENT_SHADER,le),t=o.createProgram(),n=o.createFramebuffer();return!e||!t||!n?null:(o.attachShader(t,m),o.attachShader(t,e),o.bindAttribLocation(t,0,`a`),o.linkProgram(t),k={program:t,at:null,fbo:n,sure:!1})},we=()=>{let e=Ce();if(!e||e.sure)return!!e;if(o.getProgramParameter(e.program,o.LINK_STATUS)){o.useProgram(e.program),o.uniform1i(o.getUniformLocation(e.program,`uWas`),4),o.uniform1i(o.getUniformLocation(e.program,`uNext`),5),e.at=o.getUniformLocation(e.program,`uMix`);let t={tex:null,w:0,h:0};o.activeTexture(o.TEXTURE5),y(t,1,1,!1),o.bindFramebuffer(o.FRAMEBUFFER,e.fbo),o.framebufferTexture2D(o.FRAMEBUFFER,o.COLOR_ATTACHMENT0,o.TEXTURE_2D,t.tex,0),e.sure=o.checkFramebufferStatus(o.FRAMEBUFFER)===o.FRAMEBUFFER_COMPLETE;for(let e of[o.TEXTURE4,o.TEXTURE5])o.activeTexture(e),o.bindTexture(o.TEXTURE_2D,ke.front);e.sure&&(o.viewport(0,0,1,1),o.drawArrays(o.TRIANGLES,0,3)),o.deleteTexture(t.tex),o.bindFramebuffer(o.FRAMEBUFFER,null),o.useProgram(Re?.program??null)}return e.sure||(k=null),e.sure},Te=e=>{[e.pic,e.next]=[e.next,e.pic],e.since=0},Ee=(e,t)=>{if(!we())return Te(e);let n=k;o.activeTexture(o.TEXTURE4),o.bindTexture(o.TEXTURE_2D,e.was.tex),o.activeTexture(o.TEXTURE5),o.bindTexture(o.TEXTURE_2D,e.next.tex),o.activeTexture(o.TEXTURE2),y(e.pic,e.w,e.h,!0),o.bindFramebuffer(o.FRAMEBUFFER,n.fbo),o.framebufferTexture2D(o.FRAMEBUFFER,o.COLOR_ATTACHMENT0,o.TEXTURE_2D,e.pic.tex,0),o.viewport(0,0,e.w,e.h),o.useProgram(n.program),o.uniform4f(n.at,e.dx,e.dy,t,0),o.drawArrays(o.TRIANGLES,0,3),o.bindFramebuffer(o.FRAMEBUFFER,null),o.useProgram(Re?.program??null),o.generateMipmap(o.TEXTURE_2D)},De=!1,Oe=!1,ke={back:_(!0),front:_(!1)};for(let e of[o.TEXTURE1,o.TEXTURE2,o.TEXTURE3])o.activeTexture(e),o.bindTexture(o.TEXTURE_2D,ke.front);let Ae=o.createTexture();o.activeTexture(o.TEXTURE6),o.bindTexture(o.TEXTURE_2D_ARRAY,Ae),o.texStorage3D(o.TEXTURE_2D_ARRAY,1,o.RGBA8,1,1,3),o.activeTexture(o.TEXTURE0);let je={reach:48,after:600};o.pixelStorei(o.UNPACK_FLIP_Y_WEBGL,!0),o.pixelStorei(o.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0);let Me={area:15e4,sigma:5,texel:2.5,most:3},A={tex:null,fbo:null,w:0,h:0,broken:!1},Ne=(e,t)=>{if(A.broken)return!1;if(A.tex&&A.w>=e&&A.h>=t)return!0;let n=Math.max(A.w,e),r=Math.max(A.h,t);A.tex&&o.deleteTexture(A.tex),A.tex=o.createTexture(),o.activeTexture(o.TEXTURE3),o.bindTexture(o.TEXTURE_2D,A.tex),g(!1),o.texStorage2D(o.TEXTURE_2D,1,o.RGBA8,n,r);let i=!A.fbo;return A.fbo??=o.createFramebuffer(),o.bindFramebuffer(o.FRAMEBUFFER,A.fbo),o.framebufferTexture2D(o.FRAMEBUFFER,o.COLOR_ATTACHMENT0,o.TEXTURE_2D,A.tex,0),i&&(A.broken=o.checkFramebufferStatus(o.FRAMEBUFFER)!==o.FRAMEBUFFER_COMPLETE),o.bindFramebuffer(o.FRAMEBUFFER,null),A.w=n,A.h=r,!A.broken},j={face:1,tab:2,frame:4,bend:8,pass:16,drops:32,blob:64,near:128,lit:256},Pe=[`FACE`,`TAB`,`FRAME`,`BEND`,`PASS`,`DROPS`,`BLOB`,`NEAR`,`LIT`],Fe=j.face|j.tab|j.frame,Ie=e=>f?e|(e&Fe?j.face:j.lit)|(e&j.frame?j.lit:0)|(e&j.bend?j.pass:0):e&Fe?511:511&~Fe,Le=j.drops|j.blob|j.near,M=new Map,N=new Map,Re=null,P=e=>{let t=0;for(;e;e&=e-1)t++;return t},ze=e=>{let t=M.get(e);if(t)return t;let n=c(o.FRAGMENT_SHADER,ue.replace(`
`,`\n${Pe.map((t,n)=>e&1<<n?`#define ${t}\n`:``).join(``)}`)),r=o.createProgram();if(!n||!r)return;o.attachShader(r,m),o.attachShader(r,n),o.bindAttribLocation(r,0,`a`),o.linkProgram(r);let i={parts:e,started:r,shader:n};return M.set(e,i),i},Be=e=>!f||!!o.getProgramParameter(e,f.COMPLETION_STATUS_KHR),Ve=e=>e.ready!==void 0||Be(e.started),He=e=>{if(e.ready!==void 0)return e.ready;if(!o.getProgramParameter(e.started,o.LINK_STATUS))return o.isContextLost()||console.warn(`[liquid-glass] shader failed to compile`,[m,e.shader].map(e=>o.getShaderInfoLog(e)).join(` `)),e.ready=null;N.clear();let t=e.started;return o.useProgram(t),o.uniform1i(o.getUniformLocation(t,`uBack`),0),o.uniform1i(o.getUniformLocation(t,`uFront`),1),o.uniform1i(o.getUniformLocation(t,`uAround`),2),o.uniform1i(o.getUniformLocation(t,`uFrostPic`),3),o.uniform1i(o.getUniformLocation(t,`uKeptPic`),6),Re=e.ready={program:t,at:new Map,held:new Map,frostPassAt:o.getUniformLocation(t,`uFrostPass`),frostPassHeld:0,keptAt:o.getUniformLocation(t,`uKept`),reads:!1,origin:o.getUniformLocation(t,`uAt`),warm:!1}},Ue=(e,t)=>{let n,r=1/0;for(let i of M.values()){if((i.parts&e)!==e||(i.parts^e)&j.face||!t(i))continue;let a=16*P(i.parts&~e&Le)+P(i.parts&~e);a<r&&([n,r]=[i,a])}return n},We=e=>(e.sync&&o.getSyncParameter(e.sync,o.SYNC_STATUS)===o.SIGNALED&&(o.deleteSync(e.sync),e.sync=null,N.clear()),e.ready===null||!!e.ready?.warm&&!e.sync),Ge=e=>{let t=N.get(e);if(t)return t;let n=Ue(e,e=>!!e.ready&&We(e))??Ue(e,e=>!!e.ready);for(;!n?.ready&&(n=Ue(e,e=>e.ready===void 0&&Be(e.started))??Ue(e,e=>e.ready===void 0)??(M.has(e)?void 0:ze(e)),n);)He(n);let r=n?.ready??(e&Fe?Ge(Ie(e&~Fe)):null);return r&&(N.set(e,r),f&&mt(e)),r},Ke=e=>{Re!==e&&(Re=e,o.useProgram(e.program))},qe=(e,t)=>{let n=e.refraction,r=n&&!e.blob?.material?Math.max(0,n.blur??0)*Math.min(1,Math.max(.05,e.tune?.frostEdge??1))*t:0,i=r>=Me.sigma&&4*e.hx*e.hy*t*t>=Me.area?Math.min(Me.most,Math.floor(r/Me.texel)):0;return i>=2?i:0},Je=(e,t,n)=>{let r=e.refraction,i=0;e.face&&(i|=j.face),r?.tab&&(i|=j.tab),e.frame&&(i|=j.frame);let a=e.face?.bezel??0,o=a>0&&(e.face?.share??1)>=1;return!(o&&e.face?.kitLight===void 0)&&!(a>0&&(r?.tab?.lift??0)>0)&&(i|=j.lit),!o&&((r?.radial??0)>0||(r?.bezel?.depth??0)>0)&&(i|=j.bend),n&&(i|=j.pass),((e.droplet?.r??0)>0||e.droplets?.length)&&(i|=j.drops),e.blob&&(i|=j.blob),t&&(i|=j.near),Ie(i)},Ye=[511,511&~Fe],F=new Set,Xe=!1,I=[],L={wait:100,calm:1e3,most:4e3,last:2e3,tries:30,load:3e3},R=0,Ze=!1,Qe=e=>!!Ue(e,t=>t.ready!==null&&!(t.parts&~e&Le)),z=e=>{let t=He(e);if(t){Ke(t);for(let e of[o.TEXTURE2,o.TEXTURE1,o.TEXTURE0])o.activeTexture(e),o.bindTexture(o.TEXTURE_2D,ke.front);o.viewport(0,0,1,1),o.drawArrays(o.TRIANGLES,0,3),e.sync=o.fenceSync(o.SYNC_GPU_COMMANDS_COMPLETE,0),o.flush(),t.warm=!0,N.clear()}},$e=0,et=0,tt=e=>{let{pointerType:t,buttons:n}=e;e.type===`pointermove`&&t===`mouse`&&!n?et=performance.now():$e=performance.now()},B=[`pointermove`,`pointerdown`,`touchmove`,`wheel`,`scroll`,`keydown`],nt=e=>{for(let t of B)e?window.addEventListener(t,tt,{passive:!0,capture:!0}):window.removeEventListener(t,tt,{capture:!0})},V=e=>Ye.includes(e.parts),rt=0,it=()=>{let e=[...M.values()].filter(e=>e.sync||e.ready!==null&&!e.ready?.warm&&(rt<L.tries||!V(e)));return e.find(e=>e.sync)??e.find(e=>!V(e)&&Ve(e))??e.find(e=>!V(e))??e[0]},at=()=>f?Ye.filter(e=>!M.has(e)):[],ot=()=>[...H.keys()].some(e=>e.visible),st=!1,ct=()=>!!document.getAnimations?.().some(e=>e.playState===`running`&&e.playbackRate!==0),lt,ut=0,dt=0,ft=!1,pt=()=>{if(tn||ot())return;if(R){if(!Ze||!I.length)return;clearTimeout(R)}R=0;let e=it();if(e!==lt&&([lt,ut]=[e,performance.now()]),ft!==!!e&&nt(ft=!!e),!e&&!I.length&&!at().length)return;let t=()=>{if(R=0,tn)return nt(!1);if(ot())return;if(document.hidden)return document.addEventListener(`visibilitychange`,pt,{once:!0});k&&!k.sure&&Be(k.program)&&we();let e=at();if(I.length){for(let e of I.splice(0))Qe(e)||ze(e);o.flush()}else if(e.length&&[...M.values()].every(Ve))e.forEach(ze),o.flush();else{let e=performance.now(),t=it();if(t?.sync)We(t);else if(t&&Ve(t)){dt||=e;let n=e-(V(t)?Math.max($e,et):$e)>L.calm;n&&e-ut>L.calm&&!ur&&!ct()?z(t):V(t)?rt+=+!!n:(n&&e-ut>L.most||!St()&&e-dt<L.load&&!ur&&e-$e>L.wait)&&z(t)}}pt()};Ze=!I.length&&!!e&&V(e)&&!e.sync&&Ve(e);let n=L.calm+Math.max($e,et,ut)-performance.now();R=window.setTimeout(()=>{Ze=!1,typeof requestIdleCallback==`function`?requestIdleCallback(t,{timeout:1e3}):t()},Ze?n>0?n+L.wait:L.last:L.wait)},mt=e=>{!I.includes(e)&&!Qe(e)&&I.push(e),pt()},ht=e=>Ie(e.reduce((e,t)=>e|j[t],0)),gt=(e=[`face`,`tab`,`lit`],t=!1)=>{let r=ht(e);if(t)return mt(r);F.add(r),!Xe&&(Xe=!0,queueMicrotask(()=>{Xe=!1;let e=[...F];if(F.clear(),!tn){for(let t of[j.face,0]){let n=e.filter(e=>(e&j.face)===t),r=n.reduce((e,t)=>e|t,0);n.length&&!Ue(r,e=>e.ready!==null)&&ze(r)}n.fade>0&&Ce(),o.flush(),f&&e.forEach(mt),pt()}}))},_t={most:2e4,after:5e3},H=new Map,vt=new Map,yt=!1,bt=!1,xt=e=>{e.type===`pointerdown`&&(yt=!0);let t=e.target;if(t instanceof Node&&[...H.keys()].some(e=>Z(e)?.contains(t))&&(bt=!0,Q()),yt&&!H.size)for(let e of[`pointerdown`,`keydown`])window.removeEventListener(e,xt,{capture:!0})};for(let e of[`pointerdown`,`keydown`])window.addEventListener(e,xt,{passive:!0,capture:!0});let St=()=>yt||navigator.userActivation?.hasBeenActive!==!1,Ct=e=>{if(!f||St()||e.parts?.includes(`frame`))return!1;let t=performance.getEntriesByType(`navigation`)[0];return!t?.loadEventEnd||performance.now()-t.loadEventEnd<_t.after},wt=e=>Ue(e,e=>!!e.ready&&We(e))??Ue(e,e=>e.ready!==null),Tt=e=>H.get(e)?.need??ht(e.parts),Et=e=>{let t=wt(e);return!!t&&!We(t)},Dt=()=>[...H.keys()].some(e=>e.visible&&Et(Tt(e))),Ot=(e,t)=>{let n=H.get(e);return!n||!e.visible?!1:(n.since||=t||1,!bt&&(Et(Tt(e))||Dt())&&t-n.since<_t.most?!0:(H.delete(e),vt.set(e,n),ot()||pt(),!1))},kt=(e,t)=>{let n=vt.get(e);return!n||(vt.delete(e),bt||performance.now()-n.since>=_t.most)||(!wt(t)&&ze(t)&&o.flush(),!Et(t)&&!Dt())?!1:(n.need=t,H.set(e,n),e.dirty=!0,Q(),!0)},At=({at:e,program:t},n)=>(e.has(n)||e.set(n,o.getUniformLocation(t,n)),e.get(n)??null),U=[],jt=[],Mt=[],W=(e,t,n,r,i)=>{jt.push(e),Mt.push(n===void 0?1:r===void 0?2:i===void 0?3:4),U.push(t,n??0,r??0,i??0)},Nt=e=>{let{held:t}=e;for(let n=0;n<jt.length;n++){let r=n*4,i=U[r],a=U[r+1],s=U[r+2],c=U[r+3],l=t.get(jt[n]);if(l&&l[0]===i&&l[1]===a&&l[2]===s&&l[3]===c)continue;l?[l[0],l[1],l[2],l[3]]=[i,a,s,c]:t.set(jt[n],l=[i,a,s,c]);let u=At(e,jt[n]);u&&(Mt[n]===1?o.uniform1f(u,i):Mt[n]===2?o.uniform2f(u,i,a):Mt[n]===3?o.uniform3f(u,i,a,s):o.uniform4f(u,i,a,s,c))}},Pt=new WeakMap,G=new Set,K={step:256,most:2e6,side:2048,patience:12,rest:1e3,fit:64,spare:1/3},Ft=[],q={x:0,y:0,row:0},It=[],Lt=0,Rt=0,zt=null,Bt=!1,Vt=!1,Ht=e=>void(e.canvas.shows={}),Ut=()=>{for(let{v:e,x:t,y:n,w:r,h:i,only:o}of Ft){delete e.canvas.settle,Ht(e),e.ctx.clearRect(0,0,r,i);for(let r of o)e.ctx.drawImage(a,t+r.x,a.height-n-i+r.y,r.w,r.h,r.x,r.y,r.w,r.h)}Ft.length=0,q.x=q.y=q.row=0},Wt=(e,t)=>{Bt||=e>a.width||t>a.height,a.width!==e&&(a.width=e),a.height!==t&&(a.height=t)},Gt=(e,t=K.step)=>Math.ceil(e/t)*t,Kt=(e,t)=>Wt(Math.max(a.width,Gt(e)),Math.max(a.height,Gt(t))),qt=(e,t=1,n=a.width,r=K.step)=>{let i=0,o=n;for(let n=0;n<e.length;n+=2)i+=e[n]*e[n+1]*t,o=Math.max(o,e[n]);o=Gt(Math.max(o,Math.min(K.side,Math.sqrt(i))),r);let s=0,c=0,l=0;for(let n=0;n<e.length*t;n+=2){let t=n%e.length;s+e[t]>o&&(c+=l,s=l=0),s+=e[t],l=Math.max(l,e[t+1])}return{w:o,h:Math.min(c+l,K.side,Math.floor(K.most/o/r)*r)}},Jt=()=>{let e=[...G].filter(e=>e.visible&&Pt.get(e)?.clear===!1).map(({canvas:e})=>({w:e.width,h:e.height,b:e.getBoundingClientRect()})),t=[],n=0;for(;e.length;){let r=e.splice(-1),i=0;for(let{w:t,h:n,b:a}of r){i+=t*n;for(let t=e.length;t--;){let n=e[t].b;n.left<a.right&&n.right>a.left&&n.top<a.bottom&&n.bottom>a.top&&r.push(...e.splice(t,1))}}i<=n||(n=i,t=r.flatMap(({w:e,h:t})=>[e+e%2,t+t%2]))}return t},Yt=(e,t)=>{let n=e+e%2,r=t+t%2;if(It.push(n,r),q.x+n>a.width&&(q.y+=q.row,q.x=q.row=0),n>a.width||q.y+r>a.height){if(Ft.length&&(Ut(),++Lt>1&&!De)){let{w:e,h:t}=qt(It,2);Kt(e,t)}q.x=q.y=q.row=0,Kt(n,r)}Ft.length||o.invalidateFramebuffer(o.FRAMEBUFFER,[o.COLOR]);let i={x:q.x,y:q.y};return q.x+=n,q.row=Math.max(q.row,r),i},Xt=e=>{Ut(),Lt&&e&&(zt=qt(It)),Bt&&!e&&(Vt=!0),Bt=!1,Rt=Lt?Rt+1:0,zt&&Rt>=K.patience&&(Kt(zt.w,zt.h),zt=null),Lt=It.length=0},Zt=0,Qt=()=>{if(Zt=0,tn||ur)return;let e=2,t=2,n=new Set;for(let{canvas:r}of G)e=Math.max(e,r.width),t=Math.max(t,r.height),n.add(`${r.width}x${r.height}`);if(Vt&&G.size){let n=qt(Jt(),1,e,K.fit),r=Gt(Math.max(t,n.h),K.fit);(!(n.w<=a.width&&r<=a.height)||n.w*r<a.width*a.height*(1-K.spare))&&Wt(n.w,r)}else zt&&Kt(zt.w,zt.h);zt=null,Vt=Bt=!1,(!G.size||a.width*a.height>K.most&&Gt(e)*Gt(t)<=K.most)&&Wt(Gt(e),Gt(t));for(let[e,t]of C)if(!n.has(t.of)){for(let e of[t.back,t.front])e&&(e.canvas.width=e.canvas.height=0);C.delete(e)}for(let[e,t]of ge)Pt.get(e)?.clear&&(o.deleteTexture(t.back.tex),o.deleteTexture(t.front.tex),ge.delete(e));for(let e of Jn.keys())$n(e);for(let e of E.values())if(!e.since)for(let t of[e.was,e.next])o.deleteTexture(t.tex),t.tex=null,t.w=t.h=0;if(!G.size){for(let e of[v.clear,v.face,T])e.canvas.width=e.canvas.height=1;D.width=D.height=1,A.tex&&o.deleteTexture(A.tex),o.activeTexture(o.TEXTURE3),o.bindTexture(o.TEXTURE_2D,ke.front),A.tex=null,A.w=A.h=0}},$t=()=>{Zt||=window.setTimeout(Qt,K.rest)},en=window.matchMedia(`(prefers-reduced-motion: reduce)`),tn=!1,nn=document.createElement(`canvas`);nn.width=nn.height=1;let rn=nn.getContext(`2d`,{willReadFrequently:!0}),an=/^(?:#[0-9a-f]{3,8}|(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\([^()]*\)|black|white|transparent)$/i,on=new Map,sn=e=>{if(!rn)return[1,1,1,1];let t=an.test(e)&&!/currentcolor/i.test(e),n=t?on.get(e):void 0;if(n)return[n[0],n[1],n[2],n[3]];let r=document.createElement(`span`);r.style.color=e,document.body.appendChild(r);let i=getComputedStyle(r).color;r.remove(),rn.clearRect(0,0,1,1),rn.fillStyle=i,rn.fillRect(0,0,1,1);let[a,o,s,c]=rn.getImageData(0,0,1,1).data;return t&&(on.size>400&&on.clear(),on.set(e,[a/255,o/255,s/255,c/255])),[a/255,o/255,s/255,c/255]},J={x:0,y:0,active:!1,moved:!1,slid:!1,mix:0},Y={x:0,y:0,over:null,id:-1},X=new Map,cn=!1,Z=e=>e.canvas.parentElement,ln=e=>!!e.blob&&Math.abs(Y.x-(e.sx-e.bodyX+e.blob.x))<=e.blob.hx&&Math.abs(Y.y-(e.sy+e.blob.y))<=e.blob.hy,un=(e,t)=>{if((Math.abs(Y.x-t.sx)>t.hx||Math.abs(Y.y-t.sy)>t.hy)&&!ln(t))return!1;if(t.free)return!0;let n=Z(e);return!!n&&Y.over instanceof Node&&n.contains(Y.over)&&!n.matches(`:disabled, [data-disabled], [aria-disabled="true"]`)},dn=e=>{let t=Z(e);for(let[n,r]of X){let i=Z(n);if(n!==e&&!r.free&&n.visible&&t&&i&&i!==t&&t.contains(i)&&un(n,r))return!1}return!0},fn=e=>{let t=X.get(e);return!t||e.follows||t.free||t.lent||t.press||t.key||J.mix>0||E.get(e)?.due?!1:!(Y.over instanceof Node&&Z(e)?.contains(Y.over))},pn=(t,n,r)=>{let i=X.get(t);if(!i)return!1;let a=i.press||i.key,o=s.on&&a?s.press:0;if(r){let e=i.glow.x!==o;return i.glow.x=o,i.glow.v=0,e}return e(i.glow,o,a?{omega:2*Math.PI/Math.max(s.rise,.01),zeta:S(1-s.riseBounce,.05,1)}:{omega:2*Math.PI/Math.max(s.fade,.01),zeta:1},n)},mn=`:is([role=option],[role=menuitem],[data-glass-item],[data-glass-pick])`,hn=new Map,gn=(e,n=!1)=>{if(n)return{...gn(e),...i};if(e<=0)return t;if(e>=1)return r;let a={...t};for(let n of Object.keys(a))a[n]=ne(t[n],r[n],e);return a},_n=(e,t,n,r,i,a=!1,o=!1)=>{let s=Z(e);if(!s)return null;let c=hn.get(e);c||hn.set(e,c={glow:{x:0,v:0},spread:{x:0,v:0},x:0,y:0,hold:0,level:0,small:0,height:0,by:-1,key:!1,choice:!1,halo:!1,brief:!1});let l=s.getBoundingClientRect();c.glow.x<.08&&(c.spread.x=c.spread.v=0),c.x=t===void 0?0:S(t-(l.left+l.width/2),-l.width/2,l.width/2),c.y=n===void 0?0:S(n-(l.top+l.height/2),-l.height/2,l.height/2),c.choice=!!r,c.halo=a,c.brief=o,c.height=(r??i??s).offsetHeight,c.small=r?0:1-re(2,2.4,(i??s).offsetWidth/Math.max(c.height,1));let u=gn(c.small,c.brief),d=e.button===!0?1:e.flash??1;return c.level=Math.min(Math.max(c.glow.x,0)+(r?u.select:d),u.stack*d),c.hold=u.hold,Q(),c},vn=(t,n,r)=>{let i=hn.get(t);if(!i)return!1;if(r){let e=i.glow.x!==0;return i.glow.x=i.glow.v=i.spread.x=i.spread.v=i.hold=0,e}let a=i.by!==-1||i.key||i.hold>0,o=i.hold>0;i.hold=Math.max(0,i.hold-n);let s=gn(i.small,i.brief),c=e(i.glow,a?i.level:0,{omega:a?s.riseSpeed:s.fadeSpeed,zeta:1},n),l=e(i.spread,a||i.glow.x>.004?1:0,{omega:s.spreadSpeed,zeta:1},n);return o||c||l&&i.glow.x>.004},yn=e=>{let t=hn.get(e);if(!t||t.glow.x<=.004)return;let n=gn(t.small,t.brief),r=Math.max(.5,e.grow??1),i=S(t.spread.x),a=t.choice?n.selectReach+n.selectSpread*i:n.reach+n.spread*i;return{x:t.x/r,y:t.y/r,r:t.height*a,amount:Math.max(0,t.glow.x)*n.amount,blob:1,halo:t.halo?{around:`body`,amount:n.halo}:void 0}},bn=new Map,xn=e=>{let t=bn.get(e);return t||bn.set(e,t={x:{x:0,v:0},y:{x:0,v:0},by:null,driftX:0,driftY:0,own:null,moved:``,scaled:``}),t},Sn=(e,t)=>{let n=e.getBoundingClientRect();return{x:n.left+n.width/2-t.x.x,y:n.top+n.height/2-t.y.x}},Cn=(e,t)=>{t.by=null,e.held=!1},wn=(t,n,r)=>{let i=bn.get(t);if(!i&&t.grow===void 0)return!1;let a=Z(t);if(!a)return!1;let o=i??xn(t);o.by&&(t.pull!==!0||!l.on)&&Cn(t,o);let s=1,c=1,u=!1;if(r)o.x.x=o.x.v=o.y.x=o.y.v=o.driftX=o.driftY=0;else if(o.by||o.x.x!==0||o.y.x!==0||o.x.v!==0||o.y.v!==0||o.driftX!==0||o.driftY!==0){let t=Math.max(a.offsetWidth,1),r=Math.max(a.offsetHeight,1),i=Math.max(t,r),d=i<=l.smallUntil,f=0,p=0,m=o.by;if(m){let e=Sn(a,o),s=d?m.nowX-m.x-(e.x-m.cx):m.nowX-S(m.nowX,e.x-t/2,e.x+t/2),c=d?m.nowY-m.y-(e.y-m.cy):m.nowY-S(m.nowY,e.y-r/2,e.y+r/2),u=d?l.smallReach+l.smallReachPerPx*i:Math.min(l.reachMax,l.reach+l.reachPerPx*i);f=b(s,u,l.resistance),p=b(c,u,l.resistance),n>0&&(o.driftX+=((e.x-m.lastX)/n-o.driftX)*Math.min(1,n*l.driftIn),o.driftY+=((e.y-m.lastY)/n-o.driftY)*Math.min(1,n*l.driftIn)),m.lastX=e.x,m.lastY=e.y}else o.driftX=Math.abs(o.driftX)<1?0:o.driftX*Math.exp(-n*l.driftOut),o.driftY=Math.abs(o.driftY)<1?0:o.driftY*Math.exp(-n*l.driftOut);let h=m?{omega:2*Math.PI/(l.follow+l.followPerPx*m.size),zeta:1}:{omega:2*Math.PI/l.release,zeta:1-l.releaseBounce},g=e(o.x,f,h,n),_=e(o.y,p,h,n),v=d?l.smallStretchMax:l.stretchMax,y=(e,t,n)=>Math.min(v,l.stretch*Math.abs(e.x)/t+l.stretchPerSpeed*Math.abs(e.v)+l.stretchPerDrift*Math.abs(n)),ee=y(o.x,t,o.driftX),x=y(o.y,r,o.driftY);s=(1+ee)/Math.sqrt(1+x),c=(1+x)/Math.sqrt(1+ee),u=!!m||g||_||o.driftX!==0||o.driftY!==0}let d=Math.abs(o.x.x)>.01||Math.abs(o.y.x)>.01,f=`${o.x.x.toFixed(3)}px`,p=`${o.y.x.toFixed(3)}px`,m=d?o.own?`calc(${o.own[0]} + ${f}) calc(${o.own[1]??`0px`} + ${p})`:`${f} ${p}`:``,h=t.grow??1,g=Math.abs(s-1)<1e-4&&Math.abs(c-1)<1e-4,_=g?h===1?``:h.toFixed(4):`${(h*s).toFixed(5)} ${(h*c).toFixed(5)}`;(m!==o.moved||_!==o.scaled)&&(u=!0),m!==o.moved&&(a.style.translate=o.moved=m),_!==o.scaled&&(a.style.scale=o.scaled=_);let v=t.pulled??={x:0,y:0,sx:1,sy:1};return v.x=d?o.x.x:0,v.y=d?o.y.x:0,v.sx=g?1:s,v.sy=g?1:c,u},Tn=e=>{let t=J.x-e.screenX,n=J.y-e.screenY,r=Math.hypot(t,n),i=e.cursorLight||e.face?.follow?J.mix:0;return{aim:i>0&&r>.5?Math.round(360/Math.PI*Math.atan2(n,t))*Math.PI/360:-Math.PI/2,mix:i}},En=(e,t)=>{let n=s.on&&t.pointerLight!==!1?S(e.glow.x):0;if(n<=0)return null;let r=.2126*t.surface[0]+.7152*t.surface[1]+.0722*t.surface[2],i=e.onBlob&&e.blob?Math.max(e.blob.hx,e.blob.hy):Math.max(t.hx,t.hy),a=S(s.size*2*i,s.sizeMin,Math.max(s.sizeMin,s.sizeMax));return[e.x,e.y,a,n*S(ne(s.strengthDark,s.strength,re(.25,.6,r)))]},Dn=Array.from({length:4},(e,t)=>[`uNear`,`uNearShape`,`uNearTint`,`uNearLine`,`uNearLook`,`uNearShade`,`uNearMirror`,`uNearGlow`,`uNearLight`].map(e=>`${e}[${t}]`)),On=Array.from({length:4},(e,t)=>`uNearPair[${t}]`),kn=Dn[0].length*4+2,An=e=>e.refraction?e.strength*Math.max(0,e.tune?.mirror??1)*S((1-(e.face?.kitLight??e.refraction.frost))/.4):0,jn=e=>{let t=e.reflection?S(e.reflection.height*n.reach,n.reachMin,Math.max(n.reachMin,n.reachMax)):0;return{deep:Math.max(.01,n.depth)*Math.max(1,Math.min(e.hx,e.hy,t||1/0)),reach:An(e)>0&&e.reflection?t:0,soft:Math.max(0,n.soft)*t}},Mn=new Set,Nn=new Map,Pn=new Set,Fn=!1,In=(e,t)=>{let n=Z(e);if(!n||!t||t.width<2||t.height<2)return null;let r=t.scale&&t.scale>0?t.scale:1,i=Math.max(0,Math.min(t.radius,t.hx-.5,t.hy-.5)),a=t.refraction?(t.band??0)*t.unit:0;return{v:e,m:t,host:n,g:r,sx:t.screenX,sy:t.screenY,x:t.screenX+t.bodyX*r,y:t.screenY,hx:Math.max(t.hx,.5*t.unit)*r,hy:Math.max(t.hy,.5*t.unit)*r,r:i*r,fr:Math.min(Math.max(i,a),Math.max(0,Math.min(t.hx,t.hy)-.5))*r,rest:120*t.unit*r,du:t.unit*r}},Ln=e=>e.dialog===void 0?e.dialog=e.host.closest(`dialog, [role="dialog"], [role="alertdialog"]`):e.dialog,Rn=e=>Number.parseInt(getComputedStyle(e).zIndex)||0,zn=(e,t,n,r,i)=>{let a=1/e.du,o=t.m,s=o.refraction,c=o.border?Math.max(0,o.borderWidth??1):0,l=o.border??o.color;i.push((t.x-e.sx)*a,(t.y-e.sy)*a,t.hx*a,t.hy*a),i.push(t.r*a,t.fr*a,Math.max(n*a,.001),Math.max(o.bevel,2)*t.du*a),i.push(o.color[0],o.color[1],o.color[2],s?S(s.frost):0),i.push(l[0],l[1],l[2],c>0?S(o.borderAlpha??1):0),i.push((s?.refract??0)*t.du*a,+!!s,c*t.g*a,Tn(o).aim),i.push(o.shadow*o.strength,o.shadowSoftness*t.du*a,o.shadowOffset*t.du*a,t.du*a);let u=jn(o),d=An(e.m);i.push(u.deep*t.g*a,u.reach*t.g*a,u.soft*t.g*a,d>0?An(o)/d:0);let f=o.glow??yn(t.v);f?i.push((t.sx+f.x*t.g-e.sx)*a,(t.sy+f.y*t.g-e.sy)*a,f.r*t.g*a,Math.max(0,f.amount)):i.push(0,0,1,0);let p=X.get(t.v),m=p?En(p,o):null;m?i.push((t.sx+m[0]*t.g-e.sx)*a,(t.sy+m[1]*t.g-e.sy)*a,m[2]*t.g*a,m[3]):i.push(0,0,1,0);let[h,g]=[Rn(e.host),Rn(t.host)];i.push((h===g?e.host.compareDocumentPosition(t.host)&Node.DOCUMENT_POSITION_FOLLOWING:g>h)?1:0,r)},Bn=e=>{let t=[],n=new Set;for(let r of G){if(r.button!==!0||!r.visible)continue;n.add(r);let i=e.get(r);i===void 0&&e.set(r,i=r.lens(!1));let a=In(r,i);a&&t.push(a)}Pn=n;let r=new Set,i=new Set,a=new Set;for(let e of t){let n=[];for(let r of t){if(r===e)continue;let t=d(Math.min(e.rest,r.rest));if(t<=0)continue;let i=Math.max(Math.abs(r.x-e.x)-e.hx-r.hx,Math.abs(r.y-e.y)-e.hy-r.hy);if(i>=Math.max(t,28)||Ln(e)!==Ln(r)||e.host.contains(r.host)||r.host.contains(e.host))continue;if(i<28){let t=Je(e.m,!0,!1);Mn.has(t)||(Mn.add(t),mt(t))}let a=t*(1-re(.5,1,i/t));a>.05&&n.push({b:r,gap:i,k:a,join:(1-re(t/4,t/2,i))*S(u.light)})}n.sort((e,t)=>e.gap-t.gap);let s=n.length?H.get(e.v):void 0;s&&(s.need=Je(e.m,!0,qe(e.m,Math.min(window.devicePixelRatio||1,2))>0),!wt(s.need)&&ze(s.need)&&o.flush());let c=[],l=[];for(let{b:t,k:r,join:i}of n.slice(0,4))zn(e,t,r,i,c),l.push(t.host);let f=Nn.get(e.v);((f?.length??0)!==c.length||c.some((e,t)=>e!==f[t]))&&r.add(e.v),c.length?(Nn.set(e.v,c),a.add(e.v)):Nn.delete(e.v);let p=e.v.near??[];(p.length!==l.length||l.some(e=>!p.includes(e)))&&(e.v.near=l.length?l:void 0,i.add(e.v))}for(let e of[...Nn.keys()])a.has(e)||(Nn.delete(e),r.add(e));return{changed:r,regrouped:i}},Vn={grain:32,most:.85},Hn=(e,t,n,r,i,a)=>{let o=t.refraction;if(!o?.part||a||o.tab||(o.blur??0)>0||(o.radial??0)>0||o.bezel&&o.bezel.depth>0||o.magnify<=-1||t.blob||t.droplet&&t.droplet.r>0||t.droplets?.length||e.button===!0&&u.on&&Nn.get(e)?.length)return null;let s=t.unit,c=o.magnify>=0?1:1/(1+o.magnify),l=Math.max(t.hx,s/2)+2,d=Math.max(t.hy,s/2)+2,f=Math.abs(o.refract)*(1+.35*Math.abs(o.dispersion))*s,p=Math.log2(Math.max(s*n/2.27,.001)),m=Math.max(o.blurCenter,o.blurEdge)+p;if(t.face){let e=Math.max(0,t.face.frost??0);f=Math.max(f,Math.max(16,Math.min(l,d)/2)+2.5*e),m=Math.max(m,Math.log2(Math.max(e*.8*n,1))-.5,Math.max(p,0)+1.4)}let h=2**(Math.ceil(Math.max(m,0))+2)+4,g=(e,t,r)=>{let i=Math.max(0,Math.floor(S(e*n,0,r)-h)),a=Math.min(r,Math.ceil(S(t*n,0,r)+h)),o=Math.min(r,Math.ceil((a-i)/Vn.grain)*Vn.grain);return[Math.max(0,Math.min(i,r-o)),o]},[_,v]=g(t.cx+Math.min(0,c*(t.bodyX-l))-f,t.cx+Math.max(0,c*(t.bodyX+l))+f,r),[y,b]=g(t.cy-c*d-f,t.cy+c*d+f,i);return v*b<Vn.most*r*i?{x:_,y,w:v,h:b}:null},Un=(e,t)=>!e||!!t&&e.x<=t.x&&e.y<=t.y&&e.x+e.w>=t.x+t.w&&e.y+e.h>=t.y+t.h,Wn={pad:3,most:.85},Gn=(e,t,n,r,i,a)=>{if(i||a||e.blob||e.droplet&&e.droplet.r>0||e.droplets?.length)return null;let o=e.unit,s=Math.max(e.hx/o,.5),c=Math.max(e.hy/o,.5),l=s,u=c,d=c;if(e.face){let t=(2.6*e.face.shadow.sigma+e.face.shadow.y+3)/o;l=s+t,u=c+t,d=c+t}if((!e.face||(e.face.share??1)<1)&&e.shadow*e.strength>0){let t=e.shadowSoftness,n=e.shadowOffset;if(!(t>0)||!Number.isFinite(n))return null;l=Math.max(l,s+1.5*t),u=Math.max(u,c+Math.max(0,t-n,1.5*t-1.6*n)),d=Math.max(d,c+Math.max(0,t+n,1.5*t+1.6*n))}let f=o*t,p=(e.cx+e.bodyX)/o,m=e.cy/o,h=Math.max(0,Math.floor((p-l)*f)-Wn.pad),g=Math.min(n,Math.ceil((p+l)*f)+Wn.pad),_=Math.max(0,Math.floor((m-u)*f)-Wn.pad),v=Math.min(r,Math.ceil((m+d)*f)+Wn.pad);return g>h&&v>_&&(g-h)*(v-_)<Wn.most*n*r?{x:h,y:_,w:g-h,h:v-_}:null},Kn=(e,t,n)=>{let r=(e,t,r)=>S(Math.round(e*n),t,t+r);return e.map(e=>{let n=r(e.x,t.x,t.w),i=r(e.y,t.y,t.h);return{x:n,y:i,w:r(e.x+e.w,t.x,t.w)-n,h:r(e.y+e.h,t.y,t.h)-i}}).filter(e=>e.w>0&&e.h>0)},qn={after:3,most:25e5},Jn=new Map,Yn=o.createFramebuffer(),Xn=new Set([`uFaceAim`,`uLightDir`,`uLightMix`,`uGlow`,`uGlowHalo`,`uGlowBlob`,`uLight`,`uAroundBox`,`uAroundScale`,`uReach`,...Dn.flatMap(e=>e.filter(e=>/Glow|Light/.test(e)))]),Zn=new Set([...Dn.flatMap(e=>e.filter(e=>/Look/.test(e)))]),Qn=e=>{if(e.length!==U.length)return!1;for(let t=0;t<jt.length;t++){let n=t*4;if(!(e[n]===U[n]&&e[n+1]===U[n+1]&&e[n+2]===U[n+2]&&(e[n+3]===U[n+3]||Zn.has(jt[t])))&&!Xn.has(jt[t]))return!1}return!0},$n=e=>{let t=Jn.get(e);t&&(o.bindFramebuffer(o.FRAMEBUFFER,Yn),o.framebufferTextureLayer(o.FRAMEBUFFER,o.COLOR_ATTACHMENT0,null,0,0),o.bindFramebuffer(o.FRAMEBUFFER,null),o.activeTexture(o.TEXTURE6),o.bindTexture(o.TEXTURE_2D_ARRAY,Ae),o.deleteTexture(t.tex),Jn.delete(e))},er=(e,t,n,r,i,a)=>{let s=a>0||!!t.blob||(t.droplet?.r??0)>0||!!t.droplets?.length,c=Math.max(t.hx,t.unit/2),l=Math.max(t.hy,t.unit/2),u=e=>Math.max(0,2*Math.floor(e/2)-2),d=s?0:u((t.cx+t.bodyX-c)*n),f=s?0:u(i-(t.cy+l)*n),p=(s?r:Math.min(r,Math.ceil((t.cx+t.bodyX+c)*n)+2))-d,m=(s?i:Math.min(i,Math.ceil(i-(t.cy-l)*n)+2))-f;if(!(p>0&&m>0))return;let h=Jn.get(e);if(h&&(h.w!==p||h.h!==m))$n(e);else if(h)return h.x=d,h.y=f,h;let g=p*m;for(let e of Jn.values())g+=e.w*e.h;if(!(g>qn.most))return h={tex:o.createTexture(),x:d,y:f,w:p,h:m,colours:0},o.activeTexture(o.TEXTURE6),o.bindTexture(o.TEXTURE_2D_ARRAY,h.tex),o.texParameteri(o.TEXTURE_2D_ARRAY,o.TEXTURE_MIN_FILTER,o.NEAREST),o.texParameteri(o.TEXTURE_2D_ARRAY,o.TEXTURE_MAG_FILTER,o.NEAREST),o.texStorage3D(o.TEXTURE_2D_ARRAY,1,o.RGBA8,p,m,3),Jn.set(e,h),h},tr=(e,t,r,i,a=!1,c=!1)=>{if(tn)return;e.canvas.settle&&Ut();let l=i===void 0?e.lens(t):i,d=Pt.get(e);if(d||Pt.set(e,d={sent:[],box:``,still:0}),!l||l.width<2||l.height<2){d.clear||(Ht(e),e.ctx.clearRect(0,0,e.canvas.width,e.canvas.height)),d.clear=!0,d.sent.length=0;return}if(!e.parts&&!bt&&ot())return bt=e.dirty=!0,Q();let f=Math.min(window.devicePixelRatio||1,2);if(vt.has(e)&&kt(e,Je(l,e.button===!0&&!!Nn.get(e)?.length,qe(l,f)>0)))return;let p=`${l.left}|${l.top}|${l.width}|${l.height}`;if(p!==d.box){d.box=p;let t=e.canvas.style;t.left=`${l.left}px`,t.top=`${l.top}px`,t.width=`${l.width}px`,t.height=`${l.height}px`}let m=Math.max(2,Math.round(l.width*f)),h=Math.max(2,Math.round(l.height*f));(e.canvas.width!==m||e.canvas.height!==h)&&(Ht(e),e.canvas.width=m,e.canvas.height=h,d.sent.length=0);let g=l.unit,_=l.refraction,y=!0,b,x,ne=!1,re=!!_&&_.front!==!1&&_.paint.length>1,C=me(l,f),ie=_?.part?Hn(e,l,f,m,h,C):null;if(_){b=ge.get(e),b||ge.set(e,b={back:{tex:null,w:0,h:0},front:{tex:null,w:0,h:0},w:0,h:0,skip:0,at:0,held:null,levels:!1,near:-1/0});let t=performance.now(),n=b.w===m&&b.h===h&&b.skip===C,i=Un(b.held,ie);J.active&&Math.abs(J.x-l.screenX)<=l.width/2+je.reach&&Math.abs(J.y-l.screenY)<=l.height/2+je.reach&&(b.near=t);let o=c&&t-b.near>je.after;if(y=!r&&n&&i&&(a||o||t-b.at<120),!y){let e=C?Math.max(2,Math.ceil(m/2**C)):m,r=C?Math.max(2,Math.ceil(h/2**C)):h,a=oe(e,r,re?m:0,re?h:0,`${m}x${h}`);a.back.ctx.setTransform(1,0,0,1,0,0),a.back.ctx.clearRect(0,0,e,r),C?a.back.ctx.setTransform(e/l.width,0,0,r/l.height,0,0):a.back.ctx.setTransform(f,0,0,f,0,0),re&&a.front&&(a.front.ctx.setTransform(1,0,0,1,0,0),a.front.ctx.clearRect(0,0,m,h),a.front.ctx.setTransform(f,0,0,f,0,0));let o=n&&i&&(!re||!!b.front.tex&&b.front.w===m&&b.front.h===h),s=_.paint(a.back.ctx,(a.front??te).ctx,o);y=(s===!1||s===`same`)&&n&&i,s===`same`&&(b.at=t),y||(x=a,ne=re&&!(o&&s===`back`),b.w=m,b.h=h,b.skip=C,b.at=t)}}U.length=jt.length=Mt.length=0;let ae=_?S((1-(l.face?.kitLight??_.frost))/.4):0,ce=l.strength*Math.max(0,l.tune?.mirror??1)*ae,le=!!l.face&&l.face.kitLight===void 0,ue=le||ce>.001?l.reflection:void 0;if(t&&l.reflection&&!ue){let t=E.get(e);t&&(t.due=!0)}let w,de=!1,fe,pe=-1;if(ue){let i=E.get(e);i||(n.fade>0&&Ce(),E.set(e,i={pic:{tex:null,w:0,h:0},was:{tex:null,w:0,h:0},next:{tex:null,w:0,h:0},since:0,over:0,even:!1,dx:0,dy:0,glance:null,w:0,h:0,at:0,left:0,top:0,reach:0,due:!0,timer:0,busy:!1})),fe=i;let a=i,o=S(ue.height*n.reach,le?84:n.reachMin,Math.max(n.reachMin,n.reachMax,le?84:0)),s=Math.max(2,Math.ceil((l.width+2*o)*ve)),c=Math.max(2,Math.ceil((l.height+2*o)*ve)),u=performance.now();if((t||ue.live&&r||i.w!==s||i.h!==c||i.reach!==o)&&(i.due=!0),!(i.due&&i.w&&e.around===`moving`&&!ue.live)){if(i.due&&i.w&&De&&!ue.live&&u-i.at<2e3)i.busy=!0;else if(i.due&&i.w&&u-i.at<400)i.timer||(i.timer=window.setTimeout(()=>{a.timer=0,E.get(e)===a&&(e.repaint=!0,Q())},400-(u-i.at)));else if(i.due){i.due=!1,(T.canvas.width!==s||T.canvas.height!==c)&&(T.canvas.width=s,T.canvas.height=c);let e=T.ctx;e.setTransform(1,0,0,1,0,0),e.clearRect(0,0,s,c),e.setTransform(ve,0,0,ve,o*ve,o*ve),ue.paint(e,o),w=i,i.since&&u-i.since>=i.over&&Te(i);let t=Math.max(0,ue.live?Math.min(n.fade,400):n.fade),r=i.pic.tex!==null&&i.w===s&&i.h===c&&i.reach===o,a=t>0?xe(T.canvas):null;r&&a&&i.glance&&Se(a,i.glance)&&Ce()?(de=!0,i.since=u,i.over=t,i.even=!!ue.live,i.dx=(l.left-i.left)*ve/s,i.dy=-(l.top-i.top)*ve/c):r||(i.since=0),i.glance=a,i.w=s,i.h=c,i.at=u,i.left=l.left,i.top=l.top,i.reach=o,_e.push(i),y=!1}}if(i.since){y=!1;let t=(u-i.since)/i.over;pe=t>=1?1:i.even?t:.5-.5*Math.cos(Math.PI*t),t<1&&ye.add(e)}W(`uAroundBox`,(i.left-l.left-i.reach)/g,(i.top-l.top-i.reach)/g,i.w/ve/g,i.h/ve/g),W(`uAroundScale`,ve*g),W(`uReach`,o/g)}else W(`uAroundBox`,0,0,1,1),W(`uAroundScale`,1),W(`uReach`,0);W(`uTextured`,+!!_),W(`uRefract`,_?.refract??0),W(`uMag`,_?.magnify??0),W(`uDisp`,_?.dispersion??0),W(`uBlurCenter`,_?.blurCenter??0),W(`uBlurEdge`,_?.blurEdge??0),W(`uBlurShift`,Math.log2(Math.max(g*f/2.27,.001))),W(`uFrost`,_?.frost??0),W(`uBackSkip`,C),W(`uFrostBlur`,Math.max(0,_?.blur??0)/g),W(`uFrostMix`,S(_?.blurMix??1));let be=Math.max(0,_?.radial??0);W(`uRadial`,be&&be*window.innerWidth/g,be&&be*window.innerHeight/g);let D=_?.bezel&&_.bezel.depth>0?_.bezel:void 0;W(`uBezel`,D?D.depth/g:0,D?D.bend/g:0,D?S(D.zoom??1,.25,8):1,D?Math.max(0,D.split??0):0),W(`uBezelShine`,D?S(D.shine??0):0);let O=l.face;if(O||_?.tab||l.frame){let e=l.frame;W(`uFrame`,e?.shine??0,e?.sheen??0,e?.hairline??0,e?.hairlineCap??0),W(`uFrameOn`,S(e?.body??0),+!!e),W(`uTab`,_?.tab?.lift??0,_?.tab?.size??0,_?.tab?.zoom??1,+!!_?.tab?.dark),W(`uFace`,O?.lift??0,O?.gain??0,O?.curve??0,O?.saturation??0),W(`uFaceBend`,O?.bezel??0,O?.pull??0,S(O?.dim??0),O?.gamma??1),W(`uFaceLight`,O?.shine??0,O?.sheen??0,O?.hairline??0,O?.hairlineCap??0),W(`uFaceMore`,S(O?.share??1),Math.max(0,O?.frost??_?.blur??0)/g,Math.max(1,O?.spread??3)/g);let t=O?.tint;W(`uFaceTint`,t?.color[0]??0,t?.color[1]??0,t?.color[2]??0,S(t?.alpha??0)),W(`uFaceMade`,O?.split??0,O?.squircle?1:S(e?.body??0)),W(`uFaceAim`,O?.kitLight===void 0?(O?.follow??0)*Tn(l).mix:-1),W(`uFaceCast`,O?.shadow.y??0,O?.shadow.sigma??1,O?.shadow.alpha??0,_?.tab?.px??1)}W(`uCssPx`,1/g),W(`uSize`,m,h),W(`uRoom`,Math.max(0,l.room?.x??0)*f,Math.max(0,l.room?.top??0)*f),W(`uUnit`,g*f),W(`uDevicePx`,1/(g*f)),W(`uCenter`,l.cx/g,l.cy/g),W(`uHalf`,Math.max(l.hx/g,.5),Math.max(l.hy/g,.5));let k=Math.max(0,Math.min(l.radius,l.hx-.5,l.hy-.5)/g);W(`uRadius`,k);let we=_?D?D.depth/g:l.band??0:0;W(`uBand`,we);let Oe=e=>Math.min(Math.max(e,we),Math.max(0,(Math.min(l.hx,l.hy)-.5)/g));W(`uFieldRadius`,Oe(k));let[Me,j,Pe,Fe]=l.corners?l.corners.map(e=>Math.max(0,Math.min(e,l.hx-.5,l.hy-.5)/g)):[k,k,k,k];W(`uCorners`,Me,j,Pe,Fe),W(`uFieldCorners`,Oe(Me),Oe(j),Oe(Pe),Oe(Fe)),W(`uBodyX`,l.bodyX/g),W(`uDrop`,(l.droplet?.x??0)/g,(l.droplet?.r??0)/g,(l.droplet?.k??0)/g);let Ie=l.droplets,Le=Ie?Math.min(se.length,Ie.length):0;W(`uDropCount`,Le);for(let e=0;e<Le;e++)W(se[e],Ie[e].x/g,Ie[e].y/g,Ie[e].r/g,Ie[e].k/g);let M=l.blob;W(`uBlob`,(M?.x??0)/g,(M?.y??0)/g,(M?.hx??0)/g,(M?.hy??0)/g),W(`uBlobShape`,(M?.r??0)/g,(M?.k??0)/g),W(`uBlobNeck`,(M?.neck?.x??0)/g,(M?.neck?.w??0)/g),W(`uBlobFade`,M?.fade?.amount??0,M?.fade?.reach??.5);let N=M?.material;W(`uBlobMat`,S(N?.frost??0),Math.max(0,N?.blur??0)/g,Math.max(.05,N?.bendCurve??1.6),.35*Math.max(.05,N?.bendDepth??1)),W(`uBlobLine`,Math.max(0,N?.borderWidth??0)/g,S(N?.borderAlpha??0),+!!N,S(N?.borderShade??1));let Re=N?.color??l.color;W(`uBlobLook`,Re[0],Re[1],Re[2],Math.max(0,N?.saturation??l.tune?.saturation??1)),W(`uBevel`,Math.max(l.bevel,2));let P=l.tune??{};W(`uRim`,.55*l.strength*(P.rim??1)),W(`uCaustic`,.08*l.strength*(P.caustic??1)),W(`uInner`,.1*l.strength*(P.inner??1)),W(`uTopRefl`,.3*l.strength*(P.reflection??1)),W(`uTopBase`,.02*l.strength*(P.reflection??1)),W(`uRimWidth`,Math.max(.05,P.rimWidth??1)),W(`uFresnel`,.02*(P.fresnel??1));let ze=l.reflection?S(l.reflection.height*n.reach,n.reachMin,Math.max(n.reachMin,n.reachMax)):0,Be=Math.max(.01,n.depth)*Math.max(1,Math.min(l.hx,l.hy,ze||1/0))/g;W(`uMirror`,S(n.line)*ce,n.band*ce,Be,S(n.dim)),W(`uSoft`,Math.max(0,n.soft)*ze/g);let Ve=Math.max(n.near+n.mid+n.far,.001);W(`uSeen`,n.near/Ve,n.mid/Ve,n.far/Ve,Math.max(0,n.gain)),W(`uBounce`,Math.max(0,n.bounce),S(n.tint)*ae),W(`uFall`,Math.max(.05,n.fall)),W(`uUnder`,Math.max(0,n.under),Math.max(n.under+.001,n.underFull)),W(`uBendCurve`,Math.max(.05,P.bendCurve??1.6)),W(`uEdgeBand`,.35*Math.max(.05,P.bendDepth??1)),W(`uSaturation`,Math.max(0,P.saturation??1)),W(`uFrostEdge`,Math.max(.05,P.frostEdge??1)),W(`uShadow`,l.shadow*l.strength),W(`uShadowSoft`,l.shadowSoftness),W(`uShadowOffset`,l.shadowOffset),W(`uShadowFlush`,+!!l.shadowFlush),W(`uSurface`,...l.surface),W(`uColor`,...l.color),W(`uEdgeClear`,l.edgeClear),W(`uBorder`,...l.border??l.color);let He=l.outline&&l.outline.alpha>0?Math.max(0,l.outline.width):0;W(`uBorderWidth`,l.border?(Math.max(0,l.borderWidth??1)+He)/g:0),W(`uOutline`,...l.outline?.color??l.color,He?S(l.outline.alpha):0),W(`uOutlineWidth`,He/g),W(`uBorderAlpha`,S(l.borderAlpha??1));let{aim:Ue,mix:We}=Tn(l);W(`uLightDir`,Math.cos(Ue),Math.sin(Ue)),W(`uLightMix`,We);let Ye=l.glow??yn(e);W(`uGlow`,(Ye?.x??0)/g,(Ye?.y??0)/g,(Ye?.r??0)/g,Math.max(0,Ye?.amount??0)),W(`uGlowHalo`,Ye?.halo?Ye.halo.around===`blob`&&M?2:1:0,S(Ye?.halo?.amount??0)),W(`uGlowBlob`,S(Ye?.blob??1));let F=X.get(e),Xe=l.lightOf&&l.lightOf!==e?X.get(l.lightOf):void 0;if(F&&(F.lent=!!Xe),Xe)F={...Xe,x:Xe.x+Xe.sx-Xe.bodyX-l.screenX,y:Xe.y+Xe.sy-l.screenY};else if(s.on&&l.pointerLight!==!1){if(!F){let t=Z(e);F={glow:{x:0,v:0},x:0,y:0,press:!1,key:!1,free:!!t&&getComputedStyle(t).pointerEvents===`none`,sx:0,sy:0,hx:0,hy:0,bodyX:0,blob:null,onBlob:!1,lent:!1},X.set(e,F)}F.sx=l.screenX+l.bodyX,F.sy=l.screenY,F.hx=l.hx,F.hy=l.hy,F.bodyX=l.bodyX,F.blob=M?{x:M.x,y:M.y,hx:M.hx,hy:M.hy}:null;let t=F.press||Y.id!==-1&&un(e,F)&&dn(e);t!==F.press&&(cn=!0,t&&(F.x=Y.x-l.screenX,F.y=Y.y-l.screenY,F.onBlob=ln(F)&&(Math.abs(Y.x-F.sx)>F.hx||Math.abs(Y.y-F.sy)>F.hy))),F.press=t}let I=F?En(F,l):null;I?W(`uLight`,I[0]/g,I[1]/g,I[2]/g,I[3]):W(`uLight`,0,0,1,0);let L=e.button===!0&&u.on?Nn.get(e):void 0,R=L?Math.min(4,L.length/kn):0;W(`uNearCount`,R),R&&W(`uNearFade`,Math.max(.01,u.lightFade));for(let e=0;e<R;e++){let t=Dn[e];for(let n=0;n<t.length;n++){let r=e*kn+n*4;W(t[n],L[r],L[r+1],L[r+2],L[r+3])}W(On[e],L[e*kn+kn-2],L[e*kn+kn-1])}for(let e of l.shows??[])W(`uShows`,e.x,e.y,e.w,e.h);if(y&&d.sent.length===U.length&&U.every((e,t)=>e===d.sent[t]))return;d.still=!x&&l.face&&l.face.bezel>0&&(l.face.share??1)>=1&&!((_?.tab?.lift??0)>0)&&Qn(d.sent)?d.still+1:0,d.sent=U.slice(),d.clear=!1;let Ze=Yt(m,h);o.activeTexture(o.TEXTURE0);let Qe=!!_&&!he(l,f,R);b&&x?b.held=ee(b.back,x.back.canvas,!0,ie,Qe,l.face?v.face:v.clear):o.bindTexture(o.TEXTURE_2D,b?.back.tex??ke.back),b?.back.tex&&(Qe&&!x&&!b.levels&&(o.generateMipmap(o.TEXTURE_2D),d.still=0),(Qe||x)&&(b.levels=Qe)),o.activeTexture(o.TEXTURE1),b&&x?.front&&ne?ee(b.front,x.front.canvas,!1):o.bindTexture(o.TEXTURE_2D,re&&b?.front.tex||ke.front),w&&de?([w.pic,w.was]=[w.was,w.pic],o.activeTexture(o.TEXTURE5),ee(w.next,T.canvas,!0)):w&&(o.activeTexture(w.since?o.TEXTURE5:o.TEXTURE2),ee(w.since?w.next:w.pic,T.canvas,!0)),fe?.since&&(pe>=1?Te(fe):Ee(fe,pe)),o.activeTexture(o.TEXTURE2),o.bindTexture(o.TEXTURE_2D,fe?.pic.tex||ke.back);let z=qe(l,f),$e=z?Math.ceil(m/z)+1:0,et=z?Math.ceil(h/z)+1:0,tt=z>0&&Ne($e,et),B=Ge(Je(l,R>0,tt));if(!B)return Tr(o.isContextLost()?void 0:null);Ke(B),Nt(B);let nt=Jn.get(e);nt&&!d.still&&(nt.colours=0);let V=d.still>=qn.after&&B.keptAt?er(e,l,f,m,h,R):void 0,rt=V?.colours===3;if(B.reads&&!rt&&(o.uniform3f(B.keptAt,0,0,0),B.reads=!1),tt&&!rt){let e=1/(z*A.w),t=1/(z*A.h);o.activeTexture(o.TEXTURE3),o.bindTexture(o.TEXTURE_2D,ke.front),o.bindFramebuffer(o.FRAMEBUFFER,A.fbo),o.invalidateFramebuffer(o.FRAMEBUFFER,[o.COLOR_ATTACHMENT0]),o.viewport(0,0,$e,et),o.uniform4f(B.frostPassAt,1,z,e,t),o.uniform2f(B.origin,0,0),o.drawArrays(o.TRIANGLES,0,3),o.bindFramebuffer(o.FRAMEBUFFER,null),o.bindTexture(o.TEXTURE_2D,A.tex),o.uniform4f(B.frostPassAt,2,z,e,t),B.frostPassHeld=2}else B.frostPassHeld&&=(o.uniform4f(B.frostPassAt,0,1,0,0),0);V&&!rt&&(o.activeTexture(o.TEXTURE6),o.bindTexture(o.TEXTURE_2D_ARRAY,Ae),o.bindFramebuffer(o.FRAMEBUFFER,Yn),o.framebufferTextureLayer(o.FRAMEBUFFER,o.COLOR_ATTACHMENT0,V.tex,0,V.colours++),o.viewport(-V.x,-V.y,m,h),o.uniform3f(B.keptAt,V.colours,V.x,V.y),o.uniform2f(B.origin,-V.x,-V.y),o.drawArrays(o.TRIANGLES,0,3),o.bindFramebuffer(o.FRAMEBUFFER,null),B.reads=!0),(rt||B.reads)&&(rt&&(o.activeTexture(o.TEXTURE6),o.bindTexture(o.TEXTURE_2D_ARRAY,V.tex)),o.uniform3f(B.keptAt,rt?4:0,V?.x??0,V?.y??0),B.reads=rt);let it=Gn(l,f,m,h,R,!!Ye?.halo)??{x:0,y:0,w:m,h},at=l.shows?Kn(l.shows,it,f):[it];o.uniform2f(B.origin,Ze.x,Ze.y),o.viewport(Ze.x,Ze.y,m,h),o.enable(o.SCISSOR_TEST);for(let e of at)o.scissor(Ze.x+e.x,Ze.y+h-e.y-e.h,e.w,e.h),o.drawArrays(o.TRIANGLES,0,3);o.disable(o.SCISSOR_TEST),B.warm=!0,Ft.push({v:e,...Ze,w:m,h,only:at}),e.canvas.settle=Ut,e.drawn?.()},nr=new WeakSet,rr=(...e)=>{try{tr(...e)}catch(t){nr.has(e[0])||console.error(`[liquid-glass] a glass could not be drawn`,t),nr.add(e[0]);let n=[v.clear.canvas,v.face.canvas,T.canvas,D];for(let e of C.values())for(let t of[e.back,e.front])t&&n.push(t.canvas);for(let e of n)e.width=e.height=0;v.clear=h(),v.face=h(),T=h(),D=document.createElement(`canvas`),O=D.getContext(`2d`,{willReadFrequently:!0}),C.clear()}},ir=new Set,ar=e=>{let t=!1;for(let n of[...ir])n(e)?t=!0:ir.delete(n);return t},or=!1,sr=0,cr=e=>{let t=sr?Math.min((e-sr)/1e3,1/30):1/60;sr=e,or=ar(t),or?requestAnimationFrame(cr):sr=0},lr=()=>{or||!ir.size||(or=!0,requestAnimationFrame(cr))},ur=0,dr=0,fr=e=>{if(ur=0,tn)return;for(let e of H.keys()){let t=e.visible?wt(Tt(e)):void 0;t?.ready===void 0&&t&&Ve(t)&&z(t)}vt.clear();let t=dr?Math.min((e-dr)/1e3,1/30):1/60;dr=e;let n=en.matches,r=J.active&&!n?1:0,i=J.mix;J.mix+=(r-J.mix)*Math.min(1,t*6),Math.abs(J.mix-r)<.002&&(J.mix=r);let a=J.moved||J.mix!==i,o=J.slid;J.moved=J.slid=!1;let s=J.mix!==r;De=Oe||s,ar(t)&&(s=De=!0);let c=u.on;if(!c&&Nn.size){for(let e of Nn.keys())e.near=void 0,e.dirty=!0;Nn.clear()}let l=[],d=!1,f=!1,p=Fn;Fn=!1;for(let r of G){if(H.size&&Ot(r,e)){r.visible&&(f=!0);continue}let i=r.step(t,n),u=wn(r,t,n),m=i||u,h=pn(r,t,n),g=vn(r,t,n),_=h||g;(m||_)&&(s=De=!0);let v=c&&r.button===!0;v&&r.visible!==Pn.has(r)&&(p=!0);let y=ye.delete(r);if(!r.visible)continue;let b=r.repaint===!0;if(r.around===`changed`){let e=E.get(r);e&&d?f=!0:(r.around=void 0,e&&(d=y=e.due=!0))}let ee=o&&!a&&fn(r),x=a||o&&!ee;if(ee&&v&&(p=!0),m||_||r.dirty||b||x||y){let e=!(m||_||r.dirty||b||x),t=r.dirty;r.dirty=!1,r.repaint=!1;let n=!(m||_||t||b);if(v?l.push({v:r,refresh:t,repaint:m||t||b,kept:e,lightOnly:n}):rr(r,t,m||t||b,void 0,e,n),tn)return}}if(c&&(l.length||p)){let e=new Map;for(let t of l)e.set(t.v,t.v.lens(t.refresh));let{changed:t,regrouped:n}=Bn(e);for(let r of l)rr(r.v,r.refresh,r.repaint||n.has(r.v),e.get(r.v),r.kept,r.lightOnly&&!t.has(r.v)&&!n.has(r.v));for(let r of t)r.visible&&!H.has(r)&&!l.some(e=>e.v===r)&&rr(r,!1,n.has(r),e.get(r))}if(Xt(s),cn&&(s=!0),cn=!1,s)for(let e of _e)e.busy=!0;if(_e.length=0,Oe=s,s)Q();else{ur||(dr=0);let e=!1;for(let[t,n]of E)n.busy&&(n.busy=!1,n.due=!0,n.at=0,t.repaint=!0,e=!0);e&&Q()}(ye.size||f)&&Q(),ur||$t();let m=H.size>0&&ot();st&&!m&&pt(),st=m},Q=()=>{!ur&&!tn&&(ur=requestAnimationFrame(fr))},pr=()=>{for(let e of G)e.dirty=!0;Q()},$={at:0,timer:0,boxes:new Set,beside:new Set},mr=()=>{let e=120-(performance.now()-$.at);if(e>1){$.timer=window.setTimeout(mr,e);return}$.timer=0,$.boxes.clear();let t=!1;for(let e of $.beside)G.has(e)&&(e.around=`changed`,t=!0);$.beside.clear(),t&&Q()};window.addEventListener(`scroll`,e=>{let t=e.target instanceof Element?e.target:null;if(!(!t||!E.size)){if(!$.boxes.has(t)){$.boxes.add(t);let e;for(let[n,r]of E){if(!n.visible||!r.w||$.beside.has(n)||t.contains(n.canvas))continue;e??=t.getBoundingClientRect();let i=n.canvas.getBoundingClientRect();e.right>i.left-r.reach&&e.left<i.right+r.reach&&e.bottom>i.top-r.reach&&e.top<i.bottom+r.reach&&($.beside.add(n),n.around=`moving`)}}$.at=e.timeStamp,$.timer||=window.setTimeout(mr,120)}},{passive:!0,capture:!0}),window.addEventListener(`pointermove`,e=>{e.pointerType===`mouse`&&(J.x=e.clientX,J.y=e.clientY,J.active=!0,J.moved=!0,Q())},{passive:!0}),document.documentElement.addEventListener(`pointerleave`,()=>{J.active=!1,J.moved=!0,Q()}),window.addEventListener(`pointerdown`,e=>{if(!l.on||e.button!==0||en.matches||!(e.target instanceof Node)||p.has(e))return;let t=null,n=null;for(let r of G){let i=Z(r);if(!(r.pull!==!0||!i||!i.contains(e.target)||i.matches(`:disabled, [data-disabled], [aria-disabled="true"]`))){if(bn.get(r)?.by)return;(!n||n.contains(i))&&(t=r,n=i)}}if(!t||!n)return;let r=xn(t);if(!r.moved){let e=getComputedStyle(n).translate;r.own=!e||e===`none`?null:e.split(` `)}let i=Sn(n,r);r.by={id:e.pointerId,x:e.clientX,y:e.clientY,nowX:e.clientX,nowY:e.clientY,cx:i.x,cy:i.y,lastX:i.x,lastY:i.y,size:Math.max(n.offsetWidth,n.offsetHeight)},r.driftX=r.driftY=0,t.held=!0,Q()},{passive:!0,capture:!0}),window.addEventListener(`pointermove`,e=>{for(let t of bn.values())t.by?.id===e.pointerId&&(t.by.nowX=e.clientX,t.by.nowY=e.clientY,Q())},{passive:!0,capture:!0});let hr=e=>{for(let[t,n]of bn)n.by?.id===e.pointerId&&(Cn(t,n),Q())};window.addEventListener(`pointerup`,hr,{passive:!0,capture:!0}),window.addEventListener(`pointercancel`,hr,{passive:!0,capture:!0});let gr=()=>{J.moved=!0,Q()};window.addEventListener(`pointermove`,e=>{!s.on||e.pointerId!==Y.id||(Y.x=e.clientX,Y.y=e.clientY,Y.over=e.target,J.slid=!0,Q())},{passive:!0,capture:!0}),window.addEventListener(`pointerdown`,e=>{!s.on||e.button!==0||p.has(e)||(Y.x=e.clientX,Y.y=e.clientY,Y.over=e.target,Y.id=e.pointerId,gr())},{passive:!0,capture:!0});let _r=e=>{if(e.pointerId===Y.id){Y.id=-1,Y.over=null;for(let e of X.values())e.press=!1;gr()}};window.addEventListener(`pointerup`,_r,{passive:!0,capture:!0}),window.addEventListener(`pointercancel`,_r,{passive:!0,capture:!0}),window.addEventListener(`pointerdown`,e=>{if(e.button!==0||p.has(e)||!(e.target instanceof Node))return;let t=e.target instanceof Element?e.target.closest(mn):null,n=t&&!t.matches(`[data-disabled], [aria-disabled="true"]`)?t:null,r=null,i=null;for(let t of G){let a=Z(t);!a||a.matches(`:disabled, [data-disabled], [aria-disabled="true"]`)||(t.button===!0||t.flash?!(t.pressArea??a).contains(e.target):!n||t.choices===!1||!t.visible||!a.contains(n))||(!i||i.contains(a))&&(r=t,i=a)}let a=r&&_n(r,e.clientX,e.clientY,r.button===!0||r.flash?void 0:n??void 0);a&&(a.by=e.pointerId)},{passive:!0,capture:!0});let vr=e=>{for(let t of hn.values())t.by===e.pointerId&&(t.by=-1,Q())};window.addEventListener(`pointerup`,vr,{passive:!0,capture:!0}),window.addEventListener(`pointercancel`,vr,{passive:!0,capture:!0});let yr=e=>{if(e.key!==` `&&e.key!==`Enter`)return;let t=e.type===`keydown`;if(t&&e.repeat)return;if(!t){for(let e of hn.values())e.key=!1;return Q()}let n=document.activeElement;if(!n)return;let r=n.closest(mn),i=r&&!r.matches(`[data-disabled], [aria-disabled="true"]`)?r:null,a=null,o=null;for(let e of G){let t=Z(e);if(!(!t||t.matches(`:disabled, [data-disabled], [aria-disabled="true"]`)))if(e.button===!0){if(!n.contains(e.canvas))continue;let t=_n(e);t&&(t.key=!0)}else i&&e.choices!==!1&&e.visible&&t.contains(i)&&(!o||o.contains(t))&&(a=e,o=t)}if(a&&i){let e=i.getBoundingClientRect(),t=_n(a,e.left+e.width/2,e.top+e.height/2,i);t&&(t.key=!0)}Q()};window.addEventListener(`keydown`,yr,!0),window.addEventListener(`keyup`,yr,!0),window.addEventListener(`focusout`,()=>{for(let e of hn.values())e.key=!1;Q()},!0);let br=e=>{if(e.key!==` `&&e.key!==`Enter`)return;let t=e.type===`keydown`;if(t&&(!s.on||e.repeat))return;let n=document.activeElement;for(let[e,r]of X){let i=t&&!r.free&&!!n&&n.contains(e.canvas);i&&!r.key&&!r.press&&(r.x=r.bodyX,r.y=0),r.key=i}Q()};window.addEventListener(`keydown`,br,!0),window.addEventListener(`keyup`,br,!0),window.addEventListener(`focusout`,()=>{for(let e of X.values())e.key=!1;Q()},!0),new MutationObserver(pr).observe(document.documentElement,{attributes:!0,attributeFilter:[`class`,`data-theme`,`style`]}),new MutationObserver(pr).observe(document.body,{attributes:!0,attributeFilter:[`data-theme`],subtree:!0}),window.matchMedia(`(prefers-color-scheme: dark)`).addEventListener(`change`,pr),window.addEventListener(`resize`,pr,{passive:!0});let xr=new WeakSet,Sr=()=>{let e=h();return e.canvas.width=e.canvas.height=1,e},Cr=Sr(),wr=null;fe=e=>{if(xr.has(e))return!0;let t=o.getParameter(o.ACTIVE_TEXTURE);o.activeTexture(o.TEXTURE7),wr||o.bindTexture(o.TEXTURE_2D,wr=o.createTexture());try{return Cr.ctx.drawImage(e,0,0,1,1,0,0,1,1),o.texImage2D(o.TEXTURE_2D,0,o.RGBA,o.RGBA,o.UNSIGNED_BYTE,Cr.canvas),!o.isContextLost()}catch{return Cr=Sr(),!1}finally{o.activeTexture(t)}};let Tr=e=>{if(!tn){tn=!0,fe=null;for(let{v:e}of Ft)delete e.canvas.settle;Ft.length=0;for(let e of G)e.lost(),e.ctx.clearRect(0,0,e.canvas.width,e.canvas.height);for(let[e,t]of bn){let n=Z(e);e.held=!1,n&&t.moved&&(n.style.translate=``),n&&t.scaled&&(n.style.scale=``)}bn.clear(),lr(),de=e}};a.addEventListener(`webglcontextlost`,()=>Tr(void 0));for(let e of pe.splice(0))gt(e,!0);return f||gt([]),{prepare:gt,add:e=>{G.add(e),xr.add(e.canvas),Fn=!0,e.parts&&(gt(e.parts),Ct(e)&&H.set(e,{since:0})),Q()},remove:e=>{e.canvas.settle&&Ut(),delete e.canvas.shows,G.delete(e),$t(),H.delete(e)&&pt(),X.delete(e),hn.delete(e),e.button===!0&&(Fn=!0,Q()),Nn.delete(e),Pn.delete(e),e.near=void 0;let t=bn.get(e);if(t){bn.delete(e),e.held=!1;let n=Z(e);n&&t.moved&&(n.style.translate=``),n&&t.scaled&&(n.style.scale=``)}let n=E.get(e);n&&(E.delete(e),ye.delete(e),clearTimeout(n.timer),o.deleteTexture(n.pic.tex),o.deleteTexture(n.was.tex),o.deleteTexture(n.next.tex)),$n(e);let r=ge.get(e);r&&(ge.delete(e),o.deleteTexture(r.back.tex),o.deleteTexture(r.front.tex))},wake:Q,light:(e,t)=>{e.button===!0||t?.press?_n(e,void 0,void 0,void 0,t?.on,t?.press===!0&&e.button!==!0,t?.brief):_n(e,void 0,void 0,t?.on??Z(e)??void 0,void 0,!1,t?.brief)},lit:e=>(hn.get(e)?.glow.x??0)>.004||(X.get(e)?.glow.x??0)>.004,drive:e=>(ir.add(e),tn?lr():Q(),()=>void ir.delete(e)),awaits:e=>[...H.keys()].some(t=>t.visible&&Z(t)===e),resolveColor:sn}}var de,fe=null,pe=[];function me(...e){if(de)return de.prepare(e,!0);if(de===null||pe.some(t=>t.join()===e.join())||(pe.push(e),pe.length>1))return;let t=()=>void(pe.length&&ge()),n=()=>window.setTimeout(()=>typeof requestIdleCallback==`function`?requestIdleCallback(t,{timeout:4e3}):t(),1e3);document.readyState===`complete`?n():window.addEventListener(`load`,n,{once:!0})}var he=e=>(e.settle?.(),e);function ge(){return typeof window>`u`?null:(de===void 0&&(de=w()),de)}var T={light:{surface:`#dedfe2`,track:`#c6c5c9`,accent:`#3291FF`,accentDeep:`#02458f`,frostCenter:`#f9fafc`,frostEdge:`#e2e4e9`,text:`#1d1d1f`,textMuted:`#6e6e75`,well:`rgba(0, 0, 0, 0.055)`},dark:{surface:`#17181c`,track:`#34353b`,accent:`#3291FF`,accentDeep:`#02458f`,frostCenter:`#2a2c31`,frostEdge:`#1c1d21`,text:`#f5f5f7`,textMuted:`#8d8d95`,well:`rgba(255, 255, 255, 0.06)`}};function _e(e){let t=e.replace(`#`,``),n=parseInt(t.length===3?t.replace(/./g,`$&$&`):t.slice(0,6),16);return[(n>>16&255)/255,(n>>8&255)/255,(n&255)/255]}export{v as A,C,re as D,he as E,e as O,ne as S,ie as T,me as _,r as a,d as b,s as c,a as d,o as f,y as g,c as h,t as i,oe as k,te as l,m,_e as n,ee as o,l as p,f as r,p as s,T as t,x as u,fe as v,_ as w,ge as x,S as y};