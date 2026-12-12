// Prefilled calendar drafts for a follow-up call. No calendar access is needed: the links open
// Google Calendar or Outlook with the fields filled in, and the manager reviews and saves the event.
import type { Signal } from "./manager-signals";

export type CallDraft = { title: string; details: string; start: Date; end: Date };

// Next working day at 10:00 in the viewer's local time, 30 minutes.
export function nextSlot(now = new Date()): { start: Date; end: Date } {
  const start = new Date(now);
  start.setDate(start.getDate() + 1);
  while (start.getDay() === 0 || start.getDay() === 6) start.setDate(start.getDate() + 1);
  start.setHours(10, 0, 0, 0);
  return { start, end: new Date(start.getTime() + 30 * 60 * 1000) };
}

export function callDraft(signal: Signal, projectName: string, nextStep: string, sources: string[], now = new Date()): CallDraft {
  return {
    title: projectName + " · " + signal.id + ": " + signal.category,
    details: [
      "Topic: " + signal.title + ".",
      "What Steerdesk found: " + signal.message,
      "Proposed next step: " + nextStep,
      "",
      "Sources:",
      ...sources.map(source => "- " + source),
      "",
      "Prepared by Steerdesk. Add the participants and check the time before saving.",
    ].join("\n"),
    ...nextSlot(now),
  };
}

// A call draft with free text, used by the call brief.
export function briefDraft(title: string, details: string, now = new Date()): CallDraft {
  return { title, details: details + "\n\nPrepared by Steerdesk. Add the participants and check the time before saving.", ...nextSlot(now) };
}

const pad = (value: number) => String(value).padStart(2, "0");
// Local wall-clock time without a zone, as both calendars expect for a local event.
const compact = (date: Date) => date.getFullYear() + pad(date.getMonth() + 1) + pad(date.getDate()) + "T" + pad(date.getHours()) + pad(date.getMinutes()) + "00";
const isoLocal = (date: Date) => date.getFullYear() + "-" + pad(date.getMonth() + 1) + "-" + pad(date.getDate()) + "T" + pad(date.getHours()) + ":" + pad(date.getMinutes()) + ":00";

export function googleCalendarUrl(draft: CallDraft) {
  return "https://calendar.google.com/calendar/render?" + new URLSearchParams({
    action: "TEMPLATE", text: draft.title, details: draft.details, dates: compact(draft.start) + "/" + compact(draft.end),
  });
}

export function outlookCalendarUrl(draft: CallDraft) {
  return "https://outlook.office.com/calendar/0/deeplink/compose?" + new URLSearchParams({
    path: "/calendar/action/compose", rru: "addevent", subject: draft.title, body: draft.details,
    startdt: isoLocal(draft.start), enddt: isoLocal(draft.end),
  });
}
