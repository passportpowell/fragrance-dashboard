/* Local fragrance inventory UI. Owner text is escaped or assigned as textContent. */
'use strict';
const $ = id => document.getElementById(id);
const h = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const imageSource = item => Inventory.imageSource(item);
const storage = { getItem: key => localStorage.getItem(key), setItem: (key, value) => localStorage.setItem(key, value) };
const DEFAULT_FILTERS = { occasion:'all', scentType:'all', season:'all', timeOfDay:'all', originType:'all', brand:'all', concentration:'all', wardrobeArchetype:'all', longevity:'all', sillage:'all', search:'', sort:'rating' };
let shelfMode = "all", shelfPinnedId = null;
let collection = [], vaultFilters = {...DEFAULT_FILTERS}, currentSotdFragranceId = null, sotdActiveSeason = null, sotdOccasion = "all", sotdTimeFilter = "auto";
let editedId = null, activeDialog = null, returnFocus = null, recoveryData = null, pendingImport = null, pendingPhoto = null, photoRemoved = false, photoToken = 0, editorInitial = "", loadedRaw = null, recoveryRequired = false, recoveryExported = false, detailRevision = null;
const DEFAULT_WEAR_ML = 0.3, PAIRING_NOTES_KEY = 'atelier_pairing_notes_v1';
const inertBefore = new Map();
let lookupController, lookedUpProfile;
const OCCASIONS = [['gym','Gym','Gym & Workouts'],['running','Running','Running'],['walking','Walking','Walking'],['work','Office / Work','Work / Office'],['dates','Dates','Dates & Evenings'],['wedding','Wedding','Weddings & Formal'],['parks','Parks','Parks'],['city','City Centre','City Centre'],['malls','Malls','Malls'],['evening','Clubbing / Evening','Evening outings'],['casual','Casual','Casual / Everyday']];
const MIN_LAYERING_SCORE = 90;
const isParticleOrMolecular = item => {
  if (!item) return false;
  const id = item.id || '';
  const name = (item.name || '').toLowerCase();
  const primerIds = ['user-pp-particle-iso-e-super', 'user-pp-second-particle-1980', 'user-pp-citrus-particle-0616'];
  return primerIds.includes(id) || /particle|iso[\s-]*e[\s-]*super|ambrox/i.test(id) || /particle|iso[\s-]*e[\s-]*super|ambrox/i.test(name);
};
const CURATED_SIGNATURE_DUOS = [
  {
    "title": "Dark Cherry & Warm Rum",
    "baseId": "user-pp-astray-fruit-1947",
    "companionId": "user-after-effect-fa-paris",
    "score": 96,
    "rationale": "Tart Griotte cherry liqueur and bitter almond fold into aged dark rum, cinnamon, pipe tobacco, and bourbon vanilla.",
    "caution": "Both profiles are dense and sweet. Apply 1 spray of Astray Fruit to 2 sprays of After Effect.",
    "sequence": "Spray 2 sprays After Effect as a base, then 1 spray Astray Fruit on collar or wrists."
  },
  {
    "title": "Honeyed Tobacco & Boozy Rum",
    "baseId": "user-voux-elegante",
    "companionId": "user-after-effect-fa-paris",
    "score": 95,
    "rationale": "Mediterranean bergamot, golden honey, and lavender brighten After Effect’s deep spiced tobacco and rum core.",
    "caution": "Potent sillage from both flacons. Best suited for cool weather and evening wear.",
    "sequence": "1 spray Voux Elegante on chest, 1-2 sprays After Effect on sides of neck."
  },
  {
    "title": "Fiery Spice & Boozy Speakeasy",
    "baseId": "user-pp-intense-aroma-exploding",
    "companionId": "user-after-effect-fa-paris",
    "score": 94,
    "rationale": "Fiery black pepper, cinnamon, and cumin in Spicebomb fuse with the dark Martinique rum and bourbon vanilla of After Effect.",
    "caution": "Spicy and warm. A 1:1 spray ratio provides immense fireside presence without becoming cloying.",
    "sequence": "1 spray After Effect on the chest + 2 sprays Intense Aroma Exploding on the collar."
  },
  {
    "title": "Gourmand Nightcap",
    "baseId": "user-pp-noire-illusion-1746",
    "companionId": "user-after-effect-fa-paris",
    "score": 94,
    "rationale": "Dark roasted coffee beans, bitter cocoa, and burnt sugar cane meld into spiced rum, vanilla, and tonka bean.",
    "caution": "Intensely rich chocolate and boozy facets. Use sparingly for intimate nighttime occasions.",
    "sequence": "1 spray Noire Illusion on the lower chest + 1 spray After Effect on the neck."
  },
  {
    "title": "Spiced Woods & Warm Rum",
    "baseId": "user-tf-oud-wood-spray",
    "companionId": "user-after-effect-fa-paris",
    "score": 93,
    "rationale": "Dry, aristocratic rosewood, agarwood, and cardamom ground the sweet boozy cinnamon and tobacco cloud.",
    "caution": "Body spray format diffuses broadly; allow 2 minutes before layering the extrait on pulse points.",
    "sequence": "Apply Oud Wood all-over first, then accent with 1-2 sprays After Effect on the neck."
  },
  {
    "title": "Fireside Bourbon & Boozy Rum",
    "baseId": "user-bbw-mahogany-woods",
    "companionId": "user-after-effect-fa-paris",
    "score": 93,
    "rationale": "Bourbon, golden mahogany, and cognac intertwine with spiced dark rum and tobacco for a rich hearthside warmth.",
    "caution": "Rich woody-boozy overlap. Try 1 mist of Mahogany Woods with 2 sprays After Effect.",
    "sequence": "Mist Mahogany Woods on torso, then layer After Effect on wrists and neck."
  },
  {
    "title": "Smoky Citrus & Blue Woods",
    "baseId": "user-pp-navy-intense-0061",
    "companionId": "user-pp-wood-miracle-1872",
    "score": 94,
    "rationale": "Sparkling Sicilian lemon and blackcurrant birch leather elevate Bleu’s grapefruit, incense, and cedarwood trail.",
    "caution": "High versatility for day and evening. Keep spray count balanced at 2 sprays each.",
    "sequence": "2 sprays Wood Miracle on chest and wrists + 2 sprays Navy Intense on neck."
  },
  {
    "title": "Incense Marine & Blue Elegance",
    "baseId": "user-pp-navy-intense-0061",
    "companionId": "user-pp-sweet-water-1262",
    "score": 93,
    "rationale": "Salty ocean spray, rosemary, and incense patchouli blend seamlessly with Bleu’s aromatic ginger and cedar.",
    "caution": "Both scents carry incense facets; allow the fresh aquatic opening to settle for 5 minutes.",
    "sequence": "2 sprays Sweet Water on torso + 2 sprays Navy Intense on outer collar."
  },
  {
    "title": "Aromatic Fougère & Blue Cedar",
    "baseId": "user-pp-navy-intense-0061",
    "companionId": "user-pp-herb-garden-1598",
    "score": 92,
    "rationale": "Crisp green apple, lavender, and cool cardamom add tailored refinement to the deep grapefruit and cedar base.",
    "caution": "Crisp and magnetic for office or boardroom settings. 1-2 sprays each.",
    "sequence": "2 sprays Navy Intense as the base + 1 spray Herb Garden on the collar."
  },
  {
    "title": "Aquatic Citrus Surge",
    "baseId": "user-pp-navy-intense-0061",
    "companionId": "user-pp-intenso-water-1329",
    "score": 92,
    "rationale": "Green mandarin, mineral marine ozone, and cypress infuse vibrant ocean energy into the refined blue woods.",
    "caution": "Very fresh and uplifting for spring and summer daytime wear.",
    "sequence": "2 sprays Intenso Water all over + 2 sprays Navy Intense on collar."
  },
  {
    "title": "Royal Honey Apple & Lavender",
    "baseId": "user-voux-elegante",
    "companionId": "user-pp-herb-garden-1598",
    "score": 94,
    "rationale": "Shared aromatic lavender and vanilla notes create natural harmony; crisp apple and cardamom lift the honeyed tobacco.",
    "caution": "Both fragrances have strong longevity. A 1:1 spray ratio provides all-day projection.",
    "sequence": "1 spray Voux Elegante on chest + 1 spray Herb Garden on neck."
  },
  {
    "title": "Golden Honey Tobacco & Spiced Vanilla",
    "baseId": "user-voux-elegante",
    "companionId": "user-pp-leaf-flavour-0401",
    "score": 93,
    "rationale": "Bright Mediterranean citruses and honeyed lavender soften and illuminate dry, dense tobacco leaf and cacao.",
    "caution": "Dense gourmand-tobacco profile. Strictly for cold autumn and winter evenings.",
    "sequence": "1 spray Leaf Flavour as base + 1 spray Voux Elegante over top."
  },
  {
    "title": "Amber Tobacco & Velvet Honey",
    "baseId": "user-voux-elegante",
    "companionId": "user-dg-the-one-edp",
    "score": 92,
    "rationale": "The One’s warm amber, cardamom, and subtle ginger blend intimately with Naxos’s honeyed tobacco, tonka, and cashmeran.",
    "caution": "Naxos easily projects louder than The One. Use 2 sprays of The One to 1 spray of Voux Elegante.",
    "sequence": "2 sprays The One EDP on chest + 1 spray Voux Elegante on back of neck."
  },
  {
    "title": "Spiced Kulfi & Smoky Agarwood",
    "baseId": "user-tf-noir-extreme",
    "companionId": "user-tf-oud-wood-spray",
    "score": 95,
    "rationale": "Dry, aristocratic rosewood, cardamom, and vetiver cleanly balance lush creamy pistachio kulfi and vanilla.",
    "caution": "Exquisite formal pairing. Spray Oud Wood across torso and shoulders, Noir Extreme on pulse points.",
    "sequence": "Apply Oud Wood all-over first, then apply 2 sprays Noir Extreme on wrists and neck."
  },
  {
    "title": "Black Cherry & Spiced Kulfi",
    "baseId": "user-tf-noir-extreme",
    "companionId": "user-pp-astray-fruit-1947",
    "score": 94,
    "rationale": "Tart cherry liqueur and roasted bitter almond fold into sweet cardamom, amber, and Indian pistachio kulfi.",
    "caution": "Decadent gourmand statement. Limit to 1 spray of Astray Fruit to let the kulfi breathe.",
    "sequence": "2 sprays Noir Extreme on neck + 1 spray Astray Fruit on outer lapel or collar."
  },
  {
    "title": "Dark Mocha & Saffron Kulfi",
    "baseId": "user-tf-noir-extreme",
    "companionId": "user-pp-noire-illusion-1746",
    "score": 93,
    "rationale": "Bitter cocoa, roasted espresso, and caramel meet cardamom, pistachio kulfi, and warm amber.",
    "caution": "Heavy dessert gourmand depth. Best reserved for late nights and winter dates.",
    "sequence": "1 spray Noire Illusion on chest + 2 sprays Noir Extreme on neck."
  },
  {
    "title": "Velvet Amber & Spiced Woods",
    "baseId": "user-tf-noir-extreme",
    "companionId": "user-dg-the-one-edp",
    "score": 92,
    "rationale": "Cardamom, amber, and ginger in The One merge with Noir Extreme’s saffron, amber, and sandalwood.",
    "caution": "Smooth and close-sitting scent bubble ideal for close encounters.",
    "sequence": "2 sprays The One on chest + 1-2 sprays Noir Extreme on collar."
  },
  {
    "title": "Crisp Apple & Smoldering Spices",
    "baseId": "user-pp-intense-aroma-exploding",
    "companionId": "user-pp-herb-garden-1598",
    "score": 93,
    "rationale": "Fresh mentholated cardamom and crisp green apple provide a luminous daytime lift to fiery black pepper and vanilla.",
    "caution": "Spicebomb can dominate. Use 2 sprays Herb Garden to 1 spray Intense Aroma Exploding.",
    "sequence": "2 sprays Herb Garden on front of neck + 1 spray Intense Aroma Exploding on back of neck."
  },
  {
    "title": "Spiced Cherry Tobacco",
    "baseId": "user-pp-intense-aroma-exploding",
    "companionId": "user-pp-astray-fruit-1947",
    "score": 93,
    "rationale": "Tart syrupy Griotte cherry and roasted almond cut through dense dry black pepper and warm cinnamon pipe tobacco.",
    "caution": "Rich, intoxicating evening projection. 1 spray Astray Fruit + 2 sprays Spicebomb.",
    "sequence": "2 sprays Intense Aroma Exploding as warm base + 1 spray Astray Fruit on wrists or jacket."
  },
  {
    "title": "Double Spiced Tobacco",
    "baseId": "user-pp-intense-aroma-exploding",
    "companionId": "user-pp-leaf-flavour-0401",
    "score": 92,
    "rationale": "Spicy pipe tobacco leaf, cacao, and tonka amplify black pepper, cinnamon, and bourbon vanilla.",
    "caution": "Beast-mode cold-weather performance. Spray with restraint in enclosed environments.",
    "sequence": "1 spray Leaf Flavour + 1 spray Intense Aroma Exploding."
  },
  {
    "title": "Spiced Mexican Mocha",
    "baseId": "user-pp-intense-aroma-exploding",
    "companionId": "user-pp-noire-illusion-1746",
    "score": 91,
    "rationale": "Roasted espresso beans, dark chocolate, and sugar cane meld with cinnamon, pimento, and bourbon vanilla.",
    "caution": "Creates a rich artisanal espresso martini accord with holiday spices.",
    "sequence": "1 spray Noire Illusion on lower chest + 1-2 sprays Intense Aroma Exploding on shoulders."
  },
  {
    "title": "Smoked Agarwood & Double Vanilla",
    "baseId": "user-laya-edp",
    "companionId": "user-lynx-signature-oud-vanilla",
    "score": 95,
    "rationale": "Shared sweet bourbon vanilla, smoked agarwood, and cedarwood harmonize into an ultra-smooth, long-lasting cloud.",
    "caution": "Both share warm vanilla and oud accords; very safe and universally appealing.",
    "sequence": "Apply Signature Oud Wood & Dark Vanilla on body, accent with 2 sprays Laya EDP on pulse points."
  },
  {
    "title": "Sweet Cedar Oud & Sandalwood",
    "baseId": "user-laya-edp",
    "companionId": "user-tf-oud-wood-spray",
    "score": 94,
    "rationale": "Laya’s creamy sweet vanilla and cedarwood are framed and elevated by Oud Wood’s dry rosewood, cardamom, and vetiver.",
    "caution": "Contrasts sweet Arabian vanilla oud with dry Western aristocratic woods.",
    "sequence": "Mist Oud Wood on upper body, then apply 2 sprays Laya EDP on neck."
  },
  {
    "title": "Vanilla Oud & Black Cherry",
    "baseId": "user-laya-edp",
    "companionId": "user-pp-astray-fruit-1947",
    "score": 93,
    "rationale": "Laya’s creamy vanilla and soft agarwood provide an opulent foundation for tart, syrupy cherry liqueur and bitter almond.",
    "caution": "Sumptuous evening gourmand. Spray Astray Fruit on wrists, Laya on neck.",
    "sequence": "2 sprays Laya EDP on neck + 1 spray Astray Fruit on collar."
  },
  {
    "title": "Bourbon Woods & Sweet Vanilla Oud",
    "baseId": "user-laya-edp",
    "companionId": "user-bbw-mahogany-woods",
    "score": 91,
    "rationale": "Bourbon, mahogany, and cognac wrap around Laya’s cedarwood, sweet vanilla, and musk.",
    "caution": "Warm, cozy, and fireside-ready.",
    "sequence": "Mist Mahogany Woods on torso + 2 sprays Laya EDP on pulse points."
  },
  {
    "title": "Citrus Leather & Incense Marine",
    "baseId": "user-pp-wood-miracle-1872",
    "companionId": "user-pp-sweet-water-1262",
    "score": 93,
    "rationale": "Smoky birch, Sicilian lemon, and white musk meet mineral sea spray, rosemary, and incense patchouli.",
    "caution": "Complex fresh-woody-smoky hybrid for warm spring and summer afternoons.",
    "sequence": "2 sprays Wood Miracle on chest + 2 sprays Sweet Water on neck."
  },
  {
    "title": "Fruity Woods & Crisp Cardamom Apple",
    "baseId": "user-pp-wood-miracle-1872",
    "companionId": "user-pp-herb-garden-1598",
    "score": 92,
    "rationale": "Blackcurrant, lemon, and birch leather intertwine with crisp green apple, lavender, and vanilla.",
    "caution": "High-compliment daytime signature crossover.",
    "sequence": "2 sprays Wood Miracle + 1 spray Herb Garden on neck."
  },
  {
    "title": "Marine Citrus & Birch Leather",
    "baseId": "user-pp-wood-miracle-1872",
    "companionId": "user-pp-intenso-water-1329",
    "score": 91,
    "rationale": "Green mandarin and oceanic mineral notes amplify the sparkling lemon before settling into clean birch leather and musk.",
    "caution": "High-heat daytime combo that cuts through summer humidity.",
    "sequence": "2 sprays Intenso Water + 2 sprays Wood Miracle."
  },
  {
    "title": "Dual Coast Oceanic Depth",
    "baseId": "user-pp-intenso-water-1329",
    "companionId": "user-pp-sweet-water-1262",
    "score": 95,
    "rationale": "Profondo’s sparkling green mandarin and mineral marine notes float over Profumo’s smoky incense and patchouli base.",
    "caution": "Seamless marine family layering that combines the best facets of both legendary flankers.",
    "sequence": "2 sprays Sweet Water on lower chest + 2 sprays Intenso Water on neck and shoulders."
  },
  {
    "title": "Aquatic Incense & Sandalwood Woods",
    "baseId": "user-pp-sweet-water-1262",
    "companionId": "user-tf-oud-wood-spray",
    "score": 91,
    "rationale": "Ocean spray, rosemary, and incense gain refined woody structure from rosewood, cardamom, and sandalwood.",
    "caution": "Light woody-aquatic balance for formal daytime occasions.",
    "sequence": "Mist Oud Wood across torso + 2 sprays Sweet Water on collar."
  },
  {
    "title": "Spiced Amber & Rich Tobacco Leaf",
    "baseId": "user-dg-the-one-edp",
    "companionId": "user-pp-leaf-flavour-0401",
    "score": 93,
    "rationale": "The One’s intimate amber-tobacco accord receives an enormous boost in depth and longevity from dense tobacco leaf and tonka.",
    "caution": "Tobacco Vanille can easily overpower The One. Spray 2 sprays The One to 1 spray Leaf Flavour.",
    "sequence": "2 sprays The One EDP on chest + 1 spray Leaf Flavour on back of neck."
  },
  {
    "title": "Amber Tobacco & Golden Mahogany",
    "baseId": "user-dg-the-one-edp",
    "companionId": "user-bbw-mahogany-woods",
    "score": 91,
    "rationale": "Bourbon, golden mahogany, and cognac enrich The One’s cedar, cardamom, and warm amber.",
    "caution": "Intimate, warm, and cozy date-night sillage.",
    "sequence": "Mist Mahogany Woods on torso + 2 sprays The One EDP on neck."
  },
  {
    "title": "Dark Cherry Smoke & Agarwood",
    "baseId": "user-tf-oud-wood-spray",
    "companionId": "user-pp-astray-fruit-1947",
    "score": 94,
    "rationale": "Tart cherry liqueur and bitter almond cut cleanly through dry rosewood, cardamom, and smoky agarwood.",
    "caution": "Mimics the dark, opulent profile of high-end smoky cherry releases.",
    "sequence": "Mist Oud Wood across torso + 2 sprays Astray Fruit on wrists and neck."
  },
  {
    "title": "Cardamom Sandalwood & Apple Fougère",
    "baseId": "user-tf-oud-wood-spray",
    "companionId": "user-pp-herb-garden-1598",
    "score": 92,
    "rationale": "Oud Wood’s cardamom and sandalwood reinforce Layton’s crisp green apple, lavender, and vanilla heart.",
    "caution": "Sophisticated, tailored masculine sillage.",
    "sequence": "Mist Oud Wood on chest + 2 sprays Herb Garden on collar."
  },
  {
    "title": "Refined Agarwood & Dark Smoked Vanilla",
    "baseId": "user-tf-oud-wood-spray",
    "companionId": "user-lynx-signature-oud-vanilla",
    "score": 93,
    "rationale": "Dry rosewood and cardamom complement the smoked dark vanilla, amber, and warm woods.",
    "caution": "Creates a rich, multifaceted woody-amber trail.",
    "sequence": "Apply Signature Oud Wood & Dark Vanilla + mist TF Oud Wood on upper body."
  },
  {
    "title": "Bourbon Mahogany & Spiced Tobacco",
    "baseId": "user-bbw-mahogany-woods",
    "companionId": "user-pp-leaf-flavour-0401",
    "score": 93,
    "rationale": "Rich mahogany woods and cognac meet spicy tobacco leaf, cacao, and tonka bean.",
    "caution": "Fireside winter powerhouse.",
    "sequence": "Mist Mahogany Woods on chest + 1 spray Leaf Flavour on collar."
  },
  {
    "title": "Smoked Vanilla Woods & Tobacco Leaf",
    "baseId": "user-lynx-signature-oud-vanilla",
    "companionId": "user-pp-leaf-flavour-0401",
    "score": 92,
    "rationale": "Dark vanilla and smoked warm woods blend with sweet pipe tobacco, tonka bean, and dried fruits.",
    "caution": "Deep and comforting cold-weather aroma.",
    "sequence": "Apply Signature Oud Wood & Dark Vanilla + 1-2 sprays Leaf Flavour on neck."
  },
  {
    "title": "Smoked Vanilla Oud & Black Cherry",
    "baseId": "user-lynx-signature-oud-vanilla",
    "companionId": "user-pp-astray-fruit-1947",
    "score": 91,
    "rationale": "Smoked wood and dark vanilla anchor tart, syrupy cherry liqueur and bitter almond.",
    "caution": "Rich cherry-vanilla dessert profile.",
    "sequence": "Apply Signature Oud Wood & Dark Vanilla + 1 spray Astray Fruit on collar."
  },
  {
    "title": "Cherry Tobacco & Spiced Vanilla",
    "baseId": "user-pp-astray-fruit-1947",
    "companionId": "user-pp-leaf-flavour-0401",
    "score": 93,
    "rationale": "Sweet cherry liqueur and bitter almond add mouthwatering fruitiness to rich spicy tobacco leaf and vanilla.",
    "caution": "Very rich and potent. 1 spray Astray Fruit + 1 spray Leaf Flavour.",
    "sequence": "1 spray Leaf Flavour as base + 1 spray Astray Fruit over top."
  },
  {
    "title": "Black Forest Mocha & Cherry",
    "baseId": "user-pp-astray-fruit-1947",
    "companionId": "user-pp-noire-illusion-1746",
    "score": 92,
    "rationale": "Dark chocolate, roasted espresso, and rum marry tart cherry syrup and roasted almond like a Black Forest gateau.",
    "caution": "Pure unadulterated luxury gourmand.",
    "sequence": "1 spray Noire Illusion on chest + 1 spray Astray Fruit on collar."
  },
  {
    "title": "Woody Amber Anchor",
    "baseId": "user-pp-particle-iso-e-super",
    "companionId": "user-dg-the-one-edp",
    "score": 92,
    "rationale": "Particle’s minimalist cedarwood profile provides a subtle woody base for The One’s warm amber, cardamom, and ginger.",
    "caution": "Enhances the intimate woody-amber presence of The One.",
    "sequence": "2 sprays Particle as base layer, then 2 sprays The One EDP over top."
  },
  {
    "title": "Cedar & Smoky Citrus",
    "baseId": "user-pp-particle-iso-e-super",
    "companionId": "user-pp-wood-miracle-1872",
    "score": 91,
    "rationale": "Velvety cedarwood supports sparkling Sicilian lemon, blackcurrant, and birch leather.",
    "caution": "Clean, uplifting woody-citrus synergy.",
    "sequence": "2 sprays Particle on torso, then 2 sprays Wood Miracle on neck."
  },
  {
    "title": "Cedarwood & Blue Incense",
    "baseId": "user-pp-particle-iso-e-super",
    "companionId": "user-pp-navy-intense-0061",
    "score": 90,
    "rationale": "Minimalist cedar complements Bleu’s clean grapefruit, incense, and cedarwood base.",
    "caution": "Subtle woody reinforcement for daily wear.",
    "sequence": "2 sprays Particle on chest, then 2 sprays Navy Intense on collar."
  },
  {
    "title": "Sparkling Mandarin & Smoky Leather",
    "baseId": "user-pp-citrus-particle-0616",
    "companionId": "user-pp-wood-miracle-1872",
    "score": 93,
    "rationale": "Photorealistic sparkling mandarin orange juice and cedarwood fuse with lemon, blackcurrant, and birch leather.",
    "caution": "Vibrant and zesty high-heat combination.",
    "sequence": "2 sprays Citrus Particle + 2 sprays Wood Miracle."
  },
  {
    "title": "Sparkling Citrus & Blue Woods",
    "baseId": "user-pp-citrus-particle-0616",
    "companionId": "user-pp-navy-intense-0061",
    "score": 92,
    "rationale": "Effervescent mandarin orange lifts Bleu’s aromatic grapefruit and incense base.",
    "caution": "Bright, uplifting daytime blue-citrus hybrid.",
    "sequence": "2 sprays Citrus Particle on chest + 2 sprays Navy Intense on collar."
  },
  {
    "title": "Mandarin Marine Splash",
    "baseId": "user-pp-citrus-particle-0616",
    "companionId": "user-pp-intenso-water-1329",
    "score": 91,
    "rationale": "Crisp mandarin orange and cedarwood reinforce Profondo’s green mandarin and oceanic mineral notes.",
    "caution": "Maximum summer freshness.",
    "sequence": "2 sprays Citrus Particle + 2 sprays Intenso Water."
  },
  {
    "title": "Ambergris Radiance & Blue Woods",
    "baseId": "user-pp-second-particle-1980",
    "companionId": "user-pp-navy-intense-0061",
    "score": 92,
    "rationale": "Crisp dry ambergris warmth amplifies the mineral amber and cedarwood foundation of Bleu de Chanel.",
    "caution": "Increases oceanic radiance and sillage without competing notes.",
    "sequence": "2 sprays Second Particle on chest, then 2 sprays Navy Intense on neck."
  },
  {
    "title": "Marine Ambergris & Incense",
    "baseId": "user-pp-second-particle-1980",
    "companionId": "user-pp-sweet-water-1262",
    "score": 91,
    "rationale": "Salty ambergris texture enhances mineral sea spray, rosemary, and smoky incense patchouli.",
    "caution": "Deepens the oceanic mineral presence.",
    "sequence": "2 sprays Second Particle on torso + 2 sprays Sweet Water on neck."
  },
  {
    "title": "Warm Ambergris & Velvet Amber",
    "baseId": "user-pp-second-particle-1980",
    "companionId": "user-dg-the-one-edp",
    "score": 90,
    "rationale": "Dry ambergris skin warmth anchors the intimate tobacco and amber accord of The One.",
    "caution": "Subtle, intimate sillage enhancement.",
    "sequence": "2 sprays Second Particle as base + 2 sprays The One EDP on pulse points."
  }
];
let currentDuoFilter = 'all';

