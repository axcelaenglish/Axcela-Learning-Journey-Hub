import { StudentRecord, CheckpointRecord, CheckpointKey } from '../types/lj';
import {
  cleanStudentFullName,
  getCheckpointAverage,
  parseNextObjectiveFeedback,
  translateFeedbackSentenceToVi,
} from './formatters';
import {
  getEntryFeedbackForStudent,
  decomposeFeedbackInto5Criteria,
  getOrCreateMidtermSkills,
} from '../services/entryFeedbackService';

export function generateInteractiveHtmlReport(
  student: StudentRecord,
  currentCheckpoint: CheckpointKey,
  onlineReportUrl: string
): string {
  const isCam = String(student.program || '').toLowerCase().includes('cam');
  const studentCheckpoints = student.checkpoints || {};
  const cpOrder: CheckpointKey[] = ['CP1', 'CP2', 'CP3'];
  const cleanFullName = cleanStudentFullName(student.fullName);
  const isA1A2 = /A1|A2|Beginner|Elementary/i.test(student.level || '');

  // Radar axis config
  const axes = [
    { key: 'fluency', label: 'Fluency' },
    { key: 'coherence', label: 'Coherence' },
    { key: 'vocabulary', label: 'Vocabulary' },
    { key: 'grammar', label: 'Grammar' },
    { key: 'pronunciation', label: 'Pronunciation' },
  ] as const;

  const cx = 150;
  const cy = 150;
  const radius = 95;

  const getPointsStr = (scores: { fluency: number; coherence: number; vocabulary: number; grammar: number; pronunciation: number }) => {
    return axes
      .map((ax, idx) => {
        const angle = -Math.PI / 2 + (idx * 2 * Math.PI) / 5;
        const score = scores[ax.key] || 3;
        const r = (score / 5) * radius;
        const x = cx + r * Math.cos(angle);
        const y = cy + r * Math.sin(angle);
        return `${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(' ');
  };

  const savedEntry = getEntryFeedbackForStudent(student.email, student.fullName);
  const entryFeedbackText =
    savedEntry?.rawSpeakingFeedback ||
    'Học viên tham gia phỏng vấn đầu vào (Entry Speaking Assessment). Nắm được câu chào hỏi cơ bản, phản xạ cần thêm thời gian để mở rộng câu hoàn chỉnh.';

  const entryCriterion =
    savedEntry?.criterionFeedback ||
    decomposeFeedbackInto5Criteria(entryFeedbackText, 'Cần rèn luyện âm cuối và câu đơn.', 'entry', savedEntry);

  const cp1Record = studentCheckpoints.CP1;
  const cp2Record = studentCheckpoints.CP2;
  const cp3Record = studentCheckpoints.CP3;

  const cp1Criterion = cp1Record
    ? cp1Record.criterionFeedback || decomposeFeedbackInto5Criteria(cp1Record.strengths || '', cp1Record.improvements || '', 'cp1', cp1Record)
    : null;
  const cp2Criterion = cp2Record
    ? cp2Record.criterionFeedback || decomposeFeedbackInto5Criteria(cp2Record.strengths || '', cp2Record.improvements || '', 'cp2', cp2Record)
    : null;
  const cp3Criterion = cp3Record
    ? cp3Record.criterionFeedback || decomposeFeedbackInto5Criteria(cp3Record.strengths || '', cp3Record.improvements || '', 'cp3', cp3Record)
    : null;

  // Convert all student CPs to JSON for offline client-side switching
  const cpClientData: Record<string, any> = {};
  cpOrder.forEach((k) => {
    const cp = studentCheckpoints[k];
    if (cp) {
      let comparison: any = null;
      let midterm: any = null;

      if (k === 'CP1') {
        comparison = {
          title: 'So sánh Đánh giá Đầu vào & Chặng 1',
          prevLabel: 'Entry (Đầu vào)',
          currLabel: 'Chặng 1 (CP1)',
          criteria: [
            { name: 'Ngữ pháp và Từ vựng', prev: entryCriterion.grammarAndVocab, curr: cp1Criterion?.grammarAndVocab || '' },
            { name: 'Phát âm', prev: entryCriterion.pronunciation, curr: cp1Criterion?.pronunciation || '' },
            { name: 'Giao tiếp tương tác', prev: entryCriterion.interactiveComm, curr: cp1Criterion?.interactiveComm || '' },
            { name: 'Giao tiếp tổng thể', prev: entryCriterion.globalAchievement, curr: cp1Criterion?.globalAchievement || '' },
            { name: 'Khả năng tổ chức diễn đạt', prev: entryCriterion.discourseManagement, curr: cp1Criterion?.discourseManagement || '' },
          ],
        };
      } else if (k === 'CP2') {
        midterm = getOrCreateMidtermSkills(cp);
        comparison = {
          title: 'So sánh Chặng 1 & Chặng 2 (Mid-term Check)',
          prevLabel: 'Chặng 1 (CP1)',
          currLabel: 'Chặng 2 (CP2)',
          criteria: [
            { name: 'Ngữ pháp và Từ vựng', prev: cp1Criterion?.grammarAndVocab || entryCriterion.grammarAndVocab, curr: cp2Criterion?.grammarAndVocab || '' },
            { name: 'Phát âm', prev: cp1Criterion?.pronunciation || entryCriterion.pronunciation, curr: cp2Criterion?.pronunciation || '' },
            { name: 'Giao tiếp tương tác', prev: cp1Criterion?.interactiveComm || entryCriterion.interactiveComm, curr: cp2Criterion?.interactiveComm || '' },
            { name: 'Giao tiếp tổng thể', prev: cp1Criterion?.globalAchievement || entryCriterion.globalAchievement, curr: cp2Criterion?.globalAchievement || '' },
            { name: 'Khả năng tổ chức diễn đạt', prev: cp1Criterion?.discourseManagement || entryCriterion.discourseManagement, curr: cp2Criterion?.discourseManagement || '' },
          ],
        };
      } else {
        comparison = {
          title: 'So sánh Chặng 2 & Chặng 3 (Cuối khóa)',
          prevLabel: 'Chặng 2 (CP2)',
          currLabel: 'Chặng 3 (CP3)',
          criteria: [
            { name: 'Ngữ pháp và Từ vựng', prev: cp2Criterion?.grammarAndVocab || '', curr: cp3Criterion?.grammarAndVocab || '' },
            { name: 'Phát âm', prev: cp2Criterion?.pronunciation || '', curr: cp3Criterion?.pronunciation || '' },
            { name: 'Giao tiếp tương tác', prev: cp2Criterion?.interactiveComm || '', curr: cp3Criterion?.interactiveComm || '' },
            { name: 'Giao tiếp tổng thể', prev: cp2Criterion?.globalAchievement || '', curr: cp3Criterion?.globalAchievement || '' },
            { name: 'Khả năng tổ chức diễn đạt', prev: cp2Criterion?.discourseManagement || '', curr: cp3Criterion?.discourseManagement || '' },
          ],
        };
      }

      const parsedFb = parseNextObjectiveFeedback(cp.improvements);
      const parsedImprovementsVi = {
        improvements: parsedFb.improvements.map((it) => ({
          en: it,
          vi: translateFeedbackSentenceToVi(it) || it,
        })),
        recommendedFocus: parsedFb.recommendedFocus.map((it) => ({
          en: it,
          vi: translateFeedbackSentenceToVi(it) || it,
        })),
      };

      cpClientData[k] = {
        cp: k,
        label: k === 'CP1' ? 'Chặng 1 (CP1)' : k === 'CP2' ? 'Chặng 2 (Mid-term)' : 'Chặng 3 (Cuối khóa)',
        labelEn: k === 'CP1' ? 'Checkpoint 1 (CP1)' : k === 'CP2' ? 'Checkpoint 2 (Mid-term)' : 'Checkpoint 3 (Final)',
        scores: {
          fluency: cp.fluency,
          coherence: cp.coherence,
          vocabulary: cp.vocabulary,
          grammar: cp.grammar,
          pronunciation: cp.pronunciation,
        },
        avg: getCheckpointAverage(cp).toFixed(1),
        strengths: cp.strengths,
        strengthsVi: translateFeedbackSentenceToVi(cp.strengths) || cp.strengths,
        improvements: cp.improvements,
        parsedImprovements: parsedFb,
        parsedImprovementsVi,
        teacher: cp.teacher,
        timestamp: cp.timestamp,
        recording: cp.recording || '',
        polygon: getPointsStr(cp),
        comparison,
        midterm,
      };
    }
  });

  const baselinePolygon = studentCheckpoints.CP1 ? getPointsStr(studentCheckpoints.CP1) : '';

  const fPct = student.fTotal > 0 ? Math.round((student.fAttended / student.fTotal) * 100) : 0;
  const cPct = student.cTotal > 0 ? Math.round((student.cAttended / student.cTotal) * 100) : 0;
  const appPct = student.appTarget > 0 ? Math.round((student.appCompleted / student.appTarget) * 100) : 0;
  const remainApp = Math.max(0, student.appTarget - student.appCompleted);

  return `<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Axcela Learning Journey - ${cleanFullName} (${student.studentId})</title>
  <link rel="icon" type="image/png" href="data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAACXBIWXMAAA7EAAAOxAGVKw4bAAACi0lEQVRYhe3UT4hVdRQH8M+8nkPKYC1Mf4thBDMZYq7IoBsXEf4JxtcFy4i2LiJEJER8m2gh4uapbSpdhAsRmVCqxeWl48aEyE0L9UpGDTGIyGUoHVzEQx7PFvfnMD2fUy3ayPvC5f5+537POd/f+Z1z6aOPPvp4lhGSdDgk6fBinMr/mHwHruBWSNKn8gZ6OFbxOtq4hwdFns38x+RV/IpD2Fvk2aancatdjisxhZ+xHFuwPSTp72gXedb6lxrewA3swUeLEatd+1OYLPKsEZJ0FJP4HidxGefUazAYLlTW4CDOFHn2XUjSt/EWjmAXxnEO10KSfoFbuFjk2U8LE873QEjS9RjGsWh6B2ejyJ34Rb02iqvPtYzgG/yJD0OSjuMwHmAH3sSXUeAkrmN15PwNC5twG84XedaJ+wlcwnt48dESo2jizEuXK8P4DadxFHtj8o3K0g8qS78OQ0WefYYhfBWSdCwk6c5eAipohySthiStY3O0H8au1qpHny+577hG8wRew+0iz37EXDzxAdSwL4po433cCEk6gndxDR9j+nHS+SmI8zqFFbiI55VNuK+Y6Nxbendg9wvXB8bRiQHWoYW7mFE2HnyKD6L/t9E+FzlbcKTIs0+eEBBFQKXIs05cV4uJzphynl8JFyqzqBZ51p7/nmft6FtVToqQpJUYpx3XYszKgit+UkBP1GtX44l3Y1SjeTPaX8UdPNRothbwl2FIozmrXluhvNplGs2ZXuEXF1CvrUWOBGuV5d+Ah3hZec9/xPec8vpuYk203Y7crZjSaF7qTtH9H+jGGPZrNKfVazMIykZaia9j8E58Hjf0CH5Qjuhg5E5j9h9y9UBZzj766KOPZxt/AZ2MzocXnJFrAAAAAElFTkSuQmCC" />
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; }
    body { background: #F8FAFC; color: #0F172A; min-height: 100vh; padding: 24px 16px; }
    .container { max-width: 980px; margin: 0 auto; background: #FFFFFF; border: 1px solid #CBD5E1; border-radius: 20px; overflow: hidden; box-shadow: 0 10px 30px -5px rgba(0,0,0,0.08); }
    
    /* Header zone: Dark navy brand header (#182D4D) */
    .header { padding: 30px 36px; background: #182D4D; border-bottom: 1px solid #0F172A; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 20px; color: #FFFFFF; }
    .badge { display: inline-block; padding: 5px 12px; border-radius: 9999px; font-size: 11px; font-weight: 800; background: #00764B; color: #FFFFFF; text-transform: uppercase; letter-spacing: 0.06em; margin-bottom: 6px; }
    .title { font-size: 28px; font-weight: 800; color: #FFFFFF; letter-spacing: -0.02em; }
    .subtitle { font-size: 13px; color: #CBD5E1; margin-top: 6px; font-weight: 500; }
    
    /* Language Toggle Switcher */
    .lang-toggle-wrap { display: inline-flex; background: rgba(255,255,255,0.12); border: 1.5px solid rgba(255,255,255,0.25); padding: 3px; border-radius: 10px; gap: 3px; }
    .lang-btn { background: transparent; border: none; color: #E2E8F0; padding: 6px 12px; border-radius: 7px; font-size: 11.5px; font-weight: 700; cursor: pointer; transition: all 0.15s ease; }
    .lang-btn:hover:not(.active) { background: rgba(255,255,255,0.18); color: #FFFFFF; }
    .lang-btn.active { background: #00764B; color: #FFFFFF; font-weight: 800; box-shadow: 0 1px 4px rgba(0,0,0,0.25); }

    /* Gauge in Header */
    .gauge-card { background: rgba(255,255,255,0.08); border: 1px solid rgba(255,255,255,0.15); border-radius: 14px; padding: 12px 18px; text-align: center; min-width: 110px; }
    .gauge-val { font-size: 24px; font-weight: 900; color: #10B981; }
    .gauge-lbl { font-size: 11px; font-weight: 700; color: #E2E8F0; text-transform: uppercase; letter-spacing: 0.05em; margin-top: 2px; }

    /* Checkpoint selector bar */
    .cp-selector-bar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; padding: 14px 36px; background: #F1F5F9; border-bottom: 1px solid #CBD5E1; }
    .cp-label { font-size: 13px; color: #334155; font-weight: 700; }
    .cp-pills { display: inline-flex; background: #FFFFFF; padding: 4px; border-radius: 10px; border: 1.5px solid #CBD5E1; gap: 4px; }
    .cp-btn { background: transparent; border: none; color: #334155; padding: 8px 18px; border-radius: 7px; font-size: 12px; font-weight: 700; cursor: pointer; transition: all 0.15s; }
    .cp-btn:hover:not(:disabled):not(.active) { background: #F1F5F9; color: #0F172A; }
    .cp-btn.active { background: #00764B; color: #FFFFFF; font-weight: 800; box-shadow: 0 2px 6px rgba(0,118,75,0.35); }
    .cp-btn:disabled { color: #94A3B8; background: #F8FAFC; border: 1px dashed #CBD5E1; cursor: not-allowed; opacity: 0.7; }

    /* Navigation Tabs */
    .nav-tabs { display: flex; flex-wrap: wrap; gap: 8px; padding: 14px 36px; background: #FFFFFF; border-bottom: 1px solid #E2E8F0; }
    .tab-btn { background: #F8FAFC; border: 1.5px solid #E2E8F0; color: #334155; padding: 9px 18px; border-radius: 9px; font-size: 13px; font-weight: 700; cursor: pointer; transition: all 0.15s; }
    .tab-btn:hover:not(.active) { background: #F1F5F9; border-color: #CBD5E1; color: #0F172A; }
    .tab-btn.active { background: #182D4D; color: #FFFFFF; border-color: #182D4D; font-weight: 800; box-shadow: 0 2px 6px rgba(24,45,77,0.25); }

    /* Content Tabs */
    .content-tab { display: none; padding: 32px 36px; }
    .content-tab.active { display: block; }
    
    /* Progress Cards */
    .grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 18px; margin-bottom: 24px; }
    .card { background: #FFFFFF; border: 1.5px solid #E2E8F0; border-radius: 14px; padding: 22px; box-shadow: 0 1px 3px rgba(0,0,0,0.04); }
    .card-title { font-size: 13px; font-weight: 800; color: #475569; text-transform: uppercase; letter-spacing: 0.05em; margin-bottom: 8px; }
    .card-val { font-size: 26px; font-weight: 800; color: #0F172A; }
    .card-subtext { font-size: 12px; color: #475569; font-weight: 600; margin-top: 8px; }
    .progress-bar-bg { height: 9px; background: #E2E8F0; border-radius: 9999px; overflow: hidden; margin-top: 10px; }
    .progress-bar-fill { height: 100%; border-radius: 9999px; }

    /* Comparison Table (2 Stages across 5 Criteria) */
    .section-title { font-size: 18px; font-weight: 800; color: #182D4D; margin-bottom: 14px; display: flex; align-items: center; gap: 8px; }
    .comp-table { width: 100%; border-collapse: separate; border-spacing: 0; border: 1.5px solid #E2E8F0; border-radius: 14px; overflow: hidden; margin-bottom: 26px; }
    .comp-table th, .comp-table td { padding: 14px 18px; font-size: 13px; text-align: left; vertical-align: top; }
    .comp-table th { background: #00764B; color: #FFFFFF; font-weight: 800; border-bottom: 1.5px solid #005a39; }
    .comp-table th.crit-col { width: 22%; background: #182D4D; }
    .comp-table tr:nth-child(even) td { background: #F8FAFC; }
    .comp-table tr:nth-child(odd) td { background: #FFFFFF; }
    .comp-table td { border-bottom: 1px solid #E2E8F0; border-right: 1px solid #E2E8F0; line-height: 1.6; color: #1E293B; }
    .comp-table td:last-child { border-right: none; }
    .comp-table tr:last-child td { border-bottom: none; }
    .comp-crit-name { font-weight: 800; color: #0F172A; }

    /* Midterm 4-Skill Cards (Reading, Listening, Writing, Speaking) */
    .midterm-banner { background: #ECFDF5; border: 1.5px solid #A7F3D0; border-radius: 14px; padding: 22px; margin-bottom: 26px; }
    .midterm-title { font-size: 16px; font-weight: 800; color: #065F46; margin-bottom: 14px; }
    .skills-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 14px; }
    .skill-card { background: #FFFFFF; border: 1.5px solid #CBD5E1; border-radius: 12px; padding: 16px; text-align: center; }
    .skill-name { font-size: 12px; font-weight: 800; color: #00764B; text-transform: uppercase; margin-bottom: 6px; }
    .skill-score { font-size: 22px; font-weight: 900; color: #0F172A; }
    .skill-scale { font-size: 11px; color: #64748B; font-weight: 600; margin-top: 4px; }

    /* Feedback Boxes */
    .feedback-box { background: #F0FDF4; border: 1.5px solid #86EFAC; border-left: 5px solid #00764B; border-radius: 12px; padding: 22px; margin-bottom: 18px; }
    .feedback-box.improve { background: #FFFBEB; border: 1.5px solid #FCD34D; border-left-color: #B45309; }
    .feedback-box.nextstep { background: #EFF6FF; border: 1.5px solid #93C5FD; border-left-color: #1D4ED8; }
    .feedback-title { font-size: 14px; font-weight: 800; margin-bottom: 10px; text-transform: uppercase; letter-spacing: 0.04em; }
    .feedback-text { font-size: 13.5px; line-height: 1.7; color: #0F172A; font-weight: 500; }

    /* Score Table */
    .score-table { width: 100%; border-collapse: collapse; margin-top: 14px; }
    .score-table th, .score-table td { padding: 11px 14px; text-align: left; font-size: 13px; }
    .score-table th { background: #F1F5F9; color: #0F172A; font-weight: 700; border-bottom: 2px solid #CBD5E1; }
    .score-table td { color: #1E293B; font-weight: 600; border-bottom: 1px solid #E2E8F0; }
    
    /* Simulator */
    .simulator { background: #F0F9FF; border: 1.5px solid #BAE6FD; border-radius: 14px; padding: 24px; margin-top: 24px; }
    .simulator-title { font-size: 15px; font-weight: 800; color: #0369A1; }
    .simulator-desc { font-size: 13px; color: #334155; margin-top: 4px; font-weight: 500; }
    .slider-row { display: flex; align-items: center; justify-content: space-between; gap: 16px; margin: 16px 0; }
    .slider { flex: 1; accent-color: #0284C7; cursor: pointer; height: 6px; }
    .sim-card { background: #FFFFFF; border: 1.5px solid #BAE6FD; padding: 14px 18px; border-radius: 12px; font-size: 13px; color: #0F172A; box-shadow: 0 1px 4px rgba(0,0,0,0.04); display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; }
    
    .footer { padding: 22px 36px; background: #F1F5F9; border-top: 1px solid #CBD5E1; display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; font-size: 13px; color: #334155; font-weight: 500; }
    .btn-link { background: #00764B; color: #FFFFFF; text-decoration: none; padding: 9px 18px; border-radius: 8px; font-weight: 800; font-size: 12px; display: inline-block; transition: background 0.15s; }
    .btn-link:hover { background: #005a39; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <div>
        <span class="badge" id="headerBadge">Axcela Learning Journey · Hành trình học tập</span>
        <h1 class="title">${cleanFullName}</h1>
        <p class="subtitle" id="headerSubtitle">Mã HV: <strong>${student.studentId}</strong> · Email: <strong>${student.email || 'Chưa cập nhật'}</strong> · Khóa: <strong>${student.program || 'Axcela Business English'}</strong> · Cấp độ: <strong>${student.level}</strong></p>
      </div>
      <div style="display: flex; flex-direction: column; align-items: flex-end; gap: 10px;">
        <div style="display: flex; align-items: center; gap: 12px;">
          <!-- Language Toggle Switcher -->
          <div class="lang-toggle-wrap" role="group" aria-label="Language Switcher">
            <button id="lang-btn-vi" type="button" class="lang-btn ${isA1A2 ? 'active' : ''}" onclick="setLanguage('vi')">🇻🇳 Tiếng Việt</button>
            <button id="lang-btn-en" type="button" class="lang-btn ${!isA1A2 ? 'active' : ''}" onclick="setLanguage('en')">🇬🇧 English</button>
          </div>
          <div class="gauge-card">
            <div class="gauge-val" id="headerProgressPct">${currentCheckpoint === 'CP1' ? '25%' : currentCheckpoint === 'CP2' ? '50%' : '100%'}</div>
            <div class="gauge-lbl" id="headerProgressLbl">Hoàn thành</div>
          </div>
        </div>
        <a href="${onlineReportUrl}" target="_blank" class="btn-link" id="btnOnlineHub">Mở Hub trực tuyến ↗</a>
      </div>
    </div>

    <!-- Checkpoint Switcher -->
    <div class="cp-selector-bar">
      <div class="cp-label" id="cpSelectorLabel">
        Chọn chặng đánh giá để xem báo cáo đối chiếu:
      </div>
      <div class="cp-pills">
        <button id="cp-btn-CP1" class="cp-btn ${currentCheckpoint === 'CP1' ? 'active' : ''}" onclick="selectCheckpoint('CP1')" ${studentCheckpoints.CP1 ? '' : 'disabled'}>
          Chặng 1 (CP1)
        </button>
        <button id="cp-btn-CP2" class="cp-btn ${currentCheckpoint === 'CP2' ? 'active' : ''}" onclick="selectCheckpoint('CP2')" ${studentCheckpoints.CP2 ? '' : 'disabled'}>
          Chặng 2 (Mid-term)
        </button>
        <button id="cp-btn-CP3" class="cp-btn ${currentCheckpoint === 'CP3' ? 'active' : ''}" onclick="selectCheckpoint('CP3')" ${studentCheckpoints.CP3 ? '' : 'disabled'}>
          Chặng 3 (Cuối khóa)
        </button>
      </div>
    </div>

    <div class="nav-tabs">
      <button id="tab-btn-comparison" class="tab-btn active" onclick="switchTab('comparison')">1. Bảng đối chiếu &amp; Điểm 4 Kỹ năng</button>
      <button id="tab-btn-progress" class="tab-btn" onclick="switchTab('progress')">2. Tiến độ &amp; Mô phỏng</button>
      <button id="tab-btn-radar" class="tab-btn" onclick="switchTab('radar')">3. Biểu đồ Radar 5 Tiêu chí</button>
      <button id="tab-btn-feedback" class="tab-btn" onclick="switchTab('feedback')">4. Nhận xét &amp; Lộ trình tiếp theo</button>
    </div>

    <!-- Tab 1: 2-Stage Comparison Table + 4-Skill Midterm Cards -->
    <div id="tab-comparison" class="content-tab active">
      <div id="midtermSection" style="display: none;">
        <div class="midterm-banner">
          <div class="midterm-title" id="midtermBannerTitle">⭐ Đánh giá Giữa khóa (Mid-term Check theo chuẩn Cambridge)</div>
          <div class="skills-grid">
            <div class="skill-card">
              <div class="skill-name" id="skillNameRead">Đọc (Reading)</div>
              <div class="skill-score" id="mt-read">-</div>
              <div class="skill-scale" id="skillScaleRead">Thang điểm 30</div>
            </div>
            <div class="skill-card">
              <div class="skill-name" id="skillNameList">Nghe (Listening)</div>
              <div class="skill-score" id="mt-list">-</div>
              <div class="skill-scale" id="skillScaleList">Thang điểm 25</div>
            </div>
            <div class="skill-card">
              <div class="skill-name" id="skillNameWrit">Viết (Writing)</div>
              <div class="skill-score" id="mt-writ">-</div>
              <div class="skill-scale" id="skillScaleWrit">Thang điểm 30</div>
            </div>
            <div class="skill-card">
              <div class="skill-name" id="skillNameSpk">Nói (Speaking)</div>
              <div class="skill-score" id="mt-spk">-</div>
              <div class="skill-scale" id="skillScaleSpk">Thang điểm 45</div>
            </div>
            <div class="skill-card" style="background: #182D4D; color: #FFFFFF; border-color: #182D4D;">
              <div class="skill-name" style="color: #6EE7B7;" id="skillNameScale">Cambridge Scale</div>
              <div class="skill-score" id="mt-scale" style="color: #FFFFFF;">-</div>
              <div class="skill-scale" id="mt-cefr" style="color: #CBD5E1;">-</div>
            </div>
          </div>
        </div>
      </div>

      <div class="section-title" id="compTableTitle">So sánh Chặng</div>
      <table class="comp-table">
        <thead>
          <tr>
            <th class="crit-col" id="th-crit">Tiêu chí đánh giá</th>
            <th id="th-prev" style="width: 39%;">Giai đoạn trước</th>
            <th id="th-curr" style="width: 39%;">Giai đoạn hiện tại</th>
          </tr>
        </thead>
        <tbody id="compTableBody">
          <!-- Dynamically populated -->
        </tbody>
      </table>
    </div>

    <!-- Tab 2: Progress & Pace Simulator -->
    <div id="tab-progress" class="content-tab">
      <div class="grid-3">
        <div class="card">
          <div class="card-title" id="cardTitleTeacher">Lớp học cùng Giáo viên</div>
          <div class="card-val" id="cardValTeacher">${student.fAttended}/${student.fTotal} buổi</div>
          <div class="progress-bar-bg"><div class="progress-bar-fill" style="width: ${fPct}%; background: #00764B;"></div></div>
          <div class="card-subtext" id="cardSubTeacher">Đạt <strong>${fPct}%</strong> tiến độ lớp giáo viên</div>
        </div>

        <div class="card">
          <div class="card-title" id="cardTitleCoach">Lớp học cùng Huấn luyện viên</div>
          <div class="card-val" id="cardValCoach">${student.cAttended}/${student.cTotal} buổi</div>
          <div class="progress-bar-bg"><div class="progress-bar-fill" style="width: ${cPct}%; background: #0284C7;"></div></div>
          <div class="card-subtext" id="cardSubCoach">Đạt <strong>${cPct}%</strong> số buổi phản xạ 1-1</div>
        </div>

        ${!isCam && student.appTarget > 0 ? `
        <div class="card">
          <div class="card-title" id="cardTitleApp">Giáo trình điện tử</div>
          <div class="card-val" id="cardValApp">${student.appCompleted}/${student.appTarget} bài</div>
          <div class="progress-bar-bg"><div class="progress-bar-fill" style="width: ${appPct}%; background: #7C3AED;"></div></div>
          <div class="card-subtext" id="cardSubApp">Đạt <strong>${appPct}%</strong> chỉ tiêu tự học</div>
        </div>` : `
        <div class="card">
          <div class="card-title" id="cardTitleCourseware">Giáo trình học tập</div>
          <div class="card-val" id="cardValCourseware">Đang học</div>
          <div class="card-subtext" id="cardSubCourseware">Lộ trình tập trung vào thực hành trực tiếp cùng Giảng viên &amp; HLV.</div>
        </div>`}
      </div>

      ${!isCam && student.appTarget > 0 ? `
      <div class="simulator">
        <div class="simulator-title" id="simTitle">Mô phỏng Nhịp độ tự học (Pace Simulator)</div>
        <p class="simulator-desc" id="simDesc">Kéo thanh trượt để dự tính số tuần về đích nếu bạn hoàn thành số bài mỗi tuần:</p>
        <div class="slider-row">
          <span style="font-size: 13px; font-weight: 700; color: #0F172A;" id="simCommitLabel">Cam kết bài tập mỗi tuần:</span>
          <input type="range" min="1" max="15" value="5" class="slider" id="paceSlider" oninput="updateSim(this.value)" />
          <span id="paceVal" style="font-weight: 800; font-size: 18px; color: #0284C7; width: 45px; text-align: right;">5</span>
        </div>
        <div class="sim-card">
          <div id="simRemainBox">Số bài còn lại: <strong style="color: #0F172A; font-size: 14px;">${remainApp} bài</strong></div>
          <div style="color: #334155;" id="simEstBox">Dự kiến hoàn thành sau: <strong id="simWeeks" style="color: #00764B; font-weight: 800; font-size: 16px;">${Math.ceil(remainApp / 5)} tuần</strong></div>
        </div>
      </div>` : ''}
    </div>

    <!-- Tab 3: 5-Skill Radar -->
    <div id="tab-radar" class="content-tab">
      <div style="display: flex; flex-wrap: wrap; gap: 28px; align-items: center;">
        <div style="flex: 1; min-width: 290px; text-align: center;">
          <svg width="300" height="300" viewBox="0 0 300 300">
            <polygon points="150,55 240,121 206,227 94,227 60,121" fill="none" stroke="#CBD5E1" stroke-width="1.2" />
            <polygon points="150,74 222,127 195,212 105,212 78,127" fill="none" stroke="#CBD5E1" stroke-width="1.2" />
            <polygon points="150,93 204,133 184,196 116,196 96,133" fill="none" stroke="#CBD5E1" stroke-width="1.2" />
            <polygon points="150,112 186,138 172,181 128,181 114,138" fill="none" stroke="#CBD5E1" stroke-width="1.2" />
            <polygon points="150,131 168,144 161,165 139,165 132,144" fill="none" stroke="#CBD5E1" stroke-width="1.2" />
            <line x1="150" y1="150" x2="150" y2="55" stroke="#CBD5E1" stroke-width="1.2" />
            <line x1="150" y1="150" x2="240" y2="121" stroke="#CBD5E1" stroke-width="1.2" />
            <line x1="150" y1="150" x2="206" y2="227" stroke="#CBD5E1" stroke-width="1.2" />
            <line x1="150" y1="150" x2="94" y2="227" stroke="#CBD5E1" stroke-width="1.2" />
            <line x1="150" y1="150" x2="60" y2="121" stroke="#CBD5E1" stroke-width="1.2" />
            ${baselinePolygon ? `<polygon points="${baselinePolygon}" fill="rgba(148, 163, 184, 0.15)" stroke="#94A3B8" stroke-dasharray="3 3" stroke-width="1.5" />` : ''}
            <polygon id="radarCurrentPoly" points="" fill="rgba(0, 118, 75, 0.25)" stroke="#00764B" stroke-width="2.5" />
            <text x="150" y="40" fill="#0F172A" font-size="12" font-weight="800" text-anchor="middle" id="lbl-fluency">Fluency</text>
            <text x="252" y="121" fill="#0F172A" font-size="12" font-weight="800" text-anchor="start" id="lbl-coherence">Coherence</text>
            <text x="210" y="246" fill="#0F172A" font-size="12" font-weight="800" text-anchor="middle" id="lbl-vocabulary">Vocabulary</text>
            <text x="90" y="246" fill="#0F172A" font-size="12" font-weight="800" text-anchor="middle" id="lbl-grammar">Grammar</text>
            <text x="48" y="121" fill="#0F172A" font-size="12" font-weight="800" text-anchor="end" id="lbl-pronunciation">Pronunciation</text>
          </svg>
        </div>

        <div style="flex: 1; min-width: 290px;">
          <div id="radarDetailTitle" style="font-size: 18px; font-weight: 800; color: #0F172A; margin-bottom: 6px;">Điểm số chi tiết</div>
          <p id="radarDetailSub" style="font-size: 13px; color: #475569; font-weight: 500; margin-bottom: 14px;">Thang điểm 5.0 CEFR theo chuẩn khảo thí quốc tế Axcela.</p>
          <table class="score-table">
            <tr><th id="thSkillCol">Kỹ năng đánh giá</th><th id="thScoreCol">Điểm số</th><th id="thLevelCol">Mức độ</th></tr>
            <tr><td id="rowSkill1">1. Độ trôi chảy (Fluency)</td><td id="td-fluency" style="color:#00764B; font-weight:800; font-size:14px;">-</td><td id="rowDesc1">Tự nhiên, phản xạ liền mạch</td></tr>
            <tr><td id="rowSkill2">2. Độ mạch lạc (Coherence)</td><td id="td-coherence" style="color:#00764B; font-weight:800; font-size:14px;">-</td><td id="rowDesc2">Ý tứ rõ ràng, nối câu tốt</td></tr>
            <tr><td id="rowSkill3">3. Vốn từ vựng (Vocabulary)</td><td id="td-vocabulary" style="color:#00764B; font-weight:800; font-size:14px;">-</td><td id="rowDesc3">Đúng ngữ cảnh công việc</td></tr>
            <tr><td id="rowSkill4">4. Cấu trúc ngữ pháp (Grammar)</td><td id="td-grammar" style="color:#00764B; font-weight:800; font-size:14px;">-</td><td id="rowDesc4">Chính xác các thì cơ bản</td></tr>
            <tr><td id="rowSkill5">5. Chuẩn phát âm (Pronunciation)</td><td id="td-pronunciation" style="color:#00764B; font-weight:800; font-size:14px;">-</td><td id="rowDesc5">Rõ âm đuôi &amp; trọng âm</td></tr>
          </table>
        </div>
      </div>
    </div>

    <!-- Tab 4: Teacher Feedback & Next Stage -->
    <div id="tab-feedback" class="content-tab">
      <div class="feedback-box">
        <div class="feedback-title" id="fb-strengths-title" style="color: #00764B;">Điểm sáng nổi bật &amp; Chuyển biến tích cực</div>
        <div id="fb-strengths" class="feedback-text">-</div>
      </div>

      <div class="feedback-box improve">
        <div class="feedback-title" id="fb-improvements-title" style="color: #B45309;">Mục tiêu cần cải thiện</div>
        <div id="fb-improvements" class="feedback-text">-</div>
      </div>

      <div class="feedback-box nextstep">
        <div class="feedback-title" id="fb-nextsteps-title" style="color: #1D4ED8;">Lộ trình học tập trong giai đoạn tiếp theo</div>
        <div id="fb-nextsteps" class="feedback-text">
          <!-- Dynamically populated according to language -->
        </div>
      </div>

      <div style="background: #F8FAFC; border: 1.5px solid #E2E8F0; border-radius: 12px; padding: 14px 20px; margin-top: 18px; font-size: 13px; color: #334155; font-weight: 500;">
        <span id="lbl-fb-teacher">Giáo viên đánh giá:</span> <strong id="fb-teacher" style="color: #0F172A; font-weight: 700;">-</strong> · <span id="lbl-fb-time">Ngày đánh giá:</span> <strong id="fb-time" style="color: #0F172A; font-weight: 700;">-</strong>
      </div>
    </div>

    <div class="footer">
      <div id="footerStudent">Hồ sơ độc quyền cho học viên: <strong style="color: #0F172A;">${cleanFullName} (${student.studentId})</strong> · Axcela Vietnam</div>
      <div id="footerHotline">Hotline hỗ trợ học vụ: <strong style="color: #0F172A;">0902 417 955</strong> · Website: <strong style="color: #0F172A;">axcelavietnam.com</strong></div>
    </div>
  </div>

  <script>
    const cpData = ${JSON.stringify(cpClientData)};
    let currentCpKey = '${currentCheckpoint}';
    if (!cpData[currentCpKey]) {
      const keys = Object.keys(cpData);
      if (keys.length > 0) currentCpKey = keys[0];
    }

    let currentLang = ${isA1A2 ? "'vi'" : "'vi'"};

    const I18N = {
      vi: {
        badge: 'Axcela Learning Journey · Hành trình học tập',
        subtitle: 'Mã HV: <strong>${student.studentId}</strong> · Email: <strong>${student.email || 'Chưa cập nhật'}</strong> · Khóa: <strong>${student.program || 'Axcela Business English'}</strong> · Cấp độ: <strong>${student.level}</strong>',
        gaugeLbl: 'Hoàn thành',
        onlineHub: 'Mở Hub trực tuyến ↗',
        cpSelectLabel: 'Chọn chặng đánh giá để xem báo cáo đối chiếu:',
        tabComparison: '1. Bảng đối chiếu & Điểm 4 Kỹ năng',
        tabProgress: '2. Tiến độ & Mô phỏng',
        tabRadar: '3. Biểu đồ Radar 5 Tiêu chí',
        tabFeedback: '4. Nhận xét & Lộ trình tiếp theo',
        midtermTitle: '⭐ Đánh giá Giữa khóa (Mid-term Check theo chuẩn Cambridge)',
        skillRead: 'Đọc (Reading)',
        scaleRead: 'Thang điểm 30',
        skillList: 'Nghe (Listening)',
        scaleList: 'Thang điểm 25',
        skillWrit: 'Viết (Writing)',
        scaleWrit: 'Thang điểm 30',
        skillSpk: 'Nói (Speaking)',
        scaleSpk: 'Thang điểm 45',
        thCrit: 'Tiêu chí đánh giá',
        cardTeacher: 'Lớp học cùng Giáo viên',
        cardCoach: 'Lớp học cùng Huấn luyện viên',
        cardApp: 'Giáo trình điện tử',
        cardCourseware: 'Giáo trình học tập',
        cardSubCourseware: 'Lộ trình tập trung vào thực hành trực tiếp cùng Giảng viên & HLV.',
        simTitle: 'Mô phỏng Nhịp độ tự học (Pace Simulator)',
        simDesc: 'Kéo thanh trượt để dự tính số tuần về đích nếu bạn hoàn thành số bài mỗi tuần:',
        simCommit: 'Cam kết bài tập mỗi tuần:',
        radarDetailTitle: 'Điểm số chi tiết',
        radarDetailSub: 'Thang điểm 5.0 CEFR theo chuẩn khảo thí quốc tế Axcela.',
        thSkill: 'Kỹ năng đánh giá',
        thScore: 'Điểm số',
        thLevel: 'Mức độ',
        skill1: '1. Độ trôi chảy (Fluency)', desc1: 'Tự nhiên, phản xạ liền mạch',
        skill2: '2. Độ mạch lạc (Coherence)', desc2: 'Ý tứ rõ ràng, nối câu tốt',
        skill3: '3. Vốn từ vựng (Vocabulary)', desc3: 'Đúng ngữ cảnh công việc',
        skill4: '4. Cấu trúc ngữ pháp (Grammar)', desc4: 'Chính xác các thì cơ bản',
        skill5: '5. Chuẩn phát âm (Pronunciation)', desc5: 'Rõ âm đuôi & trọng âm',
        strengthsTitle: 'Điểm sáng nổi bật & Chuyển biến tích cực',
        improvementsTitle: 'Mục tiêu cần cải thiện',
        nextstepsTitle: 'Lộ trình học tập trong giai đoạn tiếp theo',
        nextstepsBody: '- Duy trì tham gia tối thiểu 80% thời lượng các buổi Foundation và phản xạ 1-1.<br/>- Tăng cường luyện tập các mẫu câu phức và nối câu bằng các liên từ chuyển ý.<br/>- Chuẩn bị sẵn sàng cho chặng đánh giá tiếp theo để đo lường mức độ thăng hạng CEFR.',
        lblTeacher: 'Giáo viên đánh giá:',
        lblTime: 'Ngày đánh giá:',
        footerStudent: 'Hồ sơ độc quyền cho học viên: <strong style="color: #0F172A;">${cleanFullName} (${student.studentId})</strong> · Axcela Vietnam',
        footerHotline: 'Hotline hỗ trợ học vụ: <strong style="color: #0F172A;">0902 417 955</strong> · Website: <strong style="color: #0F172A;">axcelavietnam.com</strong>',
      },
      en: {
        badge: 'Axcela Learning Journey · Student Progress Report',
        subtitle: 'Learner ID: <strong>${student.studentId}</strong> · Email: <strong>${student.email || 'N/A'}</strong> · Program: <strong>${student.program || 'Axcela Business English'}</strong> · Level: <strong>${student.level}</strong>',
        gaugeLbl: 'Completed',
        onlineHub: 'Open Online Hub ↗',
        cpSelectLabel: 'Select assessment checkpoint to review progress:',
        tabComparison: '1. Criteria Comparison & 4 Skills',
        tabProgress: '2. Attendance & Pace Simulator',
        tabRadar: '3. 5-Skill Radar Chart',
        tabFeedback: '4. Teacher Feedback & Action Plan',
        midtermTitle: '⭐ Mid-term Assessment (Cambridge Standard Benchmark)',
        skillRead: 'Reading',
        scaleRead: 'Max 30 pts',
        skillList: 'Listening',
        scaleList: 'Max 25 pts',
        skillWrit: 'Writing',
        scaleWrit: 'Max 30 pts',
        skillSpk: 'Speaking',
        scaleSpk: 'Max 45 pts',
        thCrit: 'Assessment Criteria',
        cardTeacher: 'Foundation Class (Teacher)',
        cardCoach: 'Coaching Class (1-1 Coach)',
        cardApp: 'Interactive App Practice',
        cardCourseware: 'Learning Courseware',
        cardSubCourseware: 'Curriculum focused on direct intensive practice with Teacher & Coach.',
        simTitle: 'Self-Study Pace Simulator',
        simDesc: 'Adjust slider to project completion time based on weekly lessons finished:',
        simCommit: 'Weekly practice commitment:',
        radarDetailTitle: 'Detailed Score Breakdown',
        radarDetailSub: '5.0 CEFR benchmark scale based on Axcela International Testing Standard.',
        thSkill: 'Assessment Skill',
        thScore: 'Score',
        thLevel: 'Performance Level',
        skill1: '1. Fluency', desc1: 'Natural flow, prompt response',
        skill2: '2. Coherence', desc2: 'Clear reasoning, logical linking',
        skill3: '3. Vocabulary Range', desc3: 'Context-appropriate workplace vocabulary',
        skill4: '4. Grammar & Accuracy', desc4: 'Accurate sentence structures and tenses',
        skill5: '5. Pronunciation', desc5: 'Clear ending sounds & word stress',
        strengthsTitle: 'Notable Strengths & Positive Milestones',
        improvementsTitle: 'Areas for Improvement',
        nextstepsTitle: 'Action Plan for Upcoming Stage',
        nextstepsBody: '- Maintain at least 80% attendance in Foundation and 1-1 Coaching sessions.<br/>- Practise compound/complex sentence structures using transitional phrases.<br/>- Prepare thoroughly for the upcoming checkpoint to measure CEFR advancement.',
        lblTeacher: 'Evaluated by:',
        lblTime: 'Assessment date:',
        footerStudent: 'Exclusive report for learner: <strong style="color: #0F172A;">${cleanFullName} (${student.studentId})</strong> · Axcela Vietnam',
        footerHotline: 'Academic Support: <strong style="color: #0F172A;">0902 417 955</strong> · Website: <strong style="color: #0F172A;">axcelavietnam.com</strong>',
      }
    };

    function setLanguage(lang) {
      currentLang = lang;
      document.querySelectorAll('.lang-btn').forEach(btn => btn.classList.remove('active'));
      const activeBtn = document.getElementById('lang-btn-' + lang);
      if (activeBtn) activeBtn.classList.add('active');
      applyStaticTranslations(lang);
      renderCpData();
    }

    function applyStaticTranslations(lang) {
      const t = I18N[lang] || I18N.vi;
      const setTxt = (id, txt) => { const el = document.getElementById(id); if (el) el.textContent = txt; };
      const setHtml = (id, html) => { const el = document.getElementById(id); if (el) el.innerHTML = html; };

      setTxt('headerBadge', t.badge);
      setHtml('headerSubtitle', t.subtitle);
      setTxt('headerProgressLbl', t.gaugeLbl);
      setTxt('btnOnlineHub', t.onlineHub);
      setTxt('cpSelectorLabel', t.cpSelectLabel);

      setTxt('tab-btn-comparison', t.tabComparison);
      setTxt('tab-btn-progress', t.tabProgress);
      setTxt('tab-btn-radar', t.tabRadar);
      setTxt('tab-btn-feedback', t.tabFeedback);

      setTxt('midtermBannerTitle', t.midtermTitle);
      setTxt('skillNameRead', t.skillRead);
      setTxt('skillScaleRead', t.scaleRead);
      setTxt('skillNameList', t.skillList);
      setTxt('skillScaleList', t.scaleList);
      setTxt('skillNameWrit', t.skillWrit);
      setTxt('skillScaleWrit', t.scaleWrit);
      setTxt('skillNameSpk', t.skillSpk);
      setTxt('skillScaleSpk', t.scaleSpk);

      setTxt('th-crit', t.thCrit);

      setTxt('cardTitleTeacher', t.cardTeacher);
      setTxt('cardTitleCoach', t.cardCoach);
      setTxt('cardTitleApp', t.cardApp);
      setTxt('cardTitleCourseware', t.cardCourseware);
      setTxt('cardSubCourseware', t.cardSubCourseware);

      setTxt('simTitle', t.simTitle);
      setTxt('simDesc', t.simDesc);
      setTxt('simCommitLabel', t.simCommit);

      setTxt('radarDetailTitle', t.radarDetailTitle);
      setTxt('radarDetailSub', t.radarDetailSub);
      setTxt('thSkillCol', t.thSkill);
      setTxt('thScoreCol', t.thScore);
      setTxt('thLevelCol', t.thLevel);
      setTxt('rowSkill1', t.skill1); setTxt('rowDesc1', t.desc1);
      setTxt('rowSkill2', t.skill2); setTxt('rowDesc2', t.desc2);
      setTxt('rowSkill3', t.skill3); setTxt('rowDesc3', t.desc3);
      setTxt('rowSkill4', t.skill4); setTxt('rowDesc4', t.desc4);
      setTxt('rowSkill5', t.skill5); setTxt('rowDesc5', t.desc5);

      setTxt('fb-strengths-title', t.strengthsTitle);
      setTxt('fb-improvements-title', t.improvementsTitle);
      setTxt('fb-nextsteps-title', t.nextstepsTitle);
      setHtml('fb-nextsteps', t.nextstepsBody);
      setTxt('lbl-fb-teacher', t.lblTeacher);
      setTxt('lbl-fb-time', t.lblTime);

      setHtml('footerStudent', t.footerStudent);
      setHtml('footerHotline', t.footerHotline);

      // Checkpoint button text
      const cp1Btn = document.getElementById('cp-btn-CP1');
      if (cp1Btn) cp1Btn.textContent = lang === 'vi' ? 'Chặng 1 (CP1)' : 'Checkpoint 1 (CP1)';
      const cp2Btn = document.getElementById('cp-btn-CP2');
      if (cp2Btn) cp2Btn.textContent = lang === 'vi' ? 'Chặng 2 (Mid-term)' : 'Checkpoint 2 (Mid-term)';
      const cp3Btn = document.getElementById('cp-btn-CP3');
      if (cp3Btn) cp3Btn.textContent = lang === 'vi' ? 'Chặng 3 (Cuối khóa)' : 'Checkpoint 3 (Final)';
    }

    function switchTab(tabId) {
      document.querySelectorAll('.tab-btn').forEach(btn => btn.classList.remove('active'));
      document.querySelectorAll('.content-tab').forEach(tab => tab.classList.remove('active'));
      const activeBtn = document.getElementById('tab-btn-' + tabId);
      if (activeBtn) activeBtn.classList.add('active');
      const target = document.getElementById('tab-' + tabId);
      if (target) target.classList.add('active');
    }

    function selectCheckpoint(cpKey) {
      if (!cpData[cpKey]) return;
      currentCpKey = cpKey;
      document.querySelectorAll('.cp-btn').forEach(btn => btn.classList.remove('active'));
      const activeBtn = document.getElementById('cp-btn-' + cpKey);
      if (activeBtn) activeBtn.classList.add('active');
      renderCpData();
    }

    function renderCpData() {
      const data = cpData[currentCpKey];
      if (!data) return;
      const isVi = currentLang === 'vi';

      // Header progress
      const pctEl = document.getElementById('headerProgressPct');
      if (pctEl) {
        pctEl.textContent = currentCpKey === 'CP1' ? '25%' : currentCpKey === 'CP2' ? '50%' : '100%';
      }

      // Comparison Table
      if (data.comparison) {
        document.getElementById('compTableTitle').textContent = isVi
          ? data.comparison.title
          : data.comparison.title.replace('So sánh', 'Stage Comparison:').replace('Đầu vào', 'Entry').replace('Chặng 1', 'Checkpoint 1').replace('Chặng 2', 'Checkpoint 2').replace('Chặng 3', 'Checkpoint 3');
        document.getElementById('th-prev').textContent = isVi ? data.comparison.prevLabel : data.comparison.prevLabel.replace('Chặng 1', 'Checkpoint 1').replace('Chặng 2', 'Checkpoint 2').replace('Đầu vào', 'Entry');
        document.getElementById('th-curr').textContent = isVi ? data.comparison.currLabel : data.comparison.currLabel.replace('Chặng 1', 'Checkpoint 1').replace('Chặng 2', 'Checkpoint 2').replace('Chặng 3', 'Checkpoint 3');

        const tbody = document.getElementById('compTableBody');
        tbody.innerHTML = '';
        data.comparison.criteria.forEach(item => {
          const tr = document.createElement('tr');
          const critName = isVi
            ? item.name
            : (item.name === 'Ngữ pháp và Từ vựng' ? 'Grammar & Vocabulary'
              : item.name === 'Phát âm' ? 'Pronunciation'
              : item.name === 'Giao tiếp tương tác' ? 'Interactive Communication'
              : item.name === 'Giao tiếp tổng thể' ? 'Global Achievement'
              : item.name === 'Khả năng tổ chức diễn đạt' ? 'Discourse Management'
              : item.name);
          tr.innerHTML = \`
            <td class="comp-crit-name">\${critName}</td>
            <td>\${item.prev}</td>
            <td style="font-weight: 600; color: #00764B;">\${item.curr}</td>
          \`;
          tbody.appendChild(tr);
        });
      }

      // Midterm 4 skills (if available)
      const mtSec = document.getElementById('midtermSection');
      if (data.midterm) {
        mtSec.style.display = 'block';
        document.getElementById('mt-read').textContent = data.midterm.readingScore + ' / ' + data.midterm.readingMax;
        document.getElementById('mt-list').textContent = data.midterm.listeningScore + ' / ' + data.midterm.listeningMax;
        document.getElementById('mt-writ').textContent = data.midterm.writingScore + ' / ' + data.midterm.writingMax;
        document.getElementById('mt-spk').textContent = data.midterm.speakingScore + ' / ' + data.midterm.speakingMax;
        document.getElementById('mt-scale').textContent = 'Scale ' + data.midterm.cambridgeScale;
        document.getElementById('mt-cefr').textContent = data.midterm.cefrLevel;
      } else {
        mtSec.style.display = 'none';
      }

      // Radar
      document.getElementById('radarCurrentPoly').setAttribute('points', data.polygon);
      document.getElementById('lbl-fluency').textContent = 'Fluency (' + data.scores.fluency + ')';
      document.getElementById('lbl-coherence').textContent = 'Coherence (' + data.scores.coherence + ')';
      document.getElementById('lbl-vocabulary').textContent = 'Vocabulary (' + data.scores.vocabulary + ')';
      document.getElementById('lbl-grammar').textContent = 'Grammar (' + data.scores.grammar + ')';
      document.getElementById('lbl-pronunciation').textContent = 'Pronunciation (' + data.scores.pronunciation + ')';

      // Score Table
      document.getElementById('radarDetailTitle').textContent = isVi
        ? ('Điểm số chi tiết (' + data.label + ')')
        : ('Detailed Score Breakdown (' + data.labelEn + ')');
      document.getElementById('td-fluency').textContent = data.scores.fluency + ' / 5.0';
      document.getElementById('td-coherence').textContent = data.scores.coherence + ' / 5.0';
      document.getElementById('td-vocabulary').textContent = data.scores.vocabulary + ' / 5.0';
      document.getElementById('td-grammar').textContent = data.scores.grammar + ' / 5.0';
      document.getElementById('td-pronunciation').textContent = data.scores.pronunciation + ' / 5.0';

      // Feedback Tab: Strengths
      const strengthsEl = document.getElementById('fb-strengths');
      if (strengthsEl) {
        if (isVi && data.strengthsVi && data.strengthsVi !== data.strengths) {
          strengthsEl.innerHTML = \`
            <div style="font-weight: 600; color: #1e293b; line-height: 1.6; margin-bottom: 6px;">\${data.strengths}</div>
            <div style="padding-top: 6px; border-top: 1px dashed #86efac; color: #047857; font-size: 13px; line-height: 1.6;">
              🇻🇳 <strong>Bản dịch tiếng Việt:</strong> \${data.strengthsVi}
            </div>
          \`;
        } else {
          strengthsEl.textContent = data.strengths || (isVi ? 'Học viên có tinh thần học tập tích cực, phản xạ tự nhiên trong bài học.' : 'Student demonstrates positive attitude and active communication.');
        }
      }

      // Feedback Tab: Improvements & Recommended Focus
      const improveEl = document.getElementById('fb-improvements');
      if (improveEl) {
        const parsed = isVi ? data.parsedImprovementsVi : data.parsedImprovements;
        if (parsed && (parsed.improvements.length > 0 || parsed.recommendedFocus.length > 0)) {
          let html = '';
          if (parsed.improvements.length > 0) {
            html += \`<div style="font-weight: 700; color: #92400e; font-size: 13px; margin-bottom: 6px;">\${isVi ? '🎯 Điểm cần hoàn thiện (Areas for Improvement):' : '🎯 Areas for Improvement:'}</div>\`;
            html += \`<ul style="margin: 0 0 12px; padding-left: 20px; line-height: 1.65;">\`;
            parsed.improvements.forEach(item => {
              if (isVi && typeof item === 'object') {
                html += \`<li style="margin-bottom: 6px;">
                  <span style="font-weight: 600; color: #1e293b;">\${item.en}</span>
                  \${item.vi && item.vi !== item.en ? \`<div style="color: #78350f; font-size: 12.5px; margin-top: 2px;">↳ \${item.vi}</div>\` : ''}
                </li>\`;
              } else {
                html += \`<li style="margin-bottom: 4px; color: #1e293b;">\${typeof item === 'object' ? item.en : item}</li>\`;
              }
            });
            html += \`</ul>\`;
          }

          if (parsed.recommendedFocus.length > 0) {
            html += \`<div style="font-weight: 700; color: #00764b; font-size: 13px; margin: 10px 0 6px;">\${isVi ? '💡 Gợi ý rèn luyện từ Giáo viên (Teacher\\'s Recommended Focus):' : '💡 Teacher\\'s Recommended Focus:'}</div>\`;
            html += \`<ul style="margin: 0; padding-left: 20px; line-height: 1.65;">\`;
            parsed.recommendedFocus.forEach(item => {
              if (isVi && typeof item === 'object') {
                html += \`<li style="margin-bottom: 6px;">
                  <span style="font-weight: 600; color: #1e293b;">\${item.en}</span>
                  \${item.vi && item.vi !== item.en ? \`<div style="color: #065f46; font-size: 12.5px; margin-top: 2px;">↳ \${item.vi}</div>\` : ''}
                </li>\`;
              } else {
                html += \`<li style="margin-bottom: 4px; color: #1e293b;">\${typeof item === 'object' ? item.en : item}</li>\`;
              }
            });
            html += \`</ul>\`;
          }
          improveEl.innerHTML = html;
        } else {
          improveEl.textContent = data.improvements || (isVi ? 'Duy trì luyện tập phản xạ và bài tập đều đặn mỗi tuần.' : 'Continue regular speaking practice and weekly lessons.');
        }
      }

      document.getElementById('fb-teacher').textContent = data.teacher || 'Axcela Teacher';
      document.getElementById('fb-time').textContent = data.timestamp || (isVi ? 'Định kỳ' : 'Periodic');
    }

    const remainApp = ${remainApp};
    function updateSim(val) {
      document.getElementById('paceVal').innerText = val;
      const weeks = Math.ceil(remainApp / parseInt(val, 10));
      document.getElementById('simWeeks').innerText = weeks + (currentLang === 'vi' ? ' tuần' : ' weeks');
    }

    // Initial render with default language
    applyStaticTranslations(currentLang);
    renderCpData();
  </script>
</body>
</html>`;
}

export const generateSelfContainedInteractiveReportHtml = generateInteractiveHtmlReport;



