import { todayISO } from "@/utils/dates";

export const backupFileName = (extension: "json" | "csv") => `flouss-${extension === "json" ? "sauvegarde" : "transactions"}-${todayISO()}.${extension}`;

/** Sur iPhone, une application installée ne sait pas télécharger : elle passe par le menu de partage. */
export const isIOS = () =>
  /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);

export const canShareFile = (file: File): boolean => navigator.canShare?.({ files: [file] }) ?? false;

/**
 * Ouvre le menu de partage de l'appareil. À appeler directement depuis un geste de l'utilisateur :
 * le fichier doit donc être prêt avant. Renvoie `false` si l'utilisateur a annulé.
 */
export async function shareFile(file: File): Promise<boolean> {
  try {
    await navigator.share({ files: [file] });
    return true;
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError") return false;
    throw error;
  }
}

export function downloadFile(file: File): void {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  link.click();
  // Laisse au navigateur le temps de lire le fichier avant de libérer la mémoire.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Remet un fichier à l'utilisateur, de la façon que son appareil permet. Renvoie `false` s'il a annulé. */
export async function deliverFile(name: string, content: string, type: string): Promise<boolean> {
  const file = new File([content], name, { type });
  if (isIOS() && canShareFile(file)) {
    try {
      return await shareFile(file);
    } catch {
      // Partage refusé : on tente le téléchargement classique.
    }
  }
  downloadFile(file);
  return true;
}