function plural(count, singular, pluralWord = singular + 's') {
  return `${count} ${count === 1 ? singular : pluralWord}`;
}

function accordBridgeMarkup(base, companion) {
  if (!base || !companion) return '';
  const a = (base.mainAccords || []).map(x => x.name);
  const b = (companion.mainAccords || []).map(x => x.name);
  const shared = a.filter(name => b.some(other => other.toLowerCase() === name.toLowerCase()));
  const pills = shared.length
    ? [`Shared: ${shared.slice(0, 3).map(h).join(', ')}`]
    : [a[0], b[0]].filter(Boolean).map(h);
  return pills.length ? `<p class="pair-accords">${pills.join(' + ')}</p>` : '';
}

function matchesDuoFilter(base, comp, filter = currentDuoFilter) {
  if (!base || !comp || filter === 'all') return true;
  const hasOccasion = pattern =>
    (base.occasions || []).some(o => pattern.test(o)) ||
    (comp.occasions || []).some(o => pattern.test(o));
  if (filter === 'daytime') {
    return ((base.timeOfDay?.day || 0) >= 50 || (comp.timeOfDay?.day || 0) >= 50) &&
      hasOccasion(/Gym|Running|Walking|Casual|Parks/i);
  }
  if (filter === 'evening') {
    return ((base.timeOfDay?.night || 0) >= 60 || (comp.timeOfDay?.night || 0) >= 60) &&
      hasOccasion(/Dates|Wedding|Clubbing/i);
  }
  if (filter === 'office') {
    return hasOccasion(/Office|Work/i);
  }
  if (filter === 'cold') {
    return ((base.seasons?.autumn || 0) + (base.seasons?.winter || 0) >= 65) &&
      ((comp.seasons?.autumn || 0) + (comp.seasons?.winter || 0) >= 65);
  }
  if (filter === 'warm') {
    return ((base.seasons?.spring || 0) + (base.seasons?.summer || 0) >= 50) ||
      ((comp.seasons?.spring || 0) + (comp.seasons?.summer || 0) >= 50);
  }
  return true;
}

