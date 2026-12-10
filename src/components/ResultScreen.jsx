// ─── ResultScreen.jsx ───
// Pantalla final con roles de equipo según puntaje:
// - 0 a 4 aciertos: "Equipo en Entrenamiento"
// - 5 a 8 aciertos: "Referentes del Ambiente"
// - 9 a 10 aciertos: "Especialistas en Acción"
// Incluye vista limpia en pantalla (celular, tablet y PC) y exportación PDF A4 horizontal
// de alta definición mediante `generarDiplomaPDF` sin superposiciones ni recortes.

import { useState } from 'react';
import { motion } from 'framer-motion';
import logoEpas from '../assets/logo-epas.png';
import logoNeuquen from '../assets/logo-neuquen.png';
import { generarDiplomaPDF } from '../utils/diplomaPdf';

// Medalla SVG limpia para evitar desalineaciones de emojis entre sistemas operativos
function MedalBadgeSVG({ tier }) {
  const palette =
    tier === 'oro'
      ? {
          outer1: '#FFF3B0',
          outer2: '#FFD700',
          outer3: '#D97706',
          inner1: '#FFE566',
          inner2: '#EAB308',
          stroke: '#FEF08A',
          text: '#78350F',
          symbol: '1',
        }
      : tier === 'plata'
        ? {
            outer1: '#FFFFFF',
            outer2: '#CBD5E1',
            outer3: '#64748B',
            inner1: '#F8FAFC',
            inner2: '#94A3B8',
            stroke: '#F1F5F9',
            text: '#1E293B',
            symbol: '2',
          }
        : {
            outer1: '#BAE6FD',
            outer2: '#29ABE2',
            outer3: '#0369A1',
            inner1: '#7DD3FC',
            inner2: '#0284C7',
            stroke: '#E0F2FE',
            text: '#FFFFFF',
            symbol: '★',
          };

  return (
    <svg
      width="68"
      height="74"
      viewBox="0 0 80 88"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="mx-auto drop-shadow-lg"
    >
      <defs>
        <linearGradient id={`medalOuter-${tier}`} x1="12" y1="20" x2="68" y2="82" gradientUnits="userSpaceOnUse">
          <stop offset="0%" stopColor={palette.outer1} />
          <stop offset="50%" stopColor={palette.outer2} />
          <stop offset="100%" stopColor={palette.outer3} />
        </linearGradient>
        <radialGradient id={`medalInner-${tier}`} cx="38%" cy="42%" r="58%">
          <stop offset="0%" stopColor={palette.inner1} />
          <stop offset="100%" stopColor={palette.inner2} />
        </radialGradient>
      </defs>

      {/* Cintas */}
      <polygon points="16,2 32,2 39,36 25,36" fill="#1A3A6B" />
      <polygon points="21,2 28,2 35,36 29,36" fill="#29ABE2" />
      <polygon points="64,2 48,2 41,36 55,36" fill="#1A3A6B" />
      <polygon points="59,2 52,2 45,36 51,36" fill="#FFFFFF" />

      {/* Medallón */}
      <circle
        cx="40"
        cy="54"
        r="28"
        fill={`url(#medalOuter-${tier})`}
        stroke={palette.stroke}
        strokeWidth="2.5"
      />
      <circle
        cx="40"
        cy="54"
        r="21"
        fill={`url(#medalInner-${tier})`}
        stroke="rgba(255,255,255,0.65)"
        strokeWidth="1.5"
      />
      <text
        x="40"
        y="55"
        textAnchor="middle"
        dominantBaseline="central"
        fill={palette.text}
        fontFamily="Nunito, sans-serif"
        fontWeight="900"
        fontSize="23"
      >
        {palette.symbol}
      </text>
    </svg>
  );
}

