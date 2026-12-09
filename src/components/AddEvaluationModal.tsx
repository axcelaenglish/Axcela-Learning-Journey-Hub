import React, { useState } from 'react';
import { ClipboardCheck, ExternalLink, X } from 'lucide-react';
import { CheckpointKey, HonorificOption, SkillScores, StudentRecord } from '../types/lj';
import { TEACHER_FEEDBACK_FORM_URL } from '../data/mockData';
import { inferHonorific } from '../utils/formatters';

interface AddEvaluationModalProps {
  students: StudentRecord[];
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (payload: {
    studentId: string;
    checkpoint: CheckpointKey;
    honorific: HonorificOption;
    teacher: string;
    teacherEmail: string;
    coachEmail: string;
    scores: SkillScores;
    strengths: string;
    improvements: string;
    recording: string;
  }) => Promise<void>;
}

const SCORE_OPTIONS = [1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0, 4.5, 5.0];

export const AddEvaluationModal: React.FC<AddEvaluationModalProps> = ({
  students,
  isSubmitting,
  onClose,
  onSubmit,
}) => {
  const firstStudent = students[0];
  const [studentId, setStudentId] = useState<string>(firstStudent?.studentId || '');
  const [checkpoint, setCheckpoint] = useState<CheckpointKey>('CP2');
  const [honorific, setHonorific] = useState<HonorificOption>(
    firstStudent ? inferHonorific(firstStudent.fullName, firstStudent.gender) : 'Chị'
  );
  const [teacher, setTeacher] = useState<string>('Axcela Teacher');
  const [teacherEmail, setTeacherEmail] = useState<string>(firstStudent?.teacherEmail || '');
  const [coachEmail, setCoachEmail] = useState<string>(firstStudent?.coachEmail || '');
  const [scores, setScores] = useState<SkillScores>({
    fluency: 3.5,
    coherence: 3.5,
    vocabulary: 3.0,
    grammar: 3.0,
    pronunciation: 3.5,
  });
  const [strengths, setStrengths] = useState<string>('');
  const [improvements, setImprovements] = useState<string>('');
  const [recording, setRecording] = useState<string>('');

  const handleSelectStudent = (sid: string) => {
    setStudentId(sid);
    const found = students.find((s) => s.studentId === sid);
    if (found) {
      setHonorific(inferHonorific(found.fullName, found.gender));
      if (found.teacherEmail) setTeacherEmail(found.teacherEmail);
      if (found.coachEmail) setCoachEmail(found.coachEmail);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!studentId || !strengths.trim() || !improvements.trim()) return;
    await onSubmit({
      studentId,
      checkpoint,
      honorific,
      teacher: teacher.trim() || 'Teacher',
      teacherEmail: teacherEmail.trim(),
      coachEmail: coachEmail.trim(),
      scores,
      strengths: strengths.trim(),
      improvements: improvements.trim(),
      recording: recording.trim(),
    });
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="add-eval-title"
    >
      <div className="w-full max-w-xl rounded-xl border border-slate-200 bg-white shadow-xl overflow-hidden flex flex-col max-h-[90vh]">
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 bg-slate-50">
          <div className="flex items-center gap-2">
            <ClipboardCheck className="w-4 h-4 text-sky-600" />
            <h2 id="add-eval-title" className="font-display text-sm font-bold text-slate-900">
              Log Teacher Evaluation Form
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <a
              href={TEACHER_FEEDBACK_FORM_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white hover:bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-sky-700"
            >
              <span>Open Live Google Form</span>
              <ExternalLink className="w-3 h-3" />
            </a>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1 text-slate-500 hover:bg-slate-200 hover:text-slate-800 cursor-pointer"
              aria-label="Close form"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto p-5 space-y-4 text-xs">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div className="sm:col-span-2">
              <label className="block font-semibold text-slate-700 mb-1">Student</label>
              <select
                value={studentId}
                onChange={(e) => handleSelectStudent(e.target.value)}
                required
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                {students.map((s) => (
                  <option key={s.studentId} value={s.studentId}>
                    {s.studentId} · {s.fullName} ({s.level})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Xưng hô HV</label>
              <select
                value={honorific}
                onChange={(e) => setHonorific(e.target.value as HonorificOption)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                <option value="Anh">Anh (Nam)</option>
                <option value="Chị">Chị (Nữ)</option>
                <option value="Bạn">Bạn</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Checkpoint</label>
              <select
                value={checkpoint}
                onChange={(e) => setCheckpoint(e.target.value as CheckpointKey)}
                className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
              >
                <option value="CP1">CP1</option>
                <option value="CP2">CP2</option>
                <option value="CP3">CP3</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">Teacher Name</label>
              <input
                type="text"
                value={teacher}
                onChange={(e) => setTeacher(e.target.value)}
                required
                placeholder="e.g. Mr. Rowan"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">CC Teacher Email</label>
              <input
                type="email"
                value={teacherEmail}
                onChange={(e) => setTeacherEmail(e.target.value)}
                placeholder="teacher@axcelavietnam.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block font-semibold text-slate-700 mb-1">CC Coach Email</label>
              <input
                type="email"
                value={coachEmail}
                onChange={(e) => setCoachEmail(e.target.value)}
                placeholder="coach@axcelavietnam.com"
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <div className="font-semibold text-slate-700 mb-1.5">5-Skill Scores (0 – 5 scale)</div>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {(
                ['fluency', 'coherence', 'vocabulary', 'grammar', 'pronunciation'] as const
              ).map((skill) => (
                <div key={skill} className="rounded-lg border border-slate-200 bg-slate-50 p-2">
                  <label className="block text-[11px] font-medium capitalize text-slate-600 mb-1">
                    {skill}
                  </label>
                  <select
                    value={scores[skill]}
                    onChange={(e) =>
                      setScores((prev) => ({ ...prev, [skill]: Number(e.target.value) }))
                    }
                    className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs font-mono-num text-slate-900 focus:border-sky-500 focus:outline-none"
                  >
                    {SCORE_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt.toFixed(1)}
                      </option>
                    ))}
                  </select>
                </div>
              ))}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">Strengths *</label>
            <textarea
              rows={3}
              required
              value={strengths}
              onChange={(e) => setStrengths(e.target.value)}
              placeholder="Summarize notable progress and speaking strengths..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div>
            <label className="block font-semibold text-slate-700 mb-1">
              Areas for Improvement *
            </label>
            <textarea
              rows={3}
              required
              value={improvements}
              onChange={(e) => setImprovements(e.target.value)}
              placeholder="Next study priorities, grammar focus, or App practice goal..."
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:border-sky-500 focus:outline-none"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 rounded-lg bg-sky-600 hover:bg-sky-700 disabled:bg-slate-400 text-xs font-semibold text-white transition-colors cursor-pointer"
            >
              {isSubmitting ? 'Submitting...' : 'Submit Evaluation & Sync'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
