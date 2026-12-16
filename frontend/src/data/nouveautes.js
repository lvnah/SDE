// Journal des nouveautés : ajouter les entrées les plus récentes en premier
export const NOUVEAUTES = [
    {
        version: '2.0',
        date: '16/12/2026',
        titre: 'Imports, aptitudes et planning repensé',
        items: [
            'Import du planning depuis un fichier .txt (Nom Prénom, date de début, date de fin, désignation) : chaque ligne est vérifiée, puis les désignations sont validées directement.',
            'Import Excel : port d’arme lu sur la ligne « APTITUDE PORT D’ARMES » (inapte si « INAPTE TEMPORAIRE À SERVIR »), VMP validée par « Aptitude générale au service », noms et prénoms composés acceptés.',
            'Nouveau mode « Inapte port d’arme » à la création ou modification d’un personnel, affiché dans la liste des effectifs.',
            'Port d’arme exigé selon le grade minimum de chaque catégorie ; les personnels non désignables sont grisés avec la raison.',
            'Recherche d’un personnel lors de la création d’une désignation.',
            'Le grade CMDT devient CDT.',
            'Effectifs : grade, nom et prénom en jaune si un ISTC expire bientôt, en rouge s’il est expiré.',
            'Planning : vue par jours uniquement, semaines complètes du lundi au dimanche, jours fériés grisés, désignations en un seul bloc avec leur libellé.',
            'Couleurs pastel, ligne du jour en rouge, personnels triés par grade.',
            'Fenêtres centrées à l’écran (hors planning).'
        ]
    }
];

export const VERSION_NOUVEAUTES = NOUVEAUTES[0].version;
