"use client";

import { useMemo, useRef, useState } from "react";
import { CloseIcon } from "@/app/icons";
import { useModalDialog } from "@/components/modal-dialog";
import Reveal from "@/components/motion/reveal";
import PageParticles from "@/components/page-particles";
import type { Dictionary } from "@/app/i18n";
import type { Event, EventType } from "@/lib/event-types";
import { useLocale } from "@/app/locale-provider";
import {
  EventCover,
  EventDateRange,
  eventFormat,
  eventLocation,
  eventPrize,
  eventSummary,
  eventTag,
  eventTeamSize,
  eventTitle,
  eventYear,
  statusClass,
} from "@/components/event-display";

function EventCard({
  event,
  dictionary,
  locale,
  featured = false,
  titleId,
}: {
  event: Event;
  dictionary: Dictionary["events"];
  locale: "en" | "mn";
  featured?: boolean;
  titleId?: string;
}) {
  const title = eventTitle(event, locale);
  const typeLabel = dictionary.types[event.type as EventType];
  const statusLabel = dictionary.status[event.status];
  const details: Array<{ label: string; value?: string }> = [
    { label: dictionary.details.format, value: eventFormat(event, locale) },
    { label: dictionary.details.location, value: eventLocation(event, locale) },
    { label: dictionary.details.teamSize, value: eventTeamSize(event, locale) },
    { label: dictionary.details.prize, value: eventPrize(event, locale) },
  ];
  const visibleDetails = details.filter(
    (detail): detail is { label: string; value: string } =>
      typeof detail.value === "string" && detail.value.length > 0,
  );
  const hasCover = Boolean(event.coverImage);

  return (
    <article
      className={`event-card ${featured ? "event-card-featured" : ""} ${hasCover ? "" : "event-card-no-cover"}`}
    >
      {event.coverImage ? (
        <EventCover src={event.coverImage} compact={!featured} />
      ) : (
        /* No photo on record. Rather than leave a hole in the grid, the card
           carries the same crop marks the hero uses, so it reads as a
           deliberate slot instead of a missing image. */
        <div className="event-cover event-cover-empty" aria-hidden="true">
          <span className="event-cover-mark">{dictionary.types[event.type as EventType]}</span>
        </div>
      )}
      <div className="event-card-body">
        <div className="event-card-topline">
          <span className="event-type">{typeLabel}</span>
          <span className={statusClass(event.status)}>{statusLabel}</span>
        </div>
        <h3 id={titleId}>{title}</h3>
        <EventDateRange
          date={event.date}
          endDate={event.endDate}
          locale={locale}
          separator={dictionary.rangeSeparator}
        />
        <p className="event-summary">{eventSummary(event, locale)}</p>

        {visibleDetails.length > 0 ? (
          <dl className="event-details">
            {visibleDetails.map((detail) => (
              <div key={detail.label}>
                <dt>{detail.label}</dt>
                <dd>{detail.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        {event.tags.length > 0 ? (
          <ul className="event-tags" aria-label={dictionary.tagsLabel}>
            {event.tags.map((tag) => <li key={tag}>{eventTag(tag, locale)}</li>)}
          </ul>
        ) : null}

        {event.registrationUrl ? (
          <a
            className="event-register"
            href={event.registrationUrl}
            target="_blank"
            rel="noreferrer"
          >
            {dictionary.register}
            <span aria-hidden="true">↗</span>
          </a>
        ) : null}
      </div>
    </article>
  );
}

function EventPreview({ event, dictionary, locale, onOpen }: {
  event: Event;
  dictionary: Dictionary["events"];
  locale: "en" | "mn";
  onOpen: (event: Event) => void;
}) {
  return (
    <article className="event-card event-preview">
      {event.coverImage ? <EventCover src={event.coverImage} compact /> : (
        <div className="event-cover event-cover-empty" aria-hidden="true">
          <span className="event-cover-mark">{dictionary.types[event.type]}</span>
        </div>
      )}
      <div className="event-card-body">
        <div className="event-card-topline">
          <span className="event-type">{dictionary.types[event.type]}</span>
          {/* Every card in the archive is ended, so the badge repeats what
              the section already says. Only non-ended statuses surface. */}
          {event.status !== "ended" ? (
            <span className={statusClass(event.status)}>{dictionary.status[event.status]}</span>
          ) : null}
        </div>
        <h3>{eventTitle(event, locale)}</h3>
        <EventDateRange
          date={event.date}
          endDate={event.endDate}
          locale={locale}
          separator={dictionary.rangeSeparator}
        />
        <button
          type="button"
          className="event-preview-open"
          aria-label={`${dictionary.viewDetails}: ${eventTitle(event, locale)}`}
          aria-haspopup="dialog"
          onClick={() => onOpen(event)}
        >{dictionary.viewDetails}</button>
      </div>
    </article>
  );
}

function EventArchive({ events, dictionary, locale }: {
  events: Event[];
  dictionary: Dictionary["events"];
  locale: "en" | "mn";
}) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState<Event | null>(null);
  useModalDialog(dialogRef, opened !== null);

  return (
    <>
      {/* Every archived event at once, newest first: a grid rather than a
          carousel, so nothing hides behind a "next" button. */}
      <ul className="event-archive-grid">
        {events.map((event, index) => (
          <Reveal as="li" className="event-archive-item" index={index % 3} key={event.id}>
            <EventPreview event={event} dictionary={dictionary} locale={locale} onOpen={setOpened} />
          </Reveal>
        ))}
      </ul>
      <dialog
        ref={dialogRef}
        data-lenis-prevent
        className="event-details-dialog"
        aria-labelledby="event-details-title"
        onClose={() => setOpened(null)}
        onClick={(event) => { if (event.target === dialogRef.current) setOpened(null); }}
      >
        {opened && (
          <>
            <div className="event-dialog-toolbar">
              <button type="button" autoFocus aria-label={dictionary.closeDetails} onClick={() => setOpened(null)}><CloseIcon /></button>
            </div>
            <EventCard event={opened} dictionary={dictionary} locale={locale} titleId="event-details-title" />
          </>
        )}
      </dialog>
    </>
  );
}

export default function EventsView({ events }: { events: Event[] }) {
  const { dictionary: t, locale } = useLocale();
  const dictionary = t.events;
  const featured = events.find((event) => event.featured);
  const pastEvents = useMemo(
    () =>
      events
        .filter((event) => event.status === "ended")
        .sort((a, b) => b.date.localeCompare(a.date)),
    [events],
  );
  const years = useMemo(
    () => [...new Set(pastEvents.map(eventYear))].sort((a, b) => Number(b) - Number(a)),
    [pastEvents],
  );
  const mostRecentYear = pastEvents[0] ? eventYear(pastEvents[0]) : "";
  /* Open on the whole archive, not the newest year. The page advertises an
     event count in its own hero, so starting on a year filter showed two of
     eight and read as though the rest were missing. The year buttons are a
     filter the reader opts into, not a hidden default. */
  const [selectedYear, setSelectedYear] = useState("all");
  // A featured event that has already ended is not a "what's next" headline, so
  // it stays in the archive rather than occupying the featured slot.
  const featureWorthy = Boolean(featured && featured.status !== "ended");
  const showFeatured = featureWorthy;
  const currentEvents = useMemo(
    () =>
      events
        .filter(
          (event) =>
            event.status !== "ended" &&
            !(showFeatured && event.id === featured?.id),
        )
        .sort((a, b) => a.date.localeCompare(b.date)),
    [events, featured?.id, showFeatured],
  );
  const visiblePastEvents =
    selectedYear === "all"
      ? pastEvents
      : pastEvents.filter((event) => eventYear(event) === selectedYear);
  const yearCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const event of pastEvents) {
      const year = eventYear(event);
      counts.set(year, (counts.get(year) ?? 0) + 1);
    }
    return counts;
  }, [pastEvents]);

  return (
    <div className="public-page events-page">
      <div className="page-opening">
        <PageParticles logo={false} quietRadius={0.46} />
        <section className="events-hero events-opening section-wrap" aria-labelledby="events-title">
          <div className="section-label">
            <span>{dictionary.label}</span>
          </div>
          <h1 id="events-title">{dictionary.title}</h1>
          <p>{dictionary.intro}</p>
          <div className="events-stats" role="group" aria-label={dictionary.statsLabel}>
            <div>
              <strong>{pastEvents.length}</strong>
              <span>{dictionary.stats.events}</span>
            </div>
            <div>
              <strong>{years.length}</strong>
              <span>{dictionary.stats.years}</span>
            </div>
            <div>
              <strong>{mostRecentYear || "-"}</strong>
              <span>{dictionary.stats.latest}</span>
            </div>
          </div>
        </section>
      </div>

      {showFeatured && featured ? (
        <section className="events-featured-section section-wrap" aria-label={dictionary.featured}>
          <div className="section-label">
            <span>{dictionary.featuredLabel}</span>
          </div>
          <EventCard
            event={featured}
            dictionary={dictionary}
            locale={locale}
            featured
          />
        </section>
      ) : null}

      {/* Collapsed entirely when nothing is scheduled. A heading promising
          events over a line saying there are none is worse than no heading,
          and the archive below carries the same information honestly. */}
      {currentEvents.length > 0 ? (
        <section className="events-section section-wrap" aria-labelledby="current-events-title">
          <div className="events-section-heading">
            <div>
              <div className="section-label">
                <span>{dictionary.upcomingLabel}</span>
              </div>
              <h2 id="current-events-title">{dictionary.upcoming}</h2>
            </div>
          </div>
          <div className="event-card-grid event-card-grid-current">
            {currentEvents.map((event) => (
              <EventCard
                key={event.id}
                event={event}
                dictionary={dictionary}
                locale={locale}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section className="events-section events-past-section section-wrap" aria-labelledby="past-events-title">
        <div className="events-section-heading events-past-heading">
          <div>
            <div className="section-label">
              <span>{dictionary.pastLabel}</span>
            </div>
            <h2 id="past-events-title">{dictionary.past}</h2>
          </div>
          {years.length > 0 ? (
            <div className="year-grid" role="group" aria-label={dictionary.yearLabel}>
              <button
                type="button"
                className={selectedYear === "all" ? "is-active" : ""}
                onClick={() => setSelectedYear("all")}
                aria-pressed={selectedYear === "all"}
              >
                {dictionary.allYears}
                <span className="year-count">({pastEvents.length})</span>
                <span className="sr-only">
                  {dictionary.eventsCountSuffix}
                </span>
              </button>
              {years.map((year) => {
                const count = yearCounts.get(year) ?? 0;
                return (
                  <button
                    type="button"
                    key={year}
                    className={selectedYear === year ? "is-active" : ""}
                    onClick={() => setSelectedYear(year)}
                    aria-pressed={selectedYear === year}
                  >
                    {year}
                    <span className="year-count">({count})</span>
                    <span className="sr-only">
                      {dictionary.eventsCountSuffix}
                    </span>
                  </button>
                );
              })}
            </div>
          ) : null}
        </div>

        {visiblePastEvents.length > 0 ? (
          <EventArchive key={selectedYear} events={visiblePastEvents} dictionary={dictionary} locale={locale} />
        ) : (
          <p className="events-empty">{dictionary.empty}</p>
        )}
      </section>
    </div>
  );
}
