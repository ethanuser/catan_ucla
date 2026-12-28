// The campus: what each hex is, where it really is, and the line on its card.
// res decides what a place pays. at is [latitude, longitude], used to cut its piece of the aerial photo.

const P = (res, name, at, note) => ({ res, name, at, note });

export const PLACES = {
  /* books: libraries, lecture halls, finals */
  royce: P("books", "Royce Hall", [34.0729, -118.44219], "Look closely: the two towers don't match."),
  powell: P("books", "Powell Library", [34.07157, -118.44218], "Bradbury typed Fahrenheit 451 in the basement, ten cents a half hour."),
  quad: P("books", "Royce Quad", [34.0722, -118.44205], "Royce on one side, Powell on the other, somebody's grad photos in between."),
  yrl: P("books", "YRL", [34.07491, -118.44149], "Young Research Library. Five floors of silence, one very good pod."),
  bunche: P("books", "Bunche Hall", [34.07429, -118.44043], "The Waffle."),
  law: P("books", "School of Law", [34.07297, -118.43858], "Better furniture than your department had."),
  anderson: P("books", "Anderson School", [34.07398, -118.4437], "Everyone here is networking. Even now."),
  haines: P("books", "Haines Hall", [34.0729, -118.44128], "Haines 39. You had at least one GE in there."),
  kaplan: P("books", "Kaplan Hall", [34.07146, -118.44125], "It was the Humanities Building when you went."),
  fowler: P("books", "Fowler Museum", [34.07296, -118.44323], "Free, on campus, and you meant to go."),
  moore: P("books", "Moore Hall", [34.07042, -118.44273], "Moore 100, where the club meeting ran late."),
  broad: P("books", "Broad Art Center", [34.0759, -118.44099], "Home of the giant Serra you can walk inside."),
  murphy: P("books", "Murphy Hall", [34.07155, -118.43872], "There is a form for that. There is a line for that form."),
  covel: P("books", "Covel Commons", [34.07301, -118.44996], "Tutoring upstairs, dinner downstairs."),
  biomed: P("books", "Biomed Library", [34.06633, -118.44214], "Where the premeds go when Powell is full."),
  weyburn: P("books", "Weyburn Terrace", [34.0631, -118.4491], "Grad housing. Quiet hours are all of them."),
  levering: P("books", "Levering Ave", [34.0656, -118.4503], "Finals week, midnight. Open the window and yell."),
  glenrock: P("books", "Glenrock Ave", [34.0672, -118.4508], "Three roommates, one desk, two exams tomorrow."),
  hershey: P("books", "Hershey Hall", [34.06688, -118.43991], "A women's dorm long before the Hill had any."),

  /* swipes: dining halls and other ways to eat */
  bplate: P("swipes", "Bruin Plate", [34.07179, -118.44981], "Healthy, and somehow worth the line."),
  deneve: P("swipes", "De Neve", [34.07048, -118.45027], "Late night. You know what you ordered."),
  rieber: P("swipes", "Rieber", [34.07195, -118.4515], "One more swipe before the week resets."),
  hedrick: P("swipes", "Hedrick", [34.07329, -118.45241], "Top of the Hill. Your calves remember."),
  saxon: P("swipes", "Saxon Suites", [34.07143, -118.45279], "So close to the dining halls, so far from class."),
  bombshelter: P("swipes", "Bombshelter", [34.06821, -118.44222], "South Campus's one square meal."),
  ackerman: P("swipes", "Ackerman Union", [34.0704, -118.44428], "Panda, textbooks and a hoodie for every relative."),
  northcampus: P("swipes", "North Campus", [34.07447, -118.4421], "The student center where lunch becomes three hours."),
  coop: P("swipes", "The Co-op", [34.06871, -118.45064], "Cheap rent, all meals, four hours of chores a week."),
  innout: P("swipes", "In-N-Out", [34.0631, -118.44804], "Not on the meal plan. Should have been."),
  medcafe: P("swipes", "Med Center Caf", [34.0654, -118.4472], "The best kept lunch secret south of Boelter."),
  kelton: P("swipes", "Kelton Ave", [34.0671, -118.4531], "Pasta again. You miss B-Plate already."),
  midvale: P("swipes", "Midvale Ave", [34.0654, -118.4519], "Someone's roommate is grilling on the balcony."),

  /* spirit: games, rallies, tradition */
  pauley: P("spirit", "Pauley Pavilion", [34.07038, -118.44677], "Nell and John Wooden Court. Mind the banners."),
  drake: P("spirit", "Drake Stadium", [34.07197, -118.44853], "Blue track, long steps, no shade."),
  imfield: P("spirit", "IM Field", [34.0721, -118.4469], "Your team lost 9 to 0 and it was a great night."),
  wooden: P("spirit", "Wooden Center", [34.07156, -118.44537], "The squat rack is taken. The squat rack is always taken."),
  wilson: P("spirit", "Wilson Plaza", [34.07218, -118.44427], "Bruin Bash, the Beat SC bonfire, and naps in between."),
  janss: P("spirit", "Janss Steps", [34.0721, -118.4433], "87 steps. Dr. King spoke here in 1965."),
  bruinbear: P("spirit", "The Bruin Bear", [34.07094, -118.44501], "Boxed up every rivalry week, for his own protection."),
  tennis: P("spirit", "LA Tennis Center", [34.07013, -118.44848], "Built for the 1984 Olympics."),
  easton: P("spirit", "Easton Stadium", [34.07625, -118.45336], "Softball dynasty, tucked behind the Hill."),
  sunsetrec: P("spirit", "Sunset Rec", [34.0746, -118.4513], "A pool, a lawn and a view, and you went twice."),
  dickson: P("spirit", "Dickson Court", [34.0722, -118.4402], "Caps, gowns, folding chairs, proud parents."),
  fratrow: P("spirit", "Frat Row", [34.0684, -118.4493], "Undie Run starts at Strathmore. Wednesday, finals week."),
  sororityrow: P("spirit", "Hilgard Ave", [34.0686, -118.4381], "Sorority Row. The chanting is normal."),
  golf: P("spirit", "Bel-Air Greens", [34.0743, -118.4466], "The lawn next door that you were never invited to."),

  /* coffee: anything that keeps you awake */
  kerckhoff: P("coffee", "Kerckhoff Hall", [34.07044, -118.44354], "Gothic windows, open mic, one free table."),
  synapse: P("coffee", "Café Synapse", [34.06718, -118.44466], "Neuroscience runs on espresso."),
  musiccafe: P("coffee", "Music Café", [34.07028, -118.44055], "Lattes with someone practicing scales next door."),
  luvalle: P("coffee", "Lu Valle", [34.07365, -118.43927], "North Campus's living room."),
  northernlights: P("coffee", "Northern Lights", [34.07443, -118.44235], "Double shot, then discussion section."),
  sculpture: P("coffee", "Sculpture Garden", [34.07499, -118.44007], "Bring a cup, sit by a Rodin, skip section."),
  strathmore: P("coffee", "Strathmore Dr", [34.0668, -118.4486], "Nobody climbs this hill at 8 a.m. without caffeine."),
  veteran: P("coffee", "Veteran Ave", [34.0688, -118.4543], "Cheaper rent, longer walk, larger coffee."),
  diddy: P("coffee", "Diddy Riese", [34.06303, -118.44687], "Two warm cookies, one scoop, the line is worth it."),
  village: P("coffee", "The Village", [34.06266, -118.4472], "Two old movie palaces and a premiere blocking the street."),
  geffenplay: P("coffee", "Geffen Playhouse", [34.0634, -118.4443], "Student rush tickets, then a very late night."),
  tiverton: P("coffee", "Le Conte Ave", [34.0637, -118.4414], "Where campus ends and the good cafés begin."),

  /* research: South Campus */
  boelter: P("research", "Boelter Hall", [34.06887, -118.44299], "Room 3420 sent the first internet message in 1969: LO."),
  courtsci: P("research", "Court of Sciences", [34.06848, -118.44224], "Every South Campus major crosses here, tired."),
  cnsi: P("research", "CNSI", [34.06805, -118.44296], "Nanotech and floating walkways."),
  eng6: P("research", "Engineering VI", [34.06948, -118.44433], "The new one. There is always a new one."),
  young: P("research", "Young Hall", [34.06861, -118.44132], "CS 50 seats hundreds. You sat on the stairs."),
  fountain: P("research", "Inverted Fountain", [34.07008, -118.44078], "Don't touch the water before you graduate."),
  reagan: P("research", "Reagan Medical", [34.06646, -118.44634], "One of the best hospitals in the country, across from a burger."),
  terasaki: P("research", "Terasaki", [34.06719, -118.44011], "Life sciences, with a mouse budget."),
  stein: P("research", "Stein Eye", [34.06496, -118.44385], "They can see you procrastinating."),
  geffenhall: P("research", "Geffen Hall", [34.06452, -118.44224], "Where the med students live. Officially it's a classroom."),
  botanical: P("research", "Botanical Garden", [34.06548, -118.44103], "Turtles, bamboo and a stream. Still counts as lab."),

  /* construction: Under Construction Like Always */
  p8: P("construction", "Structure 8", [34.06826, -118.44674], "Parking permits sold out by 8 a.m."),
  p2: P("construction", "Structure 2", [34.0686, -118.43985], "Permit required. Always."),
  lot1: P("construction", "Structure 1", [34.0650, -118.4471], "Level 6. You will forget that."),
  sunset: P("construction", "Sunset Blvd", [34.0738, -118.4483], "One lane closed since you were a freshman."),
};

