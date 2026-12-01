import { BRAND } from "@/lib/brand";
import { createNotification } from "@/lib/models/notification";

// Notifications for the booking pipeline, two kinds:
//   - EMAIL (Resend's HTTP API): customers, trainers, and the sales/admin team
//   - BELL  (in-app, see models/notification.js): sales, trainers and admin see it in
//     their dashboard top bar
//
// Who gets what is listed in docs/NOTIFICATIONS.md.
//
// Nothing here can ever break a payment or a booking:
//   - every function catches its own errors and returns normally
//   - each email has a 5 second timeout
//   - without RESEND_API_KEY nothing is sent, the message is only logged
//
// Environment variables (all optional):
//   RESEND_API_KEY       your Resend API key
//   NOTIFY_FROM_EMAIL    sender, e.g.  FitPro <no-reply@yourdomain.com>  (domain verified in Resend)
//   SALES_NOTIFY_EMAIL   who is told about new paid leads and trainer responses (comma separated)
//   ADMIN_NOTIFY_EMAIL   who is told about refunds (comma separated, falls back to sales)

const TZ = "Asia/Kolkata";

const split = (value) =>
  String(value || "")
    .split(",")
    .map((v) => v.trim())
    .filter(Boolean);

const salesEmails = () => split(process.env.SALES_NOTIFY_EMAIL);
const adminEmails = () => {
  const admin = split(process.env.ADMIN_NOTIFY_EMAIL);
  return admin.length ? admin : salesEmails();
};

const esc = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);

