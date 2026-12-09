import { SheetDataset } from '../types/lj';

export const DEFAULT_MASTER_SHEET_ID =
  '1VrHIx0_y9LPNs_gq7RukZ9LgdK0eev0Bb9qJmWMiTR4';

export const MASTER_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1VrHIx0_y9LPNs_gq7RukZ9LgdK0eev0Bb9qJmWMiTR4/edit?gid=1572589990#gid=1572589990';

export const TEACHER_FEEDBACK_FORM_URL =
  'https://docs.google.com/spreadsheets/d/1VrHIx0_y9LPNs_gq7RukZ9LgdK0eev0Bb9qJmWMiTR4/edit?resourcekey=&gid=1986501619#gid=1986501619';

export const DEFAULT_GAS_API_URL =
  'https://script.google.com/macros/s/AKfycbwfaL3e9dWi62A42xjAtv7hIUlrmM77pAL14KvIqh_bISU7PToBvLy0UmNxm6v0QR0PnQ/exec';

export const INITIAL_DATASET: SheetDataset = {
  students: [
    {
      studentId: 'C-2600619',
      fullName: 'Nguyễn Thị Hương Giang',
      email: 'giang.nth@axcela-learner.vn',
      level: 'CEFR-A2',
      program: 'App',
      startDate: '01/06/2026',
      currentWeek: 23,
      totalWeek: 24,
      fAttended: 18,
      fRemain: 6,
      fTotal: 24,
      cAttended: 53,
      cRemain: 19,
      cTotal: 72,
      appCompleted: 82,
      appTarget: 320,
      picEmail: 'tcm1@axcela.vn',
      folderUrl: 'https://drive.google.com/drive/folders/demo-C-2600619',
      checkpoints: {
        CP1: {
          cp: 'CP1',
          timestamp: '15/07/2026 09:00',
          teacher: 'Mr. Rowan',
          fluency: 2.5,
          coherence: 2.5,
          vocabulary: 2.5,
          grammar: 2.0,
          pronunciation: 2.5,
          strengths:
            'Bước đầu làm quen tốt với môi trường phản xạ tiếng Anh, thái độ học tập tích cực và tương tác nhiệt tình.',
          improvements:
            'Cần chú ý phát âm rõ âm đuôi (ending sounds) và duy trì thói quen luyện bài tập App mỗi ngày.',
          recording: 'https://drive.google.com/file/d/demo_cp1/view',
        },
        CP2: {
          cp: 'CP2',
          timestamp: '02/09/2026 10:30',
          teacher: 'Mr. Rowan',
          fluency: 3.0,
          coherence: 3.0,
          vocabulary: 3.0,
          grammar: 2.5,
          pronunciation: 3.0,
          strengths:
            'Khả năng nghe hiểu tăng rõ rệt so với CP1, đã tự tin ghép được câu dài khi trao đổi chủ đề công việc.',
          improvements:
            'Chú ý chia động từ ở thì quá khứ đơn và cần tăng tốc độ hoàn thành bài tập trên App.',
          recording: 'https://drive.google.com/file/d/demo_cp2/view',
        },
        CP3: {
          cp: 'CP3',
          timestamp: '13/11/2026 11:15',
          teacher: 'Mr. Rowan',
          fluency: 3.5,
          coherence: 3.5,
          vocabulary: 3.0,
          grammar: 3.0,
          pronunciation: 3.5,
          strengths:
            'Phản xạ tự nhiên ở các chủ đề quen thuộc, phát âm âm cuối rõ và tự tin hơn rất nhiều so với đầu khóa.',
          improvements:
            'Khóa học sắp kết thúc (Tuần 23/24), cần tập trung hoàn thành các buổi Coaching còn lại và tăng tốc luyện App (hiện đạt 82/320).',
          recording: 'https://drive.google.com/file/d/demo_cp3/view',
        },
      },
    },
    {
      studentId: 'C-2600976',
      fullName: 'Nguyễn Ngọc Lan',
      email: 'lan.nn@axcela-learner.vn',
      level: 'CEFR-B2',
      program: 'App',
      startDate: '28/09/2026',
      currentWeek: 6,
      totalWeek: 24,
      fAttended: 6,
      fRemain: 6,
      fTotal: 12,
      cAttended: 18,
      cRemain: 18,
      cTotal: 36,
      appCompleted: 7,
      appTarget: 44,
      picEmail: 'tcm1@axcela.vn',
      folderUrl: 'https://drive.google.com/drive/folders/demo-C-2600976',
      checkpoints: {
        CP1: {
          cp: 'CP1',
          timestamp: '13/11/2026 13:00',
          teacher: 'Mr. Danny',
          fluency: 4.0,
          coherence: 4.0,
          vocabulary: 3.5,
          grammar: 4.0,
          pronunciation: 4.0,
          strengths:
            'Clear ideas in business discussions, strong sentence structures, and confident delivery in 1-on-1 coaching sessions.',
          improvements:
            'Expand advanced business idioms and maintain weekly self-study App practice pace (7/44 completed).',
          recording: 'https://drive.google.com/file/d/demo_lan_cp1/view',
        },
      },
    },
    {
      studentId: 'C-2600984',
      fullName: 'Trương Anh Dũng',
      email: 'dung.ta@axcela-learner.vn',
      level: 'CEFR-A2',
      program: 'App',
      startDate: '28/09/2026',
      currentWeek: 6,
      totalWeek: 24,
      fAttended: 6,
      fRemain: 18,
      fTotal: 24,
      cAttended: 17,
      cRemain: 55,
      cTotal: 72,
      appCompleted: 8,
      appTarget: 320,
      picEmail: 'tcm2@axcela.vn',
      folderUrl: 'https://drive.google.com/drive/folders/demo-C-2600984',
      checkpoints: {
        CP1: {
          cp: 'CP1',
          timestamp: '13/11/2026 13:20',
          teacher: 'Mr. Danny',
          fluency: 3.0,
          coherence: 3.0,
          vocabulary: 3.0,
          grammar: 2.5,
          pronunciation: 3.0,
          strengths:
            'Thái độ học tập rất nghiêm túc, tham gia đầy đủ và đúng tiến độ cả lớp Foundation lẫn Coaching 1-1.',
          improvements:
            'Chú ý chia động từ ngôi thứ 3 số ít và duy trì đều đặn bài tập App hàng tuần.',
          recording: 'https://drive.google.com/file/d/demo_dung_cp1/view',
        },
      },
    },
    {
      studentId: 'C-2600205',
      fullName: 'Trần Nguyễn Trâm Anh',
      email: 'tramanh.tn@axcela-learner.vn',
      level: 'CEFR-B2',
      program: 'App',
      startDate: '11/05/2026',
      currentWeek: 26,
      totalWeek: 24,
      fAttended: 18,
      fRemain: 6,
      fTotal: 24,
      cAttended: 50,
      cRemain: 18,
      cTotal: 68,
      appCompleted: 16,
      appTarget: 80,
      picEmail: 'tcm2@axcela.vn',
      folderUrl: 'https://drive.google.com/drive/folders/demo-C-2600205',
      checkpoints: {
        CP1: {
          cp: 'CP1',
          timestamp: '22/06/2026 14:00',
          teacher: 'Ms. Sarah',
          fluency: 3.0,
          coherence: 3.0,
          vocabulary: 3.0,
          grammar: 3.0,
          pronunciation: 3.0,
          strengths:
            'Good listening comprehension and steady participation during initial business role-plays.',
          improvements:
            'Work on past-tense accuracy and build a consistent weekly App practice routine.',
          recording: 'https://drive.google.com/file/d/demo_tramanh_cp1/view',
        },
        CP2: {
          cp: 'CP2',
          timestamp: '15/08/2026 14:00',
          teacher: 'Ms. Sarah',
          fluency: 3.5,
          coherence: 3.5,
          vocabulary: 3.0,
          grammar: 3.0,
          pronunciation: 3.5,
          strengths:
            'Noticeable improvement in fluency and confidence when presenting project updates.',
          improvements:
            'Focus on transition markers and schedule make-up sessions to stay on timeline.',
          recording: 'https://drive.google.com/file/d/demo_tramanh_cp2/view',
        },
        CP3: {
          cp: 'CP3',
          timestamp: '12/11/2026 15:00',
          teacher: 'Ms. Sarah',
          fluency: 3.5,
          coherence: 4.0,
          vocabulary: 3.5,
          grammar: 3.5,
          pronunciation: 3.5,
          strengths:
            'Strong comprehension and natural responses during 1-on-1 business coaching topics.',
          improvements:
            'Course timeline has exceeded 24 weeks; prioritize completing remaining 6 Foundation and 18 Coaching sessions.',
          recording: 'https://drive.google.com/file/d/demo_tramanh_cp3/view',
        },
      },
    },
    {
      studentId: 'C-2601011',
      fullName: 'Nguyễn Thị Thu Trang',
      email: 'trang.ntt@axcela-learner.vn',
      level: 'CEFR-A1',
      program: 'App',
      startDate: '05/10/2026',
      currentWeek: 5,
      totalWeek: 20,
      fAttended: 6,
      fRemain: 14,
      fTotal: 20,
      cAttended: 15,
      cRemain: 45,
      cTotal: 60,
      appCompleted: 94,
      appTarget: 160,
      picEmail: 'tcm1@axcela.vn',
      folderUrl: 'https://drive.google.com/drive/folders/demo-C-2601011',
      checkpoints: {
        CP1: {
          cp: 'CP1',
          timestamp: '12/11/2026 16:00',
          teacher: 'Mr. Rowan',
          fluency: 3.5,
          coherence: 3.0,
          vocabulary: 3.5,
          grammar: 3.0,
          pronunciation: 3.5,
          strengths:
            'Tiến độ luyện App cực kỳ xuất sắc (đạt 94/160 bài chỉ sau 5 tuần), từ vựng nắm chắc và phản xạ nhanh.',
          improvements:
            'Tiếp tục duy trì nhịp độ hiện tại và luyện thêm mẫu câu giao tiếp công sở trong giờ Coaching.',
          recording: 'https://drive.google.com/file/d/demo_trang_cp1/view',
        },
      },
    },
  ],
  reports: [
    {
      reportId: 'C-2600619_CP3',
      studentId: 'C-2600619',
      fullName: 'Nguyễn Thị Hương Giang',
      email: 'giang.nth@axcela-learner.vn',
      gender: 'female',
      honorific: 'Chị',
      teacherEmail: 'rowan.teacher@axcelavietnam.com',
      coachEmail: 'quyen.nm@axcelavietnam.com',
      level: 'CEFR-A2',
      program: 'App',
      checkpoint: 'CP3',
      qcStatus: 'Ready for QC',
      folderLink: 'https://drive.google.com/drive/folders/demo-C-2600619',
      driveHtmlLink: 'https://drive.google.com/file/d/demo-C-2600619-cp3/view',
      webLink: '/axcela-report/C-2600619-CP3',
      zaloMsg: '',
      emailStatus: 'Not Sent',
      zaloStatus: 'Pending',
    },
    {
      reportId: 'C-2600976_CP1',
      studentId: 'C-2600976',
      fullName: 'Nguyễn Ngọc Lan',
      email: 'lan.nn@axcela-learner.vn',
      gender: 'female',
      honorific: 'Chị',
      teacherEmail: 'danny.teacher@axcelavietnam.com',
      coachEmail: 'quyen.nm@axcelavietnam.com',
      level: 'CEFR-B2',
      program: 'App',
      checkpoint: 'CP1',
      qcStatus: 'Approved',
      folderLink: 'https://drive.google.com/drive/folders/demo-C-2600976',
      driveHtmlLink: 'https://drive.google.com/file/d/demo-C-2600976-cp1/view',
      webLink: '/axcela-report/C-2600976-CP1',
      zaloMsg: '',
      emailStatus: 'Not Sent',
      zaloStatus: 'Pending',
    },
    {
      reportId: 'C-2600984_CP1',
      studentId: 'C-2600984',
      fullName: 'Trương Anh Dũng',
      email: 'dung.ta@axcela-learner.vn',
      gender: 'male',
      honorific: 'Anh',
      teacherEmail: 'thanhha.dao46@gmail.com',
      coachEmail: 'quyen.nm@axcelavietnam.com',
      level: 'CEFR-A2',
      program: 'App',
      checkpoint: 'CP1',
      qcStatus: 'Ready for QC',
      folderLink: 'https://drive.google.com/drive/folders/demo-C-2600984',
      driveHtmlLink: 'https://drive.google.com/file/d/demo-C-2600984-cp1/view',
      webLink: '/axcela-report/C-2600984-CP1',
      zaloMsg: '',
      emailStatus: 'Not Sent',
      zaloStatus: 'Pending',
    },
    {
      reportId: 'C-2600205_CP3',
      studentId: 'C-2600205',
      fullName: 'Trần Nguyễn Trâm Anh',
      email: 'Tramanh190694@gmail.com',
      gender: 'female',
      honorific: 'Chị',
      teacherEmail: 'tan.pt1.edu@gmail.com',
      coachEmail: 'quyen.nm@axcelavietnam.com',
      level: 'CEFR-B2',
      program: 'App',
      checkpoint: 'CP3',
      qcStatus: 'Approved',
      folderLink: 'https://drive.google.com/drive/folders/demo-C-2600205',
      driveHtmlLink: 'https://drive.google.com/file/d/demo-C-2600205-cp3/view',
      webLink: '/axcela-report/C-2600205-CP3',
      zaloMsg: '',
      emailStatus: 'SENT (12/11 16:40)',
      zaloStatus: 'Đã nhắc Zalo (12/11 16:45)',
    },
    {
      reportId: 'C-2601011_CP1',
      studentId: 'C-2601011',
      fullName: 'Nguyễn Thị Thu Trang',
      email: 'trang.ntt@axcela-learner.vn',
      gender: 'female',
      honorific: 'Chị',
      teacherEmail: 'rowan.teacher@axcelavietnam.com',
      coachEmail: 'quyen.nm@axcelavietnam.com',
      level: 'CEFR-A1',
      program: 'App',
      checkpoint: 'CP1',
      qcStatus: 'Approved',
      folderLink: 'https://drive.google.com/drive/folders/demo-C-2601011',
      driveHtmlLink: 'https://drive.google.com/file/d/demo-C-2601011-cp1/view',
      webLink: '/axcela-report/C-2601011-CP1',
      zaloMsg: '',
      emailStatus: 'Not Sent',
      zaloStatus: 'Pending',
    },
    {
      reportId: 'C-2600619_CP2',
      studentId: 'C-2600619',
      fullName: 'Nguyễn Thị Hương Giang',
      email: 'giang.nth@axcela-learner.vn',
      gender: 'female',
      honorific: 'Chị',
      teacherEmail: 'rowan.teacher@axcelavietnam.com',
      coachEmail: 'quyen.nm@axcelavietnam.com',
      level: 'CEFR-A2',
      program: 'App',
      checkpoint: 'CP2',
      qcStatus: 'Approved',
      folderLink: 'https://drive.google.com/drive/folders/demo-C-2600619',
      driveHtmlLink: 'https://drive.google.com/file/d/demo-C-2600619-cp2/view',
      webLink: '/axcela-report/C-2600619-CP2',
      zaloMsg: '',
      emailStatus: 'SENT (03/09 15:10)',
      zaloStatus: 'Đã nhắc Zalo (03/09 15:20)',
    },
  ],
};

