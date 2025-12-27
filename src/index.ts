import "dotenv/config";
import { GEMINI_API_KEY } from "./env";
import fs from "fs";
import path from "path";
import { encoding_for_model, get_encoding } from "tiktoken";
import { PROMPT } from "./prompt";
import { IMAGE } from "./image";
import { ContentListUnion, GoogleGenAI } from "@google/genai";
import { uploadImageFromBase64 } from "./cloudinary";

interface TestCase {
    name: string;
    ai: "gemini" | "openai";
    type:
    | "basic"
    | "full_advanced"
    | "rss"
    | "rss_advanced"
    | "edit"
    | "edit_advanced"
    | "mask"
    | "caption";
    resolution: "1K" | "2K" | "4K" | null;
    prompt: string;
    geminiImageParts:
    | {
        inlineData: {
            data: string;
            mimeType: string;
        };
    }[]
    | null;
}

const testCases: TestCase[] = [
    {
        name: "Gemini Basic 1K",
        ai: "gemini",
        type: "basic",
        resolution: "1K",
        prompt: PROMPT.BASIC_PROMPT,
        geminiImageParts: IMAGE.BASIC_IMAGE,
    },
    {
        name: "Gemini Full Advanced 1K",
        ai: "gemini",
        type: "full_advanced",
        resolution: "1K",
        prompt: PROMPT.ADVANCE_PROMPT,
        geminiImageParts: IMAGE.BASIC_ADVANCED_IMAGE,
    },
    {
        name: "Gemini Basic 2K",
        ai: "gemini",
        type: "basic",
        resolution: "2K",
        prompt: PROMPT.BASIC_PROMPT,
        geminiImageParts: IMAGE.BASIC_IMAGE,
    },
    {
        name: "Gemini Full Advanced 2K",
        ai: "gemini",
        type: "full_advanced",
        resolution: "2K",
        prompt: PROMPT.ADVANCE_PROMPT,
        geminiImageParts: IMAGE.BASIC_ADVANCED_IMAGE,
    },
    {
        name: "Gemini Basic 4K",
        ai: "gemini",
        type: "basic",
        resolution: "4K",
        prompt: PROMPT.BASIC_PROMPT,
        geminiImageParts: IMAGE.BASIC_IMAGE,
    },
    {
        name: "Gemini Full Advanced 4K",
        ai: "gemini",
        type: "full_advanced",
        resolution: "4K",
        prompt: PROMPT.ADVANCE_PROMPT,
        geminiImageParts: IMAGE.BASIC_ADVANCED_IMAGE,
    },
    {
        name: "Gemini RSS 1K",
        ai: "gemini",
        type: "rss",
        resolution: "1K",
        prompt: PROMPT.RSS_PROMPT,
        geminiImageParts: IMAGE.RSS_IMAGE,
    },
    {
        name: "Gemini RSS Advanced 1K",
        ai: "gemini",
        type: "rss_advanced",
        resolution: "1K",
        prompt: PROMPT.RSS_ADVANCE_PROMPT,
        geminiImageParts: IMAGE.RSS_ADVANCED_IMAGE,
    },
    {
        name: "Gemini RSS 2K",
        ai: "gemini",
        type: "rss",
        resolution: "2K",
        prompt: PROMPT.RSS_PROMPT,
        geminiImageParts: IMAGE.RSS_IMAGE,
    },
    {
        name: "Gemini RSS Advanced 2K",
        ai: "gemini",
        type: "rss_advanced",
        resolution: "2K",
        prompt: PROMPT.RSS_ADVANCE_PROMPT,
        geminiImageParts: IMAGE.RSS_ADVANCED_IMAGE,
    },
    {
        name: "Gemini RSS 4K",
        ai: "gemini",
        type: "rss",
        resolution: "4K",
        prompt: PROMPT.RSS_PROMPT,
        geminiImageParts: IMAGE.RSS_IMAGE,
    },
    {
        name: "Gemini RSS Advanced 4K",
        ai: "gemini",
        type: "rss_advanced",
        resolution: "4K",
        prompt: PROMPT.RSS_ADVANCE_PROMPT,
        geminiImageParts: IMAGE.RSS_ADVANCED_IMAGE,
    },
    {
        name: "Gemini Edit 1K",
        ai: "gemini",
        type: "edit",
        resolution: "1K",
        prompt: PROMPT.EDIT_PROMPT,
        geminiImageParts: IMAGE.EDIT_IMAGE,
    },
    {
        name: "Gemini Edit Advanced 1K",
        ai: "gemini",
        type: "edit_advanced",
        resolution: "1K",
        prompt: PROMPT.EDIT_ADVANCE_PROMPT,
        geminiImageParts: IMAGE.EDIT_ADVANCED_IMAGE,
    },
    {
        name: "Gemini Edit 2K",
        ai: "gemini",
        type: "edit",
        resolution: "2K",
        prompt: PROMPT.EDIT_PROMPT,
        geminiImageParts: IMAGE.EDIT_IMAGE,
    },
    {
        name: "Gemini Edit Advanced 2K",
        ai: "gemini",
        type: "edit_advanced",
        resolution: "2K",
        prompt: PROMPT.EDIT_ADVANCE_PROMPT,
        geminiImageParts: IMAGE.EDIT_ADVANCED_IMAGE,
    },
    {
        name: "Gemini Edit 4K",
        ai: "gemini",
        type: "edit",
        resolution: "4K",
        prompt: PROMPT.EDIT_PROMPT,
        geminiImageParts: IMAGE.EDIT_IMAGE,
    },
    {
        name: "Gemini Edit Advanced 4K",
        ai: "gemini",
        type: "edit_advanced",
        resolution: "4K",
        prompt: PROMPT.EDIT_ADVANCE_PROMPT,
        geminiImageParts: IMAGE.EDIT_ADVANCED_IMAGE,
    },
    {
        name: "Gemini Caption",
        ai: "gemini",
        type: "caption",
        resolution: null,
        prompt: PROMPT.CAPTION_PROMPT,
        geminiImageParts: IMAGE.CAPTION_IMAGE,
    },

    // OpenAI dulu di-comment sesuai request kamu
];

