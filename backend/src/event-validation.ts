export type EventDetails = {
  event_code: string;
  name: string;
  venue: string;
  category: string;
  date_time: Date;
  ticket_price: number;
};

function isEventText(value: unknown): value is string {
  return (
    typeof value === "string" &&
    value.trim().length > 0 &&
    value.trim().length <= 150
  );
}

export function parseEventDetails(
  body: unknown,
): { details: EventDetails } | { message: string } {
  const data = (body ?? {}) as Record<string, unknown>;
  const { event_code, name, venue, category, date_time, ticket_price } = data;

  if (
    !isEventText(event_code) ||
    !isEventText(name) ||
    !isEventText(venue) ||
    !isEventText(category)
  ) {
    return { message: "Enter an event code, name, venue, and category." };
  }

  const startsAt =
    typeof date_time === "string" && /(?:Z|[+-]\d{2}:\d{2})$/.test(date_time)
      ? new Date(date_time)
      : new Date(NaN);

  if (!Number.isFinite(startsAt.getTime()) || startsAt.getTime() <= Date.now()) {
    return { message: "Enter a future event date and time with a timezone." };
  }

  if (
    typeof ticket_price !== "number" ||
    !Number.isFinite(ticket_price) ||
    ticket_price < 0 ||
    ticket_price > 99999999.99 ||
    Math.abs(ticket_price * 100 - Math.round(ticket_price * 100)) > 0.000002
  ) {
    return { message: "Enter a non-negative ticket price with at most two decimals." };
  }

  return {
    details: {
      event_code: event_code.trim(),
      name: name.trim(),
      venue: venue.trim(),
      category: category.trim(),
      date_time: startsAt,
      ticket_price,
    },
  };
}