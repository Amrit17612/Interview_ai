import React from 'react';
import { useNavigate } from 'react-router-dom';
import { Mic, ArrowRight, ShieldCheck, BookOpen } from 'lucide-react';
import { ROUTES } from '../../../constants/routes';

export const UpscInterview: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="p-4 sm:p-8 max-w-4xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
          UPSC Civil Services — Personality Test (Interview)
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Practice UPSC Board-style DAF, Current Affairs, and Situational Decision-Making interviews.
        </p>
      </div>

      <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
        <div className="flex items-start gap-4">
          <div className="p-3 rounded-xl bg-indigo-50 dark:bg-indigo-950/40 text-indigo-600 dark:text-indigo-400">
            <Mic className="w-6 h-6" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-zinc-900 dark:text-white">AI Board Interview Simulation</h2>
            <p className="text-sm text-zinc-600 dark:text-zinc-400 mt-1">
              Use our existing AI Interview engine to simulate a real UPSC Personality Test with instant rubric-based feedback.
            </p>
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4 text-sm">
          <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800 flex items-start gap-3">
            <ShieldCheck className="w-5 h-5 text-emerald-500 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-zinc-900 dark:text-white">Ethics & Integrity</div>
              <p className="text-zinc-500 text-xs mt-0.5">Case-based administrative dilemma & decision-making rounds.</p>
            </div>
          </div>
          <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/50 border border-zinc-200 dark:border-zinc-800 flex items-start gap-3">
            <BookOpen className="w-5 h-5 text-indigo-500 shrink-0 mt-0.5" />
            <div>
              <div className="font-semibold text-zinc-900 dark:text-white">Current Affairs & DAF</div>
              <p className="text-zinc-500 text-xs mt-0.5">Structured evaluation on clarity, balance, and depth.</p>
            </div>
          </div>
        </div>

        <button
          onClick={() => navigate(ROUTES.INTERVIEW)}
          className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
        >
          Launch AI Interview Setup <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  );
};