type TokenSource = "real" | "tiktoken" | "calculated";

interface Result {
    name: string;
    attempt: number;
    ai: "gemini" | "openai";
    type:
    | "basic"
    | "full_advanced"
    | "rss"
    | "rss_advanced"
    | "edit"
    | "edit_advanced"
    | "mask"
    | "caption";
    model: string;

    // Token
    tokenUsed: number; // total billable-ish (kalau real: dari usageMetadata.totalTokenCount)
    promptTokens: number;
    outputTextTokens: number;
    outputImageTokens: number;
    thoughtsTokens: number;
    toolUsePromptTokens: number;
    typeToken: TokenSource;

    // Cost
    costUsd: number;
    costBreakdownUsd: {
        input: number;
        outputText: number;
        outputImage: number;
    };

    // Output
    result: string;

    // Debug opsional
    usageMetadata?: any;
}

const RUNS = 5;

const PRICING = {
    // per 1M tokens USD
    "gemini-2.5-flash": {
        inputPer1M: 0.30,
        outputTextPer1M: 2.50, // termasuk thinking tokens
    },
    "gemini-3-pro-image-preview": {
        inputPer1M: 2.0, // text+image input
        outputTextPer1M: 12.0, // text + thinking
        outputImagePer1M: 120.0, // images
        imageInputTokensPerImage: 560,
        imageOutputTokens: {
            "1K": 1120,
            "2K": 1120,
            "4K": 2000,
        } as const,
    },
} as const;

const genAI = new GoogleGenAI({ apiKey: GEMINI_API_KEY });

function safeNumber(n: any): number {
    return typeof n === "number" && Number.isFinite(n) ? n : 0;
}

function approxTokensManual(text: string): number {
    // fallback paling terakhir: ~4 chars per token
    return Math.max(1, Math.ceil((text || "").length / 4));
}

