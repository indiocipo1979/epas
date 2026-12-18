import { supabase } from '../lib/supabase.js';
import {
  PREGUNTAS as PREGUNTAS_DEFAULT,
  MODULOS,
  MODULO_DEFAULT,
  MODULO_STORAGE_KEY,
  MODULOS_SELECCIONADOS_STORAGE_KEY,
  MODULOS_CONFIG_STORAGE_KEY,
  PREGUNTAS_POR_PARTIDA,
  getModulosConfigurados,
  saveModuloMeta,
} from '../data/questions.js';

// Claves de almacenamiento local y cola de sincronización por módulo
const LOCAL_STORAGE_KEY = 'mision_gota_preguntas_v2';
const LEGACY_LOCAL_KEYS = ['mision_gota_preguntas', 'epas_mision_gota_preguntas'];
const LEGACY_OVERRIDE_FLAG = 'epas_preguntas_local_unsynced';
const PENDING_MODULES_KEY = 'epas_modulos_pendientes_nube_v1';
const LAST_SYNC_ERROR_KEY = 'epas_ultimo_error_nube_v1';

// Respaldo persistente secundario en IndexedDB (evita pérdidas si el navegador móvil limpia localStorage)
const IDB_NAME = 'epas_trivia_persistencia_v1';
const IDB_STORE = 'snapshots';
const IDB_SNAPSHOT_KEY = 'banco_y_modulos';

const hasLocalStorage = () => typeof localStorage !== 'undefined';
const hasIndexedDB = () => typeof indexedDB !== 'undefined';

export function tieneConexionNube() {
  return Boolean(supabase);
}

