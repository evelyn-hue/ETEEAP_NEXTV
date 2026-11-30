"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { LayoutGroup, motion } from "framer-motion";
import Fetch_to from "@/utilities/Fetch_to";
import StaggerContainer from "@/components/shared/StaggerContainer";
import StaggerItem from "@/components/shared/StaggerItem";
import SectionEyebrow from "@/components/shared/SectionEyebrow";
import Reveal from "@/components/shared/Reveal";
import Skeleton from "@/components/shared/Skeleton";
import { sanitizeHtml } from "@/lib/sanitize";

type PostType = "blog" | "video" | "event";

type Post = {
  id: string;
  type: PostType;
  title: string;
  body: string | null;
  cover_image: string | null;
  video_url: string | null;
  event_date: string | null;
  event_location: string | null;
  status: "draft" | "published";
  created_at: string;
};

function toEmbedUrl(url: string): string | null {
  const trimmed = url.trim();
  if (!trimmed) return null;

  const ytMatch = trimmed.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/,
  );
  if (ytMatch) return `https://www.youtube.com/embed/${ytMatch[1]}`;

  const vimeoMatch = trimmed.match(/vimeo\.com\/(\d+)/);
  if (vimeoMatch) return `https://player.vimeo.com/video/${vimeoMatch[1]}`;

  const driveMatch = trimmed.match(/drive\.google\.com\/file\/d\/([^/]+)/);
  if (driveMatch) return `https://drive.google.com/file/d/${driveMatch[1]}/preview`;

  return trimmed;
}