function countTokensTiktoken(text: string): number | null {
    try {
        // tiktoken itu OpenAI tokenizer, jadi ini hanya estimasi utk text
        const enc =
            // kalau ada, pakai encoding_for_model
            typeof encoding_for_model === "function"
                ? encoding_for_model("gpt-4o-mini")
                : get_encoding("cl100k_base");

        const tokens = enc.encode(text || "");
        const n = tokens.length;
        // @ts-ignore
        if (typeof enc.free === "function") enc.free();
        return n;
    } catch {
        return null;
    }
}

function extractInlineImages(res: any): { data: string; mimeType?: string }[] {
    const parts = res?.candidates?.[0]?.content?.parts ?? [];
    const images: { data: string; mimeType?: string }[] = [];
    for (const p of parts) {
        const d = p?.inlineData?.data;
        if (typeof d === "string" && d.length > 0) {
            images.push({ data: d, mimeType: p?.inlineData?.mimeType });
        }
    }
    return images;
}

function sumModalityTokens(details: any[] | undefined, modality: string): number {
    if (!Array.isArray(details)) return 0;
    return details
        .filter((d) => String(d?.modality).toUpperCase() === modality)
        .reduce((acc, d) => acc + safeNumber(d?.tokenCount), 0);
}

async function getTokenAndCost({
    model,
    contents,
    res,
    resolution,
    outputText,
    outputIsImage,
}: {
    model: "gemini-2.5-flash" | "gemini-3-pro-image-preview";
    contents: ContentListUnion;
    res: any;
    resolution: TestCase["resolution"];
    outputText: string;
    outputIsImage: boolean;
}): Promise<Pick<
    Result,
    | "tokenUsed"
    | "promptTokens"
    | "outputTextTokens"
    | "outputImageTokens"
    | "thoughtsTokens"
    | "toolUsePromptTokens"
    | "typeToken"
    | "costUsd"
    | "costBreakdownUsd"
    | "usageMetadata"
>> {
    const usage = res?.usageMetadata;

    // 1) Paling prioritas: REAL dari usageMetadata
    if (usage?.totalTokenCount != null || usage?.promptTokenCount != null) {
        const promptTokens = safeNumber(usage?.promptTokenCount);
        const candidatesTokens = safeNumber(usage?.candidatesTokenCount);
        const thoughtsTokens = safeNumber(usage?.thoughtsTokenCount);
        const toolUsePromptTokens = safeNumber(usage?.toolUsePromptTokenCount);

        // Kalau ada breakdown per-modality, kita bisa pisah IMAGE vs TEXT
        const outputImageTokens = sumModalityTokens(
            usage?.candidatesTokensDetails,
            "IMAGE"
        );
        const outputTextTokensFromDetails = sumModalityTokens(
            usage?.candidatesTokensDetails,
            "TEXT"
        );

        // kalau tidak ada details, kandidat token dianggap text (untuk caption)
        // untuk image gen: kalau details tidak ada, nanti kita fallback fixed
        let outputTextTokens = outputTextTokensFromDetails;
        let finalOutputImageTokens = outputImageTokens;

        if (outputIsImage) {
            if (finalOutputImageTokens === 0) {
                // fallback fixed token per image size
                const key = (resolution ?? "1K") as "1K" | "2K" | "4K";
                finalOutputImageTokens =
                    PRICING["gemini-3-pro-image-preview"].imageOutputTokens[key];
            }
            // output text jarang dipakai utk IMAGE-only call, tapi tetap tambahkan thoughts sebagai outputText
            outputTextTokens += thoughtsTokens;
        } else {
            // TEXT call: output text token = candidates + thoughts
            outputTextTokens = candidatesTokens + thoughtsTokens;
            finalOutputImageTokens = 0;
        }

        const tokenUsed =
            usage?.totalTokenCount != null
                ? safeNumber(usage.totalTokenCount)
                : promptTokens + candidatesTokens + thoughtsTokens + toolUsePromptTokens;

        const { costUsd, costBreakdownUsd } = calcCostUsd({
            model,
            promptTokens: promptTokens + toolUsePromptTokens,
            outputTextTokens,
            outputImageTokens: finalOutputImageTokens,
        });

        return {
            tokenUsed,
            promptTokens,
            outputTextTokens,
            outputImageTokens: finalOutputImageTokens,
            thoughtsTokens,
            toolUsePromptTokens,
            typeToken: "real",
            costUsd,
            costBreakdownUsd,
            usageMetadata: usage,
        };
    }

    // 2) Fallback: SDK countTokens (prompt saja)
    let promptTokensFromSdk = 0;
    try {
        const ct = await genAI.models.countTokens({ model, contents });
        promptTokensFromSdk = safeNumber(ct?.totalTokens);
    } catch {
        promptTokensFromSdk = 0;
    }

    // 3) Output token fallback:
    let outputTextTokens = 0;
    let outputImageTokens = 0;
    let typeToken: TokenSource = "calculated";

    if (outputIsImage) {
        const key = (resolution ?? "1K") as "1K" | "2K" | "4K";
        outputImageTokens =
            PRICING["gemini-3-pro-image-preview"].imageOutputTokens[key];
        outputTextTokens = 0;
        typeToken = "calculated";
    } else {
        // TEXT output
        const tk = countTokensTiktoken(outputText);
        if (tk != null) {
            outputTextTokens = tk;
            typeToken = "tiktoken";
        } else {
            outputTextTokens = approxTokensManual(outputText);
            typeToken = "calculated";
        }
    }

    // prompt token fallback:
    if (promptTokensFromSdk === 0) {
        const tkPrompt = countTokensTiktoken(JSON.stringify(contents));
        if (tkPrompt != null) {
            promptTokensFromSdk = tkPrompt;
            if (typeToken !== "calculated") typeToken = "tiktoken";
        } else {
            promptTokensFromSdk = approxTokensManual(JSON.stringify(contents));
            typeToken = "calculated";
        }
    }

    const tokenUsed = promptTokensFromSdk + outputTextTokens + outputImageTokens;

    const { costUsd, costBreakdownUsd } = calcCostUsd({
        model,
        promptTokens: promptTokensFromSdk,
        outputTextTokens,
        outputImageTokens,
    });

    return {
        tokenUsed,
        promptTokens: promptTokensFromSdk,
        outputTextTokens,
        outputImageTokens,
        thoughtsTokens: 0,
        toolUsePromptTokens: 0,
        typeToken,
        costUsd,
        costBreakdownUsd,
        usageMetadata: usage,
    };
}

