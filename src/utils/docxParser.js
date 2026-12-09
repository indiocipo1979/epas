// ─── docxParser.js ───
// Lector nativo de archivos Word (.docx / OpenXML) para extraer preguntas y opciones.
// Lee directamente `word/document.xml` (y `word/numbering.xml`) mediante JSZip para conservar:
//   1. Resaltado de texto de Word (<w:highlight>)
//   2. Sombreado / color de fondo (<w:shd>)
//   3. Color de fuente (<w:color>, ej. verde en la opción correcta)
//   4. Negrita (<w:b>) y subrayado (<w:u>)
// Soporta preguntas con 2, 3, 4 o 5 opciones (ej. A, B, C o A, B, C, D), con o sin espacio
// después del paréntesis ("B)Uso racional..." o "B) Uso racional..."), numeradas o sin numerar,
// ignorando automáticamente títulos, encabezados e introducciones del documento.

import JSZip from 'jszip';
import {
  limpiarTituloModulo,
  limpiarSubtituloModulo,
  limpiarExplicacionModulo,
} from '../data/questions';

const TEMAS_DISPONIBLES = [
  { name: 'Ríos y Geografía', emoji: '🏞️' },
  { name: 'Cuidado en Casa', emoji: '🏠' },
  { name: 'EPAS y Neuquén', emoji: '🏢' },
  { name: 'Salud y Cuerpo', emoji: '🧠' },
  { name: 'Curiosidades', emoji: '💧' },
];

// Regex para prefijo de opción: A)Texto, A) Texto, b. Texto, C- Texto (con o sin espacio tras el signo)
const OPTION_PREFIX_REGEX = /^([A-Ea-e])\s*[).:-]\s*(.+)$/;

// Regex para opciones múltiples en una misma línea: "¿Pregunta? A) Op1 B) Op2 C) Op3"
const INLINE_OPTIONS_COUNT_REGEX = /(?:^|\s)[A-Ea-e]\s*[).:-]\s*\S/g;

// Regex para línea de Dato Extra / Explicación opcional
const DATO_EXTRA_REGEX =
  /^(?:dato\s*(?:extra|educativo)?|explicaci[oó]n|nota|¿?sab[ií]as\s+que\.{0,3}\??)\s*:\s*(.+)$/i;

// Regex para línea explícita "Respuesta correcta: B"
const RESPUESTA_LETRA_REGEX =
  /^respuesta(?:\s+correcta)?\s*:\s*([A-Ea-e])\b/i;

