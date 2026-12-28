import { todayISO } from "@/utils/dates";

export const backupFileName = (extension: "json" | "csv") => `flouss-${extension === "json" ? "sauvegarde" : "transactions"}-${todayISO()}.${extension}`;

const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

/**
 * Remet un fichier à l'utilisateur. Sur iPhone, une application installée ne sait pas
 * télécharger : on passe par la feuille de partage (« Enregistrer dans Fichiers »).
 * Renvoie `false` si l'utilisateur a annulé.
 */
export async function deliverFile(name: string, content: string, type: string): Promise<boolean> {
  const file = new File([content], name, { type });
  if (isIOS() && navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return true;
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return false;
      // Partage refusé : on tente le téléchargement classique.
    }
  }
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  // Laisse au navigateur le temps de lire le fichier avant de libérer la mémoire.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
  return true;
}
