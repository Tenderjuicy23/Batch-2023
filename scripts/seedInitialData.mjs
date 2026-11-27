/**
 * Seeds the 9 initial Batch 2023 albums and default public site settings into Firestore.
 * Automatically reads ./serviceAccountKey.json or FIREBASE_* env vars.
 *
 * Usage:
 *   npm run seed:albums
 */
import fs from 'fs';
import path from 'path';
import admin from 'firebase-admin';

function initAdmin() {
  if (admin.apps.length) return;

  const keyPath = path.resolve(
    process.cwd(),
    process.env.GOOGLE_APPLICATION_CREDENTIALS || 'serviceAccountKey.json'
  );

  if (fs.existsSync(keyPath)) {
    const cert = JSON.parse(fs.readFileSync(keyPath, 'utf8'));
    admin.initializeApp({ credential: admin.credential.cert(cert) });
    return;
  }

  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_CLIENT_EMAIL &&
    process.env.FIREBASE_PRIVATE_KEY
  ) {
    admin.initializeApp({
      credential: admin.credential.cert({
        projectId: process.env.FIREBASE_PROJECT_ID,
        clientEmail: process.env.FIREBASE_CLIENT_EMAIL,
        privateKey: process.env.FIREBASE_PRIVATE_KEY.replace(/\\n/g, '\n'),
      }),
    });
    return;
  }

  admin.initializeApp();
}

initAdmin();
const db = admin.firestore();
const FieldValue = admin.firestore.FieldValue;

const INITIAL_ALBUMS = [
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

async function seed() {
  const batch = db.batch();

  for (const album of INITIAL_ALBUMS) {
    const ref = db.collection('albums').doc(album.albumId);
    const snap = await ref.get();
    if (!snap.exists) {
      batch.set(ref, {
        ...album,
        slug: album.albumId,
        coverImage: null,
        photoCount: 0,
        createdAt: FieldValue.serverTimestamp(),
        createdBy: 'system-seed',
        updatedAt: FieldValue.serverTimestamp(),
      });
      console.log(`+ Queued album: ${album.title}`);
    } else {
      console.log(`= Album already exists: ${album.title}`);
    }
  }

  const settingsRef = db.collection('siteSettings').doc('public');
  const settingsSnap = await settingsRef.get();
  if (!settingsSnap.exists) {
    batch.set(settingsRef, {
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
      updatedAt: FieldValue.serverTimestamp(),
    });
    console.log('+ Queued default siteSettings/public');
  } else {
    console.log('= siteSettings/public already exists');
  }

  await batch.commit();
  console.log('\nSeed completed successfully.');
}

seed().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});
