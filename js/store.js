const SEMILLAS_DEFECTO = [
  { tipo: 'artista', valor: 'Lady Gaga' },
  { tipo: 'artista', valor: 'Pereza' },
  { tipo: 'artista', valor: 'Celtas Cortos' },
  { tipo: 'artista', valor: 'Belinda Carlisle' },
  { tipo: 'artista', valor: 'Mägo de Oz' },
  { tipo: 'artista', valor: 'Bruce Springsteen' },
  { tipo: 'artista', valor: 'Coldplay' },
  { tipo: 'artista', valor: 'David Bowie' }
];

export const StorageService = {

  reiniciarAceptadas() { localStorage.removeItem('aceptadas'); },
  reiniciarBloqueados() { localStorage.removeItem('artistasBloqueados'); },
  reiniciarSemillas() { localStorage.removeItem('semillas'); },
  reiniciarTodo() { localStorage.clear(); },
  
  obtenerSemillas: () => JSON.parse(localStorage.getItem('semillas_guardadas_v2')) || [...SEMILLAS_DEFECTO],
  guardarSemillas: (semillas) => localStorage.setItem('semillas_guardadas_v2', JSON.stringify(semillas)),

  obtenerAceptadas: () => JSON.parse(localStorage.getItem('canciones_aceptadas') || '[]'),
  guardarAceptadas: (lista) => localStorage.setItem('canciones_aceptadas', JSON.stringify(lista)),

  obtenerRechazadas: () => JSON.parse(localStorage.getItem('canciones_rechazadas') || '[]'),
  guardarRechazadas: (lista) => localStorage.setItem('canciones_rechazadas', JSON.stringify(lista)),

  obtenerPesoSemilla() { const val = localStorage.getItem('pesoSemilla'); return val !== null ? Number(val) : 50; },
  guardarPesoSemilla(peso) { localStorage.setItem('pesoSemilla', String(peso)); },

  obtenerVolumen: () => parseFloat(localStorage.getItem('volumen_reproductor') ?? '0.5'),
  guardarVolumen: (vol) => localStorage.setItem('volumen_reproductor', vol.toString()),

  limpiarHistorial: () => {
    localStorage.removeItem('canciones_aceptadas');
    localStorage.removeItem('canciones_rechazadas');
  },

  SEMILLAS_DEFECTO
};