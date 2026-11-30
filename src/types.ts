export type AlternativaLetra = 'A' | 'B' | 'C' | 'D' | 'E';

export type GabaritoLetra = AlternativaLetra | 'X';

export type Disciplina =
  | 'Língua Portuguesa'
  | 'Matemática'
  | 'Informática Básica'
  | 'Conhecimentos Específicos'
  | 'Legislação Municipal';

export interface Prova {
  id: string;
  numero: number;
  titulo: string;
  cargo: string;
  edital: string;
  banca: string;
  ano: number;
  totalQuestoes: number;
  questoesAnuladas: number;
}

export interface Questao {
  id: string;
  provaId: string;
  numero: number;
  disciplina: Disciplina;
  gabarito: GabaritoLetra;
  anulada: boolean;
  paginaPdf: number;
  enunciado: string;
  alternativas: Record<AlternativaLetra, string>;
  comentario: string;
  customizada?: boolean;
}

export type ModoSimulado = 'estudo' | 'prova';
export type FormatoExibicao = 'completo' | 'cartao';

export interface RespostaRegistrada {
  questaoId: string;
  escolha: AlternativaLetra | null;
  verificada: boolean;
  correta: boolean;
  marcadaRevisao: boolean;
}

export interface TentativaSimulado {
  id: string;
  titulo: string;
  criadoEm: string;
  modo: ModoSimulado;
  formato: FormatoExibicao;
  duracaoSegundos: number;
  totalQuestoes: number;
  acertos: number;
  erros: number;
  emBranco: number;
  anuladas: number;
  percentual: number;
  questaoIds: string[];
  respostas: Record<string, AlternativaLetra | null>;
  revisaoIds: string[];
}

export interface DatabasePayload {
  provas: Prova[];
  questoes: Questao[];
  historico: TentativaSimulado[];
  favoritos: string[];
}
