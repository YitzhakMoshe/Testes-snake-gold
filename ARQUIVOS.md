# 📁 Estrutura de Arquivos do Projeto

## 📂 Raiz do Projeto

| Arquivo | Descrição |
|---------|-----------|
| `README.md` | Documentação principal completa |
| `QUICK_START.md` | Guia rápido para início (5 minutos) |
| `CHANGELOG.md` | Histórico de versões e mudanças |
| `CONTRIBUTING.md` | Guia de contribuição |
| `LICENSE` | Licença MIT + aviso legal |
| `setup.sh` | Script de instalação automática |
| `.gitignore` | Arquivos ignorados pelo Git |
| `docker-compose.yml` | Configuração Docker |
| `PROJECT_STRUCTURE.txt` | Lista de arquivos |

## 🔧 Backend (`/backend`)

| Arquivo/Pasta | Descrição |
|---------------|-----------|
| `server.js` | Servidor Express principal |
| `package.json` | Dependências e scripts |
| `.env.example` | Template de variáveis de ambiente |
| `Dockerfile` | Configuração Docker do backend |
| **middleware/** | |
| `├─ auth.js` | Middleware JWT de autenticação |
| `└─ rateLimit.js` | Rate limiting para eventos |
| **prisma/** | |
| `├─ schema.prisma` | Schema do banco de dados |
| `└─ seed.js` | Script para popular banco |

## 🎨 Frontend (`/frontend`)

| Arquivo/Pasta | Descrição |
|---------------|-----------|
| `index.html` | Página principal do jogo |
| `package.json` | Scripts para servir o frontend |
| **css/** | |
| `└─ style.css` | Estilos modernos do jogo (9KB) |
| **js/** | |
| `└─ app.js` | Lógica do jogo + API calls (12KB) |
| **assets/** | (pasta para imagens/sons futuros) |

## 📚 Documentação (`/docs`)

| Arquivo | Descrição |
|---------|-----------|
| `API.md` | Documentação completa da API REST |
| `DEPLOY.md` | Guia de deploy em produção (VPS, Docker, etc) |

## 🗂️ Tamanho dos Arquivos

```
Total: ~60KB (sem node_modules)

Backend:  18KB
Frontend: 21KB
Docs:     20KB
Config:   ~1KB
```

## 📦 Após `npm install`

```
backend/node_modules/  ~50MB
frontend/              ~21KB (não requer node_modules)
```

## 🚀 Arquivos Principais para Deploy

### Produção Mínima
```
backend/
├── server.js
├── middleware/
├── prisma/
├── package.json
└── .env (configurado)

frontend/
├── index.html
├── css/
└── js/
```

### Desenvolvimento
Todos os arquivos + documentação

## 📝 Ordem de Leitura Recomendada

1. **QUICK_START.md** - Para começar rápido
2. **README.md** - Documentação completa
3. **docs/API.md** - Se for consumir a API
4. **docs/DEPLOY.md** - Antes de ir para produção
5. **CONTRIBUTING.md** - Se for contribuir

## 🔐 Arquivos Sensíveis (NÃO comitar)

```
backend/.env           # Variáveis de ambiente
backend/*.db          # Banco SQLite local
backend/node_modules/ # Dependências
```

Estes arquivos estão em `.gitignore` e não devem ser versionados!
