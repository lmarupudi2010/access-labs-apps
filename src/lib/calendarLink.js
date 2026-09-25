/**
 * Builds a Google Calendar "add to calendar" URL that opens Google Calendar
 * with a pre-filled event form. The user just clicks Save to add it.
 * No API or OAuth required.
 */
export function buildGoogleCalendarUrl({ title, startDateTime, durationMin, description, recurrence }) {
  const start = new Date(startDateTime);
  const end = new Date(start.getTime() + (durationMin || 15) * 60 * 1000);
  const fmt = (d) => d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
  const params = new URLSearchParams({
    action: "TEMPLATE",
    text: title,
    dates: `${fmt(start)}/${fmt(end)}`,
  });
  if (description) params.set("details", description);
  if (recurrence === "daily") params.set("recur", "RRULE:FREQ=DAILY");
  else if (recurrence === "weekly") params.set("recur", "RRULE:FREQ=WEEKLY");
  return `https://www.google.com/calendar/render?${params.toString()}`;
}