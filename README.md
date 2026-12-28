# FLOUSS

**Chaque franc compte.** Note chaque dépense en quelques secondes et comprends où va ton argent.

FLOUSS est une application web installable (PWA), en français et en francs CFA. Elle fonctionne sans connexion et sans compte : les données restent sur l'appareil. Un assistant, FLOUSS AI, répond aux questions en langage courant à partir des dépenses réelles.

## Démarrer

Il faut Node.js 22 ou plus récent.

```bash
npm install
```

```bash
npm run dev
```

L'application s'ouvre sur http://localhost:3000. Le service worker n'est actif qu'en production. Pour tester l'installation et le mode hors connexion :

```bash
npm run build && npm start
```

| Commande | Rôle |
| --- | --- |
| `npm test` | Tests des calculs, filtres, dates, persistance, sauvegarde et outils IA |
| `npm run typecheck` | Vérification TypeScript stricte (application, puis service worker) |
| `npm run lint` | ESLint |
| `npm run icons` | Régénère les icônes et écrans de démarrage à partir du logo |

## Activer FLOUSS AI

Copie `.env.example` vers `.env.local`, puis renseigne :

| Variable | Valeur |
| --- | --- |
| `AI_PROVIDER` | `anthropic` ou `openai` |
| `AI_API_KEY` | Clé API du fournisseur |
| `AI_MODEL` | Identifiant du modèle |
| `AI_BASE_URL` | Facultatif : API compatible, passerelle ou proxy |

Ces variables sont lues uniquement par la route serveur `/api/ai`. Ne les préfixe jamais par `NEXT_PUBLIC_`. Sans clé, tout fonctionne sauf l'assistant, qui l'indique clairement.

### Comment l'assistant calcule

1. L'application envoie la question, les derniers messages et un contexte minimal : date, devise, date de la première dépense, noms des catégories.
2. Le modèle ne voit aucune dépense. Il demande des analyses : bilan d'une période, comparaison, plus grosses dépenses, évolution, habitudes, recherche.
3. **L'appareil exécute ces analyses** sur IndexedDB avec le même code que les écrans (`src/services/finance`), puis ne renvoie que le résultat.
4. Le modèle rédige. Les cartes de chiffres viennent des calculs locaux, jamais du texte du modèle.
5. Tout montant cité qui ne provient pas d'un calcul est signalé dans la réponse.

Le serveur ne conserve ni question, ni résultat, ni réponse. Les conversations sont enregistrées sur l'appareil et peuvent être effacées dans les paramètres. Rien n'est envoyé avant l'accord de l'utilisateur.

Avec les modèles Claude récents et sans `AI_BASE_URL`, une question refusée à tort par les filtres du fournisseur est relayée automatiquement vers un autre modèle Claude (`fallbacks`, dans `src/ai/server/anthropic.ts`).

## Architecture

```
src/
  app/          Routes Next.js : une page par écran, /api/ai, manifeste, service worker
  features/     Écrans et logique d'interface, un dossier par fonctionnalité
  components/   ui (shadcn/ui), common, charts, layout, brand
  services/     Règles métier : dépenses, catégories, réglages, sauvegarde, conversations
    finance/    Tous les calculs : périodes, totaux, filtres, observations, bilan
  database/     Schéma IndexedDB (Dexie), données initiales, messages d'erreur
  ai/           Protocole, outils exécutés sur l'appareil, vérification des montants
    server/     Fournisseurs d'IA, exécutés côté serveur uniquement
  pwa/          Service worker, installation, mises à jour, stockage persistant
  hooks/ lib/ types/ utils/
tests/
```

Quelques règles tenues dans tout le code :

- **Montants** : entiers en francs, jamais de décimales.
- **Dates** : une dépense porte un jour civil (`2026-12-28`), pas un instant. Elle ne change pas de jour avec le fuseau horaire.
- **Calculs** : une seule implémentation, partagée par les écrans et l'assistant. Les composants n'en contiennent pas.
- **Comparaisons** : une période en cours est comparée au même nombre de jours de la précédente.
- **Écritures** : validées puis enregistrées dans IndexedDB, sans jamais dépendre du réseau.

