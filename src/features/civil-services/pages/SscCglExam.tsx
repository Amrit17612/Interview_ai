import React, { useState, useEffect } from 'react';
import { useSearchParams } from 'react-router-dom';
import {
  FileText, Download, Play, BookOpen, HelpCircle, Sparkles, Eye, X, BarChart3, Bookmark, Trash2
} from 'lucide-react';
import { civilServiceService } from '../../../services/civilService.service';
import type { CivilServicePaper } from '../../../services/civilService.service';
import { PrelimsTestEngine } from '../components/PrelimsTestEngine';

type SscTab = 'SYLLABUS' | 'PYQ' | 'SUBJECT_WISE' | 'GUESS_PAPER' | 'PREPARATION' | 'PROGRESS' | 'BOOKMARKS';
type SscStage = 'TIER_1' | 'TIER_2';

const TIER_1_SUBJECTS = [
  'ALL',
  'General Intelligence & Reasoning',
  'General Awareness',
  'Quantitative Aptitude',
  'English Comprehension',
];

const TIER_2_SUBJECTS = [
  'ALL',
  'Mathematical Abilities',
  'Reasoning & General Intelligence',
  'English Language & Comprehension',
  'General Awareness',
  'Computer Knowledge',
];

export const SscCglExam: React.FC = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const stageParam = (searchParams.get('stage') as SscStage) || 'TIER_1';
  const tabParam = (searchParams.get('tab') as SscTab) || 'PYQ';

  const [stage, setStage] = useState<SscStage>(stageParam === 'TIER_2' ? 'TIER_2' : 'TIER_1');
  const [activeTab, setActiveTab] = useState<SscTab>(tabParam);
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [selectedYear, setSelectedYear] = useState<string>('ALL');
  const [selectedShift, setSelectedShift] = useState<string>('ALL');
  const [papers, setPapers] = useState<CivilServicePaper[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTestPaper, setActiveTestPaper] = useState<CivilServicePaper | null>(null);
  const [pdfPreviewUrl, setPdfPreviewUrl] = useState<string | null>(null);
  const [pdfTitle, setPdfTitle] = useState<string>('');
  const [inlineSyllabusUrl, setInlineSyllabusUrl] = useState<string | null>(null);
  const [attempts, setAttempts] = useState<any[]>([]);
  const [bookmarks, setBookmarks] = useState<any[]>([]);

  useEffect(() => {
    const s = searchParams.get('stage') as SscStage;
    const t = searchParams.get('tab') as SscTab;
    if (s === 'TIER_1' || s === 'TIER_2') {
      setStage(s);
      setSelectedSubject('ALL');
    }
    if (t && ['SYLLABUS', 'PYQ', 'SUBJECT_WISE', 'GUESS_PAPER', 'PREPARATION', 'PROGRESS', 'BOOKMARKS'].includes(t)) {
      setActiveTab(t);
    }
  }, [searchParams]);

  useEffect(() => {
    let mounted = true;
    const load = async () => {
      setLoading(true);
      try {
        if (activeTab === 'PROGRESS') {
          const data = await civilServiceService.getMyAttempts();
          if (mounted) setAttempts(data.filter((a: any) => a.exam === 'SSC_CGL'));
        } else if (activeTab === 'BOOKMARKS') {
          try {
            const saved = JSON.parse(localStorage.getItem('civil_services_bookmarks') || '[]');
            if (mounted) setBookmarks(saved);
          } catch {
            if (mounted) setBookmarks([]);
          }
        } else {
          const data = await civilServiceService.getPapers({
            exam: 'SSC_CGL',
            stage,
            category: activeTab,
            subject: activeTab === 'SUBJECT_WISE' ? selectedSubject : undefined,
          });
          if (mounted) {
            setPapers(data);
            if (activeTab === 'SYLLABUS' && data.length > 0 && data[0].hasPdf) {
              const url = await civilServiceService.fetchPdfBlobUrl(data[0]._id, false);
              if (mounted) setInlineSyllabusUrl(url);
            } else if (mounted) {
              setInlineSyllabusUrl(null);
            }
          }
        }
      } catch (err) {
        console.error('Failed to load SSC CGL data:', err);
      } finally {
        if (mounted) setLoading(false);
      }
    };
    load();
    return () => {
      mounted = false;
    };
  }, [stage, activeTab, selectedSubject]);

  const handleTabChange = (tab: SscTab) => {
    setActiveTab(tab);
    setSearchParams({ stage, tab });
  };

  const handleStartTest = async (paperId: string) => {
    try {
      const fullPaper = await civilServiceService.getPaperById(paperId);
      setActiveTestPaper(fullPaper);
    } catch (err) {
      console.error('Failed to load test:', err);
      alert('Failed to load test paper.');
    }
  };

  const handleViewPdf = async (paper: CivilServicePaper) => {
    try {
      const url = await civilServiceService.fetchPdfBlobUrl(paper._id, false);
      setPdfPreviewUrl(url);
      setPdfTitle(paper.title);
    } catch (err) {
      console.error('Failed to load PDF:', err);
      alert('PDF not available for this item.');
    }
  };

  const handleDownloadPdf = async (paper: CivilServicePaper) => {
    try {
      const url = await civilServiceService.fetchPdfBlobUrl(paper._id, true);
      const a = document.createElement('a');
      a.href = url;
      a.download = paper.pdfFileName || `${paper.title}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Failed to download PDF:', err);
      alert('Failed to download PDF.');
    }
  };

  const removeBookmark = (key: string) => {
    const next = bookmarks.filter((b) => b.key !== key);
    setBookmarks(next);
    localStorage.setItem('civil_services_bookmarks', JSON.stringify(next));
  };

  if (activeTestPaper) {
    return (
      <div className="p-4 sm:p-6">
        <PrelimsTestEngine paper={activeTestPaper} onExit={() => setActiveTestPaper(null)} />
      </div>
    );
  }

  const subjects = stage === 'TIER_1' ? TIER_1_SUBJECTS : TIER_2_SUBJECTS;
  const tabs: Array<{ id: SscTab; label: string; icon: React.ElementType }> = [
    { id: 'SYLLABUS', label: 'Syllabus', icon: BookOpen },
    { id: 'PYQ', label: 'Previous Year Questions', icon: HelpCircle },
    { id: 'SUBJECT_WISE', label: 'Subject-wise', icon: FileText },
    { id: 'GUESS_PAPER', label: 'Guess Papers', icon: Sparkles },
    { id: 'PREPARATION', label: 'Preparation', icon: FileText },
    { id: 'PROGRESS', label: 'My Progress', icon: BarChart3 },
    { id: 'BOOKMARKS', label: 'Bookmarks', icon: Bookmark },
  ];

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-bold text-zinc-900 dark:text-white">
          SSC CGL — {stage === 'TIER_1' ? 'Tier-I (Prelims)' : 'Tier-II (Mains)'}
        </h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1">
          Syllabus PDFs, Previous Year Questions (PDF & Timed MCQ Tests), Subject-wise Tests, Guess Papers, and Preparation Material.
        </p>
      </div>

      {/* Sub-category Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => handleTabChange(tab.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                isActive
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-zinc-100 dark:bg-zinc-800/70 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200 dark:hover:bg-zinc-800'
              }`}
            >
              <Icon className="w-4 h-4" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {activeTab === 'PYQ' && (
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex flex-wrap gap-1.5">
            {['ALL', '2026', '2025', '2024', '2023', '2022', '2021', '2020'].map((yr) => (
              <button
                key={yr}
                onClick={() => setSelectedYear(yr)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  selectedYear === yr
                    ? 'bg-indigo-600 text-white'
                    : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                }`}
              >
                {yr === 'ALL' ? 'All Years' : yr}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['ALL', 'Shift 1', 'Shift 2', 'Shift 3', 'Shift 4'].map((sh) => (
              <button
                key={sh}
                onClick={() => setSelectedShift(sh)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                  selectedShift === sh
                    ? 'bg-emerald-600 text-white'
                    : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                }`}
              >
                {sh === 'ALL' ? 'All Shifts' : sh}
              </button>
            ))}
          </div>
        </div>
      )}

      {activeTab === 'SUBJECT_WISE' && (
        <div className="flex flex-wrap gap-2">
          {subjects.map((subj) => (
            <button
              key={subj}
              onClick={() => setSelectedSubject(subj)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                selectedSubject === subj
                  ? 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-300 dark:border-indigo-700'
                  : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800'
              }`}
            >
              {subj === 'ALL' ? 'All Subjects' : subj}
            </button>
          ))}
        </div>
      )}

      {/* Content */}
      {loading ? (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-48 rounded-2xl bg-zinc-100 dark:bg-zinc-800/60 animate-pulse" />
          ))}
        </div>
      ) : activeTab === 'PROGRESS' ? (
        attempts.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl">
            <BarChart3 className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">No SSC CGL Attempts Yet</h3>
            <p className="text-sm text-zinc-500 mt-1">Complete a Tier-I or Tier-II test to see your analytics.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {attempts.map((att) => (
              <div
                key={att._id}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4"
              >
                <div>
                  <div className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 mb-1">
                    {att.paper?.subject || att.stage}
                  </div>
                  <h3 className="font-bold text-zinc-900 dark:text-white">{att.paper?.title || 'SSC CGL Paper'}</h3>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    {new Date(att.createdAt).toLocaleDateString()} • Correct: {att.correctCount} • Wrong: {att.wrongCount}
                  </p>
                </div>
                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <div className="text-xs text-zinc-500">Score</div>
                    <div className="text-lg font-bold text-zinc-900 dark:text-white">
                      {att.score} / {att.maxScore}
                    </div>
                  </div>
                  <div className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 font-bold text-sm">
                    {att.accuracy}% Accuracy
                  </div>
                </div>
              </div>
            ))}
          </div>
        )
      ) : activeTab === 'BOOKMARKS' ? (
        bookmarks.length === 0 ? (
          <div className="text-center py-16 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl">
            <Bookmark className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
            <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">No Bookmarked Questions</h3>
            <p className="text-sm text-zinc-500 mt-1">Bookmark difficult questions from your test report for quick revision.</p>
          </div>
        ) : (
          <div className="space-y-4">
            {bookmarks.map((b) => (
              <div
                key={b.key}
                className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                      {b.paperTitle} • {b.subject}
                    </span>
                    <p className="text-sm font-semibold text-zinc-900 dark:text-white mt-1">{b.questionText}</p>
                  </div>
                  <button
                    onClick={() => removeBookmark(b.key)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    title="Remove bookmark"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <div className="text-xs text-emerald-700 dark:text-emerald-300 font-medium">
                  Correct Answer: {String.fromCharCode(65 + (b.correctOptionIndex ?? 0))}. {b.options?.[b.correctOptionIndex]}
                </div>
              </div>
            ))}
          </div>
        )
      ) : activeTab === 'SYLLABUS' && papers.length > 0 && inlineSyllabusUrl ? (
        <div className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl overflow-hidden shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-800/40">
            <h3 className="font-bold text-zinc-900 dark:text-white text-sm sm:text-base">
              {papers[0].title}
            </h3>
            <button
              onClick={() => handleDownloadPdf(papers[0])}
              className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-sm"
            >
              <Download className="w-4 h-4" /> Download PDF
            </button>
          </div>
          <iframe
            src={inlineSyllabusUrl}
            title={papers[0].title}
            className="w-full h-[78vh] border-0"
          />
        </div>
      ) : papers.length === 0 ? (
        <div className="text-center py-16 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl">
          <FileText className="w-10 h-10 text-zinc-400 mx-auto mb-3" />
          <h3 className="text-lg font-semibold text-zinc-900 dark:text-white">No Content Available Yet</h3>
          <p className="text-sm text-zinc-500 mt-1">
            Admin has not uploaded any {activeTab.replace('_', ' ').toLowerCase()} items for SSC CGL {stage.replace('_', '-')} yet.
          </p>
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {papers
            .filter((paper) => {
              if (activeTab !== 'PYQ') return true;
              if (selectedYear !== 'ALL' && String(paper.year) !== selectedYear) return false;
              if (selectedShift !== 'ALL' && paper.shift !== selectedShift) return false;
              return true;
            })
            .map((paper) => (
            <div
              key={paper._id}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 shadow-sm flex flex-col justify-between gap-4 hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2 mb-3">
                  <span className="px-2.5 py-1 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
                    {paper.examDate || paper.shift
                      ? `${paper.examDate ? paper.examDate : `Year ${paper.year || ''}`}${paper.shift ? ` • ${paper.shift}` : ''}`
                      : paper.year
                      ? `Year ${paper.year}`
                      : paper.subject || activeTab}
                  </span>
                  {(paper.questionCount ?? 0) > 0 && (
                    <span className="text-xs text-zinc-500 font-medium">
                      {paper.questionCount} MCQs • {paper.durationMinutes}m
                    </span>
                  )}
                </div>
                <h3 className="text-lg font-bold text-zinc-900 dark:text-white">{paper.title}</h3>
                {paper.description && (
                  <p className="text-sm text-zinc-500 dark:text-zinc-400 mt-1.5 line-clamp-2">
                    {paper.description}
                  </p>
                )}
              </div>

              <div className="space-y-2.5 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                {paper.hasPdf && (
                  <div className="grid grid-cols-2 gap-2.5">
                    <button
                      onClick={() => handleViewPdf(paper)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                    >
                      <Eye className="w-4 h-4" /> View PDF
                    </button>
                    <button
                      onClick={() => handleDownloadPdf(paper)}
                      className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200"
                    >
                      <Download className="w-4 h-4" /> Download
                    </button>
                  </div>
                )}

                {(activeTab === 'PYQ' || activeTab === 'GUESS_PAPER' || activeTab === 'SUBJECT_WISE') && (paper.questionCount ?? 0) > 0 && (
                  <button
                    onClick={() => handleStartTest(paper._id)}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold shadow-sm"
                  >
                    <Play className="w-4 h-4" /> Start Test
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {pdfPreviewUrl && (
        <div className="fixed inset-0 z-[1100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6">
          <div className="bg-white dark:bg-zinc-900 rounded-2xl w-full max-w-5xl h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="flex items-center justify-between px-6 py-4 border-b border-zinc-200 dark:border-zinc-800">
              <h3 className="font-bold text-zinc-900 dark:text-white truncate">{pdfTitle}</h3>
              <button
                onClick={() => {
                  URL.revokeObjectURL(pdfPreviewUrl);
                  setPdfPreviewUrl(null);
                }}
                className="p-2 rounded-lg hover:bg-zinc-100 dark:hover:bg-zinc-800 text-zinc-500"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <iframe src={pdfPreviewUrl} title={pdfTitle} className="w-full flex-1 border-0" />
          </div>
        </div>
      )}
    </div>
  );
};
