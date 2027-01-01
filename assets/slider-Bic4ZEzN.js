import{o as e}from"./rolldown-runtime-C0FnF6B9.js";import{t}from"./react-eq8zrF0J.js";import{t as n}from"./jsx-runtime-BdxMnOeJ.js";import{j as r}from"./index-B0JEISGF.js";import{At as i,B as a,Bt as o,C as s,Ct as c,Dt as l,Ft as u,Ht as d,It as f,Lt as p,M as m,N as h,Nt as g,Rt as _,Ut as v,Vt as y,Wt as b,X as x,Y as S,Yt as C,_ as w,_t as T,b as E,dt as D,f as O,g as ee,gt as k,i as A,jt as j,l as M,lt as N,m as te,mt as P,o as F,q as ne,qt as I,ut as L,w as R,wt as re,x as z,xt as B,yt as V,z as H,zt as ie}from"./glass-card-BsQUZTY2.js";import{t as ae}from"./events-CH8-Cm_f.js";import{o as U,t as oe}from"./pointer-DXoN39lP.js";import{C as se,E as ce,S as le,T as ue,_ as W,b as G,p as de,y as fe}from"./engine-4VR6xm0V.js";import{a as pe,i as K,n as me,r as he,t as q}from"./field-context-CtBllAAS.js";var J=e(t(),1),ge=e(r(),1),Y=n(),X=e=>typeof e==`object`&&!!e&&!Array.isArray(e),Z=new WeakMap;function _e(e){let t=Z.get(e);if(t)return t;let n={selectors:new Map,selecting:new Map};return Z.set(e,n),e.setFanout((t,r,i)=>{let a=e.get();for(let e of t){let t=n.selecting.get(e);if(!t)continue;let o=t=>n.selectors.get(`${String(e)}:${t}`)?.forEach(i),s=r[e];for(let[n,r]of t)n(s,a[e],o)===!0&&r.forEach(i)}}),n}function ve(e){let t=Object.entries(e).filter(([,e])=>X(e)||typeof e==`function`||e.length>0),n=(e,t)=>X(e)?e.values(t):typeof e==`function`?e(t):e,r=(e,r)=>{let i=o(e,r);return t.map(([e,t])=>[e,n(t,i)])};return{reading(t,r){let i=o(t,r);return new Map(Object.entries(e).flatMap(([e,t])=>X(t)?[]:[[e,n(t,i)]]))},selection(e,t){let n=r(e,t);return n.length?JSON.stringify(n):``},subscribe(t,n,i){let a=[b(t.store,e,n)];for(let[o,s]of r(t,i)){let r=e[o],i=X(r)?r.moved:xe;a.push(...s.map(e=>ye(t.store,o,e,n,i))),i!==xe&&a.push(be(t.store,o,i,n))}return()=>a.forEach(e=>e())}}}function ye(e,t,n,r,i=xe){let a=be(e,t,i,()=>{}),o=d(_e(e).selectors,`${String(t)}:${n}`,r);return()=>{o(),a()}}function be(e,t,n,r){let{selecting:i}=_e(e),a=i.get(t);a||i.set(t,a=new Map);let o=d(a,n,r);return()=>{o(),!a.size&&i.get(t)===a&&i.delete(t)}}function xe(e,t,n){if(e==null?e=Te(t,e):t??=Te(e,t),Se(e)&&Se(t)){for(let r in e)(!Object.hasOwn(t,r)||!Object.is(e[r],t[r]))&&n(r);for(let r in t)Object.hasOwn(e,r)||n(r);return}if(!Array.isArray(e)||!Array.isArray(t))return[e,t].forEach(n);let r=0,i=0;for(;r<e.length&&e[r]===t[r];)r++;for(;i<e.length-r&&i<t.length-r&&e[e.length-1-i]===t[t.length-1-i];)i++;for(let a of[e,t])for(let e=r;e<a.length-i;e++)n(a[e])}var Se=e=>!!e&&Object.getPrototypeOf(e)===Object.prototype,Ce=[],we={},Te=(e,t)=>Array.isArray(e)?Ce:Se(e)?we:t,Ee=new WeakMap;function De(e,t){Ee.get(e)?.();let n=e.getAnimations?.({subtree:!0}).filter(Oe),r=n?.every(t=>ke(t)!==e);if(e.setAttribute(`data-starting-style`,``),n&&r)for(let t of e.getAnimations({subtree:!0}))Oe(t)&&!n.some(e=>Ae(t,e))&&t.finish();let i,a,o=requestAnimationFrame(()=>a=setTimeout(()=>{e.removeAttribute(`data-starting-style`),t&&(i=Fe(e,t))}));return()=>{cancelAnimationFrame(o),clearTimeout(a),i?.(),e.removeAttribute(`data-starting-style`)}}var Oe=e=>`transitionProperty`in e,ke=e=>e.effect?.target,Ae=(e,t)=>ke(e)===ke(t)&&e.transitionProperty===t.transitionProperty;function je(e){return e.split(`,`).map(e=>{let t=parseFloat(e)||0;return e.trim().endsWith(`ms`)?t/1e3:t})}function Me(e){return Math.max(Ne(getComputedStyle(e)),Ne(getComputedStyle(e,`::backdrop`)))}function Ne(e){let t=(e,t,n=`1`)=>{let r=je(e),i=je(t),a=n.split(`,`).map(e=>e.trim()===`infinite`?1:parseFloat(e)||1);return r.map((e,t)=>(e*(a[t%a.length]??1)+(i[t%i.length]??0))*1e3)};return Math.max(0,...t(e.transitionDuration,e.transitionDelay),...t(e.animationDuration,e.animationDelay,e.animationIterationCount))}function Pe(e){let t=0;for(let n of e){let e=n.effect?.getComputedTiming(),r=Number(e?.endTime);!e||!Number.isFinite(r)||(t=Math.max(t,r-(Number(e.localTime)||0)))}return t}function Fe(e,t){let n=!1,r=e.getAnimations({subtree:!0}),i=()=>{n||(n=!0,clearTimeout(a),t())},a=r.length?setTimeout(i,Math.max(Me(e),Pe(r))+50):void 0;return r.length?Promise.allSettled(r.map(e=>e.finished)).then(i):I(i),()=>{n=!0,clearTimeout(a)}}function Ie(e,t){e.toggleAttribute(`data-open`,t),e.toggleAttribute(`data-closed`,!t)}function Le(e,t){Ee.get(e)?.(),e.removeAttribute(`data-starting-style`),e.setAttribute(`data-ending-style`,``);let n=e.hasAttribute(`inert`);e.setAttribute(`inert`,``);let r=e.ownerDocument?.defaultView?.MutationObserver,i=!1,a=r&&new r(()=>i=!0);a?.observe(e,{attributeFilter:[`inert`]});let o=0,s=()=>{cancelAnimationFrame(o),Ee.delete(e),e.removeAttribute(`data-ending-style`),i||=!!a?.takeRecords().length,a?.disconnect(),i||e.toggleAttribute(`inert`,n)},c=!1,l=Fe(e,()=>{if(!c)return s(),t();Ee.set(e,s),o=requestAnimationFrame(()=>{o=requestAnimationFrame(s)}),t()});return c=!0,()=>{l(),s()}}function Re(e){try{return Intl.getCanonicalLocales(e?e.split(/[.@]/)[0].replaceAll(`_`,`-`):[])[0]}catch{}}function ze(){if(!(typeof navigator>`u`))return Re(navigator.languages?.[0]??navigator.language)}function Be(e){if(typeof document>`u`)return;let t=(e??document.documentElement).closest(`[lang]`)?.getAttribute(`lang`);return Re(t)??ze()}function Ve(e,t){let n=()=>t(Be(e)??null);e.isConnected?n():queueMicrotask(n)}var He=e=>e.locale??e.pageLocale??`en-US`,Ue=(e,t)=>e===`horizontal`||e===`vertical`?e:t;function We(e,t,n){if(t===`both`)return Ge(e,n)??(e===`Home`?`first`:e===`End`?`last`:void 0);let r=t===`vertical`?`ArrowDown`:n?`ArrowLeft`:`ArrowRight`,i=t===`vertical`?`ArrowUp`:n?`ArrowRight`:`ArrowLeft`;if(e===r)return 1;if(e===i)return-1;if(e===`Home`)return`first`;if(e===`End`)return`last`}function Ge(e,t){if(e===`ArrowDown`||e===(t?`ArrowLeft`:`ArrowRight`))return 1;if(e===`ArrowUp`||e===(t?`ArrowRight`:`ArrowLeft`))return-1}function Ke(e,t=null){let n=e.filter(e=>e.focusable);if(t!==null&&n.some(e=>e.key===t))return t;let r=n.filter(e=>!e.disabled);return(r.find(e=>e.preferred)??r[0]??n[0])?.key??null}function qe(e,t,n,r){if(t===`first`)return 0;if(t===`last`)return n-1;let i=e+t;return r?(i%n+n)%n:Math.max(0,Math.min(n-1,i))}function Je(e,t,n,r,i=0,a=0){return n-i<e?Math.max(0,n-i):n+r+a>e+t?Math.max(0,n+r+a-t):e}function Ye(e){return{"data-open":e?``:void 0,"data-closed":e?void 0:``}}function Xe(e){return{"data-checked":e===!0?``:void 0,"data-unchecked":e===!1?``:void 0,"data-indeterminate":e===`indeterminate`?``:void 0}}function Ze(e){return e.replace(/[\s%]/g,encodeURIComponent)}function Qe(e,t){let n=[...e.parts()].filter(e=>e.slot===t&&!!e.el?.isConnected);return j(n).map(({el:e,key:t,props:n})=>({el:e,key:t,props:n}))}function $e(e,t,n){}function et(e){return{read:e,attach(e,t){let n=`live:${e.id}`,r=()=>it(t,u(e),n);r();let i=ie(e,r);return()=>{i(),it(t,{},n)}}}}var tt=new WeakMap,nt=new WeakMap,rt;function it(e,t,n=`render`){at(e,t,n,!1)}function at(e,t,n,r){let i=rt;rt=e;try{ot(e,t,n,r)}finally{rt=i}}function ot(e,t,n,r){let i=tt.get(e)??{},a=i[n]??new Map,o=new Map,s=t.style===void 0?[]:dt(t.style);for(let[e,t]of s)o.set(`style:${e}`,t);for(let[e,n]of Object.entries(t))n!==void 0&&e!==`style`&&o.set(e,n);let c=o.has(`id`)||a.has(`id`)?e.getAttribute(`id`):null,l=lt(c,i,n);l&&o.delete(`id`);let u=new Set,d=new Map;for(let t of new Set([...o.keys(),...a.keys()])){if(!g.has(t))continue;let n=e.getAttribute(t);d.set(t,n),!(n===null||n===o.get(t)||t===`aria-labelledby`&&f(n))&&(Object.values(i).some(e=>e.get(t)===n)||u.add(t))}for(let e of u)o.delete(e);for(let t of a.keys()){if(o.has(t)||u.has(t)||t===`id`&&l)continue;if(t.startsWith(`style:`)){e.style.removeProperty(t.slice(6));continue}if(!r){e.removeAttribute(t),st(e,n,t,null);continue}let i=e.getAttribute(t);if(i!==a.get(t))continue;let s=nt.get(e)?.[n]?.get(t);s===void 0?e.removeAttribute(t):i!==s&&e.setAttribute(t,s)}for(let[t,n]of s)e.style.getPropertyValue(t)!==n&&e.style.setProperty(t,n);for(let[r,i]of Object.entries(t)){if(i===void 0||!o.has(r))continue;let t=r===`id`?c:d.has(r)?d.get(r):e.getAttribute(r);t!==(a.get(r)??null)&&st(e,n,r,t),t!==i&&(r===`value`&&ut(e)&&e.value!==i&&(e.value=i),e.setAttribute(r,i))}i[n]=o,tt.set(e,i),r&&delete nt.get(e)?.[n]}function st(e,t,n,r){let i=r==null||n===`id`?void 0:_.includes(n)?ct(r):r;if(i===void 0){nt.get(e)?.[t]?.delete(n);return}let a=nt.get(e);a||nt.set(e,a={}),(a[t]??=new Map).set(n,i)}var ct=e=>e.split(/\s+/).filter(e=>e&&!e.startsWith(`ui-sdk-`)).join(` `)||void 0;function lt(e,t,n){return e===null||e===t[n]?.get(`id`)?!1:!e.startsWith(`ui-sdk-`)||Object.values(t).some(t=>t.get(`id`)===e)}var ut=e=>e.localName===`textarea`||e.localName===`input`&&e.type!==`file`;function dt(e){let t=[];for(let n of e.split(`;`)){let e=n.indexOf(`:`);e>0&&t.push([n.slice(0,e).trim(),n.slice(e+1).trim()])}return t}function ft(e,t,n){return Math.min(Math.max(e,t),n)}function pt(e){if(!Number.isFinite(e)||Number.isInteger(e))return 0;let[t,n]=String(e).toLowerCase().split(`e`),r=(t.split(`.`)[1]??``).length;return Math.max(0,r-Number(n??0))}function mt(e,t){return Number(e.toFixed(Math.min(t,100)))}function ht(e,t){return Number((e/t).toPrecision(15))}function gt(e){return Number.isFinite(e.min)?e.min:0}function _t(e){return Math.max(pt(e.step),pt(gt(e)))}function vt(e){if(!Number.isFinite(e.max)||!(e.step>0))return e.max;let t=gt(e);return mt(t+Math.floor(ht(e.max-t,e.step))*e.step,_t(e))}function yt(e,t,n=Math.round){if(!(t.step>0))return e;let r=gt(t);return mt(r+n(ht(e-r,t.step))*t.step,_t(t))}function bt(e,t){return t.step>0?mt(ft(yt(e,t),t.min,vt(t)),_t(t)):ft(e,t.min,t.max)}function xt(e,t,n){if(!(n.step>0))return ft(e+t,n.min,n.max);let r=gt(n),i=ht(e-r,n.step);return mt(ft(r+((Number.isInteger(i)?i:t>0?Math.floor(i):Math.ceil(i))+t)*n.step,n.min,vt(n)),_t(n))}function St(e,t,n){return t.size===`large`?bt(ft(e+t.direction*(n.largeStep??n.step*10),n.min,n.max),n):t.size===`small`&&n.smallStep?xt(e,t.direction,{...n,step:n.smallStep}):xt(e,t.direction,n)}function Ct(e,t,{snap:n=!0,ease:r}={}){let i,a=t.snap?.threshold??0;if(n&&t.snap)for(let n of t.snap.points)Math.abs(n-e)<=a&&(i===void 0||Math.abs(n-e)<Math.abs(i-e))&&(i=n);if(i===void 0)return{value:bt(e,t),point:void 0};let o=ft(i,t.min,t.max);if(!r||!(a>0))return{value:o,point:o};let s=1-Math.abs(o-e)/a,c=r===!0?s:r(s);return{value:ft(e+(o-e)*c,t.min,t.max),point:o}}var wt=new Map;function Tt(e,t={}){let n=`${e??``}|${JSON.stringify(t)}`,r=wt.get(n);return r||(r=new Intl.NumberFormat(e,t),wt.set(n,r)),r}var Et=new WeakMap;function Dt(e){let t=Tt(void 0,e),n=Et.get(t);return n===void 0&&(n=t.resolvedOptions().maximumFractionDigits??0,Et.set(t,n)),n}function Ot(e,t){let n={...e};if(n.maximumFractionDigits===void 0&&n.maximumSignificantDigits===void 0){let r=pt(t)+(n.style===`percent`?-2:0);n.maximumFractionDigits=Math.max(n.minimumFractionDigits??0,r,Dt(e))}return n}function kt(e,t,n){if(e===null||!Number.isFinite(e))return``;if(typeof n==`function`)return n(e);let r=Tt(t,n),i=r.format(e);if(e<0&&!r.formatToParts(e).some(e=>e.type===`integer`)){let e=r.formatToParts(-3),t=e.findIndex(e=>e.type===`minusSign`);return`${e.slice(0,t+1).map(e=>e.value).join(``)}${i}`}return i}function At(e){let t=e.split(`/`).map(e=>e.trim()===``?NaN:Number(e));return t.every(Number.isFinite)?t:null}var Q={span:420,reach:1.15,in:360,release:220,run:1100,ramp:140,ringIn:120,peek:.08,tight:28,pull:.16,falloff:.45,haze:16,crest:22,trough:8,wake:14,split:2},jt=120,Mt=`#version 300 es
in vec2 aPos;
out vec2 vUV;
void main() {
  vUV = aPos * 0.5 + 0.5;
  vUV.y = 1.0 - vUV.y;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`,Nt=`#version 300 es
precision highp float;
in vec2 vUV;
out vec4 outColor;
uniform sampler2D uPage;
uniform vec2  uRes;     // the field, CSS px
uniform float uDpr;
uniform vec2  uO;       // the point, CSS px from the field's top left
uniform float uSpan;    // the length the lean is measured by, CSS px
uniform float uReach;   // where the field ends, CSS px from the point
uniform float uScale;   // 0..1, how hard the page moves, by the span
uniform float uGather;  // 0..1, pull towards the point (a lean its caller drives: up to 2)
uniform float uHaze;    // 0..1, how much the gather softens
uniform float uFront;   // the crest, CSS px from the point
uniform float uWidth;   // crest half-width, CSS px
uniform float uRing;    // 0..1, ripple strength (fades as it travels)
uniform vec2  uLean;    // the pull at the point, and the share of the span it fades over
uniform vec4  uWave;    // the haze, the crest, the trough and the wake, CSS px
uniform float uSplit;   // how far apart the colours are read at the crest, CSS px
uniform vec4  uKeep;    // what is left as it is: its centre and its half size, CSS px (no size: nothing is)
uniform float uKeepR;   // its corner radius, CSS px
uniform float uKeepSoft; // how far in from its edge the picture fades out, CSS px (0: at the edge)

vec4 page(vec2 p, float lod) {
  return textureLod(uPage, clamp(p / uRes, vec2(0.0), vec2(1.0)), lod);
}

vec4 soft(vec2 p, float r) {
  if (r < 0.4) return page(p, 0.0);
  float lod = max(0.0, log2(r * uDpr / 5.0));
  vec4 acc = page(p, lod);
  for (int i = 1; i < 16; i++) {
    float fi = float(i);
    float a = fi * 2.39996;
    acc += page(p + vec2(cos(a), sin(a)) * sqrt(fi / 16.0) * r, lod);
  }
  return acc / 16.0;
}

void main() {
  vec2 px = vUV * uRes;
  vec2 d = px - uO;
  float dist = length(d);
  vec2 dir = dist > 0.001 ? d / dist : vec2(0.0);
  // The field ends where nothing is moved any more: past it the page itself shows.
  float within = 1.0 - smoothstep(0.6 * uReach, uReach, dist);

  // Gather: read further out near the point, so the page there is drawn in towards it. The
  // softening rings it: the point is where something is about to stand, and the blur comes in around it.
  float near = exp(-dist / (uLean.y * uSpan));
  vec2 move = d * uGather * uLean.x * near;
  float blur = uHaze * uWave.x * uScale * near * near * smoothstep(48.0, 48.0 + 0.22 * uSpan, dist);

  // The crest pushes the page on as it passes and a weaker trough behind it pulls back, so the
  // surface ripples and springs flat. It runs out of the point, every way alike.
  float u = (dist - uFront) / uWidth;
  float crest = exp(-u * u);
  float trough = exp(-pow(abs((u + 2.6) / 1.4), 2.0));
  move -= dir * (crest * uWave.y - trough * uWave.z) * uRing * uScale;
  // Heaviest just behind the crest, easing out ahead of it and over a longer run behind.
  blur += uWave.w * uScale * uRing * exp(-pow(abs((u * 0.5 + 0.2) / 0.9), 2.0));

  move *= within;
  blur *= within;

  // The picture shows only where it differs from the page under it.
  float shown = smoothstep(0.2, 1.2, length(move) + blur);
  // What was pressed is left as it is, live: the page leans in around it.
  if (uKeep.z > 0.0) {
    vec2 q = abs(px - uKeep.xy) - uKeep.zw + uKeepR;
    // (A box of room around what was pressed lets the picture go softly, over its room: light
    // that reaches past the glass, a lit thumb's halo, fades there and is not cut off on a line.)
    shown *= smoothstep(-0.5 - uKeepSoft, 0.5, length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uKeepR);
  }
  // Where it does not show, the picture is not read at all. (Only this: the lines above stay as
  // they are written. Keeping the ripple's own lines for when a ripple runs would spare three
  // exponentials a pixel, and the compiler then rounds one value in two million another way.)
  if (shown <= 0.0) {
    outColor = vec4(0.0);
    return;
  }

  vec2 sp = px + move;
  vec4 col = soft(sp, blur);

  // A hairline of colour either side of the crest, as soft as the page around it.
  float split = crest * uRing * uSplit * uScale * within;
  if (split > 0.3) {
    float lod = max(0.0, log2(blur * uDpr / 5.0));
    col.r = page(sp + dir * split, lod).r;
    col.b = page(sp - dir * split, lod).b;
  }

  outColor = vec4(col.rgb * shown, shown);
}`,Pt=.19;function Ft(e,t,n,r){let i=r=>r*e*Math.exp(-r/n)+t*Math.exp(-2*r/n);if(e*n/Math.E+t*Math.exp(-96/n)<Pt)return 0;if(i(r)>=Pt)return r;let a=Math.min(n,r);if(i(a)<Pt)return a;let o=r;for(let e=0;e<24;e++){let e=(a+o)/2;i(e)>=Pt?a=e:o=e}return o}var It,Lt=!1,Rt;function zt(){if(Rt!==void 0)return Rt;Rt=null;let e=document.createElement(`canvas`);e.width=e.height=1;let t=e.getContext(`webgl2`,{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,stencil:!1}),n=document.createElement(`canvas`),r=n.getContext(`2d`);if(!t||!r)return null;let i=t.getExtension(`KHR_parallel_shader_compile`),a=(e,n)=>{let r=t.createShader(e);return r?(t.shaderSource(r,n),t.compileShader(r),r):null},o=a(t.VERTEX_SHADER,Mt),s=a(t.FRAGMENT_SHADER,Nt),c=t.createProgram();return!o||!s||!c?null:(t.attachShader(c,o),t.attachShader(c,s),t.linkProgram(c),t.flush(),e.addEventListener(`webglcontextlost`,()=>{Yt?.end(),It=Rt=Lt?null:void 0}),Rt={canvas:e,gl:t,picture:n,ctx:r,program:c,shaders:[o,s],finished:()=>!i||!!t.getProgramParameter(c,i.COMPLETION_STATUS_KHR)},Rt)}function Bt(){if(It!==void 0)return It;It=null;let e=zt();if(!e)return null;let{canvas:t,gl:n,picture:r,ctx:i,program:a}=e;if(!n.getProgramParameter(a,n.LINK_STATUS)){for(let t of e.shaders)n.getShaderParameter(t,n.COMPILE_STATUS)||console.warn(`[liquid-glass] gather shader failed to compile`,n.getShaderInfoLog(t));return null}n.useProgram(a),n.bindBuffer(n.ARRAY_BUFFER,n.createBuffer()),n.bufferData(n.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),n.STATIC_DRAW);let o=n.getAttribLocation(a,`aPos`);n.enableVertexAttribArray(o),n.vertexAttribPointer(o,2,n.FLOAT,!1,0,0),n.uniform1i(n.getUniformLocation(a,`uPage`),0);let s={};for(let e of[`uRes`,`uDpr`,`uO`,`uSpan`,`uReach`,`uScale`,`uGather`,`uHaze`,`uFront`,`uWidth`,`uRing`,`uLean`,`uWave`,`uSplit`,`uKeep`,`uKeepR`,`uKeepSoft`])s[e]=n.getUniformLocation(a,e);return t.setAttribute(`aria-hidden`,`true`),t.setAttribute(`data-glass-skip`,``),t.setAttribute(`data-glass-gather`,``),t.style.cssText=`position:fixed;z-index:2147482999;pointer-events:none;margin:0`,It={canvas:t,gl:n,at:s,tex:null,tw:0,th:0,picture:r,ctx:i},It}var Vt={wait:2e3,again:100,calm:1e3,most:4e3},Ht=[`pointermove`,`pointerdown`,`touchmove`,`wheel`,`scroll`,`keydown`];function Ut(e,t=0){let n=0,r=0,i=0,a=performance.now(),o=new AbortController,s=()=>{window.clearTimeout(n),r&&cancelIdleCallback(r),o.abort()},c=t=>{if(document.hidden)return addEventListener(`visibilitychange`,u,{once:!0,signal:o.signal});let n=performance.now();e((!t||t.timeRemaining()>20||n-i>Vt.most)&&n-a>Vt.calm)?l(Vt.again):s()},l=e=>{n=window.setTimeout(()=>{typeof requestIdleCallback==`function`?r=requestIdleCallback(c,{timeout:2e3}):c()},e)},u=()=>{i=performance.now()+t,l(t)};for(let e of Ht)addEventListener(e,()=>void(a=performance.now()),{capture:!0,passive:!0,signal:o.signal});return u(),s}function Wt({gl:e,tex:t}){t||(e.bindTexture(e.TEXTURE_2D,e.createTexture()),e.texStorage2D(e.TEXTURE_2D,1,e.RGBA8,1,1)),e.viewport(0,0,1,1),e.drawArrays(e.TRIANGLES,0,3),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT),e.flush()}function Gt(){return Ut(e=>{if(It!==void 0||matchMedia(`(prefers-reduced-motion: reduce)`).matches)return!1;let t=zt();if(!t)return!1;if(!e||!t.finished())return!0;let n=Bt();return n&&Wt(n),!1},Vt.wait)}var Kt=null,qt=[`scroll`,`load`,`input`,`change`,`toggle`,`pointerover`,`pointerdown`,`focusin`,`focusout`,`keydown`,`animationstart`,`transitionrun`,`fullscreenchange`];function Jt(e,t,n){let r=e=>{let r=e instanceof Element?e:e instanceof Node?e.parentElement:null;for(;r;r=r.parentElement)if(r===t||n(r))return!1;return!0},i=e=>e.some(e=>e.type===`attributes`&&e.attributeName?.startsWith(`data-glass`)||e.type===`childList`&&[...e.addedNodes,...e.removedNodes].every(e=>e instanceof Element&&e.hasAttribute(`data-glass-skip`))?!1:r(e.target)),a=new AbortController,o=()=>{s.disconnect(),a.abort(),Kt===c&&(Kt=null)},s=new MutationObserver(e=>void(i(e)&&o())),c={key:e,keep:t,fresh:()=>!i(s.takeRecords()),drop:o};s.observe(document.documentElement,{subtree:!0,childList:!0,characterData:!0,attributes:!0});for(let e of qt)addEventListener(e,e=>void(r(e.target)&&o()),{capture:!0,passive:!0,signal:a.signal});document.fonts?.addEventListener(`loadingdone`,o,{signal:a.signal}),Kt=c}var Yt=null,Xt=1e4,Zt=()=>{};function Qt(){Zt(),It&&(Zt=Ut(e=>!It||Yt||Kt?!1:!e||(It.gl.deleteTexture(It.tex),It.tex=null,It.canvas.height=1,!1),Xt))}var $t=e=>e*e*(3-2*e);function en(e,t,n,r,i){if(!tn())return null;let a=fe(),o=Bt();if(!a||!o)return null;let{canvas:s,gl:c,at:l,picture:u,ctx:d}=o,f=Math.max(120,t.span??Q.span),p=f*Q.reach,m=Math.max(0,Math.floor(e.x-p)),h=Math.max(0,Math.ceil(t.above??0),Math.floor(e.y-p)),g=Math.min(innerWidth,Math.ceil(e.x+p)),_=Math.min(innerHeight,Math.ceil(e.y+p)),v=g-m,y=_-h;if(v<8||y<8)return null;let b=Math.min(2,devicePixelRatio||1),x=Yt?.gather??0;Yt?.end();let S=e=>e.hasAttribute(`data-glass-skip`)||!!t.skip?.(e),C=!1,T=()=>{C||i?.(),C=!0,Kt?.drop()},E=()=>{C=!1,d.setTransform(b,0,0,b,0,0),d.fillStyle=ce(document.body),d.fillRect(0,0,v,y),w(d,document.body,{origin:{left:m,top:h},region:{left:m,top:h,right:g,bottom:_},skip:S,onStale:T}),c.texSubImage2D(c.TEXTURE_2D,0,0,0,c.RGBA,c.UNSIGNED_BYTE,u),c.generateMipmap(c.TEXTURE_2D)},D=()=>document.getAnimations().some(e=>{if(e.playState!==`running`)return!1;let t=e.effect?.target;if(!t)return!1;for(let e=t;e;e=e.parentElement)if(S(e))return!1;let n=t.getBoundingClientRect();return n.width>0&&n.height>0&&n.right>m&&n.left<g&&n.bottom>h&&n.top<_}),O=Math.round(v*b),ee=Math.round(y*b);for(let e of[u,s])e.width!==O&&(e.width=O),e.height!==ee&&(e.height=ee);s.style.left=`${m}px`,s.style.top=`${h}px`,s.style.width=`${v}px`,s.style.height=`${y}px`,c.viewport(0,0,s.width,s.height),c.activeTexture(c.TEXTURE0);let k=[m,h,v,y,b,scrollX,scrollY,ce(document.body)].join(),A=!i&&!!o.tex&&Kt?.key===k&&Kt.keep===t.keep&&Kt.fresh()&&!D();Kt?.drop(),!o.tex||o.tw!==u.width||o.th!==u.height?(o.tex&&c.deleteTexture(o.tex),o.tex=c.createTexture(),c.bindTexture(c.TEXTURE_2D,o.tex),c.texParameteri(c.TEXTURE_2D,c.TEXTURE_WRAP_S,c.CLAMP_TO_EDGE),c.texParameteri(c.TEXTURE_2D,c.TEXTURE_WRAP_T,c.CLAMP_TO_EDGE),c.texParameteri(c.TEXTURE_2D,c.TEXTURE_MAG_FILTER,c.LINEAR),c.texParameteri(c.TEXTURE_2D,c.TEXTURE_MIN_FILTER,c.LINEAR_MIPMAP_LINEAR),c.texStorage2D(c.TEXTURE_2D,Math.floor(Math.log2(Math.max(u.width,u.height)))+1,c.RGBA8,u.width,u.height),o.tw=u.width,o.th=u.height):c.bindTexture(c.TEXTURE_2D,o.tex),A||E(),i&&!C&&!D()&&![...document.querySelectorAll(`video, canvas`)].some(e=>e!==s&&!t.keep?.contains(e)&&!e.closest(`[data-glass-skip]`))&&Jt(k,t.keep,S);let j=performance.now(),M=W(f/600,.25,1),N=.5*p/Math.sqrt(Q.tight);c.uniform2f(l.uRes,v,y),c.uniform1f(l.uDpr,b),c.uniform2f(l.uO,e.x-m,e.y-h),c.uniform1f(l.uSpan,f),c.uniform1f(l.uReach,p),c.uniform1f(l.uScale,M),c.uniform1f(l.uWidth,N);let te=Q.pull,P=Q.falloff*f,F=(t.haze??Q.haze)*M;c.uniform2f(l.uLean,te,Q.falloff),c.uniform4f(l.uWave,t.haze??Q.haze,Q.crest,Q.trough,Q.wake),c.uniform1f(l.uSplit,Q.split);let ne=t.keep&&parseFloat(getComputedStyle(t.keep).borderTopLeftRadius)||0,I=Math.max(0,t.soft??0),L=``,R=()=>{let e=t.keep?.getBoundingClientRect(),n=e?`${e.left},${e.top},${e.width},${e.height}`:``;if(!e||n===L)return;L=n,c.uniform4f(l.uKeep,e.left+e.width/2-m,e.top+e.height/2-h,e.width/2,e.height/2),c.uniform1f(l.uKeepR,Math.min(e.width/2,e.height/2,ne));let r=t.keep instanceof HTMLElement&&t.keep.offsetWidth?e.width/t.keep.offsetWidth:1;c.uniform1f(l.uKeepSoft,I*r)};c.uniform4f(l.uKeep,0,0,0,0),c.uniform1f(l.uKeepR,0),c.uniform1f(l.uKeepSoft,0),R();let re=performance.now(),z=!1,B=()=>{},V=()=>{z||(z=!0,B(),removeEventListener(`scroll`,H,{capture:!0}),removeEventListener(`resize`,V),s.remove(),Yt===ie&&(Yt=null),i||Qt())},H=()=>{r?.()||V()},ie={end:V,gather:x};Yt=ie;let ae=!0;return addEventListener(`scroll`,H,{capture:!0,passive:!0}),addEventListener(`resize`,V),c.clearColor(0,0,0,0),c.clear(c.COLOR_BUFFER_BIT),document.body.appendChild(s),B=a.drive(()=>{if(z)return!1;let i=performance.now();r?.()||(C?E():i-j>=jt&&(j=i,D()&&E())),t.keep?.isConnected&&!r?.()&&R();let a=n(i-re,x,p);if(!a)return V(),!1;ie.gather=a.gather;let o=a.ring>0?p:Ft(Math.abs(a.gather)*te,Math.abs(a.haze)*F,P,p);if(o<=0)return ae||(ae=!0,c.clearColor(0,0,0,0),c.clear(c.COLOR_BUFFER_BIT)),!0;ae=!1,c.uniform1f(l.uGather,a.gather),c.uniform1f(l.uHaze,a.haze),c.uniform1f(l.uFront,a.front),c.uniform1f(l.uRing,a.ring),c.clearColor(0,0,0,0),c.clear(c.COLOR_BUFFER_BIT);let u=Math.max(0,Math.floor((e.x-m-o-1)*b)),d=Math.min(s.width,Math.ceil((e.x-m+o+1)*b)),f=Math.max(0,Math.floor((e.y-h-o-1)*b)),g=Math.min(s.height,Math.ceil((e.y-h+o+1)*b)),_=d-u<s.width||g-f<s.height;return _&&(c.enable(c.SCISSOR_TEST),c.scissor(u,s.height-g,Math.max(0,d-u),Math.max(0,g-f))),c.drawArrays(c.TRIANGLES,0,3),_&&c.disable(c.SCISSOR_TEST),!0}),{end:V,canvas:s}}function tn(){return typeof window>`u`||document.hidden||matchMedia(`(prefers-reduced-motion: reduce)`).matches||!fe()?!1:(Lt=!0,!!Bt())}function nn(e,t={}){let n=1,r=en(e,t,(e,t,r)=>{if(e<Q.in){let r=e/Q.in;return n=t+(1-t)*$t(r)*r,{gather:n,haze:n,front:0,ring:0}}let i=e-Q.in,a=W(i/Q.run);if(a>=1)return null;let o=n*Math.max(0,1-i/Q.release)**2;return{gather:o,haze:o,front:(Q.peek+(1-Q.peek)*(1-(1-a)**2.4))*r,ring:(1-a)**1.2*$t(W(i/Q.ramp))*$t(W(i/Q.ringIn))}});return r&&r.end}var rn=()=>{let e=zt();return!e||e.finished()},an=2;function on(e,t={}){let n=0,r=0,i=0,a=0,o=!1,s=en(e,t,(e,t,o)=>({gather:n,haze:r,front:i*o,ring:a}),()=>o);return s&&{lean:(e,t=e)=>{n=W(e,0,an),r=W(t)},ripple:(e,t)=>{i=W(e),a=W(t,0,an)},still:()=>void(o=!0),end:s.end,canvas:s.canvas}}var sn={colorful:{colors:[[255,201,21],[126,196,255],[180,40,230],[235,100,160],[255,176,122],[154,160,255],[127,217,238]],ahead:[255,122,182],behind:[90,190,255]},green:{colors:[[53,186,0],[140,235,90],[0,196,110],[190,250,130],[40,160,60],[110,225,160],[90,210,40]],ahead:[196,255,120],behind:[0,150,70]},ocean:{colors:[[40,120,255],[90,200,255],[20,80,200],[120,230,240],[60,150,255],[150,180,255],[0,180,220]],ahead:[150,230,255],behind:[30,70,220]},sunset:{colors:[[255,140,60],[255,90,120],[255,200,80],[240,70,90],[255,170,120],[220,90,200],[255,120,80]],ahead:[255,220,120],behind:[200,60,160]},mono:{colors:[[240,240,245],[200,205,215],[255,255,255],[170,175,190],[225,228,235],[190,195,205],[245,245,250]],ahead:[255,255,255],behind:[160,165,180]}},cn={colorful:{colors:[[255,186,0],[70,160,255],[180,40,230],[235,90,150],[255,140,80],[120,110,255],[40,190,220]],ahead:[235,90,150],behind:[70,160,255]},green:{colors:[[53,186,0],[40,160,60],[0,196,110],[90,210,40],[0,150,70],[60,200,120],[70,180,20]],ahead:[53,186,0],behind:[0,150,70]},ocean:{colors:[[40,120,255],[20,80,200],[60,150,255],[0,140,220],[30,70,220],[90,130,255],[0,160,230]],ahead:[60,150,255],behind:[30,70,220]},sunset:{colors:[[255,140,60],[255,90,120],[240,150,40],[240,70,90],[255,120,80],[220,90,200],[235,100,60]],ahead:[255,140,60],behind:[200,60,160]},mono:{colors:[[150,154,162],[120,124,134],[175,178,186],[105,109,118],[140,144,152],[165,168,176],[128,132,140]],ahead:[175,178,186],behind:[100,104,112]}};function ln(e){for(let t in sn)if(sn[t]===e)return cn[t];return e}var un={colour:.6,blur:.35,trail:.5};function dn(e){let t={...e};return t.strength*=un.colour,t.rimStrength*=un.colour,t.hairlineOpacity*=un.colour,t.gatherGlow*=un.colour,t.blur*=un.blur,t.blurBehind*=un.trail,(e.palette===sn.mono||e.palette===cn.mono)&&(t.hairlineOpacity=0),t.palette=ln(e.palette),t}function fn(e){let t={type:e,anticipation:.5,travel:2.28,launchGap:0,linger:-.35,rimFade:3.03,returnSpeed:1.45,pull:24,inhale:56,gatherGlow:.33,gatherDots:1,amplitude:34,lensWidth:150,aberration:.78,swell:22,blur:18,blurAhead:90,blurBehind:240,lead:130,tail:300,strength:.92,rimWidth:14,rimUnevenness:1,rimStrength:.82,rimSoftness:343,cornerRadius:62,rimPulse:.6,hairlineWidth:1.5,hairlineOpacity:.9,hairlineWhite:.95,hairlineLinger:.47,hairlineFade:3,orientation:.5,particleCount:64,particleSize:1.8,particleReach:150,particleFlight:30,particleGap:24,particleLife:2.19,particleSpread:1,palette:sn.colorful};return e===`center`?{...t,anticipation:.25,travel:3.43,rimFade:2.51,hairlineLinger:.96,strength:.6,rimStrength:.6,aberration:0,gatherGlow:0,gatherDots:0,particleCount:89,particleLife:3.93,particleSpread:.64,palette:sn.green,cornerRadius:48,pull:14.4,inhale:33.6,amplitude:20.4,lensWidth:90,swell:13.2,blur:10.8,blurAhead:54,blurBehind:144,lead:78,tail:180,rimSoftness:205.8,particleReach:90,particleFlight:18,particleGap:11}:t}function pn(e){return e.anticipation+Math.max(e.travel*.6,e.linger+e.rimFade,e.linger+e.hairlineLinger+e.hairlineFade,e.particleLife)}function mn(e,t,n,r){let i=(e,t,n)=>{let r=1-e;return 3*r*r*e*t+3*r*e*e*n+e*e*e};return a=>{if(a<=0)return 0;if(a>=1)return 1;let o=0,s=1;for(let t=0;t<24;t++){let t=(o+s)/2;i(t,e,n)<a?o=t:s=t}return i((o+s)/2,t,r)}}var hn=mn(.22,1,.36,1),gn=[.22,1,.36,1],_n=hn;function vn(e){let t=e.easeX1??.22,n=e.easeY1??1,r=e.easeX2??.36,i=e.easeY2??1;return t===.22&&n===1&&r===.36&&i===1?hn:((t!==gn[0]||n!==gn[1]||r!==gn[2]||i!==gn[3])&&(gn=[t,n,r,i],_n=mn(Math.min(Math.max(t,0),1),n,Math.min(Math.max(r,0),1),i)),_n)}var yn=mn(.42,0,.58,1),$=(e,t,n)=>{let r=Math.min(Math.max((n-e)/(t-e),0),1);return r*r*(3-2*r)};function bn(){return{ox:0,oy:0,tilt:0,spine:0,radius:0,moved:0,squash:1,time:0,energy:0,swell:0,width:0,height:0,gravity:0,glow:0,clearRadius:0,hairClearRadius:0,rim:0,sparkle:0,flying:0,launched:!1,hasCleared:!1,ring:!1,sideways:!1,hold:0}}var xn=1.4,Sn=.22,Cn=.5,wn=100,Tn=.45,En=.2,Dn=.55;function On(e,t,n,r,i,a,o){let s=pn(i),c=Math.min(Math.max(e,0),1)*s,l=c-i.anticipation,u=$(0,Math.max(i.anticipation,.001),c),d=Math.min(Math.max(l/i.travel,0),1),f=vn(i)(d),p=i.type===`center`,m=i.type===`horizontal`,h=p?1:xn,g=t.x+t.w/2,_=t.y+t.h/2,v=Math.min(t.w,t.h)/2,y=m?t.h:t.w,b=p?0:Math.max(0,y/2-v),x=m?Math.PI/2:0,S=Math.cos(x),C=Math.sin(x),w=0;if(!p&&a){let e=m?a.y-_:a.x-g;w=Math.min(Math.max(e/Math.max(y/2,1),-1),1)}let T=w*y/2*i.orientation,E=w*i.orientation*Tn,D=x+E,O=$(0,.45,f),ee=Math.cos(D),k=Math.sin(D),A=0;for(let e=0;e<4;e++){let t=(e&1?n:0)-g-T*S,i=(e&2?r:0)-_-T*C;A=Math.max(A,Math.hypot((ee*t+k*i)*h,-k*t+ee*i))}let j=A+(i.swell+60)*h,M=1-$(En,Dn,d),N=v+Math.max(i.launchGap,0),te=l<0?N+i.inhale*(1-u):N+(j+wn-N)*f,P=Math.min(Cn*Math.max(i.gatherGlow,0),1),F=v-i.rimSoftness,ne=A+(i.rimSoftness+i.swell)*h,I=o??bn(),L=$(0,.1,f);return I.ox=g+T*L*S,I.oy=_+T*L*C,I.tilt=x+E*L,I.spine=b*(1-O),I.radius=te,I.moved=f,I.squash=1+(h-1)*$(0,.5,f),I.time=c,I.energy=$(0,.05,d)*M,I.swell=i.swell*$(0,.3,f),I.width=n,I.height=r,I.gravity=i.pull*u*(1-$(0,Sn,l)),I.glow=l<0?P*u:(P+(1-P)*$(0,.07,d))*M,I.clearRadius=F+(ne-F)*yn((l-i.linger)/Math.max(i.rimFade,.01)),I.hairClearRadius=F+(ne-F)*yn((l-i.linger-i.hairlineLinger)/Math.max(i.hairlineFade,.01)),I.rim=i.rimStrength*$(0,.1,d)*(1-$(.9,1,c/s)),I.sparkle=$(0,Math.max(i.anticipation,.001)*.35,c),I.flying=Math.max(l,0),I.launched=l>0,I.hasCleared=te>j,I.ring=p,I.sideways=m,I.hold=p?v:0,I}var kn=new Float32Array(21),An=(e,t,n)=>{let r=Math.sin(e*t+n)*43758.5453;return r-Math.floor(r)};function jn(e,t,n,r,i){let a=4*(Math.max(t/2-r,0)+Math.max(n/2-r,0)+.5*Math.PI*r),o=kn;for(let t=0;t<7;t++){let n=An(t,12.9898,1.3),r=An(t,78.233,4.1),s=An(t,39.425,2.7),c=a*(t+.35*n)/7+e*(-22+44*r)*(1+2*i),l=a/7*(.2+.25*s),u=(.25+.3*i)*Math.sin(e*(1.1+1.2*n)*(1+i)+t*2.4);o[t*3]=c,o[t*3+1]=l,o[t*3+2]=(.2+2.6*r)*(1+u)}return o}var Mn=.22,Nn=.3,Pn=(e,t,n)=>{let r=Math.sin(e*12.9898+t*78.233+n*37.719)*43758.5453;return r-Math.floor(r)};function Fn(e){let t=[];for(let n=0;n<Math.round(e.particleCount);n++){let r=n+1,i=e=>r*e%1,a=i(.5497004779);t.push({index:r,column:(i(.7548776662)*2-1)*.92,heading:i(.7548776662)*2*Math.PI,pace:.35+.72*Math.sqrt(i(.8191725134)),drift:15+50*i(.6710436067),sway:3+11*i(.4142135624),swayRate:2.5+3.5*i(.7320508076),twinkleRate:8+12*i(.2360679775),phase:i(.6180339887)*2*Math.PI,life:e.particleLife*(.4+.6*i(.6457513111)),size:e.particleSize*(.55+.45*a*a),brightness:.3+.7*i(.6055512755),hop:.16+.14*i(.1231056256),hopOffset:i(.472135955)})}return t}function In(e,t,n,r,i={x:0,y:0,a:0}){let a=.5+.5*Math.sin(t.time*e.twinkleRate+e.phase),o=e.brightness*(.7+.3*a),s=Math.min(Math.max(r.particleSpread,0),1),c=n.x+n.w/2,l=n.y+n.h/2;if(!t.launched){let a=t.time/e.hop+e.hopOffset,s=Math.floor(a),u=a-s,d=$(0,.25,u)*(1-$(.55,1,u)),f=1-$(r.anticipation*.75,r.anticipation,t.time),p=t.sparkle*d*f*o*r.gatherDots;if(t.ring){let t=Pn(e.index,s,1)*2*Math.PI,a=Math.min(n.w,n.h)/2+r.particleGap+r.particleFlight,o=a+Math.max(r.particleReach-a,0)*Pn(e.index,s,2)-r.particleFlight*u*u;return i.x=c+Math.cos(t)*o,i.y=l+Math.sin(t)*o,i.a=p,i}let m=(t.sideways?n.h:n.w)/2,h=(t.sideways?n.w:n.h)/2,g=(Pn(e.index,s,1)*2-1)*(m+24),_=r.particleGap+r.particleFlight,v=_+Math.max(r.particleReach-_,0)*Pn(e.index,s,2),y=Math.min(n.w,n.h)/2,b=h+v,x=Math.min(Math.max(g,-m+y),m-y),S=t.sideways?c+b:c+g,C=t.sideways?l+g:l-b,w=(t.sideways?c+h:c+x)-S,T=(t.sideways?l+x:l-h)-C,E=Math.max(Math.hypot(w,T),1),D=r.particleFlight*u*u;return i.x=S+w/E*D,i.y=C+T/E*D,i.a=p,i}let u=(1-$(e.life*.55,e.life,t.flying))*o,d=e.sway*Math.sin(e.swayRate*t.flying+e.phase)*Math.min(t.flying/.25,1);if(t.ring){let r=Math.min(n.w,n.h)/2,a=r+((t.radius-r)*e.pace+e.drift*t.flying)*s,o=Math.cos(e.heading),c=Math.sin(e.heading);return i.x=t.ox+o*a-c*d,i.y=t.oy+c*a+o*d,i.a=u,i}let f=Math.min(n.w,n.h)/2,p=1+Mn*t.moved*e.pace*s,m=e.column*(t.sideways?n.h:n.w)/2*p+d,h=(f+(t.radius-f)*e.pace*s)*(1-Nn*e.column*e.column)+e.drift*t.flying*s,g=Math.cos(t.tilt),_=Math.sin(t.tilt);return i.x=t.ox+g*m+_*h,i.y=t.oy+_*m-g*h,i.a=u,i}function Ln(e){let t=e=>{let t=e/255;return t<=.04045?t/12.92:((t+.055)/1.055)**2.4},[n,r,i]=[t(e[0]),t(e[1]),t(e[2])],a=Math.cbrt(.4122214708*n+.5363325363*r+.0514459929*i),o=Math.cbrt(.2119034982*n+.6806995451*r+.1073969566*i),s=Math.cbrt(.0883024619*n+.2817188376*r+.6299787005*i);return[.2104542553*a+.793617785*o-.0040720468*s,1.9779984951*a-2.428592205*o+.4505937099*s,.0259040371*a+.7827717662*o-.808675766*s]}var Rn=`#version 300 es
in vec2 aPos;
out vec2 vUv;
void main() {
  vUv = aPos * 0.5 + 0.5;
  gl_Position = vec4(aPos, 0.0, 1.0);
}`,zn=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform vec2 uStep;
uniform float uSigma;
out vec4 outColor;
void main() {
  float r = ceil(uSigma * 3.0);
  vec4 acc = vec4(0.0);
  float wsum = 0.0;
  for (float i = -48.0; i <= 48.0; i += 1.0) {
    if (abs(i) > r) continue;
    float w = exp(-0.5 * i * i / (uSigma * uSigma));
    acc += texture(uTex, vUv + uStep * i) * w;
    wsum += w;
  }
  outColor = acc / wsum;
}`,Bn=`#version 300 es
precision highp float;
in vec2 vUv;
uniform sampler2D uTex;
uniform float uLod;
out vec4 outColor;
void main() { outColor = textureLod(uTex, vUv, uLod); }`,Vn=`#version 300 es
precision highp float;
uniform vec2 uSize;
uniform vec2 uPx;
uniform float uF[19];
uniform sampler2D uC0;
uniform sampler2D uC1;
uniform sampler2D uC2;
uniform sampler2D uR0;
uniform sampler2D uR1;
uniform sampler2D uR2;
uniform int uContent;
uniform int uRevealed;
uniform int uLens;
uniform int uLive;
uniform int uSame;
uniform int uRound;
uniform float uFloor;
uniform float uRelease;
uniform float uAmplitude;
uniform float uLensWidth;
uniform float uAberration;
uniform float uBlur;
uniform float uBlurAhead;
uniform float uBlurBehind;
uniform float uNear;
uniform vec3 uPal[9];
uniform int uPalCount;
uniform vec3 uAhead;
uniform vec3 uBehind;
uniform float uLead;
uniform float uTail;
uniform float uStrength;
uniform float uRimWidth;
uniform float uRimSoftness;
uniform float uCorner;
uniform float uUneven;
uniform float uPulse;
uniform float uHairW;
uniform float uHairO;
uniform float uHairWhite;
uniform float uLight;
uniform vec3 uLumps[7];
out vec4 outColor;

