"use client";

import { useRef, useState } from "react";
import { ArrowIcon, CloseIcon } from "@/app/icons";
import { useModalDialog } from "@/components/modal-dialog";
import Reveal from "@/components/motion/reveal";
import PageParticles from "@/components/page-particles";
import { useLocale } from "@/app/locale-provider";
import { FacebookPostCard, FacebookPostImage, type PostLabels } from "@/components/facebook-post-card";
import { formatTimestamp as formatPostDate, normalizeTimestamp } from "@/lib/dates";
import type { FacebookPost } from "@/lib/facebook-post-types";

/* All the posts in a section at once, in a grid of equal-height cards. */
function FacebookPostGrid({
  posts,
  locale,
  postLabels,
  className,
  label,
  onOpenPost,
}: {
  posts: FacebookPost[];
  locale: "en" | "mn";
  postLabels: PostLabels;
  className: string;
  label: string;
  onOpenPost: (post: FacebookPost) => void;
}) {
  return (
    <ul className={`facebook-post-grid ${className}`} aria-label={label}>
      {posts.map((post, index) => (
        <Reveal as="li" className="facebook-post-item" index={index % 3} key={post.id}>
          <FacebookPostCard post={post} locale={locale} labels={postLabels} onOpen={onOpenPost} />
        </Reveal>
      ))}
    </ul>
  );
}

export default function PostsView({
  posts,
  informationPosts,
}: {
  posts: FacebookPost[];
  informationPosts: FacebookPost[];
}) {
  const { dictionary: t, locale } = useLocale();
  const dictionary = t.posts;
  const dialogRef = useRef<HTMLDialogElement>(null);
  const [opened, setOpened] = useState<FacebookPost | null>(null);

  useModalDialog(dialogRef, opened !== null);

  const postLabels: PostLabels = {
    postLabel: dictionary.postLabel,
    imageOnly: dictionary.imageOnly,
    readPost: dictionary.readPost,
    openOnFacebook: dictionary.openOnFacebook,
  };

  return (
    <div className="public-page posts-page">
      <div className="page-opening">
        <PageParticles />
        <section className="posts-hero section-wrap" aria-labelledby="posts-title">
          <div className="section-label">
            <span>{dictionary.label}</span>
          </div>
          <h1 id="posts-title">{dictionary.title}</h1>
          <p>{dictionary.intro}</p>
        </section>
      </div>

      <div className="posts-opening section-wrap">
        {posts.length > 0 || informationPosts.length === 0 ? (
          <section className="posts-section" aria-labelledby="posts-list-title">
            <div className="posts-section-heading">
              <div>
                <div className="section-label">
                  <span>{dictionary.selectedLabel}</span>
                </div>
                <h2 id="posts-list-title">{dictionary.selected}</h2>
              </div>
            </div>

            {posts.length > 0 ? (
              <FacebookPostGrid
                className="posts-selected-grid"
                label={dictionary.selected}
                posts={posts}
                locale={locale}
                postLabels={postLabels}
                onOpenPost={setOpened}
              />
            ) : (
              <p className="posts-empty">{dictionary.empty}</p>
            )}
          </section>
        ) : null}
      </div>

      {informationPosts.length > 0 ? (
        <section className="posts-info-section section-wrap" aria-labelledby="posts-info-title">
          <div className="posts-section-heading">
            <div>
              <div className="section-label">
                <span>{dictionary.infoLabel}</span>
              </div>
              <h2 id="posts-info-title">{dictionary.info}</h2>
            </div>
          </div>
          <FacebookPostGrid
            className="posts-info-grid"
            label={dictionary.info}
            posts={informationPosts}
            locale={locale}
            postLabels={postLabels}
            onOpenPost={setOpened}
          />
        </section>
      ) : null}

      <dialog
        ref={dialogRef}
        data-lenis-prevent
        className="event-details-dialog post-details-dialog"
        aria-labelledby="post-dialog-date"
        onClose={() => setOpened(null)}
        onClick={(event) => {
          if (event.target === dialogRef.current) setOpened(null);
        }}
      >
        {opened ? (
          <>
            <div className="event-dialog-toolbar">
              <button
                type="button"
                autoFocus
                aria-label={dictionary.closePost}
                onClick={() => setOpened(null)}
              >
                <CloseIcon />
              </button>
            </div>
            <article className="post-dialog-body">
              {opened.fullPicture ? <FacebookPostImage id={opened.id} eager /> : null}
              <div className="post-dialog-copy">
                <time id="post-dialog-date" className="facebook-post-date" dateTime={normalizeTimestamp(opened.createdTime)}>
                  {formatPostDate(opened.createdTime, locale)}
                </time>
                <p className="post-dialog-message">
                  {opened.message || dictionary.imageOnly}
                </p>
                <a
                  className="facebook-post-open"
                  href={opened.permalinkUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {dictionary.openOnFacebook} <ArrowIcon />
                </a>
              </div>
            </article>
          </>
        ) : null}
      </dialog>
    </div>
  );
}
