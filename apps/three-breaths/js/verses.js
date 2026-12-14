"use strict";
/* Verse bank. Every line was counted by hand: "five" lines have 5 English syllables, "seven" lines 7.
   Lines are written so any five + seven + feeling line reads as a poem. */

const PLACES = [
  {
    id: "maple", guide: "ren", name: "Maple Hill", season: "Autumn", accent: "#e8a25c",
    defaults: { time: "dusk", weather: "leaves", fog: 0 },
    peaksLabel: "Far mountains",
    setting: "a grassy hill with an old red maple and silver pampas grass, mountains beyond",
    greet: ["Sit with me. The hill is still warm, and nothing here is in a hurry.",
            "Ah, you came. The maple has been dropping leaves all afternoon. Sit."],
    subjects: {
      maple: { label: "The old maple", cam: [400, 470, 1.4],
        five: ["the old maple sways", "branches heavy, red", "leaves drift, unhurried", "red against the sky"],
        seven: ["the maple does not hurry", "red leaves gather at the roots", "old branches hold up the sky", "the maple has stood for years"] },
      grass: { label: "Silver grass", cam: [820, 760, 1.6],
        five: ["silver grass bows low", "the wind combs the field", "pampas, soft as breath", "a hush through the grass"],
        seven: ["the whole field leans into wind", "grass ripples like a calm sea", "each blade bends but does not break", "the wind writes on the meadow"] },
    },
  },
  {
    id: "bamboo", guide: "ren", name: "Bamboo Shrine", season: "Early summer", accent: "#9fceaa",
    defaults: { time: "day", weather: "rain", fog: 1 },
    peaksLabel: "Distant hills",
    setting: "a small shrine with a tall bamboo grove, a moss-covered stone lantern and an old red gate",
    greet: ["Listen. Everything here is already writing. We only have to copy it down.",
            "Come, sit by the lantern. The bamboo is talking to itself again."],
    subjects: {
      bamboo: { label: "Tall bamboo", cam: [330, 430, 1.4],
        five: ["tall bamboo, swaying", "green stalks creak and sway", "the grove bends, then lifts", "bamboo leaves whisper"],
        seven: ["hollow stalks that bend, not break", "the grove sways as one green breath", "light slides down each jointed stem", "the bamboo leans, then stands tall"] },
      lantern: { label: "Stone lantern", cam: [1110, 650, 1.7],
        five: ["a stone lantern glows", "moss on the old stone", "one small flame, steady", "warm light, old grey stone"],
        seven: ["the lantern keeps its small flame", "moss has grown where no one walks", "small warmth held inside the stone", "the old shrine asks for nothing"] },
      gate: { label: "The old gate", cam: [1360, 560, 1.6],
        five: ["a red gate, alone", "the gate stands open", "paint worn by the years", "beyond the old gate"],
        seven: ["nothing locked, and no one waits", "the gate asks me just to pause", "a doorway to the far hills", "old red paint, older silence"] },
    },
  },
  {
    id: "pine", guide: "ren", name: "Pine Lake", season: "Winter", accent: "#b4cbef",
    defaults: { time: "night", weather: "snow", fog: 0 },
    peaksLabel: "Snowy peaks",
    setting: "a frozen lake with an old snow-laden pine on the shore and snowy peaks beyond",
    greet: ["Cold air, clear mind. Sit close. There is enough light for both of us.",
            "Quiet today. Even the snow is careful where it lands."],
    subjects: {
      pine: { label: "The old pine", cam: [420, 500, 1.4],
        five: ["the pine holds its snow", "green beneath the white", "an old pine, bending", "needles dusted white"],
        seven: ["a branch lets its snow fall free", "the pine stays green through the cold", "roots hold fast beneath the frost", "stood here through a hundred snows"] },
      lake: { label: "The frozen lake", cam: [980, 660, 1.5],
        five: ["the lake, glass and still", "ice holds the whole sky", "a frozen mirror", "the lake falls silent"],
        seven: ["under ice, the water waits", "no ripple, no sound at all", "the lake keeps the whole sky still", "cold stillness from shore to shore"] },
    },
  },
  {
    id: "dunes", guide: "ronin", keepsTime: true, name: "Moon Dunes", season: "Dry season", accent: "#d8b98a",
    defaults: { time: "night", weather: "clear", fog: 0 },
    weathers: ["clear", "sand"],
    peaksLabel: "Far ridges",
    nightFive: ["the full moon rises", "moonlight on the sand", "the moon, white and still", "the moon, round and full"],
    setting: "deep sand dunes under a wide night sky, one dead tree on a crest, dark rock ridges far off",
    greet: ["Sit. The sand still holds the day's heat. Out here no one asks where you are going.",
            "You found me. Few do. The dunes move a little every night, and nobody minds.",
            "Sit down. Keep your voice low. The desert can hear a long way."],
    subjects: {
      dunes: { label: "The dunes", cam: [880, 640, 1.35],
        five: ["dune after dune, pale", "the sand lies in waves", "soft ridges of sand", "the dunes, grey and still"],
        seven: ["the wind moves a hill of sand", "each dune leans the way it's pushed", "the sand forgets every step", "pale crests and dark hollows rest"] },
      tree: { label: "The dead tree", cam: [1180, 560, 1.6],
        five: ["one tree, long since dead", "bare limbs on the crest", "a tree with no leaves", "the dry tree stands still"],
        seven: ["it stopped growing and stayed on", "bare branches hold up the stars", "no leaves left to lose at all", "the old tree still points to rain"] },
    },
  },
];

