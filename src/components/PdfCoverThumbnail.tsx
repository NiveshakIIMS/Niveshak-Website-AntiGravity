"use client";

import { useEffect, useState, useRef } from "react";
import { loadPdfjs } from "@/lib/pdfUtils";
import { FileText, Loader2 } from "lucide-react";

interface PdfCoverThumbnailProps {
    url: string;
    alt?: string;
    className?: string;
}

export default function PdfCoverThumbnail({ url, alt = "PDF Cover", className = "w-full h-full object-cover" }: PdfCoverThumbnailProps) {
    const [imgSrc, setImgSrc] = useState<string | null>(null);
    const [loading, setLoading] = useState<boolean>(true);
    const [error, setError] = useState<boolean>(false);
    const isMounted = useRef<boolean>(true);

    useEffect(() => {
        isMounted.current = true;
        setLoading(true);
        setError(false);

        if (!url) {
            setLoading(false);
            setError(true);
            return;
        }

        const renderFirstPage = async () => {
            try {
                const pdfjs = await loadPdfjs();
                if (!pdfjs || !isMounted.current) return;

                const proxyUrl = `/api/proxy-pdf?url=${encodeURIComponent(url)}`;
                const doc = await pdfjs.getDocument(proxyUrl).promise;
                if (!isMounted.current) return;

                const page = await doc.getPage(1);
                const viewport = page.getViewport({ scale: 1.2 });
                const canvas = document.createElement("canvas");
                canvas.width = viewport.width;
                canvas.height = viewport.height;
                const ctx = canvas.getContext("2d");

                if (!ctx) {
                    setError(true);
                    setLoading(false);
                    return;
                }

                await page.render({ canvasContext: ctx, viewport }).promise;
                if (!isMounted.current) return;

                const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
                setImgSrc(dataUrl);
                setLoading(false);
            } catch (err) {
                console.error("PdfCoverThumbnail error:", err);
                if (isMounted.current) {
                    setError(true);
                    setLoading(false);
                }
            }
        };

        renderFirstPage();

        return () => {
            isMounted.current = false;
        };
    }, [url]);

    if (loading) {
        return (
            <div className="w-full h-full flex flex-col items-center justify-center bg-muted text-muted-foreground p-4">
                <Loader2 className="w-6 h-6 animate-spin text-accent mb-2" />
                <span className="text-[10px] font-semibold">Loading cover...</span>
            </div>
        );
    }

    if (error || !imgSrc) {
        return (
            <div className="w-full h-full flex flex-col items-center justify-center bg-muted/60 text-muted-foreground p-4">
                <FileText className="w-10 h-10 text-muted-foreground/60 mb-1" />
                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground/80">PDF Document</span>
            </div>
        );
    }

    return <img src={imgSrc} alt={alt} className={className} />;
}
