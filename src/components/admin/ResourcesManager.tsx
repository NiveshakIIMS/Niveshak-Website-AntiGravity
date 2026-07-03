/* eslint-disable @typescript-eslint/no-explicit-any */
"use client";

import { useState, useEffect } from "react";
import { Plus, Link as LinkIcon, FileText, Image as ImageIcon, Save, Loader2, X, BookOpen } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { dataService, Resource } from "@/services/dataService";
import { uploadService } from "@/services/uploadService";
import MediaInput from "./MediaInput";
import { formatDateIndian } from "@/lib/dateUtils";
import AdminButton from "./AdminButton";
import PdfCoverThumbnail from "../PdfCoverThumbnail";
import MagazineReader from "../MagazineReader";
import { isPdfUrl, generateAndUploadPdfCover } from "@/lib/pdfUtils";

export default function ResourcesManager() {
    const [resources, setResources] = useState<Resource[]>([]);
    const [loading, setLoading] = useState(true);
    const [saving, setSaving] = useState(false);
    const [selectedReaderResource, setSelectedReaderResource] = useState<Resource | null>(null);

    // Folder State
    const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
    const [breadcrumbs, setBreadcrumbs] = useState<{ id: string, title: string }[]>([]);

    // Form State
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
            let finalResource = { ...currentResource };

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

    return (
        <div className="p-4 sm:p-8 space-y-6 sm:space-y-8 bg-background min-h-full">
            <div className="flex flex-col gap-4">
                <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
                    <div>
                        <h2 className="text-3xl font-bold text-foreground">Resources</h2>
                        <p className="text-muted-foreground">Manage documents, links, and folders.</p>
                    </div>
                    <div className="flex gap-2">
                        <AdminButton
                            onClick={() => { resetForm(); setCurrentResource(prev => ({ ...prev, type: 'folder' })); setIsEditing(true); }}
                            icon={<Plus className="w-5 h-5" />}
                        >
                            New Folder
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
                        {resources.map((resource) => {
                            const isPdf = isPdfUrl(resource.url, resource.type);

                            return (
                                <motion.div
                                    key={resource.id}
                                    layout
                                    initial={{ opacity: 0, scale: 0.95 }}
                                    animate={{ opacity: 1, scale: 1 }}
                                    exit={{ opacity: 0, scale: 0.95 }}
                                    className={`bg-card border rounded-xl overflow-hidden shadow-sm group hover:shadow-md transition-all ${resource.type === 'folder'
                                        ? 'border-blue-200 dark:border-blue-900/50 bg-blue-50/50 dark:bg-blue-900/10 cursor-pointer'
                                        : 'border-border'
                                        }`}
                                >
                                    <div
                                        className="p-5 flex gap-4 cursor-pointer"
                                        onClick={() => resource.type === 'folder' ? handleEnterFolder(resource) : null}
                                    >
                                        <div className={`w-16 h-20 rounded-lg flex items-center justify-center flex-shrink-0 overflow-hidden ${resource.type === 'folder' ? 'bg-blue-100 text-blue-600 dark:bg-blue-900 dark:text-blue-400' : 'bg-muted text-muted-foreground'}`}>
                                            {resource.coverImage ? (
                                                <img src={resource.coverImage} className="w-full h-full object-cover rounded-lg" alt={resource.title} />
                                            ) : isPdf ? (
                                                <PdfCoverThumbnail url={resource.url} alt={resource.title} />
                                            ) : (
                                                resource.type === 'folder' ? <div className="w-8 h-8">📁</div> : <LinkIcon className="w-8 h-8" />
                                            )}
                                        </div>

                                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                                            <div>
                                                <div className="flex justify-between items-start">
                                                    <h3 className="font-bold text-foreground truncate">{resource.title}</h3>
                                                    <div className="flex gap-1">
                                                        {isPdf && (
                                                            <AdminButton
                                                                onClick={(e) => { e.stopPropagation(); setSelectedReaderResource(resource); }}
                                                                size="sm"
                                                                variant="secondary"
                                                                icon={<BookOpen className="w-4 h-4 text-accent" />}
                                                                title="Read PDF"
                                                            />
                                                        )}
                                                        <AdminButton
                                                            onClick={(e) => { e.stopPropagation(); setCurrentResource(resource); setIsEditing(true); }}
                                                            size="sm"
                                                            variant="secondary"
                                                            icon={<FileText className="w-4 h-4" />}
                                                        />
                                                        <AdminButton
                                                            onClick={(e) => { e.stopPropagation(); handleDelete(resource.id); }}
                                                            size="sm"
                                                            variant="danger"
                                                            icon={<X className="w-4 h-4" />}
                                                        />
                                                    </div>
                                                </div>
                                                <p className="text-sm text-muted-foreground line-clamp-1 mt-1">{resource.description || (resource.type === 'folder' ? "Folder" : "No description")}</p>
                                            </div>

                                            <div className="flex items-center gap-2 mt-2">
                                                <span className="text-[10px] uppercase font-bold tracking-wider opacity-70 border border-border px-1.5 py-0.5 rounded-md">
                                                    {resource.type}
                                                </span>
                                                {resource.type !== 'folder' && <span className="text-xs text-muted-foreground">{formatDateIndian(resource.date)}</span>}
                                            </div>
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

            {/* Edit Modal */}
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
                                        placeholder="Name..."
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