// `action` is an optional { label, run } pair rendered as a button, e.g. Undo.
function notify(message, error = false, action = null) {
  const el = $('inventoryStatus');
  if (!el) return;
  if (!message) {
    el.replaceChildren();
    el.hidden = true;
    return;
  }
  el.replaceChildren();
  const span = document.createElement('span');
  span.textContent = message;
  const dismiss = document.createElement('button');
  dismiss.type = 'button';
  dismiss.className = 'status-dismiss-btn';
  dismiss.setAttribute('aria-label', 'Dismiss notification');
  dismiss.textContent = '×';
  dismiss.addEventListener('click', () => {
    el.replaceChildren();
    el.hidden = true;
  });
  el.appendChild(span);
  if (action) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'status-action-btn';
    button.textContent = action.label;
    button.addEventListener('click', () => {
      el.replaceChildren();
      el.hidden = true;
      action.run();
    });
    el.appendChild(button);
  }
  el.appendChild(dismiss);
  el.classList.toggle('is-error', error);
  el.hidden = false;
}

function loadCollection() {
  const loaded = Inventory.load(storage, FRAGRANCE_DATABASE);
  collection = loaded.collection;
  recoveryData = loaded.recovery;
  loadedRaw = loaded.storedRaw;
  recoveryRequired = loaded.recoveryRequired;
  recoveryExported = false;
  if (!loaded.storedRaw && loaded.recovery && !loaded.recoveryRequired) {
    try {
      storage.setItem(Inventory.KEY, JSON.stringify(loaded.state));
      loadedRaw = JSON.stringify(loaded.state);
    } catch {}
  }
  if ($('exportRecoveryBtn')) {
    $('exportRecoveryBtn').hidden = !loaded.recovery;
    $('exportRecoveryBtn').textContent = loaded.recoveryRequired ? 'Export recovery data' : 'Export previous backup';
  }
  if (loaded.warning && loaded.recoveryRequired) notify(loaded.warning, true);
}

async function commitCollection(next, message) {
  if (recoveryRequired && !recoveryExported) {
    notify('Export recovery data before saving. The unreadable original remains protected.', true);
    return false;
  }
  const save = () => {
    let validated, state;
    try {
      if (storage.getItem(Inventory.KEY) !== loadedRaw) {
        loadCollection();
        refreshPage();
        notify('Another tab changed the collection. Your edit was not saved; review the latest data and try again.', true);
        return false;
      }
      validated = Inventory.records(next);
      state = Inventory.save(storage, validated, FRAGRANCE_DATABASE);
    } catch (error) {
      notify('Not saved. Your existing collection is unchanged. ' + error.message + ' Export a backup or try a smaller photo.', true);
      return false;
    }
    collection = validated;
    loadedRaw = JSON.stringify(state);
    recoveryRequired = false;
    refreshPage();
    notify(message);
    return true;
  };
  return navigator.locks ? navigator.locks.request(Inventory.KEY, save) : save();
}

// A detail-modal save is refused when the bottle changed after the modal opened (for example
// in another tab). The modal re-renders with the latest values and keeps the user's draft.
function detailChangedSinceOpen(id, draft = null) {
  if (storage.getItem(Inventory.KEY) !== loadedRaw) loadCollection();
  const latest = collection.find(i => i.id === id);
  if (latest && JSON.stringify(latest) === detailRevision) return false;
  refreshPage();
  if (!latest) {
    closeDialog(true);
    notify('This bottle was removed in another tab. Nothing was saved.', true);
    return true;
  }
  openDetailModal(id);
  if (draft != null && $('detailRemaining')) {
    $('detailRemaining').value = draft;
    $('detailRemainingSlider').value = draft;
    $('detailRemaining').focus();
  }
  const message = `Another tab changed ${latest.name} (now ${latest.remainingMl ?? 'unknown'} ml). Nothing was saved and your draft is kept; save again to replace the latest value.`;
  // The page status sits behind the open modal, so show the conflict inside the dialog too.
  const alert = document.createElement('p');
  alert.className = 'detail-conflict';
  alert.setAttribute('role', 'alert');
  alert.textContent = message;
  $('modalInventoryDetails')?.prepend(alert);
  notify(message, true);
  return true;
}

function initTheme() {
  $('themeToggleBtn')?.addEventListener('click', () =>
    applyTheme(document.documentElement?.dataset?.theme === 'dark' ? 'light' : 'dark')
  );
  applyTheme(document.documentElement?.dataset?.theme || 'light');
}

function applyTheme(theme) {
  theme = theme === 'dark' ? 'dark' : 'light';
  if (document.documentElement?.dataset) document.documentElement.dataset.theme = theme;
  else document.documentElement?.setAttribute?.('data-theme', theme);
  const meta = $('themeColorMeta');
  if (meta) meta.setAttribute('content', theme === 'dark' ? '#202220' : '#f5f4f0');
  try {
    storage.setItem('atelier_theme', theme);
  } catch {}
  const button = $('themeToggleBtn');
  if (button) {
    const label = theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode';
    button.title = label;
    button.setAttribute('aria-label', label);
    button.setAttribute('aria-pressed', String(theme === 'dark'));
  }
}

function closeDialog(force = false) {
  if (!activeDialog) return true;
  if (force !== true && activeDialog.id === 'addBottleModal' && editorDirty() && !confirm('Discard unsaved bottle changes?')) return false;
  const old = activeDialog;
  old.classList.remove('open');
  old.setAttribute('aria-hidden', 'true');
  for (const [el, previous] of inertBefore) el.inert = previous;
  inertBefore.clear();
  document.body.classList.remove('dialog-open');
  $('mobileMenuBtn')?.setAttribute('aria-expanded', 'false');
  activeDialog = null;
  if (old.id === 'addBottleModal') {
    photoToken++;
    lookupController?.abort();
  }
  const replacement = returnFocus?.dataset?.detail ? document.querySelector('[data-detail="' + returnFocus.dataset.detail + '"]') : null;
  (returnFocus?.isConnected && returnFocus.getClientRects().length ? returnFocus : replacement || $('addFragranceBtn') || $('main-content'))?.focus();
  return true;
}

function editorSnapshot() {
  return [...$('addFragranceForm').elements].filter(el => el.name).map(el => [el.name, el.value]);
}

function editorDirty() {
  return pendingPhoto !== null || photoRemoved || JSON.stringify(editorSnapshot()) !== editorInitial;
}

function openDialog(dialog) {
  if (!dialog) return;
  const trigger = activeDialog ? returnFocus : document.activeElement;
  closeDialog(true);
  returnFocus = trigger;
  activeDialog = dialog;
  dialog.classList.add('open');
  dialog.setAttribute('aria-hidden', 'false');
  let branch = dialog;
  while (branch.parentElement) {
    for (const sibling of branch.parentElement.children) {
      if (sibling !== branch && !inertBefore.has(sibling)) {
        inertBefore.set(sibling, sibling.inert);
        sibling.inert = true;
      }
    }
    if (branch.parentElement === document.body) break;
    branch = branch.parentElement;
  }
  document.body.classList.add('dialog-open');
  $('mobileMenuBtn')?.setAttribute('aria-expanded', String(dialog.id === 'mobileDrawer'));
  dialog.querySelector('button,input,select,a[href]')?.focus();
}

function initDialogs() {
  document.querySelectorAll('.modal-overlay,#mobileDrawer').forEach(dialog => {
    dialog.setAttribute('aria-hidden', 'true');
    dialog.addEventListener('click', e => {
      if (e.target === dialog && dialog.id !== 'addBottleModal') closeDialog();
    });
  });
  for (const id of ['modalCloseBtn', 'addModalCloseBtn', 'cancelAddBtn', 'mobileDrawerClose']) {
    $(id)?.addEventListener('click', closeDialog);
  }
  $('mobileMenuBtn')?.addEventListener('click', () => openDialog($('mobileDrawer')));
  document.addEventListener('keydown', event => {
    if (!activeDialog) return;
    if (event.key === 'Escape') {
      event.preventDefault();
      closeDialog();
      return;
    }
    if (event.key === 'Tab') {
      const list = [...activeDialog.querySelectorAll('button,a[href],input,select,textarea,[tabindex="0"]')].filter(
        el => !el.disabled && !el.hidden && el.getClientRects().length
      );
      if (!list.length) {
        event.preventDefault();
        return;
      }
      const first = list[0], last = list.at(-1);
      if (event.shiftKey && (document.activeElement === first || !activeDialog.contains(document.activeElement))) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    }
  });
}

function bottleCard(item) {
  const volume = item.remainingMl != null && item.bottleSize != null
    ? `${item.remainingMl} of ${item.bottleSize} ml left`
    : item.remainingMl != null ? `${item.remainingMl} ml left` : 'Volume not recorded';
  const top = item.notes.top.map(n => n.name).slice(0, 3).join(', ');
  const rating = item.rating != null ? `<span class="card-rating" aria-label="Rated ${item.rating.toFixed(1)} out of 5">${item.rating.toFixed(1)}</span>` : '';
  return `<button type="button" class="bottle-card" data-detail="${h(item.id)}" aria-label="${h(item.name)}, ${h(item.brand)}"><span class="card-photo"><img src="${h(imageSource(item))}" alt="" width="290" height="455" loading="lazy"></span><span class="card-body"><span class="card-meta"><span>${h(item.brand)}</span>${rating}</span><span class="card-name">${h(item.name)}</span>${item.cloneOf ? `<span class="card-line">Inspired by ${h(item.cloneOf.originalName)}</span>` : ''}${top ? `<span class="card-line">${h(top)}</span>` : ''}<span class="card-foot">${h(item.concentration || 'Concentration unknown')} · ${h(volume)}</span></span></button>`;
}

function renderOccasions() {
  document.querySelectorAll('[data-occasion-grid]').forEach(grid => {
    const items = collection.filter(i => i.occasions.includes(grid.dataset.occasionGrid));
    grid.innerHTML = items.map(bottleCard).join('') || '<p class="empty-note">Nothing tagged for this yet. Edit a bottle to add the tag.</p>';
    const count = grid.parentElement.querySelector('[data-occasion-count]');
    if (count) count.textContent = plural(items.length, 'bottle');
  });

}

