import { useEffect, useState } from "react";
import { createPortal } from "react-dom";

interface ModalPortalProps {
  children: React.ReactNode;
}

export function ModalPortal({ children }: ModalPortalProps) {
  const [portalElement, setPortalElement] = useState<HTMLElement | null>(null);

  useEffect(() => {
    // Look for existing portal container
    let element = document.getElementById("modal-portal");

    // Create if it doesn't exist
    if (!element) {
      element = document.createElement("div");
      element.id = "modal-portal";
      document.body.appendChild(element);
    }

    setPortalElement(element);

    // Cleanup
    return () => {
      if (element?.childNodes.length === 0) {
        element.remove();
      }
    };
  }, []);

  if (!portalElement) return null;

  return createPortal(children, portalElement);
}
