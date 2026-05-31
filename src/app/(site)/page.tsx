import { FeaturedGrid } from "@/theme/components/FeaturedGrid";
import { PostCard } from "@/theme/components/PostCard";
import { SidebarBlock } from "@/theme/components/SidebarBlock";
import { getFeaturedPosts, getPublishedPosts, getSiteSettings } from "@/lib/data/repository";
import { getThemeVariant } from "@/theme/variants";

export const revalidate = 300;

export default async function HomePage() {
  const [settings, featuredPosts, posts] = await Promise.all([
    getSiteSettings(),
    getFeaturedPosts(),
    getPublishedPosts()
  ]);
  const variant = getThemeVariant(settings);

  return (
    <>
      <FeaturedGrid posts={featuredPosts} />
      <section
        className={
          variant.isReading
            ? "nf-shell mt-10 grid gap-5"
            : "nf-shell mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]"
        }
      >
        <div>
          <div className="mb-5 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">
                Latest writing
              </p>
              <h2 className="mt-1 text-2xl font-black">Fresh from the notebook</h2>
            </div>
            <p className="text-sm font-bold text-[var(--nf-text-muted)]">{posts.length} published posts</p>
          </div>
          <div className="grid gap-5">
            {posts.length === 0 ? (
              <div className="rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-white p-8 text-center">
                <h2 className="text-xl font-black">No posts yet</h2>
                <p className="mt-2 text-sm text-[var(--nf-text-muted)]">Drafts published from the admin desk will appear here.</p>
              </div>
            ) : (
              posts.map((post, index) => <PostCard key={post.id} post={post} priority={index === 0} />)
            )}
          </div>
        </div>
        {variant.isReading ? null : <SidebarBlock />}
      </section>
    </>
  );
}