const rupees = (paise) =>
  `₹${((Number(paise) || 0) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;

// "2026-09-20" + "17:00" -> "20 Sep 2026, 5:00 PM"
export function formatSlot(date, time) {
  if (!date || !time) return "";

  const d = new Date(`${date}T${time}:00+05:30`);

  if (Number.isNaN(d.getTime())) return `${date} ${time}`;

  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: TZ,
  });
}

/* ------------------------------ sending ------------------------------ */

export async function sendEmail({ to, subject, lines }) {
  const recipients = (Array.isArray(to) ? to : [to]).filter(Boolean);

  if (recipients.length === 0) return false;

  const text = lines.join("\n");

  const html =
    `<div style="font-family:Arial,sans-serif;font-size:14px;line-height:1.6;color:#111">` +
    lines.map((l) => (l ? `<p style="margin:0 0 10px">${esc(l)}</p>` : "<br/>")).join("") +
    `<p style="margin:16px 0 0;color:#666">— ${esc(BRAND.name)}</p></div>`;

  const key = process.env.RESEND_API_KEY;
  const from = process.env.NOTIFY_FROM_EMAIL;

  if (!key || !from) {
    console.log(`[email not sent: RESEND_API_KEY / NOTIFY_FROM_EMAIL missing] to=${recipients.join(",")} subject="${subject}"`);
    return false;
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: recipients, subject, text, html }),
      signal: AbortSignal.timeout(5000),
    });

    if (!res.ok) {
      console.error("Email provider rejected the message:", res.status, await res.text().catch(() => ""));
      return false;
    }

    return true;
  } catch (error) {
    console.error("Email send failed:", error?.message || error);
    return false;
  }
}

// Runs every send even if one fails, and never throws.
async function sendAll(jobs) {
  try {
    await Promise.allSettled(jobs.filter(Boolean));
  } catch (error) {
    console.error("Notification error:", error);
  }
}

/* ------------------------------ in-app (bell) ------------------------------ */

// Never throws: a missing bell alert must not break a payment or a booking.
async function bell(payload) {
  try {
    await createNotification(payload);
  } catch (error) {
    console.error("In-app notification failed:", error?.message || error);
  }
}

const leadLink = (leadId) => `/sales/leads/${leadId}`;

/* ------------------------------ events ------------------------------ */

// Called once, the first time a lead's payment is confirmed.
export async function notifyPaidLead(lead) {
  console.log("Paid request:", lead.leadId, lead.packageName, rupees(lead.amount));

  await sendAll([
    // Customer: receipt and what happens next.
    lead.email &&
      sendEmail({
        to: lead.email,
        subject: `We received your payment, ${BRAND.name}`,
        lines: [
          `Hi ${lead.name},`,
          "",
          `Thank you! We received your payment of ${rupees(lead.amount)} for ${lead.packageName}.`,
          `Your reference is ${lead.leadId}.`,
          "",
          "Our team will call you shortly to arrange your trainer and a time that suits you.",
        ],
      }),

    // Sales: a new paid lead is waiting.
    sendEmail({
      to: salesEmails(),
      subject: `New paid request: ${lead.name} (${lead.packageName})`,
      lines: [
        `New paid request ${lead.leadId}.`,
        `Customer: ${lead.name}, ${lead.phoneE164 || lead.phone}`,
        `Package: ${lead.packageName}, ${rupees(lead.amount)}`,
        "Please call the customer and arrange a trainer.",
      ],
    }),

    bell({
      role: "sales",
      type: "new-lead",
      title: `New paid request: ${lead.name}`,
      body: `${lead.packageName} · ${rupees(lead.amount)} · ${lead.phoneE164 || lead.phone}`,
      href: leadLink(lead.leadId),
    }),
  ]);
}

// Called after a booking was created or its status changed.
export async function notifyBookingChange({ booking, previousStatus = null }) {
  try {
    const status = booking.status;
    const slot = formatSlot(booking.date, booking.time);
    const what =
      booking.kind === "intro"
        ? "intro session"
        : booking.kind === "package-session"
          ? "session"
          : "demo session";

    const href = leadLink(booking.leadId);
    const jobs = [];

    // ---- A new booking was made: tell the trainer, and the customer who their trainer is.
    if (previousStatus === null && ["Waiting for Trainer", "Waiting for Customer", "Pending Payment"].includes(status)) {
      jobs.push(
        notifyTrainer(booking, {
          subject: `New ${what} request`,
          lines: [
            `You have a new ${what} request from ${booking.customerName}.`,
            `When: ${slot}`,
            "Please open your Demo-Bookings page and accept, decline or propose another time.",
          ],
          title: `New ${what} request`,
          body: `${booking.customerName} · ${slot}`,
          href: "/trainer/demo-bookings",
        })
      );

      if (booking.customerEmail) {
        jobs.push(
          sendEmail({
            to: booking.customerEmail,
            subject: `Your trainer has been assigned`,
            lines: [
              `Hi ${booking.customerName},`,
              "",
              `Good news! We have booked ${booking.trainerName} for your ${what} on ${slot} (India time).`,
              "Your trainer will confirm shortly. We will email you again as soon as it is confirmed.",
              "",
              `Your reference is ${booking.leadId}.`,
            ],
          })
        );
      }
    }

    // ---- The trainer accepted (or sales approved a new time): the session is confirmed.
    if (status === "Confirmed" && previousStatus !== "Confirmed") {
      if (booking.customerEmail) {
        jobs.push(
          sendEmail({
            to: booking.customerEmail,
            subject: `Your ${what} is confirmed`,
            lines: [
              `Hi ${booking.customerName},`,
              "",
              `Your ${what} with ${booking.trainerName} is confirmed for ${slot} (India time).`,
              "Your trainer will come to the address you gave us. If you need to change anything, reply to this email or call our team.",
            ],
          })
        );
      }

      jobs.push(
        bell({
          role: "sales",
          type: "booking-confirmed",
          title: `Confirmed: ${booking.customerName}`,
          body: `${booking.trainerName} · ${slot}`,
          href,
        })
      );
    }

    // ---- The trainer's answer needs action from sales.
    if (["Declined by Trainer", "Rescheduled"].includes(status) && previousStatus !== status) {
      const proposed = status === "Rescheduled";

      jobs.push(
        sendEmail({
          to: salesEmails(),
          subject: proposed ? "Trainer proposed a new time" : "Trainer declined a booking",
          lines: [
            `${booking.trainerName} ${proposed ? "proposed a new time for" : "declined"} ${booking.customerName}'s ${what}.`,
            booking.proposedDate ? `Proposed: ${formatSlot(booking.proposedDate, booking.proposedTime)}` : "",
            `Booking ${booking.bookingId}, lead ${booking.leadId}.`,
            "Please follow up with the customer.",
          ],
        }),
        bell({
          role: "sales",
          type: proposed ? "trainer-reschedule" : "trainer-declined",
          title: proposed ? `New time proposed: ${booking.customerName}` : `Trainer declined: ${booking.customerName}`,
          body: proposed
            ? `${booking.trainerName} suggests ${formatSlot(booking.proposedDate, booking.proposedTime)}`
            : `${booking.trainerName} can't take this ${what}. Assign another trainer.`,
          href,
        })
      );
    }

    // ---- Sales cancelled: tell the trainer and the customer.
    if (status === "Cancelled" && previousStatus && previousStatus !== "Cancelled") {
      jobs.push(
        notifyTrainer(booking, {
          subject: `${what} cancelled`,
          lines: [`The ${what} with ${booking.customerName} on ${slot} was cancelled.`],
          title: `${what} cancelled`,
          body: `${booking.customerName} · ${slot}`,
          href: "/trainer/demo-bookings",
        })
      );

      if (booking.customerEmail) {
        jobs.push(
          sendEmail({
            to: booking.customerEmail,
            subject: `Your ${what} was cancelled`,
            lines: [
              `Hi ${booking.customerName},`,
              "",
              `Your ${what} on ${slot} has been cancelled.`,
              "Our team will contact you shortly to arrange a new time.",
            ],
          })
        );
      }
    }

    // ---- The session happened: sales may need to act.
    if (status === "Completed" && previousStatus !== "Completed") {
      if (booking.kind === "intro") {
        jobs.push(
          sendEmail({
            to: salesEmails(),
            subject: `Feedback needed: ${booking.customerName}`,
            lines: [
              `${booking.customerName} finished the intro session with ${booking.trainerName}.`,
              "Please ask the customer how it went and record the feedback on the lead.",
            ],
          }),
          bell({
            role: "sales",
            type: "feedback-needed",
            title: `Feedback needed: ${booking.customerName}`,
            body: `Intro session with ${booking.trainerName} is done. Ask how it went.`,
            href,
          })
        );
      } else if (booking.kind !== "package-session") {
        jobs.push(
          bell({
            role: "sales",
            type: "demo-completed",
            title: `Demo completed: ${booking.customerName}`,
            body: "Follow up about a main package.",
            href,
          })
        );
      }
    }

    // ---- The customer did not turn up.
    if (status === "No Show" && previousStatus !== "No Show") {
      jobs.push(
        bell({
          role: "sales",
          type: "no-show",
          title: `Customer no-show: ${booking.customerName}`,
          body: `${booking.trainerName} · ${slot}`,
          href,
        })
      );
    }

    await sendAll(jobs);
  } catch (error) {
    console.error("notifyBookingChange failed:", error);
  }
}

