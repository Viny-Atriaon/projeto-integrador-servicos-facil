'use client';

import { Component, type ReactNode, type ErrorInfo } from 'react';
import { AlertTriangle } from 'lucide-react';

interface Props {
  children: ReactNode;
  /** Nome da seção (aparece no log) */
  section?: string;
  /** UI de fallback customizada */
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
}

/**
 * Error Boundary de seção — isola falhas de uma parte da UI
 * sem derrubar a aplicação inteira (diferente do error.tsx global,
 * que substitui a página toda).
 *
 * Uso:
 *   <SectionErrorBoundary section="Avaliações">
 *     <AvaliacoesList ... />
 *   </SectionErrorBoundary>
 */
export class SectionErrorBoundary extends Component<Props, State> {
  state: State = { hasError: false };

  static getDerivedStateFromError(): State {
    return { hasError: true };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error(`[SectionErrorBoundary${this.props.section ? `:${this.props.section}` : ''}]`, error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;
      return (
        <div className="rounded-xl border border-red-200 bg-red-50 p-6 text-center">
          <AlertTriangle className="mx-auto h-8 w-8 text-red-400" />
          <p className="mt-2 text-sm font-medium text-red-700">
            Não foi possível carregar {this.props.section ?? 'esta seção'}.
          </p>
          <button
            onClick={() => this.setState({ hasError: false })}
            className="mt-3 rounded-lg border border-red-300 px-3 py-1.5 text-xs font-bold text-red-700 hover:bg-red-100"
          >
            Tentar novamente
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}
