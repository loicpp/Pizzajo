# La Pizz’à Jo — Site Web v2 & Interface Administrateur

La production et la préproduction utilisent chacune leur propre projet Firebase (Authentication et Firestore).

## Démarrage rapide en local

```bash
npm ci
npm run dev
```

Avec Node 22 et Java 21 ou supérieur, `npm run dev` démarre Firebase et Vite dans le même terminal.
Arrêter les éventuels serveurs précédents avant le lancement. Ctrl+C arrête les deux services.
À chaque démarrage, Firebase importe le compte de test depuis `emulator-seed/`.
Connexion locale : `admin@pizzajo.test` / `pizzajo-local`. Ces identifiants sont publics et réservés à l’émulateur.
Console des émulateurs : `http://127.0.0.1:4000/`.
Le projet local `demo-pizzajo` est éphémère. `npm run emulators` reste disponible pour Firebase seul.

Pour tester sur téléphone : `npm run dev -- --lan` (équivalent à `npm run dev -- --host 0.0.0.0`).
Ouvrir l’adresse réseau affichée par Vite, avec `/admin/` pour l’administration.
Vite relaie les appels Auth et Firestore sur le port 5173 ou le prochain port disponible. Si le port change, utilisez les URL affichées dans le terminal. Utiliser uniquement sur un réseau de confiance :
les appareils connectés peuvent accéder au site et aux données de test.

- Vitrine publique : `http://localhost:5173/`
- Interface administrateur : `http://localhost:5173/admin/`

## Configuration des builds

Dans GitHub → Settings → Secrets and variables → Actions → Variables, renseigner
`FIREBASE_CONFIG_PROD` et `FIREBASE_CONFIG_PREPROD` avec les configurations Web
en JSON strict (sans `const`, guillemets doubles, pas de virgule finale).
Pour compiler localement, renseigner les mêmes variables dans `.env.local` :

```dotenv
FIREBASE_CONFIG_PROD='{"projectId":"…","appId":"…","authDomain":"…","apiKey":"…"}'
FIREBASE_CONFIG_PREPROD='{"projectId":"…","appId":"…","authDomain":"…","apiKey":"…"}'
```

Ces paramètres Web sont publics. Ne jamais y placer de clé privée.

## Déploiement Firestore avec GitHub Actions

