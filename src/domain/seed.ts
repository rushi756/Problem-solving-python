import { AppState, Booking, Member, SkillOffer, TimeSlot, Transaction } from './types.js';

function addMinutesIso(baseMs: number, minutes: number): string {
  return new Date(baseMs + minutes * 60 * 1000).toISOString();
}

function makeSlots(
  startSeq: number,
  baseMs: number,
  offsetsMinutes: number[],
  duration: 30 | 60
): { slots: TimeSlot[]; nextSeq: number } {
  let seq = startSeq;
  const slots = offsetsMinutes.map((offsetMin) => {
    const startMs = baseMs + offsetMin * 60 * 1000;
    return {
      id: `slot-${seq++}`,
      startTime: new Date(startMs).toISOString(),
      endTime: addMinutesIso(startMs, duration),
    };
  });
  return { slots, nextSeq: seq };
}

export function createSeedState(now: number = Date.now()): AppState {
  // Align base offsets cleanly to whole minutes for crisp display
  const cleanNow = Math.floor(now / 60000) * 60000;

  const members: Member[] = [
    {
      id: 'mem-aarav',
      name: 'Aarav',
      role: 'CS & Data Systems',
      bio: 'Final-year CS peer mentor specializing in Python, full-stack web architecture, and spreadsheet analytics.',
      avatarColor: '#F2B5B5',
      initials: 'AA',
      startingCredits: 10,
    },
    {
      id: 'mem-ananya',
      name: 'Ananya',
      role: 'Product & Visual Design',
      bio: 'Product designer focused on clean UI systems, Figma prototyping, and visual brand storytelling.',
      avatarColor: '#F8D4BA',
      initials: 'AN',
      startingCredits: 10,
    },
    {
      id: 'mem-kabir',
      name: 'Kabir',
      role: 'Backend & Venture Lead',
      bio: 'Java systems engineer and student founder mentoring object-oriented design, math, and startup strategy.',
      avatarColor: '#B8D4DC',
      initials: 'KA',
      startingCredits: 10,
    },
    {
      id: 'mem-meera',
      name: 'Meera',
      role: 'Communications & Media',
      bio: 'Debate captain, portrait photographer, and acoustic guitarist helping peers build stage confidence.',
      avatarColor: '#EBC2C6',
      initials: 'ME',
      startingCredits: 10,
    },
    {
      id: 'mem-rohan',
      name: 'Rohan',
      role: 'Growth & Creator Studio',
      bio: 'Digital marketer and video editor teaching high-retention editing, SEO campaigns, and creator workflows.',
      avatarColor: '#E6A8A1',
      initials: 'RO',
      startingCredits: 10,
    },
  ];

  // Shared future time points over next 7 days (in minutes from cleanNow)
  // Using common points like +1440 (1d), +1470 (1d+30m), +2880 (2d), +4320 (3d), +5760 (4d), +7200 (5d), +8640 (6d)
  // makes overlap testing intuitive while spreading slots across the next 7 days.
  let slotSeq = 100;

  const s1 = makeSlots(slotSeq, cleanNow, [-1500, 300, 1440, 2880, 5760], 60); // Python Programming (300m = +5h)
  slotSeq = s1.nextSeq;

  const s2 = makeSlots(slotSeq, cleanNow, [-1800, 60, 1440, 4320, 7200], 60); // Java Fundamentals (60m = +1h)
  slotSeq = s2.nextSeq;

  const s3 = makeSlots(slotSeq, cleanNow, [1470, 2880, 4320, 7200], 60); // UI/UX Design (1470 overlaps 1440!)
  slotSeq = s3.nextSeq;

  const s4 = makeSlots(slotSeq, cleanNow, [1440, 2940, 5760, 8640], 30); // Video Editing
  slotSeq = s4.nextSeq;

  const s5 = makeSlots(slotSeq, cleanNow, [-1600, 1500, 3000, 5820, 8700], 30); // Public Speaking
  slotSeq = s5.nextSeq;

  const s6 = makeSlots(slotSeq, cleanNow, [1560, 3120, 4560, 7440], 60); // Digital Marketing
  slotSeq = s6.nextSeq;

  const s7 = makeSlots(slotSeq, cleanNow, [-2000, 1440, 3180, 6000, 8820], 30); // Graphic Design
  slotSeq = s7.nextSeq;

  const s8 = makeSlots(slotSeq, cleanNow, [1620, 3240, 4680, 7560], 60); // Startup Fundamentals
  slotSeq = s8.nextSeq;

  const s9 = makeSlots(slotSeq, cleanNow, [-30, 1680, 3360, 6120], 60); // Excel and Data Analysis (-30m started 30m ago!)
  slotSeq = s9.nextSeq;

  const s10 = makeSlots(slotSeq, cleanNow, [2880], 30); // Photography (1 future slot -> booked by Kabir => Fully Booked!)
  slotSeq = s10.nextSeq;

  const s11 = makeSlots(slotSeq, cleanNow, [1440, 3420, 4800, 7680], 30); // Content Creation
  slotSeq = s11.nextSeq;

  const s12 = makeSlots(slotSeq, cleanNow, [1740, 3480, 4920, 8880], 60); // Web Development
  slotSeq = s12.nextSeq;

  const s13 = makeSlots(slotSeq, cleanNow, [1800, 3600, 6240, 9000], 60); // Calculus & Linear Algebra
  slotSeq = s13.nextSeq;

  const s14 = makeSlots(slotSeq, cleanNow, [1860, 3660, 5040, 7800], 30); // Acoustic Guitar Basics
  slotSeq = s14.nextSeq;

  const offers: SkillOffer[] = [
    {
      id: 'off-1',
      mentorId: 'mem-aarav',
      title: 'Python Programming',
      category: 'Programming',
      description: 'Master Python fundamentals, data structures, list comprehensions, and problem-solving patterns through live coding.',
      level: 'Beginner',
      duration: 60,
      creditCost: 3,
      slots: s1.slots,
      seedRatings: [5, 5, 4],
    },
    {
      id: 'off-2',
      mentorId: 'mem-kabir',
      title: 'Java Fundamentals',
      category: 'Programming',
      description: 'Build strong object-oriented foundations in Java: interfaces, generics, collections, and clean backend patterns.',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      slots: s2.slots,
      seedRatings: [5, 4, 5],
    },
    {
      id: 'off-3',
      mentorId: 'mem-ananya',
      title: 'UI/UX Design',
      category: 'Design',
      description: 'Design crisp SaaS interfaces with systematic spacing, component tokens, hierarchy, and interactive Figma flows.',
      level: 'Intermediate',
      duration: 60,
      creditCost: 4,
      slots: s3.slots,
      seedRatings: [5, 5, 5, 4],
    },
    {
      id: 'off-4',
      mentorId: 'mem-rohan',
      title: 'Video Editing',
      category: 'Design',
      description: 'Learn pacing, J-cuts, sound design, and color grading for crisp explainers and short-form creator reels.',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      slots: s4.slots,
      seedRatings: [4, 5],
    },
    {
      id: 'off-5',
      mentorId: 'mem-meera',
      title: 'Public Speaking',
      category: 'Communication',
      description: 'Structure persuasive hackathon pitches, control pacing under pressure, and command stage presence.',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      slots: s5.slots,
      seedRatings: [5, 5],
    },
    {
      id: 'off-6',
      mentorId: 'mem-rohan',
      title: 'Digital Marketing',
      category: 'Marketing',
      description: 'Plan measurable acquisition funnels, SEO content briefs, and conversion experiments for student startups.',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      slots: s6.slots,
      seedRatings: [4, 4, 5],
    },
    {
      id: 'off-7',
      mentorId: 'mem-ananya',
      title: 'Graphic Design',
      category: 'Design',
      description: 'Create balanced posters, pitch deck slides, and brand palettes using grid geometry and typography contrast.',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      slots: s7.slots,
      seedRatings: [5, 4],
    },
    {
      id: 'off-8',
      mentorId: 'mem-kabir',
      title: 'Startup Fundamentals',
      category: 'Business',
      description: 'Validate problem statements, price SaaS tiers, model unit economics, and build an investor-ready MVP roadmap.',
      level: 'Advanced',
      duration: 60,
      creditCost: 5,
      slots: s8.slots,
      seedRatings: [5, 5, 5],
    },
    {
      id: 'off-9',
      mentorId: 'mem-aarav',
      title: 'Excel and Data Analysis',
      category: 'Productivity',
      description: 'Turn messy spreadsheets into clean insights with XLOOKUP, pivot tables, dynamic charts, and KPI dashboards.',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      slots: s9.slots,
      seedRatings: [5, 4, 5],
    },
    {
      id: 'off-10',
      mentorId: 'mem-meera',
      title: 'Photography',
      category: 'Design',
      description: 'Master natural lighting, composition rules, manual exposure triangles, and clean Lightroom portrait edits.',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      slots: s10.slots,
      seedRatings: [5, 4, 5],
    },
    {
      id: 'off-11',
      mentorId: 'mem-rohan',
      title: 'Content Creation',
      category: 'Marketing',
      description: 'Craft hooks, storyboards, and repeatable weekly publishing systems for technical blogs and social video.',
      level: 'Beginner',
      duration: 30,
      creditCost: 1,
      slots: s11.slots,
      seedRatings: [4, 5],
    },
    {
      id: 'off-12',
      mentorId: 'mem-aarav',
      title: 'Web Development',
      category: 'Programming',
      description: 'Architect modern React + TypeScript applications with clean state engines, accessibility, and fast Vite builds.',
      level: 'Advanced',
      duration: 60,
      creditCost: 5,
      slots: s12.slots,
      seedRatings: [5, 5, 5, 5],
    },
    {
      id: 'off-13',
      mentorId: 'mem-kabir',
      title: 'Calculus & Linear Algebra',
      category: 'Academics',
      description: 'Build visual intuition for eigenvalues, vector spaces, gradients, and exam problem-solving techniques.',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      slots: s13.slots,
      seedRatings: [4, 5, 4],
    },
    {
      id: 'off-14',
      mentorId: 'mem-meera',
      title: 'Acoustic Guitar Basics',
      category: 'Music',
      description: 'Learn essential open chords, clean strumming transitions, rhythm counting, and your first full acoustic song.',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      slots: s14.slots,
      seedRatings: [5, 4],
    },
  ];

  // Historical completed bookings + active booked sessions + 1 cancelled record
  const bookings: Booking[] = [
    // BK-1001: Aarav learned Java Fundamentals from Kabir yesterday (unrated so Aarav can test rating!)
    {
      id: 'BK-1001',
      offerId: 'off-2',
      slotId: s2.slots[0].id,
      learnerId: 'mem-aarav',
      mentorId: 'mem-kabir',
      skillTitle: 'Java Fundamentals',
      category: 'Programming',
      startTime: s2.slots[0].startTime,
      endTime: s2.slots[0].endTime,
      duration: 60,
      creditCost: 3,
      status: 'Completed',
      rating: null,
      createdAt: addMinutesIso(cleanNow, -2600),
      completedAt: addMinutesIso(cleanNow, -1730),
    },
    // BK-1002: Kabir learned Python Programming from Aarav yesterday (rated 5)
    {
      id: 'BK-1002',
      offerId: 'off-1',
      slotId: s1.slots[0].id,
      learnerId: 'mem-kabir',
      mentorId: 'mem-aarav',
      skillTitle: 'Python Programming',
      category: 'Programming',
      startTime: s1.slots[0].startTime,
      endTime: s1.slots[0].endTime,
      duration: 60,
      creditCost: 3,
      status: 'Completed',
      rating: 5,
      createdAt: addMinutesIso(cleanNow, -2500),
      completedAt: addMinutesIso(cleanNow, -1430),
    },
    // BK-1003: Ananya learned Public Speaking from Meera yesterday (rated 5)
    {
      id: 'BK-1003',
      offerId: 'off-5',
      slotId: s5.slots[0].id,
      learnerId: 'mem-ananya',
      mentorId: 'mem-meera',
      skillTitle: 'Public Speaking',
      category: 'Communication',
      startTime: s5.slots[0].startTime,
      endTime: s5.slots[0].endTime,
      duration: 30,
      creditCost: 2,
      status: 'Completed',
      rating: 5,
      createdAt: addMinutesIso(cleanNow, -2400),
      completedAt: addMinutesIso(cleanNow, -1560),
    },
    // BK-1004: Meera learned Graphic Design from Ananya yesterday (rated 5)
    {
      id: 'BK-1004',
      offerId: 'off-7',
      slotId: s7.slots[0].id,
      learnerId: 'mem-meera',
      mentorId: 'mem-ananya',
      skillTitle: 'Graphic Design',
      category: 'Design',
      startTime: s7.slots[0].startTime,
      endTime: s7.slots[0].endTime,
      duration: 30,
      creditCost: 2,
      status: 'Completed',
      rating: 5,
      createdAt: addMinutesIso(cleanNow, -2300),
      completedAt: addMinutesIso(cleanNow, -1960),
    },
    // BK-1005: Rohan booked Aarav's Excel and Data Analysis (-30m -> started 30m ago, ready to complete!)
    {
      id: 'BK-1005',
      offerId: 'off-9',
      slotId: s9.slots[0].id,
      learnerId: 'mem-rohan',
      mentorId: 'mem-aarav',
      skillTitle: 'Excel and Data Analysis',
      category: 'Productivity',
      startTime: s9.slots[0].startTime,
      endTime: s9.slots[0].endTime,
      duration: 60,
      creditCost: 3,
      status: 'Booked',
      rating: null,
      createdAt: addMinutesIso(cleanNow, -600),
    },
    // BK-1006: Ananya booked Aarav's Python Programming (+5h -> future, eligible for 100% cancel refund)
    {
      id: 'BK-1006',
      offerId: 'off-1',
      slotId: s1.slots[1].id,
      learnerId: 'mem-ananya',
      mentorId: 'mem-aarav',
      skillTitle: 'Python Programming',
      category: 'Programming',
      startTime: s1.slots[1].startTime,
      endTime: s1.slots[1].endTime,
      duration: 60,
      creditCost: 3,
      status: 'Booked',
      rating: null,
      createdAt: addMinutesIso(cleanNow, -420),
    },
    // BK-1007: Meera booked Kabir's Java Fundamentals (+1h -> <2h, tests 50% rounded-down refund = 1!)
    {
      id: 'BK-1007',
      offerId: 'off-2',
      slotId: s2.slots[1].id,
      learnerId: 'mem-meera',
      mentorId: 'mem-kabir',
      skillTitle: 'Java Fundamentals',
      category: 'Programming',
      startTime: s2.slots[1].startTime,
      endTime: s2.slots[1].endTime,
      duration: 60,
      creditCost: 3,
      status: 'Booked',
      rating: null,
      createdAt: addMinutesIso(cleanNow, -300),
    },
    // BK-1008: Kabir booked Meera's Photography (makes Photography Fully Booked!)
    {
      id: 'BK-1008',
      offerId: 'off-10',
      slotId: s10.slots[0].id,
      learnerId: 'mem-kabir',
      mentorId: 'mem-meera',
      skillTitle: 'Photography',
      category: 'Design',
      startTime: s10.slots[0].startTime,
      endTime: s10.slots[0].endTime,
      duration: 30,
      creditCost: 2,
      status: 'Booked',
      rating: null,
      createdAt: addMinutesIso(cleanNow, -240),
    },
    // BK-1009: Rohan booked & cancelled Graphic Design (>=2h before start, full 2-credit refund)
    {
      id: 'BK-1009',
      offerId: 'off-7',
      slotId: s7.slots[1].id,
      learnerId: 'mem-rohan',
      mentorId: 'mem-ananya',
      skillTitle: 'Graphic Design',
      category: 'Design',
      startTime: s7.slots[1].startTime,
      endTime: s7.slots[1].endTime,
      duration: 30,
      creditCost: 2,
      status: 'Cancelled',
      rating: null,
      createdAt: addMinutesIso(cleanNow, -900),
      cancelledAt: addMinutesIso(cleanNow, -700),
      refundAmount: 2,
    },
  ];

  // Every booking/refund/earning strictly matches the bookings above!
  const transactions: Transaction[] = [
    // BK-1001 (Aarav -3, Kabir +3)
    {
      id: 'TXN-2001',
      memberId: 'mem-aarav',
      bookingId: 'BK-1001',
      type: 'Booking',
      amount: -3,
      timestamp: addMinutesIso(cleanNow, -2600),
      description: 'Booked Java Fundamentals',
    },
    {
      id: 'TXN-2002',
      memberId: 'mem-kabir',
      bookingId: 'BK-1001',
      type: 'Earning',
      amount: 3,
      timestamp: addMinutesIso(cleanNow, -1730),
      description: 'Taught Java Fundamentals',
    },
    // BK-1002 (Kabir -3, Aarav +3)
    {
      id: 'TXN-2003',
      memberId: 'mem-kabir',
      bookingId: 'BK-1002',
      type: 'Booking',
      amount: -3,
      timestamp: addMinutesIso(cleanNow, -2500),
      description: 'Booked Python Programming',
    },
    {
      id: 'TXN-2004',
      memberId: 'mem-aarav',
      bookingId: 'BK-1002',
      type: 'Earning',
      amount: 3,
      timestamp: addMinutesIso(cleanNow, -1430),
      description: 'Taught Python Programming',
    },
    // BK-1003 (Ananya -2, Meera +2)
    {
      id: 'TXN-2005',
      memberId: 'mem-ananya',
      bookingId: 'BK-1003',
      type: 'Booking',
      amount: -2,
      timestamp: addMinutesIso(cleanNow, -2400),
      description: 'Booked Public Speaking',
    },
    {
      id: 'TXN-2006',
      memberId: 'mem-meera',
      bookingId: 'BK-1003',
      type: 'Earning',
      amount: 2,
      timestamp: addMinutesIso(cleanNow, -1560),
      description: 'Taught Public Speaking',
    },
    // BK-1004 (Meera -2, Ananya +2)
    {
      id: 'TXN-2007',
      memberId: 'mem-meera',
      bookingId: 'BK-1004',
      type: 'Booking',
      amount: -2,
      timestamp: addMinutesIso(cleanNow, -2300),
      description: 'Booked Graphic Design',
    },
    {
      id: 'TXN-2008',
      memberId: 'mem-ananya',
      bookingId: 'BK-1004',
      type: 'Earning',
      amount: 2,
      timestamp: addMinutesIso(cleanNow, -1960),
      description: 'Taught Graphic Design',
    },
    // BK-1009 (Rohan -2, then +2 refund)
    {
      id: 'TXN-2009',
      memberId: 'mem-rohan',
      bookingId: 'BK-1009',
      type: 'Booking',
      amount: -2,
      timestamp: addMinutesIso(cleanNow, -900),
      description: 'Booked Graphic Design',
    },
    {
      id: 'TXN-2010',
      memberId: 'mem-rohan',
      bookingId: 'BK-1009',
      type: 'Refund',
      amount: 2,
      timestamp: addMinutesIso(cleanNow, -700),
      description: 'Refund for Graphic Design (100% rule)',
    },
    // BK-1005 (Rohan -3; mentor Aarav not credited until completed)
    {
      id: 'TXN-2011',
      memberId: 'mem-rohan',
      bookingId: 'BK-1005',
      type: 'Booking',
      amount: -3,
      timestamp: addMinutesIso(cleanNow, -600),
      description: 'Booked Excel and Data Analysis',
    },
    // BK-1006 (Ananya -3; mentor Aarav not credited until completed)
    {
      id: 'TXN-2012',
      memberId: 'mem-ananya',
      bookingId: 'BK-1006',
      type: 'Booking',
      amount: -3,
      timestamp: addMinutesIso(cleanNow, -420),
      description: 'Booked Python Programming',
    },
    // BK-1007 (Meera -3; mentor Kabir not credited until completed)
    {
      id: 'TXN-2013',
      memberId: 'mem-meera',
      bookingId: 'BK-1007',
      type: 'Booking',
      amount: -3,
      timestamp: addMinutesIso(cleanNow, -300),
      description: 'Booked Java Fundamentals',
    },
    // BK-1008 (Kabir -2; mentor Meera not credited until completed)
    {
      id: 'TXN-2014',
      memberId: 'mem-kabir',
      bookingId: 'BK-1008',
      type: 'Booking',
      amount: -2,
      timestamp: addMinutesIso(cleanNow, -240),
      description: 'Booked Photography',
    },
  ];

  return {
    version: 1,
    activeMemberId: 'mem-aarav',
    members,
    offers,
    bookings,
    transactions,
    nextBookingSeq: 1010,
    nextTxnSeq: 2015,
    nextOfferSeq: 15,
    nextSlotSeq: slotSeq,
  };
}
