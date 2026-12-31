// Editorial direction and photo sets for each industry. Order follows the seed catalogue.
const directions =
  `Choose a piece that fits your day.|Shop collection|headphones textile jewelry lounge vegetables fabric skateboard notebook audio hardware
Plan your route, find a place to pause and see what lies ahead.|Find a trip|sunset skyline summit wildlife valley harbour trail marina retreat road
Find a room, explore the surroundings and plan your stay.|See rooms|suite resort lounge apartment pool breakfast forest retreat suite alps
Meet the people, ingredients and dishes behind the menu.|Browse menu|grill coffee croissants cheeseboard pizza pasta diner brunch rolls platter
Find a care team, review services and prepare for a visit.|Find care|lobby apartment office clock hardware trail park notebook lounge garden
Meet the faculty and explore programmes, student life and admissions.|Browse programmes|campus library towers conference notebook studio campus craft garden telescope
Pick a subject and start with a lesson that fits your schedule.|Browse courses|notebook library clock computer conference campus studio library loft craft
Selected work, early sketches and the thinking behind each project.|View projects|monitors craft textile shore facade notebook dome studio campus loft
Explore our practice, meet the team and start a conversation.|Our work|offices towers loft factory hardware telescope skyline conference desk city
See how your team can organise work and make the next decision.|Explore features|monitors notebook offices computer circuits security clock studio coins headset
Follow the build, meet the founders and help shape the next release.|See the idea|hardware clock notebook conference monitors loft flight towers sharing studio
Compare spaces, explore neighbourhoods and arrange a viewing.|View listings|apartment lounge towers offices skyline suite loft campus valley apartment
Follow the fixtures, meet the athletes and check the schedule.|See fixtures|stadium stadium basketball basketball trail court skateboard skyline clock stadium
Meet the players, check the standings and follow the next match.|View standings|monitors joystick headset computer monitors joystick hardware audio headset studio
Find a session, meet the speakers and plan your time at the venue.|View programme|guitars concert conference stadium dome loft skylight conference wedding filmmaker
Choose a practice, meet the coaches and build a routine.|Find a class|trail forest stadium basketball road park skateboard vegetables conference trail
Discover the fabrics, silhouettes and details behind the collection.|View lookbook|skateboard textile fabric trail loft studio fabric textile jewelry craft
Explore treatments, compare options and choose a time to visit.|View treatments|lobby flowers garden textile jewelry studio flowers fabric craft lounge
Bring accounts, trends and financial planning into one view.|View overview|coins towers offices computer notebook skyline offices coins notebook clock
Get closer to the details, compare models and plan a visit.|Browse models|cars road hardware motorcycle circuits cars hardware motorcycle road cars
Compare availability and choose a date that works for you.|Check times|concert suite clock conference reception lobby camera hardware loft airplane
Find a conversation, meet people and share an idea.|Find groups|sharing conference notebook trail reception headset filmmaker campus studio sharing
Follow the stories, people and ideas shaping the day.|Read stories|skyline offices court harbour stadium coins museum conference towers filmmaker
Start with the latest entry or browse the archive by topic.|Latest posts|notebook breakfast computer pasta coffee library road craft headset notebook
Explore the catalogue and find the next live performance.|Browse tracks|guitars studio headphones audio conference headset guitars campus studio audio
Discover stories, browse collections and pick what to watch next.|Browse videos|camera monitors filmmaker camera headset wildlife studio conference notebook camera
A collection of places, moments and small details worth keeping.|View photographs|reception shore penguin alps facade loft camera skyline valley filmmaker
See the work in progress and find a way to get involved.|Explore projects|sharing conference garden reception campus wildlife forest library park harbour
Find local information, check requirements and request a service.|Find services|court notebook skyline airplane law offices library computer power lobby
Explore areas of practice and get in touch about your needs.|Our practice|law coins court notebook towers offices conference library studio clock
From site studies to material choices, explore our built work.|View projects|facade towers lounge dome loft park skylight apartment campus offices
Track a shipment, check milestones and coordinate the next delivery.|Track shipment|cargo clock harbour airplane road offices motorcycle cargo marina cars
Browse open positions, learn about teams and plan your next move.|View openings|notebook remote studio campus towers remote conference lobby offices skyline
Review the latest activity, compare trends and follow up on changes.|Open overview|monitors hardware studio notebook cargo coins computer towers clock offices
See how it works, explore use cases and try an example.|Explore tools|computer headset circuits monitors hardware camera notebook keyboard computer circuits
Meet the growers, see what is in season and plan your visit.|Browse produce|garden vegetables hardware forest sharing garden breakfast vegetables platter trail
Find the day’s programme, venue details and ways to join us.|View the day|wedding flowers reception jewelry sunset reception flowers wedding craft resort
Explore the spaces, stories and events that bring us together.|See events|temple dome skylight library forest wedding facade craft court museum
Learn about my work, follow new projects and get in touch.|Meet me|shore filmmaker conference library headphones notebook campus studio camera guitars
Experiments in form, colour, movement and materials.|Explore work|craft circuits textile studio filmmaker skylight fabric notebook monitors dome`.split(
    '\n',
  )
