// Bespoke full-proportion anime mecha, pilot, tactics, and stage playmat prompts.
// Strictly follows KB Rule 23 (zero banned words) and Rule 41 (distinct backgrounds & multi-subject scenes).

const MECHA_STYLE =
  'high-budget modern Japanese mecha anime key visual illustration, tall heroic full-proportion 18-meter armored mobile suit, crisp cel-shaded armor plating with metallic panel lines and specular rim light, dynamic dramatic composition, wordless and untitled, no text, no watermark, full-bleed';

const PILOT_STYLE =
  'high-budget modern Japanese sci-fi anime character key art portrait, detailed expressive anime pilot bust in flight suit, crisp linework and cinematic studio lighting, wordless and untitled, no text, no watermark, full-bleed';

const TACTICS_STYLE =
  'high-budget modern Japanese mecha anime wide cinematic action scene, multiple figures and machines in motion, rich atmospheric lighting, crisp cel shading, wordless and untitled, no text, no watermark, full-bleed';

const PLAYMAT_STYLE =
  'wide overhead angled sci-fi tactical battlefield panorama, rich atmospheric mecha anime background painting, clear open center combat lanes, wordless and untitled, no text, no UI, full-bleed';

// Unique visual descriptions + distinct individual settings for all 55 Mobile Suits
export const MS_SUBJECTS = {
  ms_rx78_2: 'classic white blue red and yellow heroic armored mobile suit with golden V-crest firing a pink energy beam rifle with white shield raised, ascending out of a sunlit white assault carrier catapult over turquoise clouds',
  ms_char_zaku: 'crimson red mono-eye commander armored mobile suit with horn crest and spiked shoulder charging forward with glowing orange heat hawk, weaving past drifting silver asteroid rocks in deep indigo space',
  ms_guncannon: 'scarlet armored artillery mobile suit with twin silver shoulder cannons firing golden muzzle blasts, braced on a crumbling concrete bunker ridge under dusty amber afternoon smoke',
  ms_gouf_custom: 'cobalt blue armored close-combat mobile suit with massive forearm rotary gatling shield and electrified whip wire slashing downward, standing atop a ruined rain-slicked highway overpass at dusk',
  ms_zeong: 'towering grey and dark-blue legless space fortress mobile suit with detached cable-guided laser hands firing magenta beams from multiple angles, looming inside a blazing shattered orbital citadel',
  ms_gm_sniper2: 'slate-blue precision marksman armored mobile suit with lowered teal sensor visor kneeling with long-barreled sniper rifle, perched on a snow-dusted arctic radar tower beneath pale northern lights',
  ms_dom: 'heavy purple and charcoal hover-skirt armored mobile suit skimming forward with huge shoulder bazooka blazing, kicking up swirling ochre dust plumes across rocky canyon flats',
  ms_zaku2_grunt: 'olive-green mass-production mono-eye mobile suit bracing a drum-fed autocannon behind a shoulder shield, advancing through misty pine foothills at foggy sunrise',
  ms_zeta: 'sleek navy-blue white and red transformable mobile suit with swept flight binders firing a long hyper energy launcher, soaring through glowing orange atmospheric reentry plasma trails',
  ms_hyaku_shiki: 'gleaming metallic gold mobile suit with sleek red thruster vents aiming an oversized twin-handle mega particle cannon, framed against an emerald-lit orbital colony mirror',
  ms_qubeley: 'elegant pearl-white and magenta curved-armor mobile suit with four huge winged shoulder binders releasing dozens of tiny glowing pink laser pods, hovering inside an asteroid palace bathed in violet starlight',
  ms_zz: 'heavily armored white navy and red high-output mobile suit firing a massive forehead golden energy beam with double rifle raised, standing amidst exploding crimson colony debris',
  ms_nu_gundam: 'tall white and midnight-black flagship mobile suit with asymmetric golden fin-shaped floating laser wings fanning behind its left shoulder, glowing emerald energy particles drifting near a falling rocky moon',
  ms_sazabi: 'imposing crimson heavy commander mobile suit with gold trim, flared thruster skirt, and glowing green beam axe lunging forward, backlit by fiery orange orbital explosions and drifting wreckage',
  ms_jegan: 'mint-green tactical escort mobile suit firing a beam rifle with shield braced while dodging enemy fire, patrolling outside a glowing steel orbital supply dock',
  ms_unicorn: 'pure pearlescent white mobile suit splitting open its armor panels to reveal blazing crimson glowing crystal frame underneath, firing a heavy energy magnum inside a shattered glass colony plaza',
  ms_sinanju: 'glossy scarlet and black ornate commander mobile suit with gold filigree trim and dual propellant tanks banking sharply with glowing yellow saber, streaking past dark titanium cruiser hulls',
  ms_banshee: 'obsidian-black and glowing amber-gold lion-mane armored mobile suit slashing with a luminous golden energy claw arm, descending through storm lightning above a burning harbor pier',
  ms_kshatriya: 'massive forest-green armored mobile suit with four gigantic leaf-shaped wing binders bristling with glowing yellow funnel cannons, emerging from industrial colony haze',
  ms_xi_gundam: 'monstrous white angular winged flight mobile suit with layered triangular shoulder armor launching curving white missile contrails, tearing through moonlit ocean thunderclouds',
  ms_freedom: 'heroic white and deep-blue mobile suit with ten huge dark-blue swept wing blades fanned wide firing twin hip railguns and shoulder plasma cannons simultaneously, hovering above sunlit sapphire ocean waves',
  ms_justice: 'crimson-magenta agile mobile suit launching a twin-cannon flight backpack unit forward while brandishing double-ended pink beam blades, banking past flaming battleship bridges',
  ms_aile_strike: 'tricolor white blue and red mobile suit with crimson winged flight pack lunging with twin beam sabers, crossing a bright desert sky over drifting white cumulus',
  ms_aegis: 'crimson angular transforming mobile suit with pointed head sensor and four splayed claw binders firing a green chest energy cannon, flying through a violet space nebula',
  ms_force_impulse: 'white blue and red mobile suit with crimson swept silhouette flight wings thrusting an oversized anti-ship laser greatsword forward, skimming across choppy dark twilight seas',
  ms_destiny: 'dramatic grey-white crimson and navy mobile suit spreading radiant cyan-and-pink translucent wings of light while wielding a colossal laser sword, speeding through burning sunset clouds',
  ms_strike_freedom: 'majestic white black and gleaming gold-jointed mobile suit spreading eight blue-and-gold wing blades releasing glowing blue floating laser pods, framed against a blazing golden space sunrise',
  ms_infinite_justice: 'crimson and silver agile mobile suit with glowing magenta leg beam blades and swept red flight lifter executing a spinning kick, cutting across dark orbital laser crossfire',
  ms_mighty_sf: 'radiant white and metallic gold flagship mobile suit with angelic snow-white wing blades crackling with golden lightning arcs around a shimmering forehead disruptor, hovering over a sunlit orbital ring',
  ms_ginn: 'steel-grey winged grunt mobile suit with curved mono-eye visor swinging a massive heavy serrated steel broadsword, charging across cratered lunar regolith',
  ms_exia: 'sleek white blue and red agile close-combat mobile suit with glowing emerald chest orb and folding silver forearm greatsword surging in rose-pink afterimage trails, darting through a neon-lit rain-soaked metropolis at night',
  ms_dynames: 'forest-green and white precision marksman mobile suit with full-body armored shoulder cloak shields taking aim with a long glowing emerald sniper rifle, perched on an orbital elevator strut above earth curvature',
  ms_kyrios: 'bright orange and white aerodynamic high-speed mobile suit banking tightly with clawed shield pincer and beam submachine gun, racing through golden canyon windstorms',
  ms_virtue: 'bulky armored white dark-navy and yellow heavy cannon mobile suit surrounded by a shimmering translucent emerald energy sphere firing a huge shoulder-mounted particle bazooka, holding an alpine pass',
  ms_00_raiser: 'heroic white blue and red twin-drive mobile suit with dual winged shoulder binders emitting a colossal swirling green energy blade into the sky, surrounded by luminous turquoise stardust in deep cosmos',
  ms_flag_custom: 'jet-black ultra-slender aerodynamic mobile suit with glowing crimson visor holding a sleek linear rifle and sonic plasma blade, diving steeply through steel-grey overcast clouds',
  ms_wing_zero: 'iconic white and cobalt mobile suit with gigantic feathered alabaster angel wings spread wide aiming a combined double-barreled twin buster rifle blazing with golden plasma, hovering against starry space',
  ms_deathscythe: 'midnight-black and white stealth mobile suit with jagged bat-wing armored cloak swinging a glowing twin-bladed emerald energy scythe, swooping down over a moonlit gothic fortress',
  ms_heavyarms: 'teal and slate-blue heavy firepower mobile suit with chest armor doors flung open revealing twin rotary gatlings and dozens of shoulder missile pods firing in a wall of fiery orange smoke, standing on a snowy airfield',
  ms_epyon: 'regal burgundy-crimson dragon-winged close-combat mobile suit swinging an enormous blazing emerald beam greatsword and segmented tail whip, dueling amidst fiery orbital debris',
  ms_tallgeese: 'noble ivory-white and gold-trimmed Roman-crested mobile suit with massive twin backpack thrusters firing a long shoulder-mounted artillery cannon, rocketing past icy mountain peaks',
  ms_barbatos_rex: 'ferocious white yellow and dark-frame beast-like mobile suit with oversized clawed hands, glowing red eyes, and a colossal iron-spiked war mace crashing down, kicking up red Martian dust under twilight sky',
  ms_gusion_rebake: 'tan sand-armored heavy brawler mobile suit wielding giant hydraulic armored scissor-claws and heavy forearm shields, bracing inside a shattered dusty canyon outpost',
  ms_bael: 'pristine white and sky-blue winged knightly mobile suit dual-wielding twin gleaming gold-hilted steel swords in a crossing slash, bursting through golden orbital sunbeams',
  ms_kimaris_vidar: 'lavender-purple white and navy knightly mobile suit charging forward with a colossal rotary drill lance and knee-mounted blades, tearing across dark asteroid trenches',
  ms_aerial_rebuild: 'sleek white indigo and cyan mobile suit with glowing blue-lit chest shell lines aiming a long combined rifle surrounded by floating hexagonal blue shield bits, framed against a bright emerald space greenhouse dome',
  ms_calibarn: 'stark snow-white mobile suit wielding a long rear-thruster variable beam cannon staff with iridescent rainbow crystal lines glowing across its dark chest visor, floating inside an eerie quiet starfield',
  ms_darilbalde: 'sharp crimson-red armored duelist mobile suit with detachable hovering shield shoulders thrusting a glowing green double-ended beam javelin, clashing inside a bright metallic academy duel arena',
  ms_pharact: 'charcoal-black slender long-range mobile suit with back-mounted flight thrusters firing a long sniper rifle while releasing tiny blue EMP stun drones, silhouetted against a pale crescent moon',
  ms_chuchu_demi: 'rugged ochre-yellow and brown utility training mobile suit bracing a custom oversized long-barrel rail sniper rifle on a rocky training ridge under crisp morning clouds',
  ms_god_gundam: 'martial-arts white red and blue mobile suit with a glowing golden circular halo ring unfolded behind its back thrusting a blazing fiery orange right hand forward, standing atop a volcanic obsidian peak',
  ms_master_gundam: 'sinister navy-black and crimson horned martial-arts mobile suit draped in jagged wing-cloak wings thrusting a crackling violet-darkness energy palm, amidst swirling stormy thunderclouds',
  ms_turn_a: 'distinctive white and blue sleek curved mobile suit with bold upturned facial crest spreading colossal shimmering iridescent butterfly wings of light across a wide sunlit green meadow',
  ms_gundam_x: 'white and navy mobile suit unfolding huge golden honeycomb solar reflector wings on its back while charging twin shoulder-mounted moonlight satellite cannons under a full silver moon',
  ms_f91: 'compact streamlined white blue and yellow high-speed mobile suit with twin shoulder heat fins deploying hip-mounted white energy rail cannons while leaving translucent blue speed afterimages over a burning colony avenue',
};