function calcCostUsd({
    model,
    promptTokens,
    outputTextTokens,
    outputImageTokens,
}: {
    model: "gemini-2.5-flash" | "gemini-3-pro-image-preview";
    promptTokens: number;
    outputTextTokens: number;
    outputImageTokens: number;
}): { costUsd: number; costBreakdownUsd: Result["costBreakdownUsd"] } {
    if (model === "gemini-2.5-flash") {
        const input =
            (promptTokens * PRICING["gemini-2.5-flash"].inputPer1M) / 1_000_000;
        const outputText =
            (outputTextTokens * PRICING["gemini-2.5-flash"].outputTextPer1M) /
            1_000_000;

        const costUsd = input + outputText;
        return {
            costUsd,
            costBreakdownUsd: { input, outputText, outputImage: 0 },
        };
    }

    // gemini-3-pro-image-preview
    const input =
        (promptTokens * PRICING["gemini-3-pro-image-preview"].inputPer1M) /
        1_000_000;

    const outputText =
        (outputTextTokens * PRICING["gemini-3-pro-image-preview"].outputTextPer1M) /
        1_000_000;

    const outputImage =
        (outputImageTokens *
            PRICING["gemini-3-pro-image-preview"].outputImagePer1M) /
        1_000_000;

    const costUsd = input + outputText + outputImage;

    return {
        costUsd,
        costBreakdownUsd: { input, outputText, outputImage },
    };
}