/* Subjects every place can offer. The sky depends on the time of day; weather and fog appear when present. */
const PEAKS = {
  five: ["far peaks, blue with mist", "the mountains stay still", "old hills, older sky", "ridges fade to blue"],
  seven: ["the mountains have waited long", "each ridge paler than the last", "far away, the hills grow soft", "stone shoulders carry the clouds"],
  ideas: ["Which ridge is farthest away?", "How long have they been standing there?", "What does their stillness ask of you?"],
};
const SKY = {
  dawn: { label: "First light",
    five: ["first light on the hills", "the sky turns rose pink", "dawn, and birds wake up", "a pale sun rises"],
    seven: ["the night lets go of the hills", "a thin gold line on the ridge", "first light finds my open hands", "the day begins without me"],
    ideas: ["What colour arrives first?", "Is anything else awake yet?", "How does the morning air feel on your skin?"] },
  day: { label: "The open sky",
    five: ["a wide, open sky", "white clouds drifting by", "the noon sun, gentle", "blue above it all"],
    seven: ["one cloud takes its time to pass", "the sky has room for it all", "sunlight warms the stones and me", "clouds sail on without a sound"],
    ideas: ["Find the slowest cloud.", "Where does the light land warmest?", "How big does the sky make you feel?"] },
  dusk: { label: "The setting sun",
    five: ["the sun sinks slowly", "red light on the hills", "a low amber sun", "dusk spills like warm tea"],
    seven: ["last light rests upon my hands", "sky burns gold, then softly grey", "the day bows low and lets go", "evening folds the light away"],
    ideas: ["Watch one colour fade.", "What is the light touching last?", "What are you ready to set down today?"] },
  night: { label: "The moon",
    five: ["the full moon rises", "moonlight on the snow", "the moon, white and still", "the moon, round and full"],
    seven: ["the moon walks across the sky", "silver light on all the pines", "a lamp no one needs to tend", "the night is wide and quiet"],
    ideas: ["What does the moonlight let you see?", "Count three stars, slowly.", "What is quiet now that was loud today?"] },
};
// "moonlight on the snow" only fits winter; swap per place at runtime.
const SKY_NIGHT_WARM = ["the full moon rises", "moonlight on the leaves", "the moon, white and still", "the moon, round and full"];

