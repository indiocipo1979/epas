import { supabase } from '../lib/supabase.js';
import {
  PREGUNTAS as PREGUNTAS_DEFAULT,
  MODULOS,
  MODULO_DEFAULT,
  MODULO_STORAGE_KEY,
  MODULOS_SELECCIONADOS_STORAGE_KEY,
  PREGUNTAS_POR_PARTIDA,
  getModulosConfigurados,
  saveModuloMeta,
} from '../data/questions.js';

// Clave versionada para almacenamiento local de preguntas
const LOCAL_STORAGE_KEY = 'mision_gota_preguntas_v2';
const LOCAL_OVERRIDE_FLAG = 'epas_preguntas_local_unsynced';

export function tieneConexionNube() {
  return Boolean(supabase);
}

const TEMAS_COMPAT = [
  { name: 'Ríos y Geografía', emoji: '🏞️' },
  { name: 'Cuidado en Casa', emoji: '🏠' },
  { name: 'EPAS y Neuquén', emoji: '🏢' },
  { name: 'Salud y Cuerpo', emoji: '🧠' },
  { name: 'Curiosidades', emoji: '💧' },
];

// Prefijos embebidos en `dato` únicamente cuando la tabla original de Supabase solo posee las 6 columnas iniciales
//Soporta `[mod:modulo_id]` y `[mod:modulo_id|tema:Nombre Tema]`
const MOD_TAG_REGEX = /^\[mod:([a-z0-9_]+)(?:\|tema:([^\]\n]+))?\]\s*/i;
const MOD_META_TAG_REGEX = /^\[modmeta:(\{.*?\})\]\s*/i;

function extraerModuloYDato(raw) {
  let textoDato = String(raw.datoExtra ?? raw.dato ?? '');
  let moduloExtraido = raw.modulo;
  let temaExtraido = raw.tema;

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

  const metaMatch = textoDato.match(MOD_META_TAG_REGEX);
  if (metaMatch) {
    try {
      const metaParsed = JSON.parse(metaMatch[1]);
      if (moduloExtraido && metaParsed && typeof metaParsed === 'object') {
        saveModuloMeta(moduloExtraido, metaParsed);
      }
    } catch {
      // ignorar metadata malformada
    }
    textoDato = textoDato.replace(MOD_META_TAG_REGEX, '');
  }

  return { moduloExtraido, temaExtraido, textoDato };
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

    // Retrocompatibilidad con clave individual previa
    const individual = localStorage.getItem(MODULO_STORAGE_KEY);
    if (individual) {
      const modInd = modulos.find((m) => m.id === individual && esElegible(m));
      if (modInd) return [modInd.id];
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
  // Mantener orden oficial Módulo 1, 2, 3 y evitar duplicados
  const ordenadosValidos = modulos
    .map((m) => m.id)
    .filter((id) => listaEntrada.includes(id) && habilitadosSet.has(id));

  const finalIds =
    ordenadosValidos.length > 0
      ? ordenadosValidos
      : [modulos.find((m) => m.habilitado)?.id || MODULO_DEFAULT];

  try {
    localStorage.setItem(
      MODULOS_SELECCIONADOS_STORAGE_KEY,
      JSON.stringify(finalIds)
    );
    localStorage.setItem(MODULO_STORAGE_KEY, finalIds[0]);
  } catch (e) {
    console.warn('No se pudieron guardar los módulos en localStorage:', e);
  }
  return finalIds;
}

// Helpers de compatibilidad unitaria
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

  // Normalizar opciones a [{ texto, esCorrecta }]
  const rawOpciones = Array.isArray(raw.opciones) ? raw.opciones : [];
  const indiceCorrectaLegado =
    typeof raw.correcta === 'number' ? raw.correcta : 0;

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

  // Garantizar que al menos una opción esté marcada como correcta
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
    id: raw.id ?? Date.now() + idxFallback,
    modulo: moduloValido,
    emoji: raw.emoji || temaFallback.emoji,
    tema: temaExtraido || temaFallback.name,
    pregunta: String(raw.pregunta ?? ''),
    opciones: opcionesNormalizadas,
    datoExtra: textoDato,
    orden: typeof raw.orden === 'number' ? raw.orden : idxFallback,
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

  // Agrupar y deduplicar preguntas disponibles por cada módulo elegido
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

  // Reparto equitativo entre los módulos seleccionados (ej. 5+5 si elige 2 módulos, o 4+3+3 si elige los 3)
  // Si algún módulo tiene menos preguntas que su cuota, completa con los restantes módulos seleccionados.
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

  // Mezcla final Fisher-Yates para que el orden de aparición entre módulos también sea 100% aleatorio
  const seleccionadas = fisherYatesShuffle(elegidas);

  // Mezclar opciones salvo que alguna dependa del orden fijo ("Todas las anteriores", "A y B", etc.)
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

// Helper para obtener preguntas locales (respeta listas vacías si el admin vació el banco)
const getLocales = () => {
  try {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved !== null) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) {
        return parsed.map((p, i) => normalizarPregunta(p, i));
      }
    }
  } catch (e) {
    console.warn('Error leyendo cache local de preguntas:', e);
  }
  return PREGUNTAS_DEFAULT.map((p, i) => normalizarPregunta(p, i));
};

