/* eslint-disable @typescript-eslint/no-explicit-any, react-hooks/set-state-in-effect */
"use client";

import { useState, useMemo, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { dataService, Resource } from "@/services/dataService";
import { FileText, Link as LinkIcon, ExternalLink, Search, Grid, List, Loader2, BookOpen, ArrowLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/lib/supabaseClient";
import MagazineReader from "../MagazineReader";
import PdfCoverThumbnail from "../PdfCoverThumbnail";
import ModernFolderIcon from "../ModernFolderIcon";
import { isPdfUrl } from "@/lib/pdfUtils";

interface ResourcesSectionProps {
    resources?: Resource[];
    showTitle?: boolean;
    limit?: number;
    bgColor?: string;
}

export default function ResourcesSection({ resources: initialResources = [], showTitle = true, limit, bgColor = "bg-muted/30" }: ResourcesSectionProps) {
    const [resources, setResources] = useState<Resource[]>(initialResources);
    const [isLoading, setIsLoading] = useState(initialResources.length === 0);
    const [selectedReaderResource, setSelectedReaderResource] = useState<Resource | null>(null);

    useEffect(() => {
        if (initialResources.length === 0) {
            setIsLoading(true);
        }

        const fetchFreshResources = () => {
            dataService.getResources().then(freshResources => {
                if (freshResources && freshResources.length > 0) {
                    setResources(freshResources);
                }
            }).catch(err => console.error("Error fetching resources in background:", err))
              .finally(() => setIsLoading(false));
        };

        fetchFreshResources();

        const channel = supabase
            .channel("realtime-resources")
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "resources" },
                () => {
                    fetchFreshResources();
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [initialResources]);

    // State
    const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
    const [viewMode, setViewMode] = useState<"grid" | "list">("grid");
    const [sortBy, setSortBy] = useState<"custom" | "date" | "name">("custom");
    const [searchQuery, setSearchQuery] = useState("");

    // Filter Logic
    const isHomepage = !!limit;

    const filteredResources = useMemo(() => {
        if (isHomepage) {
            // Flatten and just take top X recent files/links
            return resources
                .filter(r => r.type !== 'folder')
                .slice(0, limit);
        }

        // Folder Mode
        const items = resources.filter(r => {
            // Match parent
            const matchesParent = (r.parentId || null) === currentFolderId;
            // Search override: If searching, search EVERYTHING (flat)
            if (searchQuery) {
                return r.title.toLowerCase().includes(searchQuery.toLowerCase());
            }
            return matchesParent;
        });

        // Sort
        items.sort((a, b) => {
            // Always folders first
            if (a.type === 'folder' && b.type !== 'folder') return -1;
            if (a.type !== 'folder' && b.type === 'folder') return 1;

            if (sortBy === 'custom') {
                return (a.displayOrder ?? 0) - (b.displayOrder ?? 0);
            } else if (sortBy === 'date') {
                return new Date(b.date).getTime() - new Date(a.date).getTime();
            } else {
                return a.title.localeCompare(b.title);
            }
        });

        return items;
    }, [resources, currentFolderId, limit, isHomepage, sortBy, searchQuery]);

    const folders = useMemo(() => filteredResources.filter(r => r.type === 'folder'), [filteredResources]);
    const files = useMemo(() => filteredResources.filter(r => r.type !== 'folder'), [filteredResources]);

    const getFolderItemCount = useCallback((folderId: string) => {
        return resources.filter(r => (r.parentId || null) === folderId).length;
    }, [resources]);

    const formatFolderDate = useCallback((dateStr?: string) => {
        if (!dateStr) return '';
        try {
            const d = new Date(dateStr);
            if (isNaN(d.getTime())) return '';
            const day = d.getDate();
            const monthNames = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
            const month = monthNames[d.getMonth()];
            const year = d.getFullYear();
            const currentYear = new Date().getFullYear();
            if (year === currentYear) {
                return `${day} ${month}`;
            }
            return `${day} ${month} ${year}`;
        } catch {
            return '';
        }
    }, []);

    // Breadcrumbs Logic
    const breadcrumbs = useMemo(() => {
        if (isHomepage || !currentFolderId) return [];
        const crumbs: { id: string; title: string }[] = [];
        let curr: string | null = currentFolderId;

        let depth = 0;
        // Limit depth to prevent potential infinite loops
        while (curr && depth < 20) {
            const folder = resources.find(r => r.id === curr);
            if (folder) {
                crumbs.unshift({ id: folder.id, title: folder.title });
                curr = folder.parentId || null;
                depth++;
            } else {
                break;
            }
        }
        return crumbs;
    }, [currentFolderId, resources, isHomepage]);

    if (isLoading) {
        return (
            <section className={`py-20 px-4 ${bgColor}`}>
                <div className="max-w-7xl mx-auto text-center">
                    {showTitle && (
                        <h2 className="text-3xl font-bold mb-12 text-foreground">
                            <span className="text-accent">Resources</span>
                        </h2>
                    )}
                    <div className="flex justify-center items-center py-12">
                        <Loader2 className="w-8 h-8 animate-spin text-accent" />
                    </div>
                </div>
            </section>
        );
    }

    if (!resources.length) {
        return (
            <section className={`py-20 px-4 ${bgColor}`}>
                <div className="max-w-7xl mx-auto text-center">
                    {showTitle && (
                        <h2 className="text-3xl font-bold mb-12 text-foreground">
                            <span className="text-accent">Resources</span>
                        </h2>
                    )}
                    <div className="p-12 border-2 border-dashed border-muted rounded-3xl bg-card/50">
                        <FileText className="w-12 h-12 text-muted-foreground mx-auto mb-4" />
                        <h3 className="text-xl font-bold">No Resources Found</h3>
                        <p className="text-muted-foreground mt-2">Check back later for updates.</p>
                    </div>
                </div>
            </section>
        );
    }

    return (
        <section className={`py-20 px-4 ${bgColor} transition-colors duration-300`}>
            <div className="max-w-7xl mx-auto space-y-8">
                {showTitle && (
                    <div className="text-center mb-12">
                        <h2 className="text-3xl md:text-4xl font-bold text-foreground">
                            <span className="text-accent">Resources</span>
                        </h2>
                        {!isHomepage && <p className="text-muted-foreground mt-2 max-w-xl mx-auto">Browse our collection of documents, links, and folders.</p>}
                        {currentFolderId !== null && (
                            <div className="mt-4">
                                <button
                                    onClick={() => setCurrentFolderId(null)}
                                    className="inline-flex items-center gap-2 text-accent hover:underline font-medium text-sm transition-all"
                                >
                                    <ArrowLeft className="w-4 h-4" /> Back to Resources Section
                                </button>
                            </div>
                        )}
                    </div>
                )}

                {/* Toolbar (Only for Full Page) */}
                {!isHomepage && (
                    <div className="max-w-5xl mx-auto bg-card p-3 rounded-2xl border border-border shadow-sm flex flex-col md:flex-row items-center gap-4">

                        {/* 1. Breadcrumbs (Left) */}
                        <div className="w-full md:w-auto flex items-center gap-4 overflow-x-auto no-scrollbar flex-shrink-0">
                            {searchQuery ? (
                                <button onClick={() => setSearchQuery("")} className="flex items-center gap-2 text-blue-600 font-bold whitespace-nowrap">
                                    <span className="text-xs bg-blue-100 dark:bg-blue-900 px-2 py-1 rounded-full">Clear Search</span>
                                </button>
                            ) : (
                                <div className="flex items-center gap-2 text-sm text-foreground whitespace-nowrap">
                                    <button
                                        onClick={() => setCurrentFolderId(null)}
                                        className={`hover:text-blue-500 font-medium ${currentFolderId === null ? 'font-bold' : ''}`}
                                    >
                                        Home
                                    </button>
                                    {breadcrumbs.map((crumb) => (
                                        <div key={crumb.id} className="flex items-center gap-2">
                                            <span className="text-muted-foreground">/</span>
                                            <button
                                                onClick={() => setCurrentFolderId(crumb.id)}
                                                className="hover:text-blue-500 font-medium"
                                            >
                                                {crumb.title}
                                            </button>
                                        </div>
                                    ))}
                                </div>
                            )}
                        </div>

                        {/* 2. Search (Center) */}
                        <div className="w-full md:flex-1 flex justify-center order-2 md:order-none">
                            <div className="relative w-full max-w-md">
                                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
                                <input
                                    type="text"
                                    placeholder="Search resources..."
                                    value={searchQuery}
                                    onChange={e => setSearchQuery(e.target.value)}
                                    className="w-full pl-9 pr-4 py-2 text-sm bg-muted rounded-xl outline-none focus:ring-2 focus:ring-blue-500 transition-all"
                                />
                            </div>
                        </div>

                        {/* 3. Controls (Right) */}
                        <div className="w-full md:w-auto flex items-center justify-between md:justify-end gap-3 order-3 md:order-none">
                            <select
                                value={sortBy}
                                onChange={(e) => setSortBy(e.target.value as any)}
                                className="bg-background text-foreground text-sm font-medium outline-none cursor-pointer rounded px-1"
                            >
                                <option value="custom">Default Order</option>
                                <option value="name">A-Z</option>
                                <option value="date">Newest First</option>
                            </select>

                            <div className="h-4 w-px bg-border hidden md:block" />

                            <div className="bg-muted rounded-lg p-1 flex gap-1">
                                <button onClick={() => setViewMode('grid')} className={`p-1.5 rounded-md ${viewMode === 'grid' ? 'bg-background shadow-sm' : 'text-muted-foreground'}`}>
                                    <Grid className="w-4 h-4" />
                                </button>
                                <button onClick={() => setViewMode('list')} className={`p-1.5 rounded-md ${viewMode === 'list' ? 'bg-background shadow-sm' : 'text-muted-foreground'}`}>
                                    <List className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Content */}
                {viewMode === 'grid' ? (
                    <div className="space-y-8">
                        {/* 1. Folders Section */}
                        {folders.length > 0 && (
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                                        <span>Folders</span>
                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-blue-100 text-blue-700 dark:bg-blue-900/50 dark:text-blue-300 font-bold">
                                            {folders.length}
                                        </span>
                                    </h3>
                                </div>
                                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5 sm:gap-4">
                                    <AnimatePresence mode="popLayout">
                                        {folders.map((folder) => {
                                            const childCount = getFolderItemCount(folder.id);
                                            return (
                                                <motion.div
                                                    key={folder.id}
                                                    layout
                                                    initial={{ opacity: 0, scale: 0.95 }}
                                                    animate={{ opacity: 1, scale: 1 }}
                                                    exit={{ opacity: 0, scale: 0.95 }}
                                                    onClick={() => setCurrentFolderId(folder.id)}
                                                    className="group flex items-center gap-3.5 sm:gap-4 p-3.5 sm:p-4 bg-card border border-blue-200/70 dark:border-blue-900/40 hover:border-blue-400 dark:hover:border-blue-600 rounded-2xl hover:shadow-md transition-all cursor-pointer bg-gradient-to-r from-blue-50/40 via-card to-card dark:from-blue-950/20 dark:via-card dark:to-card active:scale-[0.99]"
                                                >
                                                    {folder.coverImage ? (
                                                        <div className="w-12 h-10 sm:w-14 sm:h-11 rounded-lg overflow-hidden shrink-0 border border-border">
                                                            <img src={folder.coverImage} alt="" className="w-full h-full object-cover" />
                                                        </div>
                                                    ) : (
                                                        <ModernFolderIcon className="w-12 h-10 sm:w-14 sm:h-11 shrink-0" hasItems={childCount > 0} />
                                                    )}
                                                    <div className="flex-1 min-w-0">
                                                        <h4 className="font-semibold text-sm sm:text-base text-foreground truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                                            {folder.title}
                                                        </h4>
                                                        <p className="text-xs text-muted-foreground truncate mt-0.5">
                                                            {childCount} {childCount === 1 ? 'item' : 'items'}
                                                            {folder.date ? ` | ${formatFolderDate(folder.date)}` : ''}
                                                            {folder.description ? ` • ${folder.description}` : ''}
                                                        </p>
                                                    </div>
                                                    <div className="w-7 h-7 rounded-full bg-blue-50 dark:bg-blue-900/30 flex items-center justify-center text-blue-600 dark:text-blue-400 opacity-60 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0">
                                                        <ChevronRight className="w-4 h-4" />
                                                    </div>
                                                </motion.div>
                                            );
                                        })}
                                    </AnimatePresence>
                                </div>
                            </div>
                        )}

                        {/* 2. Files & Documents Section */}
                        {files.length > 0 && (
                            <div className="space-y-4">
                                {folders.length > 0 && (
                                    <h3 className="text-xs font-bold uppercase tracking-wider text-muted-foreground flex items-center gap-2">
                                        <span>Files & Documents</span>
                                        <span className="text-[10px] px-2 py-0.5 rounded-full bg-muted font-bold text-foreground">
                                            {files.length}
                                        </span>
                                    </h3>
                                )}
                                <div className={files.length < 3 ? "flex flex-wrap justify-center sm:justify-start gap-6" : "grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"}>
                                    <AnimatePresence mode="popLayout">
                                        {files.map((resource) => {
                                            const isPdf = isPdfUrl(resource.url, resource.type);
                                            return (
                                                <motion.div
                                                    key={resource.id}
                                                    layout
                                                    initial={{ opacity: 0, scale: 0.95 }}
                                                    animate={{ opacity: 1, scale: 1 }}
                                                    exit={{ opacity: 0, scale: 0.95 }}
                                                    className={`group flex flex-col justify-between bg-card border border-border rounded-2xl overflow-hidden hover:shadow-lg transition-all ${files.length < 3 ? 'w-full md:w-[350px]' : ''}`}
                                                >
                                                    <div>
                                                        <div className="aspect-[16/10] bg-muted relative overflow-hidden isolate">
                                                            {resource.coverImage ? (
                                                                <img src={resource.coverImage} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" alt={resource.title} />
                                                            ) : isPdf ? (
                                                                <PdfCoverThumbnail url={resource.url} alt={resource.title} />
                                                            ) : (
                                                                <div className="w-full h-full flex items-center justify-center">
                                                                    <LinkIcon className="w-12 h-12 text-muted-foreground/50" />
                                                                </div>
                                                            )}

                                                            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2 backdrop-blur-[2px] z-10">
                                                                {isPdf ? (
                                                                    <button
                                                                        onClick={(e) => {
                                                                            e.stopPropagation();
                                                                            setSelectedReaderResource(resource);
                                                                        }}
                                                                        className="px-5 py-2.5 bg-accent text-white rounded-full font-bold text-sm flex items-center gap-2 hover:bg-blue-600 transition-all shadow-lg hover:scale-105"
                                                                    >
                                                                        <BookOpen className="w-4 h-4" /> Read PDF
                                                                    </button>
                                                                ) : (
                                                                    <a
                                                                        href={resource.url}
                                                                        target="_blank"
                                                                        rel="noreferrer"
                                                                        className="px-4 py-2 bg-white text-black rounded-full font-bold text-sm flex items-center gap-1.5 hover:bg-white/90 transition-all shadow-lg hover:scale-105"
                                                                        onClick={e => e.stopPropagation()}
                                                                    >
                                                                        <ExternalLink className="w-4 h-4" /> Open Link
                                                                    </a>
                                                                )}
                                                            </div>
                                                        </div>
                                                        <div className="p-5">
                                                            <div className="flex items-center gap-2 mb-2">
                                                                <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-muted text-muted-foreground">
                                                                    {resource.type}
                                                                </span>
                                                            </div>
                                                            <h3 className="font-bold text-lg mb-1 line-clamp-1">{resource.title}</h3>
                                                            <p className="text-sm text-muted-foreground line-clamp-2">{resource.description || "No description"}</p>
                                                        </div>
                                                    </div>

                                                    <div className="p-5 pt-0 mt-auto">
                                                        <div className="flex gap-2 w-full pt-3 border-t border-border">
                                                            {isPdf && (
                                                                <button
                                                                    onClick={(e) => {
                                                                        e.stopPropagation();
                                                                        setSelectedReaderResource(resource);
                                                                    }}
                                                                    className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-accent text-white font-bold text-sm shadow-md shadow-accent/25 hover:bg-blue-600 active:scale-95 transition-all"
                                                                >
                                                                    <BookOpen className="w-4 h-4" /> Read
                                                                </button>
                                                            )}
                                                            <a
                                                                href={resource.url}
                                                                target="_blank"
                                                                rel="noopener noreferrer"
                                                                onClick={(e) => e.stopPropagation()}
                                                                className={`flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-muted text-muted-foreground border border-border font-bold text-sm hover:bg-muted/80 hover:text-foreground active:scale-95 transition-all ${isPdf ? "flex-1" : "w-full"}`}
                                                            >
                                                                {resource.type === 'file' ? <FileText className="w-4 h-4" /> : <ExternalLink className="w-4 h-4" />}
                                                                {resource.type === 'file' ? 'PDF' : 'Link'}
                                                            </a>
                                                        </div>
                                                    </div>
                                                </motion.div>
                                            );
                                        })}
                                    </AnimatePresence>
                                </div>
                            </div>
                        )}

                        {filteredResources.length === 0 && (
                            <div className="py-16 text-center text-muted-foreground">
                                No items found in this view.
                            </div>
                        )}
                    </div>
                ) : (
                    /* List View */
                    <div className="space-y-2.5">
                        <AnimatePresence mode="popLayout">
                            {filteredResources.map((resource) => {
                                if (resource.type === 'folder') {
                                    const childCount = getFolderItemCount(resource.id);
                                    return (
                                        <motion.div
                                            key={resource.id}
                                            layout
                                            initial={{ opacity: 0, y: 5 }}
                                            animate={{ opacity: 1, y: 0 }}
                                            exit={{ opacity: 0, scale: 0.95 }}
                                            onClick={() => setCurrentFolderId(resource.id)}
                                            className="group flex items-center gap-3.5 sm:gap-4 p-3.5 bg-card border border-blue-200/60 dark:border-blue-900/40 rounded-xl hover:border-blue-400 dark:hover:border-blue-600 hover:shadow-sm transition-all cursor-pointer bg-gradient-to-r from-blue-50/30 via-card to-card dark:from-blue-950/20 dark:via-card dark:to-card active:scale-[0.99]"
                                        >
                                            {resource.coverImage ? (
                                                <div className="w-11 h-9 rounded-lg overflow-hidden shrink-0 border border-border">
                                                    <img src={resource.coverImage} alt="" className="w-full h-full object-cover" />
                                                </div>
                                            ) : (
                                                <ModernFolderIcon className="w-11 h-9 shrink-0" hasItems={childCount > 0} />
                                            )}
                                            <div className="flex-1 min-w-0">
                                                <h4 className="font-semibold text-sm sm:text-base text-foreground truncate group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors">
                                                    {resource.title}
                                                </h4>
                                                <p className="text-xs text-muted-foreground truncate mt-0.5">
                                                    {childCount} {childCount === 1 ? 'item' : 'items'}
                                                    {resource.date ? ` | ${formatFolderDate(resource.date)}` : ''}
                                                    {resource.description ? ` • ${resource.description}` : ''}
                                                </p>
                                            </div>
                                            <ChevronRight className="w-4 h-4 text-muted-foreground opacity-50 group-hover:opacity-100 group-hover:translate-x-0.5 transition-all shrink-0" />
                                        </motion.div>
                                    );
                                }

                                const isPdf = isPdfUrl(resource.url, resource.type);
                                return (
                                    <motion.div
                                        key={resource.id}
                                        layout
                                        initial={{ opacity: 0, y: 5 }}
                                        animate={{ opacity: 1, y: 0 }}
                                        exit={{ opacity: 0, scale: 0.95 }}
                                        className="group flex items-center gap-3.5 sm:gap-4 p-3 sm:p-4 bg-card border border-border rounded-xl hover:shadow-sm transition-all"
                                    >
                                        <div className="w-10 h-10 sm:w-11 sm:h-11 rounded-lg flex-shrink-0 flex items-center justify-center overflow-hidden bg-muted text-muted-foreground">
                                            {resource.coverImage ? (
                                                <img src={resource.coverImage} alt="" className="w-full h-full object-cover" />
                                            ) : isPdf ? (
                                                <FileText className="w-5 h-5 sm:w-6 sm:h-6 text-accent" />
                                            ) : (
                                                <LinkIcon className="w-5 h-5 sm:w-6 sm:h-6" />
                                            )}
                                        </div>
                                        <div className="flex-1 min-w-0">
                                            <h4 className="font-semibold text-sm sm:text-base text-foreground truncate">{resource.title}</h4>
                                            <p className="text-xs text-muted-foreground truncate mt-0.5">
                                                {resource.description || (isPdf ? "PDF Document" : "Link")}
                                                {resource.date ? ` | ${formatFolderDate(resource.date)}` : ''}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {isPdf && (
                                                <button
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setSelectedReaderResource(resource);
                                                    }}
                                                    className="flex items-center gap-1.5 px-3 py-1.5 bg-accent text-white rounded-lg font-bold text-xs hover:bg-blue-600 transition-all shadow-sm active:scale-95"
                                                    title="Read Document"
                                                >
                                                    <BookOpen className="w-3.5 h-3.5" /> Read
                                                </button>
                                            )}
                                            <a
                                                href={resource.url}
                                                target="_blank"
                                                rel="noreferrer"
                                                className="p-2 hover:bg-muted rounded-full text-muted-foreground hover:text-foreground transition-colors"
                                                onClick={e => e.stopPropagation()}
                                                title={resource.type === 'file' ? 'Download PDF' : 'Open Link'}
                                            >
                                                <ExternalLink className="w-4 h-4 sm:w-5 sm:h-5" />
                                            </a>
                                        </div>
                                    </motion.div>
                                );
                            })}
                        </AnimatePresence>
                        {filteredResources.length === 0 && (
                            <div className="py-16 text-center text-muted-foreground">
                                No items found in this view.
                            </div>
                        )}
                    </div>
                )}

                {(!isHomepage && !limit) && (
                    <div className="text-center text-sm text-muted-foreground pt-8">
                        Showing {filteredResources.length} item(s)
                    </div>
                )}

                {/* PDF Reader Modal */}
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
        </section>
    );
}
