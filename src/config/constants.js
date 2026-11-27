export const SCHOOL_INFO = {
  schoolName: 'Saint Joseph School of Kiangan Inc.',
  shortSchoolName: 'SJSKI',
  batch: 'Batch 2023',
  siteName: 'Batch 2023 — Our Memories, Our Story',
  tagline: 'Our Memories, Our Story.',
  subtitle:
    'Every picture holds a memory. Every memory tells our story. Welcome to the digital home of Batch 2023.',
  location: 'Kiangan, Ifugao, Philippines',
};

export const INITIAL_ALBUMS = [
  {
    albumId: 'junior-high-school-memories',
    title: 'Junior High School Memories',
    description:
      'Growing up together through Grades 7 to 10—foundation days, section pride, and unforgettable homeroom moments.',
    category: 'Junior High',
    yearRange: '2017 – 2021',
    order: 1,
  },
  {
    albumId: 'senior-high-school-memories',
    title: 'Senior High School Memories',
    description:
      'Our final chapters in Grades 11 and 12—research defenses, strand memories, and preparing for the future.',
    category: 'Senior High',
    yearRange: '2021 – 2023',
    order: 2,
  },
  {
    albumId: 'classroom-moments',
    title: 'Classroom Moments',
    description:
      'Candid snaps between lectures, blackboard notes, group study sessions, and everyday seatmate laughter.',
    category: 'Campus Life',
    yearRange: '2017 – 2023',
    order: 3,
  },
  {
    albumId: 'school-activities',
    title: 'School Activities',
    description:
      'Buwan ng Wika, Foundation Day, Christmas programs, cultural showcases, and school-wide celebrations.',
    category: 'Events',
    yearRange: '2017 – 2023',
    order: 4,
  },
  {
    albumId: 'intramurals',
    title: 'Intramurals',
    description:
      'Cheering from the bleachers, team spirit, championship rallies, and friendly rivalries on the court.',
    category: 'Sports & Spirit',
    yearRange: '2017 – 2023',
    order: 5,
  },
  {
    albumId: 'educational-tours',
    title: 'Educational Tours',
    description:
      'Field trips, retreats, bus rides, and adventures we experienced beyond the gates of Kiangan.',
    category: 'Adventures',
    yearRange: '2017 – 2023',
    order: 6,
  },
  {
    albumId: 'graduation-day',
    title: 'Graduation Day',
    description:
      'Togas, proud families, marching together one last time, and tossing our caps as Batch 2023.',
    category: 'Milestone',
    yearRange: '2023',
    order: 7,
  },
  {
    albumId: 'batch-2023-gatherings',
    title: 'Batch 2023 Gatherings',
    description:
      'Reunions, holiday catch-ups, and life after graduation—keeping our SJSKI bond alive.',
    category: 'Alumni Life',
    yearRange: '2023 – Present',
    order: 8,
  },
  {
    albumId: 'random-memories',
    title: 'Random Memories',
    description:
      'Spontaneous snapshots, corridor laughs, rainy afternoons in Kiangan, and little moments too good to lose.',
    category: 'Candid',
    yearRange: '2017 – Present',
    order: 9,
  },
];

export const JOURNEY_CHAPTERS = [
  {
    id: 'junior-high',
    era: 'Chapter I',
    title: 'Junior High School',
    yearbookTitle: 'Junior High School Journey',
    period: '2017 – 2021',
    albumId: 'junior-high-school-memories',
    description:
      'Four formative years of finding our voices—science fairs, afternoon band rehearsals, section chants, and discovering lifelong barkadas.',
  },
  {
    id: 'senior-high',
    era: 'Chapter II',
    title: 'Senior High School',
    yearbookTitle: 'Senior High School',
    period: '2021 – 2023',
    albumId: 'senior-high-school-memories',
    description:
      'Late-night research papers, strand pride, quiet moments on campus corridors, and treasuring every last school day together.',
  },
  {
    id: 'school-activities',
    era: 'Chapter III',
    title: 'School Activities',
    yearbookTitle: 'School Events and Activities',
    period: '2017 – 2023',
    albumId: 'school-activities',
    description:
      'Foundation weeks, Intramurals cheers, Buwan ng Wika performances, retreats, and every celebration that filled our school calendar.',
  },
  {
    id: 'graduation',
    era: 'Chapter IV',
    title: 'Graduation Day',
    yearbookTitle: 'Graduation',
    period: 'Summer 2023',
    albumId: 'graduation-day',
    description:
      'Walking across the stage in royal blue and white—proud parents, bittersweet tears, warm hugs, and the promise to never forget.',
  },
  {
    id: 'alumni-gatherings',
    era: 'Chapter V',
    title: 'Alumni Gatherings',
    yearbookTitle: 'Life After Graduation',
    period: '2023 – Beyond',
    albumId: 'batch-2023-gatherings',
    description:
      'Different colleges, cities, and careers—yet whenever Batch 2023 gathers back home in Kiangan, it feels like no time has passed.',
  },
];

export const UPLOAD_CONFIG = {
  maxFileSizeBytes: 15 * 1024 * 1024, // 15 MB
  maxFileSizeMB: 15,
  maxProfileSizeBytes: 2 * 1024 * 1024, // 2 MB
  maxBatchFiles: 10,
  acceptedMimeTypes: ['image/jpeg', 'image/png', 'image/webp', 'image/gif'],
  acceptedExtensions: '.jpg,.jpeg,.png,.webp,.gif',
  clientMaxDimension: 2600,
  clientCompressionQuality: 0.88,
};

export const DEFAULT_SITE_SETTINGS = {
  featuredPhotos: [],
  homepageContent: {
    heroTitle: 'Our Memories, Our Story.',
    heroSubtitle:
      'Every picture holds a memory. Every memory tells our story. Welcome to the digital home of Batch 2023.',
    featuredSectionTitle: 'Featured Memories',
    featuredQuote:
      'Years may pass and paths may branch, yet the laughter we shared along the halls of Saint Joseph School of Kiangan remains forever ours.',
    announcement: '',
  },
  gallerySettings: {
    enablePublicDirectory: true,
    enableSlideshow: true,
    enableOnThisDay: true,
    slideshowIntervalMs: 5000,
  },
  downloadSettings: {
    allowPublicDownloads: true,
    defaultPhotoAllowDownload: true,
  },
};

export const SUBMISSION_STATUS = {
  PENDING: 'pending',
  PROCESSING: 'processing',
  APPROVED: 'approved',
  REJECTED: 'rejected',
};

export const ACCOUNT_STATUS = {
  PENDING: 'pending',
  APPROVED: 'approved',
  SUSPENDED: 'suspended',
};