// Helper para guardar preguntas locales
const saveLocales = (preguntas) => {
  const normalizadas = preguntas.map((p, i) => normalizarPregunta(p, i));
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(normalizadas));
  } catch (e) {
    console.warn('Error guardando preguntas en localStorage:', e);
  }
  return normalizadas;
};

// Serializador estricto a las 6 columnas originales garantizadas de la tabla `preguntas` en Supabase:
// (emoji, pregunta, opciones, correcta, dato, orden) — sin enviar `tema`, `modulo` ni `datoExtra` como columnas
// para que Supabase NUNCA rechace el INSERT/UPDATE aunque no se hayan agregado columnas nuevas en SQL.
function serializarParaSupabase6Columnas(preguntaNorm, metaModuloOpcional = null) {
  const idxCorrecta = Math.max(
    0,
    preguntaNorm.opciones.findIndex((o) => o.esCorrecta)
  );
  const temaSafe = (preguntaNorm.tema || 'Curiosidades').replace(/[\]|]/g, '');
  const metaPrefix = metaModuloOpcional
    ? `[modmeta:${JSON.stringify(metaModuloOpcional)}] `
    : '';
  const datoConModulo =
    `[mod:${preguntaNorm.modulo}|tema:${temaSafe}] ${metaPrefix}${preguntaNorm.datoExtra || ''}`.trim();
  return {
    emoji: preguntaNorm.emoji,
    pregunta: preguntaNorm.pregunta,
    opciones: preguntaNorm.opciones.map((o) => o.texto),
    correcta: idxCorrecta,
    dato: datoConModulo,
    orden: preguntaNorm.orden ?? 0,
  };
}

async function insertarLoteSupabase(
  listaNormalizada,
  ordenBase = 0,
  metaModuloOpcional = null
) {
  if (!supabase || listaNormalizada.length === 0) return false;

  // Intento 1: esquema extendido (por si la tabla tiene columnas nuevas)
  const payloadNuevo = listaNormalizada.map((norm, idx) => ({
    modulo: norm.modulo,
    emoji: norm.emoji,
    tema: norm.tema,
    pregunta: norm.pregunta,
    opciones: norm.opciones,
    datoExtra: norm.datoExtra,
    orden: ordenBase + idx,
  }));

  let { error } = await supabase.from('preguntas').insert(payloadNuevo);
  if (error) {
    // Intento 2: esquema exacto de 6 columnas originales de Supabase (emoji, pregunta, opciones, correcta, dato, orden)
    const payload6Cols = listaNormalizada.map((norm, idx) => ({
      ...serializarParaSupabase6Columnas(
        norm,
        idx === 0 ? metaModuloOpcional : null
      ),
      orden: ordenBase + idx,
    }));
    ({ error } = await supabase.from('preguntas').insert(payload6Cols));
    if (error) {
      console.error('Error al insertar lote en Supabase:', error.message);
    }
  }
  return !error;
}

