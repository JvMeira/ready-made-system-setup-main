import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "One Piece RPG — Sistema d20" },
      { name: "description", content: "Sistema de RPG d20 no universo de One Piece." },
      { property: "og:title", content: "One Piece RPG — Sistema d20" },
      { property: "og:description", content: "Fichas de personagens, navio e campanha no universo de One Piece." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <iframe
      src="/sistema.html"
      title="One Piece RPG — Sistema d20"
      className="fixed inset-0 h-screen w-screen border-0"
    />
  );
}
