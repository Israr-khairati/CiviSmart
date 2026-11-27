const asyncHandler = require('express-async-handler');
const fs = require('fs');
const path = require('path');
const axios = require('axios');

const Complaint = require('../models/Complaint');
const Counter = require('../models/Counter');
const AuditLog = require('../models/AuditLog');
const pythonManager = require('../utils/pythonManager');
const { safeUnlink, UPLOADS_DIR } = require('../middleware/uploadMiddleware');
const {
  handleChatQuery,
  verifyImageAuthenticityWithAI,
  genAI,
  fileToGenerativePart,
  GEMINI_MODEL,
} = require('../utils/aiPriority');
const logger = require('../utils/logger');

const VALID_CATEGORIES = ['Road', 'Electricity', 'Garbage', 'Sewage', 'Water Supply', 'Other Issue'];
const VALID_STATUSES = ['Pending', 'In Progress', 'Resolved'];
const VALID_PRIORITIES = ['Low', 'Medium', 'High'];

function parseValidCoordinate(raw, min, max) {
  if (raw === undefined || raw === null || raw === '') return null;
  const num = Number(raw);
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return num;
}

function sanitizePublicArea(address) {
  if (!address || typeof address !== 'string') return 'Municipal Zone';
  const parts = address
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length <= 1) return parts[0] || 'Municipal Zone';
  // Drop house/street specifics, keep locality/ward or city tail only
  return parts.slice(-2).join(', ');
}

