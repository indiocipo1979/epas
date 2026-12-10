// ─── ConfigModal.jsx ───
// Selector múltiple de Módulos Temáticos EPAS.
// Permite activar 1, 2 o los 3 módulos simultáneamente según el jugador o grupo participante.

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  PREGUNTAS_POR_PARTIDA,
  getModulosConfigurados,
  limpiarTituloModulo,
  limpiarSubtituloModulo,
  limpiarExplicacionModulo,
} from '../data/questions';

export default function ConfigModal({
  abierto,
  onCerrar,
  modulos,
  modulosSeleccionados = [],
  onCambiarModulos,
  conteoPorModulo = {},
}) {
  const [avisoMinimo, setAvisoMinimo] = useState(false);
  const listaModulos = modulos || getModulosConfigurados();

  const idsDisponibles = listaModulos
    .filter((m) => m.habilitado && (conteoPorModulo[m.id] ?? 0) > 0)
    .map((m) => m.id);

  const seleccionadosSet = new Set(modulosSeleccionados);
  const todosSeleccionados =
    idsDisponibles.length > 1 &&
    idsDisponibles.every((id) => seleccionadosSet.has(id));

  const totalPreguntasCombinadas = idsDisponibles
    .filter((id) => seleccionadosSet.has(id))
    .reduce((acc, id) => acc + (conteoPorModulo[id] ?? 0), 0);

  const toggleModulo = (modId) => {
    setAvisoMinimo(false);
    if (seleccionadosSet.has(modId)) {
      if (modulosSeleccionados.length <= 1) {
        setAvisoMinimo(true);
        return;
      }
      onCambiarModulos(modulosSeleccionados.filter((id) => id !== modId));
    } else {
      onCambiarModulos([...modulosSeleccionados, modId]);
    }
  };

  const seleccionarSoloUno = (e, modId) => {
    e.stopPropagation();
    setAvisoMinimo(false);
    onCambiarModulos([modId]);
  };

  const seleccionarTodosDisponibles = () => {
    if (idsDisponibles.length === 0) return;
    setAvisoMinimo(false);
    onCambiarModulos(idsDisponibles);
  };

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
                  ⚙️ Selector de Módulos
                </div>
                <h2 className="text-xl sm:text-2xl md:text-3xl font-black text-white leading-tight">
                  Elegí qué módulos jugar
                </h2>
                <p className="text-white/90 text-xs sm:text-sm font-bold mt-0.5 leading-snug">
                  Podés marcar <strong>1, 2 o los 3 módulos</strong> al mismo
                  tiempo según el jugador.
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

            {/* Barra rápida superior: resumen + botón Combinar todos */}
            <div className="px-4 py-2.5 sm:px-6 bg-[#E8F5FD] border-b border-[#29ABE2]/25 flex flex-wrap items-center justify-between gap-2 flex-shrink-0">
              <span className="text-xs font-black text-[#1A3A6B]">
                🎯 Activos: {modulosSeleccionados.length} de{' '}
                {idsDisponibles.length || 1} disponibles (
                {totalPreguntasCombinadas} preguntas en pool)
              </span>

              {idsDisponibles.length > 1 && (
                <button
                  type="button"
                  onClick={seleccionarTodosDisponibles}
                  disabled={todosSeleccionados}
                  className={`px-3 py-1 rounded-full text-xs font-black transition-all ${
                    todosSeleccionados
                      ? 'bg-emerald-500 text-white cursor-default'
                      : 'bg-[#1A3A6B] hover:bg-[#132c52] text-white cursor-pointer shadow-sm'
                  }`}
                >
                  {todosSeleccionados
                    ? '✓ Todos combinados'
                    : `✨ Combinar los ${idsDisponibles.length} disponibles`}
                </button>
              )}
            </div>

            {avisoMinimo && (
              <div className="px-4 py-2 bg-amber-50 border-b border-amber-200 text-amber-800 text-xs font-extrabold text-center">
                ℹ️ Debe quedar al menos 1 módulo seleccionado. Tocá otro módulo
                si querés sumar o cambiar.
              </div>
            )}

            {/* Lista de Módulos con casillas multi-selección */}
            <div className="p-3.5 sm:p-5 md:p-6 space-y-3 overflow-y-auto flex-1 bg-[#F4F9FF]">
              {listaModulos.map((mod) => {
                const activo = seleccionadosSet.has(mod.id);
                const totalBanco = conteoPorModulo[mod.id] ?? 0;
                const disponible = mod.habilitado && totalBanco > 0;
                const tituloLimpio =
                  limpiarTituloModulo(mod.titulo) || mod.titulo;
                const subtituloLimpio = limpiarSubtituloModulo(mod.publico);
                const explicacionLimpia =
                  limpiarExplicacionModulo(mod.descripcion) || mod.descripcion;

                return (
                  <motion.div
                    key={mod.id}
                    role="checkbox"
                    aria-checked={activo}
                    tabIndex={disponible ? 0 : -1}
                    onClick={() => {
                      if (disponible) toggleModulo(mod.id);
                    }}
                    onKeyDown={(e) => {
                      if (disponible && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        toggleModulo(mod.id);
                      }
                    }}
                    whileTap={disponible ? { scale: 0.99 } : {}}
                    className={`w-full text-left rounded-2xl p-3.5 sm:p-4 md:p-5 border-2 transition-all relative select-none ${
                      !disponible
                        ? 'bg-slate-100 border-dashed border-slate-300 opacity-70 cursor-not-allowed'
                        : activo
                          ? 'bg-white border-emerald-500 shadow-lg ring-4 ring-emerald-500/15 cursor-pointer'
                          : 'bg-white border-slate-200 active:border-[#29ABE2] hover:border-[#1A3A6B]/40 shadow-sm cursor-pointer'
                    }`}
                  >
                    <div className="flex items-start gap-3 sm:gap-4">
                      {/* Casilla visual + Ícono del módulo */}
                      <div className="flex flex-col items-center gap-2 flex-shrink-0">
                        <div
                          className="w-11 h-11 sm:w-13 sm:h-13 rounded-2xl flex items-center justify-center text-2xl sm:text-3xl shadow-md"
                          style={{
                            backgroundColor: disponible
                              ? mod.badgeColor
                              : '#94A3B8',
                            color: '#FFFFFF',
                          }}
                        >
                          {mod.icono}
                        </div>
                        {disponible && (
                          <div
                            className={`w-6 h-6 rounded-lg border-2 flex items-center justify-center text-xs font-black transition-colors ${
                              activo
                                ? 'bg-emerald-500 border-emerald-500 text-white'
                                : 'bg-white border-slate-300 text-transparent'
                            }`}
                          >
                            ✓
                          </div>
                        )}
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
                              {tituloLimpio}
                            </h3>
                          </div>

                          {/* Estado / Acciones rápidas */}
                          <div className="flex items-center gap-1.5">
                            {!mod.habilitado ? (
                              <span className="text-[10px] sm:text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-slate-200 text-slate-600">
                                Próximamente
                              </span>
                            ) : totalBanco === 0 ? (
                              <span className="text-[10px] sm:text-[11px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-700">
                                Sin preguntas
                              </span>
                            ) : activo ? (
                              <>
                                {modulosSeleccionados.length > 1 && (
                                  <button
                                    type="button"
                                    onClick={(e) =>
                                      seleccionarSoloUno(e, mod.id)
                                    }
                                    className="text-[10px] sm:text-[11px] font-extrabold px-2.5 py-1 rounded-full bg-slate-100 hover:bg-slate-200 text-[#1A3A6B] cursor-pointer"
                                  >
                                    Solo este
                                  </button>
                                )}
                                <span className="text-[11px] sm:text-xs font-black uppercase px-2.5 py-1 rounded-full bg-emerald-500 text-white shadow-sm flex items-center gap-1">
                                  ✓ Incluido
                                </span>
                              </>
                            ) : (
                              <span className="text-[11px] sm:text-xs font-extrabold px-2.5 py-1 rounded-full bg-[#29ABE2]/12 text-[#1A3A6B]">
                                + Sumar
                              </span>
                            )}
                          </div>
                        </div>

                        {subtituloLimpio && (
                          <p className="text-[11px] sm:text-xs font-extrabold text-[#E5007D] mb-1 leading-snug">
                            👥 {subtituloLimpio}
                          </p>
                        )}

                        {explicacionLimpia && (
                          <p className="text-xs sm:text-sm text-slate-600 font-semibold leading-relaxed">
                            {explicacionLimpia}
                          </p>
                        )}

                        {disponible && (
                          <div className="mt-2.5 flex flex-wrap items-center gap-1.5 sm:gap-2 text-[10px] sm:text-[11px] font-extrabold text-[#1A3A6B]/85">
                            <span className="bg-[#29ABE2]/12 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-lg border border-[#29ABE2]/25">
                              📚 {totalBanco} en banco
                            </span>
                          </div>
                        )}
                      </div>
                    </div>
                  </motion.div>
                );
              })}
            </div>

            {/* Footer del modal */}
            <div className="px-4 py-3 sm:px-6 sm:py-4 bg-white border-t border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-2.5 flex-shrink-0 safe-pb-footer">
              <p className="text-[11px] sm:text-xs font-bold text-slate-600 text-center sm:text-left">
                🎲 Se sortearán <strong>{PREGUNTAS_POR_PARTIDA} preguntas</strong>{' '}
                repartidas entre{' '}
                {modulosSeleccionados.length === 1
                  ? 'el módulo elegido'
                  : `los ${modulosSeleccionados.length} módulos marcados`}
                .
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
                ✓ Listo, Jugar ({modulosSeleccionados.length})
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
