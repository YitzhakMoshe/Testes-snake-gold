import express from 'express';
import cors from 'cors';
import morgan from 'morgan';
import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import { PrismaClient } from '@prisma/client';
import authMiddleware from './middleware/auth.js';
import rateLimitEvents from './middleware/rateLimit.js';

const prisma = new PrismaClient();
const app = express();

const JWT_SECRET = process.env.JWT_SECRET || 'dev_secret';
const PORT = process.env.PORT || 3001;
const CONVERSION_RATE = 200; // 200 pontos = R$1
const DAILY_CAP = 50;        // teto diário em reais

app.use(cors());
app.use(express.json());
app.use(morgan('dev'));

const todayStr = () => new Date().toISOString().slice(0, 10);
const moneyFromPoints = (points) => points / CONVERSION_RATE;

// Health check
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// Auth
app.post('/api/auth/signup', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    if (!email || !password) {
      return res.status(400).json({ error: 'Email e senha obrigatórios' });
    }

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return res.status(409).json({ error: 'Email já cadastrado' });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({ 
      data: { email, passwordHash } 
    });
    
    const token = jwt.sign(
      { id: user.id, email: user.email }, 
      JWT_SECRET, 
      { expiresIn: '7d' }
    );
    
    res.json({ token, user: { id: user.id, email: user.email } });
  } catch (error) {
    console.error('Signup error:', error);
    res.status(500).json({ error: 'Erro ao criar conta' });
  }
});

app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body || {};
    const user = await prisma.user.findUnique({ where: { email } });
    
    if (!user) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
      return res.status(401).json({ error: 'Credenciais inválidas' });
    }

    const token = jwt.sign(
      { id: user.id, email: user.email }, 
      JWT_SECRET, 
      { expiresIn: '7d' }
    );
    
    res.json({ token, user: { id: user.id, email: user.email } });
  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({ error: 'Erro ao fazer login' });
  }
});

app.get('/api/me', authMiddleware(JWT_SECRET), async (req, res) => {
  try {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      select: { id: true, email: true, createdAt: true }
    });
    res.json({ user });
  } catch (error) {
    console.error('Get user error:', error);
    res.status(500).json({ error: 'Erro ao buscar usuário' });
  }
});

// Ledger diário
app.get('/api/ledger/daily', authMiddleware(JWT_SECRET), async (req, res) => {
  try {
    const date = todayStr();
    const ledger = await prisma.ledgerDay.findFirst({ 
      where: { userId: req.user.id, date } 
    });
    res.json({ total: ledger?.total ?? 0, cap: DAILY_CAP });
  } catch (error) {
    console.error('Ledger error:', error);
    res.status(500).json({ error: 'Erro ao buscar saldo diário' });
  }
});

// Sessão
app.post('/api/session/start', authMiddleware(JWT_SECRET), async (req, res) => {
  try {
    const session = await prisma.session.create({
      data: { 
        userId: req.user.id, 
        status: 'active', 
        sessionPoints: 0, 
        sessionMoney: 0 
      }
    });
    
    const date = todayStr();
    const ledger = await prisma.ledgerDay.findFirst({ 
      where: { userId: req.user.id, date } 
    });
    const dailyTotal = ledger?.total ?? 0;
    
    res.json({ 
      sessionId: session.id, 
      dailyTotal, 
      dailyCap: DAILY_CAP 
    });
  } catch (error) {
    console.error('Session start error:', error);
    res.status(500).json({ error: 'Erro ao iniciar sessão' });
  }
});

app.post('/api/session/event', authMiddleware(JWT_SECRET), rateLimitEvents(), async (req, res) => {
  try {
    const { sessionId, type, amount } = req.body || {};
    
    if (type !== 'POINT' || typeof amount !== 'number' || amount <= 0) {
      return res.status(400).json({ error: 'Evento inválido' });
    }

    const session = await prisma.session.findUnique({ where: { id: sessionId } });
    if (!session || session.userId !== req.user.id || session.status !== 'active') {
      return res.status(400).json({ error: 'Sessão inválida' });
    }

    const date = todayStr();
    const ledger = await prisma.ledgerDay.findFirst({ 
      where: { userId: req.user.id, date } 
    });
    const dailyTotal = ledger?.total ?? 0;
    const maxRemaining = Math.max(DAILY_CAP - dailyTotal, 0);

    const newPoints = session.sessionPoints + amount;
    const potentialMoney = moneyFromPoints(newPoints);
    const sessionMoney = Math.min(potentialMoney, maxRemaining);

    const updated = await prisma.session.update({
      where: { id: sessionId },
      data: { sessionPoints: newPoints, sessionMoney }
    });

    res.json({ 
      sessionPoints: updated.sessionPoints, 
      sessionMoney: updated.sessionMoney, 
      dailyTotal, 
      cap: DAILY_CAP 
    });
  } catch (error) {
    console.error('Session event error:', error);
    res.status(500).json({ error: 'Erro ao processar evento' });
  }
});

app.post('/api/session/defeated', authMiddleware(JWT_SECRET), async (req, res) => {
  try {
    const { sessionId } = req.body || {};
    const session = await prisma.session.findUnique({ where: { id: sessionId } });
    
    if (!session || session.userId !== req.user.id) {
      return res.status(400).json({ error: 'Sessão inválida' });
    }

    await prisma.session.update({
      where: { id: sessionId },
      data: { status: 'defeated', sessionPoints: 0, sessionMoney: 0 }
    });
    
    res.json({ ok: true, message: 'Sessão derrotada, saldo zerado' });
  } catch (error) {
    console.error('Session defeated error:', error);
    res.status(500).json({ error: 'Erro ao processar derrota' });
  }
});

