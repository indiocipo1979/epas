// ─── ImportModal.jsx ───
// Importador de archivos Word (.docx) vinculado al panel de cada módulo.
// Extrae automáticamente del documento Word:
//   1. La identidad y EXPLICACIÓN del módulo (título, subtítulo/ejes y párrafo explicativo inicial).
//   2. Las preguntas y sus opciones (A, B, C o D), detectando la opción correcta resaltada
//      por color de fuente (ej. verde), resaltador de Word, sombreado o negrita.

import { useState } from 'react';
import { motion } from 'framer-motion';
import { MODULO_DEFAULT, getModulosConfigurados } from '../data/questions';
import { parseDocxModulo } from '../utils/docxParser';

const LETTERS = ['A', 'B', 'C', 'D', 'E'];

const ETIQUETA_DETECCION = {
  resaltado: { texto: 'Resaltado detectado', ok: true },
  color_fuente: { texto: 'Color resaltado detectado', ok: true },
  color_diferenciado: { texto: 'Color detectado', ok: true },
  negrita: { texto: 'Negrita detectada', ok: true },
  subrayado: { texto: 'Subrayado detectado', ok: true },
  marca_texto: { texto: 'Marca detectada', ok: true },
  respuesta_explicita: { texto: 'Respuesta indicada', ok: true },
  sin_marca: { texto: 'Revisar opción correcta', ok: false },
};

