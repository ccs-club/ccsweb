"use client";

import Image from "next/image";
import { ArrowIcon } from "./icons";
import SiteFooter from "./site-footer";
import SiteHeader from "./site-header";
import { localizedHref, useLocale } from "./locale-provider";
import {
  EventDateRange,
  eventFormat,
  eventLocation,
  eventSummary,
  eventTitle,
} from "@/components/event-display";
import { FacebookPostCard } from "@/components/facebook-post-card";
import { galleryPhotos } from "@/components/gallery-plates";
import JoinBand from "@/components/join-band";
import CountUp from "@/components/motion/count-up";
import Marquee from "@/components/motion/marquee";
import ParticleField from "@/components/motion/particle-field";
import Reveal from "@/components/motion/reveal";
import ProgramRows from "@/components/program-rows";
import { JOIN_URL } from "@/lib/site-config";
import type { Event } from "@/lib/event-types";
import type { FacebookPost } from "@/lib/facebook-post-types";
import clubStats from "@/data/club-stats.json";
import TransitionLink from "@/components/motion/transition-link";

export type Spotlight = {
  event: Event;
  kind: "ongoing" | "upcoming" | "latest";
};

type GalleryItems = ReturnType<typeof useLocale>["dictionary"]["gallery"]["items"];

/* Two rows drifting in opposite directions read as a wall of photographs
   rather than a slideshow. Split the set so neither row repeats the other. */
const photoRows = [
  galleryPhotos.filter((_, index) => index % 2 === 0),
  galleryPhotos.filter((_, index) => index % 2 === 1),
];

function PhotoRow({
  photos,
  items,
  reverse = false,
}: {
  photos: typeof galleryPhotos;
  items: GalleryItems;
  reverse?: boolean;
}) {
  return (
    <Marquee reverse={reverse} seconds={reverse ? 80 : 70}>
      {photos.map((photo) => (
        <figure className="photo-strip-item" key={photo.id}>
          <Image
            src={photo.src}
            alt={items[photo.id as keyof GalleryItems]?.alt ?? ""}
            width={photo.width}
            height={photo.height}
            sizes="(max-width: 640px) 260px, 420px"
          />
        </figure>
      ))}
    </Marquee>
  );
}

function SpotlightSection({ spotlight }: { spotlight: Spotlight }) {
  const { dictionary: t, locale } = useLocale();
  const { event, kind } = spotlight;
  const allDetails: Array<{ label: string; value?: string }> = [
    { label: t.events.details.location, value: eventLocation(event, locale) },
    { label: t.events.details.format, value: eventFormat(event, locale) },
  ];
  const details = allDetails.filter(
    (detail): detail is { label: string; value: string } => Boolean(detail.value),
  );

  return (
    <section className="home-spotlight section-wrap" aria-labelledby="spotlight-title">
      <Reveal className="spotlight-card">
        <div className="spotlight-media">
          {event.coverImage ? (
            <>
              <Image
                className="spotlight-backdrop"
                src={event.coverImage}
                alt=""
                fill
                sizes="240px"
              />
              <Image
                className="spotlight-poster"
                src={event.coverImage}
                alt=""
                fill
                sizes="(max-width: 940px) calc(100vw - 40px), 720px"
              />
            </>
          ) : (
            <span className="spotlight-media-empty">{t.events.types[event.type]}</span>
          )}
        </div>
        <div className="spotlight-copy">
          <p className={`spotlight-kicker spotlight-kicker-${kind}`}>
            {kind !== "latest" ? <span className="live-dot" aria-hidden="true" /> : null}
            {t.home.spotlight[kind]}
          </p>
          <span className="spotlight-type">{t.events.types[event.type]}</span>
          <h2 id="spotlight-title">{eventTitle(event, locale)}</h2>
          <EventDateRange
            date={event.date}
            endDate={event.endDate}
            locale={locale}
            separator={t.events.rangeSeparator}
          />
          <p className="spotlight-summary">{eventSummary(event, locale)}</p>
          {details.length > 0 ? (
            <dl className="spotlight-details">
              {details.map((detail) => (
                <div key={detail.label}>
                  <dt>{detail.label}</dt>
                  <dd>{detail.value}</dd>
                </div>
              ))}
            </dl>
          ) : null}
          <div className="spotlight-actions">
            {event.registrationUrl && kind !== "latest" ? (
              <a
                className="button button-primary"
                href={event.registrationUrl}
                target="_blank"
                rel="noreferrer"
              >
                {t.events.register} <ArrowIcon />
              </a>
            ) : null}
            <TransitionLink className="text-link" href={localizedHref("/events", locale)}>
              {t.home.spotlight.allEvents} <ArrowIcon />
            </TransitionLink>
          </div>
        </div>
      </Reveal>
    </section>
  );
}

