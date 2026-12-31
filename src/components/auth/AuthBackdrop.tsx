/** Full-screen rose-on-water background for every sign-in step. */
import { useEffect, useRef } from "react";
import "./glass-auth.css";

const BASE = "/route-assets/auth/rose-water-v1";

export function AuthBackdrop() {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const v = video.current;
    if (!v) return;
    v.muted = true;
    v.defaultMuted = true;
    const play = () => { void v.play?.()?.catch(() => undefined); };
    play();
    v.addEventListener("canplay", play);
    document.addEventListener("visibilitychange", play);
    window.addEventListener("pointerdown", play, { once: true });
    return () => {
      v.removeEventListener("canplay", play);
      document.removeEventListener("visibilitychange", play);
    };
  }, []);
  return (
    <div className="glass-bg" aria-hidden="true">
      <picture>
        <source media="(orientation: portrait)" srcSet={`${BASE}-portrait-poster.jpg`} />
        <img src={`${BASE}-poster.jpg`} alt="" />
      </picture>
      <video ref={video} autoPlay muted loop playsInline preload="auto" disablePictureInPicture poster={`${BASE}-portrait-poster.jpg`}>
        <source media="(orientation: portrait)" src={`${BASE}-portrait.mp4`} type="video/mp4" />
        <source src={`${BASE}.mp4`} type="video/mp4" />
      </video>
    </div>
  );
}
