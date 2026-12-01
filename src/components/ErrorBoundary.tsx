'use client';

/**
 * ErrorBoundary — captura erros de render em React Server/Client Components filhos.
 *
 * Error Boundaries SÃO classes React (hook equivalente não existe ainda).
 * Envolve seções críticas para evitar tela branca em toda a aplicação.
 *
 * Uso:
 *   <ErrorBoundary scope="painel-prestador">
 *     <ComponenteQuePodefBreak />
 *   </ErrorBoundary>
 */

import { Component, type ReactNode, type ErrorInfo } from 'react';
import { AlertTriangle } from 'lucide-react';
import { avisarErroNoNavegador } from '@/lib/observabilidade/avisar-navegador';

interface Props {
  children: ReactNode;
  /** Nome da seção — aparece no fallback e nos logs */
  scope?: string;
  /** Fallback customizado (substitui o padrão) */
  fallback?: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    // Logger estruturado — não expõe stack completa pro usuário, só loga server-side
    const scope = this.props.scope ?? 'desconhecido';
    if (process.env.NODE_ENV !== 'production') {
      console.error(`[ErrorBoundary:${scope}]`, error.message, info.componentStack?.slice(0, 300));
    } else {
      // Em prod o erro vai para o servidor (e dali ao GlitchTip); o console do navegador ninguém lê.
      avisarErroNoNavegador(error, scope);
    }
  }

  render() {
    if (this.state.hasError) {
      if (this.props.fallback) return this.props.fallback;

      return (
        <div className="flex min-h-[200px] flex-col items-center justify-center gap-3 rounded-2xl border border-red-100 bg-red-50 p-8 text-center">
          <AlertTriangle className="h-8 w-8 text-red-400" />
          <div>
            <p className="font-semibold text-red-700">Algo deu errado</p>
            <p className="mt-1 text-sm text-red-500">
              Esta seção encontrou um erro. Recarregue a página.
            </p>
          </div>
          <button
            onClick={() => this.setState({ hasError: false, message: '' })}
            className="mt-2 rounded-lg bg-red-100 px-4 py-2 text-sm font-medium text-red-700 hover:bg-red-200 transition"
          >
            Tentar novamente
          </button>
        </div>
      );
    }

    return this.props.children;
  }
}
