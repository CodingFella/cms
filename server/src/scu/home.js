// server/src/scu/home.js
// The home page of scu.edu, as [type, fields] for each block. Its photos are
// downloaded, because they aren't in git: this repo is public.

import { importPhoto, LIVE } from './site.js';

/** For search engines, as on the live site. */
export const HOME_SUMMARY = 'Santa Clara University - The Jesuit University in Silicon Valley';

const NEWS = `${LIVE}/media/institutional-pages/news--events`;
const CUTOUTS = 'https://assets.scu.edu/public/homepage';
const GALLERY = 'https://storage.googleapis.com/gcp-scu-is-prod-umc-appdata-public/gallery-curator/images';

const h2 = (text) => ({ text, level: 'h2' });
const stream = (id) => `https://stream.mux.com/${id}.m3u8`;

/** A piece of the collage: its place in a drawing of 430 by 359. */
const piece = (file, left, top, width, turn = 0) => ({
  photo: { url: `${CUTOUTS}/${file}`, alt: '' },
  left: percent(left, 430),
  top: percent(top, 359),
  width: percent(width, 430),
  turn,
});
const percent = (part, whole) => Math.round((part / whole) * 1000) / 10;

/** A photo of the mosaic, with what has to stay in view. */
const tile = (file, alt, caption, focusX = 50, focusY = 50, zoom = 100) => ({
  photo: { url: `${GALLERY}/${file}`, alt },
  caption,
  focusX,
  focusY,
  zoom,
});

