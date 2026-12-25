import Link from "next/link";
import { HeroAisle } from "@/components/home/aisle/hero-aisle";
import { HeroDemo } from "@/components/home/hero-demo";
import { hero } from "@/lib/home-content";

/** The first screen of the home page: the aisle of a data center, with the simulator in front of it. */
export function HomeHero() {
  return (
    <section id="hero" aria-labelledby="hero-title" data-theme="dark" className="home-hero">
      <HeroAisle />
      <div className="home-hero-stage">
        <div className="home-hero-text">
          <h1 id="hero-title" className="hero-enter hero-d0 font-display uppercase">
            {hero.title[0]} <span>{hero.title[1]}</span>
          </h1>
          <p className="hero-enter hero-d2">{hero.description}</p>
          <div className="home-hero-actions hero-enter hero-d4">
            <Link href="/path/windows-administration" className="btn btn-primary">
              {hero.primary}
            </Link>
            <Link href="/path" className="btn btn-secondary">
              {hero.secondary}
            </Link>
          </div>
        </div>
        <div className="hero-enter hero-d3">
          <HeroDemo />
        </div>
      </div>
    </section>
  );
}
