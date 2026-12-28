import { toast } from "sonner";
import { UserError, toUserMessage } from "@/database/errors";

/** Exécute une écriture locale et montre un message clair si elle échoue. Renvoie `true` si elle a réussi. */
export async function attempt(action: () => Promise<unknown>): Promise<boolean> {
  try {
    await action();
    return true;
  } catch (error) {
    // Une saisie refusée est un cas normal ; le reste mérite une trace pour le diagnostic.
    if (!(error instanceof UserError)) console.error(error);
    toast.error(toUserMessage(error));
    return false;
  }
}
