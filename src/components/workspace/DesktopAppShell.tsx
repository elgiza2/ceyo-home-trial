import { useLocation, useNavigate } from 'react-router-dom';
import { Bot, MessageSquare, Library, Grid2x2Plus, Wallet, Settings, Star, PanelLeftClose, PanelLeftOpen } from 'lucide-react';
import { BrandLogo } from '@/components/brand/BrandLogo';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import '@/styles/desktop-app.css';
import '@/styles/desktop-clean.css';
import '@/styles/desktop-reference.css';
import { MetalWord } from '@/components/brand/MetalWord';

const destinations = [
  { label: 'Workspace', path: '/', icon: Bot },
  { label: 'Chat', path: '/chat', icon: MessageSquare },
  { label: 'Library', path: '/library', icon: Library },
  { label: 'Integrations', path: '/settings/apps', icon: Grid2x2Plus },
  { label: 'Wallet', path: '/wallet', icon: Wallet },
  { label: 'Plans', path: '/settings/plans', icon: Star },
  { label: 'Settings', path: '/settings', icon: Settings },
];

/** One account and existing routes; desktop adds navigation, never duplicate screens. */
/** Signed-in app surfaces get the separate desktop design; landing,
 *  marketing, legal, auth and onboarding keep their own pages. */
const DESKTOP_APP_PREFIXES = ['/chat', '/library', '/settings', '/wallet', '/usage', '/profile', '/bots', '/people', '/groups'];
export function isDesktopAppRoute(pathname: string): boolean {
  if (pathname === '/' || pathname === '/index') return true;
  return DESKTOP_APP_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function DesktopAppShell({ signedIn, children }: { signedIn: boolean; children: ReactNode }) {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [compact, setCompact] = useState(() => { try { return localStorage.getItem('ceyo:desktop-rail-compact') === '1'; } catch { return false; } });
  const toggleCompact = () => setCompact((value) => { try { localStorage.setItem('ceyo:desktop-rail-compact', value ? '0' : '1'); } catch {} return !value; });
  const enabled = signedIn && isDesktopAppRoute(pathname);
  return <div className="ceyo-app-frame" data-desktop-enabled={enabled || undefined} data-compact={compact || undefined} data-route={pathname} data-hub-route={(pathname === '/' || pathname === '/index') || undefined}>
    {enabled && <nav className="ceyo-desktop-rail" aria-label="Desktop navigation">
      <Button variant="ghost" className="ceyo-desktop-brand" onClick={() => navigate('/')} title="Ceyo workspace" aria-label="Ceyo"><span className="ceyo-desktop-brand-mark"><BrandLogo alt="" width={30} height={30} className="h-[30px] w-[30px]" /></span><MetalWord size={19}>Ceyo</MetalWord></Button>
      <p className="ceyo-desktop-section" aria-hidden="true">Menu</p>
      <div className="ceyo-desktop-links">{destinations.map(({ label, path, icon: Icon }) => {
        const selected = path === '/' ? pathname === '/' || pathname === '/index' : path === '/settings' ? pathname === '/settings' : pathname.startsWith(path);
        return <Button key={path} variant="ghost" className="ceyo-desktop-link" data-selected={selected || undefined} aria-current={selected ? 'page' : undefined} title={label} onClick={() => navigate(path)}><span className="ceyo-desktop-link-icon"><Icon size={18} strokeWidth={2} /></span><span className="ceyo-desktop-link-label">{label}</span></Button>;
      })}</div>
      <Button variant="ghost" className="ceyo-desktop-collapse" title={compact ? 'Expand sidebar' : 'Collapse sidebar'} aria-label={compact ? 'Expand sidebar' : 'Collapse sidebar'} onClick={toggleCompact}><span className="ceyo-desktop-link-icon">{compact ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}</span><span className="ceyo-desktop-link-label">Collapse</span></Button>
    </nav>}
    <div className="ceyo-app-screen">{children}</div>
  </div>;
}