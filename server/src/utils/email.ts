import emailjs from "@emailjs/nodejs";

export interface OtpEmailParams {
  to_email: string;
  otp_code: string;
  user_name: string;
}

function getEmailJsConfig() {
  const publicKey =
    process.env.EMAILJS_PUBLIC_KEY ||
    process.env.VITE_EMAILJS_PUBLIC_KEY ||
    "";
  const privateKey = process.env.EMAILJS_PRIVATE_KEY || "";
  const serviceId =
    process.env.EMAILJS_SERVICE_ID ||
    process.env.VITE_EMAILJS_SERVICE_ID ||
    "";
  const templateId =
    process.env.EMAILJS_TEMPLATE_ID ||
    process.env.VITE_EMAILJS_TEMPLATE_ID ||
    "";

  return { publicKey, privateKey, serviceId, templateId };
}

export async function sendOtpEmail(
  params: OtpEmailParams,
): Promise<{ ok: boolean; error?: string }> {
  const { publicKey, privateKey, serviceId, templateId } = getEmailJsConfig();

  if (!publicKey || !serviceId || !templateId) {
    if (process.env.NODE_ENV === "test") {
      return { ok: true };
    }
    return {
      ok: false,
      error:
        "EmailJS is not configured. Set EMAILJS_PUBLIC_KEY, EMAILJS_SERVICE_ID, and EMAILJS_TEMPLATE_ID.",
    };
  }

  try {
    await emailjs.send(
      serviceId,
      templateId,
      {
        to_email: params.to_email,
        otp_code: params.otp_code,
        user_name: params.user_name,
      },
      {
        publicKey,
        ...(privateKey ? { privateKey } : {}),
      },
    );
    return { ok: true };
  } catch (error: unknown) {
    const errObj = error as { status?: number; text?: string; message?: string };
    const msg =
      errObj?.text
        ? `EmailJS (${errObj.status ?? "error"}): ${errObj.text}`
        : error instanceof Error
          ? error.message
          : "EmailJS delivery failed";
    console.error("[EmailJS] Delivery failed:", msg);
    return { ok: false, error: msg };
  }
}

export const sendEmail = async (
  to: string,
  subject: string,
  text: string,
  _html?: string,
): Promise<boolean> => {
  const { publicKey, privateKey, serviceId, templateId } = getEmailJsConfig();

  if (!publicKey || !serviceId || !templateId) {
    if (process.env.NODE_ENV === "test") {
      return true;
    }
    console.error("[EmailJS] Cannot send email: EmailJS credentials missing.");
    return false;
  }

  try {
    await emailjs.send(
      serviceId,
      templateId,
      {
        to_email: to,
        subject,
        message: text,
        otp_code: text,
        user_name: to,
      },
      {
        publicKey,
        ...(privateKey ? { privateKey } : {}),
      },
    );
    return true;
  } catch (error: unknown) {
    const errObj = error as { status?: number; text?: string; message?: string };
    const msg =
      errObj?.text
        ? `EmailJS (${errObj.status ?? "error"}): ${errObj.text}`
        : error instanceof Error
          ? error.message
          : "EmailJS delivery failed";
    console.error("[EmailJS] Error sending email:", msg);
    return false;
  }
};
