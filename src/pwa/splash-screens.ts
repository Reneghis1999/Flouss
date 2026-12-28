/** Écrans de lancement iOS : Safari exige une image à la taille exacte de chaque écran. */
export const SPLASH_SCREENS = [
  { width: 375, height: 667, ratio: 2 }, // iPhone SE, 8
  { width: 414, height: 896, ratio: 2 }, // iPhone XR, 11
  { width: 375, height: 812, ratio: 3 }, // iPhone X, 11 Pro, 12/13 mini
  { width: 414, height: 896, ratio: 3 }, // iPhone 11 Pro Max
  { width: 390, height: 844, ratio: 3 }, // iPhone 12, 13, 14
  { width: 428, height: 926, ratio: 3 }, // iPhone 12/13 Pro Max, 14 Plus
  { width: 393, height: 852, ratio: 3 }, // iPhone 14 Pro, 15, 16
  { width: 430, height: 932, ratio: 3 }, // iPhone 14/15 Pro Max, 16 Plus
  { width: 402, height: 874, ratio: 3 }, // iPhone 16 Pro, 17
  { width: 440, height: 956, ratio: 3 }, // iPhone 16/17 Pro Max
  { width: 820, height: 1180, ratio: 2 }, // iPad Air, iPad
  { width: 834, height: 1194, ratio: 2 }, // iPad Pro 11"
] as const;

type Splash = (typeof SPLASH_SCREENS)[number];

export const splashFile = ({ width, height, ratio }: Splash) => `/splash/${width * ratio}x${height * ratio}.png`;

export const startupImages = SPLASH_SCREENS.map((screen) => ({
  url: splashFile(screen),
  media: `(device-width: ${screen.width}px) and (device-height: ${screen.height}px) and (-webkit-device-pixel-ratio: ${screen.ratio}) and (orientation: portrait)`,
}));