// ── Espejo asíncrono en IndexedDB para máxima durabilidad en tablets y celulares ──
function abrirIndexedDB() {
  if (!hasIndexedDB()) return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(IDB_STORE)) {
          db.createObjectStore(IDB_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

async function guardarSnapshotIndexedDB(preguntasNormalizadas) {
  const db = await abrirIndexedDB();
  if (!db) return;
  try {
    let modulosConfigRaw = null;
    let pendientesRaw = null;
    if (hasLocalStorage()) {
      modulosConfigRaw = localStorage.getItem(MODULOS_CONFIG_STORAGE_KEY);
      pendientesRaw = localStorage.getItem(PENDING_MODULES_KEY);
    }
    await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readwrite');
      tx.objectStore(IDB_STORE).put(
        {
          preguntas: preguntasNormalizadas,
          modulosConfigRaw,
          pendientesRaw,
          updatedAt: Date.now(),
        },
        IDB_SNAPSHOT_KEY
      );
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch {
    // ignorar errores de cuota o modo privado estricto
  } finally {
    try {
      db.close();
    } catch {
      // ignore
    }
  }
}

async function leerSnapshotIndexedDB() {
  const db = await abrirIndexedDB();
  if (!db) return null;
  try {
    const snap = await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE, 'readonly');
      const req = tx.objectStore(IDB_STORE).get(IDB_SNAPSHOT_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
    return snap;
  } catch {
    return null;
  } finally {
    try {
      db.close();
    } catch {
      // ignore
    }
  }
}

// ── Gestión de cola de sincronización pendiente POR MÓDULO (nunca pisa otros módulos) ──
function leerModulosPendientes() {
  if (!hasLocalStorage()) return {};
  try {
    const raw = localStorage.getItem(PENDING_MODULES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed)
      ? parsed
      : {};
  } catch {
    return {};
  }
}

function guardarModulosPendientes(mapa) {
  if (!hasLocalStorage()) return;
  try {
    const claves = Object.keys(mapa || {});
    if (claves.length === 0) {
      localStorage.removeItem(PENDING_MODULES_KEY);
      localStorage.removeItem(LAST_SYNC_ERROR_KEY);
    } else {
      localStorage.setItem(PENDING_MODULES_KEY, JSON.stringify(mapa));
    }
  } catch {
    // ignore
  }
}

function registrarErrorNube(motivoError) {
  if (!motivoError || !hasLocalStorage()) return;
  try {
    localStorage.setItem(LAST_SYNC_ERROR_KEY, String(motivoError));
  } catch {
    // ignore
  }
}

function marcarModuloPendiente(moduloId, motivoError = null) {
  if (!moduloId) return;
  const actual = leerModulosPendientes();
  actual[moduloId] = {
    updatedAt: Date.now(),
    error: motivoError || null,
  };
  guardarModulosPendientes(actual);
  registrarErrorNube(motivoError);
}

function limpiarModuloPendiente(moduloId) {
  if (!moduloId) return;
  const actual = leerModulosPendientes();
  if (actual[moduloId]) {
    delete actual[moduloId];
    guardarModulosPendientes(actual);
  }
}

function esModuloPendiente(moduloId) {
  const actual = leerModulosPendientes();
  return Boolean(moduloId && actual[moduloId]);
}

let ultimaSincronizacionExitosaTs = null;

export function getEstadoSincronizacion() {
  const pendientes = leerModulosPendientes();
  const modulosPendientes = Object.keys(pendientes);
  let ultimoError = null;
  if (hasLocalStorage()) {
    try {
      ultimoError = localStorage.getItem(LAST_SYNC_ERROR_KEY) || null;
    } catch {
      ultimoError = null;
    }
  }
  if (!ultimoError && modulosPendientes.length > 0) {
    const primeroConError = modulosPendientes.find((m) => pendientes[m]?.error);
    if (primeroConError) ultimoError = pendientes[primeroConError].error;
  }
  return {
    conectadoNube: Boolean(supabase),
    sincronizado: Boolean(supabase) && modulosPendientes.length === 0,
    modulosPendientes,
    ultimoError,
    ultimaSincronizacion: ultimaSincronizacionExitosaTs,
  };
}

const TEMAS_COMPAT = [
  { name: 'Ríos y Geografía', emoji: '🏞️' },
  { name: 'Cuidado en Casa', emoji: '🏠' },
  { name: 'EPAS y Neuquén', emoji: '🏢' },
  { name: 'Salud y Cuerpo', emoji: '🧠' },
  { name: 'Curiosidades', emoji: '💧' },
];

// Prefijos embebidos en `dato` para compatibilidad universal con esquemas originales de Supabase
// - `[mod:<id>|tema:<tema>]` identifica el módulo (o `__archivado__` si la fila fue reemplazada y RLS impide DELETE)
// - `[modmeta_u:<encodeURIComponent(json)>]` persiste título, público, explicación y estado habilitado sin romperse con saltos de línea ni corchetes
const MOD_TAG_REGEX = /^\[mod:([a-z0-9_]+)(?:\|tema:([^\]\n]+))?\]\s*/i;
const MOD_META_URI_TAG_REGEX = /^\[modmeta_u:([^\]\s]+)\]\s*/i;
const MOD_META_LEGACY_TAG_REGEX = /^\[modmeta:(\{[\s\S]*?\})\]\s*/i;

const ultimoTsMetaPorModulo = {};

function esFilaArchivada(raw) {
  if (!raw) return true;
  if (raw.modulo === '__archivado__') return true;
  const textoDato = String(raw.datoExtra ?? raw.dato ?? '');
  return /^\[mod:__archivado__\b/i.test(textoDato);
}

function aplicarMetaExtraidaSiEsMasNueva(moduloId, metaParsed) {
  if (!moduloId || !metaParsed || typeof metaParsed !== 'object') return;
  if (moduloId === '__archivado__') return;
  // No pisar cambios locales de un módulo que aún está pendiente de subir a la nube
  if (esModuloPendiente(moduloId)) return;

  const tsEntrante = Number(metaParsed.ts || 0);
  const tsPrevio = Number(ultimoTsMetaPorModulo[moduloId] || 0);
  if (tsEntrante > 0 && tsPrevio > tsEntrante) {
    return;
  }
  if (tsEntrante > 0) {
    ultimoTsMetaPorModulo[moduloId] = tsEntrante;
  }

  const metaLimpia = { ...metaParsed };
  delete metaLimpia.ts;
  saveModuloMeta(moduloId, metaLimpia);
}

function extraerModuloYDato(raw, aplicarSideEffectsMeta = true) {
  let textoDato = String(raw?.datoExtra ?? raw?.dato ?? '');
  let moduloExtraido = raw?.modulo;
  let temaExtraido = raw?.tema;

  const match = textoDato.match(MOD_TAG_REGEX);
  if (match) {
    if (!moduloExtraido) {
      moduloExtraido = match[1];
    }
    if (!temaExtraido && match[2]) {
      temaExtraido = match[2].trim();
    }
    textoDato = textoDato.replace(MOD_TAG_REGEX, '');
  }

  // Formato nuevo seguro (URI-encoded, inmune a `]`, saltos de línea o comillas)
  const metaUriMatch = textoDato.match(MOD_META_URI_TAG_REGEX);
  if (metaUriMatch) {
    try {
      const metaParsed = JSON.parse(decodeURIComponent(metaUriMatch[1]));
      if (aplicarSideEffectsMeta) {
        aplicarMetaExtraidaSiEsMasNueva(moduloExtraido, metaParsed);
      }
    } catch {
      // ignorar metadata malformada
    }
    textoDato = textoDato.replace(MOD_META_URI_TAG_REGEX, '');
  }

  // Retrocompatibilidad con formato anterior `[modmeta:{...}]`
  const metaLegacyMatch = textoDato.match(MOD_META_LEGACY_TAG_REGEX);
  if (metaLegacyMatch) {
    try {
      const metaParsed = JSON.parse(metaLegacyMatch[1]);
      if (aplicarSideEffectsMeta) {
        aplicarMetaExtraidaSiEsMasNueva(moduloExtraido, metaParsed);
      }
    } catch {
      // ignorar metadata malformada
    }
    textoDato = textoDato.replace(MOD_META_LEGACY_TAG_REGEX, '');
  }

  return { moduloExtraido, temaExtraido, textoDato };
}

function obtenerMetaActualParaTag(moduloId, overrideMeta = null) {
  const modulos = getModulosConfigurados();
  const actual = modulos.find((m) => m.id === moduloId);
  if (!actual && !overrideMeta) return null;
  const combinado = {
    titulo: overrideMeta?.titulo ?? actual?.titulo ?? '',
    publico: overrideMeta?.publico ?? actual?.publico ?? '',
    descripcion: overrideMeta?.descripcion ?? actual?.descripcion ?? '',
    icono: overrideMeta?.icono ?? actual?.icono ?? '💧',
    habilitado:
      overrideMeta?.habilitado !== undefined
        ? Boolean(overrideMeta.habilitado)
        : Boolean(actual?.habilitado ?? true),
    ts: Date.now(),
  };
  return combinado;
}

// ── Persistencia de 1, 2 o los 3 módulos seleccionados en localStorage ──
export function getModulosGuardados(bancoOpcional = null) {
  try {
    const modulos = getModulosConfigurados();
    const esElegible = (m) => {
      if (!m.habilitado) return false;
      if (Array.isArray(bancoOpcional) && bancoOpcional.length > 0) {
        return bancoOpcional.some((p) => p.modulo === m.id);
      }
      return true;
    };

    if (hasLocalStorage()) {
      const rawLista = localStorage.getItem(MODULOS_SELECCIONADOS_STORAGE_KEY);
      if (rawLista) {
        const parsed = JSON.parse(rawLista);
        if (Array.isArray(parsed) && parsed.length > 0) {
          const validos = modulos
            .filter((m) => parsed.includes(m.id) && esElegible(m))
            .map((m) => m.id);
          if (validos.length > 0) return validos;
        }
      }

      const individual = localStorage.getItem(MODULO_STORAGE_KEY);
      if (individual) {
        const modInd = modulos.find((m) => m.id === individual && esElegible(m));
        if (modInd) return [modInd.id];
      }
    }

    const primero = modulos.find(esElegible) || modulos.find((m) => m.habilitado);
    return [primero?.id || MODULO_DEFAULT];
  } catch {
    return [MODULO_DEFAULT];
  }
}

export function saveModulosGuardados(moduloIds) {
  const modulos = getModulosConfigurados();
  const habilitadosSet = new Set(
    modulos.filter((m) => m.habilitado).map((m) => m.id)
  );
  const listaEntrada = Array.isArray(moduloIds) ? moduloIds : [moduloIds];
  const ordenadosValidos = modulos
    .map((m) => m.id)
    .filter((id) => listaEntrada.includes(id) && habilitadosSet.has(id));

  const finalIds =
    ordenadosValidos.length > 0
      ? ordenadosValidos
      : [modulos.find((m) => m.habilitado)?.id || MODULO_DEFAULT];

  if (hasLocalStorage()) {
    try {
      localStorage.setItem(
        MODULOS_SELECCIONADOS_STORAGE_KEY,
        JSON.stringify(finalIds)
      );
      localStorage.setItem(MODULO_STORAGE_KEY, finalIds[0]);
    } catch (e) {
      console.warn('No se pudieron guardar los módulos en localStorage:', e);
    }
  }
  return finalIds;
}

export function getModuloGuardado() {
  return getModulosGuardados()[0] || MODULO_DEFAULT;
}

export function saveModuloGuardado(moduloId) {
  return saveModulosGuardados([moduloId])[0];
}

// ── Normalizador universal de pregunta (compatible con esquema nuevo y legado/Supabase) ──
export function normalizarPregunta(raw, idxFallback = 0) {
  const temaFallback = TEMAS_COMPAT[idxFallback % TEMAS_COMPAT.length];
  const { moduloExtraido, temaExtraido, textoDato } = extraerModuloYDato(raw);

  const rawOpciones = Array.isArray(raw?.opciones) ? raw.opciones : [];
  const indiceCorrectaLegado =
    typeof raw?.correcta === 'number' ? raw.correcta : 0;

  let opcionesNormalizadas = rawOpciones.map((op, idx) => {
    if (op && typeof op === 'object' && 'texto' in op) {
      return {
        texto: String(op.texto ?? ''),
        esCorrecta: Boolean(op.esCorrecta),
      };
    }
    return {
      texto: String(op ?? ''),
      esCorrecta: idx === indiceCorrectaLegado,
    };
  });

  if (
    opcionesNormalizadas.length > 0 &&
    !opcionesNormalizadas.some((op) => op.esCorrecta)
  ) {
    const safeIdx =
      indiceCorrectaLegado >= 0 &&
      indiceCorrectaLegado < opcionesNormalizadas.length
        ? indiceCorrectaLegado
        : 0;
    opcionesNormalizadas = opcionesNormalizadas.map((op, idx) => ({
      ...op,
      esCorrecta: idx === safeIdx,
    }));
  }

  const idsConocidos = new Set(MODULOS.map((m) => m.id));
  const moduloValido = idsConocidos.has(moduloExtraido)
    ? moduloExtraido
    : MODULO_DEFAULT;

  return {
    id: raw?.id ?? Date.now() + idxFallback,
    modulo: moduloValido,
    emoji: raw?.emoji || temaFallback.emoji,
    tema: temaExtraido || temaFallback.name,
    pregunta: String(raw?.pregunta ?? ''),
    opciones: opcionesNormalizadas,
    datoExtra: textoDato,
    orden: typeof raw?.orden === 'number' ? raw.orden : idxFallback,
  };
}

// ── Algoritmo Fisher-Yates para mezcla aleatoria imparcial ──
export function fisherYatesShuffle(items) {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

// ── Filtra por 1, 2 o 3 módulos, reparte equitativamente, mezcla con Fisher-Yates y selecciona 10 preguntas sin repetir ──
export function seleccionarPreguntasPartida(
  bancoCompleto,
  moduloIdsOrSingle,
  cantidad = PREGUNTAS_POR_PARTIDA
) {
  const fuente =
    Array.isArray(bancoCompleto) && bancoCompleto.length > 0
      ? bancoCompleto.map((p, i) => normalizarPregunta(p, i))
      : PREGUNTAS_DEFAULT.map((p, i) => normalizarPregunta(p, i));

  const idsSolicitados = Array.isArray(moduloIdsOrSingle)
    ? moduloIdsOrSingle
    : [moduloIdsOrSingle || MODULO_DEFAULT];

  const vistosGlobalTexto = new Set();
  const vistosGlobalId = new Set();
  const bolsasPorModulo = [];

  for (const modId of idsSolicitados) {
    const candidatas = fuente.filter((p) => p.modulo === modId);
    const limpiasModulo = [];

    for (const p of candidatas) {
      const claveTexto = p.pregunta.trim().toLowerCase();
      if (!claveTexto) continue;
      if (!vistosGlobalId.has(p.id) && !vistosGlobalTexto.has(claveTexto)) {
        vistosGlobalId.add(p.id);
        vistosGlobalTexto.add(claveTexto);
        limpiasModulo.push(p);
      }
    }

    if (limpiasModulo.length > 0) {
      bolsasPorModulo.push(fisherYatesShuffle(limpiasModulo));
    }
  }

  if (bolsasPorModulo.length === 0) {
    return [];
  }

  const ordenBolsas = fisherYatesShuffle(bolsasPorModulo);
  const cursores = ordenBolsas.map(() => 0);
  const elegidas = [];

  while (elegidas.length < cantidad) {
    let agregoEnRonda = false;
    for (let b = 0; b < ordenBolsas.length && elegidas.length < cantidad; b += 1) {
      const bolsa = ordenBolsas[b];
      if (cursores[b] < bolsa.length) {
        elegidas.push(bolsa[cursores[b]]);
        cursores[b] += 1;
        agregoEnRonda = true;
      }
    }
    if (!agregoEnRonda) break;
  }

  const seleccionadas = fisherYatesShuffle(elegidas);

  const DEPENDE_DE_ORDEN_REGEX =
    /\b(?:todas|ninguna)\s+las\s+anteriores\b|\bambas\s+son\s+correctas\b|\b[a-c]\s+y\s+[b-d]\b/i;

  return seleccionadas.map((p) => {
    const mantenerOrden = p.opciones.some((o) =>
      DEPENDE_DE_ORDEN_REGEX.test(o.texto)
    );
    return {
      ...p,
      opciones: mantenerOrden ? p.opciones : fisherYatesShuffle(p.opciones),
    };
  });
}

// ── Lectura y escritura local con doble respaldo (localStorage + IndexedDB) ──
const leerLocalStorageSincrono = () => {
  if (!hasLocalStorage()) return null;
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved !== null) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed
          .filter((p) => !esFilaArchivada(p))
          .map((p, i) => normalizarPregunta(p, i));
      }
    }
    for (const oldKey of LEGACY_LOCAL_KEYS) {
      const legacyRaw = localStorage.getItem(oldKey);
      if (legacyRaw) {
        const parsedLegacy = JSON.parse(legacyRaw);
        if (Array.isArray(parsedLegacy) && parsedLegacy.length > 0) {
          return parsedLegacy
            .filter((p) => !esFilaArchivada(p))
            .map((p, i) => normalizarPregunta(p, i));
        }
      }
    }
  } catch (e) {
    console.warn('Error leyendo cache local de preguntas:', e);
  }
  return null;
};

