import { cn } from "@/lib/utils";

/** Micro plein, comme celui des notes vocales des messageries. */
export function VoiceMic({ className = "size-6" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={cn("fill-current", className)} aria-hidden>
      <rect x="8" y="2" width="8" height="13" rx="4" />
      <path d="M5.5 10a1 1 0 0 1 1 1 5.5 5.5 0 0 0 11 0 1 1 0 1 1 2 0 7.5 7.5 0 0 1-6.5 7.43V21a1 1 0 1 1-2 0v-2.57A7.5 7.5 0 0 1 4.5 11a1 1 0 0 1 1-1Z" />
    </svg>
  );
}
