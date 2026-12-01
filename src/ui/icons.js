// Özgün, 24×24 çizgi ikonları (1.6 px, yuvarlak uç). Dış kütüphane yok.
import { s } from './dom.js';
const P = {
  home: '<path d="M4 11.5 12 5l8 6.5"/><path d="M6 10.5V19h4.5v-5h3v5H18v-8.5"/>',
  research: '<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="4.5" rx="1.5"/><rect x="13" y="11" width="7" height="9" rx="1.5"/><rect x="4" y="14" width="7" height="6" rx="1.5"/>',
  experiment: '<path d="M9.5 4h5"/><path d="M10.5 4v5.2L5.4 18a1.8 1.8 0 0 0 1.6 2.7h10a1.8 1.8 0 0 0 1.6-2.7l-5.1-8.8V4"/><path d="M8 15h8"/>',
  integrity: '<path d="M12 3.5 19 6v5.2c0 4.4-2.8 7.6-7 9.3-4.2-1.7-7-4.9-7-9.3V6z"/><path d="m9 12 2.2 2.2L15.5 10"/>',
  threshold: '<path d="M3.5 18.5H8v-5h4.5V9H17V5h3.5"/><path d="M3.5 21.5h17" opacity=".5"/>',
  dynamics: '<circle cx="6.5" cy="7" r="2.2"/><circle cx="17.5" cy="6" r="2.2"/><circle cx="12" cy="17.5" r="2.2"/><path d="m8.4 8.2 7.1-1.2M7.7 8.9l3 6.7M16.6 8l-3.4 7.6"/>',
  repro: '<path d="M4.5 11.5a7.6 7.6 0 0 1 13.2-4.3l1.8 1.8"/><path d="M19.5 4.5V9H15"/><path d="M19.5 12.5a7.6 7.6 0 0 1-13.2 4.3L4.5 15"/><path d="M4.5 19.5V15H9"/>',
  behavior: '<path d="M5 20V11M10.7 20V4.5M16.4 20v-7M22 20H2.5"/>',
  school: '<path d="m2.5 9.5 9.5-4.8 9.5 4.8-9.5 4.8z"/><path d="M6.5 11.8v4.4c0 1.1 2.5 2.8 5.5 2.8s5.500-1.700 5.500-2.800v-4.400"/><path d="M21.5 9.5V15"/>',
  showcase: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8 20h8M12 16v4"/><path d="m10.300 8.200 4.200 2.300-4.200 2.300z"/>',
  play: '<path d="M8 5.5v13l10.500-6.500z" fill="currentColor"/>',
  pause: '<rect x="7" y="5.500" width="3.600" height="13" rx="1" fill="currentColor"/><rect x="13.400" y="5.500" width="3.600" height="13" rx="1" fill="currentColor"/>',
  step: '<path d="M6 5.500v13l9-6.500z" fill="currentColor"/><path d="M18 5.500v13"/>',
  reset: '<path d="M4 12a8 8 0 1 0 2.600-5.900"/><path d="M4 4.500v4.800h4.800"/>',
  fullscreen: '<path d="M4.500 9V4.500H9M15 4.500h4.500V9M19.500 15v4.500H15M9 19.500H4.500V15"/>',
  exitfs: '<path d="M9 4.500V9H4.500M15 9V4.500M19.500 9H15M15 19.500V15h4.500M4.500 15H9v4.500"/>',
  download: '<path d="M12 4v11"/><path d="m7.500 11 4.500 4.500 4.500-4.500"/><path d="M5 19.500h14"/>',
  upload: '<path d="M12 16V5"/><path d="m7.500 9 4.500-4.500L16.500 9"/><path d="M5 19.500h14"/>',
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  guide: '<path d="M12 6.5C10.2 5.2 7.6 4.6 4 4.8v13.4c3.6-.2 6.2.4 8 1.7 1.8-1.3 4.4-1.9 8-1.7V4.8c-3.6-.2-6.2.4-8 1.7z"/><path d="M12 6.5v13.4"/>',
  help: '<circle cx="12" cy="12" r="8.500"/><path d="M9.6 9.6a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .8-1 1.5v.6"/><circle cx="12" cy="16.900" r=".9" fill="currentColor" stroke="none"/>',
  search: '<circle cx="10.500" cy="10.500" r="6"/><path d="m15 15 5 5"/>',
  print: '<path d="M7 9V4.500h10V9"/><rect x="4" y="9" width="16" height="7.500" rx="1.600"/><path d="M7.500 14h9v6h-9z"/>',
  up: '<path d="M12 19V5"/><path d="m6.500 10.500 5.500-5.500 5.500 5.500"/>',
  arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>',
  back: '<path d="M19 12H5"/><path d="m11 6-6 6 6 6"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  info: '<circle cx="12" cy="12" r="8.500"/><path d="M12 11v5.500"/><circle cx="12" cy="7.800" r=".6" fill="currentColor"/>',
  table: '<rect x="3.500" y="5" width="17" height="14" rx="1.800"/><path d="M3.500 10h17M9.200 10v9M14.800 10v9"/>',
  chart: '<path d="M4 19.500V5M4 19.500h16"/><path d="m7.500 15 3.500-4.500 3 2.500 4.500-6"/>',
  globe: '<circle cx="12" cy="12" r="8.500"/><path d="M3.500 12h17M12 3.500c2.600 2.700 2.600 14.300 0 17M12 3.500c-2.600 2.700-2.600 14.300 0 17"/>',
  swap: '<path d="M7 7h11l-3-3M17 17H6l3 3"/>',
  camera: '<path d="M4 8.500h3l1.500-2.500h7L17 8.500h3v10H4z"/><circle cx="12" cy="13.300" r="3.200"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  warn: '<path d="M12 4.5 21 19.500H3z"/><path d="M12 10v4.500"/><circle cx="12" cy="17" r=".6" fill="currentColor"/>',
  file: '<path d="M7 3.500h7l4 4V20.500H7z"/><path d="M14 3.500V8h4"/>',
  trash: '<path d="M5 7h14M10 7V4.500h4V7M7 7l.8 12.500h8.400L17 7"/>',
  filter: '<path d="M4 6h16M7 12h10M10 18h4"/>',
  copy: '<rect x="8.500" y="8.500" width="11" height="11" rx="2"/><path d="M15.500 8.500V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v7.500a2 2 0 0 0 2 2h2.500"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M12 3.500v2.200M12 18.300v2.200M3.500 12h2.200M18.300 12h2.200M6 6l1.500 1.500M16.500 16.500 18 18M18 6l-1.500 1.500M7.500 16.500 6 18"/>',
};
export function icon(name, size = 18) {
  const n = s('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 1.7, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', 'aria-hidden': 'true', focusable: 'false', class: 'ico' });
  n.innerHTML = P[name] || ''; // sabit, depoya gömülü işaretleme (kullanıcı verisi değil)
  return n;
}
