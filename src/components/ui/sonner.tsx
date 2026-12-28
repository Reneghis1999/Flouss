"use client"

import {
  CircleCheckIcon,
  InfoIcon,
  Loader2Icon,
  OctagonXIcon,
  TriangleAlertIcon,
} from "lucide-react"
import { Toaster as Sonner, type ToasterProps } from "sonner"

import { useThemePreference } from "@/hooks/use-theme"

const Toaster = ({ ...props }: ToasterProps) => {
  const theme = useThemePreference()

  return (
    <Sonner
      theme={theme}
      // En haut : le bas de l'écran appartient à la navigation et au formulaire.
      position="top-center"
      offset={{ top: "max(16px, env(safe-area-inset-top))" }}
      mobileOffset={{ top: "max(12px, env(safe-area-inset-top))" }}
      containerAriaLabel="Notifications"
      toastOptions={{ classNames: { toast: "text-[0.9375rem]!", actionButton: "h-9! rounded-lg! px-3! text-sm! font-semibold!" } }}
      className="toaster group"
      icons={{
        success: <CircleCheckIcon className="size-4" />,
        info: <InfoIcon className="size-4" />,
        warning: <TriangleAlertIcon className="size-4" />,
        error: <OctagonXIcon className="size-4" />,
        loading: <Loader2Icon className="size-4 animate-spin" />,
      }}
      style={
        {
          "--normal-bg": "var(--popover)",
          "--normal-text": "var(--popover-foreground)",
          "--normal-border": "var(--border)",
          "--border-radius": "var(--radius)",
        } as React.CSSProperties
      }
      {...props}
    />
  )
}

export { Toaster }
