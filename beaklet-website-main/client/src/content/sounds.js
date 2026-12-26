// The city sounds on a pen's map, copied from the old site: each zone is a bed of looping
// recordings plus occasional one-off sounds. Files live in /media/audio/.
//   loops: [file, volume]     shots: [file, minSeconds, maxSeconds, volume]
export const SCENES = {
  // Hornbill: a bird, so a forest rather than a city
  forest: { loops: [['jungle', 0.5]] },
  flight: { loops: [['jungle', 0.36]], shots: [['wings', 9, 19, 0.4]] },
  // Kyoto
  wind: { loops: [['wind', 0.5], ['cicadas', 0.12]] },
  gong: { loops: [['temple-park', 0.34]], shots: [['gong', 24, 44, 0.46]] },
  templewater: { loops: [['temple-park', 0.5], ['fountain', 0.2]], shots: [['gong', 30, 55, 0.3]] },
  bamboo: { loops: [['bamboo', 0.56]] },
  breeze: { loops: [['breeze', 0.5]] },
  street: { loops: [['crowd', 0.42], ['market', 0.18]] },
  // Santorini
  caldera: { loops: [['waves-rocks', 0.42], ['wind', 0.24]], shots: [['gull', 17, 33, 0.2]] },
  volcanic: { loops: [['barren-wind', 0.52]] },
  ruins: { loops: [['grass-wind', 0.4], ['cicadas', 0.16]] },
  fortress: { loops: [['grass-wind', 0.5], ['cicadas', 0.1]], shots: [['gull', 20, 38, 0.16]] },
};
