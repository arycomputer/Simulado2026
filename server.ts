import express from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type {
  AlternativaLetra,
  DatabasePayload,
  Disciplina,
  GabaritoLetra,
  Prova,
  Questao,
  TentativaSimulado,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const DATA_DIR = path.resolve(__dirname, 'data');
const PROVAS_DIR = path.resolve(DATA_DIR, 'provas');
const DB_PATH = path.resolve(DATA_DIR, 'database.json');
const PORT = 3000;

interface SeedFile {
  prova: Prova;
  questoes: Questao[];
}

function loadSeedDatabase(): DatabasePayload {
  const provas: Prova[] = [];
  const questoes: Questao[] = [];

  for (let i = 1; i <= 5; i += 1) {
    const filePath = path.join(PROVAS_DIR, `prova${i}.json`);
    if (fs.existsSync(filePath)) {
      const raw = fs.readFileSync(filePath, 'utf-8');
      const parsed = JSON.parse(raw) as SeedFile;
      provas.push(parsed.prova);
      questoes.push(...parsed.questoes);
    }
  }

  return {
    provas,
    questoes,
    historico: [],
    favoritos: [],
  };
}

function readDatabase(): DatabasePayload {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_PATH)) {
    const initial = loadSeedDatabase();
    writeDatabase(initial);
    return initial;
  }

  try {
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabasePayload>;
    if (!Array.isArray(parsed.provas) || !Array.isArray(parsed.questoes)) {
      const initial = loadSeedDatabase();
      writeDatabase(initial);
      return initial;
    }
    return {
      provas: parsed.provas,
      questoes: parsed.questoes,
      historico: Array.isArray(parsed.historico) ? parsed.historico : [],
      favoritos: Array.isArray(parsed.favoritos) ? parsed.favoritos : [],
    };
  } catch {
    const initial = loadSeedDatabase();
    writeDatabase(initial);
    return initial;
  }
}

function writeDatabase(data: DatabasePayload): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

const VALID_GABARITOS = new Set<GabaritoLetra>(['A', 'B', 'C', 'D', 'E', 'X']);
const VALID_DISCIPLINAS = new Set<Disciplina>([
  'Língua Portuguesa',
  'Matemática',
  'Informática Básica',
  'Conhecimentos Específicos',
  'Legislação Municipal',
]);

