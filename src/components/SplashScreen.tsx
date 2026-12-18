import React, { useEffect, useState } from "react";
import * as storeConfigModule from "@/config/store.config";

const rawModule = storeConfigModule as Record<string, any>;
const storeConfig: Record<string, any> =
  rawModule.STORE_CONFIG ?? rawModule.storeConfig ?? rawModule.default ?? rawModule;

export const SPLASH_KEY = `splash_shown_${storeConfig.slug || "lu-art-fest"}`;

interface SplashScreenProps {
  durationMs?: number;
  logoSrc?: string;
  onFinish?: () => void;
}

export function SplashScreen({
  durationMs = 2200,
  logoSrc = "/logo.png",
  onFinish,
}: SplashScreenProps) {
  const storeName: string = storeConfig.name || "Lu Art Fest";

  const [currentSrc, setCurrentSrc] = useState<string>(
    storeConfig.logoUrl || storeConfig.logo || logoSrc
  );
  const [shouldRender, setShouldRender] = useState<boolean>(true);
  const [isExiting, setIsExiting] = useState<boolean>(false);

  useEffect(() => {
    // =========================================================================
    // CONTROLE DE SESSÃO: Remova o bloco abaixo se quiser exibir em todo reload
    // =========================================================================
    try {
      if (
        typeof window !== "undefined" &&
        window.sessionStorage.getItem(SPLASH_KEY)
      ) {
        setShouldRender(false);
        onFinish?.();
        return;
      }
      window.sessionStorage.setItem(SPLASH_KEY, "true");
    } catch {
      // Ignora falhas de storage em navegação privada restrita
    }
    // =========================================================================

    const exitDuration = 580;
    const exitTimer = window.setTimeout(() => {
      setIsExiting(true);
    }, Math.max(950, durationMs - exitDuration));

    const finishTimer = window.setTimeout(() => {
      setShouldRender(false);
      onFinish?.();
    }, durationMs);

    return () => {
      window.clearTimeout(exitTimer);
      window.clearTimeout(finishTimer);
    };
  }, [durationMs, onFinish]);

  if (!shouldRender) return null;

  return (
    <div
      role="status"
      aria-label={`Carregando ${storeName}`}
      className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden select-none transition-all duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] ${
        isExiting
          ? "pointer-events-none scale-[1.03] opacity-0"
          : "pointer-events-auto scale-100 opacity-100"
      }`}
      style={{
        background:
          "radial-gradient(circle at 50% 45%, #FCF8F9 0%, #F7EFF2 58%, #EFE2E7 100%)",
      }}
    >
      <style>{`
        @keyframes laf-bloom {
          0% {
            opacity: 0;
            transform: scale(0.9) translateY(14px);
            filter: blur(4px);
          }
          100% {
            opacity: 1;
            transform: scale(1) translateY(0);
            filter: blur(0px);
          }
        }

        @keyframes laf-arch-reveal {
          0% {
            opacity: 0;
            transform: scale(0.94);
          }
          100% {
            opacity: 1;
            transform: scale(1);
          }
        }

        @keyframes laf-shimmer {
          0% {
            transform: translateX(-140%) skewX(-18deg);
            opacity: 0;
          }
          35% {
            opacity: 0.55;
          }
          100% {
            transform: translateX(220%) skewX(-18deg);
            opacity: 0;
          }
        }

        @keyframes laf-sparkle {
          0%, 100% {
            opacity: 0.2;
            transform: scale(0.7) rotate(0deg);
          }
          50% {
            opacity: 0.9;
            transform: scale(1.15) rotate(18deg);
          }
        }

        @keyframes laf-progress-fill {
          0% {
            transform: scaleX(0);
          }
          100% {
            transform: scaleX(1);
          }
        }

        .laf-logo-in {
          animation: laf-bloom 0.9s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .laf-frame-in {
          animation: laf-arch-reveal 1s cubic-bezier(0.16, 1, 0.3, 1) forwards;
        }

        .laf-sheen {
          animation: laf-shimmer 1.45s cubic-bezier(0.25, 1, 0.5, 1) 0.4s forwards;
        }

        .laf-sparkle-1 {
          animation: laf-sparkle 2.2s ease-in-out infinite;
        }

        .laf-sparkle-2 {
          animation: laf-sparkle 2.6s ease-in-out 0.5s infinite;
        }

        .laf-sparkle-3 {
          animation: laf-sparkle 2.4s ease-in-out 0.9s infinite;
        }

        .laf-progress {
          transform-origin: center;
          animation: laf-progress-fill var(--laf-duration, 1750ms) cubic-bezier(0.22, 1, 0.36, 1) forwards;
        }
      `}</style>

      {/* Halo suave em tom rosa-antigo por trás da marca */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute h-[280px] w-[280px] rounded-full opacity-55 blur-3xl sm:h-[380px] sm:w-[380px]"
        style={{
          background:
            "radial-gradient(circle, rgba(227,196,204,0.65) 0%, rgba(227,196,204,0.18) 55%, transparent 78%)",
        }}
      />

      {/* Moldura fina estilo papelaria de festa */}
      <div
        aria-hidden="true"
        className="laf-frame-in pointer-events-none absolute inset-4 rounded-sm border border-[#B98D9A]/30 sm:inset-8"
      >
        <div className="absolute inset-1.5 rounded-xs border border-[#5B2333]/10" />
        {/* Cantos delicados */}
        <span className="absolute -left-[1px] -top-[1px] h-4 w-4 border-l border-t border-[#5B2333]/40" />
        <span className="absolute -right-[1px] -top-[1px] h-4 w-4 border-r border-t border-[#5B2333]/40" />
        <span className="absolute -bottom-[1px] -left-[1px] h-4 w-4 border-b border-l border-[#5B2333]/40" />
        <span className="absolute -bottom-[1px] -right-[1px] h-4 w-4 border-b border-r border-[#5B2333]/40" />
      </div>

      {/* Brilhos delicados de celebração (4 pontas) */}
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="laf-sparkle-1 pointer-events-none absolute left-[16%] top-[24%] h-4 w-4 text-[#C99AA8] sm:left-[28%] sm:h-5 sm:w-5"
        fill="currentColor"
      >
        <path d="M12 1l2.2 8.8L23 12l-8.8 2.2L12 23l-2.2-8.8L1 12l8.8-2.2L12 1z" />
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="laf-sparkle-2 pointer-events-none absolute right-[17%] top-[28%] h-3.5 w-3.5 text-[#5B2333]/45 sm:right-[29%] sm:h-4 sm:w-4"
        fill="currentColor"
      >
        <path d="M12 1l2.2 8.8L23 12l-8.8 2.2L12 23l-2.2-8.8L1 12l8.8-2.2L12 1z" />
      </svg>

      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        className="laf-sparkle-3 pointer-events-none absolute bottom-[27%] left-[22%] h-3 w-3 text-[#C99AA8] sm:left-[33%] sm:h-3.5 sm:w-3.5"
        fill="currentColor"
      >
        <path d="M12 1l2.2 8.8L23 12l-8.8 2.2L12 23l-2.2-8.8L1 12l8.8-2.2L12 1z" />
      </svg>

      {/* Container central da Logo */}
      <div className="relative z-10 flex flex-col items-center px-6">
        <div className="laf-logo-in relative flex items-center justify-center overflow-hidden p-3">
          <img
            src={currentSrc}
            alt={storeName}
            aria-label={storeName}
            onError={() => {
              if (currentSrc !== "/logo.png") {
                setCurrentSrc("/logo.png");
              }
            }}
            className="h-auto w-[225px] max-w-[70vw] object-contain sm:w-[270px]"
          />

          {/* Reflexo sutil acetinado */}
          <div
            aria-hidden="true"
            className="laf-sheen pointer-events-none absolute inset-y-0 left-0 w-20 bg-gradient-to-r from-transparent via-white/55 to-transparent"
          />
        </div>

        {/* Filete de progresso centralizado em vinho/ameixa e rosé */}
        <div className="mt-6 h-[2px] w-28 overflow-hidden rounded-full bg-[#5B2333]/12 sm:w-36">
          <div
            className="laf-progress h-full w-full rounded-full"
            style={
              {
                "--laf-duration": `${Math.max(950, durationMs - 480)}ms`,
                background:
                  "linear-gradient(90deg, #D9AEB9 0%, #5B2333 50%, #D9AEB9 100%)",
              } as React.CSSProperties
            }
          />
        </div>
      </div>
    </div>
  );
}

export default SplashScreen;
