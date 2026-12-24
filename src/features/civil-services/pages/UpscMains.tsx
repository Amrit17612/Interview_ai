import React, { useState, useEffect } from 'react';
import { PenTool, Sparkles, CheckCircle2, FileText, Loader2, BarChart3 } from 'lucide-react';
import { civilServiceService } from '../../../services/civilService.service';
import type { CivilServicePaper, MainsEvaluationResult } from '../../../services/civilService.service';

const MAINS_PAPERS = [
  'ALL',
  'Essay',
  'GS Paper I',
  'GS Paper II',
  'GS Paper III',
  'GS Paper IV (Ethics)',
  'Optional Subject',
];

export const UpscMains: React.FC = () => {
  const [papers, setPapers] = useState<CivilServicePaper[]>([]);
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [loading, setLoading] = useState(true);
  const [selectedPaperId, setSelectedPaperId] = useState<string>('');
  const [selectedQuestionIdx, setSelectedQuestionIdx] = useState<number>(0);

  const [answerText, setAnswerText] = useState('');
  const [evaluating, setEvaluating] = useState(false);
  const [evaluation, setEvaluation] = useState<MainsEvaluationResult | null>(null);
  const [viewMode, setViewMode] = useState<'PRACTICE' | 'PROGRESS'>('PRACTICE');
  const [mainsAttempts, setMainsAttempts] = useState<any[]>([]);
  const [loadingProgress, setLoadingProgress] = useState(false);

  const loadProgress = async () => {
    setViewMode('PROGRESS');
    setLoadingProgress(true);
    try {
      const data = await civilServiceService.getMyAttempts();
      setMainsAttempts(data.filter((a: any) => a.stage === 'MAINS'));
    } catch (err) {
      console.error('Failed to load Mains progress:', err);
    } finally {
      setLoadingProgress(false);
    }
  };

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const data = await civilServiceService.getPapers({
          exam: 'UPSC',
          stage: 'MAINS',
          subject: selectedSubject,
        });
        setPapers(data);
        if (data.length > 0) {
          setSelectedPaperId(data[0]._id);
        } else {
          setSelectedPaperId('');
        }
      } catch (err) {
        console.error('Failed to load Mains papers:', err);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [selectedSubject]);

  const currentPaper = papers.find((p) => p._id === selectedPaperId);
  const questions = currentPaper?.questions || [];
  const currentQuestion = questions[selectedQuestionIdx];

  const wordCount = answerText.trim() ? answerText.trim().split(/\s+/).filter(Boolean).length : 0;

  const handleEvaluate = async () => {
    if (!currentQuestion || !answerText.trim()) return;
    setEvaluating(true);
    setEvaluation(null);
    try {
      const res = await civilServiceService.evaluateMainsAnswer({
        paperId: currentPaper?._id,
        questionIndex: selectedQuestionIdx,
        questionText: currentQuestion.questionText,
        answerText,
        maxMarks: currentQuestion.marks || 10,
        wordLimit: currentQuestion.wordLimit || 150,
      });
      setEvaluation(res);
    } catch (err) {
      console.error('Evaluation failed:', err);
      alert('Failed to evaluate answer. Please try again.');
    } finally {
      setEvaluating(false);
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-6xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
            UPSC Civil Services — Mains Answer Writing
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Practice GS & Essay questions and get instant UPSC-standard evaluation powered by Gemini AI.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            onClick={() => setViewMode('PRACTICE')}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold ${
              viewMode === 'PRACTICE'
                ? 'bg-indigo-600 text-white'
                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
            }`}
          >
            <PenTool className="w-4 h-4" /> Practice
          </button>
          <button
            onClick={loadProgress}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold ${
              viewMode === 'PROGRESS'
                ? 'bg-indigo-600 text-white'
                : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300'
            }`}
          >
            <BarChart3 className="w-4 h-4" /> My Progress
          </button>
        </div>
      </div>

      {viewMode === 'PROGRESS' ? (
        loadingProgress ? (
          <div className="h-48 rounded-2xl bg-zinc-100 dark:bg-zinc-800/60 animate-pulse" />
        ) : mainsAttempts.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl">
            <BarChart3 className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">No Mains Attempts Yet</h3>
            <p className="text-sm text-zinc-500 mt-1">Submit a Mains answer for AI evaluation to track your progress here.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {mainsAttempts.map((att) => (
              <div
                key={att._id}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-2"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                    {att.paper?.title || 'Mains Paper'} • {new Date(att.createdAt).toLocaleDateString()}
                  </span>
                  <span className="px-3 py-1 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold text-xs">
                    Score: {att.aiEvaluation?.score ?? 0} / {att.aiEvaluation?.maxMarks ?? 10} • {att.wordCount} words
                  </span>
                </div>
                <p className="text-sm font-semibold text-zinc-900 dark:text-white">{att.questionText}</p>
                {att.aiEvaluation?.overallRemarks && (
                  <p className="text-xs text-zinc-600 dark:text-zinc-400">
                    <strong>Remarks:</strong> {att.aiEvaluation.overallRemarks}
                  </p>
                )}
              </div>
            ))}
          </div>
        )
      ) : (
        <>

      <div className="flex flex-wrap gap-2">
        {MAINS_PAPERS.map((subj) => (
          <button
            key={subj}
            onClick={() => {
              setSelectedSubject(subj);
              setEvaluation(null);
            }}
            className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
              selectedSubject === subj
                ? 'bg-indigo-600 text-white'
                : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800'
            }`}
          >
            {subj === 'ALL' ? 'All Papers' : subj}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="h-64 rounded-2xl bg-zinc-100 dark:bg-zinc-800/60 animate-pulse" />
      ) : papers.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl">
          <FileText className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">No Mains Questions Yet</h3>
          <p className="text-sm text-zinc-500 mt-1">Admin has not uploaded any Mains questions yet.</p>
        </div>
      ) : (
        <div className="grid lg:grid-cols-12 gap-6">
          {/* Left: Question Selector */}
          <div className="lg:col-span-4 space-y-4">
            <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-4">
              <label className="block text-xs font-semibold text-zinc-500 uppercase mb-2">Select Paper</label>
              <select
                value={selectedPaperId}
                onChange={(e) => {
                  setSelectedPaperId(e.target.value);
                  setSelectedQuestionIdx(0);
                  setEvaluation(null);
                }}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm text-zinc-900 dark:text-white"
              >
                {papers.map((p) => (
                  <option key={p._id} value={p._id}>
                    {p.title}
                  </option>
                ))}
              </select>

              <div className="mt-4 space-y-2 max-h-[420px] overflow-y-auto">
                {questions.map((q, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setSelectedQuestionIdx(idx);
                      setEvaluation(null);
                    }}
                    className={`w-full text-left p-3 rounded-xl border text-xs transition-colors ${
                      selectedQuestionIdx === idx
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-100'
                        : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800/50 text-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    <div className="font-semibold mb-1">
                      Q{idx + 1} • {q.marks || 10} Marks ({q.wordLimit || 150} words)
                    </div>
                    <div className="line-clamp-2">{q.questionText}</div>
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Right: Answer Editor & AI Evaluation */}
          <div className="lg:col-span-8 space-y-6">
            {currentQuestion ? (
              <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                  <span>{currentQuestion.subject || 'General Studies'}</span>
                  <span>
                    Max Marks: {currentQuestion.marks || 10} • Word Limit: {currentQuestion.wordLimit || 150}
                  </span>
                </div>
                <h2 className="text-base sm:text-lg font-bold text-zinc-900 dark:text-white">
                  {currentQuestion.questionText}
                </h2>

                <div>
                  <div className="flex items-center justify-between text-xs text-zinc-500 mb-2">
                    <span className="inline-flex items-center gap-1.5">
                      <PenTool className="w-3.5 h-3.5" /> Write your answer below
                    </span>
                    <span
                      className={`font-semibold ${
                        wordCount > (currentQuestion.wordLimit || 150) ? 'text-rose-500' : 'text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      Word Count: {wordCount} / {currentQuestion.wordLimit || 150}
                    </span>
                  </div>
                  <textarea
                    rows={10}
                    value={answerText}
                    onChange={(e) => setAnswerText(e.target.value)}
                    placeholder="Start with a crisp Introduction, structure the Body with points/examples, and end with a balanced Conclusion..."
                    className="w-full p-4 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    onClick={handleEvaluate}
                    disabled={evaluating || !answerText.trim()}
                    className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold"
                  >
                    {evaluating ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Evaluating with Gemini AI...
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" /> Evaluate Answer
                      </>
                    )}
                  </button>
                </div>
              </div>
            ) : (
              <div className="p-8 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl text-center text-sm text-zinc-500">
                Select a paper with questions to start writing.
              </div>
            )}

            {evaluation && (
              <div className="bg-white dark:bg-zinc-900 border border-indigo-200 dark:border-indigo-900 rounded-2xl p-6 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-lg font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                    <CheckCircle2 className="w-5 h-5 text-emerald-500" /> AI Examiner Evaluation
                  </h3>
                  <div className="px-4 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-bold">
                    Score: {evaluation.aiEvaluation.score} / {evaluation.aiEvaluation.maxMarks}
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 gap-4 text-sm">
                  <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800">
                    <div className="font-semibold text-zinc-900 dark:text-white mb-1">Structure Feedback</div>
                    <p className="text-zinc-600 dark:text-zinc-400">{evaluation.aiEvaluation.structureFeedback}</p>
                  </div>
                  <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800">
                    <div className="font-semibold text-zinc-900 dark:text-white mb-1">Content & Depth</div>
                    <p className="text-zinc-600 dark:text-zinc-400">{evaluation.aiEvaluation.contentFeedback}</p>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50 text-sm">
                  <div className="font-semibold text-amber-900 dark:text-amber-200 mb-1.5">Improvement Tips</div>
                  <ul className="list-disc list-inside space-y-1 text-amber-800 dark:text-amber-300">
                    {evaluation.aiEvaluation.improvementTips.map((tip, i) => (
                      <li key={i}>{tip}</li>
                    ))}
                  </ul>
                </div>

                <p className="text-sm text-zinc-700 dark:text-zinc-300">
                  <strong>Overall Remarks:</strong> {evaluation.aiEvaluation.overallRemarks}
                </p>
              </div>
            )}
          </div>
        </div>
      )}
        </>
      )}
    </div>
  );
};
