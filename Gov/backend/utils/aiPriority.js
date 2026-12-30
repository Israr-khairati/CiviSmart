const { GoogleGenerativeAI } = require('@google/generative-ai');
const dotenv = require('dotenv');
const fs = require('fs');
const path = require('path');
const natural = require('natural');
const mongoose = require('mongoose');
const Quota = require('../models/Quota');
const logger = require('./logger');

dotenv.config();

const AI_TIMEOUT_MS = parseInt(process.env.AI_TIMEOUT_MS, 10) || 12000;

let nlpDataset = { keywords: {} };
try {
  const datasetPath = path.join(__dirname, '..', 'nlp_dataset.json');
  if (fs.existsSync(datasetPath)) {
    nlpDataset = JSON.parse(fs.readFileSync(datasetPath, 'utf8'));
  }
} catch (error) {
  logger.warn('Failed to load nlp_dataset.json', { error: error.message });
}

function escapeRegExp(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

const preprocessQuery = (query) => {
  if (!query) return '';
  let correctedQuery = String(query).toLowerCase();

  Object.entries(nlpDataset.keywords || {}).forEach(([correctWord, misspellings]) => {
    if (!Array.isArray(misspellings)) return;
    misspellings.forEach((misspelling) => {
      if (!misspelling) return;
      const regex = new RegExp(`\\b${escapeRegExp(misspelling)}\\b`, 'gi');
      correctedQuery = correctedQuery.replace(regex, correctWord);
    });
  });

  return correctedQuery;
};

const geminiKey = process.env.GEMINI_API_KEY;
const genAI = geminiKey ? new GoogleGenerativeAI(geminiKey) : null;
const GEMINI_MODEL = process.env.GEMINI_MODEL || 'gemini-2.5-flash';

const _getModelCandidates = () => {
  const candidates = [
    process.env.GEMINI_MODEL,
    'gemini-2.5-flash',
    'gemini-2.0-flash',
    'gemini-1.5-flash-latest',
  ].filter(Boolean);
  return [...new Set(candidates)];
};

const _shouldTryAnotherModel = (error) => {
  const msg = error && error.message ? String(error.message) : '';
  return msg.includes('404') || msg.includes('not found') || msg.includes('models/');
};

const DAY_MS = 24 * 60 * 60 * 1000;

/** Count one paid Gemini request. Throws once GEMINI_DAILY_LIMIT is reached, so callers use their fallback. */
async function spendGeminiRequest() {
  const limit = parseInt(process.env.GEMINI_DAILY_LIMIT, 10) || 1000;
  if ((await Quota.hit('gemini', DAY_MS)) > limit) throw new Error('Daily Gemini limit reached');
}

function withTimeout(promise, ms = AI_TIMEOUT_MS, label = 'AI request') {
  return Promise.race([
    promise,
    new Promise((_, reject) => setTimeout(() => reject(new Error(`${label} timed out after ${ms}ms`)), ms)),
  ]);
}

function fileToGenerativePart(filePath, mimeType) {
  return {
    inlineData: {
      data: Buffer.from(fs.readFileSync(filePath)).toString('base64'),
      mimeType,
    },
  };
}

const evaluatePriorityWithAI = async (imagePath, category) => {
  const getLocalPriorityFallback = (cat) => {
    switch (cat) {
      case 'Electricity':
      case 'Sewage':
        return { priority: 'High', reasoning: 'Potentially hazardous category, assigned High priority.' };
      case 'Road':
      case 'Water Supply':
      case 'Garbage':
      default:
        return { priority: 'Medium', reasoning: 'Assigned Medium priority via local triage rules.' };
    }
  };

  try {
    if (!genAI) {
      return getLocalPriorityFallback(category);
    }

    if (!imagePath || !fs.existsSync(imagePath)) {
      return {
        priority: 'Medium',
        reasoning: 'No image provided for visual evaluation, defaulted to Medium.',
      };
    }

    const ext = path.extname(imagePath).toLowerCase();
    const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
    const visualPart = fileToGenerativePart(imagePath, mimeType);
    const prompt = `
      You are an expert civil service dispatcher. Evaluate the severity of a citizen complaint photo.
      Complaint Category: ${String(category || 'Other Issue').slice(0, 40)}
      Criteria: "High" (immediate safety/hazard), "Medium" (significant service disruption), "Low" (minor cosmetic issue).
      Return ONLY JSON: {"priority": "High"|"Medium"|"Low", "reasoning": "1 sentence explanation"}
    `;

    let lastError = null;
    let text = '';
    for (const modelName of _getModelCandidates()) {
      try {
        await spendGeminiRequest();
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: { maxOutputTokens: 256 },
        });
        const result = await withTimeout(
          model.generateContent([prompt, visualPart]),
          AI_TIMEOUT_MS,
          'Gemini priority'
        );
        text = (await result.response).text();
        lastError = null;
        break;
      } catch (e) {
        lastError = e;
        if (_shouldTryAnotherModel(e)) continue;
        throw e;
      }
    }
    if (lastError) throw lastError;

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const evaluation = JSON.parse(jsonMatch ? jsonMatch[0] : text);
    const priority = ['High', 'Medium', 'Low'].includes(evaluation.priority)
      ? evaluation.priority
      : 'Medium';

    return {
      priority,
      reasoning: String(evaluation.reasoning || 'Standard visual evaluation.').slice(0, 300),
    };
  } catch (error) {
    logger.warn('Gemini priority evaluation fallback', { error: error.message });
    return getLocalPriorityFallback(category);
  }
};

