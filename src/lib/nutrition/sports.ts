// Sports and training types for the nutrition planner, with MET values from the
// 2024 Adult Compendium of Physical Activities (Herrmann SD et al., J Sport Health Sci 2024;13:6–12;
// pacompendium.com). `code` is the Compendium activity code; `est` marks values the Compendium itself
// estimates, or our nearest match where the Compendium has no code (e.g. padel → paddleball).
// Pure data, no imports: the same list can be reused by other apps (Anatomy 3D).

/** How the sport trains the body: decides tips (long sessions), water and the carb minimum. */
export type SportKind = "strength" | "mixed" | "endurance";

export type SportGroup =
  | "gym" | "mind" | "run" | "cycle" | "water" | "team" | "racket" | "combat" | "winter" | "outdoor" | "dance";

export type Sport = { id: string; en: string; el: string; met: number; kind: SportKind; group: SportGroup; code: string; est?: boolean };

export const SPORT_GROUPS: { id: SportGroup; en: string; el: string }[] = [
  { id: "gym", en: "Gym & fitness", el: "Γυμναστήριο & fitness" },
  { id: "mind", en: "Pilates, yoga & mobility", el: "Pilates, yoga & κινητικότητα" },
  { id: "run", en: "Running & walking", el: "Τρέξιμο & περπάτημα" },
  { id: "cycle", en: "Cycling", el: "Ποδηλασία" },
  { id: "water", en: "Swimming & water sports", el: "Κολύμβηση & θαλάσσια αθλήματα" },
  { id: "team", en: "Team sports", el: "Ομαδικά αθλήματα" },
  { id: "racket", en: "Racket sports", el: "Αθλήματα ρακέτας" },
  { id: "combat", en: "Combat sports & martial arts", el: "Πολεμικές τέχνες & αθλήματα μάχης" },
  { id: "winter", en: "Skiing & skating", el: "Χιονοδρομία & πατινάζ" },
  { id: "outdoor", en: "Athletics, outdoor & other sports", el: "Στίβος, ύπαιθρος & άλλα αθλήματα" },
  { id: "dance", en: "Dance", el: "Χορός" },
];

const S = (group: SportGroup, kind: SportKind, list: [id: string, en: string, el: string, met: number, code: string, est?: 1][]): Sport[] =>
  list.map(([id, en, el, met, code, est]) => ({ id, en, el, met, kind, group, code, ...(est ? { est: true } : {}) }));