const PHOTOS = [
  tile(
    '2026/12/76fb6741-fd46-47c5-b6d9-af22e2880ab4/w2400.webp',
    'A person rides a scooter toward a sunlit mission church as another person walks a small dog.',
    'The holiday season at Santa Clara is decidedly Californian, with our campus Christmas tree surrounded by rows of palm trees.',
    65, 69, 140,
  ),
  tile(
    '2026/12/5ab8498b-4f5f-4a83-bbe8-5afe245072a6/w2400.webp',
    'Visitors walk beneath a “Christmas in the Park” sign and illuminated holiday decorations at night.',
    'Nothing says the holidays like a whimsical walk through Christmas in the Park in Downtown San Jose, just a 10-minute bus ride or drive from campus.',
  ),
  tile(
    '2026/12/c85af091-3699-41ea-8ad9-b0fb49d5620a/w2400.webp',
    'A man in sunglasses stands among graduates in black gowns beneath leafy trees.',
    'Santa Clara staff and faculty are here for you every step of the way—from move-in day to your walk across the graduation stage.',
    50, 58, 225,
  ),
  tile(
    '2026/12/9f88e2db-acc3-4f24-a302-fb9fd823eee0/w2400.webp',
    'Dancers in dark costumes perform varied poses on a reflective stage under blue and red lighting.',
    'Our fall calendar of student performances was capped off by our Choreographers’ Gallery. SCU Presents hosts almost 30 major live performances across the academic year—tickets are free for all students.',
    50, 82,
  ),
  tile(
    '2026/12/a2704ea7-67ec-4cd3-a08f-d6b0bc853625/w2400.webp',
    'A woman speaks at a lectern before an audience outside a projected image of a modern medical school building.',
    'This year, we announced the creation of the Mark and Mary Stevens School of Medicine, a partnership with Sutter Health, which will be the first new Bay Area medical school in more than a century.',
    57, 57, 170,
  ),
  tile(
    '2026/12/24ed113c-6ebb-4ff5-85a8-f3acaaa33870/w2400.webp',
    'People and wheeled storage bins line a tree-shaded sidewalk; a smiling young woman in a Santa Clara sweater in the center is rolling a handcart with her belongings.',
    'During Welcome Weekend, 1,619 first-year students and 287 transfers—a record cohort—joined our Bronco family.',
    50, 46, 165,
  ),
  tile(
    '2026/12/0f797494-b109-4884-aeb2-8842de7f5c7f/w2400.webp',
    'Cornel West and Christopher Tirres smile and embrace on a stage in front of a screen and red chairs.',
    'In May, Cornel West visited Santa Clara for a conversation with Professor Christopher D. Tirres. The event was part of Provost Jim Glaser’s Compelling Conversations series.',
    53, 19, 105,
  ),
  tile(
    '2026/12/463c480d-57e3-47fc-a24c-579598c5f5a2/w2400.webp',
    'President Julie Sullivan and Fr. Bator wear hard hats and hold a wooden-handled tool with a large red ribbon.',
    'President Sullivan and Fr. Bator breaking ground within Santa Clara’s Guadalupe Hall as our Jesuit School of Theology officially moves from Berkeley to our main campus this spring.',
  ),
  tile(
    '2026/12/2d5244a7-077c-4614-8457-da1be36b40fb/w2400.webp',
    'Two uniformed flag bearers face an older man in a suit as a small crowd watches.',
    'This Veterans Day, Leon Panetta ’60, J.D. ’63, returned to campus to honor other Broncos who’ve served within ROTC and beyond.',
    72, 94, 165,
  ),
  tile(
    '2026/12/a0cda183-b876-44d0-bdd2-21c2eb0438c8/w2400.webp',
    'A crowded outdoor festival beneath colorful rows of flags.',
    'During our annual Camino de Los Muertos event, thousands visit campus to celebrate Día de los Muertos with vendors, music, folklórico dance, lowriders, and more.',
    50, 100,
  ),
  tile(
    '2026/12/3b81c961-a983-4745-bba6-c517bba56e9d/w2400.webp',
    'Daniel Summerhill wears a red Santa Clara sweatshirt and sits on a long wooden picnic table in a grassy outdoor area, with another person in the distance sitting on the opposite side of the table.',
    'Professors Daniel B. Summerhill and Ryan Carrington, a poet and sculptor, respectively, recently collaborated on this art installation called “The Long Table.” By stretching a table for two, the piece reflects on distance, dialogue, and inclusion.',
    50, 63,
  ),
  tile(
    '2026/12/7b46c8a9-419f-4d37-b397-bd620aa75045/w2400.webp',
    "The women's soccer team poses with coaches, a trophy, and championship signs on a lit field at night.",
    'This year, our renowned women’s soccer team finished first in the WCC conference for the fifth time in seven years this season, earning a bid to the NCAA tournament.',
    50, 86,
  ),
  tile(
    '2026/12/b0ed37dd-e1d9-48b3-95a4-d45596136a37/full.jpg',
    'Members of the Santa Clara University Chamber Singers and Concert Choir sing on stage at Festival of Lights.',
    'Lift up your voice and sing! On December 4, the Santa Clara Chamber Singers and Concert Choir kicked off the holiday season with a beautiful evening of music with its annual Festival of Lights.',
    44, 93, 120,
  ),
  tile(
    '2026/12/6de3d693-5b41-45eb-8321-4adcb75adc6a/w2400.webp',
    'Five graduates celebrate with bouquets and diplomas as a crowd watches.',
    'Our Class of 2026 had 1,781 graduates at its 175th commencement—our largest-ever graduating class. We boast an 88% graduation rate compared to the national average of 62%.',
    48, 59, 245,
  ),
  tile(
    '2026/12/ad7bc49a-636f-4bac-ae42-e85cb867307b/w2400.webp',
    'A person hugs a brown horse mascot at an outdoor event.',
    'Alums revisit their Bronco ties (and say hello to Bucky) at our annual Grand Reunion.',
    60, 35, 195,
  ),
  tile(
    '2026/12/a7e93553-c7b0-44a8-8ce7-d3b5cfeefbf5/w2400.webp',
    'West-facing drone photo of Santa Clara University.',
    'Santa Clara is nestled in the center of beautiful Silicon Valley.',
    50, 100,
  ),
  tile(
    '2026/12/693a01a0-56ca-42b8-b8d7-20028af3acb3/w2400.webp',
    'Lighted “San Pedro Square” arch over a pedestrian entrance at night.',
    'Feeling festive? Hit the town for trivia, seasonal brews, and holiday cheer in San Pedro Square—a downtown hub for restaurants and music, just a short ride from campus.',
    48, 38, 135,
  ),
];

/** An article by or about someone. The portraits have no alt text: the name is beside them. */
const article = (color, shape, photo, url, title, name, publication) => ({
  title,
  url,
  name,
  publication,
  color,
  shape,
  photo: { url: `${LIVE}${photo}`, alt: '' },
});

