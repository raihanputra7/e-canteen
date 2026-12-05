import { toast } from "sonner";

export function toastNetworkError(message: string, onRetry?: () => void) {
  toast.error(message, {
    action: onRetry
      ? {
          label: "Coba lagi",
          onClick: onRetry,
        }
      : undefined,
  });
}
