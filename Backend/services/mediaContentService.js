const fs = require('fs/promises');
const { fileTypeFromBuffer, fileTypeFromFile } = require('file-type');
const {
    MEDIA_TYPE_CONFIG,
    FORMAT_ALIASES,
    TEXT_FORMATS,
    DISK_UPLOAD
} = require('../constants/mediaConstants');

// Checks what an uploaded file REALLY is, from its bytes - never from its
// name or the browser's claim. Only the first bytes are read (file-type reads
// a few KB; csv/txt read DISK_UPLOAD.TEXT_SAMPLE_BYTES), so a large video on
// disk is never loaded into RAM.

const getFileExtension = (fileName) => {
    try {
        const match = /\.([^.]+)$/.exec(String(fileName || ''));
        return match ? match[1].toLowerCase() : '';
    } catch (error) {
        throw error;
    }
};

// file = multer's file: { buffer } (images, in RAM) or { path } (on disk).
const detectFileType = async (file) => {
    try {
        return file.buffer ? await fileTypeFromBuffer(file.buffer) : await fileTypeFromFile(file.path);
    } catch (error) {
        throw error;
    }
};

const readSample = async (file) => {
    try {
        if (file.buffer) return file.buffer.subarray(0, DISK_UPLOAD.TEXT_SAMPLE_BYTES);
        const handle = await fs.open(file.path, 'r');
        try {
            const sample = Buffer.alloc(Math.min(DISK_UPLOAD.TEXT_SAMPLE_BYTES, file.size));
            const { bytesRead } = await handle.read(sample, 0, sample.length, 0);
            return sample.subarray(0, bytesRead);
        } finally {
            await handle.close();
        }
    } catch (error) {
        throw error;
    }
};

// csv/txt have no signature: accepted when the start of the file is UTF-8
// text with no NUL bytes (any program or binary file fails this).
const isPlainText = async (file) => {
    try {
        const sample = await readSample(file);
        if (sample.length === 0 || sample.includes(0)) return false;
        try {
            // stream: true - a character cut at the end of the sample is fine.
            new TextDecoder('utf-8', { fatal: true }).decode(sample, { stream: true });
            return true;
        } catch {
            return false;
        }
    } catch (error) {
        throw error;
    }
};

// -> { valid: true, format } | { valid: false, message }
// format = the file's extension, which is one of the type's formats and
// matches the content.
const checkFileContent = async (mediaType, file, allowedFormats) => {
    try {
        const { label, mimeFormats } = MEDIA_TYPE_CONFIG[mediaType];
        const typeLabel = label.toLowerCase();
        const extension = getFileExtension(file.originalname);

        const detected = await detectFileType(file);
        let detectedFormats = detected ? mimeFormats[detected.mime] : null;

        // No signature at all: may be a text format of this type.
        if (!detected && TEXT_FORMATS.includes(extension) && MEDIA_TYPE_CONFIG[mediaType].formats.includes(extension)) {
            detectedFormats = (await isPlainText(file)) ? [extension] : null;
        }

        if (!detectedFormats) {
            return { valid: false, message: `The file is not a supported ${typeLabel}.` };
        }
        if (!detectedFormats.includes(extension)) {
            return { valid: false, message: `The file's content does not match its .${extension || '(none)'} extension.` };
        }
        if (!allowedFormats.includes(extension) && !allowedFormats.includes(FORMAT_ALIASES[extension])) {
            return { valid: false, message: `.${extension} ${typeLabel}s are not allowed. Allowed formats: ${allowedFormats.join(', ')}.` };
        }
        return { valid: true, format: extension };
    } catch (error) {
        throw error;
    }
};

module.exports = {
    checkFileContent
};
