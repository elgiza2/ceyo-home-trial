import{o as e}from"./rolldown-runtime-C0FnF6B9.js";import{t}from"./react-eq8zrF0J.js";import{t as n}from"./jsx-runtime-BdxMnOeJ.js";import{n as r,r as i}from"./rules-Bjj5bw5U.js";import{s as a}from"./domains-Pld_yJKt.js";import{n as o}from"./attribution-D_RaU1iy.js";import{n as s,t as c}from"./buildLanding-CnrKpvTD.js";var l=e(t(),1),u=n(),d=`ceyo-landing-lang`,f=`<script>
document.addEventListener("click", function (e) {
  var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
  if (!a) return;
  var raw = a.getAttribute("href") || "";
  if (!raw) return;
  if (raw.charAt(0) === "#") {
    // In-page anchors (Pricing/Bots/...) must scroll this document even
    // though it lives in the srcdoc frame; the browser default is lost
    // when the top URL carries a different hash.
    var target = document.getElementById(raw.slice(1));
    if (target) { e.preventDefault(); var y = target.getBoundingClientRect().top + window.scrollY; window.scrollTo({ top: y, behavior: "smooth" }); }
    return;
  }
  var u;
  try { u = new URL(a.href); } catch (err) { return; }
  // App links point at web.ceyo.si while the landing is ceyo.si: navigating
  // only the frame loads the app inside a blocked/embedded frame and loses
  // campaign params. Route every Ceyo-host link to the top window instead.
  var ceyoHost = u.hostname === "ceyo.si" || u.hostname.endsWith(".ceyo.si");
  var sameOrigin = false;
  try { sameOrigin = (u.origin === window.top.location.origin); } catch (err) { sameOrigin = false; }
  if (!ceyoHost && !sameOrigin) return;
  e.preventDefault();
  try {
    var topParams = new URLSearchParams(window.top.location.search);
    ["utm_source","utm_medium","utm_campaign","utm_term","utm_content","ref","gclid","fbclid"].forEach(function (k) {
      var v = topParams.get(k);
      if (v && !u.searchParams.has(k)) u.searchParams.set(k, v);
    });
  } catch (err) { /* keep the link as-is */ }
  try { window.top.location.href = u.href; } catch (err) { location.href = u.href; }
});
<\/script>`;function p(){let e=(0,l.useRef)(null),[t,n]=(0,l.useState)(()=>s(localStorage.getItem(d),new URLSearchParams(location.search).get(`lang`),navigator.language)),p=(0,l.useMemo)(()=>{let e=o(location.search),n=r(new URLSearchParams(location.search).get(`ref`)),i=c({lang:t,appLink:t=>{let r=n?`${t}${t.includes(`?`)?`&`:`?`}ref=${n}`:t;return e&&(r=`${r}${r.includes(`?`)?`&`:`?`}${e}`),a(location.host,location.origin,r)}});return i.includes(`</body>`)?i.replace(`</body>`,`${f}</body>`):i+f},[t]);return(0,l.useEffect)(()=>{let e=i(location.host)??r(new URLSearchParams(location.search).get(`ref`));!e||sessionStorage.getItem(`ceyo_ref_visit`)||(sessionStorage.setItem(`ceyo_ref_visit`,`1`),fetch(`/api/public/ref-visit`,{method:`POST`,headers:{"Content-Type":`application/json`},body:JSON.stringify({code:e}),keepalive:!0}).catch(()=>void 0))},[]),(0,l.useEffect)(()=>{let e=document.documentElement,t=document.body,n=[e.style.overflow,t.style.overflow,t.style.paddingBottom];return e.style.overflow=`hidden`,t.style.overflow=`hidden`,window.scrollTo(0,0),()=>{e.style.overflow=n[0],t.style.overflow=n[1],t.style.paddingBottom=n[2]}},[]),(0,l.useEffect)(()=>{document.title=t===`ar`?`Ceyo — روبوتاتك الشخصية ومجموعاتك`:`Ceyo — Personal AI Bots That Do Whole Projects`;let r=r=>{if(r.source!==e.current?.contentWindow||r.data?.type!==`ceyo-landing-language`)return;let i=t===`ar`?`en`:`ar`;localStorage.setItem(d,i),n(i)};return window.addEventListener(`message`,r),()=>window.removeEventListener(`message`,r)},[t]),(0,u.jsx)(`iframe`,{ref:e,title:`Ceyo`,srcDoc:p,style:{display:`block`,width:`100%`,height:`100dvh`,border:0},onLoad:()=>{let t=location.hash.slice(1);if(t)try{let n=e.current?.contentDocument,r=n?.getElementById(t);n&&r&&n.defaultView?.scrollTo(0,r.getBoundingClientRect().top+(n.defaultView?.scrollY??0))}catch{}}},t)}export{p as default};