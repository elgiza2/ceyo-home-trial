import{o as e}from"./rolldown-runtime-C0FnF6B9.js";import{t}from"./react-eq8zrF0J.js";import{t as n}from"./jsx-runtime-BdxMnOeJ.js";import{n as r,t as i}from"./rules-Bjj5bw5U.js";import{n as a,t as o}from"./buildLanding-BhbnT6aK.js";import{u as s}from"./chunk-Z7SQORRT-Oi1ptdbK.js";var c=e(t(),1),l=n(),u=`<script>
document.addEventListener("click", function (e) {
  var a = e.target && e.target.closest ? e.target.closest("a[href]") : null;
  if (!a) return;
  var raw = a.getAttribute("href") || "";
  if (!raw || raw.charAt(0) === "#") {
    if (raw.charAt(0) === "#") {
      var target = document.getElementById(raw.slice(1));
      if (target) { e.preventDefault(); window.scrollTo({ top: target.getBoundingClientRect().top + window.scrollY, behavior: "smooth" }); }
    }
    return;
  }
  var u;
  try { u = new URL(a.href, window.top.location.href); } catch (err) { return; }
  if (u.origin !== window.top.location.origin && !u.hostname.endsWith(".ceyo.si") && u.hostname !== "ceyo.si") return;
  e.preventDefault();
  try { window.top.location.href = u.href; } catch (err) { location.href = u.href; }
});
<\/script>`;function d(){let{code:e}=s(),t=r(e),[n,d]=(0,c.useState)(null),f=a(localStorage.getItem(`ceyo-landing-lang`),new URLSearchParams(location.search).get(`lang`),navigator.language);(0,c.useEffect)(()=>{if(document.title=f===`ar`?`أنت مدعو إلى Ceyo — ابدأ بدولار`:`You're invited to Ceyo — Start for $1`,!t)return;try{localStorage.setItem(i,t)}catch{}let e=!0;return fetch(`/api/public/ref-visit`,{method:`POST`,headers:{"Content-Type":`application/json`},body:JSON.stringify({code:t})}).then(e=>e.json().catch(()=>null)).then(t=>{e&&typeof t?.inviterName==`string`&&t.inviterName&&d(t.inviterName)}).catch(()=>{}),()=>{e=!1}},[t,f]);let p=(0,c.useMemo)(()=>{let e=o({lang:f,invite:{inviter:n},appLink:e=>t?`${e}${e.includes(`?`)?`&`:`?`}ref=${t}`:e});return e.includes(`</body>`)?e.replace(`</body>`,`${u}</body>`):e+u},[f,n,t]);return(0,l.jsx)(`iframe`,{title:`Ceyo`,srcDoc:p,style:{display:`block`,width:`100%`,height:`100dvh`,border:0}})}export{d as default};