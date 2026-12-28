import type { ReactNode } from "react";

/** Gras et italique. Le texte reste du texte : aucun HTML du modèle n'est interprété. */
function inline(text: string): ReactNode[] {
  return text
    .split(/(\*\*[^*\n]+\*\*|(?<![\w*])\*[^*\n]+\*(?![\w*]))/g)
    .map((part, i) =>
      part.startsWith("**") && part.endsWith("**") && part.length > 4 ? (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      ) : part.startsWith("*") && part.endsWith("*") && part.length > 2 ? (
        <em key={i}>{part.slice(1, -1)}</em>
      ) : (
        part
      ),
    );
}

type Block = { type: "p"; text: string } | { type: "h"; text: string } | { type: "ul" | "ol"; items: string[] };

function parse(text: string): Block[] {
  const blocks: Block[] = [];
  let paragraph: string[] = [];
  const flush = () => {
    if (paragraph.length) blocks.push({ type: "p", text: paragraph.join("\n") });
    paragraph = [];
  };
  for (const raw of text.split("\n")) {
    const line = raw.trim();
    const bullet = /^[-*•]\s+(.*)/.exec(line);
    const numbered = /^\d+[.)]\s+(.*)/.exec(line);
    const heading = /^#{1,6}\s+(.*)/.exec(line);
    if (!line) flush();
    else if (heading) {
      flush();
      blocks.push({ type: "h", text: heading[1] });
    } else if (bullet || numbered) {
      flush();
      const type = bullet ? "ul" : "ol";
      const item = (bullet ?? numbered)![1];
      const last = blocks.at(-1);
      if (last?.type === type) last.items.push(item);
      else blocks.push({ type, items: [item] });
    } else paragraph.push(line);
  }
  flush();
  return blocks;
}

/** Mise en forme minimale des réponses : paragraphes, listes, titres, gras. */
export function RichText({ text }: { text: string }) {
  return (
    <div className="space-y-2.5 leading-relaxed [overflow-wrap:anywhere]">
      {parse(text).map((block, i) => {
        if (block.type === "h") return <p key={i} className="pt-1 font-semibold">{inline(block.text)}</p>;
        if (block.type === "p") return <p key={i} className="whitespace-pre-line">{inline(block.text)}</p>;
        const List = block.type;
        return (
          <List key={i} className={block.type === "ul" ? "list-disc space-y-1 pl-5 marker:text-primary" : "list-decimal space-y-1 pl-5 marker:text-muted-foreground"}>
            {block.items.map((item, j) => (
              <li key={j}>{inline(item)}</li>
            ))}
          </List>
        );
      })}
    </div>
  );
}