export default function PublicContent() {
  const tabGroupId = useId();
  const [tab, setTab] = useState<PostType>("blog");
  const [posts, setPosts] = useState<Post[]>([]);
  const [loading, setLoading] = useState(true);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const requested = params.get("tab");
    if (requested === "blog" || requested === "video" || requested === "event") {
      setTab(requested);
    }
  }, []);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      try {
        const result = await Fetch_to("/services/supabase/content/retrieve", {});
        const rows = Array.isArray(result.data)
          ? result.data
          : result.data?.data || [];
        const published = (rows as Post[]).filter(
          (p) => p.status === "published",
        );
        setPosts(published);
      } catch (error) {
        console.error("Failed to fetch content:", error);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const filtered = useMemo(
    () => posts.filter((p) => p.type === tab),
    [posts, tab],
  );

  const formatDate = (d?: string | null) =>
    d
      ? new Date(d).toLocaleDateString(undefined, {
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : "";

  const tabs: { key: PostType; label: string }[] = [
    { key: "blog", label: "Blogs" },
    { key: "video", label: "Videos" },
    { key: "event", label: "Events" },
  ];

  const handleTabKeyDown = (e: React.KeyboardEvent, idx: number) => {
    if (e.key === "ArrowRight") {
      e.preventDefault();
      const next = (idx + 1) % tabs.length;
      setTab(tabs[next].key);
      tabRefs.current[next]?.focus();
    } else if (e.key === "ArrowLeft") {
      e.preventDefault();
      const prev = (idx - 1 + tabs.length) % tabs.length;
      setTab(tabs[prev].key);
      tabRefs.current[prev]?.focus();
    }
  };

  return (
    <div className="pt-14">
      <section className="relative flex h-64 w-full items-center justify-center overflow-hidden bg-primary md:h-72">
        <div className="absolute inset-0 bg-black/40" />
        <div className="relative z-10 px-6 text-center">
          <SectionEyebrow className="text-center text-blue-200">
            Updates
          </SectionEyebrow>
          <h1 className="font-display text-4xl font-bold tracking-[-0.025em] text-white md:text-5xl">
            News &amp; Events
          </h1>
          <p className="mx-auto mt-4 max-w-xl leading-relaxed text-white/80">
            Latest blogs, videos, and events from the LCCB ETEEAP community.
          </p>
        </div>
      </section>

      <div className="mx-auto max-w-7xl px-6 py-16">
        <LayoutGroup id={`content-tabs-${tabGroupId}`}>
          <div
            role="tablist"
            aria-label="Content categories"
            className="mb-8 flex flex-wrap gap-2"
          >
            {tabs.map((t, idx) => {
              const selected = tab === t.key;
              return (
                <button
                  key={t.key}
                  ref={(el) => {
                    tabRefs.current[idx] = el;
                  }}
                  type="button"
                  role="tab"
                  aria-selected={selected}
                  tabIndex={selected ? 0 : -1}
                  onKeyDown={(e) => handleTabKeyDown(e, idx)}
                  onClick={() => setTab(t.key)}
                  className={`relative min-h-11 rounded-full px-5 py-2 text-sm font-semibold transition-colors ${
                    selected
                      ? "text-white"
                      : "bg-white text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50"
                  }`}
                >
                  {selected ? (
                    <motion.span
                      layoutId="public-content-tab-pill"
                      aria-hidden="true"
                      transition={{ type: "spring", stiffness: 420, damping: 32 }}
                      className="absolute inset-0 rounded-full bg-blue-600 border-b-2 border-blue-800 shadow-xs"
                    />
                  ) : null}
                  <span className="relative z-10 text-trim">{t.label}</span>
                </button>
              );
            })}
          </div>
        </LayoutGroup>

        {loading ? (
          <div
            className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3"
            aria-busy="true"
            aria-label="Loading content"
          >
            {Array.from({ length: 3 }).map((_, i) => (
              <div
                key={i}
                className="overflow-hidden rounded-2xl bg-white p-5 shadow-sm ring-1 ring-slate-200/40 space-y-4"
              >
                <Skeleton className="h-44 w-full rounded-xl" />
                <Skeleton className="h-6 w-3/4" />
                <Skeleton className="h-4 w-full" />
              </div>
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-12 text-center text-slate-600">
            No {tabs.find((t) => t.key === tab)?.label.toLowerCase()} published
            yet.
          </p>
        ) : tab === "video" ? (
          <StaggerContainer className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {filtered.map((post) => {
              const embed = post.video_url ? toEmbedUrl(post.video_url) : null;
              return (
                <StaggerItem key={post.id}>
                  <div className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/40">
                    {embed ? (
                      <div className="aspect-video">
                        <iframe
                          src={embed}
                          title={post.title}
                          loading="lazy"
                          className="h-full w-full"
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                        />
                      </div>
                    ) : post.cover_image ? (
                      <div className="relative aspect-video">
                        <Image
                          src={post.cover_image}
                          alt={post.title}
                          fill
                          className="object-cover"
                          unoptimized
                        />
                      </div>
                    ) : null}
                    <div className="p-5">
                      <h2 className="font-bold text-primary">{post.title}</h2>
                    </div>
                  </div>
                </StaggerItem>
              );
            })}
          </StaggerContainer>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {filtered.map((post) => (
              <Reveal key={post.id}>
                <article className="overflow-hidden rounded-2xl bg-white shadow-sm ring-1 ring-slate-200/40 h-full flex flex-col">
                  {post.cover_image ? (
                    <div className="relative aspect-video w-full bg-slate-100">
                      <Image
                        src={post.cover_image}
                        alt={post.title}
                        fill
                        className="object-cover"
                        unoptimized
                      />
                    </div>
                  ) : null}
                  <div className="p-6 md:p-8">
                    <h2 className="font-display text-2xl font-bold tracking-[-0.02em] text-primary">
                      {post.title}
                    </h2>
                    {post.type === "event" ? (
                      <p className="tabular-nums mt-2 text-sm text-slate-500">
                        {formatDate(post.event_date)}
                        {post.event_location ? ` · ${post.event_location}` : ""}
                      </p>
                    ) : (
                      <p className="tabular-nums mt-1.5 text-sm text-slate-500">
                        {formatDate(post.created_at)}
                      </p>
                    )}
                    {post.body ? (
                      <div
                        className="prose mt-4 max-w-prose text-sm leading-relaxed text-slate-700"
                        dangerouslySetInnerHTML={{
                          __html: sanitizeHtml(post.body),
                        }}
                      />
                    ) : null}
                  </div>
                </article>
              </Reveal>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