### Ajouter un fournisseur d'IA

Écris une fonction `ProviderStream` dans `src/ai/server/`, puis déclare-la dans `PROVIDERS` (`provider.ts`) et dans `config.ts`. Le reste de l'application ne change pas.

### Faire évoluer le schéma des données

La marche à suivre est décrite en tête de `src/database/db.ts` : ajouter une version Dexie sans modifier les précédentes, augmenter `SCHEMA_VERSION`, puis convertir les anciens fichiers dans `src/services/backup.ts`.

## Design system

Les jetons sont dans `src/app/globals.css`.

| Couleur | Rôle |
| --- | --- |
| Rouge `#E63946` | L'action principale et l'argent dépensé |
| Charbon `#20242C` | La structure : carte principale, bilan, barre latérale, texte |
| Gris clair `#F5F6F8` | Les surfaces secondaires |
| Blanc `#FFFFFF` | Le fond |

**Le point est le motif de la marque** : il représente une dépense. On le retrouve dans la frise du mois, dans le calendrier (sa surface est proportionnelle au montant) et dans l'avatar de l'assistant.

Le blanc sur `#E63946` n'a pas un contraste suffisant pour les petits textes : les petits boutons rouges utilisent `primary-strong`, et les petits textes rouges `brand-text`. Les couleurs des catégories servent uniquement à les reconnaître, toujours avec une icône et un nom. Police : Geist.

**Le logo** associe un bloc massif et un coup de pinceau. Il est enregistré en tracés dans `src/components/brand/logo-paths.json`, partagé par l'application et par `npm run icons`. Les lettres viennent des polices libres Anton (licence OFL 1.1) et Permanent Marker (licence Apache 2.0), qui ne sont pas embarquées. L'icône de l'application en reprend la première et la dernière lettre.

## Hors connexion et mises à jour

À la première visite, le service worker enregistre l'application entière. Elle s'ouvre ensuite depuis l'appareil, avec ou sans réseau. Une nouvelle version se télécharge en arrière-plan et n'est appliquée que lorsque l'utilisateur l'accepte. Les appels à `/api` ne sont jamais mis en cache.

Pour installer l'application sur iPhone : Safari, bouton Partager, « Sur l'écran d'accueil ». iOS ne permet pas de proposer l'installation par un bouton.

## Données et sauvegarde

**Il n'y a pas de synchronisation entre appareils.** Les données vivent dans le navigateur où elles ont été saisies. Les perdre est possible : effacement des données de navigation, téléphone perdu, ou nettoyage par le navigateur quand l'espace manque.

Dans Paramètres :

- **Exporter une sauvegarde** crée un fichier JSON complet : dépenses, catégories et réglages, avec numéro de version.
- **Importer une sauvegarde** vérifie tout le fichier avant d'écrire, puis propose d'ajouter ou de remplacer.
- **Exporter pour tableur** crée un fichier CSV lisible par Excel.

## Mise en ligne

N'importe quel hébergement Next.js convient. HTTPS est obligatoire pour l'installation et le mode hors connexion.

**Avant d'ouvrir l'application au public avec une clé d'IA** : la route `/api/ai` n'a pas d'authentification. Elle refuse les requêtes venant d'autres sites et limite le débit par adresse IP, mais le compteur est propre à chaque instance du serveur. Quelqu'un de déterminé pourrait donc consommer ton crédit. Fixe un plafond de dépense chez le fournisseur, et ajoute une authentification pour un vrai service.

## Vers un service multi-utilisateurs

Les écrans ne parlent qu'aux fonctions de `src/services`. Passer à un compte et à une synchronisation revient à changer ce qui se trouve derrière, sans refaire l'interface. Les identifiants sont déjà uniques et chaque dépense garde sa date de modification, ce qui permet de fusionner deux appareils, comme le fait déjà l'import. Resteraient à construire l'authentification, la base distante et la propagation des suppressions.