const getLocales = () => {
  const locales = leerLocalStorageSincrono();
  if (locales !== null) return locales;
  return PREGUNTAS_DEFAULT.map((p, i) => normalizarPregunta(p, i));
};

async function getLocalesConRespaldoAsync() {
  const desdeLs = leerLocalStorageSincrono();
  if (desdeLs !== null) {
    return desdeLs;
  }

  // Si localStorage fue vaciado por el navegador de la tablet/celular, recuperar desde IndexedDB
  const snap = await leerSnapshotIndexedDB();
  if (snap && Array.isArray(snap.preguntas) && snap.preguntas.length > 0) {
    if (hasLocalStorage()) {
      try {
        if (snap.modulosConfigRaw && !localStorage.getItem(MODULOS_CONFIG_STORAGE_KEY)) {
          localStorage.setItem(MODULOS_CONFIG_STORAGE_KEY, snap.modulosConfigRaw);
        }
        if (snap.pendientesRaw && !localStorage.getItem(PENDING_MODULES_KEY)) {
          localStorage.setItem(PENDING_MODULES_KEY, snap.pendientesRaw);
        }
        localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(snap.preguntas));
      } catch {
        // ignore
      }
    }
    return snap.preguntas
      .filter((p) => !esFilaArchivada(p))
      .map((p, i) => normalizarPregunta(p, i));
  }

  return PREGUNTAS_DEFAULT.map((p, i) => normalizarPregunta(p, i));
}

const saveLocales = (preguntas) => {
  const normalizadas = (preguntas || [])
    .filter((p) => !esFilaArchivada(p))
    .map((p, i) => normalizarPregunta(p, i));
  if (hasLocalStorage()) {
    try {
      localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(normalizadas));
    } catch (e) {
      console.warn('Error guardando preguntas en localStorage:', e);
    }
  }
  // Espejo no bloqueante en IndexedDB
  guardarSnapshotIndexedDB(normalizadas);
  return normalizadas;
};

// Migrar bandera global antigua (`epas_preguntas_local_unsynced`) a la cola granular por módulo
function migrarBanderaGlobalPendienteSiExiste() {
  if (!hasLocalStorage()) return;
  try {
    if (localStorage.getItem(LEGACY_OVERRIDE_FLAG) === 'true') {
      const locales = leerLocalStorageSincrono();
      if (Array.isArray(locales) && locales.length > 0) {
        const modsPresentes = new Set(locales.map((p) => p.modulo));
        for (const modId of modsPresentes) {
          marcarModuloPendiente(modId, null);
        }
      }
      localStorage.removeItem(LEGACY_OVERRIDE_FLAG);
    }
  } catch {
    // ignore
  }
}

// ── Identificación de IDs reales de Supabase (enteros seriales o UUIDs) vs IDs temporales locales ──
function esIdDeSupabase(id) {
  if (
    typeof id === 'number' &&
    Number.isFinite(id) &&
    id > 0 &&
    id < 1000000000000
  ) {
    return true;
  }
  if (
    typeof id === 'string' &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)
  ) {
    return true;
  }
  return false;
}

// ── Serializadores en cascada para máxima compatibilidad con cualquier esquema de tabla `preguntas` en Supabase ──
function construirDatoConTags(preguntaNorm, metaModuloOpcional = null) {
  const temaSafe = (preguntaNorm.tema || 'Curiosidades').replace(/[\]|]/g, '');
  const metaPrefix = metaModuloOpcional
    ? `[modmeta_u:${encodeURIComponent(JSON.stringify(metaModuloOpcional))}] `
    : '';
  return `[mod:${preguntaNorm.modulo}|tema:${temaSafe}] ${metaPrefix}${preguntaNorm.datoExtra || ''}`.trim();
}

// Nivel 1: Esquema original exacto de 7 columnas del proyecto en Supabase:
// (emoji, tema, pregunta, opciones: string[], correcta: int, dato: text, orden: int)
function serializarParaSupabase7Columnas(
  preguntaNorm,
  orden,
  metaModuloOpcional = null
) {
  const idxCorrecta = Math.max(
    0,
    preguntaNorm.opciones.findIndex((o) => o.esCorrecta)
  );
  return {
    emoji: preguntaNorm.emoji || '💧',
    tema: preguntaNorm.tema || 'Curiosidades',
    pregunta: preguntaNorm.pregunta,
    opciones: preguntaNorm.opciones.map((o) => o.texto),
    correcta: idxCorrecta,
    dato: construirDatoConTags(preguntaNorm, metaModuloOpcional),
    orden: orden ?? preguntaNorm.orden ?? 0,
  };
}

