const multer = require('multer');
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const sharp = require('sharp');
const httpError = require('../utils/httpError');

const UPLOADS_DIR = path.join(__dirname, '..', 'uploads');
const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB
const MAX_AUDIO_BYTES = 10 * 1024 * 1024; // 10 MB

function ensureUploadsDir() {
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }
}

async function safeUnlink(filePath) {
  if (!filePath) return;
  try {
    await fs.promises.unlink(filePath);
  } catch (err) {
    if (err.code !== 'ENOENT') {
      // Ignore already-removed temp files
    }
  }
}

function createDiskStorage(prefix) {
  return multer.diskStorage({
    destination(_req, _file, cb) {
      ensureUploadsDir();
      cb(null, UPLOADS_DIR);
    },
    filename(_req, file, cb) {
      const ext = path.extname(file.originalname || '').toLowerCase();
      cb(null, `${prefix}-${Date.now()}-${crypto.randomUUID()}${ext}`);
    },
  });
}

const IMAGE_MIME_MAP = {
  '.jpg': ['image/jpeg'],
  '.jpeg': ['image/jpeg'],
  '.png': ['image/png'],
};

const AUDIO_MIME_MAP = {
  '.mp3': ['audio/mpeg', 'audio/mp3'],
  '.wav': ['audio/wav', 'audio/wave', 'audio/x-wav'],
  '.webm': ['audio/webm', 'video/webm'],
  '.ogg': ['audio/ogg', 'application/ogg'],
  '.m4a': ['audio/mp4', 'audio/x-m4a', 'audio/m4a'],
};

function createFileFilter(allowedMap, label) {
  return (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase();
    const allowedMimes = allowedMap[ext];
    if (allowedMimes && allowedMimes.includes((file.mimetype || '').toLowerCase())) {
      cb(null, true);
    } else {
      cb(httpError(400, `Invalid ${label} file format. Allowed extensions: ${Object.keys(allowedMap).join(', ')}`));
    }
  };
}

const uploadImage = multer({
  storage: createDiskStorage('image'),
  limits: { fileSize: MAX_IMAGE_BYTES, files: 1 },
  fileFilter: createFileFilter(IMAGE_MIME_MAP, 'image'),
});

const uploadAudio = multer({
  storage: createDiskStorage('audio'),
  limits: { fileSize: MAX_AUDIO_BYTES, files: 1 },
  fileFilter: createFileFilter(AUDIO_MIME_MAP, 'audio'),
});

async function readHeaderBytes(filePath, length = 16) {
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const buf = Buffer.alloc(length);
    const { bytesRead } = await handle.read(buf, 0, length, 0);
    return buf.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

function isImageMagicValid(buf) {
  if (!buf || buf.length < 4) return false;
  // JPEG: FF D8 FF
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true;
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buf.length >= 8 &&
    buf[0] === 0x89 &&
    buf[1] === 0x50 &&
    buf[2] === 0x4e &&
    buf[3] === 0x47 &&
    buf[4] === 0x0d &&
    buf[5] === 0x0a &&
    buf[6] === 0x1a &&
    buf[7] === 0x0a
  ) {
    return true;
  }
  return false;
}

function isAudioMagicValid(buf) {
  if (!buf || buf.length < 4) return false;
  // WAV: RIFF....WAVE
  if (buf.length >= 12 && buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WAVE') {
    return true;
  }
  // OGG: OggS
  if (buf.toString('ascii', 0, 4) === 'OggS') return true;
  // WebM / EBML: 1A 45 DF A3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) return true;
  // MP3: ID3 or MPEG frame sync
  if (buf.toString('ascii', 0, 3) === 'ID3') return true;
  if (buf[0] === 0xff && (buf[1] & 0xe0) === 0xe0) return true;
  // M4A/MP4: ....ftyp
  if (buf.length >= 8 && buf.toString('ascii', 4, 8) === 'ftyp') return true;
  return false;
}

/**
 * Rewrite an image from its pixels. This removes the GPS position and other hidden details
 * a camera stores, and refuses files that only pretend to be images.
 */
async function reencodeImage(filePath) {
  const image = sharp(await fs.promises.readFile(filePath), { limitInputPixels: 50e6, failOn: 'error' }).rotate();
  const isPng = path.extname(filePath) === '.png';
  await fs.promises.writeFile(filePath, await (isPng ? image.png() : image.jpeg({ quality: 88 })).toBuffer());
}

/**
 * Post-upload magic-byte verification middleware for images.
 */
async function validateUploadedImage(req, res, next) {
  if (!req.file) return next();
  try {
    const header = await readHeaderBytes(req.file.path, 16);
    if (!isImageMagicValid(header)) {
      await safeUnlink(req.file.path);
      req.file = null;
      res.status(400);
      return next(new Error('Invalid image content: file signature does not match JPG or PNG'));
    }
    await reencodeImage(req.file.path);
    return next();
  } catch (_err) {
    await safeUnlink(req.file.path);
    req.file = null;
    res.status(400);
    return next(new Error('The image could not be read. Please choose another photo.'));
  }
}

/**
 * Post-upload magic-byte verification middleware for audio files.
 */
async function validateUploadedAudio(req, res, next) {
  if (!req.file) return next();
  try {
    const header = await readHeaderBytes(req.file.path, 16);
    if (!isAudioMagicValid(header)) {
      await safeUnlink(req.file.path);
      req.file = null;
      res.status(400);
      return next(new Error('Invalid audio content: unsupported or malformed file signature'));
    }
    return next();
  } catch (_err) {
    await safeUnlink(req.file.path);
    req.file = null;
    res.status(400);
    return next(new Error('Unable to inspect uploaded audio file'));
  }
}

module.exports = {
  uploadImage,
  uploadAudio,
  validateUploadedImage,
  validateUploadedAudio,
  safeUnlink,
  isImageMagicValid,
  isAudioMagicValid,
  UPLOADS_DIR,
  MAX_IMAGE_BYTES,
  MAX_AUDIO_BYTES,
};
