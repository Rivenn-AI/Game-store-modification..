console.log("Home frontend javascript file");

$(function () {
  // Kutubxona yuklanmasa sahifa buzilmaydi, faqat animatsiya bo'lmaydi
  if (typeof HoloOrb === "undefined") {
    console.error("HoloOrb could not be loaded.");
    return;
  }

  const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  const orb = new HoloOrb({
    container: "#orb",
    preset: "minimal",
    density: 1,
    glow: 1,
    speed: isCalm ? 0 : 1,
    seed: 7,
    autoRotate: !isCalm,
  });

  if (!orb.ok) console.error("WebGL2 is not available in this browser.");
});