function buildSummary(all: Result[]) {
    const byName: Record<
        string,
        {
            name: string;
            ai: Result["ai"];
            type: Result["type"];
            model: string;
            runs: number;
            avgTokenUsed: number;
            avgCostUsd: number;
            avgPromptTokens: number;
            avgOutputTextTokens: number;
            avgOutputImageTokens: number;
            sampleFiles: string[];
        }
    > = {};

    for (const r of all) {
        if (!byName[r.name]) {
            byName[r.name] = {
                name: r.name,
                ai: r.ai,
                type: r.type,
                model: r.model,
                runs: 0,
                avgTokenUsed: 0,
                avgCostUsd: 0,
                avgPromptTokens: 0,
                avgOutputTextTokens: 0,
                avgOutputImageTokens: 0,
                sampleFiles: [],
            };
        }
        const g = byName[r.name];
        g.runs += 1;
        g.avgTokenUsed += r.tokenUsed;
        g.avgCostUsd += r.costUsd;
        g.avgPromptTokens += r.promptTokens;
        g.avgOutputTextTokens += r.outputTextTokens;
        g.avgOutputImageTokens += r.outputImageTokens;
    }

    for (const k of Object.keys(byName)) {
        const g = byName[k];
        const n = Math.max(1, g.runs);
        g.avgTokenUsed = g.avgTokenUsed / n;
        g.avgCostUsd = g.avgCostUsd / n;
        g.avgPromptTokens = g.avgPromptTokens / n;
        g.avgOutputTextTokens = g.avgOutputTextTokens / n;
        g.avgOutputImageTokens = g.avgOutputImageTokens / n;
    }

    return Object.values(byName).sort((a, b) => a.name.localeCompare(b.name));
}

async function main() {
    console.log("Starting test with", testCases.length, "test cases");
    console.log(testCases.map((t) => t.name));
    console.log("ITEM_PER_BATCH =", ITEM_PER_BATCH);

    const DIR = path.join(__dirname, "results");
    if (!fs.existsSync(DIR)) fs.mkdirSync(DIR);

    const allResults: Result[] = [];

    for (let attempt = 1; attempt <= RUNS; attempt++) {
        console.log(`\n=== RUN ${attempt}/${RUNS} ===`);

        // buat daftar yang belum ada filenya (biar gak double-run)
        const todo: TestCase[] = [];
        for (const tc of testCases) {
            const filename = `${tc.name}-${attempt}.json`;
            const fileAndPath = path.join(DIR, filename);
            if (fs.existsSync(fileAndPath)) {
                try {
                    allResults.push(JSON.parse(fs.readFileSync(fileAndPath, "utf8")));
                } catch {
                    // kalau file korup/parsable gagal, masukin ulang ke todo
                    todo.push(tc);
                }
            } else {
                todo.push(tc);
            }
        }

        const batches = chunkArray(todo, Math.max(1, ITEM_PER_BATCH));

        for (let bi = 0; bi < batches.length; bi++) {
            const batch = batches[bi];
            console.log(`Batch ${bi + 1}/${batches.length} -> ${batch.map((b) => b.name).join(", ")}`);

            const settled = await Promise.allSettled(
                batch.map((tc) => processOneTestCase(tc, attempt, DIR))
            );

            for (const s of settled) {
                if (s.status === "fulfilled") allResults.push(s.value);
                else console.error("Batch item failed:", s.reason);
            }

            // jeda antar batch untuk jaga RPM
            if (bi < batches.length - 1) await sleep(SLEEP_BETWEEN_BATCH_MS);
        }
    }

    const summary = buildSummary(allResults);
    fs.writeFileSync(path.join(DIR, "summary.json"), JSON.stringify(summary, null, 2));
    console.log("\nWrote summary.json (averages).");
}


const ITEM_PER_BATCH = Number(process.env.ITEM_PER_BATCH ?? 5);
// jeda antar batch supaya RPM nggak meledak
const SLEEP_BETWEEN_BATCH_MS = Number(process.env.SLEEP_BETWEEN_BATCH_MS ?? 1500);
const MAX_RETRY = Number(process.env.MAX_RETRY ?? 5);

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

function chunkArray<T>(arr: T[], size: number): T[][] {
    const out: T[][] = [];
    for (let i = 0; i < arr.length; i += size) out.push(arr.slice(i, i + size));
    return out;
}