const ARTICLES = [
  article(
    'orange', 'rose', '/media/offices/alumni/signature-events/Headshot-2.png',
    'https://www.latimes.com/california/story/2026-12-08/bell-sold-low-income-apartments-mayors-brother-undisclosed',
    "Bell sold low-income apartments to a council member's brother. The public was kept in the dark.",
    'Davina Hurt', 'Los Angeles Times',
  ),
  article(
    'green', 'palm', '/media/offices/alumni/signature-events/irina-raicu.png',
    'https://www.nbcbayarea.com/news/local/bay-area-lawmakers-bills-self-improving-ai/4187370/',
    'Bay Area lawmakers announce bills to slow development of self-improving AI',
    'Irina Raicu', 'NBC Bay Area',
  ),
  article(
    'yellow', 'cross', '/media/school-of-law/faculty/Untitled-design-33-760x950.png',
    'https://www.nbcbayarea.com/video/news/local/immigrant-rights-international-human-rights-day/4189654/?234',
    'Examining immigrant rights on International Human Rights Day',
    'Evangeline Abriel', 'NBC Bay Area',
  ),
  article(
    'orange', 'rose', '/media/institutional-pages/news--events/Joan-Harrington-360x360.jpg',
    'https://www.sfchronicle.com/sf/article/nonprofit-mission-meda-22558530.php',
    'An S.F. nonprofit paid $1 million to tech vendors. They were registered to an employee and his wife',
    'Joan Harrington', 'San Francisco Chronicle',
  ),
  article(
    'blue', 'sun', '/media/leavey-school-of-business/about-lsb/dean/Bapna-Headshot-Square.png',
    'https://poetsandquantsforundergrads.com/news/santa-clara-leaveys-new-dean-lays-out-an-agenda-for-the-ai-era/',
    'Laying out an agenda for the AI era',
    'Ravi Bapna', 'Poets and Quants',
  ),
  article(
    'yellow', 'cross', '/media/institutional-pages/news--events/elizabeth-drescher-web.jpg',
    'https://www.nytimes.com/2026/11/11/travel/nonreligious-pilgrims.html',
    'Nonreligious pilgrims? Why secular travelers are flocking to sacred spaces',
    'Elizabeth Drescher', 'The New York Times',
  ),
  article(
    'green', 'palm', '/media/institutional-pages/news--events/guadalupe-hayes-mota-web.jpg',
    'https://www.forbes.com/councils/forbesbusinesscouncil/2026/11/20/four-things-to-settle-before-you-release-a-biology-ai-model/',
    'Four things to settle before you release a biology AI model',
    'Guadalupe Hayes-Mota', 'Forbes',
  ),
  article(
    'red', 'shield', '/media/institutional-pages/news--events/jo-ellen-pozner-web-518x518.jpg',
    'https://fortune.com/2026/12/01/tesla-spacex-merger-elon-musk-premium/',
    'A $4 trillion SpaceX-Tesla merger looms—with choreography to sidestep Elon Musk’s influence',
    'Jo-Ellen Pozner', 'Fortune',
  ),
];

