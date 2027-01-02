import nodemailer from "nodemailer";
import { buildSendMailOptions } from "@/lib/email/buildSendMailOptions";
import { assertStagingEmailRecipient } from "@/lib/notifications/stagingRecipientGuard";

const emailPort = Number(process.env.EMAIL_PORT);
const localMailHost = ["127.0.0.1", "localhost"].includes(
  (process.env.EMAIL_HOST || "").trim().toLowerCase(),
);

export const transporter = nodemailer.createTransport({
  host: process.env.EMAIL_HOST,
  port: emailPort,
  // Implicit TLS stays on for the existing hosted SMTP path. Local Mailpit
  // speaks plain SMTP on the loopback catcher port.
  secure: localMailHost ? false : true,

  auth: localMailHost
    ? undefined
    : {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS,
      },

  tls: {
    rejectUnauthorized: false,
  },
});

type SendEmailArgs = {
  to: string;
  subject: string;
  html: string;
  /** ICS content so mail clients can offer “Add to calendar”. */
  icsContent?: string;
  icsFilename?: string;
};

export async function sendEmail({
  to,
  subject,
  html,
  icsContent,
  icsFilename = "programare-frizeo.ics",
}: SendEmailArgs) {
  if (!to) return;

  assertStagingEmailRecipient(to);

  await transporter.sendMail(
    buildSendMailOptions({
      to,
      subject,
      html,
      icsContent,
      icsFilename,
    }),
  );
}
