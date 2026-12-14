import { AlertCircle, AlertTriangle } from "lucide-react";

export default function Alert({ children, onRetry, warning = false }) {
  const Icon = warning ? AlertTriangle : AlertCircle;
  const colors = warning ? "bg-warning-soft text-warning" : "bg-error-soft text-error";

  return (
    <div role="alert" className={`notice ${colors}`}>
      <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
      {onRetry && (
        <button type="button" className="ml-auto min-h-control min-w-control shrink-0 font-bold underline underline-offset-4" onClick={onRetry}>
          Retry
        </button>
      )}
    </div>
  );
}
