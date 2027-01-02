import React, { useEffect, useRef } from "react";

export interface ModalDialogProps {
  isOpen: boolean;
  onClose?: () => void;
  dismissible?: boolean;
  ariaLabelledBy?: string;
  ariaLabel?: string;
  dialogClassName?: string;
  panelClassName?: string;
  children: React.ReactNode;
}

function isPointOutsideDialog(event: PointerEvent, dialog: HTMLDialogElement): boolean {
  const rect = dialog.getBoundingClientRect();
  return (
    event.clientX < rect.left ||
    event.clientX > rect.right ||
    event.clientY < rect.top ||
    event.clientY > rect.bottom
  );
}

/**
 * Reusable accessible modal dialog built on the native HTML `<dialog>` element
 * (Baseline Widely available).
 *
 * - Opened via `showModal()` for native top-layer rendering, inert background,
 *   focus containment, `Esc` dismissal, and focus restoration to the invoker.
 * - Uses `closedby="any"` / `"none"` progressively and includes a coordinate-based
 *   pointer fallback for browsers without `HTMLDialogElement.prototype.closedBy` (Safari).
 */
export default function ModalDialog({
  isOpen,
  onClose,
  dismissible = true,
  ariaLabelledBy,
  ariaLabel,
  dialogClassName = "w-full max-w-md",
  panelClassName = "",
  children,
}: ModalDialogProps) {
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const onCloseRef = useRef(onClose);
  const dismissibleRef = useRef(dismissible);
  const isOpenRef = useRef(isOpen);

  useEffect(() => {
    onCloseRef.current = onClose;
    dismissibleRef.current = dismissible;
    isOpenRef.current = isOpen;
  }, [onClose, dismissible, isOpen]);

  // Synchronize open/closed state with native top-layer modal lifecycle
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (isOpen) {
      if (!dialog.open) {
        dialog.showModal();
      }
    } else if (dialog.open) {
      dialog.close();
    }
  }, [isOpen]);

  // Native cancel, close, and Safari light-dismiss fallback handlers
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleCancel = (event: Event) => {
      event.preventDefault();
      if (dismissibleRef.current) {
        onCloseRef.current?.();
      }
    };

    const handleClose = () => {
      dialog.returnValue = "";
      if (isOpenRef.current) {
        if (dismissibleRef.current) {
          onCloseRef.current?.();
        } else {
          // If browser force-closed a non-dismissible dialog (e.g. forced password reset),
          // re-open it so required security flows cannot be bypassed via repeated Esc.
          queueMicrotask(() => {
            if (isOpenRef.current && !dialog.open) {
              dialog.showModal();
            }
          });
        }
      }
    };

    dialog.addEventListener("cancel", handleCancel);
    dialog.addEventListener("close", handleClose);

    // Fallback backdrop light-dismiss for browsers lacking `closedby` (e.g. Safari)
    const supportsClosedBy =
      typeof HTMLDialogElement !== "undefined" && "closedBy" in HTMLDialogElement.prototype;

    let pressedOutside = false;

    const handlePointerDown = (event: PointerEvent) => {
      if (!dismissibleRef.current) {
        pressedOutside = false;
        return;
      }
      pressedOutside = isPointOutsideDialog(event, dialog);
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (!dismissibleRef.current) {
        pressedOutside = false;
        return;
      }
      if (pressedOutside && isPointOutsideDialog(event, dialog)) {
        onCloseRef.current?.();
      }
      pressedOutside = false;
    };

    if (!supportsClosedBy) {
      dialog.addEventListener("pointerdown", handlePointerDown);
      dialog.addEventListener("pointerup", handlePointerUp);
    }

    return () => {
      dialog.removeEventListener("cancel", handleCancel);
      dialog.removeEventListener("close", handleClose);
      if (!supportsClosedBy) {
        dialog.removeEventListener("pointerdown", handlePointerDown);
        dialog.removeEventListener("pointerup", handlePointerUp);
      }
    };
  }, []);

  const closedByAttr = { closedby: dismissible ? "any" : "none" } as Record<string, string>;

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={ariaLabelledBy}
      aria-label={!ariaLabelledBy ? ariaLabel : undefined}
      className={`sikuat-dialog ${dialogClassName}`}
      {...closedByAttr}
    >
      {isOpen && (
        <div className={panelClassName}>
          {children}
        </div>
      )}
    </dialog>
  );
}
