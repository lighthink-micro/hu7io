#!/bin/bash
set -e
echo ""
echo "====================================================="
echo "  ESPORTCARDS - Installation automatique"
echo "====================================================="
echo ""

# Check Node.js
if ! command -v node &> /dev/null; then
    echo "[ERREUR] Node.js n'est pas installé !"
    echo "Téléchargez-le sur https://nodejs.org"
    exit 1
fi
echo "[OK] Node.js $(node --version) détecté"

# Check if .env needs configuration
if grep -q "TON_MOT_DE_PASSE" .env 2>/dev/null; then
    echo ""
    echo "[ATTENTION] Configure ton fichier .env avant de continuer !"
    echo ""
    echo "Ouvre le fichier .env et remplace TON_MOT_DE_PASSE"
    echo "par ton vrai mot de passe PostgreSQL."
    echo ""
    read -p "Appuie sur Entrée une fois le .env configuré..."
fi

cd backend

echo ""
echo "[1/4] Installation des dépendances npm..."
npm install

echo ""
echo "[2/4] Génération du client Prisma..."
npx prisma generate

echo ""
echo "[3/4] Création des tables en base de données..."
npx prisma migrate dev --name init || {
    echo ""
    echo "[ERREUR] La migration a échoué."
    echo "Vérifications :"
    echo "  1. PostgreSQL est-il lancé ?"
    echo "  2. Le mot de passe dans .env est-il correct ?"
    echo "  3. La base esportcards_db existe-t-elle ?"
    exit 1
}

echo ""
echo "[4/4] Chargement des données initiales..."
npm run prisma:seed || echo "[ATTENTION] Le seed a échoué, mais on continue..."

echo ""
echo "====================================================="
echo "  Installation terminée avec succès !"
echo "====================================================="
echo ""
echo "Lancement du serveur..."
echo "Ouvre http://localhost:3000 dans ton navigateur"
echo ""
echo "Comptes démo :"
echo "  Admin : admin@esportcards.gg / Admin@1234!"
echo "  Demo  : demo@esportcards.gg  / demo123"
echo ""
npm run dev
