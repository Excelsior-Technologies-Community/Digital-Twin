import { useRef } from 'react';
import { motion, useInView, useReducedMotion } from 'framer-motion';

export const MOTION_EASE = [0.22, 1, 0.36, 1];

export function getStaggerDelay(index = 0, step = 0.06, maxDelay = 0.24) {
  return Math.min(Math.max(index, 0) * step, maxDelay);
}

export function ScrollReveal({
  children,
  as: OuterTag = 'div',
  className = '',
  innerClassName = '',
  delay = 0,
  distance = 22,
  duration = 0.58,
  exitDuration = 0.24,
  once = false,
  amount = 'some',
  margin = '-20px 0px -20px 0px',
  ...rest
}) {
  const ref = useRef(null);
  const isInView = useInView(ref, { once, amount, margin });
  const prefersReducedMotion = useReducedMotion();

  return (
    <OuterTag ref={ref} data-scroll-reveal="" className={className} {...rest}>
      {prefersReducedMotion ? (
        <div className={innerClassName}>{children}</div>
      ) : (
        <motion.div
          className={innerClassName}
          initial={{ opacity: 0, y: distance }}
          animate={
            isInView
              ? {
                  opacity: 1,
                  y: 0,
                  transition: { duration, delay, ease: MOTION_EASE },
                  transitionEnd: { transform: 'none' }
                }
              : {
                  opacity: 0,
                  y: distance,
                  transition: { duration: exitDuration, delay: 0, ease: [0.4, 0, 1, 1] }
                }
          }
        >
          {children}
        </motion.div>
      )}
    </OuterTag>
  );
}

export function StaggerItem({
  index = 0,
  step = 0.06,
  maxDelay = 0.24,
  ...props
}) {
  return <ScrollReveal delay={getStaggerDelay(index, step, maxDelay)} {...props} />;
}
