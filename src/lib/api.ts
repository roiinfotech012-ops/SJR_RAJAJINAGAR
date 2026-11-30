export const ENQUIRY_STATUSES = [
  "Not Contacted",
  "Called",
  "Interested",
  "Not Interested",
  "Follow Up",
  "Admitted",
] as const;

import { allSchoolPhotos } from "@/data/galleryPhotos";
import { authenticTestimonials } from "@/data/testimonials";
import { staffMembers } from "@/data/staff";
import { mandatoryDocuments } from "@/data/disclosures";
import { defaultBannerSlides } from "@/lib/bannerContent";
import { defaultLatestNewsItems } from "@/lib/latestNewsContent";
import { initialCampusCalendarContent } from "@/lib/campusCalendarContent";

export type EnquiryStatus = (typeof ENQUIRY_STATUSES)[number];
export type EnquirySource = "home" | "contact";

export type EnquiryListItem = {
  id: string;
  source: EnquirySource;
  name: string;
  contact: string;
  email: string;
  status: EnquiryStatus;
  first_contacted_at: string | null;
  next_follow_up_at: string | null;
  last_follow_up_at: string | null;
  created_at: string;
  updated_at: string;
};

export type EnquiryDetails = EnquiryListItem & {
  submitted_data: Record<string, unknown>;
};

export type FollowUp = {
  id: string;
  enquiry_id: string;
  status: EnquiryStatus;
  remarks: string;
  next_follow_up_date: string | null;
  next_follow_up_at: string | null;
  created_at: string;
};

const apiBaseUrl = (import.meta.env.VITE_API_BASE_URL || "").replace(/\/$/, "");
const useApiAuth = import.meta.env.VITE_USE_API_AUTH === "true";
const staticAdminEmail = (import.meta.env.VITE_ADMIN_EMAIL || "admin@sjrpsraj.sjres.edu.in").trim().toLowerCase();
const staticAdminPasswordHash =
  import.meta.env.VITE_ADMIN_PASSWORD_SHA256 ||
  "f175ec1714276f240e4e7c97d2363b31721cedecad7a4f3765250d3bf17fe34b";
const adminSessionKey = "sjr_admin_user";
const staticDataKey = "sjr_admin_static_data";
const idbDbName = "sjr_admin_static_db";
const idbStoreName = "kv";
let memoryStaticData: StaticData | null = null;

function apiUrl(path: string) {
  return `${apiBaseUrl}${path.startsWith("/") ? path : `/${path}`}`;
}

function sha256Fallback(ascii: string): string {
  const rightRotate = (value: number, amount: number) => (value >>> amount) | (value << (32 - amount));
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = "";
  const words: number[] = [];
  const asciiBitLength = ascii.length * 8;
  const hash: number[] = [];
  const k: number[] = [];
  let primeCounter = 0;
  const isComposite: Record<number, number> = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) isComposite[i] = candidate;
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }
  ascii += "\x80";
  while ((ascii.length % 64) - 56) ascii += "\x00";
  for (let i = 0; i < ascii.length; i++) {
    const j = ascii.charCodeAt(i);
    words[i >> 2] |= j << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength;
  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = hash.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = hash[0];
      const e = hash[4];
      const temp1 =
        hash[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & hash[5]) ^ (~e & hash[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & hash[1]) ^ (a & hash[2]) ^ (hash[1] & hash[2]));
      hash.unshift((temp1 + temp2) | 0);
      hash[4] = (hash[4] + temp1) | 0;
      hash.pop();
    }
    for (let i = 0; i < 8; i++) hash[i] = (hash[i] + oldHash[i]) | 0;
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (hash[i] >> (j * 8)) & 255;
      result += (b < 16 ? "0" : "") + b.toString(16);
    }
  }
  return result;
}

async function sha256(value: string) {
  const bytes = new TextEncoder().encode(value);
  if (globalThis.crypto?.subtle) {
    const hashBuffer = await globalThis.crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(hashBuffer))
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
  }
  const binary = Array.from(bytes, (b) => String.fromCharCode(b)).join("");
  return sha256Fallback(binary);
}

function readStoredAdmin(): AdminUser | null {
  const stored = window.sessionStorage.getItem(adminSessionKey) || window.localStorage.getItem(adminSessionKey);
  if (!stored) return null;

  try {
    const user = JSON.parse(stored) as AdminUser;
    return typeof user.email === "string" ? user : null;
  } catch {
    window.sessionStorage.removeItem(adminSessionKey);
    window.localStorage.removeItem(adminSessionKey);
    return null;
  }
}

function storeAdmin(user: AdminUser) {
  window.sessionStorage.setItem(adminSessionKey, JSON.stringify(user));
}

function clearStoredAdmin() {
  window.sessionStorage.removeItem(adminSessionKey);
  window.localStorage.removeItem(adminSessionKey);
}

type StaticData = {
  enquiries: EnquiryDetails[];
  followUps: FollowUp[];
  content: Record<AdminContentType, AdminContentItem[]>;
};

