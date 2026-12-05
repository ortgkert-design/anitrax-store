import { useEffect, useRef, useState } from "react";
import logo from "@/assets/anitrax_logo.png.asset.json";
import mascot from "@/assets/mascot_character.jpg.asset.json";

const DURATION = 2500;
const FADE_DURATION = 350;

export function SplashScreen() {
  const [progress, setProgress] = useState(0);
  const [leaving, setLeaving] = useState(false);
  const [gone, setGone] = useState(true);
  const finishRef = useRef<() => void>(() => undefined);

  useEffect(() => {
    try {
      if (sessionStorage.getItem("anitrax-splash-shown")) return;
      sessionStorage.setItem("anitrax-splash-shown", "1");
    } catch {
      // If storage is unavailable, show the splash for this session anyway.
    }

    setGone(false);
    setLeaving(false);
    setProgress(1);

    const start = Date.now();
    let fadeTimer = 0;
    let interval = 0;
    let finished = false;
    const finish = () => {
      if (finished) return;
      finished = true;
      window.clearInterval(interval);
      setProgress(100);
      setLeaving(true);
      fadeTimer = window.setTimeout(() => setGone(true), FADE_DURATION);
    };
    finishRef.current = finish;
    interval = window.setInterval(() => {
      const p = Math.min(100, Math.round(((Date.now() - start) / DURATION) * 100));
      setProgress(p);
      if (p >= 100) finish();
    }, 50);
    const hardStop = window.setTimeout(finish, 4000);
    return () => {
      window.clearInterval(interval);
      window.clearTimeout(hardStop);
      window.clearTimeout(fadeTimer);
      finishRef.current = () => undefined;
    };
  }, []);

  if (gone) return null;

  return (
    <div
      role="status"
      aria-label="Cargando Anitrax Store"
      className="splash-screen fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden px-6 text-white transition-opacity duration-300"
      style={{
        opacity: leaving ? 0 : 1,
        pointerEvents: leaving ? "none" : "auto",
        background: "radial-gradient(circle at 50% 35%, #5a0008 0%, #1a0003 45%, #000 80%)",
      }}
    >
      <div className="relative flex items-end justify-center">
        <img
          src={logo.url}
          alt="Anitrax Store"
          className="h-48 w-48 rounded-full sm:h-60 sm:w-60"
          style={{ animation: "splash-pop .7s ease-out both, splash-glow 2s ease-in-out infinite" }}
        />
        <img
          src={mascot.url}
          alt="Mascota de Anitrax"
          className="absolute -right-16 bottom-0 h-28 w-28 rounded-full border-2 border-red-600 object-cover sm:-right-24 sm:h-36 sm:w-36"
          style={{ animation: "splash-pop .7s .4s ease-out both, splash-float 2.4s 1.1s ease-in-out infinite" }}
        />
      </div>

      <p className="mt-6 text-sm font-bold italic tracking-wide text-white/90" style={{ animation: "splash-pop .6s .3s both" }}>
        TU JUEGO. TU ESTILO. TU PODER.
      </p>

      <div className="mt-10 h-3 w-full max-w-sm overflow-hidden rounded-full border border-red-600/70 bg-white/10">
        <div
          className="h-full rounded-full"
          onAnimationEnd={event => { if (event.animationName === "splash-fill") finishRef.current(); }}
          style={{ background: "linear-gradient(90deg,#8b0000,#ff1a1a)", boxShadow: "0 0 12px #ff1a1a", animation: `splash-fill ${DURATION}ms linear forwards` }}
        />
      </div>
      <p className="mt-3 text-lg font-bold">{progress}%</p>
      <p className="text-sm text-white/80">Cargando tu experiencia...</p>
    </div>
  );
}
