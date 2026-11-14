"use client";

import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect } from "react";
import { TrendingUp } from "lucide-react";
import Image from "next/image";
import { dataService, HeroSlide } from "@/services/dataService";
import { isVideoUrl } from "@/lib/utils";
import { supabase } from "@/lib/supabaseClient";

import { useLogo } from "@/context/LogoContext";

interface HeroProps {
    initialSlides?: HeroSlide[];
}

function areSlidesEqual(a: HeroSlide[], b: HeroSlide[]): boolean {
    if (a.length !== b.length) return false;
    return a.every((slide, idx) => {
        const other = b[idx];
        return (
            slide.id === other.id &&
            slide.imageUrl === other.imageUrl &&
            slide.title === other.title &&
            slide.subtitle === other.subtitle &&
            slide.tagline === other.tagline &&
            slide.description === other.description &&
            slide.objectFit === other.objectFit &&
            slide.timer === other.timer
        );
    });
}

export default function Hero({ initialSlides = [] }: HeroProps) {
    const [opacity, setOpacity] = useState(1);
    const [slides, setSlides] = useState<HeroSlide[]>(initialSlides);
    const [currentSlide, setCurrentSlide] = useState(0);
    const { isLogoInNav, setLogoInNav } = useLogo();
    const [isMounted, setIsMounted] = useState(false);

    useEffect(() => {
        // eslint-disable-next-line react-hooks/set-state-in-effect
        setIsMounted(true);
    }, []);

    useEffect(() => {
        const handleScroll = () => {
            const scrollY = window.scrollY;
            // Opacity logic for background
            const newOpacity = Math.max(0, 1 - scrollY / 300);
            setOpacity(newOpacity);

            // Logo Transition Logic
            if (scrollY > 50) {
                setLogoInNav(true);
            } else if (scrollY < 20) {
                setLogoInNav(false);
            }
        };

        // Initial check and event listener
        handleScroll();
        window.addEventListener("scroll", handleScroll);

        const loadSlides = async () => {
            try {
                const loadedSlides = await dataService.getHeroSlides();
                if (loadedSlides && loadedSlides.length > 0) {
                    setSlides(prev => {
                        if (areSlidesEqual(prev, loadedSlides)) {
                            return prev;
                        }
                        return loadedSlides;
                    });
                }
            } catch (err) {
                console.error("Failed to load slides on client:", err);
            }
        };

        // Always fetch fresh slides on client mount in background (consistent with other sections)
        loadSlides();

        const channel = supabase
            .channel("realtime-hero")
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "hero_slides" },
                () => {
                    loadSlides();
                }
            )
            .on(
                "postgres_changes",
                { event: "*", schema: "public", table: "site_settings" },
                (payload) => {
                    if ((payload?.new as { id?: string })?.id === "hero_slide_order") {
                        loadSlides();
                    }
                }
            )
            .subscribe();

        let bc: BroadcastChannel | null = null;
        if (typeof window !== "undefined" && typeof BroadcastChannel !== "undefined") {
            try {
                bc = new BroadcastChannel("niveshak_updates");
                bc.onmessage = (event) => {
                    if (event.data?.type === "hero_slides_updated") {
                        loadSlides();
                    }
                };
            } catch {
                // Ignore BroadcastChannel errors in unsupported envs
            }
        }

        return () => {
            window.removeEventListener("scroll", handleScroll);
            supabase.removeChannel(channel);
            if (bc) {
                bc.close();
            }
        };
    }, [setLogoInNav]);

    // Timer for Logo Transition
    useEffect(() => {
        let timer: NodeJS.Timeout;
        if (!isLogoInNav) {
            timer = setTimeout(() => {
                setLogoInNav(true);
            }, 5000);
        }
        return () => clearTimeout(timer);
    }, [isLogoInNav, setLogoInNav]);

    // Timer Logic
    useEffect(() => {
        if (slides.length <= 1) return;

        const activeIndex = (currentSlide < slides.length && currentSlide >= 0) ? currentSlide : 0;
        const interval = setInterval(() => {
            setCurrentSlide((prev) => (prev + 1) % slides.length);
        }, (slides[activeIndex]?.timer || 5) * 1000);

        return () => clearInterval(interval);
    }, [slides, currentSlide]);

    const activeIndex = (currentSlide < slides.length && currentSlide >= 0) ? currentSlide : 0;
    const slide = slides.length > 0 ? (slides[activeIndex] || slides[0]) : {
        id: "loading",
        imageUrl: "/hero_background.png",
        objectFit: "cover",
        subtitle: "The Finance Club of IIM Shillong",
        tagline: "The Finance and Investment Club of IIM Shillong",
        description: "Empowering future leaders with financial acumen, market insights, and real-world investment strategies."
    };

    return (
        <section id="hero" suppressHydrationWarning className="relative w-full flex flex-col md:block md:min-h-[85vh] lg:min-h-0 lg:aspect-video bg-navy-900 transition-colors duration-500 pt-20 md:pt-0 pb-12 md:pb-24">
            {/* Background Image / Gradient */}
            <AnimatePresence mode="wait">
                <motion.div
                    key={slide.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.8, ease: "easeInOut" }}
                    className="relative w-full aspect-video md:absolute md:inset-0 z-0 bg-navy-950/20 flex items-center justify-center"
                >
                    {isVideoUrl(slide.imageUrl) ? (
                        <video
                            src={slide.imageUrl}
                            className={`w-full h-full object-center transition-opacity duration-700 opacity-100 md:opacity-50 ${slide.objectFit === "contain" ? "object-contain" : "object-cover"}`}
                            autoPlay
                            muted
                            loop
                            playsInline
                            preload="auto"
                        />
                    ) : (
                        <Image
                            src={slide.imageUrl}
                            alt="Background"
                            fill
                            className={`object-center transition-opacity duration-700 opacity-100 md:opacity-50 ${slide.objectFit === "contain" ? "object-contain" : "object-cover"}`}
                            priority
                            unoptimized={true}
                            sizes="100vw"
                        />
                    )}
                    {/* Gradient overlay */}
                    <div className="absolute inset-0 bg-gradient-to-b from-navy-900/10 via-transparent to-navy-900/40 md:from-navy-900/40 md:via-navy-900/20 md:to-navy-900/80 pointer-events-none" />
                </motion.div>
            </AnimatePresence>

            {/* Main Content Container */}
            <div
                className="relative z-10 w-full flex-1 flex flex-col md:h-full md:aspect-video pb-8 md:pb-0"
                style={{ opacity }}
            >
                {/* Center Content Area - Logo and Title */}
                <div className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 lg:px-8 pt-6 md:pt-16">
                    {/* Hero Logo with Scroll Animation - Animates FIRST */}
                    <motion.div
                        initial={{ height: "auto", marginBottom: "1rem" }}
                        animate={{
                            height: (isMounted && isLogoInNav) ? 0 : "auto",
                            marginBottom: (isMounted && isLogoInNav) ? 0 : "1rem",
                            opacity: (isMounted && isLogoInNav) ? 0 : 1
                        }}
                        transition={{ duration: 0.4, ease: [0.4, 0, 0.2, 1] }}
                        className="flex items-center justify-center overflow-hidden"
                    >
                        {(!isMounted || !isLogoInNav) && (
                            <motion.div
                                layoutId="niveshak-logo"
                                className="relative w-20 h-20 md:w-40 md:h-40"
                                initial={{ scale: 0.9, opacity: 0 }}
                                animate={{ scale: 1, opacity: 1 }}
                                transition={{ duration: 0.3, ease: "easeOut" }}
                            >
                                <Image src="/logo.png" alt="Niveshak Logo" fill className="object-contain drop-shadow-2xl" priority unoptimized={true} />
                            </motion.div>
                        )}
                    </motion.div>

                    {/* NIVESHAK Title - Animates SECOND with slight delay */}
                    <motion.div
                        initial={{ height: "auto", marginBottom: "1.5rem" }}
                        animate={{
                            height: (isMounted && isLogoInNav) ? 0 : "auto",
                            marginBottom: (isMounted && isLogoInNav) ? 0 : "1.5rem",
                            opacity: (isMounted && isLogoInNav) ? 0 : 1
                        }}
                        transition={{ duration: 0.4, delay: 0.05, ease: [0.4, 0, 0.2, 1] }}
                        className="flex items-center justify-center overflow-hidden"
                    >
                        {(!isMounted || !isLogoInNav) && (
                            <motion.h1
                                layoutId="niveshak-title"
                                className="text-3xl sm:text-4xl md:text-7xl font-extrabold tracking-tighter text-white drop-shadow-2xl uppercase"
                            >
                                NIVESHAK
                            </motion.h1>
                        )}
                    </motion.div>

                    {/* Sub-header Content - Animates position based on logo state */}
                    <motion.div
                        initial={{ opacity: 0, y: 20 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.6, delay: 0.2, ease: "easeOut" }}
                        className={`flex flex-col items-center text-center max-w-4xl mx-auto transition-all duration-700 ease-in-out ${(isMounted && isLogoInNav)
                            ? "relative mt-4 md:mt-0 md:absolute md:bottom-8 left-0 right-0 px-4"
                            : "relative"
                            }`}
                    >
                        <AnimatePresence mode="wait">
                            {slide.subtitle !== "" && (
                                <motion.div
                                    key={slide.id}
                                    initial={{ opacity: 0, y: 8 }}
                                    animate={{ opacity: 1, y: 0 }}
                                    exit={{ opacity: 0, y: -8 }}
                                    transition={{ duration: 0.4, ease: "easeOut" }}
                                    className="flex flex-col items-center"
                                >
                                    <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-blue-200 text-xs md:text-sm font-medium mb-4 shadow-sm">
                                        <TrendingUp className="w-3.5 h-3.5 md:w-4 md:h-4 text-accent" />
                                        {slide.subtitle || "Mastering the Market"}
                                    </div>
                                </motion.div>
                            )}
                        </AnimatePresence>

                        {slide.tagline !== "" && (
                            <h2 className="text-base md:text-2xl font-light text-blue-50 uppercase tracking-widest px-4">
                                {slide.tagline || "The Finance and Investment Club of IIM Shillong"}
                            </h2>
                        )}

                        {slide.description !== "" && (
                            <p className="text-sm md:text-base text-gray-300 mt-3 md:mt-4 max-w-2xl mx-auto leading-relaxed px-4">
                                {slide.description || "Empowering future leaders with financial acumen, market insights, and real-world investment strategies."}
                            </p>
                        )}
                    </motion.div>
                </div>

                {/* Spacer for when content is relative (not logo in nav) */}
                {(!isMounted || !isLogoInNav) && <div className="h-8 md:h-12" />}
            </div>
        </section>
    );
}
