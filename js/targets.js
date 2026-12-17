/* Grove ready-made workouts: one short workout per thing to work on, each built around the one exercise that matters most for it.
   Content only; js/gym.js shows and runs them. Loads after program.js.

   C.targetGroups   the tabs, in order
   C.readyMade      { id, group, name, blurb, mins, why: why the first exercise is the one to keep, ex: [[exercise id, sets, rest in seconds]] }
                    The first exercise is the key one ("If you only do one"). Keep it that way round.
   New exercises here follow the same rules as js/exercises.js: never change an id. */
(function () {
  'use strict';
  var C = LD.config;

  /* id | name | equipment | type | main muscles | helping muscles | cue | what it is for, when no muscle on the picture fits */
  [
    'neck-nod-lift|Lying neck nod and lift|bodyweight|b|||Nod first, then lift your head just off the floor.|Neck, deep front muscles',
    'neck-press|Neck press into hand|bodyweight|t|||Push gently. Your head does not move.|Neck, all sides',
    'neck-side-stretch|Side of the neck stretch|bodyweight|t|||Ear towards shoulder. Let the other shoulder hang heavy.|Neck and top of the shoulders',
    'band-external-rotation|Band rotate out|band|b|rear|upperback|Elbows glued to your sides, hands move apart.',
    'side-leg-raise|Side-lying leg raise|bodyweight|b|abductors|glutes|Lead with your heel, toes a little down.',
    'step-down|Slow step-down|bodyweight|b|quads,glutes|abductors|Knee stays over your middle toes. Three seconds down.',
    'single-leg-calf-raise|One-leg calf raise|bodyweight|b|calves||All the way up, pause, slow all the way down.',
    'bent-knee-calf-raise|Bent-knee calf raise|bodyweight|b|calves|quads|Knees stay bent the whole time.',
    'toe-raises|Toe raises on a wall|bodyweight|b|||Back on a wall, pull your toes up to your shins.|Shins and front of the ankles',
    'short-foot|Short foot|bodyweight|b|||Draw the ball of your foot towards your heel. Toes stay long.|Arches of the feet',
    'curl-up|Small curl-up|bodyweight|b|abs||Hands under your lower back. Head and shoulders lift as one.',
    'broad-jump|Standing long jump|bodyweight|b|glutes,quads|hams,calves|Swing, jump, and stick the landing for two seconds.',
    'pogo-hops|Pogo hops|bodyweight|t|calves|quads|Stiff ankles, quick quiet bounces.',
    'high-knees|High knees|bodyweight|t|quads|calves,abs|Tall body, quick light feet.'
  ].forEach(function (x) {
    var p = x.split('|'), list = function (s) { return s ? s.split(',') : []; }, o = { id: p[0], name: p[1], eq: p[2], type: p[3], m: list(p[4]), h: list(p[5]), tip: p[6] };
    if (p[7]) o.area = p[7];
    C.lifts.push(o);
  });

  /* steps separated by / then  ~ easier  and  ^ harder */
  var H = {
    'neck-nod-lift': 'Lie on your back, knees bent, eyes on the ceiling./Nod your chin gently, as if saying a small yes./Keep the nod and lift your head two centimetres. Hold two seconds, then lower.~Only do the nod, without lifting.^Hold each lift for ten seconds.',
    'neck-press': 'Sit or stand tall, chin slightly tucked./Put your palm on the side of your head and press your head into it. Nothing moves./Hold about 10 seconds, then change: one side, the other side, forehead, back of the head.~Press more softly.^Press a little harder and breathe slowly.',
    'neck-side-stretch': 'Sit tall and tip one ear towards your shoulder./Rest that hand on your head. Only its weight, no pulling./Let the other shoulder sink and breathe.~No hand, just the tilt.^Reach the free hand down towards the floor.',
    'band-external-rotation': 'Hold a light band, elbows bent and touching your sides./Turn your hands outwards, squeezing your shoulder blades together./Come back slowly. Your elbows never leave your sides.~A lighter band, or no band.^Pause for three seconds when it is wide.',
    'side-leg-raise': 'Lie on your side, bottom knee bent if you like, top leg straight and in line with your body./Lift the top leg, heel first, without rolling back./Pause, then lower for three seconds. Then the other side.~Bend the top knee.^Band above your knees.',
    'step-down': 'Stand on a step on one leg, the other foot hanging in front or beside it./Sit back and bend slowly until the heel taps the floor./Push through the standing foot to come up. One side, then the other.~A lower step, hand on a wall.^A higher step.',
    'single-leg-calf-raise': 'Stand on one foot, on a step if you have one, fingers on a wall./Rise as high as you can and pause for a second./Lower for three seconds, heel below the step. Then the other side.~Both feet up, one foot down.^Hold a dumbbell.',
    'bent-knee-calf-raise': 'Stand with both knees bent, fingers on a wall./Rise onto the balls of your feet without straightening your knees./Lower slowly.~Do it sitting on a chair.^One leg at a time.',
    'toe-raises': 'Lean your back on a wall, feet a small step in front./Pull your toes and the front of your feet up as high as they go./Lower slowly without dropping them.~Feet closer to the wall.^Feet further out, or one foot at a time.',
    'short-foot': 'Bare feet flat on the floor./Without curling your toes, pull the ball of your foot towards your heel so the arch lifts./Hold five seconds, then relax. One side, then the other.~Do it sitting down.^Do it standing on one leg.',
    'curl-up': 'Lie on your back, one knee bent, one leg straight, hands under your lower back./Brace, then lift your head and shoulders a few centimetres as one piece./Hold for a slow breath, then lower. Change legs halfway.~Only lift your head.^Hold for ten seconds, elbows off the floor.',
    'broad-jump': 'Feet hip width. Swing your arms back and sit into your hips./Jump forward as far as you can land well./Land softly, knees over toes, and stay still for two seconds. Walk back.~A small hop, same landing.^Two jumps in a row.',
    'pogo-hops': 'Stand tall, knees nearly straight./Bounce on the balls of your feet, pulling your toes up in the air./Quick and quiet, like a spring.~Fast heel raises without leaving the floor.^Small hops on one leg.',
    'high-knees': 'Stand tall and run on the spot./Knees to hip height, landing on the balls of your feet./Let your arms swing.~March instead.^Faster, not bigger.',
    'wall-sit': 'Back flat on a wall, feet a step out./Slide down until your thighs are nearly level./Press through your whole foot and breathe.~Stay higher up the wall.^Lift one heel at a time.',
    'hip-thrust': 'Shoulders on the edge of the couch, feet flat, bar or dumbbell across your hips./Tuck your chin and drive your hips up until your body is level./Squeeze for two seconds, lower slowly.~Glute bridges on the floor.^One leg at a time.',
    'copenhagen-plank': 'Lie on your side, top leg on a couch or chair, on your forearm./Lift your hips until you are one straight line./Breathe, then change sides.~Rest the top knee on the couch, not the foot.^Lift the bottom leg up to meet the top one.',
    'sliding-leg-curl': 'On your back, heels on a towel on a smooth floor, hips up./Slide your heels away slowly, hips staying high./Pull them back in.~Only do the slide out, then sit down.^One leg at a time.',
    'clamshell': 'Lie on your side, knees bent, band above your knees./Keep your feet together and open the top knee./Do not let your hips roll back. Lower slowly. Then the other side.~No band.^Lift your feet off the floor too.',
    'hammer-curl': 'Stand tall, thumbs pointing forward./Curl without moving your elbows./Lower for three seconds.~One arm at a time.^Pause halfway down.'
  };
  Object.keys(H).forEach(function (k) {
    if (C.how[k]) return;
    var hard = H[k].split('^'), easy = hard[0].split('~');
    C.how[k] = { steps: easy[0].split('/'), easier: easy[1] || '', harder: hard[1] || '' };
  });

  C.targetGroups = [
    { id: 'posture', name: 'Posture' },
    { id: 'support', name: 'Joints and support' },
    { id: 'strong', name: 'Strength' },
    { id: 'athletic', name: 'Athletic' }
  ];

  C.readyMade = [
    /* ---- posture ---- */
    { id: 't-neck', group: 'posture', name: 'Neck', blurb: 'For a head that drifts forward over a screen.', mins: 8, why: 'It trains the exact movement that brings your head back over your shoulders.',
      ex: [['chin-tucks', '3 × 10', 30], ['neck-nod-lift', '3 × 8', 45], ['neck-press', '2 × 40 seconds', 30], ['neck-side-stretch', '2 × 30 seconds, one each side', 0]] },
    { id: 't-shoulders', group: 'posture', name: 'Rounded shoulders', blurb: 'Pulls your shoulders back and opens the front.', mins: 12, why: 'It works the back of the shoulders and between the shoulder blades in one go.',
      ex: [['face-pull', '3 × 12 to 15', 60], ['band-pull-apart', '3 × 15', 45], ['prone-y', '2 × 10', 45], ['doorway-stretch', '2 × 40 seconds', 15]] },
    { id: 't-upperback', group: 'posture', name: 'Stiff upper back', blurb: 'Helps you sit and stand straight without forcing it.', mins: 8, why: 'It bends your upper back the opposite way to a desk.',
      ex: [['thoracic-extension', '3 × 8', 30], ['open-book', '2 × 8 each side', 15], ['cat-cow', '2 × 8', 15], ['wall-angels', '2 × 10', 30]] },
    { id: 't-hipflex', group: 'posture', name: 'Tight hips from sitting', blurb: 'Opens the front of the hips, then makes them strong there.', mins: 12, why: 'It lengthens the muscle that sitting keeps short, with the glute switched on.',
      ex: [['hip-flexor-stretch', '4 × 40 seconds, one each side', 0], ['glute-bridge', '3 × 12', 30], ['band-march', '3 × 8 each side', 45], ['couch-stretch', '2 × 45 seconds, one each side', 0]] },
    { id: 't-tall', group: 'posture', name: 'A middle that holds you up', blurb: 'The deep trunk muscles, not a six-pack workout.', mins: 12, why: 'It teaches your middle to stay still while your arms and legs move.',
      ex: [['dead-bug', '3 × 8 each side', 45], ['side-plank', '3 × 25 seconds each side', 45], ['suitcase-carry', '3 × 30 seconds each side', 45]] },

    /* ---- joints and support ---- */
    { id: 't-hips', group: 'support', name: 'Hip health', blurb: 'Strong all the way around, and free to turn.', mins: 14, why: 'The side of the hip keeps you level every time you stand on one leg.',
      ex: [['side-leg-raise', '3 × 12 each side', 30], ['hip-switches', '2 × 8 each side', 15], ['single-leg-deadlift', '3 × 8 each side', 60], ['copenhagen-plank', '2 × 15 seconds each side', 45], ['figure-four-stretch', '2 × 40 seconds, one each side', 0]] },
    { id: 't-ankles', group: 'support', name: 'Ankle strength', blurb: 'Calves, shins and a better bend.', mins: 12, why: 'Calf strength on one leg is what carries every step, jump and landing.',
      ex: [['single-leg-calf-raise', '3 × 10 each side', 45], ['toe-raises', '3 × 15', 30], ['bent-knee-calf-raise', '3 × 12', 45], ['ankle-rocks', '2 × 10 each side', 15]] },
    { id: 't-feet', group: 'support', name: 'Feet and balance', blurb: 'Best done barefoot.', mins: 8, why: 'Standing on one leg trains your feet, ankles and hips together.',
      ex: [['balance', '4 × 30 seconds, one each side', 0], ['short-foot', '2 × 8 each side', 15], ['toe-raises', '2 × 15', 30], ['single-leg-calf-raise', '2 × 8 each side', 30]] },
    { id: 't-knees', group: 'support', name: 'Knee support', blurb: 'Thighs and hips that keep the knee on track.', mins: 14, why: 'Lowering slowly on one leg builds control right where knees need it.',
      ex: [['step-down', '3 × 8 each side', 60], ['wall-sit', '3 × 30 seconds', 45], ['sliding-leg-curl', '3 × 6 to 10', 60], ['band-side-steps', '2 × 12 each side', 30]] },
    { id: 't-lowback', group: 'support', name: 'Lower back support', blurb: 'Steady and gentle. Nothing heavy.', mins: 10, why: 'It works the muscles along your spine with very little load on it.',
      ex: [['bird-dog', '3 × 8 each side', 30], ['side-plank', '3 × 20 seconds each side', 30], ['curl-up', '3 × 8', 30], ['childs-pose', '1 × 60 seconds', 0]] },
    { id: 't-blades', group: 'support', name: 'Shoulder support', blurb: 'The small muscles that keep the shoulder centred.', mins: 10, why: 'It trains the rotator cuff with your elbow resting at your side.',
      ex: [['band-external-rotation', '3 × 12 to 15', 45], ['scapular-pull-ups', '3 × 6 to 10', 60], ['prone-y', '2 × 10', 45], ['dead-hang', '2 × 20 seconds', 45]] },

    /* ---- strength ---- */
    { id: 't-legs', group: 'strong', name: 'Strong legs', blurb: 'Squat, then one leg at a time.', mins: 15, why: 'Legs, glutes and trunk in one move, and the weight in front keeps you upright.',
      ex: [['goblet-squat', '4 × 8 to 12', 75], ['split-squat', '3 × 8 to 10 each side', 75], ['calf-raise', '2 × 15', 45]] },
    { id: 't-glutes', group: 'strong', name: 'Strong glutes and hamstrings', blurb: 'The back of you, which sitting switches off.', mins: 15, why: 'It loads the hip hinge, the pattern behind lifting, running and jumping.',
      ex: [['romanian-deadlift', '4 × 8 to 10', 90], ['hip-thrust', '3 × 10 to 12', 75], ['sliding-leg-curl', '2 × 8', 60]] },
    { id: 't-pull', group: 'strong', name: 'Strong back', blurb: 'Pull up, pull in, open out.', mins: 15, why: 'Nothing else works as much of your back at once. A band under your feet makes it easier.',
      ex: [['pull-ups', '4 × 4 to 8', 90], ['one-arm-row', '3 × 8 to 12 each side', 60], ['rear-delt-fly', '2 × 12 to 15', 45]] },
    { id: 't-grip', group: 'strong', name: 'Grip and forearms', blurb: 'Carry, hang, curl.', mins: 10, why: 'Grip, shoulders, trunk and posture, all while walking.',
      ex: [['farmers-carry', '4 × 40 seconds', 60], ['dead-hang', '3 × 25 seconds', 60], ['hammer-curl', '2 × 10 to 12', 45]] },

    /* ---- athletic ---- */
    { id: 't-jump', group: 'athletic', name: 'Jump and land', blurb: 'Power up, quiet down. Stop while it still feels quick.', mins: 12, why: 'Jumping as high as you can is the simplest way to train fast legs.',
      ex: [['squat-jump', '4 × 4', 75], ['broad-jump', '3 × 3', 75], ['skater-hops', '3 × 5 each side', 60]] },
    { id: 't-feetfast', group: 'athletic', name: 'Quick, springy feet', blurb: 'For running, changing direction and feeling light.', mins: 10, why: 'It teaches your ankles to act like springs.',
      ex: [['pogo-hops', '4 × 20 seconds', 45], ['skipping', '4 × 40 seconds', 30], ['high-knees', '3 × 20 seconds', 40]] },
    { id: 't-hippower', group: 'athletic', name: 'Hip power', blurb: 'Where speed comes from.', mins: 12, why: 'A fast hip snap that also gets your heart going.',
      ex: [['kettlebell-swing', '5 × 12', 60], ['broad-jump', '3 × 3', 75], ['lateral-lunge', '2 × 8 each side', 45]] },
    { id: 't-turn', group: 'athletic', name: 'Turning power', blurb: 'For throwing, swinging and every change of direction.', mins: 10, why: 'It links your hips and chest, with long arms the whole way.',
      ex: [['cable-twist', '3 × 10 each side', 60], ['suitcase-carry', '3 × 30 seconds each side', 45], ['open-book', '1 × 8 each side', 0]] }
  ];

  /* the running workout: each can be changed in the Timers panel or in Settings */
  /* jumps are about speed, so they are never asked how close to failure they were */
  C.noFail = ['squat-jump', 'broad-jump', 'skater-hops'];
  var g = C.gymDefaults;
  g.flow = true;        /* when a rest ends, the next set starts timing by itself; false waits for a tap */
  g.gap = 10;           /* seconds to get set up when there is no rest before the next set */
  g.hold = true;        /* timed sets finish by themselves at their target */
  g.restAll = 150;      /* seconds of rest after every proper set, or '' to follow each exercise */
  g.rest = 150;
  g.warmRest = 15;      /* the gap after a warm-up or a stretch */
  g.turns = false;      /* paired exercises: back to back, or (off) all the sets of one and then the other */
  g.restBy = {};        /* exercise id -> its own rest, in seconds */
  g.secsBy = {};        /* exercise id -> how long its timed sets are */
  g.count = true;       /* three short beeps before a timer ends */
  g.fail = true;        /* ask how many reps were left after each set */
  g.snd = 'chime';
  g.vol = 'normal';
})();
