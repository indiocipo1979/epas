// ─── main.jsx ───
// Punto de entrada de la aplicación React, captura temprana del evento de instalación PWA
// y registro del Service Worker (Trivia EPAS).

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import './index.css';
import App from './App.jsx';

// Capturar `beforeinstallprompt` apenas carga la página para no perderlo durante la carga inicial
window.__epasDeferredPrompt = null;

window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  window.__epasDeferredPrompt = e;
  window.dispatchEvent(new Event('epas-pwa-prompt-ready'));
});

window.addEventListener('appinstalled', () => {
  window.__epasDeferredPrompt = null;
  window.dispatchEvent(new Event('epas-pwa-installed'));
});

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch((err) => {
      console.warn('No se pudo registrar el Service Worker PWA:', err);
    });
  });
}

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>
);