Dans chaque projet, créer la base `(default)` et un compte de service dédié aux déploiements.
Configurer [Workload Identity Federation pour GitHub](https://github.com/google-github-actions/auth#workload-identity-federation-through-a-service-account)
avec un fournisseur OIDC par projet. Restreindre la condition au dépôt et à la référence :
`assertion.repository == 'PROPRIETAIRE/DEPOT' && assertion.ref == 'refs/heads/main'`
en préproduction ; en production remplacer la seconde condition par
`assertion.ref.startsWith('refs/tags/v')`. Protéger la branche et les tags concernés.
Autoriser l’identité fédérée à utiliser son compte (`roles/iam.workloadIdentityUser`).
Accorder au compte les rôles `roles/firebaserules.admin`, `roles/datastore.indexAdmin`,
`roles/firebase.viewer` et `roles/serviceusage.serviceUsageConsumer` uniquement sur son projet.
Activer les API Firebase Rules, Firestore et IAM Service Account Credentials.

Ajouter ces variables de dépôt :

| Valeur | Préproduction | Production |
|---|---|---|
| Nom complet du fournisseur `projects/NUMERO/locations/global/workloadIdentityPools/POOL/providers/ID` | `GCP_PROVIDER_PREPROD` | `GCP_PROVIDER_PROD` |
| Adresse e-mail du compte de service | `GCP_SERVICE_ACCOUNT_PREPROD` | `GCP_SERVICE_ACCOUNT_PROD` |

Les workflows publient les règles et index avant le site. En cas d’échec, la publication du site est bloquée.
En cas d’échec, relancer le workflow CI concerné. Attendre la construction du premier index.

### Firebase Authentication dans chaque projet

   - Activer le fournisseur Adresse e-mail / Mot de passe.
   - Dans l’onglet **Users (Utilisateurs)**, créez le(s) compte(s) administrateur(s) autorisé(s).
   - **Sécurité indispensable** : comme `firestore.rules` accorde les droits d’administration à tout compte enregistré dans Firebase Auth (`isAdmin() => request.auth != null`), allez dans **Authentication > Paramètres > Actions des utilisateurs** et **décochez « Activer la création (inscription) »** afin que personne d’autre que vous ne puisse créer de compte.
   - Autoriser `www.lapizzajo.fr` et `lapizzajo.fr` en production, `git.loicpp.fr` en préproduction.

## Environnements Firestore

| Environnement | Commande | Catalogue et sauvegardes | Annonces |
| --- | --- | --- | --- |
| Développement local | `npm run dev` | `catalog_releases` | `announcements` |
| Préproduction GitHub Pages | `npm run build:preprod` | `catalog_releases` | `announcements` |
| Production OVH | `npm run build` | `catalog_releases` | `announcements` |

`npm run preview` sert le dernier build et utilise donc ses données, y compris celles de production.

## Préproduction sur GitHub Pages

Les comptes et données sont indépendants. Les données publiées en préproduction sont publiques.
Le catalogue embarqué sert de point de départ. Aucune migration automatique n’est effectuée.

Dans **Settings → Pages → Build and deployment**, choisir **GitHub Actions**.
Autoriser la branche `main` dans l’environnement `github-pages` si les déploiements sont restreints.

- Site : https://git.loicpp.fr/Pizzajo/
- Administration : https://git.loicpp.fr/Pizzajo/admin/

Vérifier les domaines autorisés dans Firebase Authentication (`git.loicpp.fr`)
et les règles Firestore avant publication.

## CI et protection de main

Chaque push de branche, pull request et groupe de fusion lance `Typecheck, Tests & Build`.
Le contrôle impose TypeScript, les tests, la compilation, le budget de taille et les fichiers attendus.
L’audit npm reste informatif. Après succès uniquement :

- Push sur `main` : compilation préproduction, règles et index Firestore de préproduction, puis GitHub Pages.
- Push d’un tag `v*` : CI sur le commit tagué, règles et index de production, puis transfert du build validé vers OVH.

Le déploiement utilise SFTP sur le port 22. Dans l’environnement GitHub `OVH`, renseigner les secrets `FTP_SERVER` (hôte SFTP seul), `FTP_USERNAME`, `FTP_PASSWORD` et `SFTP_KNOWN_HOSTS`. Ce dernier contient une ligne OpenSSH complète (`hôte type-de-clé clé-publique`) pour cet hôte. Utiliser une clé déjà vérifiée ou comparer son empreinte avec celle fournie par OVH via un canal indépendant avant de l’enregistrer. La variable `FTP_SERVER_DIR` désigne le dossier distant existant (`./www/` par défaut). Le transfert remplace les fichiers présents dans le build et conserve les autres fichiers distants.
  Créer les tags manuellement sur un commit validé de `main`. Publier une release sur un tag déjà poussé ne redéploie pas.
- Autres branches et pull requests : aucun déploiement.

Une fois `main` créée sur GitHub, dans **Settings → Rules → Rulesets → New ruleset → Import a ruleset**,
importer [main.json](.github/rulesets/main.json) et enregistrer avec le statut **Active**.
Cette règle impose une pull request à jour et le contrôle GitHub Actions réussi, sans approbation humaine obligatoire.
La présence du fichier dans Git ne suffit pas à activer la règle.

## Compilation & Déploiement sur votre hébergeur (OVH, Hostinger, etc.)

```bash
npm run build
```

Cette commande :
1. Vérifie tous les types TypeScript,
2. Compile la vitrine publique (`dist/index.html`) et l’interface admin (`dist/admin/index.html`) séparément,
3. Exécute automatiquement `scripts/check-size-budget.mjs` pour certifier que le poids total de `dist/` est très inférieur à 100 Mo.

Il vous suffit ensuite de transférer le **contenu du dossier `dist/`** (y compris le fichier `dist/.htaccess`) à la racine web (`www/` ou `public_html/`) de votre hébergeur FTP.
