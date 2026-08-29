import { StorageService } from './store.js';
import { MusicAPI } from './api.js';

const { createApp, ref, computed, onMounted, nextTick, watch } = Vue;

createApp({
    setup() {
        const generosReserva = [
            "pop", "rock", "indie", "80s pop", "90s pop",
            "synthpop", "dance", "alternative rock", "hard rock", "classic rock",
            "electronic", "house", "disco", "post-punk", "grunge",
            "metal", "punk", "funk",
            "soul", "r&b", "hip-hop", "new wave", "britpop",
            "ska", "indie rock", "techno", "ambient", "folk"
        ];

        const listaGenerosConocidos = [
            "pop", "rock", "indie", "synthpop", "synth-pop", "dance", "hard rock", "alternative rock",
            "classic rock", "pop rock", "folk-rock", "electronic", "house", "disco", "post-punk",
            "post-rock", "grunge", "spanish pop", "latin rock", "metal", "heavy metal", "punk",
            "funk", "soul", "r&b", "hip-hop", "rap", "new wave", "britpop", "ska",
            "indie rock", "indie pop", "techno", "ambient", "folk", "acoustic", "blues",
            "jazz", "reggae", "trap", "flamenco", "country", "emo", "shoegaze"
        ];

        const reiniciarListaAceptadas = () => {
            if (confirm("¿Seguro que quieres borrar toda tu lista de canciones aceptadas?")) {
                aceptadas.value = [];

                if (typeof StorageService !== 'undefined' && StorageService.reiniciarAceptadas) {
                    StorageService.reiniciarAceptadas();
                } else {
                    localStorage.removeItem('aceptadas');
                }
            }
        };

        const reiniciarListaBloqueados = () => {
            if (confirm("¿Quieres eliminar todos los artistas de la lista de bloqueados?")) {
                artistasBloqueados.value = [];

                if (typeof StorageService !== 'undefined' && StorageService.reiniciarBloqueados) {
                    StorageService.reiniciarBloqueados();
                } else {
                    localStorage.removeItem('artistasBloqueados');
                }
            }
        };

        const reiniciarSemillas = () => {
            if (confirm("¿Estás seguro de que quieres borrar todas las semillas?")) {
                semillas.value = [];

                // Si usas localStorage para guardar las semillas, actualízalo o elimínalo aquí:
                if (typeof StorageService !== 'undefined' && StorageService.reiniciarSemillas) {
                    StorageService.reiniciarSemillas();
                } else {
                    localStorage.removeItem('semillas');
                }
            }
        };

        const reiniciarTodoElSistema = () => {
            if (confirm("⚠️ ¿Estás seguro de que quieres reiniciar la aplicación por completo? Se borrarán semillas, lista y bloqueos.")) {
                aceptadas.value = [];
                rechazadas.value = [];
                artistasBloqueados.value = [];
                semillas.value = [];
                StorageService.reiniciarTodo();
                // Cargar primera canción limpia
                SiguienteCancion();
            }
        };
        const mostrandoAjustes = ref(false)
        const esArtistaBloqueado = (nombreArtista) => {
            if (!nombreArtista) return false;
            const limpio = nombreArtista.trim().toLowerCase();
            return artistasBloqueados.value.some(b => b.trim().toLowerCase() === limpio);
        };
        const semillas = ref(StorageService.obtenerSemillas());
        const pesoSemilla = ref(Number(StorageService.obtenerPesoSemilla()) || 50);
        const aceptadas = ref(StorageService.obtenerAceptadas());
        const rechazadas = ref(StorageService.obtenerRechazadas());

        const rachaDescartes = ref(0);
        const contadorPivote = ref(0);
        const generoPivoteActivo = ref('');
        const mensajePivote = ref('');
        let timerMensaje = null;
        let timerDebounce = null;

        const cancionActual = ref(null);
        const terminado = ref(false);
        const mostrandoBuscador = ref(false);
        const mostrandoBloqueados = ref(false);
        const mostrandoSemillas = ref(false);

        const artistasBloqueados = ref(
            JSON.parse(localStorage.getItem('artistasBloqueados') || '[]')
        );

        const inputSemilla = ref('');
        const cargandoSugerencias = ref(false);
        const sugerenciasSemillas = ref({ decadas: [], generos: [], artistas: [], canciones: [] });
        const tieneSugerencias = computed(() => {
            return (
                sugerenciasSemillas.value.decadas.length > 0 ||
                sugerenciasSemillas.value.generos.length > 0 ||
                sugerenciasSemillas.value.artistas.length > 0 ||
                sugerenciasSemillas.value.canciones.length > 0
            );
        });
        const textoBusqueda = ref('');
        const resultadosBusqueda = ref([]);
        const buscando = ref(false);
        const errorCarga = ref(false);
        const audioPlayer = ref(null);

        const nivelVolumen = ref(StorageService.obtenerVolumen());

        const guardarPesoSemilla = () => {
            StorageService.guardarPesoSemilla(pesoSemilla.value);
        };

        const bloquearArtistaActual = () => {
            if (!cancionActual.value || !cancionActual.value.artistName) return;

            const artista = cancionActual.value.artistName;
            if (!artistasBloqueados.value.includes(artista)) {
                artistasBloqueados.value.push(artista);
                localStorage.setItem('artistasBloqueados', JSON.stringify(artistasBloqueados.value));
            }

            SiguienteCancion();
        };

        const desbloquearArtista = (index) => {
            artistasBloqueados.value.splice(index, 1);
            localStorage.setItem('artistasBloqueados', JSON.stringify(artistasBloqueados.value));
        };

        const buscarSugerenciasSemillas = () => {
            if (timerDebounce) clearTimeout(timerDebounce);
            const q = inputSemilla.value.trim().toLowerCase();

            if (!q) {
                sugerenciasSemillas.value = { decadas: [], generos: [], artistas: [], canciones: [] };
                cargandoSugerencias.value = false;
                return;
            }

            cargandoSugerencias.value = true;

            timerDebounce = setTimeout(async () => {
                const resDecadas = [];
                const resGeneros = [];

                const matchDecada = q.match(/(19\d0|20\d0|\d0)/);
                if (matchDecada || q.includes('80') || q.includes('90') || q.includes('70') || q.includes('2000')) {
                    let num = matchDecada ? matchDecada[0] : '80';
                    if (num.length === 2) num = '19' + num;
                    resDecadas.push({ tipo: 'década', valor: `${num}s pop rock` });
                }

                listaGenerosConocidos.forEach(g => {
                    if (g.includes(q) || q.includes(g)) {
                        resGeneros.push({ tipo: 'género', valor: g });
                    }
                });

                const resultadosAPI = await MusicAPI.buscarSugerencias(q);
                const mapArtistas = new Map();
                const resCanciones = [];

                resultadosAPI.forEach(item => {
                    if (!mapArtistas.has(item.artistId) && mapArtistas.size < 4) {
                        mapArtistas.set(item.artistId, { tipo: 'artista', valor: item.artistName, id: item.artistId });
                    }
                    if (resCanciones.length < 4 && item.previewUrl) {
                        resCanciones.push({
                            tipo: 'canción',
                            valor: `${item.artistName} - ${item.trackName}`,
                            trackName: item.trackName,
                            artistName: item.artistName,
                            id: item.trackId,
                            rawItem: item
                        });
                    }
                });

                sugerenciasSemillas.value = {
                    decadas: resDecadas,
                    generos: resGeneros,
                    artistas: Array.from(mapArtistas.values()),
                    canciones: resCanciones
                };
                cargandoSugerencias.value = false;
            }, 300);
        };

        const seleccionarSemilla = (item) => {
            const yaExiste = semillas.value.some(s => s.valor.toLowerCase() === item.valor.toLowerCase());
            if (!yaExiste) {
                semillas.value.push({ tipo: item.tipo, valor: item.valor, rawItem: item.rawItem });
                StorageService.guardarSemillas(semillas.value);
            }
            inputSemilla.value = '';
            sugerenciasSemillas.value = { decadas: [], generos: [], artistas: [], canciones: [] };
        };

        const eliminarSemilla = (index) => {
            semillas.value.splice(index, 1);
            StorageService.guardarSemillas(semillas.value);
        };

        const restaurarSemillas = () => {
            if (confirm("¿Deseas restaurar la lista de semillas por defecto?")) {
                semillas.value = [...StorageService.SEMILLAS_DEFECTO];
                StorageService.guardarSemillas(semillas.value);
            }
        };

        const obtenerBadgeClase = (tipo) => {
            switch (tipo) {
                case 'artista': return 'bg-indigo-950 text-indigo-300 border border-indigo-800/60';
                case 'canción': return 'bg-emerald-950 text-emerald-300 border border-emerald-800/60';
                case 'género': return 'bg-purple-950 text-purple-300 border border-purple-800/60';
                case 'década': return 'bg-amber-950 text-amber-300 border border-amber-800/60';
                default: return 'bg-slate-800 text-slate-300';
            }
        };

        const mostrarAvisoPivote = (texto) => {
            mensajePivote.value = texto;
            if (timerMensaje) clearTimeout(timerMensaje);
            timerMensaje = setTimeout(() => { mensajePivote.value = ''; }, 3500);
        };

        const guardarVolumen = () => {
            if (audioPlayer.value) {
                nivelVolumen.value = audioPlayer.value.volume;
                StorageService.guardarVolumen(nivelVolumen.value);
            }
        };

        const aplicarVolumen = () => {
            if (audioPlayer.value) {
                audioPlayer.value.volume = nivelVolumen.value;
            }
        };

        watch(cancionActual, () => {
            nextTick(() => { aplicarVolumen(); });
        });

        const ejecutarBusquedaManual = async () => {
            if (!textoBusqueda.value.trim()) return;
            buscando.value = true;
            resultadosBusqueda.value = await MusicAPI.buscarManual(textoBusqueda.value, aceptadas.value);
            buscando.value = false;
        };

        const cargarEnReproductor = (item) => {
            rachaDescartes.value = 0;
            const anio = item.releaseDate ? new Date(item.releaseDate).getFullYear() : null;
            cancionActual.value = {
                trackId: item.trackId,
                trackName: item.trackName,
                artistName: item.artistName,
                previewUrl: item.previewUrl,
                artwork: item.artworkUrl100 ? item.artworkUrl100.replace('100x100bb', '400x400bb') : '',
                primaryGenreName: item.primaryGenreName,
                year: (!isNaN(anio)) ? anio : null,
                origen: '🔍 Búsqueda manual'
            };
            mostrandoBuscador.value = false;
            terminado.value = false;
        };

        const SiguienteCancion = async () => {
            cancionActual.value = null;
            errorCarga.value = false;

            let tema = null;
            let etiquetaOrigen = '';

            const descartadas = [
                ...aceptadas.value,
                ...rechazadas.value,
                ...(cancionActual.value ? [cancionActual.value] : [])
            ];

            try {
                // 1. GESTIÓN DEL PIVOTE (Racha de descartes)
                if (rachaDescartes.value >= 12 && contadorPivote.value === 0) {
                    generoPivoteActivo.value = generosReserva[Math.floor(Math.random() * generosReserva.length)];
                    contadorPivote.value = 2;
                    rachaDescartes.value = 0;
                    mostrarAvisoPivote(`Racha de descartes: Explorando 2 canciones de ${generoPivoteActivo.value}`);
                }

                if (contadorPivote.value > 0) {
                    const candidatoPivote = await MusicAPI.buscarCancion(generoPivoteActivo.value, 'genre', descartadas);
                    if (candidatoPivote && !esArtistaBloqueado(candidatoPivote.artistName)) {
                        tema = candidatoPivote;
                        contadorPivote.value--;
                        etiquetaOrigen = `🔀 Pivote: ${generoPivoteActivo.value} (${2 - contadorPivote.value}/2)`;
                    }
                }

                // 2. DETERMINAR FUENTE SEGÚN EL SLIDER (pesoSemilla)
                const hayAceptadas = aceptadas.value.some(a => !esArtistaBloqueado(a.artistName));
                const haySemillas = semillas.value.some(s => !esArtistaBloqueado(s.valor));

                const tiradaAleatoria = Math.random() * 100;
                let priorizarSemillas = tiradaAleatoria >= pesoSemilla.value;

                if (!hayAceptadas && haySemillas) priorizarSemillas = true;
                if (!haySemillas && hayAceptadas) priorizarSemillas = false;

                // --- VÍA 2A: PRIORIDAD SEMILLAS ---
                if (!tema && priorizarSemillas && haySemillas) {
                    const candidato = await obtenerTemaDesdeSemillas(descartadas);
                    if (candidato && !esArtistaBloqueado(candidato.artistName)) {
                        tema = candidato;
                        etiquetaOrigen = tema._etiquetaOrigen;
                    }
                }

                // --- VÍA 2B: PRIORIDAD LISTA (ACEPTADAS) ---
                if (!tema && hayAceptadas) {
                    const candidato = await obtenerTemaDesdeAceptadas(descartadas);
                    if (candidato && !esArtistaBloqueado(candidato.artistName)) {
                        tema = candidato;
                        etiquetaOrigen = tema._etiquetaOrigen;
                    }
                }

                // --- RETRY: Si se priorizó Semillas pero falló la búsqueda, probar Lista ---
                if (!tema && priorizarSemillas && hayAceptadas) {
                    const candidato = await obtenerTemaDesdeAceptadas(descartadas);
                    if (candidato && !esArtistaBloqueado(candidato.artistName)) {
                        tema = candidato;
                        etiquetaOrigen = tema._etiquetaOrigen;
                    }
                }

                // --- RETRY: Si se priorizó Lista pero falló la búsqueda, probar Semillas ---
                if (!tema && !priorizarSemillas && haySemillas) {
                    const candidato = await obtenerTemaDesdeSemillas(descartadas);
                    if (candidato && !esArtistaBloqueado(candidato.artistName)) {
                        tema = candidato;
                        etiquetaOrigen = tema._etiquetaOrigen;
                    }
                }

                // 3. VÍA DE EMERGENCIA / FALLBACK GENERAL (Bucle de reintentos)
                let reintentosFallback = 0;
                while (!tema && reintentosFallback < 5) {
                    reintentosFallback++;
                    const generoFallback = generosReserva[Math.floor(Math.random() * generosReserva.length)];
                    const candidatoFallback = await MusicAPI.buscarCancion(generoFallback, 'all', []);
                    if (candidatoFallback && !esArtistaBloqueado(candidatoFallback.artistName)) {
                        tema = candidatoFallback;
                        etiquetaOrigen = `🌐 Explorando: ${generoFallback}`;
                    }
                }

            } catch (e) {
                console.error("Error crítico en SiguienteCancion:", e);
            }

            // Verificación final estricta antes de asignar la canción
            if (tema && !esArtistaBloqueado(tema.artistName)) {
                const anio = tema.releaseDate ? new Date(tema.releaseDate).getFullYear() : null;

                cancionActual.value = {
                    trackId: tema.trackId,
                    trackName: tema.trackName,
                    artistName: tema.artistName,
                    previewUrl: tema.previewUrl,
                    artwork: tema.artworkUrl100 ? tema.artworkUrl100.replace('100x100bb', '400x400bb') : '',
                    primaryGenreName: tema.primaryGenreName,
                    year: (!isNaN(anio)) ? anio : null,
                    origen: etiquetaOrigen || '🎶 Recomendación'
                };
            } else {
                errorCarga.value = true;
            }
        }

        // Funciones auxiliares para modularizar las dos fuentes principales:

        const obtenerTemaDesdeSemillas = async (descartadas) => {
            const semillasArtistas = semillas.value.filter(s => s.tipo === 'artista' || s.tipo === 'canción');
            let nombresSemillas = [];
            semillasArtistas.forEach(s => {
                if (s.tipo === 'artista') nombresSemillas.push(s.valor);
                else if (s.tipo === 'canción' && s.rawItem) nombresSemillas.push(s.rawItem.artistName);
            });

            if (nombresSemillas.length === 0) return null;

            // Filtrar semillas por si el usuario bloqueó el artista base
            const semillasValidas = nombresSemillas.filter(art => !esArtistaBloqueado(art));
            if (semillasValidas.length === 0) return null;

            const artistaBase = semillasValidas[Math.floor(Math.random() * semillasValidas.length)];
            let similares = [];
            try {
                similares = await MusicAPI.obtenerArtistasSimilaresLastFM(artistaBase);
            } catch (err) {
                console.warn("Last.fm no respondió", err);
            }

            // Filtrar la lista de similares con la función guardiana
            const poolSimilares = [artistaBase, ...similares].filter(art => !esArtistaBloqueado(art));

            if (poolSimilares.length === 0) return null;

            const candidatoArtista = poolSimilares[Math.floor(Math.random() * poolSimilares.length)];
            const tema = await MusicAPI.buscarCancion(candidatoArtista, 'artist', descartadas);

            // Doble verificación: comprobar que el tema devuelto por la API no pertenezca a un bloqueado
            if (tema && !esArtistaBloqueado(tema.artistName)) {
                const esSimilar = candidatoArtista.toLowerCase() !== artistaBase.toLowerCase();
                tema._etiquetaOrigen = esSimilar
                    ? `🌱 Semilla (${artistaBase} ➔ ${candidatoArtista})`
                    : `🎤 Semilla directa: ${artistaBase}`;
                return tema;
            }
            return null;
        };

        const obtenerTemaDesdeAceptadas = async (descartadas) => {
            if (aceptadas.value.length === 0) return null;

            // Filtrar aceptadas por si se bloqueó a un artista después de darle me gusta
            const aceptadasValidas = aceptadas.value.filter(item => !esArtistaBloqueado(item.artistName));
            if (aceptadasValidas.length === 0) return null;

            const itemAceptado = aceptadasValidas[Math.floor(Math.random() * aceptadasValidas.length)];
            let similares = [];
            try {
                similares = await MusicAPI.obtenerArtistasSimilaresLastFM(itemAceptado.artistName);
            } catch (err) {
                console.warn("Last.fm no respondió", err);
            }

            const poolArtistas = [itemAceptado.artistName, ...similares].filter(art => !esArtistaBloqueado(art));

            if (poolArtistas.length === 0) return null;

            const artistaElegido = poolArtistas[Math.floor(Math.random() * poolArtistas.length)];
            const tema = await MusicAPI.buscarCancion(artistaElegido, 'artist', descartadas);

            // Doble verificación sobre el resultado final de iTunes
            if (tema && !esArtistaBloqueado(tema.artistName)) {
                const esMismoArtista = artistaElegido.toLowerCase() === itemAceptado.artistName.toLowerCase();
                tema._etiquetaOrigen = esMismoArtista
                    ? `⭐ Basado en tu lista: ${itemAceptado.artistName}`
                    : `✨ Relacionado con tu lista (${itemAceptado.artistName} ➔ ${artistaElegido})`;
                return tema;
            }
            return null;
        };

        const responder = (acepta) => {
            if (!cancionActual.value) return;

            if (acepta) {
                rachaDescartes.value = 0;
                aceptadas.value.push(cancionActual.value);
                StorageService.guardarAceptadas(aceptadas.value);
            } else {
                rachaDescartes.value++;
                rechazadas.value.push(cancionActual.value);
                StorageService.guardarRechazadas(rechazadas.value);
            }

            SiguienteCancion();
        };

        const eliminarDeAceptadas = (trackId) => {
            aceptadas.value = aceptadas.value.filter(item => item.trackId !== trackId);
            StorageService.guardarAceptadas(aceptadas.value);
        };

        const obtenerTextoLista = () => {
            return aceptadas.value.map(c => `${c.artistName} - ${c.trackName}`).join('\n');
        };

        const copiarLista = () => {
            const texto = obtenerTextoLista();
            if (!texto) return;
            navigator.clipboard.writeText(texto);
            alert("¡Lista copiada al portapapeles!");
        };

        const descargarArchivoTxt = () => {
            const texto = obtenerTextoLista();
            if (!texto) return;
            const blob = new Blob([texto], { type: 'text/plain;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const enlace = document.createElement('a');
            enlace.href = url;
            enlace.download = 'lista_canciones.txt';
            document.body.appendChild(enlace);
            enlace.click();
            document.body.removeChild(enlace);
            URL.revokeObjectURL(url);
        };

        const reiniciar = () => {
            if (confirm("⚠️ ¿Seguro que quieres borrar la lista guardada y empezar de cero?")) {
                // Si tu StorageService tiene limpiarHistorial o reiniciarAceptadas
                if (typeof StorageService !== 'undefined') {
                    if (StorageService.limpiarHistorial) StorageService.limpiarHistorial();
                    if (StorageService.reiniciarAceptadas) StorageService.reiniciarAceptadas();
                } else {
                    localStorage.removeItem('aceptadas');
                    localStorage.removeItem('rechazadas');
                }

                aceptadas.value = [];
                rechazadas.value = [];
                rachaDescartes.value = 0;
                terminado.value = false;

                // Carga la siguiente canción para reiniciar la sesión
                if (typeof SiguienteCancion === 'function') {
                    SiguienteCancion();
                }
            }
        };
        const reiniciarTodo = () => {
            if (confirm("⚠️ ¿Estás seguro de reiniciar POR COMPLETO la app?\n\nSe borrarán las canciones guardadas, el historial de descartes, los artistas bloqueados y las semillas configuradas.")) {

                // 1. Limpieza de LocalStorage / StorageService
                if (typeof StorageService !== 'undefined') {
                    if (StorageService.limpiarTodo) {
                        StorageService.limpiarTodo();
                    } else {
                        if (StorageService.limpiarHistorial) StorageService.limpiarHistorial();
                        if (StorageService.reiniciarAceptadas) StorageService.reiniciarAceptadas();
                        if (StorageService.reiniciarBloqueados) StorageService.reiniciarBloqueados();
                    }
                } else {
                    localStorage.removeItem('aceptadas');
                    localStorage.removeItem('rechazadas');
                    localStorage.removeItem('artistasBloqueados');
                    localStorage.removeItem('semillas'); // Ajusta el nombre según como guardes las semillas
                }

                // 2. Limpieza de variables reactivas
                aceptadas.value = [];
                rechazadas.value = [];
                artistasBloqueados.value = [];

                // Si manejas las semillas en un ref o array reactivo (ajusta el nombre si en tu código se llama distinto):
                if (typeof semillas !== 'undefined' && semillas.value) {
                    semillas.value = [];
                }

                rachaDescartes.value = 0;
                terminado.value = false;

                // 3. Iniciar de nuevo el flujo
                if (typeof SiguienteCancion === 'function') {
                    SiguienteCancion();
                }
            }
        };
        const vaciarListaAceptadas = () => {
            if (confirm("¿Quieres borrar solo la lista de canciones guardadas? Las canciones descartadas y tu sesión actual se mantendrán.")) {
                aceptadas.value = [];
                if (typeof StorageService !== 'undefined' && StorageService.reiniciarAceptadas) {
                    StorageService.reiniciarAceptadas();
                } else {
                    localStorage.removeItem('aceptadas');
                }
            }
        };
        onMounted(() => {
            SiguienteCancion();
        });

        return {
            cancionActual,
            terminado,
            mostrandoSemillas,
            mostrandoBuscador,
            mostrandoBloqueados,
            errorCarga,
            mensajePivote,
            audioPlayer,
            pesoSemilla,
            guardarPesoSemilla,
            SiguienteCancion,
            responder,
            guardarVolumen,
            aplicarVolumen,
            semillas,
            tieneSugerencias,
            inputSemilla,
            cargandoSugerencias,
            sugerenciasSemillas,
            buscarSugerenciasSemillas,
            seleccionarSemilla,
            eliminarSemilla,
            restaurarSemillas,
            obtenerBadgeClase,
            artistasBloqueados,
            bloquearArtistaActual,
            desbloquearArtista,
            textoBusqueda,
            resultadosBusqueda,
            buscando,
            ejecutarBusquedaManual,
            cargarEnReproductor,
            aceptadas,
            eliminarDeAceptadas,
            copiarLista,
            descargarArchivoTxt,
            reiniciar,
            reiniciarSemillas,
            reiniciarListaBloqueados,
            reiniciarListaAceptadas,
            vaciarListaAceptadas,
            reiniciarTodo,
            mostrandoAjustes
        };
    }
}).mount('#app');