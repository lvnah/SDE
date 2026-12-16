// AAAA-MM-JJ → JJ/MM/AAAA
export const formatDateFr = (iso) => (iso ? String(iso).slice(0, 10).split('-').reverse().join('/') : '');
