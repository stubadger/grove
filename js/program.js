/* Grove training program and movement breaks. Content only: js/gym.js and js/breaks.js run it, js/moves.js draws it.
   Loads after exercises.js and before core.js, so everything here can be edited, swapped and restored like the rest.

   C.workouts.plans   the sessions of the program, in the order they come round. There is no end: after the last comes the first.
       row: [exercise id, sets, part, rest in seconds, 'ss' = go straight to the next one]     part: warm, main or end
       An exercise may appear only once in a session: its id is its key there.
   C.how              how to do each exercise: steps, then an easier and a harder version
   C.breaks           short breaks from sitting: [exercise id, seconds, side]  (a side of 'right' mirrors the picture)
   C.loads            exercises that load a muscle without listing it, for the "go easy on" setting */
(function () {
  'use strict';
  var C = LD.config;

  /* ================= exercises the program adds to the library =================
     id | name | equipment | type | main muscles | helping muscles | cue | what it loosens (for stretches, which have no muscles to count) */
  [
    'cat-cow|Cat and cow|bodyweight|b|||Move one bone of your back at a time.|Spine',
    'open-book|Open book|bodyweight|b|||Knees stay stacked. Let your eyes follow your hand.|Upper back',
    'thoracic-extension|Upper back over a roll|other|b|||Bend over the roll, not at your lower back.|Upper back',
    'wall-angels|Wall angels|bodyweight|b|||Ribs down, lower back close to the wall.|Upper back and shoulders',
    'chin-tucks|Chin tucks|bodyweight|b|||Slide your head straight back, as if making a double chin.|Neck',
    'doorway-stretch|Doorway chest stretch|bodyweight|t|||Forearms on the frame, then lean through gently.|Chest and front of the shoulders',
    'hip-flexor-stretch|Half-kneeling hip stretch|bodyweight|t|||Squeeze the back glute and tuck your hips under first.|Front of the hips',
    'couch-stretch|Couch stretch|bodyweight|t|||Stay tall. A small stretch held still beats a big one.|Front of the hips and thighs',
    'hip-switches|Hip switches|bodyweight|b|||Feet stay wide. Let both knees fall to one side, then the other.|Hips, turning in and out',
    'adductor-rock|Side to side hip rock|bodyweight|b|||Both feet flat. Sit into one hip, then the other.|Inner thighs and hips',
    'leg-swings|Leg swings|bodyweight|b|||Loose and easy, tall body.|Hips',
    'ankle-rocks|Ankle rocks|bodyweight|b|||Heel stays glued to the floor.|Ankles',
    'deep-squat-hold|Deep squat hold|bodyweight|t|||Hold a door frame if you tip back.|Hips and ankles',
    'lunge-reach|Lunge and reach|bodyweight|b|||Back knee off the floor, reach up tall.|Hips and upper back',
    'figure-four-stretch|Figure four stretch|bodyweight|t|||Ankle over the other knee, pull that thigh in.|Outer hips',
    'hamstring-stretch|Hamstring stretch|bodyweight|t|||Heel down, toes up, hinge with a flat back.|Back of the thighs',
    'childs-pose|Child’s pose|bodyweight|t|||Sit back to your heels and breathe into your back.|Back and hips',
    'lying-breathing|Legs up breathing|bodyweight|t|||In through the nose, long slow breath out.|Everything, slowly',
    'standing-twist|Standing twist|bodyweight|b|||Hips face forward, chest turns.|Upper back',
    'side-bend|Side bend|bodyweight|b|||Reach up, then over.|Sides',
    'shoulder-rolls|Shoulder rolls|bodyweight|b|||Up, back and down.|Neck and shoulders',
    'march|March on the spot|bodyweight|t|||Tall body, knees to hip height.|Hips and legs',
    'balance|One-leg balance|bodyweight|t|||Look at one spot. Keep your hips level.|Ankles and balance',
    'sit-to-stand|Sit to stand|bodyweight|b|quads,glutes||Lean forward, push the floor away, sit back slowly.',
    'scapular-pull-ups|Shoulder blade pull-ups|bar|b|upperback,lats|forearms|Arms stay straight. Only your shoulder blades move.',
    'prone-y|Lying Y raise|bodyweight|b|upperback,rear|traps|Thumbs up, lift from your shoulder blades.',
    'plank-push-away|Plank push-aways|bodyweight|b|abs|delts,obliques|On your forearms. Push the floor away, then let your chest sink.',
    'suitcase-carry|Suitcase carry|kettlebell|t|obliques,forearms|traps,glutes|One side only. Do not let it lean you over.',
    'lateral-lunge|Side lunge|kettlebell|w|quads,glutes|adductors|Sit into one hip, other leg straight, both feet flat.',
    'cossack-squat|Cossack squat|bodyweight|b|adductors,quads|glutes|Only as low as your heel stays down.',
    'dumbbell-glute-bridge|Dumbbell glute bridge|dumbbell|w|glutes|hams|Weight on your hips. Pause at the top.',
    'single-leg-bridge|One-leg glute bridge|bodyweight|b|glutes|hams,abs|Hips stay level.',
    'band-march|Band march|band|b|quads|abs,glutes|Band around both feet. Lift one knee high and own it.',
    'cable-twist|Standing cable twist|cable|w|obliques|abs|Arms stay long, your chest does the turning.',
    'fly-machine|Chest fly machine|machine|w|chest|delts|Push with your forearms or soft elbows, not your hands.',
    'squat-jump|Squat jump|bodyweight|b|quads,glutes|calves|Jump tall, land quietly.',
    'skater-hops|Skater hops|bodyweight|b|glutes,abductors|quads,calves|Land soft, hold it, then go.',
    'bird-dog|Bird dog|bodyweight|b|lowerback,glutes|abs|Reach long, not high.'
  ].forEach(function (x) {
    var p = x.split('|'), list = function (s) { return s ? s.split(',') : []; }, o = { id: p[0], name: p[1], eq: p[2], type: p[3], m: list(p[4]), h: list(p[5]), tip: p[6] };
    if (p[7]) o.area = p[7];
    C.lifts.push(o);
  });

  C.loads = { triceps: ['mountain-climbers', 'turkish-get-up', 'ab-wheel', 'pallof-press'] };
  C.gymDefaults.have = C.gymDefaults.have.concat(['cable', 'machine', 'other']);
  C.gymDefaults.easy = ['triceps'];   /* muscles to go easy on: marked in the library, last in swap suggestions */
  C.gymDefaults.view = 'one';         /* one exercise at a time, or 'list' */
  C.gymDefaults.nudge = 0;            /* minutes before a gentle nudge to move while the page is open; 0 = off */

  /* ================= the program ================= */
  C.program = {
    name: 'Stand tall',
    blurb: 'Six sessions that take turns and never run out. Posture first, then hips, then strength and spring. You only ever do the next one.',
    about: [
      ['What it is built for', 'Undoing a lot of sitting. Every session pulls more than it pushes, opens the front of the hips, wakes up the glutes and trains your middle to hold you up. Over the six you also squat, hinge, lunge, carry, twist, jump, hang and skip.'],
      ['Easy on the elbows', 'Nothing here presses, pushes, dips or straightens the elbow against a weight. The chest gets flys, the shoulders get raises, the arms get pulling and curls.'],
      ['How heavy', 'Pick a weight that leaves about two good reps in the tank. When you reach the top number on every set, go up a little next time. Grove tells you when.'],
      ['If something is sore', 'A mild ache that settles by the next morning is usually fine. If it climbs past about 3 out of 10, or is worse the next day, use less weight, make the movement smaller or swap it with the ⋯ button.'],
      ['How often', 'Any number a week works. Two or three is plenty to start standing differently. A day between sessions helps, but nothing breaks if you skip it or miss a fortnight.'],
      ['What it is not', 'It is a general program, not treatment. For pain that hangs around, a physio can check it and show you how to load it again bit by bit, which is usually what settles a sore tendon.']
    ]
  };
  var kit = { bodyweight: '', dumbbell: 'dumbbells', barbell: 'barbell', kettlebell: 'kettlebell', bar: 'bar', band: 'band', cardio: 'rope', cable: 'home gym cable', machine: 'home gym', other: 'foam roll or rolled towel' };
  var byId = {}; C.lifts.forEach(function (l) { byId[l.id] = l; });
  function session(id, name, focus, rows) {
    return { id: id, name: name, focus: focus, minutes: 40, program: true, exercises: rows.map(function (r) {
      var l = byId[r[0]], o = { k: r[0], name: l.name, kit: kit[l.eq] || '', sets: r[1], part: r[2], rest: r[3] || 0 };
      if (r[4]) o.ss = 1;
      return o;
    }) };
  }
  var program = [
    session('tall-1', 'Tall back', 'Upper back, hips and a strong middle', [
      ['cat-cow', '1 × 8', 'warm'], ['open-book', '1 × 8 each side', 'warm'], ['hip-flexor-stretch', '2 × 40 seconds, one each side', 'warm'], ['band-pull-apart', '1 × 15', 'warm'],
      ['goblet-squat', '3 × 8 to 12', 'main', 60, 'ss'], ['one-arm-row', '3 × 8 to 12 each side', 'main', 60],
      ['dumbbell-glute-bridge', '3 × 10 to 15', 'main', 60, 'ss'], ['face-pull', '3 × 12 to 15', 'main', 60],
      ['farmers-carry', '3 × 40 seconds', 'main', 45, 'ss'], ['dead-bug', '3 × 8 each side', 'main', 45],
      ['doorway-stretch', '1 × 45 seconds', 'end'], ['couch-stretch', '2 × 45 seconds, one each side', 'end']]),
    session('tall-2', 'Swing and pull', 'Back of the body, grip and quick feet', [
      ['leg-swings', '1 × 10 each side', 'warm'], ['ankle-rocks', '1 × 10 each side', 'warm'], ['wall-angels', '1 × 10', 'warm'], ['skipping', '1 × 60 seconds', 'warm'],
      ['kettlebell-swing', '3 × 12 to 15', 'main', 60, 'ss'], ['side-plank', '3 × 25 seconds each side', 'main', 60],
      ['romanian-deadlift', '3 × 8 to 10', 'main', 75, 'ss'], ['pull-ups', '3 × 4 to 8', 'main', 75],
      ['skater-hops', '3 × 6 each side', 'main', 60, 'ss'], ['prone-y', '3 × 8 to 12', 'main', 60],
      ['hamstring-stretch', '2 × 40 seconds, one each side', 'end'], ['childs-pose', '1 × 60 seconds', 'end']]),
    session('tall-3', 'One leg at a time', 'Hips, shoulders and balance', [
      ['hip-switches', '1 × 8 each side', 'warm'], ['deep-squat-hold', '1 × 40 seconds', 'warm'], ['band-side-steps', '1 × 12 each side', 'warm'], ['chin-tucks', '1 × 10', 'warm'],
      ['reverse-lunge', '3 × 8 to 10 each side', 'main', 60, 'ss'], ['seated-cable-row', '3 × 10 to 12', 'main', 60],
      ['lateral-lunge', '3 × 6 to 8 each side', 'main', 60, 'ss'], ['lateral-raise', '3 × 10 to 15', 'main', 60],
      ['suitcase-carry', '3 × 30 seconds each side', 'main', 45, 'ss'], ['cable-twist', '3 × 10 each side', 'main', 45],
      ['figure-four-stretch', '2 × 40 seconds, one each side', 'end'], ['doorway-stretch', '1 × 45 seconds', 'end']]),
    session('tall-4', 'Lift and lengthen', 'Your strongest pull, then chest and hamstrings', [
      ['open-book', '1 × 8 each side', 'warm'], ['cat-cow', '1 × 8', 'warm'], ['hip-flexor-stretch', '2 × 40 seconds, one each side', 'warm'], ['leg-swings', '1 × 10 each side', 'warm'],
      ['deadlift', '3 × 5 to 6', 'main', 90, 'ss'], ['plank-push-away', '3 × 8 to 12', 'main', 90],
      ['lat-pulldown', '3 × 8 to 12', 'main', 60, 'ss'], ['leg-curl', '3 × 10 to 12', 'main', 60],
      ['fly-machine', '3 × 10 to 15', 'main', 60, 'ss'], ['calf-raise', '3 × 12 to 15', 'main', 60],
      ['thoracic-extension', '1 × 8', 'end'], ['couch-stretch', '2 × 45 seconds, one each side', 'end']]),
    session('tall-5', 'Spring and climb', 'Jumping, hanging and hip power', [
      ['leg-swings', '1 × 10 each side', 'warm'], ['lunge-reach', '1 × 6 each side', 'warm'], ['ankle-rocks', '1 × 10 each side', 'warm'], ['band-pull-apart', '1 × 15', 'warm'],
      ['squat-jump', '3 × 5', 'main', 60, 'ss'], ['scapular-pull-ups', '3 × 6 to 10', 'main', 60],
      ['split-squat', '3 × 8 to 10 each side', 'main', 75, 'ss'], ['rear-delt-fly', '3 × 10 to 15', 'main', 75],
      ['single-leg-deadlift', '3 × 8 each side', 'main', 60, 'ss'], ['hanging-knee-raise', '3 × 6 to 10', 'main', 60],
      ['skipping', '4 × 40 seconds', 'end', 30], ['childs-pose', '1 × 60 seconds', 'end']]),
    session('tall-6', 'Open hips', 'The long reset for a sitting body', [
      ['cat-cow', '1 × 8', 'warm'], ['hip-switches', '1 × 8 each side', 'warm'], ['adductor-rock', '1 × 8 each side', 'warm'], ['wall-angels', '1 × 10', 'warm'],
      ['cossack-squat', '3 × 5 to 8 each side', 'main', 60, 'ss'], ['seated-cable-row', '3 × 10 to 12', 'main', 60],
      ['single-leg-bridge', '3 × 8 to 12 each side', 'main', 60, 'ss'], ['biceps-curl', '3 × 10 to 12', 'main', 60],
      ['band-march', '3 × 8 each side', 'main', 45, 'ss'], ['side-plank', '3 × 25 seconds each side', 'main', 45],
      ['couch-stretch', '2 × 60 seconds, one each side', 'end'], ['figure-four-stretch', '2 × 45 seconds, one each side', 'end'], ['thoracic-extension', '1 × 8', 'end']])
  ];
  /* the first two sessions Grove came with stay in the list, out of the rotation */
  C.workouts.plans.forEach(function (p) { p.turn = false; });
  C.workouts.plans = program.concat(C.workouts.plans);
  C.workouts.minimum = { name: '10-minute minimum', text: 'Two rounds, no rest between moves: 10 goblet squats, 10 rows each side, 15 kettlebell swings, 15 band pull-aparts.' };
  C.quickEx = [['goblet-squat', 2, 10], ['one-arm-row', 2, 10], ['kettlebell-swing', 2, 15], ['band-pull-apart', 2, 15]];

  /* ================= how to do them =================
     steps separated by / then  ~ easier  and  ^ harder */
  var H = {
    'cat-cow': 'Hands under shoulders, knees under hips./Breathe out and push your back up to the ceiling, chin to chest./Breathe in and let your belly sink while your chest lifts.~Smaller movements, or forearms on a chair.',
    'open-book': 'Lie on your side, knees bent up to hip height and stacked, arms straight out in front./Lift the top arm and open it across to the other side./Breathe out at the end, then close the book.~Put a pillow between your knees.',
    'thoracic-extension': 'Roll or tightly rolled towel across your upper back, hands behind your head./Let your upper back bend over the roll as you breathe out./Come back up, then shift the roll a little higher.~Skip the roll and do open books instead.',
    'wall-angels': 'Back, head and hips against a wall, feet a small step out./Elbows bent, backs of your hands towards the wall./Slide your arms up as far as they go without your back arching, then down.~Do it lying on the floor.^Hold a light band between your hands.',
    'chin-tucks': 'Sit or stand tall and look straight ahead./Slide your whole head straight back, eyes level./Hold two seconds, then let go.~Do it lying down, pressing into a pillow.^Press back gently into your own hand.',
    'doorway-stretch': 'Forearms on the door frame, elbows about shoulder height./Step one foot through and lean until your chest opens./Stand tall and breathe. No pain in the front of the shoulder.~Lower your elbows.',
    'hip-flexor-stretch': 'Kneel on one knee, other foot in front, something soft under the knee./Squeeze the glute of the kneeling leg and tuck your hips under./Shift forward a few centimetres and reach that arm up.~Hold a chair.^Lean slightly away from the kneeling side.',
    'couch-stretch': 'Kneel in front of the couch, one shin up against it, foot on the seat./Put the other foot flat in front./Squeeze your glute and slowly bring your body upright.~Move the knee further from the couch.^Reach both arms up.',
    'hip-switches': 'Sit with your knees bent and feet wide, hands behind you./Drop both knees to one side./Lift them through the middle and over to the other side.~Lean back more on your hands.^Take your hands off the floor.',
    'adductor-rock': 'Stand with feet very wide, toes forward./Sit your weight into one hip, that knee bending./Slide across to the other side without standing up.~Stay higher.^Go lower and slower.',
    'leg-swings': 'Stand tall on one leg, holding a wall if you like./Swing the other leg forward and back like a pendulum./Let it get a little bigger each time.~Smaller swings, hand on a wall.',
    'ankle-rocks': 'One foot a hand’s width from a wall, other foot back./Push your front knee towards the wall with the heel down./Come back and repeat.~Move the foot closer.^Move the foot further away.',
    'deep-squat-hold': 'Feet a little wider than your hips, toes slightly out./Sit right down between your knees, elbows inside them./Lift your chest and breathe.~Heels on a book, or hold a door frame.^Reach one arm up at a time.',
    'lunge-reach': 'Step into a long lunge, back knee just off the floor./Squeeze the back glute and reach both arms up./Come back and change legs.~Rest the back knee down.^Lean to the front-leg side as you reach.',
    'figure-four-stretch': 'Lie on your back, knees bent, one ankle on the other knee./Hold behind the bottom thigh and draw it towards you./Keep your head and tailbone down.~Leave the foot on the floor and just press the knee away.',
    'hamstring-stretch': 'One heel forward on the floor, toes up, other knee soft./Push your hips back with a flat back./Stop when the back of the thigh pulls gently.~Bend the front knee a little.^Heel on a low step.',
    'childs-pose': 'Kneel, big toes together, knees apart./Sit back to your heels and reach your arms forward./Send your breath into your lower back.~A pillow under your chest.',
    'lying-breathing': 'Lie down with your calves on a chair or the couch./One hand on your belly./In for four, out for six. Let the floor hold you.',
    'standing-twist': 'Feet hip width, arms crossed in front or held wide./Turn your chest one way while your hips face forward./Then the other way, smooth and easy.',
    'side-bend': 'Feet hip width, one arm up./Reach up first, then over to the side./Keep both feet heavy and change sides.',
    'shoulder-rolls': 'Lift your shoulders towards your ears./Roll them back and squeeze./Let them drop all the way.',
    'march': 'Stand tall and lift one knee to hip height./Swing the other arm./Quick or slow, your choice.^Pause for a second at the top of each step.',
    'sit-to-stand': 'Sit near the front of a chair, feet under your knees./Lean forward and stand without using your hands./Sit back down slowly.~Use a higher seat.^Take three seconds on the way down.',
    'balance': 'Stand on one foot, other knee up./Press your big toe and heel into the floor./Keep your hips level and breathe.~One finger on a wall.^Turn your head slowly, or close your eyes.',
    'walk': 'Out the door, or laps of the house./Look at the horizon, let your arms swing./Any pace counts.',
    'bird-dog': 'Hands under shoulders, knees under hips./Reach one arm forward and the opposite leg back./Pause, then swap without your hips rocking.~Only move the leg.',

    'band-pull-apart': 'Hold a light band in front of you at shoulder height, elbows soft./Pull it apart until it touches your chest, shoulder blades together./Take two seconds to come back.~A lighter band, or hands wider.^Pause for two seconds at your chest.',
    'face-pull': 'Cable at face height. A band over the bar works too./Pull towards your forehead with your elbows high and wide./Finish with your hands beside your ears, then return slowly.~Less weight and a longer pause.^Pause for two seconds at your face.',
    'one-arm-row': 'One hand on a chair or couch, back flat like a table./Pull the dumbbell to your hip, elbow close to your side./Lower it until your shoulder blade stretches forward.~Use a band.^Pause at the top, lower for three seconds.',
    'seated-cable-row': 'Sit tall on the floor or seat, knees soft, low cable./Start by drawing your shoulder blades back, then pull to your belly./Let your arms go long again without slumping.~Less weight.^Pause for two seconds each time.',
    'lat-pulldown': 'Hands a little wider than your shoulders, sit tall./Pull your shoulder blades down first, then bring the bar to your collarbone./Let it up slowly until your arms are long.~Less weight.^Let it up for three seconds.',
    'pull-ups': 'Hang from the bar, hands just outside your shoulders./Pull your shoulders down, then your chest towards the bar./Come down slowly all the way.~Loop a band under your feet, or step up and only do the slow way down.^Pause with your chin over the bar.',
    'scapular-pull-ups': 'Hang from the bar with straight arms./Without bending your elbows, pull your shoulders down away from your ears./Pause, then sink back into the hang.~Keep your toes on a chair.^Hold the top for five seconds.',
    'dead-hang': 'Hold the bar and let your body hang long./Keep a little tension in your shoulders./Breathe slowly and step down before your grip goes.~Keep your toes on a chair.',
    'prone-y': 'Lie face down, arms overhead in a Y, thumbs up./Lift your arms a few centimetres from your shoulder blades./Keep your neck long and lower slowly.~One arm at a time.^Hold each one for three seconds.',
    'rear-delt-fly': 'Light dumbbells. Push your hips back until your chest faces the floor./Open your arms out wide with soft elbows./Squeeze the back of your shoulders and lower slowly.~Sit on a chair and lean over your knees.^Pause at the top.',
    'lateral-raise': 'Light dumbbells by your sides, soft elbows./Raise them out to shoulder height, leading with your elbows./Lower for three seconds.~One arm at a time, lighter.^Pause at the top.',
    'plank-push-away': 'Forearm plank, body in one line./Let your chest sink a little between your shoulder blades./Push the floor away until your upper back rounds.~Knees on the floor.^Hold each push for three seconds.',
    'farmers-carry': 'A heavy dumbbell in each hand, arms long./Stand as tall as you can, ribs over hips./Walk slowly. Up and down the room is fine.~Lighter, or march on the spot.^Go heavier or slower.',
    'suitcase-carry': 'Kettlebell in one hand, arm long./Walk without leaning either way./Do one side, then the other.~Lighter, or stand still.^Go heavier.',

    'goblet-squat': 'Hold the kettlebell against your chest, elbows tucked in./Sit down between your hips, knees following your toes./Push the whole foot into the floor to stand.~Squat to a chair.^Take three seconds down and pause at the bottom.',
    'bodyweight-squat': 'Feet hip width, arms forward for balance./Sit back and down as far as is comfortable./Push the floor away to stand.~Squat to a chair.^Pause at the bottom.',
    'romanian-deadlift': 'Stand with the bar against your thighs, knees soft./Push your hips straight back, bar sliding down your legs, back flat./Stop when your hamstrings are tight, then drive your hips forward.~Use dumbbells.^Lower for three seconds.',
    'deadlift': 'Bar over the middle of your feet, shins close./Grip it, chest up, back flat, arms long like ropes./Push the floor away and stand tall. Lower it the same way.~Raise the bar on books, or use the kettlebell.^Add weight before you add reps.',
    'kettlebell-swing': 'Hinge and hike the bell back between your legs./Snap your hips forward. The bell floats to chest height by itself./Let it fall and hinge again. Arms stay long and loose.~Kettlebell deadlifts.^Make each snap sharper.',
    'reverse-lunge': 'Stand tall, dumbbells by your sides./Step one foot back and lower until the knee is just off the floor./Push through the front foot to stand.~No weights, hand on a wall.^Step back off a low step.',
    'split-squat': 'Back foot on a chair or couch, front foot well forward./Drop straight down, front heel heavy./Push up through the front foot.~Both feet on the floor.^Hold heavier dumbbells.',
    'lateral-lunge': 'Feet wide, kettlebell at your chest./Sit into one hip, that knee over its toes, other leg straight./Push back to the middle. Do one side, then the other.~No weight, smaller step.^Pause at the bottom.',
    'cossack-squat': 'Feet very wide./Sink into one side, the other leg straight with its toes up./Come through the middle to the other side.~Hold a door frame, stay higher.^Hold the kettlebell at your chest.',
    'single-leg-deadlift': 'Dumbbells hanging, weight on one leg, knee soft./Tip forward as the other leg goes back, hips level./Squeeze your glute to stand back up.~Keep your back toes on the floor.^Pause at the bottom.',
    'dumbbell-glute-bridge': 'On your back, knees bent, dumbbell across your hips./Tuck your hips under and lift until your body is a straight line./Squeeze for two seconds, lower slowly.~No weight.^Shoulders up on the couch.',
    'glute-bridge': 'On your back, knees bent, feet close./Tuck your hips under and lift./Squeeze at the top, lower slowly.^One leg at a time.',
    'single-leg-bridge': 'On your back, one foot down, the other leg out straight./Lift your hips, keeping them level./Pause at the top, lower slowly.~Both feet down.^Foot on a low step.',
    'band-side-steps': 'Band just above your knees, hips back a little./Step out to the side against the band./Follow slowly with the other foot, feet never touching.~Lighter band.^Band around your ankles.',
    'band-march': 'Loop a band around both feet and stand tall./Pull one knee up past hip height without leaning back./Hold for two seconds, lower slowly. One side, then the other.~No band, just hold the knee up.^Hold each one for five seconds.',
    'calf-raise': 'Stand with the balls of your feet on a step or the floor./Rise as high as you can and pause./Lower all the way.~Two feet on the floor.^One leg at a time.',
    'leg-curl': 'Stand or sit at your home gym with the pad behind your ankle./Bend your knee to bring your heel towards you./Let it back over three seconds.~Less weight.^Pause at the top.',

    'dead-bug': 'On your back, arms up, knees over your hips./Press your lower back into the floor./Reach one leg and the opposite arm away, then swap.~Only move your legs.^Hold each reach for three seconds.',
    'side-plank': 'On one forearm, elbow under your shoulder, feet stacked./Lift your hips until you are one straight line./Breathe. Then the other side.~Knees bent on the floor.^Lift the top leg.',
    'plank': 'Elbows under your shoulders, legs long./Squeeze your glutes and tuck your hips./Keep breathing.~Knees down.',
    'cable-twist': 'Stand side-on to the cable at chest height, both hands on the handle./Keep your arms long and turn your chest away from it./Return slowly. One side, then the other.~Use a band.^Step further away.',
    'hanging-knee-raise': 'Hang from the bar, shoulders pulled down./Curl your knees up towards your chest./Lower slowly with no swinging.~Lie down and bring your knees in.^Straighten your legs.',
    'fly-machine': 'Sit tall, shoulder blades back, arms open with soft elbows./Bring your arms together in front of your chest./Open slowly until you feel a stretch.~Less weight, smaller range.^Pause with your hands together.',
    'biceps-curl': 'Stand tall, elbows by your sides./Curl the weights up without swinging./Lower for three seconds.~One arm at a time.^Pause halfway down.',
    'skipping': 'Elbows in, turn the rope from your wrists./Small hops on the balls of your feet./Trip, smile, start again.~Hop without the rope, or step over it.^High knees or double hops.',
    'squat-jump': 'Sit into a quarter squat, arms back./Jump as tall as you can./Land quietly with soft knees and reset each time.~Rise fast onto your toes without leaving the floor.^Jump up onto something sturdy.',
    'skater-hops': 'Stand on one leg, knee soft./Hop sideways to the other leg./Land, hold it still for a second, then hop back.~Step instead of hopping.^Hop further.'
  };
  C.how = {};
  Object.keys(H).forEach(function (k) {
    var hard = H[k].split('^'), easy = hard[0].split('~');
    C.how[k] = { steps: easy[0].split('/'), easier: easy[1] || '', harder: hard[1] || '' };
  });

  /* ================= movement breaks ================= */
  C.breaks = [
    { id: 'desk', name: 'Desk reset', blurb: 'Neck, shoulders and hips, without leaving the room.', icon: 'people', moves: [['chin-tucks', 25], ['shoulder-rolls', 20], ['wall-angels', 35], ['standing-twist', 30], ['hip-flexor-stretch', 30, 'left'], ['hip-flexor-stretch', 30, 'right'], ['sit-to-stand', 30]] },
    { id: 'legs', name: 'Wake up your legs', blurb: 'Gets the blood moving after a long sit.', icon: 'pulse', moves: [['march', 40], ['bodyweight-squat', 35], ['calf-raise', 35], ['leg-swings', 20, 'left'], ['leg-swings', 20, 'right'], ['march', 30]] },
    { id: 'hips', name: 'Open your hips', blurb: 'The opposite of a chair.', icon: 'sprout', moves: [['hip-switches', 40], ['hip-flexor-stretch', 40, 'left'], ['hip-flexor-stretch', 40, 'right'], ['glute-bridge', 40], ['deep-squat-hold', 40]] },
    { id: 'air', name: 'Five minutes outside', blurb: 'Walk to the corner and back. That is the whole thing.', icon: 'sun', moves: [['walk', 300]] },
    { id: 'back', name: 'Long back', blurb: 'For when you notice you are folded over.', icon: 'tree', moves: [['cat-cow', 40], ['open-book', 35, 'left'], ['open-book', 35, 'right'], ['side-bend', 30], ['doorway-stretch', 40], ['dead-hang', 20]] },
    { id: 'spring', name: 'Spring in your feet', blurb: 'A bouncy few minutes and some balance.', icon: 'star', moves: [['ankle-rocks', 20, 'left'], ['ankle-rocks', 20, 'right'], ['calf-raise', 30], ['skipping', 40], ['balance', 25, 'left'], ['balance', 25, 'right']] },
    { id: 'unwind', name: 'Wind down', blurb: 'Slow stretches before bed.', icon: 'moon', moves: [['childs-pose', 50], ['couch-stretch', 50, 'left'], ['couch-stretch', 50, 'right'], ['figure-four-stretch', 45, 'left'], ['figure-four-stretch', 45, 'right'], ['lying-breathing', 90]] }
  ];
  C.breakMax = 6;        /* breaks that earn XP in one day */
  C.xp.breakDone = 5;    /* a movement break */
})();