const initialNewsContent: AdminContentItem[] = [
  {
    id: "annual-day-2025-26",
    type: "news",
    title: "Annual Day 2025-26",
    subtitle: "Annual Day 2025-26 brought together two memorable evenings of creativity, culture, music, and student performances.",
    body: "Day 1: A Journey Through Creativity and Innovation (4th December 2025). The festivities kicked off with an inspiring evening dedicated to our pre-primary and primary stars.\n\nFormal Proceedings: Chief Guest Shri Sandeep Pai S., Sri Prabhudev Kalmath (Honourable Secretary, SJRES), Sri Rajendra Prasad (Vice President, SJRES), and Principal Mrs. Jyothi Shashidhar.\n\nDay 2: Samskruti - A Tribute to Global and Regional Heritage (5th December 2025). The second evening saw students from Classes 5 to 11 deliver high-energy, rhythmic performances celebrating cultural richness.",
    image_url: "/placeholder.svg",
    category: "Campus Events",
    published_at: "2025-12-04T00:00:00Z",
    is_visible: true,
    display_order: 1,
    fields: { slug: "annual-day-2025-26" },
    created_at: "2025-12-04T00:00:00Z",
    updated_at: "2025-12-04T00:00:00Z",
  },
  {
    id: "annual-science-exhibition-2025-26",
    type: "news",
    title: "Annual Science Exhibition 2025-26",
    subtitle: "The Annual Exhibition of SJR Public School was a grand celebration of learning, creativity, and innovation.",
    body: "The Annual Exhibition of SJR Public School was a grand celebration of learning, creativity, and innovation. The event was formally inaugurated by our esteemed Principal and Vice President Rajendra Prasad, marking the beginning of a vibrant and colourful showcase of student talent and hard work.\n\nThe exhibition beautifully highlighted various disciplines including Language, Mathematics, Social Science, Science, Robotics, Music, and Art.",
    image_url: "/placeholder.svg",
    category: "Academic",
    published_at: "2026-02-28T00:00:00Z",
    is_visible: true,
    display_order: 2,
    fields: { slug: "annual-science-exhibition-2025-26" },
    created_at: "2026-02-28T00:00:00Z",
    updated_at: "2026-02-28T00:00:00Z",
  },
  {
    id: "investiture-ceremony-2026-27",
    type: "news",
    title: "Investiture Ceremony 2026–27",
    subtitle: "Formal leadership induction, badge pinning, and oath-taking ceremony for the newly elected Student Council at SJR Public School.",
    body: "SJR Public School proudly conducted the Investiture Ceremony 2026–27, celebrating leadership, responsibility, and excellence. The ceremony featured the traditional lighting of the lamp, an energetic welcome dance, badge pinning of the newly elected Student Council, and the solemn oath-taking ceremony.",
    image_url: "/images/Events/Investiture%20ceremony/WhatsApp%20Image%202026-10-05%20at%202.08.27%20PM%20(1).jpeg",
    category: "Campus Life",
    published_at: "2026-07-15T00:00:00Z",
    is_visible: true,
    display_order: 3,
    fields: { slug: "investiture-ceremony-2026-27" },
    created_at: "2026-07-15T00:00:00Z",
    updated_at: "2026-07-15T00:00:00Z",
  },
  {
    id: "school-election-democracy",
    type: "news",
    title: "Student Council Election",
    subtitle: "Experiential democratic ballot voting giving students first-hand exposure to fair elections, leadership, and civic responsibility.",
    body: "SJR Public School successfully conducted the Student Council Election, providing students with a valuable opportunity to experience the democratic process first-hand. The election was organized in a fair, transparent, and systematic manner.",
    image_url: "/images/Events/School%20Election/WhatsApp%20Image%202026-10-05%20at%202.08.28%20PM%20(1).jpeg",
    category: "Academic",
    published_at: "2026-06-20T00:00:00Z",
    is_visible: true,
    display_order: 4,
    fields: { slug: "school-election-democracy" },
    created_at: "2026-06-20T00:00:00Z",
    updated_at: "2026-06-20T00:00:00Z",
  },
  {
    id: "international-yoga-day-2026",
    type: "news",
    title: "International Yoga Day 2026",
    subtitle: "Promoting physical wellness, mindfulness, and discipline through synchronized yoga asanas.",
    body: "On International Yoga Day, students and staff assembled on campus for dynamic pranayama, surya namaskars, and guided meditation, fostering balance, stamina, and harmony.",
    image_url: "/placeholder.svg",
    category: "Sports & Wellness",
    published_at: "2026-06-21T00:00:00Z",
    is_visible: true,
    display_order: 5,
    fields: { slug: "international-yoga-day-2026" },
    created_at: "2026-06-21T00:00:00Z",
    updated_at: "2026-06-21T00:00:00Z",
  },
  {
    id: "world-environment-day-2026",
    type: "news",
    title: "World Environment Day 2026",
    subtitle: "Eco-club tree plantation drive and environmental awareness rally led by students.",
    body: "World Environment Day was celebrated with enthusiastic sapling plantations around the school perimeter, handmade poster presentations on water conservation, and clean campus pledges.",
    image_url: "/placeholder.svg",
    category: "Campus Life",
    published_at: "2026-06-05T00:00:00Z",
    is_visible: true,
    display_order: 6,
    fields: { slug: "world-environment-day-2026" },
    created_at: "2026-06-05T00:00:00Z",
    updated_at: "2026-06-05T00:00:00Z",
  },
  {
    id: "krishna-janmashtami-celebration",
    type: "news",
    title: "Krishna Janmashtami Festivities",
    subtitle: "Cultural celebration with traditional attire, devotional music, and festive enthusiasm across classes.",
    body: "Students dressed as little Krishnas and Radhas celebrated Krishna Janmashtami with vibrant stage acts, butter-pot decoration competitions, and traditional bhajans.",
    image_url: "/images/Events/Krishna%20Janmastmi/WhatsApp%20Image%202026-10-01%20at%2013.37.09%20(1).jpeg",
    category: "Cultural",
    published_at: "2026-08-26T00:00:00Z",
    is_visible: true,
    display_order: 7,
    fields: { slug: "krishna-janmashtami-celebration" },
    created_at: "2026-08-26T00:00:00Z",
    updated_at: "2026-08-26T00:00:00Z",
  },
  {
    id: "annual-sports-meet",
    type: "news",
    title: "Annual Sports Meet & Athletics",
    subtitle: "Track & field athletics, march past, and inter-house sporting championship.",
    body: "The Annual Sports Meet witnessed fierce inter-house sports competitions, relay races, high jumps, tug-of-war, and taekwondo demonstrations, celebrating sportsmanship and physical grit.",
    image_url: "/images/Events/Annual%20Sports%20Meet/FB_IMG_1791268754974.jpg",
    category: "Sports",
    published_at: "2026-01-20T00:00:00Z",
    is_visible: true,
    display_order: 8,
    fields: { slug: "annual-sports-meet" },
    created_at: "2026-01-20T00:00:00Z",
    updated_at: "2026-01-20T00:00:00Z",
  }
];

