/**
 * NACTO — Site Configuration
 * Tune section heights, chapter scroll ranges, frame counts, paths,
 * dismantle callout coordinates, and lineup model data here.
 */
window.NACTO_CONFIG = {
  breakpoints: {
    mobile: 768
  },

  hero: {
    sectionId: 'hero',
    heightVh: 600,
    frameCount: 360,
    preloadInitialCount: 40,
    desktopPath: 'assets/frames/hero/',
    mobilePath: 'assets/frames/hero-mobile/',
    fadeOutStart: 0.95,
    chapters: [
      { id: '01', start: 0.00, end: 0.12 },
      { id: '02', start: 0.22, end: 0.40 },
      { id: '03', start: 0.50, end: 0.68 },
      { id: '04', start: 0.80, end: 1.00 }
    ]
  },

  dismantle: {
    sectionId: 'dismantle',
    heightVh: 350,
    frameCount: 144,
    desktopPath: 'assets/frames/dismantle/',
    mobilePath: 'assets/frames/dismantle-mobile/',
    calloutsStart: 0.70,
    callouts: [
      {
        label: 'BODY',
        text: 'Carbon composite monocoque',
        x: 53,
        y: 20,
        align: 'right'
      },
      {
        label: 'BATTERY',
        text: '110 kWh structural pack',
        x: 52,
        y: 74,
        align: 'right'
      },
      {
        label: 'DRIVE',
        text: 'Dual axial-flux motors, 680 kW',
        x: 33,
        y: 58,
        align: 'left'
      },
      {
        label: 'LIGHT',
        text: 'Single-line LED signature',
        x: 14,
        y: 49,
        align: 'right'
      }
    ]
  },

  lineup: {
    /* Using first dismantle frame as placeholder until assets/cars/*.webp are generated */
    models: [
      {
        id: 'bmw',
        number: '01',
        name: 'BMW',
        description: 'The grand tourer.',
        range: '640 KM',
        accel: '3.1 S',
        power: '680 KW',
        swatches: ['#2A2D32', '#07080A', '#EDEAE4', '#162033'],
        image: 'assets/frames/dismantle/frame_0001.webp',
        alt: 'NACTO BMW matte graphite grand tourer coupe in profile'
      },
      {
        id: 's',
        number: '02',
        name: 'S',
        description: 'Four doors, no compromise.',
        range: '600 KM',
        accel: '3.6 S',
        power: '520 KW',
        swatches: ['#EDEAE4', '#2A2D32', '#07080A', '#4D5259'],
        image: 'assets/frames/dismantle/frame_0001.webp',
        alt: 'NACTO S satin bone white four-door sport sedan in profile'
      },
      {
        id: 'x',
        number: '03',
        name: 'X',
        description: 'Higher, never heavier.',
        range: '560 KM',
        accel: '4.2 S',
        power: '480 KW',
        swatches: ['#111A2E', '#2A2D32', '#07080A', '#8A8F98'],
        image: 'assets/frames/dismantle/frame_0001.webp',
        alt: 'NACTO X midnight blue coupe SUV in profile'
      },
      {
        id: 'r',
        number: '04',
        name: 'R',
        description: 'Built for the track.',
        range: '420 KM',
        accel: '2.4 S',
        power: '900 KW',
        swatches: ['#07080A', '#E1251B', '#2A2D32', '#EDEAE4'],
        image: 'assets/frames/dismantle/frame_0001.webp',
        alt: 'NACTO R satin black two-seat track coupe with fixed rear wing'
      },
      {
        id: 'one',
        number: '05',
        name: 'ONE',
        description: 'The future, early.',
        range: 'CONCEPT',
        accel: '—',
        power: '—',
        swatches: ['#B8BDC4', '#07080A', '#CFE3FF', '#2A2D32'],
        image: 'assets/frames/dismantle/frame_0001.webp',
        alt: 'NACTO ONE liquid silver concept hypercar in profile'
      }
    ]
  }
};