const calculateDistance = (lat1, lon1, lat2, lon2) => {
  if (lat1 === null || lon1 === null || lat2 === null || lon2 === null) return Infinity;
  const R = 6371e3;
  const phi1 = (lat1 * Math.PI) / 180;
  const phi2 = (lat2 * Math.PI) / 180;
  const dPhi = ((lat2 - lat1) * Math.PI) / 180;
  const dLambda = ((lon2 - lon1) * Math.PI) / 180;

  const a =
    Math.sin(dPhi / 2) * Math.sin(dPhi / 2) +
    Math.cos(phi1) * Math.cos(phi2) * Math.sin(dLambda / 2) * Math.sin(dLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
};

const generateAIRecommendations = (category, priority, description = '') => {
  const recommendations = [];
  const descLower = description ? String(description).toLowerCase() : '';

  switch (category) {
    case 'Road':
      recommendations.push('Dispatch road inspection team to assess damage');
      if (priority === 'High') recommendations.push('Set up temporary safety barriers around the hazard');
      if (descLower.includes('pothole')) recommendations.push('Schedule asphalt patching work');
      break;
    case 'Electricity':
      recommendations.push('Assign a certified electrician for immediate inspection');
      if (descLower.includes('dark') || descLower.includes('lamp')) {
        recommendations.push('Check street light circuit breaker and bulb replacement');
      }
      if (priority === 'High') recommendations.push('Coordinate with power department for area-wide check');
      break;
    case 'Garbage':
      recommendations.push('Redirect nearest waste collection truck to the location');
      if (descLower.includes('smell') || descLower.includes('stink')) {
        recommendations.push('Apply disinfectant after waste removal');
      }
      recommendations.push('Check if community bins are undersized for the area');
      break;
    case 'Sewage':
      recommendations.push('Deploy sewage suction machine to clear blockage');
      recommendations.push('Inspect manhole covers and structural integrity of the drain');
      if (descLower.includes('overflow')) recommendations.push('Check for downstream blockages in the main line');
      break;
    case 'Water Supply':
      recommendations.push('Dispatch water supply maintenance team for inspection');
      recommendations.push('Check for pipeline leakage and valve faults');
      if (priority === 'High') {
        recommendations.push('Arrange immediate isolation of leakage and temporary water supply if needed');
      }
      break;
    default:
      recommendations.push('Assign field officer for manual verification');
      recommendations.push('Contact reporter for additional details if needed');
  }

  return recommendations;
};

const verifyAllCategories = async (imagePath, categories) => {
  if (!imagePath || !categories || categories.length === 0) return {};
  try {
    const absoluteImagePath = path.isAbsolute(imagePath)
      ? imagePath
      : path.join(__dirname, '..', imagePath);
    return await pythonManager.verifyImage(absoluteImagePath, categories);
  } catch (error) {
    logger.warn('Batch image verification failed', { error: error.message });
    return {};
  }
};

const verifyImageAuthenticity = async (imagePath, reportedCategory) => {
  if (!imagePath) {
    return { score: 0, is_authentic: false, relevance: 0, reason: 'No image provided' };
  }

  try {
    const absoluteImagePath = path.isAbsolute(imagePath)
      ? imagePath
      : path.join(__dirname, '..', imagePath);
    const categoriesToCheck = ['Road', 'Garbage', 'Sewage', 'Electricity', 'Water Supply'];

    // Fail closed if local ML worker errors instead of treating failed analysis as authentic
    const analysis = await pythonManager
      .analyzeImage(absoluteImagePath, categoriesToCheck)
      .catch((err) => {
        logger.warn('Local image worker unavailable during upload check', { error: err.message });
        return { scores: { relevance: 0 }, auth: { is_authentic: false, score: 0 } };
      });

    const localScores = analysis.scores || {};
    const localAuthResult = analysis.auth || { is_authentic: false, score: 0 };
    const localRelevance = localScores.relevance || 0;
    const kerasConfidence =
      reportedCategory && localScores[reportedCategory] ? localScores[reportedCategory] : 0;

    let maxConfidence = 0;
    let detectedCategory = null;
    for (const [cat, score] of Object.entries(localScores)) {
      if (VALID_CATEGORIES.includes(cat) && score > maxConfidence) {
        maxConfidence = score;
        detectedCategory = cat;
      }
    }

    const isConfident = kerasConfidence > 0.85 || maxConfidence > 0.85;
    const isLocalAuthentic = Boolean(localAuthResult.is_authentic) && localAuthResult.score > 0.6;
    const isRelevant = localRelevance > 0.75;

    if (isConfident && isLocalAuthentic && isRelevant) {
      return {
        score: localAuthResult.score,
        is_authentic: true,
        is_screenshot: false,
        relevance: localRelevance,
        category: detectedCategory || reportedCategory,
        reason: 'Verified by local high-confidence model',
        keras_confidence: maxConfidence,
        localScores,
        speed: 'fast',
      };
    }

    const aiResult = await verifyImageAuthenticityWithAI(absoluteImagePath);
    let finalRelevance = Math.max(aiResult.relevance || 0, localRelevance);
    let finalScore = (aiResult.score || 0) * 0.6 + (localAuthResult.score || 0) * 0.4;
    let isAuthentic =
      Boolean(aiResult.is_authentic || localAuthResult.is_authentic) && finalRelevance > 0.7;

    if (aiResult.api_failed) {
      finalRelevance = localRelevance;
      finalScore = localAuthResult.score || 0;
      isAuthentic = Boolean(localAuthResult.is_authentic) && finalRelevance > 0.7;
    }

    return {
      score: finalScore,
      is_authentic: isAuthentic,
      is_screenshot: Boolean(aiResult.is_screenshot),
      relevance: finalRelevance,
      category: aiResult.category || detectedCategory || reportedCategory,
      reason: aiResult.reason,
      keras_confidence: kerasConfidence,
      localScores,
      speed: 'full',
      priority: aiResult.priority,
      ai_reasoning: aiResult.ai_reasoning,
    };
  } catch (error) {
    logger.error('Two-stage verification error', { error: error.message });
    return { score: 0, is_authentic: false, relevance: 0, reason: 'Verification failed' };
  }
};

// @desc    Voice to complaint transcription using Gemini
// @route   POST /api/complaints/voice-transcribe
// @access  Private
const transcribeVoice = asyncHandler(async (req, res) => {
  if (!req.file) {
    res.status(400);
    throw new Error('No audio file provided');
  }

  try {
    if (!genAI) {
      return res.status(200).json({
        transcription: 'Voice transcription unavailable right now.',
        category: 'Other Issue',
        summary: 'Please type your description manually.',
      });
    }

    const model = genAI.getGenerativeModel({
      model: GEMINI_MODEL,
      generationConfig: { maxOutputTokens: 512 },
    });
    const audioData = fileToGenerativePart(req.file.path, req.file.mimetype);

    const prompt = `
      You are a civil complaint transcriber. Listen to this audio recording and:
      1. Transcribe the user's description of the issue.
      2. Detect the category (Road, Electricity, Garbage, Sewage, Water Supply, or Other Issue).
      3. Summarize the main complaint.
      Return ONLY a valid JSON object: {"transcription": "...", "category": "...", "summary": "..."}
    `;

    const result = await Promise.race([
      model.generateContent([prompt, audioData]),
      new Promise((_, reject) => setTimeout(() => reject(new Error('Voice transcription timeout')), 12000)),
    ]);
    const text = (await result.response).text();
    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const data = JSON.parse(jsonMatch ? jsonMatch[0] : text);

    const category = VALID_CATEGORIES.includes(data.category) ? data.category : 'Other Issue';
    return res.status(200).json({
      transcription: String(data.transcription || '').slice(0, 2000),
      category,
      summary: String(data.summary || '').slice(0, 400),
    });
  } catch (error) {
    logger.warn('Voice transcription fallback', { requestId: req.requestId, error: error.message });
    return res.status(200).json({
      transcription: 'Voice transcription unavailable right now.',
      category: 'Other Issue',
      summary: 'Please type your description manually.',
    });
  } finally {
    await safeUnlink(req.file?.path);
  }
});

// @desc    Get authenticated citizen's complaints (with optional pagination)
// @route   GET /api/complaints
// @access  Private
const getComplaints = asyncHandler(async (req, res) => {
  if (req.user.userType === 'officer' && !req.user.permissions?.canRead) {
    res.status(403);
    throw new Error('IAM Permission Denied: You do not have read access to complaints.');
  }

  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 200);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

  const complaints = await Complaint.find({ user: req.user._id })
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit);

  if (req.query.paginated === 'true') {
    const total = await Complaint.countDocuments({ user: req.user._id });
    return res.json({
      items: complaints,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  }

  res.status(200).json(complaints);
});

// @desc    Create new civic complaint
// @route   POST /api/complaints
// @access  Private
const createComplaint = asyncHandler(async (req, res) => {
  try {
    let { description, reRaisedFrom } = req.body || {};
    let address = req.body?.address ? String(req.body.address).trim() : '';
    let category = req.body?.category ? String(req.body.category).trim() : '';

    let latitude = parseValidCoordinate(req.body?.latitude, -90, 90);
    let longitude = parseValidCoordinate(req.body?.longitude, -180, 180);

    if ((req.body?.latitude || req.body?.longitude) && (latitude === null || longitude === null)) {
      res.status(400);
      throw new Error('Coordinates must be valid latitude (-90..90) and longitude (-180..180) numbers');
    }

    let reRaisedFromId = null;
    if (reRaisedFrom) {
      const originalComplaint = await Complaint.findById(reRaisedFrom);
      if (!originalComplaint) {
        res.status(400);
        throw new Error('Original complaint not found for re-raise');
      }

      if (originalComplaint.user.toString() !== req.user._id.toString()) {
        res.status(403);
        throw new Error('Not authorized to re-raise this complaint');
      }

      if (originalComplaint.status !== 'Resolved') {
        res.status(400);
        throw new Error('Only resolved complaints can be re-raised');
      }

      reRaisedFromId = originalComplaint._id;
      if (!category) category = originalComplaint.category;
      if (!address) address = originalComplaint.address;
      if (latitude === null && Number.isFinite(originalComplaint.location?.latitude)) {
        latitude = originalComplaint.location.latitude;
      }
      if (longitude === null && Number.isFinite(originalComplaint.location?.longitude)) {
        longitude = originalComplaint.location.longitude;
      }
    }

    if (!address && latitude === null) {
      res.status(400);
      throw new Error('Please provide either an address or valid map coordinates');
    }

    if (!req.file && (!description || !String(description).trim())) {
      res.status(400);
      throw new Error('Please upload a photograph or provide a description of the issue');
    }

    if (category && !VALID_CATEGORIES.includes(category)) {
      category = 'Other Issue';
    }

    // Reverse geocode only when valid numeric coords are present and address is generic
    if (
      latitude !== null &&
      longitude !== null &&
      (!address || address.startsWith('Map Location') || address.includes('('))
    ) {
      const fetchNominatimAddress = async (lat, lng) => {
        try {
          const response = await axios.get('https://nominatim.openstreetmap.org/reverse', {
            params: { format: 'json', lat, lon: lng, zoom: 18, addressdetails: 1 },
            headers: { 'User-Agent': 'CiviSmart-Gov/1.0' },
            timeout: 3500,
          });
          if (response.data && response.data.display_name) {
            return response.data.display_name;
          }
        } catch (err) {
          logger.warn('Nominatim reverse geocode fallback failed', { error: err.message });
        }
        return null;
      };

      try {
        const apiKey = process.env.GOOGLE_MAPS_API_KEY;
        if (apiKey) {
          const googleResponse = await axios.get('https://maps.googleapis.com/maps/api/geocode/json', {
            params: { latlng: `${latitude},${longitude}`, key: apiKey },
            timeout: 3500,
          });
          if (googleResponse.data.status === 'OK' && googleResponse.data.results[0]) {
            address = googleResponse.data.results[0].formatted_address;
          } else {
            const fallback = await fetchNominatimAddress(latitude, longitude);
            if (fallback) address = fallback;
          }
        } else {
          const fallback = await fetchNominatimAddress(latitude, longitude);
          if (fallback) address = fallback;
        }
      } catch (err) {
        const fallback = await fetchNominatimAddress(latitude, longitude);
        if (fallback) address = fallback;
      }
    }

    if (!address) {
      address = `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
    }

    // Only run geospatial duplicate lookup when valid numeric coords exist (never NaN queries)
    let duplicateFound = null;
    if (latitude !== null && longitude !== null) {
      const potentialDuplicates = await Complaint.find({
        status: { $in: ['Pending', 'In Progress'] },
        'location.latitude': { $gte: latitude - 0.002, $lte: latitude + 0.002 },
        'location.longitude': { $gte: longitude - 0.002, $lte: longitude + 0.002 },
      }).limit(5);

      for (const comp of potentialDuplicates) {
        const distance = calculateDistance(
          latitude,
          longitude,
          comp.location?.latitude ?? null,
          comp.location?.longitude ?? null
        );
        if (distance < 50) {
          duplicateFound = comp;
          break;
        }
      }
    }

    if (!category) category = 'Other Issue';
    const detectedLanguage = 'English';
    let priority = 'Medium';
    let aiReasoning = 'Default priority assigned.';
    let isVerified = true;
    let isAuthentic = false;
    let authenticityScore = 0;

    const categoriesNeedingVerification = ['Road', 'Garbage', 'Sewage', 'Electricity', 'Water Supply'];

    if (req.file) {
      const originalName = (req.file.originalname || '').toLowerCase();
      if (originalName.includes('screenshot') || originalName.includes('scrn') || originalName.includes('capture')) {
        res.status(400);
        throw new Error('Screenshots are not allowed. Please upload a real, original photo.');
      }

      const authResult = await verifyImageAuthenticity(req.file.path, category);
      isAuthentic = Boolean(authResult.is_authentic);
      authenticityScore = Number(authResult.score) || 0;
      const relevance = Number(authResult.relevance) || 0;
      const aiSuggestedCategory = authResult.category;

      if (authResult.priority && VALID_PRIORITIES.includes(authResult.priority)) {
        priority = authResult.priority;
        aiReasoning = authResult.ai_reasoning || aiReasoning;
      }

      if (authResult.is_screenshot) {
        res.status(400);
        throw new Error('Screenshots are not allowed. Please upload a real, original photo.');
      }

      const aiCategoryKey =
        typeof aiSuggestedCategory === 'string' ? aiSuggestedCategory.trim().toLowerCase() : '';
      const matchedCategory = aiCategoryKey
        ? VALID_CATEGORIES.find((c) => c.toLowerCase() === aiCategoryKey)
        : null;
      if (matchedCategory) {
        category = matchedCategory;
      }

      const scores =
        authResult.localScores || (await verifyAllCategories(req.file.path, categoriesNeedingVerification));

      if (relevance < 0.75) {
        res.status(400);
        throw new Error('Uploaded image does not appear relevant to a civic infrastructure issue.');
      }

      if (!isAuthentic || authenticityScore < 0.65) {
        res.status(400);
        throw new Error('Uploaded image failed authenticity checks. Please upload an original field photograph.');
      }

      let highestScore = 0;
      if (categoriesNeedingVerification.includes(category)) {
        let bestCategory = category;
        highestScore = -1;

        for (const cat of categoriesNeedingVerification) {
          const penaltyFactor = relevance < 0.8 ? Math.pow(relevance, 2) : relevance;
          const adjusted = (scores[cat] || 0) * penaltyFactor;
          if (adjusted > highestScore) {
            highestScore = adjusted;
            bestCategory = cat;
          }
        }

        if (bestCategory !== category && highestScore > 0.7) {
          category = bestCategory;
        } else {
          const threshold = category === 'Road' ? 0.6 : 0.7;
          if (relevance < 0.8 || highestScore < threshold) {
            isVerified = false;
          }
        }
      }

      if (!isVerified && (!isAuthentic || relevance < 0.8)) {
        res.status(400);
        throw new Error('Image validation failed. Please upload a clear original photo of the issue.');
      }

      if (highestScore > 0.98 && isAuthentic && priority === 'Medium') {
        priority = 'High';
        aiReasoning = 'High confidence from image analysis.';
      }
    }

    const year = new Date().getFullYear();
    const seq = await Counter.nextSequence(`complaint_${year}`);
    const complaintId = `CMP-${year}-${String(seq).padStart(5, '0')}`;

    const complaint = await Complaint.create({
      user: req.user._id,
      complaintId,
      category,
      description: description ? String(description).trim().slice(0, 2000) : undefined,
      address: address.slice(0, 400),
      location: {
        latitude,
        longitude,
      },
      priority,
      status: 'Pending',
      image: req.file ? `/api/complaints/media/${path.basename(req.file.path)}` : null,
      isVerified,
      isAuthentic,
      authenticityScore,
      isDuplicateOf: duplicateFound ? duplicateFound._id : null,
      reRaisedFrom: reRaisedFromId,
      aiPriorityReasoning: aiReasoning,
      aiRecommendations: generateAIRecommendations(category, priority, description),
      detectedLanguage,
    });

    return res.status(201).json(complaint);
  } catch (err) {
    if (req.file?.path) {
      await safeUnlink(req.file.path);
    }
    throw err;
  }
});

// @desc    Get sanitized nearby public summary (strictly non-PII)
// @route   GET /api/complaints/public
// @access  Private (Authenticated resident/staff portal summary with zero PII)
const getPublicComplaints = asyncHandler(async (req, res) => {
  const complaints = await Complaint.find({})
    .sort({ createdAt: -1 })
    .limit(5)
    .select('_id complaintId category priority status address createdAt');

  const sanitized = complaints.map((c) => ({
    _id: c._id,
    complaintId: c.complaintId,
    category: c.category,
    priority: c.priority,
    status: c.status,
    area: sanitizePublicArea(c.address),
    createdAt: c.createdAt,
  }));

  res.status(200).json(sanitized);
});

// @desc    Get complaints for Officer (department-scoped) or Admin (all)
// @route   GET /api/complaints/admin/all
// @access  Private/Officer or Admin
const getAllComplaints = asyncHandler(async (req, res) => {
  if (req.user.userType === 'officer' && !req.user.permissions?.canRead) {
    res.status(403);
    throw new Error('IAM Permission Denied: You do not have read access to view complaints.');
  }

  const query = {};
  const { startDate, endDate, status, category, priority } = req.query;

  if (startDate || endDate) {
    query.createdAt = {};
    if (startDate) {
      const start = new Date(startDate);
      if (Number.isNaN(start.getTime())) {
        res.status(400);
        throw new Error('Invalid startDate parameter');
      }
      query.createdAt.$gte = start;
    }
    if (endDate) {
      const end = new Date(endDate);
      if (Number.isNaN(end.getTime())) {
        res.status(400);
        throw new Error('Invalid endDate parameter');
      }
      end.setHours(23, 59, 59, 999);
      query.createdAt.$lte = end;
    }
  }

  if (status && VALID_STATUSES.includes(status)) query.status = status;
  if (priority && VALID_PRIORITIES.includes(priority)) query.priority = priority;

  if (req.user.userType === 'officer') {
    if (!req.user.department || req.user.department === 'None') {
      res.status(403);
      throw new Error('Officer has no assigned department');
    }
    query.category = req.user.department;
  } else if (req.user.userType === 'admin') {
    if (category && VALID_CATEGORIES.includes(category)) {
      query.category = category;
    }
  } else {
    res.status(403);
    throw new Error('Not authorized to view administrative complaints');
  }

  const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 100, 1), 200);
  const page = Math.max(parseInt(req.query.page, 10) || 1, 1);

  const complaints = await Complaint.find(query)
    .sort({ createdAt: -1 })
    .skip((page - 1) * limit)
    .limit(limit)
    .populate('user', 'name citizenId mobileNumber');

  if (req.query.paginated === 'true') {
    const total = await Complaint.countDocuments(query);
    return res.status(200).json({
      items: complaints,
      total,
      page,
      totalPages: Math.max(1, Math.ceil(total / limit)),
    });
  }

  res.status(200).json(complaints);
});

// @desc    Update complaint status / priority (strict officer department check)
// @route   PUT /api/complaints/:id/status
// @access  Private/Officer or Admin
const updateComplaintStatus = asyncHandler(async (req, res) => {
  const { status, priority } = req.body || {};

  if (status !== undefined && !VALID_STATUSES.includes(status)) {
    await safeUnlink(req.file?.path);
    res.status(400);
    throw new Error('Invalid complaint status');
  }

  if (priority !== undefined && !VALID_PRIORITIES.includes(priority)) {
    await safeUnlink(req.file?.path);
    res.status(400);
    throw new Error('Invalid complaint priority');
  }

  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) {
    await safeUnlink(req.file?.path);
    res.status(404);
    throw new Error('Complaint not found');
  }

  if (req.user.userType === 'officer') {
    if (!req.user.permissions?.canWrite) {
      await safeUnlink(req.file?.path);
      res.status(403);
      throw new Error('IAM Permission Denied: You do not have write access.');
    }
    if (!req.user.department || req.user.department === 'None' || complaint.category !== req.user.department) {
      await safeUnlink(req.file?.path);
      res.status(403);
      throw new Error('Not authorized to modify complaints outside your assigned department');
    }
  } else if (req.user.userType !== 'admin') {
    await safeUnlink(req.file?.path);
    res.status(403);
    throw new Error('Not authorized');
  }

  if (status === 'Resolved') {
    if (!req.file && !complaint.resolvedImage) {
      res.status(400);
      throw new Error('Resolution picture is required to mark a complaint as Resolved.');
    }
    if (req.file) {
      complaint.resolvedImage = `/api/complaints/media/${path.basename(req.file.path)}`;
    }
  } else if (req.file) {
    await safeUnlink(req.file.path);
  }

  if (status) complaint.status = status;
  if (priority) complaint.priority = priority;

  const updatedComplaint = await complaint.save();

  await AuditLog.record({
    actorId: req.user._id,
    actorRole: req.user.userType,
    action: 'COMPLAINT_STATUS_UPDATED',
    targetType: 'Complaint',
    targetId: complaint._id.toString(),
    details: { complaintId: complaint.complaintId, status: updatedComplaint.status, priority: updatedComplaint.priority },
    ipAddress: req.ip || null,
    requestId: req.requestId || null,
  });

  const io = req.app.get('socketio');
  if (io) {
    io.to(complaint.user.toString()).emit('notification', {
      type: 'STATUS_UPDATE',
      title: 'Complaint Update',
      message: `Your complaint #${complaint.complaintId} status has been changed to "${updatedComplaint.status}".`,
      complaintId: complaint._id,
      status: updatedComplaint.status,
      timestamp: new Date(),
    });
  }

  res.json(updatedComplaint);
});

