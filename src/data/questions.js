// ─── Módulos temáticos y banco de preguntas — Trivia EPAS Neuquén ───
// Estructura de cada pregunta:
// - id: identificador único numérico
// - modulo: "consumo_conciencia" | "institucional_epas"
// - pregunta: enunciado con vocabulario local (Neuquén / Argentina)
// - opciones: array de 4 objetos { texto: string, esCorrecta: boolean }
// - datoExtra: explicación educativa breve que aparece tras responder
// - emoji y tema: metadatos visuales compatibles con Modo Clásico y Modo Ruleta

export const MODULO_DEFAULT = 'consumo_conciencia';
export const MODULO_STORAGE_KEY = 'epas_trivia_modulo';
export const MODULOS_SELECCIONADOS_STORAGE_KEY = 'epas_trivia_modulos_activos_v1';
export const PREGUNTAS_POR_PARTIDA = 10;

export const MODULOS = [
  {
    id: 'consumo_conciencia',
    numero: 1,
    titulo: 'Consumo y Conciencia',
    publico: 'Ideal para niños, escuelas y hábitos cotidianos',
    descripcion:
      'Enfocado en el ciclo del agua, el ahorro en el hogar, el uso responsable y qué residuos no deben arrojarse a la cloaca.',
    icono: '💧',
    badgeColor: '#29ABE2',
    accentColor: '#FFD700',
    habilitado: true,
  },
  {
    id: 'institucional_epas',
    numero: 2,
    titulo: 'Institucional EPAS',
    publico: 'Ideal para adultos y público general',
    descripcion:
      'Enfocado en la gestión del Ente Provincial de Agua y Saneamiento de Neuquén, potabilización, control de calidad en el Laboratorio Central y sistemas de saneamiento.',
    icono: '🏛️',
    badgeColor: '#1A3A6B',
    accentColor: '#29ABE2',
    habilitado: true,
  },
  {
    id: 'modulo_3',
    numero: 3,
    titulo: 'Módulo 3 (Por definir)',
    publico: 'Público a definir por el administrador',
    descripcion:
      'Espacio listo para que el administrador defina su temática y cargue sus preguntas desde Word o manualmente.',
    icono: '🌱',
    badgeColor: '#F7941D',
    accentColor: '#FFD700',
    habilitado: false,
  },
];

export const MODULOS_CONFIG_STORAGE_KEY = 'epas_trivia_modulos_config_v1';

// Limpia metadatos técnicos de encabezados de Word ("TRIVIA:", "Clave de Corrección", "Bloque 1...", "Cada pregunta incluye...")
// para dejar únicamente el nombre limpio del módulo y lo que representa temáticamente.
export function limpiarTituloModulo(rawTitulo) {
  if (!rawTitulo) return '';
  return String(rawTitulo)
    .replace(/^trivia\s*:\s*/i, '')
    .replace(/\s+/g, ' ')
    .trim();
}

export function limpiarSubtituloModulo(rawPublico) {
  if (!rawPublico) return '';
  const t = String(rawPublico).trim();
  // Descartar subtítulos técnicos de plantillas Word ("Cuestionario de 30 Preguntas | Opciones de Respuesta | Clave de Corrección")
  if (
    /clave\s+de\s+correcci[oó]n|escala\s+de\s+puntajes|opciones\s+de\s+respuesta/i.test(
      t
    )
  ) {
    return '';
  }
  if (/^\d+\s+preguntas\s+de\s+/i.test(t)) {
    return t.replace(/^\d+\s+preguntas\s+de\s+/i, '').trim();
  }
  return t;
}

export function limpiarExplicacionModulo(rawDescripcion) {
  if (!rawDescripcion) return '';
  let texto = String(rawDescripcion).replace(/\s+/g, ' ').trim();

  // Cortar cualquier encabezado de bloque/sección que se haya pegado al final ("Bloque 1: ...")
  texto = texto
    .replace(/\b(?:bloque|secci[oó]n|parte|unidad)\s+\d+\s*:.*$/i, '')
    .trim();

  // Quitar oraciones sobre formato de examen/Word ("Cada pregunta incluye tres opciones... marcada en negrita.")
  texto = texto
    .replace(
      /[^.]*?\bcada\s+pregunta\s+incluye\b[^.]*?(?:negrita|resaltad|color|correcta|opciones)[^.]*\.?/gi,
      ''
    )
    .replace(
      /[^.]*?\bla\s+(?:respuesta|alternativa|opci[oó]n)\s+correcta\b[^.]*\.?/gi,
      ''
    )
    .replace(
      /[^.]*?\b(?:integrando\s+la\s+informaci[oó]n\s+institucional,\s+su\s+sitio\s+web|clave\s+de\s+correcci[oó]n|escala\s+de\s+puntajes)\b[^.]*\.?/gi,
      (match) => {
        // Si es parte de una oración larga con "integrando...", cortar solo la cola de URLs/redes si se desea o conservar limpia
        return match.includes('clave') || match.includes('escala') ? '' : match;
      }
    )
    .trim();

  // Transformar arranques técnicos de cuestionario en una descripción directa de lo que representa el módulo
  texto = texto
    .replace(
      /^(?:este|el\s+presente)\s+cuestionario\s+re[uú]ne\s+(?:\d+\s+)?preguntas(?:\s+estructuradas|\s+de\s+opci[oó]n\s+m[uú]ltiple)?\s+(?:sobre\s+|dedicadas\s+(?:exclusivamente\s+)?a\s+)/i,
      'Enfocado en '
    )
    .replace(/\s+/g, ' ')
    .trim();

  if (texto && !/[.!?]$/.test(texto)) {
    texto += '.';
  }
  return texto;
}

