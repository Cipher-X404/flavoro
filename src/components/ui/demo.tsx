"use client";

import { RoadMapGallery } from "./metro-map-gallery";
import type { RoadCorridor, RoadJunction } from "./metro-map-gallery";

export const ROAD_DEMO_LINES: RoadCorridor[] = [
  { name: "Freeway & South Corridor (US-101 / Octavia / Oak)", tone: 1 },
  { name: "Civic & Cultural Parkway (Van Ness / Fell)", tone: 2 },
  { name: "Hayes Village & Parkside Walk (Hayes / Laguna)", tone: 4 },
];

export const ROAD_DEMO_JUNCTIONS: RoadJunction[] = [
  // Line 0: Freeway Corridor
  {
    id: "octavia-market",
    line: 0,
    title: "Octavia & Market",
    label: "Freeway Gateway",
    date: "6 min drive · US-101 offramp",
    description: "Exit US-101 North onto Octavia Boulevard. Two leafy boulevard blocks, then turn left onto Oak Street.",
    image: "/images/market-fish.jpg",
  },
  {
    id: "oak-divisadero",
    line: 0,
    title: "Oak & Divisadero",
    label: "Panhandle Approach",
    date: "4 min drive · Past the Victorians",
    description: "Direct artery through Alamo Square neighborhood. Follow Oak east toward the illuminated lantern of Emberwood Lane.",
    image: "/images/breakfast.jpg",
  },
  {
    id: "franklin-oak",
    line: 0,
    title: "Franklin & Oak",
    label: "The Historic Turn",
    date: "2 min walk · Red Brick Turn",
    description: "The street turns to cobblestone and red brick. Look for Flavoro's warm gas lantern at the corner.",
    image: "/images/chef-team.jpg",
  },
  {
    id: "flavoro-hearth-1",
    line: 0,
    title: "Flavoro Hearth (742 Emberwood Lane)",
    label: "★ DESTINATION & HEARTH",
    date: "Arrival · Hayes Valley, SF",
    description: "Welcome to Flavoro. Live-oak wood fire burning at 700 degrees, warm hospitality, and seasonal California gastronomy.",
    image: "/images/restaurant-interior.jpg",
    isDestination: true,
  },

  // Line 1: Civic & Cultural Parkway
  {
    id: "van-ness-market",
    line: 1,
    title: "Van Ness & Market",
    label: "MUNI Metro & BART Hub",
    date: "8 min walk · Civic Center",
    description: "Arriving via public transit? Exit Van Ness Station, walk two blocks west past Symphony Hall into Hayes Valley.",
    image: "/images/cocktails.jpg",
  },
  {
    id: "van-ness-fell",
    line: 1,
    title: "Van Ness & Fell",
    label: "Arts District Gate",
    date: "6 min walk · Opera & Symphony",
    description: "Right beside Davies Symphony Hall and the War Memorial Opera House. Follow Fell Street straight toward the glowing hearth.",
    image: "/images/private-dining.jpg",
  },
  {
    id: "fell-gough",
    line: 1,
    title: "Fell & Gough",
    label: "Curbside Valet Station",
    date: "3 min walk · Valet from 5 PM",
    description: "Complimentary curbside valet service begins at 5:00 PM Wednesday to Sunday. Hand the keys over and walk one minute.",
    image: "/images/chef-portrait.jpg",
  },
  {
    id: "flavoro-hearth-2",
    line: 1,
    title: "Flavoro Hearth (742 Emberwood Lane)",
    label: "★ DESTINATION & HEARTH",
    date: "Arrival · Hayes Valley, SF",
    description: "Welcome to Flavoro. Step through our brass-framed live-oak door into our candle-lit dining room and open hearth.",
    image: "/images/restaurant-interior.jpg",
    isDestination: true,
  },

  // Line 2: Hayes Village Walk
  {
    id: "hayes-laguna",
    line: 2,
    title: "Hayes & Laguna",
    label: "Patricia's Green Parklet",
    date: "5 min stroll · Artisan District",
    description: "The green heart of Hayes Valley. Stroll east along Hayes past craft boutiques, specialty bakeries, and evening string lights.",
    image: "/images/garden-salad.jpg",
  },
  {
    id: "linden-hayes",
    line: 2,
    title: "Linden & Hayes",
    label: "Artisans' Brick Mews",
    date: "3 min stroll · Secure Bike Hub",
    description: "Quaint pedestrian mews lined with boutique wine merchants. Step-free access and dedicated bicycle parking racks.",
    image: "/images/hero-pasta.jpg",
  },
  {
    id: "franklin-fell",
    line: 2,
    title: "Franklin & Fell",
    label: "The Final Threshold",
    date: "30 seconds · 20 paces to door",
    description: "Turn into Emberwood Lane. The woodsmoke aroma and soft fireplace glow announce your arrival.",
    image: "/images/dessert.jpg",
  },
  {
    id: "flavoro-hearth-3",
    line: 2,
    title: "Flavoro Hearth (742 Emberwood Lane)",
    label: "★ DESTINATION & HEARTH",
    date: "Arrival · Hayes Valley, SF",
    description: "You have arrived. Dinner service Wednesday through Sunday from 5:00 PM to midnight.",
    image: "/images/restaurant-interior.jpg",
    isDestination: true,
  },
];

export default function RoadMapGalleryDemo({ autoplay = true }: { autoplay?: boolean }) {
  return (
    <div data-road-demo className="flex min-h-svh w-full items-center justify-center bg-[#0d0b09] text-white p-4">
      <RoadMapGallery
        items={ROAD_DEMO_JUNCTIONS}
        lines={ROAD_DEMO_LINES}
        eyebrow="Getting Here · Hayes Valley, San Francisco"
        heading="Road Approaches & Notable Junctions to Flavoro"
        caption="Explore your approach corridor, find valet parking, or click any junction for landmark directions."
        autoplay={autoplay}
        className="max-w-[1240px]"
      />
    </div>
  );
}
