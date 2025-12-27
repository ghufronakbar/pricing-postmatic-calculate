import { v2 as cloudinary } from "cloudinary";
import { CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET, CLOUDINARY_CLOUD_NAME } from "./env";

cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
});

export const uploadImageFromBase64 = async (base64: string, mimeType = "image/png") => {
    // jaga-jaga kalau ada whitespace / tanda kutip
    const clean = String(base64).trim().replace(/^['"]|['"]$/g, "");

    const dataUri = clean.startsWith("data:")
        ? clean
        : `data:${mimeType};base64,${clean}`;

    const result = await cloudinary.uploader.upload(dataUri, {
        resource_type: "image",
        format: "webp",
        quality: "auto",
        type: "upload",
        tags: ["postmatic-test"],
    });

    return result;
};