import SiteFooter from "@/app/site-footer";
import SiteHeader from "@/app/site-header";
import { localizedMetadata } from "@/app/page-metadata";
import { requestLocale } from "@/app/request-locale";
import { LocaleProvider } from "@/app/locale-provider";
import { todayInUlaanbaatar } from "@/lib/dates";
import { withEffectiveStatus } from "@/lib/event-types";
import { getEvents } from "@/lib/events";
import EventsView from "./events-view";

export async function generateMetadata({ searchParams }: PageProps<"/events">) {
  return localizedMetadata("events", await requestLocale(searchParams));
}

export default async function EventsPage({ searchParams }: PageProps<"/events">) {
  const [storedEvents, locale] = await Promise.all([getEvents(), requestLocale(searchParams)]);
  const events = withEffectiveStatus(storedEvents, todayInUlaanbaatar());

  return (
    <LocaleProvider initialLocale={locale}>
      <div className="site-shell">
        <SiteHeader />
        <main id="main-content">
          <EventsView events={events} />
        </main>
        <SiteFooter />
      </div>
    </LocaleProvider>
  );
}
