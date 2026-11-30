# QA checklist: demo and package pipeline

Use a **test database** and Razorpay **test mode**. Tick each line.

## Demo package
- [ ] Submit `/book-demo` with a demo package and pay. Lead appears for sales **only after** payment.
- [ ] Failed or abandoned payment: lead stays hidden from sales.
- [ ] Sales creates a booking: payment shows **Paid**, lead moves to **Demo Pending**.
- [ ] Creating a second booking for the same lead is blocked while the first is active.
- [ ] A past date or time is rejected. An unlisted trainer is rejected.
- [ ] Trainer accepts: booking **Confirmed**, lead **Demo Confirmed**, customer gets the email.
- [ ] Two bookings for the same trainer, date and time: the second is blocked.
- [ ] Trainer declines: lead **Availability Check**; sales can book another trainer.
- [ ] Trainer proposes a new time, sales approves: booking **Confirmed** at the new time.
- [ ] Trainer marks **Completed** (only after the session time): lead **Demo Completed**.
- [ ] Cancel from sales: lead **Availability Check**, slot is free again.

## Main package: new customer (trial)
- [ ] Sales chooses **New customer**: package **Trial**, no sessions yet.
- [ ] Schedule intro with trainer A: lead **Intro Scheduled**, trainer sees "Intro session".
- [ ] Trainer A declines: does **not** use up an attempt; trainer A can be tried again later.
- [ ] Intro completed, customer **not happy**: lead **Trainer Change**, trainer A is hidden from the list.
- [ ] Trainer B then trainer C rejected: package **Refund Review**, lead **Refund Review**, admin gets an email.
- [ ] A customer who is happy with any trainer: package **Active**, lead **Package Active**.

## Main package: returning customer
- [ ] **Returning customer** starts the package **Active** directly, no trial.
- [ ] Sessions can be scheduled; the trainer is fixed for the package.
- [ ] Cannot schedule more sessions than remain.
- [ ] Each completed session counts once. The last one closes the package and the lead.

## Refunds (admin)
- [ ] Refund Review list shows the reason and each rejected trainer.
- [ ] Amount above what was paid is refused.
- [ ] Refund works in Razorpay test mode: package and lead **Refunded**, customer email sent.
- [ ] Double-click on the refund button sends **one** refund.
- [ ] A gateway failure leaves the package in Refund Review with the error, and retry works.
- [ ] "Give another trainer attempt" reopens the trial with one more attempt.

## Access and general
- [ ] Old booking links (My Bookings, Bookings) are hidden; `/api/bookings` returns 404.
- [ ] Trainer profile shows **Book a Demo Session** linking to `/book-demo`.
- [ ] Sales, trainer and admin pages reject the wrong roles.
- [ ] Old leads (created before this release) still open without errors.

## Notifications (bell and email)
- [ ] The bell shows in the top bar of the sales, trainer and admin pages (desktop and mobile).
- [ ] New paid lead: sales sees a bell alert with a red count; clicking it opens the lead and clears it.
- [ ] Two sales accounts: each sees the alert, and reading it on one does not clear it for the other.
- [ ] Sales assigns a trainer: the **trainer** gets a bell alert and an email; the **customer** gets "Your trainer has been assigned".
- [ ] Trainer accepts: the customer gets "Your session is confirmed" and sales gets a bell alert.
- [ ] Trainer declines or proposes a new time: sales gets a bell alert and an email.
- [ ] Cancel a booking: the trainer and the customer are told.
- [ ] A trainer with booking emails switched off still gets the bell alert.
- [ ] Intro session completed: sales gets "Feedback needed". Package active: customer gets an email and the trainer gets "New client".
- [ ] Refund needs a decision: admin gets a bell alert and an email. After a refund the customer gets an email.
- [ ] With the email settings removed, everything still works and the terminal shows "[email not sent".
- [ ] The **x** on an alert deletes it (on desktop it appears when you hover). **Clear all** asks first, then empties the bell.
- [ ] Two sales accounts: deleting an alert on one does not remove it for the other.
