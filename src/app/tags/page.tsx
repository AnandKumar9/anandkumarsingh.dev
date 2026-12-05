import Journal from "../journal";
import { journalTitle } from "@/lib/seo";

export const metadata = {
  title: `Tags · ${journalTitle}`,
  description: "Browse the journal by topic.",
};

export default function TagsIndexPage() {
  return <Journal view="tags" />;
}
