import { APP_NAME, APP_SLOGAN } from "@/lib/app";

/** Écran de lancement, présent dans le HTML : visible avant même que l'application ne démarre. Au-dessus de tout, messages compris. */
export function Splash() {
  return (
    <div id="splash" aria-hidden className="pointer-events-auto fixed inset-0 z-[2147483647] bg-primary text-white select-none">
      {/* Même taille et même place que sur l'image de démarrage des iPhone. */}
      <svg viewBox="14 10 38 44" className="absolute top-1/2 left-1/2 h-[min(22vw,6rem)] w-auto -translate-1/2 overflow-visible fill-current">
        <path d="M22 12h22a5 5 0 0 1 0 10H28v25a5 5 0 0 1-10 0V16a4 4 0 0 1 4-4Z" />
        <circle
          cx="39"
          cy="34.5"
          r="6.5"
          className="origin-bottom animate-[splash-coin_1.1s_cubic-bezier(0.4,0,0.4,1)_infinite] fill-ink [transform-box:fill-box]"
        />
      </svg>
      <div className="absolute inset-x-0 top-1/2 flex flex-col items-center pt-[calc(min(11vw,3rem)+1.75rem)]">
        <p className="animate-[splash-text_0.4s_0.1s_ease-out_backwards] text-[1.75rem] leading-9 font-bold tracking-tight">{APP_NAME}</p>
        <p className="mt-0.5 animate-[splash-text_0.4s_0.18s_ease-out_backwards] text-[1.1875rem] font-bold">{APP_SLOGAN}</p>
        <span className="mt-7 h-1 w-20 animate-[splash-text_0.4s_0.26s_ease-out_backwards] overflow-hidden rounded-full bg-white/30">
          <span className="block h-full w-2/5 animate-[splash-bar_1s_ease-in-out_infinite] rounded-full bg-white" />
        </span>
      </div>
    </div>
  );
}