// Nivel 2: Esquema de 6 columnas (por si `tema` no existe en la tabla `preguntas`)
function serializarParaSupabase6Columnas(
  preguntaNorm,
  orden,
  metaModuloOpcional = null
) {
  const fila = serializarParaSupabase7Columnas(
    preguntaNorm,
    orden,
    metaModuloOpcional
  );
  delete fila.tema;
  return fila;
}

// Nivel 3: Esquema extendido moderno (si se crearon columnas nativas `modulo` y `datoExtra`)
function serializarParaSupabaseExtendido(
  preguntaNorm,
  orden,
  metaModuloOpcional = null
) {
  return {
    modulo: preguntaNorm.modulo,
    emoji: preguntaNorm.emoji || '💧',
    tema: preguntaNorm.tema || 'Curiosidades',
    pregunta: preguntaNorm.pregunta,
    opciones: preguntaNorm.opciones,
    datoExtra: construirDatoConTags(preguntaNorm, metaModuloOpcional),
    orden: orden ?? preguntaNorm.orden ?? 0,
  };
}

// Inserta un lote en Supabase verificando con `.select()` que realmente se hayan persistido las filas
async function insertarLoteSupabase(
  listaNormalizada,
  ordenBase = 0,
  metaPorModuloOverride = null,
  columnasDetectadas = null
) {
  if (!supabase) return { ok: false, rows: [], error: 'Sin conexión a Supabase' };
  if (listaNormalizada.length === 0) return { ok: true, rows: [], error: null };

  // Adjuntamos la metadata vigente del módulo en todas las filas del lote (es ~180 bytes en `dato` TEXT y se limpia al leer),
  // garantizando que aunque se borre o edite la primera pregunta jamás se pierdan el título, explicación o habilitación del módulo.
  const cacheMetaModulo = {};
  const resolverMeta = (modId) => {
    if (!cacheMetaModulo[modId]) {
      const override =
        metaPorModuloOverride && metaPorModuloOverride[modId]
          ? metaPorModuloOverride[modId]
          : null;
      cacheMetaModulo[modId] = obtenerMetaActualParaTag(modId, override);
    }
    return cacheMetaModulo[modId];
  };

  // Si conocemos las columnas reales de la tabla `preguntas` en Supabase, armamos el payload exacto
  if (Array.isArray(columnasDetectadas) && columnasDetectadas.length > 0) {
    const colsSet = new Set(columnasDetectadas);
    const usarExtendido =
      colsSet.has('modulo') && colsSet.has('datoExtra') && !colsSet.has('dato');

    const payloadExacto = listaNormalizada.map((norm, idx) => {
      const base = usarExtendido
        ? serializarParaSupabaseExtendido(
            norm,
            ordenBase + idx,
            resolverMeta(norm.modulo)
          )
        : serializarParaSupabase7Columnas(
            norm,
            ordenBase + idx,
            resolverMeta(norm.modulo)
          );
      const filtrado = {};
      for (const [k, v] of Object.entries(base)) {
        if (colsSet.has(k)) filtrado[k] = v;
      }
      return filtrado;
    });

    const resExacto = await supabase
      .from('preguntas')
      .insert(payloadExacto)
      .select();

    if (!resExacto.error && Array.isArray(resExacto.data) && resExacto.data.length > 0) {
      ultimaSincronizacionExitosaTs = Date.now();
      return { ok: true, rows: resExacto.data, error: null };
    }
    const errExacto =
      resExacto.error?.message ||
      'Supabase no devolvió filas al insertar (verificar política RLS de INSERT/SELECT en tabla preguntas)';
    console.error('Error al insertar lote (columnas exactas):', errExacto);
    return { ok: false, rows: [], error: errExacto };
  }

  // Intento 1: 6 columnas base garantizadas (`emoji, pregunta, opciones, correcta, dato, orden`)
  const payload6Cols = listaNormalizada.map((norm, idx) =>
    serializarParaSupabase6Columnas(
      norm,
      ordenBase + idx,
      resolverMeta(norm.modulo)
    )
  );

  const res6 = await supabase.from('preguntas').insert(payload6Cols).select();
  if (!res6.error && Array.isArray(res6.data) && res6.data.length > 0) {
    ultimaSincronizacionExitosaTs = Date.now();
    return { ok: true, rows: res6.data, error: null };
  }

  // Intento 2: 7 columnas con `tema`
  const payload7Cols = listaNormalizada.map((norm, idx) =>
    serializarParaSupabase7Columnas(
      norm,
      ordenBase + idx,
      resolverMeta(norm.modulo)
    )
  );

  const res7 = await supabase.from('preguntas').insert(payload7Cols).select();
  if (!res7.error && Array.isArray(res7.data) && res7.data.length > 0) {
    ultimaSincronizacionExitosaTs = Date.now();
    return { ok: true, rows: res7.data, error: null };
  }

  // Intento 3: Esquema extendido (`modulo, emoji, tema, pregunta, opciones, datoExtra, orden`)
  const payloadExt = listaNormalizada.map((norm, idx) =>
    serializarParaSupabaseExtendido(
      norm,
      ordenBase + idx,
      resolverMeta(norm.modulo)
    )
  );

  const resExt = await supabase.from('preguntas').insert(payloadExt).select();
  if (!resExt.error && Array.isArray(resExt.data) && resExt.data.length > 0) {
    ultimaSincronizacionExitosaTs = Date.now();
    return { ok: true, rows: resExt.data, error: null };
  }

  const msgError =
    res6.error?.message ||
    res7.error?.message ||
    resExt.error?.message ||
    'Supabase no devolvió filas insertadas (verificar permisos RLS en tabla preguntas)';
  console.error('Error al insertar lote en Supabase:', msgError);
  return { ok: false, rows: [], error: msgError };
}

// Elimina filas antiguas en Supabase por ID; si RLS impide DELETE pero permite UPDATE, las marca como archivadas
async function eliminarOArchivarFilasSupabase(ids) {
  if (!supabase || !Array.isArray(ids) || ids.length === 0) return true;
  const idsValidos = ids.filter(esIdDeSupabase);
  if (idsValidos.length === 0) return true;

  try {
    const { data: deletedRows, error } = await supabase
      .from('preguntas')
      .delete()
      .in('id', idsValidos)
      .select();

    const borradosSet = new Set((deletedRows || []).map((r) => String(r.id)));
    const restantes = idsValidos.filter((id) => !borradosSet.has(String(id)));

    if (!error && restantes.length === 0) {
      return true;
    }

    // Respaldo: si RLS bloqueó DELETE (0 filas borradas), archivar vía UPDATE para que no reaparezcan duplicadas
    if (restantes.length > 0) {
      const { data: archivadas1 } = await supabase
        .from('preguntas')
        .update({ dato: '[mod:__archivado__]' })
        .in('id', restantes)
        .select();

      if (Array.isArray(archivadas1) && archivadas1.length === restantes.length) {
        return true;
      }

      const { data: archivadas2 } = await supabase
        .from('preguntas')
        .update({ modulo: '__archivado__', datoExtra: '[mod:__archivado__]' })
        .in('id', restantes)
        .select();

      return (
        Array.isArray(archivadas2) && archivadas2.length === restantes.length
      );
    }
  } catch (e) {
    console.error('Error eliminando filas antiguas en Supabase:', e);
  }
  return false;
}