const initialGalleryContent: AdminContentItem[] = allSchoolPhotos.map((photo, index) => ({
  id: photo.id,
  type: "gallery",
  title: photo.title,
  subtitle: photo.eventTitle || photo.categoryLabel,
  body: photo.eventTitle || "",
  image_url: photo.src,
  category: photo.category,
  is_visible: true,
  display_order: index + 1,
  fields: {
    originalFilename: photo.originalFilename,
    eventTitle: photo.eventTitle,
    categoryLabel: photo.categoryLabel,
  },
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
}));

const initialVideoContent: AdminContentItem[] = [
  {
    id: "sjrps-rajajinagar-campus-film",
    type: "video",
    title: "SJR Public School, Rajajinagar — Campus Tour & Highlights",
    subtitle: "Campus & Activities",
    body: "Experience our state-of-the-art campus, dedicated faculty, and dynamic student life at SJR Public School, Rajajinagar.",
    image_url: "/videos/sjrps-rajajinagar.mp4",
    category: "campus",
    published_at: "2026-10-14T00:00:00Z",
    is_visible: true,
    display_order: 1,
    fields: {
      videoUrl: "/videos/sjrps-rajajinagar.mp4",
      thumbnail: "/images/Photos/School Building/school-building-main-gate.jpg",
      isLocalVideo: true,
    },
    created_at: "2026-10-14T00:00:00Z",
    updated_at: "2026-10-14T00:00:00Z",
  },
];

const initialTestimonialContent: AdminContentItem[] = authenticTestimonials.map((t, index) => ({
  id: t.id,
  type: "testimonial",
  title: t.parentName,
  subtitle: `Parent of ${t.childName} (${t.className})`,
  body: t.quote,
  image_url: t.image,
  category: "Parent",
  is_visible: true,
  display_order: index + 1,
  fields: {
    childName: t.childName,
    className: t.className,
    language: t.language || "en",
    imageAlt: t.imageAlt,
    featured: t.featured !== false,
    subheadings: t.subheadings || [],
  },
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
}));

const initialTeacherContent: AdminContentItem[] = staffMembers.map((staff, index) => ({
  id: `staff-${staff.id}`,
  type: "teacher",
  title: staff.name,
  subtitle: staff.designation,
  body: staff.qualification || "Educational Faculty",
  image_url: staff.photo || "/placeholder.svg",
  category: staff.category,
  is_visible: true,
  display_order: index + 1,
  fields: {
    subject: staff.subject,
    qualification: staff.qualification || "Educational Faculty",
    experience: staff.experience || "Dedicated Educator",
    category: staff.category,
    section: staff.category,
    note: staff.note || "",
    featured: index < 4,
  },
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
}));

const initialDisclosureContent: AdminContentItem[] = mandatoryDocuments.map((doc, index) => ({
  id: `doc-${doc.id}`,
  type: "disclosure",
  title: doc.title,
  subtitle: `${doc.filename} (${doc.fileSize})`,
  body: doc.description,
  image_url: doc.pdfUrl,
  category: doc.category,
  is_visible: true,
  display_order: index + 1,
  fields: {
    filename: doc.filename,
    fileSize: doc.fileSize,
    pdfUrl: doc.pdfUrl,
    description: doc.description,
    category: doc.category,
    isAvailable: doc.isAvailable !== false,
  },
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
}));

const initialBannerContent: AdminContentItem[] = defaultBannerSlides.map((banner, index) => ({
  id: banner.id || `banner-${index + 1}`,
  type: "banner",
  title: banner.title,
  subtitle: banner.subtitle,
  body: banner.description,
  image_url: banner.image,
  category: banner.tag,
  published_at: null,
  is_visible: true,
  display_order: banner.displayOrder || index + 1,
  fields: {
    tag: banner.tag,
  },
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
}));

