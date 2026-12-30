import { ArrowUpRight, CheckCircle2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import HeroSection from '../components/landing/HeroSection';
import FaqAccordionBlock from '../../../ApexPanel/plugins/puck/FaqAccordionBlock';
import { useDemo } from '../data/demo';
import { faq, skills, tracks } from '../data/ielts';

export function TrackSwitcher() {
  const { study, updateStudy } = useDemo();
  return <div role="group" aria-label="IELTS track" className="track-switch">
    {tracks.map((track) => <button key={track} aria-pressed={study.track === track}
      onClick={() => updateStudy({ track })}>{track}</button>)}
  </div>;
}

export function PracticeSection({ showTrack = true }) {
  const { study } = useDemo();
  return <section className="wrap practice-section" id="practice">
    <div className="section-header">
      <h2>Practise by skill</h2>
      {showTrack && <TrackSwitcher />}
    </div>
    <div className="skill-grid">
      {skills.map(({ id, name, Icon, summary }) => (
        <Link key={id} to={`/practice/${id}`} className={`skill-card ${id}`}>
          <div className="flex items-center justify-between">
            <span className="skill-icon"><Icon size={27} /></span>
            {study[study.track]?.[id]?.done ? <CheckCircle2 aria-label="Completed" /> : <ArrowUpRight />}
          </div>
          <h3>{name}</h3>
          <p>{summary}</p>
        </Link>
      ))}
    </div>
  </section>;
}

export default function LandingPage() {
  return <>
    <HeroSection />
    <PracticeSection />
    <section id="faq" className="wrap faq">
      <h2>Frequently asked questions</h2>
      <FaqAccordionBlock items={faq} />
    </section>
  </>;
}