// @desc    Delete complaint (strict officer department check & media cleanup)
// @route   DELETE /api/complaints/:id
// @access  Private/Officer or Admin
const deleteComplaint = asyncHandler(async (req, res) => {
  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) {
    res.status(404);
    throw new Error('Complaint not found');
  }

  if (req.user.userType === 'officer') {
    if (!req.user.permissions?.canDelete) {
      res.status(403);
      throw new Error('IAM Permission Denied: You do not have delete access.');
    }
    if (!req.user.department || req.user.department === 'None' || complaint.category !== req.user.department) {
      res.status(403);
      throw new Error('Not authorized to delete complaints outside your assigned department');
    }
  } else if (req.user.userType !== 'admin') {
    res.status(403);
    throw new Error('Not authorized. Only admins or authorized officers can delete complaints.');
  }

  if (complaint.image) {
    await safeUnlink(path.join(UPLOADS_DIR, path.basename(complaint.image)));
  }
  if (complaint.resolvedImage) {
    await safeUnlink(path.join(UPLOADS_DIR, path.basename(complaint.resolvedImage)));
  }

  await complaint.deleteOne();

  await AuditLog.record({
    actorId: req.user._id,
    actorRole: req.user.userType,
    action: 'COMPLAINT_DELETED',
    targetType: 'Complaint',
    targetId: req.params.id,
    details: { complaintId: complaint.complaintId, category: complaint.category },
    ipAddress: req.ip || null,
    requestId: req.requestId || null,
  });

  res.status(200).json({ message: 'Complaint removed successfully' });
});

