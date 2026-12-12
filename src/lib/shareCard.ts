// Genera una imagen (PNG) para compartir en WhatsApp/Instagram, dibujada en canvas.
// No depende de nada externo: así funciona igual sin conexión a servicios.

export interface ShareCardData {
  groupName: string;
  date: string; // texto ya formateado
  teamA: { name: string; color: string; score: number; scorers: string[] };
  teamB: { name: string; color: string; score: number; scorers: string[] };
  motm?: string | null;
  footer?: string;
}

const W = 1080, H = 1350;

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function fit(ctx: CanvasRenderingContext2D, text: string, max: number) {
  if (ctx.measureText(text).width <= max) return text;
  let t = text;
  while (t.length > 1 && ctx.measureText(t + '…').width > max) t = t.slice(0, -1);
  return t + '…';
}

export function drawResultCard(d: ShareCardData): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  const font = (w: number, s: number) => `${w} ${s}px Inter, system-ui, -apple-system, sans-serif`;

  // Fondo
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createRadialGradient(W / 2, 0, 50, W / 2, 0, 900);
  g.addColorStop(0, 'rgba(16,185,129,0.28)');
  g.addColorStop(1, 'rgba(16,185,129,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  // Cancha estilizada
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(W / 2, 640, 170, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, 640); ctx.lineTo(W, 640); ctx.stroke();

  ctx.textAlign = 'center';
  ctx.fillStyle = '#10b981';
  ctx.font = font(900, 34);
  ctx.fillText('PICADITOS', W / 2, 110);
  ctx.fillStyle = '#ffffff';
  ctx.font = font(900, 64);
  ctx.fillText(fit(ctx, d.groupName, W - 140), W / 2, 200);
  ctx.fillStyle = '#9ca3af';
  ctx.font = font(600, 36);
  ctx.fillText(d.date, W / 2, 260);

  // Marcador
  const cols = [W * 0.25, W * 0.75];
  [d.teamA, d.teamB].forEach((t, i) => {
    const x = cols[i];
    ctx.fillStyle = t.color;
    ctx.beginPath(); ctx.arc(x, 380, 34, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#e5e7eb';
    ctx.font = font(800, 40);
    ctx.fillText(fit(ctx, t.name.toUpperCase(), 380), x, 470);
    const win = t.score > (i === 0 ? d.teamB.score : d.teamA.score);
    ctx.fillStyle = win ? '#10b981' : '#ffffff';
    ctx.font = font(900, 220);
    ctx.fillText(String(t.score), x, 700);
  });
  ctx.fillStyle = '#4b5563';
  ctx.font = font(900, 120);
  ctx.fillText('-', W / 2, 670);

  // Goleadores
  ctx.font = font(600, 32);
  const maxRows = 7;
  [d.teamA, d.teamB].forEach((t, i) => {
    const list = t.scorers.slice(0, maxRows);
    if (t.scorers.length > maxRows) list[maxRows - 1] = `+${t.scorers.length - maxRows + 1} más`;
    list.forEach((s, j) => {
      ctx.fillStyle = '#d1d5db';
      ctx.fillText(fit(ctx, s, 420), cols[i], 790 + j * 46);
    });
  });

  // Figura
  if (d.motm) {
    const y = 1110;
    roundRect(ctx, 120, y - 70, W - 240, 120, 30);
    ctx.fillStyle = 'rgba(245,158,11,0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(245,158,11,0.45)'; ctx.lineWidth = 3; ctx.stroke();
    ctx.fillStyle = '#f59e0b';
    ctx.font = font(900, 28);
    ctx.fillText('⭐ FIGURA DEL PARTIDO', W / 2, y - 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = font(900, 46);
    ctx.fillText(fit(ctx, d.motm, W - 320), W / 2, y + 30);
  }

  ctx.fillStyle = '#6b7280';
  ctx.font = font(600, 28);
  ctx.fillText(d.footer ?? 'Las estadísticas de tu partido fijo · picaditos', W / 2, H - 60);
  return c;
}

export const canvasToBlob = (c: HTMLCanvasElement) =>
  new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('No se pudo generar la imagen'))), 'image/png'));

/** Comparte la imagen con el menú nativo (celular) o la descarga (compu). */
export async function shareImage(blob: Blob, filename: string, text: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: 'image/png' });
  const nav = navigator as Navigator & { canShare?: (d: ShareData) => boolean };
  if (nav.canShare?.({ files: [file] })) {
    try {
      await nav.share({ files: [file], text });
      return 'shared';
    } catch (e) {
      if ((e as Error).name === 'AbortError') return 'shared';
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename;
  document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return 'downloaded';
}

/** Texto plano del resultado, listo para pegar en el grupo. */
export function resultText(d: ShareCardData, url: string) {
  const line = (t: ShareCardData['teamA']) => `${t.name} ${t.score}${t.scorers.length ? ` (${t.scorers.join(', ')})` : ''}`;
  return [`⚽ ${d.groupName} · ${d.date}`, line(d.teamA), line(d.teamB), d.motm ? `⭐ Figura: ${d.motm}` : '', url].filter(Boolean).join('\n');
}

export interface YearCardData {
  groupName: string;
  year: number;
  matches: number;
  goals: number;
  awards: { label: string; name: string; value: string }[];
}

/** Placa de fin de año (Pro). */
export function drawYearCard(d: YearCardData): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const ctx = c.getContext('2d')!;
  const font = (w: number, s: number) => `${w} ${s}px Inter, system-ui, -apple-system, sans-serif`;
  ctx.fillStyle = '#0a0a0a';
  ctx.fillRect(0, 0, W, H);
  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, 'rgba(245,158,11,0.22)');
  g.addColorStop(0.5, 'rgba(10,10,10,0)');
  g.addColorStop(1, 'rgba(16,185,129,0.22)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, W, H);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#f59e0b';
  ctx.font = font(900, 34);
  ctx.fillText(`RESUMEN ${d.year}`, W / 2, 120);
  ctx.fillStyle = '#ffffff';
  ctx.font = font(900, 70);
  ctx.fillText(fit(ctx, d.groupName, W - 140), W / 2, 215);
  ctx.fillStyle = '#9ca3af';
  ctx.font = font(600, 36);
  ctx.fillText(`${d.matches} partidos · ${d.goals} goles`, W / 2, 280);

  const top = 360, rowH = 128;
  d.awards.slice(0, 6).forEach((a, i) => {
    const y = top + i * rowH;
    roundRect(ctx, 90, y, W - 180, rowH - 20, 26);
    ctx.fillStyle = i === 0 ? 'rgba(245,158,11,0.14)' : 'rgba(255,255,255,0.05)';
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.fillStyle = i === 0 ? '#f59e0b' : '#9ca3af';
    ctx.font = font(800, 24);
    ctx.fillText(a.label.toUpperCase(), 130, y + 42);
    ctx.fillStyle = '#ffffff';
    ctx.font = font(900, 42);
    ctx.fillText(fit(ctx, a.name, 600), 130, y + 88);
    ctx.textAlign = 'right';
    ctx.fillStyle = i === 0 ? '#f59e0b' : '#10b981';
    ctx.font = font(900, 46);
    ctx.fillText(a.value, W - 130, y + 76);
  });
  ctx.textAlign = 'center';
  ctx.fillStyle = '#6b7280';
  ctx.font = font(600, 28);
  ctx.fillText('Las estadísticas de tu partido fijo · picaditos', W / 2, H - 60);
  return c;
}
