"use client";

import { useState, type FormEvent } from "react";
import { api } from "../lib/api";

type AdminEvent = {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: string | number;
  seats_available: number;
};

type Props = {
  token: string;
  events: AdminEvent[];
  onRefresh: () => Promise<void>;
};

const inputClass =
  "mt-1 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900";
const primaryClass =
  "rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white hover:bg-indigo-800 disabled:opacity-50";
const secondaryClass =
  "rounded-lg border border-slate-300 bg-white px-3 py-2 disabled:opacity-50";

const eventTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

function toIstInput(value: string): string {
  const date = new Date(value);
  date.setTime(date.getTime() + (5 * 60 + 30) * 60 * 1000);
  return date.toISOString().slice(0, 16);
}

export default function AdminEvents({ token, events, onRefresh }: Props) {
  const [editing, setEditing] = useState<AdminEvent | null>(null);
  const [formVersion, setFormVersion] = useState(0);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  async function run(task: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");

    try {
      await task();
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "Request failed.");
    } finally {
      setBusy(false);
    }
  }

  function resetForm() {
    setEditing(null);
    setFormVersion((version) => version + 1);
  }

  async function refreshAfterSave(message: string) {
    setNotice(message);

    try {
      await onRefresh();
    } catch {
      setError("The change was saved, but the event list could not refresh. Reopen Manage events.");
    }
  }

  function saveEvent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const localTime = String(data.get("date_time") ?? "");
    const startsAt = new Date(`${localTime}+05:30`);

    if (!Number.isFinite(startsAt.getTime())) {
      setNotice("");
      setError("Enter a valid event date and time.");
      return;
    }

    const details = {
      event_code: String(data.get("event_code") ?? "").trim(),
      name: String(data.get("name") ?? "").trim(),
      venue: String(data.get("venue") ?? "").trim(),
      category: String(data.get("category") ?? "").trim(),
      date_time: startsAt.toISOString(),
      ticket_price: Number(data.get("ticket_price")),
    };

    void run(async () => {
      if (editing) {
        await api(`/events/${editing.id}`, {
          method: "PUT",
          token,
          body: details,
        });
        resetForm();
        await refreshAfterSave("Event updated.");
      } else {
        await api("/events", {
          method: "POST",
          token,
          body: { ...details, seats_available: Number(data.get("seats_available")) },
        });
        resetForm();
        await refreshAfterSave("Event created.");
      }
    });
  }

  function addSeats(event: FormEvent<HTMLFormElement>, eventId: number) {
    event.preventDefault();
    const form = event.currentTarget;
    const seats = Number(new FormData(form).get("seats"));

    void run(async () => {
      await api(`/events/${eventId}/add-seats`, {
        method: "POST",
        token,
        body: { seats },
      });

      form.reset();
      await refreshAfterSave("Seats added.");
    });
  }

  function removeEvent(event: AdminEvent) {
    if (!window.confirm(`Remove "${event.name}" from the event listings?`)) return;

    void run(async () => {
      await api(`/events/${event.id}`, {
        method: "DELETE",
        token,
      });

      if (editing?.id === event.id) resetForm();
      await refreshAfterSave("Event removed from the listings.");
    });
  }

  return (
    <section className="space-y-5">
      <h1 className="text-3xl font-bold">Manage events</h1>

      {notice && <p role="status" className="rounded-lg bg-green-100 p-3">{notice}</p>}
      {error && <p role="alert" className="rounded-lg bg-red-100 p-3">{error}</p>}

      <div className="rounded-2xl border bg-white p-5">
        <h2 className="mb-4 text-xl font-bold">
          {editing ? `Edit ${editing.name}` : "Add event"}
        </h2>

        <form key={formVersion} onSubmit={saveEvent}>
          <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
            <label>
              Event code
              <input
                name="event_code"
                defaultValue={editing?.event_code}
                maxLength={150}
                required
                className={inputClass}
              />
            </label>

            <label>
              Event name
              <input
                name="name"
                defaultValue={editing?.name}
                maxLength={150}
                required
                className={inputClass}
              />
            </label>

            <label>
              Venue
              <input
                name="venue"
                defaultValue={editing?.venue}
                maxLength={150}
                required
                className={inputClass}
              />
            </label>

            <label>
              Category
              <input
                name="category"
                defaultValue={editing?.category}
                maxLength={150}
                required
                className={inputClass}
              />
            </label>

            <label>
              Date and time (IST)
              <input
                name="date_time"
                type="datetime-local"
                defaultValue={editing ? toIstInput(editing.date_time) : undefined}
                required
                className={inputClass}
              />
            </label>

            <label>
              Ticket price (₹)
              <input
                name="ticket_price"
                type="number"
                min={0}
                max={99999999.99}
                step="0.01"
                defaultValue={editing?.ticket_price}
                required
                className={inputClass}
              />
            </label>

            {!editing && (
              <label>
                Initial available seats
                <input
                  name="seats_available"
                  type="number"
                  min={0}
                  max={4294967295}
                  step={1}
                  required
                  className={inputClass}
                />
              </label>
            )}

            <div className="flex flex-wrap gap-2 sm:col-span-2">
              <button type="submit" disabled={busy} className={primaryClass}>
                {busy ? "Please wait…" : editing ? "Save changes" : "Create event"}
              </button>
              {editing && (
                <button type="button" onClick={resetForm} className={secondaryClass}>
                  Cancel edit
                </button>
              )}
            </div>
          </fieldset>
        </form>
      </div>

      <h2 className="text-xl font-bold">Upcoming events</h2>
      {events.length === 0 && <p>No upcoming events to manage.</p>}

      <div className="grid gap-4 md:grid-cols-2">
        {events.map((event) => (
          <article key={event.id} className="space-y-3 rounded-2xl border bg-white p-5">
            <div>
              <p className="text-sm font-semibold text-indigo-800">{event.event_code}</p>
              <h3 className="text-lg font-bold">{event.name}</h3>
              <p>{event.venue} · {event.category}</p>
              <p>{eventTime.format(new Date(event.date_time))} IST</p>
              <p>
                {currency.format(Number(event.ticket_price))} ·{" "}
                {event.seats_available} seats available
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={busy}
                className={secondaryClass}
                onClick={() => {
                  setEditing(event);
                  setFormVersion((version) => version + 1);
                  setNotice("");
                  setError("");
                }}
              >
                Edit
              </button>
              <button
                type="button"
                disabled={busy}
                className="rounded-lg border border-red-700 px-3 py-2 text-red-800 disabled:opacity-50"
                onClick={() => removeEvent(event)}
              >
                Remove
              </button>
            </div>

            <form onSubmit={(formEvent) => addSeats(formEvent, event.id)} className="flex items-end gap-2">
              <label className="w-36">
                Seats to add
                <input
                  name="seats"
                  type="number"
                  min={1}
                  max={4294967295}
                  step={1}
                  required
                  className={inputClass}
                />
              </label>
              <button disabled={busy} className={primaryClass}>Add seats</button>
            </form>
          </article>
        ))}
      </div>
    </section>
  );
}