function filterChoices() {
  const values = field => [...new Set(collection.map(i => i[field]).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  return {
    occasion: [...new Set([...OCCASIONS.map(o => o[1]), ...collection.flatMap(i => i.occasions)])].filter(tag => collection.some(i => i.occasions.includes(tag))),
    scentType: ['fresh', 'woody', 'sweet', 'spicy', 'tobacco', 'citrus', 'aquatic'],
    season: ['spring', 'summer', 'autumn', 'winter'],
    timeOfDay: ['day', 'night'],
    originType: ['clone', 'original'],
    brand: values('brand'),
    concentration: values('concentration'),
    wardrobeArchetype: values('wardrobeArchetype'),
    longevity: values('longevity'),
    sillage: values('sillage')
  };
}

function syncFilterControls() {
  const choices = filterChoices();
  for (const [key, values] of Object.entries(choices)) {
    if (vaultFilters[key] !== 'all' && !values.includes(vaultFilters[key])) vaultFilters[key] = 'all';
    const select = document.querySelector(`select[data-group="${key}"]`);
    if (select) {
      select.innerHTML = ['all', ...values].map(value =>
        `<option value="${h(value)}">${value === 'all' ? 'Any' : h(value)}</option>`
      ).join('');
      select.value = vaultFilters[key];
    }
  }
  const secondaryKeys = ['timeOfDay', 'originType', 'brand', 'concentration', 'wardrobeArchetype', 'longevity', 'sillage'];
  const activeSecondary = secondaryKeys.filter(k => vaultFilters[k] && vaultFilters[k] !== 'all').length;
  const badge = $('moreFiltersActiveCount');
  if (badge) {
    badge.textContent = `${activeSecondary} active`;
    badge.hidden = activeSecondary === 0;
  }
  if ($('vaultSortSelect')) $('vaultSortSelect').value = vaultFilters.sort;
  if ($('vaultSearchInput')) $('vaultSearchInput').value = vaultFilters.search;

}

function readFilterUrl() {
  const params = new URLSearchParams(location.search), choices = filterChoices();
  for (const [key, values] of Object.entries(choices)) {
    const raw = params.get(key) || (key === 'occasion' ? params.get('scenario') : null);
    vaultFilters[key] = values.find(v => v.toLowerCase() === raw?.toLowerCase()) || 'all';
  }
  vaultFilters.search = (params.get('search') || '').slice(0, 200);
  vaultFilters.sort = ['rating', 'name', 'brand', 'volume'].includes(params.get('sort')) ? params.get('sort') : 'rating';
}

function updateFilterUrl() {
  if (document.body?.dataset?.page !== 'collection') return;
  const params = new URLSearchParams();
  for (const [key, value] of Object.entries(vaultFilters)) {
    if (value && value !== DEFAULT_FILTERS[key]) params.set(key, value);
  }
  history.replaceState(null, '', `${location.pathname}${params.size ? '?' + params : ''}${location.hash}`);
}

function scentMatches(item, type) {
  const profile = `${item.crg} ${item.mainAccords.map(a => a.name).join(' ')}`.toLowerCase();
  const patterns = {
    fresh: /fresh|clean|aquatic|marine|aromatic|citrus/,
    woody: /wood|cedar|oud|sandal/,
    sweet: /sweet|vanilla|tonka|gourmand|caramel|chocolate/,
    spicy: /spic|pepper|cinnamon|cardamom/,
    tobacco: /tobacco|boozy|rum|cognac/,
    citrus: /citrus|lemon|bergamot|mandarin|grapefruit/,
    aquatic: /aquatic|marine|ocean|sea notes/
  };
  return patterns[type]?.test(profile) ?? true;
}

function filteredCollection() {
  return collection.filter(item => {
    const q = vaultFilters.search.toLowerCase();
    const searchable = [
      item.name, item.brand, item.cloneOf?.originalName, item.cloneOf?.originalHouse,
      item.perfumeParlourCode, ...item.mainAccords.map(a => a.name),
      ...Object.values(item.notes).flat().map(n => n.name)
    ].join(' ').toLowerCase();
    if (q && !searchable.includes(q)) return false;
    if (vaultFilters.occasion !== 'all' && !item.occasions.includes(vaultFilters.occasion)) return false;
    if (vaultFilters.scentType !== 'all' && !scentMatches(item, vaultFilters.scentType)) return false;
    if (vaultFilters.season !== 'all' && (item.seasons[vaultFilters.season] || 0) < 20) return false;
    if (vaultFilters.timeOfDay !== 'all' && (item.timeOfDay[vaultFilters.timeOfDay] || 0) < 35) return false;
    if (vaultFilters.originType !== 'all' && item.isClone !== (vaultFilters.originType === 'clone')) return false;
    return ['brand', 'concentration', 'wardrobeArchetype', 'longevity', 'sillage'].every(
      k => vaultFilters[k] === 'all' || item[k] === vaultFilters[k]
    );
  }).sort((a, b) =>
    vaultFilters.sort === 'name' ? a.name.localeCompare(b.name) :
    vaultFilters.sort === 'brand' ? a.brand.localeCompare(b.brand) :
    vaultFilters.sort === 'volume' ? (b.remainingMl ?? -1) - (a.remainingMl ?? -1) :
    (b.rating ?? -1) - (a.rating ?? -1)
  );
}

function renderCollectionGrid() {
  const grid = $('boutiqueProductGrid');
  if (!grid) return;
  const items = filteredCollection();
  grid.innerHTML = items.map(bottleCard).join('') || '<div class="empty-state"><h2>No bottles match</h2><p>Try fewer filters, or add the bottle you are looking for.</p><button type="button" class="btn btn-quiet" data-clear-filters>Clear filters</button></div>';
  if ($('vaultFilteredCount')) $('vaultFilteredCount').textContent = items.length;
  const announcement = `Showing ${items.length} of ${plural(collection.length, 'bottle')}.`;
  if ($('vaultResultsAnnouncement') && $('vaultResultsAnnouncement').textContent !== announcement) $('vaultResultsAnnouncement').textContent = announcement;
  const chips = $('activeFilterChipsContainer');
  if (chips) {
    const chipFocusIndex = [...chips.children].indexOf(document.activeElement);
    chips.replaceChildren();
    for (const [key, value] of Object.entries(vaultFilters)) {
      if (!value || value === DEFAULT_FILTERS[key] || key === 'sort') continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'chip chip-remove';
      button.textContent = `${key === 'search' ? 'Search: ' : ''}${value}`;
      button.setAttribute('aria-label', `Remove ${key} filter ${value}`);
      button.addEventListener('click', () => {
        vaultFilters[key] = DEFAULT_FILTERS[key];
        syncFilterControls();
        renderCollectionGrid();
      });
      chips.appendChild(button);
    }
    // After removing a chip, move focus to its neighbour, or to search when none remain.
    if (chipFocusIndex >= 0) (chips.children[Math.min(chipFocusIndex, chips.children.length - 1)] || $('vaultSearchInput'))?.focus();
  }
  updateFilterUrl();
}

function resetAllFilters() {
  vaultFilters = { ...DEFAULT_FILTERS };
  syncFilterControls();
  renderCollectionGrid();
}

function initCollectionPage() {
  readFilterUrl();
  if (window.matchMedia('(max-width: 48rem)').matches && $('catalogFilters')) $('catalogFilters').open = false;
  syncFilterControls();
  $('vaultFilterSystem')?.addEventListener('change', e => {
    const select = e.target.closest('select[data-group]');
    if (!select) return;
    vaultFilters[select.dataset.group] = select.value;
    syncFilterControls();
    renderCollectionGrid();
  });
  $('vaultSearchInput')?.addEventListener('input', e => {
    vaultFilters.search = e.target.value.slice(0, 200);
    renderCollectionGrid();
  });
  $('vaultSortSelect')?.addEventListener('change', e => {
    vaultFilters.sort = e.target.value;
    renderCollectionGrid();
  });
  window.addEventListener('popstate', () => {
    readFilterUrl();
    syncFilterControls();
    renderCollectionGrid();
  });
  renderCollectionGrid();
}

function initSotdControls() {
  const nav = $('sotdSeasonNav');
  if (!nav) return;
  if (!$('sotdOccasionSelect')) {
    const bar = $('sotdFilterFields') ?? document.createElement('div');
    bar.className = 'pick-filters';
    const label = document.createElement('label');
    label.className = 'select-field stacked';
    label.textContent = 'Occasion';
    const select = document.createElement('select');
    select.id = 'sotdOccasionSelect';
    select.setAttribute('aria-label', 'Scent suggestion occasion');
    label.appendChild(select);
    select.addEventListener('change', () => {
      sotdOccasion = select.value;
      initSotdRecommendation();
    });
    const timeLabel = document.createElement('label');
    timeLabel.className = 'select-field stacked';
    timeLabel.textContent = 'Time';
    const time = document.createElement('select');
    time.id = 'sotdTimeSelect';
    time.setAttribute('aria-label', 'Scent suggestion time');
    for (const [value, text] of [['auto', 'Current time'], ['day', 'Daytime'], ['night', 'Evening']]) {
      const option = document.createElement('option');
      option.value = value;
      option.textContent = text;
      time.appendChild(option);
    }
    timeLabel.appendChild(time);
    time.addEventListener('change', () => {
      sotdTimeFilter = time.value;
      initSotdRecommendation();
    });
    bar.appendChild(label);
    bar.appendChild(timeLabel);
    if (!bar.isConnected) nav.after(bar);
  }
  const select = $('sotdOccasionSelect'), values = filterChoices().occasion;
  if (sotdOccasion !== 'all' && !values.includes(sotdOccasion)) sotdOccasion = 'all';
  select.replaceChildren(...['all', ...values].map(value => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value === 'all' ? 'Any occasion' : value;
    return option;
  }));
  select.value = sotdOccasion;
}

function getCalendarSeasonInfo(date = new Date()) {
  const m = date.getMonth(), hour = date.getHours();
  const calendarSeason = m >= 2 && m <= 4 ? 'spring' : m >= 5 && m <= 7 ? 'summer' : m >= 8 && m <= 10 ? 'autumn' : 'winter';
  return {
    calendarSeason,
    monthName: date.toLocaleString('en-GB', { month: 'long' }),
    timeKey: hour >= 18 || hour < 6 ? 'night' : 'day',
    timeLabel: hour >= 18 || hour < 6 ? 'Evening' : 'Daytime'
  };
}

function getInSeasonCandidates(season) {
  const timeKey = sotdTimeFilter === 'auto' ? getCalendarSeasonInfo().timeKey : sotdTimeFilter;
  return collection
    // Known-empty bottles are skipped; an unknown volume (null) stays eligible.
    .filter(i => i.remainingMl !== 0 && (i.seasons[season] || 0) >= 20 && (sotdOccasion === 'all' || i.occasions.includes(sotdOccasion)))
    .map(item => ({ item, seasonScore: item.seasons[season] || 0, timeScore: item.timeOfDay[timeKey] || 0 }))
    .sort((a, b) => b.seasonScore - a.seasonScore || b.timeScore - a.timeScore || (b.item.rating ?? -1) - (a.item.rating ?? -1));
}

function calculatePairingSynergy(base, companion) {
  if (!base || !companion || base.id === companion.id) {
    return { score: 0, synergyType: 'Choose two different bottles', rationale: 'A pairing needs two bottles.', sequence: '' };
  }
  if (isParticleOrMolecular(base) && isParticleOrMolecular(companion)) {
    return { score: 40, synergyType: 'Molecular clash', rationale: 'Synthetic single-note molecules do not provide synergistic contrast.', sequence: '' };
  }
  const matchesProfile = item => {
    const seed = FRAGRANCE_DATABASE.find(i => i.id === item.id);
    return seed && ['name', 'brand', 'concentration', 'notes', 'mainAccords'].every(
      key => JSON.stringify(item[key]) === JSON.stringify(seed[key])
    );
  };
  const pair = matchesProfile(base) && matchesProfile(companion)
    ? CURATED_SIGNATURE_DUOS.find(d => [d.baseId, d.companionId].includes(base.id) && [d.baseId, d.companionId].includes(companion.id))
    : null;
  const a = base.mainAccords.map(v => v.name.toLowerCase());
  const b = companion.mainAccords.map(v => v.name.toLowerCase());
  const shared = [...new Set(a.filter(v => b.includes(v)))];
  const marine = x => x.some(v => /marine|aquatic/.test(v));
  const rich = x => x.some(v => /rum|boozy|coffee|chocolate/.test(v));
  let score = pair?.score ?? Math.min(MIN_LAYERING_SCORE - 1, 60 + Math.round(30 * shared.length / Math.max(1, new Set([...a, ...b]).size)));
  let synergyType = pair ? (pair.title || 'Curated pairing') : shared.length ? 'Shared accords' : 'Contrasting profiles';
  let rationale = pair
    ? `${pair.rationale}${pair.caution ? ' Caution: ' + pair.caution : ''}`
    : shared.length
      ? `Harmonious pairing sharing ${shared.slice(0, 3).join(', ')} accords.`
      : 'Contrasting profiles: distinct note families that create depth when layered.';
  let sequence = pair?.sequence || 'No order, timing or ratio has been tested. Start with a small amount of each and judge by smell.';
  if (!pair && ((marine(a) && rich(b)) || (marine(b) && rich(a)))) {
    score = 45;
    synergyType = 'Contrasting marine / gourmand';
    rationale = 'Contrasting aquatic and rich gourmand profiles. Try a small test spray first.';
  }
  return { score, synergyType, rationale, sequence };
}

function layeringAdvice(item) {
  const option = getTopLayeringOptionsForFragrance(item, 1)[0];
  return option
    ? `Idea to try: ${option.partner.name} (${option.score}/100 editorial score, untested). Start lightly; results vary.`
    : 'No listed pairing meets the 90/100 editorial threshold. You can wear this fragrance on its own; unlisted combinations are not necessarily unsuitable.';
}

function getTopLayeringOptionsForFragrance(item, limit = 3) {
  const options = collection
    .filter(c => c.id !== item.id && !isParticleOrMolecular(c))
    .map(partner => ({ partner, ...calculatePairingSynergy(item, partner) }))
    .filter(option => option.score >= MIN_LAYERING_SCORE)
    .sort((a, b) => b.score - a.score || a.partner.name.localeCompare(b.partner.name));
  return options.slice(0, limit);
}

// One pair layout for today's pick, the curated list and anywhere else a pair is shown.
function pairCard(base, partner, title, score, rationale, sequence, extraClass = '') {
  return `<article class="pair-card ${extraClass}"><div class="pair-photos">${flacon(base)}${flacon(partner)}</div><div class="pair-body"><div class="pair-head"><h3>${h(title)}</h3><span class="score" title="Editorial score out of 100, not wear-tested">${score}</span></div>${accordBridgeMarkup(base, partner)}<p>${h(rationale)}</p>${sequence ? `<p class="pair-sequence">${h(sequence)}</p>` : ''}</div></article>`;
}

function sotdReason({ item, seasonScore, timeScore }, rank, total, timeLabel) {
  const position = rank === 0 ? `Ranked first of ${total}` : `Your pick (ranked ${rank + 1} of ${total})`;
  const volume = item.remainingMl == null ? 'volume not recorded' : `${item.remainingMl} ml left`;
  const rating = item.rating == null ? 'unrated' : `rated ${item.rating}/5`;
  return `${position}: season ${seasonScore}/100, ${timeLabel.toLowerCase()} ${timeScore}/100, ${rating}, ${volume}.`;
}

function flacon(item, className = 'flacon') {
  return `<button type="button" class="${className}" data-detail="${h(item.id)}"><img src="${h(imageSource(item))}" alt="" width="290" height="455" loading="lazy"><span>${h(item.name)}</span></button>`;
}

function updateSotdArtwork(item, direction) {
  const image = $('sotdImg');
  if (!image) return;
  const source = item ? imageSource(item) : Inventory.FALLBACK;
  image.alt = item?.name || '';
  if (image.getAttribute('src') === source) return;
  image.src = source;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  image.getAnimations().forEach(animation => animation.cancel());
  if (reducedMotion.matches) return;
  image.decode().then(() => {
    if (reducedMotion.matches || image.getAttribute('src') !== source) return;
    image.animate(
      [{ opacity: 0, transform: `translateX(${direction < 0 ? -26 : 26}px)` }, { opacity: 1, transform: 'translateX(0)' }],
      { duration: 360, easing: 'cubic-bezier(.2,.72,.25,1)' }
    );
  }).catch(() => {
    // The shared image error handler supplies a fallback if the packshot fails.
  });
}

function shelfVolume(item) {
  if (item.remainingMl == null) return 'Unknown';
  return item.bottleSize ? `${item.remainingMl} / ${item.bottleSize} ml` : `${item.remainingMl} ml`;
}

function renderShelfComparison(item) {
  const button = $('shelfCompareBtn');
  if (!button) return;

  const pinned = collection.find(bottle => bottle.id === shelfPinnedId);
  const comparing = Boolean(pinned && item && item.id !== pinned.id);
  if (!pinned) shelfPinnedId = null;
  button.setAttribute('aria-pressed', String(Boolean(pinned)));
  button.textContent = pinned ? 'Clear comparison' : 'Pin to compare';
  button.disabled = !pinned && !item;

  $('shelfArtwork').classList.toggle('is-comparing', comparing);
  $('shelfNotes').hidden = !item || comparing;
  $('shelfFacts').hidden = !item;
  const pinnedImage = $('shelfPinnedImg');
  const panel = $('shelfComparison');
  const status = $('shelfComparisonStatus');
  panel.hidden = !comparing;
  status.hidden = !pinned;
  status.textContent = pinned ? `Pinned: ${pinned.name}.${comparing ? '' : ' Choose another bottle to compare.'}` : '';
  if (!comparing) {
    panel.replaceChildren();
    pinnedImage.alt = '';
    return;
  }
  pinnedImage.src = imageSource(pinned);
  pinnedImage.alt = `Pinned bottle: ${pinned.name}`;
  const tiers = ['top', 'heart', 'base'];
  const cells = tiers.map(tier => [
    tier[0].toUpperCase() + tier.slice(1),
    item.notes[tier].map(note => note.name).join(', ') || 'Not recorded',
    pinned.notes[tier].map(note => note.name).join(', ') || 'Not recorded'
  ]);
  cells.unshift(['Remaining', shelfVolume(item), shelfVolume(pinned)]);
  panel.innerHTML = `<table class="shelf-comparison">
    <caption class="sr-only">Bottle notes and remaining volume</caption>
    <thead><tr><td></td><th scope="col">${h(item.name)}</th><th scope="col">${h(pinned.name)}</th></tr></thead>
    <tbody>${cells.map(([label, current, reference]) =>
      `<tr><th scope="row">${label}</th><td>${h(current)}</td><td>${h(reference)}</td></tr>`
    ).join('')}</tbody>
  </table>`;
}

function renderShelfOptions(options, item) {
  const rail = $('sotdOptionsRail');
  if (!rail) return;
  const focusedId = rail.contains(document.activeElement) ? document.activeElement.dataset.sotd : '';
  const nextMarkup = options.map(({ item: bottle, seasonScore }) => {
    const picked = bottle.id === item?.id;
    const summary = seasonScore == null ? shelfVolume(bottle) : `Season ${seasonScore}/100`;
    return `<button type="button" class="shelf-choice" data-sotd="${h(bottle.id)}" aria-pressed="${picked}">
      <img src="${h(imageSource(bottle))}" alt="" width="44" height="52" loading="lazy">
      <span><strong>${h(bottle.name)}</strong><small>${h(summary)}</small></span>
    </button>`;
  }).join('');
  const scrollTop = rail.scrollTop;
  const scrollLeft = rail.scrollLeft;
  rail.innerHTML = nextMarkup;
  rail.scrollTop = scrollTop;
  rail.scrollLeft = scrollLeft;
  if (focusedId) rail.querySelector(`[data-sotd="${CSS.escape(focusedId)}"]`)?.focus({ preventScroll: true });

  const active = rail.querySelector('[aria-pressed="true"]');
  if (!active) return;
  const itemBox = active.getBoundingClientRect();
  const railBox = rail.getBoundingClientRect();
  if (itemBox.top < railBox.top) rail.scrollTop -= railBox.top - itemBox.top;
  if (itemBox.bottom > railBox.bottom) rail.scrollTop += itemBox.bottom - railBox.bottom;
  if (itemBox.left < railBox.left) rail.scrollLeft -= railBox.left - itemBox.left;
  if (itemBox.right > railBox.right) rail.scrollLeft += itemBox.right - railBox.right;
}

function stepShelf(direction, focusedChoice = null) {
  const rail = $('sotdOptionsRail');
  const options = Array.from(rail.querySelectorAll('[data-sotd]'));
  if (options.length < 2) return;
  const current = options.findIndex(button => button.dataset.sotd === (focusedChoice || currentSotdFragranceId));
  const next = options[(current + direction + options.length) % options.length].dataset.sotd;
  initSotdRecommendation(next, null, direction);
  if (focusedChoice) rail.querySelector(`[data-sotd="${CSS.escape(next)}"]`)?.focus({ preventScroll: true });
}

function setShelfMode(mode) {
  shelfMode = mode;
  $('shelfAllBtn').setAttribute('aria-pressed', String(mode === 'all'));
  $('shelfTodayBtn').setAttribute('aria-pressed', String(mode === 'today'));
  $('shelfFilters').hidden = mode !== 'today';
  initSotdRecommendation(mode === 'all' ? currentSotdFragranceId : null);
}

function initShelf() {
  const artwork = $('shelfArtwork');
  if (!artwork) return;
  $('shelfAllBtn').addEventListener('click', () => setShelfMode('all'));
  $('shelfTodayBtn').addEventListener('click', () => setShelfMode('today'));
  $('shelfPreviousBtn').addEventListener('click', () => stepShelf(-1));
  $('sotdRefreshBtn').addEventListener('click', () => stepShelf(1));
  $('shelfCompareBtn').addEventListener('click', () => {
    shelfPinnedId = shelfPinnedId ? null : currentSotdFragranceId;
    renderShelfComparison(collection.find(item => item.id === currentSotdFragranceId));
  });
  $('sotdOptionsRail').addEventListener('keydown', event => {
    const choice = event.target.closest('[data-sotd]');
    if (!choice) return;
    const direction = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[event.key];
    if (!direction) return;
    event.preventDefault();
    stepShelf(direction, choice.dataset.sotd);
  });

  const image = $('sotdImg');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let swipe;
  const release = () => {
    const position = image.style.transform;
    image.style.removeProperty('transform');
    swipe = null;
    return position;
  };

  artwork.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    swipe = { x: event.clientX, y: event.clientY };
    artwork.setPointerCapture(event.pointerId);
  });
  artwork.addEventListener('pointermove', event => {
    if (!swipe || !event.isPrimary || reducedMotion.matches) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    if (Math.abs(dx) <= Math.abs(dy)) return;
    image.getAnimations().forEach(animation => animation.cancel());
    image.style.transform = `translateX(${Math.max(-72, Math.min(72, dx * .65))}px)`;
  });
  artwork.addEventListener('pointercancel', release);
  artwork.addEventListener('pointerup', event => {
    if (!event.isPrimary || !swipe) return;
    const dx = event.clientX - swipe.x;
    const dy = event.clientY - swipe.y;
    const position = release();
    if (Math.abs(dx) >= 40 && Math.abs(dx) > Math.abs(dy)) {
      stepShelf(dx < 0 ? 1 : -1);
    } else if (position && !reducedMotion.matches) {
      image.animate([{ transform: position }, { transform: 'translateX(0)' }], { duration: 180, easing: 'ease-out' });
    }
  });
}

