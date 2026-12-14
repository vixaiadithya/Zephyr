import { Component, Suspense } from "react";
import Alert from "./Alert";

export default class LazyPanel extends Component {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    const { label, className, children } = this.props;
    if (this.state.failed) {
      return (
        <div className={className}>
          <Alert>
            {label} unavailable. Reloading clears unsaved input and the selected location.
            <button type="button" className="btn mt-2 block" onClick={() => window.location.reload()}>
              Reload page
            </button>
          </Alert>
        </div>
      );
    }

    const placeholder = (
      <div className={`panel flex flex-col gap-3 ${className}`} role="status">
        <span className="text-sm text-muted">Loading {label}…</span>
        <div className="skeleton grow" />
      </div>
    );
    return <Suspense fallback={placeholder}>{children}</Suspense>;
  }
}
