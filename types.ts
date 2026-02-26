export type QuizMeta = {
  title: string;
  description?: string;
  language?: "es" | "en" | string;
  defaultQuestionTimeSec?: number;
};

export type QuizOption = { id: string; text: string };

export type QuizQuestion = {
  id: string;
  type: "mcq_single";
  prompt: string;
  options: QuizOption[];
  correctOptionId?: string;
  explanation?: string;
  timeLimitSec?: number;
  shuffleOptions?: boolean;
};

export type QuizCanonical = {
  meta: QuizMeta;
  questions: QuizQuestion[];
};

export type RoomState = {
  roomCode: string;
  phase: "lobby" | "running" | "ended";
  quizMeta?: QuizMeta;
  questionIndex: number;
  question?: QuizQuestion;
  connectedCount: number;
  aggregates: Record<string, number>;
  timerSecRemaining?: number;
};

export type WsEnvelope =
  | { type: "room_state"; payload: RoomState }
  | { type: "player_joined"; payload: { connectedCount: number } }
  | { type: "question_changed"; payload: RoomState }
  | { type: "answer_update"; payload: { aggregates: Record<string, number> } }
  | { type: "timer_tick"; payload: { timerSecRemaining: number } }
  | { type: "error"; payload: { message: string } };
