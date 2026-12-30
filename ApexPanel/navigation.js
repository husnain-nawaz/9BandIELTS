import {
  BookOpen, Briefcase, Clapperboard, ClipboardList, Cpu, CreditCard, Files, FolderOpen, Gift, Image,
  LayoutDashboard, LifeBuoy, Mail, Megaphone, Newspaper, Palette, RotateCcw, SearchCheck, Settings,
  ShieldCheck, SquarePen, Tags, Ticket, Users,
} from 'lucide-react';

export const MAIN_LINKS = [
  { view: 'overview', label: 'Overview', Icon: LayoutDashboard },
  { view: 'questions', label: 'Question Bank', Icon: BookOpen },
  { view: 'file-manager', label: 'Question Storage', Icon: FolderOpen },
  { view: 'users', label: 'Users', Icon: Users },
  { view: 'roles', label: 'Roles', Icon: ShieldCheck },
  { view: 'pages', label: 'Pages', Icon: Files },
  { view: 'blog', label: 'Blog', Icon: Newspaper },
  { view: 'jobs', label: 'Jobs', Icon: Briefcase },
  { view: 'ai-scoring', label: 'AI Scoring', Icon: Cpu },
  { view: 'promotions', label: 'Promotions', Icon: Megaphone },
  { view: 'sidebar-banners', label: 'Sidebar Banners', Icon: Image },
  { view: 'dashboard-content', label: 'Videos', Icon: Clapperboard },
  { view: 'referrals', label: 'Referrals', Icon: Gift },
  { view: 'payments', label: 'Payments', Icon: CreditCard },
  { view: 'vouchers', label: 'Vouchers', Icon: Ticket },
  { view: 'discounts', label: 'Discounts', Icon: Tags },
  { view: 'support', label: 'Support', Icon: LifeBuoy },
  { view: 'contact-us', label: 'Contact Us', Icon: Mail },
  { view: 'recovery', label: 'Recovery', Icon: RotateCcw },
  { view: 'theme', label: 'Theme', Icon: Palette },
  { view: 'mock-tests', label: 'Mock Tests', Icon: ClipboardList },
];
export const SETTINGS_LINK = { view: 'settings', label: 'Settings', Icon: Settings };
export const PLUGIN_LINKS = [
  { view: 'puck-editor', label: 'Puck Editor', Icon: SquarePen },
  { view: 'power-seo', label: 'Power SEO', Icon: SearchCheck },
];
export const PAGE_LINKS = [...MAIN_LINKS, ...PLUGIN_LINKS, SETTINGS_LINK];

export const DASHBOARD_PERMISSIONS = PAGE_LINKS.map(({ view, label }) => ({
  id: view, label, group: PLUGIN_LINKS.some((link) => link.view === view) ? 'Plugins' : 'ApexPanel',
  description: `Access the ${label} workspace.`,
}));
