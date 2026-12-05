"use client";

import { ArrowIcon } from "@/app/icons";
import { useLocale } from "@/app/locale-provider";
import { JOIN_URL } from "@/lib/site-config";
import ParticleField from "@/components/motion/particle-field";
import Reveal from "@/components/motion/reveal";

/* The closing invitation, shared by Home and About. `id="contact"` is the
   target of the Workshop program link. */
export default function JoinBand() {
  const { dictionary: t } = useLocale();

  return (
    <section className="join-section" id="contact">
      <div className="join-panel">
        <ParticleField originX={0.78} originY={0.5} logo />
        <Reveal className="join-inner">
          <div className="section-label">
            <span>{t.join.label}</span>
          </div>
          <h2 aria-label={`${t.join.titleLine1} ${t.join.titleAccent}`}>
            {t.join.titleLine1} <span>{t.join.titleAccent}</span>
          </h2>
          <p>{t.join.body}</p>
          <div className="hero-actions">
            <a
              className="button button-primary"
              href={JOIN_URL}
              target="_blank"
              rel="noreferrer"
            >
              {t.join.primaryCta} <ArrowIcon />
            </a>
            <span className="join-coming-soon">{t.join.ctfStatus}</span>
          </div>
        </Reveal>
      </div>
    </section>
  );
}
