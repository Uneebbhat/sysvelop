// SMTP through Hostinger. Credentials come from the environment and are never logged.
// No path aliases or Next.js imports: the unit tests run this file directly.
import nodemailer from "nodemailer";
import type { Message } from "./template.ts";

export type Mailer = {
  /** Connects and signs in, so a bad password or a dead server is found before any lead is claimed. */
  verify(): Promise<void>;
  send(message: Message): Promise<void>;
};

export type SmtpConfig = { host: string; port: number; user: string; password: string };

export function smtpConfig(env = process.env): SmtpConfig {
  return {
    host: env.SMTP_HOST || "smtp.hostinger.com",
    port: Number(env.SMTP_PORT) || 465,
    user: env.SMTP_USER || "hello@sysvelop.com",
    password: env.SMTP_PASSWORD ?? "",
  };
}

const isLocal = (host: string) => host === "localhost" || host === "127.0.0.1";

function transport({ host, port, user, password }: SmtpConfig) {
  return nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    // Never send the password in the clear; only a local test server may skip TLS.
    requireTLS: port !== 465 && !isLocal(host),
    auth: password ? { user, pass: password } : undefined,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 15000,
  });
}

/** Port 465 (TLS); if it can't be reached, 587 with STARTTLS. */
export function createMailer(config = smtpConfig()): Mailer {
  let active = transport(config);
  return {
    async verify() {
      try {
        await active.verify();
      } catch (e) {
        if (config.port !== 465 || (e as { code?: string }).code === "EAUTH") throw e;
        active = transport({ ...config, port: 587 });
        await active.verify();
      }
    },
    async send(message) {
      await active.sendMail(message);
    },
  };
}
