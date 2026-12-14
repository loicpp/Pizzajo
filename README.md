# La Pizz’à Jo — Site Web v2 & Interface Administrateur

Refonte responsive-first ultra-légère de `www.lapizzajo.fr` (**~1,3 Mo tout compris**, pour un plafond strict fixé à 100 Mo), connectée au projet Firebase **`pizzajo-1c02b`** (**Firebase Authentication** + **Cloud Firestore**).

## Démarrage rapide en local

```bash
npm install
npm run dev
```

- Vitrine publique : `http://localhost:5173/`
- Interface administrateur : `http://localhost:5173/admin/`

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

## Compilation & Déploiement sur votre hébergeur (OVH, Hostinger, etc.)

```bash
npm run build
```

Cette commande :
1. Vérifie tous les types TypeScript,
2. Compile la vitrine publique (`dist/index.html`) et l’interface admin (`dist/admin/index.html`) séparément,
3. Exécute automatiquement `scripts/check-size-budget.mjs` pour certifier que le poids total de `dist/` est très inférieur à 100 Mo.

Il vous suffit ensuite de transférer le **contenu du dossier `dist/`** (y compris le fichier `dist/.htaccess`) à la racine web (`www/` ou `public_html/`) de votre hébergeur FTP.
