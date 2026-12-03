import type { CSSProperties } from "react";
import styles from "./photo-race-cars.module.css";

type PhotoCarProps = {
  className?: string;
  style?: CSSProperties;
};

function TexturedPlume({
  className,
  layers = 2,
  aerodynamic = false,
}: {
  className: string;
  layers?: 2 | 3;
  aerodynamic?: boolean;
}) {
  return (
    <span className={[styles.wake, className, aerodynamic && styles.aeroWake].filter(Boolean).join(" ")}>
      {Array.from({ length: layers }, (_, layer) => (
        <span key={layer} className={styles.wisp}>
          <img
            className={styles.smokeTexture}
            src="/site-race/exhaust-v2.webp"
            alt=""
            decoding="async"
            draggable={false}
          />
        </span>
      ))}
    </span>
  );
}

function PhotoCar({
  variant,
  className,
  style,
}: PhotoCarProps & { variant: "original" | "optimized" | "next" }) {
  return (
    <span
      className={[styles.car, styles[variant], className].filter(Boolean).join(" ")}
      style={style}
      aria-hidden="true"
    >
      <TexturedPlume className={styles.rearLeft} aerodynamic={variant === "next"} />
      <TexturedPlume className={styles.rearRight} aerodynamic={variant === "next"} />
      {variant === "next" && (
        <>
          <TexturedPlume className={styles.centralExhaust} layers={3} />
          <span className={styles.backfire} />
          <span className={styles.sparks}>
            {Array.from({ length: 8 }, (_, spark) => (
              <span key={spark} className={styles.spark} />
            ))}
          </span>
        </>
      )}
      <span className={styles.art}>
        <img
          className={styles.image}
          src={`/site-race/${variant}-car-v2.webp`}
          alt=""
          decoding="async"
          draggable={false}
        />
      </span>
    </span>
  );
}

/** Orange sports coupe. */
export function PhotoOriginalCar(props: PhotoCarProps) {
  return <PhotoCar {...props} variant="original" />;
}

/** Coral coupe. */
export function PhotoOptimizedCar(props: PhotoCarProps) {
  return <PhotoCar {...props} variant="optimized" />;
}

/** Purple and lime Formula car. */
export function PhotoNextCar(props: PhotoCarProps) {
  return <PhotoCar {...props} variant="next" />;
}