const float coverZone = ${60 .toFixed(1)};
const float PI = 3.14159265;

struct Field { float d; vec2 n; vec2 q; vec2 raw; float g; };

float heldAt(vec2 p) {
  if (uF[16] <= 0.0) return 1.0;
  return smoothstep(uF[16] * 0.9, uF[16] * 1.8, length(p - vec2(uF[0], uF[1])));
}

Field fieldAt(vec2 p) {
  vec2 raw = p - vec2(uF[0], uF[1]);
  float cs = cos(uF[14]), sn = sin(uF[14]);
  vec2 q = vec2(cs * raw.x + sn * raw.y, -sn * raw.x + cs * raw.y);
  float spine = uF[2], radius = uF[3], squash = uF[4], time = uF[5], swell = uF[7];
  float mx = q.x * squash;
  vec2 v = vec2(max(abs(mx) - spine, 0.0), q.y);
  float l = max(length(v), 1e-3);
  vec2 grad = vec2(v.x * sign(q.x) * squash, v.y) / l;
  float g = max(length(grad), 1e-3);
  float bend;
  if (uF[15] > 0.5) {
    float a = atan(q.y, q.x);
    bend = 0.62 * sin(2.0 * a + time * 1.1) + 0.38 * sin(3.0 * a - time * 1.5 + 1.7);
  } else {
    float s = mx * 0.0058;
    bend = 0.62 * sin(s + time * 1.1) + 0.38 * sin(s * 2.1 - time * 1.5 + 1.7);
  }
  vec2 n = grad / g;
  Field o;
  o.d = (l - radius) / g + swell * bend;
  o.n = vec2(cs * n.x - sn * n.y, sn * n.x + cs * n.y);
  o.q = q;
  o.raw = raw;
  o.g = g;
  return o;
}

