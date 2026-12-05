import type { Metadata } from "next";
import HomeClient, { type Spotlight } from "./home-client";
import { localizedMetadata } from "./page-metadata";
import { requestLocale } from "./request-locale";
import { LocaleProvider } from "./locale-provider";
import { todayInUlaanbaatar } from "@/lib/dates";
import { withEffectiveStatus, type Event } from "@/lib/event-types";
import { getEvents } from "@/lib/events";
import { getPublishedFacebookPosts } from "@/lib/facebook";
import {
  getInformationFacebookPosts,
  syncSelectedFacebookPosts,
} from "@/lib/facebook-post-types";
import { getSelectedFacebookPosts } from "@/lib/facebook-posts";

const LATEST_POSTS = 3;

export async function generateMetadata({ searchParams }: PageProps<"/">): Promise<Metadata> {
  return localizedMetadata("home", await requestLocale(searchParams));
}

/* What's happening now beats what's next, which beats what just happened. */
function pickSpotlight(events: Event[]): Spotlight | null {
  const ongoing = events.find((event) => event.status === "ongoing");
  if (ongoing) return { event: ongoing, kind: "ongoing" };
  const upcoming = events.find((event) => event.status === "upcoming");
  if (upcoming) return { event: upcoming, kind: "upcoming" };
  const latest = events.find((event) => event.status === "ended");
  return latest ? { event: latest, kind: "latest" } : null;
}

export default async function Home({ searchParams }: PageProps<"/">) {
  // A store or Facebook outage must not take the landing page down with it:
  // the affected section simply does not render.
  const [locale, storedEvents, selectedPosts, recentPagePosts] = await Promise.all([
    requestLocale(searchParams),
    getEvents().catch(() => []),
    getSelectedFacebookPosts().catch(() => []),
    getPublishedFacebookPosts().catch(() => []),
  ]);

  const events = withEffectiveStatus(storedEvents, todayInUlaanbaatar());
  const selected = syncSelectedFacebookPosts(selectedPosts, recentPagePosts);
  const posts = new Map(
    [...selected, ...getInformationFacebookPosts(selected, recentPagePosts)].map(
      (post) => [post.id, post],
    ),
  );
  const latestPosts = [...posts.values()]
    .sort((a, b) => b.createdTime.localeCompare(a.createdTime))
    .slice(0, LATEST_POSTS);

  return (
    <LocaleProvider initialLocale={locale}>
      <HomeClient spotlight={pickSpotlight(events)} posts={latestPosts} />
    </LocaleProvider>
  );
}
