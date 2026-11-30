export function initSmoothScroll({ Lenis, gsap, ScrollTrigger }) {
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {}

  const lenis = new Lenis({
    lerp: 0.1,
    wheelMultiplier: 1.15,
    touchMultiplier: 1.4,
    smoothWheel: true,
  })

  lenis.on('scroll', ScrollTrigger.update)

  const updateLenis = (time) => {
    lenis.raf(time * 1000)
  }

  gsap.ticker.add(updateLenis)
  // 500ms threshold with 33ms target prevents jerky frame-drops while maintaining silky continuity
  gsap.ticker.lagSmoothing(500, 33)

  return () => {
    gsap.ticker.remove(updateLenis)
    lenis.destroy()
  }
}
