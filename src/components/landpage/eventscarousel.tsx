"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import {
  Calendar,
  MapPin,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import Fetch_to from "@/utilities/Fetch_to";
import SectionHeading from "@/components/shared/SectionHeading";
import SectionEyebrow from "@/components/shared/SectionEyebrow";
import Skeleton from "@/components/shared/Skeleton";

type EventPost = {
  id: string;
  title: string;
  body: string | null;
  cover_image: string | null;
  event_date: string | null;
  event_location: string | null;
};

export default function EventsCarousel() {
  const reduced = useReducedMotion();
  const [events, setEvents] = useState<EventPost[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [activeIndex, setActiveIndex] = useState(0);
  const [direction, setDirection] = useState(0);

  useEffect(() => {
    const load = async () => {
      setLoading(true);
      setError("");
      try {
        const result = await Fetch_to("/services/supabase/content/retrieve", {
          type: "event",
          status: "published",
        });
        if (!result.success) {
          setError(result.message || "Unable to load upcoming events.");
          setEvents([]);
          return;
        }
        const rows = Array.isArray(result.data)
          ? result.data
          : result.data?.data || [];
        const today = new Date();
        const todayStr = `${today.getFullYear()}-${String(
          today.getMonth() + 1,
        ).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
        const upcoming = (rows as EventPost[])
          .filter((p) => p.title)
          .filter((p) => !p.event_date || p.event_date >= todayStr)
          .sort((a, b) =>
            (a.event_date || "9999").localeCompare(b.event_date || "9999"),
          );
        setEvents(upcoming);
      } catch {
        setError("Unable to load upcoming events.");
      } finally {
        setLoading(false);
      }
    };
    void load();
  }, []);

  const current = events[activeIndex];

  const goTo = (index: number) => {
    if (events.length === 0) return;
    setDirection(index > activeIndex ? 1 : -1);
    setActiveIndex((index + events.length) % events.length);
  };

  const formatDate = (d?: string | null) =>
    d
      ? new Date(d).toLocaleDateString(undefined, {
          year: "numeric",
          month: "long",
          day: "numeric",
        })
      : "";

  if (loading) {
    return (
      <section className="bg-section-warm py-20" aria-busy="true" aria-label="Loading upcoming events">
        <div className="mx-auto max-w-7xl px-6">
          <SectionEyebrow className="text-center">What&apos;s Happening</SectionEyebrow>
          <SectionHeading className="text-center mb-10">
            Upcoming Events
          </SectionHeading>
          <div className="mx-auto max-w-3xl overflow-hidden rounded-2xl bg-white shadow-lg">
            <div className="flex flex-col md:flex-row">
              <Skeleton className="h-56 w-full md:h-72 md:w-1/2 rounded-none" />
              <div className="flex-1 space-y-4 p-6 md:p-8">
                <Skeleton className="h-7 w-3/4" />
                <Skeleton className="h-4 w-1/2" />
                <Skeleton className="h-4 w-full" />
                <Skeleton className="h-4 w-5/6" />
                <Skeleton className="h-10 w-32 rounded-xl mt-2" />
              </div>
            </div>
          </div>
        </div>
      </section>
    );
  }

  if (error) {
    return (
      <section className="bg-section-warm py-20">
        <div className="mx-auto max-w-7xl px-6 text-center">
          <SectionEyebrow className="text-center">What&apos;s Happening</SectionEyebrow>
          <SectionHeading className="text-center mb-10">
            Upcoming Events
          </SectionHeading>
          <p className="text-center text-sm text-red-600" role="alert">
            {error}
          </p>
        </div>
      </section>
    );
  }

  if (events.length === 0) {
    return null;
  }

  return (
    <section className="bg-section-warm py-20" aria-label="Upcoming events carousel">
      <div className="mx-auto max-w-7xl px-6">
        <SectionEyebrow className="text-center">What&apos;s Happening</SectionEyebrow>
        <SectionHeading className="text-center mb-10">
          Upcoming Events
        </SectionHeading>
        <div className="relative mx-auto max-w-3xl">
          <div className="grid overflow-hidden rounded-2xl shadow-lg ring-1 ring-slate-200/40">
            <AnimatePresence initial={false} custom={direction} mode="popLayout">
              <motion.div
                key={current.id}
                custom={direction}
                initial={
                  reduced ? { opacity: 0 } : { opacity: 0, x: direction * 64 }
                }
                animate={reduced ? { opacity: 1 } : { opacity: 1, x: 0 }}
                exit={
                  reduced ? { opacity: 0 } : { opacity: 0, x: direction * -64 }
                }
                transition={{
                  type: "spring",
                  stiffness: 340,
                  damping: 30,
                  mass: 0.85,
                }}
                className="col-start-1 row-start-1 flex flex-col bg-white md:flex-row"
              >
                {current.cover_image ? (
                  <div className="relative h-56 shrink-0 bg-slate-200 md:h-auto md:w-1/2">
                    <Image
                      src={current.cover_image}
                      alt={current.title}
                      fill
                      className="object-cover"
                      unoptimized
                    />
                  </div>
                ) : null}
                <div className="flex flex-1 flex-col justify-center p-6 md:p-8">
                  <h3 className="font-display text-2xl font-bold tracking-[-0.02em] text-slate-900">
                    {current.title}
                  </h3>
                  {(current.event_date || current.event_location) && (
                    <div className="mt-3 space-y-1.5 text-sm text-slate-600">
                      {current.event_date ? (
                        <p className="tabular-nums flex items-center gap-2">
                          <Calendar className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
                          {formatDate(current.event_date)}
                        </p>
                      ) : null}
                      {current.event_location ? (
                        <p className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-blue-600 shrink-0" aria-hidden="true" />
                          {current.event_location}
                        </p>
                      ) : null}
                    </div>
                  )}
                  {current.body ? (
                    <p className="mt-4 max-w-prose text-sm text-slate-600 line-clamp-3">
                      {current.body.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim()}
                    </p>
                  ) : null}
                  <Link
                    href="/news?tab=event"
                    className="mt-6 inline-flex min-h-11 w-fit items-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700"
                  >
                    View Event
                  </Link>
                </div>
              </motion.div>
            </AnimatePresence>
          </div>

          {events.length > 1 ? (
            <>
              <button
                type="button"
                aria-label="Previous event"
                onClick={() => goTo(activeIndex - 1)}
                className="absolute left-2 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-slate-800 shadow-lg ring-1 ring-slate-200/60 transition-transform hover:scale-105 hover:bg-white sm:-left-5"
              >
                <ChevronLeft size={22} aria-hidden="true" />
              </button>
              <button
                type="button"
                aria-label="Next event"
                onClick={() => goTo(activeIndex + 1)}
                className="absolute right-2 top-1/2 z-10 inline-flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/95 text-slate-800 shadow-lg ring-1 ring-slate-200/60 transition-transform hover:scale-105 hover:bg-white sm:-right-5"
              >
                <ChevronRight size={22} aria-hidden="true" />
              </button>
            </>
          ) : null}
        </div>

        {events.length > 1 ? (
          <div className="mt-6 flex items-center justify-center gap-3">
            {events.map((event, index) => (
              <button
                key={event.id}
                type="button"
                data-compact
                aria-label={`Go to ${event.title}`}
                aria-current={index === activeIndex ? "true" : undefined}
                onClick={() => goTo(index)}
                className={`icon-hit-target h-2.5 rounded-full transition-all duration-300 ${
                  index === activeIndex
                    ? "w-8 bg-blue-600"
                    : "w-2.5 bg-slate-300 hover:bg-slate-400"
                }`}
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}
