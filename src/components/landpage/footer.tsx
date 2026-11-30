export default function Footer() {
  return (
    <footer className="relative overflow-hidden bg-section-navy pt-12 pb-[max(1.5rem,env(safe-area-inset-bottom,0px))] text-white">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-8 px-6 md:flex-row md:items-start">
        {/* LEFT: LOGOS + DESCRIPTION */}
        <div className="flex flex-1 flex-col items-start justify-start gap-4">
          <div className="flex items-center gap-2">
            <span className="text-lg font-bold tracking-tight text-white">LCCB</span>
            <span className="border-l border-blue-400 pl-2 text-sm font-semibold text-blue-200">
              ETEEAP
            </span>
          </div>

          <p className="mt-1 max-w-sm leading-relaxed text-slate-200">
            Empowering working adults to earn a degree through recognition of prior
            learning and professional experience.
          </p>
        </div>

        {/* CENTER: CONTACT US */}
        <div className="flex flex-1 flex-col items-center text-center md:items-end md:text-right">
          <h4 className="mb-3 text-xl font-semibold">Contact Us</h4>

          <address className="flex flex-col items-center gap-1.5 not-italic text-slate-200 md:items-end">
            <a
              href="mailto:eteeap@lccbonline.edu.ph"
              className="inline-flex min-h-9 items-center gap-2 hover:text-white underline-offset-4 hover:underline transition-colors"
            >
              <span aria-hidden="true">📧</span>
              <span>eteeap@lccbonline.edu.ph</span>
            </a>

            <a
              href="tel:+63344349661"
              className="tabular-nums inline-flex min-h-9 items-center gap-2 hover:text-white underline-offset-4 hover:underline transition-colors"
            >
              <span aria-hidden="true">☎</span>
              <span>(034) 434–9661 local 317</span>
            </a>

            <a
              href="https://www.facebook.com/people/LCC-B-Eteeap/100063975547608/"
              target="_blank"
              rel="noopener noreferrer"
              className="mt-1 inline-flex min-h-9 items-center text-blue-200 hover:text-white underline-offset-4 hover:underline transition-colors"
            >
              Visit our Facebook page
            </a>
          </address>
        </div>
      </div>

      {/* DIVIDER + COPYRIGHT */}
      <div className="mt-10 border-t border-white/15 pt-4 text-center text-sm text-slate-300 tabular-nums">
        © 2025 LCCB ETEEAP. All rights reserved.
      </div>
    </footer>
  );
}
