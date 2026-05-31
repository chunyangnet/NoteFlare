import { SettingsPanel, type SettingsSearchParams } from "@/components/admin/SettingsPanel";

type PageProps = {
  searchParams: SettingsSearchParams;
};

export default function CommentSettingsPage({ searchParams }: PageProps) {
  return <SettingsPanel searchParams={searchParams} section="comments" />;
}
