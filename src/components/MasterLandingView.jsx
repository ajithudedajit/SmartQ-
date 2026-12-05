/**
 * MasterLandingView.jsx
 * SmartQ — Academic Examination Platform
 *
 * Cinematic Editorial Landing Experience:
 * - Palette: Charcoal Black (#171717), Forest Green (#06110C), Crimson Red (#A31C1B),
 *            White (#FFFFFF), Muted Grey (#A1A1AA), Border Grey (#292929)
 * - Headline: "ASSESSMENT,\nREIMAGINED." in Cormorant Garamond Serif Display
 * - Supporting Text: "Transform academic notes into structured university examinations with intelligent, syllabus-grounded assessment generation."
 * - CTAs: "Start Creating" & "Explore Features"
 * - 3D Academic Object: Layered university examination sheets with subtle crimson & forest green lighting + Spline integration
 */
import { useState } from 'react';
import {
  ArrowRight,
  Sparkles,
  BookOpen,
  X,
  Layers,
  Award,
  Lock,
} from 'lucide-react';

export default function MasterLandingView({ onGetStarted }) {
  const [activeTab, setActiveTab] = useState('Home');
  const [activeModal, setActiveModal] = useState(null); // 'features' | 'workflow' | 'about' | 'login' | null

  function handleNav(tab) {
    setActiveTab(tab);
    if (tab === 'Home') {
      setActiveModal(null);
    } else {
      setActiveModal(tab.toLowerCase());
    }
  }

  return (
    <div className="relative min-h-screen w-full bg-[#111111] text-[#FFFFFF] overflow-x-hidden select-none flex flex-col justify-between">
      {/* ========================================================= */}
      {/* BACKGROUND: Forest Green & Crimson Atmospheric Depth       */}
      {/* ========================================================= */}
      <div className="fixed inset-0 pointer-events-none z-0">
        {/* Deep Forest Green Atmospheric Gradient */}
        <div
          className="absolute inset-0 opacity-80"
          style={{
            background:
              'radial-gradient(ellipse 90% 60% at 50% -10%, #06110C 0%, #111111 75%)',
          }}
        />

        {/* Subtle Crimson Accent Lighting */}
        <div
          className="absolute -top-32 right-1/4 w-[600px] h-[600px] rounded-full opacity-20 blur-[130px] pointer-events-none"
          style={{ background: '#A31C1B' }}
        />
        <div
          className="absolute bottom-10 left-10 w-[450px] h-[450px] rounded-full opacity-15 blur-[120px] pointer-events-none"
          style={{ background: '#0a2318' }}
        />

        {/* Subtle Engineering Grid Line Overlay */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage:
              'linear-gradient(to right, #ffffff 1px, transparent 1px), linear-gradient(to bottom, #ffffff 1px, transparent 1px)',
            backgroundSize: '48px 48px',
          }}
        />
      </div>

      {/* ========================================================= */}
      {/* NAVIGATION BAR                                            */}
      {/* ========================================================= */}
      <header className="relative z-30 w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-12 pt-4 sm:pt-8 flex items-center justify-between">
        {/* Brand */}
        <div
          onClick={() => handleNav('Home')}
          className="flex items-center gap-3 cursor-pointer group"
        >
          <div className="w-8 h-8 rounded border border-[#292929] bg-[#171717] flex items-center justify-center text-[#A31C1B] font-serif font-bold text-lg shadow-sm">
            Q
          </div>
          <div className="flex flex-col">
            <span className="text-xl sm:text-2xl font-bold tracking-tight text-[#FFFFFF] font-sans">
              Smart<span className="text-[#A31C1B]">Q</span>
            </span>
            <span className="text-[9px] uppercase tracking-widest text-[#A1A1AA] font-mono -mt-1 hidden sm:block">
              Academic Assessment Studio
            </span>
          </div>
        </div>

        {/* Center Nav Links */}
        <nav className="hidden md:flex items-center gap-1 bg-[#171717] border border-[#292929] rounded-md px-2 py-1 shadow-lg">
          {['Home', 'Features', 'Workflow', 'About'].map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                type="button"
                onClick={() => handleNav(tab)}
                className={`px-4 py-1.5 text-xs font-medium rounded transition-all cursor-pointer ${
                  isActive
                    ? 'text-white bg-[#242424] shadow-sm'
                    : 'text-[#A1A1AA] hover:text-white hover:bg-[#1f1f1f]'
                }`}
              >
                {tab}
              </button>
            );
          })}
        </nav>

        {/* Right Actions: Login & Get Started */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => setActiveModal('login')}
            className="px-4 py-2 text-xs font-semibold text-[#A1A1AA] hover:text-white transition-colors cursor-pointer border border-transparent hover:border-[#292929] rounded-md"
          >
            Login
          </button>
          <button
            type="button"
            onClick={onGetStarted}
            className="sq-btn-red text-xs px-5 py-2.5 font-semibold shadow-md cursor-pointer"
          >
            <span>Get Started</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* ========================================================= */}
      {/* HERO SECTION                                              */}
      {/* ========================================================= */}
      <main className="relative z-20 w-full max-w-7xl mx-auto px-3.5 sm:px-6 lg:px-12 py-8 sm:py-12 lg:py-16 flex-1 flex flex-col justify-center">
        <div className="flex flex-col lg:grid lg:grid-cols-12 gap-8 lg:gap-8 items-center">
          {/* Headline & Copy: order-2 on mobile (below 3D visual), order-1 on desktop (left) */}
          <div className="order-2 lg:order-1 lg:col-span-7 space-y-6 sm:space-y-7 w-full">
            {/* Academic Specification Tag */}
            <div className="inline-flex items-center gap-2.5 px-3 py-1 rounded bg-[#171717] border border-[#292929] text-[11px] font-mono text-[#A1A1AA] tracking-wider uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-[#A31C1B]" />
              <span>VTU 2022 Scheme · Bloom&apos;s OBE Grounded</span>
            </div>

            {/* Oversized Editorial Headline */}
            <div className="space-y-1">
              <h1 className="font-serif text-4xl xs:text-5xl sm:text-6xl lg:text-7xl font-bold tracking-tight text-white leading-[0.95]">
                ASSESSMENT,
              </h1>
              <h1 className="font-serif text-4xl xs:text-5xl sm:text-6xl lg:text-7xl font-light italic tracking-tight text-zinc-400 leading-[0.95]">
                REIMAGINED.
              </h1>
            </div>

            {/* Supporting Text */}
            <p className="text-sm sm:text-base md:text-lg text-[#A1A1AA] font-normal leading-relaxed max-w-xl">
              Transform academic notes into structured university examinations with intelligent,
              syllabus-grounded assessment generation.
            </p>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-4 pt-2">
              <button
                type="button"
                onClick={onGetStarted}
                className="sq-btn-red text-sm px-7 py-3.5 font-semibold shadow-lg hover:shadow-[#A31C1B]/30 cursor-pointer group"
              >
                <span>Start Creating</span>
                <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-1" />
              </button>

              <button
                type="button"
                onClick={() => setActiveModal('features')}
                className="sq-btn-ghost text-sm px-6 py-3.5 font-medium cursor-pointer"
              >
                <span>Explore Features</span>
              </button>
            </div>

            {/* Academic Foundation Specs */}
            <div className="pt-8 border-t border-[#292929] grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6 max-w-lg">
              <div>
                <div className="text-sm font-semibold text-white">Lossless Parsing</div>
                <div className="text-xs text-[#A1A1AA] mt-0.5">PyMuPDF &amp; OCR Engine</div>
              </div>
              <div>
                <div className="text-sm font-semibold text-white">CBCS Structure</div>
                <div className="text-xs text-[#A1A1AA] mt-0.5">5-Module Pair Logic</div>
              </div>
              <div>
                <div className="text-sm font-semibold text-white">OBE Matrix</div>
                <div className="text-xs text-[#A1A1AA] mt-0.5">CO1–CO5 &amp; PO1–PO12</div>
              </div>
            </div>
          </div>

          {/* 3D Academic Object & Layered Sheets: order-1 on mobile (at top), order-2 on desktop (right) */}
          <div className="order-1 lg:order-2 lg:col-span-5 relative flex items-center justify-center w-full">
            {/* Atmospheric glow behind documents */}
            <div className="absolute w-72 h-72 rounded-full bg-[#A31C1B]/15 blur-[90px] pointer-events-none" />
            <div className="absolute w-80 h-80 rounded-full bg-[#06110C] blur-[60px] pointer-events-none" />

            {/* Embedded Spline WebGL Scene (Behind or Layered) */}
            <div className="absolute inset-0 w-full h-full opacity-40 mix-blend-screen pointer-events-none overflow-hidden rounded-2xl">
              <iframe
                src="https://my.spline.design/claritystream-YOF8AmCXf5wHhKeQ001MtP3M/"
                title="Academic 3D Dimension"
                className="w-full h-full border-0 pointer-events-none"
                style={{ filter: 'grayscale(20%) contrast(110%)' }}
              />
            </div>

            {/* 3D Layered Academic Examination Paper Stack */}
            <div className="relative z-10 w-full max-w-[340px] sm:max-w-[380px] select-none py-6">
              {/* Back Sheet: Module Matrix & Outcome Rubric */}
              <div className="absolute inset-0 bg-[#171717] border border-[#292929] rounded-lg shadow-2xl transform translate-x-4 translate-y-5 rotate-3 p-5 flex flex-col justify-between opacity-70">
                <div className="flex justify-between items-center text-[10px] text-[#A1A1AA] font-mono">
                  <span>OUTCOME MATRIX</span>
                  <span>PO1–PO12</span>
                </div>
                <div className="space-y-2">
                  <div className="h-1.5 bg-[#292929] rounded w-full" />
                  <div className="h-1.5 bg-[#292929] rounded w-5/6" />
                  <div className="h-1.5 bg-[#292929] rounded w-4/6" />
                </div>
              </div>

              {/* Middle Sheet: Internal Assessment Draft */}
              <div className="absolute inset-0 bg-[#1c1c1c] border border-[#383838] rounded-lg shadow-2xl transform translate-x-2 translate-y-2.5 rotate-1 p-5 flex flex-col justify-between opacity-90">
                <div className="flex justify-between items-center text-[10px] text-[#A1A1AA] font-mono">
                  <span>SCHEME SPEC</span>
                  <span>50 MARKS</span>
                </div>
                <div className="space-y-2">
                  <div className="h-1.5 bg-[#292929] rounded w-3/4" />
                  <div className="h-1.5 bg-[#292929] rounded w-full" />
                </div>
              </div>

              {/* Front Sheet: Official Examination Document Simulation */}
              <div className="relative bg-[#FFFFFF] text-[#111111] rounded-lg p-6 sm:p-7 shadow-2xl border border-zinc-200 transform -rotate-1 transition-transform hover:rotate-0 duration-300 font-serif">
                {/* Official University Header */}
                <div className="text-center pb-3 border-b border-zinc-900 mb-4">
                  <div className="text-[10px] uppercase font-bold tracking-widest text-zinc-600 font-sans">
                    VISVESVARAYA TECHNOLOGICAL UNIVERSITY
                  </div>
                  <div className="text-xs font-bold tracking-wider uppercase text-zinc-950 mt-0.5">
                    Fifth Semester B.E. Examination
                  </div>
                  <div className="text-[10px] font-sans text-zinc-600 mt-1 flex justify-between px-2">
                    <span>Course Code: BCS502</span>
                    <span>Max Marks: 100</span>
                  </div>
                </div>

                {/* Simulated USN Fill Boxes */}
                <div className="flex items-center justify-between mb-4 pb-2 border-b border-zinc-200 font-sans text-[9px] text-zinc-500">
                  <span>USN:</span>
                  <div className="flex gap-1 font-mono">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <div
                        key={i}
                        className="w-4 h-4 border border-zinc-400 rounded-xs flex items-center justify-center text-[8px]"
                      >
                        {i === 0 ? '1' : i === 1 ? 'J' : ''}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Module 1 Questions Sample */}
                <div className="space-y-3 text-[11px] leading-snug">
                  <div className="flex items-center justify-between font-sans text-[10px] font-bold text-zinc-700 bg-zinc-100 px-2 py-0.5 rounded">
                    <span>MODULE 1</span>
                    <span className="text-[#A31C1B]">CO1 · L2</span>
                  </div>

                  <div className="flex justify-between items-baseline gap-2">
                    <span>
                      <strong className="font-sans text-[10px]">Q.1 (a)</strong> Explain DBMS
                      architecture with a neat block diagram.
                    </span>
                    <span className="font-sans font-bold text-[10px] text-zinc-700 shrink-0">
                      [08]
                    </span>
                  </div>

                  <div className="flex justify-between items-baseline gap-2">
                    <span>
                      <strong className="font-sans text-[10px]">(b)</strong> Compare File
                      Processing Systems with DBMS.
                    </span>
                    <span className="font-sans font-bold text-[10px] text-zinc-700 shrink-0">
                      [08]
                    </span>
                  </div>

                  <div className="text-center text-[9px] font-bold tracking-widest text-zinc-500 my-1 font-sans">
                    — OR —
                  </div>

                  <div className="flex justify-between items-baseline gap-2 text-zinc-700">
                    <span>
                      <strong className="font-sans text-[10px]">Q.2 (a)</strong> Describe three-schema
                      architecture and data independence.
                    </span>
                    <span className="font-sans font-bold text-[10px] text-zinc-700 shrink-0">
                      [10]
                    </span>
                  </div>
                </div>

                {/* Bottom Verified Seal */}
                <div className="mt-5 pt-3 border-t border-zinc-200 flex items-center justify-between font-sans text-[9px] text-zinc-500">
                  <span className="inline-flex items-center gap-1 text-[#06110C] font-semibold">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#A31C1B]" />
                    Syllabus Grounded
                  </span>
                  <span className="font-mono text-zinc-400">SMARTQ-SPEC-2026</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      {/* ========================================================= */}
      {/* FOOTER BAR                                                */}
      {/* ========================================================= */}
      <footer className="relative z-20 w-full border-t border-[#292929] bg-[#171717] py-4 px-6 lg:px-12">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-[#A1A1AA]">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-[#A31C1B]" />
            <span className="text-white font-medium">SmartQ Examination Studio</span>
            <span className="text-[#292929]">|</span>
            <span>VTU Scheme CBCS Compliant</span>
          </div>
          <div className="flex items-center gap-6">
            <button
              type="button"
              onClick={() => setActiveModal('workflow')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Pipeline Overview
            </button>
            <button
              type="button"
              onClick={() => setActiveModal('about')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Academic OBE Standard
            </button>
            <span className="text-zinc-600 font-mono text-[11px]">v2.6</span>
          </div>
        </div>
      </footer>

      {/* ========================================================= */}
      {/* MODAL DIALOGS: Features, Workflow, About, Login           */}
      {/* ========================================================= */}
      {activeModal && (
        <div className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-4 sm:p-6 animate-in fade-in duration-150">
          <div className="max-w-lg w-full bg-[#171717] border border-[#292929] rounded-lg p-6 sm:p-8 shadow-2xl relative text-left">
            {/* Close Button */}
            <button
              type="button"
              onClick={() => setActiveModal(null)}
              className="absolute top-5 right-5 text-[#A1A1AA] hover:text-white p-1 rounded hover:bg-[#242424] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>

            {/* Features Modal */}
            {activeModal === 'features' && (
              <div className="space-y-5">
                <div className="w-10 h-10 rounded bg-[#06110C] border border-[#292929] flex items-center justify-center text-[#A31C1B]">
                  <Sparkles className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight">Platform Capabilities</h3>
                  <p className="text-xs text-[#A1A1AA] mt-1">
                    Architected specifically for university semester exams and internal assessments.
                  </p>
                </div>
                <div className="space-y-3 text-xs text-zinc-300">
                  <div className="p-3 rounded bg-[#1f1f1f] border border-[#292929]">
                    <strong className="text-white block font-semibold mb-0.5">
                      1. Lossless Dual-Engine Text Extraction
                    </strong>
                    PyMuPDF native digital extraction coupled with PaddleOCR ensures zero loss of
                    diagrams, formulas, and multi-column notes.
                  </div>
                  <div className="p-3 rounded bg-[#1f1f1f] border border-[#292929]">
                    <strong className="text-white block font-semibold mb-0.5">
                      2. Strict VTU 2022 CBCS Examination Scheme
                    </strong>
                    Enforces authentic Module 1 through 5 pairing with genuine Q1 OR Q2 options and
                    precise marks distributions (100 / 50 marks).
                  </div>
                  <div className="p-3 rounded bg-[#1f1f1f] border border-[#292929]">
                    <strong className="text-white block font-semibold mb-0.5">
                      3. Course Outcome &amp; Bloom&apos;s Taxonomy Alignment
                    </strong>
                    Maps each subquestion directly to CO1–CO5 and Bloom levels L1 through L4 with
                    audit trails and evidence snippets.
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    onGetStarted();
                  }}
                  className="sq-btn-red text-xs py-2.5 px-5 w-full font-semibold cursor-pointer"
                >
                  <span>Launch Studio Workspace</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Workflow Modal */}
            {activeModal === 'workflow' && (
              <div className="space-y-5">
                <div className="w-10 h-10 rounded bg-[#06110C] border border-[#292929] flex items-center justify-center text-[#A31C1B]">
                  <Layers className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight">Autonomous Assessment Pipeline</h3>
                  <p className="text-xs text-[#A1A1AA] mt-1">
                    From raw professor lecture notes to verified university examination papers.
                  </p>
                </div>
                <div className="space-y-2.5 text-xs text-zinc-300">
                  <div className="p-3 rounded bg-[#1f1f1f] border border-[#292929] flex items-start gap-3">
                    <span className="w-5 h-5 rounded bg-[#A31C1B] text-white flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                      1
                    </span>
                    <div>
                      <strong className="text-white">Upload Syllabus Document</strong>
                      <p className="text-zinc-400 mt-0.5">
                        Drop PDF lecture notes or textbook chapters. Digital and scanned pages supported.
                      </p>
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#1f1f1f] border border-[#292929] flex items-start gap-3">
                    <span className="w-5 h-5 rounded bg-[#A31C1B] text-white flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                      2
                    </span>
                    <div>
                      <strong className="text-white">Module Normalization &amp; Indexing</strong>
                      <p className="text-zinc-400 mt-0.5">
                        Automated boundary detection groups text into Modules 1 through 5 with key topics.
                      </p>
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#1f1f1f] border border-[#292929] flex items-start gap-3">
                    <span className="w-5 h-5 rounded bg-[#A31C1B] text-white flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                      3
                    </span>
                    <div>
                      <strong className="text-white">Grounded AI Question Generation</strong>
                      <p className="text-zinc-400 mt-0.5">
                        Groq AI synthesizes questions strictly adhering to university marks and Bloom taxonomy.
                      </p>
                    </div>
                  </div>
                  <div className="p-3 rounded bg-[#1f1f1f] border border-[#292929] flex items-start gap-3">
                    <span className="w-5 h-5 rounded bg-[#A31C1B] text-white flex items-center justify-center font-bold text-[10px] shrink-0 mt-0.5">
                      4
                    </span>
                    <div>
                      <strong className="text-white">Review, CO/PO Matrix, &amp; Export</strong>
                      <p className="text-zinc-400 mt-0.5">
                        Inspect the authentic white examination sheet, regenerate subparts, and export PDF/TXT.
                      </p>
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    onGetStarted();
                  }}
                  className="sq-btn-red text-xs py-2.5 px-5 w-full font-semibold cursor-pointer"
                >
                  <span>Begin Assessment Workflow</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* About Modal */}
            {activeModal === 'about' && (
              <div className="space-y-5">
                <div className="w-10 h-10 rounded bg-[#06110C] border border-[#292929] flex items-center justify-center text-[#A31C1B]">
                  <BookOpen className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight">About SmartQ</h3>
                  <p className="text-xs text-[#A1A1AA] mt-1">
                    Bridging raw course notes and accredited university examination standards.
                  </p>
                </div>
                <div className="space-y-3 text-xs text-zinc-300 leading-relaxed">
                  <p>
                    SmartQ is an autonomous academic examination studio engineered to address the
                    rigorous standards of engineering accreditation boards (NBA, NAAC, VTU).
                  </p>
                  <p>
                    Unlike generic AI tools, SmartQ implements strict grounding against uploaded course
                    materials to eliminate hallucination, and enforces institutional pairing logic so
                    examination papers are ready for immediate semester distribution.
                  </p>
                </div>
                <div className="p-3 rounded bg-[#06110C] border border-[#162c20] text-xs text-zinc-300 flex items-center gap-2">
                  <Award className="w-4 h-4 text-[#A31C1B] shrink-0" />
                  <span>Compliant with Outcome-Based Education (OBE) guidelines.</span>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    onGetStarted();
                  }}
                  className="sq-btn-red text-xs py-2.5 px-5 w-full font-semibold cursor-pointer"
                >
                  <span>Enter Application</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Login Modal */}
            {activeModal === 'login' && (
              <div className="space-y-5">
                <div className="w-10 h-10 rounded bg-[#06110C] border border-[#292929] flex items-center justify-center text-[#A31C1B]">
                  <Lock className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-xl font-bold text-white tracking-tight">Faculty &amp; Educator Portal</h3>
                  <p className="text-xs text-[#A1A1AA] mt-1">
                    Sign in to access saved question papers and departmental outcome rubrics.
                  </p>
                </div>
                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-medium text-[#A1A1AA] mb-1">
                      Institutional Email / Faculty ID
                    </label>
                    <input
                      type="text"
                      defaultValue="faculty@vtu.ac.in"
                      className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-2 text-xs text-white outline-none focus:border-[#A31C1B]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#A1A1AA] mb-1">
                      Password
                    </label>
                    <input
                      type="password"
                      defaultValue="••••••••••••"
                      className="w-full bg-[#111111] border border-[#292929] rounded px-3 py-2 text-xs text-white outline-none focus:border-[#A31C1B]"
                    />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setActiveModal(null);
                    onGetStarted();
                  }}
                  className="sq-btn-red text-xs py-2.5 px-5 w-full font-semibold cursor-pointer"
                >
                  <span>Access Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}