// Pulsante «Casa 3D» sopra le altre dashboard: riporta alla card senza passare dal menu di Home Assistant.
// Home Assistant cambia pagina senza ricaricarla, quindi quello che la card aggiunge a document.body resta lì.

import { COLORS, isHex, tint } from './config';

const KEY = 'sp3d-card:casa';

interface Home {
  /** indirizzo della casa */
  path: string;
  /** dove comincia la card: a sinistra c'è il menu di Home Assistant */
  left: number;
  /** colore dei pulsanti scelto per la card */
  color?: string;
}

let button: HTMLButtonElement | undefined;

/** cambia pagina come fa Home Assistant, senza ricaricare */
export function navigate(path: string) {
  history.pushState(null, '', path);
  window.dispatchEvent(new CustomEvent('location-changed', { detail: { replace: false }, bubbles: true, composed: true }));
}

const pathname = (path: string) => path.split(/[?#]/)[0];
const dashboard = (path: string) => pathname(path).split('/')[1];

function clear() {
  button?.remove();
  button = undefined;
  window.removeEventListener('location-changed', check);
  window.removeEventListener('popstate', check);
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* memoria non disponibile */
  }
}

let home: Home | undefined;
/** tornati alla casa, anche dal menu o con Indietro: il pulsante non serve più */
function check() {
  if (home && location.pathname === pathname(home.path)) clear();
}

function show(h: Home) {
  clear();
  home = h;
  if (location.pathname === pathname(h.path)) return;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(h));
  } catch {
    /* memoria non disponibile: vale finché non si ricarica la pagina */
  }
  const { bg, fg } = tint(isHex(h.color) ? h.color : COLORS.colore_pulsanti, 1);
  const b = (button = document.createElement('button'));
  b.type = 'button';
  b.textContent = '🏠 Casa 3D';
  b.setAttribute('aria-label', 'Torna alla casa 3D');
  b.style.cssText = `position:fixed;left:${h.left + 16}px;bottom:16px;z-index:5;min-height:48px;padding:0 18px;border:0;border-radius:24px;background:${bg};color:${fg};font:500 16px Roboto,system-ui,sans-serif;box-shadow:0 3px 12px rgba(0,0,0,.4);cursor:pointer;touch-action:manipulation;-webkit-tap-highlight-color:transparent`;
  b.addEventListener('click', () => navigate(h.path));
  document.body.append(b);
  window.addEventListener('location-changed', check);
  window.addEventListener('popstate', check);
}

/** apre una pagina dalla card e lascia il pulsante per tornare. `go` cambia pagina */
export function leaveHouse(left: number, go: () => void, color?: string) {
  const path = location.pathname + location.search;
  go();
  show({ path, left: Math.max(0, Math.round(left)), color });
}

/** la card è di nuovo in pagina: Home Assistant può averla aperta con un indirizzo un po' diverso (/casa invece di /casa/0) */
export function houseShown() {
  if (button && home && dashboard(location.pathname) === dashboard(home.path)) clear();
}

/** dopo un ricaricamento della dashboard aperta */
export function restoreBack() {
  try {
    const h = JSON.parse(sessionStorage.getItem(KEY) ?? 'null') as Home | null;
    if (h && typeof h.path === 'string' && h.path.startsWith('/') && Number.isFinite(h.left)) show(h);
  } catch {
    /* memoria non disponibile o rovinata: niente pulsante */
  }
}
