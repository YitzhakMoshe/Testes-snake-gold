#!/bin/bash

# Script de setup automático do Street Snake
# Execute com: bash setup.sh

set -e

echo "🐍 Street Snake - Setup Automático"
echo "==================================="
echo ""

# Cores para output
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m' # No Color

# Verificar Node.js
echo -e "${YELLOW}Verificando Node.js...${NC}"
if ! command -v node &> /dev/null; then
    echo -e "${RED}❌ Node.js não encontrado. Por favor, instale Node.js 18+ primeiro.${NC}"
    echo "Download: https://nodejs.org/"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 18 ]; then
    echo -e "${RED}❌ Node.js 18+ é necessário. Versão atual: $(node -v)${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Node.js $(node -v) encontrado${NC}"
echo ""

# Escolher banco de dados
echo -e "${YELLOW}Escolha o banco de dados:${NC}"
echo "1) SQLite (recomendado para desenvolvimento)"
echo "2) PostgreSQL (recomendado para produção)"
read -p "Opção (1 ou 2): " DB_CHOICE

if [ "$DB_CHOICE" = "1" ]; then
    DB_PROVIDER="sqlite"
    DB_URL="file:./dev.db"
    echo -e "${GREEN}✅ SQLite selecionado${NC}"
elif [ "$DB_CHOICE" = "2" ]; then
    DB_PROVIDER="postgresql"
    read -p "PostgreSQL URL (ex: postgresql://user:pass@localhost:5432/db): " DB_URL
    echo -e "${GREEN}✅ PostgreSQL selecionado${NC}"
else
    echo -e "${RED}❌ Opção inválida${NC}"
    exit 1
fi
echo ""

# Gerar JWT Secret
echo -e "${YELLOW}Gerando JWT Secret...${NC}"
if command -v openssl &> /dev/null; then
    JWT_SECRET=$(openssl rand -base64 32)
    echo -e "${GREEN}✅ JWT Secret gerado${NC}"
else
    JWT_SECRET="dev_secret_$(date +%s)_change_in_production"
    echo -e "${YELLOW}⚠️  OpenSSL não encontrado. Usando secret temporário.${NC}"
fi
echo ""

# Setup Backend
echo -e "${YELLOW}📦 Instalando dependências do backend...${NC}"
cd backend
npm install
echo -e "${GREEN}✅ Dependências do backend instaladas${NC}"
echo ""

# Criar .env
echo -e "${YELLOW}⚙️  Criando arquivo .env...${NC}"
cat > .env << EOF
# Database
DATABASE_PROVIDER="${DB_PROVIDER}"
DATABASE_URL="${DB_URL}"

# JWT
JWT_SECRET="${JWT_SECRET}"

# Server
PORT=3001
NODE_ENV="development"

# Game Settings
CONVERSION_RATE=200
DAILY_CAP=50
EOF
echo -e "${GREEN}✅ Arquivo .env criado${NC}"
echo ""

# Configurar Prisma
echo -e "${YELLOW}🗄️  Configurando banco de dados...${NC}"
npx prisma generate
npx prisma db push
echo -e "${GREEN}✅ Banco de dados configurado${NC}"
echo ""

# Seed (opcional)
read -p "Deseja popular o banco com dados de teste? (s/n): " SEED_CHOICE
if [ "$SEED_CHOICE" = "s" ] || [ "$SEED_CHOICE" = "S" ]; then
    echo -e "${YELLOW}🌱 Populando banco de dados...${NC}"
    npm run db:seed
    echo -e "${GREEN}✅ Banco populado com sucesso${NC}"
    echo -e "${YELLOW}📝 Usuários de teste:${NC}"
    echo "   Email: jogador1@example.com até jogador5@example.com"
    echo "   Senha: senha123"
else
    echo -e "${YELLOW}⏭️  Pulando seed${NC}"
fi
echo ""

cd ..

# Setup Frontend (opcional)
read -p "Deseja instalar dependências do frontend? (s/n): " FRONTEND_CHOICE
if [ "$FRONTEND_CHOICE" = "s" ] || [ "$FRONTEND_CHOICE" = "S" ]; then
    echo -e "${YELLOW}📦 Instalando dependências do frontend...${NC}"
    cd frontend
    npm install 2>/dev/null || echo -e "${YELLOW}⚠️  package.json não requer instalação${NC}"
    cd ..
    echo -e "${GREEN}✅ Frontend configurado${NC}"
fi
echo ""

# Docker (opcional)
if command -v docker &> /dev/null && [ "$DB_CHOICE" = "2" ]; then
    read -p "Deseja iniciar PostgreSQL via Docker? (s/n): " DOCKER_CHOICE
    if [ "$DOCKER_CHOICE" = "s" ] || [ "$DOCKER_CHOICE" = "S" ]; then
        echo -e "${YELLOW}🐳 Iniciando PostgreSQL no Docker...${NC}"
        docker-compose up -d postgres
        echo -e "${GREEN}✅ PostgreSQL rodando no Docker${NC}"
        echo -e "${YELLOW}⏳ Aguardando banco ficar pronto...${NC}"
        sleep 5
    fi
fi
echo ""

# Resumo
echo -e "${GREEN}╔════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║   ✅ Setup Concluído com Sucesso!     ║${NC}"
echo -e "${GREEN}╚════════════════════════════════════════╝${NC}"
echo ""
echo -e "${YELLOW}📋 Próximos passos:${NC}"
echo ""
echo "1️⃣  Iniciar o backend:"
echo "   cd backend && npm start"
echo ""
echo "2️⃣  Iniciar o frontend (em outro terminal):"
echo "   cd frontend && npm start"
echo "   Ou use Live Server no VS Code"
echo ""
echo "3️⃣  Acessar o jogo:"
echo "   Backend: http://localhost:3001"
echo "   Frontend: http://localhost:3000"
echo ""
echo -e "${YELLOW}📚 Documentação:${NC}"
echo "   README.md - Instruções completas"
echo "   docs/API.md - Documentação da API"
echo "   docs/DEPLOY.md - Guia de deploy"
echo ""
echo -e "${GREEN}Divirta-se jogando Street Snake! 🐍🎮${NC}"
