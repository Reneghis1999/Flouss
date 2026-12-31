"use client";

import { FileDown, FileSpreadsheet, FileUp } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/common/confirm-dialog";
import { attempt } from "@/components/common/notify";
import { SheetPanel } from "@/components/common/sheet-panel";
import { Button } from "@/components/ui/button";
import { useAppData } from "@/hooks/use-app-data";
import { readStorageStatus, type StorageStatus } from "@/pwa/storage";
import { createBackup, importBackup, parseBackup, toCSV, type Backup, type ImportMode, type ImportResult } from "@/services/backup";
import { backupFileName, deliverFile } from "@/services/files";
import { saveSettings } from "@/services/settings";
import { countLabel } from "@/lib/transaction-types";
import { formatTimestamp } from "@/utils/dates";
import { plural } from "@/utils/text";
import { Section } from "./section";

const action = "w-full justify-start gap-3 max-[359px]:gap-2 max-[359px]:px-3 max-[359px]:has-[>svg]:px-3";

function importSummary({ added, updated, unchanged, savings }: ImportResult, mode: ImportMode) {
  const moves = savings ? plural(savings, "mouvement d'épargne", "mouvements d'épargne") : "";
  if (mode === "replace") return `Sauvegarde restaurée : ${plural(added, "transaction")}${moves && ` et ${moves}`}.`;
  if (!added && !updated && !savings) return "Tout était déjà là, rien n'a changé.";
  return [
    `${plural(added, "transaction ajoutée", "transactions ajoutées")}`,
    updated && `${plural(updated, "mise à jour", "mises à jour")}`,
    unchanged && `${plural(unchanged, "déjà présente", "déjà présentes")}`,
    moves,
  ]
    .filter(Boolean)
    .join(", ")
    .concat(".");
}

function ImportSheet({ backup, open, onClose }: { backup: Backup; open: boolean; onClose: () => void }) {
  const { transactions } = useAppData();
  const [confirming, setConfirming] = useState(false);
  const { data, exportedAt } = backup;
  const exported = Date.parse(exportedAt);
  const incomes = data.transactions.filter((t) => t.type === "income").length;

  async function run(mode: ImportMode) {
    const done = await attempt(async () => {
      toast.success(importSummary(await importBackup(backup, mode), mode));
    });
    if (done) onClose();
  }

  return (
    <SheetPanel
      open={open}
      onOpenChange={(next) => !next && onClose()}
      title="Restaurer cette sauvegarde"
      onOpenAutoFocus={(event) => event.preventDefault()}
    >
      <p className="rounded-xl bg-secondary p-4">
        <span className="font-semibold">{plural(data.transactions.length, "transaction")}</span> (
        {countLabel(incomes, "income")}, {countLabel(data.transactions.length - incomes, "expense")}),{" "}
        {plural(data.categories.length, "catégorie")}
        {data.budgets.length > 0 && `, ${plural(data.budgets.length, "budget")}`}
        {data.savingsGoals.length > 0 && `, ${plural(data.savingsGoals.length, "objectif d'épargne", "objectifs d'épargne")}`}
        {!Number.isNaN(exported) && `. Exportées le ${formatTimestamp(exported)}`}. Le fichier est complet et lisible.
      </p>
      <div className="mt-5 space-y-5">
        <div>
          <Button size="lg" className="w-full" onClick={() => void run("merge")}>
            Ajouter à mes données
          </Button>
          <p className="mt-1.5 text-sm text-muted-foreground">
            Garde ce que tu as déjà et ajoute ce qui manque. Si une transaction existe des deux côtés, la version la plus récente gagne.
          </p>
        </div>
        <div>
          <Button variant="secondary" size="lg" className="w-full" onClick={() => setConfirming(true)}>
            Remplacer mes données
          </Button>
          <p className="mt-1.5 text-sm text-muted-foreground">Efface les revenus, dépenses, budgets, épargne et catégories actuels, puis repart du fichier.</p>
        </div>
      </div>
      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Remplacer toutes tes données ?"
        description={`${plural(transactions.length, "transaction actuelle", "transactions actuelles")} ${transactions.length < 2 ? "sera effacée et remplacée" : "seront effacées et remplacées"} par le contenu du fichier, comme tes budgets, ton épargne et tes catégories. Exporte d'abord une sauvegarde si tu veux pouvoir revenir en arrière.`}
        confirmLabel="Remplacer"
        onConfirm={() => void run("replace")}
      />
    </SheetPanel>
  );
}