const WEATHER = {
  rain: { label: "The rain", cam: [820, 360, 1.25],
    five: ["soft rain on the roof", "the rain keeps its time", "drops on the stone path", "rain, and only rain"],
    seven: ["each drop finds its place to land", "rain says one word, then again", "puddles hold a trembling sky", "the roof hums a low rain song"],
    ideas: ["Listen for the sound under the sound.", "Follow one drop to where it lands.", "What is the rain washing away?"] },
  snow: { label: "Falling snow", cam: [760, 380, 1.3],
    five: ["snow falls without sound", "flakes drift, one by one", "white on white on white", "the snow covers all"],
    seven: ["each flake finds a place to rest", "the footprints fill in slowly", "snow softens the sharpest edge", "the world is wrapped in quiet"],
    ideas: ["Follow one flake all the way down.", "What has the snow made softer?", "What sound has disappeared?"] },
  leaves: { label: "Falling leaves", cam: [560, 420, 1.3],
    five: ["one red leaf lets go", "leaves spin as they fall", "a leaf on the wind", "red leaves, drifting down"],
    seven: ["leaf turns twice before it lands", "each leaf knows how to let go", "the wind carries red leaves home", "falling leaves, none in a rush"],
    ideas: ["Follow one leaf to the ground.", "Does it fall fast, or take its time?", "What are you ready to let go of?"] },
};
const FOG = { label: "The fog", cam: [900, 560, 1.25],
  five: ["mist on the far hills", "the hills disappear", "white mist, slow and deep", "the path fades to grey"],
  seven: ["the world grows small and gentle", "mist erases what I fear", "only near things remain now", "clouds walk down the mountainside"],
  ideas: ["What can you no longer see?", "What is close and clear?", "How does the world feel, made smaller?"] };
WEATHER.sand = { label: "Blowing sand", cam: [820, 640, 1.3],
  five: ["the wind lifts the sand", "sand hisses past me", "fine sand on the wind", "the dunes start to drift"],
  seven: ["wind takes the crest grain by grain", "sand runs like water downhill", "my footprints are gone by now", "the whole desert drifts by night"],
  ideas: ["Listen to the sand hiss past.", "Where does the blown sand settle?", "What would you let the wind smooth over?"] };
const FIREFLIES = { label: "Fireflies", cam: [700, 700, 1.45],
  five: ["fireflies drift and blink", "small lights in the dark", "one firefly, then two", "green sparks, soft and slow"],
  seven: ["the dark is full of small lights", "fireflies write and then erase", "each one glows, then rests, then glows", "a quiet light, here, then gone"],
  ideas: ["Watch one light blink, then wait for it.", "What does the dark hold for you?", "Where would you send a small light?"] };

const SUBJECT_IDEAS = {
  maple: ["Find the reddest leaf.", "How does the old trunk lean?", "What has this tree seen?"],
  grass: ["Which way is the wind going?", "Listen to the grass move.", "What bends without breaking?"],
  bamboo: ["Listen for the stalks knocking together.", "How does the grove move as one?", "What is hollow, and still strong?"],
  lantern: ["Look at the small flame.", "What grows on the old stone?", "Who lit this, and when?"],
  gate: ["What is beyond the gate?", "How faded is the red paint?", "What would you leave at the gate?"],
  pine: ["How much snow can one branch hold?", "What stays green in the cold?", "Look at the bark, its cracks and lines."],
  lake: ["What does the ice reflect?", "What waits under the surface?", "How still can you be?"],
  dunes: ["Find where the moonlit side meets the shadow.", "Which way has the wind been blowing?", "How long did this dune take to build?"],
  tree: ["Trace one bare branch against the sky.", "How long since it last had leaves?", "What does it still hold up?"],
};

const FEELINGS = {
  calm:     { label: "Calm",       lines: ["and I breathe slowly", "my heart settles too", "nothing to be done"],
              ideas: ["Where in your body do you feel calm?", "What slowed down?"] },
  grateful: { label: "Grateful",   lines: ["I am glad I came", "this is enough, now", "thank you, quiet world"],
              ideas: ["Who would you like to show this to?", "What is enough, right now?"] },
  letgo:    { label: "Letting go", lines: ["I loosen my grip", "let it go, let go", "what weighed me, falls too"],
              ideas: ["What have you been holding tight?", "What would it feel like to set it down?"] },
  longing:  { label: "Longing",    lines: ["I think of old friends", "someone far away", "home is far, and near"],
              ideas: ["Who comes to mind here?", "What place does this remind you of?"] },
  hopeful:  { label: "Hopeful",    lines: ["tomorrow will come", "spring sleeps under this", "something new begins"],
              ideas: ["What is quietly starting?", "What would you like to grow?"] },
  present:  { label: "Present",    lines: ["only this moment", "I am here, just here", "here, now, nothing else"],
              ideas: ["What are three things you can hear?", "What is true, right now?"] },
};

