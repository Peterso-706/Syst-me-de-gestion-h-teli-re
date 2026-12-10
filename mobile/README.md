# SGH Mobile

Application Android Flutter réservée aux employés et administrateurs de l'hôtel.
Elle ne fournit pas d'interface mobile pour le portail public des clients.

## Fonctionnalités

- Connexion du personnel avec récupération du mot de passe et MFA
- Tableau de bord, hôtel et paramètres de l'établissement
- Réservations, réception, séjours, chambres, catégories, tarifs, blocages et équipements
- Gestion des clients et comptes du personnel, avec rôles centraux et locaux
- Factures, paiements, remboursements, caisses, mouvements, dépenses, taxes et clôtures
- Menu restaurant, commandes, stocks, entretien, maintenance et employés
- Rapports sur une période, export CSV vers un emplacement choisi sur Android et journaux d'audit
- Profil, configuration MFA, thème clair/sombre et configuration du serveur API

L'écran de connexion utilise une illustration vectorielle locale assortie au thème
hôtelier vert; l'application ne dépend pas d'images externes non vérifiées.

## Démarrage

Le dossier du projet parent contient des accents, ce qui empêche Android `aapt`
et Gradle/JNI de compiler correctement sous Windows. Utiliser le script depuis
ce dossier : il synchronise le code vers `C:\sgh_mobile` (chemin sans accent),
puis lance Flutter depuis cette copie.

```powershell
.\run_mobile.ps1
```

Pour construire l'APK sans lancer l'application :

```powershell
.\run_mobile.ps1 build apk --debug
```

Connecter le téléphone avec le débogage USB activé avant de lancer `run`.
Le script configure automatiquement ADB reverse pour que le téléphone
atteigne le backend local sur `127.0.0.1:8000`. Sans appareil connecté, l'URL
par défaut `http://10.0.2.2:8000` reste adaptée à l'émulateur Android.