export default function ImportModal({
  moduloInicial = MODULO_DEFAULT,
  modulosDisponibles,
  cantidadActualModulo = 0,
  onImport,
  onClose,
}) {
  const listaModulos = modulosDisponibles || getModulosConfigurados();
  const [moduloDestino, setModuloDestino] = useState(moduloInicial);
  const [modoCarga, setModoCarga] = useState(
    cantidadActualModulo > 0 ? 'reemplazar' : 'agregar'
  );
  const [file, setFile] = useState(null);
  const [parsing, setParsing] = useState(false);
  const [preview, setPreview] = useState([]);
  const [error, setError] = useState(null);

  // Información introductoria del módulo leída del encabezado del Word
  const [infoDetectadaEnDoc, setInfoDetectadaEnDoc] = useState(false);
  const [aplicarInfoModulo, setAplicarInfoModulo] = useState(false);
  const [infoModuloForm, setInfoModuloForm] = useState({
    titulo: '',
    publico: '',
    descripcion: '',
  });

  const moduloMeta =
    listaModulos.find((m) => m.id === moduloDestino) || listaModulos[0];

  const handleFileChange = (e) => {
    const selected = e.target.files?.[0];
    if (!selected) return;
    const lower = selected.name.toLowerCase();
    if (lower.endsWith('.docx')) {
      setFile(selected);
      setError(null);
      procesarArchivo(selected);
    } else if (lower.endsWith('.doc')) {
      setError(
        'El archivo está en formato Word antiguo (.doc). En Word elegí "Guardar como → Documento de Word (.docx)" y volvé a subirlo para conservar el resaltado y los colores.'
      );
    } else {
      setError('Por favor seleccioná un archivo de Word válido (.docx).');
    }
  };

  const procesarArchivo = async (archivo) => {
    setParsing(true);
    setPreview([]);
    setInfoDetectadaEnDoc(false);
    try {
      const arrayBuffer = await archivo.arrayBuffer();
      const { moduloInfo, preguntas: detectadas } =
        await parseDocxModulo(arrayBuffer);

      if (detectadas.length === 0) {
        setError(
          'No se encontraron preguntas con opciones (A, B, C...) en el documento. Verificá el formato del archivo .docx.'
        );
      } else {
        setPreview(detectadas);

        const hayExplicacionOTitulo = Boolean(
          moduloInfo.explicacion || moduloInfo.titulo || moduloInfo.subtitulo
        );
        setInfoDetectadaEnDoc(hayExplicacionOTitulo);
        setAplicarInfoModulo(hayExplicacionOTitulo);
        setInfoModuloForm({
          titulo: moduloInfo.titulo || moduloMeta.titulo || '',
          publico: moduloInfo.subtitulo || moduloMeta.publico || '',
          descripcion: moduloInfo.explicacion || moduloMeta.descripcion || '',
        });
      }
    } catch (e) {
      console.error('Error leyendo .docx:', e);
      setError(
        'No se pudo procesar el archivo .docx. Verificá que no esté dañado ni protegido con contraseña.'
      );
    } finally {
      setParsing(false);
    }
  };

  const marcarCorrectaPreview = (qIdx, optIdx) => {
    setPreview((prev) =>
      prev.map((q, i) =>
        i === qIdx
          ? {
              ...q,
              deteccionCorrecta: 'marca_texto',
              opciones: q.opciones.map((op, oi) => ({
                ...op,
                esCorrecta: oi === optIdx,
              })),
            }
          : q
      )
    );
  };

  const editarDatoPreview = (qIdx, nuevoDato) => {
    setPreview((prev) =>
      prev.map((q, i) => (i === qIdx ? { ...q, datoExtra: nuevoDato } : q))
    );
  };

  const quitarDePreview = (qIdx) => {
    setPreview((prev) => prev.filter((_, i) => i !== qIdx));
  };

  const sinMarcaCount = preview.filter(
    (p) => p.deteccionCorrecta === 'sin_marca'
  ).length;

  const confirmarImportacion = () => {
    const metaParaGuardar = aplicarInfoModulo
      ? {
          titulo: infoModuloForm.titulo.trim() || moduloMeta.titulo,
          publico: infoModuloForm.publico.trim() || moduloMeta.publico,
          descripcion:
            infoModuloForm.descripcion.trim() || moduloMeta.descripcion,
          habilitado: true,
        }
      : null;

    onImport(
      moduloDestino,
      preview.map((q) => ({
        modulo: moduloDestino,
        emoji: q.emoji,
        tema: q.tema,
        pregunta: q.pregunta,
        opciones: q.opciones,
        datoExtra: q.datoExtra || '',
      })),
      modoCarga,
      metaParaGuardar
    );
  };

  return (
    <div className="fixed inset-0 z-[500] flex items-end sm:items-center justify-center p-2 sm:p-4 bg-slate-950/90 backdrop-blur-md">
      <motion.div
        className="bg-slate-800 w-full max-w-4xl max-h-[94dvh] rounded-t-3xl sm:rounded-3xl border border-white/15 shadow-2xl overflow-hidden flex flex-col"
        initial={{ scale: 0.95, y: 20, opacity: 0 }}
        animate={{ scale: 1, y: 0, opacity: 1 }}
      >
        {/* Header */}
        <div className="p-5 md:p-6 border-b border-white/10 flex justify-between items-start gap-4 bg-slate-900/60">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-black bg-cyan-500/15 text-cyan-300 border border-cyan-500/30 mb-2">
              <span>{moduloMeta.icono}</span>
              <span>
                Destino: Módulo {moduloMeta.numero} · {moduloMeta.titulo}
              </span>
            </div>
            <h2 className="text-xl md:text-2xl font-black text-white flex items-center gap-2">
              📄 Subir Cuestionario Word (.docx)
            </h2>
            <p className="text-white/60 text-xs font-semibold mt-1">
              Lee automáticamente la{' '}
              <strong className="text-cyan-300">
                explicación introductoria del módulo
              </strong>
              , cada pregunta y la opción correcta{' '}
              <strong className="text-emerald-400">
                resaltada con color, marcador o negrita
              </strong>
              .
            </p>
          </div>
          <button
            onClick={onClose}
            className="w-9 h-9 rounded-full bg-white/5 hover:bg-white/15 text-white/60 hover:text-white flex items-center justify-center font-bold transition-colors cursor-pointer"
          >
            ✕
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-5 md:p-6 space-y-5">
          {/* Configuración de destino y modo */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 bg-slate-900/40 p-4 rounded-2xl border border-white/10">
            <div>
              <label className="text-[11px] font-black uppercase text-white/50 mb-1.5 block">
                Módulo de destino
              </label>
              <select
                value={moduloDestino}
                onChange={(e) => setModuloDestino(e.target.value)}
                className="w-full bg-slate-800 border border-white/15 rounded-xl p-3 text-sm text-white font-bold outline-none focus:border-cyan-500 cursor-pointer"
              >
                {listaModulos.map((mod) => (
                  <option key={mod.id} value={mod.id}>
                    {mod.icono} Módulo {mod.numero}: {mod.titulo}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="text-[11px] font-black uppercase text-white/50 mb-1.5 block">
                Modo de carga en el módulo
              </label>
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => setModoCarga('reemplazar')}
                  className={`p-3 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                    modoCarga === 'reemplazar'
                      ? 'bg-amber-500/20 border-amber-400 text-amber-300'
                      : 'bg-slate-800 border-white/10 text-white/50 hover:text-white'
                  }`}
                >
                  🔄 Reemplazar módulo
                </button>
                <button
                  type="button"
                  onClick={() => setModoCarga('agregar')}
                  className={`p-3 rounded-xl text-xs font-black border transition-all cursor-pointer ${
                    modoCarga === 'agregar'
                      ? 'bg-cyan-500/20 border-cyan-400 text-cyan-300'
                      : 'bg-slate-800 border-white/10 text-white/50 hover:text-white'
                  }`}
                >
                  ➕ Sumar al módulo
                </button>
              </div>
            </div>
          </div>

          {/* Dropzone */}
          <div className="relative border-2 border-dashed border-cyan-500/35 rounded-2xl p-7 text-center hover:border-cyan-400 transition-all bg-white/[0.03] group">
            <input
              type="file"
              accept=".docx"
              onChange={handleFileChange}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
            <div className="text-4xl mb-2 group-hover:scale-110 transition-transform">
              📄
            </div>
            <p className="text-white font-black text-base">
              {file
                ? `Archivo seleccionado: ${file.name}`
                : 'Arrastrá el archivo Word (.docx) o hacé clic aquí para subirlo'}
            </p>
            <p className="text-white/45 text-xs mt-1 font-bold">
              Extrae el título, subtítulo y explicación del encabezado del Word
              junto con todas las preguntas y respuestas resaltadas
            </p>
          </div>

          {error && (
            <div className="p-4 bg-red-500/15 border border-red-500/40 text-red-300 rounded-xl text-xs md:text-sm font-bold">
              {error}
            </div>
          )}

          {parsing && (
            <div className="text-center p-8">
              <div className="animate-spin text-3xl mb-3">⌛</div>
              <p className="text-white font-bold text-sm">
                Leyendo explicación del módulo, preguntas y opciones resaltadas...
              </p>
            </div>
          )}

          {/* ── Tarjeta de Explicación e Identidad del Módulo extraída del Word ── */}
          {preview.length > 0 && (
            <div className="rounded-2xl border border-cyan-400/35 bg-gradient-to-br from-cyan-950/50 to-slate-900/80 p-4 md:p-5 space-y-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <span className="text-lg">📘</span>
                  <div>
                    <h3 className="text-sm md:text-base font-black text-white">
                      {infoDetectadaEnDoc
                        ? 'Explicación del Módulo detectada en el Word'
                        : 'Información y Explicación del Módulo'}
                    </h3>
                    <p className="text-[11px] text-cyan-200/75 font-semibold">
                      Se mostrará en el selector de Configuración y en la
                      pantalla de inicio al elegir este módulo.
                    </p>
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-black text-cyan-300 bg-cyan-500/15 border border-cyan-400/30 px-3 py-1.5 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={aplicarInfoModulo}
                    onChange={(e) => setAplicarInfoModulo(e.target.checked)}
                    className="accent-cyan-400 w-4 h-4"
                  />
                  Guardar explicación en Módulo {moduloMeta.numero}
                </label>
              </div>

              {aplicarInfoModulo && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">
                      Título del módulo
                    </label>
                    <input
                      type="text"
                      value={infoModuloForm.titulo}
                      onChange={(e) =>
                        setInfoModuloForm((f) => ({
                          ...f,
                          titulo: e.target.value,
                        }))
                      }
                      placeholder="Ej: Trivia Institucional: EPAS Neuquén"
                      className="w-full bg-slate-900/80 border border-white/15 rounded-xl px-3 py-2 text-xs md:text-sm font-bold text-white outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div>
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">
                      Subtítulo / Ejes o Público
                    </label>
                    <input
                      type="text"
                      value={infoModuloForm.publico}
                      onChange={(e) =>
                        setInfoModuloForm((f) => ({
                          ...f,
                          publico: e.target.value,
                        }))
                      }
                      placeholder="Ej: Gestión, Infraestructura, Servicios..."
                      className="w-full bg-slate-900/80 border border-white/15 rounded-xl px-3 py-2 text-xs md:text-sm font-bold text-white outline-none focus:border-cyan-400"
                    />
                  </div>

                  <div className="md:col-span-2">
                    <label className="text-[10px] font-black uppercase text-white/50 block mb-1">
                      Explicación de lo que implica o representa este módulo
                    </label>
                    <textarea
                      value={infoModuloForm.descripcion}
                      onChange={(e) =>
                        setInfoModuloForm((f) => ({
                          ...f,
                          descripcion: e.target.value,
                        }))
                      }
                      placeholder="Explicación introductoria del módulo..."
                      className="w-full bg-slate-900/80 border border-white/15 rounded-xl px-3 py-2.5 text-xs md:text-sm text-white/90 leading-relaxed outline-none focus:border-cyan-400 h-24"
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {/* Preview editable de preguntas */}
          {preview.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center gap-2 flex-wrap">
                  <h3 className="text-white font-black text-sm md:text-base">
                    ✨ {preview.length} preguntas leídas correctamente
                  </h3>
                  {sinMarcaCount === 0 ? (
                    <span className="text-[11px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-full">
                      ✅ {preview.length}/{preview.length} respuestas resaltadas
                      detectadas
                    </span>
                  ) : (
                    <span className="text-[11px] font-black bg-amber-500/20 text-amber-300 border border-amber-500/30 px-2.5 py-0.5 rounded-full">
                      ⚠️ {sinMarcaCount} sin resaltado claro (tocá la opción
                      correcta para marcarla)
                    </span>
                  )}
                </div>

                {modoCarga === 'reemplazar' && (
                  <span className="text-[11px] font-black text-amber-300 bg-amber-500/15 border border-amber-500/30 px-3 py-1 rounded-full">
                    Reemplazará el banco actual de {moduloMeta.titulo}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {preview.map((p, i) => {
                  const badge =
                    ETIQUETA_DETECCION[p.deteccionCorrecta] ||
                    ETIQUETA_DETECCION.sin_marca;

                  return (
                    <div
                      key={i}
                      className={`bg-slate-900/60 border rounded-2xl p-4 text-left flex flex-col ${
                        badge.ok ? 'border-white/10' : 'border-amber-400/50'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-[11px] font-black text-cyan-400">
                            Pregunta #{i + 1}
                          </span>
                          <span
                            className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                              badge.ok
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-amber-500/20 text-amber-300'
                            }`}
                          >
                            {badge.ok ? '✓' : '⚠️'} {badge.texto}
                          </span>
                        </div>
                        <button
                          type="button"
                          onClick={() => quitarDePreview(i)}
                          title="Quitar de la importación"
                          className="text-xs text-white/35 hover:text-red-400 font-bold cursor-pointer"
                        >
                          ✕
                        </button>
                      </div>

                      <p className="text-sm font-bold text-white leading-snug mb-3">
                        {p.pregunta}
                      </p>

                      <div className="space-y-1.5 mb-3">
                        {p.opciones.map((op, oi) => (
                          <button
                            key={oi}
                            type="button"
                            onClick={() => marcarCorrectaPreview(i, oi)}
                            className={`w-full text-left text-xs p-2 rounded-xl flex items-center justify-between gap-2 transition-all cursor-pointer ${
                              op.esCorrecta
                                ? 'bg-emerald-500/25 text-emerald-200 border border-emerald-400/50 font-bold'
                                : 'bg-black/25 text-white/65 border border-transparent hover:border-white/15'
                            }`}
                          >
                            <span>
                              <strong className="mr-1.5">{LETTERS[oi]})</strong>
                              {op.texto}
                            </span>
                            {op.esCorrecta && <span>✅</span>}
                          </button>
                        ))}
                      </div>

                      <input
                        type="text"
                        value={p.datoExtra || ''}
                        onChange={(e) => editarDatoPreview(i, e.target.value)}
                        placeholder="Dato extra opcional al responder..."
                        className="mt-auto w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-xs text-white/90 placeholder:text-white/30 outline-none focus:border-cyan-500"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="p-4 sm:p-5 border-t border-white/10 bg-slate-900/80 flex flex-col sm:flex-row gap-2.5 sm:gap-3 safe-pb-footer">
          <button
            type="button"
            disabled={preview.length === 0}
            onClick={confirmarImportacion}
            className={`flex-1 py-3.5 px-6 rounded-2xl font-black text-sm md:text-base shadow-xl transition-all ${
              preview.length > 0
                ? 'bg-cyan-500 hover:bg-cyan-600 text-white cursor-pointer'
                : 'bg-white/5 text-white/25 cursor-not-allowed'
            }`}
          >
            🚀 {modoCarga === 'reemplazar' ? 'Reemplazar y guardar' : 'Guardar'}{' '}
            {preview.length} preguntas
            {aplicarInfoModulo ? ' + explicación' : ''} en Módulo{' '}
            {moduloMeta.numero}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-7 py-3.5 bg-white/5 hover:bg-white/10 text-white font-bold rounded-2xl transition-all cursor-pointer"
          >
            Cancelar
          </button>
        </div>
      </motion.div>
    </div>
  );
}