export function getModulosConfigurados() {
  try {
    const raw = localStorage.getItem(MODULOS_CONFIG_STORAGE_KEY);
    if (!raw) return MODULOS;
    const overrides = JSON.parse(raw);
    if (!overrides || typeof overrides !== 'object') return MODULOS;
    return MODULOS.map((m) => {
      if (!overrides[m.id]) return m;
      const ov = overrides[m.id];
      return {
        ...m,
        ...ov,
        id: m.id,
        numero: m.numero,
        titulo: limpiarTituloModulo(ov.titulo ?? m.titulo) || m.titulo,
        publico: limpiarSubtituloModulo(ov.publico ?? m.publico),
        descripcion:
          limpiarExplicacionModulo(ov.descripcion ?? m.descripcion) ||
          m.descripcion,
      };
    });
  } catch {
    return MODULOS;
  }
}

export function saveModuloMeta(moduloId, cambiosMeta) {
  try {
    const raw = localStorage.getItem(MODULOS_CONFIG_STORAGE_KEY);
    const overrides = raw ? JSON.parse(raw) : {};
    overrides[moduloId] = { ...(overrides[moduloId] || {}), ...cambiosMeta };
    localStorage.setItem(MODULOS_CONFIG_STORAGE_KEY, JSON.stringify(overrides));
  } catch (e) {
    console.warn('No se pudo guardar metadata del módulo:', e);
  }
  return getModulosConfigurados();
}

export function getModulosSeleccionadosByIds(moduloIds, listaModulos) {
  const fuente = listaModulos || getModulosConfigurados();
  const habilitados = fuente.filter((m) => m.habilitado);
  const idsSet = new Set(Array.isArray(moduloIds) ? moduloIds : [moduloIds]);
  const seleccionados = habilitados.filter((m) => idsSet.has(m.id));
  if (seleccionados.length > 0) return seleccionados;
  return habilitados.length > 0 ? [habilitados[0]] : [fuente[0]];
}

export function formatearResumenModulos(modulosActivos) {
  if (!Array.isArray(modulosActivos) || modulosActivos.length === 0) {
    return 'EPAS Neuquén';
  }
  if (modulosActivos.length === 1) {
    const m = modulosActivos[0];
    return `Módulo ${m.numero}: ${m.titulo}`;
  }
  const nums = modulosActivos.map((m) => m.numero);
  const listaNums =
    nums.length === 2
      ? `${nums[0]} y ${nums[1]}`
      : `${nums.slice(0, -1).join(', ')} y ${nums[nums.length - 1]}`;
  const titulosCortos = modulosActivos.map((m) => m.titulo).join(' + ');
  return `Módulos ${listaNums}: ${titulosCortos}`;
}

export function getModuloById(moduloId, listaModulos) {
  const fuente = listaModulos || getModulosConfigurados();
  const encontrado = fuente.find((m) => m.id === moduloId && m.habilitado);
  return encontrado || fuente.find((m) => m.habilitado) || fuente[0];
}

