export interface FeaturedRoute {
  slug: string;
  endpoints: string;
  duration: string;
  blurb: string;
}
export interface FeaturedCollection {
  id: string;
  title: string;
  tagline: string;
  routes: FeaturedRoute[];
}

export const FEATURED: FeaturedCollection[] = [
  {
    id: "cross-country",
    title: "Cross-Country Classics",
    tagline: "The legendary long-distance trains that span the continent",
    routes: [
      {
        slug: "california-zephyr",
        endpoints: "Chicago → San Francisco Bay",
        duration: "~52 hours",
        blurb:
          "Widely considered the most beautiful train ride in America — over the Rockies west of Denver, through Glenwood Canyon, then across the Sierra Nevada via Donner Pass.",
      },
      {
        slug: "empire-builder",
        endpoints: "Chicago → Seattle / Portland",
        duration: "~46 hours",
        blurb:
          "Follows the Lewis & Clark trail across the northern plains and skirts Glacier National Park before splitting for Seattle and Portland.",
      },
      {
        slug: "southwest-chief",
        endpoints: "Chicago → Los Angeles",
        duration: "~43 hours",
        blurb:
          "The old Santa Fe main line: Kansas prairies, Raton Pass, New Mexico pueblos and the Arizona high desert on the route of the famous Super Chief.",
      },
      {
        slug: "sunset-limited",
        endpoints: "New Orleans → Los Angeles",
        duration: "~48 hours",
        blurb:
          "America's oldest named train (since 1894) crosses bayou country, Texas hill country and the Sonoran Desert on the southern transcontinental route.",
      },
      {
        slug: "texas-eagle",
        endpoints: "Chicago → San Antonio (→ LA)",
        duration: "~32 hours",
        blurb:
          "Heartland cities and Ozark foothills down to Texas; through cars continue with the Sunset Limited to Los Angeles three days a week.",
      },
    ],
  },
  {
    id: "pacific-northwest",
    title: "Pacific Northwest",
    tagline: "Evergreen coastline, volcanoes and the Cascade Range",
    routes: [
      {
        slug: "amtrak-cascades",
        endpoints: "Vancouver BC → Eugene",
        duration: "up to ~11 hours end-to-end",
        blurb:
          "Frequent corridor service linking Vancouver, Seattle and Portland with Mount Baker and Puget Sound views along the way.",
      },
      {
        slug: "coast-starlight",
        endpoints: "Seattle → Los Angeles",
        duration: "~35 hours",
        blurb:
          "The West Coast flagship: Puget Sound, the Cascades, Mount Shasta at dusk and a spectacular run along the Pacific surf south of San Luis Obispo.",
      },
      {
        slug: "empire-builder",
        endpoints: "Portland/Seattle → Chicago",
        duration: "~46 hours",
        blurb:
          "Eastbound from the Northwest, the Portland section runs the length of the Columbia River Gorge in daylight.",
      },
    ],
  },
  {
    id: "northeast",
    title: "Northeast Corridor",
    tagline: "America's busiest passenger railway — Boston to Washington",
    routes: [
      {
        slug: "acela",
        endpoints: "Boston → New York → Washington",
        duration: "BOS–NYC ~3h40m, NYC–DC ~2h50m",
        blurb:
          "Amtrak's 150+ mph flagship with first-class service, hitting the corridor's big five: Boston, Providence, New York, Philadelphia, Washington.",
      },
      {
        slug: "northeast-regional",
        endpoints: "Boston → Washington → Virginia",
        duration: "BOS–DC ~7h45m",
        blurb:
          "The workhorse of the corridor — more stops, lower fares, and through service beyond DC to Richmond, Norfolk and Roanoke.",
      },
      {
        slug: "keystone-service",
        endpoints: "New York → Philadelphia → Harrisburg",
        duration: "~3h45m",
        blurb: "Electric corridor trains through Pennsylvania Dutch country to the state capital.",
      },
      {
        slug: "vermonter",
        endpoints: "Washington → New York → St. Albans",
        duration: "~13 hours",
        blurb: "Up the Connecticut River valley into the Green Mountains — glorious in fall foliage season.",
      },
    ],
  },
  {
    id: "california-west",
    title: "California & the West",
    tagline: "Surf, vineyards and the Central Valley",
    routes: [
      {
        slug: "pacific-surfliner",
        endpoints: "San Luis Obispo → LA → San Diego",
        duration: "LA–SD ~2h50m",
        blurb:
          "Runs right on the sand for miles of Southern California coastline — one of the most scenic corridor rides anywhere.",
      },
      {
        slug: "capitol-corridor",
        endpoints: "San Jose → Sacramento → Auburn",
        duration: "~3 hours",
        blurb: "Frequent Bay Area service along the San Francisco Bay shoreline to the state capital.",
      },
      {
        slug: "san-joaquins",
        endpoints: "Oakland/Sacramento → Bakersfield",
        duration: "~6 hours",
        blurb: "The Central Valley spine with Thruway bus connections to Yosemite, LA and beyond.",
      },
      {
        slug: "coast-starlight",
        endpoints: "Los Angeles → Seattle",
        duration: "~35 hours",
        blurb: "The coastal grand tour north — book the Pacific Parlour-style views from the sightseer lounge.",
      },
    ],
  },
  {
    id: "scenic-east",
    title: "Scenic East & South",
    tagline: "River valleys, mountains and the Gulf",
    routes: [
      {
        slug: "adirondack",
        endpoints: "New York → Montréal",
        duration: "~11 hours",
        blurb:
          "Up the Hudson through the Adirondacks and along Lake Champlain — National Geographic has called it one of the world's top ten train rides.",
      },
      {
        slug: "cardinal",
        endpoints: "New York → Chicago via WV",
        duration: "~28 hours",
        blurb:
          "Three days a week through the New River Gorge — the prettiest route between the East Coast and Chicago.",
      },
      {
        slug: "city-of-new-orleans",
        endpoints: "Chicago → New Orleans",
        duration: "~19 hours",
        blurb: "The Mississippi Delta route immortalized in song — Memphis at midnight, New Orleans by lunch.",
      },
      {
        slug: "crescent",
        endpoints: "New York → Atlanta → New Orleans",
        duration: "~30 hours",
        blurb: "The Southern main line through the Carolinas' Piedmont and over the Appalachians into the Deep South.",
      },
      {
        slug: "auto-train",
        endpoints: "Lorton, VA → Sanford, FL",
        duration: "~17 hours",
        blurb: "Bring your car with you — the nonstop overnight hop between the DC area and central Florida.",
      },
    ],
  },
];
