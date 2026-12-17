// Prefisso di tutte le chiamate. In sviluppo il dev server lo inoltra al backend
// (proxy.conf.json), in produzione lo farà nginx: il frontend non conosce l'host del backend.
export const API_URL = '/api/v1';