// @desc    Submit citizen feedback for a resolved complaint
// @route   POST /api/complaints/:id/feedback
// @access  Private
const submitFeedback = asyncHandler(async (req, res) => {
  const rawRating = req.body?.rating;
  const rating = Number(rawRating);
  const comment = req.body?.comment ? String(req.body.comment).trim().slice(0, 1000) : '';

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    res.status(400);
    throw new Error('Rating must be a whole number between 1 and 5');
  }

  const complaint = await Complaint.findById(req.params.id);
  if (!complaint) {
    res.status(404);
    throw new Error('Complaint not found');
  }

  if (complaint.user.toString() !== req.user._id.toString()) {
    res.status(403);
    throw new Error('Not authorized to submit feedback for this complaint');
  }

  if (complaint.status !== 'Resolved') {
    res.status(400);
    throw new Error('Feedback can only be given for resolved complaints');
  }

  if (complaint.feedback?.rating) {
    res.status(400);
    throw new Error('Feedback has already been submitted for this complaint');
  }

  complaint.feedback = {
    rating,
    comment,
    submittedAt: new Date(),
  };

  const updatedComplaint = await complaint.save();
  res.status(200).json(updatedComplaint);
});

// @desc    Get bounded clusters of complaints for hotspot analysis
// @route   GET /api/complaints/hotspots
// @access  Private/Officer or Admin
const getComplaintHotspots = asyncHandler(async (req, res) => {
  if (req.user.userType === 'officer' && !req.user.permissions?.canRead) {
    res.status(403);
    throw new Error('IAM Permission Denied');
  }

  const query = {
    status: { $ne: 'Resolved' },
    'location.latitude': { $ne: null },
    'location.longitude': { $ne: null },
  };
  if (req.user.userType === 'officer') {
    if (!req.user.department || req.user.department === 'None') {
      res.status(403);
      throw new Error('Officer has no assigned department');
    }
    query.category = req.user.department;
  }

  const complaints = await Complaint.find(query)
    .sort({ createdAt: -1 })
    .limit(500)
    .select('complaintId category location');

  const hotspots = [];
  const visited = new Set();
  const CLUSTER_RADIUS_METERS = 500;

  for (let i = 0; i < complaints.length; i++) {
    if (visited.has(complaints[i]._id.toString())) continue;
    const lat1 = complaints[i].location?.latitude;
    const lon1 = complaints[i].location?.longitude;
    if (!Number.isFinite(lat1) || !Number.isFinite(lon1)) continue;

    const cluster = [complaints[i]];
    visited.add(complaints[i]._id.toString());

    for (let j = i + 1; j < complaints.length; j++) {
      if (visited.has(complaints[j]._id.toString())) continue;
      const lat2 = complaints[j].location?.latitude;
      const lon2 = complaints[j].location?.longitude;
      if (!Number.isFinite(lat2) || !Number.isFinite(lon2)) continue;

      if (calculateDistance(lat1, lon1, lat2, lon2) < CLUSTER_RADIUS_METERS) {
        cluster.push(complaints[j]);
        visited.add(complaints[j]._id.toString());
      }
    }

    if (cluster.length >= 2) {
      const avgLat = cluster.reduce((sum, c) => sum + c.location.latitude, 0) / cluster.length;
      const avgLng = cluster.reduce((sum, c) => sum + c.location.longitude, 0) / cluster.length;
      const categoryCounts = {};
      cluster.forEach((c) => {
        categoryCounts[c.category] = (categoryCounts[c.category] || 0) + 1;
      });

      hotspots.push({
        center: { latitude: avgLat, longitude: avgLng },
        count: cluster.length,
        categories: categoryCounts,
        complaints: cluster.map((c) => c.complaintId),
      });
    }
  }

  res.status(200).json(hotspots.sort((a, b) => b.count - a.count));
});