function normalizarHexColor(val) {
  if (!val) return null;
  const clean = String(val).trim().replace(/^#/, '').toUpperCase();
  if (!clean || clean === 'AUTO' || clean === 'NONE') return null;
  if (/^[0-9A-F]{6}$/.test(clean)) return clean;
  return null;
}

// Determina si un color hex es negro o gris muy oscuro (color de texto estándar)
function esColorNeutroOscuro(hex) {
  if (!hex) return true;
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  const maxDiff = Math.max(Math.abs(r - g), Math.abs(r - b), Math.abs(g - b));
  const brillo = (r + g + b) / 3;
  // Si casi no tiene saturación (gris/negro) y es oscuro, es texto normal
  return maxDiff < 24 && brillo < 95;
}

function esShadingActivo(fillVal) {
  if (!fillVal) return false;
  const clean = String(fillVal).trim().replace(/^#/, '').toUpperCase();
  return (
    clean !== '' &&
    clean !== 'AUTO' &&
    clean !== 'NONE' &&
    clean !== 'FFFFFF' &&
    clean !== '000000'
  );
}

function getAttr(el, localName) {
  if (!el) return null;
  return (
    el.getAttribute(`w:${localName}`) ??
    el.getAttribute(localName) ??
    null
  );
}

function findChild(parent, localName) {
  if (!parent) return null;
  for (let i = 0; i < parent.childNodes.length; i += 1) {
    const node = parent.childNodes[i];
    if (
      node.nodeType === 1 &&
      (node.localName === localName || node.nodeName === `w:${localName}`)
    ) {
      return node;
    }
  }
  return null;
}

function isToggleOn(propEl) {
  if (!propEl) return false;
  const val = getAttr(propEl, 'val');
  if (val === null) return true; // <w:b/> sin atributo equivale a true en OOXML
  const v = String(val).toLowerCase();
  return v !== '0' && v !== 'false' && v !== 'none' && v !== 'off';
}

// Lee `word/numbering.xml` para distinguir listas A) B) C) / viñetas de listas 1. 2. 3.
async function parseNumberingFormats(zip, domParser) {
  const numIdToFmt = new Map();
  const numberingFile = zip.file('word/numbering.xml');
  if (!numberingFile) return numIdToFmt;

  try {
    const xmlText = await numberingFile.async('string');
    const doc = domParser.parseFromString(xmlText, 'application/xml');

    const abstractMap = new Map();
    const abstracts = Array.from(doc.getElementsByTagName('*')).filter(
      (el) => el.localName === 'abstractNum'
    );
    for (const abs of abstracts) {
      const absId = getAttr(abs, 'abstractNumId');
      const lvls = Array.from(abs.getElementsByTagName('*')).filter(
        (el) => el.localName === 'lvl'
      );
      const lvlMap = new Map();
      for (const lvl of lvls) {
        const ilvl = getAttr(lvl, 'ilvl') ?? '0';
        const numFmtEl = findChild(lvl, 'numFmt');
        const fmt = getAttr(numFmtEl, 'val') || 'bullet';
        lvlMap.set(ilvl, fmt);
      }
      if (absId !== null) abstractMap.set(absId, lvlMap);
    }

    const nums = Array.from(doc.getElementsByTagName('*')).filter(
      (el) => el.localName === 'num'
    );
    for (const num of nums) {
      const numId = getAttr(num, 'numId');
      const absIdEl = findChild(num, 'abstractNumId');
      const absId = getAttr(absIdEl, 'val');
      if (numId !== null && absId !== null && abstractMap.has(absId)) {
        numIdToFmt.set(numId, abstractMap.get(absId));
      }
    }
  } catch (e) {
    console.warn('No se pudo leer word/numbering.xml:', e);
  }
  return numIdToFmt;
}

// Extrae líneas enriquecidas desde `word/document.xml`
async function extraerLineasDesdeXml(arrayBuffer, customDomParser = null) {
  const zip = await JSZip.loadAsync(arrayBuffer);
  const docFile = zip.file('word/document.xml');
  if (!docFile) {
    throw new Error('El archivo no contiene word/document.xml');
  }

  const parser = customDomParser || new DOMParser();
  const numIdToFmt = await parseNumberingFormats(zip, parser);

  const xmlText = await docFile.async('string');
  const xmlDoc = parser.parseFromString(xmlText, 'application/xml');

  const paragraphs = Array.from(xmlDoc.getElementsByTagName('*')).filter(
    (el) => el.localName === 'p'
  );

  const rawLines = [];

  for (const p of paragraphs) {
    const pPr = findChild(p, 'pPr');
    const pShd = findChild(pPr, 'shd');
    const paragraphShaded = esShadingActivo(getAttr(pShd, 'fill'));

    // Revisar rPr a nivel de párrafo si existe
    const pRPr = findChild(pPr, 'rPr');
    const pHighlightEl = findChild(pRPr, 'highlight');
    const pHighlight =
      pHighlightEl && getAttr(pHighlightEl, 'val') !== 'none'
        ? getAttr(pHighlightEl, 'val')
        : null;
    const pBold = isToggleOn(findChild(pRPr, 'b'));
    const pColorHex = normalizarHexColor(getAttr(findChild(pRPr, 'color'), 'val'));

    // Detectar si pertenece a lista automática de Word
    let listFmt = null;
    const numPr = findChild(pPr, 'numPr');
    if (numPr) {
      const ilvl = getAttr(findChild(numPr, 'ilvl'), 'val') ?? '0';
      const numId = getAttr(findChild(numPr, 'numId'), 'val');
      if (numId && numIdToFmt.has(numId)) {
        listFmt = numIdToFmt.get(numId).get(ilvl) || 'bullet';
      } else if (numId && numId !== '0') {
        listFmt = 'bullet';
      }
    }

    // Recorrer runs y saltos de línea internos (<w:br/>)
    let segments = [];

    const walkParagraphNodes = (parent) => {
      for (let i = 0; i < parent.childNodes.length; i += 1) {
        const node = parent.childNodes[i];
        if (node.nodeType !== 1) continue;
        const name = node.localName;

        if (name === 'br') {
          if (segments.length > 0) {
            rawLines.push({ segments, listFmt });
            segments = [];
          }
        } else if (name === 'r') {
          const rPr = findChild(node, 'rPr');
          const rBoldEl = findChild(rPr, 'b');
          const bold = rBoldEl ? isToggleOn(rBoldEl) : pBold;
          const italic = isToggleOn(findChild(rPr, 'i'));
          const underline = isToggleOn(findChild(rPr, 'u'));

          const hlEl = findChild(rPr, 'highlight');
          const hlVal = getAttr(hlEl, 'val');
          const highlighted =
            Boolean(hlVal && hlVal.toLowerCase() !== 'none') ||
            Boolean(pHighlight);

          const rShd = findChild(rPr, 'shd');
          const shaded =
            esShadingActivo(getAttr(rShd, 'fill')) || paragraphShaded;

          const colorEl = findChild(rPr, 'color');
          const colorHex = normalizarHexColor(getAttr(colorEl, 'val')) || pColorHex;

          // Extraer texto del run (<w:t> y <w:tab/>)
          let runText = '';
          for (let j = 0; j < node.childNodes.length; j += 1) {
            const child = node.childNodes[j];
            if (child.nodeType !== 1) continue;
            if (child.localName === 't') {
              runText += child.textContent || '';
            } else if (child.localName === 'tab') {
              runText += ' ';
            } else if (child.localName === 'br') {
              if (runText) {
                segments.push({
                  text: runText,
                  bold,
                  italic,
                  underline,
                  highlighted: highlighted || shaded,
                  colorHex,
                });
                runText = '';
              }
              if (segments.length > 0) {
                rawLines.push({ segments, listFmt });
                segments = [];
              }
            }
          }

          if (runText) {
            segments.push({
              text: runText,
              bold,
              italic,
              underline,
              highlighted: highlighted || shaded,
              colorHex,
            });
          }
        } else if (name === 'hyperlink' || name === 'smartTag' || name === 'sdtContent') {
          walkParagraphNodes(node);
        }
      }
    };

    walkParagraphNodes(p);
    if (segments.length > 0) {
      rawLines.push({ segments, listFmt });
    }
  }

  return rawLines;
}

// Resume las métricas visuales de un conjunto de segmentos de texto
function resumirSegmentos(segments) {
  const fullText = segments
    .map((s) => s.text)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();

  let totalChars = 0;
  let highlightChars = 0;
  let boldChars = 0;
  let italicChars = 0;
  let underlineChars = 0;
  let nonNeutralColorChars = 0;
  const colorCounts = new Map();

  for (const seg of segments) {
    const trimmed = seg.text.replace(/\s+/g, '');
    const len = trimmed.length;
    if (len === 0) continue;
    totalChars += len;

    if (seg.highlighted) highlightChars += len;
    if (seg.bold) boldChars += len;
    if (seg.italic) italicChars += len;
    if (seg.underline) underlineChars += len;

    const hex = seg.colorHex || 'DEFAULT_DARK';
    colorCounts.set(hex, (colorCounts.get(hex) || 0) + len);
    if (seg.colorHex && !esColorNeutroOscuro(seg.colorHex)) {
      nonNeutralColorChars += len;
    }
  }

  // Color dominante de esta línea
  let dominantColor = 'DEFAULT_DARK';
  let maxColorLen = 0;
  for (const [hex, count] of colorCounts.entries()) {
    if (count > maxColorLen) {
      maxColorLen = count;
      dominantColor = hex;
    }
  }

  const denom = Math.max(1, totalChars);
  return {
    text: fullText,
    totalChars,
    highlightRatio: highlightChars / denom,
    boldRatio: boldChars / denom,
    italicRatio: italicChars / denom,
    underlineRatio: underlineChars / denom,
    colorRatio: nonNeutralColorChars / denom,
    dominantColor,
  };
}

// Divide una línea que trae opciones horizontales ("¿Pregunta? A) Op1 B) Op2 C) Op3")
// conservando el formato carácter por carácter de cada opción
function expandirLineaHorizontal(rawLine) {
  const fullConcat = rawLine.segments.map((s) => s.text).join('');
  const matches = fullConcat.match(INLINE_OPTIONS_COUNT_REGEX) || [];
  if (matches.length < 2) {
    return [ { ...resumirSegmentos(rawLine.segments), listFmt: rawLine.listFmt } ];
  }

  // Ubicar posiciones de cada marcador A) / B) / C) / D)
  const splitRegex = /(?:^|\s)([A-Ea-e]\s*[).:-]\s*)/g;
  const starts = [];
  let m;
  while ((m = splitRegex.exec(fullConcat)) !== null) {
    const offset = m.index + (m[0].length - m[1].length);
    starts.push(offset);
  }

  if (starts.length < 2) {
    return [ { ...resumirSegmentos(rawLine.segments), listFmt: rawLine.listFmt } ];
  }

  // Mapear cada carácter a su estilo de run
  const charMeta = [];
  for (const seg of rawLine.segments) {
    for (let i = 0; i < seg.text.length; i += 1) {
      charMeta.push({
        ch: seg.text[i],
        bold: seg.bold,
        underline: seg.underline,
        highlighted: seg.highlighted,
        colorHex: seg.colorHex,
      });
    }
  }

  const sliceToSegments = (from, to) => {
    const slice = charMeta.slice(from, to);
    if (slice.length === 0) return [];
    const grouped = [];
    let curr = {
      text: slice[0].ch,
      bold: slice[0].bold,
      underline: slice[0].underline,
      highlighted: slice[0].highlighted,
      colorHex: slice[0].colorHex,
    };
    for (let i = 1; i < slice.length; i += 1) {
      const c = slice[i];
      if (
        c.bold === curr.bold &&
        c.underline === curr.underline &&
        c.highlighted === curr.highlighted &&
        c.colorHex === curr.colorHex
      ) {
        curr.text += c.ch;
      } else {
        grouped.push(curr);
        curr = {
          text: c.ch,
          bold: c.bold,
          underline: c.underline,
          highlighted: c.highlighted,
          colorHex: c.colorHex,
        };
      }
    }
    grouped.push(curr);
    return grouped;
  };

  const expanded = [];
  if (starts[0] > 0) {
    const stemSegs = sliceToSegments(0, starts[0]);
    const resumenStem = resumirSegmentos(stemSegs);
    if (resumenStem.text) {
      expanded.push({ ...resumenStem, listFmt: null });
    }
  }

  for (let idx = 0; idx < starts.length; idx += 1) {
    const from = starts[idx];
    const to = idx + 1 < starts.length ? starts[idx + 1] : charMeta.length;
    const optSegs = sliceToSegments(from, to);
    const resumenOpt = resumirSegmentos(optSegs);
    if (resumenOpt.text) {
      expanded.push({ ...resumenOpt, listFmt: null });
    }
  }

  return expanded;
}

function tieneMarcaTextoCorrecta(texto) {
  return (
    /\((?:respuesta\s+)?correcta\)/i.test(texto) ||
    /\[x\]/i.test(texto) ||
    /✅|✓/.test(texto) ||
    /^\*\s*\S/.test(texto.trim())
  );
}

function limpiarTextoOpcion(raw) {
  return raw
    .replace(/^[•*-]\s*/, '')
    .replace(/^[A-Ea-e]\s*[).:-]\s*/, '')
    .replace(/\s*\((?:respuesta\s+)?correcta\)\s*$/i, '')
    .replace(/\s*\[x\]\s*$/i, '')
    .replace(/[✅✓]/g, '')
    .trim();
}

