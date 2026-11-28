const sharp = require('sharp');
const { IMAGE_OPTIMISATION } = require('../constants/mediaConstants');

// Optimises an uploaded image before it is stored: auto-rotates it from the
// camera's EXIF data, strips all metadata (EXIF, GPS location...), shrinks
// it to fit MAX_DIMENSION x MAX_DIMENSION and encodes it as WebP. Animated
// GIF/WebP stay animated.
//
// To keep CPU and RAM low, at most MAX_ACTIVE_JOBS images are processed at
// once and at most MAX_WAITING_JOBS wait; beyond that the caller gets
// { busy: true } and refuses the upload with 503.

// sharp's operation cache only helps when the same image is processed again,
// which never happens here.
sharp.cache(false);
// One libvips thread per image; MAX_ACTIVE_JOBS images run side by side.
sharp.concurrency(1);

let activeJobs = 0;
// Bounded by MAX_WAITING_JOBS.
const waitingJobs = [];

const acquireSlot = () => {
    try {
        if (activeJobs < IMAGE_OPTIMISATION.MAX_ACTIVE_JOBS) {
            activeJobs += 1;
            return Promise.resolve(true);
        }
        if (waitingJobs.length >= IMAGE_OPTIMISATION.MAX_WAITING_JOBS) {
            return Promise.resolve(false);
        }
        // The slot is handed over directly by releaseSlot (activeJobs unchanged).
        return new Promise((resolve) => waitingJobs.push(resolve));
    } catch (error) {
        throw error;
    }
};

const releaseSlot = () => {
    try {
        const next = waitingJobs.shift();
        if (next) next(true);
        else activeJobs -= 1;
    } catch (error) {
        throw error;
    }
};

// buffer -> { busy: true } | { busy: false, buffer, width, height, size, mimeType, format }
// Throws when the image can't be decoded (the caller turns that into a 400).
const optimizeImage = async (inputBuffer) => {
    try {
        const gotSlot = await acquireSlot();
        if (!gotSlot) return { busy: true };

        try {
            const { data, info } = await sharp(inputBuffer, {
                animated: true,
                limitInputPixels: IMAGE_OPTIMISATION.MAX_INPUT_PIXELS
            })
                .rotate()
                .resize({
                    width: IMAGE_OPTIMISATION.MAX_DIMENSION,
                    height: IMAGE_OPTIMISATION.MAX_DIMENSION,
                    fit: 'inside',
                    withoutEnlargement: true
                })
                .webp({ quality: IMAGE_OPTIMISATION.WEBP_QUALITY })
                .toBuffer({ resolveWithObject: true });

            return {
                busy: false,
                buffer: data,
                width: info.width,
                // For an animation, info.height is all frames stacked.
                height: info.pageHeight || info.height,
                size: info.size,
                mimeType: IMAGE_OPTIMISATION.OUTPUT_MIME_TYPE,
                format: IMAGE_OPTIMISATION.OUTPUT_FORMAT
            };
        } finally {
            releaseSlot();
        }
    } catch (error) {
        throw error;
    }
};

module.exports = { optimizeImage };
