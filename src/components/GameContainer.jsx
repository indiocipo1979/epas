// ─── GameContainer.jsx ───
// Componente principal del juego. Controla el flujo completo:
// Pantalla inicio (con selector de Configuración de Módulos) → Preguntas → Feedback → Pantalla final

import { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import EnergyBar from './EnergyBar';
import QuestionCard from './QuestionCard';
import FeedbackOverlay from './FeedbackOverlay';
import ResultScreen from './ResultScreen';
import ConfettiEffect from './ConfettiEffect';
import FloatingCharacter from './FloatingCharacter';
import InstallAppModal from './InstallAppModal';
import RouletteGameMode from './RouletteGameMode';
import logoEpas from '../assets/logo-epas.png';
import logoNeuquen from '../assets/logo-neuquen.png';
import {
  MENSAJES_CORRECTA,
  MENSAJES_INCORRECTA,
  PREGUNTAS as PREGUNTAS_DEFAULT,
  PREGUNTAS_POR_PARTIDA,
  getModulosSeleccionadosByIds,
  formatearResumenModulos,
  getModulosConfigurados,
  limpiarTituloModulo,
  limpiarExplicacionModulo,
} from '../data/questions';
import {
  getPreguntas,
  getModulosGuardados,
  saveModulosGuardados,
  seleccionarPreguntasPartida,
  registrarParticipacion,
  getEstadisticas,
  compararParaRanking,
} from '../utils/questionStorage';
import { supabase } from '../lib/supabase';
import useSound from 'use-sound';

// ─── Paleta de fondos rotativos por pregunta (celeste / magenta / naranja) ───
const BG_COLORS = [
  { bg: '#29ABE2', shadow: '#1A8ABE' }, // Celeste
  { bg: '#E5007D', shadow: '#B5006A' }, // Magenta
  { bg: '#F7941D', shadow: '#D4780A' }, // Naranja
];

// ─── Estrellas decorativas flotantes EPAS ───
function DecorativeStars({ colorIndex }) {
  const stars = [
    { top: '8%', left: '5%', size: '2rem', delay: 0, duration: 3 },
    { top: '5%', left: '48%', size: '2.5rem', delay: 0.8, duration: 3.5 },
    { top: '12%', right: '6%', size: '1.8rem', delay: 1.5, duration: 2.8 },
    { top: '75%', left: '3%', size: '1.5rem', delay: 0.5, duration: 4 },
    { top: '80%', left: '50%', size: '2rem', delay: 1.2, duration: 3.2 },
    { top: '70%', right: '4%', size: '1.6rem', delay: 0.3, duration: 3.8 },
  ];
  return (
    <>
      {stars.map((s, i) => (
        <motion.div
          key={`${colorIndex}-${i}`}
          style={{
            position: 'absolute',
            top: s.top,
            left: s.left,
            right: s.right,
            fontSize: s.size,
            color: '#FFD700',
            filter: 'drop-shadow(0 0 6px rgba(255,215,0,0.7))',
            zIndex: 1,
            pointerEvents: 'none',
          }}
          animate={{ y: [0, -16, 0], rotate: [0, 20, -10, 0] }}
          transition={{
            duration: s.duration,
            delay: s.delay,
            repeat: Infinity,
            ease: 'easeInOut',
          }}
        >
          ★
        </motion.div>
      ))}
    </>
  );
}

// ─── Footer institucional EPAS (optimizado para celulares y tablets con safe-area) ───
function InstitutionalFooter({
  onAdmin,
  fueraDePartida,
  mostrarInstalar,
  onInstalarApp,
}) {
  return (
    <div
      className="safe-pb-footer px-3 sm:px-5 pt-2 flex items-center justify-center gap-2.5 sm:gap-4 flex-shrink-0 min-h-[56px] sm:min-h-[64px]"
      style={{
        background: 'rgba(255, 255, 255, 0.82)',
        backdropFilter: 'blur(16px) saturate(120%)',
        borderTop: '2px solid rgba(255, 255, 255, 0.55)',
        boxShadow: '0 -8px 32px rgba(0, 0, 0, 0.06)',
        transition: 'background 0.5s ease',
      }}
    >
      {/* Badge EPAS (tablets+) */}
      <div
        className="hidden md:flex"
        style={{
          background: 'linear-gradient(135deg, #1A3A6B 0%, #0D203F 100%)',
          borderRadius: '10px',
          padding: '5px 12px',
          flexDirection: 'column',
          alignItems: 'flex-start',
          lineHeight: 1.1,
          boxShadow: '0 4px 12px rgba(26, 58, 107, 0.25)',
        }}
      >
        <span
          style={{
            color: '#ffffff',
            fontSize: '8px',
            fontWeight: 800,
            letterSpacing: '0.6px',
            textTransform: 'uppercase',
          }}
        >
          EPAS <span style={{ color: '#29ABE2' }}>Educación</span>
        </span>
        <span
          style={{
            color: '#FFD700',
            fontSize: '13px',
            fontWeight: 900,
            letterSpacing: '1px',
          }}
        >
          NEUQUÉN
        </span>
      </div>

      <div
        className="hidden md:block"
        style={{
          width: '1.5px',
          height: '26px',
          background: 'rgba(26, 58, 107, 0.15)',
        }}
      />

      {/* Logo EPAS institucional */}
      <img
        src={logoEpas}
        alt="Logo EPAS"
        className="h-6 sm:h-8 object-contain"
        style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.05))' }}
      />

      <div
        style={{
          width: '1.5px',
          height: '24px',
          background: 'rgba(26, 58, 107, 0.15)',
        }}
      />

      {/* Gobierno de la Provincia */}
      <img
        src={logoNeuquen}
        alt="Gobierno de Neuquén"
        className="h-7 sm:h-10 object-contain"
        style={{ filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.05))' }}
      />

      <div
        style={{
          width: '1.5px',
          height: '24px',
          background: 'rgba(26, 58, 107, 0.15)',
        }}
      />

      {/* Botón Instalar App en Tablet / Celular (solo si aún no está instalada) */}
      {fueraDePartida && mostrarInstalar && (
        <button
          type="button"
          onClick={onInstalarApp}
          title="Descargar e instalar ícono Trivia EPAS"
          className="min-h-[38px] flex items-center gap-1.5 px-3 py-1.5 rounded-xl font-black text-xs text-white bg-[#1A3A6B] active:bg-[#102649] hover:bg-[#142F59] shadow-sm transition-all cursor-pointer"
        >
          <span>📲</span>
          <span className="hidden sm:inline">Instalar App</span>
        </button>
      )}

      {/* Botón admin (acceso restringido con clave) */}
      <button
        type="button"
        onClick={onAdmin}
        title="Panel de Administración"
        className="min-w-[38px] min-h-[38px] flex items-center justify-center px-2.5 py-1.5 rounded-xl text-sm bg-[#1A3A6B]/10 active:bg-[#1A3A6B]/25 hover:bg-[#1A3A6B]/20 border border-[#1A3A6B]/20 transition-all cursor-pointer"
      >
        🔐
      </button>
    </div>
  );
}

