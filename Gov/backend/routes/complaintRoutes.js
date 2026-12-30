const express = require('express');
const { rateLimit } = require('express-rate-limit');
const router = express.Router();
const {
  getComplaints,
  createComplaint,
  getPublicComplaints,
  getAllComplaints,
  updateComplaintStatus,
  updateComplaintCategory,
  deleteComplaint,
  getComplaintHotspots,
  getComplaintMap,
  submitFeedback,
  transcribeVoice,
  getComplaintMedia,
} = require('../controllers/complaintController');
const { protect, officer, admin } = require('../middleware/authMiddleware');
const {
  uploadImage,
  uploadAudio,
  validateUploadedImage,
  validateUploadedAudio,
} = require('../middleware/uploadMiddleware');

const complaintCreateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: 'Upload rate limit exceeded. Please wait before submitting again.' },
});

router
  .route('/')
  .get(protect, getComplaints)
  .post(protect, complaintCreateLimiter, uploadImage.single('image'), validateUploadedImage, createComplaint);

router.route('/public').get(protect, getPublicComplaints);
router.route('/media/:filename').get(protect, getComplaintMedia);
router.route('/admin/map').get(protect, officer, getComplaintMap);
router.route('/admin/all').get(protect, officer, getAllComplaints);
router
  .route('/voice-transcribe')
  .post(protect, complaintCreateLimiter, uploadAudio.single('audio'), validateUploadedAudio, transcribeVoice);
router.route('/hotspots').get(protect, officer, getComplaintHotspots);
router
  .route('/:id/status')
  .put(protect, officer, uploadImage.single('resolvedImage'), validateUploadedImage, updateComplaintStatus);
router.route('/:id/category').put(protect, admin, updateComplaintCategory);
router.route('/:id/feedback').post(protect, submitFeedback);
router.route('/:id').delete(protect, officer, deleteComplaint);

module.exports = router;