export default function HomeClient({
  spotlight,
  posts,
}: {
  spotlight: Spotlight | null;
  posts: FacebookPost[];
}) {
  const { dictionary: t, locale } = useLocale();
  const numbers = [
    { value: clubStats.founded, label: t.stats.founded },
    { value: clubStats.membersSpring2025_26, label: t.stats.members },
    { value: clubStats.mustCtf2025Participants, label: t.stats.mustCtf },
    { value: clubStats.ccsTalk6Participants, label: t.stats.talk },
  ];
  const postLabels = {
    postLabel: t.posts.postLabel,
    imageOnly: t.posts.imageOnly,
    readPost: t.posts.readPost,
    openOnFacebook: t.posts.openOnFacebook,
  };

  return (
    <div className="site-shell home-page">
      <SiteHeader />

      <main id="main-content">
        <section className="hero" aria-labelledby="hero-title">
          <ParticleField quietRadius={0.3} />

          <div className="hero-content">
            <div className="hero-lockup">
              <Image src="/ccs-logo-96.webp" alt="" width={30} height={30} sizes="30px" unoptimized />
              <span>CCS Club</span>
            </div>
            <h1
              id="hero-title"
              aria-label={`${t.hero.line1} ${t.hero.line2} ${t.hero.line3}`}
            >
              <span>{t.hero.line1}</span>
              <span>{t.hero.line2}</span>
              <span className="accent-text">{t.hero.line3}</span>
            </h1>
            <div className="hero-actions">
              <TransitionLink className="button button-quiet" href={localizedHref("/about", locale)}>
                {t.hero.primaryCta} <ArrowIcon />
              </TransitionLink>
              <a
                className="button button-primary"
                href={JOIN_URL}
                target="_blank"
                rel="noreferrer"
              >
                {t.hero.secondaryCta} <ArrowIcon />
              </a>
            </div>
          </div>
        </section>

        <section className="home-photos" aria-label={t.home.photosTitle}>
          <div className="photo-strip">
            <PhotoRow photos={photoRows[0]} items={t.gallery.items} />
            <PhotoRow photos={photoRows[1]} items={t.gallery.items} reverse />
          </div>
        </section>

        <section className="home-intro section-wrap" aria-label={t.home.numbersLabel}>
          <Reveal as="p" className="home-statement">
            {t.hero.description}
          </Reveal>
          <div className="home-numbers" id="home-numbers">
            {numbers.map((number, index) => (
              <Reveal className="home-number" index={index} key={number.label}>
                <strong>
                  <CountUp value={number.value} />
                </strong>
                <span>{number.label}</span>
              </Reveal>
            ))}
          </div>
        </section>

        <section className="home-programs section-wrap" id="programs" aria-labelledby="programs-title">
          <Reveal className="home-section-heading">
            <h2 id="programs-title">{t.programs.title}</h2>
            <p>{t.home.programsIntro}</p>
          </Reveal>
          <ProgramRows />
        </section>

        {spotlight ? <SpotlightSection spotlight={spotlight} /> : null}

        {posts.length > 0 ? (
          <section className="home-posts section-wrap" aria-labelledby="home-posts-title">
            <Reveal className="home-section-heading">
              <div>
                <div className="section-label">
                  <span>{t.home.postsLabel}</span>
                </div>
                <h2 id="home-posts-title">{t.home.postsTitle}</h2>
              </div>
              <TransitionLink className="button button-quiet" href={localizedHref("/posts", locale)}>
                {t.home.allPosts} <ArrowIcon />
              </TransitionLink>
            </Reveal>
            <div className="home-posts-grid">
              {posts.map((post, index) => (
                <Reveal key={post.id} index={index} className="home-post">
                  <FacebookPostCard post={post} locale={locale} labels={postLabels} />
                </Reveal>
              ))}
            </div>
          </section>
        ) : null}

        <JoinBand />
      </main>

      <SiteFooter />
    </div>
  );
}
