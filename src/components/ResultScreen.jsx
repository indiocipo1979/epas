// ─── ResultScreen.jsx ───
// Pantalla final con roles de equipo según puntaje:
// - 0 a 4 aciertos: "Equipo en Entrenamiento"
// - 5 a 8 aciertos: "Referentes del Ambiente"
// - 9 a 10 aciertos: "Especialistas en Acción"
// Optimizada para celulares y tablets (vertical y horizontal): nunca se recorta.

import { useRef } from 'react';
import { motion } from 'framer-motion';
import jsPDF from 'jspdf';
import html2canvas from 'html2canvas';
import logoEpas from '../assets/logo-epas.png';
import logoNeuquen from '../assets/logo-neuquen.png';

export default function ResultScreen({
  nombre,
  correctas,
  total,
  moduloInfo,
  onReiniciar,
}) {
  const diplomaRef = useRef();

  const porcentaje = total > 0 ? Math.round((correctas / total) * 100) : 0;

  const getRolEquipo = () => {
    if (correctas >= 9) {
      return {
        icon: '🥇',
        label: 'NIVEL MÁXIMO · MEDALLA DE ORO',
        rango: 'Especialistas en Acción',
        mensaje:
          '¡Dominio sobresaliente del cuidado del agua y el saneamiento!',
        color: 'text-yellow-300',
        grad: 'from-[#1A3A6B] via-[#1B5E9E] to-[#29ABE2]',
      };
    }
    if (correctas >= 5) {
      return {
        icon: '🥈',
        label: 'GRAN DESEMPEÑO · MEDALLA DE PLATA',
        rango: 'Referentes del Ambiente',
        mensaje:
          '¡Muy buen compromiso con el uso responsable del agua en Neuquén!',
        color: 'text-cyan-200',
        grad: 'from-[#29ABE2] via-[#1A8ABE] to-[#1A3A6B]',
      };
    }
    return {
      icon: '💧',
      label: 'RECONOCIMIENTO DE PARTICIPACIÓN',
      rango: 'Equipo en Entrenamiento',
      mensaje:
        '¡Buen comienzo! Cada partida suma nuevos aprendizajes para cuidar el agua.',
      color: 'text-amber-200',
      grad: 'from-[#F7941D] via-[#D4780A] to-[#1A3A6B]',
    };
  };

  const rol = getRolEquipo();

  // ── Descargar PDF A4 horizontal completo ──
  const handleDownloadPDF = async () => {
    const element = diplomaRef.current;
    if (!element) return;

    const printContainer = document.createElement('div');
    printContainer.style.position = 'fixed';
    printContainer.style.left = '-9999px';
    printContainer.style.top = '0';
    printContainer.style.width = '1123px';
    printContainer.style.height = '794px';
    document.body.appendChild(printContainer);

    const clone = element.cloneNode(true);
    clone.style.width = '1123px';
    clone.style.minHeight = '794px';
    clone.style.height = '794px';
    clone.style.maxWidth = 'none';
    clone.style.borderRadius = '0';
    clone.style.padding = '48px 64px';
    clone.style.display = 'flex';
    clone.style.flexDirection = 'column';
    clone.style.justifyContent = 'center';
    clone.style.border = '18px solid rgba(255,255,255,0.32)';
    clone.style.boxSizing = 'border-box';
    printContainer.appendChild(clone);

    try {
      const canvas = await html2canvas(clone, {
        scale: 2,
        useCORS: true,
        logging: false,
        width: 1123,
        height: 794,
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'landscape',
        unit: 'px',
        format: [1123, 794],
      });

      pdf.addImage(imgData, 'PNG', 0, 0, 1123, 794);
      const safeRol = rol.rango.replace(/\s+/g, '_');
      const safeNombre = (nombre || 'Equipo').replace(/\s+/g, '_');
      pdf.save(`Diploma_${safeRol}_${safeNombre}.pdf`);
    } catch (error) {
      console.error('Error generating PDF:', error);
    } finally {
      document.body.removeChild(printContainer);
    }
  };

  return (
    <motion.div
      className="fixed inset-0 z-50 bg-black/75 backdrop-blur-md overflow-y-auto flex flex-col items-center px-3 pt-3 pb-[74px]"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
    >
      <div className="w-full max-w-2xl my-auto flex flex-col items-center gap-3 py-1 flex-shrink-0">
        {/* ── DIPLOMA ── */}
        <motion.div
          ref={diplomaRef}
          className={`
            relative w-full flex-shrink-0 rounded-2xl sm:rounded-3xl overflow-hidden
            bg-gradient-to-br ${rol.grad}
            shadow-2xl border-2 sm:border-4 border-white/35 px-4 py-3.5 sm:px-7 sm:py-5 text-center
          `}
          initial={{ scale: 0.92, y: 16 }}
          animate={{ scale: 1, y: 0 }}
          transition={{ type: 'spring', stiffness: 220, damping: 22 }}
        >
          {/* Decoración de fondo */}
          <div className="absolute inset-0 opacity-10 pointer-events-none overflow-hidden">
            {['💧', '🌊', '💦', '🏛️', '🌿', '⭐'].map((e, i) => (
              <span
                key={i}
                className="absolute text-5xl sm:text-6xl"
                style={{
                  left: `${(i * 18) % 90}%`,
                  top: `${(i * 25) % 80}%`,
                  transform: `rotate(${i * 30}deg)`,
                }}
              >
                {e}
              </span>
            ))}
          </div>

          <div className="relative z-10 flex flex-col items-center">
            {/* Logos institucionales */}
            <div className="flex justify-between items-center w-full mb-1.5 sm:mb-2">
              <img
                src={logoEpas}
                alt="EPAS"
                className="h-6 sm:h-8 md:h-9 object-contain"
              />
              <img
                src={logoNeuquen}
                alt="Neuquén"
                className="h-8 sm:h-10 md:h-11 object-contain"
              />
            </div>

            {/* Encabezado de módulo */}
            <div className="bg-white/20 rounded-2xl sm:rounded-full px-3.5 py-1 inline-block mb-1.5 sm:mb-2 border border-white/40 max-w-full">
              <p className="text-white font-black text-[9px] sm:text-[11px] tracking-wider uppercase leading-snug">
                Misión Gota ·{' '}
                {moduloInfo
                  ? `Módulo ${moduloInfo.numero}: ${moduloInfo.titulo}`
                  : 'EPAS Neuquén'}
              </p>
            </div>

            {/* Medalla e insignia */}
            <motion.div
              className="mb-1 sm:mb-1.5"
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ delay: 0.2, type: 'spring' }}
            >
              <div className="text-4xl sm:text-5xl md:text-6xl leading-none filter drop-shadow-2xl">
                {rol.icon}
              </div>
              <p
                className={`font-black text-[10px] sm:text-xs tracking-wider uppercase mt-1 drop-shadow-lg ${rol.color}`}
              >
                {rol.label}
              </p>
            </motion.div>

            {/* Destinatario */}
            <p className="text-white/80 text-[9px] sm:text-[10px] font-bold uppercase tracking-[0.16em] italic">
              SE RECONOCE A:
            </p>
            <h2 className="text-xl sm:text-3xl md:text-4xl font-black text-white drop-shadow-xl italic mb-2 border-b-2 border-white/35 inline-block px-5 pb-0.5 leading-tight max-w-full break-words">
              {nombre || 'Equipo Participante'}
            </h2>

            {/* Rol de equipo + métricas adaptadas a celular y tablet */}
            <div className="w-full flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-2 sm:gap-2.5 mt-0.5 mb-2">
              <div className="bg-white/15 border-2 border-white/35 rounded-2xl px-4 py-1.5 sm:px-5 sm:py-2 shadow-lg">
                <p className="text-[9px] text-white/80 font-extrabold uppercase tracking-widest">
                  Rol Obtenido
                </p>
                <h1 className="text-base sm:text-xl md:text-2xl font-black text-[#FFD700] drop-shadow leading-tight">
                  {rol.rango}
                </h1>
              </div>

              <div className="grid grid-cols-2 sm:flex items-center gap-2 sm:gap-2.5">
                <div className="bg-black/20 rounded-2xl px-3.5 py-1.5 sm:px-4 sm:py-2 border border-white/25 min-w-[78px]">
                  <p className="text-white/75 text-[9px] font-bold uppercase">
                    Puntaje
                  </p>
                  <p className="text-white text-base sm:text-xl font-black leading-tight">
                    {correctas}/{total}
                  </p>
                </div>
                <div className="bg-black/20 rounded-2xl px-3.5 py-1.5 sm:px-4 sm:py-2 border border-white/25 min-w-[78px]">
                  <p className="text-white/75 text-[9px] font-bold uppercase">
                    Efectividad
                  </p>
                  <p className="text-white text-base sm:text-xl font-black leading-tight">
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

        {/* ── BOTONES ACCIÓN (2 columnas en móvil y tablet para ahorrar altura y facilitar el toque) ── */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3.5 w-full max-w-md flex-shrink-0">
          <motion.button
            onClick={handleDownloadPDF}
            className="min-h-[48px] sm:min-h-[52px] bg-green-500 active:bg-green-600 hover:bg-green-600 text-white font-black py-2.5 px-3 sm:px-5 rounded-2xl shadow-xl flex items-center justify-center gap-1.5 text-xs sm:text-base border-b-4 border-green-700 cursor-pointer"
            whileTap={{ scale: 0.96 }}
          >
            <span>📥</span>
            <span>Descargar PDF</span>
          </motion.button>

          <motion.button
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
