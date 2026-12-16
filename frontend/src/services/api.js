// Chemin relatif : l'appli fonctionne aussi servie sous un sous-chemin (ex. proxy Coder /@user/espace/apps/sde/).
// Avec « /api » absolu, les requêtes partaient à la racine du domaine (API de Coder → erreur CSRF).
// VITE_API_URL permet de pointer vers une autre adresse au moment du build si besoin.
const BASE_URL = (import.meta.env.VITE_API_URL || 'api').replace(/\/$/, '');

async function request(endpoint, options = {}) {
    const token = localStorage.getItem('sde_token');
    const headers = {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers
    };

    const res = await fetch(`${BASE_URL}${endpoint}`, { ...options, headers });
    const text = await res.text();

    let data;
    try {
        data = text ? JSON.parse(text) : {};
    } catch {
        throw new Error(`Erreur serveur (${res.status}) : ${text.slice(0, 120)}`);
    }

    if (!res.ok) throw new Error(data.error || `Erreur HTTP ${res.status}`);
    return data;
}

export const api = {
    // Authentification
    login: (credentials) => request('/auth/login', { method: 'POST', body: JSON.stringify(credentials) }),
    getMe: () => request('/auth/me'),
    logout: () => request('/auth/logout', { method: 'POST' }),
    setPreferences: (prefs) => request('/auth/preferences', { method: 'PUT', body: JSON.stringify(prefs) }),
    setTheme: (theme) => request('/auth/theme', { method: 'PUT', body: JSON.stringify({ theme }) }),

    // Départements
    getDepartements: () => request('/departements'),
    createDepartement: (data) => request('/departements', { method: 'POST', body: JSON.stringify(data) }),
    updateDepartement: (id, data) => request(`/departements/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    deleteDepartement: (id) => request(`/departements/${id}`, { method: 'DELETE' }),

    // Personnel & Indisponibilités
    getPersonnel: () => request('/personnel'),
    createPersonnel: (data) => request('/personnel', { method: 'POST', body: JSON.stringify(data) }),
    updatePersonnel: (id, data) => request(`/personnel/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    deletePersonnel: (id) => request(`/personnel/${id}`, { method: 'DELETE' }),
    getIndispos: (persoId) => request(`/personnel/${persoId}/indisponibilites`),
    addIndispo: (persoId, data) => request(`/personnel/${persoId}/indisponibilites`, { method: 'POST', body: JSON.stringify(data) }),
    deleteIndispo: (indispoId) => request(`/personnel/indisponibilites/${indispoId}`, { method: 'DELETE' }),

    // Types de désignation
    getDesignations: () => request('/designations'),
    createDesignation: (data) => request('/designations', { method: 'POST', body: JSON.stringify(data) }),
    updateDesignation: (id, data) => request(`/designations/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    deleteDesignation: (id) => request(`/designations/${id}`, { method: 'DELETE' }),

    // Planning & Affectations
    getPlanning: (annee) => request(`/planning?annee=${annee}`),
    getEligibles: (params) => {
        const query = new URLSearchParams(params).toString();
        return request(`/planning/eligibles?${query}`);
    },
    createAffectation: (data) => request('/planning/affectations', { method: 'POST', body: JSON.stringify(data) }),
    updateAffectation: (id, data) => request(`/planning/affectations/${id}`, { method: 'PUT', body: JSON.stringify(data) }),
    updateCommentaire: (id, commentaire) => request(`/planning/affectations/${id}/commentaire`, { method: 'PATCH', body: JSON.stringify({ commentaire }) }),
    validerAffectations: (ids) => request('/planning/affectations/valider', { method: 'PATCH', body: JSON.stringify({ ids }) }),
    deleteAffectation: (id) => request(`/planning/affectations/${id}`, { method: 'DELETE' }),

    // Base de données SQLite
    getDbTables: () => request('/database/tables'),
    getDbTableData: (table, limit = 200, offset = 0) =>
        request(`/database/tables/${encodeURIComponent(table)}?limit=${limit}&offset=${offset}`),
    deleteDbRow: (table, rowid) =>
        request(`/database/tables/${encodeURIComponent(table)}/${rowid}`, { method: 'DELETE' }),
    exportDbJson: () => request('/database/export/json'),
    downloadDbSqlite: async () => {
        const token = localStorage.getItem('sde_token');
        const res = await fetch(`${BASE_URL}/database/export/sqlite`, {
            headers: token ? { Authorization: `Bearer ${token}` } : {}
        });
        if (!res.ok) {
            const data = await res.json().catch(() => ({}));
            throw new Error(data.error || `Erreur HTTP ${res.status}`);
        }
        return res.blob();
    },
    importDbSqlite: async (fichier) => {
        const token = localStorage.getItem('sde_token');
        const res = await fetch(`${BASE_URL}/database/import`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/octet-stream',
                ...(token ? { Authorization: `Bearer ${token}` } : {})
            },
            body: fichier
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || `Erreur HTTP ${res.status}`);
        return data;
    },
    runDbQuery: (sql) => request('/database/query', { method: 'POST', body: JSON.stringify({ sql }) })
};