const verifyImageAuthenticityWithAI = async (imagePath) => {
  try {
    if (!genAI) {
      return {
        is_authentic: false,
        is_screenshot: false,
        score: 0,
        relevance: 0,
        priority: 'Medium',
        ai_reasoning: 'External AI verification unavailable; relying on local verification.',
        reason: 'External AI verification unavailable; relying on local verification.',
        api_failed: true,
      };
    }

    if (!imagePath || !fs.existsSync(imagePath)) {
      return { is_authentic: false, score: 0, relevance: 0, reason: 'No image provided.' };
    }

    const ext = path.extname(imagePath).toLowerCase();
    const mimeType = ext === '.png' ? 'image/png' : 'image/jpeg';
    const visualPart = fileToGenerativePart(imagePath, mimeType);
    const prompt = `
      AI auditor for CiviSmart. Analyze this image for civic infrastructure issues (potholes, garbage, sewage leaks, streetlights, water supply).
      Rules:
      1. is_screenshot: true if UI borders/phone screen visible.
      2. is_authentic: false if screenshot/synthetic/manipulated.
      3. relevance: 0.0-1.0 (low for unrelated indoor scenes, pets, selfies).
      4. category: one of [Road, Electricity, Garbage, Sewage, Water Supply, Other Issue].
      5. priority: "High", "Medium", or "Low".
      6. priority_reasoning: short 1-sentence reason.
      JSON ONLY: {"is_authentic":bool, "is_screenshot":bool, "authenticity_score":num, "relevance_score":num, "category":"str", "priority":"str", "priority_reasoning":"str", "reason":str}
    `;

    let lastError = null;
    let text = '';
    for (const modelName of _getModelCandidates()) {
      try {
        await spendGeminiRequest();
        const model = genAI.getGenerativeModel({
          model: modelName,
          generationConfig: { maxOutputTokens: 384 },
        });
        const result = await withTimeout(
          model.generateContent([prompt, visualPart]),
          AI_TIMEOUT_MS,
          'Gemini vision audit'
        );
        text = (await result.response).text();
        lastError = null;
        break;
      } catch (e) {
        lastError = e;
        if (_shouldTryAnotherModel(e)) continue;
        throw e;
      }
    }
    if (lastError) throw lastError;

    const jsonMatch = text.match(/\{[\s\S]*\}/);
    const evaluation = JSON.parse(jsonMatch ? jsonMatch[0] : text);
    const priority = ['High', 'Medium', 'Low'].includes(evaluation.priority)
      ? evaluation.priority
      : 'Medium';

    // An incomplete reply is not a failed check; let the caller treat it as unavailable
    if (![evaluation.authenticity_score, evaluation.relevance_score].every(Number.isFinite)) {
      throw new Error('Gemini reply is missing its scores');
    }

    return {
      is_authentic: Boolean(evaluation.is_authentic),
      is_screenshot: Boolean(evaluation.is_screenshot),
      score: Number(evaluation.authenticity_score) || 0,
      relevance: Number(evaluation.relevance_score) || 0,
      category: evaluation.category,
      reason: String(evaluation.reason || ''),
      priority,
      ai_reasoning: String(
        evaluation.priority_reasoning || evaluation.reason || 'Standard visual evaluation.'
      ).slice(0, 300),
    };
  } catch (error) {
    logger.warn('Gemini image verification fallback', { error: error.message });
    return {
      is_authentic: false,
      is_screenshot: false,
      score: 0,
      relevance: 0,
      priority: 'Medium',
      ai_reasoning: 'External AI verification unavailable; relying on local verification.',
      reason: 'External AI verification unavailable; relying on local verification.',
      api_failed: true,
    };
  }
};

