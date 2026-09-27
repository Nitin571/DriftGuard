import { NavLink, Outlet } from 'react-router-dom';
import { ShieldCheck, Upload, FileStack, GraduationCap, Wrench } from 'lucide-react';

const navItems = [
  { to: '/', label: 'Home', icon: ShieldCheck, end: true },
  { to: '/upload', label: 'Upload', icon: Upload },
  { to: '/reports', label: 'Reports', icon: FileStack },
  { to: '/learn', label: 'Learn', icon: GraduationCap },
  { to: '/setup', label: 'Setup', icon: Wrench },
];

export default function Layout() {
  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col">
      <header className="border-b border-slate-800 bg-slate-950/80 backdrop-blur sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex items-center justify-between h-16">
          <NavLink to="/" className="flex items-center gap-2 font-semibold tracking-tight text-lg">
            <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400 ring-1 ring-emerald-500/40">
              <ShieldCheck size={18} />
            </span>
            <span>DriftGuard</span>
            <span className="hidden sm:inline text-xs font-normal text-slate-500 ml-1">API Contract Drift Detector</span>
          </NavLink>
          <nav className="flex items-center gap-1">
            {navItems.map(({ to, label, icon: Icon, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  `flex items-center gap-1.5 px-3 py-2 rounded-md text-sm font-medium transition-colors ${
                    isActive ? 'bg-slate-800 text-emerald-400' : 'text-slate-400 hover:text-slate-100 hover:bg-slate-900'
                  }`
                }
              >
                <Icon size={15} />
                <span className="hidden md:inline">{label}</span>
              </NavLink>
            ))}
          </nav>
        </div>
      </header>
      <main className="flex-1">
        <Outlet />
      </main>
      <footer className="border-t border-slate-800 py-6 text-center text-xs text-slate-600">
        DriftGuard — single-user, local-first MVP. No auth/ownership checks yet — see the Setup page before any public deployment.
      </footer>
    </div>
  );
}
