import { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, ArrowLeft, RotateCcw } from 'lucide-react';

interface Props {
  toolKey: string;
  toolName: string;
  onBack?: () => void;
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ToolErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false, message: '' };

  static getDerivedStateFromError(err: unknown): State {
    return {
      hasError: true,
      message: err instanceof Error ? err.message : 'Unexpected tool error',
    };
  }

  componentDidUpdate(prevProps: Props) {
    if (prevProps.toolKey !== this.props.toolKey && this.state.hasError) {
      this.setState({ hasError: false, message: '' });
    }
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('PaperDesk tool runtime error:', error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="py-12 px-4 text-center space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-amber-200 text-zinc-900 cat-tile mx-auto flex items-center justify-center">
            <AlertTriangle className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h2 className="text-base font-bold">
              {this.props.toolName} encountered an issue
            </h2>
            <p className="text-xs opacity-70 max-w-md mx-auto">
              {this.state.message}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => this.setState({ hasError: false, message: '' })}
              className="btn-primary inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold"
            >
              <RotateCcw className="w-3.5 h-3.5" /> Try Again
            </button>
            {this.props.onBack && (
              <button
                type="button"
                onClick={this.props.onBack}
                className="btn-paper inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[var(--surface)] text-xs font-semibold"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back to Tools
              </button>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
