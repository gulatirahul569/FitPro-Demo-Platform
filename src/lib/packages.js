// All package content lives here. Prices are PLACEHOLDERS until the client confirms them.
export const DEMO_PACKAGES = [
  {
    slug: "yoga-demo",
    name: "Yoga Demo",
    description: "Experience our training style with a 1 session demo.",
    level: "All Levels",
    format: "At Home",
    price: 399,
    sessions: "1 Session",
    image: "/images/pexels-29490926.webp",
  },
  {
    slug: "strength-demo",
    name: "Strength Demo",
    description: "Try our strength training with a 1 session demo.",
    level: "All Levels",
    format: "At Home",
    price: 499,
    sessions: "1 Session",
    image: "/images/pexels-38011352.webp",
  },
  {
    slug: "personal-training-demo",
    name: "Personal Training Demo",
    description: "Get a feel of 1-on-1 coaching with our trainer.",
    level: "All Levels",
    format: "At Home",
    price: 599,
    sessions: "1 Session",
    image: "/images/pexels-40211337.webp",
  },
  {
    slug: "weight-loss-demo",
    name: "Weight Loss Demo",
    description: "Try a fat-burning session built around your goals.",
    level: "All Levels",
    format: "At Home",
    price: 499,
    sessions: "1 Session",
    image: "/images/pexels-6455784.webp",
  },
];

export const MAIN_PACKAGES = [
  {
    slug: "yoga",
    name: "Yoga",
    description: "Build flexibility, balance and calm with guided yoga.",
    level: "All Levels",
    format: "At Home",
    benefits: ["Diet guidance", "Improves flexibility", "Reduces stress"],
    price: 10000,
    sessions: "8 Sessions",
    image: "/images/pexels-8939959.webp",
  },
  {
    slug: "personal-training",
    name: "Personal Training",
    description: "One-on-one coaching built around your goals.",
    level: "1-on-1 Training",
    format: "At Home",
    benefits: ["Diet guidance", "Custom workout plan", "Progress focus"],
    price: 12000,
    sessions: "8 Sessions",
    image: "/images/pexels-6922177.webp",
  },
  {
    slug: "strength-conditioning",
    name: "Strength & Conditioning",
    description: "Build strength and performance with structured training.",
    level: "Build Strength",
    format: "At Home",
    benefits: ["Diet guidance", "Performance focus", "Structured progression"],
    price: 12000,
    sessions: "8 Sessions",
    image: "/images/pexels-14623747.webp",
  },
  {
    slug: "weight-loss",
    name: "Weight Loss",
    description: "A structured program to lose weight and keep it off.",
    level: "All Levels",
    format: "At Home",
    benefits: ["Diet guidance", "Fat-burn workouts", "Weekly progress check"],
    price: 12000,
    sessions: "8 Sessions",
    image: "/images/pexels-6551078.webp",
  },
];

export const formatPrice = (amount) =>
  `₹${new Intl.NumberFormat("en-IN").format(amount)}`;

// Banner images for the Packages page
export const PACKAGES_BANNER_IMAGE =
  "/images/pexels-15373906.webp";
export const PACKAGES_BANNER_IMAGE_MOBILE =
  "/images/pexels-4401815.webp";

// Bottom "Stronger. Healthier. Happier." banner. Leave "" for a plain dark one.
export const PACKAGES_CTA_IMAGE = "/images/pexels-32695898.webp";