// Unique portraits + distinct environments for all 51 Pilots
export const PILOT_SUBJECTS = {
  pl_amuro_0079: 'determined teenage brown-haired male mecha pilot in white and blue flight suit inside an illuminated spherical cockpit with green radar readouts',
  pl_char_0079: 'charismatic blonde masked officer in crimson military tunic and white visor helmet standing on a dark red battleship command bridge',
  pl_kai: 'wry young male pilot with messy dark hair in light blue cockpit uniform leaning against a weathered steel hangar railing',
  pl_norris: 'distinguished grey-haired veteran ace soldier with calm steely eyes in slate-blue military overcoat beside rain-streaked hangar glass',
  pl_ramba_ral: 'stocky bearded blue-uniformed desert commander with confident grin standing in front of sun-baked canyon dunes',
  pl_sayla: 'composed blonde female officer in white and pink pilot suit holding a flight helmet inside a sunlit cruiser corridor',
  pl_gaia: 'burly dark-haired veteran pilot with scar and fierce expression in purple-trimmed space suit inside a dimly lit launch tube',
  pl_hayato: 'earnest short-haired young pilot in blue flight suit gripping dual control sticks inside a vibrating artillery cockpit',
  pl_kamille: 'intense blue-haired young male pilot in white and cobalt space suit surrounded by glowing turquoise holographic targeting displays',
  pl_quattro: 'handsome muscular blonde male ace officer in his twenties with sharp jawline wearing red-tinted sunglasses and sleeveless crimson military tunic standing solo on a sunlit orbital colony deck',
  pl_haman: 'regal pale-skinned female commander with sharp pink-lavender hair in ornate black-and-white high-collar uniform inside a grand violet throne bridge',
  pl_judau: 'energetic auburn-haired teenage pilot with headband and bright orange-white flight vest grinning inside a cluttered scrap-yard hangar',
  pl_amuro_cca: 'mature focused male ace pilot with brown hair in white-and-red flight jacket standing before a massive bright blue orbital launch bay',
  pl_char_cca: 'commanding handsome blonde male supreme officer in his thirties with sharp masculine jawline in immaculate crimson-and-gold commander uniform gazing solo out a panoramic window at drifting emerald space dust',
  pl_seabook: 'resourceful brown-haired young male pilot in navy-and-white space suit framed by warm sunset colony city lights',
  pl_emma: 'single solo disciplined brown-haired female officer in crisp olive-white uniform checking tactical telemetry on a glowing green bridge console',
  pl_banagher: 'earnest chestnut-haired teenage pilot in ivory-and-grey space suit bathed in warm crimson psycoframe crystal light',
  pl_full_frontal: 'enigmatic long-blonde masked commander in black-and-gold trimmed scarlet coat standing beneath cold starlight in a cruiser viewport',
  pl_marida: 'serene teal-haired female pilot with amber eyes in dark olive flight jacket standing beside glowing emerald maintenance gantries',
  pl_hathaway: 'serious dark-brown-haired young pilot in orange-and-white atmospheric flight suit looking out over storm clouds above an ocean coastline',
  pl_riddhe: 'intense dark-haired officer in dark blue flight suit with amber reflections across his visor inside a shadowy launch deck',
  pl_kira_seed: 'gentle yet resolute brown-haired teenage pilot in white-and-blue pilot suit illuminated by cyan cockpit tactical screens',
  pl_athrun_seed: 'composed navy-blue-haired ace pilot in scarlet-and-black flight suit holding his helmet inside a sleek metallic ship bay',
  pl_kira_destiny: 'calm experienced brown-haired commander in white-and-gold trim uniform standing on a bright starlit orbital bridge',
  pl_athrun_destiny: 'sharp-eyed dark-blue-haired ace in dark burgundy-and-silver flight jacket with golden sunrise gleaming behind hangar doors',
  pl_shinn: 'fierce black-haired young pilot with blazing ruby eyes in crimson-and-white pilot suit surrounded by fiery red cockpit warning lights',
  pl_mu_la_flaga: 'confident chestnut-haired ace with light stubble and easy grin in white-and-grey flight jacket on a carrier flight deck',
  pl_lunamaria: 'single solo spirited short-red-haired female ace pilot in crimson-and-white flight suit standing alone beside an illuminated red orbital catapult',
  pl_yzak: 'proud silver-haired young commander with fierce gaze in crisp white-and-navy uniform inside a gleaming battleship hall',
  pl_lacus_support: 'graceful pink-haired female fleet leader in regal white-and-lavender formal commander attire overlooking a peaceful blue planet',
  pl_setsuna: 'stoic black-haired young male pilot with piercing eyes in blue-and-white flight suit illuminated by luminous emerald particle dust',
  pl_lockon: 'dependable auburn-haired marksman pilot in green-and-white suit with glowing orange targeting monocle inside a darkened sniper cockpit',
  pl_allelujah: 'silver-brown-haired agile pilot with swept bangs in orange-and-white flight suit framed by bright golden desert clouds',
  pl_tieria: 'composed lavender-haired glasses-wearing pilot in violet-and-white suit surrounded by floating turquoise data streams',
  pl_graham: 'dramatic blonde ace pilot wearing sleek white visor mask and black military jacket silhouetted against high-altitude storm clouds',
  pl_heero: 'cold-eyed dark-brown-haired young pilot in dark green tank top and navy flight gear inside a glowing blue zero-system cockpit',
  pl_duo: 'cheerful teenage male pilot boy with masculine face and chestnut hair in black-and-white high-collar flight outfit grinning solo under moonlight in a stealth hangar',
  pl_trowa: 'calm bangs-over-eye brown-haired pilot in dark teal turtleneck standing calmly before racks of gleaming missile pods',
  pl_milliardo: 'aristocratic long-blonde-haired commander wearing a sleek silver winged mask and crimson cape on an orbital fortress balcony',
  pl_mikazuki: 'stoic tousled dark-blue-haired teenage pilot in open white flight jacket with metallic spine connectors, bathed in harsh red Martian hangar light',
  pl_akihiro: 'muscular broad-shouldered brown-haired pilot in rugged tan desert vest leaning against heavy iron armor plates',
  pl_mcgillis: 'calculating blonde officer in immaculate white-and-gold knightly uniform standing before a towering stained-glass orbital hall',
  pl_gaelio: 'proud lavender-haired masked knight officer in dark indigo-and-white dress armor on a frost-rimed mountain hangar',
  pl_suletta: 'warm-hearted red-haired female teenage pilot with thick eyebrows in white-and-emerald academy pilot suit surrounded by soft blue holographic sparkles',
  pl_guel: 'fiery magenta-haired proud duelist pilot in crimson-and-white formal jacket standing inside a bright glass-domed duel arena',
  pl_elan: 'aloof slate-blue-haired male pilot with pale eyes in sleek black-and-silver pilot suit framed by cold lunar blue light',
  pl_chuchu: 'feisty twin-pompom pink-haired young female pilot in rugged orange-and-brown mechanic overalls holding a heavy wrench in a workshop',
  pl_domon: 'passionate spiky dark-brown-haired martial-arts fighter with red bandana and torn dark bodysuit surrounded by crackling golden fighting aura',
  pl_master_asia: 'legendary white-mustachioed elder martial arts master in flowing violet-and-gold robes standing calmly amidst swirling mountain mist',
  pl_loran: 'kind dark-skinned white-haired young pilot in cream-and-blue historical flight tunic gazing across a sunlit emerald valley',
  pl_garrod: 'brash spiky-haired teenage pilot in bright red-and-blue flight jacket grinning under a radiant full silver moon',
};

