import Image from "next/image";
import type { Event, EventStatus } from "@/lib/event-types";
import { formatCalendarDate as formatDate } from "@/lib/dates";

/* Display helpers shared by the events page and the home spotlight. */
const EVENT_TAGS_MN: Record<string, string> = {
  Banking: "Банкны салбар",
  Community: "Клубын хамт олон",
  Duel: "Халз тэмцээн",
  National: "Улсын хэмжээний",
  Practice: "Дадлага",
  Security: "Мэдээллийн аюулгүй байдал",
  Teamwork: "Багаар ажиллах",
};

export function eventYear(event: Event): string {
  return event.date.slice(0, 4);
}

export function eventTitle(event: Event, locale: "en" | "mn"): string {
  return locale === "mn" ? event.titleMn : event.title;
}

export function eventSummary(event: Event, locale: "en" | "mn"): string {
  return locale === "mn" ? event.summaryMn : event.summary;
}

export function eventLocation(event: Event, locale: "en" | "mn"): string | undefined {
  return locale === "mn" ? event.locationMn || event.location : event.location;
}

export function eventFormat(event: Event, locale: "en" | "mn"): string | undefined {
  return locale === "mn" ? event.formatMn || event.format : event.format;
}

export function eventTeamSize(event: Event, locale: "en" | "mn"): string | undefined {
  return locale === "mn"
    ? event.teamSizeMn || event.teamSize
    : event.teamSize;
}

export function eventTag(tag: string, locale: "en" | "mn"): string {
  if (locale === "en") return tag;
  return EVENT_TAGS_MN[tag] || tag;
}

export function eventPrize(event: Event, locale: "en" | "mn"): string | undefined {
  return locale === "mn" ? event.prizeMn || event.prize : event.prize;
}

export function EventDateRange({
  date,
  endDate,
  locale,
  separator,
}: {
  date: string;
  endDate?: string;
  locale: "en" | "mn";
  separator: string;
}) {
  return (
    <div className="event-date">
      <time dateTime={date}>{formatDate(date, locale)}</time>
      {endDate ? (
        <>
          {locale === "mn" ? " – " : ` ${separator} `}
          <time dateTime={endDate}>{formatDate(endDate, locale)}</time>
        </>
      ) : null}
    </div>
  );
}

export function statusClass(status: EventStatus): string {
  return `event-status event-status-${status}`;
}

export function EventCover({
  src,
  compact = false,
}: {
  src: string;
  compact?: boolean;
}) {
  return (
    <div className={`event-cover ${compact ? "event-cover-compact" : ""}`}>
      <Image
        src={src}
        alt=""
        fill
        sizes={
          compact
            ? "(max-width: 640px) calc(100vw - 40px), (max-width: 1180px) calc(50vw - 40px), 550px"
            : "(max-width: 640px) calc(100vw - 40px), (max-width: 940px) calc(100vw - 64px), (max-width: 1180px) calc(55vw - 35px), 614px"
        }
      />
    </div>
  );
}