const initialLatestNewsContent: AdminContentItem[] = defaultLatestNewsItems.map((item, index) => ({
  id: item.id || `latest-news-${index + 1}`,
  type: "latest_news",
  title: item.text,
  subtitle: "",
  body: item.text,
  image_url: "",
  category: "Latest News",
  published_at: null,
  is_visible: true,
  display_order: item.displayOrder || index + 1,
  fields: {},
  created_at: "2026-10-01T00:00:00Z",
  updated_at: "2026-10-01T00:00:00Z",
}));

const emptyStaticData = (): StaticData => ({
  enquiries: [],
  followUps: [],
  content: {
    news: initialNewsContent,
    event: [],
    gallery: initialGalleryContent,
    video: initialVideoContent,
    testimonial: initialTestimonialContent,
    teacher: initialTeacherContent,
    disclosure: initialDisclosureContent,
    banner: initialBannerContent,
    latest_news: initialLatestNewsContent,
    campus_calendar: initialCampusCalendarContent,
    gallery_category: [],
    video_category: [],
  },
});

function createId() {
  return crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function readStaticData(): StaticData {
  if (memoryStaticData) return memoryStaticData;
  const empty = emptyStaticData();
  const stored = window.localStorage.getItem(staticDataKey);
  if (!stored) return empty;

  try {
    const parsed = JSON.parse(stored) as Partial<StaticData>;
    const hydrated: StaticData = {
      enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
      followUps: Array.isArray(parsed.followUps) ? parsed.followUps : [],
      content: {
        news: Array.isArray(parsed.content?.news) && parsed.content.news.length > 0 ? parsed.content.news : initialNewsContent,
        event: Array.isArray(parsed.content?.event) ? parsed.content.event : [],
        gallery: Array.isArray(parsed.content?.gallery) && parsed.content.gallery.length > 0 ? parsed.content.gallery : initialGalleryContent,
        video: Array.isArray(parsed.content?.video) && parsed.content.video.length > 0 ? parsed.content.video : initialVideoContent,
        testimonial: Array.isArray(parsed.content?.testimonial) && parsed.content.testimonial.length > 0 ? parsed.content.testimonial : initialTestimonialContent,
        teacher: Array.isArray(parsed.content?.teacher) && parsed.content.teacher.length > 0 ? parsed.content.teacher : initialTeacherContent,
        disclosure: Array.isArray(parsed.content?.disclosure) && parsed.content.disclosure.length > 0 ? parsed.content.disclosure : initialDisclosureContent,
        banner: Array.isArray(parsed.content?.banner) && parsed.content.banner.length > 0 ? parsed.content.banner : initialBannerContent,
        latest_news: Array.isArray(parsed.content?.latest_news) && parsed.content.latest_news.length > 0 ? parsed.content.latest_news : initialLatestNewsContent,
        campus_calendar: Array.isArray(parsed.content?.campus_calendar) && parsed.content.campus_calendar.length > 0 ? parsed.content.campus_calendar : initialCampusCalendarContent,
        gallery_category: Array.isArray(parsed.content?.gallery_category) ? parsed.content.gallery_category : [],
        video_category: Array.isArray(parsed.content?.video_category) ? parsed.content.video_category : [],
      },
    };
    memoryStaticData = hydrated;
    return hydrated;
  } catch {
    window.localStorage.removeItem(staticDataKey);
    return empty;
  }
}

function saveToIndexedDb(data: StaticData): Promise<void> {
  return new Promise((resolve) => {
    try {
      if (typeof window === "undefined" || !window.indexedDB) return resolve();
      const req = window.indexedDB.open(idbDbName, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(idbStoreName)) {
          db.createObjectStore(idbStoreName);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(idbStoreName, "readwrite");
        tx.objectStore(idbStoreName).put(data, staticDataKey);
        tx.oncomplete = () => resolve();
        tx.onerror = () => resolve();
        tx.onabort = () => resolve();
      };
      req.onerror = () => resolve();
    } catch {
      resolve();
    }
  });
}

function loadFromIndexedDb(): Promise<StaticData | null> {
  return new Promise((resolve) => {
    try {
      if (typeof window === "undefined" || !window.indexedDB) return resolve(null);
      const req = window.indexedDB.open(idbDbName, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(idbStoreName)) {
          db.createObjectStore(idbStoreName);
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        const tx = db.transaction(idbStoreName, "readonly");
        const getReq = tx.objectStore(idbStoreName).get(staticDataKey);
        getReq.onsuccess = () => resolve((getReq.result as StaticData) || null);
        getReq.onerror = () => resolve(null);
      };
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

const idbReady = typeof window !== "undefined"
  ? loadFromIndexedDb().then((stored) => {
      if (stored && !memoryStaticData) {
        memoryStaticData = stored;
      }
    })
  : Promise.resolve();

async function writeStaticData(data: StaticData) {
  memoryStaticData = data;
  try {
    window.localStorage.setItem(staticDataKey, JSON.stringify(data));
  } catch {
    // localStorage quota exceeded (e.g. large PDF); IndexedDB + memoryStaticData persist it safely
  }
  await saveToIndexedDb(data);
}

function requireStaticAdmin() {
  if (!readStoredAdmin()) throw new Error("Admin login required.");
}

function visibleContent(items: AdminContentItem[], limit: number) {
  return items
    .filter((item) => item.is_visible)
    .sort((a, b) => {
      const dateA = new Date(a.published_at || a.updated_at || a.created_at).getTime() || 0;
      const dateB = new Date(b.published_at || b.updated_at || b.created_at).getTime() || 0;
      if (dateA !== dateB) return dateB - dateA;
      const updatedA = new Date(a.updated_at || a.created_at).getTime() || 0;
      const updatedB = new Date(b.updated_at || b.created_at).getTime() || 0;
      if (updatedA !== updatedB) return updatedB - updatedA;
      return (a.display_order || 0) - (b.display_order || 0);
    })
    .slice(0, limit);
}

function emptyStats() {
  const data = readStaticData();
  const contentCounts = Object.entries(data.content).map(([type, items]) => ({
    type: type as AdminContentType,
    total: items.length,
    visible: items.filter((item) => item.is_visible).length,
  }));

  return {
    summary: {
      total: data.enquiries.length,
      new: data.enquiries.filter((item) => item.status === "Not Contacted").length,
      contacted: data.enquiries.filter((item) => item.status === "Called").length,
      follow_up: data.enquiries.filter((item) => item.status === "Follow Up").length,
      interested: data.enquiries.filter((item) => item.status === "Interested").length,
      converted: data.enquiries.filter((item) => item.status === "Admitted").length,
      closed: data.enquiries.filter((item) => item.status === "Not Interested").length,
    },
    byStatus: ENQUIRY_STATUSES.map((status) => ({ status, count: data.enquiries.filter((item) => item.status === status).length })),
    bySource: (["home", "contact"] as EnquirySource[]).map((source) => ({ source, count: data.enquiries.filter((item) => item.source === source).length })),
    recent: data.enquiries.slice().sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).slice(0, 6),
    followUps: data.followUps
      .slice()
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 6)
      .map((followUp) => {
        const enquiry = data.enquiries.find((item) => item.id === followUp.enquiry_id);
        return { ...followUp, name: enquiry?.name || "", source: enquiry?.source || "home" };
      }),
    contentCounts,
  };
}

function normalizeContentItem(type: AdminContentType, payload: AdminContentPayload, existing?: AdminContentItem): AdminContentItem {
  const now = new Date().toISOString();
  return {
    id: existing?.id || createId(),
    type,
    title: payload.title || existing?.title || "",
    subtitle: payload.subtitle ?? existing?.subtitle ?? "",
    body: payload.body ?? existing?.body ?? "",
    image_url: payload.image_url ?? existing?.image_url ?? "",
    category: payload.category ?? existing?.category ?? "",
    published_at: payload.published_at || existing?.published_at || null,
    is_visible: payload.is_visible ?? existing?.is_visible ?? true,
    display_order: payload.display_order ?? existing?.display_order ?? 0,
    fields: payload.fields ?? existing?.fields ?? {},
    created_at: existing?.created_at || now,
    updated_at: now,
  };
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(url), {
    credentials: "include",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      ...(init?.headers || {}),
    },
    ...init,
  });

  if (!response.ok) {
    const contentType = response.headers.get("content-type") || "";
    const body = contentType.includes("application/json") ? await response.json().catch(() => ({})) : {};
    throw new Error(body.error || `Request failed with status ${response.status}.`);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return response.json();
}

export type AdminUser = {
  email: string;
};

export type AdminContentType =
  | "news"
  | "event"
  | "gallery"
  | "video"
  | "testimonial"
  | "teacher"
  | "disclosure"
  | "banner"
  | "latest_news"
  | "campus_calendar"
  | "gallery_category"
  | "video_category";

export type AdminContentItem = {
  id: string;
  type: AdminContentType;
  title: string;
  subtitle: string;
  body: string;
  image_url: string;
  category: string;
  published_at: string | null;
  is_visible: boolean;
  display_order: number;
  fields: Record<string, unknown>;
  created_at: string;
  updated_at: string;
};

export type AdminContentPayload = {
  title: string;
  subtitle?: string;
  body?: string;
  image_url?: string;
  category?: string;
  published_at?: string;
  is_visible?: boolean;
  display_order?: number;
  fields?: Record<string, unknown>;
};

export function loginAdmin(email: string, password: string) {
  if (!useApiAuth) {
    return sha256(password).then((passwordHash) => {
      const normalizedEmail = email.trim().toLowerCase();
      if (normalizedEmail !== staticAdminEmail || passwordHash !== staticAdminPasswordHash) {
        throw new Error("Invalid admin credentials.");
      }

      const user = { email: staticAdminEmail };
      storeAdmin(user);
      return { user };
    });
  }

  return request<{ user: AdminUser }>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify({ email, password }),
  });
}

