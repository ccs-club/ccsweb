import { cookies } from "next/headers";
import SiteFooter from "@/app/site-footer";
import SiteHeader from "@/app/site-header";
import { LocaleProvider } from "@/app/locale-provider";
import { LOCALE_COOKIE } from "@/app/locale-cookie";
import { dictionaries } from "@/app/i18n";
import PageParticles from "@/components/page-particles";
import TransitionLink from "@/components/motion/transition-link";
import { ArrowIcon } from "@/app/icons";

/* Any unknown URL: the site's own header, a particle opening with the
   message, two ways back, and the footer. A not-found page has no search
   params, so the language comes from the visitor's stored choice. */
export default async function NotFound() {
  const locale = (await cookies()).get(LOCALE_COOKIE)?.value === "mn" ? "mn" : "en";
  const t = dictionaries[locale].notFound;
  return (
    <LocaleProvider initialLocale={locale}>
      <div className="site-shell">
        <SiteHeader />
        <main id="main-content" className="public-page not-found-page">
          <div className="page-opening">
            <PageParticles />
            <section className="page-hero section-wrap" aria-labelledby="not-found-title">
              <div className="section-label">
                <span>{t.label}</span>
              </div>
              <h1 id="not-found-title">{t.title}</h1>
              <p>{t.body}</p>
              <div className="hero-actions">
                <TransitionLink className="button button-primary" href="/">
                  {t.home} <ArrowIcon />
                </TransitionLink>
                <TransitionLink className="button button-quiet" href="/events">
                  {t.events} <ArrowIcon />
                </TransitionLink>
              </div>
            </section>
          </div>
        </main>
        <SiteFooter />
      </div>
    </LocaleProvider>
  );
}
