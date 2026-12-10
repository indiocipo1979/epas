// ─── diplomaPdf.js ───
// Generador nativo en Canvas 2D de alta resolución (2x Retina A4 Horizontal: 2246x1588 px)
// para exportar el Diploma PDF de EPAS Neuquén con proporciones exactas, logos nítidos
// y sin superposiciones ni errores de renderizado de html2canvas.

import jsPDF from 'jspdf';

const PAGE_W = 1123;
const PAGE_H = 794;
const SCALE = 2; // 2246 x 1588 px para máxima nitidez al imprimir o hacer zoom

function cargarImagen(src) {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fillRoundRect(ctx, x, y, w, h, r, fillStyle) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.fillStyle = fillStyle;
  ctx.fill();
}

function strokeRoundRect(ctx, x, y, w, h, r, strokeStyle, lineWidth = 1.5) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.strokeStyle = strokeStyle;
  ctx.lineWidth = lineWidth;
  ctx.stroke();
}

// Dibuja una medalla vectorial limpia (Oro, Plata o Insignia Gota) sin depender de emojis del sistema
function dibujarMedallaVectorial(ctx, cx, cy, tier) {
  ctx.save();

  // Cintas superiores en V
  ctx.lineWidth = 1;
  // Cinta izquierda
  ctx.beginPath();
  ctx.moveTo(cx - 28, cy - 52);
  ctx.lineTo(cx - 10, cy - 52);
  ctx.lineTo(cx - 2, cy - 12);
  ctx.lineTo(cx - 18, cy - 12);
  ctx.closePath();
  ctx.fillStyle = '#1A3A6B';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx - 22, cy - 52);
  ctx.lineTo(cx - 14, cy - 52);
  ctx.lineTo(cx - 6, cy - 12);
  ctx.lineTo(cx - 14, cy - 12);
  ctx.closePath();
  ctx.fillStyle = '#29ABE2';
  ctx.fill();

  // Cinta derecha
  ctx.beginPath();
  ctx.moveTo(cx + 28, cy - 52);
  ctx.lineTo(cx + 10, cy - 52);
  ctx.lineTo(cx + 2, cy - 12);
  ctx.lineTo(cx + 18, cy - 12);
  ctx.closePath();
  ctx.fillStyle = '#1A3A6B';
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(cx + 22, cy - 52);
  ctx.lineTo(cx + 14, cy - 52);
  ctx.lineTo(cx + 6, cy - 12);
  ctx.lineTo(cx + 14, cy - 12);
  ctx.closePath();
  ctx.fillStyle = '#FFFFFF';
  ctx.fill();

  // Sombra suave bajo el medallón
  ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 5;

  // Colores del medallón según nivel
  let gradOuter;
  let gradInner;
  let borderStroke;
  let centerLabel;
  let textColor;

  if (tier === 'oro') {
    gradOuter = ctx.createLinearGradient(cx - 34, cy - 26, cx + 34, cy + 42);
    gradOuter.addColorStop(0, '#FFF3B0');
    gradOuter.addColorStop(0.45, '#FFD700');
    gradOuter.addColorStop(1, '#D97706');

    gradInner = ctx.createRadialGradient(cx - 8, cy + 2, 4, cx, cy + 8, 28);
    gradInner.addColorStop(0, '#FFE566');
    gradInner.addColorStop(1, '#EAB308');
    borderStroke = '#FEF08A';
    centerLabel = '1';
    textColor = '#78350F';
  } else if (tier === 'plata') {
    gradOuter = ctx.createLinearGradient(cx - 34, cy - 26, cx + 34, cy + 42);
    gradOuter.addColorStop(0, '#FFFFFF');
    gradOuter.addColorStop(0.5, '#CBD5E1');
    gradOuter.addColorStop(1, '#64748B');

    gradInner = ctx.createRadialGradient(cx - 8, cy + 2, 4, cx, cy + 8, 28);
    gradInner.addColorStop(0, '#F8FAFC');
    gradInner.addColorStop(1, '#94A3B8');
    borderStroke = '#F1F5F9';
    centerLabel = '2';
    textColor = '#1E293B';
  } else {
    gradOuter = ctx.createLinearGradient(cx - 34, cy - 26, cx + 34, cy + 42);
    gradOuter.addColorStop(0, '#BAE6FD');
    gradOuter.addColorStop(0.5, '#29ABE2');
    gradOuter.addColorStop(1, '#0369A1');

    gradInner = ctx.createRadialGradient(cx - 8, cy + 2, 4, cx, cy + 8, 28);
    gradInner.addColorStop(0, '#7DD3FC');
    gradInner.addColorStop(1, '#0284C7');
    borderStroke = '#E0F2FE';
    centerLabel = '★';
    textColor = '#FFFFFF';
  }

  const medalY = cy + 8;
  const outerR = 34;

  // Círculo exterior metálico
  ctx.beginPath();
  ctx.arc(cx, medalY, outerR, 0, Math.PI * 2);
  ctx.fillStyle = gradOuter;
  ctx.fill();
  ctx.lineWidth = 2.5;
  ctx.strokeStyle = borderStroke;
  ctx.stroke();

  // Quitar sombra para detalles internos
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;

  // Círculo interior
  ctx.beginPath();
  ctx.arc(cx, medalY, outerR - 7, 0, Math.PI * 2);
  ctx.fillStyle = gradInner;
  ctx.fill();
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = 'rgba(255,255,255,0.65)';
  ctx.stroke();

  // Número o estrella central perfectamente centrada
  ctx.fillStyle = textColor;
  ctx.font = '900 28px "Nunito", "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(centerLabel, cx, medalY + 1);

  ctx.restore();
}

