const { MODULES } = require('./moduleConstants');

// Everything the app can upload: images, videos and files (documents).
// The three types share one model (MediaAsset), one service and one set of
// routes (/api/media/:mediaType/...). What differs per type is configured in
// MEDIA_TYPE_CONFIG below.
const MEDIA_TYPES = Object.freeze({
    IMAGE: 'image',
    VIDEO: 'video',
    FILE: 'file'
});

const MEDIA_TYPE_VALUES = Object.freeze(Object.values(MEDIA_TYPES));

// =============================================================================
// Formats
// =============================================================================

// SVG is left out on purpose: it can carry scripts.
const IMAGE_FORMATS = Object.freeze({
    JPG: 'jpg',
    JPEG: 'jpeg',
    PNG: 'png',
    WEBP: 'webp',
    GIF: 'gif',
    AVIF: 'avif'
});

// Only what every browser can play without converting. iPhone .mov files are
// often HEVC, which Chrome can't play - and videos are never converted.
const VIDEO_FORMATS = Object.freeze({
    MP4: 'mp4',
    WEBM: 'webm'
});

// Never anything that can run code (html, svg, js, exe...). Macro-enabled
// Office files (docm, xlsm, pptm) are detected as their own types and refused.
const FILE_FORMATS = Object.freeze({
    PDF: 'pdf',
    DOCX: 'docx',
    XLSX: 'xlsx',
    PPTX: 'pptx',
    DOC: 'doc',
    XLS: 'xls',
    PPT: 'ppt',
    CSV: 'csv',
    TXT: 'txt'
});

// Real content type (read from the file's bytes by file-type) -> the formats
// (file extensions) it may be uploaded as.
const IMAGE_MIME_FORMATS = Object.freeze({
    'image/jpeg': [IMAGE_FORMATS.JPG, IMAGE_FORMATS.JPEG],
    'image/png': [IMAGE_FORMATS.PNG],
    'image/webp': [IMAGE_FORMATS.WEBP],
    'image/gif': [IMAGE_FORMATS.GIF],
    'image/avif': [IMAGE_FORMATS.AVIF]
});

const VIDEO_MIME_FORMATS = Object.freeze({
    'video/mp4': [VIDEO_FORMATS.MP4],
    'video/webm': [VIDEO_FORMATS.WEBM]
});

const FILE_MIME_FORMATS = Object.freeze({
    'application/pdf': [FILE_FORMATS.PDF],
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': [FILE_FORMATS.DOCX],
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': [FILE_FORMATS.XLSX],
    'application/vnd.openxmlformats-officedocument.presentationml.presentation': [FILE_FORMATS.PPTX],
    // The old Office formats share one container format, so the bytes can't
    // tell them apart - the extension decides.
    'application/x-cfb': [FILE_FORMATS.DOC, FILE_FORMATS.XLS, FILE_FORMATS.PPT]
});

// Two names for the same format: allowing one allows the other.
const FORMAT_ALIASES = Object.freeze({
    [IMAGE_FORMATS.JPG]: IMAGE_FORMATS.JPEG,
    [IMAGE_FORMATS.JPEG]: IMAGE_FORMATS.JPG
});

// Formats with no signature in their bytes. They are accepted only when the
// content is plain UTF-8 text (see services/mediaContentService.js).
const TEXT_FORMATS = Object.freeze([FILE_FORMATS.CSV, FILE_FORMATS.TXT]);

// Content-Type each stored video/file is served with (images are always WebP).
const FORMAT_CONTENT_TYPES = Object.freeze({
    [VIDEO_FORMATS.MP4]: 'video/mp4',
    [VIDEO_FORMATS.WEBM]: 'video/webm',
    [FILE_FORMATS.PDF]: 'application/pdf',
    [FILE_FORMATS.DOCX]: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    [FILE_FORMATS.XLSX]: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    [FILE_FORMATS.PPTX]: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    [FILE_FORMATS.DOC]: 'application/msword',
    [FILE_FORMATS.XLS]: 'application/vnd.ms-excel',
    [FILE_FORMATS.PPT]: 'application/vnd.ms-powerpoint',
    [FILE_FORMATS.CSV]: 'text/csv; charset=utf-8',
    [FILE_FORMATS.TXT]: 'text/plain; charset=utf-8'
});

