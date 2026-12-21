import { getUserByEmail } from "@/lib/models/user";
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
//   NOTIFY_FROM_EMAIL    sender, e.g.  KP WELLORA <no-reply@yourdomain.com>  (domain verified in Resend)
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
            subject: `We are arranging your trainer`,
            lines: [
              `Hi ${booking.customerName},`,
              "",
              `We have received your ${what} request for ${slot} (India time).`,
              "We will email you your trainer's name as soon as a trainer accepts.",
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

      // In-app alert for the customer, if they have an account with this email
      if (booking.customerEmail) {
        const customer = await getUserByEmail(booking.customerEmail);
        if (customer) {
          jobs.push(
            bell({
              userId: String(customer._id || customer.id),
              type: "booking-confirmed",
              title: `${booking.trainerName} accepted your booking`,
              body: `Your ${what} is confirmed for ${slot}.`,
              href: "/",
            })
          );
        }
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

    bell({
      role: "admin",
      type: "refund-sent",
      title: `Refund sent: ${enrollment.customerName}`,
      body: rupees(enrollment.refund?.amount),
      href: "/admin/refunds",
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

/* --------------------- customer onboarding events --------------------- */

export async function notifyOnboardingLink({ lead, onboardingUrl }) {
  if (!lead?.email || !onboardingUrl) return;
  await sendAll([
    sendEmail({
      to: lead.email,
      subject: `Complete your ${BRAND.name} onboarding`,
      lines: [
        `Hi ${lead.name || "there"},`,
        "",
        `Please complete your onboarding form before we schedule your sessions for ${lead.packageName || "your package"}:`,
        onboardingUrl,
        "",
        "This link is valid for 7 days. You will be asked to confirm your phone number before filling out the form.",
      ],
    }),
  ]);
}

export async function notifyOnboardingCompleted({ lead, isPossibleMatch = false }) {
  const href = leadLink(lead.leadId);
  const jobs = [];

  if (lead.email) {
    jobs.push(
      sendEmail({
        to: lead.email,
        subject: `Onboarding received — ${BRAND.name}`,
        lines: [
          `Hi ${lead.name || "there"},`,
          "",
          "Thank you! We have received your onboarding details.",
          "Our team will follow up shortly to arrange your training sessions.",
        ],
      })
    );
  }

  if (isPossibleMatch) {
    jobs.push(
      bell({
        role: "sales",
        type: "onboarding-possible-match",
        title: `Possible match: ${lead.name}`,
        body: `Onboarding submitted (${lead.leadId}). Awaiting admin match review.`,
        href,
      }),
      bell({
        role: "admin",
        type: "possible-match",
        title: `Possible customer match: ${lead.name}`,
        body: `Lead ${lead.leadId} needs match confirmation or unlinking.`,
        href: "/admin/customers",
      }),
      sendEmail({
        to: adminEmails(),
        subject: `Possible customer match needs review: ${lead.name}`,
        lines: [
          `Customer onboarding was submitted for ${lead.name} (${lead.leadId}).`,
          "A potential match was detected where phone or name differs.",
          "Please review in Admin > Customers > Possible Matches.",
        ],
      })
    );
  } else {
    jobs.push(
      bell({
        role: "sales",
        type: "onboarding-complete",
        title: `Onboarding complete: ${lead.name}`,
        body: `${lead.packageName || "Lead"} (${lead.leadId}) is ready to start.`,
        href,
      }),
      sendEmail({
        to: salesEmails(),
        subject: `Onboarding complete: ${lead.name}`,
        lines: [
          `${lead.name} completed onboarding for ${lead.leadId}.`,
          "You can now start their trial or package from the lead page.",
        ],
      })
    );
  }

  await sendAll(jobs);
}

/* --------------------- trainer recruitment events --------------------- */

export async function notifyTrainerApplicationVerify({ application, verifyUrl }) {
  if (!application?.email || !verifyUrl) return;
  await sendAll([
    sendEmail({
      to: application.email,
      subject: `Verify your email — ${BRAND.name} Trainer Application`,
      lines: [
        `Hi ${application.name || "there"},`,
        "",
        "Thank you for applying to become a KP WELLORA trainer.",
        "Please click the link below to verify your email address so our team can review your application:",
        verifyUrl,
        "",
        "This verification link expires in 48 hours.",
      ],
    }),
  ]);
}

export async function notifyTrainerEmailVerified({ application }) {
  if (!application?.email) return;
  await sendAll([
    sendEmail({
      to: application.email,
      subject: `Application received — ${BRAND.name}`,
      lines: [
        `Hi ${application.name || "there"},`,
        "",
        "Your email has been verified and your trainer application is now with our recruitment team.",
        "We will update you by email after reviewing your profile.",
      ],
    }),
  ]);
}

export async function notifyNewTrainerApplication({ application }) {
  const id = application.applicationId || application._id;
  await sendAll([
    bell({
      role: "admin",
      type: "new-trainer-application",
      title: `New trainer application: ${application.name}`,
      body: `${application.specialization} · ${application.city || ""}`,
      href: `/admin/applications/${id}`,
    }),
    sendEmail({
      to: adminEmails(),
      subject: `New trainer application: ${application.name}`,
      lines: [
        `${application.name} verified their email and applied to become a trainer.`,
        `City: ${application.city || "-"}`,
        `Specialization: ${application.specialization || "-"}`,
        `Experience: ${application.experience ?? "-"} years`,
        "Open Admin > Applications to review.",
      ],
    }),
  ]);
}

export async function notifyApplicantShortlisted({ application }) {
  if (!application?.email) return;
  await sendAll([
    sendEmail({
      to: application.email,
      subject: `You have been shortlisted — ${BRAND.name}`,
      lines: [
        `Hi ${application.name || "there"},`,
        "",
        "Good news! Your KP WELLORA trainer application has been shortlisted.",
        "Our team will contact you shortly with interview details.",
      ],
    }),
  ]);
}

export async function notifyApplicantInterviewScheduled({ application }) {
  if (!application?.email) return;
  const iv = application.interview || {};
  await sendAll([
    sendEmail({
      to: application.email,
      subject: `Interview scheduled — ${BRAND.name}`,
      lines: [
        `Hi ${application.name || "there"},`,
        "",
        "Your KP WELLORA trainer interview has been scheduled:",
        `When: ${iv.at || "TBD"}`,
        `Mode: ${iv.mode || "call"}`,
        `Interviewer: ${iv.interviewer || "KP WELLORA Team"}`,
      ],
    }),
  ]);
}

export async function notifyApplicantRejected({ application, reason }) {
  if (!application?.email) return;
  await sendAll([
    sendEmail({
      to: application.email,
      subject: `Update on your ${BRAND.name} trainer application`,
      lines: [
        `Hi ${application.name || "there"},`,
        "",
        "Thank you for taking the time to apply to KP WELLORA.",
        "After reviewing your application, we are unable to move forward at this time.",
        reason ? `Feedback: ${reason}` : "",
        "",
        "You are welcome to apply again after 30 days.",
      ],
    }),
  ]);
}

export async function notifyTrainerInvited({ application, userId, inviteUrl, upgradedExisting = false }) {
  const jobs = [];
  if (application?.email) {
    jobs.push(
      sendEmail({
        to: application.email,
        subject: `Welcome to ${BRAND.name} — Set up your trainer account`,
        lines: [
          `Hi ${application.name || "there"},`,
          "",
          "Congratulations! You passed the KP WELLORA trainer interview.",
          upgradedExisting
            ? "Your existing KP WELLORA account has been upgraded to Trainer. You can set or update your password with the link below (valid 72 hours):"
            : "Please set your password using this one-time link (valid 72 hours) to begin identity onboarding:",
          inviteUrl,
        ],
      })
    );
  }
  if (userId) {
    jobs.push(
      bell({
        userId,
        type: "trainer-invited",
        title: "Welcome! Complete your onboarding",
        body: "Complete your profile, Aadhaar offline e-KYC, and selfie verification.",
        href: "/trainer/onboarding",
      })
    );
  }
  await sendAll(jobs);
}

/* --------------------- Phase 4: Trainer onboarding & compliance --------------------- */

export async function notifyTrainerOnboardingSubmitted({ profile }) {
  await sendAll([
    sendEmail({
      to: adminEmails(),
      subject: `Trainer onboarding ready for verification: ${profile.name || profile.userId}`,
      lines: [
        `${profile.name || "A trainer"} has submitted their profile, Aadhaar offline file, selfie, and consent for verification.`,
        "Please review their documents and approve or flag any mismatch.",
      ],
    }),
    bell({
      role: "admin",
      type: "trainer-onboarding-submitted",
      title: `Verify trainer: ${profile.name || "Trainer"}`,
      body: "Onboarding documents and Aadhaar e-KYC submitted for review.",
      href: `/admin/trainers/${profile.userId}`,
    }),
  ]);
}

export async function notifyTrainerIdentityReviewed({ profile, approved, reason = "" }) {
  const jobs = [];
  if (profile?.email) {
    jobs.push(
      sendEmail({
        to: profile.email,
        subject: approved
          ? `Identity verified — upload police clearance within 30 days`
          : `Action needed on your ${BRAND.name} trainer verification`,
        lines: approved
          ? [
              `Hi ${profile.name || "Trainer"},`,
              "",
              "Your identity and selfie verification have been approved! Your 6-month selfie verification is now active.",
              "Next step: please upload your Police Clearance Certificate within 30 days to remain eligible.",
            ]
          : [
              `Hi ${profile.name || "Trainer"},`,
              "",
              "Your identity verification could not be approved.",
              reason ? `Reason: ${reason}` : "",
              "Please review and resubmit your onboarding documents.",
            ],
      })
    );
  }
  if (profile?.userId) {
    jobs.push(
      bell({
        userId: profile.userId,
        type: approved ? "trainer-identity-approved" : "trainer-identity-rejected",
        title: approved ? "Identity verified! Upload police clearance within 30 days" : "Verification action needed",
        body: approved
          ? "You can now upload your police clearance and request directory listing once complete."
          : reason || "Please recheck your verification documents.",
        href: "/trainer/onboarding",
      })
    );
  }
  await sendAll(jobs);
}

export async function notifyTrainerPoliceUploaded({ profile }) {
  await sendAll([
    sendEmail({
      to: adminEmails(),
      subject: `Police clearance uploaded: ${profile.name || profile.userId}`,
      lines: [
        `${profile.name || "A trainer"} uploaded a police clearance document.`,
        "Please review and approve it in the Admin Trainers dashboard.",
      ],
    }),
    bell({
      role: "admin",
      type: "trainer-police-uploaded",
      title: `Police doc uploaded: ${profile.name || "Trainer"}`,
      body: "Pending verification review.",
      href: `/admin/trainers/${profile.userId}`,
    }),
  ]);
}

export async function notifyTrainerPoliceReviewed({ profile, approved, reason = "" }) {
  const jobs = [];
  if (profile?.email) {
    jobs.push(
      sendEmail({
        to: profile.email,
        subject: approved
          ? `Police clearance approved — ${BRAND.name}`
          : `Police clearance rejected — ${BRAND.name}`,
        lines: approved
          ? [
              `Hi ${profile.name || "Trainer"},`,
              "",
              "Your police clearance verification has been approved (valid for 6 months).",
            ]
          : [
              `Hi ${profile.name || "Trainer"},`,
              "",
              "Your police clearance upload was not approved.",
              reason ? `Reason: ${reason}` : "",
              "Please upload a clear, valid certificate.",
            ],
      })
    );
  }
  if (profile?.userId) {
    jobs.push(
      bell({
        userId: profile.userId,
        type: approved ? "trainer-police-approved" : "trainer-police-rejected",
        title: approved ? "Police clearance approved" : "Police clearance rejected",
        body: approved ? "Valid for 6 months." : reason || "Please upload a valid document.",
        href: "/trainer/onboarding",
      })
    );
  }
  await sendAll(jobs);
}

export async function notifyTrainerComplianceReminder({ profile, alert }) {
  const jobs = [];
  const docLabel = alert.docType === "selfie" ? "Selfie verification" : "Police clearance";
  let title = "Compliance reminder";
  let subject = `Compliance reminder — ${BRAND.name}`;
  let body = "";

  if (alert.kind === "police_countdown") {
    title = `Police clearance due in ${alert.daysLeft} day${alert.daysLeft === 1 ? "" : "s"}`;
    subject = `${title} — ${BRAND.name}`;
    body = `You have ${alert.daysLeft} day(s) remaining in your 30-day window to submit approved police clearance.`;
  } else if (alert.kind === "expiry_reminder") {
    title = `${docLabel} expires in ${alert.daysLeft} day${alert.daysLeft === 1 ? "" : "s"}`;
    subject = `${title} — ${BRAND.name}`;
    body = `Please upload a fresh ${docLabel.toLowerCase()} before expiry to avoid automatic delisting.`;
  } else if (alert.kind === "document_expired") {
    title = `${docLabel} expired — profile delisted`;
    subject = `${title} — ${BRAND.name}`;
    body = `Your ${docLabel.toLowerCase()} has expired, so your profile was automatically delisted until renewed.`;
  }

  if (profile?.email && body) {
    jobs.push(
      sendEmail({
        to: profile.email,
        subject,
        lines: [`Hi ${profile.name || "Trainer"},`, "", body],
      })
    );
  }
  if (profile?.userId && body) {
    jobs.push(
      bell({
        userId: profile.userId,
        type: `compliance-${alert.kind}`,
        title,
        body,
        href: "/trainer/onboarding",
      })
    );
  }
  await sendAll(jobs);
}

export async function notifyTrainerStrikeChanged({ profile, action, strike, note = "" }) {
  const jobs = [];
  const isAdded = action === "added";
  const subject = isAdded
    ? `Compliance strike recorded — ${BRAND.name}`
    : `Compliance strike removed — ${BRAND.name}`;
  const title = isAdded ? `Compliance strike: ${strike.type}` : `Compliance strike removed`;
  const body = isAdded
    ? strike.reason
    : note || "An administrator removed a compliance strike from your profile.";

  if (profile?.email) {
    jobs.push(
      sendEmail({
        to: profile.email,
        subject,
        lines: [`Hi ${profile.name || "Trainer"},`, "", title, body],
      })
    );
  }
  if (profile?.userId) {
    jobs.push(
      bell({
        userId: profile.userId,
        type: isAdded ? "trainer-strike-added" : "trainer-strike-removed",
        title,
        body,
        href: "/trainer/dashboard",
      })
    );
  }
  await sendAll(jobs);
}

export async function notifyTrainerDelistedWithActiveWork({
  profile,
  reason = "Compliance status changed",
  upcomingCount = 0,
  activePackagesCount = 0,
}) {
  if (upcomingCount === 0 && activePackagesCount === 0) return;

  const summary = `${profile.name || profile.userId} was delisted/suspended (${reason}) with ${upcomingCount} upcoming session(s) and ${activePackagesCount} active package(s).`;

  await sendAll([
    sendEmail({
      to: [...new Set([...salesEmails(), ...adminEmails()])],
      subject: `Urgent: Trainer delisted with active sessions — ${profile.name || profile.userId}`,
      lines: [summary, "Please reassign affected clients or sessions immediately."],
    }),
    bell({
      role: "sales",
      type: "trainer-delisted-active",
      title: `Trainer delisted: ${profile.name || "Trainer"}`,
      body: summary,
      href: "/sales/leads",
    }),
    bell({
      role: "admin",
      type: "trainer-delisted-active",
      title: `Trainer delisted: ${profile.name || "Trainer"}`,
      body: summary,
      href: `/admin/trainers/${profile.userId}`,
    }),
  ]);
}

export async function notifyListingDecision({ profile, approved, adminNote = "" }) {
  const jobs = [];
  if (profile?.email) {
    jobs.push(
      sendEmail({
        to: profile.email,
        subject: approved
          ? `Your ${BRAND.name} trainer profile is now live`
          : `Listing request update — ${BRAND.name}`,
        lines: approved
          ? [`Hi ${profile.name || "Trainer"},`, "", "Your public profile has been approved and is now listed!"]
          : [
              `Hi ${profile.name || "Trainer"},`,
              "",
              "Your listing request was not approved at this time.",
              adminNote ? `Note: ${adminNote}` : "",
            ],
      })
    );
  }
  if (profile?.userId) {
    jobs.push(
      bell({
        userId: profile.userId,
        type: approved ? "listing-approved" : "listing-rejected",
        title: approved ? "Profile listed!" : "Listing request declined",
        body: approved ? "Your profile is live in the directory." : adminNote || "Please review admin feedback.",
        href: "/trainer/profile",
      })
    );
  }
  await sendAll(jobs);
}
