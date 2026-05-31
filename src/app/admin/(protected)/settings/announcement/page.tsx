import { SettingsPanel, type SettingsSearchParams } from "@/components/admin/SettingsPanel";

type PageProps = {
  searchParams: SettingsSearchParams;
};

export default function AnnouncementSettingsPage({ searchParams }: PageProps) {
  return <SettingsPanel searchParams={searchParams} section="announcement" />;
}