/* The progressive blur, as the stacked blurred copies: near over sharp, far
   over that, each taking over where the last ends.

   Every read names its level. These calls sit inside branches that differ
   from one pixel to the next, where the derivatives a plain texture() picks
   its mip level from are undefined: along each branch's boundary it would
   read a far smaller level, and draw the boundary as a thin dotted line. */
vec3 side(sampler2D a, sampler2D b, sampler2D c, vec2 s, float tn, float tf) {
  vec2 uv = clamp(s, vec2(0.5), uSize - 0.5) / uSize;
  vec3 col = textureLod(a, uv, 0.0).rgb;
  if (tn > 0.0) col = mix(col, textureLod(b, uv, 0.0).rgb, tn);
  if (tf > 0.0) col = mix(col, textureLod(c, uv, 0.0).rgb, tf);
  return col;
}

const vec3 spectrum[5] = vec3[5](
  vec3(0.571, 0.0, 0.0), vec3(0.343, 0.206, 0.0), vec3(0.086, 0.588, 0.086), vec3(0.0, 0.206, 0.343), vec3(0.0, 0.0, 0.571)
);

vec3 lensed(int which, vec2 s, vec2 split, float tn, float tf) {
  if (dot(split, split) < 0.0625) {
    return which == 0 ? side(uC0, uC1, uC2, s, tn, tf) : side(uR0, uR1, uR2, s, tn, tf);
  }
  vec3 o = vec3(0.0);
  for (int i = 0; i < 5; i++) {
    float along = float(i) / 4.0 * 2.0 - 1.0;
    vec3 c = which == 0 ? side(uC0, uC1, uC2, s + split * along, tn, tf) : side(uR0, uR1, uR2, s + split * along, tn, tf);
    o += c * spectrum[i];
  }
  return o;
}

float continuousRectSDF(vec2 p, vec2 halfSize, float radius) {
  float a = min(radius * 1.528665, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - (halfSize - a);
  if (q.x <= 0.0 || q.y <= 0.0) return max(abs(p.x) - halfSize.x, abs(p.y) - halfSize.y);
  const float n = 3.26;
  vec2 u = q / a;
  float norm = pow(pow(u.x, n) + pow(u.y, n), 1.0 / n);
  vec2 gg = pow(u / max(norm, 1e-4), vec2(n - 1.0));
  return (norm - 1.0) * a / max(length(gg), 1e-3);
}

/* The area's edge: the continuous corners of an iOS screen, or the circular
   ones CSS draws. */
float edgeSDF(vec2 p, vec2 halfSize, float radius) {
  if (uRound == 0) return continuousRectSDF(p, halfSize, radius);
  float r = min(radius, min(halfSize.x, halfSize.y));
  vec2 q = abs(p) - (halfSize - r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec2 perimeterAt(vec2 p, vec2 halfSize, float r) {
  float ex = max(halfSize.x - r, 0.0);
  float ey = max(halfSize.y - r, 0.0);
  float arc = 0.5 * PI * r;
  float P = 4.0 * (ex + ey + arc);
  float ax = abs(p.x), ay = abs(p.y);
  if (ax > ex && ay > ey) {
    vec2 v = p - vec2(sign(p.x) * ex, sign(p.y) * ey);
    float a, base;
    if (p.x >= 0.0 && p.y < 0.0) { a = atan(v.x, -v.y); base = ex; }
    else if (p.x >= 0.0) { a = atan(v.y, v.x); base = ex + arc + 2.0 * ey; }
    else if (p.y >= 0.0) { a = atan(-v.x, v.y); base = 3.0 * ex + 2.0 * arc + 2.0 * ey; }
    else { a = atan(-v.y, -v.x); base = 3.0 * ex + 3.0 * arc + 4.0 * ey; }
    return vec2(base + r * clamp(a, 0.0, 0.5 * PI), P);
  }
  bool sideHit = ax > ex ? true : (ay > ey ? false : (halfSize.x - ax) < (halfSize.y - ay));
  if (sideHit) return vec2(p.x >= 0.0 ? ex + arc + (p.y + ey) : 3.0 * ex + 3.0 * arc + 2.0 * ey + (ey - p.y), P);
  return vec2(p.y < 0.0 ? (p.x >= 0.0 ? p.x : P + p.x) : ex + 2.0 * arc + 2.0 * ey + (ex - p.x), P);
}

float rimThickness(float s, float P) {
  float t = 0.08;
  for (int i = 0; i < 7; i++) {
    float ds = s - uLumps[i].x;
    ds -= P * floor(ds / P + 0.5);
    float k = ds / uLumps[i].y;
    t += uLumps[i].z * exp(-k * k);
  }
  return t / 1.0498;
}

float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))) - 0.5; }

vec3 paletteAt(float u) {
  float x = fract(u) * float(uPalCount);
  int i = min(int(x), uPalCount - 1);
  int j = i + 1 == uPalCount ? 0 : i + 1;
  float m = fract(x);
  m = m * m * (3.0 - 2.0 * m);
  return mix(uPal[i], uPal[j], m);
}

vec3 oklabToSRGB(vec3 c) {
  float l = c.x + 0.3963377774 * c.y + 0.2158037573 * c.z;
  float m = c.x - 0.1055613458 * c.y - 0.0638541728 * c.z;
  float s = c.x - 0.0894841775 * c.y - 1.2914855480 * c.z;
  l = l * l * l; m = m * m * m; s = s * s * s;
  vec3 lin = clamp(vec3(
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.7076147010 * s
  ), 0.0, 1.0);
  return mix(12.92 * lin, 1.055 * pow(lin, vec3(1.0 / 2.4)) - 0.055, step(vec3(0.0031308), lin));
}

