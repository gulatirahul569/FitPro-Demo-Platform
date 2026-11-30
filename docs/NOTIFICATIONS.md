# Notifications: who gets what

Two kinds: the **bell** (inside the sales, trainer and admin dashboards) and **email**.

- The bell sits in the top bar. It checks for new alerts once a minute while the tab is visible. Click an alert to open the related page; "Mark all read" clears the count.
- Sales and admin alerts are a **team inbox**: every sales person sees them, and "read" is tracked per person. Trainer alerts are private to that trainer.
- Each alert has a small **x** to delete it, and the bell has a **Clear all** button. Deleting a trainer's own alert removes it. Deleting a **team** alert (sales or admin) only hides it for the person who deleted it, so the rest of the team still sees it.
- Alerts are deleted automatically after 60 days.
- Email needs the Resend settings in `.env.example`. Without them nothing is emailed (the bell still works).
- A failed email or alert never breaks a payment or booking.

| Event | Customer (email) | Sales | Trainer | Admin |
|---|---|---|---|---|
| Payment confirmed | Receipt | Bell + email | | |
| Booking created (trainer assigned) | **"Your trainer has been assigned"** | | Bell + email | |
| Trainer accepts (or new time approved) | **"Your session is confirmed"** | Bell | | |
| Trainer declines | | Bell + email | | |
| Trainer proposes a new time | | Bell + email | | |
| Booking cancelled | "Cancelled, we will contact you" | | Bell + email | |
| Demo completed | | Bell (follow up) | | |
| Intro session completed | | Bell + email ("feedback needed") | | |
| Customer no-show | | Bell | | |
| Package becomes active | "Your package is active" | | Bell + email ("new client") | |
| Package sent to Refund Review | | | | Bell + email |
| Refund sent | "Your refund has been sent" | | | Bell |

Package sessions (regular sessions of an active package) do not alert sales when completed, to avoid noise.

Trainers can switch off booking **emails** in their settings. The bell stays on.

## Not built yet
- Reminders before a session (needs a scheduled job, for example Vercel Cron).
- Follow-up-due alerts for sales.
- WhatsApp or SMS messages to customers (sales has a prefilled WhatsApp link on the lead page).
- Browser push notifications (alerts when the dashboard is closed).
