/** Erreur dont le message peut être montré tel quel à l'utilisateur. */
export class UserError extends Error {
  override name = "UserError";
}

const STORAGE_MESSAGES: Record<string, string> = {
  QuotaExceededError:
    "L'espace de stockage de l'appareil est plein. Libère de la place puis réessaie : rien n'a été enregistré.",
  MissingAPIError:
    "Ce navigateur bloque le stockage local (navigation privée ?). FLOUSS ne peut pas enregistrer tes dépenses ici.",
  SecurityError:
    "Ce navigateur bloque le stockage local. Autorise les données de site pour FLOUSS, puis recharge la page.",
  VersionError:
    "Tes données ont été créées par une version plus récente de FLOUSS. Actualise la page pour mettre l'application à jour.",
  DatabaseClosedError: "La base de données a été fermée. Recharge la page pour continuer.",
  OpenFailedError:
    "Impossible d'ouvrir la base de données. Ferme les autres onglets FLOUSS puis recharge la page.",
  InvalidStateError:
    "Le stockage local est indisponible (navigation privée ?). FLOUSS ne peut pas enregistrer tes dépenses ici.",
};

export function toUserMessage(error: unknown): string {
  if (error instanceof UserError) return error.message;
  // Dexie emballe souvent l'erreur d'origine dans `inner` : la plus profonde est la plus précise.
  let message: string | undefined;
  for (let e = error as { name?: string; inner?: unknown } | undefined; e; e = e.inner as typeof e) {
    if (e.name && STORAGE_MESSAGES[e.name]) message = STORAGE_MESSAGES[e.name];
  }
  return message ?? "L'enregistrement a échoué. Réessaie ; si le problème persiste, exporte tes données depuis les paramètres.";
}
