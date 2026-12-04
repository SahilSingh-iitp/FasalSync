import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import cropFieldHero from '../../assets/crop-field-hero.jpg';
import wheatHero from '../../assets/produce/wheat.jpg';
import tomatoHero from '../../assets/produce/tomato.jpg';
import mixedHero from '../../assets/produce/mixed-produce.jpg';
import mangoHero from '../../assets/produce/mango.jpg';
import spinachHero from '../../assets/produce/spinach.jpg';
import okraHero from '../../assets/produce/okra.jpg';
import potatoHero from '../../assets/produce/potato.jpg';
import riceHero from '../../assets/produce/rice.jpg';
import onionHero from '../../assets/produce/onion.jpg';
import fieldHarvestHero from '../../assets/produce/field-harvest.avif';
import farmerPloughingHero from '../../assets/produce/farmer-ploughing.jpg';
import sunriseFarmlandHero from '../../assets/hero-sunrise-farmland.png';
import ruralMarketplaceHero from '../../assets/hero-rural-marketplace.png';
import harvestDisplayHero from '../../assets/hero-harvest-display.png';

const slides = [
  {
    kicker: 'A MARKETPLACE THAT STARTS AT THE SOURCE',
    firstLine: 'Good food begins',
    accentLine: 'with a closer connection.',
    description: 'Explore produce listings from farmers, compare the details, and choose what works for your home or business.',
    primary: 'Explore fresh produce',
    primaryTo: '/products',
    secondary: 'How FasalSync works',
    secondaryTo: '/register',
    proof: ['Farmer listings', 'Clear details', 'Your choice'],
    noteLabel: 'FOR BUYERS',
    note: 'Browse harvests and choose with confidence.',
    icon: '🥬',
  },
  {
    kicker: 'BUILT AROUND THE PEOPLE WHO GROW',
    firstLine: 'Your harvest,',
    accentLine: 'your marketplace.',
    description: 'Create a listing with your crop, available quantity, location, and asking price, then connect with interested buyers.',
    primary: 'Join as a farmer',
    primaryTo: '/register',
    secondary: 'See buyer requests',
    secondaryTo: '/login',
    proof: ['Set your details', 'Manage availability', 'Review offers'],
    noteLabel: 'FOR FARMERS',
    note: 'Share what is ready to sell, on your terms.',
    icon: '🌾',
  },
  {
    kicker: 'LESS SEARCHING, MORE RELEVANT OPTIONS',
    firstLine: 'Find the right',
    accentLine: 'harvest for you.',
    description: 'Smart recommendations help buyers and farmers discover relevant produce and requests, with clear reasons behind each match.',
    primary: 'Explore smart matches',
    primaryTo: '/matches',
    secondary: 'Create an account',
    secondaryTo: '/register',
    proof: ['Relevant suggestions', 'Explainable matches', 'No automatic commitments'],
    noteLabel: 'SMART DISCOVERY',
    note: 'Recommendations guide your search. You decide what happens next.',
    icon: '✳',
  },
];

const heroSets = {
  home: [sunriseFarmlandHero, ruralMarketplaceHero, harvestDisplayHero],
  buyer: [ruralMarketplaceHero, potatoHero, okraHero],
  farmer: [harvestDisplayHero, riceHero, onionHero],
};

export default function StorefrontCarousel({ variant = 'home' }) {
  const [activeIndex, setActiveIndex] = useState(0);
  const [manualPaused, setManualPaused] = useState(false);
  const [interacting, setInteracting] = useState(false);

  useEffect(() => {
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (manualPaused || interacting) return undefined;
    const timer = window.setInterval(() => {
      setActiveIndex((index) => (index + 1) % slides.length);
    }, 4000);
    return () => window.clearInterval(timer);
  }, [manualPaused, interacting]);

  const slide = slides[activeIndex];
  const move = (offset) => setActiveIndex((index) => (index + offset + slides.length) % slides.length);

  return (
    <section
      className={`market-hero market-carousel market-carousel-slide-${activeIndex}`}
      style={{ '--hero-image': `url("${(heroSets[variant] || heroSets.home)[activeIndex]}")` }}
      aria-label="Why choose FasalSync"
      aria-roledescription="carousel"
      onMouseEnter={() => setInteracting(true)}
      onMouseLeave={() => setInteracting(false)}
      onFocus={() => setInteracting(true)}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setInteracting(false);
      }}
    >
      <div className="market-hero-copy market-carousel-copy" key={slide.kicker}>
        <span className="market-kicker">{slide.kicker}</span>
        <h1>{slide.firstLine}<br /><em>{slide.accentLine}</em></h1>
        <p>{slide.description}</p>
        <div className="actions">
          <Link className="btn market-primary" to={slide.primaryTo}>{slide.primary}<span aria-hidden="true">→</span></Link>
          <Link className="market-secondary-link" to={slide.secondaryTo}>{slide.secondary}<span aria-hidden="true">↗</span></Link>
        </div>
        <div className="market-proof">
          {slide.proof.map((item, index) => (
            <span className="market-proof-item" key={item}>
              {index > 0 && <i aria-hidden="true" />}{index === 0 && <b aria-hidden="true">✳</b>}{item}
            </span>
          ))}
        </div>
      </div>

      <div className="market-hero-note market-carousel-note" key={`${slide.noteLabel}-note`}>
        <span className="market-note-mark" aria-hidden="true">{slide.icon}</span>
        <div><small>{slide.noteLabel}</small><strong>{slide.note}</strong></div>
        <span className="market-note-arrow" aria-hidden="true">↗</span>
      </div>

      <div className="carousel-controls" aria-label="Carousel controls">
        <button type="button" onClick={() => move(-1)} aria-label="Previous banner">←</button>
        <div className="carousel-dots" aria-label={`Banner ${activeIndex + 1} of ${slides.length}`}>
          {slides.map((item, index) => (
            <button
              type="button"
              key={item.kicker}
              className={index === activeIndex ? 'active' : ''}
              onClick={() => setActiveIndex(index)}
              aria-label={`Show banner ${index + 1}: ${item.noteLabel}`}
              aria-pressed={index === activeIndex}
            />
          ))}
        </div>
        <button type="button" onClick={() => move(1)} aria-label="Next banner">→</button>
        <button
          type="button"
          className="carousel-pause"
          onClick={() => setManualPaused((value) => !value)}
          aria-label={manualPaused ? 'Resume automatic banners' : 'Pause automatic banners'}
        >{manualPaused ? 'Play' : 'Pause'}</button>
        <span className="sr-only" aria-live="polite">Banner {activeIndex + 1} of {slides.length}: {slide.noteLabel}</span>
      </div>
    </section>
  );
}