const STORIES = [
  {
    heading: 'Grow intellectually and spiritually',
    tab: 'Learn as a whole person',
    tabItalic: 'Learn as a',
    photo: { url: `${NEWS}/pitre-vertical-web.jpg`, alt: '' },
    videoUrl: stream('7Lis6gMsOS005hZg454LTDlfyKlTPgOyoYNNcXUSZ6oU'),
    videoTitle: 'Jesuit Ed: Gabrielle Pitre',
    text: '<p>“In high school, it’s just cultivating the mind. A Jesuit education really centers the whole person—mind, body, and spirit. It’s about doing the things that really fulfill you and make you happy and really cultivate that spiritual growth.”</p>',
    name: 'Gabrielle Pitre ’26',
    detail: 'Political Science and Ethnic Studies',
  },
  {
    heading: 'Innovation requires more points of view',
    tab: 'Learn as a whole person',
    photo: { url: `${NEWS}/vr-vertical.jpg`, alt: 'A student putting on a virtual reality headset in a lab' },
    text: `<p>A Jesuit education is less about over-specialization, and more about uncovering the human connection between different areas of study. Our Sobrato Campus for Discovery and Innovation intentionally brings fields like healthcare, biology, sustainability, and engineering together to learn from each other and unearth new solutions.</p><p>From creative VR tools in our <a href="${LIVE}/imaginarium/">Imaginarium</a> to industry-driven research in interdisciplinary labs, this facility takes a holistic approach to solving complex problems.</p>`,
  },
  {
    heading: 'Fighting division with compassion',
    tab: 'Lead in service of others',
    tabItalic: 'Lead in',
    photo: { url: `${NEWS}/Dylan-Ryu_1160x733-web.jpg`, alt: '' },
    videoUrl: stream('c63ZO6QjmDjk7qOv0000xKF1QdJoaAAHoisqsJAX1PZTQ'),
    videoTitle: 'Jesuit Ed: Dylan Ryu',
    text: '<p>“We live in a time where more and more people are feeling divided, no matter what background you come from. We as people can holistically see our neighbors, our peers, our friends, and strangers that we may meet through that lens of compassion and intention.”</p>',
    name: 'Dylan Ryu ’26',
    detail: 'History and Communication',
  },
  {
    heading: 'It’s not just about the what—it’s about the why',
    tab: 'Lead in service of others',
    photo: { url: `${NEWS}/solutions-vertical-web.jpg`, alt: 'Two students in lab coats working behind an orange machine' },
    text: `<p>Got an idea for a start-up or a cool new product? At Santa Clara, students are taught to consider the impact their ideas have on the well-being of the world. Resources like the <a href="${LIVE}/cioccacenter/">Ciocca Center for Innovation and Entrepreneurship</a> and <a href="${LIVE}/ethics/">Markkula Center for Applied Ethics</a> will help you to put your skills to work where they’re needed most through authentic partnerships.</p>`,
  },
  {
    heading: 'Reaching for those on the margin',
    tab: 'Pursue work that does justice',
    tabItalic: 'Pursue work that',
    photo: { url: `${NEWS}/jacklyn-vertical-web.jpg`, alt: '' },
    videoUrl: stream('9bIUKSnEN01YWq2UCoLm6pXTqqLo5BASfhXZKr01J2Ugs'),
    videoTitle: 'Jesuit Ed: Jacklyn Alonzo Heredia',
    text: '<p>“Jesuit education for me is ‘What are we learning that can better support others?’ ‘What are we doing in our everyday life that we can use to not only support the most marginalized, but support the people next to us?’”</p>',
    name: 'Jacklyn Alonzo Heredia ’16',
    detail: 'Ethnic Studies, History, and Political Science',
  },
  {
    heading: 'Curriculum that cares',
    tab: 'Pursue work that does justice',
    photo: { url: `${NEWS}/elsj-vertical.jpg`, alt: 'A volunteer helping a child draw at a paint-stained table' },
    text: `<p>A Jesuit education is informed by compassion for others. That’s why our core curriculum includes <a href="${LIVE}/provost/core/integrations/elsj/">courses with local service opportunities</a> grounded in human dignity and equality. We also offer learning pathways in areas such as “<a href="${LIVE}/provost/core/integrations/pathways/pathway-listings--courses/leading-people-organization--social-change/">Leading People, Organizations & Social Change</a>,” “<a href="${LIVE}/provost/core/integrations/pathways/pathway-listings--courses/justice--the-arts/">Justice & the Arts</a>,” and “<a href="${LIVE}/provost/core/integrations/pathways/pathway-listings--courses/values-in-science--technology/">Values in Science and Technology</a>” that help you be the leader your community needs. Thinking bigger? <a href="${LIVE}/ic/">Ignatian Center for Jesuit Education</a> and <a href="https://millercenterglobal.org/">Miller Center for Global Impact</a> offer hands-on immersions and fellowships around the world.</p>`,
  },
  {
    heading: 'Embrace every person',
    tab: 'Build community, locally and globally',
    tabItalic: 'Build community,',
    photo: { url: `${NEWS}/hooria-vertical-web.jpg`, alt: '' },
    videoUrl: stream('1py31yzhjQqRT8h9c63mm98FO79g02vf00nMhIiMwnzK8'),
    videoTitle: 'Jesuit Ed: Hooria Jazaieri',
    text: '<p>“A Jesuit education, to me, means that we show up for each other in those difficult moments and in those moments of suffering. We care about each other outside of what you can do for me or what I can do for you and that we don’t let any fellow Bronco walk alone.”</p>',
    name: 'Hooria Jazaieri',
    detail: 'Assistant Professor of Business',
  },
  {
    heading: 'You belong here',
    tab: 'Build community, locally and globally',
    photo: { url: `${NEWS}/oml-vertical-web.jpg`, alt: 'A student smiling behind a laptop with stickers, beside a small rainbow flag' },
    text: `<p>From <a href="${LIVE}/living/experience/rlc/">residence halls</a> designed to enhance connection to <a href="${LIVE}/campus-life/clubs--organizations/">180 clubs and organizations</a> that celebrate every interest, religion, and culture, you’ll find space to explore and nurture who you are and what matters to you the most.</p>`,
  },
];