// Ajusta el tamaño de fuente automáticamente para que un texto entre en `maxWidth`
function ajustarFuente(ctx, texto, maxWidth, fontWeight, initialSize, minSize, italic = false) {
  let size = initialSize;
  const stylePrefix = italic ? 'italic ' : '';
  while (size > minSize) {
    ctx.font = `${stylePrefix}${fontWeight} ${size}px "Nunito", "Segoe UI", Arial, sans-serif`;
    if (ctx.measureText(texto).width <= maxWidth) break;
    size -= 1.5;
  }
  return size;
}

export async function generarDiplomaPDF({
  nombre,
  correctas,
  total,
  porcentaje,
  rol,
  tier, // 'oro' | 'plata' | 'entrenamiento'
  moduloTexto,
  logoEpasSrc,
  logoNeuquenSrc,
}) {
  // Asegurar que la fuente Nunito esté lista si el navegador soporta document.fonts
  if (document.fonts && document.fonts.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // continuar con fallback
    }
  }

  const [imgEpas, imgNeuquen] = await Promise.all([
    cargarImagen(logoEpasSrc),
    cargarImagen(logoNeuquenSrc),
  ]);

  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W * SCALE;
  canvas.height = PAGE_H * SCALE;
  const ctx = canvas.getContext('2d');
  ctx.scale(SCALE, SCALE);

  // ── 1. Fondo institucional con gradiente suave y limpio ──
  const bgGrad = ctx.createLinearGradient(0, 0, PAGE_W, PAGE_H);
  if (tier === 'oro') {
    bgGrad.addColorStop(0, '#102A54');
    bgGrad.addColorStop(0.52, '#1A4F8B');
    bgGrad.addColorStop(1, '#2193C9');
  } else if (tier === 'plata') {
    bgGrad.addColorStop(0, '#1A7BB3');
    bgGrad.addColorStop(0.5, '#17568C');
    bgGrad.addColorStop(1, '#143261');
  } else {
    bgGrad.addColorStop(0, '#173768');
    bgGrad.addColorStop(0.55, '#1C5D99');
    bgGrad.addColorStop(1, '#29ABE2');
  }
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // Halos decorativos sutiles (sin emojis de fondo que ensucien la lectura)
  const halo1 = ctx.createRadialGradient(140, 120, 10, 140, 120, 280);
  halo1.addColorStop(0, 'rgba(255, 255, 255, 0.10)');
  halo1.addColorStop(1, 'rgba(255, 255, 255, 0)');
  ctx.fillStyle = halo1;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  const halo2 = ctx.createRadialGradient(PAGE_W - 140, PAGE_H - 100, 10, PAGE_W - 140, PAGE_H - 100, 320);
  halo2.addColorStop(0, 'rgba(41, 171, 226, 0.18)');
  halo2.addColorStop(1, 'rgba(41, 171, 226, 0)');
  ctx.fillStyle = halo2;
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);

  // ── 2. Doble marco institucional de certificado ──
  strokeRoundRect(ctx, 24, 24, PAGE_W - 48, PAGE_H - 48, 22, 'rgba(255, 255, 255, 0.38)', 3);
  strokeRoundRect(ctx, 36, 36, PAGE_W - 72, PAGE_H - 72, 16, 'rgba(255, 215, 0, 0.38)', 1.5);

  // ── 3. Banda superior institucional blanca para contraste perfecto de los logos oficiales ──
  const headerX = 62;
  const headerY = 56;
  const headerW = PAGE_W - 124;
  const headerH = 78;
  fillRoundRect(ctx, headerX, headerY, headerW, headerH, 16, 'rgba(255, 255, 255, 0.94)');

  if (imgEpas) {
    const targetH = 44;
    const targetW = (imgEpas.width / imgEpas.height) * targetH;
    ctx.drawImage(imgEpas, headerX + 26, headerY + (headerH - targetH) / 2, targetW, targetH);
  }

  if (imgNeuquen) {
    const targetH = 52;
    const targetW = (imgNeuquen.width / imgNeuquen.height) * targetH;
    ctx.drawImage(
      imgNeuquen,
      headerX + headerW - targetW - 26,
      headerY + (headerH - targetH) / 2,
      targetW,
      targetH
    );
  }

  // Título institucional centrado entre los dos logos
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#1A3A6B';
  ctx.font = '900 15px "Nunito", "Segoe UI", Arial, sans-serif';
  ctx.fillText('MISIÓN GOTA · TRIVIA EDUCATIVA', PAGE_W / 2, headerY + 29);

  ctx.fillStyle = '#1976B2';
  ctx.font = '800 11.5px "Nunito", "Segoe UI", Arial, sans-serif';
  ctx.fillText('DIPLOMA DE RECONOCIMIENTO', PAGE_W / 2, headerY + 51);

  // ── 4. Píldora del Módulo Temático ──
  const modLabel = (moduloTexto || 'EPAS NEUQUÉN').toUpperCase();
  ajustarFuente(ctx, modLabel, PAGE_W - 220, '800', 13, 10);
  const modTextWidth = ctx.measureText(modLabel).width;
  const pillW = Math.min(PAGE_W - 150, modTextWidth + 48);
  const pillH = 36;
  const pillX = (PAGE_W - pillW) / 2;
  const pillY = 154;

  fillRoundRect(ctx, pillX, pillY, pillW, pillH, 18, 'rgba(255, 255, 255, 0.16)');
  strokeRoundRect(ctx, pillX, pillY, pillW, pillH, 18, 'rgba(255, 255, 255, 0.40)', 1.5);

  ctx.fillStyle = '#FFFFFF';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(modLabel, PAGE_W / 2, pillY + pillH / 2 + 0.5);

  // ── 5. Medalla vectorial central (con aire amplio arriba y abajo) ──
  dibujarMedallaVectorial(ctx, PAGE_W / 2, 252, tier);

  // ── 6. Etiqueta de mérito (separada con margen limpio debajo de la medalla) ──
  ctx.fillStyle = tier === 'oro' ? '#FDE047' : tier === 'plata' ? '#E0F2FE' : '#FDE68A';
  ctx.font = '900 15px "Nunito", "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rol.label.toUpperCase(), PAGE_W / 2, 326);

  // ── 7. Leyenda y Nombre del Participante / Equipo ──
  ctx.fillStyle = 'rgba(255, 255, 255, 0.80)';
  ctx.font = 'italic 800 12.5px "Nunito", "Segoe UI", Arial, sans-serif';
  ctx.fillText('SE OTORGA EL PRESENTE DIPLOMA A:', PAGE_W / 2, 362);

  const destinatario = (nombre || 'Equipo Participante').trim();
  ctx.save();
  ctx.shadowColor = 'rgba(0, 0, 0, 0.25)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  ctx.fillStyle = '#FFFFFF';
  ajustarFuente(ctx, destinatario, PAGE_W - 220, '900', 52, 28, true);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  const nameBaselineY = 424;
  ctx.fillText(destinatario, PAGE_W / 2, nameBaselineY);
  ctx.restore();

  // Línea divisoria elegante DEBAJO del nombre (sin pisar jamás las letras)
  const measuredNameW = Math.min(PAGE_W - 240, Math.max(240, ctx.measureText(destinatario).width + 56));
  const lineY = nameBaselineY + 18;
  ctx.beginPath();
  ctx.moveTo((PAGE_W - measuredNameW) / 2, lineY);
  ctx.lineTo((PAGE_W + measuredNameW) / 2, lineY);
  ctx.strokeStyle = 'rgba(255, 215, 0, 0.65)';
  ctx.lineWidth = 2.5;
  ctx.stroke();

  // ── 8. Tres tarjetas equilibradas: Rol Obtenido | Puntaje | Efectividad ──
  const cardsY = 474;
  const cardsH = 112;
  const rolCardW = 450;
  const statCardW = 175;
  const gap = 20;
  const totalRowW = rolCardW + gap + statCardW + gap + statCardW;
  const startX = (PAGE_W - totalRowW) / 2;

  // Tarjeta 1: Rol Obtenido
  fillRoundRect(ctx, startX, cardsY, rolCardW, cardsH, 20, 'rgba(255, 255, 255, 0.15)');
  strokeRoundRect(ctx, startX, cardsY, rolCardW, cardsH, 20, 'rgba(255, 255, 255, 0.42)', 2);

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(255, 255, 255, 0.82)';
  ctx.font = '800 11.5px "Nunito", "Segoe UI", Arial, sans-serif';
  ctx.fillText('ROL DE EQUIPO OBTENIDO', startX + rolCardW / 2, cardsY + 32);

  ctx.fillStyle = '#FFD700';
  ajustarFuente(ctx, rol.rango, rolCardW - 36, '900', 30, 20);
  ctx.fillText(rol.rango, startX + rolCardW / 2, cardsY + 72);

  // Tarjeta 2: Puntaje
  const stat1X = startX + rolCardW + gap;
  fillRoundRect(ctx, stat1X, cardsY, statCardW, cardsH, 20, 'rgba(10, 25, 47, 0.28)');
  strokeRoundRect(ctx, stat1X, cardsY, statCardW, cardsH, 20, 'rgba(255, 255, 255, 0.30)', 1.5);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = '800 11.5px "Nunito", "Segoe UI", Arial, sans-serif';
  ctx.fillText('PUNTAJE', stat1X + statCardW / 2, cardsY + 32);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 32px "Nunito", "Segoe UI", Arial, sans-serif';
  ctx.fillText(`${correctas} / ${total}`, stat1X + statCardW / 2, cardsY + 72);

  // Tarjeta 3: Efectividad
  const stat2X = stat1X + statCardW + gap;
  fillRoundRect(ctx, stat2X, cardsY, statCardW, cardsH, 20, 'rgba(10, 25, 47, 0.28)');
  strokeRoundRect(ctx, stat2X, cardsY, statCardW, cardsH, 20, 'rgba(255, 255, 255, 0.30)', 1.5);

  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = '800 11.5px "Nunito", "Segoe UI", Arial, sans-serif';
  ctx.fillText('EFECTIVIDAD', stat2X + statCardW / 2, cardsY + 32);

  ctx.fillStyle = '#FFFFFF';
  ctx.font = '900 32px "Nunito", "Segoe UI", Arial, sans-serif';
  ctx.fillText(`${porcentaje}%`, stat2X + statCardW / 2, cardsY + 72);

  // ── 9. Mensaje institucional de felicitación ──
  ctx.fillStyle = 'rgba(255, 255, 255, 0.94)';
  ctx.font = '700 17px "Nunito", "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(rol.mensaje, PAGE_W / 2, 634);

  // ── 10. Pie institucional del certificado ──
  ctx.beginPath();
  ctx.moveTo(90, 688);
  ctx.lineTo(PAGE_W - 90, 688);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
  ctx.lineWidth = 1;
  ctx.stroke();

  const fechaHoy = new Date().toLocaleDateString('es-AR', {
    day: '2-digit',
    month: 'long',
    year: 'numeric',
  });

  ctx.fillStyle = 'rgba(255, 255, 255, 0.78)';
  ctx.font = '700 12px "Nunito", "Segoe UI", Arial, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(
    'Ente Provincial de Agua y Saneamiento (EPAS) · Provincia del Neuquén',
    92,
    716
  );

  ctx.textAlign = 'right';
  ctx.fillText(`Emitido el ${fechaHoy}`, PAGE_W - 92, 716);

  // ── Exportar a PDF A4 Horizontal ──
  const imgData = canvas.toDataURL('image/png');
  const pdf = new jsPDF({
    orientation: 'landscape',
    unit: 'px',
    format: [PAGE_W, PAGE_H],
  });

  pdf.addImage(imgData, 'PNG', 0, 0, PAGE_W, PAGE_H);
  const safeRol = rol.rango.replace(/\s+/g, '_');
  const safeNombre = destinatario.replace(/\s+/g, '_');
  pdf.save(`Diploma_${safeRol}_${safeNombre}.pdf`);
}