function limpiarEnunciadoPregunta(raw) {
  return raw.replace(/^\d+\s*[).:-]\s*/, '').trim();
}

function esLineaOpcion(linea) {
  if (!linea?.text) return false;
  if (OPTION_PREFIX_REGEX.test(linea.text)) return true;
  if (/^[•]\s+\S/.test(linea.text)) return true;
  if (
    linea.listFmt &&
    (linea.listFmt === 'upperLetter' ||
      linea.listFmt === 'lowerLetter' ||
      linea.listFmt === 'bullet')
  ) {
    return true;
  }
  return false;
}

// Decide cuál de las opciones de una pregunta es la correcta comparando señales de resaltado/color/negrita
function resolverOpcionCorrecta(opcionesConMetricas, letraExplicita = null) {
  if (opcionesConMetricas.length === 0) return { index: 0, motivo: 'default' };

  // 0. Si hubo una línea explícita "Respuesta correcta: B"
  if (letraExplicita) {
    const idx =
      letraExplicita.toUpperCase().charCodeAt(0) - 'A'.charCodeAt(0);
    if (idx >= 0 && idx < opcionesConMetricas.length) {
      return { index: idx, motivo: 'respuesta_explicita' };
    }
  }

  // 1. Marca explícita en el texto: "(Correcta)", "✅", "*"
  const idxExplicita = opcionesConMetricas.findIndex((o) => o.explicitMarker);
  if (idxExplicita !== -1) {
    return { index: idxExplicita, motivo: 'marca_texto' };
  }

  // 2. Resaltador de Word (<w:highlight>) o sombreado de fondo (<w:shd>)
  const maxHighlight = Math.max(
    ...opcionesConMetricas.map((o) => o.highlightRatio)
  );
  const minHighlight = Math.min(
    ...opcionesConMetricas.map((o) => o.highlightRatio)
  );
  if (maxHighlight >= 0.35 && maxHighlight - minHighlight >= 0.25) {
    const idx = opcionesConMetricas.findIndex(
      (o) => o.highlightRatio === maxHighlight
    );
    return { index: idx, motivo: 'resaltado' };
  }

  // 3. Color de fuente destacado (ej. opción correcta en verde/color mientras las demás son negras)
  const maxColor = Math.max(...opcionesConMetricas.map((o) => o.colorRatio));
  const minColor = Math.min(...opcionesConMetricas.map((o) => o.colorRatio));
  if (maxColor >= 0.35 && maxColor - minColor >= 0.25) {
    const idx = opcionesConMetricas.findIndex((o) => o.colorRatio === maxColor);
    return { index: idx, motivo: 'color_fuente' };
  }

  // 3b. Color dominante distinto de la mayoría (por si usaron un azul/bordó oscuro distinto del negro)
  const conteoColores = new Map();
  for (const o of opcionesConMetricas) {
    conteoColores.set(
      o.dominantColor,
      (conteoColores.get(o.dominantColor) || 0) + 1
    );
  }
  if (conteoColores.size === 2 && opcionesConMetricas.length >= 3) {
    for (const [colorHex, count] of conteoColores.entries()) {
      if (count === 1 && colorHex !== 'DEFAULT_DARK') {
        const idx = opcionesConMetricas.findIndex(
          (o) => o.dominantColor === colorHex
        );
        return { index: idx, motivo: 'color_diferenciado' };
      }
    }
  }

  // 4. Negrita diferencial (una opción en negrita y las demás normales)
  const maxBold = Math.max(...opcionesConMetricas.map((o) => o.boldRatio));
  const minBold = Math.min(...opcionesConMetricas.map((o) => o.boldRatio));
  if (maxBold >= 0.45 && maxBold - minBold >= 0.3) {
    const idx = opcionesConMetricas.findIndex((o) => o.boldRatio === maxBold);
    return { index: idx, motivo: 'negrita' };
  }

  // 5. Subrayado diferencial
  const maxUnderline = Math.max(
    ...opcionesConMetricas.map((o) => o.underlineRatio)
  );
  const minUnderline = Math.min(
    ...opcionesConMetricas.map((o) => o.underlineRatio)
  );
  if (maxUnderline >= 0.45 && maxUnderline - minUnderline >= 0.3) {
    const idx = opcionesConMetricas.findIndex(
      (o) => o.underlineRatio === maxUnderline
    );
    return { index: idx, motivo: 'subrayado' };
  }

  return { index: 0, motivo: 'sin_marca' };
}

