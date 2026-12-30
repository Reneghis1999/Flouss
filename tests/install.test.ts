import { describe, expect, it } from "vitest";
import { detectInstall, shouldInvite, type InstallState } from "@/pwa/install";

const UA = {
  chromeAndroid: "Mozilla/5.0 (Linux; Android 14; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Mobile Safari/537.36",
  webview: "Mozilla/5.0 (Linux; Android 14; SM-A145F; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/141.0.0.0 Mobile Safari/537.36",
  facebook:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22B83 [FBAN/FBIOS;FBAV/480.0]",
  safari:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1",
  chromeIOS:
    "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/141.0.0.0 Mobile/15E148 Safari/604.1",
  mac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15",
  windows: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/141.0.0.0 Safari/537.36",
};

const detect = (userAgent: string, extra = {}) => detectInstall({ userAgent, touchPoints: 0, standalone: false, prompt: false, ...extra });

describe("installation : reconnaître le navigateur", () => {
  it("distingue les téléphones, leurs navigateurs intégrés et les ordinateurs", () => {
    expect(detect(UA.chromeAndroid)).toBe("android");
    expect(detect(UA.webview)).toBe("embedded");
    expect(detect(UA.facebook)).toBe("embedded");
    expect(detect(UA.safari)).toBe("ios");
    expect(detect(UA.chromeIOS)).toBe("ios");
    expect(detect(UA.windows)).toBe("unsupported");
  });

  it("reconnaît un iPad, qui se présente comme un Mac tactile", () => {
    expect(detect(UA.mac)).toBe("unsupported");
    expect(detect(UA.mac, { touchPoints: 5 })).toBe("ios");
  });

  it("fait passer l'application ouverte, puis l'installation en un geste, avant le reste", () => {
    expect(detect(UA.chromeAndroid, { prompt: true })).toBe("available");
    expect(detect(UA.safari, { standalone: true })).toBe("installed");
    expect(detect(UA.chromeAndroid, { standalone: true, prompt: true })).toBe("installed");
  });
});

describe("installation : quand inviter", () => {
  const at = (day: number, hour = 12) => new Date(2026, 11, day, hour).getTime();
  const invite = (state: InstallState, extra = {}) =>
    shouldInvite({ state, phone: true, dismissedAt: null, installedAt: null, today: "2026-12-30", ...extra });

  it("invite sur téléphone, dans tous les navigateurs", () => {
    for (const state of ["available", "ios", "android", "embedded"] as const) expect(invite(state)).toBe(true);
  });

  it("n'invite ni dans l'application installée, ni sur ordinateur", () => {
    expect(invite("installed")).toBe(false);
    expect(invite("unsupported")).toBe(false);
    expect(invite("available", { phone: false })).toBe(false);
  });

  it("se tait le reste de la journée, puis revient le lendemain", () => {
    expect(invite("ios", { dismissedAt: at(30, 0) })).toBe(false);
    expect(invite("ios", { dismissedAt: at(29, 23) })).toBe(true);
  });

  it("n'insiste pas une fois installée, sauf si Chrome propose de nouveau : elle a été retirée", () => {
    expect(invite("android", { installedAt: at(20) })).toBe(false);
    expect(invite("available", { installedAt: at(20) })).toBe(true);
  });
});
