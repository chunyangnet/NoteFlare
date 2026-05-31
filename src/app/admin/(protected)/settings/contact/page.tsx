import { SettingsPanel, type SettingsSearchParams } from "@/components/admin/SettingsPanel";

type PageProps = {
  searchParams: SettingsSearchParams;
};

export default function ContactSettingsPage({ searchParams }: PageProps) {
  return <SettingsPanel searchParams={searchParams} section="contact" />;
}
