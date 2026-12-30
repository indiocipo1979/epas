// ─── AdminPanel.jsx ───
// Panel de administración organizado con un panel propio por cada módulo temático (Módulos 1, 2 y 3)
// + pestaña de Estadísticas. En cada módulo el administrador puede subir preguntas desde Word (.docx)
// o armarlas/editarlas manualmente dentro del panel de ese módulo.

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import * as XLSX from 'xlsx';
import {
  getPreguntas,
  addPregunta,
  updatePregunta,
  deletePregunta,
  reorderPregunta,
  importarPreguntasEnModulo,
  clearPreguntasModulo,
  restaurarPreguntasModulo,
  getEstadisticas,
  deleteParticipacion,
  getModulosGuardados,
  saveModulosGuardados,
  getModuloGuardado,
  normalizarPregunta,
  getEstadoSincronizacion,
  sincronizarModulosPendientes,
  guardarMetaModuloEnNube,
  exportarRespaldoCompleto,
  importarRespaldoCompleto,
} from '../utils/questionStorage';
import {
  PREGUNTAS as PREGUNTAS_DEFAULT,
  MODULO_DEFAULT,
  PREGUNTAS_POR_PARTIDA,
  getModulosConfigurados,
} from '../data/questions';
import ImportModal from './ImportModal';

const EMOJIS = [
  '🌊', '🚰', '🏔️', '🌵', '💧', '🏢', '🏛️', '🌱', '🔧', '🚿',
  '🤝', '🌍', '🧪', '🔬', '🏠', '☀️', '⚙️', '♻️', '🍳', '🧻', '🎨', '💊',
];

const crearPreguntaVacia = (moduloId) => ({
  modulo: moduloId,
  emoji: '💧',
  tema: 'Curiosidades',
  pregunta: '',
  opciones: [
    { texto: '', esCorrecta: true },
    { texto: '', esCorrecta: false },
    { texto: '', esCorrecta: false },
    { texto: '', esCorrecta: false },
  ],
  datoExtra: '',
});

