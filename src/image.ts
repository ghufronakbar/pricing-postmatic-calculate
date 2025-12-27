import fs from "fs";
import path from "path";

const SUPPORTED_MIME = new Set([
    "image/png",
    "image/jpeg",
    "image/webp",
]);

/** Pastikan MIME termasuk yang didukung; kalau tidak, lempar error yang jelas. */
function ensureSupportedMime(mime: string, filePath: string) {
    if (!SUPPORTED_MIME.has(mime)) {
        throw new Error(
            `Unsupported image MIME: ${mime} for file ${filePath}. ` +
            `Convert ke PNG/JPEG/WEBP sebelum dikirim (contoh: sharp(input).png().toFile(...)).`
        );
    }
}

function buildImageParts(files: { file: string }[]) {
    return files.map(({ file }) => {
        const imageDir = path.join(__dirname, "image");
        const data = fs.readFileSync(path.join(imageDir, file));

        const finalMime = sniffImageMime(data);
        ensureSupportedMime(finalMime, file);

        return {
            inlineData: {
                data: data.toString("base64"),
                mimeType: finalMime,
            },
        };
    });
}


/** Deteksi MIME dari magic number (tanpa tergantung ekstensi file). */
function sniffImageMime(buf: Buffer): string {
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
    )
        return "image/png";

    // JPEG: FF D8 ...
    if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8) {
        return "image/jpeg";
    }

    // WEBP: "RIFF" .... "WEBP"
    if (
        buf.length >= 12 &&
        buf[0] === 0x52 &&
        buf[1] === 0x49 &&
        buf[2] === 0x46 &&
        buf[3] === 0x46 &&
        buf[8] === 0x57 &&
        buf[9] === 0x45 &&
        buf[10] === 0x42 &&
        buf[11] === 0x50
    )
        return "image/webp";

    return "application/octet-stream";
}

export const IMAGE = {
    BASIC_IMAGE: buildImageParts([
        { file: "product.jpeg" },
        { file: "ref.jpg" },
    ]),
    BASIC_ADVANCED_IMAGE: buildImageParts([
        { file: "logo.jpg" },
        { file: "product.jpeg" },
        { file: "ref.jpg" },
    ]),
    RSS_IMAGE: buildImageParts([
        { file: "product.jpeg" },
        { file: "rss.jpeg" },
        { file: "ref.jpg" },
    ]),
    RSS_ADVANCED_IMAGE: buildImageParts([
        { file: "logo.jpg" },
        { file: "product.jpeg" },
        { file: "rss.jpeg" },
        { file: "ref.jpg" },
    ]),
    EDIT_IMAGE: buildImageParts([
        { file: "product.jpeg" },
        { file: "regenerate.png" },
    ]),
    EDIT_ADVANCED_IMAGE: buildImageParts([
        { file: "logo.jpg" },
        { file: "product.jpeg" },
        { file: "regenerate.png" },
    ]),
    CAPTION_IMAGE: buildImageParts([
        { file: "regenerate.png" },
    ]),
}