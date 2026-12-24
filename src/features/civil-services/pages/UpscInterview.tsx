import React, { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  Mic, Send, Award, CheckCircle2, Loader2, RotateCcw, BookOpen
} from 'lucide-react';
import { civilServiceService } from '../../../services/civilService.service';

type Phase = 'SETUP' | 'SESSION' | 'REPORT';

export const UpscInterview: React.FC = () => {
  const [searchParams] = useSearchParams();
  const initialExam = searchParams.get('exam') || 'UPSC';

  const [exam, setExam] = useState(initialExam);
  const [focusArea, setFocusArea] = useState('Full Board Mock (Mixed)');
  const [optionalSubject, setOptionalSubject] = useState('');
  const [dafSummary, setDafSummary] = useState('');
  const totalQuestions = 5;

  const [phase, setPhase] = useState<Phase>('SETUP');
  const [loading, setLoading] = useState(false);
  const [currentQuestion, setCurrentQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [history, setHistory] = useState<Array<{ question: string; answer: string }>>([]);
  const [evaluation, setEvaluation] = useState<{
    score: number;
    maxMarks: number;
    clarityScore: number;
    balanceScore: number;
    aptitudeScore: number;
    strengths: string[];
    improvements: string[];
    overallRemarks: string;
  } | null>(null);

  const handleStart = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await civilServiceService.startCivilInterview({
        exam,
        focusArea,
        optionalSubject,
        dafSummary,
      });
      setCurrentQuestion(res.question);
      setHistory([]);
      setAnswer('');
      setPhase('SESSION');
    } catch (err) {
      console.error('Failed to start interview:', err);
      alert('Failed to start interview. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleNext = async () => {
    if (!answer.trim()) return;
    const updatedHistory = [...history, { question: currentQuestion, answer: answer.trim() }];
    setHistory(updatedHistory);
    setAnswer('');
    setLoading(true);
    try {
      const res = await civilServiceService.nextCivilInterview({
        exam,
        focusArea,
        optionalSubject,
        dafSummary,
        history: updatedHistory,
        totalQuestions,
      });
      if (res.completed && res.evaluation) {
        setEvaluation(res.evaluation);
        setPhase('REPORT');
      } else if (res.question) {
        setCurrentQuestion(res.question);
      }
    } catch (err) {
      console.error('Failed to continue interview:', err);
      alert('Failed to submit answer. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  const handleReset = () => {
    setPhase('SETUP');
    setHistory([]);
    setEvaluation(null);
    setCurrentQuestion('');
    setAnswer('');
  };

  // 1. SETUP FORM (Competitive Exam Specific)
  if (phase === 'SETUP') {
    return (
      <div className="p-4 sm:p-8 max-w-3xl mx-auto space-y-6">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
            {exam} — Personality Test & Board Interview
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
            Configure your competitive exam interview board based on your DAF, Optional Subject, and Focus Area.
          </p>
        </div>

        <form
          onSubmit={handleStart}
          className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5"
        >
          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-500 uppercase mb-1.5">Exam</label>
              <select
                value={exam}
                onChange={(e) => setExam(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm text-zinc-900 dark:text-white"
              >
                <option value="UPSC">UPSC Civil Services</option>
                <option value="SSC_CGL">SSC CGL</option>
                <option value="STATE_PCS">State PCS</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-zinc-500 uppercase mb-1.5">Focus Area</label>
              <select
                value={focusArea}
                onChange={(e) => setFocusArea(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm text-zinc-900 dark:text-white"
              >
                <option value="Full Board Mock (Mixed)">Full Board Mock (Mixed)</option>
                <option value="DAF, Home State & Hobbies">DAF, Home State & Hobbies</option>
                <option value="Current Affairs & Governance">Current Affairs & Governance</option>
                <option value="Ethics, Integrity & Dilemmas">Ethics, Integrity & Dilemmas</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-500 uppercase mb-1.5">
              Optional Subject / Target Post (Optional)
            </label>
            <input
              value={optionalSubject}
              onChange={(e) => setOptionalSubject(e.target.value)}
              placeholder="e.g., PSIR, Sociology, Geography, or ASO / Income Tax Inspector"
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm text-zinc-900 dark:text-white"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-500 uppercase mb-1.5">
              Short DAF / Background Summary (Optional)
            </label>
            <textarea
              rows={3}
              value={dafSummary}
              onChange={(e) => setDafSummary(e.target.value)}
              placeholder="e.g., B.Tech from NIT, Home State: Bihar, Hobbies: Chess & Reading..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm text-zinc-900 dark:text-white"
            />
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-7 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Preparing Board...
              </>
            ) : (
              <>
                <Mic className="w-4 h-4" /> Start Board Interview
              </>
            )}
          </button>
        </form>
      </div>
    );
  }

  // 2. REPORT SCREEN
  if (phase === 'REPORT' && evaluation) {
    return (
      <div className="p-4 sm:p-8 max-w-4xl mx-auto space-y-6">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-zinc-900 dark:text-white flex items-center gap-2">
                <CheckCircle2 className="w-6 h-6 text-emerald-500" /> {exam} Board Evaluation Report
              </h1>
              <p className="text-sm text-zinc-500 mt-1">Focus: {focusArea}</p>
            </div>
            <div className="px-5 py-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-700 dark:text-indigo-300 font-bold text-lg flex items-center gap-2">
              <Award className="w-5 h-5" />
              {evaluation.score} / {evaluation.maxMarks}
            </div>
          </div>

          <div className="grid sm:grid-cols-3 gap-4">
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700">
              <div className="text-xs text-zinc-500">Clarity & Expression</div>
              <div className="text-xl font-bold text-zinc-900 dark:text-white">{evaluation.clarityScore} / 10</div>
            </div>
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700">
              <div className="text-xs text-zinc-500">Balance of Judgment</div>
              <div className="text-xl font-bold text-zinc-900 dark:text-white">{evaluation.balanceScore} / 10</div>
            </div>
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700">
              <div className="text-xs text-zinc-500">Administrative Aptitude</div>
              <div className="text-xl font-bold text-zinc-900 dark:text-white">{evaluation.aptitudeScore} / 10</div>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4 text-sm">
            <div className="p-4 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900/50">
              <div className="font-semibold text-emerald-900 dark:text-emerald-200 mb-1.5">Strengths</div>
              <ul className="list-disc list-inside space-y-1 text-emerald-800 dark:text-emerald-300">
                {evaluation.strengths.map((s, i) => <li key={i}>{s}</li>)}
              </ul>
            </div>
            <div className="p-4 rounded-xl bg-amber-50/70 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/50">
              <div className="font-semibold text-amber-900 dark:text-amber-200 mb-1.5">Areas for Improvement</div>
              <ul className="list-disc list-inside space-y-1 text-amber-800 dark:text-amber-300">
                {evaluation.improvements.map((imp, i) => <li key={i}>{imp}</li>)}
              </ul>
            </div>
          </div>

          <p className="text-sm text-zinc-700 dark:text-zinc-300">
            <strong>Board Remarks:</strong> {evaluation.overallRemarks}
          </p>

          <button
            onClick={handleReset}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
          >
            <RotateCcw className="w-4 h-4" /> Start Another Mock
          </button>
        </div>
      </div>
    );
  }

  // 3. INTERVIEW SESSION
  return (
    <div className="p-4 sm:p-8 max-w-3xl mx-auto space-y-6">
      <div className="flex items-center justify-between bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-6 py-4 shadow-sm">
        <div>
          <h2 className="font-bold text-zinc-900 dark:text-white">{exam} Interview Board</h2>
          <p className="text-xs text-zinc-500">
            Question {history.length + 1} of {totalQuestions}
          </p>
        </div>
        <button
          onClick={handleReset}
          className="text-xs font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
        >
          End Session
        </button>
      </div>

      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-5">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400 shrink-0">
            <BookOpen className="w-5 h-5" />
          </div>
          <p className="text-base sm:text-lg font-medium text-zinc-900 dark:text-white leading-relaxed">
            {currentQuestion}
          </p>
        </div>

        <textarea
          rows={5}
          value={answer}
          onChange={(e) => setAnswer(e.target.value)}
          placeholder="Type your response clearly and concisely as you would speak to the Board..."
          className="w-full p-4 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800/60 text-sm text-zinc-900 dark:text-white focus:ring-2 focus:ring-indigo-500 outline-none"
        />

        <div className="flex justify-end">
          <button
            onClick={handleNext}
            disabled={loading || !answer.trim()}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-sm font-semibold"
          >
            {loading ? (
              <>
                <Loader2 className="w-4 h-4 animate-spin" /> Processing...
              </>
            ) : (
              <>
                <Send className="w-4 h-4" /> {history.length + 1 >= totalQuestions ? 'Finish & Evaluate' : 'Submit & Next'}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