app.post('/api/session/cashout', authMiddleware(JWT_SECRET), async (req, res) => {
  try {
    const { sessionId } = req.body || {};
    const session = await prisma.session.findUnique({ where: { id: sessionId } });
    
    if (!session || session.userId !== req.user.id || session.status !== 'active') {
      return res.status(400).json({ error: 'Sessão inválida' });
    }

    const date = todayStr();
    let ledger = await prisma.ledgerDay.findFirst({ 
      where: { userId: req.user.id, date } 
    });
    
    if (!ledger) {
      ledger = await prisma.ledgerDay.create({ 
        data: { userId: req.user.id, date, total: 0 } 
      });
    }

    const dailyTotal = ledger.total;
    const maxRemaining = Math.max(DAILY_CAP - dailyTotal, 0);
    const cash = Math.min(session.sessionMoney, maxRemaining);
    const newTotal = dailyTotal + cash;

    await prisma.$transaction([
      prisma.ledgerDay.update({ 
        where: { id: ledger.id }, 
        data: { total: newTotal } 
      }),
      prisma.session.update({ 
        where: { id: sessionId }, 
        data: { status: 'ended', sessionPoints: 0, sessionMoney: 0 } 
      })
    ]);

    res.json({ ok: true, dailyTotal: newTotal, cash, cap: DAILY_CAP });
  } catch (error) {
    console.error('Cashout error:', error);
    res.status(500).json({ error: 'Erro ao processar cashout' });
  }
});

// Ranking
app.post('/api/ranking/submit', authMiddleware(JWT_SECRET), async (req, res) => {
  try {
    const { score } = req.body || {};
    
    if (typeof score !== 'number' || score < 0) {
      return res.status(400).json({ error: 'Score inválido' });
    }
    
    const date = todayStr();
    await prisma.ranking.create({ 
      data: { userId: req.user.id, date, score } 
    });
    
    const top = await prisma.ranking.findMany({
      where: { date },
      orderBy: { score: 'desc' },
      take: 20,
      include: { user: { select: { email: true } } }
    });
    
    const pos = await prisma.ranking.count({
      where: { date, score: { gte: score } }
    });
    
    const totalPlayers = await prisma.ranking.count({ where: { date } });
    
    res.json({ top, position: pos, totalPlayers });
  } catch (error) {
    console.error('Ranking submit error:', error);
    res.status(500).json({ error: 'Erro ao enviar pontuação' });
  }
});

app.get('/api/ranking/today', async (req, res) => {
  try {
    const date = todayStr();
    const top = await prisma.ranking.findMany({
      where: { date },
      orderBy: { score: 'desc' },
      take: 20,
      include: { user: { select: { email: true } } }
    });
    
    const totalPlayers = await prisma.ranking.count({ where: { date } });
    
    res.json({ top, totalPlayers, date });
  } catch (error) {
    console.error('Ranking fetch error:', error);
    res.status(500).json({ error: 'Erro ao buscar ranking' });
  }
});

// Saque Pix
app.post('/api/pix/withdraw', authMiddleware(JWT_SECRET), async (req, res) => {
  try {
    const { amount, pixKey, bank } = req.body || {};
    
    if (typeof amount !== 'number' || amount <= 0) {
      return res.status(400).json({ error: 'Valor inválido' });
    }
    
    if (!pixKey || !bank) {
      return res.status(400).json({ error: 'Chave Pix e banco são obrigatórios' });
    }

    const date = todayStr();
    const ledger = await prisma.ledgerDay.findFirst({ 
      where: { userId: req.user.id, date } 
    });
    const balance = ledger?.total ?? 0;
    
    if (amount > balance) {
      return res.status(400).json({ error: 'Saldo insuficiente' });
    }

    const withdrawal = await prisma.withdraw.create({
      data: { 
        userId: req.user.id, 
        date, 
        amount, 
        pixKey, 
        bank, 
        status: 'pending' 
      }
    });
    
    // TODO: Integrar com gateway de pagamento (Gerencianet/Pagar.me)
    
    res.json({ 
      ok: true, 
      withdrawalId: withdrawal.id, 
      status: 'pending' 
    });
  } catch (error) {
    console.error('Withdrawal error:', error);
    res.status(500).json({ error: 'Erro ao processar saque' });
  }
});

app.get('/api/pix/withdrawals', authMiddleware(JWT_SECRET), async (req, res) => {
  try {
    const list = await prisma.withdraw.findMany({
      where: { userId: req.user.id },
      orderBy: { id: 'desc' }
    });
    res.json({ withdrawals: list });
  } catch (error) {
    console.error('Withdrawals fetch error:', error);
    res.status(500).json({ error: 'Erro ao buscar histórico de saques' });
  }
});

// Error handler
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ error: 'Erro interno do servidor' });
});

app.listen(PORT, () => {
  console.log(`🚀 Backend rodando em http://localhost:${PORT}`);
  console.log(`📊 Ambiente: ${process.env.NODE_ENV || 'development'}`);
});
