import { addMediaRecordAction, deleteUnusedMediaAction, uploadMediaAction } from "@/lib/admin/actions";
import { getAdminMediaItems } from "@/lib/admin/repository";
import { formatDate } from "@/lib/utils";

function formatBytes(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }

  return `${(bytes / 1024 / 1024).toFixed(2)} MB`;
}

export default async function AdminMediaPage() {
  const mediaItems = await getAdminMediaItems();

  return (
    <section className="grid gap-5">
      <div>
        <p className="text-sm font-black uppercase tracking-wide text-[var(--nf-primary)]">Media</p>
        <h1 className="mt-1 text-3xl font-black">Media library</h1>
      </div>
      <div className="grid gap-4 lg:grid-cols-[1fr_340px]">
        <div className="grid gap-3">
          {mediaItems.length === 0 ? (
            <div className="rounded-[var(--nf-radius-md)] border border-dashed border-[var(--nf-border)] bg-white p-8 text-[var(--nf-text-muted)]">
              No media records yet.
            </div>
          ) : (
            mediaItems.map((item) => (
              <article className="nf-card grid gap-4 p-4 md:grid-cols-[120px_1fr]" key={item.id}>
                <a
                  className="block aspect-[4/3] overflow-hidden rounded-[var(--nf-radius-sm)] bg-[var(--nf-surface-muted)]"
                  href={item.publicUrl}
                  rel="noopener"
                  target="_blank"
                >
                  {item.mimeType.startsWith("image/") ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img alt={item.alt ?? ""} className="h-full w-full object-cover" src={item.publicUrl} />
                  ) : (
                    <span className="grid h-full place-items-center text-xs font-black text-[var(--nf-text-muted)]">
                      File
                    </span>
                  )}
                </a>
                <div>
                  <h2 className="break-all font-black">{item.path}</h2>
                  <p className="mt-1 text-sm text-[var(--nf-text-muted)]">
                    {item.mimeType} · {formatBytes(item.sizeBytes)} · {formatDate(item.createdAt)}
                  </p>
                  <p className="mt-2 text-xs font-semibold text-[var(--nf-text-muted)]">
                    {item.bucket} / {item.width && item.height ? `${item.width}x${item.height}` : "unknown size"}
                  </p>
                </div>
              </article>
            ))
          )}
        </div>
        <aside className="grid content-start gap-4">
          <form action={uploadMediaAction} className="nf-card grid gap-4 p-5">
            <h2 className="font-black">Upload image</h2>
            <p className="text-sm text-[var(--nf-text-muted)]">
              Stores the file in Supabase Storage and registers it in the media table. Images are limited to 2 MB.
            </p>
            <input name="returnTo" type="hidden" value="/admin/media" />
            <label className="grid gap-2 text-sm font-bold">
              Bucket
              <input className="nf-field" defaultValue="public" name="bucket" />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              Optional path
              <input className="nf-field" name="path" placeholder="uploads/2026-05/example.jpg" />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              Image file
              <input accept="image/*" className="nf-field" name="file" required type="file" />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              Alt text
              <input className="nf-field" name="alt" />
            </label>
            <button className="nf-button nf-button-primary w-fit" type="submit">
              Upload image
            </button>
          </form>
          <form action={addMediaRecordAction} className="nf-card grid gap-4 p-5">
            <h2 className="font-black">Add media record</h2>
            <p className="text-sm text-[var(--nf-text-muted)]">
              Register an uploaded asset. The default validator keeps images under 2 MB.
            </p>
            <input name="returnTo" type="hidden" value="/admin/media" />
            <label className="grid gap-2 text-sm font-bold">
              Bucket
              <input className="nf-field" defaultValue="public" name="bucket" />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              Path
              <input className="nf-field" name="path" placeholder="covers/example.jpg" required />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              Public URL
              <input className="nf-field" name="publicUrl" placeholder="https://..." required type="url" />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              MIME type
              <input className="nf-field" defaultValue="image/jpeg" name="mimeType" required />
            </label>
            <label className="grid gap-2 text-sm font-bold">
              Size bytes
              <input className="nf-field" max={2 * 1024 * 1024} min={0} name="sizeBytes" required type="number" />
            </label>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="grid gap-2 text-sm font-bold">
                Width
                <input className="nf-field" min={1} name="width" type="number" />
              </label>
              <label className="grid gap-2 text-sm font-bold">
                Height
                <input className="nf-field" min={1} name="height" type="number" />
              </label>
            </div>
            <label className="grid gap-2 text-sm font-bold">
              Alt text
              <input className="nf-field" name="alt" />
            </label>
            <button className="nf-button nf-button-primary w-fit" type="submit">
              Save media
            </button>
          </form>
          <form action={deleteUnusedMediaAction} className="nf-card grid gap-3 p-5">
            <input name="returnTo" type="hidden" value="/admin/media" />
            <h2 className="font-black">Cleanup</h2>
            <p className="text-sm text-[var(--nf-text-muted)]">
              Deletes media records and storage objects that are not referenced by post covers or Markdown content.
            </p>
            <button className="nf-button border-red-200 bg-red-50 text-red-700" type="submit">
              Delete unused media
            </button>
          </form>
        </aside>
      </div>
    </section>
  );
}
