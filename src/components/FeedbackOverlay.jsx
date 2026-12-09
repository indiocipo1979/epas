// ─── FeedbackOverlay.jsx ───
// Overlay de respuesta optimizado para celulares y tablets (vertical y horizontal).

import { motion, AnimatePresence } from 'framer-motion';

export default function FeedbackOverlay({
  visible,
  esCorrecta,
  mensaje,
  dato,
  respuestaCorrecta,
  onContinuar,
}) {
  const tieneDato = Boolean(dato && String(dato).trim().length > 0);
  const tieneRespuestaCorrecta = Boolean(
    !esCorrecta &&
      respuestaCorrecta &&
      String(respuestaCorrecta).trim().length > 0
  );

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          className="fixed inset-0 z-40 flex flex-col items-center overflow-y-auto p-3.5 sm:p-6 pb-[74px]"
          style={{
            background: 'rgba(0,0,0,0.65)',
            backdropFilter: 'blur(4px)',
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
        >
          <motion.div
            className={`
              relative max-w-lg w-full my-auto flex-shrink-0 rounded-3xl p-5 sm:p-7 text-center shadow-2xl border-4
              ${
                esCorrecta
                  ? 'bg-gradient-to-br from-emerald-500 to-green-600 border-green-300'
                  : 'bg-gradient-to-br from-red-500 to-rose-700 border-red-300'
              }
            `}
            initial={{ scale: 0.85, rotate: -6 }}
            animate={{ scale: 1, rotate: 0 }}
            exit={{ scale: 0.85, rotate: 6 }}
            transition={{ type: 'spring', stiffness: 300, damping: 22 }}
          >
            {/* Ícono grande */}
            <motion.div
              className="text-5xl sm:text-6xl mb-2"
              animate={{ rotate: [0, -10, 10, -5, 5, 0], scale: [1, 1.18, 1] }}
              transition={{ duration: 0.6 }}
            >
              {esCorrecta ? '🎉' : '💪'}
            </motion.div>

            {/* Texto principal animado */}
            <motion.h2
              className="text-2xl sm:text-4xl font-black text-white mb-1.5 drop-shadow-lg leading-tight"
              initial={{ y: -14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.08 }}
            >
              {mensaje}
            </motion.h2>

            {/* Estado */}
            <motion.p
              className={`text-sm sm:text-lg font-bold text-white/90 ${
                tieneDato || tieneRespuestaCorrecta ? 'mb-3.5' : 'mb-5'
              }`}
              initial={{ y: 8, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.14 }}
            >
              {esCorrecta
                ? '¡Respuesta correcta!'
                : 'Eso no era... ¡pero podés aprender!'}
            </motion.p>

            {/* Mostrar cuál era la opción correcta si falló */}
            {tieneRespuestaCorrecta && (
              <motion.div
                className="bg-black/20 border border-white/25 rounded-2xl p-3 sm:p-3.5 mb-3.5 text-left"
                initial={{ y: 8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.2 }}
              >
                <p className="text-[11px] sm:text-xs font-extrabold uppercase tracking-wider text-white/75 mb-1">
                  ✅ Respuesta correcta:
                </p>
                <p className="text-white font-bold text-xs sm:text-sm leading-snug">
                  {respuestaCorrecta}
                </p>
              </motion.div>
            )}

            {/* Dato educativo (solo si la pregunta incluye datoExtra) */}
            {tieneDato && (
              <motion.div
                className="bg-white/20 rounded-2xl p-3.5 sm:p-4 mb-4 sm:mb-5 text-left"
                initial={{ y: 8, opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                transition={{ delay: 0.25 }}
              >
                <p className="text-xs sm:text-sm font-bold text-white/85 mb-1">
                  🧠 ¿Sabías que...?
                </p>
                <p className="text-white font-semibold text-xs sm:text-sm leading-relaxed">
                  {dato}
                </p>
              </motion.div>
            )}

            {/* Botón táctil amplio para continuar */}
            <motion.button
              type="button"
              onClick={onContinuar}
              className={`
                w-full min-h-[52px] py-3.5 rounded-2xl font-black text-base sm:text-xl cursor-pointer
                shadow-lg border-2 border-white/50
                ${
                  esCorrecta
                    ? 'bg-white text-green-600 active:bg-green-50'
                    : 'bg-white text-red-600 active:bg-red-50'
                }
              `}
              whileTap={{ scale: 0.96 }}
            >
              ¡Siguiente pregunta! →
            </motion.button>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
