import { useEffect, useRef, useState } from "react";
import { Download, Loader2 } from "lucide-react";
import { api } from "../api/client";
import Alert from "./Alert";

export default function ExportControls({ request, disabled }) {
  const [pending, setPending] = useState("");
  const [error, setError] = useState(null);
  const [filename, setFilename] = useState("");
  const download = useRef(null);
  const scope = request ? "this request" : "all requests";

  useEffect(() => () => download.current?.abort(), []);

  async function startDownload(format) {
    if (download.current || disabled) return;
    download.current = new AbortController();
    const { signal } = download.current;
    setPending(format);
    setFilename("");
    setError(null);
    try {
      const file = await api.exportFile(format, request?.id, signal);
      if (signal.aborted) return;
      const tag = request ? `${request.request_type}-${request.id.slice(0, 8)}` : "all";
      const stamp = new Date().toISOString().slice(0, 19).replaceAll(":", "-");
      const link = document.createElement("a");
      link.download = `zephyr-${tag}-${stamp}Z.${format}`;
      const url = URL.createObjectURL(file);
      link.href = url;
      try {
        link.click();
        setFilename(link.download);
      } finally {
        setTimeout(() => URL.revokeObjectURL(url), 30000);
      }
    } catch (err) {
      if (!signal.aborted) setError({ format, message: err.message });
    } finally {
      download.current = null;
      if (!signal.aborted) setPending("");
    }
  }

  return (
    <div className="min-w-0 space-y-2 max-sm:w-full">
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-label font-medium text-secondary">{request ? "Export request" : "Export all"}</span>
        <div className="grid grow grid-cols-3 gap-1.5 sm:flex sm:grow-0">
          {["json", "csv", "pdf"].map((format) => (
            <button
              key={format}
              type="button"
              aria-label={`Export ${scope} as ${format.toUpperCase()}`}
              disabled={disabled || Boolean(pending)}
              onClick={() => startDownload(format)}
              className="btn gap-1 px-1 text-label sm:gap-1.5 uppercase sm:px-3"
            >
              {pending === format ? (
                <Loader2 aria-hidden="true" className="h-4 w-4 motion-safe:animate-spin" />
              ) : <Download aria-hidden="true" className="h-4 w-4 max-[360px]:hidden" />}
              {format}
            </button>
          ))}
        </div>
      </div>
      {error && <Alert onRetry={() => startDownload(error.format)}>{error.message}</Alert>}
      <div role="status" className="text-label text-success empty:hidden">
        {pending && `Preparing ${pending.toUpperCase()}…`}
        {filename && `Download started for ${filename}`}
      </div>
    </div>
  );
}