function initSotdRecommendation(targetId = null, season = null, direction = 1) {
  initSotdControls();
  const cal = getCalendarSeasonInfo();
  if (sotdTimeFilter !== 'auto') cal.timeLabel = sotdTimeFilter === 'day' ? 'Daytime' : 'Evening';
  sotdActiveSeason = season || sotdActiveSeason || cal.calendarSeason;
  const todayMode = shelfMode === 'today';
  const candidates = todayMode ? getInSeasonCandidates(sotdActiveSeason) : collection.map(item => ({ item }));
  const set = (id, value) => { if ($(id)) $(id).textContent = value; };
  for (const s of todayMode ? ['spring', 'summer', 'autumn', 'winter'] : []) {
    const cap = s[0].toUpperCase() + s.slice(1);
    const button = document.querySelector(`.sotd-season-btn[data-season="${s}"]`);
    set(`sotdCount${cap}`, getInSeasonCandidates(s).length);
    if ($(`sotdTag${cap}`)) $(`sotdTag${cap}`).style.display = s === cal.calendarSeason ? '' : 'none';
    if (button) {
      button.classList.toggle('active', s === sotdActiveSeason);
      button.setAttribute('aria-pressed', String(s === sotdActiveSeason));
    }
  }
  const cap = sotdActiveSeason[0].toUpperCase() + sotdActiveSeason.slice(1);
  set('sotdSectionDesc', `${plural(candidates.length, 'bottle')} match. Ranked by season, time of day and rating.`);
  const item = candidates.find(candidate => candidate.item.id === targetId)?.item || candidates[0]?.item;
  renderShelfOptions(candidates, item);
  set('sotdOptionsTitle', todayMode ? `${cap} picks` : 'Collection');
  if ($('sotdInspectBtn')) $('sotdInspectBtn').disabled = !item;
  if ($('sotdRefreshBtn')) $('sotdRefreshBtn').disabled = candidates.length < 2;
  if ($('shelfPreviousBtn')) $('shelfPreviousBtn').disabled = candidates.length < 2;
  const rank = candidates.findIndex(c => c.item.id === item?.id);
  const picked = candidates[rank];
  currentSotdFragranceId = item?.id || null;
  renderShelfComparison(item);
  set('shelfPosition', item ? `${rank + 1} / ${candidates.length}` : '0 / 0');
  set('sotdReason', todayMode && picked ? sotdReason(picked, rank, candidates.length, cal.timeLabel) : '');
  set('shelfBrand', item?.brand || '');
  set('shelfVolume', item ? shelfVolume(item) : '');
  set('shelfConcentration', item?.concentration || '');
  set('sotdCloneMeta', item?.cloneOf ? `Inspired by ${item.cloneOf.originalName}` : '');
  updateSotdArtwork(item, direction);
  if (!item) {
    set('sotdTitle', todayMode ? 'No matching bottles' : 'Your shelf is empty');
    for (const id of ['sotdTopNotes', 'sotdHeartNotes', 'sotdBaseNotes', 'sotdBlueprint', 'sotdLayeringGrid', 'sotdAccordsPreview']) {
      if ($(id)) $(id).replaceChildren();
    }
    return;
  }
  set('sotdTitle', item.name);
  for (const tier of ['top', 'heart', 'base']) {
    set(`sotd${tier[0].toUpperCase() + tier.slice(1)}Notes`, item.notes[tier].map(n => n.name).join(', ') || 'Not recorded');
  }
  if ($('sotdAccordsPreview')) {
    $('sotdAccordsPreview').innerHTML = (item.mainAccords || []).slice(0, 4).map(a =>
      `<div class="accord-bar"><span>${h(a.name)}</span><span class="accord-track"><span style="width:${Math.min(100, a.percentage ?? 0)}%;background:${h(a.color || '#55514c')}"></span></span><span class="accord-value">${a.percentage ?? 0}</span></div>`
    ).join('');
  }
  set('sotdBlueprint', `Personal spray suggestion: ${item.recommendedSprays || 'not recorded'}${item.sprayBlueprint.length ? ' · ' + item.sprayBlueprint.join(', ') : ''}. Use less in shared spaces.`);
  const options = getTopLayeringOptionsForFragrance(item);
  set('sotdLayeringTitle', 'Pairing suggestions');
  if ($('sotdLayeringGrid')) {
    $('sotdLayeringGrid').innerHTML = options.map(opt => pairCard(item, opt.partner, opt.synergyType, opt.score, opt.rationale, opt.sequence)).join('') || '<p class="empty-note">No shortlisted pair for this bottle yet. It works fine on its own.</p>';
  }
}

function renderLayeringDuos() {
  if (!$('layeringDuosContainer')) return;
  const allPairs = eligibleCuratedPairs();
  const pairs = allPairs.filter(p => matchesDuoFilter(p.base, p.comp, currentDuoFilter));
  $('layeringDuosContainer').innerHTML = pairs.map(({ d, base, comp }) => {
    const score = calculatePairingSynergy(base, comp);
    return pairCard(base, comp, d.title, score.score, score.rationale, score.sequence, 'duo-editorial-card');
  }).join('') || '<p class="empty-note">No shortlisted pair fits this filter. Unlisted combinations may still work.</p>';
  if ($('modeCuratedDuosBtn')) $('modeCuratedDuosBtn').textContent = `Curated pairs (${allPairs.length})`;
}

function initInteractivePairingStudio() {
  const select = $('baseFragranceSelect');
  if (!select) return;
  const current = select.value || new URLSearchParams(location.search).get('base');
  select.replaceChildren(...collection.map(item => {
    const option = document.createElement('option');
    option.value = item.id;
    option.textContent = item.name;
    return option;
  }));
  select.value = collection.some(i => i.id === current) ? current : collection[0]?.id || '';
  updateInteractivePairings(select.value);
}

function updateInteractivePairings(id) {
  const base = collection.find(i => i.id === id);
  if ($('baseFlaconPreview')) $('baseFlaconPreview').innerHTML = base ? flacon(base) : '<p>No bottles in this collection.</p>';
  const options = base
    ? collection
        .filter(i => i.id !== id && !isParticleOrMolecular(i))
        .map(candidate => ({ candidate, ...calculatePairingSynergy(base, candidate) }))
        .filter(option => option.score >= MIN_LAYERING_SCORE)
        .sort((a, b) => b.score - a.score || a.candidate.name.localeCompare(b.candidate.name))
    : [];
  if ($('companionsCountBadge')) $('companionsCountBadge').textContent = `${plural(options.length, 'suggestion')} at 90/100 or above`;
  if ($('rankedCompanionsContainer')) {
    $('rankedCompanionsContainer').innerHTML = options.map(opt => `<article class="companion-rank-card">${flacon(opt.candidate, 'flacon flacon-sm')}<div class="companion-body"><div class="pair-head"><h3>${h(opt.candidate.name)}</h3><span class="score companion-synergy-score" title="Editorial score out of 100, not wear-tested">${opt.score}</span></div><p class="companion-type">${h(opt.synergyType)}</p>${accordBridgeMarkup(base, opt.candidate)}<p>${h(opt.rationale)}</p><p class="pair-sequence">${h(opt.sequence)}</p></div></article>`).join('') || '<p class="empty-note">No reviewed pairing on the curated shortlist. You can log your own experiment below.</p>';
  }
  renderPairingNotes(id);
}

