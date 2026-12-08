# expenses-backend

API NestJS de gestion des dépenses, stockage dans `data/db.json`.

```bash
nvm use        # Node 22
npm install
npm run start:dev
```

## Connexion

| Routes | Sans connexion | Connecté |
|--------|----------------|----------|
| `/expenses` (lire, créer, modifier, supprimer) | ✅ au nom de l'utilisateur **Système** (id 1) | ✅ ses propres dépenses |
| `/budgets/:month` (lire, modifier) | ✅ au nom de l'utilisateur **Système** (id 1) | ✅ son propre budget |
| `GET /categories` | ✅ | ✅ |
| `POST /categories`, `DELETE /categories/:id` | ❌ 401 | ✅ |
| `/auth/*` | ✅ | ✅ |

**Chaque utilisateur ne voit et ne modifie que ses propres dépenses** (champ `userId` dans `db.json`, non renvoyé
par l'API). Une dépense d'un autre utilisateur répond 404. Sans connexion (ou avec un token invalide/expiré), les
requêtes sur `/expenses` agissent au nom de l'utilisateur **Système**, propriétaire aussi des dépenses créées avant
l'ajout des comptes. On ne peut pas se connecter avec lui. Les catégories sont communes à tous les utilisateurs.

- API : http://localhost:3000/expenses
- Swagger : http://localhost:3000/api

| Méthode | Route           | Description             |
|---------|-----------------|-------------------------|
| GET     | /expenses       | Liste (date décroissante) |
| GET     | /expenses/:id   | Une dépense             |
| POST    | /expenses       | Créer                   |
| PUT     | /expenses/:id   | Modifier                |
| DELETE  | /expenses/:id   | Supprimer               |

Body POST / PUT (`categoryId` doit correspondre à une catégorie existante, sinon 400) :

```json
{ "label": "Courses", "amount": 42.5, "categoryId": 1, "date": "2026-11-26" }
```

Réponse (la catégorie est renvoyée complète) :

```json
{
  "id": 3,
  "label": "Courses",
  "amount": 42.5,
  "category": { "id": 1, "name": "Courses" },
  "date": "2026-11-26",
  "createdAt": "2026-11-26T10:00:00.000Z"
}
```

Dans `db.json`, une dépense stocke seulement `categoryId`. Un ancien `db.json` dont les dépenses ont un champ texte
`category` est migré automatiquement au démarrage (la catégorie est créée si elle n'existe pas).

## Catégories

| Méthode | Route             | Description                                   |
|---------|-------------------|-----------------------------------------------|
| GET     | /categories       | Liste des catégories                          |
| POST    | /categories       | Créer (409 si le nom existe déjà)             |
| DELETE  | /categories/:id   | Supprimer (409 si une dépense l'utilise)      |

Body POST (`icon` est optionnel, `"pi pi-tag"` par défaut) :

```json
{ "name": "Transport", "icon": "pi pi-car" }
```

Une catégorie : `{ "id": 1, "name": "Courses", "icon": "pi pi-shopping-cart" }`. `icon` contient des classes
[PrimeIcons](https://primeng.org/icons), à utiliser directement : `<i [class]="category.icon"></i>`.

Catégories créées par défaut (au premier démarrage, ou si `db.json` n'a pas encore de clé `categories`) :

| Nom         | Icône                 |
|-------------|-----------------------|
| Courses     | `pi pi-shopping-cart` |
| Sorties     | `pi pi-ticket`        |
| Factures    | `pi pi-file`          |
| Abonnements | `pi pi-sync`          |
| Loyer       | `pi pi-home`          |

Les catégories existantes sans icône en reçoivent une automatiquement au démarrage.

## Budget mensuel

| Méthode | Route             | Description                                |
|---------|-------------------|--------------------------------------------|
| GET     | /budgets/:month   | Budget du mois (`month` au format `YYYY-MM`) |
| PUT     | /budgets/:month   | Définir le budget du mois                  |

Body PUT (montant ≥ 0) :

```json
{ "amount": 2000 }
```

Réponse :

```json
{ "month": "2026-12", "amount": 2000, "isSet": true }
```

Si aucun budget n'est défini pour ce mois, `GET` renvoie celui du mois précédent le plus proche, sinon 1000, avec
`"isSet": false`. Un mois au mauvais format répond 400. Chaque utilisateur a son propre budget (clé `budgets` de
`db.json`, ajoutée automatiquement au démarrage si elle est absente).

## Authentification

| Méthode | Route            | Description                                              |
|---------|------------------|----------------------------------------------------------|
| POST    | /auth/register   | Créer un compte (connecte aussitôt). 409 si le nom est pris |
| POST    | /auth/login      | Se connecter. 401 si identifiants invalides              |
| POST    | /auth/logout     | Se déconnecter (supprime le cookie)                      |
| GET     | /auth/me         | Utilisateur connecté. 401 si non connecté                |

Body de `register` et `login` (mot de passe : 4 caractères minimum) :

```json
{ "username": "alice", "password": "secret123" }
```

Réponse : `{ "id": 1, "username": "alice" }`.

Le JWT (valable 7 jours) est posé dans un **cookie httpOnly `token`** : le frontend ne le manipule pas, il doit
seulement envoyer les cookies. Côté Angular, ajouter `withCredentials: true` aux requêtes, par exemple avec un
intercepteur :

```ts
export const credentialsInterceptor: HttpInterceptorFn = (req, next) =>
  next(req.clone({ withCredentials: true }));
```

L'en-tête `Authorization: Bearer <token>` est aussi accepté. Les utilisateurs sont stockés dans `db.json`
(clé `users`, mots de passe hachés avec bcrypt). En production, définir la variable `JWT_SECRET`.
