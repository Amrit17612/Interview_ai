import { apiClient } from './api.client';

export interface CivilServiceQuestion {
  _id?: string;
  questionNumber?: number;
  questionText: string;
  options: string[];
  correctOptionIndex?: number;
  explanation?: string;
  subject?: string;
  marks?: number;
  wordLimit?: number;
}

export interface CivilServicePaper {
  _id: string;
  exam: string;
  stage: 'PRELIMS' | 'MAINS' | 'INTERVIEW' | 'TIER_1' | 'TIER_2';
  category: 'SYLLABUS' | 'PYQ' | 'GUESS_PAPER' | 'PREPARATION' | 'SUBJECT_WISE' | 'MAINS_QUESTION';
  title: string;
  year?: number;
  examDate?: string;
  shift?: string;
  subject?: string;
  description?: string;
  hasPdf: boolean;
  pdfFileName?: string;
  durationMinutes: number;
  positiveMarks: number;
  negativeMarks: number;
  questionCount?: number;
  questions?: CivilServiceQuestion[];
  active: boolean;
  createdAt?: string;
}

export interface PrelimsSubmitResult {
  attemptId: string;
  paperTitle: string;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
  unattemptedCount: number;
  score: number;
  maxScore: number;
  positiveMarks: number;
  negativeMarks: number;
  accuracy: number;
  timeTakenSeconds: number;
  review: Array<{
    questionIndex: number;
    questionNumber: number;
    questionText: string;
    options: string[];
    selectedOptionIndex: number | null;
    correctOptionIndex: number;
    explanation: string;
    subject: string;
    markedForReview: boolean;
    status: 'CORRECT' | 'WRONG' | 'UNATTEMPTED';
  }>;
}

export interface MainsEvaluationResult {
  attemptId?: string;
  wordCount: number;
  aiEvaluation: {
    score: number;
    maxMarks: number;
    structureFeedback: string;
    contentFeedback: string;
    improvementTips: string[];
    overallRemarks: string;
  };
}

export const civilServiceService = {
  // Student endpoints
  getPapers: async (params: { exam?: string; stage?: string; category?: string; subject?: string }): Promise<CivilServicePaper[]> => {
    const res = await apiClient.get<{ success: boolean; data: CivilServicePaper[] }>('/civil-services/papers', { params });
    return res.data.data || [];
  },

  getPaperById: async (id: string): Promise<CivilServicePaper> => {
    const res = await apiClient.get<{ success: boolean; data: CivilServicePaper }>(`/civil-services/papers/${id}`);
    return res.data.data;
  },

  fetchPdfBlobUrl: async (id: string, download = false): Promise<string> => {
    const res = await apiClient.get(`/civil-services/papers/${id}/pdf`, {
      params: download ? { download: 'true' } : undefined,
      responseType: 'blob',
    });
    const blob = new Blob([res.data], { type: 'application/pdf' });
    return URL.createObjectURL(blob);
  },

  submitPrelimsAttempt: async (
    id: string,
    payload: {
      answers: Array<{ questionIndex: number; selectedOptionIndex: number | null; markedForReview: boolean }>;
      timeTakenSeconds: number;
    }
  ): Promise<PrelimsSubmitResult> => {
    const res = await apiClient.post<{ success: boolean; data: PrelimsSubmitResult }>(`/civil-services/papers/${id}/submit`, payload);
    return res.data.data;
  },

  evaluateMainsAnswer: async (payload: {
    paperId?: string;
    questionIndex?: number;
    questionText: string;
    answerText: string;
    maxMarks?: number;
    wordLimit?: number;
  }): Promise<MainsEvaluationResult> => {
    const res = await apiClient.post<{ success: boolean; data: MainsEvaluationResult }>('/civil-services/mains/evaluate', payload);
    return res.data.data;
  },

  getMyAttempts: async (): Promise<any[]> => {
    const res = await apiClient.get<{ success: boolean; data: any[] }>('/civil-services/attempts');
    return res.data.data || [];
  },

  // Admin endpoints
  getAllPapersAdmin: async (params?: { exam?: string; stage?: string; category?: string }): Promise<CivilServicePaper[]> => {
    const res = await apiClient.get<{ success: boolean; data: CivilServicePaper[] }>('/admin/civil-services/papers', { params });
    return res.data.data || [];
  },

  createPaper: async (payload: Partial<CivilServicePaper>): Promise<CivilServicePaper> => {
    const res = await apiClient.post<{ success: boolean; data: CivilServicePaper }>('/admin/civil-services/papers', payload);
    return res.data.data;
  },

  updatePaper: async (id: string, payload: Partial<CivilServicePaper>): Promise<CivilServicePaper> => {
    const res = await apiClient.put<{ success: boolean; data: CivilServicePaper }>(`/admin/civil-services/papers/${id}`, payload);
    return res.data.data;
  },

  deletePaper: async (id: string): Promise<void> => {
    await apiClient.delete(`/admin/civil-services/papers/${id}`);
  },

  uploadPaperPdf: async (id: string, file: File): Promise<CivilServicePaper> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiClient.post<{ success: boolean; data: CivilServicePaper }>(
      `/admin/civil-services/papers/${id}/pdf`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return res.data.data;
  },

  bulkUploadQuestions: async (id: string, file: File): Promise<{ message: string; data: CivilServicePaper }> => {
    const formData = new FormData();
    formData.append('file', file);
    const res = await apiClient.post<{ success: boolean; message: string; data: CivilServicePaper }>(
      `/admin/civil-services/papers/${id}/questions/bulk`,
      formData,
      { headers: { 'Content-Type': 'multipart/form-data' } }
    );
    return res.data;
  },

  startCivilInterview: async (payload: {
    exam: string;
    focusArea: string;
    optionalSubject: string;
    dafSummary: string;
  }): Promise<{ question: string }> => {
    const res = await apiClient.post<{ success: boolean; data: { question: string } }>(
      '/civil-services/interview/start',
      payload
    );
    return res.data.data;
  },

  nextCivilInterview: async (payload: {
    exam: string;
    focusArea: string;
    optionalSubject: string;
    dafSummary: string;
    history: Array<{ question: string; answer: string }>;
    totalQuestions: number;
  }): Promise<{
    completed: boolean;
    question?: string;
    evaluation?: {
      score: number;
      maxMarks: number;
      clarityScore: number;
      balanceScore: number;
      aptitudeScore: number;
      strengths: string[];
      improvements: string[];
      overallRemarks: string;
    };
  }> => {
    const res = await apiClient.post('/civil-services/interview/next', payload);
    return res.data.data;
  },
};
