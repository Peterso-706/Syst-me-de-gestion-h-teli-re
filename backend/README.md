# Backend — Système de gestion hôtelière multi-établissements (SEL-GH-001 / DAC-GH-001)

- **Backend** : Python 3.12+, FastAPI, SQLAlchemy 2.0, Alembic
- **Base de données** : PostgreSQL 18
- **Devise** : HTG (gourde haïtienne) — montants en `NUMERIC(18,2)`
- **Langue** : Français

## Démarrage rapide

1. Copier `.env.example` vers `.env` et renseigner `DATABASE_URL` et `SECRET_KEY`. Les tests utilisent automatiquement `sgh_test_db` à partir de `DATABASE_URL`.
2. Créer les bases PostgreSQL 18 (`sgh_db` et `sgh_test_db`).
3. Appliquer les migrations Alembic :
   ```bash
   python -m alembic upgrade head
   ```
4. Amorcer les rôles, permissions et le compte administrateur initial :
   ```bash
   python -m app.base_donnees.amorce --email admin@hotel.ht --mot-de-passe "MotDePasseRobuste123!"
   ```
5. Lancer l'API :
   ```bash
   .\demarrer.ps1
   ```
   Le script arrête le processus qui écoute déjà sur le port 8000 avant de démarrer l'API. Pour utiliser un autre port, lancer `.\demarrer.ps1 -Port 8001`.
6. Exécuter les tests automatisés :
   ```bash
   python -m pytest
   ```

## Validation des saisies et codes

Les requêtes API valident les types, formats, limites et précisions des champs; les champs inconnus sont refusés et les textes sont limités à 10 000 caractères au maximum. Les paramètres typés acceptent uniquement une valeur conforme au type déclaré, et les numéros de téléphone rejettent les lettres. Les catégories vérifient la cohérence de leurs capacités, les réservations refusent les chambres en double et les filtres de dates/statuts invalides. Les formulaires HTML utilisent les contraintes correspondantes (notamment type, minimum, maximum et pas pour les nombres). Les codes d'établissement, de chambre, de catégorie, d'équipement, de caisse, de taxe, d'article, de produit, d'employé, ainsi que les références de réservation, de commande, de facture, de paiement, de reçu et de remboursement sont générés automatiquement par séquence. Les numéros de chambre continuent après le plus grand numéro numérique déjà attribué à l'établissement.