export default function ResultScreen({
  nombre,
  correctas,
  total,
  moduloInfo,
  resumenModulos,
  onReiniciar,
}) {
  const [descargando, setDescargando] = useState(false);

  const porcentaje = total > 0 ? Math.round((correctas / total) * 100) : 0;

  const getRolEquipo = () => {
    if (correctas >= 9) {
      return {
        tier: 'oro',
        label: 'NIVEL MÁXIMO · MEDALLA DE ORO',
        rango: 'Especialistas en Acción',
        mensaje:
          '¡Dominio sobresaliente del cuidado del agua y el saneamiento!',
        color: 'text-yellow-300',
        grad: 'from-[#102A54] via-[#1A4F8B] to-[#2193C9]',
      };
    }
    if (correctas >= 5) {
      return {
        tier: 'plata',
        label: 'GRAN DESEMPEÑO · MEDALLA DE PLATA',
        rango: 'Referentes del Ambiente',
        mensaje:
          '¡Muy buen compromiso con el uso responsable del agua en Neuquén!',
        color: 'text-cyan-100',
        grad: 'from-[#1A7BB3] via-[#17568C] to-[#143261]',
      };
    }
    return {
      tier: 'entrenamiento',
      label: 'RECONOCIMIENTO DE PARTICIPACIÓN',
      rango: 'Equipo en Entrenamiento',
      mensaje:
        '¡Buen comienzo! Cada partida suma nuevos aprendizajes para cuidar el agua.',
      color: 'text-amber-200',
      grad: 'from-[#173768] via-[#1C5D99] to-[#29ABE2]',
    };
  };

  const rol = getRolEquipo();
  const moduloTexto =
    resumenModulos ||
    (moduloInfo
      ? `Módulo ${moduloInfo.numero}: ${moduloInfo.titulo}`
      : 'EPAS Neuquén');

  const handleDownloadPDF = async () => {
    if (descargando) return;
    setDescargando(true);
    try {
      await generarDiplomaPDF({
        nombre,
        correctas,
        total,
        porcentaje,
        rol,
        tier: rol.tier,
        moduloTexto,
        logoEpasSrc: logoEpas,
        logoNeuquenSrc: logoNeuquen,
      });
    } catch (error) {
      console.error('Error al generar el diploma PDF:', error);
    } finally {
      setDescargando(false);
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md overflow-y-auto flex flex-col items-center px-3 pt-3 pb-[74px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div className="w-full max-w-2xl my-auto flex flex-col items-center gap-3 py-1 flex-shrink-0">
        {/* ── TARJETA DEL DIPLOMA EN PANTALLA (limpia, ordenada y proporcionada) ── */}
        <motion.div
          className={`
            relative w-full flex-shrink-0 rounded-2xl sm:rounded-3xl overflow-hidden
            bg-gradient-to-br ${rol.grad}
            shadow-2xl border-2 sm:border-4 border-white/35 p-3.5 sm:p-6 text-center
          `}
          initial={{ scale: 0.94, y: 16 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 22 }}
        >
          {/* Marco interno sutil */}
          <div className="rounded-xl sm:rounded-2xl border border-[#FFD700]/35 px-3 py-3 sm:px-6 sm:py-4 flex flex-col items-center">
            {/* Banda superior institucional blanca para contraste limpio de los logos */}
            <div className="w-full bg-white/95 rounded-xl px-3.5 py-2 sm:px-5 sm:py-2.5 flex items-center justify-between gap-2 mb-2.5 sm:mb-3 shadow-sm">
              <img
                src={logoEpas}
                alt="EPAS"
                className="h-6 sm:h-8 object-contain"
              />
              <div className="hidden sm:block text-center">
                <p className="text-[#1A3A6B] font-black text-[11px] tracking-wider uppercase leading-tight">
                  Misión Gota · Trivia Educativa
                </p>
                <p className="text-[#1976B2] font-extrabold text-[9px] tracking-widest uppercase">
                  Diploma de Reconocimiento
                </p>
              </div>
              <img
                src={logoNeuquen}
                alt="Neuquén"
                className="h-7 sm:h-10 object-contain"
              />
            </div>

            {/* Píldora del módulo */}
            <div className="bg-white/15 rounded-full px-3.5 py-1 inline-block mb-2.5 border border-white/35 max-w-full">
              <p className="text-white font-extrabold text-[9px] sm:text-[11px] tracking-wide uppercase leading-snug">
                {moduloTexto}
              </p>
            </div>

            {/* Medalla vectorial con separación limpia respecto al subtítulo */}
            <motion.div
              className="mb-1.5"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.18, type: 'spring' }}
            >
              <MedalBadgeSVG tier={rol.tier} />
            </motion.div>

            <p
              className={`font-black text-[10px] sm:text-xs tracking-wider uppercase mt-0.5 mb-2 drop-shadow ${rol.color}`}
            >
              {rol.label}
            </p>

            {/* Destinatario */}
            <p className="text-white/80 text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.16em] italic mb-0.5">
              SE OTORGA EL PRESENTE DIPLOMA A:
            </p>
            <h2 className="text-xl sm:text-3xl md:text-4xl font-black text-white drop-shadow-md italic leading-tight max-w-full break-words px-4">
              {nombre || 'Equipo Participante'}
            </h2>
            <div className="w-40 sm:w-56 h-[2px] bg-[#FFD700]/65 rounded-full mt-1.5 mb-3" />

            {/* Rol de equipo + métricas ordenadas */}
            <div className="w-full flex flex-col sm:flex-row items-stretch justify-center gap-2 sm:gap-3 mb-2.5">
              <div className="flex-1 bg-white/15 border border-white/35 rounded-2xl px-4 py-2 flex flex-col justify-center">
                <p className="text-[9px] text-white/80 font-extrabold uppercase tracking-widest mb-0.5">
                  Rol de Equipo Obtenido
                </p>
                <h1 className="text-base sm:text-xl md:text-2xl font-black text-[#FFD700] drop-shadow leading-tight">
                  {rol.rango}
                </h1>
              </div>

              <div className="grid grid-cols-2 sm:flex items-stretch gap-2 sm:gap-2.5">
                <div className="bg-slate-950/25 rounded-2xl px-3.5 py-2 border border-white/25 min-w-[82px] flex flex-col justify-center">
                  <p className="text-white/75 text-[9px] font-bold uppercase mb-0.5">
                    Puntaje
                  </p>
                  <p className="text-white text-base sm:text-xl font-black leading-none">
                    {correctas}/{total}
                  </p>
                </div>
                <div className="bg-slate-950/25 rounded-2xl px-3.5 py-2 border border-white/25 min-w-[82px] flex flex-col justify-center">
                  <p className="text-white/75 text-[9px] font-bold uppercase mb-0.5">
                    Efectividad
                  </p>
                  <p className="text-white text-base sm:text-xl font-black leading-none">
                    {porcentaje}%
                  </p>
                </div>
              </div>
            </div>

            {/* Mensaje motivacional */}
            <p className="text-white/90 text-[11px] sm:text-xs font-bold max-w-lg leading-snug">
              {rol.mensaje}
            </p>
          </div>
        </motion.div>

        {/* ── BOTONES ACCIÓN ── */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 w-full max-w-md flex-shrink-0">
          <motion.button
            type="button"
            disabled={descargando}
            onClick={handleDownloadPDF}
            className="min-h-[48px] sm:min-h-[52px] bg-green-500 active:bg-green-600 hover:bg-green-600 disabled:opacity-70 text-white font-black py-2.5 px-3 sm:px-5 rounded-2xl shadow-xl flex items-center justify-center gap-1.5 text-xs sm:text-base border-b-4 border-green-700 cursor-pointer"
            whileTap={{ scale: 0.96 }}
          >
            <span>{descargando ? '⏳' : '📥'}</span>
            <span>{descargando ? 'Generando...' : 'Descargar PDF'}</span>
          </motion.button>

          <motion.button
            type="button"
            onClick={onReiniciar}
            className="min-h-[48px] sm:min-h-[52px] bg-white active:bg-gray-100 hover:bg-gray-100 text-[#1A3A6B] font-black py-2.5 px-3 sm:px-5 rounded-2xl shadow-xl flex items-center justify-center gap-1.5 text-xs sm:text-base border-b-4 border-gray-300 cursor-pointer"
            whileTap={{ scale: 0.96 }}
          >
            <span>🔄</span>
            <span>Jugar de nuevo</span>
          </motion.button>
        </div>
      </div>
    </motion.div>
  );
}