// Extrae título, subtítulo/ejes y la explicación introductoria del módulo a partir de los párrafos previos a la primera pregunta
function extraerInfoModuloDeEncabezado(lineasPrevias) {
  if (!Array.isArray(lineasPrevias) || lineasPrevias.length === 0) {
    return { titulo: '', subtitulo: '', explicacion: '' };
  }

  let titulo = '';
  let subtitulo = '';
  const parrafosExplicacion = [];

  // Verificar primero si hay etiquetas explícitas ("Título:", "Público:", "Explicación:", "Descripción:")
  const restantes = [];
  for (const item of lineasPrevias) {
    const t = item.text.trim();
    if (!t) continue;

    // Ignorar encabezados de sección tipo "Bloque 1: Hábitos Diarios...", "Escala de Puntajes", "Clave de Corrección"
    if (
      /^(?:bloque|secci[oó]n|parte|unidad)\s+\d+\b/i.test(t) ||
      /^(?:escala\s+de\s+puntajes|clave\s+de\s+correcci[oó]n)\b/i.test(t)
    ) {
      continue;
    }

    const matchTitulo = t.match(/^(?:t[ií]tulo|m[oó]dulo(?:\s+\d+)?)\s*:\s*(.+)$/i);
    if (matchTitulo && !titulo && t.length < 120) {
      titulo = matchTitulo[1].trim();
      continue;
    }

    const matchSub = t.match(/^(?:subt[ií]tulo|p[uú]blico|destinatarios|ejes?)\s*:\s*(.+)$/i);
    if (matchSub && !subtitulo && t.length < 160) {
      subtitulo = matchSub[1].trim();
      continue;
    }

    const matchExp = t.match(/^(?:explicaci[oó]n|descripci[oó]n|resumen|objetivo|presentaci[oó]n)\s*:\s*(.+)$/i);
    if (matchExp) {
      parrafosExplicacion.push(matchExp[1].trim());
      continue;
    }

    restantes.push(item);
  }

  if (restantes.length === 1) {
    const unica = restantes[0].text;
    // Si es una frase corta tipo encabezado sin punto final, es título; si es párrafo descriptivo, es explicación
    if (!titulo && unica.length <= 95 && !/\.\s*$/.test(unica)) {
      titulo = unica;
    } else {
      parrafosExplicacion.push(unica);
    }
  } else if (restantes.length === 2) {
    if (!titulo && restantes[0].text.length <= 120) {
      titulo = restantes[0].text;
      parrafosExplicacion.push(restantes[1].text);
    } else {
      parrafosExplicacion.push(restantes[0].text, restantes[1].text);
    }
  } else if (restantes.length >= 3) {
    let cursor = 0;
    if (!titulo && restantes[0].text.length <= 120) {
      titulo = restantes[0].text;
      cursor = 1;
    }
    // Si la segunda línea es un subtítulo corto o en cursiva (ej: "30 Preguntas de Gestión, Infraestructura...")
    // y después viene el párrafo explicativo más extenso:
    const candidatoSub = restantes[cursor];
    const siguienteParrafo = restantes[cursor + 1];
    if (
      !subtitulo &&
      candidatoSub &&
      siguienteParrafo &&
      (candidatoSub.italicRatio >= 0.5 ||
        (candidatoSub.text.length <= 140 &&
          !/\.\s*$/.test(candidatoSub.text) &&
          siguienteParrafo.text.length > candidatoSub.text.length))
    ) {
      subtitulo = candidatoSub.text;
      cursor += 1;
    }

    for (let k = cursor; k < restantes.length; k += 1) {
      parrafosExplicacion.push(restantes[k].text);
    }
  }

  return {
    titulo: limpiarTituloModulo(titulo),
    subtitulo: limpiarSubtituloModulo(subtitulo),
    explicacion: limpiarExplicacionModulo(parrafosExplicacion.join(' ')),
  };
}

