import { isLocalDevelopmentOrigin } from './cors.ts';

const DEFAULT_APP_PUBLIC_URL = 'https://deividd11.github.io/Calculadora/';
const PRODUCTION_ORIGIN = 'https://deividd11.github.io';
const PRODUCTION_PATH = '/Calculadora/';

export async function sendPasswordResetEmail(email: string, token: string): Promise<boolean> {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('MAIL_FROM');
  const appUrl = (Deno.env.get('APP_PUBLIC_URL') || DEFAULT_APP_PUBLIC_URL).trim();
  if (!apiKey || !from) return false;

  let baseUrl: URL;
  try {
    baseUrl = new URL(appUrl);
  } catch {
    return false;
  }

  // Fail closed: the reset link must return to the exact GitHub Pages app.
  if (
    baseUrl.origin !== PRODUCTION_ORIGIN ||
    baseUrl.pathname !== PRODUCTION_PATH ||
    baseUrl.search ||
    baseUrl.hash ||
    baseUrl.username ||
    baseUrl.password
  ) {
    console.error('APP_PUBLIC_URL must match the published GitHub Pages URL.');
    return false;
  }

  const resetUrl = new URL(baseUrl.toString());
  resetUrl.searchParams.set('reset', token);
  const link = resetUrl.toString();
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: 'Restablece tu contraseña de Calculadora',
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#20283a"><h2>Restablecer contraseña</h2><p>Recibimos una solicitud para cambiar la contraseña de tu cuenta.</p><p><a href="${link}" style="display:inline-block;padding:12px 18px;background:#3859b7;color:#fff;text-decoration:none;border-radius:8px">Crear nueva contraseña</a></p><p>Este enlace caduca en 30 minutos y solo puede utilizarse una vez. Si no solicitaste este cambio, ignora este mensaje.</p></div>`,
      text: `Para restablecer tu contraseña, abre este enlace (caduca en 30 minutos): ${link}`,
    }),
  });

  if (!response.ok) {
    console.error('Resend rejected the password recovery email:', response.status);
  }
  return response.ok;
}

export async function sendEmailChangeVerificationEmail(email: string, token: string, requestOrigin?: string): Promise<boolean> {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('MAIL_FROM');
  if (!apiKey || !from) return false;

  let baseUrl: URL;
  try {
    if (requestOrigin && isLocalDevelopmentOrigin(requestOrigin)) {
      // During local development, send the confirmation back to the same
      // loopback host and port that initiated the request.
      baseUrl = new URL('/', requestOrigin);
    } else {
      const appUrl = (Deno.env.get('APP_PUBLIC_URL') || DEFAULT_APP_PUBLIC_URL).trim();
      baseUrl = new URL(appUrl);
      if (
        baseUrl.origin !== PRODUCTION_ORIGIN ||
        baseUrl.pathname !== PRODUCTION_PATH ||
        baseUrl.search || baseUrl.hash || baseUrl.username || baseUrl.password
      ) {
        console.error('APP_PUBLIC_URL must match the published GitHub Pages URL.');
        return false;
      }
    }
  } catch {
    return false;
  }

  const confirmationUrl = new URL(baseUrl.toString());
  confirmationUrl.searchParams.set('email-change', token);
  const link = confirmationUrl.toString();
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      from,
      to: [email],
      subject: 'Confirma el cambio de correo de Calculadora',
      html: `<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#20283a"><h2>Confirma tu nuevo correo</h2><p>Recibimos una solicitud para cambiar el correo de tu cuenta de Calculadora a esta dirección.</p><p><a href="${link}" style="display:inline-block;padding:12px 18px;background:#3859b7;color:#fff;text-decoration:none;border-radius:8px">Revisar y confirmar correo</a></p><p>La confirmación requiere una acción explícita en Calculadora. Este enlace caduca en 30 minutos y solo puede utilizarse una vez. Si no solicitaste este cambio, ignora este mensaje.</p></div>`,
      text: `Para confirmar tu nuevo correo de Calculadora, abre este enlace y pulsa «Confirmar cambio de correo» (caduca en 30 minutos): ${link}`,
    }),
  });

  if (!response.ok) {
    console.error('Resend rejected the email change confirmation:', response.status);
  }
  return response.ok;
}


/** Sends a short-lived sign-in code without exposing whether an account exists. */
export async function sendLoginCodeEmail(email: string, code: string): Promise<boolean> {
  const apiKey = Deno.env.get('RESEND_API_KEY');
  const from = Deno.env.get('MAIL_FROM');
  if (!apiKey || !from) return false;
  const response = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + apiKey, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      from,
      to: [email],
      subject: 'Tu código de acceso a Calculadora',
      html: '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto;color:#20283a"><h2>Código de acceso</h2><p>Usa este código para entrar a tu cuenta de Calculadora:</p><p style="font-size:32px;font-weight:700;letter-spacing:8px;padding:16px 20px;background:#f3f5f8;border-radius:12px;text-align:center">' + code + '</p><p>Caduca en 10 minutos y solo puede utilizarse una vez. Nunca compartas este código.</p><p>Si no solicitaste el acceso, ignora este mensaje.</p></div>',
      text: 'Tu código de acceso a Calculadora es ' + code + '. Caduca en 10 minutos y solo puede utilizarse una vez. Nunca lo compartas.',
    }),
  });
  if (!response.ok) console.error('Resend rejected a sign-in code email:', response.status);
  return response.ok;
}
