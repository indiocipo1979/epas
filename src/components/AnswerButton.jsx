// ─── AnswerButton.jsx ───
// Botón de respuesta individual optimizado para pantallas táctiles (celulares y tablets).

import { motion } from 'framer-motion';

export default function AnswerButton({
  texto,
  indice,
  onClick,
  estado,
  deshabilitado,
}) {
  const getEstilo = () => {
    switch (estado) {
      case 'correcta':
        return 'bg-gradient-to-r from-green-400 to-emerald-500 border-green-300 shadow-green-500/50 shadow-lg scale-[1.02]';
      case 'incorrecta':
        return 'bg-gradient-to-r from-red-500 to-rose-600 border-red-400 shadow-red-500/50 shadow-lg';
      case 'correcta-no-elegida':
        return 'bg-gradient-to-r from-green-500/65 to-emerald-600/65 border-green-300/70';
      default:
        return 'bg-white/15 active:bg-white/25 md:hover:bg-white/22 border-white/35 md:hover:border-cyan-300/80';
    }
  };

  const letras = ['A', 'B', 'C', 'D', 'E'];

  return (
    <motion.button
      type="button"
      onClick={!deshabilitado ? onClick : undefined}
      disabled={deshabilitado}
      className={`
        relative w-full text-left px-3.5 py-2.5 sm:px-5 sm:py-3.5 min-h-[50px] sm:min-h-[58px]
        rounded-2xl border-2 transition-colors
        font-bold text-white text-sm sm:text-base md:text-lg
        flex items-center gap-3 sm:gap-4
        ${getEstilo()}
        ${deshabilitado ? 'cursor-not-allowed' : 'cursor-pointer'}
      `}
      initial={{ opacity: 0, x: -24 }}
      animate={{
        opacity: 1,
        x: 0,
        ...(estado === 'incorrecta'
          ? {
              x: [-10, 10, -8, 8, -4, 4, 0],
              transition: { duration: 0.4 },
            }
          : {}),
      }}
      transition={{
        delay: indice * 0.07,
        type: 'spring',
        stiffness: 320,
        damping: 22,
      }}
      whileTap={!deshabilitado ? { scale: 0.97 } : {}}
    >
      {/* Badge de letra */}
      <span
        className={`
          flex-shrink-0 w-8 h-8 sm:w-9 sm:h-9 rounded-xl flex items-center justify-center
          font-black text-sm sm:text-lg border-2
          ${
            estado === 'correcta' || estado === 'correcta-no-elegida'
              ? 'bg-green-600 border-green-300 text-white'
              : estado === 'incorrecta'
                ? 'bg-red-700 border-red-400 text-white'
                : 'bg-white/20 border-white/40 text-cyan-100'
          }
        `}
      >
        {letras[indice]}
      </span>

      {/* Texto de la opción */}
      <span className="flex-1 leading-snug">{texto}</span>

      {/* Ícono de correcto/incorrecto */}
      {estado === 'correcta' && (
        <motion.span
          className="text-xl sm:text-2xl flex-shrink-0"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 400 }}
        >
          ✅
        </motion.span>
      )}
      {estado === 'incorrecta' && (
        <motion.span
          className="text-xl sm:text-2xl flex-shrink-0"
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
        >
          ❌
        </motion.span>
      )}
      {estado === 'correcta-no-elegida' && (
        <span className="text-lg sm:text-xl flex-shrink-0">💡</span>
      )}
    </motion.button>
  );
}
