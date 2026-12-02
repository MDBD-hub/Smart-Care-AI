import React, { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Eye,
  FileText,
  Loader2,
  Lock,
  Plus,
  Search,
  Sparkles,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { MedicalReport, ReportCategory, UserAccount } from '../types/healthcare';
import { sanitizeInput, validateMedicalFile } from '../utils/healthcareLogic';

interface MedicalReportsProps {
  currentUser: UserAccount;
  reports: MedicalReport[];
  onUploadReport: (report: Omit<MedicalReport, 'id' | 'createdAt' | 'updatedAt'>) => Promise<void>;
  onDeleteReport: (reportId: string) => Promise<void>;
  onUpdateReportSummary: (reportId: string, summary: string) => Promise<void>;
}

const REPORT_CATEGORIES: ReportCategory[] = [
  'Blood Test',
  'Imaging & Radiology',
  'Cardiology',
  'Prescription Record',
  'Discharge Summary',
  'General Lab',
];

export const MedicalReports: React.FC<MedicalReportsProps> = ({
  currentUser,
  reports,
  onUploadReport,
  onDeleteReport,
  onUpdateReportSummary,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [showUploadForm, setShowUploadForm] = useState(false);

  // Upload form fields
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ReportCategory>('Blood Test');
  const [reportDate, setReportDate] = useState('2026-11-29');
  const [description, setDescription] = useState('');
  const [selectedFile, setSelectedFile] = useState<{
    name: string;
    type: 'application/pdf' | 'image/jpeg' | 'image/png';
    size: number;
    dataUrl: string;
  } | null>(null);

  const [viewingReport, setViewingReport] = useState<MedicalReport | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [explainingId, setExplainingId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; text: string } | null>(
    null
  );

  const filteredReports = reports.filter((rep) => {
    const matchesCat = selectedCategory === 'All' || rep.category === selectedCategory;
    const q = searchQuery.toLowerCase().trim();
    const matchesSearch =
      !q ||
      rep.title.toLowerCase().includes(q) ||
      rep.description.toLowerCase().includes(q) ||
      rep.fileName.toLowerCase().includes(q);
    return matchesCat && matchesSearch;
  });

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFeedback(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const validation = validateMedicalFile(file.name, file.type, file.size);
    if (!validation.valid) {
      setFeedback({ type: 'error', text: validation.error || 'Invalid file.' });
      e.target.value = '';
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      setSelectedFile({
        name: file.name,
        type: file.type as 'application/pdf' | 'image/jpeg' | 'image/png',
        size: file.size,
        dataUrl: dataUrl.length <= 800000 ? dataUrl : '',
      });
    };
    reader.readAsDataURL(file);
  };

  const handleUploadSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    if (!title.trim()) {
      setFeedback({ type: 'error', text: 'Report title is required.' });
      return;
    }

    const fileMeta = selectedFile || {
      name: `${title.toLowerCase().replace(/[^a-z0-9]+/g, '_')}.pdf`,
      type: 'application/pdf' as const,
      size: 185400,
      dataUrl: '',
    };

    const validation = validateMedicalFile(fileMeta.name, fileMeta.type, fileMeta.size);
    if (!validation.valid) {
      setFeedback({ type: 'error', text: validation.error || 'Invalid medical file.' });
      return;
    }

    try {
      await onUploadReport({
        patientId: currentUser.uid,
        title: sanitizeInput(title, 150),
        category,
        reportDate,
        description: sanitizeInput(
          description || 'Uploaded patient diagnostic document.',
          1000
        ),
        fileName: sanitizeInput(fileMeta.name, 200),
        fileType: fileMeta.type,
        fileSize: fileMeta.size,
        fileDataUrl: fileMeta.dataUrl,
        authorizedDoctorIds: '',
        aiSummary: '',
      });
      setFeedback({
        type: 'success',
        text: `Medical report "${title}" validated and stored privately.`,
      });
      setTitle('');
      setDescription('');
      setSelectedFile(null);
      setShowUploadForm(false);
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'Failed to upload medical report.',
      });
    }
  };

  const handleDownloadReport = (rep: MedicalReport) => {
    const content =
      rep.fileDataUrl ||
      `data:text/plain;charset=utf-8,${encodeURIComponent(
        `SMARTCARE AI MEDICAL REPORT RECORD\nTitle: ${rep.title}\nCategory: ${rep.category}\nDate: ${rep.reportDate}\nFile: ${rep.fileName}\n\nClinical Notes:\n${rep.description}\n\nAI Plain-Language Summary:\n${rep.aiSummary || 'Not generated yet.'}`
      )}`;
    const link = document.createElement('a');
    link.href = content;
    link.download = rep.fileName;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleGenerateInlineSummary = async (rep: MedicalReport) => {
    setExplainingId(rep.id);
    setFeedback(null);
    try {
      const res = await fetch('/api/ai/assistant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'report_explain',
          inputText: rep.description,
          reportTitle: rep.title,
          reportCategory: rep.category,
          fileDataUrl: rep.fileDataUrl,
          fileMimeType: rep.fileType,
          language: 'en',
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Could not explain report.');
      await onUpdateReportSummary(rep.id, data.explanation);
      setFeedback({
        type: 'success',
        text: `AI plain-language explanation generated for "${rep.title}".`,
      });
    } catch (err) {
      setFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : 'AI report summary failed.',
      });
    } finally {
      setExplainingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-[#1769AA] mb-1">
            <Lock className="w-3.5 h-3.5" />
            <span>Private Patient Medical Vault · PDF, JPG & PNG Validated</span>
          </div>
          <h1 className="text-xl sm:text-2xl font-bold text-slate-900">
            Medical Report Management
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            Upload, categorize, download, and request plain-language AI explanations of your
            diagnostic records.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowUploadForm(!showUploadForm)}
          className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#1769AA] hover:bg-[#12558a] text-white text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span>{showUploadForm ? 'Close Upload Form' : 'Upload Medical Report'}</span>
        </button>
      </div>

      {feedback && (
        <div
          className={`p-4 rounded-xl border text-xs font-medium flex items-center justify-between ${
            feedback.type === 'success'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : 'bg-red-50 border-red-200 text-red-900'
          }`}
        >
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{feedback.text}</span>
          </div>
          <button type="button" onClick={() => setFeedback(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Collapsible Upload Form */}
      {showUploadForm && (
        <form
          onSubmit={handleUploadSubmit}
          className="bg-white border border-slate-200 rounded-xl p-6 space-y-4"
        >
          <h2 className="text-base font-bold text-slate-900">
            Upload New Medical Report (PDF, JPG, PNG · Max 5 MB)
          </h2>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label
                htmlFor="report-title-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Report Title
              </label>
              <input
                id="report-title-input"
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="e.g., Complete Blood Count (CBC)"
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>

            <div>
              <label
                htmlFor="report-category-select"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Category
              </label>
              <select
                id="report-category-select"
                value={category}
                onChange={(e) => setCategory(e.target.value as ReportCategory)}
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
              >
                {REPORT_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="report-date-input"
                className="block text-xs font-semibold text-slate-700 mb-1"
              >
                Report Date
              </label>
              <input
                id="report-date-input"
                type="date"
                value={reportDate}
                onChange={(e) => setReportDate(e.target.value)}
                required
                className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg font-mono-tabular"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="report-file-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Attach PDF, JPG, or PNG Document
            </label>
            <div className="flex items-center gap-3">
              <label className="inline-flex items-center gap-2 px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-semibold rounded-lg cursor-pointer transition-colors">
                <Upload className="w-4 h-4 text-[#1769AA]" />
                <span>Choose File (PDF/JPG/PNG)</span>
                <input
                  id="report-file-input"
                  type="file"
                  accept=".pdf,image/jpeg,image/png"
                  onChange={handleFileChange}
                  className="hidden"
                />
              </label>
              <span className="text-xs text-slate-600 font-mono-tabular">
                {selectedFile
                  ? `${selectedFile.name} (${Math.round(selectedFile.size / 1024)} KB)`
                  : 'Optional file attachment (or enter report findings below)'}
              </span>
            </div>
          </div>

          <div>
            <label
              htmlFor="report-desc-input"
              className="block text-xs font-semibold text-slate-700 mb-1"
            >
              Report Findings / Lab Notes (Used for Plain-Language AI Summary)
            </label>
            <textarea
              id="report-desc-input"
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Enter key lab metrics, imaging impressions, or physician remarks..."
              className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowUploadForm(false)}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-5 py-2 text-xs font-semibold text-white bg-[#1769AA] hover:bg-[#12558a] rounded-lg"
            >
              Save Medical Report
            </button>
          </div>
        </form>
      )}

      {/* Search & Category Filter Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
          {['All', ...REPORT_CATEGORIES].map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                selectedCategory === cat
                  ? 'bg-[#1769AA] text-white'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        <div className="relative w-full md:w-64">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search reports..."
            aria-label="Search medical reports"
            className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-lg"
          />
        </div>
      </div>

      {/* Reports List */}
      {filteredReports.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <FileText className="w-8 h-8 text-slate-400 mx-auto mb-2" />
          <p className="text-sm font-semibold text-slate-800">No medical reports found</p>
          <p className="text-xs text-slate-500 mt-1">
            Upload a PDF, JPG, or PNG report to organize your records and generate AI summaries.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredReports.map((rep) => (
            <div
              key={rep.id}
              className="bg-white border border-slate-200 rounded-xl p-6 flex flex-col justify-between gap-4"
            >
              <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                    <span className="font-semibold text-[#1769AA]">{rep.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">Date: {rep.reportDate}</span>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono-tabular">
                      File: {rep.fileName} ({Math.round(rep.fileSize / 1024)} KB)
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mt-1">{rep.title}</h3>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{rep.description}</p>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setViewingReport(rep)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg whitespace-nowrap"
                  >
                    <Eye className="w-3.5 h-3.5" />
                    <span>View</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGenerateInlineSummary(rep)}
                    disabled={explainingId === rep.id}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#16A6A1] hover:bg-[#128a86] rounded-lg whitespace-nowrap disabled:opacity-50"
                  >
                    {explainingId === rep.id ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-3.5 h-3.5" />
                    )}
                    <span>Explain with AI</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleDownloadReport(rep)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1769AA] bg-sky-50 hover:bg-sky-100 rounded-lg whitespace-nowrap"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>Download</span>
                  </button>
                  {confirmDeleteId === rep.id ? (
                    <button
                      type="button"
                      onClick={async () => {
                        await onDeleteReport(rep.id);
                        setConfirmDeleteId(null);
                      }}
                      className="px-3 py-1.5 text-xs font-semibold text-white bg-red-600 rounded-lg whitespace-nowrap"
                    >
                      Confirm Delete
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(rep.id)}
                      aria-label={`Delete ${rep.title}`}
                      className="p-1.5 text-slate-500 hover:text-red-600 rounded-lg hover:bg-red-50"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>

              {rep.aiSummary && (
                <div className="p-4 bg-[#F8FBFE] border border-slate-200 rounded-lg text-xs text-slate-800 whitespace-pre-line leading-relaxed">
                  <p className="font-bold text-[#1769AA] mb-1">
                    AI Plain-Language Explanation (Educational Only):
                  </p>
                  {rep.aiSummary}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* View Report Preview Dialog */}
      {viewingReport && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="view-report-title"
          className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4"
        >
          <div className="bg-white border border-slate-200 rounded-xl max-w-xl w-full p-6 shadow-lg max-h-[85vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-200">
              <div>
                <h3 id="view-report-title" className="text-base font-bold text-slate-900">
                  {viewingReport.title}
                </h3>
                <p className="text-xs text-slate-500 font-mono-tabular">
                  {viewingReport.category} · {viewingReport.reportDate} · {viewingReport.fileName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setViewingReport(null)}
                aria-label="Close report preview"
                className="p-1 text-slate-500 hover:text-slate-800"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-4 text-xs">
              <div>
                <p className="font-semibold text-slate-700 mb-1">Clinical Notes & Values:</p>
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-lg text-slate-800 leading-relaxed">
                  {viewingReport.description}
                </div>
              </div>

              {viewingReport.fileDataUrl && viewingReport.fileType.startsWith('image/') && (
                <div>
                  <p className="font-semibold text-slate-700 mb-1">Attached Medical Image:</p>
                  <img
                    src={viewingReport.fileDataUrl}
                    alt={viewingReport.title}
                    className="max-h-64 rounded-lg border border-slate-200 object-contain"
                  />
                </div>
              )}

              {viewingReport.aiSummary && (
                <div>
                  <p className="font-semibold text-[#1769AA] mb-1">
                    AI Plain-Language Explanation:
                  </p>
                  <div className="p-3.5 bg-[#F8FBFE] border border-slate-200 rounded-lg text-slate-800 whitespace-pre-line leading-relaxed">
                    {viewingReport.aiSummary}
                  </div>
                </div>
              )}
            </div>

            <div className="mt-5 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => handleDownloadReport(viewingReport)}
                className="px-4 py-2 text-xs font-semibold text-white bg-[#1769AA] rounded-lg"
              >
                Download Document
              </button>
              <button
                type="button"
                onClick={() => setViewingReport(null)}
                className="px-4 py-2 text-xs font-medium text-slate-700 bg-slate-100 rounded-lg"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
