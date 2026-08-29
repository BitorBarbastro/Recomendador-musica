const LASTFM_API_KEY = '4617a5d94a387f3287a05aabe72eede4'; // Reemplaza con tu clave gratuita de Last.fm
const fetchConTimeout = async (url, timeoutMs = 4000) => {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    clearTimeout(timer);
    return res;
  } catch (e) {
    clearTimeout(timer);
    throw e;
  }
};

export const MusicAPI = {
  /**
   * @param {string} termino - Término a buscar
   * @param {string|boolean} modo - 'artist' | 'genre' | 'all' (o true/false por compatibilidad)
   * @param {Array} descartadas - Lista de canciones a ignorar
   */

  // Dentro de tu objeto MusicAPI en js/api.js
async buscarCancion(termino, tipo = 'artist', descartadas = []) {
    try {
        let url = `https://itunes.apple.com/search?term=${encodeURIComponent(termino)}&limit=25&media=music`;

        // SI LA BÚSQUEDA ES POR ARTISTA: Forzar que 'termino' coincida con el nombre del artista
        if (tipo === 'artist') {
            url += `&entity=song&attribute=artistTerm`;
        } else if (tipo === 'genre') {
            url += `&entity=song&attribute=genreIndex`;
        } else {
            url += `&entity=song`;
        }

        const res = await fetch(url);
        const data = await res.json();

        if (!data.results || data.results.length === 0) return null;

        // FILTRO DE SEGURIDAD ESTRICTO: 
        // Si la búsqueda era por artista, filtramos los resultados de la API para asegurar 
        // que el nombre del artista devuelto contenga (o coincida con) el término buscado.
        let resultadosValidos = data.results;

        if (tipo === 'artist') {
            const terminoLimpio = termino.trim().toLowerCase();
            resultadosValidos = data.results.filter(item => 
                item.artistName && item.artistName.toLowerCase().includes(terminoLimpio)
            );
        }

        // Filtrar las que ya han sido aceptadas o rechazadas previamente
        const idsDescartados = new Set(descartadas.map(d => d.trackId));
        const filtradas = resultadosValidos.filter(item => !idsDescartados.has(item.trackId) && item.previewUrl);

        if (filtradas.length === 0) return null;

        // Devolver una canción aleatoria del conjunto válido de ese artista
        return filtradas[Math.floor(Math.random() * filtradas.length)];

    } catch (err) {
        console.error("Error en buscarCancion:", err);
        return null;
    }
},

  async buscarSugerencias(query) {
    try {
      const res = await fetchConTimeout(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=15`);
      const data = await res.json();
      return data.results || [];
    } catch (e) {
      console.warn("Error buscando sugerencias", e);
      return [];
    }
  },

  async buscarManual(query, aceptadas = []) {
    try {
      const res = await fetchConTimeout(`https://itunes.apple.com/search?term=${encodeURIComponent(query)}&entity=song&limit=25`);
      const data = await res.json();
      return (data.results || []).filter(item =>
        !aceptadas.some(a => a.trackId === item.trackId) && item.previewUrl
      );
    } catch (e) {
      console.error("Error en búsqueda manual", e);
      return [];
    }
  },
  async obtenerArtistasSimilaresLastFM(nombreArtista) {
    try {
      const url = `https://ws.audioscrobbler.com/2.0/?method=artist.getsimilar&artist=${encodeURIComponent(nombreArtista)}&api_key=${LASTFM_API_KEY}&format=json&limit=15`;
      const res = await fetchConTimeout(url, 4000);
      const data = await res.json();

      if (data && data.similarartists && data.similarartists.artist) {
        // Retornamos un array con los nombres de los artistas similares
        return data.similarartists.artist.map(a => a.name);
      }
    } catch (e) {
      console.warn(`Error obteniendo similares de Last.fm para ${nombreArtista}:`, e);
    }
    return [];
  }
};