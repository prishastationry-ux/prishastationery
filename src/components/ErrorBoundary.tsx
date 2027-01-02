import React, { Component, ErrorInfo, ReactNode } from 'react';

interface Props {
  children?: ReactNode;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  confirmReset: boolean;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      confirmReset: false
    };
  }

  public static getDerivedStateFromError(error: Error): Partial<State> {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("Uncaught error in ErrorBoundary:", error, errorInfo);
    this.setState({ error, errorInfo });
  }

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen bg-neutral-900 text-white flex items-center justify-center p-4">
          <div className="bg-neutral-800 border border-neutral-700 rounded-2xl p-6 max-w-xl w-full shadow-2xl space-y-4">
            <h2 className="text-xl font-black text-rose-400">⚠️ એપ્લિકેશનમાં ક્ષતિ (Runtime Error) આવી છે</h2>
            <p className="text-xs text-neutral-300 font-mono bg-neutral-900 p-3 rounded-xl overflow-auto max-h-40">
              {this.state.error && this.state.error.toString()}
            </p>
            {this.state.errorInfo?.componentStack && (
              <details className="text-[11px] text-neutral-400 bg-neutral-900/70 p-2.5 rounded-xl">
                <summary className="cursor-pointer font-bold text-neutral-300">ટેક્નિકલ વિગત (Component Stack)</summary>
                <pre className="mt-2 overflow-auto max-h-32 whitespace-pre-wrap font-mono text-[10px]">
                  {this.state.errorInfo.componentStack}
                </pre>
              </details>
            )}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="bg-blue-600 hover:bg-blue-700 text-white font-black py-2 px-4 rounded-xl text-xs cursor-pointer transition-all shadow"
              >
                🔄 પેજ રિફ્રેશ કરો (Reload)
              </button>
              {!this.state.confirmReset ? (
                <button
                  type="button"
                  onClick={() => this.setState({ confirmReset: true })}
                  className="bg-rose-600/20 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/40 font-black py-2 px-4 rounded-xl text-xs cursor-pointer transition-all"
                >
                  🧹 કેશ રીસેટ કરો (Clear Cache & Reload)
                </button>
              ) : (
                <div className="flex items-center gap-2 bg-rose-950/60 border border-rose-500/50 px-3 py-1.5 rounded-xl">
                  <span className="text-[11px] font-bold text-rose-200">લોકલ કેશ સાફ કરવો?</span>
                  <button
                    type="button"
                    onClick={() => {
                      localStorage.clear();
                      window.location.reload();
                    }}
                    className="bg-rose-600 hover:bg-rose-700 text-white font-black py-1 px-2.5 rounded-lg text-[11px] cursor-pointer"
                  >
                    હા, રીસેટ કરો
                  </button>
                  <button
                    type="button"
                    onClick={() => this.setState({ confirmReset: false })}
                    className="bg-neutral-700 hover:bg-neutral-600 text-white font-bold py-1 px-2.5 rounded-lg text-[11px] cursor-pointer"
                  >
                    રદ
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