// Personal pairing experiments live in their own browser key, separate from inventory state.
function loadPairingNotes() {
  try {
    const notes = JSON.parse(storage.getItem(PAIRING_NOTES_KEY) || '[]');
    return Array.isArray(notes) ? notes.filter(n => n && typeof n.baseId === 'string' && typeof n.partnerId === 'string') : [];
  } catch {
    return [];
  }
}

function renderPairingNotes(baseId) {
  const list = $('pairingNotesList'), partner = $('pairingNotePartner');
  if (!list || !partner) return;
  const selected = partner.value;
  partner.replaceChildren(...collection.filter(i => i.id !== baseId).map(item => {
    const option = document.createElement('option');
    option.value = item.id;
    option.textContent = item.name;
    return option;
  }));
  if (collection.some(i => i.id === selected && i.id !== baseId)) partner.value = selected;
  const name = id => collection.find(i => i.id === id)?.name || 'Removed bottle';
  const verdicts = { works: 'Works well', mixed: 'Mixed', avoid: 'Avoid' };
  const notes = loadPairingNotes().filter(n => n.baseId === baseId || n.partnerId === baseId);
  list.innerHTML = notes.map(n => `<li class="pairing-note-item pairing-note-${h(n.verdict)}"><div><strong>${h(name(n.baseId === baseId ? n.partnerId : n.baseId))}</strong> · <span>${h(verdicts[n.verdict] || 'Noted')}</span> · <time datetime="${h(n.date)}">${h(new Date(n.date).toLocaleDateString('en-GB'))}</time></div>${n.note ? `<p>${h(n.note)}</p>` : ''}<button type="button" class="text-btn" data-remove-pairing-note="${h(n.id)}">Remove</button></li>`).join('') || '<li class="pairing-note-empty">No experiments logged for this bottle yet.</li>';
}

function savePairingNote(event) {
  event.preventDefault();
  const baseId = $('baseFragranceSelect')?.value, partnerId = $('pairingNotePartner').value;
  if (!baseId || !partnerId) return;
  const verdict = ['works', 'mixed', 'avoid'].includes($('pairingNoteVerdict').value) ? $('pairingNoteVerdict').value : 'mixed';
  const note = { id: `note-${Date.now().toString(36)}`, baseId, partnerId, verdict, note: $('pairingNoteText').value.trim().slice(0, 500), date: new Date().toISOString() };
  try {
    storage.setItem(PAIRING_NOTES_KEY, JSON.stringify([note, ...loadPairingNotes()].slice(0, 500)));
  } catch {
    notify('Experiment not saved: browser storage is full or blocked.', true);
    return;
  }
  $('pairingNoteText').value = '';
  renderPairingNotes(baseId);
  notify('Pairing experiment saved in this browser.');
}

function eligibleCuratedPairs() {
  return CURATED_SIGNATURE_DUOS
    .map(d => ({ d, base: collection.find(i => i.id === d.baseId), comp: collection.find(i => i.id === d.companionId) }))
    .filter(p => p.base && p.comp && !isParticleOrMolecular(p.base) && !isParticleOrMolecular(p.comp) && calculatePairingSynergy(p.base, p.comp).score >= MIN_LAYERING_SCORE);
}

function setLayeringMode(interactive) {
  for (const [id, selected] of [['modeCuratedDuosBtn', !interactive], ['modeInteractiveStudioBtn', interactive]]) {
    if ($(id)) {
      $(id).classList.toggle('active', selected);
      $(id).setAttribute('aria-pressed', String(selected));
    }
  }
  if ($('curatedDuosView')) $('curatedDuosView').hidden = interactive;
  if ($('interactiveStudioView')) {
    $('interactiveStudioView').hidden = !interactive;
    $('interactiveStudioView').style.display = interactive ? 'block' : '';
  }
}

function openDetailModal(id) {
  const item = collection.find(i => i.id === id);
  if (!item) return;
  detailRevision = JSON.stringify(item);
  const set = (key, value) => { if ($(key)) $(key).textContent = value; };
  if ($('modalBottleImg')) {
    $('modalBottleImg').src = imageSource(item);
    $('modalBottleImg').alt = item.name;
    const credit = $('modalPhotoCredit');
    credit.hidden = !item.photoSource || item.userUploadedCustomPhoto;
    credit.href = item.photoSource || '#';
    credit.textContent = item.photoCredit || 'View photo source';
    if ($('modalPhotoCaption')) $('modalPhotoCaption').hidden = !imageSource(item).startsWith('assets/bottles/packshots/');
  }
  set('modalTitle', item.name);
  set('modalConcentration', `${item.concentration || 'Unknown concentration'} · ${item.bottleSize ?? '?'}ml`);
  set('modalCloneOrigin', item.cloneOf ? `Inspired by ${item.cloneOf.originalName} (${item.cloneOf.originalHouse || 'house not recorded'}) · unverified reference` : item.brand);
  set('modalDescription', item.description || 'No description recorded.');
  for (const tier of ['top', 'heart', 'base']) {
    set(`modal${tier[0].toUpperCase() + tier.slice(1)}Notes`, item.notes[tier].map(n => n.name).join(', ') || 'Not recorded');
  }
  set('modalSprayBlueprintText', `${item.recommendedSprays || 'Not recorded'}${item.sprayBlueprint.length ? ' · ' + item.sprayBlueprint.join(', ') : ''}. Personal starting suggestion; use less around others.`);
  set('modalLayeringPartner', layeringAdvice(item));
  const accordRows = item.mainAccords.map(a =>
    a.percentage == null
      ? `<div class="accord-row"><span>${h(a.name)}</span><span>Unrated</span></div>`
      : `<div class="accord-row"><span>${h(a.name)}</span><meter min="0" max="100" value="${a.percentage}" style="--accord-color:${a.color}" aria-label="${h(a.name)} estimated strength">${a.percentage}</meter><span>${a.percentage}/100</span></div>`
  ).join('') || '<p>Accords not recorded.</p>';
  const volumeKnown = item.bottleSize != null;
  const canLogWear = volumeKnown && item.remainingMl > 0;
  const volume = item.remainingMl == null
    ? 'Volume unknown'
    : `${item.remainingMl}${volumeKnown ? ` of ${item.bottleSize}` : ''} ml left`;
  $('modalInventoryDetails').innerHTML = `
    <section aria-labelledby="detailVolumeTitle">
      <h3 id="detailVolumeTitle">Bottle volume</h3>
      <p>${volume}</p>
      <div class="volume-fields">
        <div>
          <label for="detailRemaining">Remaining (ml)</label>
          <input id="detailRemaining" type="number" min="0" max="${item.bottleSize ?? 0}" step="0.1" value="${item.remainingMl ?? ''}" ${volumeKnown ? '' : 'disabled'}>
        </div>
        <div>
          <label for="detailWearMl">Estimated ml per wear</label>
          <input id="detailWearMl" type="number" min="0.1" max="5" step="0.1" value="${DEFAULT_WEAR_ML}" aria-describedby="detailWearHint" ${canLogWear ? '' : 'disabled'}>
        </div>
      </div>
      <label class="sr-only" for="detailRemainingSlider">Adjust remaining volume</label>
      <input id="detailRemainingSlider" type="range" min="0" max="${item.bottleSize ?? 0}" step="0.1" value="${item.remainingMl ?? 0}" ${volumeKnown ? '' : 'disabled'}>
      <p id="detailWearHint" class="field-hint">A wear deducts the stated estimate. You can undo it after saving.</p>
      <div class="inventory-actions">
        <button type="button" class="btn btn-solid" data-save-volume="${h(id)}" ${volumeKnown ? '' : 'disabled'}>Save volume</button>
        <button type="button" class="btn btn-quiet" data-log-wear="${h(id)}" ${canLogWear ? '' : 'disabled'}>Log a wear</button>
      </div>
    </section>
    <section aria-labelledby="detailAccordsTitle">
      <h3 id="detailAccordsTitle">Accord profile</h3>
      ${accordRows || '<p class="empty-note">No accords recorded.</p>'}
    </section>
    <section aria-labelledby="detailFactsTitle">
      <h3 id="detailFactsTitle">Bottle details</h3>
      <dl class="inventory-facts">
        <dt>Personal rating</dt><dd>${item.rating == null ? 'Unknown' : `${item.rating} / 5`}</dd>
        <dt>Longevity and projection</dt><dd>${h(item.longevity || 'Unknown')} · ${h(item.sillage || 'Unknown')}</dd>
        <dt>Wardrobe role</dt><dd>${h(item.wardrobeArchetype || 'Not recorded')}</dd>
        <dt>Bottle format</dt><dd>${h(item.flaconFormat || item.bottleType || 'Not recorded')}</dd>
      </dl>
      <details class="additional-details">
        <summary>More about this bottle</summary>
        <dl class="inventory-facts">
          <dt>Recorded year</dt><dd>${item.batchYear ?? 'Unknown'}</dd>
          <dt>Gender label</dt><dd>${h(item.gender || 'Not recorded')}</dd>
          <dt>Purchase source</dt><dd>${h(item.purchaseSource || 'Not recorded')}</dd>
          <dt>Resting observation</dt><dd>${h(item.macerationStatus || 'Not recorded')}</dd>
        </dl>
        <p class="profile-provenance">${h(item.provenance || 'Owner-entered profile.')}</p>
        <div class="lookup-links">${(item.profileSources || []).map((url, index) => `<a href="${h(url)}" target="_blank" rel="noopener noreferrer">Profile source ${index + 1}</a>`).join('')}</div>
      </details>
      <div class="inventory-actions">
        <button type="button" class="btn btn-quiet" data-edit="${h(id)}">Edit bottle or photo</button>
        <button type="button" class="text-btn" data-delete="${h(id)}">Remove bottle</button>
      </div>
    </section>`;
  openDialog($('detailModal'));
}

function editorMarkup() {
  const input = (name, label, type = 'text', extra = '') => `<label for="edit-${name}">${label}<input id="edit-${name}" name="${name}" type="${type}" ${extra}></label>`;
  const area = (name, label) => `<label for="edit-${name}">${label}<textarea id="edit-${name}" name="${name}" rows="2" maxlength="3000"></textarea></label>`;
  return `<p>Changes stay in this browser. Export JSON to back up or move your collection. Leave unknown fields blank.</p><div class="editor-grid">${input('name', 'Fragrance name', 'text', 'required maxlength="120"')}${input('brand', 'Brand / maker', 'text', 'required maxlength="120"')}${input('concentration', 'Concentration', 'text', 'list="concentration-options" maxlength="120"')}${input('bottleSize', 'Bottle size (ml)', 'number', 'min="1" max="5000" step="0.1"')}${input('remainingMl', 'Remaining volume (ml)', 'number', 'min="0" max="5000" step="0.1"')}</div><details class="editor-extra" id="editorExtra"><summary>Notes, accords and bottle details</summary><div><div class="editor-grid">${input('bottleType', 'Bottle type (spray, oil, roll-on)')}${input('flaconFormat', 'Bottle format / label')}${input('batchYear', 'Recorded year', 'number', 'min="1900" max="2100"')}${input('rating', 'Your rating (0–5)', 'number', 'min="0" max="5" step="0.1"')}${input('originalName', 'Inspired by (optional)', 'text', 'maxlength="120"')}${input('originalHouse', 'Inspiration house', 'text', 'maxlength="120"')}${input('purchaseSource', 'Purchase source')}${input('wardrobeArchetype', 'Wardrobe role')}${input('longevity', 'Longevity')}${input('sillage', 'Projection')}</div><datalist id="concentration-options">${['Extrait de Parfum', 'Eau de Parfum', 'Eau de Toilette', 'Perfume Oil', 'Body Spray', 'Daily Fragrance'].map(v => `<option value="${v}">`).join('')}</datalist>${area('description', 'Description')}${area('occasions', 'Occasions (comma separated)')}${area('top', 'Top notes (comma separated)')}${area('heart', 'Heart notes (comma separated)')}${area('base', 'Base notes (comma separated)')}${area('mainAccords', 'Accords, one per line: name | strength 0–100')}${area('sprayBlueprint', 'Your spray routine (comma separated)')}${input('recommendedSprays', 'Personal spray amount')}${area('macerationStatus', 'Resting / maturation observation')}<fieldset><legend>Personal season and time scores (0–100; blank means unrated)</legend><div class="editor-grid">${['spring', 'summer', 'autumn', 'winter', 'day', 'night'].map(k => input(k, k[0].toUpperCase() + k.slice(1), 'number', 'min="0" max="100"')).join('')}</div></fieldset></div></details><label for="edit-photo">Bottle photograph (JPEG, PNG, WebP; maximum 8 MB)<input id="edit-photo" type="file" accept="image/jpeg,image/png,image/webp"></label><img id="editPhotoPreview" class="editor-photo" src="${Inventory.FALLBACK}" alt="Bottle photo preview" width="150" height="200"><button type="button" id="removePhotoBtn">Use original photo / placeholder</button><p id="editorError" role="alert"></p><div class="inventory-actions"><button type="button" id="editorCancel" class="btn btn-quiet">Cancel</button><button type="submit" class="btn btn-solid">Save bottle</button></div>`;
}

