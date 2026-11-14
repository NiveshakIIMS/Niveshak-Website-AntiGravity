/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect } from "react";
import { Plus, Link as LinkIcon, FileText, Save, Loader2, X, BookOpen, Upload, Check, AlertCircle, ArrowUp, ArrowDown } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { dataService, Resource } from "@/services/dataService";
import { uploadService } from "@/services/uploadService";
import MediaInput from "./MediaInput";
import AdminButton from "./AdminButton";
import PdfCoverThumbnail from "../PdfCoverThumbnail";
import MagazineReader from "../MagazineReader";
import ModernFolderIcon from "../ModernFolderIcon";
import { isPdfUrl, generateAndUploadPdfCover } from "@/lib/pdfUtils";

interface BulkFileItem {
    file: File;
    title: string;
    status: "pending" | "uploading" | "generating_cover" | "saving" | "done" | "error";
    errorMsg?: string;
}

export default function ResourcesManager() {
    const [resources, setResources] = useState<Resource[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [selectedReaderResource, setSelectedReaderResource] = useState<Resource | null>(null);

    // Folder State
    const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
    const [breadcrumbs, setBreadcrumbs] = useState<{ id: string, title: string }[]>([]);

    // Form State (Single Edit)
    const [isEditing, setIsEditing] = useState(false);
    const [currentResource, setCurrentResource] = useState<Resource>({
        id: "",
        title: "",
        description: "",
        type: "link",
        url: "",
        coverImage: "",
        date: new Date().toISOString().split('T')[0],
        parentId: null
    });

    // Bulk Upload State
    const [isBulkModalOpen, setIsBulkModalOpen] = useState(false);
    const [bulkItems, setBulkItems] = useState<BulkFileItem[]>([]);
    const [isBulkUploading, setIsBulkUploading] = useState(false);
    const [bulkSuccessMessage, setBulkSuccessMessage] = useState<string | null>(null);

    useEffect(() => {
        loadResources(currentFolderId);
    }, [currentFolderId]);

    const loadResources = async (folderId: string | null) => {
        setLoading(true);
        const data = await dataService.getResources(folderId);
        setResources(data);
        setLoading(false);
    };

    const handleSave = async () => {
        if (!currentResource.title) {
            alert("Title is required.");
            return;
        }
        if (currentResource.type === 'link' && !currentResource.url) {
            alert("URL is required for external links.");
            return;
        }

        setSaving(true);
        try {
            const finalResource = { ...currentResource };

            // Auto generate & upload PDF cover image to Cloudflare R2 if not provided
            if (finalResource.url && isPdfUrl(finalResource.url, finalResource.type) && !finalResource.coverImage) {
                const autoCoverUrl = await generateAndUploadPdfCover(finalResource.url);
                if (autoCoverUrl) {
                    finalResource.coverImage = autoCoverUrl;
                }
            }

            if (finalResource.id) {
                await dataService.updateResource(finalResource);
            } else {
                await dataService.createResource({
                    ...finalResource,
                    parentId: currentFolderId
                });
            }
            await loadResources(currentFolderId);
            setIsEditing(false);
            resetForm();
        } catch (e) {
            console.error(e);
            alert("Failed to save resource.");
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (!confirm("Are you sure you want to delete this resource?")) return;
        try {
            await dataService.deleteResource(id);
            setResources(resources.filter(r => r.id !== id));
        } catch (e) {
            console.error(e);
            alert("Failed to delete.");
        }
    };

    const handleEnterFolder = (folder: Resource) => {
        setBreadcrumbs([...breadcrumbs, { id: folder.id, title: folder.title }]);
        setCurrentFolderId(folder.id);
    };

    const handleNavigateBreadcrumb = (index: number) => {
        if (index === -1) {
            setCurrentFolderId(null);
            setBreadcrumbs([]);
        } else {
            const newBreadcrumbs = breadcrumbs.slice(0, index + 1);
            setBreadcrumbs(newBreadcrumbs);
            setCurrentFolderId(newBreadcrumbs[newBreadcrumbs.length - 1].id);
        }
    };

    const resetForm = () => {
        setCurrentResource({
            id: "",
            title: "",
            description: "",
            type: "link",
            url: "",
            coverImage: "",
            date: new Date().toISOString().split('T')[0],
            parentId: currentFolderId
        });
    };

    const moveItem = async (index: number, direction: "up" | "down") => {
        const targetIndex = direction === "up" ? index - 1 : index + 1;
        if (targetIndex < 0 || targetIndex >= resources.length) return;

        const newResources = [...resources];
        const temp = newResources[index];
        newResources[index] = newResources[targetIndex];
        newResources[targetIndex] = temp;

        const updatedWithOrder = newResources.map((item, idx) => ({
            ...item,
            displayOrder: idx
        }));

        setResources(updatedWithOrder);

        try {
            await dataService.updateResourcesOrder(
                updatedWithOrder.map((item, idx) => ({ id: item.id, displayOrder: idx }))
            );
        } catch (err) {
            console.error("Failed to save reordered items", err);
        }
    };

    // --- Bulk Upload Handlers ---
    const handleBulkFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        const files = Array.from(e.target.files || []);
        if (files.length === 0) return;

        const newItems: BulkFileItem[] = files.map(file => ({
            file,
            title: file.name.replace(/\.[^/.]+$/, ""), // Strip extension for default title
            status: "pending"
        }));

        setBulkItems(prev => [...prev, ...newItems]);
    };

    const removeBulkItem = (index: number) => {
        if (isBulkUploading) return;
        setBulkItems(prev => prev.filter((_, i) => i !== index));
    };

    const updateBulkItemTitle = (index: number, newTitle: string) => {
        if (isBulkUploading) return;
        setBulkItems(prev => prev.map((item, i) => i === index ? { ...item, title: newTitle } : item));
    };

    const processBulkUpload = async () => {
        if (bulkItems.length === 0 || isBulkUploading) return;
        setIsBulkUploading(true);

        const todayStr = new Date().toISOString().split('T')[0];

        for (let i = 0; i < bulkItems.length; i++) {
            const item = bulkItems[i];
            if (item.status === "done") continue;

            try {
                // 1. Upload file to Cloudflare R2
                setBulkItems(prev => prev.map((it, idx) => idx === i ? { ...it, status: "uploading" } : it));
                const filename = `resources/${Date.now()}_${item.file.name}`;
                const publicUrl = await uploadService.uploadFile(item.file, filename);

                // 2. Auto-generate cover if PDF
                let coverUrl: string | null = null;
                const isPdf = item.file.type === "application/pdf" || item.file.name.toLowerCase().endsWith(".pdf");

                if (isPdf) {
                    setBulkItems(prev => prev.map((it, idx) => idx === i ? { ...it, status: "generating_cover" } : it));
                    coverUrl = await generateAndUploadPdfCover(publicUrl);
                }

                // 3. Save resource record to Supabase
                setBulkItems(prev => prev.map((it, idx) => idx === i ? { ...it, status: "saving" } : it));
                await dataService.createResource({
                    title: item.title || item.file.name.replace(/\.[^/.]+$/, ""),
                    description: "",
                    type: "file",
                    url: publicUrl,
                    coverImage: coverUrl || "",
                    date: todayStr,
                    parentId: currentFolderId
                });

                setBulkItems(prev => prev.map((it, idx) => idx === i ? { ...it, status: "done" } : it));
            } catch (err: any) {
                console.error(`Bulk upload failed for ${item.file.name}:`, err);
                setBulkItems(prev => prev.map((it, idx) => idx === i ? { ...it, status: "error", errorMsg: err.message || "Upload failed" } : it));
            }
        }

        setIsBulkUploading(false);
        await loadResources(currentFolderId);

        setBulkSuccessMessage("All files uploaded successfully!");
        setTimeout(() => {
            setIsBulkModalOpen(false);
            setBulkItems([]);
            setBulkSuccessMessage(null);
        }, 1000);
    };

    return (
        <div className="p-4 sm:p-8 space-y-6 sm:space-y-8 bg-background min-h-full">
            <div className="flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h2 className="text-3xl font-bold text-foreground">Resources</h2>
                        <p className="text-muted-foreground">Manage documents, links, and folders.</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                        <AdminButton
                            onClick={() => { resetForm(); setCurrentResource(prev => ({ ...prev, type: 'folder' })); setIsEditing(true); }}
                            icon={<Plus className="w-5 h-5" />}
                        >
                            New Folder
                        </AdminButton>
                        <AdminButton
                            onClick={() => { setBulkItems([]); setIsBulkModalOpen(true); }}
                            icon={<Upload className="w-5 h-5" />}
                            variant="secondary"
                        >
                            Bulk Upload
                        </AdminButton>
                        <AdminButton
                            onClick={() => { resetForm(); setIsEditing(true); }}
                            icon={<Plus className="w-5 h-5" />}
                        >
                            Add Resource
                        </AdminButton>
                    </div>
                </div>

                {/* Breadcrumbs */}
                <div className="flex items-center gap-2 text-sm text-muted-foreground bg-card p-3 rounded-lg border border-border overflow-x-auto">
                    <button
                        onClick={() => handleNavigateBreadcrumb(-1)}
                        className={`hover:text-blue-500 font-medium ${currentFolderId === null ? "text-foreground font-bold" : ""}`}
                    >
                        Home
                    </button>
                    {breadcrumbs.map((crumb, index) => (
                        <div key={crumb.id} className="flex items-center gap-2">
                            <span>/</span>
                            <button
                                onClick={() => handleNavigateBreadcrumb(index)}
                                className={`hover:text-blue-500 font-medium ${index === breadcrumbs.length - 1 ? "text-foreground font-bold" : ""}`}
                            >
                                {crumb.title}
                            </button>
                        </div>
                    ))}
                </div>
            </div>

            {loading ? (
                <div className="flex justify-center py-20"><Loader2 className="w-8 h-8 animate-spin text-blue-500" /></div>
            ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                    <AnimatePresence>
                        {resources.map((resource, index) => {
                            const isPdf = isPdfUrl(resource.url, resource.type);

                            return (
                                <motion.div
                                    key={resource.id}
                                    layout
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    className={`bg-card border rounded-xl overflow-hidden shadow-sm group hover:shadow-md transition-all flex flex-col justify-between ${resource.type === 'folder'
                                        ? 'border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-900/10'
                                        : 'border-border'
                                        }`}
                                >
                                    {/* Top Content Area */}
                                    <div
                                        className="p-5 flex gap-4 items-start cursor-pointer flex-1"
                                        onClick={() => resource.type === 'folder' ? handleEnterFolder(resource) : null}
                                    >
                                        <div className={`w-14 h-18 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden ${resource.type === 'folder' ? 'bg-blue-100/60 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400' : 'bg-muted text-muted-foreground'}`}>
                                            {resource.coverImage ? (
                                                <img src={resource.coverImage} className="w-full h-full object-cover rounded-lg" alt={resource.title} />
                                            ) : isPdf ? (
                                                <PdfCoverThumbnail url={resource.url} alt={resource.title} />
                                            ) : (
                                                resource.type === 'folder' ? <ModernFolderIcon className="w-10 h-8" /> : <LinkIcon className="w-6 h-6" />
                                            )}
                                        </div>

                                        <div className="flex-1 min-w-0">
                                            <h3 className="font-bold text-base text-foreground leading-tight line-clamp-2">{resource.title}</h3>
                                            <p className="text-xs text-muted-foreground line-clamp-2 mt-1">{resource.description || (resource.type === 'folder' ? "Folder" : "No description")}</p>
                                            <div className="mt-2">
                                                <span className="text-[10px] uppercase font-bold tracking-wider opacity-75 border border-border px-2 py-0.5 rounded-md bg-muted/40 inline-block">
                                                    {resource.type}
                                                </span>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Bottom Dedicated Action Bar */}
                                    <div className="px-4 py-3 bg-muted/20 border-t border-border flex items-center justify-between gap-2">
                                        {/* Reorder Buttons */}
                                        <div className="flex items-center gap-1">
                                            <AdminButton
                                                onClick={(e) => { e.stopPropagation(); moveItem(index, "up"); }}
                                                disabled={index === 0}
                                                size="sm"
                                                variant="secondary"
                                                icon={<ArrowUp className="w-3.5 h-3.5" />}
                                                title="Move Up"
                                            />
                                            <AdminButton
                                                onClick={(e) => { e.stopPropagation(); moveItem(index, "down"); }}
                                                disabled={index === resources.length - 1}
                                                size="sm"
                                                variant="secondary"
                                                icon={<ArrowDown className="w-3.5 h-3.5" />}
                                                title="Move Down"
                                            />
                                        </div>

                                        {/* Item Actions */}
                                        <div className="flex items-center gap-1.5">
                                            {isPdf && (
                                                <AdminButton
                                                    onClick={(e) => { e.stopPropagation(); setSelectedReaderResource(resource); }}
                                                    size="sm"
                                                    variant="secondary"
                                                    icon={<BookOpen className="w-3.5 h-3.5 text-accent" />}
                                                    title="Read PDF"
                                                >
                                                    <span className="hidden sm:inline text-xs text-accent font-bold">Read</span>
                                                </AdminButton>
                                            )}
                                            <AdminButton
                                                onClick={(e) => { e.stopPropagation(); setCurrentResource(resource); setIsEditing(true); }}
                                                size="sm"
                                                variant="secondary"
                                                icon={<FileText className="w-3.5 h-3.5" />}
                                                title="Edit"
                                            />
                                            <AdminButton
                                                onClick={(e) => { e.stopPropagation(); handleDelete(resource.id); }}
                                                size="sm"
                                                variant="danger"
                                                icon={<X className="w-3.5 h-3.5" />}
                                                title="Delete"
                                            />
                                        </div>
                                    </div>
                                </motion.div>
                            );
                        })}
                    </AnimatePresence>
                    {resources.length === 0 && (
                        <div className="col-span-full py-20 text-center text-muted-foreground">
                            No items in this folder.
                        </div>
                    )}
                </div>
            )}

            {/* Single Edit Modal */}
            <AnimatePresence>
                {isEditing && (
                    <motion.div
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/50 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                        onClick={() => setIsEditing(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                            className="bg-card w-full max-w-xl rounded-2xl shadow-xl overflow-hidden border border-border"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="p-6 border-b border-border flex justify-between items-center">
                                <h3 className="text-xl font-bold flex items-center gap-2">
                                    {currentResource.id ? 'Edit' : 'Add'} {currentResource.type === 'folder' ? 'Folder' : 'Resource'}
                                </h3>
                                <button onClick={() => setIsEditing(false)} className="p-2 hover:bg-muted rounded-full">
                                    <X className="w-5 h-5 text-muted-foreground" />
                                </button>
                            </div>

                            <div className="p-6 space-y-4 max-h-[70vh] overflow-y-auto">
                                {/* Type Selector (Only if Creating New) */}
                                {!currentResource.id && (
                                    <div className="flex gap-2 p-1 bg-muted rounded-lg mb-4">
                                        {['link', 'file', 'folder'].map(t => (
                                            <button
                                                key={t}
                                                onClick={() => setCurrentResource(prev => ({ ...prev, type: t as any }))}
                                                className={`flex-1 py-1.5 text-sm font-medium rounded-md capitalize transition-all ${currentResource.type === t ? 'bg-background shadow-sm text-foreground' : 'text-muted-foreground hover:text-foreground'}`}
                                            >
                                                {t}
                                            </button>
                                        ))}
                                    </div>
                                )}

                                <div>
                                    <label className="text-xs font-bold text-muted-foreground uppercase mb-1 block">Title</label>
                                    <input
                                        type="text"
                                        value={currentResource.title}
                                        onChange={e => setCurrentResource({ ...currentResource, title: e.target.value })}
                                        className="w-full p-2 border border-input rounded-lg bg-background text-foreground"
                                        placeholder="Resource Title..."
                                        autoFocus
                                    />
                                </div>

                                {currentResource.type !== 'folder' && (
                                    <>
                                        <div>
                                            <label className="text-xs font-bold text-muted-foreground uppercase mb-1 block">Date</label>
                                            <input
                                                type="date"
                                                value={currentResource.date ? currentResource.date.split('T')[0] : new Date().toISOString().split('T')[0]}
                                                onChange={e => setCurrentResource({ ...currentResource, date: e.target.value })}
                                                className="w-full p-2 border border-input rounded-lg bg-background text-foreground"
                                            />
                                        </div>
                                        <div>
                                            <label className="text-xs font-bold text-muted-foreground uppercase mb-1 block">Cover Image (Optional - Auto generated from PDF page 1 if empty)</label>
                                            <MediaInput
                                                value={currentResource.coverImage}
                                                onChange={(url) => setCurrentResource(prev => ({ ...prev, coverImage: url }))}
                                                folder="resources/covers"
                                            />
                                        </div>
                                    </>
                                )}

                                <div>
                                    <label className="text-xs font-bold text-muted-foreground uppercase mb-1 block">Description</label>
                                    <textarea
                                        value={currentResource.description}
                                        onChange={e => setCurrentResource({ ...currentResource, description: e.target.value })}
                                        className="w-full p-2 border border-input rounded-lg bg-background text-foreground h-20"
                                        placeholder="Optional description..."
                                    />
                                </div>

                                {currentResource.type === 'file' && (
                                    <div>
                                        <MediaInput
                                            label="PDF Document (Stored directly in Cloudflare R2)"
                                            value={currentResource.url || ""}
                                            onFileSelect={(file) => {
                                                // Extract filename without extension as default title if title is empty
                                                const cleanTitle = file.name.replace(/\.[^/.]+$/, "");
                                                setCurrentResource(prev => ({
                                                    ...prev,
                                                    title: prev.title || cleanTitle
                                                }));
                                            }}
                                            onChange={async (url) => {
                                                setCurrentResource(prev => ({ ...prev, url: url, type: "file" }));
                                                if (url && isPdfUrl(url, "file") && !currentResource.coverImage) {
                                                    const autoCover = await generateAndUploadPdfCover(url);
                                                    if (autoCover) {
                                                        setCurrentResource(prev => ({ ...prev, coverImage: autoCover }));
                                                    }
                                                }
                                            }}
                                            placeholder="Upload PDF File or enter PDF file URL"
                                            accept="application/pdf"
                                            folder="resources"
                                        />
                                    </div>
                                )}

                                {currentResource.type === 'link' && (
                                    <div>
                                        <label className="text-xs font-bold text-muted-foreground uppercase mb-1 block">URL</label>
                                        <input
                                            type="url"
                                            value={currentResource.url}
                                            onChange={e => setCurrentResource({ ...currentResource, url: e.target.value })}
                                            className="w-full p-2 border border-input rounded-lg bg-background text-foreground"
                                            placeholder="https://..."
                                        />
                                    </div>
                                )}
                            </div>

                            <div className="p-4 border-t border-border flex justify-end gap-2 bg-muted/10">
                                <AdminButton onClick={() => setIsEditing(false)} variant="secondary">Cancel</AdminButton>
                                <AdminButton
                                    onClick={handleSave}
                                    isLoading={saving}
                                    icon={<Save className="w-4 h-4" />}
                                >
                                    Save
                                </AdminButton>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Bulk Upload Modal */}
            <AnimatePresence>
                {isBulkModalOpen && (
                    <motion.div
                        initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
                        className="fixed inset-0 bg-black/60 backdrop-blur-sm z-50 flex items-center justify-center p-4"
                        onClick={() => !isBulkUploading && setIsBulkModalOpen(false)}
                    >
                        <motion.div
                            initial={{ scale: 0.95, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} exit={{ scale: 0.95, opacity: 0 }}
                            className="bg-card w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden border border-border"
                            onClick={e => e.stopPropagation()}
                        >
                            <div className="p-6 border-b border-border flex justify-between items-center bg-muted/20">
                                <div>
                                    <h3 className="text-xl font-bold flex items-center gap-2">
                                        <Upload className="w-5 h-5 text-accent" /> Bulk Upload PDF Documents
                                    </h3>
                                    <p className="text-xs text-muted-foreground mt-1">
                                        Select multiple files at once. Titles are auto-generated from filenames (without extension) and covers from page 1.
                                    </p>
                                </div>
                                <button
                                    onClick={() => setIsBulkModalOpen(false)}
                                    disabled={isBulkUploading}
                                    className="p-2 hover:bg-muted rounded-full disabled:opacity-50"
                                >
                                    <X className="w-5 h-5 text-muted-foreground" />
                                </button>
                            </div>

                            <div className="p-6 space-y-4 max-h-[65vh] overflow-y-auto">
                                {bulkSuccessMessage && (
                                    <div className="p-4 bg-emerald-500/15 border border-emerald-500/30 text-emerald-600 dark:text-emerald-400 rounded-xl flex items-center justify-center gap-2 text-sm font-bold animate-pulse">
                                        <Check className="w-5 h-5 text-emerald-500" /> {bulkSuccessMessage}
                                    </div>
                                )}

                                {/* File Dropzone Input */}
                                <label className={`flex flex-col items-center justify-center p-8 border-2 border-dashed border-border rounded-xl cursor-pointer hover:bg-muted/30 transition-colors ${isBulkUploading ? 'pointer-events-none opacity-50' : ''}`}>
                                    <input
                                        type="file"
                                        multiple
                                        accept="application/pdf,image/*"
                                        className="hidden"
                                        onChange={handleBulkFileSelect}
                                        disabled={isBulkUploading}
                                    />
                                    <div className="p-3 bg-muted rounded-full mb-3 text-accent">
                                        <Upload className="w-8 h-8" />
                                    </div>
                                    <span className="text-base font-bold text-foreground">Click or Drag Files to Upload</span>
                                    <span className="text-xs text-muted-foreground mt-1">Select multiple PDFs or documents at once</span>
                                </label>

                                {/* Selected Files Queue */}
                                {bulkItems.length > 0 && (
                                    <div className="space-y-3 pt-2">
                                        <div className="flex justify-between items-center">
                                            <h4 className="text-xs font-bold uppercase tracking-wider text-muted-foreground">
                                                Selected Files ({bulkItems.length})
                                            </h4>
                                            {!isBulkUploading && (
                                                <button
                                                    onClick={() => setBulkItems([])}
                                                    className="text-xs text-red-500 hover:underline font-semibold"
                                                >
                                                    Clear All
                                                </button>
                                            )}
                                        </div>

                                        <div className="space-y-2 max-h-60 overflow-y-auto pr-1">
                                            {bulkItems.map((item, idx) => (
                                                <div
                                                    key={idx}
                                                    className="flex items-center gap-3 p-3 bg-muted/40 rounded-xl border border-border"
                                                >
                                                    <div className="w-8 h-8 rounded-lg bg-accent/10 text-accent flex items-center justify-center flex-shrink-0 font-bold text-xs">
                                                        {idx + 1}
                                                    </div>

                                                    <div className="flex-1 min-w-0">
                                                        <input
                                                            type="text"
                                                            value={item.title}
                                                            onChange={(e) => updateBulkItemTitle(idx, e.target.value)}
                                                            disabled={isBulkUploading}
                                                            className="w-full bg-background border border-input px-2.5 py-1 rounded-md text-xs font-bold text-foreground outline-none focus:ring-1 focus:ring-accent"
                                                            placeholder="Title..."
                                                        />
                                                        <p className="text-[10px] text-muted-foreground truncate mt-0.5">
                                                            Filename: {item.file.name} ({(item.file.size / 1024 / 1024).toFixed(2)} MB)
                                                        </p>
                                                    </div>

                                                    {/* Status Indicator */}
                                                    <div className="flex items-center gap-2 flex-shrink-0">
                                                        {item.status === "pending" && <span className="text-xs text-muted-foreground">Ready</span>}
                                                        {item.status === "uploading" && (
                                                            <span className="text-xs text-blue-500 font-semibold flex items-center gap-1">
                                                                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Uploading to R2...
                                                            </span>
                                                        )}
                                                        {item.status === "generating_cover" && (
                                                            <span className="text-xs text-orange-500 font-semibold flex items-center gap-1">
                                                                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Generating Cover...
                                                            </span>
                                                        )}
                                                        {item.status === "saving" && (
                                                            <span className="text-xs text-purple-500 font-semibold flex items-center gap-1">
                                                                <Loader2 className="w-3.5 h-3.5 animate-spin" /> Saving...
                                                            </span>
                                                        )}
                                                        {item.status === "done" && (
                                                            <span className="text-xs text-emerald-500 font-bold flex items-center gap-1">
                                                                <Check className="w-4 h-4 text-emerald-500" /> Done
                                                            </span>
                                                        )}
                                                        {item.status === "error" && (
                                                            <span className="text-xs text-red-500 font-bold flex items-center gap-1" title={item.errorMsg}>
                                                                <AlertCircle className="w-4 h-4 text-red-500" /> Failed
                                                            </span>
                                                        )}

                                                        {!isBulkUploading && (
                                                            <button
                                                                onClick={() => removeBulkItem(idx)}
                                                                className="p-1 hover:bg-red-500/10 text-muted-foreground hover:text-red-500 rounded-md"
                                                            >
                                                                <X className="w-4 h-4" />
                                                            </button>
                                                        )}
                                                    </div>
                                                </div>
                                            ))}
                                        </div>
                                    </div>
                                )}
                            </div>

                            <div className="p-4 border-t border-border flex justify-between items-center bg-muted/10">
                                <span className="text-xs text-muted-foreground font-medium">
                                    Target Location: <span className="font-bold text-foreground">{breadcrumbs.length > 0 ? breadcrumbs[breadcrumbs.length - 1].title : "Home (Root)"}</span>
                                </span>

                                <div className="flex gap-2">
                                    <AdminButton
                                        onClick={() => setIsBulkModalOpen(false)}
                                        variant="secondary"
                                        disabled={isBulkUploading}
                                    >
                                        Cancel
                                    </AdminButton>
                                    <AdminButton
                                        onClick={processBulkUpload}
                                        isLoading={isBulkUploading}
                                        disabled={bulkItems.length === 0 || bulkItems.every(i => i.status === "done")}
                                        icon={<Upload className="w-4 h-4" />}
                                    >
                                        {isBulkUploading ? "Processing Uploads..." : `Upload All (${bulkItems.length} files)`}
                                    </AdminButton>
                                </div>
                            </div>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>

            {/* Admin Reader Modal */}
            {selectedReaderResource && (
                <MagazineReader
                    magazine={{
                        id: selectedReaderResource.id,
                        title: selectedReaderResource.title,
                        date: selectedReaderResource.date,
                        url: selectedReaderResource.url,
                        coverUrl: selectedReaderResource.coverImage
                    }}
                    onClose={() => setSelectedReaderResource(null)}
                />
            )}
        </div>
    );
}
