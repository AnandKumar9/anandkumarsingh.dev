import { baseMetadata, journalTitle, journalDescription } from "@/lib/seo";
import Journal from "./journal";

export const metadata = {
  ...baseMetadata(),
  title: journalTitle,
  description: journalDescription,
};

export default function HomePage() {
  return <Journal />;
}
