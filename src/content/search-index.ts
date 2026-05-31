import { getSearchIndex } from "@/lib/data/repository";

export async function buildStaticSearchIndex() {
  return getSearchIndex();
}
