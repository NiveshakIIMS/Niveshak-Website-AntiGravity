/* eslint-disable @typescript-eslint/no-explicit-any */
import { uploadService } from "@/services/uploadService";

let pdfjsPromise: Promise<any> | null = null;

/**
 * Dynamically loads pdf.js from CDN if not already loaded
 */
export function loadPdfjs(): Promise<any> {
    if (typeof window === 'undefined') return Promise.resolve(null);
    if ((window as any).pdfjsLib) return Promise.resolve((window as any).pdfjsLib);

    if (!pdfjsPromise) {
        pdfjsPromise = new Promise((resolve, reject) => {
            const script = document.createElement('script');
            script.src = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js';
            script.onload = () => {
                const pdfjs = (window as any).pdfjsLib;
                pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
                resolve(pdfjs);
            };
            script.onerror = (err) => reject(err);
            document.head.appendChild(script);
        });
    }
    return pdfjsPromise;
}

/**
 * Checks if a URL or resource type corresponds to a PDF document
 */
export function isPdfUrl(url?: string, type?: string): boolean {
    if (type === 'file') {
        if (!url) return true;
        const lower = url.toLowerCase();
        if (lower.endsWith('.png') || lower.endsWith('.jpg') || lower.endsWith('.jpeg') || lower.endsWith('.webp') || lower.endsWith('.mp4') || lower.endsWith('.webm')) {
            return false;
        }
        return true;
    }
    if (!url) return false;
    const lower = url.toLowerCase();
    return lower.endsWith('.pdf') || lower.includes('.pdf?') || lower.includes('/pdf/');
}

/**
 * Generates JPEG image from 1st page of PDF and uploads it to Cloudflare R2 via uploadService
 */
export async function generateAndUploadPdfCover(pdfUrl: string, folder = "resources/covers"): Promise<string | null> {
    try {
        const pdfjs = await loadPdfjs();
        if (!pdfjs) return null;

        const proxyUrl = `/api/proxy-pdf?url=${encodeURIComponent(pdfUrl)}`;
        const doc = await pdfjs.getDocument(proxyUrl).promise;
        const page = await doc.getPage(1);

        const viewport = page.getViewport({ scale: 1.5 });
        const canvas = document.createElement("canvas");
        canvas.width = viewport.width;
        canvas.height = viewport.height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return null;

        await page.render({ canvasContext: ctx, viewport }).promise;
        const dataUrl = canvas.toDataURL("image/jpeg", 0.85);

        const blob = uploadService.base64ToBlob(dataUrl);
        const file = new File([blob], `cover_${Date.now()}.jpg`, { type: "image/jpeg" });
        const filename = `${folder}/${Date.now()}_cover.jpg`;

        const publicUrl = await uploadService.uploadFile(file, filename);
        return publicUrl;
    } catch (err) {
        console.error("Error generating/uploading PDF cover image:", err);
        return null;
    }
}