export const HOME = [
  ['theater-hero', {
    headline: { text: 'Rooted and rising', level: 'h1' },
    italic: 'Rooted',
    text: 'In our 175th year, Santa Clara made history—from launching a new AI Center to founding the first new Bay Area medical school in a century. Relive some of our biggest wins and firsts from 2026.',
    linkLabel: 'Start your journey',
    linkUrl: '/admission',
    photo: { url: `${NEWS}/1800x1200---2609-Campus-Beauty-2026-2.jpg`, alt: 'Students walking across a plaza with palm trees in front of campus buildings' },
    videoUrl: stream('GpiAeyQB2ldCwmfxzqphB3povq00t8Lo02RdTXHsKE4Oc'),
    videoTitle: 'Santa Clara University 2026 Year in Review',
    videoLabel: 'Watch our year in review',
    cue: 'Scroll to Explore',
  }],
  ['stat-stairs', {
    heading: h2('A Jesuit education at Santa Clara prepares students to lead in Silicon Valley with humility and collaboration. Because the world needs a new kind of leadership.'),
    italic: 'Because the world needs a new kind of leadership.',
    mark: 'Santa Clara',
    linkLabel: 'Request more information',
    linkUrl: `${LIVE}/admission/rfi/`,
    items: [
      { number: 'Top 10', label: 'Average Salaries', note: 'National ranking for average salaries 10 years after graduation by Payscale' },
      { number: '19th', label: 'Undergraduate teaching', note: 'National ranking for undergraduate teaching by U.S. News & World Report' },
      { number: '88%', label: 'Graduation rate', note: 'Compared to a national average of 62%' },
    ],
  }],
  ['news-feed', {
    heading: h2('Progress needs'),
    words: 'curiosity, courage, compassion, purpose, people™',
    hoverWords: 'curiosity, courage, compassion, purpose, people, innovation, leadership',
    siteUrl: 'https://news.scu.edu',
    linkLabel: 'Read all stories',
    linkUrl: 'https://news.scu.edu/',
  }],
  ['collage', {
    heading: h2('Progress is fueled by the diligent, the compassionate, the creative, and the messy.'),
    italic: 'Progress is fueled by',
    linkLabel: 'Explore majors at Santa Clara',
    linkUrl: '/academics',
    items: [
      piece('v1/images/progress_cutout/Solar-Panels1-rounded-cuts.webp', 195.8, 93.4, 220.7, 9),
      piece('v1/images/progress_cutout/SCU_Auquaponics-20190521-jag-0445-rounded-cuts.webp', 22.4, 39.7, 330.9),
      piece('v1/images/progress_cutout/AdobeStock_96865769-rounded-cuts.webp', 7.2, 158.5, 120.1, -7),
      piece('v2/images/progress_cutout/tilapia-fish-web.webp', 59.3, 245, 169.1, 12),
      piece('v1/images/progress_cutout/SCU_Auquaponics-20190521-jag-0420-rounded-cuts.webp', 232.6, 225.5, 112),
    ],
  }],
  ['events-photos', {
    heading: h2('Life in sunny Silicon Valley'),
    italic: 'Life in sunny',
    linkLabel: 'Schedule a campus tour',
    linkUrl: `${LIVE}/admission/visits-events/campustours/`,
    eventsHeading: 'Moments to Join',
    eventsUrl: 'https://events.scu.edu/live/widget/826',
    calendarLabel: 'View all events',
    calendarUrl: 'https://events.scu.edu/campus-calendar/all',
    items: PHOTOS,
  }],
  ['perspectives', {
    heading: h2('Faculty perspectives the world needs'),
    italic: 'Faculty perspectives',
    items: ARTICLES,
  }],
  ['story-tabs', {
    heading: h2('Who you want to be matters just as much as what you want to be'),
    italic: 'matters just as much as what you want to be',
    text: 'As a Jesuit institution, Santa Clara is animated by a set of values that infuse how students of all faiths, beliefs, and backgrounds thrive on campus and how they seek to impact the world.',
    linkLabel: 'What is a Jesuit education?',
    linkUrl: `${LIVE}/mission-and-ministry/jesuit-catholic-tradition/jesuit-values/`,
    items: STORIES,
  }],
  ['next-steps', {
    heading: h2('Start your journey'),
    italic: 'Start',
    links: [
      { label: 'Start your application', url: '/admission', style: 'primary' },
      { label: 'Request more information', url: `${LIVE}/admission/rfi/`, style: 'secondary' },
      { label: 'Schedule a campus tour', url: `${LIVE}/admission/visits-events/campustours/`, style: 'secondary' },
    ],
  }],
];

/** The blocks with their photos in the library. What needs one and has none is left out. */
export async function homeBlocks() {
  // By their address, because all photos of the mosaic are called w2400.webp.
  const imageOf = (photo) => importPhoto(photo, { byName: false });
  const blocks = [];
  for (const [type, { photo, items, ...fields }] of HOME) {
    if (photo) fields.image = await imageOf(photo);
    if (items) {
      const all = await Promise.all(
        items.map(async ({ photo: file, ...item }) => (file ? { ...item, image: await imageOf(file) } : item)),
      );
      fields.items = all.filter((item) => !('image' in item) || item.image);
    }
    blocks.push([type, fields]);
  }
  return blocks;
}
