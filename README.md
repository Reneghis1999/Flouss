<div align="center">

<img src="public/icons/icon-192.png" alt="Logo de FLOUSS" width="88">

# FLOUSS

**Chaque franc compte.**

Note tes revenus et tes dépenses en quelques secondes, à la main ou à la voix, et comprends où va ton argent.

[![Ouvrir l'application](https://img.shields.io/badge/Ouvrir_l'application-E63946?style=for-the-badge)](https://flouss-app-drab.vercel.app)

![Next.js 16](https://img.shields.io/badge/Next.js-16-20242C?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-20242C?logo=react&logoColor=white)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-20242C?logo=typescript&logoColor=white)
![Tailwind CSS 4](https://img.shields.io/badge/Tailwind_CSS-4-20242C?logo=tailwindcss&logoColor=white)
![PWA hors connexion](https://img.shields.io/badge/PWA-hors_connexion-E63946)

<br>

<img src="docs/captures/accueil.png" alt="Accueil : carte du solde théorique, quatre raccourcis, FLOUSS AI et dernières transactions" width="31%">
<img src="docs/captures/note-vocale.png" alt="Note vocale : une phrase dictée remplit le formulaire d'une dépense" width="31%">
<img src="docs/captures/assistant-reponse.png" alt="FLOUSS AI répond à une question sur les dépenses du mois" width="31%">

</div>

FLOUSS est une application web installable (PWA) de suivi de l'argent personnel, en français et en francs CFA. Elle s'utilise **sans compte**, fonctionne **sans connexion** et garde les données **sur l'appareil**. Un assistant facultatif, FLOUSS AI, répond aux questions à partir de calculs faits localement.

**Sommaire** : [Fonctionnalités](#fonctionnalités) · [Interface mobile](#interface-mobile) · [FLOUSS AI](#flouss-ai) · [Vie privée](#vie-privée-et-données) · [Démarrage](#démarrage) · [Configuration](#configuration) · [Mise en ligne](#mise-en-ligne) · [Architecture](#architecture) · [Design](#design-system)

## Fonctionnalités

| | |
| --- | --- |
| **Dépenses et revenus** | Un montant suffit. Catégorie ou source, date, description et mode de paiement (espèces, TMoney, Flooz, carte, virement) sont facultatifs. |
| **Note vocale** | « J'ai payé 500 francs de taxi hier » remplit le formulaire. Il reste à vérifier et à enregistrer. |
| **Solde théorique** | Revenus notés moins dépenses notées, sur le jour, la semaine, le mois ou l'année. |
| **Historique** | Recherche par mot, montant ou mode de paiement ; filtres par période, catégorie et montant ; modification et suppression annulable. |
| **Analyses** | Évolution, répartition, moyennes, plus gros montants et observations, du jour à l'année. |
| **Budgets** | Une limite par mois et par catégorie : prévu, dépensé, restant. Une pastille signale les dépassements. |
| **Épargne** | Mettre de côté et retirer, avec ou sans objectif chiffré. |
| **Calendrier** | Un point par jour, proportionnel à la dépense ; un anneau vert pour une entrée d'argent. |
| **Bilan PDF** | La période affichée dans Analyses, créée sur l'appareil, à garder ou à envoyer. |
| **Sauvegarde** | Export et import JSON, export CSV pour tableur. |
| **FLOUSS AI** | Des réponses sur les revenus, les dépenses, le solde, les budgets et l'épargne. La question se pose par écrit ou à la voix. |

> [!NOTE]
> FLOUSS n'est relié à aucune banque ni à aucun compte mobile money. Le solde ne vaut que ce qui a été noté, et l'application le rappelle. L'épargne n'est ni une dépense ni un revenu : elle ne change ni le solde, ni les budgets.

## Interface mobile

<table>
  <tr>
    <td align="center" width="33%"><img src="docs/captures/historique.png" alt="Historique des transactions avec recherche et filtres"><br><b>Historique</b><br><sub>Tout retrouver, corriger, annuler</sub></td>
    <td align="center" width="33%"><img src="docs/captures/analyses.png" alt="Analyses du mois : solde net, totaux et moyennes"><br><b>Analyses</b><br><sub>Le mois en un regard</sub></td>
    <td align="center" width="33%"><img src="docs/captures/revenus.png" alt="Page des revenus : total reçu et principales sources"><br><b>Revenus</b><br><sub>Ce qui entre, et d'où</sub></td>
  </tr>
  <tr>
    <td align="center"><img src="docs/captures/budgets.png" alt="Budgets du mois par catégorie"><br><b>Budgets</b><br><sub>Ce qu'il reste, par catégorie</sub></td>
    <td align="center"><img src="docs/captures/epargne.png" alt="Épargne totale et objectifs"><br><b>Épargne</b><br><sub>Des objectifs qui avancent</sub></td>
    <td align="center"><img src="docs/captures/calendrier.png" alt="Calendrier des dépenses et revenus du mois"><br><b>Calendrier</b><br><sub>Le poids de chaque jour</sub></td>
  </tr>
</table>

<div align="center"><sub>Captures de la version en ligne. Tous les montants sont fictifs : l'application démarre vide.</sub></div>

## FLOUSS AI

L'assistant comprend la question, mais **ce n'est pas lui qui calcule**. Le modèle demande une analyse, l'appareil l'exécute sur ses propres données avec le même code que les écrans, puis le modèle rédige la réponse à partir du résultat.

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

- **Des montants vérifiés.** Un montant cité qui ne correspond à aucun calcul, à la question ou à un message précédent est signalé (`src/ai/verify.ts`).
- **Lecture seule.** L'assistant ne peut rien enregistrer, modifier ni supprimer.
- **Accord préalable.** Rien ne part vers l'IA avant l'accord de l'utilisateur, redemandé quand ce qui est envoyé change.
- **Facultatif.** Sans clé, l'assistant est absent des menus et tout le reste fonctionne.

### La voix

<img src="docs/captures/assistant-voix.png" alt="Une question dictée s'affiche en direct dans FLOUSS AI" width="260" align="right">

La voix sert à deux choses, avec deux micros :

- **Poser une question.** Dans FLOUSS AI, le micro est à droite de la zone de question. Les mots s'affichent en direct, et la question part seule à la fin de la phrase. Toucher le texte permet de le corriger avant l'envoi.
- **Noter une opération.** Le micro au centre de la barre du bas ouvre le formulaire et écoute. La phrase est lue **sur l'appareil**, avec des règles (`src/services/voice.ts`). S'il lui manque le montant, le sens ou la catégorie, et si l'utilisateur a donné son accord, Gemini complète les trous sans changer ce qui a déjà été lu. Rien n'est enregistré sans validation.

La transcription est faite par le service vocal du téléphone ou du navigateur, qui demande souvent Internet. Le son n'est envoyé ni au serveur FLOUSS ni au modèle d'IA.

> [!NOTE]
> L'écoute directe dépend du téléphone et du navigateur. Elle est incertaine dans l'application installée sur iPhone et reste à confirmer sur de vrais appareils. Quand elle échoue, le micro du clavier prend le relais.

<br clear="right">

## Vie privée et données

| Donnée | Où elle va |
| --- | --- |
| Transactions, budgets, épargne, réglages | Dans le navigateur (IndexedDB). Aucun compte, aucune synchronisation. |
| Question à FLOUSS AI | Au modèle, avec les derniers messages, les noms des catégories et les résultats utiles : totaux, budgets, objectifs ou quelques transactions. Jamais l'historique complet. |
| Conversations | Sur l'appareil. Elles s'effacent dans les paramètres. Le serveur FLOUSS n'en conserve aucune. |
| Clé d'IA | Sur le serveur uniquement. Le navigateur ne la reçoit jamais. |

> [!IMPORTANT]
> Avec l'offre gratuite de Gemini, Google peut réutiliser les textes reçus et les faire lire par des personnes ([conditions](https://ai.google.dev/gemini-api/terms)). L'application le dit avant de demander l'accord. Le service est réservé aux 18 ans et plus, et une offre payante est exigée pour des utilisateurs situés dans l'Espace économique européen, en Suisse ou au Royaume-Uni.

**Pense à sauvegarder.** Effacer les données du navigateur ou perdre le téléphone efface aussi ce qui a été noté. *Paramètres → Exporter une sauvegarde* crée un fichier JSON complet, vérifié en entier avant d'être réimporté. Le bilan PDF ne remplace pas une sauvegarde.

<details>
<summary><b>Mes données semblent avoir disparu</b></summary>

<br>

Elles sont liées à l'adresse exacte et au navigateur. Vérifie d'abord :

- **L'adresse** : `localhost:3000`, `localhost:3001` et chaque adresse de préversion ont leurs propres données.
- **Le navigateur** : Chrome et Safari ne partagent rien. En navigation privée, tout est effacé à la fermeture.
- **L'iPhone** : l'application installée et l'onglet Safari gardent des données séparées, et Safari peut effacer celles d'un site après 7 jours sans visite. Installe FLOUSS avant d'y noter tes dépenses.

</details>

### Hors connexion

À la première visite, le service worker enregistre toute l'application. Saisie à la main, historique, analyses, budgets, épargne et bilan PDF fonctionnent ensuite sans réseau. FLOUSS AI a besoin d'Internet, et la transcription vocale aussi le plus souvent. Une nouvelle version n'est appliquée que lorsque l'utilisateur l'accepte.

### Installer sur le téléphone

- **Android** : touche « Installer » dans la fenêtre proposée à l'ouverture, ou passe par le menu du navigateur.
- **iPhone** : dans Safari, bouton Partager, puis « Sur l'écran d'accueil ».

## Démarrage

Prérequis : Node.js 22 ou plus récent.

```bash
git clone https://github.com/Reneghis1999/Flouss.git
cd Flouss
npm install
npm run dev
```

L'application s'ouvre sur http://localhost:3000. Aucune variable d'environnement n'est nécessaire. Le service worker n'est actif qu'en production : pour tester l'installation et le hors connexion, lance `npm run build && npm start`.

| Commande | Rôle |
| --- | --- |
| `npm run dev` | Serveur de développement |
| `npm run build` puis `npm start` | Version de production |
| `npm test` | Tests des calculs, filtres, dates, migration, sauvegarde, note vocale et outils IA |
| `npm run typecheck` | Vérification TypeScript stricte (application, puis service worker) |
| `npm run lint` | ESLint |
| `npm run icons` | Régénère les icônes et les écrans de lancement à partir du logo |
| `python scripts/generate-pdf-fonts.py` | Régénère la police réduite du bilan PDF (demande `fonttools`) |

## Configuration

Ces variables ne servent qu'à FLOUSS AI. En local, copie `.env.example` vers `.env.local`, qui est ignoré par Git.

| Variable | Par défaut | Rôle |
| --- | --- | --- |
| `AI_API_KEY` | vide | Clé du fournisseur. La seule nécessaire avec Gemini |
| `AI_PROVIDER` | `gemini` | `gemini`, `anthropic` ou `openai` |
| `AI_MODEL` | `gemini-3.5-flash-lite` | Modèle. À préciser pour `anthropic` ou `openai` |
| `AI_BASE_URL` | vide | API compatible, passerelle ou proxy |
| `NEXT_PUBLIC_FLOUSS_AI` | selon la clé | `off` masque l'assistant même avec une clé |

Une clé Gemini gratuite se crée dans [Google AI Studio](https://aistudio.google.com/apikey), sans activer la facturation. Ses limites, visibles dans [AI Studio](https://aistudio.google.com/rate-limit), sont partagées par tous les utilisateurs de l'application. Anthropic et OpenAI sont payants, et leur clé n'aide pas les notes vocales, qui gardent alors les règles de l'appareil.

> [!CAUTION]
> Ne préfixe jamais `AI_API_KEY` par `NEXT_PUBLIC_` : elle serait publiée avec l'application. Si une clé a fuité, supprime-la chez le fournisseur et crée-en une autre ; l'effacer d'un commit ne suffit pas.

## Mise en ligne

N'importe quel hébergement Next.js en HTTPS convient. Sur Vercel :

1. Importe le dépôt GitHub dans un nouveau projet et déploie. Aucune variable n'est nécessaire.
2. Pour ouvrir FLOUSS AI, ajoute `AI_API_KEY` (type **Secret**) dans **Settings → Environment Variables**, puis redéploie : la clé est lue à la construction.

> [!WARNING]
> Les routes `/api/ai` n'ont pas d'authentification. Elles refusent les navigateurs venant d'autres sites et limitent le débit par adresse IP, mais le compteur est propre à chaque instance du serveur. Avec un fournisseur payant, fixe une limite de dépense et ajoute une authentification avant d'ouvrir l'application au public.

## Architecture

| Domaine | Choix |
| --- | --- |
| Application | Next.js 16 (App Router), React 19, TypeScript strict |
| Interface | Tailwind CSS 4, shadcn/ui sur Radix UI, Motion, Recharts, Lucide |
| Données | IndexedDB avec Dexie, validation avec Zod |
| Hors connexion | Service worker avec Serwist |
| IA | Gemini par défaut ; Anthropic et OpenAI interchangeables |
| Qualité | Vitest, ESLint |

```
src/
  app/          Routes Next.js : une page par écran, /api/ai, manifeste, service worker
  features/     Écrans et logique d'interface, un dossier par fonctionnalité
  components/   ui (shadcn/ui), common, charts, layout, brand
  services/     Règles métier : transactions, budgets, épargne, sauvegarde, note vocale, bilan PDF
    finance/    Tous les calculs : périodes, totaux, solde, budgets, filtres, observations
  database/     Schéma IndexedDB (Dexie), données initiales, messages d'erreur
  ai/           Protocole, outils exécutés sur l'appareil, vérification des montants
    server/     Fournisseurs d'IA, exécutés côté serveur uniquement
  pwa/          Service worker, installation, mises à jour, stockage persistant
  hooks/ lib/ types/ utils/
tests/
```

Les règles tenues dans tout le code :

- **Un seul modèle de transaction.** Le montant est toujours positif ; `type` dit s'il entre ou s'il sort.
- **Des montants entiers**, en francs, sans décimales.
- **Des jours civils** (`2026-12-28`), pas des instants : une transaction ne change pas de jour avec le fuseau horaire.
- **Une seule implémentation des calculs**, partagée par les écrans et l'assistant.
- **Des comparaisons à durée égale** : un mois en cours est comparé au même nombre de jours du précédent.
- **Des écritures locales**, validées avant d'être enregistrées, sans jamais dépendre du réseau.

<details>
<summary><b>Ajouter un fournisseur d'IA</b></summary>

<br>

Écris une fonction `ProviderStream` dans `src/ai/server/`, puis déclare-la dans `PROVIDERS` (`provider.ts`) et dans `config.ts`. Si ce qui est envoyé change, augmente `AI_TERMS_VERSION` (`src/services/settings.ts`) et corrige le texte d'accord.

</details>

<details>
<summary><b>Faire évoluer le schéma des données</b></summary>

<br>

La marche à suivre est en tête de `src/database/db.ts` : ajouter une version Dexie sans modifier les précédentes, augmenter `SCHEMA_VERSION`, puis convertir les anciens fichiers dans `src/services/backup.ts`.

Le passage aux transactions (schéma 2) copie chaque dépense, vérifie le nombre et la somme, et annule tout au moindre écart. L'ancienne table `expenses` reste en place comme copie de sécurité.

</details>

<details>
<summary><b>Passer à un service multi-utilisateurs</b></summary>

<br>

Les écrans ne parlent qu'aux fonctions de `src/services`. Les identifiants sont uniques et chaque transaction garde sa date de modification, ce qui permet de fusionner deux appareils, comme le fait déjà l'import. Resteraient à construire l'authentification, la base distante et la propagation des suppressions.

</details>

## Design system

Les jetons sont dans `src/app/globals.css`. Police : Geist.

| Couleur | Rôle |
| --- | --- |
| Rouge `#E63946` | L'action principale et l'argent dépensé |
| Vert `#0B8A5A` | L'argent reçu, et rien d'autre |
| Charbon `#20242C` | Le texte, la carte du solde et les choix sélectionnés |
| Gris clair `#F5F6F8` | Les champs, les pastilles et les boutons secondaires |
| Blanc `#FFFFFF` | Le fond |

Un montant porte toujours son signe : la couleur n'est jamais seule à dire s'il entre ou s'il sort. L'application s'ouvre en thème clair ; les thèmes sombre et automatique se choisissent dans les paramètres.
