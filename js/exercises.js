/* Grove exercise library and ready-made workouts. Content only; the Workouts page itself is js/gym.js.

   One exercise per line:  id | name | equipment | type | main muscles | helping muscles | cue
   type: w = weight and reps, b = reps with optional added weight, t = time held, c = distance and time
   A main muscle counts a full set, a helping muscle counts half.
   Never change an id: saved workouts refer to exercises by it. Renaming is safe. */
(function () {
  'use strict';
  var C = LD.config;

  C.equipment = { bodyweight: 'No equipment', dumbbell: 'Dumbbells', barbell: 'Barbell', kettlebell: 'Kettlebell', bar: 'Pull-up bar', band: 'Band', cardio: 'Cardio', cable: 'Cable', machine: 'Machine', other: 'Other kit' };

  C.muscles = {
    chest: 'Chest', delts: 'Shoulders', rear: 'Rear shoulders', biceps: 'Biceps', triceps: 'Triceps', forearms: 'Forearms', abs: 'Abs', obliques: 'Obliques',
    traps: 'Traps', upperback: 'Upper back', lats: 'Lats', lowerback: 'Lower back', glutes: 'Glutes', quads: 'Quads', hams: 'Hamstrings', adductors: 'Inner thighs', abductors: 'Outer hips', calves: 'Calves'
  };
  /* body parts for the spider chart. Colours are the first six of the validated section colours, in order. */
  C.bodyParts = [
    { id: 'chest', name: 'Chest', color: '#3987e5', m: ['chest'] },
    { id: 'back', name: 'Back', color: '#d95926', m: ['lats', 'upperback', 'traps', 'lowerback'] },
    { id: 'shoulders', name: 'Shoulders', color: '#199e70', m: ['delts', 'rear'] },
    { id: 'arms', name: 'Arms', color: '#c98500', m: ['biceps', 'triceps', 'forearms'] },
    { id: 'abs', name: 'Abs', color: '#d55181', m: ['abs', 'obliques'] },
    { id: 'legs', name: 'Legs', color: '#008300', m: ['quads', 'hams', 'glutes', 'calves', 'adductors', 'abductors'] }
  ];

  C.lifts = [
    /* ---- chest ---- */
    'floor-or-bench-press|Floor or bench press|dumbbell|w|chest|triceps,delts|Elbows about 45 degrees from your sides, wrists stacked over elbows.',
    'bench-press|Bench press|barbell|w|chest|triceps,delts|Shoulder blades squeezed back, bar to mid-chest, feet planted.',
    'incline-press|Incline press|dumbbell|w|chest|delts,triceps|A low incline is enough. Lower until you feel a stretch, then press.',
    'incline-bench-press|Incline bench press|barbell|w|chest|delts,triceps|Bar to the upper chest, elbows slightly tucked.',
    'close-grip-bench-press|Close-grip bench press|barbell|w|triceps,chest|delts|Hands shoulder width, elbows close to your sides.',
    'push-ups|Push-ups|bodyweight|b|chest|triceps,delts,abs|Body in one straight line. Hands on a bench makes it easier.',
    'incline-push-ups|Incline push-ups|bodyweight|b|chest|triceps,delts|Hands on a bench or step. The higher it is, the easier it gets.',
    'diamond-push-ups|Diamond push-ups|bodyweight|b|triceps|chest,delts|Hands close together under your chest.',
    'dips|Dips|bodyweight|b|chest,triceps|delts|Lean forward a little and stop when your upper arms are level.',
    'chest-fly|Chest fly|dumbbell|w|chest|delts|Soft elbows, wide arc, light weight.',
    'cable-fly|Cable fly|cable|w|chest|delts|Hug a big tree and squeeze at the front.',
    'band-chest-press|Band chest press|band|b|chest|triceps,delts|Band around your back, press out and return slowly.',
    'chest-press-machine|Chest press machine|machine|w|chest|triceps,delts|Handles level with mid-chest.',

    /* ---- back ---- */
    'one-arm-row|One-arm row|dumbbell|w|lats,upperback|biceps,rear|Pull your elbow to your hip and keep your back flat.',
    'bent-over-row|Bent-over row|barbell|w|upperback,lats|biceps,rear,lowerback|Hinge forward with a flat back, bar to your lower ribs.',
    'dumbbell-row|Two-arm dumbbell row|dumbbell|w|upperback,lats|biceps,rear|Hinge at the hips and row both together.',
    'kettlebell-row|Kettlebell row|kettlebell|w|lats,upperback|biceps,rear|Free hand on a bench, elbow to hip.',
    'pull-ups|Pull-ups|bar|b|lats|biceps,upperback,forearms|Start by pulling your shoulders down. A band under your feet makes it easier.',
    'chin-ups|Chin-ups|bar|b|lats,biceps|upperback,forearms|Palms facing you, chest towards the bar.',
    'negative-pull-ups|Slow lowering pull-ups|bar|b|lats|biceps,upperback|Step up to the top, then take five seconds to come down.',
    'dead-hang|Dead hang|bar|t|forearms|lats|Hang with relaxed shoulders and breathe.',
    'inverted-row|Inverted row|barbell|b|upperback|lats,biceps,rear|Body straight under a low bar, chest to bar.',
    'lat-pulldown|Lat pulldown|cable|w|lats|biceps,upperback|Pull to your collarbone without leaning far back.',
    'seated-cable-row|Seated cable row|cable|w|upperback,lats|biceps,rear|Sit tall and squeeze your shoulder blades.',
    'band-row|Band row|band|b|upperback,lats|biceps,rear|Anchor at chest height, elbows back.',
    'band-pulldown|Band pulldown|band|b|lats|biceps|Band over the pull-up bar, pull to your chest.',
    'deadlift|Deadlift|barbell|w|glutes,hams,lowerback|quads,upperback,traps,forearms|Bar over mid-foot, flat back, push the floor away.',
    'kettlebell-deadlift|Kettlebell deadlift|kettlebell|w|glutes,hams|lowerback,quads|Bell between your ankles, hips back, stand tall.',
    'good-morning|Good morning|barbell|w|hams,lowerback|glutes|Light bar, soft knees, hips straight back.',
    'superman|Superman hold|bodyweight|t|lowerback|glutes|Lift chest and legs a little and hold.',
    'back-extension|Back extension|bodyweight|b|lowerback|glutes,hams|Stop when your body is in line.',
    'shrugs|Shrugs|dumbbell|w|traps|forearms|Straight up, pause, slowly down.',
    'barbell-shrugs|Barbell shrugs|barbell|w|traps|forearms|Straight up, no rolling.',

    /* ---- shoulders ---- */
    'overhead-press|Overhead press|barbell|w|delts|triceps,traps,abs|Squeeze your glutes, press up and slightly back. Dumbbells work too.',
    'dumbbell-shoulder-press|Dumbbell shoulder press|dumbbell|w|delts|triceps,traps|Start at your ears, finish with arms straight.',
    'kettlebell-press|Kettlebell press|kettlebell|w|delts|triceps,abs|One arm at a time, ribs down.',
    'arnold-press|Arnold press|dumbbell|w|delts|triceps|Start with palms facing you and turn as you press.',
    'push-press|Push press|barbell|w|delts|triceps,quads,glutes|A small dip of the knees drives the bar up.',
    'lateral-raise|Lateral raise|dumbbell|w|delts|traps|Light weight, lead with your elbows, stop at shoulder height.',
    'front-raise|Front raise|dumbbell|w|delts|chest|Up to eye level without swinging.',
    'rear-delt-fly|Rear shoulder fly|dumbbell|w|rear|upperback|Bent over, open your arms wide, light weight.',
    'face-pull|Face pull|cable|w|rear|upperback,traps|Pull towards your forehead with elbows high.',
    'band-pull-apart|Band pull-apart|band|b|rear|upperback|Arms straight, stretch the band to your chest.',
    'upright-row|Upright row|barbell|w|delts|traps,biceps|Wide grip, elbows lead, stop at chest height.',
    'pike-push-ups|Pike push-ups|bodyweight|b|delts|triceps|Hips high, head towards the floor between your hands.',

    /* ---- arms ---- */
    'biceps-curl|Biceps curl|dumbbell|w|biceps|forearms|Elbows stay by your sides.',
    'barbell-curl|Barbell curl|barbell|w|biceps|forearms|No swinging. Lower it slowly.',
    'hammer-curl|Hammer curl|dumbbell|w|biceps,forearms||Thumbs up the whole way.',
    'incline-curl|Incline curl|dumbbell|w|biceps|forearms|Lie back on an incline and let your arms hang.',
    'concentration-curl|Concentration curl|dumbbell|w|biceps|forearms|Elbow against your inner thigh.',
    'band-curl|Band curl|band|b|biceps|forearms|Stand on the band and curl slowly.',
    'overhead-triceps-extension|Overhead triceps extension|dumbbell|w|triceps||Elbows point forward, stretch at the bottom.',
    'skull-crushers|Skull crushers|barbell|w|triceps||Lower to just behind your head, upper arms still.',
    'triceps-kickback|Triceps kickback|dumbbell|w|triceps||Upper arm level with your body, straighten fully.',
    'bench-dips|Bench dips|bodyweight|b|triceps|chest,delts|Keep your back close to the bench.',
    'triceps-pushdown|Triceps pushdown|cable|w|triceps||Elbows pinned, press down to straight.',
    'band-pushdown|Band pushdown|band|b|triceps||Band over the pull-up bar, elbows pinned.',
    'wrist-curl|Wrist curl|dumbbell|w|forearms||Forearms on your thighs, slow and light.',
    'farmers-carry|Farmer’s carry|dumbbell|t|forearms,traps|abs,glutes|Stand tall and walk with heavy weights.',

    /* ---- abs ---- */
    'plank|Plank|bodyweight|t|abs|obliques,delts|Elbows under shoulders, squeeze your glutes, breathe.',
    'side-plank|Side plank|bodyweight|t|obliques|abs,abductors|Hips high, body in one line. Do both sides.',
    'dead-bug|Dead bug|bodyweight|b|abs|obliques|Lower back pressed into the floor the whole time.',
    'crunches|Crunches|bodyweight|b|abs||Curl your ribs towards your hips.',
    'sit-ups|Sit-ups|bodyweight|b|abs|obliques|Smooth up, slow down.',
    'bicycle-crunch|Bicycle crunch|bodyweight|b|obliques,abs||Slowly, shoulder towards the opposite knee.',
    'russian-twist|Russian twist|kettlebell|b|obliques|abs|Turn your chest, not just your arms.',
    'leg-raise|Lying leg raise|bodyweight|b|abs|obliques|Stop before your lower back lifts.',
    'hanging-knee-raise|Hanging knee raise|bar|b|abs|obliques,forearms|Curl your hips up, no swinging.',
    'mountain-climbers|Mountain climbers|bodyweight|t|abs|obliques,delts,quads|Hips level, quick feet.',
    'hollow-hold|Hollow hold|bodyweight|t|abs|obliques|Lower back flat. Bend your knees to make it easier.',
    'ab-wheel|Ab wheel|other|b|abs|lats,obliques|Only roll as far as your back stays flat.',
    'pallof-press|Pallof press|band|b|obliques|abs|Band from the side. Press out and do not let it turn you.',
    'cable-crunch|Cable crunch|cable|w|abs|obliques|Kneel and curl down, hips still.',

    /* ---- legs ---- */
    'goblet-squat|Goblet squat|kettlebell|w|quads,glutes|adductors,abs|Weight at your chest, elbows inside your knees.',
    'back-squat|Back squat|barbell|w|quads,glutes|adductors,lowerback,hams|Brace, sit between your hips, drive up.',
    'front-squat|Front squat|barbell|w|quads|glutes,abs,upperback|Elbows high, chest up.',
    'bodyweight-squat|Bodyweight squat|bodyweight|b|quads,glutes|adductors|Sit down to a chair and stand up.',
    'dumbbell-squat|Dumbbell squat|dumbbell|w|quads,glutes|adductors|Weights by your sides, chest up.',
    'split-squat|Bulgarian split squat|dumbbell|w|quads,glutes|adductors,hams|Back foot on a bench, drop straight down.',
    'reverse-lunge|Reverse lunge|dumbbell|w|quads,glutes|hams,adductors|Step back, knee close to the floor, push through the front heel.',
    'walking-lunge|Walking lunge|dumbbell|w|quads,glutes|hams,adductors|Long steps, tall body.',
    'step-ups|Step-ups|dumbbell|w|quads,glutes|hams,calves|Push through the top foot, not the bottom one.',
    'wall-sit|Wall sit|bodyweight|t|quads|glutes|Thighs level with the floor.',
    'leg-press|Leg press|machine|w|quads,glutes|adductors,hams|Lower until your hips want to lift, then press.',
    'leg-extension|Leg extension|machine|w|quads||Pause at the top.',
    'leg-curl|Leg curl|machine|w|hams|calves|Slow on the way back.',
    'sliding-leg-curl|Sliding leg curl|bodyweight|b|hams|glutes|Heels on a towel, hips up, slide out and in.',
    'nordic-curl|Nordic curl|bodyweight|b|hams|glutes|Lower as slowly as you can.',
    'romanian-deadlift|Romanian deadlift|barbell|w|hams,glutes|lowerback,forearms|Soft knees, push your hips back, bar close to your legs.',
    'dumbbell-romanian-deadlift|Dumbbell Romanian deadlift|dumbbell|w|hams,glutes|lowerback,forearms|Weights slide down your thighs, back flat.',
    'single-leg-deadlift|Single-leg deadlift|dumbbell|w|hams,glutes|lowerback,abductors|Hips square to the floor. Hold a wall if you need to.',
    'sumo-deadlift|Sumo deadlift|barbell|w|glutes,adductors|quads,hams,lowerback|Wide stance, knees over toes.',
    'kettlebell-swing|Kettlebell swing|kettlebell|w|glutes,hams|lowerback,abs,delts|Snap your hips. Your arms are just ropes.',
    'hip-thrust|Hip thrust|barbell|w|glutes|hams,quads|Shoulders on a bench, chin tucked, squeeze at the top.',
    'glute-bridge|Glute bridge|bodyweight|b|glutes|hams|Push through your heels and pause at the top.',
    'band-side-steps|Band side steps|band|b|abductors|glutes|Band above your knees, stay low.',
    'clamshell|Clamshell|band|b|abductors|glutes|Feet together, open the top knee.',
    'copenhagen-plank|Copenhagen plank|bodyweight|t|adductors|obliques|Top leg on a bench, hips up.',
    'calf-raise|Calf raise|bodyweight|b|calves||All the way up, pause, all the way down.',
    'dumbbell-calf-raise|Dumbbell calf raise|dumbbell|w|calves||On a step for a full stretch.',

    /* ---- whole body and cardio ---- */
    'thruster|Thruster|dumbbell|w|quads,delts|glutes,triceps,abs|Squat, then use the drive to press overhead.',
    'clean-and-press|Kettlebell clean and press|kettlebell|w|delts,glutes|hams,triceps,traps|Keep the bell close on the way up.',
    'turkish-get-up|Turkish get-up|kettlebell|w|abs,delts|glutes,quads,obliques|Eyes on the bell, one slow step at a time.',
    'burpees|Burpees|bodyweight|b|quads,chest|delts,abs,triceps|Step back instead of jumping if you like.',
    'jumping-jacks|Jumping jacks|bodyweight|t|calves|delts,quads|An easy warm-up.',
    'skipping|Skipping|cardio|t|calves|quads,forearms,delts|Small hops, turn from your wrists.',
    'walk|Walk|cardio|c|calves|quads,glutes|Any pace counts.',
    'run|Run|cardio|c|quads,calves|hams,glutes|Slow enough to talk.',
    'treadmill|Treadmill|cardio|c|quads,calves|hams,glutes|Walk or run.',
    'bike|Bike|cardio|c|quads|glutes,calves,hams|Light gear, quick legs.',
    'rowing-machine|Rowing machine|cardio|c|upperback,quads|lats,hams,biceps|Legs, then back, then arms.',
    'swim|Swim|cardio|c|lats,delts|triceps,abs,glutes|Long, easy strokes.',
    'stretching|Stretching|bodyweight|t|||Slow breaths, no bouncing.'
  ].map(function (line) {
    var p = line.split('|'), list = function (s) { return s ? s.split(',') : []; };
    return { id: p[0], name: p[1], eq: p[2], type: p[3], m: list(p[4]), h: list(p[5]), tip: p[6] };
  });

  /* Ready-made workouts to start from or copy. ex: [exercise id, sets, reps or seconds] */
  C.readyMade = [
    { id: 'full', name: 'Full body basics', blurb: 'One move for every part of you.', ex: [['goblet-squat', 3, 10], ['floor-or-bench-press', 3, 10], ['one-arm-row', 3, 10], ['romanian-deadlift', 3, 10], ['dumbbell-shoulder-press', 2, 10], ['plank', 3, 30]] },
    { id: 'push', name: 'Push: chest, shoulders, triceps', blurb: 'Everything that presses.', ex: [['floor-or-bench-press', 4, 8], ['dumbbell-shoulder-press', 3, 10], ['push-ups', 3, 12], ['lateral-raise', 3, 12], ['overhead-triceps-extension', 3, 12]] },
    { id: 'pull', name: 'Pull: back and biceps', blurb: 'Everything that pulls.', ex: [['pull-ups', 4, 5], ['one-arm-row', 3, 10], ['bent-over-row', 3, 8], ['rear-delt-fly', 3, 12], ['biceps-curl', 3, 12]] },
    { id: 'legs', name: 'Legs and glutes', blurb: 'Squat, hinge, lunge, calves.', ex: [['back-squat', 4, 8], ['romanian-deadlift', 3, 10], ['reverse-lunge', 3, 8], ['glute-bridge', 3, 15], ['calf-raise', 3, 15]] },
    { id: 'upper', name: 'Upper body', blurb: 'Push and pull in one visit.', ex: [['floor-or-bench-press', 3, 10], ['bent-over-row', 3, 10], ['overhead-press', 3, 8], ['pull-ups', 3, 5], ['hammer-curl', 2, 12], ['triceps-kickback', 2, 12]] },
    { id: 'lower', name: 'Lower body', blurb: 'A heavier leg day.', ex: [['deadlift', 3, 5], ['goblet-squat', 3, 10], ['split-squat', 3, 8], ['calf-raise', 3, 15], ['dead-bug', 3, 10]] },
    { id: 'arms', name: 'Arms and shoulders', blurb: 'The fun one.', ex: [['dumbbell-shoulder-press', 3, 10], ['biceps-curl', 3, 12], ['overhead-triceps-extension', 3, 12], ['hammer-curl', 3, 12], ['triceps-kickback', 3, 12], ['lateral-raise', 3, 15]] },
    { id: 'core', name: 'Abs and core', blurb: 'Fifteen minutes on the floor.', ex: [['dead-bug', 3, 10], ['plank', 3, 40], ['side-plank', 2, 30], ['leg-raise', 3, 10], ['bicycle-crunch', 3, 16]] },
    { id: 'kb', name: 'One kettlebell', blurb: 'One bell, no changing weights.', ex: [['kettlebell-swing', 4, 15], ['goblet-squat', 3, 12], ['kettlebell-row', 3, 10], ['kettlebell-press', 3, 8], ['russian-twist', 3, 20]] },
    { id: 'none', name: 'No equipment', blurb: 'Anywhere, any clothes.', ex: [['bodyweight-squat', 3, 15], ['push-ups', 3, 10], ['glute-bridge', 3, 15], ['mountain-climbers', 3, 30], ['superman', 3, 20], ['plank', 3, 30]] },
    { id: 'cardio', name: 'Easy cardio', blurb: 'Rope, then a walk.', ex: [['skipping', 4, 60], ['walk', 1, 0], ['stretching', 1, 300]] }
  ];
  /* what the 10-minute minimum fills in when it is opened as a workout */
  C.quickEx = [['goblet-squat', 2, 10], ['push-ups', 2, 10], ['one-arm-row', 2, 10], ['kettlebell-swing', 2, 15]];

  C.gymDefaults = { rest: 90, auto: true, sound: true, awake: true, have: ['bodyweight', 'dumbbell', 'barbell', 'kettlebell', 'bar', 'band', 'cardio'] };
})();
