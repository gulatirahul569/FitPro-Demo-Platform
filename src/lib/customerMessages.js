import { BRAND } from "@/lib/brand";
import { formatSlot } from "@/lib/notifications";

const digitsOnly = (value) => String(value || "").replace(/\D/g, "");

// The number to call or message, in international form (+971501234567).
// New leads store it as phoneE164. Older leads only have 10 Indian digits.
export function leadDialNumber(lead) {
  if (lead?.phoneE164 && /^\+\d{8,15}$/.test(lead.phoneE164)) return lead.phoneE164;

  const digits = digitsOnly(lead?.phone);

  return digits.length === 10 ? `+91${digits}` : "";
}

// Opens WhatsApp with a ready message, so sales can message the customer in one tap.
// (No WhatsApp Business API is needed: this is only a prefilled link.)
// `phone` is an international number starting with "+" (see leadDialNumber), or the old
// style of 10 Indian digits.
export function whatsappLink(phone, text) {
  const raw = String(phone || "").trim();

  let digits = digitsOnly(raw);

  if (!raw.startsWith("+")) {
    digits = digits.slice(-10);

    if (digits.length !== 10) return "";

    digits = `91${digits}`;
  }

  if (digits.length < 8 || digits.length > 15) return "";

  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

// The message depends on where the customer is in the pipeline.
export function customerMessageFor(lead, booking = null) {
  const first = String(lead.name || "").split(" ")[0] || "there";
  const kind = booking?.kind === "intro" ? "intro session" : booking?.kind === "package-session" ? "session" : "demo session";

  if (booking && booking.status === "Confirmed") {
    return `Hi ${first}, this is ${BRAND.name}. Your ${kind} with ${booking.trainerName} is confirmed for ${formatSlot(booking.date, booking.time)}. Please reply here if you need to change anything.`;
  }

  if (booking && ["Waiting for Customer", "Waiting for Trainer", "Rescheduled"].includes(booking.status)) {
    const when = booking.proposedDate ? formatSlot(booking.proposedDate, booking.proposedTime) : formatSlot(booking.date, booking.time);
    return `Hi ${first}, this is ${BRAND.name}. We have a ${kind} with ${booking.trainerName} on ${when}. Does this time work for you?`;
  }

  return `Hi ${first}, this is ${BRAND.name} regarding your ${lead.packageName || "request"} (ref ${lead.leadId}). When is a good time to talk?`;
}
