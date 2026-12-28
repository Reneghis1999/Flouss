import { BRAND } from "./app";
import { applyTheme, getThemePreference } from "./theme";

const KEY = "flouss-splash";
/** Assez pour être vu, trop peu pour faire attendre. Compté depuis l'ouverture de la page. */
const MIN_DURATION = 900;

/**
 * Exécuté avant le premier affichage. L'écran de lancement ne se montre qu'à l'ouverture de l'application :
 * ni quand la page se recharge, ni sur « Ajouter », où chaque seconde compte.
 */
export const SPLASH_SCRIPT = `(function(){var d=document.documentElement,s;try{s=sessionStorage.getItem("${KEY}");sessionStorage.setItem("${KEY}","1")}catch(e){}if(s||location.pathname.indexOf("/ajouter")===0){d.dataset.splash="off";return}var m=document.querySelector('meta[name="theme-color"]');if(m)m.content="${BRAND.red}"})()`;

/** Efface l'écran de lancement dès que les données sont prêtes. Renvoie de quoi annuler. */
export function endSplash(): () => void {
  const root = document.documentElement;
  if (root.dataset.splash) return () => {};
  const timer = setTimeout(
    () => {
      root.dataset.splash = "done";
      applyTheme(getThemePreference());
    },
    Math.max(0, MIN_DURATION - performance.now()),
  );
  return () => clearTimeout(timer);
}
