import { ArrowRight, CalendarDays, GraduationCap, Mic, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useSite } from '../../data/site';

function StudentPortrait({ band }) {
  return <div className="portrait" aria-hidden="true">
    <div className="backdrop-circle" />
    <div className="dot-pattern" />
    <div className="portrait-frame">
      <img src="/student.png" alt="" width="1120" height="1402" fetchPriority="high" />
    </div>
    <div className="accent-rays"><i /><i /><i /></div>
    <div className="score-bubble">
      <span><Trophy size={24} /></span>
      <div><small>Target band</small><strong>{band}</strong></div>
    </div>
    <div className="voice-bubble">
      <span><Mic size={21} /></span>
      <div className="flex items-center gap-[3px]">
        {[8, 15, 23, 14, 31, 42, 21, 29, 16, 10, 25, 35, 19, 14, 7].map((height, index) =>
          <i key={index} style={{ height }} />)}
      </div>
    </div>
    <div className="spark spark-one" /><div className="spark spark-two" />
  </div>;
}

export default function HeroSection() {
  const { site, study } = useSite();
  return <section className="hero">
    <div className="wrap hero-inner">
      <div className="hero-copy">
        <p className="eyebrow"><GraduationCap size={22} /> IELTS preparation</p>
        <h1>Your path to<br /><span>IELTS success</span></h1>
        <p className="intro">{site.intro}</p>
        <div className="hero-actions">
          <Link to="/#practice" className="primary">Start practising <ArrowRight size={19} /></Link>
          <Link to="/study-plan" className="secondary"><CalendarDays size={18} /> View study plan</Link>
        </div>
      </div>
      <StudentPortrait band={study.band} />
    </div>
  </section>;
}
