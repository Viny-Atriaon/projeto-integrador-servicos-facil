#!/usr/bin/env bash
# =====================================================================
# Setup script — primeira vez instalando o projeto
# =====================================================================

set -e

echo "🚀 ServiçosFácil — Setup inicial"
echo "================================"

# Verifica Node
if ! command -v node &> /dev/null; then
  echo "❌ Node.js não encontrado. Instale Node 20+ em https://nodejs.org"
  exit 1
fi

NODE_VERSION=$(node -v | cut -d 'v' -f 2 | cut -d '.' -f 1)
if [ "$NODE_VERSION" -lt 20 ]; then
  echo "❌ Node $NODE_VERSION detectado. Precisa ser 20+."
  exit 1
fi

echo "✅ Node $(node -v)"

# Instala dependências
echo ""
echo "📦 Instalando dependências..."
npm install

# Verifica .env.local
if [ ! -f .env.local ]; then
  echo ""
  echo "📝 Criando .env.local a partir do exemplo..."
  cp .env.example .env.local
  echo "⚠️  Edite .env.local com suas credenciais antes de rodar 'npm run dev'"
fi

# Verifica supabase CLI
if ! command -v supabase &> /dev/null; then
  echo ""
  echo "📦 Instalando Supabase CLI..."
  npm install -g supabase
fi

echo ""
echo "✅ Setup concluído!"
echo ""
echo "Próximos passos:"
echo "  1. Edite .env.local com suas credenciais Supabase"
echo "  2. Rode: npm run dev"
echo "  3. Acesse: http://localhost:3000"
echo ""
echo "Leia README.md e docs/DESENVOLVIMENTO.md para mais info."
