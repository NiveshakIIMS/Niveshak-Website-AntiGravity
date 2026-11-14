"use client";

import { useState, useEffect } from "react";
import { Plus, Trash2, Image as ImageIcon, Check, X, ArrowUp, ArrowDown } from "lucide-react";
import { dataService, HeroSlide } from "@/services/dataService";
import MediaInput from "./MediaInput";
import { motion, AnimatePresence } from "framer-motion";
import { isVideoUrl } from "@/lib/utils";
import AdminButton from "./AdminButton";

export default function HeroManager() {
    const [slides, setSlides] = useState<HeroSlide[]>([]);
    const [isEditing, setIsEditing] = useState<string | null>(null);
    const [editForm, setEditForm] = useState<HeroSlide | null>(null);
    const [isSaving, setIsSaving] = useState(false);
    const [statusFeedback, setStatusFeedback] = useState<{ type: "success" | "error"; message: string } | null>(null);

    useEffect(() => {
        dataService.getHeroSlides().then(setSlides);
    }, []);

    const showFeedback = (type: "success" | "error", message: string) => {
        setStatusFeedback({ type, message });
        setTimeout(() => setStatusFeedback(null), 4000);
    };

    const handleSave = async () => {
        if (!editForm) return;
        const newSlides = slides.map(s => s.id === editForm.id ? editForm : s);
        setSlides(newSlides);
        setIsSaving(true);
        try {
            await dataService.saveHeroSlides(newSlides);
            setIsEditing(null);
            setEditForm(null);
            showFeedback("success", "Hero slides updated and published successfully!");
        } catch (err) {
            console.error("Failed to save hero slide:", err);
            showFeedback("error", "Failed to save slide changes to database. Please check your connection.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleDelete = async (id: string) => {
        if (confirm("Are you sure you want to delete this slide?")) {
            const newSlides = slides.filter(s => s.id !== id);
            setSlides(newSlides);
            setIsSaving(true);
            try {
                await dataService.saveHeroSlides(newSlides);
                showFeedback("success", "Slide deleted successfully!");
            } catch (err) {
                console.error("Failed to delete hero slide:", err);
                showFeedback("error", "Failed to delete slide from database.");
            } finally {
                setIsSaving(false);
            }
        }
    };

    const moveSlide = async (index: number, direction: -1 | 1) => {
        const newSlides = [...slides];
        if (index + direction < 0 || index + direction >= newSlides.length) return;

        [newSlides[index], newSlides[index + direction]] = [newSlides[index + direction], newSlides[index]];
        setSlides(newSlides);
        setIsSaving(true);
        try {
            await dataService.saveHeroSlides(newSlides);
            showFeedback("success", "Slide order updated successfully!");
        } catch (err) {
            console.error("Failed to update slide order:", err);
            showFeedback("error", "Failed to update slide order in database.");
        } finally {
            setIsSaving(false);
        }
    };

    const handleAdd = async () => {
        const newSlide: HeroSlide = {
            id: Date.now().toString(),
            imageUrl: "/hero_background.png",
            title: "New Headline",
            subtitle: "New Subtitle",
            tagline: "The Finance and Investment Club of IIM Shillong",
            description: "Empowering future leaders with financial acumen, market insights, and real-world investment strategies.",
            objectFit: "cover",
            timer: 5
        };
        const newSlides = [...slides, newSlide];
        setSlides(newSlides);
        setEditForm(newSlide);
        setIsEditing(newSlide.id);
        setIsSaving(true);
        try {
            await dataService.saveHeroSlides(newSlides);
        } catch (err) {
            console.error("Failed to add new hero slide:", err);
            showFeedback("error", "Failed to create new slide in database.");
        } finally {
            setIsSaving(false);
        }
    };

    return (
        <div className="p-4 sm:p-8 space-y-6 sm:space-y-8 bg-background min-h-full">
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 border-b border-border pb-6">
                <div>
                    <h2 className="text-3xl font-bold text-foreground flex items-center gap-3">
                        <div className="p-2 bg-blue-100 dark:bg-blue-900/30 rounded-lg">
                            <ImageIcon className="w-6 h-6 text-blue-600 dark:text-blue-400" />
                        </div>
                        Hero Slider
                    </h2>
                    <p className="text-muted-foreground mt-1">Manage the rotating banner on the homepage.</p>
                </div>
                <AdminButton
                    onClick={handleAdd}
                    disabled={isSaving}
                    icon={<Plus className="w-5 h-5" />}
                >
                    Add Slide
                </AdminButton>
            </div>

            {statusFeedback && (
                <div className={`p-4 rounded-xl text-sm font-medium border flex items-center justify-between transition-all ${
                    statusFeedback.type === "success" 
                        ? "bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-200 border-emerald-300 dark:border-emerald-800" 
                        : "bg-red-50 dark:bg-red-950/40 text-red-800 dark:text-red-200 border-red-300 dark:border-red-800"
                }`}>
                    <span>{statusFeedback.message}</span>
                    <button onClick={() => setStatusFeedback(null)} className="ml-4 opacity-70 hover:opacity-100">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            <div className="space-y-6">
                <AnimatePresence>
                    {slides.map((slide, index) => (
                        <motion.div
                            key={slide.id}
                            layout
                            initial={{ opacity: 0, y: 10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.95 }}
                            className={`bg-card rounded-2xl border transition-all ${isEditing === slide.id ? "border-blue-500 shadow-lg ring-1 ring-blue-500" : "border-border shadow-sm hover:shadow-md"}`}
                        >
                            <div className="flex flex-col md:flex-row gap-6 p-4 sm:p-6">
                                {/* Preview Area */}
                                <div className="w-full md:w-64 h-40 bg-muted rounded-xl overflow-hidden relative group shrink-0 border border-border">
                                    {isVideoUrl(slide.imageUrl) ? (
                                        <video src={slide.imageUrl} className={`w-full h-full object-${slide.objectFit}`} muted playsInline loop autoPlay />
                                    ) : (
                                        <img src={slide.imageUrl || "/hero_background.png"} alt="Preview" className={`w-full h-full object-${slide.objectFit}`} />
                                    )}
                                    <div className="absolute inset-0 bg-black/40 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                                        <span className="text-white text-xs font-medium px-2 py-1 bg-black/50 rounded backdrop-blur-sm">
                                            {slide.objectFit === "cover" ? "Fill Screen" : "Original Ratio"}
                                        </span>
                                    </div>
                                </div>

                                {/* Edit Form or Display */}
                                <div className="flex-1 space-y-4">
                                    {isEditing === slide.id && editForm ? (
                                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                                            <div className="space-y-1 col-span-2">
                                                <MediaInput
                                                    label="Media Source"
                                                    value={editForm.imageUrl}
                                                    onChange={(val) => setEditForm({ ...editForm, imageUrl: val })}
                                                    accept="image/*,video/*"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Title</label>
                                                <input
                                                    type="text"
                                                    value={editForm.title}
                                                    onChange={(e) => setEditForm({ ...editForm, title: e.target.value })}
                                                    className="w-full p-2.5 rounded-lg bg-background border border-input focus:ring-2 focus:ring-blue-500 outline-none font-bold text-foreground"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Badge Text (Rotating)</label>
                                                <input
                                                    type="text"
                                                    value={editForm.subtitle}
                                                    onChange={(e) => setEditForm({ ...editForm, subtitle: e.target.value })}
                                                    placeholder="e.g., Welcome to Niveshak World"
                                                    className="w-full p-2.5 rounded-lg bg-background border border-input focus:ring-2 focus:ring-blue-500 outline-none text-foreground"
                                                />
                                            </div>
                                            <div className="space-y-1 col-span-2">
                                                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Tagline (Sub-header)</label>
                                                <input
                                                    type="text"
                                                    value={editForm.tagline || ""}
                                                    onChange={(e) => setEditForm({ ...editForm, tagline: e.target.value })}
                                                    placeholder="The Finance and Investment Club of IIM Shillong"
                                                    className="w-full p-2.5 rounded-lg bg-background border border-input focus:ring-2 focus:ring-blue-500 outline-none text-foreground"
                                                />
                                            </div>
                                            <div className="space-y-1 col-span-2">
                                                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Description</label>
                                                <textarea
                                                    value={editForm.description || ""}
                                                    onChange={(e) => setEditForm({ ...editForm, description: e.target.value })}
                                                    placeholder="Empowering future leaders with financial acumen..."
                                                    rows={2}
                                                    className="w-full p-2.5 rounded-lg bg-background border border-input focus:ring-2 focus:ring-blue-500 outline-none text-foreground resize-none"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Duration (Sec)</label>
                                                <input
                                                    type="number"
                                                    value={editForm.timer || ""}
                                                    onChange={(e) => {
                                                        const val = e.target.value === "" ? 0 : parseInt(e.target.value);
                                                        setEditForm({ ...editForm, timer: val });
                                                    }}
                                                    className="w-full p-2.5 rounded-lg bg-background border border-border focus:ring-2 focus:ring-blue-500 outline-none text-foreground"
                                                />
                                            </div>
                                            <div className="space-y-1">
                                                <label className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">Display Mode</label>
                                                <select
                                                    value={editForm.objectFit}
                                                    onChange={(e) => setEditForm({ ...editForm, objectFit: e.target.value as "cover" | "contain" })}
                                                    className="w-full p-2.5 rounded-lg bg-background border border-input focus:ring-2 focus:ring-blue-500 outline-none text-foreground"
                                                >
                                                    <option value="cover">Fill Area (Cover)</option>
                                                    <option value="contain">Show Full Image (Contain)</option>
                                                </select>
                                            </div>
                                        </div>
                                    ) : (
                                        <div className="flex flex-col justify-center h-full space-y-2">
                                            <h3 className="text-xl font-bold text-foreground">{slide.title}</h3>
                                            <p className="text-muted-foreground text-sm">{slide.subtitle}</p>
                                            {slide.tagline && (
                                                <p className="text-xs text-blue-600 dark:text-blue-400 font-medium">📌 {slide.tagline}</p>
                                            )}
                                            {slide.description && (
                                                <p className="text-xs text-muted-foreground italic line-clamp-1">&quot;{slide.description.substring(0, 60)}...&quot;</p>
                                            )}
                                            <div className="flex items-center gap-2 mt-2 flex-wrap">
                                                <span className="bg-blue-600 text-white px-2 py-1 rounded text-xs font-bold shadow-sm">⏱ {slide.timer}s</span>
                                                <span className="bg-muted text-muted-foreground px-2 py-1 rounded text-xs uppercase">{slide.objectFit}</span>
                                            </div>
                                        </div>
                                    )}
                                </div>

                                {/* Actions */}
                                <div className="flex flex-col gap-2 justify-center border-l border-gray-100 dark:border-navy-700 pl-6 min-w-[120px]">
                                    {/* Sorting Controls */}
                                    {!isEditing && (
                                        <div className="flex gap-2 mb-2 pb-2 border-b border-border">
                                            <AdminButton
                                                onClick={() => moveSlide(index, -1)}
                                                disabled={index === 0}
                                                size="sm"
                                                icon={<ArrowUp className="w-4 h-4" />}
                                                title="Move Up"
                                            />
                                            <AdminButton
                                                onClick={() => moveSlide(index, 1)}
                                                disabled={index === slides.length - 1}
                                                size="sm"
                                                icon={<ArrowDown className="w-4 h-4" />}
                                                title="Move Down"
                                            />
                                        </div>
                                    )}

                                    {isEditing === slide.id ? (
                                        <>
                                            <AdminButton onClick={handleSave} disabled={isSaving} variant="success" size="sm" icon={<Check className="w-4 h-4" />}>
                                                {isSaving ? "Saving..." : "Save"}
                                            </AdminButton>
                                            <AdminButton onClick={() => { setIsEditing(null); setEditForm(null); }} disabled={isSaving} variant="secondary" size="sm" icon={<X className="w-4 h-4" />}>
                                                Cancel
                                            </AdminButton>
                                        </>
                                    ) : (
                                        <AdminButton onClick={() => { setIsEditing(slide.id); setEditForm(slide); }} variant="secondary" size="sm">
                                            Edit
                                        </AdminButton>
                                    )}
                                    <AdminButton onClick={() => handleDelete(slide.id)} variant="danger" size="sm" icon={<Trash2 className="w-4 h-4" />}>
                                        Delete
                                    </AdminButton>
                                </div>
                            </div>
                        </motion.div>
                    ))}
                </AnimatePresence>
            </div>
        </div>
    );
}
