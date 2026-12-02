import Image from "next/image";
import { AstroLogo, NextLogo } from "./hero-explore-art";
import styles from "./hero-race-scene.module.css";

function SpeedLines() {
  return <span className={styles.speedLines}><i /><i /><i /></span>;
}

// Transparent exports of PrototypeCar and F1Car from site-race/race-cars.tsx.
export function RaceScene() {
  return (
    <span className={styles.track} aria-hidden="true">
      <span className={styles.lane}>
        <span className={`${styles.laneMark} ${styles.astroMark}`}><AstroLogo /></span>
        <span className={styles.raceway}>
          <span className={`${styles.racer} ${styles.astro}`}>
            <SpeedLines />
            <Image className={styles.car} src="/images/site-race/optimized-astro-car.webp" width={314} height={76} alt="" />
          </span>
        </span>
      </span>
      <span className={styles.lane}>
        <span className={styles.laneMark}><NextLogo /></span>
        <span className={styles.raceway}>
          <span className={`${styles.racer} ${styles.next}`}>
            <SpeedLines />
            <Image className={styles.car} src="/images/site-race/next-js-car.webp" width={360} height={76} alt="" />
          </span>
        </span>
      </span>
      <span className={styles.flag} />
    </span>
  );
}