// Multi-subject cinematic scenes for all 12 Tactics Cards (Rule 41)
export const TACTICS_SUBJECTS = {
  tact_main_repair: 'busy sci-fi carrier hangar bay with robotic repair arms, sparks flying, and multiple technicians frantically welding two battle-damaged mobile suits back to readiness',
  tact_main_neutralize: 'command bridge crew firing a sweeping cyan electronic pulse wave from a cruiser radar array that shatters glowing red enemy buff shields across space',
  tact_main_supply: 'three heavy transport cargo pods parachuting down through sunlit clouds with glowing green nanite repair beams restoring a squad of waiting mobile suits',
  tact_main_sp_overclock: 'twin glowing violet reactor cores surging with lightning arcs inside a battleship engineering deck as officers monitor rising energy gauges',
  tact_main_cost_surge: 'four armored mobile suits launching simultaneously off twin illuminated carrier catapult rails in a blaze of amber thruster fire',
  tact_main_assault: 'an entire squadron of five diverse mobile suits charging forward together in arrowhead formation firing coordinated beams across a fiery battlefield',
  tact_sub_emergency_cost: 'automated golden ammo-and-battery shuttle drones rushing along orbital launch rails to rapidly recharge a waiting front-line mobile suit',
  tact_sub_fortress_shield: 'a towering hexagonal hexagonal defensive base projecting a massive translucent emerald energy dome that deflects incoming orange missile barrages',
  tact_sub_jamming: 'thick iridescent violet electromagnetic particle clouds billowing between two warring fleets, scrambling enemy targeting beams in deep space',
  tact_sub_quick_recall: 'a damaged mobile suit boosting backward on emergency thrusters into an open illuminated battleship recovery bay while escort craft lay cover fire',
  tact_sub_cleanse: 'a crisp cyan holographic diagnostic wave sweeping over three allied mobile suits, shattering static stun arcs and restoring gleaming systems',
  tact_sub_focus_blitz: 'three high-speed winged mobile suits igniting afterburners in tight synchronized formation, leaving crimson-gold speed trails across the sky',
};