export const SPORTS: Sport[] = [
  ...S("gym", "strength", [
    ["weights_light", "Weight training, light–moderate (8–15 reps)", "Βάρη, ελαφριά–μέτρια (8–15 επαναλήψεις)", 3.5, "02054"],
    ["weights", "Weight training, general", "Βάρη, γενικά", 5.0, "02052"],
    ["weights_hard", "Bodybuilding / powerlifting, hard", "Bodybuilding / powerlifting, έντονα", 6.0, "02050"],
    ["calisthenics", "Calisthenics / bodyweight, moderate", "Calisthenics / με το βάρος σώματος, μέτρια", 3.8, "02022"],
    ["calisthenics_hard", "Calisthenics / bodyweight, hard", "Calisthenics / με το βάρος σώματος, έντονα", 7.5, "02020"],
  ]),
  ...S("gym", "mixed", [
    ["gym_general", "Gym, weights and cardio in one visit", "Γυμναστήριο, βάρη και αερόβια μαζί", 5.0, "02061"],
    ["circuit", "Circuit training, moderate", "Κυκλική προπόνηση, μέτρια", 5.0, "02035"],
    ["crossfit", "CrossFit / functional / kettlebells, hard", "CrossFit / λειτουργική / kettlebells, έντονα", 7.5, "02040"],
    ["hiit", "HIIT / interval classes", "HIIT / προπόνηση διαλειμμάτων", 7.0, "02210"],
    ["bootcamp", "Bootcamp / obstacle training", "Bootcamp / προπόνηση με εμπόδια", 5.0, "02008"],
    ["conditioning_class", "Conditioning group class", "Ομαδικό πρόγραμμα φυσικής κατάστασης", 7.8, "02062"],
    ["aerobics", "Aerobics", "Αεροβική γυμναστική", 7.3, "02000"],
    ["aerobics_low", "Aerobics, low impact", "Αεροβική, χαμηλής έντασης", 4.8, "02005"],
    ["step", "Step aerobics", "Step aerobics", 7.3, "02002"],
    ["zumba", "Zumba", "Zumba", 6.5, "02310"],
    ["pole", "Pole fitness", "Pole fitness", 4.5, "02108"],
    ["jump_rope", "Jump rope", "Σχοινάκι", 11.0, "02068"],
  ]),
  ...S("gym", "endurance", [
    ["spinning", "Spinning / indoor cycling class", "Spinning / ποδήλατο σε τάξη", 9.0, "01270"],
    ["bike_stationary", "Stationary bike, moderate", "Στατικό ποδήλατο, μέτρια", 6.8, "01200"],
    ["elliptical", "Elliptical, moderate", "Ελλειπτικό, μέτρια", 5.0, "02048"],
    ["elliptical_hard", "Elliptical, hard", "Ελλειπτικό, έντονα", 9.0, "02049"],
    ["rower", "Rowing machine, moderate", "Κωπηλατική μηχανή, μέτρια", 5.0, "02071"],
    ["rower_hard", "Rowing machine, hard", "Κωπηλατική μηχανή, έντονα", 7.3, "02070"],
    ["stair_machine", "Stair machine", "Μηχανή σκάλας", 9.3, "02065"],
    ["treadmill_walk", "Treadmill, brisk walking", "Διάδρομος, γρήγορο περπάτημα", 4.8, "17358"],
  ]),
  ...S("mind", "mixed", [
    ["pilates", "Pilates (mat or reformer)", "Pilates (στρώμα ή reformer)", 2.8, "02105"],
    ["yoga", "Yoga", "Yoga", 2.3, "02175"],
    ["yoga_power", "Power yoga / vinyasa", "Power yoga / vinyasa", 4.0, "02160", 1],
    ["yoga_hot", "Hot yoga", "Hot yoga", 3.0, "02155"],
    ["stretching", "Stretching / mobility", "Διατάσεις / κινητικότητα", 2.3, "02101"],
    ["tai_chi", "Tai chi / qi gong", "Tai chi / qi gong", 3.3, "15670"],
    ["water_aerobics", "Aqua aerobics", "Υδρογυμναστική", 5.5, "18355"],
  ]),
  ...S("run", "endurance", [
    ["walking", "Brisk walking (5.5–6.5 km/h)", "Γρήγορο περπάτημα (5,5–6,5 km/h)", 4.8, "17200"],
    ["walking_fast", "Very brisk walking (6.5–7 km/h)", "Πολύ γρήγορο περπάτημα (6,5–7 km/h)", 5.5, "17220"],
    ["nordic_walking", "Nordic walking", "Nordic walking", 5.3, "17304"],
    ["hiking", "Hiking", "Πεζοπορία", 6.0, "17080"],
    ["backpacking", "Hiking with a backpack", "Πεζοπορία με σακίδιο", 7.0, "17010"],
    ["stairs", "Stair climbing", "Ανέβασμα σκαλοπατιών", 6.8, "17131"],
    ["jogging", "Jogging", "Τζόκινγκ", 7.5, "12020"],
    ["running_easy", "Running, about 10 km/h (6:00/km)", "Τρέξιμο, περίπου 10 km/h (6:00/km)", 9.3, "12050"],
    ["running", "Running, about 12 km/h (5:00/km)", "Τρέξιμο, περίπου 12 km/h (5:00/km)", 11.8, "12080"],
    ["running_fast", "Running, about 14.5 km/h (4:10/km)", "Τρέξιμο, περίπου 14,5 km/h (4:10/km)", 13.0, "12110"],
    ["trail_running", "Trail / cross-country running", "Ορεινό τρέξιμο / ανώμαλος δρόμος", 9.3, "12140"],
    ["track_training", "Track training (team practice)", "Προπόνηση στίβου (ομάδα)", 10.0, "12180", 1],
    ["marathon", "Marathon / long race", "Μαραθώνιος / αγώνας μεγάλης απόστασης", 13.3, "12200"],
    ["race_walking", "Race walking", "Βάδην", 10.3, "15525"],
    ["orienteering", "Orienteering", "Προσανατολισμός (orienteering)", 9.0, "15480", 1],
    ["triathlon", "Triathlon training", "Τρίαθλο (προπόνηση)", 10.0, "12620/01040/18290", 1],
  ]),
  ...S("cycle", "endurance", [
    ["cycling_leisure", "Cycling, leisure (under 16 km/h)", "Ποδήλατο, βόλτα (κάτω από 16 km/h)", 4.0, "01010"],
    ["cycling", "Cycling, general", "Ποδήλατο, γενικά", 7.0, "01014"],
    ["cycling_moderate", "Road cycling, 19–22 km/h", "Ποδήλατο δρόμου, 19–22 km/h", 8.0, "01030"],
    ["cycling_fast", "Road cycling, 22–26 km/h", "Ποδήλατο δρόμου, 22–26 km/h", 10.0, "01040"],
    ["cycling_race", "Road cycling, racing (over 26 km/h)", "Ποδήλατο δρόμου, αγωνιστικά (πάνω από 26 km/h)", 12.0, "01050", 1],
    ["mtb", "Mountain biking", "Ορεινή ποδηλασία", 8.5, "01009", 1],
    ["mtb_race", "Mountain biking, racing", "Ορεινή ποδηλασία, αγωνιστικά", 16.0, "01004"],
    ["bmx", "BMX", "BMX", 8.5, "01008", 1],
    ["ebike", "E-bike", "Ηλεκτρικό ποδήλατο", 6.0, "01084"],
  ]),
  ...S("water", "endurance", [
    ["swimming_leisure", "Swimming, leisure", "Κολύμπι, χαλαρό", 6.0, "18310"],
    ["swimming_slow", "Swimming laps, slow", "Κολύμπι σε διαδρομές, αργά", 5.8, "18240"],
    ["swimming", "Swimming laps, medium (training)", "Κολύμπι σε διαδρομές, μέτρια (προπόνηση)", 8.0, "18290"],
    ["swimming_fast", "Swimming laps, fast", "Κολύμπι σε διαδρομές, γρήγορα", 9.8, "18230"],
    ["swimming_breast", "Swimming, breaststroke (training)", "Κολύμπι, πρόσθιο (προπόνηση)", 10.3, "18260"],
    ["swimming_open", "Open-water swimming (sea)", "Κολύμπι ανοιχτής θάλασσας", 6.0, "18300"],
    ["rowing_boat", "Rowing (boat), leisure", "Κωπηλασία, χαλαρά", 3.5, "18070"],
    ["rowing_race", "Rowing, competitive", "Κωπηλασία, αγωνιστική", 12.0, "18080"],
    ["kayak", "Kayak / canoe", "Καγιάκ / κανό", 5.0, "18100"],
    ["kayak_race", "Kayak / canoe, racing", "Καγιάκ / κανό, αγωνιστικά", 12.5, "18060"],
    ["sup", "Stand-up paddle (SUP)", "Stand-up paddle (SUP)", 6.5, "18224"],
    ["aqua_jogging", "Aqua jogging / water running", "Τρέξιμο στο νερό", 7.5, "18375"],
  ]),
  ...S("water", "mixed", [
    ["water_polo", "Water polo", "Υδατοσφαίριση (πόλο)", 10.0, "18360"],
    ["artistic_swimming", "Artistic swimming", "Καλλιτεχνική κολύμβηση", 8.0, "18330"],
    ["diving", "Diving (springboard / platform)", "Καταδύσεις (βατήρας / εξέδρα)", 3.0, "18090"],
    ["surfing", "Surfing", "Surfing", 3.0, "18220"],
    ["windsurfing", "Windsurfing", "Ιστιοσανίδα (windsurf)", 5.0, "18380"],
    ["kitesurfing", "Kitesurfing", "Kitesurfing", 11.0, "18385"],
    ["sailing", "Sailing", "Ιστιοπλοΐα", 3.0, "18120"],
    ["sailing_race", "Sailing, racing", "Ιστιοπλοΐα, αγωνιστική", 4.5, "18130"],
    ["waterski", "Water skiing / wakeboarding", "Θαλάσσιο σκι / wakeboard", 6.0, "18150"],
    ["scuba", "Scuba diving", "Κατάδυση με φιάλες", 7.0, "18200"],
    ["snorkeling", "Snorkeling", "Snorkeling", 5.0, "18210"],
    ["freediving", "Freediving / spearfishing", "Ελεύθερη κατάδυση / ψαροντούφεκο", 11.8, "18190"],
    ["rafting", "Rafting", "Rafting", 5.0, "18370"],
  ]),
  ...S("team", "mixed", [
    ["football", "Football (soccer), casual", "Ποδόσφαιρο, ερασιτεχνικά", 7.0, "15610"],
    ["football_comp", "Football (soccer), competitive", "Ποδόσφαιρο, αγωνιστικά", 9.5, "15605"],
    ["futsal", "Futsal / 5-a-side", "Futsal / 5x5", 7.8, "15195"],
    ["walking_football", "Walking football", "Ποδόσφαιρο με περπάτημα", 3.5, "15615"],
    ["basketball", "Basketball, shooting / practice", "Μπάσκετ, σουτ / χαλαρά", 6.0, "15050"],
    ["basketball_game", "Basketball, game", "Μπάσκετ, αγώνας", 8.0, "15040"],
    ["volleyball", "Volleyball, recreational", "Βόλεϊ, ερασιτεχνικά", 4.0, "15710"],
    ["volleyball_comp", "Volleyball, competitive", "Βόλεϊ, αγωνιστικά", 6.0, "15711"],
    ["beach_volley", "Beach volleyball", "Beach volley", 8.0, "15725", 1],
    ["handball", "Handball", "Χειροσφαίριση (χάντμπολ)", 8.0, "15330", 1],
    ["rugby", "Rugby", "Ράγκμπι", 8.3, "15560"],
    ["touch_rugby", "Touch rugby", "Touch rugby", 6.3, "15562"],
    ["american_football", "American football", "Αμερικανικό ποδόσφαιρο", 8.0, "15210"],
    ["flag_football", "Flag football", "Flag football", 8.0, "15230"],
    ["field_hockey", "Field hockey", "Χόκεϊ επί χόρτου", 7.8, "15350"],
    ["ice_hockey", "Ice hockey", "Χόκεϊ επί πάγου", 8.0, "15360", 1],
    ["baseball", "Baseball / softball", "Μπέιζμπολ / σόφτμπολ", 5.0, "15620"],
    ["cricket", "Cricket", "Κρίκετ", 4.8, "15150"],
    ["lacrosse", "Lacrosse", "Λακρός", 8.0, "15460", 1],
    ["netball", "Netball", "Netball", 7.0, "15477", 1],
    ["ultimate", "Ultimate frisbee", "Ultimate frisbee", 8.0, "15250", 1],
    ["floorball", "Floorball", "Floorball", 10.5, "15205"],
  ]),
  ...S("racket", "mixed", [
    ["padel", "Padel", "Padel", 6.0, "15500", 1],
    ["tennis", "Tennis, general", "Τένις, γενικά", 6.8, "15675"],
    ["tennis_singles", "Tennis, singles", "Τένις, μονό", 8.0, "15690"],
    ["tennis_doubles", "Tennis, doubles", "Τένις, διπλό", 4.5, "15685"],
    ["squash", "Squash", "Squash", 7.3, "15652"],
    ["badminton", "Badminton, social", "Μπάντμιντον, ερασιτεχνικά", 5.5, "15030"],
    ["badminton_comp", "Badminton, competitive", "Μπάντμιντον, αγωνιστικά", 7.0, "15020"],
    ["table_tennis", "Table tennis", "Πινγκ πονγκ", 4.0, "15660"],
    ["racquetball", "Racquetball", "Racquetball", 7.0, "15530"],
    ["pickleball", "Pickleball", "Pickleball", 4.5, "15685", 1],
    ["beach_rackets", "Beach rackets (matkot)", "Ρακέτες παραλίας", 6.0, "15500", 1],
  ]),
  ...S("combat", "mixed", [
    ["boxing", "Boxing training (pads, sparring)", "Πυγμαχία, προπόνηση (στόχοι, sparring)", 7.8, "15120"],
    ["boxing_bag", "Boxing, punching bag", "Πυγμαχία, σάκος", 5.8, "15110"],
    ["kickboxing", "Kickboxing", "Kickboxing", 7.3, "15457"],
    ["muay_thai", "Muay Thai", "Muay Thai", 10.3, "15430"],
    ["mma", "MMA", "MMA (μικτές πολεμικές τέχνες)", 10.3, "15430"],
    ["karate", "Karate", "Καράτε", 10.3, "15430"],
    ["taekwondo", "Taekwondo", "Ταεκβοντό", 10.3, "15430"],
    ["judo", "Judo", "Τζούντο", 11.3, "15433"],
    ["bjj", "Brazilian jiu-jitsu / grappling", "Βραζιλιάνικο jiu-jitsu / πάλη εδάφους", 10.3, "15430"],
    ["krav_maga", "Krav Maga / self-defence", "Krav Maga / αυτοάμυνα", 10.3, "15430"],
    ["martial_beginner", "Martial arts, beginner / slow pace", "Πολεμικές τέχνες, αρχάριοι / αργός ρυθμός", 5.3, "15425"],
    ["kung_fu", "Kung fu / wushu", "Κουνγκ φου / wushu", 5.5, "15455"],
    ["wrestling", "Wrestling", "Πάλη", 6.0, "15730", 1],
    ["fencing", "Fencing", "Ξιφασκία", 6.0, "15200"],
  ]),
  ...S("winter", "mixed", [
    ["ski", "Downhill skiing", "Αλπικό σκι", 6.3, "19160"],
    ["snowboard", "Snowboarding", "Snowboard", 6.3, "19160"],
    ["ice_skating", "Ice skating", "Πατινάζ στον πάγο", 7.0, "19030"],
    ["figure_skating", "Figure skating / ice dance", "Καλλιτεχνικό πατινάζ", 14.0, "19018"],
    ["roller_skating", "Roller skating", "Πατίνια (roller)", 7.0, "15590"],
    ["inline_skating", "Inline skating", "Inline πατίνια", 7.5, "15591"],
    ["skateboarding", "Skateboarding", "Skateboard", 5.0, "15580", 1],
  ]),
  ...S("winter", "endurance", [
    ["xc_ski", "Cross-country skiing", "Σκι αντοχής", 8.5, "19090"],
    ["snowshoeing", "Snowshoeing", "Χιονοπέδιλα", 5.3, "19190"],
  ]),
  ...S("outdoor", "mixed", [
    ["climbing", "Rock / wall climbing", "Αναρρίχηση", 8.0, "15533"],
    ["climbing_easy", "Climbing, easy routes", "Αναρρίχηση, εύκολες διαδρομές", 5.8, "15537"],
    ["bouldering", "Bouldering", "Bouldering", 8.8, "15534"],
    ["gymnastics", "Gymnastics", "Ενόργανη γυμναστική", 3.8, "15300"],
    ["trampoline", "Trampoline", "Τραμπολίνο", 6.3, "15700"],
    ["cheerleading", "Cheerleading", "Cheerleading", 6.0, "15138", 1],
    ["sprint_hurdles", "Athletics: sprints, hurdles, steeplechase", "Στίβος: ταχύτητα, εμπόδια, φυσικά εμπόδια", 10.0, "15734", 1],
    ["jumps", "Athletics: jumps and javelin", "Στίβος: άλματα και ακόντιο", 6.0, "15733", 1],
    ["throws", "Athletics: shot, discus, hammer", "Στίβος: σφαίρα, δίσκος, σφύρα", 4.0, "15732", 1],
    ["horse_riding", "Horse riding", "Ιππασία", 5.5, "15370"],
    ["golf", "Golf, walking", "Γκολφ, με περπάτημα", 4.3, "15265"],
    ["golf_cart", "Golf, with a cart", "Γκολφ, με αμαξίδιο", 3.5, "15290"],
    ["archery", "Archery", "Τοξοβολία", 4.3, "15010"],
    ["bowling", "Bowling", "Μπόουλινγκ", 3.8, "15092"],
    ["bocce", "Bocce / lawn bowls", "Μπότσε", 3.3, "15465"],
    ["billiards", "Billiards / snooker", "Μπιλιάρδο / σνούκερ", 2.5, "15080"],
    ["darts", "Darts", "Βελάκια", 2.5, "15180", 1],
    ["motocross", "Motocross / off-road", "Motocross / εκτός δρόμου", 4.0, "15470"],
    ["karting", "Motor racing / karting", "Αγώνες αυτοκινήτου / καρτ", 8.5, "15192", 1],
  ]),
  ...S("dance", "mixed", [
    ["greek_dance", "Greek / traditional dances", "Ελληνικοί / παραδοσιακοί χοροί", 4.5, "03025", 1],
    ["ballet", "Ballet / modern / jazz class", "Μπαλέτο / σύγχρονο / jazz (μάθημα)", 5.0, "03010"],
    ["latin", "Latin / salsa / bachata", "Λάτιν / σάλσα / μπατσάτα", 4.8, "03090"],
    ["ballroom", "Ballroom, recreational", "Χοροί αίθουσας, ερασιτεχνικά", 6.0, "03042"],
    ["dancesport", "DanceSport, competitive", "Αγωνιστικός χορός (DanceSport)", 11.3, "03038"],
    ["hip_hop", "Hip hop / street / disco, vigorous", "Hip hop / street / ντίσκο, έντονα", 9.8, "03031"],
    ["contemporary", "Contemporary dance", "Σύγχρονος χορός", 3.8, "03070"],
    ["tap", "Tap dance", "Tap", 4.8, "03014"],
    ["flamenco", "Flamenco", "Φλαμένκο", 8.5, "03075"],
    ["belly_dance", "Belly / oriental dance", "Οριεντάλ χορός", 4.5, "03025", 1],
  ]),
];

export const SPORT: Record<string, Sport> = Object.fromEntries(SPORTS.map((s) => [s.id, s]));

/** Sport saved before the list existed (only a type was chosen): the nearest entry. */
export const SPORT_FOR_TYPE: Record<SportKind, string> = { strength: "weights", mixed: "circuit", endurance: "jogging" };

export const sportLabel = (id: string, lang: "el" | "en") => {
  const s = SPORT[id];
  return s ? (lang === "el" ? s.el : s.en) : id;
};

/** Accent-free, lower-case text for search (Greek and English). */
export const fold = (t: string) => t.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/ς/g, "σ");
