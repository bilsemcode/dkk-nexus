// Modül kayıt defteri. status: 'active' (çalışır) | 'planned' (yol haritasında; arayüz bunu açıkça "geliştirmede" olarak gösterir).
export const MODULES = [
  { id: 'home', route: '', icon: 'home', status: 'active', group: 'main' },
  { id: 'experiment', href: 'deney/', icon: 'experiment', status: 'active', group: 'main' },
  { id: 'research', route: 'research', icon: 'research', status: 'active', group: 'main' },
  { id: 'dynamics', route: 'dynamics', icon: 'dynamics', status: 'active', group: 'lab', dark: true },
  { id: 'threshold', route: 'threshold', icon: 'threshold', status: 'active', group: 'lab' },
  { id: 'behavior', route: 'behavior', icon: 'behavior', status: 'active', group: 'lab' },
  { id: 'integrity', route: 'integrity', icon: 'integrity', status: 'active', group: 'lab' },
  { id: 'repro', route: 'repro', icon: 'repro', status: 'active', group: 'lab' },
  { id: 'school', route: 'school', icon: 'school', status: 'active', group: 'edu' },
  { id: 'showcase', route: 'showcase', icon: 'showcase', status: 'active', group: 'edu', dark: true },
  { id: 'guide', route: 'guide', icon: 'guide', status: 'active', group: 'help' }, // menüde gruplarda değil, sürüm bilgisinin altında
];