// =============================================================================
// Modules - every place in the app that stores media
// =============================================================================
// Only modules listed here accept uploads. The key is what the API uses
// (/api/media/<mediaType>/<module>).
//   moduleCode - the admin module (constants/moduleConstants.js) whose
//                permissions control it: upload = create, replace = update,
//                delete = delete. Its feature flag applies too. There is no
//                separate permission for media.
//   folder     - the sub-folder the files are stored in.
//   sizeField  - optional: the CompanyMaster field (in MB) with this
//                vendor's largest upload for the module. Empty, or no
//                sizeField = up to WebsiteMaster.max<Type>SizeMB, and never
//                above it.
//   enabledField - optional: a CompanyMaster Boolean that must be true for
//                uploads/replacements to this module (e.g. banner videos are
//                a paid extra). Checked before the file is read.
// A module that limits how many uploads it may use, or that must not lose
// an upload still in use, does it through mediaService's module hooks
// (checkModuleUpload / isMediaInUse / notifyModule).
// Keys must be unique across the three lists.

const IMAGE_MODULES = Object.freeze({
    companyLogo: {
        key: 'companyLogo',
        label: 'Company logo',
        moduleCode: MODULES.COMPANY_SETTINGS.code,
        folder: 'company-logo',
        sizeField: 'sizeOfImageUploadAllowedInCompanyLogo'
    },
    // The image of a banner (Banners module). Always allowed with the module.
    bannerImage: {
        key: 'bannerImage',
        label: 'Banner image',
        moduleCode: MODULES.BANNERS.code,
        folder: 'banners',
        sizeField: 'sizeOfImageUploadAllowedInBanner'
    },
    // Images of the vendor's page content (Hero background, Card image...).
    // An image still used by a content block can't be deleted on its own
    // (pageContentService.isMediaInUse).
    pageContentImage: {
        key: 'pageContentImage',
        label: 'Page content image',
        moduleCode: MODULES.PAGE_CONTENT.code,
        folder: 'page-content',
        sizeField: 'sizeOfImageUploadAllowedInPageContent'
    }
});

const VIDEO_MODULES = Object.freeze({
    // The video of a banner. Only when the vendor's plan includes banner
    // videos; how many is CompanyMaster.numberOfVideosAllowedInBanner
    // (checked by bannerService.checkVideoUpload).
    bannerVideo: {
        key: 'bannerVideo',
        label: 'Banner video',
        moduleCode: MODULES.BANNERS.code,
        folder: 'banners',
        sizeField: 'sizeOfVideoUploadAllowedInBanner',
        enabledField: 'isVideoUploadAllowedInBanner'
    }
});

// None yet. Add an entry when a module needs files (e.g. a brochure).
const FILE_MODULES = Object.freeze({});

// =============================================================================
// Per-type configuration
// =============================================================================
// fields = the names of this type's settings in WebsiteMaster / CompanyMaster:
//   WebsiteMaster: mainService, enforceMainService, maxSizeMB, formatAllowed
//   CompanyMaster: service
//
// storage = how the upload is held while it is checked:
//   memory - in RAM (images: small, and sharp needs the bytes)
//   disk   - streamed to a temporary file (videos/files can be large)
//
// defaultMaxSizeMB = used only if WebsiteMaster.max<Type>SizeMB is missing
// (same as that field's default).
const MEDIA_TYPE_CONFIG = Object.freeze({
    [MEDIA_TYPES.IMAGE]: Object.freeze({
        type: MEDIA_TYPES.IMAGE,
        label: 'Image',
        folder: 'images',
        uploadField: 'image',
        storage: 'memory',
        formats: Object.freeze(Object.values(IMAGE_FORMATS)),
        mimeFormats: IMAGE_MIME_FORMATS,
        modules: IMAGE_MODULES,
        defaultMaxSizeMB: 20,
        fields: Object.freeze({
            mainService: 'mainImageService',
            enforceMainService: 'enforceMainImageService',
            maxSizeMB: 'maxImageSizeMB',
            formatAllowed: 'imageFormatAllowed',
            service: 'imageService'
        })
    }),
    [MEDIA_TYPES.VIDEO]: Object.freeze({
        type: MEDIA_TYPES.VIDEO,
        label: 'Video',
        folder: 'videos',
        uploadField: 'video',
        storage: 'disk',
        formats: Object.freeze(Object.values(VIDEO_FORMATS)),
        mimeFormats: VIDEO_MIME_FORMATS,
        modules: VIDEO_MODULES,
        defaultMaxSizeMB: 200,
        fields: Object.freeze({
            mainService: 'mainVideoService',
            enforceMainService: 'enforceMainVideoService',
            maxSizeMB: 'maxVideoSizeMB',
            formatAllowed: 'videoFormatAllowed',
            service: 'videoService'
        })
    }),
    [MEDIA_TYPES.FILE]: Object.freeze({
        type: MEDIA_TYPES.FILE,
        label: 'File',
        folder: 'files',
        uploadField: 'file',
        storage: 'disk',
        formats: Object.freeze(Object.values(FILE_FORMATS)),
        mimeFormats: FILE_MIME_FORMATS,
        modules: FILE_MODULES,
        defaultMaxSizeMB: 25,
        fields: Object.freeze({
            mainService: 'mainFileService',
            enforceMainService: 'enforceMainFileService',
            maxSizeMB: 'maxFileSizeMB',
            formatAllowed: 'fileFormatAllowed',
            service: 'fileService'
        })
    })
});