void main() {
  vec2 p = vec2(gl_FragCoord.x, uPx.y - gl_FragCoord.y) * (uSize.x / uPx.x);

  if (uLive == 0) {
    outColor = vec4(uRevealed == 1 ? textureLod(uR0, p / uSize, 0.0).rgb : textureLod(uC0, p / uSize, 0.0).rgb, 1.0);
    return;
  }

  Field w = fieldAt(p);
  float energy = uF[6], gravity = uF[10];
  float held = heldAt(p);

  // ─── The two screens, through the swell (waveLens) ───
  vec2 s = p;
  vec2 split = vec2(0.0);
  if (uLens == 1) {
    float u = w.d / (uLensWidth * (w.d > 0.0 ? 0.85 : 1.5));
    float lift = exp(-u * u);
    float r = max(length(w.raw), 1.0);
    vec2 swollen = w.n * energy * uAmplitude * lift * held;
    vec2 inward = w.raw / r;
    s = p - swollen + inward * gravity * exp(-r / 900.0) * held;
    split = (swollen - inward * gravity * exp(-r / 240.0) * held) * uAberration;
  }
  // The progressive blur, read where the pixel is (waveBlurMask).
  float bu = w.d / (w.d > 0.0 ? uBlurAhead : uBlurBehind);
  float radius = energy * uBlur * exp(-bu * bu) * held;
  float tn = clamp(radius / max(uNear, 1e-3), 0.0, 1.0);
  tn = tn * tn * (3.0 - 2.0 * tn);
  float tf = clamp((radius - uNear) / max(uBlur - uNear, 1e-3), 0.0, 1.0);
  tf = tf * tf * (3.0 - 2.0 * tf);

  float cover = 1.0;
  if (uContent == 1 && uF[17] > 0.5) cover = smoothstep(-coverZone, coverZone, w.d);
  if (uContent == 0) cover = 0.0;

  // How much of this pixel the canvas owns. All of it when opaque; over a
  // page, only what the wave changes: where the lens moves, splits or blurs
  // the screen, and where the revealed screen has taken over from the
  // content the page is still showing. Each reaches 1 well before its
  // effect can be seen, so the hand-over to the page has no seam.
  float own = uFloor;
  if (own < 1.0) {
    float moved = max(smoothstep(0.03, 0.4, length(s - p)), smoothstep(0.03, 0.4, length(split)));
    own = max(own, max(moved, smoothstep(0.0, 0.6, radius)));
    // (Ours, for a whole page: behind the front the page itself is the revealed screen already, so
    // the canvas lets go of it uRelease points behind the front. 0: it keeps all of it, as the package does.)
    float kept = uRelease > 0.0 ? smoothstep(-uRelease - 40.0, -uRelease, w.d) : 1.0;
    if (uSame == 0 && uContent == 1) own = max(own, (1.0 - smoothstep(0.9, 1.0, cover)) * kept);
  }

  vec3 col = vec3(0.0);
  if (own > 0.0) {
    if (uSame == 1) {
      col = lensed(0, s, split, tn, tf);
    } else {
      bool showRevealed = uRevealed == 1 && w.d <= coverZone + 6.0 && cover < 1.0;
      if (showRevealed) col = lensed(1, s, split, tn, tf);
      if (cover > 0.0) col = mix(col, lensed(0, s, split, tn, tf), cover);
    }
  }

  // ─── The colour (waveBand) ───
  float d = w.d, time = uF[5], glow = uF[11], rim = uF[13];
  vec2 c = p - uSize * 0.5;
  float inset = max(-edgeSDF(c, uSize * 0.5, uCorner), 0.0);
  bool nearEdge = rim > 0.0 && inset < max(uRimWidth * 2.2 * (1.0 + 1.9 * uUneven), uHairW * 0.5 + 0.75);
  if (glow <= 0.0 && !nearEdge) {
    outColor = vec4((col + dither(gl_FragCoord.xy) / 255.0) * own, own);
    return;
  }
  bool ring = uF[15] > 0.5;
  float turn = atan(w.q.y, w.q.x);
  float along = w.q.x * 0.0068;
  float lobes = ring
    ? 0.5 + 0.5 * sin(2.0 * turn + time * 1.4) * cos(turn - time * 0.7 + 1.2)
    : 0.5 + 0.5 * sin(along * 1.3 + time * 1.4) * cos(along * 0.6 - time * 0.7 + 1.2);
  float bandA = 0.0;
  if (glow > 0.0 && d < uLead) {
    if (d >= 0.0) {
      float k = 1.0 - d / uLead;
      bandA = k * k * k * (k * (k * 6.0 - 15.0) + 10.0);
    } else {
      bandA = pow(1.0 - clamp(-d / (uTail * mix(0.6, 1.3, lobes)), 0.0, 1.0), 2.3);
    }
    bandA *= glow * uStrength * mix(0.6, 1.0, exp(-inset / 140.0)) * held;
  }
  float aroundA = atan(c.y / uSize.y, c.x / uSize.x);
  float rimA = 0.0;
  float hairA = 0.0;
  float shimmer = 0.5;
  if (nearEdge) {
    vec2 edge = perimeterAt(c, uSize * 0.5, uCorner);
    float thickness = 1.0;
    if (uUneven > 0.0) thickness = max(1.0 + (rimThickness(edge.x, edge.y) - 1.0) * uUneven, 0.04);
    float hk = inset / (uRimWidth * thickness);
    float hug = exp(-hk * hk);
    float reached = 1.0 - smoothstep(-uLead * 0.7, uLead * 0.5, d);
    float kept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[12]) / w.g);
    shimmer = 0.5 + 0.5 * sin(time * 3.4 - edge.x / edge.y * 4.0 * PI);
    rimA = hug * reached * kept * rim * mix(1.0, 0.7 + 0.3 * shimmer, uPulse);
    if (uHairW > 0.0) {
      float line = 1.0 - smoothstep(uHairW * 0.5, uHairW * 0.5 + 0.75, inset);
      float hairKept = smoothstep(-uRimSoftness, uRimSoftness, d + (uF[3] - uF[18]) / w.g);
      hairA = line * reached * hairKept * rim * uHairO
        * mix(0.5, 1.0, smoothstep(0.1, 1.5, thickness))
        * mix(1.0, 0.55 + 0.45 * shimmer, uPulse);
    }
  }
  float a = 1.0 - (1.0 - bandA) * (1.0 - rimA);
  float total = 1.0 - (1.0 - a) * (1.0 - hairA);
  if (total <= 0.0005) {
    outColor = vec4((col + dither(gl_FragCoord.xy) / 255.0) * own, own);
    return;
  }
  float flow = 0.62 + (ring ? turn / (2.0 * PI) : along * 0.2) + time * 0.13 + d * 0.0015 + (ring ? 0.0 : 0.05 * sin(w.q.y * 0.009 + time));
  vec3 lab = paletteAt(flow);
  lab = mix(lab, uAhead, 0.5 * exp(-pow(abs((d - 30.0) / 50.0), 2.0)));
  lab = mix(lab, uBehind, 0.5 * exp(-pow(abs((d + 84.0) / 72.0), 2.0)));
  lab.yz *= 1.22;
  // the near-white core just behind the front: a glow on a dark screen, a milky ring on a light one
  lab = mix(lab, vec3(0.99, 0.0, 0.0), 0.7 * (1.0 - uLight) * exp(-pow(abs((d + 8.0) / 26.0), 2.0)));
  vec3 rimLab = paletteAt(aroundA / (2.0 * PI) + time * (0.12 + 0.25 * uPulse) + inset * 0.0012);
  rimLab.yz *= 1.1;
  lab = mix(lab, rimLab, rimA / (rimA + bandA + 1e-4));
  vec3 rgb = oklabToSRGB(lab);
  if (hairA > 0.0) {
    // the edge line leans to white on a dark surface, to near-black on a light one
    vec3 hair = mix(oklabToSRGB(rimLab), mix(vec3(1.0), vec3(0.05), uLight), uHairWhite * (0.5 + 0.5 * shimmer));
    rgb = (rgb * a * (1.0 - hairA) + hair * hairA) / total;
  }
  float noise = dither(gl_FragCoord.xy) * 2.0 / 255.0;
  // The colour over the screens, as the band view over the transition —
  // premultiplied, so it lies as well over the page where the canvas is clear.
  float over = clamp(total + noise, 0.0, 1.0);
  outColor = vec4(col * own * (1.0 - over) + clamp(rgb + noise, 0.0, 1.0) * over, 1.0 - (1.0 - own) * (1.0 - over));
}`,Hn=`#version 300 es
in vec3 aDot;
uniform vec2 uSize;
uniform float uPoint;
out float vA;
void main() {
  vec2 clip = vec2(aDot.x / uSize.x * 2.0 - 1.0, 1.0 - aDot.y / uSize.y * 2.0);
  gl_Position = vec4(clip, 0.0, 1.0);
  gl_PointSize = uPoint;
  vA = aDot.z;
}`,Un=`#version 300 es
precision highp float;
in float vA;
uniform float uScale;
uniform float uPoint;
uniform float uLight;
out vec4 outColor;
void main() {
  float a = fract(vA);
  float size = floor(vA) / 10.0;
  float r = length(gl_PointCoord - 0.5) * uPoint;
  float edge = size * uScale * 0.5;
  float cov = clamp(edge - r + 0.5, 0.0, 1.0);
  // white particles on a dark surface, near-black on a light one
  outColor = vec4(mix(vec3(1.0), vec3(0.05), uLight) * a * cov, a * cov);
}`;function Wn(e,t,n){let r=e.createShader(t);return e.shaderSource(r,n),e.compileShader(r),r}function Gn(e,t,n){let r=e.createProgram();e.attachShader(r,Wn(e,e.VERTEX_SHADER,t)),e.attachShader(r,Wn(e,e.FRAGMENT_SHADER,n)),e.bindAttribLocation(r,0,`aPos`),e.bindAttribLocation(r,0,`aDot`),e.linkProgram(r);let i=new Map;return{p:r,loc:t=>(i.has(t)||i.set(t,e.getUniformLocation(r,t)),i.get(t))}}var Kn=[`uC0`,`uC1`,`uC2`,`uR0`,`uR1`,`uR2`],qn=7;function Jn(e){let t=e;return{w:t.naturalWidth||t.videoWidth||t.displayWidth||t.width||1,h:t.naturalHeight||t.videoHeight||t.displayHeight||t.height||1}}var Yn=class{canvas;gl;quad;dots;main;blur;copy;dot;beside;screens={content:null,revealed:null};blank=null;sizePt={w:1,h:1};farBlur=-1;field=new Float32Array(19);dotsSize=0;pal=new Float32Array(27);palKey=null;ahead=new Float32Array(3);behind=new Float32Array(3);alpha;ok;constructor(e,t={}){this.canvas=e,this.alpha=!!t.alpha;let n=e.getContext(`webgl2`,{antialias:!1,premultipliedAlpha:!0,alpha:this.alpha,depth:!1,stencil:!1,preserveDrawingBuffer:!1});if(this.ok=!!n,this.gl=n,!n){this.quad=this.dots=null,this.main=this.blur=this.copy=this.dot=null,this.beside=null;return}this.beside=n.getExtension(`KHR_parallel_shader_compile`),this.main=Gn(n,Rn,Vn),this.blur=Gn(n,Rn,zn),this.copy=Gn(n,Rn,Bn),this.dot=Gn(n,Hn,Un),this.quad=n.createBuffer(),n.bindBuffer(n.ARRAY_BUFFER,this.quad),n.bufferData(n.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),n.STATIC_DRAW),this.dots=n.createBuffer(),n.flush()}get compiled(){let e=this.beside;return!e||[this.main,this.blur,this.copy,this.dot].every(t=>this.gl.getProgramParameter(t.p,e.COMPLETION_STATUS_KHR))}check(){let e=this.gl;for(let{p:t}of[this.main,this.blur,this.copy,this.dot]){if(e.getProgramParameter(t,e.LINK_STATUS)){e.getUniformLocation(t,`uTex`);continue}for(let n of e.getAttachedShaders(t)??[])if(!e.getShaderParameter(n,e.COMPILE_STATUS))throw Error(`shader: ${e.getShaderInfoLog(n)}`);throw Error(e.getProgramInfoLog(t)||(e.isContextLost()?`context lost`:`link`))}}get lost(){return!this.ok||this.gl.isContextLost()}get maxTextureSize(){return this.ok?this.gl.getParameter(this.gl.MAX_TEXTURE_SIZE):0}has(e){return!!this.screens[e]}texture(e,t,n,r=!1){let i=this.gl,a=i.createTexture();return i.bindTexture(i.TEXTURE_2D,a),i.pixelStorei(i.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),n?i.texImage2D(i.TEXTURE_2D,0,i.RGBA,i.RGBA,i.UNSIGNED_BYTE,n):i.texImage2D(i.TEXTURE_2D,0,i.RGBA,e,t,0,i.RGBA,i.UNSIGNED_BYTE,null),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MIN_FILTER,r?i.LINEAR_MIPMAP_LINEAR:i.LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_MAG_FILTER,i.LINEAR),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_S,i.CLAMP_TO_EDGE),i.texParameteri(i.TEXTURE_2D,i.TEXTURE_WRAP_T,i.CLAMP_TO_EDGE),r&&i.generateMipmap(i.TEXTURE_2D),a}target(e,t){let n=this.gl,r=this.texture(e,t),i=n.createFramebuffer();return n.bindFramebuffer(n.FRAMEBUFFER,i),n.framebufferTexture2D(n.FRAMEBUFFER,n.COLOR_ATTACHMENT0,n.TEXTURE_2D,r,0),{tex:r,fb:i,w:e,h:t}}drop(e){e&&(this.gl.deleteTexture(e.tex),this.gl.deleteFramebuffer(e.fb))}quadDraw(e){let t=this.gl;t.useProgram(e.p),t.bindBuffer(t.ARRAY_BUFFER,this.quad),t.enableVertexAttribArray(0),t.vertexAttribPointer(0,2,t.FLOAT,!1,0,0),t.drawArrays(t.TRIANGLE_STRIP,0,4)}blurred(e,t,n,r,i){let a=this.gl,o=r*(t/this.sizePt.w),s=Math.max(1,Math.round(o/5)),c=Math.max(1,Math.round(t/s)),l=Math.max(1,Math.round(n/s)),u=i;(!u||u.w!==c||u.h!==l)&&(this.drop(u),u=this.target(c,l));let d=this.scratch(c,l);a.viewport(0,0,c,l),a.bindFramebuffer(a.FRAMEBUFFER,u.fb),a.activeTexture(a.TEXTURE0),a.bindTexture(a.TEXTURE_2D,e),a.useProgram(this.copy.p),a.uniform1i(this.copy.loc(`uTex`),0),a.uniform1f(this.copy.loc(`uLod`),Math.log2(s)),this.quadDraw(this.copy);let f=o/s;return a.useProgram(this.blur.p),a.uniform1i(this.blur.loc(`uTex`),0),a.uniform1f(this.blur.loc(`uSigma`),Math.max(f,.01)),a.bindFramebuffer(a.FRAMEBUFFER,d.fb),a.bindTexture(a.TEXTURE_2D,u.tex),a.uniform2f(this.blur.loc(`uStep`),1/c,0),this.quadDraw(this.blur),a.bindFramebuffer(a.FRAMEBUFFER,u.fb),a.bindTexture(a.TEXTURE_2D,d.tex),a.uniform2f(this.blur.loc(`uStep`),0,1/l),this.quadDraw(this.blur),a.bindFramebuffer(a.FRAMEBUFFER,null),u}scratches=new Map;scratch(e,t){let n=`${e}x${t}`,r=this.scratches.get(n);if(!r){for(let[e,t]of this.scratches){if(this.scratches.size<2)break;this.drop(t),this.scratches.delete(e)}r=this.target(e,t),this.scratches.set(n,r)}return r}setScreen(e,t,n,r,i=`content`){if(!this.ok)return;let a=this.gl,{w:o,h:s}=Jn(e);this.sizePt.w=t,this.sizePt.h=n;let c=this.screens[i];c&&(c.w!==o||c.h!==s)&&(this.dropScreen(c),c=null),c?(a.bindTexture(a.TEXTURE_2D,c.sharp),a.pixelStorei(a.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),a.texSubImage2D(a.TEXTURE_2D,0,0,0,a.RGBA,a.UNSIGNED_BYTE,e),a.generateMipmap(a.TEXTURE_2D)):c={sharp:this.texture(o,s,e,!0),near:null,far:null,w:o,h:s},c.near=this.blurred(c.sharp,c.w,c.h,qn,c.near),c.far=this.blurred(c.sharp,c.w,c.h,Math.max(r,qn),c.far),this.screens[i]=c,this.farBlur=r}setSize(e,t){this.sizePt.w=Math.max(e,1),this.sizePt.h=Math.max(t,1)}clearScreen(e){this.ok&&(this.dropScreen(this.screens[e]),this.screens[e]=null)}dropScreen(e){e&&(this.gl.deleteTexture(e.sharp),this.drop(e.near),this.drop(e.far))}patchScreen(e,t,n,r){if(!this.ok)return;let i=this.screens[e];if(!i)return;let{w:a,h:o}=Jn(t);if(n<0||r<0||n+a>i.w||r+o>i.h)return;let s=this.gl;s.bindTexture(s.TEXTURE_2D,i.sharp),s.pixelStorei(s.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!1),s.texSubImage2D(s.TEXTURE_2D,0,n,r,s.RGBA,s.UNSIGNED_BYTE,t),s.generateMipmap(s.TEXTURE_2D)}reblur(e){if(!this.ok)return;let t=this.screens[e];t&&(t.near=this.blurred(t.sharp,t.w,t.h,qn,t.near),t.far=this.blurred(t.sharp,t.w,t.h,Math.max(this.farBlur,qn),t.far))}setBlur(e){if(!(!this.ok||e===this.farBlur)){this.farBlur=e;for(let t of[this.screens.content,this.screens.revealed])t&&(t.far=this.blurred(t.sharp,t.w,t.h,Math.max(e,qn),t.far))}}clear(){if(!this.ok)return;let e=this.gl;e.bindFramebuffer(e.FRAMEBUFFER,null),e.viewport(0,0,this.canvas.width,this.canvas.height),e.clearColor(0,0,0,0),e.clear(e.COLOR_BUFFER_BIT)}blankTexture(){if(!this.blank){let e=this.gl;this.blank=e.createTexture(),e.bindTexture(e.TEXTURE_2D,this.blank),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,1,1,0,e.RGBA,e.UNSIGNED_BYTE,new Uint8Array(4)),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.NEAREST),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MAG_FILTER,e.NEAREST)}return this.blank}render(e,t,n,r,i={}){if(!this.ok)return;let a=this.screens.content;if(!a&&!this.alpha)return;if(!e&&this.alpha){this.clear();return}let o=i.same?a:this.screens.revealed??a,s=this.gl,c=this.canvas.width,l=this.canvas.height;s.bindFramebuffer(s.FRAMEBUFFER,null),s.viewport(0,0,c,l),s.disable(s.BLEND);let u=this.main;s.useProgram(u.p);let d=a?null:this.blankTexture();for(let e=0;e<6;e++){let t=e<3?a:o,n=t?e%3==0?t.sharp:e%3==1?t.near.tex:t.far.tex:d;s.activeTexture(s.TEXTURE0+e),s.bindTexture(s.TEXTURE_2D,n),s.uniform1i(u.loc(Kn[e]),e)}s.uniform2f(u.loc(`uSize`),this.sizePt.w,this.sizePt.h),s.uniform2f(u.loc(`uPx`),c,l);let f=!!e;if(s.uniform1i(u.loc(`uLive`),+!!f),!e){s.uniform1i(u.loc(`uRevealed`),0),this.quadDraw(u);return}let p=a?Math.min(Math.max(i.gain??1,0),1):0,m=e.energy*p,h=e.gravity*p,g=this.field;g[0]=e.ox,g[1]=e.oy,g[2]=e.spine,g[3]=e.radius,g[4]=e.squash,g[5]=e.time,g[6]=m,g[7]=e.swell,g[8]=e.width,g[9]=e.height,g[10]=h,g[11]=e.glow,g[12]=e.clearRadius,g[13]=e.rim,g[14]=e.tilt,g[15]=+!!e.ring,g[16]=e.hold,g[17]=+!!e.launched,g[18]=e.hairClearRadius,s.uniform1fv(u.loc(`uF`),g);let _=m>0;s.uniform1i(u.loc(`uContent`),+!e.hasCleared),s.uniform1i(u.loc(`uRevealed`),+!!e.launched),s.uniform1i(u.loc(`uLens`),_||h>0?1:0),s.uniform1i(u.loc(`uSame`),i.same||o===a?1:0),s.uniform1i(u.loc(`uRound`),+!!i.round),s.uniform1f(u.loc(`uFloor`),Math.min(Math.max(i.floor??+!this.alpha,0),1)),s.uniform1f(u.loc(`uRelease`),Math.max(i.release??0,0)),s.uniform1f(u.loc(`uAmplitude`),t.amplitude),s.uniform1f(u.loc(`uLensWidth`),t.lensWidth),s.uniform1f(u.loc(`uAberration`),t.aberration),s.uniform1f(u.loc(`uBlur`),_?Math.max(t.blur,qn):0),s.uniform1f(u.loc(`uBlurAhead`),t.blurAhead),s.uniform1f(u.loc(`uBlurBehind`),t.blurBehind),s.uniform1f(u.loc(`uNear`),qn);let v=Math.min(t.palette.colors.length,9);if(this.palKey!==t.palette){this.palKey=t.palette;for(let e=0;e<v;e++)this.pal.set(Ln(t.palette.colors[e]),e*3);this.ahead.set(Ln(t.palette.ahead)),this.behind.set(Ln(t.palette.behind))}if(s.uniform3fv(u.loc(`uPal`),this.pal),s.uniform1i(u.loc(`uPalCount`),Math.max(v,1)),s.uniform3fv(u.loc(`uAhead`),this.ahead),s.uniform3fv(u.loc(`uBehind`),this.behind),s.uniform1f(u.loc(`uLead`),t.lead),s.uniform1f(u.loc(`uTail`),t.tail),s.uniform1f(u.loc(`uStrength`),t.strength),s.uniform1f(u.loc(`uRimWidth`),t.rimWidth),s.uniform1f(u.loc(`uRimSoftness`),t.rimSoftness),s.uniform1f(u.loc(`uCorner`),t.cornerRadius),s.uniform1f(u.loc(`uUneven`),t.rimUnevenness),s.uniform1f(u.loc(`uPulse`),t.rimPulse),s.uniform1f(u.loc(`uHairW`),t.hairlineWidth),s.uniform1f(u.loc(`uHairO`),t.hairlineOpacity),s.uniform1f(u.loc(`uHairWhite`),t.hairlineWhite),s.uniform1f(u.loc(`uLight`),+!!i.light),s.uniform3fv(u.loc(`uLumps`),n),this.quadDraw(u),r&&r.count>0){let e=this.dot;s.enable(s.BLEND),s.blendFunc(s.ONE,s.ONE_MINUS_SRC_ALPHA),s.useProgram(e.p),s.uniform2f(e.loc(`uSize`),this.sizePt.w,this.sizePt.h);let n=c/this.sizePt.w;s.uniform1f(e.loc(`uScale`),n),s.uniform1f(e.loc(`uLight`),+!!i.light),s.uniform1f(e.loc(`uPoint`),Math.ceil((t.particleSize+1)*n)+2),s.bindBuffer(s.ARRAY_BUFFER,this.dots),this.dotsSize<r.data.length&&(s.bufferData(s.ARRAY_BUFFER,r.data.byteLength,s.DYNAMIC_DRAW),this.dotsSize=r.data.length),s.bufferSubData(s.ARRAY_BUFFER,0,r.data,0,r.count*3),s.enableVertexAttribArray(0),s.vertexAttribPointer(0,3,s.FLOAT,!1,0,0),s.drawArrays(s.POINTS,0,r.count),s.disable(s.BLEND)}}prime(e,t,n,r,i={}){if(!this.ok)return;let a=this.gl;a.enable(a.SCISSOR_TEST),a.scissor(0,0,1,1),this.render(e,t,n,r,i),a.disable(a.SCISSOR_TEST),this.clear(),a.flush()}dispose(){if(!this.ok)return;let e=this.gl;this.dropScreen(this.screens.content),this.dropScreen(this.screens.revealed),this.screens={content:null,revealed:null},this.blank&&e.deleteTexture(this.blank),this.blank=null;for(let e of this.scratches.values())this.drop(e);this.scratches.clear();for(let t of[this.main,this.blur,this.copy,this.dot])e.deleteProgram(t.p);e.deleteBuffer(this.quad),e.deleteBuffer(this.dots)}},Xn=[`top`,`bottom`,`left`,`right`,`center`],Zn={look:`wave`,wave:{},letGo:240,from:`top`,colors:null,edge:0,tones:1,soft:0,dusk:0,wake:600,line:30,dots:.5,linger:.5,drag:.2,dragCurve:3,dragHaze:1,warm:3e3,gather:1500,hold:1.35,strike:1.8,sink:0,beat:0,snap:700,ripple:1,rippleRun:900,release:1200,run:1700,ramp:140,peek:.08,tight:15,curve:.4,alpha:1.1,brightness:1.8,dim:1.8,swell:.3,palette:{a:[.3868,.4775,.9051],b:[.3987,.2431,.0931],c:[.5,.5,.5],d:[.4333,.0268,.7671]}},Qn=`
html[data-sweep] { view-transition-name: root !important; }
html[data-sweep] [data-sweep-unnamed] { view-transition-name: none !important; }
html[data-sweep] [data-glass-gather] { view-transition-name: sweep-lean !important; }
html[data-sweep] [data-sweep-band] { view-transition-name: sweep-band !important; }
html[data-sweep] [data-sweep-kept] { view-transition-name: sweep-keep !important; }
@keyframes sweep-hold { from { opacity: 1; } to { opacity: 1; } }
html[data-sweep]::view-transition { pointer-events: none; }
html[data-sweep]::view-transition-group(*) { animation: sweep-hold 86400s linear both; }
html[data-sweep]::view-transition-image-pair(*) { isolation: auto; }
html[data-sweep]::view-transition-old(*),
html[data-sweep]::view-transition-new(*) { animation: none; mix-blend-mode: normal; opacity: 1; }
html[data-sweep]::view-transition-old(root) { z-index: 2; }
html[data-sweep]::view-transition-new(root) { z-index: 1; }
html[data-sweep]::view-transition-group(sweep-lean) { z-index: 2147483645; }
html[data-sweep]::view-transition-group(sweep-band) { z-index: 2147483646; }
html[data-sweep]::view-transition-group(sweep-keep) { z-index: 2147483647; }
html[data-sweep]::view-transition-old(sweep-lean),
html[data-sweep]::view-transition-old(sweep-band),
html[data-sweep]::view-transition-old(sweep-keep) { display: none; }
html[data-sweep]::view-transition-old(sweep-keep):only-child { display: block; }
`,$n=200,er=[`pointerdown`,`wheel`,`keydown`],tr=`
attribute vec2 a;
void main() { gl_Position = vec4(a, 0.0, 1.0); }`,nr=`
precision mediump float;
uniform vec2  uRes;
uniform float uTime;
uniform float uProgress;    // 0..1 along the travel
uniform float uAlpha;
uniform float uTight;
uniform vec2  uTravel;      // where the crest starts and ends, in screens from the side it leaves
uniform float uFrom;        // 0 top, 1 bottom, 2 left, 3 right, 4 a ring from uOrigin
uniform vec2  uOrigin;      // where the ring opens, in pixels from the top left corner
uniform float uEdge;        // how far in from the edges its colour is left, in pixels (0: none)
uniform float uWake;        // how long the wake behind the front is, in pixels (0: a crest)
uniform float uLine;        // how thick the pale line at the front is, in pixels
uniform float uDots;        // how many specks of light the wake carries, 0..1
uniform float uDpr;
uniform float uLinger;      // how far past an edge the front is when its colour has gone, in screens
uniform vec4  uUnder;       // what a ring comes out from under: its centre and half size, in pixels (no size: nothing)
uniform float uUnderR;      // its corner radius, in pixels
uniform float uUnderA;      // 0..1, how much of it is still kept clear of the band
uniform float uDusk;        // 0..1, how much the page away from uOrigin darkens (while it leans in)
uniform float uTones;       // how far the colours run across the band and along it
uniform float uStops;       // 1: four colours of its own, 0: the palette
uniform vec3  uC0;
uniform vec3  uC1;
uniform vec3  uC2;
uniform vec3  uC3;
uniform float uHue;
uniform float uBrightness;
uniform float uSwell;
uniform float uCurve;       // how far the ends trail the middle, in screen heights
uniform float uCenter;      // where the curve centres, 0..1 across
uniform vec3  uPalA;
uniform vec3  uPalB;
uniform vec3  uPalC;
uniform vec3  uPalD;

#define PI 3.14159265359

vec3 pal(float t) {
  if (uStops < 0.5) return uPalA + uPalB * cos(2.0 * PI * (uPalC * t + uPalD));
  // Four colours in a ring, each run into the next.
  float f = fract(t) * 4.0;
  float k = smoothstep(0.0, 1.0, fract(f));
  if (f < 1.0) return mix(uC0, uC1, k);
  if (f < 2.0) return mix(uC1, uC2, k);
  if (f < 3.0) return mix(uC2, uC3, k);
  return mix(uC3, uC0, k);
}

// The page under the band darkens a little while it leans in, least at the point it leans towards.
vec4 dusked(vec4 c) {
  if (uDusk <= 0.0) return c;
  vec2 at = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y);
  float near = exp(-distance(at, uOrigin) / (0.45 * min(uRes.x, uRes.y)));
  return vec4(c.rgb, c.a + (1.0 - c.a) * uDusk * (1.0 - near));
}

