

/* eslint-disable @typescript-eslint/no-explicit-any */
import { supabase } from "@/lib/supabaseClient";
import { R2_DOMAIN } from "@/lib/constants";

// --- Types ---

export interface HeroSlide {
    id: string;
    imageUrl: string;
    title: string;
    subtitle: string;
    tagline?: string;  // "The Finance and Investment Club of IIM Shillong"
    description?: string;  // "Empowering future leaders..."
    objectFit: "cover" | "contain";
    timer: number;
}

export interface AboutSection {
    id: string;
    title: string;
    description: string;
    cards: { title: string; description: string }[];
    displayOrder: number;
}

export interface AboutContent {
    title: string; // Deprecated in favor of sections[0]
    description: string; // Deprecated
    cards: { title: string; description: string }[]; // Deprecated
    sections?: AboutSection[]; // New list of sections
    slides: string[];
    richContent?: ContentBlock[];
}

export interface ContentBlock {
    id: string;
    type: "heading" | "paragraph" | "image" | "double_image";
    content: string; // For double_image: "url1|||url2"
    style?: {
        align?: "left" | "center" | "right";
        width?: number; // percentage
        layout?: "normal" | "wide"; // wide = max-w-7xl, normal = max-w-4xl (default)
        aspectRatio?: "auto" | "cover"; // auto = natural, cover = fixed height (default)
    };
}

export interface TeamMember {
    id: string;
    name: string;
    role: string;
    imageUrl: string;
    email: string;
    linkedin: string;
    details: string;
    category?: "Senior Team" | "Junior Team" | "Faculty Mentor";
}

export interface Magazine {
    id: string;
    title: string;
    issueDate: string;
    issueMonth: string;
    issueYear: string;
    coverUrl: string;
    pdfUrl: string;
    uploadedPdfUrl?: string;
    flipUrl?: string;
}

export interface Event {
    id: string;
    title: string;
    date: string;
    time: string;
    location: string;
    type: "Upcoming" | "Live" | "Past";
    imageUrl: string;
    orientation?: "landscape" | "portrait" | "square";
    meetingLink?: string;
    registration_link?: string;
    description?: string;
    deadline?: string; // ISO date string for registration deadline
    showTime?: boolean; // Toggle: show event time on card
    showDeadline?: boolean; // Toggle: show deadline countdown on card
    isOnline: boolean;
}

export interface NAVData {
    id: string;
    date: string;
    value: number;
    nifty50?: number | null;
}

export interface NIFInvestment {
    year: number;
    investmentDate: string;
    navValue: number;
}

export interface TradingDays {
    year: number;
    days: number;
}

export interface NIFMetrics {
    annualizedReturn: string;
    totalAUM: string;
    ytdReturn: string;
    fundUnits?: string; // New field for auto AUM calc
    isAutoReturn?: boolean; // New field for auto CAGR calc
    assetAllocation: { name: string; value: number; color: string }[];
}

export interface SocialLink {
    id: string;
    platform: "linkedin" | "instagram" | "facebook" | "twitter" | "youtube" | "email" | "other" | string;
    url: string;
    label?: string; // For custom platform names
    isActive: boolean;
}

export interface Notice {
    id: string;
    title: string;
    category: "General" | "Promotion" | "Reminder" | "Urgent" | string;
    content: string;
    date: string;
    time?: string;
    expiryDate?: string;
    imageUrl?: string;
    link?: string;
    linkLabel?: string;
}

export interface SiteSettings {
    socialLinks: SocialLink[];
}

export interface Resource {
    id: string;
    title: string;
    description: string;
    type: "file" | "link" | "folder";
    url: string;
    coverImage: string;
    date: string;
    displayOrder?: number;
    parentId?: string | null;
}

export interface HallOfFameMember {
    id: string;
    name: string;
    role?: string;
    batch: string; // e.g., "PGP'25", "PGP'24"
    imageUrl?: string;
    linkedin?: string;
    email?: string;
    displayOrder?: number;
}

export interface RedemptionCard {
    id: string;
    title: string;
    content: string; // Rich HTML content
    displayOrder: number;
}

// --- Defaults (Fallbacks) ---