// Every module key of every type (for the MediaAsset.module enum).
const ALL_MEDIA_MODULE_KEYS = Object.freeze(
    MEDIA_TYPE_VALUES.flatMap((mediaType) => Object.keys(MEDIA_TYPE_CONFIG[mediaType].modules))
);

// =============================================================================
// Image optimisation (services/imageProcessingService.js)
// =============================================================================
// Every image is auto-rotated, stripped of metadata (EXIF/GPS), shrunk to fit
// MAX_DIMENSION and stored as WebP. Animated GIFs become animated WebP.
// Videos and files are stored as uploaded.
const IMAGE_OPTIMISATION = Object.freeze({
    OUTPUT_FORMAT: IMAGE_FORMATS.WEBP,
    OUTPUT_MIME_TYPE: 'image/webp',
    MAX_DIMENSION: 2560,
    WEBP_QUALITY: 80,
    // Refuses decompression bombs (a tiny file that expands to billions of pixels).
    MAX_INPUT_PIXELS: 50000000,
    // Images processed at the same time, and how many more may wait. Beyond
    // that the upload is refused with 503 instead of queueing without limit.
    MAX_ACTIVE_JOBS: 2,
    MAX_WAITING_JOBS: 20
});

// =============================================================================
// Disk uploads (videos and files)
// =============================================================================
const DISK_UPLOAD = Object.freeze({
    // Disk uploads running at the same time. Each one may write up to the
    // type's maximum size to the temporary folder, so this bounds the disk
    // used; beyond it the upload is refused with 503.
    MAX_ACTIVE: 5,
    // Temporary files older than this are removed when the server starts
    // (left behind only if the process crashed mid-upload).
    STALE_AFTER_MS: 60 * 60 * 1000,
    // Bytes read to check that a csv/txt file is really text.
    TEXT_SAMPLE_BYTES: 64 * 1024,
    // Cloudinary uploads larger files in chunks of this size (min 5 MB) -
    // the RAM each upload uses while it is sent.
    CLOUDINARY_CHUNK_BYTES: 6 * 1024 * 1024
});

const MEDIA_LIST_DEFAULT_LIMIT = 20;
const MEDIA_LIST_MAX_LIMIT = 100;
const ORIGINAL_NAME_MAX_LENGTH = 255;

module.exports = {
    MEDIA_TYPES,
    MEDIA_TYPE_VALUES,
    IMAGE_FORMATS,
    VIDEO_FORMATS,
    FILE_FORMATS,
    FORMAT_ALIASES,
    TEXT_FORMATS,
    FORMAT_CONTENT_TYPES,
    IMAGE_MODULES,
    VIDEO_MODULES,
    FILE_MODULES,
    MEDIA_TYPE_CONFIG,
    ALL_MEDIA_MODULE_KEYS,
    IMAGE_OPTIMISATION,
    DISK_UPLOAD,
    MEDIA_LIST_DEFAULT_LIMIT,
    MEDIA_LIST_MAX_LIMIT,
    ORIGINAL_NAME_MAX_LENGTH
};
