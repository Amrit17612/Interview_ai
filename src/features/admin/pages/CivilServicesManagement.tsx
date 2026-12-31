import React, { useState, useEffect } from 'react';
import {
  Plus, Trash2, FileSpreadsheet, FileText, CheckCircle2, Loader2, Download
} from 'lucide-react';
import { civilServiceService } from '../../../services/civilService.service';
import type { CivilServicePaper } from '../../../services/civilService.service';

export const CivilServicesManagement: React.FC = () => {
  const [papers, setPapers] = useState<CivilServicePaper[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [filterYear, setFilterYear] = useState<string>('ALL');
  const [filterShift, setFilterShift] = useState<string>('ALL');

  // Create form state
  const [exam, setExam] = useState<'UPSC' | 'SSC_CGL'>('UPSC');
  const [stage, setStage] = useState<'PRELIMS' | 'MAINS' | 'INTERVIEW' | 'TIER_1' | 'TIER_2'>('PRELIMS');
  const [category, setCategory] = useState<'SYLLABUS' | 'PYQ' | 'SUBJECT_WISE' | 'GUESS_PAPER' | 'PREPARATION' | 'MAINS_QUESTION'>('PYQ');
  const [title, setTitle] = useState('');
  const [year, setYear] = useState('2024');
  const [examDate, setExamDate] = useState('');
  const [shift, setShift] = useState('');
  const [subject, setSubject] = useState('History');
  const [description, setDescription] = useState('');
  const [durationMinutes, setDurationMinutes] = useState('120');
  const [positiveMarks, setPositiveMarks] = useState('2');
  const [negativeMarks, setNegativeMarks] = useState('0.66');
  const [creating, setCreating] = useState(false);

  const [uploadingId, setUploadingId] = useState<string | null>(null);

  const loadPapers = async (targetExam = exam) => {
    setLoading(true);
    try {
      const data = await civilServiceService.getAllPapersAdmin({ exam: targetExam });
      setPapers(data);
    } catch (err) {
      console.error('Failed to load papers:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPapers(exam);
  }, [exam]);

  const handleExamSwitch = (nextExam: 'UPSC' | 'SSC_CGL') => {
    setExam(nextExam);
    if (nextExam === 'SSC_CGL') {
      setStage('TIER_1');
      setSubject('General Intelligence & Reasoning');
      setDurationMinutes('60');
      setPositiveMarks('2');
      setNegativeMarks('0.5');
    } else {
      setStage('PRELIMS');
      setSubject('History');
      setDurationMinutes('120');
      setPositiveMarks('2');
      setNegativeMarks('0.66');
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setCreating(true);
    try {
      await civilServiceService.createPaper({
        exam,
        stage,
        category,
        title: title.trim(),
        year: year ? Number(year) : undefined,
        examDate: examDate.trim(),
        shift: shift.trim(),
        subject: subject.trim(),
        description: description.trim(),
        durationMinutes: Number(durationMinutes) || 120,
        positiveMarks: Number(positiveMarks) || 2,
        negativeMarks: Number(negativeMarks) || 0.66,
      });
      setTitle('');
      setDescription('');
      setShowCreate(false);
      await loadPapers();
    } catch (err) {
      console.error('Create failed:', err);
      alert('Failed to create paper');
    } finally {
      setCreating(false);
    }
  };

  const handlePdfUpload = async (paperId: string, file: File) => {
    setUploadingId(paperId);
    try {
      await civilServiceService.uploadPaperPdf(paperId, file);
      await loadPapers();
      alert('PDF uploaded successfully!');
    } catch (err) {
      console.error('PDF upload failed:', err);
      alert('Failed to upload PDF');
    } finally {
      setUploadingId(null);
    }
  };

  const handleBulkUpload = async (paperId: string, file: File) => {
    setUploadingId(paperId);
    try {
      const res = await civilServiceService.bulkUploadQuestions(paperId, file);
      await loadPapers();
      alert(res.message || 'Questions uploaded successfully!');
    } catch (err) {
      console.error('Bulk upload failed:', err);
      alert('Failed to upload Excel/CSV questions. Check column names: Question, Option A, Option B, Option C, Option D, Correct Answer, Explanation.');
    } finally {
      setUploadingId(null);
    }
  };

  const handleDownloadSampleCsv = () => {
    const csv = [
      'Question,Option A,Option B,Option C,Option D,Correct Answer,Subject,Explanation',
      '"Which Article of the Indian Constitution deals with the Election Commission?","Article 324","Article 356","Article 368","Article 280","A","Indian Polity","Article 324 vests superintendence, direction and control of elections in the Election Commission."',
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'civil_services_sample_questions.csv';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleDelete = async (paperId: string) => {
    if (!confirm('Delete this paper?')) return;
    try {
      await civilServiceService.deletePaper(paperId);
      await loadPapers();
    } catch (err) {
      console.error('Delete failed:', err);
      alert('Failed to delete paper');
    }
  };

  return (
    <div className="p-4 sm:p-8 max-w-7xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-zinc-900 dark:text-white">
            Civil Services Management
          </h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Manage UPSC / SSC CGL Syllabus PDFs, Previous Year Questions (PDF + XLS/CSV), Guess Papers, and Mains Questions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleDownloadSampleCsv}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-white dark:bg-zinc-900 hover:bg-zinc-50 dark:hover:bg-zinc-800 text-zinc-700 dark:text-zinc-200 text-sm font-semibold"
          >
            <Download className="w-4 h-4" /> Sample CSV Template
          </button>
          <button
            onClick={() => setShowCreate(!showCreate)}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold"
          >
            <Plus className="w-4 h-4" /> Add New Paper / Module
          </button>
        </div>
      </div>

      {/* Exam Selector Buttons */}
      <div className="flex flex-wrap gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        <button
          onClick={() => handleExamSwitch('UPSC')}
          className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
            exam === 'UPSC'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200'
          }`}
        >
          UPSC Civil Services
        </button>
        <button
          onClick={() => handleExamSwitch('SSC_CGL')}
          className={`px-5 py-2.5 rounded-xl text-sm font-bold transition-all ${
            exam === 'SSC_CGL'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 hover:bg-zinc-200'
          }`}
        >
          SSC CGL
        </button>
      </div>

      {/* Year & Shift Filters */}
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-1.5">
          {['ALL', '2026', '2025', '2024', '2023', '2022', '2021', '2020'].map((yr) => (
            <button
              key={yr}
              onClick={() => setFilterYear(yr)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                filterYear === yr
                  ? 'bg-indigo-600 text-white'
                  : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50'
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
              onClick={() => setFilterShift(sh)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                filterShift === sh
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400 border border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50'
              }`}
            >
              {sh === 'ALL' ? 'All Shifts' : sh}
            </button>
          ))}
        </div>
      </div>

      {showCreate && (
        <form
          onSubmit={handleCreate}
          className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-6 space-y-4 shadow-sm"
        >
          <h2 className="font-bold text-zinc-900 dark:text-white">Create Civil Services Paper / Resource</h2>
          <div className="grid sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-500 mb-1">Exam</label>
              <select
                value={exam}
                onChange={(e) => handleExamSwitch(e.target.value as 'UPSC' | 'SSC_CGL')}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              >
                <option value="UPSC">UPSC</option>
                <option value="SSC_CGL">SSC CGL</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-500 mb-1">Stage</label>
              <select
                value={stage}
                onChange={(e) => setStage(e.target.value as 'PRELIMS' | 'MAINS' | 'INTERVIEW' | 'TIER_1' | 'TIER_2')}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              >
                {exam === 'UPSC' ? (
                  <>
                    <option value="PRELIMS">Prelims</option>
                    <option value="MAINS">Mains</option>
                    <option value="INTERVIEW">Interview</option>
                  </>
                ) : (
                  <>
                    <option value="TIER_1">Tier-I</option>
                    <option value="TIER_2">Tier-II</option>
                  </>
                )}
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-500 mb-1">Category</label>
              <select
                value={category}
                onChange={(e) =>
                  setCategory(
                    e.target.value as 'SYLLABUS' | 'PYQ' | 'SUBJECT_WISE' | 'GUESS_PAPER' | 'PREPARATION' | 'MAINS_QUESTION'
                  )
                }
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              >
                <option value="SYLLABUS">Syllabus</option>
                <option value="PYQ">Previous Year Question (PYQ)</option>
                <option value="SUBJECT_WISE">Subject-wise Test / Material</option>
                <option value="GUESS_PAPER">Guess Paper</option>
                <option value="PREPARATION">Preparation Material</option>
                <option value="MAINS_QUESTION">Mains Question Set</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-4 gap-4">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-zinc-500 mb-1">Title *</label>
              <input
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., SSC CGL Tier-I 14 July 2023 Shift 1"
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-500 mb-1">Year</label>
              <input
                type="number"
                value={year}
                onChange={(e) => setYear(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-500 mb-1">Shift (Optional)</label>
              <select
                value={shift}
                onChange={(e) => setShift(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              >
                <option value="">None</option>
                <option value="Shift 1">Shift 1</option>
                <option value="Shift 2">Shift 2</option>
                <option value="Shift 3">Shift 3</option>
                <option value="Shift 4">Shift 4</option>
              </select>
            </div>
          </div>

          <div className="grid sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-500 mb-1">Exam Date (Optional)</label>
              <input
                type="text"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                placeholder="e.g., 14 Jul 2023"
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-500 mb-1">Description</label>
              <input
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Optional description..."
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              />
            </div>
          </div>

          <div className="grid sm:grid-cols-4 gap-4">
            <div>
              <label className="block text-xs font-semibold text-zinc-500 mb-1">Subject / Paper</label>
              <select
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              >
                <option value="General Studies Paper I">General Studies Paper I</option>
                <option value="History">History</option>
                <option value="Geography">Geography</option>
                <option value="Indian Polity">Indian Polity</option>
                <option value="Indian Economy">Indian Economy</option>
                <option value="Environment & Ecology">Environment & Ecology</option>
                <option value="Science & Technology">Science & Technology</option>
                <option value="Current Affairs">Current Affairs</option>
                <option value="CSAT">CSAT</option>
                <option value="Essay">Mains: Essay</option>
                <option value="GS Paper I">Mains: GS Paper I</option>
                <option value="GS Paper II">Mains: GS Paper II</option>
                <option value="GS Paper III">Mains: GS Paper III</option>
                <option value="GS Paper IV (Ethics)">Mains: GS Paper IV (Ethics)</option>
                <option value="Optional Subject">Mains: Optional Subject</option>
                <option value="General Intelligence & Reasoning">SSC: General Intelligence & Reasoning</option>
                <option value="General Awareness">SSC: General Awareness</option>
                <option value="Quantitative Aptitude">SSC: Quantitative Aptitude</option>
                <option value="English Comprehension">SSC: English Comprehension</option>
                <option value="Mathematical Abilities">SSC Tier-II: Mathematical Abilities</option>
                <option value="Reasoning & General Intelligence">SSC Tier-II: Reasoning & General Intelligence</option>
                <option value="English Language & Comprehension">SSC Tier-II: English Language & Comprehension</option>
                <option value="Computer Knowledge">SSC Tier-II: Computer Knowledge</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-500 mb-1">Duration (mins)</label>
              <input
                type="number"
                value={durationMinutes}
                onChange={(e) => setDurationMinutes(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-500 mb-1">Positive Marks</label>
              <input
                type="number"
                step="0.01"
                value={positiveMarks}
                onChange={(e) => setPositiveMarks(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-zinc-500 mb-1">Negative Marks</label>
              <input
                type="number"
                step="0.01"
                value={negativeMarks}
                onChange={(e) => setNegativeMarks(e.target.value)}
                className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-zinc-500 mb-1">Description</label>
            <input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description..."
              className="w-full px-3 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 bg-zinc-50 dark:bg-zinc-800 text-sm"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowCreate(false)}
              className="px-4 py-2 rounded-xl border border-zinc-200 dark:border-zinc-700 text-sm"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="px-5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-sm font-semibold disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create Paper'}
            </button>
          </div>
        </form>
      )}

      {/* Papers List */}
      {loading ? (
        <div className="h-48 rounded-2xl bg-zinc-100 dark:bg-zinc-800/60 animate-pulse" />
      ) : papers.length === 0 ? (
        <div className="text-center py-14 bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl text-sm text-zinc-500">
          No Civil Services papers created yet. Click "Add New Paper / Module" to get started.
        </div>
      ) : (
        <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {papers
            .filter((p) => {
              if (filterYear !== 'ALL' && String(p.year) !== filterYear) return false;
              if (filterShift !== 'ALL' && p.shift !== filterShift) return false;
              return true;
            })
            .map((p) => (
            <div
              key={p._id}
              className="bg-white dark:bg-zinc-900 border border-zinc-200 dark:border-zinc-800 rounded-2xl p-5 flex flex-col justify-between gap-4 shadow-sm hover:border-indigo-400 dark:hover:border-indigo-600 transition-colors"
            >
              <div>
                <div className="flex items-center justify-between gap-2 text-xs font-semibold mb-2">
                  <span className="px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300">
                    {p.examDate || p.year || p.stage}
                    {p.shift ? ` • ${p.shift}` : ''}
                  </span>
                  <button
                    onClick={() => handleDelete(p._id)}
                    className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/30"
                    title="Delete"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                <h3 className="font-bold text-zinc-900 dark:text-white text-base">{p.title}</h3>
                <div className="text-xs text-zinc-500 mt-1.5 flex items-center gap-3">
                  <span className="font-semibold text-zinc-700 dark:text-zinc-300">{p.questionCount || 0} MCQs</span>
                  <span>•</span>
                  <span className="inline-flex items-center gap-1">
                    {p.hasPdf ? (
                      <>
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500" /> PDF Attached
                      </>
                    ) : (
                      'No PDF'
                    )}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 pt-3 border-t border-zinc-100 dark:border-zinc-800">
                {uploadingId === p._id && (
                  <div className="col-span-2 flex items-center justify-center gap-2 text-xs text-indigo-600 py-1">
                    <Loader2 className="w-4 h-4 animate-spin" /> Uploading...
                  </div>
                )}

                <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-zinc-100 dark:bg-zinc-800 hover:bg-zinc-200 dark:hover:bg-zinc-700 text-xs font-semibold text-zinc-800 dark:text-zinc-200">
                  <FileText className="w-3.5 h-3.5" /> PDF
                  <input
                    type="file"
                    accept="application/pdf"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handlePdfUpload(p._id, f);
                    }}
                  />
                </label>

                <label className="cursor-pointer inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/40 hover:bg-emerald-100 dark:hover:bg-emerald-900/50 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <FileSpreadsheet className="w-3.5 h-3.5" /> Upload XLS/CSV
                  <input
                    type="file"
                    accept=".xlsx,.xls,.csv"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (f) handleBulkUpload(p._id, f);
                    }}
                  />
                </label>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