// Which place sits on which hex, row by row, when playing on the real campus.
const rows = (s) => s.trim().split(/\s+/);
export const CAMPUS = {
  S: rows(`
          bplate imfield royce
       deneve pauley kerckhoff powell
    coop fratrow p8 boelter sororityrow
       levering reagan synapse biomed
          innout diddy geffenhall`),
  M: rows(`
          sunset golf anderson
       bplate imfield wilson quad
     deneve pauley ackerman kerckhoff musiccafe
   glenrock fratrow p8 boelter bombshelter sororityrow
     levering strathmore reagan biomed botanical
       weyburn medcafe stein geffenhall
          innout diddy geffenplay`),
  L: rows(`
        sunsetrec sunset golf anderson bunche
      rieber bplate drake wilson quad dickson
    saxon deneve tennis pauley kerckhoff musiccafe murphy
  veteran coop fratrow p8 eng6 boelter young sororityrow
    kelton glenrock strathmore reagan synapse terasaki hershey
      midvale levering medcafe stein biomed botanical
        weyburn innout diddy geffenplay tiverton`),
  // Nearly every place there is, so the crowded middle of campus is spread out a little.
  XL: rows(`
          easton golf anderson northernlights sculpture
        sunsetrec covel imfield fowler northcampus luvalle
      hedrick bplate wooden wilson quad royce law
    saxon rieber drake bruinbear janss powell kaplan murphy
  veteran deneve tennis pauley eng6 kerckhoff moore musiccafe sororityrow
    kelton coop fratrow reagan boelter courtsci young p2
      midvale strathmore medcafe synapse cnsi bombshelter terasaki
        levering innout lot1 stein biomed botanical
          weyburn village diddy geffenplay geffenhall`),
};

/* ---------- the aerial photo ---------- */

// Web mercator, the projection the photo was exported in.
const R = 20037508.342789244;
const mercator = ([lat, lon]) => [(lon * R) / 180, (Math.log(Math.tan(((90 + lat) * Math.PI) / 360)) / (Math.PI / 180)) * (R / 180)];

// Pixels are those of the full 4800x3750 export; core.webp is the sharp middle of it, wide.webp all of it at 40%.
export const AERIAL = { w: 4800, h: 3750, perMetre: 1.25, core: { x: 835, y: 440, w: 3130, h: 2960 } };
const [CX, CY] = mercator([34.0688, -118.4458]);
export function toPixels(at) {
  const [x, y] = mercator(at);
  return [AERIAL.w / 2 + (x - CX) * AERIAL.perMetre, AERIAL.h / 2 - (y - CY) * AERIAL.perMetre];
}

// Where each board lies on the photo: its centre, and how many pixels one hex unit covers.
export const MAPS = {
  S: { at: [34.0682, -118.4463], unit: 265 },
  M: { at: [34.0681, -118.4454], unit: 215 },
  L: { at: [34.0688, -118.4460], unit: 191 },
  XL: { at: [34.069, -118.4462], unit: 170 },
};
