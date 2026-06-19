import { useEffect } from "react";

interface ToastProps {
  message: string;
  kind?: "ok" | "error" | "";
  onDismiss: () => void;
}

export function Toast({ message, kind = "", onDismiss }: ToastProps) {
  useEffect(() => {
    if (!message) return;
    const timer = setTimeout(onDismiss, 3500);
    return () => clearTimeout(timer);
  }, [message, onDismiss]);

  if (!message) return null;

  return (
    <div className={`console-toast show ${kind === "error" ? "error" : ""}`}>
      {message}
    </div>
  );
}