// 4 Stage Playmat Vistas (16:9)
export const PLAYMAT_SUBJECTS = {
  stage_orbital_space: 'deep indigo starry cosmos with a massive illuminated space fortress asteroid on the top horizon, twin orbital relay stations on left and right, glowing cyan navigation grid faintly over open dark space lanes',
  stage_jaburo_ground: 'vast emerald tropical canyon river valley viewed from high aerial angle, reinforced hexagonal concrete military bases nestled on left and right banks, misty sunlit jungle cliffs framing open central combat lanes',
  stage_torrington_desert: 'expansive sunlit golden-ochre arid desert basin viewed from high aerial angle, rugged sandstone mesas on left and right edges, fortified desert radar outposts framing open sandy combat lanes',
  stage_belfast_water: 'dramatic twilight naval harbor and deep sapphire coastal bay viewed from high aerial angle, illuminated steel breakwater piers and coastal fortress platforms on left and right framing open ocean lanes',
};

export function getAllArtItems() {
  const items = [];
  for (const [id, desc] of Object.entries(MS_SUBJECTS)) {
    items.push({ id, outRel: `art/cards/${id}.webp`, aspect: '4:3', megapixels: 1, width: 512, height: 384, trimPct: 0.03, prompt: `${desc}, ${MECHA_STYLE}` });
  }
  for (const [id, desc] of Object.entries(PILOT_SUBJECTS)) {
    items.push({ id, outRel: `art/cards/${id}.webp`, aspect: '4:3', megapixels: 1, width: 512, height: 384, trimPct: 0.03, prompt: `${desc}, ${PILOT_STYLE}` });
  }
  for (const [id, desc] of Object.entries(TACTICS_SUBJECTS)) {
    items.push({ id, outRel: `art/cards/${id}.webp`, aspect: '4:3', megapixels: 1, width: 512, height: 384, trimPct: 0.03, prompt: `${desc}, ${TACTICS_STYLE}` });
  }
  for (const [id, desc] of Object.entries(PLAYMAT_SUBJECTS)) {
    items.push({ id, outRel: `art/playmats/${id}.webp`, aspect: '16:9', megapixels: 2, width: 1280, height: 720, trimPct: 0.02, prompt: `${desc}, ${PLAYMAT_STYLE}` });
  }
  return items;
}
