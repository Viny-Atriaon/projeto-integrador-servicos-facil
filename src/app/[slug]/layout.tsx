/**
 * Layout do microsite — standalone, SEM header/footer do portal.
 * É o "site próprio" do prestador.
 */
import { ErrorBoundary } from '@/components/ErrorBoundary';

export default function MicrositeLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen">
      <ErrorBoundary scope="microsite">
        {children}
      </ErrorBoundary>
    </div>
  );
}