// Actualiza una fila individual en Supabase probando los 3 esquemas con `.select()`
async function actualizarFilaSupabase(id, normalizada, metaOverride = null) {
  if (!supabase || !esIdDeSupabase(id)) return false;
  const meta = obtenerMetaActualParaTag(normalizada.modulo, metaOverride);

  const p7 = serializarParaSupabase7Columnas(normalizada, normalizada.orden, meta);
  delete p7.orden;
  let { data: rows, error } = await supabase
    .from('preguntas')
    .update(p7)
    .eq('id', id)
    .select();

  if (!error && Array.isArray(rows) && rows.length > 0) {
    ultimaSincronizacionExitosaTs = Date.now();
    return true;
  }

  const p6 = serializarParaSupabase6Columnas(normalizada, normalizada.orden, meta);
  delete p6.orden;
  const res6 = await supabase
    .from('preguntas')
    .update(p6)
    .eq('id', id)
    .select();
  if (!res6.error && Array.isArray(res6.data) && res6.data.length > 0) {
    ultimaSincronizacionExitosaTs = Date.now();
    return true;
  }

  const pExt = serializarParaSupabaseExtendido(normalizada, normalizada.orden, meta);
  delete pExt.orden;
  const resExt = await supabase
    .from('preguntas')
    .update(pExt)
    .eq('id', id)
    .select();
  if (!resExt.error && Array.isArray(resExt.data) && resExt.data.length > 0) {
    ultimaSincronizacionExitosaTs = Date.now();
    return true;
  }

  return false;
}

// ── Sincronizador automático de módulos pendientes hacia Supabase (no destructivo) ──
let promesaSincronizacionEnCurso = null;

export async function sincronizarModulosPendientes() {
  if (!supabase) return { ok: false, sincronizados: [], pendientes: Object.keys(leerModulosPendientes()) };
  if (promesaSincronizacionEnCurso) return promesaSincronizacionEnCurso;

  promesaSincronizacionEnCurso = (async () => {
    migrarBanderaGlobalPendienteSiExiste();
    const mapaPendientes = leerModulosPendientes();
    const modulosIds = Object.keys(mapaPendientes);
    if (modulosIds.length === 0) {
      return { ok: true, sincronizados: [], pendientes: [] };
    }

    const locales = await getLocalesConRespaldoAsync();
    const sincronizados = [];
    let ultimoErrorDetectado = null;

    try {
      const { data: remotasCrudas, error: errSelect } = await supabase
        .from('preguntas')
        .select('*')
        .order('orden', { ascending: true });

      if (errSelect || !Array.isArray(remotasCrudas)) {
        const msg =
          errSelect?.message ||
          'No se pudo leer la tabla preguntas en Supabase (verificar conexión o permisos RLS)';
        registrarErrorNube(msg);
        return {
          ok: false,
          sincronizados: [],
          pendientes: Object.keys(leerModulosPendientes()),
          error: msg,
        };
      }

      const remotasActivas = remotasCrudas.filter((r) => !esFilaArchivada(r));
      const columnasDetectadas =
        remotasCrudas.length > 0 ? Object.keys(remotasCrudas[0]) : null;
      let maxOrden = remotasCrudas.reduce(
        (max, r) => Math.max(max, typeof r.orden === 'number' ? r.orden : 0),
        -1
      );

      for (const modId of modulosIds) {
        const preguntasLocalesMod = locales.filter((p) => p.modulo === modId);
        const idsRemotosViejos = remotasActivas
          .filter((raw, idx) => {
            const { moduloExtraido } = extraerModuloYDato(raw, false);
            const modNorm = MODULOS.some((m) => m.id === moduloExtraido)
              ? moduloExtraido
              : MODULO_DEFAULT;
            void idx;
            return modNorm === modId;
          })
          .map((raw) => raw.id)
          .filter(esIdDeSupabase);

        if (preguntasLocalesMod.length > 0) {
          // 1° Insertar primero las preguntas nuevas antes de borrar las anteriores
          const resIns = await insertarLoteSupabase(
            preguntasLocalesMod,
            maxOrden + 1,
            null,
            columnasDetectadas
          );
          if (!resIns.ok) {
            ultimoErrorDetectado = resIns.error;
            marcarModuloPendiente(modId, resIns.error);
            continue;
          }
          maxOrden += preguntasLocalesMod.length;

          // 2° Solo tras confirmar la inserción, eliminar/archivar las anteriores del módulo
          if (idsRemotosViejos.length > 0) {
            await eliminarOArchivarFilasSupabase(idsRemotosViejos);
          }
          limpiarModuloPendiente(modId);
          sincronizados.push(modId);
        } else {
          // El administrador vació intencionalmente este módulo
          const okDel = await eliminarOArchivarFilasSupabase(idsRemotosViejos);
          if (okDel) {
            limpiarModuloPendiente(modId);
            sincronizados.push(modId);
          } else {
            ultimoErrorDetectado =
              'Supabase rechazó el borrado de preguntas (verificar política DELETE/UPDATE en RLS)';
            marcarModuloPendiente(modId, ultimoErrorDetectado);
          }
        }
      }
    } catch (e) {
      console.error('Error sincronizando módulos pendientes:', e);
      ultimoErrorDetectado = e?.message || 'Error de red al conectar con Supabase';
      registrarErrorNube(ultimoErrorDetectado);
    }

    const restantes = Object.keys(leerModulosPendientes());
    return {
      ok: restantes.length === 0,
      sincronizados,
      pendientes: restantes,
      error: ultimoErrorDetectado,
    };
  })();

  try {
    return await promesaSincronizacionEnCurso;
  } finally {
    promesaSincronizacionEnCurso = null;
  }
}

// ── Persistir cambios de título, descripción o habilitación de un módulo también en Supabase ──
export async function guardarMetaModuloEnNube(moduloId, cambiosMeta) {
  const actualizados = saveModuloMeta(moduloId, cambiosMeta);
  const locales = getLocales();
  // Actualizar snapshot en IndexedDB con la nueva configuración de módulos
  guardarSnapshotIndexedDB(locales);

  if (!supabase) return actualizados;

  try {
    const { data: remotas } = await supabase
      .from('preguntas')
      .select('*')
      .order('orden', { ascending: true });

    if (Array.isArray(remotas) && remotas.length > 0) {
      const filasModulo = remotas
        .filter((r) => !esFilaArchivada(r))
        .filter((raw) => {
          const { moduloExtraido } = extraerModuloYDato(raw, false);
          const modNorm = MODULOS.some((m) => m.id === moduloExtraido)
            ? moduloExtraido
            : MODULO_DEFAULT;
          return modNorm === moduloId;
        });

      if (filasModulo.length > 0) {
        const primera = filasModulo[0];
        const normPrimera = normalizarPregunta(primera, 0);
        await actualizarFilaSupabase(primera.id, normPrimera);
      }
    }
  } catch (e) {
    console.warn('No se pudo replicar metadata del módulo en Supabase:', e);
  }

  return actualizados;
}

// ── Obtener todas las preguntas (combina Supabase con cualquier módulo local pendiente sin perder datos) ──
export async function getPreguntas() {
  migrarBanderaGlobalPendienteSiExiste();
  const locales = await getLocalesConRespaldoAsync();

  if (!supabase) return locales;

  // Si existen módulos pendientes de sincronizar, intentar subirlos ahora mismo
  if (Object.keys(leerModulosPendientes()).length > 0) {
    await sincronizarModulosPendientes();
  }

  try {
    const { data, error } = await supabase
      .from('preguntas')
      .select('*')
      .order('orden', { ascending: true });

    if (error || !data) {
      console.warn('Usando respaldo local por error en Supabase:', error?.message);
      return locales;
    }

    const activasRemotas = data.filter((r) => !esFilaArchivada(r));
    const pendientes = leerModulosPendientes();
    const idsModulosPendientes = new Set(Object.keys(pendientes));

    if (activasRemotas.length === 0 && idsModulosPendientes.size === 0) {
      return locales;
    }

    const normalizadasRemotas = activasRemotas.map((p, i) =>
      normalizarPregunta(p, i)
    );
    ultimaSincronizacionExitosaTs = Date.now();

    // Si algún módulo puntual aún quedó pendiente (ej. sin red o RLS), conservar sus preguntas locales intactas
    // sin perder las preguntas de los demás módulos que sí están en Supabase.
    if (idsModulosPendientes.size > 0) {
      const remotasDeModulosSincronizados = normalizadasRemotas.filter(
        (p) => !idsModulosPendientes.has(p.modulo)
      );
      const localesDeModulosPendientes = locales.filter((p) =>
        idsModulosPendientes.has(p.modulo)
      );
      const fusionadas = [
        ...remotasDeModulosSincronizados,
        ...localesDeModulosPendientes,
      ].map((p, idx) => ({ ...p, orden: idx }));
      return saveLocales(fusionadas);
    }

    return saveLocales(normalizadasRemotas);
  } catch {
    return locales;
  }
}