export function getCurrentAdmin() {
  const storedAdmin = readStoredAdmin();
  if (storedAdmin) return Promise.resolve({ user: storedAdmin });
  if (!useApiAuth) return Promise.reject(new Error("Admin login required."));

  return request<{ user: AdminUser }>("/api/auth/me");
}

export function logoutAdmin() {
  clearStoredAdmin();
  if (!useApiAuth) return Promise.resolve();

  return request<void>("/api/auth/logout", {
    method: "POST",
  });
}

async function tryPhpApi<T>(path: string, options?: RequestInit): Promise<{ ok: true; data: T } | { ok: false }> {
  try {
    const response = await fetch(apiUrl(path), {
      cache: "no-store",
      headers: {
        "Content-Type": "application/json",
        ...(options?.headers || {}),
      },
      ...options,
    });
    const contentType = response.headers.get("content-type") || "";
    if (!contentType.includes("application/json")) {
      return { ok: false };
    }
    const data = (await response.json()) as T & { error?: string };
    if (!response.ok) {
      throw new Error(data?.error || `Request failed with status ${response.status}.`);
    }
    return { ok: true, data };
  } catch (error) {
    if (error instanceof TypeError) {
      return { ok: false };
    }
    throw error;
  }
}

export async function submitEnquiry(source: EnquirySource, fields: Record<string, string>) {
  if (!useApiAuth) {
    const remote = await tryPhpApi<{ enquiry: EnquiryDetails }>("/api/enquiries.php", {
      method: "POST",
      body: JSON.stringify({ source, fields }),
    });
    if (remote.ok) return { enquiry: remote.data.enquiry };

    const now = new Date().toISOString();
    const enquiry: EnquiryDetails = {
      id: createId(),
      source,
      name: fields.name || "",
      contact: fields.contact || fields.phone || fields.mobile || fields.mobileNumber || "",
      email: fields.email || "",
      status: "Not Contacted",
      first_contacted_at: null,
      next_follow_up_at: null,
      last_follow_up_at: null,
      submitted_data: fields,
      created_at: now,
      updated_at: now,
    };
    const data = readStaticData();
    data.enquiries.unshift(enquiry);
    writeStaticData(data);
    return { enquiry };
  }

  return request<{ enquiry: EnquiryDetails }>("/api/enquiries", {
    method: "POST",
    body: JSON.stringify({ source, fields }),
  });
}

