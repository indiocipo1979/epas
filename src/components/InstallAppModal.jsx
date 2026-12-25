// ─── InstallAppModal.jsx ───
// Modal de ayuda rápida para instalar "Trivia EPAS" con su ícono en tablets y celulares
// cuando el navegador requiere hacerlo desde el menú (ej. Safari en iPad/iPhone o Chrome si ya cerró el aviso).

import { motion, AnimatePresence } from 'framer-motion';

export default function InstallAppModal({ abierto, onCerrar }) {
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const esIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

  return (
    <AnimatePresence>
      {abierto && (
        <motion.div
          className="fixed inset-0 z-[140] flex items-end sm:items-center justify-center p-3 sm:p-4 font-game"
          style={{
            background: 'rgba(13, 32, 63, 0.82)',
            backdropFilter: 'blur(8px)',
          }}
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onCerrar}
        >
          <motion.div
            className="relative w-full max-w-md bg-white rounded-3xl shadow-2xl overflow-hidden border-2 sm:border-4 border-[#29ABE2]/50 flex flex-col"
            initial={{ scale: 0.94, y: 24, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.94, y: 20, opacity: 0 }}
            transition={{ type: 'spring', stiffness: 280, damping: 24 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header con vista previa del ícono real */}
            <div
              className="px-5 py-5 flex items-center gap-4 text-white"
              style={{
                background:
                  'linear-gradient(135deg, #1A3A6B 0%, #15538F 60%, #29ABE2 100%)',
              }}
            >
              <img
                src="/icon-192.png"
                alt="Ícono Misión Gota - EPAS"
                className="w-16 h-16 rounded-2xl shadow-lg border-2 border-white/40 flex-shrink-0"
              />
              <div className="min-w-0 flex-1">
                <span className="text-[10px] font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#FFD700] text-[#1A3A6B]">
                  📲 App para Tablet y Celular
                </span>
                <h2 className="text-xl font-black leading-tight mt-1">
                  Instalar Misión Gota
                </h2>
                <p className="text-xs text-white/85 font-semibold leading-snug">
                  Creá la app con ícono propio a pantalla completa.
                </p>
              </div>
            </div>

            {/* Pasos según dispositivo */}
            <div className="p-5 space-y-3.5 bg-[#F4F9FF] text-[#1A3A6B]">
              {esIOS ? (
                <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2.5">
                  <p className="text-xs font-black uppercase text-[#E5007D]">
                    🍎 En iPad o iPhone (Safari)
                  </p>
                  <p className="text-sm font-bold leading-snug">
                    1. Tocá el botón <strong>Compartir</strong>{' '}
                    <span className="inline-block px-1.5 py-0.5 rounded bg-slate-100 text-xs">
                      ⬆️
                    </span>{' '}
                    en la barra de Safari.
                  </p>
                  <p className="text-sm font-bold leading-snug">
                    2. Elegí <strong>&quot;Agregar a inicio&quot;</strong> y
                    confirmá <strong>Agregar</strong>.
                  </p>
                </div>
              ) : (
                <>
                  <div className="bg-white rounded-2xl p-4 border border-slate-200 shadow-sm space-y-2">
                    <p className="text-xs font-black uppercase text-[#1976B2]">
                      🤖 En Tablet o Celular Android (Chrome)
                    </p>
                    <p className="text-sm font-bold leading-snug">
                      1. Tocá el menú de tres puntos{' '}
                      <strong className="px-1.5 py-0.5 rounded bg-slate-100">
                        ⋮
                      </strong>{' '}
                      arriba a la derecha del navegador.
                    </p>
                    <p className="text-sm font-bold leading-snug">
                      2. Tocá <strong>&quot;Instalar aplicación&quot;</strong>{' '}
                      (o en <em>&quot;Agregar a pantalla principal&quot;</em>{' '}
                      elegí <strong>&quot;Instalar&quot;</strong>,{' '}
                      <span className="text-[#E5007D]">
                        NO &quot;Crear acceso directo&quot;
                      </span>
                      ).
                    </p>
                    <p className="text-[11px] font-semibold text-slate-500 leading-snug">
                      💡 Si solo aparece &quot;Crear acceso directo&quot;,
                      recargá la página una vez (↻) antes de instalar para que
                      se active la app completa sin el logo de Chrome.
                    </p>
                  </div>

                  <div className="bg-white/80 rounded-2xl p-3.5 border border-slate-200 text-xs font-semibold text-slate-600">
                    🍎 <strong>¿Estás en iPad/iPhone?</strong> Abrí en Safari,
                    tocá <strong>Compartir ⬆️</strong> y elegí{' '}
                    <strong>&quot;Agregar a inicio&quot;</strong>.
                  </div>
                </>
              )}
            </div>

            <div className="px-5 py-3.5 bg-white border-t border-slate-200 flex justify-end safe-pb-footer">
              <button
                type="button"
                onClick={onCerrar}
                className="w-full py-3 rounded-full font-black text-sm text-white shadow-md cursor-pointer"
                style={{
                  background:
                    'linear-gradient(135deg, #1A3A6B 0%, #29ABE2 100%)',
                }}
              >
                Entendido
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
