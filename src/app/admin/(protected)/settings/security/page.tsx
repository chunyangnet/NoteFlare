import { SettingsPanel, type SettingsSearchParams } from "@/components/admin/SettingsPanel";

type PageProps = {
  searchParams: SettingsSearchParams;
};

export default function SecuritySettingsPage({ searchParams }: PageProps) {
  return <SettingsPanel searchParams={searchParams} section="security" />;
}
