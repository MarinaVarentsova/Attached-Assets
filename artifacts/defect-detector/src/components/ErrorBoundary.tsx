import { Component, type ReactNode } from "react";

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, info: { componentStack: string }) {
    console.error("[ErrorBoundary] Render error caught:", error);
    console.error("[ErrorBoundary] Component stack:", info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-slate-900 flex items-center justify-center p-8">
          <div className="max-w-lg w-full border border-red-800 bg-red-950/30 p-6 space-y-4">
            <h1 className="font-mono text-red-400 text-lg font-bold uppercase tracking-wider">
              Ошибка приложения
            </h1>
            <p className="text-slate-300 text-sm font-mono">
              {this.state.error?.message ?? "Неизвестная ошибка"}
            </p>
            <button
              className="mt-4 px-4 py-2 bg-amber-600 hover:bg-amber-500 text-slate-900 font-bold font-mono text-xs uppercase tracking-wider"
              onClick={() => this.setState({ hasError: false, error: null })}
            >
              Попробовать снова
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