async function startServer() {
  // Ensure JSON database exists on startup
  readDatabase();

  const app = express();
  app.use(express.json({ limit: '5mb' }));

  app.get('/api/health', (_req, res) => {
    const db = readDatabase();
    res.json({
      ok: true,
      totalProvas: db.provas.length,
      totalQuestoes: db.questoes.length,
      totalTentativas: db.historico.length,
    });
  });

  app.get('/api/db', (_req, res) => {
    const db = readDatabase();
    res.json(db);
  });

  app.post('/api/simulados', (req, res) => {
    const body = req.body as Partial<TentativaSimulado>;
    if (!body || !body.id || !Array.isArray(body.questaoIds)) {
      res.status(400).json({ error: 'Dados de tentativa inválidos.' });
      return;
    }

    const db = readDatabase();
    const tentativa: TentativaSimulado = {
      id: String(body.id),
      titulo: String(body.titulo || 'Simulado Personalizado'),
      criadoEm: String(body.criadoEm || new Date().toISOString()),
      modo: body.modo === 'prova' ? 'prova' : 'estudo',
      formato: body.formato === 'cartao' ? 'cartao' : 'completo',
      duracaoSegundos: Number(body.duracaoSegundos || 0),
      totalQuestoes: Number(body.totalQuestoes || body.questaoIds.length),
      acertos: Number(body.acertos || 0),
      erros: Number(body.erros || 0),
      emBranco: Number(body.emBranco || 0),
      anuladas: Number(body.anuladas || 0),
      percentual: Number(body.percentual || 0),
      questaoIds: body.questaoIds.map(String),
      respostas: (body.respostas || {}) as Record<string, AlternativaLetra | null>,
      revisaoIds: Array.isArray(body.revisaoIds) ? body.revisaoIds.map(String) : [],
    };

    const existingIdx = db.historico.findIndex((item) => item.id === tentativa.id);
    if (existingIdx >= 0) {
      db.historico[existingIdx] = tentativa;
    } else {
      db.historico.unshift(tentativa);
    }

    writeDatabase(db);
    res.status(201).json(tentativa);
  });

  app.delete('/api/simulados/:id', (req, res) => {
    const { id } = req.params;
    const db = readDatabase();
    const before = db.historico.length;
    db.historico = db.historico.filter((item) => item.id !== id);
    if (db.historico.length === before) {
      res.status(404).json({ error: 'Tentativa não encontrada.' });
      return;
    }
    writeDatabase(db);
    res.json({ ok: true, id });
  });

  app.post('/api/favoritos/:questaoId', (req, res) => {
    const { questaoId } = req.params;
    const db = readDatabase();
    const exists = db.favoritos.includes(questaoId);
    if (exists) {
      db.favoritos = db.favoritos.filter((item) => item !== questaoId);
    } else {
      db.favoritos.push(questaoId);
    }
    writeDatabase(db);
    res.json({ favoritos: db.favoritos, favoritada: !exists });
  });

  app.patch('/api/questoes/:id', (req, res) => {
    const { id } = req.params;
    const patch = req.body as Partial<Questao>;
    const db = readDatabase();
    const index = db.questoes.findIndex((q) => q.id === id);

    if (index < 0) {
      res.status(404).json({ error: 'Questão não encontrada.' });
      return;
    }

    const current = db.questoes[index];
    const nextGabarito =
      patch.gabarito && VALID_GABARITOS.has(patch.gabarito)
        ? patch.gabarito
        : current.gabarito;
    const nextDisciplina =
      patch.disciplina && VALID_DISCIPLINAS.has(patch.disciplina)
        ? patch.disciplina
        : current.disciplina;

    const updated: Questao = {
      ...current,
      enunciado:
        typeof patch.enunciado === 'string' && patch.enunciado.trim().length > 0
          ? patch.enunciado.trim()
          : current.enunciado,
      alternativas: patch.alternativas
        ? {
            A: String(patch.alternativas.A ?? current.alternativas.A),
            B: String(patch.alternativas.B ?? current.alternativas.B),
            C: String(patch.alternativas.C ?? current.alternativas.C),
            D: String(patch.alternativas.D ?? current.alternativas.D),
            E: String(patch.alternativas.E ?? current.alternativas.E),
          }
        : current.alternativas,
      gabarito: nextGabarito,
      anulada:
        typeof patch.anulada === 'boolean'
          ? patch.anulada
          : nextGabarito === 'X',
      disciplina: nextDisciplina,
      comentario:
        typeof patch.comentario === 'string'
          ? patch.comentario.trim()
          : current.comentario,
      customizada: true,
    };

    db.questoes[index] = updated;
    writeDatabase(db);
    res.json(updated);
  });

  app.post('/api/questoes', (req, res) => {
    const body = req.body as Partial<Questao>;
    if (
      !body.provaId ||
      !body.enunciado ||
      !body.alternativas ||
      !body.gabarito ||
      !VALID_GABARITOS.has(body.gabarito) ||
      !body.disciplina ||
      !VALID_DISCIPLINAS.has(body.disciplina)
    ) {
      res.status(400).json({ error: 'Preencha todos os campos obrigatórios da questão.' });
      return;
    }

    const db = readDatabase();
    const provaQuestions = db.questoes.filter((q) => q.provaId === body.provaId);
    const nextNumber =
      typeof body.numero === 'number' && body.numero > 0
        ? body.numero
        : provaQuestions.reduce((max, q) => Math.max(max, q.numero), 0) + 1;

    const newQuestion: Questao = {
      id: `${body.provaId}-custom-${Date.now()}`,
      provaId: String(body.provaId),
      numero: nextNumber,
      disciplina: body.disciplina,
      gabarito: body.gabarito,
      anulada: body.gabarito === 'X' || Boolean(body.anulada),
      paginaPdf: Number(body.paginaPdf || 1),
      enunciado: body.enunciado.trim(),
      alternativas: {
        A: String(body.alternativas.A || ''),
        B: String(body.alternativas.B || ''),
        C: String(body.alternativas.C || ''),
        D: String(body.alternativas.D || ''),
        E: String(body.alternativas.E || ''),
      },
      comentario: String(body.comentario || '').trim(),
      customizada: true,
    };

    db.questoes.push(newQuestion);

    const provaIndex = db.provas.findIndex((p) => p.id === body.provaId);
    if (provaIndex >= 0) {
      db.provas[provaIndex] = {
        ...db.provas[provaIndex],
        totalQuestoes: db.questoes.filter((q) => q.provaId === body.provaId).length,
      };
    }

    writeDatabase(db);
    res.status(201).json(newQuestion);
  });

  app.get('/api/export', (_req, res) => {
    const db = readDatabase();
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      'attachment; filename="avancasim-database.json"',
    );
    res.send(JSON.stringify(db, null, 2));
  });

  app.post('/api/import', (req, res) => {
    const incoming = req.body as Partial<DatabasePayload>;
    if (
      !incoming ||
      !Array.isArray(incoming.provas) ||
      !Array.isArray(incoming.questoes) ||
      incoming.provas.length === 0 ||
      incoming.questoes.length === 0
    ) {
      res.status(400).json({ error: 'Arquivo JSON inválido: deve conter provas e questões.' });
      return;
    }

    const sanitized: DatabasePayload = {
      provas: incoming.provas,
      questoes: incoming.questoes,
      historico: Array.isArray(incoming.historico) ? incoming.historico : [],
      favoritos: Array.isArray(incoming.favoritos) ? incoming.favoritos : [],
    };
    writeDatabase(sanitized);
    res.json(sanitized);
  });

  app.post('/api/reset-db', (req, res) => {
    const keepHistory = Boolean((req.body as { keepHistory?: boolean })?.keepHistory);
    const current = readDatabase();
    const fresh = loadSeedDatabase();
    if (keepHistory) {
      fresh.historico = current.historico;
      fresh.favoritos = current.favoritos;
    }
    writeDatabase(fresh);
    res.json(fresh);
  });

  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(__dirname, 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`AvançaSim server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
