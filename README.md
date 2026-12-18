# La Pizz’à Jo — Site Web v2 & Interface Administrateur

Refonte responsive-first ultra-légère de `www.lapizzajo.fr` (**~1,3 Mo tout compris**, pour un plafond strict fixé à 100 Mo), connectée au projet Firebase **`pizzajo-1c02b`** (**Firebase Authentication** + **Cloud Firestore**).

## Démarrage rapide en local

```bash
npm install
npm run dev
```

- Vitrine publique : `http://localhost:5173/`
- Interface administrateur : `http://localhost:5173/admin/`

## Démarrage en lan

```bash
npm install
npm run dev -- --host 0.0.0.0
```

## Configuration Firebase (`pizzajo-1c02b`) avant mise en ligne

1. **Déployer les règles de sécurité et les index Cloud Firestore** :
   ```bash
   npx -y firebase-tools@latest deploy --only firestore:rules,firestore:indexes --project pizzajo-1c02b
   ```

2. **Configurer Firebase Authentication (Email / Mot de passe)** :
   - Ouvrez la [Console Firebase Authentication](https://console.firebase.google.com/project/pizzajo-1c02b/authentication/providers) et activez le fournisseur **Adresse e-mail / Mot de passe**.
   - Dans l’onglet **Users (Utilisateurs)**, créez le(s) compte(s) administrateur(s) autorisé(s).
   - **Sécurité indispensable** : comme `firestore.rules` accorde les droits d’administration à tout compte enregistré dans Firebase Auth (`isAdmin() => request.auth != null`), allez dans **Authentication > Paramètres > Actions des utilisateurs** et **décochez « Activer la création (inscription) »** afin que personne d’autre que vous ne puisse créer de compte.
   - Ajoutez `www.lapizzajo.fr` et `lapizzajo.fr` dans **Authentication > Paramètres > Domaines autorisés**.

## Environnements Firestore

| Environnement | Commande | Catalogue et sauvegardes | Annonces |
| --- | --- | --- | --- |
| Développement local | `npm run dev` | `dev_catalog_releases` | `dev_announcements` |
| Préproduction GitHub Pages | `npm run build:preprod` | `preprod_catalog_releases` | `preprod_announcements` |
| Production OVH | `npm run build` | `catalog_releases` | `announcements` |

`npm run preview` sert le dernier build et utilise donc ses données, y compris celles de production.

## Préproduction sur GitHub Pages

GitHub Pages utilise `npm run build:preprod`. Le site et l’admin ciblent
`preprod_catalog_releases` et `preprod_announcements` dans la même base Firestore.
Déployer les règles et index ci-dessus avant le premier essai, puis attendre que
l’index soit prêt. Le catalogue embarqué sert de point de départ. Aucune copie
automatique de la production n’est effectuée.

Les comptes et leurs droits sont communs aux trois environnements. Ne pas créer
de compte de test pour une personne qui ne doit pas administrer la production.
Les données publiées en préproduction sont publiques. Pour tester en local,
utiliser `npm run dev -- --mode preprod`. Les données de développement publiées sont également publiques.

Dans **Settings → Pages → Build and deployment**, choisir **GitHub Actions**.
Autoriser la branche `newgen` dans l’environnement `github-pages` si les déploiements sont restreints.
Chaque push sur `newgen` lance les tests, compile le site et publie `dist/` si tout réussit.
Le workflow `GitHub Pages` peut aussi être lancé manuellement depuis Actions.

- Site : https://loicpp.github.io/Pizzajo/
- Administration : https://loicpp.github.io/Pizzajo/admin/

Vérifier les domaines autorisés dans Firebase Authentication (`loicpp.github.io`)
et les règles Firestore avant publication. Le workflow OVH reste déclenché par les tags `v*`.

## Compilation & Déploiement sur votre hébergeur (OVH, Hostinger, etc.)

```bash
npm run build
```

Cette commande :
1. Vérifie tous les types TypeScript,
2. Compile la vitrine publique (`dist/index.html`) et l’interface admin (`dist/admin/index.html`) séparément,
3. Exécute automatiquement `scripts/check-size-budget.mjs` pour certifier que le poids total de `dist/` est très inférieur à 100 Mo.

Il vous suffit ensuite de transférer le **contenu du dossier `dist/`** (y compris le fichier `dist/.htaccess`) à la racine web (`www/` ou `public_html/`) de votre hébergeur FTP.
