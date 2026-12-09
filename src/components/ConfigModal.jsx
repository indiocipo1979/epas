// ─── ConfigModal.jsx ───
// Modal de Configuración de la Trivia EPAS.
// Optimizado para pantallas táctiles de celulares y tablets (vertical y horizontal).

import { motion, AnimatePresence } from 'framer-motion';
import { PREGUNTAS_POR_PARTIDA, getModulosConfigurados } from '../data/questions';

export default function ConfigModal({
  abierto,
  onCerrar,
  modulos,
  moduloSeleccionado,
  onSeleccionarModulo,
  conteoPorModulo = {},
}) {
  const listaModulos = modulos || getModulosConfigurados();

  return (
    <AnimatePresence>
      {abierto && (
        <motion.div
          className="fixed inset-0 z-[120] flex items-end sm:items-center justify-center p-2 sm:p-4 font-game"
          style={{
            background: 'rgba(13, 32, 63, 0.80)',
            backdropFilter: 'blur(8px)',
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onCerrar}
        >
          <motion.div
            className="relative w-full max-w-2xl bg-white rounded-t-3xl sm:rounded-3xl shadow-2xl overflow-hidden border-2 sm:border-4 border-[#29ABE2]/40 max-h-[92dvh] flex flex-col"
            initial={{ scale: 0.95, y: 32, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 24, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 25 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header institucional EPAS */}
            <div
              className="px-4 py-3.5 sm:px-6 sm:py-5 flex items-center justify-between gap-3 flex-shrink-0"
              style={{
                background:
                  'linear-gradient(135deg, #1A3A6B 0%, #15538F 60%, #29ABE2 100%)',
              }}
            >
              <div className="min-w-0">
                <div className="inline-flex items-center gap-1.5 bg-white/15 border border-white/25 px-2.5 py-0.5 rounded-full text-[10px] sm:text-[11px] font-black uppercase tracking-wider text-[#FFD700] mb-0.5">
                  ⚙️ Configuración de Partida
                </div>
                <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-white leading-tight">
                  Módulos Temáticos EPAS
                </h2>
                <p className="text-white/85 text-xs sm:text-sm font-bold mt-0.5 leading-snug">
                  Tocá el módulo deseado según el público participante.
                </p>
              </div>
              <button
                onClick={onCerrar}
                aria-label="Cerrar configuración"
                className="w-11 h-11 rounded-full bg-white/15 active:bg-white/30 hover:bg-white/25 text-white font-black text-lg flex items-center justify-center transition-colors flex-shrink-0 cursor-pointer"
              >
                ✕
              </button>
            </div>

            {/* Lista de Módulos desplazable con buen espaciado táctil */}
            <div className="p-3.5 sm:p-5 md:p-6 space-y-3 overflow-y-auto flex-1 bg-[#F4F9FF]">
              {listaModulos.map((mod) => {
                const activo = moduloSeleccionado === mod.id;
                const totalBanco = conteoPorModulo[mod.id] ?? 0;
                const disponible = mod.habilitado && totalBanco > 0;

                return (
                  <motion.button
                    key={mod.id}
                    type="button"
                    disabled={!disponible}
                    onClick={() => {
                      if (disponible) {
                        onSeleccionarModulo(mod.id);
                      }
                    }}
                    whileTap={disponible ? { scale: 0.985 } : {}}
                    className={`w-full text-left rounded-2xl p-3.5 sm:p-4 md:p-5 border-2 transition-all relative ${
                      !disponible
                        ? 'bg-slate-100 border-dashed border-slate-300 opacity-70 cursor-not-allowed'
                        : activo
                          ? 'bg-white border-[#29ABE2] shadow-lg ring-4 ring-[#29ABE2]/20 cursor-pointer'
                          : 'bg-white border-slate-200 active:border-[#29ABE2] hover:border-[#1A3A6B]/40 shadow-sm cursor-pointer'
                    }`}
                  >
                    <div className="flex items-start gap-3 sm:gap-4">
                      {/* Ícono del módulo */}
                      <div
                        className="w-11 h-11 sm:w-14 sm:h-14 rounded-2xl flex items-center justify-center text-2xl sm:text-3xl flex-shrink-0 shadow-md"
                        style={{
                          backgroundColor: disponible
                            ? mod.badgeColor
                            : '#94A3B8',
                          color: '#FFFFFF',
                        }}
                      >
                        {mod.icono}
                      </div>

                      {/* Contenido */}
                      <div className="flex-1 min-w-0">
                        <div className="flex flex-wrap items-center justify-between gap-1.5 mb-1">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span
                              className="text-[10px] sm:text-[11px] font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full text-white"
                              style={{
                                backgroundColor: disponible
                                  ? mod.badgeColor
                                  : '#64748B',
                              }}
                            >
                              Módulo {mod.numero}
                            </span>
                            <h3 className="text-base sm:text-lg md:text-xl font-black text-[#1A3A6B] leading-tight">
                              {mod.titulo}
                            </h3>
                          </div>

                          {/* Estado */}
                          {!mod.habilitado ? (
                            <span className="text-[10px] sm:text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-600">
                              Próximamente
                            </span>
                          ) : totalBanco === 0 ? (
                            <span className="text-[10px] sm:text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700">
                              Sin preguntas
                            </span>
                          ) : activo ? (
                            <span className="text-[11px] sm:text-xs font-black uppercase px-2.5 py-1 rounded-full bg-emerald-500 text-white shadow-sm flex items-center gap-1">
                              ✓ Activo
                            </span>
                          ) : (
                            <span className="text-[11px] sm:text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#29ABE2]/10 text-[#1A3A6B]">
                              Elegir
                            </span>
                          )}
                        </div>

                        {/* Público sugerido / Ejes */}
                        {mod.publico && (
                          <p className="text-[11px] sm:text-xs font-extrabold text-[#E5007D] mb-1 leading-snug">
                            👥 {mod.publico}
                          </p>
                        )}

                        {/* Explicación del módulo */}
                        {mod.descripcion && (
                          <p className="text-xs sm:text-sm text-slate-600 font-semibold leading-relaxed">
                            {mod.descripcion}
                          </p>
                        )}

                        {/* Info de rotación */}
                        {disponible && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] font-extrabold text-[#1A3A6B]/85">
                            <span className="bg-[#29ABE2]/12 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border border-[#29ABE2]/25">
                              📚 {totalBanco} en banco
                            </span>
                            <span className="bg-[#FFD700]/25 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border border-[#F7941D]/30">
                              🎲 {PREGUNTAS_POR_PARTIDA} al azar por partida
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.button>
                );
              })}
            </div>

            {/* Footer del modal con safe-area */}
            <div className="px-4 py-3 sm:px-6 sm:py-4 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2.5 flex-shrink-0 safe-pb-footer">
              <p className="text-[11px] sm:text-xs font-bold text-slate-500 text-center sm:text-left">
                💾 Tu elección queda guardada para las siguientes partidas.
              </p>
              <button
                type="button"
                onClick={onCerrar}
                className="w-full sm:w-auto min-h-[48px] px-7 py-3 rounded-full font-black text-sm sm:text-base text-white shadow-lg transition-transform active:scale-95 cursor-pointer"
                style={{
                  background:
                    'linear-gradient(135deg, #1A3A6B 0%, #29ABE2 100%)',
                }}
              >
                ✓ Aplicar y Volver
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
