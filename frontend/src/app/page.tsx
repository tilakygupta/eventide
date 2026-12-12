"use client";

import { useState, type FormEvent } from "react";
import { api } from "../lib/api";
import AdminEvents from "../components/AdminEvents";


type User = {
  id: number;
  name: string;
  email: string;
  role: "user" | "admin";
};

type Session = { token: string; user: User };

type EventItem = {
  id: number;
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: string;
  ticket_price: string | number;
  seats_available: number;
};

type Booking = {
  id: number;
  event_name: string;
  venue: string;
  date_time: string;
  tickets: number;
  total_price: string | number;
  status: "confirmed" | "cancelled";
};

const currency = new Intl.NumberFormat("en-IN", {
  style: "currency",
  currency: "INR",
});

const dateTime = new Intl.DateTimeFormat("en-IN", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Kolkata",
});

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-slate-900";
const buttonClass =
  "rounded-lg bg-indigo-700 px-4 py-2 font-semibold text-white hover:bg-indigo-800 disabled:opacity-50";

export default function HomePage() {
  const [session, setSession] = useState<Session | null>(null);
  const [mode, setMode] = useState<"login" | "register">("login");
  const [tab, setTab] = useState<"events" | "bookings" | "admin">("events");
  const [events, setEvents] = useState<EventItem[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [quantities, setQuantities] = useState<Record<number, string>>({});
  const [searchQuery, setSearchQuery] = useState("");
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
      setError(failure instanceof Error ? failure.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function loadEvents(token: string, query = "") {
    const path = query ? `/events/search?${query}` : "/events";
    setEvents(await api<EventItem[]>(path, { token }));
  }

  async function loadBookings(token: string) {
    setBookings(await api<Booking[]>("/bookings/me", { token }));
  }

  function submitAuth(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get("email") ?? "");
    const password = String(fields.get("password") ?? "");

    void run(async () => {
      if (mode === "register") {
        await api("/auth/register", {
          method: "POST",
          body: { name: fields.get("name"), email, password },
        });
        setMode("login");
        setNotice("Account created. Sign in with your email and password.");
        return;
      }

      const signedIn = await api<Session>("/auth/login", {
        method: "POST",
        body: { email, password },
      });

      setSession(signedIn);
      setTab("events");
      await loadEvents(signedIn.token);
    });
  }

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!session) return;

    const fields = new FormData(event.currentTarget);
    const params = new URLSearchParams();

    for (const [key, value] of fields.entries()) {
      const text = String(value).trim();
      if (text) params.set(key, text);
    }

    const query = params.toString();
    void run(async () => {
      await loadEvents(session.token, query);
      setSearchQuery(query);
    });
  }

  function bookTickets(eventId: number) {
    if (!session) return;
    const tickets = Number(quantities[eventId] ?? "1");

    void run(async () => {
      await api<{ id: number }>(`/events/${eventId}/book`, {
        method: "POST",
        token: session.token,
        body: { tickets },
      });

      setNotice(`Booked ${tickets} ticket(s). View them under My bookings.`);
      await loadEvents(session.token, searchQuery);
    });
  }

  function cancelBooking(bookingId: number) {
    if (!session || !window.confirm("Cancel this booking?")) return;

    void run(async () => {
      await api(`/bookings/${bookingId}/cancel`, {
        method: "POST",
        token: session.token,
      });

      setNotice("Booking cancelled.");
      await loadBookings(session.token);
    });
  }

  function signOut() {
    setSession(null);
    setEvents([]);
    setBookings([]);
    setQuantities({});
    setSearchQuery("");
    setMode("login");
    setNotice("");
    setError("");
  }

  return (
    <main className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-4">
          <span className="text-xl font-bold text-indigo-800">Eventide</span>

          {session && (
            <div className="flex items-center gap-4">
              <span>Hi, {session.user.name}</span>
              <button
                type="button"
                disabled={busy}
                onClick={signOut}
                className="rounded-lg border px-3 py-2 disabled:opacity-50"
              >
                Sign out
              </button>
            </div>
          )}
        </div>
      </header>

      <div className="mx-auto max-w-6xl space-y-5 px-5 py-8">
        {notice && <p role="status" className="rounded-lg bg-green-100 p-3">{notice}</p>}
        {error && <p role="alert" className="rounded-lg bg-red-100 p-3">{error}</p>}
        {busy && <p role="status" className="text-slate-700">Working…</p>}

        {!session ? (
          <section className="mx-auto max-w-md rounded-2xl border bg-white p-6">
            <h1 className="mb-5 text-2xl font-bold">
              {mode === "login" ? "Sign in" : "Create an account"}
            </h1>

            <form key={mode} onSubmit={submitAuth} className="space-y-4">
              {mode === "register" && (
                <label className="block">
                  Name
                  <input name="name" autoComplete="name" required maxLength={100} className={inputClass} />
                </label>
              )}

              <label className="block">
                Email
                <input name="email" type="email" autoComplete="email" required className={inputClass} />
              </label>

              <label className="block">
                Password
                <input
                  name="password"
                  type="password"
                  autoComplete={mode === "login" ? "current-password" : "new-password"}
                  minLength={mode === "register" ? 8 : undefined}
                  required
                  className={inputClass}
                />
              </label>

              <button disabled={busy} className={buttonClass}>
                {mode === "login" ? "Sign in" : "Register"}
              </button>
            </form>

            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setMode(mode === "login" ? "register" : "login");
                setError("");
                setNotice("");
              }}
              className="mt-4 font-medium text-indigo-800 underline"
            >
              {mode === "login" ? "Create an account" : "Back to sign in"}
            </button>
          </section>
        ) : (
          <>
            <nav aria-label="Eventide sections" className="flex flex-wrap gap-3">
              <button
                type="button"
                aria-pressed={tab === "events"}
                disabled={busy}
                className="rounded-lg border bg-white px-4 py-2 aria-pressed:border-indigo-700 aria-pressed:text-indigo-800"
                onClick={() => {
                  setTab("events");
                  void run(() => loadEvents(session.token, searchQuery));
                }}
              >
                Events
              </button>
              <button
                type="button"
                aria-pressed={tab === "bookings"}
                disabled={busy}
                className="rounded-lg border bg-white px-4 py-2 aria-pressed:border-indigo-700 aria-pressed:text-indigo-800"
                onClick={() => {
                  setTab("bookings");
                  void run(() => loadBookings(session.token));
                }}
              >
                My bookings
              </button>

              {session.user.role === "admin" && (
                <button
                  type="button"
                  aria-pressed={tab === "admin"}
                  disabled={busy}
                  className="rounded-lg border bg-white px-4 py-2 aria-pressed:border-indigo-700 aria-pressed:text-indigo-800"
                  onClick={() => {
                    void run(async () => {
                      await loadEvents(session.token);
                      setTab("admin");
                    });
                  }}
                >
                  Manage events
                </button>
              )}
            </nav>

            {tab === "admin" && session.user.role === "admin" ? (
              <AdminEvents
                token={session.token}
                events={events}
                onRefresh={() => loadEvents(session.token)}
              />
            ) : tab === "events" ? (
              <section className="space-y-5">
                <div className="rounded-2xl bg-indigo-950 px-6 py-8 text-white">
                  <h1 className="text-3xl font-bold">Discover upcoming events</h1>
                  <p className="mt-2 text-indigo-100">
                    Search by event name, venue, category, date, or price.
                  </p>
                </div>

                <form
                  key={searchQuery}
                  onSubmit={submitSearch}
                  className="grid gap-3 rounded-2xl border bg-white p-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                  {[
                    ["name", "Event name", "text"],
                    ["venue", "Venue", "text"],
                    ["category", "Category", "text"],
                    ["from", "From date (UTC)", "date"],
                    ["to", "To date (UTC)", "date"],
                    ["minPrice", "Minimum price (₹)", "number"],
                    ["maxPrice", "Maximum price (₹)", "number"],
                  ].map(([name, label, type]) => (
                    <label key={name}>
                      {label}
                      <input
                        name={name}
                        type={type}
                        defaultValue={new URLSearchParams(searchQuery).get(name) ?? ""}
                        min={type === "number" ? 0 : undefined}
                        step={type === "number" ? "0.01" : undefined}
                        className={inputClass}
                      />
                    </label>
                  ))}
                  <div className="flex items-end gap-2">
                    <button disabled={busy} className={buttonClass}>Search</button>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={(event) => {
                        const form = event.currentTarget.form;
                        void run(async () => {
                          await loadEvents(session.token);
                          form?.reset();
                          setSearchQuery("");
                        });
                      }}
                      className="rounded-lg border bg-white px-3 py-2"
                    >
                      Reset
                    </button>
                  </div>
                </form>

                {!busy && events.length === 0 && <p>No upcoming events match this search.</p>}

                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {events.map((event) => {
                    const qty = quantities[event.id] ?? "1";
                    const count = Number(qty);
                    const unavailable =
                      event.seats_available === 0 ||
                      new Date(event.date_time).getTime() <= Date.now();

                    return (
                      <article key={event.id} className="rounded-2xl border bg-white p-5">
                        <p className="text-sm font-semibold text-indigo-800">{event.category}</p>
                        <h2 className="mt-1 text-xl font-bold">{event.name}</h2>
                        <p>{event.venue}</p>
                        <p>{dateTime.format(new Date(event.date_time))} IST</p>
                        <p className="mt-3 font-medium">
                          {currency.format(Number(event.ticket_price))} per ticket
                        </p>
                        <p>{event.seats_available} seats available</p>

                        <div className="mt-4 flex items-end gap-3">
                          <label className="w-24">
                            Tickets
                            <input
                              type="number"
                              min={1}
                              max={event.seats_available}
                              step={1}
                              value={qty}
                              disabled={unavailable}
                              onChange={(e) => {
                                const value = e.target.value;
                                setQuantities((previous) => ({ ...previous, [event.id]: value }));
                              }}
                              className={inputClass}
                            />
                          </label>
                          <button
                            type="button"
                            disabled={
                              busy || unavailable || !Number.isInteger(count) ||
                              count < 1 || count > event.seats_available
                            }
                            onClick={() => bookTickets(event.id)}
                            className={buttonClass}
                          >
                            {unavailable ? "Unavailable" : "Book tickets"}
                          </button>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </section>
            ) : (
              <section className="space-y-4">
                <h1 className="text-3xl font-bold">My bookings</h1>
                {!busy && bookings.length === 0 && <p>You have no bookings yet.</p>}

                {bookings.map((booking) => (
                  <article key={booking.id} className="rounded-2xl border bg-white p-5">
                    <h2 className="text-xl font-bold">{booking.event_name}</h2>
                    <p>{booking.venue} · {dateTime.format(new Date(booking.date_time))} IST</p>
                    <p>
                      Booking #{booking.id} · {booking.tickets} ticket(s) ·{" "}
                      {currency.format(Number(booking.total_price))}
                    </p>
                    <p className="font-semibold capitalize">{booking.status}</p>

                    {booking.status === "confirmed" &&
                      new Date(booking.date_time).getTime() > Date.now() && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => cancelBooking(booking.id)}
                          className="mt-3 rounded-lg border border-red-700 px-3 py-2 font-medium text-red-800 disabled:opacity-50"
                        >
                          Cancel booking
                        </button>
                      )}
                  </article>
                ))}
              </section>
            )}
          </>
        )}
      </div>
    </main>
  );
}