// ─── Banco completo de preguntas (15 por módulo = 30 preguntas) ───
export const PREGUNTAS = [
  // ══════════════════════════════════════════════════════════════════════
  // MÓDULO 1: "Consumo y Conciencia" (15 preguntas)
  // ══════════════════════════════════════════════════════════════════════
  {
    id: 101,
    modulo: 'consumo_conciencia',
    emoji: '☀️',
    tema: 'Ríos y Geografía',
    pregunta:
      'En el ciclo del agua, ¿qué proceso ocurre cuando el sol calienta el agua de ríos y lagos de Neuquén y la transforma en vapor?',
    opciones: [
      { texto: 'Solidificación', esCorrecta: false },
      { texto: 'Evaporación', esCorrecta: true },
      { texto: 'Filtración subterránea', esCorrecta: false },
      { texto: 'Sedimentación', esCorrecta: false },
    ],
    datoExtra:
      'Con el calor del sol, el agua superficial se evapora y sube a la atmósfera para formar las nubes, iniciando de nuevo su recorrido natural.',
  },
  {
    id: 102,
    modulo: 'consumo_conciencia',
    emoji: '🏔️',
    tema: 'Ríos y Geografía',
    pregunta:
      '¿Cómo alimenta la nieve acumulada en la cordillera neuquina a ríos como el Limay y el Neuquén cuando suben las temperaturas?',
    opciones: [
      { texto: 'Solo cuando hay viento fuerte del océano', esCorrecta: false },
      { texto: 'La nieve nunca llega a los ríos patagónicos', esCorrecta: false },
      { texto: 'Mediante el deshielo de primavera y verano', esCorrecta: true },
      { texto: 'A través de cañerías instaladas en las montañas', esCorrecta: false },
    ],
    datoExtra:
      'Las precipitaciones en forma de lluvia y nieve en la cordillera y su posterior deshielo son la principal fuente natural de nuestros ríos neuquinos.',
  },
  {
    id: 103,
    modulo: 'consumo_conciencia',
    emoji: '🌿',
    tema: 'Salud y Cuerpo',
    pregunta:
      '¿Cómo participan los árboles y las plantas en el ciclo del agua para devolver humedad al ambiente?',
    opciones: [
      { texto: 'Absorben agua por las raíces y liberan vapor mediante la transpiración', esCorrecta: true },
      { texto: 'Fabrican agua salada en sus hojas durante la noche', esCorrecta: false },
      { texto: 'Guardan toda el agua para siempre sin devolverla al aire', esCorrecta: false },
      { texto: 'Impiden que se formen nubes sobre los valles', esCorrecta: false },
    ],
    datoExtra:
      'La transpiración vegetal, sumada a la evaporación de ríos y lagos, devuelve vapor de agua al aire para que vuelva a precipitar.',
  },
  {
    id: 104,
    modulo: 'consumo_conciencia',
    emoji: '🌍',
    tema: 'Curiosidades',
    pregunta:
      'De toda el agua que existe en el planeta Tierra, ¿qué proporción es agua dulce y por qué hay tan poca disponible para consumo humano?',
    opciones: [
      { texto: 'Más del 50% es agua dulce lista para tomar de inmediato', esCorrecta: false },
      { texto: 'El 80% está en los ríos y toda se puede beber sin potabilizar', esCorrecta: false },
      { texto: 'El agua del mar se vuelve dulce sola cuando llega a la costa', esCorrecta: false },
      { texto: 'Menos del 3% es dulce y la mayor parte está congelada en polos y glaciares', esCorrecta: true },
    ],
    datoExtra:
      'Apenas alrededor del 2,5% al 3% del agua del planeta es dulce, y menos del 1% es accesible para consumo humano. ¡Si toda el agua del mundo fuera un balde, la que podemos usar sería apenas una cucharada!',
  },
  {
    id: 105,
    modulo: 'consumo_conciencia',
    emoji: '🚰',
    tema: 'Cuidado en Casa',
    pregunta:
      '¿Cuánta agua potable podés desperdiciar si dejás la canilla abierta mientras te cepillás los dientes?',
    opciones: [
      { texto: 'Menos de medio vaso en total', esCorrecta: false },
      { texto: 'Hasta 10 litros por minuto', esCorrecta: true },
      { texto: 'Nada, porque el agua vuelve directo a la canilla', esCorrecta: false },
      { texto: 'Solo unas pocas gotitas sin importancia', esCorrecta: false },
    ],
    datoExtra:
      'Cerrar la canilla mientras te cepillás los dientes o te lavás las manos es uno de los hábitos diarios más simples y ahorra miles de litros al año en tu casa.',
  },
  {
    id: 106,
    modulo: 'consumo_conciencia',
    emoji: '🚿',
    tema: 'Cuidado en Casa',
    pregunta:
      '¿Cuál es la mejor costumbre a la hora de bañarse para cuidar el agua potable en el hogar?',
    opciones: [
      { texto: 'Llenar la bañera hasta el tope todos los días', esCorrecta: false },
      { texto: 'Dejar correr la ducha 20 minutos antes de entrar al baño', esCorrecta: false },
      { texto: 'Tomar duchas cortas de unos 5 minutos y cerrar la canilla al enjabonarse', esCorrecta: true },
      { texto: 'Cantar tres canciones largas con la canilla abierta al máximo', esCorrecta: false },
    ],
    datoExtra:
      'Una ducha breve consume cerca de 50 a 60 litros, mientras que llenar una bañera o alargar la ducha a 20 minutos puede superar los 200 litros de agua potable.',
  },
  {
    id: 107,
    modulo: 'consumo_conciencia',
    emoji: '🔧',
    tema: 'Cuidado en Casa',
    pregunta:
      'Si en tu casa hay una canilla que queda goteando o la mochila pierde agua después de tirar la cadena, ¿qué conviene hacer?',
    opciones: [
      { texto: 'Reparar la pérdida cuanto antes, porque desperdicia decenas de litros por día', esCorrecta: true },
      { texto: 'Dejarla así, porque una pérdida chiquita no suma casi nada al mes', esCorrecta: false },
      { texto: 'Tirar la cadena dos veces seguidas para que se trabe sola', esCorrecta: false },
      { texto: 'Abrir otra canilla para bajar la presión del tanque', esCorrecta: false },
    ],
    datoExtra:
      'Una canilla goteando pierde alrededor de 30 litros por día (¡más de 1.000 litros al mes!), y una pérdida interna en la mochila del inodoro puede derrochar todavía más.',
  },
  {
    id: 108,
    modulo: 'consumo_conciencia',
    emoji: '🍳',
    tema: 'EPAS y Neuquén',
    pregunta:
      'Después de cocinar frituras en casa, ¿qué debés hacer con el aceite usado de cocina?',
    opciones: [
      { texto: 'Tirarlo caliente por la bacha con mucha agua de la canilla', esCorrecta: false },
      { texto: 'Volcarlo al inodoro y tirar la cadena enseguida', esCorrecta: false },
      { texto: 'Arrojarlo directamente al pozo ciego o a la rejilla del patio', esCorrecta: false },
      { texto: 'Dejarlo enfriar, guardarlo en una botella plástica bien cerrada y llevarlo a un punto limpio o bolsa', esCorrecta: true },
    ],
    datoExtra:
      '¡Nunca tires aceite a la cloaca ni al pozo ciego! Un solo litro de aceite usado contamina miles de litros de agua y al enfriarse forma tapones duros que obstruyen las cañerías.',
  },
  {
    id: 109,
    modulo: 'consumo_conciencia',
    emoji: '🧻',
    tema: 'Cuidado en Casa',
    pregunta:
      '¿Dónde deben descartarse algodones, telas, toallitas húmedas, hisopos o apósitos después de usarlos en el baño?',
    opciones: [
      { texto: 'En el inodoro, porque el agua de la cloaca deshace cualquier tela', esCorrecta: false },
      { texto: 'Siempre en el cesto con bolsa de residuos, nunca al inodoro al tirar la cadena', esCorrecta: true },
      { texto: 'Por la rejilla de la ducha quitando la tapa', esCorrecta: false },
      { texto: 'En el pozo ciego para que absorba mejor los líquidos', esCorrecta: false },
    ],
    datoExtra:
      'Las telas, algodones y toallitas húmedas no se desintegran en el agua: se enredan en las cañerías domiciliarias y traban las bombas de la red cloacal.',
  },
  {
    id: 110,
    modulo: 'consumo_conciencia',
    emoji: '🎨',
    tema: 'EPAS y Neuquén',
    pregunta:
      'Si sobran restos de pintura, aguarrás, solventes o nafta después de un arreglo en casa, ¿por qué jamás deben tirarse a la cloaca o al pozo ciego?',
    opciones: [
      { texto: 'Porque cambian el color de las canillas del barrio', esCorrecta: false },
      { texto: 'Sí se pueden tirar a la cloaca si se mezclan con detergente', esCorrecta: false },
      { texto: 'Porque son tóxicos e inflamables, contaminan el suelo o el agua y dañan el tratamiento cloacal', esCorrecta: true },
      { texto: 'Porque sirven para limpiar y destapar las cañerías', esCorrecta: false },
    ],
    datoExtra:
      'Pinturas, solventes y combustibles nunca van a la rejilla, cloaca ni pozo ciego: generan gases peligrosos y matan a los microorganismos que depuran los líquidos cloacales.',
  },
  {
    id: 111,
    modulo: 'consumo_conciencia',
    emoji: '💊',
    tema: 'Salud y Cuerpo',
    pregunta:
      '¿Cuál es la forma responsable de descartar medicamentos vencidos o restos de insecticidas en el hogar?',
    opciones: [
      { texto: 'Llevarlos a puntos de descarte seguro o desecharlos cerrados en contenedor/bolsa, nunca por el inodoro ni la canilla', esCorrecta: true },
      { texto: 'Tirar las pastillas al inodoro y tirar la cadena para que desaparezcan', esCorrecta: false },
      { texto: 'Vaciar los frascos líquidos en la pileta de la cocina', esCorrecta: false },
      { texto: 'Volcarlos en el pozo ciego del fondo de la casa', esCorrecta: false },
    ],
    datoExtra:
      'Los medicamentos vencidos y los insecticidas contienen compuestos químicos que no deben ingresar a la cloaca, al pozo ciego ni a las napas subterráneas.',
  },
  {
    id: 112,
    modulo: 'consumo_conciencia',
    emoji: '🌱',
    tema: 'Ríos y Geografía',
    pregunta:
      'En una región de clima árido y ventoso como Neuquén, ¿en qué momento del día conviene regar las plantas para aprovechar mejor el agua?',
    opciones: [
      { texto: 'Al mediodía en pleno verano para que las hojas se refresquen', esCorrecta: false },
      { texto: 'Dejando la manguera abierta toda la tarde sobre el césped', esCorrecta: false },
      { texto: 'En cualquier horario, porque la evaporación es siempre igual', esCorrecta: false },
      { texto: 'Temprano a la mañana o al anochecer, cuando el sol no evapora el agua', esCorrecta: true },
    ],
    datoExtra:
      'Al regar temprano o de noche evitás que el sol y el viento patagónico evaporen la mayor parte del agua antes de que llegue a las raíces.',
  },
  {
    id: 113,
    modulo: 'consumo_conciencia',
    emoji: '🚗',
    tema: 'Curiosidades',
    pregunta:
      'Cuando hay que limpiar la vereda o lavar el auto en casa, ¿qué hábito cuida el agua potable de todos?',
    opciones: [
      { texto: 'Usar la manguera a presión para empujar las hojas hasta la esquina', esCorrecta: false },
      { texto: 'Barrer con escoba la vereda y usar un balde en lugar de la manguera abierta', esCorrecta: true },
      { texto: 'Dejar la canilla del patio corriendo mientras pasamos el trapo', esCorrecta: false },
      { texto: 'Lavar el auto en la orilla del río con jabón y desengrasante', esCorrecta: false },
    ],
    datoExtra:
      'Lavar el auto con manguera abierta puede gastar más de 400 o 500 litros de agua potable, mientras que usando un balde alcanza con unos 40 a 50 litros.',
  },
  {
    id: 114,
    modulo: 'consumo_conciencia',
    emoji: '🍽️',
    tema: 'Curiosidades',
    pregunta:
      'Antes y durante el lavado de platos y ollas en la cocina, ¿qué práctica ayuda tanto a ahorrar agua como a cuidar la cloaca?',
    opciones: [
      { texto: 'Empujar fideos, yerba y grasa por el desagüe con el chorro al máximo', esCorrecta: false },
      { texto: 'Dejar la canilla abierta todo el tiempo desde el primer plato hasta el último', esCorrecta: false },
      { texto: 'Retirar restos de comida a la bolsa de basura y enjabonar con la canilla cerrada', esCorrecta: true },
      { texto: 'Quitar la rejilla de la bacha para que pasen restos sólidos más grandes', esCorrecta: false },
    ],
    datoExtra:
      'Tirar yerba, restos de comida o grasa por la bacha tapa los sifones y las cañerías cloacales. ¡La rejilla siempre puesta y los restos sólidos a la bolsa!',
  },
  {
    id: 115,
    modulo: 'consumo_conciencia',
    emoji: '💧',
    tema: 'Salud y Cuerpo',
    pregunta:
      '¿Por qué no debemos tomar agua directamente de un canal de riego, laguna o arroyo sin potabilizar aunque parezca transparente?',
    opciones: [
      { texto: 'Porque puede contener bacterias, parásitos o contaminantes invisibles que causan enfermedades', esCorrecta: true },
      { texto: 'Si el agua se ve clarita, siempre es 100% segura para beber', esCorrecta: false },
      { texto: 'Solo hace mal si está muy fría en invierno', esCorrecta: false },
      { texto: 'Porque el agua cruda no quita la sed', esCorrecta: false },
    ],
    datoExtra:
      'Que el agua sea cristalina no significa que sea potable: solo el agua tratada, desinfectada y controlada es segura para cuidar nuestra salud.',
  },

  // ══════════════════════════════════════════════════════════════════════
  // MÓDULO 2: "Institucional EPAS" (15 preguntas)
  // ══════════════════════════════════════════════════════════════════════
  {
    id: 201,
    modulo: 'institucional_epas',
    emoji: '🏛️',
    tema: 'EPAS y Neuquén',
    pregunta:
      '¿Cuál es la misión principal del EPAS (Ente Provincial de Agua y Saneamiento) en la provincia del Neuquén?',
    opciones: [
      { texto: 'Administrar únicamente las represas hidroeléctricas y el tendido eléctrico provincial', esCorrecta: false },
      { texto: 'Garantizar la provisión de agua potable, el tratamiento de efluentes cloacales y la regulación del saneamiento en la provincia', esCorrecta: true },
      { texto: 'Gestionar exclusivamente los canales de riego frutícola del Alto Valle', esCorrecta: false },
      { texto: 'Comercializar agua mineral embotellada fuera de la Patagonia', esCorrecta: false },
    ],
    datoExtra:
      'El EPAS es el organismo público neuquino encargado de planificar, operar, mantener y regular los sistemas de agua potable y saneamiento cloacal para proteger la salud pública y el ambiente.',
  },
  {
    id: 202,
    modulo: 'institucional_epas',
    emoji: '🧪',
    tema: 'Salud y Cuerpo',
    pregunta:
      '¿Qué función estratégica cumple el Laboratorio Central del EPAS respecto al agua que llega a los hogares neuquinos?',
    opciones: [
      { texto: 'Fabricar cañerías plásticas para las conexiones domiciliarias', esCorrecta: false },
      { texto: 'Medir únicamente el nivel de nieve acumulada en los volcanes', esCorrecta: false },
      { texto: 'Realizar análisis fisicoquímicos y bacteriológicos permanentes para certificar la potabilidad del agua', esCorrecta: true },
      { texto: 'Facturar el consumo bimestral de los usuarios comerciales', esCorrecta: false },
    ],
    datoExtra:
      'En el Laboratorio Central del EPAS profesionales especializados monitorean muestras desde las fuentes de captación hasta las redes de distribución según las normas del Código Alimentario Argentino.',
  },
  {
    id: 203,
    modulo: 'institucional_epas',
    emoji: '🔬',
    tema: 'Salud y Cuerpo',
    pregunta:
      'Durante el proceso de potabilización y control en el Laboratorio Central, ¿para qué se mantiene una dosis controlada de cloro residual en la red?',
    opciones: [
      { texto: 'Para asegurar la desinfección continua y evitar el desarrollo de microorganismos en todo el recorrido hasta la canilla', esCorrecta: true },
      { texto: 'Para aumentar la presión hidráulica dentro de los acueductos', esCorrecta: false },
      { texto: 'Para enfriar el agua durante los meses de verano', esCorrecta: false },
      { texto: 'Para evitar que el agua se evapore en las cisternas cerradas', esCorrecta: false },
    ],
    datoExtra:
      'El control de turbiedad, pH, bacteriología y cloro residual libre garantiza que el agua conserve su calidad sanitaria desde la planta potabilizadora hasta cada vivienda.',
  },
  {
    id: 204,
    modulo: 'institucional_epas',
    emoji: '🏗️',
    tema: 'EPAS y Neuquén',
    pregunta:
      '¿Qué objetivo cumplió la puesta en marcha de obras como el nuevo módulo potabilizador de Plottier ejecutado junto al EPAS?',
    opciones: [
      { texto: 'Reemplazar toda la red cloacal de la ciudad de Zapala', esCorrecta: false },
      { texto: 'Desalinizar agua de mar traída desde la costa atlántica', esCorrecta: false },
      { texto: 'Generar energía térmica para el parque industrial', esCorrecta: false },
      { texto: 'Incrementar la capacidad de producción de agua potable para acompañar el crecimiento poblacional de la localidad', esCorrecta: true },
    ],
    datoExtra:
      'La incorporación del módulo potabilizador en Plottier refuerza el caudal de agua tratada inyectado a la red, mejorando el servicio para miles de vecinos de una de las ciudades de mayor expansión de Neuquén.',
  },
  {
    id: 205,
    modulo: 'institucional_epas',
    emoji: '🏞️',
    tema: 'Ríos y Geografía',
    pregunta:
      '¿Cuáles son las principales fuentes superficiales de las que el EPAS capta agua cruda para abastecer al área metropolitana de Neuquén?',
    opciones: [
      { texto: 'Los ríos Colorado y Barrancas en el límite norte provincial', esCorrecta: false },
      { texto: 'El embalse Mari Menuco y captaciones sobre los ríos Limay y Neuquén', esCorrecta: true },
      { texto: 'Únicamente pozos termales de Copahue y Caviahue', esCorrecta: false },
      { texto: 'El lago Lácar y el río Chimehuin por acueducto directo', esCorrecta: false },
    ],
    datoExtra:
      'El Sistema Mari Menuco —una de las obras hídricas más importantes de la Patagonia— se complementa con estaciones de bombeo sobre los ríos Limay y Neuquén.',
  },
  {
    id: 206,
    modulo: 'institucional_epas',
    emoji: '🏢',
    tema: 'EPAS y Neuquén',
    pregunta:
      '¿Cuáles son las tres plantas depuradoras fijas de líquidos cloacales que opera el EPAS en la ciudad de Neuquén?',
    opciones: [
      { texto: 'Mari Menuco, Chocón y Arroyito', esCorrecta: false },
      { texto: 'Confluencia, Limay Centro y Valentina Sur', esCorrecta: false },
      { texto: 'Tronador, Parque Industrial y Bardas Norte', esCorrecta: true },
      { texto: 'Lanín, Pehuén y Alto Comahue', esCorrecta: false },
    ],
    datoExtra:
      'La ciudad de Neuquén cuenta con tres establecimientos depuradores fijos operados por el EPAS: Planta Tronador, Planta Parque Industrial (PIN) y Planta Bardas Norte.',
  },
  {
    id: 207,
    modulo: 'institucional_epas',
    emoji: '📊',
    tema: 'Curiosidades',
    pregunta:
      '¿Qué porcentaje aproximado de los efluentes cloacales de la población de la ciudad de Neuquén es tratado en la Planta Depuradora Tronador?',
    opciones: [
      { texto: 'El 90% de la población', esCorrecta: true },
      { texto: 'El 25% de la población', esCorrecta: false },
      { texto: 'Apenas el 10% del casco céntrico', esCorrecta: false },
      { texto: 'El 50%, repartido en partes iguales con Bardas Norte', esCorrecta: false },
    ],
    datoExtra:
      'Planta Tronador es el complejo de saneamiento más grande de la capital neuquina y procesa los líquidos cloacales del 90% de la población conectada.',
  },
  {
    id: 208,
    modulo: 'institucional_epas',
    emoji: '🌊',
    tema: 'Curiosidades',
    pregunta:
      '¿Cuál es el caudal promedio diario de efluentes cloacales que trata la Planta Depuradora Tronador en la ciudad de Neuquén?',
    opciones: [
      { texto: '4.500 m³ diarios promedio', esCorrecta: false },
      { texto: '850 m³ diarios promedio', esCorrecta: false },
      { texto: '1.200.000 m³ diarios promedio', esCorrecta: false },
      { texto: '84.000 m³ diarios promedio', esCorrecta: true },
    ],
    datoExtra:
      '¡84.000 metros cúbicos por día equivalen a 84 millones de litros diarios tratados de forma continua para devolver agua saneada y cuidar el río!',
  },
  {
    id: 209,
    modulo: 'institucional_epas',
    emoji: '⚙️',
    tema: 'Cuidado en Casa',
    pregunta:
      'En una planta depuradora del EPAS, ¿en qué consiste la etapa inicial de Pretratamiento de los líquidos cloacales?',
    opciones: [
      { texto: 'En agregar cloro directamente al líquido crudo sin quitar residuos sólidos', esCorrecta: false },
      { texto: 'En retener sólidos gruesos con rejas y separar arenas y grasas mediante desarenado y desengrasado', esCorrecta: true },
      { texto: 'En hervir el agua cloacal a más de 100 °C en calderas cerradas', esCorrecta: false },
      { texto: 'En potabilizar el efluente para reenviarlo a las canillas domiciliarias', esCorrecta: false },
    ],
    datoExtra:
      'El Pretratamiento protege los equipos electromecánicos de la planta usando sistemas de rejas, desarenadores y desengrasadores que extraen trapos, plásticos, arena y aceites.',
  },
  {
    id: 210,
    modulo: 'institucional_epas',
    emoji: '🔄',
    tema: 'Ríos y Geografía',
    pregunta:
      'Luego del pretratamiento, ¿qué ocurre durante la etapa de Depuración Primaria en el sistema de saneamiento?',
    opciones: [
      { texto: 'Se inyecta ozono a alta presión para evaporar los barros', esCorrecta: false },
      { texto: 'El efluente se vuelca directamente al río sin más procesos', esCorrecta: false },
      { texto: 'El líquido pasa por decantadores donde, por gravedad, sedimentan los sólidos en suspensión formando barros primarios', esCorrecta: true },
      { texto: 'Se filtra únicamente con membranas domésticas de carbón activado', esCorrecta: false },
    ],
    datoExtra:
      'En los decantadores primarios la velocidad del líquido disminuye para que las partículas sólidas más pesadas decanten al fondo y se separen del agua clarificada.',
  },
  {
    id: 211,
    modulo: 'institucional_epas',
    emoji: '🦠',
    tema: 'Salud y Cuerpo',
    pregunta:
      '¿Cuál es la característica central de la etapa de Depuración Secundaria en las plantas de saneamiento del EPAS?',
    opciones: [
      { texto: 'Un tratamiento biológico donde microorganismos aeróbicos degradan la materia orgánica disuelta', esCorrecta: true },
      { texto: 'Un tamizado manual con mallas metálicas para retirar ramas y piedras', esCorrecta: false },
      { texto: 'El congelamiento del líquido para separar los contaminantes', esCorrecta: false },
      { texto: 'La mezcla del líquido cloacal con agua de lluvia de las calles', esCorrecta: false },
    ],
    datoExtra:
      'En la Depuración Secundaria millones de bacterias benéficas con aporte de oxígeno consumen la carga orgánica contaminante, seguida de una sedimentación secundaria.',
  },
  {
    id: 212,
    modulo: 'institucional_epas',
    emoji: '♻️',
    tema: 'Curiosidades',
    pregunta:
      '¿Qué función cumple el digestor de lodos dentro de una planta depuradora como Tronador?',
    opciones: [
      { texto: 'Triturar piedras y escombros que llegan desde las bocas de registro', esCorrecta: false },
      { texto: 'Bombear agua potable desde el río hacia los tanques elevados', esCorrecta: false },
      { texto: 'Medir el caudal de consumo en los medidores domiciliarios', esCorrecta: false },
      { texto: 'Estabilizar biológicamente los barros separados en la depuración, reduciendo su volumen, olores y microorganismos patógenos', esCorrecta: true },
    ],
    datoExtra:
      'Los lodos retirados de los decantadores ingresan al digestor de lodos para su estabilización biológica segura, permitiendo además generar biogás y biosólidos tratados.',
  },
  {
    id: 213,
    modulo: 'institucional_epas',
    emoji: '🌊',
    tema: 'Ríos y Geografía',
    pregunta:
      'Antes de devolver el líquido ya depurado al cuerpo receptor natural (como el río), ¿qué paso final asegura la protección ambiental y sanitaria?',
    opciones: [
      { texto: 'Agregarle colorante azul para distinguir el punto de descarga', esCorrecta: false },
      { texto: 'La desinfección del efluente clarificado y el control analítico de calidad del vuelco', esCorrecta: true },
      { texto: 'Mezclarlo con barros crudos del pretratamiento', esCorrecta: false },
      { texto: 'Calentarlo para acelerar la corriente del río', esCorrecta: false },
    ],
    datoExtra:
      'Tras la depuración primaria y secundaria, la cámara de contacto y desinfección elimina bacterias patógenas remanentes para resguardar nuestros ríos patagónicos.',
  },
  {
    id: 214,
    modulo: 'institucional_epas',
    emoji: '🏠',
    tema: 'Cuidado en Casa',
    pregunta:
      '¿Por qué está prohibido conectar los desagües de lluvia de techos y patios domiciliarios a la red cloacal del EPAS?',
    opciones: [
      { texto: 'Porque el agua de lluvia es demasiado limpia y oxida los caños de PVC', esCorrecta: false },
      { texto: 'Solo está prohibido en invierno cuando cae nieve', esCorrecta: false },
      { texto: 'Porque la red cloacal está diseñada para efluentes domiciliarios y el agua de lluvia satura colectoras, estaciones elevadoras y plantas', esCorrecta: true },
      { texto: 'Porque impide que funcione el medidor de agua potable de la vereda', esCorrecta: false },
    ],
    datoExtra:
      'Los desagües pluviales y los cloacales son sistemas independientes: conectar pluviales a la cloaca provoca desbordes en días de tormenta y sobrecarga las plantas depuradoras.',
  },
  {
    id: 215,
    modulo: 'institucional_epas',
    emoji: '🔧',
    tema: 'Cuidado en Casa',
    pregunta:
      'Desde el punto de vista operativo del sistema de saneamiento, ¿qué impacto produce arrojar grasas, hidrocarburos o trapos a la red cloacal?',
    opciones: [
      { texto: 'Lubrica las cañerías y acelera la llegada del líquido a Planta Tronador', esCorrecta: false },
      { texto: 'No genera inconvenientes porque las rejas disuelven los hidrocarburos', esCorrecta: false },
      { texto: 'Solo afecta a las viviendas que tienen pozo ciego', esCorrecta: false },
      { texto: 'Obstruye colectoras, traba bombas en estaciones elevadoras y altera el tratamiento biológico en las plantas depuradoras', esCorrecta: true },
    ],
    datoExtra:
      'El buen funcionamiento del saneamiento empieza en cada domicilio y comercio: cuidar qué va a la cloaca evita desbordes en la vía pública y protege las plantas del EPAS.',
  },
];

// ─── Mensajes de feedback positivo ───
export const MENSAJES_CORRECTA = [
  '¡GENIAL! 🎉',
  '¡SPLASH! 💧',
  '¡EXCELENTE! ⭐',
  '¡IMPECABLE! 🌊',
  '¡MUY BIEN! 💎',
];

// ─── Mensajes de feedback negativo ───
export const MENSAJES_INCORRECTA = [
  '¡Casi! 😅',
  '¡A seguir aprendiendo! 💪',
  '¡No te rindas! 🌊',
  '¡En la próxima sale! 🎯',
];