void main() {
  vec2 uv = gl_FragCoord.xy / uRes;
  vec2 s = vec2(uv.x, 1.0 - uv.y);   // from the top left corner
  // What a ring comes out from under is left clear: the band is drawn around it, not over it.
  float clear = 1.0;
  if (uUnder.z > 0.0) {
    vec2 q = abs(s * uRes - uUnder.xy) - uUnder.zw + uUnderR;
    float edge = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - uUnderR;
    clear = mix(1.0, smoothstep(-0.5 * uDpr, 0.5 * uDpr, edge), uUnderA);
  }
  float pos = uTravel.x + uProgress * (uTravel.y - uTravel.x);
  float cross = s.x;
  float unit = uRes.y;   // what d is measured in, in pixels
  float d;
  if (uFrom > 3.5) {
    // A ring: how far out from where it opened, in screen heights.
    d = distance(s * uRes, uOrigin) / uRes.y - pos;
  } else {
    // A band: away from the side it leaves, down the screen from the top.
    bool sideways = uFrom > 1.5;
    float axis = sideways ? s.x : s.y;
    if (sideways) cross = s.y;
    if (mod(uFrom, 2.0) > 0.5) axis = 1.0 - axis;
    float shape = sideways ? uRes.x / uRes.y : uRes.y / uRes.x;
    if (sideways) unit = uRes.x;

    // The ends trail the middle on a parabola.
    float c = (cross - uCenter) / 0.5;
    float cc = clamp(c, -1.0, 1.0);
    d = axis - pos + uCurve * cc * cc;
    // Measured square to the band, not along its travel: its slanted ends would come out thinner.
    // Past the end of the curve (a band centred on something near a side of the screen runs
    // straight from there on) the measure is let go over a quarter of the screen, not at once:
    // the band would change its width along a line.
    float bend = 2.0 * uCurve * cc / 0.5 * (1.0 - smoothstep(1.0, 1.5, abs(c))) * shape;
    d /= sqrt(1.0 + bend * bend);
  }
  if (uWake > 0.5 && uStops > 0.5) {
    // A front with a wake. From the front back: a pale line, the light colour, the vivid one,
    // then the deep one thinning out; ahead of it, a faint dark haze.
    float far = d * unit;
    vec2 at = s * uRes;
    float turn = uFrom > 3.5 ? atan(at.y - uOrigin.y, at.x - uOrigin.x) / (2.0 * PI) : cross;
    float uneven = 1.0 + uTones * (sin(turn * 2.0 * PI * 3.0 + uTime * 0.6) * 0.18 + sin(turn * 2.0 * PI * 7.0 - uTime * 0.4) * 0.08);
    float b = max(-far, 0.0) / (uWake * uneven);
    float a = max(far, 0.0) / (uWake * 0.3);
    vec3 wakeCol = b < 0.07 ? mix(uC3, uC2, b / 0.07) : b < 0.22 ? mix(uC2, uC1, (b - 0.07) / 0.15) : mix(uC1, uC0, clamp((b - 0.22) / 0.4, 0.0, 1.0));
    float wakeA = step(far, 0.0) * min(0.9 * exp(-b * 4.5) + 0.35 * (1.0 - smoothstep(0.35, 1.0, b)), 1.0);
    float hazeA = step(0.0, far) * 0.45 * exp(-a * a * 1.6);
    vec3 rgb = uC0 * 0.45 * hazeA + wakeCol * wakeA;
    float alpha = hazeA + wakeA;

    // Specks of light in the wake, each in a cell of its own, coming and going.
    vec2 cell = floor(at / (16.0 * uDpr));
    float h = fract(sin(dot(cell, vec2(127.1, 311.7))) * 43758.5453);
    vec2 spot = (cell + 0.2 + 0.6 * vec2(fract(h * 17.0), fract(h * 71.0))) * 16.0 * uDpr;
    float speck = step(1.0 - uDots * 0.35, h) * (1.0 - smoothstep(0.5 * uDpr, 1.5 * uDpr, distance(at, spot)));
    speck *= (0.5 + 0.5 * sin(uTime * 3.0 + h * 40.0)) * step(far, 0.0) * (1.0 - smoothstep(0.1, 1.0, b));
    rgb = rgb * (1.0 - speck) + vec3(speck);
    alpha = alpha * (1.0 - speck) + speck;

    // The colour it leaves on the edges of the screen: pale as it arrives, then vivid, then deep, then gone.
    float behindIt = max(-d, 0.0);
    float inset = min(min(at.x, uRes.x - at.x), min(at.y, uRes.y - at.y)) / max(uEdge, 1.0);
    float age = clamp(behindIt / uLinger, 0.0, 1.0);
    vec3 rimCol = age < 0.12 ? mix(uC3, uC2, age / 0.12) : age < 0.4 ? mix(uC2, uC1, (age - 0.12) / 0.28) : mix(uC1, uC0, (age - 0.4) / 0.6);
    rimCol = mix(rimCol, uC0, clamp(inset * 0.6, 0.0, 1.0));
    float rimA = exp(-inset * inset) * smoothstep(0.0, 0.04, behindIt) * (1.0 - smoothstep(0.55, 1.0, age)) * step(0.5, uEdge);
    rgb = rgb * (1.0 - rimA) + rimCol * rimA;
    alpha = alpha * (1.0 - rimA) + rimA;

    // The line at the front, over all of it.
    float line = 0.85 * exp(-far * far / (uLine * uLine));
    rgb = rgb * (1.0 - line) + mix(uC3, vec3(1.0), 0.6) * line;
    alpha = alpha * (1.0 - line) + line;

    float k = min(uAlpha, 1.0);
    gl_FragColor = dusked(vec4(rgb * uBrightness * k, alpha * k) * clear);
    return;
  }

  float band = exp(-d * d * uTight);

  // The slope of the crest, as if it stood up from the page: the colours turn with it.
  float slope = -2.0 * d * uTight * band;
  vec3 N = normalize(vec3(0.0, -slope * 0.18, 1.0));

  // A short, faint wake behind the crest, and a halo while it is mid-screen.
  float behind = max(-d, 0.0);
  float trail = smoothstep(0.0, 0.08, behind) * (1.0 - smoothstep(0.12, 0.65, behind)) * 0.10;
  float halo = exp(-d * d * 2.5) * 0.05 * 4.0 * uProgress * (1.0 - uProgress);
  // The colour it leaves on the edges of the screen, where it has passed.
  vec2 px = s * uRes;
  float inset = min(min(px.x, uRes.x - px.x), min(px.y, uRes.y - px.y)) / max(uEdge, 1.0);
  float rim = exp(-inset * inset) * smoothstep(0.0, 0.12, behind) * step(0.5, uEdge);
  float intensity = clamp(max(band, trail) + halo * (1.0 - band) + rim, 0.0, 1.0);

  float ripple = sin(cross * 12.0 + uv.y * 3.0 + uTime * 0.40) * 0.015;
  float t = N.y * 0.08 + uv.y * 0.90 + cross * 0.16 + ripple + uHue + uTime * 0.04;
  // Several tones at once: the colours run across the band, front to back, and drift along it.
  float along = uFrom > 3.5 ? atan(s.y * uRes.y - uOrigin.y, s.x * uRes.x - uOrigin.x) / (2.0 * PI) : cross;
  t += uTones * (d * 2.4 + sin(along * 2.0 * PI * 2.0 + uTime * 0.30) * 0.14 + sin(along * 2.0 * PI * 5.0 - uTime * 0.22) * 0.06);
  // Neighbouring hues run into one another instead of standing in lanes (less so with tones on: they would run into one).
  float near = mix(0.18, 0.05, clamp(uTones, 0.0, 1.0));
  vec3 col = (pal(t) * 0.50 + pal(t - near) * 0.25 + pal(t + near) * 0.25) * uBrightness;

  vec3 H = normalize(normalize(vec3(0.35, 0.55, 0.9)) + vec3(0.0, 0.0, 1.0));
  float fresnel = pow(1.0 - clamp(N.z, 0.0, 1.0), 3.0);
  float spec = pow(clamp(dot(N, H), 0.0, 1.0), 80.0);

  // Weaker as it comes on and as it leaves the screen.
  float entry = mix(0.2, 1.0, 4.0 * uProgress * (1.0 - uProgress));
  float bodyA = intensity * uAlpha * entry;
  float high = band * uAlpha * entry * uSwell;
  vec3 emit = (col * fresnel * 0.55 + vec3(spec) * 1.1) * high;
  gl_FragColor = dusked(vec4(col * bodyA + emit, min(bodyA + (fresnel * 0.4 + spec * 0.9) * high, 1.0)) * clear);
}`,rr;function ir(){if(rr!==void 0)return rr;rr=null;let e=document.createElement(`canvas`),t=e.getContext(`webgl`,{alpha:!0,antialias:!1,premultipliedAlpha:!0,depth:!1,stencil:!1});if(!t)return null;let n=(e,n)=>{let r=t.createShader(e);return r?(t.shaderSource(r,n),t.compileShader(r),r):null},r=n(t.VERTEX_SHADER,tr),i=n(t.FRAGMENT_SHADER,nr),a=t.createProgram();if(!r||!i||!a)return null;if(t.attachShader(a,r),t.attachShader(a,i),t.linkProgram(a),!t.getProgramParameter(a,t.LINK_STATUS))return console.warn(`[sweep] the band shader failed to compile`,t.getShaderInfoLog(i)),null;t.useProgram(a),t.bindBuffer(t.ARRAY_BUFFER,t.createBuffer()),t.bufferData(t.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),t.STATIC_DRAW);let o=t.getAttribLocation(a,`a`);t.enableVertexAttribArray(o),t.vertexAttribPointer(o,2,t.FLOAT,!1,0,0);let s={};for(let e of`uRes.uTime.uProgress.uAlpha.uTight.uTravel.uHue.uBrightness.uSwell.uCurve.uCenter.uFrom.uOrigin.uEdge.uWake.uLine.uDots.uDpr.uLinger.uUnder.uUnderR.uUnderA.uDusk.uTones.uStops.uC0.uC1.uC2.uC3.uPalA.uPalB.uPalC.uPalD`.split(`.`))s[e]=t.getUniformLocation(a,e);return e.setAttribute(`aria-hidden`,`true`),e.setAttribute(`data-glass-skip`,``),e.setAttribute(`data-sweep-band`,``),e.style.cssText=`position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;margin:0`,e.addEventListener(`webglcontextlost`,()=>{e.remove(),rr=void 0}),ar(),rr={canvas:e,gl:t,at:s,hue:Math.random()*.4,born:performance.now()},rr}function ar(){if(document.querySelector(`style[data-sweep-css]`))return;let e=document.createElement(`style`);e.setAttribute(`data-sweep-css`,``),e.textContent=Qn,document.head.appendChild(e)}function or(e){let t=document.createTreeWalker(document.documentElement,NodeFilter.SHOW_ELEMENT),n=t.nextNode();for(;n;){let r=!0;if(!e.has(n)&&!n.hasAttribute(`data-glass-gather`)&&!n.hasAttribute(`data-sweep-band`)){let t=getComputedStyle(n),i=t.getPropertyValue(`view-transition-name`);i&&i!==`none`&&(n.setAttribute(`data-sweep-unnamed`,``),e.add(n)),r=t.display!==`none`}n=r?t.nextNode():sr(t)}}function sr(e){do if(e.nextSibling())return e.currentNode;while(e.parentNode());return null}function cr(e){for(let t of e)t.removeAttribute(`data-sweep-unnamed`);e.clear()}var lr,ur=334836,dr=9e6,fr={anticipation:0,pull:0,inhale:0,gatherGlow:0,gatherDots:0};function pr(){if(lr!==void 0)return lr;lr=null;let e=document.createElement(`canvas`);e.width=e.height=1;let t=new Yn(e,{alpha:!0});if(!t.ok)return null;e.setAttribute(`aria-hidden`,`true`),e.setAttribute(`data-glass-skip`,``),e.setAttribute(`data-sweep-band`,``),e.style.cssText=`position:fixed;left:0;top:0;z-index:2147483000;pointer-events:none;margin:0`;let n=()=>{let e=document.createElement(`canvas`);return e.setAttribute(`aria-hidden`,`true`),e.setAttribute(`data-glass-skip`,``),e.style.cssText=`position:fixed;left:0;top:0;width:0;height:0;visibility:hidden;pointer-events:none`,e},r={canvas:e,renderer:t,pictures:[n(),n()],cut:null};e.addEventListener(`webglcontextlost`,()=>{e.remove();for(let e of r.pictures)e.remove();lr=void 0}),ar();try{let e=document.createElement(`style`);e.setAttribute(`data-sweep-cut`,``),document.head.appendChild(e);let t=e.sheet;t&&(t.insertRule(`html[data-sweep]::view-transition-old(root) {}`,0),t.insertRule(`html[data-sweep]::view-transition-new(sweep-lean) {}`,1),r.cut=[t.cssRules[0],t.cssRules[1]])}catch{}return lr=r,r}function mr(e){if(e.sure)return!0;try{return e.renderer.check(),e.sure=!0}catch(t){return!e.renderer.lost&&(console.warn(`[sweep] the wave could not be made`,t),lr=null,!1)}}var hr=()=>{};function gr(){hr(),hr=Ut(e=>kr?!1:!e||Pr?!0:(lr&&(lr.renderer.clearScreen(`content`),lr.renderer.clearScreen(`revealed`),lr.canvas.height=1),rr&&(rr.canvas.height=1),!1),Xt)}var _r=e=>{let[t,n,r]=Tr(e);return[t*255,n*255,r*255]},vr=(e,t,n)=>[e[0]+(t[0]-e[0])*n,e[1]+(t[1]-e[1])*n,e[2]+(t[2]-e[2])*n];function yr(e,t){if(e){let[t,n,r,i]=[0,1,2,3].map(t=>_r(e[t%e.length]));return{colors:[n,r,t,i,n,vr(r,i,.5),vr(n,t,.5)],ahead:i,behind:t}}let n=e=>[0,1,2].map(n=>W(t.a[n]+t.b[n]*Math.cos(2*Math.PI*(t.c[n]*e+t.d[n])))*255);return{colors:[0,1,2,3,4,5,6].map(e=>n(e/7)),ahead:vr(n(.2),[255,255,255],.45),behind:vr(n(.7),[0,0,0],.3)}}var br=null;function xr(e){if(!br){let e=document.createElement(`canvas`);e.width=e.height=1,br=e.getContext(`2d`,{willReadFrequently:!0})}if(!br)return!1;br.clearRect(0,0,1,1),br.fillStyle=e,br.fillRect(0,0,1,1);let[t,n,r]=br.getImageData(0,0,1,1).data,i=e=>(e/=255)<=.04045?e/12.92:((e+.055)/1.055)**2.4;return .2126*i(t)+.7152*i(n)+.0722*i(r)>.3}function Sr({point:e,keep:t,under:n,span:r,above:i,work:a,change:o,S:s,from:c,colors:l,taken:u,engine:d,w:f}){kr=!0;let p=t instanceof HTMLElement?t:null,m=p?.contains(document.activeElement)?document.activeElement:null;p&&(p.inert=!0);let h=()=>{!p||!p.inert||(p.inert=!1,m?.isConnected&&document.activeElement===document.body&&m.focus({preventScroll:!0}))},{canvas:g,renderer:_,pictures:v}=f,y=document.documentElement,b=innerWidth,x=innerHeight,S=u?.lean.canvas.isConnected?u:null,C=!S,T=S?S.lean:C?null:jr(e,r,t,i),E=S?.gather??0,D=S?.haze??0,O=Nr(t,e,s.sink,E),ee=()=>s.beat>0?Er(s.beat):void 0,k=c===`center`,A=k?`center`:c===`left`||c===`right`?`horizontal`:`vertical`,j=c===`right`,M=c===`top`,N=W(Math.sqrt(b*x/ur),.6,2.2),te=b/N,P=x/N,F=fn(A),ne=F;for(let[e,t]of Object.entries({...k&&!C?fr:null,...s.wave}))typeof t==`number`&&Number.isFinite(t)&&(ne[e]=t);F.palette=yr(l,s.palette),F.cornerRadius=0,F.hairlineWidth/=Math.sqrt(N),F.particleSize/=Math.sqrt(N);let I=xr(ce(document.body)),L=I?dn(F):F,R=pn(L),re=Fn(L),z={data:new Float32Array(re.length*3),count:0},B=bn(),V={x:0,y:0,a:0},H=k&&n?.isConnected?n.getBoundingClientRect():null,ie=j?b-e.x:e.x,ae=M?x-e.y:e.y,U;if(k)U=H&&H.width>0?{x:H.left,y:H.top,w:H.width,h:H.height}:{x:ie-29*N,y:ae-29*N,w:58*N,h:58*N};else if(A===`horizontal`){let e=x-48*N;U={x:-20*N,y:(x-e)/2,w:40*N,h:e}}else{let e=b-48*N;U={x:(b-e)/2,y:x-20*N,w:e,h:40*N}}let oe={x:U.x/N,y:U.y/N,w:U.w/N,h:U.h/N},se=Math.min(2,devicePixelRatio||1,Math.sqrt(dr/(b*x))),le=Math.max(1,Math.round(b*se)),ue=Math.max(1,Math.round(x*se)),G=e=>e.hasAttribute(`data-glass-skip`)||e===t,de=(e,t)=>{let n=v[e];n.isConnected||document.body.appendChild(n),(n.width!==le||n.height!==ue)&&(n.width=le,n.height=ue);let r=n.getContext(`2d`);return r?(r.setTransform(j?-se:se,0,0,M?-se:se,j?le:0,M?ue:0),r.globalAlpha=1,r.fillStyle=ce(document.body),r.fillRect(0,0,b,x),w(r,document.body,{origin:{left:0,top:0},region:{left:0,top:0,right:b,bottom:x},skip:G}),_.setScreen(n,te,P,L.blur,t),!0):!1},fe=(e=0,t=0)=>{let n=B.radius-60;if(n<=0)return`none`;let r=[],i=(n,i)=>r.push(`${(n-e).toFixed(1)}px ${(i-t).toFixed(1)}px`);for(let[e,t]of[[-.02,-.02],[1.02,-.02],[1.02,1.02],[-.02,1.02],[-.02,-.02]])i(e*b,t*x);let a=Math.cos(B.tilt),o=Math.sin(B.tilt);for(let e=0;e<=56;e++){let t=e/56*Math.PI*2,r=((Math.cos(t)>=0?B.spine:-B.spine)+n*Math.cos(t))/B.squash,s=n*Math.sin(t),c=(B.ox+a*r-o*s)*N,l=(B.oy+o*r+a*s)*N;i(j?b-c:c,M?x-l:l)}return`polygon(evenodd, ${r.join(`, `)})`},pe=60+L.swell+12,K=`waiting`,me=performance.now(),he=0,q=0,J=0,ge=1,Y={gather:E,haze:D},X=!1,Z=null,_e=null,ve=new Set,ye=()=>{for(let e of f.cut??[])e.style.clipPath=``},be=()=>{let e=!!Z&&!B.hasCleared;Z?.skipTransition(),T?.end(),T=null,h(),e&&X&&(X=!1,de(1,`content`))},xe=e=>{be(),e instanceof PointerEvent&&e.isPrimary&&e.button===0&&Dr(e)},Se=()=>{Z=null,_e?.cancel(),_e=null,ye();for(let e of er)removeEventListener(e,xe,!0);y.removeAttribute(`data-sweep`),cr(ve),t?.removeAttribute(`data-sweep-kept`),K===`run`&&be()},Ce=()=>{J=performance.now(),ge=Y.gather,K=`run`},we=e=>e.catch(()=>{}).then(()=>{be(),X=!1,de(0,`content`),requestAnimationFrame(Ce)}),Te=()=>{if(K=`turn`,!mr(f)){Ee(),Promise.resolve().then(o).catch(()=>{});return}T?.still(),de(0,`content`),g.width!==le&&(g.width=le),g.height!==ue&&(g.height=ue),g.style.width=`${b}px`,g.style.height=`${x}px`,g.style.transform=j||M?`scale(${j?-1:1}, ${M?-1:1})`:``,_.clear(),document.body.appendChild(g),or(ve),y.setAttribute(`data-sweep`,``),H&&t?.setAttribute(`data-sweep-kept`,``);let e=Promise.resolve(),n=!1,r=document.startViewTransition(async()=>{f.primed||_.prime(B,L,jn(0,te,P,0,L.rimPulse),{data:new Float32Array(3),count:1}),f.primed=!0,e=Promise.resolve().then(o),n=!await Promise.race([e.then(()=>!0,()=>!0),Er($n).then(()=>!1)]),n||(X=de(1,`revealed`),or(ve))});Z=r,r.finished.catch(()=>{}).then(Se),r.ready.then(()=>{if(n){r.skipTransition(),we(e);return}if(H)try{_e=y.animate({opacity:[1,0]},{duration:1e3,fill:`both`,easing:`linear`,pseudoElement:`::view-transition-old(sweep-keep)`}),_e.pause()}catch{}for(let e of er)addEventListener(e,xe,{capture:!0,passive:!0});Ce()},()=>void we(e))},Ee=()=>{T?.end(),T=null,O.end(),Z?.skipTransition(),ye(),_.lost||_.clear(),g.remove(),kr=!1,gr(),h()};Promise.all([a,Er(C?0:s.gather)]).then(ee).then(()=>{he=performance.now(),q=Y.gather,K=`snap`},Ee);let De=H?Math.max(...[H.left,H.right].flatMap(e=>[H.top,H.bottom].map(t=>Math.hypot(e-(H.left+H.width/2),t-(H.top+H.height/2))))):0;return d.drive(()=>{if(!kr)return!1;let e=performance.now(),{gather:t,haze:n}=Y;if(C&&K===`snap`)return Te(),!0;if(C&&K===`waiting`)return!0;if(K===`waiting`||K===`snap`){let r=W((e-me)/(s.gather+s.beat));if(t=E+Math.max(0,s.hold-E)*Cr(r)*r,n=D,K===`snap`){let r=Math.max(s.strike,q),i=r>0?s.snap*(1-q/r):0,a=i>0?W((e-he)/i):1;if(t=q+(r-q)*wr(a),n=D+(1-D)*Cr(a),a>=1)return Y={gather:t,haze:n},T?.lean(t,n),O.to(t),Te(),!0}}else if(K===`run`){if(_.lost)return Ee(),!1;let r=e-J,i=W(r/(R*1e3)),a=Math.max(0,1-Math.max(0,r-L.anticipation*1e3)/Math.max(1,s.letGo))**2;if(t=ge*a,n=Math.min(1,ge)*a,i>=1)return Ee(),!1;if(On(i,oe,te,P,L,null,B),Z){if(B.hasCleared)be();else if(f.cut){f.cut[0].style.clipPath=fe();let e=T?.canvas.getBoundingClientRect();f.cut[1].style.clipPath=e?fe(e.left,e.top):``}_e&&(_e.currentTime=Cr(W((B.radius*N-De-24)/(.3*x)))*1e3)}let o=0;for(let e of re)In(e,B,oe,L,V),!(V.a<=.002)&&(z.data[o*3]=V.x,z.data[o*3+1]=V.y,z.data[o*3+2]=Math.floor(e.size*10)+Math.min(V.a,.999),o++);z.count=o,_.setSize(te,P),_.setBlur(L.blur),_.render(B,L,jn(i*R,te,P,0,L.rimPulse),z,{floor:0,gain:1,round:!0,same:!X,light:I,release:X?pe:0})}return Y={gather:t,haze:n},T?.lean(t,n),O.to(t),!0}),!0}var Cr=e=>e*e*(3-2*e),wr=e=>1-(1-e)**3,Tr=e=>{let t=e.replace(`#`,``),n=parseInt(t.length===3?t.replace(/./g,`$&$&`):t,16)||0;return[(n>>16)/255,(n>>8&255)/255,(n&255)/255]},Er=e=>new Promise(t=>setTimeout(t,e));function Dr(e){let t=t=>{if(r(),t.target!==document.documentElement)return;let n=document.elementFromPoint(e.clientX,e.clientY);!(n instanceof HTMLElement)||n===document.documentElement||(t.stopImmediatePropagation(),n.closest(`a[href], button, input, select, textarea, summary, [tabindex]`)?.focus({preventScroll:!0}),n.click())},n=setTimeout(()=>r(),1500),r=()=>{clearTimeout(n),removeEventListener(`click`,t,!0)};addEventListener(`click`,t,!0)}function Or({zone:e,along:t,lag:n,center:r,sideways:i,far:a}){let o=n+e,s=Math.ceil((o+e+1.5*t)/4),c=s*4,l=document.createElement(`canvas`);l.width=i?s:96,l.height=i?96:s;let u=l.getContext(`2d`);if(!u)return null;let d=u.createImageData(l.width,l.height);for(let t=0;t<96;t++){let c=W(((t+.5)/96-r)/.5,-1,1),u=o-n*c*c;for(let n=0;n<s;n++){let r=W(((n+.5)*4-u+e)/(2*e)),o=a?s-1-n:n;d.data[(i?t*l.width+o:o*l.width+t)*4+3]=Math.round(255*r*r*(3-2*r))}}u.putImageData(d,0,0);let f=l.toDataURL(`image/png`),p=new Image;return p.src=f,p.decode?.().catch(()=>{}),{url:f,length:c,crest:o,read:p}}var kr=!1,Ar=()=>typeof document<`u`&&!document.hidden&&typeof document.startViewTransition==`function`&&!matchMedia(`(prefers-reduced-motion: reduce)`).matches,jr=(e,t,n,r)=>on(e,{span:t??Math.min(innerWidth,innerHeight),keep:n,soft:Mr(n),above:r,skip:n&&(e=>e===n)}),Mr=e=>{if(!e?.hasAttribute(`data-sweep-keep`))return 0;let t=getComputedStyle(e);return Math.max(0,Math.min(parseFloat(t.paddingTop),parseFloat(t.paddingRight),parseFloat(t.paddingBottom),parseFloat(t.paddingLeft))||0)};function Nr(e,t,n,r){let i=n>0&&e instanceof HTMLElement?e:null;if(!i)return{to:e=>{},end:()=>{}};let a=i.getBoundingClientRect(),o={origin:i.style.transformOrigin,transform:i.style.transform};return i.style.transformOrigin=`${t.x-a.left}px ${t.y-a.top}px`,{to:e=>void(i.style.transform=`scale(${(1/(1+n*Q.pull*Math.max(0,e-r))).toFixed(4)})`),end:()=>{i.style.transformOrigin=o.origin,i.style.transform=o.transform}}}var Pr=null;function Fr({at:e,keep:t,under:n=t,span:r,above:i,tune:a,work:o,change:s,...c}){let l={...Zn,...a},u=c.from??l.from,d=c.colors===void 0?l.colors:c.colors,f=Pr;Pr=null;let p=Ar()&&!kr?fe():null,m=p&&l.look===`wave`?pr():null;if(p&&m)return Sr({point:e,keep:t,under:n,span:r,above:i,work:o,change:s,S:l,from:u,colors:d?.length?d:null,taken:f,engine:p,w:m});p&&!f&&rn();let h=p&&ir();if(!p||!h)return f?.lean.end(),!1;kr=!0;let g=t instanceof HTMLElement?t:null,_=g?.contains(document.activeElement)?document.activeElement:null;g&&(g.inert=!0);let{canvas:v,gl:y,at:b}=h,x=document.documentElement,S=innerWidth,C=innerHeight,w=Math.min(2,devicePixelRatio||1),T=f?.lean.canvas.isConnected?f:null,E=T?T.lean:jr(e,r,t,i),D=T?.gather??0,O=T?.haze??0,ee=Nr(t,e,l.sink,D),k=()=>l.beat>0?Er(l.beat):void 0,A=d?.length?d:null,j=u===`center`,M=u===`left`||u===`right`,N=u===`bottom`||u===`right`,te=l.wake>0&&!!A,P=Math.max(.2,l.linger),F=te?P:Math.max(.2,Math.sqrt(4.6/l.tight)),ne=Math.hypot(Math.max(e.x,S-e.x),Math.max(e.y,C-e.y))/C,I=j?{start:0,end:ne+F}:{start:-.2,end:1+F+l.curve},L=W(M?e.y/C:e.x/S),R=(e,t)=>{let n=N?1-t:t;return M?[n*S,e*C]:[e*S,n*C]},re=(t,n=0,r=0)=>{let i=I.start+(I.end-I.start)*t,a=[],o=(e,t)=>a.push(`${(e-n).toFixed(1)}px ${(t-r).toFixed(1)}px`);if(j){for(let[e,t]of[[-.02,-.02],[1.02,-.02],[1.02,1.02],[-.02,1.02],[-.02,-.02]])o(e*S,t*C);for(let t=0;t<=48;t++){let n=t/48*Math.PI*2;o(e.x+Math.cos(n)*i*C,e.y+Math.sin(n)*i*C)}return`polygon(evenodd, ${a.join(`, `)})`}for(let e=0;e<=32;e++){let t=-.02+1.04*e/32,n=W((t-L)/.5,-1,1);o(...R(t,i-l.curve*n*n))}return o(...R(1.02,i+3)),o(...R(-.02,i+3)),`polygon(${a.join(`, `)})`},z=M?S:C,B=j?0:Math.max(0,l.soft)*.5*z/Math.sqrt(l.tight),V=B>0?Or({zone:B,along:z,lag:l.curve*z,center:L,sideways:M,far:N}):null,H=((j?ne:1+l.curve+B/z)-I.start)/(I.end-I.start),ie=Math.round(S*w),ae=Math.round(C*w);v.width!==ie&&(v.width=ie),v.height!==ae&&(v.height=ae),v.style.width=`${S}px`,v.style.height=`${C}px`,y.viewport(0,0,v.width,v.height),y.uniform2f(b.uRes,v.width,v.height),y.uniform1f(b.uTight,l.tight),y.uniform2f(b.uTravel,I.start,I.end),y.uniform1f(b.uHue,h.hue),y.uniform1f(b.uBrightness,x.getAttribute(`data-theme`)===`dark`?l.dim:l.brightness),y.uniform1f(b.uSwell,l.swell),y.uniform1f(b.uCurve,l.curve),y.uniform1f(b.uCenter,L),y.uniform1f(b.uFrom,Xn.indexOf(u)),y.uniform2f(b.uOrigin,e.x*w,e.y*w),y.uniform1f(b.uEdge,l.edge*w),y.uniform1f(b.uTones,l.tones),y.uniform1f(b.uWake,l.wake*w),y.uniform1f(b.uLine,Math.max(.5,l.line)*w),y.uniform1f(b.uDots,l.dots),y.uniform1f(b.uDpr,w),y.uniform1f(b.uLinger,P);let U=j&&n?n.getBoundingClientRect():null,oe=()=>{let e=n?.isConnected?n.getBoundingClientRect():null;if(!n||!e||e.width<=0)return;let t=Math.min(e.width/2,e.height/2,parseFloat(getComputedStyle(n).borderTopLeftRadius)||0);y.uniform4f(b.uUnder,(e.left+e.width/2)*w,(e.top+e.height/2)*w,e.width/2*w,e.height/2*w),y.uniform1f(b.uUnderR,t*w)};y.uniform4f(b.uUnder,0,0,0,0),U&&oe();let se=U?Math.max(Math.hypot(U.left-e.x,U.top-e.y),Math.hypot(U.right-e.x,U.top-e.y),Math.hypot(U.left-e.x,U.bottom-e.y),Math.hypot(U.right-e.x,U.bottom-e.y)):0,ce=[(se+24)/(I.end*C),(se+24)/(I.end*C)+.3/I.end].map(e=>W(e,0,.98)),le=e=>1-Cr(W((e-ce[0])/Math.max(.001,ce[1]-ce[0])));if(y.uniform1f(b.uStops,+!!A),A)for(let e=0;e<4;e++)y.uniform3f(b[`uC${e}`],...Tr(A[e%A.length]));let{a:ue,b:G,c:de,d:pe}=l.palette;y.uniform3f(b.uPalA,ue[0],ue[1],ue[2]),y.uniform3f(b.uPalB,G[0],G[1],G[2]),y.uniform3f(b.uPalC,de[0],de[1],de[2]),y.uniform3f(b.uPalD,pe[0],pe[1],pe[2]),y.clearColor(0,0,0,0),y.clear(y.COLOR_BUFFER_BIT),document.body.appendChild(v);let K=l.hold>=l.strike,me=`waiting`,he=performance.now(),q=0,J=0,ge=0,Y=1,X=1,Z={gather:D,haze:O,progress:0,strength:0},_e=null,ve=[],ye=new Set,be=()=>{_e?.skipTransition(),E?.end(),E=null},xe=e=>{be(),e instanceof PointerEvent&&e.isPrimary&&e.button===0&&Dr(e)},Se=()=>{_e=null;for(let e of ve)e.cancel();ve=[];for(let e of er)removeEventListener(e,xe,!0);x.removeAttribute(`data-sweep`),cr(ye),t?.removeAttribute(`data-sweep-kept`),me===`run`&&be()},Ce=()=>{ge=performance.now(),Y=Z.strength,X=Z.gather,me=`run`},we=()=>{me=`turn`,E?.still(),or(ye),x.setAttribute(`data-sweep`,``),U&&t?.setAttribute(`data-sweep-kept`,``);let e=Promise.resolve(),n=!1,r=document.startViewTransition(async()=>{e=Promise.resolve().then(s),n=!await Promise.race([e.then(()=>!0,()=>!0),Er($n).then(()=>!1)]),n||or(ye)});_e=r,r.finished.catch(()=>{}).then(Se),r.ready.then(()=>{if(n){r.skipTransition(),e.catch(()=>{}).then(()=>{be(),requestAnimationFrame(Ce)});return}let t=(e,t=0,n=0)=>{try{let r=x.animate({clipPath:[re(0,t,n),re(1,t,n)]},{duration:1e3,fill:`both`,easing:`linear`,pseudoElement:e});r.pause(),ve.push(r)}catch{}},i=(e,t=0,n=0)=>{if(!V)return!1;try{let r=e=>{let r=(I.start+(I.end-I.start)*e)*z-V.crest,i=N?z-r-V.length:r;return M?`${(i-t).toFixed(1)}px ${-n}px`:`${-t}px ${(i-n).toFixed(1)}px`},i=M?`${V.length}px ${C}px`:`${S}px ${V.length}px`,a=`url("${V.url}")`,o=x.animate({maskImage:[a,a],maskSize:[i,i],maskRepeat:[`no-repeat`,`no-repeat`],maskPosition:[r(0),r(1)]},{duration:1e3,fill:`both`,easing:`linear`,pseudoElement:e});return o.pause(),ve.push(o),!0}catch{return!1}},a=(e,n=0,r=0)=>void(i(e,n,r)||t(e,n,r));a(`::view-transition-old(root)`);let o=E?.canvas.getBoundingClientRect();if(o&&a(`::view-transition-new(sweep-lean)`,o.left,o.top),U)try{let e=x.animate({opacity:[1,1,0,0],offset:[0,ce[0],ce[1],1]},{duration:1e3,fill:`both`,easing:`linear`,pseudoElement:`::view-transition-old(sweep-keep)`});e.pause(),ve.push(e)}catch{}for(let e of er)addEventListener(e,xe,{capture:!0,passive:!0});Ce()},()=>e.catch(()=>{}).then(()=>{be(),Ce()}))},Te=()=>{E?.end(),E=null,ee.end(),_e?.skipTransition(),v.remove(),kr=!1,gr(),g&&(g.inert=!1,_?.isConnected&&document.activeElement===document.body&&_.focus({preventScroll:!0}))};return Promise.all([o,Er(l.gather)]).then(k).then(()=>{q=performance.now(),J=Z.gather,me=`snap`},Te),p.drive(()=>{if(!kr)return!1;let e=performance.now(),{gather:t,haze:n,progress:r,strength:i}=Z,a={along:0,ring:0};if(me===`waiting`||me===`snap`){let a=W((e-he)/(l.gather+l.beat));if(t=D+Math.max(0,l.hold-D)*Cr(a)*a,n=K?Math.max(O,Math.min(1,t)):O,i=(K?1:.55)*Cr(a),r=l.peek*Cr(a),me===`snap`){let r=Math.max(l.strike,J),a=r>0?l.snap*(1-J/r):0,o=a>0?W((e-q)/a):1;t=J+(r-J)*wr(o),n=O+(1-O)*Cr(o),i=Math.max(i,Cr(o)),o>=1&&we()}}else if(me===`run`){let o=e-ge,s=W(o/l.run),c=Math.max(0,1-o/l.release)**2;t=X*c,n=Math.min(1,X)*c;let u=l.rippleRun>0?W(o/l.rippleRun):1;a={along:Q.peek+(1-Q.peek)*(1-(1-u)**2.4),ring:l.ripple*(1-u)**1.2*Cr(W(o/l.ramp))},r=l.peek+(1-l.peek)*(1-(1-s)**2.4),i=(te?1-Cr(W((s-.7)/.3)):(1-s)**1.2)*(Y+(1-Y)*Cr(W(o/l.ramp)));for(let e of ve)e.currentTime=W(r)*1e3;if(_e&&r>=H&&be(),s>=1)return Te(),!1}return Z={gather:t,haze:n,progress:r,strength:i},E?.lean(t,n),ee.to(t),E?.ripple(a.along,a.ring),y.uniform1f(b.uTime,(e-h.born)/1e3),y.uniform1f(b.uProgress,r),y.uniform1f(b.uAlpha,W(i*l.alpha,0,1.5)),y.uniform1f(b.uUnderA,me===`run`?le(r):1),y.uniform1f(b.uDusk,W(l.dusk)*W(t)),U&&oe(),y.clear(y.COLOR_BUFFER_BIT),y.drawArrays(y.TRIANGLE_STRIP,0,4),!0}),!0}var Ir=e=>e.closest(`[data-glass-value]`)??e;function Lr(e,t=Zn.from){let n=Ir(e),r=n.getBoundingClientRect(),i=t===`center`&&n.matches(`[data-glass-value], [role="slider"]`),a={x:i?r.right-r.height/2:r.left+r.width/2,y:r.top+r.height/2},o=0;for(let e of document.querySelectorAll(`[data-sweep-above]`))o=Math.max(o,e.getBoundingClientRect().bottom);let s=o<a.y?o:0,c=t===`top`?{x:a.x,y:s}:t===`bottom`?{x:a.x,y:innerHeight}:t===`left`?{x:0,y:a.y}:t===`right`?{x:innerWidth,y:a.y}:a,l=t===`center`&&o<a.y?(a.y-o)/Q.reach:1/0,u=i&&n.querySelector(`[data-glass-slide="disc"]`)||n;return{at:c,keep:n.closest(`[data-sweep-keep]`)??n,under:u,span:Math.min(innerWidth,innerHeight,l),above:s,from:t}}var Rr={sm:{host:`h-8 pl-4 text-[13px]`,drop:`size-8 [&_svg]:size-3.5`,apart:52,merged:30,cap:32},md:{host:`h-10 pl-5 text-sm`,drop:`size-10 [&_svg]:size-4`,apart:65,merged:36,cap:40},lg:{host:`h-12 pl-6 text-[15px]`,drop:`size-12 [&_svg]:size-[18px]`,apart:78,merged:42,cap:48}},zr={clear:`border border-black/10 bg-white/60 text-neutral-900 shadow-sm backdrop-blur-md dark:border-white/15 dark:bg-white/10 dark:text-white data-[glass-tone=dark]:text-white data-[glass-tone=light]:text-neutral-900`,tinted:``},Br={duration:.25,gap:.01},Vr=.25,Hr=.54,Ur=.6,Wr=`
@keyframes glass-letter{from{opacity:0;filter:blur(10px) brightness(0)}}
[data-glass-letter]{animation:glass-letter var(--glass-letter-time,.4s) var(--glass-letter-ease,ease-out) both;animation-delay:calc(var(--glass-c,0) * .01s)}
@keyframes glass-fade{from{opacity:0}}
@media (prefers-reduced-motion:reduce){[data-glass-letter]{animation:glass-fade .15s ease-out both}}
`,Gr=e=>`linear-gradient(${e},transparent,#000 8px,#000 calc(100% - 8px),transparent)`,Kr={maskImage:`${Gr(`to right`)},${Gr(`to bottom`)}`,maskComposite:`intersect`,WebkitMaskImage:`${Gr(`to right`)},${Gr(`to bottom`)}`,WebkitMaskComposite:`source-in`},qr={scale:`var(--glass-bend, 1)`},Jr=`duration-300 ease-[cubic-bezier(.2,.8,.2,1)] motion-reduce:transition-none`,Yr={viewBox:`0 0 24 24`,fill:`none`,stroke:`currentColor`,strokeLinecap:`round`,strokeLinejoin:`round`,"aria-hidden":!0},Xr=()=>(0,Y.jsxs)(`svg`,{...Yr,strokeWidth:`2`,children:[(0,Y.jsx)(`path`,{d:`M4 12h14`}),(0,Y.jsx)(`path`,{d:`m11 5 7 7-7 7`})]}),Zr=()=>(0,Y.jsx)(`svg`,{...Yr,strokeWidth:`2.5`,"data-glass-spin":``,children:(0,Y.jsx)(`path`,{d:`M21 12a9 9 0 1 1-6.22-8.56`})}),Qr=()=>(0,Y.jsx)(`svg`,{...Yr,strokeWidth:`2.5`,children:(0,Y.jsx)(`path`,{"data-glass-draw":``,d:`M4.5 12.75l6 6 9-13.5`})});function $r({children:e,onAction:t,onActionError:n,pendingLabel:r,successLabel:i,errorLabel:a,resetAfter:o=0,resetKey:s,icon:c,sweep:l=!1,material:u=`clear`,surface:d,size:f=`md`,tint:p,className:m=``,type:h=`button`,...g}){let _=Rr[f],v=te(d,p===void 0&&!m.includes(`--glass-tint`)?M:`liquid`),[y,b]=(0,J.useState)(`idle`),[x,S]=(0,J.useState)(!1),[C,w]=(0,J.useState)(!1),[T,E]=(0,J.useState)(),[D,O]=(0,J.useState)(0),ee=(0,J.useRef)(null),k=(0,J.useRef)(!0),j=y===`pending`?r??e:y===`success`?i??e:x?a??e:e;(0,J.useEffect)(()=>{let e=ee.current;if(!e)return;let t=new ResizeObserver(()=>E(e.offsetWidth));return t.observe(e),()=>t.disconnect()},[]),(0,J.useEffect)(()=>(k.current=!0,()=>{k.current=!1}),[]),(0,J.useEffect)(()=>{if(y!==`success`||!o)return;let e=setTimeout(()=>b(`idle`),o);return()=>clearTimeout(e)},[y,o]);let N=(0,J.useRef)(0),P=(0,J.useRef)(void 0),F=(0,J.useRef)(s);(0,J.useEffect)(()=>{Object.is(F.current,s)||(F.current=s,N.current++,P.current?.(),b(`idle`),S(!1))},[s]);let ne=e=>{if(y!==`idle`)return e.preventDefault();let t=e.currentTarget;return new Promise(e=>{P.current=e,I(t)})},I=e=>{let r=++N.current,i=()=>k.current&&r===N.current;w(!0),S(!1),b(`pending`);let a=new Promise(e=>e(t())),o=()=>{i()&&(b(`success`),O(e=>e+1),P.current?.())},s=e=>{i()&&(b(`idle`),S(!0),P.current?.()),n?.(e)},c=l===!0?{}:l||null;if(!c)return void a.then(o,s);let d=()=>{if(!i())return;let e;return(0,ge.flushSync)(()=>{o(),e=c.change?.()}),e},f=Lr(e,c.from);u===`clear`&&(f.under=null),Fr({...f,colors:c.colors,tune:c.tune,work:a,change:d})?a.catch(s):a.then(d,s)},L=C?{"data-glass-in":``}:{},R=typeof j==`string`,re=C?R?Br.duration+Br.gap*Math.max(0,Array.from(j).length-1):Vr:0,B=Math.max(re,C?Hr:0)+Ur;return(0,Y.jsxs)(z,{type:h,"data-glass-host":``,"data-glass-tempo":`quick`,"data-state":y,"aria-disabled":y!==`idle`||void 0,pendingAnnouncement:``,onClick:ne,style:{paddingRight:_.merged},className:`inline-flex shrink-0 cursor-pointer items-center rounded-full font-semibold whitespace-nowrap outline-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-40 aria-disabled:cursor-default data-disabled:cursor-not-allowed data-disabled:opacity-40 ${_.host} ${zr[u]} ${m}`,...g,children:[(0,Y.jsx)(A,{material:u,surface:v,tint:p,droplet:y===`idle`?`apart`:`merged`,pulse:D,pulseHold:B}),(0,Y.jsx)(`style`,{href:`liquid-glass-letters`,precedence:`default`,children:Wr}),(0,Y.jsxs)(`span`,{"aria-hidden":!0,className:`relative -m-4 box-content inline-flex overflow-hidden p-4 transition-[width] ${Jr}`,style:{width:T,...Kr,...qr},children:[(0,Y.jsx)(`span`,{ref:ee,className:`invisible absolute`,children:j}),R?(0,Y.jsx)(`span`,{children:Array.from(j,(e,t)=>(0,Y.jsx)(`span`,{...C?{"data-glass-letter":``}:{},style:{"--glass-c":t},children:e},t))},y):(0,Y.jsx)(`span`,{...L,children:j},y)]}),(0,Y.jsx)(`span`,{"aria-hidden":!0,className:`shrink-0 transition-[width] ${Jr}`,style:{width:y===`idle`?_.apart-_.merged:0}}),y===`idle`&&(0,Y.jsx)(`span`,{"aria-hidden":!0,"data-glass-fallback":``,className:`pointer-events-none absolute inset-y-2 w-px bg-current opacity-20`,style:{right:_.cap}}),(0,Y.jsx)(`span`,{"aria-hidden":!0,"data-glass-drop":``,className:`pointer-events-none absolute top-0 right-0 flex items-center justify-center transition-[translate] [&_svg]:shrink-0 ${Jr} ${_.drop}`,style:{...qr,translate:y===`idle`?void 0:`-3px`},children:(0,Y.jsx)(`span`,{className:`flex`,...L,children:y===`pending`?(0,Y.jsx)(Zr,{}):y===`success`?(0,Y.jsx)(Qr,{}):c??(0,Y.jsx)(Xr,{})},y)}),(0,Y.jsx)(`span`,{className:`sr-only`,children:e}),(0,Y.jsx)(`span`,{role:`status`,className:`sr-only`,children:y===`pending`?r??``:y===`success`?i??``:x?a??``:``})]})}var ei=e=>e.transform!==`none`||e.translate!==`none`||e.scale!==`none`||e.rotate!==`none`;function ti(e,t){for(let n=e;n&&n!==t;){if(n!==e&&(n.scrollLeft||n.scrollTop)||ei(getComputedStyle(n)))return!0;n=n.parentElement}return!1}function ni(e,t){let n={x:e.offsetLeft+t.clientLeft,y:e.offsetTop+t.clientTop};if(t===e.ownerDocument.body||ti(e,t))return n;let r=e.getBoundingClientRect(),i=t.getBoundingClientRect(),a=ii(t),o=(r.left-i.left)*a.width/i.width+t.scrollLeft,s=(r.top-i.top)*a.height/i.height+t.scrollTop;return{x:Math.abs(o-n.x)<1?o:n.x,y:Math.abs(s-n.y)<1?s:n.y}}function ri(e){let t=0,n=0;for(let r=e;r;r=r.offsetParent){let e=r.offsetParent;if(!e){t+=r.offsetLeft,n+=r.offsetTop;continue}let i=ni(r,e);t+=i.x,n+=i.y}return{x:t,y:n}}function ii(e){let t=getComputedStyle(e),n=(...e)=>e.reduce((e,n)=>e+(parseFloat(t.getPropertyValue(n))||0),0),r=t.boxSizing!==`border-box`,i=parseFloat(t.width)+(r?n(`padding-left`,`padding-right`,`border-left-width`,`border-right-width`):0),a=parseFloat(t.height)+(r?n(`padding-top`,`padding-bottom`,`border-top-width`,`border-bottom-width`):0);return{width:Number.isFinite(i)?i:e.offsetWidth,height:Number.isFinite(a)?a:e.offsetHeight}}function ai(e,t){let n=ri(e),r=ri(t),i=n.x-r.x-t.clientLeft,a=n.y-r.y-t.clientTop,{width:o,height:s}=ii(e),c={width:t.scrollWidth,height:t.scrollHeight};return{left:i,top:a,width:o,height:s,right:c.width-(i+o),bottom:c.height-(a+s)}}function oi(e){let t=()=>{let t=e.list(),n=e.active();e.write(n&&t?ai(n,t):void 0)},n=typeof ResizeObserver>`u`?void 0:new ResizeObserver(t),r=new Set,i=()=>{let i=e.list(),a=new Set(i?[i,...i.querySelectorAll(e.itemSelector)]:[]);for(let e of r)a.has(e)||(r.delete(e),n?.unobserve(e));for(let e of a)r.has(e)||(r.add(e),n?.observe(e));t()},a=e.subscribe(i);return queueMicrotask(i),()=>{a(),n?.disconnect()}}function si(e,t,n){if(!e||!t)return`none`;let[r,i]=n===`vertical`?[e.top,t.top]:[e.left,t.left];return i===r?`none`:n===`vertical`?i>r?`down`:`up`:i>r?`right`:`left`}function ci(){let e;return(t,n)=>(e===void 0&&n&&(e=t),e===t)}function li(e,t){let{store:n}=e,r=t.key,a=t.remember??!0,o=i(),s=ci(),c=null,l=!1,u=e=>{l=!0,n.set({[r]:e}),l=!1},d=null,f=null,m=()=>t.orientation?.()??`vertical`,h=e=>t.disabled?.(e)??!1,g=e=>t.focusable?.(e)??!0,_=e=>t.preferred?.(e)??!1;function v(e=_){let t=o.list();return!t.length||d&&!t.some(({part:e})=>e.key===d.key&&g(e))?void 0:Ke(t.map(({part:t})=>({key:t.key,disabled:h(t),focusable:g(t),preferred:e(t)})),c)}function y(){let e=v();e!==void 0&&u(e)}let b=!1,x=!1;function S(e){x||=e,!b&&(b=!0,C(()=>{b=!1,y(),E(),x&&t.onItemsChange?.(),x=!1}))}function w(e,t){let n=d={key:e,from:t},r=c;a&&(c=e),u(e),setTimeout(()=>{E(),d===n&&(d=null,c===e&&(c=r),S(!1))})}let T=e=>(e.focus(),e.ownerDocument.activeElement===e);function E(){if(!d)return;let e=o.list().find(({part:e})=>e.key===d.key);if(!e||!g(e.part))return;let t=e.el.ownerDocument.activeElement;(t!==d.from&&t!==null&&t!==e.el.ownerDocument.body||T(e.el))&&(d=null)}let D=n.get()[r];e.onDestroy(n.subscribe(()=>{let e=D;D=n.get()[r],D===null&&e!==null&&!l&&(c=null),D===e&&o.size()&&S(!1)}));function O(){return o.list().filter(({part:e})=>g(e)).map(({part:e,el:t})=>({key:e.key,props:e.props,el:t}))}let ee={bind(e,t){let i=o.add({key:t.key,el:e,part:t});if(d?.left&&d.from===e){let i=d.key;d.key=t.key,c===i&&(c=t.key),n.get()[r]===i&&u(t.key),e.ownerDocument.activeElement===e&&(f=e)}let s=()=>{f=e,a&&ee.remember(t.key)},l=()=>{f===e&&(f=null)};e.addEventListener(`focus`,s),e.addEventListener(`blur`,l);let m=h(t),g=_(t),v=p(t,()=>{(h(t)!==m||_(t)!==g)&&(m=h(t),g=_(t),S(!1))});return S(!0),()=>{v(),e.removeEventListener(`focus`,s),e.removeEventListener(`blur`,l);let a=e.ownerDocument,o=!!a&&(a.activeElement===e||f===e&&a.activeElement===a.body);if(f===e&&(f=null),i(),o&&!d&&n.get()[r]===t.key){let n=d={key:t.key,from:e,left:!0};setTimeout(()=>{d===n&&(d=null,S(!1))})}S(!0)}},tabIndex(e,n){let i=e[r]??null;if(i!==null)return i===n.key?`0`:`-1`;let a=t.claims?t.claims(e,n):!h(n)&&g(n);return s(n.key,a)?`0`:`-1`},keydown(e,n){if(e.defaultPrevented||e.altKey)return;let r=O(),i=r.find(e=>e.el===n);if(!i)return;let a=U(n),o;if(t.move)o=t.move(e,{from:i,items:r,rtl:a});else if(!e.ctrlKey&&!e.metaKey){let n=We(e.key,m(),a);n!==void 0&&(o=r[qe(r.indexOf(i),n,r.length,t.loop?.()??!1)]?.key)}if(o===void 0)return;e.preventDefault();let s=r.find(e=>e.key===o);return(!s||s!==i&&!T(s.el))&&w(o,n),{key:o,from:i.key,shift:e.shiftKey}},items:O,focus(e){if(e!==void 0){let t=o.list().find(({part:t})=>t.key===e);if(t&&g(t.part)&&T(t.el))return;w(e,typeof document>`u`?null:document.activeElement);return}let t=o.list();(t.find(e=>e.key===D)??t[0])?.el.focus()},remember(e){a&&(c=e,u(e))},check:y,stopFor:e=>o.list().some(({part:t})=>e(t))?v(e):void 0};return ee}function ui(e,t={}){let n=e.value===void 0?e.defaultValue??null:e.value;return{value:n,initial:n,disabled:!!e.disabled,readOnly:!!e.readOnly,required:!!e.required,name:e.name,form:e.form,formDisabled:!1,stop:null,exiting:[],...t}}function di(e){return{disabled:!!e.disabled,readOnly:!!e.readOnly,required:!!e.required,name:e.name,form:e.form,...e.defaultValue===void 0?{}:{initial:e.defaultValue},...e.value===void 0?{}:{value:e.value}}}var fi=e=>e instanceof HTMLButtonElement;function pi(e,t={group:`group`,item:`root`}){let{id:n,store:r,options:i,element:a,props:o}=e,s=H(e),u=!1,d=e=>!e.props?.disabled&&!V(r.get()),f=li(e,{slot:t.item,key:`stop`,remember:!1,disabled:e=>!d(e),focusable:d,preferred:e=>r.get().value===e.key,claims:(e,t)=>(e.value??t.key)===t.key,move(e,{from:t,items:n,rtl:r}){if(e.shiftKey)return;let a=Ge(e.key,r);if(a!==void 0)return n[qe(n.indexOf(t),a,n.length,i().loop??!0)].key}}),p=(e,t,n)=>[...n.filter(e=>e!==t),...e!==null&&h(e)&&!n.includes(e)?[e]:[]];S(e,[`exiting`,`stop`],(e,t)=>{if(!(`value`in e)||e.value===t.value)return;let n=e.value??null,r=f.stopFor(e=>e.key===n);return{exiting:p(t.value,n,t.exiting),...r!==void 0&&{stop:r}}});let m=r.get().value;r.subscribe(()=>{let{value:e,exiting:t}=r.get();if(e===m)return;let n=m;m=e,u=!0,r.set({exiting:p(n,e,t)}),f.check()});let h=e=>!!a(`indicator`,e)?.isConnected,g=()=>{let e=a(t.group);if(k(e))return e;let{value:n}=r.get();return n===null?void 0:a(`input`,n)},_={id:n,getValue:()=>r.get().value,isChanged:()=>u,setValue(e,{reason:n=`imperative`,event:i}={}){let a={reason:n,event:i},c=r.get();if(V(c)||c.readOnly||e!==null&&o(t.item,e)?.disabled)return!1;let l=s(`value`,e,a);return l&&n!==`restore`&&P(g()),l},focus:()=>f.focus(),form:()=>k(a(t.group))?.form??Qe(e,`input`)[0]?.el?.form??null,internal:{check:(e,t)=>_.setValue(e,t),reset(){l(i().value,i().defaultValue)||s(`value`,r.get().initial,{reason:`reset`})},restore(e){s(`value`,e||null,{reason:`restore`})},setFormDisabled(e){r.set({formDisabled:e})},finishExit(e){r.set({exiting:r.get().exiting.filter(t=>t!==e)})},roving:f,group:()=>a(t.group),radio:e=>a(t.item,e),itemProps:e=>o(t.item,e)??{},anchor:()=>(f.items()[0]??Qe(e,t.item)[0])?.el,onKeyDown(e,t){if(e.altKey||e.ctrlKey||e.metaKey)return;if(e.key===`Enter`){e.preventDefault(),e.repeat||c(_.form());return}if(e.key===` `){fi(t)||e.preventDefault();return}let n=f.keydown(e,t);n&&n.key!==n.from&&!r.get().readOnly&&_.setValue(n.key,{reason:`list-navigation`,event:e})}}};return _}var mi=pi;function hi(e,t,n){return{checked:e.value===t,disabled:!!n.disabled||V(e),readOnly:e.readOnly,required:e.required}}function gi(e,t,n){let{checked:r,disabled:i}=hi(e,t,n);return{"data-checked":r?``:void 0,"data-unchecked":r?void 0:``,"data-disabled":i?``:void 0,"data-readonly":e.readOnly?``:void 0,"data-required":e.required?``:void 0}}function _i(e,t,n){let r=L(e,{value:()=>n.get().value,state:()=>n.get().value??``,restore:t.internal.restore,valueMissing:()=>n.get().required&&n.get().value===null,message:()=>re(`radio`),anchor:t.internal.anchor,focus:t.focus,reset:t.internal.reset,disabled:t.internal.setFormDisabled,subscribe:n.subscribe}),i=n=>{n.target===e&&t.focus()},a=null,o=e=>{a=V(n.get())?e.target?.closest?.(`label`)??null:null},s=t=>{let n=a;a=null;let r=t.target;n?.control===r&&r!==e&&r.blur()},c=e.ownerDocument;return e.addEventListener(`click`,i),e.addEventListener(`focusin`,s),c.addEventListener(`pointerdown`,o,!0),()=>{r(),e.removeEventListener(`click`,i),e.removeEventListener(`focusin`,s),c.removeEventListener(`pointerdown`,o,!0)}}var vi=e=>({"aria-orientation":e.orientation,"data-orientation":e.orientation,"aria-required":e.required?`true`:void 0,"aria-readonly":e.readOnly?`true`:void 0,"aria-disabled":V(e)?`true`:void 0,"data-disabled":V(e)?``:void 0,"data-readonly":e.readOnly?``:void 0,"data-required":e.required?``:void 0});function yi(e,t,n=()=>({})){return{group:e({role:`radiogroup`,keys:{none:`Focus stays on a radio, whose keydown handles them.`},state:t,attrs:vi,bind:(e,{api:t,store:n})=>_i(e,t,n)}),item:e({role:`radio`,focus:`roving`,keys:[`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`,`Enter`,` `],props:{value:`string`,disabled:`boolean`},selects:ve({value:({key:e})=>[e,null],stop:({key:e})=>[e,null],exiting:[]}),state:(e,{key:t,props:n})=>hi(e,t,n),attrs:(e,{key:t,props:r,api:i})=>{let{checked:a,disabled:o}=hi(e,t,r);return{type:`button`,"aria-checked":String(a),disabled:r.disabled?``:void 0,"aria-disabled":o?`true`:void 0,tabindex:o?r.disabled?void 0:`-1`:i.internal.roving.tabIndex(e,{key:t,props:r}),...gi(e,t,r),...n(e,t,i)}},press({api:e,key:t,props:n},r){r?.preventDefault(),!n.disabled&&e.internal.check(t,{reason:`item-press`,event:r})},on:{mousedown:(e,{store:t,key:n,props:r})=>{hi(t.get(),n,r).disabled&&e.preventDefault()},keydown:(e,{api:t,el:n})=>t.internal.onKeyDown(e,n),keyup:(e,{api:t,el:n,key:r,props:i})=>{e.key===` `&&!fi(n)&&!i.disabled&&t.internal.check(r,{reason:`item-press`,event:e})}},bind(e,t){let n=t.api.internal.roving.bind(e,t),r=B(e);return()=>{r(),n()}}}),input:e({props:{value:`string`,disabled:`boolean`},attrs:(e,{id:t,key:n,props:r})=>({type:`radio`,name:e.name??(e.required?t:void 0),value:n,form:e.form,checked:e.initial===n?``:void 0,required:e.required?``:void 0,disabled:e.disabled||r.disabled?``:void 0,"aria-hidden":`true`,tabindex:`-1`,style:T}),bind:(e,{api:t,store:n,key:r})=>N(e,{checked:()=>n.get().value===r,subscribe:n.subscribe,focus:t.focus,control:()=>t.internal.radio(r),activate:e=>{t.internal.itemProps(r).disabled||t.internal.check(r,{reason:`item-press`,event:e})},reset:t.internal.reset,disabled:t.internal.setFormDisabled})})}}var bi={group:`root`,item:`item`},xi=[`left`,`right`,`top`,`bottom`,`width`,`height`],Si=e=>Ue(e.orientation,`horizontal`),Ci=ne({name:`segmented-control`,options:{value:`string`,defaultValue:`string`,onValueChange:`callback`,disabled:`boolean`,readOnly:`boolean`,required:`boolean`,name:`string`,form:`string`,loop:`boolean`,orientation:`string`,controller:`value`},state:e=>ui(e,{orientation:Si(e),direction:`none`}),sync:e=>({...di(e),orientation:Si(e)}),api:e=>mi(e,bi),slots:e=>{let{group:t,item:n,input:r}=yi(e,e=>({value:e.value,disabled:V(e),readOnly:e.readOnly,required:e.required,orientation:e.orientation??`horizontal`}));return{root:t,item:n,input:r,indicator:e({role:`presentation`,state:e=>({value:e.value,orientation:e.orientation??`horizontal`,direction:e.direction??`none`}),attrs:e=>({"data-orientation":e.orientation,"data-activation-direction":e.direction??`none`}),bind(e,{api:t,store:n}){let r=n.get().value,i=e=>e===null?void 0:t.internal.radio(e)?.getBoundingClientRect();return oi({list:()=>t.internal.group()??e.parentElement,active:()=>{let{value:e}=n.get();return e===null?void 0:t.internal.radio(e)},itemSelector:`[role="radio"]`,subscribe:t=>n.subscribe(()=>{if(n.get().value===r)return;let a=si(i(r),i(n.get().value),n.get().orientation??`horizontal`);r=n.get().value,e.setAttribute(`data-activation-direction`,a),n.set({direction:a}),t()}),write(t){for(let n of xi)t?e.style.setProperty(`--segmented-control-indicator-${n}`,`${t[n]}px`):e.style.removeProperty(`--segmented-control-indicator-${n}`)}})}})}},agent:{actions:[`setValue`],closed:!0}}),wi=s(Ci,{indicator:`span`});function Ti({value:e,defaultValue:t,onValueChange:n,disabled:r,readOnly:i,required:a,name:o,form:s,loop:c,orientation:l,controller:u,debug:d,render:f,...p}){let g=pe(J.useContext(q)),_=h(Ci,{value:e,defaultValue:t,onValueChange:n,disabled:r||g?.disabled,readOnly:i,required:a,name:o??g?.name,form:s,loop:c,orientation:l,controller:u,debug:d});return m(_,`root`,{},{...p,render:me(g,`div`,f)})}function Ei(e){return m(Ci,`input`,e,{},`input`)}function Di({value:e,disabled:t,render:n,...r}){let i=(0,Y.jsx)(Ei,{value:e,disabled:t});return m(Ci,`item`,{value:e,disabled:t},{...r,render:me(null,`button`,n,i)},`button`)}wi.Indicator;var Oi=80,ki=Oi*1.35/120,Ai=.12,ji=.35,Mi=100,Ni=80;function Pi(e,t,n){let r=getComputedStyle(e).borderTopLeftRadius;return r.endsWith(`%`)?Math.min(t,n)*parseFloat(r)/100:parseFloat(r)||0}var Fi=new WeakMap;function Ii(e,t,n,r,i,a,o,s){let c=Fi.get(t);c||Fi.set(t,c=new Map);let l=c.get(n);if(!l){let e=t.cloneNode(!0);e.removeAttribute(`class`),e.setAttribute(`xmlns`,`http://www.w3.org/2000/svg`),e.setAttribute(`width`,String(a)),e.setAttribute(`height`,String(o)),e.style.color=n,l=new Image,l.onload=s,l.src=`data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(e))}`,c.set(n,l)}l.complete&&l.naturalWidth&&e.drawImage(l,r,i,a,o)}var Li=e=>!!e&&e!==`transparent`&&!/rgba\(.*,\s*0\)$/.test(e)&&!/\/\s*0\)$/.test(e);function Ri(e,t,n,r,i,a){let o=n.getBoundingClientRect(),s=document.createRange(),c=(e,t)=>{if(t!==`uppercase`&&t!==`lowercase`)return e;let n;try{n=Intl.getCanonicalLocales(document.documentElement.lang)[0]}catch{}return t===`uppercase`?e.toLocaleUpperCase(n):e.toLocaleLowerCase(n)},l=n=>{if(n instanceof HTMLCanvasElement||n.hasAttribute(`data-glass-highlight`))return;let u=getComputedStyle(n);if(u.display===`none`||u.visibility===`hidden`)return;let d=n.getBoundingClientRect(),f=d.left-o.left,p=d.top-o.top;if(n instanceof SVGSVGElement){if(d.width<1||d.height<1)return;e&&Ii(e,n,i(u.color),f,p,d.width,d.height,a),t&&Ii(t,n,r,f,p,d.width,d.height,a);return}if(e&&u.display!==`contents`&&d.width>1&&d.height>1){let t=u.backgroundColor,n=u.borderTopStyle===`none`?0:parseFloat(u.borderTopWidth)||0,r=n>0?u.borderTopColor:``,i=Li(t)||Li(r)?Math.min(parseFloat(u.borderTopLeftRadius)||0,d.width/2,d.height/2):0;Li(t)&&(e.beginPath(),e.roundRect(f,p,d.width,d.height,i),e.fillStyle=t,e.fill()),Li(r)&&(e.beginPath(),e.roundRect(f+n/2,p+n/2,d.width-n,d.height-n,Math.max(0,i-n/2)),e.lineWidth=n,e.strokeStyle=r,e.stroke())}for(let a of n.childNodes)if(a instanceof Element)l(a);else if(a.nodeType===Node.TEXT_NODE&&a.textContent?.trim()){s.selectNodeContents(a);let n=s.getBoundingClientRect();if(n.width<1)continue;let l=c(a.textContent.trim(),u.textTransform);for(let a of[e,t]){if(!a)continue;a.font=`${u.fontStyle} ${u.fontWeight} ${u.fontSize} ${u.fontFamily}`,a.letterSpacing=u.letterSpacing===`normal`?`0px`:u.letterSpacing,a.textAlign=`left`,a.textBaseline=`alphabetic`;let t=a.measureText(l);a.fillStyle=a===e?i(u.color):r,a.fillText(l,n.left-o.left,n.top-o.top+(n.height-t.fontBoundingBoxAscent-t.fontBoundingBoxDescent)/2+t.fontBoundingBoxAscent)}}};l(n)}function zi({value:e,orientation:t,disabled:n=!1,surface:r}){let i=te(r),a=i!==`liquid`,o=i===`frosted`,s=(0,J.useRef)(null),c=(0,J.useRef)(null);return(0,J.useEffect)(()=>{let e=s.current,r=e?.parentElement,l=e?.getContext(`2d`),u=n?null:fe();if(!e||!r||!l||!u)return;let d=window.matchMedia(`(prefers-reduced-motion: reduce)`),f=null,p=!1,m=!1,h=!1,g=-1,_=!1,v=null,y=null,b=!1,x=!1,S=0,C=0,T=null,D=[0,0,0],k=[1,1,1],A=`white`,j=[1,1,1],M=e=>{let[t,n,r]=e.map(e=>e<=.04045?e/12.92:((e+.055)/1.055)**2.4);return .2126*t+.7152*n+.0722*r},N=e=>{let t=u.resolveColor(e),n=M([0,1,2].map(e=>G(j[e],t[e],t[3]))),r=M(j);return(Math.max(n,r)+.05)/(Math.min(n,r)+.05)},te=e=>N(A)>=N(e)?A:e,P={x:0,v:0},F={x:0,v:0},ne={x:0,v:0},I={x:0,v:0},L={x:0,v:0},R={x:0,v:0},re={x:1,v:0},z=e=>{P.x=e.x,F.x=e.y,ne.x=e.w,I.x=e.h,L.x=e.r??Math.min(e.w,e.h)/2,P.v=F.v=ne.v=I.v=L.v=0},B=()=>[...r.querySelectorAll(`[role="radio"], [role="tab"]`)].map(e=>{let t=r.getBoundingClientRect(),n=e.getBoundingClientRect();return{el:e,x:n.left-t.left+n.width/2,y:n.top-t.top+n.height/2,w:n.width,h:n.height}}),V=e=>e.length>=2&&Math.min(...e.map(e=>e.x+e.w/2))>Math.max(...e.map(e=>e.x-e.w/2))&&Math.max(...e.map(e=>e.y))-Math.min(...e.map(e=>e.y))>.5,H=()=>{if(t===`vertical`||t===`horizontal`)m=t===`vertical`;else{let e=r.getAttribute(`aria-orientation`)??r.getAttribute(`data-orientation`);m=e===`vertical`||e===`horizontal`?e===`vertical`:V(B())}r.style.touchAction=m?`pan-x`:`pan-y`},ie=(e,t,n,r,i)=>{if(m){let e=n.map(e=>e.y);return{x:r.x,y:W(t,Math.min(...e),Math.max(...e)),w:r.w,h:r.h,r:i}}let a=n.map(e=>e.x);return{x:W(e,Math.min(...a),Math.max(...a)),y:r.y,w:r.w,h:r.h,r:i}},ae=(e,t,n=B())=>{let r=m&&V(n),i=null,a=1/0;for(let o of n){let n=m?Math.abs(o.y-t)+(r?0:Math.max(0,Math.abs(o.x-e)-o.w/2)*4):Math.abs(o.x-e)+Math.abs(o.y-t)*4;n<a&&(a=n,i=o)}return i},U=()=>{p=!1,R.x=R.v=0,b=x=!1,re.x=1,re.v=0,T?.cancel(),T=null,f&&z(f),K.canvas.width=K.canvas.height=0,K.stale=!0,delete r.dataset.glassMoving,delete r.dataset.glassTraveling,q.dirty=!0,setTimeout(()=>{let e=r.querySelector(`[data-glass-highlight]`)?.parentElement;!p&&e&&(A=getComputedStyle(e).color)},400)},oe=!1,pe=()=>{p||!f||(z(f),p=!0,K.stale=!0)},K={canvas:document.createElement(`canvas`),key:``,stale:!0},me=()=>{q.dirty=!0,u.wake()},he=(t,n,i,a)=>{let o=r.getBoundingClientRect(),s=r.offsetWidth+2*n.x,c=r.offsetHeight+n.top+n.bottom,l=t.getTransform().a,d={left:o.left-n.x,top:o.top-n.top},f=`${Math.round(d.left)}:${Math.round(d.top)}:${s}:${c}:${l}`;if(K.stale||K.key!==f){K.stale=!1,K.key=f,K.canvas.width=Math.round(s*l),K.canvas.height=Math.round(c*l);let e=K.canvas.getContext(`2d`);e.setTransform(l,0,0,l,0,0);let t=u.resolveColor(ce(r.parentElement));e.fillStyle=le([t[0],t[1],t[2]]),e.fillRect(0,0,s,c),w(e,document.body,{origin:d,region:{...d,right:d.left+s,bottom:d.top+c},skip:e=>e===r||e.hasAttribute(`data-glass-skip`),onStale:()=>{K.stale=!0,me()}})}t.drawImage(K.canvas,-n.x,-n.top,s,c);let p=r.querySelector(`:scope > canvas`);p&&p!==e&&p.width>1&&t.drawImage(se(p),parseFloat(p.style.left),parseFloat(p.style.top),parseFloat(p.style.width),parseFloat(p.style.height));let m=a<1&&r.querySelector(`[data-glass-highlight]`);m&&(t.globalAlpha=1-a,t.fillStyle=getComputedStyle(m).backgroundColor,t.fill(i),t.globalAlpha=1)},q={canvas:e,ctx:l,dirty:!1,visible:!1,step:(e,t)=>{if(!p||!f)return!1;if(t)return U(),!1;let n=f,i=v!==null||y!==null;if(i){let e=B(),t=v??P.x,r=y??F.x,i=ae(t,r,e);i&&e.length&&(n=ie(t,r,e,i,f.r))}else b&&(n={x:P.x,y:F.x,w:ne.x,h:I.x,r:f.r});let a=i?de.drag:de.slide,o=ue(P,n.x,a,e),s=ue(F,n.y,a,e),c=ue(ne,n.w,a,e),l=ue(I,n.h,a,e),d=n.r!==null&&ue(L,n.r,a,e),g=!i&&Math.hypot(P.x-n.x,F.x-n.y)>(m?f.h:f.w)*.06;oe&&!g&&!h&&!b&&!x&&u.light(q,{brief:!0}),oe=g;let _=h||g||b;!_||x?delete r.dataset.glassTraveling:`glassMoving`in r.dataset&&(r.dataset.glassTraveling=``);let S=ue(R,+!!_,de.press,e),C=ue(re,+!x,de.press,e);if(x&&re.x<.02)return U(),!1;let w=o||s||c||l||S||d||C;return!w&&!h&&!b&&!u.lit(q)&&U(),w},lens:()=>{if(!p||!f)return null;let t=W(re.x,0,1.15);if(t<.02)return null;let n=W(R.x,-.12,1.15),s=W(R.x),c=1-s,l=Math.max(f.h,I.x),d=Math.round(l*.3+6),m=Math.round(l*1.1+8),h=r.getBoundingClientRect(),g=I.x/Oi*t,_=1+ji*n,v=ne.x/2*(1+Ai*n)*t,y=I.x/2*_*t,b=G(Oi*.42,62*ki,s),x=f.r===null,S=x?999:Math.min(L.x*_*t,v,y),C=(e,t)=>{if(e.translate(16,d),t?.translate(16,d),a){let t=new Path2D;t.roundRect(P.x-v,F.x-y,2*v,2*y,S),he(e,{x:16,top:d,bottom:m},t,s)}Ri(o?null:e,t,r,A,te,me)};return{left:-16,top:-d,width:r.offsetWidth+32,height:r.offsetHeight+d+m,unit:g,cx:16+P.x,cy:d+F.x,hx:v,hy:y,radius:S,bodyX:0,bevel:x?b:Math.min(b,S/g*1.2),band:x?void 0:b*.35,shadow:.12*G(.55,1,s),shadowSoftness:34*ki*G(.6,1,s),shadowOffset:22*ki*G(.5,1,s),strength:s,color:D,surface:k,edgeClear:0,face:o?O(i,2*v,2*y,r.dataset.glassTone===`dark`):void 0,refraction:{tab:o?{lift:Math.max(s,1e-4),size:Math.max(0,n),zoom:1+.16*Math.max(0,n),dark:r.dataset.glassTone===`dark`,px:2*y/78}:void 0,paint:a&&!o?e=>C(e,null):(e,t)=>C(e,t),refract:G(6,37,s)*ki*G(.06,1,s),magnify:.12*s,dispersion:.12*s,blurCenter:a?.35*s:G(.35,4,c),blurEdge:a?2.2*s:G(2.2,4,c),frost:a?0:c},cursorLight:!0,pointerLight:!0,reflection:{height:l,paint:(t,n)=>{ee(t,document.body,{left:h.left-16,top:h.top-d,width:r.offsetWidth+32,height:r.offsetHeight+d+m},n,{skip:t=>t===e||t.hasAttribute(`data-glass-skip`),onStale:()=>{q.dirty=!0,u.wake()}})}},screenX:h.left+P.x,screenY:h.top+F.x}},drawn:()=>{!p||`glassMoving`in r.dataset||(r.dataset.glassMoving=``,r.dataset.glassTraveling=``)},lost:()=>{clearTimeout(S),clearTimeout(C),h=!1,g=-1,v=y=null,U()}},J=()=>{let e=r.querySelector(`[data-glass-highlight]`),t=e?.parentElement;if(!e||!t)return null;let n=r.getBoundingClientRect(),i=t.getBoundingClientRect();if(i.width<2||i.height<2)return null;let a=u.resolveColor(getComputedStyle(e).backgroundColor);D=[a[0],a[1],a[2]];let o=u.resolveColor(ce(r.parentElement));k=[o[0],o[1],o[2]];let s=u.resolveColor(getComputedStyle(r).backgroundColor);j=[G(o[0],s[0],s[3]),G(o[1],s[1],s[3]),G(o[2],s[2],s[3])];let c=getComputedStyle(t);p||(A=c.color);let l=Pi(e,i.width,i.height);(c.overflowX!==`visible`||c.overflowY!==`visible`)&&(l=Math.max(l,Pi(t,i.width,i.height)));let d=i.width,f=i.height;return{x:i.left-n.left+d/2,y:i.top-n.top+f/2,w:d,h:f,r:l>=Math.min(d,f)/2-.5?null:l}},ge=e=>{let t=A,n=f,r=J();if(!(r&&n&&Math.abs(r.x-n.x)<.5&&Math.abs(r.y-n.y)<.5&&Math.abs(r.w-n.w)<.5&&Math.abs(r.h-n.h)<.5&&r.r===n.r)){if(b&&(b=x=!1,clearTimeout(C),T?.cancel(),T=null),!e||_||!r||!n||!q.visible||d.matches){f=r,p&&!h&&U();return}A=t,pe(),f=r,u.wake()}};c.current=ge,ge(!1);let Y=0,X=0,Z=!1,_e=e=>e.clientX-r.getBoundingClientRect().left,ve=e=>e.clientY-r.getBoundingClientRect().top,ye=()=>{if(S=0,!h||p||!f||!q.visible)return;let e=B();if(!e.length)return;let t=v??Y,n=y??X,i=ae(t,n,e);if(!i)return;z(ie(t,n,e,i,f.r)),re.x=re.v=0,R.x=1,R.v=0,b=p=!0,v=t,y=n;let a=r.querySelector(`[data-glass-highlight]`);T=a?.animate([{opacity:getComputedStyle(a).opacity},{opacity:0}],{duration:140,easing:`ease-out`,fill:`both`})??null,u.wake()},be=()=>{C=0,!(!b||h)&&(x=!0,T?.reverse(),u.wake())},xe=e=>{if(e.pointerId!==g)return;let t=_e(e),n=ve(e);!Z&&Math.abs(m?n-X:t-Y)<4||(Z=!0,m?y=n:v=t,S&&(clearTimeout(S),ye()),u.wake())},Se=e=>{if(e.pointerId===g){if(g=-1,removeEventListener(`pointermove`,xe),removeEventListener(`pointerup`,Se),removeEventListener(`pointercancel`,Se),clearTimeout(S),S=0,h=!1,Z&&(v!==null||y!==null)&&e.type===`pointerup`){let e=ae(v??P.x,y??F.x);e&&!e.el.querySelector(`[data-glass-highlight]`)?(e.el.dispatchEvent(new MouseEvent(`mousedown`,{bubbles:!0,cancelable:!0,button:0})),e.el.click()):b=!1}b&&(e.type===`pointercancel`?be():C=window.setTimeout(be,Ni)),v=y=null,u.wake()}},Ce=e=>{if(_=!1,e.button!==0||g!==-1||d.matches||!f||!q.visible)return;let t=e.target instanceof Element?e.target.closest(`[role="radio"], [role="tab"]`):null;t&&(clearTimeout(S),clearTimeout(C),x&&U(),H(),h=!0,g=e.pointerId,Z=!1,Y=_e(e),X=ve(e),!p&&!t.querySelector(`[data-glass-highlight]`)&&!t.matches(`:disabled, [aria-disabled="true"], [data-disabled]`)?S=window.setTimeout(ye,Mi):pe(),addEventListener(`pointermove`,xe),addEventListener(`pointerup`,Se),addEventListener(`pointercancel`,Se),u.wake())},we=()=>{_=!0},Te=e=>{g!==-1&&e.preventDefault()};r.addEventListener(`pointerdown`,Ce),r.addEventListener(`keydown`,we,{capture:!0}),r.addEventListener(`dragstart`,Te);let Ee=r.style.touchAction;H();let De=new MutationObserver(()=>H());De.observe(r,{attributes:!0,attributeFilter:[`aria-orientation`,`data-orientation`]});let Oe=``,ke=0,Ae=()=>{if(!q.visible||a)return;let e=r.getBoundingClientRect(),t=`${Math.round(e.left+scrollX)}:${Math.round(e.top+scrollY)}`;t!==Oe&&(Oe=t,r.toggleAttribute(`data-glass-over-text`,E(r)))},je=e=>{e.target instanceof Element&&(Oe=``),clearTimeout(ke),ke=window.setTimeout(Ae,120)};addEventListener(`scroll`,je,{passive:!0,capture:!0});let Me=new IntersectionObserver(e=>{q.visible=e[e.length-1].isIntersecting,Ae()});Me.observe(r);let Ne=new ResizeObserver(()=>{Oe=``,Ae(),H(),p||ge(!1)});return Ne.observe(r),u.add(q),u.prepare(o?[`tab`,`lit`]:[]),()=>{u.remove(q),l.clearRect(0,0,e.width,e.height),Me.disconnect(),clearTimeout(ke),removeEventListener(`scroll`,je,{capture:!0}),r.removeAttribute(`data-glass-over-text`),Ne.disconnect(),De.disconnect(),r.removeEventListener(`pointerdown`,Ce),r.removeEventListener(`keydown`,we,{capture:!0}),r.removeEventListener(`dragstart`,Te),removeEventListener(`pointermove`,xe),removeEventListener(`pointerup`,Se),removeEventListener(`pointercancel`,Se),clearTimeout(S),clearTimeout(C),T?.cancel(),r.style.touchAction=Ee,c.current=null,delete r.dataset.glassMoving,delete r.dataset.glassTraveling}},[n,t,i]),(0,J.useEffect)(()=>{c.current?.(!0)},[e]),(0,Y.jsxs)(Y.Fragment,{children:[(0,Y.jsx)(F,{}),(0,Y.jsx)(`canvas`,{ref:s,"aria-hidden":!0,style:{position:`absolute`,zIndex:30,maxWidth:`none`,pointerEvents:`none`,width:0,height:0}})]})}var Bi={pointerLight:!1},Vi=`[[data-glass-over-text]&]:bg-neutral-100/90 [[data-glass-over-text]&]:backdrop-blur-[3px] dark:[[data-glass-over-text]&]:bg-neutral-900/90`,Hi=`[[data-glass-over-text]_&]:not-hover:text-neutral-600 dark:[[data-glass-over-text]_&]:not-hover:text-neutral-300`,Ui={sm:`h-7 px-3 text-xs gap-1.5 [&_svg]:size-3.5`,md:`h-8 px-3.5 text-[13px] gap-1.5 [&_svg]:size-4`,lg:`h-10 px-4 text-sm gap-2 [&_svg]:size-4`},Wi={sm:`rounded-[18px]`,md:`rounded-[20px]`,lg:`rounded-[24px]`};function Gi({options:e,value:t,onValueChange:n,orientation:r=`horizontal`,name:i,size:a=`md`,surface:o,highlightClassName:s,className:c=``,...l}){let u=te(o,s||/(^|\s)!?bg-/.test(c)?`liquid`:M),d=u!==`liquid`,f=s??(d?`bg-black/[0.075] dark:bg-black/[0.34]`:`bg-white dark:bg-neutral-700`),p=r===`vertical`,m=/(^|\s)!?rounded-/.test(c)?``:p?Wi[a]:`rounded-full`;return(0,Y.jsxs)(Ti,{"aria-label":l[`aria-label`],value:t,onValueChange:e=>{e!==null&&n(e)},orientation:r,name:i,"data-glass-host":``,className:`relative isolate inline-flex ${p?`flex-col items-stretch`:`items-center`} gap-1 ${m} ${d?`bg-white/70 backdrop-blur-md dark:bg-neutral-800/70`:`bg-black/[0.05] dark:bg-white/[0.08] ${/(^|\s)!?bg-/.test(c)?``:Vi}`} p-1 ${c}`,children:[d&&(0,Y.jsx)(A,{surface:u,swell:!1,optics:Bi}),(0,Y.jsx)(zi,{value:t,orientation:r,surface:u}),e.map(e=>{let n=e.value===t;return(0,Y.jsxs)(Di,{value:e.value,"aria-label":e[`aria-label`],className:`relative inline-flex cursor-pointer items-center justify-center rounded-full font-semibold whitespace-nowrap transition-colors duration-200 outline-none [[data-glass-moving]_&]:transition-none select-none focus-visible:ring-2 focus-visible:ring-[#3291FF] [&_svg]:shrink-0 ${Ui[a]} ${d?`text-neutral-900 dark:text-white`:n?`text-neutral-900 dark:text-white [[data-glass-traveling]_&]:text-neutral-500 dark:[[data-glass-traveling]_&]:text-neutral-400`:`text-neutral-500 hover:text-neutral-900 dark:text-neutral-400 dark:hover:text-white ${Hi}`}`,children:[n&&(0,Y.jsx)(`span`,{"aria-hidden":!0,"data-glass-highlight":``,className:`absolute inset-0 rounded-full [[data-glass-moving]_&]:opacity-0 ${f}`}),e.icon&&(0,Y.jsx)(`span`,{className:`relative z-20 flex`,children:e.icon}),e.label!==void 0&&e.label!==null&&e.label!==``&&(0,Y.jsx)(`span`,{className:`relative z-20`,children:e.label})]},e.value)})]})}function Ki(e){let t=``;for(let n in e){let r=e[n];r!==void 0&&(t+=`${t?`;`:``}${n}:${r}`)}return t}function qi(e,{orientation:t=`horizontal`,dir:n=`ltr`,arrows:r=`all`}={}){if(ae(e))return null;if(e.key===`Home`)return{bound:`min`};if(e.key===`End`)return{bound:`max`};if(e.key===`PageUp`||e.key===`PageDown`)return{direction:e.key===`PageUp`?1:-1,size:`large`};let i=n===`rtl`&&t===`horizontal`?-1:1,a=r===`horizontal`?0:e.key===`ArrowUp`?1:e.key===`ArrowDown`?-1:0,o=r===`vertical`?0:e.key===`ArrowRight`?i:e.key===`ArrowLeft`?-i:0,s=a||o;return s?{direction:s,size:e.shiftKey?`large`:e.altKey?`small`:`step`}:null}function Ji(e,t,n){return Yi(t>0?e[t-1]:void 0,e[t+1],n)}function Yi(e,t,n){let r=n.minStepsBetweenThumbs*n.step,i=vt(n),a=ft(e===void 0?n.min:e+r,n.min,i);return{lower:a,upper:ft(t===void 0?i:t-r,a,i)}}function Xi(e,t,n,r){let{lower:i,upper:a}=Ji(e,t,r),o=ft(bt(n,r),i,a);if(o===e[t])return e;let s=e.slice();return s[t]=o,s}function Zi(e,t){return e.map(e=>ft(e,t.min,t.max)).sort((e,t)=>e-t)}function Qi(e,{shiftKey:t=!1,rtl:n=!1,orientation:r=`horizontal`}={},i,a,o){let s=qi({key:e,shiftKey:t},{orientation:r,dir:n?`rtl`:`ltr`});return s?`bound`in s?s.bound===`min`?a.lower:a.upper:St(i,s,o):null}function $i(e,t){let n=0;for(let r=1;r<e.length;r++)Math.abs(e[r]-t)<Math.abs(e[n]-t)&&(n=r);let r=ea(e,n);return r.length===1?{index:n,stack:r}:t<e[n]?{index:r[0],stack:r}:t>e[n]?{index:r[r.length-1],stack:r}:{index:null,stack:r}}function ea(e,t){let n=[];for(let r=0;r<e.length;r++)e[r]===e[t]&&n.push(r);return n}function ta(e,t){return t<0?e[0]:e[e.length-1]}function na(e,t){return t.max>t.min?ra((ft(e,t.min,t.max)-t.min)/(t.max-t.min)*100):0}function ra(e){return Math.round(e*1e4)/1e4}function ia(e,t,{rtl:n=!1,vertical:r=!1}={}){let i=r?(t.top+t.height-e.y)/t.height:n?(t.left+t.width-e.x)/t.width:(e.x-t.left)/t.width;return Number.isFinite(i)?ft(i,0,1):0}function aa(e,t){return t.min+ft(e,0,1)*(t.max-t.min)}var oa=e=>V(e)||e.readOnly,sa=e=>Array.isArray(e)?e:[e];function ca(e){let t={};return sa(e).forEach((e,n)=>t[n]=e),t}function la(e,t){return Array.isArray(t)?e[t.length]===void 0&&t.every((t,n)=>Object.is(e[n],t)):Object.is(e[0],t)&&e[1]===void 0}var ua=(e,t)=>Array.isArray(t)?e:e[0];function da(e){return{min:e.min,max:e.max,step:e.step,largeStep:e.largeStep,minStepsBetweenThumbs:e.minStepsBetweenThumbs}}function fa(e){return{min:e.min??0,max:e.max??100,step:e.step&&e.step>0?e.step:1}}function pa(e,t){let n=fa(t);return Array.isArray(e)?Zi(e,n):ft(e,n.min,n.max)}function ma(e){let t=fa(e);return{...t,largeStep:e.largeStep??t.step*10,minStepsBetweenThumbs:e.minStepsBetweenThumbs??0,orientation:Ue(e.orientation,`horizontal`),disabled:!!e.disabled,readOnly:!!e.readOnly,required:!!e.required,name:e.name,form:e.form,format:e.format,locale:e.locale}}function ha(e,t){let n=typeof t.format==`function`?t.format:Ot(t.format,t.step);return kt(e,He(t),n)}function ga(e){return e.join(`/`)}function _a(e){return Array.isArray(e.value)?ga(e.value):String(e.value)}function va(e){let{store:t,options:n,element:r}=e,i=H(e),o=a(e),s=oe(e.onDestroy),c,u,d=()=>da(t.get()),f=()=>sa(t.get().value),p=()=>{let e=r(`root`);return k(e)?e:r(`input`)};function m(e,n,r,a,o=!0){if(e===f())return!1;let s=i(`value`,ua(e,t.get().value),{reason:n,event:r,thumb:a});return s&&(a!==null&&t.set({last:a}),o&&P(p(),[`input`])),s}function h(e,n,r,i=null,a=!0){let s=t.get().value;v(e,s)||(o(`value`,s,{reason:n,event:r,thumb:i}),a&&P(p(),[`change`]))}let g=e=>r(`thumb-input`,String(e));function _(e,r,a){let o=sa(pa(e,n())),s=o.reduce((e,t,n)=>Xi(e,n,t,d()),o);return!v(s,f())&&i(`value`,ua(s.slice(),t.get().value),{reason:r,event:a,thumb:null})}let b={getValue:()=>t.get().value,setValue:(e,{reason:n=`imperative`,event:r}={})=>!oa(t.get())&&_(e,n,r),focus:(e=0)=>g(e)?.focus(),internal:{press(e,n){if(!s.accepts(e)||oa(t.get())||c)return;let i=(r(`track`)??n).getBoundingClientRect(),a=U(n),o=t.get().orientation===`vertical`,l=(e,t)=>aa(ia({x:e,y:t},i,{rtl:a,vertical:o}),d()),u=e.target.closest(`[data-slot="slider-thumb"]`),f=u&&n.contains(u)?Number(u.getAttribute(`data-index`)??0):null;e.preventDefault();let p=b.internal.begin(l(e.clientX,e.clientY),f,e);g(p)?.focus({preventScroll:!0}),s.start(n,e,{onMove:e=>b.internal.move(l(e.x,e.y),e.event),onEnd:e=>b.internal.end(e)})},begin(e,n,r){let i=t.get().value,a,o,s=0;n===null?({index:a,stack:o}=$i(f(),e),a!==null&&m(Xi(f(),a,e,d()),`track-press`,r,a)):(o=ea(f(),n),a=o.length>1?null:n,s=e-f()[n]);let l=a??o[0];return c={index:a,stack:o,offset:s,start:i,reason:`track-press`,event:r},t.set({active:l}),l},move(e,n){if(!c)return;let r=e-c.offset;if(c.index===null){let e=Math.sign(r-f()[c.stack[0]]);if(e===0)return;c.index=ta(c.stack,e),g(c.index)?.focus({preventScroll:!0}),t.set({active:c.index})}m(Xi(f(),c.index,r,d()),`drag`,n,c.index)&&(c.reason=`drag`,c.event=n)},end(e){let n=c;c=void 0,t.set({active:null}),n&&h(n.start,n.reason,e,n.index)},adjust(e,n,r){if(t.get().readOnly)return;let i=t.get().value;m(Xi(f(),e,n,d()),`accessibility-adjust`,r,e,!1),h(i,`accessibility-adjust`,r,e,!1)},keydown(e,n,r){let i=t.get();if(V(i))return;let a=f()[n]??i.min,o=Qi(e.key,{shiftKey:e.shiftKey,rtl:U(r),orientation:i.orientation},a,Ji(f(),n,d()),d());o!==null&&(e.preventDefault(),!i.readOnly&&(u??={start:i.value,thumb:n},u.event=e,m(Xi(f(),n,o,d()),`step-key`,e,n)))},commitKeys(e){if(!u)return;let{start:t,thumb:n,event:r}=u;u=void 0,h(t,`step-key`,e??r,n)},reset(){l(n().value,n().defaultValue)||i(`value`,t.get().initial,{reason:`reset`,thumb:null})},restore(e){let n=At(e);n&&_(ua(n,t.get().value),`restore`)},setFormDisabled(e){t.set({formDisabled:e})},submitted:()=>t.get().name===void 0?null:_a(t.get()),syncInput(e,n){let{lower:r,upper:i}=Ji(f(),n,d()),a=String(r),o=String(i),s=String(f()[n]??t.get().min);e.min!==a&&(e.min=a),e.max!==o&&(e.max=o),e.value!==s&&(e.value=s)}}};S(e,[`value`],(e,t,n)=>{let{min:r,max:i}=fa(n);if(n.value!==void 0||!(r<=i))return;let a=pa(t.value,n);if(!v(a,t.value))return{value:a}});let C={value:t.get().value,thumbValues:t.get().thumbValues};return x(e,[`thumbValues`],({value:e})=>{if(!la(y(t).thumbValues,e))return v(e,C.value)||(C={value:e,thumbValues:ca(e)}),{thumbValues:C.thumbValues}}),t.subscribe(()=>{!c||!oa(t.get())||(s.cancel(),b.internal.end())}),b}var ya=va;function ba(e){let t=e===null?null:At(e);if(t)return t.length===1?t[0]:t}function xa(e){return{value:e.value,...Sa(e)}}function Sa(e){return{disabled:V(e),readOnly:e.readOnly,required:e.required,dragging:e.active!==null,orientation:e.orientation}}var Ca=(e,t)=>e.thumbValues[t]??e.min;function wa(e){return{"data-orientation":e.orientation,"data-disabled":V(e)?``:void 0,"data-readonly":e.readOnly?``:void 0,"data-required":e.required?``:void 0,"data-dragging":e.active===null?void 0:``}}function Ta(e,t,n){return n||=0,Ki({position:`absolute`,...e.orientation===`vertical`?{bottom:`${n}%`,left:`50%`,translate:`-50% 50%`}:{"inset-inline":`calc(${n}% - 50%) calc(50% - ${n}%)`,"margin-inline":`auto`,"justify-self":`center`,top:`50%`,translate:`0 -50%`},"z-index":e.active===t?2:e.last===t?1:void 0,"--slider-thumb-position":`${n}%`})}function Ea(e){let t=da(e),n=sa(e.value),r=n.length>1?na(n[0],t):0,i=na(n[n.length-1],t),a=Math.round((i-r)*1e4)/1e4,o=e.orientation===`vertical`;return Ki({position:`absolute`,[o?`bottom`:`inset-inline-start`]:`${r}%`,[o?`height`:`width`]:`${a}%`,...o?{left:0,right:0}:{top:0,bottom:0},"--slider-indicator-start":`${r}%`,"--slider-indicator-size":`${a}%`})}var Da=Ki({position:`absolute`,inset:0,width:`100%`,height:`100%`,margin:0,padding:0,border:0,opacity:0,overflow:`hidden`,"clip-path":`inset(50%)`,"white-space":`nowrap`,"pointer-events":`none`}),Oa=(e,t,n)=>n===0&&e.thumbInputId||`${t}-thumb-${n}`,ka=ne({name:`slider`,options:{value:ba,defaultValue:ba,onValueChange:`callback`,onValueCommit:`callback`,min:`number`,max:`number`,step:`number`,largeStep:`number`,minStepsBetweenThumbs:`number`,orientation:`string`,disabled:`boolean`,readOnly:`boolean`,required:`boolean`,name:`string`,form:`string`,format:`value`,locale:`string`,controller:`value`,thumbInputId:`string`},state:e=>{let t=pa(e.value??e.defaultValue??e.min??0,e);return{...ma(e),value:t,initial:pa(e.defaultValue??t,e),formDisabled:!1,pageLocale:null,active:null,last:null,thumbValues:ca(t),thumbInputId:e.thumbInputId??null}},sync:e=>({...ma(e),...e.defaultValue===void 0?{}:{initial:pa(e.defaultValue,e)},...e.value===void 0?{}:{value:pa(e.value,e)},...e.thumbInputId===void 0?{}:{thumbInputId:e.thumbInputId}}),commits:[`value`],api:ya,slots:e=>({root:e({role:`group`,state:xa,attrs:(e,{id:t})=>({id:e.thumbInputId&&sa(e.value).length>1?`${t}-group`:void 0,...wa(e)}),bind:(e,{api:t,store:n})=>(Ve(e,e=>n.set({pageLocale:e})),L(e,{value:t.internal.submitted,state:()=>_a(n.get()),restore:t.internal.restore,valueMissing:()=>!1,message:()=>``,anchor:()=>e.querySelector(`[data-slot="slider-thumb-input"]`)??e,focus:()=>t.focus(),reset:t.internal.reset,disabled:t.internal.setFormDisabled,subscribe:n.subscribe}))}),control:e({state:xa,attrs:e=>({...wa(e),style:`touch-action:none`}),on:{pointerdown:(e,{api:t,el:n})=>n&&t.internal.press(e,n)}}),track:e({state:xa,attrs:e=>({...wa(e),style:`position:relative`})}),indicator:e({state:xa,attrs:e=>({...wa(e),style:Ea(e)})}),thumb:e({props:{index:`number`},selects:ve({value:[],thumbValues:({props:e})=>[String(e.index??0)],last:({props:e})=>[e.index??0]}),state:(e,{props:t})=>{let n=t.index??0,r=Ca(e,n);return{...Sa(e),index:n,thumbValue:r,percent:na(r,da(e))}},attrs:(e,{props:t})=>{let n=t.index??0,r=na(Ca(e,n),da(e));return{...wa(e),"data-index":String(n),"data-dragging":e.active===n?``:void 0,style:Ta(e,n,r)}}}),"thumb-input":e({role:`slider`,focus:`native`,keys:[`ArrowUp`,`ArrowDown`,`ArrowLeft`,`ArrowRight`,`shift+ArrowUp`,`shift+ArrowDown`,`shift+ArrowLeft`,`shift+ArrowRight`,`PageUp`,`PageDown`,`Home`,`End`],props:{index:{kind:`number`,from:`thumb`}},selects:ve({value:[],thumbValues:({props:e})=>{let t=e.index??0;return[String(t-1),String(t),String(t+1)]},active:[],last:[]}),attrs:(e,{id:t,props:n})=>{let r=n.index??0,i=Ca(e,r),{lower:a,upper:o}=Yi(e.thumbValues[r-1],e.thumbValues[r+1],da(e));return{type:`range`,id:Oa(e,t,r),min:String(a),max:String(o),step:String(e.step),value:String(i),"aria-valuenow":void 0,"aria-valuetext":ha(i,e),"aria-orientation":e.orientation,disabled:V(e)?``:void 0,"aria-readonly":e.readOnly?`true`:void 0,"data-disabled":V(e)?``:void 0,"data-readonly":e.readOnly?``:void 0,style:Da}},on:{keydown:(e,{api:t,el:n,props:r})=>n&&t.internal.keydown(e,r.index??0,n),keyup:(e,{api:t})=>t.internal.commitKeys(e),focusout:(e,{api:t})=>t.internal.commitKeys(),input:(e,{api:t,el:n,props:r})=>{let i=n;t.internal.adjust(r.index??0,i.valueAsNumber,e),t.internal.syncInput(i,r.index??0)}},bind:(e,t)=>{let{api:n,props:r}=t,i=e,a=r.index??0,o=()=>n.internal.syncInput(i,a);o();let s=[ie(t,o)];return()=>s.forEach(e=>e())}}),value:e({role:`status`,state:e=>({...xa(e),text:sa(e.value).map(t=>ha(t,e)).join(` – `)}),attrs:(e,{id:t})=>({for:sa(e.value).map((n,r)=>Oa(e,t,r)).join(` `),"aria-live":`off`,...wa(e)})}),input:e({attrs:e=>({type:`hidden`,name:e.name,value:_a(e),form:e.form,disabled:e.disabled?``:void 0}),bind:(e,{api:t,store:n})=>D(e,{value:()=>_a(n.get()),subscribe:n.subscribe,focus:()=>t.focus(),reset:t.internal.reset,disabled:t.internal.setFormDisabled})})}),agent:{actions:[`setValue`]}}),Aa=s(ka,{control:`div`,track:`div`,indicator:`div`,value:`output`}),ja=J.createContext(null);function Ma(e){let t=J.useContext(ja);if(!t)throw Error(`${e} must be used inside <Slider>.`);return t}function Na(e,t){return n=>(0,Y.jsxs)(Y.Fragment,{children:[typeof e==`function`?e(n):e,t]})}function Pa({value:e,defaultValue:t,onValueChange:n,onValueCommit:r,min:i,max:a,step:o,largeStep:s,minStepsBetweenThumbs:c,orientation:l,disabled:u,readOnly:d,required:f,name:p,form:g,format:_,locale:v,controller:y,debug:b,render:x,children:S,...C}){let w=he(),T=K(),E=h(ka,{value:e,defaultValue:t,onValueChange:n,onValueCommit:r,min:i,max:a,step:o,largeStep:s,minStepsBetweenThumbs:c,orientation:l,disabled:u||w?.disabled,readOnly:d,required:f,name:p??w?.name,form:g,format:_,locale:v,controller:y,debug:b,thumbInputId:T}),D=e??t,O=Array.isArray(D)&&D.length>1,ee=J.useMemo(()=>R(E,{field:O?null:w}),[E,O,w]),k={...C,children:Na(S,(0,Y.jsx)(Fa,{})),render:me(O?w:null,`div`,x)};return(0,Y.jsx)(ja.Provider,{value:ee,children:m(E,`root`,{},k)})}function Fa(){return m(ka,`input`,{},{},`input`)}Aa.Control;var Ia=Aa.Track;Aa.Indicator;function La({index:e=0,children:t,"aria-label":n,"aria-labelledby":r,"aria-describedby":i,...a}){let o={index:e,id:String(e)},s=(0,Y.jsx)(Ra,{...o,"aria-label":n,"aria-labelledby":r,"aria-describedby":i});return m(ka,`thumb`,o,{...a,children:Na(t,s)})}function Ra({index:e,id:t,...n}){let{field:r}=Ma(`SliderThumb`),i=e=>{let{value:t,...n}=r?r.props(e):e;return(0,Y.jsx)(`input`,{...n,defaultValue:t})};return m(ka,`thumb-input`,{index:e,id:t},{...n,render:i},`input`)}export{Ue as C,Le as D,De as E,Ie as O,Ye as S,ze as T,et as _,Ri as a,Xe as b,si as c,Q as d,tn as f,it as g,Ct as h,Gi as i,ve as k,ai as l,Gt as m,La as n,li as o,nn as p,Ia as r,oi as s,Pa as t,$r as u,$e as v,Je as w,Ze as x,Qe as y};