import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Clock, CheckCircle2, XCircle, AlertCircle, Flag, RotateCcw,
  ChevronLeft, ChevronRight, Award, Target, ArrowLeft, Bookmark, ShieldAlert, Wifi, Camera
} from 'lucide-react';
import { civilServiceService } from '../../../services/civilService.service';
import type { CivilServicePaper, PrelimsSubmitResult } from '../../../services/civilService.service';

interface PrelimsTestEngineProps {
  paper: CivilServicePaper;
  onExit: () => void;
}

type Phase = 'INSTRUCTIONS' | 'ENV_CHECK' | 'EXAM' | 'REPORT';

export const PrelimsTestEngine: React.FC<PrelimsTestEngineProps> = ({ paper, onExit }) => {
  const questions = paper.questions || [];
  const totalSeconds = (paper.durationMinutes || 120) * 60;

  const [phase, setPhase] = useState<Phase>('INSTRUCTIONS');
  const [agreed, setAgreed] = useState(false);

  const [currentIndex, setCurrentIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<number, number | null>>({});
  const [markedReview, setMarkedReview] = useState<Record<number, boolean>>({});
  const [visited, setVisited] = useState<Record<number, boolean>>({ 0: true });
  const [secondsLeft, setSecondsLeft] = useState(totalSeconds);
  const [submitting, setSubmitting] = useState(false);
  const [report, setReport] = useState<PrelimsSubmitResult | null>(null);
  const [proctorWarnings, setProctorWarnings] = useState(0);
  const [warningModalReason, setWarningModalReason] = useState<string | null>(null);
  const [warningCountdown, setWarningCountdown] = useState(90);
  const [isOnline, setIsOnline] = useState(() => navigator.onLine);
  const [cameraReady, setCameraReady] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [showFloatingCam, setShowFloatingCam] = useState(true);
  const [camPos, setCamPos] = useState({ x: 24, y: 24 }); // offset from bottom-right
  const dragRef = useRef<{ dragging: boolean; startX: number; startY: number; origX: number; origY: number }>({
    dragging: false, startX: 0, startY: 0, origX: 24, origY: 24,
  });
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const floatingVideoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const startCameraCheck = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraReady(true);
    } catch {
      setCameraReady(false);
      setCameraError('Camera access denied or unavailable. Please allow camera permission.');
    }
  };

  useEffect(() => {
    if (cameraReady && videoRef.current && streamRef.current) {
      videoRef.current.srcObject = streamRef.current;
      videoRef.current.play().catch(() => {});
    }
    if (cameraReady && floatingVideoRef.current && streamRef.current && phase === 'EXAM' && showFloatingCam) {
      floatingVideoRef.current.srcObject = streamRef.current;
      floatingVideoRef.current.play().catch(() => {});
    }
  }, [cameraReady, phase, showFloatingCam]);

  useEffect(() => {
    const onMove = (e: MouseEvent) => {
      if (!dragRef.current.dragging) return;
      const dx = dragRef.current.startX - e.clientX;
      const dy = dragRef.current.startY - e.clientY;
      setCamPos({
        x: Math.max(12, dragRef.current.origX + dx),
        y: Math.max(12, dragRef.current.origY + dy),
      });
    };
    const onUp = () => { dragRef.current.dragging = false; };
    window.addEventListener('mousemove', onMove);
    window.addEventListener('mouseup', onUp);
    return () => {
      window.removeEventListener('mousemove', onMove);
      window.removeEventListener('mouseup', onUp);
    };
  }, []);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop());
      }
    };
  }, []);
  const [bookmarkedKeys, setBookmarkedKeys] = useState<Record<string, boolean>>(() => {
    try {
      const saved = JSON.parse(localStorage.getItem('civil_services_bookmarks') || '[]');
      const map: Record<string, boolean> = {};
      for (const b of saved) map[b.key] = true;
      return map;
    } catch {
      return {};
    }
  });

  const toggleBookmark = (item: PrelimsSubmitResult['review'][number]) => {
    const key = `${paper._id}_${item.questionIndex}`;
    try {
      const saved: any[] = JSON.parse(localStorage.getItem('civil_services_bookmarks') || '[]');
      const exists = saved.some((b) => b.key === key);
      const next = exists
        ? saved.filter((b) => b.key !== key)
        : [
            {
              key,
              paperTitle: paper.title,
              questionText: item.questionText,
              options: item.options,
              correctOptionIndex: item.correctOptionIndex,
              explanation: item.explanation,
              subject: item.subject,
              savedAt: new Date().toISOString(),
            },
            ...saved,
          ];
      localStorage.setItem('civil_services_bookmarks', JSON.stringify(next));
      setBookmarkedKeys((prev) => ({ ...prev, [key]: !exists }));
    } catch (e) {
      console.error('Bookmark error:', e);
    }
  };

  const submittedRef = useRef(false);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) videoRef.current.srcObject = null;
    if (floatingVideoRef.current) floatingVideoRef.current.srcObject = null;
    setCameraReady(false);
  }, []);

  const handleSubmit = useCallback(async () => {
    if (submittedRef.current) return;
    submittedRef.current = true;
    setSubmitting(true);
    stopCamera();
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    try {
      const formattedAnswers = questions.map((_, idx) => ({
        questionIndex: idx,
        selectedOptionIndex: answers[idx] ?? null,
        markedForReview: Boolean(markedReview[idx]),
      }));
      const timeTakenSeconds = Math.max(0, totalSeconds - secondsLeft);
      const res = await civilServiceService.submitPrelimsAttempt(paper._id, {
        answers: formattedAnswers,
        timeTakenSeconds,
      });
      setReport(res);
      setPhase('REPORT');
    } catch (err) {
      console.error('Failed to submit test:', err);
      submittedRef.current = false;
      alert('Failed to submit test. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }, [answers, markedReview, paper._id, questions, secondsLeft, totalSeconds]);

  useEffect(() => {
    if (phase !== 'EXAM') return;
    if (secondsLeft <= 0) {
      handleSubmit();
      return;
    }
    const timer = setInterval(() => {
      setSecondsLeft((prev) => prev - 1);
    }, 1000);
    return () => clearInterval(timer);
  }, [phase, secondsLeft, handleSubmit]);

  useEffect(() => {
    const onOnline = () => setIsOnline(true);
    const onOffline = () => setIsOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
    };
  }, []);

  useEffect(() => {
    if (phase !== 'EXAM') return;
    const handleVisibility = () => {
      if (document.hidden) {
        setProctorWarnings((w) => w + 1);
        setWarningModalReason('Tab switch or window minimize detected!');
        setWarningCountdown(90);
      }
    };
    const handleFullscreen = () => {
      if (!document.fullscreenElement) {
        setProctorWarnings((w) => w + 1);
        setWarningModalReason('Fullscreen mode was exited!');
        setWarningCountdown(90);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    document.addEventListener('fullscreenchange', handleFullscreen);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      document.removeEventListener('fullscreenchange', handleFullscreen);
    };
  }, [phase]);

  useEffect(() => {
    if (phase !== 'EXAM' || !warningModalReason) return;
    if (warningCountdown <= 0) {
      setWarningModalReason(null);
      handleSubmit();
      return;
    }
    const t = setInterval(() => setWarningCountdown((c) => c - 1), 1000);
    return () => clearInterval(t);
  }, [phase, warningModalReason, warningCountdown, handleSubmit]);

  const goToQuestion = (idx: number) => {
    setCurrentIndex(idx);
    setVisited((prev) => ({ ...prev, [idx]: true }));
  };

  const selectOption = (optIdx: number) => {
    setAnswers((prev) => ({ ...prev, [currentIndex]: optIdx }));
  };

  const clearResponse = () => {
    setAnswers((prev) => {
      const next = { ...prev };
      delete next[currentIndex];
      return next;
    });
  };

  const toggleMarkForReviewAndNext = () => {
    setMarkedReview((prev) => ({ ...prev, [currentIndex]: true }));
    if (currentIndex < questions.length - 1) {
      goToQuestion(currentIndex + 1);
    }
  };

  const saveAndNext = () => {
    // Clear Mark for Review when explicitly saved/answered
    setMarkedReview((prev) => {
      if (!prev[currentIndex]) return prev;
      const next = { ...prev };
      delete next[currentIndex];
      return next;
    });
    if (currentIndex < questions.length - 1) {
      goToQuestion(currentIndex + 1);
    }
  };

  const formatTime = (secs: number) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    return `${h > 0 ? String(h).padStart(2, '0') + ':' : ''}${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  };

  // 1. INSTRUCTIONS SCREEN (Full-screen overlay, modern 2-column layout)
  if (phase === 'INSTRUCTIONS') {
    return (
      <div className="fixed inset-0 z-[1200] bg-gradient-to-br from-indigo-50/70 via-white to-purple-50/60 dark:from-zinc-950 dark:via-zinc-950 dark:to-indigo-950/20 overflow-y-auto p-4 sm:p-8 flex items-center justify-center">
        <div className="max-w-5xl w-full bg-white/95 dark:bg-zinc-900/95 backdrop-blur-md border border-zinc-200/80 dark:border-zinc-800 rounded-3xl p-6 sm:p-8 shadow-xl space-y-6">
          {/* Top Stepper */}
          <div className="flex flex-wrap items-center justify-between gap-4 pb-4 border-b border-zinc-200 dark:border-zinc-800">
            <button
              onClick={onExit}
              className="inline-flex items-center gap-2 text-sm font-medium text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
            >
              <ArrowLeft className="w-4 h-4" /> Back to Papers
            </button>
            <div className="flex items-center gap-2 text-xs font-semibold">
              <span className="px-3 py-1 rounded-full bg-indigo-600 text-white">1. Instructions</span>
              <span className="text-zinc-400">→</span>
              <span className="px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500">2. Environment Check</span>
              <span className="text-zinc-400">→</span>
              <span className="px-3 py-1 rounded-full bg-zinc-100 dark:bg-zinc-800 text-zinc-500">3. Live Exam</span>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-6">
            {/* Left: Exam Details & Rules */}
            <div className="lg:col-span-7 space-y-5">
              <div>
                <span className="inline-block px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 mb-2">
                  Proctored CBT Examination
                </span>
                <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">{paper.title}</h1>
                <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
                  Read the instructions and marking scheme carefully before proceeding.
                </p>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700">
                  <div className="text-xs text-zinc-500">Questions</div>
                  <div className="text-xl font-bold text-zinc-900 dark:text-white">{questions.length}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700">
                  <div className="text-xs text-zinc-500">Duration</div>
                  <div className="text-xl font-bold text-zinc-900 dark:text-white">{paper.durationMinutes}m</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
                  <div className="text-xs text-emerald-600 dark:text-emerald-400">Correct</div>
                  <div className="text-xl font-bold text-emerald-700 dark:text-emerald-300">+{paper.positiveMarks}</div>
                </div>
                <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900">
                  <div className="text-xs text-rose-600 dark:text-rose-400">Negative</div>
                  <div className="text-xl font-bold text-rose-700 dark:text-rose-300">-{paper.negativeMarks}</div>
                </div>
              </div>

              <div className="space-y-2.5 text-sm text-zinc-700 dark:text-zinc-300 bg-zinc-50/80 dark:bg-zinc-800/40 p-5 rounded-2xl border border-zinc-200 dark:border-zinc-800">
                <p>• Each question has 4 options with only one correct answer.</p>
                <p>• The countdown timer will auto-submit your test when time expires.</p>
                <p>• Use <strong>Mark for Review</strong> to flag questions to revisit later.</p>
                <p>• Use <strong>Clear Response</strong> to deselect an already chosen option.</p>
                <p>• <strong>Proctoring Active:</strong> Tab switching, minimizing, or exiting fullscreen triggers a 90s warning.</p>
              </div>
            </div>

            {/* Right: Palette Legend & Proceed */}
            <div className="lg:col-span-5 flex flex-col justify-between bg-zinc-50/80 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-5">
              <div className="space-y-4">
                <h3 className="font-bold text-zinc-900 dark:text-white text-sm">Question Palette Guide</h3>
                <div className="space-y-2.5 text-xs text-zinc-600 dark:text-zinc-300">
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-lg bg-emerald-600 text-white font-bold flex items-center justify-center">1</span>
                    <span><strong>Answered</strong> — Saved & counted for evaluation</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-lg bg-purple-600 text-white font-bold flex items-center justify-center">2</span>
                    <span><strong>Marked for Review</strong> — Flagged to revisit later</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-lg bg-rose-500 text-white font-bold flex items-center justify-center">3</span>
                    <span><strong>Visited & Unanswered</strong> — Skipped</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="w-6 h-6 rounded-lg bg-zinc-200 dark:bg-zinc-700 text-zinc-700 dark:text-zinc-300 font-bold flex items-center justify-center">4</span>
                    <span><strong>Not Visited</strong> — Not opened yet</span>
                  </div>
                </div>
              </div>

              <div className="space-y-4 pt-4 border-t border-zinc-200 dark:border-zinc-700">
                <label className="flex items-start gap-3 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={agreed}
                    onChange={(e) => setAgreed(e.target.checked)}
                    className="mt-1 w-4 h-4 rounded border-zinc-300 text-indigo-600 focus:ring-indigo-500"
                  />
                  <span className="text-xs text-zinc-700 dark:text-zinc-300 leading-relaxed">
                    I have read and understood all instructions, negative marking, and proctoring rules.
                  </span>
                </label>

                <button
                  disabled={!agreed || questions.length === 0}
                  onClick={() => setPhase('ENV_CHECK')}
                  className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed text-white font-semibold text-sm shadow-sm transition-colors"
                >
                  {questions.length === 0 ? 'No Questions Available' : 'Next: Environment Check →'}
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 1B. ENVIRONMENT & CAMERA CHECK SCREEN
  if (phase === 'ENV_CHECK') {
    return (
      <div className="fixed inset-0 z-[1200] bg-zinc-50 dark:bg-zinc-950 overflow-y-auto p-4 sm:p-8">
        <div className="max-w-3xl mx-auto bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-sm space-y-6">
          <button
            onClick={() => setPhase('INSTRUCTIONS')}
            className="inline-flex items-center gap-2 text-sm text-zinc-500 hover:text-zinc-900 dark:hover:text-white"
          >
            <ArrowLeft className="w-4 h-4" /> Back to Instructions
          </button>

          <div>
            <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">Environment & Proctoring Check</h1>
            <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
              Verify your network and camera before entering the proctored examination room.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 gap-5 p-5 rounded-xl bg-zinc-50 dark:bg-zinc-800/40 border border-zinc-200 dark:border-zinc-800">
            <div className="space-y-3 text-xs font-medium">
              <div className="text-sm font-bold text-zinc-900 dark:text-white">System Checks</div>
              <div className={`flex items-center gap-2 ${isOnline ? 'text-emerald-600 dark:text-emerald-400' : 'text-rose-600'}`}>
                <Wifi className="w-4 h-4" /> Network: {isOnline ? 'Connected (Stable)' : 'Offline'}
              </div>
              <div className={`flex items-center gap-2 ${cameraReady ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
                <Camera className="w-4 h-4" /> Camera: {cameraReady ? 'Verified & Active' : 'Not Verified Yet'}
              </div>
              <div className="flex items-center gap-2 text-emerald-600 dark:text-emerald-400">
                <ShieldAlert className="w-4 h-4" /> Fullscreen & Tab Proctoring: Ready
              </div>
              {!cameraReady && (
                <button
                  type="button"
                  onClick={startCameraCheck}
                  className="mt-2 inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold"
                >
                  <Camera className="w-3.5 h-3.5" /> Verify Camera
                </button>
              )}
              {cameraError && <p className="text-rose-500 text-xs">{cameraError}</p>}
            </div>

            <div className="relative flex items-center justify-center bg-zinc-900 rounded-xl overflow-hidden h-44 border border-zinc-700">
              <video
                ref={videoRef}
                autoPlay
                playsInline
                muted
                className={cameraReady ? 'w-full h-full object-cover' : 'hidden'}
              />
              {!cameraReady && (
                <div className="text-center text-zinc-400 text-xs px-4">
                  <Camera className="w-6 h-6 mx-auto mb-1 opacity-60" />
                  Click "Verify Camera" to preview webcam
                </div>
              )}
            </div>
          </div>

          <button
            disabled={!isOnline}
            onClick={() => {
              document.documentElement.requestFullscreen?.().catch(() => {});
              setPhase('EXAM');
            }}
            className="w-full sm:w-auto px-8 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-semibold transition-colors"
          >
            Proceed & Start Proctored Exam
          </button>
        </div>
      </div>
    );
  }

  // 2. REPORT SCREEN
  if (phase === 'REPORT' && report) {
    return (
      <div className="max-w-5xl mx-auto space-y-6">
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-4 mb-6">
            <div>
              <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">{report.paperTitle} — Performance Report</h1>
              <p className="text-sm text-zinc-500">
                Time Taken: {formatTime(report.timeTakenSeconds)} • Proctoring Warnings: {proctorWarnings}
              </p>
            </div>
            <button
              onClick={onExit}
              className="px-4 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-sm font-medium text-zinc-800 dark:text-zinc-200"
            >
              Back to Papers
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
            <div className="p-4 rounded-xl bg-indigo-50 dark:bg-indigo-950/30 border border-indigo-200 dark:border-indigo-900">
              <div className="flex items-center gap-1.5 text-xs text-indigo-600 dark:text-indigo-400 font-medium">
                <Award className="w-4 h-4" /> Net Score
              </div>
              <div className="text-2xl font-bold text-indigo-700 dark:text-indigo-300 mt-1">
                {report.score} <span className="text-sm font-normal">/ {report.maxScore}</span>
              </div>
            </div>
            <div className="p-4 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200 dark:border-emerald-900">
              <div className="flex items-center gap-1.5 text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                <CheckCircle2 className="w-4 h-4" /> Correct
              </div>
              <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">{report.correctCount}</div>
            </div>
            <div className="p-4 rounded-xl bg-rose-50 dark:bg-rose-950/30 border border-rose-200 dark:border-rose-900">
              <div className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 font-medium">
                <XCircle className="w-4 h-4" /> Wrong
              </div>
              <div className="text-2xl font-bold text-rose-700 dark:text-rose-300 mt-1">{report.wrongCount}</div>
            </div>
            <div className="p-4 rounded-xl bg-zinc-50 dark:bg-zinc-800/60 border border-zinc-200 dark:border-zinc-700">
              <div className="flex items-center gap-1.5 text-xs text-zinc-500 font-medium">
                <AlertCircle className="w-4 h-4" /> Unattempted
              </div>
              <div className="text-2xl font-bold text-zinc-700 dark:text-zinc-200 mt-1">{report.unattemptedCount}</div>
            </div>
            <div className="p-4 rounded-xl bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-900">
              <div className="flex items-center gap-1.5 text-xs text-amber-600 dark:text-amber-400 font-medium">
                <Target className="w-4 h-4" /> Accuracy
              </div>
              <div className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1">{report.accuracy}%</div>
            </div>
          </div>
        </div>

        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-sm space-y-4">
          <h2 className="text-lg font-bold text-zinc-900 dark:text-white">Question-by-Question Review</h2>
          {report.review.map((item) => (
            <div
              key={item.questionIndex}
              className="p-5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/50 dark:bg-zinc-800/30 space-y-3"
            >
              <div className="flex items-start justify-between gap-3">
                <span className="text-sm font-semibold text-zinc-900 dark:text-white">
                  Q{item.questionNumber}. {item.questionText}
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => toggleBookmark(item)}
                    title="Bookmark for revision"
                    className={`p-1.5 rounded-lg border transition-colors ${
                      bookmarkedKeys[`${paper._id}_${item.questionIndex}`]
                        ? 'bg-amber-50 border-amber-300 text-amber-600 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-400'
                        : 'border-zinc-200 dark:border-zinc-700 text-zinc-400 hover:text-zinc-700'
                    }`}
                  >
                    <Bookmark className="w-3.5 h-3.5" />
                  </button>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                      item.status === 'CORRECT'
                        ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-300'
                        : item.status === 'WRONG'
                        ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                        : 'bg-zinc-200 text-zinc-700 dark:bg-zinc-700 dark:text-zinc-300'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-2">
                {item.options.map((opt, oIdx) => {
                  const isCorrect = oIdx === item.correctOptionIndex;
                  const isSelected = oIdx === item.selectedOptionIndex;
                  let cls = 'border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 text-zinc-700 dark:text-zinc-300';
                  if (isCorrect) cls = 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-200 font-medium';
                  else if (isSelected && !isCorrect) cls = 'border-rose-500 bg-rose-50 dark:bg-rose-950/30 text-rose-800 dark:text-rose-200';

                  return (
                    <div key={oIdx} className={`px-3.5 py-2 rounded-lg border text-sm ${cls}`}>
                      <span className="font-semibold mr-2">{String.fromCharCode(65 + oIdx)}.</span>
                      {opt}
                    </div>
                  );
                })}
              </div>

              {item.explanation && (
                <div className="text-xs text-zinc-600 dark:text-zinc-400 bg-white dark:bg-zinc-900 p-3 rounded-lg border border-zinc-200 dark:border-zinc-800">
                  <strong className="text-zinc-800 dark:text-zinc-200">Explanation: </strong>
                  {item.explanation}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 3. INTERACTIVE EXAM UI
  const currentQ = questions[currentIndex];
  if (!currentQ) return null;

  const answeredCount = Object.keys(answers).length;
  const reviewCount = Object.values(markedReview).filter(Boolean).length;

  return (
    <div className="fixed inset-0 z-[1200] bg-zinc-50 dark:bg-zinc-950 overflow-y-auto p-4 sm:p-6">
      <div className="max-w-7xl mx-auto">
        {warningModalReason && (
          <div className="fixed inset-0 z-[1300] bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="bg-white dark:bg-zinc-900 border-2 border-rose-500 rounded-2xl max-w-md w-full p-6 sm:p-8 text-center shadow-2xl space-y-4">
              <div className="w-14 h-14 rounded-full bg-rose-100 dark:bg-rose-950/60 text-rose-600 flex items-center justify-center mx-auto">
                <ShieldAlert className="w-8 h-8" />
              </div>
              <h2 className="text-xl font-bold text-zinc-900 dark:text-white">Proctoring Warning #{proctorWarnings}</h2>
              <p className="text-sm text-zinc-600 dark:text-zinc-300">{warningModalReason}</p>
              <div className="py-3 px-4 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 font-mono text-2xl font-bold">
                Auto-submitting in {warningCountdown}s
              </div>
              <p className="text-xs text-zinc-500">
                Click "Continue Exam" within 90 seconds to return to your test, otherwise it will be auto-submitted.
              </p>
              <button
                type="button"
                onClick={() => {
                  document.documentElement.requestFullscreen?.().catch(() => {});
                  setWarningModalReason(null);
                }}
                className="w-full py-3 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm"
              >
                Continue Exam
              </button>
            </div>
          </div>
        )}
      {/* Top Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl px-6 py-4 mb-6 shadow-sm">
        <div>
          <h2 className="font-bold text-zinc-900 dark:text-white">{paper.title}</h2>
          <p className="text-xs text-zinc-500">
            Question {currentIndex + 1} of {questions.length} • +{paper.positiveMarks} / -{paper.negativeMarks}
          </p>
        </div>
        <div className="flex items-center gap-4">
          <div
            className={`flex items-center gap-2 px-4 py-2 rounded-xl font-mono font-bold text-sm ${
              secondsLeft < 300
                ? 'bg-rose-100 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300 animate-pulse'
                : 'bg-zinc-100 text-zinc-800 dark:bg-zinc-800 dark:text-zinc-200'
            }`}
          >
            <Clock className="w-4 h-4" />
            {formatTime(secondsLeft)}
          </div>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="px-5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold transition-colors disabled:opacity-50"
          >
            {submitting ? 'Submitting...' : 'Submit Test'}
          </button>
        </div>
      </div>

      <div className="grid lg:grid-cols-12 gap-6">
        {/* Left: Question Area */}
        <div className="lg:col-span-8 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 sm:p-8 shadow-sm flex flex-col justify-between min-h-[460px]">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="px-3 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
                Question {currentIndex + 1}
              </span>
              <div className="flex items-center gap-3">
                {currentQ.subject && (
                  <span className="text-xs text-zinc-500 font-medium">{currentQ.subject}</span>
                )}
                <button
                  type="button"
                  onClick={() =>
                    toggleBookmark({
                      questionIndex: currentIndex,
                      questionNumber: currentQ.questionNumber || currentIndex + 1,
                      questionText: currentQ.questionText,
                      options: currentQ.options,
                      selectedOptionIndex: answers[currentIndex] ?? null,
                      correctOptionIndex: currentQ.correctOptionIndex ?? 0,
                      explanation: currentQ.explanation || '',
                      subject: currentQ.subject || 'General',
                      markedForReview: Boolean(markedReview[currentIndex]),
                      status: 'UNATTEMPTED',
                    })
                  }
                  title="Bookmark this question"
                  className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border text-xs font-medium transition-colors ${
                    bookmarkedKeys[`${paper._id}_${currentIndex}`]
                      ? 'bg-amber-50 border-amber-300 text-amber-700 dark:bg-amber-950/40 dark:border-amber-700 dark:text-amber-300'
                      : 'border-zinc-200 dark:border-zinc-700 text-zinc-500 hover:text-zinc-800 dark:hover:text-zinc-200'
                  }`}
                >
                  <Bookmark className="w-3.5 h-3.5" />
                  {bookmarkedKeys[`${paper._id}_${currentIndex}`] ? 'Bookmarked' : 'Bookmark'}
                </button>
              </div>
            </div>

            <p className="text-base sm:text-lg font-medium text-zinc-900 dark:text-white leading-relaxed mb-6">
              {currentQ.questionText}
            </p>

            <div className="space-y-3">
              {currentQ.options.map((opt, idx) => {
                const isSelected = answers[currentIndex] === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => selectOption(idx)}
                    className={`w-full text-left p-4 rounded-xl border-2 transition-all flex items-center gap-3.5 ${
                      isSelected
                        ? 'border-indigo-600 bg-indigo-50/70 dark:bg-indigo-950/30 text-indigo-900 dark:text-indigo-100'
                        : 'border-zinc-200 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700 text-zinc-800 dark:text-zinc-200'
                    }`}
                  >
                    <span
                      className={`w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0 ${
                        isSelected
                          ? 'bg-indigo-600 text-white'
                          : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                      }`}
                    >
                      {String.fromCharCode(65 + idx)}
                    </span>
                    <span className="text-sm sm:text-base">{opt}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-6 mt-8 border-t border-zinc-200 dark:border-zinc-800">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={clearResponse}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Clear Response
              </button>
              <button
                type="button"
                onClick={toggleMarkForReviewAndNext}
                className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border text-xs font-medium transition-colors ${
                  markedReview[currentIndex]
                    ? 'border-purple-500 bg-purple-50 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300'
                    : 'border-zinc-200 dark:border-zinc-700 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <Flag className="w-3.5 h-3.5" /> Mark for Review & Next
              </button>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={currentIndex === 0}
                onClick={() => goToQuestion(currentIndex - 1)}
                className="inline-flex items-center gap-1 px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-sm font-medium disabled:opacity-40"
              >
                <ChevronLeft className="w-4 h-4" /> Prev
              </button>
              <button
                type="button"
                onClick={saveAndNext}
                className="inline-flex items-center gap-1 px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
              >
                Save & Next <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Right: Question Palette */}
        <div className="lg:col-span-4 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-sm h-fit">
          <h3 className="font-bold text-zinc-900 dark:text-white mb-4">Question Palette</h3>

          <div className="grid grid-cols-5 gap-2 mb-6">
            {questions.map((_, idx) => {
              const isAnswered = answers[idx] !== undefined && answers[idx] !== null;
              const isReview = Boolean(markedReview[idx]);
              const isVisited = Boolean(visited[idx]);
              const isCurrent = idx === currentIndex;

              let bg = 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'; // Not visited
              if (isReview) bg = 'bg-purple-600 text-white';
              else if (isAnswered) bg = 'bg-emerald-600 text-white';
              else if (isVisited) bg = 'bg-rose-500 text-white';

              return (
                <button
                  key={idx}
                  type="button"
                  onClick={() => goToQuestion(idx)}
                  className={`h-10 rounded-lg font-semibold text-sm transition-all ${bg} ${
                    isCurrent ? 'ring-2 ring-offset-2 ring-indigo-600 dark:ring-offset-zinc-900' : ''
                  }`}
                >
                  {idx + 1}
                </button>
              );
            })}
          </div>

          <div className="space-y-2 text-xs text-zinc-600 dark:text-zinc-400 pt-4 border-t border-zinc-200 dark:border-zinc-800">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-emerald-600 inline-block" /> Answered</span>
              <span className="font-semibold">{answeredCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-purple-600 inline-block" /> Marked for Review</span>
              <span className="font-semibold">{reviewCount}</span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-rose-500 inline-block" /> Visited & Unanswered</span>
              <span className="font-semibold">
                {Object.keys(visited).filter((k) => answers[Number(k)] === undefined && !markedReview[Number(k)]).length}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-2"><span className="w-3 h-3 rounded bg-zinc-200 dark:bg-zinc-700 inline-block" /> Not Visited</span>
              <span className="font-semibold">{questions.length - Object.keys(visited).length}</span>
            </div>
          </div>
        </div>
      </div>
      </div>

      {/* Floating Draggable Live Camera */}
      {cameraReady && (
        showFloatingCam ? (
          <div
            style={{ right: `${camPos.x}px`, bottom: `${camPos.y}px` }}
            onMouseDown={(e) => {
              dragRef.current = {
                dragging: true,
                startX: e.clientX,
                startY: e.clientY,
                origX: camPos.x,
                origY: camPos.y,
              };
            }}
            className="fixed z-[1250] w-48 rounded-2xl overflow-hidden shadow-2xl border-2 border-indigo-500 bg-zinc-900 cursor-move select-none"
          >
            <div className="flex items-center justify-between px-2.5 py-1 bg-zinc-900/90 text-white text-[10px] font-semibold">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                Live Proctor
              </span>
              <button
                type="button"
                onMouseDown={(e) => e.stopPropagation()}
                onClick={() => setShowFloatingCam(false)}
                className="px-1.5 py-0.5 rounded bg-zinc-800 hover:bg-zinc-700 text-zinc-300"
              >
                Hide
              </button>
            </div>
            <video
              ref={floatingVideoRef}
              autoPlay
              playsInline
              muted
              className="w-full h-32 object-cover pointer-events-none"
            />
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setShowFloatingCam(true)}
            className="fixed right-6 bottom-6 z-[1250] inline-flex items-center gap-2 px-4 py-2 rounded-full bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-lg"
          >
            <Camera className="w-3.5 h-3.5" /> Show Camera
          </button>
        )
      )}
    </div>
  );
};
