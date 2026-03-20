#!/bin/bash
echo "============================================"
echo "  EsportCards — Démarrage du serveur"
echo "============================================"
echo ""
cd "$(dirname "$0")/backend"
echo "📦 Installation des dépendances..."
npm install
echo ""
echo "🚀 Démarrage du serveur..."
npm run dev
