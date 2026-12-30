import { useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom';
import { ChevronDown, LayoutDashboard, Menu, X } from 'lucide-react';
import PracticeMenu from './PracticeMenu';
import { published, useSite } from '../data/site';

export function Brand() {
  return <Link to="/" className="brand" aria-label="9BandIELTS home">
    <img src="/favicon.svg" alt="" width="39" height="39" />
    <span>9Band<span>IELTS</span></span>
  </Link>;
}

function Header() {
  const { records, admin } = useSite();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [practiceOpen, setPracticeOpen] = useState(false);
  const header = useRef(null);

  useEffect(() => {
    function close(event) {
      if (event.key === 'Escape' || !header.current?.contains(event.target)) {
        setMobileOpen(false);
        setPracticeOpen(false);
      }
    }
    document.addEventListener('pointerdown', close);
    document.addEventListener('keydown', close);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('keydown', close);
    };
  }, []);

  return <header ref={header} className="site-header">
    {published(records, 'promotions').map((row) => <p key={row.id} className="announcement">{row.name}</p>)}
    <div className="wrap header-inner">
      <Brand />
      <nav aria-label="Main" className={mobileOpen ? 'site-nav open' : 'site-nav'}>
        <NavLink to="/" end>Home</NavLink>
        <div>
          <button aria-expanded={practiceOpen} onClick={() => setPracticeOpen(!practiceOpen)}>
            Practice <ChevronDown size={16} />
          </button>
          {practiceOpen && <PracticeMenu />}
        </div>
        <NavLink to="/study-plan">Study plan</NavLink>
        <NavLink to="/resources">Resources</NavLink>
        <Link to="/#faq">FAQs</Link>
        {admin && <NavLink to="/apexpanel">ApexPanel</NavLink>}
      </nav>
      <div className="flex items-center gap-2">
        <Link to="/dashboard" className="primary header-cta">
          <LayoutDashboard size={17} /> Dashboard
        </Link>
        <button className="mobile-menu" aria-label="Toggle menu" aria-expanded={mobileOpen}
          onClick={() => setMobileOpen(!mobileOpen)}>{mobileOpen ? <X /> : <Menu />}</button>
      </div>
    </div>
  </header>;
}

export default function SiteLayout() {
  const { site, admin } = useSite();
  const location = useLocation();
  useEffect(() => {
    document.title = site.seoTitle;
    document.querySelector('meta[name="description"]').content = site.description;
  }, [site]);
  useEffect(() => {
    if (location.hash) {
      document.getElementById(location.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
    } else {
      window.scrollTo(0, 0);
    }
  }, [location]);

  return <div className="site">
    <Header key={location.key} />
    <main><Outlet /></main>
    <footer>
      <div className="wrap">
        <Brand />
        <Link to="/resources">Resources</Link>
        <Link to="/support">Support</Link>
        {!admin && <Link to="/apexpanel">Admin sign in</Link>}
      </div>
    </footer>
  </div>;
}
