import { SettingsPanel, type SettingsSearchParams } from "@/components/admin/SettingsPanel";

type PageProps = {
  searchParams: SettingsSearchParams;
};

export default function SiteSettingsPage({ searchParams }: PageProps) {
  return <SettingsPanel searchParams={searchParams} section="site" />;
}
