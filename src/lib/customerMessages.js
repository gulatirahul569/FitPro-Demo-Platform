import { BRAND } from "@/lib/brand";
import { formatSlot } from "@/lib/notifications";

// Opens WhatsApp with a ready message, so sales can message the customer in one tap.
// (No WhatsApp Business API is needed: this is only a prefilled link.)
export function whatsappLink(phone, text) {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);

  if (digits.length !== 10) return "";

  return `https://wa.me/91${digits}?text=${encodeURIComponent(text)}`;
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
