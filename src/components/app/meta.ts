import { getBrand } from "@/lib/brand";

export const pageHead = (title: string, description: string) => () => ({
  meta: [
    { title: `${title} — ${getBrand().name}` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} — ${getBrand().name}` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ],
});
