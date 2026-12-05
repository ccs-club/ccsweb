"use client";

import Image from "next/image";
import { ArrowIcon } from "@/app/icons";
import { localizedHref, useLocale } from "@/app/locale-provider";
import { galleryPhotos } from "@/components/gallery-plates";
import Reveal from "@/components/motion/reveal";
import TransitionLink from "@/components/motion/transition-link";

type GalleryItems = ReturnType<typeof useLocale>["dictionary"]["gallery"]["items"];

/* One photo per program, from the approved gallery. */
const programPhotos = ["must-ctf-2025-winners", "banksec-6-2025", "must-ctf-mentoring-2023"];

/**
 * The club's three programs, one row each: the words on the left and a large
 * photo on the right. Competitions and lectures link to their records on
 * /events; the practical sessions link to the join call on the same page.
 */
export default function ProgramRows() {
  const { dictionary: t, locale } = useLocale();

  return (
    <div className="program-rows">
      {t.programs.items.map((program, index) => {
        const photo = galleryPhotos.find((item) => item.id === programPhotos[index]);
        const workshop = program.name === "CCS Workshop";
        return (
          <article className="program-row" key={program.number}>
            <Reveal className="program-row-copy">
              <span className="program-row-type">{program.type}</span>
              <h3>{program.name}</h3>
              <p>{program.description}</p>
              {workshop ? (
                <a className="button button-quiet" href="#contact">
                  {t.home.programJoin} <ArrowIcon />
                </a>
              ) : (
                <TransitionLink className="button button-quiet" href={localizedHref("/events", locale)}>
                  {t.home.programEvents} <ArrowIcon />
                </TransitionLink>
              )}
            </Reveal>
            {photo ? (
              <Reveal className="program-row-media" index={1}>
                <Image
                  src={photo.src}
                  alt={t.gallery.items[photo.id as keyof GalleryItems]?.alt ?? ""}
                  width={photo.width}
                  height={photo.height}
                  sizes="(max-width: 940px) calc(100vw - 40px), 620px"
                />
              </Reveal>
            ) : null}
          </article>
        );
      })}
    </div>
  );
}
