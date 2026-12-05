export const pageHead = (title: string, description: string) => () => ({
  meta: [
    { title: `${title} — Link Innova` },
    { name: "description", content: description },
    { property: "og:title", content: `${title} — Link Innova` },
    { property: "og:description", content: description },
    { property: "og:type", content: "website" },
    { name: "twitter:card", content: "summary" },
  ],
});
