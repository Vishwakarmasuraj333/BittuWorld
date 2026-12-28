import React from 'react';

interface State {
  hasError: boolean;
  errorMsg: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  state: State = { hasError: false, errorMsg: '' };

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, errorMsg: error?.message || 'Unexpected rendering error' };
  }

  componentDidCatch(error: Error) {
    console.error('CITY LIFE 3D ErrorBoundary caught:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex h-full w-full items-center justify-center bg-slate-950 p-6 text-white">
          <div className="gta-glass max-w-md rounded-2xl border border-rose-500/60 p-6 text-center">
            <h1 className="font-display text-3xl font-bold text-rose-400">Graphics Recovery</h1>
            <p className="mt-2 text-xs text-slate-300">
              A rendering error interrupted the 3D scene. Your saved progress is safe.
            </p>
            <p className="mt-3 rounded-lg bg-slate-900/90 p-2 font-mono text-[11px] text-rose-300 break-words">
              {this.state.errorMsg}
            </p>
            <div className="mt-5 flex gap-2">
              <button
                type="button"
                onClick={() => window.location.reload()}
                className="gta-btn-accent flex-1 rounded-xl py-2.5 text-sm font-bold"
              >
                Reload Game
              </button>
              <button
                type="button"
                onClick={() => {
                  try {
                    localStorage.removeItem('city-life-3d-save-v1');
                  } catch {
                    /* ignore */
                  }
                  window.location.reload();
                }}
                className="gta-btn flex-1 rounded-xl py-2.5 text-sm font-bold text-slate-200"
              >
                Reset Save & Reload
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
