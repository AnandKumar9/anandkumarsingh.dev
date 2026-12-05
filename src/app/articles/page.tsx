import Journal from "../journal";
import { journalTitle } from "@/lib/seo";

export const metadata = {
  title: `Articles · ${journalTitle}`,
  description: "Browse all articles on iOS, Swift, architecture and AI.",
};

export default function ArticlesPage() {
  return <Journal view="articles" />;
}
