import "server-only";

import nodemailer, { type Transporter } from "nodemailer";

type SmtpConfiguration = {
  host: string;
  port: number;
  secure: boolean;
  user: string;
  password: string;
  from: string;
};

function getSmtpConfiguration(): SmtpConfiguration {
  const {
    SMTP_HOST,
    SMTP_PORT,
    SMTP_SECURE,
    SMTP_USER,
    SMTP_PASSWORD,
    EMAIL_FROM,
  } = process.env;
  const port = Number(SMTP_PORT ?? "587");

  if (
    !SMTP_HOST ||
    !SMTP_USER ||
    !SMTP_PASSWORD ||
    !EMAIL_FROM ||
    !Number.isInteger(port) ||
    port < 1 ||
    port > 65_535 ||
    (SMTP_SECURE !== undefined &&
      SMTP_SECURE !== "true" &&
      SMTP_SECURE !== "false")
  ) {
    throw new Error(
      "SMTP is not configured. Set SMTP_HOST, SMTP_PORT, SMTP_SECURE, SMTP_USER, SMTP_PASSWORD, and EMAIL_FROM.",
    );
  }

  return {
    host: SMTP_HOST,
    port,
    secure: SMTP_SECURE === "true",
    user: SMTP_USER,
    password: SMTP_PASSWORD,
    from: EMAIL_FROM,
  };
}

function createSmtpTransport(): {
  transport: Transporter;
  from: string;
} {
  const configuration = getSmtpConfiguration();

  return {
    from: configuration.from,
    transport: nodemailer.createTransport({
      host: configuration.host,
      port: configuration.port,
      secure: configuration.secure,
      pool: true,
      auth: {
        user: configuration.user,
        pass: configuration.password,
      },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    }),
  };
}

export function createTaskReminderEmailSender() {
  const { from, transport } = createSmtpTransport();

  return {
    async send(input: { to: string; title: string; message: string }) {
      const result = await transport.sendMail({
        from,
        to: input.to,
        subject: `Tendo task reminder: ${input.title}`,
        text: `${input.message}\n\nOpen Tendo to review your tasks.`,
      });

      if (!result.accepted?.length || (result.rejected?.length ?? 0) > 0) {
        throw new Error("The SMTP relay did not accept this email.");
      }
    },
    close() {
      transport.close();
    },
  };
}