export function BackupSection() {
  const { transactions, categoryMap, settings } = useAppData();
  const input = useRef<HTMLInputElement>(null);
  const [pendingImport, setPendingImport] = useState<{ key: number; backup: Backup; open: boolean } | null>(null);
  const [storage, setStorage] = useState<StorageStatus | null>(null);

  useEffect(() => {
    let active = true;
    void readStorageStatus().then((status) => active && setStorage(status));
    return () => {
      active = false;
    };
  }, []);

  async function exportJSON() {
    await attempt(async () => {
      const backup = await createBackup(settings);
      const delivered = await deliverFile(backupFileName("json"), JSON.stringify(backup, null, 2), "application/json");
      if (!delivered) return;
      await saveSettings({ lastBackupAt: Date.now() });
      toast.success(`Sauvegarde créée : ${plural(backup.data.transactions.length, "transaction")}.`);
    });
  }

  async function exportCSV() {
    await attempt(async () => {
      const csv = toCSV(transactions, categoryMap, settings.currency);
      if (await deliverFile(backupFileName("csv"), csv, "text/csv;charset=utf-8")) {
        toast.success(`${plural(transactions.length, "transaction exportée", "transactions exportées")} pour tableur.`);
      }
    });
  }

  async function readFile(file: File) {
    await attempt(async () => {
      const backup = parseBackup(await file.text());
      setPendingImport((current) => ({ key: (current?.key ?? 0) + 1, backup, open: true }));
    });
  }

  return (
    <Section
      id="sauvegarde"
      title="Sauvegarde"
      description="Tes données vivent uniquement sur cet appareil. Il n'y a pas de synchronisation : pour changer de téléphone ou te protéger d'une perte, exporte un fichier et garde-le ailleurs."
    >
      <p className="pb-3">
        <span className="text-muted-foreground">Dernière sauvegarde : </span>
        <span className="font-medium">{settings.lastBackupAt ? formatTimestamp(settings.lastBackupAt) : "jamais"}</span>
      </p>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <Button variant="secondary" size="lg" className={action} onClick={() => void exportJSON()}>
          <FileDown aria-hidden />
          Exporter une sauvegarde
        </Button>
        <Button variant="secondary" size="lg" className={action} onClick={() => input.current?.click()}>
          <FileUp aria-hidden />
          Importer une sauvegarde
        </Button>
        <Button variant="secondary" size="lg" className={action} disabled={!transactions.length} onClick={() => void exportCSV()}>
          <FileSpreadsheet aria-hidden />
          Exporter pour tableur (CSV)
        </Button>
      </div>
      <input
        ref={input}
        type="file"
        accept=".json,application/json"
        aria-label="Fichier de sauvegarde à importer"
        className="hidden"
        onChange={(event) => {
          const file = event.target.files?.[0];
          // Permet de choisir deux fois de suite le même fichier.
          event.target.value = "";
          if (file) void readFile(file);
        }}
      />
      {storage && (
        <p className="mt-4 text-sm text-muted-foreground">
          {storage.persisted
            ? "Le navigateur s'est engagé à ne pas effacer ces données quand l'appareil manque de place."
            : "Si l'appareil manque de place, le navigateur peut effacer ces données. Installer l'application réduit ce risque ; seule une sauvegarde te protège vraiment."}
        </p>
      )}
      {pendingImport && (
        <ImportSheet
          key={pendingImport.key}
          backup={pendingImport.backup}
          open={pendingImport.open}
          onClose={() => setPendingImport((current) => current && { ...current, open: false })}
        />
      )}
    </Section>
  );
}