export const FULL_CODE_GS_SCRIPT = `/**
 * ============================================================================
 * AXCELA VIETNAM - GOOGLE APPS SCRIPT BACKEND API (Code.gs)
 * Kết nối 2 chiều với Web App: Tự tạo 3 Tab Sheet, Folder Drive HV, File HTML & Gửi Email
 * ============================================================================
 */

const CONFIG = {
  ROOT_FOLDER_NAME: 'Axcela_Learning_Journey_Reports',
  CC_DEFAULT: 'academic-qc@axcela.vn',
  SEND_REAL_EMAIL: true,
  WEB_APP_URL: 'PASTE_YOUR_WEB_APP_EXEC_URL_HERE',
  // Tùy chọn 1: Bắn tin nhắn tự động vào Lark khi giáo viên submit form
  // Tạo bot trong group Lark -> Copy webhook URL dán vào đây:
  LARK_WEBHOOK_URL: '',
  // Tùy chọn 2: Gửi email thông báo cho điều phối viên khi có form mới:
  ALERT_EMAIL_RECIPIENT: 'academicteam@axcelavietnam.com'
};

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('🚀 Axcela LJ Automation')
    .addItem('1. Khởi tạo toàn bộ Tab & Data mẫu', 'setupAllSheetsAndDemoData')
    .addItem('2. Quét Form GV -> Tạo Folder HV & Xuất File HTML', 'processFormsAndGenerateDriveFiles')
    .addItem('3. Gửi Email cho các dòng đã QC Approved', 'sendApprovedEmails')
    .addItem('4. Gửi thử thông báo mẫu lên Lark', 'testLarkWebhookAlert')
    .addToUi();
}

// Tên Tab và GID chính thức cho bài chấm Giáo viên (Teacher's Feedback):
const TARGET_FEEDBACK_TAB_NAME = "Teacher's Feedback";
const TARGET_FEEDBACK_TAB_GID = 1986501619;

function isTargetTeacherFeedbackSheet_(sheet) {
  if (!sheet) return false;
  const name = sheet.getName().trim().toLowerCase();
  const gid = sheet.getSheetId();
  return (
    gid === TARGET_FEEDBACK_TAB_GID ||
    name === "teacher's feedback" ||
    name === "teacher feedback" ||
    name === "form_responses"
  );
}

function onFormSubmit(e) {
  try {
    if (e && e.range) {
      if (!isTargetTeacherFeedbackSheet_(e.range.getSheet())) {
        return; // BỎ QUA nếu form gửi vào tab khác (Master, Student, Emails,...)
      }
    }
    processFormsAndGenerateDriveFiles(true);
    if (e && e.values) {
      notifyNewSubmission_(e.values);
    }
  } catch (err) {
    console.warn('onFormSubmit notify error:', err);
  }
}

// Bắt sự kiện khi có dòng mới được thêm trực tiếp vào Sheet:
function onChange(e) {
  try {
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const sheet = ss.getActiveSheet();
    // CHỈ TẬP TRUNG VÀO TAB "Teacher's Feedback", BỎ QUA CÁC TAB KHÁC
    if (!isTargetTeacherFeedbackSheet_(sheet)) {
      return;
    }

    if (e && e.changeType === 'INSERT_ROW') {
      const lastRow = sheet.getLastRow();
      if (lastRow > 1) {
        const rowValues = sheet.getRange(lastRow, 1, 1, 12).getValues()[0];
        notifyNewSubmission_(rowValues);
      }
    }
  } catch (err) {
    console.warn('onChange error:', err);
  }
}

function notifyNewSubmission_(row) {
  try {
    if (!row || !row.length) return;
    const teacher = row[1] || 'Giáo viên';
    const studentId = row[2] || '';
    const cp = row[3] || 'CP';
    const fl = row[4] || 0;
    const co = row[5] || 0;
    const vo = row[6] || 0;
    const gr = row[7] || 0;
    const pr = row[8] || 0;

    // 1. Gửi qua Lark Bot Webhook (nếu có cấu hình)
    if (CONFIG.LARK_WEBHOOK_URL && String(CONFIG.LARK_WEBHOOK_URL).indexOf('http') === 0) {
      const cardPayload = {
        msg_type: 'interactive',
        card: {
          header: {
            title: { tag: 'plain_text', content: '🔔 [Axcela LJ Hub] Đánh giá mới từ Giáo Viên' },
            template: 'blue'
          },
          elements: [
            {
              tag: 'div',
              text: {
                tag: 'lark_md',
                content: '**Học viên:** [' + studentId + '] | **Mốc:** ' + cp + '\\n**Giáo viên chấm:** ' + teacher + '\\n**Điểm số:** Fluency ' + fl + ' | Coherence ' + co + ' | Vocab ' + vo + ' | Grammar ' + gr + ' | Pronun ' + pr
              }
            }
          ]
        }
      };
      UrlFetchApp.fetch(CONFIG.LARK_WEBHOOK_URL, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify(cardPayload),
        muteHttpExceptions: true
      });
    }

    // 2. Gửi email thông báo cho team điều phối
    if (CONFIG.ALERT_EMAIL_RECIPIENT && String(CONFIG.ALERT_EMAIL_RECIPIENT).indexOf('@') > 0) {
      MailApp.sendEmail({
        to: CONFIG.ALERT_EMAIL_RECIPIENT,
        subject: '[Axcela LJ Hub] Đánh giá mới từ GV ' + teacher + ' (' + studentId + ' - ' + cp + ')',
        body: 'Chào team Điều Phối,\\n\\nGiáo viên ' + teacher + ' vừa submit đánh giá mới cho học viên ' + studentId + ' (' + cp + ').\\nĐiểm: Fluency ' + fl + ' · Coherence ' + co + ' · Vocab ' + vo + ' · Grammar ' + gr + ' · Pronun ' + pr + '.\\n\\nVui lòng mở Axcela Learning Journey Hub để kiểm tra và duyệt QC.\\n\\nAxcela Vietnam Automation.'
      });
    }
  } catch (err) {
    console.warn('notifyNewSubmission_ error:', err);
  }
}

function testLarkWebhookAlert() {
  const ui = SpreadsheetApp.getUi();
  if (!CONFIG.LARK_WEBHOOK_URL) {
    ui.alert('Chưa cấu hình LARK_WEBHOOK_URL', 'Vui lòng mở Extensions > Apps Script và điền Webhook URL của nhóm Lark vào CONFIG.LARK_WEBHOOK_URL.', ui.ButtonSet.OK);
    return;
  }
  notifyNewSubmission_(['', 'Trần Thị Hoài Anh (Test)', 'C-2600619', 'CP3', 4, 4, 3, 4, 3]);
  ui.alert('Đã gửi!', 'Đã gửi thông báo test lên nhóm Lark thành công.', ui.ButtonSet.OK);
}

function doGet(e) {
  const action = e && e.parameter && e.parameter.action ? String(e.parameter.action) : '';
  if (action === 'getAllData') {
    return jsonResponse_(getApiFullData_());
  }
  return HtmlService.createHtmlOutput('<h3>Axcela LJ Backend API is active. Use the React Web App URL to manage & view reports.</h3>');
}

function doPost(e) {
  try {
    const body = JSON.parse(e.postData.contents || '{}');
    const action = body.action;
    const ss = SpreadsheetApp.getActiveSpreadsheet();
    const dbSheet = ss.getSheetByName('LJ_Database');
    const formSheet = ss.getSheetByName("Teacher's Feedback") || ss.getSheetByName('Form_Responses');

    if (action === 'syncAndGenerateDrive') {
      processFormsAndGenerateDriveFiles(true);
      return jsonResponse_({ success: true, data: getApiFullData_() });
    }

    if (action === 'submitEvaluation') {
      formSheet.appendRow([
        Utilities.formatDate(new Date(), 'GMT+7', 'dd/MM/yyyy HH:mm'),
        body.teacher || 'Teacher',
        body.studentId,
        body.checkpoint,
        Number(body.fluency) || 0,
        Number(body.coherence) || 0,
        Number(body.vocabulary) || 0,
        Number(body.grammar) || 0,
        Number(body.pronunciation) || 0,
        body.strengths || '',
        body.improvements || '',
        body.recording || ''
      ]);
      processFormsAndGenerateDriveFiles(true);
      return jsonResponse_({ success: true, data: getApiFullData_() });
    }

    if (action === 'updateQCAndFeedback') {
      const { reportId, studentId, checkpoint, strengths, improvements, qcStatus, scores } = body;
      const fRows = formSheet.getDataRange().getValues();
      for (let i = 1; i < fRows.length; i++) {
        if (String(fRows[i][2]).trim() === studentId && String(fRows[i][3]).trim().toUpperCase() === checkpoint) {
          if (scores) {
            formSheet.getRange(i + 1, 5, 1, 5).setValues([[
              Number(scores.fluency), Number(scores.coherence), Number(scores.vocabulary), Number(scores.grammar), Number(scores.pronunciation)
            ]]);
          }
          if (strengths !== undefined) formSheet.getRange(i + 1, 10).setValue(strengths);
          if (improvements !== undefined) formSheet.getRange(i + 1, 11).setValue(improvements);
        }
      }
      const dbRows = dbSheet.getDataRange().getValues();
      for (let i = 1; i < dbRows.length; i++) {
        if (String(dbRows[i][0]).trim() === reportId && qcStatus) {
          dbSheet.getRange(i + 1, 7).setValue(qcStatus);
        }
      }
      processFormsAndGenerateDriveFiles(true);
      return jsonResponse_({ success: true, data: getApiFullData_() });
    }

    if (action === 'batchApproveQC') {
      const items = Array.isArray(body.items) ? body.items : [];
      const dbRows = dbSheet.getDataRange().getValues();
      const targetMap = {};
      items.forEach(it => { targetMap[String(it.reportId).trim()] = it.qcStatus || 'Approved'; });
      for (let i = 1; i < dbRows.length; i++) {
        const repId = String(dbRows[i][0]).trim();
        if (targetMap[repId]) {
          dbSheet.getRange(i + 1, 7).setValue(targetMap[repId]);
        }
      }
      processFormsAndGenerateDriveFiles(true);
      return jsonResponse_({ success: true, data: getApiFullData_() });
    }

    if (action === 'sendEmail') {
      const res = sendEmailByApi_(body.reportId, body.customFrontendUrl, null, body.customOverrides);
      return jsonResponse_({ success: true, sentCount: res.sentCount, data: getApiFullData_() });
    }

    if (action === 'sendSelectedEmails') {
      const res = sendEmailByApi_(null, body.customFrontendUrl, body.reportIds || [], body.customOverrides);
      return jsonResponse_({ success: true, sentCount: res.sentCount, data: getApiFullData_() });
    }

    if (action === 'batchSendEmails') {
      const res = sendEmailByApi_(null, body.customFrontendUrl, null, body.customOverrides);
      return jsonResponse_({ success: true, sentCount: res.sentCount, data: getApiFullData_() });
    }

    if (action === 'markZalo') {
      const dbRows = dbSheet.getDataRange().getValues();
      const stamp = 'Đã nhắc Zalo (' + Utilities.formatDate(new Date(), 'GMT+7', 'dd/MM HH:mm') + ')';
      for (let i = 1; i < dbRows.length; i++) {
        if (String(dbRows[i][0]).trim() === String(body.reportId)) {
          dbSheet.getRange(i + 1, 13).setValue(stamp);
        }
      }
      return jsonResponse_({ success: true, status: stamp, data: getApiFullData_() });
    }

    if (action === 'notifyLark') {
      const webhookUrl = body.webhookUrl || CONFIG.LARK_WEBHOOK_URL;
      if (!webhookUrl) return jsonResponse_({ success: false, error: 'Chưa có Lark Webhook URL' });
      const payload = body.card ? { msg_type: 'interactive', card: body.card } : (body.content || {});
      const res = UrlFetchApp.fetch(webhookUrl, {
        method: 'post',
        contentType: 'application/json',
        payload: JSON.stringify(payload),
        muteHttpExceptions: true
      });
      return jsonResponse_({ success: res.getResponseCode() === 200, responseCode: res.getResponseCode() });
    }

    return jsonResponse_({ success: false, error: 'Unknown action: ' + action });
  } catch (err) {
    return jsonResponse_({ success: false, error: err.message });
  }
}

function jsonResponse_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

function setupAllSheetsAndDemoData() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let master = ss.getSheetByName('Master');
  if (!master) master = ss.insertSheet('Master');
  master.clear();

  const masterHeaders = [
    'Student_ID', 'Full_Name', 'Email', 'Study_Level', 'Program',
    'Start_Date', 'Current_Week', 'Total_Week', 'F_Attended', 'F_Remain',
    'C_Attended', 'C_Remain', 'App_Completed', 'App_Target', 'PIC_Email', 'Drive_Folder_URL'
  ];
  master.appendRow(masterHeaders);
  master.getRange(1, 1, 1, masterHeaders.length).setBackground('#0f172a').setFontColor('#ffffff').setFontWeight('bold');
  master.setFrozenRows(1);

  const myEmail = Session.getActiveUser().getEmail() || 'tcm1@axcela.vn';
  const masterSample = [
    ['C-2600619', 'Nguyễn Thị Hương Giang', myEmail, 'CEFR-A2', 'App', '01/06/2026', 23, 24, 18, 6, 53, 19, 82, 320, myEmail, ''],
    ['C-2600976', 'Nguyễn Ngọc Lan', myEmail, 'CEFR-B2', 'App', '28/09/2026', 6, 24, 6, 6, 18, 18, 7, 44, myEmail, ''],
    ['C-2600984', 'Trương Anh Dũng', myEmail, 'CEFR-A2', 'App', '28/09/2026', 6, 24, 6, 18, 17, 55, 8, 320, myEmail, ''],
    ['C-2600205', 'Trần Nguyễn Trâm Anh', myEmail, 'CEFR-B2', 'App', '11/05/2026', 26, 24, 18, 6, 50, 18, 16, 80, myEmail, ''],
    ['C-2601011', 'Nguyễn Thị Thu Trang', myEmail, 'CEFR-A1', 'App', '05/10/2026', 5, 20, 6, 14, 15, 45, 94, 160, myEmail, '']
  ];
  master.getRange(2, 1, masterSample.length, masterHeaders.length).setValues(masterSample);

  let form = ss.getSheetByName('Form_Responses');
  if (!form) form = ss.insertSheet('Form_Responses');
  form.clear();

  const formHeaders = [
    'Timestamp', 'Teacher_Name', 'Student_ID', 'Checkpoint',
    'Fluency', 'Coherence', 'Vocabulary', 'Grammar', 'Pronunciation',
    'Strengths', 'Improvements', 'Recording_Link'
  ];
  form.appendRow(formHeaders);
  form.getRange(1, 1, 1, formHeaders.length).setBackground('#047857').setFontColor('#ffffff').setFontWeight('bold');
  form.setFrozenRows(1);

  const formSample = [
    ['15/07/2026 09:00', 'Mr. Rowan', 'C-2600619', 'CP1', 2.5, 2.5, 2.5, 2.0, 2.5,
      'Bước đầu làm quen tốt với môi trường phản xạ tiếng Anh, thái độ học tập tích cực và tương tác nhiệt tình.',
      'Cần chú ý phát âm rõ âm đuôi (ending sounds) và duy trì thói quen luyện bài tập App mỗi ngày.',
      'https://drive.google.com/file/d/demo_cp1/view'],
    ['02/09/2026 10:30', 'Mr. Rowan', 'C-2600619', 'CP2', 3.0, 3.0, 3.0, 2.5, 3.0,
      'Khả năng nghe hiểu tăng rõ rệt so với CP1, đã tự tin ghép được câu dài khi trao đổi chủ đề công việc.',
      'Chú ý chia động từ ở thì quá khứ đơn và cần tăng tốc độ hoàn thành bài tập trên App.',
      'https://drive.google.com/file/d/demo_cp2/view'],
    ['13/11/2026 11:15', 'Mr. Rowan', 'C-2600619', 'CP3', 3.5, 3.5, 3.0, 3.0, 3.5,
      'Phản xạ tự nhiên ở các chủ đề quen thuộc, phát âm âm cuối rõ và tự tin hơn rất nhiều so với đầu khóa.',
      'Khóa học sắp kết thúc (Tuần 23/24), cần tập trung hoàn thành các buổi Coaching còn lại và tăng tốc luyện App (hiện đạt 82/320).',
      'https://drive.google.com/file/d/demo_cp3/view'],
    ['13/11/2026 13:00', 'Mr. Danny', 'C-2600976', 'CP1', 4.0, 4.0, 3.5, 4.0, 4.0,
      'Clear ideas in business discussions, strong sentence structures, and confident delivery in 1-on-1 coaching sessions.',
      'Expand advanced business idioms and maintain weekly self-study App practice pace (7/44 completed).',
      'https://drive.google.com/file/d/demo_lan_cp1/view'],
    ['13/11/2026 13:20', 'Mr. Danny', 'C-2600984', 'CP1', 3.0, 3.0, 3.0, 2.5, 3.0,
      'Thái độ học tập rất nghiêm túc, tham gia đầy đủ và đúng tiến độ cả lớp Foundation lẫn Coaching 1-1.',
      'Chú ý chia động từ ngôi thứ 3 số ít và duy trì đều đặn bài tập App hàng tuần.',
      'https://drive.google.com/file/d/demo_dung_cp1/view']
  ];
  form.getRange(2, 1, formSample.length, formHeaders.length).setValues(formSample);

  let db = ss.getSheetByName('LJ_Database');
  if (!db) db = ss.insertSheet('LJ_Database');
  db.clear();

  const dbHeaders = [
    'Report_ID', 'Student_ID', 'Full_Name', 'Email', 'Study_Level', 'Checkpoint',
    'QC_Status', 'Student_Folder_Link', 'HTML_File_Drive_Link', 'Interactive_Web_Link',
    'Zalo_Ready_Message', 'Email_Status', 'Zalo_Status'
  ];
  db.appendRow(dbHeaders);
  db.getRange(1, 1, 1, dbHeaders.length).setBackground('#0f172a').setFontColor('#ffffff').setFontWeight('bold');
  db.setFrozenRows(1);
}

function processFormsAndGenerateDriveFiles(isSilent) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const masterSheet = ss.getSheetByName('Master');
  const formSheet = ss.getSheetByName("Teacher's Feedback") || ss.getSheetByName('Form_Responses');
  const dbSheet = ss.getSheetByName('LJ_Database');
  if (!masterSheet || !formSheet || !dbSheet) return;

  const masterRows = masterSheet.getDataRange().getValues();
  const formRows = formSheet.getDataRange().getValues();
  const dbRows = dbSheet.getDataRange().getValues();
  const rootFolder = getOrCreateFolder_(DriveApp.getRootFolder(), CONFIG.ROOT_FOLDER_NAME);

  const masterMap = {};
  for (let i = 1; i < masterRows.length; i++) {
    const r = masterRows[i];
    const sid = String(r[0]).trim();
    if (!sid) continue;
    masterMap[sid] = {
      rowIdx: i + 1,
      studentId: sid,
      fullName: String(r[1]).trim(),
      email: String(r[2]).trim(),
      level: String(r[3]).trim(),
      program: String(r[4]).trim(),
      startDate: String(r[5]),
      currentWeek: Number(r[6]) || 0,
      totalWeek: Number(r[7]) || 24,
      fAttended: Number(r[8]) || 0,
      fRemain: Number(r[9]) || 0,
      fTotal: (Number(r[8]) || 0) + (Number(r[9]) || 0),
      cAttended: Number(r[10]) || 0,
      cRemain: Number(r[11]) || 0,
      cTotal: (Number(r[10]) || 0) + (Number(r[11]) || 0),
      appCompleted: Number(r[12]) || 0,
      appTarget: Number(r[13]) || 0,
      picEmail: String(r[14]).trim(),
      checkpoints: {}
    };
  }

  for (let i = 1; i < formRows.length; i++) {
    const f = formRows[i];
    const sid = String(f[2]).trim();
    const cp = String(f[3]).trim().toUpperCase();
    if (!masterMap[sid] || !cp) continue;
    masterMap[sid].checkpoints[cp] = {
      timestamp: String(f[0]),
      teacher: String(f[1]),
      cp: cp,
      fluency: Number(f[4]) || 0,
      coherence: Number(f[5]) || 0,
      vocabulary: Number(f[6]) || 0,
      grammar: Number(f[7]) || 0,
      pronunciation: Number(f[8]) || 0,
      strengths: String(f[9] || ''),
      improvements: String(f[10] || ''),
      recording: String(f[11] || '')
    };
  }

  const existingDbMap = {};
  for (let i = 1; i < dbRows.length; i++) {
    const repId = String(dbRows[i][0]).trim();
    if (repId) {
      existingDbMap[repId] = {
        rowIdx: i + 1,
        qcStatus: String(dbRows[i][6]) || 'Ready for QC',
        emailStatus: String(dbRows[i][11]) || 'Not Sent',
        zaloStatus: String(dbRows[i][12]) || 'Pending'
      };
    }
  }

  let webAppBaseUrl = CONFIG.WEB_APP_URL;
  try {
    const dynamicUrl = ScriptApp.getService().getUrl();
    if (dynamicUrl && dynamicUrl.indexOf('https://script.google.com') === 0) {
      webAppBaseUrl = dynamicUrl;
    }
  } catch (err) {}

  Object.keys(masterMap).forEach(sid => {
    const student = masterMap[sid];
    const cpKeys = Object.keys(student.checkpoints);
    if (cpKeys.length === 0) return;

    const studentFolder = getOrCreateFolder_(rootFolder, student.studentId + ' - ' + student.fullName);
    const folderUrl = studentFolder.getUrl();
    masterSheet.getRange(student.rowIdx, 16).setValue(folderUrl);

    cpKeys.forEach(cp => {
      const reportId = sid + '_' + cp;
      const fileName = sid + '_' + cp + '_Interactive_Report.html';
      const htmlContent = buildInteractiveReportHTML_(student, cp);
      const htmlFile = saveOrUpdateHtmlFile_(studentFolder, fileName, htmlContent);
      const driveFileUrl = htmlFile.getUrl();
      const interactiveWebUrl = webAppBaseUrl + '?id=' + encodeURIComponent(reportId);
      const cpData = student.checkpoints[cp];
      const cpTitle = cp === 'CP2' ? 'Progress Assessment (CP2)' : ('Checkpoint ' + cp);

      const zaloMsg =
        'Chào ' + student.fullName + ' ạ,\\n' +
        'Axcela xin gửi kết quả đánh giá định kỳ ' + cpTitle + ' (Tuần ' + student.currentWeek + '/' + student.totalWeek + ' · ' + student.level + ').\\n' +
        'Điểm sáng: ' + cpData.strengths + '\\n' +
        'Mục tiêu tiếp theo: ' + cpData.improvements;

      const existing = existingDbMap[reportId];
      const rowData = [
        reportId, student.studentId, student.fullName, student.email,
        student.level, cp, existing ? existing.qcStatus : 'Ready for QC',
        folderUrl, driveFileUrl, interactiveWebUrl, zaloMsg,
        existing ? existing.emailStatus : 'Not Sent',
        existing ? existing.zaloStatus : 'Pending'
      ];

      if (existing) {
        dbSheet.getRange(existing.rowIdx, 1, 1, rowData.length).setValues([rowData]);
      } else {
        dbSheet.appendRow(rowData);
      }
    });
  });

  if (!isSilent) {
    SpreadsheetApp.getUi().alert('Đã đồng bộ Form Responses, Folder Drive và File HTML thành công.');
  }
}

function sendApprovedEmails() {
  const res = sendEmailByApi_(null, CONFIG.WEB_APP_URL);
  SpreadsheetApp.getUi().alert('Đã gửi ' + res.sentCount + ' email báo cáo đã duyệt QC.');
}

function sendEmailByApi_(targetReportId, customFrontendUrl, targetReportIds, customOverrides) {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const dbSheet = ss.getSheetByName('LJ_Database');
  const rows = dbSheet.getDataRange().getValues();
  const fullData = getApiFullData_();
  const stMap = {};
  fullData.students.forEach(s => { stMap[s.studentId] = s; });

  const idSet = Array.isArray(targetReportIds) && targetReportIds.length > 0
    ? targetReportIds.reduce((acc, id) => { acc[String(id).trim()] = true; return acc; }, {})
    : null;
  const overrides = customOverrides || {};

  let sentCount = 0;
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    const reportId = String(r[0]).trim();
    if (targetReportId && reportId !== targetReportId) continue;
    if (idSet && !idSet[reportId]) continue;

    const studentId = String(r[1]).trim();
    const fullName = String(r[2]).trim();
    const email = String(r[3]).trim();
    const level = String(r[4]).trim();
    const cp = String(r[5]).trim();
    const qcStatus = String(r[6]).trim();
    const driveHtmlLink = String(r[8]).trim();
    const emailStatus = String(r[11]).trim();

    if (qcStatus !== 'Approved' || !email || (!targetReportId && !idSet && emailStatus.indexOf('SENT') === 0)) continue;

    const m = stMap[studentId] || { currentWeek: 0, totalWeek: 24, fAttended: 0, fTotal: 24, cAttended: 0, cTotal: 72, appCompleted: 0, appTarget: 320, picEmail: '' };
    const ov = overrides[reportId] || {};
    const toEmail = ov.toEmail || email;
    const ccList = Array.isArray(ov.ccEmails) && ov.ccEmails.length ? ov.ccEmails.filter(Boolean).join(',') : (m.picEmail || CONFIG.CC_DEFAULT);
    const baseUrl = (customFrontendUrl || CONFIG.WEB_APP_URL).replace(/\\/+$/, '');
    const webLink = ov.reportUrl || (baseUrl + '/axcela-report/' + encodeURIComponent(reportId.replace('_', '-')));
    const cpLabel = cp === 'CP2' ? 'Progress Assessment (CP2)' : ('Checkpoint (' + cp + ')');
    const subject = ov.subject || ('[Axcela Team] Báo cáo Learning Journey ' + cp + ' gửi ' + fullName);
    const introHtml = (ov.intro || ('Thân chào ' + fullName + ', Axcela team xin gửi báo cáo tiến độ ' + cpLabel + ' của mình.'))
      .replace(/\\n/g, '<br/>');
    const closingHtml = (ov.closing || 'Thân mến,<br/>Axcela team')
      .replace(/\\n/g, '<br/>');

    const signatureHtml =
      '<div style="margin-top:22px;padding-top:16px;border-top:1px solid #e2e8f0;font-size:13px;color:#334155;line-height:1.55;">' +
      '<p style="margin:0 0 8px;color:#0f172a;">Thank you and best regards,</p>' +
      '<div style="color:#94a3b8;font-family:monospace;margin:0 0 10px;">------------------------------</div>' +
      '<p style="margin:0 0 10px;font-weight:bold;color:#182D4D;font-size:14px;">Academic Team - Axcela Vietnam</p>' +
      '<div style="margin:0 0 12px;"><img src="https://axcelavietnam.com/wp-content/uploads/2024/02/logo.svg" alt="Axcela Vietnam" style="height:40px;width:auto;display:block;" /></div>' +
      '<div style="font-size:12px;color:#475569;line-height:1.6;">' +
      '<div><b>Address:</b> 14th Floor, HM Town Building, 412 Nguyen Thi Minh Khai Street, Ward 5, District 3, HCMC, VN</div>' +
      '<div><b>Mobile:</b> 0902 417 955</div>' +
      '<div><b>Email:</b> academicteam@axcelavietnam.com</div>' +
      '<div><b>Website:</b> <a href="https://www.axcelavietnam.com" target="_blank" style="color:#0284c7;text-decoration:none;">www.axcelavietnam.com</a></div>' +
      '<div><b>Facebook:</b> <a href="https://www.facebook.com/Axcelaenglish" target="_blank" style="color:#0284c7;text-decoration:none;">https://www.facebook.com/Axcelaenglish</a></div>' +
      '</div></div>';

    const htmlBody =
      '<div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden; background:#ffffff;">' +
      '<div style="background:#ffffff; border-bottom:1px solid #e2e8f0; padding:14px 24px;">' +
      '<img src="https://axcelavietnam.com/wp-content/uploads/2024/02/logo.svg" alt="Axcela Vietnam" style="height:40px;width:auto;display:block;" />' +
      '</div>' +
      '<div style="background: #182D4D; color: #ffffff; padding: 22px 24px;">' +
      '<div style="font-size: 11px; letter-spacing: 1px; text-transform: uppercase; color: #38bdf8; font-weight: bold;">AXCELA VIETNAM · CONFIDENCE FOR LIFE</div>' +
      '<h2 style="margin: 6px 0 0; font-size: 20px;">' + fullName + ' (' + studentId + ')</h2>' +
      '<p style="margin: 4px 0 0; font-size: 13px; color: #cbd5e1;">' + level + ' · ' + cpLabel + ' · Week ' + m.currentWeek + '/' + m.totalWeek + '</p>' +
      '</div><div style="padding: 24px; color: #1e293b; line-height: 1.6;">' +
      '<p>' + introHtml + '</p>' +
      '<p style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:8px;padding:12px;">Foundation: <b>' + m.fAttended + '/' + m.fTotal + '</b> · Coaching: <b>' + m.cAttended + '/' + m.cTotal + '</b> · App: <b>' + m.appCompleted + '/' + m.appTarget + '</b></p>' +
      '<p style="text-align: center; margin: 24px 0;"><a href="' + webLink + '" target="_blank" style="background: #0284c7; color: #ffffff; text-decoration: none; padding: 12px 24px; border-radius: 8px; font-weight: bold; display: inline-block;">Mở Hành Trình Học Tập Axcela</a></p>' +
      '<p>' + closingHtml + '</p>' +
      signatureHtml +
      '</div></div>';

    const attachments = [];
    const fileIdMatch = driveHtmlLink.match(/[-\\w]{25,}/);
    if (fileIdMatch) {
      try { attachments.push(DriveApp.getFileById(fileIdMatch[0]).getBlob()); } catch (e) {}
    }

    if (CONFIG.SEND_REAL_EMAIL) {
      MailApp.sendEmail({
        to: toEmail,
        cc: ccList,
        subject: subject,
        htmlBody: htmlBody,
        attachments: attachments
      });
    }

    const sentStamp = 'SENT (' + Utilities.formatDate(new Date(), 'GMT+7', 'dd/MM HH:mm') + ')';
    dbSheet.getRange(i + 1, 10).setValue(webLink);
    dbSheet.getRange(i + 1, 12).setValue(sentStamp);
    sentCount++;
  }
  return { sentCount: sentCount };
}

function getOrCreateFolder_(parentFolder, folderName) {
  const iter = parentFolder.getFoldersByName(folderName);
  if (iter.hasNext()) return iter.next();
  const folder = parentFolder.createFolder(folderName);
  try {
    folder.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {}
  return folder;
}

function saveOrUpdateHtmlFile_(folder, fileName, htmlContent) {
  const existing = folder.getFilesByName(fileName);
  while (existing.hasNext()) {
    existing.next().setTrashed(true);
  }
  const file = folder.createFile(fileName, htmlContent, MimeType.HTML);
  try {
    file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);
  } catch (e) {}
  return file;
}

function buildInteractiveReportHTML_(student, activeCp) {
  const cp = student.checkpoints[activeCp] || Object.values(student.checkpoints)[0] || {};
  return '<!DOCTYPE html><html><head><meta charset="UTF-8"><title>Axcela Report - ' +
    student.fullName + '</title></head><body style="font-family:sans-serif;background:#0f172a;color:#f8fafc;padding:32px;">' +
    '<h1>' + student.fullName + ' (' + student.studentId + ')</h1>' +
    '<p>' + student.level + ' · ' + activeCp + ' · Week ' + student.currentWeek + '/' + student.totalWeek + '</p>' +
    '<p>Fluency: ' + (cp.fluency || 0) + ' | Coherence: ' + (cp.coherence || 0) + ' | Vocabulary: ' + (cp.vocabulary || 0) + ' | Grammar: ' + (cp.grammar || 0) + ' | Pronunciation: ' + (cp.pronunciation || 0) + '</p>' +
    '<h3>Strengths</h3><p>' + (cp.strengths || '') + '</p>' +
    '<h3>Areas for Improvement</h3><p>' + (cp.improvements || '') + '</p>' +
    '</body></html>';
}

function getApiFullData_() {
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  const masterSheet = ss.getSheetByName('Master');
  const formSheet = ss.getSheetByName("Teacher's Feedback") || ss.getSheetByName('Form_Responses');
  const dbSheet = ss.getSheetByName('LJ_Database');
  if (!masterSheet || !formSheet || !dbSheet) return { students: [], reports: [] };

  const masterRows = masterSheet.getDataRange().getValues();
  const formRows = formSheet.getDataRange().getValues();
  const dbRows = dbSheet.getDataRange().getValues();

  const masterMap = {};
  for (let i = 1; i < masterRows.length; i++) {
    const r = masterRows[i];
    const sid = String(r[0]).trim();
    if (!sid) continue;
    masterMap[sid] = {
      studentId: sid,
      fullName: String(r[1]).trim(),
      email: String(r[2]).trim(),
      level: String(r[3]).trim(),
      program: String(r[4]).trim(),
      startDate: String(r[5]),
      currentWeek: Number(r[6]) || 0,
      totalWeek: Number(r[7]) || 24,
      fAttended: Number(r[8]) || 0,
      fRemain: Number(r[9]) || 0,
      fTotal: (Number(r[8]) || 0) + (Number(r[9]) || 0),
      cAttended: Number(r[10]) || 0,
      cRemain: Number(r[11]) || 0,
      cTotal: (Number(r[10]) || 0) + (Number(r[11]) || 0),
      appCompleted: Number(r[12]) || 0,
      appTarget: Number(r[13]) || 0,
      picEmail: String(r[14]).trim(),
      folderUrl: String(r[15] || ''),
      checkpoints: {}
    };
  }

  for (let i = 1; i < formRows.length; i++) {
    const f = formRows[i];
    const sid = String(f[2]).trim();
    const cp = String(f[3]).trim().toUpperCase();
    if (!masterMap[sid] || !cp) continue;
    masterMap[sid].checkpoints[cp] = {
      timestamp: String(f[0]),
      teacher: String(f[1]),
      cp: cp,
      fluency: Number(f[4]) || 0,
      coherence: Number(f[5]) || 0,
      vocabulary: Number(f[6]) || 0,
      grammar: Number(f[7]) || 0,
      pronunciation: Number(f[8]) || 0,
      strengths: String(f[9] || ''),
      improvements: String(f[10] || ''),
      recording: String(f[11] || '')
    };
  }

  const reports = [];
  for (let i = 1; i < dbRows.length; i++) {
    const r = dbRows[i];
    if (!r[0]) continue;
    reports.push({
      reportId: String(r[0]),
      studentId: String(r[1]),
      fullName: String(r[2]),
      email: String(r[3]),
      level: String(r[4]),
      checkpoint: String(r[5]),
      qcStatus: String(r[6]),
      folderLink: String(r[7]),
      driveHtmlLink: String(r[8]),
      webLink: String(r[9]),
      zaloMsg: String(r[10]),
      emailStatus: String(r[11]),
      zaloStatus: String(r[12])
    });
  }

  return { students: Object.values(masterMap), reports: reports };
}
`;
