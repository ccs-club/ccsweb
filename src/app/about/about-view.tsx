"use client";

import Image from "next/image";
import { ArrowIcon } from "@/app/icons";
import { galleryHighlights } from "@/components/gallery-plates";
import { useLocale } from "@/app/locale-provider";
import JoinBand from "@/components/join-band";
import PageParticles from "@/components/page-particles";
import ProgramRows from "@/components/program-rows";
import clubStats from "@/data/club-stats.json";

export default function AboutView() {
  const { dictionary: t } = useLocale();
  const aboutPhoto = galleryHighlights[0];
  const aboutPhotoAlt =
    t.gallery.items[aboutPhoto.id as keyof typeof t.gallery.items].alt;
  const stats = [
    { value: clubStats.founded, label: t.stats.founded },
    { value: clubStats.membersSpring2025_26, label: t.stats.members },
    { value: clubStats.mustCtf2025Participants, label: t.stats.mustCtf },
    { value: clubStats.ccsTalk6Participants, label: t.stats.talk },
  ];

  return (
    <div className="public-page about-page">
      <div className="page-opening">
        <PageParticles />
        <section
          className="about-opening section-wrap"
          aria-labelledby="about-title"
        >
          <div className="page-hero about-opening-heading">
            <div className="section-label">
              <span>{t.about.label}</span>
            </div>
            <h1 id="about-title">{t.about.pageTitle}</h1>
            <p>{t.about.pageIntro}</p>
          </div>

          <div className="about-opening-photo">
            <Image
              src={aboutPhoto.src}
              alt={aboutPhotoAlt}
              width={aboutPhoto.width}
              height={aboutPhoto.height}
              sizes="(max-width: 640px) calc(100vw - 40px), (max-width: 900px) calc(100vw - 64px), 836px"
            />
            <a
              className="about-gallery-status"
              href="https://www.facebook.com/ccs.cybersec.club"
              target="_blank"
              rel="noreferrer"
            >
              {t.gallery.morePhotos}
            </a>
          </div>

          <section
            className="about-section about-copy about-opening-story"
            id="about"
          >
            <h2>
              {t.about.titleLine1}
              <br />
              <span>{t.about.titleLine2}</span>
            </h2>
            <div className="about-details">
              <p>{t.about.body1}</p>
              <p>{t.about.body2}</p>
              <a className="text-link" href="#programs">
                {t.about.link} <ArrowIcon />
              </a>
            </div>
          </section>

          <div className="stats-grid" role="group" aria-label={t.stats.label}>
            {stats.map((stat) => (
              <div className="stat" key={stat.label}>
                <strong>{stat.value}</strong>
                <span>{stat.label}</span>
              </div>
            ))}
          </div>
        </section>
      </div>

      <section className="programs-section section-wrap" id="programs">
        <div className="programs-heading">
          <div className="section-label">
            <span>{t.programs.label}</span>
          </div>
          <h2>{t.programs.title}</h2>
        </div>

        <ProgramRows />
      </section>

      <JoinBand />
    </div>
  );
}
