import SiteFooter from "@/app/site-footer";
import SiteHeader from "@/app/site-header";
import { localizedMetadata } from "@/app/page-metadata";
import { requestLocale } from "@/app/request-locale";
import { LocaleProvider } from "@/app/locale-provider";
import { getPublishedFacebookPosts } from "@/lib/facebook";
import {
  getInformationFacebookPosts,
  syncSelectedFacebookPosts,
} from "@/lib/facebook-post-types";
import { getSelectedFacebookPosts } from "@/lib/facebook-posts";
import PostsView from "./posts-view";

export async function generateMetadata({ searchParams }: PageProps<"/posts">) {
  return localizedMetadata("posts", await requestLocale(searchParams));
}

export default async function PostsPage({ searchParams }: PageProps<"/posts">) {
  const [selectedPosts, locale, recentPagePosts] = await Promise.all([
    getSelectedFacebookPosts(),
    requestLocale(searchParams),
    getPublishedFacebookPosts().catch(() => []),
  ]);
  const posts = syncSelectedFacebookPosts(selectedPosts, recentPagePosts);
  const informationPosts = getInformationFacebookPosts(posts, recentPagePosts);
  // A tagged post belongs to Information; showing it in both carousels put the
  // same card on screen twice.
  const informationIds = new Set(informationPosts.map((post) => post.id));
  const selectedOnly = posts.filter((post) => !informationIds.has(post.id));

  return (
    <LocaleProvider initialLocale={locale}>
      <div className="site-shell">
        <SiteHeader />
        <main id="main-content">
          <PostsView posts={selectedOnly} informationPosts={informationPosts} />
        </main>
        <SiteFooter />
      </div>
    </LocaleProvider>
  );
}
