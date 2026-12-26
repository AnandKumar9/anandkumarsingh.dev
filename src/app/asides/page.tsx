import Journal from "../journal";
import { journalTitle } from "@/lib/seo";

export const metadata = {
  title: `Asides · ${journalTitle}`,
  description: "Browse all asides on books and other interests.",
};

export default function AsidesPage() {
  return <Journal view="asides" />;
}