export default function GameContainer({ onAdmin }) {
  // ── Estado de módulos seleccionados (1, 2 o los 3) y banco de preguntas ──
  const [modulosConfig, setModulosConfig] = useState(() =>
    getModulosConfigurados()
  );
  const [modulosSeleccionados, setModulosSeleccionados] = useState(() =>
    getModulosGuardados()
  );
  const [bancoPreguntas, setBancoPreguntas] = useState(PREGUNTAS_DEFAULT);
  const [preguntas, setPreguntas] = useState(() =>
    seleccionarPreguntasPartida(
      PREGUNTAS_DEFAULT,
      getModulosGuardados(),
      PREGUNTAS_POR_PARTIDA
    )
  );
  const [installModalAbierto, setInstallModalAbierto] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState(
    () => (typeof window !== 'undefined' ? window.__epasDeferredPrompt : null)
  );
  const [esAppInstalada, setEsAppInstalada] = useState(() => {
    if (typeof window === 'undefined') return false;
    return (
      window.matchMedia?.('(display-mode: standalone)')?.matches ||
      window.navigator?.standalone === true
    );
  });

  useEffect(() => {
    const syncPrompt = () => {
      setDeferredPrompt(window.__epasDeferredPrompt || null);
    };
    const markInstalled = () => {
      setDeferredPrompt(null);
      setEsAppInstalada(true);
      setInstallModalAbierto(false);
    };
    window.addEventListener('epas-pwa-prompt-ready', syncPrompt);
    window.addEventListener('epas-pwa-installed', markInstalled);
    return () => {
      window.removeEventListener('epas-pwa-prompt-ready', syncPrompt);
      window.removeEventListener('epas-pwa-installed', markInstalled);
    };
  }, []);

  const handleInstalarApp = async () => {
    const promptEvt = deferredPrompt || window.__epasDeferredPrompt;
    if (promptEvt) {
      try {
        promptEvt.prompt();
        const choice = await promptEvt.userChoice;
        if (choice?.outcome === 'accepted') {
          window.__epasDeferredPrompt = null;
          setDeferredPrompt(null);
        }
      } catch {
        setInstallModalAbierto(true);
      }
    } else {
      setInstallModalAbierto(true);
    }
  };

  // ── Estado del juego ──
  const [loading, setLoading] = useState(true);
  const [pantalla, setPantalla] = useState('inicio');
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [errorRegistro, setErrorRegistro] = useState('');
  const nombreInputRef = useRef(null);
  const emailInputRef = useRef(null);
  const [indicePregunta, setIndicePregunta] = useState(0);
  const [correctas, setCorrectas] = useState(0);
  const [feedback, setFeedback] = useState({
    visible: false,
    esCorrecta: false,
    mensaje: '',
    dato: '',
    respuestaCorrecta: '',
  });
  const [confeti, setConfeti] = useState(false);
  const [colorIndex, setColorIndex] = useState(0);
  const [timeLeft, setTimeLeft] = useState(15);
  const [timerActive, setTimerActive] = useState(false);
  const [timestampInicio, setTimestampInicio] = useState(null);
  const [tiempoFinalPartida, setTiempoFinalPartida] = useState(0);
  const [rankingFinal, setRankingFinal] = useState([]);
  const statsCacheRef = useRef([]);

  // Precarga del ranking mientras se juega (para mostrarlo al instante al terminar)
  useEffect(() => {
    if (typeof pantalla === 'string' && pantalla.startsWith('juego')) {
      getEstadisticas()
        .then((s) => {
          statsCacheRef.current = Array.isArray(s?.rankingCompleto)
            ? s.rankingCompleto
            : s?.ranking || [];
        })
        .catch(() => {});
    }
  }, [pantalla]);
  const [idParticipacionActual, setIdParticipacionActual] = useState(null);
  const [puestoActual, setPuestoActual] = useState(null);
  const preguntaStartMsRef = useRef(null);
  const tiempoRespuestaAcumMsRef = useRef(0);

  const modulosActivos = useMemo(() => {
    const lista = getModulosSeleccionadosByIds(
      modulosSeleccionados,
      modulosConfig
    );
    return lista.map((base) => ({
      ...base,
      titulo: limpiarTituloModulo(base.titulo) || base.titulo,
      descripcion:
        limpiarExplicacionModulo(base.descripcion) || base.descripcion,
    }));
  }, [modulosSeleccionados, modulosConfig]);

  const resumenModulosTexto = useMemo(
    () => formatearResumenModulos(modulosActivos),
    [modulosActivos]
  );

  const etiquetaModuloRanking = useMemo(() => {
    if (modulosActivos.length === 1) {
      const m = modulosActivos[0];
      return `${m.icono} Módulo ${m.numero}`;
    }
    const iconos = modulosActivos.map((m) => m.icono).join('');
    const nums = modulosActivos.map((m) => m.numero);
    const strNums =
      nums.length === 2
        ? `${nums[0]} y ${nums[1]}`
        : `${nums.slice(0, -1).join(', ')} y ${nums[nums.length - 1]}`;
    return `${iconos} Módulos ${strNums}`;
  }, [modulosActivos]);

  const etiquetaCortaHud = useMemo(() => {
    if (modulosActivos.length === 1) {
      const m = modulosActivos[0];
      return `${m.icono} M${m.numero}: ${m.titulo}`;
    }
    const iconos = modulosActivos.map((m) => m.icono).join('');
    const nums = modulosActivos.map((m) => `M${m.numero}`).join(' + ');
    return `${iconos} ${nums}`;
  }, [modulosActivos]);

  // Conteo de preguntas disponibles por módulo para mostrar en Configuración
  const conteoPorModulo = useMemo(() => {
    const mapa = {};
    for (const mod of modulosConfig) {
      mapa[mod.id] = bancoPreguntas.filter((p) => p.modulo === mod.id).length;
    }
    return mapa;
  }, [bancoPreguntas, modulosConfig]);

  const modulosElegiblesInicio = useMemo(
    () =>
      modulosConfig.filter(
        (m) => m.habilitado && (conteoPorModulo[m.id] ?? 0) > 0
      ),
    [modulosConfig, conteoPorModulo]
  );

  // ── Sonidos ──
  const [playCorrect] = useSound('/assets/sounds/correct.mp3', { volume: 0.7 });
  const [playIncorrect] = useSound('/assets/sounds/incorrect.mp3', {
    volume: 0.8,
  });
  const [playTick] = useSound('/assets/sounds/tick.ogg', { volume: 0.5 });

  // ── Cargar banco completo al iniciar y escuchar cambios ──
  useEffect(() => {
    const timer = setTimeout(() => {
      setLoading(false);
    }, 2500);

    const cargar = async () => {
      try {
        let data = await getPreguntas();
        if (!data || data.length === 0) data = [...PREGUNTAS_DEFAULT];
        setBancoPreguntas(data);
        setModulosConfig(getModulosConfigurados());
        const modsGuardados = getModulosGuardados(data);
        setModulosSeleccionados(modsGuardados);
        setPreguntas(
          seleccionarPreguntasPartida(data, modsGuardados, PREGUNTAS_POR_PARTIDA)
        );
      } catch (e) {
        console.error('Fallo carga:', e);
        setBancoPreguntas(PREGUNTAS_DEFAULT);
        setPreguntas(
          seleccionarPreguntasPartida(
            PREGUNTAS_DEFAULT,
            getModulosGuardados(PREGUNTAS_DEFAULT),
            PREGUNTAS_POR_PARTIDA
          )
        );
      } finally {
        setLoading(false);
        clearTimeout(timer);
      }
    };
    cargar();

    if (supabase) {
      try {
        const channel = supabase
          .channel('cambios-preguntas')
          .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'preguntas' },
            () => {
              cargar();
            }
          )
          .subscribe();

        return () => {
          supabase.removeChannel(channel);
          clearTimeout(timer);
        };
      } catch (e) {
        console.error('Error suscripcion:', e);
      }
    }
    return () => clearTimeout(timer);
  }, []);

  // ── Cambiar 1, 2 o los 3 módulos seleccionados y persistir en localStorage ──
  const handleCambiarModulos = (nuevosIds) => {
    const guardados = saveModulosGuardados(nuevosIds);
    setModulosSeleccionados(guardados);
    setPreguntas(
      seleccionarPreguntasPartida(
        bancoPreguntas,
        guardados,
        PREGUNTAS_POR_PARTIDA
      )
    );
  };

  const toggleModuloRapidoInicio = (modId) => {
    const yaEsta = modulosSeleccionados.includes(modId);
    if (yaEsta) {
      if (modulosSeleccionados.length <= 1) return; // mantener siempre al menos 1
      handleCambiarModulos(modulosSeleccionados.filter((id) => id !== modId));
    } else {
      handleCambiarModulos([...modulosSeleccionados, modId]);
    }
  };

  // ── Preparar un mazo fresco de 10 preguntas sin repetir al iniciar partida ──
  const iniciarNuevaPartida = (modoDestino) => {
    const nombreLimpio = nombre.trim();
    const emailLimpio = email.trim();
    const emailValido = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(emailLimpio);

    if (!nombreLimpio) {
      setErrorRegistro('⚠️ Debés escribir tu nombre o el de tu equipo');
      nombreInputRef.current?.focus();
      return;
    }
    if (!emailLimpio || !emailValido) {
      setErrorRegistro('⚠️ Ingresá un correo electrónico válido (ej: nombre@correo.com)');
      emailInputRef.current?.focus();
      return;
    }

    setErrorRegistro('');
    const mazoPartida = seleccionarPreguntasPartida(
      bancoPreguntas,
      modulosSeleccionados,
      PREGUNTAS_POR_PARTIDA
    );
    if (mazoPartida.length === 0) {
      alert(
        'Los módulos seleccionados aún no tienen preguntas cargadas. Elegí otro módulo en Configuración o cargá preguntas desde el Panel de Administración.'
      );
      return;
    }
    setPreguntas(mazoPartida);
    setIndicePregunta(0);
    setCorrectas(0);
    setFeedback({ visible: false, esCorrecta: false, mensaje: '', dato: '' });
    setConfeti(false);
    setColorIndex(0);
    setTimestampInicio(Date.now());
    tiempoRespuestaAcumMsRef.current = 0;

    if (modoDestino === 'juego_clasico') {
      setTimeLeft(15);
      setTimerActive(true);
      preguntaStartMsRef.current = performance.now();
    } else {
      setTimerActive(false);
      preguntaStartMsRef.current = null;
    }
    setPantalla(modoDestino);
  };

  const qList =
    preguntas && preguntas.length > 0
      ? preguntas
      : seleccionarPreguntasPartida(
          PREGUNTAS_DEFAULT,
          modulosSeleccionados,
          PREGUNTAS_POR_PARTIDA
        );
  const preguntaActual = qList[indicePregunta] || qList[0];

  const bgColor = BG_COLORS[colorIndex % BG_COLORS.length];

  // ── Respuesta del usuario ──
  const triggerSound = (esCorrecta) => {
    if (esCorrecta === true) {
      playCorrect();
    } else {
      playIncorrect();
    }
  };

  const handleRespuesta = useCallback(
    (esCorrecta, dato) => {
      setTimerActive(false);

      const esTiempoAgotado = esCorrecta === -1;
      if (preguntaStartMsRef.current !== null) {
        const transcurridoMs = esTiempoAgotado
          ? 15000
          : Math.min(
              15000,
              Math.max(100, performance.now() - preguntaStartMsRef.current - 600)
            );
        tiempoRespuestaAcumMsRef.current += transcurridoMs;
        preguntaStartMsRef.current = null;
      }

      if (esCorrecta === true) {
        setCorrectas((prev) => prev + 1);
        setConfeti(true);
        setTimeout(() => setConfeti(false), 3000);
      }

      if (esTiempoAgotado) {
        playIncorrect();
      }
      const mensajes =
        esCorrecta === true ? MENSAJES_CORRECTA : MENSAJES_INCORRECTA;
      let mensaje = mensajes[Math.floor(Math.random() * mensajes.length)];

      if (esTiempoAgotado) {
        mensaje = '¡Se acabó el tiempo! ⏱️ Tenés que ser más rápido.';
      }

      const opCorrecta = preguntaActual?.opciones?.find((o) =>
        typeof o === 'object' ? o.esCorrecta : false
      );
      const textoCorrecta =
        opCorrecta?.texto ||
        (typeof preguntaActual?.correcta === 'number'
          ? preguntaActual?.opciones?.[preguntaActual.correcta]
          : '') ||
        '';

      setFeedback({
        visible: true,
        esCorrecta: esCorrecta === true,
        mensaje,
        dato: dato ?? preguntaActual?.datoExtra ?? preguntaActual?.dato ?? '',
        respuestaCorrecta: typeof textoCorrecta === 'string' ? textoCorrecta : '',
      });
    },
    [playIncorrect, preguntaActual]
  );

  // ── Lógica del Temporizador (Solo Clásico) ──
  useEffect(() => {
    if (
      !timerActive ||
      timeLeft <= 0 ||
      pantalla !== 'juego_clasico' ||
      feedback.visible
    ) {
      return undefined;
    }

    const interval = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(interval);
          handleRespuesta(
            -1,
            preguntaActual?.datoExtra ?? preguntaActual?.dato ?? ''
          );
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [
    timerActive,
    timeLeft,
    pantalla,
    feedback.visible,
    handleRespuesta,
    preguntaActual,
  ]);

  // ── Alerta sonora de tiempo crítico (Solo Clásico) ──
  useEffect(() => {
    if (
      timerActive &&
      timeLeft <= 5 &&
      timeLeft > 0 &&
      pantalla === 'juego_clasico' &&
      !feedback.visible
    ) {
      playTick();
    }
  }, [timeLeft, timerActive, pantalla, feedback.visible, playTick]);

  // ── Finalizar partida (Común para ambos modos) ──
  const finalizarPartida = async (
    correctasFinales,
    totalPreguntas,
    segundosMedidosOpcional = null
  ) => {
    setCorrectas(correctasFinales);
    const segundosAcumulados =
      segundosMedidosOpcional !== null && segundosMedidosOpcional > 0
        ? segundosMedidosOpcional
        : tiempoRespuestaAcumMsRef.current > 0
          ? Math.round(tiempoRespuestaAcumMsRef.current / 100) / 10
          : Math.max(1, Math.round((Date.now() - timestampInicio) / 100) / 10);

    setTiempoFinalPartida(segundosAcumulados);

    const armarRanking = (base, registro) => {
      const lista = [...base];
      if (registro && !lista.some((item) => item.id === registro.id)) {
        lista.push(registro);
      }
      lista.sort(compararParaRanking);
      const pos = registro
        ? lista.findIndex((item) => item.id === registro.id)
        : -1;
      return { top: lista.slice(0, 10), puesto: pos >= 0 ? pos + 1 : null };
    };

    // 1) Mostrar el ranking AL INSTANTE con el ranking precargado + resultado propio provisional
    const provisional = {
      id: `provisional-${Date.now()}`,
      nombre: (nombre || 'Anónimo').trim(),
      email: (email || '').trim().toLowerCase(),
      puntaje: Number(correctasFinales),
      total: Number(totalPreguntas),
      tiempo_total: segundosAcumulados,
      modulo_jugado: etiquetaModuloRanking,
      fecha: new Date().toISOString(),
    };
    const baseCache = statsCacheRef.current || [];
    const inicial = armarRanking(baseCache, provisional);
    setIdParticipacionActual(provisional.id);
    setPuestoActual(inicial.puesto);
    setRankingFinal(inicial.top);
    setPantalla('final');

    // 2) En segundo plano: guardar y refrescar con datos reales
    try {
      const registroGuardado = await registrarParticipacion({
        nombre,
        email,
        puntaje: correctasFinales,
        total: totalPreguntas,
        tiempo_total: segundosAcumulados,
        modulo_jugado: etiquetaModuloRanking,
      });
      const real = registroGuardado || provisional;
      setIdParticipacionActual(real.id ?? provisional.id);

      const statsData = await getEstadisticas();
      const listaCompleta = Array.isArray(statsData?.rankingCompleto)
        ? statsData.rankingCompleto
        : statsData?.ranking || [];
      statsCacheRef.current = listaCompleta;
      const final = armarRanking(listaCompleta, real);
      setPuestoActual(final.puesto);
      setRankingFinal(final.top);
    } catch (e) {
      console.error('Error cargando ranking final:', e);
    }
  };

  // ── Avanzar a la siguiente pregunta (Solo Clásico) ──
  const handleContinuar = async () => {
    setFeedback((f) => ({ ...f, visible: false }));
    setTimeout(async () => {
      const siguiente = indicePregunta + 1;
      if (siguiente >= qList.length) {
        finalizarPartida(correctas, qList.length);
      } else {
        setIndicePregunta(siguiente);
        setColorIndex((prev) => prev + 1);
        setTimeLeft(15);
        setTimerActive(true);
        preguntaStartMsRef.current = performance.now();
      }
    }, 200);
  };

  // ── Reiniciar y preparar nuevo mazo aleatorio del módulo actual ──
  const handleReiniciar = async () => {
    setLoading(true);
    const data = await getPreguntas();
    const bancoActualizado =
      data && data.length > 0 ? data : PREGUNTAS_DEFAULT;
    setBancoPreguntas(bancoActualizado);
    setPreguntas(
      seleccionarPreguntasPartida(
        bancoActualizado,
        modulosSeleccionados,
        PREGUNTAS_POR_PARTIDA
      )
    );
    setIndicePregunta(0);
    setCorrectas(0);
    setFeedback({ visible: false, esCorrecta: false, mensaje: '', dato: '' });
    setConfeti(false);
    setColorIndex(0);
    setTimerActive(false);
    setPantalla('inicio');
    setLoading(false);
  };

  if (loading) {
    return (
      <div
        style={{
          position: 'fixed',
          inset: 0,
          backgroundColor: '#29ABE2',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <p style={{ color: 'white', fontSize: '20px', fontWeight: 'bold' }}>
          Cargando Misión...
        </p>
      </div>
    );
  }

  return (
    <div
      className="fixed inset-0 flex flex-col font-game overflow-hidden"
      style={{ backgroundColor: bgColor.bg }}
    >
      {/* ── Fondo animado con color EPAS ── */}
      <motion.div
        className="fixed inset-0"
        style={{ zIndex: 0 }}
        animate={{ backgroundColor: bgColor.bg }}
        transition={{ duration: 0.8, ease: 'easeInOut' }}
      />

      {/* ── Estrellas decorativas ── */}
      <DecorativeStars colorIndex={colorIndex} />

      {/* ── Confeti ── */}
      <ConfettiEffect activo={confeti} />

      {/* ── Modal para Instalar App en Tablet / Celular ── */}
      <InstallAppModal
        abierto={installModalAbierto}
        onCerrar={() => setInstallModalAbierto(false)}
      />

      {/* ── Alerta de tiempo crítico (Borde rojo - Solo Clásico) ── */}
      <AnimatePresence>
        {timeLeft <= 3 && pantalla === 'juego_clasico' && !feedback.visible && (
          <motion.div
            className="fixed inset-0 pointer-events-none border-[12px] border-red-500/40 z-[99]"
            initial={{ opacity: 0 }}
            animate={{ opacity: [0, 1, 0] }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.6, repeat: Infinity }}
          />
        )}
      </AnimatePresence>

      {/* ── Feedback overlay ── */}
      <FeedbackOverlay
        visible={feedback.visible}
        esCorrecta={feedback.esCorrecta}
        mensaje={feedback.mensaje}
        dato={feedback.dato}
        respuestaCorrecta={feedback.respuestaCorrecta}
        onContinuar={handleContinuar}
      />

      {/* ═══════════════════════════════════
          CONTENIDO PRINCIPAL (flex-1)
      ═══════════════════════════════════ */}
      <div className="flex-1 flex flex-col relative" style={{ zIndex: 2 }}>
        {/* ══════════════════════════════
            PANTALLA DE INICIO (Limpia: solo Módulo + lo que representa, Nombre y Jugar)
        ══════════════════════════════ */}
        <AnimatePresence>
          {pantalla === 'inicio' && (
            <motion.div
              className="fixed inset-0 flex flex-col overflow-y-auto px-4 sm:px-6 pt-3 pb-[68px]"
              style={{ zIndex: 10 }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
            >
              <div className="w-full max-w-lg mx-auto my-auto flex flex-col items-center py-2">
                {/* Personaje compacto + Título sin recortes */}
                <motion.div
                  className="flex items-center justify-center gap-3 mb-2 sm:mb-3"
                  initial={{ scale: 0.85, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.1, type: 'spring', stiffness: 220 }}
                >
                  <FloatingCharacter size="sm" happy={true} />
                  <div className="text-left">
                    <h1 className="text-3xl sm:text-5xl font-black text-white drop-shadow-xl leading-none">
                      <span style={{ color: '#FFD700' }}>Misión</span>{' '}
                      <span className="text-white">Gota</span>
                    </h1>
                    <p className="text-xs sm:text-base font-extrabold text-white/90 mt-1">
                      💧 Trivia Educativa EPAS Neuquén
                    </p>
                  </div>
                </motion.div>

                {/* ── SELECTOR RÁPIDO TÁCTIL DE MÓDULOS (1, 2 o los 3) ── */}
                {modulosElegiblesInicio.length > 1 && (
                  <motion.div
                    className="w-full mb-2.5"
                    initial={{ y: 10, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ delay: 0.16 }}
                  >
                    <p className="text-center text-white/95 font-extrabold text-[11px] sm:text-xs mb-1.5 drop-shadow">
                      🎯 Elegí 1, 2 o todos los módulos para esta partida:
                    </p>
                    <div className="flex flex-wrap items-center justify-center gap-1.5 sm:gap-2">
                      {modulosElegiblesInicio.map((mod) => {
                        const marcado = modulosSeleccionados.includes(mod.id);
                        return (
                          <button
                            key={mod.id}
                            type="button"
                            onClick={() => toggleModuloRapidoInicio(mod.id)}
                            className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-black flex items-center gap-1.5 border-2 transition-all cursor-pointer shadow-md ${
                              marcado
                                ? 'bg-[#1A3A6B] border-[#FFD700] text-white scale-[1.02]'
                                : 'bg-white/20 border-white/40 text-white/85 hover:bg-white/30'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center text-[10px] font-black ${
                                marcado
                                  ? 'bg-[#FFD700] text-[#1A3A6B]'
                                  : 'bg-white/25 text-transparent'
                              }`}
                            >
                              ✓
                            </span>
                            <span>{mod.icono}</span>
                            <span>Módulo {mod.numero}</span>
                          </button>
                        );
                      })}

                      {modulosElegiblesInicio.length >= 2 && (
                        <button
                          type="button"
                          onClick={() =>
                            handleCambiarModulos(
                              modulosElegiblesInicio.map((m) => m.id)
                            )
                          }
                          className={`min-h-[38px] px-3 py-1.5 rounded-full text-xs font-black border-2 transition-all cursor-pointer shadow-md ${
                            modulosSeleccionados.length ===
                            modulosElegiblesInicio.length
                              ? 'bg-emerald-500 border-white text-white'
                              : 'bg-white/20 border-white/40 text-white hover:bg-white/30'
                          }`}
                        >
                          ✨ Todos ({modulosElegiblesInicio.length})
                        </button>
                      )}
                    </div>
                  </motion.div>
                )}

                {/* ── MÓDULO(S) SELECCIONADO(S) Y LO QUE REPRESENTA(N) ── */}
                <motion.div
                  className="w-full mb-3 sm:mb-3.5"
                  initial={{ y: 12, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2 }}
                >
                  <div
                    className="rounded-2xl p-3.5 sm:p-4 border-2 border-white/50 shadow-xl max-h-[160px] sm:max-h-[190px] overflow-y-auto"
                    style={{
                      background:
                        'linear-gradient(135deg, rgba(26, 58, 107, 0.94) 0%, rgba(21, 83, 143, 0.92) 100%)',
                      backdropFilter: 'blur(12px)',
                    }}
                  >
                    {modulosActivos.length === 1 ? (
                      <div className="text-center">
                        <h2 className="text-white font-black text-sm sm:text-lg leading-snug">
                          {modulosActivos[0].icono} {modulosActivos[0].titulo}
                        </h2>
                        {modulosActivos[0].descripcion && (
                          <p className="text-white/90 text-xs sm:text-sm font-semibold leading-relaxed mt-1.5">
                            {modulosActivos[0].descripcion}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="space-y-2.5 text-left">
                        {modulosActivos.map((m, idx) => (
                          <div
                            key={m.id}
                            className={
                              idx > 0 ? 'pt-2 border-t border-white/15' : ''
                            }
                          >
                            <h3 className="text-white font-black text-xs sm:text-sm leading-snug">
                              {m.icono} Módulo {m.numero}: {m.titulo}
                            </h3>
                            {m.descripcion && (
                              <p className="text-white/85 text-[11px] sm:text-xs font-semibold leading-snug mt-0.5 line-clamp-2">
                                {m.descripcion}
                              </p>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </motion.div>

                {/* Inputs de Nombre y Correo Electrónico para estadísticas y diploma */}
                <motion.div
                  className="w-full mb-3 sm:mb-3.5"
                  initial={{ y: 12, opacity: 0 }}
                  animate={
                    errorRegistro
                      ? { y: 0, opacity: 1, x: [-8, 8, -6, 6, -3, 3, 0] }
                      : { y: 0, opacity: 1, x: 0 }
                  }
                  transition={{ duration: 0.35 }}
                >
                  <p className="block text-center text-white font-black text-xs sm:text-sm mb-1.5 drop-shadow">
                    ✏️ Completá tu nombre y correo electrónico para jugar:
                  </p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      ref={nombreInputRef}
                      id="input-nombre-jugador"
                      type="text"
                      autoComplete="name"
                      placeholder="Tu nombre o equipo..."
                      value={nombre}
                      onChange={(e) => {
                        setNombre(e.target.value);
                        if (errorRegistro) setErrorRegistro('');
                      }}
                      className={`w-full min-h-[46px] sm:min-h-[50px] px-3.5 py-2 rounded-2xl bg-white text-[#1A3A6B] placeholder:text-slate-400 text-center font-black text-base outline-none shadow-lg transition-all border-3 ${
                        errorRegistro && !nombre.trim()
                          ? 'border-[#FFD700] ring-4 ring-red-500/50'
                          : 'border-white/70 focus:border-[#FFD700]'
                      }`}
                    />
                    <input
                      ref={emailInputRef}
                      id="input-email-jugador"
                      type="email"
                      inputMode="email"
                      autoComplete="email"
                      placeholder="Tu correo electrónico..."
                      value={email}
                      onChange={(e) => {
                        setEmail(e.target.value);
                        if (errorRegistro) setErrorRegistro('');
                      }}
                      className={`w-full min-h-[46px] sm:min-h-[50px] px-3.5 py-2 rounded-2xl bg-white text-[#1A3A6B] placeholder:text-slate-400 text-center font-bold text-base outline-none shadow-lg transition-all border-3 ${
                        errorRegistro && nombre.trim()
                          ? 'border-[#FFD700] ring-4 ring-red-500/50'
                          : 'border-white/70 focus:border-[#FFD700]'
                      }`}
                    />
                  </div>
                  {errorRegistro && (
                    <p className="text-center text-xs font-black text-[#1A3A6B] bg-[#FFD700] rounded-xl px-3 py-1 mt-1.5 inline-block w-full shadow">
                      {errorRegistro}
                    </p>
                  )}
                </motion.div>

                {/* Botones de INICIAR */}
                <motion.div
                  className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 w-full"
                  initial={{ scale: 0.94, opacity: 0 }}
                  animate={{ scale: 1, opacity: 1 }}
                  transition={{ delay: 0.35, type: 'spring', stiffness: 280 }}
                >
                  <motion.button
                    type="button"
                    onClick={() => iniciarNuevaPartida('juego_clasico')}
                    className="min-h-[50px] sm:min-h-[56px] px-5 rounded-full text-base sm:text-lg font-black cursor-pointer w-full whitespace-nowrap"
                    style={{
                      background: '#FFD700',
                      color: '#1A3A6B',
                      border: 'none',
                      boxShadow:
                        '0 6px 20px rgba(0,0,0,0.22), 0 0 0 3px rgba(255,255,255,0.3)',
                      fontFamily: 'Nunito, sans-serif',
                    }}
                    whileTap={{ scale: 0.96 }}
                  >
                    🚀 Modo Clásico
                  </motion.button>

                  <motion.button
                    type="button"
                    onClick={() => iniciarNuevaPartida('juego_ruleta')}
                    className="min-h-[50px] sm:min-h-[56px] px-5 rounded-full text-base sm:text-lg font-black cursor-pointer w-full whitespace-nowrap"
                    style={{
                      background: '#E5007D',
                      color: '#FFFFFF',
                      border: 'none',
                      boxShadow:
                        '0 6px 20px rgba(0,0,0,0.22), 0 0 0 3px rgba(255,255,255,0.3)',
                      fontFamily: 'Nunito, sans-serif',
                    }}
                    whileTap={{ scale: 0.96 }}
                  >
                    🎡 Modo Ruleta
                  </motion.button>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* ══════════════════════════════
            PANTALLA DE JUEGO (CLÁSICO)
        ══════════════════════════════ */}
        <AnimatePresence>
          {pantalla === 'juego_clasico' && (
            <motion.div
              className="fixed inset-0 flex"
              style={{ zIndex: 10, paddingBottom: '60px' }}
              initial={{ opacity: 0, x: 60 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -60 }}
              transition={{ type: 'spring', stiffness: 260, damping: 28 }}
            >
              {/* Panel lateral izquierdo solo en tablets horizontales grandes / desktop (lg+) */}
              <div className="hidden lg:flex flex-col items-center justify-center w-52 flex-shrink-0 p-4 gap-3">
                <motion.div
                  className={`flex flex-col items-center justify-center rounded-3xl px-4 py-3 w-full shadow-2xl border-4 ${
                    timeLeft <= 3
                      ? 'bg-red-600 border-red-300 shadow-red-500/60'
                      : timeLeft <= 7
                        ? 'bg-yellow-400 border-yellow-200 shadow-yellow-400/40'
                        : 'bg-white/20 border-white/40'
                  }`}
                  animate={
                    timeLeft <= 3
                      ? { scale: [1, 1.08, 1], rotate: [-2, 2, -1, 0] }
                      : { scale: 1 }
                  }
                  transition={{ repeat: Infinity, duration: 0.45 }}
                >
                  <span style={{ fontSize: '2.6rem', lineHeight: 1 }}>⏱️</span>
                  <span
                    className="font-black text-white drop-shadow-md"
                    style={{
                      fontSize: '3.2rem',
                      lineHeight: 1,
                      fontFamily: 'Nunito, sans-serif',
                    }}
                  >
                    {timeLeft}
                  </span>
                  <span className="text-white/80 text-xs font-bold mt-1">
                    segundos
                  </span>
                </motion.div>

                <FloatingCharacter size="md" happy={true} />

                <div className="glass-card p-3 text-center w-full">
                  <div className="text-2xl font-black text-white">
                    {correctas}
                  </div>
                  <div className="text-white/80 text-xs font-bold">
                    Correctas ✅
                  </div>
                </div>
                <div className="glass-card p-3 text-center w-full">
                  <div className="text-2xl font-black text-white">
                    {indicePregunta - correctas}
                  </div>
                  <div className="text-white/80 text-xs font-bold">
                    Incorrectas ❌
                  </div>
                </div>
              </div>

              {/* Panel principal de pregunta (100% ancho en celulares y tablets verticales) */}
              <div className="flex-1 flex flex-col p-3 sm:p-4 md:p-6 min-w-0">
                {/* Header HUD compacto con barras */}
                <div className="glass-card p-3 sm:p-4 mb-2.5 sm:mb-4 flex-shrink-0 relative overflow-hidden max-w-3xl w-full mx-auto">
                  {/* Barra de Tiempo (Fusible) */}
                  <div className="absolute top-0 left-0 h-1.5 bg-white/10 w-full overflow-hidden">
                    <motion.div
                      className={`h-full ${
                        timeLeft > 7
                          ? 'bg-green-400'
                          : timeLeft > 3
                            ? 'bg-yellow-400'
                            : 'bg-red-500'
                      }`}
                      initial={{ width: '100%' }}
                      animate={{ width: `${(timeLeft / 15) * 100}%` }}
                      transition={{ duration: 1, ease: 'linear' }}
                    />
                  </div>

                  <div className="flex items-center justify-between mt-1 mb-2 gap-2">
                    <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
                      <span className="bg-[#1A3A6B]/65 border border-white/30 text-white px-2.5 py-0.5 rounded-full text-[10px] sm:text-xs font-extrabold truncate max-w-[180px] sm:max-w-xs">
                        {etiquetaCortaHud}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 sm:gap-2 flex-shrink-0">
                      {/* Segundero bien visible en celulares y tablets verticales (< lg) */}
                      <motion.div
                        className={`lg:hidden flex items-center gap-1 text-white px-3 py-1 rounded-xl font-black text-xs sm:text-sm shadow-lg border ${
                          timeLeft <= 3
                            ? 'bg-red-600 border-red-300'
                            : timeLeft <= 7
                              ? 'bg-yellow-500 border-yellow-200'
                              : 'bg-white/25 border-white/45'
                        }`}
                        animate={timeLeft <= 3 ? { scale: [1, 1.1, 1] } : {}}
                        transition={{
                          repeat: timeLeft <= 3 ? Infinity : 0,
                          duration: 0.5,
                        }}
                      >
                        <span>⏱️</span>
                        <span>{timeLeft}s</span>
                      </motion.div>
                      {/* Badge de Puntos */}
                      <div className="bg-yellow-400 text-slate-900 px-2.5 sm:px-3 py-1 rounded-xl font-black text-xs sm:text-sm shadow-lg">
                        ✨ {correctas}
                      </div>
                    </div>
                  </div>
                  <EnergyBar
                    current={indicePregunta + 1}
                    total={qList.length}
                  />
                </div>

                {/* Tarjeta de pregunta desplazable solo si fuera necesario */}
                <div className="flex-1 flex flex-col overflow-y-auto">
                  <QuestionCard
                    pregunta={preguntaActual}
                    indicePregunta={indicePregunta}
                    total={qList.length}
                    onRespuesta={handleRespuesta}
                    onPlaySound={triggerSound}
                  />
                </div>
              </div>
            </motion.div>
          )}

          {/* ══════════════════════════════
              PANTALLA DE JUEGO (RULETA)
          ══════════════════════════════ */}
          {pantalla === 'juego_ruleta' && (
            <RouletteGameMode
              preguntas={qList}
              etiquetaModulos={etiquetaCortaHud}
              onGameEnd={finalizarPartida}
            />
          )}
        </AnimatePresence>

        {/* ══════════════════════════════
            PANTALLA FINAL (RANKING TOP 10 + DIPLOMA)
        ══════════════════════════════ */}
        {pantalla === 'final' && (
          <ResultScreen
            nombre={nombre}
            correctas={correctas}
            total={qList.length}
            tiempoPartida={tiempoFinalPartida}
            moduloJugadoCorto={etiquetaModuloRanking}
            resumenModulos={resumenModulosTexto}
            rankingTop10={rankingFinal}
            idParticipacionActual={idParticipacionActual}
            puestoActual={puestoActual}
            onReiniciar={handleReiniciar}
          />
        )}
      </div>

      {/* ── Footer institucional siempre visible ── */}
      <div style={{ position: 'relative', zIndex: 20 }}>
        <InstitutionalFooter
          onAdmin={onAdmin}
          fueraDePartida={pantalla === 'inicio' || pantalla === 'final'}
          mostrarInstalar={!esAppInstalada}
          onInstalarApp={handleInstalarApp}
        />
      </div>
    </div>
  );
}