function openBottleEditor(id = null) {
  lookedUpProfile = null;
  $('bottleLookup').hidden = id !== null;
  $('bottleLookup').reset();
  $('bottleLookup').querySelector('button').disabled = false;
  $('lookupStatus').textContent = 'Search online or enter the bottle details below.';
  $('lookupLinks').replaceChildren();
  $('lookupChoices').replaceChildren();
  $('lookupChoices').hidden = true;
  $('editorExtra').open = id !== null;
  editedId = id;
  pendingPhoto = null;
  photoRemoved = false;
  const item = collection.find(i => i.id === id), form = $('addFragranceForm');
  form.reset();
  form.querySelector('[type=submit]').disabled = false;
  $('editorError').textContent = '';
  $('addBottleTitle').textContent = item ? 'Edit bottle' : 'Add bottle';
  for (const el of form.elements) if (el.name) el.value = '';
  if (item) {
    for (const el of form.elements) if (el.name && typeof item[el.name] !== 'object') el.value = item[el.name] ?? '';
    form.elements.originalName.value = item.cloneOf?.originalName || '';
    form.elements.originalHouse.value = item.cloneOf?.originalHouse || '';
    for (const key of ['occasions', 'sprayBlueprint']) form.elements[key].value = item[key].join(', ');
    for (const tier of ['top', 'heart', 'base']) form.elements[tier].value = item.notes[tier].map(n => n.name).join(', ');
    form.elements.mainAccords.value = item.mainAccords.map(a => `${a.name} | ${a.percentage ?? ''}`).join('\n');
    for (const k of ['spring', 'summer', 'autumn', 'winter']) form.elements[k].value = item.seasons[k] || '';
    for (const k of ['day', 'night']) form.elements[k].value = item.timeOfDay[k] || '';
  }
  $('editPhotoPreview').src = item ? imageSource(item) : Inventory.FALLBACK;
  openDialog($('addBottleModal'));
  photoToken++;
  editorInitial = JSON.stringify(editorSnapshot());
}

async function preparePhoto(file) {
  if (!file || file.size > 8 * 1024 * 1024 || !['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
    throw Error('Choose JPEG, PNG or WebP up to 8 MB.');
  }
  const bytes = new Uint8Array(await file.arrayBuffer()), view = new DataView(bytes.buffer);
  let width = 0, height = 0;
  if (file.type === 'image/png' && bytes.length >= 24 && bytes.slice(0, 8).join(',') === '137,80,78,71,13,10,26,10') {
    width = view.getUint32(16);
    height = view.getUint32(20);
  }
  if (file.type === 'image/jpeg' && bytes[0] === 255 && bytes[1] === 216) {
    let offset = 2;
    while (offset + 4 < bytes.length) {
      if (bytes[offset++] !== 255) break;
      while (bytes[offset] === 255) offset++;
      const marker = bytes[offset++];
      if (marker === 218 || marker === 217) break;
      const size = view.getUint16(offset);
      if (size < 2 || offset + size > bytes.length) break;
      if ([192, 193, 194, 195, 197, 198, 199, 201, 202, 203, 205, 206, 207].includes(marker) && size >= 8) {
        height = view.getUint16(offset + 3);
        width = view.getUint16(offset + 5);
        break;
      }
      offset += size;
    }
  }
  if (file.type === 'image/webp' && bytes.length >= 30 && String.fromCharCode(...bytes.slice(0, 4)) === 'RIFF' && String.fromCharCode(...bytes.slice(8, 12)) === 'WEBP') {
    const type = String.fromCharCode(...bytes.slice(12, 16));
    if (type === 'VP8X') {
      width = 1 + bytes[24] + (bytes[25] << 8) + (bytes[26] << 16);
      height = 1 + bytes[27] + (bytes[28] << 8) + (bytes[29] << 16);
    }
    if (type === 'VP8L' && bytes[20] === 47) {
      const bits = view.getUint32(21, true);
      width = 1 + (bits & 16383);
      height = 1 + ((bits >>> 14) & 16383);
    }
    if (type === 'VP8 ' && bytes[23] === 157 && bytes[24] === 1 && bytes[25] === 42) {
      width = view.getUint16(26, true) & 16383;
      height = view.getUint16(28, true) & 16383;
    }
  }
  if (!width || !height) throw Error('Image contents do not match a supported file type.');
  if (width * height > 40000000) throw Error('Image dimensions exceed the 40 megapixel limit.');
  const scale = Math.min(1, 720 / Math.max(width, height)), targetWidth = Math.max(1, Math.round(width * scale)), targetHeight = Math.max(1, Math.round(height * scale));
  const bitmap = await createImageBitmap(file, { resizeWidth: targetWidth, resizeHeight: targetHeight, resizeQuality: 'high' });
  try {
    const canvas = document.createElement('canvas');
    canvas.width = targetWidth;
    canvas.height = targetHeight;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, targetWidth, targetHeight);
    ctx.drawImage(bitmap, 0, 0, targetWidth, targetHeight);
    for (const quality of [0.82, 0.65, 0.5]) {
      const photo = canvas.toDataURL('image/jpeg', quality);
      if (photo.length <= Inventory.MAX_PHOTO) return photo;
    }
    throw Error('Compressed photo is too large. Try a smaller image.');
  } finally {
    bitmap.close();
  }
}

function download(name, content) {
  const url = URL.createObjectURL(new Blob([content], { type: 'application/json' })), link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function fragranceRequest(body, signal) {
  const response = await fetch('/api/fragrance', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(result.error || 'Online fragrance assistance is temporarily unavailable.');
  return result;
}

function appendSource(container, url, label) {
  const link = document.createElement('a');
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = label;
  container.append(link);
}

async function lookupBottle(event) {
  event.preventDefault();
  const query = $('lookupQuery').value.trim();
  if (!query) return;
  const form = $('addFragranceForm');
  const status = $('lookupStatus');
  const button = $('bottleLookup').querySelector('button');
  const links = $('lookupLinks');
  const snapshot = JSON.stringify(editorSnapshot());
  const startingPhoto = photoToken;
  const controller = new AbortController();
  lookupController = controller;
  button.disabled = true;
  status.textContent = 'Searching fragrance sources and checking for a bottle photo…';
  $('lookupChoices').hidden = true;
  try {
    const result = await fragranceRequest({ action: 'lookup', query }, controller.signal);
    if (controller.signal.aborted) return;
    if (snapshot !== JSON.stringify(editorSnapshot()) || startingPhoto !== photoToken || query !== $('lookupQuery').value.trim()) {
      status.textContent = 'Your draft changed during the search. Search again when you’re ready.';
      return;
    }
    if (result.candidates?.length) {
      showLookupChoices(result.candidates, query);
      status.textContent = `${result.candidates.length} fragrances match “${query}”. Pick yours to fill in its profile and photo.`;
      return;
    }
    lookedUpProfile = result;
    for (const [field, value] of Object.entries(result.profile)) {
      form.elements[field].value = Array.isArray(value) ? value.join(field === 'mainAccords' ? '\n' : ', ') : value;
    }
    links.replaceChildren();
    result.sources.forEach((url, index) => appendSource(links, url, `Profile source ${index + 1}`));
    if (result.photo) appendSource(links, result.photo.source, result.photo.credit || 'Bottle photo source');
    // A product photo arrives inline; compress it like an upload so it fits browser storage.
    if (result.photo?.data && !pendingPhoto) {
      try {
        const [head, base64] = result.photo.data.split(',');
        const bytes = Uint8Array.from(atob(base64), c => c.charCodeAt(0));
        pendingPhoto = await preparePhoto(new Blob([bytes], { type: head.slice(5, head.indexOf(';')) }));
        photoRemoved = false;
      } catch {
        result.photo = null;
      }
    }
    if (!pendingPhoto) $('editPhotoPreview').src = result.photo?.url || Inventory.FALLBACK;
    else if (result.photo?.data) $('editPhotoPreview').src = pendingPhoto;
    status.textContent = result.photo
      ? 'Profile and photo found. Check the match, then save your bottle.'
      : 'Profile found. You can upload a photo or save with the placeholder.';
    $('editorExtra').open = true;
  } catch (error) {
    if (!controller.signal.aborted) status.textContent = error.message;
  } finally {
    if (!controller.signal.aborted) button.disabled = false;
  }
}

// A brand or partial name returns several fragrances; choosing one runs the full lookup for it.
function showLookupChoices(candidates, query) {
  const list = $('lookupChoices');
  list.replaceChildren(...candidates.map(item => {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'lookup-choice';
    const name = document.createElement('strong');
    name.textContent = item.name;
    const meta = document.createElement('span');
    meta.textContent = [item.brand, item.concentration].filter(Boolean).join(' · ');
    button.append(name, meta);
    button.addEventListener('click', () => {
      $('lookupQuery').value = [item.brand, item.name, item.concentration].filter(Boolean).join(' ');
      list.hidden = true;
      $('bottleLookup').requestSubmit();
    });
    return button;
  }));
  list.hidden = false;
  list.querySelector('button')?.focus();
}

function offlineScentAnswer(question) {
  const query = question.toLowerCase();
  const matches = collection.filter(item => query.includes(item.name.toLowerCase()));
  if (matches.length) return matches.slice(0, 2).map(item => {
    const notes = Object.entries(item.notes).map(([tier, entries]) => entries.length
      ? `${tier[0].toUpperCase() + tier.slice(1)} notes: ${entries.map(note => note.name).join(', ')}` : '').filter(Boolean);
    return [`${item.name} by ${item.brand}.`, ...notes, item.description].filter(Boolean).join('\n');
  }).join('\n\n');
  const occasion = OCCASIONS.find(([key, label]) => new RegExp('\\b' + key + '\\b').test(query) || query.includes(label.toLowerCase()));
  const options = occasion && collection.filter(item => item.occasions.includes(occasion[1])).slice(0, 3);
  return options?.length ? `For ${occasion[1].toLowerCase()}, try ${options.map(item => item.name).join(', ')}.` : '';
}

function initAssistant() {
  $('bottleLookup').addEventListener('submit', lookupBottle);
  document.addEventListener('error', event => {
    const image = event.target;
    if (image instanceof HTMLImageElement && image.src.startsWith('https://upload.wikimedia.org/')) image.src = Inventory.FALLBACK;
  }, true);
  initChat();
}

// Floating chat. The conversation lives in localStorage, so it survives page changes and is
// shared by every tab; whether the panel is open is remembered per tab in sessionStorage.
// A question still waiting for its answer when the page changes is re-sent by the same tab.
const CHAT_KEY = 'atelier_chat_v1', CHAT_OPEN_KEY = 'atelier_chat_open', CHAT_TAB_KEY = 'atelier_chat_tab';
const CHAT_LIMIT = 40, CHAT_RESUME_MS = 90000;

function readChat() {
  try {
    const saved = JSON.parse(storage.getItem(CHAT_KEY) || 'null');
    const turns = Array.isArray(saved?.turns) ? saved.turns.filter(t => ['user', 'assistant'].includes(t?.role) && typeof t.content === 'string') : [];
    return { turns: turns.slice(-CHAT_LIMIT), pending: saved?.pending && typeof saved.pending.query === 'string' ? saved.pending : null };
  } catch {
    return { turns: [], pending: null };
  }
}

function writeChat(chat) {
  try {
    storage.setItem(CHAT_KEY, JSON.stringify({ turns: chat.turns.slice(-CHAT_LIMIT), pending: chat.pending }));
  } catch {}
}

function session(key, value) {
  try {
    if (value === undefined) return sessionStorage.getItem(key);
    if (value === null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, value);
  } catch {}
  return null;
}

function initChat() {
  const panel = $('chatPanel'), fab = $('chatOpen'), form = $('chatForm'), input = $('chatQuestion');
  const log = $('chatLog'), status = $('chatStatus'), send = form?.querySelector('button'), dot = fab?.querySelector('.chat-fab-dot');
  if (!panel || !fab || !form) return;
  const intro = log.querySelector('.chat-intro');
  const tab = session(CHAT_TAB_KEY) || `tab-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;
  session(CHAT_TAB_KEY, tab);
  let chat = readChat(), waiting = false;

  function render() {
    log.replaceChildren(...(intro ? [intro] : []), ...chat.turns.map(turn => {
      const paragraph = document.createElement('p');
      paragraph.className = `chat-turn chat-${turn.role}`;
      const speaker = document.createElement('strong');
      speaker.textContent = turn.role === 'user' ? 'You' : 'Scent assistant';
      paragraph.append(speaker, turn.content);
      return paragraph;
    }));
    if (chat.pending) {
      const typing = document.createElement('p');
      typing.className = 'chat-turn chat-assistant chat-typing';
      typing.textContent = 'Thinking…';
      log.append(typing);
    }
    send.disabled = waiting;
    log.scrollTop = log.scrollHeight;
  }

  function setOpen(open, focus = true) {
    panel.hidden = !open;
    fab.setAttribute('aria-expanded', String(open));
    fab.setAttribute('aria-label', open ? 'Close chat' : 'Ask about scents');
    fab.classList.toggle('is-open', open);
    session(CHAT_OPEN_KEY, open ? '1' : null);
    if (open) {
      if (dot) dot.hidden = true;
      log.scrollTop = log.scrollHeight;
      if (focus) input.focus();
    } else if (focus) fab.focus();
  }

  async function ask(query, previous) {
    waiting = true;
    chat.pending = { query, tab, at: Date.now() };
    writeChat(chat);
    render();
    status.textContent = '';
    let answer = '', offline = false;
    try {
      ({ answer } = await fragranceRequest({ action: 'chat', query, history: previous }));
    } catch {
      answer = offlineScentAnswer(query);
      offline = true;
    }
    chat = readChat(); // another tab may have added turns meanwhile
    chat.pending = null;
    if (answer) chat.turns.push({ role: 'assistant', content: offline ? 'From your collection\n' + answer : answer });
    writeChat(chat);
    waiting = false;
    render();
    status.textContent = offline
      ? (answer ? 'Online assistant unavailable.' : 'Online assistant unavailable. Try asking about a bottle in your collection or an occasion.')
      : '';
    if (panel.hidden && answer && dot) dot.hidden = false;
  }

  fab.addEventListener('click', () => setOpen(panel.hidden));
  $('chatClose').addEventListener('click', () => setOpen(false));
  $('chatReset').addEventListener('click', () => {
    if (waiting) return;
    chat = { turns: [], pending: null };
    writeChat(chat);
    status.textContent = '';
    render();
    input.focus();
  });
  panel.addEventListener('keydown', event => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      setOpen(false);
    }
  });
  input.addEventListener('input', () => session('atelier_chat_draft', input.value || null));
  form.addEventListener('submit', event => {
    event.preventDefault();
    const query = input.value.trim();
    if (!query || waiting) return;
    const previous = chat.turns.slice(-6).map(({ role, content }) => ({ role, content }));
    chat.turns.push({ role: 'user', content: query });
    input.value = '';
    session('atelier_chat_draft', null);
    ask(query, previous);
  });
  window.addEventListener('storage', event => {
    if (event.key !== CHAT_KEY || waiting) return;
    chat = readChat();
    render();
  });

  input.value = session('atelier_chat_draft') || '';
  // Resume a question this tab asked just before changing page.
  const resume = chat.pending;
  if (resume && resume.tab === tab && Date.now() - resume.at < CHAT_RESUME_MS && chat.turns.at(-1)?.role === 'user') {
    ask(resume.query, chat.turns.slice(-7, -1).map(({ role, content }) => ({ role, content })));
  } else if (resume && Date.now() - resume.at >= CHAT_RESUME_MS) {
    chat.pending = null;
    writeChat(chat);
  }
  render();
  setOpen(session(CHAT_OPEN_KEY) === '1', false);
}

function initInventoryManager() {
  const form = $('addFragranceForm');
  form.innerHTML = editorMarkup();
  $('addFragranceBtn')?.addEventListener('click', () => openBottleEditor());
  $('editorCancel').addEventListener('click', closeDialog);
  $('removePhotoBtn').addEventListener('click', () => {
    photoToken++;
    pendingPhoto = null;
    photoRemoved = true;
    $('edit-photo').value = '';
    $('editPhotoPreview').src = collection.find(i => i.id === editedId)?.image || lookedUpProfile?.photo?.url || Inventory.FALLBACK;
  });
  $('edit-photo').addEventListener('change', async e => {
    const token = ++photoToken, submit = form.querySelector('[type="submit"]');
    submit.disabled = true;
    $('editorError').textContent = 'Processing photograph…';
    try {
      const photo = await preparePhoto(e.target.files[0]);
      if (token !== photoToken) return;
      pendingPhoto = photo;
      photoRemoved = false;
      $('editPhotoPreview').src = photo;
      $('editorError').textContent = 'Photo ready; save the bottle to keep it.';
    } catch (error) {
      if (token === photoToken) {
        pendingPhoto = null;
        e.target.value = '';
        $('editorError').textContent = error.message;
      }
    } finally {
      if (token === photoToken) submit.disabled = false;
    }
  });
  form.addEventListener('submit', async e => {
    e.preventDefault();
    const old = collection.find(i => i.id === editedId);
    const value = name => form.elements[name].value.trim();
    const numeric = name => value(name) === '' ? null : Number(value(name));
    const list = name => value(name).split(',').map(v => v.trim()).filter(Boolean);
    try {
      const item = {
        ...(old || {}),
        id: old?.id || `user-custom-${crypto.randomUUID()}`,
        name: value('name'),
        brand: value('brand'),
        concentration: value('concentration'),
        bottleSize: numeric('bottleSize'),
        remainingMl: numeric('remainingMl'),
        rating: numeric('rating'),
        description: value('description'),
        occasions: list('occasions').map(tag => OCCASIONS.find(o => o[1].toLowerCase() === tag.toLowerCase())?.[1] || tag),
        notes: Object.fromEntries(['top', 'heart', 'base'].map(t => [t, list(t).map(name => ({ name }))])),
        mainAccords: value('mainAccords')
          ? value('mainAccords').split('\n').filter(v => v.trim()).map(row => {
              const [name, score] = row.split('|');
              return {
                name: name.trim(),
                percentage: score?.trim() ? Number(score) : null,
                color: old?.mainAccords.find(a => a.name.toLowerCase() === name.trim().toLowerCase())?.color || '#635F56'
              };
            })
          : [],
        cloneOf: value('originalName')
          ? {
              originalName: value('originalName'),
              originalHouse: value('originalHouse'),
              similarityScore: old?.cloneOf?.originalName === value('originalName') && old?.cloneOf?.originalHouse === value('originalHouse')
                ? old.cloneOf.similarityScore
                : null
            }
          : null,
        isClone: Boolean(value('originalName')),
        seasons: Object.fromEntries(['spring', 'summer', 'autumn', 'winter'].map(k => [k, numeric(k) ?? 0])),
        timeOfDay: Object.fromEntries(['day', 'night'].map(k => [k, numeric(k) ?? 0])),
        sprayBlueprint: list('sprayBlueprint'),
        recommendedSprays: value('recommendedSprays'),
        macerationStatus: value('macerationStatus'),
        profileSources: old?.profileSources || lookedUpProfile?.sources,
        photoSource: old?.photoSource || lookedUpProfile?.photo?.source,
        photoCredit: old?.photoCredit || lookedUpProfile?.photo?.credit,
        provenance: old?.provenance || (lookedUpProfile ? 'Looked up online. Notes and reported performance are based on the linked sources. Wear suggestions are editorial.' : '') || 'Owner-entered profile and observations; not independently verified.',
        image: old?.image || lookedUpProfile?.photo?.url || Inventory.FALLBACK
      };
      for (const k of ['purchaseSource', 'wardrobeArchetype', 'longevity', 'sillage', 'bottleType', 'flaconFormat']) {
        item[k] = value(k);
      }
      item.batchYear = numeric('batchYear');
      if (photoRemoved) {
        item.userPhoto = '';
        item.userUploadedCustomPhoto = false;
      } else if (pendingPhoto) {
        item.userPhoto = pendingPhoto;
        item.userUploadedCustomPhoto = true;
      }
      const valid = Inventory.normalizeRecord(item);
      const next = old ? collection.map(i => i.id === old.id ? valid : i) : [...collection, valid];
      if (await commitCollection(next, `${valid.name} saved in this browser. Export JSON for a backup.`)) closeDialog(true);
      else $('editorError').textContent = $('inventoryStatus').textContent;
    } catch (error) {
      $('editorError').textContent = error.message;
    }
  });
  $('exportInventoryBtn')?.addEventListener('click', () =>
    download(`fragrance-inventory-${new Date().toISOString().slice(0, 10)}.json`, Inventory.exportBackup(collection, FRAGRANCE_DATABASE))
  );
  $('exportRecoveryBtn')?.addEventListener('click', () => {
    if (recoveryData) {
      download('fragrance-inventory-recovery.json', recoveryData);
      recoveryExported = true;
      notify('Recovery download requested. Saving is now enabled; keep this file.');
    } else notify('No unreadable backup was found.');
  });
  $('importInventoryFile')?.addEventListener('change', async e => {
    try {
      const file = e.target.files[0];
      if (!file) return;
      if (file.size > 16000000) throw Error('Backup exceeds 16 MB.');
      pendingImport = Inventory.importBackup(await file.text(), FRAGRANCE_DATABASE);
      $('importPreview').textContent = `Validated ${pendingImport.length} bottles. Applying this backup replaces this browser's collection. Export your current inventory first.`;
      $('applyImportBtn').hidden = false;
    } catch (error) {
      pendingImport = null;
      $('applyImportBtn').hidden = true;
      $('importPreview').textContent = `Import rejected: ${error.message}`;
    } finally {
      e.target.value = '';
    }
  });
  $('applyImportBtn')?.addEventListener('click', async () => {
    if (pendingImport && await commitCollection(pendingImport, 'Backup applied to this browser.')) {
      pendingImport = null;
      $('applyImportBtn').hidden = true;
      $('importPreview').textContent = 'Backup applied.';
    }
  });
}

