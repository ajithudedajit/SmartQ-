'use strict';

const express = require('express');
const router = express.Router();
const classroom = require('../services/classroomService');
const { verifyFirebaseToken, requireTeacher, requireStudent } = require('../middleware/authMiddleware');

router.use(verifyFirebaseToken);

function classroomResponse(operation, { missing, errorStatus = 400 } = {}) {
  return async (req, res) => {
    try {
      const data = await operation(req);
      if (missing && !data) return res.status(404).json({ error: missing });
      if (data?.expired) return res.status(409).json({ error: 'The quiz time limit has expired. Start again to retake it.' });
      return res.json({ success: true, ...data });
    } catch (error) {
      if (error.status || errorStatus === 500) console.error('[classroom]', error.message);
      return res.status(error.status || errorStatus).json({ error: error.message });
    }
  };
}

router.get('/teacher/overview', requireTeacher, classroomResponse(
  req => classroom.getTeacherOverview(req.user.uid), { errorStatus: 500 },
));
router.post('/notes/share', requireTeacher, classroomResponse(
  async req => ({ sharedNote: await classroom.shareNotes(req.user, req.body) }),
));
router.delete('/notes/:id', requireTeacher, classroomResponse(
  req => classroom.deleteSharedNotes(req.params.id, req.user.uid), { missing: 'Shared notes package not found.' },
));
router.post('/papers/share', requireTeacher, classroomResponse(
  async req => ({ sharedPaper: await classroom.sharePaper(req.user, req.body) }),
));
router.delete('/papers/:id', requireTeacher, classroomResponse(
  req => classroom.deleteSharedPaper(req.params.id, req.user.uid), { missing: 'Shared question paper not found.' },
));
router.post('/quizzes', requireTeacher, classroomResponse(
  async req => ({ quiz: await classroom.createQuiz(req.user, req.body) }),
));
router.patch('/quizzes/:id', requireTeacher, classroomResponse(async req => {
  const quiz = await classroom.updateQuiz(req.params.id, req.body, req.user.uid);
  return quiz && { quiz };
}, { missing: 'Quiz not found.' }));
router.delete('/quizzes/:id', requireTeacher, classroomResponse(
  req => classroom.deleteQuiz(req.params.id, req.user.uid), { missing: 'Quiz not found.' },
));
router.get('/quizzes/:id/submissions', requireTeacher, classroomResponse(
  req => classroom.getQuizSubmissions(req.params.id, req.user.uid), { missing: 'Quiz not found.', errorStatus: 500 },
));
router.post('/student/join', requireStudent, classroomResponse(
  req => classroom.joinClassroom(req.user, req.body?.inviteCode),
));
router.get('/student/feed', requireStudent, classroomResponse(
  req => classroom.getStudentFeed(req.user), { errorStatus: 500 },
));
router.post('/quizzes/:id/start', requireStudent, classroomResponse(
  async req => ({ attempt: await classroom.startQuizAttempt(req.user, req.params.id) }),
));
router.post('/quizzes/:id/submit', requireStudent, classroomResponse(async req => {
  const submission = await classroom.submitQuizAttempt(req.user, req.params.id, req.body);
  return submission.expired ? submission : { submission };
}));

module.exports = router;