let chatbotClassifier;
const modelPath = path.join(__dirname, 'chatbot_model.json');
try {
  if (fs.existsSync(modelPath)) {
    natural.BayesClassifier.load(modelPath, null, (err, classifier) => {
      if (!err) chatbotClassifier = classifier;
    });
  }
} catch (_err) {
  // Ignore preload issue if optional file absent
}

const handleChatQuery = async (query, context = '', verifiedUserId = null, onChunk = null) => {
  const correctedQuery = preprocessQuery(query);
  const lowerQuery = correctedQuery.toLowerCase();
  let responseText = '';

  const isStatusCheck =
    (lowerQuery.includes('status') ||
      lowerQuery.includes('track') ||
      lowerQuery.includes('check') ||
      lowerQuery.includes('recent')) &&
    !lowerQuery.includes('profile') &&
    !lowerQuery.includes('account') &&
    !lowerQuery.includes('language') &&
    !lowerQuery.includes('password') &&
    !lowerQuery.includes('login') &&
    !lowerQuery.includes('help');

  if (verifiedUserId && mongoose.isValidObjectId(verifiedUserId) && isStatusCheck) {
    try {
      const Complaint = require('../models/Complaint');
      const userComplaints = await Complaint.find({ user: verifiedUserId })
        .sort({ createdAt: -1 })
        .limit(1);
      if (userComplaints.length > 0) {
        const last = userComplaints[0];
        responseText = `Your most recent report (#${last.complaintId}) for ${last.category} is currently **${last.status}**. Open **My reports** for full timeline and evidence.`;
        if (onChunk) onChunk(responseText);
        return responseText;
      }
    } catch (err) {
      logger.warn('Error fetching verified user context in chat', { error: err.message });
    }
  }

  try {
    const pythonManager = require('./pythonManager');
    const localResponse = await pythonManager.handleNLPQuery(correctedQuery, context);
    if (localResponse && !localResponse.includes('unavailable') && !localResponse.includes("couldn't process")) {
      if (onChunk) onChunk(localResponse);
      return localResponse;
    }
  } catch (_error) {
    // Fall back silently to Naive Bayes
  }

  if (chatbotClassifier) {
    const intent = chatbotClassifier.classify(lowerQuery);
    const intentResponses = {
      greetings: "**Hello.** I'm **CiviBot**, your CiviSmart assistant. Ask me about filing a report, checking status, or department workflows.",
      tech_info: 'CiviSmart verifies submitted photos for authenticity and relevance, assigns triage priority, and routes reports to the matching municipal department.',
      report_issue: "**To submit a report:**\n1. Open **New report**.\n2. Enter a street address or drop a pin on the map.\n3. Upload an original photo (**JPG/PNG up to 5 MB**) and submit.",
      track_status: '**Track status:** Open **My reports** in your portal to follow status updates (**Pending**, **In Progress**, **Resolved**) and resolution evidence.',
      category_road: '**Road Issue:** Submit a clear street photo under **New report** to route potholes or pavement damage to Road Engineering.',
      category_garbage: '**Garbage Issue:** Upload a photo of waste buildup under **New report** for Sanitation pickup routing.',
      category_sewage: '**Sewage Issue:** Report drainage blockages or overflows with a clear photo so crews can be dispatched quickly.',
      category_electricity: '**Electricity Issue:** Report hazardous wiring or failed streetlights via **New report** so hazards receive High Priority.',
      portal_notifications: '**Alerts:** Check the **Alerts** tab to review real-time status changes from municipal officers.',
      portal_features: '**Portal features:** Submit photo+GPS reports, track live status, review officer repair evidence, rate resolved dockets, and manage your profile.',
      login_register: '**Sign in / Register:**\n- **Citizens** register using a 12-digit Aadhaar number and verified 10-digit mobile OTP.\n- **Forgot password?** Use the **Forgot password** option on the sign-in form.',
      map_help: '**Map Help:** Search an address or drag the marker directly on the map. You can also click **Use current GPS** when location permission is enabled.',
      upload_rules: '**Upload Rules:**\n- **Format:** JPG or PNG only (`<= 5 MB`).\n- **Content:** Original outdoor photo of the civic issue (no screenshots).',
      image_authenticity: '**Image Rejected?** Ensure your upload is a clear, original camera photograph (not a screenshot) of the civic issue.',
      duplicate_detection: '**Duplicate Detection:** Nearby active reports within 50 meters of the same spot are automatically linked to avoid duplicate tickets.',
      priority_info: '**Priority Levels:** Issues are triaged as **Low**, **Medium**, or **High** based on severity and safety risk.',
      resolution_process: '**Resolution Process:** Officers move reports from **Pending** to **In Progress** and attach a completion photograph before marking **Resolved**.',
      feedback_help: '**Rate Resolution:** Once a report is **Resolved**, open it in **My reports** and click **Rate resolution**.',
      reraise_issue: '**Re-raise Issue:** If a resolved issue recurs, open the resolved report and select **Re-raise issue** with a fresh photo.',
      admin_analytics: '**Admin Analytics:** Administrators can track department backlog, resolution rates, and audit logs inside the operations dashboard.',
      officer_workflow: '**Officer Workflow:** Officers review complaints assigned to their department, start field progress, and upload completion evidence to close tickets.',
      language_help: '**Language:** Use the language switcher to switch between **English**, **Hindi**, and **Kannada**.',
      troubleshooting: '**Troubleshooting:** Verify network connectivity, ensure your upload is a valid JPG/PNG under 5 MB, or sign out and sign in again.',
      security_privacy: '**Privacy & Security:** Aadhaar numbers are hashed with a keyed cryptographic digest (only the last 4 digits are displayed), sessions use protected cookies, and uploaded evidence is restricted to authorized users. View `/privacy` for details.',
      contact_support: '**Support:** Use your municipal portal **Alerts** and **Help** resources or contact your local municipal ward desk for assistance.',
      thanks: "You're welcome. Let me know if you need help with anything else in CiviSmart.",
      out_of_scope: 'I can help with filing civic reports, tracking dockets, uploading photographs, map pins, and managing your CiviSmart account.',
      emergency_contact: '**Emergency Notice:** CiviSmart handles non-emergency civic maintenance only. For immediate life safety or fire emergencies, dial **112** / **100** / **101** / **108**.',
      delete_account: '**Delete Account:** Go to your **Profile** tab, choose **Delete account**, and confirm with your password. This permanently removes your account and reports.',
      upload_error: '**Upload Error:** Check that your file is a JPG or PNG under **5 MB** with a stable internet connection.',
    };

    if (intentResponses[intent]) {
      responseText = intentResponses[intent];
    }
  }

  if (!responseText) {
    responseText = 'Ask me about filing a civic complaint, tracking report status, uploading photos, or updating your profile.';
  }

  if (onChunk) onChunk(responseText);
  return responseText;
};

module.exports = {
  evaluatePriorityWithAI,
  handleChatQuery,
  verifyImageAuthenticityWithAI,
  genAI,
  spendGeminiRequest,
  fileToGenerativePart,
  GEMINI_MODEL,
  preprocessQuery,
};