// ── Obtener todas las preguntas ──
export async function getPreguntas() {
  if (!supabase) return getLocales();

  // Si hubo un guardado local reciente que Supabase rechazó (ej. por RLS o sin red),
  // NO pisar el localStorage del administrador con datos viejos de Supabase.
  try {
    if (localStorage.getItem(LOCAL_OVERRIDE_FLAG) === 'true') {
      return getLocales();
    }
  } catch {
    // continuar
  }

  try {
    const { data, error } = await supabase
      .from('preguntas')
      .select('*')
      .order('orden', { ascending: true });

    if (error || !data) {
      console.warn('Usando respaldo local por error en Supabase');
      return getLocales();
    }
    if (data.length === 0) {
      return getLocales();
    }
    const normalizadas = data.map((p, i) => normalizarPregunta(p, i));
    saveLocales(normalizadas);
    return normalizadas;
  } catch {
    return getLocales();
  }
}

// ── Añadir pregunta a un módulo ──
export async function addPregunta(nueva) {
  const normalizada = normalizarPregunta(nueva);

  if (supabase) {
    try {
      const { data: actuales } = await supabase
        .from('preguntas')
        .select('orden');
      const maxOrden =
        actuales?.reduce((max, p) => Math.max(max, p.orden || 0), -1) ?? -1;

      const ok = await insertarLoteSupabase([normalizada], maxOrden + 1);
      if (ok) {
        try {
          localStorage.removeItem(LOCAL_OVERRIDE_FLAG);
        } catch {
          // ignore
        }
        return getPreguntas();
      }
    } catch (e) {
      console.error(e);
    }
    try {
      localStorage.setItem(LOCAL_OVERRIDE_FLAG, 'true');
    } catch {
      // ignore
    }
  }

  // Fallback Local
  const locales = getLocales();
  const actualizada = [
    ...locales,
    { ...normalizada, id: Date.now() + Math.floor(Math.random() * 1000), orden: locales.length },
  ];
  return saveLocales(actualizada);
}

// ── Importar / cargar lote de preguntas en un módulo específico (modo: 'agregar' | 'reemplazar') ──
export async function importarPreguntasEnModulo(
  moduloId,
  nuevasPreguntas,
  modo = 'agregar',
  metaModuloOpcional = null
) {
  if (metaModuloOpcional) {
    saveModuloMeta(moduloId, metaModuloOpcional);
  }

  const loteNormalizado = nuevasPreguntas.map((p, i) =>
    normalizarPregunta({ ...p, modulo: moduloId }, i)
  );

  if (modo === 'reemplazar') {
    await clearPreguntasModulo(moduloId);
  }

  if (supabase) {
    try {
      const { data: actuales } = await supabase
        .from('preguntas')
        .select('orden');
      const maxOrden =
        actuales?.reduce((max, p) => Math.max(max, p.orden || 0), -1) ?? -1;

      const ok = await insertarLoteSupabase(
        loteNormalizado,
        maxOrden + 1,
        metaModuloOpcional
      );
      if (ok) {
        try {
          localStorage.removeItem(LOCAL_OVERRIDE_FLAG);
        } catch {
          // ignore
        }
        return getPreguntas();
      }
    } catch (e) {
      console.error(e);
    }
    try {
      localStorage.setItem(LOCAL_OVERRIDE_FLAG, 'true');
    } catch {
      // ignore
    }
  }

  const locales = getLocales();
  const base =
    modo === 'reemplazar'
      ? locales.filter((p) => p.modulo !== moduloId)
      : locales;
  const conIds = loteNormalizado.map((p, idx) => ({
    ...p,
    id: Date.now() + idx,
    orden: base.length + idx,
  }));
  return saveLocales([...base, ...conIds]);
}