/**
 * Parsea un ArrayBuffer de un archivo .docx y devuelve tanto las preguntas detectadas
 * como la información introductoria del módulo (`moduloInfo`: título, subtítulo y explicación).
 * @param {ArrayBuffer} arrayBuffer
 * @param {DOMParser} [customDomParser] - Opcional para tests en Node
 */
export async function parseDocxModulo(arrayBuffer, customDomParser = null) {
  const rawLines = await extraerLineasDesdeXml(arrayBuffer, customDomParser);

  // Expandir opciones horizontales y filtrar líneas vacías
  const lines = [];
  for (const rl of rawLines) {
    const expandidas = expandirLineaHorizontal(rl);
    for (const item of expandidas) {
      if (item.text && item.text.length >= 2) {
        lines.push(item);
      }
    }
  }

  const preguntasDetectadas = [];
  const lineasEncabezado = [];
  let primeraPreguntaEncontrada = false;
  let temaCursor = 0;
  let i = 0;

  while (i < lines.length) {
    const actual = lines[i];

    // Ignorar si esta línea suelta es una opción huérfana sin enunciado previo
    if (esLineaOpcion(actual)) {
      i += 1;
      continue;
    }

    // Mirar hacia adelante: ¿la línea siguiente inicia un bloque de opciones A) / B) / viñetas?
    const siguiente = lines[i + 1];
    if (siguiente && esLineaOpcion(siguiente)) {
      primeraPreguntaEncontrada = true;
      const enunciado = limpiarEnunciadoPregunta(actual.text);
      const opcionesRaw = [];
      let letraCorrectaExplicita = null;
      let datoExtra = '';

      let cursor = i + 1;
      while (cursor < lines.length && opcionesRaw.length < 5) {
        const cand = lines[cursor];
        if (esLineaOpcion(cand)) {
          const letraMatch = cand.text.match(OPTION_PREFIX_REGEX);
          if (
            opcionesRaw.length >= 2 &&
            letraMatch &&
            letraMatch[1].toUpperCase() === 'A'
          ) {
            break;
          }

          const textoLimpio = limpiarTextoOpcion(cand.text);
          if (textoLimpio) {
            opcionesRaw.push({
              texto: textoLimpio,
              explicitMarker: tieneMarcaTextoCorrecta(cand.text),
              highlightRatio: cand.highlightRatio,
              colorRatio: cand.colorRatio,
              boldRatio: cand.boldRatio,
              underlineRatio: cand.underlineRatio,
              dominantColor: cand.dominantColor,
            });
          }
          cursor += 1;
          continue;
        }

        const respMatch = cand.text.match(RESPUESTA_LETRA_REGEX);
        if (respMatch && opcionesRaw.length >= 2) {
          letraCorrectaExplicita = respMatch[1];
          cursor += 1;
          continue;
        }

        const datoMatch = cand.text.match(DATO_EXTRA_REGEX);
        if (datoMatch && opcionesRaw.length >= 2) {
          datoExtra = datoMatch[1].trim();
          cursor += 1;
          continue;
        }

        break;
      }

      if (enunciado && opcionesRaw.length >= 2) {
        const { index: idxCorrecta, motivo } = resolverOpcionCorrecta(
          opcionesRaw,
          letraCorrectaExplicita
        );
        const tema = TEMAS_DISPONIBLES[temaCursor % TEMAS_DISPONIBLES.length];
        temaCursor += 1;

        preguntasDetectadas.push({
          pregunta: enunciado,
          opciones: opcionesRaw.map((op, idx) => ({
            texto: op.texto,
            esCorrecta: idx === idxCorrecta,
          })),
          datoExtra,
          tema: tema.name,
          emoji: tema.emoji,
          deteccionCorrecta: motivo,
        });
      }

      i = cursor;
    } else {
      if (!primeraPreguntaEncontrada) {
        lineasEncabezado.push(actual);
      }
      i += 1;
    }
  }

  const moduloInfo = extraerInfoModuloDeEncabezado(lineasEncabezado);

  return {
    moduloInfo,
    preguntas: preguntasDetectadas,
  };
}

// Helper de compatibilidad que devuelve solo el array de preguntas
export async function parseQuestionsFromDocx(arrayBuffer, customDomParser = null) {
  const { preguntas } = await parseDocxModulo(arrayBuffer, customDomParser);
  return preguntas;
}
