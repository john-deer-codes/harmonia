// components/notifications/SharedDraftLoaded.tsx
import React, { useState, useEffect } from "react";
import { X } from "lucide-react";

interface SharedDraftLoadedProps {
  isVisible: boolean;
  onDismiss: () => void;
}

export default function SharedDraftLoaded({
  isVisible,
  onDismiss,
}: SharedDraftLoadedProps) {
  const [isShown, setIsShown] = useState(isVisible);

  useEffect(() => {
    if (isVisible) {
      setIsShown(true);
      // Auto-dismiss after 5 seconds
      const timer = setTimeout(() => {
        setIsShown(false);
        onDismiss();
      }, 5000);

      return () => clearTimeout(timer);
    }
  }, [isVisible, onDismiss]);

  if (!isShown) return null;

  return (
    <div className="fixed bottom-6 right-6 bg-blue-500 text-white px-4 py-3 rounded-lg shadow-lg max-w-md">
      <div className="flex items-center justify-between">
        <div className="flex items-center">
          <span className="mr-2">✓</span>
          <p>
            Shared draft loaded successfully! It's now available as a draft for
            you to edit.
          </p>
        </div>
        <button
          onClick={() => {
            setIsShown(false);
            onDismiss();
          }}
          className="ml-2"
        >
          <X size={16} />
        </button>
      </div>
    </div>
  );
}
