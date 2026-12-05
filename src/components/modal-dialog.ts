import { useEffect, type RefObject } from "react";
import { pauseSmoothScroll } from "@/components/motion/smooth-scroll";

/**
 * Opens a native modal `<dialog>` while `open` is true and locks page scroll
 * behind it, including smooth scrolling. Escape and backdrop clicks close it
 * through the dialog's own `close` event, and the browser returns focus to
 * the control that opened it. Give the dialog `data-lenis-prevent` so its
 * own content still scrolls.
 */
export function useModalDialog(
  dialogRef: RefObject<HTMLDialogElement | null>,
  open: boolean,
): void {
  useEffect(() => (open ? pauseSmoothScroll() : undefined), [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [dialogRef, open]);
}
