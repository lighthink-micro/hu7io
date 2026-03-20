# 🎮 EsportCards

La première plateforme française de cartes esports digitales.

---

## 🚀 Installation en 5 étapes

### Étape 1 — Installe Node.js

Télécharge et installe **Node.js** (version 20 ou plus récente) :
➡️ https://nodejs.org/fr/download

Vérifie l'installation en ouvrant un terminal et en tapant :
```
node --version
```

---

### Étape 2 — Installe PostgreSQL

Télécharge et installe **PostgreSQL** :
➡️ https://www.postgresql.org/download/

Pendant l'installation :
- Retiens bien le mot de passe que tu choisis pour l'utilisateur `postgres`
- Laisse le port par défaut : **5432**

---

### Étape 3 — Crée la base de données

Ouvre **pgAdmin** (installé avec PostgreSQL) ou le terminal :

**Option A — pgAdmin** (interface graphique) :
1. Ouvre pgAdmin
2. Clique droit sur "Databases" → "Create" → "Database..."
3. Nom : `esportcards_db`
4. Clique "Save"

**Option B — Terminal** :
```bash
createdb -U postgres esportcards_db
```

---

### Étape 4 — Configure le fichier `.env`

Ouvre le fichier `.env` dans le dossier principal et modifie la ligne `DATABASE_URL` :

```
DATABASE_URL="postgresql://postgres:TON_MOT_DE_PASSE@localhost:5432/esportcards_db"
```

Remplace `TON_MOT_DE_PASSE` par le mot de passe PostgreSQL que tu as choisi.

---

### Étape 5 — Lance le projet

**Sur Windows**, double-clique sur `start.bat`

**Sur Mac/Linux**, ouvre un terminal dans ce dossier et tape :
```bash
./start.sh
```

**Ou manuellement** :
```bash
cd backend
npm install
npx prisma migrate dev --name init
npm run prisma:seed
npm run dev
```

---

## 🌐 Accès

Une fois le serveur lancé, ouvre ton navigateur :

```
http://localhost:3000
```

## 👤 Comptes disponibles

| Rôle  | Email                    | Mot de passe  |
|-------|--------------------------|---------------|
| Admin | admin@esportcards.gg     | Admin@1234!   |
| Demo  | demo@esportcards.gg      | demo123       |

---

## 📁 Structure du projet

```
esportcards/
├── .env                    ← Configuration (DATABASE_URL, etc.)
├── start.bat               ← Démarrage Windows
├── start.sh                ← Démarrage Mac/Linux
├── frontend/
│   └── index.html          ← Interface utilisateur (servie par le backend)
└── backend/
    ├── src/
    │   ├── modules/        ← Auth, Packs, Wheel, Quests, etc.
    │   ├── prisma/         ← Schéma base de données + seed
    │   └── app.ts          ← Serveur Express
    └── package.json
```

---

## 🔧 Commandes utiles

```bash
# Voir la base de données visuellement
cd backend && npx prisma studio

# Réinitialiser et re-seeder
cd backend && npx prisma migrate reset

# Voir les logs
# (affichés directement dans le terminal)
```

---

## ❓ Problèmes fréquents

**"Cannot connect to database"**
→ Vérifie que PostgreSQL est bien lancé et que le mot de passe dans `.env` est correct.

**"Port 3000 already in use"**
→ Modifie `PORT=3001` dans `.env`

**"node not found"**
→ Réinstalle Node.js depuis https://nodejs.org

---

## 🎮 Fonctionnalités

- ✅ Inscription / Connexion sécurisée (JWT)
- ✅ Collection de cartes (20+ joueurs, CS2/Valorant/LoL)
- ✅ Packs à ouvrir (Starter, Pro, Elite, Collector)
- ✅ Roue de la fortune (spin gratuit 6h)
- ✅ Quêtes journalières
- ✅ Battle Pass Saison 1 (50 niveaux)
- ✅ Fantasy teams (7 slots)
- ✅ Simulation de matchs
- ✅ PvP entre joueurs
- ✅ Marketplace de cartes
- ✅ Achievements (14)
- ✅ Classements en temps réel
- ✅ Système de parrainage
- ✅ Panel Admin