// retry khusus 429 / quota / resource exhausted
async function withRetry<T>(fn: () => Promise<T>, label: string): Promise<T> {
    let attempt = 0;
    while (true) {
        try {
            return await fn();
        } catch (err: any) {
            attempt++;
            const msg = String(err?.message ?? err);
            const status = err?.status ?? err?.code;

            const isRateLimit =
                status === 429 ||
                msg.includes("429") ||
                msg.toLowerCase().includes("resource has been exhausted") ||
                msg.toLowerCase().includes("quota") ||
                msg.toLowerCase().includes("rate limit") ||
                msg.toLowerCase().includes("too many requests");

            if (!isRateLimit || attempt > MAX_RETRY) throw err;

            const backoff =
                Math.min(60_000, 1000 * 2 ** (attempt - 1)) + Math.floor(Math.random() * 250);

            console.warn(`[retry] ${label} attempt ${attempt}/${MAX_RETRY} -> sleep ${backoff}ms`);
            await sleep(backoff);
        }
    }
}

async function processOneTestCase(testCase: TestCase, attempt: number, DIR: string): Promise<Result> {
    const filename = `${testCase.name}-${attempt}.json`;
    const fileAndPath = path.join(DIR, filename);

    // kalau sudah ada, langsung baca & return
    if (fs.existsSync(fileAndPath)) {
        const prev = JSON.parse(fs.readFileSync(fileAndPath, "utf8"));
        return prev as Result;
    }

    const result: Result = {
        name: testCase.name,
        attempt,
        ai: testCase.ai,
        type: testCase.type,
        model: "",
        tokenUsed: 0,
        promptTokens: 0,
        outputTextTokens: 0,
        outputImageTokens: 0,
        thoughtsTokens: 0,
        toolUsePromptTokens: 0,
        typeToken: "real",
        costUsd: 0,
        costBreakdownUsd: { input: 0, outputText: 0, outputImage: 0 },
        result: "",
    };

    try {
        const imageParts = testCase.geminiImageParts || [];
        const contents: ContentListUnion = [
            { role: "user", parts: [...imageParts, { text: testCase.prompt }] },
        ];

        if (testCase.name.toLowerCase().includes("caption")) {
            const model = "gemini-2.5-flash" as const;

            const res = await withRetry(
                () =>
                    genAI.models.generateContent({
                        model,
                        contents,
                        config: {
                            responseModalities: ["TEXT"],
                            temperature: 0.7,
                            maxOutputTokens: 2048,
                        },
                    }),
                `${filename} (caption)`
            );

            result.model = res.modelVersion || model;
            result.result = res.text || "";

            const tokenAndCost = await getTokenAndCost({
                model,
                contents,
                res,
                resolution: null,
                outputText: result.result,
                outputIsImage: false,
            });
            Object.assign(result, tokenAndCost);
        } else {
            const model = "gemini-3-pro-image-preview" as const;

            const res = await withRetry(
                () =>
                    genAI.models.generateContent({
                        model,
                        contents,
                        config: {
                            responseModalities: ["IMAGE"],
                            imageConfig: {
                                aspectRatio: "4:5",
                                imageSize: testCase.resolution ? testCase.resolution : undefined,
                            },
                        },
                    }),
                `${filename} (image)`
            );

            result.model = res.modelVersion || model;

            const images = extractInlineImages(res);
            if (!images.length) throw new Error("No inline image returned by Gemini.");

            // Cloudinary upload juga bisa dipasang retry (network suka flaky)
            const uploadResult: any = await withRetry(
                () => uploadImageFromBase64(images[0].data, images[0].mimeType || "image/png"),
                `${filename} (cloudinary)`
            );

            result.result = uploadResult.secure_url;

            const tokenAndCost = await getTokenAndCost({
                model,
                contents,
                res,
                resolution: testCase.resolution,
                outputText: "",
                outputIsImage: true,
            });
            Object.assign(result, tokenAndCost);
        }

        fs.writeFileSync(fileAndPath, JSON.stringify(result, null, 2));
        return result;
    } catch (error) {
        console.error("Error processing", filename, error);
        fs.writeFileSync(
            fileAndPath,
            JSON.stringify({ ...result, result: "", error: String(error) }, null, 2)
        );
        return result;
    }
}


main()
    .catch((e) => console.error(e))
    .finally(() => console.log("Done"));
