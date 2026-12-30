'use client';

import { useEffect, useRef } from 'react';

type Rgb = [number, number, number];
const INDIGO: Rgb = [112, 134, 255];
const AMBRE: Rgb = [236, 164, 74];

/**
 * Relief de strates dessiné derrière l'accueil. `ordre` va de 0 (terrain agité) à 1 (lignes calmes) :
 * il suit les réponses du visiteur. Arrêté hors de l'écran, et figé si la personne préfère moins d'animations.
 */
export function Terrain({ ordre, className }: { ordre: number; className?: string }) {
  const toile = useRef<HTMLCanvasElement>(null);
  const cible = useRef(ordre);
  const redessine = useRef<() => void>(() => {});

  useEffect(() => {
    cible.current = ordre;
    redessine.current();
  }, [ordre]);

  useEffect(() => {
    const c = toile.current;
    const x = c?.getContext('2d');
    if (!c || !x) return;
    const calme = window.matchMedia('(prefers-reduced-motion: reduce)');
    let l = 0, h = 0, o = cible.current, image = 0, visible = true, avant = 0, temps = 0;

    const dessine = () => {
      x.clearRect(0, 0, l, h);
      const n = l < 700 ? 26 : 40;
      const pas = l < 700 ? 9 : 12;
      for (let i = 0; i < n; i++) {
        const p = i / (n - 1);
        const base = h * (0.2 + 0.8 * Math.pow(p, 1.55));
        const ampleur = (14 + 96 * p) * (0.1 + 0.9 * Math.pow(1 - o, 1.25));
        const chaud = Math.max(0, 1 - o * 1.7) * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.7)));
        const [r, v, b] = INDIGO.map((a, k) => Math.round(a + (AMBRE[k] - a) * chaud * 0.75));
        x.strokeStyle = `rgba(${r},${v},${b},${0.12 + 0.58 * p})`;
        x.lineWidth = 0.7 + p * 0.8;
        x.beginPath();
        for (let q = -pas; q <= l + pas; q += pas) {
          const u = (q - l / 2) / (420 + 520 * p);
          const relief =
            Math.sin(u * 3.1 + p * 5.2 + temps * 0.22) * 0.55 +
            Math.sin(u * 7.3 - p * 9.1 + temps * 0.37) * 0.3 +
            Math.sin(u * 15.7 + p * 21 - temps * 0.6) * 0.2 * (1 - o);
          const y = base - (relief > 0 ? relief : relief * 0.45) * ampleur;
          if (q < 0) x.moveTo(q, y);
          else x.lineTo(q, y);
        }
        x.stroke();
      }
    };

    const boucle = (t: number) => {
      const d = Math.min(0.05, (t - avant) / 1000 || 0.016);
      avant = t;
      temps += d;
      o += (cible.current - o) * Math.min(1, d * 2.4);
      dessine();
      image = requestAnimationFrame(boucle);
    };
    const regle = () => {
      cancelAnimationFrame(image);
      image = 0;
      if (calme.matches) {
        o = cible.current;
        dessine();
      } else if (visible && !document.hidden) image = requestAnimationFrame(boucle);
    };
    redessine.current = () => { if (calme.matches) regle(); };

    const taille = new ResizeObserver(() => {
      const d = Math.min(2, window.devicePixelRatio || 1);
      l = c.clientWidth;
      h = c.clientHeight;
      c.width = l * d;
      c.height = h * d;
      x.setTransform(d, 0, 0, d, 0, 0);
      dessine();
    });
    const vue = new IntersectionObserver(([e]) => { visible = e.isIntersecting; regle(); });
    taille.observe(c);
    vue.observe(c);
    document.addEventListener('visibilitychange', regle);
    calme.addEventListener('change', regle);
    return () => {
      cancelAnimationFrame(image);
      taille.disconnect();
      vue.disconnect();
      document.removeEventListener('visibilitychange', regle);
      calme.removeEventListener('change', regle);
      redessine.current = () => {};
    };
  }, []);

  return <canvas ref={toile} className={className} aria-hidden="true" />;
}
