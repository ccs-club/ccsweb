import Image from "next/image";
import { useState } from "react";
import { ArrowIcon } from "@/app/icons";
import { formatTimestamp as formatPostDate, normalizeTimestamp } from "@/lib/dates";
import type { FacebookPost } from "@/lib/facebook-post-types";

export type PostLabels = {
  postLabel: string;
  imageOnly: string;
  readPost: string;
  openOnFacebook: string;
};

/* Cards in a grid load their picture as it nears the screen; the dialog
   passes `eager` because its picture is the first thing the reader sees. */
export function FacebookPostImage({ id, eager = false }: { id: string; eager?: boolean }) {
  const [failed, setFailed] = useState(false);
  // Facebook image links expire. Keep the frame so a card does not collapse
  // into a different shape from its neighbours.
  if (failed) {
    return (
      <div className="facebook-post-image facebook-post-image-empty" aria-hidden="true">
        <Image src="/ccs-logo-96.webp" alt="" width={48} height={48} unoptimized />
      </div>
    );
  }

  return (
    <div className="facebook-post-image">
      <Image
        src={`/api/facebook-post-image/${encodeURIComponent(id)}`}
        alt=""
        fill
        sizes="(max-width: 640px) calc(100vw - 68px), 520px"
        loading={eager ? "eager" : "lazy"}
        unoptimized
        onError={() => setFailed(true)}
      />
    </div>
  );
}

export function FacebookPostCard({
  post,
  locale,
  labels,
  onOpen,
}: {
  post: FacebookPost;
  locale: "en" | "mn";
  labels: PostLabels;
  /** Without it the card links to Facebook only; the home page has no reader. */
  onOpen?: (post: FacebookPost) => void;
}) {
  const date = formatPostDate(post.createdTime, locale);
  const preview = post.message.replace(/\n{2,}/g, "\n");
  const isLong = post.message.length > 140 || post.message.includes("\n");

  return (
    <article className="facebook-post-card" aria-label={`${labels.postLabel}: ${date}`}>
      {post.fullPicture ? <FacebookPostImage id={post.id} /> : null}
      <div className="facebook-post-body">
        <time className="facebook-post-date" dateTime={normalizeTimestamp(post.createdTime)}>{date}</time>
        <p className="facebook-post-message">
          {preview || labels.imageOnly}
        </p>
        <div className="facebook-post-actions">
          {isLong && onOpen ? (
            <button
              type="button"
              className="facebook-post-read"
              aria-haspopup="dialog"
              onClick={() => onOpen(post)}
            >
              {labels.readPost}
            </button>
          ) : null}
          <a
            className="facebook-post-open"
            href={post.permalinkUrl}
            target="_blank"
            rel="noreferrer"
          >
            {labels.openOnFacebook} <ArrowIcon />
          </a>
        </div>
      </div>
    </article>
  );
}
