// Modül kayıt defteri. status: 'active' (çalışır) | 'planned' (yol haritasında; arayüz bunu açıkça "geliştirmede" olarak gösterir).
export const MODULES = [
  { id: 'home', route: '', icon: 'home', status: 'active', group: 'main' },
  { id: 'experiment', href: 'deney/', icon: 'experiment', status: 'active', group: 'main' },
  { id: 'research', route: 'research', icon: 'research', status: 'planned', group: 'main' },
  { id: 'dynamics', route: 'dynamics', icon: 'dynamics', status: 'active', group: 'lab', dark: true },
  { id: 'threshold', route: 'threshold', icon: 'threshold', status: 'planned', group: 'lab' },
  { id: 'behavior', route: 'behavior', icon: 'behavior', status: 'planned', group: 'lab' },
  { id: 'integrity', route: 'integrity', icon: 'integrity', status: 'planned', group: 'lab' },
  { id: 'repro', route: 'repro', icon: 'repro', status: 'planned', group: 'lab' },
  { id: 'school', route: 'school', icon: 'school', status: 'planned', group: 'edu' },
  { id: 'showcase', route: 'showcase', icon: 'showcase', status: 'planned', group: 'edu' },
];
