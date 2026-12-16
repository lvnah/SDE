import { getStyleCouleurDesignation } from '../constants/couleurs';
import { nomFerie } from './feries';
import { MOIS_LONGS, toISODateLocal } from './date';

const echapper = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

/**
 * Ouvre une page imprimable du planning d'un mois (format paysage) et lance l'impression :
 * choisir « Enregistrer au format PDF » dans la fenêtre d'impression.
 */
export function exporterPlanningMoisPdf({ annee, mois, personnel, affectations, indisponibilites, designations }) {
    const nbJours = new Date(annee, mois + 1, 0).getDate();
    const jours = Array.from({ length: nbJours }, (_, i) => {
        const d = new Date(annee, mois, i + 1);
        return { iso: toISODateLocal(d), num: i + 1, we: d.getDay() === 0 || d.getDay() === 6 || Boolean(nomFerie(d)), lettre: 'DLMMJVS'[d.getDay()] };
    });
    const cellule = (p, iso) => {
        const a = affectations.find((x) => x.personnel_id === p.id && x.date_debut <= iso && x.date_fin >= iso);
        if (a) {
            const attente = a.statut === 'BROUILLON';
            return `<td class="d${attente ? ' att' : ''}" style="background:${echapper(getStyleCouleurDesignation(a.designation_couleur).hex)}" title="${echapper(a.designation_nom)}">${echapper(a.designation_nom.slice(0, 3))}</td>`;
        }
        if (indisponibilites.some((i) => i.personnel_id === p.id && i.date_debut <= iso && i.date_fin >= iso)) return '<td class="ind">—</td>';
        return `<td class="${jours.find((j) => j.iso === iso).we ? 'we' : ''}"></td>`;
    };
    const titre = `Planning des désignations — ${MOIS_LONGS[mois]} ${annee}`;
    const html = `<!DOCTYPE html><html lang="fr"><head><meta charset="utf-8"><title>${echapper(titre)}</title>
<style>
@page { size: A4 landscape; margin: 10mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { font-family: Inter, system-ui, sans-serif; color: #111; margin: 0; }
h1 { font-size: 15px; margin: 0 0 2px; } .sous { font-size: 10px; color: #666; margin-bottom: 8px; }
table { border-collapse: collapse; width: 100%; table-layout: fixed; font-size: 8px; }
th, td { border: 1px solid #ddd; height: 16px; text-align: center; padding: 0; overflow: hidden; white-space: nowrap; }
th.nom, td.nom { width: 130px; text-align: left; padding: 0 4px; font-size: 9px; }
th { background: #f3f4f6; font-weight: 700; } .we { background: #f3f4f6; }
td.d { font-weight: 700; color: #111; } td.att { background-image: repeating-linear-gradient(-45deg, transparent 0 3px, rgba(0,0,0,.18) 3px 6px) !important; }
td.ind { color: #999; background: #fafafa; }
.legende { margin-top: 8px; font-size: 9px; display: flex; flex-wrap: wrap; gap: 12px; }
.legende span i { display: inline-block; width: 10px; height: 10px; border-radius: 2px; vertical-align: -1px; margin-right: 4px; }
</style></head><body>
<h1>${echapper(titre)}</h1>
<div class="sous">Suivi désignations ESIOC · édité le ${new Date().toLocaleDateString('fr-FR')}</div>
<table><thead><tr><th class="nom">Personnel</th>${jours.map((j) => `<th class="${j.we ? 'we' : ''}">${j.lettre}<br>${j.num}</th>`).join('')}</tr></thead>
<tbody>${personnel.map((p) => `<tr><td class="nom"><b>${echapper(p.grade)}</b> ${echapper(p.nom)} ${echapper(p.prenom)}</td>${jours.map((j) => cellule(p, j.iso)).join('')}</tr>`).join('')}</tbody></table>
<div class="legende">${designations.map((d) => `<span><i style="background:${echapper(getStyleCouleurDesignation(d.couleur).hex)}"></i>${echapper(d.nom)}</span>`).join('')}<span>Hachuré : en attente</span><span>— : indisponible</span></div>
<script>window.onload = () => { window.print(); };</script>
</body></html>`;
    const fenetre = window.open('', '_blank');
    if (!fenetre) return false;
    fenetre.document.open();
    fenetre.document.write(html);
    fenetre.document.close();
    return true;
}
