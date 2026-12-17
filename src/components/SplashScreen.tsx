import { useEffect, useState } from "react";

export const SPLASH_KEY = "luartfest:splash";
const DURATION_MS = 1600;

/** Tela de abertura: aparece uma vez por sessão. Um script no <head> já a esconde nas visitas seguintes. */
export function SplashScreen() {
  const [phase, setPhase] = useState<"show" | "fade" | "gone">("show");

  useEffect(() => {
    let seen = false;
    try {
      seen = window.sessionStorage.getItem(SPLASH_KEY) === "1";
      window.sessionStorage.setItem(SPLASH_KEY, "1");
    } catch {
      // sem armazenamento de sessão: mostra a abertura normalmente
    }
    if (seen) {
      setPhase("gone");
      return;
    }
    const fade = window.setTimeout(() => setPhase("fade"), DURATION_MS);
    const gone = window.setTimeout(() => setPhase("gone"), DURATION_MS + 400);
    return () => {
      window.clearTimeout(fade);
      window.clearTimeout(gone);
    };
  }, []);

  if (phase === "gone") return null;

  return (
    <div
      data-splash
      aria-hidden="true"
      className={`fixed inset-0 z-[100] flex flex-col items-center justify-center gap-8 bg-background transition-opacity duration-400 ${
        phase === "fade" ? "pointer-events-none opacity-0" : "opacity-100"
      }`}
    >
      <img src="/logo.png" alt="" width={900} height={513} className="w-64 max-w-[70vw]" />
      <div className="h-px w-40 overflow-hidden bg-blush">
        <div className="animate-splash-bar h-full w-full bg-primary" />
      </div>
    </div>
  );
}
