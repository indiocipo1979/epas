// ─── ResultScreen.jsx ───
// Pantalla final al terminar una partida dividida en 2 pasos claros:
// - Paso 1 ('resultado'): Muestra el resultado personal del jugador (nombre destacado,
//   puntaje obtenido, tiempo, rol asignado EPAS), botón de descarga de Diploma PDF
//   y botón principal "Siguiente".
// - Paso 2 ('ranking'): Muestra el RANKING TOP 10 de participantes, botón secundario
//   "Volver al resultado" y botón principal "Volver al juego".

import { useState } from 'react';
import { motion } from 'framer-motion';
import logoEpas from '../assets/logo-epas.png';
import logoNeuquen from '../assets/logo-neuquen.png';
import { generarDiplomaPDF } from '../utils/diplomaPdf';

function MedalBadgeSVG({ tier, size = 56 }) {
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

  const h = Math.round(size * 1.1);

  return (
    <svg
      width={size}
      height={h}
      viewBox="0 0 80 88"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className="drop-shadow-lg flex-shrink-0"
    >
      <defs>
        <linearGradient
          id={`medalOuter-${tier}-${size}`}
          x1="12"
          y1="20"
          x2="68"
          y2="82"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0%" stopColor={palette.outer1} />
          <stop offset="50%" stopColor={palette.outer2} />
          <stop offset="100%" stopColor={palette.outer3} />
        </linearGradient>
        <radialGradient
          id={`medalInner-${tier}-${size}`}
          cx="38%"
          cy="42%"
          r="58%"
        >
          <stop offset="0%" stopColor={palette.inner1} />
          <stop offset="100%" stopColor={palette.inner2} />
        </radialGradient>
      </defs>

      <polygon points="16,2 32,2 39,36 25,36" fill="#1A3A6B" />
      <polygon points="21,2 28,2 35,36 29,36" fill="#29ABE2" />
      <polygon points="64,2 48,2 41,36 55,36" fill="#1A3A6B" />
      <polygon points="59,2 52,2 45,36 51,36" fill="#FFFFFF" />

      <circle
        cx="40"
        cy="54"
        r="28"
        fill={`url(#medalOuter-${tier}-${size})`}
        stroke={palette.stroke}
        strokeWidth="2.5"
      />
      <circle
        cx="40"
        cy="54"
        r="21"
        fill={`url(#medalInner-${tier}-${size})`}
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

function formatearTiempo(t) {
  const num = Number(t);
  if (!Number.isFinite(num) || num <= 0) return '—';
  return Number.isInteger(num) ? `${num}s` : `${num.toFixed(1)}s`;
}

export default function ResultScreen({
  nombre,
  correctas,
  total,
  tiempoPartida,
  moduloJugadoCorto,
  moduloInfo,
  resumenModulos,
  rankingTop10 = [],
  idParticipacionActual = null,
  puestoActual = null,
  onReiniciar,
}) {
  // Flujo de fin de partida en 2 pasos: 1) 'resultado' -> 2) 'ranking'
  const [paso, setPaso] = useState('resultado');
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
      className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md overflow-y-auto flex flex-col items-center px-3 pt-3 pb-[74px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div className="w-full max-w-3xl my-auto flex flex-col items-center gap-3 py-1 flex-shrink-0">
        {/* ══════════════════════════════════════════════════
            PASO 1: RESULTADO PERSONAL + DESCARGA DE DIPLOMA
        ══════════════════════════════════════════════════ */}
        {paso === 'resultado' && (
          <>
            <motion.div
              className={`
                relative w-full flex-shrink-0 rounded-2xl sm:rounded-3xl overflow-hidden
                bg-gradient-to-br ${rol.grad}
                shadow-2xl border-2 sm:border-4 border-white/35 p-3.5 sm:p-5 text-center
              `}
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
            >
              <div className="rounded-xl sm:rounded-2xl border border-[#FFD700]/35 px-3 py-3 sm:px-6 sm:py-4 flex flex-col items-center">
                <div className="w-full bg-white/95 rounded-xl px-3.5 py-2 sm:px-5 sm:py-2.5 flex items-center justify-between gap-2 mb-2.5 shadow-sm">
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
                      Resultado de la Partida
                    </p>
                  </div>
                  <img
                    src={logoNeuquen}
                    alt="Neuquén"
                    className="h-7 sm:h-10 object-contain"
                  />
                </div>

                <div className="bg-white/15 rounded-full px-3.5 py-1 inline-block mb-2 border border-white/35 max-w-full">
                  <p className="text-white font-extrabold text-[9px] sm:text-[11px] tracking-wide uppercase leading-snug">
                    {moduloTexto}
                  </p>
                </div>

                <div className="mb-1">
                  <MedalBadgeSVG tier={rol.tier} size={58} />
                </div>

                <p
                  className={`font-black text-[10px] sm:text-xs tracking-wider uppercase mt-0.5 mb-1.5 drop-shadow ${rol.color}`}
                >
                  {rol.label}
                </p>

                <p className="text-white/80 text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.16em] italic">
                  SE RECONOCE A:
                </p>
                <h2 className="text-2xl sm:text-4xl font-black text-white drop-shadow-md italic leading-tight max-w-full break-words px-4 mt-0.5">
                  {nombre || 'Equipo Participante'}
                </h2>
                <div className="w-40 sm:w-56 h-[2px] bg-[#FFD700]/65 rounded-full mt-1.5 mb-3" />

                <div className="w-full flex flex-col sm:flex-row items-stretch justify-center gap-2 sm:gap-3 mb-2.5">
                  <div className="flex-1 bg-white/15 border border-white/35 rounded-2xl px-4 py-2 flex flex-col justify-center">
                    <p className="text-[9px] text-white/80 font-extrabold uppercase tracking-widest">
                      Rol de Equipo Obtenido
                    </p>
                    <h1 className="text-base sm:text-xl font-black text-[#FFD700] drop-shadow leading-tight">
                      {rol.rango}
                    </h1>
                  </div>

                  <div className="grid grid-cols-3 sm:flex items-stretch gap-2">
                    <div className="bg-slate-950/25 rounded-2xl px-3 py-2 border border-white/25 min-w-[74px] flex flex-col justify-center">
                      <p className="text-white/75 text-[9px] font-bold uppercase">
                        Puntaje
                      </p>
                      <p className="text-white text-base sm:text-xl font-black leading-none">
                        {correctas}/{total}
                      </p>
                    </div>
                    <div className="bg-slate-950/25 rounded-2xl px-3 py-2 border border-white/25 min-w-[74px] flex flex-col justify-center">
                      <p className="text-white/75 text-[9px] font-bold uppercase">
                        Efectividad
                      </p>
                      <p className="text-white text-base sm:text-xl font-black leading-none">
                        {porcentaje}%
                      </p>
                    </div>
                    <div className="bg-slate-950/25 rounded-2xl px-3 py-2 border border-white/25 min-w-[74px] flex flex-col justify-center">
                      <p className="text-white/75 text-[9px] font-bold uppercase">
                        Tiempo
                      </p>
                      <p className="text-white text-base sm:text-xl font-black leading-none">
                        {formatearTiempo(tiempoPartida)}
                      </p>
                    </div>
                  </div>
                </div>

                <p className="text-white/90 text-[11px] sm:text-xs font-bold max-w-lg leading-snug">
                  {rol.mensaje}
                </p>
              </div>
            </motion.div>

            {/* Botones Paso 1: Descargar Diploma PDF y Siguiente (al Ranking) */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5 w-full max-w-lg flex-shrink-0">
              <motion.button
                type="button"
                disabled={descargando}
                onClick={handleDownloadPDF}
                className="min-h-[48px] sm:min-h-[54px] bg-emerald-500 active:bg-emerald-600 hover:bg-emerald-600 disabled:opacity-70 text-white font-black py-2.5 px-4 sm:px-5 rounded-2xl shadow-xl flex items-center justify-center gap-2 text-sm sm:text-base border-b-4 border-emerald-700 cursor-pointer"
                whileTap={{ scale: 0.96 }}
              >
                <span>{descargando ? '⏳' : '📥'}</span>
                <span>
                  {descargando ? 'Generando...' : 'Descargar Diploma PDF'}
                </span>
              </motion.button>

              <motion.button
                type="button"
                onClick={() => setPaso('ranking')}
                className="min-h-[48px] sm:min-h-[54px] bg-[#FFD700] active:bg-amber-400 hover:bg-amber-300 text-[#1A3A6B] font-black py-2.5 px-4 sm:px-5 rounded-2xl shadow-xl flex items-center justify-center gap-2 text-sm sm:text-base border-b-4 border-amber-600 cursor-pointer"
                whileTap={{ scale: 0.96 }}
              >
                <span>Siguiente</span>
                <span>➡️</span>
              </motion.button>
            </div>
          </>
        )}

        {/* ══════════════════════════════════════════════════
            PASO 2: RANKING TOP 10 PARTICIPANTES
        ══════════════════════════════════════════════════ */}
        {paso === 'ranking' && (
          <>
            {/* Resumen compacto del participante arriba del Ranking */}
            <motion.div
              className={`w-full rounded-2xl sm:rounded-3xl bg-gradient-to-r ${rol.grad} border-2 border-white/30 p-3.5 sm:p-4 shadow-xl flex items-center justify-between gap-3`}
              initial={{ y: -12, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
            >
              <div className="flex items-center gap-3 min-w-0 w-full">
                <MedalBadgeSVG tier={rol.tier} size={44} />
                <div className="min-w-0 text-left flex-1">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FFD700] text-[#1A3A6B]">
                      {rol.rango}
                    </span>
                    {puestoActual && (
                      <span className="text-[10px] font-black uppercase px-2 py-0.5 rounded-full bg-white/20 text-white border border-white/30">
                        Puesto #{puestoActual}
                      </span>
                    )}
                  </div>
                  <h2 className="text-white font-black text-base sm:text-xl truncate mt-0.5">
                    {nombre || 'Equipo Participante'}
                  </h2>
                  <div className="flex items-center gap-2 flex-wrap text-xs font-extrabold text-cyan-100 mt-0.5">
                    <span>
                      ✅ {correctas}/{total} correctas
                    </span>
                    <span>·</span>
                    <span>⏱️ {formatearTiempo(tiempoPartida)}</span>
                    {moduloJugadoCorto && (
                      <>
                        <span>·</span>
                        <span>{moduloJugadoCorto}</span>
                      </>
                    )}
                  </div>
                </div>
              </div>
            </motion.div>

            {/* Tabla Ranking Top 10 */}
            <motion.div
              className="w-full rounded-2xl sm:rounded-3xl bg-slate-900/95 border-2 border-white/20 shadow-2xl overflow-hidden flex flex-col"
              initial={{ scale: 0.96, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
            >
              <div className="px-4 py-3 sm:px-6 sm:py-3.5 bg-gradient-to-r from-[#1A3A6B] to-[#15538F] border-b border-white/15 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-base sm:text-xl font-black text-white flex items-center gap-2">
                    🏆 Ranking Top 10 · Trivia EPAS
                  </h3>
                  <p className="text-[11px] text-cyan-200/85 font-semibold">
                    Ordenado por preguntas correctas y menor tiempo de respuesta
                  </p>
                </div>
              </div>

              <div className="max-h-[46dvh] sm:max-h-[48dvh] overflow-y-auto divide-y divide-white/10">
                <div className="hidden sm:grid sm:grid-cols-12 gap-2 px-5 py-2 bg-white/5 text-[10px] font-black uppercase tracking-wider text-white/55">
                  <div className="col-span-1">Puesto</div>
                  <div className="col-span-4">Participante</div>
                  <div className="col-span-3">Módulo Jugado</div>
                  <div className="col-span-2 text-center">Correctas</div>
                  <div className="col-span-2 text-right">Tiempo</div>
                </div>

                {rankingTop10.length === 0 ? (
                  <div className="p-8 text-center text-white/50 text-sm font-bold">
                    Cargando posiciones del ranking...
                  </div>
                ) : (
                  rankingTop10.map((r, idx) => {
                    const esJugadorActual =
                      idParticipacionActual !== null &&
                      r.id === idParticipacionActual;
                    const medallaPuesto =
                      idx === 0
                        ? '🥇'
                        : idx === 1
                          ? '🥈'
                          : idx === 2
                            ? '🥉'
                            : `#${idx + 1}`;

                    return (
                      <div
                        key={r.id ?? idx}
                        className={`px-3.5 py-2.5 sm:px-5 sm:py-3 transition-colors ${
                          esJugadorActual
                            ? 'bg-cyan-500/20 ring-1 ring-inset ring-[#FFD700]/70'
                            : idx < 3
                              ? 'bg-white/[0.04]'
                              : 'bg-transparent'
                        }`}
                      >
                        <div className="hidden sm:grid sm:grid-cols-12 gap-2 items-center">
                          <div className="col-span-1">
                            <span
                              className={`inline-flex w-8 h-8 rounded-xl items-center justify-center font-black text-xs ${
                                idx === 0
                                  ? 'bg-yellow-400 text-slate-950'
                                  : idx === 1
                                    ? 'bg-slate-200 text-slate-900'
                                    : idx === 2
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-white/10 text-white'
                              }`}
                            >
                              {medallaPuesto}
                            </span>
                          </div>

                          <div className="col-span-4 min-w-0 flex items-center gap-2">
                            <span className="font-black text-sm text-white truncate">
                              {r.nombre}
                            </span>
                            {esJugadorActual && (
                              <span className="text-[9px] font-black uppercase px-2 py-0.5 rounded-full bg-[#FFD700] text-[#1A3A6B] flex-shrink-0">
                                ¡Vos!
                              </span>
                            )}
                          </div>

                          <div className="col-span-3 min-w-0">
                            <span className="inline-block max-w-full truncate text-xs font-extrabold text-cyan-200 bg-white/10 border border-white/15 px-2.5 py-0.5 rounded-full">
                              {r.modulo_jugado || 'General'}
                            </span>
                          </div>

                          <div className="col-span-2 text-center">
                            <span className="inline-block bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2.5 py-0.5 rounded-lg font-black text-xs">
                              ✅ {r.puntaje}/{r.total || 10}
                            </span>
                          </div>

                          <div className="col-span-2 text-right">
                            <span className="inline-block bg-amber-500/15 text-amber-300 border border-amber-500/25 px-2.5 py-0.5 rounded-lg font-black text-xs">
                              ⏱️ {formatearTiempo(r.tiempo_total)}
                            </span>
                          </div>
                        </div>

                        <div className="flex sm:hidden items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <span
                              className={`w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs flex-shrink-0 ${
                                idx === 0
                                  ? 'bg-yellow-400 text-slate-950'
                                  : idx === 1
                                    ? 'bg-slate-200 text-slate-900'
                                    : idx === 2
                                      ? 'bg-amber-600 text-white'
                                      : 'bg-white/10 text-white'
                              }`}
                            >
                              {medallaPuesto}
                            </span>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <p className="font-black text-sm text-white truncate">
                                  {r.nombre}
                                </p>
                                {esJugadorActual && (
                                  <span className="text-[9px] font-black uppercase px-1.5 py-0.5 rounded-full bg-[#FFD700] text-[#1A3A6B] flex-shrink-0">
                                    ¡Vos!
                                  </span>
                                )}
                              </div>
                              <p className="text-[11px] font-bold text-cyan-200/90 truncate">
                                {r.modulo_jugado || 'General'}
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 flex-shrink-0">
                            <span className="bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 px-2 py-0.5 rounded-lg font-black text-xs">
                              {r.puntaje}/{r.total || 10}
                            </span>
                            <span className="bg-amber-500/15 text-amber-300 border border-amber-500/25 px-2 py-0.5 rounded-lg font-black text-xs">
                              ⏱️ {formatearTiempo(r.tiempo_total)}
                            </span>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </motion.div>

            {/* Botones Paso 2: Volver al resultado (opcional) y Volver al juego */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3.5 w-full max-w-lg flex-shrink-0">
              <motion.button
                type="button"
                onClick={() => setPaso('resultado')}
                className="min-h-[48px] sm:min-h-[52px] bg-white/15 active:bg-white/25 hover:bg-white/20 text-white font-black py-2.5 px-4 sm:px-5 rounded-2xl shadow-lg flex items-center justify-center gap-2 text-xs sm:text-sm border border-white/25 cursor-pointer"
                whileTap={{ scale: 0.96 }}
              >
                <span>⬅️</span>
                <span>Volver al resultado</span>
              </motion.button>

              <motion.button
                type="button"
                onClick={onReiniciar}
                className="min-h-[48px] sm:min-h-[52px] bg-[#FFD700] active:bg-amber-400 hover:bg-amber-300 text-[#1A3A6B] font-black py-2.5 px-4 sm:px-5 rounded-2xl shadow-xl flex items-center justify-center gap-2 text-sm sm:text-base border-b-4 border-amber-600 cursor-pointer"
                whileTap={{ scale: 0.96 }}
              >
                <span>🏠</span>
                <span>Volver al juego</span>
              </motion.button>
            </div>
          </>
        )}
      </div>
    </motion.div>
  );
}
