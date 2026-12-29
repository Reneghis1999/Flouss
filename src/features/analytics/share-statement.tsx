"use client";

import { Download, FileText, Share2 } from "lucide-react";
import { useEffect, useId, useMemo, useState } from "react";
import { toast } from "sonner";
import { SheetPanel } from "@/components/common/sheet-panel";
import { Button } from "@/components/ui/button";
import { Switch } from "@/components/ui/switch";
import { useAppData } from "@/hooks/use-app-data";
import { countLabel } from "@/lib/transaction-types";
import { canShareFile, downloadFile, isIOS, shareFile } from "@/services/files";
import { filterRange, type Period } from "@/services/finance";
import type { StatementFile } from "@/services/statement";
import { statementTitle } from "@/services/statement/content";
import { formatInteger, plural } from "@/utils/text";

type StatementState = { status: "working" } | { status: "error"; retry: () => void } | ({ status: "ready" } & StatementFile);

/**
 * Prépare le fichier dès l'ouverture du panneau : le menu de partage ne s'ouvre qu'en réponse
 * immédiate à un geste, il n'est plus temps de le créer au moment où l'on touche « Partager ».
 */
function useStatement(period: Period, details: boolean): StatementState {
  const data = useAppData();
  const [attempt, setAttempt] = useState(0);
  const request = useMemo(() => ({ data, period, details, attempt }), [data, period, details, attempt]);
  const [answer, setAnswer] = useState<{ request: typeof request; file: StatementFile | null } | null>(null);

  useEffect(() => {
    let active = true;
    const { settings, today } = request.data;
    import("@/services/statement")
      .then(({ createStatement }) =>
        createStatement(request.data, {
          period: request.period,
          today,
          money: { currency: settings.currency, notation: settings.currencyNotation },
          details: request.details,
        }),
      )
      .catch((error) => {
        console.error(error);
        return null;
      })
      .then((file) => active && setAnswer({ request, file }));
    return () => {
      active = false;
    };
  }, [request]);

  // Un fichier préparé pour d'autres réglages ne doit pas partir à la place du bon.
  if (answer?.request !== request) return { status: "working" };
  return answer.file ? { status: "ready", ...answer.file } : { status: "error", retry: () => setAttempt((n) => n + 1) };
}

function StatementPanel({ period, onDone }: { period: Period; onDone: () => void }) {
  const { transactions, money } = useAppData();
  const [details, setDetails] = useState(true);
  const statement = useStatement(period, details);
  const [ios] = useState(isIOS);
  const [canShare] = useState(() => canShareFile(new File(["%PDF"], "bilan.pdf", { type: "application/pdf" })));
  const id = useId();
  const count = filterRange(transactions, period).length;
  const ready = statement.status === "ready";

  function save(message = "Bilan enregistré dans tes téléchargements.") {
    if (!ready) return;
    downloadFile(statement.file);
    toast.success(message);
    onDone();
  }

  async function share() {
    if (!ready) return;
    try {
      if (await shareFile(statement.file)) onDone();
    } catch (error) {
      console.error(error);
      save("Le partage n'a pas marché : ton bilan est dans tes téléchargements.");
    }
  }

  return (
    <div className="flex flex-col gap-5 pb-[env(safe-area-inset-bottom)]">
      <div className="flex items-center gap-4 rounded-2xl border p-4">
        <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-tint text-brand-text">
          <FileText className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="leading-snug font-semibold">{statementTitle(period)}</p>
          <p role="status" className="mt-0.5 text-sm text-muted-foreground">
            {statement.status === "working" && "Préparation du fichier…"}
            {statement.status === "error" && "Le fichier n'a pas pu être créé."}
            {ready && `PDF, ${plural(statement.pages, "page")}, ${formatInteger(Math.max(1, Math.round(statement.file.size / 1024)))} Ko`}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4">
        <div className="min-w-0">
          <label htmlFor={id} className="font-medium">
            Avec la liste des transactions
          </label>
          <p id={`${id}-hint`} className="text-sm text-muted-foreground">
            {countLabel(count, null)}, avec {count > 1 ? "leurs descriptions" : "sa description"}
          </p>
        </div>
        <Switch id={id} aria-describedby={`${id}-hint`} checked={details} onCheckedChange={setDetails} />
      </div>

      <p className="text-sm text-muted-foreground">
        Le fichier est créé sur ton appareil, même sans connexion.{" "}
        {money.hidden
          ? "Tes montants sont masqués à l'écran, mais ils se liront dans le fichier."
          : "La personne à qui tu l'envoies verra tes montants."}
        {ios && canShare && " Pour le garder, choisis « Enregistrer dans Fichiers »."}
      </p>

      <div className="flex flex-col gap-2.5">
        {statement.status === "error" && (
          <Button variant="brand" size="xl" className="w-full" onClick={statement.retry}>
            Réessayer
          </Button>
        )}
        {statement.status !== "error" && canShare && (
          <Button variant="brand" size="xl" className="w-full" disabled={!ready} onClick={() => void share()}>
            <Share2 aria-hidden />
            Partager
          </Button>
        )}
        {statement.status !== "error" && !(ios && canShare) && (
          <Button
            variant={canShare ? "secondary" : "brand"}
            size={canShare ? "lg" : "xl"}
            className="w-full"
            disabled={!ready}
            onClick={() => save()}
          >
            <Download aria-hidden />
            Enregistrer
          </Button>
        )}
      </div>
    </div>
  );
}

/** « Partager mon bilan » : la période affichée, dans un PDF à garder ou à envoyer. */
export function ShareStatement({ period }: { period: Period }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <Button variant="outline" size="lg" className="w-full" onClick={() => setOpen(true)}>
        <Share2 aria-hidden />
        Partager mon bilan
      </Button>
      <SheetPanel open={open} onOpenChange={setOpen} title="Partager mon bilan" onOpenAutoFocus={(event) => event.preventDefault()}>
        <StatementPanel period={period} onDone={() => setOpen(false)} />
      </SheetPanel>
    </>
  );
}
