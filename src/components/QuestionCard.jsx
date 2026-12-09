// ─── QuestionCard.jsx ───
// Muestra la pregunta actual y los botones de respuesta (2 a 5 opciones).
// Optimizada para celulares y tablets: diseño compacto que evita tener que hacer scroll
// mientras corre el temporizador de 15 segundos.

import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import AnswerButton from './AnswerButton';

export default function QuestionCard({
  pregunta,
  indicePregunta,
  total,
  onRespuesta,
  onPlaySound,
}) {
  const [elegida, setElegida] = useState(null);

  const esIndiceCorrecto = (indice) => {
    const op = pregunta.opciones?.[indice];
    if (op && typeof op === 'object' && 'esCorrecta' in op) {
      return Boolean(op.esCorrecta);
    }
    return indice === pregunta.correcta;
  };

  const getTextoOpcion = (opcion) => {
    if (opcion && typeof opcion === 'object' && 'texto' in opcion) {
      return opcion.texto;
    }
    return String(opcion ?? '');
  };

  const datoEducativo = pregunta.datoExtra ?? pregunta.dato ?? '';

  const handleClick = (indice) => {
    if (elegida !== null) return;
    setElegida(indice);

    const esCorrecta = esIndiceCorrecto(indice);
    if (onPlaySound) {
      onPlaySound(esCorrecta);
    }

    setTimeout(() => {
      onRespuesta(esCorrecta, datoEducativo);
      setElegida(null);
    }, 600);
  };

  const getEstadoBoton = (indice) => {
    if (elegida === null) return null;
    const correcta = esIndiceCorrecto(indice);
    if (indice === elegida) {
      return correcta ? 'correcta' : 'incorrecta';
    }
    if (correcta) return 'correcta-no-elegida';
    return null;
  };

  return (
    <AnimatePresence mode="wait">
      <motion.div
        key={pregunta.id}
        className="flex flex-col w-full max-w-3xl mx-auto my-auto py-1"
        initial={{ opacity: 0, x: 50 }}
        animate={{ opacity: 1, x: 0 }}
        exit={{ opacity: 0, x: -50 }}
        transition={{ type: 'spring', stiffness: 260, damping: 28 }}
      >
        {/* Número y categoría */}
        <div className="flex items-center justify-between gap-2 mb-2 px-0.5">
          <div className="flex items-center gap-2">
            <span className="text-xl sm:text-2xl">{pregunta.emoji || '💧'}</span>
            <span className="text-cyan-100 font-extrabold text-xs sm:text-sm">
              Pregunta {indicePregunta + 1} de {total}
            </span>
          </div>
          {pregunta.tema && (
            <span className="text-[10px] sm:text-xs font-extrabold uppercase tracking-wide bg-white/15 border border-white/25 text-white px-2.5 py-0.5 rounded-full">
              {pregunta.tema}
            </span>
          )}
        </div>

        {/* Enunciado de la pregunta */}
        <motion.div
          className="glass-card p-3.5 sm:p-5 md:p-6 mb-3 sm:mb-4 flex-shrink-0"
          initial={{ y: -8, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.06 }}
        >
          <h2 className="text-white font-black text-base sm:text-xl md:text-2xl leading-snug">
            {pregunta.pregunta}
          </h2>
        </motion.div>

        {/* Opciones de respuesta táctiles */}
        <div className="flex flex-col gap-2.5 sm:gap-3">
          {pregunta.opciones.map((opcion, indice) => (
            <AnswerButton
              key={indice}
              indice={indice}
              texto={getTextoOpcion(opcion)}
              onClick={() => handleClick(indice)}
              estado={getEstadoBoton(indice)}
              deshabilitado={elegida !== null}
            />
          ))}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