export async function getStats() {
  if (!useApiAuth) {
    requireStaticAdmin();
    const remote = await tryPhpApi<{
      summary: Record<string, number>;
      byStatus: { status: EnquiryStatus; count: number }[];
      bySource: { source: EnquirySource; count: number }[];
      recent: EnquiryListItem[];
    }>("/api/enquiries.php?stats=1");
    if (remote.ok) {
      return {
        ...remote.data,
        followUps: [] as (FollowUp & { name: string; source: EnquirySource })[],
        contentCounts: [] as { type: AdminContentType; total: number; visible: number }[],
      };
    }
    return emptyStats();
  }

  return request<{
    summary: Record<string, number>;
    byStatus: { status: EnquiryStatus; count: number }[];
    bySource: { source: EnquirySource; count: number }[];
    recent: EnquiryListItem[];
    followUps: (FollowUp & { name: string; source: EnquirySource })[];
    contentCounts: { type: AdminContentType; total: number; visible: number }[];
  }>("/api/admin/stats");
}

export async function getEnquiries(params: URLSearchParams) {
  if (!useApiAuth) {
    requireStaticAdmin();
    const page = Math.max(1, Number(params.get("page") || 1));
    const pageSize = Math.min(100, Math.max(5, Number(params.get("pageSize") || 10)));
    const remoteParams = new URLSearchParams(params);
    remoteParams.set("limit", String(pageSize));
    const remote = await tryPhpApi<{
      items: EnquiryListItem[];
      total: number;
      page: number;
      totalPages: number;
    }>(`/api/enquiries.php?${remoteParams.toString()}`);
    if (remote.ok) {
      return {
        enquiries: remote.data.items,
        total: remote.data.total,
        page: remote.data.page,
        pageSize,
        pages: remote.data.totalPages,
      };
    }

    const data = readStaticData();
    const source = params.get("source") as EnquirySource | "all" | null;
    const status = params.get("status") as EnquiryStatus | "all" | null;
    const search = (params.get("search") || "").toLowerCase();
    const sort = params.get("sort") || "latest";
    const filtered = data.enquiries
      .filter((item) => !source || source === "all" || item.source === source)
      .filter((item) => !status || status === "all" || item.status === status)
      .filter((item) => !search || [item.name, item.contact, item.email].join(" ").toLowerCase().includes(search))
      .sort((a, b) => {
        if (sort === "oldest") return new Date(a.created_at).getTime() - new Date(b.created_at).getTime();
        if (sort === "name") return a.name.localeCompare(b.name);
        if (sort === "status") return a.status.localeCompare(b.status) || new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
      });
    const offset = (page - 1) * pageSize;
    return {
      enquiries: filtered.slice(offset, offset + pageSize),
      total: filtered.length,
      page,
      pageSize,
      pages: Math.max(1, Math.ceil(filtered.length / pageSize)),
    };
  }

  return request<{
    enquiries: EnquiryListItem[];
    total: number;
    page: number;
    pageSize: number;
    pages: number;
  }>(`/api/admin/enquiries?${params.toString()}`);
}

export async function getEnquiry(id: string) {
  if (!useApiAuth) {
    requireStaticAdmin();
    const remote = await tryPhpApi<{ enquiry: EnquiryDetails; followUps: FollowUp[] }>(`/api/enquiries.php?id=${encodeURIComponent(id)}`);
    if (remote.ok) return remote.data;

    const data = readStaticData();
    const enquiry = data.enquiries.find((item) => item.id === id);
    if (!enquiry) throw new Error("Enquiry not found.");
    return {
      enquiry,
      followUps: data.followUps.filter((item) => item.enquiry_id === id).sort((a, b) => new Date(a.created_at).getTime() - new Date(b.created_at).getTime()),
    };
  }

  return request<{ enquiry: EnquiryDetails; followUps: FollowUp[] }>(`/api/admin/enquiries/${id}`);
}