// ── Añadir pregunta a un módulo ──
export async function addPregunta(nueva) {
  const normalizada = normalizarPregunta(nueva);
  const localesPrevias = await getLocalesConRespaldoAsync();

  // Al agregar una pregunta a un módulo, asegurar que quede habilitado
  saveModuloMeta(normalizada.modulo, { habilitado: true });

  // Guardar primero en local + IndexedDB como red de seguridad inmediata
  const conIdLocal = {
    ...normalizada,
    id: Date.now() + Math.floor(Math.random() * 1000),
    orden: localesPrevias.length,
  };
  const bancoLocalActualizado = saveLocales([...localesPrevias, conIdLocal]);

  if (supabase) {
    try {
      const { data: actuales } = await supabase
        .from('preguntas')
        .select('orden');
      const maxOrden =
        actuales?.reduce((max, p) => Math.max(max, p.orden || 0), -1) ?? -1;

      const res = await insertarLoteSupabase([normalizada], maxOrden + 1);
      if (res.ok) {
        limpiarModuloPendiente(normalizada.modulo);
        return getPreguntas();
      }
      marcarModuloPendiente(normalizada.modulo, res.error);
    } catch (e) {
      console.error(e);
      marcarModuloPendiente(normalizada.modulo, e?.message || 'Error de red');
    }
  }

  return bancoLocalActualizado;
}

// ── Importar / cargar lote de preguntas en un módulo específico (modo: 'agregar' | 'reemplazar') ──
// Operación NO DESTRUCTIVA: guarda de inmediato en localStorage + IndexedDB, inserta primero las nuevas en Supabase
// y recién después elimina las anteriores del módulo si corresponde.
export async function importarPreguntasEnModulo(
  moduloId,
  nuevasPreguntas,
  modo = 'agregar',
  metaModuloOpcional = null
) {
  const cambiosMeta = metaModuloOpcional
    ? { ...metaModuloOpcional, habilitado: true }
    : nuevasPreguntas.length > 0
      ? { habilitado: true }
      : null;

  if (cambiosMeta) {
    saveModuloMeta(moduloId, cambiosMeta);
  }

  const loteNormalizado = nuevasPreguntas.map((p, i) =>
    normalizarPregunta({ ...p, modulo: moduloId }, i)
  );

  // 1° Persistir inmediatamente el estado completo en localStorage + IndexedDB antes de cualquier llamada de red
  const localesActuales = await getLocalesConRespaldoAsync();
  const baseLocal =
    modo === 'reemplazar'
      ? localesActuales.filter((p) => p.modulo !== moduloId)
      : localesActuales;
  const loteConIdsLocales = loteNormalizado.map((p, idx) => ({
    ...p,
    id: Date.now() + idx,
    orden: baseLocal.length + idx,
  }));
  const bancoLocalSeguro = saveLocales([...baseLocal, ...loteConIdsLocales]);

  // 2° Persistir en Supabase de forma atómica (insertar nuevas -> verificar -> recién ahí borrar antiguas del módulo)
  if (supabase) {
    try {
      const { data: remotasCrudas, error: errSelect } = await supabase
        .from('preguntas')
        .select('*')
        .order('orden', { ascending: true });

      if (errSelect || !Array.isArray(remotasCrudas)) {
        marcarModuloPendiente(
          moduloId,
          errSelect?.message || 'No se pudo conectar con Supabase'
        );
        return bancoLocalSeguro;
      }

      const columnasDetectadas =
        remotasCrudas.length > 0 ? Object.keys(remotasCrudas[0]) : null;
      const maxOrden = remotasCrudas.reduce(
        (max, p) => Math.max(max, typeof p.orden === 'number' ? p.orden : 0),
        -1
      );

      const idsAntiguosModulo =
        modo === 'reemplazar'
          ? remotasCrudas
              .filter((r) => !esFilaArchivada(r))
              .filter((raw) => {
                const { moduloExtraido } = extraerModuloYDato(raw, false);
                const modNorm = MODULOS.some((m) => m.id === moduloExtraido)
                  ? moduloExtraido
                  : MODULO_DEFAULT;
                return modNorm === moduloId;
              })
              .map((raw) => raw.id)
              .filter(esIdDeSupabase)
          : [];

      const resInsert = await insertarLoteSupabase(
        loteNormalizado,
        maxOrden + 1,
        cambiosMeta ? { [moduloId]: cambiosMeta } : null,
        columnasDetectadas
      );

      if (!resInsert.ok) {
        // Las preguntas nuevas quedan resguardadas en local + IndexedDB y las viejas de Supabase no se destruyeron
        marcarModuloPendiente(moduloId, resInsert.error);
        return bancoLocalSeguro;
      }

      if (idsAntiguosModulo.length > 0) {
        await eliminarOArchivarFilasSupabase(idsAntiguosModulo);
      }

      limpiarModuloPendiente(moduloId);
      return getPreguntas();
    } catch (e) {
      console.error('Error importando módulo en Supabase:', e);
      marcarModuloPendiente(moduloId, e?.message || 'Error de red');
    }
  }

  return bancoLocalSeguro;
}

// ── Vaciar únicamente las preguntas de un módulo específico ──
export async function clearPreguntasModulo(moduloId) {
  const localesActuales = await getLocalesConRespaldoAsync();
  const localesRestantes = saveLocales(
    localesActuales.filter((p) => p.modulo !== moduloId)
  );

  if (supabase) {
    try {
      const { data, error } = await supabase.from('preguntas').select('*');
      if (error || !Array.isArray(data)) {
        marcarModuloPendiente(moduloId, error?.message || 'Error consultando Supabase');
        return localesRestantes;
      }

      const idsDelModulo = data
        .filter((r) => !esFilaArchivada(r))
        .filter((raw) => {
          const { moduloExtraido } = extraerModuloYDato(raw, false);
          const modNorm = MODULOS.some((m) => m.id === moduloExtraido)
            ? moduloExtraido
            : MODULO_DEFAULT;
          return modNorm === moduloId;
        })
        .map((r) => r.id)
        .filter(esIdDeSupabase);

      if (idsDelModulo.length > 0) {
        const okDel = await eliminarOArchivarFilasSupabase(idsDelModulo);
        if (!okDel) {
          marcarModuloPendiente(
            moduloId,
            'Supabase rechazó el borrado (verificar política DELETE/UPDATE en RLS)'
          );
          return localesRestantes;
        }
      }
      limpiarModuloPendiente(moduloId);
    } catch (e) {
      console.error(e);
      marcarModuloPendiente(moduloId, e?.message || 'Error de red');
    }
  }

  return localesRestantes;
}

// ── Restaurar preguntas base únicamente de un módulo específico ──
export async function restaurarPreguntasModulo(moduloId) {
  const baseModulo = PREGUNTAS_DEFAULT.filter((p) => p.modulo === moduloId);
  const metaDefault = MODULOS.find((m) => m.id === moduloId);
  const metaRestore = metaDefault
    ? {
        titulo: metaDefault.titulo,
        publico: metaDefault.publico,
        descripcion: metaDefault.descripcion,
        icono: metaDefault.icono,
        habilitado: true,
      }
    : null;
  return importarPreguntasEnModulo(moduloId, baseModulo, 'reemplazar', metaRestore);
}

