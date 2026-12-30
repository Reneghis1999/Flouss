<div align="center">

<img src="public/icons/icon-192.png" alt="" width="88">

# FLOUSS

**Chaque franc compte.**

Note tes revenus et tes dépenses en quelques secondes et comprends où va ton argent.

![Next.js 16](https://img.shields.io/badge/Next.js-16-20242C?logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React-19-20242C?logo=react&logoColor=white)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-20242C?logo=typescript&logoColor=white)
![PWA hors connexion](https://img.shields.io/badge/PWA-hors_connexion-E63946)

[Aperçu](#aperçu) · [Démarrage](#démarrage) · [Solde théorique](#le-solde-théorique) · [Mise en ligne](#mise-en-ligne) · [Architecture](#architecture)

<img src="docs/captures/mobile.png" alt="FLOUSS sur téléphone : écran de lancement, accueil avec le solde théorique, épargne et analyses du mois" width="100%">

</div>

FLOUSS est une application web installable (PWA) de suivi des revenus et des dépenses, en français et en francs CFA. Elle fonctionne sans compte et sans connexion : les données restent sur l'appareil.

## Fonctionnalités

| Fonction | Ce qu'elle permet |
| --- | --- |
| **Accueil** | L'essentiel sur un écran : le solde et la part déjà dépensée, l'épargne d'un glissement du doigt (à côté sur ordinateur), huit raccourcis et les dernières transactions. Une pastille signale les budgets dépassés. En bas, quatre cartes défilent une à une, avec un bouton pause : elles disent à quoi sert FLOUSS et mènent à la bonne page. |
| **Dépenses** | Un montant suffit. La catégorie se choisit d'un geste ; date, description et mode de paiement sont facultatifs. |
| **Revenus** | Un montant et une source : salaire, freelance, client, aide familiale… Une page dédiée montre le total, les sources et l'historique des entrées. |
| **Solde théorique** | Revenus moins dépenses, pour aujourd'hui, la semaine, le mois ou l'année. |
| **Historique** | Revenus et dépenses ensemble ou séparés. Recherche par mot, montant ou mode, filtres par période, catégorie et montant. Modification, suppression et annulation. |
| **Analyses** | Revenus face aux dépenses, évolution du solde, répartitions, moyennes, plus gros montants et observations, du jour à l'année. |
| **Bilan PDF** | La période affichée dans Analyses, dans un fichier à garder, à imprimer ou à envoyer : totaux, catégories, budgets, épargne et, au choix, la liste des transactions. |
| **Épargne** | Mettre de côté et retirer, avec ou sans objectif : somme visée, chemin parcouru et historique. |
| **Budgets** | Une limite par mois et par catégorie : prévu, dépensé, restant et part consommée. |
| **Calendrier** | Chaque jour porte un point, proportionnel à la somme dépensée ; un anneau vert signale une entrée d'argent. |
| **Hors connexion** | Ajout, modification, historique, analyses et bilan PDF fonctionnent sans réseau. |
| **Sauvegarde** | Export et import JSON, export CSV pour tableur. |

### Le solde théorique

**Solde théorique = revenus notés − dépenses notées**, sur la période choisie. FLOUSS n'est relié à aucune banque ni à aucun compte mobile money : ce chiffre ne vaut que ce qui a été noté, et l'application le rappelle là où il s'affiche. Un revenu n'augmente jamais un budget.

### L'épargne

Mettre de côté n'est ni une dépense ni un revenu : l'argent t'appartient toujours. L'épargne ne change donc ni le solde théorique, ni les budgets, ni les analyses. FLOUSS la note, il ne déplace pas d'argent. On ne retire jamais plus que ce qui a été mis de côté.

## Aperçu

<div align="center">

<img src="docs/captures/ordinateur.png" alt="Accueil de FLOUSS sur ordinateur" width="100%">

<br><br>

<img src="docs/captures/mobile-suite.png" alt="Saisie d'un revenu, historique, budgets et calendrier sur téléphone" width="100%">

<br><br>

<img src="docs/captures/bilan.png" alt="Panneau « Partager mon bilan » et les deux premières pages du fichier PDF" width="100%">

<sub>Les revenus, dépenses et montants d'épargne visibles sur ces captures sont des données de démonstration. L'application démarre vide.</sub>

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
| `npm test` | Tests des calculs, filtres, dates, migration, persistance, sauvegarde et outils IA |
| `npm run typecheck` | Vérification TypeScript stricte (application, puis service worker) |
| `npm run lint` | ESLint |
| `npm run icons` | Régénère les icônes et les écrans de lancement à partir du logo |
| `python scripts/generate-pdf-fonts.py` | Régénère la police réduite du bilan PDF (demande `fonttools`) |

## FLOUSS AI

> [!NOTE]
> L'assistant est **masqué dans cette version** : ni menu, ni page, ni appel à un fournisseur. Son code et les conversations déjà enregistrées sont conservés. Pour le réactiver, construis l'application avec `NEXT_PUBLIC_FLOUSS_AI=on`. Il ne connaît pour l'instant que les dépenses, pas les revenus.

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
| `NEXT_PUBLIC_FLOUSS_AI` | `on` | Affiche l'assistant (à la construction, pas un secret) |
| `AI_PROVIDER` | `anthropic` | Fournisseur : `anthropic` ou `openai` |
| `AI_API_KEY` | ta clé | Clé API du fournisseur |
| `AI_MODEL` | `claude-opus-5-6` | Identifiant du modèle |
| `AI_BASE_URL` | vide | Facultatif : API compatible, passerelle ou proxy |

`claude-sonnet-5-6` et `claude-haiku-5-5` coûtent moins cher : change `AI_MODEL` pour les essayer. Les prix à jour sont dans la [documentation Claude](https://platform.claude.com/docs/en/about-claude/pricing). Claude Opus 5.6 demande que les échanges soient conservés 30 jours par Anthropic.

### Protéger la clé

- Seule la route serveur `/api/ai` lit la clé. Le navigateur ne la reçoit jamais.
- Ne préfixe jamais `AI_API_KEY` par `NEXT_PUBLIC_` : elle serait publiée avec l'application.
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
2. Déploie : aucune variable n'est nécessaire.

Pour ouvrir FLOUSS AI, ajoute dans **Settings → Environment Variables** `NEXT_PUBLIC_FLOUSS_AI`, `AI_PROVIDER`, `AI_API_KEY` (type **Secret**) et `AI_MODEL`, puis redéploie.

> [!WARNING]
> Une fois l'assistant ouvert, la route `/api/ai` n'a pas d'authentification. Elle refuse les requêtes venant d'autres sites et limite le débit par adresse IP, mais le compteur est propre à chaque instance du serveur. Une personne déterminée pourrait donc consommer ton crédit. Garde une limite de dépense chez le fournisseur, et ajoute une authentification avant d'ouvrir l'application au public.

## Données et sauvegarde

**Il n'y a pas de synchronisation entre appareils.** Les données vivent dans le navigateur où elles ont été saisies. Les perdre est possible : effacement des données de navigation, téléphone perdu, ou nettoyage par le navigateur quand l'espace manque.

Les données sont liées à **l'adresse exacte** et au navigateur. Si elles semblent avoir disparu, vérifie d'abord :

- **L'adresse** : `localhost:3000`, `localhost:3001` et chaque nouvelle adresse de préversion ont chacune leurs propres données. Utilise toujours la même.
- **Le navigateur** : Chrome et Safari ne partagent rien. En navigation privée, tout est effacé à la fermeture.
- **L'iPhone** : l'application installée et l'onglet Safari gardent des données séparées, et Safari peut effacer celles d'un site après 7 jours sans visite. Installe FLOUSS avant d'y noter tes dépenses ; une fenêtre le rappelle à l'ouverture.

Dans Paramètres :

- **Exporter une sauvegarde** crée un fichier JSON complet : revenus, dépenses, budgets, épargne, catégories et réglages, avec numéro de version.
- **Importer une sauvegarde** vérifie tout le fichier avant d'écrire, puis propose d'ajouter ou de remplacer. Les sauvegardes faites avant l'arrivée des revenus restent lisibles.
- **Exporter pour tableur** crée un fichier CSV lisible par Excel : date, type, montant, catégorie, description et mode.

Le **bilan PDF** (Analyses, « Partager mon bilan ») se crée lui aussi sur l'appareil : rien ne passe par un serveur. C'est une photo de la période, à lire ou à envoyer. Il ne remplace pas une sauvegarde : FLOUSS ne peut pas en relire les données.

## Hors connexion et mises à jour

À la première visite, le service worker enregistre l'application entière. Elle s'ouvre ensuite depuis l'appareil, avec ou sans réseau. Une nouvelle version se télécharge en arrière-plan et n'est appliquée que lorsque l'utilisateur l'accepte. Les appels à `/api` ne sont jamais mis en cache.

Sur téléphone, une fenêtre propose l'installation à l'ouverture, une fois par jour tant que l'application n'est pas installée. Sur Android, elle a un bouton « Installer » dès que le navigateur le permet (Chrome attend souvent un premier toucher et 30 secondes de visite) ; sinon elle montre le chemin dans le menu.

Pour installer l'application sur iPhone : Safari, bouton Partager, « Sur l'écran d'accueil ». iOS ne permet pas de proposer l'installation par un bouton.

## Architecture

```
src/
  app/          Routes Next.js : une page par écran, /api/ai, manifeste, service worker
  features/     Écrans et logique d'interface, un dossier par fonctionnalité
  components/   ui (shadcn/ui), common, charts, layout, brand
  services/     Règles métier : transactions, budgets, épargne, catégories, réglages, sauvegarde, bilan PDF
    finance/    Tous les calculs : périodes, totaux, solde, budgets, épargne, filtres, observations
  database/     Schéma IndexedDB (Dexie), données initiales, messages d'erreur
  ai/           Protocole, outils exécutés sur l'appareil, vérification des montants
    server/     Fournisseurs d'IA, exécutés côté serveur uniquement
  pwa/          Service worker, installation, mises à jour, stockage persistant
  hooks/ lib/ types/ utils/
tests/
```

Quelques règles tenues dans tout le code :

- **Transactions** : revenus et dépenses partagent un même modèle, distingués par `type`. Le montant est toujours positif ; c'est le type qui donne le sens.
- **Montants** : entiers en francs, jamais de décimales.
- **Dates** : une transaction porte un jour civil (`2026-12-28`), pas un instant. Elle ne change pas de jour avec le fuseau horaire, et les calculs se fondent sur ce jour, pas sur celui de la saisie.
- **Calculs** : une seule implémentation, partagée par les écrans et l'assistant. Les composants n'en contiennent pas.
- **Comparaisons** : une période en cours est comparée au même nombre de jours de la précédente.
- **Écritures** : validées puis enregistrées dans IndexedDB, sans jamais dépendre du réseau.

### Ajouter un fournisseur d'IA

Écris une fonction `ProviderStream` dans `src/ai/server/`, puis déclare-la dans `PROVIDERS` (`provider.ts`) et dans `config.ts`. Le reste de l'application ne change pas.

### Faire évoluer le schéma des données

La marche à suivre est décrite en tête de `src/database/db.ts` : ajouter une version Dexie sans modifier les précédentes, augmenter `SCHEMA_VERSION`, puis convertir les anciens fichiers dans `src/services/backup.ts`.

L'épargne (schéma 3) ajoute deux tables et ne touche à aucune autre. Le passage aux transactions (schéma 2) copie chaque dépense, vérifie le nombre et la somme, et annule tout au moindre écart. L'ancienne table `expenses` reste en place comme copie de sécurité (`src/database/legacy-expenses.ts`).

## Design system

Les jetons sont dans `src/app/globals.css`.

| Couleur | Rôle |
| --- | --- |
| Rouge `#E63946` | L'action principale, les invitations de l'accueil, la pièce et les alertes. Dans les graphiques et le bilan PDF, l'argent dépensé |
| Vert `#0B8A5A` | L'argent reçu, et rien d'autre |
| Blanc `#FFFFFF` | Le fond, partout. Les cartes s'en détachent par un filet |
| Encre `#20242C` | Le texte, les montants, les choix sélectionnés et la carte du chiffre principal |
| Gris clair `#F4F5F7` | Les champs, les pastilles, les raccourcis et les boutons secondaires |

L'application s'ouvre sur fond blanc, quel que soit le réglage du téléphone. Le thème sombre et le thème automatique se choisissent dans les Paramètres.

**Un chiffre par écran.** Le montant à lire en premier est posé sur une carte à l'encre (`Hero`), une seule par page. Tout le reste est plus petit et sur fond clair.

**La pièce est le motif de la marque.** C'est le point du logo. Sur les cartes à l'encre, dix pièces montrent une part (`Coins`) : à 58 % des revenus dépensés, presque six sont rouges. Le pourcentage est toujours écrit à côté. Dans la frise du mois et le calendrier, un point est une dépense, et sa surface est proportionnelle au montant.

Le blanc sur `#E63946` n'a pas un contraste suffisant pour les petits textes : les petits boutons rouges utilisent `primary-strong`, et les petits textes rouges `brand-text`. Même principe pour le vert, avec `income-strong` et `income-text`. Un montant porte toujours son signe : la couleur n'est jamais seule à dire s'il entre ou s'il sort. Une dépense s'écrit à l'encre, pas en rouge : un montant rouge est un montant à surveiller. Les couleurs des catégories servent uniquement à les reconnaître, toujours avec une icône et un nom.

Polices : Gabarito pour les titres et les montants, Geist pour le reste. Les deux sont servies par l'application, sans appel à un service externe.

### Skill UI/UX Pro Max

Le dépôt contient [UI/UX Pro Max](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) (v2.15.0) dans `.claude/skills/`, installé avec son outil officiel. Claude Code le charge à l'ouverture d'une session et s'en sert pour les demandes d'interface, ou sur appel : `/ui-ux-pro-max améliore l'écran des budgets`. Il lui faut Python 3, rien d'autre. Il ne fait pas partie de l'application en ligne. Pour le mettre à jour :

```bash
npx ui-ux-pro-max-cli@latest init --ai claude --force
```

## Vers un service multi-utilisateurs

Les écrans ne parlent qu'aux fonctions de `src/services`. Passer à un compte et à une synchronisation revient à changer ce qui se trouve derrière, sans refaire l'interface. Les identifiants sont déjà uniques et chaque transaction garde sa date de modification, ce qui permet de fusionner deux appareils, comme le fait déjà l'import. Resteraient à construire l'authentification, la base distante et la propagation des suppressions.
