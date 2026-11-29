import * as nodemailer from 'nodemailer';
import { logger } from 'firebase-functions';

export interface MailConfig {
  host: string;
  port: number;
  user: string;
  pass: string;
  from: string;
}

let transport: nodemailer.Transporter | null = null;

export async function sendMail(cfg: MailConfig, to: string, subject: string, html: string): Promise<boolean> {
  // En el emulador sin credenciales, no manda nada: lo deja en el log para probar.
  if (!cfg.user || !cfg.pass) {
    logger.info(`[mail simulado] Para: ${to} | ${subject}`, { html: html.slice(0, 2000) });
    return true;
  }
  transport ??= nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.port === 465,
    auth: { user: cfg.user, pass: cfg.pass },
  });
  try {
    await transport.sendMail({ from: `"Picaditos" <${cfg.from || cfg.user}>`, to, subject, html });
    return true;
  } catch (e) {
    logger.error(`Error mandando mail a ${to}`, e);
    return false;
  }
}

export const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

function layout(title: string, body: string, cta?: { href: string; label: string }, foot?: string) {
  return `<!doctype html><html><body style="margin:0;background:#0a0a0a;padding:24px 12px;font-family:-apple-system,Segoe UI,Roboto,Helvetica,Arial,sans-serif">
  <div style="max-width:520px;margin:0 auto;background:#161616;border:1px solid #10b98140;border-radius:18px;padding:28px 24px;color:#f3f4f6">
    <p style="margin:0 0 18px;font-weight:900;font-size:18px;color:#10b981">⚽ Picaditos</p>
    <h1 style="margin:0 0 12px;font-size:22px;line-height:1.25;color:#fff">${title}</h1>
    <div style="font-size:15px;line-height:1.55;color:#d1d5db">${body}</div>
    ${cta ? `<div style="text-align:center;margin:28px 0 8px"><a href="${cta.href}" style="background:#10b981;color:#000;padding:14px 28px;border-radius:12px;text-decoration:none;font-weight:800;font-size:16px;display:inline-block">${cta.label}</a></div>` : ''}
    ${foot ? `<p style="margin:22px 0 0;font-size:12px;color:#6b7280;text-align:center">${foot}</p>` : ''}
  </div></body></html>`;
}

export function voteEmail(p: { voterName: string; groupName: string; dateLabel: string; link: string; hours: number }) {
  return {
    subject: `⭐ Votá la figura · ${p.groupName}`,
    html: layout(
      `Hola ${esc(p.voterName)}, ¿quién fue la figura?`,
      `Ya está cargado el partido del <b>${esc(p.dateLabel)}</b> de <b>${esc(p.groupName)}</b>. Tocá el botón y elegí al mejor de la cancha. Tenés ${p.hours} horas.`,
      { href: p.link, label: 'VOTAR LA FIGURA' },
      'Este link es personal: no lo compartas. No podés votarte a vos mismo.',
    ),
  };
}

export function reminderEmail(p: { name: string; groupName: string; dateLabel: string; link: string; second: boolean }) {
  return {
    subject: p.second ? `Falta cargar el partido · ${p.groupName}` : `¿Cómo salió hoy? Cargá el partido · ${p.groupName}`,
    html: layout(
      p.second ? `${esc(p.name)}, todavía falta cargar el partido` : `${esc(p.name)}, ¿cómo salió el partido?`,
      `Todavía no se cargó el partido del <b>${esc(p.dateLabel)}</b> de <b>${esc(p.groupName)}</b>. Son 30 segundos: equipos, goles y listo.`,
      { href: p.link, label: 'CARGAR PARTIDO' },
      'Te llega porque sos admin del grupo. Se puede desactivar en Ajustes.',
    ),
  };
}

export function resultEmail(p: { groupName: string; dateLabel: string; winner: string | null; link: string }) {
  return {
    subject: p.winner ? `⭐ ${p.winner} fue la figura · ${p.groupName}` : `Votación cerrada · ${p.groupName}`,
    html: layout(
      p.winner ? `${esc(p.winner)} fue la figura` : 'Cerró la votación de la figura',
      p.winner
        ? `Es oficial: <b>${esc(p.winner)}</b> fue elegido figura del partido del ${esc(p.dateLabel)}.`
        : `La votación del partido del ${esc(p.dateLabel)} terminó empatada (o sin votos). Un admin define la figura.`,
      { href: p.link, label: 'VER EL PARTIDO' },
    ),
  };
}