const alias: Record<string, string> = {
  office: 'offices',
  factory: 'power',
  desk: 'notebook',
  city: 'skyline',
  concert: 'guitars',
  museum: 'dome',
  keyboard: 'computer',
}
const bespoke: Record<string, string[]> = {
  Fashion: [
    'Wear it your way',
    'Discover the textures and colours behind the collection.',
    'See the edit',
    'textile fabric jewelry skateboard',
  ],
  Jewellery: [
    'Small details, lasting impressions',
    'Explore the collection and find a piece to give or keep.',
    'View pieces',
    'jewelry textile craft flowers',
  ],
  Grocery: [
    'From market to table',
    'Choose produce for the week and find inspiration for dinner.',
    'Browse produce',
    'vegetables garden pasta sushi',
  ],
  Furniture: [
    'Room for a new idea',
    'Explore living spaces, seating and finishing touches.',
    'Shop the room',
    'lounge apartment loft lobby',
  ],
  'Road trips': [
    'Take the long way',
    'Find mountain roads, coastal stops and quiet places to stay.',
    'Plan a route',
    'road valley coastline alps',
  ],
  'City breaks': [
    'A weekend in the city',
    'Choose a skyline and explore its neighbourhoods.',
    'Browse cities',
    'skyline harbour marina towers',
  ],
  Cabins: [
    'A place among the trees',
    'See the trails, look inside and plan a stay in the woods.',
    'Find a cabin',
    'forest woodland trail suite',
  ],
  'Fine dining': [
    'An evening at our table',
    'Explore the menu and choose a date for your visit.',
    'See the menu',
    'cheeseboard grill reception raspberry',
  ],
  Brunch: [
    'Late mornings, long lunches',
    'Pair a favourite breakfast with coffee and something sweet.',
    'Find your favourite',
    'brunch coffee croissants cupcakes',
  ],
  'Food truck': [
    'Catch us on the road',
    'Browse the menu and look up the next stop.',
    'See the menu',
    'diner pizza rolls platter',
  ],
  'Cloud kitchen': [
    'Dinner, delivered',
    'Choose a dish, see what comes with it and plan your order.',
    'View dishes',
    'pasta sushi grill vegetables',
  ],
  Takeaway: [
    'Take dinner home',
    'Browse the menu and plan your pickup.',
    'View dishes',
    'rolls sushi pizza platter',
  ],
  Catering: [
    'Gather around',
    'Explore menu ideas for your next celebration.',
    'Explore menus',
    'platter reception dinner wedding',
  ],
  Developer: [
    'Built for the web',
    'Selected experiments, projects and the code behind them.',
    'View projects',
    'monitors notebook computer hardware',
  ],
  Designer: [
    'Design in practice',
    'From a first sketch to a finished experience.',
    'Selected work',
    'craft loft facade textile',
  ],
  Basketball: [
    'Inside the game',
    'Check the schedule, meet the roster and follow the next matchup.',
    'See fixtures',
    'basketball stadium trail skateboard',
  ],
  'Game studio': [
    'Behind the controller',
    'Explore the games and meet the people who make them.',
    'Our games',
    'joystick monitors headset hardware',
  ],
  '3D showcase': [
    'Form in motion',
    'An exploration of depth, texture, and light.',
    'View objects',
    'dome skylight facade textile',
  ],
  Bakery: [
    'Explore Bakery',
    'From buttery croissants to celebration cakes, see what’s coming out of the oven.',
    'Explore',
    'croissants raspberry pastry cupcakes',
  ],
  Bistro: [
    'At our table',
    'Discover the kitchen’s favourites and find a table for dinner.',
    'See menu',
    'grill cheeseboard dinner coffee',
  ],
  Café: [
    'Coffee, then conversation',
    'Take a look at the drinks and pastries on our counter.',
    'See the menu',
    'coffee breakfast croissants cake',
  ],
  Pizzeria: [
    'From the oven',
    'Choose a pie for the table and discover our house favourites.',
    'Find a pizza',
    'pizza oven cheeseboard pasta',
  ],
  'Island tours': [
    'An island at a time',
    'Compare coastal routes, quiet coves and days out on the water.',
    'Explore routes',
    'sunset coastline surfboards marina',
  ],
  Adventure: [
    'Into the mountains',
    'Find a trail, see the terrain and plan the journey.',
    'Find a trail',
    'summit alps trail road',
  ],
  Resorts: [
    'A slower kind of day',
    'Discover the rooms, the water and a space to unwind.',
    'Explore stays',
    'resort pool suite retreat',
  ],
  'Boutique stays': [
    'Make yourself at home',
    'Look inside our rooms and find your favourite corner.',
    'View rooms',
    'lounge suite apartment breakfast',
  ],
  Photographer: [
    'Through the lens',
    'A collection of light and texture.',
    'View work',
    'shore alps garden skyline',
  ],
  'Single product': [
    'Listen closer',
    'Compare your listening options.',
    'Browse audio',
    'headphones audio headset studio',
  ],
  Interiors: [
    'Spaces to live in',
    'Explore material palettes, lighting studies and completed rooms.',
    'View spaces',
    'apartment lounge loft lobby',
  ],
  'Wedding photos': [
    'The day in frames',
    'From the first flowers to the last toast.',
    'View stories',
    'reception flowers wedding jewelry',
  ],
}
export function direction(t: { name: string; i: number; c: number; category: string }) {
  const [description, action, images] = directions[t.c].split('|')
  const special = bespoke[t.name]
  const keys = (special?.[3] || images).split(' ').map((k) => alias[k] || k)
  const photos = [...new Set(special ? keys : [...keys.slice(t.i), ...keys.slice(0, t.i)])]
  const image = (i: number) => 'photo:br-' + photos[i % photos.length]
  const captions = photos.slice(1, 4).map((k) => k.charAt(0).toUpperCase() + k.slice(1))
  return {
    image,
    captions,
    title: special?.[0] || t.name,
    body: special?.[1] || description,
    label: special?.[2] || action,
  }
}
