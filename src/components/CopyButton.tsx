import { useEffect, useRef, useState } from "react";
import { Check, Copy, AlertCircle } from "lucide-react";

interface CopyButtonProps {
  text: string;
  label?: string;
  copiedLabel?: string;
  ariaLabel?: string;
  className?: string;
  iconClassName?: string;
}

function fallbackCopyText(text: string): boolean {
  const previousFocus = document.activeElement as HTMLElement | null;
  const textarea = document.createElement("textarea");
  textarea.value = text;
  textarea.setAttribute("readonly", "");
  textarea.style.cssText = "position:fixed;inset-block-start:0;opacity:0";
  document.body.append(textarea);
  textarea.select();
  try {
    return document.execCommand("copy");
  } catch {
    return false;
  } finally {
    textarea.remove();
    previousFocus?.focus({ preventScroll: true });
  }
}

/**
 * Accessible copy-to-clipboard button following Modern Web Guidance (`copy-button`):
 * - Uses Baseline Widely available Async Clipboard API with safe error handling.
 * - Keeps status live region outside the button so screen readers announce copy outcomes.
 * - Never disables the button during feedback so focus is preserved and retries work.
 */
export default function CopyButton({
  text,
  label = "Salin",
  copiedLabel = "Tersalin",
  ariaLabel,
  className = "inline-flex items-center gap-1 text-indigo-600 hover:text-indigo-800 p-1 cursor-pointer font-bold text-xs",
  iconClassName = "w-3.5 h-3.5",
}: CopyButtonProps) {
  const [status, setStatus] = useState<"idle" | "copied" | "failed">("idle");
  const [liveMessage, setLiveMessage] = useState("");
  const timerRef = useRef<number | null>(null);
  const lastAnnouncementRef = useRef("");

  useEffect(() => {
    return () => {
      if (timerRef.current !== null) {
        window.clearTimeout(timerRef.current);
      }
    };
  }, []);

  const announce = (nextStatus: "copied" | "failed") => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
    }

    let message =
      nextStatus === "copied" ? "Teks berhasil disalin ke clipboard" : "Gagal menyalin teks";
    if (message === lastAnnouncementRef.current) {
      message += "\u00A0";
    }
    lastAnnouncementRef.current = message;

    setStatus(nextStatus);
    setLiveMessage(message);

    timerRef.current = window.setTimeout(() => {
      setStatus("idle");
      setLiveMessage("");
      timerRef.current = null;
    }, 2000);
  };

  const handleCopy = async () => {
    if (!text) return;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        announce("copied");
        return;
      }
      if (fallbackCopyText(text)) {
        announce("copied");
        return;
      }
      announce("failed");
    } catch {
      if (fallbackCopyText(text)) {
        announce("copied");
      } else {
        announce("failed");
      }
    }
  };

  return (
    <span className="inline-flex items-center">
      <button
        type="button"
        onClick={handleCopy}
        aria-label={ariaLabel}
        className={className}
      >
        {status === "copied" ? (
          <>
            <Check className={`${iconClassName} text-emerald-600`} aria-hidden="true" />
            <span>{copiedLabel}</span>
          </>
        ) : status === "failed" ? (
          <>
            <AlertCircle className={`${iconClassName} text-rose-500`} aria-hidden="true" />
            <span>Gagal</span>
          </>
        ) : (
          <>
            <Copy className={iconClassName} aria-hidden="true" />
            {label && <span>{label}</span>}
          </>
        )}
      </button>
      <span role="status" className="visually-hidden">
        {liveMessage}
      </span>
    </span>
  );
}