// The customer approved a trainer (or a returning customer started): package is active.
export async function notifyPackageActivated(enrollment) {
  const trainer = enrollment.trainerName;

  await sendAll([
    enrollment.customerEmail &&
      sendEmail({
        to: enrollment.customerEmail,
        subject: `Your ${enrollment.packageName} package is active`,
        lines: [
          `Hi ${enrollment.customerName},`,
          "",
          trainer
            ? `Your ${enrollment.packageName} package is now active with ${trainer}.`
            : `Your ${enrollment.packageName} package is now active.`,
          "Our team will schedule your sessions and confirm each one by email.",
        ],
      }),

    enrollment.trainerId &&
      notifyTrainer(
        { trainerId: enrollment.trainerId },
        {
          subject: "You have a new client",
          lines: [`${enrollment.customerName} started the ${enrollment.packageName} package with you.`],
          title: "New client",
          body: `${enrollment.customerName} · ${enrollment.packageName}`,
          href: "/trainer/clients",
        }
      ),
  ]);
}

export async function notifyRefundReview(enrollment) {
  await sendAll([
    sendEmail({
      to: adminEmails(),
      subject: `Refund decision needed: ${enrollment.customerName}`,
      lines: [
        `${enrollment.customerName} (${enrollment.packageName}) is waiting for a refund decision.`,
        `Reason: ${enrollment.refund?.reason || "-"}`,
        "Open Admin > Refunds to refund the customer or give another trainer attempt.",
      ],
    }),

    bell({
      role: "admin",
      type: "refund-review",
      title: `Refund decision needed: ${enrollment.customerName}`,
      body: enrollment.refund?.reason || enrollment.packageName,
      href: "/admin/refunds",
    }),
  ]);
}

export async function notifyRefundProcessed(enrollment) {
  await sendAll([
    enrollment.customerEmail &&
      sendEmail({
        to: enrollment.customerEmail,
        subject: "Your refund has been sent",
        lines: [
          `Hi ${enrollment.customerName},`,
          "",
          `We have sent a refund of ${rupees(enrollment.refund?.amount)} for ${enrollment.packageName}.`,
          "It usually reaches your original payment method within 5 to 7 working days.",
        ],
      }),

    // Sales started the refund request, so sales follows up with the customer.
    sendEmail({
      to: salesEmails(),
      subject: `Refund sent: ${enrollment.customerName}`,
      lines: [
        `A refund of ${rupees(enrollment.refund?.amount)} was sent to ${enrollment.customerName} (${enrollment.packageName}).`,
        "Please let the customer know if needed.",
      ],
    }),

    bell({
      role: "sales",
      type: "refund-sent",
      title: `Refund sent: ${enrollment.customerName}`,
      body: rupees(enrollment.refund?.amount),
      href: leadLink(enrollment.leadId),
    }),
  ]);
}

/* ------------------------------ helpers ------------------------------ */

// Tells one trainer: a bell alert always, an email unless they switched booking emails off
// in their settings.
async function notifyTrainer(booking, { subject, lines, title, body, href }) {
  try {
    await bell({ userId: booking.trainerId, type: "trainer", title, body, href });

    const { getUserById } = await import("@/lib/models/user");
    const trainer = await getUserById(booking.trainerId);

    if (!trainer?.email) return;
    // The trainer's switches are saved under user.settings (see /api/user/settings).
    if (trainer.settings?.emailNotifications === false || trainer.settings?.bookingNotifications === false) return;

    await sendEmail({ to: trainer.email, subject, lines: [`Hi ${trainer.name || "there"},`, "", ...lines] });
  } catch (error) {
    console.error("Trainer notification failed:", error?.message || error);
  }
}