const REN = {
  breathe: "Before we look, breathe with me. In through the nose, out slowly.",
  look: "Look around if you like. Press and drag to move your gaze. Let go, and it will drift back.",
  first: ["What draws your eye first?", "Let your eyes wander. Where do they rest?"],
  five: ["Good. Give it five sounds. Keep it simple.", "Five syllables. Say only what you see."],
  second: ["Now let your gaze travel. What else is here?", "Breathe. Look again. What do you notice now?"],
  seven: ["Seven syllables. Let this line breathe a little longer.", "Seven now. Let it move, the way the wind does."],
  third: ["Last, look inward. What does this place stir in you?", "Close your eyes for a moment. What is here, inside?"],
  close5: ["Five again. End where you are.", "Five sounds. Bring it home."],
  done: ["You saw it. That is all a haiku asks.", "Read it once more, slowly. It belongs to you now.",
         "The wind will forget this moment. Your scroll will not.", "My old teacher said a sword cuts, but a brush keeps. Keep this one."],
  renGift: "While you were sitting, this one found me. It is yours if you want it.",
  own: "Your own words, then. Count on your fingers if it helps. The count is a guide, not a rule.",
  thinking: "Let me look a little longer…",
};

/* Each guide's story, one line per day you visit, told as he greets you. Reread them in your scroll.
   Ren's follows the arc in the plan. The Rōnin's stays in the present: his past is still being written. */
const STORIES = {
  ren: [
    "I was a sword for hire once. Not a good one. The good ones don't live this long.",
    "My teacher was an old calligrapher. The first thing she taught me was how to sit still. It took two winters.",
    "The last time I drew the blade, nobody won. I sat down in a field afterwards and didn't get up until dark.",
    "I traded the sword's guard for my first brush. The shopkeeper laughed at me. I still have the brush.",
    "For a year I could only paint grass. Then a maple leaf landed on the paper, and I painted that instead.",
    "My teacher said a sword cuts, but a brush keeps. I thought she meant paintings. She meant days.",
    "People ask why I keep the sword at all. So I remember what my hands were for, before.",
    "That's all of it. The rest I'm still writing, a few lines at a time. Like you.",
  ],
  ronin: [
    "I don't talk about before. The desert doesn't ask. That's why I came.",
    "I walk at night. The sand is cooler, and nobody can tell which way I'm going.",
    "The armband stays on. That's all I'll say about it tonight.",
    "Ren and I have met. He talked the whole time. I didn't mind.",
    "I keep the blade sheathed out here. Nothing in the dunes needs cutting.",
    "Some nights I almost tell you more. Then the wind changes, and I don't.",
  ],
};

/* Which place is in season this month (by the player's own calendar). */
const IN_SEASON = { 0: "pine", 1: "pine", 2: "dunes", 3: "dunes", 4: "bamboo", 5: "bamboo", 6: "bamboo", 7: "dunes", 8: "maple", 9: "maple", 10: "maple", 11: "pine" };

const TIME_LABELS = { dawn: "Dawn", day: "Day", dusk: "Dusk", night: "Night" };
const WEATHER_LABELS = { clear: "Clear", rain: "Rain", snow: "Snow", leaves: "Falling leaves", sand: "Blowing sand" };
const DEFAULT_WEATHERS = ["clear", "rain", "snow", "leaves"];

/* Who sits beside you. "who" is the speaker label; "call" is how buttons and notes name them. */
const GUIDES = {
  ren: { who: "Ren", call: "Ren", mon: "蓮",
    taps: ["Hm? I was only watching the wind.", "Still here. Still looking.", "Ah. You caught me nearly asleep.",
           "Don't mind me. The view is the one talking.", "My knees creak louder than the trees these days.", "Breathe. I'm not going anywhere."], persona: "Ren, a gentle retired ronin who traded the sword for a brush" },
  ronin: { taps: ["…", "Hm.", "I'm awake.", "Easy. The sand hears everything.", "Keep looking. Not at me.", "The wind's shifting. Feel it?"],
    who: "The Rōnin", call: "The Rōnin", mon: "浪", persona: "a quiet wandering ronin dressed in black, with a red armband on his right upper arm and a flat, pointed black hat, who sits alone in the desert at night; spare, low, kind words" },
};
const FOG_LABELS = ["No fog", "Light fog", "Thick fog"];