// ── Vaciar únicamente las preguntas de un módulo específico ──
export async function clearPreguntasModulo(moduloId) {
  const localesRestantes = getLocales().filter((p) => p.modulo !== moduloId);

  if (supabase) {
    try {
      const { data } = await supabase.from('preguntas').select('*');
      if (Array.isArray(data) && data.length > 0) {
        const idsDelModulo = data
          .map((raw, i) => normalizarPregunta(raw, i))
          .filter((p) => p.modulo === moduloId)
          .map((p) => p.id)
          .filter((id) => typeof id === 'number' && id < 1000000000000);

        if (idsDelModulo.length > 0) {
          await supabase.from('preguntas').delete().in('id', idsDelModulo);
        }
      }
    } catch (e) {
      console.error(e);
    }
  }

  return saveLocales(localesRestantes);
}

// ── Restaurar preguntas base únicamente de un módulo específico ──
export async function restaurarPreguntasModulo(moduloId) {
  const baseModulo = PREGUNTAS_DEFAULT.filter((p) => p.modulo === moduloId);
  return importarPreguntasEnModulo(moduloId, baseModulo, 'reemplazar');
}

// ── Actualizar pregunta ──
export async function updatePregunta(id, cambios) {
  const normalizada = normalizarPregunta({ ...cambios, id });

  if (supabase && typeof id === 'number' && id < 1000000000000) {
    try {
      const payloadNuevo = {
        modulo: normalizada.modulo,
        emoji: normalizada.emoji,
        tema: normalizada.tema,
        pregunta: normalizada.pregunta,
        opciones: normalizada.opciones,
        datoExtra: normalizada.datoExtra,
      };

      let { data: updatedRows, error } = await supabase
        .from('preguntas')
        .update(payloadNuevo)
        .eq('id', id)
        .select();

      if (error) {
        const fallbackPayload = serializarParaSupabase6Columnas(normalizada);
        delete fallbackPayload.orden;
        ({ data: updatedRows, error } = await supabase
          .from('preguntas')
          .update(fallbackPayload)
          .eq('id', id)
          .select());
      }

      if (!error && updatedRows && updatedRows.length > 0) {
        try {
          localStorage.removeItem(LOCAL_OVERRIDE_FLAG);
        } catch {
          // ignore
        }
        return getPreguntas();
      }
    } catch (e) {
      console.error(e);
    }
    try {
      localStorage.setItem(LOCAL_OVERRIDE_FLAG, 'true');
    } catch {
      // ignore
    }
  }

  // Fallback Local
  const locales = getLocales();
  const actualizada = locales.map((p) =>
    p.id === id ? { ...normalizada, orden: p.orden } : p
  );
  return saveLocales(actualizada);
}

// ── Eliminar pregunta ──
export async function deletePregunta(id) {
  if (supabase && typeof id === 'number' && id < 1000000000000) {
    try {
      const { data: deletedRows, error } = await supabase
        .from('preguntas')
        .delete()
        .eq('id', id)
        .select();
      if (!error && deletedRows && deletedRows.length > 0) {
        const locales = getLocales().filter((p) => p.id !== id);
        saveLocales(locales);
        return getPreguntas();
      }
    } catch (e) {
      console.error(e);
    }
  }

  // Fallback Local
  const locales = getLocales();
  const actualizada = locales.filter((p) => p.id !== id);
  return saveLocales(actualizada);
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

  if (supabase) {
    try {
      for (const p of [final[idxGlobalA], final[idxGlobalB]]) {
        if (typeof p.id === 'number' && p.id < 1000000000000) {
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

  return saveLocales(final);
}

// ── Restaurar todas las predeterminadas ──
export async function resetPreguntas() {
  if (supabase) {
    try {
      await supabase.from('preguntas').delete().neq('id', 0);
      const normalizadas = PREGUNTAS_DEFAULT.map((p, i) =>
        normalizarPregunta(p, i)
      );
      await insertarLoteSupabase(normalizadas, 0);
    } catch (e) {
      console.error(e);
    }
  }

  try {
    localStorage.removeItem(LOCAL_STORAGE_KEY);
  } catch {
    // ignore
  }
  return PREGUNTAS_DEFAULT.map((p, i) => normalizarPregunta(p, i));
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
