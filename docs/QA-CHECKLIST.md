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

## Preferred times (sales booking and trainer reschedule)
- [ ] On a demo lead, **Create booking** has no date or time boxes: only a dropdown with the 3 times the customer chose ("1st choice: ...").
- [ ] A customer time that is already in the past is not in the dropdown.
- [ ] Sending a different time to the API directly (for example with a tool like Postman) is refused: "Please choose one of the times the customer asked for."
- [ ] Main package, trial: **Schedule intro session** also uses the dropdown.
- [ ] When none of the customer's times is left, the dropdown is replaced by "None of the customer's times is left" with a small form. Adding a time puts it in the dropdown and writes a note on the lead.
- [ ] Trainer **Reschedule** on a demo or intro session: a dropdown with only the customer's **other** times (the booked time is not shown, and neither is a time the trainer is already busy with).
- [ ] If no other time is left, the trainer sees a message to decline (or to contact Sales if already confirmed).
- [ ] Package sessions (later sessions) still use a free date and time.
- [ ] After the trainer proposes a time, sales approves it and the booking moves to that time.
