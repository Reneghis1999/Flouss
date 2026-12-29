import type { FontName } from "./fonts";

/** Un passage dessiné par l'appareil, prêt à être posé dans la page. */
export interface Ink {
  jpeg: Uint8Array<ArrayBuffer>;
  pixelWidth: number;
  pixelHeight: number;
  /** Mesures pour un texte de taille 1. */
  width: number;
  height: number;
  ascent: number;
}

/** `null` si l'appareil ne sait pas le dessiner. */
export type InkPainter = (text: string, font: FontName, color: string) => Ink | null;

/** Pixels par point de texte, pour une image nette une fois imprimée. */
const RESOLUTION = 64;
const ASCENT = 1.05;
const HEIGHT = 1.4;

/** Dessine avec les polices du téléphone les caractères absents de celle du PDF. */
export const paintInk: InkPainter = (text, font, color) => {
  const canvas = document.createElement("canvas");
  const context = canvas.getContext("2d");
  if (!context) return null;
  const style = `${font === "bold" ? 700 : 400} ${RESOLUTION}px ${getComputedStyle(document.body).fontFamily}`;
  context.font = style;
  canvas.width = Math.max(1, Math.ceil(context.measureText(text).width));
  canvas.height = Math.ceil(HEIGHT * RESOLUTION);
  // Redimensionner un canevas remet tous ses réglages à zéro.
  context.font = style;
  context.fillStyle = "#ffffff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.fillStyle = color;
  context.fillText(text, 0, ASCENT * RESOLUTION);
  const base64 = canvas.toDataURL("image/jpeg", 0.92).split(",")[1];
  if (!base64) return null;
  return {
    jpeg: Uint8Array.from(atob(base64), (char) => char.charCodeAt(0)),
    pixelWidth: canvas.width,
    pixelHeight: canvas.height,
    width: canvas.width / RESOLUTION,
    height: canvas.height / RESOLUTION,
    ascent: ASCENT,
  };
};