function refreshPage() {
  document.querySelectorAll('[data-collection-count]').forEach(el => {
    el.textContent = collection.length;
  });
  const pairCount = eligibleCuratedPairs().length;
  document.querySelectorAll('[data-curated-pair-count]').forEach(el => {
    el.textContent = pairCount;
  });
  if ($('heroTotalVolume')) {
    const totalMl = Math.round(collection.reduce((sum, i) => sum + (Number.isFinite(i.remainingMl) ? i.remainingMl : 0), 0));
    $('heroTotalVolume').textContent = `${totalMl.toLocaleString('en-GB')} ml`;
  }
  renderOccasions();
  if (document.body.dataset.page === 'collection') {
    syncFilterControls();
    renderCollectionGrid();
  }
  if (document.body.dataset.page === 'home') initSotdRecommendation(currentSotdFragranceId);
  if (document.body.dataset.page === 'layering') {
    renderLayeringDuos();
    initInteractivePairingStudio();
  }
}

document.addEventListener('DOMContentLoaded', () => {
  initTheme();
  loadCollection();
  initDialogs();
  initInventoryManager();
  initAssistant();
  document.addEventListener('click', async e => {
    const detail = e.target.closest('[data-detail]');
    if (detail) openDetailModal(detail.dataset.detail);
    const edit = e.target.closest('[data-edit]');
    if (edit) openBottleEditor(edit.dataset.edit);
    const remove = e.target.closest('[data-delete]');
    if (remove) {
      const item = collection.find(i => i.id === remove.dataset.delete);
      if (item && confirm(`Remove ${item.name} from this browser's collection? Export a backup first if you want to keep it.`) && await commitCollection(collection.filter(i => i.id !== item.id), 'Bottle removed from this browser.')) {
        closeDialog(true);
      }
    }
    const volume = e.target.closest('[data-save-volume]');
    if (volume) {
      const input = $('detailRemaining');
      if (!input.checkValidity()) {
        input.reportValidity();
        notify('Invalid remaining volume; existing value retained.', true);
        return;
      }
      const val = input.value;
      if (detailChangedSinceOpen(volume.dataset.saveVolume, val)) return;
      const next = collection.map(i => i.id === volume.dataset.saveVolume ? { ...i, remainingMl: val === '' ? null : Number(val) } : i);
      if (await commitCollection(next, 'Remaining volume saved.')) closeDialog(true);
    }
    const wear = e.target.closest('[data-log-wear]');
    if (wear) {
      const amount = $('detailWearMl');
      if (amount && !amount.checkValidity()) {
        amount.reportValidity();
        return;
      }
      if (detailChangedSinceOpen(wear.dataset.logWear)) return;
      const item = collection.find(i => i.id === wear.dataset.logWear);
      if (item && item.remainingMl != null) {
        const used = Number(amount?.value) || DEFAULT_WEAR_ML;
        const previousMl = item.remainingMl;
        const nextMl = Math.max(0, Math.round((previousMl - used) * 10) / 10);
        const next = collection.map(i => i.id === item.id ? { ...i, remainingMl: nextMl } : i);
        if (await commitCollection(next, `Logged 1 wear for ${item.name} (about ${used} ml). Remaining estimate: ${nextMl} ml.`)) {
          closeDialog(true);
          notify(`Logged 1 wear for ${item.name} (about ${used} ml). Remaining estimate: ${nextMl} ml.`, false, {
            label: 'Undo',
            run: () => {
              const current = collection.find(i => i.id === item.id);
              if (!current || current.remainingMl !== nextMl) {
                notify(`${item.name} changed since that wear was logged, so it was not undone.`, true);
                return;
              }
              commitCollection(collection.map(i => i.id === item.id ? { ...i, remainingMl: previousMl } : i), `Wear undone. ${item.name} is back to ${previousMl} ml.`);
            }
          });
        }
      }
    }
    const duoBtn = e.target.closest('[data-duo-filter]');
    if (duoBtn) {
      currentDuoFilter = duoBtn.dataset.duoFilter || 'all';
      document.querySelectorAll('[data-duo-filter]').forEach(btn => {
        const active = btn.dataset.duoFilter === currentDuoFilter;
        btn.classList.toggle('active', active);
        btn.setAttribute('aria-pressed', String(active));
      });
      renderLayeringDuos();
    }
    if (e.target.closest('[data-clear-filters]')) resetAllFilters();
    const removeNote = e.target.closest('[data-remove-pairing-note]');
    if (removeNote) {
      try {
        storage.setItem(PAIRING_NOTES_KEY, JSON.stringify(loadPairingNotes().filter(n => n.id !== removeNote.dataset.removePairingNote)));
      } catch {}
      renderPairingNotes($('baseFragranceSelect')?.value);
      $('pairingNoteText')?.focus();
    }
    const season = e.target.closest('.sotd-season-btn');
    if (season) initSotdRecommendation(null, season.dataset.season);
    const scent = e.target.closest('[data-sotd]');
    if (scent) initSotdRecommendation(scent.dataset.sotd);
  });
  document.addEventListener('input', event => {
    if (event.target.id === 'detailRemainingSlider') $('detailRemaining').value = event.target.value;
  });
  document.addEventListener('error', e => {
    if (e.target.tagName === 'IMG' && !e.target.src.endsWith(Inventory.FALLBACK)) e.target.src = Inventory.FALLBACK;
  }, true);
  $('sotdInspectBtn')?.addEventListener('click', () => openDetailModal(currentSotdFragranceId));
  initShelf();
  $('modeCuratedDuosBtn')?.addEventListener('click', () => setLayeringMode(false));
  $('modeInteractiveStudioBtn')?.addEventListener('click', () => setLayeringMode(true));
  $('baseFragranceSelect')?.addEventListener('change', e => updateInteractivePairings(e.target.value));
  $('pairingNoteForm')?.addEventListener('submit', savePairingNote);
  window.addEventListener('storage', event => {
    if (event.key !== Inventory.KEY) return;
    if (activeDialog?.id === 'addBottleModal') {
      notify('Another tab changed the inventory. Saving will recheck the latest data.', true);
      return;
    }
    loadCollection();
    refreshPage();
    if (activeDialog?.id === 'detailModal') notify('Another tab changed the inventory. Saving will show you the latest value first.', true);
    else if (!recoveryRequired) notify('Collection refreshed from another tab.');
  });
  if (document.body.dataset.page === 'collection') initCollectionPage();
  if (document.body.dataset.page === 'layering') setLayeringMode(collection.some(i => i.id === new URLSearchParams(location.search).get('base')));
  refreshPage();
});

if (typeof module !== 'undefined' && module.exports) {
  module.exports = {
    MIN_LAYERING_SCORE,
    CURATED_SIGNATURE_DUOS,
    isParticleOrMolecular,
    calculatePairingSynergy,
    getTopLayeringOptionsForFragrance,
    layeringAdvice,
    getInSeasonCandidates,
    eligibleCuratedPairs,
    filteredCollection,
    scentMatches,
    filterChoices,
    plural,
    accordBridgeMarkup,
    matchesDuoFilter
  };
}
