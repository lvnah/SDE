#!/usr/bin/env bash
# Démarre l'application SDE (backend + frontend) dans un espace Coder.
#   Usage : sde-start            (après installation, voir README ou ci-dessous)
#           ./sde-start.sh       (depuis le dossier du projet)
# Installation de la commande « sde-start » (une seule fois) :
#   echo "alias sde-start='$(pwd)/sde-start.sh'" >> ~/.bashrc && source ~/.bashrc

set -e

# Dossier du projet = dossier où se trouve ce script (marche d'où qu'on le lance)
RACINE="$(cd "$(dirname "$(readlink -f "${BASH_SOURCE[0]}")")" && pwd)"
PORT_FRONT="${PORT_FRONT:-4173}"

# (Ré)installe l'alias « sde-start » si le ~/.bashrc a été réinitialisé (redémarrage du conteneur)
if ! grep -q "alias sde-start=" ~/.bashrc 2>/dev/null; then
    chmod +x "$RACINE/sde-start.sh"
    echo "alias sde-start='$RACINE/sde-start.sh'" >> ~/.bashrc
    echo "ℹ  Commande « sde-start » réinstallée (disponible dans les nouveaux terminaux)."
fi
URL="${SDE_URL:-https://coder.artemis-ia-dr.intradef.gouv.fr/@telhaik/SDE.main/apps/code-server/proxy/${PORT_FRONT}/}"

# Arrêter proprement le backend quand on quitte (Ctrl+C)
arreter() {
    echo ""
    echo "⏹  Arrêt de SDE…"
    [ -n "$PID_BACK" ] && kill "$PID_BACK" 2>/dev/null || true
}
trap arreter EXIT INT TERM

echo "▶  Backend…"
cd "$RACINE/backend"
[ -d node_modules ] || npm install
npm run dev > "$RACINE/backend.log" 2>&1 &
PID_BACK=$!
echo "   (journal : $RACINE/backend.log)"

echo "▶  Frontend : build…"
cd "$RACINE/frontend"
[ -d node_modules ] || npm install
npm run build

echo ""
echo "✅ SDE est prêt. Ouvre (Ctrl+clic) :"
echo "   $URL"
echo ""
# Tente d'ouvrir la page automatiquement (code-server / poste avec navigateur)
( command -v xdg-open >/dev/null && xdg-open "$URL" >/dev/null 2>&1 ) || true

npm run preview -- --port "$PORT_FRONT" --strictPort