// ── Actualizar pregunta ──
export async function updatePregunta(id, cambios) {
  const normalizada = normalizarPregunta({ ...cambios, id });
  const localesPrevias = await getLocalesConRespaldoAsync();
  const bancoLocalActualizado = saveLocales(
    localesPrevias.map((p) =>
      p.id === id ? { ...normalizada, orden: p.orden } : p
    )
  );

  if (supabase && esIdDeSupabase(id)) {
    try {
      const ok = await actualizarFilaSupabase(id, normalizada);
      if (ok) {
        limpiarModuloPendiente(normalizada.modulo);
        return getPreguntas();
      }
      marcarModuloPendiente(
        normalizada.modulo,
        'No se pudo actualizar la pregunta en Supabase'
      );
    } catch (e) {
      console.error(e);
      marcarModuloPendiente(normalizada.modulo, e?.message || 'Error de red');
    }
  } else if (supabase) {
    marcarModuloPendiente(normalizada.modulo, null);
    await sincronizarModulosPendientes();
    return getPreguntas();
  }

  return bancoLocalActualizado;
}

// ── Eliminar pregunta ──
export async function deletePregunta(id) {
  const localesPrevias = await getLocalesConRespaldoAsync();
  const objetivo = localesPrevias.find((p) => p.id === id);
  const bancoLocalActualizado = saveLocales(
    localesPrevias.filter((p) => p.id !== id)
  );

  if (supabase && esIdDeSupabase(id)) {
    try {
      const ok = await eliminarOArchivarFilasSupabase([id]);
      if (ok) {
        return getPreguntas();
      }
      if (objetivo?.modulo) {
        marcarModuloPendiente(
          objetivo.modulo,
          'No se pudo eliminar la pregunta en Supabase'
        );
      }
    } catch (e) {
      console.error(e);
      if (objetivo?.modulo) {
        marcarModuloPendiente(objetivo.modulo, e?.message || 'Error de red');
      }
    }
  }

  return bancoLocalActualizado;
}

