import Layout from "@/components/Layout";
import PageHero from "@/components/PageHero";
import { Play, Film } from "lucide-react";
import { useEffect, useState, useMemo } from "react";
import { getPublicContent } from "@/lib/api";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export type Video = {
  id: string;
  youtubeId?: string;
  title: string;
  description: string;
  category: string;
  categorySlug: string;
  date?: string;
  videoUrl?: string;
  thumbnail?: string;
  isDirectVideo?: boolean;
};

export const defaultVideos: Video[] = [
  {
    id: "sjrps-rajajinagar-campus-film",
    title: "SJR Public School, Rajajinagar — Campus Tour & Highlights",
    description: "Experience our state-of-the-art campus, dedicated faculty, and dynamic student life at SJR Public School, Rajajinagar.",
    category: "Campus & Activities",
    categorySlug: "campus",
    date: "14/10/2026",
    videoUrl: "/videos/sjrps-rajajinagar.mp4",
    thumbnail: "/images/Photos/School Building/school-building-main-gate.jpg",
    isDirectVideo: true,
  },
];

export const videos = defaultVideos;

function getYoutubeId(value: unknown): string {
  const text = typeof value === "string" ? value.trim() : "";
  if (!text) return "";
  const watchMatch = text.match(/[?&]v=([^&]+)/);
  const shortMatch = text.match(/youtu\.be\/([^?&]+)/);
  const embedMatch = text.match(/youtube\.com\/embed\/([^?&]+)/);
  const liveMatch = text.match(/youtube\.com\/live\/([^?&]+)/);
  const shortsMatch = text.match(/youtube\.com\/shorts\/([^?&]+)/);
  const directId = /^[a-zA-Z0-9_-]{11}$/.test(text) ? text : "";
  return watchMatch?.[1] || shortMatch?.[1] || embedMatch?.[1] || liveMatch?.[1] || shortsMatch?.[1] || directId || "";
}

const VideoGallery = () => {
  const [adminVideos, setAdminVideos] = useState<Video[] | null>(null);
  const [selectedVideo, setSelectedVideo] = useState<Video | null>(null);

  useEffect(() => {
    getPublicContent("video", 500)
      .then((result) => {
        if (result && result.items && result.items.length > 0) {
          const sorted = [...result.items].sort((a, b) => {
            const dateA = new Date(a.published_at || a.updated_at || a.created_at).getTime() || 0;
            const dateB = new Date(b.published_at || b.updated_at || b.created_at).getTime() || 0;
            if (dateA !== dateB) return dateB - dateA;
            return (
              (new Date(b.updated_at || b.created_at).getTime() || 0) -
              (new Date(a.updated_at || a.created_at).getTime() || 0)
            );
          });
          setAdminVideos(
            sorted.map((item) => {
              const ytId = getYoutubeId(item.fields?.youtubeId || item.image_url || item.title);
              const isDirect =
                Boolean(item.fields?.isDirectVideo) ||
                (item.image_url
                  ? /\.(mp4|webm|mov|ogg)(\?.*)?$/i.test(item.image_url) || item.image_url.startsWith("/videos/")
                  : false);
              const thumb =
                (item.fields?.thumbnail as string) ||
                (ytId && !isDirect
                  ? `https://img.youtube.com/vi/${ytId}/hqdefault.jpg`
                  : item.image_url && !isDirect
                  ? item.image_url
                  : "/images/Photos/School Building/school-building-main-gate.jpg");

              const catSlug = item.category || "campus";
              const catLabel =
                (item.fields?.categoryLabel as string) ||
                item.subtitle ||
                catSlug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

              return {
                id: item.id,
                youtubeId: ytId || undefined,
                title: item.title || "Untitled video",
                description: item.body || item.subtitle || "SJR Public School video gallery item.",
                category: catLabel,
                categorySlug: catSlug,
                date: item.published_at ? new Date(item.published_at).toLocaleDateString("en-GB") : undefined,
                videoUrl: isDirect ? item.image_url : undefined,
                thumbnail: thumb,
                isDirectVideo: isDirect,
              };
            })
          );
        } else {
          setAdminVideos(null);
        }
      })
      .catch(() => setAdminVideos(null));
  }, []);

  const displayVideos = useMemo(() => {
    if (adminVideos && adminVideos.length > 0) {
      return adminVideos;
    }
    return defaultVideos;
  }, [adminVideos]);

  return (
    <Layout>
      <PageHero
        title="Video Gallery"
        breadcrumbs={[{ label: "Gallery" }, { label: "Videos" }]}
      />

      <section className="py-12 md:py-16 bg-white">
        <div className="container mx-auto px-4 max-w-7xl">
          {displayVideos.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {displayVideos.map((video) => (
                <button
                  key={video.id}
                  type="button"
                  onClick={() => setSelectedVideo(video)}
                  aria-label={`Play ${video.title}`}
                  className="group relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-900 shadow-sm transition-all duration-300 hover:shadow-xl focus:outline-none focus:ring-2 focus:ring-[#1a7a42] focus:ring-offset-2"
                >
                  <img
                    src={video.thumbnail || "/images/Photos/School Building/school-building-main-gate.jpg"}
                    alt={video.title}
                    className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-105"
                    onError={(e) => {
                      (e.currentTarget as HTMLImageElement).src =
                        "/images/Photos/School Building/school-building-main-gate.jpg";
                    }}
                  />
                  <div className="absolute inset-0 bg-black/20 transition-colors duration-300 group-hover:bg-black/35 flex items-center justify-center">
                    <div className="flex h-14 w-14 items-center justify-center rounded-full bg-[#1a7a42] text-white shadow-lg transition-transform duration-300 group-hover:scale-110">
                      <Play className="h-6 w-6 fill-current ml-0.5" />
                    </div>
                  </div>
                </button>
              ))}
            </div>
          ) : (
            <div className="py-16 text-center">
              <Film className="mx-auto h-12 w-12 text-slate-300 mb-3" />
              <p className="text-base font-semibold text-[#3b241d]">No videos available</p>
            </div>
          )}
        </div>
      </section>

      <Dialog open={Boolean(selectedVideo)} onOpenChange={(open) => !open && setSelectedVideo(null)}>
        <DialogContent className="max-w-4xl p-0 overflow-hidden bg-black border-none text-white">
          <DialogHeader className="sr-only">
            <DialogTitle>{selectedVideo?.title || "Video Player"}</DialogTitle>
          </DialogHeader>
          {selectedVideo && (
            <div className="relative aspect-video w-full bg-black">
              {selectedVideo.isDirectVideo || selectedVideo.videoUrl ? (
                <video
                  key={selectedVideo.id + (selectedVideo.videoUrl || "")}
                  src={selectedVideo.videoUrl}
                  controls
                  autoPlay
                  preload="metadata"
                  poster={selectedVideo.thumbnail}
                  className="h-full w-full object-contain"
                >
                  Your browser does not support HTML5 video.
                </video>
              ) : selectedVideo.youtubeId ? (
                <iframe
                  key={selectedVideo.id + selectedVideo.youtubeId}
                  className="h-full w-full"
                  src={`https://www.youtube.com/embed/${selectedVideo.youtubeId}?rel=0&autoplay=1`}
                  title={selectedVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              ) : (
                <div className="flex h-full w-full items-center justify-center text-white/60">
                  <Film className="mr-2 h-6 w-6" />
                  Video not playable
                </div>
              )}
            </div>
          )}
        </DialogContent>
      </Dialog>
    </Layout>
  );
};

export default VideoGallery;
