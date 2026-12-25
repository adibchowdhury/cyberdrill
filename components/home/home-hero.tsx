import Image from "next/image";
import Link from "next/link";
import { HeroSkyline } from "@/components/home/skyline/hero-skyline";
import { hero } from "@/lib/home-content";

/** The first screen of the home page: New York at night, with the simulator in front of it. */
export function HomeHero() {
  return (
    <section id="hero" aria-labelledby="hero-title" data-theme="dark" className="home-hero">
      <HeroSkyline />
      <div className="home-hero-stage">
        <div>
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
        <div className="home-hero-screen hero-enter hero-d3">
          <Image
            src="/images/sim-demo-poster.png"
            alt="The simulated Windows Server: a ticket with its five tasks checked off, next to the PowerShell window where they were done."
            width={1280}
            height={800}
            priority
            unoptimized
          />
        </div>
      </div>
    </section>
  );
}