// ── Reordenar pregunta dentro de su módulo ──
export async function reorderPregunta(id, direccion, moduloId = null) {
  const preguntas = await getPreguntas();
  const sublista = moduloId
    ? preguntas.filter((p) => p.modulo === moduloId)
    : preguntas;

  const subIdx = sublista.findIndex((p) => p.id === id);
  if (subIdx === -1) return preguntas;

  const targetSubIdx = direccion === 'up' ? subIdx - 1 : subIdx + 1;
  if (targetSubIdx < 0 || targetSubIdx >= sublista.length) return preguntas;

  const idA = sublista[subIdx].id;
  const idB = sublista[targetSubIdx].id;

  const idxGlobalA = preguntas.findIndex((p) => p.id === idA);
  const idxGlobalB = preguntas.findIndex((p) => p.id === idB);

  const nuevas = [...preguntas];
  [nuevas[idxGlobalA], nuevas[idxGlobalB]] = [
    nuevas[idxGlobalB],
    nuevas[idxGlobalA],
  ];

  const final = nuevas.map((p, i) => ({ ...p, orden: i }));
  const guardadasLocal = saveLocales(final);

  if (supabase) {
    try {
      for (const p of [final[idxGlobalA], final[idxGlobalB]]) {
        if (esIdDeSupabase(p.id)) {
          await supabase
            .from('preguntas')
            .update({ orden: p.orden })
            .eq('id', p.id);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }

  return guardadasLocal;
}

// ── Restaurar todas las predeterminadas ──
export async function resetPreguntas() {
  const normalizadas = PREGUNTAS_DEFAULT.map((p, i) =>
    normalizarPregunta(p, i)
  );

  if (hasLocalStorage()) {
    try {
      localStorage.removeItem(MODULOS_CONFIG_STORAGE_KEY);
      localStorage.removeItem(PENDING_MODULES_KEY);
      localStorage.removeItem(LAST_SYNC_ERROR_KEY);
    } catch {
      // ignore
    }
  }

  if (supabase) {
    try {
      const { data: existentes } = await supabase.from('preguntas').select('id');
      const idsViejos = (existentes || []).map((r) => r.id).filter(esIdDeSupabase);
      const res = await insertarLoteSupabase(normalizadas, 0);
      if (res.ok && idsViejos.length > 0) {
        await eliminarOArchivarFilasSupabase(idsViejos);
      }
    } catch (e) {
      console.error(e);
    }
  }

  return saveLocales(normalizadas);
}

// ── Exportar e importar respaldo completo JSON (los 3 módulos + explicaciones + todas las preguntas) ──
export async function exportarRespaldoCompleto() {
  const preguntas = await getPreguntas();
  const modulos = getModulosConfigurados();
  return {
    version: 2,
    fechaExportacion: new Date().toISOString(),
    modulos: modulos.map((m) => ({
      id: m.id,
      numero: m.numero,
      titulo: m.titulo,
      publico: m.publico,
      descripcion: m.descripcion,
      icono: m.icono,
      habilitado: m.habilitado,
    })),
    preguntas: preguntas.map((p, idx) => ({
      modulo: p.modulo,
      emoji: p.emoji,
      tema: p.tema,
      pregunta: p.pregunta,
      opciones: p.opciones,
      datoExtra: p.datoExtra,
      orden: idx,
    })),
  };
}

export async function importarRespaldoCompleto(respaldo) {
  if (!respaldo || !Array.isArray(respaldo.preguntas)) {
    throw new Error('El archivo de respaldo no contiene una lista válida de preguntas.');
  }

  if (Array.isArray(respaldo.modulos)) {
    for (const m of respaldo.modulos) {
      if (m?.id && MODULOS.some((base) => base.id === m.id)) {
        saveModuloMeta(m.id, {
          titulo: m.titulo,
          publico: m.publico,
          descripcion: m.descripcion,
          icono: m.icono,
          habilitado: Boolean(m.habilitado),
        });
      }
    }
  }

  const normalizadas = respaldo.preguntas.map((p, i) => normalizarPregunta(p, i));
  saveLocales(normalizadas);

  for (const mod of MODULOS) {
    marcarModuloPendiente(mod.id, null);
  }

  if (supabase) {
    await sincronizarModulosPendientes();
    return getPreguntas();
  }

  return normalizadas;
}

// ── Registro y lectura de participaciones (Nombre + Correo + Puntaje + Tiempo + Módulo Jugado) ──
const PARTICIPACIONES_LOCAL_KEY = 'epas_participaciones_locales_v1';
const EMAIL_TAG_REGEX = /\s*\[email:([^\]]+)\]/i;
const TIME_TAG_REGEX = /\s*\[t:([0-9]+(?:\.[0-9]+)?)\]/i;
const MOD_JUGADO_TAG_REGEX = /\s*\[mj:([^\]]+)\]/i;

export function normalizarParticipacion(raw) {
  let rawNombre = String(raw?.nombre ?? 'Anónimo');
  const matchEmail = rawNombre.match(EMAIL_TAG_REGEX);
  const matchTime = rawNombre.match(TIME_TAG_REGEX);
  const matchMod = rawNombre.match(MOD_JUGADO_TAG_REGEX);

  rawNombre = rawNombre
    .replace(EMAIL_TAG_REGEX, '')
    .replace(TIME_TAG_REGEX, '')
    .replace(MOD_JUGADO_TAG_REGEX, '')
    .trim();

  const nombreLimpio = rawNombre || 'Anónimo';
  const emailExtraido = String(
    raw?.email ?? raw?.correo ?? (matchEmail ? matchEmail[1] : '')
  ).trim();

  const moduloJugadoExtraido = String(
    raw?.modulo_jugado ?? (matchMod ? matchMod[1] : '')
  ).trim();

  const tiempoTag = matchTime ? parseFloat(matchTime[1]) : NaN;
  const tiempoCol =
    raw?.tiempo_total !== null && raw?.tiempo_total !== undefined
      ? Number(raw.tiempo_total)
      : NaN;

  const tiempoFinal =
    Number.isFinite(tiempoTag) && tiempoTag > 0
      ? tiempoTag
      : Number.isFinite(tiempoCol) && tiempoCol > 0
        ? tiempoCol
        : null;

  return {
    ...raw,
    puntaje: Number(raw?.puntaje ?? 0),
    total: Number(raw?.total ?? 10),
    nombre: nombreLimpio,
    email: emailExtraido,
    tiempo_total: tiempoFinal,
    modulo_jugado: moduloJugadoExtraido || 'General',
  };
}

// Comparador oficial del Ranking:
// 1° Mayor cantidad de preguntas correctas (`puntaje` descendente)
// 2° A igualdad de preguntas correctas, menor tiempo empleado (`tiempo_total` ascendente)
// 3° A igualdad exacta de aciertos y tiempo, quien lo registró primero
export function compararParaRanking(a, b) {
  const aciertosA = Number(a?.puntaje ?? 0);
  const aciertosB = Number(b?.puntaje ?? 0);
  if (aciertosB !== aciertosA) {
    return aciertosB - aciertosA;
  }

  const tA = Number(a?.tiempo_total);
  const tB = Number(b?.tiempo_total);
  const tiempoValidoA =
    Number.isFinite(tA) && tA > 0 ? tA : Number.POSITIVE_INFINITY;
  const tiempoValidoB =
    Number.isFinite(tB) && tB > 0 ? tB : Number.POSITIVE_INFINITY;

  if (tiempoValidoA !== tiempoValidoB) {
    return tiempoValidoA - tiempoValidoB;
  }

  const fechaA = a?.fecha ? new Date(a.fecha).getTime() : 0;
  const fechaB = b?.fecha ? new Date(b.fecha).getTime() : 0;
  return fechaA - fechaB;
}

function guardarParticipacionLocal(registro) {
  if (!hasLocalStorage()) return;
  try {
    const raw = localStorage.getItem(PARTICIPACIONES_LOCAL_KEY);
    const lista = raw ? JSON.parse(raw) : [];
    const nueva = [
      {
        id: Date.now(),
        fecha: new Date().toISOString(),
        ...registro,
      },
      ...(Array.isArray(lista) ? lista : []),
    ];
    localStorage.setItem(PARTICIPACIONES_LOCAL_KEY, JSON.stringify(nueva));
  } catch (e) {
    console.warn('No se pudo guardar participación local:', e);
  }
}

function leerParticipacionesLocales() {
  if (!hasLocalStorage()) return [];
  try {
    const raw = localStorage.getItem(PARTICIPACIONES_LOCAL_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed.map(normalizarParticipacion) : [];
  } catch {
    return [];
  }
}

export async function registrarParticipacion({
  nombre,
  email,
  puntaje,
  total,
  tiempo_total,
  modulo_jugado,
}) {
  const nombreClean = (nombre || 'Anónimo').trim();
  const emailClean = (email || '').trim().toLowerCase();
  const moduloClean = String(modulo_jugado || 'Módulo 1')
    .replace(/[\]]/g, '')
    .trim();
  const tiempoPreciso =
    Number.isFinite(Number(tiempo_total)) && Number(tiempo_total) > 0
      ? Math.round(Number(tiempo_total) * 10) / 10
      : 1;
  // Entero compatible si la columna `tiempo_total` en PostgreSQL es INTEGER (int4)
  const tiempoEnteroCol = Math.max(1, Math.round(tiempoPreciso));

  const registroNormalizadoLocal = {
    id: `local-${Date.now()}`,
    nombre: nombreClean,
    email: emailClean,
    puntaje: Number(puntaje ?? 0),
    total: Number(total ?? 10),
    tiempo_total: tiempoPreciso,
    modulo_jugado: moduloClean,
    fecha: new Date().toISOString(),
  };

  if (!supabase) {
    guardarParticipacionLocal(registroNormalizadoLocal);
    return registroNormalizadoLocal;
  }

  const tagsCompletos = [
    emailClean ? `[email:${emailClean}]` : '',
    `[t:${tiempoPreciso}]`,
    moduloClean ? `[mj:${moduloClean}]` : '',
  ]
    .filter(Boolean)
    .join('');
  const nombreConTags = `${nombreClean} ${tagsCompletos}`.trim();
  const nombreSinEmailTag =
    `${nombreClean} [t:${tiempoPreciso}]${moduloClean ? `[mj:${moduloClean}]` : ''}`.trim();

  try {
    // Intento 1: si la tabla `participaciones` tiene columna nativa `email` y `tiempo_total`
    let { data: inserted, error } = await supabase
      .from('participaciones')
      .insert([
        {
          nombre: nombreSinEmailTag,
          email: emailClean,
          puntaje,
          total,
          tiempo_total: tiempoEnteroCol,
        },
      ])
      .select();

    // Intento 2: sin columna `email` (preserva correo, tiempo con décimas y módulo jugado en tags)
    if (error) {
      ({ data: inserted, error } = await supabase
        .from('participaciones')
        .insert([
          {
            nombre: nombreConTags,
            puntaje,
            total,
            tiempo_total: tiempoEnteroCol,
          },
        ])
        .select());
    }

    // Intento 3: si tampoco existiera la columna `tiempo_total` en Supabase
    if (error) {
      ({ data: inserted, error } = await supabase
        .from('participaciones')
        .insert([
          {
            nombre: nombreConTags,
            puntaje,
            total,
          },
        ])
        .select());
    }

    if (error) {
      console.error('Error guardando participación en Supabase:', error.message);
      guardarParticipacionLocal(registroNormalizadoLocal);
      return registroNormalizadoLocal;
    }

    if (Array.isArray(inserted) && inserted[0]) {
      return normalizarParticipacion(inserted[0]);
    }
    return registroNormalizadoLocal;
  } catch (e) {
    console.error('Fallo red al registrar participación:', e);
    guardarParticipacionLocal(registroNormalizadoLocal);
    return registroNormalizadoLocal;
  }
}

// ── Obtener estadísticas de participaciones ──
export async function getEstadisticas() {
  const construirResumen = (filasCrudas) => {
    if (!filasCrudas || filasCrudas.length === 0) {
      return {
        total: 0,
        conEmail: 0,
        promedio: 0,
        ranking: [],
        recientes: [],
        todas: [],
      };
    }

    const normalizadas = filasCrudas.map(normalizarParticipacion);
    const total = normalizadas.length;
    const conEmail = normalizadas.filter((p) => Boolean(p.email)).length;
    const sumaPuntajes = normalizadas.reduce(
      (acc, p) => acc + p.puntaje / (p.total || 10),
      0
    );
    const promedio = total > 0 ? Math.round((sumaPuntajes / total) * 100) : 0;

    const ranking = [...normalizadas]
      .sort(compararParaRanking)
      .slice(0, 10);

    const rankingCompleto = [...normalizadas].sort(compararParaRanking);

    return {
      total,
      conEmail,
      promedio,
      ranking,
      rankingCompleto,
      recientes: normalizadas.slice(0, 50),
      todas: normalizadas,
    };
  };

  if (!supabase) {
    return construirResumen(leerParticipacionesLocales());
  }

  try {
    const { data, error } = await supabase
      .from('participaciones')
      .select('*')
      .order('fecha', { ascending: false });

    if (error || !data) {
      return construirResumen(leerParticipacionesLocales());
    }

    return construirResumen(data);
  } catch (e) {
    console.error('Error al obtener estadísticas:', e);
    return construirResumen(leerParticipacionesLocales());
  }
}

// ── Eliminar participación (participante) ──
export async function deleteParticipacion(id) {
  if (!supabase) {
    if (!hasLocalStorage()) return false;
    try {
      const restantes = leerParticipacionesLocales().filter((p) => p.id !== id);
      localStorage.setItem(
        PARTICIPACIONES_LOCAL_KEY,
        JSON.stringify(restantes)
      );
      return true;
    } catch {
      return false;
    }
  }

  try {
    const { error } = await supabase
      .from('participaciones')
      .delete()
      .eq('id', id);

    if (error) throw error;
    return true;
  } catch (e) {
    console.error('Error al eliminar participación:', e);
    return false;
  }
}
