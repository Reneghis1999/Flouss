"use client";

import { useEffect } from "react";
import { toast } from "sonner";

const UPDATE_TOAST = "mise-a-jour";
const CHECK_INTERVAL = 60 * 60 * 1000;

/**
 * Enregistre le service worker et propose les mises à jour.
 * Une nouvelle version s'installe en arrière-plan ; elle ne s'active que si l'utilisateur
 * accepte, pour ne jamais recharger l'application au milieu d'une saisie.
 */
export function ServiceWorkerManager() {
  useEffect(() => {
    if (process.env.NODE_ENV !== "production" || !("serviceWorker" in navigator)) return;
    const container = navigator.serviceWorker;
    const cleanup = new AbortController();
    const { signal } = cleanup;
    let accepted = false;
    let lastCheck = Date.now();

    const propose = (worker: ServiceWorker) => {
      toast("Une nouvelle version de FLOUSS est prête.", {
        id: UPDATE_TOAST,
        duration: Infinity,
        action: {
          label: "Mettre à jour",
          onClick: () => {
            accepted = true;
            worker.postMessage({ type: "SKIP_WAITING" });
          },
        },
      });
    };

    const hadController = Boolean(container.controller);
    container.addEventListener(
      "controllerchange",
      () => {
        if (!hadController) return;
        // Acceptée ici, ou dans un autre onglet pendant que celui-ci est en arrière-plan.
        if (accepted || document.hidden) window.location.reload();
        else {
          toast("FLOUSS a été mis à jour.", {
            id: UPDATE_TOAST,
            duration: Infinity,
            action: { label: "Recharger", onClick: () => window.location.reload() },
          });
        }
      },
      { signal },
    );

    container
      .register("/serwist/sw.js", { scope: "/", updateViaCache: "none" })
      .then((registration) => {
        if (signal.aborted) return;
        if (registration.waiting && container.controller) propose(registration.waiting);
        registration.addEventListener(
          "updatefound",
          () => {
            const worker = registration.installing;
            worker?.addEventListener("statechange", () => {
              if (worker.state === "installed" && container.controller) propose(worker);
            });
          },
          { signal },
        );
        // Une application installée reste parfois ouverte des jours : on revérifie à son retour.
        document.addEventListener(
          "visibilitychange",
          () => {
            if (document.hidden || Date.now() - lastCheck < CHECK_INTERVAL) return;
            lastCheck = Date.now();
            registration.update().catch(() => {});
          },
          { signal },
        );
      })
      // Navigation privée ou stockage bloqué : l'application fonctionne, sans mode hors connexion.
      .catch((error) => console.warn("Service worker indisponible :", error));

    return () => cleanup.abort();
  }, []);

  return null;
}
