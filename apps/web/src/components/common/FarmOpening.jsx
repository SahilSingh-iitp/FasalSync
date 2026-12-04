import { useEffect, useRef, useState } from 'react';
import fieldImage from '../../assets/crop-field-hero.jpg';

export default function FarmOpening() {
  const [visible, setVisible] = useState(true);
  const skipRef = useRef(null);

  useEffect(() => {
    if (!visible) return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setVisible(false);
      return undefined;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const finish = () => {
      setVisible(false);
    };
    const timer = window.setTimeout(finish, 3900);
    function handleKey(event) {
      if (event.key === 'Escape') finish();
      if (event.key === 'Tab') {
        event.preventDefault();
        skipRef.current?.focus();
      }
    }
    window.addEventListener('keydown', handleKey);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('keydown', handleKey);
      document.body.style.overflow = previousOverflow;
    };
  }, [visible]);

  if (!visible) return null;
  return (
    <div className="farm-opening" role="dialog" aria-modal="true" aria-label="Welcome to FasalSync">
      <div className="farm-opening-scene" style={{ backgroundImage: `url(${fieldImage})` }} aria-hidden="true">
        <div className="opening-sun" />
        <div className="opening-field opening-field-back" />
        <div className="opening-field opening-field-front" />
        <div className="opening-grain" />
      </div>
      <div className="farm-opening-copy">
        <span className="opening-brand-mark">✳</span>
        <p className="opening-kicker">FROM THE FIELD, WITH CARE</p>
        <h1>Good things grow together.</h1>
        <p className="opening-subtitle">Welcome to FasalSync</p>
        <div className="opening-loader" aria-label="Loading FasalSync"><span /></div>
      </div>
      <button ref={skipRef} className="opening-skip" type="button" autoFocus onClick={() => {
        setVisible(false);
      }}>Skip intro</button>
    </div>
  );
}