// @desc    Serve complaint or resolution images only to authorized users
// @route   GET /api/complaints/media/:filename
// @access  Private (Owner, matching Officer department, or Admin)
const getComplaintMedia = asyncHandler(async (req, res) => {
  const filename = req.params.filename;
  if (!filename || !/^[A-Za-z0-9._-]+$/.test(filename)) {
    res.status(400);
    throw new Error('Invalid media filename');
  }

  const filePath = path.join(UPLOADS_DIR, filename);
  if (!filePath.startsWith(UPLOADS_DIR + path.sep) || !fs.existsSync(filePath)) {
    res.status(404);
    throw new Error('Media file not found');
  }

  const mediaUrl = `/api/complaints/media/${filename}`;
  const legacyUrl = `/uploads/${filename}`;
  const complaint = await Complaint.findOne({
    $or: [{ image: mediaUrl }, { resolvedImage: mediaUrl }, { image: legacyUrl }, { resolvedImage: legacyUrl }],
  }).select('user category');

  if (!complaint) {
    res.status(404);
    throw new Error('Associated complaint not found');
  }

  const isOwner = complaint.user.toString() === req.user._id.toString();
  const isAdmin = req.user.userType === 'admin';
  const isDeptOfficer =
    req.user.userType === 'officer' &&
    req.user.permissions?.canRead !== false &&
    complaint.category === req.user.department;

  if (!isOwner && !isAdmin && !isDeptOfficer) {
    res.status(403);
    throw new Error('Not authorized to access this file');
  }

  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Cache-Control', 'private, max-age=3600');
  res.sendFile(filePath);
});

module.exports = {
  getComplaints,
  createComplaint,
  getPublicComplaints,
  getAllComplaints,
  updateComplaintStatus,
  deleteComplaint,
  getComplaintHotspots,
  submitFeedback,
  transcribeVoice,
  getComplaintMedia,
  sanitizePublicArea,
  parseValidCoordinate,
};
