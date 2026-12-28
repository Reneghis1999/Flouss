<div align="center">

<img src="public/icons/icon-192.png" alt="" width="88">

# FLOUSS

**Chaque franc compte.**

Note chaque dépense en quelques secondes et comprends où va ton argent.

![Next.js 16](https://img.shields.io/badge/Next.js-16-20242C?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-20242C?logo=react&logoColor=white)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-20242C?logo=typescript&logoColor=white)
![PWA hors connexion](https://img.shields.io/badge/PWA-hors_connexion-E63946)

[Aperçu](#aperçu) · [Démarrage](#démarrage) · [FLOUSS AI](#flouss-ai) · [Mise en ligne](#mise-en-ligne) · [Architecture](#architecture)

<img src="docs/captures/mobile.png" alt="FLOUSS sur téléphone : accueil, saisie d'une dépense, analyses du mois et calendrier" width="100%">

</div>

FLOUSS est une application web installable (PWA) de suivi des dépenses, en français et en francs CFA. Elle fonctionne sans compte et sans connexion : les données restent sur l'appareil. Un assistant, FLOUSS AI, répond aux questions en langage courant à partir des dépenses réelles.

## Fonctionnalités

| Fonction | Ce qu'elle permet |
| --- | --- |
| **Saisie rapide** | Un montant suffit. La catégorie se choisit d'un geste ; date, description et moyen de paiement sont facultatifs. |
| **Historique** | Recherche par mot, montant ou moyen de paiement, filtres par période, catégorie et montant. Modification, suppression et annulation. |
| **Analyses** | Bilan par jour, semaine, mois ou trimestre, comparé à la période précédente au même stade. |
| **Calendrier** | Chaque jour porte un point, proportionnel à la somme dépensée. |
| **FLOUSS AI** | Bilans, comparaisons et habitudes sur demande, avec des montants calculés sur l'appareil. |
| **Hors connexion** | Ajout, modification, historique et analyses fonctionnent sans réseau. |
| **Sauvegarde** | Export et import JSON, export CSV pour tableur. |

## Aperçu

<div align="center">

<img src="docs/captures/ordinateur.png" alt="Accueil de FLOUSS sur ordinateur" width="100%">

<br><br>

<img src="docs/captures/mobile-suite.png" alt="Historique, assistant FLOUSS AI et mode sombre sur téléphone" width="76%">

<sub>Les dépenses visibles sur ces captures sont des données de démonstration. L'application démarre vide.</sub>

</div>

## Démarrage

Il faut Node.js 22 ou plus récent.

```bash
git clone https://github.com/Reneghis1999/Flouss.git
```

```bash
cd Flouss && npm install
```

```bash
npm run dev
```

L'application s'ouvre sur http://localhost:3000. Le service worker n'est actif qu'en production : pour tester l'installation et le mode hors connexion, lance plutôt `npm run build && npm start`. Depuis un téléphone du même Wi-Fi, ouvre l'adresse « Network » affichée au démarrage.

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build` puis `npm start` | Version de production |
| `npm test` | Tests des calculs, filtres, dates, persistance, sauvegarde et outils IA |
| `npm run typecheck` | Vérification TypeScript stricte (application, puis service worker) |
| `npm run lint` | ESLint |
| `npm run icons` | Régénère les icônes et les écrans de lancement à partir du logo |

## FLOUSS AI

L'assistant utilise Claude (Anthropic) ou OpenAI, avec **ta propre clé API**. Sans clé, tout le reste de l'application fonctionne.

### Configurer la clé Claude

1. Crée un compte sur la [console Claude](https://platform.claude.com) et ajoute du crédit. Cette facturation est distincte d'un abonnement claude.ai.
2. Fixe une limite de dépense dans la console, puis [crée une clé API](https://platform.claude.com/keys/api-keys) réservée à FLOUSS.
3. Enregistre-la **sur le serveur**, jamais dans le code :
   - en local, copie `.env.example` vers `.env.local` et complète `AI_API_KEY` ;
   - en ligne, ajoute les variables chez l'hébergeur (voir [Mise en ligne](#mise-en-ligne)).
4. Redémarre l'application et ouvre FLOUSS AI.

| Variable | Valeur pour Claude | Rôle |
| --- | --- | --- |
| `AI_PROVIDER` | `anthropic` | Fournisseur : `anthropic` ou `openai` |
| `AI_API_KEY` | ta clé | Clé API du fournisseur |
| `AI_MODEL` | `claude-opus-5-6` | Identifiant du modèle |
| `AI_BASE_URL` | vide | Facultatif : API compatible, passerelle ou proxy |

`claude-sonnet-5-6` et `claude-haiku-5-5` coûtent moins cher : change `AI_MODEL` pour les essayer. Les prix à jour sont dans la [documentation Claude](https://platform.claude.com/docs/en/about-claude/pricing). Claude Opus 5.6 demande que les échanges soient conservés 30 jours par Anthropic.

### Protéger la clé

- Seule la route serveur `/api/ai` lit la clé. Le navigateur ne la reçoit jamais.
- Ne la préfixe jamais par `NEXT_PUBLIC_` : elle serait publiée avec l'application.
- `.env.local` est ignoré par Git. Seul `.env.example`, sans clé, est versionné.
- Si une clé a fuité, supprime-la dans la console et crée-en une autre. L'effacer d'un commit ne suffit pas.

### Comment l'assistant calcule

```mermaid
sequenceDiagram
    participant A as Appareil
    participant S as Serveur FLOUSS
    participant M as Modèle d'IA
    A->>S: Question et contexte minimal
    S->>M: Question (la clé est ajoutée ici)
    M-->>S: Demande une analyse
    S-->>A: Par exemple, le bilan de décembre
    Note over A: Calcul local sur IndexedDB
    A->>S: Résultat de l'analyse uniquement
    S->>M: Résultat
    M-->>S: Réponse rédigée
    S-->>A: Réponse, affichée au fil de l'eau
```

- **Contexte minimal** : date, devise, date de la première dépense, noms des catégories et derniers messages. L'historique des dépenses n'est jamais envoyé en bloc. Un résultat peut citer quelques dépenses, comme les plus grosses.
- **Montants fiables** : les calculs utilisent le même code que les écrans (`src/services/finance`). Les cartes de chiffres ne viennent jamais du texte du modèle, et un montant qui ne correspond à aucun calcul est signalé.
- **Confidentialité** : rien n'est envoyé avant l'accord de l'utilisateur. Le serveur FLOUSS ne conserve aucune conversation ; elles restent sur l'appareil et s'effacent dans les paramètres.
- **Relais** : avec les modèles Claude récents et sans `AI_BASE_URL`, une question refusée à tort par les filtres du fournisseur est relayée vers un autre modèle Claude (`fallbacks`, dans `src/ai/server/anthropic.ts`).

## Mise en ligne

N'importe quel hébergement Next.js convient. HTTPS est obligatoire pour l'installation et le mode hors connexion. Sur Vercel :

1. Importe le dépôt GitHub dans un nouveau projet.
2. Dans **Settings → Environment Variables**, ajoute `AI_PROVIDER`, `AI_API_KEY` (type **Secret**) et `AI_MODEL`.
3. Redéploie : une variable ajoutée ou modifiée ne s'applique qu'aux nouveaux déploiements.

> [!WARNING]
> La route `/api/ai` n'a pas d'authentification. Elle refuse les requêtes venant d'autres sites et limite le débit par adresse IP, mais le compteur est propre à chaque instance du serveur. Une personne déterminée pourrait donc consommer ton crédit. Garde une limite de dépense chez le fournisseur, et ajoute une authentification avant d'ouvrir l'application au public.

## Données et sauvegarde

**Il n'y a pas de synchronisation entre appareils.** Les données vivent dans le navigateur où elles ont été saisies. Les perdre est possible : effacement des données de navigation, téléphone perdu, ou nettoyage par le navigateur quand l'espace manque.

Les dépenses sont liées à **l'adresse exacte** et au navigateur. Si elles semblent avoir disparu, vérifie d'abord :

- **L'adresse** : `localhost:3000`, `localhost:3001` et chaque nouvelle adresse de préversion ont chacune leurs propres données. Utilise toujours la même.
- **Le navigateur** : Chrome et Safari ne partagent rien. En navigation privée, tout est effacé à la fermeture.

Dans Paramètres :

- **Exporter une sauvegarde** crée un fichier JSON complet : dépenses, catégories et réglages, avec numéro de version.
- **Importer une sauvegarde** vérifie tout le fichier avant d'écrire, puis propose d'ajouter ou de remplacer.
- **Exporter pour tableur** crée un fichier CSV lisible par Excel.

## Hors connexion et mises à jour

À la première visite, le service worker enregistre l'application entière. Elle s'ouvre ensuite depuis l'appareil, avec ou sans réseau. Une nouvelle version se télécharge en arrière-plan et n'est appliquée que lorsque l'utilisateur l'accepte. Les appels à `/api` ne sont jamais mis en cache.

Pour installer l'application sur iPhone : Safari, bouton Partager, « Sur l'écran d'accueil ». iOS ne permet pas de proposer l'installation par un bouton.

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

**Le point est le motif de la marque** : il représente une dépense. On le retrouve dans le logo, dans la frise du mois, dans le calendrier (sa surface est proportionnelle au montant) et dans l'avatar de l'assistant.

Le blanc sur `#E63946` n'a pas un contraste suffisant pour les petits textes : les petits boutons rouges utilisent `primary-strong`, et les petits textes rouges `brand-text`. Les couleurs des catégories servent uniquement à les reconnaître, toujours avec une icône et un nom. Police : Geist.

## Vers un service multi-utilisateurs

Les écrans ne parlent qu'aux fonctions de `src/services`. Passer à un compte et à une synchronisation revient à changer ce qui se trouve derrière, sans refaire l'interface. Les identifiants sont déjà uniques et chaque dépense garde sa date de modification, ce qui permet de fusionner deux appareils, comme le fait déjà l'import. Resteraient à construire l'authentification, la base distante et la propagation des suppressions.