export async function updateEnquiryStatus(id: string, status: EnquiryStatus) {
  if (!useApiAuth) {
    requireStaticAdmin();
    const remote = await tryPhpApi<{ enquiry: EnquiryDetails }>(`/api/enquiries.php?id=${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
    if (remote.ok) return { enquiry: remote.data.enquiry };

    const data = readStaticData();
    const enquiry = data.enquiries.find((item) => item.id === id);
    if (!enquiry) throw new Error("Enquiry not found.");
    enquiry.status = status;
    enquiry.updated_at = new Date().toISOString();
    if (status !== "Not Contacted" && !enquiry.first_contacted_at) enquiry.first_contacted_at = enquiry.updated_at;
    writeStaticData(data);
    return { enquiry };
  }

  return request<{ enquiry: EnquiryDetails }>(`/api/admin/enquiries/${id}/status`, {
    method: "PATCH",
    body: JSON.stringify({ status }),
  });
}

export async function addFollowUp(id: string, payload: { status: EnquiryStatus; remarks: string; firstContactedAt: string; nextFollowUpAt: string }) {
  if (!useApiAuth) {
    requireStaticAdmin();
    const remote = await tryPhpApi<{ enquiry: EnquiryDetails; followUps: FollowUp[] }>(`/api/enquiries.php?id=${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({
        status: payload.status,
        remarks: payload.remarks,
        first_contacted_at: payload.firstContactedAt || null,
        next_follow_up_at: payload.nextFollowUpAt || null,
      }),
    });
    if (remote.ok) {
      const latestFollowUp = remote.data.followUps[remote.data.followUps.length - 1];
      return { enquiry: remote.data.enquiry, followUp: latestFollowUp };
    }

    const data = readStaticData();
    const enquiry = data.enquiries.find((item) => item.id === id);
    if (!enquiry) throw new Error("Enquiry not found.");
    const now = new Date().toISOString();
    const followUp: FollowUp = {
      id: createId(),
      enquiry_id: id,
      status: payload.status,
      remarks: payload.remarks || "Follow-up updated.",
      next_follow_up_date: payload.nextFollowUpAt ? payload.nextFollowUpAt.slice(0, 10) : null,
      next_follow_up_at: payload.nextFollowUpAt || null,
      created_at: now,
    };
    enquiry.status = payload.status;
    enquiry.first_contacted_at = payload.firstContactedAt || enquiry.first_contacted_at || now;
    enquiry.next_follow_up_at = payload.nextFollowUpAt || null;
    enquiry.last_follow_up_at = now;
    enquiry.updated_at = now;
    data.followUps.push(followUp);
    writeStaticData(data);
    return { enquiry, followUp };
  }

  return request<{ enquiry: EnquiryDetails; followUp: FollowUp }>(`/api/admin/enquiries/${id}/follow-ups`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function deleteEnquiry(id: string) {
  if (!useApiAuth) {
    requireStaticAdmin();
    const remote = await tryPhpApi<void>(`/api/enquiries.php?id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (remote.ok) return;

    const data = readStaticData();
    data.enquiries = data.enquiries.filter((item) => item.id !== id);
    data.followUps = data.followUps.filter((item) => item.enquiry_id !== id);
    writeStaticData(data);
    return;
  }

  return request<void>(`/api/admin/enquiries/${id}`, {
    method: "DELETE",
  });
}

function mergeSeededRemoteItems(
  initialItems: AdminContentItem[],
  remoteItems: AdminContentItem[],
  sortByDisplayOrder = false
): AdminContentItem[] {
  const byId = new Map<string, AdminContentItem>();
  initialItems.forEach((item) => byId.set(item.id, item));
  remoteItems.forEach((item) => byId.set(item.id, item));
  return Array.from(byId.values())
    .filter((item) => item.fields?.deleted !== true)
    .sort((a, b) => {
      if (sortByDisplayOrder) {
        const orderA = a.display_order || 9999;
        const orderB = b.display_order || 9999;
        if (orderA !== orderB) return orderA - orderB;
      }
      const dateA = new Date(a.published_at || a.updated_at || a.created_at).getTime() || 0;
      const dateB = new Date(b.published_at || b.updated_at || b.created_at).getTime() || 0;
      if (dateA !== dateB) return dateB - dateA;
      const updatedA = new Date(a.updated_at || a.created_at).getTime() || 0;
      const updatedB = new Date(b.updated_at || b.created_at).getTime() || 0;
      if (updatedA !== updatedB) return updatedB - updatedA;
      return (a.display_order || 0) - (b.display_order || 0);
    });
}

export async function getContent(type: AdminContentType) {
  if (!useApiAuth) {
    requireStaticAdmin();
    await idbReady;
    const remote = await tryPhpApi<{ items: AdminContentItem[] }>(`/api/content.php?type=${encodeURIComponent(type)}&limit=500`);
    if (remote.ok) {
      if (type === "gallery") {
        return { items: mergeSeededRemoteItems(initialGalleryContent, remote.data.items) };
      }
      if (type === "video") {
        return { items: mergeSeededRemoteItems(initialVideoContent, remote.data.items) };
      }
      if (type === "campus_calendar") {
        return { items: mergeSeededRemoteItems(initialCampusCalendarContent, remote.data.items, true) };
      }
      return { items: remote.data.items };
    }

    const items = [...readStaticData().content[type]].sort((a, b) => {
      const dateA = new Date(a.published_at || a.updated_at || a.created_at).getTime() || 0;
      const dateB = new Date(b.published_at || b.updated_at || b.created_at).getTime() || 0;
      if (dateA !== dateB) return dateB - dateA;
      const updatedA = new Date(a.updated_at || a.created_at).getTime() || 0;
      const updatedB = new Date(b.updated_at || b.created_at).getTime() || 0;
      if (updatedA !== updatedB) return updatedB - updatedA;
      const timeA = new Date(a.published_at || a.created_at).getTime() || 0;
      const timeB = new Date(b.published_at || b.created_at).getTime() || 0;
      if (timeA !== timeB) return timeB - timeA;
      return (a.display_order || 0) - (b.display_order || 0);
    });
    return { items };
  }

  return request<{ items: AdminContentItem[] }>(`/api/admin/content/${type}`);
}

export async function getPublicContent(type: AdminContentType, limit = 100) {
  if (!useApiAuth) {
    await idbReady;
    const remote = await tryPhpApi<{ items: AdminContentItem[] }>(
      `/api/content.php?type=${encodeURIComponent(type)}&limit=${limit}&only_visible=1`
    );
    if (remote.ok) {
      if (type === "gallery" || type === "video" || type === "campus_calendar") {
        const allRemote = await tryPhpApi<{ items: AdminContentItem[] }>(
          `/api/content.php?type=${encodeURIComponent(type)}&limit=500`
        );
        const seedItems =
          type === "gallery"
            ? initialGalleryContent
            : type === "video"
            ? initialVideoContent
            : initialCampusCalendarContent;
        const merged = mergeSeededRemoteItems(
          seedItems,
          allRemote.ok ? allRemote.data.items : remote.data.items,
          type === "campus_calendar"
        );
        return { items: merged.filter((item) => item.is_visible !== false).slice(0, limit) };
      }
      return { items: remote.data.items };
    }

    return { items: visibleContent(readStaticData().content[type], limit) };
  }

  return request<{ items: AdminContentItem[] }>(`/api/content/${type}?limit=${limit}`);
}

export async function createContent(type: AdminContentType, payload: AdminContentPayload) {
  if (!useApiAuth) {
    requireStaticAdmin();
    await idbReady;
    const remote = await tryPhpApi<{ item: AdminContentItem }>(`/api/content.php?type=${encodeURIComponent(type)}`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
    if (remote.ok && remote.data.item) return { item: remote.data.item };

    const data = readStaticData();
    const item = normalizeContentItem(type, payload);
    data.content[type] = [item, ...data.content[type]];
    await writeStaticData(data);
    return { item };
  }

  return request<{ item: AdminContentItem }>(`/api/admin/content/${type}`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function updateContent(type: AdminContentType, id: string, payload: AdminContentPayload) {
  if (!useApiAuth) {
    requireStaticAdmin();
    await idbReady;
    const remote = await tryPhpApi<{ item: AdminContentItem }>(
      `/api/content.php?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`,
      {
        method: "PATCH",
        body: JSON.stringify({ ...payload, id }),
      }
    );
    if (remote.ok && remote.data.item) return { item: remote.data.item };

    const data = readStaticData();
    const existing = data.content[type].find((item) => item.id === id);
    if (!existing) throw new Error("Content item not found.");
    const item = normalizeContentItem(type, payload, existing);
    data.content[type] = data.content[type].map((candidate) => (candidate.id === id ? item : candidate));
    await writeStaticData(data);
    return { item };
  }

  return request<{ item: AdminContentItem }>(`/api/admin/content/${type}/${id}`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
}

export async function uploadDocumentFile(file: File): Promise<string> {
  try {
    const formData = new FormData();
    formData.append("file", file);
    const response = await fetch(apiUrl("/api/upload.php"), {
      method: "POST",
      body: formData,
    });
    const contentType = response.headers.get("content-type") || "";
    if (contentType.includes("application/json")) {
      const data = (await response.json()) as { url?: string; error?: string };
      if (!response.ok) {
        throw new Error(data?.error || `Upload failed with status ${response.status}.`);
      }
      if (data.url) return data.url;
    }
  } catch (error) {
    if (!(error instanceof TypeError)) throw error;
  }

  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("Unable to read file."));
    reader.readAsDataURL(file);
  });
}

export async function deleteContent(type: AdminContentType, id: string) {
  if (!useApiAuth) {
    requireStaticAdmin();
    await idbReady;
    const isSeededGallery = type === "gallery" && initialGalleryContent.some((g) => g.id === id);
    const isSeededVideo = type === "video" && initialVideoContent.some((v) => v.id === id);
    const isSeededCalendar = type === "campus_calendar" && initialCampusCalendarContent.some((c) => c.id === id);
    if (isSeededGallery || isSeededVideo || isSeededCalendar) {
      const remoteMark = await tryPhpApi<void>(`/api/content.php?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`, {
        method: "POST",
        body: JSON.stringify({ id, title: id, is_visible: false, fields: { deleted: true } }),
      });
      if (remoteMark.ok) return;
    }
    const remote = await tryPhpApi<void>(`/api/content.php?type=${encodeURIComponent(type)}&id=${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    if (remote.ok) return;

    const data = readStaticData();
    data.content[type] = data.content[type].filter((item) => item.id !== id);
    await writeStaticData(data);
    return;
  }

  return request<void>(`/api/admin/content/${type}/${id}`, {
    method: "DELETE",
  });
}
