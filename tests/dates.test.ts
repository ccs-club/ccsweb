import assert from "node:assert/strict";
import { test } from "node:test";
import {
  formatCalendarDate,
  formatTimestamp,
  normalizeTimestamp,
  ulaanbaatarDay,
} from "../src/lib/dates";
import { effectiveEventStatus, type Event } from "../src/lib/event-types";

test("calendar dates format the same day in both languages", () => {
  assert.equal(formatCalendarDate("2026-05-29", "en"), "May 29, 2026");
  assert.equal(formatCalendarDate("2026-05-29", "mn"), "2026 оны 5-р сарын 29");
  assert.equal(formatCalendarDate("2024-12-01", "mn"), "2024 оны 12-р сарын 1");
});

test("post timestamps use the Ulaanbaatar calendar day", () => {
  // 17:30 UTC on Oct 10 is 01:30 on Oct 11 in Ulaanbaatar.
  assert.equal(ulaanbaatarDay("2026-10-10T17:30:00+00:00"), "2026-10-11");
  assert.equal(formatTimestamp("2026-10-10T17:30:00+0000", "en"), "Oct 11, 2026");
  assert.equal(formatTimestamp("2026-10-10T15:59:59+0000", "en"), "Oct 10, 2026");
});

test("Facebook offsets become valid HTML datetime values", () => {
  assert.equal(normalizeTimestamp("2026-10-11T10:19:18+0000"), "2026-10-11T10:19:18+00:00");
  assert.equal(normalizeTimestamp("2026-10-11T10:19:18+08:00"), "2026-10-11T10:19:18+08:00");
  assert.equal(normalizeTimestamp("2026-10-11T10:19:18Z"), "2026-10-11T10:19:18Z");
});

function event(fields: Partial<Event>): Event {
  return {
    id: "e",
    type: "other",
    title: "t",
    titleMn: "t",
    summary: "s",
    summaryMn: "s",
    date: "2026-05-10",
    status: "upcoming",
    tags: [],
    featured: false,
    revision: 1,
    ...fields,
  };
}

test("event status follows the dates when nobody updates it", () => {
  const single = event({ date: "2026-05-10" });
  assert.equal(effectiveEventStatus(single, "2026-05-09"), "upcoming");
  assert.equal(effectiveEventStatus(single, "2026-05-10"), "ongoing");
  assert.equal(effectiveEventStatus(single, "2026-05-11"), "ended");

  const range = event({ date: "2026-05-10", endDate: "2026-05-12" });
  assert.equal(effectiveEventStatus(range, "2026-05-12"), "ongoing");
  assert.equal(effectiveEventStatus(range, "2026-05-13"), "ended");
});

test("an admin can end an event early but dates never move it backwards", () => {
  assert.equal(
    effectiveEventStatus(event({ status: "ended", date: "2027-01-01" }), "2026-05-01"),
    "ended",
  );
  assert.equal(
    effectiveEventStatus(event({ status: "ongoing", date: "2027-01-01" }), "2026-05-01"),
    "ongoing",
  );
});
