/**
 * Avisa o servidor de um erro que aconteceu no navegador. O servidor repassa ao
 * GlitchTip; aqui não vai nenhum segredo. Silencioso de propósito: se o aviso falhar, a tela de erro
 * continua funcionando.
 */
export function avisarErroNoNavegador(erro: Error & { digest?: string }, escopo = 'pagina'): void {
  try {
    const corpo = JSON.stringify({
      mensagem: String(erro.message ?? '').slice(0, 500),
      stack: String(erro.stack ?? '').slice(0, 4000),
      digest: erro.digest?.slice(0, 100),
      escopo: escopo.slice(0, 60),
      url: window.location.pathname.slice(0, 500),
    });
    fetch('/api/telemetria/erro', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: corpo,
      keepalive: true,
    }).catch(() => {});
  } catch {
    // sem window (render no servidor) ou JSON impossível: nada a fazer
  }
}