const DEFAULT_HERO: HeroSlide[] = [{ id: "1", imageUrl: "/hero_background.png", title: "Niveshak Supabase", subtitle: "Connecting...", objectFit: "cover", timer: 5 }];
const DEFAULT_ABOUT: AboutContent = { title: "About Niveshak", description: "Loading content...", slides: [], cards: [], richContent: [] };
const DEFAULT_NIF: NIFMetrics = { annualizedReturn: "0", totalAUM: "0", ytdReturn: "0", fundUnits: "0", isAutoReturn: false, assetAllocation: [] };

// --- Helper for R2 Resolution ---
const resolveUrl = (legacyUrl: string, mediaKey?: string | null, provider?: string | null) => {
    if (provider === 'r2' && mediaKey) {
        return `${R2_DOMAIN}/${mediaKey}`;
    }
    return legacyUrl;
};

// --- Service ---

export const dataService = {
    // --- Hero ---
    getHeroSlides: async (): Promise<HeroSlide[]> => {
        const { data, error } = await supabase.from('hero_slides').select('*');
        if (error || !data || data.length === 0) return DEFAULT_HERO;

        // Optionally fetch slide order from site_settings if defined
        let slideOrder: string[] = [];
        try {
            const { data: orderData } = await supabase
                .from('site_settings')
                .select('value')
                .eq('id', 'hero_slide_order')
                .single();
            if (orderData?.value) {
                slideOrder = JSON.parse(orderData.value);
            }
        } catch {
            // Ignore if setting not yet initialized
        }

        // Map snake_case DB to camelCase Types
        const mappedSlides = data.map((d: any) => ({
            id: d.id,
            imageUrl: resolveUrl(d.image_url, d.media_key, d.storage_provider),
            title: d.title || "",
            subtitle: d.subtitle || "",
            tagline: d.tagline || "",
            description: d.description || "",
            objectFit: d.object_fit || "cover",
            timer: d.timer || 5,
            createdAt: d.created_at
        }));

        if (slideOrder.length > 0) {
            mappedSlides.sort((a, b) => {
                const idxA = slideOrder.indexOf(a.id);
                const idxB = slideOrder.indexOf(b.id);
                if (idxA !== -1 && idxB !== -1) return idxA - idxB;
                if (idxA !== -1) return -1;
                if (idxB !== -1) return 1;
                return (a.createdAt || "").localeCompare(b.createdAt || "");
            });
        } else {
            mappedSlides.sort((a, b) => (a.createdAt || "").localeCompare(b.createdAt || ""));
        }

        return mappedSlides;
    },
    saveHeroSlides: async (slides: HeroSlide[]) => {
        const { data: dbData } = await supabase.from('hero_slides').select('id');
        const dbIds = dbData ? dbData.map(d => d.id) : [];
        const desiredIds = slides.map(s => s.id);
        const idsToDelete = dbIds.filter(id => !desiredIds.includes(id));
        
        if (idsToDelete.length > 0) {
            const { error: delError } = await supabase.from('hero_slides').delete().in('id', idsToDelete);
            if (delError) console.error("Delete Hero Slides Error:", delError);
        }

        const rows = slides.map(s => {
            const isR2 = s.imageUrl.startsWith(R2_DOMAIN);
            const mediaKey = isR2 ? s.imageUrl.replace(`${R2_DOMAIN}/`, '') : null;
            return {
                id: s.id,
                image_url: s.imageUrl,
                title: s.title,
                subtitle: s.subtitle,
                tagline: s.tagline || "",
                description: s.description || "",
                object_fit: s.objectFit,
                timer: s.timer,
                storage_provider: isR2 ? 'r2' : 'legacy',
                media_key: mediaKey
            };
        });

        if (rows.length > 0) {
            const { error } = await supabase.from('hero_slides').upsert(rows, { onConflict: 'id' });
            if (error) {
                console.error("Save Hero Error", error);
                throw error;
            }
        }

        // Persist custom slide order
        try {
            await supabase.from('site_settings').upsert({
                id: 'hero_slide_order',
                value: JSON.stringify(desiredIds),
                updated_at: new Date().toISOString()
            }, { onConflict: 'id' });
        } catch (e) {
            console.warn("Could not save hero_slide_order setting:", e);
        }

        // Notify other open tabs/windows immediately via BroadcastChannel
        if (typeof window !== 'undefined' && typeof BroadcastChannel !== 'undefined') {
            try {
                const bc = new BroadcastChannel('niveshak_updates');
                bc.postMessage({ type: 'hero_slides_updated' });
                bc.close();
            } catch {
                // Ignore
            }
        }
    },

    // --- About (Singleton ID='about' + Sections) ---
    getAbout: async (): Promise<AboutContent> => {
        // Fetch global content
        const { data: globalData, error: globalError } = await supabase.from('about_content').select('*').eq('id', 'about').single();

        // Fetch sections
        const { data: sectionsData } = await supabase
            .from('about_sections')
            .select('*')
            .order('display_order', { ascending: true });

        if (globalError || !globalData) return DEFAULT_ABOUT;

        // Map sections
        const sections: AboutSection[] = (sectionsData || []).map((s: any) => ({
            id: s.id,
            title: s.title,
            description: s.description,
            cards: s.cards,
            displayOrder: s.display_order
        }));

        return {
            title: globalData.title,
            description: globalData.description,
            slides: globalData.slides,
            cards: globalData.cards,
            richContent: globalData.rich_content,
            sections: sections // Attach sections
        };
    },
    saveAbout: async (data: AboutContent) => {
        // 1. Save Global Content (Slides, Rich Content)
        const globalRow = {
            id: 'about',
            title: data.title, // Keep syncing for now
            description: data.description,
            slides: data.slides,
            cards: data.cards,
            rich_content: data.richContent
        };
        const { error: globalError } = await supabase.from('about_content').upsert(globalRow, { onConflict: 'id' });
        if (globalError) {
            console.error("Save About Global Error", globalError);
            throw globalError;
        }

        // 2. Save Sections (if provided)
        if (data.sections) {
            // Upsert all sections
            for (const section of data.sections) {
                const sectionRow = {
                    id: section.id, // Ensure ID is passed for updates
                    title: section.title,
                    description: section.description,
                    cards: section.cards,
                    display_order: section.displayOrder,
                    updated_at: new Date().toISOString()
                };

                const { error } = await supabase.from('about_sections').upsert(sectionRow, { onConflict: 'id' });
                if (error) {
                    console.error("Save Section Error", error);
                    throw error;
                }
            }

            // Fetch all sections in DB, delete those not in the list, then upsert
            const { data: dbData } = await supabase.from('about_sections').select('id');
            const dbIds = dbData ? dbData.map(d => d.id) : [];
            const desiredIds = data.sections.map(s => s.id);
            const idsToDelete = dbIds.filter(id => !desiredIds.includes(id));
            
            if (idsToDelete.length > 0) {
                const { error: deleteError } = await supabase.from('about_sections').delete().in('id', idsToDelete);
                if (deleteError) {
                    console.error("Delete Sections Error", deleteError);
                    throw deleteError;
                }
            }
        }
    },

    // --- Team ---
    getTeam: async (): Promise<TeamMember[]> => {
        const { data, error } = await supabase.from('team_members').select('*');
        if (error || !data) return [];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return data.map((d: any) => ({
            id: d.id,
            name: d.name,
            role: d.role,
            imageUrl: resolveUrl(d.image_url, d.media_key, d.storage_provider),
            email: d.email,
            linkedin: d.linkedin,
            details: d.details,
            category: d.category
        }));
    },
    saveTeam: async (members: TeamMember[]) => {
        const { data: dbData } = await supabase.from('team_members').select('id');
        const dbIds = dbData ? dbData.map(d => d.id) : [];
        const desiredIds = members.map(m => m.id);
        const idsToDelete = dbIds.filter(id => !desiredIds.includes(id));
        
        if (idsToDelete.length > 0) {
            await supabase.from('team_members').delete().in('id', idsToDelete);
        }

        const rows = members.map(m => {
            const isR2 = m.imageUrl.startsWith(R2_DOMAIN);
            const mediaKey = isR2 ? m.imageUrl.replace(`${R2_DOMAIN}/`, '') : null;
            return {
                id: m.id,
                name: m.name,
                role: m.role,
                image_url: m.imageUrl,
                email: m.email,
                linkedin: m.linkedin,
                details: m.details,
                category: m.category,
                storage_provider: isR2 ? 'r2' : 'legacy',
                media_key: mediaKey
            };
        });
        
        if (rows.length > 0) {
            const { error } = await supabase.from('team_members').upsert(rows, { onConflict: 'id' });
            if (error) console.error("Save Team Error", error);
        }
    },

    // --- Magazines ---
    getMagazines: async (): Promise<Magazine[]> => {
        const { data, error } = await supabase.from('magazines').select('*');
        if (error || !data) return [];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return data.map((d: any) => ({
            id: d.id,
            title: d.title,
            issueDate: d.issue_date,
            issueMonth: d.issue_month,
            issueYear: d.issue_year,
            coverUrl: resolveUrl(d.cover_url, d.media_key, d.storage_provider),
            pdfUrl: resolveUrl(d.pdf_url, d.pdf_media_key, d.storage_provider),
            uploadedPdfUrl: resolveUrl(d.uploaded_pdf_url, d.uploaded_pdf_media_key, d.storage_provider),
            flipUrl: d.flip_url
        }));
    },
    saveMagazines: async (mags: Magazine[]) => {
        const { data: dbData } = await supabase.from('magazines').select('id');
        const dbIds = dbData ? dbData.map(d => d.id) : [];
        const desiredIds = mags.map(m => m.id);
        const idsToDelete = dbIds.filter(id => !desiredIds.includes(id));
        
        if (idsToDelete.length > 0) {
            await supabase.from('magazines').delete().in('id', idsToDelete);
        }

        const rows = mags.map(m => {
            const isR2Cover = m.coverUrl.startsWith(R2_DOMAIN);
            const coverKey = isR2Cover ? m.coverUrl.replace(`${R2_DOMAIN}/`, '') : null;

            const isR2Pdf = m.pdfUrl.startsWith(R2_DOMAIN);
            const pdfKey = isR2Pdf ? m.pdfUrl.replace(`${R2_DOMAIN}/`, '') : null;

            const isR2UploadedPdf = m.uploadedPdfUrl ? m.uploadedPdfUrl.startsWith(R2_DOMAIN) : false;
            const uploadedPdfKey = isR2UploadedPdf ? m.uploadedPdfUrl!.replace(`${R2_DOMAIN}/`, '') : null;

            return {
                id: m.id,
                title: m.title,
                issue_date: m.issueDate,
                issue_month: m.issueMonth,
                issue_year: m.issueYear,
                cover_url: m.coverUrl,
                pdf_url: m.pdfUrl,
                uploaded_pdf_url: m.uploadedPdfUrl || null,
                flip_url: m.flipUrl,
                storage_provider: (isR2Cover || isR2Pdf || isR2UploadedPdf) ? 'r2' : 'legacy',
                media_key: coverKey,
                pdf_media_key: pdfKey,
                uploaded_pdf_media_key: uploadedPdfKey
            };
        });

        if (rows.length > 0) {
            const { error } = await supabase.from('magazines').upsert(rows, { onConflict: 'id' });
            if (error) console.error("Save Mags Error", error);
        }
    },

    // --- Events ---
    getEvents: async (): Promise<Event[]> => {
        const { data, error } = await supabase.from('events').select('*');
        if (error || !data) return [];

        const today = new Date();
        // Format YYYY-MM-DD manually to avoid timezone issues
        const year = today.getFullYear();
        const month = String(today.getMonth() + 1).padStart(2, '0');
        const day = String(today.getDate()).padStart(2, '0');
        const todayStr = `${year}-${month}-${day}`;

        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return data.map((d: any) => {
            let calculatedType = d.type;

            // Auto-categorize based on date
            if (d.date === todayStr) {
                calculatedType = "Live";
            } else if (d.date < todayStr) {
                calculatedType = "Past";
            } else if (d.date > todayStr) {
                // Keep existing "Upcoming" or if it was manually set to something else, reset to "Upcoming" if it wasn't already "Live" (admin override?)
                // Actually, simple logic: Future = Upcoming, Today = Live, Past = Past.
                // Unless we want to support "Live" for future? Unlikely.
                calculatedType = "Upcoming";
            }

            return {
                id: d.id,
                title: d.title,
                date: d.date,
                time: d.time || "",
                location: d.location || "",
                type: calculatedType,
                imageUrl: resolveUrl(d.image_url, d.media_key, d.storage_provider),
                orientation: d.orientation,
                meetingLink: d.meeting_link,
                registration_link: d.registration_link,
                description: d.description,
                deadline: d.deadline,
                showTime: d.showTime ?? true,
                showDeadline: d.showDeadline ?? false,
                isOnline: d.is_online
            };
        });
    },
    saveEvents: async (events: Event[]) => {
        const { data: dbData } = await supabase.from('events').select('id');
        const dbIds = dbData ? dbData.map(d => d.id) : [];
        const desiredIds = events.map(e => e.id);
        const idsToDelete = dbIds.filter(id => !desiredIds.includes(id));
        
        if (idsToDelete.length > 0) {
            await supabase.from('events').delete().in('id', idsToDelete);
        }

        const rows = events.map(e => {
            const isR2 = e.imageUrl.startsWith(R2_DOMAIN);
            const mediaKey = isR2 ? e.imageUrl.replace(`${R2_DOMAIN}/`, '') : null;
            return {
                id: e.id,
                title: e.title,
                date: e.date,
                time: e.time,
                location: e.location,
                type: e.type,
                image_url: e.imageUrl,
                orientation: e.orientation,
                meeting_link: e.meetingLink,
                registration_link: e.registration_link || null,
                description: e.description || null,
                deadline: e.deadline || null,
                "showTime": e.showTime ?? true,
                "showDeadline": e.showDeadline ?? false,
                is_online: e.isOnline,
                storage_provider: isR2 ? 'r2' : 'legacy',
                media_key: mediaKey
            };
        });

        if (rows.length > 0) {
            const { error } = await supabase.from('events').upsert(rows, { onConflict: 'id' });
            if (error) console.error("Save Events Error", error);
        }
    },

    // --- NIF ---
    getNAVData: async (): Promise<NAVData[]> => {
        const pageSize = 1000;
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        const allRows: any[] = [];
        let from = 0;

        while (true) {
            const { data, error } = await supabase
                .from('nav_data')
                .select('*')
                .order('date', { ascending: true })
                .order('id', { ascending: true })
                .range(from, from + pageSize - 1);

            if (error || !data) {
                if (from === 0) return [];
                break;
            }

            allRows.push(...data);
            if (data.length < pageSize) break;
            from += pageSize;
        }

        // Deduplicate by date (keeping the latest row if duplicates exist)
        const byDate = new Map<string, NAVData>();
        for (const d of allRows) {
            byDate.set(d.date, {
                id: d.id,
                date: d.date,
                value: d.value,
                nifty50: d.nifty50
            });
        }

        return Array.from(byDate.values()).sort(
            (a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()
        );
    },
    saveNAVData: async (data: NAVData[]) => {
        const pageSize = 1000;
        const dbIds: string[] = [];
        let from = 0;

        while (true) {
            const { data: dbData, error: fetchError } = await supabase
                .from('nav_data')
                .select('id')
                .order('id', { ascending: true })
                .range(from, from + pageSize - 1);

            if (fetchError) {
                console.error("Fetch NAV IDs Error", fetchError);
                throw fetchError;
            }
            if (!dbData || dbData.length === 0) break;

            dbIds.push(...dbData.map(d => d.id));
            if (dbData.length < pageSize) break;
            from += pageSize;
        }

        const desiredIds = new Set(data.map(d => d.id).filter(Boolean));
        const idsToDelete = dbIds.filter(id => !desiredIds.has(id));

        const deleteChunkSize = 200;
        for (let i = 0; i < idsToDelete.length; i += deleteChunkSize) {
            const chunk = idsToDelete.slice(i, i + deleteChunkSize);
            const { error: deleteError } = await supabase.from('nav_data').delete().in('id', chunk);
            if (deleteError) {
                console.error("Delete NAV Error", deleteError);
                throw deleteError;
            }
        }

        if (data.length > 0) {
            const rows = data.map(d => ({
                id: d.id,
                date: d.date,
                value: d.value,
                nifty50: d.nifty50 !== undefined && d.nifty50 !== null ? d.nifty50 : null
            }));

            const upsertChunkSize = 500;
            for (let i = 0; i < rows.length; i += upsertChunkSize) {
                const chunk = rows.slice(i, i + upsertChunkSize);
                const { error: insertError } = await supabase.from('nav_data').upsert(chunk, { onConflict: 'id' });
                if (insertError) {
                    console.error("Save NAV Insert/Upsert Error", insertError);
                    throw insertError;
                }
            }
        }
    },

    getNIFMetrics: async (): Promise<NIFMetrics> => {
        const { data, error } = await supabase.from('nif_metrics').select('*').eq('id', 'metrics').single();
        if (error || !data) return DEFAULT_NIF;
        return {
            annualizedReturn: data.annualized_return,
            totalAUM: data.total_aum,
            ytdReturn: data.ytd_return,
            fundUnits: data.fund_units, // Load from DB
            isAutoReturn: data.is_auto_return, // Load from DB
            assetAllocation: data.asset_allocation
        };
    },
    saveNIFMetrics: async (data: NIFMetrics) => {
        const row = {
            id: 'metrics',
            annualized_return: data.annualizedReturn,
            total_aum: data.totalAUM,
            ytd_return: data.ytdReturn,
            fund_units: data.fundUnits, // Save to DB
            is_auto_return: data.isAutoReturn, // Save to DB
            asset_allocation: data.assetAllocation
        };
        const { error } = await supabase.from('nif_metrics').upsert(row, { onConflict: 'id' });
        if (error) {
            console.error("Save NIF Metrics Error", error);
            throw error;
        }
    },

    // --- Site Settings (Socials) ---
    getSiteSettings: async (): Promise<SiteSettings> => {
        const { data, error } = await supabase.from('site_settings').select('*').eq('id', 'settings').single();

        if (error) {
            if (error.code !== 'PGRST116') {
                console.error("Get Settings Error:", error);
            }
            return { socialLinks: [] };
        }

        if (!data) return { socialLinks: [] };

        return {
            socialLinks: data.social_links
        };
    },
    saveSiteSettings: async (settings: SiteSettings) => {
        const row = {
            id: 'settings',
            social_links: settings.socialLinks,
            updated_at: new Date().toISOString()
        };

        const { error } = await supabase.from('site_settings').upsert(row, { onConflict: 'id' });

        if (error) {
            console.error("Save Settings Error:", error);
            throw error;
        }
    },

    // --- Notices ---
    getNotices: async (): Promise<Notice[]> => {
        const { data, error } = await supabase.from('notices').select('*').order('date', { ascending: false });
        if (error || !data) return [];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return data.map((d: any) => ({
            id: d.id,
            title: d.title,
            category: d.category,
            content: d.content,
            date: d.date,
            time: d.time, // Map time
            expiryDate: d.expiry_date,
            imageUrl: resolveUrl(d.image_url, d.media_key, d.storage_provider),
            link: d.link,
            linkLabel: d.link_label
        }));
    },
    saveNotices: async (notices: Notice[]) => {
        const { data: dbData } = await supabase.from('notices').select('id');
        const dbIds = dbData ? dbData.map(d => d.id) : [];
        const desiredIds = notices.map(n => n.id);
        const idsToDelete = dbIds.filter(id => !desiredIds.includes(id));
        
        if (idsToDelete.length > 0) {
            await supabase.from('notices').delete().in('id', idsToDelete);
        }

        const rows = notices.map(n => {
            const isR2 = n.imageUrl && n.imageUrl.startsWith(R2_DOMAIN);
            const mediaKey = isR2 && n.imageUrl ? n.imageUrl.replace(`${R2_DOMAIN}/`, '') : null;
            return {
                id: n.id,
                title: n.title,
                category: n.category,
                content: n.content,
                date: n.date,
                time: n.time,
                expiry_date: n.expiryDate,
                image_url: n.imageUrl,
                link: n.link,
                link_label: n.linkLabel,
                storage_provider: isR2 ? 'r2' : 'legacy',
                media_key: mediaKey
            };
        });

        if (rows.length > 0) {
            const { error } = await supabase.from('notices').upsert(rows, { onConflict: 'id' });
            if (error) console.error("Save Notices Error", error);
        }
    },

    // --- Resources ---
    getResources: async (parentId?: string | null): Promise<Resource[]> => {
        let query = supabase.from('resources').select('*').order('display_order', { ascending: true }).order('type', { ascending: false }).order('date', { ascending: false });

        if (parentId !== undefined) {
            if (parentId === null) {
                query = query.is('parent_id', null);
            } else {
                query = query.eq('parent_id', parentId);
            }
        }

        const { data, error } = await query;
        if (error || !data) return [];
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return data.map((d: any) => ({
            id: d.id,
            title: d.title,
            description: d.description,
            type: d.type,
            url: d.url, // Resources usually new, use direct url
            coverImage: d.cover_image,
            date: d.date,
            displayOrder: d.display_order ?? 0,
            parentId: d.parent_id
        }));
    },

    createResource: async (resource: Omit<Resource, "id">) => {
        const row = {
            title: resource.title,
            description: resource.description,
            type: resource.type,
            url: resource.url,
            cover_image: resource.coverImage,
            date: resource.date,
            display_order: resource.displayOrder ?? 0,
            parent_id: resource.parentId
        };
        const { error } = await supabase.from('resources').insert(row);
        if (error) {
            console.error("Create Resource Error", error);
            throw error;
        }
    },

    updateResource: async (resource: Resource) => {
        const row = {
            title: resource.title,
            description: resource.description,
            type: resource.type,
            url: resource.url,
            cover_image: resource.coverImage,
            date: resource.date,
            display_order: resource.displayOrder ?? 0,
            parent_id: resource.parentId
        };
        const { error } = await supabase.from('resources').update(row).eq('id', resource.id);
        if (error) {
            console.error("Update Resource Error", error);
            throw error;
        }
    },

    updateResourcesOrder: async (items: { id: string; displayOrder: number }[]) => {
        for (const item of items) {
            const { error } = await supabase.from('resources').update({ display_order: item.displayOrder }).eq('id', item.id);
            if (error) console.error("Update Resource Order Error", error);
        }
    },

    deleteResource: async (id: string) => {
        const { error } = await supabase.from('resources').delete().eq('id', id);
        if (error) {
            console.error("Delete Resource Error", error);
            throw error;
        }
    },

    saveResources: async (resources: Resource[]) => {
        console.warn("saveResources is deprecated. Use granular operations.");
    },

    // --- Hall of Fame ---
    getHallOfFame: async (): Promise<HallOfFameMember[]> => {
        const { data, error } = await supabase
            .from('hall_of_fame')
            .select('*')
            .order('batch', { ascending: false })
            .order('display_order', { ascending: true });
        if (error) {
            console.error("Get Hall of Fame Error", error);
            return [];
        }
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        return (data || []).map((d: any) => ({
            id: d.id,
            name: d.name,
            role: d.role,
            batch: d.batch,
            imageUrl: resolveUrl(d.image_url || '', d.media_key, d.storage_provider),
            linkedin: d.linkedin,
            email: d.email,
            displayOrder: d.display_order
        }));
    },

    saveHallOfFameMember: async (member: HallOfFameMember) => {
        const isR2 = member.imageUrl?.startsWith(R2_DOMAIN);
        const mediaKey = isR2 && member.imageUrl ? member.imageUrl.replace(`${R2_DOMAIN}/`, '') : null;
        const row = {
            id: member.id,
            name: member.name,
            role: member.role || null,
            batch: member.batch,
            image_url: member.imageUrl || null,
            linkedin: member.linkedin || null,
            email: member.email || null,
            display_order: member.displayOrder || 0,
            storage_provider: isR2 ? 'r2' : 'legacy',
            media_key: mediaKey,
            updated_at: new Date().toISOString()
        };
        const { error } = await supabase.from('hall_of_fame').upsert(row, { onConflict: 'id' });
        if (error) {
            console.error("Save Hall of Fame Member Error", error);
            throw error;
        }
    },

    deleteHallOfFameMember: async (id: string) => {
        const { error } = await supabase.from('hall_of_fame').delete().eq('id', id);
        if (error) {
            console.error("Delete Hall of Fame Member Error", error);
            throw error;
        }
    },

    // --- Redemption Cards ---
    getRedemptionCards: async (): Promise<RedemptionCard[]> => {
        const { data, error } = await supabase
            .from('redemption_cards')
            .select('*')
            .order('display_order', { ascending: true });
        if (error) {
            console.error("Get Redemption Cards Error", error);
            return [];
        }
        return (data || []).map((d: any) => ({
            id: d.id,
            title: d.title,
            content: d.content,
            displayOrder: d.display_order
        }));
    },

    saveRedemptionCard: async (card: RedemptionCard) => {
        const row = {
            id: card.id,
            title: card.title,
            content: card.content,
            display_order: card.displayOrder,
            updated_at: new Date().toISOString()
        };
        const { error } = await supabase.from('redemption_cards').upsert(row, { onConflict: 'id' });
        if (error) {
            console.error("Save Redemption Card Error", error);
            throw error;
        }
    },

    deleteRedemptionCard: async (id: string) => {
        const { error } = await supabase.from('redemption_cards').delete().eq('id', id);
        if (error) {
            console.error("Delete Redemption Card Error", error);
            throw error;
        }
    },

    // --- Site Settings (for redeem link, etc.) ---
    getRedemptionLink: async (): Promise<string> => {
        const { data, error } = await supabase
            .from('site_settings')
            .select('value')
            .eq('id', 'redemption_link')
            .single();
        if (error || !data) return '';
        return data.value || '';
    },

    saveRedemptionLink: async (url: string) => {
        const { error } = await supabase.from('site_settings').upsert(
            { id: 'redemption_link', value: url, updated_at: new Date().toISOString() },
            { onConflict: 'id' }
        );
        if (error) {
            console.error("Save Redemption Link Error", error);
            throw error;
        }
    },

    getNIFInvestments: async (): Promise<NIFInvestment[]> => {
        const { data, error } = await supabase.from('nif_investments').select('*').order('year', { ascending: true });
        if (error || !data) return [];
        return data.map((d: any) => ({
            year: d.year,
            investmentDate: d.investment_date,
            navValue: Number(d.nav_value)
        }));
    },

    saveNIFInvestment: async (investment: NIFInvestment) => {
        const row = {
            year: investment.year,
            investment_date: investment.investmentDate,
            nav_value: investment.navValue,
            updated_at: new Date().toISOString()
        };
        const { error } = await supabase.from('nif_investments').upsert(row, { onConflict: 'year' });
        if (error) {
            console.error("Save NIF Investment Error", error);
            throw error;
        }
    },

    deleteNIFInvestment: async (year: number) => {
        const { error } = await supabase.from('nif_investments').delete().eq('year', year);
        if (error) {
            console.error("Delete NIF Investment Error", error);
            throw error;
        }
    },

    getTradingDays: async (): Promise<TradingDays[]> => {
        const { data, error } = await supabase.from('trading_days').select('*').order('year', { ascending: true });
        if (error || !data) return [];
        return data.map((d: any) => ({
            year: d.year,
            days: d.days
        }));
    },

    saveTradingDays: async (year: number, days: number) => {
        const { error } = await supabase.from('trading_days').upsert({ year, days }, { onConflict: 'year' });
        if (error) {
            console.error("Save Trading Days Error", error);
            throw error;
        }
    }
};

export function calculateTradingYears(
    startDateStr: string,
    endDateStr: string,
    navData: NAVData[],
    tradingDaysConfig: { [year: number]: number }
): number {
    if (!startDateStr || !endDateStr || navData.length === 0) return 0;
    
    // Normalize dates to YYYY-MM-DD
    const startStr = startDateStr.slice(0, 10);
    const endStr = endDateStr.slice(0, 10);
    if (startStr > endStr) return 0;
    
    // Filter and sort entries within the period [startStr, endStr]
    const sorted = [...navData].sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());
    const periodEntries = sorted.filter(d => d.date >= startStr && d.date <= endStr);
    
    if (periodEntries.length < 2) return 0;
    
    // Count intervals/steps in each year
    const stepsByYear: { [year: number]: number } = {};
    for (let i = 0; i < periodEntries.length - 1; i++) {
        const year = new Date(periodEntries[i].date).getFullYear();
        stepsByYear[year] = (stepsByYear[year] || 0) + 1;
    }
    
    // Sum fractional years
    let Y = 0;
    for (const yearStr in stepsByYear) {
        const year = parseInt(yearStr);
        const steps = stepsByYear[year];
        const yearDays = tradingDaysConfig[year] || 252; // Default to 252 days
        Y += steps / yearDays;
    }
    
    return Y;
}
