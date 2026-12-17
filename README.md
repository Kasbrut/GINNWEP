# Grandma Pina's Medicines

## Context

Grandma Pina is 84. She has a 32-year-old boyfriend she met on a cruise and quite a few medicines: medical cannabis in the morning, Xanax in the afternoon, Lexotan in the evening, Valium and ecstasy when needed. Her three grandchildren, Anna, Luca and Paolo, take turns looking after them. Some medicines have to be given at fixed times, others every so many hours, others only as needed, and others for a set number of days. Today the grandchildren coordinate on WhatsApp ("did you give her the 2 pm Xanax?"), and sometimes a dose gets skipped or given twice. And the tablets always run out sooner than expected.

What's needed is a shared app: the medicine plan, who gave what and when, and how many tablets are left. It is not a medical tool: its purpose is to avoid forgetting a dose and to avoid giving one twice.

## User

One of the grandchildren, on duty with Grandma. They use their phone, often in a hurry.

## What it must allow the user to do

- Enter medicines with dose, frequency, duration and tablets at home. Frequency can be at fixed times, every so many hours from a first dose, or as needed. Duration can be ongoing or for a certain number of days.
- See what has to be given today and the next doses, what has already been given and what is overdue.
- Mark a dose as given or skipped, with who gave it and at what time.
- Keep count of the remaining tablets and know when to buy more.
- View the history, for example to show it to the doctor, who is starting to ask questions.

## Constraints

- No backend: the grandchildren are simulated on the same device, by choosing who is using the app.
- "As needed" medicines have a maximum number of doses per day.

## Starting data

The app opens with this data already loaded. A "Restore sample data" button, always within reach, deletes every change and reloads it. Everything else is up to you to invent.

- **Now:** Thursday, 17 December 2026, 3:00 pm. This is the date that counts, not the computer's clock.
- **Grandma:** Pina. **The grandchildren:** Anna, Luca, Paolo. The boyfriend, Kevin, is not in the app: nobody trusts him.
- **The medicines** are the ones listed in the context. The starting plan is up to you: doses, times, frequencies, stock and what has already been given today.