export default function AdminPanel({ onVolver }) {
  const [modulos, setModulos] = useState(() => getModulosConfigurados());
  // Pestaña activa: id del módulo ('consumo_conciencia' | 'institucional_epas' | 'modulo_3') o 'stats'
  const [activeTab, setActiveTab] = useState(() => getModuloGuardado());
  const [modulosActivosJuego, setModulosActivosJuego] = useState(() =>
    getModulosGuardados()
  );

  const [preguntas, setPreguntas] = useState([]);
  const [stats, setStats] = useState({
    total: 0,
    conEmail: 0,
    promedio: 0,
    ranking: [],
    recientes: [],
    todas: [],
  });
  const [, setLoading] = useState(true);

  // Estado del constructor/editor manual de preguntas del módulo actual
  const [editando, setEditando] = useState(null); // null | 'nueva' | pregunta.id
  const [form, setForm] = useState(() => crearPreguntaVacia(MODULO_DEFAULT));

  // Estado para editar título/descripción/habilitación de un módulo (especialmente útil para Módulo 3)
  const [editandoMetaModulo, setEditandoMetaModulo] = useState(false);
  const [metaForm, setMetaForm] = useState({
    titulo: '',
    publico: '',
    descripcion: '',
    icono: '🌱',
    habilitado: true,
  });

  // Modales de confirmación e importación
  const [confirmDelete, setConfirmDelete] = useState(null);
  const [confirmClearModulo, setConfirmClearModulo] = useState(false);
  const [confirmRestoreModulo, setConfirmRestoreModulo] = useState(false);
  const [confirmDeleteParticipacion, setConfirmDeleteParticipacion] =
    useState(null);
  const [showImport, setShowImport] = useState(false);
  const [toast, setToast] = useState(null);
  const [syncInfo, setSyncInfo] = useState(() => getEstadoSincronizacion());
  const [sincronizandoNube, setSincronizandoNube] = useState(false);
  const [busquedaStats, setBusquedaStats] = useState('');
  const [filtroModuloStats, setFiltroModuloStats] = useState('todos');
  const backupInputRef = useRef(null);

  const refrescarEstadoSync = useCallback(() => {
    setSyncInfo(getEstadoSincronizacion());
  }, []);

  const fetchData = useCallback(async () => {
    try {
      const [pData, sData] = await Promise.all([
        getPreguntas(),
        getEstadisticas(),
      ]);
      const normalizadas = (pData || []).map((p, i) =>
        normalizarPregunta(p, i)
      );
      setPreguntas(normalizadas);
      setModulos(getModulosConfigurados());
      setModulosActivosJuego(getModulosGuardados(normalizadas));
      setStats(sData);
      setSyncInfo(getEstadoSincronizacion());
    } catch (error) {
      console.error(error);
      setPreguntas(PREGUNTAS_DEFAULT.map((p, i) => normalizarPregunta(p, i)));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelado = false;
    (async () => {
      try {
        const [pData, sData] = await Promise.all([
          getPreguntas(),
          getEstadisticas(),
        ]);
        if (cancelado) return;
        const normalizadas = (pData || []).map((p, i) =>
          normalizarPregunta(p, i)
        );
        setPreguntas(normalizadas);
        setModulos(getModulosConfigurados());
        setModulosActivosJuego(getModulosGuardados(normalizadas));
        setStats(sData);
        setSyncInfo(getEstadoSincronizacion());
      } catch (error) {
        console.error(error);
        if (!cancelado) {
          setPreguntas(
            PREGUNTAS_DEFAULT.map((p, i) => normalizarPregunta(p, i))
          );
        }
      } finally {
        if (!cancelado) setLoading(false);
      }
    })();
    return () => {
      cancelado = true;
    };
  }, []);

  const showToast = (msg, tipo = 'success') => {
    setToast({ msg, tipo });
    setTimeout(() => setToast(null), 3600);
  };

  const moduloEnVista = useMemo(
    () => modulos.find((m) => m.id === activeTab) || null,
    [modulos, activeTab]
  );

  const preguntasDelModulo = useMemo(() => {
    if (!moduloEnVista) return [];
    return preguntas.filter((p) => p.modulo === moduloEnVista.id);
  }, [preguntas, moduloEnVista]);

  const tieneBancoBaseSugerido = useMemo(() => {
    if (!moduloEnVista) return false;
    return PREGUNTAS_DEFAULT.some((p) => p.modulo === moduloEnVista.id);
  }, [moduloEnVista]);

  // Al cambiar de pestaña de módulo, cerramos paneles laterales abiertos de otro módulo
  const cambiarTab = (tabId) => {
    setActiveTab(tabId);
    setEditando(null);
    setEditandoMetaModulo(false);
  };

  const handleToggleModuloJuego = (modId) => {
    const mod = modulos.find((m) => m.id === modId);
    if (!mod?.habilitado) {
      showToast(
        'Activá primero este módulo para incluirlo en la Trivia',
        'error'
      );
      return;
    }
    const yaIncluido = modulosActivosJuego.includes(modId);
    let nuevaLista;
    if (yaIncluido) {
      if (modulosActivosJuego.length <= 1) {
        return showToast(
          'Debe quedar al menos 1 módulo seleccionado para jugar',
          'error'
        );
      }
      nuevaLista = modulosActivosJuego.filter((id) => id !== modId);
    } else {
      nuevaLista = [...modulosActivosJuego, modId];
    }
    const guardados = saveModulosGuardados(nuevaLista);
    setModulosActivosJuego(guardados);
    showToast(
      yaIncluido
        ? `➖ "${mod.titulo}" quitado de la selección activa`
        : `✅ "${mod.titulo}" incluido para jugar`
    );
  };

  // ── Edición de datos del módulo (nombre, público, descripción, habilitado) ──
  const abrirEdicionMetaModulo = () => {
    if (!moduloEnVista) return;
    setMetaForm({
      titulo: moduloEnVista.titulo,
      publico: moduloEnVista.publico,
      descripcion: moduloEnVista.descripcion,
      icono: moduloEnVista.icono,
      habilitado: moduloEnVista.habilitado,
    });
    setEditandoMetaModulo(true);
  };

  const guardarMetaModulo = async () => {
    if (!moduloEnVista) return;
    if (!metaForm.titulo.trim()) {
      return showToast('El módulo necesita un título', 'error');
    }
    const otrosHabilitados = modulos.some(
      (m) => m.id !== moduloEnVista.id && m.habilitado
    );
    if (!metaForm.habilitado && !otrosHabilitados) {
      return showToast('Debe quedar al menos un módulo habilitado', 'error');
    }

    const actualizados = await guardarMetaModuloEnNube(moduloEnVista.id, {
      titulo: metaForm.titulo.trim(),
      publico: metaForm.publico.trim(),
      descripcion: metaForm.descripcion.trim(),
      icono: metaForm.icono || '💧',
      habilitado: Boolean(metaForm.habilitado),
    });
    setModulos(actualizados);

    if (!metaForm.habilitado && modulosActivosJuego.includes(moduloEnVista.id)) {
      const restantes = modulosActivosJuego.filter(
        (id) => id !== moduloEnVista.id
      );
      const nuevosActivos = saveModulosGuardados(
        restantes.length > 0
          ? restantes
          : [actualizados.find((m) => m.habilitado)?.id || MODULO_DEFAULT]
      );
      setModulosActivosJuego(nuevosActivos);
    }

    setEditandoMetaModulo(false);
    refrescarEstadoSync();
    showToast('✅ Configuración del módulo guardada');
  };

  const toggleHabilitadoRapido = async () => {
    if (!moduloEnVista) return;
    const nuevoEstado = !moduloEnVista.habilitado;
    const otrosHabilitados = modulos.some(
      (m) => m.id !== moduloEnVista.id && m.habilitado
    );
    if (!nuevoEstado && !otrosHabilitados) {
      return showToast('Debe quedar al menos un módulo habilitado', 'error');
    }
    const actualizados = await guardarMetaModuloEnNube(moduloEnVista.id, {
      habilitado: nuevoEstado,
    });
    setModulos(actualizados);
    if (!nuevoEstado && modulosActivosJuego.includes(moduloEnVista.id)) {
      const restantes = modulosActivosJuego.filter(
        (id) => id !== moduloEnVista.id
      );
      const fallback = saveModulosGuardados(
        restantes.length > 0
          ? restantes
          : [actualizados.find((m) => m.habilitado)?.id || MODULO_DEFAULT]
      );
      setModulosActivosJuego(fallback);
    }
    refrescarEstadoSync();
    showToast(
      nuevoEstado
        ? `✅ ${moduloEnVista.titulo} habilitado en la Trivia`
        : `⏸️ ${moduloEnVista.titulo} ocultado del selector público`
    );
  };

  // ── Armado y edición manual de preguntas en el módulo actual ──
  const handleNuevaPreguntaEnModulo = () => {
    if (!moduloEnVista) return;
    setForm(crearPreguntaVacia(moduloEnVista.id));
    setEditando('nueva');
  };

  const handleEditarPregunta = (p) => {
    const norm = normalizarPregunta(p);
    setForm({
      ...norm,
      opciones: norm.opciones.map((o) => ({ ...o })),
    });
    setEditando(p.id);
  };

  const handleGuardarPregunta = async () => {
    if (!form.pregunta.trim()) {
      return showToast('Escribí el enunciado de la pregunta', 'error');
    }
    const opcionesConTexto = form.opciones.filter((o) => o.texto.trim() !== '');
    if (opcionesConTexto.length < 2) {
      return showToast('Completá al menos 2 opciones de respuesta', 'error');
    }
    if (!opcionesConTexto.some((o) => o.esCorrecta)) {
      opcionesConTexto[0] = { ...opcionesConTexto[0], esCorrecta: true };
    }
    setLoading(true);
    try {
      const payload = {
        ...form,
        opciones: opcionesConTexto,
        modulo: moduloEnVista ? moduloEnVista.id : form.modulo,
      };
      const nuevas =
        editando === 'nueva'
          ? await addPregunta(payload)
          : await updatePregunta(editando, payload);
      setPreguntas(nuevas.map((p, i) => normalizarPregunta(p, i)));
      setModulos(getModulosConfigurados());
      setEditando(null);
      const estado = getEstadoSincronizacion();
      setSyncInfo(estado);
      showToast(
        estado.conectadoNube && !estado.sincronizado
          ? '⚠️ Pregunta guardada en este dispositivo (pendiente de sincronizar con Supabase)'
          : editando === 'nueva'
            ? '✅ Pregunta guardada permanentemente en el módulo'
            : '✅ Pregunta actualizada permanentemente'
      );
    } catch {
      showToast('❌ Error al guardar la pregunta', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleReordenar = async (id, direccion) => {
    if (!moduloEnVista) return;
    const nuevas = await reorderPregunta(id, direccion, moduloEnVista.id);
    setPreguntas(nuevas.map((p, i) => normalizarPregunta(p, i)));
  };

  const handleEliminar = async (id) => {
    setLoading(true);
    const nuevas = await deletePregunta(id);
    setPreguntas(nuevas.map((p, i) => normalizarPregunta(p, i)));
    setConfirmDelete(null);
    setLoading(false);
    refrescarEstadoSync();
    showToast('🗑️ Pregunta eliminada del módulo');
  };

  const handleImportarWordEnModulo = async (
    moduloDestinoId,
    lotePreguntas,
    modoCarga,
    metaParaGuardar = null
  ) => {
    setShowImport(false);
    setLoading(true);
    try {
      const nuevas = await importarPreguntasEnModulo(
        moduloDestinoId,
        lotePreguntas,
        modoCarga,
        metaParaGuardar
      );
      const modulosActualizados = getModulosConfigurados();
      setModulos(modulosActualizados);
      const normalizadas = nuevas.map((p, i) => normalizarPregunta(p, i));
      setPreguntas(normalizadas);
      setModulosActivosJuego(getModulosGuardados(normalizadas));
      setActiveTab(moduloDestinoId);
      const estado = getEstadoSincronizacion();
      setSyncInfo(estado);

      if (estado.conectadoNube && estado.sincronizado) {
        showToast(
          `☁️ ¡${lotePreguntas.length} preguntas guardadas permanentemente en la nube (Supabase)!`
        );
      } else if (!estado.conectadoNube) {
        showToast(
          `💻 ${lotePreguntas.length} preguntas guardadas en este navegador (subilas en epas-beta.vercel.app/#admin para compartir en la nube)`
        );
      } else {
        showToast(
          `⚠️ ${lotePreguntas.length} preguntas guardadas en este dispositivo (pendiente nube: ${estado.ultimoError || 'reintentar'})`,
          'error'
        );
      }
    } catch {
      showToast('❌ Error al importar el archivo Word', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleVaciarModuloActual = async () => {
    if (!moduloEnVista) return;
    setLoading(true);
    const nuevas = await clearPreguntasModulo(moduloEnVista.id);
    setPreguntas(nuevas.map((p, i) => normalizarPregunta(p, i)));
    setConfirmClearModulo(false);
    setLoading(false);
    refrescarEstadoSync();
    showToast(`🗑️ Se vaciaron las preguntas de ${moduloEnVista.titulo}`);
  };

  const handleRestaurarModuloActual = async () => {
    if (!moduloEnVista) return;
    setLoading(true);
    const nuevas = await restaurarPreguntasModulo(moduloEnVista.id);
    setModulos(getModulosConfigurados());
    setPreguntas(nuevas.map((p, i) => normalizarPregunta(p, i)));
    setConfirmRestoreModulo(false);
    setLoading(false);
    refrescarEstadoSync();
    showToast(`🔄 Banco sugerido cargado en ${moduloEnVista.titulo}`);
  };

  const handleForzarSincronizacionNube = async () => {
    setSincronizandoNube(true);
    try {
      const res = await sincronizarModulosPendientes();
      await fetchData();
      if (res.ok) {
        showToast('☁️ ¡Todos los módulos quedaron sincronizados con Supabase!');
      } else {
        const err = res?.error || getEstadoSincronizacion().ultimoError;
        showToast(
          `⚠️ No se pudo sincronizar${err ? `: ${err}` : ''}`,
          'error'
        );
      }
    } finally {
      setSincronizandoNube(false);
    }
  };

  const handleExportarRespaldoJSON = async () => {
    try {
      const data = await exportarRespaldoCompleto();
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json;charset=utf-8;',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      const hoy = new Date().toISOString().slice(0, 10);
      link.href = url;
      link.download = `Respaldo_Modulos_Trivia_EPAS_${hoy}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);
      showToast('💾 Respaldo completo descargado (.json)');
    } catch {
      showToast('❌ No se pudo generar el archivo de respaldo', 'error');
    }
  };

  const handleImportarRespaldoJSON = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;
    setLoading(true);
    try {
      const texto = await archivo.text();
      const json = JSON.parse(texto);
      const nuevas = await importarRespaldoCompleto(json);
      const normalizadas = nuevas.map((p, i) => normalizarPregunta(p, i));
      setModulos(getModulosConfigurados());
      setPreguntas(normalizadas);
      setModulosActivosJuego(getModulosGuardados(normalizadas));
      const estado = getEstadoSincronizacion();
      setSyncInfo(estado);
      showToast(
        `✅ Respaldo restaurado (${normalizadas.length} preguntas en total)`
      );
    } catch {
      showToast('❌ Archivo de respaldo JSON inválido', 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleEliminarParticipacion = async (id) => {
    setLoading(true);
    try {
      const ok = await deleteParticipacion(id);
      if (ok) {
        showToast('🗑️ Participación eliminada');
        await fetchData();
      } else {
        showToast('❌ Error al eliminar participación', 'error');
      }
    } catch {
      showToast('❌ Error al eliminar participación', 'error');
    } finally {
      setConfirmDeleteParticipacion(null);
      setLoading(false);
    }
  };

  const formatearTiempo = (t) => {
    const num = Number(t);
    if (!Number.isFinite(num) || num <= 0) return 'S/D';
    return Number.isInteger(num) ? `${num}s` : `${num.toFixed(1)}s`;
  };

  const getRolPorPuntaje = useCallback((puntaje, total = 10) => {
    const p = Number(puntaje ?? 0);
    const t = Number(total || 10);
    const eq10 = t === 10 ? p : (p / t) * 10;
    if (eq10 >= 9) {
      return {
        nombre: 'Especialistas en Acción',
        badge: 'bg-amber-400/20 text-amber-300 border-amber-400/40',
      };
    }
    if (eq10 >= 5) {
      return {
        nombre: 'Referentes del Ambiente',
        badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-400/40',
      };
    }
    return {
      nombre: 'Equipo en Entrenamiento',
      badge: 'bg-slate-500/25 text-slate-200 border-white/20',
    };
  }, []);

  const clasificarModuloParticipacion = useCallback((moduloStr) => {
    const txt = String(moduloStr || '').toLowerCase();
    const esM1 = txt.includes('m1') || txt.includes('módulo 1') || txt.includes('consumo');
    const esM2 = txt.includes('m2') || txt.includes('módulo 2') || txt.includes('institucional');
    const esM3 = txt.includes('m3') || txt.includes('módulo 3');
    if (esM1 && !esM2 && !esM3) return 'consumo_conciencia';
    if (esM2 && !esM1 && !esM3) return 'institucional_epas';
    if (esM3 && !esM1 && !esM2) return 'modulo_3';
    if (esM1 || esM2 || esM3) return 'combinado';
    return 'otro';
  }, []);

  const kpisStats = useMemo(() => {
    const lista =
      stats.todas?.length > 0
        ? stats.todas
        : stats.recientes || [];
    const totalPartidas = lista.length;
    let aciertosTotales = 0;
    let preguntasRespondidas = 0;
    let cantM1 = 0;
    let cantM2 = 0;
    let cantM3 = 0;
    let cantCombinados = 0;
    let cantEspecialistas = 0;
    let cantReferentes = 0;
    let cantEntrenamiento = 0;
    let correosUnicosSet = new Set();
    let totalConCorreo = 0;

    for (const r of lista) {
      const puntaje = Number(r.puntaje ?? 0);
      const tot = Number(r.total || 10);
      aciertosTotales += puntaje;
      preguntasRespondidas += tot;

      const rolNombre = getRolPorPuntaje(puntaje, tot).nombre;
      if (rolNombre === 'Especialistas en Acción') cantEspecialistas += 1;
      else if (rolNombre === 'Referentes del Ambiente') cantReferentes += 1;
      else cantEntrenamiento += 1;

      const catMod = clasificarModuloParticipacion(r.modulo_jugado);
      if (catMod === 'consumo_conciencia') cantM1 += 1;
      else if (catMod === 'institucional_epas') cantM2 += 1;
      else if (catMod === 'modulo_3') cantM3 += 1;
      else if (catMod === 'combinado') cantCombinados += 1;

      const mail = String(r.email || '').trim().toLowerCase();
      if (mail) {
        totalConCorreo += 1;
        correosUnicosSet.add(mail);
      }
    }

    const efectividadPct =
      preguntasRespondidas > 0
        ? Math.round((aciertosTotales / preguntasRespondidas) * 1000) / 10
        : 0;
    const promedioSobre10 =
      preguntasRespondidas > 0
        ? Math.round((aciertosTotales / preguntasRespondidas) * 100) / 10
        : 0;
    const tasaEspecialistasPct =
      totalPartidas > 0
        ? Math.round((cantEspecialistas / totalPartidas) * 100)
        : 0;

    let rolPredominante = 'Sin datos';
    if (totalPartidas > 0) {
      const pares = [
        { nombre: 'Especialistas en Acción', cant: cantEspecialistas },
        { nombre: 'Referentes del Ambiente', cant: cantReferentes },
        { nombre: 'Equipo en Entrenamiento', cant: cantEntrenamiento },
      ].sort((a, b) => b.cant - a.cant);
      rolPredominante = pares[0].nombre;
    }

    return {
      totalPartidas,
      aciertosTotales,
      preguntasRespondidas,
      efectividadPct,
      promedioSobre10,
      cantM1,
      cantM2,
      cantM3,
      cantCombinados,
      cantEspecialistas,
      cantReferentes,
      cantEntrenamiento,
      tasaEspecialistasPct,
      rolPredominante,
      totalConCorreo,
      correosUnicos: correosUnicosSet.size,
    };
  }, [stats, getRolPorPuntaje, clasificarModuloParticipacion]);

  const participacionesFiltradas = useMemo(() => {
    const base =
      stats.todas?.length > 0
        ? stats.todas
        : stats.recientes || [];
    const q = busquedaStats.trim().toLowerCase();

    return base.filter((r) => {
      if (filtroModuloStats !== 'todos') {
        const cat = clasificarModuloParticipacion(r.modulo_jugado);
        if (cat !== filtroModuloStats) return false;
      }
      if (!q) return true;
      const nombreStr = String(r.nombre || '').toLowerCase();
      const emailStr = String(r.email || '').toLowerCase();
      const modStr = String(r.modulo_jugado || '').toLowerCase();
      return (
        nombreStr.includes(q) || emailStr.includes(q) || modStr.includes(q)
      );
    });
  }, [stats, busquedaStats, filtroModuloStats, clasificarModuloParticipacion]);

  const exportarEstadisticasExcel = () => {
    const filas = stats.rankingCompleto?.length
      ? stats.rankingCompleto
      : stats.todas?.length
        ? stats.todas
        : stats.recientes || [];
    if (filas.length === 0) {
      return showToast('No hay participaciones para exportar aún', 'error');
    }

    const ahoraStr = new Date().toLocaleString('es-AR');

    // Hoja 1: Resumen con los 3 Indicadores de Gestión (KPIs)
    const resumenRows = [
      {
        Indicador: 'Fecha de exportación',
        Valor: ahoraStr,
        Detalle: 'Trivia Educativa Misión Gota - EPAS Neuquén',
      },
      {
        Indicador: '1. Total de participantes / partidas jugadas',
        Valor: kpisStats.totalPartidas,
        Detalle: `Consumo y Conciencia: ${kpisStats.cantM1} | Institucional EPAS: ${kpisStats.cantM2} | Módulo 3: ${kpisStats.cantM3} | Combinados: ${kpisStats.cantCombinados}`,
      },
      {
        Indicador: '2. Porcentaje de respuestas correctas (Efectividad)',
        Valor: `${kpisStats.efectividadPct}%`,
        Detalle: `${kpisStats.aciertosTotales} aciertos sobre ${kpisStats.preguntasRespondidas} preguntas respondidas (Promedio: ${kpisStats.promedioSobre10} / 10)`,
      },
      {
        Indicador: '3. Tasa de "Especialistas en Acción" (9-10 aciertos)',
        Valor: `${kpisStats.tasaEspecialistasPct}% (${kpisStats.cantEspecialistas} de ${kpisStats.totalPartidas})`,
        Detalle: `Rol predominante: ${kpisStats.rolPredominante} | Referentes del Ambiente: ${kpisStats.cantReferentes} | Equipo en Entrenamiento: ${kpisStats.cantEntrenamiento}`,
      },
      {
        Indicador: 'Correos electrónicos recopilados',
        Valor: kpisStats.totalConCorreo,
        Detalle: `${kpisStats.correosUnicos} direcciones únicas registradas`,
      },
    ];

    // Hoja 2: Participantes y Correos
    const participantesRows = filas.map((r, idx) => {
      const puntaje = Number(r.puntaje ?? 0);
      const tot = Number(r.total || 10);
      const pct = tot > 0 ? Math.round((puntaje / tot) * 100) : 0;
      const rol = getRolPorPuntaje(puntaje, tot).nombre;
      const fechaStr = r.fecha
        ? new Date(r.fecha).toLocaleString('es-AR')
        : 'Sin fecha';
      const tVal =
        Number.isFinite(Number(r.tiempo_total)) && Number(r.tiempo_total) > 0
          ? Number(r.tiempo_total)
          : '';
      return {
        'Puesto Ranking': idx + 1,
        Nombre: r.nombre || 'Anónimo',
        Correo: r.email ? r.email : 'Sin correo',
        Módulo: r.modulo_jugado || 'General',
        Puntaje: `${puntaje} / ${tot}`,
        'Porcentaje (%)': `${pct}%`,
        Rol: rol,
        'Tiempo (seg)': tVal,
        Fecha: fechaStr,
      };
    });

    const wb = XLSX.utils.book_new();
    const wsResumen = XLSX.utils.json_to_sheet(resumenRows);
    wsResumen['!cols'] = [{ wch: 46 }, { wch: 24 }, { wch: 70 }];
    XLSX.utils.book_append_sheet(wb, wsResumen, 'Resumen');

    const wsParticipantes = XLSX.utils.json_to_sheet(participantesRows);
    wsParticipantes['!cols'] = [
      { wch: 15 },
      { wch: 26 },
      { wch: 30 },
      { wch: 28 },
      { wch: 12 },
      { wch: 14 },
      { wch: 26 },
      { wch: 14 },
      { wch: 22 },
    ];
    XLSX.utils.book_append_sheet(
      wb,
      wsParticipantes,
      'Participantes y Correos'
    );

    const hoy = new Date().toISOString().slice(0, 10);
    XLSX.writeFile(wb, `Estadisticas_Mision_Gota_EPAS_${hoy}.xlsx`);
    showToast(
      `📥 Excel (.xlsx) descargado con ${filas.length} participaciones`
    );
  };

  const LETTERS = ['A', 'B', 'C', 'D', 'E'];

  return (
    <div className="fixed inset-0 flex flex-col bg-slate-900 font-sans text-white overflow-hidden">
      {/* ═══ HEADER Y NAVEGACIÓN POR MÓDULOS ═══ */}
      <div className="bg-slate-800/80 border-b border-white/10 px-3 sm:px-4 pt-2.5 sm:pt-3 pb-0 flex flex-col gap-2.5 flex-shrink-0 safe-pt">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
            <button
              onClick={onVolver}
              className="min-h-[38px] bg-white/10 active:bg-white/25 hover:bg-white/20 px-3 sm:px-4 py-2 rounded-xl text-xs sm:text-sm font-bold transition-all cursor-pointer flex-shrink-0"
            >
              ← Volver
            </button>
            <div className="min-w-0">
              <h1 className="text-base sm:text-xl font-black tracking-tight truncate">
                ⚙️ Módulos EPAS
              </h1>
              <p className="hidden sm:block text-[11px] text-white/50 font-semibold truncate">
                Subí Word (.docx) o armá preguntas manualmente en el panel de
                cada módulo
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
            <input
              ref={backupInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportarRespaldoJSON}
              className="hidden"
            />
            <button
              type="button"
              onClick={handleExportarRespaldoJSON}
              title="Descargar copia de seguridad de los 3 módulos y todas sus preguntas (.json)"
              className="px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-black bg-white/10 hover:bg-white/20 text-white/85 border border-white/15 cursor-pointer transition-colors"
            >
              💾 Respaldo
            </button>
            <button
              type="button"
              onClick={() => backupInputRef.current?.click()}
              title="Restaurar módulos y preguntas desde una copia de seguridad (.json)"
              className="px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-black bg-white/10 hover:bg-white/20 text-white/85 border border-white/15 cursor-pointer transition-colors"
            >
              📂 Restaurar
            </button>

            {syncInfo.conectadoNube && syncInfo.modulosPendientes.length > 0 && (
              <button
                type="button"
                onClick={handleForzarSincronizacionNube}
                disabled={sincronizandoNube}
                title={
                  syncInfo.ultimoError
                    ? `Pendiente de sincronizar con Supabase: ${syncInfo.ultimoError}. Tocá para reintentar.`
                    : 'Tocá para sincronizar los cambios pendientes con Supabase'
                }
                className="px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-black bg-rose-500/20 hover:bg-rose-500/30 text-rose-200 border border-rose-400/40 cursor-pointer transition-colors"
              >
                {sincronizandoNube
                  ? '⏳ Sincronizando...'
                  : `🔄 Sincronizar Nube (${syncInfo.modulosPendientes.length})`}
              </button>
            )}

            <div
              title={
                !syncInfo.conectadoNube
                  ? 'Sin .env de Supabase en este entorno (ej. localhost): los cambios se guardan solo en este navegador. Subilos en epas-beta.vercel.app/#admin para compartirlos en todos los dispositivos.'
                  : syncInfo.sincronizado
                    ? 'Conectado y sincronizado con Supabase: las preguntas quedan guardadas en la nube para todos los dispositivos'
                    : `Guardado en este dispositivo, pendiente de sincronizar en Supabase${syncInfo.ultimoError ? `: ${syncInfo.ultimoError}` : ''}`
              }
              className={`px-2.5 py-1 rounded-full text-[10px] sm:text-xs font-black border ${
                !syncInfo.conectadoNube
                  ? 'bg-amber-500/15 text-amber-300 border-amber-500/30'
                  : syncInfo.sincronizado
                    ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                    : 'bg-rose-500/15 text-rose-300 border-rose-500/30'
              }`}
            >
              {!syncInfo.conectadoNube
                ? '💻 Modo Local'
                : syncInfo.sincronizado
                  ? '☁️ Nube sincronizada'
                  : '⚠️ Pendiente nube'}
            </div>
            <div className="bg-cyan-500/10 text-cyan-300 border border-cyan-500/25 px-3 py-1 rounded-full text-[11px] sm:text-xs font-black">
              📚 {preguntas.length} total
            </div>
          </div>
        </div>

        {/* Pestañas desplazables táctiles */}
        <div className="flex items-center gap-1.5 sm:gap-2 overflow-x-auto pb-0 -mx-1 px-1">
          {modulos.map((mod) => {
            const count = preguntas.filter((p) => p.modulo === mod.id).length;
            const isTabActiva = activeTab === mod.id;
            const esActivoEnJuego = modulosActivosJuego.includes(mod.id);

            return (
              <button
                key={mod.id}
                type="button"
                onClick={() => cambiarTab(mod.id)}
                className={`min-h-[42px] flex items-center gap-1.5 sm:gap-2 px-3 sm:px-4 py-2 rounded-t-2xl text-xs sm:text-sm font-black border-t-2 border-x-2 transition-all whitespace-nowrap cursor-pointer ${
                  isTabActiva
                    ? 'bg-slate-900 border-cyan-400 text-white'
                    : 'bg-slate-800/40 border-transparent text-white/55 hover:text-white'
                }`}
              >
                <span>{mod.icono}</span>
                <span>
                  M{mod.numero}
                  <span className="hidden md:inline">: {mod.titulo}</span>
                </span>
                <span
                  className={`px-2 py-0.5 rounded-full text-[10px] font-black ${
                    isTabActiva
                      ? 'bg-cyan-500/25 text-cyan-300'
                      : 'bg-white/10 text-white/60'
                  }`}
                >
                  {count}
                </span>
                {esActivoEnJuego && (
                  <span
                    title="Módulo seleccionado actualmente en este dispositivo"
                    className="w-2 h-2 rounded-full bg-emerald-400"
                  />
                )}
              </button>
            );
          })}

          <button
            type="button"
            onClick={() => cambiarTab('stats')}
            className={`min-h-[42px] flex items-center gap-1.5 px-3 sm:px-4 py-2 rounded-t-2xl text-xs sm:text-sm font-black border-t-2 border-x-2 transition-all whitespace-nowrap cursor-pointer ml-auto ${
              activeTab === 'stats'
                ? 'bg-slate-900 border-amber-400 text-amber-300'
                : 'bg-slate-800/40 border-transparent text-white/55 hover:text-white'
            }`}
          >
            🏆 <span className="hidden sm:inline">Estadísticas</span>
          </button>
        </div>
      </div>

      {/* ═══ BANNER DE DIAGNÓSTICO DE SINCRONIZACIÓN PENDIENTE ═══ */}
      {syncInfo.conectadoNube && syncInfo.modulosPendientes.length > 0 && (
        <div className="bg-rose-950/90 border-b border-rose-500/40 px-4 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
          <div className="flex flex-col sm:flex-row sm:items-center gap-1 sm:gap-2 min-w-0">
            <span className="font-black text-rose-200">
              ⚠️ Cambios pendientes de subir a Supabase (
              {syncInfo.modulosPendientes.length}{' '}
              {syncInfo.modulosPendientes.length === 1 ? 'módulo' : 'módulos'}):
            </span>
            <span className="text-rose-100/80 font-semibold break-all">
              {syncInfo.ultimoError ||
                'Tocá "Reintentar ahora" para ver el detalle o completar la subida.'}
            </span>
          </div>
          <button
            type="button"
            onClick={handleForzarSincronizacionNube}
            disabled={sincronizandoNube}
            className="px-3 py-1.5 rounded-lg bg-rose-500 hover:bg-rose-400 text-white font-black cursor-pointer transition-colors flex-shrink-0"
          >
            {sincronizandoNube ? '⏳ Subiendo...' : '🔄 Reintentar ahora'}
          </button>
        </div>
      )}

      {/* ═══ CONTENIDO PRINCIPAL ═══ */}
      <div className="flex-1 overflow-hidden flex">
        {/* ══════════════════════════════════════════════
            PANEL DEDICADO DEL MÓDULO SELECCIONADO
        ══════════════════════════════════════════════ */}
        {moduloEnVista && (
          <div className="flex-1 overflow-y-auto p-4 md:p-6">
            <div className="max-w-5xl mx-auto space-y-5">
              {/* Tarjeta cabecera del módulo */}
              <div className="rounded-3xl p-5 md:p-6 border border-white/10 bg-gradient-to-br from-slate-800/90 to-slate-800/40 shadow-xl">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  <div className="flex items-start gap-4">
                    <div
                      className="w-14 h-14 rounded-2xl flex items-center justify-center text-3xl flex-shrink-0 shadow-lg"
                      style={{ backgroundColor: moduloEnVista.badgeColor }}
                    >
                      {moduloEnVista.icono}
                    </div>
                    <div>
                      <div className="flex items-center gap-2 flex-wrap mb-1">
                        <span className="text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-white/10 text-cyan-300">
                          Panel del Módulo {moduloEnVista.numero}
                        </span>
                        {moduloEnVista.habilitado ? (
                          <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                            Visible en Configuración
                          </span>
                        ) : (
                          <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30">
                            Oculto / En preparación
                          </span>
                        )}
                        {modulosActivosJuego.includes(moduloEnVista.id) && (
                          <span className="text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-cyan-500 text-slate-950">
                            ✓ Incluido en selección activa
                          </span>
                        )}
                      </div>
                      <h2 className="text-2xl font-black text-white">
                        {moduloEnVista.titulo}
                      </h2>
                      <p className="text-xs font-bold text-amber-300 mt-0.5">
                        👥 {moduloEnVista.publico}
                      </p>
                      <p className="text-xs md:text-sm text-white/70 mt-1 max-w-2xl">
                        {moduloEnVista.descripcion}
                      </p>
                    </div>
                  </div>

                  {/* Controles del módulo */}
                  <div className="flex flex-wrap items-center gap-2 lg:justify-end">
                    <button
                      type="button"
                      onClick={abrirEdicionMetaModulo}
                      className="px-3.5 py-2 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-bold text-white transition-all cursor-pointer"
                    >
                      ✏️ Editar info del módulo
                    </button>

                    <button
                      type="button"
                      onClick={toggleHabilitadoRapido}
                      className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                        moduloEnVista.habilitado
                          ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30'
                          : 'bg-emerald-500 hover:bg-emerald-600 text-white'
                      }`}
                    >
                      {moduloEnVista.habilitado
                        ? '⏸️ Deshabilitar módulo'
                        : '✅ Habilitar módulo en Trivia'}
                    </button>

                    {moduloEnVista.habilitado && (
                      <button
                        type="button"
                        onClick={() =>
                          handleToggleModuloJuego(moduloEnVista.id)
                        }
                        className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all cursor-pointer ${
                          modulosActivosJuego.includes(moduloEnVista.id)
                            ? 'bg-cyan-500/20 border border-cyan-400 text-cyan-300 hover:bg-cyan-500/30'
                            : 'bg-cyan-500 hover:bg-cyan-600 text-white'
                        }`}
                      >
                        {modulosActivosJuego.includes(moduloEnVista.id)
                          ? '✓ Incluido para jugar'
                          : '🎯 Incluir para jugar'}
                      </button>
                    )}
                  </div>
                </div>

                {/* Editor inline de nombre/descripción del módulo */}
                <AnimatePresence>
                  {editandoMetaModulo && (
                    <motion.div
                      initial={{ height: 0, opacity: 0 }}
                      animate={{ height: 'auto', opacity: 1 }}
                      exit={{ height: 0, opacity: 0 }}
                      className="mt-5 pt-5 border-t border-white/10 grid grid-cols-1 md:grid-cols-2 gap-4 overflow-hidden"
                    >
                      <div>
                        <label className="text-[10px] font-black uppercase text-white/50 block mb-1">
                          Título del Módulo
                        </label>
                        <input
                          value={metaForm.titulo}
                          onChange={(e) =>
                            setMetaForm((f) => ({
                              ...f,
                              titulo: e.target.value,
                            }))
                          }
                          className="w-full bg-slate-900/70 border border-white/15 rounded-xl px-3 py-2.5 text-sm font-bold outline-none focus:border-cyan-400"
                          placeholder="Ej: Eficiencia Hídrica..."
                        />
                      </div>
                      <div>
                        <label className="text-[10px] font-black uppercase text-white/50 block mb-1">
                          Público destinatario
                        </label>
                        <input
                          value={metaForm.publico}
                          onChange={(e) =>
                            setMetaForm((f) => ({
                              ...f,
                              publico: e.target.value,
                            }))
                          }
                          className="w-full bg-slate-900/70 border border-white/15 rounded-xl px-3 py-2.5 text-sm font-bold outline-none focus:border-cyan-400"
                          placeholder="Ej: Ideal para escuelas secundarias..."
                        />
                      </div>
                      <div className="md:col-span-2">
                        <label className="text-[10px] font-black uppercase text-white/50 block mb-1">
                          Descripción temática
                        </label>
                        <textarea
                          value={metaForm.descripcion}
                          onChange={(e) =>
                            setMetaForm((f) => ({
                              ...f,
                              descripcion: e.target.value,
                            }))
                          }
                          className="w-full bg-slate-900/70 border border-white/15 rounded-xl px-3 py-2 text-sm outline-none focus:border-cyan-400 h-16"
                        />
                      </div>
                      <div className="md:col-span-2 flex flex-wrap items-center justify-between gap-3">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-xs font-bold text-white/60">
                            Ícono:
                          </span>
                          {['💧', '🏛️', '🌱', '🌊', '🧪', '🏔️', '♻️', '🎓'].map(
                            (ic) => (
                              <button
                                key={ic}
                                type="button"
                                onClick={() =>
                                  setMetaForm((f) => ({ ...f, icono: ic }))
                                }
                                className={`w-9 h-9 rounded-lg text-lg flex items-center justify-center border cursor-pointer ${
                                  metaForm.icono === ic
                                    ? 'bg-cyan-500/25 border-cyan-400'
                                    : 'bg-white/5 border-white/10'
                                }`}
                              >
                                {ic}
                              </button>
                            )
                          )}
                          <label className="ml-3 flex items-center gap-2 text-xs font-bold cursor-pointer">
                            <input
                              type="checkbox"
                              checked={metaForm.habilitado}
                              onChange={(e) =>
                                setMetaForm((f) => ({
                                  ...f,
                                  habilitado: e.target.checked,
                                }))
                              }
                              className="accent-cyan-500 w-4 h-4"
                            />
                            Habilitado para elegir en Configuración
                          </label>
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={guardarMetaModulo}
                            className="px-5 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-xs font-black text-white cursor-pointer"
                          >
                            💾 Guardar datos del módulo
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditandoMetaModulo(false)}
                            className="px-4 py-2 rounded-xl bg-white/10 text-xs font-bold cursor-pointer"
                          >
                            Cancelar
                          </button>
                        </div>
                      </div>
                    </motion.div>
                  )}
                </AnimatePresence>

                {/* Barra de estado del banco de este módulo */}
                <div className="mt-4 pt-4 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 flex-wrap text-xs font-bold">
                    <span className="bg-white/10 px-3 py-1.5 rounded-xl text-white">
                      📚{' '}
                      <strong>{preguntasDelModulo.length}</strong> preguntas en{' '}
                      {moduloEnVista.titulo}
                    </span>
                    {preguntasDelModulo.length >= 12 ? (
                      <span className="bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 px-3 py-1.5 rounded-xl">
                        ✅ Rotación óptima ({PREGUNTAS_POR_PARTIDA} por partida)
                      </span>
                    ) : preguntasDelModulo.length >= PREGUNTAS_POR_PARTIDA ? (
                      <span className="bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 px-3 py-1.5 rounded-xl">
                        ✓ Alcanza para {PREGUNTAS_POR_PARTIDA} preguntas
                        (sugerido: 12 a 15)
                      </span>
                    ) : (
                      <span className="bg-amber-500/15 text-amber-300 border border-amber-500/30 px-3 py-1.5 rounded-xl">
                        ⚠️ Cargá al menos {PREGUNTAS_POR_PARTIDA} preguntas para
                        partidas completas (faltan{' '}
                        {PREGUNTAS_POR_PARTIDA - preguntasDelModulo.length})
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2">
                    {tieneBancoBaseSugerido && (
                      <button
                        type="button"
                        onClick={() => setConfirmRestoreModulo(true)}
                        className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-[11px] font-bold text-white/70 hover:text-white transition-all cursor-pointer"
                      >
                        🔄 Cargar preguntas base EPAS
                      </button>
                    )}
                    {preguntasDelModulo.length > 0 && (
                      <button
                        type="button"
                        onClick={() => setConfirmClearModulo(true)}
                        className="px-3 py-1.5 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/25 text-[11px] font-bold text-red-300 transition-all cursor-pointer"
                      >
                        🗑️ Vaciar módulo
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* ── DOS ACCIONES PRINCIPALES DEL MÓDULO: SUBIR WORD O ARMAR MANUALMENTE ── */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <motion.button
                  type="button"
                  onClick={() => setShowImport(true)}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  className="p-5 rounded-2xl bg-gradient-to-r from-cyan-600 to-blue-600 hover:from-cyan-500 hover:to-blue-500 text-left shadow-lg border border-cyan-300/30 flex items-center gap-4 cursor-pointer"
                >
                  <div className="w-12 h-12 rounded-2xl bg-white/15 flex items-center justify-center text-2xl flex-shrink-0">
                    📄
                  </div>
                  <div>
                    <p className="text-base font-black text-white">
                      Subir archivo Word (.docx)
                    </p>
                    <p className="text-xs text-white/80 font-semibold">
                      Importar lote de preguntas directamente a{' '}
                      <strong>{moduloEnVista.titulo}</strong>
                    </p>
                  </div>
                </motion.button>

                <motion.button
                  type="button"
                  onClick={handleNuevaPreguntaEnModulo}
                  whileHover={{ scale: 1.01 }}
                  whileTap={{ scale: 0.99 }}
                  className="p-5 rounded-2xl bg-slate-800 hover:bg-slate-750 border-2 border-dashed border-cyan-400/45 hover:border-cyan-400 text-left flex items-center gap-4 cursor-pointer transition-all"
                >
                  <div className="w-12 h-12 rounded-2xl bg-cyan-500/15 text-cyan-300 flex items-center justify-center text-2xl flex-shrink-0 font-black">
                    ＋
                  </div>
                  <div>
                    <p className="text-base font-black text-cyan-300">
                      Armar pregunta manualmente
                    </p>
                    <p className="text-xs text-white/65 font-semibold">
                      Redactar pregunta, 4 opciones y dato extra en{' '}
                      <strong>{moduloEnVista.titulo}</strong>
                    </p>
                  </div>
                </motion.button>
              </div>

              {/* ── LISTADO DE PREGUNTAS DE ESTE MÓDULO ── */}
              {preguntasDelModulo.length === 0 ? (
                <div className="rounded-3xl border-2 border-dashed border-white/10 bg-white/[0.02] p-12 text-center">
                  <div className="text-5xl mb-3">{moduloEnVista.icono}</div>
                  <h3 className="text-lg font-black text-white mb-1">
                    Este módulo todavía no tiene preguntas cargadas
                  </h3>
                  <p className="text-sm text-white/50 max-w-md mx-auto mb-6">
                    Usá los botones de arriba para subir un documento Word
                    (.docx) con las preguntas de{' '}
                    <strong>{moduloEnVista.titulo}</strong> o armalas una por
                    una desde este panel.
                  </p>
                  <div className="flex justify-center gap-3 flex-wrap">
                    <button
                      type="button"
                      onClick={() => setShowImport(true)}
                      className="px-5 py-2.5 rounded-xl bg-cyan-500 hover:bg-cyan-600 text-xs font-black text-white cursor-pointer"
                    >
                      📄 Subir Word (.docx)
                    </button>
                    <button
                      type="button"
                      onClick={handleNuevaPreguntaEnModulo}
                      className="px-5 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 text-xs font-black text-white cursor-pointer"
                    >
                      ✏️ Crear primera pregunta
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-3">
                  {preguntasDelModulo.map((p, i) => (
                    <div
                      key={p.id}
                      className="bg-white/[0.04] border border-white/10 rounded-2xl p-4 hover:bg-white/[0.07] transition-all"
                    >
                      <div className="flex items-start gap-3.5">
                        <div className="w-9 h-9 bg-cyan-500/20 rounded-xl flex items-center justify-center text-cyan-300 font-black text-sm flex-shrink-0 mt-0.5">
                          {i + 1}
                        </div>
                        <div className="text-2xl flex-shrink-0 mt-0.5">
                          {p.emoji}
                        </div>

                        <div className="flex-1 min-w-0">
                          <div className="flex items-center gap-2 mb-1 flex-wrap">
                            <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-md bg-white/10 text-white/60">
                              {p.tema}
                            </span>
                          </div>
                          <p className="font-bold text-sm md:text-base text-white leading-snug mb-2.5">
                            {p.pregunta}
                          </p>

                          {/* Opciones compactas con la correcta resaltada */}
                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 mb-2">
                            {p.opciones.map((op, oi) => (
                              <div
                                key={oi}
                                className={`text-xs px-2.5 py-1.5 rounded-lg flex items-center gap-2 ${
                                  op.esCorrecta
                                    ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 font-bold'
                                    : 'bg-black/20 text-white/55'
                                }`}
                              >
                                <span className="font-black">
                                  {LETTERS[oi]}.
                                </span>
                                <span className="truncate">{op.texto}</span>
                                {op.esCorrecta && (
                                  <span className="ml-auto">✅</span>
                                )}
                              </div>
                            ))}
                          </div>

                          {p.datoExtra && (
                            <p className="text-xs text-cyan-200/75 bg-cyan-500/10 border border-cyan-500/15 rounded-lg px-2.5 py-1.5">
                              💡 <strong>Dato extra:</strong> {p.datoExtra}
                            </p>
                          )}
                        </div>

                        {/* Acciones por pregunta */}
                        <div className="flex flex-col sm:flex-row gap-1.5 flex-shrink-0">
                          <button
                            type="button"
                            disabled={i === 0}
                            onClick={() => handleReordenar(p.id, 'up')}
                            title="Subir orden"
                            className="p-2 bg-white/5 rounded-lg hover:bg-white/15 text-white/60 disabled:opacity-25 text-xs cursor-pointer"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            disabled={i === preguntasDelModulo.length - 1}
                            onClick={() => handleReordenar(p.id, 'down')}
                            title="Bajar orden"
                            className="p-2 bg-white/5 rounded-lg hover:bg-white/15 text-white/60 disabled:opacity-25 text-xs cursor-pointer"
                          >
                            ↓
                          </button>
                          <button
                            type="button"
                            onClick={() => handleEditarPregunta(p)}
                            title="Editar pregunta"
                            className="p-2 bg-white/5 rounded-lg hover:bg-cyan-500/20 text-cyan-400 transition-all cursor-pointer"
                          >
                            ✏️
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDelete(p.id)}
                            title="Eliminar pregunta"
                            className="p-2 bg-white/5 rounded-lg hover:bg-red-500/20 text-red-400 transition-all cursor-pointer"
                          >
                            🗑️
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════
            VISTA ESTADÍSTICAS (3 KPIs + LISTADO + EXCEL .XLSX)
        ══════════════════════════════════════════════ */}
        {activeTab === 'stats' && (
          <div className="flex-1 overflow-y-auto p-4 sm:p-6">
            {/* Cabecera de acción rápida */}
            <div className="flex flex-wrap items-center justify-between gap-3 mb-5">
              <div>
                <h2 className="text-lg sm:text-2xl font-black text-white flex items-center gap-2">
                  📊 Indicadores de Gestión y Participantes
                </h2>
                <p className="text-xs text-white/60 font-semibold">
                  Resumen de partidas, efectividad, correos recopilados (
                  <strong className="text-cyan-300">
                    {kpisStats.totalConCorreo}
                  </strong>
                  ) y exportación oficial a Excel.
                </p>
              </div>
              <button
                type="button"
                disabled={kpisStats.totalPartidas === 0}
                onClick={exportarEstadisticasExcel}
                title={
                  kpisStats.totalPartidas === 0
                    ? 'Todavía no hay participaciones registradas para exportar'
                    : 'Descargar planilla Excel (.xlsx) con Resumen y Participantes'
                }
                className="px-4 py-2.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 disabled:bg-slate-700 disabled:text-white/40 disabled:cursor-not-allowed text-white text-xs sm:text-sm font-black shadow-lg flex items-center gap-2 transition-all cursor-pointer border-b-2 border-emerald-700 disabled:border-slate-800"
              >
                <span>📥</span>
                <span>Exportar a Excel</span>
              </button>
            </div>

            {/* 3 Indicadores de Gestión (KPIs) */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5 mb-7">
              {/* KPI 1: Total de participantes / partidas */}
              <div className="bg-gradient-to-br from-[#1A3A6B] to-[#15538F] border border-cyan-400/30 p-5 sm:p-6 rounded-3xl shadow-xl">
                <p className="text-cyan-200/80 font-black uppercase tracking-wider text-[11px] sm:text-xs mb-1">
                  1. Total de Participantes
                </p>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-4xl sm:text-5xl font-black text-white">
                    {kpisStats.totalPartidas}
                  </h3>
                  <span className="text-xs font-bold text-cyan-200">
                    partidas jugadas
                  </span>
                </div>
                <p className="text-white/85 text-[11px] font-bold mt-2.5 leading-snug">
                  💧 Consumo: {kpisStats.cantM1} · 🏛️ Institucional:{' '}
                  {kpisStats.cantM2}
                  {kpisStats.cantCombinados > 0
                    ? ` · ✨ Combinados: ${kpisStats.cantCombinados}`
                    : ''}
                </p>
              </div>

              {/* KPI 2: Porcentaje de respuestas correctas (Efectividad) */}
              <div className="bg-gradient-to-br from-[#0F766E] to-[#0D9488] border border-emerald-300/30 p-5 sm:p-6 rounded-3xl shadow-xl">
                <p className="text-emerald-100/80 font-black uppercase tracking-wider text-[11px] sm:text-xs mb-1">
                  2. Efectividad General
                </p>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-4xl sm:text-5xl font-black text-white">
                    {kpisStats.efectividadPct}%
                  </h3>
                  <span className="text-xs font-bold text-emerald-100">
                    ({kpisStats.promedioSobre10} / 10)
                  </span>
                </div>
                <p className="text-white/85 text-[11px] font-bold mt-2.5 leading-snug">
                  ✅ {kpisStats.aciertosTotales} aciertos sobre{' '}
                  {kpisStats.preguntasRespondidas} respuestas
                </p>
              </div>

              {/* KPI 3: Tasa de Especialistas en Acción / Rol predominante */}
              <div className="bg-gradient-to-br from-[#B45309] to-[#D97706] border border-amber-300/30 p-5 sm:p-6 rounded-3xl shadow-xl">
                <p className="text-amber-100/85 font-black uppercase tracking-wider text-[11px] sm:text-xs mb-1">
                  3. Especialistas en Acción (9–10)
                </p>
                <div className="flex items-baseline gap-2">
                  <h3 className="text-4xl sm:text-5xl font-black text-white">
                    {kpisStats.tasaEspecialistasPct}%
                  </h3>
                  <span className="text-xs font-bold text-amber-100">
                    ({kpisStats.cantEspecialistas} jugadores)
                  </span>
                </div>
                <p className="text-white/90 text-[11px] font-bold mt-2.5 leading-snug truncate">
                  🏅 Rol predominante: {kpisStats.rolPredominante}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 sm:gap-8">
              <div className="lg:col-span-1">
                <div className="mb-3 px-1">
                  <h4 className="text-base sm:text-lg font-black flex items-center gap-2 text-yellow-400">
                    🏆 Ranking Top 10
                  </h4>
                  <p className="text-[11px] text-white/55 font-semibold mt-0.5">
                    1.° Más respuestas correctas · 2.° Menor tiempo ante empate
                  </p>
                </div>
                <div className="bg-white/5 border border-white/10 rounded-3xl overflow-hidden shadow-2xl">
                  {stats.ranking?.map((r, i) => (
                    <div
                      key={r.id}
                      className="flex items-center gap-3 p-3.5 sm:p-4 border-b border-white/5 last:border-0 hover:bg-white/5 transition-all"
                    >
                      <div
                        className={`w-8 h-8 rounded-lg flex items-center justify-center font-black text-xs flex-shrink-0 ${
                          i === 0
                            ? 'bg-yellow-400 text-slate-900'
                            : i === 1
                              ? 'bg-slate-300 text-slate-900'
                              : i === 2
                                ? 'bg-orange-500 text-white'
                                : 'bg-white/10 text-white'
                        }`}
                      >
                        #{i + 1}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold truncate text-sm">{r.nombre}</p>
                        <p className="text-[10px] text-white/60 truncate font-extrabold">
                          {r.modulo_jugado || 'General'}
                        </p>
                        <p className="text-[11px] text-cyan-300/80 truncate font-semibold">
                          {r.email || 'Sin correo'}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 flex-shrink-0">
                        <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-lg font-black text-xs">
                          ✅ {r.puntaje}/{r.total}
                        </span>
                        <span className="bg-amber-500/15 text-amber-300 border border-amber-500/25 px-2 py-0.5 rounded-lg font-black text-xs">
                          ⏱️ {formatearTiempo(r.tiempo_total)}
                        </span>
                        <button
                          onClick={() => setConfirmDeleteParticipacion(r)}
                          title="Eliminar participación"
                          className="text-red-400/50 hover:text-red-400 hover:bg-red-500/10 p-1 rounded transition-all text-xs cursor-pointer"
                        >
                          🗑️
                        </button>
                      </div>
                    </div>
                  ))}
                  {(!stats.ranking || stats.ranking.length === 0) && (
                    <div className="p-8 text-center text-white/30 italic text-sm">
                      No hay datos aún
                    </div>
                  )}
                </div>
              </div>

              <div className="lg:col-span-2">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 mb-3 px-1">
                  <div>
                    <h4 className="text-base sm:text-lg font-black flex items-center gap-2">
                      📧 Participantes y Correos ({participacionesFiltradas.length})
                    </h4>
                    <p className="text-[11px] text-white/55 font-semibold">
                      Correos recopilados: {kpisStats.totalConCorreo} ({kpisStats.correosUnicos} únicos)
                    </p>
                  </div>

                  {/* Buscador rápido y filtro por módulo */}
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="search"
                      value={busquedaStats}
                      onChange={(e) => setBusquedaStats(e.target.value)}
                      placeholder="Buscar nombre o correo..."
                      className="bg-slate-800 border border-white/15 rounded-xl px-3 py-2 text-xs font-bold text-white placeholder:text-white/40 outline-none focus:border-cyan-400 min-w-[180px]"
                    />
                    <select
                      value={filtroModuloStats}
                      onChange={(e) => setFiltroModuloStats(e.target.value)}
                      className="bg-slate-800 border border-white/15 rounded-xl px-3 py-2 text-xs font-bold text-white outline-none focus:border-cyan-400 cursor-pointer"
                    >
                      <option value="todos">Todos los módulos</option>
                      <option value="consumo_conciencia">
                        💧 Consumo y Conciencia
                      </option>
                      <option value="institucional_epas">
                        🏛️ Institucional EPAS
                      </option>
                      <option value="modulo_3">🌱 Módulo 3</option>
                      <option value="combinado">✨ Combinados</option>
                    </select>
                  </div>
                </div>

                <div className="bg-white/5 border border-white/10 rounded-3xl overflow-x-auto shadow-2xl">
                  <table className="w-full text-left border-collapse">
                    <thead className="bg-white/10 text-[10px] font-black uppercase text-white/60">
                      <tr>
                        <th className="p-3.5">Nombre</th>
                        <th className="p-3.5">Correo Electrónico</th>
                        <th className="p-3.5">Módulo Jugado</th>
                        <th className="p-3.5">Puntaje y Rol</th>
                        <th className="p-3.5">Tiempo</th>
                        <th className="p-3.5">Fecha</th>
                        <th className="p-3.5 text-center">Acción</th>
                      </tr>
                    </thead>
                    <tbody className="text-xs">
                      {participacionesFiltradas.map((r) => {
                        const rolInfo = getRolPorPuntaje(r.puntaje, r.total);
                        return (
                          <tr
                            key={r.id}
                            className="border-t border-white/5 hover:bg-white/5 transition-all"
                          >
                            <td className="p-3.5 font-bold whitespace-nowrap">
                              {r.nombre}
                            </td>
                            <td className="p-3.5 text-cyan-200/90 font-semibold whitespace-nowrap">
                              {r.email ? (
                                r.email
                              ) : (
                                <span className="text-white/35 italic">
                                  Sin correo
                                </span>
                              )}
                            </td>
                            <td className="p-3.5 text-white/85 font-bold whitespace-nowrap">
                              {r.modulo_jugado || 'General'}
                            </td>
                            <td className="p-3.5 whitespace-nowrap">
                              <div className="flex items-center gap-1.5">
                                <span className="bg-cyan-500/20 text-cyan-300 px-2 py-0.5 rounded-full font-black">
                                  {r.puntaje}/{r.total || 10}
                                </span>
                                <span
                                  className={`px-2 py-0.5 rounded-full border text-[10px] font-black ${rolInfo.badge}`}
                                >
                                  {rolInfo.nombre}
                                </span>
                              </div>
                            </td>
                            <td className="p-3.5 text-amber-200/90 font-bold whitespace-nowrap">
                              ⏱️ {formatearTiempo(r.tiempo_total)}
                            </td>
                            <td className="p-3.5 text-white/50 font-bold whitespace-nowrap">
                              {r.fecha
                                ? new Date(r.fecha).toLocaleString('es-AR', {
                                    dateStyle: 'short',
                                    timeStyle: 'short',
                                  })
                                : '—'}
                            </td>
                            <td className="p-3.5 text-center">
                              <button
                                onClick={() => setConfirmDeleteParticipacion(r)}
                                title="Eliminar participación"
                                className="text-red-400/50 hover:text-red-400 hover:bg-red-500/10 px-2 py-1 rounded-lg transition-all font-bold cursor-pointer"
                              >
                                🗑️
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                      {participacionesFiltradas.length === 0 && (
                        <tr>
                          <td
                            colSpan={7}
                            className="p-8 text-center text-white/35 italic text-sm"
                          >
                            {kpisStats.totalPartidas === 0
                              ? 'No hay participaciones registradas aún'
                              : 'No se encontraron participantes con ese filtro'}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ══════════════════════════════════════════════
            CONSTRUCTOR / EDITOR MANUAL DEL MÓDULO ACTUAL
            (Modal a pantalla completa en celular/tablet vertical, panel lateral en lg+)
        ══════════════════════════════════════════════ */}
        <AnimatePresence>
          {editando !== null && moduloEnVista && (
            <motion.div
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              className="fixed inset-0 z-[180] lg:static lg:z-auto w-full lg:max-w-md bg-slate-800 lg:border-l border-white/15 p-4 sm:p-6 overflow-y-auto shadow-2xl flex-shrink-0 safe-pt safe-pb-footer"
            >
              <div className="flex justify-between items-start mb-4">
                <div>
                  <span className="text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300">
                    {moduloEnVista.icono} Módulo {moduloEnVista.numero}:{' '}
                    {moduloEnVista.titulo}
                  </span>
                  <h2 className="text-xl font-black mt-1">
                    {editando === 'nueva'
                      ? '📝 Armar Nueva Pregunta'
                      : '✏️ Editar Pregunta'}
                  </h2>
                </div>
                <button
                  onClick={() => setEditando(null)}
                  className="text-white/40 hover:text-white font-bold cursor-pointer text-lg"
                >
                  ✕
                </button>
              </div>

              {/* Selector de ícono */}
              <label className="text-[10px] font-black uppercase text-white/40 mb-2 block">
                Ícono visual
              </label>
              <div className="flex flex-wrap gap-1.5 mb-5">
                {EMOJIS.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => setForm((f) => ({ ...f, emoji: e }))}
                    className={`w-9 h-9 text-lg rounded-xl flex items-center justify-center border-2 transition-all cursor-pointer ${
                      form.emoji === e
                        ? 'border-cyan-500 bg-cyan-500/20'
                        : 'border-white/10 bg-white/5 hover:border-white/30'
                    }`}
                  >
                    {e}
                  </button>
                ))}
              </div>

              <div className="space-y-4">
                <div>
                  <label className="text-[10px] font-black uppercase text-white/40 mb-1.5 block">
                    Categoría para Modo Ruleta
                  </label>
                  <select
                    value={form.tema || 'Curiosidades'}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, tema: e.target.value }))
                    }
                    className="w-full bg-slate-700/60 border border-white/10 rounded-xl p-3 text-sm focus:border-cyan-500 outline-none text-white font-bold cursor-pointer"
                  >
                    <option value="Ríos y Geografía">🏞️ Ríos y Geografía</option>
                    <option value="Cuidado en Casa">🏠 Cuidado en Casa</option>
                    <option value="EPAS y Neuquén">🏢 EPAS y Neuquén</option>
                    <option value="Salud y Cuerpo">🧠 Salud y Cuerpo</option>
                    <option value="Curiosidades">💧 Curiosidades</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-white/40 mb-1.5 block">
                    Enunciado de la Pregunta
                  </label>
                  <textarea
                    value={form.pregunta}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, pregunta: e.target.value }))
                    }
                    className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-sm focus:border-cyan-500 outline-none h-24"
                    placeholder="Escribí la pregunta aquí..."
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-[10px] font-black uppercase text-white/40">
                      Opciones (tocá la letra para marcar la correcta)
                    </label>
                    {form.opciones.length < 5 && (
                      <button
                        type="button"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            opciones: [
                              ...f.opciones,
                              { texto: '', esCorrecta: false },
                            ],
                          }))
                        }
                        className="text-[11px] font-black text-cyan-400 hover:text-cyan-300 cursor-pointer"
                      >
                        + Agregar opción
                      </button>
                    )}
                  </div>
                  {form.opciones.map((op, i) => (
                    <div key={i} className="flex gap-2 mb-2 items-center">
                      <button
                        type="button"
                        onClick={() =>
                          setForm((f) => ({
                            ...f,
                            opciones: f.opciones.map((item, idx) => ({
                              ...item,
                              esCorrecta: idx === i,
                            })),
                          }))
                        }
                        className={`w-10 h-10 rounded-xl font-black border-2 transition-all cursor-pointer flex-shrink-0 ${
                          op.esCorrecta
                            ? 'bg-emerald-500 border-emerald-400 text-white'
                            : 'bg-white/5 border-white/10 text-white/40 hover:text-white'
                        }`}
                      >
                        {LETTERS[i]}
                      </button>
                      <input
                        value={op.texto}
                        placeholder={`Opción ${LETTERS[i]}${i >= 3 ? ' (opcional)' : ''}...`}
                        onChange={(e) => {
                          const texto = e.target.value;
                          setForm((f) => ({
                            ...f,
                            opciones: f.opciones.map((item, idx) =>
                              idx === i ? { ...item, texto } : item
                            ),
                          }));
                        }}
                        className="flex-1 bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm focus:border-cyan-500 outline-none"
                      />
                      {form.opciones.length > 2 && (
                        <button
                          type="button"
                          title="Quitar esta opción"
                          onClick={() =>
                            setForm((f) => {
                              const rest = f.opciones.filter(
                                (_, idx) => idx !== i
                              );
                              if (!rest.some((o) => o.esCorrecta)) {
                                rest[0] = { ...rest[0], esCorrecta: true };
                              }
                              return { ...f, opciones: rest };
                            })
                          }
                          className="w-8 h-8 rounded-lg bg-white/5 hover:bg-red-500/20 text-white/35 hover:text-red-400 text-xs font-bold cursor-pointer flex-shrink-0"
                        >
                          ✕
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                <div>
                  <label className="text-[10px] font-black uppercase text-white/40 mb-1.5 block">
                    Dato Extra Educativo (aparece al responder)
                  </label>
                  <textarea
                    value={form.datoExtra ?? ''}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, datoExtra: e.target.value }))
                    }
                    className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-sm focus:border-cyan-500 outline-none h-24"
                    placeholder="Explicación educativa breve..."
                  />
                </div>
              </div>

              <div className="flex gap-3 mt-7">
                <button
                  type="button"
                  onClick={handleGuardarPregunta}
                  className="flex-1 bg-cyan-500 hover:bg-cyan-600 text-white font-black py-3.5 rounded-2xl shadow-lg transition-all cursor-pointer"
                >
                  💾 Guardar en Módulo {moduloEnVista.numero}
                </button>
                <button
                  type="button"
                  onClick={() => setEditando(null)}
                  className="px-5 bg-white/5 hover:bg-white/10 rounded-2xl font-bold transition-all cursor-pointer"
                >
                  Cancelar
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* MODAL VACIAR MÓDULO */}
      {confirmClearModulo && moduloEnVista && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-800 p-7 rounded-3xl border border-white/10 max-w-sm w-full text-center shadow-2xl">
            <div className="text-5xl mb-3">🗑️</div>
            <h3 className="text-xl font-black mb-2">
              ¿Vaciar {moduloEnVista.titulo}?
            </h3>
            <p className="text-white/60 text-xs mb-6 font-semibold leading-relaxed">
              Se eliminarán las {preguntasDelModulo.length} preguntas de este
              módulo para que puedas subir un Word nuevo o armarlas desde cero.
              Los demás módulos no se modificarán.
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleVaciarModuloActual}
                className="flex-1 bg-red-500 hover:bg-red-600 py-3 rounded-xl font-black transition-all cursor-pointer"
              >
                Sí, vaciar módulo
              </button>
              <button
                onClick={() => setConfirmClearModulo(false)}
                className="flex-1 bg-white/10 py-3 rounded-xl font-bold transition-all cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL RESTAURAR BANCO SUGERIDO DEL MÓDULO */}
      {confirmRestoreModulo && moduloEnVista && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-800 p-7 rounded-3xl border border-white/10 max-w-sm w-full text-center shadow-2xl">
            <div className="text-5xl mb-3">🔄</div>
            <h3 className="text-xl font-black mb-2">
              ¿Cargar banco base de {moduloEnVista.titulo}?
            </h3>
            <p className="text-white/60 text-xs mb-6 font-semibold leading-relaxed">
              Se reemplazarán las preguntas actuales de este módulo por las 15
              preguntas educativas base de EPAS. Los demás módulos quedarán
              intactos.
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleRestaurarModuloActual}
                className="flex-1 bg-cyan-500 hover:bg-cyan-600 py-3 rounded-xl font-black transition-all cursor-pointer"
              >
                Cargar base EPAS
              </button>
              <button
                onClick={() => setConfirmRestoreModulo(false)}
                className="flex-1 bg-white/10 py-3 rounded-xl font-bold transition-all cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ELIMINAR PREGUNTA INDIVIDUAL */}
      {confirmDelete && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-800 p-7 rounded-3xl border border-white/10 max-w-xs w-full text-center shadow-2xl">
            <div className="text-5xl mb-3">🗑️</div>
            <h3 className="text-xl font-black mb-2">¿Eliminar pregunta?</h3>
            <p className="text-white/40 text-xs mb-6 font-bold uppercase tracking-widest">
              Esta acción no se puede deshacer
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => handleEliminar(confirmDelete)}
                className="flex-1 bg-red-500 hover:bg-red-600 py-3 rounded-xl font-black transition-all cursor-pointer"
              >
                Eliminar
              </button>
              <button
                onClick={() => setConfirmDelete(null)}
                className="flex-1 bg-white/10 py-3 rounded-xl font-bold transition-all cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ELIMINAR PARTICIPANTE */}
      {confirmDeleteParticipacion && (
        <div className="fixed inset-0 z-[200] flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm">
          <div className="bg-slate-800 p-7 rounded-3xl border border-white/10 max-w-xs w-full text-center shadow-2xl">
            <div className="text-5xl mb-3">🗑️</div>
            <h3 className="text-xl font-black mb-2">¿Eliminar participante?</h3>
            <p className="text-cyan-400 font-bold text-sm mb-1">
              &quot;{confirmDeleteParticipacion.nombre}&quot;
            </p>
            <p className="text-white/40 text-[10px] font-bold uppercase tracking-wider mb-6">
              Puntaje: {confirmDeleteParticipacion.puntaje}/
              {confirmDeleteParticipacion.total}
            </p>
            <div className="flex gap-3">
              <button
                onClick={() =>
                  handleEliminarParticipacion(confirmDeleteParticipacion.id)
                }
                className="flex-1 bg-red-500 hover:bg-red-600 py-3 rounded-xl font-black transition-all cursor-pointer"
              >
                Eliminar
              </button>
              <button
                onClick={() => setConfirmDeleteParticipacion(null)}
                className="flex-1 bg-white/10 py-3 rounded-xl font-bold transition-all cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL SUBIR WORD VINCULADO AL MÓDULO EN VISTA */}
      <AnimatePresence>
        {showImport && moduloEnVista && (
          <ImportModal
            moduloInicial={moduloEnVista.id}
            modulosDisponibles={modulos}
            cantidadActualModulo={preguntasDelModulo.length}
            onClose={() => setShowImport(false)}
            onImport={handleImportarWordEnModulo}
          />
        )}
      </AnimatePresence>

      {/* TOAST */}
      <AnimatePresence>
        {toast && (
          <motion.div
            initial={{ y: 50, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 50, opacity: 0 }}
            className={`fixed bottom-6 left-1/2 -translate-x-1/2 px-8 py-3 rounded-2xl font-black shadow-2xl z-[300] ${
              toast.tipo === 'error' ? 'bg-red-500' : 'bg-emerald-500'
            }`}
          >
            {toast.msg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
