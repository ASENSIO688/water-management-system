import { useState } from 'react';
import { signInWithPopup } from 'firebase/auth';
import { Droplets, ShieldCheck, Activity, Wrench } from 'lucide-react';
import { auth, googleProvider } from '../lib/firebase';

const HERO_IMG = '/src/assets/images/water_treatment_hero_1798353061144.jpg';

export function SignInScreen() {
  const [signingIn, setSigningIn] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [imgFailed, setImgFailed] = useState(false);

  const handleSignIn = async () => {
    setSigningIn(true);
    setError(null);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to sign in with Google.';
      if (!msg.includes('popup-closed-by-user')) {
        setError('Sign-in could not be completed. Please allow popups and try again.');
      }
    } finally {
      setSigningIn(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#F6F8FA] flex flex-col">
      <header className="w-full border-b border-slate-200 bg-white px-6 lg:px-10 h-16 flex items-center justify-between gap-8">
        <a
          href="#top"
          className="text-lg font-bold tracking-tight font-display text-slate-900 whitespace-nowrap shrink-0"
        >
          Clearflow
        </a>
        <div className="hidden md:flex items-center gap-6 text-sm text-slate-600">
          <a href="#capabilities" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Capabilities
          </a>
          <a href="#workflow" className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0">
            Workflow
          </a>
        </div>
        <button
          type="button"
          onClick={handleSignIn}
          disabled={signingIn}
          className="px-4 py-2 text-sm font-medium text-white bg-[#0B5CAD] hover:bg-[#094A8C] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {signingIn ? 'Signing in...' : 'Sign In'}
        </button>
      </header>

      <main id="top" className="flex-1 flex flex-col">
        <section className="max-w-[1280px] w-full mx-auto px-6 lg:px-10 py-12 lg:py-16 grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
          <div className="lg:col-span-5 flex flex-col justify-center">
            <p className="text-xs font-medium text-[#0B5CAD] mb-3">
              Municipal &amp; Facility Water Operations
            </p>
            <h1 className="font-display text-4xl lg:text-[44px] font-bold tracking-tight text-slate-900 leading-[1.12] [text-wrap:balance] mb-5">
              Operate every reservoir, pump, and zone from one desk.
            </h1>
            <p className="text-base text-slate-600 leading-relaxed mb-8 max-w-md">
              Monitor hydraulic flow and pressure, adjust control valves, log water quality readings,
              respond to threshold alerts, and coordinate field maintenance with saved records.
            </p>

            <div className="flex flex-col sm:flex-row sm:items-center gap-4">
              <button
                type="button"
                onClick={handleSignIn}
                disabled={signingIn}
                className="inline-flex items-center justify-center gap-2.5 px-5 py-3 text-sm font-semibold text-white bg-[#0B5CAD] hover:bg-[#094A8C] disabled:opacity-60 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#0B5CAD]"
              >
                <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                  <path
                    fill="currentColor"
                    d="M21.35 11.1h-9.17v2.73h6.51c-.33 3.81-3.5 5.44-6.5 5.44C8.36 19.27 5 16.25 5 12c0-4.1 3.2-7.27 7.2-7.27c3.09 0 4.9 1.97 4.9 1.97L19 4.72S16.56 2 12.1 2C6.42 2 2.03 6.8 2.03 12c0 5.05 4.13 10 10.22 10c5.35 0 9.25-3.67 9.25-9.09c0-1.15-.15-1.81-.15-1.81Z"
                  />
                </svg>
                {signingIn ? 'Opening Google Sign-In...' : 'Continue with Google'}
              </button>
              <span className="text-xs text-slate-500">
                Private per-operator workspace
              </span>
            </div>

            {error && (
              <p className="mt-4 text-sm text-[#B91C1C]" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="lg:col-span-7 flex">
            <div className="w-full min-h-[300px] lg:min-h-[440px] rounded-lg overflow-hidden border border-slate-200 bg-slate-100 relative">
              {!imgFailed ? (
                <img
                  src={HERO_IMG}
                  alt="Modern municipal water treatment sedimentation basins and operator walkway"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-[#EBF2F7] via-[#D6E4F0] to-[#C2D8EB] flex items-center justify-center p-8">
                  <div className="text-center">
                    <Droplets className="w-10 h-10 text-[#0B5CAD] mx-auto mb-3" />
                    <p className="text-sm font-medium text-slate-700">
                      Clearflow Water Treatment &amp; Distribution
                    </p>
                  </div>
                </div>
              )}
              <div className="absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-slate-950/75 via-slate-950/30 to-transparent flex items-end p-6">
                <p className="text-xs text-slate-100">
                  Distribution schematics · Valve regulation · Quality logbook · Preventive maintenance
                </p>
              </div>
            </div>
          </div>
        </section>

        <section
          id="capabilities"
          className="border-t border-slate-200 bg-white"
        >
          <div className="max-w-[1280px] mx-auto px-6 lg:px-10 py-12 grid grid-cols-1 md:grid-cols-3 gap-8 lg:gap-12">
            <div>
              <Activity className="w-5 h-5 text-[#0B5CAD] mb-3" />
              <h2 className="font-display text-base font-semibold text-slate-900 mb-2">
                Hydraulic Network Control
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Map treatment plants, reservoirs, booster stations, and sectors. Throttle or isolate
                valves directly from the schematic inspector.
              </p>
            </div>
            <div>
              <ShieldCheck className="w-5 h-5 text-[#0B5CAD] mb-3" />
              <h2 className="font-display text-base font-semibold text-slate-900 mb-2">
                Quality Readings &amp; Alerts
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Record flow, pressure, tank level, pH, turbidity, and chlorine residual. Automatically
                raise alerts when values drift outside safe operating limits.
              </p>
            </div>
            <div id="workflow">
              <Wrench className="w-5 h-5 text-[#0B5CAD] mb-3" />
              <h2 className="font-display text-base font-semibold text-slate-900 mb-2">
                Maintenance Work Orders
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Schedule inspections, calibrations, cleanings, and pipe repairs linked to each zone,
                tracking progress from dispatch through completion.
              </p>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-slate-200 bg-[#F6F8FA] px-6 lg:px-10 py-5">
        <div className="max-w-[1280px] mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
          <span>Clearflow Water Management</span>
          <span>Secure operational workspace</span>
        </div>
      </footer>
    </div>
  );
}
